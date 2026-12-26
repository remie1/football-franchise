/**
 * Marker, pen and print, for whatever is written on the flat things in a place: the office's whiteboard, page and
 * television (writing.ts) and the walls of the Building's rooms (shell/rooms/). On a board and on a page, white is
 * what is bare.
 */
import type { TeamLabel } from "@ff/contracts";

export type Draw = CanvasRenderingContext2D;
/** A team's logo, if it has come in. */
export type Marks = (team: TeamLabel) => CanvasImageSource | undefined;
/** How wide and how high a canvas is. */
export type Size = readonly [number, number];

export const INK = { black: "#1d2433", blue: "#1d489c", red: "#b0231c", green: "#1c7446" };
export const MARKER = '"Covered By Your Grace", "Segoe Print", cursive';
export const PEN = '"Nanum Pen Script", "Segoe Print", cursive';
export const TYPE = '"Courier Prime", "Courier New", monospace';
export const AIR = '"Barlow Condensed", "Arial Narrow", sans-serif';
/** The fonts the canvases need: they must be there before anything is drawn. */
export const CANVAS_FONTS = [`400 20px ${MARKER}`, `400 20px ${PEN}`, `700 20px ${TYPE}`, `700 20px ${AIR}`, `600 20px ${AIR}`];

/** The fonts, and `more`, are there, or have had three seconds to come. */
export async function canvasFonts(more: readonly string[] = []): Promise<void> {
  const fonts = Promise.all([...CANVAS_FONTS, ...more].map((f) => document.fonts.load(f).catch(() => [])));
  await Promise.race([fonts, new Promise((ok) => setTimeout(ok, 3000))]);
}

/** The same "random" number between -0.5 and 0.5 for the same `i`, so that nothing jumps when it is drawn again. */
export const wild = (i: number): number => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5; return x - Math.floor(x) - 0.5; };
export function bare(c: Draw, [w, h]: Size): void {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, w, h);
  c.textBaseline = "alphabetic";
  c.lineCap = c.lineJoin = "round";
}
export function line(c: Draw, ...points: [number, number][]): void {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  c.stroke();
}
export function curve(c: Draw, from: [number, number], a: [number, number], b: [number, number], to: [number, number]): void {
  c.beginPath();
  c.moveTo(...from);
  c.bezierCurveTo(...a, ...b, ...to);
  c.stroke();
}

export interface Hand {
  color?: string;
  font?: string;
  tilt?: number;
  /** It is squeezed to be no wider than this. */
  most?: number;
  /** `x` is where it begins, not its middle. */
  start?: boolean;
}
/** A word by hand: never quite level, never wider than `most`. Returns how wide it came out. */
export function word(c: Draw, text: string, x: number, y: number, size: number, { color = INK.black, font = MARKER, tilt = 0, most = 9999, start = false }: Hand = {}): number {
  c.save();
  c.font = `400 ${size}px ${font}`;
  const wide = c.measureText(text).width;
  const k = Math.min(1, most / Math.max(1, wide));
  c.translate(x, y);
  c.rotate(tilt);
  c.scale(k, 1);
  c.fillStyle = color;
  c.textAlign = start ? "left" : "center";
  c.fillText(text, 0, 0);
  c.restore();
  return wide * k;
}

/** Dry marker: light streaks where the board shows through. Those that begin where `keep` says so are left out. */
export function dry(c: Draw, [w, h]: Size, { seed = 0, streaks = 150, keep }: { seed?: number; streaks?: number; keep?: (x: number, y: number) => boolean } = {}): void {
  c.save();
  c.strokeStyle = "#fff";
  for (let i = 0; i < streaks; i++) {
    const n = 30 + 110 * (wild(seed + i * 3.1) + 0.5);
    const x = (wild(seed + i) + 0.5) * w;
    const y = (wild(seed + i * 1.7 + 5) + 0.5) * h;
    c.globalAlpha = 0.14 + 0.2 * (wild(seed + i * 2.3) + 0.5);
    c.lineWidth = 1.5 + 2.6 * (wild(seed + i * 5.3) + 0.5);
    if (keep?.(x, y) !== true) line(c, [x, y], [x + n, y + n * (0.12 + wild(seed + i) * 0.3)]);
  }
  c.restore();
}

/**
 * What was on the board before, not quite wiped off: the first thing on a bare board. It is written small in the corner,
 * and the corner laid over the whole board, which blurs it.
 */
export function ghosts(c: Draw, [w, h]: Size, seed: number, words: readonly string[]): void {
  const small = 8;
  c.save();
  c.scale(1 / small, 1 / small);
  words.forEach((text, i) => word(c, text, w * (0.12 + 0.72 * (wild(seed + i) + 0.5)), h * (0.24 + 0.62 * (wild(seed + i * 3 + 2) + 0.5)), 84,
    { color: "rgba(60,80,110,.075)", tilt: wild(seed + i * 7) * 0.12, start: true }));
  c.lineWidth = 60;
  c.strokeStyle = "rgba(70,85,110,.035)";
  for (let i = 0; i < 9; i++) {
    const x = w * (wild(seed + i * 11) + 0.5);
    const y = h * (wild(seed + i * 13 + 4) + 0.5);
    line(c, [x, y], [x + 260 + 200 * wild(seed + i), y + 60 * wild(seed + i * 5)]);
  }
  c.restore();
  c.save();
  c.imageSmoothingQuality = "high";
  c.drawImage(c.canvas, 0, 0, w / small, h / small, 0, 0, w, h);
  c.restore();
}
