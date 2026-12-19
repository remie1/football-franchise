/**
 * ADR-089 step 7: THE STEP-7 TEST BLOCKS AND THE STEP-7 RECORDER (step-7 plan §1.2, §1.3, §10.1
 * item 5), built by hand for the engine's tests.
 *
 * `SIGHT_FILED` is every first-half part on, as arm J0 carries them: registration by looks (at a
 * stand-in look target; M7 sets the real one on H0's streams before the bundle is recorded), the
 * alarm with AM-20's four tables, SIDESTEP, the slide and D15's tie, the step-up sizing, the contact
 * choice and the signs. `FEEL_FILED` is every second-half part on, by the recommended answers (one
 * rating, pocketFeel; Call it) and AM-21's filed tick reading (TO_THE_TENTH): JF's block.
 * `FEEL_TRUTH` is the guess and the box feel at the truth with no part (JFE's block, and P-18c's
 * beside an empty sight block). Each appeal is an `appealFrom` spec at AM-20's or AM-21's base, with
 * today's terms and urgency slopes where the option has them (`pocketMovement.appeal`); the values are
 * the arms' (CHOSEN in AM-20 and AM-21), which the engine checks for shape, not value.
 *
 * `S7_TUNABLES` is the step-6 test bundle on the design's shape (it needs the snap picture),
 * restamped `pocket-1.s7`: H0's tree. `S7W_TUNABLES` is shape S with the push window and no step-3
 * block, restamped `pocket-1.s7`, which plays the fixtures with no picture. `J0_TUNABLES` adds the
 * sight block and `caughtSeen` UNSEEN_IF_UNREGISTERED to `S7W_TUNABLES`, `JF_TUNABLES` the feel block,
 * and `ALL_OFF_S7_TUNABLES` is P-18c's tree (an empty sight block, the feel at the truth, SEEN kept).
 * `withStep7` adds a key to `pocket` only when given, never as `undefined`, as `withOuts` does.
 *
 * P13, P14, P15, P21, P22, P23 and P24 are lifted (granted, flags true); the one roll's P13r and P21r are
 * not, so the build refuses ONE_ROLL by name. `GRANTED_S7` grants every petition, those two included, so a
 * test reaches the blocks through `pocketRulesUnder` or `simulatePassPlayWith`. Since the lift the
 * step-7 records (a `pocket_sense` CHECK, a SLIDE_POCKET or SIDESTEP decision, a `pocket_feel` or `box_feel`
 * CHECK) are on the stream; `playS7` splits a stream into the play without them and the records beside it
 * (`Step7Play`), the shape the tests were written to before the lift, and `liftedS7` gives the stream.
 *
 * `SIGHT_LOOKS` is the registration by looks alone (arm J1's block) and `J1_TUNABLES` carries it on
 * `S7W_TUNABLES`; `SIGHT_J2` is arm J2's (FIRST_LOOK and the alarm at J2's tables), `J2_TUNABLES` on
 * H0's tree and `J2W_TUNABLES` on `S7W_TUNABLES`, and `SIGHT_J2_WON_REP` adds J2RW's `men`. `SIGHT_J3`
 * is arm J3's (SIDESTEP alone), `J3_TUNABLES` on H0's tree and `J3W_TUNABLES` on `S7W_TUNABLES`;
 * `SIGHT_J2S` is a test block with no arm (J2's with the tables' SIDESTEP rows and the sidestep), so the
 * alarm's SIDESTEP plays with no slide. `SIGHT_J4` is arm J4's (the slide alone), `J4_TUNABLES` on H0's
 * tree and `J4W_TUNABLES` on `S7W_TUNABLES`; `SIGHT_J2RW` is J2RW's own block (FIRST_LOOK, the alarm at
 * the filed tables with its men, the slide and the sidestep they name), on H0's tree and on
 * `S7W_TUNABLES`; `SIGHT_SLIDE_TIE` is a test block with no arm (the filed tables for every man, the
 * slide, the sidestep and D15's tie), and `SIGHT_LOOKS_SLIDE` the looks with the slide (slide-sooner
 * arises only under a registration that rolls, LOOKS or ONE_ROLL). `SIGHT_J5` is arm J5's (the step-up
 * sized by the drop alone,
 * `STEP_UP_SIZING_FILED`), `J5_TUNABLES` on H0's tree and `J5W_TUNABLES` on `S7W_TUNABLES`;
 * `SIGHT_LOOKS_STEP_UP` is a test block with no arm, the looks with the step-up sizing (a step-up
 * brings an unregistered THROUGH man to the next tick only under a registration that rolls, LOOKS or
 * ONE_ROLL). `SIGHT_J7` is arm J7's
 * (the rating signs alone), `J7_TUNABLES` on H0's tree and `J7W_TUNABLES` on `S7W_TUNABLES`;
 * `SIGHT_J0_BUILT` is J0's block without the signs, the tree the signs are paired against.
 * `SIGHT_ONE_ROLL` is revision 2's one roll alone (a test block, no arm) and `SIGHT_J10` arm J10's block
 * (J0's parts with the registration ONE_ROLL, plan §2.9), `J10_TUNABLES` on `S7W_TUNABLES` and
 * `J10_H0_TUNABLES` on H0's tree, each with the blocked catcher unseen when unregistered, as J0 (ruling
 * G: J10 is J0 with ONE_ROLL, and a registration that rolls takes only the unseen answer), at the
 * stand-in target `TEST_LOOK_TARGET`. `FEEL_GUESS` is arm JF1's feel block (his guess from pocketFeel
 * alone, at AM-21's filed tick reading TO_THE_TENTH and its miss sizes, the box feel at the truth; plan
 * §2.12), `FEEL_GUESS_HALF` the same at the other tick reading (AT_MOST_HALF), and `JF1_TUNABLES` J0 with
 * `FEEL_GUESS` ("J0 plus the guess alone"). A look
 * asserts that the card declared the alignment it reads (step-7 plan §2.1), and the hand-built
 * fixtures leave it out, so `withDeclaredAlignments` declares on each rusher the alignment the engine
 * resolves for him anyway: the same play.
 */
