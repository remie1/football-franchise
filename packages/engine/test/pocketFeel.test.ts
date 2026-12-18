/**
 * ADR-089 step 7, PART 2.12 (step-7 plan §2.12; His clock, 2026-11-26 21:59:00Z, ADR:4203; AM-21 `guess`,
 * `missSizes`, `bail`; P22; P19): HIS GUESS, AND MUST ACT ON IT, behind `pocket.feel` with his guess from
 * pocketFeel (arm JF1: J0 plus the guess alone, `JF1_TUNABLES`). P13 and P22 are not lifted, so every play
 * here goes through the pass play's petitions argument (`playS7`, step 7's petitions granted) and each
 * `:feel` CHECK goes to the step-7 recorder.
 *
 * 1. His miss as arithmetic (`sim/feel.ts`): the 100 frozen z literals (frozen, rising, exactly
 *    antisymmetric, each the normal quantile of (f - 0.5) / 100, their text pinned); E a whole number,
 *    never -0, by the one written expression, its mean over the faces 0 at every rating, its range at 30,
 *    50 and 70; s by rating, held beyond the anchors, straight lines between; halves away from zero; the
 *    band; the draw's CHECK (its die, label, margin, band, tier, testsAttrs, actors, rollRef, no target).
 *    E's digest over the whole grid is pinned in `feelDigest.test.ts`.
 * 2. The integer test, in whole tenths: floor division exact for negative products; under TO_THE_TENTH
 *    (AM-21's filed reading, CHOSEN) must act's five exact ties at 550 and the window's twelve at 1050,
 *    and under AT_MOST_HALF must act's five at 500 and the window's six at 1000, each found by
 *    enumeration over every E the grid reaches, each decided by the integer test, and the six a rounded
 *    float build decides the other way named, (25, -78) for must act and (50, -79), (30, -65), (15, -30),
 *    (14, -25) and (7, 50) for the window; the order where a float build ties, (25, -78) against (5, 0);
 *    the equal-key pairs, (5, 0) against (6, -10) and (25, -80) against (5, 0), each going to EDGE, then
 *    the rusher's id; c10 and the window read from the tunables and asserted whole; the true tenths as
 *    `sim/sight.ts` counts them.
 * 3. The measured grid (MEASURED, `crit3/s7guess-{gen,flat}-set1.json`, pocket-1.s6, H0's build, seed set
 *    1): priced with the engine's own functions over the 100 faces, holding into the arrival falls as
 *    pocketFeel rises under TO_THE_TENTH (39, 35 and 17 faces of 100 hold him at a true 0.5 s at 30, 50
 *    and 70) and barely moves under AT_MOST_HALF (49, 49 and 48), each count the plan's table states
 *    (INFERRED there, `integrate/guess_grid.py`).
 * 4. The readers of his guess, one by one: must act's registered part (`mustActByGuess`, at the tick and
 *    at the rebuild after a shed, `rebuiltTick`), the man who sets it (`mustActSetter`), the SIDESTEP
 *    window (`sidestepOpen`, "not yet there" still the truth), D36's order (`d36Order`) and D15's SET_OFF
 *    and NEAREST (`breakSide`); a man read with no miss drawn is an error, never the truth.
 * 5. The book (`SightBook` with the feel's dials): a `:feel` at a man's first registration, right after
 *    the registering look's `pocket_sense` CHECK and naming it, or at a bull rusher's push window with no
 *    rollRef; none at a look that misses; a man registered again after he came round behind keeps his
 *    first miss; without the dials, no draw and no rule.
 * 6. In play: JF1 on the shape-S tree and on H0's: one `:feel` a registered rusher a play, each right after
 *    its registering look's record with its label, or a bull rusher's with none, its margin his miss from
 *    his pocketFeel, read by registry id; JF1 with every miss 0 plays J0 event for event under both
 *    readings (the owner's "checked to play exactly like the first half when the guess equals the truth",
 *    J.8 item 4, ADR:4204); J0 with the feel at the truth is J0, with no `:feel`; some JF1 plays part from
 *    J0; the same seed, the same stream (rule 4), `:feel` CHECKs among them; refused by P22 when it is
 *    withheld and by name under ONE_ROLL (W12(a)), FIRST_LOOK and no registration, the recorder untouched.
 * 7. Must act reads his guess, shown in play at both sites (R19 tests-1), on H0's tree (c10 5, PER_RUSHER;
 *    on the shape-S tree must act never reads it): plan 2.12's test, holding into a registered man's arrival
 *    falls from pocketFeel 30 to 70 under TO_THE_TENTH where J0 has none, J0 counted on the zero-miss play
 *    (J0's stream event for event, with J0's registrations as `:feel` records; R20 r19-1), where a registered
 *    man stands inside the half second at a decision on some plays, so the control can fail; and a pin of
 *    each site, with every man's miss fixed through the seam, the plays that first part from J0 at the
 *    tick's own must act and at the rebuild after a contact (`rebuiltTick`). Each pin fails when its site
 *    alone reads the truth: the two mutants' diffs and their failing logs are kept under
 *    `step7/build/logs/part-2.13/mutants/`.
 *
 * Ratings are named by registry id (pocketFeel). The counts each test asserts a floor for are MEASURED on
 * these seeds and books (2026-12-05, `step7/build/logs/part-2.12/measure/run3/measure.log`, for section 7's
 * pins and the determinism test `step7/build/logs/part-2.13/measure/run2/measure.log`, and for section 7's
 * plan test `step7/build/logs/part-2.14/measure/run2/measure.log`; the step-7 build notes part-2.12, part-2.13
 * and part-2.14 keep the counting commands).
 */
import { describe, expect, it, vi } from "vitest";

/**
 * 2.12's zero-miss check and section 7's fixed miss: while `zero` is set, every `:feel` draw keeps its die and
 * label and reports a miss of 0; while `fixed` is set, it reports that miss on every man, with P22's band for it.
 */
const H = vi.hoisted(() => ({ zero: false, fixed: undefined as number | undefined }));

vi.mock("../src/sim/feel.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/feel.js")>();
  return {
    ...real,
    drawFeel: (ctx: import("../src/sim/feel.js").FeelContext) => {
      const check = real.drawFeel(ctx);
      if (H.zero) return { ...check, margin: 0, band: "EXACT" as const };
      return H.fixed === undefined ? check : { ...check, margin: H.fixed, band: real.feelBand(H.fixed) };
    },
  };
});

