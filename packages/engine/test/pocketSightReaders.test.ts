/**
 * ADR-089 step 7, PART 2.2 (step-7 plan §2.2; ADR:486-499, :651-652, :793, :2978-2982; AM-20
 * `latePenalty`, `never`, `readPenalty`, `seen`): REGISTRATION'S READERS, behind `pocket.sight` with the
 * LOOKS registration (arm J1; information arms J8 and J9).
 *
 * 1. What the readers read on one tick, before the reads (`sightReadsOf`): must act's registered part,
 *    the LATE read penalty (once, on must act's own tick, when the threat that sets it is LATE), the
 *    status the read penalty reads (J8) and the literal "no choice" (J9).
 * 2. The rebuild after a shed (`rebuiltTick` with his sight): must act's first minimum over the men he
 *    has registered, as at the tick's own must act.
 * 3. The escape roll's two terms with no man in both, and the catcher's order (`sideCatchOf`,
 *    `sideCatcherOf`).
 * 4. Seen: the live catcher by his registration, the blocked catcher by band through `caughtFactsOf`
 *    (step 6's leaf), and the BEHIND_NEVER tilt.
 * 5. The picks read the registered threats (`rankResponses`, `climbLaneOpen`).
 * 6. In play, the wiring, read through pass-through spies: every reader under the switch reads what the
 *    rule gives it (the escape roll his sight on every man on the card, on J0's block a man he graded and has
 *    not registered now among them, and the catcher the roll's own terms), and none of it runs under
 *    `pocket-1.s6`, the all-off block or a part played alone (P-18c); the check refuses a ONE_ROLL tree, whose
 *    readers read the book with revision 2's readings (held in `pocketOneRoll.test.ts`).
 * 7. In play, what the stream shows: a NEVER contact is unseen and tilts BEHIND_NEVER; a bull rusher's
 *    hit is seen; a tree with no registration that rolls (LOOKS or ONE_ROLL) keeps every live man's
 *    hit seen; J8 and J9 move the stream only from a tick on which their reading differs.
 *
 * The refused pairs of `sight.seen` and `caughtSeen` are held in `pocketRulesStep7.test.ts` (E1, the
 * blocked catcher's seen is step 6's leaf). Ratings are named by registry id (awareness).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** Every reader's call on the play, in the order the play made them (pass-through spies; nothing changed). */
const H = vi.hoisted(() => ({
  log: [] as { readonly fn: string; readonly args: readonly unknown[]; readonly result: unknown; readonly snap?: unknown }[],
  /** His sight as the last `sightReadsOf` read it, and the tick's list as it now stands (the rebuild's after a shed). */
  book: undefined as undefined | { sees(rusher: unknown): boolean; gradeOf(rusher: unknown): unknown },
  list: [] as readonly { readonly rusher: unknown }[],
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  return {
    ...real,
    sightReadsOf: vi.fn((args: Parameters<typeof real.sightReadsOf>[0]) => {
      const result = real.sightReadsOf(args);
      H.book = args.sight;
      H.list = args.threats;
      H.log.push({ fn: "sightReadsOf", args: [args], result, snap: args.threats.map((t) => args.sight.sees(t.rusher)) });
      return result;
    }),
  };
});
vi.mock("../src/resolve/qbRead.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/qbRead.js")>();
  return {
    ...real,
    readCapacityPerTick: vi.fn((...a: Parameters<typeof real.readCapacityPerTick>) => {
      const result = real.readCapacityPerTick(...a);
      H.log.push({ fn: "readCapacityPerTick", args: a, result });
      return result;
    }),
  };
});
vi.mock("../src/resolve/pocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocket.js")>();
  return {
    ...real,
    mustActThreat: vi.fn((...a: Parameters<typeof real.mustActThreat>) => {
      const result = real.mustActThreat(...a);
      H.log.push({ fn: "mustActThreat", args: a, result });
      return result;
    }),
  };
});
vi.mock("../src/sim/contactTick.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/contactTick.js")>();
  return {
    ...real,
    rebuiltTick: vi.fn((args: Parameters<typeof real.rebuiltTick>[0]) => {
      const result = real.rebuiltTick(args);
      H.list = result.threats;
      H.log.push({ fn: "rebuiltTick", args: [args], result, snap: H.book === undefined ? undefined : result.threats.map((t) => H.book!.sees(t.rusher)) });
      return result;
    }),
  };
});
vi.mock("../src/resolve/pocketMovement.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocketMovement.js")>();
  return {
    ...real,
    resolvePocketMovement: vi.fn((args: Parameters<typeof real.resolvePocketMovement>[0]) => {
      const book = H.book;
      H.log.push({ fn: "pick", args: [args], result: undefined, snap: book === undefined ? undefined : H.list.filter((t) => book.sees(t.rusher)) });
      return real.resolvePocketMovement(args);
    }),
  };
});
vi.mock("../src/sim/cleanPocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/cleanPocket.js")>();
  return {
    ...real,
    resolveCleanPick: vi.fn((args: Parameters<typeof real.resolveCleanPick>[0]) => {
      const book = H.book;
      H.log.push({ fn: "pick", args: [args], result: undefined, snap: book === undefined ? undefined : H.list.filter((t) => book.sees(t.rusher)) });
      return real.resolveCleanPick(args);
    }),
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    sideCatchOf: vi.fn((...a: Parameters<typeof real.sideCatchOf>) => {
      const result = real.sideCatchOf(...a);
      const sees = a[2].sees;
      // His sight from the book, as the other spies read it, beside what the escape roll was handed: on the
      // roll's own threats, and on every man on the card (R11's readers-1), with the men on the card he graded
      // and has not registered now (a man who came round behind and was not registered again).
      const book = H.book;
      H.log.push({
        fn: "sideCatchOf",
        args: a,
        result,
        snap: {
          book: book === undefined ? undefined : a[2].threats.map((t) => book.sees(t.rusher)),
          handed: sees === undefined ? undefined : a[2].threats.map((t) => sees(t.rusher)),
          cardBook: book === undefined ? undefined : a[2].card.map((m) => book.sees(m.rusher)),
          cardHanded: sees === undefined ? undefined : a[2].card.map((m) => sees(m.rusher)),
          gradedUnseen: book === undefined ? undefined : a[2].card.filter((m) => book.gradeOf(m.rusher) !== undefined && !book.sees(m.rusher)).map((m) => String(m.rusher)),
        },
      });
      return result;
    }),
    sideCatcherOf: vi.fn((...a: Parameters<typeof real.sideCatcherOf>) => {
      const result = real.sideCatcherOf(...a);
      const book = H.book;
      H.log.push({ fn: "sideCatcherOf", args: a, result, snap: book === undefined ? undefined : a[3].map((t) => book.sees(t.rusher)) });
      return result;
    }),
    caughtFactsOf: vi.fn((...a: Parameters<typeof real.caughtFactsOf>) => {
      const result = real.caughtFactsOf(...a);
      const c = a[1];
      H.log.push({ fn: "caughtFactsOf", args: a, result, snap: H.book !== undefined && c.kind === "LIVE" ? H.book.sees(c.threat.rusher) : undefined });
      return result;
    }),
  };
});

