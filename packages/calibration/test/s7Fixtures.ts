/**
 * ADR-089 step 7: CONSTRUCTED STEP-7 STREAMS for the readers' tests (step-7 plan §3.2 K2, the first
 * half), and the arms' trees the tests read them with.
 *
 * No game plays a step-7 arm in this build (P13, P14 and P15 are not lifted, and plan §10.1 item
 * 11 plays no step-7 arm before FL3's commit), so the readers' unit tests read plays built here, each in
 * the shape the engine writes behind its petitions (`engine/src/sim/sight.ts`'s `drawLook` and
 * `drawOneRoll`, `sim/passPlay.ts`'s `soundAlarms`, `sidestepAgainst` and `contactSite`):
 *
 *  - a look or the one roll: a `pocket_sense` CHECK, actors the quarterback then the rusher, on
 *    `sight/t<tick>/<rusherId>:sense` or `:return`, banded EARLY, LATE or MISSED, with its target and
 *    no `rollRef`;
 *  - an alarm's pick: a `pocket_movement` CHECK on `movement/t<tick>/<rusherId>:alarm`; a contact pick
 *    on `movement/t<tick>/<rusherId>:contact`, then QB_DECISION HOLD (FIGHT) and his contest,
 *    THROWAWAY with a `QB_HIT` ARRIVAL (no `rollRef`) and the POCKET_DURESS throwaway naming the
 *    pick, or SIDESTEP;
 *  - a SIDESTEP: QB_DECISION SIDESTEP, then the `arrival_contest` on `rush/t<tick>/<rusherId>:dodge`
 *    (actors the rusher then the quarterback, the quarterback's face on `<qbId>:dodge:<rusherId>`),
 *    QB_DODGES with his threat published DELAYED naming the `:dodge` CHECK, then his `:return` look,
 *    or RUSHER_CONNECTS with his contest after it;
 *  - a contest on `rush/t<tick>/<rusherId>:contest` (`passPlay.ts`'s `contestArrivals`), the
 *    quarterback's face on `<qbId>:contest:<rusherId>` as its `opposedRoll` and the boundary as its
 *    target, or on `:contest2` after the play's first shed, one die against its target with no
 *    `opposedRoll`; and its `QB_HIT` naming it.
 *
 * Every tick in a step-7 label is written to the tenth, as the engine writes it (`t2.0`).
 */
import type { Tunables } from "@ff/engine";
import { buildStep6Arm, buildStep7Arm, step6ArmDef, step7ArmDef, type Step6ArmId, type Step7ArmId } from "../src/pocket/arms.js";
import { registryAttr } from "../src/pocket/freeRun.js";
import {
  feelBlockOf,
  POCKET_1_S6_OUTS,
  POCKET_1_S7_RULES,
  RECOMMENDED_FEEL_OPTIONS,
  RECOMMENDED_OUTS_OPTIONS,
  sightBlockOf,
  step7Bundle,
  STEP6_PETITIONS_GRANTED,
  STEP7_LEAF_PETITIONS_GRANTED,
  type StampPetitions,
  type Step7Targets,
} from "../src/pocket/rules.js";
import { check, ev, qbHit, roll, type Body } from "./s6Fixtures.js";

/** A test's own targets (the `Step7Targets` seam), never a measurement: the trees that draw a look are built on them in tests only, and no run reads them. */
export const S7_TEST_TARGETS: Step7Targets = Object.freeze({ look: 50, oneRoll: 45 });
/** Every petition `checkStamp` reads, granted (P21, P13r and P21r among them): a test's own set. */
export const S7_GRANTED: StampPetitions = Object.freeze({ ...STEP6_PETITIONS_GRANTED, ...STEP7_LEAF_PETITIONS_GRANTED });

const step7Trees = new Map<string, Tunables>();
/** A step-7 arm's tree under the recommended answers, on the test's targets and petitions (built, never played). */
export function step7TreeOf(id: Step7ArmId): Tunables {
  const known = step7Trees.get(id);
  if (known !== undefined) return known;
  const t = buildStep7Arm(step7ArmDef(id)!, RECOMMENDED_FEEL_OPTIONS, S7_TEST_TARGETS, S7_GRANTED).tunables;
  step7Trees.set(id, t);
  return t;
}
const step6Trees = new Map<string, Tunables>();
/** A step-6 arm's tree under the recommended answers, every step-6 petition granted (built, never played). */
export function step6TreeOf(id: Step6ArmId): Tunables {
  const known = step6Trees.get(id);
  if (known !== undefined) return known;
  const t = buildStep6Arm(step6ArmDef(id)!, RECOMMENDED_OUTS_OPTIONS, STEP6_PETITIONS_GRANTED).tunables;
  step6Trees.set(id, t);
  return t;
}
/** P-18c's tree (`engineRulesS7.test.ts`): step 6's overlay with a sight block and a feel block that carry no part. */
export const P18C_TREE: Tunables = step7Bundle({ outs: POCKET_1_S6_OUTS, sight: sightBlockOf([]), feel: feelBlockOf([]) });

