/**
 * ADR-089 step 7, PART 2.3 (step-7 plan §2.3; ADR:814-827, :3006-3020; AM-4's alarm, AM-20 `alarm`
 * and `approachTables`; D13, D20 as overruled, D32, D36): THE ALARM, ITS LIST AND D36, behind
 * `pocket.sight` with the alarm (arm J2: FIRST_LOOK and J2's tables; J2RW's `men`).
 *
 * 1. The moment (`alarmMomentOf` and the book): the snap look's on his first tick, a beat look's one
 *    step after its tick, a top-of-tick look's on its tick, a bull rusher's one step after his push
 *    window's first report (t_b - 0.5 from 1.5 s on, else t_b), none for a LATE man, none after a
 *    return; FIRST_LOOK's grade by the look's moment, with no die and no CHECK.
 * 2. The book's alarms: one a rusher a play; an alarm due while his man is off the list waits for his
 *    next threat; fold, fire and drop; `men: WON_REP` (J2RW's test at the book: no FREE man, and each
 *    ARC, THROUGH and PUSH man's alarm at the moment J2's falls).
 * 3. The picks' parts: the tables by approach (`rankApproachTable`) at urgency 0 and at must act's,
 *    their declared order at a tie, THROWAWAY last, the climb lane and `noClimbLaneBonus`, the spent
 *    escape; must act's setter (`mustActSetter`); D36's order (`d36Order`); the list after the moves
 *    (`afterMoves`); the side at an alarm (`breakSide` with `setOffBy`), a nearer man nobody has
 *    registered not deciding it.
 * 4. In play, read off the stream and through pass-through spies (arm J2 on H0's tree; its block on
 *    shape S with the push window for the bull rusher; the alarm under the looks): each `:alarm` one
 *    d100 on the movement fork, its `pocket_movement` CHECK and then the decision it picked; each
 *    moment; at most one a rusher a play and none on must act's tick (AM-4's roll audit items 5 and
 *    6); D36's fold and order; the alarm after the throw checks, and any alarm pick, a HOLD among
 *    them, ending the tick; alarms dropped after a pick that leaves the pocket, counted; each pick's
 *    table by the man's approach at urgency 0, must act's at its own; an escape at an alarm away from
 *    the alarm's man; a move branch with no registered man on today's appeals; J2RW's men;
 *    FIRST_LOOK alone and the alarm with no registration; the same stream twice (rule 4).
 *
 * Ratings are named by registry id (poise, awareness). The counts each test asserts a floor for are
 * MEASURED on these seeds when the test was written (the stage note, part-2.3.md, gives them); a line that gives a
 * date was measured again then, from the log it names.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

/** What the pass play asked of the alarm's parts, in the order it asked (pass-through spies; nothing changed). */
const H = vi.hoisted(() => ({
  seq: [] as unknown[],
  books: [] as unknown[],
}));

vi.mock("../src/sim/sight.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/sight.js")>();
  const SightBook = vi.fn((args: import("../src/sim/sight.js").SightBookArgs) => {
    const book = new real.SightBook(args);
    H.books.push(book);
    /** Every man a seam set an alarm for (the "set" records). */
    const alarmed = new Set<string>();
    const alarmsDue = book.alarmsDue.bind(book);
    book.alarmsDue = (tick, list, alignmentOf) => {
      const before = new Map([...alarmed].map((m) => [m, book.alarmDueAt(m as never)] as const));
      const due = alarmsDue(tick, list, alignmentOf);
      // H1: whether his book has registered each man on the list as the alarms are read (`soundAlarms` reads the same).
      H.seq.push({ kind: "due", tick, due, list: list.map((t) => String(t.rusher)), registered: list.map((t) => book.isRegistered(t.rusher)) });
      // Each man due by now and not in the list returned: he waits for his next threat, or (his threat
      // created on this tick, moments-1) his alarm moves to the next tick. Any other due tick is a lost alarm,
      // left pending with its due tick not moved one step on (the side review of the alarm fix, alarmfix-3).
      const next = Number((tick + args.tunables.clock.tickStepSeconds).toFixed(1));
      for (const [m, at] of before) {
        if (at === undefined || at > tick + 1e-9 || due.some((d) => String(d.rusher) === m) || book.alarmOf(m as never) !== "PENDING") continue;
        const now = book.alarmDueAt(m as never);
        H.seq.push(
          now === undefined
            ? { kind: "wait", tick, rusher: m }
            : now === next
              ? { kind: "rearm", by: "due", tick, rusher: m, at: now }
              : { kind: "lost", tick, rusher: m },
        );
      }
      // A lost alarm: still pending and waiting for his next threat with his threat on the list.
      for (const t of list) {
        if (book.alarmOf(t.rusher) === "PENDING" && book.alarmDueAt(t.rusher) === undefined) H.seq.push({ kind: "lost", tick, rusher: String(t.rusher) });
      }
      return due;
    };
    const fire = book.fire.bind(book);
    book.fire = (rusher) => {
      H.seq.push({ kind: "fire", rusher: String(rusher) });
      fire(rusher);
    };
    const fold = book.fold.bind(book);
    book.fold = (rusher) => {
      H.seq.push({ kind: "fold", rusher: String(rusher) });
      fold(rusher);
    };
    const dropAlarms = book.dropAlarms.bind(book);
    book.dropAlarms = () => {
      H.seq.push({ kind: "drop" });
      dropAlarms();
    };
    // The moments: every alarm a seam sets, read off the book right after the seam (`alarmDueAt`).
    const moments = (by: string, tick: number, men: readonly string[], run: () => void): void => {
      const before = new Map(men.map((m) => [m, book.alarmOf(m as never)]));
      run();
      for (const m of men) {
        if (before.get(m) === undefined && book.alarmOf(m as never) === "PENDING") {
          alarmed.add(m);
          H.seq.push({ kind: "set", by, tick, rusher: m, at: book.alarmDueAt(m as never) });
        }
      }
    };
    const snapLooks = book.snapLooks.bind(book);
    book.snapLooks = (threats) => moments("SNAP", 0, threats.map((t) => String(t.rusher)), () => snapLooks(threats));
    const topOfTickLooks = book.topOfTickLooks.bind(book);
    book.topOfTickLooks = (tick, threats) => moments("TICK", tick, threats.map((t) => String(t.rusher)), () => topOfTickLooks(tick, threats));
    const created: string[] = [];
    const noteCreation = book.noteCreation.bind(book);
    book.noteCreation = (threat, tick) => {
      created.push(String(threat.rusher));
      // A won rep's creation, in its place in the sequence (J2RW's men read it).
      H.seq.push({ kind: "created", tick, rusher: String(threat.rusher) });
      const waiting = book.alarmOf(threat.rusher) === "PENDING" && book.alarmDueAt(threat.rusher) === undefined;
      noteCreation(threat, tick);
      const at = book.alarmDueAt(threat.rusher);
      if (waiting && at !== undefined) H.seq.push({ kind: "rearm", by: "creation", tick, rusher: String(threat.rusher), at });
    };
    const beatLooks = book.beatLooks.bind(book);
    book.beatLooks = (tick) => moments("BEAT", tick, created.splice(0), () => beatLooks(tick));
    const registerPush = book.registerPush.bind(book);
    book.registerPush = (rusher, tick) => moments("PUSH", tick, [String(rusher)], () => registerPush(rusher, tick));
    const cameRoundBehind = book.cameRoundBehind.bind(book);
    book.cameRoundBehind = (tick, men) => {
      H.seq.push({ kind: "return", tick, men: men.map((m) => String(m.rusher)) });
      cameRoundBehind(tick, men);
    };
    return book;
  });
  return {
    ...real,
    SightBook,
    rankApproachTable: vi.fn((args: Parameters<typeof real.rankApproachTable>[0]) => {
      const result = real.rankApproachTable(args);
      H.seq.push({ kind: "table", args, result });
      return result;
    }),
    mustActSetter: vi.fn((...a: Parameters<typeof real.mustActSetter>) => {
      const result = real.mustActSetter(...a);
      H.seq.push({ kind: "setter", tick: a[2], result });
      return result;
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
      H.seq.push({ kind: "today", tick: args.tick, label: result.roll.rngLabel, response: result.response });
      return result;
    }),
  };
});
vi.mock("../src/resolve/targetSelection.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/targetSelection.js")>();
  return {
    ...real,
    selectTarget: vi.fn((...a: Parameters<typeof real.selectTarget>) => {
      const result = real.selectTarget(...a);
      H.seq.push({ kind: "select", best: Math.max(...a[2].map((c) => c.effectiveOpenness)) });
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
      const book = H.books.at(-1) as { sees(rusher: unknown): boolean } | undefined;
      H.seq.push({ kind: "side", facts: a[1], result, seen: book === undefined ? undefined : a[1].threats.map((t) => book.sees(t.rusher)) });
      return result;
    }),
  };
});

