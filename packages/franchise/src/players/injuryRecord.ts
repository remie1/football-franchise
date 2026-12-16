/**
 * Each man's own injury record (ADR-087's AB9 refit; the record a GM reads, which the cap thread's S1
 * builds on): by player id and season, O and E, kept in `PlayerMemory.injuryRecord` only with
 * `PlayerStepsConfig.keepInjuryRecord` (and injuries on). Switched off by default.
 *
 * - **O** counts the injuries the injury step drew for him in a regular-season week (stamped
 *   REGULAR_SEASON) in a game or in practice (setting GAME or PRACTICE, not AWAY, which is illness and
 *   life away from football) that cost a week or more (band SHORT, LONG or MAJOR, not DAY_TO_DAY): the
 *   step's own INJURY_OCCURRED events. A stand-in's seeded injuries from before the league are not
 *   counted, only those drawn in the walk.
 * - **E** counts, for the same weeks and the same draws, what his exposure would give a typical man: each
 *   game and practice draw's rate, as the step works it out (his snaps or his practice, at his spot's risk
 *   on the path being played: his listed position's group on the group path, his chart key on the spot
 *   path), with the risk factor at 1 (durability 65, no age factor, no recent return), × the share of that
 *   draw's injuries that cost a week or more (`injuries.ts` `timeLossShare`), so that E counts what O
 *   counts. It is the rate, not the draw's chance 1 - exp(-rate), which is a little under it (about
 *   rate × (1 - rate / 2): 3 to 6% under for a full game's snaps, far less for practice). A draw the step
 *   does not make (no snap, no practice, out hurt) adds nothing.
 *
 * The season is the league year of the regular season played (the week's `season`), as `starts` keys
 * its season. A man with nothing (no O and no E) has no entry; a season he has nothing in has none
 * either. A man who retires is forgotten with the rest of his memory (`unsigned.ts` `forget`). It only
 * counts: nothing it keeps is read by any step, and it adds no draw.
 */
import type { FranchiseEvent } from "@ff/contracts";
import type { PlayerMemory } from "./types.js";

/** `PlayerMemory.injuryRecord`'s shape: player id → season (as a string) → [O, E]. */
export type InjuryRecord = Record<string, Record<string, [number, number]>>;

/**
 * `keepInjuryRecord` checked (AB9 refit): absent or false is off; true needs injuries on, since it counts
 * injuries; anything else throws.
 */
export function keepInjuryRecordRule(value: boolean | undefined, injuries: boolean): boolean {
  if (value !== undefined && typeof value !== "boolean") throw new RangeError(`keepInjuryRecord is true or false, not ${JSON.stringify(value)}`);
  if (value === true && !injuries) throw new RangeError("keepInjuryRecord counts injuries: it needs injuries on");
  return value === true;
}

/** Does this event count in O: an injury in a game or in practice that costs a week or more? */
function countsInRecord(e: FranchiseEvent): e is Extract<FranchiseEvent, { type: "INJURY_OCCURRED" }> {
  return e.type === "INJURY_OCCURRED" && (e.payload.setting === "GAME" || e.payload.setting === "PRACTICE") && e.payload.band !== "DAY_TO_DAY";
}

/**
 * One injury step's call in a regular-season week, added to the record of `season` (a new object; the
 * men it does not touch keep theirs): O from its `events`, E from its `expected` (`InjuryResult.expected`).
 * The caller makes sure the week is in the regular season.
 */
export function addToInjuryRecord(
  record: InjuryRecord | undefined, season: number, events: readonly FranchiseEvent[], expected: Readonly<Record<string, number>> | undefined,
): InjuryRecord {
  const out: InjuryRecord = { ...(record ?? {}) };
  const key = String(season);
  const add = (id: string, o: number, e: number): void => {
    const his = out[id];
    const was = his?.[key] ?? [0, 0];
    out[id] = { ...(his ?? {}), [key]: [was[0] + o, was[1] + e] };
  };
  for (const [id, e] of Object.entries(expected ?? {})) if (e > 0) add(id, 0, e);
  for (const e of events) if (countsInRecord(e)) add(String(e.payload.player), 1, 0);
  return out;
}

/**
 * His injury record over these seasons (each once), summed: O and E (`PlayerMemory.injuryRecord`), or 0
 * and 0 where nothing is kept (no record, no entry for him, no such season).
 *
 * O and E count regular-season GAME and PRACTICE time-loss injuries (band SHORT, LONG or MAJOR): O the
 * ones he had, E the ones a typical man would have had at his snaps, his practice and his spot. E is at a
 * typical man's risk factor of 1 (durability 65, no age factor, no recent return), so the league's pooled
 * O/E is about the mean risk factor (a little above 1; a little less again since E is the draw's rate, not
 * its chance). A reader should shrink O/E toward the league's pooled ratio r: (O + k × r) / (E + k), with
 * k about 4.4 expected injuries (REAL: 1/θ, nflverse 2013-24, θ .226 with each team-season's level taken
 * out), so a man with little exposure reads near r and a long record reads near his own O/E.
 */
export function injuryRecordRead(memory: PlayerMemory | undefined, id: string, seasons: readonly number[]): { o: number; e: number } {
  const his = memory?.injuryRecord?.[id];
  let o = 0, e = 0;
  if (his === undefined) return { o, e };
  for (const season of new Set(seasons)) {
    const r = his[String(season)];
    if (r !== undefined) { o += r[0]; e += r[1]; }
  }
  return { o, e };
}
