/**
 * ADR-095 §3 (step 4): what a player is worth to a team in a trade, in the one currency the owner
 * chose on 2026-12-16 (22:53Z): net surplus value, the gap between his projected help and what this
 * team would pay him, matched to draft picks through the Surplus chart.
 *
 * Pure numbers only: the caller reads the league (his expected ratings through the GM's eyes,
 * `aheadView`; his help at the market's price of a point, `helpOf`; the trade money, `tradePlayer`) and
 * hands the seasons in. So every piece here is testable alone and no draw moves.
 *
 * - §3.1 the surplus: each season's help, less this team's cost, the later seasons marked down;
 *   the week's stance on this season (owner's Q2 a: about 25%); the franchise quarterback's scarcity
 *   premium (the owner's QB exception, 22:47Z); a rental's inside track to extend; the comp-pick
 *   rebate; the seat's cost.
 * - §3.2 the GM's own-player biases (owner's Q3, "perfect", 22:40Z), stripped in part by an analytic
 *   style (§3.3), and the new-regime exception.
 * - §3.3 the traditional GM's truer read of a man's own curve.
 *
 * Every size here is CHOSEN, to be tuned at the many-season check (§10 step 7), where analytic and
 * traditional GMs must come out balanced (owner, 22:59Z and 23:02Z).
 */
import type { TeamStance } from "@ff/contracts";
import { analyticShare } from "./style.js";
import { objectiveValue, PICK_COUNT, surplusCapShare } from "./pickValue.js";

export const PLAYER_VALUE = {
  /** Each later season's markdown against this one (a man's seasons, not a pick's draft). CHOSEN. */
  seasonDiscount: 0.9,
  /** The week's stance on this season's help (owner's Q2 a: about 25%, tuned later). */
  stance: { BUY: 1.25, HOLD: 1, SELL: 0.75 } as Readonly<Record<TeamStance, number>>,
  /** The franchise quarterback's scarcity premium on his help. CHOSEN. */
  franchiseQb: 0.25,
  /** The share of an expected extension's surplus a buyer counts for the inside track to sign it. CHOSEN. */
  insideTrack: 0.5,
} as const;

/** One season he would play for this team. */
export interface SeasonAhead {
  /** His help that season at the rating the GM expects, in dollars (`helpOf`). */
  readonly help: number;
  /** What this team would pay him that season, in dollars (this season: only what is left; `tradePlayer`). */
  readonly cost: number;
}

export interface SurplusInput {
  /** The seasons the team looks ahead, this one first (at most the years his deal covers). */
  readonly seasons: readonly SeasonAhead[];
  /** The team's stance this week (ADR-094); absent = HOLD. */
  readonly stance?: TeamStance;
  /** A quarterback the GM rates among the league's best (the owner's QB exception). */
  readonly franchiseQb?: boolean;
  /** The surplus of the extension the buyer expects to sign him to, in dollars (a rental the buyer means to keep). */
  readonly extensionSurplus?: number;
  /** The comp pick the team expects if he walks, already valued in dollars and marked down a year. */
  readonly compPick?: number;
  /** The man he would push off the 53, valued in dollars (ADR-085 step 14's seat's cost). */
  readonly seatCost?: number;
  /** Help multiplier from the GM's biases (`biasFactor`); absent = 1. */
  readonly bias?: number;
}

/** Net surplus value in dollars: below zero, a man the team would pay to be rid of. */
export function netSurplus(x: SurplusInput): number {
  const help = (x.franchiseQb ? 1 + PLAYER_VALUE.franchiseQb : 1) * (x.bias ?? 1);
  let total = 0;
  x.seasons.forEach((s, k) => {
    const tilt = k === 0 ? PLAYER_VALUE.stance[x.stance ?? "HOLD"] : 1;
    total += Math.pow(PLAYER_VALUE.seasonDiscount, k) * (s.help * help * tilt - s.cost);
  });
  if (x.extensionSurplus !== undefined && x.extensionSurplus > 0) total += PLAYER_VALUE.insideTrack * x.extensionSurplus;
  return total + (x.compPick ?? 0) - (x.seatCost ?? 0);
}

