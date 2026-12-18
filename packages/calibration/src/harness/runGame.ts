/**
 * ONE GAME, HEADLESS — the unit a worker executes.
 *
 * Deliberately separate from `batch.ts` so that the function a worker thread calls is the same
 * function the in-process path calls. A worker that ran a slightly different code path from the
 * main thread would make "the same seeds produce the same numbers on one worker and on eight"
 * an aspiration rather than a property, and that property is the entire determinism claim.
 */
import type { Tunables } from "@ff/engine";
import type { CoverageMask, FrontLookId } from "@ff/playbook";
import { createMatchState, deriveGameId, simulateGame, DEFAULT_TUNABLES } from "@ff/engine";
import type { CallerVersion } from "../caller/anticipate.js";
import type { FittedFourthDown } from "../caller/fourthDown.js";
import { frozenCallerPair, type FrozenCallerDiagnostics } from "../caller/frozen.js";
import type { FittedTendencies } from "../caller/tendencies.js";
import type { SimGameObservation } from "../metrics/collect.js";
import { mirrorCaller } from "../pocket/mirror.js";
import { applyRatingOverrides, type PlayerOverride } from "../pocket/ratingOverride.js";
import { checkStamp, LEGACY_RULES, stampedRulesNamed } from "../pocket/rules.js";
import type { BuiltFixture } from "./schedule.js";

export interface RunGameInput {
  readonly built: BuiltFixture;
  readonly seed: string;
  readonly tendencies: FittedTendencies;
  readonly fourthDown: FittedFourthDown;
  readonly tunables?: Tunables;
  /**
   * ADR-024 / ADR-069 / ADR-071 / ADR-073. Defaults to v7 inside `frozenCallerPair` (ADR-073 step
   * 3.5). v4 anticipates and wears every coverage look; v5 also states the line's slide check (and
   * the keep-in, on request); v6 also draws the defence's call in parts, and the creeper; v7 also
   * wears the front looks.
   */
  readonly callerVersion?: CallerVersion;
  /** ADR-069 measurement arms only — see `FrozenCallerSpec.coverageMasks`. */
  readonly coverageMasks?: readonly CoverageMask[];
  /** ADR-072 measurement arms only — see `FrozenCallerSpec.leash`. */
  readonly leash?: number;
  /** ADR-073 measurement arms only, v5 to v7 — see `FrozenCallerSpec.slideCheck` (stated unless `false`). */
  readonly slideCheck?: boolean;
  /** ADR-073 measurement arms only, v5 to v7 — see `FrozenCallerSpec.keepIn` (stated only if `true`). */
  readonly keepIn?: boolean;
  /** ADR-073 step 3.4 measurement arms only, v6 and v7 — see `FrozenCallerSpec.creeper` (drawn unless `false`). */
  readonly creeper?: boolean;
  /** ADR-073 step 3.4 measurement arms only, v6 and v7 — see `FrozenCallerSpec.drawPressures` (drawn unless `false`). */
  readonly drawPressures?: boolean;
  /** ADR-073 step 3.4 measurement arms only, v6 and v7 — see `FrozenCallerSpec.drawLines` (drawn unless `false`). */
  readonly drawLines?: boolean;
  /** ADR-073 step 3.5 measurement arms only, v7 — see `FrozenCallerSpec.frontLooks` (the full catalogue unless narrowed). */
  readonly frontLooks?: readonly FrontLookId[];
  /**
   * ADR-089 M5 measurement arms only. `true` plays the game with LEFT and RIGHT swapped on every
   * call both callers make (`pocket/mirror.ts`); the players keep their ids. Absent or `false`,
   * the callers are passed to the engine exactly as before. A boolean rather than a hook, so the
   * input stays plain data a worker can be handed.
   */
  readonly mirror?: boolean;
  /**
   * ADR-089 step-4 probes only (`pocket/ratingOverride.ts`): attributes set or raised on chosen men,
   * by registry id, before the game is played, and since step 7 a trait granted the same way (arm
   * J24). Plain data, so a worker can be handed it. Absent or empty, the snapshot is the one built,
   * untouched, and the game is today's.
   */
  readonly ratings?: readonly PlayerOverride[];
}

export interface RunGameOutput {
  readonly observation: SimGameObservation;
  readonly caller: FrozenCallerDiagnostics;
}

export function runOneGame(input: RunGameInput): RunGameOutput {
  const tunables = input.tunables ?? DEFAULT_TUNABLES;
  // ADR-089 S1 at the one function every calibration game is played through (review NPC-1): the
  // stamp names rules this build stamps (step 5's two names included, for the step-5 harness's arms;
  // ADR-089 step 5, plan §1.1; and step 6's and step 7's, whose trees checkStamp refuses while their
  // petitions are out; ADR-089 step 6, plan §3.2, and step 7, step-7 plan §3.2), and the dials it was
  // handed digest to it, or no play is made.
  // Legacy tunables (no stamp, no block) return after three property reads, so legacy play is today's.
  checkStamp(tunables, tunables.engineRules === undefined ? LEGACY_RULES : stampedRulesNamed(tunables.engineRules.name, "runOneGame"), "runOneGame");
  const { seed } = input;
  const built = input.ratings === undefined || input.ratings.length === 0 ? input.built : { ...input.built, snapshot: applyRatingOverrides(input.built.snapshot, input.ratings) };
  const pair = frozenCallerPair({
    tendencies: input.tendencies,
    fourthDown: input.fourthDown,
    homeDepthChart: built.homeDepthChart,
    awayDepthChart: built.awayDepthChart,
    ...(input.callerVersion === undefined ? {} : { callerVersion: input.callerVersion }),
    ...(input.coverageMasks === undefined ? {} : { coverageMasks: input.coverageMasks }),
    ...(input.leash === undefined ? {} : { leash: input.leash }),
    ...(input.slideCheck === undefined ? {} : { slideCheck: input.slideCheck }),
    ...(input.keepIn === undefined ? {} : { keepIn: input.keepIn }),
    ...(input.creeper === undefined ? {} : { creeper: input.creeper }),
    ...(input.drawPressures === undefined ? {} : { drawPressures: input.drawPressures }),
    ...(input.drawLines === undefined ? {} : { drawLines: input.drawLines }),
    ...(input.frontLooks === undefined ? {} : { frontLooks: input.frontLooks }),
  });

  const coordinates = {
    season: built.fixture.season,
    week: built.fixture.week,
    home: built.fixture.home,
    away: built.fixture.away,
    ...(built.fixture.replay === 0 ? {} : { replay: built.fixture.replay }),
  };
  const state = createMatchState(coordinates, built.snapshot, tunables);
  const callers =
    input.mirror === true
      ? { home: mirrorCaller(pair.home), away: mirrorCaller(pair.away) }
      : { home: pair.home, away: pair.away };
  const result = simulateGame(
    state,
    { coordinates, snapshot: built.snapshot, callers },
    seed,
    tunables,
  );

  return {
    observation: {
      seed,
      summary: result.summary,
      events: result.events,
      statlines: result.statlines,
    },
    caller: pair.diagnostics,
  };
}

/** Exported so a caller can address a game without running it (report cross-references). */
export { deriveGameId };