import { setAttr } from "@ff/contracts";
import type { AttrId, MatchEventEnvelope, PlayerId, PlayerState, ResultTier, RollDetail } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { PlayEventLog, boxFeelPayload, pocketFeelPayload, pocketSensePayload } from "../src/events.js";
import type { BoxFeelBand, PocketFeelBand, PocketSenseBand } from "../src/events.js";
import type { RunSide } from "../src/types.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import type { ContractPetitions } from "../src/sim/pocketRules.js";
import { rushAlignmentFor } from "../src/resolve/rushThreat.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import type {
  AlarmOption,
  AlarmTableEntry,
  AppealSpecTunables,
  ApproachTables,
  ContactChoiceTunables,
  FeelCurve,
  FeelTunables,
  FirstLookRegistration,
  HemmedTunables,
  LooksRegistration,
  OneRollRegistration,
  OutsTunables,
  SidestepTunables,
  SightTunables,
  SlideTunables,
  StepUpSizingTunables,
  Tunables,
} from "../src/tunables.js";
import { BEAT_CLOCK_WITH_WINDOW, S3L_TUNABLES } from "./pocketTunables.js";
import { CONTACT_FILED, MOTION_FILED, withStep4 } from "./step4Fixtures.js";
import { CLEAN_POCKET_FILED, restampS5, withCleanPocket } from "./step5Fixtures.js";
import { GRANTED_S6, OUTS_FILED, S6L_TUNABLES, S6S_TUNABLES, S6_TUNABLES, withOuts } from "./step6Fixtures.js";

/** An `appealFrom` spec: `base`, each `[attr, divisor]` term, then `perUrgencyStep` times the urgency. */
export function appeal(base: number, terms: readonly (readonly [string, number])[], perUrgencyStep: number): AppealSpecTunables {
  return Object.freeze({ base, terms: Object.freeze(terms.map(([attr, divisor]) => Object.freeze({ attr, divisor }))), perUrgencyStep });
}

/** Today's terms and slopes (`pocketMovement.appeal`): HOLD is today's stand-in, STEP_UP and ESCAPE today's. */
const HOLD_TERMS = [["poise", 2], ["pocketPatience", 2]] as const;
const STEP_UP_TERMS = [["awareness", 3], ["pocketPatience", 3]] as const;
const ESCAPE_TERMS = [["mobility", 1.5], ["improvisation", 1.5]] as const;
const hold = (base: number): AppealSpecTunables => appeal(base, HOLD_TERMS, -6);
const stepUp = (base: number): AppealSpecTunables => appeal(base, STEP_UP_TERMS, -2);
const escape = (base: number): AppealSpecTunables => appeal(base, ESCAPE_TERMS, 5);
/** SLIDE_POCKET: no rating term and STEP_UP's slope; SIDESTEP: no rating term and a slope of 0 (AM-20). */
const slidePocket = (base: number): AppealSpecTunables => appeal(base, [], -2);
const sidestepAppeal = (base: number): AppealSpecTunables => appeal(base, [], 0);
const row = (option: AlarmOption, spec: AppealSpecTunables): AlarmTableEntry => Object.freeze({ option, appeal: spec });

/** AM-20 `approachTables` (ADR-089:822-827): each approach's options in the written order, at the table's bases. */
export const ALARM_TABLES_FILED: ApproachTables = Object.freeze({
  PUSH: Object.freeze([row("HOLD", hold(60)), row("SLIDE_POCKET", slidePocket(45)), row("ESCAPE", escape(20))]),
  ARC: Object.freeze([row("STEP_UP", stepUp(60)), row("HOLD", hold(45)), row("ESCAPE", escape(25)), row("SIDESTEP", sidestepAppeal(40))]),
  THROUGH: Object.freeze([row("SLIDE_POCKET", slidePocket(60)), row("ESCAPE", escape(40)), row("SIDESTEP", sidestepAppeal(40)), row("HOLD", hold(30))]),
  FREE: Object.freeze([row("SIDESTEP", sidestepAppeal(60)), row("ESCAPE", escape(45)), row("HOLD", hold(30))]),
});

/** Arm J2's tables: the filed ones without SLIDE_POCKET and SIDESTEP (plan §2.3). */
export const ALARM_TABLES_J2: ApproachTables = Object.freeze({
  PUSH: Object.freeze(ALARM_TABLES_FILED.PUSH.filter((r) => r.option !== "SLIDE_POCKET" && r.option !== "SIDESTEP")),
  ARC: Object.freeze(ALARM_TABLES_FILED.ARC.filter((r) => r.option !== "SLIDE_POCKET" && r.option !== "SIDESTEP")),
  THROUGH: Object.freeze(ALARM_TABLES_FILED.THROUGH.filter((r) => r.option !== "SLIDE_POCKET" && r.option !== "SIDESTEP")),
  FREE: Object.freeze(ALARM_TABLES_FILED.FREE.filter((r) => r.option !== "SLIDE_POCKET" && r.option !== "SIDESTEP")),
});

