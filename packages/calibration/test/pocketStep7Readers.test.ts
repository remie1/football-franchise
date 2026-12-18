/**
 * ADR-089 step 7: THE FIRST HALF'S READERS, ON CONSTRUCTED STEP-7 STREAMS (step-7 plan §3.2 K2, the
 * first half; the Orchestrator's FOR CAL-2 (1), restated at 72141b3).
 *
 *  - **M6** (`m6Contact.ts`'s step-7 fold): each contact credited to the man its own records name, on
 *    a tick with two men arrived (FOR CAL-2 (1)(a)), where step 4's `contactOf` keeps the last ARRIVED;
 *    a lost dodge is SIDESTEP's lost branch at the alarm, at must act and at the contact, never FIGHT
 *    ((1)(b)); a throwaway with a hand on him is its own branch, apart from an in-pocket throwaway with
 *    no man on him ((1)(c)); NEVER contacts, contests with no choice and the caught escape apart; the
 *    FIGHT share by the passer's strength third and agility third; step 4's every-contact-is-FIGHT
 *    fold counts a step-7 play apart and reads it no further; a lost dodge whose contest or its
 *    `QB_HIT` names another man is a fault on both of SIDESTEP_LOST's paths (R14 sight-4).
 *  - **M4** (`m4AlarmMix.ts`): the alarms man by man, FIRED, FOLDED, dropped after a pick that left
 *    the pocket (an escape, a throwaway, a contest that ends the play), dropped when he came round
 *    behind, not reached; each seam and its moment: the snap's, the line battle's, a top-of-tick
 *    look's (its own tick), a bull rusher's push window (one tick step after its first report, classed
 *    by his later PUSH threat), the one roll's free runner seen at the snap (D20), and under FIRST_LOOK
 *    his first threat that stood (R14 stream-2, stream-3, stream-5, stream-6); a bull rusher with no
 *    threat classed PUSH by his rep.
 *  - **M5** (`m5Mirror.ts`): the slides by side, the slides that brought a man sooner (his card side
 *    the slide's, unregistered at the slide, re-published before the tick's next pick or decision;
 *    R14 stream-4), the parity ties apart (a clean slide on an even card, stream-7); AM-17's M5-P on
 *    the slide's two rows at the cut 2.491; O10's table printed beside.
 *  - **M7 by looks** (`m7Sight.ts`, AM-4 `rule.M7`): the exact chance of one look against the 100
 *    faces, the looks to his etaTick, a threat's EARLY, LATE and NEVER, the target and its band, the
 *    fold on a step-6 stream (the construct H0 reads) and on a step-7 stream (the returns, and the
 *    stream's own sight beside it: the `:sense` looks against their restated chances with the
 *    `:return` looks apart, sight-1; the first forcing tick and the plays missed there, sight-2); a
 *    SIDE look, whose roll names no from-class, restated with no mismatch (stream-1).
 *  - **s4**: a `:dodge` is no contest, and a man dodged comes from BEHIND at his later contact.
 *  - **s2's must act** (`s2Stream.ts`, the other readers of registered): the threat part's first
 *    minimum over the men he had registered and its second over every live man; the alarm's and the
 *    contact choice's picks and their throwaways apart from must act's acts; an act after a contest on
 *    its own tick read on the list the contest left.
 *  - **Step 3's late-man check on a step-7 stream** (`s7LateMan.ts`): a won dodge's DELAYED names the
 *    `:dodge` CHECK; step 3's check reads it as a fault, step 7's reading (his first publication's
 *    `rollRef`) passes it.
 *
 * No step-7 arm is played (step-7 plan §10.1 item 11): the J trees are built on the test's own targets
 * and petitions and only read constructed streams. The played readings wait on the lift
 * (`pocketStep7Lifted.test.ts`).
 */
import { traitId, type MatchEventEnvelope, type PlayerState } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { describe, expect, it } from "vitest";
import { pushMarginOf } from "../src/pocket/approach.js";
import { beatTickOf, lateBreakingTimeS, passRushBandOf } from "../src/pocket/clocks.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import { emptyM4Step7Fold, foldM4Step7Game, isMustActPickLabel, m4Step7Summary, s7AlarmsOf } from "../src/pocket/m4AlarmMix.js";
import { emptyM5Game, m5Compare, m5GameOf, m5PairedS7, M5P_S7_CUT, M5P_S7_ROWS, parityTiesOf, s7Slides, type M5Game, type M5Run } from "../src/pocket/m5Mirror.js";
import {
  contactOf,
  emptyM6Step4Fold,
  emptyM6Step7Fold,
  foldM6Step4Game,
  foldM6Step7Game,
  foldM6Step7Play,
  m6Step7Summary,
  s7ContactsOf,
  type M6Step7Fold,
} from "../src/pocket/m6Contact.js";
import {
  emptyM7LooksFold,
  foldM7LooksGame,
  leadOf,
  LOOK_CONSTANTS,
  lookBandOf,
  lookChance,
  lookClosenessOf,
  lookMarginOf,
  looksShares,
  looksToEta,
  m7LooksSummary,
  m7LooksTarget,
  returnsOf,
  type M7LooksFold,
  type SenseFrom,
} from "../src/pocket/m7Sight.js";
import { forcingRuleOf } from "../src/pocket/m2ForcingSource.js";
import { forcedActsOf, mustActPartsOf, readS2Play, type S2Context } from "../src/pocket/s2Stream.js";
import { emptyLateBlockFold, lateBlockCheck } from "../src/pocket/s3Stream.js";
import { dialsOf, lateBeatLabelOf, lateReportedMarginS, s1PlaysOf, tierOf } from "../src/pocket/s1Stream.js";
import { emptyS4Fold, foldS4Game, s4PlaysOf } from "../src/pocket/s4Stream.js";
import { firstRollRefView, lateBlockCheckS7 } from "../src/pocket/s7LateMan.js";
import { fromReadOnRoll } from "../src/pocket/s7Restated.js";
import { readS7Play, registrationOf, retiredAtCreation, s7PlaysOf, type S7Play } from "../src/pocket/s7Stream.js";
import { dropbacksOf, playsOf, readDropback } from "../src/pocket/throwClass.js";
import { check, constructedGame, decision, ev, onePlay, pursuit, roll, scrambleRun, status, thrown, throwaway, tick, type Body, type PlaySpec } from "./s6Fixtures.js";
import { contest, contestLabel, dodgeLabel, escapeRoll, fight, handOnHimThrowaway, hit7, look, mustActPick, pick, S7, sidestep, step6TreeOf, step7TreeOf, threat7, tl } from "./s7Fixtures.js";

const J0 = step7TreeOf("J0");
/** J2: the alarm alone, registration FIRST_LOOK. */
const J2 = step7TreeOf("J2");
const J6 = step7TreeOf("J6");
/** J10: J0's parts with ONE_ROLL. */
const J10 = step7TreeOf("J10");
const H0 = step6TreeOf("H0");

/** One constructed step-7 play read with `tunables`. */
function s7Of(spec: PlaySpec, tunables: Tunables = J0): S7Play {
  const p = readS7Play(onePlay({ rules: S7, ...spec }), tunables);
  if (p === undefined) throw new Error("not a step-7 play");
  return p;
}

/** A game of constructed plays whose card is `rush` (the fixtures' card unless given). */
function gameWithRush(specs: readonly PlaySpec[], rush?: readonly Readonly<Record<string, unknown>>[]): MatchEventEnvelope[] {
  const events = constructedGame("g", specs);
  if (rush === undefined) return events;
  return events.map((e) => {
    if (e.event.type !== "PLAY_START") return e;
    const p = e.event.payload as unknown as Readonly<Record<string, unknown>>;
    return { ...e, event: { ...e.event, payload: { ...p, defense: { ...(p["defense"] as object), rush } } } } as MatchEventEnvelope;
  });
}

/** The clean pick on tick `t` (`movement/t<tick>:clean`). */
const cleanPick = (t: number): Body => check("pocket_movement", `g:play:1/movement/${tl(t)}:clean`, { band: "SOUND" });

/** M6's step-7 fold over one game's plays under `tunables`. */
function m6Of(specs: readonly PlaySpec[], tunables: Tunables = J0, thirds: Parameters<typeof foldM6Step7Game>[3] = {}): M6Step7Fold {
  const fold = emptyM6Step7Fold();
  foldM6Step7Game(fold, constructedGame("g", specs.map((s) => ({ rules: S7, ...s }))), tunables, thirds);
  return fold;
}

// --- M6 ---------------------------------------------------------------------------------------------------

