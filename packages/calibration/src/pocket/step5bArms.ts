/**
 * ADR-089 RELOCATED STEP 5b: THE ARMS (plan §2.2 C6; AM-18 `selectionBuild`, `secondGrading`; AM-19; AM-22).
 *
 * Three families, each built here and nowhere else, harness-only (nothing is offered to `season` or
 * `export-game`, as kind T is not):
 *
 *  - **N1 to N14, the first pass** (AM-18 `selectionBuild`): F1 to F14's clock dials, each with every part of
 *    `pocket-1.s7` on, which is JF's tree at that clock (`step7Bundle(blocks, clock)`), caller v7, both leagues.
 *    N5 is JF at S theta 11, so its dials and streams are JF's (AM-18: "N5's streams must equal JF's re-played at
 *    5b's commit"). On shape L (N10 to N14) the engine refuses the sight and feel blocks until its
 *    `STEP7_ON_L_BUILT` is true, and so does this module (`STEP7_ON_L_BUILT` in `rules.ts`): an L point is refused,
 *    by the engine's own words, before it is built, and a test grants the lift through `lift`. Owner ruling Q1
 *    (2026-12-18 12:40:33Z, which set aside the first ruling of 03:21:59Z) and Q2 (CHOSEN, shown): a PUSH man on L gets
 *    no early registration and is looked for (or rolled for) like any rusher, and the one look target serves all 14 points.
 *  - **Step 6's second grading** (AM-13 `readings.secondGrading`): H0W, H7W to H15W and H0MW, step 6's parts
 *    (`outsBlockOf`) on `step6Bundle(outs, clock)` at the winning clock, against F0 in F5's place.
 *  - **Step 7's second grading** (AM-18 `secondGrading`): J0W, J0MW, JFW, J2W, J2RW, J10W, J11W to J27W, JF4W to
 *    JF9W and (under TWO_JUDGMENTS only) JF10W and JF11W, each its first-pass twin's recipe at the winning clock
 *    (`step7Bundle(blocks, clock)`), against H0W in H0's place. J2RW is J2 with the alarm's men narrowed to those a
 *    won rep created (`SightOptions.alarmMen`), `missSplit`'s supplier.
 *
 * The second grading's arms are defined only once the 5b selection is recorded (`recordedStep5().selection`), as F0
 * is; a test builds them at a stand-in clock (`at`). The recorded selection is T6 (ADR-089 M.12), whose arms carry
 * the distance build: they are built by `t6Arms.ts`, which gives each its tree through `BuildOptions.tree`. Every arm carries `foldId`, the id whose folds the play reads
 * (its unwindowed twin, so the step-6 and step-7 readers run exactly as they ran): a W arm's records are keyed by
 * its own id and read by its twin's.
 */