/**
 * The filed tables without SLIDE_POCKET (a test block, no arm; plan §2.4): the alarm's SIDESTEP rows (ARC's
 * with the climb lane shut, THROUGH's, FREE's) play before the slide lands (2.5).
 */
export const ALARM_TABLES_J2S: ApproachTables = Object.freeze({
  PUSH: Object.freeze(ALARM_TABLES_FILED.PUSH.filter((r) => r.option !== "SLIDE_POCKET")),
  ARC: Object.freeze(ALARM_TABLES_FILED.ARC.filter((r) => r.option !== "SLIDE_POCKET")),
  THROUGH: Object.freeze(ALARM_TABLES_FILED.THROUGH.filter((r) => r.option !== "SLIDE_POCKET")),
  FREE: Object.freeze(ALARM_TABLES_FILED.FREE.filter((r) => r.option !== "SLIDE_POCKET")),
});

/** A stand-in look target for the tests, not M7's (K.16 records the real one before the bundle is recorded). */
export const TEST_LOOK_TARGET = 36;

/** Registration by looks, every look leaf at AM-4's value, the recommended readings (arm J1, and J0's). */
export const LOOKS_FILED: LooksRegistration = Object.freeze({
  kind: "LOOKS",
  target: TEST_LOOK_TARGET,
  fromTerm: Object.freeze({ FRONT: 20, SIDE: 0, BEHIND: -30 }),
  traitBonus: 10,
  closeness: Object.freeze({ perStep: 2, steps: 10, gridTenths: 5 }),
  latePenalty: Object.freeze({ readCapacityDelta: -1 }),
  never: "NO_CHOICE",
  readPenalty: "PHYSICAL",
  seen: "FROM_SIGHT",
});

/** Arm J2's registration, "alarm alone": nothing beside its kind. */
export const FIRST_LOOK: FirstLookRegistration = Object.freeze({ kind: "FIRST_LOOK" });

/** Arm J10's registration: revision 2's one roll, at a stand-in target. */
export const ONE_ROLL_FILED: OneRollRegistration = Object.freeze({ kind: "ONE_ROLL", target: TEST_LOOK_TARGET, lateFloor: -30 });

/** AM-20 `sidestep`: its window, boundary and delay, and its own appeal where no table applies (base 40, slope 0). */
export const SIDESTEP_FILED: SidestepTunables = Object.freeze({
  windowSeconds: 1.0,
  boundary: 5,
  delayBaseSeconds: 0.5,
  speedPivot: 50,
  speedDivisor: 50,
  appeal: sidestepAppeal(40),
});

/** AM-20 `slide`: its two delays, slide-sooner's tick, and its own appeal where no table applies (base 55, slope -2). */
export const SLIDE_FILED: SlideTunables = Object.freeze({ throughDelaySeconds: 0.5, pushDelaySeconds: 1.0, soonerTicks: 1, appeal: slidePocket(55) });

/** AM-20 `contactChoice`: FIGHT at base 40 with strength and agility at a divisor of 5, slope 0, plus 10 against a PUSH or BLOCKED man. */
export const CONTACT_CHOICE_FILED: ContactChoiceTunables = Object.freeze({
  fight: appeal(40, [["strength", 5], ["agility", 5]], 0),
  pushOrBlockedBonus: 10,
});

/** AM-20 `stepUp`: the step-up's delay sized by the drop at 7 yards a second, with the walk ARC_OR_EDGE_NOT_THROUGH. */
export const STEP_UP_SIZING_FILED: StepUpSizingTunables = Object.freeze({ yardsPerSecond: 7, walk: "ARC_OR_EDGE_NOT_THROUGH" });

/** Every first-half part on: J0's block. */
export const SIGHT_FILED: SightTunables = Object.freeze({
  registration: LOOKS_FILED,
  alarm: Object.freeze({ tables: ALARM_TABLES_FILED }),
  sidestep: SIDESTEP_FILED,
  slide: SLIDE_FILED,
  tieBreak: "SLIDE_SIDE_THEN_FIRST_READ",
  stepUpSizing: STEP_UP_SIZING_FILED,
  contactChoice: CONTACT_CHOICE_FILED,
  signs: Object.freeze({ poiseOffHold: true }),
});

/**
 * AM-21 `hemmed`: feeling outside, THROWAWAY 68 + decisionMaking/4, LANE 55 + pocketFeel/2, DRILL
 * 38 + decisionMaking/4; feeling inside, DRILL 55 + decisionMaking/2, LANE 55 + pocketFeel/2, FORCE
 * 35 + discipline/-2. The pick is at urgency 0, so each slope is 0 here.
 */
export const HEMMED_FILED: HemmedTunables = Object.freeze({
  outside: Object.freeze([appeal(68, [["decisionMaking", 4]], 0), appeal(55, [["pocketFeel", 2]], 0), appeal(38, [["decisionMaking", 4]], 0)]),
  inside: Object.freeze([appeal(55, [["decisionMaking", 2]], 0), appeal(55, [["pocketFeel", 2]], 0), appeal(35, [["discipline", -2]], 0)]),
  forceTargetRaise: 10,
  drill: "POCKET_BUMP",
});