import { playerId, setAttr } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { pocketStatusFor, readCapacityDeltaFor } from "../src/resolve/pocket.js";
import type { PocketStatusRung } from "../src/resolve/pocket.js";
import { climbLaneOpen, rankResponses } from "../src/resolve/pocketMovement.js";
import { readCapacityPerTick } from "../src/resolve/qbRead.js";
import type { ClimbLaneThreat } from "../src/resolve/pocketMovement.js";
import { tiltClassOf } from "../src/resolve/contact.js";
import { minTimeToArrival, nearestThreat } from "../src/resolve/rushThreat.js";
import type { ArrivalClock, RushThreat } from "../src/resolve/rushThreat.js";
import { rebuiltTick } from "../src/sim/contactTick.js";
import type { RebuiltTick } from "../src/sim/contactTick.js";
import { caughtFactsOf, sideCatchOf, sideCatcherOf } from "../src/sim/outs.js";
import type { CatchMan, SideCatchTerms } from "../src/sim/outs.js";
import type { PocketForcing } from "../src/sim/pocketRules.js";
import { SightBook, sightReadsOf } from "../src/sim/sight.js";
import type { SightGrade, SightReads, SightReadsArgs, SightView } from "../src/sim/sight.js";
import type { LooksRegistration, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls, RunSide } from "../src/types.js";
import { makePlayer } from "./fixtures.js";
import { BEAT_CLOCK_WITH_WINDOW, PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  ALL_OFF_S7_TUNABLES,
  J2_TUNABLES,
  J3_TUNABLES,
  J4_TUNABLES,
  J5_TUNABLES,
  J6_TUNABLES,
  J7_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIGHT_FILED,
  playS7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Play } from "./step7Fixtures.js";
import type { BeatClockTunables } from "../src/tunables.js";

afterEach(() => {
  H.log.length = 0;
  H.book = undefined;
  H.list = [];
});

const EPS = 1e-9;
const ALWAYS = -1000;
const NEVER_REGISTERS = 1000;
const looksAt = (target: number, over: Partial<LooksRegistration> = {}): LooksRegistration => ({ ...LOOKS_FILED, target, ...over });
/** H0's tree (the picture's, must act per rusher, the contact block) with J1's looks at `registration`. */
const h0With = (registration: LooksRegistration): Tunables => withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration } });
const J1_H0 = h0With(LOOKS_FILED);
const J8_H0 = h0With(looksAt(LOOKS_FILED.target, { readPenalty: "REGISTERED_ONLY" }));
const J9_H0 = h0With(looksAt(LOOKS_FILED.target, { never: "LITERAL" }));
/** Shape S with the push window (must act by the status), J1's looks at `target`. */
const s7wAt = (target: number): Tunables => withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { registration: looksAt(target) } });
/** J0's whole block on shape S, its own tree, with J1's looks at `target`. */
const j0At = (target: number): Tunables => withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_FILED, registration: looksAt(target) } });
const withFastBeat = (t: Tunables): Tunables => ({ ...t, passRush: { ...t.passRush, beatClock: { ...BEAT_CLOCK_WITH_WINDOW, thetaSeconds: 1 } as BeatClockTunables } });
/**
 * The quarterback at decisionMaking 95: one read over the half-field rate a tick, so a read penalty
 * costs him a read (the fixtures' passers read at the rate, where `qb.minReadsPerTick` floors any
 * penalty and the current read survives, `tunables.ts`'s `minReadsPerTick`).
 */
const withTwoReads = (state: MatchGameState): MatchGameState => {
  const key = String(state.quarterback);
  const qb = state.players[key];
  if (qb === undefined) throw new Error("fixture: no quarterback");
  return { ...state, players: { ...state.players, [key]: { ...qb, attributes: { ...qb.attributes, values: setAttr(qb.attributes.values, ATTR.decisionMaking, 95) } } } };
};

type Build = () => { state: MatchGameState; calls: PlayCalls };
/** H0's tree needs the snap picture: the fronts, and every pass fixture pictured. */
const H0_FIXTURES: readonly (readonly [string, Build])[] = [
  ["front +2", () => {
    const f = frontWithPicture({ extras: 2 });
    return { state: f.scenario.state, calls: f.calls };
  }],
  ["front +2, a stunt", () => {
    const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] });
    return { state: f.scenario.state, calls: f.calls };
  }],
  ...PASS_FIXTURES.map(([name, build]) => [`${name}, pictured`, () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  }] as const),
];

const id = (s: string): PlayerId => playerId(s);
const clock = (rusher: string, alignment: "EDGE" | "INTERIOR", etaTick: number): ArrivalClock => ({ rusher: id(rusher), alignment, wonAtTick: 0.5, etaTick, rollRef: `test/${rusher}` });
/** A sight a test hands in: who he has registered, and with what grade. */
const view = (grades: Readonly<Record<string, SightGrade>>, unregisteredNow: readonly string[] = []): SightView => ({
  sees: (r) => String(r) in grades && !unregisteredNow.includes(String(r)),
  gradeOf: (r) => grades[String(r)],
});

// ---- 1. what the readers read on one tick -----------------------------------------------------------------

