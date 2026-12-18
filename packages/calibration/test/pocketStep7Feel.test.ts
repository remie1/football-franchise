/**
 * ADR-089 step 7: THE SECOND HALF'S READERS AND ROWS (step-7 plan §3.2 K2's second half; AM-18 `newCount`;
 * AM-21 `rows`, `structural`, `grounding`; P22, P23, P24).
 *
 *  - `readS7Play` reads the feels, the box feel, the hemmed-in pick (with the drill reps that name it and the
 *    response the stream tells), the FOUL, the officials' roll and the PENALTY.
 *  - The bail is tagged and counted apart (`bailsOf`), and counts in (a) as every must-act pick does (only a
 *    reacting response); on JF arms a bail on a CLEAN status that is his first reaction is flushed.
 *  - The hold share by M9's rule, the men exactly half a second away apart, held at 0 on J0.
 *  - The hemmed-in option recomputed through the restated ranking, DRILLs with no rep beside the LANE share,
 *    the option held to the stream wherever it tells.
 *  - Grounding flags per 1,000 dropbacks and per 1,000 snaps; the counted wrong throwaways.
 *
 * No step-7 arm is played: every stream is constructed in the engine's shapes (`s7Fixtures.ts`) and read
 * with JF's and J0's trees built on the test's own targets.
 */