import { createRng, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, PlayerId } from "@ff/contracts";
import type { PlayEventLog, ThreatApproach } from "../src/events.js";
import { appealFrom, climbLaneOpen } from "../src/resolve/pocketMovement.js";
import { throwThresholdFor } from "../src/resolve/qbRead.js";
import { minTimeToArrival, urgencySteps } from "../src/resolve/rushThreat.js";
import type { RushThreat } from "../src/resolve/rushThreat.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { breakSide } from "../src/sim/outs.js";
import type { BreakSideFacts } from "../src/sim/outs.js";
import { SightBook, afterMoves, alarmMomentOf, d36Order, mustActSetter, pushRegistrationTick, rankApproachTable } from "../src/sim/sight.js";
import type { AlarmDue, AlarmState, ApproachTableArgs, SightResponseAppeal } from "../src/sim/sight.js";
import type { AlarmTableEntry, AlarmTunables, ApproachTables, Tunables } from "../src/tunables.js";
import type { DefensivePlayCall, MatchGameState, PlayCalls, RushAlignment, RunSide } from "../src/types.js";
import { buildScenario } from "./fixtures.js";
import { PASS_FIXTURES, PUSH_WINDOW } from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import { withOuts } from "./step6Fixtures.js";
import {
  ALARM_TABLES_J2,
  FIRST_LOOK,
  GRANTED_S7,
  J2W_TUNABLES,
  J2_TUNABLES,
  LOOKS_FILED,
  OUTS_UNSEEN,
  S7_TUNABLES,
  SIGHT_J2,
  SIGHT_J2_WON_REP,
  appeal,
  playS7,
  recorder7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  H.seq.length = 0;
  H.books.length = 0;
});

const EPS = 1e-9;
const CLOCK = { firstTick: 0.5, tickStepSeconds: 0.5 } as const;

// --- the spies' records -------------------------------------------------------------------------------

type Seen =
  | { readonly kind: "due"; readonly tick: number; readonly due: readonly AlarmDue[]; readonly list: readonly string[]; readonly registered: readonly boolean[] }
  | { readonly kind: "fire" | "fold"; readonly rusher: string }
  | { readonly kind: "drop" }
  | { readonly kind: "set"; readonly by: string; readonly tick: number; readonly rusher: string; readonly at: number | undefined }
  | { readonly kind: "return"; readonly tick: number; readonly men: readonly string[] }
  | { readonly kind: "wait"; readonly tick: number; readonly rusher: string }
  | { readonly kind: "rearm"; readonly by: "due" | "creation"; readonly tick: number; readonly rusher: string; readonly at: number }
  | { readonly kind: "lost"; readonly tick: number; readonly rusher: string }
  | { readonly kind: "select"; readonly best: number }
  | { readonly kind: "table"; readonly args: ApproachTableArgs; readonly result: readonly SightResponseAppeal[] }
  | { readonly kind: "setter"; readonly tick: number; readonly result: RushThreat | undefined }
  | { readonly kind: "pick"; readonly label: string; readonly urgency: number; readonly ranked: unknown; readonly response: string }
  | { readonly kind: "today"; readonly tick: number; readonly label: string; readonly response: string }
  | { readonly kind: "side"; readonly facts: BreakSideFacts; readonly result: { readonly side: RunSide; readonly rule: string }; readonly seen: readonly boolean[] | undefined }
  | { readonly kind: "created"; readonly tick: number; readonly rusher: string };

interface Played {
  readonly events: readonly MatchEventEnvelope[];
  readonly records: readonly Step7Record[];
  readonly seq: readonly Seen[];
  readonly book: SightBook | undefined;
}

/** One play under step 7's petitions, its alignments declared, with what the spies saw. */
function played(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables): Played {
  H.seq.length = 0;
  H.books.length = 0;
  const p = playS7(state, withDeclaredAlignments(state, calls, tunables), seed, tunables);
  return { ...p, seq: [...(H.seq as Seen[])], book: H.books.at(-1) as SightBook | undefined };
}

/** Every roll on the stream, in order, with its event's tick and kind. */
interface Roll {
  readonly label: string;
  readonly raw: number;
  readonly die: string;
  readonly tick: number;
  readonly type: string;
  readonly checkKind: string | undefined;
  readonly index: number;
}
function rollsOf(events: readonly MatchEventEnvelope[]): Roll[] {
  const out: Roll[] = [];
  let tick = 0;
  events.forEach((e, index) => {
    if (e.event.type === "TICK") tick = e.event.payload.tick;
    const at = (e.event as { tick?: number }).tick ?? tick;
    const walk = (v: unknown): void => {
      if (typeof v !== "object" || v === null) return;
      const r = v as Record<string, unknown>;
      if (typeof r["die"] === "string" && typeof r["raw"] === "number" && typeof r["rngLabel"] === "string" && Array.isArray(r["modifiers"])) {
        out.push({
          label: r["rngLabel"] as string,
          raw: r["raw"] as number,
          die: r["die"] as string,
          tick: at,
          type: e.event.type,
          checkKind: e.event.type === "CHECK" ? e.event.payload.checkKind : undefined,
          index,
        });
        return;
      }
      for (const x of Array.isArray(v) ? v : Object.values(r)) walk(x);
    };
    walk(e.event.payload);
  });
  return out;
}

const ALARM = /\/movement\/t(\d+\.\d)\/([^/:]+):alarm$/;
const alarmOf = (label: string): { readonly tick: number; readonly rusher: string } | undefined => {
  const m = ALARM.exec(label);
  return m === null ? undefined : { tick: Number(m[1]), rusher: m[2]! };
};
const MOVEMENT = /\/movement\/t(\d+\.\d):movement$/;

/** The decision a response plays as, when it plays as one (an escape plays as its `:scramble` roll). */
const DECISION: Readonly<Record<string, string>> = { STAND_IN: "HOLD", STEP_UP: "STEP_UP", THROWAWAY: "THROWAWAY" };

const pictured = PASS_FIXTURES.map(([name, build]) => [
  `${name}, pictured`,
  () => {
    const { state, calls } = build();
    return { state, calls: withPicture(state, calls) };
  },
] as const);
/** H0's fixtures (H0's tree needs the snap picture). */
const H0_FIXTURES: readonly (readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }])[] = [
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
const S_FIXTURES: readonly (readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }])[] = PASS_FIXTURES;
/** The alarm under the looks (their readers on) on H0's tree, at `target`: the stand-in target, or 1000, where no look registers. */
const laTunables = (target: number): Tunables =>
  withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: { registration: { ...LOOKS_FILED, target }, alarm: { tables: ALARM_TABLES_J2 } } });
const LA_TUNABLES: Tunables = laTunables(LOOKS_FILED.target);
const LA_NONE_TUNABLES: Tunables = laTunables(1000);
/** J2's block with J2RW's men on H0's tree. */
const J2_WON_REP_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J2_WON_REP });

// --- unit helpers -------------------------------------------------------------------------------------

function threat(rusher: string, etaTick: number, approach: ThreatApproach, alignment: RushAlignment = "EDGE", origin: RushThreat["origin"] = "WON_REP"): RushThreat {
  return { rusher: playerId(rusher), alignment, wonAtTick: 0, etaTick, rollRef: `ref-${rusher}`, origin, approach };
}
/** A log that refuses every write: under FIRST_LOOK a look writes nothing. */
const SILENT_LOG = new Proxy({}, { get: (_t, key) => () => { throw new Error(`a FIRST_LOOK look wrote ${String(key)}`); } }) as unknown as PlayEventLog;
const QB = buildScenario().state.players["qb1"]!;
/** A book with no registration of looks (FIRST_LOOK, J2's), the alarm given, on a card declaring every man. */
function alarmBook(alarm: AlarmTunables | undefined, men: readonly (readonly [string, RushAlignment])[]): SightBook {
  const base = buildScenario();
  const rush = men.map(([id, alignment]) => ({ rusher: playerId(id), move: "SPEED" as const, alignment }));
  const defense: DefensivePlayCall = { ...base.calls.defense, rush, shownRush: rush };
  return new SightBook({
    tunables: J2_TUNABLES,
    registration: undefined,
    ...(alarm === undefined ? {} : { alarm }),
    qb: QB,
    sightRng: createRng("pocket-alarm-unit", "book").fork("sight"),
    defense,
    log: SILENT_LOG,
  });
}
const MEN = [
  ["a", "EDGE"],
  ["b", "INTERIOR"],
  ["c", "EDGE"],
  ["d", "INTERIOR"],
  ["f", "EDGE"],
  ["p", "EDGE"],
  ["t", "INTERIOR"],
  ["u", "EDGE"],
] as const;
const id = (s: string): PlayerId => playerId(s);
const J2_ALARM: AlarmTunables = { tables: ALARM_TABLES_J2 };
const ALIGN = (rusher: PlayerId): RushAlignment => (MEN.find(([m]) => m === String(rusher))?.[1] ?? "EDGE");

