/**
 * ADR-089 STEP 7, K1: THE ARMS, DEFINED, REFUSED UNTIL STEP 7'S GATE OPENS (`src/pocket/arms.ts`;
 * step-7 plan §3.2 K1, §5.1 to §5.4, §6.1's "arm read" column; AM-20 and AM-21 `arms`).
 *
 *  1. The table: `STEP7_ARM_DEFS` is the 48 arms in `STEP7_ARM_IDS`' order, each stamped `pocket-1.s7`
 *     but JBH and JBPH (H0's parts on the bench, `pocket-1.s6`), on the league or the
 *     never-finds-a-receiver bench, each on plan §5's base (AM-16's H0 for J0 and JF), each with plan
 *     §5's parts of the sight and feel blocks, its outs block (step 7's, the blocked catcher unseen if
 *     unregistered, on every tree with a registration that rolls (LOOKS or ONE_ROLL; ruling G); step
 *     6's, seen, on the others), its registration and readings, the answers it plays or is played
 *     under, and its ratings, mirror and passer.
 *  2. The probes: `STEP7_PROBE_RATINGS` sets each pair's rating on every quarterback both sides (every
 *     defender's agility on J23 and J27) and grants J24 the trait pocketAwareness; each override is
 *     checked and reaches exactly the men it names on a league snapshot.
 *  3. The counts (plan §5.4): under the owner's four answer pairs 46, 45, 48 or 47 arms, with H0 47, 46,
 *     49 or 48 runs, 94 arm-sets under the recommended answers (86 league, 8 bench); the tick never
 *     moves the list.
 *  4. The clauses: each arm names exactly the clauses plan §6.1 and AM-20 `clauseArms` read on it, a
 *     graded or structural one in `graded`, a reported one and `s7.informationArms` in `reported`, in
 *     the filing's order; every s7 clause is read on some arm; the guard on J0 and JF only (AM-16).
 *  5. The refusals: this build has no measured target and, since the lift, every step-7 petition but the one roll's two (P13r, P21r) lifted, so every arm whose tree
 *     draws a look or reads a gated leaf is refused by name (the answers first, then the targets, then
 *     the petitions); J5, J7, JBH and JBPH build; `armById` refuses every one as the step-7 harness's;
 *     and each arm's petition list is exactly what `checkStamp` refuses its tree on.
 *  6. Built on a test's own targets and petitions (the seams, never a run): every arm under each of the
 *     eight options, distinct by (rules, dials, ratings, mirror, passer); each league arm is
 *     `step7Bundle` on its blocks (JF the design's, J0 the design's without the feel block) and each
 *     bench arm the bench's tunables on them; the probes and the mirrors play their tree's dials.
 */
import { join } from "node:path";
import { getAttr } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { buildFixture } from "../src/harness/schedule.js";
import {
  armById,
  armRefusal,
  buildStep7Arm,
  everyArm,
  isAnyArmId,
  step5ArmRefusal,
  step5Arms,
  step6ArmDef,
  step6ArmRefusal,
  step6ArmsWith,
  step7ArmDef,
  step7ArmIdsUnder,
  step7ArmPetitions,
  step7ArmRefusal,
  step7ArmsWith,
  step7ArmTargets,
  step7HarnessOnly,
  step7RunIdsUnder,
  STEP7_ARM_DEFS,
  STEP7_ARM_IDS,
  STEP7_ARM_PETITION_NAMES,
  STEP7_PROBE_IDS,
  STEP7_PROBE_RATINGS,
  STEP7_RUN_IDS,
  type Arm,
  type Step7Arm,
  type Step7ArmDef,
  type Step7ArmId,
} from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { goldenFixtures } from "../src/pocket/corpus.js";
import { loadFiled } from "../src/pocket/filed.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { noReceiverBenchTunables, type BenchPasser } from "../src/pocket/noReceiverBench.js";
import { applyRatingOverrides, checkPlayerOverride, isTraitGrant, ratingOverridesDigest, ratingOverrideTargets, type PlayerOverride } from "../src/pocket/ratingOverride.js";
import {
  checkStamp,
  DESIGN_SIGHT_OPTIONS,
  EngineRulesError,
  everyFeelOptions,
  FEEL_PARTS,
  feelBlockOf,
  overlayDigestOf,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S6_OUTS,
  POCKET_1_S6_RULES,
  POCKET_1_S7_LOOK_TARGET_REFUSAL,
  POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL,
  POCKET_1_S7_OUTS,
  POCKET_1_S7_RULES,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  SIGHT_PARTS,
  sightBlockOf,
  step7Bundle,
  step7DesignBlocks,
  STEP6_PETITIONS_GRANTED,
  STEP7_LEAF_PETITIONS_GRANTED,
  type FeelOptions,
  type FeelPart,
  type SightOptions,
  type SightPart,
  type StampPetitions,
  type Step7Blocks,
  type Step7Targets,
  recordedStep7Targets,
} from "../src/pocket/rules.js";

/** A test's own targets (the `Step7Targets` seam), not a measurement: the arms that draw a look are built on them in this file only, and no run reads them. */
const TEST_TARGETS: Step7Targets = Object.freeze({ look: 50, oneRoll: 37 });
/** Every petition `checkStamp` reads, granted (P21 among them): a test's own set. */
const GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });
const RECOMMENDED: FeelOptions = RECOMMENDED_FEEL_OPTIONS;
const COUNT: FeelOptions = Object.freeze({ ...RECOMMENDED, grounding: "COUNT" });
const TWO: FeelOptions = Object.freeze({ ...RECOMMENDED, tackleBox: "TWO_JUDGMENTS" });

