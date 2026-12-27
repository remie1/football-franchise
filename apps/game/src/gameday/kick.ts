/** The kicks: kickoffs, punts, field goals and extra points. Only the kicker, the man who brings it back and where it ends are the league's; the rest is staged. */
import type { GamePlay } from "@ff/contracts";
import { GRAVITY, climbs, type Point } from "./ball.js";
import { Blocks } from "./blocks.js";
import { Carry } from "./carry.js";
import { between, clamp, ease, lerp } from "./math.js";
import type { Man } from "./man.js";
import { apart, glide, type Spot } from "./path.js";
import { FROM, Play, type Learned, type Moment, type Named, type Watch } from "./play.js";
import { PLACED, PUNTED, Strike, runUp } from "./strike.js";
import { HELD_AT } from "./units.js";

/** Who is who in `onTheField`'s order. */
const parts = (men: readonly Man[]) => {
  const ours = men.filter((m) => m.side === "ball");
  const theirs = men.filter((m) => m.side === "other");
  return { kicker: ours[0]!, rest: ours.slice(1), returner: theirs[0]!, theirs: theirs.slice(1) };
};
const across = (men: readonly Man[]): Man[] => [...men].sort((a, b) => a.home[1] - b.home[1]);
/** A number of the play's own, from 0 to 1, always the same for the same play. */
const chance = (film: GamePlay, salt: number): number => {
  const x = Math.sin(film.start.clockSeconds * 12.9898 + film.start.period * 78.233 + film.start.yardsToGo * 37.719 + salt * 9.17) * 43758.5453;
  return x - Math.floor(x);
};