describe("ADR-089 step 7, plan §2.2: what the readers read on one tick, before the reads (sightReadsOf)", () => {
  const T = J1_H0;
  const within = T.arrival.collapsingWithinSeconds;
  const tick = 2.0;
  const reads = (over: Partial<SightReadsArgs<ArrivalClock>> & { readonly threats: readonly ArrivalClock[]; readonly sight: SightView }): SightReads<ArrivalClock> =>
    sightReadsOf({
      tunables: T,
      registration: LOOKS_FILED,
      forcing: "PER_RUSHER",
      tick,
      mustActStood: false,
      published: "CLEAN",
      statusInputs: { highest: 0, previousBands: [] },
      ...over,
    });

  it("must act's registered part: the men he has registered, their nearest time to arrival, and the nearest of them within the half second", () => {
    expect(within).toBe(0.5);
    const threats = [clock("a", "EDGE", 3.0), clock("b", "INTERIOR", 2.5), clock("c", "EDGE", 2.4)];
    const r = reads({ threats, sight: view({ a: "EARLY", b: "LATE" }) });
    expect(r.registered).toEqual([threats[0], threats[1]]);
    expect(r.minTtaRegistered).toBe(0.5);
    expect(r.setter).toBe(threats[1]);
    // The man he has not registered is the nearest of all, and is read by nothing here.
    expect(minTimeToArrival(threats, tick)).toBe(0.4);
    // He has registered nobody: no first minimum, nobody sets must act by the half second.
    const none = reads({ threats, sight: view({}) });
    expect(none.registered).toEqual([]);
    expect(none.minTtaRegistered).toBeUndefined();
    expect(none.setter).toBeUndefined();
    // A man come round behind, not registered again, is not his.
    expect(reads({ threats, sight: view({ a: "EARLY", b: "LATE" }, ["b"]) }).setter).toBeUndefined();
  });

  it("the LATE read penalty: one read fewer on must act's own tick when the threat that sets it is LATE, and none when an EARLY man sets it, on a later tick, or without a registered setter", () => {
    const late = clock("l", "EDGE", 2.5);
    const early = clock("e", "INTERIOR", 2.5);
    const far = clock("f", "EDGE", 3.5);
    expect(LOOKS_FILED.latePenalty.readCapacityDelta).toBe(-1);
    // Must act's own tick, a LATE setter: one read fewer.
    expect(reads({ threats: [late, far], sight: view({ l: "LATE", f: "EARLY" }) }).lateDelta).toBe(-1);
    // Must act stood when the last tick ended: not its own tick, so none (the rebuild's must act counts as standing).
    expect(reads({ threats: [late, far], sight: view({ l: "LATE", f: "EARLY" }), mustActStood: true }).lateDelta).toBe(0);
    // An EARLY setter: none.
    expect(reads({ threats: [early, far], sight: view({ e: "EARLY", f: "LATE" }) }).lateDelta).toBe(0);
    // Both within the half second, the nearest sets it: EARLY nearer, none; LATE nearer, one read fewer.
    expect(reads({ threats: [clock("l", "EDGE", 2.5), clock("e", "EDGE", 2.0)], sight: view({ l: "LATE", e: "EARLY" }) }).lateDelta).toBe(0);
    expect(reads({ threats: [clock("l", "EDGE", 2.0), clock("e", "EDGE", 2.5)], sight: view({ l: "LATE", e: "EARLY" }) }).lateDelta).toBe(-1);
    // Ties in the grid's order (the priority alignment, then the lower id): EDGE first.
    expect(reads({ threats: [clock("x", "INTERIOR", 2.5), clock("y", "EDGE", 2.5)], sight: view({ x: "EARLY", y: "LATE" }) }).setter?.rusher).toBe(id("y"));
    // Only a man he has not registered within the half second, or arrived: must act stands, if at all, by his arrival; no penalty.
    expect(reads({ threats: [clock("u", "EDGE", 2.0), far], sight: view({ f: "LATE" }) }).lateDelta).toBe(0);
    // The LATE man not yet within the half second: nobody sets it.
    expect(reads({ threats: [far], sight: view({ f: "LATE" }) }).lateDelta).toBe(0);
    // Only must act per rusher has a threat that sets it.
    for (const forcing of ["STEP_1", "COUNTER_LESS_SEEN"] as const satisfies readonly PocketForcing[]) {
      expect(reads({ threats: [late], sight: view({ l: "LATE" }), forcing }).lateDelta, forcing).toBe(0);
    }
  });

  it("the read penalty's status: the published one (PHYSICAL), or arm J8's over registered threats with the tick's own counter and band floor (REGISTERED_ONLY)", () => {
    const unseenArrived = clock("u", "EDGE", 2.0);
    const seenFar = clock("s", "INTERIOR", 4.0);
    const statusInputs = { highest: 0, previousBands: [] };
    const published: PocketStatusRung = pocketStatusFor(T, 0, [], minTimeToArrival([unseenArrived, seenFar], tick));
    expect(published).toBe("IMMEDIATE");
    const physical = reads({ threats: [unseenArrived, seenFar], sight: view({ s: "EARLY" }), published, statusInputs });
    expect(physical.readStatus).toBe("IMMEDIATE");
    const j8 = sightReadsOf({
      tunables: T,
      registration: looksAt(LOOKS_FILED.target, { readPenalty: "REGISTERED_ONLY" }),
      forcing: "PER_RUSHER",
      tick,
      threats: [unseenArrived, seenFar],
      sight: view({ s: "EARLY" }),
      mustActStood: false,
      published,
      statusInputs,
    });
    expect(j8.readStatus).toBe(pocketStatusFor(T, 0, [], 2.0));
    expect(j8.readStatus).not.toBe("IMMEDIATE");
    // The counter and the band floor are the tick's own, read again over registered threats only.
    const bands = sightReadsOf({
      tunables: T,
      registration: looksAt(LOOKS_FILED.target, { readPenalty: "REGISTERED_ONLY" }),
      forcing: "PER_RUSHER",
      tick,
      threats: [unseenArrived],
      sight: view({}),
      mustActStood: false,
      published,
      statusInputs: { highest: 7, previousBands: ["RUSHER_WINS_REP"] },
    });
    expect(bands.readStatus).toBe(pocketStatusFor(T, 7, ["RUSHER_WINS_REP"], undefined));
  });

  it("NEVER means no choice: NO_CHOICE keeps the throw on his arrival tick; arm J9's LITERAL takes no desperation throw on a tick a man he has not registered arrives", () => {
    const literal = looksAt(LOOKS_FILED.target, { never: "LITERAL" });
    const unseenArrived = clock("u", "EDGE", 2.0);
    const seenArrived = clock("s", "EDGE", 1.5);
    const unseenComing = clock("c", "EDGE", 2.5);
    const at = (registration: LooksRegistration, threats: readonly ArrivalClock[], sight: SightView): boolean =>
      sightReadsOf({ tunables: T, registration, forcing: "PER_RUSHER", tick, threats, sight, mustActStood: false, published: "IMMEDIATE", statusInputs: { highest: 0, previousBands: [] } })
        .noDesperationThrow;
    expect(at(LOOKS_FILED, [unseenArrived], view({}))).toBe(false);
    expect(at(literal, [unseenArrived], view({}))).toBe(true);
    expect(at(literal, [seenArrived], view({ s: "EARLY" }))).toBe(false);
    expect(at(literal, [unseenComing], view({}))).toBe(false);
    expect(at(literal, [seenArrived, unseenArrived], view({ s: "LATE" }))).toBe(true);
  });
});

// ---- 2. the rebuild after a shed ----------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.2: must act's first minimum over registered threats at the rebuild after a shed", () => {
  const T = J1_H0;
  const status = { highest: 0, previousBands: [] };
  const rebuilt = (live: readonly RushThreat[], sees?: (r: PlayerId) => boolean): RebuiltTick<RushThreat> =>
    rebuiltTick({ tunables: T, live, tick: 2.0, status, forcing: "PER_RUSHER", ...(sees === undefined ? {} : { sees }) });
  const threat = (rusher: string, etaTick: number): RushThreat => ({ ...clock(rusher, "EDGE", etaTick), origin: "WON_REP", approach: "ARC" }) as RushThreat;

  it("a man he has not registered within the half second forces nothing; his arrival does; a registered one forces as before; without his sight, as before", () => {
    const near = [threat("u", 2.5)];
    expect(rebuilt(near).forced).toBe(true);
    expect(rebuilt(near, () => true).forced).toBe(true);
    expect(rebuilt(near, () => false).forced).toBe(false);
    const arrived = [threat("u", 2.0)];
    expect(rebuilt(arrived, () => false).forced).toBe(true);
    // The list, its minimum and the status are every threat's, whatever he has registered.
    const r = rebuilt([threat("u", 2.5), threat("s", 3.5)], (x) => String(x) === "s");
    expect(r.minTta).toBe(0.5);
    expect(r.pocket).toBe(rebuilt([threat("u", 2.5), threat("s", 3.5)]).pocket);
    expect(r.forced).toBe(false);
  });
});

// ---- 3. the escape roll's two terms and the catcher's order -------------------------------------------------

