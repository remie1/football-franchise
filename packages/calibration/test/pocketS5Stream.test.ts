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
import type { PlayerState } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { registryAttr } from "../src/pocket/freeRun.js";
import { forcingRuleOf } from "../src/pocket/m2ForcingSource.js";
import {
  contestPositionAt,
  emptyS5Fold,
  foldS5Dropback,
  pastBreakAt,
  readOrderOf,
} from "../src/pocket/s5Stream.js";
import { POCKET_1_S5A_LEAVES, step5Bundle } from "../src/pocket/rules.js";
import { climbLaneOpenOn, readS5Dropback, todayUrgencyOf } from "../src/pocket/s5Stream.js";
import { readS2Play, type LiveThreat, type S2Context } from "../src/pocket/s2Stream.js";
import { readS6Play } from "../src/pocket/s6Stream.js";
import { type Dropback } from "../src/pocket/throwClass.js";
import { check, decision, onePlay, status, tick, type Body } from "./s6Fixtures.js";
import { look, pick, S7, sidestep, step6TreeOf, step7TreeOf, threat7, tl } from "./s7Fixtures.js";
import { S5A_L_OVERLAY } from "./blockClockTrees.js";

const S5 = step5Bundle("pocket-1.s5a", POCKET_1_S5A_LEAVES!, S5A_L_OVERLAY);
/** Step 7's trees, built on the test's own targets and petitions (`s7Fixtures.ts`): J0 (every part, LOOKS), J2 (the alarm alone, FIRST_LOOK), and H0 (step 6's, no sight block). */
const J0 = step7TreeOf("J0");
const J2 = step7TreeOf("J2");
const H0 = step6TreeOf("H0");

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
