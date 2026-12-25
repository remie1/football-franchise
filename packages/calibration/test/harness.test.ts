/** The batch harness: seeds, schedules, determinism, and worker-count invariance. */
import { describe, expect, it } from "vitest";
import { DEFAULT_TUNABLES, applyTunablePatch } from "@ff/engine";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import {
  blankCallerDiagnostics,
  inProcessExecutor,
  mergeCallerDiagnostics,
  runBatch,
  shardedExecutor,
} from "../src/harness/batch.js";
import { runOneGame } from "../src/harness/runGame.js";
import type { FrozenCallerDiagnostics } from "../src/caller/frozen.js";
import { stableDigest } from "../src/harness/digest.js";
import { buildFixture, buildFixtures, ScheduleError } from "../src/harness/schedule.js";
import { assertSeedDigest, digestSeeds, generateSeeds, SeedMismatchError, seedListOf } from "../src/harness/seeds.js";
import { WorkerPoolUnavailableError, workerPoolExecutor } from "../src/harness/workerPool.js";
import { EngineRulesError, rulesTunables } from "../src/pocket/rules.js";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import type { PlayerWeekAvailability } from "../src/ingest/availability.js";
import type { ScheduleRow } from "../src/ingest/sources/schedules.js";

const league = buildFlatLeague({ teams: 4 });
const index = indexLeague(league);
const teams = index.teamIds();

describe("seeds", () => {
  it("generates a reproducible list from one batch seed", () => {
    const a = generateSeeds("batch-1", 20);
    const b = generateSeeds("batch-1", 20);
    expect(a.seeds).toEqual(b.seeds);
    expect(a.digest).toBe(b.digest);
    expect(generateSeeds("batch-2", 20).digest).not.toBe(a.digest);
  });

  it("produces distinct seeds — a batch that reuses one is not reproducible per game", () => {
    const list = generateSeeds("batch-3", 300);
    expect(new Set(list.seeds).size).toBe(300);
  });

  it("digests the list so a report can quote one line instead of three hundred", () => {
    const list = seedListOf(["a", "b", "c"]);
    expect(list.digest).toContain("#3");
    expect(digestSeeds(["a", "b", "c"])).toBe(list.digest);
    expect(() => assertSeedDigest(["a", "b"], list.digest)).toThrow(SeedMismatchError);
  });

  it("refuses an empty batch seed — it is quoted in the report", () => {
    expect(() => generateSeeds("  ", 4)).toThrow();
    expect(() => generateSeeds("x", 0)).toThrow(RangeError);
  });
});

