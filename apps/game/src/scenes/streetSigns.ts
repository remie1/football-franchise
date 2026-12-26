/**
 * The signs of the street, each city's own (cities.ts): one function for each, drawn flat on a canvas that
 * is clear where nothing is painted. The painter lays it on its wall or board in the light that falls there
 * (paint.ts, street.ts). What wears, wears in the art itself; the brick behind shows through by its light.
 */
import { createRng, type TeamLabel } from "@ff/contracts";
import { paperName, type City } from "./cities.js";
import type { Point } from "./Scene.js";

/** The fonts the signs need: they should be there before anything is drawn. */
export const SIGN_FONTS = [
  "400 40px 'Alfa Slab One'", "400 40px Anton", "700 40px Cinzel", "400 40px Graduate", "800 40px 'Playfair Display'", "800 40px Rubik",
  "400 40px 'Tilt Neon'", "400 40px Yellowtail", "700 40px 'Barlow Condensed'",
] as const;

const SERIF_HEAVY = "400 $px 'Alfa Slab One', Rockwell, serif";
const TALL = "400 $px Anton, Impact, sans-serif";
const CARVED = "700 $px Cinzel, 'Times New Roman', serif";
const VARSITY = "400 $px Graduate, Rockwell, serif";
const ENGRAVED = "800 $px 'Playfair Display', Georgia, serif";
const ENAMEL = "800 $px Rubik, Arial, sans-serif";
const NEON = "400 $px 'Tilt Neon', Arial, sans-serif";
const SCRIPT = "400 $px Yellowtail, cursive";
const CONDENSED = "700 $px 'Barlow Condensed', 'Arial Narrow', sans-serif";

/** Every sign of one city, and the team's mark for its awnings (a team without a mark has none). */
export interface StreetArt {
  paper: HTMLCanvasElement;
  stand: HTMLCanvasElement;
  board: HTMLCanvasElement;
  round: HTMLCanvasElement;
  radio: HTMLCanvasElement;
  airBoard: HTMLCanvasElement;
  airTube: HTMLCanvasElement;
  channelSide: HTMLCanvasElement;
  channel: HTMLCanvasElement;
  channelLit: HTMLCanvasElement;
  store: HTMLCanvasElement;
  club: HTMLCanvasElement;
  parking: HTMLCanvasElement;
  slate: HTMLCanvasElement;
  mark?: HTMLCanvasElement;
}

type Draw = CanvasRenderingContext2D;

function page(wide: number, high: number): Draw {
  const canvas = document.createElement("canvas");
  canvas.width = wide;
  canvas.height = high;
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  c.lineJoin = "round";
  return c;
}

// ---- letters ----

/** No letters are narrower than this part of their type, and none are pulled wider than the other. */
export const NARROWEST = 0.85;
export const WIDEST = 1.12;

/**
 * How a line that comes out `natural` wide goes into `wide`: how much its letters are narrowed or widened
 * (`k`), and, when narrowing them is not enough, how much smaller the whole line is set (`shrink`).
 */
export function lettering(natural: number, wide: number, widest = WIDEST): { k: number; shrink: number } {
  const k = wide / Math.max(1, natural);
  return k < NARROWEST ? { k: NARROWEST, shrink: k / NARROWEST } : { k: Math.min(k, widest), shrink: 1 };
}

interface Line {
  font: string;
  size: number;
  x: number;
  y: number;
  /** The width it is to fill; absent: as wide as it comes. */
  wide?: number;
  widest?: number;
  space?: number;
  tall?: number;
  /** A line around the letters as well, this thick, which makes them heavier. */
  stroke?: number;
}

/** A line's size and narrowing, without drawing it. */
function measure(c: Draw, text: string, { font, size, wide, widest, space = 0 }: Line): { size: number; k: number; space: number; wide: number } {
  c.font = font.replace("$", String(size));
  c.letterSpacing = `${space}px`;
  const natural = c.measureText(text).width;
  const { k, shrink } = wide === undefined ? { k: 1, shrink: 1 } : lettering(natural, wide, widest);
  return { size: size * shrink, k, space: space * shrink, wide: natural * shrink * k };
}