const ALL: readonly SightPart[] = SIGHT_PARTS;
/** Plan §5's sight parts, arm by arm (`undefined`: no sight block, H0's parts). */
const SIGHT: Readonly<Record<Step7ArmId, readonly SightPart[] | undefined>> = {
  J0: ALL, J0M: ALL, J1: ["registration"], J2: ["registration", "alarm"], J3: ["sidestep"], J4: ["slide"], J5: ["stepUpSizing"], J6: ["contactChoice"], J7: ["signs"],
  J8: ALL, J9: ALL, J10: ALL,
  J11: ALL, J12: ALL, J13: ALL, J14: ALL, J15: ALL, J16: ALL, J17: ALL, J18: ALL, J19: ALL, J20: ALL, J21: ALL, J22: ALL, J23: ALL, J24: ALL, J25: ALL, J26: ALL, J27: ALL,
  JB0: ALL, JBH: undefined, JBP: ALL, JBPH: undefined,
  JF: ALL, JFE: ALL, JFT: ALL, JF1: ALL, JF2: ALL, JF3: ALL, JF4: ALL, JF5: ALL, JF6: ALL, JF7: ALL, JF8: ALL, JF9: ALL, JFM: ALL, JF10: ALL, JF11: ALL,
};
/** Plan §5.3's feel parts (the second half's arms only). */
const FEEL: Readonly<Partial<Record<Step7ArmId, readonly FeelPart[]>>> = {
  JF: FEEL_PARTS, JFE: [], JFT: ["hemmed", "grounding"], JF1: ["guess"], JF2: ["boxFeel", "hemmed", "grounding"], JF3: FEEL_PARTS,
  JF4: FEEL_PARTS, JF5: FEEL_PARTS, JF6: FEEL_PARTS, JF7: FEEL_PARTS, JF8: FEEL_PARTS, JF9: FEEL_PARTS, JFM: FEEL_PARTS, JF10: FEEL_PARTS, JF11: FEEL_PARTS,
};
/** The arms on step 6's outs block (seen): every tree whose sight block has no registration that rolls (LOOKS or ONE_ROLL; ruling G), and H0's parts on the bench. */
const ON_S6_OUTS: readonly Step7ArmId[] = ["J2", "J3", "J4", "J5", "J6", "J7", "JBH", "JBPH"];
/** The registration and readings where they are not the design's. */
const SIGHT_OPTIONS: Readonly<Partial<Record<Step7ArmId, SightOptions>>> = {
  J2: { ...DESIGN_SIGHT_OPTIONS, registration: "FIRST_LOOK" },
  J8: { ...DESIGN_SIGHT_OPTIONS, readPenalty: "REGISTERED_ONLY" },
  J9: { ...DESIGN_SIGHT_OPTIONS, never: "LITERAL" },
  J10: { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" },
};
const BENCH: readonly Step7ArmId[] = ["JB0", "JBH", "JBP", "JBPH"];
const PASSER: Readonly<Partial<Record<Step7ArmId, BenchPasser>>> = { JB0: "FLAT", JBH: "FLAT", JBP: "POISED", JBPH: "POISED" };
const MIRRORED: readonly Step7ArmId[] = ["J0M", "JFM"];
/** Plan §5's bases: AM-16's H0 for J0 and JF, H0 for the part-alone arms, the lower arm for each upper probe, the step-6 bench arm for each step-7 one; none on JBH and JBPH. */
const BASES: Readonly<Record<Step7ArmId, string | undefined>> = {
  J0: "H0", J0M: "J0", J1: "H0", J2: "H0", J3: "H0", J4: "H0", J5: "H0", J6: "H0", J7: "H0", J8: "J0", J9: "J0", J10: "J0",
  J11: "J0", J12: "J11", J13: "J0", J14: "J13", J15: "J0", J16: "J15", J17: "J0", J18: "J17", J19: "J0", J20: "J19", J21: "J0", J22: "J21",
  J23: "J0", J24: "J0", J25: "J0", J26: "J25", J27: "J23",
  JB0: "JBH", JBH: undefined, JBP: "JBPH", JBPH: undefined,
  JF: "H0", JFE: "J0", JFT: "J0", JF1: "J0", JF2: "J0", JF3: "JF", JF4: "JF", JF5: "JF4", JF6: "JF", JF7: "JF6", JF8: "JF", JF9: "JF8", JFM: "JF", JF10: "JF", JF11: "JF10",
};
/** The answers an arm plays in place of the ones it is built under, and the answers it is played under at all (AM-21 `arms`). */
const FEEL_ANSWERS: Readonly<Partial<Record<Step7ArmId, Partial<FeelOptions>>>> = { JF3: { grounding: "COUNT" } };
const ONLY_UNDER: Readonly<Partial<Record<Step7ArmId, Partial<FeelOptions>>>> = { JF3: { grounding: "CALL" }, JF10: { tackleBox: "TWO_JUDGMENTS" }, JF11: { tackleBox: "TWO_JUDGMENTS" } };

/**
 * The step-7 petitions each arm's tree waits on under the call (plan §1.2): J0's four for its parts and
 * the unseen blocked catcher, the feel block's three, and J10's one roll the doc-only P13r and P21r
 * besides (ruling F), each after the petition it amends.
 */
const J0_FOUR = ["P13", "P14", "P15", "P21"] as const;
const J10_SIX = ["P13", "P13r", "P14", "P15", "P21", "P21r"] as const;
const JF_ALL = [...J0_FOUR, "P22", "P23", "P24"] as const;
const PETITIONS: Readonly<Record<Step7ArmId, readonly string[]>> = {
  J0: J0_FOUR, J0M: J0_FOUR, J1: ["P13", "P21"], J2: ["P13"], J3: ["P15"], J4: ["P14"], J5: [], J6: ["P13"], J7: [], J8: J0_FOUR, J9: J0_FOUR, J10: J10_SIX,
  J11: J0_FOUR, J12: J0_FOUR, J13: J0_FOUR, J14: J0_FOUR, J15: J0_FOUR, J16: J0_FOUR, J17: J0_FOUR, J18: J0_FOUR, J19: J0_FOUR, J20: J0_FOUR,
  J21: J0_FOUR, J22: J0_FOUR, J23: J0_FOUR, J24: J0_FOUR, J25: J0_FOUR, J26: J0_FOUR, J27: J0_FOUR,
  JB0: J0_FOUR, JBH: [], JBP: J0_FOUR, JBPH: [],
  JF: JF_ALL, JFE: J0_FOUR, JFT: [...J0_FOUR, "P23", "P24"], JF1: [...J0_FOUR, "P22"], JF2: JF_ALL, JF3: [...J0_FOUR, "P22", "P24"],
  JF4: JF_ALL, JF5: JF_ALL, JF6: JF_ALL, JF7: JF_ALL, JF8: JF_ALL, JF9: JF_ALL, JFM: JF_ALL, JF10: JF_ALL, JF11: JF_ALL,
};

const def = (id: Step7ArmId): Step7ArmDef => step7ArmDef(id)!;
const andList = (items: readonly string[]): string => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]!}`);
const SUBJECTS: Readonly<Record<string, string>> = {
  P13: "the pocket_sense CHECK, one look",
  P13r: "the one roll's pocket_sense CHECK, one roll at its own target with no time term",
  P14: "QB_DECISION SLIDE_POCKET",
  P15: "QB_DECISION SIDESTEP and the :dodge contest",
  P21: "QB_HIT.seen unseen on a catch from a block",
  P21r: "QB_HIT.seen unseen on a live man the one roll has not registered",
  P22: "the pocket_feel and box_feel CHECKs",
  P23: "the grounding call for a wrong throwaway",
  P24: "the hemmed-in pick",
};
const head = (id: string): string => `${id} is one of step 7's arms, defined in this build (ADR-089 step 7, plan §5)`;
const TAIL = "nothing plays it before step 7's gate opens (step7.ts, plan §10.3)";
/** The refusal's words for an arm waiting on `needed`, `missing` of them out. */
/** The petitions still out at this build: the one roll's two (ruling F). */
/** Nothing is withheld at this build: P13r and P21r are in contracts (the owner's typed yes of 2026-12-16; J1). */
const WITHHELD_AT_BUILD = (_p: string): boolean => false;
const waits = (id: string, needed: readonly string[], missing: readonly string[]): string =>
  `${head(id)}, and waits on ${needed.length === 1 ? "petition" : "petitions"} ${andList(needed)} (${andList(needed.map((p) => SUBJECTS[p]!))}): ` +
  `its tree is refused before any game until ${needed.length === 1 ? "the petition" : "each"} is lifted (not yet: ${missing.join(", ")}); ${TAIL}`;
