/**
 * A play being staged: 22 men, 60 moments a second. What decides it (who is open, who is beaten, who misses, where it
 * ends) is the film's (`GamePlay`, ADR-108); here is what is the same for every kind of play: how the men come to
 * the line, go after the man with the ball, bring him down, and get up again.
 */
import type { GamePlay, PlayBeat, PlayerId } from "@ff/contracts";
import { HZ, Track, type Act } from "./body.js";
import type { Blocks } from "./blocks.js";
import type { Meeting, WithBall } from "./carry.js";
import { between, clamp, ease, lerp } from "./math.js";
import { HANDS_REACH, type Man, type SideOfBall } from "./man.js";
import { apart, midway, type Spot } from "./path.js";
import type { Flight } from "./ball.js";

export type Beat<K extends PlayBeat["kind"]> = Extract<PlayBeat, { kind: K }>;
export const isBeat = <K extends PlayBeat["kind"]>(kind: K) => (b: PlayBeat): b is Beat<K> => b.kind === kind;

/** What one try at a play teaches the next, so that every man the film names is where he is needed when he is needed. */
export interface Learned {
  /** How far over the ball carrier goes to meet him, in yards. */
  over: Map<string, number>;
  /** How much sooner he leaves for it, in seconds. */
  early: Map<string, number>;
  /** How much of his top speed the ball carrier runs. */
  slower: number;
  /** Who brings a kick back down, when the film does not say and the man of the last try was not there. */
  tackler?: string;
}

/** What happens in a play, for the line under the picture and for whoever talks about it. */
export type What =
  | "SNAP" | "HANDOFF" | "THROW" | "THROWN_AWAY" | "RUNS" | "KICK" | "CATCH" | "DROPPED" | "BROKEN_UP" | "INCOMPLETE" | "PICKED_OFF"
  | "SACK" | "TACKLE" | "TOUCHDOWN" | "SAFETY" | "GOOD" | "NO_GOOD" | "TOUCHBACK" | "DOWNED";
export interface Moment {
  t: number;
  what: What;
}
/** A man whose name belongs on the picture now: `k` is how much of it shows (0 to 1), `note` what he has just done. */
export interface Named {
  man: Man;
  k: number;
  note?: "MISSED" | "TACKLE" | "SACK" | "BROKEN_UP" | "PICKED_OFF" | "DROPPED";
}
/** Where a camera looks: a place, how high over it, and how many yards of the field it takes in. */
export interface Watch {
  at: Spot;
  z: number;
  wide: number;
}

/** When the men leave the huddle, in seconds from the snap; and how long the picture stays after the whistle. */
export const FROM = -5.4;
export const AFTER = 4.4;
/** The most a man is moved aside in a sixtieth of a second, in yards. */
const MOST_ASIDE = 0.04;
/** A man on the grass: down this long after he left his feet, at rest a little after that, and up again this long after he fell. */
const DOWN_IN = 0.6;
const RESTS_IN = 0.4;
const LIES_FOR = 1.1;
/** How long getting up takes, while the play is on and after it. */
const UP_IN = { on: 1.5, over: 1.8 } as const;
/** So long after the whistle the man who brought him down starts to get up, and then the one who has had the ball. */
export const GETS_UP = { tackler: 0.6, carrier: 1.9 } as const;
/** A tackler is down this long after the runner starts to fall. */
const TACKLE_DOWN_IN = 0.62;
/** How far through a fall a man is, `since` seconds after it began: 1 down, 2 at rest. */
export const fallAt = (since: number, down = DOWN_IN): number => (since < down ? Math.max(0, since / down) : 1 + Math.min(1, (since - down) / RESTS_IN));
/** What a man does who is on the grass, or getting up from it. */
const GRASS: ReadonlySet<Act> = new Set<Act>(["fall", "tumble", "floored", "rise", "sit up"]);
/** How far apart two men who push each other stand best, in yards. */
const PUSHES = 1.1;
/** A man on the grass is this long either way from his hips, and others keep this far from him, in yards. */
const LONG = { half: 0.9, off: 0.75 } as const;
/** How far apart men stand on their feet, in yards: while the play is on, and when it is over and nobody has to be anywhere. */
const ROOM = { on: 1, over: 1.4 } as const;
/**
 * The way from the camera to the men who went down stays open while they lie: this long, and this wide either way past the
 * outermost of them, in yards, and until this long after the whistle.
 */