/** Two men arrive on one tick (de1 first in the grid's order, dt1 last ARRIVED): de1 fights first. */
function twoMen(deSacks: boolean): PlaySpec {
  return {
    rules: S7,
    yards: -7,
    body: [
      threat7("de1", "TRAVELLING", 2),
      threat7("dt1", "TRAVELLING", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
      look("de1", 0, "EARLY"),
      look("dt1", 0, "EARLY"),
      tick(0.5),
      status("CLEAN"),
      tick(2),
      threat7("de1", "ARRIVED", 2),
      threat7("dt1", "ARRIVED", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
      status("IMMEDIATE"),
      ...fight("de1", 2, deSacks),
      ...(deSacks ? [] : fight("dt1", 2, true, { second: true, approach: "THROUGH", from: "FRONT" })),
    ],
  };
}

describe("M6 on step-7 streams (FOR CAL-2 (1)): the contact choice, man by man", () => {
  it("(1)(a) a tick with two men arrived: each contact goes to the man its own records name, not the last ARRIVED", () => {
    const shed = s7ContactsOf(s7Of(twoMen(false)));
    expect(shed.problems).toEqual([]);
    expect(shed.contacts.map((c) => [c.rusher, c.branch, c.band, c.sacked, c.lastArrived])).toEqual([
      ["de1", "FIGHT", "QB_SHEDS", false, "dt1"],
      ["dt1", "FIGHT", "RUSHER_SACKS", true, "dt1"],
    ]);
    const fold = m6Of([twoMen(false)]);
    expect({ contacts: fold.contacts, creditNotLastArrived: fold.creditNotLastArrived, sacks: fold.sacks, byBranch: fold.byBranch }).toEqual({ contacts: 2, creditNotLastArrived: 1, sacks: 1, byBranch: { FIGHT: 2 } });
  });

  it("(1)(a) where the first man sacks him, the step-7 fold credits him and step 4's contactOf (last ARRIVED, kept for the rules before pocket-1.s7) names the other", () => {
    const spec = twoMen(true);
    const [only] = s7ContactsOf(s7Of(spec)).contacts;
    expect(only).toMatchObject({ rusher: "de1", branch: "FIGHT", sacked: true, lastArrived: "dt1" });
    const d = dropbacksOf(constructedGame("g", [spec]))[0]!;
    expect(contactOf(d, J0)?.rusher).toBe("dt1");
    expect(m6Of([spec]).creditNotLastArrived).toBe(1);
  });

  it("(1)(a) records of one contact that name different men are a fault", () => {
    const bad: PlaySpec = {
      body: [
        threat7("de1", "TRAVELLING", 2),
        look("de1", 0, "EARLY"),
        tick(2),
        threat7("de1", "ARRIVED", 2),
        pick("contact", "de1", 2),
        decision("HOLD"),
        ev("CHECK", { checkKind: "arrival_contest", actors: ["dt1", "qb"], roll: roll(contestLabel("de1", 2), 55), tier: "TIE", band: "RUSHER_SACKS", margin: 5, testsAttrs: [] }),
        hit7("dt1", 2, "SACK", { rollRef: contestLabel("de1", 2) }),
      ],
    };
    const r = s7ContactsOf(s7Of(bad));
    expect(r.problems.join(" | ")).toContain("the contest's first actor names dt1, the contact's own record names de1");
  });

  /** A lost dodge after `pickBody` on tick `t`, the man sacking him: the alarm's, must act's or the contact's. */
  const lostDodge = (site: "ALARM" | "MUST_ACT" | "CONTACT", t: number): PlaySpec => ({
    yards: -6,
    body: [
      threat7("de1", "TRAVELLING", t + 1),
      look("de1", 0, "EARLY"),
      tick(0.5),
      status("CLEAN"),
      ...(t > 0.5 ? [tick(t), status("PRESSURE")] : []),
      ...(site === "CONTACT" ? [threat7("de1", "ARRIVED", t)] : []),
      ...sidestep("de1", t, false, {
        pickBody: site === "ALARM" ? pick("alarm", "de1", t) : site === "MUST_ACT" ? mustActPick(t) : pick("contact", "de1", t),
        sacks: true,
        arrived: site === "CONTACT",
      }),
    ],
  });

  it("(1)(b) a lost dodge is SIDESTEP's lost branch at the alarm, at must act and at the contact, never FIGHT", () => {
    for (const [site, t] of [["ALARM", 0.5], ["MUST_ACT", 1.5], ["CONTACT", 2]] as const) {
      const r = s7ContactsOf(s7Of(lostDodge(site, t)));
      expect(r.problems, site).toEqual([]);
      expect(r.contacts.map((c) => [c.rusher, c.branch, c.site, c.band, c.sacked]), site).toEqual([["de1", "SIDESTEP_LOST", site, "RUSHER_SACKS", true]]);
      expect(r.dodgesOffContact, site).toEqual(site === "CONTACT" ? { won: 0, lost: 0 } : { won: 0, lost: 1 });
    }
    const fold = m6Of([lostDodge("ALARM", 0.5), lostDodge("MUST_ACT", 1.5), lostDodge("CONTACT", 2)]);
    expect(fold.byBranch).toEqual({ SIDESTEP_LOST: 3 });
    expect(fold.bySiteBranch).toEqual({ "ALARM/SIDESTEP_LOST": 1, "MUST_ACT/SIDESTEP_LOST": 1, "CONTACT/SIDESTEP_LOST": 1 });
    expect({ sacks: fold.sacks, sacksByBranch: fold.sacksByBranch, contactPickChoices: fold.contactPickChoices, dodgesOffContact: fold.dodgesOffContact }).toEqual({
      sacks: 3,
      sacksByBranch: { SIDESTEP_LOST: 3 },
      contactPickChoices: { SIDESTEP: 1 },
      dodgesOffContact: { won: 0, lost: 2 },
    });
  });

  it("sight-4: a lost dodge whose contest and its QB_HIT name another man is a fault, at the contact pick and off it (both of SIDESTEP_LOST's paths)", () => {
    for (const [site, t] of [["ALARM", 0.5], ["MUST_ACT", 1.5], ["CONTACT", 2]] as const) {
      const spec = lostDodge(site, t);
      const label = contestLabel("de1", t);
      // The same play with the contest's first actor and its QB_HIT naming dt1, its label still de1's.
      const body = spec.body.map((b): Body => {
        const p = b.payload as Readonly<Record<string, unknown>>;
        if (b.type === "CHECK" && p["checkKind"] === "arrival_contest" && (p["roll"] as { readonly rngLabel: string }).rngLabel === label) return ev("CHECK", { ...p, actors: ["dt1", "qb"] });
        if (b.type === "QB_HIT" && p["rollRef"] === label) return ev("QB_HIT", { ...p, rusher: "dt1" });
        return b;
      });
      const r = s7ContactsOf(s7Of({ ...spec, body }));
      expect(r.contacts.map((c) => [c.rusher, c.branch, c.site]), site).toEqual([["de1", "SIDESTEP_LOST", site]]);
      const text = r.problems.join(" | ");
      expect(text, site).toContain("the contest's first actor names dt1, the contact's own record names de1");
      expect(text, site).toContain("the contest's QB_HIT names dt1, the contact's own record names de1");
    }
  });

  it("a won dodge at the contact is a contact (SIDESTEP_WON); a won dodge at an alarm is none, counted apart", () => {
    const atContact: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(2), threat7("de1", "ARRIVED", 2), ...sidestep("de1", 2, true, { pickBody: pick("contact", "de1", 2), delayedEta: 3 })] };
    const atAlarm: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(0.5), ...sidestep("de1", 0.5, true, { pickBody: pick("alarm", "de1", 0.5), delayedEta: 3 })] };
    expect(s7ContactsOf(s7Of(atContact)).contacts.map((c) => [c.branch, c.site, c.sacked])).toEqual([["SIDESTEP_WON", "CONTACT", false]]);
    const off = s7ContactsOf(s7Of(atAlarm));
    expect(off.contacts).toEqual([]);
    expect(off.dodgesOffContact).toEqual({ won: 1, lost: 0 });
  });

  it("(1)(c) a throwaway with a hand on him is its own branch; an in-pocket throwaway with no man on him is never a contact", () => {
    const hand: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(2), threat7("de1", "ARRIVED", 2), status("IMMEDIATE"), ...handOnHimThrowaway("de1", 2)] };
    const noHand: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2.5), look("de1", 0, "EARLY"), tick(1.5), status("COLLAPSING"), mustActPick(1.5), decision("THROWAWAY"), throwaway("POCKET_DURESS", { rollRef: `g:play:1/movement/${tl(1.5)}:movement`, outsideTackleBox: false })] };
    const clock: PlaySpec = { body: [tick(6), decision("THROWAWAY"), throwaway("CLOCK_EXPIRED", { outsideTackleBox: false })] };
    const h = s7ContactsOf(s7Of(hand));
    expect(h.problems).toEqual([]);
    expect(h.contacts.map((c) => [c.rusher, c.branch, c.site, c.band, c.pickBand])).toEqual([["de1", "THROWAWAY_HAND_ON_HIM", "CONTACT", undefined, "SOUND"]]);
    expect(h.throwawaysNoHand).toBe(0);
    for (const spec of [noHand, clock]) {
      const r = s7ContactsOf(s7Of(spec));
      expect(r.contacts).toEqual([]);
      expect(r.throwawaysNoHand).toBe(1);
    }
    const fold = m6Of([hand, noHand, clock]);
    expect({ contacts: fold.contacts, byBranch: fold.byBranch, throwawaysNoHand: fold.throwawaysNoHand, contactPickChoices: fold.contactPickChoices }).toEqual({
      contacts: 1,
      byBranch: { THROWAWAY_HAND_ON_HIM: 1 },
      throwawaysNoHand: 2,
      contactPickChoices: { THROWAWAY: 1 },
    });
    expect(m6Step7Summary(fold)).toMatchObject({ throwawayPctOfContactPicks: 100, fightPctOfContactPicks: 0 });
  });

  it("(1)(c) a throwaway at the contact pick with no POCKET_DURESS naming the pick is a fault", () => {
    const bad: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(2), threat7("de1", "ARRIVED", 2), pick("contact", "de1", 2), decision("THROWAWAY"), hit7("de1", 2, "ARRIVAL"), throwaway("POCKET_DURESS", { rollRef: "g:play:1/movement/t2.0", outsideTackleBox: false })] };
    expect(s7ContactsOf(s7Of(bad)).problems.join(" | ")).toContain("no POCKET_DURESS throwaway naming the pick");
  });

  it("a contest by a man he had not registered is NEVER (no choice); with no contact choice a registered man's contest is CONTEST_ONLY; a caught escape apart", () => {
    const never: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "MISSED"), tick(2), threat7("de1", "ARRIVED", 2), contest("de1", 2, true), hit7("de1", 2, "SACK", { rollRef: contestLabel("de1", 2), seen: false })] };
    expect(s7ContactsOf(s7Of(never)).contacts.map((c) => c.branch)).toEqual(["NEVER"]);
    // J6: the contact choice alone, no registration, so every man counts registered.
    const noChoice: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), tick(2), threat7("de1", "ARRIVED", 2), contest("de1", 2, false), hit7("de1", 2, "SHED", { rollRef: contestLabel("de1", 2) })] };
    expect(s7ContactsOf(s7Of(noChoice, J6)).contacts.map((c) => c.branch)).toEqual(["CONTEST_ONLY"]);
    // A caught escape (step 6, 2.8) in the engine's shape: must act's pick, the escape roll banded a
    // catch, the live catcher ARRIVED, then his contest on his own :contest fork and its QB_HIT. de1 is
    // unregistered, so the same contest with no catch before it would be NEVER.
    const caught: PlaySpec = {
      body: [
        threat7("de1", "TRAVELLING", 2),
        look("de1", 0, "MISSED"),
        tick(1.5),
        mustActPick(1.5),
        escapeRoll(1.5, "CAUGHT_FROM_BEHIND"),
        threat7("de1", "ARRIVED", 1.5),
        contest("de1", 1.5, true),
        hit7("de1", 1.5, "SACK", { rollRef: contestLabel("de1", 1.5) }),
      ],
    };
    const c = s7Of(caught);
    expect(c.escapes).toEqual([{ index: expect.any(Number), tick: 1.5, rngLabel: "g:play:1/movement/t1.5:scramble", band: "CAUGHT_FROM_BEHIND", caught: true }]);
    expect(c.contests.map((x) => x.caughtEscape)).toEqual([true]);
    expect(s7ContactsOf(c).contacts.map((x) => [x.branch, x.site, x.rusher, x.sacked])).toEqual([["CAUGHT_ESCAPE", "ESCAPE", "de1", true]]);
    // A contact earlier on the tick (dt1's FIGHT, shed), then the escape caught by de1 on :contest2:
    // only the contest after the roll is the catch's.
    const contactThenCatch: PlaySpec = {
      body: [
        threat7("dt1", "TRAVELLING", 1.5, { alignment: "INTERIOR" }),
        look("dt1", 0, "EARLY"),
        threat7("de1", "TRAVELLING", 2.5),
        look("de1", 0, "EARLY"),
        tick(1.5),
        threat7("dt1", "ARRIVED", 1.5, { alignment: "INTERIOR" }),
        ...fight("dt1", 1.5, false),
        mustActPick(1.5),
        escapeRoll(1.5, "CAUGHT_FROM_BEHIND"),
        threat7("de1", "ARRIVED", 1.5),
        contest("de1", 1.5, true, true),
        hit7("de1", 1.5, "SACK", { rollRef: contestLabel("de1", 1.5, true) }),
      ],
    };
    expect(s7Of(contactThenCatch).contests.map((x) => [x.rusher, x.caughtEscape])).toEqual([["dt1", false], ["de1", true]]);
    expect(s7ContactsOf(s7Of(contactThenCatch)).contacts.map((x) => [x.branch, x.site, x.rusher])).toEqual([["FIGHT", "CONTACT", "dt1"], ["CAUGHT_ESCAPE", "ESCAPE", "de1"]]);
    // A roll that kept him in the pocket marks nothing, on its tick or after.
    const containedThenContact: PlaySpec = {
      body: [
        threat7("de1", "TRAVELLING", 2),
        look("de1", 0, "MISSED"),
        tick(1.5),
        mustActPick(1.5),
        escapeRoll(1.5, "CONTAINED"),
        decision("HOLD"),
        tick(2),
        threat7("de1", "ARRIVED", 2),
        contest("de1", 2, true),
        hit7("de1", 2, "SACK", { rollRef: contestLabel("de1", 2), seen: false }),
      ],
    };
    expect(s7Of(containedThenContact).escapes.map((x) => x.caught)).toEqual([false]);
    expect(s7ContactsOf(s7Of(containedThenContact)).contacts.map((x) => x.branch)).toEqual(["NEVER"]);
    const fold = m6Of([never, caught]);
    expect(m6Step7Summary(fold)).toMatchObject({ neverContactsApart: 1, byBranch: { NEVER: 1, CAUGHT_ESCAPE: 1 } });
  });

  it("the FIGHT share of :contact picks by the passer's strength third and agility third, a passer in no third apart", () => {
    const fightPlay: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(2), threat7("de1", "ARRIVED", 2), ...fight("de1", 2, false)] };
    const throwPlay: PlaySpec = { body: [threat7("de1", "TRAVELLING", 2), look("de1", 0, "EARLY"), tick(2), threat7("de1", "ARRIVED", 2), ...handOnHimThrowaway("de1", 2)] };
    const fold = m6Of([fightPlay, throwPlay, fightPlay], J0, { strength: () => "TOP", agility: () => "BOTTOM" });
    expect(fold.fightByStrengthThird).toEqual({ TOP: { picks: 3, fight: 2 } });
    expect(fold.fightByAgilityThird).toEqual({ BOTTOM: { picks: 3, fight: 2 } });
    expect(m6Step7Summary(fold)).toMatchObject({ fightByStrengthThird: { TOP: { picks: 3, fightPct: 66.67 } }, fightPctOfContactPicks: 66.67 });
    const none = m6Of([fightPlay], J0, { strength: () => undefined });
    expect({ other: none.otherPasserPicks, thirds: none.fightByStrengthThird }).toEqual({ other: 1, thirds: {} });
    expect(m6Of([fightPlay]).fightByStrengthThird).toEqual({ ALL: { picks: 1, fight: 1 } });
  });

  it("step 4's every-contact-is-FIGHT fold counts a step-7 play apart and reads it no further; the step-7 fold reads no earlier stamp", () => {
    const specs = [lostDodge("ALARM", 0.5), twoMen(false)].map((s) => ({ rules: S7, ...s }));
    const s4 = emptyM6Step4Fold();
    foldM6Step4Game(s4, constructedGame("g", specs));
    expect({ dropbacks: s4.dropbacks, s7: s4.s7Dropbacks, s4: s4.s4Dropbacks, contacts: s4.contacts, fight: s4.fight }).toEqual({ dropbacks: 2, s7: 2, s4: 0, contacts: 0, fight: 0 });
    const s6Game = constructedGame("g", [{ rules: "pocket-1.s6", body: twoMen(false).body }]);
    const before = emptyM6Step4Fold();
    foldM6Step4Game(before, s6Game);
    expect({ s7: before.s7Dropbacks, contacts: before.contacts, fight: before.fight }).toEqual({ s7: undefined, contacts: 2, fight: 2 });
    const s7Fold = emptyM6Step7Fold();
    foldM6Step7Game(s7Fold, s6Game, H0);
    expect(s7Fold.dropbacks).toBe(0);
  });

  it("foldM6Step7Play reads one play as the game fold does", () => {
    const a = emptyM6Step7Fold();
    foldM6Step7Play(a, s7Of(twoMen(false)));
    expect(a).toEqual(m6Of([twoMen(false)]));
  });
});

