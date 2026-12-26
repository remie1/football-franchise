/**
 * ADR-085 step 14, §3.1 (the owner's yes on the aging doc, 2026-11-06, with "the formula should take
 * into account each player on the roster at any specific position, not just the cheapest"): value for
 * money.
 *
 * A man is worth to a team what he lifts its men at his position, times the market's price of a rating
 * point at his level, less what he costs over the minimum. The lift counts every seat of the position's
 * 53-man shape (`WANTED`): starters fully, backups at `backupWeight`, and an empty seat, or a man below
 * the replacement grade, as a street free agent at `REPLACEMENT_GRADE`. So a man who is nearly as good as
 * the starter he would replace lifts the team little, however good he is, and a cheap man who fills a
 * hole lifts it a lot.
 *
 * Constants are CHOSEN (provenance NONE), tuned on the stand-in league with growth and injuries on
 * (the step-14 write-up, "Step 14: the missing middle class"), unless a comment says otherwise.
 *
 * How a backup seat counts (`BackupSeats`): "tenth", every backup seat at `backupWeight` (the default); or
 * "starts" (ADR-085, "Unspent cap room's fixes", 2026-12-26, switched off by default), each backup seat at the
 * share of games its man would start when the men ahead of him are hurt (`backupStartShare`).
 */
import type { Position } from "@ff/contracts";
import { REPLACEMENT_GRADE, STARTERS, WANTED } from "../draft/board.js";
import { percentileOf, pointPrice, type MarketCurve } from "./value.js";

export const VALUE_FOR_MONEY = {
  /** What a backup's rating counts for against a starter's. At a quarter, teams overbuy depth. */
  backupWeight: 0.1,
  /**
   * A rating point's price is the rise in pay over the rise in rating across this share of the market
   * on each side of the man's own place, so a point costs more at the top than in the middle.
   */
  priceSpan: 0.1,
  /**
   * The share of game weeks a man misses hurt, for the "starts" backup seats. REPORTED (COUNTED):
   * `reports/injury-rates.md`, regular seasons 2019-24, game weeks missed for a football injury, about 18%
   * at every age band to 32 (18.6%, 17.8%, 17.5% and 18.5%; 14.6% at 33 and over).
   */
  missedShare: 0.18,
} as const;

/** How a position's backup seats count: each at a tenth of a starter, or at the share of games its man would start. */
export type BackupSeats = "tenth" | "starts";

/**
 * The share of games the `k`th backup (1 = the first) at a position with `starters` starters would start:
 * the chance at least `k` of the `starters + k - 1` men ahead of him are out hurt that week, each out a share
 * `missed` of weeks, independently. With 18% missed, the first backup behind one starter starts 18% of games,
 * behind two 33%, behind three 45%; the second 3%, 9% and 15%. Real first backups' snaps against their
 * starters' land on these where teams do not rotate (nflverse snap counts 2022-24, COUNTED: quarterbacks .22,
 * receivers .46, guards .33, centers .18, cornerbacks .45) and above them where teams do (running backs .52,
 * tight ends .61, interior linemen .55), the rotation our games do not play yet (ADR-097).
 */
export function backupStartShare(starters: number, k: number, missed: number = VALUE_FOR_MONEY.missedShare): number {
  const n = starters + k - 1;
  let share = 0;
  let ways = 1;
  for (let j = 0; j <= n; j++) {
    if (j >= k) share += ways * missed ** j * (1 - missed) ** (n - j);
    ways = (ways * (n - j)) / (j + 1);
  }
  return share;
}

/** What a position's men are worth together, in rating points: each seat of its 53-man shape, best man first. */
export function depthValue(
  position: Position, grades: readonly number[], backupWeight: number = VALUE_FOR_MONEY.backupWeight, backups: BackupSeats = "tenth",
): number {
  const sorted = [...grades].sort((a, b) => b - a);
  // A position with no set starter (fullback, inside linebacker) counts its first man as half a starter.
  const starters = Math.max(1, STARTERS[position]);
  const firstWeight = STARTERS[position] === 0 ? 0.5 : 1;
  const seats = Math.max(starters, WANTED[position]);
  let value = 0;
  for (let i = 0; i < seats; i++) {
    const weight = i < starters ? firstWeight : backups === "starts" ? backupStartShare(starters, i - starters + 1) : backupWeight;
    value += weight * Math.max(REPLACEMENT_GRADE, sorted[i] ?? REPLACEMENT_GRADE);
  }
  return value;
}

