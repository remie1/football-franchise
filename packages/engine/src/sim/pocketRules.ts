/**
 * ADR-089 step 1 — THE SWITCH, READ ONCE A PLAY (plan §4).
 *
 * "A bundle is a tunables overlay plus the switch set; the engine entry point takes it"
 * (ADR-089 §9). So the switch rides in the `Tunables` value the entry points already take, and
 * no entry point, parameter or barrel name is added: `simulatePassPlay` calls `pocketRulesOf`
 * once, before a single die is thrown, and every new branch of the play reads the answer.
 *
 * Only closed sets are accepted:
 *  - no `pocket-1` block and no stamp: `LEGACY`, today's game, byte for byte;
 *  - `passRush.repClock` with `passRush.approach`, and a stamp: the block clock, shape L, the gradual clock.
 * Anything else is refused with a `PocketRulesError`: a clock without the approach card or the card
 * without a clock; a block without a stamp or a stamp without a block; a stamp whose name is not a
 * `pocket-1` name (`legacy` is never stamped); a stamp without its overlay digest; a dial no clock can
 * run on. Tunables that name the deleted sudden block clock are refused first
 * (`assertNoDeletedBlockClock`).
 *
 * The stamp is COPIED onto `PLAY_START` as `{ name, overlayDigest }` (`rules` below), so no
 * extra run-time key of the caller's object can ride into the stream. The engine computes no
 * digest: the caller (calibration) stamps the bundle with the digest of the dials it built, and
 * the engine publishes what it was given.
 *
 * ADR-089 step 2 (plan §1.8) adds one block, `pocket.forcing`, read here once a play with the
 * rest: absent is step 1's forcing rule (`STEP_1`, the status's `pocket.forcesDecision`, under
 * `legacy` and under every `pocket-1.s1` bundle); `{ rule: "PER_RUSHER" }` is must act per rusher
 * (§4.3); `{ rule: "COUNTER_LESS_SEEN" }` is the narrower counter rule (§4.3, information only).
 * It rides only on a stamped bundle with a block clock: a forcing block alone, without a stamp or
 * without a clock, is refused, never ignored, and so is a rule outside the closed set. Under
 * `PER_RUSHER` the threat part reads `arrival.collapsingWithinSeconds` (D32), so that horizon must
 * be a finite number of 0 or more, and `arrival.immediateWithinSeconds` may not lie above it (an
 * IMMEDIATE floor from an arrival that would not force). `PLAY_START.rules` keeps its two keys:
 * the forcing rule is named by the overlay digest, not by a new key.
 *
 * ADR-089 step 3 (plan §2.1) adds three blocks, each optional and each riding only on a stamped
 * bundle with a block clock, as the forcing block does: `blitzPickup.freeRun` (the free-run clock,
 * D18 and D22, its reading, by-origin narrowing, AM-2's held references and the picture dial),
 * `blitzPickup.lateBlock` (the late, weak block for touched men, `t_e` and `w`) and
 * `pocket.climbLane` (`FRONT`). Under `legacy` (no block clock) each is refused, never ignored. The
 * late block runs on the block clock now that petition P17's doc text is in contracts (refused there
 * only when a test withholds P17); reading C runs no late block and reading A needs one.
 * `threatGeometry` (the gate on publishing the threats' `distanceYards` and `closingSpeed`) is true
 * only with a free-run block AND petition P5 in contracts. Both petitions are the two constants
 * below, each lifted after the owner's typed yes landed its text (plan §3.3, §3.4: E4b, E6b; what
 * each lift changed is on the constants).
 * `PLAY_START.rules` still keeps its two keys: the step-3 blocks are named by the overlay digest.
 *
 * ADR-089 step 4 (plan §1.1, §1.2) adds two blocks, `pocket.contact` (contact by approach, §4.5) and
 * `throwExec.motion` (the throwing motion, D21), each optional. The block clock reads both. A third
 * kind, `T` ("today's line plus contact", arms D3 and D4 only), is a stamped bundle with the
 * approach card and the contact block and nothing else: no block clock, no forcing, no step-3 block
 * and no motion. Any other bundle with a step-4 block and no block clock is refused, and so is
 * either block without its stamp. Until petitions P6, P7 and P8 were lifted at step 4 (the three
 * constants below, true since), every bundle carrying a step-4 block was refused before the first
 * die, as P5 and P17 refused s2 and s3 before their lifts; nothing wrote a `QB_HIT`, an
 * `arrival_contest` CHECK or `THROW.releaseSeconds` before then. `PLAY_START.rules` keeps its two
 * keys: the step-4 blocks, and kind T, are named by the overlay digest.
 *
 * ADR-089 step 5a (plan §1.2) adds one block, `pocket.cleanPocket` (his count's clean-pocket
 * checklist and the drop floor, §4.6), optional. The block clock reads it; it is refused under
 * `legacy` (no block clock, `playsLegacyRules` false for a tree carrying it) and on kind T, and
 * without its stamp, each with a named error, never ignored. No petition gates it (no contracts
 * edit: the labels are free strings and every event kind it writes exists). The three read-system
 * deltas the 5a fit sets are not in the block: they stay the existing leaves
 * `qb.readSystem.<system>.budgetDeltaSeconds`. `sim/passPlay.ts` reads `rules.cleanPocket` and
 * calls the checklist and the floor (`sim/cleanPocket.ts`) only when it is there. `PLAY_START.rules`
 * keeps its two keys: the block is named by the overlay digest.
 *
 * ADR-089 step 6 (plan §1.2) adds one block, `pocket.outs` (the outs, §4.6 e and f and §4.7, each
 * part behind its own leaf, every owner option among them), optional. The block clock reads it; it is
 * refused under `legacy` (`playsLegacyRules` false for a tree carrying it), on kind T
 * (`isTodaysLinePlusContactTree` false too) and without its stamp, each with a named error, never
 * ignored. A part that needs another is refused without it, by name: the side-aware catch
 * (`sideCatch`) and the side-aware drill (`drillBySide`) without escape direction, and the side-aware
 * drill without the drill. The answer to the third owner question (`caughtSeen`) is present exactly
 * when the caught escape as contact is on. Petitions P9, P10, P11 and P12 are in contracts (the four
 * constants below, true since the step-6 lift); were any false, every tree carrying the block would be
 * refused before the first die, as step 4's were before P6, P7 and P8. P20 (true) gates the caught
 * escape as contact and P21 (still false) the unseen answer the same way. `sim/passPlay.ts` reads
 * `rules.outs` and calls `sim/outs.ts` only when it is there. `PLAY_START.rules` keeps its two keys:
 * the block is named by the overlay digest (the failed-scramble marker is its own top-level key,
 * `PLAY_START.scoring`).
 *
 * ADR-089 step 7 (step-7 plan §1.2) adds two blocks, optional: `pocket.sight` (the first half: sight
 * by looks, the alarm and its tables, SIDESTEP, the slide and D15's tie, the step-up sized by the
 * drop, the ranked contact choice and the rating signs, each part behind its own leaf) and
 * `pocket.feel` (the second half: his guess, his feel for the tackle box, the hemmed-in pick and
 * the grounding answer). Both are read on the block clock (shape L) only once `STEP7_ON_L_BUILT` is
 * true (a bull rusher there is looked for like any other rusher: no
 * early registration, owner ruling of 2026-12-18); they are refused by name
 * under `legacy` (`playsLegacyRules` false for a tree carrying either), on kind T
 * (`isTodaysLinePlusContactTree` false too), on the block clock while `STEP7_ON_L_BUILT` is false, and
 * without the stamp. The feel block without the sight block is refused (his guess is of a man he has
 * registered), and so is either block without the outs block (step 7 builds on step 6). Each leaf is
 * refused outside its registration, and the blocked catcher's `seen` (step 6's leaf) agrees with a
 * live man's by registration (ruling G): under a registration that rolls (LOOKS or ONE_ROLL) a live
 * man he has not registered is unseen, so `pocket.outs.caughtSeen` SEEN is refused with either, and
 * UNSEEN_IF_UNREGISTERED on a tree carrying the sight block with any other registration (FIRST_LOOK,
 * or none). Petitions P13, P14, P15, P22, P23 and P24 are in
 * (the six constants below, all true; their text is in contracts since 3dfccc1 and 995805a), and so are
 * the one roll's doc-only P13r and P21r (ruling F; two more constants, true since the owner's yes of 2026-12-16; their text is not),
 * and `step7Gate` refuses each leaf that waits on
 * one, per leaf, before the first die, and every leaf that reads pocketFeel while the registry has
 * no such rating (P19 has landed, so that check passes). The sight block's parts (plan §2.1 to §2.9)
 * are built and read in play only when `rules.sight` is present, never on the stamp's name, and the
 * feel block's guess (plan §2.12) only when `rules.feel` carries it, under the registration LOOKS, and
 * so is its hemmed-in pick (plan §2.14), at which his feel for the tackle box (plan §2.13) is read, which
 * `checkFeel` requires beside it, and so is the grounding answer (plan §2.15; `sim/grounding.ts`), read
 * only at that pick. `sim/sight.ts`'s `assertStep7Built` refuses his guess under any other registration
 * by name when the play starts. `PLAY_START.rules` keeps its two keys: the blocks are named by the overlay digest.
 */
import { ATTRIBUTE_REGISTRY_V1, ATTR_SCALE } from "@ff/contracts";
import type { AttributeRegistry } from "@ff/contracts";
import { PLACES_START } from "../tunables.js";
import type {
  AlarmMen,
  AlarmOption,
  AlarmTunables,
  ApproachTables,
  ApproachTunables,
  BoxFeelReading,
  BoxRating,
  CaughtSeen,
  CleanPocketTunables,
  ClimbLaneTunables,
  ContactOrder,
  ContactTunables,
  DeadlinePickTunables,
  DropFloorTunables,
  FeelCurve,
  FeelTunables,
  ForcingTunables,
  FreeRunOrigin,
  FreeRunPicture,
  FreeRunReading,
  FreeRunTunables,
  GroundingAnswer,
  GuessReading,
  GuessTick,
  HemmedDrill,
  JudgmentTerms,
  JudgmentTunables,
  HurryClosing,
  TimingTunables,
  ChaseLossSpot,
  ChaseTunables,
  LateBlockTunables,
  LatePenaltyTunables,
  LookCloseness,
  LookFromTerm,
  MotionReading,
  MotionTunables,
  NeverReading,
  OutsTunables,
  PlacesTunables,
  PursuitTunables,
  ReadPenaltyReading,
  RegistrationKind,
  RepClockTunables,
  ScrambleStart,
  SideCatchTunables,
  SightSeen,
  SightTunables,
  SignsTunables,
  SpentChecklist,
  StepUpWalk,
  TieBreakRule,
  Tunables,
} from "../tunables.js";

/** Thrown before any die when the tunables carry a `pocket-1` overlay outside the closed sets. */
export class PocketRulesError extends Error {
  constructor(message: string) {
    super(`@ff/engine: ${message}`);
    this.name = "PocketRulesError";
  }
}

/**
 * The last commit whose engine can play shape S, the sudden block clock (`passRush.beatClock`), which
 * was deleted under ADR-089 M.12. The stamped builds that ran on it replay there.
 */
export const LAST_COMMIT_WITH_SHAPE_S = "29f847ef";

/** Whether the tunables name the deleted `passRush.beatClock` at all, whatever its value. */
function namesDeletedBlockClock(tunables: Tunables): boolean {
  return "beatClock" in tunables.passRush;
}

/**
 * Refuses tunables that name the deleted `passRush.beatClock`. `pocketRulesUnder` calls it before a
 * play's first die and `simulateGame` before a game's first snap.
 */
export function assertNoDeletedBlockClock(tunables: Tunables): void {
  if (namesDeletedBlockClock(tunables)) {
    throw new PocketRulesError(
      `the tunables name passRush.beatClock: shape S (the sudden block clock) was deleted under ADR-089 M.12 and replays at commit ${LAST_COMMIT_WITH_SHAPE_S}`,
    );
  }
}

/** The stamp as `PLAY_START` publishes it: a fresh object with exactly these two keys. */
export interface PublishedRules {
  readonly name: string;
  readonly overlayDigest: string;
}

/**
 * ADR-089 step 2: what forces the quarterback to act, once a play. `STEP_1` is the status's
 * `pocket.forcesDecision` (today's rule, and the only one `legacy` and `pocket-1.s1` run);
 * `PER_RUSHER` and `COUNTER_LESS_SEEN` are `pocket.forcing.rule`'s two values.
 */
export type PocketForcing = "STEP_1" | ForcingTunables["rule"];

/**
 * ADR-089 step 3: what closes the climb lane, once a play. `INTERIOR` is today's rule (an INTERIOR
 * threat closes it), the only one `legacy`, `pocket-1.s1` and `pocket-1.s2` run; `FRONT` is
 * `pocket.climbLane`'s one value (no FRONT threat, §6.3).
 */
export type PocketClimbLane = "INTERIOR" | ClimbLaneTunables;

/**
 * ADR-089 step 3: the rules' step-3 part. Each block is the tunables' own
 * object, or `undefined` when the bundle does not carry it (step 1's and step 2's bundles carry
 * none, and their plays run exactly as before).
 */
export interface PocketStep3Rules {
  /** The free-run clock (D18, D22) and who it times; `undefined` is today's set times for every free runner. */
  readonly freeRun: FreeRunTunables | undefined;
  /** The late, weak block for touched men; `undefined` is today's +0.5 s free runner for them. */
  readonly lateBlock: LateBlockTunables | undefined;
  readonly climbLane: PocketClimbLane;
  /**
   * Publish `distanceYards` and `closingSpeed` on every `RUSH_THREAT` of the play that carries them
   * (petition P5's gate): the free-run clock's pair on a man it timed, the nominal pair on a won rep
   * and a beaten late block.
   */
  readonly threatGeometry: boolean;
}

/**
 * ADR-089 step 4: the rules' step-4 part. Each block is the tunables' own object, or `undefined`
 * when the bundle does not carry it (steps 1 to 3's bundles carry neither, and their plays run
 * exactly as before).
 */
export interface PocketStep4Rules {
  /** Contact by approach (§4.5); `undefined` is today's automatic sack on an arrival. */
  readonly contact: ContactTunables | undefined;
  /** The throwing motion (D21); `undefined` is today's release on the decision tick. */
  readonly motion: MotionTunables | undefined;
}

/**
 * ADR-089 step 5a: the rules' step-5 part. The block is the tunables' own object, or `undefined`
 * when the bundle does not carry it (steps 1 to 4's bundles carry none, and their plays run exactly
 * as before).
 */
export interface PocketStep5Rules {
  /** His count's clean-pocket checklist and the drop floor (§4.6); `undefined` is today's count. */
  readonly cleanPocket: CleanPocketTunables | undefined;
}

/**
 * ADR-089 step 6: the rules' step-6 part. The block is the tunables' own object, or `undefined` when
 * the bundle does not carry it (steps 1 to 5a's bundles carry none, and their plays run exactly as
 * before).
 */
export interface PocketStep6Rules {
  /** The outs (§4.6 e and f, §4.7), each part behind its leaf; `undefined` is step 5a's outs. */
  readonly outs: OutsTunables | undefined;
}

/**
 * ADR-089 step 7: the rules' step-7 part. Each block is the
 * tunables' own object, or `undefined` when the bundle does not carry it (steps 1 to 6's bundles
 * carry neither, and their plays run exactly as before). The pass play reads `sight` (plan §2.1 to
 * §2.9), the guess of `feel` (plan §2.12, under the registration LOOKS) and its hemmed-in pick (plan
 * §2.14), at which his feel for the tackle box (plan §2.13) is read and, under the grounding answer CALL
 * (plan §2.15), a wrong throwaway at it is called; `assertStep7Built` refuses the guess under any other
 * registration.
 */
export interface PocketStep7Rules {
  /** The first half (plan §2.1 to §2.9), each part behind its leaf; `undefined` is step 6's sight (every threat registered at his creation). */
  readonly sight: SightTunables | undefined;
  /** The second half (plan §2.12 to §2.15); `undefined` is no guess and no feel (the truth). */
  readonly feel: FeelTunables | undefined;
}

/** ADR-089 step 7: shape L and kind T never read the step-7 blocks (refused). */
export interface PocketStep7Absent {
  readonly sight: undefined;
  readonly feel: undefined;
}

/**
 * ADR-089 distance build, D1 and D2 (`pocket.places`): the rules' places part, shape L only. The key is
 * written ONLY when the bundle carries the block (a spread), so every other rules object keeps the key set it
 * had before; kind T and `legacy` never carry it (refused).
 */
export interface PocketPlacesRules {
  readonly places?: PlacesTunables;
}

/**
 * ADR-089 step 4, kind T (plan §1.2): "today's line plus contact", the named arm of §6.4's contact
 * clauses (AM-7 item 1: A0's settings plus the contact block). No block clock; its step-2 and
 * step-3 parts are today's (`STEP_1`, no free-run or late block, the climb lane `INTERIOR`, no
 * published geometry), and it carries no motion. Its threats are labeled by the card's margin-only PUSH row ("S") over
 * today's facts.
 */
export interface TodaysLinePlusContact {
  readonly kind: "T";
  readonly approach: ApproachTunables;
  readonly rules: PublishedRules;
  readonly forcing: "STEP_1";
  readonly freeRun: undefined;
  readonly lateBlock: undefined;
  readonly climbLane: "INTERIOR";
  readonly threatGeometry: false;
  readonly contact: ContactTunables;
  readonly motion: undefined;
  /** ADR-089 step 5a: kind T never runs the clean-pocket block (refused). */
  readonly cleanPocket: undefined;
  /** ADR-089 step 6: nor the outs block (refused). */
  readonly outs: undefined;
  /** ADR-089 step 7: nor the sight and feel blocks (refused). */
  readonly sight: undefined;
  readonly feel: undefined;
}

/**
 * ADR-089 M.17 (`pocket.judgment`): the quarterback's judgment, shape L only. Written ONLY when the
 * bundle carries the block, as `places` is.
 */
export interface PocketJudgmentRules {
  readonly judgment?: JudgmentTunables;
  /**
   * ADR-089 M.34 (`pocket.timing`): the passer's timing step, shape L only. Written ONLY when a part of it is
   * on, so every other rule set reads none.
   */
  readonly timing?: TimingTunables;
  /**
   * ADR-089 M.41 (`pocket.chase`): the sack fix, shape L only. Written ONLY when a part of it is on, so every
   * other rule set reads none.
   */
  readonly chase?: ChaseTunables;
}

/**
 * Which rules a play runs under. `L` is the block clock of §4.1; `T` is
 * today's line plus contact (ADR-089 step 4, arms D3 and D4).
 */
