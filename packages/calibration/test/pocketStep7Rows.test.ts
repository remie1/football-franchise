/**
 * ADR-089 step 7: THE NEW COUNT AND THE FIRST HALF'S ROWS (step-7 plan §2.10 and §3.2 K2's rows; AM-18
 * `newCount` and `reader`; AM-20 `flushed` and `probes`; `bands.ts`'s `FUTURE_ROWS` due by step 7).
 *
 *  - **The new count**, branch by branch on constructed step-7 streams: (a) a pick that reacts to a
 *    rusher (STEP_UP, SLIDE_POCKET, SIDESTEP, ESCAPE or THROWAWAY) at an `:alarm`, must act's
 *    `:movement` or a `:contact` pick, never HOLD, never the clean pick or the deadline pick; (b) a
 *    `QB_HIT`; (c) a sack, a failed scramble the marker scores as a sack included; printed beside the
 *    physical count ("rusher got close").
 *  - **On H0's played games** (plan 2.10: a build with no alarm reads (a) at must act only) the count
 *    is (a) at must act, (b) or (c), each read apart from the stream's records, play for play.
 *  - **The rows:** the flushed row, the hit-or-sack share on the three counts, SIDESTEP's won share by
 *    where it was chosen, the contact picks' shares, the SOUND share by kind, the won dodge's delay by
 *    the rusher's speed third, and the bench row from the bench arms' rows; every `FUTURE_ROWS` id due
 *    by step 7 is a key of the rows.
 *
 * No step-7 arm is played (step-7 plan §10.1 item 11): the step-7 plays are constructed in the engine's
 * shapes (`s7Fixtures.ts`) and read with J0's tree built on the test's own targets. H0 is a step-6 arm.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { buildStep6Arm, step6ArmDef } from "../src/pocket/arms.js";
import { FUTURE_ROWS } from "../src/pocket/bands.js";
import { goldenGames } from "../src/pocket/corpus.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import type { NoReceiverRow } from "../src/pocket/noReceiverBench.js";
import {
  ALL_RUSHERS,
  emptyS7RowsFold,
  foldS7RowsGame,
  newCountOf,
  pickKindOf,
  reactionSiteOf,
  s7BenchRow,
  s7Rows,
  S7_ROWS_BESIDE,
  type NewCountPlay,
  type S7RowsFold,
  type SpeedThirdOf,
} from "../src/pocket/s7Rows.js";
import { pickResponseAt } from "../src/pocket/s7Stream.js";
import { STEP1_CALLER } from "../src/pocket/step1.js";
import { playsOf, readDropback } from "../src/pocket/throwClass.js";
import { check, constructedGame, decision, onePlay, pursuit, scrambleRun, status, thrown, throwaway, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
import { escapeRoll, fight, handOnHimThrowaway, hit7, mustActPick, pick, S7, sidestep, step7TreeOf, threat7, tl } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");

// --- the plays ---------------------------------------------------------------------------------------

/** The clean pick (`movement/t<tick>:clean`) and the deadline pick (`movement/t<tick>:deadline`). */
const cleanPick = (t: number, band = "SOUND"): Body => check("pocket_movement", `g:play:1/movement/${tl(t)}:clean`, { band });
const deadlinePick = (t: number, band = "SOUND"): Body => check("pocket_movement", `g:play:1/movement/${tl(t)}:deadline`, { band });

const OPEN: readonly Body[] = [tick(0.5), status("CLEAN")];

/** Must act's pick at 1.0 s on a PRESSURE status, de1 half a second away, then `response`. */
function atMustAct(response: readonly Body[], o: { readonly band?: string } = {}): PlaySpec {
  return { body: [...OPEN, tick(1), threat7("de1", "TRAVELLING", 1.5), status("PRESSURE"), mustActPick(1, o.band), ...response] };
}

/** An alarm's pick on de1 at 1.0 s on the status `on`, then `response`. */
function atAlarm(on: "CLEAN" | "PRESSURE", response: readonly Body[], o: { readonly band?: string; readonly yards?: number } = {}): PlaySpec {
  return { ...(o.yards === undefined ? {} : { yards: o.yards }), body: [...OPEN, tick(1), threat7("de1", "TRAVELLING", on === "CLEAN" ? 2.5 : 1.5), status(on), pick("alarm", "de1", 1, o.band), ...response] };
}

/** At the contact site: `rusher` ARRIVED at 1.5 s on a COLLAPSING status, then `response`. */
function atContact(rusher: string, response: readonly Body[]): PlaySpec {
  return { body: [...OPEN, tick(1), threat7(rusher, "TRAVELLING", 1.5), status("PRESSURE"), tick(1.5), threat7(rusher, "ARRIVED", 1.5), status("COLLAPSING"), ...response] };
}

