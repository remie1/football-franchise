/**
 * ADR-089 step 7, PART 2.5 (step-7 plan §2.5; ADR:832, :845, :773; AM-20 `slide` and `approachTables`;
 * P14, P11; critique 2 items 5 and 14; G2-03): SLIDE_POCKET AND SLIDE-SOONER, behind `pocket.sight` with
 * the slide (arm J4, the slide alone; J2RW's own block, whose filed tables name SLIDE_POCKET; the looks
 * with the slide, where slide-sooner arises; a test block with D15's tie).
 *
 * 1. Its parts, as pure arithmetic: the delays (`slideDelaySeconds`: off a bull rush 1.0 s, off a man
 *    straight through 0.5 s, none else); the owed rule (`slideOwedAtCreation`: a slide off a man with no
 *    live threat owes him its delay at his creation only off a bull rush, its tick before his beat tick;
 *    R10's slide-1); J4's list (`rankWithSlide`: base 55, no rating term, STEP_UP's slope -2, a tie in
 *    STEP_UP's place); the tables' SLIDE_POCKET rows (only when a slide is open); `slideOpen` (once a
 *    play in all, never toward a registered threat, read before the die for both parities); the clean
 *    slide's list (`rankCleanSlide`); slide-sooner (`slideSooner`: one tick sooner, never before the next
 *    tick); a route's side (`routeSideOf`); D15's tie in `breakSide` (its order, and its swap with the
 *    card under the mirror for every rule but parity); the contact book's slide-sooner is in
 *    `contactBook.test.ts`.
 * 2. In play, read off the stream and the step-7 recorder, the picks and D15's facts through pass-through
 *    spies (nothing changed): `proof:one-slide`; its side is D15's read as at an alarm and is the
 *    decision's direction; never toward a registered live threat; the man it is off DELAYED by his
 *    approach's delay, keeping the threat's own rollRef, right after its SLIDE_POCKET decision; a slide
 *    reaches no blocked man; slide-sooner only toward an unregistered loose rusher (under a registration
 *    that rolls, in this corpus the looks; none without one); the bull rusher's DELAYED after a slide
 *    before his beat, published at his creation on the beat tick his `pass_rush_beat` CHECK states, the
 *    slide's tick below it, his beat CHECK unchanged, the owed rule asked (a pass-through spy) off each
 *    man with no live threat and owing only that push (R10's slide-1), and a man whose record was reset
 *    or retired owed nothing (R10's slide-2); a slide's own publications delay and reset only the man it
 *    is off, at most one DELAYED; the clean slide's restart and bump; J4 is H0 until a SLIDE_POCKET is
 *    offered; D15's tie in play, read from the card (its slide side as run, after a made adjustment, as
 *    the pickups read it; his first read's route side), with cards carrying a slide protection so that
 *    SLIDE_SIDE decides, and the same cards mirrored (every side and lane swapped), where every side but
 *    a parity one swaps; `pocket-1.s6` and the part-alone arms with no tie; the gate; the same stream
 *    twice (rule 4).
 *
 * Ratings are named by registry id (awareness, poise). The counts each test asserts a floor for are
 * MEASURED on these seeds when the test was written (the stage note, part-2.5.md, gives them; the man
 * it is off and the bull rusher's, since R10's slide-1 and slide-2, the log each one names).
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the parts, in the order it asked (pass-through spies; nothing changed). */
const H = vi.hoisted(() => ({
  seq: [] as unknown[],
  books: [] as unknown[],
  breaks: [] as unknown[],
  resets: [] as unknown[],
  bumps: [] as unknown[],
  pickups: [] as unknown[],
  owed: [] as unknown[],
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => {
    const book = new real.SightBook(args);
    H.books.push(book);
    return book;
  });
  return {
    ...real,
    SightBook,
    mustActSetter: vi.fn((...a: Parameters<typeof real.mustActSetter>) => {
      const result = real.mustActSetter(...a);
      H.seq.push({ kind: "setter", tick: a[2], rusher: result === undefined ? undefined : String(result.rusher), approach: (result as RushThreat | undefined)?.approach });
      return result;
    }),
    // R10's slide-1: the owed rule the slide's call site reads for a man with no live threat.
    slideOwedAtCreation: vi.fn((...a: Parameters<typeof real.slideOwedAtCreation>) => {
      const result = real.slideOwedAtCreation(...a);
      H.owed.push({ approach: a[0], slideTick: a[1], beatTick: a[2], result });
      return result;
    }),
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    breakSide: vi.fn((...a: Parameters<typeof real.breakSide>) => {
      const result = real.breakSide(...a);
      H.breaks.push({ facts: a[1], result });
      return result;
    }),
  };
});
vi.mock("../src/sim/cleanPocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/cleanPocket.js")>();
  return {
    ...real,
    resetAfterMove: vi.fn((...a: Parameters<typeof real.resetAfterMove>) => {
      const result = real.resetAfterMove(...a);
      H.resets.push({ tick: a[1], result });
      return result;
    }),
    bumpFor: vi.fn((...a: Parameters<typeof real.bumpFor>) => {
      const result = real.bumpFor(...a);
      H.bumps.push({ tick: a[2], bump: result });
      return result;
    }),
  };
});
vi.mock("../src/sim/preSnap.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/preSnap.js")>();
  return {
    ...real,
    // The pickups' slide side: the card's protection as run, after a made adjustment (passPlay.ts's pickups).
    resolvePickups: vi.fn((...a: Parameters<typeof real.resolvePickups>) => {
      H.pickups.push({ slideSide: a[0].slideSide });
      return real.resolvePickups(...a);
    }),
  };
});
vi.mock("../src/resolve/pocketMovement.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocketMovement.js")>();
  return {
    ...real,
    rollRankedResponse: vi.fn((args: Parameters<typeof real.rollRankedResponse>[0]) => {
      const result = real.rollRankedResponse(args);
      H.seq.push({ kind: "pick", label: result.roll.rngLabel, urgency: args.urgency, ranked: args.ranked, response: result.response });
      return result;
    }),
    resolvePocketMovement: vi.fn((args: Parameters<typeof real.resolvePocketMovement>[0]) => {
      const result = real.resolvePocketMovement(args);
      H.seq.push({ kind: "today", label: result.roll.rngLabel, response: result.response });
      return result;
    }),
  };
});

import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { PetitionNotInContractsError } from "../src/events.js";
import type { Step7Position, Step7Recorder, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { beatTickOf, breakingTimeSeconds } from "../src/resolve/beatClock.js";
import { appealFrom, climbLaneOpen, rankResponses } from "../src/resolve/pocketMovement.js";
import type { ResponseAppeal } from "../src/resolve/pocketMovement.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { routeZone } from "../src/resolve/zone.js";
import { breakSide } from "../src/sim/outs.js";
import type { BreakRule, BreakSideFacts, BreakTie } from "../src/sim/outs.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { rankApproachTable, rankCleanSlide, rankWithSidestep, rankWithSlide, routeSideOf, slideDelaySeconds, slideOpen, slideOwedAtCreation, slideSooner } from "../src/sim/sight.js";
import type { SightBook, SightResponseAppeal } from "../src/sim/sight.js";
import type { AlarmTableEntry, Tunables } from "../src/tunables.js";
import type { HorizontalZone, MatchGameState, PlayCalls, RunSide } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  GRANTED_S7,
  J2RWW_TUNABLES,
  J2RW_TUNABLES,
  J2W_TUNABLES,
  J2_TUNABLES,
  J3_TUNABLES,
  J4W_TUNABLES,
  J4_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIGHT_LOOKS_SLIDE,
  SIGHT_SLIDE_TIE,
  SLIDE_FILED,
  recorder7,
  withDeclaredAlignments,
  withStep7,
  withTraitSecondsBack,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  H.seq.length = 0;
  H.books.length = 0;
  H.breaks.length = 0;
  H.resets.length = 0;
  H.bumps.length = 0;
  H.pickups.length = 0;
  H.owed.length = 0;
});

// --- the corpus ---------------------------------------------------------------------------------------