/** Write a line, and say how wide it came out. */
function write(c: Draw, text: string, line: Line): number {
  const set = measure(c, text, line);
  c.save();
  c.font = line.font.replace("$", String(set.size));
  c.letterSpacing = `${set.space}px`;
  c.translate(line.x + (set.space * set.k) / 2, line.y);
  c.scale(set.k, line.tall ?? 1);
  if (line.stroke) {
    c.lineWidth = line.stroke;
    c.strokeStyle = c.fillStyle;
    c.strokeText(text, 0, 0);
  }
  c.fillText(text, 0, 0);
  c.restore();
  return set.wide;
}

/** What `draw` draws, only as a soft glow or shadow of one color, moved by `dx` and `dy`. */
function soft(c: Draw, color: string, blur: number, draw: () => void, dx = 0, dy = 0): void {
  const far = 20000;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetX = far + dx;
  c.shadowOffsetY = dy;
  c.translate(-far, 0);
  draw();
  c.restore();
}

/** Letters cut into stone or brass: dark inside, with a thin lit lower edge. */
function cut(c: Draw, edge: string, deep: number, dark: string, draw: (to: Draw) => void): void {
  const lit = page(c.canvas.width, c.canvas.height);
  lit.fillStyle = lit.strokeStyle = edge;
  lit.translate(0, deep);
  draw(lit);
  lit.translate(0, -deep);
  lit.globalCompositeOperation = "destination-out";
  lit.fillStyle = lit.strokeStyle = "#000";
  draw(lit);
  c.drawImage(lit.canvas, 0, 0);
  c.fillStyle = c.strokeStyle = dark;
  draw(c);
}

/**
 * A sign's art with holes where something hangs in front of its wall. `at` is the sign's face on the
 * picture and `before` what hangs there, both in parts of the picture.
 */
export function behind(art: HTMLCanvasElement, at: readonly Point[], before: readonly (readonly Point[])[]): HTMLCanvasElement {
  const c = page(art.width, art.height);
  c.drawImage(art, 0, 0);
  c.globalCompositeOperation = "destination-out";
  const corners: readonly Point[] = [[0, 0], [art.width, 0], [art.width, art.height], [0, art.height]];
  // The face is two triangles, and each lies flat on the art in its own way.
  for (const [o, a, b] of [[0, 1, 3], [2, 3, 1]] as const) {
    const [from, one, two] = [at[o]!, at[a]!, at[b]!];
    const [to, first, second] = [corners[o]!, corners[a]!, corners[b]!];
    const [ux, uy, vx, vy] = [one[0] - from[0], one[1] - from[1], two[0] - from[0], two[1] - from[1]];
    const det = ux * vy - vx * uy;
    const spread = (k: 0 | 1): [number, number, number] => {
      const [p, q] = [first[k] - to[k], second[k] - to[k]];
      const x = (p * vy - q * uy) / det;
      const y = (q * ux - p * vx) / det;
      return [x, y, to[k] - x * from[0] - y * from[1]];
    };
    const [across, down] = [spread(0), spread(1)];
    c.save();
    c.beginPath();
    for (const [x, y] of [to, first, second]) c.lineTo(x, y);
    c.clip();
    c.setTransform(across[0], down[0], across[1], down[1], across[2], down[2]);
    for (const shape of before) {
      c.beginPath();
      for (const [x, y] of shape) c.lineTo(x, y);
      c.fill();
    }
    c.restore();
  }
  return c.canvas;
}

// ---- wear ----

