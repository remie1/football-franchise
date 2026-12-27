/** Pictures drawn once for a game: the paint on the grass, the digits of the jerseys, and the marks on the helmets. */
import type { TeamColors } from "@ff/contracts";
import { FIELD } from "../staged.js";
import { darker } from "./kit.js";

const HEADS = '"Barlow Condensed", "Arial Narrow", sans-serif';
export type Picture = CanvasImageSource;

export function sheet(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return [canvas, canvas.getContext("2d")!];
}
/** The letters have to be here before anything is painted with them. */
export async function lettersReady(): Promise<void> {
  await Promise.race([document.fonts.load(`700 40px ${HEADS}`, "ABC 0123456789"), new Promise((done) => setTimeout(done, 6000))]);
}

/** 0 to 9 beside each other: red is the digit, green the digit with its rim. */
export function digits(): HTMLCanvasElement {
  const [canvas, g] = sheet(1280, 192);
  g.fillStyle = "#000";
  g.fillRect(0, 0, 1280, 192);
  g.textAlign = "center";
  g.font = `700 236px ${HEADS}`;
  g.lineJoin = "round";
  g.lineWidth = 18;
  g.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) {
    g.save();
    g.beginPath();
    g.rect(i * 128 + 1, 0, 126, 192);
    g.clip();
    g.translate(i * 128 + 64, 178);
    g.scale(1.02, 1);
    g.strokeStyle = g.fillStyle = "#0f0";
    g.strokeText(String(i), 0, 0);
    g.fillText(String(i), 0, 0);
    g.fillStyle = "#f00";
    g.fillText(String(i), 0, 0);
    g.restore();
  }
  return canvas;
}

/** How large a name's place on the sheet of names is, in its pixels. */
export const NAME = { wide: 480, tall: 80 } as const;
/** The names for the men's backs, one under the other; red is the letters. */
export function nameplates(names: readonly string[]): HTMLCanvasElement {
  const [canvas, g] = sheet(NAME.wide, NAME.tall * Math.max(1, names.length));
  g.fillStyle = "#000";
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.fillStyle = "#f00";
  g.textAlign = "center";
  g.font = `700 84px ${HEADS}`;
  g.letterSpacing = "5px";
  names.forEach((name, i) => g.fillText(name.toUpperCase(), NAME.wide / 2 + 2, NAME.tall * i + 70, NAME.wide - 24));
  return canvas;
}

/** The two marks beside each other, the home team's first. */
export function helmetMarks(home: Picture | undefined, away: Picture | undefined): HTMLCanvasElement {
  const [canvas, g] = sheet(512, 256);
  [home, away].forEach((mark, i) => mark !== undefined && g.drawImage(mark, i * 256 + 8, 8, 240, 240));
  return canvas;
}

export interface Ground {
  city: string;
  name: string;
  colors: TeamColors;
  mark: Picture | undefined;
}
/** Pixels a yard. A field of 120 yards then fits the 4096 pixels every graphics card takes. */
const FINE = 34;
const WHITE = "#f7f7f2";
/** The hash marks' distance from the near sideline, in yards. */
const HASHES = [23.583, 29.75] as const;

/** Everything painted on the grass, in the home team's colors: lines, hash marks, numbers, both end zones, and its mark at midfield. */
export function paintField({ city, name, colors, mark }: Ground): HTMLCanvasElement {
  const { long, wide } = FIELD;
  const [canvas, g] = sheet(long * FINE, Math.round(wide * FINE));
  const X = (x: number): number => x * FINE;
  const Y = (y: number): number => canvas.height - y * FINE;
  const box = (x0: number, y0: number, x1: number, y1: number, color = WHITE): void => {
    g.fillStyle = color;
    g.fillRect(X(x0), Y(y1), (x1 - x0) * FINE, (y1 - y0) * FINE);
  };
  const line = (x: number, half: number, y0 = 0.1, y1 = wide - 0.1): void => box(x - half, y0, x + half, y1);
  g.textAlign = "center";
  g.lineJoin = "round";

  // a foot of grass is left between the end zones' paint and the lines
  const ends = [{ from: 0.35, to: 9.6, text: city, turn: -1 }, { from: 110.4, to: 119.65, text: name, turn: 1 }];
  for (const { from, to, text, turn } of ends) {
    box(from, 0.35, to, wide - 0.35, darker(colors.primary, 0.74));
    g.save();
    g.translate(X((from + to) / 2), Y(wide / 2));
    g.rotate((turn * Math.PI) / 2);
    g.font = `700 ${7.9 * FINE}px ${HEADS}`;
    g.scale(Math.min(2.1, (44 * FINE) / g.measureText(text.toUpperCase()).width), 1);
    g.strokeStyle = colors.secondary;
    g.lineWidth = 0.62 * FINE;
    g.strokeText(text.toUpperCase(), 0, 2.78 * FINE);
    g.fillStyle = WHITE;
    g.fillText(text.toUpperCase(), 0, 2.78 * FINE);
    g.restore();
  }

  for (let x = 10; x <= 110; x += 5) line(x, x === 10 || x === 110 ? 0.111 : 0.0556);
  for (let x = 11; x < 110; x++) {
    if (x % 5 === 0) {
      for (const y of HASHES) box(x - 0.33, y - 0.0556, x + 0.33, y + 0.0556);
      continue;
    }
    line(x, 0.0556, 0.12, 0.79);
    line(x, 0.0556, wide - 0.79, wide - 0.12);
    line(x, 0.0556, HASHES[0] - 0.667, HASHES[0]);
    line(x, 0.0556, HASHES[1], HASHES[1] + 0.667);
  }
  for (const x of [12, 108]) line(x, 0.0556, wide / 2 - 0.5, wide / 2 + 0.5);

  // numbers, read from each sideline, with an arrow toward the nearer goal
  for (let i = 1; i < 10; i++) {
    const x = 10 + i * 10;
    const [tens, ones] = [String(Math.min(i, 10 - i)), "0"];
    for (const [y, about] of [[12, 0], [wide - 12, Math.PI]] as const) {
      g.save();
      g.translate(X(x), Y(y));
      g.rotate(about);
      g.fillStyle = WHITE;
      g.font = `700 ${2.86 * FINE}px ${HEADS}`;
      for (const [digit, aside] of [[tens, -0.93], [ones, 0.93]] as const) {
        g.save();
        g.translate(aside * FINE, 0);
        g.scale(1.28, 1);
        g.fillText(digit, 0, 0);
        g.restore();
      }
      g.restore();
    }
    if (i === 5) continue;
    const way = i < 5 ? -1 : 1;
    for (const y of [13, wide - 13]) {
      g.beginPath();
      g.moveTo(X(x + way * 3), Y(y));
      g.lineTo(X(x + way * 2.05), Y(y + 0.26));
      g.lineTo(X(x + way * 2.05), Y(y - 0.26));
      g.fill();
    }
  }

  if (mark !== undefined) {
    const large = 17.5 * FINE;
    g.globalAlpha = 0.93;
    g.drawImage(mark, X(long / 2) - large / 2, Y(wide / 2) - large / 2, large, large);
    g.globalAlpha = 1;
  }
  return canvas;
}
