/**
 * ADR-089 AM-23: THE DISTANCE ARMS (the spec's section 2; `rule.arms` of AM-23). Harness-only, as the first pass's arms are (nothing is
 * offered to `season` or `export-game`), each JF's tree (`step7ArmDef("JF")`, every part of `pocket-1.s7` on, caller v7) on shape L
 * at a clock R with the distance pieces on top, stamped `pocket-1.s7`:
 *
 *  - **The grid, V4 V5 V6 V7 V8 V9 V10 V12** (V followed by R): every piece on (the cone, the places, pressure by distance, the push, giving
 *    ground), at the fitted dials, both leagues, both seed sets: 32 arm-sets. R = 11 is not on the grid.
 *  - **The pieces alone at R = 8, information only, never graded**: VC (the cone alone), VP (the places with pressure by distance; the
 *    engine refuses pressure without the cone, so the cone is on), VQ (VP and the push, no giving ground).
 *  - **The fit arms**: VF1, F1's steps (V8 with the cone's free base a step's value, generated league, seed set 1: one play per step),
 *    VF2, F2's confirming arm-set (V8 at the fitted dials, seed set 1, both leagues) and VF3, F2's one more step, when it is taken
 *    (V8 at the felt horizon's runner-up, seed set 1, both leagues); VF4 is F2's confirmation at the winner when the pick is not R = 8 (the
 *    winner's tree at the re-fitted horizon, seed set 1, both leagues).
 *
 * The ids clash with no existing arm (`isAnyArmId` refuses all of them; a test says so). Every dial that is not fitted is the engine's
 * start value (`CONE_START`, `PLACES_START`, `PLACES_PRESSURE_START`, `PLACES_PUSH_START`, `PLACES_GIVE_GROUND_START`, restated in
 * `rules.ts` and tied to the engine's source by `distanceBuild.test.ts`); the two fitted dials are `cone.free.base` (F1) and
 * `places.pressure.pressureFeltSeconds` (F2), the first pass's bundles carrying neither. `STEP5B_FIRST_PASS_FINAL` is untouched.
 */
import { stableDigest } from "../harness/digest.js";
import { type ArmClock, type ArmId, type Step5Grid, type Step7Arm, feelAnswersOf, step7ArmDef, step7BlocksOf } from "./arms.js";
import { ratingOverridesDigest } from "./ratingOverride.js";
import {
  checkStamp,
  CONE_START,
  EngineRulesError,
  overlayDigestOf,
  PLACES_GIVE_GROUND_START,
  PLACES_PRESSURE_START,
  PLACES_PUSH_START,
  PLACES_START,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S7_RULES,
  RECOMMENDED_FEEL_OPTIONS,
  recordedStep7Targets,
  step7Bundle,
  STEP7_ON_L_BUILT,
  type DistancePetitions,
  type FeelOptions,
  type PocketPlaces,
  type PocketSight,
  type StampPetitions,
  type Step7Rules,
  type Step7Targets,
} from "./rules.js";
import { clockOfGrid } from "./step5bArms.js";

/** R = 4 to 10 and 12: the grid (R = 8 was the first pass's edge). */
export const DISTANCE_GRID_R: readonly number[] = Object.freeze([4, 5, 6, 7, 8, 9, 10, 12]);
export const DISTANCE_GRID_IDS: readonly string[] = Object.freeze(DISTANCE_GRID_R.map((r) => `V${String(r)}`));
/** The pieces alone, at R = 8 (information, never graded). */
export const DISTANCE_PIECE_IDS: readonly string[] = Object.freeze(["VC", "VP", "VQ"]);
/** The fit arms: VF1 (F1's steps), VF2 (F2's confirming arm-set) and VF3 (F2's one more step) and VF4 (F2's re-fit at the winner, when the pick is not R = 8). Not in the run list. */
export const DISTANCE_FIT_IDS: readonly string[] = Object.freeze(["VF1", "VF2", "VF3", "VF4"]);
/** The run: the grid, then the pieces. */
export const DISTANCE_RUN_IDS: readonly string[] = Object.freeze([...DISTANCE_GRID_IDS, ...DISTANCE_PIECE_IDS]);
export const DISTANCE_ALL_IDS: readonly string[] = Object.freeze([...DISTANCE_RUN_IDS, ...DISTANCE_FIT_IDS]);
/** The fits' clock. */
export const DISTANCE_FIT_R = 8;

