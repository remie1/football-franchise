/**
 * ADR-089 step 7, PART 2.4 (step-7 plan §2.4; ADR:834 as changed at ADR:3038, :860; AM-20 `sidestep`
 * and `approachTables`; R18; P15; contracts-guardian's F-04 in check2/guardian3.md): SIDESTEP, "MAKE
 * HIM MISS", behind `pocket.sight` with the sidestep (arm J3, SIDESTEP alone; the alarm's SIDESTEP rows
 * on a test block, `SIGHT_J2S`, until the slide lands; the sidestep under the looks for the `:return`).
 *
 * 1. Its parts, as pure arithmetic: the window (`sidestepOpen`: once a play, never on a contested tick,
 *    FREE, ARC or THROUGH, registered EARLY, 0 < r10 <= 10); the delay by speed (`dodgeDelaySeconds`:
 *    it never falls as speed rises, AM-20 `probes`, on the half-second grid); must act's list with
 *    SIDESTEP (`rankWithSidestep`: base 40, no rating term, slope 0, a tie after today's three and
 *    before THROWAWAY); the tables' SIDESTEP rows (only against an eligible man, ARC's only with the
 *    climb lane shut); the contest (`dodgeContest`: its terms, its boundary, no tilt, the won share
 *    65.14% at ratings 60 over every face pair (INFERRED: every face pair counted, as :581-585 does));
 *    a dodged man's contact class (BEHIND).
 * 2. In play, read off the stream and the step-7 recorder, the book and the picks through pass-through
 *    spies (nothing changed): `proof:sidestep-eligibility` (every SIDESTEP against a registered EARLY
 *    FREE, ARC or THROUGH man within 1.0 s, once a play, never after a contest on its tick); the
 *    QB_DECISION SIDESTEP and then the `:dodge` CHECK (its margin the rusher's total less the
 *    quarterback's, testing agility and awareness); whom it is against (must act's setter, the alarm's
 *    own man); the offer both ways (at every must act or alarm pick, SIDESTEP is offered exactly when
 *    the window is open against the pick's man; R3's window-1); a win (DELAYED by the speed's delay
 *    naming the `:dodge` CHECK, no QB_HIT, not a shed, BEHIND at his later contact, unregistered and
 *    looked for again with `:return`, or not when he had a look on that tick or the delay retired him
 *    past the clock); a man he dodged comes from BEHIND at the climb lane at every later pick that reads
 *    him, a table's at must act or at an alarm too (the lane the table read, STEP_UP offered and
 *    ESCAPE's lane bonus as the lane says; one fixture play holds the alarm's own list; ADR-089 step 7
 *    plan §2.6, the side review's outcomes-2) and at a caught escape (one fixture play; outcomes-3);
 *    F-04's two readings; a loss (ARRIVED at the dodge tick before the `:contest`, contact on that tick
 *    with no contact choice, M6's contact man the QB_HIT's); J3 is H0 until a SIDESTEP is offered, and
 *    where one is, today's list (THROWAWAY with it when offered) keeps its appeals and order at the
 *    tick's own urgency (R3's window-2); the gate, the contact block, the renderer and the same stream
 *    twice (rule 4).
 *
 * Ratings are named by registry id (agility, awareness, speed). The counts each test asserts a floor
 * for are MEASURED on these seeds when the test was written (the stage notes, part-2.4.md and, for the
 * climb lane, the caught escape and the missing `:return`, part-2.6.md, give them); a line that gives a
 * date was measured again then, once the bull rush was played once a round, not twice.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the parts, in the order it asked (pass-through spies; nothing changed). */
const H = vi.hoisted(() => ({
  seq: [] as unknown[],
  books: [] as unknown[],
  /** The play's card rushers, whom the spies read the book for. */
  men: [] as string[],
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const pm = await import("../src/resolve/pocketMovement.js");
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => {
    const book = new real.SightBook(args);
    H.books.push(book);
    return book;
  });
  /** What the play's book says of each card rusher now: registered now, and his grade. */
  const view = (): Record<string, { readonly sees: boolean; readonly grade: string | undefined }> => {
    const book = H.books.at(-1) as InstanceType<typeof real.SightBook> | undefined;
    return Object.fromEntries(
      H.men.map((m) => {
        const id = m as import("@ff/contracts").PlayerId;
        return [m, { sees: book?.sees(id) ?? false, grade: book?.gradeOf(id) }];
      }),
    );
  };
  return {
    ...real,
    SightBook,
    mustActSetter: vi.fn((...a: Parameters<typeof real.mustActSetter>) => {
      const result = real.mustActSetter(...a);
      H.seq.push({
        kind: "setter",
        tick: a[2],
        rusher: result === undefined ? undefined : String(result.rusher),
        // His record as must act read it, and the book's word on every man then (the two-way offer test).
        ...(result === undefined ? {} : { etaTick: result.etaTick, approach: (result as { readonly approach?: unknown }).approach }),
        view: view(),
      });
      return result;
    }),
    // A table pick (the alarm's, or must act's where a table applies) reads the climb lane here, not
    // through rankResponses: what it read, what it offered, and the book's word on every man then. Its
    // tick and whether it is an alarm's are the next pick's (`played`).
    rankApproachTable: vi.fn((args: Parameters<typeof real.rankApproachTable>[0]) => {
      const result = real.rankApproachTable(args);
      const escapeRow = args.table.find((r) => r.option === "ESCAPE");
      const escape = result.find((r) => r.response === "ESCAPE");
      H.seq.push({
        kind: "lane",
        table: args.table.map((r) => r.option),
        climbLane: String(args.climbLane),
        stepUpsUsed: args.stepUpsUsed,
        threats: args.threats.map((t) => ({ rusher: String(t.rusher), approach: t.approach, alignment: t.alignment, behind: t.behind === true, etaTick: t.etaTick })),
        offered: result.map((r) => r.response),
        laneOpen: pm.climbLaneOpen(args.tunables, args.threats, args.stepUpsUsed, args.climbLane),
        // ESCAPE's appeal less its row's own: the lane's bonus, when it is shut.
        ...(escape === undefined || escapeRow === undefined ? {} : { escapeBonus: escape.appeal - pm.appealFrom(args.tunables, args.qb, escapeRow.appeal, args.urgency) }),
        view: view(),
      });
      return result;
    }),
  };
});
vi.mock("../src/resolve/pocketMovement.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/pocketMovement.js")>();
  const rt = await import("../src/resolve/rushThreat.js");
  /** What a pick's ranking read at the climb lane, and what it offered (the side review's outcomes-2). */
  const lane = (args: Parameters<typeof real.rankResponses>[0], ranked: readonly { readonly response: string }[]) => ({
    kind: "lane",
    tick: args.tick,
    climbLane: String(args.climbLane),
    stepUpsUsed: args.stepUpsUsed,
    threats: args.threats.map((t) => ({ rusher: String(t.rusher), approach: t.approach, alignment: t.alignment, behind: t.behind === true })),
    offered: ranked.map((r) => r.response),
  });
  return {
    ...real,
    rollRankedResponse: vi.fn((args: Parameters<typeof real.rollRankedResponse>[0]) => {
      const result = real.rollRankedResponse(args);
      H.seq.push({ kind: "pick", label: result.roll.rngLabel, urgency: args.urgency, ranked: args.ranked, response: result.response });
      return result;
    }),
    rankResponses: vi.fn((args: Parameters<typeof real.rankResponses>[0]) => {
      const result = real.rankResponses(args);
      // Today's ranking with its appeals and urgency, and the tick's own urgency (the nearest threat's
      // time to arrival), which a forced pick's appeals are computed at.
      H.seq.push({ ...lane(args, result.ranked), today: result.ranked, todayUrgency: result.urgency, ownUrgency: rt.urgencySteps(args.tunables, rt.minTimeToArrival(args.threats, args.tick)) });
      return result;
    }),
    resolvePocketMovement: vi.fn((args: Parameters<typeof real.resolvePocketMovement>[0]) => {
      // Today's pick ranks inside the module; the same ranking, read again (no die), is what it offered.
      H.seq.push(lane(args, real.rankResponses(args).ranked));
      const result = real.resolvePocketMovement(args);
      H.seq.push({ kind: "today", label: result.roll.rngLabel, response: result.response });
      return result;
    }),
  };
});