import type { Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";
import {
  type Arm,
  type ArmClock,
  type ArmId,
  type Step5Grid,
  type Step5Records,
  type Step5bPointId,
  type Step6Arm,
  type Step6ArmDef,
  type Step6Recipe,
  type Step6SecondGradingId,
  type Step7Arm,
  type Step7ArmDef,
  type Step7Recipe,
  type Step7SecondGradingId,
  feelAnswersOf,
  recordedStep5,
  step6ArmDef,
  step7ArmDef,
  step7ArmRefusal,
  step7BlocksOf,
  STEP5B_POINT_IDS,
  STEP5_GRID,
  STEP6_SECOND_GRADING_IDS,
  STEP7_SECOND_GRADING_IDS,
} from "./arms.js";
import { ratingOverridesDigest } from "./ratingOverride.js";
import {
  checkStamp,
  EngineRulesError,
  outsBlockOf,
  overlayDigestOf,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S5A_OVERLAY,
  POCKET_1_S6_RULES,
  POCKET_1_S7_RULES,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  recordedStep7Targets,
  step6Bundle,
  step7Bundle,
  STEP7_ON_L_BUILT,
  type FeelOptions,
  type OutsOptions,
  type PocketOuts,
  type StampPetitions,
  type Step7Blocks,
  type Step5Clock,
  type Step6Rules,
  type Step7Rules,
  type Step7Targets,
} from "./rules.js";

// --- the grid ----------------------------------------------------------------------------------------------

/** The grid point of each first-pass arm: N_k is F_k's clock (N1 to N9 S theta 7 to 15, N10 to N14 L R 4 to 8). */
export const POINT_GRID: Readonly<Record<Step5bPointId, Step5Grid>> = Object.freeze(
  Object.fromEntries(STEP5B_POINT_IDS.map((id) => [id, STEP5_GRID[`F${id.slice(1)}`]!])) as Record<Step5bPointId, Step5Grid>,
);

/** The block clock of a grid point, as `step5OverlayOfGrid` builds it: S's beat clock with the push window and the card kept, or L's repClock. */
export function clockOfGrid(at: Step5Grid): Step5Clock {
  if (at.shape === "S") return { beatClock: { ...POCKET_1_S5A_OVERLAY.beatClock!, thetaSeconds: at.theta } };
  return { repClock: { fullExpressionSeconds: at.R } };
}

/** The point whose grid is `at`, or `undefined`. */
export function pointOfGrid(at: Step5Grid): Step5bPointId | undefined {
  return STEP5B_POINT_IDS.find((id) => {
    const g = POINT_GRID[id];
    return g.shape === "S" && at.shape === "S" ? g.theta === at.theta : g.shape === "L" && at.shape === "L" ? g.R === at.R : false;
  });
}

/** The engine's words for the sight and feel blocks on shape L while its `STEP7_ON_L_BUILT` is false (`pocketRules.ts`). */
export function lRefusalWords(block: "the sight block (pocket.sight)" | "the feel block (pocket.feel)" = "the sight block (pocket.sight)"): string {
  return `${block} on shape L (passRush.repClock), which has no push window: a PUSH rusher there is a rep that reported BEATEN before it won; it is read on shape S with its push window only`;
}

/** What flips the L refusal: one constant in two files, in one commit, after P25's doc text is in contracts. */
export const STEP7_ON_L_FLIP =
  "STEP7_ON_L_BUILT = true in packages/engine/src/sim/pocketRules.ts and in packages/calibration/src/pocket/rules.ts, in the same commit (the engine's last step, E7's flip, after contracts P25's doc text, which landed at 1cffd20; the two are tied by a test that reads the engine's source)";

/** Why a first-pass point is not built, or `undefined`: an L point while the engine refuses step 7's blocks on shape L. */
export function pointArmRefusal(id: Step5bPointId, lifted: boolean = STEP7_ON_L_BUILT): string | undefined {
  const at = POINT_GRID[id];
  if (at.shape !== "L" || lifted) return undefined;
  return `${id} (shape L, R ${at.R}) is refused before it is built: ${lRefusalWords()}. The relocated 5b plays it only once the engine lifts that refusal (${STEP7_ON_L_FLIP}). Nothing has played`;
}

// --- the arm types ------------------------------------------------------------------------------------------

/** A built first-pass point: JF's tree at the point's clock. It reads as a step-7 arm (`playStep7Arm` takes it with `foldId` JF's). */
export interface Step5bPointArm extends Omit<Step7Arm, "id"> {
  readonly id: Step5bPointId;
  readonly at: Step5Grid;
  /** The id whose folds the play reads: JF's. */
  readonly foldId: "JF";
}

/** A built step-7 second-grading arm: its twin's recipe at the winning clock. */
export interface Step7WindowArm extends Omit<Step7Arm, "id"> {
  readonly id: Step7SecondGradingId;
  readonly at: Step5Grid;
  /** The twin's id (J0W reads as J0), whose folds the play reads. */
  readonly foldId: string;
}

/** A built step-6 second-grading arm: step 6's parts at the winning clock. */
export interface Step6WindowArm extends Omit<Step6Arm, "id"> {
  readonly id: Step6SecondGradingId;
  readonly at: Step5Grid;
  readonly foldId: string;
}

export type WindowedArm = Step5bPointArm | Step7WindowArm | Step6WindowArm;

export interface BuildOptions {
  /** AM-21's answers the feel block is built under (the recommended ones by default). */
  readonly feel?: FeelOptions;
  /** AM-13's answers the outs block is built under (the recommended ones by default). */
  readonly outs?: OutsOptions;
  /** The targets the sight block reads (this build's recorded ones by default). */
  readonly targets?: Step7Targets;
  /** A test's own petitions. */
  readonly petitions?: StampPetitions;
  /** A test's grant of `STEP7_ON_L_BUILT` (default: the constant). */
  readonly lift?: boolean;
  /** A second-grading arm's tree where it is not the plain recipe on the clock: T6's (`t6Arms.ts`, ADR-089 M.12 R30). */
  readonly tree?: WindowTree;
}

/** How a second-grading arm's blocks become its tunables: step 6's from its outs block, step 7's from its blocks. */
export interface WindowTree {
  readonly s6: (outs: PocketOuts, def: WindowDef) => Tunables;
  readonly s7: (blocks: Step7Blocks) => Tunables;
}

// --- the first-pass points -------------------------------------------------------------------------------------

const S7R = POCKET_1_S7_RULES as Step7Rules;
const S6R = POCKET_1_S6_RULES as Step6Rules;
const SEED_SET_1 = 1 as const;

const jfDef = (): Step7ArmDef => {
  const d = step7ArmDef("JF");
  if (d === undefined) throw new Error("step5bArms: JF is not defined");
  return d;
};

/**
 * One first-pass point built: JF's blocks (every part of `pocket-1.s7` on, under the owner's answers) on the
 * point's clock, stamped `pocket-1.s7`. Refused first by `pointArmRefusal` (an L point while the engine refuses
 * the blocks there), then by JF's own refusals (a target or a petition its tree needs, `step7ArmRefusal`), then
 * by `checkStamp`.
 */
export function buildPointArm(id: Step5bPointId, o: BuildOptions = {}): Step5bPointArm {
  const lift = o.lift ?? STEP7_ON_L_BUILT;
  const refusal = pointArmRefusal(id, lift);
  if (refusal !== undefined) throw new EngineRulesError(`step5bArms: ${refusal}`);
  const feel = o.feel ?? RECOMMENDED_FEEL_OPTIONS;
  const targets = o.targets ?? recordedStep7Targets();
  const petitions: StampPetitions = o.petitions ?? {};
  const under = step7ArmRefusal("JF", petitions, feel, targets);
  if (under !== undefined) throw new EngineRulesError(`step5bArms: ${id} is JF's tree at its clock, and ${under}`);
  const jf = jfDef();
  const at = POINT_GRID[id];
  const played = feelAnswersOf(jf.step7, feel);
  const tunables = step7Bundle(step7BlocksOf(jf.step7, played, targets), clockOfGrid(at), { STEP7_ON_L: lift });
  checkStamp(tunables, S7R, `arm ${id}`, { ...petitions, STEP7_ON_L: lift });
  const where = at.shape === "S" ? `S theta ${String(at.theta)}` : `L R ${String(at.R)}`;
  const clock: ArmClock = at.shape === "S" ? { kind: "S", window: true } : { kind: "L", R: at.R };
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    id,
    what: `pocket-1.s7's every part at ${where} (JF's tree at this clock; the relocated 5b's first pass)`,
    clock,
    patchSets: ["HALF", "FOLLOWS"],
    seedSet: SEED_SET_1,
    role: id === "N5" ? "a first-pass point; the interim point, whose streams must equal JF's re-played (AM-18)" : "a first-pass point (AM-18 selectionBuild)",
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
  } as Step5bPointArm);
}