/** AM-24's tune round: T followed by R, R = 3 to 10 (`step5bTune.ts`). */
export const TUNE_GRID_R: readonly number[] = Object.freeze([3, 4, 5, 6, 7, 8, 9, 10]);
export const TUNE_GRID_IDS: readonly string[] = Object.freeze(TUNE_GRID_R.map((r) => `T${String(r)}`));

export const isDistanceArmId = (id: string): boolean => DISTANCE_ALL_IDS.includes(id);
export const distanceRunOf = (id: string): number | undefined => (DISTANCE_GRID_IDS.includes(id) ? Number(id.slice(1)) : DISTANCE_PIECE_IDS.includes(id) || DISTANCE_FIT_IDS.includes(id) ? DISTANCE_FIT_R : undefined);

/** Which distance pieces an arm carries, each building on the one before it (the engine's own needs: pressure needs the cone, giving ground a felt or pushed man). */
export const PIECE_SETS = Object.freeze(["CONE", "PRESSURE", "PUSH", "ALL"] as const);
export type PieceSet = (typeof PIECE_SETS)[number];

/** What each arm carries. */
export const PIECES_OF: Readonly<Record<string, PieceSet>> = Object.freeze({
  ...Object.fromEntries(DISTANCE_GRID_IDS.map((id) => [id, "ALL" as PieceSet])),
  VC: "CONE",
  VP: "PRESSURE",
  VQ: "PUSH",
  VF1: "ALL",
  VF2: "ALL",
  VF3: "ALL",
  VF4: "ALL",
});

/** The two fitted dials. Before the fits they are the engine's start values (a smoke and a fit step read those; a grid arm refuses them, see `fittedDials`). */
export interface DistanceDials {
  /** `pocket.sight.cone.free.base` (F1). */
  readonly coneFreeBase: number;
  /** `pocket.places.pressure.pressureFeltSeconds` (F2). */
  readonly pressureFeltSeconds: number;
}

export const DISTANCE_START_DIALS: DistanceDials = Object.freeze({ coneFreeBase: CONE_START.free.base, pressureFeltSeconds: PLACES_PRESSURE_START.pressureFeltSeconds });

/** The cone at `base` (its other dials the engine's start values; `perPoint` 0.25 stays). */
export function coneAt(base: number): NonNullable<PocketSight["cone"]> {
  return Object.freeze({ middleHalfWidthYards: CONE_START.middleHalfWidthYards, free: Object.freeze({ base, perPoint: CONE_START.free.perPoint }), blocked: CONE_START.blocked });
}

/** The places block of `set` at the dial `pressureFeltSeconds` (every other dial the start value). */
export function placesOf(set: PieceSet, pressureFeltSeconds: number, pace?: { readonly extraYards: number }): PocketPlaces {
  const base = { qb: PLACES_START.qb, pile: PLACES_START.pile, run: PLACES_START.run };
  if (set === "CONE") throw new RangeError("placesOf: the cone alone carries no places");
  const pressure = Object.freeze({ ...PLACES_PRESSURE_START, pressureFeltSeconds, ...(pace === undefined ? {} : { feltStart: "PACE" as const, feltExtraYards: pace.extraYards }) });
  return Object.freeze({
    ...base,
    pressure,
    ...(set === "PUSH" || set === "ALL" ? { push: PLACES_PUSH_START } : {}),
    ...(set === "ALL" ? { giveGround: PLACES_GIVE_GROUND_START } : {}),
  });
}

export interface DistanceBuildOptions {
  readonly feel?: FeelOptions;
  readonly targets?: Step7Targets;
  /** A test's own petitions (the five distance ones, and the rest). */
  readonly petitions?: StampPetitions;
  /** A test's grant of `STEP7_ON_L_BUILT` (default: the constant). */
  readonly lift?: boolean;
  /**
   * AM-24 (petition P29): a man in his block is timed from his pace (`pocket.places.pressure.feltStart` PACE) with these extra
   * yards in place of AM-23's TOP rule. Left out (every AM-23 arm) the tree is unchanged.
   */
  readonly pace?: { readonly extraYards: number };
}

/** A built distance arm: JF's tree on shape L with the pieces. It reads as a step-7 arm (`playStep7Arm` takes it with `foldId` JF's). */
export interface DistanceArm extends Omit<Step7Arm, "id"> {
  readonly id: string;
  readonly at: Step5Grid;
  readonly foldId: "JF";
  readonly pieces: PieceSet;
  readonly dials: DistanceDials;
}

const S7R = POCKET_1_S7_RULES as Step7Rules;