/** The step-7 stamp a constructed play carries (`PlaySpec.rules`). */
export const S7 = POCKET_1_S7_RULES;
/** A tick as a step-7 label writes it (`t2.0`). */
export const tl = (t: number): string => `t${t.toFixed(1)}`;

/** The awareness rating a look reads, as a registry id (`testsAttrs`). */
const AWARENESS = String(registryAttr("awareness"));

/** A look or the one roll on `rusher` (P13's `pocket_sense` CHECK). */
export function look(rusher: string, t: number, band: "EARLY" | "LATE" | "MISSED", o: { readonly label?: "sense" | "return"; readonly margin?: number; readonly target?: number; readonly qb?: string } = {}): Body {
  const margin = o.margin ?? (band === "MISSED" ? -40 : band === "LATE" ? -5 : 10);
  return ev("CHECK", {
    checkKind: "pocket_sense",
    actors: [o.qb ?? "qb", rusher],
    roll: roll(`g:play:1/sight/${tl(t)}/${rusher}:${o.label ?? "sense"}`, 50 + margin),
    target: o.target ?? 50,
    tier: "TIE",
    band,
    margin,
    testsAttrs: [AWARENESS],
  });
}

/** A per-rusher pick: the alarm's (`:alarm`) or the contact choice's (`:contact`). */
export function pick(kind: "alarm" | "contact", rusher: string, t: number, band = "SOUND"): Body {
  return ev("CHECK", { checkKind: "pocket_movement", actors: ["qb"], roll: roll(`g:play:1/movement/${tl(t)}/${rusher}:${kind}`), tier: "TIE", band, margin: 0, testsAttrs: [] });
}

/** Must act's own pick on tick `t` (`movement/t<tick>:movement`, the engine's forced pick). */
export function mustActPick(t: number, band = "SOUND"): Body {
  return ev("CHECK", { checkKind: "pocket_movement", actors: ["qb"], roll: roll(`g:play:1/movement/${tl(t)}:movement`), tier: "TIE", band, margin: 0, testsAttrs: [] });
}

/**
 * The escape roll on tick `t` (a `scramble` CHECK on `movement/t<tick>:scramble`, the engine's
 * `movementRng.fork("t<tick>:scramble")`), banded by the arm's own table (CAUGHT_FROM_BEHIND is the catch).
 */
export function escapeRoll(t: number, band: "CLEAN_ESCAPE" | "ESCAPED" | "CONTAINED" | "CAUGHT_FROM_BEHIND"): Body {
  const margin = band === "CAUGHT_FROM_BEHIND" ? -30 : band === "CONTAINED" ? -10 : band === "ESCAPED" ? 5 : 20;
  return check("scramble", `g:play:1/movement/${tl(t)}:scramble`, { band, margin });
}

/** The dodge's label for `rusher` on tick `t`. */
export const dodgeLabel = (rusher: string, t: number): string => `g:play:1/rush/${tl(t)}/${rusher}:dodge`;
/** A contest's label for `rusher` on tick `t` (`:contest2` for the second arrival). */
export const contestLabel = (rusher: string, t: number, second = false): string => `g:play:1/rush/${tl(t)}/${rusher}:${second ? "contest2" : "contest"}`;
/** A contact pick's label. */
export const contactLabel = (rusher: string, t: number): string => `g:play:1/movement/${tl(t)}/${rusher}:contact`;

/** A SIDESTEP's dodge (`arrival_contest` on `:dodge`): QB_DODGES when `won`, else RUSHER_CONNECTS. */
export function dodge(rusher: string, t: number, won: boolean): Body {
  const margin = won ? -6 : 6;
  return ev("CHECK", {
    checkKind: "arrival_contest",
    actors: [rusher, "qb"],
    roll: roll(dodgeLabel(rusher, t), 50 + margin),
    opposedRoll: roll(`g:play:1/rush/${tl(t)}/qb:dodge:${rusher}`, 50),
    target: 0,
    tier: "TIE",
    band: won ? "QB_DODGES" : "RUSHER_CONNECTS",
    margin,
    testsAttrs: [],
  });
}

