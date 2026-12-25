/**
 * ADR-089 step 1 — THE ARMS (`src/pocket/arms.ts`; plan §7.2 items 2 and 11, §9.3; readings O23 to
 * O28, O32, O33; N7, N9).
 *
 *  1. Every patch of every patch set applies to `DEFAULT_TUNABLES` (from its filed current value to
 *     its proposed value), and only the leaves it names move.
 *  2. The design overlay's two 1-14 ranges (the push window and the approach card) agree, and the
 *     overlays are the design's dials (theta 11, k 2, beta 0.5; R 5 and 8; the proof overlays R 4, 6).
 *  3. The table is §9.3's: 17 arms, A0 to A15 and A0b; the bases (O32); A15 and A0b on seed set 2;
 *     the pricing arms labelled; every graded or reported clause id is one the filing holds.
 *  4. Every arm's digest is stable (the same on a rebuild and pinned for A0 and A1) and distinct
 *     from every other arm's and proof overlay's (O28); a stamped arm's stamp is its digest.
 *  5. `armOfDigest` maps every stamped arm and both proof overlays, and refuses an unknown digest (N9).
 *  6. Every arm's tunables are frozen at every depth (N7); a legacy arm carries no stamp and no block.
 *
 * Step 2 (plan §4.1, §4.2; AM-1's base map), in the describes after these, which are step 1's and
 * unchanged:
 *  7. `HALF` and `FOLLOWS` are `rules.ts`'s `POCKET_1_S2_LEAVES`, split, appended after step 1's
 *     patch sets; together they are `HORIZONS`' leaves and values, and `HORIZONS` is as it was.
 *  8. The per-step lists: step 1's 17 unchanged; B1 to B7; step 2's run list A0, A14, A1, A5, A11,
 *     B1 to B7; `--arms` per step.
 *  9. The step-2 table is plan §4.1's, row by row; each base is AM-1's filed map and the previous
 *     step's arm with the same settings except this step's mechanisms; the clauses are the filing's.
 * 10. Every B arm is stamped `pocket-1.s2` at its own digest, B3 is the bundle itself, B5 is A5 plus
 *     the horizons (pkA's A123); the forcing key is present exactly on B1, B3, B4 and B6.
 * 11. The 26 digests of the union are distinct and `armOfDigest` maps every stamped one.
 * 12. The mechanisms: step 2's four appended, and each B arm's exclusive set against its base.
 *
 * Step 3 (plan §5.1, §4.2; AM-2's references), in the last describes:
 * 13. C1 to C16 and step 3's run list (the bases A0, A14, A1, A11, B3, B6, B5, then the C arms) are
 *     arms of this build: `isAnyArmId` and `isRunIdOf(3, ...)` take them, `isArmId` and step 1's and
 *     step 2's run lists do not; `ALL_ARM_IDS` gains them after step 2's, and step 1's and step 2's
 *     lists are unchanged.
 * 14. The table is plan §5.1's, row by row: clock, patches, forcing, rules, base, each arm's step-3
 *     blocks (reading, origins, hold, picture, late block, climb lane), the graded and reported
 *     clauses (the filing's step-3 rows, every one carried); the held references are AM-2's, read
 *     back out of the committed text.
 * 15. Every C arm but C13 is stamped `pocket-1.s3` at its own digest and C1 is the bundle itself at
 *     `POCKET_1_S3_DIGEST`; C13 is B3 plus `LATE` stamped `pocket-1.s2`; C15 is C1 plus
 *     `BAND_EDGES`; each is its patches, clock and blocks built afresh; each moves only its own
 *     leaves against its base; the digests of the whole union are distinct and `armOfDigest` maps
 *     every stamped one.
 * 16. C14 waits on P17, which is in contracts (E4b): the table builds it like the others, with its
 *     late block on shape L, and no arm is refused (`pocketP17Withheld.test.ts` keeps the refusal's
 *     path, with P17 withheld in that suite only).
 * 17. The mechanisms: step 3's five appended; each C arm's exclusive set against its base.
 * 18. AM-3's base map (C1 on B3, C2 on B6, C11 on B3), filed (ADR-089 Appendix G, G.9) and on a
 *     stand-in entry, names arms of this build; an id past C16 does not. The committed amendments
 *     file is read, never written; `pocket --step 3` (K4) takes C14.
 *
 * Step 4's arm ids (plan §4, §5; ADR-089 §6.4), named and inert, in the last describe:
 * 19. D1 to D17 and step 4's run list (the bases A0, A14, A1, A11, C1, C2, C14, then the D arms) are
 *     arms of this build: `isAnyArmId` and `isRunIdOf(4, ...)` take them, `isArmId` and steps 1 to
 *     3's run lists do not; `ALL_ARM_IDS` gains them after step 3's, and steps 1 to 3's lists are
 *     unchanged. `STEP4_ARM_BASES` is plan §4's base column.
 * 20. Since P6, P7 and P8 are in contracts, every D arm is built and played: `armById` builds a D
 *     id, `everyArm()` and the digests carry the D arms after step 3's, and `--arms` takes a D id.
 * 21. AM-6's base map (D1 on C1, D2 on C2, D6 on C2) on a stand-in entry names arms of this build;
 *     an id past D17 does not. The committed amendments file is read, never written.
 *
 * Step 5's arm ids (ADR-089 step 5, plan §5.1, §5.2, §9 order item 1), named and inert, in the last
 * describe:
 * 22. E0 to E10 (5a) and F0 to F14, G1, G2 (5b) are arms of this build: `isAnyArmId` takes them,
 *     and `isRunIdOf("5a" | "5b", ...)` takes each half's run list (5a: E0 to E10; 5b: D1, F1 to
 *     F14, F0, G1, G2); steps 1 to 4's lists do not; `ALL_ARM_IDS` gains them after step 4's, and
 *     steps 1 to 4's lists, arms and digests are unchanged.
 * 23. E0 and E2 to E8 are defined (plan §5.1); `armById` refuses the rest by name (E1, E9, E10 and
 *     F1 to F14 until the 5a fit; F0, G1, G2 until the 5b selection), `everyArm()` stays steps 1 to
 *     4's. With a test's own fit and selection (`step5ArmsWith`) every arm builds: F0 restamps its
 *     grid arm (R-9, `restampOf`), O28 is distinct (rules name, dials), and a fit on today's deltas
 *     defines neither E1 nor E9 ("E9 is E8").
 * 24. AM-8's base maps (5a: E9 on E0; 5b: F5 on D1, F0 on F5) on a stand-in entry name arms of this
 *     build; an id past E10 or F14 does not. The committed amendments file is read, never written.
 *
 * Step 6's arm ids (ADR-089 step 6, plan §3.1 item 2), named and inert, are tested in
 * `pocketStep6K0.test.ts`, and step 7's and its second grading's (step-7 plan §3.1 item 2) in
 * `pocketStep7K0.test.ts`; here `ALL_ARM_IDS` and `ARM_STEPS` carry them after step 5's.
 */
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyTunablePatch, DEFAULT_TUNABLES } from "@ff/engine";
import { readFileSync } from "node:fs";
import { amendmentsProblems, AMENDMENTS_PATH, guardFor, loadAmendments } from "../src/pocket/amendments.js";
import {
  ALL_ARM_IDS,
  ARM_DEFS,
  ARM_IDS,
  armById,
  buildArm,
  exclusiveMechanisms,
  FOLLOWS,
  HALF,
  HEELS,
  HOLD,
  HORIZONS,
  isAnyArmId,
  isArmId,
  isRunIdOf,
  isStep2ArmId,
  isStep3ArmId,
  isStep4ArmId,
  LATE,
  lOverlay,
  MECHANISMS,
  PAST_ONLY,
  PATCH_SET_NAMES,
  PATCH_SETS,
  runIdsOf,
  STEP1_RUN_IDS,
  STEP2_ARM_IDS,
  STEP2_RUN_IDS,
  STEP3_ARM_DEFS,
  STEP3_ARM_IDS,
  STEP3_RUN_IDS,
  STEP4_ARM_BASES,
  STEP4_ARM_IDS,
  STEP4_RUN_IDS,
  STEP5A_ARM_IDS,
  STEP5A_RUN_IDS,
  STEP5B_ARM_IDS,
  STEP5B_RUN_IDS,
  STEP6_ARM_IDS,
  STEP5_DEFINED_AT_FIT,
  STEP5_DEFINED_AT_SELECTION,
  isStep5aArmId,
  isStep5bArmId,
  step5ArmRefusal,
  ARM_STEPS,
  AM2_REFERENCES,
  OTHER_PICTURE,
  type ArmDef,
  type ArmStep,
} from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { loadFiled } from "../src/pocket/filed.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import {
  EngineRulesError,
  POCKET_1_S1_RULES,
  POCKET_1_S2_RULES,
  POCKET_1_S2_LEAVES,
  POCKET_1_S3_CLIMB_LANE,
  POCKET_1_S3_FREE_RUN,
  POCKET_1_S3_LATE_BLOCK,
  POCKET_1_S4_RULES,
  withOverlay,
} from "../src/pocket/rules.js";
import { STEP4_ARM_DEFS as STEP4_DEFS } from "../src/pocket/arms.js";