describe("ADR-089 step 7, plan §2.2: the escape roll's two terms with no man in both, and the catcher's order", () => {
  const SIDE_CATCH = { perLiveThreat: 10, perUnregistered: 15 } as const;
  const man = (rusher: string, side: RunSide | undefined, alignment: "EDGE" | "INTERIOR", blocked: boolean): CatchMan => ({ rusher: id(rusher), side, alignment, blocked });
  /** a, b blocked on the LEFT (EDGE, INTERIOR); c blocked RIGHT; d, g live LEFT; f live RIGHT. */
  const CARD: readonly CatchMan[] = [
    man("a", "LEFT", "EDGE", true),
    man("b", "LEFT", "INTERIOR", true),
    man("c", "RIGHT", "EDGE", true),
    man("d", "LEFT", "EDGE", false),
    man("f", "RIGHT", "INTERIOR", false),
    man("g", "LEFT", "INTERIOR", false),
  ];
  const sides = new Map(CARD.map((m) => [String(m.rusher), m.side] as const));
  const LIVE = [clock("d", "EDGE", 3.0), clock("f", "INTERIOR", 2.5), clock("g", "INTERIOR", 2.5)];
  const facts = (band: "SOUND" | "RUSHED" | "PANICKED", sees?: (r: PlayerId) => boolean) => ({ card: CARD, threats: LIVE, sides, band, ...(sees === undefined ? {} : { sees }) });

  it("10 a registered live threat on his side, 15 a man he has not registered there, live or blocked: every man on the side in exactly one term", () => {
    const T = J1_H0;
    for (const band of ["SOUND", "RUSHED", "PANICKED"] as const) {
      for (const unseen of [[], ["d"], ["g"], ["d", "g"], ["f"]] as const) {
        const sees = (r: PlayerId): boolean => !(unseen as readonly string[]).includes(String(r));
        const terms = sideCatchOf(SIDE_CATCH, "LEFT", facts(band, sees));
        const liveLeft = LIVE.filter((t) => sides.get(String(t.rusher)) === "LEFT");
        const seenLive = liveLeft.filter((t) => sees(t.rusher)).map((t) => String(t.rusher));
        const unseenLive = (terms.unregisteredLive ?? []).map(String);
        const unseenBlocked = terms.unregistered.map(String);
        expect(unseenLive, `${band} ${unseen.join()}`).toEqual(liveLeft.filter((t) => !sees(t.rusher)).map((t) => String(t.rusher)));
        expect(terms.term, `${band} ${unseen.join()}`).toBe(10 * seenLive.length + 15 * (unseenLive.length + unseenBlocked.length));
        // No man in both terms, and every live man on the side in one of them.
        const counted = [...seenLive, ...unseenLive, ...unseenBlocked];
        expect(new Set(counted).size).toBe(counted.length);
        expect([...seenLive, ...unseenLive].sort()).toEqual(liveLeft.map((t) => String(t.rusher)).sort());
        // The blocked men and their unregistered by band are step 6's, whatever his sight.
        const step6 = sideCatchOf(SIDE_CATCH, "LEFT", facts(band));
        expect(terms.blocked).toEqual(step6.blocked);
        expect(terms.unregistered).toEqual(step6.unregistered);
      }
    }
    // Without his sight, step 6's terms exactly: every live threat registered, no list of the live unregistered.
    const s6 = sideCatchOf(SIDE_CATCH, "LEFT", facts("RUSHED"));
    expect(s6).toEqual({ term: 10 * 2 + 15 * 1, blocked: [id("a"), id("b")], unregistered: [id("a")] });
    expect("unregisteredLive" in s6).toBe(false);
    // With his sight and every man registered, the same term and lists, with an empty list of the live unregistered.
    expect(sideCatchOf(SIDE_CATCH, "LEFT", facts("RUSHED", () => true))).toEqual({ ...s6, unregisteredLive: [] });
    expect(T.arrival.simultaneousArrivalPriority).toBe("EDGE");
  });

  it("the catcher: an unregistered live man on his side by nearest arrival, then an unregistered blocked man there in card order, then the nearest registered threat there, then today's rule", () => {
    const T = J1_H0;
    const terms = (unregisteredLive: readonly string[] | undefined, unregistered: readonly string[]): SideCatchTerms => ({
      term: 0,
      blocked: unregistered.map(id),
      unregistered: unregistered.map(id),
      ...(unregisteredLive === undefined ? {} : { unregisteredLive: unregisteredLive.map(id) }),
    });
    const d = LIVE[0]!;
    const f = LIVE[1]!;
    const g = LIVE[2]!;
    // An unregistered live man first, the nearest of them (g at 2.5 before d at 3.0), before a blocked one.
    expect(sideCatcherOf(T, "LEFT", terms(["d", "g"], ["a"]), LIVE, sides)).toEqual({ kind: "LIVE", threat: g });
    // An unregistered live man the roll's pool does not hold (his battle RESET him): the next in order.
    expect(sideCatcherOf(T, "LEFT", terms(["d"], ["a"]), [f, g], sides)).toEqual({ kind: "UNREGISTERED", rusher: id("a") });
    // No unregistered live man there: the first unregistered blocked man, in card order.
    expect(sideCatcherOf(T, "LEFT", terms([], ["b", "a"]), LIVE, sides)).toEqual({ kind: "UNREGISTERED", rusher: id("b") });
    // Nobody unregistered there: the nearest registered threat on his side (g), not the nearer on the other side.
    expect(sideCatcherOf(T, "LEFT", terms([], []), LIVE, sides)).toEqual({ kind: "LIVE", threat: g });
    // Nobody on his side at all: today's rule, the nearest the roll named on either side.
    expect(sideCatcherOf(T, "RIGHT", terms([], []), [d, g], sides)).toEqual({ kind: "LIVE", threat: g });
    expect(sideCatcherOf(T, "RIGHT", terms([], []), [], sides)).toEqual({ kind: "NONE" });
    // Without his sight (no list of the live unregistered), step 6's order: the blocked man first.
    expect(sideCatcherOf(T, "LEFT", terms(undefined, ["a"]), LIVE, sides)).toEqual({ kind: "UNREGISTERED", rusher: id("a") });
    expect(sideCatcherOf(T, "LEFT", terms(undefined, []), LIVE, sides)).toEqual({ kind: "LIVE", threat: g });
  });
});

// ---- 4. seen -------------------------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.2: seen, the live catcher by his registration and the blocked catcher by step 6's leaf", () => {
  const live = (seen: boolean | undefined, approach: "PUSH" | "THROUGH" | "ARC" = "THROUGH") => ({
    kind: "LIVE" as const,
    threat: { ...clock("d", "INTERIOR", 2.0), origin: "WON_REP", approach } as RushThreat,
    liveAtStepUp: false,
    onFreeRunClockAtSnap: false,
    ...(seen === undefined ? {} : { seen }),
  });

  it("a live catcher he had registered is seen, one he had not is unseen and tilts BEHIND_NEVER; left out (before step 7), seen", () => {
    for (const caughtSeen of ["SEEN", "UNSEEN_IF_UNREGISTERED"] as const) {
      expect(caughtFactsOf(caughtSeen, live(true)).seen).toBe(true);
      expect(caughtFactsOf(caughtSeen, live(undefined)).seen).toBe(true);
      const never = caughtFactsOf(caughtSeen, live(false));
      expect(never.seen).toBe(false);
      expect(never.from).toBe("FRONT");
      expect(tiltClassOf(never)).toBe("BEHIND_NEVER");
      // Seen, a PUSH man tilts as a seen PUSH; unseen, the strongest class.
      expect(tiltClassOf(caughtFactsOf(caughtSeen, live(true, "PUSH")))).toBe("PUSH_BLOCKED");
      expect(tiltClassOf(caughtFactsOf(caughtSeen, live(false, "PUSH")))).toBe("BEHIND_NEVER");
    }
  });

  it("a blocked catcher gets no look: his seen is the band of the pick that moved him, each band, through caughtFactsOf under UNSEEN_IF_UNREGISTERED, and seen under SEEN", () => {
    const card: readonly CatchMan[] = [
      { rusher: id("e1"), side: "LEFT", alignment: "EDGE", blocked: true },
      { rusher: id("i1"), side: "LEFT", alignment: "INTERIOR", blocked: true },
    ];
    const sides = new Map(card.map((m) => [String(m.rusher), m.side] as const));
    const want: Readonly<Record<"SOUND" | "RUSHED" | "PANICKED", Readonly<Record<string, boolean>>>> = {
      SOUND: { e1: true, i1: true },
      RUSHED: { e1: false, i1: true },
      PANICKED: { e1: false, i1: false },
    };
    for (const band of ["SOUND", "RUSHED", "PANICKED"] as const) {
      // His sight of the live men changes nothing for a man in his block.
      for (const sees of [undefined, () => true, () => false] as const) {
        const terms = sideCatchOf({ perLiveThreat: 10, perUnregistered: 15 }, "LEFT", { card, threats: [], sides, band, ...(sees === undefined ? {} : { sees }) });
        for (const m of card) {
          const blocked = { kind: "BLOCKED" as const, rusher: m.rusher, alignment: m.alignment, unregistered: terms.unregistered.includes(m.rusher) };
          const facts = caughtFactsOf("UNSEEN_IF_UNREGISTERED", blocked);
          expect(facts.seen, `${band} ${String(m.rusher)}`).toBe(want[band][String(m.rusher)]);
          expect(tiltClassOf(facts) === "BEHIND_NEVER", `${band} ${String(m.rusher)}`).toBe(!want[band][String(m.rusher)]);
          expect(caughtFactsOf("SEEN", blocked).seen).toBe(true);
        }
      }
    }
  });
});

// ---- 5. the picks ---------------------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.2: the picks read the registered threats (critique 2 item 10)", () => {
  it("a FRONT man he has not registered leaves the climb lane open and presses nothing; registered, he shuts it and the urgency is his", () => {
    const T = J1_H0;
    const qb = makePlayer("qb-reader", "Test Passer", "QB", { awareness: 80, decisionMaking: 80, poise: 80, pocketPatience: 80, mobility: 60, improvisation: 60 });
    const front = { ...clock("u", "INTERIOR", 2.5), approach: "THROUGH" } as ClimbLaneThreat;
    const edge = { ...clock("e", "EDGE", 4.0), approach: "ARC" } as ClimbLaneThreat;
    const physical = [front, edge];
    const registered = [edge];
    const rule = "FRONT";
    expect(climbLaneOpen(T, physical, 0, rule)).toBe(false);
    expect(climbLaneOpen(T, registered, 0, rule)).toBe(true);
    const rank = (threats: readonly ClimbLaneThreat[]) => rankResponses({ tunables: T, qb, tick: 2.0, threats, climbLane: rule, stepUpsUsed: 0, throwawayAvailable: true });
    expect(rank(physical).ranked.some((r) => r.response === "STEP_UP")).toBe(false);
    expect(rank(registered).ranked.some((r) => r.response === "STEP_UP")).toBe(true);
    expect(rank(registered).urgency).toBeLessThan(rank(physical).urgency);
    expect(rank([]).urgency).toBe(0);
  });
});

