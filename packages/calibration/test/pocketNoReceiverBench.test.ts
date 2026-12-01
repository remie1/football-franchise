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
import { getAttr } from "@ff/contracts";
import { simulatePlay, type PlayCalls, type Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { buildFixtures } from "../src/harness/schedule.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { CORPORA, flatBaseline, flatBaselineFixtures } from "../src/pocket/corpus.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import {
  BENCH_ALIGNMENTS,
  BENCH_PASSERS,
  captureNoReceiverPlays,
  NO_RECEIVER_CLOCK_ORIGINS,
  NO_RECEIVER_PLAYS,
  NO_RECEIVER_SECONDS,
  noReceiverBenchTunables,
  noReceiverCalls,
  noReceiverFactsOf,
  noReceiverRows,
  POISED_PASSER_ATTRS,
  POISED_PASSER_RATING,
  replayNoReceiver,
  withPasser,
  type BenchAlignment,
  type BenchGames,
  type BenchPasser,
} from "../src/pocket/noReceiverBench.js";
import { CLEAN_BENCH_LEAVES, CLEAN_BENCH_S3_SECONDS, oneThreatCalls, type CleanBenchPlay } from "../src/pocket/oneThreatBench.js";
import {
  checkStamp,
  DESIGN_SIGHT_OPTIONS,
  EngineRulesError,
  feelBlockOf,
  POCKET_1_S6_OUTS,
  POCKET_1_S6_RULES,
  POCKET_1_S7_OUTS,
  POCKET_1_S7_RULES,
  SIGHT_PARTS,
  sightBlockOf,
  step6Bundle,
  STEP6_PETITIONS_GRANTED,
  STEP7_LEAF_PETITIONS_GRANTED,
  type StampPetitions,
  type Step7Targets,
} from "../src/pocket/rules.js";

/** A test's own targets (the `Step7Targets` seam), not a measurement: J0's sight block is built on them in this file only. */
const TEST_TARGETS: Step7Targets = Object.freeze({ look: 50, oneRoll: 45 });
/** Every petition `checkStamp` reads, granted: a test's own set. */
const GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });

/** H0's parts on the bench (JBH and JBPH). */
const H0_PARTS = (): Tunables => noReceiverBenchTunables(POCKET_1_S6_RULES, { outs: POCKET_1_S6_OUTS });
/** J0's sight block on the test's targets. */
const J0_SIGHT = sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, TEST_TARGETS);
/** J0's parts on the bench (JB0 and JBP). */
const J0_PARTS = (): Tunables => noReceiverBenchTunables(POCKET_1_S7_RULES, { outs: POCKET_1_S7_OUTS, sight: J0_SIGHT });

/** The two-team fixture the replays use (a fixture, never a league corpus): one game, one seed. */
const PAIR: BenchGames = (() => {
  const index = indexLeague(buildFlatLeague({ teams: 2 }));
  const [home, away] = index.teamIds();
  return { index, fixtures: buildFixtures(index, { kind: "SYNTHETIC_PAIR", home: home!, away: away!, games: 1, season: 2024 }), seeds: ["adr-089:s7-bench"] };
})();
let pairPlays: readonly CleanBenchPlay[] | undefined;
/** The fixture game's first 12 bench plays, captured once. */
const plays = (): readonly CleanBenchPlay[] => (pairPlays ??= captureNoReceiverPlays(1, 12, PAIR));

/** The error a thunk throws (fails the test if it throws none). */
function thrown(run: () => unknown): Error {
  try {
    run();
  } catch (e) {
    return e as Error;
  }
  throw new Error("expected a throw");
}

/** A tree's dials as data, its stamp and the bench's own leaves left out. */
function withoutBenchLeaves(t: Tunables): unknown {
  const c = JSON.parse(JSON.stringify(t)) as {
    engineRules?: unknown;
    passRush: Record<string, unknown>;
    stunt: Record<string, unknown>;
    route: Record<string, unknown>;
    scramble: Record<string, unknown>;
    blitzPickup: Record<string, unknown> & { freeRunnerPath: Record<string, unknown>; freeRun: Record<string, unknown>; lateBlock: Record<string, unknown> };
  };
  delete c.engineRules;
  delete c.passRush["blockerStructuralAdvantage"];
  delete c.stunt["looperArrivalSeconds"];
  delete c.route["maxOpenness"];
  delete c.scramble["maxOpenness"];
  delete c.blitzPickup["freeRunnerArrivalSeconds"];
  delete c.blitzPickup.freeRunnerPath["maxArrivalSeconds"];
  delete c.blitzPickup.freeRunnerPath["offsetSecondsByAlignmentAndDepth"];
  delete c.blitzPickup.freeRun["getOffSeconds"];
  delete c.blitzPickup.freeRun["movingGetOffSeconds"];
  delete c.blitzPickup.freeRun["origins"];
  delete c.blitzPickup.lateBlock["engageSeconds"];
  return c;
}

