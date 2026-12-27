/** What each side wears, from its team's two colors: the home team its color, the visitors white (ADR-106 D10, ADR-108). */
import type { TeamColors } from "@ff/contracts";
import { clamp, lerp } from "../math.js";
import type { Vec } from "../skeleton.js";

const parse = (hex: string): Vec => {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
};
/** A color as light: what the drawing's sums are made in. */
export const light = (hex: string): Vec => parse(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Vec;
const bright = (hex: string): number => {
  const [r, g, b] = light(hex);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const hex = (c: readonly number[]): string => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("")}`;
export const darker = (color: string, by: number): string => hex(parse(color).map((v) => v * by));
const between = (a: string, b: string, k: number): string => hex(parse(a).map((v, i) => lerp(v, parse(b)[i]!, k)));
/** How far a color is from gray, 0 to 1. */
const loud = (color: string): number => {
  const c = parse(color);
  return (Math.max(...c) - Math.min(...c)) / 255;
};

export interface Kit {
  helmet: Vec;
  jersey: Vec;
  pants: Vec;
  trim: Vec;
  digits: Vec;
  /** Whose mark is on the helmet: 0 the home team's, 1 the visitors'. */
  mark: 0 | 1;
  /** Whether that mark is turned round on the left side of the helmet. */
  turned: boolean;
}
/** The marks that look one way and have no letters in them: turned round on the left side of a helmet, so that they always look ahead. */
const LOOK_AHEAD = new Set(["baltimore-phantoms.png", "cincinnati-comets.png", "jacksonville-tarpons.png", "minnesota-centurions.png", "new-york-corsairs.png"]);
const turns = (mark: string | undefined): boolean => mark !== undefined && LOOK_AHEAD.has(mark);
/** Until a team has colors of its own: gray and white. */
export const PLAIN: TeamColors = { primary: "#4b4f54", secondary: "#e6e8e3" };
const WHITE = "#dedcd6";

export function homeKit({ primary, secondary }: TeamColors, mark?: string): Kit {
  return {
    helmet: light(darker(primary, 0.89)), jersey: light(darker(primary, 0.86)), pants: light(between("#c3c6c7", secondary, loud(secondary) < 0.35 ? 0.45 : 0)),
    trim: light(secondary), digits: light("#efece5"), mark: 0, turned: turns(mark),
  };
}
export function awayKit({ primary, secondary }: TeamColors, mark?: string): Kit {
  const quiet = loud(secondary) < 0.4 && bright(secondary) > 0.3;
  return {
    helmet: light(darker(primary, 0.89)), jersey: light(WHITE), pants: light(quiet ? darker(secondary, 0.9) : darker(primary, 0.9)),
    trim: light(quiet ? primary : secondary), digits: light(darker(primary, 0.88)), mark: 1, turned: turns(mark),
  };
}
/** The colors TV puts up for a team: the field its mark stands on, and the bar under its name, which has to show on black. */
export function onAir({ primary, secondary }: TeamColors): { field: string; bar: string } {
  let bar = bright(secondary) > bright(primary) ? secondary : primary;
  while (bright(bar) < 0.16) bar = between(bar, "#ffffff", 0.12);
  return { field: primary, bar };
}
/** The officials, whoever plays: `jersey` and `trim` are the shirt's white and black, `helmet` the cap. Six wear a black cap. */
export const STRIPES: Kit = { helmet: light("#141414"), jersey: light("#d9d8d4"), pants: light("#17181a"), trim: light("#17181a"), digits: light("#17181a"), mark: 0, turned: false };
/** The referee's cap is white, so that he is found at once. */
export const REFEREE: Kit = { ...STRIPES, helmet: light(WHITE) };
