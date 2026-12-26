/**
 * The shape of every route in the playbook, by its name. The league says how deep it goes and into which part of the
 * field it breaks (`PlayJob`); how a man gets there is staging.
 */
import type { HorizontalZone } from "@ff/contracts";
import { clamp } from "./math.js";
import type { Job, Man } from "./man.js";
import { Line, type Spot } from "./path.js";

/** The middle of each part of the field, in yards to the offense's right of its middle. */
export const LANE: Record<HorizontalZone, number> = { LW: -18.5, LH: -8.5, C: 0, RH: 8.5, RW: 18.5 };
/** Nobody runs a route over the sideline. */
const EDGE = 24.5;

/** `u0`, `r0`: where he lines up; `s`: 1 when he is right of the ball, -1 left; `d`: how deep; `to`: across, where it breaks to. */
interface Asked { u0: number; r0: number; s: number; d: number; to: number }
type Shape = (a: Asked) => Spot[];

/** Straight up the field to `d`. */
const stem = ({ u0, r0, s }: Asked, d: number, lean = 0): Spot[] => [[u0, r0], [u0 + (d - u0) * 0.5, r0 + s * lean * 0.6], [d, r0 + s * lean]];
const up: Shape = (a) => [...stem(a, a.d * 0.55, 0.7), [a.d, a.r0 + a.s * 0.5], [a.d + 14, a.r0 + a.s * 0.3]];
/** Up, stops, and comes back to the ball. */
const back = (past: number, out: number): Shape => (a) => [...stem(a, a.d), [a.d + past, a.r0 + a.s * 0.2 * Math.sign(out)], [a.d - 0.1, a.r0 + a.s * out]];
/** Over the middle and on to the other side, at one depth. */
const across: Shape = (a) => {
  const way = Math.sign(a.to - a.r0) || -a.s;
  const end = Math.abs(a.to - a.r0) > 7 ? a.to : a.r0 + way * 12;
  return [[a.u0, a.r0], [Math.min(2.4, a.d * 0.6), a.r0 + way * 1.8], [a.d, a.r0 + way * 7], [a.d, end], [a.d + 0.6, end + way * 7]];
};
/** To a spot, and sits down there. */
const sit: Shape = (a) => [[a.u0, a.r0], [a.d * 0.55, a.r0 + (a.to - a.r0) * 0.3], [a.d - 0.4, a.to], [a.d, a.to]];