import { getAttr, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId, PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { renderPlay } from "../src/debug/renderPlay.js";
import { PetitionNotInContractsError } from "../src/events.js";
import type { Step7Recorder, ThreatApproach } from "../src/events.js";
import { simulatePassPlay } from "../src/index.js";
import { fromOf } from "../src/resolve/approach.js";
import { contactFrom, dodgeContest } from "../src/resolve/contact.js";
import { appealFrom } from "../src/resolve/pocketMovement.js";
import type { ClimbLaneThreat, ResponseAppeal } from "../src/resolve/pocketMovement.js";
import { caughtFactsOf } from "../src/sim/outs.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { dodgeDelaySeconds, rankApproachTable, rankWithSidestep, sidestepOpen } from "../src/sim/sight.js";
import type { SightBook, SightGrade, SightView } from "../src/sim/sight.js";
import type { AlarmTableEntry, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls, RushAlignment } from "../src/types.js";
import { buildScenario, makePlayer } from "./fixtures.js";
import { PASS_FIXTURES, buildBullRushScenario } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { OUTS_OFF, withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_FILED,
  ALARM_TABLES_J2S,
  GRANTED_S7,
  J2SW_TUNABLES,
  J2S_TUNABLES,
  J2W_TUNABLES,
  J2_TUNABLES,
  J3W_TUNABLES,
  J3_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7W_TUNABLES,
  S7_TUNABLES,
  SIDESTEP_FILED,
  SIGHT_LOOKS,
  recorder7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  H.seq.length = 0;
  H.books.length = 0;
});

// --- the corpus ---------------------------------------------------------------------------------------

type Fixtures = readonly (readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }])[];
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
    "front +2",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
  [
    "front +2, a stunt",
    () => {
      const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: playerId("dt1"), looper: playerId("de1"), complexity: "T_E" }] });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];
/** Shape S with the push window (no picture): the pass fixtures, which end with the bull rusher. */
const S_FIXTURES: Fixtures = PASS_FIXTURES;

/** The sidestep under the looks on H0's tree (a test block, no arm): a won dodge's `:return` look is a record. */
const LS_TUNABLES: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: LOOKS_FILED, sidestep: SIDESTEP_FILED } });

interface Arm {
  readonly name: string;
  readonly tunables: Tunables;
  /** The same tree without the sidestep. */
  readonly base: Tunables;
  readonly fixtures: Fixtures;
  readonly kind: "J3" | "ALARM" | "LOOKS";
}
const ARMS: readonly Arm[] = [
  { name: "J3 on H0's tree", tunables: J3_TUNABLES, base: S7_TUNABLES, fixtures: H0_FIXTURES, kind: "J3" },
  { name: "J3's block on shape S", tunables: J3W_TUNABLES, base: S7W_TUNABLES, fixtures: S_FIXTURES, kind: "J3" },
  { name: "the alarm's SIDESTEP rows on H0's tree", tunables: J2S_TUNABLES, base: J2_TUNABLES, fixtures: H0_FIXTURES, kind: "ALARM" },
  { name: "the alarm's SIDESTEP rows on shape S", tunables: J2SW_TUNABLES, base: J2W_TUNABLES, fixtures: S_FIXTURES, kind: "ALARM" },
  {
    name: "the sidestep under the looks on H0's tree",
    tunables: LS_TUNABLES,
    base: withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS }),
    fixtures: H0_FIXTURES,
    kind: "LOOKS",
  },
];
const SEEDS = 40;

/** What the book said of a man at a moment: registered now, and his grade. */
interface ManSeen {
  readonly sees: boolean;
  readonly grade: SightGrade | undefined;
}
interface Seen {
  readonly kind: string;
  readonly label?: string;
  readonly tick?: number;
  readonly rusher?: string;
  readonly urgency?: number;
  readonly ranked?: readonly { readonly response: string; readonly appeal: number }[];
  readonly response?: string;
  /** A "lane" entry: the climb lane rule the ranking read, the step-ups used, its threats (a man he dodged marked behind) and what it offered. */
  readonly climbLane?: string;
  readonly stepUpsUsed?: number;
  readonly threats?: readonly { readonly rusher: string; readonly approach: ThreatApproach | undefined; readonly alignment: RushAlignment; readonly behind: boolean; readonly etaTick?: number }[];
  readonly offered?: readonly string[];
  /** A table pick's "lane" entry: the table's options in its order, the lane as it read it, ESCAPE's lane bonus, and whether it is an alarm's. */
  readonly table?: readonly string[];
  readonly laneOpen?: boolean;
  readonly escapeBonus?: number;
  readonly atAlarm?: boolean;
  /** A today's-list "lane" entry: its ranking, the urgency it was computed at, and the tick's own urgency. */
  readonly today?: readonly { readonly response: string; readonly appeal: number }[];
  readonly todayUrgency?: number;
  readonly ownUrgency?: number;
  /** A "setter" entry: his record as must act read it. */
  readonly etaTick?: number;
  readonly approach?: ThreatApproach;
  /** At a "setter" or table entry: the book's word on every card rusher then. */
  readonly view?: Readonly<Record<string, { readonly sees: boolean; readonly grade: string | undefined }>>;
}
interface Played {
  readonly arm: Arm;
  readonly where: string;
  readonly seed: string;
  readonly state: MatchGameState;
  readonly calls: PlayCalls;
  readonly events: readonly MatchEventEnvelope[];
  readonly records: readonly Step7Record[];
  /** At each SIDESTEP decision, what the book said of every card rusher. */
  readonly atDecision: readonly ReadonlyMap<string, ManSeen>[];
  /** At each `:return` look's record, whether the book saw him then. */
  readonly atReturn: readonly { readonly label: string; readonly sees: boolean }[];
  readonly seq: readonly Seen[];
}

/** One play under step 7's petitions, its alignments declared, with the book read at each SIDESTEP decision and `:return` look. */
function played(arm: Arm, fixture: string, build: () => { readonly state: MatchGameState; readonly calls: PlayCalls }, seed: string): Played {
  H.seq.length = 0;
  H.books.length = 0;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, arm.tunables);
  const men = declared.defense.rush.map((r) => r.rusher);
  H.men = men.map(String);
  const r = recorder7();
  const atDecision: ReadonlyMap<string, ManSeen>[] = [];
  const atReturn: { label: string; sees: boolean }[] = [];
  const book = (): SightBook => H.books.at(-1) as SightBook;
  const recorder: Step7Recorder = {
    ...r,
    decision: (payload, at) => {
      r.decision(payload, at);
      atDecision.push(new Map(men.map((m) => [String(m), { sees: book().sees(m), grade: book().gradeOf(m) }])));
    },
    pocketSense: (payload, at) => {
      r.pocketSense(payload, at);
      if (payload.roll.rngLabel.endsWith(":return")) atReturn.push({ label: payload.roll.rngLabel, sees: book().sees(payload.actors[1]!) });
    },
  };
  const { events } = simulatePassPlayWith(state, declared, seed, arm.tunables, { petitions: GRANTED_S7, step7Recorder: recorder });
  return { arm, where: `${arm.name} ${fixture} ${seed}`, seed, state, calls: declared, events, records: [...r.records], atDecision, atReturn, seq: withTablePicks(H.seq as Seen[]) };
}

/**
 * A table entry carries no tick (rankApproachTable is told none): it is the pick's right after it,
 * whose die the table is ranked for (`movement/t<tick>/<rusher>:alarm` at an alarm,
 * `movement/t<tick>:movement` at must act), and an alarm's when that label ends `:alarm`.
 */
function withTablePicks(seq: readonly Seen[]): Seen[] {
  return seq.map((s, k) => {
    if (s.kind !== "lane" || s.table === undefined) return s;
    const pick = seq[k + 1];
    const at = /\/movement\/t(\d+\.\d)(?:\/[^/:]+)?:(alarm|movement)$/.exec(pick?.kind === "pick" ? (pick.label ?? "") : "");
    if (at === null) throw new Error(`a table entry with no pick right after it: ${pick?.label ?? pick?.kind ?? "none"}`);
    return { ...s, tick: Number(at[1]), atAlarm: at[2] === "alarm" };
  });
}

let corpusCache: readonly Played[] | undefined;
/** Every arm's plays, once (2,840 plays: SEEDS, 40 a fixture, CHOSEN; the plays INFERRED by arithmetic). */
function corpus(): readonly Played[] {
  corpusCache ??= ARMS.flatMap((arm) => arm.fixtures.flatMap(([fixture, build]) => Array.from({ length: SEEDS }, (_, i) => played(arm, fixture, build, `sidestep-${i}`))));
  return corpusCache;
}

// --- reading the stream -------------------------------------------------------------------------------

/** Each event's tick (an event without one stands on the last TICK's). */
function ticksOf(events: readonly MatchEventEnvelope[]): number[] {
  let tick = 0;
  return events.map((e) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    return (e.event as { tick?: number }).tick ?? tick;
  });
}

interface Dodge {
  readonly index: number;
  readonly seq: number;
  readonly tick: number;
  readonly rusher: string;
  readonly qb: string;
  readonly label: string;
  readonly qbLabel: string;
  readonly band: string;
  readonly margin: number;
  readonly target: number | undefined;
  /** The two faces' totals (the rusher's, the quarterback's) and the ratings the CHECK says it tests. */
  readonly totals: readonly [number, number | undefined];
  readonly testsAttrs: readonly unknown[] | undefined;
}
const DODGE = /\/rush\/t(\d+\.\d)\/([^/:]+):dodge$/;

