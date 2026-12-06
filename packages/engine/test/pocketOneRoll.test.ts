/**
 * ADR-089 step 7, PART 2.9 (step-7 plan §2.9; revision 2's sight, ADR:781-800; AM-4's information arm,
 * ADR:3121-3136; D20's moment, ADR:368): THE ONE ROLL, behind `pocket.sight` with the registration
 * ONE_ROLL (arm J10, information; `SIGHT_ONE_ROLL`, the one roll alone, is a test block). P13 is not
 * lifted, so every play here goes through the pass play's petitions argument (`playS7`, step 7's
 * petitions granted) and each roll goes to the step-7 recorder.
 *
 * 1. The roll as arithmetic: the margin restated from M7's constants (restated here, since the engine's
 *    tests import nothing of calibration's: awareness over 5, the pocketAwareness trait +10, the from
 *    term FRONT +20, SIDE 0, BEHIND -30, the late floor -30) at every awareness, trait, from-class, face
 *    and three targets, with no closeness term; the band's edges (0 EARLY, -1 and -30 LATE, -31
 *    MISSED); the EARLY share never falling as awareness rises, FRONT over SIDE over BEHIND, the trait
 *    never lowering it; X3 (A46): the CHECK reads his awareness, the trait and the from-class and
 *    nothing else (the call, its disguise and his other ratings permuted; his remaining time moves only
 *    the tenths the book reads); its named modifiers, a zero term left off.
 * 2. The book under ONE_ROLL, seam by seam: one roll a threat at its creation (the snap's, a line
 *    battle's or a late block's), none at the top of a tick, none for a registered man, none on or
 *    after his arrival, no fork label twice; LATE registered from the first tick he is within half a
 *    second (at once when the roll comes that close; an arrived man's included), never before; MISSED
 *    left unregistered, NEVER at contact, until a later threat of his rolls again; a bull rusher EARLY
 *    with no roll and no CHECK; `:return` with BEHIND, even after a `:sense` on the same tick, a LATE
 *    wait dropped at a return; a registration after a return sets his grade anew (late-1: EARLY at the
 *    snap then a LATE `:return`, registered at his half second, LATE, one read fewer when he sets must
 *    act; LATE then an EARLY `:return`, EARLY, so SIDESTEP's grade test passes); the refusals.
 * 3. D20's moment in the book (with the alarm): a snap registration's on the first tick, a creation's
 *    one step after it, a bull rusher's one step after his window's first report, none for LATE, none
 *    after a return; a man on the free-run clock at the snap, seen EARLY there, on the first tick his
 *    own remaining time is within 1.0 s, waiting while he is farther out or off the list, and on a new
 *    threat's moment when a won rep creates one first; under the looks the free-run set is not read.
 * 4. The readers' readings under ONE_ROLL (`ONE_ROLL_READERS`, the design's own readings): one read fewer when
 *    a LATE man sets must act on its own tick, the read penalty on the published status, a throw on a
 *    NEVER man's arrival tick standing.
 * 5. In play: every roll of every play restated from the stream, at its seam, in order, with its terms
 *    and band (the one roll alone on the shape-S test tree, S7W, which reads the INTERIOR lane, and on H0's,
 *    at several targets, with the step-up delay, the shed delay, the fast beat and half-second travel), each
 *    LATE wait registered on its tick (read through a pass-through spy), a won dodge's `:return` as a
 *    step-up's, each live hit's `seen` by his registration and each blocked catcher's hit unseen (ruling G:
 *    every ONE_ROLL tree is on step 6's UNSEEN_IF_UNREGISTERED, as J0 is, and a named blocked catcher is
 *    unregistered, his rated contest tilting BEHIND_NEVER); the readers read `ONE_ROLL_READERS`, a LATE
 *    setter's read penalty in play, his grade taken from that restatement (late-1); D20's moment in play on
 *    J10's trees (a free runner first due on the first tick within 1.0 s, his `:alarm` or its fold on that
 *    tick, or later only after a carry, read on the stream), against J0's under the looks; J10's whole tree
 *    with the one roll's terms on every roll, no `:contact` for a man he never registered, and slide-sooner
 *    and the step-up's NEXT_TICK walk reaching men the one roll has not registered (roll-4); a play whose
 *    every roll registers him EARLY is its base's with the trait's budget term at 0 (ruling E), event for
 *    event; the same seed, the same stream (rule 4); the gate refuses J10 before any event, by step 6's P21
 *    first under the build's own petitions and by P13 with P21 granted; granted with no recorder, a roll is
 *    refused by P13's name, a decision with no roll by P14's or P15's, and a play with neither is played
 *    whole; J10's block on step 6's SEEN is refused (ruling G).
 *
 * Ratings are named by registry id (awareness). The counts each test asserts a floor for are MEASURED on
 * these seeds (the stage notes, part-2.9.md, part-half-checks.md and part-half-checks-again.md, give them).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the book and the readers, in the order it asked (pass-through spies; nothing changed). */
const H = vi.hoisted(() => ({
  log: [] as LogEntry[],
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => {
    const book = new real.SightBook(args);
    /** The men a snap set an alarm for with no tick yet (D20's free runners), until it fires, folds, drops or moves. */
    const d20 = new Set<string>();
    /** The tick the play last asked the book about (its top of the tick, or its alarms), which a fire or a fold falls on. */
    let currentTick: number | undefined;
    const snapLooks = book.snapLooks.bind(book);
    book.snapLooks = (threats, freeRunClock) => {
      snapLooks(threats, freeRunClock);
      for (const t of threats) {
        const rusher = String(t.rusher);
        const pending = book.alarmOf(t.rusher) === "PENDING";
        const at = book.alarmDueAt(t.rusher);
        if (pending && at === undefined) d20.add(rusher);
        H.log.push({ kind: "snap", rusher, eta: t.etaTick, freeRun: freeRunClock?.has(rusher) === true, grade: book.gradeOf(t.rusher), pending, at });
      }
    };
    const topOfTickLooks = book.topOfTickLooks.bind(book);
    book.topOfTickLooks = (tick, threats) => {
      currentTick = tick;
      const before = new Set(threats.filter((t) => book.isRegistered(t.rusher)).map((t) => String(t.rusher)));
      topOfTickLooks(tick, threats);
      H.log.push({
        kind: "top",
        tick,
        list: threats.map((t) => ({ rusher: String(t.rusher), eta: t.etaTick })),
        promoted: threats.filter((t) => !before.has(String(t.rusher)) && book.isRegistered(t.rusher)).map((t) => String(t.rusher)),
      });
    };
    const noteCreation = book.noteCreation.bind(book);
    book.noteCreation = (threat, tick) => {
      const rusher = String(threat.rusher);
      noteCreation(threat, tick);
      const at = book.alarmDueAt(threat.rusher);
      if (d20.has(rusher) && at !== undefined) {
        d20.delete(rusher);
        H.log.push({ kind: "moved", tick, rusher, at });
      }
    };
    const registerPush = book.registerPush.bind(book);
    book.registerPush = (rusher, tick) => {
      registerPush(rusher, tick);
      H.log.push({ kind: "push", rusher: String(rusher), tick });
    };
    const cameRoundBehind = book.cameRoundBehind.bind(book);
    book.cameRoundBehind = (tick, men) => {
      cameRoundBehind(tick, men);
      for (const m of men) d20.delete(String(m.rusher));
      H.log.push({ kind: "return", tick, men: men.map((m) => String(m.rusher)) });
    };
    const alarmsDue = book.alarmsDue.bind(book);
    book.alarmsDue = (tick, list, alignmentOf) => {
      currentTick = tick;
      const waiting = [...d20].filter((r) => book.alarmOf(r as never) === "PENDING" && book.alarmDueAt(r as never) === undefined);
      const due = alarmsDue(tick, list, alignmentOf);
      for (const rusher of waiting) {
        const t = list.find((x) => String(x.rusher) === rusher);
        H.log.push({ kind: "d20", tick, rusher, r10: t === undefined ? undefined : real.remainingTenths(t.etaTick, tick), due: due.some((d) => String(d.rusher) === rusher) });
      }
      return due;
    };
    const fire = book.fire.bind(book);
    book.fire = (rusher) => {
      fire(rusher);
      d20.delete(String(rusher));
      H.log.push({ kind: "end", rusher: String(rusher), how: "fire", tick: currentTick });
    };
    const fold = book.fold.bind(book);
    book.fold = (rusher) => {
      fold(rusher);
      d20.delete(String(rusher));
      H.log.push({ kind: "end", rusher: String(rusher), how: "fold", tick: currentTick });
    };
    const dropAlarms = book.dropAlarms.bind(book);
    book.dropAlarms = () => {
      // H8: every drop, on the tick the play last asked about, with each man still waiting on D20's moment.
      H.log.push({ kind: "drop", tick: currentTick, men: [...d20] });
      dropAlarms();
      d20.clear();
    };
    return book;
  });
  return {
    ...real,
    SightBook,
    sightReadsOf: vi.fn((args: Parameters<typeof real.sightReadsOf>[0]) => {
      const result = real.sightReadsOf(args);
      H.log.push({
        kind: "reads",
        tick: args.tick,
        registration: args.registration,
        forcing: args.forcing,
        mustActStood: args.mustActStood,
        lateDelta: result.lateDelta,
        setter: result.setter === undefined ? undefined : String(result.setter.rusher),
        setterGrade: result.setter === undefined ? undefined : args.sight.gradeOf(result.setter.rusher),
        samePublished: result.readStatus === args.published,
        noDesperationThrow: result.noDesperationThrow,
      });
      return result;
    }),
  };
});

import { createRng, getAttr, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerState, RollModifier } from "@ff/contracts";
import { ATTR, TRAIT } from "../src/attrs.js";
import type { PlayEventLog, PocketSenseBand, PocketSenseEmission, PocketSensePayload, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { tierFor } from "../src/rolls.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import {
  FREE_RUN_ALARM_WITHIN_TENTHS,
  LATE_WITHIN_TENTHS,
  ONE_ROLL_READERS,
  ONE_ROLL_TERMS,
  SightBook,
  drawOneRoll,
  lookRng,
  oneRollBand,
  oneRollMarginAt,
  remainingTenths,
  sidestepOpen,
  sightReadsOf,
} from "../src/sim/sight.js";
import type { LookFrom, LookLabel, OneRollContext } from "../src/sim/sight.js";
import { applyTunablePatch } from "../src/tunables.js";
import type { AlarmTunables, BeatClockTunables, LooksRegistration, OneRollRegistration, Tunables } from "../src/tunables.js";
import type { DefensivePlayCall, MatchGameState, PlayCalls, RushAlignment } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { BEAT_CLOCK_WITH_WINDOW, PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  GRANTED_S7,
  J0_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  LOOKS_FILED,
  ONE_ROLL_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_FILED,
  SIGHT_J10,
  SIGHT_ONE_ROLL,
  playS7,
  recorder7,
  withDeclaredAlignments,
  withStep7,
  withoutTraitBudget,
} from "./step7Fixtures.js";
import type { Step7Play, Step7Record } from "./step7Fixtures.js";

/** One thing the spies saw. */
type LogEntry =
  | { readonly kind: "snap"; readonly rusher: string; readonly eta: number; readonly freeRun: boolean; readonly grade: string | undefined; readonly pending: boolean; readonly at: number | undefined }
  | { readonly kind: "top"; readonly tick: number; readonly list: readonly { readonly rusher: string; readonly eta: number }[]; readonly promoted: readonly string[] }
  | { readonly kind: "moved"; readonly tick: number; readonly rusher: string; readonly at: number }
  | { readonly kind: "push"; readonly rusher: string; readonly tick: number }
  | { readonly kind: "return"; readonly tick: number; readonly men: readonly string[] }
  | { readonly kind: "d20"; readonly tick: number; readonly rusher: string; readonly r10: number | undefined; readonly due: boolean }
  | { readonly kind: "end"; readonly rusher: string; readonly how: "fire" | "fold"; readonly tick: number | undefined }
  | { readonly kind: "drop"; readonly tick: number | undefined; readonly men: readonly string[] }
  | {
      readonly kind: "reads";
      readonly tick: number;
      readonly registration: unknown;
      readonly forcing: string;
      readonly mustActStood: boolean;
      readonly lateDelta: number;
      readonly setter: string | undefined;
      readonly setterGrade: string | undefined;
      readonly samePublished: boolean;
      readonly noDesperationThrow: boolean;
    };

afterEach(() => {
  H.log.length = 0;
});

const EPS = 1e-9;
/**
 * M7's constants (calibration's `m7Sight.ts` `SIGHT_CONSTANTS`), restated: the engine's tests import nothing of
 * calibration's. The one roll is revision 2's (ADR:781-794): awareness over 5 (rounded as the five-point
 * modifier), the pocketAwareness trait +10, the from term, and the late floor.
 */
const M7 = { awarenessDivisor: 5, traitBonus: 10, fromTerm: { FRONT: 20, SIDE: 0, BEHIND: -30 }, lateFloor: -30 } as const;
/** Revision 2's margin, restated from M7's constants. */
const marginOf = (face: number, awareness: number, trait: boolean, from: LookFrom, target: number): number =>
  face + Math.round(awareness / M7.awarenessDivisor) + (trait ? M7.traitBonus : 0) + M7.fromTerm[from] - target;
/** Revision 2's band, restated: EARLY at 0 or more, LATE down to the floor, MISSED (NEVER) below it. */
const bandOf = (margin: number): PocketSenseBand => (margin >= 0 ? "EARLY" : margin >= M7.lateFloor ? "LATE" : "MISSED");
/** §4.0's from-class, restated: ARC from the side, THROUGH from the front, FREE and PUSH by the declared alignment. */
const fromClassOf = (approach: string | undefined, alignment: string): "FRONT" | "SIDE" => {
  if (approach === "ARC") return "SIDE";
  if (approach === "THROUGH") return "FRONT";
  if (approach === "FREE" || approach === "PUSH") return alignment === "EDGE" ? "SIDE" : "FRONT";
  throw new Error(`a threat with no approach (${String(approach)})`);
};
const FROMS = ["FRONT", "SIDE", "BEHIND"] as const;
const ALWAYS = -1000;
const NEVER_REGISTERS = 1000;
/** The one roll at another target (the target is the one dial M7 sets; the floor is revision 2's). */
const oneRollAt = (target: number): OneRollRegistration => ({ ...ONE_ROLL_FILED, target });
/** The shape-S test tree (S7W) and H0's on step 6's UNSEEN_IF_UNREGISTERED, the outs block every ONE_ROLL tree carries (ruling G: J10 is J0 with ONE_ROLL). */
const S7W_UNSEEN = withOuts(S7W_TUNABLES, OUTS_UNSEEN);
const H0_UNSEEN = withOuts(S7_TUNABLES, OUTS_UNSEEN);
/** The one roll alone on the shape-S test tree (shape S with the push window), at `target`. */
const s7wAt = (target: number): Tunables => withStep7(S7W_UNSEEN, { sight: { registration: oneRollAt(target) } });
/** The one roll alone on H0's tree (the picture's), at `target`. */
const h0At = (target: number): Tunables => withStep7(H0_UNSEEN, { sight: { registration: oneRollAt(target) } });
/** A tree with every EDGE threat put back `seconds` at a step-up, so an ARC man comes round behind with time left. */
const withStepUpDelay = (t: Tunables, seconds: number): Tunables =>
  applyTunablePatch(t, {
    tunableId: "pocketMovement.stepUp.edgeThreatDelaySeconds",
    currentValue: t.pocketMovement.stepUp.edgeThreatDelaySeconds,
    proposedValue: seconds,
    evidence: "unit test",
    expectedEffect: "a man who comes round behind keeps time for his :return roll",
  });
