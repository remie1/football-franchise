/**
 * ADR-102 §5: each need's weekly score (-1 unmet to 1 met), from facts the season already has, and the
 * weekly mood move they add to. Pure functions of plain numbers; the step (`steps.ts`) gathers the facts.
 *
 * Scored each week: winning, playing time, role clarity, money, coaching style, loyalty, the championship
 * window, positional competition, spite and the room itself, with the injury's sour note while a man is out
 * long. Production waits for player game lines (ADR-100 step 4); the other needs weigh at signings (the
 * behaviors note). A need with nothing to score this week (spite with no such game, money without the
 * contracts book) scores nothing and adds nothing. Sizes: `WEEKLY_MOOD`, all CHOSEN.
 */
import type { NeedId, TeamDirection, TeamStance } from "@ff/contracts";
import { WEEKLY_MOOD } from "./rates.js";

const M = WEEKLY_MOOD;
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** A need's part of one man's week: its score, and his weight on it (sheet × stage, × a contract year for money). */
export interface NeedTerm {
  need: NeedId | "injury";
  score: number;
  weight: number;
}

/** His team's last games, newest last: +1 a win, -1 a loss, 0 a tie. The winning score: the last four's sum over four. */
export function winningScore(outcomes: readonly number[]): number {
  return outcomes.slice(-M.lastGames).reduce((s, x) => s + x, 0) / M.lastGames;
}

/** Winning hides grievances: the share cut off each negative score. */
export function damperOf(winning: number): number {
  return clamp(M.damper.perWin * winning, 0, M.damper.most);
}

/** Playing time: his share of his side's snaps against what his standing expects. */
export function playingTimeScore(share: number, standing: number): number {
  return clamp(M.playingTime.gain * (share - (M.playingTime.base + M.playingTime.perStanding * standing)), -1, 1);
}

/** Role clarity: steady when his spot has not moved, worse the more it has. */
export function roleClarityScore(churn: number): number {
  return clamp(M.roleClarity.steady - M.roleClarity.perChurn * churn, -1, M.roleClarity.steady);
}

/** Money: his place in his position's pay against his place in its talent (each 0 to 1); half of it early in a rookie deal. */
export function moneyScore(payPlace: number, talentPlace: number, earlyRookieDeal: boolean): number {
  const s = clamp(M.money.gain * (payPlace - talentPlace), -1, M.money.most);
  return earlyRookieDeal ? s * M.money.rookie : s;
}

/** Coaching style: his style match with each coach over him (head coach, his side's coordinator), averaged; nothing with neither. */
export function coachingStyleScore(matches: readonly number[]): number | undefined {
  if (matches.length === 0) return undefined;
  return clamp(matches.reduce((s, x) => s + x, 0) / matches.length / M.coachingStyle.scale, -1, 1);
}

/** Loyalty: seasons here, less a head coach he played under leaving (`lostWeeks` of `WEEKLY_MOOD.loyalty.lostWeeks` left). */
export function loyaltyScore(seasonsHere: number, lostWeeks: number): number {
  const L = M.loyalty;
  const bond = L.base + L.perSeason * Math.min(Math.max(0, seasonsHere), L.seasons);
  return clamp(bond - L.lostCoach * Math.max(0, lostWeeks) / L.lostWeeks, -1, 1);
}

/** The championship window: his team's stance and course; nothing when it has neither yet. */
export function windowScore(stance: TeamStance | undefined, direction: TeamDirection | undefined): number | undefined {
  if (stance === undefined && direction === undefined) return undefined;
  return clamp((stance === undefined ? 0 : M.window.stance[stance]) + (direction === undefined ? 0 : M.window.direction[direction]), -1, 1);
}

/** Spite: his team's game against a team that let him go, by its result (+1 won, 0 tied, -1 lost). */
export function spiteScore(result: number): number {
  return result > 0 ? M.spite.won : result < 0 ? M.spite.lost : M.spite.tied;
}

/** The room: last week's team reading, small. */
export function roomScore(room: number): number {
  return clamp(room / 100, -1, 1) * M.room;
}

/** The injury's sour note while he is out long: scaled by his body control (wanting his own people and timing). */
export function injurySour(bodyControl: number): number {
  return -clamp(bodyControl, 0, 100) / 100 * M.injury.sour;
}

const round = (x: number): number => {
  const f = 10 ** M.decimals;
  return Math.round(x * f) / f + 0; // + 0: no -0
};

/**
 * One man's week (§5): rate × (base + volatility / 100) × Σ weight × score, each negative score cut by the
 * winning damper (`damper` 0 for a man out long), less the pull toward his resting mood. Returns his new
 * mood (kept to `WEEKLY_MOOD.decimals` places, inside the range), the move, and the week's biggest part:
 * the need whose term moved him most, or "rest" when the pull did.
 */
export function moodMove(input: { mood: number; volatility: number; damper: number; terms: readonly NeedTerm[] }): {
  mood: number; delta: number; reason: string;
} {
  const scale = M.rate * (M.volatilityBase + input.volatility / 100);
  let sum = 0;
  let reason = "rest";
  const pull = M.pull * (input.mood - M.rest);
  let biggest = Math.abs(pull);
  for (const t of input.terms) {
    const score = t.score < 0 ? t.score * (1 - input.damper) : t.score;
    const part = scale * t.weight * score;
    sum += part;
    if (Math.abs(part) > biggest) { biggest = Math.abs(part); reason = t.need; }
  }
  const mood = round(clamp(input.mood + sum - pull, M.min, M.max));
  return { mood, delta: round(mood - input.mood), reason };
}
