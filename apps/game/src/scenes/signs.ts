/**
 * What is painted on the Building's walls and floors for the team: its name on the footbridge, its logo on
 * the floor and on the mat, a number over a locker. Each is drawn flat on a canvas that is clear where
 * nothing is painted, with a little wear; the painter lays it into the picture (paint.ts).
 */
import { createRng, type TeamLabel } from "@ff/contracts";
import { outline } from "./coins.js";
import { markUrl } from "./marks.js";

/** Three times the footbridge's face, which is 690 x 29 points of the hall's picture. */
export const NAME_SIZE = [2070, 87] as const;
const LOGO_SIZE = 1024;
/** How high a number over a locker is drawn, and how wide the canvas of any number is, as a part of its height. */
const NUMBER_HIGH = 95;
const NUMBER_WIDE = 450 / 95;
const AIR = '"Barlow Condensed", "Arial Narrow", sans-serif';
/** The font the signs need: it must be there before anything is drawn. */
export const SIGN_FONT = `700 20px ${AIR}`;

/** The name's letters: how high, as a part of the canvas, and how far apart, as a part of that. */
const HIGH = 1.08;
const APART = 0.22;
/** How wide the capitals of the sign's type are, as parts of their height; the rest are `REST`. */
const WIDTHS: Readonly<Record<string, number>> = { " ": 0.2, I: 0.23, L: 0.43, F: 0.42, Z: 0.42, E: 0.44, S: 0.45, J: 0.45, M: 0.55, N: 0.52, W: 0.69 };
const REST = 0.48;

/** About how wide the name comes out on its canvas, in pixels, before anything is done to make it fit. */
export function nameWidth(name: string): number {
  const size = NAME_SIZE[1] * HIGH;
  const letters = [...name.toUpperCase()];
  return letters.reduce((sum, c) => sum + (WIDTHS[c] ?? REST), 0) * size + Math.max(0, letters.length - 1) * APART * size;
}

const page = (wide: number, high: number): CanvasRenderingContext2D => {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  return canvas.getContext("2d", { willReadFrequently: true })!;
};

/** Small chips out of the paint, the same every time, so that it looks painted and not printed. */
function weather(c: CanvasRenderingContext2D, size: number): void {
  const rng = createRng("sign-wear");
  const { width, height } = c.canvas;
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.fillStyle = "#000";
  for (let i = 0; i < (width * height) / (size * size * 30); i++) {
    c.globalAlpha = 0.15 + rng.next() * 0.5;
    c.beginPath();
    c.arc(rng.next() * width, rng.next() * height, size * (0.3 + rng.next() * rng.next() * 1.4), 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/** The name in capitals. A long one is narrowed to fit; a short one is left as it is. */
export function drawName(name: string): HTMLCanvasElement {
  const [wide, high] = NAME_SIZE;
  const c = page(wide, high);
  const size = high * HIGH;
  c.font = `700 ${size}px ${AIR}`;
  c.fillStyle = "#e9e0cd";
  c.textBaseline = "alphabetic";
  const letters = [...name.toUpperCase()];
  const total = letters.reduce((sum, l) => sum + c.measureText(l).width, 0) + (letters.length - 1) * APART * size;
  const squeeze = Math.min(1, (wide * 0.96) / total);
  c.translate(wide / 2 - (total * squeeze) / 2, high / 2 + size * 0.35);
  c.scale(squeeze, 1);
  let x = 0;
  for (const l of letters) {
    c.fillText(l, x, 0);
    x += c.measureText(l).width + APART * size;
  }
  c.setTransform(1, 0, 0, 1, 0, 0);
  weather(c, 2);
  return c.canvas;
}

/** The logo with a cream line around it, so that a dark one reads on a dark floor. */
export function drawLogo(mark: HTMLImageElement): HTMLCanvasElement {
  const c = page(LOGO_SIZE, LOGO_SIZE);
  // Only the part of the mark that has something in it counts.
  const whole = page(mark.naturalWidth, mark.naturalHeight);
  whole.drawImage(mark, 0, 0);
  const points = outline(whole.getImageData(0, 0, mark.naturalWidth, mark.naturalHeight).data, mark.naturalWidth, mark.naturalHeight);
  if (points.length === 0) return c.canvas;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const [left, top] = [Math.min(...xs) - 0.5, Math.min(...ys) - 0.5];
  const [bw, bh] = [Math.max(...xs) + 0.5 - left, Math.max(...ys) + 0.5 - top];
  const scale = (LOGO_SIZE * 0.86) / Math.max(bw, bh);
  const [w, h] = [bw * scale, bh * scale];
  const put = (to: CanvasRenderingContext2D, dx: number, dy: number): void => {
    to.drawImage(mark, left, top, bw, bh, (LOGO_SIZE - w) / 2 + dx, (LOGO_SIZE - h) / 2 + dy, w, h);
  };
  const line = page(LOGO_SIZE, LOGO_SIZE);
  line.imageSmoothingQuality = c.imageSmoothingQuality = "high";
  const around = LOGO_SIZE * 0.0113;
  for (let i = 0; i < 48; i++) put(line, Math.cos((i / 48) * Math.PI * 2) * around, Math.sin((i / 48) * Math.PI * 2) * around);
  line.globalCompositeOperation = "source-in";
  line.fillStyle = "#e6dcc6";
  line.fillRect(0, 0, LOGO_SIZE, LOGO_SIZE);
  c.drawImage(line.canvas, 0, 0);
  put(c, 0, 0);
  weather(c, 2);
  return c.canvas;
}

/** A man's number, in the middle of a canvas far wider than itself. */
export function drawNumber(n: number, high = NUMBER_HIGH): HTMLCanvasElement {
  const wide = Math.round(high * NUMBER_WIDE);
  const c = page(wide, high);
  c.font = `700 ${high}px ${AIR}`;
  c.fillStyle = "#cfc6b2";
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.fillText(String(n), wide / 2, high * 0.85);
  weather(c, (1.5 * high) / NUMBER_HIGH);
  return c.canvas;
}

/** The team's logo as a picture, or undefined for a team without one. */
export async function markImage(team: Pick<TeamLabel, "mark">): Promise<HTMLImageElement | undefined> {
  const url = markUrl(team);
  if (url === undefined) return undefined;
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img, () => undefined);
}
