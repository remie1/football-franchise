/**
 * ADR-089 step 1 — under `legacy` no new branch runs (plan §4's proof, items 1, 2 and 5; S8).
 *
 * The block-clock and approach modules are wrapped in counting pass-throughs: a legacy play and a
 * legacy game call neither (no beat is drawn, no approach is computed, `withApproach` never adds a
 * key), and the same plays under `pocket-1` call both, so the spies are proven to be wired.
 *
 * ADR-089 step 2 (plan §1.1, §1.5): `resolve/pocket.js` is wrapped the same way, for must act's
 * `mustActThreat` and the narrower counter's `counterExcludes`. Neither is called under any rule
 * set without `pocket.forcing` (legacy, S, SW, L5, L8 and SWH, step 1's rule at step 2's
 * horizons); `mustActThreat` is called under S2 (`PER_RUSHER`) only and `counterExcludes` under
 * S2N (`COUNTER_LESS_SEEN`) only.
 *
 * ADR-089 step 3 (P-18): the free-run clock, the timing pass, the picture check, the late block's
 * entry points, `threatSideOf` and `fromOf` are wrapped the same way; no set before s3 calls any.
 *
 * ADR-089 step 4 (P-18): the contest, the second arrival, the contact class and the tilt, D21's
 * contact time, the race and rho, the arrived list and the rebuild, the contact-time book and the
 * log's three new writers are wrapped the same way; no set of steps 1 to 3 calls any, and
 * `playsTodaysLine` is `playsLegacyRules` under every one of them.
 *
 * ADR-089 step 5a (P-18): every export of `sim/cleanPocket.ts` (the floor, D26, the clean expiry,
 * D23's pool, the pick, the reset and the bump) is wrapped the same way; legacy, every set of
 * steps 1 to 4 and kind T call none, play (with and without a picture) and game, and the s5 sets
 * call every one. P-18b at the engine's reach: the s4 bundles with the all-off block, same stamp,
 * give the s4 stream, play and game (the pinned digests' replay is calibration's, K2b).
 *
 * ADR-089 step 6 (P-18; step-6 plan §8.1): every function export of `sim/outs.ts` is wrapped the
 * same way, and so is `sim/freeRunTiming.ts`'s `loopPartnersAtSnap`, the line games' replay the outs
 * read for a looper's side; legacy, every set of steps 1 to 5a and kind T call none, play (with and
 * without a picture) and game, and the block's parts call every one. P-18b at the engine's reach: the s5a
 * bundles with the all-off block, same stamp, give the s5a stream, play by play, and call none (no
 * game is played under the block here, though since the lift a game can carry it; the pinned
 * digests' replay is calibration's).
 *
 * ADR-089 step 7 (P-18; step-7 plan §8.1; the half-checks stage's dice-3): every function export of
 * `sim/sight.ts` is wrapped the same way but the refusal's error class (`Step7PartNotBuiltError`, kept as it is
 * so the gate's refusal stays one of its instances). The pass play reads twenty-five of them
 * (`assertStep7Built`, `SightBook`, `pushRegistrationTick`, 2.2's `sightReadsOf`, 2.3's `rankApproachTable`,
 * `mustActSetter` and `afterMoves`, 2.4's `sidestepOpen`, `dodgeDelaySeconds` and `rankWithSidestep`, 2.5's
 * `slideOpen`, `slideDelaySeconds`, `slideOwedAtCreation`, `rankWithSlide`, `rankCleanSlide`, `slideSooner` and
 * `routeSideOf`, 2.6's
 * `stepUpDelaySeconds`, `stepUpWalkOf`, `stepUpDelayed` and `stepUpNextTick`, 2.7's `rankContactChoice`,
 * `contactThrowawayOpen` and `contactSidestepAppeal`, and 2.8's `holdAppealUnderSigns`); legacy, every set of
 * steps 1 to 6 and kind T call none of the module's function exports, play (with and without a picture) and
 * game; the all-off block (an empty sight block, the feel at the truth) calls none and plays the step-6 stream;
 * arm J1's block calls 2.1's and 2.2's four, arm J2's the alarm's three, arm J3's the sidestep's, arm J4's block
 * with the slide's trees the slide's six (the seventh, the owed rule, is read only at a slide off a man with no
 * live threat: at none of J4's, every one at must act or clean, and at the bull rusher's alarm before his beat
 * on J2RW's block), arm J5's the step-up's four (the next tick under the looks at a hard target), arm J6's the
 * contact choice's two
 * (SIDESTEP's appeal at contact beside the sidestep), and arm J7's the signs' one (today's STAND_IN at must act;
 * a table's HOLD row under the signs is ranked inside the module, so it is not counted). 2.9's one roll adds no
 * function the pass play reads: `ONE_ROLL_READERS` is a constant it reads; `drawOneRoll` and `oneRollBand` are
 * reached through the book; `oneRollMarginAt` is a restatement for tests that no source calls, as `lookMarginAt`
 * and `lookPointOf` are; arm J10's block builds one book a play, and its readers and its parts read as theirs do.
 * A pass-through counts only a call made from outside the module: a call the book or an export makes inside
 * `sim/sight.ts` (`drawLook`, `lookBand`, `lookRng`, `closenessTerm`, `remainingTenths`, `drawOneRoll`,
 * `oneRollBand`, `alarmMomentOf` and `d36Order`) binds to the module's own function, never to its spy. These
 * spies reach those calls two ways: where every counted export and the book stay at no call (legacy, steps 1 to
 * 6, T, the all-off block), nothing inside the module runs, since each of them runs only inside a counted call;
 * and where the book is built, their work is counted from the play (each look record one `drawLook`, each
 * one-roll record one `drawOneRoll` carrying `oneRollBand`'s band for its margin, each `:alarm` CHECK an alarm
 * the book timed with `alarmMomentOf` at a registration and listed in `d36Order`'s order), while their own spies
 * stay at no call: the pass play calls none of them.
 *
 * ADR-089 step 7, 2.12 and 2.13 (P-18; step-7 plan §8.1): every function export of `sim/feel.ts`, the feel's module,
 * is wrapped the same way, twenty-seven in all: 2.12's twenty (his guess) and 2.13's seven (his feel for the tackle
 * box: `boxBand`, `boxDialsOf`, `boxFeelAt`, `boxLineTwentieths`, `boxRatingAttr`, `boxRng` and `drawBoxFeel`). Of
 * the seven, `boxFeelAt` is the one export a call site reads: the hemmed-in pick (plan §2.14), once a pick, under
 * either tackle-box answer and at the truth; the other six are reached only inside the module (`drawBoxFeel` and
 * `boxDialsOf` inside `boxFeelAt`; `boxRatingAttr`, `boxLineTwentieths`, `boxRng` and `boxBand` inside
 * `drawBoxFeel`), so their spies stay at no call and their work is counted from each `box_feel` record: its target,
 * band and rating are `boxLineTwentieths`', `boxBand`'s and `boxRatingAttr`'s for his rating and its face. The pass
 * play reads nine of 2.12's twenty from outside the module: the dials once a play
 * (`guessDialsOf`), the book's rule once a book (`guessRuleOf`) and its draw once a `:feel` record (`drawFeel`), must
 * act's part at its two call sites (`mustActByGuess`) and the man who sets it (`mustActSetterByGuess`), the SIDESTEP
 * window and its bound in tenths (`guessesWithin`, `wholeTenths`), D36's order (`guessOrderKey`) and D15's SET_OFF and
 * NEAREST (`guessesWithin`, `nearestByGuess`). The other eleven (`feelRng`, `missAt`, `missSizeAt`, `roundHalfAway`
 * and `feelBand` under the draw; `trueTenths`, `guessWithin`, `guessKey`, `guessTenths`, `guessProduct` and
 * `floorDiv100` under the readers) are reached only inside the module, so their spies stay at no call and their work
 * is counted from the play: each `:feel` record's margin is `missAt`'s for his pocketFeel and its face, its band
 * `feelBand`'s. Legacy, every set of steps 1 to 6, kind T, the all-off block and the whole first half (J0 and J10 on
 * both trees, J1 to J7, J0 with the feel at the truth) call none of the twenty-seven, play (with and without a picture)
 * and game; his guess on both trees, at both tick readings, calls the nine, but on the shape-S test tree, whose must
 * act is step 1's status, never must act's part, and none of 2.13's seven.
 *
 * ADR-089 step 7, 2.14 (P-18): every function export of `sim/hemmed.ts`, the hemmed-in pick's module, is wrapped the
 * same way, three in all, and the pass play reads each: `hemmedRanking` and `hemmedRng` once a pick (beside
 * `boxFeelAt`), and `laneRunOpen` only on a play whose pick took LANE, on the later ticks his run waits for his lane.
 * Legacy, every set of steps 1 to 6, kind T, the all-off block, the whole first half and his guess (JF1's block on both
 * trees) call none of the three; JF, which carries the grounding call beside the hemmed-in pick (plan §2.15), plays.
 *
 * ADR-089 step 7, 2.15 (P-18): every function export of `sim/grounding.ts`, the grounding call's module, is wrapped
 * (its error class aside, thrown only inside the module's counted functions), and the two officials' functions the
 * call reaches through an import (`judgeCommittedFoul`, `officiatingGameOf`), where they are imported: legacy, every
 * set of steps 1 to 6, kind T, the all-off block, the whole first half and his guess call none of them, play and game.
 * `callGrounding` is the one export of the module the pass play reads, at a
 * wrong throwaway, and `groundingAfterPlay` the one the game loop reads, after each play under CALL; the other four
 * (`defaultGroundingOfficials`, `groundingSpot`, `groundingClock`, `groundingOption`) are reached only inside the
 * module, so their spies stay at no call and their work is counted from the stream (the FOUL's `yardLine`, the
 * PENALTY_OPTION and the PENALTY). On JF's plays, with a wrong throwaway forced in this file (R22 context-2),
 * `callGrounding`, `judgeCommittedFoul` and `officiatingGameOf` each run once a FOUL, and in a game under JF the game
 * loop's thunk once a FOUL and `groundingAfterPlay` once a scrimmage play. Unforced, the at-rest check, each runs once a
 * FOUL too, and its seeds have none (MEASURED: none on its 104 plays,
 * step7/build/logs/part-feel-checks/checks-a/files-a.log:16; no assert holds the zero).
 *
 * ADR-089 step 7, 2.15 (P-18; the feel-checks stage): `applyPlayOutcome`, the enforcement's one owner (`sim/outcome.ts`),
 * is wrapped the same way, so each call's fifth argument, the enforcement, is read. Legacy, every set of steps 1 to 6,
 * kind T, the all-off block, the whole first half and his guess hand it none, play and game (a run play hands four
 * arguments, a pass play five). On JF's plays and in a game under JF, the wrong throwaway forced, it runs once a
 * scrimmage play and is handed the enforcement of the play's PENALTY when its outcome is ENFORCED, the same
 * enforcement, and on every other play none; at rest likewise (its seeds have no flag).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/resolve/beatClock.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/beatClock.js")>();
  return { ...real, drawBeat: vi.fn(real.drawBeat), resolveBeatTick: vi.fn(real.resolveBeatTick) };
});
vi.mock("../src/resolve/approach.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/approach.js")>();
  return {
    ...real,
    threatApproachOf: vi.fn(real.threatApproachOf),
    withApproach: vi.fn(real.withApproach),
    threatSideOf: vi.fn(real.threatSideOf),
    fromOf: vi.fn(real.fromOf),
  };
});
// ADR-089 step 3 (P-18): every new s3 entry point, counted.
vi.mock("../src/resolve/freeRun.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/freeRun.js")>();
  return { ...real, freeRunClock: vi.fn(real.freeRunClock) };
});
vi.mock("../src/sim/freeRunTiming.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/freeRunTiming.js")>();
  return {
    ...real,
    timeFreeRunners: vi.fn(real.timeFreeRunners),
    assertSnapPictureFor: vi.fn(real.assertSnapPictureFor),
    // ADR-089 step 6 (P-18): the line games' replay the outs read for a looper's side, counted.
    loopPartnersAtSnap: vi.fn(real.loopPartnersAtSnap),
  };
});
vi.mock("../src/resolve/lateBlock.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/lateBlock.js")>();
  return {
    ...real,
    drawLateBeat: vi.fn(real.drawLateBeat),
    resolveLateBeatTick: vi.fn(real.resolveLateBeatTick),
    resolveLateTickL: vi.fn(real.resolveLateTickL),
    lateThreatOf: vi.fn(real.lateThreatOf),
  };
});
vi.mock("../src/resolve/pocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocket.js")>();
  return { ...real, mustActThreat: vi.fn(real.mustActThreat), counterExcludes: vi.fn(real.counterExcludes) };
});

// ADR-089 step 4 (P-18): every new s4 entry point, counted.
vi.mock("../src/resolve/contact.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/contact.js")>();
  return {
    ...real,
    arrivalContest: vi.fn(real.arrivalContest),
    secondArrival: vi.fn(real.secondArrival),
    contactFrom: vi.fn(real.contactFrom),
    tiltOf: vi.fn(real.tiltOf),
    // ADR-089 step 7, 2.4 (P-18): the dodge's contest.
    dodgeContest: vi.fn(real.dodgeContest),
  };
});
vi.mock("../src/resolve/motion.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/motion.js")>();
  return { ...real, contactSecondsOf: vi.fn(real.contactSecondsOf), throwingHit: vi.fn(real.throwingHit), rho: vi.fn(real.rho) };
});
vi.mock("../src/sim/contactTick.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/contactTick.js")>();
  return {
    ...real,
    rebuiltTick: vi.fn(real.rebuiltTick),
    arrivedInGridOrder: vi.fn(real.arrivedInGridOrder),
    onFreeRunClockAtSnap: vi.fn(real.onFreeRunClockAtSnap),
  };
});
vi.mock("../src/sim/contactBook.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/contactBook.js")>();
  const ContactBook = vi.fn((reading: import("../src/sim/contactBook.js").ContactReading) => new real.ContactBook(reading));
  return { ...real, ContactBook };
});

// ADR-089 step 5a (P-18): every export of the clean-pocket module, counted.
vi.mock("../src/sim/cleanPocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/cleanPocket.js")>();
  return {
    ...real,
    isScreen: vi.fn(real.isScreen),
    floorSecondsOf: vi.fn(real.floorSecondsOf),
    mustDecideNow: vi.fn(real.mustDecideNow),
    cleanExpiry: vi.fn(real.cleanExpiry),
    d23Pool: vi.fn(real.d23Pool),
    resolveCleanPick: vi.fn(real.resolveCleanPick),
    resetAfterMove: vi.fn(real.resetAfterMove),
    bumpFor: vi.fn(real.bumpFor),
  };
});

// ADR-089 step 6 (P-18): every function export of the outs module, counted.
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return Object.fromEntries(
    Object.entries(real).map(([name, value]) => [name, typeof value === "function" ? vi.fn(value as (...args: never[]) => unknown) : value]),
  );
});

// ADR-089 step 7 (P-18): every function export of the sight module, counted (the book through a constructing
// pass-through, as the contact-time book above); the refusal's error class is kept as it is.
vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => new real.SightBook(args));
  return {
    ...real,
    SightBook,
    assertStep7Built: vi.fn(real.assertStep7Built),
    pushRegistrationTick: vi.fn(real.pushRegistrationTick),
    pushRegisteredOnL: vi.fn(real.pushRegisteredOnL),
    slideOwedBeforeFirstWin: vi.fn(real.slideOwedBeforeFirstWin),
    sightReadsOf: vi.fn(real.sightReadsOf),
    rankApproachTable: vi.fn(real.rankApproachTable),
    mustActSetter: vi.fn(real.mustActSetter),
    afterMoves: vi.fn(real.afterMoves),
    sidestepOpen: vi.fn(real.sidestepOpen),
    dodgeDelaySeconds: vi.fn(real.dodgeDelaySeconds),
    rankWithSidestep: vi.fn(real.rankWithSidestep),
    slideOpen: vi.fn(real.slideOpen),
    slideDelaySeconds: vi.fn(real.slideDelaySeconds),
    slideOwedAtCreation: vi.fn(real.slideOwedAtCreation),
    rankWithSlide: vi.fn(real.rankWithSlide),
    rankCleanSlide: vi.fn(real.rankCleanSlide),
    slideSooner: vi.fn(real.slideSooner),
    routeSideOf: vi.fn(real.routeSideOf),
    stepUpDelaySeconds: vi.fn(real.stepUpDelaySeconds),
    stepUpWalkOf: vi.fn(real.stepUpWalkOf),
    stepUpDelayed: vi.fn(real.stepUpDelayed),
    stepUpNextTick: vi.fn(real.stepUpNextTick),
    rankContactChoice: vi.fn(real.rankContactChoice),
    contactThrowawayOpen: vi.fn(real.contactThrowawayOpen),
    contactSidestepAppeal: vi.fn(real.contactSidestepAppeal),
    holdAppealUnderSigns: vi.fn(real.holdAppealUnderSigns),
    // dice-3: the module's other function exports, reached only inside it or by no source (the header says how).
    alarmMomentOf: vi.fn(real.alarmMomentOf),
    closenessTerm: vi.fn(real.closenessTerm),
    d36Order: vi.fn(real.d36Order),
    drawLook: vi.fn(real.drawLook),
    drawOneRoll: vi.fn(real.drawOneRoll),
    lookBand: vi.fn(real.lookBand),
    lookMarginAt: vi.fn(real.lookMarginAt),
    lookPointOf: vi.fn(real.lookPointOf),
    lookRng: vi.fn(real.lookRng),
    oneRollBand: vi.fn(real.oneRollBand),
    oneRollMarginAt: vi.fn(real.oneRollMarginAt),
    remainingTenths: vi.fn(real.remainingTenths),
  };
});

// ADR-089 step 7, 2.12 and 2.13 (P-18): every function export of the feel module (his guess, 2.12, and his feel for the
// tackle box, 2.13), counted.
vi.mock("../src/sim/feel.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/feel.js")>();
  return Object.fromEntries(
    Object.entries(real).map(([name, value]) => [name, typeof value === "function" ? vi.fn(value as (...args: never[]) => unknown) : value]),
  );
});

// ADR-089 step 7, 2.14 (P-18): every function export of the hemmed-in pick's module, counted.
vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return Object.fromEntries(
    Object.entries(real).map(([name, value]) => [name, typeof value === "function" ? vi.fn(value as (...args: never[]) => unknown) : value]),
  );
});

// ADR-089 step 7, 2.15 (P-18): every function export of the grounding call's module (its error class aside), and the
// two officials' functions the call reaches through an import, counted.
vi.mock("../src/sim/grounding.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/grounding.js")>();
  return Object.fromEntries(
    Object.entries(real).map(([name, value]) => [name, typeof value === "function" && name !== "GroundingError" ? vi.fn(value as (...args: never[]) => unknown) : value]),
  );
});
vi.mock("../src/officials/officials.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/officials/officials.js")>();
  return { ...real, judgeCommittedFoul: vi.fn(real.judgeCommittedFoul), officiatingGameOf: vi.fn(real.officiatingGameOf) };
});
// ADR-089 step 7, 2.15 (P-18; the feel-checks stage): the enforcement's one owner, wrapped, so each call's fifth argument
// (the enforcement the defense's accepted flag marks off) is read.
vi.mock("../src/sim/outcome.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outcome.js")>();
  return { ...real, applyPlayOutcome: vi.fn(real.applyPlayOutcome) };
});
// ADR-089 step 7, 2.15 (P-18, R22 context-2): the play seam, off in every test but the forced call's game. On, a pass in
// a game goes through the engine-internal seam with step 7's petitions (a game takes none) and every snap is counted;
// off, every play is the real one.
const SEAM = vi.hoisted(() => ({
  on: false,
  under: undefined as import("../src/sim/passPlay.js").PassPlayUnder | undefined,
  snaps: 0,
  /** The snaps whose state carried the officials' context the game loop builds (a thunk). */
  withContext: 0,
}));
vi.mock("../src/sim/play.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/play.js")>();
  const { simulatePassPlayWith } = await import("../src/sim/passPlay.js");
  return {
    ...real,
    simulatePlay: (...a: Parameters<typeof real.simulatePlay>) => {
      if (!SEAM.on) return real.simulatePlay(...a);
      const [state, called, seed, tunables] = a;
      SEAM.snaps += 1;
      if (typeof state.officials === "function") SEAM.withContext += 1;
      return called.offense.kind === "RUN"
        ? real.simulatePlay(state, called, seed, tunables)
        : simulatePassPlayWith(state, called as import("../src/types.js").PlayCalls, seed, tunables!, SEAM.under!);
    },
  };
});