/** The boundary a rated contest's fixture states as its target, and the second arrival's target: the test's own values (CHOSEN). */
const CONTEST_BOUNDARY = 0;
const SECOND_ARRIVAL_TARGET = 15;

/**
 * A contact contest in the engine's two forms (`engine/src/sim/passPlay.ts`'s `contestArrivals`),
 * RUSHER_SACKS when `sacks`, else QB_SHEDS: on `:contest` the rated contest, the rusher's face with the
 * quarterback's on `<qbId>:contest:<rusherId>` as its `opposedRoll`, the boundary as its target and
 * the rusher's total less the quarterback's as its margin (a sack when the margin reaches the
 * boundary); on `:contest2` the second arrival, one die against its target, no `opposedRoll`, its
 * margin the total less the target (a sack above it). The margins are the test's own (CHOSEN).
 */
export function contest(rusher: string, t: number, sacks: boolean, second = false): Body {
  const margin = sacks ? 5 : -5;
  const band = sacks ? "RUSHER_SACKS" : "QB_SHEDS";
  if (second) {
    return ev("CHECK", { checkKind: "arrival_contest", actors: [rusher, "qb"], roll: roll(contestLabel(rusher, t, true), SECOND_ARRIVAL_TARGET + margin), target: SECOND_ARRIVAL_TARGET, tier: "TIE", band, margin, testsAttrs: [] });
  }
  return ev("CHECK", {
    checkKind: "arrival_contest",
    actors: [rusher, "qb"],
    roll: roll(contestLabel(rusher, t), 50 + CONTEST_BOUNDARY + margin),
    opposedRoll: roll(`g:play:1/rush/${tl(t)}/qb:contest:${rusher}`, 50),
    target: CONTEST_BOUNDARY,
    tier: "TIE",
    band,
    margin,
    testsAttrs: [],
  });
}

export interface Threat7Options {
  readonly approach?: string;
  readonly alignment?: string;
  readonly origin?: string;
  readonly rollRef?: string;
}
/** A step-7 `RUSH_THREAT` publication, with his approach (P4) as every `pocket-1` threat carries it. */
export function threat7(rusher: string, state: string, etaTick: number, o: Threat7Options = {}): Body {
  return ev("RUSH_THREAT", { rusher, alignment: o.alignment ?? "EDGE", origin: o.origin ?? "WON_REP", rollRef: o.rollRef ?? `g:play:1/rush/${rusher}:rep`, etaTick, state, approach: o.approach ?? "ARC" });
}

/** A `QB_HIT` on `rusher` at tick `t`: a contest's (naming it), or an ARRIVAL with none. */
export function hit7(rusher: string, t: number, phase: "ARRIVAL" | "THROWING" | "SHED" | "SACK", o: { readonly rollRef?: string; readonly seen?: boolean; readonly approach?: string; readonly from?: string } = {}): Body {
  return qbHit({
    qb: "qb",
    rusher,
    phase,
    contactSeconds: t,
    ...(o.rollRef === undefined ? {} : { rollRef: o.rollRef }),
    approach: o.approach ?? "ARC",
    from: o.from ?? "SIDE",
    seen: o.seen ?? true,
  });
}

/** A FIGHT at the contact site on `rusher`: his `:contact` pick, HOLD, his contest and its hit. */
export function fight(rusher: string, t: number, sacks: boolean, o: { readonly second?: boolean; readonly seen?: boolean; readonly approach?: string; readonly from?: string } = {}): Body[] {
  const label = contestLabel(rusher, t, o.second === true);
  return [pick("contact", rusher, t), ev("QB_DECISION", { choice: "HOLD" }), contest(rusher, t, sacks, o.second === true), hit7(rusher, t, sacks ? "SACK" : "SHED", { rollRef: label, ...o })];
}

/** A throwaway with a hand on him at the contact site: his `:contact` pick, THROWAWAY, the `QB_HIT` ARRIVAL (no `rollRef`), then POCKET_DURESS naming the pick. */
export function handOnHimThrowaway(rusher: string, t: number, o: { readonly seen?: boolean; readonly approach?: string; readonly from?: string } = {}): Body[] {
  return [pick("contact", rusher, t), ev("QB_DECISION", { choice: "THROWAWAY" }), hit7(rusher, t, "ARRIVAL", o), ev("THROWAWAY", { cause: "POCKET_DURESS", rollRef: contactLabel(rusher, t), outsideTackleBox: false })];
}