/** Smooth noise from 0 to 1 whose features are `size` pixels across. */
function noise(seed: string, wide: number, high: number, size: number): (x: number, y: number) => number {
  const rng = createRng(seed);
  const octaves = [1, 0.6, 0.4, 0.25].map((much, i) => {
    const step = Math.max(2, size / 2 ** i);
    const across = Math.ceil(wide / step) + 2;
    const values = Float32Array.from({ length: across * (Math.ceil(high / step) + 2) }, () => rng.next());
    return { much, step, across, values };
  });
  const total = octaves.reduce((sum, o) => sum + o.much, 0);
  const ease = (t: number): number => t * t * (3 - 2 * t);
  return (x, y) => octaves.reduce((sum, { much, step, across, values }) => {
    const [u, v] = [x / step, y / step];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [ease(u - i), ease(v - j)];
    const at = j * across + i;
    const top = values[at]! + (values[at + 1]! - values[at]!) * a;
    const low = values[at + across]! + (values[at + across + 1]! - values[at + across]!) * a;
    return sum + much * (top + (low - top) * b);
  }, 0) / total;
}

/**
 * Paint that has flaked off a wall: chips that follow nothing of the letters, more of them in the middle
 * than at the edge, and a thinner coat in patches. `much` is how worn it is, 0 to 1.
 */
function weather(c: Draw, seed: string, much: number, coarse: number, fine: number): void {
  const { width: wide, height: high } = c.canvas;
  const image = c.getImageData(0, 0, wide, high);
  const big = noise(`${seed}-patches`, wide, high, coarse);
  const small = noise(`${seed}-chips`, wide, high, fine);
  const data = image.data;
  for (let i = 0; i * 4 < data.length; i++) {
    if (data[i * 4 + 3] === 0) continue;
    const x = i % wide;
    const y = Math.floor(i / wide);
    const old = big(x, y) + small(x, y) * 0.5 - 0.25;
    const middle = 1 - Math.min(1, Math.max(0, (Math.max(Math.abs(x / wide - 0.5), Math.abs(y / high - 0.5)) - 0.2) / 0.3));
    const chipped = Math.min(1, Math.max(0, (old - 0.63 + 0.05 * middle) * 9)) * 0.85 + Math.min(0.28, Math.max(0, (old - 0.43) * 1.3));
    data[i * 4 + 3] = data[i * 4 + 3]! * Math.min(1, Math.max(0.05, 1 - much * chipped));
  }
  c.putImageData(image, 0, 0);
}

// ---- the signs ----

/**
 * The advertisement painted on the brick: "Read the", the paper's two words, when it comes out and its
 * motto. A first name of two words ("Bay State") is set smaller on its line, over a taller last word.
 */
function paperWall({ paper, motto }: City): HTMLCanvasElement {
  const c = page(1048, 1360);
  const middle = c.canvas.width / 2;
  const navy = "#202f42";
  const red = "#7c2b22";
  const [first, second] = [paper[0].toUpperCase(), paper[1].toUpperCase()];
  const word = (text: string, size: number, y: number, tall: number): void => {
    const line = { font: SERIF_HEAVY, x: middle, size, y, wide: 930 };
    // A word that had to be set smaller stands taller, so that the block stays full.
    const set = measure(c, text, line);
    write(c, text, { ...line, tall: Math.min(1.45, (tall * size) / set.size), stroke: 3 });
  };
  c.fillStyle = red;
  write(c, "Read the", { font: SCRIPT, size: 200, x: middle, y: 235, wide: 620, stroke: 4 });
  c.fillStyle = navy;
  if (first.includes(" ")) {
    word(first, 175, 468, 1.12);
    word(second, 250, 800, 1.34);
  } else {
    word(first, 250, 520, 1.04);
    word(second, 250, 800, 1.16);
  }
  c.fillRect(40, 868, 968, 14);
  c.fillRect(40, 1088, 968, 14);
  c.fillStyle = red;
  c.fillRect(40, 896, 968, 178);
  c.fillStyle = "#eee3c6";
  write(c, "MORNINGS & SUNDAYS", { font: CONDENSED, size: 136, x: middle, y: 1034, wide: 890, space: 4 });
  weather(c, `paper-${paper.join("-")}`, 0.62, 74, 13);
  // The thin strokes of the motto take less wear: it still has to be read.
  const last = page(c.canvas.width, c.canvas.height);
  last.fillStyle = navy;
  write(last, motto, { font: SCRIPT, size: 118, x: middle, y: 1244, wide: 800, stroke: 4 });
  weather(last, `motto-${paper.join("-")}`, 0.3, 74, 13);
  c.drawImage(last.canvas, 0, 0);
  return c.canvas;
}

