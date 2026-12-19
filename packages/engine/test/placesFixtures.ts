/**
 * ADR-089 distance build: shared fixtures for the places' sub-leaf suites (pressure, push, giving ground). JF's tree on
 * shape L with the late block, the vision cone and the places, each sub-leaf switched on by the caller; plays under a
 * picture, optionally with the quarterback under center and the piles right in front of him.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import { CONE_START, PLACES_GIVE_GROUND_START, PLACES_PRESSURE_START, PLACES_PUSH_START, PLACES_START } from "../src/tunables.js";
import type { PlacesTunables, SightTunables, Tunables } from "../src/tunables.js";
import type { PlayCalls } from "../src/types.js";
import { LATE_BLOCK_FILED, withStep3 } from "./pocketTunables.js";
import { pictureWithBlockersFor, withPileInFront } from "./snapFixtures.js";
import type { Scenario } from "./fixtures.js";
import { JFLH_TUNABLES, playS7L, withDeclaredAlignments, withStep7 } from "./step7Fixtures.js";

/** JF's tree on shape L (the guess from pocketFeel on) with the late block and the cone: what every sub-leaf needs. */
export const CONED_TREE: Tunables = ((): Tunables => {
  const base = withStep3(JFLH_TUNABLES, { lateBlock: LATE_BLOCK_FILED });
  return withStep7(base, { sight: { ...(base.pocket.sight as SightTunables), cone: CONE_START } });
})();

/**
 * The pile rows with the tackle row read from a tenth of a yard across (`tackleMinX` is a dial; the tables are the filed ones): the
 * blockers `withPileInFront` stands a tenth off the ball are then read on the deeper row. A man in his block stands 0.8 yd beyond
 * his blocker's pile, so a plays-reaches-him fixture needs the pile itself within a fifth of a yard of the quarterback.
 */
export const CLOSE_PILE = Object.freeze({ ...PLACES_START.pile, tackleMinX: 0.05 });

export type Leaves = "pressure" | "push" | "giveGround";

/** The tree with the places and the named sub-leaves at their start values (or `overrides`). */
export function placesTree(leaves: readonly Leaves[], overrides: Partial<PlacesTunables> = {}, base: Tunables = CONED_TREE): Tunables {
  const places: PlacesTunables = {
    ...PLACES_START,
    ...(leaves.includes("pressure") ? { pressure: PLACES_PRESSURE_START } : {}),
    ...(leaves.includes("push") ? { push: PLACES_PUSH_START } : {}),
    ...(leaves.includes("giveGround") ? { giveGround: PLACES_GIVE_GROUND_START } : {}),
    ...overrides,
  };
  return { ...base, pocket: { ...base.pocket, places } } as unknown as Tunables;
}

export interface RunOptions {
  /** The quarterback under center with the blockers a few tenths off the ball: the piles are right in front of him. */
  readonly pileInFront?: boolean;
  /** The ball's x on the picture. */
  readonly ballX?: number;
}

/** One play of `build` under `tunables`: the picture drawn, alignments declared, played on shape L through the seam. */
export function runPlay(tunables: Tunables, build: () => Scenario, seed: string, options: RunOptions = {}): readonly MatchEventEnvelope[] {
  const { state, calls } = build();
  const picture: PlayCalls = { ...calls, snap: pictureWithBlockersFor(state, calls, { ballX: options.ballX ?? 0 }) };
  const placed = options.pileInFront === true ? withPileInFront(picture) : picture;
  return playS7L(state, withDeclaredAlignments(state, placed, tunables), seed, tunables).stream;
}
