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
 */
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { step6ArmRefusal, STEP6_ARM_IDS, type Step6Arm, type Step6ArmId } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, GOLDEN_STRIP, type GoldenLeague } from "../src/pocket/golden.js";
import { POCKET_1_S5A_LEAVES, POCKET_1_S6_DIGEST, POCKET_1_S6_RULES, rulesTunables } from "../src/pocket/rules.js";
import { POCKET_1_S1_BASE_PINS } from "../src/pocket/s1BasePins.js";
import { POCKET_1_S1_PINS, type S1PinArm, type S1PinFolds } from "../src/pocket/s1Pins.js";
import { POCKET_1_S2_PINS } from "../src/pocket/s2Pins.js";
import { POCKET_1_S3_PINS } from "../src/pocket/s3Pins.js";
import { POCKET_1_S4_PINS } from "../src/pocket/s4Pins.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S6_PIN_STRIP, POCKET_1_S6_PINS, POCKET_1_S6_PINS_MEASURED_AT, S6_PIN_ARM_IDS, type S6PinArmId } from "../src/pocket/s6Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { buildStep6Arms, preflightStep6, s6PinStampOf } from "../src/pocket/step6.js";
import { AMEND, FILED } from "./s6StandIn.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;
const ARMS = Object.keys(POCKET_1_S6_PINS.arms) as S6PinArmId[];
const DIGEST = /^fnv1a:[0-9a-f]{8}$/;

let built: ReadonlyMap<Step6ArmId, Step6Arm> | undefined;
/** The arms as R-1 builds them (`runStep6Digests`): under AM-13's answers as the preflight reads them from the committed filing and amendments file, with this build's petitions. */
const armsAsR1 = (): ReadonlyMap<Step6ArmId, Step6Arm> => (built ??= buildStep6Arms(preflightStep6(FILED, AMEND).guard.answers));
const armOf = (id: S6PinArmId): Step6Arm => {
  const arm = armsAsR1().get(id);
  if (arm === undefined) throw new RangeError(`${id} is not a step-6 arm`);
  return arm;
};

interface Played {
  readonly canonical: readonly string[];
  readonly bytes: readonly string[];
  readonly events: readonly number[];
  /** The same games folded as R-1 and the s1 and s2 pins fold (`GOLDEN_STRIP`: the picture stripped). */
  readonly strippedCanonical: readonly string[];
}

/** The first `first` golden games of `league` under the arm, played as R-1 plays them: its tunables, caller v7, its probes' ratings and its mirror. */
function play(id: S6PinArmId, league: GoldenLeague, first: number): Played {
  const arm = armOf(id);
  const ratings = arm.step6.ratings;
  const canonical: string[] = [];
  const bytes: string[] = [];
  const events: number[] = [];
  const strippedCanonical: string[] = [];
  goldenGames(league, (o) => {
    canonical.push(gameDigest(o.events, POCKET_1_S6_PIN_STRIP));
    bytes.push(gameBytesDigest(o.events, POCKET_1_S6_PIN_STRIP));
    events.push(o.events.length);
    strippedCanonical.push(gameDigest(o.events));
  }, { tunables: arm.tunables, callerVersion: STEP1_CALLER, ...(ratings === undefined || ratings.length === 0 ? {} : { ratings }), ...(arm.mirror ? { mirror: true } : {}), first });
  return { canonical, bytes, events, strippedCanonical };
}

function foldsOf(p: Played, n: number): S1PinFolds {
  return {
    canonicalFold: foldDigests(p.canonical.slice(0, n)),
    byteFold: foldDigests(p.bytes.slice(0, n)),
    events: p.events.slice(0, n).reduce((s, x) => s + x, 0),
  };
}

