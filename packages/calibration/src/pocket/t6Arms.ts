/**
 * ADR-089 THE SECOND GRADING AT T6: THE ARMS' TREES (M.12 readings R29 to R31; AM-25). Harness-only.
 *
 * T6 is AM-24's winner (M.11, R28): shape L at R = 6 with the distance build. It is JF's tree with every piece on, built
 * by `buildTuneArm("T6", fittedTune(readTuneFits()), { R: 6 })`. R30 puts those dials on each base "as far as its own
 * blocks allow under the engine's closed sets, and no further":
 *
 *  - **F0** (`pocket-1.s5b`): `pocket-1.s5a`'s parts on T6's clock, with the places (`qb`, `pile`, `run`) and the push.
 *    Not the felt pressure, the cone or giving ground.
 *  - **H0W**: `pocket-1.s6`'s parts, F0's and giving ground (which needs the outs block). H13W to H15W and H0MW are their
 *    step-6 arms' parts on these dials.
 *  - **H7W to H12W** (M.12 R34): each is F5 with one part alone at step 6, so its base at T6 is F0 and it carries F0's
 *    places with no giving ground, plus its own part.
 *  - **Step 7's W arms**: H0W's dials, plus the felt pressure (`feltStart` PACE with the fitted extra yards and felt
 *    seconds) and the cone at F1's base, on the arms whose own blocks allow them: the sight block's registration LOOKS
 *    (which both need). J2W, J2RW (the alarm alone, FIRST_LOOK) and J10W (ONE_ROLL) carry neither. CHOSEN: no sight
 *    block or registration is added to an arm to make room for a piece.
 *  - **JFW** is T6's own tree; its tunables equal T6's.
 *
 * The dials come from the tune round's two recorded fits and `TUNE_CONE_FREE_BASE`; nothing is retyped. R-9's twin (R31)
 * is T3 to T10 again with no cache (`SECOND_TWIN_IDS`, played by the second pass).
 */
import type { Tunables } from "@ff/engine";
import { stableDigest } from "../harness/digest.js";
import { buildStep5Arm, recordedStep5, step5ArmDef, type Step5Grid } from "./arms.js";
import { coneAt, placesOf, TUNE_GRID_IDS } from "./distanceArms.js";
import { step6Bundle, step7Bundle, type PocketOuts, type PocketPlaces, type Step7Blocks } from "./rules.js";
import { buildWindowArm, clockOfGrid, windowDefs, type BuildOptions, type Step6WindowArm, type Step7WindowArm, type WindowDef, type WindowTree } from "./step5bArms.js";
import { buildTuneArm, fittedTune, readTuneFits, TUNE_CONE_FREE_BASE, tuneClockOf, type TuneFits } from "./step5bTune.js";

/** The tune round's winner (M.11, R28): `reports/adr-089-step5b.tune.json` `pick.winner`. */
export const T6_ARM_ID = "T6";
/** R-9's twin (M.12 R31): the grid that selected T6, played again with no cache at the selection commit. */
export const SECOND_TWIN_IDS: readonly string[] = TUNE_GRID_IDS;

export interface T6Dials {
  readonly R: number;
  readonly coneFreeBase: number;
  readonly extraYards: number;
  readonly pressureFeltSeconds: number;
}

/** T6's dials from the recorded fits. */
export function t6Dials(fits: TuneFits = readTuneFits()): T6Dials {
  const R = tuneClockOf(T6_ARM_ID);
  if (R === undefined) throw new Error(`t6Arms: ${T6_ARM_ID} has no clock`);
  return Object.freeze({ R, coneFreeBase: TUNE_CONE_FREE_BASE, ...fittedTune(fits) });
}

/** T6 itself, as the tune round built it. */
export function t6Arm(fits: TuneFits = readTuneFits()) {
  const dials = t6Dials(fits);
  return buildTuneArm(T6_ARM_ID, fittedTune(fits), { R: dials.R });
}

const clockAt = (d: T6Dials): Step5Grid => ({ shape: "L", R: d.R });

/** T6's places as step 6's arms carry them: every piece but the felt pressure. */
export function places6(d: T6Dials): PocketPlaces {
  const { pressure: _pressure, ...rest } = placesOf("ALL", d.pressureFeltSeconds, { extraYards: d.extraYards });
  return Object.freeze(rest);
}