import { getAttr, playerId } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import * as cleanPocketModule from "../src/sim/cleanPocket.js";
import * as feelModule from "../src/sim/feel.js";
import { boxBand, boxLineTwentieths, boxRatingAttr, feelBand, missAt } from "../src/sim/feel.js";
import * as hemmedModule from "../src/sim/hemmed.js";
import * as groundingModule from "../src/sim/grounding.js";
import { judgeCommittedFoul, officiatingGameOf } from "../src/officials/officials.js";
import { applyPlayOutcome } from "../src/sim/outcome.js";
import type { HemmedAppeal } from "../src/sim/hemmed.js";
import { Step7PartNotBuiltError } from "../src/sim/sight.js";
import * as sightModule from "../src/sim/sight.js";
import {
  SightBook,
  afterMoves,
  alarmMomentOf,
  assertStep7Built,
  closenessTerm,
  contactSidestepAppeal,
  contactThrowawayOpen,
  d36Order,
  dodgeDelaySeconds,
  drawLook,
  drawOneRoll,
  holdAppealUnderSigns,
  lookBand,
  lookMarginAt,
  lookPointOf,
  lookRng,
  mustActSetter,
  oneRollBand,
  oneRollMarginAt,
  pushRegistrationTick,
  pushRegisteredOnL,
  slideOwedBeforeFirstWin,
  rankApproachTable,
  rankCleanSlide,
  rankContactChoice,
  rankWithSidestep,
  rankWithSlide,
  remainingTenths,
  routeSideOf,
  sidestepOpen,
  sightReadsOf,
  slideDelaySeconds,
  slideOpen,
  slideOwedAtCreation,
  slideSooner,
  stepUpDelaySeconds,
  stepUpDelayed,
  stepUpNextTick,
  stepUpWalkOf,
} from "../src/sim/sight.js";
import * as outsModule from "../src/sim/outs.js";
import { simulateGame, simulatePassPlay } from "../src/index.js";
import { PlayEventLog } from "../src/events.js";
import { arrivalContest, contactFrom, dodgeContest, secondArrival, tiltOf } from "../src/resolve/contact.js";
import { contactSecondsOf, rho, throwingHit } from "../src/resolve/motion.js";
import { ContactBook } from "../src/sim/contactBook.js";
import { arrivedInGridOrder, onFreeRunClockAtSnap, rebuiltTick } from "../src/sim/contactTick.js";
import { playsLegacyRules, playsTodaysLine } from "../src/sim/pocketRules.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { S4C_TUNABLES, S4L_TUNABLES, S4M_TUNABLES, S4S_TUNABLES, S4_TUNABLES, T_TUNABLES, playStep4 } from "./step4Fixtures.js";
import { CLEAN_POCKET_OFF, S5L_TUNABLES, S5S_TUNABLES, S5_TUNABLES, onCleanBench, withCleanPocket } from "./step5Fixtures.js";
import { OUTS_FILED, OUTS_OFF, S6L_TUNABLES, S6S_TUNABLES, S6_TUNABLES, outsParts, playS6, withOuts } from "./step6Fixtures.js";
import {
  ALL_OFF_S7_TUNABLES,
  CONTACT_CHOICE_FILED,
  FEEL_CURVE,
  FEEL_GUESS,
  FEEL_GUESS_HALF,
  FEEL_TRUTH,
  GRANTED_S7,
  HEMMED_FILED,
  J0_TUNABLES,
  J1_TUNABLES,
  J2_TUNABLES,
  J2RWW_TUNABLES,
  J3_TUNABLES,
  J4_TUNABLES,
  J5_TUNABLES,
  J6_TUNABLES,
  J7_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  JF1_TUNABLES,
  JF_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  SIGHT_LOOKS_SLIDE,
  SIGHT_LOOKS_STEP_UP,
  SIGHT_SLIDE_TIE,
  playS7,
  withDeclaredAlignments,
  withQbRatings,
  withStep7,
  withTraitSecondsBack,
} from "./step7Fixtures.js";
import { drawBeat, resolveBeatTick } from "../src/resolve/beatClock.js";
import { fromOf, threatApproachOf, threatSideOf, withApproach } from "../src/resolve/approach.js";
import { freeRunClock } from "../src/resolve/freeRun.js";
import { drawLateBeat, lateThreatOf, resolveLateBeatTick, resolveLateTickL } from "../src/resolve/lateBlock.js";
import { counterExcludes, mustActThreat } from "../src/resolve/pocket.js";
import { assertSnapPictureFor, loopPartnersAtSnap, timeFreeRunners } from "../src/sim/freeRunTiming.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { BoxRating, FeelTunables, OneRollRegistration, Tunables } from "../src/tunables.js";
import { buildGameFixture } from "./gameFixtures.js";
import { buildFrontScenario, buildLopsidedRushScenario, buildScenario, buildScramblerScenario } from "./fixtures.js";
import { L5_TUNABLES, RULE_SETS, S2N_TUNABLES, S2_TUNABLES, S3L8_TUNABLES, S3L_TUNABLES, S3_TUNABLES, SW_TUNABLES, buildBullRushScenario, isStep3 } from "./pocketTunables.js";
import { frontWithPicture, withLineUp, withPicture } from "./snapFixtures.js";

const FIXTURES = [buildScenario, buildLopsidedRushScenario, buildScramblerScenario, () => buildFrontScenario({ extras: 2 })];

/** ADR-089 step 3 (P-18): the new entry points, by name. */
const STEP3_SPY_TABLE = [
  ["freeRunClock", freeRunClock],
  ["timeFreeRunners", timeFreeRunners],
  ["assertSnapPictureFor", assertSnapPictureFor],
  ["drawLateBeat", drawLateBeat],
  ["resolveLateBeatTick", resolveLateBeatTick],
  ["resolveLateTickL", resolveLateTickL],
  ["lateThreatOf", lateThreatOf],
  ["threatSideOf", threatSideOf],
  ["fromOf", fromOf],
] as const;
const STEP3_SPIES = STEP3_SPY_TABLE.map(([, f]) => vi.mocked(f as (...args: never[]) => unknown));

/** ADR-089 step 4 (P-18): the new entry points, by name (the log's writers are spied per test). */
const STEP4_SPY_TABLE = [
  ["arrivalContest", arrivalContest],
  ["secondArrival", secondArrival],
  ["contactFrom", contactFrom],
  ["tiltOf", tiltOf],
  ["contactSecondsOf", contactSecondsOf],
  ["throwingHit", throwingHit],
  ["rho", rho],
  ["rebuiltTick", rebuiltTick],
  ["arrivedInGridOrder", arrivedInGridOrder],
  ["onFreeRunClockAtSnap", onFreeRunClockAtSnap],
  ["ContactBook", ContactBook],
] as const;
const STEP4_SPIES = STEP4_SPY_TABLE.map(([, f]) => vi.mocked(f as unknown as (...args: never[]) => unknown));

/** ADR-089 step 5a (P-18): every export of `sim/cleanPocket.ts` that is a function, by name. */
const STEP5_SPY_TABLE: readonly (readonly [string, (...args: never[]) => unknown])[] = Object.entries(cleanPocketModule as Record<string, unknown>)
  .flatMap(([name, f]) => (typeof f === "function" ? [[name, f as (...args: never[]) => unknown] as const] : []))
  .sort(([a], [b]) => a.localeCompare(b));