// --- M4 ---------------------------------------------------------------------------------------------------

describe("M4 on step-7 streams: the alarms man by man (plan §3.2 K2 M4)", () => {
  // de1 seen EARLY at the snap, his alarm sounded on its moment, the first tick; de2, a free runner,
  // missed at the snap and at the top of 0.5 and 1.0, then seen EARLY at the top of 1.5 (the TICK seam,
  // whose moment is its own tick), where de1 within C forces must act and his alarm folds into it.
  const fired: PlaySpec = {
    body: [
      threat7("de1", "TRAVELLING", 2),
      threat7("de2", "TRAVELLING", 3, { origin: "UNBLOCKED", approach: "FREE" }),
      look("de1", 0, "EARLY"),
      look("de2", 0, "MISSED"),
      tick(0.5),
      look("de2", 0.5, "MISSED"),
      status("CLEAN"),
      pick("alarm", "de1", 0.5),
      decision("HOLD"),
      tick(1),
      look("de2", 1, "MISSED"),
      status("PRESSURE"),
      tick(1.5),
      look("de2", 1.5, "EARLY"),
      status("COLLAPSING"),
      mustActPick(1.5),
      decision("HOLD"),
      tick(2),
      threat7("de1", "ARRIVED", 2),
      status("IMMEDIATE"),
      thrown("wr1"),
    ],
  };
  const escaped: PlaySpec = {
    yards: 4,
    body: [
      threat7("de1", "TRAVELLING", 3),
      look("de1", 0, "EARLY"),
      threat7("de2", "TRAVELLING", 3),
      look("de2", 0, "EARLY"),
      tick(0.5),
      status("PRESSURE"),
      pick("alarm", "de1", 0.5),
      check("scramble", "g:play:1/movement/t0.5:scramble", { band: "ESCAPED", margin: 4 }),
      pursuit(0.5, 5, "g:play:1/movement/t0.5:scramble"),
      decision("SCRAMBLE", { direction: "LEFT" }),
      scrambleRun(4),
    ],
  };
  // de1 and de2 created on 0.5 and seen EARLY there (the line battle's seam, due 1.0); on 1.0 dt1, a
  // THROUGH man, is created and seen EARLY (due 1.5), then de1's alarm (the sooner etaTick, D36) picks
  // STEP_UP: the walk puts both ARC men behind him, DELAYED, each with his `:return` look, and de2's
  // pending alarm drops there; the throw on 1.5 comes before dt1's alarm.
  const behind: PlaySpec = {
    body: [
      tick(0.5),
      status("CLEAN"),
      threat7("de1", "TRAVELLING", 3),
      threat7("de2", "TRAVELLING", 3.5),
      look("de1", 0.5, "EARLY"),
      look("de2", 0.5, "EARLY"),
      tick(1),
      status("CLEAN"),
      threat7("dt1", "TRAVELLING", 4, { alignment: "INTERIOR", approach: "THROUGH" }),
      look("dt1", 1, "EARLY"),
      pick("alarm", "de1", 1),
      decision("STEP_UP"),
      threat7("de1", "DELAYED", 3.5),
      threat7("de2", "DELAYED", 4),
      look("de1", 1, "EARLY", { label: "return" }),
      look("de2", 1, "MISSED", { label: "return" }),
      tick(1.5),
      look("de2", 1.5, "MISSED"),
      status("CLEAN"),
      thrown("wr1"),
    ],
  };

  it("FIRED by its :alarm CHECK, FOLDED into must act's pick on its moment, by the seam that registered him (a top-of-tick look's moment is its own tick, stream-6)", () => {
    const play = s7Of(fired);
    const r = s7AlarmsOf(onePlay({ rules: S7, ...fired }), play, J0);
    expect(r.problems).toEqual([]);
    expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.band, a.choice])).toEqual([
      ["de1", "SNAP", 0.5, "FIRED", 0.5, "ARC", "SOUND", "HOLD"],
      ["de2", "TICK", 1.5, "FOLDED", 1.5, "FREE", undefined, undefined],
    ]);
  });

  it("dropped after a pick that left the pocket, dropped when he came round behind, and not reached, counted apart", () => {
    const e = s7AlarmsOf(onePlay({ rules: S7, ...escaped }), s7Of(escaped), J0);
    expect(e.alarms.map((a) => [a.rusher, a.fate, a.tick])).toEqual([
      ["de1", "FIRED", 0.5],
      ["de2", "DROPPED_PICK", 0.5],
    ]);
    // The alarm's response is ESCAPE, read from its escape roll, never the SCRAMBLE (or a contained escape's HOLD) after it.
    expect(e.alarms[0]!.choice).toBe("ESCAPE");
    const b = s7AlarmsOf(onePlay({ rules: S7, ...behind }), s7Of(behind), J0);
    expect(b.problems).toEqual([]);
    expect(b.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.choice])).toEqual([
      ["de1", "BEAT", 1, "FIRED", 1, "ARC", "STEP_UP"],
      ["de2", "BEAT", 1, "DROPPED_BEHIND", 1, "ARC", undefined],
      ["dt1", "BEAT", 1.5, "NOT_REACHED", undefined, "THROUGH", undefined],
    ]);
  });

  it("the fold: fired by approach and band, folded by approach, the share on must act's tick, the dropped ones apart", () => {
    const fold = emptyM4Step7Fold();
    foldM4Step7Game(fold, constructedGame("g", [fired, escaped, behind].map((s) => ({ rules: S7, ...s }))), J0);
    expect(m4Step7Summary(fold)).toMatchObject({
      s7Dropbacks: 3,
      alarms: 7,
      fired: 3,
      folded: 1,
      onMustActTickPct: 25,
      droppedAfterAPickThatLeftThePocket: 1,
      droppedCameRoundBehind: 1,
      notReached: 1,
      firedByApproachBand: { "ARC/SOUND": 3 },
      firedByChoice: { HOLD: 1, ESCAPE: 1, STEP_UP: 1 },
      foldedByApproach: { FREE: 1 },
      registeredBy: { SNAP: 2, TICK: 1, BEAT: 1 },
      pushByRep: 0,
      problemCount: 0,
    });
  });

  /** The card of a play with a bull rusher: de1 on the left edge, dt1 a POWER rusher at the left B gap. */
  const PUSH_RUSH = [
    { rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
    { rusher: "dt1", move: "POWER", alignment: "INTERIOR", side: "LEFT", gap: "B" },
  ];
  /** dt1's rep, won inside J0's push band: his threat, when published, is PUSH. */
  const pushRep = (): Body => ev("CHECK", { checkKind: "pass_rush_rep", actors: ["dt1", "lg"], roll: roll("g:play:1/rush/dt1:rep"), tier: "TIE", margin: pushMarginOf(J0).min, testsAttrs: [] });
  /** M4's alarms on the one play of `spec`, read with `tunables` on `rush` (the fixtures' card unless given). */
  const alarmsOn = (spec: PlaySpec, tunables: Tunables, rush?: readonly Readonly<Record<string, unknown>>[]) => {
    const [slice] = playsOf(gameWithRush([{ rules: S7, ...spec }], rush));
    return s7AlarmsOf(slice!.events, readS7Play(slice!.events, tunables)!, tunables);
  };

  it("stream-2: a bull rusher's alarm falls one tick step after his push window's first report, before his PUSH threat is published (2.0); folded into must act there, or fired and classed by that later threat", () => {
    // The window's ticks for a threat created on 2.0 are 1.0 and 1.5: he is registered on 1.0, his alarm due on 1.5.
    const folded: PlaySpec = {
      yards: -7,
      body: [
        pushRep(),
        threat7("de1", "TRAVELLING", 2),
        look("de1", 0, "MISSED"),
        tick(0.5),
        look("de1", 0.5, "MISSED"),
        status("CLEAN"),
        tick(1),
        look("de1", 1, "MISSED"),
        status("PRESSURE"),
        tick(1.5),
        look("de1", 1.5, "LATE"),
        status("COLLAPSING"),
        mustActPick(1.5),
        decision("HOLD"),
        tick(2),
        threat7("de1", "ARRIVED", 2),
        status("IMMEDIATE"),
        threat7("dt1", "TRAVELLING", 3, { alignment: "INTERIOR", approach: "PUSH" }),
        ...fight("de1", 2, true),
      ],
    };
    const f = alarmsOn(folded, J0, PUSH_RUSH);
    expect(f.problems).toEqual([]);
    expect(f.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.band, a.choice, a.pushByRep])).toEqual([["dt1", "PUSH", 1.5, "FOLDED", 1.5, "PUSH", undefined, undefined, false]]);
    const fired: PlaySpec = {
      body: [
        pushRep(),
        tick(0.5),
        status("CLEAN"),
        tick(1),
        status("CLEAN"),
        tick(1.5),
        status("CLEAN"),
        pick("alarm", "dt1", 1.5),
        decision("HOLD"),
        tick(2),
        status("CLEAN"),
        threat7("dt1", "TRAVELLING", 3, { alignment: "INTERIOR", approach: "PUSH" }),
        thrown("wr1"),
      ],
    };
    const r = alarmsOn(fired, J0, PUSH_RUSH);
    expect(r.problems).toEqual([]);
    expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.band, a.choice, a.pushByRep])).toEqual([["dt1", "PUSH", 1.5, "FIRED", 1.5, "PUSH", "SOUND", "HOLD", false]]);
  });

  it("stream-3: a PUSH threat published on 0.5 has no push window in the play: under LOOKS a LATE beat look registers him LATE and sets no alarm; under the one roll and under FIRST_LOOK his creation sets it, due on 1.0", () => {
    const late: PlaySpec = { body: [tick(0.5), status("CLEAN"), threat7("dt1", "TRAVELLING", 1, { alignment: "INTERIOR", approach: "PUSH" }), look("dt1", 0.5, "LATE"), thrown("wr1")] };
    expect(registrationOf(s7Of(late), "dt1").map((s) => [s.registered, s.grade, s.cause])).toEqual([[true, "LATE", "LOOK"]]);
    expect(alarmsOn(late, J0)).toEqual({ alarms: [], problems: [] });
    const created: PlaySpec = {
      body: [
        tick(0.5),
        status("CLEAN"),
        threat7("dt1", "TRAVELLING", 2, { alignment: "INTERIOR", approach: "PUSH" }),
        tick(1),
        status("PRESSURE"),
        pick("alarm", "dt1", 1),
        decision("HOLD"),
        tick(1.5),
        thrown("wr1"),
      ],
    };
    // Under ONE_ROLL his `:sense` on a PUSH threat draws no CHECK and registers him EARLY at his creation.
    expect(registrationOf(s7Of(created, J10), "dt1").map((s) => [s.tick, s.grade, s.cause])).toEqual([[0.5, "EARLY", "PUSH_SENSE"]]);
    for (const [name, tree] of [["J10", J10], ["J2", J2]] as const) {
      const r = alarmsOn(created, tree);
      expect(r.problems, name).toEqual([]);
      expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.band, a.choice]), name).toEqual([["dt1", "BEAT", 1, "FIRED", 1, "PUSH", "SOUND", "HOLD"]]);
    }
  });

  it("stream-5: under FIRST_LOOK a creation the clock retires at once (TRAVELLING, then RESET) stood on no list and sets no alarm", () => {
    const spec: PlaySpec = {
      body: [tick(0.5), status("CLEAN"), tick(1), status("CLEAN"), threat7("de1", "TRAVELLING", 7), threat7("de1", "RESET", 7), tick(1.5), thrown("wr1")],
    };
    const play = s7Of(spec, J2);
    expect(retiredAtCreation(play, play.threats[0]!.index)).toBe(true);
    expect(alarmsOn(spec, J2)).toEqual({ alarms: [], problems: [] });
  });

  describe("stream-6: the cases each seam and drop meets", () => {
    it("D20: under the one roll a free runner seen EARLY at the snap is due on the first tick his remaining time is within 1.0 s, and folds there", () => {
      const spec: PlaySpec = {
        body: [
          threat7("de1", "TRAVELLING", 2, { origin: "UNBLOCKED", approach: "FREE" }),
          threat7("de2", "TRAVELLING", 1, { origin: "UNBLOCKED", approach: "FREE" }),
          look("de1", 0, "EARLY"),
          look("de2", 0, "EARLY"),
          tick(0.5),
          status("COLLAPSING"),
          mustActPick(0.5),
          decision("HOLD"),
          tick(1),
          threat7("de2", "ARRIVED", 1, { origin: "UNBLOCKED", approach: "FREE" }),
          status("IMMEDIATE"),
          ...fight("de2", 1, false, { approach: "FREE" }),
          threat7("de2", "DELAYED", 2, { origin: "UNBLOCKED", approach: "FREE" }),
          mustActPick(1),
          decision("HOLD"),
          tick(1.5),
          status("COLLAPSING"),
          thrown("wr1"),
        ],
      };
      const r = alarmsOn(spec, J10);
      expect(r.problems).toEqual([]);
      expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach])).toEqual([
        ["de1", "D20", undefined, "FOLDED", 1, "FREE"],
        ["de2", "D20", undefined, "FOLDED", 0.5, "FREE"],
      ]);
    });

    it("FIRST_LOOK: his first threat at the snap is due on the first tick and at a creation one tick step on; a creation with half a second left (LATE) sets none", () => {
      const spec: PlaySpec = {
        body: [
          threat7("de1", "TRAVELLING", 3, { origin: "UNBLOCKED", approach: "FREE" }),
          tick(0.5),
          status("CLEAN"),
          threat7("dt1", "TRAVELLING", 3, { alignment: "INTERIOR", approach: "THROUGH" }),
          pick("alarm", "de1", 0.5),
          decision("HOLD"),
          tick(1),
          status("CLEAN"),
          threat7("de2", "TRAVELLING", 1.5),
          pick("alarm", "dt1", 1),
          decision("HOLD"),
          tick(1.5),
          threat7("de2", "ARRIVED", 1.5),
          status("IMMEDIATE"),
          thrown("wr1"),
        ],
      };
      const r = alarmsOn(spec, J2);
      expect(r.problems).toEqual([]);
      expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick, a.approach, a.choice])).toEqual([
        ["de1", "SNAP", 0.5, "FIRED", 0.5, "FREE", "HOLD"],
        ["dt1", "BEAT", 1, "FIRED", 1, "THROUGH", "HOLD"],
      ]);
    });

    it("DROPPED_PICK: a throwaway at the contact pick, and a contest that ends the play after the contact pick, drop an alarm due on that tick", () => {
      const throwaway: PlaySpec = {
        body: [
          tick(0.5),
          status("CLEAN"),
          threat7("de1", "TRAVELLING", 3),
          threat7("de2", "TRAVELLING", 1, { approach: "THROUGH" }),
          look("de1", 0.5, "EARLY"),
          look("de2", 0.5, "LATE"),
          tick(1),
          threat7("de2", "ARRIVED", 1, { approach: "THROUGH" }),
          status("IMMEDIATE"),
          ...handOnHimThrowaway("de2", 1),
        ],
      };
      const t = alarmsOn(throwaway, J0);
      expect(t.problems).toEqual([]);
      expect(t.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick])).toEqual([["de1", "BEAT", 1, "DROPPED_PICK", 1]]);
      const sacked: PlaySpec = {
        yards: -7,
        body: [
          tick(0.5),
          status("CLEAN"),
          tick(1),
          status("CLEAN"),
          threat7("de2", "TRAVELLING", 3, { approach: "THROUGH" }),
          threat7("de1", "TRAVELLING", 1.5),
          look("de2", 1, "EARLY"),
          look("de1", 1, "LATE"),
          tick(1.5),
          threat7("de1", "ARRIVED", 1.5),
          status("IMMEDIATE"),
          ...fight("de1", 1.5, true),
        ],
      };
      const s = alarmsOn(sacked, J0);
      expect(s.problems).toEqual([]);
      expect(s.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick])).toEqual([["de2", "BEAT", 1.5, "DROPPED_PICK", 1.5]]);
    });

    it("DROPPED_BEHIND: a won dodge before must act's pick drops his due alarm (a record order the engine does not write on these trees: C is one tick step, so must act is forced, and folds it, the tick before he arrives)", () => {
      const spec: PlaySpec = {
        body: [
          threat7("de1", "TRAVELLING", 1),
          look("de1", 0, "EARLY"),
          tick(0.5),
          status("COLLAPSING"),
          tick(1),
          threat7("de1", "ARRIVED", 1),
          status("IMMEDIATE"),
          ...sidestep("de1", 1, true, { pickBody: pick("contact", "de1", 1), delayedEta: 2, returnBand: "LATE" }),
          mustActPick(1),
          decision("HOLD"),
          tick(1.5),
          status("COLLAPSING"),
          thrown("wr1"),
        ],
      };
      const r = alarmsOn(spec, J0);
      expect(r.problems).toEqual([]);
      expect(r.alarms.map((a) => [a.rusher, a.seam, a.moment, a.fate, a.tick])).toEqual([["de1", "SNAP", 0.5, "DROPPED_BEHIND", 1]]);
    });
  });

  it("a bull rusher whose threat is never created is classed PUSH by his rep CHECK; a man with no threat and no PUSH rep is a fault", () => {
    const push = pushMarginOf(J0);
    const rush = [
      { rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
      { rusher: "dt1", move: "POWER", alignment: "INTERIOR", side: "LEFT", gap: "B" },
    ];
    const spec = (margin: number): PlaySpec => ({
      rules: S7,
      body: [
        ev("CHECK", { checkKind: "pass_rush_rep", actors: ["dt1", "lg"], roll: roll("g:play:1/rush/dt1:rep"), tier: "TIE", margin, testsAttrs: [] }),
        tick(0.5),
        status("PRESSURE"),
        pick("alarm", "dt1", 0.5),
        decision("HOLD"),
        thrown("wr1"),
      ],
    });
    const events = gameWithRush([spec(push.min)], rush);
    const [slice] = playsOf(events);
    const play = readS7Play(slice!.events, J0)!;
    const r = s7AlarmsOf(slice!.events, play, J0);
    expect(r.problems).toEqual([]);
    expect(r.alarms.map((a) => [a.rusher, a.seam, a.fate, a.approach, a.pushByRep])).toEqual([["dt1", "PUSH", "FIRED", "PUSH", true]]);
    const outside = gameWithRush([spec(push.max + 1)], rush);
    const [s2] = playsOf(outside);
    const r2 = s7AlarmsOf(s2!.events, readS7Play(s2!.events, J0)!, J0);
    expect(r2.alarms.map((a) => a.approach)).toEqual(["UNCLASSED"]);
    expect(r2.problems.join(" | ")).toContain("who has no threat and whose rep is not PUSH");
  });

  it("must act's own pick is the engine's forced label, movement/t<tick>:movement: never an alarm's, a contact's, the clean pick or the deadline pick", () => {
    expect(isMustActPickLabel("g:play:1/movement/t1.5:movement")).toBe(true);
    expect(isMustActPickLabel("game:g:2027:w2:T32@T30:r0/play:66/movement/t2.0:movement")).toBe(true);
    // No forced pick is written with a bare tick.
    expect(isMustActPickLabel("g:play:1/movement/t1.5")).toBe(false);
    expect(isMustActPickLabel("g:play:1/movement/t1.5/de1:alarm")).toBe(false);
    expect(isMustActPickLabel("g:play:1/movement/t1.5/de1:contact")).toBe(false);
    expect(isMustActPickLabel("g:play:1/movement/t1.5:clean")).toBe(false);
    expect(isMustActPickLabel("g:play:1/movement/t1.5:deadline")).toBe(false);
  });

  it("reads no play under an earlier stamp", () => {
    const fold = emptyM4Step7Fold();
    foldM4Step7Game(fold, constructedGame("g", [{ rules: "pocket-1.s6", body: fired.body }]), H0);
    expect(fold.dropbacks).toBe(0);
  });
});