/** AM-21's sizes by pocketFeel: 0.33 at 30, 0.25 at 50, 0.10 at 70. */
export const FEEL_CURVE: FeelCurve = Object.freeze({ at30: 0.33, at50: 0.25, at70: 0.1 } as const);

/** Every second-half part on, by the recommended answers and AM-21's filed tick reading: JF's block. */
export const FEEL_FILED: FeelTunables = Object.freeze({
  guess: "POCKET_FEEL",
  guessTick: "TO_THE_TENTH",
  missSize: FEEL_CURVE,
  boxFeel: "FEEL",
  boxRating: "POCKET_FEEL",
  boxChance: FEEL_CURVE,
  hemmed: HEMMED_FILED,
  grounding: "CALL",
});

/** The guess and the box feel at the truth, no part: JFE's block (and P-18c's). */
export const FEEL_TRUTH: FeelTunables = Object.freeze({ guess: "TRUTH", boxFeel: "TRUTH" });

/** Arm JF1's block (plan §2.12): his guess from pocketFeel alone, at AM-21's filed tick reading and miss sizes, the box feel at the truth. */
export const FEEL_GUESS: FeelTunables = Object.freeze({ guess: "POCKET_FEEL", guessTick: "TO_THE_TENTH", missSize: FEEL_CURVE, boxFeel: "TRUTH" });

/** `FEEL_GUESS` at the other tick reading, "at most half a second" (AT_MOST_HALF; plan §2.12): a test block, no arm. */
export const FEEL_GUESS_HALF: FeelTunables = Object.freeze({ ...FEEL_GUESS, guessTick: "AT_MOST_HALF" });

/** Step 6's filed block with the blocked catcher unseen when unregistered, as J0 carries it. */
export const OUTS_UNSEEN: OutsTunables = Object.freeze({ ...OUTS_FILED, caughtSeen: "UNSEEN_IF_UNREGISTERED" });

/** `base` with `pocket.sight` and `pocket.feel` set when given (never as `undefined`). Nothing is checked here (refusal tests cast at the call site). */
export function withStep7(base: Tunables, blocks: { readonly sight?: unknown; readonly feel?: unknown }): Tunables {
  return {
    ...base,
    pocket: {
      ...base.pocket,
      ...(blocks.sight === undefined ? {} : { sight: blocks.sight as SightTunables }),
      ...(blocks.feel === undefined ? {} : { feel: blocks.feel as FeelTunables }),
    },
  };
}

/**
 * `base` with the pocketAwareness trait's budget term at 0 s: the budget a tree with the LOOKS or
 * ONE_ROLL registration plays (2.8 and ruling E, the trait counted once: its +10 is in every look, or in
 * the one roll, instead), so a tree without the registration can be paired with one with it, budget for
 * budget, for a passer who holds the trait (the fixtures' qb1 does).
 */
export function withoutTraitBudget(base: Tunables): Tunables {
  // The tunables' type holds the literal 0.5 (they are `as const`); 0 is a test value, hence the cast.
  return { ...base, qb: { ...base.qb, pressureSensing: { ...base.qb.pressureSensing, pocketAwarenessBudgetSeconds: 0 } } } as unknown as Tunables;
}

/**
 * `base` with the pocketAwareness trait's budget term added to the budget's base seconds (a test value):
 * under a registration that rolls (LOOKS or ONE_ROLL; 2.8 and ruling E, the term left out) a passer who
 * holds the trait (the fixtures' qb1 does) then stands in the pocket as long as he did before 2.8, for
 * the tests whose rare plays were measured then (slide-sooner, pocketSlide.test.ts and P-18's wired
 * test, each on a LOOKS tree).
 */
export function withTraitSecondsBack(base: Tunables): Tunables {
  const baseSeconds = base.qb.timeBudget.baseSeconds + base.qb.pressureSensing.pocketAwarenessBudgetSeconds;
  // The tunables' type holds the literal 2.5 (they are `as const`); the sum is a test value, hence the cast.
  return { ...base, qb: { ...base.qb, timeBudget: { ...base.qb.timeBudget, baseSeconds } } } as unknown as Tunables;
}

/** `state` with its quarterback's ratings changed (test values), each by its registry id. */
export function withQbRatings(state: MatchGameState, values: Partial<Readonly<Record<keyof typeof ATTR, number>>>): MatchGameState {
  const id = String(state.quarterback);
  const qb = state.players[id];
  if (qb === undefined) throw new Error("withQbRatings: the state has no quarterback");
  let map = qb.attributes.values;
  for (const [key, value] of Object.entries(values) as [keyof typeof ATTR, number][]) map = setAttr(map, ATTR[key], value);
  const players: Record<string, PlayerState> = { ...state.players, [id]: { ...qb, attributes: { ...qb.attributes, values: map } } };
  return { ...state, players };
}

/** `base` with its beat clock given the push window (step 1's, PUSH 1 to 14 for 1.0 s). */
export function withPushWindow(base: Tunables): Tunables {
  return { ...base, passRush: { ...base.passRush, beatClock: BEAT_CLOCK_WITH_WINDOW } };
}