/** §3.2's sizes, as shares of his help. CHOSEN. */
export const BIAS = {
  /** "I picked him": at the least he could have spent, and at the most (`OwnBiasInput.spent` 0 and 1). */
  endowment: [0.05, 0.15] as const,
  /** Sunk cost: a struggling man he brought in keeps this much bounce-back. */
  sunkCost: 0.05,
  /** The devil you know: an outside man's unknowns, at full risk aversion. */
  unknowns: 0.08,
  /** "Our coaches can fix him", at full faith in his staff. */
  coachingFix: 0.08,
  /** Job security: a proven veteran of his own, at full hot-seat pressure. */
  hotSeat: 0.1,
  /** The new regime's discount on the old regime's men, fading over this many seasons. */
  newRegime: { discount: 0.05, seasons: 2 },
  /** How much of the biases a fully analytic GM strips away (the blind evaluation and the clean-slate check). */
  analyticStrip: 0.8,
} as const;

export interface OwnBiasInput {
  /** On the GM's own team now. */
  readonly own: boolean;
  /** He brought this man in (drafted or signed him), read from the records against his hire date. */
  readonly broughtIn?: boolean;
  /** How much he spent to bring him in, 0 (the least) .. 1 (a top pick or a top deal). */
  readonly spent?: number;
  /** Playing below what the GM expected of him. */
  readonly struggling?: boolean;
  /** High raw athletic ratings with poor production (an outside man "we can fix"). */
  readonly rawNotProducing?: boolean;
  /** A proven veteran (a starter for years). */
  readonly proven?: boolean;
  /** Seasons since this GM was hired, when the man came under the old regime. */
  readonly seasonsSinceHire?: number;
  /** His risk aversion, 0..1. */
  readonly riskAversion?: number;
  /** His faith in his coaching staff's development, 0..1 (what he believes, not what is true). */
  readonly faithInStaff?: number;
  /** His hot-seat pressure, 0..1 (ADR-094). */
  readonly pressure?: number;
  /** His front-office style, 0..100. */
  readonly style: number;
}

/** The multiplier the GM's biases put on a man's help (1 = none). */
export function biasFactor(x: OwnBiasInput): number {
  let b = 0;
  const fix = BIAS.coachingFix * (x.faithInStaff ?? 0.5);
  if (x.own) {
    if (x.broughtIn) {
      const s = Math.min(1, Math.max(0, x.spent ?? 0));
      b += BIAS.endowment[0] + (BIAS.endowment[1] - BIAS.endowment[0]) * s;
      if (x.struggling) b += BIAS.sunkCost;
    } else if (x.seasonsSinceHire !== undefined && x.seasonsSinceHire < BIAS.newRegime.seasons) {
      b -= BIAS.newRegime.discount * (1 - x.seasonsSinceHire / BIAS.newRegime.seasons);
    }
    if (x.struggling) b += fix;
    if (x.proven) b += BIAS.hotSeat * Math.min(1, Math.max(0, x.pressure ?? 0));
  } else {
    b -= BIAS.unknowns * (x.riskAversion ?? 0.5);
    if (x.rawNotProducing) b += fix;
  }
  return 1 + b * (1 - BIAS.analyticStrip * analyticShare(x.style));
}

/** §3.3: how much of a man's own hidden curve a fully traditional GM reads, for his own men and others'. CHOSEN. */
export const OWN_CURVE_READ = { own: 0.6, outside: 0.25 } as const;

/**
 * The change a GM expects of a man: the typical change for his abilities (what an analytic model
 * reads), moved toward his own hidden curve's change by how traditional the GM is, more for his own
 * men (his scouts and coaches see them every day). The traditional GM's edge (ADR-095 §3.3).
 */
export function styleRead(x: { readonly typicalChange: number; readonly ownCurveChange: number; readonly own: boolean; readonly style: number }): number {
  const share = (x.own ? OWN_CURVE_READ.own : OWN_CURVE_READ.outside) * (1 - analyticShare(x.style));
  return x.typicalChange + (x.ownCurveChange - x.typicalChange) * share;
}

/**
 * The dollars one pick unit (the objective value of this year's first pick) is worth: the first
 * pick's surplus over its rookie deal (the Surplus chart's real-NFL stand-in), at this cap.
 */
export const pickUnitDollars = (cap: number): number => surplusCapShare(1) * cap;

/** A dollar figure in pick units. */
export const toPickUnits = (dollars: number, cap: number): number => dollars / pickUnitDollars(cap);

/**
 * The pick in this year's draft whose objective value (this GM's style) is closest to `units`, or
 * undefined when it is under the last pick's. So a man is "worth the 18th pick".
 */
export function equivalentPick(units: number, style = 50): number | undefined {
  if (units < objectiveValue(PICK_COUNT, style)) return undefined;
  let best = 1;
  for (let n = 2; n <= PICK_COUNT; n++) {
    if (Math.abs(objectiveValue(n, style) - units) < Math.abs(objectiveValue(best, style) - units)) best = n;
  }
  return best;
}