export type PocketRules =
  | { readonly kind: "LEGACY" }
  | ({
      readonly kind: "L";
      readonly repClock: RepClockTunables;
      readonly approach: ApproachTunables;
      readonly rules: PublishedRules;
      readonly forcing: PocketForcing;
    } & PocketStep3Rules &
      PocketStep4Rules &
      PocketStep5Rules &
      PocketStep6Rules &
      PocketStep7Rules &
      PocketPlacesRules &
      PocketJudgmentRules)
  | TodaysLinePlusContact;

/**
 * ADR-089 step 3: the contract petitions the step-3 rules wait on, as code constants (plan §3.3,
 * §3.4). Nothing in `packages/contracts` changed before the owner's typed yes naming each (both
 * given 2026-10-31 14:38:53Z). Neither lift was a one-line commit (reviews NPC-N2, FID-F-9); what
 * each changed, as built:
 *  - P5 (E6b, after the P5 contracts commit): `RUSH_THREAT` carries `distanceYards` and
 *    `closingSpeed`. `P5_IN_CONTRACTS` is true, so `threatGeometry` is true on a bundle with the
 *    free-run block; the `PocketRulesError` gate in `sim/passPlay.ts` became publication:
 *    `events.ts`'s `rushThreat` takes the pair (`ThreatGeometry`) and `passPlay.ts`'s
 *    `publishThreat` passes it when `rules.threatGeometry`, never by a presence test. A beaten late
 *    threat publishes its nominal pair (the Orchestrator's FID-F-9 ruling). `pocketRules.test.ts`
 *    pins the constant.
 *  - P17 (E4b, after the P17 contracts commit): the doc text for the late block's rolled tick on
 *    shape L.
 *    `P17_IN_CONTRACTS` is true, so a late block on shape L plays (C14's shape), and calibration's
 *    own `P17_IN_CONTRACTS` (`calibration/src/pocket/rules.ts`) flipped in the same commit (its
 *    `engineRules.test.ts` fails while the two differ). The toucher's die on a late tick is
 *    `rush/t<tick>/<toucherId>:late:<rusherId>` and the rusher's `rush/t<tick>/<rusherId>:late`
 *    (the Orchestrator's CT-F7 ruling), so a man on two late blocks draws two dice a tick
 *    (`resolve/lateBlock.ts`). `pocketRules.test.ts` pins the constant; `pocketRulesUnder` still
 *    refuses the late block on shape L when a test withholds P17.
 */
export const P5_IN_CONTRACTS = true;
export const P17_IN_CONTRACTS = true;

/**
 * ADR-089 step 4: the three contract petitions the step-4 rules waited on (plan §6, `petitions.md`),
 * as code constants. All three are true: the owner's typed yes ("Yes, make contracts edits P6, P7
 * and P8.", 2026-11-07) and contracts-guardian's review landed their text in `packages/contracts`:
 *  - P6: `CheckKind` gains `"arrival_contest"` (the contact, the second arrival and the dodge);
 *  - P7: the `QB_HIT` event, with `QbHitPhase` and `ContactFrom`;
 *  - P8: `THROW.payload.releaseSeconds`.
 * The gate is joint: while any of the three is false, `pocketRulesOf` refuses every bundle carrying a
 * step-4 block (`pocket.contact` or `throwExec.motion`) before the first die, since both blocks write a
 * `QB_HIT`, the contact an `arrival_contest` CHECK and the motion `THROW.releaseSeconds`. A test still
 * withholds one through `pocketRulesUnder` with its own petitions. Calibration's own three constants
 * (`calibration/src/pocket/rules.ts`) flipped in the same commit (`engineRulesS4.test.ts` ties them).
 */
export const P6_IN_CONTRACTS = true;
export const P7_IN_CONTRACTS = true;
export const P8_IN_CONTRACTS = true;

/**
 * ADR-089 step 6: the contract petitions the outs waited on (step-6 plan §1.2, §10.1;
 * `petitions.md`), as code constants, built false behind them as step 4's three were before their
 * yes (`bb68474`, then the contracts commit `3e385e4` and the lift `09a269f`):
 *  - P9: `ThrowawayCause` gains `"OUT_OF_POCKET"`, the throwaway the deadline pick makes, and
 *    `THROWAWAY.rollRef`'s doc names the deadline pick's CHECK;
 *  - P10: `THROWAWAY.payload.outsideTackleBox`;
 *  - P11: `QB_DECISION.payload.direction` (`RunSide`), the side of an escape;
 *  - P12: `CheckKind` gains `"scramble_drill"`, the drill's fresh rep.
 * All four are true: the owner's typed yes ("Yes, make contracts edits P9, P10, P11, P12, P18 and
 * P20.", 2026-11-28) and contracts-guardian's review landed their text in `packages/contracts`
 * (`d9596ce`), and the log writes each on the stream. The gate is joint: were any false,
 * `pocketRulesOf` would refuse every tree carrying `pocket.outs` before the first die, since the outs
 * write all four. Beside them, a named addition to plan §1.2 (contracts-guardian's second reading,
 * `guardian-2.md`), two doc-only petitions gate one leaf each, the same way: P20
 * (`QB_HIT.contactSeconds` on a caught escape, the time of the escape's `scramble` CHECK in seconds
 * from the snap) gates the caught escape as contact (`pocket.outs.caughtAsContact`) and is true, by
 * the same yes (`ce6abaf`); P21 (`QB_HIT.seen` false on a catch from a block) gates `pocket.outs.caughtSeen` `UNSEEN_IF_UNREGISTERED` and was false until step 7's lift (now true):
 * step 6 never asked it (the owner answered "Seen for now"); step 7's first half did, and its text
 * is in contracts since 3dfccc1, and the lift (ADR-089 step 7) turned its flag true. A test
 * withholds or grants any of them through `pocketRulesUnder` with its own petitions. They flipped in
 * the same commit as calibration's own (restated there, `engineRulesS6.test.ts` ties the two).
 */
export const P9_IN_CONTRACTS = true;
export const P10_IN_CONTRACTS = true;
export const P11_IN_CONTRACTS = true;
export const P12_IN_CONTRACTS = true;
export const P20_IN_CONTRACTS = true;
export const P21_IN_CONTRACTS = true;

/**
 * ADR-089 step 7: the contract petitions sight and feel wait on (step-7 plan §1.2, §10.1 item 5;
 * `petitions.md`), as code constants, built false behind them as step 6's were before their yes
 * (`642d4ee`, then the contracts commit `d9596ce` and the lift `3ae42a2`):
 *  - P13: `CheckKind` gains `"pocket_sense"`, one look;
 *  - P14: `QbDecisionChoice` gains `"SLIDE_POCKET"`;
 *  - P15: `QbDecisionChoice` gains `"SIDESTEP"`, and the `:dodge` contest is written out;
 *  - P22: `CheckKind` gains `"pocket_feel"` (his guess) and `"box_feel"` (his feel for the box);
 *  - P23: the grounding call for a wrong throwaway (Call it only): the `rollRef` docs of a `FOUL`,
 *    the officials' rolls, a `PENALTY_OPTION` and a `PENALTY` name the CHECK that made the foul;
 *  - P24: the hemmed-in pick: the drill there, its throwaway's cause and the `rollRef` its
 *    `pocket_movement` CHECK carries, in the docs.
 * All six are true since step 7's lift (the owner's typed yeses for both halves put their text, and
 * P21's, in contracts: 3dfccc1, 995805a; the lift is `step7Gate`'s, `assertStep7Built` refusing nothing
 * for them). Each constant is a petition's flag, not its text: "in
 * contracts" means the text, and a petition is lifted, or in, once its flag is true, and out until
 * then. `step7Gate` refuses each leaf that waits on one, per leaf, before the first
 * die, so no game reaches what they add; a test grants any of them through `pocketRulesUnder` (or
 * the pass play's own petitions) with its own set. P10r and P19r are doc only and gate no code. The lift turned the granted flags true in this
 * package; calibration restates them in `calibration/src/pocket/rules.ts`, in its own commit.
 */
export const P13_IN_CONTRACTS = true;
export const P14_IN_CONTRACTS = true;
export const P15_IN_CONTRACTS = true;
export const P22_IN_CONTRACTS = true;
export const P23_IN_CONTRACTS = true;
export const P24_IN_CONTRACTS = true;

/**
 * ADR-089 step 7, ruling F (side review R8): two doc-only petitions that write the one roll's words into
 * contracts, as code constants, both true since the owner's typed yes of 2026-12-16 (contracts eef0716):
 *  - P13r: the one roll's `pocket_sense` CHECK (the kind's doc, the roll-accounting note and the spec
 *    row): one roll a threat at its own target, banded by its margin alone, with no time term;
 *  - P21r: `QB_HIT.seen`'s live clause, "sight by looks or the one roll".
 * Like P20 and P21, a doc-only petition that lets the stream carry something new gates code:
 * `step7Gate` refuses a registration of ONE_ROLL while either is out, right after P13's check (so with
 * P13 out the words stay P13's). A test's own set may still withhold either, and then ONE_ROLL is
 * refused by name; the guess with the one roll stays refused (`assertStep7Built`).
 */
export const P13R_IN_CONTRACTS = true;
export const P21R_IN_CONTRACTS = true;

/**
 * ADR-089 step 7 on shape L (`l-design.md`; owner rulings Q1 and Q2): whether the sight and feel blocks may
 * be read on the gradual clock (`passRush.repClock`). TRUE since the owner's typed contracts yes landed the
 * doc text of the push registration on shape L (P25r, contracts 01d74c8; a doc-text petition in P17's pattern,
 * no type or field). `pocketRulesUnder` reads it when `ContractPetitions.STEP7_ON_L` is left out; a test can
 * still pass `STEP7_ON_L: false` to exercise the old refusal on shape L (the `pocketRulesUnder` seam). The L code itself is built behind it (E1 to E4; the owner's ruling of 2026-12-18 took out the
 * bull rusher's early registration and the slide owed before his first win: he is looked for like anyone).
 */
export const STEP7_ON_L_BUILT = true;

/**
 * ADR-089 distance build (`ADR-089-distance-contracts-edits.md`): five contract petitions, each a flag, all true
 * since the owner's typed yes of 2026-12-19 landed the text in contracts (78473c5). `pocketRulesUnder` reads them when
 * `ContractPetitions.P26/P27/P28A/P28B/P28C` is left out; a test passes one as false to exercise its refusal.
 *  - P26: `QbDecisionChoice` gains `"GIVE_GROUND"`; gates `pocket.places.giveGround`.
 *  - P27: the `POCKET_PLACES` event, and what `RUSH_THREAT.distanceYards`/`closingSpeed` and `QB_HIT.contactSeconds`
 *    mean under the places (items 2 and 3); gates the WHOLE `pocket.places` leaf. The frame's data is `sim/places.ts`'s `buildFrame`;
 *    `passPlay` writes it as `POCKET_PLACES` (contracts' own `PocketPlacesPayload`) under the places, which this flag gates.
 *  - P28a (doc only): the cone's words; gates `pocket.sight.cone`.
 *  - P28b (doc only): the felt looks', the status's and the `seen` words on shape L; gates `pocket.places.pressure`.
 *  - P28c (doc only): the push's words on shape L (approach PUSH); gates `pocket.places.push`.
 * True, so the leaves play by default; calibration's own flags (`calibration/src/pocket/rules.ts`), if it keeps them, flip when it next syncs.
 * There is no P3r flag: P2r and P3r land with the sudden clock's removal.
 */
export const P26_IN_CONTRACTS = true;
export const P27_IN_CONTRACTS = true;
export const P28A_IN_CONTRACTS = true;
export const P28B_IN_CONTRACTS = true;
export const P28C_IN_CONTRACTS = true;

/**
 * ADR-089 AM-24, petition P29 (doc only; `ADR-089-felt-time-p29.md`): `POCKET_PLACES.feltSeconds` and `pocket_sense` may
 * time a man still in his block from his pile's pace. Gates `pocket.places.pressure.feltStart` PACE. TRUE since the owner's
 * typed yes of 2026-12-24 19:16:03Z landed the texts in contracts (c7c86d53). `pocketRulesUnder` reads it when
 * `ContractPetitions.P29` is left out; a test passes it as false to exercise the refusal. No start value or bundle carries
 * `feltStart`, so every shipped tree still reads TOP.
 */
export const P29_IN_CONTRACTS = true;

/**
 * Which petitions are lifted: the constants above, or a test's own set. P6, P7 and P8 may be
 * left out, and then read as their constants (so a test that gives only P5 and P17 sees the build's
 * step-4 gate); so may step 6's P9 to P12, P20 and P21, and step 7's P13, P14, P15 and P22 to P24,
 * and the one roll's P13r and P21r (ruling F).
 */
export interface ContractPetitions {
  readonly P5: boolean;
  readonly P17: boolean;
  readonly P6?: boolean;
  readonly P7?: boolean;
  readonly P8?: boolean;
  readonly P9?: boolean;
  readonly P10?: boolean;
  readonly P11?: boolean;
  readonly P12?: boolean;
  readonly P20?: boolean;
  readonly P21?: boolean;
  readonly P13?: boolean;
  readonly P14?: boolean;
  readonly P15?: boolean;
  readonly P22?: boolean;
  readonly P23?: boolean;
  readonly P24?: boolean;
  readonly P13r?: boolean;
  readonly P21r?: boolean;
  /** ADR-089 step 7 on shape L: reads as `STEP7_ON_L_BUILT` when left out (a test grants it here). */
  readonly STEP7_ON_L?: boolean;
  /** The distance build's three (false in the build until each lands); a test grants one here. */
  readonly P26?: boolean;
  readonly P27?: boolean;
  readonly P28A?: boolean;
  readonly P28B?: boolean;
  readonly P28C?: boolean;
  /** AM-24's felt start; a test passes it as false to exercise the refusal. */
  readonly P29?: boolean;
}

const IN_CONTRACTS: ContractPetitions = Object.freeze({
  P5: P5_IN_CONTRACTS,
  P17: P17_IN_CONTRACTS,
  P6: P6_IN_CONTRACTS,
  P7: P7_IN_CONTRACTS,
  P8: P8_IN_CONTRACTS,
  P9: P9_IN_CONTRACTS,
  P10: P10_IN_CONTRACTS,
  P11: P11_IN_CONTRACTS,
  P12: P12_IN_CONTRACTS,
  P20: P20_IN_CONTRACTS,
  P21: P21_IN_CONTRACTS,
  P13: P13_IN_CONTRACTS,
  P14: P14_IN_CONTRACTS,
  P15: P15_IN_CONTRACTS,
  P22: P22_IN_CONTRACTS,
  P23: P23_IN_CONTRACTS,
  P24: P24_IN_CONTRACTS,
  P13r: P13R_IN_CONTRACTS,
  P21r: P21R_IN_CONTRACTS,
});

const LEGACY: PocketRules = Object.freeze({ kind: "LEGACY" });

/**
 * A `pocket-1` rules name: `pocket-1` itself (frozen at step 11) or a mid-build name such as
 * `pocket-1.s1` (ADR-089 §9: "Mid-build arms are `pocket-1.s<step>`").
 */
const POCKET_1_NAME = /^pocket-1(\.[a-z0-9][a-z0-9.-]*)?$/;

/** `pocket.forcing.rule`'s closed set (ADR-089 step 2). */
const FORCING_RULES: readonly ForcingTunables["rule"][] = ["PER_RUSHER", "COUNTER_LESS_SEEN"];

/** ADR-089 step 3's closed sets. */
const FREE_RUN_READINGS: readonly FreeRunReading[] = ["B", "C", "A"];
const FREE_RUN_ORIGINS: readonly FreeRunOrigin[] = ["UNBLOCKED", "BLOWN_UP", "LOOPER_FREE"];
const FREE_RUN_PICTURES: readonly FreeRunPicture[] = ["AS_RULED", "MUG_HEAD_ONLY"];
const CLIMB_LANES: readonly ClimbLaneTunables[] = ["FRONT"];
/** ADR-089 step 4's closed sets. */
const CONTACT_ORDERS: readonly ContactOrder[] = ["CONTEST_AFTER_THROW", "CONTEST_BEFORE_THROW"];
const MOTION_READINGS: readonly MotionReading[] = ["CONTINUOUS", "GRID"];
/** `delayThreat` publishes a delayed `etaTick` in tenths of a second (`toFixed(1)`). */
const DELAY_ROUNDING_SECONDS = 0.1;
/** The clock rounds an ETA with `toFixed(1)`, as every published `etaTick` is rounded (`resolve/rushThreat.ts`). */
const ETA_ROUNDING_SECONDS = 0.1;
/** The held groups AM-2 names, in its order. */
const HELD_GROUPS = ["downLineman", "linebacker", "defensiveBack"] as const;

/**
 * The forcing rule a stamped bundle runs, from its `pocket.forcing` block (absent is `STEP_1`).
 * Under `PER_RUSHER` must act's threat part is `minTta <= arrival.collapsingWithinSeconds` (D32),
 * so that horizon must be a finite number, 0 or more; and an arrival floor of IMMEDIATE must force,
 * so `arrival.immediateWithinSeconds` may not lie above it, nor below 0 (an arrived threat,
 * minTta 0, then reads IMMEDIATE, as the horizons below it do; review CT-F4).
 */
function forcingOf(tunables: Tunables): PocketForcing {
  const forcing: unknown = tunables.pocket.forcing;
  if (forcing === undefined) return "STEP_1";
  if (typeof forcing !== "object" || forcing === null) {
    throw new PocketRulesError(`the forcing block (pocket.forcing) must be an object { rule }, got ${String(forcing)}`);
  }
  const rule: unknown = (forcing as { rule?: unknown }).rule;
  if (!FORCING_RULES.some((r) => r === rule)) {
    throw new PocketRulesError(
      `the forcing block's rule (pocket.forcing.rule) is ${String(rule)}, which is not one of ${FORCING_RULES.join(", ")}`,
    );
  }
  const known = rule as ForcingTunables["rule"];
  if (known === "PER_RUSHER") {
    const { collapsingWithinSeconds: c, immediateWithinSeconds: i } = tunables.arrival;
    if (typeof c !== "number" || !Number.isFinite(c) || c < 0) {
      throw new PocketRulesError(
        `under pocket.forcing PER_RUSHER, arrival.collapsingWithinSeconds (must act's threat part) must be a finite number, 0 or more, got ${String(c)}`,
      );
    }
    if (typeof i !== "number" || !Number.isFinite(i) || i > c) {
      throw new PocketRulesError(
        `under pocket.forcing PER_RUSHER, arrival.immediateWithinSeconds (${String(i)}) may not lie above arrival.collapsingWithinSeconds (${String(c)}): an IMMEDIATE from an arrival would not force`,
      );
    }
    if (i < 0) {
      throw new PocketRulesError(
        `under pocket.forcing PER_RUSHER, arrival.immediateWithinSeconds must be 0 or more, as the forcing point is, got ${String(i)}: an arrived threat would not read IMMEDIATE`,
      );
    }
  }
  return known;
}