// --- M5 ---------------------------------------------------------------------------------------------------

describe("M5 on step-7 streams: the slide's rows under AM-17 (M5-P, cut 2.491)", () => {
  const BALANCED = [
    { rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
    { rusher: "de2", move: "SPEED", alignment: "EDGE", side: "RIGHT" },
  ];
  /**
   * A slide to `side` on 1.0 off the clean pick (or must act's pick), de1 and de2 unregistered, and,
   * with `sooner`, that man re-published sooner straight after it (slide-sooner, on the slide's side).
   */
  const slide = (side: string, o: { readonly clean?: boolean; readonly sooner?: string; readonly registered?: string } = {}): PlaySpec => ({
    rules: S7,
    body: [
      threat7("de1", "TRAVELLING", 3),
      threat7("de2", "TRAVELLING", 3),
      ...(o.registered === undefined ? [] : [look(o.registered, 0, "EARLY")]),
      tick(0.5),
      status("CLEAN"),
      tick(1),
      status("CLEAN"),
      o.clean === false ? mustActPick(1) : cleanPick(1),
      decision("SLIDE_POCKET", { direction: side }),
      ...(o.sooner === undefined ? [] : [threat7(o.sooner, "TRAVELLING", 2.5)]),
      tick(1.5),
      thrown("wr1"),
    ],
  });
  /** The slides of the one play of `spec` on `rush` (BALANCED unless given). */
  const slidesOf = (spec: PlaySpec, rush: readonly Readonly<Record<string, unknown>>[] = BALANCED) => {
    const [slice] = playsOf(gameWithRush([spec], rush));
    return s7Slides(readS7Play(slice!.events, J0)!, readDropback(slice!)!);
  };

  it("s7Slides: the side it names, the men it brought sooner, clean or not, and a parity tie only on a clean slide on an even card", () => {
    expect(slidesOf(slide("LEFT", { sooner: "de1" })).map((x) => [x.direction, x.clean, x.sooner, x.parityTie])).toEqual([["LEFT", true, ["de1"], true]]);
    // The fixtures' card has two men on the left and one on the right: no tie.
    const [uneven] = playsOf(constructedGame("g", [slide("LEFT")]));
    expect(s7Slides(readS7Play(uneven!.events, J0)!, readDropback(uneven!)!).map((x) => x.parityTie)).toEqual([false]);
    expect(slidesOf(slide("RIGHT", { clean: false, sooner: "de2" })).map((x) => [x.clean, x.sooner, x.parityTie])).toEqual([[false, ["de2"], false]]);
  });

  it("stream-4: a man counts sooner only when his card side is the slide's, he was unregistered at the slide, and his record falls before the tick's next pick or decision", () => {
    // A RIGHT slide that re-publishes a LEFT man sooner (a record the engine does not write: its
    // slide-sooner reads only the men on the slide's side): not counted.
    expect(slidesOf(slide("RIGHT", { sooner: "de1" })).map((x) => x.sooner)).toEqual([[]]);
    // A man he had registered at the slide (seen EARLY at the snap; again a record the engine does not write): not counted.
    expect(slidesOf(slide("LEFT", { clean: false, sooner: "de1", registered: "de1" })).map((x) => x.sooner)).toEqual([[]]);
    // de2's alarm on 1.0 slides LEFT, off him; de1's alarm, re-read on the same tick, picks STEP_UP and
    // its walk brings dt1, an unregistered THROUGH man, to 1.5. dt1's record follows the next pick, so
    // it is the step-up's, not the slide's, with dt1 on the right; and again with dt1 on the left (a
    // record order the engine does not write: its slide would have brought him sooner first).
    for (const dtSide of ["RIGHT", "LEFT"]) {
      const rush = [
        { rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT" },
        { rusher: "de2", move: "SPEED", alignment: "EDGE", side: "RIGHT" },
        { rusher: "dt1", move: "BULL", alignment: "INTERIOR", side: dtSide, gap: "B" },
      ];
      const spec: PlaySpec = {
        rules: S7,
        body: [
          tick(0.5),
          status("CLEAN"),
          threat7("de1", "TRAVELLING", 3),
          threat7("de2", "TRAVELLING", 2.5, { approach: "THROUGH" }),
          threat7("dt1", "TRAVELLING", 3.5, { alignment: "INTERIOR", approach: "THROUGH" }),
          look("de1", 0.5, "EARLY"),
          look("de2", 0.5, "EARLY"),
          look("dt1", 0.5, "MISSED"),
          tick(1),
          look("dt1", 1, "MISSED"),
          status("CLEAN"),
          pick("alarm", "de2", 1),
          decision("SLIDE_POCKET", { direction: "LEFT" }),
          threat7("de2", "DELAYED", 3, { approach: "THROUGH" }),
          pick("alarm", "de1", 1),
          decision("STEP_UP"),
          threat7("de1", "DELAYED", 3.5),
          threat7("dt1", "TRAVELLING", 1.5, { alignment: "INTERIOR", approach: "THROUGH" }),
          look("de1", 1, "EARLY", { label: "return" }),
          tick(1.5),
          threat7("dt1", "ARRIVED", 1.5, { alignment: "INTERIOR", approach: "THROUGH" }),
          status("IMMEDIATE"),
          thrown("wr1"),
        ],
      };
      expect(slidesOf(spec, rush).map((x) => [x.direction, x.sooner]), dtSide).toEqual([["LEFT", []]]);
    }
  });

  it("stream-7: a parity tie reads only the slide's own condition and the card; a man created and registered on the slide's tick, before the pick, is not on the pick's list", () => {
    const spec: PlaySpec = {
      rules: S7,
      body: [
        threat7("de1", "TRAVELLING", 3),
        look("de1", 0, "MISSED"),
        tick(0.5),
        look("de1", 0.5, "MISSED"),
        status("CLEAN"),
        tick(1),
        look("de1", 1, "MISSED"),
        status("CLEAN"),
        threat7("de2", "TRAVELLING", 3),
        look("de2", 1, "EARLY"),
        cleanPick(1),
        decision("SLIDE_POCKET", { direction: "LEFT" }),
        threat7("de1", "TRAVELLING", 2.5),
        tick(1.5),
        thrown("wr1"),
      ],
    };
    expect(slidesOf(spec).map((x) => [x.direction, x.clean, x.sooner, x.parityTie])).toEqual([["LEFT", true, ["de1"], true]]);
  });

  it("m5GameOf writes s7 only on a game with a step-7 play; every earlier game reads as before", () => {
    const g = m5GameOf(gameWithRush([slide("LEFT", { sooner: "de1" }), slide("RIGHT", { clean: false })], BALANCED), J0);
    expect(g.s7).toEqual({ slides: 2, directions: { LEFT: 1, RIGHT: 1 }, sooner: 1, cleanSlides: 1, parityTies: { LEFT: 1 } });
    const s6 = m5GameOf(constructedGame("g", [{ rules: "pocket-1.s6", body: slide("LEFT").body }]), H0);
    expect(s6.s7).toBeUndefined();
  });

  /** A game whose slides name `left` LEFT and `right` RIGHT, `sooner` of them bringing a man sooner. */
  const g7 = (left: number, right: number, sooner: number): M5Game => ({ ...emptyM5Game(), dropbacks: left + right, s7: { slides: left + right, directions: { LEFT: left, RIGHT: right }, sooner, cleanSlides: 0, parityTies: {} } });

  it("m5PairedS7: AM-14's statistic on the slide's two rows, the cut 2.491; a mirror-true pair is within noise", () => {
    expect(M5P_S7_CUT).toBe(2.491);
    expect([...M5P_S7_ROWS]).toEqual(["slide_direction_share", "slide_sooner_rate"]);
    // Sidak for four cells at 5% for the clause: two-sided per-cell level 1 - 0.95^(1/4).
    expect(1 - 0.95 ** (1 / 4)).toBeCloseTo(0.01274, 5);
    const u = [g7(3, 1, 1), g7(2, 2, 2), g7(1, 3, 0), g7(4, 0, 1)];
    const m = [g7(1, 3, 1), g7(2, 2, 2), g7(3, 1, 0), g7(0, 4, 1)];
    const runs: M5Run[] = [
      { league: "flat", set: 1, mirrored: false, games: u },
      { league: "flat", set: 1, mirrored: true, games: m },
    ];
    const out = m5PairedS7("flat", runs);
    expect(out.cut).toBe(2.491);
    expect(Object.keys(out.cells)).toEqual(["slide_direction_share", "slide_sooner_rate"]);
    expect(out.cells.slide_direction_share.sets[0]).toMatchObject({ unmirrored: 10 / 16, mirrored: 10 / 16, status: "exact" });
    expect(out.withinNoiseOnEveryCell).toBe(true);
    // Every game leans left on both runs: the paired residuals agree, so the set is exact, and its
    // difference (0.25 - 0.75) is not 0.
    const left = [g7(3, 1, 1), g7(3, 1, 1), g7(3, 1, 1), g7(3, 1, 1)];
    const exactLean = m5PairedS7("flat", [
      { league: "flat", set: 1, mirrored: false, games: left },
      { league: "flat", set: 1, mirrored: true, games: left },
    ]);
    expect(exactLean.cells.slide_direction_share.sets[0]).toMatchObject({ unmirrored: 0.75, mirrored: 0.25, difference: -0.5, status: "exact" });
    expect(exactLean.cells.slide_direction_share.withinNoise).toBe(false);
    expect(exactLean.withinNoiseOnEveryCell).toBe(false);
    // Leaning left by different amounts game to game: pooled, z = -0.75 / sqrt(0.25 / 12), about -5.2.
    const lean = [g7(4, 0, 1), g7(3, 1, 1), g7(4, 0, 1), g7(3, 1, 1)];
    const pooledLean = m5PairedS7("flat", [
      { league: "flat", set: 1, mirrored: false, games: lean },
      { league: "flat", set: 1, mirrored: true, games: lean },
    ]).cells.slide_direction_share;
    expect(pooledLean.sets[0]!.status).toBe("pooled");
    expect(pooledLean.pooled!.z).toBeCloseTo(-0.75 / Math.sqrt(0.25 / 12), 9);
    expect(pooledLean.withinNoise).toBe(false);
    expect(parityTiesOf(runs)).toEqual({ "set1/unmirrored": { slides: 16, cleanSlides: 0, parityTies: {} }, "set1/mirrored": { slides: 16, cleanSlides: 0, parityTies: {} } });
  });

  it("O10's table prints the slide's rows beside, superseded by AM-17; the escape-direction words of the runs before step 6 stay word for word", () => {
    const runs: M5Run[] = [
      { league: "flat", set: 1, mirrored: false, games: [g7(1, 1, 0), g7(1, 1, 1)] },
      { league: "flat", set: 1, mirrored: true, games: [g7(1, 1, 0), g7(1, 1, 1)] },
    ];
    const t = m5Compare("flat", runs) as { rows: Record<string, unknown>; s7Rows?: string; escapeDirection: string };
    expect(Object.keys(t.rows)).toContain("slide_direction_share");
    expect(t.s7Rows).toContain("superseded by AM-17");
    const legacy = m5Compare("flat", [
      { league: "flat", set: 1, mirrored: false, games: [emptyM5Game()] },
      { league: "flat", set: 1, mirrored: true, games: [emptyM5Game()] },
    ]) as { rows: Record<string, unknown>; escapeDirection: string; s7Rows?: string };
    expect(legacy.escapeDirection).toBe("not on today's stream (QB_DECISION.direction is P11, step 7)");
    expect(legacy.s7Rows).toBeUndefined();
    expect(Object.keys(legacy.rows)).not.toContain("slide_direction_share");
  });
});

// --- M7 by looks ------------------------------------------------------------------------------------------

const AWARENESS = String(registryAttr("awareness"));
/** The quarterback "qb" with awareness `aw` and, when `trait`, the pocketAwareness trait. */
const qbWith = (aw: number, trait = false): PlayerState =>
  ({ bio: { id: "qb", position: "QB" }, attributes: { kind: "true", values: { [AWARENESS]: aw }, traits: new Set(trait ? [traitId("pocketAwareness") as unknown as string] : []) } }) as unknown as PlayerState;
const snapshotWith = (qb: PlayerState): GameSnapshot => ({ home: { players: { qb } }, away: { players: {} } }) as unknown as GameSnapshot;
/** awareness 60 gives the sense modifier 12 (60/5) with no trait. */
const MOD = 12;
const SNAP = snapshotWith(qbWith(60));

/**
 * A look drawn as the engine writes it under LOOKS (`engine/src/sim/sight.ts`'s `drawLook`): the face,
 * the named terms with the engine's sources ("QB awareness (look)", `from <class> (look)`, "closeness
 * (look)"), each term of 0 left out as `engine/src/rolls.ts`'s `compact` leaves it out (so a SIDE look
 * names no from-class, R14 stream-1), and the margin and band the restatement gives.
 */
function senseLook(rusher: string, t: number, r10: number, face: number, from: SenseFrom, o: { readonly label?: "sense" | "return"; readonly target?: number; readonly marginOff?: number } = {}): Body {
  const target = o.target ?? 50;
  const margin = lookMarginOf(face, MOD, from, r10, target) + (o.marginOff ?? 0);
  const modifiers = [
    { source: "QB awareness (look)", attr: AWARENESS, value: MOD },
    { source: `from ${from} (look)`, value: LOOK_CONSTANTS.fromTerm[from] },
    { source: "closeness (look)", value: lookClosenessOf(r10) },
  ].filter((m) => m.value !== 0);
  return ev("CHECK", {
    checkKind: "pocket_sense",
    actors: ["qb", rusher],
    roll: { die: "d100", raw: face, modifiers, total: face + modifiers.reduce((a, m) => a + m.value, 0), rngLabel: `g:play:1/sight/${tl(t)}/${rusher}:${o.label ?? "sense"}` },
    target,
    tier: "TIE",
    band: lookBandOf(margin, r10),
    margin,
    testsAttrs: [AWARENESS],
  });
}

describe("M7 by looks (AM-4 rule.M7): the construct", () => {
  it("one look's chance is the share of the 100 faces whose margin is 0 or more, exactly", () => {
    for (const [mod, from, r10, target] of [
      [12, "FRONT", 10, 50],
      [12, "SIDE", 25, 50],
      [22, "BEHIND", 5, 40],
      [0, "SIDE", 10, 11],
      [30, "FRONT", 5, -20],
      [0, "BEHIND", 25, 150],
    ] as const) {
      let n = 0;
      for (let face = 1; face <= 100; face += 1) if (lookMarginOf(face, mod, from, r10, target) >= 0) n += 1;
      expect(lookChance(mod, from, r10, target), `${String(mod)} ${from} ${String(r10)} ${String(target)}`).toBeCloseTo(n / 100, 12);
    }
  });

  it("the closeness term is 2 x (10 - g), g his remaining tenths rounded up to the half second; EARLY above half a second, LATE within it", () => {
    expect([25, 10, 6, 5, 3, 1].map(lookClosenessOf)).toEqual([-30, 0, 0, 10, 10, 10]);
    expect([lookBandOf(-1, 10), lookBandOf(0, 6), lookBandOf(0, 5), lookBandOf(7, 1)]).toEqual(["MISSED", "EARLY", "LATE", "LATE"]);
    expect([0, 3, 5, 6, 25].map(leadOf)).toEqual(["0.0", "0.5", "0.5", "1.0", "2.5"]);
  });

  it("his looks run every half second to his etaTick, none on the tick he arrives", () => {
    expect(looksToEta(0, 2.5)).toEqual([25, 20, 15, 10, 5]);
    expect(looksToEta(1, 2.2)).toEqual([12, 7, 2]);
    expect(looksToEta(2, 2)).toEqual([]);
  });

  it("a threat's EARLY, LATE and NEVER multiply the looks' misses; they sum to one", () => {
    const p = (r10: number): number => lookChance(MOD, "FRONT", r10, 50);
    const s = looksShares(MOD, "FRONT", [15, 10, 5], 50);
    expect(s.EARLY).toBeCloseTo(1 - (1 - p(15)) * (1 - p(10)), 12);
    expect(s.LATE).toBeCloseTo((1 - p(15)) * (1 - p(10)) * p(5), 12);
    expect(s.EARLY + s.LATE + s.NEVER).toBeCloseTo(1, 12);
    expect(looksShares(MOD, "FRONT", [], 50)).toEqual({ EARLY: 0, LATE: 0, NEVER: 1 });
  });

  it("the target is the integer whose FRONT and SIDE EARLY share is nearest 0.90, with the band that keeps it in 0.85 to 0.95", () => {
    const fold: M7LooksFold = { ...emptyM7LooksFold(), all: new Map([["0|SIDE|10", 1]]) };
    expect(m7LooksTarget(fold)).toEqual({ target: 11, early: 0.9, band: { lo: 6, hi: 16 } });
  });
});

describe("M7 by looks: the fold on a step-6 stream (the construct H0 reads) and on a step-7 stream", () => {
  const s6Play: PlaySpec = {
    rules: "pocket-1.s6",
    body: [
      threat7("de1", "TRAVELLING", 2.5),
      tick(0.5),
      status("CLEAN"),
      tick(1),
      threat7("dt1", "TRAVELLING", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
      threat7("de2", "TRAVELLING", 3, { approach: "PUSH" }),
      threat7("lb1", "TRAVELLING", 7, { approach: "FREE" }),
      threat7("lb1", "RESET", 7, { approach: "FREE" }),
      threat7("de1", "TRAVELLING", 2),
      tick(1.5),
      threat7("dt1", "RESET", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
      threat7("dt1", "TRAVELLING", 2.5, { alignment: "INTERIOR", approach: "THROUGH" }),
      tick(2),
      thrown("wr1"),
    ],
  };

  it("every FRONT and SIDE creation by its looks to the etaTick at its creation; PUSH, the clock's retirements, re-creations and eta changes apart", () => {
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [s6Play]), SNAP, H0);
    expect([...fold.all].sort()).toEqual([
      ["12|FRONT|10,5", 2],
      ["12|SIDE|25,20,15,10,5", 1],
    ]);
    expect({ push: fold.pushNoLook, retired: fold.retiredByTime, noApproach: fold.noApproach, recreations: fold.recreations, eta: fold.etaChanges }).toEqual({
      push: 1,
      retired: 1,
      noApproach: 0,
      recreations: 1,
      eta: { threats: 1, later: 0, sooner: 1 },
    });
    const split = (s: keyof M7LooksFold["bySplit"]) => Object.fromEntries([...fold.bySplit[s]].map(([k, h]) => [k, [...h.values()].reduce((a, b) => a + b, 0)]));
    expect([split("from"), split("origin"), split("moment"), split("lead"), split("quarterback")]).toEqual([{ SIDE: 1, FRONT: 2 }, { WON_REP: 3 }, { SNAP: 1, BEAT: 2 }, { "2.5": 1, "1.0": 2 }, { qb: 3 }]);
    expect(fold.realized).toBeUndefined();
    const out = m7LooksSummary(fold, 50) as { target: number; frontSide: { n: number }; leftOut: unknown };
    expect(out.target).toBe(50);
    expect(out.frontSide.n).toBe(3);
    expect(out.leftOut).toEqual({ pushNoLook: 1, noApproach: 0, retiredByTime: 1 });
  });

  it("the quarterback's awareness and trait set the modifier (registry ids)", () => {
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [s6Play]), snapshotWith(qbWith(80, true)), H0);
    expect([...fold.all.keys()].sort()).toEqual(["26|FRONT|10,5", "26|SIDE|25,20,15,10,5"]);
  });

  // de1 SIDE at the snap, seen EARLY on his snap look; his alarm on 0.5 picks STEP_UP, the walk puts him
  // behind, DELAYED, and his `:return` look (BEHIND) sees him EARLY again. dt1 FRONT at 1.0, MISSED on
  // his beat look and seen LATE at the top of 1.5; de2 SIDE at 1.0 with half a second left, MISSED, on
  // him at 1.5 unseen and shed, DELAYED, and MISSED again at the top of 2.0.
  const s7Body = (o: { readonly marginOff?: number } = {}): Body[] => [
    threat7("de1", "TRAVELLING", 2),
    senseLook("de1", 0, 20, 80, "SIDE", o),
    tick(0.5),
    status("CLEAN"),
    pick("alarm", "de1", 0.5),
    decision("STEP_UP"),
    threat7("de1", "DELAYED", 2.5),
    senseLook("de1", 0.5, 20, 95, "BEHIND", { label: "return" }),
    tick(1),
    status("CLEAN"),
    threat7("dt1", "TRAVELLING", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
    threat7("de2", "TRAVELLING", 1.5),
    senseLook("de2", 1, 5, 5, "SIDE"),
    senseLook("dt1", 1, 10, 10, "FRONT"),
    tick(1.5),
    senseLook("dt1", 1.5, 5, 20, "FRONT"),
    threat7("de2", "ARRIVED", 1.5),
    status("IMMEDIATE"),
    contest("de2", 1.5, false),
    hit7("de2", 1.5, "SHED", { rollRef: contestLabel("de2", 1.5), seen: false }),
    threat7("de2", "DELAYED", 2.5),
    mustActPick(1.5),
    decision("HOLD"),
    tick(2),
    senseLook("de2", 2, 5, 1, "SIDE"),
    threat7("dt1", "ARRIVED", 2, { alignment: "INTERIOR", approach: "THROUGH" }),
    status("IMMEDIATE"),
    thrown("wr1"),
  ];

  it("the stream's own sight beside the construct: grades, looks by kind, the :sense looks against their restated chances with the :return looks apart (sight-1), the first forcing tick, alarms before must act", () => {
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, body: s7Body() }]), SNAP, J0);
    const r = fold.realized!;
    expect(fold.problems).toEqual([]);
    expect(r.grades).toEqual({ EARLY: 1, LATE: 1, NEVER_AT_CONTACT: 1, NONE: 0, ALREADY: 0 });
    expect(r.gradesByFrom.FRONT).toMatchObject({ LATE: 1 });
    expect(r.gradesByFrom.SIDE).toMatchObject({ EARLY: 1, NEVER_AT_CONTACT: 1 });
    expect(r.looksByKind).toEqual({ SNAP: 1, BEAT: 2, TOP_OF_TICK: 2, RETURN: 1 });
    const chances = [lookChance(MOD, "SIDE", 20, 50), lookChance(MOD, "SIDE", 5, 50), lookChance(MOD, "FRONT", 10, 50), lookChance(MOD, "FRONT", 5, 50), lookChance(MOD, "SIDE", 5, 50)];
    expect(r.looks.n).toBe(5);
    expect(r.looks.registered).toBe(2);
    expect(r.looks.expected).toBeCloseTo(chances.reduce((a, b) => a + b, 0), 12);
    expect(r.returnLooks.n).toBe(1);
    expect(r.returnLooks.registered).toBe(1);
    expect(r.returnLooks.expected).toBeCloseTo(lookChance(MOD, "BEHIND", 20, 50), 12);
    expect(r.restatementMismatches).toBe(0);
    expect(r.firstForcing).toEqual({ reached: 1, missed: 0 });
    expect(r.alarms).toEqual({ all: 1, beforeMustAct: 1 });
    expect(m7LooksSummary(fold)).toMatchObject({
      realized: {
        plays: 1,
        registrationsOverLooks: { looks: 5, registered: 2 },
        returnLooksApart: { looks: 1, registered: 1 },
        missAtFirstForcingTick: { reached: 1, missed: 0, share: 0, per100Dropbacks: 0 },
        alarmBeforeMustAct: { all: 1, beforeMustAct: 1, share: 1 },
      },
    });
  });

  it("sight-2: the first forcing tick is the first status with a live man within C; the play is missed there when no man he had registered is within C and none has arrived", () => {
    // A free runner missed at the snap and on 0.5 (0.5 s left): the first forcing tick, missed; he
    // sacks him on 1.0 unseen.
    const miss: Body[] = [
      threat7("de1", "TRAVELLING", 1, { origin: "UNBLOCKED", approach: "FREE" }),
      senseLook("de1", 0, 10, 10, "SIDE"),
      tick(0.5),
      senseLook("de1", 0.5, 5, 10, "SIDE"),
      status("COLLAPSING"),
      tick(1),
      threat7("de1", "ARRIVED", 1, { origin: "UNBLOCKED", approach: "FREE" }),
      status("IMMEDIATE"),
      contest("de1", 1, true),
      hit7("de1", 1, "SACK", { rollRef: contestLabel("de1", 1), seen: false, approach: "FREE" }),
    ];
    // The same runner seen LATE at the top of 0.5: forced there, not missed; must act throws it away.
    const seen: Body[] = [
      threat7("de1", "TRAVELLING", 1, { origin: "UNBLOCKED", approach: "FREE" }),
      senseLook("de1", 0, 10, 10, "SIDE"),
      tick(0.5),
      senseLook("de1", 0.5, 5, 30, "SIDE"),
      status("COLLAPSING"),
      mustActPick(0.5),
      decision("THROWAWAY"),
      throwaway("POCKET_DURESS", { rollRef: `g:play:1/movement/${tl(0.5)}:movement`, outsideTackleBox: false }),
    ];
    const one = (body: readonly Body[], yards = 0): M7LooksFold["realized"] => {
      const fold = emptyM7LooksFold();
      foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, yards, body }]), SNAP, J0);
      expect(fold.problems).toEqual([]);
      return fold.realized;
    };
    expect(one(miss, -6)!.firstForcing).toEqual({ reached: 1, missed: 1 });
    expect(one(seen)!.firstForcing).toEqual({ reached: 1, missed: 0 });
    const fold = emptyM7LooksFold();
    for (const [body, yards] of [[s7Body(), 0], [miss, -6], [seen, 0]] as const) foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, yards, body }]), SNAP, J0);
    expect(fold.problems).toEqual([]);
    expect(m7LooksSummary(fold)).toMatchObject({ realized: { plays: 3, missAtFirstForcingTick: { reached: 3, missed: 1, share: 0.3333, per100Dropbacks: 33.3333 } } });
  });

  it("stream-1: a SIDE look's roll names no from-class (its term of 0 is left out); it reads back SIDE and M7 restates it with no mismatch; a roll that names SIDE reads back no class, and M7 counts it", () => {
    expect([fromReadOnRoll(undefined), fromReadOnRoll("FRONT"), fromReadOnRoll("BEHIND")]).toEqual(["SIDE", "FRONT", "BEHIND"]);
    expect(() => fromReadOnRoll("SIDE")).toThrow(/only the one class whose from term is 0 \(SIDE\) may go unnamed/);
    const body: Body[] = [threat7("de1", "TRAVELLING", 2.5), senseLook("de1", 0, 25, 80, "SIDE"), tick(0.5), status("CLEAN"), thrown("wr1")];
    const roll0 = (body[1]!.payload as { readonly roll: { readonly modifiers: readonly { readonly source: string }[] } }).roll;
    expect(roll0.modifiers.map((m) => m.source)).toEqual(["QB awareness (look)", "closeness (look)"]);
    const [l] = s7Of({ body }).looks;
    expect([l!.from, l!.fromClass]).toEqual([undefined, "SIDE"]);
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, body }]), SNAP, J0);
    expect(fold.problems).toEqual([]);
    expect(fold.realized!.restatementMismatches).toBe(0);
    // A roll that names SIDE (its term moved off 0) is read as no class at the restated terms: M7 counts the
    // look as one it cannot restate, as X3 counts it a fault of its from-class (pocketS7X3.test.ts), and
    // neither fold stops.
    const named = ev("CHECK", { ...(body[1]!.payload as object), roll: { ...roll0, modifiers: [...roll0.modifiers, { source: "from SIDE (look)", value: 5 }] } });
    const namedBody = [body[0]!, named, ...body.slice(2)];
    const [n] = s7Of({ body: namedBody }).looks;
    expect([n!.from, n!.fromClass]).toEqual(["SIDE", undefined]);
    const refused = emptyM7LooksFold();
    foldM7LooksGame(refused, constructedGame("g", [{ rules: S7, body: namedBody }]), SNAP, J0);
    expect(refused.realized!.restatementMismatches).toBe(1);
    expect(refused.problems).toEqual(["g:play:1 t0.0: de1's look has no threat, from-class, target or face to restate"]);
  });

  it("a drawn look whose margin the restatement does not give is a fault", () => {
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, body: s7Body({ marginOff: 1 }) }]), SNAP, J0);
    expect(fold.realized!.restatementMismatches).toBe(1);
    expect(fold.problems.join(" | ")).toContain("de1's look reads margin");
  });

  it("returns: a won dodge's :return, a step-up's :return, and a step-up with no :return (he had a look on its tick), judged on the BEHIND term apart", () => {
    const body: Body[] = [
      threat7("dt1", "TRAVELLING", 3, { alignment: "INTERIOR" }),
      senseLook("dt1", 0, 30, 95, "SIDE"),
      tick(0.5),
      status("CLEAN"),
      tick(1),
      threat7("de1", "TRAVELLING", 2),
      senseLook("de1", 1, 10, 90, "SIDE"),
      status("PRESSURE"),
      tick(1.5),
      ...sidestep("de1", 1.5, true, { pickBody: pick("alarm", "de1", 1.5), delayedEta: 2.5, returnBand: "MISSED" }),
      tick(2),
      threat7("de2", "TRAVELLING", 4),
      senseLook("de2", 2, 20, 1, "SIDE"),
      cleanPick(2),
      decision("STEP_UP"),
      threat7("dt1", "DELAYED", 3.5, { alignment: "INTERIOR" }),
      senseLook("dt1", 2, 15, 50, "BEHIND", { label: "return" }),
      tick(2.5),
      senseLook("de2", 2.5, 15, 1, "BEHIND"),
      thrown("wr1"),
    ];
    const play = s7Of({ body });
    expect(returnsOf(play).map((r) => [r.rusher, r.move, r.tick, r.etaTick, r.drawn])).toEqual([
      ["de1", "DODGE", 1.5, 2.5, true],
      ["dt1", "STEP_UP", 2, 3.5, true],
      ["de2", "STEP_UP", 2, 4, false],
    ]);
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, constructedGame("g", [{ rules: S7, body }]), SNAP, J0);
    expect(fold.returnsByMove).toEqual({ STEP_UP: 2, DODGE: 1, drawn: 2, silent: 1, retired: 0 });
    expect([...fold.returns].sort()).toEqual([
      ["12|BEHIND|10,5", 1],
      ["12|BEHIND|15,10,5", 2],
    ]);
    // The DELAYED that carries a return is no eta change of its own.
    expect(fold.etaChanges).toEqual({ threats: 0, later: 0, sooner: 0 });
  });
});