/** The board of the news stand. */
function newsStand(city: City): HTMLCanvasElement {
  const c = page(1700, 120);
  c.fillStyle = "#eadbb6";
  write(c, paperName(city).toUpperCase(), { font: SERIF_HEAVY, size: 92, x: 850, y: 93, wide: 1600, space: 8 });
  weather(c, "stand", 0.3, 40, 9);
  return c.canvas;
}

function gold(c: Draw, top: number, low: number): CanvasGradient {
  const g = c.createLinearGradient(0, top, 0, low);
  g.addColorStop(0, "#f6dfa6");
  g.addColorStop(0.48, "#d3ac60");
  g.addColorStop(0.55, "#b98f43");
  g.addColorStop(1, "#c9a455");
  return g;
}

/** The long board over the bar's window: its name between two rules that end in diamonds, in gold leaf. */
function barBoard({ bar }: City): HTMLCanvasElement {
  const c = page(2900, 200);
  const middle = 1450;
  const line: Line = { font: VARSITY, size: 152, x: middle, y: 154, wide: 1560, widest: 1, space: 26, stroke: 3 };
  const name = `THE ${bar.join(" ").toUpperCase()}`;
  const short = measure(c, name, line).wide < 1100;
  const set = { ...line, space: short ? 44 : 26 };
  c.fillStyle = "rgba(4,10,7,.78)";
  write(c, name, { ...set, x: middle + 7, y: line.y + 7 });
  c.fillStyle = gold(c, 40, 164);
  const half = write(c, name, set) / 2;
  const from = Math.max(880, half + 110);
  for (const side of [-1, 1]) {
    c.fillRect(Math.min(middle + side * from, middle + side * 1222), 97, 1222 - from, 8);
    c.save();
    c.translate(middle + side * 1290, 101);
    c.rotate(Math.PI / 4);
    c.fillRect(-18, -18, 36, 36);
    c.restore();
  }
  weather(c, "board", 0.08, 30, 6);
  return c.canvas;
}