/** A won escape at 1.0 s off the clean pick, run out of the pocket. */
const cleanEscape: readonly Body[] = [cleanPick(1), escapeRoll(1, "ESCAPED"), pursuit(1, 6, "g:play:1/movement/t1.0:scramble"), decision("SCRAMBLE", { direction: "RIGHT" })];

const PLAYS = {
  mustActStepUp: atMustAct([decision("STEP_UP"), tick(1.5), thrown("wr1")]),
  mustActEscapeContained: atMustAct([escapeRoll(1, "CONTAINED"), decision("HOLD"), tick(1.5), thrown("wr1")]),
  mustActThrowaway: atMustAct([decision("THROWAWAY"), throwaway("POCKET_DURESS", { rollRef: "g:play:1/movement/t1.0:movement", outsideTackleBox: false })]),
  mustActHold: atMustAct([decision("HOLD"), tick(1.5), thrown("wr1")]),
  alarmSlideOnClean: atAlarm("CLEAN", [decision("SLIDE_POCKET", { direction: "LEFT" }), tick(1.5), status("CLEAN"), thrown("wr1")]),
  alarmSidestep: atAlarm("PRESSURE", [...sidestep("de1", 1, true, { delayedEta: 2 }), tick(1.5), thrown("wr1")]),
  alarmEscapeOnClean: atAlarm("CLEAN", [escapeRoll(1, "ESCAPED"), pursuit(1, 6, "g:play:1/movement/t1.0:scramble"), decision("SCRAMBLE", { direction: "LEFT" }), tick(1.5), scrambleRun(6)], { yards: 6 }),
  alarmHold: atAlarm("CLEAN", [decision("HOLD"), tick(1.5), status("PRESSURE"), thrown("wr1")]),
  alarmHoldThenStepUp: atAlarm("CLEAN", [decision("HOLD"), tick(1.5), threat7("de2", "TRAVELLING", 2), status("PRESSURE"), pick("alarm", "de2", 1.5), decision("STEP_UP"), tick(2), thrown("wr1")]),
  alarmTurned: atAlarm("CLEAN", [decision("STEP_UP"), tick(1.5), status("PRESSURE"), thrown("wr1")]),
  contactThrowaway: atContact("de1", handOnHimThrowaway("de1", 1.5)),
  contactFightShed: atContact("dt1", [...fight("dt1", 1.5, false), tick(2), thrown("wr1")]),
  contactFightSack: atContact("dt1", fight("dt1", 1.5, true)),
  contactSidestep: atContact("de1", [...sidestep("de1", 1.5, true, { pickBody: pick("contact", "de1", 1.5), delayedEta: 2 }), tick(2), thrown("wr1")]),
  cleanPickFailedScramble: { marker: true, yards: -2, body: [...OPEN, tick(1), status("CLEAN"), ...cleanEscape, tick(1.5), check("tackle", "g:play:1/tackle/t1.5", { actors: ["qb", "lb1"], margin: -3 }), scrambleRun(-2)] },
  deadlineThrowaway: { body: [...OPEN, tick(1), status("CLEAN"), ...cleanEscape, tick(6), deadlinePick(6), decision("THROWAWAY"), throwaway("OUT_OF_POCKET", { rollRef: "g:play:1/movement/t6.0:deadline", outsideTackleBox: true })] },
  hitOnly: atContact("de1", [thrown("wr1"), hit7("de1", 1.5, "THROWING")]),
  nothing: { body: [...OPEN, tick(1), status("CLEAN"), thrown("wr1")] },
  // rows-1: a STEP_UP off the clean pick at 1.0 s, then must act's STEP_UP at 1.5 s: after the clean pick no
  // reaction counts in (a) (AM-18 newCount), so not pressured, though the pocket collapsed.
  cleanStepUpThenMustAct: {
    body: [...OPEN, tick(1), status("CLEAN"), threat7("de1", "TRAVELLING", 2), cleanPick(1), decision("STEP_UP"), tick(1.5), status("COLLAPSING"), mustActPick(1.5), decision("STEP_UP"), tick(2), thrown("wr1")],
  },
  // rows-2: a FIGHT at the contact ending in a shed (its QB_HIT), then must act's escape and a run, no throw:
  // pressured on (a) and (b), and no hit-or-sack (a hit counts only on a play that ends in a pass attempt).
  contactFightShedEscape: {
    yards: 5,
    body: [
      ...atContact("dt1", []).body,
      ...fight("dt1", 1.5, false),
      threat7("dt1", "DELAYED", 2.5),
      mustActPick(1.5),
      escapeRoll(1.5, "ESCAPED"),
      pursuit(1.5, 6, "g:play:1/movement/t1.5:scramble"),
      decision("SCRAMBLE", { direction: "LEFT" }),
      scrambleRun(5),
    ],
  },
  // rows-3: a HOLD at the alarm on CLEAN, a CLEAN status after it and a throw: no reaction, not flushed.
  alarmHoldOnCleanThenThrow: atAlarm("CLEAN", [decision("HOLD"), tick(1.5), status("CLEAN"), thrown("wr1")]),
  // rows-3: the first alarm's SLIDE_POCKET on PRESSURE, then a CLEAN status and a second alarm's ESCAPE on
  // CLEAN with no status after: the first alarm reaction did not come on CLEAN, so not flushed.
  alarmSlideThenEscapeOnClean: atAlarm(
    "PRESSURE",
    [
      decision("SLIDE_POCKET", { direction: "LEFT" }),
      threat7("de1", "DELAYED", 3),
      threat7("de2", "TRAVELLING", 3),
      tick(1.5),
      status("CLEAN"),
      pick("alarm", "de2", 1.5),
      escapeRoll(1.5, "ESCAPED"),
      pursuit(1.5, 6, "g:play:1/movement/t1.5:scramble"),
      decision("SCRAMBLE", { direction: "LEFT" }),
      scrambleRun(6),
    ],
    { yards: 6 },
  ),
  // rows-4 (CHOSEN): must act's STEP_UP on PRESSURE is his first reaction; an alarm's ESCAPE on a CLEAN
  // status after it is not his first, so not flushed.
  mustActThenAlarmEscapeOnClean: {
    yards: 6,
    body: [
      ...atMustAct([decision("STEP_UP"), threat7("de1", "DELAYED", 3), threat7("de2", "TRAVELLING", 3)]).body,
      tick(1.5),
      status("CLEAN"),
      pick("alarm", "de2", 1.5),
      escapeRoll(1.5, "ESCAPED"),
      pursuit(1.5, 6, "g:play:1/movement/t1.5:scramble"),
      decision("SCRAMBLE", { direction: "LEFT" }),
      scrambleRun(6),
    ],
  },
} satisfies Readonly<Record<string, PlaySpec>>;
type PlayName = keyof typeof PLAYS;