/** A tree whose shed puts the man back `seconds`. */
const withShedDelay = (t: Tunables, seconds: number): Tunables => ({ ...t, pocket: { ...t.pocket, contact: { ...t.pocket.contact!, shedDelaySeconds: seconds } } });
/** A tree whose beat clock breaks fast (theta 1 s, the push window kept), so a block is beaten on the play's first tick. */
const withFastBeat = (t: Tunables): Tunables => ({
  ...t,
  passRush: { ...t.passRush, beatClock: { ...BEAT_CLOCK_WITH_WINDOW, thetaSeconds: 1 } as BeatClockTunables },
});
/** A tree whose won reps and beaten late blocks all travel half a second, so a creation's roll comes within the half second. */
const withShortTravel = (t: Tunables): Tunables =>
  ["arrival.minTravelSeconds", "arrival.maxTravelSeconds"].reduce(
    (tree, tunableId) =>
      applyTunablePatch(tree, {
        tunableId,
        currentValue: tunableId === "arrival.minTravelSeconds" ? tree.arrival.minTravelSeconds : tree.arrival.maxTravelSeconds,
        proposedValue: 0.5,
        evidence: "unit test",
        expectedEffect: "a creation's roll comes within the half second",
      }),
    t,
  );
/** A play's sight fork for a unit test: a root named for the test, forked `sight` as the play's generator is. */
const sightFork = (root: string): OneRollContext["sightRng"] => createRng("pocket-sight-unit", root).fork("sight");
/** The face a roll at (tick, rusher, label) draws on the book's fork: a pure function of the label. */
const faceAt = (tick: number, rusher: string, label: LookLabel): number => lookRng(sightFork("book"), tick, playerId(rusher), label).d100();
/** The fixtures' qb1: awareness 82 (16 on the roll) and the pocketAwareness trait (10). */
const QB1_TERMS = 26;

// --- 1. the roll, as arithmetic ------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.9: the one roll as arithmetic", () => {
  it("the margin is revision 2's on every point (M7's constants restated): the face, awareness over 5, the trait's 10 and the from term, less the target; no closeness term", () => {
    expect(ONE_ROLL_TERMS).toEqual({ traitBonus: M7.traitBonus, fromTerm: M7.fromTerm });
    expect(ONE_ROLL_FILED.lateFloor).toBe(M7.lateFloor);
    expect(Object.isFrozen(ONE_ROLL_TERMS) && Object.isFrozen(ONE_ROLL_TERMS.fromTerm)).toBe(true);
    const wrong: string[] = [];
    let points = 0;
    for (const target of [0, 36, 53]) {
      const registration = oneRollAt(target);
      for (let awareness = 0; awareness <= 100; awareness++) {
        for (const trait of [false, true]) {
          for (const from of FROMS) {
            for (let face = 1; face <= 100; face++) {
              const margin = oneRollMarginAt(registration, { awareness, trait, from, face });
              const want = marginOf(face, awareness, trait, from, target);
              if (margin !== want || oneRollBand(registration, margin) !== bandOf(want)) wrong.push(`${target} ${awareness} ${String(trait)} ${from} ${face}: ${margin}`);
              points += 1;
            }
          }
        }
      }
    }
    expect(wrong).toEqual([]);
    expect(points).toBe(3 * 101 * 2 * 3 * 100);
  });

  it("the band's edges: EARLY at 0, LATE at -1 and at the floor -30, MISSED (NEVER) at -31; his remaining time does not enter", () => {
    const reg = ONE_ROLL_FILED;
    expect(oneRollBand(reg, 0)).toBe("EARLY");
    expect(oneRollBand(reg, 75)).toBe("EARLY");
    expect(oneRollBand(reg, -1)).toBe("LATE");
    expect(oneRollBand(reg, -30)).toBe("LATE");
    expect(oneRollBand(reg, -31)).toBe("MISSED");
    expect(oneRollBand(reg, -200)).toBe("MISSED");
    // The floor is read from the registration.
    expect(oneRollBand({ ...reg, lateFloor: -10 } as unknown as OneRollRegistration, -11)).toBe("MISSED");
  });

  it("the EARLY share never falls as awareness rises, is highest FRONT and lowest BEHIND, and the trait never lowers it; the stand-in target's shares for qb1, exact", () => {
    const shares = (target: number, awareness: number, trait: boolean, from: LookFrom): { EARLY: number; LATE: number; MISSED: number } => {
      const n = { EARLY: 0, LATE: 0, MISSED: 0 };
      for (let face = 1; face <= 100; face++) n[oneRollBand(oneRollAt(target), oneRollMarginAt(oneRollAt(target), { awareness, trait, from, face }))] += 1;
      return n;
    };
    let pairs = 0;
    for (const target of [0, 36, 53, 90]) {
      for (const trait of [false, true]) {
        for (const from of FROMS) {
          for (let awareness = 1; awareness <= 100; awareness++) {
            expect(shares(target, awareness, trait, from).EARLY).toBeGreaterThanOrEqual(shares(target, awareness - 1, trait, from).EARLY);
            pairs += 1;
          }
        }
        for (let awareness = 0; awareness <= 100; awareness += 10) {
          const [front, side, behind] = FROMS.map((from) => shares(target, awareness, trait, from));
          expect(front!.EARLY).toBeGreaterThanOrEqual(side!.EARLY);
          expect(side!.EARLY).toBeGreaterThanOrEqual(behind!.EARLY);
          if (trait) for (const from of FROMS) expect(shares(target, awareness, true, from).EARLY).toBeGreaterThanOrEqual(shares(target, awareness, false, from).EARLY);
        }
      }
    }
    expect(pairs).toBe(4 * 2 * 3 * 100);
    // qb1 at the stand-in target 36 (CHOSEN for the tests; M7 sets the real one): FRONT is face + 10, every face EARLY;
    // SIDE face - 10, faces 10 to 100 EARLY and 1 to 9 LATE; BEHIND face - 40, faces 40 to 100 EARLY, 10 to 39 LATE and
    // 1 to 9 MISSED.
    expect(shares(36, 82, true, "FRONT")).toEqual({ EARLY: 100, LATE: 0, MISSED: 0 });
    expect(shares(36, 82, true, "SIDE")).toEqual({ EARLY: 91, LATE: 9, MISSED: 0 });
    expect(shares(36, 82, true, "BEHIND")).toEqual({ EARLY: 61, LATE: 30, MISSED: 9 });
  });

  it("X3 (A46): the roll reads his awareness, the trait and the from-class; the call, its disguise and his other ratings change nothing, and his remaining time only the tenths the book reads", () => {
    const base = buildScenario();
    const front = frontWithPicture({ extras: 2 });
    const calls: DefensivePlayCall[] = [base.calls.defense, front.calls.defense, ...PASS_FIXTURES.map(([, b]) => b().calls.defense)];
    const permuted: DefensivePlayCall[] = [];
    for (const d of calls) {
      for (const rush of [d.rush, [...d.rush].reverse()]) {
        for (const blitzDisguise of [undefined, "STANDARD", "ZONE_BLITZ", "ZERO"] as const) {
          for (const coverageDisguise of [undefined, "ROTATED", "LATE_ROTATION"] as const) {
            permuted.push({
              ...d,
              rush,
              shownRush: [...rush].reverse(),
              assignments: [...d.assignments].reverse(),
              ...(blitzDisguise === undefined ? {} : { blitzDisguise }),
              ...(coverageDisguise === undefined ? {} : { coverageDisguise }),
            });
          }
        }
      }
    }
    expect(permuted.length).toBeGreaterThan(200);
    const qbOf = (awareness: number, trait: boolean, others: number): PlayerState =>
      makePlayer("qbx", "Roll Test", "QB", { awareness, poise: others, decisionMaking: others, accuracy: others, footballIQ: others, pocketFeel: others }, trait ? ["pocketAwareness"] : []);
    let rolls = 0;
    for (const awareness of [0, 2, 3, 37, 50, 82, 99]) {
      for (const trait of [false, true]) {
        for (const from of FROMS) {
          for (const [tick, eta] of [[0, 0.5], [0.5, 0.6], [1.0, 1.5], [1.5, 2.6], [0, 12.0]] as const) {
            for (const label of ["sense", "return"] as const) {
              const ctxFor = (defense: DefensivePlayCall, others: number, etaTick: number): OneRollContext => ({
                tunables: J10_TUNABLES,
                registration: ONE_ROLL_FILED,
                qb: qbOf(awareness, trait, others),
                rusher: playerId("dl-x"),
                from,
                tick,
                etaTick,
                label,
                sightRng: sightFork(`x3-${awareness}-${String(trait)}`),
                defense,
              });
              const first = drawOneRoll(ctxFor(base.calls.defense, 60, eta));
              rolls += 1;
              const face = first.check.roll.raw;
              expect(first.check.margin).toBe(oneRollMarginAt(ONE_ROLL_FILED, { awareness, trait, from, face }));
              expect(first.check.margin).toBe(marginOf(face, awareness, trait, from, ONE_ROLL_FILED.target));
              expect(first.check.band).toBe(bandOf(first.check.margin));
              expect(first.r10).toBe(Math.round((eta - tick) * 10));
              expect(first.check.roll.rngLabel).toBe(`x3-${awareness}-${String(trait)}/sight/t${tick.toFixed(1)}/dl-x:${label}`);
              const want = JSON.stringify(first.check);
              for (const [n, defense] of permuted.entries()) {
                if (n % 9 !== awareness % 9) continue;
                expect(JSON.stringify(drawOneRoll(ctxFor(defense, 60, eta)).check), `call ${n}`).toBe(want);
              }
              for (const others of [1, 30, 99]) expect(JSON.stringify(drawOneRoll(ctxFor(base.calls.defense, others, eta)).check), `others ${others}`).toBe(want);
              // His remaining time: the CHECK is the same at any arrival; only the tenths the book reads move.
              for (const later of [eta + 0.5, eta + 3.0]) {
                const moved = drawOneRoll(ctxFor(base.calls.defense, 60, later));
                expect(JSON.stringify(moved.check)).toBe(want);
                expect(moved.r10).toBe(Math.round((later - tick) * 10));
              }
            }
          }
        }
      }
    }
    expect(rolls).toBe(7 * 2 * 3 * 5 * 2);
  });

  it("X3: the CHECK carries each term as a named modifier, a zero term left off and no closeness term, against the target", () => {
    const qb = makePlayer("qbx", "Roll Test", "QB", { awareness: 82 }, ["pocketAwareness"]);
    const ctx = (from: LookFrom, tick: number, eta: number, who: PlayerState = qb): OneRollContext => ({
      tunables: J10_TUNABLES,
      registration: ONE_ROLL_FILED,
      qb: who,
      rusher: playerId("dl-x"),
      from,
      tick,
      etaTick: eta,
      label: "sense",
      sightRng: sightFork("terms"),
      defense: buildScenario().calls.defense,
    });
    const front = drawOneRoll(ctx("FRONT", 1.0, 1.4)).check;
    expect(front.roll.modifiers).toEqual([
      { source: "QB awareness (one roll)", attr: ATTR.awareness, value: 16 },
      { source: "Trait: pocketAwareness (one roll)", trait: TRAIT.pocketAwareness, value: 10 },
      { source: "from FRONT (one roll)", value: 20 },
    ]);
    expect(front).toMatchObject({ checkKind: "pocket_sense", actors: [qb.bio.id, playerId("dl-x")], target: 36, testsAttrs: [ATTR.awareness] });
    expect(front.roll.die).toBe("d100");
    expect(front.roll.total).toBe(front.roll.raw + 46);
    expect(front.margin).toBe(front.roll.total - 36);
    expect(front.tier).toBe(tierFor(J10_TUNABLES, front.margin));
    // SIDE's term is zero and left off, as every roll's zero modifiers are; no closeness at any remaining time.
    for (const eta of [1.1, 1.5, 3.0, 9.0]) {
      expect(drawOneRoll(ctx("SIDE", 1.0, eta)).check.roll.modifiers.map((m) => m.source)).toEqual(["QB awareness (one roll)", "Trait: pocketAwareness (one roll)"]);
    }
    expect(drawOneRoll(ctx("BEHIND", 0.5, 3.0)).check.roll.modifiers.map((m) => [m.source, m.value])).toEqual([
      ["QB awareness (one roll)", 16],
      ["Trait: pocketAwareness (one roll)", 10],
      ["from BEHIND (one roll)", -30],
    ]);
    // Awareness 2 is 0 on the roll and no trait: SIDE's roll has no modifier at all.
    const plain = makePlayer("qby", "Roll Test", "QB", { awareness: 2 }, []);
    expect(drawOneRoll(ctx("SIDE", 1.0, 2.0, plain)).check.roll.modifiers).toEqual([]);
  });
});

// --- 2. the book ------------------------------------------------------------------------------------------

/** A log that keeps the rolls a book writes (the book writes nothing else). */
function stubLog(): { readonly log: PlayEventLog; readonly rolls: PocketSenseEmission[] } {
  const rolls: PocketSenseEmission[] = [];
  return { log: { pocketSense: (c: PocketSenseEmission) => void rolls.push(c) } as unknown as PlayEventLog, rolls };
}
function threat(rusher: string, etaTick: number, approach: ThreatApproach | undefined, alignment: RushAlignment = "EDGE"): RushThreat {
  return { rusher: playerId(rusher), alignment, wonAtTick: 0, etaTick, rollRef: `ref-${rusher}`, origin: "WON_REP", ...(approach === undefined ? {} : { approach }) };
}
const DECLARED = [
  ["a", "EDGE"],
  ["b", "INTERIOR"],
  ["c", "EDGE"],
  ["d", "INTERIOR"],
] as const;
/**
 * A book under ONE_ROLL at `target`, on a card that declares the given rushers' alignments, with the alarm when
 * given; another registration when given (`null` for none, FIRST_LOOK's book).
 */
