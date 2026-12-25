/**
 * What a flat place shares: one wide picture of something that lies flat under the camera, seen at a slant
 * (the League's table). How near it is runs evenly from its far edge to its near one, so a line of sight
 * meets it where a little sum says, and what stands on it stays where it stands while the camera moves.
 *
 * The same sum is here twice: for the graphics card, and for the page.
 */
import type { Point } from "./Scene.js";

/** How near the picture's top edge is, how much nearer its bottom edge, and the most that anything on it is. */
export type Plane = readonly [number, number, number];

/** How near the ground is at height `y` of the picture. */
export const nearAt = ([top, down, most]: Plane, y: number): number => Math.min(top + down * y, most);

/** The camera over a flat place, as `Scene` keeps it. */
export interface FlatCamera {
  plane: Plane;
  /** The camera's sway; the point it walks to; the middle and the size of what the screen shows. */
  view: Point;
  focus: Point;
  middle: Point;
  span: Point;
  /** How far it has walked in, and the nearness that stands still. */
  walk: number;
  rest: number;
}

/** Where a point of the ground, or one `up` above it, is on the screen: -0.5 to 0.5 from its middle. */
export function seen(c: FlatCamera, p: Point, up = 0): Point {
  const k = nearAt(c.plane, p[1]) + up - c.rest;
  const on = (i: 0 | 1): number => (p[i] + (c.view[i] + (p[i] - c.focus[i]) * c.walk) * k - c.middle[i]) / c.span[i];
  return [on(0), on(1)];
}

/** The point of the ground seen along the line of sight `q` (a point of the picture: middle + screen * span). */
export function ground(c: FlatCamera, q: Point): Point {
  const at = (d: number): Point => {
    const k = d - c.rest;
    const on = (i: 0 | 1): number => (q[i] - (c.view[i] - c.focus[i] * c.walk) * k) / (1 + c.walk * k);
    return [on(0), on(1)];
  };
  let p = at(c.rest);
  for (let i = 0; i < 4; i++) p = at(nearAt(c.plane, p[1]));
  return p;
}

/** For the programs that draw a flat place and what stands on it. */
export const FLAT_GLSL = `
uniform vec2 uView, uFocus, uC, uS, uPic;    // the camera's sway; the point it walks to; the middle and the size of what the screen shows; how many pixels of the screen the whole picture is
uniform vec3 uPlane;                         // how near the top edge is, how much nearer the bottom edge, and the most
uniform float uK, uRest, uAspect, uTime;

float h1(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float n1(float x) { float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float beat(vec2 c) { return sin(uTime * (.8 + 2.6 * h2(c)) + 40. * h2(c + 4.)); }
float twinkle(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return .5 * mix(mix(beat(i), beat(i + vec2(1, 0)), f.x), mix(beat(i + vec2(0, 1)), beat(i + vec2(1, 1)), f.x), f.y); }
float lie(float y) { return min(uPlane.x + uPlane.y * y, uPlane.z); }

// The point of the picture seen along the line of sight q, for a surface of nearness d; for what lies flat on
// the ground; and the other way: where a point of the ground, or one a little above it, is on the screen (-.5 to .5).
vec2 at(vec2 q, float d) { float k = d - uRest; return (q - (uView - uFocus * uK) * k) / (1. + uK * k); }
vec2 ground(vec2 q) { vec2 p = at(q, uRest); for (int i = 0; i < 4; i++) p = at(q, lie(p.y)); return p; }
vec2 seen(vec2 p, float up) { return (p + (uView + (p - uFocus) * uK) * (lie(p.y) + up - uRest) - uC) / uS; }`;