const unmeasured = (id: string, target: "look" | "oneRoll"): string =>
  `${head(id)}, and its blocks are refused before they are built: ${target === "look" ? POCKET_1_S7_LOOK_TARGET_REFUSAL : POCKET_1_S7_ONE_ROLL_TARGET_REFUSAL}; ${TAIL}`;
const notUnder = (id: string, answer: string, options: string): string => `${head(id)}, played only under the owner's answer ${answer} (AM-21 arms), not under ${options}; ${TAIL}`;

/** The measured target each arm's tree reads: the look target under LOOKS, J10's one-roll target under ONE_ROLL. */
const targetsOf = (id: Step7ArmId): readonly ("look" | "oneRoll")[] => {
  if (SIGHT[id]?.includes("registration") !== true) return [];
  const kind = (SIGHT_OPTIONS[id] ?? DESIGN_SIGHT_OPTIONS).registration;
  return kind === "LOOKS" ? ["look"] : kind === "ONE_ROLL" ? ["oneRoll"] : [];
};
const playedUnder = (id: Step7ArmId, o: FeelOptions): boolean => Object.entries(ONLY_UNDER[id] ?? {}).every(([k, v]) => o[k as keyof FeelOptions] === v);

/** An arm's blocks, rebuilt here from the tables and the public block makers. */
function blocksOf(id: Step7ArmId, options: FeelOptions, targets: Step7Targets = TEST_TARGETS): Step7Blocks {
  const sight = SIGHT[id];
  const feel = FEEL[id];
  return {
    outs: ON_S6_OUTS.includes(id) ? POCKET_1_S6_OUTS : POCKET_1_S7_OUTS,
    ...(sight === undefined ? {} : { sight: sightBlockOf(sight, SIGHT_OPTIONS[id] ?? DESIGN_SIGHT_OPTIONS, targets) }),
    ...(feel === undefined ? {} : { feel: feelBlockOf(feel, { ...options, ...(FEEL_ANSWERS[id] ?? {}) }) }),
  };
}
/** An arm's tree, rebuilt here (no check). */
const treeOf = (id: Step7ArmId, options: FeelOptions): Tunables =>
  BENCH.includes(id) ? noReceiverBenchTunables(def(id).rules, blocksOf(id, options)) : step7Bundle(blocksOf(id, options));

/** The error a thunk throws (fails the test if it throws none). */
function thrown(run: () => unknown): Error {
  try {
    run();
  } catch (e) {
    return e as Error;
  }
  throw new Error("expected a throw");
}

