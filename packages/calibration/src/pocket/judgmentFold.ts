/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT: WHAT IS COUNTED (R51; AM-27 `rule.readers`). A renderer of the event stream,
 * one dropback at a time, by quarterback and in total. Every pressured figure reads the new count's pressured dropbacks
 * (`newCountOf`, the row rule, ADR:4222 item 6).
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { boxScoreScrambleOf, playsOf, readDropback, type Dropback } from "./throwClass.js";
import { newCountOf } from "./s7Rows.js";
import { readS6Play } from "./s6Stream.js";

export const QB_TALLY_KEYS = Object.freeze([
  "dropbacks", "pressured", "sacks", "pressuredSacks", "throwaways", "pressuredThrowaways", "scrambles", "pressuredScrambles", "attempts", "completions", "interceptions", "horizonSacks",
] as const);
export type QbTally = Record<(typeof QB_TALLY_KEYS)[number], number>;

export interface JudgmentFold {
  total: QbTally;
  /** By quarterback id: one league at one seed set is one season of each. */
  byQb: Record<string, QbTally>;
  /** Throwaways by cause (beside). */
  causes: Record<string, number>;
}

export const emptyQbTally = (): QbTally => Object.fromEntries(QB_TALLY_KEYS.map((k) => [k, 0])) as QbTally;
export const emptyJudgmentFold = (): JudgmentFold => ({ total: emptyQbTally(), byQb: {}, causes: {} });

/**
 * A sack at the play's end (AM-27 `readers.horizonSacks`, CHOSEN): no scramble run, no throw, no throwaway, no rusher's
 * arrival contest won and no catch on an escape that sacked him on the last tick.
 */
export function horizonSackOf(d: Dropback, caughtAtEnd: boolean): boolean {
  return d.sacked && !d.scramble && d.throwTick === undefined && d.throwawayTick === undefined && !caughtAtEnd && !d.checks.some((c) => c.checkKind === "arrival_contest" && c.band === "RUSHER_SACKS");
}

export interface JudgmentDropback {
  readonly quarterback: string;
  readonly counts: QbTally;
  readonly cause: string | undefined;
}

/** One dropback's counts (each 0 or 1). */
export function judgmentDropbackOf(events: readonly MatchEventEnvelope[], d: Dropback, caughtAtEnd: boolean): JudgmentDropback {
  const pressured = newCountOf(events, d).pressured;
  const thrownAway = d.throwawayTick !== undefined;
  const scrambled = boxScoreScrambleOf(d);
  const c = emptyQbTally();
  c.dropbacks = 1;
  c.pressured = pressured ? 1 : 0;
  c.sacks = d.sacked ? 1 : 0;
  c.pressuredSacks = d.sacked && pressured ? 1 : 0;
  c.throwaways = thrownAway ? 1 : 0;
  c.pressuredThrowaways = thrownAway && pressured ? 1 : 0;
  c.scrambles = scrambled ? 1 : 0;
  c.pressuredScrambles = scrambled && pressured ? 1 : 0;
  c.attempts = thrownAway || d.throwTick !== undefined ? 1 : 0;
  c.completions = d.throwTick !== undefined && d.caught ? 1 : 0;
  c.interceptions = d.intercepted ? 1 : 0;
  c.horizonSacks = horizonSackOf(d, caughtAtEnd) ? 1 : 0;
  return { quarterback: d.start.quarterback, counts: c, cause: thrownAway ? (d.throwawayCause ?? "NONE") : undefined };
}

export function addDropback(fold: JudgmentFold, p: JudgmentDropback): void {
  const mine = (fold.byQb[p.quarterback] ??= emptyQbTally());
  for (const k of QB_TALLY_KEYS) {
    fold.total[k] += p.counts[k];
    mine[k] += p.counts[k];
  }
  if (p.cause !== undefined) fold.causes[p.cause] = (fold.causes[p.cause] ?? 0) + 1;
}

/** Every dropback of one game. */
export function foldJudgmentGame(fold: JudgmentFold, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const caughtAtEnd = d.sacked && (readS6Play(slice.events, tunables)?.escapes.some((e) => e.outcome === "CAUGHT_SACKED" && e.tick === d.endTick) ?? false);
    addDropback(fold, judgmentDropbackOf(slice.events, d, caughtAtEnd));
  }
}
