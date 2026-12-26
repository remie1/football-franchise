/**
 * ADR-089 STEP 9, THE SPARE BLOCKER'S HELP: THE ARMS (M.26 R77, R79; AM-30).
 *
 *  - **Y0** `pocket-1.s8b` as named.
 *  - **Y1** `pocket-1.s8b` with help on max protection plays (`MAX_PROTECT`, 7 or more in protection, divisor 2).
 *  - **Y2** the same with every spare blocker helping (`EVERY_SPARE`).
 *
 * Y1 and Y2 play the harness's own bundle (`protectionBundle`, stamped `pocket-1.s7`, as step 8b's arms are). Which of
 * them is named `pocket-1.s9` is the owner's pick (`STEP9_NAMED_ARM`, unset until it comes); once the build is named the
 * named arm plays the named bundle. A built arm is step 8b's V0 arm (a step-7 arm, `foldId` JF) with its rules and
 * tunables replaced, so step 7's proofs read it.
 */
import { stableDigest } from "../harness/digest.js";
import {
  ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, protectionBundle, rulesTunables, type ProtectionHelp, type StampedRules,
} from "./rules.js";
import { buildStep8bArm, type Step8bArm, type Step8bArmOptions } from "./step8bArms.js";

export const STEP9_ARM_IDS = Object.freeze(["Y0", "Y1", "Y2"] as const);
export type Step9ArmId = (typeof STEP9_ARM_IDS)[number];
/** The name R79 gives the owner's pick, once R-1 has played it. */
export const STEP9_RULES = "pocket-1.s9";
/** The owner's pick of Y1 or Y2 (R79); unset until the card is answered. */
export const STEP9_NAMED_ARM: Step9ArmId | undefined = undefined;

export const isStep9ArmId = (v: string): v is Step9ArmId => (STEP9_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s9` (`ENGINE_RULES`). */
export const step9Named = (): boolean => (ENGINE_RULES as readonly string[]).includes(STEP9_RULES);

const help = (scope: ProtectionHelp["scope"]): ProtectionHelp => Object.freeze({ scope, maxProtectMinBlockers: 7, divisor: 2 });

/** Each arm's help; Y0 carries none. */
export const STEP9_HELP: Readonly<Record<Step9ArmId, ProtectionHelp | undefined>> = Object.freeze({
  Y0: undefined,
  Y1: help("MAX_PROTECT"),
  Y2: help("EVERY_SPARE"),
});

export type Step9Arm = Step8bArm;

export interface Step9ArmOptions extends Pick<Step8bArmOptions, "feel" | "outs"> {
  /** R-1's check: the named arm on the harness's own bundle even once the build is named. */
  readonly harness?: boolean;
  /** Tests only (default `STEP9_NAMED_ARM`). */
  readonly named?: Step9ArmId;
}

export function buildStep9Arm(id: Step9ArmId, o: Step9ArmOptions = {}): Step9Arm {
  if (!isStep9ArmId(id)) throw new RangeError(`step 9's arms: ${String(id)} is not an arm (${STEP9_ARM_IDS.join(", ")})`);
  const base = buildStep8bArm("V5", { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }) });
  const block = STEP9_HELP[id];
  let rules: StampedRules = base.rules;
  let tunables: Step9Arm["tunables"] = base.tunables;
  if (block !== undefined) {
    if (id === (o.named ?? STEP9_NAMED_ARM) && o.harness !== true && step9Named()) {
      rules = STEP9_RULES as StampedRules;
      tunables = rulesTunables(rules);
      if (stableDigest(tunables.pocket.protection?.help) !== stableDigest(block)) {
        throw new Error(`step 9's arms: ${STEP9_RULES}'s help ${JSON.stringify(tunables.pocket.protection)} is not ${id}'s ${JSON.stringify(block)}`);
      }
    } else {
      rules = POCKET_1_S7_RULES;
      tunables = protectionBundle(block);
    }
  }
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = base as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-30's ${id}`,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as Step9Arm;
}