// --- s4: the dodge ----------------------------------------------------------------------------------------

describe("s4 on step-7 streams: a :dodge is no contest, and a man dodged comes from BEHIND at his later contact", () => {
  it("the contest's rebuilt from equals the hit's BEHIND, and the dodge is not read as a contest", () => {
    const spec: PlaySpec = {
      rules: S7,
      yards: -5,
      body: [
        threat7("de1", "TRAVELLING", 2),
        look("de1", 0, "EARLY"),
        tick(0.5),
        status("CLEAN"),
        tick(1),
        ...sidestep("de1", 1, true, { pickBody: pick("alarm", "de1", 1), delayedEta: 2, returnBand: "MISSED" }),
        tick(2),
        threat7("de1", "ARRIVED", 2),
        status("IMMEDIATE"),
        contest("de1", 2, true),
        hit7("de1", 2, "SACK", { rollRef: contestLabel("de1", 2), seen: false, from: "BEHIND" }),
      ],
    };
    const events = constructedGame("g", [spec]);
    const [p] = s4PlaysOf(events, J0);
    expect(p!.contests.map((c) => [c.rusher, c.rngLabel, c.derivedFrom, c.hit?.from])).toEqual([["de1", contestLabel("de1", 2), "BEHIND", "BEHIND"]]);
    const fold = emptyS4Fold();
    foldS4Game(fold, events, J0);
    expect(fold.fromMismatch).toBe(0);
    expect(dodgeLabel("de1", 1)).toBe("g:play:1/rush/t1.0/de1:dodge");
  });
});