/** One constructed play's new count, read as the fold reads it. */
function countOf(spec: PlaySpec): NewCountPlay {
  const play = playsOf(constructedGame("g", [{ rules: S7, ...spec }]))[0]!;
  const d = readDropback(play);
  if (d === undefined) throw new Error("not a dropback");
  return newCountOf(play.events, d);
}

/** The fold over constructed plays (step-7 plays unless a spec names its stamp), read with J0. */
function foldOf(specs: readonly PlaySpec[], speedThirdOf?: SpeedThirdOf): S7RowsFold {
  const fold = emptyS7RowsFold();
  foldS7RowsGame(fold, constructedGame("g", specs.map((s) => ({ rules: S7, ...s }))), J0, speedThirdOf);
  return fold;
}

// --- the new count, branch by branch -------------------------------------------------------------------

describe("the new count on constructed step-7 streams (plan 2.10; AM-18 newCount)", () => {
  /** reactions as site/response, then (b) hit, (c) sacked, the count, the physical count, flushed, hit-or-sack. */
  const EXPECTED: Readonly<Record<PlayName, readonly [readonly string[], boolean, boolean, boolean, boolean, boolean, boolean]>> = {
    mustActStepUp: [["MUST_ACT/STEP_UP"], false, false, true, true, false, false],
    mustActEscapeContained: [["MUST_ACT/ESCAPE"], false, false, true, true, false, false],
    mustActThrowaway: [["MUST_ACT/THROWAWAY"], false, false, true, true, false, false],
    mustActHold: [[], false, false, false, true, false, false],
    alarmSlideOnClean: [["ALARM/SLIDE_POCKET"], false, false, true, false, true, false],
    alarmSidestep: [["ALARM/SIDESTEP"], false, false, true, true, false, false],
    alarmEscapeOnClean: [["ALARM/ESCAPE"], false, false, true, false, true, false],
    alarmHold: [[], false, false, false, true, false, false],
    alarmHoldThenStepUp: [["ALARM/STEP_UP"], false, false, true, true, false, false],
    alarmTurned: [["ALARM/STEP_UP"], false, false, true, true, false, false],
    contactThrowaway: [["CONTACT/THROWAWAY"], true, false, true, true, false, true],
    contactFightShed: [[], true, false, true, true, false, true],
    contactFightSack: [[], true, true, true, true, false, true],
    contactSidestep: [["CONTACT/SIDESTEP"], false, false, true, true, false, false],
    cleanPickFailedScramble: [[], false, true, true, false, false, true],
    deadlineThrowaway: [[], false, false, false, false, false, false],
    hitOnly: [[], true, false, true, true, false, true],
    nothing: [[], false, false, false, false, false, false],
    cleanStepUpThenMustAct: [[], false, false, false, true, false, false],
    contactFightShedEscape: [["MUST_ACT/ESCAPE"], true, false, true, true, false, false],
    alarmHoldOnCleanThenThrow: [[], false, false, false, false, false, false],
    alarmSlideThenEscapeOnClean: [["ALARM/SLIDE_POCKET", "ALARM/ESCAPE"], false, false, true, true, false, false],
    mustActThenAlarmEscapeOnClean: [["MUST_ACT/STEP_UP", "ALARM/ESCAPE"], false, false, true, true, false, false],
  };

  for (const [name, expected] of Object.entries(EXPECTED) as [PlayName, (typeof EXPECTED)[PlayName]][]) {
    it(`${name}: its reactions, (b), (c), the count beside the physical count, flushed and the hit-or-sack`, () => {
      const n = countOf(PLAYS[name]);
      expect([n.reactions.map((r) => `${r.site}/${r.response}`), n.hit, n.sacked, n.pressured, n.physical, n.flushed, n.hitOrSack]).toEqual(expected);
    });
  }

  it("the fold: the union of its branches, each branch on its own, the two counts crossed, the hit-or-sack share on the three counts", () => {
    const fold = foldOf(Object.values(PLAYS));
    expect(fold.dropbacks).toBe(23);
    expect(fold.s7Dropbacks).toBe(23);
    expect(fold.newCount).toEqual({ pressured: 17, hitOrSack: 5 });
    expect(fold.physical).toEqual({ pressured: 17, hitOrSack: 4 });
    expect(fold.physicalOrFlushed).toEqual({ pressured: 19, hitOrSack: 4 });
    expect(fold.branches).toEqual({ a: 13, b: 5, c: 2 });
    expect(fold.aBySite).toEqual({ ALARM: 7, MUST_ACT: 5, CONTACT: 2 });
    expect(fold.reactions).toEqual({
      "MUST_ACT/STEP_UP": 2,
      "MUST_ACT/ESCAPE": 2,
      "MUST_ACT/THROWAWAY": 1,
      "ALARM/SLIDE_POCKET": 2,
      "ALARM/SIDESTEP": 1,
      "ALARM/ESCAPE": 3,
      "ALARM/STEP_UP": 2,
      "CONTACT/THROWAWAY": 1,
      "CONTACT/SIDESTEP": 1,
    });
    expect(fold.crossTab).toEqual({ both: 14, newOnly: 3, physicalOnly: 3, neither: 3 });
    expect(fold.flushed).toBe(2);
    const rows = s7Rows(fold);
    const hit = rows["row:pressured_reaching_hit_or_sack"] as Readonly<Record<string, { readonly pct: number | null; readonly hitOrSack: number; readonly pressured: number }>>;
    expect(hit["rusherGotClose"]).toEqual({ pct: (100 * 4) / 17, hitOrSack: 4, pressured: 17 });
    expect(hit["rusherGotCloseOrFlushed"]).toEqual({ pct: (100 * 4) / 19, hitOrSack: 4, pressured: 19 });
    expect(hit["pressured"]).toEqual({ pct: (100 * 5) / 17, hitOrSack: 5, pressured: 17 });
    expect(hit["real"]).toBe(S7_ROWS_BESIDE.pressuredReachingHit);
    expect(rows["newCount"]).toMatchObject({ pressured: { per100: (100 * 17) / 23, n: 17 }, rusherGotClose: { per100: (100 * 17) / 23, n: 17 }, dropbacks: 23 });
    expect(rows["flushed"]).toMatchObject({ per100: (100 * 2) / 23, n: 2, rusherGotCloseOrFlushed: { per100: (100 * 19) / 23, n: 19 } });
    expect(rows["ownOutputs"]).toMatchObject({ contactPicks: { fightPct: 60, throwawayPct: 20, sidestepPct: 20, byChoice: { FIGHT: 3, SIDESTEP: 1, THROWAWAY: 1 }, picks: 5 } });
    expect(fold.picks.n).toBe(27);
    expect(Object.fromEntries(Object.entries(fold.picks.byKind).map(([k, c]) => [k, c.n]))).toEqual({ MUST_ACT: 7, ALARM: 11, CONTACT: 5, CLEAN: 3, DEADLINE: 1 });
  });

  it("rows-1: no pick after the first clean, deadline or hemmed-in pick counts in (a); an alarm's pick after one can still be his first reaction, so it may flush him (rows-4's reading)", () => {
    expect(countOf(PLAYS.cleanStepUpThenMustAct)).toMatchObject({ reactions: [], pressured: false, physical: true });
    const hemmed = (t: number): Body => check("pocket_movement", `g:play:1/movement/${tl(t)}:hemmed`, { band: "SOUND" });
    const afterHemmed: PlaySpec = { body: [...OPEN, tick(1), status("PRESSURE"), hemmed(1), decision("HOLD"), tick(1.5), status("COLLAPSING"), mustActPick(1.5), decision("STEP_UP"), tick(2), thrown("wr1")] };
    expect(countOf(afterHemmed)).toMatchObject({ reactions: [], pressured: false });
    // The same must act's STEP_UP with no pick before it is (a).
    const alone: PlaySpec = { body: [...OPEN, tick(1), status("PRESSURE"), tick(1.5), status("COLLAPSING"), mustActPick(1.5), decision("STEP_UP"), tick(2), thrown("wr1")] };
    expect(countOf(alone).reactions.map((r) => `${r.site}/${r.response}`)).toEqual(["MUST_ACT/STEP_UP"]);
    // A STEP_UP off the clean pick, then an alarm's SLIDE_POCKET on CLEAN with no status after: flushed, not pressured.
    const flushedAfterClean: PlaySpec = { body: [...OPEN, tick(1), status("CLEAN"), cleanPick(1), decision("STEP_UP"), tick(1.5), status("CLEAN"), pick("alarm", "de1", 1.5), decision("SLIDE_POCKET", { direction: "LEFT" }), tick(2), thrown("wr1")] };
    expect(countOf(flushedAfterClean)).toMatchObject({ reactions: [], pressured: false, flushed: true });
  });

  it("flushed: the first alarm pick other than HOLD on a CLEAN status with no non-CLEAN status after it; a HOLD at the alarm is no reaction and flushes nothing", () => {
    expect(countOf(PLAYS.alarmSlideOnClean).flushed).toBe(true);
    // The escape ends the published statuses before the pocket turns: flushed, and not pressured on the physical count.
    expect([countOf(PLAYS.alarmEscapeOnClean).flushed, countOf(PLAYS.alarmEscapeOnClean).physical]).toEqual([true, false]);
    // The pocket turned after the step-up: not flushed, and the physical count has it.
    expect([countOf(PLAYS.alarmTurned).flushed, countOf(PLAYS.alarmTurned).physical]).toEqual([false, true]);
    // A HOLD on CLEAN, then the first reaction on PRESSURE.
    expect(countOf(PLAYS.alarmHoldThenStepUp).flushed).toBe(false);
    expect(countOf(PLAYS.alarmHold).flushed).toBe(false);
    // Must act's own pick is no alarm.
    expect(countOf(atMustAct([decision("STEP_UP"), tick(1.5), status("CLEAN"), thrown("wr1")])).flushed).toBe(false);
    // rows-3: a HOLD at the alarm on CLEAN with only CLEAN after it is no reaction, so nothing is flushed.
    expect(countOf(PLAYS.alarmHoldOnCleanThenThrow).flushed).toBe(false);
    // rows-3: the first alarm reaction came on PRESSURE; a later one on CLEAN is not the first.
    expect(countOf(PLAYS.alarmSlideThenEscapeOnClean).flushed).toBe(false);
    // rows-4 (CHOSEN): his first reaction was must act's, so an alarm's ESCAPE on CLEAN after it flushes nothing.
    expect(countOf(PLAYS.mustActThenAlarmEscapeOnClean).flushed).toBe(false);
  });

  it("reads any stamp's stream for the count; the step-7 outputs (dodges, contact picks) read a step-7 play only", () => {
    const s6 = { ...atMustAct([escapeRoll(1, "CONTAINED"), decision("HOLD"), tick(1.5), thrown("wr1")]), rules: "pocket-1.s6" };
    const s4 = { ...atContact("de1", [thrown("wr1"), hit7("de1", 1.5, "THROWING")]), rules: "pocket-1.s4" };
    const fold = foldOf([s6, s4, PLAYS.contactSidestep]);
    expect([fold.dropbacks, fold.s7Dropbacks]).toEqual([3, 1]);
    expect(fold.aBySite).toEqual({ ALARM: 0, MUST_ACT: 1, CONTACT: 1 });
    expect(fold.branches).toEqual({ a: 2, b: 1, c: 0 });
    expect(fold.newCount.pressured).toBe(3);
    expect([fold.dodges.n, fold.contactPicks.n]).toEqual([1, 1]);
  });

  it("pickResponseAt: the decision after the pick, ESCAPE when its escape roll comes first, nothing past the next TICK or the next pick", () => {
    const responseOf = (spec: PlaySpec): string | undefined => {
      const events = onePlay({ rules: S7, ...spec });
      const index = events.findIndex((e) => e.event.type === "CHECK" && (e.event.payload as { readonly checkKind?: string }).checkKind === "pocket_movement");
      return pickResponseAt(events, index);
    };
    expect(responseOf(PLAYS.alarmSlideOnClean)).toBe("SLIDE_POCKET");
    expect(responseOf(PLAYS.alarmEscapeOnClean)).toBe("ESCAPE");
    expect(responseOf(PLAYS.mustActEscapeContained)).toBe("ESCAPE");
    expect(responseOf(PLAYS.contactFightShed)).toBe("HOLD");
    expect(responseOf(atAlarm("PRESSURE", [tick(1.5), decision("STEP_UP")]))).toBeUndefined();
    expect(responseOf(atAlarm("PRESSURE", [pick("alarm", "de2", 1), decision("STEP_UP")]))).toBeUndefined();
  });

  it("a pick's site and kind by its label: the alarm's, the contact's and must act's react to a rusher; the clean, deadline and hemmed-in picks do not", () => {
    const labels = ["g:play:1/movement/t1.0/de1:alarm", "g:play:1/movement/t1.0/de1:contact", "g:play:1/movement/t1.0:movement", "g:play:1/movement/t1.0:clean", "g:play:1/movement/t1.0:deadline", "g:play:1/movement/t1.0:hemmed", "g:play:1/movement/t1.5"];
    expect(labels.map(reactionSiteOf)).toEqual(["ALARM", "CONTACT", "MUST_ACT", undefined, undefined, undefined, undefined]);
    expect(labels.map(pickKindOf)).toEqual(["ALARM", "CONTACT", "MUST_ACT", "CLEAN", "DEADLINE", "HEMMED", "OTHER"]);
  });
});

