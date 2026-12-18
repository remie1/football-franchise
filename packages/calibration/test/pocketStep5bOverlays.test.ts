/**
 * ADR-089 relocated step 5b, C5: the step-6 and step-7 overlays at any block clock, and the mirror of the
 * engine's `STEP7_ON_L_BUILT`. Built trees only; nothing is played.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../src/harness/digest.js";
import { describe, expect, it } from "vitest";
import {
  EngineRulesError,
  POCKET_1_S5A_OVERLAY,
  POCKET_1_S6_DIGEST,
  POCKET_1_S6_OUTS,
  POCKET_1_S6_OVERLAY,
  POCKET_1_S7_DIGEST,
  STEP6_PETITIONS_GRANTED,
  STEP7_LEAF_PETITIONS_GRANTED,
  STEP7_ON_L_BUILT,
  checkStamp,
  overlayDigestOf,
  step5OverlayAt,
  step6Bundle,
  step6OverlayAt,
  step7Bundle,
  step7DesignBlocks,
  step7OverlayAt,
  step7OverlayWith,
  type StampPetitions,
} from "../src/pocket/rules.js";

const S11 = { beatClock: POCKET_1_S5A_OVERLAY.beatClock! };
const sAt = (theta: number) => ({ beatClock: { ...POCKET_1_S5A_OVERLAY.beatClock!, thetaSeconds: theta } });
const lAt = (R: number) => ({ repClock: { fullExpressionSeconds: R } });
const GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });
const blocks = step7DesignBlocks();
const withoutClock = <T extends object>(o: T): object => {
  const { beatClock: _b, repClock: _r, ...rest } = o as { beatClock?: unknown; repClock?: unknown };
  return rest;
};

describe("relocated 5b C5: STEP7_ON_L_BUILT is the engine's", () => {
  it("is a literal in the engine's source, and calibration's equals it; it is false until the engine lifts the refusal", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/sim/pocketRules.ts", import.meta.url)), "utf8");
    const declared = [...source.matchAll(/^export const STEP7_ON_L_BUILT = (true|false);$/gm)].map((m) => m[1]);
    expect(declared, "the engine declares STEP7_ON_L_BUILT once, as a literal").toHaveLength(1);
    expect(STEP7_ON_L_BUILT, "calibration's STEP7_ON_L_BUILT (src/pocket/rules.ts) differs from the engine's (sim/pocketRules.ts)").toBe(declared[0] === "true");
  });
});

describe("relocated 5b C5: step6OverlayAt and step7OverlayAt", () => {
  it("at S theta 11 they are step 6's and step 7's overlays byte for byte, and the bundles keep their digests", () => {
    expect(step6OverlayAt(S11)).toEqual(POCKET_1_S6_OVERLAY);
    expect(stableDigest(step6OverlayAt(S11))).toBe(stableDigest(POCKET_1_S6_OVERLAY));
    expect(step7OverlayAt(blocks, S11)).toEqual(step7OverlayWith(blocks));
    expect(stableDigest(step7OverlayAt(blocks, S11))).toBe(stableDigest(step7OverlayWith(blocks)));
    expect(step6Bundle(POCKET_1_S6_OUTS, S11).engineRules?.overlayDigest).toBe(POCKET_1_S6_DIGEST);
    expect(step7Bundle(blocks, S11).engineRules?.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    expect(step7Bundle(blocks).engineRules?.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    expect(step6Bundle().engineRules?.overlayDigest).toBe(POCKET_1_S6_DIGEST);
  });

  it("at every other point only the block clock differs from step 6's and step 7's trees", () => {
    for (const clock of [sAt(7), sAt(9), sAt(15), lAt(4), lAt(6), lAt(8)]) {
      expect(withoutClock(step6OverlayAt(clock)), JSON.stringify(clock)).toEqual(withoutClock(POCKET_1_S6_OVERLAY));
      expect(withoutClock(step7OverlayAt(blocks, clock)), JSON.stringify(clock)).toEqual(withoutClock(step7OverlayWith(blocks)));
      const at6 = step6OverlayAt(clock);
      const at7 = step7OverlayAt(blocks, clock);
      if ("beatClock" in clock) {
        expect(at6.beatClock).toEqual(clock.beatClock);
        expect(at7.beatClock).toEqual(clock.beatClock);
        expect(at7.repClock).toBeUndefined();
      } else {
        expect(at6.repClock).toEqual(clock.repClock);
        expect(at7.repClock).toEqual(clock.repClock);
        expect(at7.beatClock).toBeUndefined();
      }
      expect(at7.pocket).toEqual(step7OverlayWith(blocks).pocket);
    }
  });

  it("the clock is in the overlay digest: every S theta and every L R is its own tree; both clocks at once, or none, is refused", () => {
    const digests = [sAt(7), sAt(8), sAt(11), sAt(15), lAt(4), lAt(5), lAt(8)].map((c) => stableDigest(step7OverlayAt(blocks, c)));
    expect(new Set(digests).size).toBe(digests.length);
    expect(() => step7OverlayAt(blocks, { ...sAt(7), ...lAt(5) } as never)).toThrow(EngineRulesError);
    expect(() => step6OverlayAt({} as never)).toThrow(EngineRulesError);
    expect(stableDigest(step5OverlayAt(sAt(9)))).not.toBe(stableDigest(step6OverlayAt(sAt(9))));
  });

  it("an S point other than theta 11 builds a stamped, checked step-7 tree", () => {
    for (const theta of [7, 9, 13, 15]) {
      const t = step7Bundle(blocks, sAt(theta));
      expect(checkStamp(t, "pocket-1.s7", `S${theta}`, GRANTED)).toBe(t);
      expect(t.engineRules?.overlayDigest).toBe(overlayDigestOf(t));
      expect(t.engineRules?.overlayDigest).not.toBe(POCKET_1_S7_DIGEST);
    }
  });

  it("step 6's outs alone run on L (the engine builds them there since step 6)", () => {
    for (const R of [4, 6, 8]) {
      const t = step6Bundle(POCKET_1_S6_OUTS, lAt(R));
      expect(checkStamp(t, "pocket-1.s6", `L${R}`, GRANTED)).toBe(t);
    }
  });

  it("the sight and feel blocks on shape L are refused in the engine's words while STEP7_ON_L_BUILT is false, and build under the seam", () => {
    const words = (name: string): string => `${name} on shape L (passRush.repClock), which has no push window: a PUSH rusher there is a rep that reported BEATEN before it won; it is read on shape S with its push window only`;
    if (!STEP7_ON_L_BUILT) {
      expect(() => step7Bundle(blocks, lAt(6))).toThrow(`withOverlay(pocket-1.s7): ${words("the sight block (pocket.sight)")}`);
    }
    for (const R of [4, 5, 6, 7, 8]) {
      const t = step7Bundle(blocks, lAt(R), { STEP7_ON_L: true });
      expect(t.passRush.repClock).toEqual({ fullExpressionSeconds: R });
      expect(t.passRush.beatClock).toBeUndefined();
      expect(checkStamp(t, "pocket-1.s7", `N L${R}`, { ...GRANTED, STEP7_ON_L: true })).toBe(t);
      if (!STEP7_ON_L_BUILT) expect(() => checkStamp(t, "pocket-1.s7", `N L${R}`, GRANTED)).toThrow(words("the sight block (pocket.sight)"));
    }
    const sightOnly = { outs: blocks.outs, sight: blocks.sight! };
    if (!STEP7_ON_L_BUILT) expect(() => step7Bundle(sightOnly, lAt(6))).toThrow(words("the sight block (pocket.sight)"));
    expect(() => step7Bundle(sightOnly, lAt(6), { STEP7_ON_L: true })).not.toThrow();
    // The seam lifts only L: shape S without the push window is still refused.
    const { pushWindow: _w, ...noWindow } = POCKET_1_S5A_OVERLAY.beatClock!;
    expect(() => step7Bundle(blocks, { beatClock: noWindow }, { STEP7_ON_L: true })).toThrow("on shape S without the push window");
  });
});
