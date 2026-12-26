/** Where the flat canvas of a wall lies on the screen, so that something of the page can be laid exactly on it. */
import { homography, type Matrix, type Point, type Quad } from "./Scene.js";

/** The matrix (rows) from the pixels of a wall's canvas to the screen. `corners` are the wall's in the picture. */
export function onWall([w, h]: readonly [number, number], corners: Quad, project: (p: Point) => Point): Matrix {
  const [a, b, c, d] = corners;
  return homography([[0, 0], [w, 0], [w, h], [0, h]], [project(a), project(b), project(c), project(d)]);
}

export function through([top, mid, low]: Matrix, [x, y]: Point): Point {
  const k = low![0]! * x + low![1]! * y + low![2]!;
  return [(top![0]! * x + top![1]! * y + top![2]!) / k, (mid![0]! * x + mid![1]! * y + mid![2]!) / k];
}

/** How high a box of the wall stands on the screen, at its middle. */
export function tallOnScreen(m: Matrix, [x, y, w, h]: readonly [number, number, number, number]): number {
  const [top, low] = [through(m, [x + w / 2, y]), through(m, [x + w / 2, y + h])];
  return Math.hypot(low[0] - top[0], low[1] - top[1]);
}

/** The same matrix for CSS, for an element whose corner is at the top left and that turns about it. */
export function cssMatrix([top, mid, low]: Matrix): string {
  const n = [top![0], mid![0], 0, low![0], top![1], mid![1], 0, low![1], 0, 0, 1, 0, top![2], mid![2], 0, low![2]];
  return `matrix3d(${n.join(",")})`;
}