const SHAPES: Record<string, Shape> = {
  Go: up,
  Fade: (a) => [...stem(a, a.d * 0.4, 0.6), [a.d, a.r0 + a.s * 3.4], [a.d + 6, a.r0 + a.s * 4]],
  Seam: (a) => [...stem(a, a.d * 0.35), [a.d * 0.6, a.r0 - a.s * 1.4], [a.d, a.r0 - a.s * 2], [a.d + 10, a.r0 - a.s * 2]],
  Post: (a) => [...stem(a, a.d * 0.55), [a.d, a.r0 - a.s * 6.5], [a.d + 12, a.r0 - a.s * 12]],
  Corner: (a) => [...stem(a, a.d * 0.6, -0.4), [a.d, a.r0 + a.s * 6], [a.d + 6, a.r0 + a.s * 11]],
  "Post-Corner": (a) => [...stem(a, a.d * 0.46), [a.d * 0.68, a.r0 - a.s * 3], [a.d, a.r0 + a.s * 3.5], [a.d + 7, a.r0 + a.s * 10]],
  Dig: (a) => [...stem(a, a.d - 0.6), [a.d, a.r0 - a.s * 1.6], [a.d, a.r0 - a.s * 9], [a.d, a.r0 - a.s * 18]],
  Out: (a) => [...stem(a, a.d - 0.4), [a.d, a.r0 + a.s * 1.4], [a.d, a.r0 + a.s * 7], [a.d + 0.2, a.r0 + a.s * 12]],
  Curl: back(1.3, -1.1),
  Hitch: back(0.8, -0.5),
  Comeback: back(1.8, 2.4),
  Stick: (a) => [...stem(a, a.d - 0.2), [a.d, a.r0 + a.s * 0.9], [a.d, a.r0 + a.s * 1.6]],
  Choice: (a) => [...stem(a, a.d - 0.2), [a.d, a.r0 + a.s * 1.2], [a.d - 0.2, a.r0 + a.s * 2.6]],
  Sit: sit,
  Spot: sit,
  Slant: (a) => [[a.u0, a.r0], [2.6, a.r0], [a.d, a.r0 - a.s * 4], [a.d + 5, a.r0 - a.s * 11]],
  Drag: across,
  "Shallow Cross": across,
  "Deep Cross": (a) => {
    const way = Math.sign(a.to - a.r0) || -a.s;
    return [[a.u0, a.r0], [a.d * 0.4, a.r0 + way * 1.2], [a.d * 0.85, a.r0 + way * 8], [a.d, a.r0 + way * 14], [a.d + 1, a.r0 + way * 24]];
  },
  Flat: (a) => [[a.u0, a.r0], [a.u0 + (a.d - a.u0) * 0.5, a.r0 + a.s * 2.4], [a.d, a.r0 + a.s * 7], [a.d + 0.6, a.r0 + a.s * 13]],
  Wheel: (a) => [[a.u0, a.r0], [Math.max(0.6, a.u0 + 1.4), a.r0 + a.s * 4], [4.4, a.r0 + a.s * 7.6], [a.d, a.r0 + a.s * 8.4], [a.d + 10, a.r0 + a.s * 8.4]],
  Whip: (a) => [[a.u0, a.r0], [a.d - 1, a.r0 - a.s * 1.4], [a.d, a.r0 - a.s * 2.6], [a.d, a.r0 + a.s * 1.6], [a.d + 0.2, a.r0 + a.s * 7]],
  Angle: (a) => [[a.u0, a.r0], [a.u0 + 2.8, a.r0 + a.s * 3.4], [Math.min(1.4, a.d * 0.4), a.r0 + a.s * 4.2], [a.d, a.r0 + a.s * 0.6], [a.d + 4, a.r0 - a.s * 5]],
  Swing: (a) => [[a.u0, a.r0], [a.u0 - 0.5, a.r0 + a.s * 3], [Math.max(a.u0, a.d - 0.6), a.r0 + a.s * 8], [a.d, a.r0 + a.s * 11.5], [a.d + 4, a.r0 + a.s * 14]],
  Bubble: (a) => [[a.u0, a.r0], [a.u0 - 0.9, a.r0 + a.s * 1.6], [a.d, a.r0 + a.s * 5], [a.d + 1.5, a.r0 + a.s * 8.5]],
  Screen: (a) => [[a.u0, a.r0], [a.u0 + 0.4, a.r0 + a.s * 0.4], [a.d - 0.6, a.r0 + a.s * 3.4], [a.d, a.r0 + a.s * 5.6]],
};

export function routeOf(man: Man, { route, yards, to }: Job<"ROUTE">): Line {
  const [u0, r0] = man.home;
  const lane = to === undefined ? r0 : LANE[to.horizontal];
  // a man over the ball or in the backfield breaks to the side his route goes to
  const s = Math.abs(r0) < 2 && Math.abs(lane) > 2 ? Math.sign(lane) : man.out;
  const points = (SHAPES[route] ?? up)({ u0, r0, s, d: yards, to: lane });
  return new Line(points.map(([u, r]) => [u, clamp(r, -EDGE, EDGE)]));
}

/** Routes that end with him turned back to the ball: he catches it where they end. */
const TURNS_BACK: ReadonlySet<string> = new Set(["Curl", "Hitch", "Comeback", "Stick", "Choice", "Sit", "Spot"]);
/**
 * How far along his route the ball meets him: `depth` yards up the field, at a place he can be in time for.
 * `spare` is how long he would have to wait for the ball there; below 0 he is late.
 */
export function meetsBall(line: Line, route: string, depth: number, lane: number, spare: (spot: Spot, s: number) => number): number {
  return line.first((p, s) => {
    const wait = spare(p, s);
    return Math.max(0, Math.abs(p[0] - depth) - 0.3) * 40 + (wait < 0 ? -wait * 5 : wait * 0.6) + Math.abs(p[1] - lane) * 0.1 + (TURNS_BACK.has(route) && line.length - s > 1.2 ? 30 : 0);
  });
}