// --- s2's must act on a step-7 stream ---------------------------------------------------------------------

/** The context s2's must-act reader takes, as `s2ContextOf` builds it, with a quarterback "qb" whose pocketPatience is 70 (no trait). */
function s2CtxOf(tunables: Tunables): S2Context {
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
}

describe("s2's must act on a step-7 stream: the men he had registered, the per-rusher picks apart, the list a contest left (plan §3.2 K2)", () => {
  /** Must act's threat part on tick `t` of `spec` read with `tunables`, at the status or, with `index`, at that act. */
  function threatAt(spec: PlaySpec, tunables: Tunables, t: number, index?: number): boolean {
    const play = readS2Play("g:play:1", onePlay(spec));
    if (play === undefined) throw new Error("not a pass play");
    const parts = mustActPartsOf(play, s2CtxOf(tunables));
    const s = parts.statusAt.get(t);
    if (s === undefined) throw new Error(`no status on tick ${String(t)}`);
    return parts.at(s, t, index).threat;
  }
  // de1 within both trees' C of tick 1 and not arrived.
  const within = Math.min(J0.arrival.collapsingWithinSeconds, H0.arrival.collapsingWithinSeconds);
  /** de1 within C on tick 1, looked at with `band` before the status, or never looked at. */
  const near = (band: "EARLY" | "LATE" | "MISSED" | undefined): PlaySpec => ({
    rules: S7,
    body: [tick(1), threat7("de1", "TRAVELLING", 1 + within), ...(band === undefined ? [] : [look("de1", 1, band)]), status("CLEAN"), decision("HOLD")],
  });

  it("the threat part's first minimum is over the men he had registered (J0's LOOKS), its second over every live man; a tree with no sight block reads the published list as at step 6", () => {
    expect(within).toBeGreaterThan(0);
    expect([threatAt(near("EARLY"), J0, 1), threatAt(near("LATE"), J0, 1)]).toEqual([true, true]);
    expect([threatAt(near("MISSED"), J0, 1), threatAt(near(undefined), J0, 1)]).toEqual([false, false]);
    // H0's tree (no sight block): every threat counts registered, as through step 6.
    expect(threatAt(near(undefined), H0, 1)).toBe(true);
    // One arrived forces him whether he saw him or not.
    const arrived: PlaySpec = { rules: S7, body: [tick(1), threat7("de1", "ARRIVED", 1), status("IMMEDIATE"), decision("HOLD")] };
    expect(threatAt(arrived, J0, 1)).toBe(true);
  });

  it("an alarm's pick and its throwaway, and a contact pick and its throwaway with a hand on him, are not must act's acts; must act's own pick and POCKET_DURESS are", () => {
    const alarmLabel = `g:play:1/movement/${tl(1)}/de1:alarm`;
    const mustActLabel = `g:play:1/movement/${tl(2)}:movement`;
    const spec = (alarmThrowaway: boolean): PlaySpec => ({
      rules: S7,
      body: [
        tick(1),
        threat7("de1", "TRAVELLING", 3),
        look("de1", 1, "EARLY"),
        status("CLEAN"),
        pick("alarm", "de1", 1),
        ...(alarmThrowaway ? [decision("THROWAWAY"), throwaway("POCKET_DURESS", { rollRef: alarmLabel, outsideTackleBox: false })] : [decision("STEP_UP")]),
        tick(2),
        threat7("de1", "TRAVELLING", 2.4),
        status("PRESSURE"),
        mustActPick(2),
        ...(alarmThrowaway ? [decision("STEP_UP")] : [decision("THROWAWAY"), throwaway("POCKET_DURESS", { rollRef: mustActLabel, outsideTackleBox: false })]),
        tick(2.5),
        threat7("de1", "ARRIVED", 2.5),
        status("IMMEDIATE"),
        ...handOnHimThrowaway("de1", 2.5),
      ],
    });
    const a = readS2Play("g:play:1", onePlay(spec(true)))!;
    expect(a.movements.map((m) => [m.tick, m.perRusher ?? "MUST_ACT"])).toEqual([
      [1, "alarm"],
      [2, "MUST_ACT"],
      [2.5, "contact"],
    ]);
    expect(a.throwaways.map((t) => [t.tick, t.cause, t.perRusher])).toEqual([
      [1, "POCKET_DURESS", "alarm"],
      [2.5, "POCKET_DURESS", "contact"],
    ]);
    expect(forcedActsOf(a, J0).map((x) => [x.tick, x.kind])).toEqual([[2, "MOVEMENT"]]);
    const b = readS2Play("g:play:1", onePlay(spec(false)))!;
    expect(b.throwaways.map((t) => [t.tick, t.perRusher ?? "MUST_ACT"])).toEqual([
      [2, "MUST_ACT"],
      [2.5, "contact"],
    ]);
    expect(forcedActsOf(b, J0).map((x) => [x.tick, x.kind])).toEqual([
      [2, "MOVEMENT"],
      [2, "POCKET_DURESS"],
    ]);
  });

  it("an act after a contest on its own tick reads the list as the contest left it, with his registration at the act; with no sight block it reads the published status", () => {
    const T = 2;
    const shed = (back: number): PlaySpec => ({
      rules: S7,
      body: [
        tick(1),
        threat7("de1", "TRAVELLING", T),
        look("de1", 1, "EARLY"),
        status("CLEAN"),
        tick(T),
        threat7("de1", "ARRIVED", T),
        status("IMMEDIATE"),
        contest("de1", T, false),
        hit7("de1", T, "SHED", { rollRef: contestLabel("de1", T) }),
        threat7("de1", "DELAYED", T + back),
        mustActPick(T),
        decision("STEP_UP"),
      ],
    });
    const C = J0.arrival.collapsingWithinSeconds;
    for (const [back, after] of [
      [2, false],
      [C, true],
    ] as const) {
      const play = readS2Play("g:play:1", onePlay(shed(back)))!;
      const index = play.movements[0]!.index;
      // At the status de1 had arrived; after his shed the list holds him `back` seconds out.
      expect(threatAt(shed(back), J0, T), `put back ${String(back)} s, at the status`).toBe(true);
      expect(threatAt(shed(back), J0, T, index), `put back ${String(back)} s, at the act`).toBe(after);
      expect(threatAt(shed(back), H0, T, index), `put back ${String(back)} s, H0`).toBe(true);
    }
  });
});

