/**
 * Football's own notation for the numbers the stream carries. Pure wording: every number in
 * here arrives from an event and leaves as text, unchanged.
 */
import type { EnforcementSpot, MatchEvent, PenaltyDown, PenaltyOutcome } from "@ff/contracts";

/** `ballOn` is yards from the offence's own goal line: 30 is "own 30", 68 is "opp 32". */
export function spot(ballOn: number): string {
  const yard = Math.round(ballOn);
  if (yard === 50) return "the 50";
  return yard < 50 ? `own ${yard}` : `opp ${100 - yard}`;
}

/**
 * Where a kick left the ball, from the RECEIVING team's side (the stream's `resultYardLine` is
 * their `ballOn`): "their own 20". Said this way because a kick line sits in the kicking team's
 * drive, where a bare "own 20" would read as the kicking team's.
 */
export function kickSpot(resultYardLine: number): string {
  const yard = Math.round(resultYardLine);
  if (yard === 50) return "the 50";
  return yard < 50 ? `their own ${yard}` : `the kicking team's ${100 - yard}`;
}

/** Seconds left in the period, as the scoreboard shows them: 14:53, 0:07. */
export function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

/** Elapsed time, as a drive chart shows it: 2:47. */
export const elapsed = clock;

const ORDINAL = ["", "1st", "2nd", "3rd", "4th"];

/** "3rd & 7 at opp 32"; "1st & Goal at opp 5" when the line to gain is the goal line. */
export function downAndDistance(down: number, distance: number, ballOn: number): string {
  const toGo = Math.round(distance) >= 100 - Math.round(ballOn) ? "Goal" : String(Math.round(distance));
  return `${ORDINAL[down] ?? `${down}th`} & ${toGo} at ${spot(ballOn)}`;
}

/** "for 7 yards", "for 1 yard", "for no gain", "for a loss of 3". */
export function gain(yards: number): string {
  const y = Math.round(yards);
  if (y === 0) return "for no gain";
  if (y < 0) return `for a loss of ${-y}`;
  return `for ${y} ${y === 1 ? "yard" : "yards"}`;
}

/** "RIGHT-C" is the engine's gap label; a coach says "right C gap". */
export function gapWords(gap: string): string {
  const [side, letter] = gap.split("-");
  return letter === undefined ? gap.toLowerCase() : `${side!.toLowerCase()} ${letter} gap`;
}

/** "Q1", "Q4", "OT", "OT2". */
export function quarter(period: number): string {
  if (period <= 4) return `Q${period}`;
  return period === 5 ? "OT" : `OT${period - 4}`;
}

/** Seconds from the snap, as the stream states them, to the hundredth: 2.413 → "2.41s". Display only. */
export function seconds(s: number): string {
  return `${s.toFixed(2)}s`;
}

/** SCREAMING_CASE from the stream, as a sentence fragment: "TURNOVER_ON_DOWNS" → "Turnover on downs". */
export function sentenceCase(token: string): string {
  const words = token.toLowerCase().replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A flag as the stream writes it (ADR-093 F3). */
type Flag = Extract<MatchEvent, { type: "PENALTY" }>["payload"];

/** How a flag that was not marked off is said (ADR-093 F3). */
const FLAG_WORDS: Readonly<Record<Exclude<PenaltyOutcome, "ENFORCED">, string>> = {
  DECLINED: "declined",
  OFFSET: "offsetting",
  SUPERSEDED: "superseded",
};

/** Where a marked-off flag's yards were measured from (ADR-093 F3); the previous spot, the usual one, goes unsaid. */
const SPOT_WORDS: Readonly<Record<EnforcementSpot, string>> = {
  PREVIOUS_SPOT: "",
  SPOT_OF_FOUL: " from the spot of the foul",
  END_OF_RUN: " from the end of the run",
  SUCCEEDING_SPOT: " from the succeeding spot",
};

/** What a marked-off flag did to the down besides its yards (ADR-093 F3); yards alone add nothing. */
const DOWN_WORDS: Readonly<Record<PenaltyDown, string>> = {
  LOSS_OF_DOWN: " and loss of down",
  AUTOMATIC_FIRST_DOWN: " and an automatic first down",
  YARDS_ONLY: "",
};

/**
 * What became of a flag (ADR-093 F3), from its own fields: "declined", "offsetting", "superseded",
 * "safety", or its yards, where they were measured from when that is not the previous spot, "(half
 * the distance)" when the enforcement says so, and what it did to the down, then "accepted": "10
 * yards and loss of down, accepted" (intentional grounding, ADR-089 P23). An outcome, a spot or a
 * down this viewer has no words for (a newer file's) is shown in its own name, lower-cased.
 */
export function flagRuling(flag: Flag): string {
  if (flag.outcome !== "ENFORCED") {
    const words: Readonly<Record<string, string>> = FLAG_WORDS;
    return words[flag.outcome] ?? sentenceCase(flag.outcome).toLowerCase();
  }
  const enf = flag.enforcement;
  if (enf.safety) return "safety";
  const spots: Readonly<Record<string, string>> = SPOT_WORDS;
  const downs: Readonly<Record<string, string>> = DOWN_WORDS;
  const from = spots[enf.spot] ?? ` from ${sentenceCase(enf.spot).toLowerCase()}`;
  const down = downs[enf.down] ?? ` (${sentenceCase(enf.down).toLowerCase()})`;
  const half = enf.halfTheDistance ? " (half the distance)" : "";
  return `${enf.yards} ${enf.yards === 1 ? "yard" : "yards"}${from}${half}${down}, accepted`;
}