/** A kick that comes down in the field: somebody brings it back, or it is dead where it lies. */
abstract class LongKick extends Play {
  protected readonly kicker: Man;
  protected readonly returner: Man;
  protected readonly blocks = new Blocks();
  /** When the foot meets the ball, and when it comes down. */
  protected abstract readonly kicked: number;
  protected abstract readonly down: number;

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    ({ kicker: this.kicker, returner: this.returner } = parts(men));
  }
  /** The run back, up the lane where the most of his own are, to where the league has it end; `far` is how far the men who are after him have to come. */
  protected bringsBack(down: number, start: Spot, yards: number, hunters: readonly Man[], far: (man: Man, to: Spot) => number): Carry {
    const { film, learned, returner } = this;
    const side = chance(film, 3) < 0.5 ? -1 : 1;
    const lane = start[1] * 0.5 + side * (3 + chance(film, 4) * 6);
    const tackler = this.find(learned.tackler) ?? [...hunters].sort((a, b) => Math.abs(a.home[1] - lane) - Math.abs(b.home[1] - lane))[Math.floor(chance(film, 5) * Math.min(3, hunters.length))]!;
    const by: Spot[] = yards > 7 ? [[start[0] - yards * 0.4, lerp(start[1], lane, 0.75)]] : [];
    const runs = (slower: number, from: number): Carry =>
      new Carry({ man: returner, from, start, by, speed: 1.5, beats: [], toGo: film.start.yardsToGo, end: start[0] - yards, way: -1, tackler, find: this.find, over: learned.over, slower });
    // not before somebody can be there to bring him down: he looks for his lane, or is hit as soon as he has the ball
    const soonest = (c: Carry): number => down + Math.max(0.45, far(tackler, c.last!.spot) / (tackler.legs.top * 0.86) + 0.55);
    let slower = learned.slower;
    let carry = runs(slower, down);
    while (carry.hit < soonest(carry) && slower > 0.5) carry = runs((slower -= 0.06), down);
    const waits = clamp(soonest(carry) - carry.hit, 0, 0.9);
    return waits > 0 ? runs(slower, down + waits) : carry;
  }
  /** Nobody says who brings him down: when the man picked is not there, the next try takes whoever was nearest. */
  override learn(): boolean {
    const last = this.carry?.last;
    if (!super.learn() || last === undefined) return false;
    const far = (man: Man): number => this.missed(man, last.t, last.spot).far;
    this.learned.tackler = this.team("ball").filter((m) => m !== this.kicker).reduce((a, b) => (far(b) < far(a) ? b : a)).id;
    return true;
  }
  protected override gathers(side: "ball" | "other"): Spot {
    return side === "ball" ? super.gathers(side) : [Math.max(8, this.returner.home[0] - 24), 0];
  }
  protected override dead(): Spot {
    return this.carry?.at(this.t) ?? this.lies;
  }
  moments(): Moment[] {
    const { film, kicked, down, end } = this;
    const snap: Moment[] = kicked > 0 ? [{ t: 0, what: "SNAP" }] : [];
    const became: Moment[] = this.carry !== undefined ? [{ t: down, what: "CATCH" }, ...this.ending()] : [{ t: film.end.by === "TOUCHBACK" ? down : end, what: film.end.by === "TOUCHBACK" ? "TOUCHBACK" : "DOWNED" }];
    return [...snap, { t: kicked, what: "KICK" }, ...became];
  }
  override named(t: number): Named[] {
    const { kicker, returner, kicked, down } = this;
    const out = super.named(t);
    if (this.isTold(kicker)) out.push({ man: kicker, k: between(t, FROM + 0.9, kicked + 1.2) });
    if (this.isTold(returner)) out.push({ man: returner, k: between(t, kicked + 1, down + 0.6) });
    return out;
  }
  /** With the ball, from one end of the field toward the other. */
  override watch(t: number): Watch {
    const { kicked, down, lies, returner } = this;
    const flies = ease((t - kicked - 0.1) / (down - kicked - 0.2));
    const start: Watch = { at: [this.opens, 0], z: 1, wide: lerp(66, 58, ease((t + 2) / 2)) };
    const [u, r] = this.carry === undefined ? lies : returner.home;
    return this.follows(t, { at: [lerp(start.at[0], lerp(u, lies[0], flies) - 7, flies), lerp(0, lerp(r, lies[1], flies) * 0.8, flies)], z: 1, wide: lerp(start.wide, 38, flies) });
  }
  /** Where the camera starts, in yards up the field from the ball. */
  protected abstract readonly opens: number;
  /** Where the ball is dead when nobody brings it back. */
  protected abstract readonly lies: Spot;
  protected override goes(man: Man): Spot {
    return this.benchOf(man);
  }
  protected stands(man: Man, eyes: Spot): void {
    man.coast(0.8);
    man.face(man.toward(eyes), 5);
    man.eyes = man.toward(eyes);
    man.does("stance");
  }
  /** Backs up or comes up under the ball, and takes it with both hands. */
  protected fields(man: Man, spot: Spot, at: number): void {
    const { t } = this;
    this.comesTo(man, spot, at, [0, 0]);
    man.face(Math.PI, 7);
    // he looks up at it, and stands nearly upright
    man.does(man.speed > 0.8 ? "back" : "ready", 0.55);
    man.arms = "reach";
    man.armsOn = ease((t - at + 0.75) / 0.5);
  }
}

