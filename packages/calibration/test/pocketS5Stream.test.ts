/**
 * ADR-089 step 5: THE STEP-5a PER-DROPBACK FOLDS (`s5Stream.ts`; plan §4's `s5Stream.ts` row).
 *
 * Real streams through the engine's seam (no fit, no pins): the first golden flat game on step 5's
 * clean bench with every part on (`pocket-1.s5a`) and on step 4's (`pocket-1.s4`, E0's tree, no
 * block). The readings are checked against the play the reader fixtures use (`...:play:61`: a clean
 * MOVE at 1.5 s, a reading HOLD at 2.5 s, D23's THROW at 3.0 s) and against the engine's own
 * structure: with MOVE and ESCAPE both on, every clean expiry ends in a THROW, a MOVE or an ESCAPE,
 * and every clean pick sits on one; without the block there is no pick, move, bump or clean escape.
 * Constructed dropbacks check the bump's two stream facts (past the break, the contest position).
 * Constructed step-7 plays (`s7Fixtures.ts`: J0's, J2's and H0's trees on the test's own targets and
 * petitions; no step-7 arm is played) check the clean pick's climb lane on a tree with a sight block:
 * read at the pick's own index, on the men he had registered just before it, with a man he had
 * dodged coming from BEHIND under FRONT (cal-lane-reader).
 */
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { goldenGames } from "../src/pocket/corpus.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { forcingRuleOf } from "../src/pocket/m2ForcingSource.js";
import { CLEAN_BENCH_PARTS, cleanBenchTunablesS4, cleanBenchTunablesS5 } from "../src/pocket/oneThreatBench.js";
import {
  contestPositionAt,
  emptyS5Fold,
  foldS5Dropback,
  foldS5Game,
  pastBreakAt,
  readOrderOf,
  s5DropbacksOf,
  s5Summary,
  type S5Dropback,
} from "../src/pocket/s5Stream.js";
import { POCKET_1_S5A_RULES, readSystemDeltaLeaves, step5Bundle } from "../src/pocket/rules.js";
import { climbLaneOpenOn, readS5Dropback, todayUrgencyOf } from "../src/pocket/s5Stream.js";
import { readS2Play, s2ContextOf, type LiveThreat, type S2Context } from "../src/pocket/s2Stream.js";
import { readS6Play } from "../src/pocket/s6Stream.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { throwBarFor, type Dropback } from "../src/pocket/throwClass.js";
import { check, decision, onePlay, status, tick, type Body } from "./s6Fixtures.js";
import { look, pick, S7, sidestep, step6TreeOf, step7TreeOf, threat7, tl } from "./s7Fixtures.js";

const S5 = cleanBenchTunablesS5({ on: CLEAN_BENCH_PARTS });
const S4 = cleanBenchTunablesS4();
/** Step 7's trees, built on the test's own targets and petitions (`s7Fixtures.ts`): J0 (every part, LOOKS), J2 (the alarm alone, FIRST_LOOK), and H0 (step 6's, no sight block). */
const J0 = step7TreeOf("J0");
const J2 = step7TreeOf("J2");
const H0 = step6TreeOf("H0");

interface Game {
  readonly events: readonly MatchEventEnvelope[];
  readonly snapshot: GameSnapshot;
}

function firstGame(tunables: Tunables): Game {
  let game: Game | undefined;
  goldenGames("flat", (o, snapshot) => (game = { events: [...o.events], snapshot }), { tunables, callerVersion: STEP1_CALLER, first: 1 });
  if (game === undefined) throw new Error("no golden game");
  return game;
}

let s5: Game;
let s4: Game;
let x5: readonly S5Dropback[] = [];
let x4: readonly S5Dropback[] = [];

beforeAll(() => {
  s5 = firstGame(S5);
  s4 = firstGame(S4);
  x5 = s5DropbacksOf(s5.events, s2ContextOf(S5, s5.snapshot));
  x4 = s5DropbacksOf(s4.events, s2ContextOf(S4, s4.snapshot));
}, 120_000);