// --- the first half's own outputs ------------------------------------------------------------------------

describe("each new read's own output (AM-20 probes)", () => {
  /** SIDESTEP: won at the alarm on de1, lost at must act on de2, won at the contact on de2, won at the alarm on dt1, won with no threat of his before it. */
  const DODGES: readonly PlaySpec[] = [
    atAlarm("PRESSURE", [...sidestep("de1", 1, true, { delayedEta: 2 }), tick(1.5), thrown("wr1")]),
    { body: [...OPEN, tick(1), threat7("de2", "TRAVELLING", 1), status("COLLAPSING"), ...sidestep("de2", 1, false, { pickBody: mustActPick(1) })] },
    atContact("de2", [...sidestep("de2", 1.5, true, { pickBody: pick("contact", "de2", 1.5), delayedEta: 2.5 }), tick(2), thrown("wr1")]),
    { body: [...OPEN, tick(1), threat7("dt1", "TRAVELLING", 1.5, { alignment: "INTERIOR" }), status("PRESSURE"), pick("alarm", "dt1", 1), ...sidestep("dt1", 1, true, { delayedEta: 2 }), tick(1.5), thrown("wr1")] },
    { body: [...OPEN, tick(1), status("PRESSURE"), pick("alarm", "de1", 1), ...sidestep("de1", 1, true, { delayedEta: 2 }), tick(1.5), thrown("wr1")] },
  ];
  const THIRDS: SpeedThirdOf = (r) => ({ de1: "LOW", de2: "HIGH" })[r];

  it("SIDESTEP's won share, by where it was chosen, the stand-in 65.2% beside", () => {
    const row = s7Rows(foldOf(DODGES, THIRDS))["row:sidestep_won_share"];
    expect(row).toMatchObject({
      pct: 80,
      won: 4,
      dodges: 5,
      bySite: { ALARM: { pct: 100, won: 3, dodges: 3 }, CONTACT: { pct: 100, won: 1, dodges: 1 }, MUST_ACT: { pct: 0, won: 0, dodges: 1 } },
      standIn: S7_ROWS_BESIDE.sidestepWon,
    });
    // rows-7: the stand-in's figure is labeled as what it is.
    expect(S7_ROWS_BESIDE.sidestepWon).toEqual({ pct: 65.2, label: "MEASURED by the design's stand-in (ADR-089:860): SIDESTEP's won share" });
  });

  it("the won dodge's delay by the rusher's speed third: a rusher in no third apart, a dodge with no threat before it counted missing, and one group without thirds", () => {
    const by = s7Rows(foldOf(DODGES, THIRDS))["ownOutputs"] as { readonly wonDodgeDelayBySpeedThird: unknown };
    expect(by.wonDodgeDelayBySpeedThird).toEqual({ byThird: { HIGH: { meanSeconds: 1, n: 1 }, LOW: { meanSeconds: 0.5, n: 1 } }, otherRushers: { meanSeconds: 0.5, n: 1 }, missing: 1 });
    const one = foldOf(DODGES).wonDodgeDelay;
    expect(Object.keys(one.byThird)).toEqual([ALL_RUSHERS]);
    expect(one.byThird[ALL_RUSHERS]!.n).toBe(3);
    expect(one.byThird[ALL_RUSHERS]!.sumSeconds / 3).toBeCloseTo(2 / 3, 12);
    expect([one.otherRushers.n, one.missing]).toEqual([0, 1]);
  });

  it("the SOUND share of every pocket_movement pick, by kind beside", () => {
    const plays: readonly PlaySpec[] = [
      atMustAct([decision("HOLD"), tick(1.5), thrown("wr1")], { band: "RUSHED" }),
      atAlarm("PRESSURE", [decision("STEP_UP"), tick(1.5), status("COLLAPSING"), mustActPick(1.5), decision("HOLD"), tick(2), thrown("wr1")]),
      { body: [...OPEN, tick(1), status("CLEAN"), cleanPick(1, "PANICKED"), decision("HOLD"), tick(1.5), thrown("wr1")] },
      atContact("dt1", [...fight("dt1", 1.5, false), tick(2), thrown("wr1")]),
      { body: [...OPEN, tick(1), status("CLEAN"), check("pocket_movement", "g:play:1/movement/t1.0:hemmed", { band: "SOUND" }), decision("HOLD"), tick(1.5), thrown("wr1")] },
      { body: [...OPEN, tick(1), status("CLEAN"), ...cleanEscape, tick(6), deadlinePick(6, "RUSHED"), decision("THROWAWAY"), throwaway("OUT_OF_POCKET", { outsideTackleBox: true })] },
    ];
    const sound = (s7Rows(foldOf(plays))["ownOutputs"] as { readonly soundShare: unknown }).soundShare;
    expect(sound).toEqual({
      pct: 62.5,
      sound: 5,
      picks: 8,
      byKind: {
        ALARM: { pct: 100, sound: 1, picks: 1 },
        CLEAN: { pct: 50, sound: 1, picks: 2 },
        CONTACT: { pct: 100, sound: 1, picks: 1 },
        DEADLINE: { pct: 0, sound: 0, picks: 1 },
        HEMMED: { pct: 100, sound: 1, picks: 1 },
        MUST_ACT: { pct: 50, sound: 1, picks: 2 },
      },
    });
  });

  it("an empty fold prints null shares, never NaN", () => {
    const rows = s7Rows(emptyS7RowsFold());
    expect(JSON.stringify(rows)).not.toContain("NaN");
    expect((rows["row:sidestep_won_share"] as { readonly pct: unknown }).pct).toBeNull();
    expect((rows["row:pressured_reaching_hit_or_sack"] as { readonly pressured: { readonly pct: unknown } }).pressured.pct).toBeNull();
  });
});

