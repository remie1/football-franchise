/** A pass play: the pocket, the routes and the coverage, and then whatever became of it: a throw, a sack, a run by the quarterback. */
import type { GamePlay, PlayerId } from "@ff/contracts";
import { climbs } from "./ball.js";
import { Blocks, SQUARE } from "./blocks.js";
import type { Arms } from "./body.js";
import { Carry, fallen, fallsAt, nextTo, type Meeting, type WithBall } from "./carry.js";
import { Cover, type Runner } from "./cover.js";
import { between, clamp, ease, lerp } from "./math.js";
import type { Man } from "./man.js";
import { apart, glide, midway, reaches, rests, runs, settles, type Going, type Knot, type Line, type Spot } from "./path.js";
import { Play, isBeat, type Beat, type Learned, type Moment, type Named, type Watch } from "./play.js";
import { Pocket } from "./pocket.js";
import { LANE, meetsBall, routeOf } from "./routes.js";
import { snapTakes } from "./run.js";

/** How fast each kind of throw goes, in yards a second. */
const PACE = { BULLET: 25, TOUCH: 20, BACK_SHOULDER: 22 } as const;
/** Seconds from the throw until he steps out of it. */
const FOLLOWS = 0.42;
/** Which arm a man knocks the ball away with: the one next to the man it is thrown to. */
const swats = ({ side = 0 }: { side?: number }): Arms => (side > 0 ? "swat left" : "swat");
const KEYS = new Set<string>(["THROW", "SACK", "THROWN_AWAY", "CARRY"]);

/** The league's plays run faster than men do: where the film's seconds lie in the stands' own, before anything has to wait for anybody. */
const longer = (at: number): number => at + 0.9 / (1 + (at / 1.6) ** 2);

interface Route extends Runner {
  line: Line;
  go: Going;
  leaves: number;
  name: string;
}
/** What becomes of the ball once it is in the air. */
interface Throw {
  leaves: number;
  lands: number;
  to?: Man;
  /** Where the target is as it comes, and where the ball is. */
  spot: Spot;
  /** Whose hands it comes to first, and who ends up with it, when and where. */
  first?: Man;
  has?: { man: Man; t: number; spot: Spot };
  /** It gets past him. */
  past: boolean;
}

/** A quarterback who goes down behind the line. */
class Sacked implements WithBall {
  readonly from = 0;
  readonly way = -1 as const;
  readonly scores = false;
  readonly tries: readonly Meeting[] = [];
  readonly end: number;
  readonly falls: number;
  readonly floored: boolean;
  readonly last: Meeting | undefined;
  private readonly downAt: Spot;

  constructor(readonly man: Man, readonly takes: number, readonly hit: number, private readonly before: (t: number) => Spot, yards: number, by: Man | undefined) {
    const [u, r] = before(hit);
    this.end = hit + 0.55;
    this.falls = fallsAt(hit, this.end);
    this.downAt = [yards, r + 0.15];
    // a man from inside comes at him from the front, up the field
    this.floored = by !== undefined && Math.abs(by.home[1]) <= 4;
    if (by === undefined) return;
    const side = Math.sign(by.home[1] - r) || 1;
    // he looks up the field, whichever way he is going
    const places = nextTo(0, this.floored, side);
    this.last = { man: by, t: hit, spot: [u + places.hit[0], r + places.hit[1]], side, lies: places.lies };
  }
  at(t: number): Spot {
    if (t <= this.hit) return this.before(t);
    const k = clamp((t - this.hit) / (this.end - this.hit), 0, 1);
    return midway(this.before(this.hit), this.downAt, k * (2 - k));
  }
  heading(): number {
    return Math.PI;
  }
  fallen(t: number): number {
    return fallen(t - this.falls);
  }
}

export class PassPlay extends Play {
  readonly end: number;
  private readonly passer: Man;
  private readonly got: number;
  /** When the ball leaves his hand, he is brought down, or he takes off. */
  private readonly key: number;
  private readonly passerAt: (t: number) => Spot;
  private readonly routes = new Map<Man, Route>();
  private readonly pocket: Pocket;
  private readonly cover: Cover;
  private readonly blocks = new Blocks();
  private readonly thrown: Throw | undefined;
  /** Defenders who have to be at the ball as it comes. */
  private readonly atBall: Meeting[] = [];
  private readonly floors: number;
  private readonly looks: { t: number; at: Man }[];

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    const passer = men.find((m) => m.job("QUARTERBACK") !== undefined) ?? men.find((m) => m.position === "QB") ?? men[0]!;
    this.passer = passer;
    const gun = passer.home[0] < -3;
    this.got = snapTakes(passer.home[0]);
    const nth = film.beats.findIndex((b) => KEYS.has(b.kind));
    const key = film.beats[nth];
    const before = film.beats.slice(0, Math.max(0, nth));
    const at = key?.at ?? 2;

