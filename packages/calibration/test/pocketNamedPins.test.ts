/**
 * ADR-089 plan step 3: THE pocket-1.s6l, pocket-1.s7l, pocket-1.s7j, pocket-1.s8a, pocket-1.s8b, pocket-1.s9, pocket-1.s9w, pocket-1.s9t, pocket-1.s9h AND pocket-1.s9c STREAM PINS (`src/pocket/namedPins.ts`).
 *
 * In the suite: the first 10 golden games a league under each name's bundle, folded with nothing stripped, against
 * `first10`. Under `FF_POCKET_ON=1`: all 50 games, against the 50-game folds too. Also: the pinned stamp is the
 * bundle this build makes, and no fold is shared between the five names or with the s5a, s5b or s6 pins.
 */
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, type GoldenLeague } from "../src/pocket/golden.js";
import { NAMED_BUILDS } from "../src/pocket/namedDigests.js";
import { POCKET_1_NAMED_PIN_STRIP, POCKET_1_NAMED_PINS_MEASURED_AT, POCKET_1_S6L_PINS, POCKET_1_S7J_PINS, POCKET_1_S7J_PINS_MEASURED_AT, POCKET_1_S7L_PINS, POCKET_1_S8A_PINS, POCKET_1_S8A_PINS_MEASURED_AT, POCKET_1_S8B_PINS, POCKET_1_S8B_PINS_MEASURED_AT, POCKET_1_S9_PINS, POCKET_1_S9_PINS_MEASURED_AT, POCKET_1_S9W_PINS, POCKET_1_S9W_PINS_MEASURED_AT, POCKET_1_S9T_PINS, POCKET_1_S9T_PINS_MEASURED_AT, POCKET_1_S9H_PINS, POCKET_1_S9H_PINS_MEASURED_AT, POCKET_1_S9C_PINS, POCKET_1_S9C_PINS_MEASURED_AT } from "../src/pocket/namedPins.js";
import { POCKET_1_S6L_DIGEST, POCKET_1_S6L_RULES, POCKET_1_S7J_DIGEST, POCKET_1_S7J_RULES, POCKET_1_S7L_DIGEST, POCKET_1_S7L_RULES, POCKET_1_S8A_DIGEST, POCKET_1_S8A_RULES, POCKET_1_S8B_DIGEST, POCKET_1_S8B_RULES, POCKET_1_S9_DIGEST, POCKET_1_S9_RULES, POCKET_1_S9W_DIGEST, POCKET_1_S9W_RULES, POCKET_1_S9T_DIGEST, POCKET_1_S9T_RULES, POCKET_1_S9H_DIGEST, POCKET_1_S9H_RULES, POCKET_1_S9C_DIGEST, POCKET_1_S9C_RULES, rulesTunables } from "../src/pocket/rules.js";
import type { S1PinFolds, S1PinLeague } from "../src/pocket/s1Pins.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S5B_PINS } from "../src/pocket/s5bPins.js";
import { POCKET_1_S6_PINS } from "../src/pocket/s6Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;
const NAMED = [
  { name: POCKET_1_S6L_RULES, pins: POCKET_1_S6L_PINS, digest: POCKET_1_S6L_DIGEST, measuredAt: POCKET_1_NAMED_PINS_MEASURED_AT, arm: NAMED_BUILDS[0]!.arm },
  { name: POCKET_1_S7L_RULES, pins: POCKET_1_S7L_PINS, digest: POCKET_1_S7L_DIGEST, measuredAt: POCKET_1_NAMED_PINS_MEASURED_AT, arm: NAMED_BUILDS[1]!.arm },
  // Its harness arm is the judgment's Q1 (`pocket -- --judgment --digests`), not one of `--named`'s.
  { name: POCKET_1_S7J_RULES, pins: POCKET_1_S7J_PINS, digest: POCKET_1_S7J_DIGEST, measuredAt: POCKET_1_S7J_PINS_MEASURED_AT, arm: "Q1" },
  // And step 8a's U3 (`pocket -- --step 8a --digests`).
  { name: POCKET_1_S8A_RULES, pins: POCKET_1_S8A_PINS, digest: POCKET_1_S8A_DIGEST, measuredAt: POCKET_1_S8A_PINS_MEASURED_AT, arm: "U3" },
  // And step 8b's V5 (`pocket -- --step 8b --digests`).
  { name: POCKET_1_S8B_RULES, pins: POCKET_1_S8B_PINS, digest: POCKET_1_S8B_DIGEST, measuredAt: POCKET_1_S8B_PINS_MEASURED_AT, arm: "V5" },
  // And step 9's Y2 (`pocket -- --step 9 --digests`).
  { name: POCKET_1_S9_RULES, pins: POCKET_1_S9_PINS, digest: POCKET_1_S9_DIGEST, measuredAt: POCKET_1_S9_PINS_MEASURED_AT, arm: "Y2" },
  // And the window step's Z4 (`pocket -- --window --digests`).
  { name: POCKET_1_S9W_RULES, pins: POCKET_1_S9W_PINS, digest: POCKET_1_S9W_DIGEST, measuredAt: POCKET_1_S9W_PINS_MEASURED_AT, arm: "Z4" },
  { name: POCKET_1_S9T_RULES, pins: POCKET_1_S9T_PINS, digest: POCKET_1_S9T_DIGEST, measuredAt: POCKET_1_S9T_PINS_MEASURED_AT, arm: "X3" },
  { name: POCKET_1_S9H_RULES, pins: POCKET_1_S9H_PINS, digest: POCKET_1_S9H_DIGEST, measuredAt: POCKET_1_S9H_PINS_MEASURED_AT, arm: "X5" },
  { name: POCKET_1_S9C_RULES, pins: POCKET_1_S9C_PINS, digest: POCKET_1_S9C_DIGEST, measuredAt: POCKET_1_S9C_PINS_MEASURED_AT, arm: "SF3" },
] as const;