/** From the 35, by the rules of 2025: ten and ten set five yards apart, and only the kicker and the returner move until the ball comes down. */
export class Kickoff extends LongKick {
  readonly end: number;
  protected readonly kicked = 0;
  protected readonly opens = 17;
  protected readonly down: number;
  protected readonly lies: Spot;
  private readonly strike = new Strike(PLACED, 0, [0, 0], 1.3, 0.3);
  /** From when he runs up to it, and until when his way is known. */
  private readonly starts = -2.3;
  private readonly known = 1.5;
  private readonly approach: (t: number) => Spot;

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    const { yardsToGo: toGo } = film.start;
    const kick = this.beats("KICK")[0];
    const back = this.beats("RETURN")[0];
    const { rest, theirs } = parts(men);
    // he comes to it at a run, and is carried on after it
    const strikes = this.strike.way(0.4, 0.5).filter(([t]) => t < 0.4);
    const [first, last] = [strikes[0]!, strikes[strikes.length - 1]!];
    this.approach = glide([...runUp(this.kicker.home, this.starts, [first[1], first[2]], first[0]), ...strikes, [1, last[1] + 2, last[2] + 0.1], [this.known, last[1] + 4, last[2] + 0.4]]);
    this.kicker.waits = this.kicker.toward([first[1], first[2]]);
    const aside = (chance(film, 1) - 0.5) * 17;
    if (kick?.yards !== undefined && back !== undefined) {
      this.down = 3.7 + kick.yards * 0.006;
      this.lies = [kick.yards, aside];
      this.carry = this.bringsBack(this.down, this.lies, back.yards, rest, (man, to) => apart(man.home, to));
      this.end = this.carry.end;
    } else {
      this.down = 4.05;
      this.lies = [toGo + 3 + chance(film, 2) * 4, aside];
      this.end = this.down + 0.5;
    }
    const into = this.carry === undefined ? ([...this.lies, 0.15] as const) : this.returner;
    this.flights.push({ kind: "flies", from: 0, to: this.down, out: [0, 0, 0.25], into, high: climbs(this.down), tumbles: true });
    if (this.carry !== undefined) this.flights.push({ kind: "held", from: this.down, by: this.returner });
    else this.flights.push({ kind: "loose", from: this.down, at: [...this.lies, 0.15], going: [3.5, aside * 0.05], rises: 3 });
    // every man of the front takes the one across from him
    const hunters = across(rest);
    across(theirs).forEach((by, i) => this.blocks.send(by, hunters[i], hunters[i] === this.carry?.last?.man || i % 3 === 1 ? "SHED" : "STANDOFF", this.down, { space: true }));
  }

  protected override lineUp(man: Man): void {
    if (man !== this.kicker) return super.lineUp(man);
    // he has set the ball on its tee and measured his steps already
    if (this.t <= FROM) man.turn = man.waits;
    this.kicks(man);
  }
  private kicks(man: Man): void {
    const { t, strike } = this;
    man.put(this.approach(t));
    if (t < this.starts) {
      man.eyes = man.toward([0, 0]);
      return man.does("stand");
    }
    if (t < strike.from) {
      man.face(lerp(man.waits, strike.turn(t), ease((t - strike.from + 0.6) / 0.6)), 8);
      man.eyes = man.toward([0, 0]);
      return man.does("run");
    }
    man.turn = strike.turn(t);
    if (t < 0.4) return man.does("kick", strike.k(t));
    man.eyes = man.toward(this.dead());
    man.does("run");
  }
  protected act(man: Man): void {
    const { t, carry } = this;
    if (man === this.kicker) {
      if (t < this.known) return this.kicks(man);
      // the last man back
      man.steer([Math.min(18, (carry?.at(t)[0] ?? 40) - 14), 0], 3.6);
      man.faceOn(this.dead(), 5);
      man.eyes = man.toward(this.dead());
      return man.does("run");
    }
    if (man === this.returner) {
      if (carry !== undefined && t >= this.down) return this.runs(man, carry);
      if (t < 0.7) return this.stands(man, [0, 0]);
      if (carry !== undefined) return this.fields(man, this.lies, this.down);
      // over his head: he lets it go
      man.steer([this.film.start.yardsToGo - 1, this.lies[1] * 0.7], 3);
      man.face(t < this.down - 0.3 ? Math.PI : man.toward(this.lies), 5);
      return man.does(man.speed > 0.7 ? "back" : "stand");
    }
    if (carry !== undefined && t >= this.down) return this.downTheField(man, carry, this.blocks);
    if (t < this.down) return this.stands(man, man.side === "ball" ? this.returner.spot : [0, 0]);
    man.coast();
    man.does("stand");
  }
}