function oneRollBook(
  target: number,
  declared: readonly (readonly [string, RushAlignment | undefined])[] = DECLARED,
  alarm?: AlarmTunables,
  other?: OneRollRegistration | LooksRegistration | null,
): { readonly book: SightBook; readonly rolls: PocketSenseEmission[] } {
  const registration = other === undefined ? oneRollAt(target) : (other ?? undefined);
  const { log, rolls } = stubLog();
  const base = buildScenario();
  const rush = declared.map(([id, alignment]) => ({ rusher: playerId(id), move: "SPEED" as const, ...(alignment === undefined ? {} : { alignment }) }));
  const defense: DefensivePlayCall = { ...base.calls.defense, rush, shownRush: rush };
  const qb = base.state.players[String(base.state.quarterback)]!;
  const book = new SightBook({ tunables: J10_TUNABLES, registration, ...(alarm === undefined ? {} : { alarm }), qb, sightRng: sightFork("book"), defense, log });
  return { book, rolls };
}
const who = (rolls: readonly PocketSenseEmission[]): string[] => rolls.map((c) => c.roll.rngLabel.slice("book/".length));
const fromOfRoll = (c: PocketSenseEmission): string | undefined => c.roll.modifiers.find((m) => m.source.startsWith("from"))?.source;
const p = (id: string) => playerId(id);

describe("ADR-089 step 7, plan §2.9: the book under ONE_ROLL, seam by seam", () => {
  it("qb1's terms are 26 on every roll (awareness 82 is 16, the trait 10), so a test sets a band by the face its label draws", () => {
    const qb = buildScenario().state.players[String(buildScenario().state.quarterback)]!;
    expect(Math.round(getAttr(qb.attributes.values, ATTR.awareness) / 5) + (qb.attributes.traits.has(TRAIT.pocketAwareness as unknown as string) ? 10 : 0)).toBe(QB1_TERMS);
    const { book, rolls } = oneRollBook(36);
    book.snapLooks([threat("a", 2.0, "FREE")]);
    expect(rolls[0]!.roll.raw).toBe(faceAt(0, "a", "sense"));
    expect(rolls[0]!.margin).toBe(faceAt(0, "a", "sense") + QB1_TERMS - 36);
  });

  it("the snap: one roll a threat on the list at t0.0, nearest first, then by the rusher's id, each a :sense CHECK; none at the top of a tick, for any man", () => {
    const { book, rolls } = oneRollBook(NEVER_REGISTERS);
    const list = [threat("d", 2.0, "FREE", "INTERIOR"), threat("c", 1.5, "FREE"), threat("b", 1.5, "FREE", "INTERIOR"), threat("a", 3.0, "FREE")];
    book.snapLooks(list);
    expect(who(rolls)).toEqual(["sight/t0.0/b:sense", "sight/t0.0/c:sense", "sight/t0.0/d:sense", "sight/t0.0/a:sense"]);
    expect(rolls.map(fromOfRoll)).toEqual(["from FRONT (one roll)", undefined, "from FRONT (one roll)", undefined]);
    expect(rolls.every((c) => c.band === "MISSED")).toBe(true);
    // No top-of-tick roll: every man is unregistered, live and far out, tick after tick.
    for (const tick of [0.5, 1.0]) book.topOfTickLooks(tick, list);
    expect(rolls.length).toBe(4);
    for (const r of ["a", "b", "c", "d"]) {
      expect(book.isRegistered(p(r))).toBe(false);
      expect(book.gradeAtContact(p(r))).toBe("NEVER");
      expect(book.looksAt(p(r))).toBe(1);
    }
  });

  it("memory: a registered man draws no roll at a later creation; a MISSED man rolls again at his next; none on or after his arrival; no fork label twice", () => {
    const seen = oneRollBook(ALWAYS);
    seen.book.snapLooks([threat("a", 2.0, "FREE")]);
    expect(seen.book.gradeOf(p("a"))).toBe("EARLY");
    seen.book.noteCreation(threat("a", 3.0, "ARC"), 1.0);
    seen.book.beatLooks(1.0);
    expect(seen.rolls.length).toBe(1);
    expect(seen.book.gradeAtContact(p("a"))).toBe("EARLY");
    const { book, rolls } = oneRollBook(NEVER_REGISTERS);
    book.snapLooks([threat("b", 1.0, "THROUGH", "INTERIOR")]);
    // His threat is shed and retired; a later won rep creates a new one: a new roll.
    book.noteCreation(threat("b", 3.0, "THROUGH", "INTERIOR"), 1.5);
    book.beatLooks(1.5);
    expect(who(rolls)).toEqual(["sight/t0.0/b:sense", "sight/t1.5/b:sense"]);
    expect(book.gradeAtContact(p("b"))).toBe("NEVER");
    // A threat created on its own arrival tick: no roll.
    book.noteCreation(threat("c", 2.0, "ARC"), 2.0);
    book.beatLooks(2.0);
    expect(rolls.length).toBe(2);
    // Two creations of one man on one tick (his first record retired at once): one roll, no label twice.
    book.noteCreation(threat("d", 3.0, "FREE", "INTERIOR"), 2.5);
    book.noteCreation(threat("d", 3.5, "FREE", "INTERIOR"), 2.5);
    book.beatLooks(2.5);
    expect(who(rolls).slice(2)).toEqual(["sight/t2.5/d:sense"]);
    // The line battle's rolls come out by remaining time, then id.
    book.noteCreation(threat("c", 4.0, "ARC"), 3.0);
    book.noteCreation(threat("a", 4.0, "ARC"), 3.0);
    book.noteCreation(threat("b", 3.5, "THROUGH", "INTERIOR"), 3.0);
    book.beatLooks(3.0);
    expect(who(rolls).slice(3)).toEqual(["sight/t3.0/b:sense", "sight/t3.0/a:sense", "sight/t3.0/c:sense"]);
  });

  it("LATE: registered at the top of the first tick he is within half a second, never before, with no roll; at once when the roll comes that close; an arrived man's too", () => {
    // a, FREE on the EDGE (SIDE, 0): a margin of -10 at the snap, 2.0 s out.
    const lateA = faceAt(0, "a", "sense") + QB1_TERMS + 10;
    const { book, rolls } = oneRollBook(lateA);
    book.snapLooks([threat("a", 2.0, "FREE")]);
    expect(rolls.map((c) => [c.band, c.margin])).toEqual([["LATE", -10]]);
    expect(book.isRegistered(p("a"))).toBe(false);
    for (const tick of [0.5, 1.0]) {
      book.topOfTickLooks(tick, [threat("a", 2.0, "FREE")]);
      expect(book.isRegistered(p("a")), `${tick}`).toBe(false);
    }
    book.topOfTickLooks(1.5, [threat("a", 2.0, "FREE")]);
    expect(book.isRegistered(p("a"))).toBe(true);
    expect(book.gradeOf(p("a"))).toBe("LATE");
    expect(book.gradeAtContact(p("a"))).toBe("LATE");
    expect(rolls.length).toBe(1);
    // A LATE man off the list on his half-second tick is registered on the first tick his threat is on it, arrived or not.
    const lateB = faceAt(0, "b", "sense") + QB1_TERMS + 20 + 1;
    const off = oneRollBook(lateB);
    off.book.snapLooks([threat("b", 1.0, "THROUGH", "INTERIOR")]);
    expect(off.rolls.map((c) => [c.band, c.margin])).toEqual([["LATE", -1]]);
    off.book.topOfTickLooks(0.5, []);
    expect(off.book.isRegistered(p("b"))).toBe(false);
    off.book.topOfTickLooks(1.0, [threat("b", 1.0, "THROUGH", "INTERIOR")]);
    expect(off.book.gradeOf(p("b"))).toBe("LATE");
    // A roll at the floor (-30), half a second out at a creation: LATE and registered at once.
    const lateC = faceAt(1.0, "c", "sense") + QB1_TERMS + 0 + 30;
    const near = oneRollBook(lateC);
    near.book.noteCreation(threat("c", 1.5, "ARC"), 1.0);
    near.book.beatLooks(1.0);
    expect(near.rolls.map((c) => [c.band, c.margin])).toEqual([["LATE", -30]]);
    expect(near.book.gradeOf(p("c"))).toBe("LATE");
    // One below the floor: MISSED, and he stays unregistered on every later tick.
    const missed = oneRollBook(lateC + 1);
    missed.book.noteCreation(threat("c", 1.5, "ARC"), 1.0);
    missed.book.beatLooks(1.0);
    expect(missed.rolls.map((c) => [c.band, c.margin])).toEqual([["MISSED", -31]]);
    for (const tick of [1.5, 2.0]) missed.book.topOfTickLooks(tick, [threat("c", 1.5, "ARC")]);
    expect(missed.book.gradeAtContact(p("c"))).toBe("NEVER");
  });

  it("came round behind: unregistered, his :return rolls with BEHIND on his new remaining time, even after a :sense on the same tick; none when retired, none twice on a tick; a LATE wait goes with his sight", () => {
    const { book, rolls } = oneRollBook(NEVER_REGISTERS);
    book.noteCreation(threat("a", 3.0, "ARC"), 1.0);
    book.beatLooks(1.0);
    book.cameRoundBehind(1.0, [{ rusher: p("a"), threat: threat("a", 3.5, "ARC") }]);
    expect(who(rolls)).toEqual(["sight/t1.0/a:sense", "sight/t1.0/a:return"]);
    expect(rolls[1]!.roll.modifiers.map((m) => [m.source, m.value])).toEqual([
      ["QB awareness (one roll)", 16],
      ["Trait: pocketAwareness (one roll)", 10],
      ["from BEHIND (one roll)", -30],
    ]);
    // A second move on the tick draws no second :return; a retired threat draws none.
    book.cameRoundBehind(1.0, [{ rusher: p("a"), threat: threat("a", 4.0, "ARC") }]);
    book.cameRoundBehind(1.5, [{ rusher: p("a"), threat: undefined }]);
    expect(rolls.length).toBe(2);
    // His next creation rolls with BEHIND.
    book.noteCreation(threat("a", 4.0, "ARC"), 2.0);
    book.beatLooks(2.0);
    expect(who(rolls).slice(2)).toEqual(["sight/t2.0/a:sense"]);
    expect(fromOfRoll(rolls[2]!)).toBe("from BEHIND (one roll)");
    // A LATE wait goes with his sight: he comes round behind before his half second, his threat retired, and his
    // new threat within half a second registers nothing.
    const lateC = faceAt(0, "c", "sense") + QB1_TERMS + 10;
    const lost = oneRollBook(lateC);
    lost.book.snapLooks([threat("c", 2.0, "ARC")]);
    expect(lost.rolls.map((c) => c.band)).toEqual(["LATE"]);
    lost.book.cameRoundBehind(0.5, [{ rusher: p("c"), threat: undefined }]);
    lost.book.topOfTickLooks(1.5, [threat("c", 2.0, "ARC")]);
    expect(lost.book.isRegistered(p("c"))).toBe(false);
    expect(lost.book.gradeAtContact(p("c"))).toBe("NEVER");
  });

  it("late-1: a registration after a return sets his grade anew under ONE_ROLL (revision 2 re-rolls his sight there, ADR:798): EARLY then a LATE :return is LATE at his half second, one read fewer when he sets must act", () => {
    const T = J10_TUNABLES;
    // EARLY at the snap (a's :sense, SIDE, margin 9), then round behind at 1.0 with 2.0 s left: his :return
    // (BEHIND) is LATE (margin -10), so he waits, unregistered, and is registered LATE at his half second.
    const one = oneRollBook(90);
    one.book.snapLooks([threat("a", 3.0, "ARC")]);
    expect(one.book.gradeOf(p("a"))).toBe("EARLY");
    one.book.cameRoundBehind(1.0, [{ rusher: p("a"), threat: threat("a", 3.0, "ARC") }]);
    expect(one.rolls.map((c) => [c.band, c.margin])).toEqual([
      ["EARLY", 9],
      ["LATE", -10],
    ]);
    expect(fromOfRoll(one.rolls[1]!)).toBe("from BEHIND (one roll)");
    one.book.topOfTickLooks(2.0, [threat("a", 3.0, "ARC")]);
    expect(one.book.isRegistered(p("a"))).toBe(false);
    one.book.topOfTickLooks(2.5, [threat("a", 3.0, "ARC")]);
    expect(one.book.isRegistered(p("a"))).toBe(true);
    expect(one.book.gradeOf(p("a"))).toBe("LATE");
    expect(one.book.gradeAtContact(p("a"))).toBe("LATE");
    // He sets must act at 2.5, its own tick: one read fewer (the LATE read, ADR:793).
    expect(T.arrival.collapsingWithinSeconds, "a, half a second out at 2.5, is within must act's window").toBeGreaterThanOrEqual(0.5);
    const reads = sightReadsOf({
      tunables: T,
      registration: ONE_ROLL_READERS,
      forcing: "PER_RUSHER",
      tick: 2.5,
      threats: [threat("a", 3.0, "ARC")],
      sight: one.book,
      mustActStood: false,
      published: "IMMEDIATE",
      statusInputs: { highest: 0, previousBands: [] },
    });
    expect(String(reads.setter?.rusher)).toBe("a");
    expect(reads.lateDelta).toBe(-1);
  });

  it("late-1 under ONE_ROLL: LATE then an EARLY :return is EARLY, so SIDESTEP's grade test passes", () => {
    // LATE at the snap (d's :sense, SIDE, margin -10), registered at his half second (1.0), then round behind at
    // 1.0 with 2.0 s left: his :return (BEHIND, margin 37) is EARLY, so his grade is EARLY and SIDESTEP is open
    // against him within the window.
    const two = oneRollBook(50, DECLARED);
    two.book.snapLooks([threat("d", 1.5, "ARC", "INTERIOR")]);
    two.book.topOfTickLooks(1.0, [threat("d", 1.5, "ARC", "INTERIOR")]);
    expect(two.book.gradeOf(p("d"))).toBe("LATE");
    two.book.cameRoundBehind(1.0, [{ rusher: p("d"), threat: threat("d", 3.0, "ARC", "INTERIOR") }]);
    expect(two.rolls.map((c) => [c.band, c.margin])).toEqual([
      ["LATE", -10],
      ["EARLY", 37],
    ]);
    expect(two.book.isRegistered(p("d"))).toBe(true);
    expect(two.book.gradeOf(p("d"))).toBe("EARLY");
    const open = (tick: number): boolean =>
      sidestepOpen({ sidestep: SIDESTEP_FILED, sight: two.book, threat: { rusher: p("d"), etaTick: 3.0, approach: "ARC" }, tick, used: false, contested: false });
    expect(open(2.0)).toBe(true);
    expect(open(1.5), "outside the window").toBe(false);
  });

  it("a bull rusher (PUSH) is EARLY with no roll and no CHECK: at his push window's first report, at his creation when the window reports none, on the list at the snap", () => {
    const { book, rolls } = oneRollBook(NEVER_REGISTERS);
    book.registerPush(p("c"), 1.0);
    expect(book.gradeOf(p("c"))).toBe("EARLY");
    book.noteCreation(threat("c", 3.0, "PUSH"), 2.0);
    book.noteCreation(threat("a", 3.0, "PUSH"), 2.0);
    book.beatLooks(2.0);
    expect(rolls).toEqual([]);
    expect(book.gradeOf(p("a"))).toBe("EARLY");
    expect(book.isRegistered(p("a"))).toBe(true);
    const snap = oneRollBook(NEVER_REGISTERS);
    snap.book.snapLooks([threat("b", 2.0, "PUSH", "INTERIOR"), threat("d", 2.0, "FREE", "INTERIOR")]);
    expect(who(snap.rolls)).toEqual(["sight/t0.0/d:sense"]);
    expect(snap.book.gradeOf(p("b"))).toBe("EARLY");
    expect(snap.book.looksAt(p("b"))).toBe(0);
  });

  it("refuses a roll at a man whose alignment the card does not declare (a bull rusher's registration too), and a threat with no approach", () => {
    const { book } = oneRollBook(NEVER_REGISTERS, [["a", "EDGE"], ["b", undefined]]);
    expect(() => book.snapLooks([threat("b", 2.0, "FREE")])).toThrow("whose alignment the card does not declare");
    expect(() => book.snapLooks([threat("b", 2.0, "PUSH")])).toThrow("whose alignment the card does not declare");
    expect(() => book.snapLooks([threat("a", 2.0, undefined)])).toThrow("whose threat carries no approach");
  });
});