/** Every `:dodge` CHECK of the play, in stream order. */
function dodgesOf(events: readonly MatchEventEnvelope[]): Dodge[] {
  const ticks = ticksOf(events);
  return events.flatMap((e, index) => {
    if (e.event.type !== "CHECK" || e.event.payload.checkKind !== "arrival_contest") return [];
    const p = e.event.payload;
    if (p.roll === undefined || !DODGE.test(p.roll.rngLabel)) return [];
    return [
      {
        index,
        seq: e.seq,
        tick: ticks[index]!,
        rusher: String(p.actors[0]),
        qb: String(p.actors[1]),
        label: p.roll.rngLabel,
        qbLabel: p.opposedRoll?.rngLabel ?? "",
        band: String(p.band),
        margin: p.margin ?? Number.NaN,
        target: p.target,
        totals: [p.roll.total, p.opposedRoll?.total],
        testsAttrs: p.testsAttrs,
      },
    ];
  });
}

interface Publication {
  readonly index: number;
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
/** His last publication before `index`: his record as it stood. */
const lastBefore = (events: readonly MatchEventEnvelope[], index: number, rusher: string): Publication | undefined =>
  publicationsOf(events)
    .filter((p) => p.index < index && p.rusher === rusher)
    .at(-1);

/** The contests of the play (the dodge's excluded), with their ticks. */
function contestsOf(events: readonly MatchEventEnvelope[]): { readonly index: number; readonly tick: number; readonly rusher: string; readonly label: string }[] {
  const ticks = ticksOf(events);
  return events.flatMap((e, index) =>
    e.event.type === "CHECK" && e.event.payload.checkKind === "arrival_contest" && e.event.payload.roll !== undefined && !DODGE.test(e.event.payload.roll.rngLabel)
      ? [{ index, tick: ticks[index]!, rusher: String(e.event.payload.actors[0]), label: e.event.payload.roll.rngLabel }]
      : [],
  );
}

const QB = buildScenario().state.players["qb1"]!;
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

// --- 1. the parts ---------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.4: the sidestep's parts, as pure arithmetic", () => {
  const view = (grade: SightGrade | undefined, sees = true): SightView => ({ sees: () => sees, gradeOf: () => grade });
  const open = (over: Partial<Parameters<typeof sidestepOpen>[0]> & { readonly approach?: ThreatApproach | undefined; readonly etaTick?: number }): boolean =>
    sidestepOpen({
      sidestep: SIDESTEP_FILED,
      sight: over.sight ?? view("EARLY"),
      threat: { rusher: playerId("de1"), etaTick: over.etaTick ?? 2.0, ...("approach" in over ? (over.approach === undefined ? {} : { approach: over.approach }) : { approach: "FREE" as const }) },
      tick: over.tick ?? 1.0,
      used: over.used ?? false,
      contested: over.contested ?? false,
    });

  it("sidestepOpen: once a play, never on a contested tick, against a FREE, ARC or THROUGH man he has registered EARLY, with 0 < r10 <= 10 on his true time (proof:sidestep-eligibility's rule)", () => {
    expect(open({})).toBe(true);
    for (const approach of ["FREE", "ARC", "THROUGH"] as const) expect(open({ approach }), approach).toBe(true);
    // A PUSH man is in his block; a threat with no approach is no pocket-1 threat.
    expect(open({ approach: "PUSH" })).toBe(false);
    expect(open({ approach: undefined })).toBe(false);
    // Registered EARLY now: not seen (never registered, or come round behind), LATE, or no grade yet.
    expect(open({ sight: view("EARLY", false) })).toBe(false);
    expect(open({ sight: view("LATE") })).toBe(false);
    expect(open({ sight: view(undefined) })).toBe(false);
    // The window, in whole tenths: 1.0 s or less and not yet there.
    expect(open({ etaTick: 2.0, tick: 1.0 })).toBe(true);
    expect(open({ etaTick: 2.1, tick: 1.0 })).toBe(false);
    expect(open({ etaTick: 1.1, tick: 1.0 })).toBe(true);
    expect(open({ etaTick: 1.0, tick: 1.0 })).toBe(false);
    expect(open({ etaTick: 0.5, tick: 1.0 })).toBe(false);
    // Floating error in a time held to tenths moves no edge.
    expect(open({ etaTick: 0.1 + 0.2 + 1.7, tick: 1.0 })).toBe(true);
    // Once a play; never after a contest drawn on its tick.
    expect(open({ used: true })).toBe(false);
    expect(open({ contested: true })).toBe(false);
  });

  it("dodgeDelaySeconds: 0.5 + max(0, (speed - 50)/50) s rounded up to the half-second grid; it never falls as speed rises (AM-20 probes)", () => {
    let last = 0;
    for (let speed = 0; speed <= 100; speed++) {
      const d = dodgeDelaySeconds(SIDESTEP_FILED, speed, 0.5);
      expect(d, `speed ${speed}`).toBeGreaterThanOrEqual(last);
      expect(d, `speed ${speed}`).toBe(speed <= 50 ? 0.5 : speed <= 75 ? 1.0 : 1.5);
      expect(Number.isInteger(d * 2), `speed ${speed}`).toBe(true);
      // The formula's own value, rounded up to the grid (the float form, away from its edges).
      expect(d, `speed ${speed}`).toBe(Math.ceil((0.5 + Math.max(0, (speed - 50) / 50)) * 2 - 1e-9) / 2);
      last = d;
    }
    // On a finer grid it rounds up to that grid instead (the tick step is the grid).
    expect(dodgeDelaySeconds(SIDESTEP_FILED, 51, 0.1)).toBe(0.6);
    expect(dodgeDelaySeconds(SIDESTEP_FILED, 75, 0.1)).toBe(1.0);
    expect(dodgeDelaySeconds(SIDESTEP_FILED, 50, 0.1)).toBe(0.5);
  });