/** Snapped back to a man who kicks it away. */
export class Punt extends LongKick {
  readonly end: number;
  protected readonly kicked = 2;
  protected readonly opens = 5;
  protected readonly down: number;
  protected readonly lies: Spot;
  private readonly strike: Strike;
  private readonly steps: (t: number) => Spot;
  /** Where it comes down, when it does not stay there. */
  private readonly bounces: Spot | undefined;
  /** The men at the ends of the line, who are off with the snap. */
  private readonly gunners: readonly Man[];
  private readonly downs: Man | undefined;

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    const { yardsToGo: toGo } = film.start;
    const far = this.beats("KICK")[0]?.yards ?? 42;
    const back = this.beats("RETURN")[0];
    const { rest, theirs } = parts(men);
    const [u, r] = this.kicker.home;
    this.gunners = rest.filter((m) => Math.abs(m.home[1]) > 12);
    // where his foot meets it, two steps from where he caught it
    const foot: Point = [u - PUNTED.way[0]![1], r - PUNTED.way[0]![2], 0.79];
    this.strike = new Strike(PUNTED, this.kicked, [foot[0], foot[1]]);
    this.steps = glide(this.strike.way());
    const aside = (chance(film, 1) - 0.5) * 22;
    this.down = this.kicked + 3.4 + (far - u) * 0.014;
    let stops = this.down;
    if (back !== undefined) {
      this.lies = [far, aside];
      this.carry = this.bringsBack(this.down, this.lies, back.yards, back.yards < 4 ? this.gunners : rest.filter((m) => m.home[0] > -2), (man) => (this.gunners.includes(man) ? 1 : 5));
    } else {
      const over = film.end.by === "TOUCHBACK";
      // it bounces and rolls: into the end zone, or until one of the men who chased it puts a hand on it
      this.lies = [over ? toGo + 3 : far, aside + 1.5];
      this.bounces = [Math.min(this.lies[0] - 6.5, toGo - 3), aside];
      stops = this.down + 1.7;
      this.downs = over ? undefined : [...this.gunners].sort((a, b) => Math.abs(a.home[1] - aside) - Math.abs(b.home[1] - aside))[0];
    }
    this.end = this.carry?.end ?? stops;