// --- 3. D20's moment, in the book ---------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.9: D20's moment in the book (ADR:368)", () => {
  const ALARM: AlarmTunables = SIGHT_J10.alarm!;
  const align = (): RushAlignment => "EDGE";
  const due = (book: SightBook, tick: number, list: readonly RushThreat[]): string[] => book.alarmsDue(tick, list, align).map((d) => String(d.rusher));

  it("a snap registration's alarm on the first tick, a creation's one step after it, a bull rusher's one step after his window's first report; none for a LATE man, none after a return", () => {
    const { book } = oneRollBook(ALWAYS, DECLARED, ALARM);
    book.snapLooks([threat("a", 2.0, "FREE")]);
    expect(book.alarmDueAt(p("a"))).toBe(0.5);
    book.noteCreation(threat("b", 3.0, "THROUGH", "INTERIOR"), 1.0);
    book.beatLooks(1.0);
    expect(book.alarmDueAt(p("b"))).toBe(1.5);
    book.registerPush(p("c"), 1.5);
    expect(book.alarmDueAt(p("c"))).toBe(2.0);
    // Registered again by an EARLY :return: no alarm of his own after it.
    const back = oneRollBook(ALWAYS, DECLARED, ALARM);
    back.book.snapLooks([threat("d", 1.0, "THROUGH", "INTERIOR")]);
    back.book.cameRoundBehind(0.5, [{ rusher: p("d"), threat: threat("d", 2.0, "THROUGH", "INTERIOR") }]);
    expect(back.book.alarmOf(p("d"))).toBe("DROPPED");
    expect(back.book.isRegistered(p("d"))).toBe(true);
    expect(due(back.book, 1.0, [threat("d", 2.0, "THROUGH", "INTERIOR")])).toEqual([]);
    // A LATE man, registered at his half second: no alarm.
    const lateA = faceAt(0, "a", "sense") + QB1_TERMS + 10;
    const late = oneRollBook(lateA, DECLARED, ALARM);
    late.book.snapLooks([threat("a", 2.0, "FREE")]);
    late.book.topOfTickLooks(1.5, [threat("a", 2.0, "FREE")]);
    expect(late.book.gradeOf(p("a"))).toBe("LATE");
    expect(late.book.alarmOf(p("a"))).toBeUndefined();
  });

  it("a man on the free-run clock at the snap, seen EARLY there: no tick yet; his alarm is due on the first tick his own remaining time is within 1.0 s, never at the snap, waiting while he is farther out or off the list", () => {
    expect(FREE_RUN_ALARM_WITHIN_TENTHS).toBe(10);
    const { book } = oneRollBook(ALWAYS, DECLARED, ALARM);
    const a = threat("a", 2.5, "FREE");
    const b = threat("b", 2.5, "FREE", "INTERIOR");
    book.snapLooks([a, b], new Set(["a"]));
    expect(book.alarmOf(p("a"))).toBe("PENDING");
    expect(book.alarmDueAt(p("a"))).toBeUndefined();
    expect(book.alarmDueAt(p("b"))).toBe(0.5);
    expect(due(book, 0.5, [a, b])).toEqual(["b"]);
    book.fire(p("b"));
    expect(due(book, 1.0, [a, b])).toEqual([]);
    expect(due(book, 1.5, [])).toEqual([]);
    expect(due(book, 1.5, [b])).toEqual([]);
    expect(due(book, 1.5, [a, b])).toEqual(["a"]);
    book.fold(p("a"));
    expect(book.alarmOf(p("a"))).toBe("FOLDED");
    // Within 1.0 s by whole tenths: at 1.1 s out he waits, at 1.0 s he is due, and so is a man already closer.
    for (const [eta, tick, want] of [[2.1, 1.0, false], [2.0, 1.0, true], [1.2, 1.0, true]] as const) {
      const one = oneRollBook(ALWAYS, DECLARED, ALARM);
      one.book.snapLooks([threat("c", eta, "FREE")], new Set(["c"]));
      expect(due(one.book, tick, [threat("c", eta, "FREE")]), `${eta} at ${tick}`).toEqual(want ? ["c"] : []);
    }
    // A free runner who comes round behind before it: his alarm is dropped.
    const ret = oneRollBook(ALWAYS, DECLARED, ALARM);
    ret.book.snapLooks([threat("c", 3.0, "ARC")], new Set(["c"]));
    ret.book.cameRoundBehind(0.5, [{ rusher: p("c"), threat: threat("c", 2.0, "ARC") }]);
    expect(ret.book.alarmOf(p("c"))).toBe("DROPPED");
    expect(due(ret.book, 1.0, [threat("c", 2.0, "ARC")])).toEqual([]);
  });

  it("a won rep that creates a new threat for a free runner still waiting moves his alarm to that threat's moment, one step after its tick", () => {
    const { book } = oneRollBook(ALWAYS, DECLARED, ALARM);
    book.snapLooks([threat("a", 3.0, "FREE")], new Set(["a"]));
    expect(book.alarmDueAt(p("a"))).toBeUndefined();
    book.noteCreation(threat("a", 3.0, "ARC"), 1.0);
    book.beatLooks(1.0);
    expect(book.alarmDueAt(p("a"))).toBe(1.5);
    expect(due(book, 1.5, [threat("a", 3.0, "ARC")])).toEqual(["a"]);
  });

  it("under the looks and under FIRST_LOOK the free-run set is not read: a snap registration's alarm is on the first tick", () => {
    const looks = oneRollBook(ALWAYS, DECLARED, ALARM, { ...LOOKS_FILED, target: ALWAYS });
    looks.book.snapLooks([threat("a", 2.5, "FREE")], new Set(["a"]));
    expect(looks.book.alarmDueAt(p("a"))).toBe(0.5);
    const first = oneRollBook(ALWAYS, DECLARED, ALARM, null);
    first.book.snapLooks([threat("a", 2.5, "FREE")], new Set(["a"]));
    expect(first.book.alarmDueAt(p("a"))).toBe(0.5);
  });
});

// --- 4. the readers' readings ---------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.9: the readers' readings under ONE_ROLL (the design's own readings: ADR:793, :652, :490 and :499)", () => {
  it("ONE_ROLL_READERS: one read fewer for a LATE setter, NO_CHOICE, PHYSICAL, frozen; the overlay's ONE_ROLL carries its target and its floor only", () => {
    expect(ONE_ROLL_READERS).toEqual({ latePenalty: { readCapacityDelta: -1 }, never: "NO_CHOICE", readPenalty: "PHYSICAL" });
    expect(Object.isFrozen(ONE_ROLL_READERS) && Object.isFrozen(ONE_ROLL_READERS.latePenalty)).toBe(true);
    expect(Object.keys(ONE_ROLL_FILED).sort()).toEqual(["kind", "lateFloor", "target"]);
    // They are the looks' recommended readings, so arms J8 and J9 stay readings of the looks only.
    expect(ONE_ROLL_READERS).toEqual({ latePenalty: LOOKS_FILED.latePenalty, never: LOOKS_FILED.never, readPenalty: LOOKS_FILED.readPenalty });
  });

  it("sightReadsOf over the one roll's book: a LATE man registered at the top of the tick sets must act and costs one read on its own tick; an EARLY setter none; the published status read; a throw on a NEVER man's arrival tick stands", () => {
    const T = J10_TUNABLES;
    expect(T.arrival.collapsingWithinSeconds, "a, half a second out at 1.5, is within must act's window").toBeGreaterThanOrEqual(0.5);
    const lateA = faceAt(0, "a", "sense") + QB1_TERMS + 10;
    const { book } = oneRollBook(lateA);
    const a = threat("a", 2.0, "FREE");
    const b = threat("b", 1.5, "THROUGH", "INTERIOR");
    book.snapLooks([a]);
    book.topOfTickLooks(1.5, [a]);
    const reads = (over: { readonly threats: readonly RushThreat[]; readonly mustActStood?: boolean }) =>
      sightReadsOf({
        tunables: T,
        registration: ONE_ROLL_READERS,
        forcing: "PER_RUSHER",
        tick: 1.5,
        threats: over.threats,
        sight: book,
        mustActStood: over.mustActStood ?? false,
        published: "IMMEDIATE",
        statusInputs: { highest: 0, previousBands: [] },
      });
    // b, never rolled for, arrives on the tick unregistered: he sets nothing, and the throw stands (NO_CHOICE).
    const late = reads({ threats: [a, b] });
    expect(late.registered.map((t) => String(t.rusher))).toEqual(["a"]);
    expect(String(late.setter?.rusher)).toBe("a");
    expect(late.lateDelta).toBe(-1);
    expect(late.readStatus).toBe("IMMEDIATE");
    expect(late.noDesperationThrow).toBe(false);
    expect(reads({ threats: [a, b], mustActStood: true }).lateDelta).toBe(0);
    const early = oneRollBook(ALWAYS);
    early.book.snapLooks([a]);
    expect(sightReadsOf({ tunables: T, registration: ONE_ROLL_READERS, forcing: "PER_RUSHER", tick: 1.5, threats: [a], sight: early.book, mustActStood: false, published: "CLEAN", statusInputs: { highest: 0, previousBands: [] } }).lateDelta).toBe(0);
  });
});

// --- 5. in play ---------------------------------------------------------------------------------------------

type Seam = "snap" | "beat" | "return";
interface Due {
  readonly seam: Seam;
  readonly rusher: string;
  readonly tick: number;
  readonly label: LookLabel;
  readonly from: LookFrom;
  readonly r10: number;
  readonly approach: string | undefined;
  readonly origin: string;
}
interface Tracked {
  readonly eta: number;
  readonly approach: string | undefined;
  readonly alignment: string;
  readonly origin: string;
}
/** What a corpus reached, to show no seam's test is empty. */
type Coverage = Record<string, number>;
const bump = (c: Coverage, k: string, by = 1): void => {
  c[k] = (c[k] ?? 0) + by;
};
const isLineBattle = (e: MatchEventEnvelope): boolean =>
  e.event.type === "RUSH_THREAT" || (e.event.type === "CHECK" && ["pass_rush_tick", "pass_rush_rep", "pass_rush_beat"].includes(e.event.payload.checkKind));
const rollsOf = (play: Step7Play): Extract<Step7Record, { kind: "pocketSense" }>[] => play.records.flatMap((r) => (r.kind === "pocketSense" ? [r] : []));

/** The step-up's two climbs used from the snap: the climb lane shut with no threat, so a clean MOVE is a slide. */
function noClimbs(t: Tunables): Tunables {
  // The tunables' type holds the literal 2 (they are `as const`); 0 is a test value, hence the cast.
  return { ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, maxPerPlay: 0 } } } as unknown as Tunables;
}

/** A man a SLIDE_POCKET or a STEP_UP brought sooner, read from the play (`soonerMoves`). */
interface SoonerMove {
  readonly by: "SLIDE_POCKET" | "STEP_UP";
  readonly rusher: string;
  /** A roll of his since his last return (or since the snap) was EARLY. */
  readonly earlyBefore: boolean;
  readonly approach: string | undefined;
}
/**
 * R8's roll-4: each man a SLIDE_POCKET (a recorder decision while P14 is out) or a STEP_UP brought sooner: a
 * TRAVELLING re-published with an earlier arrival than his last, after that tick's decision and before its next.
 */
function soonerMoves(play: Step7Play): SoonerMove[] {
  const decisions = play.records.flatMap((r) => (r.kind === "decision" ? [r] : []));
  const rolls = rollsOf(play);
  const etaOf = new Map<string, number>();
  const out: SoonerMove[] = [];
  let after: "SLIDE_POCKET" | "STEP_UP" | undefined;
  for (const e of play.events) {
    for (const d of decisions) if (d.at.seq === e.seq) after = d.payload.choice === "SLIDE_POCKET" ? "SLIDE_POCKET" : undefined;
    if (e.event.type === "TICK") after = undefined;
    else if (e.event.type === "QB_DECISION") after = e.event.payload.choice === "STEP_UP" ? "STEP_UP" : undefined;
    else if (e.event.type === "RUSH_THREAT") {
      const r = String(e.event.payload.rusher);
      const was = etaOf.get(r);
      if (after !== undefined && e.event.payload.state === "TRAVELLING" && was !== undefined && e.event.payload.etaTick < was - EPS) {
        const his = rolls.filter((x) => x.at.seq <= e.seq && String(x.payload.actors[1]) === r);
        const lastReturn = his.map((x) => x.payload.roll.rngLabel.endsWith(":return")).lastIndexOf(true);
        out.push({ by: after, rusher: r, earlyBefore: his.slice(Math.max(0, lastReturn)).some((x) => x.payload.band === "EARLY"), approach: e.event.payload.approach });
      }
      if (e.event.payload.state === "RESET") etaOf.delete(r);
      else etaOf.set(r, e.event.payload.etaTick);
    }
  }
  return out;
}

