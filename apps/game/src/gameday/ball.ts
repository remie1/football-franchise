/** Where the ball is: in a man's hands, in the air, or on the grass. */
import { HZ, type Track } from "./body.js";
import { clamp, lerp } from "./math.js";
import type { Man } from "./man.js";
import type { Spot } from "./path.js";

/** What the ball falls in a second, in yards a second. */
export const GRAVITY = 10.7;
/** How far over the straight line a ball climbs that is `t` seconds in the air. */
export const climbs = (t: number): number => (GRAVITY * t * t) / 8;
/** How high the middle of a ball is that lies on the grass, in yards. */
export const LIES = 0.12;

/** A place in the offense's measure and how high, in yards. */
export type Point = readonly [u: number, r: number, z: number];
export type Flight =
  /** In his hands from then on. */
  | { kind: "held"; from: number; by: Man }
  /** Through the air: from a man's hands or a place, to a man's hands or a place. `high`: how far over the straight line it climbs. */
  | { kind: "flies"; from: number; to: number; out: Man | Point; into: Man | Point; high: number; tumbles?: boolean }
  /** On the grass from then on, bouncing and rolling this way (yards a second); or stood on its end to be kicked. */
  | { kind: "loose"; from: number; at: Point; going: Spot; rises: number; stood?: boolean }
  /** In the stands from then on, where somebody keeps it. */
  | { kind: "gone"; from: number; at: Spot };

export const isPlace = (end: Man | Point): end is Point => Array.isArray(end);
/** The part of its way the ball is on at a moment: before the snap it lies where it will be snapped, or stands on its tee. */
export function flightAt(flights: readonly Flight[], t: number): { flight: Flight; nth: number } {
  let nth = 0;
  while (nth + 1 < flights.length && flights[nth + 1]!.from <= t) nth++;
  return { flight: flights[nth]!, nth };
}
/** How far a loose ball has come after `since` seconds, in yards for every yard a second it had; it slows down on the grass. */
export const rolls = (since: number): number => (1 - Math.exp(-1.4 * Math.max(0, since))) / 1.4;
/** How high a ball bounces `since` seconds after it came up at `rises` yards a second; each hop has less than half the height of the one before. */
export function bounces(since: number, rises: number): number {
  let left = Math.max(0, since);
  for (let v = rises; v > 0.35; v *= 0.62) {
    const lasts = (2 * v) / GRAVITY;
    if (left < lasts) return left * (v - (GRAVITY * left) / 2);
    left -= lasts;
  }
  return 0;
}

/** Where the ball is over the field, near enough for whoever watches it: the men as places, not as bodies. */
export function under(flights: readonly Flight[], place: (man: Man, t: number) => Spot, t: number): Spot {
  const { flight } = flightAt(flights, t);
  const at = (end: Man | Point, when: number): Spot => (isPlace(end) ? [end[0], end[1]] : place(end, when));
  if (flight.kind === "held") return place(flight.by, t);
  if (flight.kind === "gone") return flight.at;
  if (flight.kind === "loose") return [flight.at[0] + flight.going[0] * rolls(t - flight.from), flight.at[1] + flight.going[1] * rolls(t - flight.from)];
  const k = clamp((t - flight.from) / (flight.to - flight.from), 0, 1);
  const [a, b] = [at(flight.out, flight.from), at(flight.into, flight.to)];
  return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
}
/** Where a track has its man at a time; `from` is the time of its first moment. */
export const placeOn = (track: Track, from: number, t: number): Spot => {
  const i = clamp(Math.round((t - from) * HZ), 0, track.length - 1);
  return [track.u[i]!, track.r[i]!];
};