const STEP5_SPIES = STEP5_SPY_TABLE.map(([, f]) => vi.mocked(f));

/** ADR-089 step 6 (P-18): every export of `sim/outs.ts` that is a function, by name. */
const STEP6_SPY_TABLE: readonly (readonly [string, (...args: never[]) => unknown])[] = Object.entries(outsModule as Record<string, unknown>)
  .flatMap(([name, f]) => (typeof f === "function" ? [[name, f as (...args: never[]) => unknown] as const] : []))
  .sort(([a], [b]) => a.localeCompare(b));
const STEP6_SPIES = STEP6_SPY_TABLE.map(([, f]) => vi.mocked(f));

/** ADR-089 step 7 (P-18): the sight module's exports the pass play reads, and the dodge's contest, by name. */
const STEP7_SPY_TABLE = [
  ["assertStep7Built", assertStep7Built],
  ["SightBook", SightBook],
  ["pushRegistrationTick", pushRegistrationTick],
  ["sightReadsOf", sightReadsOf],
  ["rankApproachTable", rankApproachTable],
  ["mustActSetter", mustActSetter],
  ["afterMoves", afterMoves],
  ["sidestepOpen", sidestepOpen],
  ["dodgeDelaySeconds", dodgeDelaySeconds],
  ["rankWithSidestep", rankWithSidestep],
  ["dodgeContest", dodgeContest],
  ["slideOpen", slideOpen],
  ["slideDelaySeconds", slideDelaySeconds],
  ["slideOwedAtCreation", slideOwedAtCreation],
  ["rankWithSlide", rankWithSlide],
  ["rankCleanSlide", rankCleanSlide],
  ["slideSooner", slideSooner],
  ["routeSideOf", routeSideOf],
  ["stepUpDelaySeconds", stepUpDelaySeconds],
  ["stepUpWalkOf", stepUpWalkOf],
  ["stepUpDelayed", stepUpDelayed],
  ["stepUpNextTick", stepUpNextTick],
  ["rankContactChoice", rankContactChoice],
  ["contactThrowawayOpen", contactThrowawayOpen],
  ["contactSidestepAppeal", contactSidestepAppeal],
  ["holdAppealUnderSigns", holdAppealUnderSigns],
] as const;
/**
 * ADR-089 step 7 on shape L (the L design, E1): the two functions only shape L's branch calls. No shape S play,
 * no legacy play and no bundle of steps 1 to 6 reaches them; `pocketSightL.test.ts` counts them on L.
 */
const STEP7_L_SPY_TABLE = [
  ["pushRegisteredOnL", pushRegisteredOnL],
  ["slideOwedBeforeFirstWin", slideOwedBeforeFirstWin],
] as const;
const STEP7_SPIES = STEP7_SPY_TABLE.map(([, f]) => vi.mocked(f as unknown as (...args: never[]) => unknown));
/**
 * ADR-089 step 7 (P-18, dice-3): the module's other function exports, by name: reached only inside the module (the
 * book's draws and alarms) or by no source (the restatements for tests). The pass play calls none of them.
 */
const STEP7_INNER_SPY_TABLE = [
  ["alarmMomentOf", alarmMomentOf],
  ["closenessTerm", closenessTerm],
  ["d36Order", d36Order],
  ["drawLook", drawLook],
  ["drawOneRoll", drawOneRoll],
  ["lookBand", lookBand],
  ["lookMarginAt", lookMarginAt],
  ["lookPointOf", lookPointOf],
  ["lookRng", lookRng],
  ["oneRollBand", oneRollBand],
  ["oneRollMarginAt", oneRollMarginAt],
  ["remainingTenths", remainingTenths],
] as const;
const STEP7_INNER_SPIES = STEP7_INNER_SPY_TABLE.map(([, f]) => vi.mocked(f as unknown as (...args: never[]) => unknown));

/** ADR-089 step 7, 2.12 and 2.13 (P-18): every export of `sim/feel.ts` that is a function, by name. */
const FEEL_SPY_TABLE: readonly (readonly [string, (...args: never[]) => unknown])[] = Object.entries(feelModule as Record<string, unknown>)
  .flatMap(([name, f]) => (typeof f === "function" ? [[name, f as (...args: never[]) => unknown] as const] : []))
  .sort(([a], [b]) => a.localeCompare(b));
const FEEL_SPIES = FEEL_SPY_TABLE.map(([, f]) => vi.mocked(f));
/**
 * 2.13's seven: his feel for the tackle box. `boxFeelAt` is the one a call site reads, at the hemmed-in pick (plan
 * §2.14); the other six are reached only inside the module.
 */
const BOX_FEEL_FUNCTIONS: readonly string[] = ["boxBand", "boxDialsOf", "boxFeelAt", "boxLineTwentieths", "boxRatingAttr", "boxRng", "drawBoxFeel"];
/**
 * The ten the pass play reads from outside the module (`sim/sight.ts`, `sim/passPlay.ts`, `sim/contactTick.ts`,
 * `sim/outs.ts`): 2.12's nine and 2.13's `boxFeelAt`.
 */
const FEEL_READ: readonly string[] = [
  "boxFeelAt",
  "drawFeel",
  "guessDialsOf",
  "guessOrderKey",
  "guessRuleOf",
  "guessesWithin",
  "mustActByGuess",
  "mustActSetterByGuess",
  "nearestByGuess",
  "wholeTenths",
];
/** ADR-089 step 7, 2.14 (P-18): every export of `sim/hemmed.ts` that is a function, by name. */
const HEMMED_SPY_TABLE: readonly (readonly [string, (...args: never[]) => unknown])[] = Object.entries(hemmedModule as Record<string, unknown>)
  .flatMap(([name, f]) => (typeof f === "function" ? [[name, f as (...args: never[]) => unknown] as const] : []))
  .sort(([a], [b]) => a.localeCompare(b));
const HEMMED_SPIES = HEMMED_SPY_TABLE.map(([, f]) => vi.mocked(f));
/** ADR-089 step 7, 2.15 (P-18): every function export of `sim/grounding.ts` (its error class aside), and the two officials' functions the call reaches, by name. */
const GROUNDING_SPY_TABLE: readonly (readonly [string, (...args: never[]) => unknown])[] = [
  ...Object.entries(groundingModule as Record<string, unknown>).flatMap(([name, f]) =>
    typeof f === "function" && name !== "GroundingError" ? [[name, f as (...args: never[]) => unknown] as const] : [],
  ),
  ["judgeCommittedFoul", judgeCommittedFoul as unknown as (...args: never[]) => unknown] as const,
  ["officiatingGameOf", officiatingGameOf as unknown as (...args: never[]) => unknown] as const,
].sort(([a], [b]) => a.localeCompare(b));
const GROUNDING_SPIES = GROUNDING_SPY_TABLE.map(([, f]) => vi.mocked(f));
const groundingNamed = (): Record<string, number> => Object.fromEntries(GROUNDING_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
const groundingZero = (): Record<string, number> => Object.fromEntries(GROUNDING_SPY_TABLE.map(([name]) => [name, 0]));
/**
 * ADR-089 step 7, 2.15 (P-18): what each call of `applyPlayOutcome` was handed as its fifth argument, call by call: the
 * enforcement, present exactly when the defense accepted the grounding call's flag (`sim/outcome.ts`). A run play hands
 * four arguments, the pass play five (the fifth undefined unless its call was enforced).
 */
const enforcementsHanded = (from = 0): readonly unknown[] => vi.mocked(applyPlayOutcome).mock.calls.slice(from).map((c) => c[4]);
/**
 * The enforcement of each `PENALTY` in `events` whose outcome is ENFORCED, in order (the grounding call's, the only flag
 * the engine writes).
 */
const enforcedIn = (events: readonly import("@ff/contracts").MatchEventEnvelope[]): readonly unknown[] =>
  events.flatMap((e) => (e.event.type === "PENALTY" && e.event.payload.outcome === "ENFORCED" ? [e.event.payload.enforcement] : []));

afterEach(() => {
  vi.mocked(drawBeat).mockClear();
  vi.mocked(resolveBeatTick).mockClear();
  vi.mocked(threatApproachOf).mockClear();
  vi.mocked(withApproach).mockClear();
  vi.mocked(mustActThreat).mockClear();
  vi.mocked(counterExcludes).mockClear();
  for (const spy of STEP3_SPIES) spy.mockClear();
  for (const spy of STEP4_SPIES) spy.mockClear();
  for (const spy of STEP5_SPIES) spy.mockClear();
  for (const spy of STEP6_SPIES) spy.mockClear();
  for (const spy of STEP7_SPIES) spy.mockClear();
  for (const spy of STEP7_INNER_SPIES) spy.mockClear();
  for (const [, f] of STEP7_L_SPY_TABLE) vi.mocked(f as unknown as (...args: never[]) => unknown).mockClear();
  for (const spy of FEEL_SPIES) spy.mockClear();
  for (const spy of HEMMED_SPIES) spy.mockClear();
  for (const spy of GROUNDING_SPIES) spy.mockClear();
  vi.mocked(loopPartnersAtSnap).mockClear();
  vi.mocked(applyPlayOutcome).mockClear();
  vi.restoreAllMocks();
});

describe("ADR-089 step 1 — legacy runs no new branch", () => {
  it("a legacy play draws no beat, resolves no dieless tick and labels no threat", () => {
    for (const build of FIXTURES) {
      for (let i = 0; i < 40; i++) {
        const { state, calls } = build();
        simulatePassPlay(state, calls, `isolation-${i}`);
        simulatePassPlay(state, calls, `isolation-${i}`, DEFAULT_TUNABLES);
      }
    }
    expect(vi.mocked(drawBeat)).not.toHaveBeenCalled();
    expect(vi.mocked(resolveBeatTick)).not.toHaveBeenCalled();
    expect(vi.mocked(threatApproachOf)).not.toHaveBeenCalled();
    // `withApproach` is the one writer of the key; under legacy every call passes no label and
    // so returns the threat it was given.
    for (const call of vi.mocked(withApproach).mock.calls) expect(call[1]).toBeUndefined();
    for (const result of vi.mocked(withApproach).mock.results) expect(result.type).toBe("return");
    vi.mocked(withApproach).mock.calls.forEach((call, n) => {
      expect(vi.mocked(withApproach).mock.results[n]?.value).toBe(call[0]);
    });
  });

  it("a legacy game does the same, on every pass play of it", () => {
    const fixture = buildGameFixture({ seed: "isolation-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    expect(vi.mocked(drawBeat)).not.toHaveBeenCalled();
    expect(vi.mocked(resolveBeatTick)).not.toHaveBeenCalled();
    expect(vi.mocked(threatApproachOf)).not.toHaveBeenCalled();
    for (const call of vi.mocked(withApproach).mock.calls) expect(call[1]).toBeUndefined();
  });

  it("the spies are wired: the same plays under pocket-1 call them", () => {
    for (const build of FIXTURES) {
      for (let i = 0; i < 40; i++) {
        const { state, calls } = build();
        simulatePassPlay(state, calls, `isolation-${i}`, SW_TUNABLES);
      }
    }
    expect(vi.mocked(drawBeat)).toHaveBeenCalled();
    expect(vi.mocked(resolveBeatTick)).toHaveBeenCalled();
    expect(vi.mocked(threatApproachOf)).toHaveBeenCalled();
    vi.mocked(drawBeat).mockClear();
    vi.mocked(resolveBeatTick).mockClear();
    vi.mocked(threatApproachOf).mockClear();
    for (const build of FIXTURES) {
      for (let i = 0; i < 40; i++) {
        const { state, calls } = build();
        simulatePassPlay(state, calls, `isolation-${i}`, L5_TUNABLES);
      }
    }
    // Shape L draws no beat and resolves no dieless tick; it labels its threats.
    expect(vi.mocked(drawBeat)).not.toHaveBeenCalled();
    expect(vi.mocked(resolveBeatTick)).not.toHaveBeenCalled();
    expect(vi.mocked(threatApproachOf)).toHaveBeenCalled();
  });
});

describe("ADR-089 step 2 — no rule set without pocket.forcing runs must act or the narrower counter", () => {
  const STEP2_FIXTURES = [...FIXTURES, buildBullRushScenario];

  it("legacy, S, SW, L5, L8 and SWH never call mustActThreat or counterExcludes, play or game", () => {
    const without = RULE_SETS.filter((r) => !("forcing" in r.tunables.pocket));
    expect(without.map((r) => r.name)).toEqual(["legacy", "S", "SW", "L5", "L8", "SWH"]);
    for (const { tunables } of without) {
      for (const build of STEP2_FIXTURES) {
        for (let i = 0; i < 40; i++) {
          const { state, calls } = build();
          simulatePassPlay(state, calls, `isolation-s2-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s2-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    simulateGame(fixture.state, fixture.inputs, fixture.seed, SW_TUNABLES);
    expect(vi.mocked(mustActThreat)).not.toHaveBeenCalled();
    expect(vi.mocked(counterExcludes)).not.toHaveBeenCalled();
  });

  /**
   * ADR-089 step 4 (plan §1.1, critique 3 N3): DEFAULT_TUNABLES gains neither step-4 key, not even
   * as `undefined`, which the overlay digest's `canonicalise` would hide; and no rule set of steps 1
   * to 3 carries either.
   */
  it("no step-4 key: DEFAULT_TUNABLES has neither pocket.contact nor throwExec.motion, and no rule set carries one", () => {
    expect("contact" in DEFAULT_TUNABLES.pocket).toBe(false);
    expect("motion" in DEFAULT_TUNABLES.throwExec).toBe(false);
    for (const { tunables } of RULE_SETS) {
      expect("contact" in tunables.pocket).toBe(false);
      expect("motion" in tunables.throwExec).toBe(false);
    }
  });

  it("the spy is wired: S2 calls mustActThreat, once a pocket tick, with both minima equal (every threat registered)", () => {
    let pocketTicks = 0;
    for (const build of STEP2_FIXTURES) {
      for (let i = 0; i < 40; i++) {
        const { state, calls } = build();
        const { events } = simulatePassPlay(state, calls, `isolation-s2-${i}`, S2_TUNABLES);
        pocketTicks += events.filter((e) => e.event.type === "POCKET_STATUS").length;
      }
    }
    const spy = vi.mocked(mustActThreat);
    expect(spy).toHaveBeenCalled();
    expect(spy.mock.calls.length).toBe(pocketTicks);
    for (const [tunables, registered, all] of spy.mock.calls) {
      expect(tunables).toBe(S2_TUNABLES);
      expect(registered).toBe(all);
    }
    // S2 runs the old counter: the narrower rule is S2N's alone.
    expect(vi.mocked(counterExcludes)).not.toHaveBeenCalled();
  });

  it("the spy is wired: S2N calls counterExcludes, and never mustActThreat (its forcing is the status's)", () => {
    for (const build of STEP2_FIXTURES) {
      for (let i = 0; i < 40; i++) {
        const { state, calls } = build();
        simulatePassPlay(state, calls, `isolation-s2n-${i}`, S2N_TUNABLES);
      }
    }
    expect(vi.mocked(counterExcludes)).toHaveBeenCalled();
    expect(vi.mocked(mustActThreat)).not.toHaveBeenCalled();
  });
});

/**
 * ADR-089 step 3 — P-18 (plan §6.1, critique 3 S4): every new s3 entry point (the free-run clock,
 * the timing pass and the picture check, the late beat, the late ticks of both shapes and the
 * beaten late threat, D16's side and the FRONT climb lane's `fromOf`) is called by no rule set
 * before step 3, play or game, with or without a picture on the calls; and the spies are wired:
 * the s3 sets call them. `resolveLateTickL` stays at zero under `RULE_SETS`' s3 sets as well, since
 * neither runs a late block on shape L (S3 is shape S; S3L has no late block); C14's shape
 * (`S3L8_TUNABLES`, shape L with the late block, P17 in contracts since c340520 and lifted in
 * E4b) calls it.
 */
describe("ADR-089 step 3 — no rule set before step 3 runs a step-3 entry point (P-18)", () => {
  const STEP3_FIXTURES = [
    ...FIXTURES,
    buildBullRushScenario,
    () => frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "TRIPLE" }] }).scenario,
    () => frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("blz0"), looper: playerId("de1"), complexity: "T_E" }] }).scenario,
  ];
  const named = (): Record<string, number> => Object.fromEntries(STEP3_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f as (...args: never[]) => unknown).mock.calls.length]));

  it("legacy, S, SW, L5, L8, SWH, S2 and S2N call none of them, play (with and without a picture) and game", () => {
    const before = RULE_SETS.filter((r) => !isStep3(r.name));
    expect(before.map((r) => r.name)).toEqual(["legacy", "S", "SW", "L5", "L8", "SWH", "S2", "S2N"]);
    for (const { tunables } of before) {
      for (const build of STEP3_FIXTURES) {
        for (let i = 0; i < 25; i++) {
          const { state, calls } = build();
          simulatePassPlay(state, calls, `isolation-s3-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-s3-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s3-game" });
    const pictured = { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } };
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    simulateGame(fixture.state, pictured, fixture.seed, SW_TUNABLES);
    simulateGame(fixture.state, pictured, fixture.seed, S2_TUNABLES);
    expect(named()).toEqual(Object.fromEntries(STEP3_SPY_TABLE.map(([name]) => [name, 0])));
  });

  it("the spies are wired: the s3 sets call every one but shape L's late tick, play and game", () => {
    for (const tunables of [S3_TUNABLES, S3L_TUNABLES]) {
      for (const build of STEP3_FIXTURES) {
        for (let i = 0; i < 25; i++) {
          const { state, calls } = build();
          simulatePassPlay(state, withPicture(state, calls), `isolation-s3-on-${i}`, tunables);
        }
      }
    }
    // A late block breaks a median 0.8 s after t_e and many plays are over by then: play the
    // twisting front on until one is beaten inside the play.
    for (let i = 0; i < 400 && vi.mocked(lateThreatOf).mock.calls.length === 0; i++) {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "TRIPLE" }] });
      simulatePassPlay(f.scenario.state, f.calls, `isolation-s3-beaten-${i}`, S3_TUNABLES);
    }
    const plays = named();
    for (const [name] of STEP3_SPY_TABLE) {
      if (name === "resolveLateTickL") expect(plays[name], name).toBe(0);
      else expect(plays[name], name).toBeGreaterThan(0);
    }
    for (const spy of STEP3_SPIES) spy.mockClear();
    const fixture = buildGameFixture({ seed: "isolation-s3-game" });
    const pictured = { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } };
    simulateGame(fixture.state, pictured, fixture.seed, S3_TUNABLES);
    const game = named();
    for (const name of ["freeRunClock", "timeFreeRunners", "assertSnapPictureFor", "threatSideOf"]) expect(game[name], name).toBeGreaterThan(0);
    expect(game["resolveLateTickL"]).toBe(0);
    // C14's shape runs shape L's late block (P17, E4b), and only through resolveLateTickL.
    for (const spy of STEP3_SPIES) spy.mockClear();
    for (let i = 0; i < 400 && vi.mocked(resolveLateTickL).mock.calls.length === 0; i++) {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "TRIPLE" }] });
      simulatePassPlay(f.scenario.state, f.calls, `isolation-s3l8-${i}`, S3L8_TUNABLES);
    }
    const onL = named();
    expect(onL["resolveLateTickL"]).toBeGreaterThan(0);
    expect(onL["drawLateBeat"]).toBe(0);
    expect(onL["resolveLateBeatTick"]).toBe(0);
  });
});