// --- 1. the moment --------------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.3: the moment (AM-4's alarm)", () => {
  it("each look's moment: the snap look's on his first tick, a beat look's one step on, a top-of-tick look's on its tick, a push's one step after its report, none after a return", () => {
    expect(alarmMomentOf("SNAP", 0, CLOCK)).toBe(0.5);
    for (const t of [0.5, 1.0, 1.5, 2.5]) {
      expect(alarmMomentOf("BEAT", t, CLOCK)).toBe(Number((t + 0.5).toFixed(1)));
      expect(alarmMomentOf("PUSH", t, CLOCK)).toBe(Number((t + 0.5).toFixed(1)));
      expect(alarmMomentOf("TICK", t, CLOCK)).toBe(t);
      expect(alarmMomentOf("RETURN", t, CLOCK)).toBeUndefined();
    }
  });

  it("a bull rusher's falls on the first status tick after his window's first report (w + 0.5, so t_b - 0.5 when t_b is 1.5 s or later, else t_b; at t_b 0.5 the window reports nothing, so a beat look's moment, 1.0, applies) (ADR:3013)", () => {
    const bands = { winMargin: 15, beatenFloor: 5, gainingCap: 4 };
    const grid = { firstTick: 0.5, tickStepSeconds: 0.5, maxTick: 6.0 };
    for (const tb of [1.0, 1.5, 2.0, 2.5, 3.0, 4.0]) {
      const w = pushRegistrationTick(PUSH_WINDOW, tb, { margin: 7, move: "POWER" }, bands, grid);
      expect(w, String(tb)).toBeDefined();
      expect(alarmMomentOf("PUSH", w!, CLOCK), String(tb)).toBe(tb >= 1.5 ? tb - 0.5 : tb);
    }
    // Both window ticks before the play's first: no report, so he is looked for at his creation like anyone, and
    // his alarm falls at a beat look's moment (plan 2.1's reading for this case, CHOSEN).
    expect(pushRegistrationTick(PUSH_WINDOW, 0.5, { margin: 7, move: "POWER" }, bands, grid)).toBeUndefined();
    expect(alarmMomentOf("BEAT", 0.5, CLOCK)).toBe(1.0);
  });

  it("the book sets each EARLY man's alarm at his look's moment; a LATE man has none; FIRST_LOOK grades by the moment with no die and no CHECK", () => {
    const book = alarmBook(J2_ALARM, MEN);
    // The snap look: a has 2.0 s left (EARLY), b 0.5 s (LATE: not more than half a second), c 0.6 s (EARLY).
    // Each origin as the approach module would label it (an UNBLOCKED man is always FREE, approach.ts): b here and d
    // below are men the pickup touched and lost, both THROUGH from the interior by the card's row 3 (MEN declares
    // each INTERIOR, the alignment approach.ts reads).
    book.snapLooks([threat("a", 2.0, "FREE", "EDGE", "UNBLOCKED"), threat("b", 0.5, "THROUGH", "INTERIOR", "PICKUP_LOST"), threat("c", 0.6, "FREE", "EDGE", "UNBLOCKED")]);
    expect(["a", "b", "c"].map((m) => book.gradeOf(id(m)))).toEqual(["EARLY", "LATE", "EARLY"]);
    expect(["a", "b", "c"].map((m) => book.looksAt(id(m)))).toEqual([0, 0, 0]);
    expect(["a", "b", "c"].map((m) => book.alarmDueAt(id(m)))).toEqual([0.5, undefined, 0.5]);
    expect(book.alarmOf(id("b"))).toBeUndefined();
    // A top-of-tick look at 1.0: on that tick. A beat look after the line battle of 1.0: on 1.5.
    book.topOfTickLooks(1.0, [threat("d", 2.5, "THROUGH", "INTERIOR", "PICKUP_LOST")]);
    expect(book.alarmDueAt(id("d"))).toBe(1.0);
    book.noteCreation(threat("t", 2.5, "THROUGH", "INTERIOR"), 1.0);
    book.beatLooks(1.0);
    expect(book.alarmDueAt(id("t"))).toBe(1.5);
    // A push at his window's first report, 1.0: on 1.5, with no look.
    book.registerPush(id("p"), 1.0);
    expect(book.gradeOf(id("p"))).toBe("EARLY");
    expect(book.alarmDueAt(id("p"))).toBe(1.5);
    // A beat look with half a second left: LATE, no alarm.
    book.noteCreation(threat("u", 2.0, "ARC"), 1.5);
    book.beatLooks(1.5);
    expect(book.gradeOf(id("u"))).toBe("LATE");
    expect(book.alarmOf(id("u"))).toBeUndefined();
  });

  it("none after a return: a pending alarm is dropped when he comes round behind, and the :return look's registration sets none", () => {
    const book = alarmBook(J2_ALARM, MEN);
    book.topOfTickLooks(1.0, [threat("a", 3.0, "ARC")]);
    expect(book.alarmDueAt(id("a"))).toBe(1.0);
    book.cameRoundBehind(1.0, [{ rusher: id("a"), threat: threat("a", 3.5, "ARC") }]);
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("DROPPED");
    expect(book.alarmDueAt(id("a"))).toBeUndefined();
    // The :return look (a moment under FIRST_LOOK) registers him again, with no alarm; a later look draws none.
    book.cameRoundBehind(1.5, [{ rusher: id("a"), threat: threat("a", 4.0, "ARC") }]);
    expect(book.isRegistered(id("a"))).toBe(true);
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("DROPPED");
    // A man whose first registration came after a return (none at the snap) gets no alarm either.
    const late = alarmBook(J2_ALARM, MEN);
    late.cameRoundBehind(1.0, [{ rusher: id("c"), threat: threat("c", 3.0, "ARC") }]);
    expect(late.gradeOf(id("c"))).toBe("EARLY");
    expect(late.alarmOf(id("c"))).toBeUndefined();
  });

  it("without the alarm the book sets none, and FIRST_LOOK's grade stands", () => {
    const book = alarmBook(undefined, MEN);
    book.snapLooks([threat("a", 2.0, "FREE", "EDGE", "UNBLOCKED")]);
    expect(book.gradeOf(id("a"))).toBe("EARLY");
    expect(book.alarmOf(id("a"))).toBeUndefined();
  });
});

// --- 2. the book's alarms --------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.3: the book's alarms", () => {
  it("one alarm a rusher a play: fired once, never set again (a push after his registration, a return's look)", () => {
    const book = alarmBook(J2_ALARM, MEN);
    book.snapLooks([threat("a", 2.0, "FREE", "EDGE", "UNBLOCKED")]);
    const due = book.alarmsDue(0.5, [threat("a", 2.0, "FREE", "EDGE", "UNBLOCKED")], ALIGN);
    expect(due.map((d) => [String(d.rusher), d.approach])).toEqual([["a", "FREE"]]);
    book.fire(id("a"));
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("FIRED");
    expect(() => book.fire(id("a"))).toThrow("no alarm pending for a");
    book.registerPush(id("a"), 1.0);
    book.cameRoundBehind(1.5, [{ rusher: id("a"), threat: threat("a", 3.0, "ARC") }]);
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("FIRED");
    expect(book.alarmsDue(3.0, [threat("a", 3.5, "ARC")], ALIGN)).toEqual([]);
  });

  it("an alarm due while his man is off the list waits for his next threat and falls the tick after the line battle creates it; a push's falls with no threat on the list", () => {
    const book = alarmBook(J2_ALARM, MEN);
    book.topOfTickLooks(1.0, [threat("a", 3.0, "ARC")]);
    // Due on 1.0, but his threat reset before the picks: he waits, and is not due again on a later tick.
    expect(book.alarmsDue(1.0, [], ALIGN)).toEqual([]);
    expect(book.alarmDueAt(id("a"))).toBeUndefined();
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("PENDING");
    expect(book.alarmsDue(1.5, [threat("a", 3.0, "ARC")], ALIGN)).toEqual([]);
    // The line battle of 2.0 creates his next threat: no beat look (he is registered), the alarm falls on 2.5.
    book.noteCreation(threat("a", 3.5, "THROUGH"), 2.0);
    book.beatLooks(2.0);
    expect(book.alarmDueAt(id("a"))).toBe(2.5);
    expect(book.alarmsDue(2.0, [threat("a", 3.5, "THROUGH")], ALIGN)).toEqual([]);
    expect(book.alarmsDue(2.5, [threat("a", 3.5, "THROUGH")], ALIGN).map((d) => d.approach)).toEqual(["THROUGH"]);
    // A bull rusher's: PUSH's table and his matchup's alignment when his threat is not on the list yet.
    book.registerPush(id("d"), 1.0);
    const push = book.alarmsDue(1.5, [], ALIGN);
    expect(push.map((d) => [String(d.rusher), d.approach, d.alignment, d.threat])).toEqual([["d", "PUSH", "INTERIOR", undefined]]);
  });

  it("an alarm due on the tick whose line battle creates his threat again falls on the next tick, never lost; with the new record on the list already it falls on time (the side review of 2.3, moments-1)", () => {
    const book = alarmBook(J2_ALARM, MEN);
    // A beat look on 1.0: his alarm is due on 1.5.
    book.noteCreation(threat("t", 3.0, "THROUGH", "INTERIOR"), 1.0);
    book.beatLooks(1.0);
    expect(book.alarmDueAt(id("t"))).toBe(1.5);
    // His threat is gone by 1.5, and the line battle of 1.5 creates his next one after the tick's list was built.
    book.noteCreation(threat("t", 3.5, "THROUGH", "INTERIOR"), 1.5);
    book.beatLooks(1.5);
    expect(book.alarmsDue(1.5, [], ALIGN)).toEqual([]);
    expect(book.alarmDueAt(id("t"))).toBe(2.0);
    expect(book.alarmsDue(2.0, [threat("t", 3.5, "THROUGH", "INTERIOR")], ALIGN).map((d) => [String(d.rusher), d.approach])).toEqual([["t", "THROUGH"]]);
    // A list that holds the record created on 1.5 already (a shed's list, rebuilt from the live threats): due on 1.5.
    const shed = alarmBook(J2_ALARM, MEN);
    shed.noteCreation(threat("t", 3.0, "THROUGH", "INTERIOR"), 1.0);
    shed.beatLooks(1.0);
    shed.noteCreation(threat("t", 3.5, "THROUGH", "INTERIOR"), 1.5);
    shed.beatLooks(1.5);
    expect(shed.alarmsDue(1.5, [threat("t", 3.5, "THROUGH", "INTERIOR")], ALIGN).map((d) => [String(d.rusher), d.approach])).toEqual([["t", "THROUGH"]]);
    // A creation on an earlier tick changes nothing: off the list on 1.5, he waits for his next threat, as before.
    const earlier = alarmBook(J2_ALARM, MEN);
    earlier.noteCreation(threat("t", 3.0, "THROUGH", "INTERIOR"), 1.0);
    earlier.beatLooks(1.0);
    expect(earlier.alarmsDue(1.5, [], ALIGN)).toEqual([]);
    expect(earlier.alarmDueAt(id("t"))).toBeUndefined();
    expect(earlier.alarmOf(id("t"))).toBe<AlarmState>("PENDING");
  });

  it("fold, fire and drop: each ends a pending alarm once; dropAlarms ends every one still pending", () => {
    const book = alarmBook(J2_ALARM, MEN);
    book.snapLooks([threat("a", 2.0, "FREE", "EDGE", "UNBLOCKED"), threat("c", 2.5, "FREE", "EDGE", "UNBLOCKED"), threat("d", 3.0, "FREE", "INTERIOR", "UNBLOCKED")]);
    book.fold(id("a"));
    book.fire(id("c"));
    book.dropAlarms();
    expect(["a", "c", "d"].map((m) => book.alarmOf(id(m)))).toEqual(["FOLDED", "FIRED", "DROPPED"]);
    expect(() => book.fold(id("d"))).toThrow("no alarm pending for d");
    book.dropAlarms();
    expect(book.alarmOf(id("a"))).toBe<AlarmState>("FOLDED");
  });

  it("men WON_REP (J2RW's test at the book): no FREE man and no man the line never beat has one; each ARC, THROUGH and PUSH man's falls at J2's moment", () => {
    const seams = (book: SightBook): void => {
      // At the snap: a free runner (FREE) and a looper the line never touched (THROUGH), neither created by a won rep.
      book.snapLooks([threat("f", 2.0, "FREE", "EDGE", "UNBLOCKED"), threat("t", 2.5, "THROUGH", "INTERIOR", "STUNT_LOOPER")]);
      // The line battle of 1.0: a won rep's ARC man and a late block's won rep (THROUGH).
      book.noteCreation(threat("a", 3.0, "ARC"), 1.0);
      book.noteCreation(threat("b", 3.0, "THROUGH", "INTERIOR", "PICKUP_LOST"), 1.0);
      book.beatLooks(1.0);
      // A bull rusher's window.
      book.registerPush(id("p"), 1.0);
      // A man on the list no line battle created, looked at the top of 1.5: a blitzer the pickup touched and lost
      // (RAN_THROUGH), ARC on the edge by the card's row 3 (an UNBLOCKED man is always FREE, approach.ts).
      book.topOfTickLooks(1.5, [threat("u", 3.0, "ARC", "EDGE", "PICKUP_LOST")]);
    };
    const j2 = alarmBook(J2_ALARM, MEN);
    const rw = alarmBook({ tables: ALARM_TABLES_J2, men: "WON_REP" }, MEN);
    seams(j2);
    seams(rw);
    const at = (book: SightBook): (number | undefined)[] => ["f", "t", "a", "b", "p", "u"].map((m) => book.alarmDueAt(id(m)));
    expect(at(j2)).toEqual([0.5, 0.5, 1.5, 1.5, 1.5, 1.5]);
    expect(at(rw)).toEqual([undefined, undefined, 1.5, 1.5, 1.5, undefined]);
    // Every man is registered either way: the leaf narrows the alarm, not the sight.
    for (const m of ["f", "t", "a", "b", "p", "u"]) expect(rw.isRegistered(id(m)), m).toBe(true);
  });
});