/** One play under `tunables`, every rusher's alignment declared, with what the spies saw on it. */
function playLogged(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables): { readonly play: Step7Play; readonly calls: PlayCalls; readonly log: readonly LogEntry[] } {
  H.log.length = 0;
  const declared = withDeclaredAlignments(state, calls, tunables);
  const play = playS7(state, declared, seed, tunables);
  const log = [...H.log];
  H.log.length = 0;
  return { play, calls: declared, log };
}

/**
 * Each `:alarm` pick of a play, in stream order: its tick, the alarm's own man, and what it picked as the
 * stream shows it: an ESCAPE's `t<tick>:scramble` roll on the tick's movement fork comes next, or a SIDESTEP's
 * `:dodge` contest on the tick's rush fork; anything else is another pick.
 */
function alarmPicksOf(events: readonly MatchEventEnvelope[]): { readonly tick: number; readonly rusher: string; readonly pick: "ESCAPE" | "SIDESTEP" | "OTHER" }[] {
  const ALARM = /\/movement\/t(\d+\.\d)\/([^/:]+):alarm$/;
  return events.flatMap((e, i) => {
    const m = e.event.type === "CHECK" && e.event.payload.roll !== undefined ? ALARM.exec(e.event.payload.roll.rngLabel) : null;
    if (m === null) return [];
    const next = events.slice(i + 1).find((x) => x.event.type === "CHECK" && x.event.payload.roll !== undefined);
    const label = next?.event.type === "CHECK" ? (next.event.payload.roll?.rngLabel ?? "") : "";
    const pick = label.endsWith(`/movement/t${m[1]}:scramble`) ? "ESCAPE" : label.includes(`/rush/t${m[1]}/`) && label.endsWith(":dodge") ? "SIDESTEP" : "OTHER";
    return [{ tick: Number(m[1]), rusher: m[2]!, pick }];
  });
}

/** The tick an event carries: a TICK's own, and every event after a tick's start. */
const tickOf = (e: MatchEventEnvelope): number | undefined => ("tick" in e.event ? e.event.tick : undefined);
/** The tick of a play's last TICK: the tick it ended on. */
const lastTickOf = (events: readonly MatchEventEnvelope[]): number | undefined =>
  events.flatMap((e) => (e.event.type === "TICK" ? [e.event.payload.tick] : [])).at(-1);
/**
 * H8's tie (the Orchestrator's ruling, 2026-12-05; plan.md:157, "Alarms left on a tick after a pick that leaves the
 * pocket or ends the play are dropped"): whether a pick on tick `u` left the pocket (a SCRAMBLE decision on it) or
 * ended the play (it is the play's last tick); `undefined` when neither.
 */
function leftOrEndedOn(events: readonly MatchEventEnvelope[], u: number): "LEFT" | "ENDED" | undefined {
  const on = (t: number | undefined): boolean => t !== undefined && Math.abs(t - u) < EPS;
  if (events.some((e) => on(tickOf(e)) && e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE")) return "LEFT";
  return on(lastTickOf(events)) ? "ENDED" : undefined;
}
/**
 * H8's case (c) on tick `u`: an :alarm pick that moved him inside the pocket (a STEP_UP on the stream after the
 * tick's first :alarm CHECK, or a SLIDE_POCKET, a recorder decision while P14 is out), and his readings on the tick
 * due and then not due (soundAlarms reads the list again after such a move, passPlay.ts:3364-3365).
 */
function takenOffOn(log: readonly LogEntry[], play: Step7Play, man: string, u: number): boolean {
  const on = (t: number | undefined): boolean => t !== undefined && Math.abs(t - u) < EPS;
  const his = log.flatMap((e) => (e.kind === "d20" && e.rusher === man && on(e.tick) ? [e.due] : []));
  const dueAt = his.indexOf(true);
  if (dueAt < 0 || !his.slice(dueAt + 1).includes(false)) return false;
  const alarm = play.events.find((e) => on(tickOf(e)) && e.event.type === "CHECK" && (e.event.payload.roll?.rngLabel ?? "").endsWith(":alarm"));
  if (alarm === undefined) return false;
  const stepUp = play.events.some((e) => e.seq > alarm.seq && on(tickOf(e)) && e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP");
  const slide = play.records.some((r) => r.kind === "decision" && r.payload.choice === "SLIDE_POCKET" && on(r.at.tick) && r.at.seq > alarm.seq);
  return stepUp || slide;
}

/**
 * One play's rolls, restated from its stream: the threats each publication leaves, the snap's list, the
 * line battle's creations (a TRAVELLING for a man with no record; a record retired at once is none), each
 * STEP_UP's ARC men and each won dodge's man (a `:dodge` CHECK the quarterback won, 2.4); registration
 * from the rolls' own bands, the bull rushers' window reports and the LATE waits registered at the top of
 * a tick on the list the book was handed (the spies' `top`), and his grade from the registration that
 * stands, set anew by a registration after a return (late-1). Compares every roll, whole, at its seam;
 * every live hit's `seen` with his registration then, and every blocked catcher's unseen (ruling G); and returns
 * what the play reached, and, in `reads` when given, what stood at each tick's reads (after the tick's
 * line battle and its rolls, before its picks: plan §2's tick order, step 3).
 */
interface AtReads {
  readonly registered: ReadonlySet<string>;
  readonly grade: ReadonlyMap<string, "EARLY" | "LATE">;
  /** The men whose grade now is not their first registration's: set anew after a return (late-1). */
  readonly regraded: ReadonlySet<string>;
}
/** A `:dodge` CHECK the quarterback won (2.4): his man comes round behind and rolls on `:return`. */
const isWonDodge = (e: MatchEventEnvelope): boolean =>
  e.event.type === "CHECK" &&
  e.event.payload.checkKind === "arrival_contest" &&
  e.event.payload.roll !== undefined &&
  e.event.payload.roll.rngLabel.endsWith(":dodge") &&
  e.event.payload.band === "QB_DODGES";
function restateOneRoll(
  play: Step7Play,
  args: { readonly state: MatchGameState; readonly calls: PlayCalls; readonly tunables: Tunables; readonly log: readonly LogEntry[]; readonly where: string },
  coverage: Coverage,
  reads?: Map<string, AtReads>,
): void {
  const { events } = play;
  const rolls = rollsOf(play);
  const where = args.where;
  // The recorder holds the rolls and, on a tree with the sidestep or the slide, their decisions (P14's and P15's stand-ins).
  const decisions = play.records.filter((r) => r.kind === "decision");
  if (args.tunables.pocket.sight?.sidestep === undefined && args.tunables.pocket.sight?.slide === undefined) expect(decisions, where).toEqual([]);
  expect(play.records.length, where).toBe(rolls.length + decisions.length);
  const reg = args.tunables.pocket.sight?.registration;
  if (reg?.kind !== "ONE_ROLL") throw new Error("restateOneRoll: not a tree with the one roll");
  const qb = args.state.players[String(args.state.quarterback)]!;
  const declared = new Map(args.calls.defense.rush.map((r) => [String(r.rusher), r.alignment]));
  const awarenessMod = Math.round(getAttr(qb.attributes.values, ATTR.awareness) / M7.awarenessDivisor);
  const hasTrait = qb.attributes.traits.has(TRAIT.pocketAwareness as unknown as string);
  const rushLabel = events.flatMap((e) => (e.event.type === "CHECK" && e.event.payload.roll !== undefined && e.event.payload.roll.rngLabel.includes("/rush/") ? [e.event.payload.roll.rngLabel] : []))[0];
  const prefix = rushLabel === undefined ? undefined : rushLabel.slice(0, rushLabel.indexOf("/rush/"));
  const pushes = args.log.flatMap((e) => (e.kind === "push" ? [e] : []));
  const tops = new Map<string, Extract<LogEntry, { kind: "top" }>>();
  for (const e of args.log) {
    if (e.kind !== "top") continue;
    expect(tops.has(e.tick.toFixed(1)), `${where}: one top of tick ${e.tick}`).toBe(false);
    tops.set(e.tick.toFixed(1), e);
  }

  const threats = new Map<string, Tracked>();
  const registered = new Set<string>();
  const grade = new Map<string, "EARLY" | "LATE">();
  const firstGrade = new Map<string, "EARLY" | "LATE">();
  const behind = new Set<string>();
  const pending = new Set<string>();
  const missed = new Set<string>();
  const drawn = new Set<string>();
  let next = 0;

  const register = (r: string, band: "EARLY" | "LATE"): void => {
    registered.add(r);
    // late-1: his grade is his first registration's, but a registration after he came round behind sets it
    // anew (revision 2 re-rolls his sight at the return, ADR:798; its LATE row is one rule, ADR:793).
    if (!grade.has(r) || behind.has(r)) grade.set(r, band);
    if (!firstGrade.has(r)) firstGrade.set(r, band);
  };
  const dueOf = (seam: Seam, rusher: string, tick: number, label: LookLabel): Due => {
    const th = threats.get(rusher)!;
    expect(declared.get(rusher), `${where}: ${rusher}'s alignment declared`).toBe(th.alignment);
    return {
      seam,
      rusher,
      tick,
      label,
      from: behind.has(rusher) ? "BEHIND" : fromClassOf(th.approach, th.alignment),
      r10: Math.round((th.eta - tick) * 10),
      origin: th.origin,
      approach: th.approach,
    };
  };
  const order = (a: Due, b: Due): number => a.r10 - b.r10 || a.rusher.localeCompare(b.rusher);
  const seam = (dues: Due[], seq: number, atTick: number | undefined): void => {
    dues.sort(order);
    const rolling: Due[] = [];
    for (const d of dues) {
      if (d.label === "sense" && d.approach === "PUSH") {
        // A bull rusher's threat: EARLY with no roll and no CHECK (revision 2; M7 rolls none for him).
        pending.delete(d.rusher);
        register(d.rusher, "EARLY");
        bump(coverage, `PUSH at its ${d.seam}, no roll`);
        continue;
      }
      const key = `t${d.tick.toFixed(1)}/${d.rusher}:${d.label}`;
      if (drawn.has(key)) {
        bump(coverage, "a label drawn already");
        continue;
      }
      if (d.label === "return" && drawn.has(`t${d.tick.toFixed(1)}/${d.rusher}:sense`)) bump(coverage, "return on his :sense tick");
      drawn.add(key);
      rolling.push(d);
    }
    const got: typeof rolls = [];
    while (next < rolls.length && rolls[next]!.at.seq === seq) got.push(rolls[next++]!);
    const rollPrefix = got[0]?.payload.roll.rngLabel.slice(0, got[0].payload.roll.rngLabel.indexOf("/sight/"));
    const want = rolling.map((d, k) => {
      const raw = got[k]?.payload.roll.raw ?? 0;
      const modifiers: RollModifier[] = [
        { source: `${qb.bio.position} awareness (one roll)`, attr: ATTR.awareness, value: awarenessMod },
        ...(hasTrait ? [{ source: "Trait: pocketAwareness (one roll)", trait: TRAIT.pocketAwareness, value: M7.traitBonus }] : []),
        { source: `from ${d.from} (one roll)`, value: M7.fromTerm[d.from] },
      ].filter((m) => m.value !== 0);
      const total = raw + modifiers.reduce((s, m) => s + m.value, 0);
      const margin = total - reg.target;
      const payload: PocketSensePayload = {
        checkKind: "pocket_sense",
        actors: [qb.bio.id, playerId(d.rusher)],
        roll: { die: "d100", raw, modifiers, total, rngLabel: `${prefix ?? rollPrefix ?? "?"}/sight/t${d.tick.toFixed(1)}/${d.rusher}:${d.label}` },
        tier: tierFor(args.tunables, margin),
        margin,
        testsAttrs: [ATTR.awareness],
        target: reg.target,
        band: bandOf(margin),
      };
      return { kind: "pocketSense", payload, at: { seq, tick: atTick } };
    });
    expect(got, `${where} at seq ${seq}`).toEqual(want);
    for (const [k, d] of rolling.entries()) {
      const band = got[k]!.payload.band;
      expect(got[k]!.payload.roll.raw).toBeGreaterThanOrEqual(1);
      expect(got[k]!.payload.roll.raw).toBeLessThanOrEqual(100);
      if (missed.has(d.rusher)) bump(coverage, "MISSED, then rolled again");
      pending.delete(d.rusher);
      if (band === "EARLY") register(d.rusher, "EARLY");
      else if (band === "LATE") {
        if (d.r10 <= LATE_WITHIN_TENTHS) {
          register(d.rusher, "LATE");
          bump(coverage, "LATE at once");
        } else {
          pending.add(d.rusher);
          bump(coverage, "LATE waits");
        }
      } else missed.add(d.rusher);
      bump(coverage, `rolls ${d.seam}`);
      bump(coverage, `band ${band}`);
      bump(coverage, `from ${d.from}`);
      if (d.seam === "beat") bump(coverage, `beat ${d.origin === "WON_REP" ? "won rep" : "late block"}`);
      if (d.from === "BEHIND" && d.label === "sense") bump(coverage, "sense BEHIND");
    }
    if (rolling.length >= 2) bump(coverage, `batch ${rolling[0]!.seam}`);
  };
  const apply = (e: MatchEventEnvelope): void => {
    if (e.event.type === "QB_HIT" && e.event.payload.seen !== undefined) {
      const r = String(e.event.payload.rusher);
      if (e.event.payload.approach === "BLOCKED") {
        // Ruling G: every ONE_ROLL tree is on step 6's UNSEEN_IF_UNREGISTERED, as J0 is, and a named blocked catcher
        // is unregistered (passPlay.ts builds him so), so his hit is unseen.
        expect(e.event.payload.seen, `${where}: blocked ${r}`).toBe(false);
        bump(coverage, "hit by a blocked catcher, unseen");
      } else {
        expect(e.event.payload.seen, `${where}: ${r} at seq ${e.seq}`).toBe(registered.has(r));
        bump(coverage, e.event.payload.seen ? `hit seen ${grade.get(r)}` : "hit unseen");
      }
    }
    if (e.event.type !== "RUSH_THREAT") return;
    const pl = e.event.payload;
    const r = String(pl.rusher);
    if (pl.state === "RESET") threats.delete(r);
    else threats.set(r, { eta: pl.etaTick, approach: pl.approach, alignment: pl.alignment, origin: pl.origin });
  };

  let i = 0;
  let lastSnap: number | undefined;
  while (i < events.length && events[i]!.event.type !== "TICK") {
    if (events[i]!.event.type === "RUSH_THREAT") lastSnap = events[i]!.seq;
    apply(events[i]!);
    i += 1;
  }
  if (lastSnap !== undefined) {
    seam([...threats.keys()].filter((r) => threats.get(r)!.eta > EPS).map((r) => dueOf("snap", r, 0, "sense")), lastSnap + 1, undefined);
  }
  while (i < events.length) {
    const tickEvent = events[i]!;
    if (tickEvent.event.type !== "TICK") throw new Error(`${where}: expected a TICK at ${String(tickEvent.seq)}`);
    const t = tickEvent.event.payload.tick;
    let end = i + 1;
    while (end < events.length && events[end]!.event.type !== "TICK") end += 1;
    // The top of the tick: no roll; each LATE wait on the list the book was handed, within half a second (arrived
    // or not), registered LATE.
    const top = tops.get(t.toFixed(1));
    const promote = (top?.list ?? []).filter((x) => pending.has(x.rusher) && !registered.has(x.rusher) && Math.round((x.eta - t) * 10) <= LATE_WITHIN_TENTHS);
    expect([...(top?.promoted ?? [])].sort(), `${where} at ${t}`).toEqual(promote.map((x) => x.rusher).sort());
    for (const x of promote) {
      pending.delete(x.rusher);
      register(x.rusher, "LATE");
      bump(coverage, x.eta <= t + EPS ? "LATE registered on his arrival tick" : "LATE registered at his half second");
    }
    seam([], tickEvent.seq + 1, t);
    i += 1;
    while (i < end && events[i]!.event.type !== "POCKET_STATUS") apply(events[i++]!);
    if (i < end) {
      let last = events[i]!.seq;
      i += 1;
      for (const push of pushes) {
        if (Math.abs(push.tick - t) > EPS) continue;
        if (!registered.has(push.rusher)) bump(coverage, "PUSH registered at his window");
        pending.delete(push.rusher);
        register(push.rusher, "EARLY");
      }
      const created: string[] = [];
      while (i < end && isLineBattle(events[i]!)) {
        const e = events[i]!;
        if (e.event.type === "RUSH_THREAT") {
          const r = String(e.event.payload.rusher);
          const state = e.event.payload.state;
          if (state === "TRAVELLING" && !threats.has(r)) created.push(r);
          if (state === "RESET" && created.includes(r)) {
            created.splice(created.indexOf(r), 1);
            bump(coverage, "created and retired at once");
          }
        }
        apply(e);
        last = e.seq;
        i += 1;
      }
      if (created.some((r) => registered.has(r))) bump(coverage, "created registered, no roll");
      seam(
        created.filter((r) => threats.has(r) && !registered.has(r) && threats.get(r)!.eta > t + EPS).map((r) => dueOf("beat", r, t, "sense")),
        last + 1,
        t,
      );
      reads?.set(t.toFixed(1), {
        registered: new Set(registered),
        grade: new Map(grade),
        regraded: new Set([...grade].filter(([r, g]) => firstGrade.get(r) !== g).map(([r]) => r)),
      });
    }
    while (i < end) {
      const e = events[i]!;
      if (e.event.type === "QB_DECISION" && e.event.payload.choice === "STEP_UP") {
        const round = [...threats.keys()].filter((r) => threats.get(r)!.approach === "ARC" && threats.get(r)!.eta > t + EPS);
        for (const r of round) {
          registered.delete(r);
          behind.add(r);
          pending.delete(r);
        }
        if (round.length > 0) bump(coverage, "step-ups with an ARC man");
        let last = e.seq;
        i += 1;
        while (i < end && events[i]!.event.type === "RUSH_THREAT") {
          apply(events[i]!);
          last = events[i]!.seq;
          i += 1;
        }
        const live = round.filter((r) => threats.has(r) && threats.get(r)!.eta > t + EPS);
        bump(coverage, "no return, retired", round.length - live.length);
        seam(live.map((r) => dueOf("return", r, t, "return")), last + 1, t);
        continue;
      }
      if (isWonDodge(e)) {
        // 2.4: a won dodge puts his man round behind; his DELAYED (and a retirement past the clock) follow the
        // CHECK, then his `:return` (BEHIND), as a step-up's.
        const r = String(e.event.type === "CHECK" ? e.event.payload.actors[0] : "");
        registered.delete(r);
        behind.add(r);
        pending.delete(r);
        bump(coverage, "won dodges");
        let last = e.seq;
        i += 1;
        while (i < end && events[i]!.event.type === "RUSH_THREAT") {
          apply(events[i]!);
          last = events[i]!.seq;
          i += 1;
        }
        const live = threats.has(r) && threats.get(r)!.eta > t + EPS;
        if (!live) bump(coverage, "won dodge, retired");
        seam(live ? [dueOf("return", r, t, "return")] : [], last + 1, t);
        continue;
      }
      apply(e);
      i += 1;
    }
  }
  expect(next, `${where}: every roll restated`).toBe(rolls.length);
  bump(coverage, "plays");
}

const toPlay = (f: ReturnType<typeof frontWithPicture>): { state: MatchGameState; calls: PlayCalls } => ({ state: f.scenario.state, calls: f.calls });
/** The front with two extras, both declared on the EDGE and pictured there. */
function edgeBlitzer(): { state: MatchGameState; calls: PlayCalls } {
  const f = frontWithPicture({ extras: 2 });
  const edge = <R extends { readonly rusher: DefensivePlayCall["rush"][number]["rusher"] }>(r: R): R => (String(r.rusher).startsWith("blz") ? { ...r, alignment: "EDGE" as const } : r);
  const calls: PlayCalls = { ...f.calls, defense: { ...f.calls.defense, rush: f.calls.defense.rush.map(edge), shownRush: f.calls.defense.shownRush.map(edge) } };
  return { state: f.scenario.state, calls: withPicture(f.scenario.state, calls) };
}
type Scenarios = readonly (readonly [string, () => { state: MatchGameState; calls: PlayCalls }])[];
const FRONTS: Scenarios = [
  ["front", () => toPlay(frontWithPicture())],
  ["front +2", () => toPlay(frontWithPicture({ extras: 2 }))],
  ["front +2, a stunt", () => toPlay(frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] }))],
  ["front +2, the extras on the edge", edgeBlitzer],
];
const PICTURED: Scenarios = PASS_FIXTURES.map(([name, build]) => [
  `${name}, pictured`,
  () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  },
] as const);