/**
 * The first-pass points, in order, each built under `o`: an L point is refused while the engine refuses it, so
 * `skipRefused` leaves those out (the harness's preview and the smoke print their refusal's words instead).
 */
export function buildPointArms(o: BuildOptions & { readonly skipRefused?: boolean } = {}): ReadonlyMap<Step5bPointId, Step5bPointArm> {
  const out = new Map<Step5bPointId, Step5bPointArm>();
  for (const id of STEP5B_POINT_IDS) {
    if (o.skipRefused === true && pointArmRefusal(id, o.lift ?? STEP7_ON_L_BUILT) !== undefined) continue;
    out.set(id, buildPointArm(id, o));
  }
  return out;
}

// --- the second grading's arms --------------------------------------------------------------------------------

/** The twin of a W id: its id less the trailing W (J0MW reads as J0M, H0W as H0). */
export const twinOfW = (id: string): string => (id.endsWith("W") ? id.slice(0, -1) : id);

/** What a second-grading arm is built from: a step-6 or a step-7 recipe, with its W base. */
export interface WindowDef {
  readonly id: Step6SecondGradingId | Step7SecondGradingId;
  readonly kind: "S6" | "S7";
  readonly foldId: string;
  /** The arm AM-13, AM-19 and AM-18 read it against at the winning clock (F0 in F5's place, H0W in H0's). */
  readonly base: ArmId | undefined;
  readonly what: string;
  readonly role: string;
  readonly graded: readonly string[];
  readonly reported: readonly string[];
  readonly recipe6?: Step6Recipe;
  readonly recipe7?: Step7Recipe;
}