const OPEN = { long: 7, wide: 1.6, until: 3.4 } as const;
/** So many of his teammates come to a man who was brought down, and as near as this. */
const FRIENDS = { many: 2, near: 1.9 } as const;
/** Whether he is on the grass: most of the way down, and not yet halfway up. */
const isDown = ({ act, k }: Man): boolean => (act === "fall" || act === "tumble" || act === "floored" ? k > 0.6 : (act === "rise" || act === "sit up") && k < 0.5);
/** What of a man on the grass is nearest to a place: he lies along the way he faces. */
function nearestOf(man: Man, [u, r]: Spot): Spot {
  const [du, dr] = [Math.cos(man.turn), -Math.sin(man.turn)];
  const along = clamp((u - man.u) * du + (r - man.r) * dr, -LONG.half, LONG.half);
  return [man.u + du * along, man.r + dr * along];
}
/** Where a team gathers: this far behind the ball, or in front of it. */
const HUDDLE = { ball: -7.4, other: 5.2 } as const;

export abstract class Play {
  protected t = FROM;
  carry: WithBall | undefined;
  tracks: Track[] = [];
  /** How often it was tried. */
  tries = 0;
  /** When the ball is dead. */
  abstract readonly end: number;
  /** Where the ball is, in order. */
  readonly flights: Flight[] = [];

  constructor(readonly film: GamePlay, readonly men: readonly Man[], protected readonly learned: Learned) {
    men.forEach((man, i) => {
      man.nth = i;
    });
  }

  /** The middle of the ring a team comes to the line from. */
  protected gathers(side: SideOfBall): Spot {
    return [HUDDLE[side], 0];
  }
  /** Which sideline a man's team has: 1 to the offense's right. */
  benches: Record<SideOfBall, 1 | -1> = { ball: 1, other: -1 };
  /** Where the camera sits, on the play's own measure. */
  seen: Spot | undefined;
  protected benchOf(man: Man): Spot {
    return [man.u + (man.own % 7) - 3, 26 * this.benches[man.side]];
  }
  /** Where a man goes when it is over: to the next huddle, or off the field when the other side has the ball now. */
  protected goes(man: Man): Spot {
    const { end } = this.film;
    if (end.points !== undefined || end.lost !== undefined) return this.benchOf(man);
    const team = this.team(man.side);
    const a = (2 * Math.PI * (team.indexOf(man) + 0.35)) / team.length;
    return [(end.yards ?? 0) + HUDDLE[man.side] + Math.cos(a) * 2.5, Math.sin(a) * 2.5];
  }

  get to(): number {
    return this.end + AFTER;
  }
  protected readonly find = (id: PlayerId | string | undefined): Man | undefined => this.men.find((m) => m.id === id);
  protected team(side: SideOfBall): Man[] {
    return this.men.filter((m) => m.side === side);
  }
  protected beats<K extends PlayBeat["kind"]>(kind: K): Beat<K>[] {
    return this.film.beats.filter(isBeat(kind));
  }
  protected early(man: Man): number {
    return this.learned.early.get(man.id) ?? 0;
  }

  /** What a man does while the play is on. */
  protected abstract act(man: Man): void;
  /** Whether two men may touch: the man with the ball and the one who brings him down. */
  protected touching(a: Man, b: Man): boolean {
    const { carry, t } = this;
    if (carry === undefined || t < carry.hit - 0.5 || (a !== carry.man && b !== carry.man)) return false;
    return a === carry.last?.man || b === carry.last?.man;
  }
  /** Where the ball is dead: what everybody looks at when it is over. */
  protected dead(): Spot {
    return this.carry?.at(this.t) ?? [0, 0];
  }

  run(): void {
    const n = Math.ceil((this.to - FROM) * HZ) + 1;
    this.tracks = this.men.map(() => new Track(n));
    for (let i = 0; i < n; i++) {
      this.t = FROM + i / HZ;
      for (const man of this.men) {
        man.begin();
        if (this.t <= 0) this.lineUp(man);
        else if (this.t > this.end + 0.12) this.whistle(man);
        else this.act(man);
      }
      if (this.t > 0) {
        this.keepApart();
        this.pushing();
      }
      this.men.forEach((man, m) => man.record(this.tracks[m]!, i));
    }
  }

  /** Men who push each other bend into each other, and once they have met have their hands on each other's chests. */
  private pushing(): void {
    const push = (m: Man): boolean => m.act === "engage" || m.act === "charge";
    for (const man of this.men) {
      if (!push(man)) continue;
      // whoever he has already, as long as he is near; else the nearest man of the other side who pushes back
      let other = man.held as Man | null;
      if (other === null || !push(other) || man.from(other.spot) > HANDS_REACH.chest[1]) {
        other = null;
        for (const o of this.men) if (o.side !== man.side && push(o) && (other === null || man.from(o.spot) < man.from(other.spot))) other = o;
      }
      const far = other === null ? PUSHES : man.from(other.spot);
      man.bends(far);
      if (other === null) continue;
      // whoever lags squeezes the two together: they draw back toward where they stand best
      if (far < PUSHES && far > 1e-3 && !man.placed) {
        const give = Math.min((PUSHES - far) * 0.12, 0.012) / far;
        man.u += (man.u - other.u) * give;
        man.r += (man.r - other.r) * give;
      }
      if (man.on === null && man.act === "engage" && far <= HANDS_REACH.chest[man.held === other ? 1 : 0]) man.grips(other, "chest");
    }
  }

