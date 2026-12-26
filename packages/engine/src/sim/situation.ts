/**
 * ADR-089 §4.9, step 8a — THE TWO SITUATION FIXES, one owner each, read off `game.situationFixes`.
 *
 * With the block absent (`legacy` and every bundle before step 8a) both functions give today's
 * answer, value for value. The block itself is validated in `sim/pocketRules.ts`, which refuses it
 * anywhere but under `pocket-1` rules; these two read their leaf and nothing else.
 */
import type { Tunables } from "../tunables.js";

/**
 * Whether the two-minute flag is up at this clock. Today: at most `game.twoMinuteSeconds` left in
 * ANY period. With `twoMinuteOnHalves`: only in a period that ends a half, which is the period at
 * halftime, the last regulation period, and every overtime period.
 */
export function twoMinuteAt(tunables: Tunables, period: number, clockSeconds: number): boolean {
  const G = tunables.game;
  if (G.situationFixes?.twoMinuteOnHalves === true) {
    const endsAHalf = period === G.periodsInRegulation / 2 || period >= G.periodsInRegulation;
    if (!endsAHalf) return false;
  }
  return clockSeconds <= G.twoMinuteSeconds;
}

/**
 * The distance of a new first down at `ballOn` (yards from the offense's own goal line). Today:
 * `yards`, whatever the spot. With `goalToGo`: the yards to the goal line when that is less, and
 * never under 1 (a spot on the goal line is a score, which is never snapped from).
 */
export function firstDownDistance(tunables: Tunables, ballOn: number, yards: number): number {
  if (tunables.game.situationFixes?.goalToGo !== true) return yards;
  return Math.max(1, Math.min(yards, tunables.game.field.goalLine - ballOn));
}