    // ---- the routes, and the time the play needs
    const jams = this.beats("JAMMED");
    for (const man of this.team("ball")) {
      const job = man.job("ROUTE");
      if (job === undefined || man === passer) continue;
      const line = routeOf(man, job);
      const leaves = 0.05 + (man.own % 5) * 0.012 + (jams.some((b) => b.receiver === man.id) ? 0.3 : 0);
      this.route(man, line, undefined, leaves, job.route);
    }
    this.untangle();
    const least = { THROW: gun ? 1.15 : 1.5, SACK: gun ? 1.9 : 2.2, THROWN_AWAY: gun ? 1.7 : 2, CARRY: gun ? 1.7 : 2 }[key?.kind as "THROW"] ?? 1.7;
    let when = Math.max(longer(at), least);
    const throws = key !== undefined && isBeat("THROW")(key) ? key : undefined;
    const target = this.find(throws?.to);
    let aimed: { s: number; spot: Spot; flies: number } | undefined;
    if (throws !== undefined && target !== undefined) {
      const caught = this.beats("CATCH")[0];
      const route = this.routes.get(target) ?? this.route(target, routeOf(target, { player: target.id, kind: "ROUTE", route: "Flat", yards: 1 }), undefined, 0.3, "Flat");
      const job = target.job("ROUTE");
      const depth = Math.min(caught?.by === target.id ? caught.yards : (job?.yards ?? 1), film.start.yardsToGo + 8);
      const hand: Spot = [gun ? passer.home[0] - 2 : -6.5, passer.home[1]];
      const flies = (p: Spot): number => {
        const far = apart(hand, p);
        return (far / PACE[throws.touch]) * (1 + Math.max(0, far - 18) * 0.011);
      };
      const lane = job?.to === undefined ? target.home[1] : LANE[job.to.horizontal];
      const s = meetsBall(route.line, route.name, depth, lane, (p, along) => when + flies(p) - route.leaves - reaches(route.go, along));
      const spot = route.line.at(s);
      when = Math.max(when, route.leaves + reaches(route.go, s) - flies(spot) + 0.05);
      aimed = { s, spot, flies: flies(spot) };
      this.route(target, route.line, settles(route.line, target.legs, s, when + aimed.flies - route.leaves), route.leaves, route.name);
    }
    this.key = when;
    const clock = (sec: number): number => (sec <= at ? (longer(sec) / longer(at)) * when : when + sec - at);
    // out of the pocket he goes where his man is, or where the one who catches him comes from
    const leads = aimed?.spot[1] ?? (key?.kind === "CARRY" ? this.find(this.beats("TACKLE")[0]?.by ?? this.beats("MISSED_TACKLE")[0]?.by)?.home[1] : undefined);
    this.passerAt = this.drops(before.filter(isBeat("PASSER")), clock, key !== undefined && isBeat("SACK")(key) ? key.yards : undefined, leads);
    this.looks = this.beats("LOOK").flatMap((b) => {
      const man = this.find(b.receiver);
      return man === undefined ? [] : [{ t: clock(b.at ?? 0), at: man }];
    });

    // ---- what becomes of it
    const after = film.beats.slice(nth + 1);
    this.thrown = aimed !== undefined && target !== undefined ? this.flight(target, aimed, after) : key?.kind === "THROWN_AWAY" ? this.away() : undefined;
    this.carry = this.whoHasIt(key, after);
    this.floors = this.thrown === undefined ? this.key : this.thrown.lands + (this.thrown.first === undefined ? 0.12 : 0.55);
    this.end = this.carry?.end ?? this.floors;

