/**
 * ADR-089 step 7, R-1 and R-2: the pins list (`src/pocket/s7Pins.ts`). The pins themselves are
 * unrecorded in this build (the arms are refused until the lift), so this suite holds the list's
 * shape: the 23 configurations, JF3 only under CALL, JF11 only under two judgments, and that no
 * pin is recorded early.
 */
import { describe, expect, it } from "vitest";
import { STEP7_ARM_IDS } from "../src/pocket/arms.js";
import { POCKET_1_S7_PINS, POCKET_1_S7_PINS_MEASURED_AT, POCKET_1_S7_PIN_STRIP, S7_PIN_ARM_IDS, s7PinArmIdsUnder } from "../src/pocket/s7Pins.js";

describe("ADR-089 step 7: the pins list", () => {
  it("names 23 distinct configurations, every one a step-7 arm", () => {
    expect(S7_PIN_ARM_IDS).toHaveLength(23);
    expect(new Set(S7_PIN_ARM_IDS).size).toBe(23);
    const known = new Set<string>(STEP7_ARM_IDS);
    for (const id of S7_PIN_ARM_IDS) expect(known.has(id)).toBe(true);
  });

  it("drops JF3 under COUNT and adds JF11 under two judgments", () => {
    expect(s7PinArmIdsUnder({ tackleBox: "ONE_RATING", grounding: "CALL" })).toHaveLength(23);
    const count = s7PinArmIdsUnder({ tackleBox: "ONE_RATING", grounding: "COUNT" });
    expect(count).toHaveLength(22);
    expect(count).not.toContain("JF3");
    expect(s7PinArmIdsUnder({ tackleBox: "TWO_JUDGMENTS", grounding: "CALL" })).toContain("JF11");
  });

  it("records nothing early and strips nothing", () => {
    expect(POCKET_1_S7_PINS).toBeUndefined();
    expect(POCKET_1_S7_PINS_MEASURED_AT).toBeUndefined();
    expect(POCKET_1_S7_PIN_STRIP).toEqual([]);
  });
});