const wId = (id: string): Step6SecondGradingId | Step7SecondGradingId => `${id}W` as Step6SecondGradingId | Step7SecondGradingId;

/** The W base of a twin's base: F5 becomes F0, H0 H0W, and a step-7 arm's twin its own W. */
function windowBaseOf(twinBase: ArmId | undefined): ArmId | undefined {
  if (twinBase === undefined) return undefined;
  if (twinBase === "F5") return "F0";
  if (twinBase === "D1" || twinBase === "E9") return twinBase;
  return `${twinBase}W` as ArmId;
}

function windowOf6(twin: Step6ArmDef): WindowDef {
  return {
    id: wId(twin.id) as Step6SecondGradingId,
    kind: "S6",
    foldId: twin.id,
    base: windowBaseOf(twin.base),
    what: `${twin.id} at the winning clock (${twin.what})`,
    role: `step 6's second grading (AM-13 readings.secondGrading), ${twin.role}`,
    graded: twin.graded,
    reported: twin.reported,
    recipe6: twin.step6,
  };
}

function windowOf7(twin: Step7ArmDef, id: Step7SecondGradingId = wId(twin.id) as Step7SecondGradingId, recipe: Step7Recipe = twin.step7): WindowDef {
  return {
    id,
    kind: "S7",
    foldId: twin.id,
    base: windowBaseOf(twin.base),
    what: `${twin.id} at the winning clock (${twin.what})`,
    role: `step 7's second grading (AM-18 secondGrading), ${twin.role}`,
    graded: twin.graded,
    reported: twin.reported,
    recipe7: recipe,
  };
}

/** Every second-grading arm's definition, in the order the ids are listed (`STEP7_SECOND_GRADING_IDS`, then step 6's others). */
export function windowDefs(): readonly WindowDef[] {
  const out: WindowDef[] = [];
  for (const id of STEP7_SECOND_GRADING_IDS) {
    if (id === "H0W") {
      out.push(windowOf6(step6ArmDef("H0")!));
    } else if (id === "J2RW") {
      const j2 = step7ArmDef("J2")!;
      const own = j2.step7.sightOptions;
      if (own === undefined) throw new Error("step5bArms: J2 names no sight options to narrow");
      out.push(windowOf7(j2, "J2RW", { ...j2.step7, sightOptions: Object.freeze({ ...own, alarmMen: "WON_REP" as const }) }));
    } else {
      const twin = step7ArmDef(twinOfW(id));
      if (twin === undefined) throw new Error(`step5bArms: ${id}'s twin ${twinOfW(id)} is not a step-7 arm`);
      out.push(windowOf7(twin));
    }
  }
  for (const id of STEP6_SECOND_GRADING_IDS) {
    if (id === "H0W") continue;
    out.push(windowOf6(step6ArmDef(twinOfW(id))!));
  }
  return out;
}

