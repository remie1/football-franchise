/**
 * ADR-089 step 7, R-2: THE pocket-1.s7 STREAM PINS (`src/pocket/s7Pins.ts`; step-7 plan §8.2, §10.1 item 15).
 *
 * The list: the 23 configurations, JF3 only under CALL, JF11 only under two judgments. The pins: the
 * first 10 golden games a league under every pinned arm (and the bench's first 10 captured plays of each
 * alignment under JB0 and JBH), each built as R-1 builds it (`buildStep7Arms` under the answers the
 * step-7 preflight reads from the committed files) and played as R-1 plays it (its probes' rating
 * overrides, its mirror), their canonical and byte folds against `first10`, folded with
 * `POCKET_1_S7_PIN_STRIP` (nothing stripped: the snap picture is held, as in the s3 to s6 pins). Under
 * `FF_POCKET_ON=1`: all 50 games a league, against the 50-game folds as well. Also: the pins cover
 * exactly `S7_PIN_ARM_IDS`; no fold is shared between them or with the earlier pins; each pinned stamp
 * is the arm this build makes, every one stamped `pocket-1.s7`; JF's overlay digest is
 * `POCKET_1_S7_DIGEST`; and on every arm the picture is in the folded stream.
 *
 * A failure here means `pocket-1.s7` now plays a different game, or stands a man somewhere else at the
 * snap. Before merge, the fix is a named re-record commit; after merge, a new rules name with its own
 * pins, never a re-record under `pocket-1.s7` (the rule in `s7Pins.ts`).
 *
 * The arms run the sudden clock, deleted under ADR-089 M.12: the pins are records, held here against
 * themselves and the earlier sets, and never re-played (they replay at commit 29f847ef).
 */
import { describe, expect, it } from "vitest";
import { STEP7_ARM_IDS } from "../src/pocket/arms.js";
import { GOLDEN_LEAGUES, GOLDEN_STRIP } from "../src/pocket/golden.js";
import { POCKET_1_S7_RULES } from "../src/pocket/rules.js";
import { POCKET_1_S1_BASE_PINS } from "../src/pocket/s1BasePins.js";
import { POCKET_1_S1_PINS, type S1PinArm, type S1PinFolds } from "../src/pocket/s1Pins.js";
import { POCKET_1_S2_PINS } from "../src/pocket/s2Pins.js";
import { POCKET_1_S3_PINS } from "../src/pocket/s3Pins.js";
import { POCKET_1_S4_PINS } from "../src/pocket/s4Pins.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S6_PINS } from "../src/pocket/s6Pins.js";
import { POCKET_1_S7_PINS, POCKET_1_S7_PINS_MEASURED_AT, POCKET_1_S7_PIN_STRIP, S7_PIN_ARM_IDS, s7PinArmIdsUnder, type S7PinArmId } from "../src/pocket/s7Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
const DIGEST = /^fnv1a:[0-9a-f]{8}$/;
const pins = POCKET_1_S7_PINS!;
const ARMS = Object.keys(pins.arms) as S7PinArmId[];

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

  it("strips nothing, and the picture is what R-1's strip would take", () => {
    expect(POCKET_1_S7_PIN_STRIP).toEqual([]);
    expect(Object.isFrozen(POCKET_1_S7_PIN_STRIP)).toBe(true);
    expect(GOLDEN_STRIP.some((s) => "path" in s && s.path === "PLAY_START.payload.snap")).toBe(true);
  });
});

const foldsOfPins = (arms: Readonly<Record<string, { readonly leagues: Readonly<Record<string, S1PinFolds & { readonly first10: S1PinFolds }>> }>>): string[] =>
  Object.values(arms).flatMap((a) => Object.values(a.leagues).flatMap((l) => [l.canonicalFold, l.first10.canonicalFold, l.byteFold, l.first10.byteFold]));

describe("ADR-089 step 7, R-2: the pocket-1.s7 stream pins (23 arms)", () => {
  it("are recorded, at the bundle-record commit, and cover exactly S7_PIN_ARM_IDS, every digest well formed, none shared with each other or with the s1, base, s2, s3, s4, s5a or s6 pins", () => {
    expect(POCKET_1_S7_PINS).toBeDefined();
    expect(POCKET_1_S7_PINS_MEASURED_AT).toBe("fc92354");
    expect(pins.rules).toBe(POCKET_1_S7_RULES);
    expect(pins.caller).toBe(STEP1_CALLER);
    expect(pins.measuredAt).toBe(POCKET_1_S7_PINS_MEASURED_AT);
    expect(ARMS).toEqual([...S7_PIN_ARM_IDS]);
    for (const id of ARMS) {
      const arm = pins.arms[id];
      const bench = id === "JB0" || id === "JBH";
      expect(Object.keys(arm.leagues).sort(), id).toEqual(bench ? ["edge", "interior"] : [...GOLDEN_LEAGUES].sort());
      for (const [league, pin] of Object.entries(arm.leagues)) {
        expect(pin.games, `${id} ${league}`).toBe(50);
        for (const f of [pin, pin.first10]) {
          expect(f.canonicalFold, `${id} ${league}`).toMatch(DIGEST);
          expect(f.byteFold, `${id} ${league}`).toMatch(DIGEST);
          expect(Number.isInteger(f.events) && f.events > 0, `${id} ${league}`).toBe(true);
        }
        expect(pin.first10.events, `${id} ${league}: the first 10 are fewer events than the 50`).toBeLessThan(pin.events);
      }
    }
    const all = [
      ...foldsOfPins(pins.arms),
      ...foldsOfPins(POCKET_1_S6_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S5A_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S4_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S3_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S2_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S1_PINS.arms as never),
      ...foldsOfPins(POCKET_1_S1_BASE_PINS.arms as Record<string, S1PinArm> as never),
    ];
    expect(new Set(all).size).toBe(all.length);
  });
});