describe("s5Stream on the fixture play (clean MOVE, reading HOLD at 2.5 s, THROW)", () => {
  it("reads its two clean expiries, the pick and its band, the move, the restart, the bump and the floor waits", () => {
    const p = x5.find((x) => x.playId.endsWith(":play:61"));
    expect(p).toBeDefined();
    expect(p).toMatchObject({ call: "Quick Outs", readSystem: "HALF_FIELD", screen: false, floorSeconds: 1.5, cleanMoves: [1.5], restarts: 1, escapes: [], coverageSack: false, sacked: false });
    // The first at the floor on the spent count (MOVE); the second on the restated budget, with his
    // reads spent, ends in D23's throw (best 31, at the expiry bar and below the normal bar).
    expect(p!.cleanExpiries).toEqual([
      { tick: 1.5, trigger: "count", outcome: "MOVE", best: 26, pool: 3, belowBar: 3, targetOpenness: undefined },
      { tick: 3, trigger: "reads", outcome: "THROW", best: 31, pool: 4, belowBar: 3, targetOpenness: 31 },
    ]);
    expect(p!.picks).toEqual([{ tick: 1.5, band: "SOUND", option: "MOVE", offered: ["MOVE", "ESCAPE"], todayUrgency: 0 }]);
    expect(p!.bumps).toEqual([{ tick: 1.5, receiver: "p:t:31:WR1", contest: "EVEN" }]);
    // HOLDs before the floor (0.5 and 1.0 s); the HOLDs at 2.0 and 2.5 s are after it.
    expect(p!.floorWaits).toEqual([
      { tick: 0.5, floorBound: false },
      { tick: 1, floorBound: false },
    ]);
  });
});

describe("s5Stream on the s5 bench game (every part on)", () => {
  it("every clean expiry ends in a THROW, a MOVE or an ESCAPE, and every clean pick sits on one with its option", () => {
    let expiries = 0;
    for (const x of x5) {
      for (const e of x.cleanExpiries) {
        expiries += 1;
        expect(["THROW", "MOVE", "ESCAPE"], `${x.playId} t${String(e.tick)}`).toContain(e.outcome);
        if (e.outcome === "THROW") expect(e.best ?? 0).toBeGreaterThanOrEqual(30);
        expect(e.tick).toBeGreaterThanOrEqual(x.floorSeconds);
      }
      for (const p of x.picks) {
        const e = x.cleanExpiries.find((c) => c.tick === p.tick);
        expect(e, `${x.playId} t${String(p.tick)}: a pick off a clean expiry`).toBeDefined();
        expect(e!.outcome).toBe(p.option);
      }
      expect(x.cleanMoves).toEqual(x.picks.filter((p) => p.option === "MOVE").map((p) => p.tick));
      expect(x.cleanMoves.length).toBeLessThanOrEqual(1);
      expect(x.escapes.every((e) => e.clean)).toBe(true);
      expect(x.escapes.map((e) => e.tick)).toEqual(x.picks.filter((p) => p.option === "ESCAPE").map((p) => p.tick));
      for (const b of x.bumps) expect(x.cleanMoves).toContain(b.tick);
      if (x.screen) expect(x.floorSeconds).toBe(0);
      // A floor wait is a hold strictly before the floor; a hold at the floor tick itself is not one
      // (code-tests F12 c).
      for (const w of x.floorWaits) expect(w.tick, `${x.playId} t${String(w.tick)}`).toBeLessThan(x.floorSeconds);
    }
    expect(expiries).toBeGreaterThan(20);
  });

  it("folds and summarises (printed beside, never pinned)", () => {
    const fold = emptyS5Fold();
    for (const x of x5) foldS5Dropback(fold, x);
    const again = emptyS5Fold();
    foldS5Game(again, s5.events, S5, s5.snapshot);
    expect(again).toEqual(fold);
    process.stdout.write(`s5Stream, s5 bench game 1: ${JSON.stringify(s5Summary(fold))}\n`);
    expect(fold.dropbacks).toBe(x5.length);
    // Guardian C4's split: every pick is in one of the two cells, its option in its offered set; the
    // bench has no threat, so today's urgency is 0 on every pick.
    expect(fold.picks.byOffered.one.n + fold.picks.byOffered.two.n).toBe(fold.picks.total);
    expect(fold.picks.byOffered.one.n).toBeGreaterThan(0);
    expect(fold.picks.byOffered.two.n).toBeGreaterThan(0);
    expect(fold.picks.offerFaults).toBe(0);
    expect(fold.picks.urgencyAbove0.n).toBe(0);
    expect(fold.picks.total).toBe(fold.cleanExpiries.byOutcome.MOVE + fold.cleanExpiries.byOutcome.ESCAPE);
    expect(fold.picks.byOption["MOVE"]).toBe(fold.cleanMoves);
    expect(fold.restarts).toBeLessThanOrEqual(fold.cleanMoves);
    expect(fold.escapes.attempts).toBe(fold.picks.byOption["ESCAPE"]);
    expect(Object.values(fold.escapes.forced).every((n) => n === 0)).toBe(true);
    expect(fold.cleanExpiries.byTrigger.reads + fold.cleanExpiries.byTrigger.count).toBe(fold.cleanExpiries.total);
    expect(fold.bumps.receivers).toBe(fold.bumps.byContest.TRAILING + fold.bumps.byContest.EVEN);
    expect(fold.coverageSacks.n).toBeLessThanOrEqual(fold.coverageSacks.sacks);
    expect(fold.screens).toBeGreaterThan(0);
    expect(fold.floorWaits.holds).toBeGreaterThan(0);
    expect(Object.values(fold.byCall).reduce((a, c) => a + c.dropbacks, 0)).toBe(fold.dropbacks);
  });
});