  // ---- before the snap

  /** Out of the huddle, to his spot, and set. */
  protected lineUp(man: Man): void {
    const { t } = this;
    const [u, r] = man.home;
    if (t <= FROM) {
      const team = this.team(man.side);
      const a = (2 * Math.PI * (team.indexOf(man) + 0.35)) / team.length;
      const round = man.side === "ball" ? 1.9 : 2.3;
      const [middle, across] = this.gathers(man.side);
      const gathers: Spot = [middle + Math.cos(a) * round, across + Math.sin(a) * round];
      // whoever has far to go is on his way already
      const far = apart(gathers, man.home);
      const away = far > 9.5;
      man.put(away ? midway(man.home, gathers, 9.5 / far) : gathers);
      [man.vu, man.vr] = away ? [((u - gathers[0]) / far) * 3.6, ((r - gathers[1]) / far) * 3.6] : [0, 0];
      man.turn = away ? man.going : Math.atan2(Math.sin(a), -Math.cos(a));
    }
    // a man in motion is under way when the ball is snapped
    const under = man.moving === undefined ? 0 : Math.min(0, Math.max(t, -1.1));
    const place: Spot = man.moving === undefined ? man.home : [u + man.moving[0] * under, r + man.moving[1] * under];
    const set = -1.5 - (man.own % 7) * 0.07 - (man.lineman ? 0.2 : 0);
    if (t < set) {
      const far = man.from(place);
      const leave = far > 8 ? 0 : 0.15 + (man.own % 5) * 0.09;
      if (t - FROM >= leave) man.steer(place, clamp(far / Math.max(0.3, set - 0.25 - t), 1.3, 6.4), { arrive: 0.45, push: 5 });
      man.face(far > 0.9 && man.speed > 0.8 ? man.going : man.waits, 6);
      man.does(man.speed > 0.35 || far > 0.5 ? "run" : "stand");
      return;
    }
    if (man.moving !== undefined && t > -1.1) {
      man.steer([place[0] + man.moving[0] * 0.2, place[1] + man.moving[1] * 0.2], Math.hypot(...man.moving) * 1.25, { arrive: 0.2, push: 6 });
      man.face(man.side === "ball" ? man.going : Math.PI, 7);
      man.does(man.side === "ball" ? "run" : "back");
      return;
    }
    const near = ease((t - set) / 0.35);
    const drift = man.side === "other" && man.position !== "DT" && man.set[0]! < 0.6 ? ease(-t / 0.6) * ease((t - set) / 0.8) : 0;
    man.put([lerp(man.u, place[0], near) + Math.sin(t * 1.3 + man.own) * 0.1 * drift, lerp(man.r, place[1], near) + Math.cos(t * 0.9 + man.own * 2) * 0.08 * drift]);
    man.face(man.waits, 6);
    man.does("stance");
    if (!man.lineman) man.eyes = man.toward([0, 0]);
  }

  // ---- after the man with the ball