    // ---- the rush, the protection and the coverage
    const gets = new Map<PlayerId, number>();
    const shaken = new Map<PlayerId, number>();
    if (key !== undefined && isBeat("SACK")(key) && this.carry?.last !== undefined) gets.set(this.carry.last.man.id, this.key);
    const hits = this.beats("HIT");
    this.hurt = hits.filter((b) => b.when === "THROWING").map((b) => b.by);
    for (const by of this.hurt) gets.set(by, this.key + 0.04);
    for (const b of hits) if (b.when === "SHAKEN_OFF") shaken.set(b.by, clock(b.at ?? 1) + 0.25);
    const pickups = before.filter(isBeat("BLOCK"));
    const pairs = [...this.team("ball").map((by) => ({ by, on: this.find(by.job("PROTECT")?.man) })), ...pickups.map((b) => ({ by: this.find(b.by), on: this.find(b.on) }))]
      .filter((p, i, all): p is { by: Man; on: Man } => p.by !== undefined && p.on !== undefined && all.findIndex((q) => q.by === p.by) === i);
    this.pocket = new Pocket({ men, passer, pairs, rushers: this.beats("RUSHER"), clock, gets, shaken, passerAt: this.passerAt, early: (m) => this.early(m) });
    const room = this.thrown?.to === undefined ? undefined : this.atBall.length > 0 ? 1.3 : this.beats("CATCH")[0]?.contested === true ? 0.9 : undefined;
    this.cover = new Cover({
      defenders: this.team("other").filter((m) => !this.pocket.rushes(m)), runners: [...this.routes.values()], windows: this.beats("WINDOW"), clock, key: this.key, passerAt: this.passerAt,
      ...(target === undefined ? {} : { target: { man: target, ...(room === undefined ? {} : { room }) } }),
    });
    for (const b of after.filter(isBeat("BLOCK"))) this.blocks.send(this.find(b.by), this.find(b.on), b.went, (this.carry?.takes ?? this.key) + 0.1, { space: true });
    this.follow(gun);
  }
  private readonly hurt: PlayerId[];

  /** Two routes that would run into each other: the second waits a moment. */
  private untangle(): void {
    const all = [...this.routes.values()];
    all.forEach((late, i) => {
      for (let tries = 0; tries < 4; tries++) {
        const clash = all.slice(0, i).some((q) => {
          for (let t = 0.3; t < 4.5; t += 0.06) if (apart(this.routes.get(q.man)!.at(t), this.routes.get(late.man)!.at(t)) < 0.95) return true;
          return false;
        });
        if (!clash) return;
        const now = this.routes.get(late.man)!;
        this.route(late.man, now.line, now.go, now.leaves + 0.16, now.name);
      }
    });
  }
  private route(man: Man, line: Line, go: Going | undefined, leaves: number, name: string): Route {
    const runsIt = go ?? runs(line, man.legs, 0, rests(line, man.legs));
    const route: Route = { man, line, go: runsIt, leaves, name, at: (t) => line.at(runsIt(t - leaves)) };
    this.routes.set(man, route);
    return route;
  }

  /** The quarterback's way: his drop, every step the film tells of, and the place he is brought down at. */
  private drops(steps: readonly Beat<"PASSER">[], clock: (at: number) => number, sacked: number | undefined, leads: number | undefined): (t: number) => Spot {
    const { passer, key, got } = this;
    const [u, r] = passer.home;
    const gun = u < -3;
    const set = Math.min(gun ? 1.2 : 1.7, key - 0.12);
    const knots: Knot[] = [[0, u, r], [got, u - 0.1, r], [set, u - (gun ? Math.min(2.1, (set - got) * 2.6) : Math.min(6, (set - got) * 4)), r]];
    const last = (): Knot => knots[knots.length - 1]!;
    const go = (from: number, takes: number, du: number, dr: number): void => {
      const [t, a, b] = last();
      const begins = Math.max(from, t + 0.05);
      if (begins > key - 0.1) return;
      if (begins > t + 0.12) knots.push([begins, a, b]);
      knots.push([begins + takes, a + du, clamp(b + dr, -23, 23)]);
    };
    const near = this.team("other").filter((m) => m.job("RUSH") !== undefined && this.beats("RUSHER").some((b) => b.rusher === m.id));
    const away = -Math.sign(near.reduce((sum, m) => sum + Math.sign(m.home[1]), 0)) || (passer.own % 2 === 0 ? 1 : -1);
    for (const step of steps) {
      const t = clock(step.at ?? 0);
      const side = step.side === "LEFT" ? -1 : step.side === "RIGHT" ? 1 : step.does === "BREAKS_OUT" && leads !== undefined && Math.abs(leads) > 1 ? Math.sign(leads) : away;
      if (step.does === "STEPS_UP") go(t, 0.45, 1.4, 0.3 * away);
      else if (step.does === "SLIDES") go(t, 0.5, 0.2, 1.7 * side);
      else if (step.does === "SIDESTEPS") go(t, 0.35, 0, 0.95 * side);
      else if (step.does === "GIVES_GROUND") go(t, 0.5, -1.6, 0.1 * side);
      else if (step.does === "HEMMED_IN") go(t, 0.4, 0.15, 0.25 * side);
      else for (const [takes, du, dr] of [[0.45, -0.7, 1.7], [0.45, -0.2, 2.6], [0.5, 0.4, 2.9], [0.6, 0.6, 2.6]] as const) go(t, takes, du, dr * side);
    }
    if (sacked !== undefined) {
      // back to where he is brought down, in as many steps as that takes
      const to = sacked + 0.35;
      while (knots.length > 3 && last()[0] > key - Math.max(0.35, Math.abs(last()[1] - to) / 5)) knots.pop();
      knots.push([key, to, last()[2]]);
    }
    return glide(knots);
  }

  // ---- the ball in the air

  private flight(target: Man, aimed: { spot: Spot; flies: number }, after: readonly GamePlay["beats"][number][]): Throw {
    const { key } = this;
    const lands = key + aimed.flies;
    const { spot } = aimed;
    const one = <K extends GamePlay["beats"][number]["kind"]>(kind: K): Beat<K> | undefined => after.find(isBeat(kind));
    const from = this.passerAt(key);
    const far = Math.max(1, apart(from, spot));
    /** A step in front of him, where a defender cuts it off. */
    const inFront = (by: number): Spot => [spot[0] + ((from[0] - spot[0]) / far) * by, spot[1] + ((from[1] - spot[1]) / far) * by];
    const swats = this.find((one("BROKEN_UP") ?? one("TIPPED"))?.by);
    const picks = this.find(one("PICKED_OFF")?.by);
    const caught = one("CATCH");
    const made = { leaves: key, lands, to: target, spot, past: one("OUT_OF_REACH") !== undefined };
    const meets = (man: Man, t: number, at: Spot, side = 0): void => {
      this.atBall.push({ man, t, spot: at, side });
    };
    if (swats !== undefined) {
      // next to him, a little nearer to the passer: from there one arm is across in front of him. To the right of a man who
      // looks at the passer, or to his left, whichever this one comes from
      const [du, dr] = [(from[0] - spot[0]) / far, (from[1] - spot[1]) / far];
      const beside = (side: number): Spot => [spot[0] + du * 0.35 - dr * 0.75 * side, spot[1] + dr * 0.35 + du * 0.75 * side];
      const side = apart(beside(1), swats.home) < apart(beside(-1), swats.home) ? 1 : -1;
      meets(swats, lands, beside(side), side);
    }
    const first = swats ?? (picks !== undefined ? picks : made.past ? undefined : target);
    if (picks !== undefined) {
      const t = swats === undefined ? lands : lands + 0.8;
      const at = swats === undefined ? inFront(0.8) : midway(inFront(1.6), [Math.max(1, picks.home[0]), picks.home[1]], 0.12);
      if (picks !== swats) meets(picks, t, at);
      return { ...made, ...(first === undefined ? {} : { first }), has: { man: picks, t, spot: at } };
    }
    const by = this.find(caught?.by);
    if (caught === undefined || by === undefined) return { ...made, ...(first === undefined ? {} : { first }) };
    const deflected = swats !== undefined || (one("DROP") !== undefined && by !== target);
    if (by === target) {
      if (one("DROP") === undefined && !deflected) return { ...made, first: target, has: { man: by, t: lands, spot } };
      // he has it only at the second try, a few steps on
      const [u, r] = this.routes.get(by)!.at(lands + 0.45);
      return { ...made, first: first ?? target, has: { man: by, t: lands + 0.45, spot: [Math.min(u, Math.max(spot[0], (this.film.end.yards ?? 0) - 0.3)), r] } };
    }
    // off somebody's hands to a teammate: he goes for it from wherever he is
    const his = this.routes.get(by)?.at(lands) ?? by.home;
    const depth = Math.min(caught.yards, this.film.start.yardsToGo + 8);
    const reach = Math.min(Math.abs(his[1] - spot[1]), 6);
    const at: Spot = [depth, his[1] + Math.sign(spot[1] - his[1]) * reach];
    return { ...made, first: first ?? target, has: { man: by, t: lands + clamp(apart(his, at) / 6.5, 0.7, 1.4), spot: at } };
  }
  /** Nobody is open: over the nearer sideline with it. */
  private away(): Throw {
    const from = this.passerAt(this.key);
    const side = Math.sign(from[1]) || (this.passer.own % 2 === 0 ? 1 : -1);
    const spot: Spot = [Math.min(9 + (this.passer.own % 5), this.film.start.yardsToGo + 6), side * 28.5];
    return { leaves: this.key, lands: this.key + apart(from, spot) / 21, spot, past: true };
  }

  private whoHasIt(key: GamePlay["beats"][number] | undefined, after: readonly GamePlay["beats"][number][]): WithBall | undefined {
    const { film, passer, learned, thrown } = this;
    const { yardsToGo: toGo } = film.start;
    const yards = film.end.yards ?? 0;
    const shared = { toGo, find: this.find, over: learned.over, slower: learned.slower };
    if (key !== undefined && isBeat("SACK")(key)) {
      const by = this.find(key.by) ?? this.team("other").filter((m) => m.job("RUSH") !== undefined).sort((a, b) => Math.abs(a.home[1]) - Math.abs(b.home[1]))[0];
      return new Sacked(passer, this.got, this.key, this.passerAt, key.yards, by);
    }
    if (key?.kind === "CARRY") {
      const start = this.passerAt(this.key);
      const was = this.passerAt(this.key - 0.05);
      const side = Math.sign(start[1]) || (passer.own % 2 === 0 ? 1 : -1);
      const lane = Math.abs(start[1]) > 3.2 ? start[1] + side * 2 : side * 2.5;
      return new Carry({ man: passer, from: this.key, start, speed: apart(start, was) / 0.05, by: [[lerp(start[0], 0, 0.6), lerp(start[1], lane, 0.7)], [0, lane]], patience: 6.8, beats: after, end: yards, tackler: this.tackles(after, [yards, lane]), ...shared });
    }
    const has = thrown?.has;
    if (thrown === undefined || has === undefined) return undefined;
    const { man, t, spot } = has;
    if (man.side === "other") {
      const back = Math.max(0, spot[0]);
      const tackler = this.team("ball").filter((m) => m !== passer && !m.lineman).sort((a, b) => apart(this.routes.get(a)?.at(t) ?? a.home, [back * 0.3, spot[1]]) - apart(this.routes.get(b)?.at(t) ?? b.home, [back * 0.3, spot[1]]))[0];
      // he brings it back to where the league has the other side start, or goes down where he is when that is behind him
      return new Carry({ man, from: t, start: spot, speed: 2.5, beats: [], end: spot[0] > 0.6 ? 0 : spot[0], way: -1, tackler, ...shared });
    }
    const caught = after.findIndex(isBeat("CATCH"));
    const rest = after.slice(caught + 1);
    const route = this.routes.get(man);
    const was = route?.at(t - 0.08) ?? spot;
    const now = route?.at(t) ?? spot;
    const speed = man === thrown.to ? apart(was, now) / 0.08 : 3;
    // he runs on the way he was going, and turns up the field
    const on = Math.min(speed * 0.2, 1.5);
    const h = Math.max(0.01, apart(was, now));
    const next: Spot = [spot[0] + ((now[0] - was[0]) / h) * on, spot[1] + ((now[1] - was[1]) / h) * on];
    return new Carry({ man, from: t, start: spot, speed, by: man === thrown.to && on > 0.4 && next[0] < yards - 0.5 ? [next] : [], beats: rest, end: yards, tackler: this.tackles(rest, [yards, spot[1]]), ...shared });
  }
  /** Who brings him down; the nearest man not busy with a miss when the league does not say. */
  private tackles(after: readonly GamePlay["beats"][number][], spot: Spot): Man | undefined {
    const tackle = after.find(isBeat("TACKLE"));
    if (tackle === undefined) return undefined;
    const named = this.find(tackle.by);
    if (named !== undefined) return named;
    const missed = new Set(after.filter(isBeat("MISSED_TACKLE")).map((b) => b.by));
    return this.team("other").filter((m) => !missed.has(m.id) && m.job("RUSH") === undefined).sort((a, b) => a.from(spot) - b.from(spot))[0];
  }

  /** Where the ball is, from the snap on. */
  private follow(gun: boolean): void {
    const { passer, thrown, key, got, flights } = this;
    flights.push({ kind: "flies", from: 0, to: got, out: [0, 0, 0.16], into: passer, high: gun ? 0.25 : 0 }, { kind: "held", from: got, by: passer });
    if (thrown === undefined) return;
    const { lands, spot, first, has, past, to } = thrown;
    const flies = lands - key;
    const from = this.passerAt(key);
    const far = Math.max(1, apart(from, spot));
    const on = (yards: number): Spot => [spot[0] + ((spot[0] - from[0]) / far) * yards, spot[1] + ((spot[1] - from[1]) / far) * yards];
    if (first === undefined || past) {
      // over his head or in front of him, and onto the grass
      const down = to === undefined ? spot : on(3.6);
      flights.push({ kind: "flies", from: key, to: lands + (to === undefined ? 0 : 0.12), out: passer, into: [...down, 0.15], high: climbs(flies) });
      flights.push({ kind: "loose", from: lands + (to === undefined ? 0 : 0.12), at: [...down, 0.15], going: [((spot[0] - from[0]) / far) * 7, ((spot[1] - from[1]) / far) * 7], rises: 2.4 });
      return;
    }
    flights.push({ kind: "flies", from: key, to: lands, out: passer, into: first, high: climbs(flies) });
    if (has !== undefined && has.t > lands + 0.01) {
      flights.push({ kind: "flies", from: lands, to: has.t, out: first, into: has.man, high: has.man === first ? 0.35 : climbs(has.t - lands) + 0.4, tumbles: true });
    }
    if (has !== undefined) flights.push({ kind: "held", from: has.t, by: has.man });
    else {
      const away = first.side === "other" ? -1 : 0.8;
      const down = on(away * 1.2);
      flights.push({ kind: "flies", from: lands, to: this.floors, out: first, into: [down[0], down[1] + 0.8 * (first.own % 2 === 0 ? 1 : -1), 0.15], high: 0.25, tumbles: true });
      flights.push({ kind: "loose", from: this.floors, at: [down[0], down[1] + 0.8 * (first.own % 2 === 0 ? 1 : -1), 0.15], going: [away * 1.2, 0.8], rises: 1.5 });
    }
  }

  protected override dead(): Spot {
    if (this.carry !== undefined) return this.carry.at(this.t);
    const { thrown } = this;
    return thrown === undefined ? [0, 0] : [Math.min(thrown.spot[0], this.film.start.yardsToGo + 8), clamp(thrown.spot[1], -26, 26)];
  }
  protected override touching(a: Man, b: Man): boolean {
    const { thrown } = this;
    // two after the same ball
    if (thrown?.to !== undefined && Math.abs(this.t - thrown.lands) < 0.6 && (a === thrown.to || b === thrown.to) && this.atBall.some((m) => m.man === a || m.man === b)) return true;
    return super.touching(a, b);
  }
  protected override meetings(): Meeting[] {
    return [...this.atBall, ...super.meetings()];
  }
  protected override alsoAt(): Pick<Meeting, "man" | "t" | "spot">[] {
    const has = this.thrown?.has;
    return has === undefined || this.atBall.some((m) => m.man === has.man) ? [] : [has];
  }

  moments(): Moment[] {
    const { thrown, key } = this;
    const snap: Moment = { t: 0, what: "SNAP" };
    if (thrown === undefined) return this.carry?.way === -1 ? [snap, { t: key, what: this.film.end.points?.how === "SAFETY" ? "SAFETY" : "SACK" }] : [snap, { t: key, what: "RUNS" }, ...this.ending()];
    if (thrown.to === undefined) return [snap, { t: key, what: "THROWN_AWAY" }];
    const { first, has, lands } = thrown;
    const became: Moment = has !== undefined
      ? { t: has.t, what: has.man.side === "other" ? "PICKED_OFF" : "CATCH" }
      : { t: lands, what: thrown.past || first === undefined ? "INCOMPLETE" : first.side === "other" ? "BROKEN_UP" : "DROPPED" };
    return [snap, { t: key, what: "THROW" }, became, ...this.ending()];
  }
  override named(t: number): Named[] {
    const { thrown, key, end, passer, carry } = this;
    const out = super.named(t);
    if (thrown === undefined) {
      if (carry?.way === -1) for (const n of out) if (n.note === "TACKLE") n.note = "SACK";
      return out;
    }
    const { to, first, has, lands } = thrown;
    out.push({ man: passer, k: between(t, 0.6, key + 0.5) });
    if (to !== undefined && has?.man !== to) out.push({ man: to, k: between(t, key + 0.15, (has?.t ?? end) + 1.5), ...(first === to && has === undefined ? { note: "DROPPED" as const } : {}) });
    if (first?.side === "other" && has?.man !== first) out.push({ man: first, k: between(t, lands - 0.1, lands + 2.2), note: "BROKEN_UP" });
    // the man who ends up with it, from when it is on its way to him
    if (has !== undefined) for (const n of out) if (n.man === has.man && n.note === undefined) n.k = Math.max(n.k, between(t, has.man === to ? key + 0.15 : lands + 0.1, end + 2.4));
    if (has?.man.side === "other") out.push({ man: has.man, k: between(t, has.t, has.t + 2), note: "PICKED_OFF" });
    return out;
  }
  override watch(t: number): Watch {
    const { key, thrown, carry, end } = this;
    const near = super.watch(Math.min(t, 0));
    const wide = ease((t - 0.5) / 2);
    const drops: Watch = { at: [lerp(near.at[0], 8, wide), 0], z: 1, wide: lerp(near.wide, 40, wide) };
    if (thrown === undefined) {
      // a sack, or he takes off with it
      if (carry?.way !== -1) return this.follows(t, drops);
      const [u, r] = carry.at(Math.min(t, end));
      const k = ease((t - key + 0.9) / 1.3);
      return { at: [lerp(drops.at[0], u + 2, k), lerp(drops.at[1], r, k)], z: 1, wide: lerp(drops.wide, lerp(27, 20, ease((t - end + 0.4) / 1.4)), k) };
    }
    const flies = ease((t - key) / (thrown.lands - key + 0.2));
    const [u, r] = [Math.min(thrown.spot[0], this.film.start.yardsToGo + 8), clamp(thrown.spot[1], -24, 24)];
    return this.follows(t, { at: [lerp(drops.at[0], u + 2, flies), lerp(0, r * 0.94, flies)], z: 1, wide: lerp(drops.wide, 28, flies) });
  }

  // ---- a moment

  protected act(man: Man): void {
    const { t, carry, thrown, key } = this;
    const live = carry !== undefined && t >= (thrown === undefined ? key : carry.from);
    if (man === this.passer) return this.passes(man);
    if (live && man === carry.man) return this.runs(man, carry);
    if (live) return this.downTheField(man, carry, this.blocks);
    if (man === thrown?.has?.man && man !== thrown.to && t > thrown.leaves) return this.goesFor(man, thrown.has);
    if (man.side === "ball") {
      if (this.routes.has(man)) this.runsRoute(man, this.routes.get(man)!);
      else if (t < key + 0.35) this.pocket.protect(man, Math.min(t, key));
      else this.watches(man);
      return;
    }
    // whoever the film has at the ball, or at the man who catches it, is on his way while it is in the air
    const ball = this.atBall.find((m) => m.man === man);
    if (ball !== undefined) {
      const needs = man.from(ball.spot) / (man.legs.top * 0.8) + 0.35 + this.early(man);
      if (t > ball.t) return this.hasSwatted(man, ball);
      if (t > ball.t - needs && t > 0.5) return this.goesFor(man, ball);
    }
    if (carry !== undefined && !this.pocket.rushes(man) && t > key + 0.15 - this.early(man) && this.meets(man)) return;
    if (this.pocket.rushes(man)) {
      // the man who sacks him takes the last steps to him as any tackler does
      if (carry?.way === -1 && thrown === undefined && man === carry.last?.man && t > key - 0.45) {
        man.shoves = true;
        this.meets(man);
      } else if (t < key + 0.12) this.pocket.rush(man, t, (m) => this.onTheGrass(m));
      else if (man.fell !== undefined && this.onTheGrass(man)) return;
      else if (man.fell === undefined && this.hurt.includes(man.id)) {
        man.fell = t;
        this.onTheGrass(man);
      } else this.watches(man);
      return;
    }
    const jam = this.beats("JAMMED").find((b) => b.by === man.id);
    if (jam !== undefined && t > 0.1 && t < 0.75 && this.jams(man, this.find(jam.receiver))) return;
    if (thrown === undefined || t < key + 0.22 + (man.own % 4) * 0.04) this.cover.play(man, t);
    else if (t < thrown.lands) this.cover.breaks(man, t, thrown.spot, thrown.lands, this.roomAt());
    else this.watches(man);
  }
  /** He gets his hands on his man as he leaves the line; false when he is nowhere near him. */
  private jams(man: Man, on: Man | undefined): boolean {
    if (on === undefined || man.from(on.spot) > 2.4) return false;
    man.steer([on.u + 1.05, on.r + (man.r > on.r ? 0.2 : -0.2)], 4.5, { arrive: 0.2, push: 12 });
    man.face(man.toward(on.spot) + SQUARE, 8);
    man.eyes = man.toward(on.spot);
    man.does(man.from(on.spot) < 1.5 ? "engage" : "charge");
    return true;
  }
  private roomAt(): number {
    const target = this.thrown?.to;
    const route = target === undefined ? undefined : this.routes.get(target);
    return route === undefined ? 6 : this.cover.room(route, this.thrown!.lands);
  }

  /** To the ball, hands up as it comes. */
  private goesFor(man: Man, ball: { t: number; spot: Spot; side?: number }): void {
    const { thrown, t } = this;
    const from = this.passerAt(this.key);
    this.comesTo(man, ball.spot, ball.t, t > (thrown?.leaves ?? 0) ? from : man.spot);
    const left = ball.t - t;
    if (left < 0.45) {
      man.arms = this.thrown?.has?.man === man ? "reach" : swats(ball);
      man.armsOn = ease((0.45 - left) / 0.32);
      man.face(man.toward(from), 8);
    }
  }
  /** He got a hand on it, and it is gone. */
  private hasSwatted(man: Man, ball: Meeting): void {
    const since = this.t - ball.t;
    man.arms = swats(ball);
    man.armsOn = 1 - ease(since / 0.35);
    if (man.own % 3 === 0 && since < 2) {
      man.fell ??= this.t;
      if (this.onTheGrass(man, 0.8)) return;
    }
    man.coast(0.94);
    man.does("run");
  }

  private passes(man: Man): void {
    const { t, key, carry, thrown, passerAt, got } = this;
    if (carry !== undefined && carry.man === man && t >= key) return this.runs(man, carry);
    const look = [...this.looks].reverse().find((l) => l.t <= t && l.t > 0.6)?.at;
    const target = thrown?.to;
    const throwing = thrown !== undefined && t > key - 0.8;
    const eyes: Spot = throwing ? thrown.spot : look !== undefined ? (this.routes.get(look)?.at(t) ?? look.spot) : [16, man.r + Math.sin(t * 1.9 + man.own) * 7];
    if (t < key || thrown === undefined) {
      man.put(passerAt(Math.min(t, key)));
      man.eyes = man.toward(eyes);
      const onTheMove = man.speed > 3.4 && t > got + 0.9;
      man.face(onTheMove && !throwing ? man.going : clamp(man.toward(eyes), -1.1, 1.1), 7);
      if (t < got) man.does("stance");
      else man.does("pass", thrown === undefined ? 0 : this.throwAt(t));
      return;
    }
    if (this.hurt.length > 0) {
      // hit as he let it go
      man.floored = true;
      man.fell ??= t;
      man.u -= 0.9 * Math.max(0, 0.4 - (t - key)) * 0.1;
      if (this.onTheGrass(man, 1.3)) return;
    }
    const now = carry !== undefined && t > carry.takes ? carry.at(t) : (thrown.spot ?? man.spot);
    man.eyes = man.toward(now);
    man.face(clamp(man.toward(now), -1.4, 1.4), 4);
    const turns = carry !== undefined && carry.man.side === "other";
    // he follows through where he is, and steps out of it
    if (t < key + FOLLOWS) {
      man.coast(0.85);
      man.does("pass", this.throwAt(t));
      return;
    }
    if (turns && t > carry.takes) return this.downTheField(man, carry, this.blocks);
    man.steer([man.u + 1.5, man.r], target === undefined ? 1 : 2.2, { push: 4 });
    man.does("run");
  }
  /** How far through the throw he is: 0 to 1 the ball drawn back, to 2 let go, to 3 followed through, to 4 upright again. */
  private throwAt(t: number): number {
    const { key, got } = this;
    // not before he has the ball: what comes before the release is squeezed then
    const [from, back] = key - 0.75 >= got ? [key - 0.75, key - 0.25] : [got, got + ((key - got) * 2) / 3];
    if (t < back) return clamp((t - from) / (back - from), 0, 1);
    if (t < key) return 1 + (t - back) / (key - back);
    return 2 + Math.min(1, (t - key) / 0.27) + clamp((t - key - 0.27) / 1.13, 0, 1);
  }

  private runsRoute(man: Man, route: Route): void {
    const { t, thrown, carry, key } = this;
    const mine = thrown?.to === man;
    const s = route.go(t - route.leaves);
    const gone = thrown !== undefined && !mine && t > thrown.leaves + 0.45;
    const second = mine && thrown!.has?.man === man && thrown!.has.t > thrown!.lands;
    if (mine && t > thrown!.lands && !second) return this.missedIt(man);
    if (gone) {
      // the ball is somewhere else: he turns to it
      man.steer(midway(man.spot, thrown.spot, 0.35), 4.5);
      man.faceOn(thrown.spot, 5);
      man.eyes = man.toward(thrown.spot);
      man.does("run");
      return;
    }
    const jammer = this.beats("JAMMED").find((b) => b.receiver === man.id);
    if (s < route.line.length - 0.05) {
      man.put(route.at(t));
      if (man.speed > 0.8) man.face(mine && t > thrown!.lands - 0.35 && man.speed < 6.5 ? man.toward(this.passerAt(key)) : man.going, 10);
      man.does(jammer !== undefined && t > 0.2 && t < 0.75 ? "engage" : "run");
    } else {
      // at the end of it he shows himself to the passer
      const [u, r] = route.line.at(route.line.length);
      man.steer([u - 0.2, r - Math.sign(r) * 0.8 * ease((t - 2.5) / 2)], 1.6);
      man.face(man.toward(this.passerAt(Math.min(t, key))), 6);
      man.does("run");
    }
    if (!mine || t < thrown!.leaves - 0.35) return;
    man.eyes = man.toward(this.passerAt(key));
    const left = (second ? thrown!.has!.t : thrown!.lands) - t;
    if (left > (second ? 0.8 : 0.42)) return;
    man.arms = thrown!.past ? "stretch" : "reach";
    man.armsOn = ease((0.42 - left) / 0.3);
    if (carry === undefined && !thrown!.past) return;
    const contested = this.beats("CATCH")[0]?.contested === true;
    if (contested || thrown!.past) man.hop = 0.42 * Math.max(0, 1 - ((left - 0.02) / 0.28) ** 2);
  }
  /** It is past him, off his hands, or somebody else has it. */
  private missedIt(man: Man): void {
    const since = this.t - this.thrown!.lands;
    man.arms = this.thrown!.past ? "stretch" : "reach";
    man.armsOn = 1 - ease((since - 0.1) / 0.3);
    man.hop = this.thrown!.past ? 0.42 * Math.max(0, 1 - ((since + 0.02) / 0.28) ** 2) : 0;
    man.coast(0.95);
    man.eyes = man.toward(this.dead());
    man.faceOn(this.dead(), 5, 1.2);
    man.does("run");
  }
  /** The ball is gone, and he looks after it. */
  private watches(man: Man): void {
    const { thrown, t, key } = this;
    const at = thrown?.spot ?? this.dead();
    const jogs = ease((t - key - 0.5) / 0.8) * (at[0] > 3 ? 2.6 + (man.own % 5) * 0.3 : 0.6);
    man.steer([man.u + 2, lerp(man.r, at[1], 0.08)], jogs, { push: 4 });
    man.face(man.toward(at), 5);
    man.eyes = man.toward(at);
    man.does(man.speed > 1.2 ? "run" : "stand");
  }
}