import { createRng, getAttr, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { POCKET_FEEL_KIND } from "../src/events.js";
import type { PlayEventLog, PocketFeelEmission, PocketSenseEmission, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { tierFor } from "../src/rolls.js";
import { rebuiltTick } from "../src/sim/contactTick.js";
import {
  FEEL_FACES,
  FEEL_Z,
  drawFeel,
  feelBand,
  feelRng,
  floorDiv100,
  guessDialsOf,
  guessKey,
  guessProduct,
  guessRuleOf,
  guessTenths,
  guessWithin,
  missAt,
  missSizeAt,
  mustActByGuess,
  nearestByGuess,
  roundHalfAway,
  trueTenths,
  wholeTenths,
} from "../src/sim/feel.js";
import type { GuessDials, GuessRule } from "../src/sim/feel.js";
import { breakSide } from "../src/sim/outs.js";
import type { BreakSideFacts } from "../src/sim/outs.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { PocketRulesError } from "../src/sim/pocketRules.js";
import { SightBook, Step7PartNotBuiltError, d36Order, mustActSetter, remainingTenths, sidestepOpen } from "../src/sim/sight.js";
import type { AlarmDue, SightView } from "../src/sim/sight.js";
import type { FeelCurve, GuessTick, SidestepTunables, Tunables } from "../src/tunables.js";
import type { DefensivePlayCall, MatchGameState, PlayCalls, RunSide, RushAlignment } from "../src/types.js";
import { buildScenario } from "./fixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  FEEL_CURVE,
  FEEL_GUESS,
  FEEL_GUESS_HALF,
  FEEL_TRUTH,
  GRANTED_S7,
  J0_TUNABLES,
  J10_TUNABLES,
  J2W_TUNABLES,
  J3W_TUNABLES,
  JF1_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  playS7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Play, Step7Record } from "./step7Fixtures.js";

const id = (s: string): PlayerId => playerId(s);
/**
 * H0's tree with J0's sight block, and with his guess on it: the design's shape, whose must act is the
 * owner's half second (`arrival.collapsingWithinSeconds` 0.5, c10 5) under PER_RUSHER. The shape-S test tree
 * (`JF1_TUNABLES`) keeps the legacy arrival block (1.0 s, c10 10) and step 1's forcing, so its must act is
 * not the guess's; its other readers read c10 10, as its truth reads 1.0 s.
 */
const H0_J0: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
const H0_JF1: Tunables = withStep7(H0_J0, { feel: FEEL_GUESS });

/** FNV-1a over UTF-16 code units, printed `fnv1a:` and eight hex digits (the digest form of plan §3.2). */
function fnv1a(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `fnv1a:${(h >>> 0).toString(16).padStart(8, "0")}`;
}

/**
 * The standard normal CDF by Marsaglia's series (J. Stat. Software 11, 2004): absolute error about 1e-15
 * on the faces' range, ample to tell each literal is its quantile.
 */
function normalCdf(x: number): number {
  let s = x;
  let t = 0;
  let b = x;
  const q = x * x;
  let i = 1;
  while (s !== t) {
    t = s;
    i += 2;
    b *= q / i;
    s = t + b;
  }
  return 0.5 + s * Math.exp(-0.5 * q - 0.91893853320467274178);
}

/** A rounded-float build of his guess, the build the plan warns against: his guess in seconds as a float, rounded to the tenth. */
const floatGuessTenths = (t10: number, e: number): number => Math.round((t10 / 10) * (1 + e / 100) * 10);
/** The same float build's "at most half a second": his guess in seconds as a float, compared with the bound in seconds. */
const floatGuessAtMost = (t10: number, e: number, boundTenths: number): boolean => (t10 / 10) * (1 + e / 100) <= boundTenths / 10;

/** Every E the grid reaches (pocketFeel 0 to 99, every face), from the engine's own function. */
function reachableMisses(): { readonly min: number; readonly max: number } {
  let min = 0;
  let max = 0;
  for (let rating = 0; rating <= 99; rating++) {
    for (let face = 1; face <= FEEL_FACES; face++) {
      const e = missAt(FEEL_CURVE, rating, face);
      min = Math.min(min, e);
      max = Math.max(max, e);
    }
  }
  return { min, max };
}

/** Every (t10, E) with t10 x (100 + E) equal to `product`, t10 1 to 200 and E over every miss the grid reaches. */
function exactTies(product: number): readonly (readonly [number, number])[] {
  const { min, max } = reachableMisses();
  const ties: [number, number][] = [];
  for (let t10 = 1; t10 <= 200; t10++) for (let e = min; e <= max; e++) if (guessProduct(t10, e) === product) ties.push([t10, e]);
  return ties;
}

// --- 1. his miss, as arithmetic -------------------------------------------------------------------------

describe("ADR-089 step 7, 2.12: his miss, as arithmetic", () => {
  it("the frozen z literals: 100 of them, frozen, rising, exactly antisymmetric, each the standard normal quantile of (f - 0.5) / 100, their text pinned", () => {
    expect(FEEL_FACES).toBe(100);
    expect(FEEL_Z).toHaveLength(FEEL_FACES);
    expect(Object.isFrozen(FEEL_Z)).toBe(true);
    for (let f = 1; f <= FEEL_FACES; f++) {
      const z = FEEL_Z[f - 1]!;
      if (f > 1) expect(z, String(f)).toBeGreaterThan(FEEL_Z[f - 2]!);
      // z of face 101 - f is exactly minus z of face f, so E's mean over the faces is 0 at every rating.
      expect(FEEL_Z[FEEL_FACES - f], String(f)).toBe(-z);
      expect(Math.abs(normalCdf(z) - (f - 0.5) / 100), String(f)).toBeLessThan(1e-13);
    }
    expect(FEEL_Z[0]).toBe(-2.575829303548901);
    expect(FEEL_Z[49]).toBe(-0.012533469508069264);
    // CHOSEN pin (step-7 build note part-2.12, `feel_z.py`): the literals' text, one a line, in face order.
    const text = FEEL_Z.map((z) => `${z}\n`).join("");
    expect(text).toHaveLength(1964);
    expect(fnv1a(text)).toBe("fnv1a:f6ced907");
  });

  it("his miss size s by pocketFeel: 0.33 at 30 and below, 0.25 at 50, 0.10 at 70 and above, straight lines between (CHOSEN, AM-21 missSizes)", () => {
    for (const r of [0, 1, 15, 29, 30]) expect(missSizeAt(FEEL_CURVE, r), String(r)).toBe(0.33);
    expect(missSizeAt(FEEL_CURVE, 50)).toBe(0.25);
    for (const r of [70, 71, 85, 99, 100]) expect(missSizeAt(FEEL_CURVE, r), String(r)).toBe(0.1);
    expect(missSizeAt(FEEL_CURVE, 40)).toBeCloseTo(0.29, 12);
    expect(missSizeAt(FEEL_CURVE, 60)).toBeCloseTo(0.175, 12);
    for (let r = 30; r < 70; r++) expect(missSizeAt(FEEL_CURVE, r + 1), String(r)).toBeLessThan(missSizeAt(FEEL_CURVE, r));
    // The lines are the curve's own, whatever it holds (a test curve).
    const curve: FeelCurve = { at30: 0.4, at50: 0.2, at70: 0.0 } as unknown as FeelCurve;
    expect(missSizeAt(curve, 40)).toBeCloseTo(0.3, 12);
    expect(missSizeAt(curve, 60)).toBeCloseTo(0.1, 12);
  });

  it("halves go away from zero, and never to -0", () => {
    expect(roundHalfAway(0.5)).toBe(1);
    expect(roundHalfAway(-0.5)).toBe(-1);
    expect(roundHalfAway(1.5)).toBe(2);
    expect(roundHalfAway(-1.5)).toBe(-2);
    expect(roundHalfAway(2.4999)).toBe(2);
    expect(roundHalfAway(-2.4999)).toBe(-2);
    expect(Object.is(roundHalfAway(-0.4), 0)).toBe(true);
    expect(Object.is(roundHalfAway(-0), 0)).toBe(true);
    expect(roundHalfAway(-36.50062131936611)).toBe(-37);
  });

  it("E is a whole number, never -0, by the one written expression, its mean over the faces 0 at every rating, its range 85, 64 and 26 at 30, 50 and 70", () => {
    for (let rating = 0; rating <= 99; rating++) {
      let sum = 0;
      for (let face = 1; face <= FEEL_FACES; face++) {
        const e = missAt(FEEL_CURVE, rating, face);
        expect(Number.isInteger(e)).toBe(true);
        expect(Object.is(e, -0)).toBe(false);
        expect(e).toBe(roundHalfAway(100 * missSizeAt(FEEL_CURVE, rating) * FEEL_Z[face - 1]!));
        // Antisymmetric faces give antisymmetric misses (no half lands exactly on .5, plan §2.12; the
        // closest product to a half is 0.00062 off it, the build note's `e_grid.py`).
        expect(missAt(FEEL_CURVE, rating, FEEL_FACES + 1 - face)).toBe(e === 0 ? 0 : -e);
        sum += e;
      }
      expect(sum, String(rating)).toBe(0);
    }
    const range = (rating: number): readonly [number, number] => {
      const es = Array.from({ length: FEEL_FACES }, (_, i) => missAt(FEEL_CURVE, rating, i + 1));
      return [Math.min(...es), Math.max(...es)];
    };
    expect(range(30)).toEqual([-85, 85]);
    expect(range(50)).toEqual([-64, 64]);
    expect(range(70)).toEqual([-26, 26]);
    expect(missAt(FEEL_CURVE, 50, 1)).toBe(-64);
    expect(missAt(FEEL_CURVE, 50, 50)).toBe(0);
    expect(missAt(FEEL_CURVE, 30, 100)).toBe(85);
    for (const face of [0, 101, 1.5, -1, Number.NaN]) {
      expect(() => missAt(FEEL_CURVE, 50, face), String(face)).toThrow(`the guess's die shows ${face}, not a face 1 to 100`);
    }
  });

  it("the band: LONG above 0 (he thinks he has more time than he has), SHORT below 0, EXACT at 0", () => {
    expect(feelBand(1)).toBe("LONG");
    expect(feelBand(85)).toBe("LONG");
    expect(feelBand(-1)).toBe("SHORT");
    expect(feelBand(-85)).toBe("SHORT");
    expect(feelBand(0)).toBe("EXACT");
  });

  it("the draw: one d100 with no modifier on sight/t<tick>/<rusherId>:feel, a pocket_feel CHECK whose margin is E, its band and tierFor tier, testsAttrs [pocketFeel], actors the quarterback then the rusher, rollRef only when given, no target", () => {
    const state = withQbRatings(buildScenario().state, { pocketFeel: 40 });
    const qb = state.players[String(state.quarterback)]!;
    const sight = createRng("pocket-feel-unit", "play").fork("sight");
    for (const [tick, rusher] of [[0, "de1"], [1.5, "dt2"], [2.5, "lb3"]] as const) {
      for (const rollRef of [undefined, "pocket-feel-unit/play/sight/t1.5/dt2:sense"]) {
        const check = drawFeel({ tunables: JF1_TUNABLES, missSize: FEEL_CURVE, qb, rusher: id(rusher), tick, sightRng: sight, ...(rollRef === undefined ? {} : { rollRef }) });
        expect(check.checkKind).toBe(POCKET_FEEL_KIND);
        expect(check.roll.die).toBe("d100");
        expect(check.roll.modifiers).toEqual([]);
        expect(check.roll.total).toBe(check.roll.raw);
        expect(check.roll.rngLabel).toBe(`play/sight/t${tick.toFixed(1)}/${rusher}:feel`);
        expect(check.roll.raw).toBe(feelRng(sight, tick, id(rusher)).d100());
        expect(check.margin).toBe(missAt(FEEL_CURVE, 40, check.roll.raw));
        expect(check.band).toBe(feelBand(check.margin));
        expect(check.tier).toBe(tierFor(JF1_TUNABLES, check.margin));
        expect(check.testsAttrs).toEqual([ATTR.pocketFeel]);
        expect(check.actors).toEqual([qb.bio.id, id(rusher)]);
        expect("target" in check).toBe(false);
        expect("rollRef" in check).toBe(rollRef !== undefined);
        if (rollRef !== undefined) expect(check.rollRef).toBe(rollRef);
      }
    }
    // The rating is read by its registry id: the same die at pocketFeel 30 and 70 gives each one's miss.
    const at = (rating: number): PocketFeelEmission => {
      const s = withQbRatings(buildScenario().state, { pocketFeel: rating });
      return drawFeel({ tunables: JF1_TUNABLES, missSize: FEEL_CURVE, qb: s.players[String(s.quarterback)]!, rusher: id("de1"), tick: 1, sightRng: sight });
    };
    expect(at(30).roll.raw).toBe(at(70).roll.raw);
    expect(at(30).margin).toBe(missAt(FEEL_CURVE, 30, at(30).roll.raw));
    expect(at(70).margin).toBe(missAt(FEEL_CURVE, 70, at(70).roll.raw));
  });

  it("the feel's dials: his guess's tick reading and miss sizes, read only from a block with his guess from pocketFeel", () => {
    expect(guessDialsOf(FEEL_GUESS)).toEqual({ missSize: FEEL_CURVE, guessTick: "TO_THE_TENTH" });
    expect(guessDialsOf(FEEL_GUESS_HALF)).toEqual({ missSize: FEEL_CURVE, guessTick: "AT_MOST_HALF" });
    expect(() => guessDialsOf(FEEL_TRUTH)).toThrow("his guess's dials read from a feel block without his guess from pocketFeel");
  });
});

// --- 2. the integer test --------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.12: the integer test, in whole tenths, never a float", () => {
  it("floor division by 100 is exact for every whole product, negative ones included, and refuses a fraction", () => {
    for (let n = -1000; n <= 1000; n++) expect(floorDiv100(n), String(n)).toBe(Math.floor(n / 100));
    expect(floorDiv100(-1)).toBe(-1);
    expect(floorDiv100(-100)).toBe(-1);
    expect(floorDiv100(-101)).toBe(-2);
    expect(() => floorDiv100(5.5)).toThrow("his guess's product 5.5 is not a whole number");
    // An arrived man's t10 is 0 or less: within every bound, whatever his miss.
    for (const e of [-85, 0, 85]) {
      expect(guessTenths(0, e)).toBe(0);
      expect(guessTenths(-1, e)).toBeLessThanOrEqual(0);
      for (const reading of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) expect(guessWithin(reading, -1, e, 5)).toBe(true);
    }
  });

  it("every E the grid reaches is within -85 to 85 (pocketFeel 0 to 99, every face), so the ties below are every tie there is", () => {
    expect(reachableMisses()).toEqual({ min: -85, max: 85 });
  });

  it("must act under TO_THE_TENTH: g10 <= 5; its five exact ties at 550, each not acting, (25, -78) the one a rounded float build decides the other way", () => {
    const ties = exactTies(550);
    expect(ties).toEqual([
      [5, 10],
      [10, -45],
      [11, -50],
      [22, -75],
      [25, -78],
    ]);
    for (const [t10, e] of ties) {
      // His guess is 0.55 s to the hundredth: to the tenth, 0.6 s, so he does not act; one point shorter, he does.
      expect(guessTenths(t10, e)).toBe(6);
      expect(guessWithin("TO_THE_TENTH", t10, e, 5)).toBe(false);
      expect(guessWithin("TO_THE_TENTH", t10, e - 1, 5)).toBe(true);
    }
    // MEASURED in node and Python (`check2/engine/floats.mjs`): 2.5 x (1 - 0.78) is 0.5499999999999999.
    expect(2.5 * (1 - 0.78)).toBe(0.5499999999999999);
    const floatDecided = ties.filter(([t10, e]) => (floatGuessTenths(t10, e) <= 5) !== guessWithin("TO_THE_TENTH", t10, e, 5));
    expect(floatDecided).toEqual([[25, -78]]);
  });

  it("the SIDESTEP window under TO_THE_TENTH: g10 <= 10; its twelve exact ties at 1050, each outside, the five a rounded float build decides the other way named", () => {
    const ties = exactTies(1050);
    expect(ties).toEqual([
      [6, 75],
      [7, 50],
      [10, 5],
      [14, -25],
      [15, -30],
      [21, -50],
      [25, -58],
      [30, -65],
      [35, -70],
      [42, -75],
      [50, -79],
      [70, -85],
    ]);
    for (const [t10, e] of ties) {
      expect(guessTenths(t10, e)).toBe(11);
      expect(guessWithin("TO_THE_TENTH", t10, e, 10)).toBe(false);
      expect(guessWithin("TO_THE_TENTH", t10, e - 1, 10)).toBe(true);
    }
    const floatDecided = ties.filter(([t10, e]) => (floatGuessTenths(t10, e) <= 10) !== guessWithin("TO_THE_TENTH", t10, e, 10));
    expect(floatDecided).toEqual([
      [7, 50],
      [14, -25],
      [15, -30],
      [30, -65],
      [50, -79],
    ]);
    expect(5 * (1 - 0.79)).toBe(1.0499999999999998);
  });

  it("under AT_MOST_HALF: t10 x (100 + E) <= 100 x the bound; must act's five exact ties at 500 and the window's six at 1000, each within, one point longer outside", () => {
    const actTies = exactTies(500);
    expect(actTies).toEqual([
      [4, 25],
      [5, 0],
      [10, -50],
      [20, -75],
      [25, -80],
    ]);
    const windowTies = exactTies(1000);
    expect(windowTies).toEqual([
      [8, 25],
      [10, 0],
      [20, -50],
      [25, -60],
      [40, -75],
      [50, -80],
    ]);
    for (const [bound, ties] of [[5, actTies], [10, windowTies]] as const) {
      for (const [t10, e] of ties) {
        expect(guessWithin("AT_MOST_HALF", t10, e, bound)).toBe(true);
        expect(guessWithin("AT_MOST_HALF", t10, e + 1, bound)).toBe(false);
      }
      // The integer test decides each tie, and a float build happens to agree at all eleven: no AT_MOST_HALF tie
      // is float-decided (2.5 x (1 - 0.8) is 0.4999999999999999 and 5 x (1 - 0.8) is 0.9999999999999998, each
      // within its bound, as the integer test says).
      const floatDecided = ties.filter(([t10, e]) => floatGuessAtMost(t10, e, bound) !== guessWithin("AT_MOST_HALF", t10, e, bound));
      expect(floatDecided).toEqual([]);
    }
    expect(2.5 * (1 - 0.8)).toBe(0.4999999999999999);
    expect(5 * (1 - 0.8)).toBe(0.9999999999999998);
  });

  it("the two readings part exactly where the product is above 100 x the bound and his guess to the tenth is not", () => {
    for (let t10 = 1; t10 <= 30; t10++) {
      for (let e = -85; e <= 85; e++) {
        const p = guessProduct(t10, e);
        expect(guessWithin("AT_MOST_HALF", t10, e, 5)).toBe(p <= 500);
        expect(guessWithin("TO_THE_TENTH", t10, e, 5)).toBe(p < 550);
        expect(guessKey("TO_THE_TENTH", t10, e)).toBe(guessTenths(t10, e));
        expect(guessKey("AT_MOST_HALF", t10, e)).toBe(p);
      }
    }
  });

  it("the order: (25, -78) against (5, 0) is g10 6 against 5, where a rounded float build ties both at 0.5 s; the nearer by his guess is the man at (5, 0)", () => {
    expect(guessTenths(25, -78)).toBe(6);
    expect(guessTenths(5, 0)).toBe(5);
    expect(floatGuessTenths(25, -78)).toBe(5);
    expect(floatGuessTenths(5, 0)).toBe(5);
    const misses = new Map([["far", -78], ["near", 0]]);
    for (const reading of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) {
      const rule = guessRuleOf(H0_JF1, reading, (r) => misses.get(String(r)));
      // "far" truly 2.5 s out, "near" 0.5 s: by the order alone the nearer by his guess is "near",
      // EDGE and the lower id both going the other way.
      const far = { rusher: id("far"), alignment: "EDGE" as const, etaTick: 3.5 };
      const near = { rusher: id("near"), alignment: "INTERIOR" as const, etaTick: 1.5 };
      expect(nearestByGuess(rule, [far, near], 1, "EDGE")?.rusher, reading).toBe(id("near"));
      expect(nearestByGuess(rule, [near, far], 1, "EDGE")?.rusher, reading).toBe(id("near"));
    }
  });

  it("equal keys: (5, 0) against (6, -10) share g10 5, and (25, -80) against (5, 0) share the product 500; each goes to EDGE, then the rusher's id", () => {
    expect(guessTenths(5, 0)).toBe(guessTenths(6, -10));
    expect(guessProduct(5, 0)).not.toBe(guessProduct(6, -10));
    expect(guessProduct(25, -80)).toBe(guessProduct(5, 0));
    expect(guessTenths(25, -80)).toBe(guessTenths(5, 0));
    const tick = 1;
    const man = (rusher: string, t10: number, alignment: RushAlignment) => ({ rusher: id(rusher), alignment, etaTick: Number((tick + t10 / 10).toFixed(1)) });
    const ruleOf = (reading: GuessTick, misses: Record<string, number>): GuessRule => guessRuleOf(H0_JF1, reading, (r) => misses[String(r)]);
    // (5, 0) as "b" and (6, -10) as "a".
    const pair1 = { a: -10, b: 0 };
    const tt1 = ruleOf("TO_THE_TENTH", pair1);
    expect(nearestByGuess(tt1, [man("b", 5, "INTERIOR"), man("a", 6, "EDGE")], tick, "EDGE")?.rusher).toBe(id("a"));
    expect(nearestByGuess(tt1, [man("b", 5, "INTERIOR"), man("a", 6, "EDGE")], tick, "INTERIOR")?.rusher).toBe(id("b"));
    expect(nearestByGuess(tt1, [man("b", 5, "EDGE"), man("a", 6, "EDGE")], tick, "EDGE")?.rusher).toBe(id("a"));
    // Under AT_MOST_HALF their products differ (500 against 540): the smaller first, whatever the alignment.
    const amh1 = ruleOf("AT_MOST_HALF", pair1);
    expect(nearestByGuess(amh1, [man("b", 5, "INTERIOR"), man("a", 6, "EDGE")], tick, "EDGE")?.rusher).toBe(id("b"));
    // (25, -80) as "a" and (5, 0) as "b": equal under both readings.
    const pair2 = { a: -80, b: 0 };
    for (const reading of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) {
      const rule = ruleOf(reading, pair2);
      expect(nearestByGuess(rule, [man("b", 5, "EDGE"), man("a", 25, "INTERIOR")], tick, "EDGE")?.rusher, reading).toBe(id("b"));
      expect(nearestByGuess(rule, [man("b", 5, "EDGE"), man("a", 25, "INTERIOR")], tick, "INTERIOR")?.rusher, reading).toBe(id("a"));
      expect(nearestByGuess(rule, [man("b", 5, "INTERIOR"), man("a", 25, "INTERIOR")], tick, "EDGE")?.rusher, reading).toBe(id("a"));
    }
    expect(nearestByGuess(ruleOf("TO_THE_TENTH", {}), [], tick, "EDGE")).toBeUndefined();
  });

  it("c10 is read from the tunables and asserted whole (5 under pocket-1); the window too; a value off the tenths is refused by name", () => {
    expect(H0_JF1.arrival.collapsingWithinSeconds).toBe(0.5);
    expect(guessRuleOf(H0_JF1, "TO_THE_TENTH", () => 0).halfTenths).toBe(5);
    // The shape-S test tree keeps the legacy 1.0 s, so c10 is 10 there, as its truth reads it.
    expect(JF1_TUNABLES.arrival.collapsingWithinSeconds).toBe(1);
    expect(guessRuleOf(JF1_TUNABLES, "TO_THE_TENTH", () => 0).halfTenths).toBe(10);
    const at = (seconds: number): Tunables => ({ ...H0_JF1, arrival: { ...H0_JF1.arrival, collapsingWithinSeconds: seconds } }) as unknown as Tunables;
    expect(guessRuleOf(at(0.3), "AT_MOST_HALF", () => 0).halfTenths).toBe(3);
    expect(() => guessRuleOf(at(0.55), "TO_THE_TENTH", () => 0)).toThrow(
      "arrival.collapsingWithinSeconds is 0.55 s, not a whole number of tenths, which his guess is read in (step-7 plan §2.12)",
    );
    expect(wholeTenths(1.0, "w")).toBe(10);
    expect(wholeTenths(0.1 + 0.2, "w")).toBe(3);
    expect(() => wholeTenths(1.05, "pocket.sight.sidestep.windowSeconds")).toThrow("pocket.sight.sidestep.windowSeconds is 1.05 s, not a whole number of tenths");
    // The window, through the reader that reads it.
    const view: SightView = { sees: () => true, gradeOf: () => "EARLY" };
    const rule = guessRuleOf(H0_JF1, "TO_THE_TENTH", () => 0);
    const offGrid = { ...SIDESTEP_FILED, windowSeconds: 1.05 } as unknown as SidestepTunables;
    const open = (sidestep: SidestepTunables): boolean =>
      sidestepOpen({ sidestep, sight: view, threat: { rusher: id("de1"), etaTick: 2.0, approach: "FREE" }, tick: 1.0, used: false, contested: false, guess: rule });
    expect(open(SIDESTEP_FILED)).toBe(true);
    expect(() => open(offGrid)).toThrow("pocket.sight.sidestep.windowSeconds is 1.05 s, not a whole number of tenths");
  });

  it("the true tenths are sim/sight.ts's: round((etaTick - tick) x 10) on every tick and etaTick of the grid", () => {
    for (let tick10 = 0; tick10 <= 60; tick10 += 5) {
      for (let eta10 = 0; eta10 <= 90; eta10++) {
        const tick = Number((tick10 / 10).toFixed(1));
        const eta = Number((eta10 / 10).toFixed(1));
        expect(trueTenths(eta, tick)).toBe(remainingTenths(eta, tick));
        expect(trueTenths(eta, tick)).toBe(eta10 - tick10);
      }
    }
  });
});