    // he lets it fall onto his foot
    const falls = 0.2;
    this.flights.push(
      { kind: "flies", from: 0, to: 0.75, out: [0, 0, 0.16], into: this.kicker, high: 0.4 }, { kind: "held", from: 0.75, by: this.kicker },
      { kind: "flies", from: this.kicked - falls, to: this.kicked, out: this.kicker, into: foot, high: climbs(falls) },
      { kind: "flies", from: this.kicked, to: this.down, out: foot, into: this.bounces === undefined ? this.returner : [...this.bounces, 0.15], high: climbs(this.down - this.kicked) },
    );
    if (this.bounces === undefined) this.flights.push({ kind: "held", from: this.down, by: this.returner });
    else {
      const half: Point = [lerp(this.bounces[0], this.lies[0], 0.62), lerp(this.bounces[1], this.lies[1], 0.6), 0.15];
      this.flights.push(
        { kind: "flies", from: this.down, to: this.down + 0.8, out: [...this.bounces, 0.15], into: half, high: 1.5, tumbles: true },
        { kind: "flies", from: this.down + 0.8, to: stops, out: half, into: [...this.lies, 0.15], high: 0.35, tumbles: true }, { kind: "loose", from: stops, at: [...this.lies, 0.15], going: [0, 0], rises: 0 },
      );
    }
    // the wall holds until the ball is gone; then his own turn and stay with the men who run by them
    const [wall, front] = [across(rest.filter((m) => m.lineman || Math.abs(m.home[1]) < 6)), across(theirs.filter((m) => Math.abs(m.home[1]) < 12))];
    front.forEach((by, i) => this.blocks.send(by, wall[i], wall[i] === this.carry?.last?.man ? "SHED" : "STANDOFF", this.down - 0.5, { space: true }));
    across(this.gunners).forEach((on, i) => this.blocks.send(across(theirs.filter((m) => Math.abs(m.home[1]) > 12))[i], on, on === this.carry?.last?.man ? "SHED" : "STANDOFF", this.down - 0.2, { space: true }));
  }

  protected act(man: Man): void {
    const { t, carry, kicked, down } = this;
    if (man === this.kicker) return this.punts(man);
    if (man === this.returner) {
      if (carry !== undefined && t >= down) return this.runs(man, carry);
      if (t < kicked + 0.4) return this.stands(man, [0, 0]);
      if (carry !== undefined) return this.fields(man, this.lies, down);
      // he gets away from it, so that it cannot touch him
      man.steer([this.bounces![0] + 1, this.bounces![1] - 9 * (Math.sign(this.lies[1]) || 1)], 3.4);
      man.faceOn(this.lies, 5);
      return man.does(man.speed > 0.7 ? "run" : "stand");
    }
    if (man === this.downs && t > kicked + 0.6) {
      this.comesTo(man, [this.lies[0] - 0.5, this.lies[1]], this.end, this.lies);
      if (this.end - t < 0.25) man.does("fall", 0.45);
      return;
    }
    if (carry !== undefined && t > down - 0.5 && (t >= down || man.side === "ball")) return man.side === "ball" && t < down ? this.covers(man) : this.downTheField(man, carry, this.blocks);
    if (man.side === "ball") return this.covers(man);
    this.rushes(man);
  }
  private punts(man: Man): void {
    const { t, strike } = this;
    if (t > strike.to) {
      man.steer([man.u + 2, man.r], 1.8);
      man.faceOn(this.dead(), 4);
      man.eyes = man.toward(this.dead());
      return man.does("stand");
    }
    man.put(this.steps(t));
    man.face(0, 6);
    if (t >= 0.8) return man.does("punt", strike.k(t));
    // his hands are out for it already
    man.eyes = man.toward([0, 0]);
    man.does("stance");
  }
  /** Holds his man off until the ball is gone, then runs his lane down the field; a gunner runs from the snap. */
  private covers(man: Man): void {
    const { t, kicked, down, lies } = this;
    const [u, r] = man.home;
    if (t > kicked && this.meets(man)) return;
    if (!this.gunners.includes(man) && t < kicked + 0.05) {
      man.steer([u - 0.9 * ease(t / 1.2), r], 2, { push: 8 });
      man.face(0, 6);
      return man.does(t > 0.45 && Math.abs(r) < 6 && u > -3 ? "engage" : "set");
    }
    // they fan out into their lanes, and close in on the man under the ball
    const wide = this.gunners.includes(man) ? r : clamp(r * 3.4, -17, 17);
    const to: Spot = [lies[0] - 3 - (man.own % 4), lerp(wide, lies[1], ease((t - kicked - 1) / 3) * 0.7)];
    const left = Math.max(0.3, down + (this.gunners.includes(man) ? 0.1 : 0.9) - t);
    man.steer(to, clamp(man.from(to) / left, 2, man.legs.top * 0.96));
    man.faceOn(lies, 7);
    man.eyes = man.toward(t > down - 1 ? this.returner.spot : to);
    man.does("run");
  }
  private rushes(man: Man): void {
    const { t, kicked } = this;
    const [u, r] = man.home;
    if (Math.abs(r) > 12) {
      // hip to hip with the gunner, all the way down
      const his = this.gunners.find((g) => Math.sign(g.home[1]) === Math.sign(r));
      if (his !== undefined && t > 0.25) {
        man.steer([his.u + 0.3, his.r - Math.sign(r) * 0.95], man.legs.top);
        man.faceOn(his.spot, 8);
        return man.does("run");
      }
      return this.stands(man, [0, r]);
    }
    if (t < kicked) {
      const deep = u > 3;
      man.steer(deep ? [u, r] : [0.35 - 0.8 * ease((t - 0.4) / 1.3), r], 3, { push: 8 });
      man.face(Math.PI, 6);
      return man.does(deep ? "ready" : t > 0.45 ? "engage" : "charge");
    }
    // turns and runs back in front of the men he has to hold up
    const to: Spot = [lerp(u, this.lies[0] - 8, clamp((t - kicked) / 3.4, 0, 1)), lerp(r * 2.6, this.lies[1], 0.3)];
    man.steer(to, man.legs.top * 0.8);
    man.faceOn([0, r], 6);
    man.does("run");
  }
}