/** H0's tree on the design's shape (the s3 bundle with every later block, the filed outs block), restamped `pocket-1.s7`. Needs the picture. */
export const S7_TUNABLES: Tunables = restampS5(S6_TUNABLES, "fnv1a:7f700001", "pocket-1.s7");
/** Shape S with the push window, both step-4 blocks, the clean-pocket block and the filed outs block, restamped `pocket-1.s7` (no picture needed). */
export const S7W_TUNABLES: Tunables = restampS5(withPushWindow(S6S_TUNABLES), "fnv1a:7f700002", "pocket-1.s7");
/** Arm J1's block: the registration by looks, every reader leaf at its recommended reading, and no other part. */
export const SIGHT_LOOKS: SightTunables = Object.freeze({ registration: LOOKS_FILED });
/** J1 on `S7W_TUNABLES`: the looks alone, and the blocked catcher unseen when unregistered (a tree with looks needs it). */
export const J1_TUNABLES: Tunables = withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_LOOKS });
/** J0 on `S7W_TUNABLES`: the sight block, every part on, and the blocked catcher unseen when unregistered. */
export const J0_TUNABLES: Tunables = withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
/** JF on `S7W_TUNABLES`: J0 plus the feel block, every part on. */
export const JF_TUNABLES: Tunables = withStep7(J0_TUNABLES, { feel: FEEL_FILED });
/** JF1 on `S7W_TUNABLES` (plan §2.12): J0 plus his guess alone (`FEEL_GUESS`). */
export const JF1_TUNABLES: Tunables = withStep7(J0_TUNABLES, { feel: FEEL_GUESS });
/** P-18c's tree: an empty sight block, the feel at the truth, step 6's SEEN kept. */
export const ALL_OFF_S7_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: {}, feel: FEEL_TRUTH });
/** Arm J2's block ("alarm alone", plan §2.3): FIRST_LOOK and the alarm at J2's tables, every man and no other part. */
export const SIGHT_J2: SightTunables = Object.freeze({ registration: FIRST_LOOK, alarm: Object.freeze({ tables: ALARM_TABLES_J2 }) });
/** J2 on H0's tree (`S7_TUNABLES`, PER_RUSHER forcing; needs the picture): SEEN kept, as J2 carries no registration that rolls. */
export const J2_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J2 });
/** J2's block on `S7W_TUNABLES` (shape S with the push window, no picture): the bull rusher's alarm at his window. */
export const J2W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J2 });
/**
 * J2's block with J2RW's leaf, `men: WON_REP`, at J2's tables (plan §2.3, "Its test"): its men tested on
 * J2's tables, as they were before the slide landed; J2RW's own block is `SIGHT_J2RW` (2.5).
 */
export const SIGHT_J2_WON_REP: SightTunables = Object.freeze({ registration: FIRST_LOOK, alarm: Object.freeze({ tables: ALARM_TABLES_J2, men: "WON_REP" as const }) });
/**
 * Arm J3's block ("SIDESTEP alone", plan §2.4): the sidestep and no other part. With no registration every
 * man is registered by his first look's moment, EARLY when it comes more than half a second out.
 */