function positive(value: unknown, what: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || !(value > 0)) {
    throw new PocketRulesError(`${what} must be a finite number above 0, got ${String(value)}`);
  }
}

function finite(value: unknown, what: string): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new PocketRulesError(`${what} must be a finite number, got ${String(value)}`);
  }
}

function range(min: unknown, max: unknown, what: string): void {
  finite(min, `${what}'s minimum`);
  finite(max, `${what}'s maximum`);
  if ((min as number) > (max as number)) {
    throw new PocketRulesError(`${what} runs from ${String(min)} to ${String(max)}: its minimum is above its maximum`);
  }
}

function atLeast(value: unknown, floor: number, what: string): void {
  if (typeof value !== "number" || !Number.isFinite(value) || value < floor) {
    throw new PocketRulesError(`${what} must be a finite number, ${String(floor)} or more, got ${String(value)}`);
  }
}

function oneOf<T extends string>(value: unknown, set: readonly T[], what: string): T {
  if (!set.some((v) => v === value)) {
    throw new PocketRulesError(`${what} is ${String(value)}, which is not one of ${set.join(", ")}`);
  }
  return value as T;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * ADR-089 step 3: the free-run block's dials (plan §2.1). The constants are D18's and D22's, so
 * each must be a number the clock can run on: the 40's distance and the rating scale above 0;
 * the start's clamp a range above 0; the reach, the loop's extra leg, the get-offs and the DELAYED
 * wait 0 or more (the clean bench pushes the get-offs to 50, past `clock.maxTick`); the bend and
 * the creeper's speed above 0; the ETA rounding exactly the tenth the clock rounds to. Then the
 * reading, the by-origin narrowing (reading B's men only, each once), AM-2's held references and
 * the picture dial, each from its closed set.
 */
function checkFreeRun(block: unknown): FreeRunTunables {
  const what = "the free-run block (blitzPickup.freeRun)";
  if (!isObject(block)) throw new PocketRulesError(`${what} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `blitzPickup.freeRun.${name}`;
  positive(block.fortyYards, leaf("fortyYards"));
  finite(block.fortyIntercept, leaf("fortyIntercept"));
  finite(block.fortySpeedSlope, leaf("fortySpeedSlope"));
  positive(block.fortySpeedScale, leaf("fortySpeedScale"));
  finite(block.tauIntercept, leaf("tauIntercept"));
  finite(block.tauSlope, leaf("tauSlope"));
  positive(block.tauMin, leaf("tauMin"));
  positive(block.tauMax, leaf("tauMax"));
  range(block.tauMin, block.tauMax, "the free-run start's clamp (blitzPickup.freeRun.tauMin to tauMax)");
  atLeast(block.pathShortenYards, 0, leaf("pathShortenYards"));
  positive(block.edgePathFactor, leaf("edgePathFactor"));
  atLeast(block.loopExtraYards, 0, leaf("loopExtraYards"));
  atLeast(block.getOffSeconds, 0, leaf("getOffSeconds"));
  atLeast(block.movingGetOffSeconds, 0, leaf("movingGetOffSeconds"));
  atLeast(block.delayedSeconds, 0, leaf("delayedSeconds"));
  if (block.etaRoundingSeconds !== ETA_ROUNDING_SECONDS) {
    throw new PocketRulesError(
      `${leaf("etaRoundingSeconds")} must be ${String(ETA_ROUNDING_SECONDS)} (the clock rounds to the tenth, as every published etaTick is), got ${String(block.etaRoundingSeconds)}`,
    );
  }
  positive(block.creeperYardsPerSecond, leaf("creeperYardsPerSecond"));
  const reading = oneOf(block.reading, FREE_RUN_READINGS, `the free-run block's reading (${leaf("reading")})`);
  if (block.origins !== undefined) {
    const origins: unknown = block.origins;
    if (reading !== "B") {
      throw new PocketRulesError(
        `the free-run block's origins (${leaf("origins")}) narrow reading B's men nobody touched; reading ${reading} names its own men`,
      );
    }
    if (!Array.isArray(origins) || origins.length === 0) {
      throw new PocketRulesError(`the free-run block's origins (${leaf("origins")}) must be a list of one or more of ${FREE_RUN_ORIGINS.join(", ")}, got ${JSON.stringify(origins)}`);
    }
    const seen = new Set<FreeRunOrigin>();
    for (const origin of origins as unknown[]) {
      const known = oneOf(origin, FREE_RUN_ORIGINS, `an origin of the free-run block (${leaf("origins")})`);
      if (seen.has(known)) throw new PocketRulesError(`the free-run block's origins (${leaf("origins")}) name ${known} twice`);
      seen.add(known);
    }
  }
  if (block.hold !== undefined) checkHold(block.hold);
  oneOf(block.picture, FREE_RUN_PICTURES, `the free-run block's picture (${leaf("picture")})`);
  return block as unknown as FreeRunTunables;
}

/** AM-2's references: each key present holds that input; a hold that holds nothing is refused. */
function checkHold(hold: unknown): void {
  const what = "the free-run block's hold (blitzPickup.freeRun.hold)";
  if (!isObject(hold)) throw new PocketRulesError(`${what} must be an object { spot?, ratings?, drop? }, got ${String(hold)}`);
  if (hold.spot === undefined && hold.ratings === undefined && hold.drop === undefined) {
    throw new PocketRulesError(`${what} holds nothing: give it a spot, ratings or a drop, or leave it out`);
  }
  if (hold.spot !== undefined) {
    const spot = hold.spot;
    if (!isObject(spot)) throw new PocketRulesError(`blitzPickup.freeRun.hold.spot must be an object of ${HELD_GROUPS.join(", ")}, got ${String(spot)}`);
    for (const group of HELD_GROUPS) {
      const at = spot[group];
      if (!isObject(at)) throw new PocketRulesError(`blitzPickup.freeRun.hold.spot.${group} must be an object { depth, width }, got ${String(at)}`);
      atLeast(at.depth, 0, `blitzPickup.freeRun.hold.spot.${group}.depth`);
      atLeast(at.width, 0, `blitzPickup.freeRun.hold.spot.${group}.width`);
    }
  }
  if (hold.ratings !== undefined) {
    const ratings = hold.ratings;
    if (!isObject(ratings)) throw new PocketRulesError(`blitzPickup.freeRun.hold.ratings must be an object { speed, acceleration }, got ${String(ratings)}`);
    for (const name of ["speed", "acceleration"] as const) {
      const value = ratings[name];
      if (typeof value !== "number" || !Number.isFinite(value) || value < ATTR_SCALE.min || value > ATTR_SCALE.max) {
        throw new PocketRulesError(
          `blitzPickup.freeRun.hold.ratings.${name} must be a rating from ${String(ATTR_SCALE.min)} to ${String(ATTR_SCALE.max)}, got ${String(value)}`,
        );
      }
    }
  }
  if (hold.drop !== undefined) positive(hold.drop, "blitzPickup.freeRun.hold.drop");
}

/** ADR-089 step 3: the late block's `t_e` (0 or more: the clean bench sets it to 50) and `w` (above 0). */
function checkLateBlock(block: unknown): LateBlockTunables {
  if (!isObject(block)) {
    throw new PocketRulesError(`the late block (blitzPickup.lateBlock) must be an object { engageSeconds, weakMultiplier }, got ${String(block)}`);
  }
  atLeast(block.engageSeconds, 0, "blitzPickup.lateBlock.engageSeconds");
  positive(block.weakMultiplier, "blitzPickup.lateBlock.weakMultiplier");
  return block as unknown as LateBlockTunables;
}

/** ADR-089 step 3's three blocks, each named as its refusals name it, in this order. */
function step3BlocksOf(tunables: Tunables): readonly { readonly name: string; readonly value: unknown }[] {
  return [
    { name: "the free-run block (blitzPickup.freeRun)", value: tunables.blitzPickup.freeRun },
    { name: "the late block (blitzPickup.lateBlock)", value: tunables.blitzPickup.lateBlock },
    { name: "the climb lane rule (pocket.climbLane)", value: tunables.pocket.climbLane },
  ].filter((block) => block.value !== undefined);
}

/**
 * ADR-089 step 4's two blocks, each named as its refusals name it, in this order. Kept apart from
 * `step3BlocksOf` because kind T carries the contact block with no block clock, which the step-3
 * blocks may never do; `playsLegacyRules` reads both lists, so a tree carrying a step-4 block is
 * never taken for `legacy` (critique 3 N3).
 */
function step4BlocksOf(tunables: Tunables): readonly { readonly name: string; readonly value: unknown }[] {
  return [
    { name: CONTACT_BLOCK, value: tunables.pocket.contact },
    { name: MOTION_BLOCK, value: tunables.throwExec.motion },
  ].filter((block) => block.value !== undefined);
}

/**
 * ADR-089 step 7's two blocks, each named as its refusals name it, in this order. `playsLegacyRules`
 * and `isTodaysLinePlusContactTree` read the two keys themselves, so a tree carrying either is never
 * taken for `legacy` or for kind T.
 */
function step7BlocksOf(tunables: Tunables): readonly { readonly name: string; readonly value: unknown }[] {
  return [
    { name: SIGHT_BLOCK, value: tunables.pocket.sight },
    { name: FEEL_BLOCK, value: tunables.pocket.feel },
  ].filter((block) => block.value !== undefined);
}

/**
 * ADR-089 distance build: the blocks the distance build adds, so `playsLegacyRules` and
 * `isTodaysLinePlusContactTree` never take a tree carrying one for legacy or kind T.
 */
function step8BlocksOf(tunables: Tunables): readonly { readonly name: string; readonly value: unknown }[] {
  return [{ name: PLACES_BLOCK, value: tunables.pocket.places }].filter((block) => block.value !== undefined);
}

const CONTACT_BLOCK = "the contact block (pocket.contact)";
const MOTION_BLOCK = "the throwing motion (throwExec.motion)";
const CLEAN_POCKET_BLOCK = "the clean-pocket block (pocket.cleanPocket)";

/** ADR-089 step 5a: D23's bar, the only value `pocket.cleanPocket.expiryBar` takes. */
const EXPIRY_BAR = 30;
/** ADR-089 §4.6: the drop floor by the first read's depth class (CHOSEN), the only values accepted. */
const DROP_FLOOR: DropFloorTunables = Object.freeze({ QUICK: 1.0, SHORT: 1.5, INTERMEDIATE: 2.0, DEEP: 2.0 });
/** The clean-pocket block's switches, in plan §1.2's order. */
const CLEAN_POCKET_SWITCHES = ["d23", "move", "bump", "breakOut", "d23OnRun"] as const;
/** Every key `pocket.cleanPocket` may carry: the five switches, the bar, the reset and the optional floor. */
const CLEAN_POCKET_KEYS = [...CLEAN_POCKET_SWITCHES, "expiryBar", "resetSeconds", "dropFloor"] as const;

const OUTS_BLOCK = "the outs block (pocket.outs)";
/** ADR-089 step 6: the outs block's switches, in step-6 plan §1.2's order. */
const OUTS_SWITCHES = ["throwawayRule", "noLateHorizonSack", "direction", "caughtAsContact", "drill", "drillBySide", "failedScrambleSack"] as const;
/** Every key `pocket.outs` may carry, in step-6 plan §1.2's order (`caughtSeen` beside the contact). */
const OUTS_KEYS = [
  "throwawayRule",
  "scrambleStart",
  "escapeCap",
  "pursuit",
  "noLateHorizonSack",
  "direction",
  "sideCatch",
  "caughtAsContact",
  "caughtSeen",
  "drill",
  "drillBySide",
  "deadlinePick",
  "failedScrambleSack",
] as const;
/**
 * ADR-089 step 6's closed sets: the owner's three questions, every option built (the recommended
 * option first, which the owner chose in all three, AM-13's `ownersWord`).
 */
const SCRAMBLE_STARTS: readonly ScrambleStart[] = ["ZERO_GAIN_ONLY", "EVERY_RUN"];
const SPENT_CHECKLISTS: readonly SpentChecklist[] = ["HOLD", "TODAYS_PATH", "SECOND_ESCAPE", "BELOW_30", "CONTAINED_DOES_NOT_SPEND"];
const CAUGHT_SEEN: readonly CaughtSeen[] = ["SEEN", "UNSEEN_IF_UNREGISTERED"];
/** The only values the step-6 objects take (the cap and the deadline pick filed, pursuit and the side-aware catch CHOSEN). */
const ESCAPE_CAP_MAX_PER_PLAY = 1;
const PURSUIT = Object.freeze({ speedBaseline: 70, speedDivisor: 5, mobilityDivisor: 10, mobilityCentering: 7 } as const satisfies PursuitTunables);
const SIDE_CATCH = Object.freeze({ perLiveThreat: 10, perUnregistered: 15 } as const satisfies SideCatchTunables);
const DEADLINE_PICK = Object.freeze({ runMargin: 1 } as const satisfies DeadlinePickTunables);

function onTheTenth(value: number, what: string): void {
  const tenths = value / DELAY_ROUNDING_SECONDS;
  if (!(Math.abs(tenths - Math.round(tenths)) < 1e-9)) {
    throw new PocketRulesError(`${what} must be a whole number of tenths of a second (a delayed etaTick is published in tenths), got ${String(value)}`);
  }
}

function wholeNumber(value: unknown, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new PocketRulesError(`${what} must be a whole number (the d100 margins and the closed forms are whole numbers), got ${String(value)}`);
  }
  return value;
}

function isBoolean(value: unknown, what: string): void {
  if (typeof value !== "boolean") throw new PocketRulesError(`${what} must be true or false, got ${String(value)}`);
}

/**
 * ADR-089 step 4: the contact block's dials (plan §1.1). The boundary b a whole number (the margin
 * of two d100s plus whole modifiers is whole, and the closed forms are stated for whole b); each
 * tilt on or off, with a size of 0 or more (a tilt moves the margin only in its own direction,
 * §6.4); the shed delays 0 or more and on the tenth; the second arrival `"RATED"` or a whole target
 * from 0 to 100; the contact order from its closed set.
 */
function checkContact(block: unknown): ContactTunables {
  if (!isObject(block)) throw new PocketRulesError(`${CONTACT_BLOCK} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `pocket.contact.${name}`;
  wholeNumber(block.boundary, leaf("boundary"));
  const tilts = block.tilts;
  if (!isObject(tilts)) {
    throw new PocketRulesError(`${leaf("tilts")} must be an object { pushBlocked, freeRun, behindNever }, got ${String(tilts)}`);
  }
  const tiltSizes = [
    ["pushBlocked", "quarterbackBonus"],
    ["freeRun", "rusherBonus"],
    ["behindNever", "rusherBonus"],
  ] as const;
  for (const [name, size] of tiltSizes) {
    const tilt = tilts[name];
    if (!isObject(tilt)) {
      throw new PocketRulesError(`${leaf(`tilts.${name}`)} must be an object { on, ${size} }, got ${String(tilt)}`);
    }
    isBoolean(tilt.on, leaf(`tilts.${name}.on`));
    atLeast(tilt[size], 0, leaf(`tilts.${name}.${size}`));
  }
  for (const name of ["shedDelaySeconds", "pushShedDelaySeconds"] as const) {
    atLeast(block[name], 0, leaf(name));
    onTheTenth(block[name] as number, leaf(name));
  }
  const second = block.secondArrival;
  if (second !== "RATED") {
    if (!isObject(second)) {
      throw new PocketRulesError(`${leaf("secondArrival")} must be "RATED" or an object { target }, got ${String(second)}`);
    }
    const target = wholeNumber(second.target, leaf("secondArrival.target"));
    if (target < 0 || target > 100) {
      throw new PocketRulesError(`${leaf("secondArrival.target")} must lie from 0 to 100 (a d100 above it is a sack), got ${String(target)}`);
    }
  }
  oneOf(block.order, CONTACT_ORDERS, `the contact order (${leaf("order")})`);
  return block as unknown as ContactTunables;
}

/**
 * ADR-089 step 5a: the clean-pocket block's dials (plan §1.2). Each part's switch true or false;
 * D23's bar exactly 30; the reset 0 or more and a whole number of tenths of a second (a restated
 * budget is rounded to the tenth, `toFixed(1)`, so any other reset would be rounded silently; a
 * reset that is not a whole number of tick steps acts on the next tick at or past the restated
 * budget, as any count does, so 0.3 acts where 0.5 does; the filed 1.0 and E10's 0 are both on the
 * grid); the drop floor, when present, exactly the four CHOSEN values by depth class. A block with
 * every part off and no floor is accepted (it plays today's count, the all-off proof's case).
 */
function checkCleanPocket(block: unknown): CleanPocketTunables {
  if (!isObject(block)) throw new PocketRulesError(`${CLEAN_POCKET_BLOCK} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `pocket.cleanPocket.${name}`;
  // A key the block does not have is refused by name: a misspelled optional key (a `dropfloor`)
  // would otherwise leave its part silently off (code-tests F13). The five switches, the bar and the
  // reset are required, so a misspelling of one of them is already refused as missing.
  for (const name of Object.keys(block)) {
    if (!(CLEAN_POCKET_KEYS as readonly string[]).includes(name)) {
      throw new PocketRulesError(`${leaf(name)} is not a key of the clean-pocket block (${CLEAN_POCKET_KEYS.join(", ")})`);
    }
  }
  for (const name of CLEAN_POCKET_SWITCHES) isBoolean(block[name], leaf(name));
  if (block.expiryBar !== EXPIRY_BAR) {
    throw new PocketRulesError(`${leaf("expiryBar")} must be ${String(EXPIRY_BAR)} (D23's bar), got ${String(block.expiryBar)}`);
  }
  atLeast(block.resetSeconds, 0, leaf("resetSeconds"));
  const tenths = (block.resetSeconds as number) / DELAY_ROUNDING_SECONDS;
  if (!(Math.abs(tenths - Math.round(tenths)) < 1e-9)) {
    throw new PocketRulesError(
      `${leaf("resetSeconds")} must be a whole number of tenths of a second (the restated budget is rounded to the tenth), got ${String(block.resetSeconds)}`,
    );
  }
  if (block.dropFloor !== undefined) {
    const floor = block.dropFloor;
    if (!isObject(floor)) {
      throw new PocketRulesError(`${leaf("dropFloor")} must be an object { QUICK, SHORT, INTERMEDIATE, DEEP }, got ${String(floor)}`);
    }
    for (const depth of Object.keys(DROP_FLOOR) as (keyof DropFloorTunables)[]) {
      if (floor[depth] !== DROP_FLOOR[depth]) {
        throw new PocketRulesError(
          `${leaf(`dropFloor.${depth}`)} must be ${String(DROP_FLOOR[depth])} (the drop floor is CHOSEN, ADR-089 §4.6), got ${String(floor[depth])}`,
        );
      }
    }
  }
  return block as unknown as CleanPocketTunables;
}

/**
 * ADR-089 step 6: one of the outs block's fixed objects (the cap, pursuit, the side-aware catch, the
 * deadline pick): an object with exactly the given keys, each exactly its value. A key it does not
 * have is refused by name, as the blocks' own keys are. Step 7's fixed objects (the look's terms, the
 * miss sizes, the signs) are checked the same way.
 */
function exactObject(block: unknown, values: Readonly<Record<string, number | boolean>>, label: string, source: string): void {
  const names = Object.keys(values);
  if (!isObject(block)) throw new PocketRulesError(`${label} must be an object { ${names.join(", ")} }, got ${String(block)}`);
  for (const name of Object.keys(block)) {
    if (!names.includes(name)) throw new PocketRulesError(`${label}.${name} is not a key of ${label} (${names.join(", ")})`);
  }
  for (const name of names) {
    if (block[name] !== values[name]) {
      throw new PocketRulesError(`${label}.${name} must be ${String(values[name])} (${source}), got ${String(block[name])}`);
    }
  }
}

/**
 * ADR-089 step 6: the outs block's dials (step-6 plan §1.2). Each part's switch true or false; the
 * scramble start and `caughtSeen` from their closed sets (two owner questions); the cap's one roll
 * a play and its spent case from its closed set (the third); pursuit, the side-aware catch and the
 * deadline pick exactly their CHOSEN or filed values. Then the parts that need another, each refused
 * by name: the side-aware catch and the side-aware drill without escape direction, the side-aware
 * drill without the drill. `caughtSeen` is the owner's answer for the caught escape's contact, so it
 * is present exactly when `caughtAsContact` is on. A block with every part off is accepted (it plays
 * step 5a's outs, the all-off proof's case).
 */
function checkOuts(block: unknown): OutsTunables {
  if (!isObject(block)) throw new PocketRulesError(`${OUTS_BLOCK} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `pocket.outs.${name}`;
  // A key the block does not have is refused by name, so a misspelled optional key cannot leave its
  // part silently off (the clean-pocket block's rule, code-tests F13).
  for (const name of Object.keys(block)) {
    if (!(OUTS_KEYS as readonly string[]).includes(name)) {
      throw new PocketRulesError(`${leaf(name)} is not a key of the outs block (${OUTS_KEYS.join(", ")})`);
    }
  }
  for (const name of OUTS_SWITCHES) isBoolean(block[name], leaf(name));
  if (block.scrambleStart !== undefined) {
    oneOf(block.scrambleStart, SCRAMBLE_STARTS, `the scramble start (${leaf("scrambleStart")})`);
  }
  if (block.escapeCap !== undefined) {
    const cap = block.escapeCap;
    if (!isObject(cap)) throw new PocketRulesError(`${leaf("escapeCap")} must be an object { maxPerPlay, whenSpent }, got ${String(cap)}`);
    for (const name of Object.keys(cap)) {
      if (name !== "maxPerPlay" && name !== "whenSpent") {
        throw new PocketRulesError(`${leaf(`escapeCap.${name}`)} is not a key of ${leaf("escapeCap")} (maxPerPlay, whenSpent)`);
      }
    }
    if (cap.maxPerPlay !== ESCAPE_CAP_MAX_PER_PLAY) {
      throw new PocketRulesError(
        `${leaf("escapeCap.maxPerPlay")} must be ${String(ESCAPE_CAP_MAX_PER_PLAY)} (one escape roll a play, ADR-089 §4.7), got ${String(cap.maxPerPlay)}`,
      );
    }
    oneOf(cap.whenSpent, SPENT_CHECKLISTS, `the spent case (${leaf("escapeCap.whenSpent")})`);
  }
  if (block.pursuit !== undefined) exactObject(block.pursuit, PURSUIT, leaf("pursuit"), "CHOSEN, step-6 plan §2.4");
  if (block.sideCatch !== undefined) exactObject(block.sideCatch, SIDE_CATCH, leaf("sideCatch"), "CHOSEN in the design, ADR-089 §4.7");
  if (block.deadlinePick !== undefined) {
    exactObject(block.deadlinePick, DEADLINE_PICK, leaf("deadlinePick"), "K9's re-derived margin: the deadline pick reads urgency 0 only");
  }
  if (block.caughtAsContact === true && block.caughtSeen === undefined) {
    throw new PocketRulesError(
      `${leaf("caughtSeen")} must be one of ${CAUGHT_SEEN.join(", ")} when the caught escape as contact (${leaf("caughtAsContact")}) is on: it is the owner's answer for that contact's QB_HIT.seen, got undefined`,
    );
  }
  if (block.caughtSeen !== undefined) {
    if (block.caughtAsContact !== true) {
      throw new PocketRulesError(
        `${leaf("caughtSeen")} without the caught escape as contact (${leaf("caughtAsContact")}): it is read only by that contact's QB_HIT`,
      );
    }
    oneOf(block.caughtSeen, CAUGHT_SEEN, `the caught escape's seen (${leaf("caughtSeen")})`);
  }
  if (block.sideCatch !== undefined && block.direction !== true) {
    throw new PocketRulesError(
      `the side-aware catch (${leaf("sideCatch")}) without escape direction (${leaf("direction")}): it reads the side he breaks to`,
    );
  }
  if (block.drillBySide === true && block.direction !== true) {
    throw new PocketRulesError(
      `the side-aware drill (${leaf("drillBySide")}) without escape direction (${leaf("direction")}): it reads the side he breaks to`,
    );
  }
  if (block.drillBySide === true && block.drill !== true) {
    throw new PocketRulesError(`the side-aware drill (${leaf("drillBySide")}) without the drill (${leaf("drill")}): it sizes the drill's burst steps`);
  }
  return block as unknown as OutsTunables;
}

const SIGHT_BLOCK = "the sight block (pocket.sight)";
const FEEL_BLOCK = "the feel block (pocket.feel)";
const PLACES_BLOCK = "the places block (pocket.places)";
/** ADR-089 step 7: every key `pocket.sight` may carry, in step-7 plan §1.2's order (each part on when its leaf is there). */
const SIGHT_KEYS = ["registration", "alarm", "sidestep", "slide", "tieBreak", "stepUpSizing", "contactChoice", "signs"] as const;
/** Every key `pocket.feel` may carry, in step-7 plan §1.2's order. */
const FEEL_KEYS = ["guess", "guessTick", "missSize", "boxFeel", "boxRating", "boxChance", "hemmed", "grounding"] as const;
/**
 * ADR-089 step 7's closed sets (step-7 plan §1.2), one leaf per option, every option built: the
 * owner's two answers (`BOX_RATINGS`, `GROUNDING_ANSWERS`) and AM-21's filed reading of the tick
 * (`GUESS_TICKS`) among them, each with its recommended or filed option first.
 */
const REGISTRATION_KINDS: readonly RegistrationKind[] = ["LOOKS", "FIRST_LOOK", "ONE_ROLL"];
const NEVER_READINGS: readonly NeverReading[] = ["NO_CHOICE", "LITERAL"];
const READ_PENALTY_READINGS: readonly ReadPenaltyReading[] = ["PHYSICAL", "REGISTERED_ONLY"];
const SIGHT_SEEN: readonly SightSeen[] = ["FROM_SIGHT"];
const ALARM_MEN: readonly AlarmMen[] = ["WON_REP"];
const TIE_BREAK_RULES: readonly TieBreakRule[] = ["SLIDE_SIDE_THEN_FIRST_READ"];
const STEP_UP_WALKS: readonly StepUpWalk[] = ["ARC_OR_EDGE_NOT_THROUGH"];
const GUESS_READINGS: readonly GuessReading[] = ["TRUTH", "POCKET_FEEL"];
const GUESS_TICKS: readonly GuessTick[] = ["TO_THE_TENTH", "AT_MOST_HALF"];
const BOX_FEEL_READINGS: readonly BoxFeelReading[] = ["TRUTH", "FEEL"];
const BOX_RATINGS: readonly BoxRating[] = ["POCKET_FEEL", "AWARENESS"];
const HEMMED_DRILLS: readonly HemmedDrill[] = ["POCKET_BUMP"];
const GROUNDING_ANSWERS: readonly GroundingAnswer[] = ["CALL", "COUNT"];
/** Every leaf a registration may carry beside its kind, LOOKS's in plan §1.2's order, then ONE_ROLL's own. */
const REGISTRATION_KEYS = ["kind", "target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen", "lateFloor"] as const;
/**
 * What each registration admits beside its kind (plan §1.2, "What each registration admits"): LOOKS
 * every look leaf, ONE_ROLL its own two, FIRST_LOOK none.
 */
const REGISTRATION_LEAVES: Readonly<Record<RegistrationKind, readonly string[]>> = Object.freeze({
  LOOKS: ["target", "fromTerm", "traitBonus", "closeness", "latePenalty", "never", "readPenalty", "seen"],
  FIRST_LOOK: [],
  ONE_ROLL: ["target", "lateFloor"],
});
/** The approaches the alarm's tables are kept by, in `ApproachTables`' order. */
const ALARM_APPROACHES = ["PUSH", "ARC", "THROUGH", "FREE"] as const;
/** The options each approach's table admits (AM-20 `approachTables`; ADR-089:822-827), in the filed order. */
const ALARM_TABLE_OPTIONS: Readonly<Record<keyof ApproachTables, readonly AlarmOption[]>> = Object.freeze({
  PUSH: ["HOLD", "SLIDE_POCKET", "ESCAPE"],
  ARC: ["STEP_UP", "HOLD", "ESCAPE", "SIDESTEP"],
  THROUGH: ["SLIDE_POCKET", "ESCAPE", "SIDESTEP", "HOLD"],
  FREE: ["SIDESTEP", "ESCAPE", "HOLD"],
});
/** The hemmed-in pick's two lists, three appeals each in declared order (AM-21 `hemmed`). */
const HEMMED_LISTS = Object.freeze({ outside: ["THROWAWAY", "LANE", "DRILL"], inside: ["DRILL", "LANE", "FORCE"] } as const);
const APPEAL_KEYS = ["base", "terms", "perUrgencyStep"] as const;
const APPEAL_TERM_KEYS = ["attr", "divisor"] as const;
/** The only values step 7's fixed leaves take (CHOSEN: AM-4 for the look, AM-20 for the parts, AM-21 for the feel). */
const LOOK_FROM_TERM = Object.freeze({ FRONT: 20, SIDE: 0, BEHIND: -30 } as const satisfies LookFromTerm);
const LOOK_CLOSENESS = Object.freeze({ perStep: 2, steps: 10, gridTenths: 5 } as const satisfies LookCloseness);
const LATE_PENALTY = Object.freeze({ readCapacityDelta: -1 } as const satisfies LatePenaltyTunables);
const LOOK_TRAIT_BONUS = 10;
const ONE_ROLL_LATE_FLOOR = -30;
const SIDESTEP_DIALS = Object.freeze({ windowSeconds: 1.0, boundary: 5, delayBaseSeconds: 0.5, speedPivot: 50, speedDivisor: 50 } as const);
const SLIDE_DIALS = Object.freeze({ throughDelaySeconds: 0.5, pushDelaySeconds: 1.0, soonerTicks: 1 } as const);
const STEP_UP_YARDS_PER_SECOND = 7;
const PUSH_OR_BLOCKED_BONUS = 10;
const SIGNS = Object.freeze({ poiseOffHold: true } as const satisfies SignsTunables);
const FEEL_CURVE = Object.freeze({ at30: 0.33, at50: 0.25, at70: 0.1 } as const satisfies FeelCurve);
const FORCE_TARGET_RAISE = 10;
/** The rating the second half reads, by registry id (petition P19). */
const POCKET_FEEL_ID = "pocketFeel";

/**
 * A key the object does not have is refused by name, so a misspelled optional key cannot leave its
 * part silently off (the clean-pocket block's rule, code-tests F13).
 */
/** ADR-089 AM-24: the bounds of `pocket.places.pressure.feltExtraYards` under `feltStart` PACE (the fit's own). */
const FELT_EXTRA_PACE_MIN = -1;
const FELT_EXTRA_PACE_MAX = 2;

function closedKeys(block: Readonly<Record<string, unknown>>, keys: readonly string[], label: string, what: string): void {
  for (const name of Object.keys(block)) {
    if (!keys.includes(name)) throw new PocketRulesError(`${label}.${name} is not a key of ${what} (${keys.join(", ")})`);
  }
}

/** Each given leaf of an object exactly its value (the object's other leaves are checked by the caller). */
function exactLeaves(block: Readonly<Record<string, unknown>>, values: Readonly<Record<string, number>>, label: string, source: string): void {
  for (const [name, value] of Object.entries(values)) {
    if (block[name] !== value) throw new PocketRulesError(`${label}.${name} must be ${String(value)} (${source}), got ${String(block[name])}`);
  }
}

function wholeAppealNumber(value: unknown, what: string): void {
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new PocketRulesError(`${what} must be a whole number (every appeal is then whole, so a tie is exact and keeps the written order), got ${String(value)}`);
  }
}