/** A tree's dials as data, its stamp and its outs and sight blocks left out. */
function withoutBlocks(t: Tunables): unknown {
  const { engineRules: _stamp, ...dials } = t;
  const { outs: _outs, sight: _sight, ...pocket } = dials.pocket;
  return { ...dials, pocket };
}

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

  it("captureNoReceiverPlays keeps the first PASS plays whose call is rebuilt, in order, each with its game's seed: the flat league's first game by default, a test's own fixture games when given", () => {
    const flat = captureNoReceiverPlays(1, 8);
    expect(flat).toHaveLength(8);
    for (const p of flat) {
      expect(p.seed).toBe(flatBaselineFixtures(1).seeds[0]);
      expect(p.play.calls.offense.kind).not.toBe("RUN");
      expect(noReceiverCalls(p.play.calls as PlayCalls, "INTERIOR")).toBeDefined();
    }
    const ordinals = flat.map((p) => p.play.ordinal);
    expect(ordinals).toEqual([...ordinals].sort((a, b) => a - b));
    expect(new Set(ordinals).size).toBe(ordinals.length);
    // The fixture game: the same rule, and asking for fewer keeps the first of them.
    const pair = plays();
    expect(pair).toHaveLength(12);
    for (const p of pair) expect(p.seed).toBe("adr-089:s7-bench");
    const key = (p: CleanBenchPlay): string => `${String(p.play.state.gameId)}:${String(p.play.playNumber)}:${p.seed}`;
    expect(captureNoReceiverPlays(1, 5, PAIR).map(key)).toEqual(pair.slice(0, 5).map(key));
    expect(stableDigest(captureNoReceiverPlays(1, 12, PAIR).map((p) => p.play))).toBe(stableDigest(pair.map((p) => p.play)));
  }, 60_000);

  it("refuses a count that is not a whole number of at least 1, and a capture whose games run out first", () => {
    for (const bad of [0, -1, 1.5, Number.NaN]) {
      expect(() => captureNoReceiverPlays(1, bad, PAIR), String(bad)).toThrow(RangeError);
      expect(() => captureNoReceiverPlays(1, bad, PAIR), String(bad)).toThrow(`captureNoReceiverPlays: plays must be a whole number, at least 1 (got ${String(bad)})`);
    }
    expect(() => captureNoReceiverPlays(1, 10_000, PAIR)).toThrow(/^captureNoReceiverPlays: 1 game gives \d+ plays, not 10000 \(seed set 1\)$/);
  }, 60_000);
});

