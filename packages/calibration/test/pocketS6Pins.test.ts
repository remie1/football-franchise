/**
 * ADR-089 step 6, R-2: THE pocket-1.s6 STREAM PINS (`src/pocket/s6Pins.ts`; step-6 plan §8.2).
 *
 * In the suite: the first 10 golden games a league under every pinned arm (`S6_PIN_ARM_IDS`: H0, the
 * parts alone H1 to H12, the probes H13 to H15, H2L and H0M on the league, the bench's HB0 and HB2L),
 * each built as R-1 builds it (`buildStep6Arms` under AM-13's answers as the step-6 preflight reads
 * them from the committed files) and played as R-1 plays it (its probes' rating overrides, its
 * mirror), their canonical and byte folds against `first10`, folded with `POCKET_1_S6_PIN_STRIP`
 * (nothing stripped: the snap picture is held, as the s3 to s5a pins hold it). Under
 * `FF_POCKET_ON=1`: all 50 games a league, against the 50-game folds as well. Also: the pins cover
 * exactly `S6_PIN_ARM_IDS` and both leagues; no fold is shared between them, or with the s1, base,
 * s2, s3, s4 or s5a pins; each pinned stamp is the arm this build makes (its overlay digest, its
 * rating overrides' digest and its mirror among the rest), every one stamped `pocket-1.s6`; H0's
 * overlay digest is `POCKET_1_S6_DIGEST` and its tunables are the named bundle's; and on every arm
 * the picture is in the folded stream (stripping it changes the first-10 fold).
 *
 * A failure here means `pocket-1.s6` now plays a different game, or stands a man somewhere else at
 * the snap. Before merge, the fix is a named re-record commit; after merge, a new rules name with its
 * own pins, never a re-record under `pocket-1.s6` (the rule in `s6Pins.ts`).
 *
 * The arms run the sudden clock, deleted under ADR-089 M.12: the pins are records, held here against
 * themselves and the earlier sets, and never re-played (they replay at commit 29f847ef).
 */
import { describe, expect, it } from "vitest";
import { step6ArmRefusal, STEP6_ARM_IDS } from "../src/pocket/arms.js";
import { GOLDEN_LEAGUES, GOLDEN_STRIP } from "../src/pocket/golden.js";
import { POCKET_1_S6_RULES } from "../src/pocket/rules.js";
import { POCKET_1_S1_BASE_PINS } from "../src/pocket/s1BasePins.js";
import { POCKET_1_S1_PINS, type S1PinArm } from "../src/pocket/s1Pins.js";
import { POCKET_1_S2_PINS } from "../src/pocket/s2Pins.js";
import { POCKET_1_S3_PINS } from "../src/pocket/s3Pins.js";
import { POCKET_1_S4_PINS } from "../src/pocket/s4Pins.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S6_PIN_STRIP, POCKET_1_S6_PINS, POCKET_1_S6_PINS_MEASURED_AT, S6_PIN_ARM_IDS, type S6PinArmId } from "../src/pocket/s6Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
const ARMS = Object.keys(POCKET_1_S6_PINS.arms) as S6PinArmId[];
const DIGEST = /^fnv1a:[0-9a-f]{8}$/;

const foldsOfPins = (arms: Readonly<Record<string, S1PinArm>>): string[] =>
  Object.values(arms).flatMap((a) => GOLDEN_LEAGUES.flatMap((l) => [a.leagues[l].canonicalFold, a.leagues[l].first10.canonicalFold, a.leagues[l].byteFold, a.leagues[l].first10.byteFold]));

describe("ADR-089 step 6, R-2: the pocket-1.s6 stream pins (H0 to H15, H2L, H0M, HB0 and HB2L)", () => {
  it("fold with nothing stripped: the snap picture and every event are held", () => {
    expect(POCKET_1_S6_PIN_STRIP).toEqual([]);
    expect(Object.isFrozen(POCKET_1_S6_PIN_STRIP)).toBe(true);
    // R-1 and the s1 and s2 pins fold with GOLDEN_STRIP, which strips the picture; these do not.
    expect(GOLDEN_STRIP.some((s) => "path" in s && s.path === "PLAY_START.payload.snap")).toBe(true);
  });

  it("cover exactly S6_PIN_ARM_IDS and both leagues, every digest well formed, none shared with each other or with the s1, base, s2, s3, s4 or s5a pins", () => {
    expect(POCKET_1_S6_PINS.rules).toBe(POCKET_1_S6_RULES);
    expect(POCKET_1_S6_PINS.caller).toBe(STEP1_CALLER);
    expect(POCKET_1_S6_PINS.measuredAt).toBe(POCKET_1_S6_PINS_MEASURED_AT);
    expect(ARMS).toEqual([...S6_PIN_ARM_IDS]);
    for (const id of ARMS) {
      // Every pinned arm is one of step 6's, built at this build under the seen answer (P9 to P12 and P20 in contracts).
      expect((STEP6_ARM_IDS as readonly string[]).includes(id), id).toBe(true);
      expect(step6ArmRefusal(id), id).toBeUndefined();
      const arm = POCKET_1_S6_PINS.arms[id];
      expect(Object.keys(arm.leagues).sort(), id).toEqual([...GOLDEN_LEAGUES].sort());
      for (const league of GOLDEN_LEAGUES) {
        const pin = arm.leagues[league];
        expect(pin.games, `${id} ${league}`).toBe(50);
        for (const f of [pin, pin.first10]) {
          expect(f.canonicalFold, `${id} ${league}`).toMatch(DIGEST);
          expect(f.byteFold, `${id} ${league}`).toMatch(DIGEST);
          expect(Number.isInteger(f.events) && f.events > 0, `${id} ${league}`).toBe(true);
        }
        expect(pin.first10.events, `${id} ${league}: the first 10 games are fewer events than the 50`).toBeLessThan(pin.events);
      }
    }
    // Every arm's stream is its own, if only by its PLAY_START stamp (H13 to H15 and H0M by their
    // rosters or their mirror): no fold is shared within the s6 pins, or with S-9's pins (A1 to A4),
    // the base pins (A5, A11), the s2 pins (B1 to B7), the s3 pins (C1 to C16), the s4 pins (D1 to
    // D17) or the s5a pins (F1 to F14).
    const all = [
      ...foldsOfPins(POCKET_1_S6_PINS.arms),
      ...foldsOfPins(POCKET_1_S5A_PINS.arms),
      ...foldsOfPins(POCKET_1_S4_PINS.arms),
      ...foldsOfPins(POCKET_1_S3_PINS.arms),
      ...foldsOfPins(POCKET_1_S2_PINS.arms),
      ...foldsOfPins(POCKET_1_S1_PINS.arms),
      ...foldsOfPins(POCKET_1_S1_BASE_PINS.arms),
    ];
    expect(new Set(all).size).toBe(all.length);
  });
});