/** A place kick: how fast it comes forward, and how high it is as it passes the posts. One from farther than `long` is lower there, and comes down before the stands. */
const PLACE = { speed: 22, high: 8.6, long: 48, low: 5 } as const;
/** The stands behind both end lines: how far behind, how high the heads in the first row are, and how much higher they get with every yard farther back. */
const STANDS = { behind: 11.2, up: 3.1, climb: 0.29 } as const;

/** Between the posts, or not. */
export class PlaceKick extends Play {
  readonly end: number;
  private readonly kicker: Man;
  private readonly holder: Man;
  readonly kicked = 1.32;
  private readonly strike = new Strike(PLACED, this.kicked, [HELD_AT, 0], 1.2, 0.25);
  /** From when he runs up to it. */
  private readonly starts = 0.2;
  private readonly approach: (t: number) => Spot;
  readonly good: boolean;
  /** When it passes the posts, and where. */
  readonly passes: number;
  readonly at: Point;

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    const { kicker, rest } = parts(men);
    [this.kicker, this.holder] = [kicker, rest[0]!];
    this.good = film.end.by === "GOOD";
    const posts = film.start.yardsToGo + 10;
    const far = posts - HELD_AT;
    const side = chance(film, 1) < 0.5 ? -1 : 1;
    const short = !this.good && far > 50 && chance(film, 2) < 0.4;
    const r = this.good || short ? (chance(film, 3) - 0.5) * 4.4 : side * (3.8 + chance(film, 3) * 3);
    const flies = far / PLACE.speed;
    this.passes = this.kicked + flies;
    // the higher it goes the longer it is in the air: as long as it takes to pass the posts that high, or to come down in front of them
    const high = far > PLACE.long ? PLACE.low : PLACE.high + chance(film, 4) * 0.8;
    const T = short ? (far - 3) / PLACE.speed : flies + (2 * high) / (GRAVITY * flies);
    const tee: Point = [HELD_AT, 0, 0.18];
    const after = (t: number): Point => [HELD_AT + PLACE.speed * t, (r * t) / flies, tee[2] + (GRAVITY / 2) * t * (T - t)];
    this.at = [posts, r, short ? 0 : after(flies)[2]];
    // when it meets the slope of the stands; one that comes down before them stays on the grass
    const b = (GRAVITY / 2) * T - STANDS.climb * PLACE.speed;
    const meets = (b + Math.sqrt(b * b - 2 * GRAVITY * (STANDS.up - tee[2] - STANDS.climb * (far + STANDS.behind)))) / GRAVITY;
    const seats = !short && PLACE.speed * meets > far + STANDS.behind;
    const down = seats ? meets : T;
    const to: Point = seats ? after(meets) : [after(T)[0], after(T)[1], 0.15];
    this.end = (short ? this.kicked + T : this.passes) + 0.35;
    const strikes = this.strike.way(0.15);
    const [first, last] = [strikes[0]!, strikes[strikes.length - 1]!];
    this.approach = glide([...runUp(kicker.home, this.starts, [first[1], first[2]], first[0]), ...strikes, [last[0] + 1, last[1] + 0.8, last[2] + 0.1]]);
    kicker.waits = kicker.toward([first[1], first[2]]);
    this.flights.push(
      { kind: "flies", from: 0, to: 0.48, out: [0, 0, 0.16], into: this.holder, high: 0.15 }, { kind: "held", from: 0.48, by: this.holder },
      { kind: "flies", from: 0.6, to: 0.78, out: this.holder, into: tee, high: 0 }, { kind: "loose", from: 0.78, at: tee, going: [0, 0], rises: 0, stood: true },
      { kind: "flies", from: this.kicked, to: this.kicked + down, out: tee, into: to, high: climbs(down), tumbles: true },
      seats ? { kind: "gone", from: this.kicked + down, at: [to[0], to[1]] } : { kind: "loose", from: this.kicked + down, at: to, going: [2, 0], rises: 2 },
    );
  }

  protected override dead(): Spot {
    return [Math.min(this.at[0], 30), this.at[1]];
  }
  moments(): Moment[] {
    return [{ t: 0, what: "SNAP" }, { t: this.kicked, what: "KICK" }, { t: this.passes, what: this.good ? "GOOD" : "NO_GOOD" }];
  }
  override named(t: number): Named[] {
    return this.isTold(this.kicker) ? [{ man: this.kicker, k: between(t, FROM + 0.9, this.kicked + 1.4) }] : [];
  }
  override watch(t: number): Watch {
    const { kicked, passes, at } = this;
    const near = ease((t + 1.6) / 1.8);
    const flies = ease((t - kicked) / (passes - kicked));
    const far = at[0];
    const wide = clamp(far + 12, 34, 62);
    return { at: [lerp(lerp(far * 0.42, far * 0.36, near) - 2, far - 5, flies), at[1] * 0.4 * flies], z: lerp(1, 3.4, flies), wide: lerp(lerp(wide + 6, wide, near), 36, flies) };
  }
  protected override goes(man: Man): Spot {
    return this.benchOf(man);
  }
  protected act(man: Man): void {
    const { t, kicked } = this;
    const [u, r] = man.home;
    if (man === this.kicker) {
      const { strike } = this;
      man.put(this.approach(t));
      if (t >= strike.from && t < strike.to) {
        man.turn = strike.turn(t);
        return man.does("kick", strike.k(t));
      }
      if (t < strike.from) man.face(lerp(man.waits, strike.turn(t), ease((t - this.starts) / 0.6)), 8);
      man.eyes = man.toward(t < kicked ? [HELD_AT, 0] : this.dead());
      return man.does(t < this.starts ? "stand" : "run");
    }
    if (man === this.holder) {
      man.coast(0.5);
      man.face(0, 4);
      man.eyes = man.toward(t < kicked + 0.1 ? [HELD_AT, 0] : this.dead());
      man.does("hold", ease((t - kicked - 0.7) / 0.8));
      return;
    }
    const holds = t < kicked + 0.35;
    const back = u > 3;
    if (holds) {
      man.steer(man.side === "ball" ? [u - 0.25 * ease(t / 0.6), r] : back ? [u, r] : [0.15 - 0.35 * ease((t - 0.3) / 0.9), r], 3.2, { push: 9 });
      man.face(man.side === "ball" ? 0 : Math.PI, 6);
      if (man.side === "other" && !back && man.own % 2 === 0 && t > kicked - 0.15) {
        // up with his arms as it is kicked
        const up = clamp((t - kicked + 0.15) / 0.5, 0, 1);
        man.does("jump", ease(up / 0.3));
        man.hop = 0.62 * 4 * up * (1 - up);
      } else man.does(back ? "ready" : t > 0.2 ? "engage" : "charge");
      return;
    }
    man.coast(0.9);
    man.face(man.toward(this.dead()), 4);
    man.eyes = man.toward(this.dead());
    man.does("stand");
  }
  protected override whistle(man: Man): void {
    const over = this.t - this.end;
    const glad = this.good ? man.side === "ball" : man.side === "other";
    if (over < 1.6 && glad && (man === this.kicker || man === this.holder || man.own % 3 === 0)) {
      man.coast(0.9);
      man.face(man.toward(this.kicker.spot), 3);
      man.does("cheer", ease(over / 0.4) * (1 - ease((over - 1.1) / 0.5)));
      return;
    }
    super.whistle(man);
  }
}