// --- 3. the measured grid -------------------------------------------------------------------------------

/**
 * MEASURED (`crit3/s7guess-gen-set1.json` and `-flat-set1.json`, `crit3/s7guess.ts`, pocket-1.s6, H0's build,
 * seed set 1): for every man who reaches a published tick with half a second or less left, his true time
 * left in tenths at that first tick (`first`), and at the tick before it (`before`), with the dropbacks.
 */
const GRID = {
  gen: {
    dropbacks: 27_984,
    first: new Map([[1, 831], [2, 507], [3, 489], [4, 977], [5, 3012]]),
    before: new Map([[6, 837], [7, 508], [8, 497], [9, 979], [10, 2992], [11, 2]]),
  },
  flat: {
    dropbacks: 50_765,
    first: new Map([[1, 926], [2, 992], [3, 608], [4, 1613], [5, 4601]]),
    before: new Map([[6, 937], [7, 1003], [8, 624], [9, 1665], [10, 4503], [11, 1], [12, 2], [13, 1], [14, 1], [20, 2]]),
  },
} as const;

/** Man-faces over the grid: those he holds at the first tick (no act, so held into the arrival), and those he acts on a tick early. */
function priced(league: keyof typeof GRID, rating: number, reading: GuessTick): { readonly held: number; readonly early: number; readonly men: number; readonly earlyMen: number } {
  const misses = Array.from({ length: FEEL_FACES }, (_, i) => missAt(FEEL_CURVE, rating, i + 1));
  let held = 0;
  let men = 0;
  for (const [t10, n] of GRID[league].first) {
    held += n * misses.filter((e) => !guessWithin(reading, t10, e, 5)).length;
    men += n;
  }
  let early = 0;
  let earlyMen = 0;
  for (const [t10, n] of GRID[league].before) {
    if (t10 <= 5) continue;
    early += n * misses.filter((e) => guessWithin(reading, t10, e, 5)).length;
    earlyMen += n;
  }
  return { held, early, men, earlyMen };
}