export const SIGHT_J3: SightTunables = Object.freeze({ sidestep: SIDESTEP_FILED });
/** J3 on H0's tree (`S7_TUNABLES`, PER_RUSHER forcing; needs the picture): SEEN kept, as J3 carries no registration that rolls. */
export const J3_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J3 });
/** J3's block on `S7W_TUNABLES` (shape S with the push window, no picture). */
export const J3W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J3 });
/** A test block, no arm: J2's registration and alarm at `ALARM_TABLES_J2S`, with the sidestep their SIDESTEP rows need. */
export const SIGHT_J2S: SightTunables = Object.freeze({ registration: FIRST_LOOK, alarm: Object.freeze({ tables: ALARM_TABLES_J2S }), sidestep: SIDESTEP_FILED });
/** `SIGHT_J2S` on H0's tree (needs the picture). */
export const J2S_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J2S });
/** `SIGHT_J2S` on `S7W_TUNABLES` (no picture). */
export const J2SW_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J2S });
/** Arm J4's block ("slide alone", plan §2.5): the slide and no other part. */
export const SIGHT_J4: SightTunables = Object.freeze({ slide: SLIDE_FILED });
/** J4 on H0's tree (`S7_TUNABLES`, PER_RUSHER forcing; needs the picture): SEEN kept, as J4 carries no registration that rolls. */
export const J4_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J4 });
/** J4's block on `S7W_TUNABLES` (shape S with the push window, no picture). */
export const J4W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J4 });
/** J2RW's own block (plans §2.3 to §2.5): FIRST_LOOK, the alarm at the filed tables with its men WON_REP, and the slide and the sidestep they name. */
export const SIGHT_J2RW: SightTunables = Object.freeze({
  registration: FIRST_LOOK,
  alarm: Object.freeze({ tables: ALARM_TABLES_FILED, men: "WON_REP" as const }),
  sidestep: SIDESTEP_FILED,
  slide: SLIDE_FILED,
});
/** J2RW on H0's tree (needs the picture). */
export const J2RW_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J2RW });
/** J2RW's block on `S7W_TUNABLES` (no picture): the bull rusher's alarm at his window, before his beat. */
export const J2RWW_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J2RW });
/** A test block, no arm: FIRST_LOOK, the alarm at the filed tables for every man, the slide, the sidestep and D15's tie. */
export const SIGHT_SLIDE_TIE: SightTunables = Object.freeze({
  registration: FIRST_LOOK,
  alarm: Object.freeze({ tables: ALARM_TABLES_FILED }),
  sidestep: SIDESTEP_FILED,
  slide: SLIDE_FILED,
  tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" as const,
});
/** A test block, no arm: the registration by looks and the slide, so a slide can bring on a man no look has registered. */
export const SIGHT_LOOKS_SLIDE: SightTunables = Object.freeze({ registration: LOOKS_FILED, slide: SLIDE_FILED });
/** Arm J5's block: the step-up sized by the drop, alone. */
export const SIGHT_J5: SightTunables = Object.freeze({ stepUpSizing: STEP_UP_SIZING_FILED });
/** J5 on H0's tree (the step-up sized by the drop alone). Needs the picture. */
export const J5_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J5 });
/** J5's block on `S7W_TUNABLES`. */
export const J5W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J5 });
/** A test block, no arm: the registration by looks and the step-up sizing, so a step-up can meet a THROUGH man no look has registered. */
export const SIGHT_LOOKS_STEP_UP: SightTunables = Object.freeze({ registration: LOOKS_FILED, stepUpSizing: STEP_UP_SIZING_FILED });
/** Arm J6's block: the ranked contact choice, alone. */
export const SIGHT_J6: SightTunables = Object.freeze({ contactChoice: CONTACT_CHOICE_FILED });
/** J6 on H0's tree (the contact choice alone). Needs the picture. */
export const J6_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J6 });
/** J6's block on `S7W_TUNABLES`. */
export const J6W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J6 });
/** Arm J7's block: the rating signs, alone (poise leaves HOLD's appeal). */
export const SIGHT_J7: SightTunables = Object.freeze({ signs: Object.freeze({ poiseOffHold: true as const }) });
/** J7 on H0's tree (the signs alone). Needs the picture. */
export const J7_TUNABLES: Tunables = withStep7(S7_TUNABLES, { sight: SIGHT_J7 });
/** J7's block on `S7W_TUNABLES`. */
export const J7W_TUNABLES: Tunables = withStep7(S7W_TUNABLES, { sight: SIGHT_J7 });
/**
 * A test block, no arm: J0's block without the signs (2.8), every other first-half part: the contact
 * choice meets the looks (a NEVER man has no choice), the alarm's tables (SIDESTEP at its table base),
 * the sidestep, the slide with D15's tie and the step-up sizing. Since 2.8 J0 itself plays; this block
 * is the tree the signs are paired against. On a tree with `pocket.outs.caughtSeen`
 * UNSEEN_IF_UNREGISTERED, as the looks need.
 */
export const SIGHT_J0_BUILT: SightTunables = Object.freeze({
  registration: LOOKS_FILED,
  alarm: Object.freeze({ tables: ALARM_TABLES_FILED }),
  sidestep: SIDESTEP_FILED,
  slide: SLIDE_FILED,
  tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" as const,
  stepUpSizing: STEP_UP_SIZING_FILED,
  contactChoice: CONTACT_CHOICE_FILED,
});
/** `SIGHT_J0_BUILT` without the contact choice: the tree the choice is paired against. */
export const SIGHT_J0_BUILT_NO_CHOICE: SightTunables = Object.freeze({
  registration: LOOKS_FILED,
  alarm: Object.freeze({ tables: ALARM_TABLES_FILED }),
  sidestep: SIDESTEP_FILED,
  slide: SLIDE_FILED,
  tieBreak: "SLIDE_SIDE_THEN_FIRST_READ" as const,
  stepUpSizing: STEP_UP_SIZING_FILED,
});

/** A test block, no arm: revision 2's one roll alone (plan §2.9), no other part. */
export const SIGHT_ONE_ROLL: SightTunables = Object.freeze({ registration: ONE_ROLL_FILED });
/** Arm J10's block (plan §2.9): J0's parts with the registration ONE_ROLL, at the stand-in target. */
export const SIGHT_J10: SightTunables = Object.freeze({ ...SIGHT_FILED, registration: ONE_ROLL_FILED });
/** J10 on `S7W_TUNABLES` (no picture): J0 with ONE_ROLL, the blocked catcher unseen when unregistered as on J0 (ruling G). */
export const J10_TUNABLES: Tunables = withStep7(withOuts(S7W_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 });
/** J10 on H0's tree (`S7_TUNABLES`; needs the picture): the free-run block's clock and the late blocks, on J0's outs block (ruling G). */
export const J10_H0_TUNABLES: Tunables = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 });

/** Every petition granted, step 7's P13, P14, P15, P22, P23 and P24 and the one roll's P13r and P21r (ruling F) included (and step 6's P21). */
export const GRANTED_S7: ContractPetitions = Object.freeze({ ...GRANTED_S6, P13: true, P14: true, P15: true, P22: true, P23: true, P24: true, P13r: true, P21r: true, P26: true, P27: true, P28A: true, P28B: true, P28C: true });

/** The step-7 record payloads, as the stand-in types wrote it before the lift (test only; the stream's `CheckPayload` is wider). */
export interface PocketSensePayload {
  readonly checkKind: "pocket_sense";
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly target: number;
  readonly band: PocketSenseBand;
}

export interface PocketFeelPayload {
  readonly checkKind: "pocket_feel";
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly band: PocketFeelBand;
  readonly rollRef?: string;
}

export interface BoxFeelPayload {
  readonly checkKind: "box_feel";
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly target: number;
  readonly band: BoxFeelBand;
}