describe("step 7's arm table (plan §5.1 to §5.3; AM-20 and AM-21 arms)", () => {
  it("defines the 48 arms in STEP7_ARM_IDS' order, each stamped pocket-1.s7 but H0's parts on the bench, on the league or the bench, on plan §5's base", () => {
    expect(STEP7_ARM_DEFS.map((d) => d.id)).toEqual([...STEP7_ARM_IDS]);
    expect(Object.isFrozen(STEP7_ARM_DEFS)).toBe(true);
    const h0 = step6ArmDef("H0")!;
    for (const d of STEP7_ARM_DEFS) {
      expect(d.rules, d.id).toBe(d.id === "JBH" || d.id === "JBPH" ? POCKET_1_S6_RULES : POCKET_1_S7_RULES);
      expect(d.step7.kind, d.id).toBe(BENCH.includes(d.id) ? "bench" : "league");
      expect(d.base, d.id).toBe(BASES[d.id]);
      expect("base" in d, d.id).toBe(BASES[d.id] !== undefined);
      if (d.base !== undefined) expect(isAnyArmId(d.base), d.id).toBe(true);
      // A league arm's step-7 base comes before it; the bench's step-7 arms come just before their step-6 bases.
      if (d.base !== undefined && (STEP7_ARM_IDS as readonly string[]).includes(d.base)) {
        const before = STEP7_ARM_IDS.indexOf(d.base as Step7ArmId) < STEP7_ARM_IDS.indexOf(d.id);
        expect(before, d.id).toBe(!BENCH.includes(d.id));
      }
      // Step 6's common fields: F5's clock with the push window, Half and Follows, must act per rusher, seed set 1, no pricing.
      expect([d.clock, d.patchSets, d.forcing, d.step3, d.step4, d.seedSet, d.pricing], d.id).toEqual([h0.clock, h0.patchSets, h0.forcing, h0.step3, h0.step4, 1, false]);
      expect("waitsOn" in d, d.id).toBe(false);
      expect(d.what.length > 0 && d.role.length > 0, d.id).toBe(true);
      expect(Object.isFrozen(d) && Object.isFrozen(d.step7), d.id).toBe(true);
    }
    for (const id of ["H0", "F5", "J28", "JX", "J0W", "JF12", ""]) expect(step7ArmDef(id), id).toBeUndefined();
  });

  it("gives each arm plan §5's sight and feel parts in their lists' order, its outs block, its registration and readings, its answers, ratings, mirror and passer, and nothing else", () => {
    for (const d of STEP7_ARM_DEFS) {
      const r = d.step7;
      expect(r.sight, d.id).toEqual(SIGHT[d.id]);
      if (r.sight !== undefined) expect(r.sight, d.id).toEqual(SIGHT_PARTS.filter((p) => r.sight!.includes(p)));
      expect(r.feel, d.id).toEqual(FEEL[d.id]);
      if (r.feel !== undefined) expect(r.feel, d.id).toEqual(FEEL_PARTS.filter((p) => r.feel!.includes(p)));
      expect(r.outs, d.id).toBe(ON_S6_OUTS.includes(d.id) ? "S6" : "S7");
      expect(r.sightOptions, d.id).toEqual(SIGHT_OPTIONS[d.id]);
      expect(r.feelAnswers, d.id).toEqual(FEEL_ANSWERS[d.id]);
      expect(r.onlyUnder, d.id).toEqual(ONLY_UNDER[d.id]);
      expect(r.ratings, d.id).toBe((STEP7_PROBE_IDS as readonly string[]).includes(d.id) ? STEP7_PROBE_RATINGS[d.id as (typeof STEP7_PROBE_IDS)[number]] : undefined);
      expect(r.mirror, d.id).toBe(MIRRORED.includes(d.id) ? true : undefined);
      expect(r.passer, d.id).toBe(PASSER[d.id]);
      const keys = ["kind", "outs", "sight", "sightOptions", "feel", "feelAnswers", "onlyUnder", "ratings", "mirror", "passer"].filter((k) => (r as unknown as Record<string, unknown>)[k] !== undefined);
      expect(Object.keys(r).sort(), d.id).toEqual(keys.sort());
    }
    // Each part alone on H0's tree, in plan §2's order (J2 the alarm, with the registration it needs).
    expect((["J1", "J2", "J3", "J4", "J5", "J6", "J7"] as const).map((id) => SIGHT[id]![SIGHT[id]!.length - 1])).toEqual(["registration", "alarm", "sidestep", "slide", "stepUpSizing", "contactChoice", "signs"]);
    // A registration that rolls (LOOKS or ONE_ROLL) takes the blocked catcher unseen (ruling G); every other tree keeps step 6's seen.
    for (const d of STEP7_ARM_DEFS) expect(d.step7.outs === "S7", d.id).toBe(targetsOf(d.id).includes("look") || targetsOf(d.id).includes("oneRoll"));
  });

  it("the probes: each pair's rating on every quarterback both sides at the filed values, every defender's agility on J23 and J27, the trait pocketAwareness granted on J24", () => {
    const QB = { kind: "ROLE", role: "QB", side: "BOTH" } as const;
    const set = (attr: string, value: number, role: "QB" | "DEFENSE" = "QB"): PlayerOverride => ({ attr, target: { kind: "ROLE", role, side: "BOTH" }, change: { op: "SET", value } });
    expect([...STEP7_PROBE_IDS]).toEqual([...Array.from({ length: 17 }, (_, i) => `J${String(i + 11)}`), ...Array.from({ length: 8 }, (_, i) => `JF${String(i + 4)}`)]);
    expect(Object.keys(STEP7_PROBE_RATINGS)).toEqual([...STEP7_PROBE_IDS]);
    expect(STEP7_PROBE_RATINGS).toEqual({
      J11: [set("awareness", 50)], J12: [set("awareness", 90)],
      J13: [set("pocketPatience", 50)], J14: [set("pocketPatience", 90)],
      J15: [set("agility", 50)], J16: [set("agility", 90)],
      J17: [set("strength", 50)], J18: [set("strength", 90)],
      J19: [set("poise", 50)], J20: [set("poise", 90)],
      J21: [set("mobility", 50), set("improvisation", 50)], J22: [set("mobility", 90), set("improvisation", 90)],
      J23: [set("agility", 50, "DEFENSE")],
      J24: [{ trait: "pocketAwareness", target: QB }],
      J25: [set("decisionMaking", 50)], J26: [set("decisionMaking", 90)],
      J27: [set("agility", 90, "DEFENSE")],
      JF4: [set("pocketFeel", 30)], JF5: [set("pocketFeel", 70)],
      JF6: [set("decisionMaking", 50)], JF7: [set("decisionMaking", 90)],
      JF8: [set("discipline", 30)], JF9: [set("discipline", 70)],
      JF10: [set("awareness", 50)], JF11: [set("awareness", 90)],
    });
    expect(Object.isFrozen(STEP7_PROBE_RATINGS)).toBe(true);
    for (const id of STEP7_PROBE_IDS) for (const o of STEP7_PROBE_RATINGS[id]) expect(() => checkPlayerOverride(o), id).not.toThrow();
    // Four pairs of probes share overrides on different trees (J0's and JF's); every other digest is its own.
    const digests = STEP7_PROBE_IDS.map((id) => ratingOverridesDigest(STEP7_PROBE_RATINGS[id]));
    expect(new Set(digests).size).toBe(STEP7_PROBE_IDS.length - 4);
    for (const [a, b] of [["J11", "JF10"], ["J12", "JF11"], ["J25", "JF6"], ["J26", "JF7"]] as const) {
      expect(ratingOverridesDigest(STEP7_PROBE_RATINGS[a]), `${a} and ${b}`).toBe(ratingOverridesDigest(STEP7_PROBE_RATINGS[b]));
      expect(SIGHT[a] === SIGHT[b] && FEEL[a] === undefined && FEEL[b] !== undefined, `${a} and ${b}`).toBe(true);
    }
    expect(ratingOverridesDigest(STEP7_PROBE_RATINGS.J24)).toBe("fnv1a:ca16be70");
  });

  it("the probes reach exactly the men they name on a league snapshot: both quarterbacks' rating set, every defender's agility set, the trait granted to both quarterbacks", () => {
    const { index, fixtures } = goldenFixtures("flat");
    const snap = buildFixture(index, fixtures[0]!).snapshot;
    const qbs = [String(snap.home.offense.quarterback), String(snap.away.offense.quarterback)];
    const playerOf = (s: typeof snap, id: string) => (s.home.players[id] ?? s.away.players[id])!;
    const everyone = [...Object.keys(snap.home.players), ...Object.keys(snap.away.players)];
    for (const id of STEP7_PROBE_IDS) {
      const overrides = STEP7_PROBE_RATINGS[id];
      const after = applyRatingOverrides(snap, overrides);
      const reached = new Set<string>();
      for (const o of overrides) {
        const men = ratingOverrideTargets(snap, o);
        if (o.target.kind === "ROLE" && o.target.role === "QB") expect(men, id).toEqual(qbs);
        else expect(men, id).toHaveLength(22);
        for (const man of men) {
          reached.add(man);
          if (isTraitGrant(o)) {
            expect(playerOf(snap, man).attributes.traits.has(o.trait), `${id} ${man} before`).toBe(false);
            expect(playerOf(after, man).attributes.traits.has(o.trait), `${id} ${man}`).toBe(true);
          } else if (o.change.op === "SET") {
            expect(getAttr(playerOf(after, man).attributes.values, registryAttr(o.attr)), `${id} ${man}`).toBe(o.change.value);
          }
        }
      }
      for (const man of everyone) if (!reached.has(man)) expect(playerOf(after, man), `${id} ${man}`).toBe(playerOf(snap, man));
    }
  });
});