/**
 * ADR-089 step 7: an appeal as the overlay writes it, in the shape `appealFrom` reads (plan §1.2).
 * Its base and urgency slope whole numbers; each term a rating of the attribute registry, named by its
 * id, and a finite divisor other than 0 (it may be negative: the hemmed-in FORCE's discipline term is
 * at -2). Its values are the arm's, CHOSEN in AM-20 and AM-21, so they are not pinned here.
 */
function checkAppeal(spec: unknown, label: string): void {
  if (!isObject(spec)) throw new PocketRulesError(`${label} must be an appeal { base, terms, perUrgencyStep }, got ${String(spec)}`);
  closedKeys(spec, APPEAL_KEYS, label, "an appeal");
  wholeAppealNumber(spec.base, `${label}.base`);
  wholeAppealNumber(spec.perUrgencyStep, `${label}.perUrgencyStep`);
  if (!Array.isArray(spec.terms)) {
    throw new PocketRulesError(`${label}.terms must be a list of terms { attr, divisor }, empty for none, got ${String(spec.terms)}`);
  }
  (spec.terms as unknown[]).forEach((term, i) => {
    const at = `${label}.terms[${String(i)}]`;
    if (!isObject(term)) throw new PocketRulesError(`${at} must be a term { attr, divisor }, got ${String(term)}`);
    closedKeys(term, APPEAL_TERM_KEYS, at, "a term");
    if (typeof term.attr !== "string" || !Object.prototype.hasOwnProperty.call(ATTRIBUTE_REGISTRY_V1.attributes, term.attr)) {
      throw new PocketRulesError(`${at}.attr is ${String(term.attr)}, which is not a rating of the attribute registry (ATTRIBUTE_REGISTRY_V1)`);
    }
    finite(term.divisor, `${at}.divisor`);
    if (term.divisor === 0) throw new PocketRulesError(`${at}.divisor must not be 0: a term is Math.round((rating - 70) / divisor)`);
  });
}

/**
 * ADR-089 step 7: the registration (plan §1.2, "What each registration admits"). Its kind from its
 * closed set; each leaf outside its registration refused by name (FIRST_LOOK admits none, ONE_ROLL
 * its target and late floor, LOOKS every look leaf); every admitted leaf required, the targets whole
 * numbers (M7 sets them), the fixed terms exactly their CHOSEN values and the two information
 * readings and `seen` from their closed sets.
 */
function checkRegistration(block: unknown): void {
  const label = "pocket.sight.registration";
  if (!isObject(block)) throw new PocketRulesError(`${label} must be an object { kind, ... }, got ${String(block)}`);
  const kind = oneOf(block.kind, REGISTRATION_KINDS, `the registration (${label}.kind)`);
  const admitted = REGISTRATION_LEAVES[kind];
  for (const name of Object.keys(block)) {
    if (name === "kind" || admitted.includes(name)) continue;
    if ((REGISTRATION_KEYS as readonly string[]).includes(name)) {
      throw new PocketRulesError(
        `${label}.${name} is outside the registration ${kind}, which admits ${admitted.length === 0 ? "no leaf beside its kind" : admitted.join(", ")}`,
      );
    }
    throw new PocketRulesError(`${label}.${name} is not a key of a registration (${REGISTRATION_KEYS.join(", ")})`);
  }
  const leaf = (name: string): string => `${label}.${name}`;
  if (kind === "FIRST_LOOK") return;
  wholeNumber(block.target, leaf("target"));
  if (kind === "ONE_ROLL") {
    if (block.lateFloor !== ONE_ROLL_LATE_FLOOR) {
      throw new PocketRulesError(`${leaf("lateFloor")} must be ${String(ONE_ROLL_LATE_FLOOR)} (revision 2's band edge, CHOSEN), got ${String(block.lateFloor)}`);
    }
    return;
  }
  exactObject(block.fromTerm, LOOK_FROM_TERM, leaf("fromTerm"), "CHOSEN, AM-4");
  if (block.traitBonus !== LOOK_TRAIT_BONUS) {
    throw new PocketRulesError(`${leaf("traitBonus")} must be ${String(LOOK_TRAIT_BONUS)} (the pocketAwareness trait in every look, CHOSEN), got ${String(block.traitBonus)}`);
  }
  exactObject(block.closeness, LOOK_CLOSENESS, leaf("closeness"), "CHOSEN, AM-4");
  exactObject(block.latePenalty, LATE_PENALTY, leaf("latePenalty"), "ADR-089:793, one read fewer");
  oneOf(block.never, NEVER_READINGS, `what a NEVER man's arrival leaves him (${leaf("never")})`);
  oneOf(block.readPenalty, READ_PENALTY_READINGS, `the status the pocket's read penalty reads (${leaf("readPenalty")})`);
  oneOf(block.seen, SIGHT_SEEN, `a live man's seen (${leaf("seen")})`);
}

/**
 * ADR-089 step 7: the alarm (plan §2.3). Its four tables, one per approach, each a list of one or
 * more rows { option, appeal } in the order ties keep, each option one its approach admits and none
 * twice, and each names HOLD (ADR-089:831); `men` from its closed set.
 */