import { describe, expect, it } from "vitest";
import { bailsOf, emptyS7RowsFold, foldS7RowsGame, newCountOf, pickKindOf, s7Rows } from "../src/pocket/s7Rows.js";
import { emptyS7FeelFold, foldS7FeelGame, hemmedBranchOf, hemmedOptionFaultsOf, holdMenOf, s7FeelRows, type S7FeelOptions } from "../src/pocket/s7RowsFeel.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { playsOf, readDropback } from "../src/pocket/throwClass.js";
import { constructedGame, decision, onePlay, route, status, thrown, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
import { boxCheck, drillRep, feelCheck, groundingCall, hemmedPick, hemmedThrowaway, look, mustActPick, S7, step7TreeOf, threat7 } from "./s7Fixtures.js";

const JF = step7TreeOf("JF");
const J0 = step7TreeOf("J0");

/** A man de1 due at 2.0 s, looked at EARLY at 1.0 s with miss `miss`, held to 2.0 s and then the throw. Ticks every half second. */
function heldMan(miss: number | undefined, o: { readonly mustAct?: readonly Body[]; readonly quarterback?: string } = {}): PlaySpec {
  return {
    rules: S7,
    ...(o.quarterback === undefined ? {} : { quarterback: o.quarterback }),
    body: [
      threat7("de1", "TRAVELLING", 2),
      tick(0.5),
      status("CLEAN"),
      tick(1),
      look("de1", 1, "EARLY"),
      ...(miss === undefined ? [] : [feelCheck("de1", 1, miss)]),
      status("CLEAN"),
      ...(o.mustAct ?? []),
      tick(1.5),
      status("PRESSURE"),
      tick(2),
      threat7("de1", "ARRIVED", 2),
      status("COLLAPSING"),
      thrown("wr1"),
    ],
  };
}
const playOf = (spec: PlaySpec, tunables = JF) => readS7Play(onePlay(spec), tunables)!;

describe("ADR-089 step 7, K2's second half: the stream's second-half facts", () => {
  it("reads a feel per registered rusher, with its miss, band and rollRef", () => {
    const p = playOf(heldMan(40));
    expect(p.feels).toHaveLength(1);
    expect(p.feels[0]).toMatchObject({ rusher: "de1", miss: 40, band: "LONG", tick: 1 });
    expect(playOf(heldMan(-40)).feels[0]).toMatchObject({ miss: -40, band: "SHORT" });
    expect(playOf(heldMan(0)).feels[0]).toMatchObject({ miss: 0, band: "EXACT" });
    expect(playOf(heldMan(undefined)).feels).toEqual([]);
  });

  it("reads the box feel, the hemmed-in pick naming it, its drill reps and the response the stream tells", () => {
    const base = [tick(3), status("CLEAN")];
    const drill = playOf({ rules: S7, body: [...base, boxCheck(3, "INSIDE"), hemmedPick(3, "SOUND", { boxed: true }), drillRep("wr1", 3), drillRep("wr2", 3), decision("HOLD"), tick(3.5), thrown("wr1")] });
    expect(drill.boxes).toHaveLength(1);
    expect(drill.hemmed).toHaveLength(1);
    expect(drill.hemmed[0]).toMatchObject({ band: "SOUND", told: "DRILL", choice: "HOLD" });
    expect(drill.hemmed[0]!.box?.band).toBe("INSIDE");
    expect(drill.hemmed[0]!.rollRef).toBe(drill.boxes[0]!.rngLabel);
    expect(drill.hemmed[0]!.drills.map((d) => d.receiver)).toEqual(["wr1", "wr2"]);
    const lane = playOf({ rules: S7, body: [...base, hemmedPick(3, "RUSHED"), decision("HOLD"), tick(3.5), thrown("wr1")] });
    expect(lane.hemmed[0]).toMatchObject({ told: "HOLD_NO_REP", rollRef: undefined, box: undefined });
    const away = playOf({ rules: S7, body: [...base, boxCheck(3, "OUTSIDE"), hemmedPick(3, "SOUND", { boxed: true }), ...hemmedThrowaway(3)] });
    expect(away.hemmed[0]!.told).toBe("THROWAWAY");
    expect(away.throwaway?.rollRef).toBe(away.hemmed[0]!.rngLabel);
  });

  it("reads the FOUL, the officials' roll and the PENALTY, each naming the :hemmed CHECK", () => {
    const p = playOf({ rules: S7, body: [tick(3), status("CLEAN"), boxCheck(3, "OUTSIDE"), hemmedPick(3, "SOUND", { boxed: true }), ...hemmedThrowaway(3), ...groundingCall(3, true)] });
    const label = p.hemmed[0]!.rngLabel;
    expect(p.fouls).toHaveLength(1);
    expect(p.fouls[0]).toMatchObject({ kind: "INTENTIONAL_GROUNDING", rollRef: label, flagged: true, tick: 3 });
    expect(p.officialSees[0]!.rollRef).toBe(label);
    expect(p.penalties[0]).toMatchObject({ kind: "INTENTIONAL_GROUNDING", rollRef: label, outcome: "ENFORCED" });
  });

  it("a hemmed-in pick is its own kind of pick, and no reaction to a rusher", () => {
    expect(pickKindOf("g:play:1/movement/t3.0:hemmed")).toBe("HEMMED");
    expect(pickKindOf("g:play:1/movement/t3.0/de1:alarm")).toBe("ALARM");
  });
});

describe("ADR-089 step 7, K2's second half: the bail, tagged and counted apart (AM-18 newCount, AM-21 bail)", () => {
  /** Must act's pick at 1.0 s with 1.0 s truly left (r10 10): only a guess of half a second or less sets it off. */
  const spec = (miss: number): PlaySpec => heldMan(miss, { mustAct: [mustActPick(1), decision("STEP_UP")] });

  it("a must-act pick his guess set off while the truth had more than half a second is a bail; the truth setting it is not", () => {
    // E = -60: g10 = floor((10 x 40 + 50) / 100) = 4 <= 5, the truth 10 > 5.
    expect([...bailsOf(playOf(spec(-60)), JF)]).toHaveLength(1);
    // E = -40: g10 = 6 > 5: not set off.
    expect(bailsOf(playOf(spec(-40)), JF).size).toBe(0);
    // E = +40 at a true 0.5 s: the truth sets it, not a bail.
    const atHalf: PlaySpec = { ...heldMan(40), body: [threat7("de1", "TRAVELLING", 2), tick(0.5), status("CLEAN"), tick(1.5), look("de1", 1.5, "EARLY"), feelCheck("de1", 1.5, 40), status("CLEAN"), mustActPick(1.5), decision("STEP_UP")] };
    expect(bailsOf(playOf(atHalf), JF).size).toBe(0);
  });

  it("on an arm that plays his guess at the truth (J0) no bail is read", () => {
    expect(bailsOf(playOf(spec(-60), J0), J0).size).toBe(0);
  });

  it("a bail whose response reacts counts in (a) tagged BAIL and counted apart; a bail that holds is counted apart and not in (a)", () => {
    const events = onePlay(spec(-60));
    const play = readS7Play(events, JF)!;
    const d = readDropback(playsOf(events)[0]!)!;
    const n = newCountOf(events, d, bailsOf(play, JF));
    expect(n.bails).toHaveLength(1);
    expect(n.reactions.map((r) => [r.site, r.response, r.bail])).toEqual([["MUST_ACT", "STEP_UP", true]]);
    expect(n.pressured).toBe(true);
    const held = heldMan(-60, { mustAct: [mustActPick(1), decision("HOLD")] });
    const hEvents = onePlay(held);
    const hn = newCountOf(hEvents, readDropback(playsOf(hEvents)[0]!)!, bailsOf(readS7Play(hEvents, JF)!, JF));
    expect(hn.bails).toHaveLength(1);
    expect(hn.reactions).toEqual([]);
    const fold = emptyS7RowsFold();
    foldS7RowsGame(fold, constructedGame("g", [spec(-60), held]), JF);
    expect(fold.bails).toMatchObject({ picks: 2, onClean: 2, reacting: 1 });
    const rows = s7Rows(fold) as { newCount: { bail: { picks: number } } };
    expect(rows.newCount.bail.picks).toBe(2);
  });

  it("on JF a bail on a CLEAN status that is his first reaction is flushed; with no bail tag the same pick is not", () => {
    // No non-CLEAN status follows the pick, so the pocket never turned.
    const clean: PlaySpec = { rules: S7, body: [threat7("de1", "TRAVELLING", 2), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, -60), status("CLEAN"), mustActPick(1), decision("STEP_UP"), tick(1.5), status("CLEAN"), thrown("wr1")] };
    const events = onePlay(clean);
    const d = readDropback(playsOf(events)[0]!)!;
    expect(newCountOf(events, d, bailsOf(readS7Play(events, JF)!, JF)).flushed).toBe(true);
    expect(newCountOf(events, d).flushed).toBe(false);
  });
});