type Build = () => { readonly state: MatchGameState; readonly calls: PlayCalls };
type Fixtures = readonly (readonly [string, Build])[];
const pictured = PASS_FIXTURES.map(([name, build]) => [
  `${name}, pictured`,
  () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  },
] as const);
/** H0's fixtures (H0's tree needs the snap picture). */
const H0_FIXTURES: Fixtures = [
  ...pictured,
  [
    "front +2, a stunt",
    () => {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** Shape S with the push window (no picture): the fixtures, the bull rusher among them. */
const S_FIXTURES: Fixtures = PASS_FIXTURES;

/** The step-up's two climbs used from the snap: the climb lane shut with no threat, so a clean MOVE is a slide. */
function noClimbs(t: Tunables): Tunables {
  // The tunables' type holds the literal 2 (they are `as const`); 0 is a test value, hence the cast.
  return { ...t, pocketMovement: { ...t.pocketMovement, stepUp: { ...t.pocketMovement.stepUp, maxPerPlay: 0 } } } as unknown as Tunables;
}

interface Arm {
  readonly name: string;
  readonly tunables: Tunables;
  /** The same tree without the slide (with the alarm, the tables without SLIDE_POCKET). */
  readonly base: Tunables;
  readonly fixtures: Fixtures;
  readonly kind: "J4" | "ALARM" | "LOOKS" | "TIE" | "CLEAN";
}
const LOOKS_SLIDE_TUNABLES: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS_SLIDE });
/** The looks with the slide at a hard stand-in target (100, a test value), so that looks miss and men run on unregistered. */
const HARD_LOOKS_SLIDE_TUNABLES: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), {
  sight: { ...SIGHT_LOOKS_SLIDE, registration: { ...LOOKS_FILED, target: 100 } },
});
const TIE_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_SLIDE_TIE });
const ARMS: readonly Arm[] = [
  { name: "J4 on H0's tree", tunables: J4_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, kind: "J4" },
  { name: "J4's block on shape S", tunables: J4W_TUNABLES, base: S7W_TUNABLES, fixtures: S_FIXTURES, kind: "J4" },
  { name: "J2RW on H0's tree", tunables: J2RW_TUNABLES, base: J2_TUNABLES, fixtures: H0_FIXTURES, kind: "ALARM" },
  { name: "J2RW's block on shape S", tunables: J2RWW_TUNABLES, base: J2W_TUNABLES, fixtures: S_FIXTURES, kind: "ALARM" },
  { name: "the looks with the slide on H0's tree", tunables: LOOKS_SLIDE_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, kind: "LOOKS" },
  { name: "the looks at a hard target with the slide on H0's tree", tunables: HARD_LOOKS_SLIDE_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, kind: "LOOKS" },
  { name: "the tie block on H0's tree", tunables: TIE_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, kind: "TIE" },
  { name: "J4 with no climbs on H0's tree", tunables: noClimbs(J4_TUNABLES), base: noClimbs(S7_TUNABLES), fixtures: H0_FIXTURES, kind: "CLEAN" },
];
const SEEDS = 60;

interface BreakCall {
  readonly facts: BreakSideFacts;
  readonly result: { readonly side: RunSide; readonly rule: BreakRule };
}
interface Seen {
  readonly kind: string;
  readonly label?: string;
  readonly tick?: number;
  readonly rusher?: string;
  readonly approach?: ThreatApproach;
  readonly urgency?: number;
  readonly ranked?: readonly { readonly response: string; readonly appeal: number }[];
  readonly response?: string;
}
/** One SLIDE_POCKET decision, with what stood behind it. */
interface Slide {
  readonly at: Step7Position;
  readonly direction: RunSide | undefined;
  /** The slide's own `breakSide` call (the last one before its decision). */
  readonly side: BreakCall;
  /** Under the looks, whom the book saw at the decision. */
  readonly sees: ReadonlyMap<string, boolean> | undefined;
}
interface Played {
  readonly arm: Arm;
  readonly where: string;
  readonly fixture: string;
  readonly seed: string;
  readonly build: Build;
  readonly events: readonly MatchEventEnvelope[];
  readonly records: readonly Step7Record[];
  readonly slides: readonly Slide[];
  readonly breaks: readonly BreakCall[];
  readonly seq: readonly Seen[];
  readonly resets: readonly { readonly tick: number }[];
  readonly bumps: readonly { readonly tick: number; readonly bump: number | undefined }[];
  /** The pickups' slide side, read once a play (the card's protection as run). */
  readonly pickups: readonly { readonly slideSide: RunSide | undefined }[];
  /** Each call the slide's call site made to the owed rule (`slideOwedAtCreation`), with its answer. */
  readonly owed: readonly Owed[];
}
/** One call to the owed rule: the approach of the man the slide is off, the slide's tick, his beat tick, the answer. */
interface Owed {
  readonly approach: ThreatApproach;
  readonly slideTick: number;
  readonly beatTick: number | undefined;
  readonly result: boolean;
}

/** One play under step 7's petitions, its alignments declared, with D15's facts and the book read at each slide. */
function played(arm: Arm, fixture: string, build: Build, seed: string): Played {
  H.seq.length = 0;
  H.books.length = 0;
  H.breaks.length = 0;
  H.resets.length = 0;
  H.bumps.length = 0;
  H.pickups.length = 0;
  H.owed.length = 0;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, arm.tunables);
  const men = declared.defense.rush.map((r) => r.rusher);
  const r = recorder7();
  const slides: Slide[] = [];
  const recorder: Step7Recorder = {
    ...r,
    decision: (payload, at) => {
      r.decision(payload, at);
      if (payload.choice !== "SLIDE_POCKET") return;
      const book = H.books.at(-1) as SightBook | undefined;
      slides.push({
        at,
        direction: payload.direction,
        side: H.breaks.at(-1) as BreakCall,
        sees: arm.kind === "LOOKS" && book !== undefined ? new Map(men.map((m) => [String(m), book.sees(m)])) : undefined,
      });
    },
  };
  const { events } = simulatePassPlayWith(state, declared, seed, arm.tunables, { petitions: GRANTED_S7, step7Recorder: recorder });
  return {
    arm,
    where: `${arm.name} ${fixture} ${seed}`,
    fixture,
    seed,
    build,
    events,
    records: [...r.records],
    slides,
    breaks: [...(H.breaks as BreakCall[])],
    seq: [...(H.seq as Seen[])],
    resets: [...(H.resets as { tick: number }[])],
    bumps: [...(H.bumps as { tick: number; bump: number | undefined }[])],
    pickups: [...(H.pickups as { slideSide: RunSide | undefined }[])],
    owed: [...(H.owed as Owed[])],
  };
}

/**
 * Slide-sooner's own plays: the looks at the hard target with the slide and no climbs (so clean slides come
 * with no man registered and others live), on the fixtures whose card gives each man a side, many seeds.
 * Each carries the trait's half second back on the budget's base seconds (`withTraitSecondsBack`, a test
 * value): 2.8 leaves the pocketAwareness trait's budget term out under the looks, the fixtures' qb1 holds
 * the trait, and without the half second none of these seeds brings a man sooner (MEASURED, part-2.8.md).
 */
const sided = (name: string): boolean => name.startsWith("front") || name.startsWith("lopsided rush");
const SOONER_FIXTURES: Fixtures = H0_FIXTURES.filter(([name]) => sided(name));
const SOONER_ARMS: readonly Arm[] = [
  {
    name: "the looks at a hard target with the slide and no climbs, pictured",
    tunables: withTraitSecondsBack(noClimbs(HARD_LOOKS_SLIDE_TUNABLES)),
    base: noClimbs(S7_TUNABLES),
    fixtures: SOONER_FIXTURES,
    kind: "LOOKS",
  },
  {
    name: "the looks at a hard target with the slide and no climbs on shape S",
    tunables: withTraitSecondsBack(noClimbs(withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: { ...SIGHT_LOOKS_SLIDE, registration: { ...LOOKS_FILED, target: 100 } } }))),
    base: noClimbs(S7W_TUNABLES),
    fixtures: PASS_FIXTURES.filter(([name]) => sided(name)),
    kind: "LOOKS",
  },
];

/**
 * D15's tie read from the card (the side review's side-1 and readings-1): cards with a SLIDE protection.
 * The first is called RIGHT with two extras from the left, so a made adjustment checks it LEFT
 * (pressureRead.test.ts's "a checked slide moves who the slide takes"): the tie must read the side as
 * run. The second is called RIGHT and checked with one extra who states no side, so no side holds the
 * strict majority a check needs and nothing is checked; its named men stand one a side, so FEWER ties
 * and SLIDE_SIDE decides its ties in play. On the front these cards use (frontWithPicture's, whose named
 * men de1 and dt1 stand one a side) with no line game, a made check needs an extra who finds a body on
 * the side the check goes to, so the men are uneven on a checked card and FEWER, or an earlier rule,
 * decides there first (INFERRED from the code: a made check needs a strict majority of the sided men in
 * the picture's slide set, the extras in the TRUE picture, pressureRead.ts:161-176 and :262-264, where
 * COUNT adds ghosts and LOOK uses moved men plus ghosts; FEWER counts every card rusher and comes before
 * SLIDE_SIDE, outs.ts:358-363; a looper counts on his partner's side for FEWER, outs.ts:266, so a line
 * game can even the sides; the card search, which tried no line game and found no front card where a
 * made check moves the side and SLIDE_SIDE still decides, kept no log).
 */
