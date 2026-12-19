/**
 * ADR-089 P19: the pins' strip. Every attributes pin object holds hashes over rating maps, so each gained
 * a key when Pocket Feel arrived and was re-recorded. Each re-recorded pin keeps its old value too
 * (`OLD_*`), and `pin` proves that taking `pocketFeel` off every player's ratings gives the old value.
 * The key is added last, so taking it off restores the old key order and the old bytes.
 */
import { expect } from "vitest";
import type { PlayerState } from "@ff/contracts";
import type { LeagueFileLike } from "../src/importer/real/leagueFile.js";
import { PERSONALITY_PINS, pinPersonalityFile, stripPersonality } from "./personalityStrip.js";

/** The players with `pocketFeel` taken off their rating maps; nothing else touched. */
export function withoutPocketFeel(players: readonly PlayerState[]): PlayerState[] {
  return players.map((p) => {
    const { pocketFeel: _f, ...values } = p.attributes.values;
    return { ...p, attributes: { ...p.attributes, values } };
  });
}

/** `x` with its players' `pocketFeel` taken off. */
export const stripFeel = <T extends { players: readonly PlayerState[] }>(x: T): T => ({ ...x, players: withoutPocketFeel(x.players) });

/**
 * A pin that moved at P19 and again at ADR-102 step 2 (`personalityStrip.ts`): `x`'s hash is today's value,
 * `PERSONALITY_PINS[label]`; with ADR-102's ratings and sheets stripped it is `now` (the value recorded at P19);
 * with `pocketFeel` stripped too it is `old` (the value before P19). With FF_RECORD_PINS set it prints the
 * hashes it saw (to re-record) and then FAILS, so a recording run can never pass: no shell or CI job that sets
 * the switch gets a green run from unchecked pins.
 */
export function pin<T extends { players: readonly PlayerState[] }>(
  hashOf: (x: T) => string, x: T, now: string, old: string, label = "",
): void {
  const beforeSheets = stripPersonality(x);
  if (process.env["FF_RECORD_PINS"]) {
    console.log(`PIN ${label} sheets=${hashOf(x)} now=${hashOf(beforeSheets)} old=${hashOf(stripFeel(beforeSheets))}`);
    expect.fail(`FF_RECORD_PINS is set: pin ${label} printed its hashes and was not checked; unset it to run the pins`);
  }
  expect(PERSONALITY_PINS[label], `PERSONALITY_PINS has no hash for ${label}`).toBeDefined();
  expect(hashOf(x)).toBe(PERSONALITY_PINS[label]);
  expect(hashOf(beforeSheets)).toBe(now);
  expect(hashOf(stripFeel(beforeSheets))).toBe(old);
}

/**
 * A stand-in league file (or any file shape holding `league.players`) with `pocketFeel` taken off every man's
 * ratings (A2). Take `standin-personality` off first (`withoutPersonalityFile`): then the key is last in each
 * map, so what is left is the file before A2, to the byte.
 */
export function withoutPocketFeelFile<F extends { league: { players: readonly PlayerState[] } }>(file: F): F {
  return { ...file, league: { ...file.league, players: withoutPocketFeel(file.league.players) } };
}

/**
 * A pin on a state of the committed stand-in league file that moved at P19 and again at ADR-102 step 2: its
 * hash today is `PERSONALITY_PINS[label]`; with `standin-personality` taken off, `now` (P19's value); with
 * Pocket Feel taken off too, `old` (the value before P19).
 */
export function pinFile<F extends LeagueFileLike>(f: F, now: string, old: string, label: string): void {
  pinPersonalityFile(f, now, label, { strip: withoutPocketFeelFile, old });
}
