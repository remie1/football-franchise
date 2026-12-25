/**
 * Steps 6 and 7's arms' trees on the block clock, for the readers' tests on constructed streams. The
 * harness's own builders for these arms run the sudden clock, which was deleted (ADR-089 M.12), so the
 * tests build the same recipes on shape L at R = 6. Built, never played.
 */
import type { Tunables } from "@ff/engine";
import { armById, armDefById, buildArm, feelAnswersOf, type Arm, type ArmId, step6ArmDef, step7ArmDef, step7BlocksOf, type Step6ArmId, type Step7ArmId } from "../src/pocket/arms.js";
import {
  outsBlockOf,
  POCKET_1_S3_CLIMB_LANE,
  POCKET_1_S3_FREE_RUN,
  POCKET_1_S3_LATE_BLOCK,
  POCKET_1_S4_CONTACT,
  POCKET_1_S4_MOTION,
  recordedStep7Targets,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  step5OverlayAt,
  step6Bundle,
  step6OverlayAt,
  step7Bundle,
  type FeelOptions,
  type OutsOptions,
  type PocketOverlay,
  type Step7Targets,
} from "../src/pocket/rules.js";

export const L6_CLOCK = Object.freeze({ repClock: Object.freeze({ fullExpressionSeconds: 6 }) });

export function step6LTreeOf(id: Step6ArmId, outs: OutsOptions = RECOMMENDED_OUTS_OPTIONS): Tunables {
  const r = step6ArmDef(id)!.step6;
  // H2L and HB2L play the other scramble start; a bench arm's outs block is read off the same tree.
  const other = outs.scrambleStart === "EVERY_RUN" ? "ZERO_GAIN_ONLY" : "EVERY_RUN";
  return step6Bundle(outsBlockOf(r.parts, r.otherStart === true ? { ...outs, scrambleStart: other } : outs), L6_CLOCK);
}

export function step7LTreeOf(id: Step7ArmId, targets: Step7Targets = recordedStep7Targets(), feel: FeelOptions = RECOMMENDED_FEEL_OPTIONS): Tunables {
  const r = step7ArmDef(id)!.step7;
  const played = r.feel === undefined ? undefined : feelAnswersOf(r, feel);
  return step7Bundle(step7BlocksOf(r, played, targets), L6_CLOCK, { STEP7_ON_L: true });
}

/** The recorded step overlays' content without the sudden clock: the block clock at R = 6 in its place. */
/** Frozen at every depth, as the recorded overlays are. */
function frozen<T>(v: T): T {
  if (typeof v === "object" && v !== null) {
    for (const x of Object.values(v as object)) frozen(x);
    Object.freeze(v);
  }
  return v;
}

export const APPROACH = Object.freeze({ pushMinMargin: 1, pushMaxMargin: 14 });
export const S1_L_OVERLAY: PocketOverlay = frozen<PocketOverlay>({ ...L6_CLOCK, approach: APPROACH });
export const S3_L_OVERLAY: PocketOverlay = frozen<PocketOverlay>({
  ...S1_L_OVERLAY,
  blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK },
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE },
});
export const S4_L_OVERLAY: PocketOverlay = frozen<PocketOverlay>({
  ...S3_L_OVERLAY,
  pocket: { climbLane: POCKET_1_S3_CLIMB_LANE, contact: POCKET_1_S4_CONTACT },
  throwExec: { motion: POCKET_1_S4_MOTION },
});
export const S5A_L_OVERLAY: PocketOverlay = step5OverlayAt(L6_CLOCK);
export const S6_L_OVERLAY: PocketOverlay = step6OverlayAt(L6_CLOCK);

/** A step 1 to 4 arm's recipe rebuilt on the block clock at R = 6 (the arm itself runs the sudden clock and is not built). */
export function lArm(id: ArmId): Arm {
  return buildArm({ ...armDefById(id), clock: { kind: "L", R: 6 } });
}

/**
 * Whether this build plays the arm: false for an arm on the sudden clock, which was deleted
 * (ADR-089 M.12). Any other refusal is thrown.
 */
export function playsOnBlockClock(id: ArmId): boolean {
  try {
    armById(id);
    return true;
  } catch (e) {
    if (e instanceof Error && e.message.includes("runs shape S")) return false;
    throw e;
  }
}