describe("ADR-089 step 7, 2.12: the measured grid, priced with the engine's own functions", () => {
  it("at a true 0.5 s, TO_THE_TENTH holds him on 39, 35 and 17 faces of 100 at pocketFeel 30, 50 and 70; AT_MOST_HALF on 49, 49 and 48", () => {
    const holdingFaces = (rating: number, reading: GuessTick): number =>
      Array.from({ length: FEEL_FACES }, (_, i) => missAt(FEEL_CURVE, rating, i + 1)).filter((e) => !guessWithin(reading, 5, e, 5)).length;
    expect([30, 50, 70].map((r) => holdingFaces(r, "TO_THE_TENTH"))).toEqual([39, 35, 17]);
    expect([30, 50, 70].map((r) => holdingFaces(r, "AT_MOST_HALF"))).toEqual([49, 49, 48]);
    // Held faces never rise with the rating under either reading.
    for (const reading of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) {
      for (let r = 0; r < 99; r++) expect(holdingFaces(r + 1, reading), `${reading} ${r}`).toBeLessThanOrEqual(holdingFaces(r, reading));
    }
  });

  it("holding into the arrival falls as pocketFeel rises under TO_THE_TENTH (22.5%, 19.3%, 8.8% on gen), and barely moves under AT_MOST_HALF (29.2%, 27.9%, 25.0%): the plan's table, to the man-face", () => {
    // INFERRED in the plan (`integrate/guess_grid.py`), restated here exactly as whole man-faces of 100 x men.
    const expected = {
      gen: {
        TO_THE_TENTH: { held: [130_658, 112_259, 51_204], early: [90_833, 60_445, 17_756] },
        AT_MOST_HALF: { held: [170_060, 162_243, 145_553], early: [71_825, 40_910, 4_185] },
      },
      flat: {
        TO_THE_TENTH: { held: [201_016, 172_326, 78_217], early: [130_195, 83_471, 20_746] },
        AT_MOST_HALF: { held: [262_151, 249_644, 222_461], early: [102_743, 56_502, 4_685] },
      },
    } as const;
    const table = {
      gen: { TO_THE_TENTH: { held: [22.5, 19.3, 8.8], early: [15.6, 10.4, 3.1] }, AT_MOST_HALF: { held: [29.2, 27.9, 25.0], early: [12.4, 7.0, 0.7] } },
      flat: { TO_THE_TENTH: { held: [23.0, 19.7, 8.9], early: [14.9, 9.6, 2.4] }, AT_MOST_HALF: { held: [30.0, 28.6, 25.5], early: [11.8, 6.5, 0.5] } },
    } as const;
    for (const league of ["gen", "flat"] as const) {
      for (const reading of ["TO_THE_TENTH", "AT_MOST_HALF"] as const) {
        const rows = [30, 50, 70].map((r) => priced(league, r, reading));
        expect(rows.map((x) => x.held), `${league} ${reading}`).toEqual(expected[league][reading].held);
        expect(rows.map((x) => x.early), `${league} ${reading}`).toEqual(expected[league][reading].early);
        rows.forEach((x, i) => {
          expect(Math.round((1000 * x.held) / (100 * x.men)) / 10, `${league} ${reading} held ${i}`).toBe(table[league][reading].held[i]);
          expect(Math.round((1000 * x.early) / (100 * x.earlyMen)) / 10, `${league} ${reading} early ${i}`).toBe(table[league][reading].early[i]);
        });
        // Falls as the rating rises.
        expect(rows[0]!.held).toBeGreaterThan(rows[1]!.held);
        expect(rows[1]!.held).toBeGreaterThan(rows[2]!.held);
      }
      // TO_THE_TENTH more than halves the hold from 30 to 70; AT_MOST_HALF keeps about 25 points of it from the grid alone.
      const tt = [30, 70].map((r) => priced(league, r, "TO_THE_TENTH").held);
      const amh = [30, 70].map((r) => priced(league, r, "AT_MOST_HALF"));
      expect(tt[1]! * 2).toBeLessThan(tt[0]!);
      expect(amh[1]!.held / (100 * amh[1]!.men)).toBeGreaterThan(0.25);
    }
    expect(priced("gen", 50, "TO_THE_TENTH").men).toBe(5816);
    expect(priced("flat", 50, "TO_THE_TENTH").men).toBe(8740);
    // About 4.0 holds into the arrival in 100 dropbacks on gen at pocketFeel 50 under TO_THE_TENTH, 5.8 under AT_MOST_HALF.
    expect(Math.round((10 * priced("gen", 50, "TO_THE_TENTH").held) / GRID.gen.dropbacks) / 10).toBe(4.0);
    expect(Math.round((10 * priced("gen", 50, "AT_MOST_HALF").held) / GRID.gen.dropbacks) / 10).toBe(5.8);
  });
});

// --- 4. the readers of his guess ------------------------------------------------------------------------

function threat(rusher: string, etaTick: number, approach: ThreatApproach, alignment: RushAlignment = "EDGE"): RushThreat {
  return { rusher: id(rusher), alignment, wonAtTick: 0, etaTick, rollRef: `ref-${rusher}`, origin: "WON_REP", approach };
}
/** A guess rule on H0's tree (c10 5) at `reading`, his miss for each man from `misses`. */
const ruleOf = (reading: GuessTick, misses: Record<string, number>): GuessRule => guessRuleOf(H0_JF1, reading, (r) => misses[String(r)]);