// --- 3. the picks' parts ----------------------------------------------------------------------------------

describe("ADR-089 step 7, plan §2.3: the tables, must act's setter, D36's order, the moves and the side", () => {
  const T = J2_TUNABLES;
  const args = (table: readonly AlarmTableEntry[], over: Partial<ApproachTableArgs> = {}): ApproachTableArgs => ({
    tunables: T,
    qb: QB,
    table,
    urgency: 0,
    threats: [],
    climbLane: "INTERIOR",
    stepUpsUsed: 0,
    throwawayAvailable: false,
    ...over,
  });
  const RESPONSE: Readonly<Record<string, string>> = { HOLD: "STAND_IN", STEP_UP: "STEP_UP", ESCAPE: "ESCAPE" };
  /**
   * The table by hand: each row's `appealFrom` at the urgency, then THROWAWAY at today's spec when the throwaway rule
   * allows it, ranked best first, ties in that order (THROWAWAY last).
   */
  const byHand = (table: readonly AlarmTableEntry[], urgency: number, laneOpen: boolean, throwaway: boolean): { response: string; appeal: number }[] =>
    [
      ...table
        .filter((r) => r.option !== "STEP_UP" || laneOpen)
        .map((r) => ({
          response: RESPONSE[r.option]!,
          appeal: appealFrom(T, QB, r.appeal, urgency) + (r.option === "ESCAPE" && !laneOpen ? T.pocketMovement.appeal.escape.noClimbLaneBonus : 0),
        })),
      ...(throwaway ? [{ response: "THROWAWAY", appeal: appealFrom(T, QB, T.pocketMovement.appeal.throwaway, urgency) }] : []),
    ]
      .map((x, i) => ({ ...x, i }))
      .sort((x, y) => y.appeal - x.appeal || x.i - y.i)
      .map(({ response, appeal: a }) => ({ response, appeal: a }));

  it("each approach's table at urgency 0 and at must act's, by hand, THROWAWAY offered or not: STEP_UP only with the lane open, noClimbLaneBonus on ESCAPE when it is shut, THROWAWAY at today's spec and slope, last at a tie", () => {
    const shut = [threat("b", 2.0, "THROUGH", "INTERIOR")];
    expect(climbLaneOpen(T, shut, 0, "INTERIOR")).toBe(false);
    for (const approach of ["PUSH", "ARC", "THROUGH", "FREE"] as const) {
      const table = ALARM_TABLES_J2[approach];
      for (const urgency of [0, 1, 2, 3]) {
        for (const throwawayAvailable of [false, true]) {
          const k = `${approach} ${urgency}${throwawayAvailable ? ", THROWAWAY offered" : ""}`;
          expect(rankApproachTable(args(table, { urgency, throwawayAvailable })), k).toEqual(byHand(table, urgency, true, throwawayAvailable));
          expect(rankApproachTable(args(table, { urgency, threats: shut, throwawayAvailable })), `${k}, shut`).toEqual(byHand(table, urgency, false, throwawayAvailable));
        }
      }
    }
    // The appeals move with urgency by each option's slope: HOLD -6, ESCAPE +5, STEP_UP -2 and THROWAWAY +8 (today's
    // specs, CHOSEN in tunables.ts), so at urgency 2 THROWAWAY passes HOLD on ARC's table for qb1 (the side review of
    // 2.3, tables-4).
    const at0 = rankApproachTable(args(ALARM_TABLES_J2.ARC, { throwawayAvailable: true }));
    const at2 = rankApproachTable(args(ALARM_TABLES_J2.ARC, { urgency: 2, throwawayAvailable: true }));
    const appealOf = (r: readonly SightResponseAppeal[], x: string): number => r.find((e) => e.response === x)!.appeal;
    expect(["STAND_IN", "ESCAPE", "STEP_UP", "THROWAWAY"].map((x) => appealOf(at2, x) - appealOf(at0, x))).toEqual([-12, 10, -4, 16]);
    expect([at0.map((r) => r.response), at2.map((r) => r.response)]).toEqual([
      ["STEP_UP", "STAND_IN", "THROWAWAY", "ESCAPE"],
      ["STEP_UP", "THROWAWAY", "STAND_IN", "ESCAPE"],
    ]);
  });

  it("ties keep the table's written order, THROWAWAY last at today's spec; a spent escape is not offered; SLIDE_POCKET offered only when a slide is open (2.5) and SIDESTEP only against an eligible man (2.4); an empty list is refused", () => {
    const even = appeal(50, [], 0);
    const hold = { option: "HOLD" as const, appeal: even };
    const escape = { option: "ESCAPE" as const, appeal: even };
    // Today's throwaway spec at the tie's appeal (a test patch: the shipped spec's values are fixed in the type).
    const throwaway = { base: 50, terms: [], perUrgencyStep: 0 } as unknown as Tunables["pocketMovement"]["appeal"]["throwaway"];
    const flat: Tunables = { ...T, pocketMovement: { ...T.pocketMovement, appeal: { ...T.pocketMovement.appeal, throwaway } } };
    const lane = { tunables: flat };
    expect(rankApproachTable(args([hold, escape], { ...lane, throwawayAvailable: true })).map((r) => r.response)).toEqual(["STAND_IN", "ESCAPE", "THROWAWAY"]);
    expect(rankApproachTable(args([escape, hold], { ...lane, throwawayAvailable: true })).map((r) => r.response)).toEqual(["ESCAPE", "STAND_IN", "THROWAWAY"]);
    // THROWAWAY at today's spec (`pocketMovement.appeal.throwaway`), wherever its appeal ranks it.
    const withThrow = rankApproachTable(args(ALARM_TABLES_J2.FREE, { throwawayAvailable: true }));
    expect(withThrow.find((r) => r.response === "THROWAWAY")?.appeal).toBe(appealFrom(T, QB, T.pocketMovement.appeal.throwaway, 0));
    expect(rankApproachTable(args(ALARM_TABLES_J2.FREE, { escapeAvailable: false })).map((r) => r.response)).toEqual(["STAND_IN"]);
    expect(rankApproachTable(args(ALARM_TABLES_J2.FREE, { escapeAvailable: true })).map((r) => r.response).sort()).toEqual(["ESCAPE", "STAND_IN"]);
    // Since 2.5 a SLIDE_POCKET row is not refused: with no slide open (`slideOffered` left out) it is not offered.
    const slideRow = { option: "SLIDE_POCKET" as const, appeal: even };
    expect(rankApproachTable(args([hold, slideRow])).map((r) => r.response)).toEqual(["STAND_IN"]);
    expect(rankApproachTable(args([hold, slideRow], { slideOffered: false })).map((r) => r.response)).toEqual(["STAND_IN"]);
    expect(rankApproachTable(args([hold, slideRow], { slideOffered: true })).map((r) => r.response)).toEqual(["STAND_IN", "SLIDE_POCKET"]);
    expect(rankApproachTable(args([slideRow, hold], { slideOffered: true })).map((r) => r.response)).toEqual(["SLIDE_POCKET", "STAND_IN"]);
    // Since 2.4 a SIDESTEP row is not refused: with no eligible man (`sidestepAgainst` left out) it is not offered.
    const sidestepRow = { option: "SIDESTEP" as const, appeal: even };
    expect(rankApproachTable(args([hold, sidestepRow])).map((r) => r.response)).toEqual(["STAND_IN"]);
    expect(rankApproachTable(args([hold, sidestepRow], { sidestepAgainst: "FREE" })).map((r) => r.response)).toEqual(["STAND_IN", "SIDESTEP"]);
    expect(() => rankApproachTable(args([{ option: "STEP_UP", appeal: even }], { threats: [threat("b", 2.0, "THROUGH", "INTERIOR")] }))).toThrow("an approach table with no option open");
  });

  it("must act's setter: the nearest registered threat within the half second, ties EDGE and then the id; none when no man is that close", () => {
    const list = [threat("b", 1.4, "THROUGH", "INTERIOR"), threat("c", 1.4, "ARC", "EDGE"), threat("a", 1.4, "ARC", "EDGE"), threat("d", 2.0, "FREE", "INTERIOR")];
    expect(String(mustActSetter(T, list, 1.0)?.rusher)).toBe("a");
    expect(String(mustActSetter(T, [threat("b", 1.3, "THROUGH", "INTERIOR"), ...list], 1.0)?.rusher)).toBe("b");
    expect(mustActSetter(T, list, 0.5)).toBeUndefined();
    expect(mustActSetter(T, [], 1.0)).toBeUndefined();
  });

  it("D36's order: the nearest etaTick first, then EDGE, then the rusher's id; a bull rusher with no threat on the list after every man with one", () => {
    const due = (rusher: string, eta: number | undefined, alignment: RushAlignment): AlarmDue => ({
      rusher: id(rusher),
      threat: eta === undefined ? undefined : threat(rusher, eta, "ARC", alignment),
      approach: eta === undefined ? "PUSH" : "ARC",
      alignment,
    });
    const list = [due("b", 2.0, "INTERIOR"), due("c", 1.5, "INTERIOR"), due("d", 1.5, "EDGE"), due("a", undefined, "EDGE"), due("aa", 1.5, "EDGE")];
    expect([...list].sort(d36Order("EDGE")).map((d) => String(d.rusher))).toEqual(["aa", "d", "c", "b", "a"]);
    expect([...list].sort(d36Order("INTERIOR")).map((d) => String(d.rusher))).toEqual(["c", "aa", "d", "b", "a"]);
  });

  it("the list after a pick's moves: each man's record as the move left it, none when it retired him, no man added", () => {
    const x = threat("x", 2.0, "ARC");
    const y = threat("y", 2.5, "THROUGH");
    const z = threat("z", 3.0, "FREE");
    const x2 = threat("x", 2.5, "ARC");
    const before = new Map<string, RushThreat | undefined>([["x", x], ["y", y], ["z", z], ["w", undefined]]);
    const now = new Map<string, RushThreat | undefined>([["x", x2], ["y", undefined], ["z", z], ["w", threat("w", 2.0, "ARC")]]);
    expect(afterMoves([x, y, z], before, now)).toEqual([x2, z]);
    expect(afterMoves([x, y, z], before, before)).toEqual([x, y, z]);
  });

  it("the side at an alarm: away from the alarm's own man (SET_OFF); with no side for him NEAREST over the men he has registered, a nearer man nobody registered not deciding it", () => {
    const sides = new Map<string, RunSide | undefined>([["a", "LEFT"], ["b", "RIGHT"], ["n", "LEFT"], ["s", undefined]]);
    const facts = (over: Partial<BreakSideFacts>): BreakSideFacts => ({ tick: 1.0, forced: true, threats: [], sides, pickFace: 7, ...over });
    // The alarm's man a, on the left, far out: SET_OFF sends him right, though b is nearer on the right.
    expect(breakSide(T, facts({ setOffBy: id("a"), threats: [threat("a", 3.0, "FREE"), threat("b", 1.2, "ARC")] }))).toEqual({ side: "RIGHT", rule: "SET_OFF" });
    // No side for the alarm's man: NEAREST over the registered list (b, right): left. The nearer n (left) is live
    // and not registered, and the list the alarm's caller hands in is the men his book has registered
    // (`registeredOf`, as passPlay's `soundAlarms` builds it under the looks), so n does not decide it; handed in,
    // he would (right). By hand, as no alarm in play on these fixtures has such a man (the side review of 2.3,
    // readings-1; the in-play test below).
    const book = alarmBook(J2_ALARM, [["s", "EDGE"], ["b", "EDGE"], ["n", "EDGE"]]);
    book.snapLooks([threat("s", 2.0, "THROUGH"), threat("b", 2.0, "ARC")]);
    const live = [threat("s", 2.0, "THROUGH"), threat("b", 2.0, "ARC"), threat("n", 1.2, "ARC")];
    const registered = book.registeredOf(live);
    expect(registered.map((t) => String(t.rusher))).toEqual(["s", "b"]);
    expect(breakSide(T, facts({ setOffBy: id("s"), threats: registered }))).toEqual({ side: "LEFT", rule: "NEAREST" });
    expect(breakSide(T, facts({ setOffBy: id("s"), threats: live }))).toEqual({ side: "RIGHT", rule: "NEAREST" });
    // At must act (no man set it off by an alarm), SET_OFF reads the registered men within the half second.
    expect(breakSide(T, facts({ threats: [threat("b", 1.4, "ARC"), threat("a", 3.0, "ARC")] }))).toEqual({ side: "LEFT", rule: "SET_OFF" });
  });
});