const SLIDE_CARDS: Fixtures = [
  [
    "front +2 from the left, a slide called right and checked",
    () => {
      const f = frontWithPicture({ extras: 2, extraSides: ["LEFT", "LEFT"], slide: { side: "RIGHT", check: true } });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
  [
    "front +1 with no side, a slide called right and checked",
    () => {
      const f = frontWithPicture({ extras: 1, extraSides: ["UNSIDED"], slide: { side: "RIGHT", check: true } });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
const LANE_MIRROR: Readonly<Record<HorizontalZone, HorizontalZone>> = { LW: "RW", LH: "RH", C: "C", RH: "LH", RW: "LW" };
const SIDE_MIRROR: Readonly<Record<RunSide, RunSide>> = { LEFT: "RIGHT", RIGHT: "LEFT" };
/**
 * `calls` mirrored: every side and lane on the card swapped (the rush and the shown rush, the slide side,
 * every route's break lane as run and its hot lane, every zone's lane, shown and played) and the snap
 * picture reflected about the ball, so the coverage is the same coverage seen from the other side
 * (pocketS6.direction.test.ts's `mirrored` swaps the first three). No die.
 */
function mirroredCard(tunables: Tunables, calls: PlayCalls): PlayCalls {
  const lane = <Z extends { readonly horizontal: HorizontalZone }>(z: Z): Z => ({ ...z, horizontal: LANE_MIRROR[z.horizontal] });
  const sided = <X extends { readonly side?: RunSide }>(x: X): X => (x.side === undefined ? x : { ...x, side: SIDE_MIRROR[x.side] });
  const zoned = <A extends PlayCalls["defense"]["assignments"][number]>(a: A): A => (a.kind === "ZONE" ? { ...a, zone: lane(a.zone) } : a);
  const scheme = calls.offense.protectionScheme;
  const snap = calls.snap;
  const reflect = <S extends { readonly x: number }>(spot: S, ballX: number): S => ({ ...spot, x: 2 * ballX - spot.x });
  return {
    ...calls,
    offense: {
      ...calls.offense,
      routes: calls.offense.routes.map((r) => ({
        ...r,
        breakZone: lane(routeZone(tunables, r)),
        ...(r.hot === undefined ? {} : { hot: { ...r.hot, ...(r.hot.breakZone === undefined ? {} : { breakZone: lane(r.hot.breakZone) }) } }),
      })),
      ...(scheme?.kind === "SLIDE" ? { protectionScheme: { ...scheme, slideSide: SIDE_MIRROR[scheme.slideSide] } } : {}),
    },
    defense: {
      ...calls.defense,
      rush: calls.defense.rush.map(sided),
      shownRush: calls.defense.shownRush.map(sided),
      assignments: calls.defense.assignments.map(zoned),
      shownAssignments: calls.defense.shownAssignments.map(zoned),
    },
    ...(snap === undefined
      ? {}
      : { snap: { ...snap, offense: snap.offense.map((x) => reflect(x, snap.ballX)), defense: snap.defense.map((x) => reflect(x, snap.ballX)) } }),
  };
}
/** A stream with every side and lane swapped, PLAY_START aside: the mirrored play's stream read back on the card's own sides. */
const SWAPPED: Readonly<Record<string, string>> = { LEFT: "RIGHT", RIGHT: "LEFT", LW: "RW", RW: "LW", LH: "RH", RH: "LH" };
const sidesSwapped = (events: readonly MatchEventEnvelope[]): string[] =>
  events.slice(1).map((e) => JSON.stringify(e).replace(/"(LEFT|RIGHT|LW|RW|LH|RH)"/g, (_m, k: string) => `"${SWAPPED[k]!}"`));
/** His first read's route side, read off PLAY_START (the routes he ran and the read order he worked). */
function firstReadSideOf(tunables: Tunables, events: readonly MatchEventEnvelope[]): RunSide | undefined {
  const start = events[0];
  if (start?.event.type !== "PLAY_START") throw new Error("a play that does not start with PLAY_START");
  const offense = (start.event.payload as { readonly offense: { readonly readOrder: readonly string[]; readonly routes: PlayCalls["offense"]["routes"] } }).offense;
  const route = offense.routes.find((r) => String(r.receiver) === String(offense.readOrder[0]));
  return route === undefined ? undefined : routeSideOf(routeZone(tunables, route).horizontal);
}

let corpusCache: readonly Played[] | undefined;
/** Every arm's plays, once. */
function corpus(): readonly Played[] {
  corpusCache ??= ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `slide-${i}`))));
  return corpusCache;
}
let bullCache: readonly Played[] | undefined;
/**
 * The bull rusher's own plays, once: J2RW's block on shape S on the bull rush, 400 seeds (CHOSEN). His alarm
 * comes at his push window, before his beat, so a slide there is off a man with no threat yet, the case the
 * slide owes.
 */
function bullPlays(): readonly Played[] {
  if (bullCache === undefined) {
    const arm = ARMS.find((a) => a.name === "J2RW's block on shape S")!;
    bullCache = Array.from({ length: 400 }, (_, i) => played(arm, "bull rush", buildBullRushScenario, `slide-bull-${i}`));
  }
  return bullCache;
}
/** The tie block's arm. */
const TIE_ARM: Arm = ARMS.find((x) => x.kind === "TIE")!;
/** `build` with its card mirrored (`mirroredCard`) on the tie block's tree. */
const mirroredBuild =
  (build: Build): Build =>
  () => {
    const { state, calls } = build();
    return { state, calls: mirroredCard(TIE_ARM.tunables, calls) };
  };
interface TiePlays {
  /** The tie block's plays on the slide cards. */
  readonly cards: readonly Played[];
  /** Every tie play (the corpus's and the slide cards') beside the same card mirrored, on the same seed. */
  readonly pairs: readonly { readonly card: Played; readonly mirror: Played }[];
}
let tieCache: TiePlays | undefined;
/** The tie block's own plays, once. */
function tiePlays(): TiePlays {
  if (tieCache === undefined) {
    const cards = SLIDE_CARDS.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(TIE_ARM, fixture, build, `slide-${i}`)));
    const pairs = [...corpus().filter((p) => p.arm === TIE_ARM), ...cards].map((card) => ({
      card,
      mirror: played(TIE_ARM, `${card.fixture}, mirrored`, mirroredBuild(card.build), card.seed),
    }));
    tieCache = { cards, pairs };
  }
  return tieCache;
}
const slidesOf = (p: Played): readonly Slide[] => p.slides;

// --- reading the stream -------------------------------------------------------------------------------

/** Each event's tick (an event without one stands on the last TICK's). */
function ticksOf(events: readonly MatchEventEnvelope[]): number[] {
  let tick = 0;
  return events.map((e) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    return (e.event as { tick?: number }).tick ?? tick;
  });
}

interface Publication {
  readonly index: number;
  readonly seq: number;
  readonly tick: number;
  readonly rusher: string;
  readonly state: string;
  readonly etaTick: number;
  readonly rollRef: string;
  readonly approach: ThreatApproach | undefined;
}
function publicationsOf(events: readonly MatchEventEnvelope[]): Publication[] {
  const ticks = ticksOf(events);
  return events.flatMap((e, index) =>
    e.event.type === "RUSH_THREAT"
      ? [
          {
            index,
            seq: e.seq,
            tick: ticks[index]!,
            rusher: String(e.event.payload.rusher),
            state: e.event.payload.state,
            etaTick: e.event.payload.etaTick,
            rollRef: e.event.payload.rollRef,
            approach: e.event.payload.approach as ThreatApproach | undefined,
          },
        ]
      : [],
  );
}
/** The index of the first event at or after `seq`. */
const indexAt = (events: readonly MatchEventEnvelope[], seq: number): number => {
  const i = events.findIndex((e) => e.seq >= seq);
  return i === -1 ? events.length : i;
};
/** The slide's own publications: the run of RUSH_THREATs right after its decision. */
function runAfter(events: readonly MatchEventEnvelope[], at: Step7Position): Publication[] {
  const start = indexAt(events, at.seq);
  const pubs = publicationsOf(events);
  const out: Publication[] = [];
  for (let i = start; i < events.length && events[i]!.event.type === "RUSH_THREAT"; i++) out.push(pubs.find((p) => p.index === i)!);
  return out;
}
/** His last publication before `index`: his record as it stood. */
const lastBefore = (events: readonly MatchEventEnvelope[], index: number, rusher: string): Publication | undefined =>
  publicationsOf(events)
    .filter((p) => p.index < index && p.rusher === rusher)
    .at(-1);