describe("ADR-089 step 7, K2's second half: the hold share (AM-21 rows, M9's rule)", () => {
  it("a man held into the arrival: E = +40 at a true 0.5 s is guessed at 0.7 s and never acted on; he is exactly half a second away at his first tick", () => {
    const men = holdMenOf(playOf(heldMan(40)), JF);
    expect(men).toEqual([{ rusher: "de1", firstTick: 1.5, firstT10: 5, exactHalf: true, actedTick: undefined, held: true, arrived: true }]);
  });

  it("a man he acts on: E = -40 at a true 0.5 s is guessed at 0.3 s, so he acts at the first such tick", () => {
    const men = holdMenOf(playOf(heldMan(-40)), JF);
    expect(men).toHaveLength(1);
    expect(men[0]).toMatchObject({ actedTick: 1.5, held: false, exactHalf: true });
  });

  it("J0 holds nobody: with no guess every man is acted on at his first tick", () => {
    expect(holdMenOf(playOf(heldMan(undefined), J0), J0).every((m) => !m.held)).toBe(true);
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [heldMan(undefined)]), J0);
    const rows = s7FeelRows(fold) as { holdShare: { byThird: Record<string, { men: number; held: number }> } };
    expect(rows.holdShare.byThird["ALL"]).toMatchObject({ men: 1, held: 0 });
  });

  it("a man the ball left before reaching half a second is not in the denominator; an unregistered man is not either", () => {
    const early: PlaySpec = { rules: S7, body: [threat7("de1", "TRAVELLING", 3), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "EARLY"), feelCheck("de1", 1, 0), status("CLEAN"), thrown("wr1")] };
    expect(holdMenOf(playOf(early), JF)).toEqual([]);
    const missed: PlaySpec = { rules: S7, body: [threat7("de1", "TRAVELLING", 2), tick(0.5), status("CLEAN"), tick(1), look("de1", 1, "MISSED"), status("CLEAN"), tick(1.5), status("PRESSURE"), thrown("wr1")] };
    expect(holdMenOf(playOf(missed), JF)).toEqual([]);
  });

  it("the rows split by Pocket Feel third, with the exactly-half-second men printed apart", () => {
    const opts: S7FeelOptions = { pocketFeelThirdOf: (qb) => (qb === "qb" ? "LOW" : qb === "qb2" ? "HIGH" : undefined) };
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [heldMan(40), heldMan(-40, { quarterback: "qb2" }), heldMan(40, { quarterback: "qb3" })]), JF, opts);
    const rows = s7FeelRows(fold) as { holdShare: { byThird: Record<string, { men: number; held: number; exactlyHalfSecondAtFirstTick: { men: number; held: number }; heldAndArrived: number }> } };
    expect(rows.holdShare.byThird["LOW"]).toMatchObject({ men: 1, held: 1, heldAndArrived: 1, exactlyHalfSecondAtFirstTick: { men: 1, held: 1 } });
    expect(rows.holdShare.byThird["HIGH"]).toMatchObject({ men: 1, held: 0 });
    expect(rows.holdShare.byThird["OTHER"]).toMatchObject({ men: 1, held: 1 });
  });

  it("his typical miss: the mean of |E| and of E by third, beside the chosen size", () => {
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [heldMan(40), heldMan(-20)]), JF, { ratingsOf: () => ({ decisionMaking: 60, pocketFeel: 50, discipline: 60 }) });
    const rows = s7FeelRows(fold) as { typicalMiss: { byThird: Record<string, { men: number; meanAbsPercent: number; meanPercent: number; chosenTypicalPercent: number }> } };
    const cell = rows.typicalMiss.byThird["ALL"]!;
    expect(cell).toMatchObject({ men: 2, meanAbsPercent: 30, meanPercent: 10 });
    expect(cell.chosenTypicalPercent).toBeCloseTo(100 * 0.25 * Math.sqrt(2 / Math.PI), 9);
  });
});

