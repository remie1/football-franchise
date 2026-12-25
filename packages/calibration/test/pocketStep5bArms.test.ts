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
  isAnyArmId,
  step7ArmRefusal,
  armById,
  type Step5Grid,
} from "../src/pocket/arms.js";
import {
  POINT_GRID,
  buildWindowArm,
  lRefusalWords,
  pointOfGrid,
  windowDefs,
  windowRefusal,
} from "../src/pocket/step5bArms.js";
import { STEP7_ON_L_BUILT } from "../src/pocket/rules.js";

const S11: Step5Grid = { shape: "S", theta: 11 };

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

  it("on L step 6's arms build and step 7's are refused while the engine refuses them", () => {
    const L6: Step5Grid = { shape: "L", R: 6 };
    expect(buildWindowArm("H7W", { at: L6 }).tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 6 });
    if (!STEP7_ON_L_BUILT) expect(() => buildWindowArm("J0W", { at: L6 })).toThrow(lRefusalWords());
    expect(buildWindowArm("J0W", { at: L6, lift: true }).tunables.passRush.repClock).toEqual({ fullExpressionSeconds: 6 });
  });
});