// --- the bench row and FUTURE_ROWS -------------------------------------------------------------------------

describe("the bench row and the rows due by step 7", () => {
  const row = (alignment: "INTERIOR" | "EDGE", passer: "FLAT" | "POISED", sacksPct: number): NoReceiverRow => ({
    alignment,
    passer,
    plays: 100,
    skipped: 0,
    notExact: 0,
    readsFound: 0,
    thrown: 0,
    leftAtSnapMean: 2,
    sacksPct,
    hitsPct: 0,
    throwawaysPct: 0,
    scramblesPct: 0,
    pressuredPct: 100,
    decisionMix: {},
    lastDecisionMix: {},
  });

  it("row:never_finds_receiver_bench: the interior and edge sack rates by arm, each with the free rusher's mean time left at the snap (rows-5), and the interior rate over the edge's, null when the edge's is 0", () => {
    const r = s7BenchRow({ JBP: [row("INTERIOR", "POISED", 45), row("EDGE", "POISED", 0)], JB0: [row("INTERIOR", "FLAT", 60), row("EDGE", "FLAT", 20)] })["row:never_finds_receiver_bench"] as {
      readonly byArm: Readonly<Record<string, unknown>>;
    };
    expect(Object.keys(r.byArm)).toEqual(["JB0", "JBP"]);
    expect(r.byArm["JB0"]).toEqual({ passer: "FLAT", interior: { sacksPct: 60, plays: 100, notExact: 0, leftAtSnapMean: 2 }, edge: { sacksPct: 20, plays: 100, notExact: 0, leftAtSnapMean: 2 }, gap: 3 });
    expect(r.byArm["JBP"]).toMatchObject({ passer: "POISED", gap: null });
  });

  it("every FUTURE_ROWS id due by step 7 is a key of the step-7 rows or the bench row", () => {
    const keys = new Set([...Object.keys(s7Rows(emptyS7RowsFold())), ...Object.keys(s7BenchRow({}))]);
    const due = Object.entries(FUTURE_ROWS).filter(([, r]) => r.mustExistBy === "7");
    expect(due.length).toBe(3);
    for (const [id] of due) expect(keys.has(id), id).toBe(true);
  });
});