describe("ADR-089 step 7, 2.12: the readers of his guess, one by one", () => {
  it("a man read with no miss drawn is an error, never the truth", () => {
    const rule = ruleOf("TO_THE_TENTH", {});
    expect(() => rule.missOf(id("x"))).toThrow("his guess of x's time read with no miss drawn for him (step-7 plan §2.12: drawn at the look that registers a man)");
    expect(() => mustActByGuess(rule, [threat("x", 1.5, "ARC")], 0.5, 1)).toThrow("no miss drawn for him");
  });

  it("must act's registered part: a man he guesses within the half second, or any man arrived by the truth; at a tie he does not act, one point shorter he does", () => {
    const tick = 1;
    // "a" truly 0.5 s out, missed +10 (a tie, 550): TO_THE_TENTH does not act, AT_MOST_HALF does not either.
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", { a: 10 }), [threat("a", 1.5, "ARC")], 0.5, tick)).toBe(false);
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", { a: 9 }), [threat("a", 1.5, "ARC")], 0.5, tick)).toBe(true);
    expect(mustActByGuess(ruleOf("AT_MOST_HALF", { a: 10 }), [threat("a", 1.5, "ARC")], 0.5, tick)).toBe(false);
    expect(mustActByGuess(ruleOf("AT_MOST_HALF", { a: 0 }), [threat("a", 1.5, "ARC")], 0.5, tick)).toBe(true);
    // "b" truly 0.6 s out, missed -10: his guess is 0.54 s, to the tenth 0.5 s, so he acts a tick early under TO_THE_TENTH only.
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", { b: -10 }), [threat("b", 1.6, "ARC")], 0.6, tick)).toBe(true);
    expect(mustActByGuess(ruleOf("AT_MOST_HALF", { b: -10 }), [threat("b", 1.6, "ARC")], 0.6, tick)).toBe(false);
    // A man arrived forces whether or not he is registered (the second part, the truth); none registered and none arrived, nothing.
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", {}), [], 0, tick)).toBe(true);
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", {}), [], 0.4, tick)).toBe(false);
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", {}), [], undefined, tick)).toBe(false);
    // An arrived man he registered is within it whatever his miss.
    expect(mustActByGuess(ruleOf("TO_THE_TENTH", { c: 85 }), [threat("c", 1, "ARC")], 0, tick)).toBe(true);
  });

  it("at the rebuild after a shed: must act's first part reads his guess of the men he has registered, his arrival still forces by the truth; his guess without his sight is refused", () => {
    const status = { highest: 0, previousBands: [] };
    const near = [threat("u", 2.5, "ARC")];
    const sees = (): boolean => true;
    const rebuilt = (live: readonly RushThreat[], guess: GuessRule, seen: (r: PlayerId) => boolean = sees) =>
      rebuiltTick({ tunables: H0_JF1, live, tick: 2.0, status, forcing: "PER_RUSHER", sees: seen, guess });
    // u truly 0.5 s out: with no miss he acts; missed +10 he does not (a tie); unregistered, only his arrival would.
    expect(rebuilt(near, ruleOf("TO_THE_TENTH", { u: 0 })).forced).toBe(true);
    expect(rebuilt(near, ruleOf("TO_THE_TENTH", { u: 10 })).forced).toBe(false);
    expect(rebuilt(near, ruleOf("TO_THE_TENTH", { u: 0 }), () => false).forced).toBe(false);
    // u truly 0.7 s out, missed -30: his guess is 0.49 s, so he acts (the truth would not).
    const later = [threat("u", 2.7, "ARC")];
    expect(rebuilt(later, ruleOf("TO_THE_TENTH", { u: -30 })).forced).toBe(true);
    expect(rebuiltTick({ tunables: H0_JF1, live: later, tick: 2.0, status, forcing: "PER_RUSHER", sees }).forced).toBe(false);
    // An arrived man forces, registered or not, whatever his miss.
    expect(rebuilt([threat("u", 2.0, "ARC")], ruleOf("TO_THE_TENTH", { u: 85 }), () => false).forced).toBe(true);
    // The list, its minimum and the status are every threat's, as before.
    const r = rebuilt([threat("u", 2.5, "ARC"), threat("s", 3.5, "ARC")], ruleOf("TO_THE_TENTH", { u: 10, s: 0 }));
    expect(r.minTta).toBe(0.5);
    expect(r.pocket).toBe(rebuiltTick({ tunables: H0_JF1, live: [threat("u", 2.5, "ARC"), threat("s", 3.5, "ARC")], tick: 2.0, status, forcing: "PER_RUSHER" }).pocket);
    expect(() => rebuiltTick({ tunables: H0_JF1, live: near, tick: 2.0, status, forcing: "PER_RUSHER", guess: ruleOf("TO_THE_TENTH", { u: 0 }) })).toThrow(
      "a rebuild reading his guess without his sight",
    );
  });

  it("the man who sets must act: the nearest by his guess among the men he guesses within the half second, an equal guess to EDGE, then the id; none when he guesses none so close", () => {
    // a truly 0.4 s out, missed +40 (guess 0.56 s: outside); b 0.5 s, -10 (0.45 s); c 0.6 s, -20 (0.48 s, g10 5 as b's).
    const list = [threat("a", 1.4, "ARC", "INTERIOR"), threat("b", 1.5, "THROUGH", "INTERIOR"), threat("c", 1.6, "ARC", "EDGE")];
    const misses = { a: 40, b: -10, c: -20 };
    // By the truth a sets it; by his guess (TO_THE_TENTH) b and c tie on g10 5 and c is EDGE.
    expect(mustActSetter(H0_JF1, list, 1.0)?.rusher).toBe(id("a"));
    expect(mustActSetter(H0_JF1, list, 1.0, ruleOf("TO_THE_TENTH", misses))?.rusher).toBe(id("c"));
    // Under AT_MOST_HALF b (450) is nearer than c (480).
    expect(mustActSetter(H0_JF1, list, 1.0, ruleOf("AT_MOST_HALF", misses))?.rusher).toBe(id("b"));
    expect(mustActSetter(H0_JF1, [threat("a", 1.4, "ARC")], 1.0, ruleOf("TO_THE_TENTH", { a: 40 }))).toBeUndefined();
    expect(mustActSetter(H0_JF1, [], 1.0, ruleOf("TO_THE_TENTH", {}))).toBeUndefined();
  });

  it("the SIDESTEP window: his guess within 1.0 s by the integer test, and not yet there by the truth; at contact his guess is not read", () => {
    const view: SightView = { sees: () => true, gradeOf: () => "EARLY" };
    const open = (etaTick: number, guess: GuessRule | undefined, atContact = false): boolean =>
      sidestepOpen({
        sidestep: SIDESTEP_FILED,
        sight: view,
        threat: { rusher: id("de1"), etaTick, approach: "FREE" },
        tick: 1.0,
        used: false,
        contested: false,
        ...(atContact ? { atContact } : {}),
        ...(guess === undefined ? {} : { guess }),
      });
    // Truly 1.2 s out: shut by the truth; missed -15 his guess is 1.02 s, to the tenth 1.0 s: open (TO_THE_TENTH), shut (AT_MOST_HALF).
    expect(open(2.2, undefined)).toBe(false);
    expect(open(2.2, ruleOf("TO_THE_TENTH", { de1: -15 }))).toBe(true);
    expect(open(2.2, ruleOf("AT_MOST_HALF", { de1: -15 }))).toBe(false);
    // Truly 1.0 s out: open by the truth; missed +5 (a tie, 1050) his guess to the tenth is 1.1 s: shut; +4, open.
    expect(open(2.0, undefined)).toBe(true);
    expect(open(2.0, ruleOf("TO_THE_TENTH", { de1: 5 }))).toBe(false);
    expect(open(2.0, ruleOf("TO_THE_TENTH", { de1: 4 }))).toBe(true);
    expect(open(2.0, ruleOf("AT_MOST_HALF", { de1: 0 }))).toBe(true);
    expect(open(2.0, ruleOf("AT_MOST_HALF", { de1: 1 }))).toBe(false);
    // Arrived (or past): shut, whatever his guess; "not yet there" is physical.
    expect(open(1.0, ruleOf("TO_THE_TENTH", { de1: -85 }))).toBe(false);
    expect(open(0.9, ruleOf("AT_MOST_HALF", { de1: -85 }))).toBe(false);
    // At contact the window is not read: open, whatever his miss.
    expect(open(1.0, ruleOf("TO_THE_TENTH", { de1: 85 }), true)).toBe(true);
    // Not registered EARLY: shut before his guess is read (no miss needed).
    const late: SightView = { sees: () => true, gradeOf: () => "LATE" };
    expect(sidestepOpen({ sidestep: SIDESTEP_FILED, sight: late, threat: { rusher: id("x"), etaTick: 2.0, approach: "FREE" }, tick: 1, used: false, contested: false, guess: ruleOf("TO_THE_TENTH", {}) })).toBe(
      false,
    );
  });

  it("D36's order under his guess: the nearest by his guess first, then EDGE, then the id; a bull rusher with no threat after every man with one", () => {
    const due = (rusher: string, eta: number | undefined, alignment: RushAlignment): AlarmDue => ({
      rusher: id(rusher),
      threat: eta === undefined ? undefined : threat(rusher, eta, "ARC", alignment),
      approach: eta === undefined ? "PUSH" : "ARC",
      alignment,
    });
    // b truly 2.0 s out, missed -60 (his guess 0.8 s); c 1.5 s, +20 (1.8 s); d and aa 1.5 s, -20 (1.2 s); a a bull rusher with no threat.
    const list = [due("b", 3.0, "INTERIOR"), due("c", 2.5, "INTERIOR"), due("d", 2.5, "EDGE"), due("a", undefined, "EDGE"), due("aa", 2.5, "EDGE")];
    const misses = { b: -60, c: 20, d: -20, aa: -20 };
    expect([...list].sort(d36Order("EDGE")).map((d) => String(d.rusher))).toEqual(["aa", "d", "c", "b", "a"]);
    expect([...list].sort(d36Order("EDGE", { rule: ruleOf("TO_THE_TENTH", misses), tick: 1.0 })).map((d) => String(d.rusher))).toEqual(["b", "aa", "d", "c", "a"]);
    // b missed -42: his guess 1.16 s, to the tenth 1.2 s, as d's and aa's, so INTERIOR after them under EDGE; under
    // AT_MOST_HALF his product, 1160, is below theirs, 1200, so he is first.
    const misses2 = { ...misses, b: -42 };
    expect([...list].sort(d36Order("EDGE", { rule: ruleOf("TO_THE_TENTH", misses2), tick: 1.0 })).map((d) => String(d.rusher))).toEqual(["aa", "d", "b", "c", "a"]);
    expect([...list].sort(d36Order("INTERIOR", { rule: ruleOf("TO_THE_TENTH", misses2), tick: 1.0 })).map((d) => String(d.rusher))).toEqual(["b", "aa", "d", "c", "a"]);
    expect([...list].sort(d36Order("EDGE", { rule: ruleOf("AT_MOST_HALF", misses2), tick: 1.0 })).map((d) => String(d.rusher))).toEqual(["b", "aa", "d", "c", "a"]);
  });

  it("D15's side under his guess: at must act SET_OFF's men inside the half second are the men he guesses within it, and NEAREST the man he guesses nearest; the alarm's own man as before", () => {
    const sides = new Map<string, RunSide | undefined>([["a", "LEFT"], ["b", "RIGHT"]]);
    const facts = (over: Partial<BreakSideFacts>): BreakSideFacts => ({ tick: 1.0, forced: true, threats: [], sides, pickFace: 7, ...over });
    // a (left) truly 0.4 s, missed +40 (0.56 s, outside); b (right) truly 0.6 s, missed -20 (0.48 s, inside).
    const inside = [threat("a", 1.4, "ARC"), threat("b", 1.6, "ARC")];
    const misses = { a: 40, b: -20 };
    expect(breakSide(H0_JF1, facts({ threats: inside }))).toEqual({ side: "RIGHT", rule: "SET_OFF" });
    expect(breakSide(H0_JF1, facts({ threats: inside, guess: ruleOf("TO_THE_TENTH", misses) }))).toEqual({ side: "LEFT", rule: "SET_OFF" });
    // A clean pick (not forced): NEAREST. a (left) truly 0.8 s, missed +30 (1.04 s); b (right) 0.9 s, -20 (0.72 s).
    const far = [threat("a", 1.8, "ARC"), threat("b", 1.9, "ARC")];
    const misses2 = { a: 30, b: -20 };
    expect(breakSide(H0_JF1, facts({ forced: false, threats: far }))).toEqual({ side: "RIGHT", rule: "NEAREST" });
    expect(breakSide(H0_JF1, facts({ forced: false, threats: far, guess: ruleOf("TO_THE_TENTH", misses2) }))).toEqual({ side: "LEFT", rule: "NEAREST" });
    expect(breakSide(H0_JF1, facts({ forced: false, threats: far, guess: ruleOf("AT_MOST_HALF", misses2) }))).toEqual({ side: "LEFT", rule: "NEAREST" });
    // a (left) truly 0.4 s and b (right) 0.5 s, both inside by the truth: no single side, so NEAREST, a, and away to the right.
    const both = [threat("a", 1.4, "ARC"), threat("b", 1.5, "ARC")];
    expect(breakSide(H0_JF1, facts({ threats: both }))).toEqual({ side: "RIGHT", rule: "NEAREST" });
    // b missed +40 (0.7 s): only a inside by his guess, so SET_OFF off a, to the right.
    expect(breakSide(H0_JF1, facts({ threats: both, guess: ruleOf("TO_THE_TENTH", { a: 0, b: 40 }) }))).toEqual({ side: "RIGHT", rule: "SET_OFF" });
    // b missed -40 (0.3 s): both inside, so NEAREST by his guess, b, and away to the left.
    expect(breakSide(H0_JF1, facts({ threats: both, guess: ruleOf("TO_THE_TENTH", { a: 0, b: -40 }) }))).toEqual({ side: "LEFT", rule: "NEAREST" });
    // At an alarm, away from the alarm's own man, whatever his guess.
    expect(breakSide(H0_JF1, facts({ setOffBy: id("a"), threats: inside, guess: ruleOf("TO_THE_TENTH", misses) }))).toEqual({ side: "RIGHT", rule: "SET_OFF" });
  });
});

// --- 5. the book --------------------------------------------------------------------------------------

type BookRecord = { readonly kind: "sense"; readonly check: PocketSenseEmission } | { readonly kind: "feel"; readonly check: PocketFeelEmission };
/** A log that keeps the book's two CHECKs in order and refuses every other write. */
function bookLog(records: BookRecord[]): PlayEventLog {
  return new Proxy(
    {},
    {
      get: (_t, key) => {
        if (key === "pocketSense") return (check: PocketSenseEmission) => records.push({ kind: "sense", check });
        if (key === "pocketFeel") return (check: PocketFeelEmission) => records.push({ kind: "feel", check });
        return () => {
          throw new Error(`the book wrote ${String(key)}`);
        };
      },
    },
  ) as unknown as PlayEventLog;
}
const MEN = [
  ["a", "EDGE"],
  ["b", "INTERIOR"],
  ["p", "EDGE"],
] as const;
/** A book under the looks on a card declaring every man, his guess's dials given or not, on its own seed. */
function feelBook(seed: string, feel: GuessDials | undefined, records: BookRecord[], qb: PlayerState): SightBook {
  const base = buildScenario();
  const rush = MEN.map(([m, alignment]) => ({ rusher: id(m), move: "SPEED" as const, alignment }));
  const defense: DefensivePlayCall = { ...base.calls.defense, rush, shownRush: rush };
  return new SightBook({
    tunables: H0_JF1,
    registration: LOOKS_FILED,
    ...(feel === undefined ? {} : { feel }),
    qb,
    sightRng: createRng(seed, "book").fork("sight"),
    defense,
    log: bookLog(records),
  });
}
const DIALS: GuessDials = { missSize: FEEL_CURVE, guessTick: "TO_THE_TENTH" };

