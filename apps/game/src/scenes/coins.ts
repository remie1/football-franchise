/**
 * The logos for the discs: one sheet, drawn in the browser from the teams' marks. Each logo is put in the
 * smallest circle that holds it, so that a long one and a round one come out alike on a disc.
 */
import { createRng, type TeamLabel } from "@ff/contracts";
import { markUrl } from "./marks.js";
import type { Point } from "./Scene.js";

/** The sheet's shape: 8 across and 4 down, as the discs' program reads it. */
export const SHEET = { across: 8, down: 4, cell: 320, radius: 0.985 * 148 } as const;
/** A pixel is part of a logo above this much alpha. */
const SOLID = 20;

export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** The outer points of what is solid in a picture (RGBA bytes): the ends of every row. */
export function outline(rgba: ArrayLike<number>, wide: number, high: number): Point[] {
  const points: Point[] = [];
  for (let y = 0; y < high; y++) {
    let first = -1;
    let last = -1;
    for (let x = 0; x < wide; x++) {
      if (rgba[(y * wide + x) * 4 + 3]! <= SOLID) continue;
      if (first < 0) first = x;
      last = x;
    }
    if (first < 0) continue;
    points.push([first + 0.5, y + 0.5]);
    if (last > first) points.push([last + 0.5, y + 0.5]);
  }
  return points;
}

const holds = (c: Circle, [x, y]: Point): boolean => Math.hypot(x - c.x, y - c.y) <= c.r + 1e-7;
const across = (a: Point, b: Point): Circle => ({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, r: Math.hypot(a[0] - b[0], a[1] - b[1]) / 2 });
function through(a: Point, b: Point, c: Point): Circle {
  const [bx, by, cx, cy] = [b[0] - a[0], b[1] - a[1], c[0] - a[0], c[1] - a[1]];
  const d = 2 * (bx * cy - by * cx);
  // Three in a line: the two farthest apart say it all.
  if (Math.abs(d) < 1e-9) return [across(a, b), across(a, c), across(b, c)].reduce((p, q) => (q.r > p.r ? q : p));
  const x = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d;
  const y = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d;
  return { x: a[0] + x, y: a[1] + y, r: Math.hypot(x, y) };
}

/** The smallest circle that holds all the points (Welzl). The same points give the same circle, bit for bit. */
export function smallestCircle(points: readonly Point[]): Circle {
  const rng = createRng("smallest-circle");
  const p = [...points];
  // Taken in a mixed-up order, this is quick however the points come.
  for (let i = p.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  let c: Circle = { x: 0, y: 0, r: -1 };
  for (let i = 0; i < p.length; i++) {
    if (holds(c, p[i]!)) continue;
    c = { x: p[i]![0], y: p[i]![1], r: 0 };
    for (let j = 0; j < i; j++) {
      if (holds(c, p[j]!)) continue;
      c = across(p[i]!, p[j]!);
      for (let k = 0; k < j; k++) if (!holds(c, p[k]!)) c = through(p[i]!, p[j]!, p[k]!);
    }
  }
  return c.r < 0 ? { x: 0, y: 0, r: 0 } : c;
}

async function logo(team: TeamLabel): Promise<HTMLImageElement | undefined> {
  const url = markUrl(team);
  if (url === undefined) return undefined;
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img, () => undefined);
}

const page = (wide: number, high: number): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  return canvas.getContext("2d", { willReadFrequently: true })!;
};

/** The sheet, its cells in the order of the teams. A team without a logo gets a round spot in its first color. */
export async function drawCoins(teams: readonly TeamLabel[]): Promise<HTMLCanvasElement> {
  const { across: cols, down, cell, radius } = SHEET;
  const images = await Promise.all(teams.map(logo));
  const sheet = page(cols * cell, down * cell);
  sheet.imageSmoothingQuality = "high";
  images.slice(0, cols * down).forEach((img, i) => {
    const x = (i % cols) * cell + cell / 2;
    const y = Math.floor(i / cols) * cell + cell / 2;
    let circle: Circle | undefined;
    if (img !== undefined) {
      const c = page(img.naturalWidth, img.naturalHeight);
      c.drawImage(img, 0, 0);
      circle = smallestCircle(outline(c.getImageData(0, 0, c.canvas.width, c.canvas.height).data, c.canvas.width, c.canvas.height));
    }
    if (img === undefined || circle === undefined || circle.r <= 0) {
      sheet.fillStyle = teams[i]!.colors?.primary ?? "#777";
      sheet.beginPath();
      sheet.arc(x, y, radius * 0.8, 0, Math.PI * 2);
      sheet.fill();
      return;
    }
    const scale = radius / circle.r;
    sheet.save();
    sheet.beginPath();
    sheet.rect(x - cell / 2, y - cell / 2, cell, cell);
    sheet.clip();
    sheet.drawImage(img, x - circle.x * scale, y - circle.y * scale, img.naturalWidth * scale, img.naturalHeight * scale);
    sheet.restore();
  });
  return sheet.canvas;
}