/**
 * One distance arm built: JF's blocks under the owner's answers with the cone in the sight block and the places (by piece set) in
 * `pocket.places`, on the L clock R (`R` is the arm's own on the grid; the pieces and the fit arms are at `DISTANCE_FIT_R`). Refused by
 * JF's own refusals (a target or a petition its tree needs), by the engine's petitions for the five distance pieces, and by `checkStamp`.
 * `R` and `pieces` override the id's own (a test builds any clock; a fit step builds V8 at its dials).
 */
export function buildDistanceArm(id: string, dials: DistanceDials, o: DistanceBuildOptions & { readonly R?: number; readonly pieces?: PieceSet } = {}): DistanceArm {
  const R = o.R ?? distanceRunOf(id);
  const pieces = o.pieces ?? PIECES_OF[id];
  if (R === undefined || pieces === undefined) throw new RangeError(`distanceArms: ${id} is not a distance arm (${DISTANCE_ALL_IDS.join(", ")})`);
  const lift = o.lift ?? STEP7_ON_L_BUILT;
  const feel = o.feel ?? RECOMMENDED_FEEL_OPTIONS;
  const targets = o.targets ?? recordedStep7Targets();
  const petitions: StampPetitions = o.petitions ?? {};
  const jf = step7ArmDef("JF");
  if (jf === undefined) throw new Error("distanceArms: JF is not defined");
  const played = feelAnswersOf(jf.step7, feel);
  const jfBlocks = step7BlocksOf(jf.step7, played, targets);
  if (jfBlocks.sight === undefined) throw new Error("distanceArms: JF carries no sight block to put the cone in");
  const blocks = {
    ...jfBlocks,
    sight: { ...jfBlocks.sight, cone: coneAt(dials.coneFreeBase) },
    ...(pieces === "CONE" ? {} : { places: placesOf(pieces, dials.pressureFeltSeconds, o.pace) }),
  };
  const at: Step5Grid = { shape: "L", R };
  let tunables;
  try {
    tunables = step7Bundle(blocks, clockOfGrid(at), { STEP7_ON_L: lift });
    checkStamp(tunables, S7R, `arm ${id}`, { ...petitions, STEP7_ON_L: lift });
  } catch (e) {
    if (e instanceof EngineRulesError) throw new EngineRulesError(`distanceArms: ${id}: ${e.message}`);
    throw e;
  }
  const clock: ArmClock = { kind: "L", R };
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    id,
    what: `pocket-1.s7's every part at L R ${String(R)} with the distance build: ${describePieces(pieces)} (AM-23)`,
    clock,
    patchSets: ["HALF", "FOLLOWS"],
    seedSet: 1 as const,
    role: DISTANCE_GRID_IDS.includes(id) ? "a distance grid point (AM-23)" : DISTANCE_PIECE_IDS.includes(id) ? "a piece alone at R = 8: information, never graded (AM-23)" : "a fit arm (AM-23 F1 or F2)",
    pricing: false,
    base: "JF" as ArmId,
    graded: [],
    reported: [],
    rules: S7R,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...(POCKET_1_S5A_LEAVES ?? [])]),
    step7: jf.step7,
    feelOptions: played,
    ratingOverridesDigest: ratingOverridesDigest(undefined),
    mirror: false,
    at,
    foldId: "JF" as const,
    pieces,
    dials: Object.freeze({ ...dials }),
  } as unknown as DistanceArm);
}

/** The words for a piece set. */
export function describePieces(set: PieceSet): string {
  switch (set) {
    case "CONE":
      return "the cone alone";
    case "PRESSURE":
      return "the cone, the places and pressure by distance (no push, no giving ground)";
    case "PUSH":
      return "the cone, the places, pressure by distance and the push (no giving ground)";
    case "ALL":
      return "the cone, the places, pressure by distance, the push and giving ground";
  }
}

export interface DistanceBuilt {
  readonly arms: ReadonlyMap<string, DistanceArm>;
}

/** Every arm of the run (the grid and the pieces) built at `dials`. */
export function buildDistanceRun(dials: DistanceDials, o: DistanceBuildOptions = {}): ReadonlyMap<string, DistanceArm> {
  const out = new Map<string, DistanceArm>();
  for (const id of DISTANCE_RUN_IDS) out.set(id, buildDistanceArm(id, dials, o));
  return out;
}

/** The petitions the distance build waits on (a test passes one false to see the refusal). */
export type { DistancePetitions };
