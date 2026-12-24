/**
 * ADR-089 relocated step 5b, C6: the first-pass points N1 to N14 and the second grading's W arms. Built trees
 * only; nothing is played.
 */
import { describe, expect, it } from "vitest";
import {
  ALL_ARM_IDS,
  STEP5B_POINT_IDS,
  STEP5_GRID,
  STEP6_SECOND_GRADING_IDS,
  STEP7_SECOND_GRADING_IDS,
  buildStep6Arm,
  buildStep7Arm,
  isAnyArmId,
  step6ArmDef,
  step7ArmDef,
  step7ArmRefusal,
  armById,
  type Step5Grid,
} from "../src/pocket/arms.js";
import {
  POINT_GRID,
  STEP7_ON_L_FLIP,
  buildPointArm,
  buildPointArms,
  buildWindowArm,
  buildWindowArms,
  clockOfGrid,
  lRefusalWords,
  pointArmRefusal,
  pointOfGrid,
  twinOfW,
  windowDefs,
  windowRefusal,
} from "../src/pocket/step5bArms.js";
import { STEP7_ON_L_BUILT, STEP6_PETITIONS_GRANTED, STEP7_LEAF_PETITIONS_GRANTED, type StampPetitions } from "../src/pocket/rules.js";

const S11: Step5Grid = { shape: "S", theta: 11 };
const GRANTED: StampPetitions = { ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED };
const withoutClock = (t: { readonly passRush: object } & object): unknown => {
  const { beatClock: _b, repClock: _r, ...passRush } = t.passRush as { beatClock?: unknown; repClock?: unknown };
  return { ...t, passRush, engineRules: undefined };
};

describe("relocated 5b C6: the first-pass points", () => {
  it("N_k is F_k's clock: N1 to N9 S theta 7 to 15, N10 to N14 L R 4 to 8", () => {
    expect([...STEP5B_POINT_IDS]).toHaveLength(14);
    for (const id of STEP5B_POINT_IDS) expect(POINT_GRID[id], id).toEqual(STEP5_GRID[`F${id.slice(1)}`]);
    expect(POINT_GRID.N5).toEqual(S11);
    expect(POINT_GRID.N10).toEqual({ shape: "L", R: 4 });
    expect(POINT_GRID.N14).toEqual({ shape: "L", R: 8 });
    for (const id of STEP5B_POINT_IDS) expect(pointOfGrid(POINT_GRID[id])).toBe(id);
    expect(pointOfGrid({ shape: "S", theta: 6 })).toBeUndefined();
  });

  it("the S points build; N5's tree is JF's, byte for byte, and each other point differs only in the block clock", () => {
    const jf = buildStep7Arm(step7ArmDef("JF")!);
    const n5 = buildPointArm("N5");
    expect(n5.digest).toBe(jf.digest);
    expect(n5.tunablesDigest).toBe(jf.tunablesDigest);
    expect(n5.overlayDigest).toBe(jf.overlayDigest);
    expect(n5.rules).toBe("pocket-1.s7");
    expect(n5.base).toBe("JF");
    expect(n5.step7).toEqual(jf.step7);
    expect(n5.feelOptions).toEqual(jf.feelOptions);
    const digests = new Set<string>();
    for (const id of STEP5B_POINT_IDS.slice(0, 9)) {
      const a = buildPointArm(id);
      digests.add(a.digest);
      expect(withoutClock(a.tunables), id).toEqual(withoutClock(jf.tunables));
      expect(a.tunables.passRush.beatClock?.thetaSeconds, id).toBe((POINT_GRID[id] as { theta: number }).theta);
      expect(a.tunables.passRush.beatClock?.pushWindow, id).toEqual(jf.tunables.passRush.beatClock?.pushWindow);
      expect(a.tunables.passRush.repClock, id).toBeUndefined();
    }
    expect(digests.size).toBe(9);
  });

  it("an L point is refused by the engine's words while STEP7_ON_L_BUILT is false, naming what flips it; a test's lift builds it", () => {
    for (const id of ["N10", "N11", "N12", "N13", "N14"] as const) {
      const R = (POINT_GRID[id] as { R: number }).R;
      if (!STEP7_ON_L_BUILT) {
        const why = pointArmRefusal(id)!;
        expect(why).toContain(lRefusalWords());
        expect(why).toContain(`${id} (shape L, R ${R})`);
        expect(why).toContain(STEP7_ON_L_FLIP);
        expect(() => buildPointArm(id)).toThrow(why);
      }
      const lifted = buildPointArm(id, { lift: true });
      expect(lifted.tunables.passRush.repClock).toEqual({ fullExpressionSeconds: R });
      expect(lifted.tunables.passRush.beatClock).toBeUndefined();
      expect(lifted.tunables.pocket.sight, id).toBeDefined();
      expect(lifted.tunables.pocket.feel, id).toBeDefined();
      expect(pointArmRefusal(id, true)).toBeUndefined();
    }
    expect(STEP7_ON_L_FLIP).toContain("packages/engine/src/sim/pocketRules.ts");
    expect(STEP7_ON_L_FLIP).toContain("packages/calibration/src/pocket/rules.ts");
    for (const id of STEP5B_POINT_IDS.slice(0, 9)) expect(pointArmRefusal(id)).toBeUndefined();
  });

  it("with the lift all 14 build, distinct but for N5 = JF; the preview leaves the refused L points out", () => {
    const all = buildPointArms({ lift: true });
    expect([...all.keys()]).toEqual([...STEP5B_POINT_IDS]);
    expect(new Set([...all.values()].map((a) => a.digest)).size).toBe(14);
    const preview = buildPointArms({ skipRefused: true });
    expect([...preview.keys()]).toEqual(STEP7_ON_L_BUILT ? [...STEP5B_POINT_IDS] : STEP5B_POINT_IDS.slice(0, 9));
  });

  it("the clock of a grid point is the one step5OverlayOfGrid builds", () => {
    expect(clockOfGrid(S11)).toHaveProperty("beatClock.thetaSeconds", 11);
    expect(clockOfGrid({ shape: "L", R: 6 })).toEqual({ repClock: { fullExpressionSeconds: 6 } });
  });
});