/** Step 7's blocks with T6's pieces on them, as far as they allow: the felt pressure and the cone need the registration LOOKS. */
export function t6BlocksOf(blocks: Step7Blocks, d: T6Dials): Step7Blocks {
  if (blocks.sight?.registration?.kind !== "LOOKS") return { ...blocks, places: places6(d) };
  return {
    ...blocks,
    sight: { ...blocks.sight, cone: coneAt(d.coneFreeBase) },
    places: placesOf("ALL", d.pressureFeltSeconds, { extraYards: d.extraYards }),
  };
}

/** T6's places as F0 carries them (and H7W to H12W, M.12 R34): no felt pressure and no giving ground. */
export function placesF0(d: T6Dials): PocketPlaces {
  const { giveGround: _giveGround, ...rest } = places6(d);
  return Object.freeze(rest);
}

/** Whether a step-6 W arm is built on F0 (M.12 R34): H7W to H12W, whose step-6 base was F5. H0W is F0's full build, not one of them. */
export const onF0 = (def: Pick<WindowDef, "id" | "base">): boolean => def.base === "F0" && def.id !== "H0W";

/** The trees the second grading's W arms are built on. */
export function t6Tree(d: T6Dials, lift: BuildOptions["lift"] = undefined): WindowTree {
  const clock = clockOfGrid(clockAt(d));
  return {
    s6: (outs: PocketOuts, def: WindowDef): Tunables => step6Bundle(outs, clock, onF0(def) ? placesF0(d) : places6(d)),
    s7: (blocks: Step7Blocks): Tunables => step7Bundle(t6BlocksOf(blocks, d), clock, lift === undefined ? {} : { STEP7_ON_L: lift }),
  };
}

export type T6Options = Omit<BuildOptions, "tree"> & { readonly fits?: TuneFits };

/** The second grading's winner-side ids: F0, then every W arm the recipes define. */
export const T6_ARM_IDS: readonly string[] = Object.freeze(["F0", ...windowDefs().map((d) => d.id)]);

/** F0 as the step-5 table builds it from the recorded selection (`pocket-1.s5b`'s bundle). */
export function buildF0() {
  const records = recordedStep5();
  const arm = buildStep5Arm(step5ArmDef("F0")!, records);
  return Object.freeze({ ...arm, at: records.selection!.at, foldId: "F0" });
}

export type T6Arm = ReturnType<typeof buildF0> | Step6WindowArm | Step7WindowArm;

/** One winner-side arm of the second grading (F0 or a W arm). */
export function buildT6Arm(id: string, o: T6Options = {}): T6Arm {
  if (id === "F0") return buildF0();
  const d = t6Dials(o.fits);
  return buildWindowArm(id, { ...o, at: clockAt(d), tree: t6Tree(d, o.lift) });
}

/**
 * Every winner-side arm the answers play (an arm that plays only under another answer, `onlyUnder`, is left out), each
 * distinct by (rules name, dials, rating overrides, mirror). `skip` names ids to leave out.
 */
export function buildT6Arms(o: T6Options & { readonly skip?: readonly string[] } = {}): ReadonlyMap<string, T6Arm> {
  const out = new Map<string, T6Arm>();
  const feel = o.feel;
  for (const id of T6_ARM_IDS) {
    if (o.skip?.includes(id) === true) continue;
    const under = windowDefs().find((x) => x.id === id)?.recipe7?.onlyUnder;
    if (under !== undefined && !Object.entries(under).every(([k, v]) => feel?.[k as keyof NonNullable<typeof feel>] === v)) continue;
    out.set(id, buildT6Arm(id, o));
  }
  const keys = new Map<string, string>();
  for (const [id, a] of out) {
    const extra = a as { readonly ratingOverridesDigest?: string; readonly mirror?: boolean };
    const key = stableDigest({ rules: a.rules, digest: a.digest, ratings: extra.ratingOverridesDigest ?? null, mirror: extra.mirror === true });
    const seen = keys.get(key);
    if (seen !== undefined) throw new Error(`t6Arms: ${id} and ${seen} have the same rules, dials, ratings and mirror`);
    keys.set(key, id);
  }
  return out;
}