// --- 4. in play --------------------------------------------------------------------------------------------

/** Every play of an arm over its fixtures and seeds. */
function* plays(tunables: Tunables, fixtures: typeof H0_FIXTURES, seeds: number, tag: string): Generator<{ readonly where: string; readonly p: Played; readonly rolls: Roll[]; readonly calls: PlayCalls }> {
  for (const [fixture, build] of fixtures) {
    for (let i = 0; i < seeds; i++) {
      const { state, calls } = build();
      const p = played(state, calls, `alarm-${tag}-${fixture}-${i}`, tunables);
      yield { where: `${tag}, ${fixture}, ${i}`, p, rolls: rollsOf(p.events), calls };
    }
  }
}
const SEEDS = 30;

/**
 * A carry (reading 16 of part 2.3; the side review of the alarm fix, alarmfix-2): his alarm was due on one or more
 * earlier ticks, and on each the tick's last `:alarm` pick was an ESCAPE or a SIDESTEP with no drop after it before
 * the next list was read, so it ended that tick's alarms with him still in the pocket (passPlay.ts, `soundAlarms`).
 */
function carriedTo(seq: readonly Seen[], rusher: string, t: number): boolean {
  const ticks = [...new Set(seq.flatMap((x) => (x.kind === "due" && x.tick < t - EPS && x.due.some((d) => String(d.rusher) === rusher) ? [x.tick.toFixed(1)] : [])))];
  return (
    ticks.length > 0 &&
    ticks.every((u) => {
      const k = seq.flatMap((x, n) => (x.kind === "pick" && alarmOf(x.label)?.tick.toFixed(1) === u ? [n] : [])).at(-1);
      if (k === undefined) return false;
      const pick = seq[k];
      if (pick?.kind !== "pick" || (pick.response !== "ESCAPE" && pick.response !== "SIDESTEP")) return false;
      const next = seq.findIndex((x, n) => n > k && x.kind === "due");
      return !seq.slice(k + 1, next < 0 ? undefined : next).some((x) => x.kind === "drop");
    })
  );
}