describe("the call and the passer (plan §5.2; AM-20 bench)", () => {
  it("noReceiverCalls is the one-threat rebuild with the extra man at the bench's alignment in the played and the shown rush, the snap picture kept", () => {
    for (const p of plays()) {
      const calls = p.play.calls as PlayCalls;
      const one = oneThreatCalls(calls)!;
      expect(calls.snap, "a pocket-1 tree draws the snap picture").toBeDefined();
      for (const alignment of BENCH_ALIGNMENTS) {
        const r = noReceiverCalls(calls, alignment)!;
        expect(r).toBeDefined();
        expect([r.extra, r.rushCount, r.protectionCount, r.alignment]).toEqual([one.extra, one.rushCount, one.protectionCount, alignment]);
        expect(r.calls.offense).toEqual(one.calls.offense);
        expect(r.calls.defense.rush).toEqual(one.calls.defense.rush.map((x) => (String(x.rusher) === one.extra ? { ...x, alignment } : x)));
        expect(r.calls.defense.shownRush).toBe(r.calls.defense.rush);
        const { rush: _rush, shownRush: _shown, ...rest } = r.calls.defense;
        const { rush: _rush1, shownRush: _shown1, ...rest1 } = one.calls.defense;
        expect(rest).toEqual(rest1);
        expect(r.calls.snap).toEqual(calls.snap);
      }
    }
    const calls = plays()[0]!.play.calls as PlayCalls;
    expect(noReceiverCalls({ ...calls, defense: { ...calls.defense, rush: [] } }, "EDGE")).toBeUndefined();
    expect(() => noReceiverCalls(calls, "MIDDLE" as BenchAlignment)).toThrow(RangeError);
    expect(() => noReceiverCalls(calls, "MIDDLE" as BenchAlignment)).toThrow("noReceiverCalls: no alignment MIDDLE (INTERIOR, EDGE)");
  });

  it("withPasser: FLAT is the state itself; POISED sets the quarterback's seven ratings to 90 through the registry and touches nothing else", () => {
    const state = plays()[0]!.play.state;
    expect(withPasser(state, "FLAT")).toBe(state);
    const qb = String(state.quarterback);
    const before = state.players[qb]!.attributes.values;
    const frozenBefore = JSON.stringify(before);
    const poised = withPasser(state, "POISED");
    const after = poised.players[qb]!.attributes.values;
    for (const name of POISED_PASSER_ATTRS) expect(getAttr(after, registryAttr(name)), name).toBe(POISED_PASSER_RATING);
    expect(after).toEqual({ ...before, ...Object.fromEntries(POISED_PASSER_ATTRS.map((name) => [String(registryAttr(name)), POISED_PASSER_RATING])) });
    // The flat league's 60 everywhere else: the seven moved from 60.
    for (const name of POISED_PASSER_ATTRS) expect(getAttr(before, registryAttr(name)), name).toBe(60);
    for (const id of Object.keys(state.players)) if (id !== qb) expect(poised.players[id], id).toBe(state.players[id]);
    expect(poised.players[qb]!.attributes.traits).toBe(state.players[qb]!.attributes.traits);
    expect({ ...poised, players: state.players }).toEqual(state);
    // Pure: the given state is untouched.
    expect(state.players[qb]!.attributes.values).toBe(before);
    expect(JSON.stringify(before)).toBe(frozenBefore);
    expect(() => withPasser(state, "STAR" as BenchPasser)).toThrow("withPasser: no passer STAR (FLAT, POISED)");
  });
});