  it("rankWithSidestep: SIDESTEP at its own appeal (base 40, no rating term, slope 0) joins today's list; a tie keeps today's order with SIDESTEP after ESCAPE and before THROWAWAY", () => {
    // J3's appeal is 40 for any quarterback at any urgency.
    const passers: readonly PlayerState[] = [QB, makePlayer("qbx", "Low", "QB", { awareness: 20, decisionMaking: 20, poise: 20, agility: 20 }), makePlayer("qby", "High", "QB", { awareness: 95, decisionMaking: 95, poise: 95, agility: 95 })];
    for (const qb of passers) for (const urgency of [0, 1, 2, 3, 4]) expect(appealFrom(J3_TUNABLES, qb, SIDESTEP_FILED.appeal, urgency)).toBe(40);
    const today: ResponseAppeal[] = [
      { response: "STAND_IN", appeal: 40 },
      { response: "ESCAPE", appeal: 40 },
      { response: "THROWAWAY", appeal: 40 },
    ];
    expect(rankWithSidestep(today, 40).map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "SIDESTEP", "THROWAWAY"]);
    expect(rankWithSidestep(today, 41).map((r) => r.response)).toEqual(["SIDESTEP", "STAND_IN", "ESCAPE", "THROWAWAY"]);
    expect(rankWithSidestep(today, 39).map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "THROWAWAY", "SIDESTEP"]);
    const stepped: ResponseAppeal[] = [
      { response: "STEP_UP", appeal: 55 },
      { response: "STAND_IN", appeal: 40 },
    ];
    expect(rankWithSidestep(stepped, 40)).toEqual([
      { response: "STEP_UP", appeal: 55 },
      { response: "STAND_IN", appeal: 40 },
      { response: "SIDESTEP", appeal: 40 },
    ]);
    // Today's list is not changed in place.
    expect(today.map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "THROWAWAY"]);
  });

  it("the tables' SIDESTEP rows: only against a man he may sidestep (his approach the table's), ARC's only with the climb lane shut, at the row's base and slope 0", () => {
    const tableArgs = (table: readonly AlarmTableEntry[], over: { readonly stepUpsUsed?: number; readonly sidestepAgainst?: ThreatApproach; readonly urgency?: number; readonly threats?: readonly ClimbLaneThreat[] } = {}) => ({
      tunables: J2S_TUNABLES,
      qb: QB,
      table,
      urgency: over.urgency ?? 0,
      threats: over.threats ?? [],
      climbLane: "INTERIOR" as const,
      stepUpsUsed: over.stepUpsUsed ?? 0,
      throwawayAvailable: true,
      ...(over.sidestepAgainst === undefined ? {} : { sidestepAgainst: over.sidestepAgainst }),
    });
    const responses = (args: Parameters<typeof rankApproachTable>[0]): string[] => rankApproachTable(args).map((r) => r.response);
    const appealOf = (args: Parameters<typeof rankApproachTable>[0], response: string): number | undefined => rankApproachTable(args).find((r) => r.response === response)?.appeal;
    const shut = J2S_TUNABLES.pocketMovement.stepUp.maxPerPlay;
    // FREE: SIDESTEP 60 first at the alarm (urgency 0), and at must act's urgency too (slope 0).
    expect(responses(tableArgs(ALARM_TABLES_J2S.FREE, { sidestepAgainst: "FREE" }))[0]).toBe("SIDESTEP");
    for (const urgency of [0, 2, 4]) expect(appealOf(tableArgs(ALARM_TABLES_J2S.FREE, { sidestepAgainst: "FREE", urgency }), "SIDESTEP")).toBe(60);
    expect(responses(tableArgs(ALARM_TABLES_J2S.FREE))).not.toContain("SIDESTEP");
    // THROUGH: SIDESTEP 40 against an eligible man, none without one.
    expect(appealOf(tableArgs(ALARM_TABLES_J2S.THROUGH, { sidestepAgainst: "THROUGH" }), "SIDESTEP")).toBe(40);
    expect(responses(tableArgs(ALARM_TABLES_J2S.THROUGH))).not.toContain("SIDESTEP");
    // ARC: STEP_UP with the lane open and no SIDESTEP; SIDESTEP 40 with it shut (AM-20: "SIDESTEP 40 when the lane is shut").
    expect(responses(tableArgs(ALARM_TABLES_J2S.ARC, { sidestepAgainst: "ARC" }))).toContain("STEP_UP");
    expect(responses(tableArgs(ALARM_TABLES_J2S.ARC, { sidestepAgainst: "ARC" }))).not.toContain("SIDESTEP");
    expect(responses(tableArgs(ALARM_TABLES_J2S.ARC, { sidestepAgainst: "ARC", stepUpsUsed: shut }))).toContain("SIDESTEP");
    expect(responses(tableArgs(ALARM_TABLES_J2S.ARC, { sidestepAgainst: "ARC", stepUpsUsed: shut }))).not.toContain("STEP_UP");
    expect(appealOf(tableArgs(ALARM_TABLES_J2S.ARC, { sidestepAgainst: "ARC", stepUpsUsed: shut }), "SIDESTEP")).toBe(40);
    // A tie keeps the table's written order, and THROWAWAY (today's spec, in no table) comes after the rows it ties.
    const thrown = appealFrom(J2S_TUNABLES, QB, J2S_TUNABLES.pocketMovement.appeal.throwaway, 0);
    const flat = (option: AlarmTableEntry["option"]): AlarmTableEntry => ({ option, appeal: { base: thrown, terms: [], perUrgencyStep: 0 } });
    expect(responses(tableArgs([flat("HOLD"), flat("SIDESTEP"), flat("ESCAPE")], { sidestepAgainst: "FREE" }))).toEqual(["STAND_IN", "SIDESTEP", "ESCAPE", "THROWAWAY"]);
    expect(responses(tableArgs([flat("SIDESTEP"), flat("HOLD")], { sidestepAgainst: "THROUGH" }))).toEqual(["SIDESTEP", "STAND_IN", "THROWAWAY"]);
    // PUSH names no SIDESTEP (the dials refuse one there). Since 2.5 the filed tables' SLIDE_POCKET row is
    // offered only when the pass play says a slide is open (`slideOffered`), so the sidestep's rows read the same.
    expect(ALARM_TABLES_FILED.PUSH.map((r) => r.option)).not.toContain("SIDESTEP");
    expect(responses(tableArgs(ALARM_TABLES_FILED.THROUGH, { sidestepAgainst: "THROUGH" }))).not.toContain("SLIDE_POCKET");
    expect(appealOf(tableArgs(ALARM_TABLES_FILED.THROUGH, { sidestepAgainst: "THROUGH" }), "SIDESTEP")).toBe(40);
  });

  it("dodgeContest: the rusher's d100 + agility/5 against the quarterback's d100 + agility/5 + awareness/5, no tilt, RUSHER_CONNECTS at the boundary or more; at ratings 60 the quarterback wins 65.14% of the face pairs", () => {
    const rusher = makePlayer("de1", "Rusher", "DE", { agility: 60, speed: 90, tackling: 90, strength: 90 });
    const qb = makePlayer("qb1", "Passer", "QB", { agility: 60, awareness: 60, strength: 20, speed: 20 });
    const rolls = (r: number, q: number) => ({ rusher: r, quarterback: q, rngLabel: "g/rush/t1.0/de1:dodge", quarterbackRngLabel: "g/rush/t1.0/qb1:dodge:de1" });
    const one = dodgeContest(rusher, qb, rolls(50, 40), 5);
    expect(one.rusherRoll.modifiers.map((m) => [m.source, m.attr, m.value])).toEqual([["DE Agility", ATTR.agility, 12]]);
    expect(one.quarterbackRoll.modifiers.map((m) => [m.source, m.attr, m.value])).toEqual([
      ["QB Agility", ATTR.agility, 12],
      ["QB Awareness", ATTR.awareness, 12],
    ]);
    expect([one.rusherRoll.total, one.quarterbackRoll.total, one.margin, one.boundary]).toEqual([62, 64, -2, 5]);
    expect(one.band).toBe("QB_DODGES");
    expect(one.testsAttrs).toEqual([ATTR.agility, ATTR.awareness]);
    expect([one.rusherRoll.rngLabel, one.quarterbackRoll.rngLabel]).toEqual(["g/rush/t1.0/de1:dodge", "g/rush/t1.0/qb1:dodge:de1"]);
    // The boundary: 5 or more connects, 4 does not.
    expect(dodgeContest(rusher, qb, rolls(57, 40), 5).band).toBe("RUSHER_CONNECTS");
    expect(dodgeContest(rusher, qb, rolls(56, 40), 5).band).toBe("QB_DODGES");
    // Neither man's speed, tackling or strength enters (no tilt, no contact terms).
    const plain = makePlayer("de1", "Rusher", "DE", { agility: 60, speed: 10, tackling: 10, strength: 10 });
    expect(dodgeContest(plain, qb, rolls(50, 40), 5)).toEqual(one);
    // Every face pair at ratings 60: 3,486 of 10,000 connect (INFERRED: every pair counted; the assert at :584 holds it).
    let connects = 0;
    for (let r = 1; r <= 100; r++) for (let q = 1; q <= 100; q++) if (dodgeContest(rusher, qb, rolls(r, q), 5).band === "RUSHER_CONNECTS") connects += 1;
    expect(connects).toBe(3486);
    expect((10000 - connects) / 100).toBe(65.14);
    // The two faces never share a label.
    expect(() => dodgeContest(rusher, qb, { rusher: 1, quarterback: 1, rngLabel: "x", quarterbackRngLabel: "x" }, 5)).toThrow("a dodge's two faces share the label x");
  });

  it("contactFrom: a man he dodged comes from BEHIND, whatever his approach and alignment; the caught escape's live catcher too; left out, as before", () => {
    for (const approach of ["FREE", "ARC", "THROUGH", "PUSH"] as const) {
      for (const alignment of ["EDGE", "INTERIOR"] as const) {
        expect(contactFrom({ approach, alignment, liveAtStepUp: false, dodged: true })).toBe("BEHIND");
        expect(contactFrom({ approach, alignment, liveAtStepUp: false })).toBe(contactFrom({ approach, alignment, liveAtStepUp: false, dodged: false }));
      }
    }
    expect(contactFrom({ approach: "FREE", alignment: "EDGE", liveAtStepUp: false })).not.toBe("BEHIND");
    const threat = { rusher: playerId("de1"), alignment: "EDGE" as const, wonAtTick: 0, etaTick: 2, rollRef: "r", origin: "UNBLOCKED" as const, approach: "FREE" as const };
    const live = { kind: "LIVE" as const, threat, liveAtStepUp: false, onFreeRunClockAtSnap: false };
    expect(caughtFactsOf("SEEN", { ...live, dodged: true }).from).toBe("BEHIND");
    expect(caughtFactsOf("SEEN", live).from).toBe(contactFrom({ approach: "FREE", alignment: "EDGE", liveAtStepUp: false }));
  });
});