describe("ADR-089 step 7, 2.12: the book draws his miss at a man's first registration", () => {
  const qbAt = (pocketFeel: number): PlayerState => {
    const s = withQbRatings(buildScenario().state, { pocketFeel, awareness: 90 });
    return s.players[String(s.quarterback)]!;
  };

  it("a look that registers a man draws his :feel right after its pocket_sense CHECK, naming it; a look that misses draws none; his guess is read from the draw", () => {
    let registered = 0;
    let missed = 0;
    for (let i = 0; i < 40; i++) {
      const records: BookRecord[] = [];
      const book = feelBook(`feel-book-${i}`, DIALS, records, qbAt(45));
      book.snapLooks([threat("a", 2.0, "FREE", "EDGE"), threat("b", 3.0, "THROUGH", "INTERIOR")]);
      for (const m of ["a", "b"]) {
        const k = records.findIndex((r) => r.kind === "sense" && String(r.check.actors[1]) === m);
        expect(k, `${i} ${m}`).toBeGreaterThanOrEqual(0);
        const look = records[k]!.check as PocketSenseEmission;
        const next = records[k + 1];
        if (look.band === "MISSED") {
          missed += 1;
          expect(next?.kind === "feel" && String(next.check.actors[1]) === m).toBe(false);
          expect(book.missOf(id(m))).toBeUndefined();
          continue;
        }
        registered += 1;
        expect(next?.kind, `${i} ${m}`).toBe("feel");
        const feel = next!.check as PocketFeelEmission;
        expect(feel.rollRef).toBe(look.roll.rngLabel);
        expect(feel.roll.rngLabel).toBe(look.roll.rngLabel.replace(/:sense$/, ":feel"));
        expect(feel.actors).toEqual(look.actors);
        expect(feel.margin).toBe(missAt(FEEL_CURVE, 45, feel.roll.raw));
        expect(book.missOf(id(m))).toBe(feel.margin);
        expect(book.guess?.missOf(id(m))).toBe(feel.margin);
      }
      expect(records.filter((r) => r.kind === "feel")).toHaveLength(records.filter((r) => r.kind === "sense" && r.check.band !== "MISSED").length);
    }
    // MEASURED on these 40 books (`step7/build/logs/part-2.12/measure/run3/measure.log`): of 80 looks, 59
    // register and 21 miss.
    expect(registered).toBeGreaterThan(0);
    expect(missed).toBeGreaterThan(0);
  });

  it("a bull rusher registered at his push window's first report draws his :feel with no rollRef; registered again after he came round behind, he keeps his first miss", () => {
    const records: BookRecord[] = [];
    const book = feelBook("feel-book-push", DIALS, records, qbAt(55));
    book.registerPush(id("p"), 1.5);
    expect(records).toHaveLength(1);
    const feel = records[0]!.check as PocketFeelEmission;
    expect(records[0]!.kind).toBe("feel");
    expect("rollRef" in feel).toBe(false);
    expect(feel.roll.rngLabel).toBe("book/sight/t1.5/p:feel");
    expect(feel.margin).toBe(missAt(FEEL_CURVE, 55, feel.roll.raw));
    expect(book.missOf(id("p"))).toBe(feel.margin);
    // He comes round behind (his threat retired by the move, so no :return look), then is registered again.
    book.cameRoundBehind(2.0, [{ rusher: id("p"), threat: undefined }]);
    expect(book.sees(id("p"))).toBe(false);
    book.registerPush(id("p"), 2.5);
    expect(book.sees(id("p"))).toBe(true);
    expect(records.filter((r) => r.kind === "feel")).toHaveLength(1);
    expect(book.missOf(id("p"))).toBe(feel.margin);
  });

  it("a man registered again by a :return look after he came round behind keeps his first miss: no second :feel", () => {
    let again = 0;
    for (let i = 0; i < 60; i++) {
      const records: BookRecord[] = [];
      const book = feelBook(`feel-book-return-${i}`, DIALS, records, qbAt(65));
      book.snapLooks([threat("a", 2.5, "FREE", "EDGE")]);
      const first = book.missOf(id("a"));
      if (first === undefined) continue;
      book.cameRoundBehind(1.0, [{ rusher: id("a"), threat: threat("a", 2.5, "FREE", "EDGE") }]);
      const ret = records.find((r) => r.kind === "sense" && r.check.roll.rngLabel.endsWith(":return"));
      expect(ret, String(i)).toBeDefined();
      if (ret!.check.band !== "MISSED") {
        again += 1;
        expect(book.sees(id("a"))).toBe(true);
      }
      expect(records.filter((r) => r.kind === "feel"), String(i)).toHaveLength(1);
      expect(book.missOf(id("a"))).toBe(first);
    }
    // MEASURED on these 60 books (`step7/build/logs/part-2.12/measure/run3/measure.log`): 41 registered at
    // the snap, 22 of them registered again by the :return look.
    expect(again).toBeGreaterThan(0);
  });

  it("without the feel's dials the book draws no :feel and builds no rule; with them its rule reads c10 from the tunables", () => {
    const records: BookRecord[] = [];
    const book = feelBook("feel-book-none", undefined, records, qbAt(50));
    book.snapLooks([threat("a", 2.0, "FREE", "EDGE"), threat("b", 3.0, "THROUGH", "INTERIOR")]);
    book.registerPush(id("p"), 1.5);
    expect(records.some((r) => r.kind === "feel")).toBe(false);
    expect(book.guess).toBeUndefined();
    expect(book.missOf(id("p"))).toBeUndefined();
    const withDials = feelBook("feel-book-none", { missSize: FEEL_CURVE, guessTick: "AT_MOST_HALF" }, [], qbAt(50));
    expect(withDials.guess?.reading).toBe("AT_MOST_HALF");
    expect(withDials.guess?.halfTenths).toBe(5);
    expect(() => withDials.guess?.missOf(id("a"))).toThrow("no miss drawn for him");
  });
});

// --- 6. in play -----------------------------------------------------------------------------------------

const SEEDS = 20;
/** Each tree at the other tick reading. */
const JF1_HALF: Tunables = withStep7(J0_TUNABLES, { feel: FEEL_GUESS_HALF });
const H0_JF1_HALF: Tunables = withStep7(H0_J0, { feel: FEEL_GUESS_HALF });
type Fixture = readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }];
const S7W_FIXTURES: readonly Fixture[] = PASS_FIXTURES;
const H0_FIXTURES: readonly Fixture[] = [
  ...PASS_FIXTURES.map(([n, b]): Fixture => [
    `${n}, pictured`,
    () => {
      const { state, calls } = b();
      return { state, calls: withPicture(state, calls) };
    },
  ]),
  [
    "front +2, its own picture",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** The trees, each with its base (J0's block on the same tree) and its fixtures. */
const TREES = [
  { name: "shape S", jf1: JF1_TUNABLES, half: JF1_HALF, j0: J0_TUNABLES, fixtures: S7W_FIXTURES },
  { name: "H0", jf1: H0_JF1, half: H0_JF1_HALF, j0: H0_J0, fixtures: H0_FIXTURES },
] as const;

interface FeelPlay {
  readonly key: string;
  readonly state: MatchGameState;
  readonly calls: PlayCalls;
  readonly seed: string;
  readonly play: Step7Play;
}
function* plays(tunables: Tunables, fixtures: readonly Fixture[], tag: string, seeds = SEEDS): Generator<FeelPlay> {
  for (const [fixture, build] of fixtures) {
    for (let i = 0; i < seeds; i++) {
      const { state, calls } = build();
      const declared = withDeclaredAlignments(state, calls, tunables);
      const seed = `s7-feel-${fixture}-${i}`;
      yield { key: `${tag} ${fixture} ${i}`, state, calls: declared, seed, play: playS7(state, declared, seed, tunables) };
    }
  }
}
const feelsOf = (records: readonly Step7Record[]) => records.flatMap((r, k) => (r.kind === "pocketFeel" ? [{ k, payload: r.payload }] : []));
const withoutFeels = (records: readonly Step7Record[]): readonly Step7Record[] => records.filter((r) => r.kind !== "pocketFeel");
const same = (a: readonly MatchEventEnvelope[], b: readonly MatchEventEnvelope[]): boolean => JSON.stringify(a) === JSON.stringify(b);

describe("ADR-089 step 7, 2.12: his guess in play (arm JF1)", () => {
  it("one :feel a registered rusher a play, right after the look that registers him and naming it, or a bull rusher's at his push window with no rollRef; its margin his miss from his pocketFeel", () => {
    let feels = 0;
    let pushes = 0;
    let looked = 0;
    let again = 0;
    for (const tree of TREES) {
      for (const p of plays(tree.jf1, tree.fixtures, tree.name)) {
        const qb = p.state.players[String(p.state.quarterback)]!;
        const rating = getAttr(qb.attributes.values, ATTR.pocketFeel);
        const felt = new Set<string>();
        p.play.records.forEach((r, k) => {
          if (r.kind === "pocketSense" && r.payload.band !== "MISSED") {
            const who = String(r.payload.actors[1]);
            if (felt.has(who)) {
              // Registered again (after he came round behind): no second :feel.
              again += 1;
              const next = p.play.records[k + 1];
              expect(next?.kind === "pocketFeel" && String(next.payload.actors[1]) === who, p.key).toBe(false);
              return;
            }
            const next = p.play.records[k + 1];
            expect(next?.kind, `${p.key} ${who}`).toBe("pocketFeel");
            if (next?.kind !== "pocketFeel") return;
            expect(next.payload.rollRef).toBe(r.payload.roll.rngLabel);
            expect(next.payload.roll.rngLabel).toBe(r.payload.roll.rngLabel.replace(/:(sense|return)$/, ":feel"));
            expect(next.at).toEqual(r.at);
            felt.add(who);
            looked += 1;
          }
          if (r.kind === "pocketFeel") {
            const who = String(r.payload.actors[1]);
            feels += 1;
            expect(r.payload.checkKind).toBe(POCKET_FEEL_KIND);
            expect(r.payload.actors).toEqual([qb.bio.id, r.payload.actors[1]]);
            expect(r.payload.testsAttrs).toEqual([ATTR.pocketFeel]);
            expect(r.payload.roll.modifiers).toEqual([]);
            expect(r.payload.margin).toBe(missAt(FEEL_CURVE, rating, r.payload.roll.raw));
            expect(r.payload.band).toBe(feelBand(r.payload.margin));
            expect(r.payload.tier).toBe(tierFor(tree.jf1, r.payload.margin));
            expect("target" in r.payload).toBe(false);
            expect(r.payload.roll.rngLabel).toMatch(/\/sight\/t\d+\.\d\/[^/]+:feel$/);
            if (r.payload.rollRef === undefined) {
              // A bull rusher, registered at his push window with no look.
              pushes += 1;
              expect(felt.has(who), p.key).toBe(false);
              felt.add(who);
            }
          }
        });
        const perRusher = new Map<string, number>();
        for (const f of feelsOf(p.play.records)) perRusher.set(String(f.payload.actors[1]), (perRusher.get(String(f.payload.actors[1])) ?? 0) + 1);
        for (const [who, n] of perRusher) expect(n, `${p.key} ${who}`).toBe(1);
        // No step-7 record of the box feel (2.13) on JF1.
        expect(p.play.records.some((r) => r.kind === "boxFeel")).toBe(false);
      }
    }
    // MEASURED on these plays (`step7/build/logs/part-2.12/measure/run3/measure.log`): 156 `:feel` CHECKs,
    // 146 at a look and 10 at a bull rusher's push window, and 25 men registered again after a return.
    expect(feels).toBeGreaterThan(0);
    expect(looked).toBeGreaterThan(0);
    expect(pushes).toBeGreaterThan(0);
    expect(feels).toBe(looked + pushes);
    expect(again).toBeGreaterThan(0);
  });

  it("his pocketFeel is read by registry id: the first :feel of a play shows the same die at 30 and at 70, each rating's own miss, and the size of the miss falls with the rating", () => {
    let compared = 0;
    for (const [fixture, build] of S7W_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, JF1_TUNABLES);
        const seed = `s7-feel-${fixture}-${i}`;
        const [poor, good] = [30, 70].map((r) => feelsOf(playS7(withQbRatings(state, { pocketFeel: r }), declared, seed, JF1_TUNABLES).records)[0]?.payload);
        if (poor === undefined || good === undefined) continue;
        compared += 1;
        expect(poor.roll.rngLabel).toBe(good.roll.rngLabel);
        expect(poor.roll.raw).toBe(good.roll.raw);
        expect(poor.margin).toBe(missAt(FEEL_CURVE, 30, poor.roll.raw));
        expect(good.margin).toBe(missAt(FEEL_CURVE, 70, good.roll.raw));
        expect(Math.abs(good.margin)).toBeLessThanOrEqual(Math.abs(poor.margin));
      }
    }
    // MEASURED on these plays (`step7/build/logs/part-2.12/measure/run3/measure.log`): 51 with a first
    // `:feel` at both ratings.
    expect(compared).toBeGreaterThan(0);
  });

  it("at a miss of 0 on every man, JF1 plays J0 event for event under both readings, its records J0's with the :feel CHECKs beside them (checked to play exactly like the first half when the guess equals the truth)", () => {
    let compared = 0;
    let felt = 0;
    H.zero = true;
    try {
      for (const tree of TREES) {
        for (const [reading, tunables] of [["TO_THE_TENTH", tree.jf1], ["AT_MOST_HALF", tree.half]] as const) {
          for (const [fixture, build] of tree.fixtures) {
            for (let i = 0; i < SEEDS; i++) {
              const { state, calls } = build();
              const seed = `s7-feel-${fixture}-${i}`;
              const jf = playS7(state, withDeclaredAlignments(state, calls, tunables), seed, tunables);
              const j0 = playS7(state, withDeclaredAlignments(state, calls, tree.j0), seed, tree.j0);
              const key = `${tree.name} ${reading} ${fixture} ${i}`;
              expect(same(jf.events, j0.events), key).toBe(true);
              expect(JSON.stringify(withoutFeels(jf.records)), key).toBe(JSON.stringify(j0.records));
              for (const f of feelsOf(jf.records)) expect(f.payload.margin, key).toBe(0);
              felt += feelsOf(jf.records).length;
              compared += 1;
            }
          }
        }
      }
    } finally {
      H.zero = false;
    }
    expect(compared).toBe(2 * SEEDS * (S7W_FIXTURES.length + H0_FIXTURES.length));
    // MEASURED on these 1,080 plays (`step7/build/logs/part-2.12/measure/run3/measure.log`): 306 `:feel`
    // CHECKs, each at 0.
    expect(felt).toBeGreaterThan(0);
  });

  it("with the feel at the truth no die is drawn and the play is J0's, event for event and record for record", () => {
    for (const tree of TREES) {
      const truth = withStep7(tree.j0, { feel: FEEL_TRUTH });
      for (const [fixture, build] of tree.fixtures) {
        for (let i = 0; i < SEEDS; i++) {
          const { state, calls } = build();
          const seed = `s7-feel-${fixture}-${i}`;
          const a = playS7(state, withDeclaredAlignments(state, calls, truth), seed, truth);
          const b = playS7(state, withDeclaredAlignments(state, calls, tree.j0), seed, tree.j0);
          expect(same(a.events, b.events), `${tree.name} ${fixture} ${i}`).toBe(true);
          expect(JSON.stringify(a.records)).toBe(JSON.stringify(b.records));
          expect(a.records.some((r) => r.kind === "pocketFeel")).toBe(false);
        }
      }
    }
  });

  it("his guess moves play: some JF1 plays part from J0 under each reading, and up to the first :feel every one is J0's record for record", () => {
    const parted = { TO_THE_TENTH: 0, AT_MOST_HALF: 0 };
    for (const tree of TREES) {
      for (const [reading, tunables] of [["TO_THE_TENTH", tree.jf1], ["AT_MOST_HALF", tree.half]] as const) {
        for (const p of plays(tunables, tree.fixtures, `${tree.name} ${reading}`)) {
          const j0 = playS7(p.state, withDeclaredAlignments(p.state, p.calls, tree.j0), p.seed, tree.j0);
          if (!same(p.play.events, j0.events)) parted[reading] += 1;
          const first = feelsOf(p.play.records)[0];
          if (first === undefined) {
            expect(same(p.play.events, j0.events), p.key).toBe(true);
            continue;
          }
          expect(JSON.stringify(p.play.records.slice(0, first.k)), p.key).toBe(JSON.stringify(j0.records.slice(0, first.k)));
          // The stream up to the first :feel's position is J0's.
          const seq = p.play.records[first.k]!.at.seq;
          const before = (events: readonly MatchEventEnvelope[]): readonly MatchEventEnvelope[] => events.filter((e) => e.seq < seq);
          expect(before(p.play.events).length, p.key).toBeGreaterThan(0);
          expect(same(before(p.play.events), before(j0.events)), p.key).toBe(true);
        }
      }
    }
    // MEASURED on these plays (`step7/build/logs/part-2.12/measure/run3/measure.log`): under TO_THE_TENTH 8
    // of 260 on shape S and 27 of 280 on H0's tree, under AT_MOST_HALF 8 of 260 and 25 of 280.
    expect(parted.TO_THE_TENTH).toBeGreaterThan(0);
    expect(parted.AT_MOST_HALF).toBeGreaterThan(0);
  });

  it("the same seed gives the same stream and the same records (rule 4), with :feel CHECKs among them", () => {
    let felt = 0;
    for (const tree of TREES) {
      for (const [fixture, build] of tree.fixtures.slice(0, 6)) {
        for (let i = 0; i < 3; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, calls, tree.jf1);
          const seed = `s7-feel-${fixture}-${i}`;
          const a = playS7(state, declared, seed, tree.jf1);
          const b = playS7(state, declared, seed, tree.jf1);
          expect(same(a.events, b.events)).toBe(true);
          expect(JSON.stringify(a.records)).toBe(JSON.stringify(b.records));
          felt += feelsOf(a.records).length;
        }
      }
    }
    // MEASURED on these 36 pairs (`step7/build/logs/part-2.13/measure/run2/measure.log`): 5 `:feel` CHECKs.
    expect(felt).toBeGreaterThan(0);
  });

  it("refused before the first die: by P22 when it is withheld, by the gate with ONE_ROLL's P13r withheld in the build, and by name under ONE_ROLL (W12(a)), FIRST_LOOK and no registration, the recorder untouched", () => {
    const { state, calls } = buildScenario();
    const declared = withDeclaredAlignments(state, calls, JF1_TUNABLES);
    const withheld = (): unknown => simulatePassPlayWith(state, declared, "s7-feel-refused", JF1_TUNABLES, { petitions: { ...GRANTED_S7, P22: false } });
    expect(withheld).toThrow(PocketRulesError);
    expect(withheld).toThrow("his guess from pocketFeel (pocket.feel.guess POCKET_FEEL) is refused until petition P22 is lifted: each guess is a pocket_feel CHECK, a kind P22 adds");
    // Under the build's own petitions every one of its petitions is lifted (step 7's lift), so the gate refuses nothing and it plays;
    // ONE_ROLL's P13r and P21r are lifted too: under the build's own petitions the gate passes it, and the guess with the one roll is refused by name (W12(a)).
    // With P13r withheld the gate refuses ONE_ROLL by name first.
    expect(() => simulatePassPlay(state, declared, "s7-feel-refused", JF1_TUNABLES)).not.toThrow();
    const oneRollBuild = withStep7(J10_TUNABLES, { feel: FEEL_GUESS });
    expect(() => simulatePassPlay(state, withDeclaredAlignments(state, calls, oneRollBuild), "s7-feel-refused", oneRollBuild)).toThrow(Step7PartNotBuiltError);
    expect(() =>
      simulatePassPlayWith(state, withDeclaredAlignments(state, calls, oneRollBuild), "s7-feel-refused", oneRollBuild, { petitions: { ...GRANTED_S7, P13r: false } }),
    ).toThrow("until petition P13r is lifted");
    const playUnder = (tunables: Tunables) => (): unknown =>
      simulatePassPlayWith(state, withDeclaredAlignments(state, calls, tunables), "s7-feel-refused", tunables, { petitions: GRANTED_S7 });
    // ONE_ROLL: J10's block with his guess (W12(a): P22's rollRef names the look that registered him, and no
    // petition writes it for the one roll yet).
    const oneRoll = withStep7(J10_TUNABLES, { feel: FEEL_GUESS });
    expect(playUnder(oneRoll)).toThrow(Step7PartNotBuiltError);
    expect(playUnder(oneRoll)).toThrow(
      "his guess under the registration ONE_ROLL (pocket.feel.guess POCKET_FEEL with pocket.sight.registration ONE_ROLL; P22's pocket_feel CHECK names the look that registered a man, and no petition writes its rollRef for the one roll yet) is not built yet (step-7 plan §2.12)",
    );
    // FIRST_LOOK (J2's block), no registration (J3's, the sidestep alone) and no sight block: no look registers him.
    expect(playUnder(withStep7(J2W_TUNABLES, { feel: FEEL_GUESS }))).toThrow(
      "his guess without the looks (pocket.feel.guess POCKET_FEEL with pocket.sight.registration FIRST_LOOK; his miss is drawn at the look that registers a man, a pocket_sense CHECK) is not built yet (step-7 plan §2.12)",
    );
    expect(playUnder(withStep7(J3W_TUNABLES, { feel: FEEL_GUESS }))).toThrow(Step7PartNotBuiltError);
    expect(playUnder(withStep7(J3W_TUNABLES, { feel: FEEL_GUESS }))).toThrow(
      "his guess without the looks (pocket.feel.guess POCKET_FEEL with no pocket.sight.registration; his miss is drawn at the look that registers a man, a pocket_sense CHECK) is not built yet (step-7 plan §2.12)",
    );
    // With no sight block at all the tree is refused as a shape (`pocketRulesOf`), before the gate.
    expect(playUnder(withStep7(S7W_TUNABLES, { feel: FEEL_GUESS }))).toThrow(PocketRulesError);
    expect(playUnder(withStep7(S7W_TUNABLES, { feel: FEEL_GUESS }))).toThrow("the feel block (pocket.feel) without the sight block (pocket.sight)");
  });
});