// ---- 6. in play, the wiring ----------------------------------------------------------------------------------

type Entry = (typeof H.log)[number];
const callsOf = (fn: string): Entry[] => H.log.filter((e) => e.fn === fn);

/**
 * One play's readers, checked call by call against the rule (the play's own calls, in order). Returns
 * what the play reached. Under a tree without the book none of it may run.
 */
function checkReaders(tunables: Tunables, where: string, reached: Record<string, number>): void {
  const bump = (k: string): void => {
    reached[k] = (reached[k] ?? 0) + 1;
  };
  const perRusher = tunables.pocket.forcing !== undefined && (tunables.pocket.forcing as { rule?: string }).rule === "PER_RUSHER";
  const registration = tunables.pocket.sight?.registration;
  // Under ONE_ROLL the readers read the book too (passPlay's `readBook`), with revision 2's readings, which
  // this check does not restate: a ONE_ROLL tree (J10's, and the one roll alone) would be read as a tree with no
  // book, so it is refused here (the one roll's own readers are held in pocketOneRoll.test.ts).
  if (registration?.kind === "ONE_ROLL") throw new Error(where + ": checkReaders has no ONE_ROLL case");
  if (registration?.kind !== "LOOKS") {
    // No book: no reader of his sight runs, and every reader reads what it read before step 7.
    expect(callsOf("sightReadsOf"), where).toEqual([]);
    for (const e of callsOf("rebuiltTick")) expect((e.args[0] as { sees?: unknown }).sees, where).toBeUndefined();
    for (const e of callsOf("sideCatchOf")) expect((e.args[2] as { sees?: unknown }).sees, where).toBeUndefined();
    for (const e of callsOf("caughtFactsOf")) expect((e.args[1] as { seen?: unknown }).seen, where).toBeUndefined();
    for (const e of callsOf("mustActThreat")) expect(e.args[1], where).toBe(e.args[2]);
    return;
  }
  let tick: number | undefined;
  /** Must act at the end of each tick in the pocket: the last must act read on it (the rebuild's after a shed). */
  const forcedAt = new Map<number, boolean>();
  let reads: SightReads<RushThreat> | undefined;
  let readsArgs: SightReadsArgs<RushThreat> | undefined;
  let stage: "none" | "reads" | "capacity" | "mustAct" = "none";
  let tickForced: boolean | undefined;
  /** The play's last escape roll's terms, which its catcher is handed (R11's readers-2). */
  let lastSideCatch: SideCatchTerms | undefined;
  for (const e of [...H.log]) {
    switch (e.fn) {
      case "sightReadsOf": {
        readsArgs = e.args[0] as SightReadsArgs<RushThreat>;
        reads = e.result as SightReads<RushThreat>;
        tick = readsArgs.tick;
        // Must act stood when the last tick ended: the last must act on the tick before, or not at all.
        const before = forcedAt.get(Number((tick - tunables.clock.tickStepSeconds).toFixed(1))) ?? false;
        if (perRusher) expect(readsArgs.mustActStood, `${where} t${tick}`).toBe(before);
        // What it read is the rule's, on the sight as it stood (snapshotted at the call).
        const snap = e.snap as boolean[];
        expect(reads.registered, `${where} t${tick}`).toEqual(readsArgs.threats.filter((_, k) => snap[k]));
        if (snap.some((s) => !s)) bump("ticks with a man he has not registered on the list");
        if (reads.lateDelta !== 0) {
          bump("LATE penalties");
          expect(reads.lateDelta).toBe(registration.latePenalty.readCapacityDelta);
          expect(perRusher && !readsArgs.mustActStood && reads.setter !== undefined && readsArgs.sight.gradeOf(reads.setter.rusher) === "LATE", `${where} t${tick}`).toBe(true);
        } else if (perRusher && !readsArgs.mustActStood && reads.setter !== undefined) {
          expect(readsArgs.sight.gradeOf(reads.setter.rusher), `${where} t${tick}`).toBe("EARLY");
          bump("must act set by an EARLY man, no penalty");
        }
        if (reads.readStatus !== readsArgs.published) bump("read status apart from the published one");
        if (reads.noDesperationThrow) bump("ticks with no desperation throw");
        stage = "reads";
        tickForced = undefined;
        break;
      }
      case "readCapacityPerTick": {
        if (stage !== "reads" || reads === undefined) break;
        // The reads are spent on the read status's delta plus the LATE penalty, known before them.
        expect(e.args[3], `${where} t${String(tick)}`).toBe(readCapacityDeltaFor(tunables, reads.readStatus) + reads.lateDelta);
        if (reads.lateDelta !== 0) {
          // One read fewer on this tick's reads, down to the floor (the pocket's own mechanism).
          const a = e.args as Parameters<typeof readCapacityPerTick>;
          const without = readCapacityPerTick(a[0], a[1], a[2], a[3] - reads.lateDelta);
          const floor = Math.min(a[0].qb.readSystem[a[2]].readsPerTick, a[0].qb.minReadsPerTick);
          expect(e.result, `${where} t${String(tick)}`).toBe(Math.max(floor, without + reads.lateDelta));
          if ((e.result as number) < without) bump("LATE penalties that cost a read");
        }
        stage = "capacity";
        break;
      }
      case "mustActThreat": {
        if (tick === undefined || reads === undefined || readsArgs === undefined) break;
        if (stage === "capacity") {
          // The tick's own must act: the first minimum is the registered one, the second every threat's.
          expect(e.args[1], `${where} t${tick}`).toBe(reads.minTtaRegistered);
          expect(e.args[2], `${where} t${tick}`).toBe(minTimeToArrival(readsArgs.threats, tick));
          tickForced = e.result as boolean;
          if (reads.lateDelta !== 0) expect(tickForced, `${where} t${tick}: a LATE penalty with must act standing`).toBe(true);
          if (tickForced && !readsArgs.mustActStood && reads.setter === undefined) bump("must act set by an arrival he had not registered");
          stage = "mustAct";
        }
        forcedAt.set(tick, e.result as boolean);
        break;
      }
      case "rebuiltTick": {
        const args = e.args[0] as { sees?: (r: PlayerId) => boolean };
        expect(typeof args.sees, `${where} t${String(tick)}`).toBe("function");
        const r = e.result as RebuiltTick<RushThreat>;
        const snap = e.snap as boolean[];
        if (perRusher && tick !== undefined) {
          const registered = r.threats.filter((_, k) => snap[k]);
          const minR = minTimeToArrival(registered, tick);
          const minAll = r.minTta;
          const want = (minR !== undefined && minR <= tunables.arrival.collapsingWithinSeconds) || (minAll !== undefined && minAll <= 0);
          expect(r.forced, `${where} t${tick}`).toBe(want);
          // A shed follows a contact and a contact an arrival, which sets the tick's own must act
          // through the second minimum, so in play the rebuild does not set it first; when it leaves
          // must act standing, the next tick's must act is not his first (no LATE penalty there).
          if (r.forced && tickForced === false) bump("must act first set by the rebuild");
          if (r.forced) bump("rebuilds that leave must act standing");
          forcedAt.set(tick, r.forced);
        }
        bump("rebuilds");
        break;
      }
      case "pick": {
        // The pick reads the threats he has registered of the list as it now stands, in its order.
        const args = e.args[0] as { threats: readonly unknown[] };
        const want = e.snap as readonly unknown[];
        expect(args.threats.length, `${where} t${String(tick)}`).toBe(want.length);
        args.threats.forEach((t, k) => expect(t === want[k], `${where} t${String(tick)}`).toBe(true));
        if (want.length < H.list.length) bump("picks with a man he has not registered on the list");
        bump("picks");
        break;
      }
      case "sideCatchOf": {
        const f = e.args[2] as { sees?: unknown; threats: readonly ArrivalClock[] };
        expect(typeof f.sees, where).toBe("function");
        const terms = e.result as SideCatchTerms;
        // His sight is the book's: what the escape roll was handed agrees with it on every threat (R1's readers-1),
        // and on every man on the card (R11's readers-1), so a function that parts from the book only for a man
        // he graded and has not registered now (one who came round behind) fails here, on the list or off it.
        const { book, handed, cardBook, cardHanded, gradedUnseen } = e.snap as {
          book?: boolean[];
          handed?: boolean[];
          cardBook?: boolean[];
          cardHanded?: boolean[];
          gradedUnseen?: string[];
        };
        if (book === undefined || cardBook === undefined || gradedUnseen === undefined) throw new Error(`${where}: an escape roll under the looks before any reads`);
        expect(handed, where).toEqual(book);
        expect(cardHanded, where).toEqual(cardBook);
        if (gradedUnseen.length > 0) bump("escape rolls with a man on the card he graded and has not registered now");
        if (f.threats.some((t) => gradedUnseen.includes(String(t.rusher)))) bump("escape rolls listing a man he graded and has not registered now");
        lastSideCatch = terms;
        const snap = book;
        const side = e.args[1] as RunSide;
        const sides = (e.args[2] as { sides: ReadonlyMap<string, RunSide | undefined> }).sides;
        const onSide = f.threats.map((t) => sides.get(String(t.rusher)) === side);
        const seenLive = f.threats.filter((_, k) => onSide[k] && snap[k]).length;
        const unseenLive = f.threats.filter((_, k) => onSide[k] && !snap[k]).map((t) => t.rusher);
        expect(terms.unregisteredLive, where).toEqual(unseenLive);
        const sc = e.args[0] as { perLiveThreat: number; perUnregistered: number };
        expect(terms.term, where).toBe(sc.perLiveThreat * seenLive + sc.perUnregistered * (unseenLive.length + terms.unregistered.length));
        if (unseenLive.length > 0) bump("escape rolls with a live man he has not registered on his side");
        bump("escape rolls");
        break;
      }
      case "sideCatcherOf": {
        // The catcher's order, from the book: a live man on his side he has not registered (nearest arrival
        // first), then a blocked man there he has not registered (card order), then the nearest threat there,
        // then today's rule (the nearest live threat).
        const [tun, side, terms, live, sides] = e.args as [Tunables, RunSide, SideCatchTerms, readonly ArrivalClock[], ReadonlyMap<string, RunSide | undefined>];
        const book = e.snap as boolean[] | undefined;
        if (book === undefined) throw new Error(`${where}: a catcher under the looks before any reads`);
        // The catcher is handed the escape roll's own terms, his sight among them (R11's readers-2).
        expect(e.args[2], where).toBe(lastSideCatch);
        bump("catchers handed the escape roll's own terms");
        const priority = tun.arrival.simultaneousArrivalPriority;
        const onSide = live.filter((t) => sides.get(String(t.rusher)) === side);
        const unseen = nearestThreat(live.filter((t, k) => sides.get(String(t.rusher)) === side && !book[k]), priority);
        const blocked = terms.unregistered[0];
        const nearest = nearestThreat(onSide, priority) ?? nearestThreat(live, priority);
        const want =
          unseen !== undefined
            ? { kind: "LIVE", threat: unseen }
            : blocked !== undefined
              ? { kind: "UNREGISTERED", rusher: blocked }
              : nearest !== undefined
                ? { kind: "LIVE", threat: nearest }
                : { kind: "NONE" };
        expect(e.result, where).toEqual(want);
        bump(unseen !== undefined ? "catchers: a live man he has not registered on his side" : `catchers: ${want.kind}`);
        bump("catchers");
        break;
      }
      case "caughtFactsOf": {
        const c = e.args[1] as { kind: string; seen?: boolean };
        if (c.kind === "LIVE") {
          expect(c.seen, where).toBe(e.snap);
          expect((e.result as { seen: boolean }).seen, where).toBe(e.snap);
          bump(c.seen === true ? "live catchers seen" : "live catchers unseen");
        }
        break;
      }
      default:
        break;
    }
  }
}

