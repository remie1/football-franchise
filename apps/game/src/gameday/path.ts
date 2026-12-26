/**
 * A way to run, and how fast a man runs it. Places are [u, r]: yards up the field from the ball, yards to the
 * offense's right.
 */
import { clamp, ease, lerp, wrap } from "./math.js";
import { HZ } from "./body.js";

export type Spot = readonly [number, number];
export const apart = (a: Spot, b: Spot): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const midway = (a: Spot, b: Spot, k: number): Spot => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

/** A smooth line through points, measured along its length. */
export class Line {
  readonly points: Spot[] = [];
  private readonly far: number[] = [0];
  readonly length: number;

  constructor(through: readonly Spot[]) {
    const n = 24;
    const knots = through.filter((p, i) => i === 0 || apart(p, through[i - 1]!) > 1e-3);
    // by the root of the way between them, so that a short step next to a long one makes no loop (centripetal Catmull-Rom)
    const wide = knots.slice(1).map((p, i) => Math.sqrt(apart(p, knots[i]!)));
    const slope = (i: number, over: number, q: 0 | 1): number => {
      const [a, b, c] = [knots[i - 1], knots[i]!, knots[i + 1]];
      if (a === undefined || c === undefined) return a === undefined ? c![q] - b[q] : b[q] - a[q];
      const [before, after] = [wide[i - 1]!, wide[i]!];
      return ((b[q] - a[q]) / before - (c[q] - a[q]) / (before + after) + (c[q] - b[q]) / after) * over;
    };
    for (let i = 0; i < knots.length - 1; i++) {
      const [b, c] = [knots[i]!, knots[i + 1]!];
      const over = wide[i]!;
      const [m, w] = [[slope(i, over, 0), slope(i, over, 1)], [slope(i + 1, over, 0), slope(i + 1, over, 1)]] as const;
      for (let k = 0; k < n; k++) {
        const [t, t2, t3] = [k / n, (k / n) ** 2, (k / n) ** 3];
        const on = (q: 0 | 1): number => (2 * t3 - 3 * t2 + 1) * b[q] + (t3 - 2 * t2 + t) * m[q]! + (3 * t2 - 2 * t3) * c[q] + (t3 - t2) * w[q]!;
        this.points.push([on(0), on(1)]);
      }
    }
    this.points.push(knots[knots.length - 1]!);
    for (let i = 1; i < this.points.length; i++) this.far.push(this.far[i - 1]! + apart(this.points[i]!, this.points[i - 1]!));
    this.length = this.far[this.far.length - 1]!;
  }
  /** The place `s` yards along it. */
  at(s: number): Spot {
    const to = clamp(s, 0, this.length);
    let a = 0;
    let b = this.far.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (this.far[m]! <= to) a = m;
      else b = m;
    }
    return b === 0 ? this.points[0]! : midway(this.points[a]!, this.points[b]!, (to - this.far[a]!) / Math.max(1e-6, this.far[b]! - this.far[a]!));
  }
  /** How far along it the first point is that fits, or the best one. */
  first(fits: (p: Spot, s: number) => number): number {
    let best = 0;
    let least = Infinity;
    this.points.forEach((p, i) => {
      const off = fits(p, this.far[i]!);
      if (off < least - 1e-9) {
        least = off;
        best = this.far[i]!;
      }
    });
    return best;
  }
  near(spot: Spot): number {
    return this.first((p) => apart(p, spot));
  }
  /** Which way it goes there, measured as `Track.turn`. */
  heading(s: number): number {
    const a = this.at(s - 0.6);
    const b = this.at(s + 0.6);
    return Math.atan2(a[1] - b[1], b[0] - a[0]);
  }
  /** How sharply it turns there, in radians a yard. */
  bend(s: number): number {
    const [a, b, c] = [this.at(s - 0.5), this.at(s), this.at(s + 0.5)];
    return Math.abs(wrap(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]))) / 0.5;
  }
}

/** How a man goes along a line: how far along he is, `t` seconds after he starts. */
export type Going = (t: number) => number;
const going = (far: readonly number[]): Going => (t) => {
  const f = clamp(t * HZ, 0, far.length - 1);
  const i = Math.floor(f);
  return lerp(far[i]!, far[Math.min(far.length - 1, i + 1)]!, f - i);
};
/** When he has come `s` yards; 99 when he never does. */
export function reaches(go: Going, s: number, within = 20): number {
  if (go(within) < s - 1e-3) return 99;
  let [a, b] = [0, within];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (go(m) >= s) b = m;
    else a = m;
  }
  return b;
}