  /** Where he has to run to meet the carrier, `gap` yards behind him and `aside` yards to one side. */
  protected meeting(man: Man, carry: WithBall, top: number, gap: number, aside: number): Spot {
    let ahead = 0;
    let place = carry.at(this.t);
    while (ahead < 3) {
      place = carry.at(Math.min(this.t + ahead, carry.scores ? carry.end + 1 : carry.end));
      if (man.from(place) <= top * ahead + gap) break;
      ahead += 0.08;
    }
    const h = carry.heading(this.t + ahead);
    return [place[0] - Math.cos(h) * gap - Math.sin(h) * aside, place[1] + Math.sin(h) * gap - Math.cos(h) * aside];
  }
  /** The next time the film has this man meet the ball carrier, once he has to be on his way to it. */
  protected due(man: Man): { meeting: Meeting; last: boolean } | undefined {
    const { carry, t } = this;
    if (carry === undefined) return undefined;
    const missed = carry.tries.find((m) => m.man === man && t < m.t + (carry.last?.man === man || carry.tries.some((o) => o.man === man && o.t > m.t) ? 0 : 9));
    const meeting = missed ?? (carry.last?.man === man ? carry.last : undefined);
    if (meeting === undefined) return undefined;
    const needs = man.from(meeting.spot) / (man.legs.top * 0.82) + 0.3 + this.early(man);
    return t >= meeting.t - needs ? { meeting, last: missed === undefined } : undefined;
  }
  /** Takes the straight way to a place, to be there at `t` and not before. */
  protected comesTo(man: Man, spot: Spot, t: number, eyes: Spot): void {
    const left = Math.max(1 / HZ, t - this.t);
    man.steer(spot, clamp(man.from(spot) / left, 0.9, man.legs.top * 1.12), { arrive: 0.1, push: left < 0.6 ? 13 : man.legs.first * 1.5 });
    man.face(man.speed > 3 && left > 0.4 ? man.going : man.toward(eyes), 9);
    man.eyes = man.toward(eyes);
    man.does(man.speed < 2.6 && left < 1.4 ? "ready" : "run");
  }
  /** Goes to the meeting the film gives him; false when he has none yet, or has had it and is up again. */
  protected meets(man: Man): boolean {
    const due = this.due(man);
    if (due === undefined || this.carry === undefined) return false;
    if (!due.last) return this.dive(man, this.carry, due.meeting);
    this.bringDown(man, this.carry, due.meeting);
    return true;
  }
  /** Runs after him with the others, and does not get there: that is for the man the film names. */
  protected pursue(man: Man, carry: WithBall, effort = 0.94): void {
    const now = carry.at(this.t);
    const rank = man.own % 5;
    const far = man.from(now);
    const side = man.r > now[1] ? -1 : 1;
    man.eyes = man.toward(now);
    // the runner comes his way: he is caught leaning, and lets him by
    for (let ahead = 0.1; ahead < 1.1; ahead += 0.1) {
      const [u, r] = carry.at(this.t + ahead);
      if (Math.abs(u - man.u) > 0.8 || Math.abs(r - man.r) > 2.1) continue;
      const aside = Math.sign(man.r - r) || 1;
      man.steer([man.u - 0.4 * carry.way, r + aside * 2.4], 4.2, { push: 9 });
      man.face(man.toward(now), 7);
      man.does(man.speed > 0.8 ? "back" : "ready");
      return;
    }
    const aim = this.meeting(man, carry, man.legs.top * effort, 1.9 + rank * 1.05, side * (0.8 + rank * 0.5));
    man.steer(aim, far < 2.4 ? 4.8 : man.legs.top * effort, { push: man.legs.first * 1.2 });
    man.faceOn(now, 8);
    man.does("run");
  }
  /** His chance at the man with the ball, and his miss; false once he is up again. */
  protected dive(man: Man, carry: WithBall, miss: Meeting): boolean {
    const late = this.t - miss.t;
    if (late < 0) {
      // still getting up from the one before
      if (man.fell !== undefined && man.fell < miss.t - 1 && this.onTheGrass(man)) return true;
      const wait = clamp(-late / 0.8, 0, 1);
      const aim: Spot = [miss.spot[0] + 0.7 * carry.way * wait, miss.spot[1] + miss.side * 0.5 * wait];
      man.steer(aim, clamp(man.from(aim) / Math.max(0.06, -late), 1.2, man.legs.top * 1.12), { arrive: 0.08, push: 15 });
      man.face(man.speed > 2.4 ? man.going : man.toward(carry.at(this.t)), 9);
      man.eyes = man.toward(carry.at(this.t));
      man.does(late > -0.3 ? "lunge" : "run", clamp((late + 0.3) / 0.3, 0, 1));
      man.fell = undefined;
      return true;
    }
    man.fell ??= this.t;
    return this.onTheGrass(man);
  }
  /** Goes down where he is, lies, and gets up again; false once he is up, and he is free to do something else. */
  protected onTheGrass(man: Man, lies = LIES_FOR): boolean {
    const fell = man.fell ?? this.t;
    const since = this.t - fell;
    const takes = fell + lies < this.end ? UP_IN.on : UP_IN.over;
    if (since >= lies + takes) return false;
    // he slides on with the speed he had, and is at rest well before he gets up: then nothing moves him
    if (since < lies - 0.1) man.coast(since < 0.5 ? 0.93 : 0.8);
    else {
      [man.vu, man.vr] = [0, 0];
      man.placed = true;
    }
    if (since < lies) man.does(man.floored ? "floored" : "fall", fallAt(since));
    else man.does(man.floored ? "sit up" : "rise", (since - lies) / takes);
    return true;
  }
  /** Where the man who brings him down is, next to him: from the hit on he moves with him, and slips off him as both go down. */
  private offOf(carry: WithBall, last: Meeting, t: number): Spot {
    const at = carry.at(last.t);
    const hit: Spot = [last.spot[0] - at[0], last.spot[1] - at[1]];
    return midway(hit, last.lies ?? hit, ease(carry.fallen(t)));
  }
  /** How far from that place he was at the hit; he closes it over a quarter of a second. */
  private caught: Spot = [0, 0];
  /** Runs him down: there when the film says so, and down with him. */
  protected bringDown(man: Man, carry: WithBall, last: Meeting): void {
    const left = last.t - this.t;
    if (left > 0) {
      this.comesTo(man, last.spot, last.t, carry.at(this.t));
      if (left < 0.3) man.does("lunge", 1 - left / 0.3);
      if (left < 0.2) man.grips(carry.man, "hips");
      man.fell = undefined;
      return;
    }
    if (man.fell === undefined) {
      const [at, [du, dr]] = [carry.at(this.t), this.offOf(carry, last, this.t)];
      man.fell = this.t;
      this.caught = [man.u + man.vu / HZ - at[0] - du, man.r + man.vr / HZ - at[1] - dr];
    }
    this.tackled(man, carry, last);
  }
  /** Has him round the hips and goes down with him, lies, and gets up. */
  private tackled(man: Man, carry: WithBall, last: Meeting): void {
    const at = carry.at(this.t);
    const [du, dr] = this.offOf(carry, last, this.t);
    const left = 1 - ease((this.t - last.t) / 0.25);
    man.put([at[0] + du + this.caught[0] * left, at[1] + dr + this.caught[1] * left]);
    const over = this.t - this.end;
    // while he is dragged along he hangs on; he goes down when the runner does
    const since = this.t - carry.falls;
    const down = fallAt(since, TACKLE_DOWN_IN);
    const h = carry.heading(this.t);
    if (down < 1) man.face(man.toward([at[0] + Math.cos(h) * 0.2, at[1] - Math.sin(h) * 0.2]), 9);
    if (over < GETS_UP.tackler) {
      if (since < 0) man.does("lunge", 1);
      else man.does("fall", down);
      man.grips(carry.man, "hips");
    } else man.does("rise", (over - GETS_UP.tackler) / UP_IN.over);
  }
  /** Everybody else, once there is a man to run down: his own side blocks for him, the other side comes. */
  protected downTheField(man: Man, carry: WithBall, blocks: Blocks): void {
    if (man.side === carry.man.side) {
      const block = blocks.of(man, this.t);
      if (block === undefined) this.escorts(man, carry);
      else blocks.drive(man, block, this.t, carry);
      return;
    }
    if (this.meets(man)) return blocks.loose(man);
    if (man.fell !== undefined && this.onTheGrass(man)) return;
    const block = blocks.against(man);
    if (block === undefined) this.pursue(man, carry, man.lineman ? 0.8 : 0.94);
    else blocks.resist(man, block, this.t, carry);
  }
  /** Down the field behind the ball, looking for somebody to block. */
  protected escorts(man: Man, carry: WithBall): void {
    const now = carry.at(this.t);
    const side = Math.sign(man.r - now[1]) || 1;
    man.steer([now[0] - (2.5 + (man.own % 4)) * carry.way, now[1] + side * (2.6 + (man.own % 3))], man.legs.top * (man.lineman ? 0.55 : 0.75));
    man.faceOn(now, 6, 1);
    man.does("run");
  }
  /** How far the man with the ball was from where his run starts, and when. */
  private off: { man: Man; t: number; by: Spot } | undefined;
  /** The man with the ball. */
  protected runs(man: Man, carry: WithBall): void {
    const { t } = this;
    const [u, r] = carry.at(t);
    if (this.off?.man !== man) this.off = { man, t, by: [man.u + man.vu / HZ - u, man.r + man.vr / HZ - r] };
    const left = 1 - ease((t - this.off.t) / 0.7);
    man.put([u + this.off.by[0] * left, r + this.off.by[1] * left]);
    if (man.speed > 1 && t < carry.hit) man.face(man.going, 11);
    const fallen = carry.fallen(t);
    if (fallen > 0) man.does(carry.floored ? "floored" : "tumble", fallen);
    // driven back before he goes down, he is still on his feet
    else man.does(carry.floored && t > carry.hit ? "back" : "run");
    man.arms = "tuck";
    man.armsOn = ease((t - carry.takes) / 0.22);
  }

