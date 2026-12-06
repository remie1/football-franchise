/**
 * ADR-089 step 7, PART 2.16 (step-7 plan §2.16; R23): THE EQUALITY CHECK'S ENGINE HALF. At the truth every function
 * of the second half gives the first half's value, so the feel block with his guess and his feel for the box at the
 * truth plays the first half. Arm JFE (the guess and the box feel at the truth, no hemmed-in pick, no call) plays J0's
 * streams byte for byte apart from PLAY_START.rules; arm JFT (the same with the hemmed-in pick and the call) plays J0
 * up to the first hemmed-in tick, with no grounding on any play, since at the truth he feels INSIDE, where the pick
 * offers no THROWAWAY. JFE and JFT themselves are calibration's arms, which the harness reads at the next stage; this
 * file holds the engine's half on unit inputs and on fixture plays and games. Plan §2.16: "Each is structural: a
 * failure is a build fault."
 *
 * 1. The census: every export of the second half's three modules (`sim/feel.ts`, `sim/hemmed.ts`,
 *    `sim/grounding.ts`) is a row of `ROWS`, which names the section that holds it at the truth, and an export with
 *    no row fails the census. The first half's functions the second half gave an input are held where that input
 *    is read: his guess in `mustActSetter`, `d36Order`, `sidestepOpen`, `breakSide`, `rebuiltTick` and `SightBook`
 *    (section 2; `sightReadsOf` hands its guess to `mustActSetter` alone), the call's enforcement in
 *    `applyPlayOutcome` (section 3); part 2.14's inputs, FORCE's raise in `resolveScramble`, `breakSide`'s forced flag
 *    and `resolveScramble`'s urgency 0 at a hemmed-in escape, the spent case's count (`hemmedEscapes` and LANE's wait)
 *    and `decayedOpenness`'s `drillBump` (`sim/passPlay.ts`), each set only at or after the pick's CHECK, so section
 *    4's events before the pick hold them (R23 equality-5); and the game loop's officials' context and its reading of
 *    a play, with the officials' two functions the call reaches (`judgeCommittedFoul`, `officiatingGameOf`), under
 *    CALL (sections 4 and 5).
 * 2. His guess at the truth: no dials, no rule and no draw (a book built without the dials has no rule); a zero miss
 *    is the truth in whole tenths for every true time from -20 s to 40 s, under both tick readings; on the tick grid
 *    his zero-miss guess of a man is the true time `sim/sight.ts` and `resolve/rushThreat.ts` read, against must act's
 *    half second and the SIDESTEP window; and on seeded sets of men, every miss 0, each reader of his guess gives the
 *    truth reader's value, on J0's tree (must act's half second 1.0 s, c10 10, read from the tree) and H0's (0.5 s,
 *    c10 5): the man who sets must act, must act's threat part at the tick and at the rebuild after a shed, the
 *    SIDESTEP window, D36's order and D15's SET_OFF and NEAREST.
 * 3. His feel for the box at the truth: INSIDE, with no CHECK and no touch of the movement fork, at the sampled
 *    ratings and ticks (the truth reads neither, `sim/feel.ts`'s `boxFeelAt`), under JFE's block and JFT's; the INSIDE
 *    list, and its ranking at the sampled ratings (the ranking orders only the INSIDE list, `sim/hemmed.ts`), offer no
 *    THROWAWAY, the one option the call is read at; with no FOUL the game loop's reading of a play is nothing; and the
 *    officials' context on the state leaves `applyPlayOutcome`'s new state as it is without it (the path with no
 *    enforcement keeps its own values, `playOutcome.test.ts`'s first nine tests).
 * 4. In play (the seam, step 7's petitions granted; the pass fixtures on J0's tree, and with their picture on H0's):
 *    JFE's stream, step-7 records and new state are J0's, PLAY_START.rules aside, with no call into the three modules
 *    or the officials' two functions; JFT's are J0's up to the hemmed-in pick and whole on a play with none, with no
 *    `:feel` or `:box` CHECK, the pick naming none and ranked from INSIDE with no THROWAWAY, with no FOUL, no
 *    officials' CHECK, no PENALTY_OPTION and no PENALTY, and no call into the grounding module or the officials' two
 *    functions.
 * 5. In a game (the play seam, as `pocketGrounding.test.ts` plays one; J0's tree, no picture needed): JFE's game is
 *    J0's event for event; JFT's is J0's up to its first hemmed-in pick, with no `:feel` or `:box` CHECK, the game
 *    loop's reading of every play nothing, no FOUL, and no officials' context built.
 *
 * Wrappers (`vi.mock`) record each call into the three modules (their error class aside) and into the officials' two
 * functions, with what it returned, while `S.on` is set (the plays and games of sections 4 and 5); with it unset they
 * pass through. A miss other than 0, his feel for the box drawn, the pick off the truth and the call itself are their
 * parts' own files (`pocketFeel.test.ts`, `pocketBoxFeel.test.ts`, `pocketHemmed.test.ts`, `pocketGrounding.test.ts`),
 * and legacy and steps 1 to 6 calling none of the second half is P-18's (`pocketLegacyIsolation.test.ts`). Ratings are
 * named by registry id (pocketFeel, awareness, decisionMaking, discipline). The seeds, sets, ticks and ratings are
 * test values; each count this file asserts as more than none is printed by the test that asserts it, so the run's
 * log is its counting record.
 */