export interface Legs {
  /** His top speed, and how fast he gets there, in yards and seconds. */
  top: number;
  first: number;
}
/** Runs a line as fast as he can, slowing for the turns. `from`: his speed as he starts; `limit`: how fast he may be `s` yards along. */
export function runs(line: Line, legs: Legs, from = 0, limit: (s: number) => number = () => legs.top): Going {
  const far = [0];
  let s = 0;
  let v = from;
  while (s < line.length - 0.02 && far.length < 20 * HZ) {
    const turn = Math.max(line.bend(s), line.bend(s + v * 0.18), line.bend(s + v * 0.32));
    const most = Math.min(legs.top, limit(s + v * 0.12), Math.sqrt(9 / Math.max(turn, 0.02)));
    v = Math.max(0.4, v + clamp(most - v, -11 / HZ, (legs.first * (1 - (0.82 * v) / legs.top)) / HZ));
    s += v / HZ;
    far.push(Math.min(s, line.length));
  }
  return going(far);
}
/** How fast a man may be who comes to rest at the end of a line. */
export const rests = (line: Line, legs: Legs) => (s: number): number => Math.min(legs.top, Math.sqrt(11 * Math.max(0, line.length - s)) + 0.5);
/** The same, for a man who is to be `s` yards along at time `t`: he runs, then slows into the open and looks for the ball. */
export function settles(line: Line, legs: Legs, s: number, t: number): Going {
  const stops = rests(line, legs);
  const full = runs(line, legs, 0, stops);
  if (reaches(full, s) > t - 0.05) return full;
  const go = (slow: number, early: number): number[] => {
    const far = [0];
    let at = 0;
    let v = 0;
    while (at < line.length - 0.02 && far.length < 14 * HZ) {
      const k = ease((far.length / HZ - early) / 0.9);
      const most = Math.min(lerp(legs.top, slow, k), stops(at), Math.sqrt(9 / Math.max(line.bend(at + v * 0.18), 0.02)));
      v = Math.max(0.15, v + clamp(most - v, -7 / HZ, (legs.first * (1 - (0.82 * v) / legs.top)) / HZ));
      at += v / HZ;
      far.push(Math.min(at, line.length));
    }
    return far;
  };
  const when = Math.round(t * HZ);
  const at = (far: readonly number[]): number => far[Math.min(when, far.length - 1)]!;
  const early = Math.max(0.9, t * 0.36);
  let [slow, fast] = [0.15, legs.top];
  for (let i = 0; i < 22; i++) {
    const m = (slow + fast) / 2;
    if (at(go(m, early)) > s) fast = m;
    else slow = m;
  }
  let far = go((slow + fast) / 2, early);
  if (Math.abs(at(far) - s) > 0.4) {
    let [a, b] = [0.2, t];
    for (let i = 0; i < 22; i++) {
      const m = (a + b) / 2;
      if (at(go(0.15, m)) > s) b = m;
      else a = m;
    }
    far = go(0.15, (a + b) / 2);
  }
  return going(far);
}

/** A place at a time. */
export type Knot = readonly [t: number, u: number, r: number];
/** Goes smoothly from place to place, being at each when it is due, and rests at the first and the last. */
export function glide(knots: readonly Knot[]): (t: number) => Spot {
  const slope = (i: number, q: 1 | 2): number => {
    const [a, b, c] = [knots[i - 1], knots[i]!, knots[i + 1]];
    if (a === undefined || c === undefined) return 0;
    const [before, after] = [(b[q] - a[q]) / (b[0] - a[0]), (c[q] - b[q]) / (c[0] - b[0])];
    // never past a place where he turns back
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  };
  return (t) => {
    let i = 0;
    while (i < knots.length - 2 && knots[i + 1]![0] < t) i++;
    const [a, b] = [knots[i]!, knots[i + 1] ?? knots[i]!];
    const T = Math.max(1e-6, b[0] - a[0]);
    const k = clamp((t - a[0]) / T, 0, 1);
    const on = (q: 1 | 2): number => {
      const [k2, k3] = [k * k, k * k * k];
      return (2 * k3 - 3 * k2 + 1) * a[q] + (k3 - 2 * k2 + k) * T * slope(i, q) + (3 * k2 - 2 * k3) * b[q] + (k3 - k2) * T * slope(Math.min(i + 1, knots.length - 1), q);
    };
    return [on(1), on(2)];
  };
}