describe("ADR-089 step 7, plan §2.2: in play, each reader reads what the rule gives it, and none runs under pocket-1.s6 (P-18c)", () => {
  it("under the switch: must act, the LATE penalty, the read status, the rebuild, the picks, the escape roll's terms, the catcher's order and the live catcher, call by call, an escape toward a live man he has not registered, an escape roll that lists a man he graded and has not registered now (J0's block) and a live catcher unseen among them", () => {
    const reached: Record<string, number> = {};
    // A LATE man sets must act within half a second, so the published status is COLLAPSING or worse
    // there and a passer at the half-field rate is already at `qb.minReadsPerTick`: the penalty costs
    // a read only above it, as with a concept read at decisionMaking 95 (two a tick, plus one).
    const sharpConcept = (b: { state: MatchGameState; calls: PlayCalls }) => ({
      state: withTwoReads(b.state),
      calls: { ...b.calls, offense: { ...b.calls.offense, readSystem: "CONCEPT" as const } },
    });
    const arms: readonly (readonly [string, Tunables, number, typeof sharpConcept?])[] = [
      ["J1 on H0's tree", J1_H0, 12],
      ["J1 on H0's tree, no look registers", h0With(looksAt(NEVER_REGISTERS)), 8],
      ["J1 on H0's tree, every look registers", h0With(looksAt(ALWAYS)), 6],
      ["J1 on H0's tree, a hard target", h0With(looksAt(70)), 60],
      ["J8 on H0's tree", J8_H0, 4],
      ["J8 on H0's tree, no look registers", h0With(looksAt(NEVER_REGISTERS, { readPenalty: "REGISTERED_ONLY" })), 6],
      ["J9 on H0's tree", J9_H0, 4],
      ["J9 on H0's tree, no look registers", h0With(looksAt(NEVER_REGISTERS, { never: "LITERAL" })), 6],
      ["J1 on shape S", s7wAt(LOOKS_FILED.target), 4],
      ["J1 on H0's tree, a hard target, a concept read at decisionMaking 95", h0With(looksAt(70)), 16, sharpConcept],
      // R11's readers-1: under the alarm a STEP_UP pick sends a live ARC man round behind, his :return look can
      // miss at a hard target, and the next alarm's pick on the same tick can be an ESCAPE, so an escape roll
      // meets a man he graded and has not registered now (no J1 arm above meets one).
      ["J0 on shape S, a hard target", j0At(70), 20],
    ];
    for (const [name, tunables, seeds, passer] of arms) {
      for (const [fixture, build] of H0_FIXTURES) {
        for (let i = 0; i < seeds; i++) {
          const { state, calls } = passer === undefined ? build() : passer(build());
          H.log.length = 0;
          H.book = undefined;
          H.list = [];
          playS7(state, withDeclaredAlignments(state, calls, tunables), `readers-${fixture}-${i}`, tunables);
          checkReaders(tunables, `${name}, ${fixture}, ${i}`, reached);
        }
      }
    }
    // MEASURED on these seeds: see the stage notes (part-2.2.md, part-2.3.md; part-half-checks-again.md since R1's
    // readers-1). The hard target on 60 seeds reaches what 10 did not: an escape toward a live man he has not
    // registered ("front +2, pictured", seeds 42 and 47; `breakSide` reads only the men he has registered since 2.3,
    // so a man he has not can stand on the side he breaks to) and a live catcher he had not seen (seed 47). One
    // thing is not reached in play here and is held by the unit tests above: a must act first set by the rebuild
    // (a shed follows an arrival, which has set it).
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e8-readers-2.log): J0's block at a hard target
    // meets 8 escape rolls that list a man he graded and has not registered now, each on the card too; the J1 arms
    // meet none (none in 16,860 plays of theirs, step7/fix410/build/logs/eng-b/mutant/e8-scan-graded-1.log). All 73
    // catchers are handed the escape roll's own terms (R11's readers-2). INFERRED (that log has no count for it): on
    // these seeds step 6's order (no list of the live unregistered) names the same man for all 73, so the order step 7
    // added decides no catcher here; the unit test above holds it.
    for (const k of [
      "ticks with a man he has not registered on the list",
      "LATE penalties",
      "must act set by an EARLY man, no penalty",
      "must act set by an arrival he had not registered",
      "read status apart from the published one",
      "ticks with no desperation throw",
      "rebuilds",
      "rebuilds that leave must act standing",
      "LATE penalties that cost a read",
      "picks",
      "picks with a man he has not registered on the list",
      "escape rolls",
      "escape rolls with a live man he has not registered on his side",
      "escape rolls with a man on the card he graded and has not registered now",
      "escape rolls listing a man he graded and has not registered now",
      "catchers",
      "catchers handed the escape roll's own terms",
      "catchers: a live man he has not registered on his side",
      "live catchers seen",
      "live catchers unseen",
    ]) {
      expect(reached[k] ?? 0, `${k}: ${JSON.stringify(reached)}`).toBeGreaterThan(0);
    }
  });

  it("checkReaders has no ONE_ROLL case: J10's trees, whose readers read the book with revision 2's readings, are refused, not read as trees with no book", () => {
    for (const [name, tunables] of [
      ["J10", J10_TUNABLES],
      ["J10 on H0's tree", J10_H0_TUNABLES],
    ] as const) {
      expect(tunables.pocket.sight?.registration?.kind, name).toBe("ONE_ROLL");
      expect(() => checkReaders(tunables, name, {}), name).toThrow(`${name}: checkReaders has no ONE_ROLL case`);
    }
  });

  it("under pocket-1.s6, and the all-off block: no reader of his sight runs, the two minima are one, and nothing is handed his sight", () => {
    const reached: Record<string, number> = {};
    for (const [name, tunables, fixtures] of [
      ["pocket-1.s6", S6_TUNABLES, H0_FIXTURES],
      ["the all-off block", ALL_OFF_S7_TUNABLES, PASS_FIXTURES],
    ] as const) {
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < 6; i++) {
          const { state, calls } = build();
          H.log.length = 0;
          playS7(state, calls, `readers-off-${fixture}-${i}`, tunables);
          checkReaders(tunables, `${name}, ${fixture}, ${i}`, reached);
          if (callsOf("mustActThreat").length > 0) reached["must act read"] = (reached["must act read"] ?? 0) + 1;
          if (callsOf("sideCatchOf").length > 0) reached["escape rolls"] = (reached["escape rolls"] ?? 0) + 1;
        }
      }
    }
    expect(reached["must act read"] ?? 0).toBeGreaterThan(0);
    expect(reached["escape rolls"] ?? 0).toBeGreaterThan(0);
  });
});