  // ---- after the whistle

  protected whistle(man: Man): void {
    const { t, carry } = this;
    const over = t - this.end;
    const down = this.dead();
    if (carry !== undefined && man === carry.man && !carry.scores) {
      man.put(down);
      if (over < GETS_UP.carrier) man.does(carry.floored ? "floored" : "tumble", carry.fallen(t));
      else if (over < GETS_UP.carrier + UP_IN.over) man.does(carry.floored ? "sit up" : "rise", (over - GETS_UP.carrier) / UP_IN.over);
      else man.does("stand");
      man.arms = "tuck";
      man.armsOn = 1 - ease((over - GETS_UP.carrier) / 0.4);
      return;
    }
    if (carry?.last !== undefined && man === carry.last.man) {
      if (over >= GETS_UP.tackler + UP_IN.over) this.wander(man);
      else this.tackled(man, carry, carry.last);
      return;
    }
    if (man.fell !== undefined && this.onTheGrass(man)) return;
    if (carry?.scores === true && carry.way === 1 && this.celebrates(man, carry, over)) return;
    if (over < 1.1 + (man.own % 9) * 0.16) {
      // the nearest of his friends come to him, the others pull up
      const friend = this.friends(down).includes(man);
      const a = Math.atan2(man.r - down[1], man.u - down[0]);
      const place = this.leavesOpen(friend && man.from(down) > FRIENDS.near ? [down[0] + Math.cos(a) * FRIENDS.near, down[1] + Math.sin(a) * FRIENDS.near] : man.spot, man);
      if (man.from(place) > 0.1) man.steer(place, friend ? 4.4 : 2.6, { arrive: friend ? 1.4 : 0.5 });
      else man.coast();
      man.faceOn(down, 5, 1.6);
      man.eyes = man.toward(down);
      man.does("stand");
      return;
    }
    this.wander(man);
  }
  /** Who comes to the man who was brought down at `down`: settled as the whistle goes. */
  private friends(down: Spot): readonly Man[] {
    const { carry } = this;
    if (carry === undefined) return [];
    return (this.helpers ??= this.team(carry.man.side).filter((m) => m !== carry.man && m.fell === undefined && m.from(down) < 22).sort((a, b) => a.from(down) - b.from(down)).slice(0, FRIENDS.many));
  }
  private helpers: readonly Man[] | undefined;
  /** The place he wants, or the nearest beside the camera's way to the men who went down. */
  private leavesOpen(place: Spot, man: Man): Spot {
    const { seen, carry, end, t } = this;
    if (seen === undefined || carry === undefined || t > end + OPEN.until) return place;
    const down = this.dead();
    const other = carry.last?.man.spot ?? down;
    const middle = midway(down, other, 0.5);
    const far = apart(seen, middle);
    const [eu, er] = [(seen[0] - middle[0]) / far, (seen[1] - middle[1]) / far];
    const [u, r] = [place[0] - middle[0], place[1] - middle[1]];
    const [toward, off] = [u * eu + r * er, r * eu - u * er];
    const wide = OPEN.wide + Math.min(1, Math.abs((other[1] - down[1]) * eu - (other[0] - down[0]) * er) / 2);
    if (toward < 0 || toward > OPEN.long || Math.abs(off) >= wide) return place;
    const to = wide * (Math.sign(off) || (man.own % 2 === 0 ? 1 : -1)) - off;
    return [place[0] - er * to, place[1] + eu * to];
  }
  /** He scored: he slows down in the end zone and throws his arms up, and his teammates run to him. */
  private celebrates(man: Man, carry: WithBall, over: number): boolean {
    const at = carry.at(this.t);
    if (man === carry.man) {
      man.put(at);
      if (man.speed > 1) man.face(man.going, 8);
      else if (over > 1.2) man.face(Math.PI * 0.9, 3);
      man.does("cheer", ease((over - 0.7) / 0.4) * (1 - ease((over - 3.2) / 0.6)));
      return true;
    }
    if (man.side !== carry.man.side || man.from(at) > 45) return false;
    const a = Math.atan2(man.r - at[1], man.u - at[0]);
    const ring = 1.3 + (man.own % 4) * 0.35;
    const place = this.leavesOpen(man.from(at) > ring + 0.2 ? [at[0] + Math.cos(a) * ring, at[1] + Math.sin(a) * ring] : man.spot, man);
    if (man.from(place) > 0.1) man.steer(place, 5.6 + (man.own % 5) * 0.3, { arrive: 1.2 });
    else man.coast(0.9);
    man.faceOn(at, 6, 1.2);
    man.does(man.from(at) < 4 && man.own % 3 !== 0 ? "cheer" : "run", ease((over - 1) / 0.5));
    return true;
  }
  /** Off to where the next play starts. */
  protected wander(man: Man): void {
    const here = this.leavesOpen(man.spot, man);
    // out of the camera's way first, then on to where he is going
    const spot = man.from(here) > 0.1 ? here : this.leavesOpen(this.goes(man), man);
    const far = man.from(spot);
    man.steer(spot, lerp(1.75 + (man.own % 5) * 0.13, 4 + (man.own % 6) * 0.2, ease((far - 7) / 9)), { arrive: 0.9, push: 4.2 });
    man.face(far > 1 && man.speed > 0.5 ? man.going : man.toward([spot[0], 0]), 3.4);
    man.does("stand");
  }