function checkAlarm(block: unknown): AlarmTunables {
  const label = "pocket.sight.alarm";
  if (!isObject(block)) throw new PocketRulesError(`${label} must be an object { tables, men? }, got ${String(block)}`);
  closedKeys(block, ["tables", "men"], label, "the alarm");
  const tables = block.tables;
  if (!isObject(tables)) {
    throw new PocketRulesError(`${label}.tables must be an object { ${ALARM_APPROACHES.join(", ")} }, got ${String(tables)}`);
  }
  closedKeys(tables, ALARM_APPROACHES, `${label}.tables`, "the alarm's tables");
  for (const approach of ALARM_APPROACHES) {
    const at = `${label}.tables.${approach}`;
    const rows: unknown = tables[approach];
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new PocketRulesError(`${at} must be a list of one or more rows { option, appeal }, got ${JSON.stringify(rows)}`);
    }
    const named = new Set<AlarmOption>();
    (rows as unknown[]).forEach((row, i) => {
      const rowAt = `${at}[${String(i)}]`;
      if (!isObject(row)) throw new PocketRulesError(`${rowAt} must be a row { option, appeal }, got ${String(row)}`);
      closedKeys(row, ["option", "appeal"], rowAt, "a row");
      const option = oneOf(row.option, ALARM_TABLE_OPTIONS[approach], `the option of ${rowAt} (the ${approach} table)`);
      if (named.has(option)) throw new PocketRulesError(`${at} names ${option} twice`);
      named.add(option);
      checkAppeal(row.appeal, `${rowAt}.appeal`);
    });
    if (!named.has("HOLD")) throw new PocketRulesError(`${at} must name HOLD: HOLD is always there (ADR-089:831), the pick's option when no other is open`);
  }
  if (block.men !== undefined) oneOf(block.men, ALARM_MEN, `the alarm's men (${label}.men)`);
  return block as unknown as AlarmTunables;
}

/**
 * ADR-089 distance build, piece C: the vision cone's leaf. It rides on the looks, so it is refused
 * (before the first die) under the registration ONE_ROLL (one roll, no per-look chance to bend),
 * FIRST_LOOK (no die) and no registration. Its three numbers are finite and not below 0, the middle
 * band above 0; the levels themselves are the overlay's (a fitted level), not fixed here. The cone on
 * kind T and on legacy is refused by the step-7 gate's own words (a sight block there is refused).
 */
function checkCone(cone: unknown, registration: unknown): void {
  const label = "pocket.sight.cone";
  const kind = isObject(registration) ? registration.kind : undefined;
  if (kind !== "LOOKS") {
    const under = registration === undefined ? "no pocket.sight.registration" : `pocket.sight.registration ${String(kind)}`;
    throw new PocketRulesError(`${label} under ${under}: the cone bends a look's d100, so it plays under the registration LOOKS only`);
  }
  if (!isObject(cone)) throw new PocketRulesError(`${label} must be an object { middleHalfWidthYards, free, blocked }, got ${String(cone)}`);
  closedKeys(cone, ["middleHalfWidthYards", "free", "blocked"], label, "the vision cone");
  positive(cone.middleHalfWidthYards, `${label}.middleHalfWidthYards`);
  for (const name of ["free", "blocked"] as const) {
    const line = cone[name];
    if (!isObject(line)) throw new PocketRulesError(`${label}.${name} must be an object { base, perPoint }, got ${String(line)}`);
    closedKeys(line, ["base", "perPoint"], `${label}.${name}`, "a cone line");
    for (const key of ["base", "perPoint"] as const) {
      const value = line[key];
      if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
        throw new PocketRulesError(`${label}.${name}.${key} must be a finite number, 0 or more, got ${String(value)}`);
      }
    }
  }
}

/**
 * ADR-089 step 7: the sight block's dials (step-7 plan §1.2). A key the block does not have is
 * refused by name; each part's leaf, when there, from its closed set or exactly its CHOSEN values,
 * its appeals checked as `appealFrom` specs. A table that names SLIDE_POCKET or SIDESTEP needs that
 * part's leaf, which holds its delays (J2's tables name neither). A block with no part is accepted
 * (it plays step 6's sight, P-18c's all-off case).
 */
function checkSight(block: unknown): SightTunables {
  if (!isObject(block)) throw new PocketRulesError(`${SIGHT_BLOCK} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `pocket.sight.${name}`;
  // Piece C's `cone` is checked on its own below; the unknown-key refusal still names the step-7 parts
  // alone (two packages' tests pin that sentence), so the cone is taken out of the list it reads.
  const { cone: _coneLeaf, ...partsOfBlock } = block;
  closedKeys(partsOfBlock, SIGHT_KEYS, "pocket.sight", "the sight block");
  if (block.registration !== undefined) checkRegistration(block.registration);
  const alarm = block.alarm === undefined ? undefined : checkAlarm(block.alarm);
  if (block.sidestep !== undefined) {
    const sidestep = block.sidestep;
    if (!isObject(sidestep)) throw new PocketRulesError(`${leaf("sidestep")} must be an object, got ${String(sidestep)}`);
    closedKeys(sidestep, [...Object.keys(SIDESTEP_DIALS), "appeal"], leaf("sidestep"), "the sidestep");
    exactLeaves(sidestep, SIDESTEP_DIALS, leaf("sidestep"), "CHOSEN, AM-20 sidestep");
    checkAppeal(sidestep.appeal, `${leaf("sidestep")}.appeal`);
  }
  if (block.slide !== undefined) {
    const slide = block.slide;
    if (!isObject(slide)) throw new PocketRulesError(`${leaf("slide")} must be an object, got ${String(slide)}`);
    closedKeys(slide, [...Object.keys(SLIDE_DIALS), "appeal"], leaf("slide"), "the slide");
    exactLeaves(slide, SLIDE_DIALS, leaf("slide"), "CHOSEN, AM-20 slide");
    checkAppeal(slide.appeal, `${leaf("slide")}.appeal`);
  }
  if (block.tieBreak !== undefined) oneOf(block.tieBreak, TIE_BREAK_RULES, `D15's tie (${leaf("tieBreak")})`);
  if (block.stepUpSizing !== undefined) {
    const sizing = block.stepUpSizing;
    if (!isObject(sizing)) throw new PocketRulesError(`${leaf("stepUpSizing")} must be an object { yardsPerSecond, walk }, got ${String(sizing)}`);
    closedKeys(sizing, ["yardsPerSecond", "walk"], leaf("stepUpSizing"), "the step-up sizing");
    exactLeaves(sizing, { yardsPerSecond: STEP_UP_YARDS_PER_SECOND }, leaf("stepUpSizing"), "CHOSEN, AM-20 stepUp");
    oneOf(sizing.walk, STEP_UP_WALKS, `the step-up's walk (${leaf("stepUpSizing.walk")})`);
  }
  if (block.contactChoice !== undefined) {
    const choice = block.contactChoice;
    if (!isObject(choice)) throw new PocketRulesError(`${leaf("contactChoice")} must be an object { fight, pushOrBlockedBonus }, got ${String(choice)}`);
    closedKeys(choice, ["fight", "pushOrBlockedBonus"], leaf("contactChoice"), "the contact choice");
    checkAppeal(choice.fight, `${leaf("contactChoice")}.fight`);
    exactLeaves(choice, { pushOrBlockedBonus: PUSH_OR_BLOCKED_BONUS }, leaf("contactChoice"), "CHOSEN, AM-20 contactChoice");
  }
  if (block.signs !== undefined) exactObject(block.signs, SIGNS, leaf("signs"), "AM-20 signs: poise leaves the hold's appeal");
  if (block.cone !== undefined) checkCone(block.cone, block.registration);
  if (alarm !== undefined) {
    const named = new Set(ALARM_APPROACHES.flatMap((approach) => alarm.tables[approach].map((row) => row.option)));
    if (named.has("SLIDE_POCKET") && block.slide === undefined) {
      throw new PocketRulesError(`the alarm's tables (${leaf("alarm.tables")}) name SLIDE_POCKET without the slide (${leaf("slide")}): a slide reads its delays there`);
    }
    if (named.has("SIDESTEP") && block.sidestep === undefined) {
      throw new PocketRulesError(
        `the alarm's tables (${leaf("alarm.tables")}) name SIDESTEP without the sidestep (${leaf("sidestep")}): a sidestep reads its window, boundary and delay there`,
      );
    }
  }
  return block as unknown as SightTunables;
}

/** ADR-089 distance build: a MEASURED table is exactly its values, so a fitted or drifted number cannot stand in for it. */
function exactTable(actual: unknown, expected: readonly number[], label: string): void {
  const same = Array.isArray(actual) && actual.length === expected.length && expected.every((v, i) => (actual as unknown[])[i] === v);
  if (!same) throw new PocketRulesError(`${label} must be exactly [${expected.join(", ")}] (MEASURED, real tracking), got ${JSON.stringify(actual)}`);
}

/**
 * ADR-089 distance build, D1 and D2 (`pocket.places`; engine-design.md 1.4): the places, on shape L only, behind
 * the free-run block and the late block (no free man may keep a set time). Every refusal is by name, before the
 * first die. The three sub-leaves (`pressure`, `push`, `giveGround`) are checked for their own needs and gated by
 * their petitions (P28b, P28c and P26); the whole leaf is gated by P27 (the meaning of the threat's geometry and the
 * contact seconds changes under it). Every sub-leaf is built (D3, D4, D5); each is gated by its own petition.
 */
function checkPlaces(
  block: unknown,
  at: {
    readonly clocks: number;
    readonly stamp: unknown;
    readonly freeRun: unknown;
    readonly lateBlock: unknown;
    readonly contact: unknown;
    readonly outs: unknown;
    readonly sight: SightTunables | undefined;
    readonly feel: FeelTunables | undefined;
    readonly forcing: PocketForcing;
    /** The bundle's own `arrival.collapsingWithinSeconds`: the felt PRESSURE band lies above it. */
    readonly collapsingWithinSeconds: number;
    readonly petitions: ContractPetitions;
  },
): PlacesTunables {
  const label = "pocket.places";
  if (at.clocks === 0) {
    throw new PocketRulesError(`${PLACES_BLOCK} without a block clock (passRush.repClock): the places are read on shape L only, never under legacy or on kind T`);
  }
  if (at.stamp === undefined) throw new PocketRulesError(`${PLACES_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  if (at.freeRun === undefined) {
    throw new PocketRulesError(`${PLACES_BLOCK} without the free-run block (blitzPickup.freeRun): the runner's ratings, top speed and reach are that block's`);
  }
  if (at.lateBlock === undefined) {
    throw new PocketRulesError(`${PLACES_BLOCK} without the late block (blitzPickup.lateBlock): no free man may keep a set time, so a touched man is blocked from the snap`);
  }
  if (!(at.petitions.P27 ?? P27_IN_CONTRACTS)) {
    throw new PocketRulesError(`${PLACES_BLOCK} is refused until petition P27 is lifted: under the places RUSH_THREAT.distanceYards and closingSpeed and QB_HIT.contactSeconds change their meaning (P27 items 2 and 3)`);
  }
  if (isObject(at.freeRun) && at.freeRun.hold !== undefined) {
    throw new PocketRulesError(`${PLACES_BLOCK} with held references (blitzPickup.freeRun.hold): a held drop, spot or rating is a static reading the moving quarterback replaces`);
  }
  if (!isObject(block)) throw new PocketRulesError(`${label} must be an object { qb, pile, run }, got ${String(block)}`);
  closedKeys(block, ["qb", "pile", "run", "pressure", "push", "giveGround"], label, "the places block");
  const { qb, pile, run } = block;
  if (!isObject(qb)) throw new PocketRulesError(`${label}.qb must be an object, got ${String(qb)}`);
  closedKeys(qb, ["depthByTime", "underCenterMaxSnapDepth", "moveSeconds", "maxDepthYards", "stepUpYards", "slideYards", "sidestepYards", "arcOverrunPerYard"], `${label}.qb`, "the quarterback's place");
  if (!isObject(qb.depthByTime)) throw new PocketRulesError(`${label}.qb.depthByTime must be an object { gun, underCenter }, got ${String(qb.depthByTime)}`);
  closedKeys(qb.depthByTime, ["gun", "underCenter"], `${label}.qb.depthByTime`, "the depth tables");
  exactTable(qb.depthByTime.gun, PLACES_START.qb.depthByTime.gun, `${label}.qb.depthByTime.gun`);
  exactTable(qb.depthByTime.underCenter, PLACES_START.qb.depthByTime.underCenter, `${label}.qb.depthByTime.underCenter`);
  for (const key of ["underCenterMaxSnapDepth", "moveSeconds", "maxDepthYards", "stepUpYards", "slideYards", "sidestepYards", "arcOverrunPerYard"] as const) {
    positive(qb[key], `${label}.qb.${key}`);
  }
  if (!isObject(pile)) throw new PocketRulesError(`${label}.pile must be an object, got ${String(pile)}`);
  closedKeys(pile, ["interior", "tackle", "tackleMinX", "rusherOffsetYards"], `${label}.pile`, "the piles");
  exactTable(pile.interior, PLACES_START.pile.interior, `${label}.pile.interior`);
  exactTable(pile.tackle, PLACES_START.pile.tackle, `${label}.pile.tackle`);
  positive(pile.tackleMinX, `${label}.pile.tackleMinX`);
  positive(pile.rusherOffsetYards, `${label}.pile.rusherOffsetYards`);
  if (!isObject(run)) throw new PocketRulesError(`${label}.run must be an object, got ${String(run)}`);
  closedKeys(run, ["minWinTravelSeconds", "scanSeconds", "dominanceYardsPerStep"], `${label}.run`, "the runners' rules");
  positive(run.minWinTravelSeconds, `${label}.run.minWinTravelSeconds`);
  positive(run.scanSeconds, `${label}.run.scanSeconds`);
  finite(run.dominanceYardsPerStep, `${label}.run.dominanceYardsPerStep`);
  if ((run.dominanceYardsPerStep as number) < 0) throw new PocketRulesError(`${label}.run.dominanceYardsPerStep must be 0 or more, got ${String(run.dominanceYardsPerStep)}`);

  const { pressure, push, giveGround } = block;
  const refuseUntil = (leaf: string, petition: string, granted: boolean, why: string): void => {
    if (!granted) throw new PocketRulesError(`${label}.${leaf} is refused until petition ${petition} is lifted: ${why}`);
  };
  if (pressure !== undefined) {
    refuseUntil("pressure", "P28b", at.petitions.P28B ?? P28B_IN_CONTRACTS, "a man in his block is looked for and the status reads him, which the pocket_sense and POCKET_STATUS docs allow only with P28b");
    if (at.sight?.registration?.kind !== "LOOKS") {
      throw new PocketRulesError(`${label}.pressure without the sight block's registration LOOKS (pocket.sight.registration): a man in his block is looked for like any other`);
    }
    if (at.forcing !== "PER_RUSHER") {
      throw new PocketRulesError(`${label}.pressure without pocket.forcing PER_RUSHER: a felt man sets must act by his time, which only the per-rusher rule reads`);
    }
    if (at.sight.cone === undefined) {
      throw new PocketRulesError(`${label}.pressure without the vision cone (pocket.sight.cone): the cone is part of the owner's rule`);
    }
    if (!isObject(pressure)) throw new PocketRulesError(`${label}.pressure must be an object, got ${String(pressure)}`);
    closedKeys(pressure, ["pressureFeltSeconds", "feltExtraYards", "inFrontYards", "feltStart"], `${label}.pressure`, "pressure by distance");
    const { feltStart } = pressure;
    if (feltStart !== undefined && feltStart !== "TOP" && feltStart !== "PACE") {
      throw new PocketRulesError(`${label}.pressure.feltStart must be "TOP" or "PACE" (left out is TOP), got ${String(feltStart)}`);
    }
    if (feltStart === "PACE") {
      refuseUntil("pressure.feltStart PACE", "P29", at.petitions.P29 ?? P29_IN_CONTRACTS, "a man in his block timed from his pile's pace is not what the feltSeconds and pocket_sense docs say until P29");
    }
    for (const key of ["pressureFeltSeconds", "inFrontYards"] as const) positive(pressure[key], `${label}.pressure.${key}`);
    if (feltStart === "PACE") {
      // AM-24's fit bounds.
      const extra = pressure.feltExtraYards;
      finite(extra, `${label}.pressure.feltExtraYards`);
      if ((extra as number) < FELT_EXTRA_PACE_MIN || (extra as number) > FELT_EXTRA_PACE_MAX) {
        throw new PocketRulesError(`${label}.pressure.feltExtraYards under feltStart PACE must be in [${String(FELT_EXTRA_PACE_MIN)}, ${String(FELT_EXTRA_PACE_MAX)}], got ${String(extra)}`);
      }
    } else {
      positive(pressure.feltExtraYards, `${label}.pressure.feltExtraYards`);
    }
    if ((pressure.pressureFeltSeconds as number) < at.collapsingWithinSeconds) {
      throw new PocketRulesError(
        `${label}.pressure.pressureFeltSeconds (${String(pressure.pressureFeltSeconds)}) is below arrival.collapsingWithinSeconds (${String(at.collapsingWithinSeconds)}): the felt PRESSURE band would be empty`,
      );
    }
  }
  if (push !== undefined) {
    refuseUntil("push", "P28c", at.petitions.P28C ?? P28C_IN_CONTRACTS, "the bull rush's PUSH words on shape L are P28c's");
    if (at.contact === undefined) throw new PocketRulesError(`${label}.push without ${CONTACT_BLOCK}: a pile that reaches him is that block's contact`);
    if (!isObject(push)) throw new PocketRulesError(`${label}.push must be an object, got ${String(push)}`);
    closedKeys(push, ["pushMaxYardsPerSecond", "arriveYards"], `${label}.push`, "the bull rush");
    for (const key of ["pushMaxYardsPerSecond", "arriveYards"] as const) positive(push[key], `${label}.push.${key}`);
  }
  if (giveGround !== undefined) {
    refuseUntil("giveGround", "P26", at.petitions.P26 ?? P26_IN_CONTRACTS, "it writes QB_DECISION GIVE_GROUND, the choice P26 adds");
    if (pressure === undefined && push === undefined) {
      throw new PocketRulesError(`${label}.giveGround without ${label}.pressure or ${label}.push: it is a response to a man he has felt in front of him`);
    }
    if (at.outs === undefined) throw new PocketRulesError(`${label}.giveGround without ${OUTS_BLOCK}: it reads the side he breaks to`);
    if (!isObject(giveGround)) throw new PocketRulesError(`${label}.giveGround must be an object, got ${String(giveGround)}`);
    closedKeys(giveGround, ["giveGroundYards", "appeal"], `${label}.giveGround`, "giving ground");
    positive(giveGround.giveGroundYards, `${label}.giveGround.giveGroundYards`);
    checkAppeal(giveGround.appeal, `${label}.giveGround.appeal`);
  }
  return block as unknown as PlacesTunables;
}