describe("ADR-089 step 7, plan §2.3: the alarm in play (arm J2)", () => {
  it("each :alarm is one d100 pocket_movement CHECK on movement/t<tick>/<rusherId>:alarm, then the decision it picked; FIRST_LOOK draws no die and writes no CHECK", () => {
    const counts: Record<string, number> = {};
    const bump = (k: string): void => void (counts[k] = (counts[k] ?? 0) + 1);
    for (const { where, p, rolls } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      expect(p.records, where).toEqual([]);
      expect(rolls.some((r) => r.label.includes("/sight/")), where).toBe(false);
      const picks = p.seq.flatMap((s) => (s.kind === "pick" && alarmOf(s.label) !== undefined ? [s] : []));
      const alarms = rolls.filter((r) => alarmOf(r.label) !== undefined);
      expect(alarms.map((r) => r.label), where).toEqual(picks.map((s) => s.label));
      alarms.forEach((r, k) => {
        const a = alarmOf(r.label)!;
        expect([r.type, r.checkKind, r.die], where).toEqual(["CHECK", "pocket_movement", "d100"]);
        expect(r.tick, where).toBe(a.tick);
        const response = picks[k]!.response;
        bump(`alarm ${response}`);
        const decision = DECISION[response];
        const after = p.events.slice(r.index + 1);
        if (decision === undefined) {
          // An escape: its own roll on the tick's movement fork comes next, before any decision.
          const next = rollsOf(after)[0];
          expect(next?.label.endsWith(`/movement/t${a.tick.toFixed(1)}:scramble`), where).toBe(true);
        } else {
          const next = after.find((e) => e.event.type === "QB_DECISION");
          expect(next?.event.type === "QB_DECISION" ? next.event.payload.choice : undefined, where).toBe(decision);
        }
      });
      bump("plays");
      if (alarms.length > 0) bump("plays with an alarm");
    }
    expect(counts["plays with an alarm"] ?? 0, JSON.stringify(counts)).toBeGreaterThan(50);
    for (const k of ["alarm ESCAPE", "alarm STAND_IN", "alarm STEP_UP"]) expect(counts[k] ?? 0, `${k}: ${JSON.stringify(counts)}`).toBeGreaterThan(0);
  });

  it("each moment in play: every alarm a seam sets falls at its moment, an EARLY man's only; a fired one on that tick, or later only after it waited for his next threat (never a push's), after a re-arm to the next tick (his threat created on its due tick, off that tick's list) or after a carry (earlier ticks' alarm picks ended by an ESCAPE or a SIDESTEP in the pocket); none is lost", () => {
    const counts: Record<string, number> = {};
    const bump = (k: string): void => void (counts[k] = (counts[k] ?? 0) + 1);
    const arms: readonly (readonly [string, Tunables, typeof H0_FIXTURES])[] = [
      ["j2", J2_TUNABLES, H0_FIXTURES],
      ["j2 on shape S", J2W_TUNABLES, S_FIXTURES],
    ];
    for (const [tag, tunables, fixtures] of arms) {
      for (const { where, p, rolls } of plays(tunables, fixtures, SEEDS, tag)) {
        const fired = new Map(rolls.flatMap((r) => (alarmOf(r.label) === undefined ? [] : [[alarmOf(r.label)!.rusher, alarmOf(r.label)!.tick] as const])));
        for (const s of p.seq) {
          if (s.kind !== "set") continue;
          const expected = s.by === "SNAP" ? 0.5 : s.by === "TICK" ? s.tick : Number((s.tick + 0.5).toFixed(1));
          expect(s.at, `${where}: ${s.rusher} by ${s.by} at ${s.tick}`).toBe(expected);
          expect(p.book!.gradeOf(id(s.rusher)), where).toBe("EARLY");
          bump(`set by ${s.by}`);
          const t = fired.get(s.rusher);
          if (t === undefined) continue;
          if (Math.abs(t - expected) < EPS) bump(`fired at its moment by ${s.by}`);
          else {
            // An alarm falls later only after it waited for his next threat (never a push's); after a re-arm,
            // when his threat was created on its due tick after that tick's list was built, so alarmsDue moved it
            // one step on (the side review of 2.3, moments-1; alarmfix-1); or after a carry, due on earlier ticks
            // whose alarm picks an ESCAPE or a SIDESTEP ended with him in the pocket (`carriedTo`).
            expect(t > expected, `${where}: ${s.rusher}`).toBe(true);
            const waited = p.seq.some((x) => x.kind === "wait" && x.rusher === s.rusher);
            const rearmed = p.seq.some((x) => x.kind === "rearm" && x.by === "due" && x.rusher === s.rusher && x.at <= t + EPS);
            const carried = carriedTo(p.seq, s.rusher, t);
            expect(waited || rearmed || carried, `${where}: ${s.rusher} at ${t}`).toBe(true);
            if (waited) {
              expect(s.by, where).not.toBe("PUSH");
              bump("fired after waiting");
            } else if (rearmed) bump("fired after a re-arm");
            else bump(`fired after a carry, set by ${s.by}`);
          }
        }
        // A wait ends only by a re-arm on a later creation (or never), and no alarm is lost: none is left
        // pending after its due tick, waiting with his threat on the list or with its due tick not moved one
        // step on (the spy writes either as lost; alarmfix-3).
        for (const x of p.seq) if (x.kind === "rearm") bump(`re-armed by ${x.by}`);
        expect(p.seq.filter((x) => x.kind === "lost"), where).toEqual([]);
        // A LATE man never has an alarm.
        for (const [m] of fired) expect(p.book!.gradeOf(id(m)), where).toBe("EARLY");
      }
    }
    console.log(`2.3 moments: ${JSON.stringify(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/h-counts/alarm.log; the same as
    // 2026-12-03's step7/fix410/build/logs/eng-a/measure/e4-final.log, its line 6): set by SNAP 179, by BEAT 116 and by
    // PUSH 11; fired at its moment by SNAP 96, by BEAT 17 and by PUSH 8.
    for (const k of ["set by SNAP", "set by BEAT", "set by PUSH", "fired at its moment by SNAP", "fired at its moment by BEAT", "fired at its moment by PUSH"]) {
      expect(counts[k] ?? 0, `${k}: ${JSON.stringify(counts)}`).toBeGreaterThan(0);
    }
    // Carries are counted apart from waits and re-arms. MEASURED on these seeds (2026-12-03,
    // step7/fix410/build/logs/eng-a/measure/e4-final.log): 11 fired after a carry, all set by the snap look, and
    // none after a wait or a re-arm, as no alarm waited or was re-armed in play. The book's tests above hold those: an
    // alarm due while his man is off the list, and one due on the tick his threat is created again (moments-1).
    const carried = Object.entries(counts).filter(([k]) => k.startsWith("fired after a carry")).reduce((n, [, v]) => n + v, 0);
    expect(carried, JSON.stringify(counts)).toBeGreaterThan(5);
  });

  it("at most one :alarm a rusher a play, none on must act's tick (AM-4 items 6 and 5): every alarm due there folds into must act's one pick; each fire follows its own pick", () => {
    const counts: Record<string, number> = {};
    const bump = (k: string): void => void (counts[k] = (counts[k] ?? 0) + 1);
    for (const { where, p, rolls } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      const alarms = rolls.flatMap((r) => (alarmOf(r.label) === undefined ? [] : [alarmOf(r.label)!]));
      const men = alarms.map((a) => a.rusher);
      expect(new Set(men).size, where).toBe(men.length);
      const mustActTicks = new Set(rolls.flatMap((r) => (MOVEMENT.test(r.label) ? [Number(MOVEMENT.exec(r.label)![1]).toFixed(1)] : [])));
      for (const a of alarms) expect(mustActTicks.has(a.tick.toFixed(1)), `${where}: ${a.rusher} at ${a.tick}`).toBe(false);
      let dueTick: number | undefined;
      p.seq.forEach((s, k) => {
        if (s.kind === "due") dueTick = s.tick;
        if (s.kind === "fold") {
          // The next pick is must act's, on the same tick: the table's (`:movement`) or today's.
          const next = p.seq.slice(k + 1).find((x) => x.kind === "pick" || x.kind === "today");
          const label = next?.kind === "pick" || next?.kind === "today" ? next.label : "";
          expect(label.endsWith(`/movement/t${dueTick!.toFixed(1)}:movement`), `${where}: fold of ${s.rusher}`).toBe(true);
          bump("folds");
        }
        if (s.kind === "fire") {
          const prev = p.seq.slice(0, k).reverse().find((x) => x.kind === "pick");
          expect(prev?.kind === "pick" ? prev.label.endsWith(`/${s.rusher}:alarm`) : false, `${where}: fire of ${s.rusher}`).toBe(true);
          bump("fires");
        }
      });
      // The book's account: one state an alarm, FOLDED exactly where a fold was recorded.
      const folds = p.seq.filter((s) => s.kind === "fold").map((s) => (s as { rusher: string }).rusher);
      for (const m of folds) expect(p.book!.alarmOf(id(m)), where).toBe("FOLDED");
      expect(p.seq.filter((s) => s.kind === "fire").length, where).toBe(alarms.length);
    }
    expect(counts["folds"] ?? 0, JSON.stringify(counts)).toBeGreaterThan(0);
    expect(counts["fires"] ?? 0, JSON.stringify(counts)).toBeGreaterThan(50);
  });

  it("D36's order on a tick with more than one alarm: nearest etaTick, then EDGE, then the id, each pick reading the list as the moves before it left it", () => {
    let shared = 0;
    const cmp = (a: AlarmDue, b: AlarmDue): number => {
      const ea = a.threat?.etaTick ?? Infinity;
      const eb = b.threat?.etaTick ?? Infinity;
      if (ea !== eb) return ea - eb;
      if (a.alignment !== b.alignment) return a.alignment === "EDGE" ? -1 : 1;
      return String(a.rusher) < String(b.rusher) ? -1 : 1;
    };
    for (const { where, p } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      let last: Extract<Seen, { kind: "due" }> | undefined;
      let tickPicks = 0;
      for (const s of p.seq) {
        if (s.kind === "due") {
          if (last === undefined || Math.abs(last.tick - s.tick) > EPS) tickPicks = 0;
          last = s;
          // Each list the picks read is in D36's order, and holds only men on the list it was read from (a push's aside).
          expect([...s.due].sort(cmp).map((d) => String(d.rusher)), where).toEqual(s.due.map((d) => String(d.rusher)));
          for (const d of s.due) if (d.threat !== undefined) expect(s.list, where).toContain(String(d.rusher));
        }
        if (s.kind === "pick" && alarmOf(s.label) !== undefined) {
          expect(String(last?.due[0]?.rusher), `${where}: ${s.label}`).toBe(alarmOf(s.label)!.rusher);
          tickPicks += 1;
          if (tickPicks === 2) shared += 1;
        }
      }
    }
    // MEASURED: see the stage note.
    expect(shared).toBeGreaterThan(0);
  });

  it("the alarm comes after the throw checks, and any alarm pick ends the tick: no read, no clean pick, no must act, no clock throwaway after it", () => {
    let readsBefore = 0;
    let holds = 0;
    for (const { where, p, rolls } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      const alarmTicks = new Set(rolls.flatMap((r) => (alarmOf(r.label) === undefined ? [] : [r.tick.toFixed(1)])));
      for (const t of alarmTicks) {
        const onTick = rolls.filter((r) => r.tick.toFixed(1) === t);
        const first = onTick.findIndex((r) => alarmOf(r.label) !== undefined);
        if (onTick.slice(0, first).some((r) => r.label.includes("/qbread/"))) readsBefore += 1;
        for (const r of onTick.slice(first)) {
          expect(r.label.includes("/qbread/") || /:(clean|movement|deadline)$/.test(r.label), `${where}: ${r.label} after the alarm at ${t}`).toBe(false);
        }
        const firstIndex = onTick[first]!.index;
        const nextTick = p.events.findIndex((e, k) => k > firstIndex && e.event.type === "TICK");
        const rest = p.events.slice(firstIndex + 1, nextTick < 0 ? undefined : nextTick);
        expect(rest.some((e) => e.event.type === "THROWAWAY" && e.event.payload.cause === "CLOCK_EXPIRED"), where).toBe(false);
      }
      // An alarm HOLD: the tick ends on it unless another alarm of the same tick follows (D36).
      p.seq.forEach((s, k) => {
        if (s.kind !== "pick" || alarmOf(s.label) === undefined || s.response !== "STAND_IN") return;
        holds += 1;
        const t = alarmOf(s.label)!.tick;
        const next = p.seq.slice(k + 1).find((x) => x.kind === "pick" || x.kind === "today");
        if (next === undefined) return;
        const label = next.kind === "pick" || next.kind === "today" ? next.label : "";
        const sameTick = label.includes(`/movement/t${t.toFixed(1)}/`) || label.includes(`/movement/t${t.toFixed(1)}:`);
        expect(!sameTick || alarmOf(label) !== undefined, `${where}: ${label} after a HOLD at ${t}`).toBe(true);
      });
    }
    expect(readsBefore).toBeGreaterThan(0);
    expect(holds).toBeGreaterThan(0);
  });

  it("the alarm comes after every throw check: a play that ends in a THROW or a CHECKDOWN on tick t, at the normal bar, after the checkdown look or below the bar (D23's or the desperation throw), with an alarm still pending and due by t, has no :alarm on t (the side reviews of 2.3, sequence-1, and of the alarm fix, alarmfix-5)", () => {
    const counts: Record<string, number> = {};
    const bump = (k: string): void => void (counts[k] = (counts[k] ?? 0) + 1);
    for (const { where, p, rolls, calls } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      const last = [...p.events].reverse().find((e) => e.event.type === "QB_DECISION");
      if (last?.event.type !== "QB_DECISION" || (last.event.payload.choice !== "THROW" && last.event.payload.choice !== "CHECKDOWN")) continue;
      const decided = rolls.filter((r) => /\/qbread\/t\d+\.\d:decision\/quality$/.test(r.label)).at(-1);
      if (decided === undefined) continue;
      const t = decided.tick;
      const select = p.seq.filter((x): x is Extract<Seen, { kind: "select" }> => x.kind === "select").at(-1);
      if (select === undefined) continue;
      // The throw check that threw, in passPlay's order on the tick: the normal bar (the pool's best at the read
      // system's bar or more) throws before the checkdown look; a checkdown look on t means the throw came after
      // it, the outlet in the pool; with neither, it came below the bar, D23's throw or the desperation throw.
      const checkdown = rolls.some((r) => Math.abs(r.tick - t) < EPS && r.label.includes(":checkdown:"));
      const kind = checkdown ? "after the checkdown look" : select.best >= throwThresholdFor(J2_TUNABLES, calls.offense.readSystem) ? "at the normal bar" : "below the bar";
      bump(`throws ${kind}`);
      const men = new Set(p.seq.flatMap((x) => (x.kind === "set" ? [x.rusher] : [])));
      const pending = [...men].filter((m) => p.book!.alarmOf(id(m)) === "PENDING" && (p.book!.alarmDueAt(id(m)) ?? Infinity) <= t + EPS);
      if (pending.length === 0) continue;
      bump(`an alarm pending at a throw ${kind}`);
      expect(rolls.filter((r) => alarmOf(r.label)?.tick !== undefined && Math.abs(alarmOf(r.label)!.tick - t) < EPS).map((r) => r.label), `${where} (${kind}): ${pending.join(",")} at ${t}`).toEqual([]);
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e4-final.log): 237 throws at
    // the normal bar, 64 after the checkdown look and 81 below the bar, with an alarm pending and due at 8, 6 and 1 of
    // them. Each floor is about half its count (above 0 for the one below the bar).
    const floors: readonly (readonly [string, number, number])[] = [
      ["at the normal bar", 110, 3],
      ["after the checkdown look", 30, 2],
      ["below the bar", 40, 0],
    ];
    for (const [kind, throws, pending] of floors) {
      expect(counts[`throws ${kind}`] ?? 0, `${kind}: ${JSON.stringify(counts)}`).toBeGreaterThan(throws);
      expect(counts[`an alarm pending at a throw ${kind}`] ?? 0, `${kind}: ${JSON.stringify(counts)}`).toBeGreaterThan(pending);
    }
  });

  it("alarms are dropped after a pick that leaves the pocket or ends the play, counted; none is left pending once he is out", () => {
    let dropped = 0;
    let drops = 0;
    for (const { where, p } of plays(J2_TUNABLES, H0_FIXTURES, SEEDS, "j2")) {
      const escaped = p.events.some((e) => e.event.type === "QB_DECISION" && e.event.payload.choice === "SCRAMBLE");
      p.seq.forEach((s, k) => {
        if (s.kind !== "drop") return;
        drops += 1;
        // The pick before a drop left the pocket or ended the play: an escape, a throwaway, or a caught escape's sack.
        const prev = p.seq.slice(0, k).reverse().find((x) => x.kind === "pick" || x.kind === "today");
        const response = prev !== undefined && (prev.kind === "pick" || prev.kind === "today") ? prev.response : undefined;
        expect(["ESCAPE", "THROWAWAY"], `${where}: a drop after ${String(response)}`).toContain(response);
      });
      const book = p.book!;
      const men = new Set(p.seq.flatMap((s) => (s.kind === "set" ? [s.rusher] : [])));
      const states = [...men].map((m) => book.alarmOf(id(m)));
      if (escaped) expect(states, where).not.toContain("PENDING");
      dropped += states.filter((x) => x === "DROPPED").length;
    }
    expect(drops).toBeGreaterThan(0);
    expect(dropped).toBeGreaterThan(0);
  });

  it("each alarm's pick reads its man's approach table at urgency 0; must act's reads its setter's at must act's urgency; with no registered setter, today's appeals", () => {
    const counts: Record<string, number> = {};
    const bump = (k: string): void => void (counts[k] = (counts[k] ?? 0) + 1);
    const arms: readonly (readonly [string, Tunables, typeof H0_FIXTURES, ApproachTables])[] = [
      ["j2", J2_TUNABLES, H0_FIXTURES, ALARM_TABLES_J2],
      ["j2 on shape S", J2W_TUNABLES, S_FIXTURES, ALARM_TABLES_J2],
      ["the alarm under the looks", LA_TUNABLES, H0_FIXTURES, ALARM_TABLES_J2],
      ["the alarm under the looks, no look registers", LA_NONE_TUNABLES, H0_FIXTURES, ALARM_TABLES_J2],
    ];
    for (const [tag, tunables, fixtures, tables] of arms) {
      for (const { where, p } of plays(tunables, fixtures, SEEDS, tag)) {
        let due: Extract<Seen, { kind: "due" }> | undefined;
        let table: Extract<Seen, { kind: "table" }> | undefined;
        let setter: Extract<Seen, { kind: "setter" }> | undefined;
        for (const s of p.seq) {
          if (s.kind === "due") due = s;
          if (s.kind === "table") table = s;
          if (s.kind === "setter") setter = s;
          if (s.kind === "pick" && alarmOf(s.label) !== undefined) {
            const a = alarmOf(s.label)!;
            const d = due!.due.find((x) => String(x.rusher) === a.rusher)!;
            expect(table!.args.table, where).toEqual(tables[d.approach]);
            expect([table!.args.urgency, s.urgency], where).toEqual([0, 0]);
            expect(s.ranked, where).toBe(table!.result);
            bump(`alarm ${d.approach}`);
            if (tunables === LA_NONE_TUNABLES && d.approach !== "PUSH") bump("a table pick for a man only a look registers");
          }
          if (s.kind === "pick" && MOVEMENT.test(s.label)) {
            // Must act under the alarm: its setter's table at must act's urgency over the registered men.
            const t = Number(MOVEMENT.exec(s.label)![1]);
            expect(setter?.tick, where).toBe(t);
            const set = setter!.result!;
            expect(table!.args.table, where).toEqual(tables[set.approach!]);
            expect(s.urgency, where).toBe(urgencySteps(tunables, minTimeToArrival(table!.args.threats as readonly RushThreat[], t)));
            // The table is ranked at that urgency too, not only the die (the side review of 2.3, tables-1).
            expect(table!.args.urgency, where).toBe(s.urgency);
            expect(s.ranked, where).toBe(table!.result);
            bump(`must act ${set.approach!}`);
            if (tunables === LA_NONE_TUNABLES && set.approach !== "PUSH") bump("a table pick for a man only a look registers");
          }
          if (s.kind === "today") {
            // Under the alarm today's pick runs only at a must act no registered man set (his arrival
            // unregistered, or the status's count on shape S): its setter was asked on this tick and found none.
            expect(setter?.tick, `${where}: today's pick at ${s.tick}`).toBe(s.tick);
            expect(setter?.result, where).toBeUndefined();
            bump(`today's at must act (${tag})`);
          }
        }
      }
    }
    // With no look registering anyone, the only men registered are bull rushers at their window (no look, AM-4's
    // PUSH): every other must act is today's pick, and no other man has an alarm.
    expect(counts["a table pick for a man only a look registers"], JSON.stringify(counts)).toBeUndefined();
    // Today's pick at must act comes on shape S, where the status's count forces the pick with no man inside the half
    // second (STEP_1); under PER_RUSHER an unregistered arrival meets the contest first, and on these fixtures no
    // move branch followed one with no registered man inside the half second.
    console.log(`2.3 tables: ${JSON.stringify(counts)}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/h-counts/alarm.log; the same as
    // 2026-12-03's step7/fix410/build/logs/eng-a/measure/after-e2.log, its line 588): alarm FREE 202, ARC 22, THROUGH 1
    // and PUSH 14; must act FREE 108, ARC 29, THROUGH 28 and PUSH 7; today's at must act (j2 on shape S) 7.
    for (const k of ["alarm FREE", "alarm ARC", "alarm THROUGH", "alarm PUSH", "must act FREE", "must act ARC", "must act THROUGH", "today's at must act (j2 on shape S)"]) {
      expect(counts[k] ?? 0, `${k}: ${JSON.stringify(counts)}`).toBeGreaterThan(0);
    }
  });

  it("an alarm's pick ranks its table over the men his book has registered on the list it reads (soundAlarms), a live man he has not registered left out; with the looks' target raised to 80 (a test value) some looks miss, so such a man is on the list at an alarm (H1)", () => {
    const tunables = laTunables(80);
    let picks = 0;
    let withUnregistered = 0;
    for (const { where, p } of plays(tunables, H0_FIXTURES, SEEDS, "h1")) {
      let due: Extract<Seen, { kind: "due" }> | undefined;
      let table: Extract<Seen, { kind: "table" }> | undefined;
      for (const s of p.seq) {
        if (s.kind === "due") due = s;
        if (s.kind === "table") table = s;
        if (s.kind !== "pick" || alarmOf(s.label) === undefined) continue;
        // The alarm's pick: the table ranked just before it, on the list the last read of the alarms was made on.
        const at = `${where}: ${s.label}`;
        if (due === undefined || table === undefined) throw new Error(`${at}: an alarm's pick with no read of the alarms or no table before it`);
        const registered = due.list.filter((_, k) => due!.registered[k]);
        expect(table.args.threats.map((t) => String(t.rusher)), at).toEqual(registered);
        picks += 1;
        if (registered.length < due.list.length) withUnregistered += 1;
      }
    }
    console.log(`H1: ${picks} alarm picks, ${withUnregistered} with a man on the list his book has not registered`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/h1-80/measure.log): 107 alarm
    // picks, 10 of them with a man on the list his book has not registered. A pick handed the whole list
    // (step7/build/part-feel-checks/mutants/m4F-alarm-caller-list.diff, fix410's m4F made again at this tree) fails here.
    expect(withUnregistered).toBeGreaterThan(0);
  });

  it("an escape at an alarm goes away from the alarm's own man; under the looks, at the stand-in target or with no look registering, the side reads only the men he has registered", () => {
    let setOff = 0;
    let underLooks = 0;
    const arms = [
      ["j2", J2_TUNABLES],
      ["the alarm under the looks", LA_TUNABLES],
      ["no look registers", LA_NONE_TUNABLES],
    ] as const;
    for (const [tag, tunables] of arms) {
      for (const { where, p } of plays(tunables, H0_FIXTURES, SEEDS, tag)) {
        for (const s of p.seq) {
          if (s.kind !== "side") continue;
          if (s.facts.setOffBy !== undefined) {
            const own = s.facts.sides.get(String(s.facts.setOffBy));
            if (own !== undefined) {
              expect(s.result, where).toEqual({ side: own === "LEFT" ? "RIGHT" : "LEFT", rule: "SET_OFF" });
              setOff += 1;
            } else expect(s.result.rule, where).not.toBe("SET_OFF");
          }
          if (tunables !== J2_TUNABLES) {
            expect(s.seen?.every((x) => x), where).toBe(true);
            underLooks += 1;
          }
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e4-final.log): 153 sides SET_OFF
    // away from the alarm's own man (71 on J2, 82 under the looks), and 200 sides under the looks or with no look
    // registering (148 and 52, the 52 all at must act). No alarm in play here has a man he has not registered on its
    // tick's list: none of the 83 alarm sides under the looks on these seeds, and none of 800 and 5 on 300 seeds a
    // fixture under the looks and with no look registering (the same log). So the case where that man is nearer is
    // held by hand (the side at an alarm, above; the side review of 2.3, readings-1).
    expect(setOff).toBeGreaterThan(75);
    expect(underLooks).toBeGreaterThan(100);
  });

  it("J2RW's men (at J2's tables): no FREE man draws an :alarm, and the play is J2's until the first alarm J2 sounds and it does not, always one for a man it leaves out, set at a look with no creation of his before it", () => {
    let freeInJ2 = 0;
    let rwAlarms = 0;
    let parted = 0;
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const { state, calls } = build();
        const seed = `alarm-rw-${fixture}-${i}`;
        const j2 = played(state, calls, seed, J2_TUNABLES);
        const rw = played(state, calls, seed, J2_WON_REP_TUNABLES);
        const where = `${fixture}, ${i}`;
        const approachAt = (p: Played, rusher: string, index: number): string | undefined => {
          const last = p.events.slice(0, index).reverse().find((e) => e.event.type === "RUSH_THREAT" && String(e.event.payload.rusher) === rusher);
          return last?.event.type === "RUSH_THREAT" ? last.event.payload.approach : undefined;
        };
        const a = rollsOf(j2.events);
        const b = rollsOf(rw.events);
        for (const r of b) {
          const x = alarmOf(r.label);
          if (x === undefined) continue;
          rwAlarms += 1;
          expect(approachAt(rw, x.rusher, r.index), `${where}: ${x.rusher}`).not.toBe("FREE");
        }
        for (const r of a) if (alarmOf(r.label) !== undefined && approachAt(j2, alarmOf(r.label)!.rusher, r.index) === "FREE") freeInJ2 += 1;
        const k = a.findIndex((r, n) => b[n]?.label !== r.label || b[n]?.raw !== r.raw);
        if (k < 0) {
          expect(b.length, where).toBe(a.length);
          continue;
        }
        // Where they part, J2 sounds an alarm J2RW does not hold: a FREE man's, or a man no won rep created. So J2
        // set it at a look, not at his push window, with no creation of his before it in the sequence (a won rep's
        // creation comes before the beat look it brings; the side review of 2.3, readings-2).
        const x = alarmOf(a[k]!.label);
        expect(x, `${where}: ${a[k]!.label} against ${b[k]?.label ?? "-"}`).toBeDefined();
        expect(rw.book!.alarmOf(id(x!.rusher)), where).toBeUndefined();
        const set = j2.seq.findIndex((s) => s.kind === "set" && s.rusher === x!.rusher);
        expect(set, `${where}: ${x!.rusher}`).toBeGreaterThanOrEqual(0);
        expect((j2.seq[set] as Extract<Seen, { kind: "set" }>).by, `${where}: ${x!.rusher}`).not.toBe("PUSH");
        expect(j2.seq.slice(0, set).some((s) => s.kind === "created" && s.rusher === x!.rusher), `${where}: ${x!.rusher}`).toBe(false);
        parted += 1;
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/e4-final.log): 97 FREE men's
    // alarms under J2, 17 alarms under J2RW, and 90 plays where they part, each at an alarm J2 set at the snap look.
    expect(freeInJ2).toBeGreaterThan(0);
    expect(rwAlarms).toBeGreaterThan(0);
    expect(parted).toBeGreaterThan(45);
  });

  it("FIRST_LOOK alone is the tree without the block; the alarm with no registration is J2; J2 plays the same stream twice (rule 4)", () => {
    const noRegistration = withStep7(S7_TUNABLES, { sight: { alarm: { tables: ALARM_TABLES_J2 } } });
    const firstLookAlone = withStep7(S7_TUNABLES, { sight: { registration: FIRST_LOOK } });
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < 8; i++) {
        const { state, calls } = build();
        const declared = withDeclaredAlignments(state, calls, J2_TUNABLES);
        const seed = `alarm-same-${fixture}-${i}`;
        const j2 = JSON.stringify(playS7(state, declared, seed, J2_TUNABLES));
        expect(JSON.stringify(playS7(state, declared, seed, J2_TUNABLES)), seed).toBe(j2);
        expect(JSON.stringify(playS7(state, declared, seed, noRegistration)), seed).toBe(j2);
        expect(JSON.stringify(playS7(state, declared, seed, firstLookAlone).events), seed).toBe(JSON.stringify(playS7(state, declared, seed, S7_TUNABLES).events));
      }
    }
  });

  it("the gate: the alarm is refused while P13 is out, before any event; FIRST_LOOK alone is gated by none", () => {
    const { state, calls } = H0_FIXTURES[0]![1]();
    const declared = withDeclaredAlignments(state, calls, J2_TUNABLES);
    const r = recorder7();
    expect(() => simulatePassPlayWith(state, declared, "gate", J2_TUNABLES, { petitions: { ...GRANTED_S7, P13: false }, step7Recorder: r })).toThrow(
      /refused until petition P13 is lifted/,
    );
    expect(r.records).toEqual([]);
    const firstLookAlone = withStep7(S7_TUNABLES, { sight: { registration: FIRST_LOOK } });
    expect(() => simulatePassPlayWith(state, declared, "gate", firstLookAlone, { petitions: { ...GRANTED_S7, P13: false } })).not.toThrow();
    expect(SIGHT_J2.alarm?.tables).toBe(ALARM_TABLES_J2);
  });
});
