/**
 * ADR-085, "Own young stars' second deals" (2026-12-25, the owner's pick "Build all three, then grade"):
 * how a team builds the deal it gives its own man before his deal runs out (`LeagueYearConfig.secondDeals`,
 * built switched off).
 *
 * Real second deals start light on the cap. Of the new deal's yearly average, the season it takes over
 * counts 0.38 and the season after 0.69, then about 0.85 and 0.96 (medians of the 153 real extensions
 * signed in a rookie deal's last year, COUNTED from OverTheCap's contract histories via nflverse, draft
 * classes 2011-19). Ours were built heavy in the season after signing (0.59 and 1.19 on the same count),
 * the season when the rest of the team's roster is already paid, so next season's room was the biggest
 * block to a young star's extension at camp (177 of the 451 young starters not extended there, on three
 * five-season walks of the stand-in league).
 */
import type { PlayerContract } from "@ff/contracts";
import { capNumber, withCapHits } from "./money.js";

/** The share of a second deal's yearly average its first two real seasons count on the cap (COUNTED, above). */
export const SECOND_DEAL_SHAPE = { first: 0.38, second: 0.69 } as const;

/**
 * `fresh` rebuilt to the real shape: its first two real seasons count `SECOND_DEAL_SHAPE` of its yearly
 * average on the cap and the seasons after share the rest evenly, so its cap numbers add up to about
 * what they did. Only base salaries move, each rounded to the thousand and never below `minimum`; a
 * season's guaranteed salary never exceeds its base. A deal of fewer than three real seasons is left
 * as it is.
 */
export function secondDealShape(fresh: PlayerContract, minimum: number): PlayerContract {
  const real = fresh.years.map((y, i) => (y.voidYear ? -1 : i)).filter((i) => i >= 0);
  const n = real.length;
  if (n < 3) return fresh;
  const caps = real.map((i) => capNumber(fresh.years[i]!));
  const total = caps.reduce((a, b) => a + b, 0);
  const average = total / n;
  const first = SECOND_DEAL_SHAPE.first * average;
  const second = SECOND_DEAL_SHAPE.second * average;
  const rest = (total - first - second) / (n - 2);
  const years = fresh.years.map((y) => ({ ...y }));
  real.forEach((i, k) => {
    const y = years[i]!;
    const target = k === 0 ? first : k === 1 ? second : rest;
    const base = Math.max(minimum, Math.round((y.baseSalary + target - caps[k]!) / 1000) * 1000);
    years[i] = { ...y, baseSalary: base, ...(y.guaranteedSalary !== undefined ? { guaranteedSalary: Math.min(y.guaranteedSalary, base) } : {}) };
  });
  return withCapHits({ ...fresh, years });
}
