/**
 * ADR-089 P19: the pins' strip. Every attributes pin object holds hashes over rating maps, so each gained
 * a key when Pocket Feel arrived and was re-recorded. Each re-recorded pin keeps its old value too
 * (`OLD_*`), and `pin` proves that taking `pocketFeel` off every player's ratings gives the old value.
 * The key is added last, so taking it off restores the old key order and the old bytes.
 */
import { expect } from "vitest";
import type { PlayerState } from "@ff/contracts";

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
 * A pin that moved at P19: `x`'s hash is the new value, and with `pocketFeel` stripped it is the old one.
 * With FF_RECORD_PINS set it prints the hashes it saw (to re-record) and then FAILS, so a recording run can
 * never pass: no shell or CI job that sets the switch gets a green run from unchecked pins.
 */
export function pin<T extends { players: readonly PlayerState[] }>(
  hashOf: (x: T) => string, x: T, now: string, old: string, label = "",
): void {
  if (process.env["FF_RECORD_PINS"]) {
    console.log(`PIN ${label} now=${hashOf(x)} old=${hashOf(stripFeel(x))}`);
    expect.fail(`FF_RECORD_PINS is set: pin ${label} printed its hashes and was not checked; unset it to run the pins`);
  }
  expect(hashOf(x)).toBe(now);
  expect(hashOf(stripFeel(x))).toBe(old);
}

/**
 * A stand-in league file (or any file shape holding `league.players`) with `pocketFeel` taken off every man's
 * ratings (A2). The key is last in each map, so what is left is the file before A2, to the byte.
 */
export function withoutPocketFeelFile<F extends { league: { players: readonly PlayerState[] } }>(file: F): F {
  return { ...file, league: { ...file.league, players: withoutPocketFeel(file.league.players) } };
}
