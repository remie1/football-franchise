/**
 * The way of a man with the ball, from where he gets it to where he is down. How far he goes, who misses him and
 * who brings him down are the film's; across the field, where nobody says, he goes where those men can meet him.
 */
import type { PlayBeat } from "@ff/contracts";
import { clamp, lerp } from "./math.js";
import type { Man } from "./man.js";
import { Line, midway, reaches, runs, type Going, type Spot } from "./path.js";

/** A defender who gets to him: where the two meet, and from which side he comes (1: the offense's right). */
export interface Meeting {
  man: Man;
  t: number;
  spot: Spot;
  side: number;
  /** For the one who brings him down: where he comes to lie, next to him. */
  lies?: Spot;
}
/** A man with the ball, from when he has it to where he is down: what everybody else goes by. */
export interface WithBall {
  readonly man: Man;
  /** When he starts to run, and when he has the ball. */
  readonly from: number;
  readonly takes: number;
  /** 1 toward the offense's goal line, -1 the other way. */
  readonly way: 1 | -1;
  /** He crosses the goal line. */
  readonly scores: boolean;
  /** When he is hit for the last time, and when he is down (or over the goal line). */
  readonly hit: number;
  readonly end: number;
  /** When he starts to fall: at the hit, or at the end of being dragged on. */
  readonly falls: number;
  /** He goes down on his back: driven back, or hit from the front. */
  readonly floored: boolean;
  /** The men who get to him and miss, in order, and the one who does not. */
  readonly tries: readonly Meeting[];
  readonly last: Meeting | undefined;
  at(t: number): Spot;
  /** Which way he goes, measured as `Track.turn`. */
  heading(t: number): number;
  /** How far he has fallen: 0 on his feet, 1 on the grass, 2 at rest. */
  fallen(t: number): number;
}
export interface CarryAsk {
  man: Man;
  /** When he starts to run, where, and how fast he is then. */
  from: number;
  start: Spot;
  speed?: number;
  /** Where he takes the ball on the way, when he does not have it from the start: the first of `by`. */
  takes?: boolean;
  /** Where he has to come through first: the hole. */
  by?: readonly Spot[];
  /** How fast he may be until he is through it. */
  patience?: number;
  /** What happens to him, in order. */
  beats: readonly PlayBeat[];
  /** Yards from the line of scrimmage to the goal line, and to where the ball is dead. */
  toGo: number;
  end: number;
  /** 1 toward the offense's goal line, -1 the other way (an interception, a kick coming back). */
  way?: 1 | -1;
  tackler: Man | undefined;
  find: (id: string) => Man | undefined;
  /** Learned from the last try: how far over each defender would like the meeting (yards), and whether he needs more time (1: none). */
  over: ReadonlyMap<string, number>;
  slower: number;
}

const WIDE = 22.5;

/**
 * Where the man who brings him down is, next to him: yards ahead of him and to the side he comes from. As he hits him, from
 * the side or straight from the front; and as they lie on the grass, where they still touch and neither is inside the other.
 */
const NEXT_TO = {
  side: { hit: [0.15, 0.95], lies: [0.15, 1.4] },
  front: { hit: [0.95, 0], lies: [1.15, 0.25] },
} as const;
/** Both places for a man with the ball who goes `heading`, on the field's measure. */
export function nextTo(heading: number, front: boolean, side: number): { hit: Spot; lies: Spot } {
  const [c, s] = [Math.cos(heading), Math.sin(heading)];
  const at = ([ahead, aside]: readonly [number, number]): Spot => [c * ahead + s * aside * side, -s * ahead + c * aside * side];
  const { hit, lies } = NEXT_TO[front ? "front" : "side"];
  return { hit: at(hit), lies: at(lies) };
}
/** A man comes at him from the front within this angle of the way he goes (radians), and no farther off his line than this. */
const FRONT = (50 * Math.PI) / 180;
const OFF_LINE = 4;
/** A hit from the front puts him on his back when the other man is this much heavier; else he still falls forward, past him. */
const HEAVIER = 1.12;
/** He is down this long after he starts to fall, at rest 0.4 seconds later; he starts no later than this before the whistle. */
export const DOWN_IN = 0.6;
const BY_END = 0.5;
export const fallsAt = (hit: number, end: number): number => Math.max(hit, end - BY_END);
/** How far a man has fallen `since` seconds after he began, evenly: 0 to 1 (down) to 2 (at rest). */
export const fallen = (since: number): number => (since < DOWN_IN ? Math.max(0, since / DOWN_IN) : 1 + Math.min(1, (since - DOWN_IN) / 0.4));