describe("schedules", () => {
  it("builds a round-robin where every team plays every other once per round", () => {
    const fixtures = buildFixtures(index, { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 1, season: 2024 });
    expect(fixtures).toHaveLength(6); // 4 teams choose 2
    const pairs = new Set(fixtures.map((f) => [String(f.home), String(f.away)].sort().join("|")));
    expect(pairs.size).toBe(6);
  });

  it("alternates home and away across rounds so home advantage does not accrue", () => {
    const fixtures = buildFixtures(index, { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 2, season: 2024 });
    const homeCounts = new Map<string, number>();
    for (const f of fixtures) homeCounts.set(String(f.home), (homeCounts.get(String(f.home)) ?? 0) + 1);
    const counts = [...homeCounts.values()];
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(2);
  });

  it("gives repeated pair fixtures distinct replay indices, so their dice differ", () => {
    const fixtures = buildFixtures(index, {
      kind: "SYNTHETIC_PAIR", home: teams[0]!, away: teams[1]!, games: 5, season: 2024,
    });
    expect(fixtures.map((f) => f.replay)).toEqual([0, 1, 2, 3, 4]);
  });

  it("runs a real replay at full strength when no availability is supplied, and says so", () => {
    const schedule: ScheduleRow[] = [
      {
        gameId: "2023_01_B_A", season: 2023, gameType: "REG", week: 1, gameday: null, weekday: null,
        gametime: null, awayTeam: "BBB", homeTeam: "AAA", awayScore: 17, homeScore: 24,
        location: null, result: 7, total: 41, overtime: false, awayRest: 7, homeRest: 7,
        awayMoneyline: null, homeMoneyline: null, spreadLine: 3, totalLine: 44, divGame: false,
        roof: null, surface: null, temp: null, wind: null, awayQbId: null, homeQbId: null,
        awayCoach: null, homeCoach: null, referee: null, stadiumId: null, oldGameId: null,
        pfrGameId: null,
      } as ScheduleRow,
    ];
    const fixtures = buildFixtures(index, {
      kind: "REAL_REPLAY", season: 2023, schedule,
      teamMap: { AAA: teams[0]!, BBB: teams[1]! },
    });
    expect(fixtures).toHaveLength(1);
    expect(fixtures[0]?.homeRoster.source).toBe("FULL_STRENGTH");
  });

  it("refuses to silently skip a fixture whose team it cannot map", () => {
    const schedule = [{ season: 2023, gameType: "REG", week: 1, homeTeam: "ZZZ", awayTeam: "AAA", gameId: "x" }] as ScheduleRow[];
    expect(() =>
      buildFixtures(index, { kind: "REAL_REPLAY", season: 2023, schedule, teamMap: { AAA: teams[0]! } }),
    ).toThrow(ScheduleError);
  });

  it("refuses an availability-matched replay against a league with no real names to join on", () => {
    // §10.2 chose accuracy over convenience. A synthetic league matched to nobody would run
    // full-strength while claiming to be availability-matched, and nothing in the output shows it.
    const schedule = [
      { season: 2023, gameType: "REG", week: 1, homeTeam: "AAA", awayTeam: "BBB", gameId: "x" },
    ] as ScheduleRow[];
    const availability: PlayerWeekAvailability[] = [
      {
        season: 2023, week: 1, gameType: "REG", team: "AAA", gsisId: "00-1", pfrId: null,
        playerName: "Somebody Real", position: "QB", status: "ACT", statusDescriptionAbbr: null,
        availability: "AVAILABLE", unavailabilityReason: null, statusConfidence: "NONE",
        unmappedStatusCode: false, injury: null, snaps: null, activeForGame: true, played: true,
        snapJoin: "NONE", depthTeam: 1,
      },
    ];
    expect(() =>
      buildFixtures(index, {
        kind: "REAL_REPLAY", season: 2023, schedule, availability,
        teamMap: { AAA: teams[0]!, BBB: teams[1]! },
      }),
    ).toThrow(/not a thing that exists/);
  });
});