/**
 * A SIDESTEP on `rusher` at tick `t` after `pickBody` (an `:alarm`, a `:contact` or must act's pick):
 * QB_DECISION SIDESTEP and the dodge; won, his threat DELAYED to `delayedEta` naming the dodge and his
 * `:return` look (`returnBand`); lost, his contest and its hit (ARRIVED first unless `arrived`).
 */
export function sidestep(
  rusher: string,
  t: number,
  won: boolean,
  o: { readonly pickBody?: Body; readonly delayedEta?: number; readonly returnBand?: "EARLY" | "LATE" | "MISSED"; readonly sacks?: boolean; readonly arrived?: boolean; readonly approach?: string; readonly seen?: boolean } = {},
): Body[] {
  const head = [...(o.pickBody === undefined ? [] : [o.pickBody]), ev("QB_DECISION", { choice: "SIDESTEP" }), dodge(rusher, t, won)];
  if (won) {
    return [...head, threat7(rusher, "DELAYED", o.delayedEta ?? t + 0.5, { rollRef: dodgeLabel(rusher, t), ...(o.approach === undefined ? {} : { approach: o.approach }) }), look(rusher, t, o.returnBand ?? "LATE", { label: "return" })];
  }
  const sacks = o.sacks ?? true;
  const label = contestLabel(rusher, t);
  return [
    ...head,
    ...(o.arrived === true ? [] : [threat7(rusher, "ARRIVED", t, o.approach === undefined ? {} : { approach: o.approach })]),
    contest(rusher, t, sacks),
    hit7(rusher, t, sacks ? "SACK" : "SHED", { rollRef: label, ...(o.seen === undefined ? {} : { seen: o.seen }), ...(o.approach === undefined ? {} : { approach: o.approach }) }),
  ];
}

// --- the second half's shapes (P22, P23, P24; `engine/src/sim/feel.ts`, `hemmed.ts`, `grounding.ts`) ---------

/** The label of the hemmed-in pick and of its tick's box feel. */
export const hemmedLabel = (t: number): string => `g:play:1/movement/${tl(t)}:hemmed`;
export const boxLabel = (t: number): string => `g:play:1/movement/${tl(t)}:box`;

/** His guess of `rusher` (P22's `pocket_feel` CHECK): `miss` is E in whole percent, the band LONG, SHORT or EXACT by its sign. */
export function feelCheck(rusher: string, t: number, miss: number, o: { readonly rollRef?: string; readonly face?: number } = {}): Body {
  return ev("CHECK", {
    checkKind: "pocket_feel",
    actors: ["qb", rusher],
    roll: roll(`g:play:1/sight/${tl(t)}/${rusher}:feel`, o.face ?? 50),
    tier: "TIE",
    band: miss > 0 ? "LONG" : miss < 0 ? "SHORT" : "EXACT",
    margin: miss,
    testsAttrs: [String(registryAttr("pocketFeel"))],
    ...(o.rollRef === undefined ? {} : { rollRef: o.rollRef }),
  });
}

/** His feel for the box (P22's `box_feel` CHECK) on the hemmed-in pick's tick. */
export function boxCheck(t: number, band: "OUTSIDE" | "INSIDE"): Body {
  return ev("CHECK", { checkKind: "box_feel", actors: ["qb"], roll: roll(boxLabel(t), 20), target: 25, tier: "TIE", band, margin: band === "OUTSIDE" ? -5 : 20, testsAttrs: [String(registryAttr("pocketFeel"))] });
}

/** The hemmed-in pick (`pocket_movement` on `:hemmed`), its `rollRef` the tick's box feel when one was drawn. */
export function hemmedPick(t: number, band: "SOUND" | "RUSHED" | "PANICKED", o: { readonly boxed?: boolean } = {}): Body {
  return ev("CHECK", {
    checkKind: "pocket_movement",
    actors: ["qb"],
    roll: roll(hemmedLabel(t)),
    tier: "TIE",
    band,
    margin: 0,
    testsAttrs: [],
    ...(o.boxed === true ? { rollRef: boxLabel(t) } : {}),
  });
}