/**
 * The one roll alone: the shape-S test tree at four targets, H0's tree (its fronts), the step-up delay, the shed
 * delay, the fast beat, and half-second travel (a creation's roll within the half second).
 */
function corpora(): readonly { readonly name: string; readonly tunables: Tunables; readonly scenarios: Scenarios; readonly seeds: number }[] {
  return [
    { name: "the one roll", tunables: s7wAt(ONE_ROLL_FILED.target), scenarios: PASS_FIXTURES, seeds: 12 },
    { name: "the one roll at 60", tunables: s7wAt(60), scenarios: PASS_FIXTURES, seeds: 12 },
    { name: "every roll EARLY", tunables: s7wAt(ALWAYS), scenarios: PASS_FIXTURES, seeds: 4 },
    { name: "every roll MISSED", tunables: s7wAt(NEVER_REGISTERS), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "on H0's tree", tunables: h0At(ONE_ROLL_FILED.target), scenarios: FRONTS, seeds: 25 },
    { name: "on H0's tree at 60", tunables: h0At(60), scenarios: FRONTS, seeds: 25 },
    { name: "on H0's tree, every roll MISSED", tunables: h0At(NEVER_REGISTERS), scenarios: [...FRONTS, ...PICTURED], seeds: 10 },
    { name: "a 2 s step-up delay", tunables: withStepUpDelay(s7wAt(ONE_ROLL_FILED.target), 2.0), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "a 2 s step-up delay at 60", tunables: withStepUpDelay(s7wAt(60), 2.0), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "on H0's tree, a 2 s step-up delay at 60", tunables: withStepUpDelay(h0At(60), 2.0), scenarios: FRONTS, seeds: 20 },
    { name: "on H0's tree, a 1.5 s shed delay, every roll MISSED", tunables: withShedDelay(h0At(NEVER_REGISTERS), 1.5), scenarios: FRONTS, seeds: 20 },
    { name: "the fast beat", tunables: withFastBeat(s7wAt(ONE_ROLL_FILED.target)), scenarios: [["bull rush", buildBullRushScenario], ["base", () => buildScenario()]], seeds: 60 },
    { name: "half-second travel at 60", tunables: withShortTravel(s7wAt(60)), scenarios: PASS_FIXTURES, seeds: 10 },
    { name: "on H0's tree, half-second travel at 60", tunables: withShortTravel(h0At(60)), scenarios: FRONTS, seeds: 20 },
  ];
}