describe("runBatch", () => {
  const playCalling = { tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN };
  const schedule = { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 1, season: 2024 } as const;

  it("runs a batch and records everything a report needs to reproduce it", async () => {
    const result = await runBatch({ league, schedule, seeds: { batchSeed: "b1" }, playCalling });
    expect(result.provenance.games).toBe(6);
    expect(result.provenance.leagueProvenance).toBe("FLAT_SYNTHETIC");
    expect(result.provenance.tunablesVersion).toBe("DEFAULT_TUNABLES");
    // ADR-024/ADR-025: the identity string carries the caller BEHAVIOUR version as well as the
    // tendency table's, because a caller that anticipates the front is a different denominator
    // while its table is byte-identical. `report/identity.ts` always claimed this field meant
    // "which caller"; before ADR-024 it only ever meant "which table". ADR-069 made v3 the
    // default: the same calls as v2, some of them wearing a mask. ADR-071 step 2 made it v4: the
    // same calls as v3, disguised on the same snaps, wearing the corner looks too. ADR-073 step 3.5
    // made it v7: v4 stating the line's slide check (v5), drawing the defence's call in parts with
    // the creeper (v6), and wearing the front looks, so the same seed plays another game.
    expect(result.provenance.callerVersion).toBe(`v7/${FROZEN_TENDENCIES.version}`);
    expect(result.provenance.seedDigest).toBe(digestSeeds(result.seeds.seeds.slice(0, 6)));
    expect(result.provenance.availabilityMatched).toBe(false);
    expect(result.accumulator.games).toBe(6);
  }, 120_000);

  /**
   * THE ADR-025 GUARD, EXERCISED AT ITS SOURCE.
   *
   * `decideTrend` refuses a predecessor whose `callerVersion` differs, and it can only do that if
   * the two callers actually produce different strings. A v1 batch and a v2 batch differing in
   * every pressure number while sharing an identity is the exact silent-staleness failure
   * `report/identity.ts` was written for.
   */
  it("records a DIFFERENT caller identity for v1 and v2, so the trend layer can refuse", async () => {
    const seeds = generateSeeds("caller-version", 6);
    const v1 = await runBatch({
      league, schedule, seeds,
      playCalling: { ...playCalling, callerVersion: "v1" },
    });
    const v2 = await runBatch({
      league, schedule, seeds,
      playCalling: { ...playCalling, callerVersion: "v2" },
    });
    expect(v1.provenance.callerVersion).toBe(`v1/${FROZEN_TENDENCIES.version}`);
    expect(v2.provenance.callerVersion).toBe(`v2/${FROZEN_TENDENCIES.version}`);
    expect(v1.provenance.callerVersion).not.toBe(v2.provenance.callerVersion);
    // And the batches really do differ, so the refusal is protecting something.
    expect(JSON.stringify(v1.accumulator.play)).not.toBe(JSON.stringify(v2.accumulator.play));
    // v1 draws nothing; v2 grades every call it makes.
    expect(v1.caller.draw.draws).toBe(0);
    expect(v2.caller.draw.draws).toBe(v2.caller.offensiveCalls);
  }, 240_000);

  it("is reproducible from its seed list", async () => {
    const seeds = generateSeeds("repro", 6);
    const a = await runBatch({ league, schedule, seeds, playCalling });
    const b = await runBatch({ league, schedule, seeds, playCalling });
    expect(JSON.stringify(a.accumulator)).toBe(JSON.stringify(b.accumulator));
  }, 120_000);

  it("produces identical numbers on one shard and on five", async () => {
    // The property the worker pool depends on, tested without threads.
    const seeds = generateSeeds("shards", 6);
    const one = await runBatch({ league, schedule, seeds, playCalling, executor: inProcessExecutor() });
    const five = await runBatch({ league, schedule, seeds, playCalling, executor: shardedExecutor(5) });
    expect(JSON.stringify(five.accumulator)).toBe(JSON.stringify(one.accumulator));
    expect(five.provenance.workers).toBe(5);
    expect(five.provenance.executorName).toBe("sharded-5");
  }, 120_000);

  /**
   * ADR-073 step 3.5: v7's front-look counters (`FrozenCallerDiagnostics.frontLooks`) merge by sum,
   * and with a sorted key order. The worker pool merges results in the order they ARRIVE, so a
   * merge that kept insertion order would let the worker count change the output, not merely
   * leave the numbers alone (`caller/anticipate.ts`'s fold makes the same rule).
   */
  it("merges the front-look counters by sum, in a sorted key order, whichever side comes first", () => {
    const withFronts = (drawn: Record<string, number>, formationDropped: number): FrozenCallerDiagnostics => ({
      ...blankCallerDiagnostics(),
      frontLooks: { drawn, formationDropped },
    });
    const a = withFronts({ STEM: 3, MUG: 1 }, 2);
    const b = withFronts({ MUG: 2 }, 1);
    const ab = mergeCallerDiagnostics(a, b);
    const ba = mergeCallerDiagnostics(b, a);
    expect(ab.frontLooks).toEqual({ drawn: { MUG: 3, STEM: 3 }, formationDropped: 3 });
    expect(Object.keys(ab.frontLooks.drawn)).toEqual(["MUG", "STEM"]);
    expect(JSON.stringify(ba.frontLooks)).toBe(JSON.stringify(ab.frontLooks));
    // A look only one side drew is carried; the blank is the identity; the inputs are untouched.
    expect(mergeCallerDiagnostics(withFronts({ STEM: 4 }, 0), b).frontLooks).toEqual({ drawn: { MUG: 2, STEM: 4 }, formationDropped: 1 });
    expect(mergeCallerDiagnostics(blankCallerDiagnostics(), a).frontLooks).toEqual(a.frontLooks);
    expect(a.frontLooks).toEqual({ drawn: { STEM: 3, MUG: 1 }, formationDropped: 2 });
    expect(Object.keys(a.frontLooks.drawn)).toEqual(["STEM", "MUG"]);
    expect(b.frontLooks).toEqual({ drawn: { MUG: 2 }, formationDropped: 1 });
  });

  it("sums a v7 batch's front-look counters over its games, the same on one shard and on five", async () => {
    const seeds = generateSeeds("front-looks", 6);
    const v7 = { ...playCalling, callerVersion: "v7" } as const;
    const one = await runBatch({ league, schedule, seeds, playCalling: v7, executor: inProcessExecutor() });
    const five = await runBatch({ league, schedule, seeds, playCalling: v7, executor: shardedExecutor(5) });
    // The same games played one at a time, as the batch plays them: their counters, summed.
    const drawn: Record<string, number> = {};
    let formationDropped = 0;
    buildFixtures(index, schedule).forEach((fixture, i) => {
      const game = runOneGame({
        built: buildFixture(index, fixture),
        seed: seeds.seeds[i]!,
        tendencies: FROZEN_TENDENCIES,
        fourthDown: FROZEN_FOURTH_DOWN,
        callerVersion: "v7",
      });
      for (const [look, n] of Object.entries(game.caller.frontLooks.drawn)) drawn[look] = (drawn[look] ?? 0) + n;
      formationDropped += game.caller.frontLooks.formationDropped;
    });
    expect(one.provenance.games).toBe(6);
    expect(one.caller.frontLooks).toEqual({ drawn, formationDropped });
    expect(drawn["MUG"] ?? 0, "the batch drew no Mug, so the sum compared nothing").toBeGreaterThan(0);
    expect(drawn["STEM"] ?? 0, "the batch drew no Stem, so the sum compared nothing").toBeGreaterThan(0);
    expect(five.caller).toEqual(one.caller);
    expect(JSON.stringify(five.caller.frontLooks)).toBe(JSON.stringify(one.caller.frontLooks));
  }, 120_000);

  it("refuses to run on the unfitted placeholder caller", async () => {
    await expect(
      runBatch({
        league,
        schedule,
        seeds: { batchSeed: "x" },
        playCalling: {
          tendencies: { ...FROZEN_TENDENCIES, contentHash: "nope" },
          fourthDown: FROZEN_FOURTH_DOWN,
        },
      }),
    ).rejects.toThrow(/frozen caller that is not frozen/);
  });

  it("refuses patched tunables with no version name — §6's audit trail", async () => {
    const patched = applyTunablePatch(DEFAULT_TUNABLES, {
      tunableId: "passRush.blockerStructuralAdvantage",
      currentValue: DEFAULT_TUNABLES.passRush.blockerStructuralAdvantage,
      proposedValue: 25,
      evidence: "test",
      expectedEffect: "fewer sacks",
    });
    await expect(
      runBatch({ league, schedule, seeds: { batchSeed: "x" }, playCalling, tunables: patched }),
    ).rejects.toThrow(/tuning amnesia/);
  });

  it("measures a stated tunables version, and the patch actually reaches the simulation", async () => {
    const seeds = generateSeeds("tunables", 6);
    const patched = applyTunablePatch(DEFAULT_TUNABLES, {
      tunableId: "passRush.blockerStructuralAdvantage",
      currentValue: DEFAULT_TUNABLES.passRush.blockerStructuralAdvantage,
      proposedValue: 40,
      evidence: "test",
      expectedEffect: "fewer sacks",
    });
    const base = await runBatch({ league, schedule, seeds, playCalling });
    const withPatch = await runBatch({
      league, schedule, seeds, playCalling,
      tunables: patched,
      tunablesVersion: "test-bsa-40",
    });
    expect(withPatch.provenance.tunablesVersion).toBe("test-bsa-40");
    // The MEASURED half of §6's audit trail. The version above is a label a caller asserts; the
    // digest is taken from the tunables the batch actually ran, so it cannot be misreported and
    // it catches the case a label cannot — `DEFAULT_TUNABLES` changing underneath two reports
    // that both call themselves `DEFAULT_TUNABLES`. Baseline identity compares both.
    expect(base.provenance.tunablesDigest).toBe(stableDigest(DEFAULT_TUNABLES));
    expect(withPatch.provenance.tunablesDigest).not.toBe(base.provenance.tunablesDigest);
    // A blocker advantage of 40 against the default 15 must move the sack rate. If it did not,
    // the tunables argument is not reaching the simulation and every sensitivity run is a lie.
    expect(withPatch.accumulator.play.sacks).not.toBe(base.accumulator.play.sacks);
    expect(withPatch.accumulator.play.sacks).toBeLessThan(base.accumulator.play.sacks);
  }, 240_000);

  it("refuses fewer seeds than fixtures", async () => {
    await expect(
      runBatch({ league, schedule, seeds: seedListOf(["only-one"]), playCalling }),
    ).rejects.toThrow(/one seed per game/);
  });
});

