/**
 * ADR-089 M.12 R31: THE pocket-1.s5b STREAM PINS (`src/pocket/s5bPins.ts`).
 *
 * In the suite: the first 10 golden games a league under `pocket-1.s5b`'s named bundle (F0), folded with nothing
 * stripped, against `first10`. Under `FF_POCKET_ON=1`: all 50 games, against the 50-game folds too. Also: the pinned
 * stamp is the arm this build makes, and no fold is shared with the s5a or s6 pins.
 */
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, type GoldenLeague } from "../src/pocket/golden.js";
import { POCKET_1_S5A_LEAVES, POCKET_1_S5B_DIGEST, POCKET_1_S5B_RULES, rulesTunables } from "../src/pocket/rules.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S5B_PIN_STRIP, POCKET_1_S5B_PINS, POCKET_1_S5B_PINS_MEASURED_AT } from "../src/pocket/s5bPins.js";
import { POCKET_1_S6_PINS } from "../src/pocket/s6Pins.js";
import type { S1PinFolds, S1PinArm } from "../src/pocket/s1Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { buildT6Arm } from "../src/pocket/t6Arms.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;
const F0 = POCKET_1_S5B_PINS.arms.F0;

function playFolds(league: GoldenLeague, first: number): { first10: S1PinFolds; all: S1PinFolds } {
  const canonical: string[] = [];
  const bytes: string[] = [];
  const events: number[] = [];
  goldenGames(league, (o) => {
    canonical.push(gameDigest(o.events, POCKET_1_S5B_PIN_STRIP));
    bytes.push(gameBytesDigest(o.events, POCKET_1_S5B_PIN_STRIP));
    events.push(o.events.length);
  }, { tunables: rulesTunables(POCKET_1_S5B_RULES), callerVersion: STEP1_CALLER, first });
  const of = (n: number): S1PinFolds => ({ canonicalFold: foldDigests(canonical.slice(0, n)), byteFold: foldDigests(bytes.slice(0, n)), events: events.slice(0, n).reduce((a, b) => a + b, 0) });
  return { first10: of(10), all: of(first) };
}

describe("ADR-089 M.12 R31: the pocket-1.s5b stream pins (F0)", () => {
  it("is F0 as this build makes it: the named bundle, POCKET_1_S5B_DIGEST, the 5a fit's deltas, no override and no mirror", () => {
    expect([POCKET_1_S5B_PINS.rules, POCKET_1_S5B_PINS.caller, POCKET_1_S5B_PINS.measuredAt]).toEqual([POCKET_1_S5B_RULES, STEP1_CALLER, POCKET_1_S5B_PINS_MEASURED_AT]);
    expect(POCKET_1_S5B_PIN_STRIP).toEqual([]);
    const arm = buildT6Arm("F0");
    expect(F0.stamp).toEqual({ arm: "F0", rules: arm.rules, overlayDigest: arm.overlayDigest, tunablesDigest: arm.tunablesDigest, patches: arm.patches.map((p) => `${p.tunableId}: ${String(p.currentValue)} -> ${String(p.proposedValue)}`), ratingOverridesDigest: "none", mirror: false });
    expect(F0.stamp.overlayDigest).toBe(POCKET_1_S5B_DIGEST);
    expect(F0.stamp.tunablesDigest).toBe(stableDigest(rulesTunables(POCKET_1_S5B_RULES)));
    expect(F0.stamp.patches).toEqual(POCKET_1_S5A_LEAVES!.map((p) => `${p.tunableId}: ${String(p.currentValue)} -> ${String(p.proposedValue)}`));
  });

  it("shares no fold with the s5a or s6 pins", () => {
    const of = (arms: Readonly<Record<string, Pick<S1PinArm, "leagues">>>): string[] => Object.values(arms).flatMap((a) => GOLDEN_LEAGUES.flatMap((l) => [a.leagues[l].canonicalFold, a.leagues[l].first10.canonicalFold, a.leagues[l].byteFold, a.leagues[l].first10.byteFold]));
    const all = [...of(POCKET_1_S5B_PINS.arms), ...of(POCKET_1_S5A_PINS.arms), ...of(POCKET_1_S6_PINS.arms)];
    expect(new Set(all).size).toBe(all.length);
  });

  it.each(GOLDEN_LEAGUES)(
    `%s league: the first ${String(FIRST)} golden games fold to the pins, the picture held`,
    (league) => {
      const pin = F0.leagues[league];
      const got = playFolds(league, FIRST);
      expect(got.first10).toEqual(pin.first10);
      if (ON) expect(got.all).toEqual({ canonicalFold: pin.canonicalFold, byteFold: pin.byteFold, events: pin.events });
    },
    5 * 60_000,
  );
});
