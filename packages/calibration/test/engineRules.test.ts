/**
 * ADR-089 — THE ENGINE RULES NAME AND ITS BUNDLES (`src/pocket/rules.ts`; step 0's plan §4,
 * deviation O11; step 1's plan §3, §4, §7.2 items 1 and 11, §16.4; step 2's plan §1.2, §1.3, §1.8;
 * step 3's plan §2.1, §4.4).
 *
 *  1. This build has `legacy`, `pocket-1.s1`, `pocket-1.s2` and `pocket-1.s3`, and `legacy` is the default (§9:
 *     "main's default stays `legacy` until step 11's flip commit").
 *  2. A name is checked: absent is the default, a name this build does not have is refused, and so
 *     is the word "default", so nothing is ever stamped with anything but the rules that played.
 *  3. The bundles: `rulesTunables("legacy")` is `DEFAULT_TUNABLES` itself; `pocket-1.s1` is the
 *     design overlay (theta 11, k 2, beta 0.5, the push window 1 to 14 over 1.0 s, the card 1 to 14)
 *     on `DEFAULT_TUNABLES`, stamped with its overlay digest (O28), pinned here as a literal (N9),
 *     deep-frozen at every depth (N7). `withOverlay` refuses what it must; `checkStamp` refuses a
 *     stamp that does not match the dials, including a leaf patched after stamping (S1).
 *  4. The save (K18 (a), F12): absent or exactly `legacy` is `legacy`, before any other rule; other
 *     rules are `<name>@<digest>`; every refusal has its own message; the grammar is pinned.
 *  5. When a name is written: never for `legacy` on the identity, provenance and save; always on the
 *     export file and `--out`; the overlay digest only when the rules are not `legacy`.
 *  6. Step 2's bundle `pocket-1.s2`: step 1's blocks on `DEFAULT_TUNABLES` with Half
 *     (`arrival.collapsingWithinSeconds` 1.0 -> 0.5) and Follows (`arrival.pressureWithinSeconds`
 *     2.0 -> 1.0, so P = C + (C - I) holds) changed inside the bundle only, and `pocket.forcing`
 *     PER_RUSHER; its digest a recorded literal. `withOverlay`'s fourth argument adds the forcing
 *     key only when given; the forcing block is refused under `legacy`, under `pocket-1.s1`, on a
 *     base that has one, outside the closed set, and under PER_RUSHER on a forcing point the engine
 *     would refuse. `DEFAULT_TUNABLES` does not move (census and digest).
 *  7. Step 3's bundle `pocket-1.s3`: built as `pocket-1.s2` is, with the free-run block (the step-0
 *     filing's constants, `movingGetOffSeconds` 0, reading B over all origins, the picture
 *     `AS_RULED`), the late block (AM-2's `t_e` 1.0 s and `w` 0.1, pinned equal to the filed entry)
 *     and the climb lane `FRONT`; its digest a recorded literal; saves stamp `pocket-1.s3@<digest>`
 *     and load only at it. The step-3 blocks are refused under `legacy`, `pocket-1.s1` and
 *     `pocket-1.s2`; under `pocket-1.s3` any subset is a bundle; the closed sets (the late block on
 *     either shape since P17, E4b; reading C without it, reading A with it) and each block's dials
 *     are refused as the engine refuses them, before any game; a leaf patched under a new block after
 *     stamping is refused.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { applyTunablePatch, DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { stableDigest } from "../src/harness/digest.js";
import {
  DEFAULT_ENGINE_RULES,
  ENGINE_RULES,
  EngineRulesError,
  FORCING_RULES,
  LEGACY_RULES,
  POCKET_1_S1_DIGEST,
  POCKET_1_S1_RULES,
  POCKET_1_S2_DIGEST,
  POCKET_1_S2_FORCING,
  POCKET_1_S2_LEAVES,
  POCKET_1_S2_RULES,
  POCKET_1_S3_DIGEST,
  POCKET_1_S3_FREE_RUN,
  POCKET_1_S3_LATE_BLOCK,
  POCKET_1_S3_RULES,
  P17_IN_CONTRACTS,
  checkStamp,
  engineRulesDigestOf,
  engineRulesNamed,
  isEngineRules,
  overlayDigestOf,
  rulesOfSave,
  rulesOnPlayStart,
  rulesStampAlways,
  rulesStampUnlessLegacy,
  rulesTunables,
  saveRulesName,
  withOverlay,
  type PocketForcing,
  type PocketFreeRun,
  type PocketOverlay,
} from "../src/pocket/rules.js";
import { seasonRules } from "../src/season/stamp.js";
import { S1_L_OVERLAY, S3_L_OVERLAY } from "./blockClockTrees.js";

/** K18's literal: the overlay digest of `pocket-1.s1` on this build (N9). Re-recorded only under K24. */
const RECORDED_POCKET_1_S1_DIGEST = "fnv1a:69a7cc48";
const RECORDED_POCKET_1_S5B_DIGEST = "fnv1a:3ccab513";

/**
 * The overlay digest of `pocket-1.s2` on this build, recorded at step 2's build (plan §1.8, K24).
 * After step 2 merges it is never re-recorded under `pocket-1.s2`: a changed build takes a new name.
 */
const RECORDED_POCKET_1_S2_DIGEST = "fnv1a:03754f60";

/**
 * The overlay digest of `pocket-1.s3` on this build, recorded at step 3's build (plan §2.1, K24).
 * After step 3 merges it is never re-recorded under `pocket-1.s3`: a changed build takes a new name.
 */
const RECORDED_POCKET_1_S3_DIGEST = "fnv1a:c4462712";