describe("the worker pool", () => {
  /**
   * The pool is written, compiles, and cannot run yet — `@ff/engine` and `@ff/playbook` declare
   * `main: src/index.ts`, so a compiled worker resolves them to TypeScript node cannot execute.
   * That is a packaging change in two packages this dispatch may not write to.
   *
   * Both halves are asserted, because both are ways the same mistake could be hidden: an
   * unbuilt package must say how to build, and a built package that still cannot load a
   * workspace dependency must say WHY rather than surfacing a bare module-resolution error.
   */
  it("says how to build, or why building was not enough — never falls back silently", async () => {
    const { existsSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const workerPath = resolve(import.meta.dirname, "..", "dist", "harness", "worker.js");
    const { workerPoolExecutor, WorkspaceNotBuiltError } = await import("../src/harness/workerPool.js");

    if (!existsSync(workerPath)) {
      expect(() =>
        workerPoolExecutor(2, { league, tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN }),
      ).toThrow(WorkerPoolUnavailableError);
      return;
    }

    const executor = workerPoolExecutor(2, {
      league,
      tendencies: FROZEN_TENDENCIES,
      fourthDown: FROZEN_FOURTH_DOWN,
    });
    expect(executor.workers).toBe(2);
    await expect(
      runBatch({
        league,
        schedule: { kind: "SYNTHETIC_ROUND_ROBIN", rounds: 1, season: 2024 },
        seeds: generateSeeds("pool", 6),
        playCalling: { tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN },
        executor,
      }),
    ).rejects.toThrow(WorkspaceNotBuiltError);
  }, 120_000);

  /**
   * ADR-089 review NPC-2 and CT-5: the worker folds with `DEFAULT_TUNABLES`' tables (worker.ts) and
   * plays the tunables it was bootstrapped with, apart from the ones `runBatch` checks and records.
   * So a pocket-1 bootstrap (a stamp, or any pocket-1 block) is refused at the pool, before the
   * compiled-worker check, and a pocket-1 batch runs in process (K14). A legacy bootstrap is not.
   */
  it("refuses a pocket-1 bootstrap before it looks for the compiled worker", () => {
    const base = { league, tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN };
    const card = { pushMinMargin: 1, pushMaxMargin: 14 };
    const pocket: readonly [string, unknown][] = [
      ["the stamped s5b bundle", rulesTunables("pocket-1.s5b")],
      ["a stamp alone", { ...DEFAULT_TUNABLES, engineRules: { name: "pocket-1.s5b", overlayDigest: "fnv1a:00000000" } }],
      ["an approach card alone", { ...DEFAULT_TUNABLES, passRush: { ...DEFAULT_TUNABLES.passRush, approach: card } }],
      ["a rep clock alone", { ...DEFAULT_TUNABLES, passRush: { ...DEFAULT_TUNABLES.passRush, repClock: { fullExpressionSeconds: 5 } } }],
    ];
    for (const [what, tunables] of pocket) {
      expect(() => workerPoolExecutor(2, { ...base, tunables }), what).toThrow(EngineRulesError);
      expect(() => workerPoolExecutor(2, { ...base, tunables }), what).toThrow(
        /^workerPoolExecutor: a pocket-1 bootstrap .* is refused: .*inProcessExecutor\(\) \(K14\)$/,
      );
    }
    const legacy: readonly [string, unknown][] = [
      ["no tunables", undefined],
      ["DEFAULT_TUNABLES", DEFAULT_TUNABLES],
      ["legacy plus a patch", applyTunablePatch(DEFAULT_TUNABLES, {
        tunableId: "passRush.rusherAttrDivisor",
        currentValue: DEFAULT_TUNABLES.passRush.rusherAttrDivisor,
        proposedValue: 6,
        evidence: "test",
        expectedEffect: "a legacy leaf patched",
      })],
    ];
    for (const [what, tunables] of legacy) {
      let thrown: unknown = null;
      try {
        workerPoolExecutor(2, { ...base, ...(tunables === undefined ? {} : { tunables }) });
      } catch (error) {
        thrown = error;
      }
      expect(thrown instanceof EngineRulesError, what).toBe(false);
    }
  });
});