/** The value at a dotted tunable path (numeric segments index arrays). */
function leafAt(root: unknown, path: string): unknown {
  let node: unknown = root;
  for (const part of path.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/** Every leaf of a tree, by dotted path. */
function leaves(value: unknown, path = ""): Map<string, unknown> {
  const out = new Map<string, unknown>();
  if (typeof value !== "object" || value === null) {
    out.set(path, value);
    return out;
  }
  for (const [k, v] of Object.entries(value)) for (const [p, x] of leaves(v, path === "" ? k : `${path}.${k}`)) out.set(p, x);
  return out;
}

function nodes(value: unknown, path = "$"): [string, object][] {
  if (typeof value !== "object" || value === null) return [];
  return [[path, value], ...Object.entries(value).flatMap(([k, v]) => nodes(v, `${path}.${k}`))];
}

describe("the patch sets (§7.2 item 2)", () => {
  it("each patch applies to DEFAULT_TUNABLES, from its filed current value to its proposed value", () => {
    for (const name of PATCH_SET_NAMES) {
      for (const p of PATCH_SETS[name]) {
        expect(leafAt(DEFAULT_TUNABLES, p.tunableId), `${name} ${p.tunableId} now`).toBe(p.currentValue);
        const patched = applyTunablePatch(DEFAULT_TUNABLES, p);
        expect(leafAt(patched, p.tunableId), `${name} ${p.tunableId} patched`).toBe(p.proposedValue);
      }
    }
  });

  it("moves only the leaves it names", () => {
    const base = leaves(DEFAULT_TUNABLES);
    for (const name of PATCH_SET_NAMES) {
      const set = PATCH_SETS[name];
      const after = leaves(set.reduce(applyTunablePatch, DEFAULT_TUNABLES));
      const moved = [...after].filter(([p, v]) => base.get(p) !== v).map(([p]) => p).sort();
      expect(moved, name).toEqual(set.map((p) => p.tunableId).sort());
    }
  });

  it("holds the plan's values: the hold, Heels, Past only, the late free rushers and the horizons", () => {
    const pairs = (set: typeof HOLD) => set.map((p) => [p.tunableId, p.currentValue, p.proposedValue]);
    expect(pairs(HOLD)).toEqual([
      ["qb.timeBudget.baseSeconds", 2.5, 4.5],
      ["route.readySeconds.QUICK", 1.0, 2.0],
      ["route.readySeconds.SHORT", 1.5, 2.5],
      ["route.readySeconds.INTERMEDIATE", 2.0, 3.0],
      ["route.readySeconds.DEEP", 2.5, 3.5],
    ]);
    expect(pairs(HEELS)).toEqual([
      ["pocket.minimumStatusByBand.BLOCKER_BEATEN", "PRESSURE", "CLEAN"],
      ["passRush.pressureProgressByBand.RUSHER_GAINING.delta", 1, 0],
    ]);
    expect(pairs(PAST_ONLY)).toEqual([...pairs(HEELS), ["passRush.pressureProgressByBand.BLOCKER_BEATEN.delta", 1, 0]]);
    // The bands' labels, so the indexes in the paths are the plan's RAN_THROUGH, BLOWN_UP, LATE_EXCHANGE, LOOPER_FREE.
    expect(leafAt(DEFAULT_TUNABLES, "blitzPickup.bands.2.label")).toBe("RAN_THROUGH");
    expect(leafAt(DEFAULT_TUNABLES, "blitzPickup.bands.3.label")).toBe("BLOWN_UP");
    expect(leafAt(DEFAULT_TUNABLES, "stunt.bands.2.label")).toBe("LATE_EXCHANGE");
    expect(leafAt(DEFAULT_TUNABLES, "stunt.bands.3.label")).toBe("LOOPER_FREE");
    expect(pairs(LATE)).toEqual([
      ["blitzPickup.bands.2.arrivalDelaySeconds", 0.5, 3.0],
      ["blitzPickup.bands.3.arrivalDelaySeconds", 0, 2.5],
      ["stunt.bands.2.arrivalDelaySeconds", 0.5, 2.5],
      ["stunt.bands.3.arrivalDelaySeconds", 0, 2.0],
    ]);
    expect(pairs(HORIZONS)).toEqual([
      ["arrival.collapsingWithinSeconds", 1.0, 0.5],
      ["arrival.pressureWithinSeconds", 2.0, 1.0],
    ]);
  });
});

describe("the arm table (§9.3)", () => {
  it("has the 17 arms in order, A15 and A0b on seed set 2, and every base an arm of the table", () => {
    expect([...ARM_IDS]).toEqual(["A0", "A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13", "A14", "A15", "A0b"]);
    expect(ARM_DEFS.map((d) => d.id)).toEqual([...ARM_IDS]);
    expect(ARM_DEFS.filter((d) => d.seedSet === 2).map((d) => d.id)).toEqual(["A15", "A0b"]);
    const bases = Object.fromEntries(ARM_DEFS.map((d) => [d.id, d.base ?? null]));
    expect(bases).toEqual({
      A0: null, A1: "A0", A2: "A0", A3: "A0", A4: "A0", A5: "A0", A6: "A0", A7: "A0", A8: "A0", A9: "A0", A10: "A0",
      A11: "A14", A12: "A14", A13: "A14", A14: null, A15: "A0b", A0b: null,
    });
    for (const d of ARM_DEFS) {
      if (d.base === undefined) continue;
      const base = armById(d.base);
      // O32: same league, same seeds, same non-clock patches (A5 to A10's Heels and Past only are
      // the mechanisms those information arms price, against A0).
      expect(base.seedSet, d.id).toBe(d.seedSet);
      expect(base.clock.kind, `${d.id}'s base runs today's clock`).toBe("LEGACY");
      if (!["A5", "A6", "A7", "A8", "A9", "A10"].includes(d.id)) expect([...d.patchSets], d.id).toEqual([...base.patchSets]);
    }
    expect(isArmId("A0b")).toBe(true);
    expect(isArmId("A16")).toBe(false);
  });

  it("names only clauses the filing holds, each graded or reported as filed", () => {
    const file = loadFiled(join(import.meta.dirname, "..", FILED_PATH));
    const kind = new Map(file.bands.clauses.map((c) => [c.id, c.kind]));
    for (const d of ARM_DEFS) {
      for (const id of d.graded) expect(kind.get(id), `${d.id} grades ${id}`).toBe("graded");
      for (const id of d.reported) expect(kind.get(id), `${d.id} reports ${id}`).toBe("reported");
    }
    const graded = new Set(ARM_DEFS.flatMap((d) => d.graded));
    const reported = new Set(ARM_DEFS.flatMap((d) => d.reported));
    // Every graded and reported step-1 clause is carried by some arm.
    for (const c of file.bands.clauses) {
      if (c.step !== "1" || c.kind === "structural") continue;
      expect(c.kind === "graded" ? graded.has(c.id) : reported.has(c.id), c.id).toBe(true);
    }
    for (const d of ARM_DEFS) if (d.base !== undefined) expect(d.graded, `${d.id} grades the guard`).toEqual(expect.arrayContaining(["guard.mix", "guard.byClass"]));
  });
});

// --- step 2 (plan §4.1, §4.2; AM-1) ---------------------------------------------------------------

/** AM-1's filed step-2 base map, read from the filed amendments file (commit b65ab25). */
const AMENDMENTS_FILE = join(import.meta.dirname, "..", "reports", "adr-089-amendments.filed.json");

const clockLabel = (d: { readonly clock: { readonly kind: string; readonly window?: boolean; readonly R?: number } }): string =>
  d.clock.kind === "L" ? `L${String(d.clock.R)}` : d.clock.kind === "S" ? (d.clock.window === true ? "S+W" : "S") : "LEGACY";

describe("step 2's patch sets (plan §4.1)", () => {
  it("HALF and FOLLOWS are POCKET_1_S2_LEAVES split, appended after step 1's five", () => {
    expect([...PATCH_SET_NAMES].slice(0, 7)).toEqual(["HOLD", "HEELS", "PAST_ONLY", "LATE", "HORIZONS", "HALF", "FOLLOWS"]);
    expect(PATCH_SETS.HALF).toBe(HALF);
    expect(PATCH_SETS.FOLLOWS).toBe(FOLLOWS);
    expect(HALF).toEqual([POCKET_1_S2_LEAVES[0]]);
    expect(FOLLOWS).toEqual([POCKET_1_S2_LEAVES[1]]);
    expect(HALF[0]).toBe(POCKET_1_S2_LEAVES[0]);
    expect(FOLLOWS[0]).toBe(POCKET_1_S2_LEAVES[1]);
    expect(HALF.map((p) => [p.tunableId, p.currentValue, p.proposedValue])).toEqual([["arrival.collapsingWithinSeconds", 1.0, 0.5]]);
    expect(FOLLOWS.map((p) => [p.tunableId, p.currentValue, p.proposedValue])).toEqual([["arrival.pressureWithinSeconds", 2.0, 1.0]]);
  });

  it("together they are HORIZONS' leaves and values, so B5 is A5 plus HORIZONS (pkA's A123)", () => {
    const pairs = (set: readonly { tunableId: string; currentValue: unknown; proposedValue: unknown }[]) => set.map((p) => [p.tunableId, p.currentValue, p.proposedValue]);
    expect(pairs([...HALF, ...FOLLOWS])).toEqual(pairs(HORIZONS));
    const viaHorizons = withOverlay([...HEELS, ...HORIZONS].reduce(applyTunablePatch, DEFAULT_TUNABLES), "pocket-1.s2", lOverlay(8));
    expect(armById("B5").digest).toBe(viaHorizons.engineRules!.overlayDigest);
  });
});

describe("step 2's arm lists (plan §4.1, C2-F4)", () => {

  it("checks an id per step: step 1 takes its 17 only, step 2 its run list only", () => {
    expect(runIdsOf(1)).toBe(STEP1_RUN_IDS);
    expect(runIdsOf(2)).toBe(STEP2_RUN_IDS);
    for (const id of ARM_IDS) {
      expect(isArmId(id), id).toBe(true);
      expect(isRunIdOf(1, id), id).toBe(true);
      expect(isAnyArmId(id), id).toBe(true);
      expect(isStep2ArmId(id), id).toBe(false);
    }
    for (const id of STEP2_ARM_IDS) {
      expect(isArmId(id), `${id}: step 1's command line does not take a step-2 arm`).toBe(false);
      expect(isRunIdOf(1, id), id).toBe(false);
      expect(isRunIdOf(2, id), id).toBe(true);
      expect(isStep2ArmId(id), id).toBe(true);
      expect(isAnyArmId(id), id).toBe(true);
    }
    for (const id of ARM_IDS) expect(isRunIdOf(2, id), id).toBe((STEP2_RUN_IDS as readonly string[]).includes(id));
    for (const bad of ["A2", "A15", "A0b"]) expect(isRunIdOf(2, bad), bad).toBe(false);
    for (const bad of ["B0", "B8", "b1", "", "A16"]) {
      expect(isAnyArmId(bad), bad).toBe(false);
      expect(isRunIdOf(1, bad), bad).toBe(false);
      expect(isRunIdOf(2, bad), bad).toBe(false);
    }
  });
});

describe("step 2's mechanisms (plan §4.1, C3-13)", () => {
  it("appends MUST_ACT, HALF, FOLLOWS and COUNTER_LESS_SEEN after step 1's eight, which keep their order", () => {
    expect([...MECHANISMS].slice(0, 12)).toEqual(["S", "WINDOW", "L", "HEELS", "PAST_ONLY", "HOLD", "HORIZONS", "LATE", "MUST_ACT", "HALF", "FOLLOWS", "COUNTER_LESS_SEEN"]);
  });
});

describe("the legacy-clock tripwire in build (review FID-F-8, CT-F9)", () => {
  const a0 = ARM_DEFS.find((d) => d.id === "A0")!;
  it("refuses an arm on today's clock that carries a rules stamp or a forcing block, and builds the one that carries neither", () => {
    expect(a0.clock).toEqual({ kind: "LEGACY" });
    const built = buildArm(a0);
    expect(built.rules).toBe("legacy");
    expect(built.tunables).toBe(DEFAULT_TUNABLES);
    expect(built.digest).toBe(armById("A0").digest);
    const message = /^arm A0: an arm on today's clock carries no rules stamp and no forcing block$/;
    const defs: Parameters<typeof buildArm>[0][] = [{ ...a0, rules: POCKET_1_S1_RULES }, { ...a0, rules: POCKET_1_S2_RULES }, { ...a0, forcing: "PER_RUSHER" }, { ...a0, rules: POCKET_1_S2_RULES, forcing: "COUNTER_LESS_SEEN" }];
    for (const def of defs) {
      expect(() => buildArm(def), JSON.stringify({ rules: def.rules, forcing: def.forcing })).toThrow(EngineRulesError);
      expect(() => buildArm(def)).toThrow(message);
    }
  });
});


// --- step 3 (plan §5.1, §4.2; AM-2's references) ---------------------------------------------------------

/** One line for an arm's step-3 blocks: the free-run block's reading, origins, hold and picture; the late block; the climb lane. */
function blocksLabel(d: Pick<ArmDef, "step3">): string {
  const f = d.step3?.freeRun;
  const free = f === undefined ? "-" : [f.reading, f.origins?.join("|") ?? "all", f.hold === undefined ? "real" : `held:${Object.keys(f.hold).sort().join("|")}`, f.picture].join(" ");
  return [free, d.step3?.lateBlock === undefined ? "-" : "late", d.step3?.climbLane ?? "-"].join(" / ");
}

const DESIGN_PICTURE = POCKET_1_S3_FREE_RUN.picture;
const step3Def = (id: string): ArmDef => {
  const def = STEP3_ARM_DEFS.find((d) => d.id === id);
  if (def === undefined) throw new Error(`no step-3 def ${id}`);
  return def;
};

describe("step 3's arm lists (plan §5.1, §4.2)", () => {

  it("checks an id per step: step 3 takes its run list only, steps 1 and 2 no C id", () => {
    const steps: readonly ArmStep[] = [1, 2, 3];
    expect(runIdsOf(3)).toBe(STEP3_RUN_IDS);
    expect(steps.map((step) => runIdsOf(step))).toEqual([STEP1_RUN_IDS, STEP2_RUN_IDS, STEP3_RUN_IDS]);
    for (const id of STEP3_ARM_IDS) {
      expect(isAnyArmId(id), id).toBe(true);
      expect(isStep3ArmId(id), id).toBe(true);
      expect(isRunIdOf(3, id), id).toBe(true);
      expect(isArmId(id), id).toBe(false);
      expect(isStep2ArmId(id), id).toBe(false);
      expect(isRunIdOf(1, id), id).toBe(false);
      expect(isRunIdOf(2, id), id).toBe(false);
    }
    for (const id of [...ARM_IDS, ...STEP2_ARM_IDS]) {
      expect(isStep3ArmId(id), id).toBe(false);
      expect(isRunIdOf(3, id), id).toBe((STEP3_RUN_IDS as readonly string[]).includes(id));
    }
    // A5 is step 2's base for B5, not one of step 3's re-played bases; B1, B2, B4 and B7 are not re-played.
    for (const notRun of ["A5", "A2", "A15", "A0b", "B1", "B2", "B4", "B7"]) expect(isRunIdOf(3, notRun), notRun).toBe(false);
    for (const bad of ["C0", "C17", "c1", "C01", "C", ""]) {
      expect(isAnyArmId(bad), bad).toBe(false);
      expect(isStep3ArmId(bad), bad).toBe(false);
      for (const step of steps) expect(isRunIdOf(step, bad), `${bad} at step ${String(step)}`).toBe(false);
    }
  });
});

describe("step 3's arm table (plan §5.1)", () => {
  it("is the plan's table, row by row", () => {
    const D = DESIGN_PICTURE;
    const O = OTHER_PICTURE;
    expect(O).not.toBe(D);
    expect(new Set([D, O])).toEqual(new Set(["AS_RULED", "MUG_HEAD_ONLY"]));
    const rows = Object.fromEntries(
      STEP3_ARM_DEFS.map((d) => [d.id, [clockLabel(d), [...d.patchSets].join("+") || "-", d.forcing ?? "-", d.base ?? "-", d.rules ?? "-", d.pricing, d.seedSet, blocksLabel(d), d.waitsOn ?? "-"]]),
    );
    const s3 = "pocket-1.s3";
    const all = `B all real ${D} / late / FRONT`;
    expect(rows).toEqual({
      C1: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, all, "-"],
      C2: ["S+W", "HOLD+HALF+FOLLOWS", "PER_RUSHER", "B6", s3, true, 1, all, "-"],
      C3: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B all held:drop|ratings ${D} / - / -`, "-"],
      C4: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B all held:drop|spot ${D} / - / -`, "-"],
      C5: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B all held:ratings|spot ${D} / - / -`, "-"],
      C6: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B all real ${O} / late / FRONT`, "-"],
      C7: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B UNBLOCKED real ${D} / - / -`, "-"],
      C8: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B BLOWN_UP real ${D} / - / -`, "-"],
      C9: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `B LOOPER_FREE real ${D} / - / -`, "-"],
      C10: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, "- / late / -", "-"],
      C11: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `C all real ${D} / - / FRONT`, "-"],
      C12: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, `A all real ${D} / late / FRONT`, "-"],
      C13: ["S+W", "HALF+FOLLOWS+LATE", "PER_RUSHER", "B3", "pocket-1.s2", false, 1, "- / - / -", "-"],
      C14: ["L8", "HEELS+HALF+FOLLOWS", "-", "B5", s3, false, 1, all, "P17"],
      C15: ["S+W", "HALF+FOLLOWS+BAND_EDGES", "PER_RUSHER", "B3", s3, false, 1, all, "-"],
      C16: ["S+W", "HALF+FOLLOWS", "PER_RUSHER", "B3", s3, false, 1, "- / - / FRONT", "-"],
    });
    expect(step3Def("C1").role).toBe("design");
    expect(step3Def("C2").role).toBe("pricing arm, never a design value");
    expect(step3Def("C13").role).toMatch(/^contrast only/);
    expect(step3Def("C12").role).toMatch(/never offered$/);
    for (const id of ["C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10", "C11", "C12", "C14", "C15", "C16"]) expect(step3Def(id).role, id).toMatch(/^information/);
  });

  it("each free-run block is the design's with the one change its row names; the design's late block and climb lane are pocket-1.s3's", () => {
    const { reading, origins, hold, picture, ...constants } = POCKET_1_S3_FREE_RUN;
    expect([reading, origins, hold, picture]).toEqual(["B", undefined, undefined, DESIGN_PICTURE]);
    for (const d of STEP3_ARM_DEFS) {
      const f = d.step3?.freeRun;
      if (f === undefined) continue;
      const { reading: r, origins: o, hold: h, picture: p, ...rest } = f;
      expect(rest, `${d.id} keeps the fifteen constants and movingGetOffSeconds`).toEqual(constants);
      const changes = [r !== reading, o !== undefined, h !== undefined, p !== picture].filter(Boolean).length;
      expect(changes, `${d.id} changes at most one input of the design's free-run block`).toBe(f === POCKET_1_S3_FREE_RUN ? 0 : 1);
      if (d.step3?.lateBlock !== undefined) expect(d.step3.lateBlock, d.id).toBe(POCKET_1_S3_LATE_BLOCK);
      if (d.step3?.climbLane !== undefined) expect(d.step3.climbLane, d.id).toBe(POCKET_1_S3_CLIMB_LANE);
    }
    for (const id of ["C1", "C2", "C14", "C15"]) expect(step3Def(id).step3, id).toEqual({ freeRun: POCKET_1_S3_FREE_RUN, lateBlock: POCKET_1_S3_LATE_BLOCK, climbLane: POCKET_1_S3_CLIMB_LANE });
    expect(step3Def("C1").step3?.freeRun).toBe(POCKET_1_S3_FREE_RUN);
    // The held inputs are AM-2's references, never the arm's own numbers.
    expect(step3Def("C3").step3?.freeRun?.hold).toEqual({ ratings: AM2_REFERENCES.ratings, drop: AM2_REFERENCES.drop });
    expect(step3Def("C4").step3?.freeRun?.hold).toEqual({ spot: AM2_REFERENCES.spot, drop: AM2_REFERENCES.drop });
    expect(step3Def("C5").step3?.freeRun?.hold).toEqual({ spot: AM2_REFERENCES.spot, ratings: AM2_REFERENCES.ratings });
  });

  it("holds AM-2's references, read back out of the committed text", () => {
    const file = JSON.parse(readFileSync(AMENDMENTS_FILE, "utf8")) as { entries: { id: string; rule: { references?: string } }[] };
    const text = file.entries.find((e) => e.id === "AM-2")?.rule.references ?? "";
    const num = (re: RegExp): number[] => {
      const m = re.exec(text);
      if (m === null) throw new Error(`AM-2's references do not say ${String(re)}: ${text}`);
      return m.slice(1).map(Number);
    };
    expect(num(/Speed (\d+(?:\.\d+)?) and Acceleration (\d+(?:\.\d+)?)/)).toEqual([AM2_REFERENCES.ratings.speed, AM2_REFERENCES.ratings.acceleration]);
    expect(num(/drop (\d+(?:\.\d+)?) yards/)).toEqual([AM2_REFERENCES.drop]);
    const s = AM2_REFERENCES.spot;
    expect(num(/down lineman \((\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\), linebacker \((\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\), defensive back \((\d+(?:\.\d+)?), (\d+(?:\.\d+)?)\)/)).toEqual([
      s.downLineman.depth, s.downLineman.width, s.linebacker.depth, s.linebacker.width, s.defensiveBack.depth, s.defensiveBack.width,
    ]);
    expect(AM2_REFERENCES).toEqual({ spot: { downLineman: { depth: 1, width: 2.5 }, linebacker: { depth: 2.5, width: 2.5 }, defensiveBack: { depth: 5, width: 7 } }, ratings: { speed: 50, acceleration: 50 }, drop: 5 });
    for (const [path, node] of nodes(AM2_REFERENCES)) expect(Object.isFrozen(node), path).toBe(true);
  });

  it("names only clauses the filing holds, each as filed, and carries every graded or reported step-3 clause", () => {
    const file = loadFiled(join(import.meta.dirname, "..", FILED_PATH));
    const clause = new Map(file.bands.clauses.map((c) => [c.id, c]));
    for (const d of STEP3_ARM_DEFS) {
      for (const id of d.graded) expect(clause.get(id)?.kind, `${d.id} grades ${id}`).toBe("graded");
      for (const id of d.reported) expect(clause.get(id)?.kind, `${d.id} reports ${id}`).toBe("reported");
      for (const id of [...d.graded, ...d.reported]) expect(["3", "guard"], `${d.id}: ${id} is a step-3 or guard clause`).toContain(clause.get(id)?.step);
    }
    const graded = new Set(STEP3_ARM_DEFS.flatMap((d) => d.graded));
    const reported = new Set(STEP3_ARM_DEFS.flatMap((d) => d.reported));
    for (const c of file.bands.clauses) {
      if (c.step !== "3" || c.kind === "structural") continue;
      expect(c.kind === "graded" ? graded.has(c.id) : reported.has(c.id), c.id).toBe(true);
    }
    // Plan §5.2 to §5.4: the step's graded rows on C1; the stand-in expectations on C2 (read as C2
    // minus B6 on gen); AM-3's map guards C1, C2 and C11 only.
    expect(step3Def("C1").graded).toEqual(["s3.bin20.tick", "s3.quick", "s3.unblockedPressures", "s3.unblockedShare", "guard.mix", "guard.byClass"]);
    expect(step3Def("C1").reported).toEqual(["s3.quickOrigin", "s3.unblockedMen"]);
    expect(step3Def("C2").reported).toEqual(["s3.hitOrSack", "s3.expected.pressure", "s3.expected.sack", "s3.expected.bin20", "s3.expected.quick"]);
    const guarded = STEP3_ARM_DEFS.filter((d) => d.graded.includes("guard.mix")).map((d) => d.id);
    expect(guarded).toEqual(["C1", "C2", "C11"]);
    for (const id of ["C2", "C11"]) expect(step3Def(id).graded, id).toEqual(["guard.mix", "guard.byClass"]);
    for (const d of STEP3_ARM_DEFS) if (!guarded.includes(d.id)) expect(d.graded, d.id).toEqual([]);
  });
});