/** The bar's round sign: "THE", its two words in letters of one size, and a small ball. */
function barRound({ bar }: City): HTMLCanvasElement {
  const c = page(800, 800);
  c.fillStyle = c.strokeStyle = gold(c, 120, 710);
  write(c, "THE", { font: VARSITY, size: 92, x: 400, y: 214, wide: 196, stroke: 2 });
  const words = bar.map((w) => w.toUpperCase());
  const line: Line = { font: VARSITY, size: 212, x: 400, y: 0, wide: 530, tall: 1.08, stroke: 7 };
  const size = Math.min(...words.map((w) => measure(c, w, line).size));
  words.forEach((w, i) => write(c, w, { ...line, size, y: 405 + i * 186 - (212 - size) * (i === 0 ? 0.2 : 0.45) }));
  c.lineWidth = 9;
  c.beginPath();
  c.ellipse(400, 672, 76, 37, 0, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 7;
  c.beginPath();
  c.moveTo(366, 672);
  c.lineTo(434, 672);
  for (let i = -2; i < 3; i++) {
    c.moveTo(400 + i * 14, 661);
    c.lineTo(400 + i * 14, 683);
  }
  c.stroke();
  return c.canvas;
}

/** The radio's name, cut into the stone over its studio's window. */
function radioStone({ radio }: City): HTMLCanvasElement {
  const c = page(520, 440);
  const lines = [radio.toUpperCase(), "SPORTS", "RADIO"];
  cut(c, "rgba(246,238,220,.6)", 5, "rgba(24,20,16,.72)", (to) => {
    lines.forEach((text, i) => write(to, text, { font: CARVED, size: 112, x: 260, y: 145 + i * 120, wide: i === 2 ? 390 : 446, stroke: 4 }));
  });
  return c.canvas;
}

/** The dark board the studio's light is on. */
function airBoard(): HTMLCanvasElement {
  const c = page(760, 380);
  c.fillStyle = "#0b090c";
  c.beginPath();
  c.roundRect(6, 6, 748, 368, 70);
  c.fill();
  return c.canvas;
}

/** "ON AIR" in red neon: the glow around the tubes, and the hot middle of each. */
function airTube(): HTMLCanvasElement {
  const c = page(760, 380);
  const tubes = (width: number, color: string): void => {
    c.strokeStyle = c.fillStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.roundRect(34, 34, 692, 312, 52);
    c.stroke();
    write(c, "ON AIR", { font: NEON, size: 224, x: 380, y: 266, wide: 592, stroke: width * 0.45 });
  };
  soft(c, "rgba(255,30,24,.55)", 60, () => tubes(26, "#000"));
  soft(c, "rgba(255,42,34,.9)", 22, () => tubes(18, "#000"));
  tubes(14, "#f8453d");
  tubes(5, "#ffb2a6");
  return c.canvas;
}

/** How wide the channel's art is for one digit, which lies where street.ts says; two digits make it wider. */
export const CHANNEL_WIDE = 600;

/** "CHANNEL" and the number, the same height for one digit and for two, drawn with `color`. */
function channelLetters(c: Draw, channel: number, color: string | CanvasGradient, dx = 0, dy = 0): void {
  const middle = c.canvas.width / 2 + dx;
  c.fillStyle = c.strokeStyle = color;
  write(c, "CHANNEL", { font: CONDENSED, size: 158, x: middle, y: 132 + dy, wide: 510, space: 6, stroke: 2 });
  write(c, String(channel), { font: TALL, size: TALL_SIZE, x: middle, y: 1018 + dy, wide: c.canvas.width - 100, widest: channel < 10 ? 1.12 : 1 });
}
/** How big the number is set: it fills the wall under the word. */
const TALL_SIZE = 910;

/** The canvas for a channel: two digits side by side need a wider one, at the narrowest letters allowed. */
function channelPage(channel: number): Draw {
  const probe = page(CHANNEL_WIDE, 1100);
  probe.font = TALL.replace("$", String(TALL_SIZE));
  const wide = probe.measureText(String(channel)).width * NARROWEST + 100;
  return page(Math.ceil(Math.max(CHANNEL_WIDE, wide)), 1100);
}

/** The sides of letters that stand off the wall, toward the far end of the street, and the shadow they throw. */
function channelSide(channel: number): HTMLCanvasElement {
  const c = channelPage(channel);
  soft(c, "rgba(0,0,0,.5)", 26, () => channelLetters(c, channel, "#000"), 30, 42);
  const side = page(c.canvas.width, c.canvas.height);
  for (let i = 22; i > 0; i -= 2) channelLetters(side, channel, "#000", i * 0.76, i * 0.65);
  c.globalAlpha = 0.64;
  c.drawImage(side.canvas, 0, 0);
  return c.canvas;
}

/** The letters' white faces by day. */
function channelFace(channel: number): HTMLCanvasElement {
  const c = channelPage(channel);
  const face = c.createLinearGradient(0, 0, c.canvas.width, c.canvas.height);
  face.addColorStop(0, "#e9e4da");
  face.addColorStop(0.6, "#e0dad0");
  face.addColorStop(1, "#cfc9be");
  channelLetters(c, channel, face);
  c.globalCompositeOperation = "source-atop";
  c.strokeStyle = "rgba(70,62,52,.16)";
  c.lineWidth = 7;
  write(c, "CHANNEL", { font: CONDENSED, size: 158, x: c.canvas.width / 2 + 3, y: 135, wide: 510, space: 6 });
  return c.canvas;
}

/** After dark the letters are lit from inside, warm, brightest in the middle of each stroke, with a halo on the wall. */
function channelLit(channel: number): HTMLCanvasElement {
  const c = channelPage(channel);
  const letters = (color: string): void => channelLetters(c, channel, color);
  soft(c, "rgba(255,196,130,.5)", 190, () => letters("#000"));
  soft(c, "rgba(255,208,150,.6)", 80, () => letters("#000"));
  soft(c, "rgba(255,218,170,.55)", 28, () => letters("#000"));
  const face = page(c.canvas.width, c.canvas.height);
  channelLetters(face, channel, "#d6c2a0");
  face.globalCompositeOperation = "source-atop";
  soft(face, "rgba(255,244,222,.9)", 46, () => channelLetters(face, channel, "#000"));
  face.fillStyle = "rgba(255,240,214,.45)";
  face.fillRect(0, 0, c.canvas.width, c.canvas.height);
  c.drawImage(face.canvas, 0, 0);
  return c.canvas;
}

/** The nickname and "STORE" on the board over the awnings. */
function storeBoard(nickname: string): HTMLCanvasElement {
  const c = page(960, 200);
  c.fillStyle = "#f4e3c8";
  write(c, `${nickname.toUpperCase()} STORE`, { font: CONDENSED, size: 160, x: 480, y: 157, wide: 900, space: 6, stroke: 2 });
  return c.canvas;
}

/** How light a logo is, over the points it paints. */
function lightness(mark: CanvasImageSource): number {
  const c = page(64, 64);
  c.drawImage(mark, 0, 0, 64, 64);
  const data = c.getImageData(0, 0, 64, 64).data;
  let sum = 0;
  let much = 0;
  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3]! / 255;
    sum += a * (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!);
    much += a * 255;
  }
  return much === 0 ? 0 : sum / much;
}

