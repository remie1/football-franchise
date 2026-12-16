/**
 * ADR-085 step 14, the seat pieces (built switched off; the owner's answer of 2026-11-27 on young men
 * against veterans for a roster seat: "It depends on the GM and where the team is at in terms of
 * expectations. A team with no expectations is going to be much more interested in rolling the dice with
 * rookies and young players...", and the owner's tap "Turn it on" for the joint tuning with the aging
 * work that day).
 *
 * **The seat's future** (`SeatOptions.future`): what a man's coming seasons on his deal are worth to his
 * team over what they pay him. In each later season his deal covers, up to the years the team looks ahead
 * (its direction: a contender one, a team retooling two, a rebuilding team three), the pay the market
 * gives a man of the rating the GM expects of him then, less his cap number then, when that is more. It
 * is read over the GM's doubt about that rating (a normal spread), so the chance he grows into a man the
 * market pays well counts: his upside and his cheap years in one number. No age, no position: his own
 * deal, his expected change and the doubt about it. Cut-down day counts it for keeping him (in rating
 * points at his market's price of a point); free agency counts it for a signing's own later years and
 * against a signing for the men it would put off the 53 or let go for room. The doubt is "wide" (the
 * league's real spread of change among men his age, his GM's error and the season's luck: a GM who cannot
 * see a man's own curve) or "view" (his GM's error and the luck only).
 *
 * **The seat's cost** (`SeatOptions.cost`): a newcomer who would take a man's seat is costed against
 * what that man's cut would save, not against his own minimum.
 *
 * **The spring market's pick seats** (`SeatOptions.picks`): before the draft, free agency counts a
 * team's own coming picks as men at their positions, as re-signing day does (§3.4).
 */
import type { MarketCurve } from "./value.js";
import { percentileOf, quantile } from "./value.js";

/** How the seat's future reads a GM's doubt about a man's coming rating (the module's note). */
export type SeatDoubt = "view" | "wide";

/** The seat pieces (`LeagueYearConfig.seat`; the draft's cut-down takes `future`). Each absent or false: off. */
export interface SeatOptions {
  /** The seat's future, with its doubt. */
  readonly future?: SeatDoubt;
  /** The seat's cost. */
  readonly cost?: boolean;
  /** The spring market's pick seats. */
  readonly picks?: boolean;
}

/** Seven-point Gauss-Hermite nodes and weights for a standard normal. */
const Z = [0, 1.1544054, -1.1544054, 2.3667594, -2.3667594, 3.7504397, -3.7504397] as const;
const W = [0.4571429, 0.2401233, 0.2401233, 0.0307571, 0.0307571, 0.0005483, 0.0005483] as const;

export interface SeatFutureInput {
  /** The deal's seasons after `season`, each with its cap number. */
  readonly later: readonly { readonly season: number; readonly pay: number }[];
  /** The season the decision is for. */
  readonly season: number;
  /** Years the team looks ahead (1 to 3). */
  readonly horizon: number;
  /** The rating his GM expects of him `k` years ahead. */
  readonly mean: (k: number) => number;
  /** The GM's doubt about it, sd in points. */
  readonly doubt: (k: number) => number;
  /** The market at his position group, in `season`'s dollars. */
  readonly curve: MarketCurve | undefined;
  readonly cap: (season: number) => number;
  /** His minimum salary in a later season, `k` years on. */
  readonly minimum: (season: number, k: number) => number;
}

/** The market's pay for a man rated `r` at his group, in `season`'s dollars, never under `floor`. */
export function marketPayAt(curve: MarketCurve | undefined, r: number, floor: number): number {
  if (!curve || curve.apys.length < 2) return floor;
  return Math.max(floor, quantile(curve.apys, percentileOf(curve.grades, r)));
}

/** His coming seasons' worth over their pay, in dollars, summed over the years the team looks ahead. */
export function seatFuture(input: SeatFutureInput): number {
  if (!input.curve || input.curve.apys.length < 2) return 0;
  const most = Math.max(1, Math.min(3, Math.round(input.horizon)));
  let total = 0;
  for (const y of input.later) {
    const k = y.season - input.season;
    if (k < 1 || k > most) continue;
    const mu = input.mean(k);
    const sd = Math.max(0, input.doubt(k));
    const scale = input.cap(y.season) / input.cap(input.season);
    const floor = input.minimum(y.season, k);
    let s = 0;
    for (let i = 0; i < Z.length; i++) {
      const market = Math.max(floor, marketPayAt(input.curve, mu + sd * Z[i]!, 0) * scale);
      s += W[i]! * Math.max(0, market - y.pay);
    }
    total += s;
  }
  return total;
}