import { describe, expect, it, vi } from "vitest";

const S = vi.hoisted(() => {
  const state = {
    /** Record calls (sections 4 and 5); unset, the wrappers only pass through. */
    on: false,
    calls: [] as { readonly key: string; readonly value: unknown }[],
    /** Games route every pass through the seam with `under` (section 5). */
    seam: false,
    under: undefined as import("../src/sim/passPlay.js").PassPlayUnder | undefined,
  };
  /** `real` with each function export (`only`'s, when given) wrapped to record its calls as `<file>.<name>`; a class (an export whose name begins with a capital) is left as it is. */
  function recorded<M extends object>(file: string, real: M, only?: readonly string[]): M {
    const out: Record<string, unknown> = { ...(real as Record<string, unknown>) };
    for (const [name, value] of Object.entries(real as Record<string, unknown>)) {
      if (typeof value !== "function" || /^[A-Z]/.test(name)) continue;
      if (only !== undefined && !only.includes(name)) continue;
      const f = value as (...args: unknown[]) => unknown;
      out[name] = (...args: unknown[]) => {
        const result = f(...args);
        if (state.on) state.calls.push({ key: `${file}.${name}`, value: result });
        return result;
      };
    }
    return out as M;
  }
  return Object.assign(state, { recorded });
});

vi.mock("../src/sim/feel.js", async (importOriginal) => S.recorded("feel", await importOriginal<typeof import("../src/sim/feel.js")>()));
vi.mock("../src/sim/hemmed.js", async (importOriginal) => S.recorded("hemmed", await importOriginal<typeof import("../src/sim/hemmed.js")>()));
vi.mock("../src/sim/grounding.js", async (importOriginal) => S.recorded("grounding", await importOriginal<typeof import("../src/sim/grounding.js")>()));
vi.mock("../src/officials/officials.js", async (importOriginal) =>
  S.recorded("officials", await importOriginal<typeof import("../src/officials/officials.js")>(), ["judgeCommittedFoul", "officiatingGameOf"]),
);
vi.mock("../src/sim/play.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/play.js")>();
  const { simulatePassPlayWith } = await import("../src/sim/passPlay.js");
  return {
    ...real,
    simulatePlay: (...a: Parameters<typeof real.simulatePlay>) => {
      const [state, called, seed, tunables] = a;
      if (!S.seam || called.offense.kind === "RUN") return real.simulatePlay(...a);
      return simulatePassPlayWith(state, called as import("../src/types.js").PlayCalls, seed, tunables!, S.under!);
    },
  };
});

import { createRng, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId, PlayerState, Rng } from "@ff/contracts";
import type { ThreatApproach } from "../src/events.js";
import { simulateGame } from "../src/index.js";
import { mustActThreat } from "../src/resolve/pocket.js";
import { minTimeToArrival, nearestThreat, timeToArrival } from "../src/resolve/rushThreat.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { rebuiltTick } from "../src/sim/contactTick.js";
import * as feelModule from "../src/sim/feel.js";
import {
  boxDialsOf,
  boxFeelAt,
  guessDialsOf,
  guessKey,
  guessOrderKey,
  guessProduct,
  guessRuleOf,
  guessTenths,
  guessWithin,
  guessesWithin,
  mustActByGuess,
  mustActSetterByGuess,
  nearestByGuess,
  trueTenths,
} from "../src/sim/feel.js";
import type { GuessRule } from "../src/sim/feel.js";
import * as groundingModule from "../src/sim/grounding.js";
import { groundingAfterPlay } from "../src/sim/grounding.js";
import * as hemmedModule from "../src/sim/hemmed.js";
import { HEMMED_OPTIONS, hemmedRanking } from "../src/sim/hemmed.js";
import type { HemmedAppeal } from "../src/sim/hemmed.js";
import { applyPlayOutcome } from "../src/sim/outcome.js";
import { breakSide } from "../src/sim/outs.js";
import type { BreakSideFacts } from "../src/sim/outs.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { SightBook, d36Order, mustActSetter, remainingTenths, sidestepOpen } from "../src/sim/sight.js";
import type { AlarmDue, SightView } from "../src/sim/sight.js";
import type { FeelTunables, GuessTick, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls, RunSide, RushAlignment } from "../src/types.js";
import { buildScenario } from "./fixtures.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  FEEL_FILED,
  FEEL_TRUTH,
  GRANTED_S7,
  HEMMED_FILED,
  J0_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  recorder7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

// --- the trees, the blocks and the helpers ---------------------------------------------------------------------

