/**
 * THE pocket-1.s7 STREAM PINS (ADR-089 step 7, R-2; step-7 plan §8.2, §10.1 item 15).
 *
 * `POCKET_1_S7_DIGEST` (recorded at step 7's bundle-record commit) pins the dials of `pocket-1.s7`, not the code that plays them. These pins
 * will hold the code: the golden 50 games a league (`goldenGames`, caller v7) played under the 23
 * configurations R-1 names (`S7_PIN_ARM_IDS`, plan §8.2, CHOSEN):
 *
 *  - every distinct tree: J0, J1 to J10, JF, JFE, JFT, JF1, JF2 and JF3;
 *  - the mirrored arms J0M and JFM;
 *  - the new bench's two trees, JB0 and JBH (JBP and JBPH share their trees, with the poised
 *    passer);
 *  - one probe for each new override kind: J24, the trait grant, and JF5, the first override of
 *    `pocketFeel`.
 *
 * Under COUNT JF3 drops (it is played only under CALL); under two judgments JF11 joins (Awareness on
 * `:box`); `s7PinArmIdsUnder` gives the list under the owner's answers. Each arm is built as the
 * step-7 harness builds it (`buildStep7Arms`) and played with its probes' rating overrides and its
 * mirror, and folded as the step-6 pins fold them (`s6Pins.ts`).
 *
 * **Not recorded in this build.** R-1 plays no arm before the lift (the step-7 gate refuses), so
 * `POCKET_1_S7_PINS` is `undefined` and `POCKET_1_S7_PINS_MEASURED_AT` is unset: they are recorded in
 * a named commit after R-1 has run in two processes whose outputs are byte-identical (plan §8.2 R-2,
 * §10.1 item 15), and after merge they are never re-recorded under `pocket-1.s7` (the rule of
 * `s1Pins.ts` to `s6Pins.ts`). Until then the pin test asserts that the list is the plan's, that
 * the arms are all arms of step 7 and that the pins are absent, and the gate's item 6
 * (`POCKET_1_S7_DIGEST`) is the other thing that waits on the same run.
 */
import type { CallerVersion } from "../caller/anticipate.js";
import type { StripEntry } from "./golden.js";
import type { S1PinArm, S1PinStamp } from "./s1Pins.js";

/** What the s7 pins strip before digesting: nothing (the snap picture held, as in the s3 to s6 pins). */
export const POCKET_1_S7_PIN_STRIP: readonly StripEntry[] = Object.freeze([]);

/**
 * The 23 configurations R-1 plays on the golden 50 a league and R-2 pins (plan §8.2), under the
 * recommended answers (ONE_RATING, CALL, TO_THE_TENTH): J0 first, then the part-alone arms and the
 * information arms, JF and the second half's trees, the two mirrored arms, the bench's two trees and
 * the two probes of a new override kind.
 */
export const S7_PIN_ARM_IDS = Object.freeze([
  "J0", "J1", "J2", "J3", "J4", "J5", "J6", "J7", "J8", "J9", "J10",
  "JF", "JFE", "JFT", "JF1", "JF2", "JF3",
  "J0M", "JFM",
  "JB0", "JBH",
  "J24", "JF5",
] as const);
export type S7PinArmId = (typeof S7_PIN_ARM_IDS)[number];

/** The pin arms the owner's answers play: JF3 only under CALL (R-1 drops it under COUNT), and JF11 joins under two judgments. */
export function s7PinArmIdsUnder(options: { readonly tackleBox: string; readonly grounding: string }): readonly (S7PinArmId | "JF11")[] {
  return [...S7_PIN_ARM_IDS.filter((id) => id !== "JF3" || options.grounding === "CALL"), ...(options.tackleBox === "TWO_JUDGMENTS" ? (["JF11"] as const) : [])];
}

/** One arm's stamp as R-1 writes it: step 1's, with the rating overrides' digest, the mirror and the bench's passer. */
export interface S7PinStamp extends S1PinStamp {
  readonly ratingOverridesDigest: string;
  readonly mirror: boolean;
  /** The bench's passer (JB0, JBH); absent on the league. */
  readonly passer?: string;
}

export interface S7PinArm extends Omit<S1PinArm, "stamp"> {
  readonly stamp: S7PinStamp;
}

export interface S7Pins {
  readonly rules: "pocket-1.s7";
  readonly caller: CallerVersion;
  readonly measuredAt: string;
  readonly node: string;
  readonly arms: Readonly<Record<S7PinArmId, S7PinArm>>;
}

/** The tree the pins were measured at: unset until R-1 has run (see the header). */
export const POCKET_1_S7_PINS_MEASURED_AT = undefined as string | undefined;

/** R-2's pins: unset until R-1 has run (see the header). */
export const POCKET_1_S7_PINS = undefined as S7Pins | undefined;
