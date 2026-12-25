/**
 * ADR-059 — THE DANGLING `rollRef` INVARIANT.
 *
 * ============================ WHAT THIS ASSERTS ============================
 *
 * ADR-059's Impact section names the invariant calibration gains once the rep latent lands:
 *
 *   > Every `pass_rush_tick` carrying a `rollRef` resolves to a `pass_rush_rep` in the same play.
 *   > A dangling `rollRef` is the failure this field exists to make loud.
 *
 * `CHECK.payload.rollRef` (contracts `events.ts`) is `RollDetail.rngLabel` of a PRIOR roll in the
 * same play (ADR-004's rule, extended `CHECK`→`CHECK` by ADR-059). For a `pass_rush_tick` that
 * prior roll is the `pass_rush_rep` the tick jitters around. If a `rollRef` ever named a label no
 * `pass_rush_rep` in that play published, the deciding quantity would exist only in engine memory
 * again — exactly the violation ADR-059 was written to close (Iron Rule 3).
 *
 * ============================ THE TRAP THIS FILE REFUSES ============================
 *
 * An invariant that passes because nothing was checked is not a pass. If this corpus never
 * produced a `pass_rush_tick` carrying a `rollRef` (e.g. because the rep/tick split has not landed
 * yet, or a future change stops populating the field), silently asserting "no dangling ref found"
 * over zero observations would be exactly the shape this project's backlog keeps cataloguing. The
 * population is therefore asserted `> 0` in its own right, with the count in the failure message.
 *
 * ============================ SAME-PLAY, NEVER CROSS-PLAY ============================
 *
 * The join is scoped to one play's own events. Two different plays legitimately reuse RNG fork
 * labels drawn from independent, play-scoped trees (`createRng(seed, "game:<id>").fork("play:<n>")`
 * per `playScope.ts`), so a rollRef from one play matching a label in another proves nothing and a
 * cross-play join would be checking the wrong relation entirely.
 *
 * ============================ DETERMINISM ============================
 *
 * One batch seed, `generateSeeds`'d into one seed per fixture (`calibration.md` §3). Reproduce this
 * report by re-running with the batch seed and digest below; a mismatch means the seed list itself
 * changed, not the invariant.
 *
 * ============================ WHICH BUILD ============================
 *
 * The corpus case plays `legacy`, where every `pass_rush_tick` is rolled and names its rep.
 */
import { describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { buildFlatLeague } from "../src/league/flat.js";
import { indexLeague } from "../src/league/snapshot.js";
import { buildFixture, buildFixtures } from "../src/harness/schedule.js";
import { generateSeeds } from "../src/harness/seeds.js";
import { runOneGame } from "../src/harness/runGame.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";

/** Regenerates this test's own corpus. Cited in every failure message, per the determinism rule. */
const BATCH_SEED = "adr-059:pass-rush-rep-rollref";

interface GameFold {
  /** Every `pass_rush_tick` CHECK in this game that carries a `rollRef`. */
  readonly ticksWithRollRef: number;
  /** Human-readable lines for every reference that named nothing it may name in its play. */
  readonly dangling: readonly string[];
}

interface PlayRefs {
  readonly reps: Set<string>;
  readonly ticks: { readonly rollRef: string; readonly tick: number | undefined }[];
}

/**
 * Fold one game's stream, grouped by `playId`. `pass_rush_rep` CHECKs publish their own roll's
 * `rngLabel`; `pass_rush_tick` CHECKs publish a `rollRef` naming the rep. Both fields live directly
 * on the `CHECK` payload (contracts `events.ts`), so this reads the stream structurally rather than
 * recomputing anything the engine already decided.
 */
function foldGame(gameLabel: string, events: readonly MatchEventEnvelope[]): GameFold {
  const byPlay = new Map<string, PlayRefs>();
  const refsOf = (playId: string): PlayRefs => {
    let refs = byPlay.get(playId);
    if (refs === undefined) {
      refs = { reps: new Set(), ticks: [] };
      byPlay.set(playId, refs);
    }
    return refs;
  };

  for (const envelope of events) {
    const event = envelope.event;
    if (event.type !== "CHECK") continue;
    const playId = String(event.playId);
    const p = event.payload;
    if (p.checkKind === "pass_rush_rep") {
      refsOf(playId).reps.add(p.roll.rngLabel);
    } else if (p.checkKind === "pass_rush_tick") {
      const rollRef = p.rollRef;
      if (rollRef === undefined) continue;
      refsOf(playId).ticks.push({ rollRef, tick: event.tick });
    }
  }

  let ticksWithRollRef = 0;
  const dangling: string[] = [];
  for (const [playId, refs] of byPlay) {
    const where = `game ${gameLabel} play ${playId}`;
    const seen = `(pass_rush_rep labels seen here: ${refs.reps.size === 0 ? "none" : [...refs.reps].join(", ")})`;
    for (const t of refs.ticks) {
      ticksWithRollRef += 1;
      if (!refs.reps.has(t.rollRef)) {
        dangling.push(`${where} tick ${String(t.tick)}: rollRef "${t.rollRef}" names no pass_rush_rep CHECK in this play ${seen}`);
      }
    }
  }
  return { ticksWithRollRef, dangling };
}

/** The round robin this file plays on `legacy`, folded. */
function playCorpus(): GameFold & { readonly games: number; readonly digest: string } {
  const league = buildFlatLeague({ teams: 8 });
  const index = indexLeague(league);
  const fixtures = buildFixtures(index, {
    kind: "SYNTHETIC_ROUND_ROBIN",
    rounds: 1,
    season: 2024,
  });
  const seeds = generateSeeds(BATCH_SEED, fixtures.length);
  let ticksWithRollRef = 0;
  const dangling: string[] = [];
  for (const [i, fixture] of fixtures.entries()) {
    const seed = seeds.seeds[i];
    if (seed === undefined) continue;
    const { observation } = runOneGame({
      built: buildFixture(index, fixture),
      seed,
      tendencies: FROZEN_TENDENCIES,
      fourthDown: FROZEN_FOURTH_DOWN,
    });
    const fold = foldGame(seed, observation.events);
    ticksWithRollRef += fold.ticksWithRollRef;
    dangling.push(...fold.dangling);
  }
  return { ticksWithRollRef, dangling, games: fixtures.length, digest: seeds.digest };
}

describe("ADR-059: the dangling pass_rush_tick rollRef invariant", () => {
  it(
    "every rollRef-carrying pass_rush_tick resolves to a pass_rush_rep's rngLabel in the same " +
      "play, over a non-empty population",
    () => {
      const { ticksWithRollRef, dangling, games, digest } = playCorpus();

      // Direction 1: no dangling reference. Every rollRef this corpus produced resolves within
      // its own play.
      expect(
        dangling,
        `${String(dangling.length)} of ${String(ticksWithRollRef)} rollRef-carrying ` +
          `pass_rush_tick CHECKs named no pass_rush_rep in the same play ` +
          `(batch "${BATCH_SEED}", digest ${digest}, ${String(games)} games):\n` +
          dangling.slice(0, 20).join("\n"),
      ).toEqual([]);

      // Direction 2: the population checked above is non-empty. ADR-059 names this trap by name —
      // an invariant that passes because nothing was checked is the shape this register keeps
      // cataloguing, so a zero count here must fail loud rather than read as a green invariant.
      expect(
        ticksWithRollRef,
        `no pass_rush_tick CHECK in ${String(games)} games (batch "${BATCH_SEED}", ` +
          `digest ${digest}) carried a rollRef. This invariant is only meaningful over a ` +
          `non-empty population of rollRef-carrying ticks -- an empty check here is not a pass, ` +
          `it means either the pass_rush_rep/rollRef linkage has not landed in the engine yet, or ` +
          `this corpus never reached one.`,
      ).toBeGreaterThan(0);
    },
    5 * 60_000,
  );
});