describe("the counts (plan §5.4; AM-21 arms): what each of the owner's answers plays", () => {
  it("every arm but JF3 under the count and JF10 and JF11 under one rating: 47, 46, 49 and 48 runs with H0; the tick moves nothing", () => {
    for (const o of everyFeelOptions()) {
      const expected = STEP7_ARM_IDS.filter((id) => !(id === "JF3" && o.grounding === "COUNT") && !((id === "JF10" || id === "JF11") && o.tackleBox === "ONE_RATING"));
      expect(step7ArmIdsUnder(o), JSON.stringify(o)).toEqual(expected);
      expect(step7ArmIdsUnder(o).every((id) => playedUnder(id, o)), JSON.stringify(o)).toBe(true);
      expect(step7RunIdsUnder(o), JSON.stringify(o)).toEqual(["H0", ...expected]);
      expect(Object.isFrozen(step7RunIdsUnder(o))).toBe(true);
    }
    const runs = (tackleBox: FeelOptions["tackleBox"], grounding: FeelOptions["grounding"]): number => step7RunIdsUnder({ ...RECOMMENDED, tackleBox, grounding }).length;
    expect([runs("ONE_RATING", "CALL"), runs("ONE_RATING", "COUNT"), runs("TWO_JUDGMENTS", "CALL"), runs("TWO_JUDGMENTS", "COUNT")]).toEqual([47, 46, 49, 48]);
    expect(step7RunIdsUnder()).toEqual(step7RunIdsUnder(RECOMMENDED));
    // An arm-set is one arm on one seed set: 94 under the recommended answers, 86 on the league and 8 on the bench.
    const recommended = step7RunIdsUnder();
    const bench = recommended.filter((id) => BENCH.includes(id as Step7ArmId));
    expect([2 * recommended.length, 2 * (recommended.length - bench.length), 2 * bench.length]).toEqual([94, 86, 8]);
    // Every id of STEP7_RUN_IDS is played under some answers, and only those.
    expect(new Set(everyFeelOptions().flatMap((o) => step7RunIdsUnder(o)))).toEqual(new Set(STEP7_RUN_IDS));
    expect(() => step7ArmIdsUnder({ ...RECOMMENDED, grounding: "MAYBE" as FeelOptions["grounding"] })).toThrow("step7ArmIdsUnder: the grounding answer MAYBE is not one of CALL, COUNT");
    expect(() => step7RunIdsUnder({ ...RECOMMENDED, tackleBox: "BOTH" as FeelOptions["tackleBox"] })).toThrow("step7ArmIdsUnder: the tackle-box answer BOTH is not one of ONE_RATING, TWO_JUDGMENTS");
  });
});

describe("the clauses each arm reads (plan §6.1's arm-read column; AM-20 clauseArms)", () => {
  const file = loadFiled(join(import.meta.dirname, "..", FILED_PATH));
  const clause = new Map(file.bands.clauses.map((c) => [c.id, c]));
  const order = file.bands.clauses.map((c) => c.id);
  const carrying = (part: SightPart): string[] => STEP7_ARM_IDS.filter((id) => SIGHT[id]?.includes(part) === true);
  /** The structural clause each sight part carries (AM-20 `clauseArms`); registration and signs carry none. */
  const PART_CLAUSE: Readonly<Partial<Record<SightPart, string>>> = {
    alarm: "s7.alarmMix", contactChoice: "s7.contactBranches", slide: "s7.oneSlide", sidestep: "s7.sidestepEligibility", stepUpSizing: "s7.stepUpSack",
  };
  const ARM_READ: Readonly<Record<string, readonly string[]>> = {
    "s7.bench.gap": ["JB0"],
    "s7.bench.interior": ["JBP"],
    "s7.bench.edgeFree": ["JBP"],
    "s7.awarenessProbe.p2s": ["J12"],
    "s7.awarenessProbe.clean": ["J12"],
    "s7.patienceProbe.pressure": ["J14"],
    "s7.patienceProbe.p2s": ["J14"],
    "s7.pressure": ["J0"],
    "s7.sack": ["J0"],
    "s7.hitOrSack": ["J0"],
    "s7.pressuredReachingHit": ["J0"],
    "s7.agilityProbe.sacks": ["J16"],
    "s7.agilityProbe.sidestep": ["J16"],
    "s7.strengthProbe": ["J18"],
    "s7.earlyShare": ["J0"],
    "s7.sidestepWon": ["J0"],
    "s7.alarmMix": carrying("alarm"),
    "s7.contactBranches": carrying("contactChoice"),
    "s7.intByClass": ["J0", "JF"],
    "s7.oneSlide": carrying("slide"),
    "s7.sidestepEligibility": carrying("sidestep"),
    "s7.mirror": ["J0M"],
    "s7.informationArms": ["J8", "J9", "J10"],
    "s7.ratingProbes": ["J12", "J16", "J18", "J20"],
    "s7.stepUpSack": carrying("stepUpSizing"),
    "s7.x3": ["J0"],
    "s7.falsifiers": ["J0"],
    "guard.mix": ["J0", "JF"],
    "guard.byClass": ["J0", "JF"],
  };

  it("names only clauses the filing holds, a graded or structural one in graded, a reported one or s7.informationArms in reported, in the filing's order, the guard last", () => {
    for (const d of STEP7_ARM_DEFS) {
      for (const id of d.graded) {
        const c = clause.get(id);
        expect(["7", "guard"], `${d.id}: ${id} is a step-7 or guard clause`).toContain(c?.step);
        expect(["graded", "structural"], `${d.id} grades ${id}`).toContain(c?.kind);
        expect(c?.comparator, `${d.id} grades ${id}`).not.toBe("proof:report");
      }
      for (const id of d.reported) {
        const c = clause.get(id);
        expect(c?.step, `${d.id}: ${id} is a step-7 clause`).toBe("7");
        expect(c?.kind === "reported" || c?.comparator === "proof:report", `${d.id} reports ${id}`).toBe(true);
      }
      const named = [...d.graded, ...d.reported];
      expect(new Set(named).size, d.id).toBe(named.length);
      const s7 = (ids: readonly string[]): string[] => ids.filter((id) => id.startsWith("s7."));
      expect(s7(d.graded), `${d.id}: graded in the filing's order`).toEqual(order.filter((id) => s7(d.graded).includes(id)));
      expect(s7(d.reported), `${d.id}: reported in the filing's order`).toEqual(order.filter((id) => s7(d.reported).includes(id)));
      const guard = d.graded.filter((id) => id.startsWith("guard."));
      expect(d.graded.slice(d.graded.length - guard.length), `${d.id}: the guard last`).toEqual(guard);
    }
  });

  it("reads each s7 clause on exactly the arms plan §6.1 names, every one of them on some arm; only J0 and JF carry the guard (AM-16)", () => {
    const read = new Map<string, string[]>();
    for (const d of STEP7_ARM_DEFS) for (const id of [...d.graded, ...d.reported]) read.set(id, [...(read.get(id) ?? []), d.id]);
    expect(Object.fromEntries(read)).toEqual(ARM_READ);
    const s7Clauses = file.bands.clauses.filter((c) => c.step === "7").map((c) => c.id);
    expect(s7Clauses).toHaveLength(27);
    expect(s7Clauses.filter((id) => !read.has(id))).toEqual([]);
    for (const id of ["J0", "JF"] as const) expect(def(id).graded.slice(-2), id).toEqual(["guard.mix", "guard.byClass"]);
    expect(def("J0").reported).toEqual(["s7.pressuredReachingHit", "s7.sidestepWon"]);
    // The part-alone arms read only their part's structural clause (registration and signs have none: J1 and J7 read nothing),
    // and the probes' lower arms, JFE to JF2 and the bench's step-6 arms read their parts' structural clauses and nothing else.
    const partClauses = (id: Step7ArmId): string[] => order.filter((c) => (SIGHT[id] ?? []).some((p) => PART_CLAUSE[p] === c));
    expect([...def("J4").graded]).toEqual(["s7.oneSlide"]);
    expect([partClauses("J1"), partClauses("J7"), partClauses("JBH")]).toEqual([[], [], []]);
    expect(partClauses("J11")).toEqual(["s7.alarmMix", "s7.contactBranches", "s7.oneSlide", "s7.sidestepEligibility", "s7.stepUpSack"]);
    for (const id of ["J1", "J7", "JBH", "JBPH", "J11", "J13", "JFE", "JFT", "JF1", "JF2"] as const) {
      expect(def(id).reported, id).toEqual([]);
      expect([...def(id).graded], id).toEqual(partClauses(id));
    }
  });
});