  // ---- nobody stands inside anybody

  private keepApart(): void {
    const { men, t } = this;
    const moved = men.map(() => [0, 0] as [number, number]);
    for (let i = 0; i < men.length; i++) {
      for (let j = i + 1; j < men.length; j++) {
        const [a, b] = [men[i]!, men[j]!];
        if (Math.abs(a.u - b.u) > 2 || Math.abs(a.r - b.r) > 2) continue;
        // a man on his feet keeps off all of one who lies, not off his hips alone
        const [lowA, lowB] = [isDown(a), isDown(b)];
        const [from, to] = [lowA && !lowB ? nearestOf(a, b.spot) : a.spot, lowB && !lowA ? nearestOf(b, a.spot) : b.spot];
        const [du, dr] = [to[0] - from[0], to[1] - from[1]];
        const far = Math.hypot(du, dr);
        // two who line up closer than that (the center and a passer under him) get no farther apart than they were
        const least = lowA !== lowB ? LONG.off : t < 0.7 ? Math.min(ROOM.on, apart(a.home, b.home)) : lerp(ROOM.on, ROOM.over, ease((t - this.end - 0.3) / 0.8));
        if (far >= least || far < 1e-3 || this.touching(a, b)) continue;
        const [fa, fb] = [a.placed || (a.shoves && !b.shoves) ? 0 : 1, b.placed || (b.shoves && !a.shoves) ? 0 : 1];
        if (fa + fb === 0) continue;
        // they stop each other, and are eased apart
        const [nu, nr] = [du / far, dr / far];
        const closing = Math.min(4, Math.max(0, (a.vu - b.vu) * nu + (a.vr - b.vr) * nr) / (fa + fb));
        const k = Math.min((least - far) * lerp(0.18, 0.5, (least - far) / least), MOST_ASIDE);
        a.vu -= nu * closing * fa;
        a.vr -= nr * closing * fa;
        b.vu += nu * closing * fb;
        b.vr += nr * closing * fb;
        moved[i]![0] -= nu * k * fa;
        moved[i]![1] -= nr * k * fa;
        moved[j]![0] += nu * k * fb;
        moved[j]![1] += nr * k * fb;
      }
    }
    men.forEach((man, i) => {
      // a man between two others is not thrown about
      const [du, dr] = moved[i]!;
      const over = Math.max(1, Math.hypot(du, dr) / MOST_ASIDE);
      man.u += du / over;
      man.r += dr / over;
      if (man.placed) return;
      const quick = Math.max(1, man.speed / man.legs.top);
      man.vu /= quick;
      man.vr /= quick;
    });
  }