describe("ADR-089 step 7, plan §2.9: the one roll in play, restated from the stream", () => {
  it("every roll of every play is revision 2's: at the snap, at a creation and at a step-up's :return, in order, with its terms and band; each LATE wait registered on its tick; each hit's seen by his registration", () => {
    const coverage: Coverage = {};
    for (const { name, tunables, scenarios, seeds } of corpora()) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${name}, ${fixture}, ${i}`;
          const { play, calls: declared, log } = playLogged(state, calls, `one-roll-${name}-${fixture}-${i}`, tunables);
          restateOneRoll(play, { state, calls: declared, tunables, log, where }, coverage);
        }
      }
    }
    // MEASURED on these seeds: see the stage notes (part-2.9.md; part-half-checks.md since ruling E). Since ruling G
    // (part-half-checks-again.md) the 2 hits by a blocked catcher are unseen (seen before it); no other count moved.
    for (const k of [
      "rolls snap",
      "rolls beat",
      "rolls return",
      "band EARLY",
      "band LATE",
      "band MISSED",
      "from FRONT",
      "from SIDE",
      "from BEHIND",
      "sense BEHIND",
      "beat won rep",
      "beat late block",
      "batch snap",
      "batch beat",
      "LATE at once",
      "LATE waits",
      "LATE registered at his half second",
      "PUSH registered at his window",
      "PUSH at its beat, no roll",
      "created registered, no roll",
      "MISSED, then rolled again",
      "step-ups with an ARC man",
      "hit seen EARLY",
      "hit seen LATE",
      "hit unseen",
      "LATE registered on his arrival tick",
      "return on his :sense tick",
      "no return, retired",
      "created and retired at once",
    ]) {
      expect(coverage[k] ?? 0, `${k}: ${JSON.stringify(coverage)}`).toBeGreaterThan(0);
    }
    expect(coverage["a label drawn already"] ?? 0).toBe(0);
  });

  it("the readers read the design's readings: ONE_ROLL_READERS on every tick, the published status, no throw held back; one read fewer exactly when a LATE man sets must act on its own tick, his grade restated from the stream (set anew after a return, late-1)", () => {
    let reads = 0;
    let penalties = 0;
    const coverage: Coverage = {};
    for (const { tunables, scenarios, seeds } of [
      { tunables: s7wAt(60), scenarios: PASS_FIXTURES, seeds: 12 },
      { tunables: h0At(60), scenarios: FRONTS, seeds: 25 },
      { tunables: J10_H0_TUNABLES, scenarios: FRONTS, seeds: 10 },
    ]) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${fixture} ${i}`;
          const { play, calls: declared, log } = playLogged(state, calls, `one-roll-reads-${fixture}-${i}`, tunables);
          // The want comes from the restatement's grades, never the book's own (late-1): what stood at each reads.
          const atReads = new Map<string, AtReads>();
          restateOneRoll(play, { state, calls: declared, tunables, log, where }, coverage, atReads);
          for (const e of log) {
            if (e.kind !== "reads") continue;
            reads += 1;
            expect(e.registration).toBe(ONE_ROLL_READERS);
            expect(e.samePublished).toBe(true);
            expect(e.noDesperationThrow).toBe(false);
            const at = atReads.get(e.tick.toFixed(1));
            if (at === undefined) throw new Error(`${where}: no restatement at ${e.tick}'s reads`);
            const grade = e.setter === undefined ? undefined : at.grade.get(e.setter);
            if (e.setter !== undefined) expect(at.registered.has(e.setter), `${where} at ${e.tick}: ${e.setter} registered`).toBe(true);
            expect(e.setterGrade, `${where} at ${e.tick}: the book's grade, the restatement's`).toBe(grade);
            const want = e.forcing === "PER_RUSHER" && !e.mustActStood && grade === "LATE" ? -1 : 0;
            expect(e.lateDelta, `${where} at ${e.tick}`).toBe(want);
            if (e.lateDelta === -1) penalties += 1;
          }
        }
      }
    }
    // MEASURED on these seeds: see the stage notes (part-2.9.md; part-half-checks.md since ruling E). 1341 reads
    // and 18 penalties since ruling E (1378 and 18 at 8507bd5); late-1 moves neither, since no setter on these
    // seeds has his grade set anew (the next test plays seeds that have one). The restatement follows 22 won dodges
    // on J10's tree.
    expect(reads).toBeGreaterThan(600);
    expect(penalties).toBeGreaterThan(8);
    expect(coverage["won dodges"] ?? 0).toBeGreaterThan(10);
  });

  it("late-1 in play: on J10's trees a setter whose grade a registration after a return set anew is met at must act, and the book's grade there is the restatement's (one read fewer on must act's own tick when it is LATE); every :dodge contest is against a man the restatement holds EARLY at its tick (SIDESTEP's grade test)", () => {
    const DODGE = /\/rush\/t(\d+\.\d)\/([^/:]+):dodge$/;
    let regraded = 0;
    let regradedOwnTick = 0;
    let dodges = 0;
    const coverage: Coverage = {};
    // J10's tree on the ruling G test's plays (its label) at twice its seeds, and J10's block on H0's tree with H0's fronts
    // and the pass fixtures, all pictured (FRONTS and PICTURED), on the readers test's label: the first meets setters set
    // anew after must act stood, the second (on its pictured pass fixtures) on must act's own tick.
    for (const { tunables, scenarios, seeds, label } of [
      { tunables: J10_TUNABLES, scenarios: PASS_FIXTURES, seeds: 120, label: "one-roll-blocked" },
      { tunables: J10_H0_TUNABLES, scenarios: [...FRONTS, ...PICTURED], seeds: 80, label: "one-roll-reads" },
    ] as const) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${label} ${fixture} ${i}`;
          const { play, calls: declared, log } = playLogged(state, calls, `${label}-${fixture}-${i}`, tunables);
          const atReads = new Map<string, AtReads>();
          restateOneRoll(play, { state, calls: declared, tunables, log, where }, coverage, atReads);
          for (const e of log) {
            if (e.kind !== "reads" || e.setter === undefined) continue;
            const at = atReads.get(e.tick.toFixed(1));
            if (at === undefined) throw new Error(`${where}: no restatement at ${e.tick}'s reads`);
            const grade = at.grade.get(e.setter);
            expect(at.registered.has(e.setter), `${where} at ${e.tick}: ${e.setter} registered`).toBe(true);
            expect(e.setterGrade, `${where} at ${e.tick}: the book's grade, the restatement's`).toBe(grade);
            expect(e.lateDelta, `${where} at ${e.tick}`).toBe(e.forcing === "PER_RUSHER" && !e.mustActStood && grade === "LATE" ? -1 : 0);
            if (!at.regraded.has(e.setter)) continue;
            regraded += 1;
            if (!e.mustActStood) regradedOwnTick += 1;
          }
          for (const e of play.events) {
            const m = e.event.type === "CHECK" && e.event.payload.checkKind === "arrival_contest" && e.event.payload.roll !== undefined ? DODGE.exec(e.event.payload.roll.rngLabel) : null;
            if (m === null) continue;
            const at = atReads.get(m[1]!);
            if (at === undefined) throw new Error(`${where}: no restatement at ${m[1]}'s :dodge`);
            expect(at.grade.get(m[2]!), `${where} at ${m[1]}: ${m[2]} dodged`).toBe("EARLY");
            dodges += 1;
          }
        }
      }
    }
    // MEASURED on these seeds (part-half-checks-again.md, late1-1): 12 reads whose setter's grade was set anew, each
    // EARLY then LATE after a return, 4 of them on must act's own tick (one read fewer each); 394 :dodge contests,
    // none against a man set anew. With the late-1 line reverted (sight.ts's `register`) the book keeps EARLY for
    // all 12, and on J10's "bull rush" seed 17 SIDESTEP draws its :dodge contest against a man the restatement holds
    // LATE, so this test fails.
    expect(regraded).toBeGreaterThan(6);
    expect(regradedOwnTick).toBeGreaterThan(1);
    expect(dodges).toBeGreaterThan(150);
  });

  it("D20's moment in play: a free runner seen EARLY at the snap is first due on the first tick within 1.0 s and has his alarm there, or later only after a carry, never before it or at the snap; every other snap alarm on the first tick; under the looks every snap alarm on the first tick", () => {
    const counts = { d20: 0, waited: 0, due: 0, moved: 0, ended: 0, firstTick: 0, looksFree: 0, onMoment: 0, carried: 0 };
    /** H8: the men due with no fire or fold, by case, and each named with his play. */
    const noEnd = { drop: 0, carry: 0, "moved off": 0 };
    const noEndMen: string[] = [];
    for (const [tunables, scenarios, seeds] of [
      [J10_H0_TUNABLES, [...FRONTS, ...PICTURED], 30],
      [J10_TUNABLES, PASS_FIXTURES, 30],
    ] as const) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${fixture} ${i}`;
          const { play, log } = playLogged(state, calls, `one-roll-d20-${fixture}-${i}`, tunables);
          const waiting = new Set<string>();
          const free: string[] = [];
          for (const e of log) {
            if (e.kind === "snap" && e.pending) {
              expect(e.grade, where).toBe("EARLY");
              if (e.freeRun) {
                expect(e.at, `${where}: ${e.rusher}`).toBeUndefined();
                waiting.add(e.rusher);
                free.push(e.rusher);
                counts.d20 += 1;
              } else {
                expect(e.at, `${where}: ${e.rusher}`).toBe(0.5);
                counts.firstTick += 1;
              }
            }
            if (e.kind === "d20") {
              expect(waiting.has(e.rusher), `${where}: ${e.rusher}`).toBe(true);
              expect(e.due, `${where}: ${e.rusher} at ${e.tick}, ${String(e.r10)} tenths`).toBe(e.r10 !== undefined && e.r10 <= FREE_RUN_ALARM_WITHIN_TENTHS);
              if (e.due) counts.due += 1;
              else counts.waited += 1;
            }
            if (e.kind === "moved") {
              expect(waiting.has(e.rusher), where).toBe(true);
              expect(e.at, where).toBe(Number((e.tick + 0.5).toFixed(1)));
              counts.moved += 1;
            }
            if (e.kind === "end" && waiting.has(e.rusher)) {
              waiting.delete(e.rusher);
              counts.ended += 1;
            }
          }
          // The moment on the stream (R8's tests-4): each free runner's first tick within 1.0 s on the top of the
          // tick's list is the book's first due answer for him; his :alarm CHECK, or its fold into must act's pick,
          // falls on that tick, or later only after a carry (on each tick he was due before it, the tick's last
          // :alarm pick was an ESCAPE or a SIDESTEP, which leaves the alarms left to the next tick, passPlay's
          // soundAlarms); no :alarm of his comes before it, and none with no fire.
          const alarms = alarmPicksOf(play.events);
          // The tick's last :alarm pick, and a carry on a tick (alarmfix-2): that pick an ESCAPE or a SIDESTEP with no
          // drop after it before the next list was read.
          const lastPick = (u: number): string => alarms.filter((a) => Math.abs(a.tick - u) < EPS).at(-1)?.pick ?? "none";
          const dropOn = (u: number): boolean => log.some((e) => e.kind === "drop" && e.tick !== undefined && Math.abs(e.tick - u) < EPS);
          const carriedOn = (u: number): boolean => (lastPick(u) === "ESCAPE" || lastPick(u) === "SIDESTEP") && !dropOn(u);
          for (const man of free) {
            const at = `${where}: ${man}`;
            const within = log.flatMap((e) =>
              e.kind === "top" && e.list.some((t) => t.rusher === man && remainingTenths(t.eta, e.tick) <= FREE_RUN_ALARM_WITHIN_TENTHS) ? [e.tick] : [],
            )[0];
            const dueTicks = [...new Set(log.flatMap((e) => (e.kind === "d20" && e.rusher === man && e.due ? [e.tick] : [])))];
            const end = log.flatMap((e) => (e.kind === "end" && e.rusher === man ? [e] : []))[0];
            const mine = alarms.filter((a) => a.rusher === man);
            if (dueTicks.length > 0) expect(within, `${at}: his first due answer`).toBe(dueTicks[0]);
            for (const a of mine) expect(within !== undefined && a.tick >= within - EPS, `${at}: an :alarm at ${a.tick}`).toBe(true);
            if (end === undefined) {
              expect(mine, `${at}: an :alarm with no fire`).toEqual([]);
              if (dueTicks.length > 0) {
                // H8: due with no fire or fold. (a) His alarm dropped on or after his first due tick, on a tick whose pick
                // left the pocket or ended the play (plan.md:157, `leftOrEndedOn`); (b) a carry on every tick he was due,
                // with no reading of his after the last (the play ended before his next due); or (c) on his last due tick
                // an in-pocket STEP_UP or slide whose read again took him off the due list (`takenOffOn`). (b) and (c) with
                // no drop: the play ended where no drop is called (the throw checks or the contact site). A drop on a tick
                // whose pick kept him in the pocket fits none of them, and neither does a return (his alarm dropped by
                // `cameRoundBehind`, with no drop record of his).
                const drop = log.find((e): e is Extract<LogEntry, { kind: "drop" }> => e.kind === "drop" && e.men.includes(man));
                const last = dueTicks.at(-1)!;
                const tie = drop?.tick === undefined || drop.tick < dueTicks[0]! - EPS ? undefined : leftOrEndedOn(play.events, drop.tick);
                const kase =
                  drop !== undefined
                    ? tie === undefined
                      ? undefined
                      : "drop"
                    : dueTicks.every(carriedOn) && !log.some((e) => e.kind === "d20" && e.rusher === man && e.tick > last + EPS)
                      ? "carry"
                      : takenOffOn(log, play, man, last)
                        ? "moved off"
                        : undefined;
                expect(kase, `${at}: due at ${dueTicks.join(", ")} with no fire or fold, ${drop === undefined ? "no drop" : `a drop at ${String(drop.tick)}`}`).toBeDefined();
                noEnd[kase!] += 1;
                noEndMen.push(`${where} ${man} (${kase!}${tie === undefined ? "" : ` at ${String(drop?.tick)}, ${tie}`}, due at ${dueTicks.join(" and ")})`);
              }
              continue;
            }
            expect(end.tick !== undefined && within !== undefined && end.tick >= within - EPS, `${at}: his ${end.how} at ${String(end.tick)}`).toBe(true);
            expect(mine.map((a) => a.tick), `${at}: his ${end.how}`).toEqual(end.how === "fire" ? [end.tick] : []);
            if (Math.abs(end.tick! - within!) < EPS) {
              counts.onMoment += 1;
              continue;
            }
            // A carry: on every tick he was due before his end, the tick's last :alarm pick an ESCAPE or a SIDESTEP.
            const before = dueTicks.filter((u) => u < end.tick! - EPS);
            const carried = before.length > 0 && before.every(carriedOn);
            expect(carried, `${at}: his ${end.how} at ${end.tick}, due at ${before.join(", ")}`).toBe(true);
            counts.carried += 1;
          }
        }
      }
    }
    // Under the looks (J0's block on H0's tree) the free-run set is not read: every snap alarm is on the first tick.
    const j0h0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
    for (const [fixture, build] of FRONTS) {
      for (let i = 0; i < 30; i++) {
        const { state, calls } = build();
        const { log } = playLogged(state, calls, `one-roll-d20-${fixture}-${i}`, j0h0);
        for (const e of log) {
          if (e.kind !== "snap" || !e.pending) continue;
          expect(e.at).toBe(0.5);
          if (e.freeRun) counts.looksFree += 1;
        }
      }
    }
    console.log(`D20 counts: ${JSON.stringify(counts)}; no end: ${JSON.stringify(noEnd)}; ${noEndMen.join("; ")}`);
    // MEASURED on these seeds: see the stage notes (part-2.9.md; part-half-checks.md since ruling E;
    // part-half-checks-again.md since ruling G). 199 free runners waiting, 160 readings waited and 221 due (a man due
    // again when an earlier alarm's pick keeps the tick going), 185 ended (223 due and 187 ended before ruling G), 3
    // other snap alarms on the first tick, 99 free runners under the looks; no won rep moved a waiting free runner's
    // alarm in play (the book's test holds that seam).
    expect(counts.d20, JSON.stringify(counts)).toBeGreaterThan(100);
    expect(counts.due, JSON.stringify(counts)).toBeGreaterThan(100);
    expect(counts.waited, JSON.stringify(counts)).toBeGreaterThan(80);
    expect(counts.ended, JSON.stringify(counts)).toBeGreaterThan(90);
    expect(counts.firstTick, JSON.stringify(counts)).toBeGreaterThan(0);
    expect(counts.looksFree, JSON.stringify(counts)).toBeGreaterThan(50);
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e7-oneroll-2.log): of the 185 ended, 163 on
    // their first tick within 1.0 s (120 fired by their own :alarm, 43 folded into must act's pick) and 22 one tick
    // later after a carry, each folded; 13 due with no fire or fold and 1 never within 1.0 s, none with an :alarm.
    // MEASURED (2026-12-06, step7/build/logs/part-feel-checks/measure/h8-3/measure.log, which prints, of the counts
    // above, the 185 ended, the 163 on their first tick and the 22 after a carry, each unchanged, but not the fire and
    // fold split, and the 13 as 11 dropped, 2 carried and 0 moved off): the 13 by case (H8), each blz1, due at 1.0 s
    // only. 11 dropped on that tick, 8 by a pick that ended the play and 3 by one that left the pocket; 2 carried, the
    // play ending before his next due, on "front +2, a stunt" 12 and "front +2, pictured" 24 (both under
    // `J10_H0_TUNABLES`); none moved off by a STEP_UP or a slide.
    // The skeptic's mutant (a drop in place of the read again after an in-pocket pick,
    // step7/build/part-feel-checks/mutants/h8-drop-in-place-of-reread.diff) fails here, on "front +2, the extras on
    // the edge" 0 (step7/build/logs/part-feel-checks/mutants/run5/h8-drop/run.log); with the tie to the pick
    // switched off as well it passes (run5/h8-drop-tie-off/run.log).
    expect(counts.onMoment, JSON.stringify(counts)).toBeGreaterThan(80);
    expect(counts.carried, JSON.stringify(counts)).toBeGreaterThan(10);
    // CHOSEN: about half of the 11 drops, so the tie to the pick stays exercised.
    expect(noEnd.drop, JSON.stringify(noEnd)).toBeGreaterThan(5);
  });

  it("J10's whole tree: every roll carries the one roll's terms and labels, a man he never registered gets no :contact pick at his hit, and slide-sooner and the step-up's NEXT_TICK walk reach men the one roll has not registered", () => {
    const CONTACT = /\/movement\/t(\d+\.\d)\/([^/:]+):contact$/;
    let rolls = 0;
    let unseen = 0;
    let picks = 0;
    // R8's roll-4: since 8507bd5 the readers read the book under ONE_ROLL too (sim/passPlay.ts's readBook), so
    // slide-sooner and the step-up walk's NEXT_TICK reach a man the one roll has not registered. Each is counted
    // from the play (`soonerMoves`), so a build that gated either to the looks fails here.
    let slideSooner = 0;
    let nextTick = 0;
    const tally = (play: Step7Play, where: string): void => {
      for (const m of soonerMoves(play)) {
        // A man brought sooner is one the one roll has not registered: no EARLY roll of his since his last return
        // (an EARLY roll registers him at once), and no bull rusher (EARLY with no roll).
        expect(m.earlyBefore, `${where}: ${m.rusher}`).toBe(false);
        expect(m.approach, `${where}: ${m.rusher}`).not.toBe("PUSH");
        if (m.by === "SLIDE_POCKET") slideSooner += 1;
        else nextTick += 1;
      }
    };
    for (const [tunables, scenarios, seeds] of [
      [J10_TUNABLES, PASS_FIXTURES, 12],
      [J10_H0_TUNABLES, [...FRONTS, ...PICTURED], 8],
      [withStep7(H0_UNSEEN, { sight: { ...SIGHT_J10, registration: oneRollAt(70) } }), FRONTS, 20],
      [withStep7(H0_UNSEEN, { sight: { ...SIGHT_J10, registration: oneRollAt(NEVER_REGISTERS) } }), [...FRONTS, ...PICTURED], 10],
    ] as const) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const where = `${fixture} ${i}`;
          const { play } = playLogged(state, calls, `one-roll-j10-${fixture}-${i}`, tunables);
          for (const r of rollsOf(play)) {
            expect(r.payload.roll.rngLabel, where).toMatch(/\/sight\/t\d+\.\d\/[^/:]+:(sense|return)$/);
            for (const m of r.payload.roll.modifiers) expect(m.source, where).toMatch(/\(one roll\)$/);
            expect(r.payload.target, where).toBe(tunables.pocket.sight!.registration!.kind === "ONE_ROLL" ? (tunables.pocket.sight!.registration as OneRollRegistration).target : -1);
            rolls += 1;
          }
          const contacts = play.events.flatMap((e) => {
            const m = e.event.type === "CHECK" && e.event.payload.roll !== undefined ? CONTACT.exec(e.event.payload.roll.rngLabel) : null;
            return m === null ? [] : [`${m[1]}/${m[2]}`];
          });
          picks += contacts.length;
          tally(play, where);
          for (const e of play.events) {
            if (e.event.type !== "QB_HIT" || e.event.payload.seen !== false) continue;
            const tick = (e.event as { tick?: number }).tick!;
            expect(contacts, `${where}: ${String(e.event.payload.rusher)} at ${tick}`).not.toContain(`${tick.toFixed(1)}/${String(e.event.payload.rusher)}`);
            unseen += 1;
          }
        }
      }
    }
    // J10's own corpus above brings no man sooner (MEASURED on its 542 plays: 4 slides and 65 step-ups at 7a02023
    // and after 35G, logs/part-half-checks-again/corpus-before.jsonl and corpus-after.jsonl; none of them moves a
    // man the one roll has not registered, logs/half-checks/late1-after.log "roll4-main 0 0", from before 35G,
    // with the test's own totals, 3 and 8, unchanged in both corpus logs), so J10's block is played on two trees
    // that do: H0's with the climbs used up and no man registered (a clean expiry slides with men live on its
    // side), and the shape-S test tree at target 100 (a step-up meets a THROUGH man the one roll has not
    // registered).
    const front = FRONTS.find(([name]) => name === "front")!;
    const pictured = (name: string) => PICTURED.find(([n]) => n === `${name}, pictured`)!;
    for (const [tunables, scenarios, seeds] of [
      [noClimbs(withStep7(H0_UNSEEN, { sight: { ...SIGHT_J10, registration: oneRollAt(NEVER_REGISTERS) } })), [front, pictured("front")], 400],
      [withStep7(S7W_UNSEEN, { sight: { ...SIGHT_J10, registration: oneRollAt(100) } }), [PASS_FIXTURES.find(([name]) => name === "front +2")!, pictured("front +2")], 40],
    ] as const) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          tally(playLogged(state, calls, `one-roll-j10-${fixture}-${i}`, tunables).play, `${fixture} ${i}`);
        }
      }
    }
    // MEASURED on these seeds: see the stage notes (part-2.9.md; part-half-checks.md since ruling E). 315 rolls,
    // 47 unseen hits and 20 :contact picks since ruling E (323, 47 and 20 at 8507bd5), late-1 moving none; 3
    // slide-sooner moves and 8 NEXT_TICK walks, all on the two trees after J10's own corpus.
    expect(rolls).toBeGreaterThan(160);
    expect(unseen).toBeGreaterThan(20);
    expect(picks).toBeGreaterThan(10);
    expect(slideSooner).toBeGreaterThan(0);
    expect(nextTick).toBeGreaterThan(0);
  });

  it("ruling G: every blocked catcher's hit on a ONE_ROLL tree is unseen (seen false) and his rated contest tilts BEHIND_NEVER, the quarterback's agility dropped, a man the one roll never registered included", () => {
    const TILT = "Approach tilt (BEHIND or never seen)";
    let blocked = 0;
    let neverRegistered = 0;
    let tilted = 0;
    for (const [tunables, scenarios, seeds] of [
      [J10_H0_TUNABLES, [...FRONTS, ...PICTURED], 60],
      [J10_TUNABLES, PASS_FIXTURES, 60],
      [s7wAt(ONE_ROLL_FILED.target), PASS_FIXTURES, 60],
      [h0At(ONE_ROLL_FILED.target), [...FRONTS, ...PICTURED], 60],
    ] as const) {
      expect(tunables.pocket.outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
      expect(tunables.pocket.contact?.tilts.behindNever.on).toBe(true);
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = build();
          const { play, log } = playLogged(state, calls, `one-roll-blocked-${fixture}-${i}`, tunables);
          for (const e of play.events) {
            if (e.event.type !== "QB_HIT" || e.event.payload.approach !== "BLOCKED") continue;
            const r = String(e.event.payload.rusher);
            const where = `${fixture} ${i}: ${r}`;
            expect(e.event.payload.seen, where).toBe(false);
            blocked += 1;
            // His rated contest takes the BEHIND_NEVER tilt and drops the quarterback's agility; the second arrival
            // reads no rating and no tilt.
            const rollRef = e.event.payload.rollRef;
            const c = play.events.find((x) => x.event.type === "CHECK" && x.event.payload.checkKind === "arrival_contest" && x.event.payload.roll?.rngLabel === rollRef);
            if (c?.event.type === "CHECK" && c.event.payload.opposedRoll !== undefined) {
              expect(c.event.payload.roll?.modifiers.find((m) => m.source === TILT)?.value, where).toBe(tunables.pocket.contact!.tilts.behindNever.rusherBonus);
              expect(c.event.payload.opposedRoll.modifiers.map((m) => m.source), where).not.toContain("Agility");
              tilted += 1;
            }
            // No roll of his registered him before the hit, and no push window reported him: he was never registered.
            const rolled = rollsOf(play).some((x) => String(x.payload.actors[1]) === r && x.at.seq < e.seq && x.payload.band !== "MISSED");
            const pushed = log.some((x) => x.kind === "push" && x.rusher === r);
            if (!rolled && !pushed) neverRegistered += 1;
          }
        }
      }
    }
    // MEASURED on these seeds (part-half-checks-again.md, ruling G): 17 blocked catchers' hits, all 17 by a man never
    // registered, each unseen, and 17 rated contests tilted BEHIND_NEVER (17 and 17 before ruling G, each seen).
    expect(blocked).toBeGreaterThan(8);
    expect(neverRegistered).toBeGreaterThan(8);
    expect(tilted).toBeGreaterThan(8);
  });

  it("a play whose every roll registers him EARLY is its base's with the trait's budget term at 0, event for event, its rolls in the recorder only, the plays with a roll counted apart from those with none; where a roll is LATE or MISSED, the readers move the stream", () => {
    let sameRolled = 0;
    let noRoll = 0;
    let moved = 0;
    // Ruling G: each base on its arm's outs block (UNSEEN_IF_UNREGISTERED), so a pair differs only in the registration.
    const pairs: readonly (readonly [Tunables, Tunables, Scenarios])[] = [
      [s7wAt(ALWAYS), S7W_UNSEEN, PASS_FIXTURES],
      [s7wAt(ONE_ROLL_FILED.target), S7W_UNSEEN, PASS_FIXTURES],
      [s7wAt(60), S7W_UNSEEN, PASS_FIXTURES],
      [h0At(ALWAYS), H0_UNSEEN, FRONTS],
      [h0At(ONE_ROLL_FILED.target), H0_UNSEEN, FRONTS],
      [h0At(60), H0_UNSEEN, FRONTS],
      [s7wAt(NEVER_REGISTERS), S7W_UNSEEN, PASS_FIXTURES],
      [h0At(NEVER_REGISTERS), H0_UNSEEN, FRONTS],
    ];
    for (const [arm, base, scenarios] of pairs) {
      // Ruling E: the one roll carries the trait's +10, so its budget term leaves under ONE_ROLL; the base
      // it is paired with leaves it out too (the fixtures' qb1 holds the trait).
      const baseAtZero = withoutTraitBudget(base);
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < 15; i++) {
          const { state, calls } = build();
          const declared = withDeclaredAlignments(state, calls, arm);
          const seed = `one-roll-same-${fixture}-${i}`;
          const withRoll = playS7(state, declared, seed, arm);
          const without = playS7(state, declared, seed, baseAtZero);
          expect(without.records).toEqual([]);
          const equal = JSON.stringify(withRoll.events) === JSON.stringify(without.events);
          const rolls = rollsOf(withRoll);
          if (rolls.every((r) => r.payload.band === "EARLY")) {
            expect(equal, `${fixture} ${i}`).toBe(true);
            // A play with no roll is all-EARLY at every target, so it is counted apart (R8's tests-3).
            if (rolls.length === 0) noRoll += 1;
            else sameRolled += 1;
          } else if (!equal) moved += 1;
        }
      }
    }
    // MEASURED on these seeds (part-half-checks-again.md, ruling G: each pair on J0's outs block): 240 plays with a
    // roll, every roll EARLY, and 664 with no roll, each its base's with the term at 0; 70 moved. Under ruling E on
    // step 6's SEEN (part-half-checks.md): 246, 656 and 72. At 8507bd5, the term kept on both sides: 900 the same,
    // the plays with no roll among them, and 73 moved. The floor on the plays with a roll is that count.
    expect(sameRolled).toBeGreaterThanOrEqual(240);
    expect(moved).toBeGreaterThan(35);
  });

  it("rule 4 (determinism): the same seed gives the same stream and the same rolls, in the same order, under the one roll alone and J10", () => {
    for (const { name, tunables, scenarios } of [...corpora(), { name: "J10", tunables: J10_TUNABLES, scenarios: PASS_FIXTURES }, { name: "J10 on H0's tree", tunables: J10_H0_TUNABLES, scenarios: FRONTS }]) {
      for (const [fixture, build] of scenarios) {
        for (let i = 0; i < 2; i++) {
          const a = build();
          const b = build();
          const seed = `again-${name}-${fixture}-${i}`;
          const first = playS7(a.state, withDeclaredAlignments(a.state, a.calls, tunables), seed, tunables);
          const second = playS7(b.state, withDeclaredAlignments(b.state, b.calls, tunables), seed, tunables);
          expect(JSON.stringify(second.events), `${name} ${fixture} ${i}`).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.records), `${name} ${fixture} ${i}`).toBe(JSON.stringify(first.records));
        }
      }
    }
  });

  it("the gate: J10 and the one roll alone are refused before any event, the recorder untouched, by step 6's P21 first under the build's own petitions (their outs block J0's, ruling G) and by P13 under step 7's with P13 withheld; granted with no recorder a roll is refused by P13's name, a decision with no roll by P14's or P15's, and a play with neither is played whole; J10 is on J0's UNSEEN_IF_UNREGISTERED and its block on SEEN is refused", () => {
    const { state, calls } = buildScenario();
    for (const t of [J10_TUNABLES, J10_H0_TUNABLES, withStep7(S7W_UNSEEN, { sight: SIGHT_ONE_ROLL })]) {
      const declared = withDeclaredAlignments(state, t === J10_H0_TUNABLES ? withPicture(state, calls) : calls, t);
      const r = recorder7();
      expect(() => simulatePassPlayWith(state, declared, "one-roll-gate", t, { petitions: { ...GRANTED_S7, P13: false }, step7Recorder: r })).toThrow(
        "the registration ONE_ROLL (pocket.sight.registration) is refused until petition P13 is lifted",
      );
      expect(() => simulatePassPlay(state, declared, "one-roll-gate", t)).toThrow("pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused until petition P21 is lifted");
      expect(r.records).toEqual([]);
    }
    let refused = 0;
    let played = 0;
    let decided = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 4; i++) {
        const b = build();
        const d = withDeclaredAlignments(b.state, b.calls, J10_TUNABLES);
        const seed = `one-roll-no-recorder-${fixture}-${i}`;
        const run = playS7(b.state, d, seed, J10_TUNABLES);
        const rolled = rollsOf(run).length > 0;
        const play = (): unknown => simulatePassPlayWith(b.state, d, seed, J10_TUNABLES, { petitions: GRANTED_S7 });
        if (rolled) {
          expect(play, `${fixture} ${i}`).toThrow("@ff/engine: a pocket_sense CHECK cannot be written: petition P13 is not lifted (ADR-089 step 7)");
          refused += 1;
        } else {
          // No roll: with no record either the play is played whole with no recorder; a play whose first record
          // is a decision is refused there, by the slide's P14 or the sidestep's P15.
          const first = run.records[0];
          if (first === undefined) {
            expect(play, `${fixture} ${i}`).not.toThrow();
            played += 1;
          } else {
            expect(first.kind, `${fixture} ${i}`).toBe("decision");
            if (first.kind === "decision") expect(play, `${fixture} ${i}`).toThrow("petition " + (first.payload.choice === "SLIDE_POCKET" ? "P14" : "P15") + " is not lifted");
            decided += 1;
          }
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e7-oneroll-2.log): 11 refused by P13, 40 played
    // with no recorder and no throw, 1 refused by P14 or P15 at a decision with no roll (P14's: a SLIDE_POCKET on
    // "bull rush" seed 1); before the decision was told apart, the 41 with no roll were all counted played.
    expect(refused).toBeGreaterThan(5);
    expect(played).toBeGreaterThan(20);
    expect(decided).toBeGreaterThan(0);
    // Ruling G: J10 is J0 with ONE_ROLL, J0's outs block included; its block on step 6's SEEN is refused by the pair rule.
    expect(J10_TUNABLES.pocket.outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    expect(J10_H0_TUNABLES.pocket.outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    expect(J0_TUNABLES.pocket.outs?.caughtSeen).toBe("UNSEEN_IF_UNREGISTERED");
    const seen = withStep7(S7W_TUNABLES, { sight: SIGHT_J10 });
    expect(() => playS7(state, withDeclaredAlignments(state, calls, seen), "one-roll-pair", seen)).toThrow(
      "the one roll (pocket.sight.registration ONE_ROLL) with pocket.outs.caughtSeen SEEN: a live man the one roll has not registered is unseen",
    );
    expect(played + refused + decided).toBe(PASS_FIXTURES.length * 4);
  });
});
