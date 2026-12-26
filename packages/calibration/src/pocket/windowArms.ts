/**
 * ADR-089 THE THROWING-WINDOW STEP: THE ARMS (M.25 R74, M.29 R85 to R87; AM-31).
 *
 *  - **Z0** `pocket-1.s9` as named.
 *  - **Z1** part 1 alone: the read sees a window as it is (match-engine.md §8.4's term off the read).
 *  - **Z2** part 2 alone: that term where the ball is contested.
 *  - **Z3** parts 1 and 2.
 *  - **Z4** parts 1 to 3 (the sticks count on third and fourth down), the owner's choice.
 *
 * Z1 to Z4 play the harness's own bundle (`windowBundle`, stamped `pocket-1.s7`). Z4 is named `pocket-1.s9w` once the
 * owner's contracts edit P33 has landed (R86, R87); until then this build names nothing. A built arm is step 9's Y2 arm
 * with its rules and tunables replaced.
 */
import { stableDigest } from "../harness/digest.js";
import { ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, rulesTunables, windowBundle, type StampedRules, type WindowBlock } from "./rules.js";
import { buildStep9Arm, type Step9Arm, type Step9ArmOptions } from "./step9Arms.js";

export const WINDOW_ARM_IDS = Object.freeze(["Z0", "Z1", "Z2", "Z3", "Z4"] as const);
export type WindowArmId = (typeof WINDOW_ARM_IDS)[number];
/** The name R87 gives Z4, once P33 has landed and R-1 has played it. */
export const WINDOW_RULES = "pocket-1.s9w";
/** The owner's choice (M.25 R74): all three parts. */
export const WINDOW_NAMED_ARM: WindowArmId = "Z4";

export const isWindowArmId = (v: string): v is WindowArmId => (WINDOW_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s9w` (`ENGINE_RULES`). */
export const windowNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(WINDOW_RULES);

const block = (readTerm: boolean, contestTerm: boolean, sticks: boolean): WindowBlock =>
  Object.freeze({
    read: Object.freeze({ windowTerm: readTerm }),
    contest: Object.freeze({ windowTerm: contestTerm, tightLine: 50 }),
    sticks: Object.freeze({ on: sticks, perYard: 2, cap: 20 }),
  });

/** Each arm's block; Z0 carries none. `read.windowTerm` false is part 1. */
export const WINDOW_BLOCKS: Readonly<Record<WindowArmId, WindowBlock | undefined>> = Object.freeze({
  Z0: undefined,
  Z1: block(false, false, false),
  Z2: block(true, true, false),
  Z3: block(false, true, false),
  Z4: block(false, true, true),
});

export type WindowArm = Step9Arm;

export interface WindowArmOptions extends Pick<Step9ArmOptions, "feel" | "outs"> {
  /** R-1's check: the named arm on the harness's own bundle even once the build is named. */
  readonly harness?: boolean;
}

export function buildWindowArm(id: WindowArmId, o: WindowArmOptions = {}): WindowArm {
  if (!isWindowArmId(id)) throw new RangeError(`the throwing-window arms: ${String(id)} is not an arm (${WINDOW_ARM_IDS.join(", ")})`);
  const base = buildStep9Arm("Y2", { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }) });
  const window = WINDOW_BLOCKS[id];
  let rules: StampedRules = base.rules;
  let tunables: WindowArm["tunables"] = base.tunables;
  if (window !== undefined) {
    if (id === WINDOW_NAMED_ARM && o.harness !== true && windowNamed()) {
      rules = WINDOW_RULES as StampedRules;
      tunables = rulesTunables(rules);
      if (stableDigest(tunables.pocket.window) !== stableDigest(window)) {
        throw new Error(`the throwing-window arms: ${WINDOW_RULES}'s block ${JSON.stringify(tunables.pocket.window)} is not ${id}'s ${JSON.stringify(window)}`);
      }
    } else {
      rules = POCKET_1_S7_RULES;
      tunables = windowBundle(window);
    }
  }
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = base as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-31's ${id}`,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as WindowArm;
}
