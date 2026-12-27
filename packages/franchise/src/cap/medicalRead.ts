/**
 * ADR-085 step 14: the shared medical read (the cap doc's "Health, tried in scratch", 2026-11-30; built
 * switched off for the owner to see before anything turns on; `LeagueYearConfig.medicalRead`).
 *
 * Real teams pass on some veterans coming off long injuries: of the men 31 and over whose deals of 1.5%
 * of the cap or more ran out, those on an injury list nine weeks or more in the deal's last season signed
 * again .40 of the time (10 men), those never on one .78 (128; OverTheCap's deals ending 2016-22 with
 * nflverse's weekly lists, COUNTED). Ours signed hurt men about as readily as healthy ones.
 *
 * A physical is a physical, so every team reads the same: a man who lost W regular-season weeks to
 * injury in the season just played is not cleared, by any team, with chance
 *   most × clamp((W − from) / (to − from), 0, 1),
 * one draw a man a season played, forked from the walk's own seed by the season and his id alone, so it
 * is the same in every season's walk and moves no other draw. No age term. A man not cleared signs
 * nowhere until the next season ends (re-signing day, free agency, cut-down day's street market and
 * practice squads, the season's signings, the emergency signings), unless he has signed some deal since
 * that regular season ended (he passed a physical).
 *
 * W: the regular-season weeks he was out, from his past injuries (`PlayerMemory.injuries`, past
 * day-to-day), from when each happened to when he healed, or to the season's end while still hurt.
 *
 * Men under contract (the owner's yes of 2026-12-01 on the aging work's card, "Yes, before the stop
 * chance": teams also let go of injury-prone men still under contract, at every age, as real teams do at
 * camp and on cut-down day; `MedicalRead.underContract`, off by default): the same read, the same draw,
 * puts a man on a team's roster whom it does not clear out at camp, as a failed physical puts a real man
 * on the physically-unable list. His team does not extend him at camp, no team claims him off waivers,
 * and on cut-down day he cannot win a place on its 53, so its usual cut decides: it keeps him only where
 * it keeps every man it has at his position, when its roster is down to the limit anyway, or when cutting
 * him would save it nothing this season (his cap number would all stay as dead money), as a real team
 * keeps a man it would gain nothing by letting go. No release rule of its own and no age term.
 */
import { createRng, type CalendarStamp, type PlayerContract, type PlayerState } from "@ff/contracts";
import type { PlayerMemory } from "../players/types.js";
import { dealsOf } from "./book.js";

/** The chance's shape: none up to `from` weeks lost, rising in a line to `most` at `to` weeks. */
export interface MedicalReadRule {
  readonly most: number;
  readonly from: number;
  readonly to: number;
}

/**
 * CHOSEN (provenance NONE) until the joint tuning with the aging work: sized in scratch on its tree (three
 * tuning seeds, eight seasons, the price fix on), where a man who lost nine weeks or more then signed
 * again .76 / .86 / .72 / .69 of the time at 27-28 / 29-30 / 31-32 / 33 and over (MEASURED), against real
 * .75 / .88 / .67 / .29 by weeks on a list (12, 8, 3 and 7 men: small samples).
 */
export const MEDICAL_READ: MedicalReadRule = { most: 0.4, from: 8, to: 18 };

/** The switch (`LeagueYearConfig.medicalRead`, shared with the draft's and the players' steps by `runSeason`). */
export interface MedicalRead {
  /** The walk's own seed, the same in every season's walk, so a man's read for a season is one read. */
  readonly seed: string;
  /** Default `MEDICAL_READ`. */
  readonly rule?: MedicalReadRule;
  /**
   * The read for men under contract too, at camp and on cut-down day (`outAtCamp`; the module's note).
   * Default off: the read then bars signings only.
   */
  readonly underContract?: boolean;
}

/** Where a stamp falls in `season`'s regular season, in weeks from its start (0 before it, `weeks` after it). */
function weekIndex(s: CalendarStamp, season: number, weeks: number): number {
  if (s.season < season) return 0;
  if (s.season > season) return weeks;
  if (s.phase === "TRAINING_CAMP" || s.phase === "PRESEASON") return 0;
  if (s.phase === "REGULAR_SEASON") return Math.min(weeks, s.week - 1 + (s.day - 1) / 7);
  return weeks;
}

/** The regular-season weeks of `season` he was out hurt (past day-to-day), at most `weeks` (the season's length). */
export function weeksLost(memory: PlayerMemory | undefined, id: string, season: number, weeks: number): number {
  let w = 0;
  for (const inj of memory?.injuries?.[id] ?? []) {
    if (inj.band === "DAY_TO_DAY") continue;
    const a = weekIndex(inj.at, season, weeks);
    const b = inj.healed ? weekIndex(inj.healed, season, weeks) : weeks;
    if (b > a) w += b - a;
  }
  return Math.min(weeks, w);
}

/** The chance a man who lost `weeksOut` weeks is not cleared. */
export function notClearedChance(weeksOut: number, rule: MedicalReadRule): number {
  return rule.most * Math.min(1, Math.max(0, (weeksOut - rule.from) / (rule.to - rule.from)));
}

/** Not cleared on the read of `season` (the regular season just played): one draw a man a season. */
export function notCleared(
  p: PlayerState, memory: PlayerMemory | undefined, read: MedicalRead, season: number, weeks: number,
): boolean {
  const id = String(p.bio.id);
  const q = notClearedChance(weeksLost(memory, id, season, weeks), read.rule ?? MEDICAL_READ);
  return q > 0 && createRng(read.seed, `medical/${season}/${id}`).next() < q;
}

/** The regular season a signing at `at` reads: in the offseason, the one just played; from camp on, last season's. */
export function seasonPlayedAt(at: CalendarStamp): number {
  return at.phase.startsWith("OFF_") ? at.season : at.season - 1;
}

/** Has he signed any deal since `season`'s regular season ended (a physical passed since)? */
function signedSince(contracts: readonly PlayerContract[] | undefined, id: string, season: number): boolean {
  if (contracts === undefined) return false;
  return dealsOf(contracts, id).some((i) => {
    const { signedAt } = contracts[i]!;
    return signedAt.season > season || (signedAt.season === season && (signedAt.phase === "PLAYOFFS" || signedAt.phase.startsWith("OFF_")));
  });
}

/**
 * Barred from signing at `at`: not cleared on the read of the season he last played (`seasonPlayedAt`),
 * and no deal signed since. No read (switched off): never.
 */
export function barredAt(
  p: PlayerState, memory: PlayerMemory | undefined, read: MedicalRead | undefined, at: CalendarStamp,
  contracts: readonly PlayerContract[] | undefined, weeks: number,
): boolean {
  if (read === undefined) return false;
  const season = seasonPlayedAt(at);
  return notCleared(p, memory, read, season, weeks) && !signedSince(contracts, String(p.bio.id), season);
}

/**
 * Out at camp (`MedicalRead.underContract`): from camp on, a man his team's doctors do not clear on the
 * read of the season he last played, as `barredAt` reads it (a deal signed since that season ended is a
 * physical passed). Never with the read, or its part for men under contract, switched off.
 */
export function outAtCamp(
  p: PlayerState, memory: PlayerMemory | undefined, read: MedicalRead | undefined, at: CalendarStamp,
  contracts: readonly PlayerContract[] | undefined, weeks: number,
): boolean {
  return read?.underContract === true && barredAt(p, memory, read, at, contracts, weeks);
}