/** The pocket_movement CHECK the slide's pick wrote: the last one before its decision. */
function pickBefore(events: readonly MatchEventEnvelope[], at: Step7Position): { readonly label: string; readonly raw: number; readonly seq: number } | undefined {
  const before = events.filter((e) => e.seq < at.seq && e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_movement");
  const last = before.at(-1);
  if (last === undefined || last.event.type !== "CHECK" || last.event.payload.roll === undefined) return undefined;
  return { label: last.event.payload.roll.rngLabel, raw: last.event.payload.roll.raw, seq: last.seq };
}
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const AWAY: Readonly<Record<RunSide, RunSide>> = { LEFT: "RIGHT", RIGHT: "LEFT" };
const QB = buildScenario().state.players["qb1"]!;

// --- 1. the parts ---------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.5: the slide's parts, as pure arithmetic", () => {
  const T = J4_TUNABLES;
  const threat = (rusher: string, etaTick: number, approach?: ThreatApproach): RushThreat =>
    ({ rusher: playerId(rusher), etaTick, alignment: "EDGE", rollRef: `g/rush/t0.5/${rusher}:rep`, ...(approach === undefined ? {} : { approach }) }) as unknown as RushThreat;

  it("slideDelaySeconds: off a bull rush (PUSH) the push DELAYED 1.0 s, off a man straight through (THROUGH) 0.5 s, and no slide is off an ARC or FREE man", () => {
    expect(slideDelaySeconds(SLIDE_FILED, "PUSH")).toBe(1.0);
    expect(slideDelaySeconds(SLIDE_FILED, "THROUGH")).toBe(0.5);
    expect(slideDelaySeconds(SLIDE_FILED, "ARC")).toBeUndefined();
    expect(slideDelaySeconds(SLIDE_FILED, "FREE")).toBeUndefined();
    // The filed tables name SLIDE_POCKET only for PUSH and THROUGH, the two approaches a slide is off.
    for (const approach of ["PUSH", "THROUGH", "ARC", "FREE"] as const) {
      expect(ALARM_TABLES_FILED[approach].some((row) => row.option === "SLIDE_POCKET"), approach).toBe(slideDelaySeconds(SLIDE_FILED, approach) !== undefined);
    }
  });

  it("slideOwedAtCreation (R10's slide-1): a slide off a man with no live threat owes him its delay at his creation only off a bull rush (PUSH) with the slide's tick before his beat tick; at or after his beat tick, with no beat drawn, or off any other approach it owes him nothing", () => {
    // PUSH: before his beat tick owed; at it and after it not (his threat was built then, and reset or retired).
    expect(slideOwedAtCreation("PUSH", 1.0, 1.5)).toBe(true);
    expect(slideOwedAtCreation("PUSH", 1.4, 1.5)).toBe(true);
    expect(slideOwedAtCreation("PUSH", 1.5, 1.5)).toBe(false);
    expect(slideOwedAtCreation("PUSH", 2.0, 1.5)).toBe(false);
    // PUSH with no beat drawn: nothing to serve it at.
    expect(slideOwedAtCreation("PUSH", 1.0, undefined)).toBe(false);
    // A man straight through, and the approaches no slide is off: never owed, whatever the ticks.
    for (const approach of ["THROUGH", "ARC", "FREE"] as const) {
      expect(slideOwedAtCreation(approach, 1.0, 1.5), approach).toBe(false);
      expect(slideOwedAtCreation(approach, 1.0, undefined), approach).toBe(false);
    }
  });

  it("rankWithSlide: SLIDE_POCKET at its own appeal (base 55, no rating term, STEP_UP's slope -2) joins the list; a tie puts it in STEP_UP's place, the others keep theirs", () => {
    const passers = [QB, makePlayer("qbx", "Low", "QB", { awareness: 20, decisionMaking: 20, poise: 20 }), makePlayer("qby", "High", "QB", { awareness: 95, decisionMaking: 95, poise: 95 })];
    for (const qb of passers) for (const urgency of [0, 1, 2, 3, 4]) expect(appealFrom(T, qb, SLIDE_FILED.appeal, urgency)).toBe(55 - 2 * urgency);
    expect(SLIDE_FILED.appeal.perUrgencyStep).toBe(T.pocketMovement.appeal.stepUp.perUrgencyStep);
    const today: ResponseAppeal[] = [
      { response: "STAND_IN", appeal: 50 },
      { response: "ESCAPE", appeal: 50 },
      { response: "THROWAWAY", appeal: 50 },
    ];
    expect(rankWithSlide(today, 50).map((r) => r.response)).toEqual(["STAND_IN", "SLIDE_POCKET", "ESCAPE", "THROWAWAY"]);
    expect(rankWithSlide(today, 51).map((r) => r.response)).toEqual(["SLIDE_POCKET", "STAND_IN", "ESCAPE", "THROWAWAY"]);
    expect(rankWithSlide(today, 49).map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "THROWAWAY", "SLIDE_POCKET"]);
    // With SIDESTEP beside it (a test block): each in its own place.
    expect(rankWithSlide(rankWithSidestep(today, 50), 50).map((r) => r.response)).toEqual(["STAND_IN", "SLIDE_POCKET", "ESCAPE", "SIDESTEP", "THROWAWAY"]);
    // The list it joins is not changed in place.
    expect(today.map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "THROWAWAY"]);
  });

  it("the tables' SLIDE_POCKET rows: offered only when a slide is open, at the row's base with slope -2 and no rating term (PUSH 45, THROUGH 60)", () => {
    const args = (table: readonly AlarmTableEntry[], urgency: number, slideOffered: boolean | undefined) => ({
      tunables: T,
      qb: QB,
      table,
      urgency,
      threats: [],
      climbLane: "INTERIOR" as const,
      stepUpsUsed: T.pocketMovement.stepUp.maxPerPlay,
      throwawayAvailable: false,
      ...(slideOffered === undefined ? {} : { slideOffered }),
    });
    const appealOf = (rows: readonly SightResponseAppeal[]): number | undefined => rows.find((r) => r.response === "SLIDE_POCKET")?.appeal;
    for (const [approach, base] of [["PUSH", 45], ["THROUGH", 60]] as const) {
      expect(appealOf(rankApproachTable(args(ALARM_TABLES_FILED[approach], 0, undefined))), approach).toBeUndefined();
      expect(appealOf(rankApproachTable(args(ALARM_TABLES_FILED[approach], 0, false))), approach).toBeUndefined();
      for (const urgency of [0, 1, 3]) expect(appealOf(rankApproachTable(args(ALARM_TABLES_FILED[approach], urgency, true))), `${approach} ${urgency}`).toBe(base - 2 * urgency);
    }
    // PUSH at the alarm (urgency 0): HOLD first, then the slide, then ESCAPE, as written.
    expect(rankApproachTable(args(ALARM_TABLES_FILED.PUSH, 0, true)).map((r) => r.response)).toEqual(["STAND_IN", "SLIDE_POCKET", "ESCAPE"]);
  });

  it("slideOpen: once a play in all; never when D15 could send it toward a registered threat on the list, read before the die for both parities of the face", () => {
    // Two card rushers a side, so FEWER ties and an unset pick reaches PARITY.
    const sides = new Map<string, RunSide | undefined>([["le", "LEFT"], ["lt", "LEFT"], ["re", "RIGHT"], ["rt", "RIGHT"], ["mlb", undefined]]);
    const facts = (over: Partial<Omit<BreakSideFacts, "pickFace">> = {}): Omit<BreakSideFacts, "pickFace"> => ({ tick: 1.0, forced: true, threats: [], sides, ...over });
    // No threat, nothing set it off: PARITY reaches both sides, neither holds a threat.
    expect(slideOpen({ tunables: T, used: false, facts: facts() })).toBe(true);
    expect(slideOpen({ tunables: T, used: true, facts: facts() })).toBe(false);
    // Off the left man (SET_OFF, away to the right): open while the right holds no registered threat.
    expect(slideOpen({ tunables: T, used: false, facts: facts({ setOffBy: playerId("le"), threats: [threat("lt", 2.0)] }) })).toBe(true);
    expect(slideOpen({ tunables: T, used: false, facts: facts({ setOffBy: playerId("le"), threats: [threat("re", 2.5)] }) })).toBe(false);
    // NEAREST (a clean pick, nothing set it off): away from the nearest, so a registered threat on the far side shuts it.
    expect(slideOpen({ tunables: T, used: false, facts: facts({ forced: false, threats: [threat("le", 1.5), threat("rt", 2.5)] }) })).toBe(false);
    expect(slideOpen({ tunables: T, used: false, facts: facts({ forced: false, threats: [threat("le", 1.5), threat("lt", 2.5)] }) })).toBe(true);
    // A threat with no side never shuts it; under the tie the side is the tie's, so a threat there shuts it.
    expect(slideOpen({ tunables: T, used: false, facts: facts({ threats: [threat("mlb", 1.5)] }) })).toBe(true);
    const tie: BreakTie = { slideSide: "LEFT", firstReadSide: "RIGHT" };
    expect(slideOpen({ tunables: T, used: false, facts: facts({ tie }) })).toBe(true);
    expect(breakSide(T, { ...facts({ tie }), pickFace: 2 })).toEqual({ side: "LEFT", rule: "SLIDE_SIDE" });
  });

  it("rankCleanSlide: on a clean expiry with the climb lane shut and no threat, MOVE is a slide at MOVE's appeal (today's step-up spec at urgency 0), beside ESCAPE at today's urgency-0 appeal when offered", () => {
    const shut = T.pocketMovement.stepUp.maxPerPlay;
    expect(climbLaneOpen(T, [], shut, "INTERIOR")).toBe(false);
    const ranked = rankCleanSlide({ tunables: T, qb: QB, tick: 2.0, threats: [], climbLane: "INTERIOR", stepUpsUsed: shut, escapeOffered: true });
    const today = rankResponses({ tunables: T, qb: QB, tick: 2.0, threats: [], climbLane: "INTERIOR", stepUpsUsed: shut, throwawayAvailable: false, urgency: 0 }).ranked;
    expect(ranked.find((r) => r.response === "SLIDE_POCKET")?.appeal).toBe(appealFrom(T, QB, T.pocketMovement.appeal.stepUp, 0));
    expect(ranked.find((r) => r.response === "ESCAPE")?.appeal).toBe(today.find((r) => r.response === "ESCAPE")?.appeal);
    expect(ranked.map((r) => r.response).sort()).toEqual(["ESCAPE", "SLIDE_POCKET"]);
    expect([...ranked].sort((a, b) => b.appeal - a.appeal)).toEqual(ranked);
    expect(rankCleanSlide({ tunables: T, qb: QB, tick: 2.0, threats: [], climbLane: "INTERIOR", stepUpsUsed: shut, escapeOffered: false }).map((r) => r.response)).toEqual(["SLIDE_POCKET"]);
  });

  it("slideSooner: one tick (0.5 s) sooner, never before the next tick; the same record when the floor leaves him where he was", () => {
    const step = T.clock.tickStepSeconds;
    const far = threat("de1", 3.0, "THROUGH");
    expect(slideSooner(far, 1.0, SLIDE_FILED, step)).toEqual({ ...far, etaTick: 2.5 });
    expect(slideSooner(threat("de1", 1.8), 1.0, SLIDE_FILED, step).etaTick).toBe(1.5);
    const next = threat("de1", 1.5);
    expect(slideSooner(next, 1.0, SLIDE_FILED, step)).toBe(next);
    // Every other field is his own.
    const moved = slideSooner(far, 1.0, SLIDE_FILED, step);
    expect({ ...moved, etaTick: far.etaTick }).toEqual(far);
  });

  it("routeSideOf: a route breaking to LW or LH is LEFT, RH or RW RIGHT, the middle (C) no side; the mirror swaps each", () => {
    expect(routeSideOf("LW")).toBe("LEFT");
    expect(routeSideOf("LH")).toBe("LEFT");
    expect(routeSideOf("C")).toBeUndefined();
    expect(routeSideOf("RH")).toBe("RIGHT");
    expect(routeSideOf("RW")).toBe("RIGHT");
    const mirror = { LW: "RW", LH: "RH", C: "C", RH: "LH", RW: "LW" } as const;
    for (const lane of ["LW", "LH", "C", "RH", "RW"] as const) {
      const side = routeSideOf(lane);
      expect(routeSideOf(mirror[lane])).toBe(side === undefined ? undefined : AWAY[side]);
    }
  });

  it("D15's tie (the tieBreak leaf): after SET_OFF, NEAREST and FEWER, toward the card's slide side, else his first read's route side, else parity; without the tie parity, as built; under the mirror every rule but parity swaps", () => {
    const even = new Map<string, RunSide | undefined>([["le", "LEFT"], ["re", "RIGHT"]]);
    const base: BreakSideFacts = { tick: 1.0, forced: false, threats: [], sides: even, pickFace: 7 };
    expect(breakSide(T, base)).toEqual({ side: "LEFT", rule: "PARITY" });
    expect(breakSide(T, { ...base, tie: { slideSide: "RIGHT", firstReadSide: "LEFT" } })).toEqual({ side: "RIGHT", rule: "SLIDE_SIDE" });
    expect(breakSide(T, { ...base, tie: { slideSide: undefined, firstReadSide: "RIGHT" } })).toEqual({ side: "RIGHT", rule: "FIRST_READ" });
    expect(breakSide(T, { ...base, tie: { slideSide: undefined, firstReadSide: undefined } })).toEqual({ side: "LEFT", rule: "PARITY" });
    // The earlier rules come first.
    const tie: BreakTie = { slideSide: "RIGHT", firstReadSide: "RIGHT" };
    expect(breakSide(T, { ...base, forced: true, setOffBy: playerId("re"), tie }).rule).toBe("SET_OFF");
    expect(breakSide(T, { ...base, threats: [threat("le", 2.0)], tie }).rule).toBe("NEAREST");
    expect(breakSide(T, { ...base, sides: new Map([["le", "LEFT"], ["lt", "LEFT"], ["re", "RIGHT"]]), tie })).toEqual({ side: "RIGHT", rule: "FEWER" });
    // The mirror: every side on the card swaps, the slide side and the route side with it; the face does not.
    const flip = (s: RunSide | undefined): RunSide | undefined => (s === undefined ? undefined : AWAY[s]);
    const cases: BreakSideFacts[] = [];
    for (const face of [1, 2, 37, 64])
      for (const t of [undefined, { slideSide: "LEFT", firstReadSide: undefined }, { slideSide: undefined, firstReadSide: "RIGHT" }, { slideSide: undefined, firstReadSide: undefined }] as const)
        for (const threats of [[], [threat("le", 2.0)]])
          for (const sides of [even, new Map<string, RunSide | undefined>([["le", "LEFT"], ["lt", "LEFT"], ["re", "RIGHT"]])])
            cases.push({ ...base, pickFace: face, threats, sides, ...(t === undefined ? {} : { tie: t }) });
    let swapped = 0;
    let parity = 0;
    for (const f of cases) {
      const mirrored: BreakSideFacts = {
        ...f,
        sides: new Map([...f.sides].map(([k, v]) => [k, flip(v)])),
        ...(f.tie === undefined ? {} : { tie: { slideSide: flip(f.tie.slideSide), firstReadSide: flip(f.tie.firstReadSide) } }),
      };
      const a = breakSide(T, f);
      const b = breakSide(T, mirrored);
      expect(b.rule).toBe(a.rule);
      if (a.rule === "PARITY") {
        expect(b.side).toBe(a.side);
        parity += 1;
      } else {
        expect(b.side).toBe(AWAY[a.side]);
        swapped += 1;
      }
    }
    expect(swapped).toBeGreaterThan(0);
    expect(parity).toBeGreaterThan(0);
  });
});