/** One drill rep of a hemmed-in DRILL (`scramble_drill` on `:drill:<receiverId>`, naming the `:hemmed` CHECK). */
export function drillRep(receiver: string, t: number): Body {
  return ev("CHECK", { checkKind: "scramble_drill", actors: [receiver], roll: roll(`g:play:1/movement/${tl(t)}:drill:${receiver}`), tier: "TIE", band: "EVEN", margin: 0, testsAttrs: [], rollRef: hemmedLabel(t) });
}

/** A wrong throwaway at the hemmed-in pick: the decision, then the POCKET_DURESS throwaway naming the pick. */
export function hemmedThrowaway(t: number): Body[] {
  return [ev("QB_DECISION", { choice: "THROWAWAY" }), ev("THROWAWAY", { cause: "POCKET_DURESS", rollRef: hemmedLabel(t), outsideTackleBox: false })];
}

/** The grounding call (under CALL): FOUL, the officials' roll, the option and the PENALTY, each naming the `:hemmed` CHECK. */
export function groundingCall(t: number, flagged: boolean): Body[] {
  const call: Body[] = [
    ev("FOUL", { kind: "INTENTIONAL_GROUNDING", player: "qb", team: "H", when: "DURING_PLAY", yardLine: 18, rollRef: hemmedLabel(t), flagged }),
    ev("CHECK", { checkKind: "official_sees", actors: [], roll: roll(`${hemmedLabel(t)}/officials`), tier: "TIE", band: flagged ? "SEEN" : "MISSED", margin: 0, testsAttrs: [], rollRef: hemmedLabel(t) }),
  ];
  if (flagged) call.push(ev("PENALTY", { kind: "INTENTIONAL_GROUNDING", player: "qb", team: "H", rollRef: hemmedLabel(t), freePlay: false, outcome: "ENFORCED" }));
  return call;
}


// --- the Orchestrator's rulings of 2026-12-16 (R1 to R7), constructed streams ---------------------------------------

/** R1: a PUSH man whose beat tick is `beat` (his threat published on that tick) and a look on him on `lookAt`. */
export function pushLookBody(beat: number, lookAt: number): Body[] {
  const publish = threat7("de1", "TRAVELLING", beat + 1.5, { approach: "PUSH" });
  return [...(beat > 0 ? [tickBody(beat)] : []), publish, tickBody(lookAt), look("de1", lookAt, "EARLY"), statusBody("CLEAN")];
}
const tickBody = (t: number): Body => ev("TICK", { tick: t });
const statusBody = (s: string): Body => ev("POCKET_STATUS", { status: s });

/** R4: one drill rep of a hemmed-in DRILL, whole (receiver and defender, a coverage rep's ratings, a band of the drill's), naming the `:hemmed` CHECK. */
export function hemmedDrillRepWhole(receiver: string, t: number): Body {
  return ev("CHECK", {
    checkKind: "scramble_drill",
    actors: [receiver, "dbx"],
    roll: roll(`g:play:1/movement/${tl(t)}:drill:${receiver}`),
    tier: "TIE",
    band: "EVEN",
    margin: 0,
    testsAttrs: [String(registryAttr("routeRunning")), String(registryAttr("manCoverage"))],
    rollRef: hemmedLabel(t),
  });
}

/** R5: step 6's contained-then-spent play with an `:alarm` pick on the clean expiry's tick 3 (`withAlarm`), the alarm's own HOLD after it. */
export function spentHoldWithAlarmBody(withAlarm: boolean): Body[] {
  return [
    ev("TICK", { tick: 1 }),
    ev("POCKET_STATUS", { status: "CLEAN" }),
    ev("TICK", { tick: 1.5 }),
    ev("POCKET_STATUS", { status: "COLLAPSING" }),
    check("pocket_movement", "g:play:1/movement/t1.5", { band: "SOUND", margin: 5 }),
    check("scramble", "g:play:1/scramble/t1.5", { band: "CONTAINED", margin: -10 }),
    ev("QB_DECISION", { choice: "HOLD", direction: "LEFT" }),
    ev("TICK", { tick: 3 }),
    ev("POCKET_STATUS", { status: "CLEAN" }),
    ...(withAlarm ? [pick("alarm", "de1", 3)] : []),
    ev("QB_DECISION", { choice: "HOLD" }),
    ev("TICK", { tick: 3.5 }),
    ev("POCKET_STATUS", { status: "CLEAN" }),
    ev("THROW", { target: "wr1", throwType: "BULLET", accuracyTier: "SUCCESS" }),
  ];
}