/**
 * ADR-089 step 4 — P-18 (plan §7): no rule set of steps 1 to 3 runs a step-4 entry point, play
 * (with and without a picture) or game: the contest, the second arrival, the contact class, the
 * tilt, D21's contact time, the race and rho, the arrived list, the rebuild, the free-run key, the
 * book, and the log's `QB_HIT`, `arrival_contest` and `releaseSeconds` writers. The spies are wired:
 * the step-4 sets (through the test seam, the petitions granted) call them; kind T and contact alone
 * never call the race or rho. `playsTodaysLine`'s T branch is reached only by a tree carrying the
 * contact block, so under every old set it answers what `playsLegacyRules` answers.
 */
describe("ADR-089 step 4 — no rule set before step 4 runs a step-4 entry point (P-18)", () => {
  const named = (): Record<string, number> =>
    Object.fromEntries(STEP4_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f as unknown as (...args: never[]) => unknown).mock.calls.length]));
  const zero = Object.fromEntries(STEP4_SPY_TABLE.map(([name]) => [name, 0]));
  const logSpies = () => ({
    qbHit: vi.spyOn(PlayEventLog.prototype, "qbHit"),
    arrivalContest: vi.spyOn(PlayEventLog.prototype, "arrivalContest"),
    throwBall: vi.spyOn(PlayEventLog.prototype, "throwBall"),
  });

  it("legacy, S, SW, L5, L8, SWH, S2, S2N, S3 and S3L call none of them, play (with and without a picture) and game", () => {
    expect(RULE_SETS.map((r) => r.name)).toEqual(["legacy", "S", "SW", "L5", "L8", "SWH", "S2", "S2N", "S3", "S3L"]);
    const log = logSpies();
    for (const { name, tunables } of RULE_SETS) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 15; i++) {
          const { state, calls } = build();
          if (!isStep3(name)) simulatePassPlay(state, calls, `isolation-s4-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-s4-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s4-game" });
    const pictured = { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } };
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    simulateGame(fixture.state, pictured, fixture.seed, S2_TUNABLES);
    simulateGame(fixture.state, pictured, fixture.seed, S3_TUNABLES);
    expect(named()).toEqual(zero);
    expect(log.qbHit).not.toHaveBeenCalled();
    expect(log.arrivalContest).not.toHaveBeenCalled();
    expect(log.throwBall).toHaveBeenCalled();
    for (const call of log.throwBall.mock.calls) expect(call[4]).toBeUndefined();
  });

  it("playsTodaysLine is playsLegacyRules under DEFAULT_TUNABLES and every old set; true for kind T alone of the step-4 sets", () => {
    for (const { name, tunables } of [{ name: "default", tunables: DEFAULT_TUNABLES }, ...RULE_SETS]) {
      expect(playsTodaysLine(tunables), name).toBe(playsLegacyRules(tunables));
      expect("contact" in tunables.pocket, name).toBe(false);
    }
    expect(playsTodaysLine(T_TUNABLES)).toBe(true);
    expect(playsLegacyRules(T_TUNABLES)).toBe(false);
    for (const t of [S4_TUNABLES, S4S_TUNABLES, S4L_TUNABLES, S4C_TUNABLES, S4M_TUNABLES]) expect(playsTodaysLine(t)).toBe(false);
  });

  it("the spies are wired: the step-4 sets call every one; kind T and contact alone never run the race or rho", () => {
    const log = logSpies();
    let shedTicks = 0;
    for (const [tunables, pictured] of [[S4_TUNABLES, true], [S4S_TUNABLES, false], [S4L_TUNABLES, false]] as const) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 30; i++) {
          const { state, calls } = build();
          const p = playStep4(state, pictured ? withPicture(state, calls) : calls, `isolation-s4-on-${i}`, tunables);
          // The rebuild runs once a tick in which a shed did not end in a sack (the design's order).
          const ticks = new Map<number, string[]>();
          for (const r of p.records) if (r.kind === "CONTEST") ticks.set(r.at.tick as number, [...(ticks.get(r.at.tick as number) ?? []), r.payload.band]);
          for (const bands of ticks.values()) if (!bands.includes("RUSHER_SACKS")) shedTicks += 1;
        }
      }
    }
    const on = named();
    for (const [name] of STEP4_SPY_TABLE) expect(on[name], name).toBeGreaterThan(0);
    expect(on["rebuiltTick"]).toBe(shedTicks);
    expect(log.qbHit).toHaveBeenCalled();
    expect(log.arrivalContest).toHaveBeenCalled();
    expect(log.throwBall.mock.calls.some((c) => c[4] !== undefined)).toBe(true);
    for (const spy of STEP4_SPIES) spy.mockClear();
    for (const tunables of [T_TUNABLES, S4C_TUNABLES]) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 30; i++) {
          const { state, calls } = build();
          playStep4(state, calls, `isolation-t-${i}`, tunables);
        }
      }
    }
    const t = named();
    for (const name of ["arrivalContest", "secondArrival", "contactFrom", "tiltOf", "contactSecondsOf", "rebuiltTick", "arrivedInGridOrder", "ContactBook"]) {
      expect(t[name], name).toBeGreaterThan(0);
    }
    expect(t["throwingHit"]).toBe(0);
    expect(t["rho"]).toBe(0);
  });
});

/**
 * ADR-089 step 5a, P-18 (plan §7.1): legacy, every set of steps 1 to 4 and kind T call no export
 * of `sim/cleanPocket.ts`, play (with and without a picture) and game; the s5 sets call every one.
 * P-18b at the engine's reach: an s4 bundle with the all-off block (same stamp) gives the s4
 * stream byte for byte, play and game.
 */
describe("ADR-089 step 5a: no rule set before step 5 runs a clean-pocket function (P-18)", () => {
  const named = (): Record<string, number> => Object.fromEntries(STEP5_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  const zero = (): Record<string, number> => Object.fromEntries(STEP5_SPY_TABLE.map(([name]) => [name, 0]));
  const pictured = (fixture: ReturnType<typeof buildGameFixture>) => ({
    ...fixture.inputs,
    callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) },
  });

  it("the module's exports are the eight the plan names, d23Pool added", () => {
    expect(STEP5_SPY_TABLE.map(([name]) => name)).toEqual([
      "bumpFor",
      "cleanExpiry",
      "d23Pool",
      "floorSecondsOf",
      "isScreen",
      "mustDecideNow",
      "resetAfterMove",
      "resolveCleanPick",
    ]);
  });

  it("legacy, every s1 to s3 set, S4, S4S, S4L, S4C, S4M and T call none of them, play (with and without a picture) and game", () => {
    const step4 = [S4_TUNABLES, S4S_TUNABLES, S4L_TUNABLES, S4C_TUNABLES, S4M_TUNABLES, T_TUNABLES];
    for (const { name, tunables } of [{ name: "default", tunables: DEFAULT_TUNABLES }, ...RULE_SETS, ...step4.map((t) => ({ name: t.engineRules?.name ?? "T", tunables: t }))]) {
      expect("cleanPocket" in tunables.pocket, name).toBe(false);
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 12; i++) {
          const { state, calls } = build();
          if (!isStep3(name) && tunables !== S4_TUNABLES) simulatePassPlay(state, calls, `isolation-s5-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-s5-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s5-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    for (const t of [S2_TUNABLES, S3_TUNABLES, S4_TUNABLES, S4S_TUNABLES, T_TUNABLES]) simulateGame(fixture.state, pictured(fixture), fixture.seed, t);
    expect(named()).toEqual(zero());
  });

  it("the spies are wired: the s5 sets call every one, play and game", () => {
    for (const [tunables, picture] of [[S5_TUNABLES, true], [S5S_TUNABLES, false], [S5L_TUNABLES, false], [onCleanBench(S5S_TUNABLES), false]] as const) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 15; i++) {
          const { state, calls } = build();
          simulatePassPlay(state, picture ? withPicture(state, calls) : calls, `isolation-s5-on-${i}`, tunables);
        }
      }
    }
    const plays = named();
    for (const [name] of STEP5_SPY_TABLE) expect(plays[name], name).toBeGreaterThan(0);
    for (const spy of STEP5_SPIES) spy.mockClear();
    const fixture = buildGameFixture({ seed: "isolation-s5-game" });
    simulateGame(fixture.state, pictured(fixture), fixture.seed, S5_TUNABLES);
    const game = named();
    for (const name of ["isScreen", "floorSecondsOf", "mustDecideNow", "cleanExpiry"]) expect(game[name], name).toBeGreaterThan(0);
  });

  it("P-18b (engine): an s4 bundle with the all-off block, same stamp, gives the s4 stream, play and game", () => {
    for (const [base, picture] of [[S4_TUNABLES, true], [S4S_TUNABLES, false], [S4L_TUNABLES, false]] as const) {
      const off = withCleanPocket(base, CLEAN_POCKET_OFF);
      expect(off.engineRules).toEqual(base.engineRules);
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const a = build();
          const b = build();
          const without = simulatePassPlay(a.state, picture ? withPicture(a.state, a.calls) : a.calls, `p18b-${fixture}-${i}`, base);
          const withOff = simulatePassPlay(b.state, picture ? withPicture(b.state, b.calls) : b.calls, `p18b-${fixture}-${i}`, off);
          expect(JSON.stringify(withOff.events), `p18b-${fixture}-${i}`).toBe(JSON.stringify(without.events));
        }
      }
    }
    // The all-off block is read (the spy proves the block reaches the checklist) and acts as today's count.
    expect(vi.mocked(cleanPocketModule.mustDecideNow).mock.calls.length).toBeGreaterThan(0);
    for (const name of ["isScreen", "floorSecondsOf", "d23Pool", "resolveCleanPick", "resetAfterMove", "bumpFor"]) expect(named()[name], name).toBe(0);
    const fixture = buildGameFixture({ seed: "isolation-p18b-game" });
    const inputs = pictured(fixture);
    const s4 = simulateGame(fixture.state, inputs, fixture.seed, S4_TUNABLES);
    const s4off = simulateGame(fixture.state, inputs, fixture.seed, withCleanPocket(S4_TUNABLES, CLEAN_POCKET_OFF));
    expect(JSON.stringify(s4off)).toBe(JSON.stringify(s4));
  });
});