describe("s5Stream on the s4 bench game (no block: E0's reading)", () => {
  it("reads today's clean count expiries and no pick, move, bump, floor wait or clean escape", () => {
    const fold = emptyS5Fold();
    for (const x of x4) foldS5Dropback(fold, x);
    process.stdout.write(`s5Stream, s4 bench game 1: ${JSON.stringify(s5Summary(fold))}\n`);
    expect(fold.cleanExpiries.total).toBeGreaterThan(20);
    expect(fold.cleanExpiries.byOutcome.MOVE + fold.cleanExpiries.byOutcome.ESCAPE).toBe(0);
    // Today's path on a clean expiry: the desperation throw, the clock's throwaway, or a HOLD before
    // throwawayEarliestSeconds.
    for (const x of x4) for (const e of x.cleanExpiries) expect(["THROW", "THROWAWAY", "HOLD"]).toContain(e.outcome);
    expect(fold).toMatchObject({ picks: { total: 0 }, cleanMoves: 0, restarts: 0, bumps: { receivers: 0 }, escapes: { attempts: 0 }, floorWaits: { holds: 0 } });
    for (const x of x4) expect(x.floorSeconds).toBe(0);
  });
});

describe("the bump's stream facts, on constructed dropbacks", () => {
  const d = {
    playId: "p",
    checks: [
      { tick: 1, checkKind: "man_coverage", actors: ["wr1", "cb1"], band: S5.manCoverage.bands[0]!.label, margin: -30, rollRef: undefined, rngLabel: "x", rollTotal: 1, opposedTotal: 1 },
      { tick: 1, checkKind: "zone_coverage", actors: ["wr2", "lb1"], band: S5.zoneCoverage.bands[S5.zoneCoverage.bands.length - 1]!.label, margin: 30, rollRef: undefined, rngLabel: "y", rollTotal: 1, opposedTotal: 1 },
    ],
    routes: [
      { tick: 0.5, receiver: "wr1", phase: "STEM", openness: 0 },
      { tick: 1, receiver: "wr1", phase: "OPEN", openness: 40 },
      { tick: 1.5, receiver: "wr3", phase: "SETTLED", openness: 50 },
    ],
  } as unknown as Dropback;

  it("past the break: the latest ROUTE_STATUS phase by the tick is OPEN, SETTLED or DECAYING", () => {
    expect(pastBreakAt(d, "wr1", 0.5)).toBe(false);
    expect(pastBreakAt(d, "wr1", 1)).toBe(true);
    expect(pastBreakAt(d, "wr3", 1)).toBe(false);
    expect(pastBreakAt(d, "wr3", 2)).toBe(true);
    expect(pastBreakAt(d, "nobody", 2)).toBe(false);
  });

  it("the contest position: the coverage CHECK's band through the arm's table, else the uncovered cell's", () => {
    expect(contestPositionAt(d, S5, "wr1", 1)).toBe(S5.manCoverage.bands[0]!.contest);
    expect(contestPositionAt(d, S5, "wr2", 1)).toBe(S5.zoneCoverage.bands[S5.zoneCoverage.bands.length - 1]!.contest);
    expect(contestPositionAt(d, S5, "wr3", 2)).toBe(S5.zoneCoverage.uncoveredContestPosition);
    expect(contestPositionAt(d, S5, "wr1", 0.5)).toBe(S5.zoneCoverage.uncoveredContestPosition);
    const bad = { ...d, checks: [{ ...(d.checks[0] as object), band: "NO_SUCH_BAND" }] } as unknown as Dropback;
    expect(() => contestPositionAt(bad, S5, "wr1", 1)).toThrow(/not in the arm's band table/);
  });

  it("the read order comes off PLAY_START", () => {
    expect(readOrderOf({ offense: { readOrder: ["a", "b"] } })).toEqual(["a", "b"]);
    expect(readOrderOf({ offense: {} })).toEqual([]);
    expect(readOrderOf(undefined)).toEqual([]);
  });

  it("the fold refuses one call under two read systems", () => {
    const fold = emptyS5Fold();
    const x = { playId: "p", call: "Mesh", readSystem: "CONCEPT", screen: false, floorSeconds: 0, cleanExpiries: [], picks: [], cleanMoves: [], restarts: 0, bumps: [], escapes: [], floorWaits: [], breakOutThrow: undefined, coverageSack: false, sacked: false, sackTick: undefined };
    foldS5Dropback(fold, x);
    expect(() => foldS5Dropback(fold, { ...x, readSystem: "HALF_FIELD" })).toThrow(/reads CONCEPT and HALF_FIELD/);
  });
});

describe("the clean pick's offered set and today's urgency (guardian C4; the ruling on D27)", () => {
  const live = (alignment: "EDGE" | "INTERIOR", approach: LiveThreat["approach"], etaTick = 3, rusher = "r"): LiveThreat => ({ rusher, origin: "WON_REP", alignment, etaTick, arrived: false, ...(approach === undefined ? {} : { approach }) }) as LiveThreat;

  it("today's urgency is the forced pick's rule: 0 with no threat, 1 for a threat 1.0 to 1.25 s out, 0 past 1.25 s", () => {
    expect(todayUrgencyOf(S5, undefined)).toBe(0);
    expect(todayUrgencyOf(S5, 1.1)).toBe(1);
    expect(todayUrgencyOf(S5, 1.2)).toBe(1);
    expect(todayUrgencyOf(S5, 1.3)).toBe(0);
    expect(todayUrgencyOf(S5, 0.5)).toBe(2);
  });

  it("the climb lane on the tick's live threats, by the arm's rule (FRONT: the approach's from-class; else INTERIOR)", () => {
    expect(S5.pocket.climbLane).toBe("FRONT");
    expect(climbLaneOpenOn(S5, [])).toBe(true);
    expect(climbLaneOpenOn(S5, [live("EDGE", "ARC")])).toBe(true);
    expect(climbLaneOpenOn(S5, [live("EDGE", "THROUGH")])).toBe(false);
    expect(climbLaneOpenOn(S5, [live("INTERIOR", "FREE")])).toBe(false);
    expect(climbLaneOpenOn(S5, [live("INTERIOR", "ARC")])).toBe(true);
    expect(() => climbLaneOpenOn(S5, [live("EDGE", undefined)])).toThrow(/no approach/);
    const interior = { ...S5, pocket: { ...S5.pocket, climbLane: undefined } } as unknown as Tunables;
    expect(climbLaneOpenOn(interior, [live("EDGE", "THROUGH")])).toBe(true);
    expect(climbLaneOpenOn(interior, [live("INTERIOR", "ARC")])).toBe(false);
  });

  it("step 7 (cal-lane-reader): on a tree with a sight block the lane reads only the men he had registered, under either rule, and under FRONT a man he had dodged comes from BEHIND; a tree with no sight block ignores the sight", () => {
    const nobody = { registered: (): boolean => false };
    const everybody = { registered: (): boolean => true };
    const dodgedAll = { dodged: (): boolean => true };
    expect(J0.pocket.climbLane).toBe("FRONT");
    // The registration filter: an unregistered FRONT man is off the pick's list (the engine's `registeredOf`).
    expect(climbLaneOpenOn(J0, [live("INTERIOR", "FREE")])).toBe(false);
    expect(climbLaneOpenOn(J0, [live("INTERIOR", "FREE")], everybody)).toBe(false);
    expect(climbLaneOpenOn(J0, [live("INTERIOR", "FREE")], nobody)).toBe(true);
    expect(climbLaneOpenOn(J0, [live("EDGE", "THROUGH", 3, "a"), live("INTERIOR", "FREE", 3, "b")], { registered: (r) => r === "a" })).toBe(false);
    expect(climbLaneOpenOn(J0, [live("EDGE", "ARC", 3, "a"), live("INTERIOR", "FREE", 3, "b")], { registered: (r) => r === "a" })).toBe(true);
    // An unregistered man with no approach is not on the list, so nothing reads his approach.
    expect(climbLaneOpenOn(J0, [live("EDGE", undefined)], nobody)).toBe(true);
    // The dodge under FRONT: a man he dodged shuts no lane whatever his approach (`markBehind`); one he
    // did not dodge still does; a dodged man with no approach is still a fault (the approach is read first).
    expect(climbLaneOpenOn(J0, [live("EDGE", "THROUGH")], dodgedAll)).toBe(true);
    expect(climbLaneOpenOn(J0, [live("INTERIOR", "FREE")], dodgedAll)).toBe(true);
    expect(climbLaneOpenOn(J0, [live("EDGE", "THROUGH", 3, "a"), live("EDGE", "THROUGH", 3, "b")], { dodged: (r) => r === "a" })).toBe(false);
    expect(() => climbLaneOpenOn(J0, [live("EDGE", undefined)], dodgedAll)).toThrow(/no approach/);
    // Under INTERIOR the registration filter holds and the dodge is not read (alignment only).
    const j0Interior = { ...J0, pocket: { ...J0.pocket, climbLane: undefined } } as unknown as Tunables;
    expect(climbLaneOpenOn(j0Interior, [live("INTERIOR", "ARC")], dodgedAll)).toBe(false);
    expect(climbLaneOpenOn(j0Interior, [live("INTERIOR", "ARC")], nobody)).toBe(true);
    expect(climbLaneOpenOn(j0Interior, [live("INTERIOR", "ARC")], everybody)).toBe(false);
    // A tree with no sight block (step 5's) reads every live man as before, whatever sight is passed.
    expect(S5.pocket.sight).toBeUndefined();
    expect(climbLaneOpenOn(S5, [live("INTERIOR", "FREE")], { ...nobody, ...dodgedAll })).toBe(false);
    const s5Interior = { ...S5, pocket: { ...S5.pocket, climbLane: undefined } } as unknown as Tunables;
    expect(climbLaneOpenOn(s5Interior, [live("INTERIOR", "ARC")], nobody)).toBe(false);
  });

  it("the fold splits the picks one option from two, and counts those whose today's urgency is above 0 by option and offered set", () => {
    const fold = emptyS5Fold();
    const base = { playId: "p", call: "Mesh", readSystem: "CONCEPT", screen: false, floorSeconds: 1, cleanExpiries: [], cleanMoves: [], restarts: 0, bumps: [], escapes: [], floorWaits: [], breakOutThrow: undefined, coverageSack: false, sacked: false, sackTick: undefined };
    foldS5Dropback(fold, {
      ...base,
      picks: [
        { tick: 1, band: "SOUND", option: "MOVE", offered: ["MOVE", "ESCAPE"], todayUrgency: 1 },
        { tick: 2, band: "RUSHED", option: "ESCAPE", offered: ["ESCAPE"], todayUrgency: 1 },
        { tick: 3, band: "PANICKED", option: "ESCAPE", offered: ["MOVE", "ESCAPE"], todayUrgency: 0 },
        { tick: 4, band: "SOUND", option: "MOVE", offered: ["ESCAPE"], todayUrgency: 0 },
      ],
    });
    expect(fold.picks.byOffered.two).toEqual({ n: 2, byOption: { MOVE: 1, ESCAPE: 1 }, byBand: { SOUND: 1, PANICKED: 1 } });
    expect(fold.picks.byOffered.one).toEqual({ n: 2, byOption: { ESCAPE: 1, MOVE: 1 }, byBand: { RUSHED: 1, SOUND: 1 } });
    expect(fold.picks.offerFaults).toBe(1);
    expect(fold.picks.urgencyAbove0).toEqual({ n: 2, byOption: { MOVE: 1, ESCAPE: 1 }, byOffered: { one: 1, two: 1 } });
  });

  it("on the league (s5a's block at a fitted-like offset, gen golden game 36): a pick on a CLEAN tick with a threat 1.0 to 1.25 s out is read with today's urgency 1, and every option is in its offered set", () => {
    // The game the no-play-change review traced (gen 35, a BUBBLE_NOW screen, an INTERIOR FREE
    // blitzer 1.1 s out at 0.5 s): before the ruling the engine threw here.
    const t = step5Bundle(POCKET_1_S5A_RULES, readSystemDeltaLeaves({ HALF_FIELD: 0.5, FULL_FIELD: -0.25, CONCEPT: 1.0 }));
    const fold = emptyS5Fold();
    let picks = 0;
    goldenGames("gen", (o, snapshot) => {
      const ctx = s2ContextOf(t, snapshot);
      for (const x of s5DropbacksOf(o.events, ctx)) {
        foldS5Dropback(fold, x);
        picks += x.picks.length;
      }
    }, { tunables: t, callerVersion: STEP1_CALLER, first: 36 });
    process.stdout.write(`s5Stream, gen golden 36 at the offsets: picks ${JSON.stringify(fold.picks)}\n`);
    expect(picks).toBeGreaterThan(100);
    expect(fold.picks.offerFaults).toBe(0);
    expect(fold.picks.urgencyAbove0.n).toBeGreaterThan(0);
    expect(fold.picks.urgencyAbove0.byOffered.one + fold.picks.urgencyAbove0.byOffered.two).toBe(fold.picks.urgencyAbove0.n);
  }, 300_000);
});

describe("the clean pick's climb lane on a step-7 stream (cal-lane-reader): read at the pick's own index, on the men he had registered, a man he had dodged from BEHIND", () => {
  /** The context the readers take, as `s2ContextOf` builds it, with a quarterback "qb" whose pocketPatience is 70 (CHOSEN; no trait). */
  const ctxOf = (tunables: Tunables): S2Context => {
    const qb = { bio: { id: "qb", position: "QB" }, attributes: { kind: "true", values: { [String(registryAttr("pocketPatience"))]: 70 }, traits: new Set<string>() } } as unknown as PlayerState;
    return {
      tunables,
      rule: forcingRuleOf(tunables),
      C: tunables.arrival.collapsingWithinSeconds,
      P: tunables.arrival.pressureWithinSeconds,
      forcing: new Set<string>(tunables.pocket.forcesDecision as readonly string[]),
      players: new Map([["qb", qb]]),
      positions: new Map(),
    };
  };
  /** The play's clean pick read by `readS5Dropback` with `tunables` (and its step-6 facts, as `s5DropbacksOf` reads them): its option and offered set. */
  const pickOf = (body: readonly Body[], tunables: Tunables): readonly [string, readonly string[]] => {
    const events = onePlay({ rules: S7, body });
    const play = readS2Play("g:play:1", events);
    if (play === undefined) throw new Error("not a pass play");
    const x = readS5Dropback(play, [], ctxOf(tunables), readS6Play(events, tunables));
    expect(x.picks).toHaveLength(1);
    return [x.picks[0]!.option, x.picks[0]!.offered];
  };
  const cleanPick = (t: number): Body => check("pocket_movement", `g:play:1/movement/${tl(t)}:clean`, { band: "SOUND" });
  /** dt1 on the list from the snap: INTERIOR coming THROUGH (the from-class FRONT), due at 4.0 s, 2.5 s out at the pick (CHOSEN). */
  const dt1 = threat7("dt1", "TRAVELLING", 4, { alignment: "INTERIOR", approach: "THROUGH" });
  /** de1 on the list from the snap, EDGE coming THROUGH (FRONT), due at `eta`, registered by an EARLY look at the snap. */
  const de1 = (eta: number): Body[] => [threat7("de1", "TRAVELLING", eta, { approach: "THROUGH" }), look("de1", 0.5, "EARLY")];
  /** de1 arrives at `t` and is met with SIDESTEP: won (DELAYED to 4.0 s, his `:return` look EARLY registers him again) or lost (his contest shed, DELAYED to 4.0 s); the times CHOSEN. */
  const dodgeAt = (t: number, won: boolean): Body[] => [
    tick(t),
    threat7("de1", "ARRIVED", t, { approach: "THROUGH" }),
    status("IMMEDIATE"),
    ...sidestep("de1", t, won, { pickBody: pick("contact", "de1", t), delayedEta: 4, returnBand: "EARLY", sacks: false, arrived: true, approach: "THROUGH" }),
    ...(won ? [] : [threat7("de1", "DELAYED", 4, { approach: "THROUGH" })]),
  ];
  /** The clean pick at 1.5 s (CHOSEN), answered by STEP_UP. */
  const climb: Body[] = [tick(1.5), status("CLEAN"), cleanPick(1.5), decision("STEP_UP")];
  const OPEN = ["MOVE", ["MOVE", "ESCAPE"]] as const;
  /** MOVE chosen outside the offered set: the fault the fold counts (`offerFaults`). */
  const SHUT = ["MOVE", ["ESCAPE"]] as const;

  it("the registration (J0's LOOKS): a FRONT man he never registered does not shut the lane; one he registered does; FIRST_LOOK and a tree with no sight block count every man", () => {
    const unseen = [tick(0.5), dt1, status("CLEAN"), ...climb];
    expect(J0.pocket.sight?.registration?.kind).toBe("LOOKS");
    expect(pickOf(unseen, J0)).toEqual(OPEN);
    expect(pickOf([tick(0.5), dt1, look("dt1", 0.5, "EARLY"), status("CLEAN"), ...climb], J0)).toEqual(SHUT);
    expect(pickOf([tick(0.5), dt1, look("dt1", 0.5, "MISSED"), status("CLEAN"), ...climb], J0)).toEqual(OPEN);
    // Read at the pick's own index: a look that registers him after the pick does not shut it.
    expect(pickOf([...unseen, tick(2), look("dt1", 2, "EARLY"), status("CLEAN")], J0)).toEqual(OPEN);
    expect(J2.pocket.sight?.registration?.kind).toBe("FIRST_LOOK");
    expect(pickOf(unseen, J2)).toEqual(SHUT);
    expect(H0.pocket.sight).toBeUndefined();
    expect(pickOf(unseen, H0)).toEqual(SHUT);
  });

  it("the dodge (J0, FRONT): a man he dodged before the pick comes from BEHIND and does not shut the lane; a lost dodge, or a dodge after the pick, leaves him in front", () => {
    const won = [tick(0.5), ...de1(1), status("CLEAN"), ...dodgeAt(1, true), ...climb];
    expect(pickOf(won, J0)).toEqual(OPEN);
    expect(pickOf([tick(0.5), ...de1(1), status("CLEAN"), ...dodgeAt(1, false), ...climb], J0)).toEqual(SHUT);
    expect(pickOf([tick(0.5), ...de1(2.5), status("CLEAN"), ...climb, ...dodgeAt(2.5, true)], J0)).toEqual(SHUT);
    expect(pickOf(won, H0)).toEqual(SHUT);
    // Both at once: dt1 never registered, de1 dodged and registered again by his `:return` look.
    const both = [tick(0.5), dt1, ...de1(1), status("CLEAN"), ...dodgeAt(1, true), ...climb];
    expect(pickOf(both, J0)).toEqual(OPEN);
    expect(pickOf(both, H0)).toEqual(SHUT);
  });
});

describe("the clean expiry where the outlet's look reaches the bar on the expiry tick (the engine's order: item a, then the look, then D23)", () => {
  it("is read as a clean expiry ending in D23's THROW, not skipped as an item-a throw", () => {
    const t = step5Bundle(POCKET_1_S5A_RULES, []);
    const bar = (rs: string): number => throwBarFor(t, rs);
    let found = 0;
    let atBar = 0;
    let itemAAtBar = 0;
    goldenGames("gen", (o, snapshot) => {
      const ctx = s2ContextOf(t, snapshot);
      const xs = s5DropbacksOf(o.events, ctx);
      for (const slice of playsOfEvents(o.events)) {
        const start = slice.find((e) => e.event.type === "PLAY_START");
        const rs = (start?.event.payload as { offense?: { readSystem?: string } } | undefined)?.offense?.readSystem;
        if (rs === undefined) continue;
        let tick = 0;
        let status: string | undefined;
        const prog = new Map<string, number>();
        let look: number | undefined;
        for (const { event } of slice) {
          if (event.type === "TICK") {
            tick = event.payload.tick;
            status = undefined;
            look = undefined;
            continue;
          }
          if (event.type === "POCKET_STATUS" && status === undefined) status = event.payload.status;
          if (event.type === "QB_PURSUIT") break;
          if (event.type === "QB_READ") {
            const label = event.payload.varianceRoll.rngLabel;
            if (/:checkdown:[^/]*:read$/.test(label)) look = event.payload.effectiveOpenness;
            else prog.set(String(event.payload.target), event.payload.effectiveOpenness);
          }
          if (event.type === "THROW") {
            const best = Math.max(-1, ...prog.values());
            if (status === "CLEAN" && look !== undefined && look >= bar(rs) && best < bar(rs)) {
              const playId = (event as { playId?: string }).playId ?? "";
              const x = xs.find((d) => d.playId === playId);
              const e = x?.cleanExpiries.find((c) => c.tick === tick);
              expect(e, `${playId} t${String(tick)}: look ${String(look)}, progression best ${String(best)}, bar ${String(bar(rs))}`).toBeDefined();
              expect(e?.outcome).toBe("THROW");
              found += 1;
              if (look === bar(rs)) atBar += 1;
            }
            // Item a's own edge: a progression read at exactly the bar throws at item a, no expiry.
            if (status === "CLEAN" && best === bar(rs)) {
              const playId = (event as { playId?: string }).playId ?? "";
              const x = xs.find((d) => d.playId === playId);
              expect(x?.cleanExpiries.find((c) => c.tick === tick), `${playId} t${String(tick)}: item a at the bar`).toBeUndefined();
              itemAAtBar += 1;
            }
            break;
          }
        }
      }
    }, { tunables: t, callerVersion: STEP1_CALLER, first: 12 });
    process.stdout.write(`s5Stream, outlet-at-the-bar expiries on gen golden 12: ${String(found)} (at exactly the bar ${String(atBar)}); item-a throws at exactly the bar ${String(itemAAtBar)}\n`);
    expect(found).toBeGreaterThan(0);
    expect(atBar).toBeGreaterThan(0);
    expect(itemAAtBar).toBeGreaterThan(0);
  }, 300_000);
});

describe("S-1's two facts (plan R-3): the clean-expiry THROW's target and the THROW after a clean break-out", () => {
  it("on golden 12 a league under pocket-1.s5a: every clean-expiry THROW goes to a man at 30 or more, and every THROW after a clean break-out to a best at the normal bar", () => {
    const t = step5Bundle(POCKET_1_S5A_RULES, []);
    let breakOuts = 0;
    let desperation = 0;
    let expiryThrows = 0;
    let below30 = 0;
    let rankPushed = 0;
    let cleanCaught = 0;
    let named = 0;
    for (const league of ["gen", "flat"] as const) {
      goldenGames(league, (o, snapshot) => {
        for (const x of s5DropbacksOf(o.events, s2ContextOf(t, snapshot))) {
          for (const e of x.escapes) {
            if (e.outcome !== "CAUGHT") {
              expect(e.caughtBy).toBeUndefined();
              continue;
            }
            if (!e.clean) continue;
            cleanCaught += 1;
            if (e.caughtBy !== undefined) {
              named += 1;
              // Guardian C5: on a CLEAN tick the named man was more than pocket-1's 1.0 s pressure horizon away.
              expect(e.caughtBy.etaJump, `${x.playId} t${String(e.tick)}`).toBeGreaterThan(1.0);
            }
          }
          if (x.breakOutThrow !== undefined) {
            breakOuts += 1;
            if ((x.breakOutThrow.best ?? -1) < throwBarFor(t, x.readSystem)) desperation += 1;
          }
          for (const e of x.cleanExpiries) {
            if (e.outcome !== "THROW") {
              expect(e.targetOpenness).toBeUndefined();
              continue;
            }
            expiryThrows += 1;
            expect(e.targetOpenness, `${x.playId} t${String(e.tick)}`).toBeDefined();
            if ((e.targetOpenness ?? -1) < 30) below30 += 1;
            if (e.best !== undefined && (e.targetOpenness ?? 0) < e.best) rankPushed += 1;
          }
        }
      }, { tunables: t, callerVersion: STEP1_CALLER, first: 12 });
    }
    process.stdout.write(`s5Stream S-1 on golden 12 a league: break-out throws ${String(breakOuts)}, desperation ${String(desperation)}; clean-expiry throws ${String(expiryThrows)}, below 30 ${String(below30)}, rank-pushed ${String(rankPushed)}; clean CAUGHT escapes ${String(cleanCaught)}, with a named rusher ${String(named)}\n`);
    expect(named).toBeGreaterThan(0);
    // Without the engine's d23OnRun rule (a mutant that takes the desperation throw on the run), 23 of 47 such throws read as desperation here.
    expect(breakOuts).toBeGreaterThan(10);
    expect(desperation).toBe(0);
    expect(expiryThrows).toBeGreaterThan(200);
    expect(below30).toBe(0);
    expect(rankPushed).toBeGreaterThan(0);
  }, 600_000);
});

function playsOfEvents(events: readonly MatchEventEnvelope[]): MatchEventEnvelope[][] {
  const out = new Map<string, MatchEventEnvelope[]>();
  for (const e of events) {
    const id = (e.event as { playId?: unknown }).playId;
    if (typeof id !== "string") continue;
    const list = out.get(id) ?? [];
    list.push(e);
    out.set(id, list);
  }
  return [...out.values()];
}