function playFolds(name: (typeof NAMED)[number]["name"], league: GoldenLeague, first: number): { first10: S1PinFolds; all: S1PinFolds } {
  const canonical: string[] = [];
  const bytes: string[] = [];
  const events: number[] = [];
  goldenGames(league, (o) => {
    canonical.push(gameDigest(o.events, POCKET_1_NAMED_PIN_STRIP));
    bytes.push(gameBytesDigest(o.events, POCKET_1_NAMED_PIN_STRIP));
    events.push(o.events.length);
  }, { tunables: rulesTunables(name), callerVersion: STEP1_CALLER, first });
  const of = (n: number): S1PinFolds => ({ canonicalFold: foldDigests(canonical.slice(0, n)), byteFold: foldDigests(bytes.slice(0, n)), events: events.slice(0, n).reduce((a, b) => a + b, 0) });
  return { first10: of(10), all: of(first) };
}

describe("ADR-089 plan step 3: the named 6-second builds' stream pins", () => {
  it.each(NAMED)("$name's pins are of the bundle this build makes, under its recorded digest", ({ name, pins, digest, measuredAt, arm }) => {
    expect([pins.rules, pins.caller, pins.measuredAt]).toEqual([name, STEP1_CALLER, measuredAt]);
    expect(POCKET_1_NAMED_PIN_STRIP).toEqual([]);
    expect(pins.stamp).toEqual({ harnessArm: arm, overlayDigest: digest, tunablesDigest: stableDigest(rulesTunables(name)) });
  });

  it("share no fold with each other or with the s5a, s5b or s6 pins", () => {
    type Leagues = Readonly<Record<GoldenLeague, S1PinLeague>>;
    const of = (all: readonly Leagues[]): string[] => all.flatMap((a) => GOLDEN_LEAGUES.flatMap((l) => [a[l].canonicalFold, a[l].first10.canonicalFold, a[l].byteFold, a[l].first10.byteFold]));
    const earlier = [POCKET_1_S5A_PINS, POCKET_1_S5B_PINS, POCKET_1_S6_PINS].flatMap((p) => Object.values(p.arms).map((a): Leagues => a.leagues));
    const all = of([...NAMED.map((n) => n.pins.leagues), ...earlier]);
    expect(new Set(all).size).toBe(all.length);
  });

  describe.each(NAMED)("$name", ({ name, pins }) => {
    it.each(GOLDEN_LEAGUES)(
      `%s league: the first ${String(FIRST)} golden games fold to the pins, the picture held`,
      (league) => {
        const pin = pins.leagues[league];
        const got = playFolds(name, league, FIRST);
        expect(got.first10).toEqual(pin.first10);
        if (ON) expect(got.all).toEqual({ canonicalFold: pin.canonicalFold, byteFold: pin.byteFold, events: pin.events });
      },
      5 * 60_000,
    );
  });
});