export interface QbDecisionRecordS7 {
  readonly choice: Step7Choice;
  readonly target?: PlayerId;
  readonly tier?: ResultTier;
  readonly direction?: RunSide;
}


/** The choices P14 and P15 add. */
export type Step7Choice = "SLIDE_POCKET" | "SIDESTEP";

/** One step-7 record of a stream (a look, a guess, a feel for the box, a slide or a sidestep), with where it stands in the play without its records. */
export type Step7Record =
  | { readonly kind: "pocketSense"; readonly payload: PocketSensePayload; readonly at: Step7Position }
  | { readonly kind: "decision"; readonly payload: QbDecisionRecordS7; readonly at: Step7Position }
  | { readonly kind: "pocketFeel"; readonly payload: PocketFeelPayload; readonly at: Step7Position }
  | { readonly kind: "boxFeel"; readonly payload: BoxFeelPayload; readonly at: Step7Position };

/**
 * Where a step-7 record stands: the `seq` of the event after it in the play without its records (what a
 * record's position was when the log kept the records off the stream, before the lift), and its tick.
 */
export interface Step7Position {
  readonly seq: number;
  readonly tick: number | undefined;
}

/** One pass play under step 7's petitions: the stream split into the play without its step-7 records and the records beside it. */
export interface Step7Play {
  /** The stream with every step-7 record taken out and the seqs numbered again from the play's first (the play as it stood before the lift). */
  readonly events: readonly MatchEventEnvelope[];
  /** The step-7 records, in order, each with the `seq` of the event after it in `events`. */
  readonly records: readonly Step7Record[];
  /** The stream as played, records in place (`liftedS7`). */
  readonly stream: readonly MatchEventEnvelope[];
}

function s7RecordOf(e: MatchEventEnvelope): Omit<Step7Record, "at"> | undefined {
  // The stream's payload type is the CHECK union's wide one; each kind's payload is the narrow shape its type names (the emissions' own).
  const ev = e.event;
  if (ev.type === "QB_DECISION" && (ev.payload.choice === "SLIDE_POCKET" || ev.payload.choice === "SIDESTEP")) return { kind: "decision", payload: ev.payload as QbDecisionRecordS7 };
  if (ev.type !== "CHECK") return undefined;
  const kind = ev.payload.checkKind;
  if (kind === "pocket_sense") return { kind: "pocketSense", payload: ev.payload as unknown as PocketSensePayload };
  if (kind === "pocket_feel") return { kind: "pocketFeel", payload: ev.payload as unknown as PocketFeelPayload };
  if (kind === "box_feel") return { kind: "boxFeel", payload: ev.payload as unknown as BoxFeelPayload };
  return undefined;
}

/** Splits a played stream into `Step7Play`'s parts. */
export function splitS7(stream: readonly MatchEventEnvelope[]): Step7Play {
  const first = stream[0]?.seq ?? 0;
  const events: MatchEventEnvelope[] = [];
  const records: Step7Record[] = [];
  for (const e of stream) {
    const r = s7RecordOf(e);
    if (r === undefined) {
      events.push({ ...e, seq: first + events.length });
    } else {
      records.push({ ...r, at: { seq: first + events.length, tick: (e.event as { readonly tick?: number }).tick } } as Step7Record);
    }
  }
  return { events, records, stream };
}

/** What a harness wants told as a log writes a step-7 record (the moment a recorder was told, before the lift). */
export interface Step7Hooks {
  readonly pocketSense?: (payload: PocketSensePayload, at: Step7Position) => void;
  readonly decision?: (payload: QbDecisionRecordS7, at: Step7Position) => void;
  readonly pocketFeel?: (payload: PocketFeelPayload, at: Step7Position) => void;
  readonly boxFeel?: (payload: BoxFeelPayload, at: Step7Position) => void;
}

/**
 * Test only: wraps the log's four writers so a harness is told, right after each step-7 record goes on
 * the stream, what the record is and where it stands in the play without its records (`at.seq` as before the lift).
 * Returns the function that puts the writers back; call it in a `finally`. The log keeps its own bytes.
 */
export function hookStep7(hooks: Step7Hooks): () => void {
  const proto = PlayEventLog.prototype as unknown as Record<string, (...a: unknown[]) => void> & { seq: number; tick: number | undefined };
  const originals = { qbDecision: proto["qbDecision"]!, pocketSense: proto["pocketSense"]!, pocketFeel: proto["pocketFeel"]!, boxFeel: proto["boxFeel"]! };
  const written = new WeakMap<object, number>();
  const wrap = (name: keyof typeof originals, tell: (self: { seq: number; tick: number | undefined }, args: unknown[], at: Step7Position) => void, when: (args: unknown[]) => boolean): void => {
    proto[name] = function (this: { seq: number; tick: number | undefined }, ...args: unknown[]): void {
      const before = this.seq;
      originals[name]!.apply(this, args);
      if (!when(args)) return;
      const n = written.get(this) ?? 0;
      written.set(this, n + 1);
      tell(this, args, { seq: before - n, tick: this.tick });
    };
  };
  wrap("qbDecision", (_s, a, at) => {
    const choice = a[0] as Step7Choice;
    const o = (a[1] ?? {}) as { target?: PlayerId; tier?: ResultTier; direction?: RunSide };
    hooks.decision?.({ choice, ...(o.target === undefined ? {} : { target: o.target }), ...(o.tier === undefined ? {} : { tier: o.tier }), ...(o.direction === undefined ? {} : { direction: o.direction }) }, at);
  }, (a) => a[0] === "SLIDE_POCKET" || a[0] === "SIDESTEP");
  wrap("pocketSense", (_s, a, at) => hooks.pocketSense?.(pocketSensePayload(a[0] as never) as unknown as PocketSensePayload, at), () => true);
  wrap("pocketFeel", (_s, a, at) => hooks.pocketFeel?.(pocketFeelPayload(a[0] as never) as unknown as PocketFeelPayload, at), () => true);
  wrap("boxFeel", (_s, a, at) => hooks.boxFeel?.(boxFeelPayload(a[0] as never) as unknown as BoxFeelPayload, at), () => true);
  return () => {
    for (const [k, v] of Object.entries(originals)) proto[k] = v;
  };
}