/**
 * ADR-089 step 6, P-18 (step-6 plan §8.1): legacy, every set of steps 1 to 5a and kind T call no
 * export of `sim/outs.ts`, play (with and without a picture) and game; the block's parts call every
 * one, each part alone and the whole step together (every part on, the bundles' block). P-18b at the
 * engine's reach: an s5a bundle with the all-off block (same stamp) gives the s5a stream byte for
 * byte, play by play, and calls none of them.
 */
describe("ADR-089 step 6: no rule set before step 6 runs an outs function (P-18)", () => {
  const named = (): Record<string, number> => Object.fromEntries(STEP6_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  const zero = (): Record<string, number> => Object.fromEntries(STEP6_SPY_TABLE.map(([name]) => [name, 0]));
  const pictured = (fixture: ReturnType<typeof buildGameFixture>) => ({
    ...fixture.inputs,
    callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) },
  });
  /** The s5a shapes, each with the picture it needs. */
  const S5_SETS = [[S5_TUNABLES, true], [S5S_TUNABLES, false], [S5L_TUNABLES, false], [onCleanBench(S5S_TUNABLES), false]] as const;
  /** Blocks that between them reach every export: each part built so far, alone. */
  const PARTS = [
    outsParts({ throwawayRule: true }),
    outsParts({ scrambleStart: "EVERY_RUN" }),
    outsParts({ scrambleStart: "ZERO_GAIN_ONLY" }),
    outsParts({ escapeCap: { maxPerPlay: 1, whenSpent: "HOLD" } }),
    outsParts({ pursuit: { speedBaseline: 70, speedDivisor: 5, mobilityDivisor: 10, mobilityCentering: 7 } }),
    outsParts({ noLateHorizonSack: true }),
    outsParts({ direction: true }),
    outsParts({ direction: true, sideCatch: { perLiveThreat: 10, perUnregistered: 15 } }),
    outsParts({ caughtAsContact: true, caughtSeen: "SEEN" }),
    outsParts({ drill: true }),
    outsParts({ direction: true, drill: true, drillBySide: true }),
    outsParts({ deadlinePick: { runMargin: 1 } }),
    outsParts({ failedScrambleSack: true }),
  ];

  it("the module's exports are the ones the parts name", () => {
    expect(STEP6_SPY_TABLE.map(([name]) => name)).toEqual([
      "breakSide",
      "cardSidesAtSnap",
      "caughtContestForm",
      "caughtEscapeContest",
      "caughtFactsOf",
      "caughtHitOf",
      "caughtShedDelaySeconds",
      "deadlineRanking",
      "drillDefenderOf",
      "drillGainOf",
      "drillOrder",
      "drillRepOf",
      "drillStepsOf",
      "escapeLeft",
      "escapeRollSpends",
      "escapeTermsOf",
      "horizonDeadline",
      "runsPastLastTick",
      "scrambleRunYards",
      "scrambleStartYards",
      "sideCatcherOf",
      "sideCatchOf",
      "spentBranch",
      "throwawayLegalInPocket",
    ]);
  });

  it("legacy, every s1 to s4 set, T and the s5a sets call none of them, play (with and without a picture) and game", () => {
    const step4 = [S4_TUNABLES, S4S_TUNABLES, S4L_TUNABLES, S4C_TUNABLES, S4M_TUNABLES, T_TUNABLES];
    const sets = [
      { name: "default", tunables: DEFAULT_TUNABLES },
      ...RULE_SETS,
      ...step4.map((t) => ({ name: t.engineRules?.name ?? "T", tunables: t })),
      ...S5_SETS.map(([t]) => ({ name: t.engineRules?.name ?? "s5", tunables: t })),
    ];
    for (const { name, tunables } of sets) {
      expect("outs" in tunables.pocket, name).toBe(false);
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const { state, calls } = build();
          if (!isStep3(name) && tunables !== S4_TUNABLES && tunables !== S5_TUNABLES) simulatePassPlay(state, calls, `isolation-s6-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-s6-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s6-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    for (const t of [S2_TUNABLES, S3_TUNABLES, S4_TUNABLES, T_TUNABLES, S5_TUNABLES, S5S_TUNABLES]) simulateGame(fixture.state, pictured(fixture), fixture.seed, t);
    expect(named()).toEqual(zero());
    expect(vi.mocked(loopPartnersAtSnap)).not.toHaveBeenCalled();
  });

  it("the spies are wired: the block's parts call every one", () => {
    for (const block of PARTS) {
      for (const [tunables, picture] of S5_SETS) {
        for (const [, build] of PASS_FIXTURES) {
          for (let i = 0; i < 15; i++) {
            const { state, calls } = build();
            playS6(state, picture ? withPicture(state, calls) : calls, `isolation-s6-on-${i}`, withOuts(tunables, block));
          }
        }
      }
    }
    const plays = named();
    for (const [name] of STEP6_SPY_TABLE) expect(plays[name], name).toBeGreaterThan(0);
    expect(vi.mocked(loopPartnersAtSnap)).toHaveBeenCalled();
  });

  it("the whole step together, every part on with the recommended answers, calls every one", () => {
    // The fronts give the caught escape's shed (`caughtShedDelaySeconds`), which the pass fixtures alone seldom reach.
    const fronts = [{ extras: 2 }, { extras: 2, extraSides: ["LEFT", "UNSIDED"] }] as const;
    for (const [tunables, picture] of S5_SETS) {
      const t = withOuts(tunables, OUTS_FILED);
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 15; i++) {
          const { state, calls } = build();
          playS6(state, picture ? withPicture(state, calls) : calls, `isolation-s6-whole-${i}`, t);
        }
      }
      for (const options of fronts) {
        for (let i = 0; i < 40; i++) {
          const f = frontWithPicture(options);
          playS6(f.scenario.state, f.calls, `isolation-s6-whole-front-${i}`, t);
        }
      }
    }
    const plays = named();
    for (const [name] of STEP6_SPY_TABLE) expect(plays[name], name).toBeGreaterThan(0);
  });

  it("P-18b (engine): an s5a bundle with the all-off block, same stamp, gives the s5a stream play by play and calls none", () => {
    for (const [base, picture] of S5_SETS) {
      const off = withOuts(base, OUTS_OFF);
      expect(off.engineRules).toEqual(base.engineRules);
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const a = build();
          const b = build();
          const without = simulatePassPlay(a.state, picture ? withPicture(a.state, a.calls) : a.calls, `p18b-s6-${fixture}-${i}`, base);
          const withOff = playS6(b.state, picture ? withPicture(b.state, b.calls) : b.calls, `p18b-s6-${fixture}-${i}`, off);
          expect(JSON.stringify(withOff.events), `p18b-s6-${fixture}-${i}`).toBe(JSON.stringify(without.events));
          expect(withOff.records).toEqual([]);
        }
      }
    }
    expect(named()).toEqual(zero());
    expect(vi.mocked(loopPartnersAtSnap)).not.toHaveBeenCalled();
  });
});

/**
 * ADR-089 step 7 (P-18; step-7 plan §8.1): no rule set before step 7 reaches the sight module.
 */
describe("ADR-089 step 7: no rule set before step 7 runs a sight function (P-18)", () => {
  const ALL = [...STEP7_SPY_TABLE, ...STEP7_INNER_SPY_TABLE, ...STEP7_L_SPY_TABLE];
  const named = (): Record<string, number> => Object.fromEntries(ALL.map(([name, f]) => [name, vi.mocked(f as unknown as (...args: never[]) => unknown).mock.calls.length]));
  const zero = (): Record<string, number> => Object.fromEntries(ALL.map(([name]) => [name, 0]));
  const pictured = (fixture: ReturnType<typeof buildGameFixture>) => ({
    ...fixture.inputs,
    callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) },
  });

  it("the module's function exports are plans 2.1's to 2.9's, and the pass play reads twenty-five of them, with the dodge's contest beside them; every one but the refusal's error class is wrapped (dice-3)", () => {
    const fns = Object.entries(sightModule as Record<string, unknown>).flatMap(([name, f]) => (typeof f === "function" ? [name] : [])).sort((a, b) => a.localeCompare(b));
    expect(fns).toEqual([
      "afterMoves",
      "alarmMomentOf",
      "assertStep7Built",
      "closenessTerm",
      "contactSidestepAppeal",
      "contactThrowawayOpen",
      "d36Order",
      "dodgeDelaySeconds",
      "drawLook",
      "drawOneRoll",
      "holdAppealUnderSigns",
      "lookBand",
      "lookMarginAt",
      "lookPointOf",
      "lookRng",
      "mustActSetter",
      "oneRollBand",
      "oneRollMarginAt",
      "pushRegisteredOnL",
      "pushRegistrationTick",
      "rankApproachTable",
      "rankCleanSlide",
      "rankContactChoice",
      "rankWithSidestep",
      "rankWithSlide",
      "remainingTenths",
      "routeSideOf",
      "sidestepOpen",
      "SightBook",
      "sightReadsOf",
      "slideDelaySeconds",
      "slideOpen",
      "slideOwedAtCreation",
      "slideOwedBeforeFirstWin",
      "slideSooner",
      "Step7PartNotBuiltError",
      "stepUpDelayed",
      "stepUpDelaySeconds",
      "stepUpNextTick",
      "stepUpWalkOf",
    ]);
    expect(STEP7_SPY_TABLE.map(([name]) => name).sort((a, b) => a.localeCompare(b))).toEqual([
      "afterMoves",
      "assertStep7Built",
      "contactSidestepAppeal",
      "contactThrowawayOpen",
      "dodgeContest",
      "dodgeDelaySeconds",
      "holdAppealUnderSigns",
      "mustActSetter",
      "pushRegistrationTick",
      "rankApproachTable",
      "rankCleanSlide",
      "rankContactChoice",
      "rankWithSidestep",
      "rankWithSlide",
      "routeSideOf",
      "sidestepOpen",
      "SightBook",
      "sightReadsOf",
      "slideDelaySeconds",
      "slideOpen",
      "slideOwedAtCreation",
      "slideSooner",
      "stepUpDelayed",
      "stepUpDelaySeconds",
      "stepUpNextTick",
      "stepUpWalkOf",
    ]);
    const wrapped = [...STEP7_SPY_TABLE.map(([name]) => name).filter((name) => name !== "dodgeContest"), ...STEP7_INNER_SPY_TABLE.map(([name]) => name), ...STEP7_L_SPY_TABLE.map(([name]) => name)];
    expect(wrapped.sort((a, b) => a.localeCompare(b))).toEqual(fns.filter((name) => name !== "Step7PartNotBuiltError"));
  });

  it("legacy, every s1 to s6 set and T call none of them, play (with and without a picture) and game", () => {
    const sets = [
      { name: "default", tunables: DEFAULT_TUNABLES },
      ...RULE_SETS,
      ...[S4_TUNABLES, S4S_TUNABLES, S4L_TUNABLES, S4C_TUNABLES, S4M_TUNABLES, T_TUNABLES].map((t) => ({ name: t.engineRules?.name ?? "T", tunables: t })),
      ...[S5_TUNABLES, S5S_TUNABLES, S5L_TUNABLES, onCleanBench(S5S_TUNABLES)].map((t) => ({ name: t.engineRules?.name ?? "s5", tunables: t })),
      ...[S6_TUNABLES, S6S_TUNABLES, S6L_TUNABLES].map((t) => ({ name: t.engineRules?.name ?? "s6", tunables: t })),
    ];
    for (const { name, tunables } of sets) {
      expect("sight" in tunables.pocket || "feel" in tunables.pocket, name).toBe(false);
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 8; i++) {
          const { state, calls } = build();
          if (!isStep3(name) && tunables !== S4_TUNABLES && tunables !== S5_TUNABLES && tunables !== S6_TUNABLES) simulatePassPlay(state, calls, `isolation-s7-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-s7-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-s7-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    for (const t of [S2_TUNABLES, S3_TUNABLES, S4_TUNABLES, T_TUNABLES, S5_TUNABLES, S6_TUNABLES, S6S_TUNABLES]) simulateGame(fixture.state, pictured(fixture), fixture.seed, t);
    expect(named()).toEqual(zero());
  });

  it("the all-off block (an empty sight block, the feel at the truth) calls none of them and plays step 6's stream", () => {
    let plays = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 10; i++) {
        const a = build();
        const b = build();
        const seed = `p18c-s7-${fixture}-${i}`;
        const without = simulatePassPlay(a.state, a.calls, seed, S7W_TUNABLES);
        const withOff = simulatePassPlay(b.state, b.calls, seed, ALL_OFF_S7_TUNABLES);
        expect(JSON.stringify(withOff.events), seed).toBe(JSON.stringify(without.events));
        plays += 1;
      }
    }
    expect(plays).toBe(PASS_FIXTURES.length * 10);
    expect(named()).toEqual(zero());
  });

  it("the spies are wired: arm J1's block calls 2.1's and 2.2's four (the bull rusher's registration reads his window; the readers read his sight each tick in the pocket), arm J2's the alarm's three, arm J3's the sidestep's four, arm J4's block with the slide's trees the slide's six (and the owed rule at none of its slides; J2RW's block reads it at the bull rusher's alarm before his beat), arm J5's the step-up's four (the next tick under the looks at a hard target), arm J6's the contact choice's two (and SIDESTEP's appeal at contact beside the sidestep), arm J7's the signs' one (today's STAND_IN at must act), arm J10's block one book a play, its readers and its parts", () => {
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        playS7(state, withDeclaredAlignments(state, calls, J1_TUNABLES), `isolation-s7-on-${i}`, J1_TUNABLES);
      }
    }
    const SIDESTEP = ["sidestepOpen", "dodgeDelaySeconds", "rankWithSidestep", "dodgeContest"];
    const SLIDE = ["slideOpen", "slideDelaySeconds", "slideOwedAtCreation", "rankWithSlide", "rankCleanSlide", "slideSooner", "routeSideOf"];
    const STEP_UP = ["stepUpDelaySeconds", "stepUpWalkOf", "stepUpDelayed", "stepUpNextTick"];
    const CONTACT = ["rankContactChoice", "contactThrowawayOpen", "contactSidestepAppeal"];
    const SIGNS = ["holdAppealUnderSigns"];
    const looks = named();
    for (const name of ["assertStep7Built", "SightBook", "pushRegistrationTick", "sightReadsOf"]) expect(looks[name], name).toBeGreaterThan(0);
    // J1 carries no alarm, no sidestep, no slide and no sizing: no table, no setter's table, no list after an alarm's
    // moves, no dodge, no slide, no sized walk.
    for (const name of ["rankApproachTable", "mustActSetter", "afterMoves", ...SIDESTEP, ...SLIDE, ...STEP_UP, ...CONTACT, ...SIGNS]) expect(looks[name], name).toBe(0);
    // J2 on H0's tree (it needs the picture): the table at each alarm and at must act, must act's setter, the list after an alarm's moves.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J2_TUNABLES), `isolation-s7-alarm-${i}`, J2_TUNABLES);
      }
    }
    const plays = named();
    for (const [name] of STEP7_SPY_TABLE) {
      if (SIDESTEP.includes(name) || SLIDE.includes(name) || STEP_UP.includes(name) || CONTACT.includes(name) || SIGNS.includes(name)) expect(plays[name], name).toBe(0);
      else expect(plays[name], name).toBeGreaterThan(name === "pushRegistrationTick" || name === "sightReadsOf" ? 0 : looks[name]!);
    }
    // J3 on H0's tree: the window at must act, must act's list with SIDESTEP, the contest, and a won dodge's delay.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J3_TUNABLES), `isolation-s7-sidestep-${i}`, J3_TUNABLES);
      }
    }
    const dodged = named();
    for (const name of SIDESTEP) expect(dodged[name], name).toBeGreaterThan(0);
    // J3 has no alarm: the setter is read at must act, and no alarm's table or list; and no slide.
    expect(dodged["mustActSetter"]).toBeGreaterThan(plays["mustActSetter"]!);
    for (const name of ["rankApproachTable", "afterMoves"]) expect(dodged[name], name).toBe(plays[name]);
    for (const name of [...SLIDE, ...STEP_UP, ...CONTACT, ...SIGNS]) expect(dodged[name], name).toBe(0);
    // J4 on H0's tree, alone and with no climbs (the clean slide): the window, the delay at must act, must act's list
    // with SLIDE_POCKET, the clean slide's list. J4 carries no sidestep, no looks and no tie: no dodge, no man
    // brought sooner, no first read's side.
    // The tunables' type holds the literal 2 (they are `as const`); 0 is a test value, hence the cast.
    const noClimbs = (t: Tunables): Tunables => ({ ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, maxPerPlay: 0 } } }) as unknown as Tunables;
    for (const t of [J4_TUNABLES, noClimbs(J4_TUNABLES)]) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 30; i++) {
          const { state, calls } = build();
          const pictured = withPicture(state, calls);
          playS7(state, withDeclaredAlignments(state, pictured, t), `isolation-s7-slide-${i}`, t);
        }
      }
    }
    const slid = named();
    for (const name of ["slideOpen", "slideDelaySeconds", "rankWithSlide", "rankCleanSlide"]) expect(slid[name], name).toBeGreaterThan(0);
    // R10's slide-1: the owed rule is read only at a slide off a man with no live threat; J4 has no alarm, so each of
    // its slides is at must act, off the setter, whose threat is live, or clean, off no man.
    expect(slid["slideOwedAtCreation"]).toBe(0);
    for (const name of ["slideSooner", "routeSideOf", ...SIDESTEP, ...STEP_UP, ...CONTACT, ...SIGNS]) expect(slid[name], name).toBe(dodged[name]);
    // The tie block (the alarm, the sidestep and the slide with D15's tie) reads his first read's side once a play.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        const t = withStep7(S7_TUNABLES, { sight: SIGHT_SLIDE_TIE });
        playS7(state, withDeclaredAlignments(state, pictured, t), `isolation-s7-tie-${i}`, t);
      }
    }
    const tied = named();
    expect(tied["routeSideOf"]).toBe(slid["routeSideOf"]! + PASS_FIXTURES.length * 30);
    expect(tied["slideSooner"]).toBe(slid["slideSooner"]);
    // The looks at a hard target with the slide and no climbs bring a man sooner (seeds until one does:
    // slide-sooner is rare, and with pocketSlide.test.ts's seeds the first on the front fixture is
    // slide-sooner-82, MEASURED). The trait's half second goes back on the base seconds
    // (`withTraitSecondsBack`, a test value), as in pocketSlide.test.ts: 2.8 leaves the trait's budget
    // term out under the looks, and without it none of these 300 seeds brings a man sooner (MEASURED, part-2.8.md).
    const hard = withTraitSecondsBack(noClimbs(withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_LOOKS_SLIDE, registration: { ...LOOKS_FILED, target: 100 } } })));
    const sided = PASS_FIXTURES.filter(([name]) => name.startsWith("front") || name.startsWith("lopsided rush"));
    for (let i = 0; i < 300 && vi.mocked(slideSooner).mock.calls.length === 0; i++) {
      for (const [, build] of sided) {
        const { state, calls } = build();
        playS7(state, withDeclaredAlignments(state, calls, hard), `slide-sooner-${i}`, hard);
      }
    }
    const sooner = named();
    expect(sooner["slideSooner"]).toBeGreaterThan(0);
    expect(sooner["routeSideOf"]).toBe(tied["routeSideOf"]);
    for (const name of [...STEP_UP, ...CONTACT, ...SIGNS]) expect(sooner[name], name).toBe(0);
    // J5 on H0's tree: the size once a play (the card's drop), the walk's table at each step-up for each man it reads,
    // a walked man's delay; J5 carries no registration that rolls, so every man counts as registered and none comes to
    // the next tick.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J5_TUNABLES), `isolation-s7-step-up-${i}`, J5_TUNABLES);
      }
    }
    const sized = named();
    expect(sized["stepUpDelaySeconds"]).toBe(PASS_FIXTURES.length * 30);
    for (const name of ["stepUpWalkOf", "stepUpDelayed"]) expect(sized[name], name).toBeGreaterThan(0);
    expect(sized["stepUpNextTick"]).toBe(0);
    for (const name of [...SIDESTEP, ...SLIDE, ...CONTACT, ...SIGNS]) expect(sized[name], name).toBe(sooner[name]);
    // The looks at a hard target with the sizing on the shape-S test tree, S7W, which reads the INTERIOR lane (its
    // climb lane by alignment): a THROUGH man no look has registered comes to the next tick (seeds until one does:
    // with pocketStepUp.test.ts's seeds the first is the scrambler's step-up-18, and on H0's tree none in 40 seeds a
    // fixture, MEASURED).
    const hardStepUp = withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_LOOKS_STEP_UP, registration: { ...LOOKS_FILED, target: 100 } } });
    for (let i = 0; i < 300 && vi.mocked(stepUpNextTick).mock.calls.length === 0; i++) {
      for (const [, build] of PASS_FIXTURES) {
        const { state, calls } = build();
        playS7(state, withDeclaredAlignments(state, calls, hardStepUp), `step-up-${i}`, hardStepUp);
      }
    }
    expect(named()["stepUpNextTick"]).toBeGreaterThan(0);
    const stepped = named();
    for (const name of [...CONTACT, ...SIGNS]) expect(stepped[name], name).toBe(0);
    // J6 on H0's tree: at each man with a choice at the contact site, THROWAWAY's rule and the list; J6 carries no
    // sidestep, so no SIDESTEP's appeal, and no part before it is read at contact.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J6_TUNABLES), `isolation-s7-contact-${i}`, J6_TUNABLES);
      }
    }
    const chosen = named();
    expect(chosen["rankContactChoice"]).toBeGreaterThan(0);
    expect(chosen["contactThrowawayOpen"]).toBe(chosen["rankContactChoice"]);
    expect(chosen["contactSidestepAppeal"]).toBe(0);
    for (const name of [...SIDESTEP, ...SLIDE, ...STEP_UP, ...SIGNS]) expect(chosen[name], name).toBe(stepped[name]);
    // The choice beside the sidestep on the shape-S test tree: SIDESTEP's appeal at contact where 2.4's eligibility
    // holds (seeds until one does: a man is mostly dodged at must act before he arrives; with
    // pocketContactChoice.test.ts's seeds the first is contact-20, MEASURED).
    const besideSidestep = withStep7(S7W_TUNABLES, { sight: { sidestep: SIDESTEP_FILED, contactChoice: CONTACT_CHOICE_FILED } });
    for (let i = 0; i < 300 && vi.mocked(contactSidestepAppeal).mock.calls.length === 0; i++) {
      for (const [, build] of PASS_FIXTURES) {
        const { state, calls } = build();
        playS7(state, withDeclaredAlignments(state, calls, besideSidestep), `contact-${i}`, besideSidestep);
      }
    }
    const appealed = named();
    expect(appealed["contactSidestepAppeal"]).toBeGreaterThan(0);
    expect(appealed["rankContactChoice"]).toBeGreaterThan(chosen["rankContactChoice"]!);
    expect(appealed["holdAppealUnderSigns"]).toBe(0);
    // J7 on H0's tree (the signs alone): today's STAND_IN without the poise term at each must act's own list;
    // J7 carries no book, no alarm and no later part, so nothing else is read but the gate.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J7_TUNABLES), `isolation-s7-signs-${i}`, J7_TUNABLES);
      }
    }
    const signed = named();
    expect(signed["holdAppealUnderSigns"]).toBeGreaterThan(0);
    expect(signed["assertStep7Built"]).toBe(appealed["assertStep7Built"]! + PASS_FIXTURES.length * 30);
    for (const [name] of STEP7_SPY_TABLE) {
      if (name !== "holdAppealUnderSigns" && name !== "assertStep7Built") expect(signed[name], name).toBe(appealed[name]);
    }
    // J10 on H0's tree (the one roll under every first-half part): the gate and one book a play (the one roll inside
    // it), the readers each tick in the pocket, and the parts it carries as they read under the looks.
    for (const [, build] of PASS_FIXTURES) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const pictured = withPicture(state, calls);
        playS7(state, withDeclaredAlignments(state, pictured, J10_H0_TUNABLES), `isolation-s7-one-roll-${i}`, J10_H0_TUNABLES);
      }
    }
    const rolled = named();
    for (const name of ["assertStep7Built", "SightBook"]) expect(rolled[name], name).toBe(signed[name]! + PASS_FIXTURES.length * 30);
    for (const name of ["sightReadsOf", "rankApproachTable", "mustActSetter", "stepUpDelaySeconds", "rankContactChoice"]) {
      expect(rolled[name], name).toBeGreaterThan(signed[name]!);
    }
    // R10's slide-1: J2RW's block on the bull rush (no picture) sounds his alarm at his push window, before his beat,
    // so a slide there is off a man with no threat yet and reads the owed rule (seeds until one does: on
    // pocketSlide.test.ts's bull seeds the first is slide-bull-86, and J10's block above met one too, each owed;
    // MEASURED 2026-12-03, logs/part-half-checks-again/third/p18-a3.log).
    for (let i = 0; i < 400 && vi.mocked(slideOwedAtCreation).mock.calls.length === rolled["slideOwedAtCreation"]; i++) {
      const { state, calls } = buildBullRushScenario();
      playS7(state, withDeclaredAlignments(state, calls, J2RWW_TUNABLES), `slide-bull-${i}`, J2RWW_TUNABLES);
    }
    expect(named()["slideOwedAtCreation"]).toBeGreaterThan(rolled["slideOwedAtCreation"]!);
  });

  it("twelve function exports the pass play never calls (dice-3, walled-1): the nine the book calls are reached through it and their work is counted from the play (each look record one drawLook, each one-roll record one drawOneRoll with oneRollBand's band for its margin, each :alarm CHECK an alarm the book timed and listed); the three restatements (lookMarginAt, lookPointOf, oneRollMarginAt) are called by no source", () => {
    let looks = 0;
    let rolls = 0;
    let alarms = 0;
    const oneRolls: { readonly registration: OneRollRegistration; readonly margin: number; readonly band: string }[] = [];
    // J1 (the looks, on the shape-S test tree), J2 (the alarm under FIRST_LOOK, on H0's tree) and J10 on H0's tree (the
    // one roll).
    const trees = [
      [J1_TUNABLES, false],
      [J2_TUNABLES, true],
      [J10_H0_TUNABLES, true],
    ] as const;
    for (const [tunables, picture] of trees) {
      const registration = tunables.pocket.sight?.registration;
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const { state, calls } = build();
          const played = picture ? withPicture(state, calls) : calls;
          const play = playS7(state, withDeclaredAlignments(state, played, tunables), `isolation-s7-inner-${fixture}-${i}`, tunables);
          for (const r of play.records) {
            if (r.kind !== "pocketSense") continue;
            if (registration?.kind === "ONE_ROLL") {
              rolls += 1;
              oneRolls.push({ registration, margin: r.payload.margin, band: r.payload.band });
            } else looks += 1;
          }
          for (const e of play.events) if (e.event.type === "CHECK" && e.event.payload.roll?.rngLabel.endsWith(":alarm") === true) alarms += 1;
        }
      }
    }
    const counted = named();
    expect(counted["SightBook"]).toBeGreaterThan(0);
    for (const [name] of STEP7_INNER_SPY_TABLE) expect(counted[name], name).toBe(0);
    // Each one-roll record's band is oneRollBand's for its margin under its tree's own registration (called here, by
    // the test, after the count).
    for (const r of oneRolls) expect(oneRollBand(r.registration, r.margin)).toBe(r.band);
    // MEASURED on these seeds at 376928a: 390 books (one a play), 30 look records, 31 one-roll records (25 EARLY, 4
    // LATE, 2 MISSED) and 26 `:alarm` CHECKs.
    expect(looks).toBeGreaterThan(0);
    expect(rolls).toBeGreaterThan(0);
    expect(alarms).toBeGreaterThan(0);
  });
});

