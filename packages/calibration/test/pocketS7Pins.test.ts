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
 */
import { describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { STEP7_ARM_IDS, type Step7Arm } from "../src/pocket/arms.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, GOLDEN_STRIP } from "../src/pocket/golden.js";
import { BENCH_ALIGNMENTS, captureNoReceiverPlays, replayNoReceiver } from "../src/pocket/noReceiverBench.js";
import { POCKET_1_S7_DIGEST, POCKET_1_S7_RULES, rulesTunables } from "../src/pocket/rules.js";
import { POCKET_1_S1_BASE_PINS } from "../src/pocket/s1BasePins.js";
import { POCKET_1_S1_PINS, type S1PinArm, type S1PinFolds } from "../src/pocket/s1Pins.js";
import { POCKET_1_S2_PINS } from "../src/pocket/s2Pins.js";
import { POCKET_1_S3_PINS } from "../src/pocket/s3Pins.js";
import { POCKET_1_S4_PINS } from "../src/pocket/s4Pins.js";
import { POCKET_1_S5A_PINS } from "../src/pocket/s5Pins.js";
import { POCKET_1_S6_PINS } from "../src/pocket/s6Pins.js";
import { POCKET_1_S7_PINS, POCKET_1_S7_PINS_MEASURED_AT, POCKET_1_S7_PIN_STRIP, S7_PIN_ARM_IDS, s7PinArmIdsUnder, type S7PinArmId } from "../src/pocket/s7Pins.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { buildStep7Arms, preflightStep7, s7PinStampOf, S7_BENCH_DIGEST_PLAYS, step7HeldArms } from "../src/pocket/step7.js";
import { AMEND, FILED } from "./s6StandIn.js";

const ON = process.env["FF_POCKET_ON"] === "1";
const FIRST = ON ? 50 : 10;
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

let built: ReadonlyMap<string, unknown> | undefined;
/** The arms as R-1 builds them (`runStep7Digests`): under the answers as the preflight reads them from the committed files, none held. */
const armsAsR1 = (): ReadonlyMap<string, unknown> => (built ??= buildStep7Arms(preflightStep7(FILED, AMEND), undefined, {}, step7HeldArms()));
const armOf = (id: S7PinArmId): Step7Arm => {
  const arm = armsAsR1().get(id);
  if (arm === undefined) throw new RangeError(`${id} is not a step-7 arm`);
  return arm as Step7Arm;
};

interface Played {
  readonly canonical: string[];
  readonly bytes: string[];
  readonly events: number[];
  readonly strippedCanonical: string[];
}

const fold = (events: readonly (readonly import("@ff/contracts").MatchEventEnvelope[])[]): Played => ({
  canonical: events.map((e) => gameDigest(e, POCKET_1_S7_PIN_STRIP)),
  bytes: events.map((e) => gameBytesDigest(e, POCKET_1_S7_PIN_STRIP)),
  events: events.map((e) => e.length),
  strippedCanonical: events.map((e) => gameDigest(e)),
});

/** The first `first` golden games of `league` under the arm, played as R-1 plays them: its tunables, caller v7, its probes' ratings and its mirror. */
function play(id: S7PinArmId, league: string, first: number): Played {
  const arm = armOf(id);
  const events: (readonly import("@ff/contracts").MatchEventEnvelope[])[] = [];
  if (arm.step7.kind === "bench") {
    const plays = captureNoReceiverPlays(1, S7_BENCH_DIGEST_PLAYS);
    const alignment = BENCH_ALIGNMENTS.find((a) => a.toLowerCase() === league)!;
    for (const p of plays) {
      const r = replayNoReceiver(p, alignment, arm.passer!, arm.tunables);
      if (r !== undefined) events.push(r.events);
    }
    return fold(events);
  }
  const ratings = arm.step7.ratings;
  goldenGames(league as "flat" | "gen", (o) => {
    events.push(o.events);
  }, { tunables: arm.tunables, callerVersion: STEP1_CALLER, ...(ratings === undefined || ratings.length === 0 ? {} : { ratings }), ...(arm.mirror ? { mirror: true } : {}), first });
  return fold(events);
}

function foldsOf(p: Played, n: number): S1PinFolds {
  return { canonicalFold: foldDigests(p.canonical.slice(0, n)), byteFold: foldDigests(p.bytes.slice(0, n)), events: p.events.slice(0, n).reduce((s, x) => s + x, 0) };
}

const moved = (what: string, got: S1PinFolds, pin: S1PinFolds): string =>
  `ADR-089 step 7, R-2: the ${POCKET_1_S7_RULES} stream moved, ${what} (canonical ${got.canonicalFold} against ${pin.canonicalFold}; ` +
  `bytes ${got.byteFold} against ${pin.byteFold}; events ${String(got.events)} against ${String(pin.events)}). ` +
  `The folds hold the snap picture, so a man standing elsewhere at the snap moves them too. ` +
  `After merge, a change that moves these pins takes a new rules name with its own pins (s7Pins.ts's rule).`;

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

  it("each pinned stamp is the arm this build makes, every one pocket-1.s7 but JBH (R-1 stamps the hemmed-in bench with step 6's name), and JF is the named bundle with POCKET_1_S7_DIGEST", () => {
    for (const id of ARMS) {
      const arm = armOf(id);
      const pin = pins.arms[id].stamp;
      expect(pin.arm).toBe(id);
      expect(pin.rules, id).toBe(id === "JBH" ? "pocket-1.s6" : POCKET_1_S7_RULES);
      expect(arm.rules, id).toBe(pin.rules);
      expect(arm.overlayDigest, `${id}: a dial changed under the same name; see the rule in s7Pins.ts`).toBe(pin.overlayDigest);
      expect(arm.tunablesDigest, id).toBe(pin.tunablesDigest);
      expect(s7PinStampOf(arm), id).toEqual(pin);
    }
    const stamps = ARMS.map((id) => pins.arms[id].stamp);
    expect(pins.arms.JF.stamp.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    // JF plays what `--engine-rules pocket-1.s7` plays.
    expect(stableDigest(rulesTunables(POCKET_1_S7_RULES))).toBe(pins.arms.JF.stamp.tunablesDigest);
    expect(stamps.filter((s) => s.mirror).map((s) => s.arm)).toEqual(["J0M", "JFM"]);
    expect(stamps.filter((s) => s.ratingOverridesDigest !== "none").map((s) => s.arm)).toEqual(["J24", "JF5"]);
    expect(stamps.filter((s) => s.passer !== undefined).map((s) => s.arm)).toEqual(["JB0", "JBH"]);
    expect(new Set(stamps.map((s) => `${s.overlayDigest} ${s.ratingOverridesDigest} ${String(s.mirror)} ${String(s.passer)}`)).size).toBe(ARMS.length);
  });

  const cases = ARMS.flatMap((id) => Object.keys(pins.arms[id].leagues).map((league) => [id, league] as const));
  it.each(cases)(
    `%s, %s: the first ${String(FIRST)} golden games fold to the pins, the picture held`,
    (id, league) => {
      const pin = pins.arms[id].leagues[league]!;
      const got = play(id, league, FIRST);
      const first10 = foldsOf(got, 10);
      if (first10.canonicalFold !== pin.first10.canonicalFold || first10.byteFold !== pin.first10.byteFold || first10.events !== pin.first10.events) {
        expect.fail(moved(`${id} ${league}, first 10 games`, first10, pin.first10));
      }
      expect(foldDigests(got.strippedCanonical.slice(0, 10)), `${id} ${league}: no snap picture in the first 10 games`).not.toBe(first10.canonicalFold);
      if (ON) {
        const all = foldsOf(got, 50);
        if (all.canonicalFold !== pin.canonicalFold || all.byteFold !== pin.byteFold || all.events !== pin.events) {
          expect.fail(moved(`${id} ${league}, 50 games`, all, pin));
        }
      }
    },
    5 * 60_000,
  );
});
