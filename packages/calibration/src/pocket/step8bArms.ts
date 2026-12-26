/**
 * ADR-089 STEP 8b, THE SITUATION TERM: THE ARMS (M.22 R66 to R68; AM-29).
 *
 *  - **V0** `pocket-1.s8a` as named.
 *  - **V1** the sticks piece at the three throwaway places only. **V2** the sticks piece in the count only. **V3** the
 *    end of a half and behind late at all four places. **V4** the sticks piece at all four places. **V5** the whole rule
 *    at all four places. V1 to V5 play the harness's own bundle (`situationTermBundle`, stamped `pocket-1.s7`, as step
 *    8a's arms are); V5 does so until the build is named (`pocket-1.s8b`), and then plays the named bundle.
 *
 * Every arm keeps the block's cap, slope and league mix (R67), and zeroes what it does not test. A built arm is the
 * judgment's Q1 arm (a step-7 arm, `foldId` JF) with its rules and tunables replaced, so step 7's proofs read it.
 */
import { stableDigest } from "../harness/digest.js";
import { buildJudgmentArm, type JudgmentArm, type JudgmentArmOptions } from "./judgmentArms.js";
import {
  ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, POCKET_1_S7J_THROWAWAY_BASE, POCKET_1_S8A_RULES, rulesTunables, situationTermBundle,
  type SituationTermBlock, type StampedRules,
} from "./rules.js";

export const STEP8B_ARM_IDS = Object.freeze(["V0", "V1", "V2", "V3", "V4", "V5"] as const);
export type Step8bArmId = (typeof STEP8B_ARM_IDS)[number];
/** The name R68 gives V5, once R-1 has played it. */
export const STEP8B_RULES = "pocket-1.s8b";

export const isStep8bArmId = (v: string): v is Step8bArmId => (STEP8B_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s8b` (`ENGINE_RULES`). */
export const step8bNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(STEP8B_RULES);

/** The yards to go at which the sticks piece is whole (R66). */
export const SITUATION_DISTANCE_CAP = 10;
/** The league's mix the term is centered on (R67: V0, the generated league, seed set 1). */
export const SITUATION_MIX = Object.freeze({ sticksFactor: 0.218, halfEnd: 0.1445, trailingLate: 0.074 });
/** The THROWAWAY appeal's fall a second of `s` (R66). */
export const SITUATION_POINTS_PER_SECOND = 16;
/** R66's starting weights, fitted at step 10. */
export const SITUATION_WEIGHTS = Object.freeze({ sticks: 0.6, halfEnd: -0.35, trailingLate: 0.1 });

const termBlock = (
  weights: SituationTermBlock["weights"],
  places: SituationTermBlock["places"],
): SituationTermBlock =>
  Object.freeze({
    weights: Object.freeze({ ...weights }),
    distanceCap: SITUATION_DISTANCE_CAP,
    mix: SITUATION_MIX,
    places: Object.freeze({ ...places }),
    pointsPerSecond: SITUATION_POINTS_PER_SECOND,
  });

const EVERY_PLACE = { count: true, mustAct: true, contact: true, deadline: true } as const;
const THROWAWAY_PLACES = { count: false, mustAct: true, contact: true, deadline: true } as const;
const COUNT_ONLY = { count: true, mustAct: false, contact: false, deadline: false } as const;
const STICKS = { sticks: SITUATION_WEIGHTS.sticks, halfEnd: 0, trailingLate: 0 } as const;
const LATE = { sticks: 0, halfEnd: SITUATION_WEIGHTS.halfEnd, trailingLate: SITUATION_WEIGHTS.trailingLate } as const;

/** Each arm's block; V0 carries none. */
export const STEP8B_TERMS: Readonly<Record<Step8bArmId, SituationTermBlock | undefined>> = Object.freeze({
  V0: undefined,
  V1: termBlock(STICKS, THROWAWAY_PLACES),
  V2: termBlock(STICKS, COUNT_ONLY),
  V3: termBlock(LATE, EVERY_PLACE),
  V4: termBlock(STICKS, EVERY_PLACE),
  V5: termBlock(SITUATION_WEIGHTS, EVERY_PLACE),
});

export type Step8bArm = JudgmentArm;

export interface Step8bArmOptions extends Pick<JudgmentArmOptions, "feel" | "outs"> {
  /** R-1's check: V5 on the harness's own bundle even once the build is named. */
  readonly harness?: boolean;
}

export function buildStep8bArm(id: Step8bArmId, o: Step8bArmOptions = {}): Step8bArm {
  if (!isStep8bArmId(id)) throw new RangeError(`step 8b's arms: ${String(id)} is not an arm (${STEP8B_ARM_IDS.join(", ")})`);
  const q1 = buildJudgmentArm("Q1", POCKET_1_S7J_THROWAWAY_BASE, { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }) });
  const term = STEP8B_TERMS[id];
  let rules: StampedRules;
  let tunables: Step8bArm["tunables"];
  if (term === undefined) {
    rules = POCKET_1_S8A_RULES;
    tunables = rulesTunables(POCKET_1_S8A_RULES);
  } else if (id === "V5" && o.harness !== true && step8bNamed()) {
    rules = STEP8B_RULES as StampedRules;
    tunables = rulesTunables(rules);
    if (stableDigest(tunables.pocket.situation) !== stableDigest(term)) {
      throw new Error(`step 8b's arms: ${STEP8B_RULES}'s block ${JSON.stringify(tunables.pocket.situation)} is not V5's ${JSON.stringify(term)}`);
    }
  } else {
    rules = POCKET_1_S7_RULES;
    tunables = situationTermBundle(term);
  }
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = q1 as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-29's ${id}`,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as Step8bArm;
}