const id = (s: string): PlayerId => playerId(s);
/** H0's tree with J0's blocks (the sight block, the blocked catcher unseen when unregistered): must act's half second 0.5 s. */
const H0_J0: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
/** JFE's block: his guess and his feel for the box at the truth, no hemmed-in pick, no call. */
const JFE_BLOCK: FeelTunables = FEEL_TRUTH;
/** JFT's block: his guess and his feel for the box at the truth, the hemmed-in pick and the call (CALL). */
const JFT_BLOCK: FeelTunables = { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" };
const READINGS: readonly GuessTick[] = ["TO_THE_TENTH", "AT_MOST_HALF"];
/** The two trees the readers are held on, with must act's half second in whole tenths as each tree gives it. */
const TREES: readonly { readonly name: string; readonly tunables: Tunables; readonly halfTenths: number }[] = [
  { name: "J0's tree", tunables: J0_TUNABLES, halfTenths: 10 },
  { name: "H0's tree", tunables: H0_J0, halfTenths: 5 },
];
/** A zero-miss guess rule: his guess of every man is the truth. */
const zeroRule = (tunables: Tunables, reading: GuessTick): GuessRule => guessRuleOf(tunables, reading, () => 0);
/** A tick or an etaTick on the tenth grid, as the engine holds them (`toFixed(1)`). */
const tenth = (tenths: number): number => Number((tenths / 10).toFixed(1));
function threat(rusher: string, etaTick: number, approach: ThreatApproach, alignment: RushAlignment): RushThreat {
  return { rusher: id(rusher), alignment, wonAtTick: 0, etaTick, rollRef: `ref-${rusher}`, origin: "WON_REP", approach };
}
/** Every man registered EARLY: the window's other tests pass, so the SIDESTEP reads only the time left. */
const ALL_EARLY: SightView = { sees: () => true, gradeOf: () => "EARLY" };
/** A movement fork that refuses every touch: his feel for the box drawn at the truth would read it. */
const UNTOUCHED = new Proxy(
  {},
  {
    get: (_t, key) => {
      throw new Error(`the movement fork was read (${String(key)})`);
    },
  },
) as unknown as Rng;

type Env = MatchEventEnvelope;
const typeOf = (e: Env): string => e.event.type;
const payloadOf = (e: Env): Record<string, unknown> => e.event.payload as unknown as Record<string, unknown>;
const labelOf = (e: Env): string => (payloadOf(e)["roll"] as { readonly rngLabel?: string } | undefined)?.rngLabel ?? "";
/** A stream with PLAY_START.rules taken out (the plan's "apart from PLAY_START.rules"), as text. */
const bare = (events: readonly Env[]): string =>
  JSON.stringify(events.map((e) => (typeOf(e) === "PLAY_START" ? { ...e, event: { ...e.event, payload: { ...payloadOf(e), rules: undefined } } } : e)));
/** The hemmed-in pick's CHECK, the first on `movement/t<tick>:hemmed`; -1 for none. */
const pickAt = (events: readonly Env[]): number => events.findIndex((e) => typeOf(e) === "CHECK" && labelOf(e).endsWith(":hemmed"));
/** Any event of the call: a FOUL, the officials' CHECK, a PENALTY_OPTION or a PENALTY. */
const isCall = (e: Env): boolean =>
  typeOf(e) === "FOUL" ||
  typeOf(e) === "PENALTY" ||
  (typeOf(e) === "CHECK" && labelOf(e).endsWith(":hemmed/officials")) ||
  (typeOf(e) === "COACH_DECISION" && payloadOf(e)["kind"] === "PENALTY_OPTION");
const isBox = (e: Env): boolean => typeOf(e) === "CHECK" && labelOf(e).endsWith(":box");
/** His guess's die, `sight/t<tick>/<rusherId>:feel`. */
const isFeel = (e: Env): boolean => typeOf(e) === "CHECK" && labelOf(e).endsWith(":feel");
/** The calls the wrappers recorded while `run` ran. */
function recording<T>(run: () => T): { readonly result: T; readonly calls: readonly { readonly key: string; readonly value: unknown }[] } {
  S.calls.length = 0;
  S.on = true;
  try {
    const result = run();
    return { result, calls: [...S.calls] };
  } finally {
    S.on = false;
    S.calls.length = 0;
  }
}

// --- 1. the census ---------------------------------------------------------------------------------------------

/**
 * Every export of the second half's three modules, and the section that holds it at the truth. A new export fails
 * the census until it has a row here and a test that holds it.
 */
const ROWS: Readonly<Record<"feel" | "hemmed" | "grounding", Readonly<Record<string, string>>>> = {
  feel: {
    FEEL_FACES: "2: the draw's die, which nothing rolls without the dials",
    FEEL_Z: "2: the draw's literals, read only by the draw",
    missSizeAt: "2: the draw, none at the truth",
    roundHalfAway: "2: the draw, none at the truth",
    missAt: "2: the draw, none at the truth",
    feelBand: "2: the draw, none at the truth",
    feelRng: "2: the draw's fork, none at the truth",
    drawFeel: "2: the draw, none at the truth (the book has no dials); section 4 records no call",
    trueTenths: "2: the true time in tenths, sim/sight.ts's",
    floorDiv100: "2: a zero miss is the truth in whole tenths",
    guessProduct: "2: a zero miss is the truth in whole tenths",
    guessTenths: "2: a zero miss is the truth in whole tenths",
    guessKey: "2: a zero miss orders as the truth",
    guessWithin: "2: a zero miss is within a bound exactly as the truth",
    wholeTenths: "2: read only with a guess rule; the bounds it reads are the truth's, whole",
    guessDialsOf: "2: refused at the truth",
    guessRuleOf: "2: built only with the dials; a zero-miss rule's readers are the truth's",
    guessesWithin: "2: every miss 0, the truth reader's value",
    guessOrderKey: "2: every miss 0, the truth reader's order",
    nearestByGuess: "2: every miss 0, nearestThreat's man",
    mustActByGuess: "2: every miss 0, mustActThreat's answer",
    mustActSetterByGuess: "2: every miss 0, mustActSetter's man",
    boxRatingAttr: "3: his feel for the box drawn, none at the truth",
    boxLineTwentieths: "3: his feel for the box drawn, none at the truth",
    boxBand: "3: his feel for the box drawn, none at the truth",
    boxRng: "3: the box's fork, untouched at the truth",
    boxDialsOf: "3: refused at the truth",
    drawBoxFeel: "3: his feel for the box drawn, none at the truth",
    boxFeelAt: "3: INSIDE with no CHECK and no touch of the movement fork; 4: once a pick",
  },
  hemmed: {
    HEMMED_URGENCY: "4: the pick's urgency, at the first hemmed-in tick, where JFT may part from J0",
    HEMMED_OPTIONS: "3: the INSIDE list offers no THROWAWAY",
    hemmedRanking: "3: from INSIDE no THROWAWAY at any rating; 4: once a pick",
    hemmedRng: "4: the pick's fork, once a pick",
    laneRunOpen: "4: read only after a pick that took LANE, past the first hemmed-in tick",
  },
  grounding: {
    GroundingError: "3 and 5: thrown only by a call or by the reading of one, and no play at the truth has a FOUL",
    defaultGroundingOfficials: "3 and 4: reached only from a THROWAWAY at the pick, which the truth never offers",
    groundingSpot: "3 and 4: reached only from a THROWAWAY at the pick, which the truth never offers",
    groundingClock: "3 and 4: reached only from a call or a flagged FOUL, neither at the truth",
    groundingOption: "3 and 4: reached only from a call or a flagged FOUL, neither at the truth",
    callGrounding: "3 and 4: reached only from a THROWAWAY at the pick, which the truth never offers",
    groundingAfterPlay: "3 and 5: nothing for a play with no FOUL",
  },
};

describe("ADR-089 step 7, 2.16: the census of the second half", () => {
  it("every export of sim/feel.ts, sim/hemmed.ts and sim/grounding.ts is a row, and every row an export", () => {
    expect(Object.keys(feelModule).sort()).toEqual(Object.keys(ROWS.feel).sort());
    expect(Object.keys(hemmedModule).sort()).toEqual(Object.keys(ROWS.hemmed).sort());
    expect(Object.keys(groundingModule).sort()).toEqual(Object.keys(ROWS.grounding).sort());
  });
});

// --- 2. his guess at the truth ---------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.16: his guess at the truth gives the first half's values", () => {
  it("no dials, no rule, no draw: the feel block at the truth has no guess dials and no box dials, and a book built without the dials has no rule", () => {
    expect(() => guessDialsOf(JFE_BLOCK)).toThrow("his guess's dials read from a feel block without his guess from pocketFeel");
    expect(() => guessDialsOf(JFT_BLOCK)).toThrow("his guess's dials read from a feel block without his guess from pocketFeel");
    expect(() => boxDialsOf(JFE_BLOCK)).toThrow("his feel for the box's dials read from a feel block without his feel for the box");
    expect(() => boxDialsOf(JFT_BLOCK)).toThrow("his feel for the box's dials read from a feel block without his feel for the box");
    const scenario = buildScenario();
    const qb = scenario.state.players[String(scenario.state.quarterback)]!;
    const writesNothing = new Proxy(
      {},
      {
        get: (_t, key) => () => {
          throw new Error(`the book wrote ${String(key)}`);
        },
      },
    ) as never;
    for (const { tunables } of TREES) {
      const book = new SightBook({ tunables, registration: LOOKS_FILED, qb, sightRng: createRng("s7-equality-book", "book").fork("sight"), defense: scenario.calls.defense, log: writesNothing });
      expect(book.guess).toBeUndefined();
    }
  });

  it("a zero miss is the truth in whole tenths: g10 is t10 and the product 100 x t10 for every t10 from -200 to 400, and within every bound 0 to 20 exactly when t10 is, under both readings", () => {
    const wrong: string[] = [];
    for (let t10 = -200; t10 <= 400; t10++) {
      if (guessTenths(t10, 0) !== t10) wrong.push(`g10 ${t10}`);
      if (guessProduct(t10, 0) !== 100 * t10) wrong.push(`product ${t10}`);
      for (const reading of READINGS) {
        if (guessKey(reading, t10, 0) !== (reading === "TO_THE_TENTH" ? t10 : 100 * t10)) wrong.push(`key ${reading} ${t10}`);
        for (let bound = 0; bound <= 20; bound++) if (guessWithin(reading, t10, 0, bound) !== t10 <= bound) wrong.push(`within ${reading} ${t10} ${bound}`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it("on the tick grid his zero-miss guess of a man is the true time: within must act's half second exactly when timeToArrival is, within the SIDESTEP window exactly when remainingTenths is, ordered by remainingTenths, on both trees under both readings", () => {
    const window10 = Math.round(SIDESTEP_FILED.windowSeconds * 10);
    expect(window10).toBe(10);
    const wrong: string[] = [];
    for (const { name, tunables, halfTenths } of TREES) {
      for (const reading of READINGS) {
        const rule = zeroRule(tunables, reading);
        expect(rule.halfTenths, name).toBe(halfTenths);
        expect(rule.halfTenths, name).toBe(Math.round(tunables.arrival.collapsingWithinSeconds * 10));
        for (let k = 0; k <= 80; k++) {
          const tick = tenth(k);
          for (let j = 0; j <= 140; j++) {
            const man = threat("m", tenth(j), "FREE", "EDGE");
            const r10 = remainingTenths(man.etaTick, tick);
            if (r10 !== j - k || trueTenths(man.etaTick, tick) !== r10) wrong.push(`${name} tenths ${k} ${j}`);
            if (guessesWithin(rule, man, tick, rule.halfTenths) !== timeToArrival(man, tick) <= tunables.arrival.collapsingWithinSeconds) wrong.push(`${name} ${reading} half ${k} ${j}`);
            if (guessesWithin(rule, man, tick, window10) !== r10 <= window10) wrong.push(`${name} ${reading} window ${k} ${j}`);
            if (guessOrderKey(rule, man, tick) !== (reading === "TO_THE_TENTH" ? r10 : 100 * r10)) wrong.push(`${name} ${reading} key ${k} ${j}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it("every miss 0, each reader of his guess gives the truth reader's value on seeded sets of men: who sets must act, must act's threat part at the tick and at the rebuild after a shed, the SIDESTEP window, D36's order and D15's side", () => {
    const POOL = ["de1", "de2", "dt1", "dt2", "lb1", "lb2", "cb1"] as const;
    const APPROACHES: readonly ThreatApproach[] = ["FREE", "ARC", "THROUGH", "PUSH"];
    const ALIGNMENTS: readonly RushAlignment[] = ["EDGE", "INTERIOR"];
    const SIDES: readonly (RunSide | undefined)[] = ["LEFT", "RIGHT", undefined];
    const SETS = 1500;
    const counts = { sets: 0, tiedNearest: 0, setter: 0, noSetter: 0, mustAct: 0, noMustAct: 0, mustActByRegistered: 0, rebuiltForced: 0, rebuiltNot: 0, rebuiltByRegistered: 0, sidestepOpen: 0, sidestepShut: 0, d36Ties: 0 };
    const rules: Record<string, number> = {};
    for (const { name, tunables } of TREES) {
      const priority = tunables.arrival.simultaneousArrivalPriority;
      for (const reading of READINGS) {
        const rule = zeroRule(tunables, reading);
        const rng = createRng(`s7-equality-sets-${name}-${reading}`, "sets");
        for (let s = 0; s < SETS; s++) {
          counts.sets += 1;
          const tick = tenth(rng.int(0, 60));
          const pool = [...POOL];
          const men: RushThreat[] = [];
          const size = rng.int(1, 5);
          for (let m = 0; m < size + 2; m++) {
            const rusher = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
            men.push(threat(rusher, tenth(Math.round(tick * 10) + rng.int(-5, 25)), rng.pick(APPROACHES), rng.pick(ALIGNMENTS)));
          }
          // The first `size` men he has registered; the other two he has not.
          const registered = men.slice(0, size);
          const sees = (r: PlayerId): boolean => registered.some((t) => t.rusher === r);
          const minAll = minTimeToArrival(men, tick);
          const where = `${name} ${reading} set ${s}`;

          const nearest = nearestThreat(registered, priority);
          expect(nearestByGuess(rule, registered, tick, priority), where).toBe(nearest);
          if (registered.filter((t) => t.etaTick === nearest?.etaTick).length > 1) counts.tiedNearest += 1;

          const setter = mustActSetter(tunables, registered, tick);
          expect(mustActSetter(tunables, registered, tick, rule), where).toBe(setter);
          expect(mustActSetterByGuess(rule, registered, tick, priority), where).toBe(setter);
          counts[setter === undefined ? "noSetter" : "setter"] += 1;

          const mustAct = mustActThreat(tunables, minTimeToArrival(registered, tick), minAll);
          expect(mustActByGuess(rule, registered, minAll, tick), where).toBe(mustAct);
          counts[mustAct ? "mustAct" : "noMustAct"] += 1;
          // A set a registered man's guess alone decides (R23 equality-2): nobody has arrived (the arrival part false,
          // minAll above 0) and a registered man is within must act's window, read from the tree.
          const byRegistered = minAll !== undefined && minAll > 0 && (minTimeToArrival(registered, tick) ?? Infinity) <= tunables.arrival.collapsingWithinSeconds;
          if (byRegistered && mustAct) counts.mustActByRegistered += 1;

          const status = { highest: 0, previousBands: [] };
          const truth = rebuiltTick({ tunables, live: men, tick, status, forcing: "PER_RUSHER", sees });
          expect(rebuiltTick({ tunables, live: men, tick, status, forcing: "PER_RUSHER", sees, guess: rule }), where).toEqual(truth);
          counts[truth.forced ? "rebuiltForced" : "rebuiltNot"] += 1;
          if (byRegistered && truth.forced) counts.rebuiltByRegistered += 1;

          for (const man of registered) {
            const args = { sidestep: SIDESTEP_FILED, sight: ALL_EARLY, threat: man, tick, used: false, contested: false } as const;
            const open = sidestepOpen(args);
            expect(sidestepOpen({ ...args, guess: rule }), `${where} ${String(man.rusher)}`).toBe(open);
            counts[open ? "sidestepOpen" : "sidestepShut"] += 1;
          }

          const due: AlarmDue[] = registered.map((t) => ({ rusher: t.rusher, threat: t, approach: t.approach ?? "PUSH", alignment: t.alignment }));
          // A bull rusher with no threat on the list yet sorts after every man with one, as before.
          due.push({ rusher: id("zz"), threat: undefined, approach: "PUSH", alignment: rng.pick(ALIGNMENTS) });
          const byTruth = [...due].sort(d36Order(priority)).map((d) => String(d.rusher));
          expect([...due].sort(d36Order(priority, { rule, tick })).map((d) => String(d.rusher)), where).toEqual(byTruth);
          if (new Set(registered.map((t) => t.etaTick)).size < registered.length) counts.d36Ties += 1;

          const sides = new Map<string, RunSide | undefined>(men.map((t) => [String(t.rusher), rng.pick(SIDES)]));
          for (const forced of [true, false]) {
            const facts: BreakSideFacts = { tick, forced, threats: registered, sides, pickFace: rng.int(1, 100) };
            const side = breakSide(tunables, facts);
            expect(breakSide(tunables, { ...facts, guess: rule }), `${where} forced ${forced}`).toEqual(side);
            rules[side.rule] = (rules[side.rule] ?? 0) + 1;
          }
        }
      }
    }
    console.log(`2.16 zero-miss readers: ${JSON.stringify(counts)}, D15 rules ${JSON.stringify(rules)}`);
    // Each reader's answer both ways, and must act and the rebuild on sets a registered man's guess alone decides
    // (mustActByRegistered, rebuiltByRegistered), so a reader that ignored its men would fail.
    for (const [k, n] of Object.entries(counts)) expect(n, k).toBeGreaterThan(0);
    for (const r of ["SET_OFF", "NEAREST", "FEWER", "PARITY"]) expect(rules[r] ?? 0, r).toBeGreaterThan(0);
  });
});

// --- 3. his feel for the box, the pick's list and the call, at the truth -----------------------------------------

describe("ADR-089 step 7, 2.16: his feel for the box at the truth, the pick's list and the call", () => {
  const qbWith = (rating: number, extra: Partial<Readonly<Record<"decisionMaking" | "discipline", number>>> = {}): PlayerState => {
    const s = withQbRatings(buildScenario().state, { pocketFeel: rating, awareness: rating, ...extra });
    return s.players[String(s.quarterback)]!;
  };
  const RATINGS = [0, 15, 30, 41, 50, 63, 70, 85, 99] as const;

  it("his feel for the box at the truth is INSIDE, with no CHECK and no touch of the movement fork, at the sampled ratings and ticks (the truth reads neither, sim/feel.ts's boxFeelAt), under JFE's block and JFT's; drawn, it reads the fork", () => {
    let reads = 0;
    for (const block of [JFE_BLOCK, JFT_BLOCK]) {
      for (const { tunables } of TREES) {
        for (const rating of RATINGS) {
          const qb = qbWith(rating);
          for (let t = 1; t <= 12; t++) {
            const read = boxFeelAt(block, { tunables, qb, tick: tenth(5 * t), movementRng: UNTOUCHED });
            expect(read).toEqual({ band: "INSIDE" });
            expect(Object.keys(read)).toEqual(["band"]);
            reads += 1;
          }
        }
      }
    }
    expect(reads).toBe(2 * TREES.length * RATINGS.length * 12);
    expect(() => boxFeelAt(FEEL_FILED, { tunables: J0_TUNABLES, qb: qbWith(50), tick: 2.5, movementRng: UNTOUCHED })).toThrow("the movement fork was read");
  });

  it("the INSIDE list offers no THROWAWAY, and neither does its ranking at the sampled ratings (the ranking orders only the INSIDE list, sim/hemmed.ts), so the pick at the truth never reaches the call; the OUTSIDE list would", () => {
    expect(HEMMED_OPTIONS.INSIDE).toEqual(["DRILL", "LANE", "FORCE"]);
    expect(HEMMED_OPTIONS.OUTSIDE).toContain("THROWAWAY");
    const GRID = [0, 25, 50, 61, 70, 79, 99] as const;
    let ranked = 0;
    for (const { tunables } of TREES) {
      for (const pocketFeel of GRID) {
        for (const decisionMaking of GRID) {
          for (const discipline of GRID) {
            const qb = qbWith(pocketFeel, { decisionMaking, discipline });
            const inside: readonly HemmedAppeal[] = hemmedRanking(tunables, qb, HEMMED_FILED, "INSIDE");
            expect(inside.map((a) => a.response).sort()).toEqual(["DRILL", "FORCE", "LANE"]);
            expect(hemmedRanking(tunables, qb, HEMMED_FILED, "OUTSIDE").map((a) => a.response)).toContain("THROWAWAY");
            ranked += 1;
          }
        }
      }
    }
    expect(ranked).toBe(TREES.length * GRID.length ** 3);
  });

  it("with no FOUL the game loop's reading of a play is nothing, late in each half too; and the officials' context on the state leaves applyPlayOutcome's new state as it is without it", () => {
    let read = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, J0_TUNABLES);
        const { events, newState } = simulatePassPlayWith(state, declared, `s7-equality-read-${fixture}-${i}`, J0_TUNABLES, { petitions: GRANTED_S7, step7Recorder: recorder7() });
        expect(events.some((e) => typeOf(e) === "FOUL"), fixture).toBe(false);
        for (const [period, snapSeconds] of [[1, 900], [2, 125], [2, 100], [4, 121], [4, 30]] as const) {
          const reading = groundingAfterPlay({
            events,
            tunables: J0_TUNABLES,
            period,
            snapSeconds,
            secondsLeft: Math.max(0, snapSeconds - 6),
            snapSpot: state.ballOn,
            down: state.down,
            distance: state.distance,
            scoreDifference: 0,
          });
          expect(reading, `${fixture} ${i} ${period} ${snapSeconds}`).toBeUndefined();
          read += 1;
        }
        // The new state made with the officials' context on the state (as a game under CALL hands it) is the one made
        // without it (R23 equality-1: an enforcement handed as undefined takes the path with none, which
        // applyPlayOutcome reads only as `enforcement !== undefined`; that path's own values are playOutcome.test.ts's).
        const outcomes = [
          { yards: 0, turnover: false, clockRunoff: 6 },
          { yards: 7, turnover: false, clockRunoff: 31 },
          { yards: -8, turnover: false, clockRunoff: 33 },
          { yards: 12, turnover: true, clockRunoff: 9 },
        ];
        const withContext: MatchGameState = { ...state, officials: () => groundingModule.defaultGroundingOfficials(state) };
        for (const outcome of outcomes) {
          const first = applyPlayOutcome(J0_TUNABLES, state, outcome, 40);
          expect(applyPlayOutcome(J0_TUNABLES, withContext, outcome, 40)).toEqual(first);
        }
        expect(newState.officials).toBeUndefined();
      }
    }
    expect(read).toBe(PASS_FIXTURES.length * 4 * 5);
  });
});

// --- 4. in play ----------------------------------------------------------------------------------------------

type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
type Fixture = readonly [string, Build];
/** H0's fixtures: every pass fixture with its picture, and the front with two extra rushers and its own picture. */
const H0_FIXTURES: readonly Fixture[] = [
  ...PASS_FIXTURES.map(
    ([n, b]): Fixture => [
      `${n}, pictured`,
      () => {
        const { state, calls } = b();
        return { state, calls: withPicture(state, calls) };
      },
    ],
  ),
  [
    "front +2, its own picture",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
const SHAPES: readonly { readonly name: string; readonly j0: Tunables; readonly fixtures: readonly Fixture[] }[] = [
  { name: "J0's tree", j0: J0_TUNABLES, fixtures: PASS_FIXTURES },
  { name: "H0's tree", j0: H0_J0, fixtures: H0_FIXTURES },
];
/** Seeds a fixture (test values): enough plays that the hemmed-in pick comes on some of them. */
const PLAY_SEEDS = 60;

interface Played {
  readonly events: readonly Env[];
  readonly records: readonly Step7Record[];
  readonly newState: MatchGameState;
}
function playOnce(tunables: Tunables, state: MatchGameState, calls: PlayCalls, seed: string): Played {
  const r = recorder7();
  const { events, newState } = simulatePassPlayWith(state, calls, seed, tunables, { petitions: GRANTED_S7, step7Recorder: r });
  return { events, records: r.records, newState };
}
const text = (x: unknown): string => JSON.stringify(x);

describe("ADR-089 step 7, 2.16: JFE and JFT in play (the seam, step 7's petitions granted)", () => {
  it("JFE plays J0: the stream (PLAY_START.rules aside), the step-7 records and the new state, with no call into the second half's modules or the officials' two functions; JFT plays J0 up to the hemmed-in pick and whole without one, with no grounding", { timeout: 300_000 }, () => {
    const tally: Record<string, { plays: number; picks: number; whole: number; afterPick: Record<string, number> }> = {};
    for (const shape of SHAPES) {
      const jfe = withStep7(shape.j0, { feel: JFE_BLOCK });
      const jft = withStep7(shape.j0, { feel: JFT_BLOCK });
      const t: { plays: number; picks: number; whole: number; afterPick: Record<string, number> } = { plays: 0, picks: 0, whole: 0, afterPick: {} };
      tally[shape.name] = t;
      for (const [fixture, build] of shape.fixtures) {
        for (let i = 0; i < PLAY_SEEDS; i++) {
          const where = `${shape.name} ${fixture} ${i}`;
          const seed = `s7-equality-${fixture}-${i}`;
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, calls, shape.j0);
          const base = recording(() => playOnce(shape.j0, state, declared, seed));
          const e = recording(() => playOnce(jfe, state, declared, seed));
          const f = recording(() => playOnce(jft, state, declared, seed));
          t.plays += 1;
          expect(base.calls, where).toEqual([]);

          // JFE: J0's, byte for byte apart from PLAY_START.rules (on these trees, which share one stamp, those match too).
          expect(bare(e.result.events), where).toBe(bare(base.result.events));
          expect(text(e.result.events), where).toBe(text(base.result.events));
          expect(text(e.result.records), where).toBe(text(base.result.records));
          expect(text(e.result.newState), where).toBe(text(base.result.newState));
          expect(e.calls, where).toEqual([]);

          // JFT: no grounding on any play, no :feel or :box CHECK and no boxFeel record.
          const events = f.result.events;
          expect(events.filter(isCall), where).toEqual([]);
          expect(events.filter(isBox), where).toEqual([]);
          expect(events.filter(isFeel), where).toEqual([]);
          expect(f.result.records.filter((r) => r.kind === "boxFeel"), where).toEqual([]);
          expect(f.calls.filter((c) => c.key.startsWith("grounding.") || c.key.startsWith("officials.")), where).toEqual([]);
          const at = pickAt(events);
          if (at < 0) {
            expect(bare(events), where).toBe(bare(base.result.events));
            expect(text(f.result.records), where).toBe(text(base.result.records));
            expect(text(f.result.newState), where).toBe(text(base.result.newState));
            expect(f.calls, where).toEqual([]);
            t.whole += 1;
            continue;
          }
          t.picks += 1;
          // Up to the pick, J0's stream and J0's records.
          expect(bare(events.slice(0, at)), where).toBe(bare(base.result.events.slice(0, at)));
          const seq = events[at]!.seq;
          expect(text(f.result.records.filter((r) => r.at.seq < seq)), where).toBe(text(base.result.records.filter((r) => r.at.seq < seq)));
          // The pick names no :box CHECK; he felt INSIDE with nothing drawn, and was ranked from INSIDE, no THROWAWAY.
          expect(payloadOf(events[at]!)["rollRef"], where).toBeUndefined();
          const boxes = f.calls.filter((c) => c.key === "feel.boxFeelAt");
          expect(boxes.map((c) => c.value), where).toEqual([{ band: "INSIDE" }]);
          const ranks = f.calls.filter((c) => c.key === "hemmed.hemmedRanking");
          expect(ranks, where).toHaveLength(1);
          expect((ranks[0]!.value as readonly HemmedAppeal[]).map((a) => a.response).sort(), where).toEqual(["DRILL", "FORCE", "LANE"]);
          expect(f.calls.filter((c) => c.key === "hemmed.hemmedRng"), where).toHaveLength(1);
          // Nothing else of the second half: LANE's lane alone, after a pick that took LANE.
          expect(f.calls.filter((c) => !["feel.boxFeelAt", "hemmed.hemmedRanking", "hemmed.hemmedRng", "hemmed.laneRunOpen"].includes(c.key)), where).toEqual([]);
          // What the pick did, by the first QB_DECISION after it (HOLD for DRILL and LANE, ESCAPE for FORCE's escape).
          const decision = events.slice(at + 1).find((x) => typeOf(x) === "QB_DECISION");
          const took = decision === undefined ? "none" : String(payloadOf(decision)["choice"]);
          t.afterPick[took] = (t.afterPick[took] ?? 0) + 1;
        }
      }
    }
    console.log(`2.16 plays: ${JSON.stringify(tally)}`);
    for (const shape of SHAPES) {
      expect(tally[shape.name]!.picks, shape.name).toBeGreaterThan(0);
      expect(tally[shape.name]!.whole, shape.name).toBeGreaterThan(0);
    }
  });
});

// --- 5. in a game --------------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.16: JFE and JFT in a game (the play seam, step 7's petitions granted)", () => {
  it("JFE's game is J0's event for event; JFT's is J0's up to its first hemmed-in pick, every play read as nothing by the game loop, with no FOUL and no officials' context built", { timeout: 600_000 }, () => {
    const GAMES = 4;
    const jfe = withStep7(J0_TUNABLES, { feel: JFE_BLOCK });
    const jft = withStep7(J0_TUNABLES, { feel: JFT_BLOCK });
    let parted = 0;
    let readings = 0;
    S.under = { petitions: GRANTED_S7, step7Recorder: recorder7() };
    S.seam = true;
    try {
      for (let g = 0; g < GAMES; g++) {
        const seed = `s7-equality-game-${g}`;
        const game = (tunables: Tunables): readonly Env[] => {
          const fixture = buildGameFixture({ seed });
          return simulateGame(fixture.state, fixture.inputs, fixture.seed, tunables).events;
        };
        const base = recording(() => game(J0_TUNABLES));
        const e = recording(() => game(jfe));
        const f = recording(() => game(jft));
        expect(base.calls, seed).toEqual([]);
        expect(e.calls, seed).toEqual([]);
        expect(bare(e.result), seed).toBe(bare(base.result));
        expect(text(e.result), seed).toBe(text(base.result));

        expect(f.result.filter(isCall), seed).toEqual([]);
        expect(f.result.filter(isBox), seed).toEqual([]);
        expect(f.result.filter(isFeel), seed).toEqual([]);
        // Under CALL the game loop reads every scrimmage play (`groundingAfterPlay`), and each reading is nothing.
        const afterPlay = f.calls.filter((c) => c.key === "grounding.groundingAfterPlay");
        expect(afterPlay.length, seed).toBeGreaterThan(0);
        expect(afterPlay.every((c) => c.value === undefined), seed).toBe(true);
        readings += afterPlay.length;
        expect(f.calls.filter((c) => c.key.startsWith("officials.") || (c.key.startsWith("grounding.") && c.key !== "grounding.groundingAfterPlay")), seed).toEqual([]);
        const at = pickAt(f.result);
        if (at < 0) {
          expect(bare(f.result), seed).toBe(bare(base.result));
          continue;
        }
        parted += 1;
        expect(bare(f.result.slice(0, at)), seed).toBe(bare(base.result.slice(0, at)));
      }
    } finally {
      S.seam = false;
      S.under = undefined;
    }
    console.log(`2.16 games: ${GAMES} games, ${parted} JFT games with a hemmed-in pick, ${readings} plays read by the game loop under JFT, each as nothing`);
    expect(parted).toBeGreaterThan(0);
  });
});