/** The second grading's base map the 5b preflight reads (AM-19): H0W against F0, J0W and JFW each against H0W. */
export const WINDOW_BASES_AM19: Readonly<Record<string, ArmId>> = Object.freeze({ H0W: "F0", J0W: "H0W", JFW: "H0W" });

export function windowDef(id: string): WindowDef | undefined {
  return windowDefs().find((d) => d.id === id);
}

/** The records a second-grading arm waits on: the 5b selection (its clock). A test names a clock of its own with `at`. */
export function windowRefusal(id: string, records: Step5Records = recordedStep5()): string | undefined {
  if (windowDef(id) === undefined) return undefined;
  if (records.selection === undefined) return `${id} is one of the second grading's arms, defined only once the 5b selection is recorded (plan §2.2 C6): it is played at the winning clock`;
  return undefined;
}

/**
 * One second-grading arm built at the clock `at` (default: the recorded selection's), under AM-13's and AM-21's
 * answers: a step-6 arm by `step6Bundle(outsBlockOf(parts), clock)`, a step-7 arm by `step7Bundle(blocks, clock)`.
 * At S theta 11 it is its twin's tree exactly (the stand-in the structural test reads). An L clock is refused
 * while the engine refuses step 7's blocks there (step 6's outs run on L).
 */
export function buildWindowArm(id: string, o: BuildOptions & { readonly records?: Step5Records; readonly at?: Step5Grid } = {}): Step6WindowArm | Step7WindowArm {
  const def = windowDef(id);
  if (def === undefined) throw new RangeError(`step5bArms: ${id} is not a second-grading arm`);
  const records = o.records ?? recordedStep5();
  if (o.tree === undefined && o.at === undefined && records.selection?.overlay?.pocket?.places !== undefined) {
    throw new EngineRulesError(`step5bArms: ${id}: the recorded selection is T6 (shape L with the distance build, ADR-089 M.12), so its second-grading arms are built by buildT6Arm (t6Arms.ts), never as the plain recipe on the winning clock`);
  }
  const at = o.at ?? records.selection?.at;
  if (at === undefined) throw new EngineRulesError(`step5bArms: ${windowRefusal(id, records) ?? id}`);
  const lift = o.lift ?? STEP7_ON_L_BUILT;
  const clock = clockOfGrid(at);
  const petitions: StampPetitions = o.petitions ?? {};
  const base = { id: def.id, what: def.what, clock: at.shape === "S" ? ({ kind: "S", window: true } as const) : ({ kind: "L", R: at.R } as const), patchSets: ["HALF", "FOLLOWS"] as const, seedSet: SEED_SET_1, role: def.role, pricing: false, ...(def.base === undefined ? {} : { base: def.base }), graded: [...def.graded], reported: [...def.reported] };
  if (def.kind === "S6") {
    const r = def.recipe6!;
    if (r.kind !== "league") throw new Error(`step5bArms: ${id}: the bench is not re-played at the second grading (no rusher wins a rep there, AM-13)`);
    const outs: OutsOptions = o.outs ?? RECOMMENDED_OUTS_OPTIONS;
    const tunables = o.tree === undefined ? step6Bundle(outsBlockOf(r.parts, outs), clock) : o.tree.s6(outsBlockOf(r.parts, outs), def);
    checkStamp(tunables, S6R, `arm ${id}`, petitions);
    const digest = overlayDigestOf(tunables);
    const stamped = tunables.engineRules?.overlayDigest;
    return Object.freeze({
      ...base,
      rules: S6R,
      tunables,
      digest,
      ...(stamped === undefined ? {} : { overlayDigest: stamped }),
      tunablesDigest: stableDigest(tunables),
      patches: Object.freeze([...(POCKET_1_S5A_LEAVES ?? [])]),
      step6: r,
      outsOptions: Object.freeze({ ...outs }),
      ratingOverridesDigest: ratingOverridesDigest(r.ratings),
      mirror: r.mirror === true,
      at,
      foldId: def.foldId,
    } as unknown as Step6WindowArm);
  }
  const r = def.recipe7!;
  const feel = o.feel ?? RECOMMENDED_FEEL_OPTIONS;
  const targets = o.targets ?? recordedStep7Targets();
  const twin = step7ArmDef(def.foldId)!;
  const under = step7ArmRefusal(twin.id, petitions, feel, targets);
  if (under !== undefined) throw new EngineRulesError(`step5bArms: ${id} is ${twin.id}'s tree at the winning clock, and ${under}`);
  const played = r.feel === undefined ? undefined : feelAnswersOf(r, feel);
  const blocks = step7BlocksOf(r, played, targets);
  const tunables = o.tree === undefined ? step7Bundle(blocks, clock, { STEP7_ON_L: lift }) : o.tree.s7(blocks);
  checkStamp(tunables, S7R, `arm ${id}`, { ...petitions, STEP7_ON_L: lift });
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...base,
    rules: S7R,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    patches: Object.freeze([...(POCKET_1_S5A_LEAVES ?? [])]),
    step7: r,
    ...(played === undefined ? {} : { feelOptions: played }),
    ratingOverridesDigest: ratingOverridesDigest(r.ratings),
    mirror: r.mirror === true,
    at,
    foldId: def.foldId,
  } as unknown as Step7WindowArm);
}