describe("the tunables (plan §5.2): H0's parts and J0's on the bench", () => {
  it("H0's parts are H0's tree but for the bench's leaves: the one free runner at 1.5 s, both openness caps 0, the clocks past the play, the origins narrowed", () => {
    const t = H0_PARTS();
    expect(t.engineRules?.name).toBe(POCKET_1_S6_RULES);
    expect(withoutBenchLeaves(t)).toEqual(withoutBenchLeaves(step6Bundle()));
    expect(t.passRush.blockerStructuralAdvantage).toBe(CLEAN_BENCH_LEAVES[0].proposedValue);
    expect(t.blitzPickup.freeRunnerPath.maxArrivalSeconds).toBe(CLEAN_BENCH_LEAVES[2].proposedValue);
    expect(t.stunt.looperArrivalSeconds).toBe(CLEAN_BENCH_LEAVES[3].proposedValue);
    expect(t.blitzPickup.freeRunnerArrivalSeconds).toBe(NO_RECEIVER_SECONDS);
    const offsets = t.blitzPickup.freeRunnerPath.offsetSecondsByAlignmentAndDepth as Readonly<Record<string, Readonly<Record<string, number>>>>;
    for (const byDepth of Object.values(offsets)) for (const v of Object.values(byDepth)) expect(v).toBe(0);
    expect([t.route.maxOpenness, t.scramble.maxOpenness]).toEqual([0, 0]);
    expect(t.blitzPickup.freeRun).toMatchObject({ getOffSeconds: CLEAN_BENCH_S3_SECONDS, movingGetOffSeconds: CLEAN_BENCH_S3_SECONDS, origins: [...NO_RECEIVER_CLOCK_ORIGINS] });
    expect(t.blitzPickup.lateBlock?.engageSeconds).toBe(CLEAN_BENCH_S3_SECONDS);
    // H0's clock (reading B) times all three origins (none named); the bench's leaves the man nobody touched at the table's X.
    expect([step6Bundle().blitzPickup.freeRun?.reading, step6Bundle().blitzPickup.freeRun?.origins, t.blitzPickup.freeRun?.reading]).toEqual(["B", undefined, "B"]);
    expect(t.pocket.outs).toEqual(POCKET_1_S6_OUTS);
    expect(["sight" in t.pocket, "feel" in t.pocket]).toEqual([false, false]);
    expect(Object.isFrozen(t)).toBe(true);
    expect(H0_PARTS()).toEqual(t);
    // This build's flags take it: its outs block's petitions are in contracts since the step-6 lift.
    expect(checkStamp(t, POCKET_1_S6_RULES, "JBH")).toBe(t);
  });

  it("J0's parts are the same tree with J0's outs and sight blocks, stamped pocket-1.s7, and wait on their petitions at checkStamp", () => {
    const t = J0_PARTS();
    expect(t.engineRules?.name).toBe(POCKET_1_S7_RULES);
    expect(withoutBlocks(t)).toEqual(withoutBlocks(H0_PARTS()));
    expect(t.pocket.outs).toEqual(POCKET_1_S7_OUTS);
    expect(t.pocket.sight).toEqual(J0_SIGHT);
    expect("feel" in t.pocket).toBe(false);
    expect(t.engineRules?.overlayDigest).not.toBe(H0_PARTS().engineRules?.overlayDigest);
    // P21 first (the blocked catcher unseen), then the registration's, the slide's and the sidestep's.
    expect(() => checkStamp(t, POCKET_1_S7_RULES, "JB0")).toThrow(EngineRulesError);
    expect(() => checkStamp(t, POCKET_1_S7_RULES, "JB0")).toThrow(/^JB0: pocket\.outs\.caughtSeen UNSEEN_IF_UNREGISTERED is refused before any game until petition P21 is in contracts: /);
    expect(checkStamp(t, POCKET_1_S7_RULES, "JB0", GRANTED)).toBe(t);
    for (const p of ["P21", "P13", "P14", "P15"] as const) {
      expect(() => checkStamp(t, POCKET_1_S7_RULES, "JB0", { ...GRANTED, [p]: false }), p).toThrow(new RegExp(`until petition ${p} is in contracts`));
    }
    for (const p of ["P22", "P23", "P24"] as const) expect(checkStamp(t, POCKET_1_S7_RULES, "JB0", { ...GRANTED, [p]: false }), p).toBe(t);
  });

  it("refuses a sight or feel block under pocket-1.s6", () => {
    const words = "noReceiverBenchTunables: pocket-1.s6 carries no sight or feel block; a tree with either is pocket-1.s7's";
    for (const blocks of [{ outs: POCKET_1_S6_OUTS, sight: sightBlockOf(["signs"]) }, { outs: POCKET_1_S6_OUTS, feel: feelBlockOf([]) }]) {
      const e = thrown(() => noReceiverBenchTunables(POCKET_1_S6_RULES, blocks));
      expect(e).toBeInstanceOf(EngineRulesError);
      expect(e.message).toBe(words);
    }
  });
});

