/**
 * ADR-089 §4.9 — the situation. Step 8a's TWO SITUATION FIXES, one owner each, read off
 * `game.situationFixes`, and step 8b's situation term (`situationSeconds`, `pocket.situation`).
 *
 * With the block absent (`legacy` and every bundle before step 8a) both functions give today's
 * answer, value for value. The block itself is validated in `sim/pocketRules.ts`, which refuses it
 * anywhere but under `pocket-1` rules; these two read their leaf and nothing else.
 */
import type { SituationTunables, Tunables } from "../tunables.js";

/**
 * Whether the two-minute flag is up at this clock. Today: at most `game.twoMinuteSeconds` left in
 * ANY period. With `twoMinuteOnHalves`: only in a period that ends a half, which is the period at
 * halftime, the last regulation period, and every overtime period.
 */
export function twoMinuteAt(tunables: Tunables, period: number, clockSeconds: number): boolean {
  const G = tunables.game;
  if (G.situationFixes?.twoMinuteOnHalves === true) return inHalfEnd(tunables, period, clockSeconds);
  return clockSeconds <= G.twoMinuteSeconds;
}

/**
 * The halves rule, whatever the fix's leaf says: at most `game.twoMinuteSeconds` left in a period that
 * ends a half (the period at halftime, the last regulation period, and every overtime period).
 */
export function inHalfEnd(tunables: Tunables, period: number, clockSeconds: number): boolean {
  const G = tunables.game;
  const endsAHalf = period === G.periodsInRegulation / 2 || period >= G.periodsInRegulation;
  return endsAHalf && clockSeconds <= G.twoMinuteSeconds;
}

/** What the situation term reads: the snap's own facts and no rating. */
export interface SituationFacts {
  readonly down: number;
  readonly distance: number;
  readonly period: number;
  readonly clockSeconds: number;
  readonly offenseScore: number;
  readonly defenseScore: number;
}

/**
 * ADR-089 step 8b (D35; R66, R67): the situation term `s`, in seconds. The sticks piece on third and
 * fourth down, by the yards to go up to the cap; the end-of-half piece in a half's last two minutes, and
 * the trailing piece there when the offense is behind; less the same pieces averaged over the league's
 * mix, so a block that zeroes a weight is centered on the pieces it keeps. No die.
 */
export function situationSeconds(tunables: Tunables, situation: SituationTunables, f: SituationFacts): number {
  const { weights, distanceCap, mix } = situation;
  const sticks = f.down === 3 || f.down === 4 ? Math.min(f.distance, distanceCap) / distanceCap : 0;
  const halfEnd = inHalfEnd(tunables, f.period, f.clockSeconds);
  const behind = halfEnd && f.offenseScore < f.defenseScore;
  const own = weights.sticks * sticks + weights.halfEnd * (halfEnd ? 1 : 0) + weights.trailingLate * (behind ? 1 : 0);
  const league = weights.sticks * mix.sticksFactor + weights.halfEnd * mix.halfEnd + weights.trailingLate * mix.trailingLate;
  return own - league;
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
