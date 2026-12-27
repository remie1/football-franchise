/**
 * What the staging takes a man to be able to do, by where he plays. Averages for his position, never his ratings, which no screen
 * is told (ADR-098 §4). Yards and seconds.
 */
import type { GameMan, Position } from "@ff/contracts";
import { clamp } from "./math.js";
import type { Legs } from "./path.js";
import type { BodyName } from "./skeleton.js";

const LEGS: Record<Position, Legs> = {
  QB: { top: 7.6, first: 5.5 }, RB: { top: 9, first: 7.5 }, FB: { top: 7.8, first: 6 }, WR: { top: 9.4, first: 7.5 }, TE: { top: 8.3, first: 6.3 },
  LT: { top: 6, first: 4.4 }, LG: { top: 5.8, first: 4.2 }, C: { top: 5.8, first: 4.2 }, RG: { top: 5.8, first: 4.2 }, RT: { top: 6, first: 4.4 },
  DE: { top: 7.6, first: 6 }, DT: { top: 6.4, first: 5 }, NT: { top: 6.2, first: 5 },
  OLB: { top: 8.3, first: 6.6 }, MLB: { top: 8.2, first: 6.4 }, ILB: { top: 8.2, first: 6.4 },
  CB: { top: 9.4, first: 7.6 }, FS: { top: 9.1, first: 7.2 }, SS: { top: 9, first: 7.2 },
  K: { top: 7, first: 5 }, P: { top: 7, first: 5 }, LS: { top: 6.2, first: 4.6 },
};
export const legsOf = (position: Position): Legs => LEGS[position];

/** From this girth on he wears the big body: 263 pounds at 6 feet 2, whatever he plays. */
const BIG = 0.021;
/** Tall or short, light or heavy: next to a man of 6 feet 1 and a half, in the meters the body is wider by, and which body he wears. */
export function buildOf({ heightIn, weightLb }: Pick<GameMan, "heightIn" | "weightLb">): { size: number; girth: number; body: BodyName } {
  const girth = clamp((weightLb / (heightIn / 74) ** 2 - 205) * 0.00036, -0.007, 0.046);
  return { size: 0.5 + (0.5 * heightIn) / 73.5, girth, body: girth >= BIG ? "big" : "lean" };
}

const LINEMEN: ReadonlySet<Position> = new Set<Position>(["LT", "LG", "C", "RG", "RT", "DE", "DT", "NT", "LS"]);
export const isLineman = (position: Position): boolean => LINEMEN.has(position);