const JUDGMENT_BLOCK = "the judgment block (pocket.judgment)";
const JUDGMENT_TERMS: readonly JudgmentTerms[] = ["JUDGMENT", "TODAYS"];

/**
 * ADR-089 M.17 (R45): the judgment is built on `pocket-1.s7l`'s tree, so a tree lacking any block it
 * stands on is refused, naming every one it lacks: shape L, the places, the contact block, the outs
 * and the sight block's dodge. Each of those blocks' own gates then checks the rest.
 */
function assertJudgmentBase(tunables: Tunables): void {
  if (tunables.pocket.judgment === undefined) return;
  const missing: string[] = [];
  if (tunables.passRush.repClock === undefined) missing.push("the block clock of shape L (passRush.repClock)");
  if (tunables.pocket.places === undefined) missing.push(PLACES_BLOCK);
  if (tunables.pocket.contact === undefined) missing.push(CONTACT_BLOCK);
  if (tunables.pocket.outs === undefined) missing.push(OUTS_BLOCK);
  if (tunables.pocket.sight?.sidestep === undefined) missing.push(`${SIGHT_BLOCK} with the dodge (pocket.sight.sidestep)`);
  if (missing.length > 0) {
    throw new PocketRulesError(`${JUDGMENT_BLOCK} without ${missing.join(", ")}: it is built on pocket-1.s7l's tree (ADR-089 M.17)`);
  }
}

/** ADR-089 M.17: the judgment block's dials. A key it does not have is refused by name; a block with no piece plays the tree as it was. */
function checkJudgment(block: unknown): JudgmentTunables {
  const label = "pocket.judgment";
  if (!isObject(block)) throw new PocketRulesError(`${JUDGMENT_BLOCK} must be an object, got ${String(block)}`);
  closedKeys(block, ["feel", "throwaway", "holdAtClockEnd"], label, "the judgment block");
  const { feel, throwaway, holdAtClockEnd } = block;
  if (feel !== undefined) {
    if (!isObject(feel)) throw new PocketRulesError(`${label}.feel must be an object { center, divisor }, got ${String(feel)}`);
    closedKeys(feel, ["center", "divisor"], `${label}.feel`, "the judgment's feel");
    finite(feel.center, `${label}.feel.center`);
    positive(feel.divisor, `${label}.feel.divisor`);
  }
  if (throwaway !== undefined) {
    if (!isObject(throwaway)) throw new PocketRulesError(`${label}.throwaway must be an object { base, terms }, got ${String(throwaway)}`);
    closedKeys(throwaway, ["base", "terms"], `${label}.throwaway`, "the judgment's throwaway");
    finite(throwaway.base, `${label}.throwaway.base`);
    oneOf(throwaway.terms, JUDGMENT_TERMS, `the throwaway's terms (${label}.throwaway.terms)`);
  }
  if (holdAtClockEnd !== undefined && typeof holdAtClockEnd !== "boolean") {
    throw new PocketRulesError(`${label}.holdAtClockEnd must be a boolean, got ${String(holdAtClockEnd)}`);
  }
  return block as unknown as JudgmentTunables;
}

const SITUATION_FIXES_BLOCK = "the situation fixes' block (game.situationFixes)";

/**
 * ADR-089 step 8a: the situation fixes are a `pocket-1` rule, so the block is refused without the block clock
 * (`legacy`, and kind T) or without the rules stamp, and so is a block that is not exactly its two booleans.
 * A block with both off is a bundle: it fixes nothing, and still publishes the flag and fills the play state.
 */