describe("ADR-089 step 7, K2's second half: the hemmed-in option, the DRILLs with no rep, and grounding", () => {
  const FLAT = { decisionMaking: 60, pocketFeel: 60, discipline: 60 };
  const tail = [tick(3), status("CLEAN")];
  const away = (flagged: boolean, withCall = true): PlaySpec => ({ rules: S7, body: [...tail, boxCheck(3, "OUTSIDE"), hemmedPick(3, "SOUND", { boxed: true }), ...hemmedThrowaway(3), ...(withCall ? groundingCall(3, flagged) : [])] });
  const drilled: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "SOUND"), drillRep("wr1", 3), decision("HOLD"), tick(3.5), thrown("wr1")] };
  const laned: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "RUSHED"), decision("HOLD"), tick(3.5), thrown("wr1")] };
  /** SOUND inside at flat 60 is DRILL, but no receiver has a defender on him, so no rep: shows as HOLD with no rep. */
  const drillNoRep: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "SOUND"), decision("HOLD"), tick(3.5), thrown("wr1")] };
  const forced: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "PANICKED"), { type: "CHECK", payload: { checkKind: "scramble", actors: [], roll: { die: "d100", raw: 50, modifiers: [], total: 50, rngLabel: "g:play:1/movement/t3.0:scramble" }, tier: "TIE", band: "CONTAINED", margin: -10, testsAttrs: [] } }, decision("HOLD"), tick(3.5), thrown("wr1")] };

  it("recomputes the option from the band, his feel and his ratings (flat 60: outside THROWAWAY, LANE, DRILL; inside DRILL, LANE, FORCE)", () => {
    const branch = (spec: PlaySpec): string => hemmedBranchOf(playOf(spec).hemmed[0]!, FLAT);
    expect(branch(away(true))).toBe("THROWAWAY");
    expect(branch(drilled)).toBe("DRILL");
    expect(branch(laned)).toBe("LANE");
    expect(branch(drillNoRep)).toBe("DRILL");
    expect(branch(forced)).toBe("FORCE");
    expect(hemmedBranchOf(playOf(laned).hemmed[0]!, undefined)).toBe("LANE_OR_DRILL_NO_REP");
    expect(hemmedBranchOf(playOf(forced).hemmed[0]!, undefined)).toBe("FORCE");
  });

  it("holds the recomputed option to the stream where it tells it, and finds a fault where it does not", () => {
    for (const spec of [away(true), drilled, laned, drillNoRep, forced]) expect(hemmedOptionFaultsOf(playOf(spec), FLAT)).toEqual([]);
    // A THROWAWAY on a SOUND pick inside at flat 60 (DRILL first) is a fault.
    const bad: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "SOUND"), ...hemmedThrowaway(3)] };
    expect(hemmedOptionFaultsOf(playOf(bad), FLAT)).toHaveLength(1);
    // HOLD with no rep on a PANICKED pick inside (FORCE) is a fault.
    const bad2: PlaySpec = { rules: S7, body: [...tail, hemmedPick(3, "PANICKED"), decision("HOLD")] };
    expect(hemmedOptionFaultsOf(playOf(bad2), FLAT)).toHaveLength(1);
  });

  it("the rows: branches, DRILLs with no rep beside the LANE share, how each ends, second escapes", () => {
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [away(true), drilled, laned, drillNoRep, forced]), JF, { ratingsOf: () => FLAT });
    const rows = s7FeelRows(fold) as { hemmedIn: { plays: number; byBranch: Record<string, number>; drillsWithNoRep: number; shares: { lanePct: number }; endsByBranch: Record<string, Record<string, number>>; optionFaults: number }; secondEscapes: { escapes: number; byOption: Record<string, number> } };
    expect(rows.hemmedIn.plays).toBe(5);
    expect(rows.hemmedIn.byBranch).toEqual({ DRILL: 2, FORCE: 1, LANE: 1, THROWAWAY: 1 });
    expect(rows.hemmedIn.drillsWithNoRep).toBe(1);
    expect(rows.hemmedIn.shares.lanePct).toBe(20);
    expect(rows.hemmedIn.endsByBranch["THROWAWAY"]).toEqual({ THROWAWAY: 1 });
    expect(rows.hemmedIn.endsByBranch["DRILL"]).toEqual({ THROW: 2 });
    expect(rows.hemmedIn.optionFaults).toBe(0);
    expect(rows.secondEscapes).toMatchObject({ escapes: 1, byOption: { FORCE: 1 } });
  });

  it("grounding flags per 1,000 dropbacks and per 1,000 snaps beside the real 1.21; the wrong throwaway is counted from the stream", () => {
    const legal: PlaySpec = { rules: S7, body: [route("wr1", "OPEN"), ...tail, boxCheck(3, "OUTSIDE"), hemmedPick(3, "SOUND", { boxed: true }), ...hemmedThrowaway(3)] };
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [away(true), away(false), legal, drilled]), JF, { ratingsOf: () => FLAT });
    const g = (s7FeelRows(fold) as { grounding: Record<string, unknown> }).grounding;
    expect(g).toMatchObject({ fouls: 2, flagged: 1, penalties: 1, officialsRolls: 2, foulsWithoutWrongThrowaway: 0, dropbacks: 4, snaps: 4 });
    expect(g["flagsPer1000Dropbacks"]).toBe(250);
    expect(g["flagsPer1000Snaps"]).toBe(250);
    expect(g["wrongThrowawaysCounted"]).toMatchObject({ n: 2, hemmedThrowaways: 3 });
    expect((g["real"] as { per1000: number }).per1000).toBe(1.21);
  });

  it("under COUNT no FOUL is written, and the wrong throwaway is still counted", () => {
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [away(true, false)]), JF, {});
    const g = (s7FeelRows(fold) as { grounding: { fouls: number; wrongThrowawaysCounted: { n: number } } }).grounding;
    expect(g.fouls).toBe(0);
    expect(g.wrongThrowawaysCounted.n).toBe(1);
  });

  it("a FOUL with no wrong throwaway behind it is counted as one", () => {
    const legalCalled: PlaySpec = { rules: S7, body: [route("wr1", "OPEN"), ...tail, boxCheck(3, "OUTSIDE"), hemmedPick(3, "SOUND", { boxed: true }), ...hemmedThrowaway(3), ...groundingCall(3, true)] };
    const fold = emptyS7FeelFold();
    foldS7FeelGame(fold, constructedGame("g", [legalCalled]), JF, {});
    expect(fold.grounding.foulsWithoutWrong).toBe(1);
  });
});