const moved = (what: string, got: S1PinFolds, pin: S1PinFolds): string =>
  `ADR-089 step 6, R-2: the ${POCKET_1_S6_RULES} stream moved, ${what} (canonical ${got.canonicalFold} against ${pin.canonicalFold}; ` +
  `bytes ${got.byteFold} against ${pin.byteFold}; events ${String(got.events)} against ${String(pin.events)}). ` +
  `The folds hold the snap picture, so a man standing elsewhere at the snap moves them too. ` +
  `After merge, a change that moves these pins takes a new rules name with its own pins (s6Pins.ts's rule).`;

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

  it("each pinned stamp is the arm this build makes, every one pocket-1.s6 with the 5a fit's deltas, and H0 is the named bundle with POCKET_1_S6_DIGEST", () => {
    if (POCKET_1_S5A_LEAVES === undefined) throw new Error("POCKET_1_S5A_LEAVES is unset: the 5a fit is not recorded");
    const leaves = POCKET_1_S5A_LEAVES.map((p) => `${p.tunableId}: ${String(p.currentValue)} -> ${String(p.proposedValue)}`);
    for (const id of ARMS) {
      const arm = armOf(id);
      const pin = POCKET_1_S6_PINS.arms[id].stamp;
      expect(pin.arm).toBe(id);
      expect(pin.rules, id).toBe(POCKET_1_S6_RULES);
      expect(arm.rules, id).toBe(pin.rules);
      expect(arm.overlayDigest, `${id}: a dial changed under the same name; see the rule in s6Pins.ts`).toBe(pin.overlayDigest);
      expect(arm.tunablesDigest, id).toBe(pin.tunablesDigest);
      expect(arm.ratingOverridesDigest, `${id}: its rating overrides changed; see the rule in s6Pins.ts`).toBe(pin.ratingOverridesDigest);
      expect(arm.mirror, id).toBe(pin.mirror);
      expect(arm.patches.map((p) => `${p.tunableId}: ${String(p.currentValue)} -> ${String(p.proposedValue)}`), id).toEqual(pin.patches);
      expect(s6PinStampOf(arm), id).toEqual(pin);
      expect(pin.patches, `${id}: the 5a fit's deltas`).toEqual(leaves);
    }
    const stamps = ARMS.map((id) => POCKET_1_S6_PINS.arms[id].stamp);
    expect(POCKET_1_S6_PINS.arms.H0.stamp.overlayDigest).toBe(POCKET_1_S6_DIGEST);
    // H0 plays what `--engine-rules pocket-1.s6` plays.
    expect(stableDigest(rulesTunables(POCKET_1_S6_RULES))).toBe(POCKET_1_S6_PINS.arms.H0.stamp.tunablesDigest);
    // The probes and H0M play H0's dials: they share its overlay digest and differ by their rosters
    // or their mirror (plan §8.2 R-1); every other arm has dials of its own.
    expect(stamps.filter((s) => s.overlayDigest === POCKET_1_S6_DIGEST).map((s) => s.arm)).toEqual(["H0", "H13", "H14", "H15", "H0M"]);
    expect(new Set(stamps.map((s) => s.overlayDigest)).size).toBe(ARMS.length - 4);
    expect(stamps.filter((s) => s.ratingOverridesDigest !== "none").map((s) => s.arm)).toEqual(["H13", "H14", "H15"]);
    for (const s of stamps) if (s.ratingOverridesDigest !== "none") expect(s.ratingOverridesDigest, s.arm).toMatch(DIGEST);
    expect(stamps.filter((s) => s.mirror).map((s) => s.arm)).toEqual(["H0M"]);
    expect(new Set(stamps.map((s) => `${s.overlayDigest} ${s.ratingOverridesDigest} ${String(s.mirror)}`)).size).toBe(ARMS.length);
    // No step-6 arm carries a step-5a or step-4 arm's dials: each adds the outs block.
    const earlier = new Set([...Object.values(POCKET_1_S5A_PINS.arms), ...Object.values(POCKET_1_S4_PINS.arms)].map((a) => a.stamp.overlayDigest));
    for (const s of stamps) expect(earlier.has(s.overlayDigest), s.arm).toBe(false);
  });

  const cases = ARMS.flatMap((id) => GOLDEN_LEAGUES.map((league) => [id, league] as const));
  it.each(cases)(
    `%s, %s league: the first ${String(FIRST)} golden games fold to the pins, the picture held`,
    (id, league) => {
      const pin = POCKET_1_S6_PINS.arms[id].leagues[league];
      const got = play(id, league, FIRST);
      expect(got.canonical.length).toBe(FIRST);
      const first10 = foldsOf(got, 10);
      if (first10.canonicalFold !== pin.first10.canonicalFold || first10.byteFold !== pin.first10.byteFold || first10.events !== pin.first10.events) {
        expect.fail(moved(`${id} ${league}, first 10 games`, first10, pin.first10));
      }
      // The picture is in what these pins fold: stripping it, as R-1 and the s1 and s2 pins do, gives another fold.
      expect(foldDigests(got.strippedCanonical.slice(0, 10)), `${id} ${league}: no snap picture in the first 10 games`).not.toBe(first10.canonicalFold);
      if (ON) {
        const all = foldsOf(got, 50);
        if (all.canonicalFold !== pin.canonicalFold || all.byteFold !== pin.byteFold || all.events !== pin.events) {
          expect.fail(moved(`${id} ${league}, 50 games`, all, pin));
        }
      }
      process.stdout.write(`pocketS6Pins ${id} ${league}: ${String(FIRST)} games, first 10 ${first10.canonicalFold} / ${first10.byteFold}${ON ? `, 50 ${foldsOf(got, 50).canonicalFold} / ${foldsOf(got, 50).byteFold}` : ""}\n`);
    },
    5 * 60_000,
  );
});