export class Carry implements WithBall {
  readonly man: Man;
  readonly from: number;
  readonly takes: number;
  readonly way: 1 | -1;
  readonly scores: boolean;
  readonly hit: number;
  readonly end: number;
  readonly falls: number;
  readonly floored: boolean;
  readonly tries: readonly Meeting[];
  readonly last: Meeting | undefined;
  private readonly line: Line;
  private readonly go: Going;
  private readonly hitAt: Spot;
  private readonly downAt: Spot;
  private readonly hitSpeed: number;

  constructor(ask: CarryAsk) {
    const { man, start, beats, toGo, end, tackler, find, over, slower } = ask;
    const way = ask.way ?? 1;
    this.man = man;
    this.from = ask.from;
    this.way = way;
    this.scores = way === 1 && end >= toGo - 0.01 && !beats.some((b) => b.kind === "TACKLE");
    const by = [...(ask.by ?? [])];
    const lane = (r: number): number => clamp(r, -WIDE, WIDE);

    const tackle = beats.find((b) => b.kind === "TACKLE");
    // he is hit a step before he is down, or drags or is driven the yards the film gives him
    const free = Math.max(0, (end - (by[by.length - 1] ?? start)[0]) * way);
    const drags = tackle?.kind === "TACKLE" && way === 1 ? tackle.yards - tackle.hit : 0;
    const falls = drags < 0 ? drags : Math.min(free * 0.6, Math.max(drags, 0.9));
    // on a touchdown pass he may be over the goal line as he catches it
    const hitU = this.scores ? Math.max(end, start[0]) : end - falls * way;
    // brought down before he is through the hole: somewhere on his way to it
    let short: Spot | undefined;
    while (by.length > 1 && (by[by.length - 1]![0] - hitU) * way > -0.3) short = by.pop();
    const points: Spot[] = [start, ...by];
    const here = (): Spot => points[points.length - 1]!;

    const missed: { man: Man; u: number }[] = [];
    let least = here()[0];
    for (const b of beats) {
      if (b.kind !== "MISSED_TACKLE") continue;
      const man = find(b.by);
      if (man === undefined) continue;
      const room = Math.max(0, (hitU - least) * way - 0.8);
      least += Math.min(room, Math.max(1.2, Math.min((b.yards - least) * way, room * 0.7))) * way;
      missed.push({ man, u: least });
    }
    const tries: { man: Man; spot: Spot; side: number }[] = [];
    for (const m of missed) {
      const pull = over.get(m.man.id) ?? 0;
      const [, r] = here();
      const side = Math.sign(m.man.r + pull - r) || 1;
      const next = lane(r - side * 1.5 + clamp(pull, -7, 7));
      points.push([m.u, next]);
      tries.push({ man: m.man, spot: [m.u, next + side * 1.15], side });
    }
    // then for open grass, or for the man who gets him
    const [u1, r1] = here();
    const gain = (hitU - u1) * way;
    const pull = tackler === undefined ? 0 : (over.get(tackler.id) ?? 0);
    const open = Math.sign(r1 || man.out);
    const drift = gain > 24 ? 5 : gain > 9 ? 3 : gain * 0.12;
    if (short !== undefined) {
      const along = clamp(((hitU - u1) * way) / Math.max(0.5, (short[0] - u1) * way), 0, 1);
      points.push([gain > 0.05 ? hitU : u1 + 0.05 * way, lane(lerp(r1, short[1], along) + clamp(pull, -2.5, 2.5))]);
    } else if (gain < 3 && Math.abs(pull) > 2 && !this.scores) {
      // no way up the field: across it, until somebody has him
      const across = lane(r1 + clamp(pull, -17, 17));
      const back = Math.min((hitU - u1) * way, 0) - Math.min(0.8, Math.abs(across - r1) * 0.1);
      points.push([u1 + back * way, lerp(r1, across, 0.45)], [hitU, across]);
    } else {
      const r2 = lane(r1 + (pull === 0 ? open * drift : clamp(pull, -9, 9)));
      if (gain > 9) points.push([lerp(u1, hitU, 0.45), lerp(r1, r2, 0.6)]);
      if (gain > 0.05 || points.length === 1) points.push([gain > 0.05 ? hitU : u1 + 0.05 * way, lerp(r1, r2, clamp(gain / 3, 0, 1))]);
    }
    if (this.scores) for (const [on, out] of [[3, 0.4], [6.5, 0.8]] as const) if (hitU + on < toGo + 9) points.push([hitU + on, lane(here()[1] + open * out)]);

    this.line = new Line(points);
    const through = by.length === 0 ? 0 : this.line.near(by[by.length - 1]!);
    const meets = tries.map((m) => this.line.near(points.find((p) => p[0] === m.spot[0] && Math.abs(p[1] - m.spot[1]) < 1.2) ?? m.spot));
    const legs = { top: man.legs.top * slower, first: man.legs.first * 1.1 };
    const goal = this.scores ? this.line.first(([u]) => Math.max(0, toGo - u)) : Infinity;
    this.go = runs(this.line, legs, ask.speed ?? 0, (s) => {
      let most = s < through ? (ask.patience ?? legs.top) : legs.top;
      for (const m of meets) if (Math.abs(s - m) < 1.4) most = Math.min(most, 6.2);
      return s > goal + 1 ? Math.max(1.4, legs.top - (s - goal) * 1.5) : most;
    });
    this.takes = this.from + (ask.takes === true ? reaches(this.go, this.line.near(by[0]!)) : 0);

    const done = this.scores ? goal : this.line.length - 0.03;
    this.hit = this.from + Math.min(20, reaches(this.go, done));
    this.hitAt = this.line.at(done);
    const run = this.hit - this.from;
    this.hitSpeed = Math.max(1.5, (this.go(run) - this.go(run - 0.06)) / 0.06);
    this.downAt = this.scores ? this.hitAt : [end, clamp(this.hitAt[1] + Math.sign(this.hitAt[1] - r1) * 0.2, -26, 26)];
    const fall = Math.abs(this.downAt[0] - this.hitAt[0]);
    this.end = this.scores ? this.hit : this.hit + clamp(fall / Math.min(4.5, this.hitSpeed), 0.34, 1.1);
    // they all miss before somebody does not
    this.tries = tries.map((m, i) => {
      const latest = this.hit - 0.4 * (tries.length - i);
      const t = this.from + Math.min(60, reaches(this.go, meets[i]!));
      if (t <= latest || latest < this.from + 0.2) return { ...m, t: Math.min(t, Math.max(this.from + 0.2, this.hit - 0.1)) };
      const [u, r] = this.line.at(this.go(latest - this.from));
      return { ...m, t: latest, spot: [u, r + m.side * 1.15] };
    });
    this.falls = fallsAt(this.hit, this.end);
    if (tackler === undefined || this.scores) {
      this.last = undefined;
      this.floored = false;
      return;
    }
    // when the film has him driven back, or a heavier man meets him from the front, he goes down on his back; else he falls
    // forward, with the other man at the side he comes from
    const h = this.line.heading(done);
    const [ahead, right]: [Spot, Spot] = [[Math.cos(h), -Math.sin(h)], [Math.sin(h), Math.cos(h)]];
    const to: Spot = [tackler.home[0] - this.hitAt[0], tackler.home[1] - this.hitAt[1]];
    const on = to[0] * ahead[0] + to[1] * ahead[1];
    const off = to[0] * right[0] + to[1] * right[1];
    const front = on > 0 && Math.abs(off) < Math.min(OFF_LINE, on * Math.tan(FRONT));
    this.floored = drags < 0 || (front && tackler.who.weightLb > man.who.weightLb * HEAVIER);
    const side = Math.sign(off + pull * right[1]) || 1;
    const { hit, lies } = nextTo(h, this.floored, side);
    this.last = { man: tackler, t: this.hit, spot: [this.hitAt[0] + hit[0], this.hitAt[1] + hit[1]], side, lies };
  }

  at(t: number): Spot {
    if (this.scores || t <= this.hit) return this.line.at(this.go(t - this.from));
    const k = clamp((t - this.hit) / (this.end - this.hit), 0, 1);
    return midway(this.hitAt, this.downAt, k * (2 - k));
  }
  heading(t: number): number {
    return this.line.heading(this.go(Math.min(t, this.hit) - this.from));
  }
  speed(t: number): number {
    const at = Math.min(t, this.hit) - this.from;
    return (this.go(at + 0.03) - this.go(at - 0.03)) / 0.06;
  }
  fallen(t: number): number {
    return this.scores ? 0 : fallen(t - this.falls);
  }
}