// --- step 3's late man on a step-7 stream -----------------------------------------------------------------

describe("step 3's late-man check on a step-7 stream reads his first publication's rollRef (s7LateMan.ts)", () => {
  const AT = { season: 2024, phase: "REGULAR_SEASON", week: 1, day: 1 } as const;
  const d100 = (rngLabel: string, raw = 50) => ({ die: "d100", raw, modifiers: [], total: raw, rngLabel });

  /** One play where rb picks up de1 and is run through; de1 beats the late block, then wins a dodge on the next tick. */
  function latePlay(rules: string, o: { readonly dodge?: boolean } = {}): MatchEventEnvelope[] {
    const playId = "g:play:1";
    const d = dialsOf(J0);
    const late = J0.blitzPickup.lateBlock!;
    const touchMargin = -5;
    const m = -touchMargin;
    const u = 0.5;
    const touchLabel = "game:g/play:1/presnap/pickup/rb:pickup";
    const beatLabel = lateBeatLabelOf(touchLabel)!;
    const beatTick = beatTickOf(lateBreakingTimeS(m, u, late.engageSeconds, late.weakMultiplier, d.s!), d.clock)!;
    const ticks = [0.5, 1.0, 1.5, 2.0, 2.5, 3.0].filter((t) => t >= late.engageSeconds - 1e-9 && t <= beatTick + 0.5 + 1e-9);
    let seq = 0;
    const env = (event: Record<string, unknown>): MatchEventEnvelope => ({ seq: seq++, at: AT, event: { gameId: "g", playId, ...event } as never });
    const events: MatchEventEnvelope[] = [
      env({
        type: "PLAY_START",
        payload: {
          kind: "PASS_PLAY_V1",
          offense: { team: "OFF", call: "SMASH", readSystem: "HALF_FIELD", quarterback: "qb" },
          defense: { team: "DEF", rush: [{ rusher: "de1", move: "SPEED", alignment: "EDGE", side: "LEFT", gap: "D" }] },
          situation: { down: 1, distance: 10, ballOn: 25, clockSeconds: 900 },
          rules: { name: rules, overlayDigest: "fnv1a:00000000" },
        },
      }),
      env({ type: "CHECK", payload: { checkKind: "blitz_pickup", actors: ["rb", "de1"], roll: d100(touchLabel), tier: tierOf(J0, touchMargin), margin: touchMargin, testsAttrs: ["passBlock"], band: "RAN_THROUGH" } }),
      env({ type: "CHECK", payload: { checkKind: "pass_rush_beat", actors: ["de1", "rb"], roll: { die: "uniform", raw: u, modifiers: [], total: u, rngLabel: beatLabel }, tier: tierOf(J0, m), margin: m, testsAttrs: [], rollRef: touchLabel } }),
    ];
    for (const t of ticks) {
      events.push(env({ type: "TICK", payload: { tick: t } }));
      const margin = lateReportedMarginS(t, m, beatTick, d.bands.win);
      events.push(env({ type: "CHECK", payload: { checkKind: "pass_rush_tick", actors: ["de1", "rb"], tier: tierOf(J0, margin), margin, testsAttrs: [], band: passRushBandOf(J0, margin), rollRef: beatLabel } }));
      if (Math.abs(t - beatTick) < 1e-9) {
        events.push(env({ type: "RUSH_THREAT", payload: { rusher: "de1", alignment: "EDGE", origin: "PICKUP_LOST", rollRef: touchLabel, etaTick: t + 1.1, state: "TRAVELLING", approach: "ARC" } }));
      }
    }
    if (o.dodge === true) {
      const t = Number((beatTick + 0.5).toFixed(1));
      if (!ticks.some((x) => Math.abs(x - t) < 1e-9)) events.push(env({ type: "TICK", payload: { tick: t } }));
      for (const b of sidestep("de1", t, true, { pickBody: pick("alarm", "de1", t), delayedEta: t + 1 })) {
        const payload = b.type === "RUSH_THREAT" ? { ...(b.payload as object), origin: "PICKUP_LOST" } : b.payload;
        events.push(env({ type: b.type, payload }));
      }
    }
    events.push(env({ type: "PLAY_RESULT", payload: { yards: 0, turnover: false, clockRunoff: 6 } }));
    return events;
  }
  const checkWith = (events: readonly MatchEventEnvelope[], s7: boolean) => {
    const fold = emptyLateBlockFold();
    for (const play of s1PlaysOf(events)) (s7 ? lateBlockCheckS7 : lateBlockCheck)(fold, play, J0);
    return fold;
  };

  it("with no dodge, step 3's check and step 7's reading pass the step-7 play alike", () => {
    const events = latePlay(S7);
    expect(checkWith(events, false).problems).toEqual([]);
    expect(checkWith(events, true)).toEqual(checkWith(events, false));
  });

  it("a won dodge's DELAYED names the :dodge CHECK: step 3's check reads a fault, step 7's reading passes it", () => {
    const events = latePlay(S7, { dodge: true });
    const step3 = checkWith(events, false);
    expect(step3.problems.join(" | ")).toContain("names g:play:1/rush/");
    const step7 = checkWith(events, true);
    expect(step7.problems).toEqual([]);
    expect(step7).toMatchObject({ s3Plays: 1, lateBlocks: 1, beaten: 1 });
  });

  it("the view rewrites only a later publication's rollRef, and only on a play that reads step 7's facts", () => {
    const [s7] = s1PlaysOf(latePlay(S7, { dodge: true }));
    const view = firstRollRefView(s7!);
    const refs = (p: typeof s7) => p!.events.filter((e) => e.event.type === "RUSH_THREAT").map((e) => (e.event.payload as { rollRef: string }).rollRef);
    expect(refs(s7)).toEqual(["game:g/play:1/presnap/pickup/rb:pickup", expect.stringMatching(/de1:dodge$/)]);
    expect(refs(view)).toEqual(["game:g/play:1/presnap/pickup/rb:pickup", "game:g/play:1/presnap/pickup/rb:pickup"]);
    expect(view.events.length).toBe(s7!.events.length);
    const [s6] = s1PlaysOf(latePlay("pocket-1.s6", { dodge: true }));
    expect(firstRollRefView(s6!)).toBe(s6);
  });
});

// --- every step-7 reader reads nothing on an earlier stamp ---------------------------------------------------

describe("the step-7 readers read no play under an earlier stamp", () => {
  it("s7PlaysOf, M4's, M6's and M5's step-7 readings are empty on a step-6 game", () => {
    const game = constructedGame("g", [{ rules: "pocket-1.s6", body: twoMen(false).body }]);
    expect(s7PlaysOf(game, H0)).toEqual([]);
    const m4 = emptyM4Step7Fold();
    foldM4Step7Game(m4, game, H0);
    expect(m4.dropbacks).toBe(0);
    expect(m5GameOf(game, H0).s7).toBeUndefined();
    const fold = emptyM7LooksFold();
    foldM7LooksGame(fold, game, SNAP, H0);
    expect(fold.realized).toBeUndefined();
    expect(fold.returnsByMove).toEqual({ STEP_UP: 0, DODGE: 0, drawn: 0, silent: 0, retired: 0 });
  });
});