function assertSituationFixes(tunables: Tunables): void {
  const block: unknown = tunables.game.situationFixes;
  if (block === undefined) return;
  const label = "game.situationFixes";
  if (!isObject(block)) throw new PocketRulesError(`${SITUATION_FIXES_BLOCK} must be an object, got ${String(block)}`);
  closedKeys(block, ["twoMinuteOnHalves", "goalToGo"], label, "the situation fixes");
  isBoolean(block.twoMinuteOnHalves, `${label}.twoMinuteOnHalves`);
  isBoolean(block.goalToGo, `${label}.goalToGo`);
  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${SITUATION_FIXES_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${SITUATION_FIXES_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
}

const SITUATION_BLOCK = "the situation term's block (pocket.situation)";
const SITUATION_WEIGHTS = ["sticks", "halfEnd", "trailingLate"] as const;
const SITUATION_MIX = ["sticksFactor", "halfEnd", "trailingLate"] as const;
const SITUATION_PLACES = ["count", "mustAct", "contact", "deadline"] as const;

/**
 * ADR-089 step 8b (R66): the situation term is a `pocket-1` rule that reads the period and the scores
 * step 8a put on the play state, so the block is refused without the block clock (`legacy`, and kind T),
 * without the rules stamp or without `game.situationFixes`, and so is a block with any leaf missing,
 * unknown or of the wrong type.
 */
function assertSituationTerm(tunables: Tunables): void {
  const block: unknown = tunables.pocket.situation;
  if (block === undefined) return;
  const label = "pocket.situation";
  if (!isObject(block)) throw new PocketRulesError(`${SITUATION_BLOCK} must be an object, got ${String(block)}`);
  closedKeys(block, ["weights", "distanceCap", "mix", "places", "pointsPerSecond"], label, "the situation term");
  const part = (name: string, keys: readonly string[]): Readonly<Record<string, unknown>> => {
    const value: unknown = block[name];
    if (!isObject(value)) throw new PocketRulesError(`${label}.${name} must be an object { ${keys.join(", ")} }, got ${String(value)}`);
    closedKeys(value, keys, `${label}.${name}`, `the situation term's ${name}`);
    return value;
  };
  const weights = part("weights", SITUATION_WEIGHTS);
  for (const name of SITUATION_WEIGHTS) finite(weights[name], `${label}.weights.${name}`);
  const mix = part("mix", SITUATION_MIX);
  for (const name of SITUATION_MIX) {
    const share = mix[name];
    finite(share, `${label}.mix.${name}`);
    if ((share as number) < 0 || (share as number) > 1) {
      throw new PocketRulesError(`${label}.mix.${name} must be a share from 0 to 1, got ${String(share)}`);
    }
  }
  const places = part("places", SITUATION_PLACES);
  for (const name of SITUATION_PLACES) isBoolean(places[name], `${label}.places.${name}`);
  positive(block.distanceCap, `${label}.distanceCap`);
  if (!Number.isInteger(block.distanceCap)) {
    throw new PocketRulesError(`${label}.distanceCap must be a whole number above 0, got ${String(block.distanceCap)}`);
  }
  finite(block.pointsPerSecond, `${label}.pointsPerSecond`);
  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${SITUATION_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${SITUATION_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
  if (tunables.game.situationFixes === undefined) {
    throw new PocketRulesError(`${SITUATION_BLOCK} without ${SITUATION_FIXES_BLOCK}: it reads the period and the scores that block puts on the play state`);
  }
}

const PROTECTION_BLOCK = "the protection block (pocket.protection)";
const HELP_SCOPES = ["MAX_PROTECT", "EVERY_SPARE"] as const;

/**
 * ADR-089 step 9: the protection block is a `pocket-1` rule read on the gradual clock, so the block is
 * refused without the block clock (`legacy`, and kind T) or without the rules stamp, and so is a block with
 * any leaf missing, unknown or of the wrong value.
 */
function assertProtection(tunables: Tunables): void {
  const block: unknown = tunables.pocket.protection;
  if (block === undefined) return;
  const label = "pocket.protection";
  if (!isObject(block)) throw new PocketRulesError(`${PROTECTION_BLOCK} must be an object { help }, got ${String(block)}`);
  closedKeys(block, ["help"], label, "the protection block");
  const help: unknown = block.help;
  if (!isObject(help)) throw new PocketRulesError(`${label}.help must be an object { scope, maxProtectMinBlockers, divisor }, got ${String(help)}`);
  closedKeys(help, ["scope", "maxProtectMinBlockers", "divisor"], `${label}.help`, "the protection block's help");
  oneOf(help.scope, HELP_SCOPES, `the help's scope (${label}.help.scope)`);
  positive(help.maxProtectMinBlockers, `${label}.help.maxProtectMinBlockers`);
  if (!Number.isInteger(help.maxProtectMinBlockers)) {
    throw new PocketRulesError(`${label}.help.maxProtectMinBlockers must be a whole number above 0, got ${String(help.maxProtectMinBlockers)}`);
  }
  finite(help.divisor, `${label}.help.divisor`);
  if ((help.divisor as number) < 1) {
    throw new PocketRulesError(`${label}.help.divisor must be 1 or more (help never adds to a rusher), got ${String(help.divisor)}`);
  }
  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${PROTECTION_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${PROTECTION_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
}

const WINDOW_BLOCK = "the throwing-window block (pocket.window)";

/**
 * ADR-089 M.25 R74: the throwing-window block is a `pocket-1` rule, so it is refused without the block clock
 * (`legacy`, and kind T) or without the rules stamp, and so is a block with any leaf missing, unknown or of
 * the wrong value.
 */
function assertWindow(tunables: Tunables): void {
  const block: unknown = tunables.pocket.window;
  if (block === undefined) return;
  const label = "pocket.window";
  if (!isObject(block)) throw new PocketRulesError(`${WINDOW_BLOCK} must be an object { read, contest, sticks }, got ${String(block)}`);
  closedKeys(block, ["read", "contest", "sticks"], label, "the throwing-window block");
  const part = (name: string, keys: readonly string[]): Readonly<Record<string, unknown>> => {
    const value: unknown = block[name];
    if (!isObject(value)) throw new PocketRulesError(`${label}.${name} must be an object { ${keys.join(", ")} }, got ${String(value)}`);
    closedKeys(value, keys, `${label}.${name}`, `the throwing-window block's ${name}`);
    return value;
  };
  const read = part("read", ["windowTerm"]);
  isBoolean(read.windowTerm, `${label}.read.windowTerm`);
  const contest = part("contest", ["windowTerm", "tightLine"]);
  isBoolean(contest.windowTerm, `${label}.contest.windowTerm`);
  finite(contest.tightLine, `${label}.contest.tightLine`);
  const sticks = part("sticks", ["on", "perYard", "cap"]);
  isBoolean(sticks.on, `${label}.sticks.on`);
  finite(sticks.perYard, `${label}.sticks.perYard`);
  if ((sticks.perYard as number) < 0) {
    throw new PocketRulesError(`${label}.sticks.perYard must be 0 or more (the discount never adds), got ${String(sticks.perYard)}`);
  }
  finite(sticks.cap, `${label}.sticks.cap`);
  if (!Number.isInteger(sticks.cap) || (sticks.cap as number) < 0) {
    throw new PocketRulesError(`${label}.sticks.cap must be a whole number of 0 or more, got ${String(sticks.cap)}`);
  }
  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${WINDOW_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${WINDOW_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
}

const TIMING_BLOCK = "the timing block (pocket.timing)";
const DEPTH_CLASSES = ["QUICK", "SHORT", "INTERMEDIATE", "DEEP"] as const;
const HURRY_CLOSINGS: readonly HurryClosing[] = ["FREE"];

/**
 * ADR-089 M.34: the passer's timing block is a `pocket-1` rule on the gradual clock, built on step 5a's
 * clean-pocket block (its count, floor and expiry bar), so it is refused without any of them, without the rules
 * stamp, or with a leaf missing, unknown or of the wrong value. `pace` also needs the throwing motion: its
 * in-tick release is published on `THROW.releaseSeconds`.
 */
function assertTiming(tunables: Tunables): void {
  const block: unknown = tunables.pocket.timing;
  if (block === undefined) return;
  const label = "pocket.timing";
  if (!isObject(block)) throw new PocketRulesError(`${TIMING_BLOCK} must be an object { pace, hurry }, got ${String(block)}`);
  closedKeys(block, ["pace", "hurry"], label, "the timing block");
  const part = (value: unknown, name: string, keys: readonly string[]): Readonly<Record<string, unknown>> => {
    if (!isObject(value)) throw new PocketRulesError(`${name} must be an object { ${keys.join(", ")} }, got ${String(value)}`);
    closedKeys(value, keys, name, `the timing block's ${name}`);
    return value;
  };
  const pace = part(block.pace, `${label}.pace`, ["on", "readySeconds", "lookSeconds", "spreadSeconds", "ratingSd"]);
  isBoolean(pace.on, `${label}.pace.on`);
  const ready = part(pace.readySeconds, `${label}.pace.readySeconds`, DEPTH_CLASSES);
  for (const c of DEPTH_CLASSES) positive(ready[c], `${label}.pace.readySeconds.${c}`);
  positive(pace.lookSeconds, `${label}.pace.lookSeconds`);
  finite(pace.spreadSeconds, `${label}.pace.spreadSeconds`);
  if ((pace.spreadSeconds as number) < 0) {
    throw new PocketRulesError(`${label}.pace.spreadSeconds must be 0 or more, got ${String(pace.spreadSeconds)}`);
  }
  positive(pace.ratingSd, `${label}.pace.ratingSd`);
  const hurry = part(block.hurry, `${label}.hurry`, ["on", "closing"]);
  isBoolean(hurry.on, `${label}.hurry.on`);
  if (hurry.closing !== undefined) {
    oneOf(hurry.closing, HURRY_CLOSINGS, `the hurry's closing test (${label}.hurry.closing)`);
    if (hurry.on !== true) {
      throw new PocketRulesError(`${label}.hurry.closing without ${label}.hurry.on: there is no hurry for it to narrow`);
    }
  }
  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${TIMING_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${TIMING_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
  if (tunables.pocket.cleanPocket === undefined) {
    throw new PocketRulesError(`${TIMING_BLOCK} without ${CLEAN_POCKET_BLOCK}: it reads that block's count, floor and expiry bar`);
  }
  if (pace.on === true && tunables.throwExec.motion === undefined) {
    throw new PocketRulesError(`${label}.pace without ${MOTION_BLOCK}: the release inside a tick is published on THROW.releaseSeconds`);
  }
}

/** The block as the play reads it: `undefined` when absent or with both parts off, so no new line runs. */
function timingOf(tunables: Tunables): TimingTunables | undefined {
  const block = tunables.pocket.timing;
  return block === undefined || (!block.pace.on && !block.hurry.on) ? undefined : block;
}

const CHASE_BLOCK = "the chase block (pocket.chase)";
const CHASE_LOSS_SPOTS: readonly ChaseLossSpot[] = ["MET", "DEPTH"];
const CHASE_LANES = ["LW", "LH", "C", "RH", "RW"] as const;
const CHASE_BANDS = ["BACKFIELD", "SHORT", "INTERMEDIATE", "DEEP", "VERY_DEEP"] as const;
const CHASE_RUN_KEYS = [
  "on", "angleDegrees", "tuckSpeedYardsPerSecond", "runLaneOutYards", "laneXYards", "zoneDepthYards",
  "zoneStartSeconds", "manFindSeconds", "rusherStartSeconds", "maxSeconds", "lossSpot",
] as const;

/**
 * ADR-089 M.41: the sack fix's block is a `pocket-1` rule on the gradual clock, built on step 5a's clean-pocket
 * block, so it is refused without them or the rules stamp, or with a leaf missing, unknown or of the wrong value.
 * `run` also needs what it reads: the free-run clock and the places (his and the rushers' spots), the deadline
 * pick (the run it replaces), the escape's direction (his side) and the `ZERO_GAIN_ONLY` start (the run it starts
 * elsewhere). `room` reads the chase, so it needs `run`; `takeoff` reads the drop floor.
 */
function assertChase(tunables: Tunables): void {
  const block: unknown = tunables.pocket.chase;
  if (block === undefined) return;
  const label = "pocket.chase";
  if (!isObject(block)) throw new PocketRulesError(`${CHASE_BLOCK} must be an object { run, room, takeoff }, got ${String(block)}`);
  closedKeys(block, ["run", "room", "takeoff"], label, "the chase block");
  const part = (value: unknown, name: string, keys: readonly string[]): Readonly<Record<string, unknown>> => {
    if (!isObject(value)) throw new PocketRulesError(`${name} must be an object { ${keys.join(", ")} }, got ${String(value)}`);
    closedKeys(value, keys, name, `the chase block's ${name}`);
    return value;
  };
  const zeroOrMore = (value: unknown, what: string): void => {
    finite(value, what);
    if ((value as number) < 0) throw new PocketRulesError(`${what} must be 0 or more, got ${String(value)}`);
  };
  const run = part(block.run, `${label}.run`, CHASE_RUN_KEYS);
  isBoolean(run.on, `${label}.run.on`);
  zeroOrMore(run.angleDegrees, `${label}.run.angleDegrees`);
  if ((run.angleDegrees as number) >= 90) {
    throw new PocketRulesError(`${label}.run.angleDegrees must be under 90, got ${String(run.angleDegrees)}`);
  }
  for (const key of ["tuckSpeedYardsPerSecond", "runLaneOutYards", "zoneStartSeconds", "manFindSeconds", "rusherStartSeconds"] as const) {
    zeroOrMore(run[key], `${label}.run.${key}`);
  }
  positive(run.maxSeconds, `${label}.run.maxSeconds`);
  const lanes = part(run.laneXYards, `${label}.run.laneXYards`, CHASE_LANES);
  for (const lane of CHASE_LANES) finite(lanes[lane], `${label}.run.laneXYards.${lane}`);
  const depths = part(run.zoneDepthYards, `${label}.run.zoneDepthYards`, CHASE_BANDS);
  for (const band of CHASE_BANDS) zeroOrMore(depths[band], `${label}.run.zoneDepthYards.${band}`);
  oneOf(run.lossSpot, CHASE_LOSS_SPOTS, `where a run met behind the line ends (${label}.run.lossSpot)`);
  const room = part(block.room, `${label}.room`, ["on", "pointsPerYard", "pivotYards", "maxPoints"]);
  isBoolean(room.on, `${label}.room.on`);
  zeroOrMore(room.pointsPerYard, `${label}.room.pointsPerYard`);
  finite(room.pivotYards, `${label}.room.pivotYards`);
  zeroOrMore(room.maxPoints, `${label}.room.maxPoints`);
  const takeoff = part(block.takeoff, `${label}.takeoff`, ["on"]);
  isBoolean(takeoff.on, `${label}.takeoff.on`);

  if (tunables.passRush.repClock === undefined) {
    throw new PocketRulesError(`${CHASE_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule`);
  }
  if (tunables.engineRules === undefined) {
    throw new PocketRulesError(`${CHASE_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
  }
  if (tunables.pocket.cleanPocket === undefined) {
    throw new PocketRulesError(`${CHASE_BLOCK} without ${CLEAN_POCKET_BLOCK}: it reads that block's drop floor`);
  }
  if (room.on === true && run.on !== true) {
    throw new PocketRulesError(`${label}.room without ${label}.run: the room is the chase's first meeting`);
  }
  if (takeoff.on === true && tunables.pocket.cleanPocket.dropFloor === undefined) {
    throw new PocketRulesError(`${label}.takeoff without pocket.cleanPocket.dropFloor: it holds him to that floor`);
  }
  if (run.on === true) {
    const outs = tunables.pocket.outs;
    const missing = [
      ...(tunables.blitzPickup.freeRun === undefined ? ["blitzPickup.freeRun"] : []),
      ...(tunables.pocket.places === undefined ? ["pocket.places"] : []),
      ...(outs?.deadlinePick === undefined ? ["pocket.outs.deadlinePick"] : []),
      ...(outs?.direction !== true ? ["pocket.outs.direction"] : []),
      ...(outs?.scrambleStart !== "ZERO_GAIN_ONLY" ? ["pocket.outs.scrambleStart ZERO_GAIN_ONLY"] : []),
    ];
    if (missing.length > 0) throw new PocketRulesError(`${label}.run without ${missing.join(", ")}`);
  }
}

/** The block as the play reads it: `undefined` when absent or with every part off, so no new line runs. */
function chaseOf(tunables: Tunables): ChaseTunables | undefined {
  const block = tunables.pocket.chase;
  return block === undefined || (!block.run.on && !block.room.on && !block.takeoff.on) ? undefined : block;
}

/** ADR-089 step 7: the hemmed-in pick (plan §2.14): its two lists of three appeals, the FORCE target's raise and the drill. */
function checkHemmed(block: unknown): void {
  const label = "pocket.feel.hemmed";
  if (!isObject(block)) throw new PocketRulesError(`${label} must be an object { outside, inside, forceTargetRaise, drill }, got ${String(block)}`);
  closedKeys(block, ["outside", "inside", "forceTargetRaise", "drill"], label, "the hemmed-in pick");
  for (const side of ["outside", "inside"] as const) {
    const list: unknown = block[side];
    const names = HEMMED_LISTS[side];
    if (!Array.isArray(list) || list.length !== names.length) {
      throw new PocketRulesError(`${label}.${side} must be a list of ${String(names.length)} appeals, in the declared order ${names.join(", ")}, got ${JSON.stringify(list)}`);
    }
    (list as unknown[]).forEach((spec, i) => checkAppeal(spec, `${label}.${side}[${String(i)}]`));
  }
  exactLeaves(block, { forceTargetRaise: FORCE_TARGET_RAISE }, label, "CHOSEN, AM-21 hemmed");
  oneOf(block.drill, HEMMED_DRILLS, `the hemmed-in drill (${label}.drill)`);
}

/**
 * ADR-089 step 7: the feel block's dials (step-7 plan §1.2). A key the block does not have is
 * refused by name. The guess and the box feel are required, each from its closed set. The guess's
 * tick reading and miss sizes are present exactly when the guess is from pocketFeel, and the
 * tackle-box answer and the wrong-feel chance exactly when the box feel is, as step 6's `caughtSeen`
 * is present exactly when its part is on. The box feel is read only at the hemmed-in pick, and a
 * wrong throwaway is a throwaway there, so each needs the hemmed-in pick. A block at the truth with
 * no part is accepted (it plays the first half, JFE's and P-18c's case).
 */
function checkFeel(block: unknown): FeelTunables {
  if (!isObject(block)) throw new PocketRulesError(`${FEEL_BLOCK} must be an object, got ${String(block)}`);
  const leaf = (name: string): string => `pocket.feel.${name}`;
  closedKeys(block, FEEL_KEYS, "pocket.feel", "the feel block");
  const guess = oneOf(block.guess, GUESS_READINGS, `his guess (${leaf("guess")})`);
  if (guess === "POCKET_FEEL") {
    oneOf(block.guessTick, GUESS_TICKS, `the guess's tick reading (${leaf("guessTick")}), required with his guess from pocketFeel,`);
    exactObject(block.missSize, FEEL_CURVE, leaf("missSize"), "CHOSEN, AM-21 missSizes");
  } else {
    for (const name of ["guessTick", "missSize"] as const) {
      if (block[name] !== undefined) {
        throw new PocketRulesError(`${leaf(name)} with his guess at the truth (${leaf("guess")} TRUTH): it is read only by his guess from pocketFeel`);
      }
    }
  }
  const boxFeel = oneOf(block.boxFeel, BOX_FEEL_READINGS, `his feel for the tackle box (${leaf("boxFeel")})`);
  if (boxFeel === "FEEL") {
    oneOf(block.boxRating, BOX_RATINGS, `the tackle-box answer (${leaf("boxRating")}), required with his feel for the tackle box,`);
    exactObject(block.boxChance, FEEL_CURVE, leaf("boxChance"), "CHOSEN, step-7 plan §2.13");
    if (block.hemmed === undefined) {
      throw new PocketRulesError(`his feel for the tackle box (${leaf("boxFeel")} FEEL) without the hemmed-in pick (${leaf("hemmed")}): it is read only at that pick`);
    }
  } else {
    for (const name of ["boxRating", "boxChance"] as const) {
      if (block[name] !== undefined) {
        throw new PocketRulesError(`${leaf(name)} with his feel for the tackle box at the truth (${leaf("boxFeel")} TRUTH): it is read only by that feel`);
      }
    }
  }
  if (block.hemmed !== undefined) checkHemmed(block.hemmed);
  if (block.grounding !== undefined) {
    oneOf(block.grounding, GROUNDING_ANSWERS, `the grounding answer (${leaf("grounding")})`);
    if (block.hemmed === undefined) {
      throw new PocketRulesError(`the grounding answer (${leaf("grounding")}) without the hemmed-in pick (${leaf("hemmed")}): a wrong throwaway is a throwaway at that pick`);
    }
  }
  return block as unknown as FeelTunables;
}

/**
 * ADR-089 step 4: the motion's dials (plan §1.1). rho0 and rhoD above 0; the reading from its closed
 * set; and over the whole rating scale rho must be 0 or more (the ball never leaves before the
 * decision) and below one tick step (the motion never reaches the next tick of the grid, so a
 * throw never leaves its decision tick's release bin and a threat ARRIVED on the next tick is never
 * inside it; with rho0 0.3 and rhoD 400 it runs 0.2275 to 0.475 s).
 */
function checkMotion(block: unknown, tickStepSeconds: number): MotionTunables {
  if (!isObject(block)) throw new PocketRulesError(`${MOTION_BLOCK} must be an object, got ${String(block)}`);
  positive(block.rho0, "throwExec.motion.rho0");
  positive(block.rhoD, "throwExec.motion.rhoD");
  oneOf(block.reading, MOTION_READINGS, "the motion's arrival reading (throwExec.motion.reading)");
  const rho0 = block.rho0 as number;
  const rhoD = block.rhoD as number;
  const longest = rho0 - (ATTR_SCALE.min - 70) / rhoD;
  const shortest = rho0 - (ATTR_SCALE.max - 70) / rhoD;
  if (shortest < 0) {
    throw new PocketRulesError(
      `the throwing motion (throwExec.motion) runs ${String(shortest)} s at release ${String(ATTR_SCALE.max)}: rho must be 0 or more over the rating scale`,
    );
  }
  if (!(longest < tickStepSeconds)) {
    throw new PocketRulesError(
      `the throwing motion (throwExec.motion) runs ${String(longest)} s at release ${String(ATTR_SCALE.min)}: rho must stay below one tick step (${String(tickStepSeconds)} s) over the rating scale`,
    );
  }
  return block as unknown as MotionTunables;
}

/**
 * ADR-089 step 3's part of a stamped bundle's rules (plan §2.1), checked after the clock: each
 * block's own dials; the late block refused on shape L while P17 is not in contracts; reading C
 * with a late block and reading A without one refused; `threatGeometry` from the free-run block
 * and P5.
 */
function step3RulesOf(tunables: Tunables, petitions: ContractPetitions): PocketStep3Rules {
  const freeRunBlock: unknown = tunables.blitzPickup.freeRun;
  const lateBlockBlock: unknown = tunables.blitzPickup.lateBlock;
  const climbLaneBlock: unknown = tunables.pocket.climbLane;
  const freeRun = freeRunBlock === undefined ? undefined : checkFreeRun(freeRunBlock);
  const lateBlock = lateBlockBlock === undefined ? undefined : checkLateBlock(lateBlockBlock);
  const climbLane: PocketClimbLane =
    climbLaneBlock === undefined ? "INTERIOR" : oneOf(climbLaneBlock, CLIMB_LANES, "the climb lane rule (pocket.climbLane)");
  if (lateBlock !== undefined && !petitions.P17) {
    throw new PocketRulesError(
      "the late block (blitzPickup.lateBlock) on shape L (passRush.repClock) is refused until petition P17's doc text (the late block's rolled tick) is in contracts",
    );
  }
  if (freeRun?.reading === "C" && lateBlock !== undefined) {
    throw new PocketRulesError(
      "reading C (blitzPickup.freeRun.reading) puts every free runner on the free-run clock, touched men 0.5 s later, so it runs no late block (blitzPickup.lateBlock)",
    );
  }
  if (freeRun?.reading === "A" && lateBlock === undefined) {
    throw new PocketRulesError(
      "reading A (blitzPickup.freeRun.reading) makes every lost block a late block, so it needs the late block (blitzPickup.lateBlock)",
    );
  }
  return { freeRun, lateBlock, climbLane, threatGeometry: freeRun !== undefined && petitions.P5 };
}

/**
 * Whether the tunables play today's rules, `LEGACY`: no `pocket-1` block and no stamp, the one
 * case in which `pocketRulesOf` returns `LEGACY`. It validates nothing and never throws, so the
 * game loop can ask it before every snap (ADR-090 step 3 plays the stem and the count read only
 * under `legacy`, agreed with ADR-089's step 3) while a bundle `pocketRulesOf` refuses is still
 * refused where it always was, at the top of the pass play that runs it.
 */
export function playsLegacyRules(tunables: Tunables): boolean {
  const { repClock, approach } = tunables.passRush;
  return (
    tunables.engineRules === undefined &&
    !namesDeletedBlockClock(tunables) &&
    repClock === undefined &&
    approach === undefined &&
    tunables.pocket.forcing === undefined &&
    step3BlocksOf(tunables).length === 0 &&
    step4BlocksOf(tunables).length === 0 &&
    tunables.pocket.cleanPocket === undefined &&
    tunables.pocket.outs === undefined &&
    tunables.pocket.sight === undefined &&
    tunables.pocket.feel === undefined &&
    tunables.pocket.judgment === undefined &&
    tunables.pocket.situation === undefined &&
    tunables.pocket.protection === undefined &&
    tunables.pocket.window === undefined &&
    tunables.pocket.timing === undefined &&
    tunables.pocket.chase === undefined &&
    tunables.game.situationFixes === undefined &&
    step8BlocksOf(tunables).length === 0
  );
}

/**
 * ADR-089 step 4 (plan §1.2, critique 3 B1): whether the game loop plays the stem and the count read
 * before this snap, which today's line does: true under `legacy` and for kind T ("today's line plus
 * contact", arms D3 and D4: A0's settings plus contact, and nothing else), false otherwise. Like
 * `playsLegacyRules` it validates nothing and never throws; a T-shaped tree the rules refuse is still
 * refused at the top of the pass play that runs it (and today every step-4 tree is, by the gates).
 */
export function playsTodaysLine(tunables: Tunables): boolean {
  // The T branch is reached only by a tree carrying the contact block, which no rule set of steps 1
  // to 3 (nor DEFAULT_TUNABLES) does: under them this is `playsLegacyRules`, call for call (P-18).
  return playsLegacyRules(tunables) || (tunables.pocket.contact !== undefined && isTodaysLinePlusContactTree(tunables));
}

/**
 * Kind T's shape: a stamp, the approach card, the contact block, and no clock, forcing, step-3 block,
 * motion, clean-pocket block, outs block, sight block or feel block.
 */
function isTodaysLinePlusContactTree(tunables: Tunables): boolean {
  const { repClock, approach } = tunables.passRush;
  return (
    tunables.engineRules !== undefined &&
    !namesDeletedBlockClock(tunables) &&
    repClock === undefined &&
    approach !== undefined &&
    tunables.pocket.forcing === undefined &&
    step3BlocksOf(tunables).length === 0 &&
    tunables.pocket.contact !== undefined &&
    tunables.throwExec.motion === undefined &&
    tunables.pocket.cleanPocket === undefined &&
    tunables.pocket.outs === undefined &&
    tunables.pocket.sight === undefined &&
    tunables.pocket.feel === undefined &&
    tunables.pocket.judgment === undefined &&
    tunables.pocket.situation === undefined &&
    tunables.pocket.protection === undefined &&
    tunables.pocket.window === undefined &&
    tunables.pocket.timing === undefined &&
    tunables.pocket.chase === undefined &&
    tunables.game.situationFixes === undefined &&
    step8BlocksOf(tunables).length === 0
  );
}

/**
 * The rules this play runs under, from the tunables it was handed. Pure, and called once a play
 * at the top of `simulatePassPlay`, before any die: a refusal throws before the stream begins.
 */
export function pocketRulesOf(tunables: Tunables): PocketRules {
  return pocketRulesUnder(tunables, IN_CONTRACTS);
}

/**
 * `pocketRulesOf` with the two petitions given (plan §3.3, §3.4). The play always reads the
 * constants (`pocketRulesOf`); a test gives its own pair to reach what a granted petition opens.
 */
export function pocketRulesUnder(tunables: Tunables, petitions: ContractPetitions): PocketRules {
  assertNoDeletedBlockClock(tunables);
  if (playsLegacyRules(tunables)) return LEGACY;
  assertJudgmentBase(tunables);
  assertSituationFixes(tunables);
  assertSituationTerm(tunables);
  assertProtection(tunables);
  assertWindow(tunables);
  assertTiming(tunables);
  assertChase(tunables);
  const stamp = tunables.engineRules;
  const { repClock, approach } = tunables.passRush;
  const forcingBlock = tunables.pocket.forcing;
  const step3Blocks = step3BlocksOf(tunables);
  const step4Blocks = step4BlocksOf(tunables);
  const contactBlock: unknown = tunables.pocket.contact;
  const motionBlock: unknown = tunables.throwExec.motion;
  const cleanPocketBlock: unknown = tunables.pocket.cleanPocket;
  const outsBlock: unknown = tunables.pocket.outs;
  const sightBlock: unknown = tunables.pocket.sight;
  const feelBlock: unknown = tunables.pocket.feel;
  const step7Blocks = step7BlocksOf(tunables);
  const clocks = repClock === undefined ? 0 : 1;

  if (clocks === 1 && approach === undefined) {
    throw new PocketRulesError("a block clock without the approach card (passRush.approach); pocket-1 publishes the approach on every threat");
  }
  // ADR-089 step 4: the card without a clock is kind T's, and only with the contact block.
  if (clocks === 0 && approach !== undefined && contactBlock === undefined) {
    throw new PocketRulesError("the approach card (passRush.approach) without a block clock (passRush.repClock)");
  }
  // ADR-089 step 2: a forcing block alone is refused, never ignored.
  if (forcingBlock !== undefined && clocks === 0) {
    throw new PocketRulesError("the forcing block (pocket.forcing) without a block clock (passRush.repClock); it is a pocket-1 rule");
  }
  if (forcingBlock !== undefined && stamp === undefined) {
    throw new PocketRulesError("the forcing block (pocket.forcing) without its rules stamp (engineRules { name, overlayDigest })");
  }
  // ADR-089 step 3: a step-3 block under legacy (no block clock), or without its stamp, is refused, never ignored.
  for (const block of step3Blocks) {
    if (clocks === 0) {
      throw new PocketRulesError(`${block.name} without a block clock (passRush.repClock); it is a pocket-1 rule`);
    }
    if (stamp === undefined) {
      throw new PocketRulesError(`${block.name} without its rules stamp (engineRules { name, overlayDigest })`);
    }
  }
  // ADR-089 step 4: a step-4 block without its stamp is refused, never ignored. Without a block
  // clock only kind T is accepted: the stamp, the approach card and the contact block, and none of
  // the forcing block (refused above), the step-3 blocks (refused above) and the motion.
  for (const block of step4Blocks) {
    if (stamp === undefined) {
      throw new PocketRulesError(`${block.name} without its rules stamp (engineRules { name, overlayDigest })`);
    }
  }
  // ADR-089 step 5a: the clean-pocket block is read on the block clock only. Under legacy (no block
  // clock, no stamp) and on kind T (no block clock) it is refused, and so is it without its stamp.
  if (cleanPocketBlock !== undefined) {
    if (clocks === 0) {
      throw new PocketRulesError(
        contactBlock === undefined
          ? `${CLEAN_POCKET_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only`
          : `${CLEAN_POCKET_BLOCK} on today's line plus contact (kind T), which has no block clock; it is read on the block clock only`,
      );
    }
    if (stamp === undefined) {
      throw new PocketRulesError(`${CLEAN_POCKET_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
    }
  }
  // ADR-089 step 6: the outs block is read on the block clock only, as the clean-pocket block is. Under
  // legacy (no block clock, no stamp) and on kind T (no block clock) it is refused, and so is it
  // without its stamp.
  if (outsBlock !== undefined) {
    if (clocks === 0) {
      throw new PocketRulesError(
        contactBlock === undefined
          ? `${OUTS_BLOCK} without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only`
          : `${OUTS_BLOCK} on today's line plus contact (kind T), which has no block clock; it is read on the block clock only`,
      );
    }
    if (stamp === undefined) {
      throw new PocketRulesError(`${OUTS_BLOCK} without its rules stamp (engineRules { name, overlayDigest })`);
    }
  }
  // ADR-089 step 7 (step-7 plan §1.2): the sight and feel blocks are read on the block clock once
  // `STEP7_ON_L_BUILT` is true (a test grants it with `STEP7_ON_L`). Under legacy (no block clock, no
  // stamp), on kind T (no block clock) and on the block clock while the constant is false each is
  // refused, and so is each without its stamp. The feel block needs
  // the sight block (his guess is of a man he has registered), and either needs the outs block (step
  // 7 builds on step 6).
  for (const block of step7Blocks) {
    if (clocks === 0) {
      throw new PocketRulesError(
        contactBlock === undefined
          ? `${block.name} without a block clock (passRush.repClock); it is a pocket-1 rule, read on the block clock only`
          : `${block.name} on today's line plus contact (kind T), which has no block clock; it is read on the block clock only`,
      );
    }
    if (stamp === undefined) {
      throw new PocketRulesError(`${block.name} without its rules stamp (engineRules { name, overlayDigest })`);
    }
    if (repClock !== undefined && !(petitions.STEP7_ON_L ?? STEP7_ON_L_BUILT)) {
      throw new PocketRulesError(
        `${block.name} on shape L (passRush.repClock) is refused while STEP7_ON_L is withheld: the doc text of a bull rusher's registration there is not in contracts`,
      );
    }
  }
  if (feelBlock !== undefined && sightBlock === undefined) {
    throw new PocketRulesError(`${FEEL_BLOCK} without ${SIGHT_BLOCK}: his guess is of a man he has registered, so the second half builds on the first`);
  }
  if (step7Blocks.length > 0 && outsBlock === undefined) {
    throw new PocketRulesError(
      `${step7Blocks.map((b) => b.name).join(" and ")} without ${OUTS_BLOCK}: step 7 builds on step 6 (the contact choice reads the in-pocket throwaway rule, the slide the side he breaks to, and the hemmed-in pick takes the spent case's place)`,
    );
  }
  if (clocks === 0 && motionBlock !== undefined) {
    throw new PocketRulesError(
      `${MOTION_BLOCK} without a block clock (passRush.repClock); today's line plus contact (kind T) runs the contact alone`,
    );
  }
  if (clocks === 0 && contactBlock !== undefined && approach === undefined) {
    throw new PocketRulesError(
      `${CONTACT_BLOCK} without a block clock needs the approach card (passRush.approach): today's line plus contact (kind T) labels every threat by the card's margin-only PUSH row`,
    );
  }
  if (stamp === undefined) {
    throw new PocketRulesError("a pocket-1 overlay without its rules stamp (engineRules { name, overlayDigest })");
  }
  if (clocks === 0 && contactBlock === undefined) {
    throw new PocketRulesError(`a rules stamp (${String(stamp.name)}) without a pocket-1 block; legacy carries no stamp`);
  }
  if (typeof stamp.name !== "string" || !POCKET_1_NAME.test(stamp.name)) {
    throw new PocketRulesError(`the rules stamp names ${String(stamp.name)}, which is not a pocket-1 rules name`);
  }
  if (typeof stamp.overlayDigest !== "string" || stamp.overlayDigest.length === 0) {
    throw new PocketRulesError(`the rules stamp ${stamp.name} carries no overlay digest`);
  }
  if (approach === undefined) throw new PocketRulesError("unreachable: a block clock without the approach card");
  range(approach.pushMinMargin, approach.pushMaxMargin, "the approach card's PUSH range");
  const rules: PublishedRules = Object.freeze({ name: stamp.name, overlayDigest: stamp.overlayDigest });
  const forcing = forcingOf(tunables);
  const contact = contactBlock === undefined ? undefined : checkContact(contactBlock);
  const motion = motionBlock === undefined ? undefined : checkMotion(motionBlock, tunables.clock.tickStepSeconds);
  const cleanPocket = cleanPocketBlock === undefined ? undefined : checkCleanPocket(cleanPocketBlock);
  const outs = outsBlock === undefined ? undefined : checkOuts(outsBlock);
  if (outs?.caughtAsContact === true && contact === undefined) {
    // ADR-089 step 6 (plan §2.8): the caught escape as contact is step 4's contest at the escape.
    throw new PocketRulesError(
      `the caught escape as contact (pocket.outs.caughtAsContact) without ${CONTACT_BLOCK}: it is step 4's contest at the escape, with that block's tilts, boundary, second arrival and shed delays`,
    );
  }
  const sight = sightBlock === undefined ? undefined : checkSight(sightBlock);
  const feel = feelBlock === undefined ? undefined : checkFeel(feelBlock);
  // ADR-089 step 7 (plan §1.2; ruling G): the blocked catcher's seen is step 6's leaf and a live man's his
  // registration's, so the two agree by registration. Under a registration that rolls (LOOKS or ONE_ROLL) a
  // man he has not registered is unseen, blocked or live, so SEEN is refused with either; under any other
  // (FIRST_LOOK, or a sight block with none) every man is seen, so UNSEEN_IF_UNREGISTERED is refused there.
  if (sight?.registration?.kind === "LOOKS" && outs?.caughtSeen === "SEEN") {
    throw new PocketRulesError(
      "the sight block's seen (pocket.sight.registration.seen FROM_SIGHT) with pocket.outs.caughtSeen SEEN: a live man he has not registered is unseen by sight, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)",
    );
  }
  if (sight?.registration?.kind === "ONE_ROLL" && outs?.caughtSeen === "SEEN") {
    throw new PocketRulesError(
      "the one roll (pocket.sight.registration ONE_ROLL) with pocket.outs.caughtSeen SEEN: a live man the one roll has not registered is unseen, so a blocked catcher he has not registered must be too (pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED)",
    );
  }
  if (sight !== undefined && sight.registration?.kind !== "LOOKS" && sight.registration?.kind !== "ONE_ROLL" && outs?.caughtSeen === "UNSEEN_IF_UNREGISTERED") {
    throw new PocketRulesError(
      "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED on a tree carrying the sight block without its seen (a registration that rolls, LOOKS or ONE_ROLL): a blocked catcher he has not registered is unseen only where a live man he has not registered is too",
    );
  }
  // ADR-089 step 7 (plan §2.7): the contact choice is a pick at step 4's contact, after the throw checks.
  if (sight?.contactChoice !== undefined && contact === undefined) {
    throw new PocketRulesError(`the contact choice (pocket.sight.contactChoice) without ${CONTACT_BLOCK}: it is a pick at that block's contact, before its contest`);
  }
  if (sight?.contactChoice !== undefined && contact?.order === "CONTEST_BEFORE_THROW") {
    throw new PocketRulesError(
      "the contact choice (pocket.sight.contactChoice) with the contact order CONTEST_BEFORE_THROW (pocket.contact.order, information only): the choice comes after the throw checks and before the contest, which that order runs before the throw checks",
    );
  }
  step4Gate(step4Blocks, petitions);
  if (outs !== undefined) step6Gate(outs, petitions);
  if (sight !== undefined || feel !== undefined) step7Gate(sight, feel, petitions);
  const placesBlock: unknown = tunables.pocket.places;
  const places =
    placesBlock === undefined
      ? undefined
      : checkPlaces(placesBlock, {
          clocks,
          stamp,
          freeRun: tunables.blitzPickup.freeRun,
          lateBlock: tunables.blitzPickup.lateBlock,
          contact: contactBlock,
          outs: outsBlock,
          sight,
          feel,
          forcing: forcingOf(tunables),
          collapsingWithinSeconds: tunables.arrival.collapsingWithinSeconds,
          petitions,
        });

  const judgment = tunables.pocket.judgment === undefined ? undefined : checkJudgment(tunables.pocket.judgment);

  if (clocks === 0) {
    if (contact === undefined) throw new PocketRulesError("unreachable: kind T without the contact block");
    const t: TodaysLinePlusContact = {
      kind: "T",
      approach,
      rules,
      forcing: "STEP_1",
      freeRun: undefined,
      lateBlock: undefined,
      climbLane: "INTERIOR",
      threatGeometry: false,
      contact,
      motion: undefined,
      cleanPocket: undefined,
      outs: undefined,
      sight: undefined,
      feel: undefined,
    };
    return Object.freeze(t);
  }
  const step4: PocketStep4Rules = { contact, motion };
  const step5: PocketStep5Rules = { cleanPocket };
  const step6: PocketStep6Rules = { outs };
  const step7: PocketStep7Rules = { sight, feel };

  if (repClock === undefined) throw new PocketRulesError("unreachable: no block clock");
  const timing = timingOf(tunables);
  const chase = chaseOf(tunables);
  positive(repClock.fullExpressionSeconds, "passRush.repClock.fullExpressionSeconds");
  // Shape L reads the step-7 blocks only when STEP7_ON_L is granted (else refused above, so both are undefined here).
  return Object.freeze({
    kind: "L",
    repClock,
    approach,
    rules,
    forcing,
    ...step3RulesOf(tunables, petitions),
    ...step4,
    ...step5,
    ...step6,
    ...step7,
    ...(places === undefined ? {} : { places }),
    ...(judgment === undefined ? {} : { judgment }),
    ...(timing === undefined ? {} : { timing }),
    ...(chase === undefined ? {} : { chase }),
  });
}

/**
 * ADR-089 step 4's gate (plan §1.1): while any of P6, P7 and P8 is not in contracts, a bundle
 * carrying a step-4 block is refused, before the first die, naming the blocks and the petitions
 * that are missing. A petition a test leaves out reads as its constant.
 */
function step4Gate(blocks: readonly { readonly name: string }[], petitions: ContractPetitions): void {
  if (blocks.length === 0) return;
  const missing = (
    [
      ["P6", petitions.P6 ?? P6_IN_CONTRACTS],
      ["P7", petitions.P7 ?? P7_IN_CONTRACTS],
      ["P8", petitions.P8 ?? P8_IN_CONTRACTS],
    ] as const
  )
    .filter(([, granted]) => !granted)
    .map(([name]) => name);
  if (missing.length === 0) return;
  throw new PocketRulesError(
    `${blocks.map((b) => b.name).join(" and ")} ${blocks.length === 1 ? "is" : "are"} refused until petitions P6, P7 and P8 are in contracts (not yet: ${missing.join(", ")}): a contact writes an arrival_contest CHECK and a QB_HIT, the throwing motion a QB_HIT and THROW.releaseSeconds`,
  );
}

/**
 * ADR-089 step 6's gate (step-6 plan §1.2, §10.1): were any of P9, P10, P11 and P12 not in contracts
 * (a test withholding one), a tree carrying the outs block would be refused, before the first die,
 * naming the petitions that are missing; every part off too, since the gate is on the block. Beside
 * it, the caught escape as contact is refused while P20 is out (its `QB_HIT.contactSeconds` is the
 * time the escape caught him, a reading the field's doc lists only with P20), and the unseen answer
 * while P21 is out (its `QB_HIT.seen` false on a catch from a block is P21's doc
 * text); P21 is out in the build. A petition a test leaves out reads as its
 * constant.
 */
function step6Gate(outs: OutsTunables, petitions: ContractPetitions): void {
  const missing = (
    [
      ["P9", petitions.P9 ?? P9_IN_CONTRACTS],
      ["P10", petitions.P10 ?? P10_IN_CONTRACTS],
      ["P11", petitions.P11 ?? P11_IN_CONTRACTS],
      ["P12", petitions.P12 ?? P12_IN_CONTRACTS],
    ] as const
  )
    .filter(([, granted]) => !granted)
    .map(([name]) => name);
  if (missing.length > 0) {
    throw new PocketRulesError(
      `${OUTS_BLOCK} is refused until petitions P9, P10, P11 and P12 are in contracts (not yet: ${missing.join(", ")}): the outs write an OUT_OF_POCKET throwaway, THROWAWAY.outsideTackleBox, QB_DECISION.direction and a scramble_drill CHECK`,
    );
  }
  if (outs.caughtAsContact && !(petitions.P20 ?? P20_IN_CONTRACTS)) {
    throw new PocketRulesError(
      "the caught escape as contact (pocket.outs.caughtAsContact) is refused until petition P20 is in contracts: its QB_HIT's contactSeconds is the time the escape caught him, a reading QB_HIT.contactSeconds' doc does not list yet",
    );
  }
  if (outs.caughtSeen === "UNSEEN_IF_UNREGISTERED" && !(petitions.P21 ?? P21_IN_CONTRACTS)) {
    throw new PocketRulesError(
      "pocket.outs.caughtSeen UNSEEN_IF_UNREGISTERED is refused until petition P21 is lifted: its QB_HIT.seen false on a catch from a block is P21's doc text",
    );
  }
}

/** The leaves of step 7 that read pocketFeel, each named as the registry refusal names it. */
function pocketFeelReaders(feel: FeelTunables | undefined): readonly string[] {
  if (feel === undefined) return [];
  return [
    ...(feel.guess === "POCKET_FEEL" ? ["his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)"] : []),
    ...(feel.boxRating === "POCKET_FEEL" ? ["the tackle-box answer pocketFeel (pocket.feel.boxRating POCKET_FEEL)"] : []),
    ...(feel.hemmed !== undefined ? ["the hemmed-in pick (pocket.feel.hemmed), whose LANE reads pocketFeel"] : []),
  ];
}

/**
 * ADR-089 step 7's gate (step-7 plan §1.2, §10.1 item 5), per leaf, as the first half's petitions
 * are: before the first die it refuses a registration of LOOKS or ONE_ROLL, an alarm leaf or a
 * contact-choice leaf while P13 is out (a look is a `pocket_sense` CHECK, and the alarm's and the
 * contact choice's picks are P13's labels); a slide leaf while P14 is out (QB_DECISION SLIDE_POCKET);
 * a sidestep leaf while P15 is out (QB_DECISION SIDESTEP and the `:dodge` contest); his guess from
 * pocketFeel or his feel for the tackle box while P22 is out (the `pocket_feel` and `box_feel`
 * CHECKs); the hemmed-in pick while P24 is out; the grounding call (CALL) while P23 is out; and his
 * guess from pocketFeel, the tackle-box answer pocketFeel or the hemmed-in pick (its LANE reads the
 * rating) while the registry has no pocketFeel (P19). Right after P13's registration check it refuses
 * a registration of ONE_ROLL while P13r is out (its `pocket_sense` CHECK in the one roll's own words),
 * then while P21r is out (`QB_HIT.seen`'s live clause, "sight by looks or the one roll"): ruling F's
 * two doc-only petitions, which gate code as P20 and P21 do. A registration of FIRST_LOOK alone, D15's tie,
 * the step-up sizing, the signs, the guess and the box feel at the truth and the grounding count are
 * gated by none. P21 stays step 6's check alone (`step6Gate`). A petition a test leaves out reads as
 * its constant; a test hands its own registry to see the P19 check refuse.
 */
export function step7Gate(
  sight: SightTunables | undefined,
  feel: FeelTunables | undefined,
  petitions: ContractPetitions,
  registry: AttributeRegistry = ATTRIBUTE_REGISTRY_V1,
): void {
  const refuse = (what: string, petition: string, why: string): never => {
    throw new PocketRulesError(`${what} is refused until petition ${petition} is lifted: ${why}`);
  };
  const p13 = petitions.P13 ?? P13_IN_CONTRACTS;
  const p14 = petitions.P14 ?? P14_IN_CONTRACTS;
  const p15 = petitions.P15 ?? P15_IN_CONTRACTS;
  const p22 = petitions.P22 ?? P22_IN_CONTRACTS;
  const p23 = petitions.P23 ?? P23_IN_CONTRACTS;
  const p24 = petitions.P24 ?? P24_IN_CONTRACTS;
  const p13r = petitions.P13r ?? P13R_IN_CONTRACTS;
  const p21r = petitions.P21r ?? P21R_IN_CONTRACTS;
  const registration = sight?.registration?.kind;
  if ((registration === "LOOKS" || registration === "ONE_ROLL") && !p13) {
    refuse(`the registration ${registration} (pocket.sight.registration)`, "P13", "each look is a pocket_sense CHECK, the kind P13 adds");
  }
  // Ruling F: the one roll's own words wait on P13r and P21r, after P13's check.
  if (registration === "ONE_ROLL" && !p13r) {
    refuse(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P13r",
      "its pocket_sense CHECK is the one roll at its own target, banded by its margin alone with no time term, which P13's words for the kind (one look a tick) do not describe yet",
    );
  }
  if (registration === "ONE_ROLL" && !p21r) {
    refuse(
      "the registration ONE_ROLL (pocket.sight.registration)",
      "P21r",
      "a live man the one roll has not registered is unseen at his hit, which QB_HIT.seen's doc with P21 allows only under sight by looks",
    );
  }
  if (sight?.cone !== undefined && !(petitions.P28A ?? P28A_IN_CONTRACTS)) {
    refuse("the vision cone (pocket.sight.cone)", "P28a", "a look's pocket_sense CHECK carries the cone's modifier and pocketFeel in testsAttrs, which the kind's doc names only with P28a");
  }
  if (sight?.alarm !== undefined && !p13) {
    refuse("the alarm (pocket.sight.alarm)", "P13", "its pick is a pocket_movement CHECK on :alarm, a label P13's roll accounting writes");
  }
  if (sight?.contactChoice !== undefined && !p13) {
    refuse("the contact choice (pocket.sight.contactChoice)", "P13", "its pick is a pocket_movement CHECK on :contact, a label P13's roll accounting writes");
  }
  if (sight?.slide !== undefined && !p14) {
    refuse("the slide (pocket.sight.slide)", "P14", "it writes QB_DECISION SLIDE_POCKET, the choice P14 adds");
  }
  if (sight?.sidestep !== undefined && !p15) {
    refuse("the sidestep (pocket.sight.sidestep)", "P15", "it writes QB_DECISION SIDESTEP, the choice P15 adds, and the :dodge contest, which arrival_contest's doc keeps for it");
  }
  if (feel?.guess === "POCKET_FEEL" && !p22) {
    refuse("his guess from pocketFeel (pocket.feel.guess POCKET_FEEL)", "P22", "each guess is a pocket_feel CHECK, a kind P22 adds");
  }
  if (feel?.boxFeel === "FEEL" && !p22) {
    refuse("his feel for the tackle box (pocket.feel.boxFeel FEEL)", "P22", "it is a box_feel CHECK, a kind P22 adds");
  }
  if (feel?.hemmed !== undefined && !p24) {
    refuse("the hemmed-in pick (pocket.feel.hemmed)", "P24", "its drill, its throwaway's cause and its CHECK's rollRef are P24's doc text");
  }
  if (feel?.grounding === "CALL" && !p23) {
    refuse(
      "the grounding call (pocket.feel.grounding CALL)",
      "P23",
      "its FOUL, the officials' roll, the PENALTY_OPTION and the PENALTY name a CHECK that is not a penalty_check, which their rollRef docs allow only with P23",
    );
  }
  const readers = pocketFeelReaders(feel);
  if (readers.length > 0 && !Object.prototype.hasOwnProperty.call(registry.attributes, POCKET_FEEL_ID)) {
    throw new PocketRulesError(
      `${readers.join(" and ")} ${readers.length === 1 ? "is" : "are"} refused while the attribute registry has no pocketFeel rating (petition P19)`,
    );
  }
}
