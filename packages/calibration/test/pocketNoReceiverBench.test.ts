/**
 * ADR-089 STEP 7, K1: THE NEVER-FINDS-A-RECEIVER BENCH (`src/pocket/noReceiverBench.ts`; step-7 plan
 * §3.2 K1, §5.2; AM-20 `bench`; TECH:113, TECH:74). Unit tests on fixtures: no step-7 arm is played on
 * any league corpus before FL3's commit, tests included (plan §10.1 item 11), so every replay here is
 * of plays captured from a two-team fixture game, never a corpus's.
 *
 *  1. The source: `flatBaselineFixtures(set)` is game for game what `flatBaseline(set)` plays (the
 *     flat league's round-robin games and that set's seeds), unplayed.
 *  2. The capture: `captureNoReceiverPlays` plays its games on step 6's clean bench (HB0's tree) under
 *     the frozen caller and keeps the first PASS plays whose call is rebuilt, in order, each with its
 *     game's seed; refused for a count that is not a whole number of at least 1, and when its games
 *     run out first.
 *  3. The call: `noReceiverCalls` is the one-threat bench's rebuild with the extra man's alignment set
 *     in the played and the shown rush alike and the captured snap picture kept; a bad alignment is
 *     refused.
 *  4. The passer: FLAT is the state itself; POISED sets the play's quarterback's seven ratings to 90
 *     through the registry and touches nothing else.
 *  5. The tunables: H0's parts (JBH, JBPH: `pocket-1.s6`) are H0's tree but for the bench's leaves;
 *     J0's (JB0, JBP: `pocket-1.s7`, on a test's own targets) are the same with J0's outs and sight
 *     blocks; a step-7 block under `pocket-1.s6` is refused; `checkStamp` takes H0's parts under this
 *     build's flags and refuses J0's until their petitions are in (granted, it takes them).
 *  6. The replays on H0's parts, each alignment, each passer: exact (the first threat the extra man's,
 *     UNBLOCKED, at the bench's alignment, at 1.5 s, off the free-run clock, and no other man's), no
 *     read that finds a man open and no throw, deterministic, and the rows count what the replays
 *     show. Read against another alignment, another X or another man the facts are not exact, and on
 *     H0's own tree, where receivers come open, the counters count reads and throws. J0's parts are
 *     refused by the engine before any play.
 */
import { describe, expect, it } from "vitest";
import { CORPORA, flatBaseline, flatBaselineFixtures } from "../src/pocket/corpus.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import {
  BENCH_ALIGNMENTS,
  BENCH_PASSERS,
  NO_RECEIVER_CLOCK_ORIGINS,
  NO_RECEIVER_PLAYS,
  NO_RECEIVER_SECONDS,
  POISED_PASSER_ATTRS,
  POISED_PASSER_RATING,
} from "../src/pocket/noReceiverBench.js";

describe("the source and the capture (plan §3.2 K1, §5.2)", () => {
  it("states the bench's CHOSEN values: X 1.5 s, 1,500 plays a seed set, interior then edge, the flat and the poised passer, the clock's two origins", () => {
    expect(NO_RECEIVER_SECONDS).toBe(1.5);
    expect(NO_RECEIVER_PLAYS).toBe(1500);
    expect([...BENCH_ALIGNMENTS]).toEqual(["INTERIOR", "EDGE"]);
    expect([...BENCH_PASSERS]).toEqual(["FLAT", "POISED"]);
    expect([...POISED_PASSER_ATTRS]).toEqual(["accuracy", "armStrength", "touch", "mobility", "improvisation", "poise", "awareness"]);
    for (const name of POISED_PASSER_ATTRS) expect(() => registryAttr(name), name).not.toThrow();
    expect(POISED_PASSER_RATING).toBe(90);
    expect([...NO_RECEIVER_CLOCK_ORIGINS]).toEqual(["BLOWN_UP", "LOOPER_FREE"]);
  });

  it("flatBaselineFixtures is game for game what flatBaseline plays: the flat league's round-robin games and the set's seeds, unplayed", () => {
    for (const set of [1, 2] as const) {
      const { index, fixtures, seeds } = flatBaselineFixtures(set);
      expect(fixtures, `set ${String(set)}`).toHaveLength(CORPORA.flatBaseline.games);
      expect(seeds, `set ${String(set)}`).toHaveLength(fixtures.length);
      expect(index.teamIds(), `set ${String(set)}`).toHaveLength(CORPORA.flatBaseline.teams);
      expect(flatBaselineFixtures(set).seeds, `set ${String(set)}`).toEqual(seeds);
      expect(flatBaselineFixtures(set).fixtures, `set ${String(set)}`).toEqual(fixtures);
    }
    expect(flatBaselineFixtures(2).seeds[0]).not.toBe(flatBaselineFixtures(1).seeds[0]);
    expect(flatBaselineFixtures(2).fixtures).toEqual(flatBaselineFixtures(1).fixtures);
    // flatBaseline's first two games (legacy, as the corpus plays them) are its first two fixtures and seeds.
    const played: { seed: string; season: number; week: number; home: string; away: string }[] = [];
    flatBaseline(1, (_observation, _snapshot, meta) => played.push({ seed: meta.seed, season: meta.season, week: meta.week, home: meta.home, away: meta.away }), { first: 2 });
    const { fixtures, seeds } = flatBaselineFixtures(1);
    expect(played).toEqual(fixtures.slice(0, 2).map((f, i) => ({ seed: seeds[i], season: f.season, week: f.week, home: String(f.home), away: String(f.away) })));
  }, 60_000);
});