describe("the rules this build has (ADR-089 §9)", () => {
  it("is legacy, pocket-1.s5b, s6l, s7l, s7j, s8a, s8b, s9, s9w, s9t, s9h and s9c, and legacy is the default", () => {
    expect(LEGACY_RULES).toBe("legacy");
    expect(POCKET_1_S1_RULES).toBe("pocket-1.s1");
    expect(POCKET_1_S2_RULES).toBe("pocket-1.s2");
    expect(POCKET_1_S3_RULES).toBe("pocket-1.s3");
    expect([...ENGINE_RULES]).toEqual(["legacy", "pocket-1.s5b", "pocket-1.s6l", "pocket-1.s7l", "pocket-1.s7j", "pocket-1.s8a", "pocket-1.s8b", "pocket-1.s9", "pocket-1.s9w", "pocket-1.s9t", "pocket-1.s9h", "pocket-1.s9c"]);
    expect(DEFAULT_ENGINE_RULES).toBe("legacy");
    expect(isEngineRules("legacy")).toBe(true);
    expect(isEngineRules("pocket-1")).toBe(false);
    expect(isEngineRules("pocket-1.s1")).toBe(false);
    expect(isEngineRules("pocket-1.s2")).toBe(false);
    expect(isEngineRules("pocket-1.s3")).toBe(false);
    expect(isEngineRules("pocket-1.s4")).toBe(false);
    expect(isEngineRules("pocket-1.s5")).toBe(false);
    // The builds on the sudden clock are no longer offered (ADR-089 M.12); pocket-1.s5b is (R31).
    expect(isEngineRules("pocket-1.s5a")).toBe(false);
    expect(isEngineRules("pocket-1.s5b")).toBe(true);
    expect(isEngineRules("pocket-1.s6")).toBe(false);
    expect(isEngineRules("pocket-1.s7")).toBe(false);
  });

  it("checks a named bundle: absent is the default, an unknown name or the word default is refused", () => {
    expect(engineRulesNamed(undefined, "here")).toBe("legacy");
    expect(engineRulesNamed("legacy", "here")).toBe("legacy");
    expect(engineRulesNamed("pocket-1.s5b", "here")).toBe("pocket-1.s5b");
    for (const bad of ["pocket-1", "pocket-1.s10", "pocket-1.s5", "default", "", "Legacy", `pocket-1.s1@${POCKET_1_S1_DIGEST}`, `pocket-1.s2@${POCKET_1_S2_DIGEST}`, `pocket-1.s3@${POCKET_1_S3_DIGEST}`]) {
      expect(() => engineRulesNamed(bad, "here")).toThrow(EngineRulesError);
    }
    expect(() => engineRulesNamed("pocket-1.s10", "runBatch")).toThrow(
      'runBatch: engine rules "pocket-1.s10" are not in this build, which has legacy, pocket-1.s5b, pocket-1.s6l, pocket-1.s7l, pocket-1.s7j, pocket-1.s8a, pocket-1.s8b, pocket-1.s9, pocket-1.s9w, pocket-1.s9t, pocket-1.s9h, pocket-1.s9c (ADR-089 §9)',
    );
  });

  it("legacy has no overlay digest; pocket-1.s1's, pocket-1.s2's and pocket-1.s3's are the recorded literals", () => {
    expect(engineRulesDigestOf("legacy")).toBeUndefined();
    expect(engineRulesDigestOf("pocket-1.s1")).toBe(POCKET_1_S1_DIGEST);
    expect(POCKET_1_S1_DIGEST).toBe(RECORDED_POCKET_1_S1_DIGEST);
    expect(engineRulesDigestOf("pocket-1.s2")).toBe(POCKET_1_S2_DIGEST);
    expect(POCKET_1_S2_DIGEST).toBe(RECORDED_POCKET_1_S2_DIGEST);
    expect(engineRulesDigestOf("pocket-1.s3")).toBe(POCKET_1_S3_DIGEST);
    expect(POCKET_1_S3_DIGEST).toBe(RECORDED_POCKET_1_S3_DIGEST);
  });

  it("every rules name is [a-z0-9.-] only, so none can hold the save's @ (F12)", () => {
    for (const r of ENGINE_RULES) expect(r).toMatch(/^[a-z0-9.-]+$/);
  });
});

describe("the bundles (plan §4; N7, N9, O28, S1)", () => {
  it("legacy plays DEFAULT_TUNABLES itself, the same reference, which carries no stamp and no block", () => {
    expect(rulesTunables("legacy")).toBe(DEFAULT_TUNABLES);
    expect(DEFAULT_TUNABLES.engineRules).toBeUndefined();
    expect(DEFAULT_TUNABLES.passRush.repClock).toBeUndefined();
    expect(DEFAULT_TUNABLES.passRush.approach).toBeUndefined();
    // The binding's tunables digest: DEFAULT_TUNABLES is unchanged at run time.
    expect(stableDigest(DEFAULT_TUNABLES)).toBe("fnv1a:395a9ae2");
    expect(checkStamp(DEFAULT_TUNABLES, "legacy")).toBe(DEFAULT_TUNABLES);
  });
});

describe("the stamp on the stream (PLAY_START.rules)", () => {
  it("reads a well-formed stamp, and nothing from a legacy payload or a malformed one", () => {
    expect(rulesOnPlayStart({ kind: "PASS_PLAY_V1", rules: { name: "pocket-1.s1", overlayDigest: RECORDED_POCKET_1_S1_DIGEST } })).toEqual({ name: "pocket-1.s1", overlayDigest: RECORDED_POCKET_1_S1_DIGEST });
    expect(rulesOnPlayStart({ kind: "PASS_PLAY_V1" })).toBeUndefined();
    for (const bad of [undefined, null, 5, "x", { rules: null }, { rules: { name: "pocket-1.s1" } }, { rules: { name: 1, overlayDigest: "d" } }]) {
      expect(rulesOnPlayStart(bad)).toBeUndefined();
    }
  });
});