describe("ADR-089 step 7, 2.12: no rule set without his guess runs a feel function (P-18)", () => {
  const named = (): Record<string, number> => Object.fromEntries(FEEL_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  const zero = (): Record<string, number> => Object.fromEntries(FEEL_SPY_TABLE.map(([name]) => [name, 0]));
  const hemmedNamed = (): Record<string, number> => Object.fromEntries(HEMMED_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  const hemmedZero = (): Record<string, number> => Object.fromEntries(HEMMED_SPY_TABLE.map(([name]) => [name, 0]));
  const pictured = (fixture: ReturnType<typeof buildGameFixture>) => ({
    ...fixture.inputs,
    callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) },
  });
  /** J0's block on H0's tree (it needs the picture). */
  const H0_J0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });

  it("the module's function exports are plan 2.12's twenty and 2.13's seven, every one wrapped, and the pass play reads ten of them: nine of 2.12's and, of 2.13's, boxFeelAt alone", () => {
    expect(FEEL_SPY_TABLE.map(([name]) => name)).toEqual([
      "boxBand",
      "boxDialsOf",
      "boxFeelAt",
      "boxLineTwentieths",
      "boxRatingAttr",
      "boxRng",
      "drawBoxFeel",
      "drawFeel",
      "feelBand",
      "feelRng",
      "floorDiv100",
      "guessDialsOf",
      "guessesWithin",
      "guessKey",
      "guessOrderKey",
      "guessProduct",
      "guessRuleOf",
      "guessTenths",
      "guessWithin",
      "missAt",
      "missSizeAt",
      "mustActByGuess",
      "mustActSetterByGuess",
      "nearestByGuess",
      "roundHalfAway",
      "trueTenths",
      "wholeTenths",
    ]);
    for (const [name, f] of FEEL_SPY_TABLE) expect(vi.isMockFunction(f), name).toBe(true);
    for (const name of FEEL_READ) expect(FEEL_SPY_TABLE.some(([n]) => n === name), name).toBe(true);
    expect(FEEL_READ).toHaveLength(10);
    for (const name of BOX_FEEL_FUNCTIONS) {
      expect(FEEL_SPY_TABLE.some(([n]) => n === name), name).toBe(true);
      expect(FEEL_READ.includes(name), name).toBe(name === "boxFeelAt");
    }
  });

  it("legacy, every s1 to s6 set, T, the all-off block and the whole first half (J0 and J10 on both trees, J1 to J7, J0 with the feel at the truth) call none of them, nor any of the hemmed-in module's three, play (with and without a picture) and game, and hand applyPlayOutcome no enforcement", () => {
    const sets = [
      { name: "default", tunables: DEFAULT_TUNABLES },
      ...RULE_SETS,
      ...[S4_TUNABLES, S4S_TUNABLES, S4L_TUNABLES, S4C_TUNABLES, S4M_TUNABLES, T_TUNABLES].map((t) => ({ name: t.engineRules?.name ?? "T", tunables: t })),
      ...[S5_TUNABLES, S5S_TUNABLES, S5L_TUNABLES, onCleanBench(S5S_TUNABLES)].map((t) => ({ name: t.engineRules?.name ?? "s5", tunables: t })),
      ...[S6_TUNABLES, S6S_TUNABLES, S6L_TUNABLES].map((t) => ({ name: t.engineRules?.name ?? "s6", tunables: t })),
    ];
    for (const { name, tunables } of sets) {
      expect("feel" in tunables.pocket, name).toBe(false);
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 8; i++) {
          const { state, calls } = build();
          if (!isStep3(name) && tunables !== S4_TUNABLES && tunables !== S5_TUNABLES && tunables !== S6_TUNABLES) simulatePassPlay(state, calls, `isolation-feel-${i}`, tunables);
          simulatePassPlay(state, withPicture(state, calls), `isolation-feel-${i}`, tunables);
        }
      }
    }
    const fixture = buildGameFixture({ seed: "isolation-feel-game" });
    simulateGame(fixture.state, fixture.inputs, fixture.seed);
    for (const t of [S2_TUNABLES, S3_TUNABLES, S4_TUNABLES, T_TUNABLES, S5_TUNABLES, S6_TUNABLES, S6S_TUNABLES]) simulateGame(fixture.state, pictured(fixture), fixture.seed, t);
    expect(named()).toEqual(zero());
    expect(hemmedNamed()).toEqual(hemmedZero());
    expect(groundingNamed()).toEqual(groundingZero());
    // The enforcement's one owner ran, and was handed none (P-18, the feel-checks stage).
    const handedBefore = enforcementsHanded();
    expect(handedBefore.length).toBeGreaterThan(0);
    expect(handedBefore.filter((x) => x !== undefined)).toEqual([]);
    // The all-off block and the whole first half, each through the seam with step 7's petitions (H0's tree needs the picture).
    const firstHalf: readonly (readonly [Tunables, boolean])[] = [
      [ALL_OFF_S7_TUNABLES, false],
      [J0_TUNABLES, false],
      [withStep7(J0_TUNABLES, { feel: FEEL_TRUTH }), false],
      [H0_J0, true],
      [J1_TUNABLES, false],
      [J2_TUNABLES, true],
      [J3_TUNABLES, true],
      [J4_TUNABLES, true],
      [J5_TUNABLES, true],
      [J6_TUNABLES, true],
      [J7_TUNABLES, true],
      [J10_TUNABLES, false],
      [J10_H0_TUNABLES, true],
    ];
    let plays = 0;
    for (const [tunables, picture] of firstHalf) {
      expect(tunables.pocket.feel?.guess ?? "TRUTH").toBe("TRUTH");
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 4; i++) {
          const { state, calls } = build();
          const played = picture ? withPicture(state, calls) : calls;
          playS7(state, withDeclaredAlignments(state, played, tunables), `isolation-feel-first-half-${fixture}-${i}`, tunables);
          plays += 1;
        }
      }
    }
    expect(plays).toBe(firstHalf.length * PASS_FIXTURES.length * 4);
    expect(named()).toEqual(zero());
    expect(hemmedNamed()).toEqual(hemmedZero());
    expect(groundingNamed()).toEqual(groundingZero());
    // One call a play, each handed no enforcement.
    const handedFirstHalf = enforcementsHanded(handedBefore.length);
    expect(handedFirstHalf).toHaveLength(plays);
    expect(handedFirstHalf.filter((x) => x !== undefined)).toEqual([]);
  });

  it("the spies are wired: his guess on both trees, at both tick readings, reads the nine (the dials and the book's rule once a play, one draw a :feel record, must act's setter, the window and its bound, D36's order, D15's NEAREST, and must act's part on H0's tree only, the shape-S test tree's must act being step 1's status); the other eleven are reached only inside the module, their work counted from the play, and 2.13's seven and the hemmed-in module's three by no play, nor is applyPlayOutcome handed an enforcement", () => {
    const arms = [
      { name: "JF1 on the shape-S test tree", tunables: JF1_TUNABLES, picture: false, mustActPart: false },
      { name: "JF1 on the shape-S test tree, AT_MOST_HALF", tunables: withStep7(J0_TUNABLES, { feel: FEEL_GUESS_HALF }), picture: false, mustActPart: false },
      { name: "J0's block with his guess on H0's tree", tunables: withStep7(H0_J0, { feel: FEEL_GUESS }), picture: true, mustActPart: true },
      { name: "J0's block with his guess on H0's tree, AT_MOST_HALF", tunables: withStep7(H0_J0, { feel: FEEL_GUESS_HALF }), picture: true, mustActPart: true },
    ];
    const feels: { readonly rating: number; readonly face: number; readonly margin: number; readonly band: string }[] = [];
    for (const { name, tunables, picture, mustActPart } of arms) {
      const before = named();
      let plays = 0;
      let drawn = 0;
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const { state, calls } = build();
          const played = picture ? withPicture(state, calls) : calls;
          const play = playS7(state, withDeclaredAlignments(state, played, tunables), `isolation-s7-feel-${fixture}-${i}`, tunables);
          const rating = getAttr(state.players[String(state.quarterback)]!.attributes.values, ATTR.pocketFeel);
          for (const r of play.records) {
            if (r.kind !== "pocketFeel") continue;
            drawn += 1;
            feels.push({ rating, face: r.payload.roll.raw, margin: r.payload.margin, band: r.payload.band });
          }
          plays += 1;
        }
      }
      const after = named();
      const calls = (n: string): number => after[n]! - before[n]!;
      expect(calls("guessDialsOf"), name).toBe(plays);
      expect(calls("guessRuleOf"), name).toBe(plays);
      expect(calls("drawFeel"), name).toBe(drawn);
      for (const n of ["mustActSetterByGuess", "guessesWithin", "wholeTenths", "guessOrderKey", "nearestByGuess"]) expect(calls(n), `${name}: ${n}`).toBeGreaterThan(0);
      if (mustActPart) expect(calls("mustActByGuess"), name).toBeGreaterThan(0);
      else expect(calls("mustActByGuess"), name).toBe(0);
      for (const [n] of FEEL_SPY_TABLE) if (!FEEL_READ.includes(n)) expect(calls(n), `${name}: ${n}`).toBe(0);
      for (const n of BOX_FEEL_FUNCTIONS) expect(calls(n), `${name}: ${n}`).toBe(0);
    }
    expect(hemmedNamed()).toEqual(hemmedZero());
    expect(groundingNamed()).toEqual(groundingZero());
    // Nor is applyPlayOutcome handed an enforcement on any of these plays (one call a play).
    expect(enforcementsHanded()).toHaveLength(arms.length * PASS_FIXTURES.length * 10);
    expect(enforcementsHanded().filter((x) => x !== undefined)).toEqual([]);
    // Called here, by the test, after the count: each :feel record's margin is missAt's for his pocketFeel and its
    // face, its band feelBand's.
    for (const f of feels) {
      expect(missAt(FEEL_CURVE, f.rating, f.face)).toBe(f.margin);
      expect(feelBand(f.margin)).toBe(f.band);
    }
    // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.12/measure/p18-2/measure.log, its first four
    // lines): 142 `:feel` records; D36's order key read 4, 4, 2 and 2 times, arm by arm in the order above.
    expect(feels.length).toBeGreaterThan(70);
  });
});