// --- 2. in play --------------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.5: SLIDE_POCKET in play (J4, J2RW, under the looks, with D15's tie)", () => {
  it("proof:one-slide: at most one SLIDE_POCKET decision a play, in all, each on the recorder with its side as its direction (P11) and no target", () => {
    const perArm = new Map<string, number>();
    for (const p of corpus()) {
      const decisions = p.records.filter((r) => r.kind === "decision" && r.payload.choice === "SLIDE_POCKET");
      expect(decisions.length, p.where).toBeLessThanOrEqual(1);
      expect(decisions.length, p.where).toBe(p.slides.length);
      for (const d of decisions) {
        if (d.kind !== "decision") continue;
        expect(Object.keys(d.payload), p.where).toEqual(["choice", "direction"]);
        expect(["LEFT", "RIGHT"], p.where).toContain(d.payload.direction);
      }
      // A slide is never a stream event: the stream carries no SLIDE_POCKET.
      expect(p.events.filter((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice: string }).choice === "SLIDE_POCKET"), p.where).toEqual([]);
      perArm.set(p.arm.name, (perArm.get(p.arm.name) ?? 0) + decisions.length);
    }
    // MEASURED on these seeds (part-2.5.md): 21, 23, 6, 12, 21, 20, 8 and 98 slides, arm by arm in ARMS's order.
    for (const arm of ARMS) expect(perArm.get(arm.name) ?? 0, arm.name).toBeGreaterThan(5);
  });

  it("its side is D15's, read as at an alarm, on its pick's own face: the decision's direction is breakSide's side, SET_OFF away from the man it is off when the card gives him a side", () => {
    const where = { alarm: 0, mustAct: 0, clean: 0, setOff: 0 };
    for (const p of corpus()) {
      for (const s of slidesOf(p)) {
        const pick = pickBefore(p.events, s.at);
        expect(pick, p.where).toBeDefined();
        expect(s.direction, p.where).toBe(s.side.result.side);
        expect(s.side.facts.pickFace, p.where).toBe(pick!.raw);
        expect(s.side.facts.tick, p.where).toBe(s.at.tick);
        const clean = pick!.label.endsWith(":clean");
        expect(s.side.facts.forced, p.where).toBe(!clean);
        if (clean) {
          expect(s.side.facts.setOffBy, p.where).toBeUndefined();
          where.clean += 1;
        } else {
          expect(s.side.facts.setOffBy, p.where).toBeDefined();
          const alarm = /\/movement\/t\d+\.\d\/([^/:]+):alarm$/.exec(pick!.label);
          if (alarm !== null) {
            expect(String(s.side.facts.setOffBy), p.where).toBe(alarm[1]);
            where.alarm += 1;
          } else {
            expect(pick!.label, p.where).toMatch(/\/movement\/t\d+\.\d:movement$/);
            const setter = p.seq.filter((x) => x.kind === "setter" && near(x.tick!, s.at.tick!)).at(-1);
            expect(String(s.side.facts.setOffBy), p.where).toBe(setter?.rusher);
            where.mustAct += 1;
          }
          const own = s.side.facts.sides.get(String(s.side.facts.setOffBy));
          if (own !== undefined) {
            expect(s.side.result, p.where).toEqual({ side: AWAY[own], rule: "SET_OFF" });
            where.setOff += 1;
          }
        }
        // The pick's CHECK stands right before the decision.
        expect(pick!.seq, p.where).toBe(s.at.seq - 1);
      }
    }
    // MEASURED on these seeds (part-2.5.md): 2 at an alarm, 121 at must act, 86 clean; 17 sided SET_OFF.
    expect(where.alarm).toBeGreaterThan(0);
    expect(where.mustAct).toBeGreaterThan(5);
    expect(where.clean).toBeGreaterThan(0);
    expect(where.setOff).toBeGreaterThan(5);
  });

  it("never toward a registered live threat: no man on the pick's registered list stands on the side he slides to, and every man on it is live on the stream (under the looks, one the book sees)", () => {
    let checked = 0;
    let withThreats = 0;
    for (const p of corpus()) {
      for (const s of slidesOf(p)) {
        const listed = s.side.facts.threats;
        for (const t of listed) {
          expect(s.side.facts.sides.get(String(t.rusher)), `${p.where} ${String(t.rusher)}`).not.toBe(s.direction);
          const record = lastBefore(p.events, indexAt(p.events, s.at.seq), String(t.rusher));
          expect(["TRAVELLING", "DELAYED", "ARRIVED"], p.where).toContain(record?.state);
          if (s.sees !== undefined) expect(s.sees.get(String(t.rusher)), p.where).toBe(true);
        }
        if (listed.length > 0) withThreats += 1;
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
    expect(withThreats).toBeGreaterThan(10);
  });

  it("the man it is off: DELAYED by his approach's delay (PUSH 1.0 s, THROUGH 0.5 s) right after the SLIDE_POCKET decision, keeping the threat's own rollRef; the slide delays and resets no other man, with at most one DELAYED; a slide reaches no blocked man; off a man with no record yet it publishes nothing for him (his push is owed at his creation), and off a man whose record was reset or retired it owes him nothing; it asks the owed rule only off a man with no live threat", () => {
    const seen = { push: 0, through: 0, pending: 0, parted: 0, clean: 0 };
    // The corpus and the bull rusher's own plays (bullPlays), where his alarm at his push window comes before his beat.
    for (const p of [...corpus(), ...bullPlays()]) {
      for (const s of slidesOf(p)) {
        const run = runAfter(p.events, s.at);
        const startIndex = indexAt(p.events, s.at.seq);
        // No blocked man: every man the slide publishes had a live record before it.
        for (const pub of run) {
          const before = lastBefore(p.events, startIndex, pub.rusher);
          expect(["TRAVELLING", "DELAYED"], `${p.where} ${pub.rusher}`).toContain(before?.state);
        }
        const off = s.side.facts.setOffBy === undefined ? undefined : String(s.side.facts.setOffBy);
        // effects-2: the slide's own publications delay and reset only the man it is off, at most once
        // (slide-sooner's TRAVELLING aside, below).
        expect(run.filter((x) => (x.state === "DELAYED" || x.state === "RESET") && x.rusher !== off), p.where).toEqual([]);
        expect(run.filter((x) => x.state === "DELAYED").length, p.where).toBeLessThanOrEqual(1);
        if (off === undefined) {
          // A clean slide is off no man: nothing DELAYED, nothing reset, and no question of a debt.
          expect(run.filter((x) => x.state === "DELAYED" || x.state === "RESET"), p.where).toEqual([]);
          expect(p.owed, p.where).toEqual([]);
          seen.clean += 1;
          continue;
        }
        const before = lastBefore(p.events, startIndex, off);
        const live = before !== undefined && (before.state === "TRAVELLING" || before.state === "DELAYED");
        // R10's slide-1: the call site asks the owed rule (`slideOwedAtCreation`) once, at the slide's tick, off a
        // man with no live threat, and never off a live man, whom the slide delays itself.
        expect(p.owed.length, p.where).toBe(live ? 0 : 1);
        if (!live) {
          expect(p.owed[0]!.slideTick, p.where).toBe(s.at.tick);
          // Nothing for him in the slide's own run: it publishes no man it cannot delay.
          expect(run.filter((x) => x.rusher === off), p.where).toEqual([]);
          if (before === undefined) {
            // No record yet (a bull rusher before his beat; the side review's readings-2): his push DELAYED is owed
            // at his creation (the bull rusher's test below holds where it is served).
            expect(p.owed[0]!.result, p.where).toBe(true);
            seen.pending += 1;
            continue;
          }
          // R10's slide-2: his record reset or retired (RESET, at his creation or on a later tick): the slide owes
          // him nothing, so if a later threat of his is created, no DELAYED of his follows its TRAVELLING.
          expect(before.state, p.where).toBe("RESET");
          expect(p.owed[0]!.result, p.where).toBe(false);
          const next = publicationsOf(p.events).find((x) => x.rusher === off && x.index >= startIndex && x.state === "TRAVELLING");
          const after = next === undefined ? undefined : p.events[next.index + 1];
          const delayedAfter = after?.event.type === "RUSH_THREAT" && String(after.event.payload.rusher) === off && after.event.payload.state === "DELAYED";
          expect(delayedAfter, p.where).toBe(false);
          seen.parted += 1;
          continue;
        }
        const first = run[0];
        expect(first?.rusher, p.where).toBe(off);
        expect(first?.state, p.where).toBe("DELAYED");
        expect(first?.rollRef, p.where).toBe(before.rollRef);
        expect(first?.approach, p.where).toBe(before.approach);
        const delay = slideDelaySeconds(SLIDE_FILED, before.approach!);
        expect(delay, p.where).toBeDefined();
        expect(first?.etaTick, p.where).toBe(Number((before.etaTick + delay!).toFixed(1)));
        if (before.approach === "PUSH") seen.push += 1;
        else seen.through += 1;
      }
    }
    // MEASURED on these seeds and the bull rusher's 400 (2026-12-03, half-checks-again's third run,
    // logs/part-half-checks-again/third/slide-a2.log): 24 off a PUSH man, 107 off a THROUGH man, 3 pending (no
    // record yet, each owed his push; part-2.5.md's count on the corpus alone was none), none parted, 86 clean.
    // No slide here met a reset or retired record, so the parted branch's asserts ran on none of these seeds.
    expect(seen.through).toBeGreaterThan(5);
    expect(seen.push).toBeGreaterThan(5);
    expect(seen.pending).toBeGreaterThan(0);
  });

  it("slide-sooner: under the looks each man brought sooner is live, on the side he slides to, one no look has registered, one tick sooner and never before the next tick; without a registration that rolls no slide brings anyone sooner", () => {
    let sooner = 0;
    const own = SOONER_ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: 300 }, (_, i) => played(arm, fixture, build, `slide-sooner-${i}`))));
    for (const p of [...corpus(), ...own]) {
      for (const s of slidesOf(p)) {
        const run = runAfter(p.events, s.at);
        const brought = run.filter((x) => x.state === "TRAVELLING");
        // Slide-sooner needs a registration that rolls (LOOKS or ONE_ROLL). This corpus has no ONE_ROLL arm, so
        // every arm that is not LOOKS has none; the branch holds only while that stays so.
        if (p.arm.kind !== "LOOKS") {
          expect(brought, p.where).toEqual([]);
          continue;
        }
        const startIndex = indexAt(p.events, s.at.seq);
        for (const b of brought) {
          const before = lastBefore(p.events, startIndex, b.rusher)!;
          expect(["TRAVELLING", "DELAYED"], p.where).toContain(before.state);
          expect(s.side.facts.sides.get(b.rusher), p.where).toBe(s.direction);
          expect(s.sees?.get(b.rusher), p.where).toBe(false);
          expect(b.rollRef, p.where).toBe(before.rollRef);
          expect(b.etaTick, p.where).toBe(Math.max(Number((s.at.tick! + 0.5).toFixed(1)), Number((before.etaTick - 0.5).toFixed(1))));
          expect(b.etaTick, p.where).toBeLessThan(before.etaTick);
          sooner += 1;
        }
        // Every live man on that side the book does not see, still ahead, is brought on (unless the floor holds him).
        for (const [rusher, side] of s.side.facts.sides) {
          if (side !== s.direction || s.sees?.get(rusher) !== false) continue;
          const before = lastBefore(p.events, startIndex, rusher);
          if (before === undefined || (before.state !== "TRAVELLING" && before.state !== "DELAYED") || before.etaTick <= s.at.tick! + 0.5) continue;
          expect(brought.map((b) => b.rusher), `${p.where} ${rusher}`).toContain(rusher);
        }
      }
    }
    // MEASURED on these seeds (part-2.5.md): 4 men brought sooner, all in SOONER_ARMS's plays; the same 4 with the
    // trait's half second back since 2.8, and none without it (part-2.8.md).
    expect(sooner).toBeGreaterThan(0);
  });

  it("a bull rusher slid off before his beat: the slide's tick is below the beat tick his pass_rush_beat CHECK states, and his push DELAYED is published at his creation on that tick, right after his TRAVELLING and keeping its rollRef, after the SLIDE_POCKET decision; the slide asked the owed rule with that beat tick, and it owed him the push", () => {
    let served = 0;
    let compared = 0;
    let beatsChecked = 0;
    let pushAlarms = 0;
    let offeredBefore = 0;
    let asked = 0;
    // The bull rusher's alarm at his push window, before his beat (J2RW's block on shape S): its own seeds (bullPlays).
    for (const p of [...corpus(), ...bullPlays()]) {
      for (const x of p.seq) {
        if (x.kind !== "pick" || !(x.label ?? "").endsWith(":alarm")) continue;
        const man = /\/([^/:]+):alarm$/.exec(x.label ?? "")?.[1];
        const tick = Number(/\/t(\d+\.\d)\//.exec(x.label ?? "")?.[1]);
        const record = publicationsOf(p.events).filter((q) => q.rusher === man && q.tick <= tick).at(-1);
        if (record !== undefined) continue;
        pushAlarms += 1;
        if (x.ranked?.some((r) => r.response === "SLIDE_POCKET") === true) offeredBefore += 1;
      }
      for (const s of slidesOf(p)) {
        const off = s.side.facts.setOffBy === undefined ? undefined : String(s.side.facts.setOffBy);
        if (off === undefined) continue;
        const startIndex = indexAt(p.events, s.at.seq);
        const before = lastBefore(p.events, startIndex, off);
        if (before !== undefined && (before.state === "TRAVELLING" || before.state === "DELAYED")) continue;
        // R10's slide-1: off a man with no live threat the slide's call site asked the owed rule once, at its own tick
        // (a call site put back to the approach alone asks nothing, and fails here).
        expect(p.owed.length, p.where).toBe(1);
        const owed = p.owed[0]!;
        expect(owed.slideTick, p.where).toBe(s.at.tick);
        asked += 1;
        // A man whose record was reset or retired is owed nothing (the test above holds it).
        if (before !== undefined) continue;
        // His creation after the slide, if it came.
        const pubs = publicationsOf(p.events).filter((x) => x.rusher === off && x.index >= startIndex);
        const created = pubs.findIndex((x) => x.state === "TRAVELLING");
        if (created === -1) continue;
        const travelling = pubs[created]!;
        expect(travelling.approach, p.where).toBe("PUSH");
        const next = p.events[travelling.index + 1];
        expect(next?.event.type, p.where).toBe("RUSH_THREAT");
        if (next?.event.type !== "RUSH_THREAT") continue;
        expect(String(next.event.payload.rusher), p.where).toBe(off);
        expect(next.event.payload.state, p.where).toBe("DELAYED");
        expect(next.event.payload.rollRef, p.where).toBe(travelling.rollRef);
        expect(next.event.payload.etaTick, p.where).toBe(Number((travelling.etaTick + SLIDE_FILED.pushDelaySeconds).toFixed(1)));
        served += 1;
        // His beat CHECK: one, before the slide. The beat tick it states (his breaking time from his pass_rush_rep
        // CHECK's margin, the one calibration reads, and the beat CHECK's uniform, then the tick, as
        // pocketSight.test.ts recomputes it) is his creation's tick, and the slide came before it (the side
        // review's effects-1 and readings-2; R10's slide-4: the beat CHECK's copy of the margin equals the rep's).
        const beats = (events: readonly MatchEventEnvelope[]) =>
          events.filter((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_beat" && String(e.event.payload.actors[0]) === off);
        const mine = beats(p.events);
        expect(mine.length, p.where).toBe(1);
        expect(mine[0]!.seq, p.where).toBeLessThan(s.at.seq);
        const check = mine[0]!.event;
        if (check.type !== "CHECK" || check.payload.margin === undefined || check.payload.roll === undefined) throw new Error(`${p.where}: a beat CHECK with no margin or roll`);
        const rep = p.events.filter((e) => e.seq < mine[0]!.seq && e.event.type === "CHECK" && e.event.payload.checkKind === "pass_rush_rep" && String(e.event.payload.actors[0]) === off).at(-1);
        const repMargin = rep?.event.type === "CHECK" ? rep.event.payload.margin : undefined;
        expect(repMargin, p.where).toBeDefined();
        expect(check.payload.margin, p.where).toBe(repMargin);
        const beatTick = beatTickOf(p.arm.tunables, breakingTimeSeconds(p.arm.tunables.passRush.beatClock!, repMargin!, check.payload.roll.raw));
        expect(beatTick, p.where).toBeDefined();
        expect(travelling.tick, p.where).toBe(beatTick);
        expect(s.at.tick!, p.where).toBeLessThan(beatTick!);
        // The owed rule was asked with that beat tick, off a bull rush, and owed him the push.
        expect(owed, p.where).toEqual({ approach: "PUSH", slideTick: s.at.tick, beatTick, result: true });
        beatsChecked += 1;
        // The guard against a rewritten CHECK: the play without the slide wrote the very same one.
        const { state, calls } = p.build();
        const declared = withDeclaredAlignments(state, calls, p.arm.base);
        const without = beats(simulatePassPlayWith(state, declared, p.seed, p.arm.base, { petitions: GRANTED_S7, step7Recorder: recorder7() }).events);
        if (without.length === 1) {
          expect(without[0]!.event, p.where).toEqual(mine[0]!.event);
          compared += 1;
        }
      }
    }
    // MEASURED on these seeds and the bull rusher's 400 (2026-12-03, half-checks-again's third run,
    // logs/part-half-checks-again/third/slide-a2.log): 41 alarms before their man's threat, a slide offered at each;
    // 3 slides off a man with no live record, each asking the owed rule; 3 served at his creation, all 3 beat
    // CHECKs recomputed and compared with the play without the slide.
    expect(pushAlarms).toBeGreaterThan(0);
    expect(offeredBefore).toBeGreaterThan(0);
    expect(asked).toBeGreaterThan(0);
    expect(served).toBeGreaterThan(0);
    expect(compared).toBeGreaterThan(0);
    expect(beatsChecked).toBe(served);
  });

  it("the clean slide: its :clean pick ranks MOVE as the slide (rankCleanSlide), its decision is off no man, and it restarts his reads and bumps the windows as a clean climb does", () => {
    let clean = 0;
    for (const p of corpus()) {
      for (const s of slidesOf(p)) {
        const pick = pickBefore(p.events, s.at)!;
        if (!pick.label.endsWith(":clean")) continue;
        const seen = p.seq.find((x) => x.kind === "pick" && x.label === pick.label);
        expect(seen?.urgency, p.where).toBe(0);
        expect(seen?.ranked?.map((r) => r.response).filter((r) => r !== "ESCAPE"), p.where).toEqual(["SLIDE_POCKET"]);
        // Its restart: one resetAfterMove on the slide's tick, and the window bump read there.
        expect(p.resets.filter((r) => near(r.tick, s.at.tick!)).length, p.where).toBe(1);
        expect(p.bumps.some((b) => near(b.tick, s.at.tick!)), p.where).toBe(true);
        // His next progression read, if any, is his first read.
        const start = p.events.find((e) => e.event.type === "PLAY_START");
        const first = (start?.event.payload as { offense: { readOrder: string[] } }).offense.readOrder[0];
        const ticks = ticksOf(p.events);
        const progression = (e: MatchEventEnvelope): boolean => e.event.type === "QB_READ" && /:r\d+:/.test((e.event.payload as { varianceRoll: { rngLabel: string } }).varianceRoll.rngLabel);
        const next = p.events.find((e, i) => progression(e) && ticks[i]! > s.at.tick!);
        if (next !== undefined) expect(String((next.event.payload as { target: string }).target), p.where).toBe(first);
        clean += 1;
      }
      // No restart without a clean move: every resetAfterMove follows a clean STEP_UP or a clean slide.
      for (const r of p.resets) {
        const onTick = p.seq.filter((x) => x.kind === "pick" && (x.label ?? "").endsWith(`t${r.tick.toFixed(1)}:clean`));
        expect(onTick.map((x) => x.response).some((x) => x === "STEP_UP" || x === "SLIDE_POCKET"), p.where).toBe(true);
      }
    }
    // MEASURED on these seeds (part-2.5.md): 86 clean slides.
    expect(clean).toBeGreaterThan(0);
  });

  it("J4 alone: must act's list is today's with SLIDE_POCKET at 55 - 2 x urgency when one is open off a PUSH or THROUGH setter with the climb lane shut, today's pick otherwise; a play that offers it at no pick is H0's play", () => {
    let offered = 0;
    let same = 0;
    for (const p of corpus()) {
      if (p.arm.kind !== "J4") continue;
      const picks = p.seq.filter((x) => x.kind === "pick" && (x.label ?? "").endsWith(":movement"));
      for (const x of picks) {
        const slide = x.ranked?.find((r) => r.response === "SLIDE_POCKET");
        if (slide === undefined) continue;
        expect(slide.appeal, p.where).toBe(55 - 2 * x.urgency!);
        expect(x.ranked?.some((r) => r.response === "STEP_UP"), p.where).toBe(false);
        offered += 1;
      }
      for (const s of slidesOf(p)) {
        const setter = p.seq.filter((x) => x.kind === "setter" && near(x.tick!, s.at.tick!)).at(-1);
        if (setter?.rusher === undefined || pickBefore(p.events, s.at)!.label.endsWith(":clean")) continue;
        expect(["PUSH", "THROUGH"], p.where).toContain(setter.approach);
      }
      const anySlide = p.seq.some((x) => x.kind === "pick" && x.ranked?.some((r) => r.response === "SLIDE_POCKET") === true);
      if (!anySlide) {
        const { state, calls } = p.build();
        const declared = withDeclaredAlignments(state, calls, p.arm.tunables);
        expect(JSON.stringify(p.events), p.where).toBe(JSON.stringify(simulatePassPlay(state, declared, p.seed, p.arm.base).events));
        same += 1;
      }
    }
    // MEASURED on these seeds (part-2.5.md): 50 must-act picks offered a slide; 1,574 plays offered none and
    // played their base's stream.
    expect(offered).toBeGreaterThan(5);
    expect(same).toBeGreaterThan(50);
  });

  it("D15's tie in play: under the tieBreak leaf every slide and every escape reads the play's one tie, read from the card: its slide side as run (after a made adjustment, as the pickups read it; none with no slide protection) and his first read's route side; pocket-1.s6 and the part-alone arms carry none, so parity decides their ties", () => {
    /** The play's tie as the card gives it: the pickups' slide side, and the side his first read's route breaks to. */
    const fromCard = (p: Played): BreakTie => {
      // The pickups are rolled once a play, on the protection as run.
      expect(p.pickups.length, p.where).toBe(1);
      return { slideSide: p.pickups[0]!.slideSide, firstReadSide: firstReadSideOf(p.arm.tunables, p.events) };
    };
    const rules = { tie: new Map<string, number>(), none: new Map<string, number>() };
    for (const p of corpus()) {
      if (p.arm.kind === "TIE") {
        const tie = fromCard(p);
        for (const b of p.breaks) {
          expect(b.facts.tie, p.where).toEqual(tie);
          if (b.result.rule === "PARITY") {
            expect(b.facts.tie?.slideSide, p.where).toBeUndefined();
            expect(b.facts.tie?.firstReadSide, p.where).toBeUndefined();
          }
          rules.tie.set(b.result.rule, (rules.tie.get(b.result.rule) ?? 0) + 1);
        }
      } else {
        for (const b of p.breaks) {
          expect(b.facts.tie, p.where).toBeUndefined();
          rules.none.set(b.result.rule, (rules.none.get(b.result.rule) ?? 0) + 1);
        }
      }
    }
    // MEASURED on these seeds (part-2.5.md): with the tie 162 PARITY, 18 FIRST_READ, 137 SET_OFF; without it
    // 1,472 PARITY, 629 SET_OFF.
    // MEASURED again (2026-12-02, half-checks-again): with the tie 161 PARITY, 18 FIRST_READ, 137 SET_OFF;
    // without it 1,489 PARITY, 623 SET_OFF.
    expect((rules.tie.get("SLIDE_SIDE") ?? 0) + (rules.tie.get("FIRST_READ") ?? 0)).toBeGreaterThan(0);
    expect(rules.none.get("PARITY") ?? 0).toBeGreaterThan(0);
    // The slide cards and every mirrored card read their tie from their own card too (MEASURED, 2026-12-02,
    // half-checks-again: 500 breaks).
    let read = 0;
    for (const p of [...tiePlays().cards, ...tiePlays().pairs.map((x) => x.mirror)]) {
      const tie = fromCard(p);
      for (const b of p.breaks) expect(b.facts.tie, p.where).toEqual(tie);
      read += p.breaks.length;
    }
    expect(read).toBeGreaterThan(0);
    // pocket-1.s6's own tree and a part-alone arm (J3) read no tie either.
    for (const t of [S7_TUNABLES, J3_TUNABLES]) {
      for (let i = 0; i < 20; i++) {
        H.breaks.length = 0;
        const { state, calls } = buildScenario();
        const pictured = withPicture(state, calls);
        simulatePassPlayWith(state, withDeclaredAlignments(state, pictured, t), `slide-s6-${i}`, t, { petitions: GRANTED_S7, step7Recorder: recorder7() });
        for (const b of H.breaks as BreakCall[]) expect(b.facts.tie).toBeUndefined();
      }
    }
  });

  it("D15's tie on cards with a slide protection: the tie's slide side is the card's as run, the side a made adjustment checks it to (a slide called right and checked left), and SLIDE_SIDE decides ties in play toward the side as run", () => {
    const moved = { breaks: 0, plays: 0 };
    let asCalled = 0;
    let decided = 0;
    for (const p of tiePlays().cards) {
      const scheme = p.build().calls.offense.protectionScheme;
      const called = scheme?.kind === "SLIDE" ? scheme.slideSide : undefined;
      expect(called, p.where).toBeDefined();
      const run = p.pickups[0]?.slideSide;
      expect(run, p.where).toBeDefined();
      if (run === called) asCalled += 1;
      else {
        moved.plays += 1;
        moved.breaks += p.breaks.length;
      }
      for (const b of p.breaks) {
        expect(b.facts.tie?.slideSide, p.where).toBe(run);
        if (b.result.rule !== "SLIDE_SIDE") continue;
        expect(b.result.side, p.where).toBe(run);
        decided += 1;
      }
    }
    // MEASURED on these seeds (2026-12-02, half-checks-again, logs/part-half-checks-again/item14-slide-2.log):
    // 34 plays checked to the other side (36 breaks read the moved side), 86 run as called; SLIDE_SIDE decided
    // 24 ties. None on a checked card, the 34 checked plays all the first card's and the 24 ties all the
    // second's: INFERRED from the code, not split in the log (the check counts only the slide set's sided
    // extras, and the second card's one extra states no side, so no side holds a strict majority,
    // pressureRead.ts:262-264; its named men, de1 on the left and dt1 on the right, stand one a side, so FEWER
    // ties there, outs.ts:358-362; the first card's men stand 3 on the left to 1 on the right, so FEWER, or an
    // earlier rule, decides before SLIDE_SIDE there, outs.ts:358-363).
    expect(moved.plays).toBeGreaterThan(0);
    expect(moved.breaks).toBeGreaterThan(0);
    expect(asCalled).toBeGreaterThan(0);
    expect(decided).toBeGreaterThan(0);
  });

  it("D15's tie on the mirrored card (every side and lane on the card swapped, the snap picture reflected): the tie and the card's sides swap, a SLIDE_SIDE, FIRST_READ, SET_OFF, NEAREST or FEWER side swaps and a parity side does not; until a parity break the play is the card's with its sides swapped, and with none the whole stream and every record are", () => {
    const flip = (s: RunSide | undefined): RunSide | undefined => (s === undefined ? undefined : AWAY[s]);
    const swapped = (x: unknown): string => JSON.stringify(x).replace(/"(LEFT|RIGHT|LW|RW|LH|RH)"/g, (_m, k: string) => `"${SWAPPED[k]!}"`);
    const rules = new Map<string, number>();
    let whole = 0;
    let cut = 0;
    for (const { card: a, mirror: b } of tiePlays().pairs) {
      expect(b.pickups[0]?.slideSide, b.where).toBe(flip(a.pickups[0]?.slideSide));
      let parity = false;
      for (const [i, x] of a.breaks.entries()) {
        const y = b.breaks[i];
        expect(y, `${b.where} break ${i}`).toBeDefined();
        if (y === undefined) break;
        expect(y.facts.tie, b.where).toEqual({ slideSide: flip(x.facts.tie?.slideSide), firstReadSide: flip(x.facts.tie?.firstReadSide) });
        expect([...y.facts.sides], b.where).toEqual([...x.facts.sides].map(([k, v]) => [k, flip(v)]));
        expect(y.result.rule, b.where).toBe(x.result.rule);
        rules.set(x.result.rule, (rules.get(x.result.rule) ?? 0) + 1);
        if (x.result.rule === "PARITY") {
          // Parity reads the pick's face, not the card: the same side on both, so the plays may part here.
          expect(y.result.side, b.where).toBe(x.result.side);
          parity = true;
          break;
        }
        expect(y.result.side, b.where).toBe(AWAY[x.result.side]);
      }
      if (parity) {
        cut += 1;
        continue;
      }
      expect(b.breaks.length, b.where).toBe(a.breaks.length);
      expect(sidesSwapped(b.events), b.where).toEqual(a.events.slice(1).map((e) => JSON.stringify(e)));
      expect(b.records.map(swapped), b.where).toEqual(a.records.map((r) => JSON.stringify(r)));
      whole += 1;
    }
    // MEASURED on these seeds (2026-12-02, half-checks-again): 960 pairs; before a play's first parity break 204
    // SET_OFF, 24 SLIDE_SIDE, 18 FIRST_READ and 1 NEAREST sides swapped and 110 PARITY sides kept; 850 plays
    // swapped whole, 110 cut at a parity break.
    expect(rules.get("SLIDE_SIDE") ?? 0).toBeGreaterThan(0);
    expect(rules.get("FIRST_READ") ?? 0).toBeGreaterThan(0);
    expect(rules.get("PARITY") ?? 0).toBeGreaterThan(0);
    expect(whole).toBeGreaterThan(0);
    expect(cut).toBeGreaterThan(0);
  });

  it("the gate: with P14 out a slide tree is refused before the first die; granted with no recorder, a SLIDE_POCKET decision is refused by name", () => {
    const { state, calls } = buildScenario();
    const pictured = withPicture(state, calls);
    for (const t of [J4_TUNABLES, J2RW_TUNABLES]) {
      expect(() => simulatePassPlayWith(state, pictured, "gate", t, { petitions: { ...GRANTED_S7, P14: false }, step7Recorder: recorder7() })).toThrow(
        "the slide (pocket.sight.slide) is refused until petition P14 is in contracts",
      );
      expect(() => simulatePassPlay(state, pictured, "gate", t)).toThrow(/refused until petition P1[345] is in contracts/);
    }
    const p = corpus().find((x) => x.arm.kind === "J4" && x.slides.length > 0)!;
    expect(p).toBeDefined();
    const built = p.build();
    const declared = withDeclaredAlignments(built.state, built.calls, p.arm.tunables);
    const play = (): unknown => simulatePassPlayWith(built.state, declared, p.seed, p.arm.tunables, { petitions: GRANTED_S7 });
    expect(play).toThrow(PetitionNotInContractsError);
    expect(play).toThrow("QB_DECISION SLIDE_POCKET cannot be written: petition P14 is not in contracts");
  });

  it("the same stream and the same records twice (rule 4)", () => {
    for (const arm of ARMS) {
      for (const [fixture, build] of arm.fixtures.slice(0, 4)) {
        for (const seed of ["twice-a", "twice-b"]) {
          const a = played(arm, fixture, build, seed);
          const b = played(arm, fixture, build, seed);
          expect(JSON.stringify(b.events), a.where).toBe(JSON.stringify(a.events));
          expect(JSON.stringify(b.records), a.where).toBe(JSON.stringify(a.records));
        }
      }
    }
  });
});