describe("relocated 5b C6: the second grading's arms", () => {
  it("are named for step 6 and step 7, defined once, in ALL_ARM_IDS once each, appended after step 7's", () => {
    expect([...STEP6_SECOND_GRADING_IDS]).toEqual(["H0W", "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW"]);
    expect(new Set(ALL_ARM_IDS).size).toBe(ALL_ARM_IDS.length);
    const at = ALL_ARM_IDS.indexOf("J0W");
    expect(ALL_ARM_IDS.slice(at, at + STEP7_SECOND_GRADING_IDS.length)).toEqual([...STEP7_SECOND_GRADING_IDS]);
    expect(ALL_ARM_IDS.slice(ALL_ARM_IDS.length - 14 - 10)).toEqual([...STEP5B_POINT_IDS, "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW"]);
    for (const id of [...STEP5B_POINT_IDS, ...STEP6_SECOND_GRADING_IDS, ...STEP7_SECOND_GRADING_IDS]) expect(isAnyArmId(id), id).toBe(true);
    expect(windowDefs().map((d) => d.id).sort()).toEqual([...new Set([...STEP7_SECOND_GRADING_IDS, ...STEP6_SECOND_GRADING_IDS])].sort());
  });

  it("are not defined without a recorded selection (the records seam); with this build's T6 selection the plain recipe is refused, and armById never builds one", () => {
    for (const id of ["J0W", "H0W", "H7W", "JF4W"]) {
      expect(step7ArmRefusal(id), id).toBeUndefined();
      expect(windowRefusal(id, {}), id).toContain("defined only once the 5b selection is recorded");
      expect(() => buildWindowArm(id, { records: {} }), id).toThrow("defined only once the 5b selection is recorded");
      expect(windowRefusal(id), id).toBeUndefined();
      expect(() => buildWindowArm(id), id).toThrow("built by buildT6Arm (t6Arms.ts)");
      expect(() => armById(id as never), id).toThrow("nothing plays it");
    }
    expect(step7ArmRefusal("N3")).toContain("built only by the relocated 5b's harness");
    expect(() => armById("N3")).toThrow("nothing plays it");
    expect(windowRefusal("J0W", { selection: { at: S11, restampOf: "F5" } })).toBeUndefined();
    expect(windowRefusal("JF")).toBeUndefined();
  });

  it("at the theta-11 stand-in each W arm's tree is its twin's: H0W is H0's, J0W J0's, JFW JF's", () => {
    const pairs: [string, { readonly digest: string; readonly tunablesDigest: string }][] = [
      ["H0W", buildStep6Arm(step6ArmDef("H0")!)],
      ["H0MW", buildStep6Arm(step6ArmDef("H0M")!)],
      ["H12W", buildStep6Arm(step6ArmDef("H12")!)],
      ["H15W", buildStep6Arm(step6ArmDef("H15")!)],
      ["J0W", buildStep7Arm(step7ArmDef("J0")!)],
      ["J0MW", buildStep7Arm(step7ArmDef("J0M")!)],
      ["JFW", buildStep7Arm(step7ArmDef("JF")!)],
      ["J2W", buildStep7Arm(step7ArmDef("J2")!)],
      ["J10W", buildStep7Arm(step7ArmDef("J10")!, undefined, undefined, GRANTED)],
      ["J24W", buildStep7Arm(step7ArmDef("J24")!)],
      ["JF9W", buildStep7Arm(step7ArmDef("JF9")!)],
    ];
    for (const [id, twin] of pairs) {
      const w = buildWindowArm(id, { at: S11, petitions: GRANTED });
      expect(w.digest, id).toBe(twin.digest);
      expect(w.tunablesDigest, id).toBe(twin.tunablesDigest);
      expect(w.foldId, id).toBe(twinOfW(id));
    }
  });

  it("J2RW is J2 with the alarm's men narrowed to a won rep's, and no other change", () => {
    const j2 = buildWindowArm("J2W", { at: S11 });
    const j2r = buildWindowArm("J2RW", { at: S11 });
    expect(j2r.tunables.pocket.sight?.alarm?.men).toBe("WON_REP");
    expect(j2.tunables.pocket.sight?.alarm?.men).toBeUndefined();
    expect(j2r.digest).not.toBe(j2.digest);
    expect({ ...j2r.tunables.pocket.sight, alarm: { tables: j2r.tunables.pocket.sight!.alarm!.tables } }).toEqual(j2.tunables.pocket.sight);
    expect(j2r.base).toBe("H0W");
  });

  it("the W bases: H0W on F0, J0W and JFW on H0W, step 6's parts and probes on F0 or H0W, the probes' bases as their twins'", () => {
    const base = (id: string) => windowDefs().find((d) => d.id === id)!.base;
    expect(base("H0W")).toBe("F0");
    expect(base("J0W")).toBe("H0W");
    expect(base("JFW")).toBe("H0W");
    expect(base("J0MW")).toBe("J0W");
    expect(base("H7W")).toBe("F0");
    expect(base("H13W")).toBe("H0W");
    expect(base("H14W")).toBe("H13W");
    expect(base("H15W")).toBe("H0W");
    expect(base("J12W")).toBe("J11W");
    expect(base("JF5W")).toBe("JF4W");
    expect(base("J2RW")).toBe("H0W");
    expect(base("J10W")).toBe("J0W");
  });

  it("at a non-interim S point every W arm builds, distinct by its own key, and JF10W and JF11W stay out under ONE_RATING", () => {
    const arms = buildWindowArms({ at: { shape: "S", theta: 9 }, petitions: GRANTED });
    expect(arms.has("JF10W")).toBe(false);
    expect(arms.has("JF11W")).toBe(false);
    expect(arms.size).toBe(new Set([...STEP7_SECOND_GRADING_IDS, ...STEP6_SECOND_GRADING_IDS]).size - 2);
    for (const a of arms.values()) expect(a.tunables.passRush.beatClock?.thetaSeconds, a.id).toBe(9);
    const two = buildWindowArms({ at: { shape: "S", theta: 9 }, petitions: GRANTED, feel: { tackleBox: "TWO_JUDGMENTS", grounding: "CALL", guessTick: "TO_THE_TENTH" } });
    expect(two.has("JF10W")).toBe(true);
    expect(two.has("JF11W")).toBe(true);
  });

  it("on L step 6's arms build and step 7's are refused while the engine refuses them", () => {
    const L6: Step5Grid = { shape: "L", R: 6 };
    expect(buildWindowArm("H7W", { at: L6 }).tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 6 });
    if (!STEP7_ON_L_BUILT) expect(() => buildWindowArm("J0W", { at: L6 })).toThrow(lRefusalWords());
    expect(buildWindowArm("J0W", { at: L6, lift: true }).tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 6 });
  });
});