describe("ADR-089 step 7, 2.13 and 2.14: his feel for the box and the hemmed-in pick, read only at the pick (P-18)", () => {
  const feelNamed = (): Record<string, number> => Object.fromEntries(FEEL_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  const hemmedNamed = (): Record<string, number> => Object.fromEntries(HEMMED_SPY_TABLE.map(([name, f]) => [name, vi.mocked(f).mock.calls.length]));
  /** J0's block on H0's tree (it needs the picture). */
  const H0_J0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
  /** JF2's block without the call (the grounding answer, plan §2.15, held in `pocketGrounding.test.ts`): his feel for the box under `boxRating`. */
  const jf2 = (boxRating: BoxRating): FeelTunables => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED });
  /** JFT's block without the call: the guess and his feel for the box at the truth, the hemmed-in pick. */
  const JFT_NO_CALL: FeelTunables = { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED };
  /** Ratings (test values) that rank LANE first on both lists: OUTSIDE LANE 65, THROWAWAY 58, DRILL 28; INSIDE LANE 65, DRILL 35, FORCE 25. */
  const LANE_FIRST = { decisionMaking: 30, pocketFeel: 90, discipline: 90 } as const;

  it("the hemmed-in module's function exports are three, hemmedRanking, hemmedRng and laneRunOpen, every one wrapped", () => {
    expect(HEMMED_SPY_TABLE.map(([name]) => name)).toEqual(["hemmedRanking", "hemmedRng", "laneRunOpen"]);
    for (const [name, f] of HEMMED_SPY_TABLE) expect(vi.isMockFunction(f), name).toBe(true);
  });

  it("JF at rest (no device), which carries the grounding call beside the hemmed-in pick (built since 2.15), plays: callGrounding, judgeCommittedFoul and the context's officiatingGameOf run once a FOUL, and the module's other exports, reached only inside it or by the game loop, at no call on their spies; applyPlayOutcome is handed an enforcement once an enforced flag", () => {
    let plays = 0;
    let called = 0;
    const enforced: unknown[] = [];
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 8; i++) {
        const { state, calls } = build();
        const { events } = playS7(state, withDeclaredAlignments(state, calls, JF_TUNABLES), `isolation-box-${fixture}-${i}`, JF_TUNABLES);
        called += events.filter((e) => e.event.type === "FOUL").length;
        enforced.push(...enforcedIn(events));
        plays += 1;
      }
    }
    expect(plays).toBe(8 * PASS_FIXTURES.length);
    // applyPlayOutcome, once a play, is handed an enforcement exactly for each PENALTY whose outcome is ENFORCED (none
    // on these seeds, MEASURED: no call on these 104 plays, step7/build/logs/part-feel-checks/checks-a/files-a.log:16).
    expect(enforcementsHanded()).toHaveLength(plays);
    expect(enforcementsHanded().filter((x) => x !== undefined)).toEqual(enforced);
    const named = groundingNamed();
    for (const name of ["callGrounding", "judgeCommittedFoul", "officiatingGameOf"]) expect(named[name], name).toBe(called);
    for (const [name, n] of Object.entries(named)) if (!["callGrounding", "judgeCommittedFoul", "officiatingGameOf"].includes(name)) expect(n, name).toBe(0);
    console.log(`2.15 P-18: JF on ${plays} plays, ${called} calls`);
  });

  it("JF with a wrong throwaway forced (R22 context-2: hemmedRanking answering THROWAWAY and throwawayLegalInPocket false at the pick, restored after): callGrounding, judgeCommittedFoul and officiatingGameOf run once a FOUL on its plays; in a game under JF the game loop's thunk builds the context once a FOUL and groundingAfterPlay runs once a scrimmage play; the module's other four, reached only inside it, at no call on their spies (their work is in the FOUL's yardLine, the PENALTY_OPTION and the PENALTY); applyPlayOutcome, once a scrimmage play, is handed the enforcement of the play's PENALTY when its outcome is ENFORCED and on every other play none", { timeout: 600_000 }, async () => {
    const SEEDS = 40;
    const CALLED = ["callGrounding", "judgeCommittedFoul", "officiatingGameOf"];
    const INNER = ["defaultGroundingOfficials", "groundingClock", "groundingOption", "groundingSpot"];
    const ranking = vi.mocked(hemmedModule.hemmedRanking);
    const legal = vi.mocked(outsModule.throwawayLegalInPocket);
    // The wrapped functions themselves, to answer through and to restore (an earlier test's restoreAllMocks leaves the
    // wrappers with no implementation of their own, each calling through to the function it wraps).
    const realRanking = (await vi.importActual<typeof import("../src/sim/hemmed.js")>("../src/sim/hemmed.js")).hemmedRanking;
    const realLegal = (await vi.importActual<typeof import("../src/sim/outs.js")>("../src/sim/outs.js")).throwawayLegalInPocket;
    // The pick's own reading of the in-pocket rule is the first after its ranking (sim/passPlay.ts, hemmedRespond's
    // THROWAWAY): that one answers false, every other reading is the rule's own.
    let armed = false;
    ranking.mockImplementation((...a: Parameters<typeof hemmedModule.hemmedRanking>) => {
      armed = true;
      return realRanking(...a).map((x) => ({ ...x, response: "THROWAWAY" as const }));
    });
    legal.mockImplementation((...a: Parameters<typeof outsModule.throwawayLegalInPocket>) => {
      if (!armed) return realLegal(...a);
      armed = false;
      return false;
    });
    try {
      const atStart = groundingNamed();
      let plays = 0;
      let playFouls = 0;
      let playEnforced = 0;
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS; i++) {
          armed = false;
          const { state, calls } = build();
          const from = vi.mocked(applyPlayOutcome).mock.calls.length;
          const { events } = playS7(state, withDeclaredAlignments(state, calls, JF_TUNABLES), `isolation-call-${fixture}-${i}`, JF_TUNABLES);
          playFouls += events.filter((e) => e.event.type === "FOUL").length;
          // One call of the enforcement's owner a play, handed the enforcement of the PENALTY enforced, or none.
          const handed = enforcementsHanded(from);
          const enforced = enforcedIn(events);
          expect(enforced.length, `${fixture} ${i}`).toBeLessThanOrEqual(1);
          expect(handed, `${fixture} ${i}`).toEqual([enforced[0]]);
          playEnforced += enforced.length;
          plays += 1;
        }
      }
      const afterPlays = groundingNamed();
      for (const name of CALLED) expect(afterPlays[name]! - atStart[name]!, name).toBe(playFouls);
      for (const name of [...INNER, "groundingAfterPlay"]) expect(afterPlays[name]! - atStart[name]!, name).toBe(0);
      // A game under JF through the play seam (a game takes no petitions): the first of up to six seeds whose game has
      // a FOUL; every game played is held.
      SEAM.under = { petitions: GRANTED_S7 };
      SEAM.on = true;
      let games = 0;
      let gameFouls = 0;
      let gameEnforced = 0;
      let snaps = 0;
      for (let g = 0; g < 6 && gameFouls === 0; g++) {
        armed = false;
        SEAM.snaps = 0;
        SEAM.withContext = 0;
        const before = groundingNamed();
        const from = vi.mocked(applyPlayOutcome).mock.calls.length;
        const fixture = buildGameFixture({ seed: `isolation-call-game-${g}` });
        const { events } = simulateGame(fixture.state, fixture.inputs, fixture.seed, JF_TUNABLES);
        const after = groundingNamed();
        const fouls = events.filter((e) => e.event.type === "FOUL").length;
        // The enforcement's owner once a scrimmage play (run and pass), handed the enforcement of each PENALTY enforced,
        // in the game's order, and on every other play none.
        const handed = enforcementsHanded(from);
        expect(handed, `game ${g}`).toHaveLength(SEAM.snaps);
        expect(handed.filter((x) => x !== undefined), `game ${g}`).toEqual(enforcedIn(events));
        gameEnforced = enforcedIn(events).length;
        for (const name of CALLED) expect(after[name]! - before[name]!, `game ${g}: ${name}`).toBe(fouls);
        for (const name of INNER) expect(after[name]! - before[name]!, `game ${g}: ${name}`).toBe(0);
        expect(after["groundingAfterPlay"]! - before["groundingAfterPlay"]!, `game ${g}`).toBe(SEAM.snaps);
        expect(SEAM.snaps, `game ${g}`).toBeGreaterThan(0);
        // Every snap carried the game loop's context, so a call built it through the thunk, never the play's default.
        expect(SEAM.withContext, `game ${g}`).toBe(SEAM.snaps);
        games += 1;
        gameFouls = fouls;
        snaps = SEAM.snaps;
      }
      console.log(`2.15 P-18 forced: JF on ${plays} plays, ${playFouls} calls; ${games} games, the last with ${snaps} scrimmage plays and ${gameFouls} calls`);
      console.log(`2.15 P-18 forced, the enforcement handed: ${playEnforced} on the plays; ${gameEnforced} in the last game`);
      // MEASURED (2026-12-06, step7/build/logs/part-feel-checks/measure/p18-call2/measure.log): 9 calls on the 520
      // plays; the first game's seed has none, the second's 1 in its 166 scrimmage plays.
      // MEASURED on the same seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/p18-enf-2/measure.log): the
      // enforcement handed on 8 of the 520 plays, beside their 9 calls (the rulebook takes every grounding flag, so a
      // call that hands none is a FOUL the officials do not flag), and on 1 play of the last game, beside its 1 call.
      expect(playFouls).toBeGreaterThan(0);
      expect(gameFouls).toBeGreaterThan(0);
      expect(playEnforced).toBeGreaterThan(0);
      expect(gameEnforced).toBeGreaterThan(0);
    } finally {
      SEAM.on = false;
      SEAM.under = undefined;
      ranking.mockImplementation(realRanking);
      legal.mockImplementation(realLegal);
    }
  });

  it("the spies are wired: on each hemmed-in tree boxFeelAt, hemmedRanking and hemmedRng are called once a pick and the box feel's inner six never, each box_feel record's target, band and rating being boxLineTwentieths', boxBand's and boxRatingAttr's; laneRunOpen only on a play whose pick took LANE, and on some of the plays rated to take it", { timeout: 300_000 }, () => {
    const SEEDS = 40;
    const trees: readonly { readonly name: string; readonly tunables: Tunables; readonly picture: boolean; readonly box: BoxRating | undefined; readonly ratings?: typeof LANE_FIRST }[] = [
      { name: "JF2 without the call, One rating, on the shape-S test tree", tunables: withStep7(J0_TUNABLES, { feel: jf2("POCKET_FEEL") }), picture: false, box: "POCKET_FEEL" },
      { name: "JF2 without the call, Two judgments, on the shape-S test tree", tunables: withStep7(J0_TUNABLES, { feel: jf2("AWARENESS") }), picture: false, box: "AWARENESS" },
      { name: "JFT without the call on the shape-S test tree", tunables: withStep7(J0_TUNABLES, { feel: JFT_NO_CALL }), picture: false, box: undefined },
      { name: "JF2 without the call, One rating, on H0's tree", tunables: withStep7(H0_J0, { feel: jf2("POCKET_FEEL") }), picture: true, box: "POCKET_FEEL" },
      { name: "JF2 without the call, One rating, on the shape-S test tree, rated LANE first", tunables: withStep7(J0_TUNABLES, { feel: jf2("POCKET_FEEL") }), picture: false, box: "POCKET_FEEL", ratings: LANE_FIRST },
    ];
    const LANE_TREE = trees[4]!.name;
    const boxes: { readonly box: BoxRating; readonly values: Record<string, number | undefined>; readonly face: number; readonly target: number; readonly band: string; readonly attrs: readonly unknown[] }[] = [];
    const picksOf = new Map<string, number>();
    const lanePicks = new Map<string, number>();
    const laneReads = new Map<string, number>();
    for (const tree of trees) {
      const take = new Map<string, number>(tree.tunables.pocketMovement.bands.map((b) => [b.label, b.takeRank]));
      let picks = 0;
      let records = 0;
      const before = { ...feelNamed(), ...hemmedNamed() };
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS; i++) {
          const built = build();
          const state = tree.ratings === undefined ? built.state : withQbRatings(built.state, tree.ratings);
          const played = tree.picture ? withPicture(state, built.calls) : built.calls;
          const where = `${tree.name} ${fixture} ${i}`;
          const ranked = vi.mocked(hemmedModule.hemmedRanking).mock.results.length;
          const read = vi.mocked(hemmedModule.laneRunOpen).mock.calls.length;
          const play = playS7(state, withDeclaredAlignments(state, played, tree.tunables), `isolation-s7-hemmed-${fixture}-${i}`, tree.tunables);
          const reads = vi.mocked(hemmedModule.laneRunOpen).mock.calls.length - read;
          const results = vi.mocked(hemmedModule.hemmedRanking).mock.results.slice(ranked);
          const picked = play.events.flatMap((e) => (e.event.type === "CHECK" && /:hemmed$/.test(e.event.payload.roll?.rngLabel ?? "") ? [e.event.payload] : []));
          expect(picked.length, where).toBeLessThanOrEqual(1);
          expect(results.length, where).toBe(picked.length);
          const pick = picked[0];
          if (pick === undefined) {
            expect(reads, where).toBe(0);
          } else {
            picks += 1;
            // The option the pick took: its band's rank (counted from 0, SOUND 0, RUSHED 1, PANICKED 2) on the
            // list the ranking returned to the play.
            const list = results[0]?.value as readonly HemmedAppeal[];
            const rank = take.get(pick.band ?? "");
            const option = rank === undefined ? undefined : list[rank]?.response;
            expect(option, where).toBeDefined();
            if (option === "LANE") {
              lanePicks.set(tree.name, (lanePicks.get(tree.name) ?? 0) + 1);
              laneReads.set(tree.name, (laneReads.get(tree.name) ?? 0) + reads);
            } else {
              expect(reads, where).toBe(0);
            }
          }
          const qb = state.players[String(state.quarterback)]!;
          for (const r of play.records) {
            if (r.kind !== "boxFeel") continue;
            records += 1;
            boxes.push({ box: tree.box!, values: qb.attributes.values, face: r.payload.roll.raw, target: r.payload.target, band: r.payload.band, attrs: r.payload.testsAttrs });
          }
        }
      }
      const after = { ...feelNamed(), ...hemmedNamed() };
      const calls = (n: string): number => after[n]! - before[n]!;
      expect(calls("boxFeelAt"), tree.name).toBe(picks);
      expect(calls("hemmedRanking"), tree.name).toBe(picks);
      expect(calls("hemmedRng"), tree.name).toBe(picks);
      for (const n of BOX_FEEL_FUNCTIONS) if (n !== "boxFeelAt") expect(calls(n), `${tree.name}: ${n}`).toBe(0);
      expect(records, tree.name).toBe(tree.box === undefined ? 0 : picks);
      picksOf.set(tree.name, picks);
    }
    // Called here, by the test, after the count: each box_feel record's target is the line in twentieths over 20 for
    // the rating its tackle-box answer names, its band the integer test's on its face, its rating that answer's.
    for (const b of boxes) {
      const attr = boxRatingAttr(b.box);
      const line = boxLineTwentieths(FEEL_CURVE, getAttr(b.values, attr));
      expect(b.attrs).toEqual([attr]);
      expect(b.target * 20).toBe(line);
      expect(b.band).toBe(boxBand(b.face, line));
    }
    // MEASURED on these seeds (2026-12-05, step7/build/logs/part-2.14/measure/p18-2/measure.log): 13 picks on each
    // of the five trees, 52 box_feel records (13 on each tree but JFT's), LANE taken by 1 pick on each of the first
    // four trees and by 12 of the 13 on the tree rated LANE first, where laneRunOpen was called 10 times.
    for (const { name } of trees) expect(picksOf.get(name) ?? 0, name).toBeGreaterThan(0);
    expect(lanePicks.get(LANE_TREE) ?? 0).toBeGreaterThan(0);
    expect(laneReads.get(LANE_TREE) ?? 0).toBeGreaterThan(0);
  });
});