// --- H0's played games ------------------------------------------------------------------------------------

/** Must act's own pick label (`movement/t<tick>:movement`), written here apart from the readers'. */
const MUST_ACT_LABEL = /\/movement\/t\d+(\.\d+)?:movement$/;
/** The clean, deadline and hemmed-in picks' labels, after the first of which no pick counts in (a). */
const CUT_LABEL = /\/movement\/t\d+(\.\d+)?:(clean|deadline|hemmed)$/;
/** The decisions that react to a rusher; ESCAPE is read from its escape roll (a `scramble` CHECK). */
const REACTION_DECISIONS: ReadonlySet<string> = new Set(["STEP_UP", "SLIDE_POCKET", "SIDESTEP", "THROWAWAY"]);
const GAMES = 10;

describe("the new count on H0's played games (plan 2.10: with no alarm it is (a) at must act, (b) or (c))", () => {
  it(
    "every dropback's count is (a) at must act, (b) or (c), each read apart from the stream's records; no alarm or contact pick is read and nothing is flushed",
    () => {
      const { tunables } = buildStep6Arm(step6ArmDef("H0")!);
      const fold = emptyS7RowsFold();
      const tally = { dropbacks: 0, a: 0, b: 0, c: 0, aAlone: 0, bAlone: 0, cAlone: 0, pressured: 0, physical: 0 };
      for (const league of GOLDEN_LEAGUES) {
        goldenGames(
          league,
          (o) => {
            const events = o.events as readonly MatchEventEnvelope[];
            foldS7RowsGame(fold, events, tunables);
            for (const play of playsOf(events)) {
              const d = readDropback(play);
              if (d === undefined) continue;
              tally.dropbacks += 1;
              const picks = d.checks.filter((c) => c.checkKind === "pocket_movement");
              // One pick a tick on this build, so a tick names the pick that a decision or an escape roll on it answers.
              expect(new Set(picks.map((c) => c.tick)).size, play.playId).toBe(picks.length);
              // AM-18 newCount (rows-1): no pick after the first clean, deadline or hemmed-in pick counts in (a).
              const cutAt = picks.find((c) => CUT_LABEL.test(c.rngLabel))?.tick ?? Number.POSITIVE_INFINITY;
              const a = picks
                .filter((c) => MUST_ACT_LABEL.test(c.rngLabel) && c.tick < cutAt)
                .some((c) => d.decisions.some((x) => x.tick === c.tick && REACTION_DECISIONS.has(x.choice)) || d.checks.some((x) => x.checkKind === "scramble" && x.tick === c.tick));
              const b = play.events.some((e) => e.event.type === "QB_HIT");
              const c = d.sacked;
              const n = newCountOf(play.events, d);
              expect(
                n.reactions.every((r) => r.site === "MUST_ACT"),
                play.playId,
              ).toBe(true);
              expect([n.reactions.length > 0, n.hit, n.sacked, n.pressured, n.flushed], play.playId).toEqual([a, b, c, a || b || c, false]);
              if (a) tally.a += 1;
              if (b) tally.b += 1;
              if (c) tally.c += 1;
              if (a && !b && !c) tally.aAlone += 1;
              if (b && !a && !c) tally.bAlone += 1;
              if (c && !a && !b) tally.cAlone += 1;
              if (n.pressured) tally.pressured += 1;
              if (n.physical) tally.physical += 1;
            }
          },
          { tunables, callerVersion: STEP1_CALLER, first: GAMES },
        );
      }
      expect(fold.dropbacks).toBe(tally.dropbacks);
      expect(fold.s7Dropbacks).toBe(0);
      expect(fold.aBySite).toEqual({ ALARM: 0, MUST_ACT: tally.a, CONTACT: 0 });
      expect(fold.branches).toEqual({ a: tally.a, b: tally.b, c: tally.c });
      expect([fold.newCount.pressured, fold.physical.pressured, fold.flushed]).toEqual([tally.pressured, tally.physical, 0]);
      // Not vacuous: each branch alone makes some dropback pressured.
      expect(Math.min(tally.aAlone, tally.bAlone, tally.cAlone)).toBeGreaterThan(0);
      console.log(
        `H0, the first ${String(GAMES)} golden games a league (MEASURED): ${String(tally.dropbacks)} dropbacks; pressured ${String(tally.pressured)} (a ${String(tally.a)}, b ${String(tally.b)}, c ${String(tally.c)}; a alone ${String(tally.aAlone)}, b alone ${String(tally.bAlone)}, c alone ${String(tally.cAlone)}); rusher got close ${String(tally.physical)}; crossed ${JSON.stringify(fold.crossTab)}; reactions ${JSON.stringify(fold.reactions)}`,
      );
    },
    300_000,
  );
});