describe("the refusals in this build: no target measured; the first half's and the second half's petitions lifted, the one roll's two (P13r, P21r) lifted", () => {
  it("J10 is J0 with the registration ONE_ROLL and nothing else, J0's outs block included, so it waits on J0's petitions (ruling G) and the one roll's P13r and P21r (ruling F)", () => {
    expect(def("J10").step7).toEqual({ ...def("J0").step7, sightOptions: { ...DESIGN_SIGHT_OPTIONS, registration: "ONE_ROLL" } });
    expect(def("J10").step7.outs).toBe("S7");
    expect(step7ArmPetitions("J10")).toEqual(["P13", "P13r", "P14", "P15", "P21", "P21r"]);
    expect(step7ArmPetitions("J10")!.filter((p) => p !== "P13r" && p !== "P21r")).toEqual(step7ArmPetitions("J0"));
    // With every other petition granted, J10's tree waits on each of the one roll's two, P13r first.
    expect(step7ArmRefusal("J10", { ...GRANTED, P13r: false, P21r: false }, RECOMMENDED, TEST_TARGETS)).toBe(waits("J10", J10_SIX, ["P13r", "P21r"]));
    expect(step7ArmRefusal("J10", { ...GRANTED, P21r: false }, RECOMMENDED, TEST_TARGETS)).toBe(waits("J10", J10_SIX, ["P21r"]));
    expect(step7ArmRefusal("J10", GRANTED, RECOMMENDED, TEST_TARGETS)).toBeUndefined();
  });

  it("each arm's targets and petitions: the look target under LOOKS, J10's one-roll target, the petitions its leaves wait on (P23 only with the call)", () => {
    for (const id of STEP7_ARM_IDS) {
      expect(step7ArmTargets(id), id).toEqual(targetsOf(id));
      expect(step7ArmPetitions(id), id).toEqual(PETITIONS[id]);
      expect(step7ArmPetitions(id, COUNT), id).toEqual(PETITIONS[id].filter((p) => p !== "P23"));
      expect(step7ArmPetitions(id, TWO), id).toEqual(PETITIONS[id]);
    }
    expect([...STEP7_ARM_PETITION_NAMES]).toEqual(["P13", "P13r", "P14", "P15", "P21", "P21r", "P22", "P23", "P24"]);
    for (const id of ["H0", "F5", "J0W", "J28", ""]) {
      expect(step7ArmTargets(id), id).toBeUndefined();
      expect(step7ArmPetitions(id), id).toBeUndefined();
    }
  });

  it("on a test's seam with no target measured, every arm that draws a look is refused on it, the part-alone arms with a gated leaf on their petitions, JF10 and JF11 under one rating; J5, J7, JBH and JBPH build", () => {
    // The bundle commit put the look target (50) and J10's (37) in the overlays; the seam {} stands for the build before it.
    const NONE: Step7Targets = Object.freeze({});
    const refusal = (id: string, petitions: StampPetitions = {}, options: FeelOptions = RECOMMENDED): string | undefined => step7ArmRefusal(id, petitions, options, NONE);
    for (const id of STEP7_ARM_IDS) {
      const want = !playedUnder(id, RECOMMENDED)
        ? notUnder(id, "TWO_JUDGMENTS", "ONE_RATING, CALL and TO_THE_TENTH")
        : targetsOf(id).length > 0
          ? unmeasured(id, targetsOf(id)[0]!)
          : PETITIONS[id].some(WITHHELD_AT_BUILD)
            ? waits(id, PETITIONS[id], PETITIONS[id].filter(WITHHELD_AT_BUILD))
            : undefined;
      expect(refusal(id), id).toBe(want);
    }
    // Only the arms that read no target and no withheld petition build: FIRST_LOOK's J2 and the part-alone arms J3 to J7, and the bench's H0 parts.
    expect(STEP7_ARM_IDS.filter((id) => refusal(id) === undefined)).toEqual(["J2", "J3", "J4", "J5", "J6", "J7", "JBH", "JBPH"]);
    // In order: the answers, then the targets, then the petitions.
    expect(refusal("JF3", {}, COUNT)).toBe(notUnder("JF3", "CALL", "ONE_RATING, COUNT and TO_THE_TENTH"));
    expect(step7ArmRefusal("JF10", GRANTED, RECOMMENDED, TEST_TARGETS)).toBe(notUnder("JF10", "TWO_JUDGMENTS", "ONE_RATING, CALL and TO_THE_TENTH"));
    expect(refusal("JF11", {}, TWO)).toBe(unmeasured("JF11", "look"));
    expect(refusal("J0", GRANTED)).toBe(unmeasured("J0", "look"));
    // With the targets on a test's seam, J0 builds at this build's flags (the lift put its four in); J10 still waits on the one roll's two.
    expect(step7ArmRefusal("J0", {}, RECOMMENDED, TEST_TARGETS)).toBeUndefined();
    expect(step7ArmRefusal("J10", {}, RECOMMENDED, TEST_TARGETS)).toBeUndefined();
    expect(step7ArmRefusal("J10", { P13r: false, P21r: false }, RECOMMENDED, TEST_TARGETS)).toBe(waits("J10", J10_SIX, ["P13r", "P21r"]));
    expect(step7ArmRefusal("J0", { P13: false, P14: false, P15: false, P21: false }, RECOMMENDED, TEST_TARGETS)).toBe(waits("J0", J0_FOUR, J0_FOUR));
    // Each target is read on its own: the look target builds J0 and not J10, the one-roll target J10 and not J0.
    expect(step7ArmRefusal("J0", GRANTED, RECOMMENDED, { look: 50 })).toBeUndefined();
    expect(step7ArmRefusal("J10", GRANTED, RECOMMENDED, { look: 50 })).toBe(unmeasured("J10", "oneRoll"));
    expect(step7ArmRefusal("J10", GRANTED, RECOMMENDED, { oneRoll: 37 })).toBeUndefined();
    expect(step7ArmRefusal("J1", GRANTED, RECOMMENDED, { oneRoll: 37 })).toBe(unmeasured("J1", "look"));
    // FIRST_LOOK reads no target: J2 builds at the build's flags and, with P13 withheld by a test, waits on P13 alone.
    expect(step7ArmRefusal("J2", {}, RECOMMENDED, {})).toBeUndefined();
    expect(step7ArmRefusal("J2", { P13: false }, RECOMMENDED, {})).toBe(waits("J2", ["P13"], ["P13"]));
    expect(step7ArmRefusal("J2", { P13: false }, RECOMMENDED, {})).toContain(", and waits on petition P13 (");
    expect(step7ArmRefusal("J2", { P13: false }, RECOMMENDED, {})).toContain(" until the petition is lifted (not yet: P13); ");
    expect(step7ArmRefusal("J1", { P13: false, P21: false }, RECOMMENDED, { look: 50 })).toContain(", and waits on petitions P13 and P21 (");
    for (const id of ["H0", "F5", "E9", "D1", "A0", "J28", ""]) expect(step7ArmRefusal(id), id).toBeUndefined();
    // This build's own targets (the bundle commit, 2026-12-16): the look target 50 and J10's 37 are in, so only JF10 and JF11 (the answers) are refused at its flags (J10 plays: P13r and P21r are lifted, J1).
    expect(recordedStep7Targets()).toEqual({ look: 50, oneRoll: 37 });
    expect(STEP7_ARM_IDS.filter((id) => step7ArmRefusal(id) === undefined && playedUnder(id, RECOMMENDED))).toEqual(STEP7_ARM_IDS.filter((id) => playedUnder(id, RECOMMENDED)));
    expect(step7ArmRefusal("J10")).toBeUndefined();
    expect(step7ArmRefusal("J10", { P13r: false })).toBe(waits("J10", J10_SIX, ["P13r"]));
    expect(step7ArmRefusal("J0")).toBeUndefined();
    expect(() => step7ArmRefusal("J0", {}, { ...RECOMMENDED, guessTick: "SOMETIMES" as FeelOptions["guessTick"] })).toThrow("step7ArmRefusal J0: the tick answer SOMETIMES is not one of TO_THE_TENTH, AT_MOST_HALF");
  });

  it("armById refuses each as the step-7 harness's; buildStep7Arm refuses by the same words and builds J5, J7, JBH and JBPH; nothing else builds one", () => {
    for (const d of STEP7_ARM_DEFS) {
      const refusal = step7ArmRefusal(d.id);
      const e = thrown(() => armById(d.id));
      expect(e, d.id).toBeInstanceOf(EngineRulesError);
      expect(e.message, d.id).toBe(`arms: ${refusal ?? step7HarnessOnly(d.id)}: nothing plays it`);
      expect([armRefusal(d.id), step5ArmRefusal(d.id), step6ArmRefusal(d.id)], d.id).toEqual([undefined, undefined, undefined]);
      if (refusal !== undefined) {
        const b = thrown(() => buildStep7Arm(d));
        expect(b, d.id).toBeInstanceOf(EngineRulesError);
        expect(b.message, d.id).toBe(`arms: ${refusal}: nothing plays it`);
      } else {
        const arm = buildStep7Arm(d);
        expect([arm.id, arm.rules], d.id).toEqual([d.id, d.rules]);
        expect(arm.tunables, d.id).toEqual(treeOf(d.id, RECOMMENDED));
      }
    }
    expect(step7HarnessOnly("J5")).toBe("J5 is one of step 7's arms, built only by buildStep7Arm (the step-7 harness's builder, under the owner's answers as AM-21 files them), never by armById");
    // With the recorded targets and every petition lifted nothing is refused: the default build holds J10 with the rest (J1).
    expect(step7ArmsWith().has("J10")).toBe(true);
    const built = [...everyArm(), ...step5Arms()].map((a) => a.id as string);
    expect(built.filter((id) => (STEP7_ARM_IDS as readonly string[]).includes(id))).toEqual([]);
  });

  it("each arm's petition list is exactly what checkStamp refuses its tree on: one needed petition withheld refuses it, any other does not", () => {
    for (const options of [RECOMMENDED, COUNT, TWO]) {
      for (const id of step7ArmIdsUnder(options)) {
        const tree = treeOf(id, options);
        const rules = def(id).rules;
        const needed = step7ArmPetitions(id, options)!;
        expect(checkStamp(tree, rules, id, GRANTED), id).toBe(tree);
        expect(step7ArmRefusal(id, GRANTED, options, TEST_TARGETS), id).toBeUndefined();
        // At the build's own flags only the one roll's two are out (J10 needs both).
        expect(step7ArmRefusal(id, {}, options, TEST_TARGETS), id).toBe(needed.some(WITHHELD_AT_BUILD) ? waits(id, needed, needed.filter(WITHHELD_AT_BUILD)) : undefined);
        for (const p of STEP7_ARM_PETITION_NAMES) {
          const withheld = { ...GRANTED, [p]: false };
          const run = (): unknown => checkStamp(tree, rules, id, withheld);
          if (needed.includes(p)) {
            expect(run, `${id} without ${p}`).toThrow(new RegExp(`\\bpetition ${p} is lifted\\b`));
            expect(step7ArmRefusal(id, withheld, options, TEST_TARGETS), `${id} without ${p}`).toBe(waits(id, needed, [p]));
            expect(() => buildStep7Arm(def(id), options, TEST_TARGETS, withheld), `${id} without ${p}`).toThrow(`arms: ${waits(id, needed, [p])}: nothing plays it`);
          } else {
            expect(run, `${id} without ${p}`).not.toThrow();
            expect(step7ArmRefusal(id, withheld, options, TEST_TARGETS), `${id} without ${p}`).toBeUndefined();
          }
        }
      }
    }
    // Step 6's four, which every outs block reads, are in contracts since the step-6 lift: withheld by a test, checkStamp still refuses.
    expect(() => buildStep7Arm(def("J5"), RECOMMENDED, TEST_TARGETS, { ...GRANTED, P9: false })).toThrow(/until petitions P9, P10, P11 and P12 are in contracts \(not yet: P9\)/);
  });
});

