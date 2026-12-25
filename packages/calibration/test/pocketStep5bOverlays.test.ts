/**
 * ADR-089 relocated step 5b, C5: the step-6 and step-7 overlays at any block clock, and the mirror of the
 * engine's `STEP7_ON_L_BUILT`. Built trees only; nothing is played.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  POCKET_1_S6_OUTS,
  STEP6_PETITIONS_GRANTED,
  STEP7_LEAF_PETITIONS_GRANTED,
  STEP7_ON_L_BUILT,
  checkStamp,
  step6Bundle,
  type StampPetitions,
} from "../src/pocket/rules.js";
const lAt = (R: number) => ({ repClock: { fullExpressionSeconds: R } });
const GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });

describe("relocated 5b C5: STEP7_ON_L_BUILT is the engine's", () => {
  it("is a literal in the engine's source, and calibration's equals it (true since the engine's lift, P25r)", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/sim/pocketRules.ts", import.meta.url)), "utf8");
    const declared = [...source.matchAll(/^export const STEP7_ON_L_BUILT = (true|false);$/gm)].map((m) => m[1]);
    expect(declared, "the engine declares STEP7_ON_L_BUILT once, as a literal").toHaveLength(1);
    expect(STEP7_ON_L_BUILT, "calibration's STEP7_ON_L_BUILT (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)").toBe(declared[0] === "true");
  });
});

describe("relocated 5b C5: step6OverlayAt and step7OverlayAt", () => {

  it("step 6's outs alone run on L (the engine builds them there since step 6)", () => {
    for (const R of [4, 6, 8]) {
      const t = step6Bundle(POCKET_1_S6_OUTS, lAt(R));
      expect(checkStamp(t, "pocket-1.s6", `L${R}`, GRANTED)).toBe(t);
    }
  });
});