/** One pass play through the seam (`simulatePassPlayWith`) under the given petitions (every one by default), its stream split. */
export function playS7(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables, petitions: ContractPetitions = GRANTED_S7): Step7Play {
  return splitS7(simulatePassPlayWith(state, calls, seed, tunables, { petitions }).events);
}

/** The play's stream as played: the step-7 records are on it since the lift, each just before the event it stood before. */
export function liftedS7(play: Step7Play): MatchEventEnvelope[] {
  return [...play.stream];
}

/**
 * `calls` with every rusher's alignment declared, on the played rush and the shown rush alike: each
 * the one the engine resolves for him when the card leaves it out (`rushAlignmentFor`), so the play
 * is the same play, and the shown rush keeps its identity with the played one when it had it. Draw
 * any picture before this (a picture places an undeclared lineman by its own rule).
 */
export function withDeclaredAlignments(state: Pick<MatchGameState, "players">, calls: PlayCalls, tunables: Tunables): PlayCalls {
  const declared = <R extends PlayCalls["defense"]["shownRush"][number]>(r: R): R => {
    const player = state.players[String(r.rusher)];
    if (player === undefined) throw new Error(`fixture: no player ${String(r.rusher)}`);
    return { ...r, alignment: rushAlignmentFor(tunables, player.bio.position, r.alignment) };
  };
  const rush = calls.defense.rush.map(declared);
  const shownRush = calls.defense.shownRush === calls.defense.rush ? rush : calls.defense.shownRush.map(declared);
  return { ...calls, defense: { ...calls.defense, rush, shownRush } };
}

// --- shape L (ADR-089 step 7 on the gradual clock; `l-design.md`) ----------------------------------------

/** `GRANTED_S7` with the L seam given: the sight and feel blocks may be read on shape L (`STEP7_ON_L_BUILT`'s test grant). */
export const GRANTED_S7_L: ContractPetitions = Object.freeze({ ...GRANTED_S7, STEP7_ON_L: true });

/** Shape L (R 5) with both step-4 blocks, the clean-pocket block and the filed outs block, restamped `pocket-1.s7` (no picture needed). */
export const S7LW_TUNABLES: Tunables = restampS5(S6L_TUNABLES, "fnv1a:7f700003", "pocket-1.s7");
/** J0's sight block (every first-half part, the registration by looks) on shape L. */
export const J0L_TUNABLES: Tunables = withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
/** J0 plus the guess alone (JF1) on shape L: its `:feel` CHECK is the registration's trace. */
export const JF1L_TUNABLES: Tunables = withStep7(J0L_TUNABLES, { feel: FEEL_GUESS });
/** JF (every part of both halves) on shape L. */
export const JFL_TUNABLES: Tunables = withStep7(J0L_TUNABLES, { feel: FEEL_FILED });
/** J10's block (the registration ONE_ROLL) on shape L, J0's other parts and outs. */
export const J10L_TUNABLES: Tunables = withStep7(withOuts(S7LW_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_J10 });
/** P-18c's all-off tree (an empty sight block, the feel at the truth) on shape L. */
export const ALL_OFF_S7L_TUNABLES: Tunables = withStep7(S7LW_TUNABLES, { sight: {}, feel: FEEL_TRUTH });
/** One pass play on shape L through the seam, every petition and the L grant given. */
export function playS7L(state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables): Step7Play {
  return playS7(state, calls, seed, tunables, GRANTED_S7_L);
}

/**
 * H0's tree on shape L (the s3 bundle on the gradual clock with both step-4 blocks, the clean-pocket block and the
 * filed outs block), restamped `pocket-1.s7`: the free-run block and the late block play. Needs the snap picture.
 */
export const S7L_TUNABLES: Tunables = restampS5(
  withOuts(withCleanPocket(restampS5(withStep4(restampS5(S3L_TUNABLES, "fnv1a:7e000007", "pocket-1.s4"), { contact: CONTACT_FILED, motion: MOTION_FILED }), "fnv1a:7f5a0004"), CLEAN_POCKET_FILED), OUTS_FILED),
  "fnv1a:7f700004",
  "pocket-1.s7",
);
/** J0's sight block on H0's tree on shape L (needs the picture). */
export const J0LH_TUNABLES: Tunables = withStep7(withOuts(S7L_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
/** JF on H0's tree on shape L (needs the picture). */
export const JFLH_TUNABLES: Tunables = withStep7(J0LH_TUNABLES, { feel: FEEL_FILED });