  // ---- is everybody where the film needs him?

  /** The meetings that did not come off: who was how far away, over (across the field) and in all. */
  protected missed(man: Man, t: number, spot: Spot): { over: number; far: number } {
    const track = this.tracks[this.men.indexOf(man)]!;
    const i = clamp(Math.round((t - FROM) * HZ), 0, track.length - 1);
    const at: Spot = [track.u[i]!, track.r[i]!];
    return { over: at[1] - spot[1], far: apart(at, spot) };
  }
  /** Every time and place the film needs a defender at. */
  protected meetings(): Meeting[] {
    return this.carry === undefined ? [] : [...this.carry.tries, ...(this.carry.last === undefined ? [] : [this.carry.last])];
  }
  /** What to do better next time; false when nothing needs to be. */
  learn(): boolean {
    const meets = this.meetings();
    let worst = 0;
    for (const m of meets) {
      const { over, far } = this.missed(m.man, m.t, m.spot);
      worst = Math.max(worst, far);
      if (far < 0.9) continue;
      this.learned.over.set(m.man.id, clamp((this.learned.over.get(m.man.id) ?? 0) + over * 0.6, -14, 14));
      this.learned.early.set(m.man.id, this.early(m.man) + 0.25 + far / m.man.legs.top);
    }
    if (worst > 3) this.learned.slower = Math.max(0.72, this.learned.slower - 0.07);
    return worst >= 0.9;
  }
  /** Where a man has to be at a moment, besides the meetings that can be learned. */
  protected alsoAt(): Pick<Meeting, "man" | "t" | "spot">[] {
    return [];
  }
  /** After the last try: whoever is still a step short of where the film needs him takes a little longer strides, and is there. */
  settle(): void {
    const { carry } = this;
    const before = new Map<Man, number>();
    for (const { man, t, spot } of [...this.meetings(), ...this.alsoAt()].sort((a, b) => a.t - b.t)) {
      const track = this.tracks[this.men.indexOf(man)]!;
      const nth = (at: number): number => clamp(Math.round((at - FROM) * HZ), 0, track.length - 1);
      const there = nth(t);
      const [du, dr] = [spot[0] - track.u[there]!, spot[1] - track.r[there]!];
      const far = Math.hypot(du, dr);
      // where he was needed before this he stays
      const takes = Math.max(0.05, Math.min(clamp(far / 1.4, 0.5, 2.6), t - (before.get(man) ?? 0.15)));
      before.set(man, t);
      if (far < 0.15) continue;
      const was = { u: track.u.slice(), r: track.r.slice() };
      const last = carry?.last?.man === man && carry.last.t === t ? carry.last : undefined;
      const short = (i: number): number => {
        const [u, r] = carry!.at(FROM + i / HZ);
        const [du, dr] = this.offOf(carry!, last!, FROM + i / HZ);
        return Math.hypot(was.u[i]! - u - du, was.r[i]! - r - dr);
      };
      // how long he has been on his feet since: a man on the grass is not slid anywhere
      let up = 0;
      // how much of it is left afterwards: none once he has hold of the man he brings down, or runs with the ball
      const left = (i: number): number => {
        const since = (i - there) / HZ;
        if (since <= 0) return ease(1 + since / takes);
        if (man === carry?.man) return 1 - ease(since / 0.7);
        if (i > there && !GRASS.has(track.act[i]!)) up += 1 / HZ;
        if (last === undefined) return 1 - ease((up - 1.2) / 2.5);
        return clamp(short(Math.min(i, nth(carry!.end))) / Math.max(0.1, short(there)), 0, 1);
      };
      for (let i = nth(t - takes); i < track.length; i++) {
        const k = left(i);
        track.u[i] = was.u[i]! + du * k;
        track.r[i] = was.r[i]! + dr * k;
      }
    }
  }