/** An arm's identity: its rules name, dials, rating overrides and mirror (as `step6KeyOf` reads). */
const keyOf = (a: Arm & { readonly ratingOverridesDigest?: string; readonly mirror?: boolean }): string => `${a.rules} ${a.digest} ${a.ratingOverridesDigest ?? "none"} ${a.mirror === true ? "mirrored" : "as called"}`;

/**
 * Every second-grading arm the answers play, built at `at`, each distinct by (rules, dials, ratings, mirror)
 * among themselves (JF10W and JF11W are left out unless the feel answers are TWO_JUDGMENTS: the answer is
 * ONE_RATING, K.17 item 1, so they never play). `skip` names ids to leave out (a test builds the L-capable half).
 */
export function buildWindowArms(o: BuildOptions & { readonly records?: Step5Records; readonly at?: Step5Grid; readonly skip?: readonly string[] } = {}): ReadonlyMap<string, Step6WindowArm | Step7WindowArm> {
  const feel = o.feel ?? RECOMMENDED_FEEL_OPTIONS;
  const out = new Map<string, Step6WindowArm | Step7WindowArm>();
  for (const d of windowDefs()) {
    if (o.skip?.includes(d.id) === true) continue;
    const under = d.recipe7?.onlyUnder;
    if (under !== undefined && !Object.entries(under).every(([k, v]) => feel[k as keyof FeelOptions] === v)) continue;
    out.set(d.id, buildWindowArm(d.id, o));
  }
  for (const a of out.values()) {
    const seen = [...out.values()].find((b) => b !== a && keyOf(b as never) === keyOf(a as never));
    if (seen !== undefined) throw new Error(`step5bArms: ${a.id} and ${seen.id} have the same rules ${a.rules}, the same dials ${a.digest}, the same ratings and the same mirror; every second-grading arm is distinct by (rules name, dials, ratings, mirror)`);
  }
  return out;
}
