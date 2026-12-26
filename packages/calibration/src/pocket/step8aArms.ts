/**
 * ADR-089 STEP 8a, THE TWO SITUATION FIXES: THE ARMS (M.20 R58, R59; AM-28).
 *
 *  - **U0** `pocket-1.s7j` as named.
 *  - **U1** the base with the two-minute fix alone. **U2** the base with the goal-to-go fix alone. **U3** the base
 *    with both. Each states both leaves of `game.situationFixes`. U1 and U2 play the harness's own bundle
 *    (`situationBundle`, stamped `pocket-1.s7`, as the judgment's arms are); U3 does too until the build is named
 *    (`pocket-1.s8a`), and then plays the named bundle, as the judgment's Q1 does.
 *
 * A built arm is the judgment's Q1 arm (a step-7 arm, `foldId` JF) with its rules and tunables replaced, so step 7's
 * proofs read it.
 */
import { stableDigest } from "../harness/digest.js";
import { buildJudgmentArm, type JudgmentArm, type JudgmentArmOptions } from "./judgmentArms.js";
import {
  ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, POCKET_1_S7J_RULES, POCKET_1_S7J_THROWAWAY_BASE, rulesTunables, situationBundle,
  type SituationFixesBlock, type StampedRules,
} from "./rules.js";

export const STEP8A_ARM_IDS = Object.freeze(["U0", "U1", "U2", "U3"] as const);
export type Step8aArmId = (typeof STEP8A_ARM_IDS)[number];
/** The name R58 gives U3, once R-1 has played it. */
export const STEP8A_RULES = "pocket-1.s8a";

export const isStep8aArmId = (v: string): v is Step8aArmId => (STEP8A_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s8a` (`ENGINE_RULES`). */
export const step8aNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(STEP8A_RULES);

/** Each arm's block; U0 carries none. */
export const STEP8A_FIXES: Readonly<Record<Step8aArmId, SituationFixesBlock | undefined>> = Object.freeze({
  U0: undefined,
  U1: Object.freeze({ twoMinuteOnHalves: true, goalToGo: false }),
  U2: Object.freeze({ twoMinuteOnHalves: false, goalToGo: true }),
  U3: Object.freeze({ twoMinuteOnHalves: true, goalToGo: true }),
});

export type Step8aArm = JudgmentArm;

export interface Step8aArmOptions extends Pick<JudgmentArmOptions, "feel" | "outs"> {
  /** R-1's check: U3 on the harness's own bundle even once the build is named. */
  readonly harness?: boolean;
}

export function buildStep8aArm(id: Step8aArmId, o: Step8aArmOptions = {}): Step8aArm {
  if (!isStep8aArmId(id)) throw new RangeError(`step 8a's arms: ${String(id)} is not an arm (${STEP8A_ARM_IDS.join(", ")})`);
  const q1 = buildJudgmentArm("Q1", POCKET_1_S7J_THROWAWAY_BASE, { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }) });
  const fixes = STEP8A_FIXES[id];
  let rules: StampedRules;
  let tunables: Step8aArm["tunables"];
  if (fixes === undefined) {
    rules = POCKET_1_S7J_RULES;
    tunables = rulesTunables(POCKET_1_S7J_RULES);
  } else if (id === "U3" && o.harness !== true && step8aNamed()) {
    rules = STEP8A_RULES as StampedRules;
    tunables = rulesTunables(rules);
    if (stableDigest(tunables.game.situationFixes) !== stableDigest(fixes)) {
      throw new Error(`step 8a's arms: ${STEP8A_RULES}'s block ${JSON.stringify(tunables.game.situationFixes)} is not U3's ${JSON.stringify(fixes)}`);
    }
  } else {
    rules = POCKET_1_S7_RULES;
    tunables = situationBundle(fixes);
  }
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = q1 as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-28's ${id}`,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as Step8aArm;
}