describe("the rules a save was played with (P1; K18 (a), plan §16.4)", () => {
  it("is legacy when the save names none, before P1 or since, or names exactly legacy", () => {
    expect(rulesOfSave(undefined)).toBe("legacy");
    expect(rulesOfSave({})).toBe("legacy");
    expect(rulesOfSave({ caller: "v5" } as { engineRules?: string })).toBe("legacy");
    expect(rulesOfSave({ engineRules: "legacy" })).toBe("legacy");
  });

  it("is the bundle when the save names it at this build's digest", () => {
    expect(rulesOfSave({ engineRules: `pocket-1.s5b@${RECORDED_POCKET_1_S5B_DIGEST}` })).toBe("pocket-1.s5b");
  });

  it("writes pocket-1.s5b as <name>@<digest>, and the season carries it on under its own rules, refusing to convert (Q-8)", () => {
    expect(saveRulesName("pocket-1.s5b")).toBe(`pocket-1.s5b@${RECORDED_POCKET_1_S5B_DIGEST}`);
    const save = { playedWith: { engineRules: `pocket-1.s5b@${RECORDED_POCKET_1_S5B_DIGEST}` } };
    expect(seasonRules(save)).toBe("pocket-1.s5b");
    expect(seasonRules(save, "pocket-1.s5b")).toBe("pocket-1.s5b");
    expect(() => seasonRules(save, "legacy")).toThrow(/^This save was played with engine rules pocket-1.s5b; carrying it on under legacy is refused, not converted/);
    expect(() => seasonRules({}, "pocket-1.s5b")).toThrow(/^This save was played with engine rules legacy; carrying it on under pocket-1.s5b is refused/);
  });

  it("writes legacy as nothing and other rules as <name>@<digest>, and every non-legacy name round-trips (F12)", () => {
    expect(saveRulesName("legacy")).toBeUndefined();
    expect(saveRulesName("pocket-1.s5b")).toBe(`pocket-1.s5b@${RECORDED_POCKET_1_S5B_DIGEST}`);
    for (const r of ENGINE_RULES) {
      if (r === "legacy") continue;
      const written = saveRulesName(r);
      expect(written).toMatch(/^[a-z0-9.-]+@fnv1a:[0-9a-f]{8}$/);
      expect(rulesOfSave({ engineRules: written! })).toBe(r);
    }
    // And legacy round-trips by absence.
    const legacy = saveRulesName("legacy");
    expect(rulesOfSave(legacy === undefined ? {} : { engineRules: legacy })).toBe("legacy");
  });

  it("refuses a bare non-legacy name: it carries no overlay digest", () => {
    expect(() => rulesOfSave({ engineRules: "pocket-1.s5b" })).toThrow(EngineRulesError);
    expect(() => rulesOfSave({ engineRules: "pocket-1.s5b" })).toThrow(
      "This save was played with engine rules pocket-1.s5b and carries no overlay digest; a save of non-legacy rules is stamped <name>@<digest>",
    );
  });

  it("refuses a malformed value", () => {
    for (const bad of ["pocket-1.s5b@xyz", "@fnv1a:1a2b3c4d", "", "pocket-1.s5b@fnv1a:1A2B3C4D", "pocket-1.s5b@fnv1a:1a2b3c4", "Pocket-1.s5b@fnv1a:1a2b3c4d", "pocket-1.s5b@@fnv1a:1a2b3c4d", "pocket-1.s10", "legacy@xyz"]) {
      expect(() => rulesOfSave({ engineRules: bad }), bad).toThrow(EngineRulesError);
      expect(() => rulesOfSave({ engineRules: bad }), bad).toThrow(/^This save's engine rules ".*" are malformed; a legacy save carries none, and any other is stamped <name>@fnv1a:<8 hex digits>$/);
    }
  });

  it("refuses legacy with an overlay digest, with its own message (checker A6)", () => {
    expect(() => rulesOfSave({ engineRules: "legacy@fnv1a:1a2b3c4d" })).toThrow(EngineRulesError);
    expect(() => rulesOfSave({ engineRules: "legacy@fnv1a:1a2b3c4d" })).toThrow("This save names engine rules legacy with an overlay digest; a legacy save carries none");
  });

  it("refuses rules this version does not have, as the season command refuses a caller", () => {
    expect(() => rulesOfSave({ engineRules: "pocket-1.s10@fnv1a:1a2b3c4d" })).toThrow(EngineRulesError);
    expect(() => rulesOfSave({ engineRules: "pocket-1.s10@fnv1a:1a2b3c4d" })).toThrow("This save was played with engine rules pocket-1.s10, which this version does not have");
  });

  it("refuses a known name at an overlay digest that is not this build's", () => {
    expect(() => rulesOfSave({ engineRules: "pocket-1.s5b@fnv1a:00000000" })).toThrow(EngineRulesError);
    expect(() => rulesOfSave({ engineRules: "pocket-1.s5b@fnv1a:00000000" })).toThrow(
      `This save was played with engine rules pocket-1.s5b at overlay fnv1a:00000000; this build's pocket-1.s5b is ${RECORDED_POCKET_1_S5B_DIGEST}`,
    );
  });
});

describe("when the name is written (O11)", () => {
  it("identity, provenance and save: nothing for legacy, so they stay byte for byte today's", () => {
    expect(rulesStampUnlessLegacy("legacy")).toEqual({});
    expect(Object.keys(rulesStampUnlessLegacy("legacy", "fnv1a:00000000"))).toEqual([]);
    expect(JSON.stringify({ a: 1, ...rulesStampUnlessLegacy("legacy") })).toBe(JSON.stringify({ a: 1 }));
  });

  it("identity and provenance: any other name is written, whatever this build has, with its digest when given", () => {
    expect(rulesStampUnlessLegacy("pocket-1.s1")).toEqual({ engineRules: "pocket-1.s1" });
    expect(rulesStampUnlessLegacy("pocket-1.s1", "fnv1a:1234abcd")).toEqual({ engineRules: "pocket-1.s1", engineRulesDigest: "fnv1a:1234abcd" });
  });

  it("export and --out: the name always, the digest never for legacy", () => {
    expect(rulesStampAlways("legacy")).toEqual({ engineRules: "legacy" });
    expect(rulesStampAlways("legacy", "fnv1a:00000000")).toEqual({ engineRules: "legacy" });
    expect(rulesStampAlways("pocket-1.s1")).toEqual({ engineRules: "pocket-1.s1" });
    expect(rulesStampAlways("pocket-1.s1", "fnv1a:1234abcd")).toEqual({ engineRules: "pocket-1.s1", engineRulesDigest: "fnv1a:1234abcd" });
  });
});

describe("pocket-1.s2, step 2's bundle (plan §1.2, §1.3, §1.8)", () => {
  const card = { pushMinMargin: 1, pushMaxMargin: 14 };
  const leaf = (t: Tunables, tunableId: string, currentValue: number, proposedValue: number): Tunables =>
    applyTunablePatch(t, { tunableId, currentValue, proposedValue, evidence: "test", expectedEffect: "test" });
  /** DEFAULT_TUNABLES with Half and Follows, the base `pocket-1.s2` is stamped on. */
  const horizons = (): Tunables => POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES);

  it("its leaves are Half and Follows from DEFAULT_TUNABLES' own values, and DEFAULT_TUNABLES does not move", () => {
    expect(POCKET_1_S2_LEAVES.map((p) => [p.tunableId, p.currentValue, p.proposedValue])).toEqual([
      ["arrival.collapsingWithinSeconds", 1.0, 0.5],
      ["arrival.pressureWithinSeconds", 2.0, 1.0],
    ]);
    for (const p of POCKET_1_S2_LEAVES) expect(p.evidence).toBe("ADR-089 §4.3, Half and Follows; D32");
    expect(DEFAULT_TUNABLES.arrival.collapsingWithinSeconds).toBe(1.0);
    expect(DEFAULT_TUNABLES.arrival.pressureWithinSeconds).toBe(2.0);
    expect(DEFAULT_TUNABLES.arrival.immediateWithinSeconds).toBe(0.0);
    // The July rule on the defaults: P = C + (C - I).
    const d = DEFAULT_TUNABLES.arrival;
    expect(d.pressureWithinSeconds).toBe(d.collapsingWithinSeconds + (d.collapsingWithinSeconds - d.immediateWithinSeconds));
    expect("forcing" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect(stableDigest(DEFAULT_TUNABLES)).toBe("fnv1a:395a9ae2");
    expect(Object.isFrozen(POCKET_1_S2_LEAVES)).toBe(true);
    expect(POCKET_1_S2_FORCING).toEqual({ rule: "PER_RUSHER" });
    expect(Object.isFrozen(POCKET_1_S2_FORCING)).toBe(true);
    expect([...FORCING_RULES]).toEqual(["PER_RUSHER", "COUNTER_LESS_SEEN"]);
  });

  it("withOverlay adds the forcing key only when it is given, and copies it", () => {
    const without = withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY);
    expect("forcing" in without.pocket).toBe(false);
    expect(Object.keys(without.pocket)).toEqual(Object.keys(DEFAULT_TUNABLES.pocket));
    const forcing: PocketForcing = { rule: "COUNTER_LESS_SEEN" };
    const withRule = withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, forcing);
    expect(Object.keys(withRule.pocket)).toEqual([...Object.keys(DEFAULT_TUNABLES.pocket), "forcing"]);
    expect(withRule.pocket.forcing).toEqual({ rule: "COUNTER_LESS_SEEN" });
    expect(withRule.pocket.forcing).not.toBe(forcing);
    expect(Object.isFrozen(forcing)).toBe(false);
    expect(Object.isFrozen(withRule.pocket.forcing)).toBe(true);
    // Every rule of the closed set is a bundle, under S and under L, and the rule is in the digest.
    const digests = new Set<string>();
    for (const rule of FORCING_RULES) {
      for (const blocks of [S1_L_OVERLAY, { repClock: { fullExpressionSeconds: 8 }, approach: card }]) {
        const t = withOverlay(horizons(), "pocket-1.s2", blocks, { rule });
        expect(checkStamp(t, "pocket-1.s2")).toBe(t);
        digests.add(t.engineRules!.overlayDigest);
      }
    }
    expect(digests.size).toBe(4);
    expect(digests.has(without.engineRules!.overlayDigest)).toBe(false);
  });

  it("withOverlay refuses the forcing block on a base that has one, under pocket-1.s1, and outside the closed set", () => {
    const forced: Tunables = { ...DEFAULT_TUNABLES, pocket: { ...DEFAULT_TUNABLES.pocket, forcing: { rule: "PER_RUSHER" } } };
    const cases: [string, () => unknown, string][] = [
      ["a base with a forcing block", () => withOverlay(forced, "pocket-1.s2", S1_L_OVERLAY), "withOverlay(pocket-1.s2): the base already carries pocket.forcing; a bundle's blocks come from its overlay"],
      ["a base with a forcing block, given one too", () => withOverlay(forced, "pocket-1.s2", S1_L_OVERLAY, POCKET_1_S2_FORCING), "withOverlay(pocket-1.s2): the base already carries pocket.forcing; a bundle's blocks come from its overlay"],
      [
        "a forcing block under pocket-1.s1",
        () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s1", S1_L_OVERLAY, POCKET_1_S2_FORCING),
        "withOverlay(pocket-1.s1): pocket-1.s1 plays step 1's forcing rule and carries no forcing block (pocket.forcing); must act per rusher is pocket-1.s2's (ADR-089 step 2)",
      ],
      ["the counter rule under pocket-1.s1", () => withOverlay(DEFAULT_TUNABLES, "pocket-1.s1", S1_L_OVERLAY, { rule: "COUNTER_LESS_SEEN" }), "withOverlay(pocket-1.s1): pocket-1.s1 plays step 1's forcing rule"],
      ["step 1's rule by name", () => withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, { rule: "STEP_1" } as never), "withOverlay(pocket-1.s2): the forcing block's rule (pocket.forcing.rule) is STEP_1, which is not one of PER_RUSHER, COUNTER_LESS_SEEN"],
      ["a rule in the wrong case", () => withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, { rule: "per_rusher" } as never), "withOverlay(pocket-1.s2): the forcing block's rule (pocket.forcing.rule) is per_rusher, which is not one of PER_RUSHER, COUNTER_LESS_SEEN"],
      ["no rule", () => withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, {} as never), "withOverlay(pocket-1.s2): the forcing block's rule (pocket.forcing.rule) is undefined, which is not one of PER_RUSHER, COUNTER_LESS_SEEN"],
      ["a block that is not an object", () => withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, "PER_RUSHER" as never), "withOverlay(pocket-1.s2): the forcing block (pocket.forcing) must be an object { rule }, got PER_RUSHER"],
      ["a null block", () => withOverlay(horizons(), "pocket-1.s2", S1_L_OVERLAY, null as never), "withOverlay(pocket-1.s2): the forcing block (pocket.forcing) must be an object { rule }, got null"],
    ];
    for (const [label, run, message] of cases) {
      expect(run, label).toThrow(EngineRulesError);
      expect(run, label).toThrow(message);
    }
  });

  it("under PER_RUSHER, refuses a forcing point the engine would refuse; COUNTER_LESS_SEEN is free of those checks", () => {
    const iAboveC = leaf(horizons(), "arrival.immediateWithinSeconds", 0, 0.6);
    const cases: [string, Tunables, string][] = [
      ["a negative forcing point", leaf(DEFAULT_TUNABLES, "arrival.collapsingWithinSeconds", 1.0, -0.5), "arrival.collapsingWithinSeconds (must act's threat part) must be a finite number, 0 or more, got -0.5"],
      ["a forcing point that is not a number", leaf(DEFAULT_TUNABLES, "arrival.collapsingWithinSeconds", 1.0, Number.NaN), "arrival.collapsingWithinSeconds (must act's threat part) must be a finite number, 0 or more, got NaN"],
      ["IMMEDIATE above the forcing point", iAboveC, "arrival.immediateWithinSeconds (0.6) may not lie above arrival.collapsingWithinSeconds (0.5): an IMMEDIATE from an arrival would not force"],
      ["IMMEDIATE not a number", leaf(DEFAULT_TUNABLES, "arrival.immediateWithinSeconds", 0, Number.NaN), "arrival.immediateWithinSeconds (NaN) may not lie above arrival.collapsingWithinSeconds (1): an IMMEDIATE from an arrival would not force"],
      ["IMMEDIATE below 0 (review CT-F4)", leaf(DEFAULT_TUNABLES, "arrival.immediateWithinSeconds", 0, -0.1), "arrival.immediateWithinSeconds must be 0 or more, as the forcing point is, got -0.1: an arrived threat would not read IMMEDIATE"],
    ];
    for (const [label, base, message] of cases) {
      expect(() => withOverlay(base, "pocket-1.s2", S1_L_OVERLAY, POCKET_1_S2_FORCING), label).toThrow(EngineRulesError);
      expect(() => withOverlay(base, "pocket-1.s2", S1_L_OVERLAY, POCKET_1_S2_FORCING), label).toThrow(`withOverlay(pocket-1.s2): under pocket.forcing PER_RUSHER, ${message}`);
      // The same dials stamped by hand, the digest right, are refused by checkStamp the same way.
      const unstamped: Tunables = { ...base, passRush: { ...base.passRush, ...S1_L_OVERLAY }, pocket: { ...base.pocket, forcing: POCKET_1_S2_FORCING } };
      const byHand: Tunables = { ...unstamped, engineRules: { name: "pocket-1.s2", overlayDigest: overlayDigestOf(unstamped) } };
      expect(() => checkStamp(byHand, "pocket-1.s2", "runBatch"), label).toThrow(`runBatch: under pocket.forcing PER_RUSHER, ${message}`);
      // Without the forcing block, or under the narrower rule, the arrival checks do not apply.
      expect(withOverlay(base, "pocket-1.s2", S1_L_OVERLAY).engineRules?.name, label).toBe("pocket-1.s2");
      expect(withOverlay(base, "pocket-1.s2", S1_L_OVERLAY, { rule: "COUNTER_LESS_SEEN" }).pocket.forcing, label).toEqual({ rule: "COUNTER_LESS_SEEN" });
    }
    // A forcing point of 0 with IMMEDIATE at 0 is a bundle, as the engine accepts it.
    const zero = leaf(leaf(DEFAULT_TUNABLES, "arrival.collapsingWithinSeconds", 1.0, 0), "arrival.pressureWithinSeconds", 2.0, 0);
    expect(withOverlay(zero, "pocket-1.s2", S1_L_OVERLAY, POCKET_1_S2_FORCING).pocket.forcing).toEqual({ rule: "PER_RUSHER" });
  });

  it("is written down like any non-legacy bundle (O11)", () => {
    expect(rulesStampUnlessLegacy("pocket-1.s2", RECORDED_POCKET_1_S2_DIGEST)).toEqual({ engineRules: "pocket-1.s2", engineRulesDigest: RECORDED_POCKET_1_S2_DIGEST });
    expect(rulesStampAlways("pocket-1.s2", RECORDED_POCKET_1_S2_DIGEST)).toEqual({ engineRules: "pocket-1.s2", engineRulesDigest: RECORDED_POCKET_1_S2_DIGEST });
  });
});