/** How much a man of `grade` would lift a position whose men are rated `here`, in rating points. */
export function liftAt(position: Position, here: readonly number[], grade: number, backupWeight?: number, backups?: BackupSeats): number {
  return depthValue(position, [...here, grade], backupWeight, backups) - depthValue(position, here, backupWeight, backups);
}

/** The market's price of a rating point at `grade`: read around his own place in the market (`priceSpan` each side). */
export function pointPriceAt(curve: MarketCurve | undefined, grade: number, span: number = VALUE_FOR_MONEY.priceSpan): number {
  if (!curve || curve.grades.length < 2) return 0;
  const lo = Math.max(0, Math.min(1 - 2 * span, percentileOf(curve.grades, grade) - span));
  return pointPrice(curve, [lo, lo + 2 * span]);
}

export interface ValueForMoneyInput {
  position: Position;
  /** The ratings of the team's men at his position now (through the team's own eyes). */
  here: readonly number[];
  /** His rating, the same way. */
  grade: number;
  /** What he would cost a year. */
  apy: number;
  /** The least the team could pay him a year over the same years (each year's minimum salary, averaged). */
  floor: number;
  /** The market at his position group. */
  curve: MarketCurve | undefined;
  /** Anything else the deal costs a year (the seat it takes: a teammate's cut, spread over the deal). */
  extraCost?: number;
  /** How the position's backup seats count (`BackupSeats`); absent, each at a tenth of a starter. */
  backups?: BackupSeats | undefined;
  /**
   * What a dollar of his cost counts for against a dollar of his help (`LeagueYearConfig.roomBids`: less than 1
   * for a team with spare room); absent, a dollar for a dollar.
   */
  dollarWeight?: number;
}

/**
 * Value for money, in dollars a year: his lift times a point's price, less what he costs over the minimum
 * (each dollar of it at `dollarWeight`, when given). A market with no price for a rating point yet (no deals
 * at his group, or every one at the same pay) cannot weigh his pay, so there he is worth his lift alone, in
 * rating points.
 */
export function valueForMoney(input: ValueForMoneyInput): number {
  const lift = liftAt(input.position, input.here, input.grade, undefined, input.backups);
  const price = pointPriceAt(input.curve, input.grade);
  if (price <= 0) return lift;
  if (input.dollarWeight !== undefined) return lift * price - input.dollarWeight * (input.apy - input.floor + (input.extraCost ?? 0));
  return lift * price - (input.apy - input.floor) - (input.extraCost ?? 0);
}

/**
 * How much a man would help a team, in dollars a year: his lift at the market's price of a point, before
 * his pay (value for money is this less what he costs over the minimum, and less `extraCost`). Where the
 * market has no price for a point, his lift alone, in rating points, as `valueForMoney` reads it there.
 * Free agency's "offers" prices call the man who helps most first (`LeagueYearConfig.marketPrices`).
 */
export function helpOf(input: Pick<ValueForMoneyInput, "position" | "here" | "grade" | "curve" | "backups">): number {
  const lift = liftAt(input.position, input.here, input.grade, undefined, input.backups);
  const price = pointPriceAt(input.curve, input.grade);
  return price <= 0 ? lift : lift * price;
}

/**
 * The man a signing would push off the 53 at his position: the last man inside the position's shape,
 * when the newcomer would rank above him. Undefined when there is a seat to spare or he would not make it.
 */
export function pushedOut<T extends { g: number }>(men: readonly T[], position: Position, grade: number): T | undefined {
  const wanted = WANTED[position];
  if (men.length < wanted) return undefined;
  const last = [...men].sort((a, b) => b.g - a.g)[wanted - 1]!;
  return grade > last.g ? last : undefined;
}