  // ---- what a screen makes of it

  /** What happened, in order. */
  abstract moments(): Moment[];
  /** How a man with the ball ends up. */
  protected ending(): Moment[] {
    const { carry, film, end } = this;
    if (carry === undefined) return [];
    return [carry.scores ? { t: end, what: "TOUCHDOWN" } : { t: carry.hit, what: film.end.points?.how === "SAFETY" ? "SAFETY" : "TACKLE" }];
  }
  /** The men the league speaks of in this play; nobody else is ever named. */
  private readonly told = new Set<string>();
  protected isTold(man: Man): boolean {
    if (this.told.size === 0) {
      for (const beat of this.film.beats) for (const id of Object.values(beat)) if (typeof id === "string") this.told.add(id);
    }
    return this.told.has(man.id);
  }
  /** Whose names belong on the picture at a moment. */
  named(t: number): Named[] {
    const { carry, end } = this;
    const out: Named[] = [];
    const before = between(t, FROM + 0.9, -0.3, 0.4);
    // whoever may have the ball in his hands soon, and not who it will be
    if (before > 0) for (const man of this.team("ball")) if (["QB", "RB", "FB", "WR", "TE"].includes(man.position) && this.film.snap !== undefined) out.push({ man, k: before });
    if (carry === undefined) return out;
    out.push({ man: carry.man, k: between(t, carry.takes + 0.2, end + 2.4) });
    for (const m of carry.tries) out.push({ man: m.man, k: between(t, m.t - 0.25, m.t + 1.5), note: "MISSED" });
    // the man who brings him down is named only when the film says it was he: else the staging chose him
    const downs = carry.last?.man.id;
    if (carry.last !== undefined && this.film.beats.some((b) => (b.kind === "TACKLE" || b.kind === "SACK") && b.by === downs)) out.push({ man: carry.last.man, k: between(t, carry.hit - 0.3, end + 2.4), note: "TACKLE" });
    return out;
  }
  /** Where the camera looks, before anybody smooths it. */
  watch(t: number): Watch {
    const near = ease((t + 1.6) / 1.8);
    return this.follows(t, { at: [lerp(8, 3.5, near), 0], z: 1, wide: lerp(45, 35, near) });
  }
  /** With the man who has the ball, a little ahead of him, and closer still when he is brought down. */
  protected follows(t: number, from: Watch): Watch {
    const { carry, end } = this;
    if (carry === undefined || t < carry.takes) return from;
    const goes = ease((t - carry.takes) / 1.4);
    const [u, r] = carry.at(Math.min(t, end + 0.6));
    const ahead = lerp(3.4, 0.6, ease((t - end + 0.3) / 1.4)) * carry.way;
    const close = lerp(24, 19, ease((t - end + 0.7) / 1.7));
    return { at: [lerp(from.at[0], u + ahead, goes), lerp(from.at[1], r, goes)], z: 1, wide: lerp(from.wide, close, goes) };
  }
}