// --- 2. in play -----------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.4: SIDESTEP in play (J3, the alarm's rows, under the looks)", () => {
  it("proof:sidestep-eligibility: every SIDESTEP is against a man he has registered EARLY, FREE, ARC or THROUGH, within 1.0 s and not yet there, once a play, never after a contest on its tick", () => {
    const perArm = new Map<string, number>();
    for (const p of corpus()) {
      const dodges = dodgesOf(p.events);
      const decisions = p.records.filter((r) => r.kind === "decision" && r.payload.choice === "SIDESTEP");
      expect(decisions.length, p.where).toBe(dodges.length);
      expect(dodges.length, p.where).toBeLessThanOrEqual(1);
      const contests = contestsOf(p.events);
      dodges.forEach((d, k) => {
        expect(p.atDecision[k]?.get(d.rusher), p.where).toEqual({ sees: true, grade: "EARLY" });
        const record = lastBefore(p.events, d.index, d.rusher);
        expect(record, p.where).toBeDefined();
        expect(["FREE", "ARC", "THROUGH"], p.where).toContain(record!.approach);
        expect(["TRAVELLING", "DELAYED"], p.where).toContain(record!.state);
        const r10 = Math.round((record!.etaTick - d.tick) * 10);
        expect(r10 > 0 && r10 <= 10, `${p.where}: r10 ${r10}`).toBe(true);
        expect(contests.filter((c) => near(c.tick, d.tick) && c.index < d.index), p.where).toEqual([]);
        // No escape roll and no other pick's contest before it on its tick either.
        const before = p.events.slice(0, d.index).filter((e, i) => near(ticksOf(p.events)[i]!, d.tick) && e.event.type === "CHECK" && e.event.payload.checkKind === "scramble");
        expect(before, p.where).toEqual([]);
      });
      perArm.set(p.arm.name, (perArm.get(p.arm.name) ?? 0) + dodges.length);
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 122, 48, 20, 36 and
    // 122 dodges, arm by arm in ARMS's order.
    for (const arm of ARMS) expect(perArm.get(arm.name) ?? 0, arm.name).toBeGreaterThan(5);
  });

  it("each SIDESTEP is its QB_DECISION, on the recorder with no target, then its :dodge CHECK on the same tick, on the tick's rush fork: the rusher's label and the quarterback's beside it, its margin the rusher's total less the quarterback's, testing agility and awareness", () => {
    let n = 0;
    for (const p of corpus()) {
      const decisions = p.records.filter((r) => r.kind === "decision" && r.payload.choice === "SIDESTEP");
      dodgesOf(p.events).forEach((d, k) => {
        const decision = decisions[k]!;
        expect(decision.payload, p.where).toEqual({ choice: "SIDESTEP" });
        // The record stands just before the CHECK: the seq the CHECK took, and its tick.
        expect(decision.at, p.where).toEqual({ seq: d.seq, tick: d.tick });
        const prefix = d.label.slice(0, d.label.indexOf("/rush/"));
        expect(d.label, p.where).toBe(`${prefix}/rush/t${d.tick.toFixed(1)}/${d.rusher}:dodge`);
        expect(d.qbLabel, p.where).toBe(`${prefix}/rush/t${d.tick.toFixed(1)}/${d.qb}:dodge:${d.rusher}`);
        // The quarterback is the pick's own (the pocket_movement CHECK just before it).
        const pick = p.events[d.index - 1]!;
        expect(pick.event.type === "CHECK" ? pick.event.payload.actors.map(String) : [], p.where).toEqual([d.qb]);
        expect(d.target, p.where).toBe(SIDESTEP_FILED.boundary);
        expect(d.band, p.where).toBe(d.margin >= SIDESTEP_FILED.boundary ? "RUSHER_CONNECTS" : "QB_DODGES");
        // The CHECK is the contest's own (P15's doc): its margin is the rusher's total less the
        // quarterback's, and it tests agility and awareness, as dodgeContest's unit test holds.
        expect(d.totals[1], p.where).toBeDefined();
        expect(d.margin, p.where).toBe(d.totals[0] - d.totals[1]!);
        expect(d.testsAttrs, p.where).toEqual([ATTR.agility, ATTR.awareness]);
        // The rush dice of the play share the dodge's prefix.
        const rush = p.events.flatMap((e) => (e.event.type === "CHECK" && e.event.payload.roll?.rngLabel.includes("/rush/") === true ? [e.event.payload.roll.rngLabel] : []))[0];
        expect(rush?.slice(0, rush.indexOf("/rush/")), p.where).toBe(prefix);
        n += 1;
      });
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 348.
    expect(n).toBeGreaterThan(100);
  });

  it("whom it is against: at must act the man who set it (mustActSetter); at an alarm the alarm's own man, and the tick's alarms end with it", () => {
    let atMustAct = 0;
    let atAlarm = 0;
    for (const p of corpus()) {
      for (const d of dodgesOf(p.events)) {
        // The pick that chose it is the CHECK right before it.
        const pick = p.events[d.index - 1]!;
        expect(pick.event.type === "CHECK" && pick.event.payload.checkKind === "pocket_movement", p.where).toBe(true);
        if (pick.event.type !== "CHECK") continue;
        const label = pick.event.payload.roll?.rngLabel ?? "";
        const alarm = /\/movement\/t(\d+\.\d)\/([^/:]+):alarm$/.exec(label);
        if (alarm !== null) {
          expect(alarm[2], p.where).toBe(d.rusher);
          const later = p.events.slice(d.index + 1).filter((e, i) => near(ticksOf(p.events)[d.index + 1 + i]!, d.tick) && e.event.type === "CHECK" && e.event.payload.roll?.rngLabel.endsWith(":alarm") === true);
          expect(later, p.where).toEqual([]);
          atAlarm += 1;
        } else {
          expect(label, p.where).toMatch(/\/movement\/t\d+\.\d:movement$/);
          const setter = p.seq.filter((s) => s.kind === "setter" && near(s.tick!, d.tick)).at(-1);
          expect(setter?.rusher, p.where).toBe(d.rusher);
          atMustAct += 1;
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 343 at must act, 5 at an alarm (the
    // alarm fires early, so its man is seldom within the window then).
    expect(atMustAct).toBeGreaterThan(50);
    expect(atAlarm).toBeGreaterThan(2);
  });

  it("the offer both ways (R3's window-1): at every must act pick and every alarm pick SIDESTEP is in the list exactly when it is open against the pick's man (registered EARLY now, FREE, ARC or THROUGH, 0 < r10 <= 10, his threat live, no dodge earlier in the play, no contest earlier on its tick), and in a table only where the table names it, ARC's only with the climb lane shut", () => {
    const windowTenths = Math.round(SIDESTEP_FILED.windowSeconds * 10);
    const tally = { mustAct: { offered: 0, not: 0 }, alarm: { offered: 0, not: 0 } };
    const wrong: string[] = [];
    for (const p of corpus()) {
      const dodges = dodgesOf(p.events);
      const contests = contestsOf(p.events);
      /** The stream index of a pick's pocket_movement CHECK. */
      const checkAt = (label: string): number => p.events.findIndex((e) => e.event.type === "CHECK" && e.event.payload.roll?.rngLabel === label);
      /** sidestepOpen's rules, read off the play for `man` at the pick whose CHECK is at `at`, and his threat still live. */
      const open = (man: string, approach: ThreatApproach | undefined, etaTick: number | undefined, seen: { readonly sees: boolean; readonly grade: string | undefined } | undefined, tick: number, at: number): boolean => {
        if (dodges.some((d) => d.index < at)) return false;
        if (contests.some((c) => near(c.tick, tick) && c.index < at)) return false;
        if (approach === undefined || !["FREE", "ARC", "THROUGH"].includes(approach)) return false;
        if (seen?.sees !== true || seen.grade !== "EARLY") return false;
        const r10 = Math.round((etaTick! - tick) * 10);
        if (r10 <= 0 || r10 > windowTenths) return false;
        return lastBefore(p.events, at, man)?.state !== "RESET";
      };
      p.seq.forEach((s, k) => {
        if (s.kind === "setter") {
          // Must act: the pick right after it, a die over a list ("pick") or today's own ("today"),
          // with the table it read when one applies (the alarm's arms, a registered man setting it).
          const rest = p.seq.slice(k + 1);
          const j = rest.findIndex((x) => x.kind === "pick" || x.kind === "today");
          const picked = rest[j]!;
          const table = rest.slice(0, j).find((x) => x.kind === "lane" && x.table !== undefined);
          const is = s.rusher !== undefined && open(s.rusher, s.approach, s.etaTick, s.view?.[s.rusher], s.tick!, checkAt(picked.label!));
          const named = table === undefined || (table.table!.includes("SIDESTEP") && !(s.approach === "ARC" && table.laneOpen === true));
          const offered = picked.kind === "pick" && picked.ranked!.some((r) => r.response === "SIDESTEP");
          if (offered !== (is && named)) wrong.push(`${p.where} t${s.tick!.toFixed(1)} must act ${s.rusher ?? "(no setter)"}: offered ${offered}`);
          tally.mustAct[offered ? "offered" : "not"] += 1;
        } else if (s.kind === "lane" && s.atAlarm === true) {
          // An alarm: its table entry, then its die, whose label names the alarm's own man.
          const picked = p.seq[k + 1]!;
          const man = /\/movement\/t\d+\.\d\/([^/:]+):alarm$/.exec(picked.label!)![1]!;
          const threat = s.threats!.find((t) => t.rusher === man);
          const is = threat !== undefined && open(man, threat.approach, threat.etaTick, s.view?.[man], s.tick!, checkAt(picked.label!));
          const named = s.table!.includes("SIDESTEP") && !(threat?.approach === "ARC" && s.laneOpen === true);
          const offered = picked.ranked!.some((r) => r.response === "SIDESTEP");
          if (offered !== (is && named)) wrong.push(`${p.where} t${s.tick!.toFixed(1)} alarm ${man}: offered ${offered}`);
          tally.alarm[offered ? "offered" : "not"] += 1;
        }
      });
    }
    expect(wrong).toEqual([]);
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e6-sidestep-2.log): 528 must act picks, 465
    // offering SIDESTEP and 63 not; 151 alarm picks, 8 offering it and 143 not.
    expect(tally.mustAct.offered).toBeGreaterThan(230);
    expect(tally.mustAct.not).toBeGreaterThan(30);
    expect(tally.alarm.offered).toBeGreaterThan(3);
    expect(tally.alarm.not).toBeGreaterThan(70);
  });

  it("a won dodge: DELAYED by the speed's delay naming the :dodge CHECK, no QB_HIT, not a shed (the next contest before any shed is rated), and from BEHIND at his later contact", () => {
    let won = 0;
    let rated = 0;
    let behind = 0;
    for (const p of corpus()) {
      const contests = contestsOf(p.events);
      for (const d of dodgesOf(p.events)) {
        if (d.band !== "QB_DODGES") continue;
        won += 1;
        const was = lastBefore(p.events, d.index, d.rusher)!;
        const next = p.events[d.index + 1]!;
        expect(next.event.type, p.where).toBe("RUSH_THREAT");
        if (next.event.type !== "RUSH_THREAT") continue;
        expect([String(next.event.payload.rusher), next.event.payload.state, next.event.payload.rollRef], p.where).toEqual([d.rusher, "DELAYED", d.label]);
        const speed = getAttr(p.state.players[d.rusher]!.attributes.values, ATTR.speed);
        expect(Number((next.event.payload.etaTick - was.etaTick).toFixed(1)), p.where).toBe(dodgeDelaySeconds(SIDESTEP_FILED, speed, J3_TUNABLES.clock.tickStepSeconds));
        const ticks = ticksOf(p.events);
        expect(p.events.filter((e, i) => e.event.type === "QB_HIT" && near(ticks[i]!, d.tick)), p.where).toEqual([]);
        // Not a shed: the play's first contest after the dodge, with no shed before it, is the rated one.
        const after = contests.find((c) => c.index > d.index);
        const shedBefore = after !== undefined && p.events.slice(0, after.index).some((e) => e.event.type === "QB_HIT" && e.event.payload.phase === "SHED");
        if (after !== undefined && !shedBefore) {
          expect(after.label, p.where).toMatch(/:contest$/);
          rated += 1;
        }
        for (const e of p.events.slice(d.index + 1)) {
          if (e.event.type === "QB_HIT" && String(e.event.payload.rusher) === d.rusher) {
            expect(e.event.payload.from, p.where).toBe("BEHIND");
            behind += 1;
          }
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 249 won, 20 with a rated contest
    // next, 25 later contacts from BEHIND.
    expect(won).toBeGreaterThan(50);
    expect(rated).toBeGreaterThan(5);
    expect(behind).toBeGreaterThan(2);
  });

  it("a won dodge under the looks: he comes round behind unregistered and is looked for again, his :return look on the dodge tick from BEHIND (or none, when he had a look on that tick already or the dodge's delay carried him past clock.maxTick and retired him), then a :sense look from BEHIND each later tick until one registers him", () => {
    let returns = 0;
    let lookedAlready = 0;
    let retired = 0;
    let senses = 0;
    for (const p of corpus().filter((x) => x.arm.kind === "LOOKS")) {
      for (const d of dodgesOf(p.events)) {
        if (d.band !== "QB_DODGES") continue;
        const label = `/sight/t${d.tick.toFixed(1)}/${d.rusher}:return`;
        const look = p.records.find((r) => r.kind === "pocketSense" && r.payload.roll.rngLabel.endsWith(label));
        if (look?.kind === "pocketSense") {
          expect(look.payload.roll.modifiers, p.where).toContainEqual({ source: "from BEHIND (look)", value: LOOKS_FILED.fromTerm.BEHIND });
          expect(look.at.tick, p.where).toBe(d.tick);
          expect(look.at.seq, p.where).toBeGreaterThan(d.seq);
          // Unregistered when the look is drawn: the book did not see him then.
          expect(p.atReturn.find((x) => x.label.endsWith(label))?.sees, p.where).toBe(false);
          returns += 1;
        } else {
          // No :return, for one of two causes. AM-4 `rule.looks.return`: he had a look on this tick already.
          // Or the dodge's delay carried his arrival past clock.maxTick: he is retired right after the
          // dodge's DELAYED (RESET, before he could come round behind), so there is no one to look for.
          const looked = p.records.some((r) => r.kind === "pocketSense" && r.payload.roll.rngLabel.includes(`/sight/t${d.tick.toFixed(1)}/${d.rusher}:`));
          const [delayed, after] = [p.events[d.index + 1], p.events[d.index + 2]];
          const pastClock =
            delayed?.event.type === "RUSH_THREAT" &&
            delayed.event.payload.state === "DELAYED" &&
            delayed.event.payload.etaTick > p.arm.tunables.clock.maxTick &&
            after?.event.type === "RUSH_THREAT" &&
            String(after.event.payload.rusher) === d.rusher &&
            after.event.payload.state === "RESET";
          expect(looked || pastClock, p.where).toBe(true);
          if (looked) lookedAlready += 1;
          else retired += 1;
        }
        // His later looks are :sense looks, one a tick and each from BEHIND, until one registers him.
        const later = p.records.flatMap((r) =>
          r.kind === "pocketSense" && String(r.payload.actors[1]) === d.rusher && r.at.tick !== undefined && r.at.tick > d.tick
            ? [{ tick: r.at.tick, label: r.payload.roll.rngLabel, modifiers: r.payload.roll.modifiers }]
            : [],
        );
        later.forEach((r, k) => {
          expect(r.label, p.where).toMatch(new RegExp(`/sight/t${r.tick.toFixed(1).replace(".", "\\.")}/${d.rusher}:sense$`));
          expect(r.modifiers, p.where).toContainEqual({ source: "from BEHIND (look)", value: LOOKS_FILED.fromTerm.BEHIND });
          if (k > 0) expect(r.tick, p.where).toBeGreaterThan(later[k - 1]!.tick);
          senses += 1;
        });
      }
    }
    console.log(`2.4 looks: ${returns} :return looks, ${senses} later :sense looks`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/h-counts/sidestep.log; 67 senses
    // before and after E-2 too, step7/fix410/build/logs/eng-a/measure/before.log:623 and after-e2.log:613): 89 :return
    // looks and 67 later :sense looks; neither cause of a missing :return was reached on these seeds (part-2.6.md).
    expect(returns).toBeGreaterThan(5);
    expect(senses).toBeGreaterThan(20);
  });

  it("a man he dodged comes from BEHIND at the climb lane (the side review's outcomes-2): every pick after a won dodge that reads him, today's list or a table's at an alarm or at must act, marks him BEHIND; for a man FRONT on the card, under FRONT the lane is open when no other unmarked FRONT threat is live and a step-up is left, STEP_UP is offered exactly then (a table's only when it names STEP_UP) and a table's ESCAPE takes the lane's bonus exactly when it is shut; under INTERIOR, today's lane by alignment, the mark is not read; every man marked BEHIND on any list had a won dodge on an earlier tick; one fixture play holds the alarm's list", () => {
    // The fixture play: the alarm's SIDESTEP rows on H0's tree, front +2 with a stunt, seed sidestep-1794.
    // The corpus has no alarm's table that reads a man he dodged; a scan of the alarm's two blocks on seeds
    // sidestep-40 to sidestep-2999 found 34 in 82,880 plays (MEASURED, 2026-12-03,
    // step7/fix410/build/logs/eng-b/mutant/e6-scan-alarm.log). In this one he wins a dodge against the
    // blitzer blz1 (FREE, INTERIOR, so FRONT on the card) at 1.5 s, and at 2.0 s de1's ARC alarm reads blz1
    // marked BEHIND (MEASURED, the same log): the FRONT lane is open, its table offers STEP_UP, and ESCAPE
    // takes no lane bonus (the alarm's own list, passPlay's soundAlarms).
    const j2s = ARMS.find((a) => a.kind === "ALARM" && a.tunables === J2S_TUNABLES)!;
    const stunt = j2s.fixtures.find(([name]) => name === "front +2, a stunt")!;
    const fixture = played(j2s, stunt[0], stunt[1], "sidestep-1794");
    let reads = 0;
    let open = 0;
    let shut = 0;
    let interior = 0;
    let alarmTableReads = 0;
    let mustActTableReads = 0;
    let marks = 0;
    for (const p of [...corpus(), fixture]) {
      const movement = p.arm.tunables.pocketMovement;
      const lanes = p.seq.filter((s) => s.kind === "lane");
      const won = dodgesOf(p.events).filter((d) => d.band === "QB_DODGES");
      // No list marks a man he has not dodged: every mark on any pick's list is a man he won a dodge
      // against on an earlier tick of the play (so a play with no won dodge marks no one).
      for (const l of lanes) {
        for (const t of l.threats!) {
          if (!t.behind) continue;
          expect(won.some((d) => d.rusher === t.rusher && d.tick < l.tick! - 1e-9), `${p.where} t${l.tick!.toFixed(1)}: ${t.rusher} marked`).toBe(true);
          marks += 1;
        }
      }
      for (const d of won) {
        for (const l of lanes.filter((x) => x.tick! > d.tick + 1e-9 && x.threats!.some((t) => t.rusher === d.rusher))) {
          const man = l.threats!.find((t) => t.rusher === d.rusher)!;
          // The mark lasts the play: every later pick that reads him reads him BEHIND.
          expect(man.behind, p.where).toBe(true);
          if (man.approach === undefined || fromOf(man.approach, man.alignment) !== "FRONT") continue;
          reads += 1;
          const left = l.stepUpsUsed! < movement.stepUp.maxPerPlay;
          // Today's INTERIOR rule reads alignment only: a dodged INTERIOR man still shuts it, a dodged EDGE
          // man never did. FRONT skips the marked man: the lane is open unless another, unmarked FRONT man is live.
          const lane =
            l.climbLane === "INTERIOR"
              ? left && !l.threats!.some((t) => t.alignment === "INTERIOR")
              : left && !l.threats!.some((t) => t.rusher !== d.rusher && !t.behind && t.approach !== undefined && fromOf(t.approach, t.alignment) === "FRONT");
          // Today's list always names STEP_UP; of the tables, only ARC's does.
          const namesStepUp = l.table === undefined || l.table.includes("STEP_UP");
          expect(l.offered!.includes("STEP_UP"), p.where).toBe(namesStepUp && lane);
          if (l.table !== undefined) {
            expect(l.laneOpen, p.where).toBe(lane);
            if (l.escapeBonus !== undefined) expect(l.escapeBonus, p.where).toBeCloseTo(lane ? 0 : movement.appeal.escape.noClimbLaneBonus, 9);
            if (l.atAlarm === true) alarmTableReads += 1;
            else mustActTableReads += 1;
          }
          if (l.climbLane === "INTERIOR") interior += 1;
          else if (lane) open += 1;
          else shut += 1;
        }
      }
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e6-sidestep-2.log): 46 picks read a man he dodged
    // who is FRONT on the card (45 in the corpus, 1 the fixture's), 12 with the FRONT lane open, 9 with it shut by
    // another FRONT man or the cap, 25 under INTERIOR; 14 were table picks, 13 at must act and 1 at an alarm (the
    // fixture's; the corpus has none); 46 men marked BEHIND on all lists, each a man he had dodged.
    expect(reads).toBeGreaterThan(22);
    expect(open).toBeGreaterThan(5);
    expect(shut).toBeGreaterThan(4);
    expect(interior).toBeGreaterThan(12);
    expect(mustActTableReads).toBeGreaterThan(6);
    expect(alarmTableReads).toBeGreaterThan(0);
    expect(marks).toBeGreaterThan(22);
  });

  it("a man he dodged who catches his escape comes from BEHIND (the side review's outcomes-3): every QB_HIT by a man he dodged, on a tick where a scramble CHECK caught him, states BEHIND; one fixture play makes it happen", () => {
    // The corpus has none on its seeds (MEASURED): a dodged man is delayed, so another is nearer when he
    // escapes. The fixture play: J3's block on shape S, the bull rusher, seed sidestep-1056, the first such
    // play in 1,500 seeds a fixture on the three sidestep trees (MEASURED, part-2.6.md): he wins a dodge,
    // escapes, and the man he dodged catches him.
    const j3w = ARMS.find((a) => a.kind === "J3" && a.tunables === J3W_TUNABLES)!;
    const fixture = played(j3w, "bull rush", buildBullRushScenario, "sidestep-1056");
    let caught = 0;
    let inFixture = 0;
    for (const p of [...corpus(), fixture]) {
      const won = dodgesOf(p.events).filter((d) => d.band === "QB_DODGES");
      if (won.length === 0) continue;
      const ticks = ticksOf(p.events);
      p.events.forEach((e, i) => {
        if (e.event.type !== "QB_HIT") return;
        const rusher = String(e.event.payload.rusher);
        const d = won.find((x) => x.rusher === rusher && x.index < i);
        if (d === undefined) return;
        // The catch: a scramble CHECK on this tick, after the dodge, that caught him (CAUGHT_FROM_BEHIND, then his ARRIVED).
        const k = p.events.findIndex(
          (c, j) => j > d.index && j < i && near(ticks[j]!, ticks[i]!) && c.event.type === "CHECK" && c.event.payload.checkKind === "scramble" && c.event.payload.band === "CAUGHT_FROM_BEHIND",
        );
        if (k < 0) return;
        if (!p.events.slice(k + 1, i).some((x) => x.event.type === "RUSH_THREAT" && String(x.event.payload.rusher) === rusher && x.event.payload.state === "ARRIVED")) return;
        expect(e.event.payload.from, p.where).toBe("BEHIND");
        caught += 1;
        if (p === fixture) inFixture += 1;
      });
    }
    // MEASURED (part-2.6.md; 2026-12-03, step7/fix410/build/logs/eng-b/measure/e6-sidestep-2.log): 1, the fixture
    // play's; the corpus none, which no floor holds, so only the fixture's floor below holds the case.
    expect(inFixture, `${caught} caught in all`).toBeGreaterThan(0);
  });

  it("F-04: a DELAYED that is not after a won dodge keeps the threat's own rollRef, and the dodged man's publications after the dodge's DELAYED never name the :dodge CHECK", () => {
    let dodgeDelayed = 0;
    let otherDelayed = 0;
    let afterDodge = 0;
    for (const p of corpus()) {
      const dodges = new Map(dodgesOf(p.events).map((d) => [d.index, d]));
      const own = new Map<string, string>();
      const dodged = new Map<string, string>();
      p.events.forEach((e, i) => {
        if (e.event.type !== "RUSH_THREAT") return;
        const rusher = String(e.event.payload.rusher);
        const { state, rollRef } = e.event.payload;
        const dodge = dodges.get(i - 1);
        if (state === "DELAYED" && dodge !== undefined && dodge.rusher === rusher && dodge.band === "QB_DODGES") {
          expect(rollRef, p.where).toBe(dodge.label);
          dodged.set(rusher, dodge.label);
          dodgeDelayed += 1;
          return;
        }
        const label = dodged.get(rusher);
        if (label !== undefined) {
          expect(rollRef, p.where).not.toBe(label);
          afterDodge += 1;
        }
        if (state === "DELAYED") {
          expect(rollRef, p.where).toBe(own.get(rusher));
          otherDelayed += 1;
        }
        own.set(rusher, rollRef);
      });
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 249 DELAYED after a won dodge, 99
    // others, 18 later publications of a dodged man.
    expect(dodgeDelayed).toBeGreaterThan(50);
    expect(otherDelayed).toBeGreaterThan(50);
    expect(afterDodge).toBeGreaterThan(5);
  });

  it("a lost dodge: ARRIVED at the dodge tick before the :contest, contact on that tick with no contact choice, his contact time that tick; M6's contact man is the QB_HIT's", () => {
    let lost = 0;
    let sacks = 0;
    let sheds = 0;
    for (const p of corpus()) {
      for (const d of dodgesOf(p.events)) {
        if (d.band !== "RUSHER_CONNECTS") continue;
        lost += 1;
        const ticks = ticksOf(p.events);
        const [arrived, contest, hit] = [p.events[d.index + 1]!, p.events[d.index + 2]!, p.events[d.index + 3]!];
        expect(arrived.event.type === "RUSH_THREAT" && [String(arrived.event.payload.rusher), arrived.event.payload.state, arrived.event.payload.etaTick], p.where).toEqual([d.rusher, "ARRIVED", d.tick]);
        expect(near(ticks[d.index + 1]!, d.tick) && near(ticks[d.index + 2]!, d.tick), p.where).toBe(true);
        expect(contest.event.type === "CHECK" && contest.event.payload.checkKind, p.where).toBe("arrival_contest");
        if (contest.event.type !== "CHECK" || hit.event.type !== "QB_HIT") throw new Error(`${p.where}: no contest and hit after a lost dodge`);
        const shedBefore = p.events.slice(0, d.index).some((e) => e.event.type === "QB_HIT" && e.event.payload.phase === "SHED");
        const prefix = d.label.slice(0, d.label.indexOf("/rush/"));
        expect(contest.event.payload.roll?.rngLabel, p.where).toBe(`${prefix}/rush/t${d.tick.toFixed(1)}/${d.rusher}:${shedBefore ? "contest2" : "contest"}`);
        expect([String(hit.event.payload.rusher), hit.event.payload.rollRef, hit.event.payload.contactSeconds], p.where).toEqual([d.rusher, contest.event.payload.roll?.rngLabel, d.tick]);
        // No contact choice: no pick between the dodge and the hit, and no :contact label in the play.
        // Its limit (the side review's outcomes-4): no arm of this corpus carries the contactChoice leaf,
        // so these two clauses hold whatever a lost dodge does at contact; the leaf's own test of a lost
        // dodge, with the contact choice and the sidestep both on, is in pocketContactChoice.test.ts.
        expect(p.events.slice(d.index + 1, d.index + 4).some((e) => e.event.type === "CHECK" && e.event.payload.checkKind === "pocket_movement"), p.where).toBe(false);
        expect(p.events.some((e) => e.event.type === "CHECK" && e.event.payload.roll?.rngLabel.endsWith(":contact") === true), p.where).toBe(false);
        if (hit.event.payload.phase === "SACK") {
          // M6 (`m6Contact.contactOf`): the credited man is the last ARRIVED on the sack's tick. Its limit
          // (outcomes-4): the clause restates contactOf's rule rather than running it, since engine tests
          // import no calibration code (Iron Rule 1); calibration's own test of contactOf is the
          // Orchestrator's to place.
          const lastArrived = p.events.filter((e, i) => e.event.type === "RUSH_THREAT" && e.event.payload.state === "ARRIVED" && near(ticks[i]!, d.tick)).at(-1);
          expect(lastArrived?.event.type === "RUSH_THREAT" ? String(lastArrived.event.payload.rusher) : undefined, p.where).toBe(d.rusher);
          sacks += 1;
        } else {
          sheds += 1;
        }
      }
    }
    // MEASURED (part-2.4.md): 99 lost, 68 sacks and 31 sheds; one of the 99 met :contest2 (a shed before it).
    expect(lost).toBeGreaterThan(30);
    expect(sacks).toBeGreaterThan(20);
    expect(sheds).toBeGreaterThan(2);
  });

  it("J3 alone: must act's list is today's, its appeals and order at the tick's own urgency, with SIDESTEP at 40 on today's die at that urgency when one is open, today's pick otherwise, and a play that offers it at no pick is H0's play", () => {
    let offered = 0;
    let unoffered = 0;
    let urgent = 0;
    for (const p of corpus().filter((x) => x.arm.kind === "J3")) {
      // J3 draws no look and writes no record but its decision.
      expect(p.records.every((r) => r.kind === "decision"), p.where).toBe(true);
      const picks = p.seq.filter((s) => s.kind === "pick" && /:movement$/.test(s.label ?? ""));
      for (const pick of picks) {
        const sidestep = pick.ranked!.filter((r) => r.response === "SIDESTEP");
        expect(sidestep, p.where).toEqual([{ response: "SIDESTEP", appeal: 40 }]);
        const rest = pick.ranked!.filter((r) => r.response !== "SIDESTEP").map((r) => r.response);
        for (const r of rest) expect(["STAND_IN", "STEP_UP", "ESCAPE", "THROWAWAY"], p.where).toContain(r);
        // The list is ranked, and a tie puts SIDESTEP after today's three and before THROWAWAY.
        const order = ["STAND_IN", "STEP_UP", "ESCAPE", "SIDESTEP", "THROWAWAY"];
        for (let k = 1; k < pick.ranked!.length; k++) {
          const [a, b] = [pick.ranked![k - 1]!, pick.ranked![k]!];
          expect(a.appeal > b.appeal || (a.appeal === b.appeal && order.indexOf(a.response) < order.indexOf(b.response)), p.where).toBe(true);
        }
        // R3's window-2: the rest is today's ranking on this tick, appeals and order (the rankResponses
        // call just before the die), at the tick's own urgency (the nearest threat's time to arrival,
        // as a forced pick reads it), and the pick's urgency is that one.
        const today = p.seq[p.seq.indexOf(pick) - 1];
        expect(today?.kind === "lane" && today.today !== undefined, p.where).toBe(true);
        expect(pick.ranked!.filter((r) => r.response !== "SIDESTEP"), p.where).toEqual(today!.today);
        expect(today!.todayUrgency, p.where).toBe(today!.ownUrgency);
        expect(pick.urgency, p.where).toBe(today!.ownUrgency);
        if (pick.urgency! > 0) urgent += 1;
      }
      if (picks.length === 0) {
        const { state, calls } = { state: p.state, calls: p.calls };
        const base = simulatePassPlayWith(state, calls, p.seed, p.arm.base, { petitions: GRANTED_S7 });
        expect(JSON.stringify(p.events), p.where).toBe(JSON.stringify(base.events));
        unoffered += 1;
      } else offered += 1;
    }
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 206 plays offered it, 914 did not.
    expect(offered).toBeGreaterThan(50);
    expect(unoffered).toBeGreaterThan(500);
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-b/measure/e6-sidestep-2.log): 213 picks offered it, all 213
    // at an urgency above 0, where a list ranked at urgency 0 would not be the tick's own.
    expect(urgent).toBeGreaterThan(100);
  });

  it("the gate: with P15 out a sidestep tree is refused before the first die; granted with no recorder, the SIDESTEP decision is refused by name", () => {
    const { state, calls } = buildScenario();
    const declared = withDeclaredAlignments(state, calls, J3W_TUNABLES);
    expect(() => simulatePassPlay(state, declared, "gate", J3W_TUNABLES)).toThrow(
      "the sidestep (pocket.sight.sidestep) is refused until petition P15 is lifted: it writes QB_DECISION SIDESTEP, the choice P15 adds, and the :dodge contest, which arrival_contest's doc keeps for it",
    );
    const r = recorder7();
    expect(() => simulatePassPlayWith(state, declared, "gate", J3W_TUNABLES, { petitions: { ...GRANTED_S7, P15: false }, step7Recorder: r })).toThrow("until petition P15 is lifted");
    expect(r.records).toEqual([]);
    // Granted, a play that picks SIDESTEP with no recorder to take its decision is refused there.
    const p = corpus().find((x) => x.arm.kind === "J3" && dodgesOf(x.events).length > 0)!;
    const play = (): unknown => simulatePassPlayWith(p.state, p.calls, p.seed, p.arm.tunables, { petitions: GRANTED_S7 });
    expect(play).toThrow(PetitionNotInContractsError);
    expect(play).toThrow("QB_DECISION SIDESTEP cannot be written: petition P15 is not lifted (ADR-089 step 7)");
  });

  it("a sidestep without the contact block is refused when the play starts, before any record: a lost dodge is that block's contact", () => {
    const { contact: _contact, ...rest } = J3W_TUNABLES.pocket;
    const noContact: Tunables = { ...J3W_TUNABLES, pocket: { ...rest, outs: OUTS_OFF } };
    const { state, calls } = buildScenario();
    const r = recorder7();
    expect(() => simulatePassPlayWith(state, withDeclaredAlignments(state, calls, noContact), "no-contact", noContact, { petitions: GRANTED_S7, step7Recorder: r })).toThrow(
      "@ff/engine: the sidestep (pocket.sight.sidestep) without the contact block (pocket.contact): a lost dodge is that block's contact",
    );
    expect(r.records).toEqual([]);
  });

  it("the renderer names the dodge and the margin he connects at", () => {
    const names = (id: PlayerId): string => `#${String(id)}`;
    for (const band of ["QB_DODGES", "RUSHER_CONNECTS"]) {
      const p = corpus().find((x) => dodgesOf(x.events).some((d) => d.band === band))!;
      const d = dodgesOf(p.events).find((x) => x.band === band)!;
      const text = renderPlay(p.events, names);
      expect(text, band).toContain(`Tick ${d.tick.toFixed(1)}: dodge (SIDESTEP) (#${d.rusher})`);
      expect(text, band).toContain(`(connects at +${SIDESTEP_FILED.boundary} or more)`);
      expect(text, band).toContain(`Result: ${band} (${d.margin >= 0 ? "+" : ""}${d.margin})`);
    }
  });

  it("the same stream and the same records twice (rule 4)", () => {
    let plays = 0;
    for (const p of corpus().filter((_, i) => i % 7 === 0)) {
      const again = played(p.arm, "again", () => ({ state: p.state, calls: p.calls }), p.seed);
      expect(JSON.stringify(again.events), p.where).toBe(JSON.stringify(p.events));
      expect(JSON.stringify(again.records), p.where).toBe(JSON.stringify(p.records));
      plays += 1;
    }
    console.log(`2.4 rule 4: ${plays} plays played twice, every seventh of the corpus`);
    // MEASURED (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 406, every seventh play of the
    // corpus, so it moves only with the corpus's size (2,840 plays, 406 by arithmetic, INFERRED). The floor is 305
    // (CHOSEN, R24 hitems-1; it was 300, which a quarter cut passed): a corpus cut by a quarter, 30 seeds a fixture,
    // plays 2,130 plays and 305 of them here (INFERRED by arithmetic), so a cut of a quarter or more fails it and a few
    // plays more or less do not.
    expect(plays).toBeGreaterThan(305);
    // Another seed is another play: the dice move.
    const p = corpus().find((x) => dodgesOf(x.events).length > 0)!;
    const other = played(p.arm, "other", () => ({ state: p.state, calls: p.calls }), `${p.seed}-other`);
    expect(JSON.stringify(other.events)).not.toBe(JSON.stringify(p.events));
  });
});