// ---- 7. in play, what the stream shows -------------------------------------------------------------------------

type Hit = Extract<MatchEventEnvelope["event"], { type: "QB_HIT" }>["payload"];
const hitsOf = (play: Step7Play): { readonly hit: Hit; readonly seq: number }[] =>
  play.events.flatMap((e) => (e.event.type === "QB_HIT" ? [{ hit: e.event.payload, seq: e.seq }] : []));
const contestOf = (play: Step7Play, rollRef: string | undefined) =>
  play.events.find((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "arrival_contest" && e.event.payload.roll?.rngLabel === rollRef);

describe("ADR-089 step 7, plan §2.2: in play, what the stream shows", () => {
  it("a NEVER contact: where no look registers, a live man's QB_HIT is unseen (a bull rusher's window aside) and his rated contest tilts BEHIND_NEVER, the quarterback's agility dropped", () => {
    const tunables = h0With(looksAt(NEVER_REGISTERS));
    expect(tunables.pocket.contact?.tilts.behindNever.on).toBe(true);
    let unseen = 0;
    let tilted = 0;
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < 24; i++) {
        const { state, calls } = build();
        const spy = vi.spyOn(SightBook.prototype, "registerPush");
        const play = playS7(state, withDeclaredAlignments(state, calls, tunables), `never-${fixture}-${i}`, tunables);
        const pushed = new Set(spy.mock.calls.map(([r]) => String(r)));
        spy.mockRestore();
        for (const { hit } of hitsOf(play)) {
          if (hit.approach === "BLOCKED") continue;
          expect(hit.seen, `${fixture} ${i} ${String(hit.rusher)}`).toBe(pushed.has(String(hit.rusher)));
          if (hit.seen) continue;
          unseen += 1;
          const c = contestOf(play, hit.rollRef);
          if (c?.event.type !== "CHECK" || c.event.payload.opposedRoll === undefined) continue;
          expect(c.event.payload.roll?.modifiers.some((m) => m.source === "Approach tilt (BEHIND or never seen)"), `${fixture} ${i}`).toBe(true);
          expect(c.event.payload.testsAttrs.includes(ATTR.agility), `${fixture} ${i}`).toBe(false);
          tilted += 1;
        }
      }
    }
    // MEASURED on these seeds: see the stage note.
    expect(unseen).toBeGreaterThan(20);
    expect(tilted).toBeGreaterThan(5);
  });

  it("every live man's hit agrees with its contest: unseen exactly when the rated contest tilts BEHIND_NEVER and he did not come from behind", () => {
    let checked = 0;
    for (const tunables of [J1_H0, h0With(looksAt(70))]) {
      for (const [fixture, build] of H0_FIXTURES) {
        for (let i = 0; i < 20; i++) {
          const { state, calls } = build();
          const play = playS7(state, withDeclaredAlignments(state, calls, tunables), `agree-${fixture}-${i}`, tunables);
          for (const { hit } of hitsOf(play)) {
            if (hit.approach === "BLOCKED" || hit.from === "BEHIND") continue;
            const c = contestOf(play, hit.rollRef);
            if (c?.event.type !== "CHECK" || c.event.payload.opposedRoll === undefined) continue;
            const tilt = c.event.payload.roll?.modifiers.some((m) => m.source === "Approach tilt (BEHIND or never seen)") === true;
            expect(tilt, `${fixture} ${i} ${String(hit.rusher)}`).toBe(!hit.seen);
            checked += 1;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(20);
  });

  it("a bull rusher's QB_HIT is seen: registered at his push window's first report with no look, even where no look registers", () => {
    const tunables = withFastBeat(s7wAt(NEVER_REGISTERS));
    let seen = 0;
    for (let i = 0; i < 200; i++) {
      const { state, calls } = buildBullRushScenario();
      const spy = vi.spyOn(SightBook.prototype, "registerPush");
      const play = playS7(state, withDeclaredAlignments(state, calls, tunables), `bull-${i}`, tunables);
      const pushed = new Set(spy.mock.calls.map(([r]) => String(r)));
      spy.mockRestore();
      for (const { hit } of hitsOf(play)) {
        if (hit.approach === "BLOCKED") continue;
        expect(hit.seen, `bull-${i} ${String(hit.rusher)}`).toBe(pushed.has(String(hit.rusher)));
        if (hit.approach === "PUSH" && hit.seen) seen += 1;
      }
    }
    // MEASURED on these seeds: see the stage note.
    expect(seen).toBeGreaterThan(10);
  });

  it("a tree with no registration that rolls (LOOKS or ONE_ROLL) keeps every live man's hit seen: the all-off block, pocket-1.s6, shape S without the sight block, and each part played alone on H0's tree (J2's alarm with FIRST_LOOK, J3 to J7), whose blocked catchers are seen too (step 6's SEEN), and on each part's plays no reader reads his sight", () => {
    let hits = 0;
    for (const [tunables, fixtures] of [
      [ALL_OFF_S7_TUNABLES, PASS_FIXTURES],
      [S6_TUNABLES, H0_FIXTURES],
      [withOuts(S7W_TUNABLES, OUTS_UNSEEN), PASS_FIXTURES],
    ] as const) {
      for (const [fixture, build] of fixtures) {
        for (let i = 0; i < 12; i++) {
          const { state, calls } = build();
          const play = playS7(state, calls, `alone-${fixture}-${i}`, tunables);
          for (const { hit } of hitsOf(play)) {
            if (hit.approach === "BLOCKED") continue;
            expect(hit.seen, `${fixture} ${i}`).toBe(true);
            hits += 1;
          }
        }
      }
    }
    // R1's readers-5 (plan §2.2, "a part played alone keeps seen true"): each part-alone arm on H0's tree takes the
    // part-alone path (a sight block that is not empty, with no registration that rolls), so no reader reads his
    // sight, and its outs block is step 6's SEEN (35G's pair rule refuses UNSEEN_IF_UNREGISTERED there). R11's
    // readers-3: each play is run through checkReaders' no-book branch too (no `sightReadsOf`, and the rebuild, the
    // escape roll and a caught live catcher handed no sight), which a reader of the book on these trees fails.
    let alone = 0;
    let aloneBlocked = 0;
    const reachedAlone: Record<string, number> = {};
    let aloneEscapes = 0;
    const perTree: Record<string, { live: number; blocked: number }> = {};
    for (const [name, tunables] of [
      ["J2", J2_TUNABLES],
      ["J3", J3_TUNABLES],
      ["J4", J4_TUNABLES],
      ["J5", J5_TUNABLES],
      ["J6", J6_TUNABLES],
      ["J7", J7_TUNABLES],
    ] as const) {
      expect(Object.keys(tunables.pocket.sight ?? {}).length, name).toBeGreaterThan(0);
      expect(["LOOKS", "ONE_ROLL"], name).not.toContain(tunables.pocket.sight?.registration?.kind);
      expect(tunables.pocket.outs?.caughtSeen, name).toBe("SEEN");
      const tree = (perTree[name] = { live: 0, blocked: 0 });
      for (const [fixture, build] of H0_FIXTURES) {
        for (let i = 0; i < 12; i++) {
          const { state, calls } = build();
          H.log.length = 0;
          H.book = undefined;
          H.list = [];
          const play = playS7(state, withDeclaredAlignments(state, calls, tunables), `alone-${fixture}-${i}`, tunables);
          // No reader reads his sight: checkReaders' no-book branch, call by call (R11's readers-3).
          checkReaders(tunables, `${name}, ${fixture}, ${i}`, reachedAlone);
          if (callsOf("sideCatchOf").length > 0) aloneEscapes += 1;
          for (const { hit } of hitsOf(play)) {
            expect(hit.seen, `${name}: ${fixture} ${i}`).toBe(true);
            if (hit.approach === "BLOCKED") {
              aloneBlocked += 1;
              tree.blocked += 1;
            } else {
              alone += 1;
              tree.live += 1;
            }
          }
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e8-readers-2.log): 157 live men's hits and 1
    // blocked catcher's on the part-alone trees, each seen (60 live men's hits on the three trees above); by tree,
    // J2 19, J3 36, J4 25, J5 26, J6 25 and J7 26; the blocked catcher's is J3's, "front +2, pictured" seed 3 (de1).
    // 281 part-alone plays make an escape roll (a `sideCatchOf` call), each through the no-book branch.
    expect(hits).toBeGreaterThan(50);
    expect(alone).toBeGreaterThan(80);
    expect(aloneBlocked).toBeGreaterThan(0);
    expect(aloneEscapes).toBeGreaterThan(0);
    // Each tree's live men's hits (R11's readers-4), floored at about half its count above.
    const ALONE_FLOORS = { J2: 9, J3: 18, J4: 12, J5: 13, J6: 12, J7: 13 } as const;
    for (const [name, floor] of Object.entries(ALONE_FLOORS)) expect(perTree[name]?.live ?? 0, `${name}: ${JSON.stringify(perTree)}`).toBeGreaterThan(floor);
  });

  it("J8 and J9 move the stream only from a tick on which their reading differs: the same play under PHYSICAL and NO_CHOICE up to that tick, and on J9's tick the play that keeps the choice throws", () => {
    /** The tick of the event at `k`, or of the last event before it that carries one. */
    const tickAt = (events: readonly MatchEventEnvelope[], k: number): number => {
      for (let j = Math.min(k, events.length - 1); j >= 0; j--) {
        const t = (events[j]?.event as { tick?: number } | undefined)?.tick;
        if (t !== undefined) return t;
      }
      return 0;
    };
    const thrownAt = (p: Step7Play, t: number): boolean =>
      p.events.some(
        (e) =>
          e.event.type === "QB_DECISION" &&
          (e.event.payload.choice === "THROW" || e.event.payload.choice === "CHECKDOWN") &&
          Math.abs(((e.event as { tick?: number }).tick ?? -1) - t) < EPS,
      );
    // No look registers, so his registered list is the bull rushers' alone: at the filed target the
    // nearest man is nearly always registered and J8's status differs from the published one on 1
    // tick of 1,144, and an unregistered man arrives on none at target 70 (MEASURED, the stage note).
    // The passer reads two a tick, so the read penalty J8 moves costs him a read (`withTwoReads`).
    const PHYSICAL_NO_CHOICE = h0With(looksAt(NEVER_REGISTERS));
    const moved: Record<string, number> = { J8: 0, J9: 0, "J8 reads": 0, "J9 reads": 0 };
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < 16; i++) {
        for (const [arm, key] of [
          [h0With(looksAt(NEVER_REGISTERS, { readPenalty: "REGISTERED_ONLY" })), "J8"],
          [h0With(looksAt(NEVER_REGISTERS, { never: "LITERAL" })), "J9"],
        ] as const) {
          const built = build();
          const state = withTwoReads(built.state);
          const declared = withDeclaredAlignments(state, built.calls, arm);
          const seed = `info-${fixture}-${i}`;
          H.log.length = 0;
          const a = playS7(state, declared, seed, arm);
          const reads = callsOf("sightReadsOf").flatMap((e) => {
            const r = e.result as SightReads<RushThreat>;
            const args = e.args[0] as SightReadsArgs<RushThreat>;
            return (key === "J8" ? r.readStatus !== args.published : r.noDesperationThrow) ? [args.tick] : [];
          });
          const b = playS7(state, declared, seed, PHYSICAL_NO_CHOICE);
          const where = `${key} ${fixture} ${i}`;
          if (reads.length > 0) moved[`${key} reads`] = (moved[`${key} reads`] ?? 0) + 1;
          const parted = a.events.findIndex((e, j) => JSON.stringify(e) !== JSON.stringify(b.events[j]));
          if (parted === -1 && a.events.length === b.events.length) continue;
          const k = parted === -1 ? Math.min(a.events.length, b.events.length) : parted;
          // The streams part: on a tick on which the arm's reading differs, or after one.
          expect(reads.length, where).toBeGreaterThan(0);
          const at = Math.min(tickAt(a.events, k), tickAt(b.events, k));
          expect(reads[0]! <= at + EPS, `${where}: parted at ${at}, first reading at ${reads[0]}`).toBe(true);
          moved[key] = (moved[key] ?? 0) + 1;
          if (key === "J9") {
            // The play that keeps the choice took its desperation throw on that tick; J9's did not.
            expect(reads.some((t) => Math.abs(t - at) < EPS), `${where}: parted at ${at}`).toBe(true);
            expect(thrownAt(b, at), where).toBe(true);
            expect(thrownAt(a, at), where).toBe(false);
          }
        }
      }
    }
    // MEASURED on these seeds: see the stage note.
    expect(moved.J8, JSON.stringify(moved)).toBeGreaterThan(0);
    expect(moved.J9, JSON.stringify(moved)).toBeGreaterThan(0);
  });
});