// --- 7. must act reads his guess, at both sites (R19 tests-1) -------------------------------------------

/**
 * Seeds a fixture for section 7, on H0's tree (CHOSEN). On J0's block a hold into the arrival is rare: an alarm
 * due on a tick moves him whatever his guess (folded into must act's pick, or sounding as its own pick), so a
 * hold needs a tick with no alarm due, a man he has registered inside the half second, and a miss long enough
 * to put that man outside it. Section 6's 20 seeds a fixture find too few.
 */
const MUST_ACT_SEEDS = 400;
/** Must act's half second in whole tenths on H0's tree, read from the tree by the guess's own rule (c10). */
const H0_C10 = guessRuleOf(H0_JF1, "TO_THE_TENTH", () => 0).halfTenths;

/** Each event's tick: the last TICK's at or before it (0 before the first). */
function ticksOf(events: readonly MatchEventEnvelope[]): readonly number[] {
  let tick = 0;
  return events.map((e) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    return tick;
  });
}
/** He acts: a `pocket_movement` CHECK (must act's pick, an alarm's, a contact's choice) or a decision other than HOLD. */
const actsOn = (e: MatchEventEnvelope | undefined): boolean =>
  e !== undefined &&
  ((e.event.type === "QB_DECISION" && e.event.payload.choice !== "HOLD") || (e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_movement"));
/** Must act's pick on `tick`: the `pocket_movement` CHECK on `t<tick>:movement`. */
const movementPickOn = (e: MatchEventEnvelope | undefined, tick: number): boolean =>
  e !== undefined &&
  e.event.type === "CHECK" &&
  e.event.payload.checkKind === "pocket_movement" &&
  e.event.payload.roll.rngLabel.endsWith(`/t${tick.toFixed(1)}:movement`);
/** Whether he acts on `tick` in a stream. */
const actsOnTick = (events: readonly MatchEventEnvelope[], tick: number): boolean => {
  const ticks = ticksOf(events);
  return events.some((e, k) => ticks[k] === tick && actsOn(e));
};
/** The first index at which two streams differ, -1 when they are the same. */
function firstPart(a: readonly MatchEventEnvelope[], b: readonly MatchEventEnvelope[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) return i;
  return -1;
}

/** A tick on which he held into a registered man's arrival, and the man. */
interface HoldIntoArrival {
  readonly tick: number;
  readonly rusher: string;
}
/** A decision tick on which a man he has registered stands inside must act's half second, the man, and the decision's index. */
interface RegisteredInside extends HoldIntoArrival {
  readonly at: number;
}
/**
 * The ticks in the pocket with a decision (the tick's `QB_DECISION`) on which a man he has registered by then (the
 * `:feel` for that man drawn before that decision, and the last look at that man before it not a miss, since a man
 * who came round behind is unregistered until a look registers him again) has a true time left within must act's
 * half second, 0 < t10 <= c10 by that man's latest `RUSH_THREAT` before the decision. Read by the truth, must act
 * moves him on such a tick.
 */
function registeredInsideHalf(play: Step7Play, c10: number): readonly RegisteredInside[] {
  const events = play.events;
  const ticks = ticksOf(events);
  const feltAt = new Map<string, number>();
  for (const r of play.records) if (r.kind === "pocketFeel" && !feltAt.has(String(r.payload.actors[1]))) feltAt.set(String(r.payload.actors[1]), r.at.seq);
  const inside: RegisteredInside[] = [];
  for (const tick of events.flatMap((e) => (e.event.type === "TICK" ? [e.event.payload.tick] : []))) {
    const first = ticks.indexOf(tick);
    // Out of the pocket from his pursuit or scramble on.
    if (events.slice(0, first).some((e) => e.event.type === "QB_PURSUIT" || (e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE"))) break;
    const at = events.findIndex((e, k) => ticks[k] === tick && e.event.type === "QB_DECISION");
    if (at === -1) continue;
    const decisionSeq = events[at]!.seq;
    const latest = new Map<string, MatchEventEnvelope>();
    for (const e of events.slice(0, at)) if (e.event.type === "RUSH_THREAT") latest.set(String(e.event.payload.rusher), e);
    for (const [rusher, e] of latest) {
      if (e.event.type !== "RUSH_THREAT" || e.event.payload.state === "ARRIVED" || e.event.payload.state === "RESET") continue;
      const felt = feltAt.get(rusher);
      if (felt === undefined || felt > decisionSeq) continue;
      const lastLook = play.records.filter((r) => r.kind === "pocketSense" && String(r.payload.actors[1]) === rusher && r.at.seq <= decisionSeq).at(-1);
      if (lastLook?.kind === "pocketSense" && lastLook.payload.band === "MISSED") continue;
      const t10 = trueTenths(e.event.payload.etaTick, tick);
      if (t10 <= 0 || t10 > c10) continue;
      inside.push({ tick, rusher, at });
    }
  }
  return inside;
}
/**
 * The ticks in the pocket on which he holds into a registered man's arrival: a tick of `registeredInsideHalf` on
 * which he takes no action (its decision is HOLD) and on which that man arrives before the quarterback next acts.
 * Read by the truth, must act would have moved him on that tick.
 */
function holdsIntoArrival(play: Step7Play, c10: number): readonly HoldIntoArrival[] {
  const events = play.events;
  const ticks = ticksOf(events);
  const holds: HoldIntoArrival[] = [];
  for (const { tick, rusher, at } of registeredInsideHalf(play, c10)) {
    if (events.some((e, k) => ticks[k] === tick && actsOn(e))) continue;
    for (const x of events.slice(at + 1)) {
      if (actsOn(x)) break;
      if (x.event.type === "RUSH_THREAT" && String(x.event.payload.rusher) === rusher && x.event.payload.state === "ARRIVED") {
        holds.push({ tick, rusher });
        break;
      }
    }
  }
  return holds;
}

/**
 * Plan 2.12's test (plan.md:286, :293), counted once: fixture plays on H0's tree at pocketFeel 30 and 70, J0 and
 * JF1 on the same seed. `jf1` at each rating counts JF1's plays with a hold into the arrival on a tick on which J0,
 * on the same seed, acts (so J0 acted before that arrival). J0 itself is counted on the zero-miss play (R20 r19-1):
 * J0's own records carry no `:feel`, so a hold could never be found on them, while the zero-miss play is J0's
 * stream event for event (section 6) with J0's registrations as `:feel` records. J0 reads no pocketFeel (only
 * `sim/feel.ts` does), so J0 is one stream a seed at both ratings (`j0Unlike` counts the seeds where it is not) and
 * is counted once a seed (`j0Plays`): `j0` the zero-miss plays with a hold into the arrival, `j0Inside` those with
 * a decision tick on which a registered man stands inside the half second, where a hold could be found, and
 * `zeroUnlike` the zero-miss plays that are not J0's stream.
 */
let holdCountsMemo:
  | {
      readonly j0: number;
      readonly j0Inside: number;
      readonly j0Plays: number;
      readonly j0Unlike: number;
      readonly zeroUnlike: number;
      readonly jf1: Readonly<Record<30 | 70, number>>;
      readonly plays: number;
    }
  | undefined;
function holdCounts(): NonNullable<typeof holdCountsMemo> {
  if (holdCountsMemo !== undefined) return holdCountsMemo;
  let j0Holds = 0;
  let j0Inside = 0;
  let j0Plays = 0;
  let j0Unlike = 0;
  let zeroUnlike = 0;
  let plays = 0;
  const jf1 = { 30: 0, 70: 0 };
  for (const [fixture, build] of H0_FIXTURES) {
    for (let i = 0; i < MUST_ACT_SEEDS; i++) {
      const seed = `s7-feel-${fixture}-${i}`;
      const j0At: Partial<Record<30 | 70, { readonly state: MatchGameState; readonly calls: PlayCalls; readonly play: Step7Play }>> = {};
      for (const rating of [30, 70] as const) {
        const { state, calls } = build();
        const s = withQbRatings(state, { pocketFeel: rating });
        const j0 = playS7(s, withDeclaredAlignments(s, calls, H0_J0), seed, H0_J0);
        const jf = playS7(s, withDeclaredAlignments(s, calls, H0_JF1), seed, H0_JF1);
        plays += 1;
        j0At[rating] = { state: s, calls, play: j0 };
        if (holdsIntoArrival(jf, H0_C10).some((h) => actsOnTick(j0.events, h.tick))) jf1[rating] += 1;
      }
      const at30 = j0At[30]!;
      if (!same(at30.play.events, j0At[70]!.play.events)) j0Unlike += 1;
      H.zero = true;
      let zero: Step7Play;
      try {
        zero = playS7(at30.state, withDeclaredAlignments(at30.state, at30.calls, H0_JF1), seed, H0_JF1);
      } finally {
        H.zero = false;
      }
      j0Plays += 1;
      if (!same(zero.events, at30.play.events)) zeroUnlike += 1;
      if (holdsIntoArrival(zero, H0_C10).length > 0) j0Holds += 1;
      if (registeredInsideHalf(zero, H0_C10).length > 0) j0Inside += 1;
    }
  }
  holdCountsMemo = { j0: j0Holds, j0Inside, j0Plays, j0Unlike, zeroUnlike, jf1, plays };
  return holdCountsMemo;
}

/** Where a play under a fixed miss first parts from J0 on the same seed, when it parts at must act's pick. */
type PinSite = "TICK_HOLD" | "TICK_ACT" | "REBUILD_HOLD" | "REBUILD_ACT";
/**
 * The site at which `jf` first parts from `j0`: on a tick, at must act's pick (J0 picks and `jf` does not, a
 * HOLD; or the other way, an ACT), at the tick's own must act when no contact came before it on that tick, at
 * the rebuild after a contact (`sim/contactTick.ts`'s `rebuiltTick`, after an `arrival_contest` CHECK on that
 * tick) otherwise; `undefined` when the plays are the same or part anywhere else.
 */
function pinSite(j0: Step7Play, jf: Step7Play): PinSite | undefined {
  const parted = firstPart(j0.events, jf.events);
  if (parted === -1) return undefined;
  const ticks = ticksOf(j0.events);
  const tick = ticks[parted] ?? ticksOf(jf.events)[parted]!;
  const j0Picks = movementPickOn(j0.events[parted], tick);
  if (j0Picks === movementPickOn(jf.events[parted], tick)) return undefined;
  const afterContact = j0.events.slice(0, parted).some((e, k) => ticks[k] === tick && e.event.type === "CHECK" && e.event.payload.checkKind === "arrival_contest");
  return `${afterContact ? "REBUILD" : "TICK"}_${j0Picks ? "HOLD" : "ACT"}`;
}

/**
 * Every man's miss fixed through the seam, counted once on the fixtures' own quarterbacks: +85 holds him where
 * the truth acts (a man at a true 0.3 to 0.5 s, t10 3 to 5, he guesses at 0.6 to 0.9 s, g10 6 to 9, above c10 5),
 * -85 moves him where the truth holds (every man he guesses within it out to a true 3.6 s, t10 36, g10 5). Each
 * count is the plays whose first part from J0 is at that site.
 */
let pinCountsMemo: Readonly<Record<PinSite, number>> | undefined;
function pinCounts(): Readonly<Record<PinSite, number>> {
  if (pinCountsMemo !== undefined) return pinCountsMemo;
  const counts: Record<PinSite, number> = { TICK_HOLD: 0, TICK_ACT: 0, REBUILD_HOLD: 0, REBUILD_ACT: 0 };
  try {
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < MUST_ACT_SEEDS; i++) {
        const seed = `s7-feel-${fixture}-${i}`;
        const { state, calls } = build();
        const j0 = playS7(state, withDeclaredAlignments(state, calls, H0_J0), seed, H0_J0);
        for (const [fixed, sites] of [[85, ["TICK_HOLD", "REBUILD_HOLD"]], [-85, ["TICK_ACT", "REBUILD_ACT"]]] as const) {
          H.fixed = fixed;
          const jf = playS7(state, withDeclaredAlignments(state, calls, H0_JF1), seed, H0_JF1);
          H.fixed = undefined;
          const site = pinSite(j0, jf);
          if (site !== undefined && (sites as readonly PinSite[]).includes(site)) counts[site] += 1;
        }
      }
    }
  } finally {
    H.fixed = undefined;
  }
  pinCountsMemo = counts;
  return pinCountsMemo;
}

describe("ADR-089 step 7, 2.12: must act reads his guess, at the tick and at the rebuild after a contact (R19 tests-1)", () => {
  it("H0's tree: must act's half second is c10 5, read from the tree and whole, under PER_RUSHER, his guess read to the tenth", () => {
    expect(H0_C10).toBe(5);
    expect(H0_C10).toBe(10 * H0_JF1.arrival.collapsingWithinSeconds);
    expect(H0_JF1.pocket.forcing).toEqual({ rule: "PER_RUSHER" });
    expect(H0_JF1.pocket.feel?.guessTick).toBe("TO_THE_TENTH");
    expect(H0_JF1.pocket.feel?.missSize).toEqual(FEEL_CURVE);
  });

  it("holding into the arrival falls as pocketFeel rises under TO_THE_TENTH, where J0 has none: J0 counted on its zero-miss play, which is J0's stream with J0's registrations as :feel records, on some of which a registered man stands inside the half second at a decision (plan 2.12's test, on H0's tree)", { timeout: 600_000 }, () => {
    const counts = holdCounts();
    expect(counts.plays).toBe(2 * MUST_ACT_SEEDS * H0_FIXTURES.length);
    // One J0 stream a seed at both ratings, and its zero-miss play is that stream, event for event.
    expect(counts.j0Plays).toBe(MUST_ACT_SEEDS * H0_FIXTURES.length);
    expect(counts.j0Unlike).toBe(0);
    expect(counts.zeroUnlike).toBe(0);
    // MEASURED on these plays (`step7/build/logs/part-2.14/measure/run2/measure.log`): J0 0 of 5,600 (one
    // stream a seed), with a registered man inside the half second at a decision on 313 of them; JF1
    // 9 of 5,600 at pocketFeel 30 and 4 of 5,600 at 70.
    expect(counts.j0Inside).toBeGreaterThan(0);
    expect(counts.j0).toBe(0);
    expect(counts.jf1[70]).toBeGreaterThan(0);
    expect(counts.jf1[30]).toBeGreaterThan(counts.jf1[70]);
  });

  it("the tick's must act reads his guess: with every miss +85 some plays first part from J0 by holding where J0 picks, with -85 by picking where J0 holds, no contact before on that tick", { timeout: 600_000 }, () => {
    const counts = pinCounts();
    // MEASURED on these plays (`step7/build/logs/part-2.13/measure/run2/measure.log`): 135 holds and 891 picks,
    // each of 5,600; with the tick's must act read by the truth (mustActThreat on the registered minimum,
    // `step7/build/logs/part-2.13/mutants/`), none.
    expect(counts.TICK_HOLD).toBeGreaterThan(0);
    expect(counts.TICK_ACT).toBeGreaterThan(0);
  });

  it("the rebuild after a contact reads his guess: with every miss +85 or -85 some plays first part from J0 at must act's pick right after a contact on that tick", { timeout: 600_000 }, () => {
    const counts = pinCounts();
    // MEASURED on these plays (`step7/build/logs/part-2.13/measure/run2/measure.log`): 3 holds and 1 pick, each
    // of 5,600; with the rebuild handed no guess (`step7/build/logs/part-2.13/mutants/`), none.
    expect(counts.REBUILD_HOLD + counts.REBUILD_ACT).toBeGreaterThan(0);
  });
});