/** The team's logo on a cream disc, for an awning. A light logo gets a dark line around it, so that it reads. */
function awningMark(mark: HTMLImageElement): HTMLCanvasElement {
  const c = page(640, 640);
  c.fillStyle = "#eadfca";
  c.beginPath();
  c.arc(320, 320, 316, 0, Math.PI * 2);
  c.fill();
  const scale = (640 * 0.74) / Math.max(1, mark.naturalWidth, mark.naturalHeight);
  const [w, h] = [mark.naturalWidth * scale, mark.naturalHeight * scale];
  if (lightness(mark) > 0.55) {
    const line = page(640, 640);
    for (let i = 0; i < 32; i++) line.drawImage(mark, (640 - w) / 2 + Math.cos((i / 32) * Math.PI * 2) * 13, (640 - h) / 2 + Math.sin((i / 32) * Math.PI * 2) * 13, w, h);
    line.globalCompositeOperation = "source-in";
    line.fillStyle = "#20242c";
    line.fillRect(0, 0, 640, 640);
    c.drawImage(line.canvas, 0, 0);
  }
  c.imageSmoothingQuality = "high";
  c.drawImage(mark, (640 - w) / 2, (640 - h) / 2, w, h);
  return c.canvas;
}

/** The club's brass plate by its door. */
function clubPlate({ club }: City): HTMLCanvasElement {
  const c = page(460, 560);
  cut(c, "rgba(255,232,170,.55)", 6, "rgba(22,14,5,.82)", (to) => {
    to.lineWidth = 9;
    to.strokeRect(34, 34, 392, 492);
    write(to, "THE", { font: ENGRAVED, size: 74, x: 230, y: 148, wide: 130 });
    write(to, club.toUpperCase(), { font: ENGRAVED, size: 108, x: 230, y: 268, wide: 354, stroke: 3 });
    write(to, "CLUB", { font: ENGRAVED, size: 108, x: 230, y: 384, wide: 290, stroke: 3 });
    write(to, "MEMBERS", { font: CONDENSED, size: 66, x: 230, y: 478, wide: 250, space: 6, stroke: 2 });
  });
  return c.canvas;
}