describe("C14 waits on petition P17, which is in contracts (plan §3.4, §5.1; E4b)", () => {

  it("its definition builds with the late block on shape L (C14's shape), and without the late block too", () => {
    const c14 = step3Def("C14");
    for (const d of STEP3_ARM_DEFS) expect(d.waitsOn === "P17", d.id).toBe(d.clock.kind === "L" && d.step3?.lateBlock !== undefined);
    const built = buildArm(c14);
    expect(built.rules).toBe("pocket-1.s3");
    expect(built.tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 8 });
    expect(built.tunables.blitzPickup.lateBlock).toEqual(POCKET_1_S3_LATE_BLOCK);
    expect(built.tunables.blitzPickup.freeRun).toEqual(POCKET_1_S3_FREE_RUN);
    expect(armById("C14").tunablesDigest).toBe(built.tunablesDigest);
    const { lateBlock: _late, ...rest } = c14.step3!;
    const { waitsOn: _waits, ...free } = c14;
    const without = buildArm({ ...free, step3: rest });
    expect(without.rules).toBe("pocket-1.s3");
    expect(without.tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 8 });
    expect(without.tunables.blitzPickup.lateBlock).toBeUndefined();
  });
});

describe("step 3's mechanisms (plan §5.1)", () => {

  it("gives each C arm the mechanisms its base lacks", () => {
    const mug = OTHER_PICTURE === "MUG_HEAD_ONLY" ? ["MUG_HEAD_ONLY"] : [];
    const designMug = DESIGN_PICTURE === "MUG_HEAD_ONLY" ? ["MUG_HEAD_ONLY"] : [];
    const s3 = ["FREE_RUN", ...designMug, "LATE_BLOCK", "CLIMB_FRONT"];
    const ex = Object.fromEntries(STEP3_ARM_DEFS.map((d) => [d.id, [...exclusiveMechanisms(d)]]));
    expect(ex).toEqual({
      C1: s3, C2: s3,
      C3: ["FREE_RUN", ...designMug], C4: ["FREE_RUN", ...designMug], C5: ["FREE_RUN", ...designMug],
      C6: ["FREE_RUN", ...mug, "LATE_BLOCK", "CLIMB_FRONT"],
      C7: ["FREE_RUN", ...designMug], C8: ["FREE_RUN", ...designMug], C9: ["FREE_RUN", ...designMug],
      C10: ["LATE_BLOCK"],
      C11: ["FREE_RUN", ...designMug, "CLIMB_FRONT"],
      C12: s3,
      C13: ["LATE"],
      C14: s3,
      C15: ["BAND_EDGES", ...s3],
      C16: ["CLIMB_FRONT"],
    });
  });
});