describe("built on a test's own targets and petitions (never a run): F5's tree with each arm's blocks, or the bench's", () => {
  let table: ReadonlyMap<Step7ArmId, Step7Arm> | undefined;
  const others = (): readonly Arm[] => [...everyArm(), ...step5Arms(), ...step6ArmsWith(RECOMMENDED_OUTS_OPTIONS, STEP6_PETITIONS_GRANTED).values()];
  /** Every step-7 arm under the recommended answers, checked against every arm of steps 1 to 6, built once. */
  const built = (): ReadonlyMap<Step7ArmId, Step7Arm> => (table ??= step7ArmsWith(RECOMMENDED, TEST_TARGETS, GRANTED, others()));
  const a = (id: Step7ArmId): Step7Arm => built().get(id)!;

  it("builds every arm the recommended answers play, JF as pocket-1.s7's design bundle, J0 as the same without the feel block, each arm on its blocks", () => {
    const arms = built();
    expect([...arms.keys()]).toEqual([...step7ArmIdsUnder(RECOMMENDED)]);
    expect(a("JF").tunables).toEqual(step7Bundle(step7DesignBlocks(TEST_TARGETS, RECOMMENDED)));
    expect(a("J0").tunables).toEqual(step7Bundle({ outs: POCKET_1_S7_OUTS, sight: sightBlockOf(SIGHT_PARTS, DESIGN_SIGHT_OPTIONS, TEST_TARGETS) }));
    for (const arm of arms.values()) {
      const d = def(arm.id);
      expect(arm.rules, arm.id).toBe(d.rules);
      expect(arm.tunables, arm.id).toEqual(treeOf(arm.id, RECOMMENDED));
      expect(arm.tunables.engineRules?.name, arm.id).toBe(d.rules);
      expect(arm.overlayDigest, arm.id).toBe(arm.digest);
      expect(arm.digest, arm.id).toBe(overlayDigestOf(arm.tunables));
      expect(arm.tunablesDigest, arm.id).toBe(stableDigest(arm.tunables));
      expect(arm.patches, arm.id).toEqual(POCKET_1_S5A_LEAVES);
      expect(arm.base, arm.id).toBe(BASES[arm.id]);
      expect([arm.graded, arm.reported], arm.id).toEqual([d.graded, d.reported]);
      expect(arm.ratingOverridesDigest, arm.id).toBe(ratingOverridesDigest(d.step7.ratings));
      expect(arm.mirror, arm.id).toBe(MIRRORED.includes(arm.id));
      expect(arm.passer, arm.id).toBe(PASSER[arm.id]);
      expect(arm.feelOptions, arm.id).toEqual(FEEL[arm.id] === undefined ? undefined : { ...RECOMMENDED, ...(FEEL_ANSWERS[arm.id] ?? {}) });
      expect(["sight" in arm.tunables.pocket, "feel" in arm.tunables.pocket], arm.id).toEqual([SIGHT[arm.id] !== undefined, FEEL[arm.id] !== undefined]);
      expect(Object.isFrozen(arm) && Object.isFrozen(arm.tunables), arm.id).toBe(true);
      expect(checkStamp(arm.tunables, arm.rules, arm.id, GRANTED), arm.id).toBe(arm.tunables);
    }
    // JFE is J0 with the feel block at the truth; JF3 is JF counting the wrong throwaway.
    expect(a("JFE").tunables.pocket.feel).toEqual({ guess: "TRUTH", boxFeel: "TRUTH" });
    const { feel: _feel, ...jfePocket } = a("JFE").tunables.pocket;
    const { engineRules: _s1, ...jfeDials } = a("JFE").tunables;
    const { engineRules: _s2, ...j0Dials } = a("J0").tunables;
    expect({ ...jfeDials, pocket: jfePocket }).toEqual(j0Dials);
    expect(a("JF3").feelOptions).toEqual(COUNT);
    expect(a("JF3").tunables.pocket.feel).toEqual({ ...a("JF").tunables.pocket.feel, grounding: "COUNT" });
  });

  it("the probes and the mirrors play their tree's dials, told apart by their ratings and mirror, the bench's two passers by the passer; every other pair differs in its dials", () => {
    const arms = built();
    const onJ0 = ["J0M", ...STEP7_PROBE_IDS.filter((id) => id.startsWith("J") && !id.startsWith("JF"))];
    for (const id of onJ0) expect(a(id as Step7ArmId).digest, id).toBe(a("J0").digest);
    for (const id of ["JFM", "JF4", "JF5", "JF6", "JF7", "JF8", "JF9"] as const) expect(a(id).digest, id).toBe(a("JF").digest);
    expect([a("JBP").digest, a("JBPH").digest]).toEqual([a("JB0").digest, a("JBH").digest]);
    // 46 arms: J0's 19, JF's 8, the bench's two pairs, and 15 arms with dials of their own.
    expect(new Set([...arms.values()].map((x) => x.digest)).size).toBe(19);
    // The check is by (rules, dials, ratings, mirror, passer): an arm built twice is refused as a duplicate.
    const j1 = buildStep7Arm(def("J1"), RECOMMENDED, TEST_TARGETS, GRANTED);
    expect(() => step7ArmsWith(RECOMMENDED, TEST_TARGETS, GRANTED, [j1])).toThrow(
      /^arms: J1 and J1 have the same rules pocket-1\.s7, the same dials fnv1a:[0-9a-f]{8}, the same ratings none, the same mirror and the same passer; /,
    );
  });

  it("under each of the eight options every arm it plays builds and stays distinct, each answer reaching only the feel block's leaves", () => {
    const j0 = a("J0").tunables;
    for (const o of everyFeelOptions()) {
      const under = step7ArmsWith(o, TEST_TARGETS, GRANTED);
      expect([...under.keys()], JSON.stringify(o)).toEqual([...step7ArmIdsUnder(o)]);
      for (const arm of under.values()) {
        const feel = FEEL[arm.id];
        const played: FeelOptions = { ...o, ...(FEEL_ANSWERS[arm.id] ?? {}) };
        expect(arm.tunables.pocket.feel, `${arm.id} ${JSON.stringify(o)}`).toEqual(feel === undefined ? undefined : feelBlockOf(feel, played));
        expect(arm.feelOptions, arm.id).toEqual(feel === undefined ? undefined : played);
        if (feel === undefined) expect(arm.tunables, arm.id).toEqual(a(arm.id).tunables);
      }
      expect(under.get("J0")!.tunables).toEqual(j0);
    }
  });
});