describe("the replays (plan §5.2), on a two-team fixture game's plays", () => {
  it("H0's parts, each alignment and each passer: exact, no read finds a man open, no throw, his time left at the snap X; deterministic", () => {
    const t = H0_PARTS();
    const digests = new Map<string, string>();
    for (const passer of BENCH_PASSERS) {
      for (const alignment of BENCH_ALIGNMENTS) {
        for (const p of plays()) {
          const r = replayNoReceiver(p, alignment, passer, t)!;
          const where = `${passer} ${alignment} play ${String(p.play.playNumber)}`;
          expect(r, where).toBeDefined();
          const f = r.facts;
          expect(f.dropback, where).toBe(true);
          expect(f.exact, where).toBe(true);
          expect(f.threats[0], where).toEqual({ rusher: r.call.extra, alignment, origin: "UNBLOCKED", etaTick: NO_RECEIVER_SECONDS, onTheClock: false });
          for (const th of f.threats) expect(th, where).toMatchObject({ rusher: r.call.extra, alignment, origin: "UNBLOCKED", onTheClock: false });
          expect([f.leftAtSnap, f.readsFound, f.thrown], where).toEqual([NO_RECEIVER_SECONDS, 0, 0]);
          const again = replayNoReceiver(p, alignment, passer, t)!;
          expect(stableDigest(again.events), where).toBe(stableDigest(r.events));
          expect(again.facts, where).toEqual(f);
          digests.set(`${passer} ${alignment} ${String(p.play.playNumber)}`, stableDigest(r.events));
        }
      }
    }
    // The alignment and the passer each reach the play: some stream moves with each.
    const moved = (a: (n: number) => string, b: (n: number) => string): boolean => plays().some((p) => digests.get(a(p.play.playNumber)) !== digests.get(b(p.play.playNumber)));
    expect(moved((n) => `FLAT INTERIOR ${String(n)}`, (n) => `FLAT EDGE ${String(n)}`)).toBe(true);
    expect(moved((n) => `FLAT INTERIOR ${String(n)}`, (n) => `POISED INTERIOR ${String(n)}`)).toBe(true);
  });

  it("the rows count what the replays show, interior first, every play a dropback and exact", () => {
    const t = H0_PARTS();
    for (const passer of BENCH_PASSERS) {
      const rows = noReceiverRows(plays(), passer, t);
      expect(rows.map((r) => [r.alignment, r.passer])).toEqual([["INTERIOR", passer], ["EDGE", passer]]);
      for (const row of rows) {
        const facts = plays().map((p) => replayNoReceiver(p, row.alignment, passer, t)!.facts);
        const pct = (k: number): number => Number(((100 * k) / facts.length).toFixed(2));
        const count = (f: (x: (typeof facts)[number]) => boolean): number => facts.filter(f).length;
        expect([row.plays, row.skipped, row.notExact, row.readsFound, row.thrown, row.leftAtSnapMean]).toEqual([plays().length, 0, 0, 0, 0, NO_RECEIVER_SECONDS]);
        expect(row.sacksPct).toBe(pct(count((x) => x.sacked)));
        expect(row.hitsPct).toBe(pct(count((x) => x.hit)));
        expect(row.throwawaysPct).toBe(pct(count((x) => x.throwaway)));
        expect(row.scramblesPct).toBe(pct(count((x) => x.scramble)));
        expect(row.pressuredPct).toBe(pct(count((x) => x.pressured)));
        const mix: Record<string, number> = {};
        for (const f of facts) for (const c of f.decisions) mix[c] = (mix[c] ?? 0) + 1;
        expect(row.decisionMix).toEqual(mix);
        expect(Object.values(row.lastDecisionMix).reduce((a, b) => a + b, 0)).toBe(facts.length);
      }
    }
  });

  it("the facts are not exact against another alignment, another X or another man; on H0's own tree, where receivers come open, the counters count", () => {
    const p = plays()[0]!;
    const r = replayNoReceiver(p, "INTERIOR", "FLAT", H0_PARTS())!;
    expect(noReceiverFactsOf(r.events, r.call.extra, "INTERIOR").exact).toBe(true);
    expect(noReceiverFactsOf(r.events, r.call.extra, "EDGE").exact).toBe(false);
    expect(noReceiverFactsOf(r.events, r.call.extra, "INTERIOR", 2.5).exact).toBe(false);
    expect(noReceiverFactsOf(r.events, "nobody", "INTERIOR").exact).toBe(false);
    expect(noReceiverFactsOf([], r.call.extra, "INTERIOR")).toEqual({
      threats: [], exact: false, leftAtSnap: undefined, readsFound: 0, thrown: 0, hit: false, dropback: false, sacked: false, throwaway: false, scramble: false, pressured: false, decisions: [],
    });
    let reads = 0;
    let throws = 0;
    for (const q of plays()) {
      const call = noReceiverCalls(q.play.calls as PlayCalls, "INTERIOR")!;
      const f = noReceiverFactsOf(simulatePlay(q.play.state, call.calls, q.seed, step6Bundle()).events, call.extra, "INTERIOR");
      reads += f.readsFound;
      throws += f.thrown;
    }
    expect(reads).toBeGreaterThan(0);
    expect(throws).toBeGreaterThan(0);
  });

  it("J0's parts are refused by the engine before any play, in its words (no step-7 arm is played before its gate opens)", () => {
    const p = plays()[0]!;
    const call = noReceiverCalls(p.play.calls as PlayCalls, "INTERIOR")!;
    const words =
      "@ff/engine: pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused until petition P21 is in contracts: " +
      "QB_HIT.seen is true on every contact before ADR-089 step 7 until its doc allows a catch from a block to be unseen";
    for (const run of [() => simulatePlay(p.play.state, call.calls, p.seed, J0_PARTS()), () => replayNoReceiver(p, "EDGE", "POISED", J0_PARTS())]) {
      const e = thrown(run);
      expect(e.name).toBe("PocketRulesError");
      expect(e.message).toBe(words);
    }
  });
});
