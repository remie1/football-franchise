/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT: THE ARMS (R50; AM-27).
 *
 * Nine arms, every one on both leagues and both seed sets:
 *
 *  - **Q0** `pocket-1.s7l` as named.
 *  - **Q1** `pocket-1.s7l`'s tree with the whole judgment block (`pocket.judgment`): pocketFeel around 60 (piece 1), the
 *    throwaway appeal on decisionMaking at the fitted base (piece 2) and the hold at the clock's end (piece 3). Once the
 *    build is named (`pocket-1.s7j`, in `ENGINE_RULES`), Q1 and the probes play the named bundle; the fit, which tries
 *    other bases, and R-1's check build the same dials themselves (`judgmentBundle`, stamped `pocket-1.s7`).
 *  - **Q2** Q1 without piece 1. **Q3** Q1 without piece 3. **Q4** Q1 with today's appeal terms at the same fitted base.
 *  - **P50, P90, D50, D90** Q1 with every quarterback's `pocketFeel` (P) or `decisionMaking` (D) set to 50 or 90: every
 *    player listed at QB on every roster (`ALL_QB`), nothing else changed.
 *
 * A built arm reads as a step-7 arm (`playStep7Arm` takes it with `foldId` JF's), as the second grading's W arms do.
 */
import { stableDigest } from "../harness/digest.js";
import { ratingOverridesDigest, type RatingOverride } from "./ratingOverride.js";
import { ENGINE_RULES, judgmentBundle, JUDGMENT_FEEL, overlayDigestOf, POCKET_1_S7_RULES, POCKET_1_S7L_RULES, rulesTunables, type JudgmentBlock, type StampedRules } from "./rules.js";
import type { PlayableArm } from "./step7.js";
import type { Step7Arm } from "./arms.js";
import { buildT6Arm, type T6Options } from "./t6Arms.js";

export const JUDGMENT_ARM_IDS = Object.freeze(["Q0", "Q1", "Q2", "Q3", "Q4", "P50", "P90", "D50", "D90"] as const);
export type JudgmentArmId = (typeof JUDGMENT_ARM_IDS)[number];
/** The arms R-1 plays (R50). */
export const JUDGMENT_DIGEST_ARM_IDS = Object.freeze(["Q0", "Q1", "Q2", "Q3", "Q4"] as const satisfies readonly JudgmentArmId[]);
/** The name R45 gives the build, named in phase C2. */
export const JUDGMENT_RULES = "pocket-1.s7j";

export const isJudgmentArmId = (v: string): v is JudgmentArmId => (JUDGMENT_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s7j` (`ENGINE_RULES`). */
export const judgmentNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(JUDGMENT_RULES);

export const JUDGMENT_PROBES = Object.freeze({
  P50: { attr: "pocketFeel", value: 50 },
  P90: { attr: "pocketFeel", value: 90 },
  D50: { attr: "decisionMaking", value: 50 },
  D90: { attr: "decisionMaking", value: 90 },
} as const);

export function probeOverrideOf(id: JudgmentArmId): RatingOverride | undefined {
  const p = (JUDGMENT_PROBES as Partial<Record<JudgmentArmId, { readonly attr: string; readonly value: number }>>)[id];
  return p === undefined ? undefined : { attr: p.attr, target: { kind: "ROLE", role: "ALL_QB", side: "BOTH" }, change: { op: "SET", value: p.value } };
}

/** The arm's judgment block at the fitted base; Q0 carries none. */
export function judgmentBlockOf(id: JudgmentArmId, base: number): JudgmentBlock | undefined {
  if (id === "Q0") return undefined;
  if (!Number.isFinite(base)) throw new RangeError(`judgment arms: the throwaway base must be a finite number, got ${String(base)}`);
  return {
    ...(id === "Q2" ? {} : { feel: { ...JUDGMENT_FEEL } }),
    throwaway: { base, terms: id === "Q4" ? "TODAYS" : "JUDGMENT" },
    ...(id === "Q3" ? {} : { holdAtClockEnd: true }),
  };
}

export type JudgmentArm = PlayableArm & { readonly step7: Step7Arm["step7"]; readonly tunables: Step7Arm["tunables"]; readonly rules: StampedRules };

export interface JudgmentArmOptions {
  /** The owner's step-7 and step-6 answers, as the second grading's arms read them (`preflightStep5b`). */
  readonly feel?: T6Options["feel"];
  readonly outs?: T6Options["outs"];
  /**
   * The fit: Q1 and the probes stay on the harness's own bundle at any base, never the named build, whose base is the
   * fitted one alone (CHOSEN, phase C2).
   */
  readonly harness?: boolean;
}

/** One arm. `base` is the fitted throwaway base, read by every arm but Q0. */
export function buildJudgmentArm(id: JudgmentArmId, base: number | null, o: JudgmentArmOptions = {}): JudgmentArm {
  if (!isJudgmentArmId(id)) throw new RangeError(`judgment arms: ${String(id)} is not an arm (${JUDGMENT_ARM_IDS.join(", ")})`);
  const jfw = buildT6Arm("JFW", { ...(o.feel === undefined ? {} : { feel: o.feel }), ...(o.outs === undefined ? {} : { outs: o.outs }) }) as unknown as Step7Arm;
  let rules: StampedRules;
  let tunables: Step7Arm["tunables"];
  if (id === "Q0") {
    rules = POCKET_1_S7L_RULES;
    tunables = rulesTunables(POCKET_1_S7L_RULES);
  } else {
    if (base === null) throw new Error(`judgment arms: ${id} reads the fitted throwaway base, and no fit is recorded`);
    const block = judgmentBlockOf(id, base)!;
    const named = o.harness !== true && judgmentNamed() && (id === "Q1" || probeOverrideOf(id) !== undefined);
    if (named) {
      rules = JUDGMENT_RULES as StampedRules;
      tunables = rulesTunables(rules);
      if (stableDigest(tunables.pocket.judgment) !== stableDigest(block)) {
        throw new Error(`judgment arms: ${JUDGMENT_RULES}'s judgment block ${JSON.stringify(tunables.pocket.judgment)} is not the fitted one ${JSON.stringify(block)}`);
      }
    } else {
      rules = POCKET_1_S7_RULES;
      tunables = judgmentBundle(block);
    }
  }
  const override = probeOverrideOf(id);
  const step7 = override === undefined ? jfw.step7 : { ...jfw.step7, ratings: [override] };
  const digest = overlayDigestOf(tunables);
  const { base: _base, overlayDigest: _overlay, ...rest } = jfw as unknown as Record<string, unknown>;
  void _base;
  void _overlay;
  const stamped = tunables.engineRules?.overlayDigest;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-27's ${id}`,
    graded: [],
    reported: [],
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
    step7,
    ratingOverridesDigest: ratingOverridesDigest(step7.ratings),
    foldId: "JF",
  }) as unknown as JudgmentArm;
}