describe("pocket-1.s3, step 3's bundle (plan §2.1, §4.4)", () => {
  const card = { pushMinMargin: 1, pushMaxMargin: 14 };
  /** DEFAULT_TUNABLES with Half and Follows, the base `pocket-1.s2` and `pocket-1.s3` are stamped on. */
  const horizons = (): Tunables => POCKET_1_S2_LEAVES.reduce(applyTunablePatch, DEFAULT_TUNABLES);
  /** Step 1's blocks with the step-3 blocks given, under `pocket-1.s3`, with must act per rusher, on the horizons. */
  const s3With = (step3: Pick<PocketOverlay, "blitzPickup" | "pocket">, name: "pocket-1.s1" | "pocket-1.s2" | "pocket-1.s3" = "pocket-1.s3"): Tunables =>
    withOverlay(horizons(), name, { ...S1_L_OVERLAY, ...step3 }, name === "pocket-1.s1" ? undefined : POCKET_1_S2_FORCING);
  /** The free-run block with some leaves changed (any value, to reach a refusal). */
  const fr = (over: Readonly<Record<string, unknown>>): PocketFreeRun => ({ ...POCKET_1_S3_FREE_RUN, ...over }) as unknown as PocketFreeRun;
  /** The same dials stamped by hand with a right digest, for checkStamp. */
  const byHand = (unstamped: Tunables, name: string): Tunables => ({ ...unstamped, engineRules: { name, overlayDigest: overlayDigestOf(unstamped) } });
  /** `pocket-1.s3`'s whole tree by hand, less the stamp, with the step-3 blocks given. */
  const unstampedS3 = (freeRun: unknown, lateBlock: unknown, climbLane: unknown, clocks: PocketOverlay = S1_L_OVERLAY): Tunables => {
    const h = horizons();
    return {
      ...h,
      passRush: { ...h.passRush, ...clocks },
      blitzPickup: { ...h.blitzPickup, ...(freeRun === undefined ? {} : { freeRun }), ...(lateBlock === undefined ? {} : { lateBlock }) },
      pocket: { ...h.pocket, forcing: POCKET_1_S2_FORCING, ...(climbLane === undefined ? {} : { climbLane }) },
    } as Tunables;
  };

  it("review CT-F6: calibration's P17_IN_CONTRACTS is the engine's (E4b flips both)", () => {
    const engineSource = readFileSync(fileURLToPath(new URL("../../engine/src/sim/pocketRules.ts", import.meta.url)), "utf8");
    const declared = [...engineSource.matchAll(/^export const P17_IN_CONTRACTS = (true|false);$/gm)].map((m) => m[1]);
    expect(declared, "the engine declares P17_IN_CONTRACTS once, as a literal").toHaveLength(1);
    expect(P17_IN_CONTRACTS, "calibration's P17_IN_CONTRACTS (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)").toBe(declared[0] === "true");
    // E4b: P17's doc text is in contracts (c340520), so both are true.
    expect(P17_IN_CONTRACTS).toBe(true);
  });

  it("refuses what the engine's closed sets refuse: reading C with the late block, reading A without it; the late block on shape L builds (P17, E4b)", () => {
    const L = { repClock: { fullExpressionSeconds: 8 }, approach: card };
    const C_LATE = "reading C (blitzPickup.freeRun.reading) puts every free runner on the free-run clock, touched men 0.5 s later, so it runs no late block (blitzPickup.lateBlock)";
    const A_ALONE = "reading A (blitzPickup.freeRun.reading) makes every lost block a late block, so it needs the late block (blitzPickup.lateBlock)";
    const cases: [string, PocketOverlay, Tunables, string][] = [
      ["reading C with the late block", { ...S1_L_OVERLAY, blitzPickup: { freeRun: fr({ reading: "C" }), lateBlock: POCKET_1_S3_LATE_BLOCK } }, unstampedS3(fr({ reading: "C" }), POCKET_1_S3_LATE_BLOCK, undefined), C_LATE],
      ["reading A without it", { ...S1_L_OVERLAY, blitzPickup: { freeRun: fr({ reading: "A" }) } }, unstampedS3(fr({ reading: "A" }), undefined, undefined), A_ALONE],
    ];
    for (const [label, overlay, tree, message] of cases) {
      expect(() => withOverlay(horizons(), "pocket-1.s3", overlay, POCKET_1_S2_FORCING), label).toThrow(EngineRulesError);
      expect(() => withOverlay(horizons(), "pocket-1.s3", overlay, POCKET_1_S2_FORCING), label).toThrow(`withOverlay(pocket-1.s3): ${message}`);
      expect(() => checkStamp(byHand(tree, "pocket-1.s3"), "pocket-1.s3", "runBatch"), label).toThrow(`runBatch: ${message}`);
    }
    // P17 is in contracts (E4b): the late block on shape L, alone or with the whole design, is a
    // bundle (C14's shape), built by withOverlay and accepted by the stamp check.
    const onL: [string, PocketOverlay, Tunables][] = [
      ["the late block on shape L", { ...L, blitzPickup: { lateBlock: POCKET_1_S3_LATE_BLOCK } }, unstampedS3(undefined, POCKET_1_S3_LATE_BLOCK, undefined, L)],
      ["the whole design on shape L", { ...L, blitzPickup: { freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK }, pocket: { climbLane: "FRONT" } }, unstampedS3(POCKET_1_S3_FREE_RUN, POCKET_1_S3_LATE_BLOCK, "FRONT", L)],
    ];
    for (const [label, overlay, tree] of onL) {
      const built = withOverlay(horizons(), "pocket-1.s3", overlay, POCKET_1_S2_FORCING);
      expect(built.passRush.repClock, label).toEqual(L.repClock);
      expect(built.blitzPickup.lateBlock, label).toEqual(POCKET_1_S3_LATE_BLOCK);
      expect(() => checkStamp(byHand(tree, "pocket-1.s3"), "pocket-1.s3", "runBatch"), label).not.toThrow();
    }
    // Reading C without the late block, and reading A with it, are bundles (C11 and C12's shapes).
    expect(s3With({ blitzPickup: { freeRun: fr({ reading: "C" }) }, pocket: { climbLane: "FRONT" } }).blitzPickup.freeRun?.reading).toBe("C");
    expect(s3With({ blitzPickup: { freeRun: fr({ reading: "A" }), lateBlock: POCKET_1_S3_LATE_BLOCK } }).blitzPickup.freeRun?.reading).toBe("A");
  });

  it("refuses a step-3 dial the engine would refuse, before any game, in the engine's words", () => {
    const cases: [string, Pick<PocketOverlay, "blitzPickup" | "pocket">, string][] = [
      ["a 40 of no yards", { blitzPickup: { freeRun: fr({ fortyYards: 0 }) } }, "blitzPickup.freeRun.fortyYards must be a finite number above 0, got 0"],
      ["an intercept that is not a number", { blitzPickup: { freeRun: fr({ fortyIntercept: Number.NaN }) } }, "blitzPickup.freeRun.fortyIntercept must be a finite number, got NaN"],
      ["a rating scale of 0", { blitzPickup: { freeRun: fr({ fortySpeedScale: 0 }) } }, "blitzPickup.freeRun.fortySpeedScale must be a finite number above 0, got 0"],
      ["a start's clamp that runs backwards", { blitzPickup: { freeRun: fr({ tauMin: 0.95 }) } }, "the free-run start's clamp (blitzPickup.freeRun.tauMin to tauMax) runs from 0.95 to 0.91: its minimum is above its maximum"],
      ["a negative reach", { blitzPickup: { freeRun: fr({ pathShortenYards: -1 }) } }, "blitzPickup.freeRun.pathShortenYards must be a finite number, 0 or more, got -1"],
      ["no bend", { blitzPickup: { freeRun: fr({ edgePathFactor: 0 }) } }, "blitzPickup.freeRun.edgePathFactor must be a finite number above 0, got 0"],
      ["a negative get-off", { blitzPickup: { freeRun: fr({ getOffSeconds: -0.1 }) } }, "blitzPickup.freeRun.getOffSeconds must be a finite number, 0 or more, got -0.1"],
      ["a negative moving get-off", { blitzPickup: { freeRun: fr({ movingGetOffSeconds: -1 }) } }, "blitzPickup.freeRun.movingGetOffSeconds must be a finite number, 0 or more, got -1"],
      ["a rounding off the tenth", { blitzPickup: { freeRun: fr({ etaRoundingSeconds: 0.05 }) } }, "blitzPickup.freeRun.etaRoundingSeconds must be 0.1 (the clock rounds to the tenth, as every published etaTick is), got 0.05"],
      ["a creeper standing still", { blitzPickup: { freeRun: fr({ creeperYardsPerSecond: 0 }) } }, "blitzPickup.freeRun.creeperYardsPerSecond must be a finite number above 0, got 0"],
      ["a reading outside the set", { blitzPickup: { freeRun: fr({ reading: "D" }) } }, "the free-run block's reading (blitzPickup.freeRun.reading) is D, which is not one of B, C, A"],
      ["origins under reading C", { blitzPickup: { freeRun: fr({ reading: "C", origins: ["UNBLOCKED"] }) } }, "the free-run block's origins (blitzPickup.freeRun.origins) narrow reading B's men nobody touched; reading C names its own men"],
      ["no origins", { blitzPickup: { freeRun: fr({ origins: [] }) } }, "the free-run block's origins (blitzPickup.freeRun.origins) must be a list of one or more of UNBLOCKED, BLOWN_UP, LOOPER_FREE, got []"],
      ["an origin outside the set", { blitzPickup: { freeRun: fr({ origins: ["RAN_THROUGH"] }) } }, "an origin of the free-run block (blitzPickup.freeRun.origins) is RAN_THROUGH, which is not one of UNBLOCKED, BLOWN_UP, LOOPER_FREE"],
      ["an origin twice", { blitzPickup: { freeRun: fr({ origins: ["UNBLOCKED", "UNBLOCKED"] }) } }, "the free-run block's origins (blitzPickup.freeRun.origins) name UNBLOCKED twice"],
      ["a hold that holds nothing", { blitzPickup: { freeRun: fr({ hold: {} }) } }, "the free-run block's hold (blitzPickup.freeRun.hold) holds nothing: give it a spot, ratings or a drop, or leave it out"],
      ["a held rating off the scale", { blitzPickup: { freeRun: fr({ hold: { ratings: { speed: 100, acceleration: 50 } } }) } }, "blitzPickup.freeRun.hold.ratings.speed must be a rating from 0 to 99, got 100"],
      ["a held spot without a group", { blitzPickup: { freeRun: fr({ hold: { spot: { downLineman: { depth: 1, width: 2.5 }, linebacker: { depth: 2.5, width: 2.5 } } } }) } }, "blitzPickup.freeRun.hold.spot.defensiveBack must be an object { depth, width }, got undefined"],
      ["a held drop of 0", { blitzPickup: { freeRun: fr({ hold: { drop: 0 } }) } }, "blitzPickup.freeRun.hold.drop must be a finite number above 0, got 0"],
      ["a picture outside the set", { blitzPickup: { freeRun: fr({ picture: "MUG_WORN" }) } }, "the free-run block's picture (blitzPickup.freeRun.picture) is MUG_WORN, which is not one of AS_RULED, MUG_HEAD_ONLY"],
      ["a free-run block that is not an object", { blitzPickup: { freeRun: "B" as never } }, "the free-run block (blitzPickup.freeRun) must be an object, got B"],
      ["a late block with no weight", { blitzPickup: { lateBlock: { engageSeconds: 1.0, weakMultiplier: 0 } } }, "blitzPickup.lateBlock.weakMultiplier must be a finite number above 0, got 0"],
      ["a late block engaged before the snap", { blitzPickup: { lateBlock: { engageSeconds: -1, weakMultiplier: 0.1 } } }, "blitzPickup.lateBlock.engageSeconds must be a finite number, 0 or more, got -1"],
      ["a null late block", { blitzPickup: { lateBlock: null as never } }, "the late block (blitzPickup.lateBlock) must be an object { engageSeconds, weakMultiplier }, got null"],
      ["today's climb lane by name", { pocket: { climbLane: "INTERIOR" as never } }, "the climb lane rule (pocket.climbLane) is INTERIOR, which is not one of FRONT"],
    ];
    for (const [label, step3, message] of cases) {
      expect(() => s3With(step3), label).toThrow(EngineRulesError);
      expect(() => s3With(step3), label).toThrow(`withOverlay(pocket-1.s3): ${message}`);
      const tree = unstampedS3(step3.blitzPickup?.freeRun, step3.blitzPickup?.lateBlock, step3.pocket?.climbLane);
      expect(() => checkStamp(byHand(tree, "pocket-1.s3"), "pocket-1.s3", "runBatch"), label).toThrow(`runBatch: ${message}`);
    }
    // What the engine accepts is a bundle: AM-2's references held, by-origin, both pictures, and the
    // clean bench's levers past clock.maxTick.
    const references = { spot: { downLineman: { depth: 1.0, width: 2.5 }, linebacker: { depth: 2.5, width: 2.5 }, defensiveBack: { depth: 5.0, width: 7.0 } }, ratings: { speed: 50, acceleration: 50 }, drop: 5.0 };
    const accepted: Pick<PocketOverlay, "blitzPickup" | "pocket">[] = [
      { blitzPickup: { freeRun: fr({ hold: references }) } },
      { blitzPickup: { freeRun: fr({ hold: { drop: 5.0 } }) } },
      { blitzPickup: { freeRun: fr({ origins: ["LOOPER_FREE"] }) } },
      { blitzPickup: { freeRun: fr({ origins: ["UNBLOCKED", "BLOWN_UP", "LOOPER_FREE"] }) } },
      { blitzPickup: { freeRun: fr({ picture: "MUG_HEAD_ONLY" }), lateBlock: POCKET_1_S3_LATE_BLOCK }, pocket: { climbLane: "FRONT" } },
      { blitzPickup: { freeRun: fr({ getOffSeconds: 50, movingGetOffSeconds: 50 }), lateBlock: { engageSeconds: 50, weakMultiplier: 0.1 } }, pocket: { climbLane: "FRONT" } },
    ];
    const seen = new Set<string>();
    for (const step3 of accepted) {
      const t = s3With(step3);
      expect(checkStamp(t, "pocket-1.s3")).toBe(t);
      seen.add(t.engineRules!.overlayDigest);
    }
    expect(seen.size).toBe(accepted.length);
  });
});