describe("AM-3's base map and the command line at step 3 (plan §4.2, §2.10)", () => {
  it("AM-3's base map on a stand-in entry names arms of this build; an id past C16 does not (the committed file is only read)", () => {
    const PKG = join(import.meta.dirname, "..");
    const filing = loadFiled(join(PKG, FILED_PATH));
    const committed = loadAmendments(join(PKG, AMENDMENTS_PATH), filing);
    // AM-3 is filed (ADR-089 Appendix G, G.9): its map is the stand-in's below.
    expect(guardFor(committed, "3").bases).toEqual({ C1: "B3", C2: "B6", C11: "B3" });
    const withBases = (bases: Record<string, Record<string, string>>): unknown => {
      const j = JSON.parse(JSON.stringify(committed)) as { entries: Record<string, unknown>[] };
      const standIn = JSON.parse(JSON.stringify(j.entries.find((e) => e["id"] === "AM-1"))) as Record<string, unknown>;
      standIn["id"] = `AM-${String(j.entries.length + 1)}`;
      standIn["filedBeforeStep"] = "3";
      standIn["steps"] = ["3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10"];
      (standIn["rule"] as Record<string, unknown>)["bases"] = bases;
      j.entries.push(standIn);
      return j;
    };
    expect(amendmentsProblems(withBases({ "3": { C1: "B3", C2: "B6", C11: "B3" } }), filing)).toEqual([]);
    // The stand-in's map is the table's base column for the three guarded arms.
    for (const [arm, base] of Object.entries({ C1: "B3", C2: "B6", C11: "B3" })) expect(step3Def(arm).base, arm).toBe(base);
    const past = amendmentsProblems(withBases({ "3": { C17: "B3", C2: "C0" } }), filing);
    expect(past.some((p) => /bases\.3\.C17: not an arm of this build/.test(p)), past.join("; ")).toBe(true);
    expect(past.some((p) => /bases\.3\.C2: its base "C0" is not an arm of this build/.test(p)), past.join("; ")).toBe(true);
  });

  it("the command line takes --step 3 (K4's harness), C14 among its arms (P17, E4b); step 2's takes no C arm", () => {
    expect(parsePocketArgs(["--step", "3", "--arms", "C1"], "/")).toEqual({ step: 3, arms: ["C1"] });
    expect(parsePocketArgs(["--step", "3", "--arms", "C14"], "/")).toEqual({ step: 3, arms: ["C14"] });
    expect(() => parsePocketArgs(["--step", "2", "--arms", "C1"], "/")).toThrow(/^--arms: C1 is not an arm \(step 2's: A0, A14, A1, A5, A11, B1 to B7\)$/);
  });
});

describe("step 4's arm ids, named and inert (plan §4, §5)", () => {

  it("STEP4_ARM_BASES is plan §4's base column, and every base is an arm of this build", () => {
    expect(STEP4_ARM_BASES).toEqual({
      D1: "C1", D2: "C2", D3: "A0", D4: "A14", D5: "C1", D6: "C2", D7: "C1", D8: "C2", D9: "D8",
      D10: "D8", D11: "D8", D12: "D1", D13: "D1", D14: "D1", D15: "D2", D16: "D2", D17: "C14",
    });
    expect(Object.keys(STEP4_ARM_BASES)).toEqual([...STEP4_ARM_IDS]);
    expect(Object.isFrozen(STEP4_ARM_BASES)).toBe(true);
    for (const [arm, base] of Object.entries(STEP4_ARM_BASES)) {
      expect(isAnyArmId(base), `${arm} on ${base}`).toBe(true);
      expect(base, arm).not.toBe(arm);
      // Every base step 4 plays: a re-played base or a D arm earlier in the table.
      expect(isRunIdOf(4, base), `${arm} on ${base}`).toBe(true);
      if (isStep4ArmId(base)) expect(STEP4_ARM_IDS.indexOf(base), `${arm} on ${base}`).toBeLessThan(STEP4_ARM_IDS.indexOf(arm as (typeof STEP4_ARM_IDS)[number]));
    }
    // Every re-played base but A1 and A11 (the accepted state, printed) is some D arm's base.
    const used = new Set(Object.values(STEP4_ARM_BASES));
    for (const id of STEP4_RUN_IDS.slice(0, 7)) expect(used.has(id), id).toBe(!["A1", "A11"].includes(id));
  });

  it("checks an id per step: step 4 takes its run list only, steps 1 to 3 no D id", () => {
    const steps: readonly ArmStep[] = [1, 2, 3, 4];
    expect(runIdsOf(4)).toBe(STEP4_RUN_IDS);
    expect(steps.map((step) => runIdsOf(step))).toEqual([STEP1_RUN_IDS, STEP2_RUN_IDS, STEP3_RUN_IDS, STEP4_RUN_IDS]);
    for (const id of STEP4_ARM_IDS) {
      expect(isAnyArmId(id), id).toBe(true);
      expect(isStep4ArmId(id), id).toBe(true);
      expect(isRunIdOf(4, id), id).toBe(true);
      expect(isArmId(id), id).toBe(false);
      expect(isStep2ArmId(id), id).toBe(false);
      expect(isStep3ArmId(id), id).toBe(false);
      for (const step of [1, 2, 3] as const) expect(isRunIdOf(step, id), `${id} at step ${String(step)}`).toBe(false);
    }
    for (const id of [...ARM_IDS, ...STEP2_ARM_IDS, ...STEP3_ARM_IDS]) {
      expect(isStep4ArmId(id), id).toBe(false);
      expect(isRunIdOf(4, id), id).toBe((STEP4_RUN_IDS as readonly string[]).includes(id));
    }
    // B3, B6 and B5 are step 3's bases, not step 4's; C3 to C13, C15 and C16 are not re-played.
    for (const notRun of ["B3", "B6", "B5", "A5", "C3", "C11", "C13", "C15", "C16"]) expect(isRunIdOf(4, notRun), notRun).toBe(false);
    for (const bad of ["D0", "D18", "d1", "D01", "D", ""]) {
      expect(isAnyArmId(bad), bad).toBe(false);
      expect(isStep4ArmId(bad), bad).toBe(false);
      for (const step of steps) expect(isRunIdOf(step, bad), `${bad} at step ${String(step)}`).toBe(false);
    }
  });

  it("AM-6's base map on a stand-in entry names arms of this build; an id past D17 does not (the committed file is only read)", () => {
    const PKG = join(import.meta.dirname, "..");
    const filing = loadFiled(join(PKG, FILED_PATH));
    const path = join(PKG, AMENDMENTS_PATH);
    const before = readFileSync(path, "utf8");
    const committed = loadAmendments(path, filing);
    const withBases = (bases: Record<string, Record<string, string>>): unknown => {
      const j = JSON.parse(JSON.stringify(committed)) as { entries: Record<string, unknown>[] };
      const standIn = JSON.parse(JSON.stringify(j.entries.find((e) => e["id"] === "AM-1"))) as Record<string, unknown>;
      standIn["id"] = `AM-${String(j.entries.length + 1)}`;
      standIn["filedBeforeStep"] = "4";
      standIn["steps"] = ["4", "5a", "5b", "6", "7", "8a", "8b", "9", "10"];
      (standIn["rule"] as Record<string, unknown>)["bases"] = bases;
      j.entries.push(standIn);
      return j;
    };
    const am6 = { D1: "C1", D2: "C2", D6: "C2" };
    expect(amendmentsProblems(withBases({ "4": am6 }), filing)).toEqual([]);
    // The stand-in's map is the base column for the three guarded arms.
    for (const [arm, base] of Object.entries(am6)) expect(STEP4_ARM_BASES[arm as keyof typeof STEP4_ARM_BASES], arm).toBe(base);
    const past = amendmentsProblems(withBases({ "4": { D18: "C1", D2: "D0" } }), filing);
    expect(past.some((p) => /bases\.4\.D18: not an arm of this build/.test(p)), past.join("; ")).toBe(true);
    expect(past.some((p) => /bases\.4\.D2: its base "D0" is not an arm of this build/.test(p)), past.join("; ")).toBe(true);
    expect(readFileSync(path, "utf8")).toBe(before);
  });
});

describe("step 4's arm definitions (K2b; ADR-089 step 4, plan §4)", () => {
  it("D1 to D17 in order, each on plan §4's base, each waiting on P6, P7 and P8 and stamped pocket-1.s4", () => {
    expect(STEP4_DEFS.map((d) => d.id)).toEqual([...STEP4_ARM_IDS]);
    for (const d of STEP4_DEFS) {
      expect(d.base, d.id).toBe(STEP4_ARM_BASES[d.id as keyof typeof STEP4_ARM_BASES]);
      expect(d.waitsOn, d.id).toBe("P6_P7_P8");
      expect(d.rules, d.id).toBe(POCKET_1_S4_RULES);
    }
  });
});

describe("step 5's arm ids, named and inert (ADR-089 step 5, plan §5.1, §5.2)", () => {
  const E = Array.from({ length: 11 }, (_, i) => `E${String(i)}`);
  const F = Array.from({ length: 15 }, (_, i) => `F${String(i)}`);

  it("lists E0 to E10, F0 to F14, G1, G2 and each half's run list", () => {
    expect([...STEP5A_ARM_IDS]).toEqual(E);
    expect([...STEP5B_ARM_IDS]).toEqual([...F, "G1", "G2"]);
    expect([...STEP5A_RUN_IDS]).toEqual(E);
    // 5b: D1 replayed (F5's base), the fourteen grid points (the first pass), then F0, G1 and G2 (after the selection).
    expect([...STEP5B_RUN_IDS]).toEqual(["D1", ...F.slice(1), "F0", "G1", "G2"]);
    for (const list of [STEP5A_RUN_IDS, STEP5B_RUN_IDS]) expect(new Set(list).size).toBe(list.length);
    expect([...ARM_STEPS]).toEqual([1, 2, 3, 4, "5a", "5b", 6, 7]);
    expect(runIdsOf("5a")).toBe(STEP5A_RUN_IDS);
    expect(runIdsOf("5b")).toBe(STEP5B_RUN_IDS);
    // ALL_ARM_IDS gains them after step 4's; steps 1 to 4's lists are as they were.
    expect(ALL_ARM_IDS.slice(0, 57)).toEqual([...ARM_IDS, ...STEP2_ARM_IDS, ...STEP3_ARM_IDS, ...STEP4_ARM_IDS]);
    expect(ALL_ARM_IDS.slice(57, 85)).toEqual([...STEP5A_ARM_IDS, ...STEP5B_ARM_IDS]);
    expect(ALL_ARM_IDS.slice(85, 120)).toEqual([...STEP6_ARM_IDS]);
    expect(Object.isFrozen(ALL_ARM_IDS)).toBe(true);
    expect([...STEP1_RUN_IDS]).toEqual([...ARM_IDS]);
    expect([...STEP4_RUN_IDS]).toEqual(["A0", "A14", "A1", "A11", "C1", "C2", "C14", ...STEP4_ARM_IDS]);
    // E1, E9 and E10 wait on the 5a fit; F0, G1 and G2 on the 5b selection (plan §4, arms.ts row).
    expect([...STEP5_DEFINED_AT_FIT]).toEqual(["E1", "E9", "E10"]);
    expect([...STEP5_DEFINED_AT_SELECTION]).toEqual(["F0", "G1", "G2"]);
  });

  it("checks an id per step: 5a takes E0 to E10, 5b its run list, no earlier step a step-5 id", () => {
    const earlier: readonly ArmStep[] = [1, 2, 3, 4];
    for (const id of [...STEP5A_ARM_IDS, ...STEP5B_ARM_IDS]) {
      expect(isAnyArmId(id), id).toBe(true);
      expect(isArmId(id), id).toBe(false);
      expect(isStep4ArmId(id), id).toBe(false);
      for (const step of earlier) expect(isRunIdOf(step, id), `${id} at step ${String(step)}`).toBe(false);
    }
    for (const id of STEP5A_ARM_IDS) {
      expect(isStep5aArmId(id), id).toBe(true);
      expect(isStep5bArmId(id), id).toBe(false);
      expect(isRunIdOf("5a", id), id).toBe(true);
      expect(isRunIdOf("5b", id), id).toBe(false);
    }
    for (const id of STEP5B_ARM_IDS) {
      expect(isStep5bArmId(id), id).toBe(true);
      expect(isStep5aArmId(id), id).toBe(false);
      expect(isRunIdOf("5b", id), id).toBe(true);
      expect(isRunIdOf("5a", id), id).toBe(false);
    }
    // D1 is 5b's replayed base; no other earlier arm is in either half's list.
    for (const id of [...ARM_IDS, ...STEP2_ARM_IDS, ...STEP3_ARM_IDS, ...STEP4_ARM_IDS]) {
      expect(isRunIdOf("5a", id), id).toBe(false);
      expect(isRunIdOf("5b", id), id).toBe(id === "D1");
      expect(step5ArmRefusal(id), id).toBeUndefined();
    }
    for (const bad of ["E11", "E", "e0", "E00", "F15", "F", "G0", "G3", "G", ""]) {
      expect(isAnyArmId(bad), bad).toBe(false);
      expect(isStep5aArmId(bad) || isStep5bArmId(bad), bad).toBe(false);
      for (const step of ARM_STEPS) expect(isRunIdOf(step, bad), `${bad} at step ${String(step)}`).toBe(false);
    }
  });

  it("AM-8's base maps on a stand-in entry name arms of this build; an id past E10 or F14 does not (the committed file is only read)", () => {
    const PKG = join(import.meta.dirname, "..");
    const filing = loadFiled(join(PKG, FILED_PATH));
    const path = join(PKG, AMENDMENTS_PATH);
    const before = readFileSync(path, "utf8");
    const committed = loadAmendments(path, filing);
    const withBases = (bases: Record<string, Record<string, string>>): unknown => {
      const j = JSON.parse(JSON.stringify(committed)) as { entries: Record<string, unknown>[] };
      const standIn = JSON.parse(JSON.stringify(j.entries.find((e) => e["id"] === "AM-6"))) as Record<string, unknown>;
      standIn["id"] = `AM-${String(j.entries.length + 1)}`;
      standIn["filedBeforeStep"] = "5a";
      standIn["steps"] = ["5a", "5b"];
      standIn["supersedes"] = ["guard.mix", "guard.byClass"];
      (standIn["rule"] as Record<string, unknown>)["bases"] = bases;
      j.entries.push(standIn);
      return j;
    };
    const am8 = { "5a": { E9: "E0" }, "5b": { F5: "D1", F0: "F5" } };
    expect(amendmentsProblems(withBases(am8), filing)).toEqual([]);
    const past = amendmentsProblems(withBases({ "5a": { E11: "E0" }, "5b": { F5: "F15" } }), filing);
    expect(past.some((p) => /bases\.5a\.E11: not an arm of this build/.test(p)), past.join("; ")).toBe(true);
    expect(past.some((p) => /bases\.5b\.F5: its base "F15" is not an arm of this build/.test(p)), past.join("; ")).toBe(true);
    expect(readFileSync(path, "utf8")).toBe(before);
  });
});