/** The city's own sign, the same in every city. */
function parking(): HTMLCanvasElement {
  const c = page(440, 880);
  const [red, green] = ["#a32822", "#1f5a3a"];
  c.fillStyle = "#dfdcd1";
  c.beginPath();
  c.roundRect(0, 0, 440, 880, 34);
  c.fill();
  c.strokeStyle = red;
  c.lineWidth = 14;
  c.beginPath();
  c.roundRect(22, 22, 396, 836, 24);
  c.stroke();
  c.fillStyle = red;
  write(c, "NO", { font: ENAMEL, size: 210, x: 220, y: 236, wide: 270 });
  write(c, "PARKING", { font: ENAMEL, size: 100, x: 220, y: 350, wide: 352 });
  c.fillRect(60, 392, 320, 10);
  c.fillStyle = c.strokeStyle = green;
  write(c, "GAME", { font: ENAMEL, size: 130, x: 220, y: 540, wide: 330 });
  write(c, "DAYS", { font: ENAMEL, size: 130, x: 220, y: 672, wide: 320 });
  c.lineWidth = 28;
  c.beginPath();
  c.moveTo(96, 766);
  c.lineTo(336, 766);
  c.moveTo(276, 714);
  c.lineTo(342, 766);
  c.lineTo(276, 818);
  c.stroke();
  return c.canvas;
}

const NUMBERS = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE", "THIRTEEN"];

/** What the station's small monitor shows: the channel's number on blue. */
function slate({ channel }: City): HTMLCanvasElement {
  const c = page(800, 600);
  c.beginPath();
  c.roundRect(10, 8, 780, 584, 66);
  c.clip();
  const g = c.createRadialGradient(400, 250, 20, 400, 300, 520);
  g.addColorStop(0, "#2f6d8f");
  g.addColorStop(1, "#0c2433");
  c.fillStyle = g;
  c.fillRect(0, 0, 800, 600);
  c.fillStyle = "#eef4f6";
  write(c, String(channel), { font: TALL, size: 370, x: 400, y: 395, wide: channel < 10 ? 200 : 360 });
  write(c, `CHANNEL ${NUMBERS[channel] ?? channel}`, { font: CONDENSED, size: 92, x: 400, y: 514, wide: 520, space: 8 });
  c.fillStyle = "rgba(0,0,0,.16)";
  for (let y = 0; y < 600; y += 9) c.fillRect(0, y, 800, 4);
  return c.canvas;
}

/** The team's nickname: its name without its city. */
export const nickname = ({ name, city }: Pick<TeamLabel, "name" | "city">): string => (name.startsWith(`${city} `) ? name.slice(city.length + 1) : name);

export function streetArt(team: Pick<TeamLabel, "name" | "city">, city: City, mark?: HTMLImageElement): StreetArt {
  return {
    paper: paperWall(city),
    stand: newsStand(city),
    board: barBoard(city),
    round: barRound(city),
    radio: radioStone(city),
    airBoard: airBoard(),
    airTube: airTube(),
    channelSide: channelSide(city.channel),
    channel: channelFace(city.channel),
    channelLit: channelLit(city.channel),
    store: storeBoard(nickname(team)),
    club: clubPlate(city),
    parking: parking(),
    slate: slate(city),
    ...(mark === undefined ? {} : { mark: awningMark(mark) }),
  };
}