// Type-level: the overlay is typed from the engine's own Tunables, so a block the engine does not
// know is a compile error, not a silent extra key.
const _typed: PocketOverlay = S1_L_OVERLAY;
// @ts-expect-error a block that is not a pocket-1 block of passRush
const _unknownBlock: PocketOverlay = { lateClock: { seconds: 1 } };
void _typed;
void _unknownBlock;
// And the forcing block too: a rule outside the engine's closed set does not compile.
const _forcing: PocketForcing = POCKET_1_S2_FORCING;
// @ts-expect-error a forcing rule the engine does not have
const _unknownRule: PocketForcing = { rule: "STEP_1" };
void _forcing;
void _unknownRule;
// And step 3's blocks: typed from the engine's Tunables, under the tree they land in.
const _s3: PocketOverlay = S3_L_OVERLAY;
// @ts-expect-error a step-3 key the engine does not have
const _unknownStep3: PocketOverlay = { blitzPickup: { lateClock: { seconds: 1 } } };
// @ts-expect-error a climb lane the engine does not have
const _unknownLane: PocketOverlay = { pocket: { climbLane: "INTERIOR" } };
// @ts-expect-error a reading the engine does not have
const _unknownReading: PocketFreeRun = { ...POCKET_1_S3_FREE_RUN, reading: "D" };
void _s3;
void _unknownStep3;
void _unknownLane;
void _unknownReading;
