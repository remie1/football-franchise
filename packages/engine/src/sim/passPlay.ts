/**
 * The pass-play vertical slice: snap → tick loop → throw → catch → PLAY_RESULT.
 *
 * Pure: `(MatchGameState, PlayCalls, seed) → { events, newState }`. No I/O, no
 * globals, no mutation of the inputs, no randomness outside the injected PRNG.
 *
 * Out of slice by design (docs/design/match-engine.md sections not implemented
 * here): YAC (§13), the run game (§14), option routes (§9.5), §8.6's unseen
 * defender, penalties, weather/stamina/crowd noise (§16).
 *
 * §9.4 ZONE COVERAGE is live. Coverage is stated PER ASSIGNMENT rather than per
 * call, because a single `coverage: "MAN"` flag on the whole defence cannot
 * express what defences actually play — man underneath with a zone robber, three
 * deep and matched below, a fire zone with an end dropping. A receiver named by
 * no man assignment is played by whatever zone his route breaks into, and if
 * nobody is responsible for that cell he is uncovered, which is what a hole in a
 * zone is.
 *
 * §12 TIPPED BALLS is live. A deflection no longer terminates the play: the ball
 * is live, its recoverability is rolled, and every player near it gets an attempt
 * in Reaction order. A defensive recovery is an interception — a real source of
 * them the engine has never had.
 *
 * §7.2's "throw, move, or take hit" is complete as of the time-of-arrival patch:
 * a won rep starts a rusher TRAVELLING (`resolve/rushThreat.ts`), and the
 * quarterback answers with a stand-in, a climb, or an escape
 * (`resolve/pocketMovement.ts`, `resolve/scramble.ts`).
 *
 * §8.1's THREE READING SYSTEMS are live as of the progression patch. Before it,
 * the read pointer skipped past any receiver whose route had not developed, so
 * the quarterback's first look was whichever route happened to be ready — "throw
 * to whoever is open first" — and half-field, full-field and concept were the
 * same quarterback with different labels (CALIBRATION-BACKLOG 2b). He now works
 * his progression IN ORDER and does not skip; what differs between systems is
 * how well he can turn it loose BEFORE the break (`resolve/anticipation.ts`),
 * how long he will hold (§8.7's budget, which moves with anticipation rather
 * than separately from it), and how many reads he gets before the outlet.
 *
 * §5.3 / §7.3 / §7.4 ARE LIVE, and they retired the last `UnsupportedPlayCallError`
 * in the engine. A rusher no `ProtectionAssignment` names used to be refused;
 * `sim/preSnap.ts` now answers him — the slide takes him, the back who stayed in
 * contests him, or he is a FREE RUNNER with a time of arrival. That refusal was
 * what forced every caller to build blocking against the actual defensive card,
 * so protection was perfectly informed and pressure was biased downward
 * (`CALIBRATION-BACKLOG.md` entry 21).
 */
import { createRng, getAttr, playId as makePlayId } from "@ff/contracts";
import type { PlayerId, PlayerState, Rng, RollModifier, RushThreatState } from "@ff/contracts";
import { ATTR } from "../attrs.js";
import { chemistryLevel } from "../chemistry.js";
import { ARRIVAL_CONTEST_KIND, PlayEventLog } from "../events.js";
import type { ArrivalContestEmission, QbHitRecord, ThreatApproach } from "../events.js";
import { clamp, flatModifier, tierFor } from "../rolls.js";
import { TUNABLES } from "../tunables.js";
import { PLACES_PRESSURE_START, PLACES_PUSH_START } from "../tunables.js";
import { rankWithGiveGround } from "./giveGround.js";
import type { AlarmTableEntry, LateBlockTunables, ProtectionHelpTunables, StepUpSizingTunables, Tunables, WindowTunables } from "../tunables.js";
import type {
  ContestPosition,
  CoverageAssignment,
  CoverageShell,
  CoverageTechnique,
  FieldZone,
  MatchGameState,
  PassPlayStartPayload,
  ThrowingWindowPayload,
  PlayCalls,
  RouteAssignment,
  RunGap,
  RunSide,
  RushAlignment,
  RushMove,
  SimulationResult,
  StuntCall,
  ThrowType,
} from "../types.js";
import { assertCoherentPlayCall } from "../validate/playCall.js";
import { applyPlayOutcome } from "./outcome.js";
import type { PlayOutcome } from "./outcome.js";
import { readPreSnap, resolvePickups, resolveStunts } from "./preSnap.js";
import type { RushPlans, RushPlan } from "./preSnap.js";
import { assertSnapPictureFor, timeFreeRunners } from "./freeRunTiming.js";
import { readOfReceiver } from "./cone.js";
import { freeRunRatingsOf } from "../resolve/freeRun.js";
import { feltStatusTunables, pocketStatusWithFelt } from "./feltStatus.js";
import { PlacesBook, PlacesError, buildFrame, engagedManOf, pileReached, pushStepYards, tenth } from "./places.js";
import type { EngagedMan, Place, RunnerSpec } from "./places.js";
import { judgmentThrowawayAppeal } from "./judgment.js";
import { chaseMeetings, chaseMen, chaseZoneOf, roomTerm } from "./chase.js";
import type { ChaseMeeting } from "./chase.js";
import { PocketRulesError, pocketRulesOf, pocketRulesUnder } from "./pocketRules.js";
import { bumpFor, cleanExpiry, d23Pool, floorSecondsOf, isScreen, mustDecideNow, resetAfterMove, resolveCleanPick } from "./cleanPocket.js";
import {
  breakSide,
  cardSidesAtSnap,
  caughtContestForm,
  caughtEscapeContest,
  caughtFactsOf,
  caughtHitOf,
  caughtShedDelaySeconds,
  DEADLINE_URGENCY,
  deadlineRanking,
  DRILL_BURST_STEPS,
  drillDefenderOf,
  drillGainOf,
  drillOrder,
  drillRepOf,
  drillStepsOf,
  escapeLeft,
  escapeRollSpends,
  escapeTermsOf,
  horizonDeadline,
  runsPastLastTick,
  scrambleRunYards,
  scrambleStartYards,
  sideCatchOf,
  sideCatcherOf,
  spentBranch,
  throwawayLegalInPocket,
} from "./outs.js";
import type { BreakSideFacts, BreakTie, CaughtCatcher, CaughtFaces } from "./outs.js";
import { ContactBook } from "./contactBook.js";
import {
  afterMoves,
  assertStep7Built,
  contactSidestepAppeal,
  contactThrowawayOpen,
  dodgeDelaySeconds,
  holdAppealUnderSigns,
  mustActSetter,
  ONE_ROLL_READERS,
  rankApproachTable,
  rankCleanSlide,
  rankContactChoice,
  rankWithSidestep,
  rankWithSlide,
  routeSideOf,
  SightBook,
  sidestepOpen,
  sightReadsOf,
  slideDelaySeconds,
  slideOpen,
  slideSooner,
  stepUpDelayed,
  stepUpDelaySeconds,
  stepUpNextTick,
  stepUpWalkOf,
} from "./sight.js";
import { assignHelp, helpApplies, helpedRepMargin, isLineman } from "./help.js";
import type { Help } from "./help.js";
import { situationSeconds } from "./situation.js";
import {
  advanceLook,
  countShift,
  feltClosing,
  freshLook,
  leadHalfTicks,
  lookSecondsFor,
  readyShift,
  toMillisecondSeconds,
} from "./timing.js";
import type { LookState } from "./timing.js";
import type { SituationFacts } from "./situation.js";
import type { AlarmDue, ContactResponse, SightReadings, SightReads, SightResponse, SightResponseAppeal } from "./sight.js";
import { arrivedInGridOrder, liveAtTick, onFreeRunClockAtContact, onFreeRunClockAtSnap, rebuiltTick, shedDelaySecondsOf } from "./contactTick.js";
import { boxFeelAt, guessDialsOf, mustActByGuess } from "./feel.js";
import type { GuessDials } from "./feel.js";
import { HEMMED_URGENCY, hemmedRanking, hemmedRng, laneRunOpen } from "./hemmed.js";
import type { HemmedOption } from "./hemmed.js";
import { callGrounding } from "./grounding.js";
import type { GroundingCall } from "./grounding.js";
import type { TickStatusInputs } from "./contactTick.js";
import { arrivalContest, contactFrom, dodgeContest, secondArrival, tiltOf } from "../resolve/contact.js";
import type { ContactFromClass } from "../resolve/contact.js";
import { rho, throwingHit, toMilliseconds } from "../resolve/motion.js";
import type { ContractPetitions, PocketRules } from "./pocketRules.js";
import { effectiveCall } from "./pressureRead.js";
import type { Pursuer } from "../resolve/ballCarrier.js";
import {
  advanceCarrier,
  depthOfVerticalZone,
  zoneOfDefender,
} from "../resolve/ballCarrier.js";
import { anticipationAvailable, resolveAnticipation } from "../resolve/anticipation.js";
import type { CatchOutcome } from "../resolve/catchResolution.js";
import { catchTypeFor, resolveCatch } from "../resolve/catchResolution.js";
import { resolveManCoverage, typicalManCoverage } from "../resolve/manCoverage.js";
import { backfieldZone, routeZone, zoneDefenderFor } from "../resolve/zone.js";
import {
  brokeOnBallContestModifier,
  resolveZoneCoverage,
  resolveZoneRead,
  settledOpennessAt,
  typicalZoneCoverage,
} from "../resolve/zoneCoverage.js";
import type { DeflectionPoint, RecoveryCandidate } from "../resolve/tippedBall.js";
import {
  eligibleRecoverers,
  recoveryOrder,
  resolveDeflectionQuality,
  resolveRecoveryAttempt,
} from "../resolve/tippedBall.js";
import type { PocketStatusRung } from "../resolve/pocket.js";
import {
  advancePressure,
  counterExcludes,
  forcesDecision,
  mustActThreat,
  pocketStatusFor,
  readCapacityDeltaFor,
  sacksWithoutTarget,
} from "../resolve/pocket.js";
import type { AppealSpec } from "../resolve/pocketMovement.js";
import { appealFrom, climbLaneOpen, rankResponses, resolvePocketMovement, rollRankedResponse } from "../resolve/pocketMovement.js";
import type { PocketMovementOutcome } from "../resolve/pocketMovement.js";
import { resolvePassRushRep, resolvePassRushTick } from "../resolve/passRush.js";
import type { PassRushBandLabel, PassRushTickOutcome } from "../resolve/passRush.js";
import {
  lateEngageTickOf,
  lateRepMargin,
  lateThreatOf,
  resolveLateTickL,
} from "../resolve/lateBlock.js";
import type { LateTickOutcome } from "../resolve/lateBlock.js";
import { threatApproachOf, withApproach } from "../resolve/approach.js";
import type { ApproachFacts } from "../resolve/approach.js";
import {
  maxReadsFor,
  readCapacityPerTick,
  resolveQbRead,
  sticksDiscountFor,
  throwThresholdFor,
  windowContestModifiers,
  timeBudgetSeconds,
} from "../resolve/qbRead.js";
import { resolveCoverageRead } from "../resolve/coverageRead.js";
import type { CoverageReadOutcome } from "../resolve/coverageRead.js";
import { LEASH_UNRESTRICTED, resolveLeash } from "../resolve/leash.js";
import type { LeashOutcome, PreSnapDecision } from "../resolve/leash.js";
import { resolveReleaseVsPress } from "../resolve/release.js";
import type { RoutePhase } from "../resolve/route.js";
import { opennessAt, routePhaseAt, routeReadySeconds } from "../resolve/route.js";
import type { ArrivalClock, FeltClock, RushThreat } from "../resolve/rushThreat.js";
import {
  arrivedAt,
  clearsThreat,
  continuesContainStreak,
  delayThreat,
  minTimeToArrival,
  nearestThreat,
  recoverySecondsFor,
  resolvedRushAssignment,
  resolvedShownRusher,
  retiresBySustainedContainment,
  retiresByTime,
  rushAlignmentFor,
  soonerThreat,
  startsThreat,
  threatFromWonRep,
  threatGeometryOf,
  timeToArrival,
  urgencySteps,
  winMinMargin,
} from "../resolve/rushThreat.js";
import {
  pursuitDeadline,
  pursuitForcesDecision,
  resolveScramble,
  scrambleOpennessAt,
  visionConeRollModifier,
} from "../resolve/scramble.js";
import { selectTarget } from "../resolve/targetSelection.js";
import type { TargetCandidate } from "../resolve/targetSelection.js";
import type { AccuracyPenalty } from "../resolve/throwExecution.js";
import {
  accuracyPenaltyForPocket,
  accuracyPenaltyForPursuit,
  armStrengthShortfall,
  laneDefenderEligible,
  resolveAccuracy,
  resolvePassingLane,
  selectThrowType,
} from "../resolve/throwExecution.js";

interface RushMatchup {
  readonly rusher: PlayerState;
  /**
   * `undefined` is a FREE RUNNER (§7.3 / §7.4) — nobody is blocking him, so no
   * §7.1 rep runs, nothing can reset him, and his threat exists from the snap.
   *
   * This is what the engine used to reject with `UnsupportedPlayCallError`. An
   * unblocked rusher is football; refusing him forced every caller to build
   * protection against the actual defensive card, which is `CALIBRATION-BACKLOG`
   * entry 21's perfectly-informed protection.
   */
  readonly blocker: PlayerState | undefined;
  readonly move: RushMove;
  readonly alignment: RushAlignment;
  /**
   * ADR-018 petition 2 — which side of the centre he came from, as the card
   * stated it. `ProtectionAssignment` states the blocker↔rusher pairing and
   * playbook is what forms it; the engine reads a side in two places, both on
   * the card and before this matchup exists: the slide, which takes a slide-side
   * rusher no pairing names (`sim/preSnap.ts`), and the pressure read, which
   * places the men it counts for the slide and compares the shown rush with the
   * played one (`sim/pressureRead.ts`, ADR-073 §2.2). It is carried so that
   * the geometry the play was simulated with reaches PLAY_START,
   * exactly as `alignment` does — a consumer that can see a resolved alignment
   * and cannot see which side it was on can still be looking at an impossible
   * matchup that resolved cleanly.
   *
   * `undefined` where the card said nothing, and never defaulted: unlike
   * `alignment` there is no tunable to default it from, and guessing a side is
   * the fabricated geometry the petition exists to remove.
   */
  readonly side: RunSide | undefined;
  /**
   * ADR-065's gap, as the card stated it, carried to PLAY_START as an echo
   * (ADR-073 step 3.1). Never read here; the physics reads no gap.
   */
  readonly gap: RunGap | undefined;
  pressure: number;
  previousBand: PassRushBandLabel | undefined;
  /**
   * ADR-059 — the matchup's `pass_rush_rep`, drawn ONCE per matchup per play
   * and memoized here exactly the way `ReceiverTrack.baseOpenness` memoizes
   * `resolveBreakPoint`'s coverage contest: `undefined` until the first tick
   * that needs it, set once, never redrawn. `undefined` permanently for a
   * free runner (`blocker === undefined`) — there is no rep to roll (§7.3/§7.4).
   */
  rep: { readonly margin: number; readonly rollRef: string } | undefined;
  /** Set when he beats the block; cleared when the blocker resets him. */
  threat: RushThreat | undefined;
  /** Whether the CURRENT threat's arrival has already been published (ADR-007). */
  announcedArrival: boolean;
  /**
   * CALIBRATION-BACKLOG entry 73 — how many reps IN A ROW this matchup has
   * just posted `BLOCKER_CONTAINS`. Any other band resets it to zero
   * (`continuesContainStreak`); reaching `tunables.arrival
   * .containRetiresAfterConsecutiveContains` retires a live threat instead of
   * merely delaying it (`retiresBySustainedContainment`). Meaningless, and
   * unread, while `threat` is `undefined` — nothing consumes it until a threat
   * exists to retire.
   */
  consecutiveContains: number;
  /**
   * ADR-089 step 1, shape L only: the matchup reported BLOCKER_BEATEN (§4.0: under L, PUSH is a
   * POWER rep in the card's PUSH range that reported BEATEN before it reported RUSHER_WINS_REP,
   * ADR-089 Appendix F, F1 option (b)). Never set otherwise.
   */
  beatenSeen?: boolean;
  /**
   * ADR-089 P4: the approach of this matchup's won rep, computed once, at its first win, and
   * carried by every threat its wins build. Never set under `legacy`. On a late block, the approach
   * of its beaten threat (§4.0's row 3), computed once the same way.
   */
  wonApproach?: ThreatApproach;
  /**
   * ADR-089 step 3 (E4; `pocket-1.s3` with `blitzPickup.lateBlock` only): a touched man's late,
   * weak block (`resolve/lateBlock.ts`). `blocker` stays `undefined` and `rep` is never set, so no
   * `pass_rush_rep` or `:jitter` die is drawn for him; the line battle gives him his own
   * branch. He has no threat at the snap. Never set under `legacy`, s1 or s2.
   */
  late?: LateMatchup;
  /**
   * ADR-089 step 4 (plan §2.1, critique 2 F3; `pocket-1` with a step-4 block only): the margin this
   * matchup's tick reported last, which is m(t - 0.5) when the next tick is read. Shape L's crossing
   * time `T_L` reads it at a win (`sim/contactBook.ts`). Never set under `legacy`, s1, s2 or s3.
   */
  previousMargin?: number;
  /** ADR-089 step 9 (`pocket.protection` only): set at the snap on a rusher a spare blocker helps. */
  helpDivisor?: number;
}

/** ADR-089 step 3 (E4): what a late block reads, set once when the matchup is built. */
interface LateMatchup {
  /** The man whose hand was on him (AM-2's toucher; a carried record keeps its own). */
  readonly toucher: PlayerState;
  /** The touching CHECK's margin turned round. */
  readonly m: number;
  /** The touching CHECK's `rngLabel`: his late ticks' `rollRef`, and his threat's `rollRef`. */
  readonly touchRollRef: string;
  readonly origin: "PICKUP_LOST" | "STUNT_LOOPER";
  /** The touching CHECK's band, for §4.0's row 3. */
  readonly band: string | undefined;
  /** D16's side, carried onto his threat (engine-internal). */
  readonly side: RunSide | undefined;
  /** The first tick at or after `t_e`; `undefined` when the block never engages in the play. */
  readonly engageTick: number | undefined;
  /**
   * ADR-089 step 4 (plan §2.1; a step-4 block only): the late tick's last margin, m(t - 0.5) when
   * the next tick is read (shape L's crossing time). Never set under `legacy`, s1, s2 or s3.
   */
  previousMargin?: number;
}

/** What `buildMatchups` needs to build a late block (`undefined` when the bundle has none). */
interface LateBlockBuild {
  readonly tunables: Tunables;
  readonly lateBlock: LateBlockTunables;
  readonly player: (id: PlayerId) => PlayerState;
}

/**
 * ADR-089 §4.0 — the approach card for this play's threats, or `undefined` under `legacy`, where
 * no threat carries one and the card is never consulted (S8). The penetrator set is the play's
 * stunts as `PLAY_START.defense.stunts` publishes them.
 */
type ThreatLabeller = (facts: Omit<ApproachFacts, "threat" | "penetrator">, rusher: PlayerId) => ThreatApproach;

function threatLabellerFor(rules: PocketRules, stunts: readonly StuntCall[]): ThreatLabeller | undefined {
  if (rules.kind === "LEGACY") return undefined;
  const penetrators = new Set(stunts.map((s) => String(s.penetrator)));
  // ADR-089 step 4, kind T (plan §1.2): today's line plus contact labels with the card's margin-only PUSH
  // row ("S") over today's facts, as calibration's step-0 approach did on today's stream.
  const shape = rules.kind === "T" ? "S" : rules.kind;
  return (facts, rusher) =>
    threatApproachOf({ ...facts, penetrator: penetrators.has(String(rusher)) }, shape, rules.approach);
}

/**
 * A free runner's threat starts at the snap, before the first tick.
 *
 * `origin` and `rollRef` are the pre-snap phase's, carried through unchanged:
 * §7.4 step 4's `UNBLOCKED` naming the §5.3 recognition, §7.4 step 3's
 * `PICKUP_LOST` naming the pickup contest, §7.3's `STUNT_LOOPER` naming the
 * exchange. Nothing is decided here.
 */
function freeRunnerThreat(plan: RushPlan, label: ThreatLabeller | undefined): RushThreat | undefined {
  if (plan.free === undefined) return undefined;
  const threat: RushThreat = {
    rusher: plan.rusher.bio.id,
    alignment: plan.alignment,
    origin: plan.free.origin,
    wonAtTick: 0,
    etaTick: plan.free.etaTick,
    rollRef: plan.free.rollRef,
    // ADR-089 step 3 (E6): the free-run clock's whole path and the trip's average speed, both or
    // neither, when the clock timed him (`pocket-1.s3` only). Published only through P5's gate
    // (`threatGeometry`, `simulatePassPlay`).
    ...(plan.free.distanceYards === undefined || plan.free.closingSpeed === undefined
      ? {}
      : { distanceYards: plan.free.distanceYards, closingSpeed: plan.free.closingSpeed }),
    // ADR-089 step 3, D16: the side his threat comes from, engine-internal (`pocket-1.s3` only).
    ...(plan.free.side === undefined ? {} : { side: plan.free.side }),
  };
  // ADR-089 P4: from step 1 a free runner is labelled too, from his origin and the pickup or stunt
  // band; his timing is today's until step 3 (ADR-089:397). Under `legacy`, the same object as before.
  if (label === undefined) return threat;
  const free = plan.free;
  return withApproach(
    threat,
    label(
      {
        origin: free.origin,
        ...(free.band === undefined ? {} : { band: free.band }),
        alignment: plan.alignment,
        move: plan.move,
      },
      plan.rusher.bio.id,
    ),
  );
}

/** The quarterback outside the pocket (§8.8), on pursuit's clock. */
interface ScrambleState {
  readonly sinceTick: number;
  readonly pursuitAtTick: number;
  /** §8.8 escape roll — what justifies the pursuit clock. Never a RUSH_THREAT. */
  readonly escapeRollRef: string;
  /**
   * ADR-089 M.41 (`pocket.chase.run` only): the side he broke to, and every card rusher's place on the escape's
   * tick (the places' frame), where the chase starts him.
   */
  readonly chase?: { readonly side: RunSide; readonly rushers: readonly { readonly player: PlayerState; readonly place: Place }[] };
}

/**
 * Where a pick's response left him (ADR-089 step 7, plan §2.3): still in the pocket, out of it (an
 * escape), or with the play over (a sack, a throwaway). The caller ends the tick.
 */
type PickEnd = "IN_POCKET" | "LEFT" | "ENDED";

/** What a pick's response reads besides the pick itself (ADR-089 step 7, plan §2.3). */
interface PickAt {
  /** A clean pick (step 5a's `:clean`): its STEP_UP restarts his reads, its escape is at urgency 0 and starts at D15's second rule. */
  readonly clean: boolean;
  /** The threat list the pick read: the tick's, or at an alarm the list after the moves before it (D36). Its escape roll is handed it. */
  readonly list: readonly RushThreat[];
  /** The men of `list` he has registered (all of it without the book): the side he breaks to reads them (`breakSide`). */
  readonly registered: readonly RushThreat[];
  /** The man whose alarm made the pick: an escape goes away from him first (`breakSide`'s SET_OFF). */
  readonly setOffBy?: PlayerId;
  /**
   * 2.4: the man a SIDESTEP in the pick's list is against (the alarm's own man, or the man who set
   * must act), his record on `list`; left out when the list offered no SIDESTEP.
   */
  readonly against?: RushThreat;
  /**
   * 2.5: the man a SLIDE_POCKET in the pick's list is off (the alarm's own man, or the man who set
   * must act) and the approach that sizes its delay; left out when the list offered no slide, and at
   * the clean pick, whose slide is off no man.
   */
  readonly slideOff?: { readonly rusher: PlayerId; readonly approach: ThreatApproach };
  /**
   * 2.14 (plan §2.14; AM-21 `hemmed`): an escape the hemmed-in pick chose, FORCE at the pick or LANE's run on a
   * later tick, his second of the play. No man set it off, so its side starts at D15's second rule; its roll is
   * at urgency 0 when its tick published CLEAN (`calm`, as a clean break-out's), and FORCE's target carries the
   * raise; it is counted apart from the cap's rolls (`hemmedEscapes`) and never spends or reads the cap's escape.
   */
  readonly hemmed?: { readonly option: "LANE" | "FORCE"; readonly calm: boolean };
}

/**
 * How this receiver is being played. Man is a person; zone is a CELL, which may
 * or may not have somebody standing in it — and "may not" is the whole point of
 * attacking a zone.
 */
type TrackCoverage =
  | { readonly kind: "MAN"; readonly defender: PlayerState; readonly technique: CoverageTechnique }
  | { readonly kind: "ZONE"; readonly defender: PlayerState | undefined };

interface ReceiverTrack {
  readonly assignment: RouteAssignment;
  readonly receiver: PlayerState;
  readonly coverage: TrackCoverage;
  /** §3 — the cell this route breaks into. Where the ball is if it is tipped. */
  readonly zone: FieldZone;
  readonly pressed: boolean;
  /** §9.4 — he found the hole and sat down in it, so coverage stops closing. */
  settled: boolean;
  jamDelaySeconds: number;
  readySeconds: number;
  releaseReceiverMod: number | undefined;
  releaseDefenderMod: number | undefined;
  baseOpenness: number | undefined;
  contestPosition: ContestPosition;
  lastPhase: RoutePhase | undefined;
  lastOpenness: number | undefined;
  lastRead: { perceived: number; effective: number; openBeforeSticks: number } | undefined;
  /** §8.1 — whether the progression itself ever got to him (vs. the outlet look). */
  reachedInProgression: boolean;
  /** §8.8 scramble drill: openness the receiver had when the QB left the pocket. */
  scrambleBaseOpenness: number | undefined;
  /**
   * ADR-068 step 1, generalized by ADR-070 §3 — set when the quarterback BELIEVED the
   * shown coverage and it lies about this receiver: what he expects of him, which is the
   * typical outcome of what the look showed on him. His READS of him perceive that; the
   * catch still resolves against the defender who is actually there. Never applied out
   * of structure: a scrambling passer is looking at the field as it is.
   */
  belief: CoverageBelief | undefined;
  /**
   * ADR-089 step 5a (item d, D25): the window bump a clean move gave him, added to his base inside
   * the decayed openness, before the clamp, for the rest of the play. Never set without the
   * clean-pocket block, and then only on a man past his break at a clean move who was TRAILING
   * (+10) or EVEN (+5). It never touches `contestPosition`.
   */
  bump?: number;
  /**
   * ADR-089 step 7, 2.14 (plan §2.14; AM-21 `hemmed`, its `drill` POCKET_BUMP): the burst steps his drill rep at
   * the hemmed-in pick's DRILL gave him (`drillGainOf` with 2.9's two steps, no side: +20 TRAILING, +10 EVEN,
   * none for IN_FRONT), added beside the window bump to his base inside the decayed openness, before the clamp,
   * for the rest of the play. Set only there, on a covered receiver whose rep gained; openness only (D25's
   * pattern): it never touches `contestPosition`. The escape drill's gain stays on `scrambleBaseOpenness`.
   */
  drillBump?: number;
  /**
   * ADR-089 M.34 (`pocket.timing`'s `pace`): the seconds its ready time moved from `route.readySeconds`, so its
   * openness decay starts as much later. Never set without `pace`, nor on a screen.
   */
  readyShift?: number;
}

/** ADR-089 step 8b: the term's facts off the play state. The game loop fills them under `game.situationFixes`; none is invented. */
function situationFactsOf(state: MatchGameState): SituationFacts {
  const { down, distance, clockSeconds, period, offenseScore, defenseScore } = state;
  if (period === undefined || offenseScore === undefined || defenseScore === undefined) {
    throw new PocketRulesError("the situation term (pocket.situation) on a play whose state carries no period and scores (MatchGameState.period, offenseScore, defenseScore)");
  }
  return { down, distance, clockSeconds, period, offenseScore, defenseScore };
}

function requirePlayer(state: MatchGameState, id: PlayerId): PlayerState {
  const p = state.players[id as unknown as string];
  if (p === undefined) throw new Error(`@ff/engine: player ${String(id)} is not in GameState.players`);
  return p;
}

/** Whoever is close enough to this receiver to contest a ball, if anyone is. */
function coverageDefender(track: ReceiverTrack): PlayerState | undefined {
  return track.coverage.defender;
}

export function simulatePassPlay(
  state: MatchGameState,
  calls: PlayCalls,
  seed: string,
  /**
   * ADR-012's open item, closed. OPTIONAL here and REQUIRED everywhere beneath:
   * this is the barrel's own surface, which is where ergonomics belong, and the
   * default is safe precisely because nothing under it has one — a resolver that
   * forgot to take tunables is a compile error rather than a silent fallback.
   */
  tunables: Tunables = TUNABLES,
): SimulationResult {
  return simulatePassPlayWith(state, calls, seed, tunables, undefined);
}

/**
 * A test's own set of petitions (`pocketRulesUnder`), so a test can withhold one and see the gate
 * refuse. Before the lifts of P6, P7 and P8 (step 4), of P9 to P12 (step 6) and of P13, P14, P15 and
 * P22 (step 7) it also carried a recorder for those steps' records; they are on the stream now.
 */
export interface PassPlayUnder {
  readonly petitions: ContractPetitions;
}

/**
 * `simulatePassPlay` with an optional test seam. ENGINE-INTERNAL: not in the barrel, and every game
 * and every caller of the barrel plays `simulatePassPlay`, which passes `undefined` and so reads the
 * petitions' flags (`pocketRulesOf`). Only a test in `engine/test` passes `under`.
 */
export function simulatePassPlayWith(
  state: MatchGameState,
  calls: PlayCalls,
  seed: string,
  tunables: Tunables,
  under: PassPlayUnder | undefined,
): SimulationResult {
  // ADR-089 step 1 — the switch, read once a play, before a single die is thrown (plan §4):
  // `LEGACY` for tunables with no `pocket-1` block (today's game, every new branch below skipped),
  // the block clock (shape L) or kind T for a stamped overlay; anything else throws a `PocketRulesError` here.
  const rules = under === undefined ? pocketRulesOf(tunables) : pocketRulesUnder(tunables, under.petitions);
  // ADR-089 step 3 (E6b; plan §2.6, critique 3 S1; contracts petition P5): P5'S PUBLICATION GATE.
  // Under `pocket-1.s3` a free runner the free-run clock timed carries that clock's distance and
  // closing speed on his threat, and every won rep (and a beaten late block, built as one) carries
  // the nominal pair under every rule set. The pair reaches `RUSH_THREAT` only when
  // `rules.threatGeometry` says so (a bundle with the free-run block, P5 in contracts), never by a
  // presence test, and then on every threat of the play that carries it (`publishThreat` below).
  const threatGeometry = rules.kind !== "LEGACY" && rules.threatGeometry;
  // ADR-089 step 2 — what forces him to act, once a play: `STEP_1` (the status's
  // `pocket.forcesDecision`) under `legacy` and every bundle without `pocket.forcing`;
  // `PER_RUSHER` (must act per rusher, §4.3) or `COUNTER_LESS_SEEN` (the narrower counter, §4.3,
  // information only) from that block.
  const forcing = rules.kind === "LEGACY" ? "STEP_1" : rules.forcing;
  // ADR-089 step 4 (plan §2.2 item 9): each rusher's contact time (D21), kept in a side map beside the
  // play, only when the rules carry a step-4 block (`pocket.contact` or `throwExec.motion`); `undefined`
  // under `legacy`, s1, s2 and s3, where none of the book's lines below run. Kind T and the motion's
  // half-second reading (D14) read every man's published `etaTick`.
  const book =
    rules.kind === "LEGACY" || (rules.contact === undefined && rules.motion === undefined)
      ? undefined
      : new ContactBook(rules.kind === "T" || rules.motion?.reading === "GRID" ? "GRID" : "CONTINUOUS");

  // ADR-006 — internal coherence only, before a single die is thrown. A card the
  // engine cannot resolve is rejected loudly; a card that is merely unrealistic
  // is franchise's problem, checked at authoring time, not here.
  assertCoherentPlayCall(state, calls);
  // ADR-089 step 3 (plan §2.3): under any step-3 block the calls carry the snap picture, every
  // played rusher has an entry in it under the free-run block, and only the creeper's moves; a
  // `FreeRunTimingError` here otherwise, before a single die. Not called under `legacy`, s1 and s2
  // (P-18's isolation: no step-3 entry point runs without a step-3 block).
  if (rules.kind !== "LEGACY" && (rules.freeRun !== undefined || rules.lateBlock !== undefined || rules.climbLane !== "INTERIOR")) {
    assertSnapPictureFor(rules, calls);
  }
  // ADR-089 distance build, D1 and D2 (`pocket.places`, shape L only): where the quarterback and the men on the
  // free-run clock are, solved on the tick grid. Built here, before a die, so a picture with no entry for the
  // quarterback is refused first. `undefined` in every bundle that does not carry the leaf.
  const placesRules = rules.kind === "L" ? rules.places : undefined;
  const places =
    placesRules === undefined || rules.kind !== "L" || rules.freeRun === undefined || calls.snap === undefined
      ? undefined
      : new PlacesBook({ places: placesRules, freeRun: rules.freeRun, snap: calls.snap, quarterback: state.quarterback, maxTick: tunables.clock.maxTick });

  const playId = makePlayId(`${String(state.gameId)}:play:${state.playNumber}`);
  const log = new PlayEventLog(state.gameId, playId, state.at, state.nextEventSeq);
  const qb = requirePlayer(state, state.quarterback);

  const playRng = createRng(seed, `game:${String(state.gameId)}`).fork(`play:${state.playNumber}`);
  // §5 pre-snap gets its own subsystem fork, so a blitz that is recognised
  // cannot shift the stream of any check that follows it.
  const presnapRng = playRng.fork("presnap");
  const rushRng = playRng.fork("rush");
  const coverageRng = playRng.fork("coverage");
  const qbReadRng = playRng.fork("qbread");
  const movementRng = playRng.fork("movement");
  const throwRng = playRng.fork("throw");
  const catchRng = playRng.fork("catch");
  // §12's two rolls get their own subsystem fork so a tip cannot shift the
  // stream of any check that precedes it.
  const tipRng = playRng.fork("tip");
  // §13/§14 — everything that happens once somebody has the ball in his hands.
  const carrierRng = playRng.fork("carrier");
  // ADR-089 step 7 (step-7 plan §2; `sim/sight.ts`): HIS SIGHT, a book of who he has registered and
  // how, built only when the rules carry the sight block with a part on (or the feel block with one);
  // a part not built yet refuses the play here, before any event. Its looks draw on the tenth fork,
  // `sight` (CHOSEN, AM-20 `labels`), so no existing draw moves. `legacy`, every bundle of steps 1 to
  // 6, kind T, shape L and P-18c's all-off tree (an empty sight block, the feel at the truth) build
  // none and call nothing in `sim/sight.ts`.
  const sightRules = rules.kind === "LEGACY" ? undefined : rules.sight;
  const feelRules = rules.kind === "LEGACY" ? undefined : rules.feel;
  const sightOn =
    (sightRules !== undefined && Object.keys(sightRules).length > 0) ||
    (feelRules !== undefined &&
      (feelRules.guess !== "TRUTH" || feelRules.boxFeel !== "TRUTH" || feelRules.hemmed !== undefined || feelRules.grounding !== undefined));
  if (sightOn) assertStep7Built(sightRules, feelRules);
  const looks = sightOn && sightRules?.registration?.kind === "LOOKS" ? sightRules.registration : undefined;
  /**
   * 2.9 (plan §2.9; arm J10, information): revision 2's one roll, when the sight block's registration is
   * ONE_ROLL. The book rolls once a threat, at its creation (`SightBook`), and 2.2's readers read it with
   * revision 2's own readings (`ONE_ROLL_READERS`), so a man the roll left below the late floor is
   * NEVER, as under the looks. The one roll carries the trait's +10, so the trait's budget term leaves,
   * as under the looks (`traitInSight`, below; ruling E).
   */
  const oneRoll = sightOn && sightRules?.registration?.kind === "ONE_ROLL" ? sightRules.registration : undefined;
  /**
   * ADR-089 step 7, the trait counted once (ADR:806-808; AM-4 keeps it, ADR:3002 and :3078; ruling E):
   * wherever the sight registration's die carries the pocketAwareness trait's +10 (every look under
   * LOOKS, the one roll under ONE_ROLL), its 0.5 s budget term leaves (at the budget below), so the trait
   * counts once on every tree. FIRST_LOOK (arm J2, no die), a sight block with no registration (J3 to J7
   * alone, P-18c's tree), `legacy` and every bundle of steps 1 to 6 keep it. A registration makes
   * `sightOn` true, so this holds exactly when `looks` or `oneRoll` is set.
   */
  const traitInSight = sightRules?.registration?.kind === "LOOKS" || sightRules?.registration?.kind === "ONE_ROLL";
  /**
   * 2.3 (plan §2.3; AM-20 `alarm`): the alarm, its tables and its men, when the sight block carries it.
   * Under it the book is built whatever the registration: with LOOKS its looks register each man; with
   * FIRST_LOOK (arm J2) or none, each man is registered by his first look's moment, with no die and no
   * CHECK (`SightBook`).
   */
  const alarmRules = sightOn ? sightRules?.alarm : undefined;
  /**
   * 2.4 (plan §2.4; AM-20 `sidestep`): SIDESTEP, when the sight block carries it. It reads his sight
   * (a man registered EARLY), so the book is built under it too: with no registration (arm J3,
   * SIDESTEP alone) each man is registered by his first look's moment, as under FIRST_LOOK, so a man
   * created more than half a second out is EARLY (plan §2, "How a part alone reads sight"). A lost
   * dodge is the contact block's contact, so the leaf is refused here without that block, before a die.
   */
  const sidestepRules = sightOn ? sightRules?.sidestep : undefined;
  if (sidestepRules !== undefined && (rules.kind === "LEGACY" || rules.contact === undefined)) {
    throw new Error("@ff/engine: the sidestep (pocket.sight.sidestep) without the contact block (pocket.contact): a lost dodge is that block's contact");
  }
  /**
   * 2.5 (plan §2.5; AM-20 `slide`; P14): SLIDE_POCKET and slide-sooner, when the sight block carries
   * the slide. It builds no book of its own: alone (arm J4) every threat counts as registered from his
   * creation, so no slide brings a man sooner (plan §2, "How a part alone reads sight"); under a
   * registration that rolls (LOOKS or ONE_ROLL) the book says whom he has not registered. D15's tie (`tieBreak`, arms J0 and JF) is read at a slide
   * and at an escape alike; without it PARITY decides a tie, as built.
   */
  const slideRules = sightOn ? sightRules?.slide : undefined;
  const tieRule = sightOn ? sightRules?.tieBreak : undefined;
  /**
   * 2.6 (plan §2.6; AM-20 `stepUp`; D22): the step-up sized by the drop, when the sight block carries
   * it. The delay is the card's drop over 7 yards a second, read once a play (`stepUpDelaySeconds`),
   * and the walk (`stepUpWalkOf`, in `climb`) reads each live man's approach. It builds no book of its
   * own: alone (arm J5) every threat counts as registered, so no step-up brings a man to the next tick
   * (plan §2, "How a part alone reads sight"). Without it the climb is today's, line for line.
   */
  const stepUpRules = sightOn ? sightRules?.stepUpSizing : undefined;
  const stepUpDelay = stepUpRules === undefined ? undefined : stepUpDelaySeconds(stepUpRules, calls.offense.dropDepthYards);
  /**
   * 2.7 (plan §2.7; AM-20 `contactChoice`; D14): the ranked contact choice, when the sight block carries
   * it, at the contact site (`contactSite`). It builds no book of its own: alone (arm J6) every man
   * counts as registered, so every man at contact has a choice, and no SIDESTEP is offered without the
   * sidestep (plan §2, "How a part alone reads sight"); under a registration that rolls (LOOKS or
   * ONE_ROLL) a man he has not registered at contact (NEVER) has none. `pocketRulesOf` refuses it without the contact block and under the
   * information order CONTEST_BEFORE_THROW. Without it the contact site is today's one loop, and step
   * 6's bar on a throwaway on a contest tick stands (`inPocketThrowaway`).
   */
  const contactRules = sightOn ? sightRules?.contactChoice : undefined;
  /**
   * 2.8 (plan §2.8; AM-20 `signs`): the rating signs, when the sight block carries them: poise leaves
   * HOLD's appeal wherever HOLD is ranked, today's list's STAND_IN (`ownList`) and a table's HOLD row
   * (`tablePick`), through `holdAppealUnderSigns`. No book and no die of its own: alone (arm J7) the
   * picks run on today's dice with HOLD's appeal moved. Without it every HOLD appeal is as filed. The
   * trait counted once is the registration's (`traitInSight`, LOOKS or ONE_ROLL, at the budget below),
   * not this leaf's.
   */
  const signsRules = sightOn ? sightRules?.signs : undefined;
  /**
   * 2.12 (plan §2.12; AM-21 `guess`; P22): his guess, when the feel block's guess is from pocketFeel,
   * played under LOOKS only (`assertStep7Built` refuses it under any other registration, so the book is
   * built). The book draws his miss for a man at the look that registers him and gives the readers his
   * guess (`SightBook.guess`, `sim/feel.ts`): must act's registered part at both call sites, the man who
   * sets it, the SIDESTEP window, D36's order and D15's SET_OFF and NEAREST, each by the integer test in
   * whole tenths. With the guess at the truth there are no dials, no `:feel` and no rule.
   */
  const guessDials: GuessDials | undefined = sightOn && feelRules?.guess === "POCKET_FEEL" ? guessDialsOf(feelRules) : undefined;
  /**
   * ADR-089 distance build, piece C: the vision cone, when the sight block carries it (`checkSight`
   * refuses it without the registration LOOKS). It reads the snap picture, so a play without one is
   * refused here, before any die, never played as if the cone were off.
   */
  const coneRules = sightOn ? sightRules?.cone : undefined;
  const conePicture = calls.snap;
  if (coneRules !== undefined && conePicture === undefined) {
    throw new PocketRulesError("the vision cone (pocket.sight.cone) on a play whose calls carry no snap picture (PlayCalls.snap); it reads the receiver's spot and the ball's, and no spot is invented");
  }
  const sightBook =
    looks === undefined && oneRoll === undefined && alarmRules === undefined && sidestepRules === undefined
      ? undefined
      : new SightBook({
          tunables,
          registration: looks ?? oneRoll,
          ...(coneRules === undefined
            ? {}
            : {
                cone: {
                  tunables: coneRules,
                  snap: conePicture as NonNullable<typeof conePicture>,
                  // Piece C (`sim/cone.ts`'s header): the receiver at the progression's pointer, as the last tick's reads left it.
                  readNow: () => readOfReceiver(coneRules, conePicture as NonNullable<typeof conePicture>, readOrder.length === 0 ? undefined : readOrder[readPointer % readOrder.length]),
                },
              }),
          ...(alarmRules === undefined ? {} : { alarm: alarmRules }),
          ...(guessDials === undefined ? {} : { feel: guessDials }),
          qb,
          sightRng: playRng.fork("sight"),
          defense: calls.defense,
          log,
        });
  if (guessDials !== undefined && sightBook?.guess === undefined) throw new Error("@ff/engine: his guess with no book to draw it (step-7 plan §2.12: it plays under the looks)");
  /**
   * ADR-089 distance build (D3; P28b): pressure by distance, when the places carry it (`pocketRulesUnder` refuses it
   * without the registration LOOKS and the cone). A man still in his block is looked for at the top of each tick, and
   * the status and must act read the men he has felt.
   */
  const pressureRules = placesRules?.pressure;
  /** D5 (design 6): giving ground, when the places carry it. */
  const giveGroundRules = placesRules?.giveGround;
  /** The radius a man is in front of the quarterback by: pressure's dial, the same number giving ground reads (one dial, design 3.5). */
  const inFrontYards = (pressureRules ?? PLACES_PRESSURE_START).inFrontYards;
  if (pressureRules !== undefined && (sightBook === undefined || looks === undefined)) {
    throw new PocketRulesError("pocket.places.pressure without the registration LOOKS: a man in his block is looked for like any other");
  }
  /**
   * D3b: the two horizons of the status under pressure by distance (`sim/feltStatus.ts`). A live threat's arrival floor reads
   * the bundle's own `tunables` (Follows, kept by the owner on 2026-12-18: `arrival.pressureWithinSeconds` untouched); a felt
   * man's reads `feltTunables`, the same with `pressure.pressureFeltSeconds` as its PRESSURE horizon (a spread, built once a
   * play; `resolve/pocket.ts` is untouched). IMMEDIATE and COLLAPSING are the bundle's own I and C for both. Every other rule
   * set has no felt tunables and reads `tunables` alone.
   */
  const feltTunables: Tunables | undefined = pressureRules === undefined ? undefined : feltStatusTunables(tunables, pressureRules.pressureFeltSeconds);
  /** 2.12: how the readers read his guess on this play; `undefined` without the guess, so every reader reads the truth. */
  const guessRule = sightBook?.guess;
  /**
   * 2.2's readers read the book under LOOKS, and under ONE_ROLL (2.9), only (plan §2, "How a part alone
   * reads sight"): under FIRST_LOOK, or under the alarm with no registration, every threat counts as
   * registered from his creation, as on H0, so must act, the read penalty, `seen` and the escape's
   * terms read as at step 6. `readings` are the LOOKS registration's own, or revision 2's under ONE_ROLL.
   */
  const readBook = looks === undefined && oneRoll === undefined ? undefined : sightBook;
  const readings: SightReadings | undefined = looks ?? (oneRoll === undefined ? undefined : ONE_ROLL_READERS);
  /**
   * ADR-089 step 7 (plan §2.2; AM-20 `latePenalty`): must act's threat part stood when the last tick
   * ended (that tick's own value; after a shed at the contact site, the rebuild's; a shed at a pick,
   * a caught escape's or a lost dodge's, runs no rebuild, so the tick's own value stands; false on a
   * tick out of the pocket), so a tick on which it stands while this is false is must act's own tick;
   * a count already standing does not stop it. Read and written under `readBook` only.
   */
  let mustActStood = false;

  // ---- §5 PRE-SNAP ---------------------------------------------------------
  // Resolved BEFORE PLAY_START is logged, because it decides what PLAY_START has
  // to say: which routes were actually run (§5.3's hot conversion, and a back the
  // line kept in), what order he worked them in, and who was blocking whom at the
  // snap. The EVENTS are emitted after PLAY_START, which is the order they
  // happened in relative to the play's own header.
  //
  // In ADR-073 §2.4's order: what the call accounts for, his read of it, the hot
  // routes and what the line wants done to the protection; then the coverage read
  // and the one leash roll, on the routes he will run; then what was made, applied
  // as the effective call; then the pickups, the free runners and the line games,
  // on the protection as run. Every die below is forked by its own label, so the
  // order moves none (`sim/preSnap.ts`).
  const player = (id: PlayerId): PlayerState => requirePlayer(state, id);
  const preSnap = readPreSnap({ tunables, calls, quarterback: qb, presnapRng, player });

  // §2.4 step 4: a man the line wants kept in is CERTAIN to be kept in when the leash opens
  // PROTECTION_ADJUST (with no rung above the leash everything wanted is made; otherwise HELD
  // makes every rung at or below it and BROKE makes all), so he runs no track the coverage read
  // could judge. Below the rung nothing is certain, and he keeps his track until the leash roll
  // says otherwise (step 9).
  const leash = calls.offense.leash ?? LEASH_UNRESTRICTED;
  const wantedProtection = preSnap.protectionWanted;
  const certainlyKeptIn = new Set(
    wantedProtection !== undefined && tunables.presnap.leash.rungs.PROTECTION_ADJUST <= leash
      ? wantedProtection.keptIn.map(String)
      : [],
  );
  const plannedTracks = buildReceiverTracks(
    tunables,
    state,
    calls,
    certainlyKeptIn.size === 0
      ? preSnap.routes
      : preSnap.routes.filter((r) => !certainlyKeptIn.has(String(r.receiver))),
  );

  const system = calls.offense.readSystem;
  // ADR-089 step 5a (item d): a `let` only so that a clean move can restate it (`resetAfterMove`,
  // under `pocket.cleanPocket` only); every other rule set never writes it after this line.
  // ADR-089 step 7 (plan §2.8; ADR:806-808; ruling E): THE TRAIT COUNTED ONCE. Wherever the sight
  // registration's die carries the pocketAwareness trait's +10 (every look under LOOKS, the one roll under
  // ONE_ROLL; `sim/sight.ts`), its 0.5 s budget term is left out here (`traitInSight`); every other rule
  // set (`legacy`, every bundle of steps 1 to 6, FIRST_LOOK's arm J2, a sight block with no registration)
  // keeps it, as today.
  let budgetSeconds = timeBudgetSeconds(tunables, qb, system, traitInSight ? { traitTerm: false } : {});
  // ADR-089 step 8b (D35; R66): the situation term, `s` seconds, set once here with no die
  // (`sim/situation.ts`). Under its `count` place the budget set at the snap grows by it; a clean move's
  // restated count (`resetAfterMove`) does not. 0 without the block, so no place below moves.
  const situation = tunables.pocket.situation;
  const situationS = situation === undefined ? 0 : situationSeconds(tunables, situation, situationFactsOf(state));
  if (situation?.places.count === true) budgetSeconds += situationS;
  const maxReads = maxReadsFor(tunables, system);
  const throwThreshold = throwThresholdFor(tunables, system);
  // ADR-089 M.25 R74: the yards this snap needs, the goal line's on goal-to-go.
  const lineToGain = Math.min(state.distance, tunables.game.field.goalLine - state.ballOn);
  // ---- ADR-068 step 1 / ADR-070 §3: the coverage read ---------------------------------
  // The look LIES about a receiver when what it shows on him has a different typical
  // outcome from what is played on him: higher, he is a TRAP (he looks more open than he
  // is); lower, a HIDDEN MAN (he looks more covered than he is). With no lie there is
  // nothing for the read to decide, so no die (ADR-005).
  const lies = coverageLies(tunables, state, calls, plannedTracks);
  const coverageRead: CoverageReadOutcome | undefined =
    lies.beliefs.size === 0
      ? undefined
      : resolveCoverageRead({
          tunables,
          quarterback: qb,
          disguise: calls.defense.coverageDisguise ?? "BASIC",
          presnapRng,
        });
  if (coverageRead?.fooled === true) {
    for (const t of plannedTracks) t.belief = lies.beliefs.get(String(t.assignment.receiver));
  }
  // ---- ADR-072: the coach's leash ----------------------------------------------------------
  // His reads say which decisions he wants: the coverage read's re-order, and the pressure read's
  // PROTECTION_ADJUST (ADR-073 §2.3). The leash on the call says which are open. Wanting one above
  // it is a breach, and his discipline decides whether he commits it, in ONE roll however many
  // reads want something (ADR-073 §2.4). The beliefs above are untouched either way: the leash
  // governs what he DOES, not what he sees.
  const hotReceivers = new Set(preSnap.hotConversions.map((h) => String(h.receiver)));
  const coverageWants = decisionsWanted(lies, coverageRead, hotReceivers);
  const wanted: ReadonlySet<PreSnapDecision> =
    wantedProtection === undefined ? coverageWants : new Set([...coverageWants, "PROTECTION_ADJUST"]);
  const leashOutcome: LeashOutcome | undefined =
    wanted.size === 0
      ? undefined
      : resolveLeash({ tunables, quarterback: qb, leash, wanted, presnapRng });
  const made = leashOutcome?.made ?? NO_DECISIONS;

  // ---- ADR-073 §2.4 step 9: apply what was made --------------------------------------------
  // Not made, the protection is run as called, with no new die and nothing recomputed: the leash
  // governs decisions, not perception. Made, the kept-in men lose their routes and tracks — the
  // planned tracks FILTERED, never rebuilt, because the beliefs above ride on them — and the
  // effective call carries the protection as run to everything downstream. A man kept in on a
  // BROKE roll below the rung had a track when the coverage die was thrown; the die and its
  // PRESNAP_READ stay, because he was running when it was thrown.
  const adjusted = made.has("PROTECTION_ADJUST") ? wantedProtection : undefined;
  const keptIn = new Set(adjusted?.keptIn.map(String) ?? []);
  const tracks =
    keptIn.size === 0 ? plannedTracks : plannedTracks.filter((t) => !keptIn.has(String(t.assignment.receiver)));
  const routesRun = keptIn.size === 0 ? preSnap.routes : preSnap.routes.filter((r) => !keptIn.has(String(r.receiver)));
  const runCalls = effectiveCall(calls, adjusted);
  // The pool as run: the card's own men, then the men kept in (its stated alternative), then
  // ADR-026's windfalls at the back (§2.3). Pickup dice are addressed by blocker, so the order
  // moves no die.
  const poolRun: readonly PlayerId[] =
    adjusted === undefined
      ? preSnap.availableBlockers
      : [...preSnap.declaredAvailable, ...adjusted.keptIn, ...preSnap.unblockedProtectors];

  // ---- §7.4 and §7.3: who is blocking whom at the snap -------------------------------------
  // After the leash, where ADR-073 §2.4 puts them: a change to the protection is a decision the
  // leash governs (§2.3), so the pickups are rolled on the protection as run, not as called. The
  // recovery spots read who is in protection, so they come after it too, on the effective call.
  // `buildMatchups` and `buildRecoverySpots` throw no die.
  const pickups = resolvePickups({
    tunables,
    accounted: preSnap.accounted,
    pool: poolRun,
    slideSide: adjusted?.slideSide ?? preSnap.slideSide,
    recognized: preSnap.recognized,
    recognitionRollRef: preSnap.recognitionRollRef,
    presnapRng,
    player,
  });
  const lineGames = resolveStunts({
    tunables,
    center: preSnap.center,
    stunts: preSnap.stunts,
    plans: pickups.plans,
    presnapRng,
  });
  // ADR-089 step 3 (plan §2.3; `sim/freeRunTiming.ts`): under a free-run block or a late block the
  // free records are timed from the snap picture for the man carrying each at the snap (the
  // hand-off fix), with who touched him and his side. No die, label or roll moves; under `legacy`,
  // s1 and s2 (and the climb lane alone) the plans go on as `resolveStunts` left them.
  const plansAtSnap: readonly RushPlan[] =
    rules.kind !== "LEGACY" && (rules.freeRun !== undefined || rules.lateBlock !== undefined)
      ? timeFreeRunners({
          tunables,
          freeRun: rules.freeRun,
          snap: calls.snap,
          dropYards: calls.offense.dropDepthYards,
          disguise: preSnap.disguise,
          stunts: preSnap.stunts,
          pickups,
          lineGames,
          ...(places === undefined ? {} : { places }),
        })
      : lineGames.plans;
  const labelThreat = threatLabellerFor(rules, preSnap.stunts);
  // ADR-089 step 3 (E4): a man with a toucher who is not on the free-run clock is a late block,
  // keyed on the bundle's late block (a rules gate), never on the toucher's presence alone.
  const matchups = buildMatchups(
    plansAtSnap,
    labelThreat,
    rules.kind !== "LEGACY" && rules.lateBlock !== undefined ? { tunables, lateBlock: rules.lateBlock, player } : undefined,
  );
  // ADR-089 step 9 (`pocket.protection`; `sim/help.ts`): after the pickups and the twists, so it moves no
  // free man, no pickup and no late block. No die. Without the block there is no list and no divisor.
  const protection = tunables.pocket.protection;
  let help: readonly Help[] | undefined;
  if (protection !== undefined) {
    help = helpAtSnap({ help: protection.help, calls, pool: poolRun, pickups, matchups, player });
    for (const { rusher } of help) {
      const m = matchups.find((x) => x.rusher.bio.id === rusher);
      if (m !== undefined) m.helpDivisor = protection.help.divisor;
    }
  }
  const recoverySpots = buildRecoverySpots(tunables, state, runCalls, tracks);
  // A man on the places' clock whose card approach is ARC comes round when the quarterback steps up (the overrun).
  if (places !== undefined) {
    for (const m of matchups) if (m.threat?.approach === "ARC") places.markArc(m.rusher.bio.id);
  }

  // The re-order sees only the coverage read's decisions: a protection-only `made` would skip its
  // "nothing made" exit and re-order a progression no coverage decision touched (§2.4 step 11).
  const readOrder = reorderForCoverageRead(
    preSnap.readOrder.filter((id) => tracks.some((t) => t.assignment.receiver === id)),
    lies,
    coverageRead,
    hotReceivers,
    made.has("PROTECTION_ADJUST") ? new Set([...made].filter((d) => d !== "PROTECTION_ADJUST")) : made,
  );

  // ADR-089 M.34 (`pocket.timing`; `sim/timing.ts`): each part behind its own `on`; `undefined` and false under
  // every other rule set, so nothing below runs there. Under `pace` each route that is not a screen comes ready at
  // the block's time, its openness decay moving with it, and his count grows by what the step made longer: his
  // first read's route, and each later look of his system's progression. No die.
  const timing = rules.kind === "L" ? rules.timing : undefined;
  const pace = timing?.pace.on === true ? timing.pace : undefined;
  const hurry = timing?.hurry.on === true;
  // ADR-089 M.37: under `closing: "FREE"` the hurry's closing test leaves out the men still in their blocks.
  const hurryClosing = hurry ? timing?.hurry.closing : undefined;
  // ADR-089 M.41 (`pocket.chase`; `sim/chase.ts`): each part behind its own `on`; `undefined` and false under
  // every other rule set, so nothing below runs there.
  const chaseRules = rules.kind === "L" ? rules.chase : undefined;
  const chaseRun = chaseRules?.run.on === true ? chaseRules.run : undefined;
  const chaseRoom = chaseRules?.room.on === true ? chaseRules.room : undefined;
  const takeoffHeld = chaseRules?.takeoff.on === true;
  if (pace !== undefined) {
    for (const track of tracks) {
      const shift = readyShift(tunables, pace, track.assignment.depthClass, isScreen(track.assignment));
      if (shift === 0) continue;
      track.readyShift = shift;
      track.readySeconds = toMillisecondSeconds(track.readySeconds + shift);
    }
    const first = tracks.find((t) => t.assignment.receiver === readOrder[0]);
    budgetSeconds = toMillisecondSeconds(budgetSeconds + countShift(tunables, pace, system, first?.readyShift ?? 0));
  }

  const startPayload: PassPlayStartPayload = {
    kind: "PASS_PLAY_V1",
    offense: {
      team: state.offenseTeam,
      call: calls.offense.name,
      formation: calls.offense.formation,
      quarterback: state.quarterback,
      readSystem: system,
      // The routes he RAN, which after a hot conversion or a keep-in is not the routes
      // the card drew. `hotConversions` and `protectionAdjustment` state the difference.
      routes: routesRun,
      // Filtered, not echoed: this is the progression he actually worked.
      readOrder,
      leash,
      protection: calls.offense.protection,
      availableBlockers: poolRun,
      unblockedProtectors: preSnap.unblockedProtectors,
      hotConversions: preSnap.hotConversions,
      // ADR-073 §2.8, appended last so the keys above serialise as they did before step 3.2b:
      // the protection as called, the pressure read's picture iff the read rolled, and what the
      // line wanted done to the protection iff it wanted anything.
      ...(calls.offense.protectionScheme === undefined ? {} : { protectionScheme: calls.offense.protectionScheme }),
      ...(preSnap.pressurePicture === undefined ? {} : { pressurePicture: preSnap.pressurePicture }),
      ...(wantedProtection === undefined
        ? {}
        : { protectionAdjustment: { ...wantedProtection, made: adjusted !== undefined } }),
      // ADR-089 step 9, the last key: present exactly under the protection block.
      ...(help === undefined ? {} : { help }),
      // ADR-089 M.25 R74, the last key: present exactly under the throwing-window block.
      ...(tunables.pocket.window === undefined ? {} : { window: windowPayload(tunables.pocket.window, lineToGain) }),
      // ADR-089 M.34, the last key: present exactly under the timing block with a part on.
      ...(timing === undefined
        ? {}
        : {
            timing: {
              pace: pace !== undefined,
              hurry,
              ...(hurryClosing === undefined ? {} : { hurryClosing }),
              ...(pace === undefined
                ? {}
                : {
                    countEndSeconds: budgetSeconds,
                    lookSeconds: lookSecondsFor(tunables, pace, qb, system, 0),
                    readySeconds: { ...pace.readySeconds },
                  }),
            },
          }),
      // ADR-089 M.41, the last key: present exactly under the chase block with a part on.
      ...(chaseRules === undefined
        ? {}
        : { chase: { run: chaseRun !== undefined, room: chaseRoom !== undefined, takeoff: takeoffHeld } }),
    },
    defense: {
      team: state.defenseTeam,
      // ADR-071: the call said in parts. `call` echoes the concept under its old key.
      call: calls.defense.concept,
      personnel: calls.defense.personnel,
      front: calls.defense.front,
      // Derived, not echoed: with per-assignment coverage, MIXED is the honest
      // answer for most real defences and no input field can state it.
      coverage: coverageShellFor(calls),
      assignments: calls.defense.assignments,
      // Echoed, not derived (ADR-067 §B): the shown state is a fact about the
      // CALL. Diffing it against `assignments` is the consumer's job.
      shownAssignments: calls.defense.shownAssignments,
      // Echoed (ADR-069, ADR-071): the call's names for its line game, pressure and look,
      // beside the fields they name.
      tags: calls.defense.tags,
      // Alignment resolved, not echoed: it is the input the §7.2 arrival model
      // actually ran on, and the only place the stream states it. Side and gap
      // carried through unresolved (ADR-018, ADR-073) — see `resolvedRushAssignment`.
      // Built from the post-stunt matchups, but a stunt exchanges only the
      // blocker or free record, so the order and the fields are the card's.
      rush: matchups.map((m) =>
        resolvedRushAssignment({
          rusher: m.rusher.bio.id,
          move: m.move,
          alignment: m.alignment,
          side: m.side,
          gap: m.gap,
        }),
      ),
      // Echoed, not derived (ADR-073): what the offence was SHOWN of the rush,
      // with alignment resolved exactly as the played rush's is (preSnap's
      // accounting) so the two compare field for field. The pressure read judges
      // the offence's picture against it (ADR-073 §2.2); physics never reads it.
      shownRush: calls.defense.shownRush.map((s) =>
        resolvedShownRusher({
          rusher: s.rusher,
          alignment: rushAlignmentFor(tunables, requirePlayer(state, s.rusher).bio.position, s.alignment),
          side: s.side,
          gap: s.gap,
        }),
      ),
      unaccountedRushers: preSnap.unaccounted,
      blitzDisguise: preSnap.disguise,
      coverageDisguise: calls.defense.coverageDisguise ?? "BASIC",
      stunts: preSnap.stunts,
    },
    situation: {
      down: state.down,
      distance: state.distance,
      ballOn: state.ballOn,
      clockSeconds: state.clockSeconds,
      // ADR-089 step 8a: published under the block, whichever leaves are on.
      ...(tunables.game.situationFixes === undefined || state.twoMinute === undefined ? {} : { twoMinute: state.twoMinute }),
    },
    // ADR-089 §9: the rules and their overlay digest, a fresh copy of the stamp, the last key but
    // `scoring` and `snap`, and only under `pocket-1` (a legacy payload keeps today's keys in today's
    // order).
    ...(rules.kind === "LEGACY"
      ? {}
      : { rules: { name: rules.rules.name, overlayDigest: rules.rules.overlayDigest } }),
    // ADR-089 step 6 (plan §1.3, §2.12; AM-13 `rescoring`): how this play scores a failed scramble,
    // only when the rules carry `pocket.outs.failedScrambleSack`, after `rules` and before `snap`, so
    // every other play keeps its keys in their order. Every reader keys the rule on this marker,
    // never on the rules name; the play's dice and its other events do not change.
    ...(rules.kind !== "LEGACY" && rules.outs?.failedScrambleSack === true ? { scoring: { failedScramble: "SACK" as const } } : {}),
    // ADR-090 S2 and S5: where every man stands at the snap, copied from the calls as they carried
    // it, after `rules` so a play without one keeps today's keys in today's order. Nothing below
    // reads it at ADR-090 step 1.
    ...(calls.snap === undefined ? {} : { snap: calls.snap }),
  };
  log.setTick(undefined);
  log.playStart(startPayload);
  // ADR-091 step S-a: the sideline's adjustments and the stem at the line, as the game loop resolved
  // them (legacy rules only); nothing below reads them.
  log.atTheLine(state.atTheLine);

  // §5.3's recognition, then §7.4's pickups and §7.3's exchanges. Emitted after
  // PLAY_START and before the first TICK, which is where they belong: they
  // happened before the snap.
  if (preSnap.recognition !== undefined) log.presnapRead(preSnap.recognition);
  if (coverageRead !== undefined) log.presnapRead(coverageRead.presnap);
  if (leashOutcome?.breach !== undefined) log.presnapRead(leashOutcome.breach.presnap);
  for (const check of pickups.checks) log.check(check);
  for (const check of lineGames.checks) log.check(check);
  /** §8.1 — where he is in the progression. Wraps; it does NOT skip. */
  let readPointer = 0;
  /** §8.1 "max reads before checkdown" — progression steps actually completed. */
  let readsUsed = 0;
  let readAccumulator = 0;
  // ADR-089 M.34, `pace`'s look clock in the pocket (the accumulator above stays the scramble drill's).
  let look: LookState = freshLook(0);
  /** The play's first look costs nothing: he is on it through the drop. */
  let firstLookTaken = false;
  /** The outlet look at a count running short, once a play. */
  let shortCheckdownTaken = false;
  /**
   * Monotonic across the whole play so no two reads can share a PRNG fork label
   * — a QB with reads to spare may look at the same (only readable) receiver
   * twice in one tick, and ADR-004 requires each roll to be its own roll.
   */
  let readIndex = 0;
  /** Same, for §8.1's anticipation rolls, which are not progression steps. */
  let anticipationIndex = 0;
  let outcome: PlayOutcome | undefined;
  let tick: number = tunables.clock.firstTick;
  let stepUpsUsed = 0;
  let scramble: ScrambleState | undefined;

  // ---- ADR-089 step 5a: his count and the clean-pocket checklist (`sim/cleanPocket.ts`) --------
  // Every line below that reads the block is reached only when the rules carry it (`cleanPocket
  // !== undefined`), so `legacy`, s1 to s4 and kind T run none of it and call nothing in
  // `cleanPocket.ts`. The drop floor is read once, from the first read's route as run at the snap
  // (after any hot conversion): 0 with no floor in the block, no first read, or a screen.
  const cleanPocket = rules.kind === "LEGACY" ? undefined : rules.cleanPocket;
  const firstRoute =
    cleanPocket?.dropFloor === undefined ? undefined : tracks.find((t) => t.assignment.receiver === readOrder[0])?.assignment;
  const floorSeconds =
    cleanPocket?.dropFloor === undefined || firstRoute === undefined || isScreen(firstRoute)
      ? 0
      : floorSecondsOf(cleanPocket.dropFloor, firstRoute.depthClass);
  /** Item c: MOVE is offered once a play. */
  let cleanMoveUsed = false;
  /** He broke out at a clean pick (D23 on the run reads it). */
  let cleanBreakOut = false;

  // ---- ADR-089 step 6: the outs (`sim/outs.ts`) ------------------------------------------------
  // Every line below that reads the block is reached only when the rules carry it (`outs !==
  // undefined`), and each part only behind its own leaf, so `legacy`, s1 to s5a and kind T run none
  // of it and call nothing in `outs.ts`, and a block with every part off plays step 5a's outs.
  const outs = rules.kind === "LEGACY" ? undefined : rules.outs;
  // ADR-089 M.17: the quarterback's judgment, each piece behind its own leaf; absent everywhere else.
  const judgment = rules.kind === "L" ? rules.judgment : undefined;
  const feelRead = judgment?.feel;
  /** R45, R46: THROWAWAY's appeal at the alarm, must act, the contact choice and the deadline; today's when absent. */
  const judgedThrowaway = judgment?.throwaway === undefined ? undefined : judgmentThrowawayAppeal(tunables, judgment.throwaway);
  const throwawayArg = judgedThrowaway === undefined ? {} : { throwaway: judgedThrowaway };
  /**
   * ADR-089 step 8b: THROWAWAY's appeal at a place, its base lower by `pointsPerSecond` x `s` where the
   * situation term's leaf for that place is on, and otherwise the appeal above, as it was. Three places
   * read it: must act, the contact choice and the pursuit deadline. The alarm's pick does not, nor does
   * the hemmed-in pick. Not rounded: an appeal is not published, and the judgment's base is fractional.
   */
  const situationThrowaway = (place: "mustAct" | "contact" | "deadline"): AppealSpec | undefined => {
    if (situation === undefined || !situation.places[place] || situationS === 0) return judgedThrowaway;
    const spec = judgedThrowaway ?? tunables.pocketMovement.appeal.throwaway;
    return { ...spec, base: spec.base - situation.pointsPerSecond * situationS };
  };
  const throwawayAt = (place: "mustAct" | "contact"): { readonly throwaway?: AppealSpec } => {
    const spec = situationThrowaway(place);
    return spec === undefined ? {} : { throwaway: spec };
  };
  /**
   * 2.1 (P10): `THROWAWAY.outsideTackleBox` on this play's in-pocket throwaways, false, under the
   * parts that change where a throwaway may come from, the throwaway rule and the deadline pick
   * (2.11), so on every such play the flag equals `cause === "OUT_OF_POCKET"` (S-15). `undefined`,
   * so no flag, under every other rule set and under a block whose parts leave the throwaways as
   * step 5a has them, so the all-off block replays step 5a's stream (P-18b).
   */
  const inPocketTackleBox = outs?.throwawayRule === true || outs?.deadlinePick !== undefined ? false : undefined;
  /**
   * 2.3 (AM-13 `escapeCap`): the cap, and the play's escape rolls (`scramble` CHECKs) and the rolls
   * among them that spent the escape (`escapeRollSpends`), both counted only under the cap.
   */
  const escapeCap = outs?.escapeCap;
  let escapeRolls = 0;
  let escapesSpent = 0;
  /**
   * ADR-089 step 7, 2.14 (plan §2.14; AM-21 `hemmed`; P24): the hemmed-in pick, when the feel block carries it
   * (`sim/hemmed.ts`). It takes the spent case's place once a play (`hemmedPicked`), on its first clean expiry,
   * so it needs the cap; without the cap there is no spent case and nothing reads it. `hemmedEscapes` counts the
   * escapes it chose (FORCE, or LANE's run), apart from the cap's rolls, and `laneWaiting` holds a LANE pick
   * while his run waits for his lane. Under every other rule set none of the three moves.
   */
  const hemmedRules = sightOn ? feelRules?.hemmed : undefined;
  /**
   * ADR-089 step 7, 2.15 (plan §2.15; AM-21 `grounding`; P23): the grounding call, when the feel block carries the
   * hemmed-in pick and the grounding answer CALL (`step7Gate` refuses CALL while P23 is out). A THROWAWAY at the
   * hemmed-in pick on a tick on which no eligible receiver's route has reached its break is called
   * (`sim/grounding.ts`), and `groundingEnforcement` is what the defense's accepted flag marks off, which
   * `applyPlayOutcome` takes. Under COUNT, and on every other tree, nothing is called and nothing is marked off.
   */
  const groundingCall = hemmedRules !== undefined && feelRules?.grounding === "CALL";
  let groundingEnforcement: GroundingCall["enforcement"];
  let hemmedPicked = false;
  let hemmedEscapes = 0;
  let laneWaiting: PocketMovementOutcome<HemmedOption> | undefined;
  /**
   * 2.4, 2.6, 2.7 (D16): every card rusher's side at the snap (`cardSidesAtSnap`), read once a play,
   * only under a part that reads the side he breaks to: pursuit, escape direction, the side-aware
   * catch, and from step 7 the slide (2.5: its side is D15's). `undefined` otherwise, so no other play
   * runs the line games' replay it reads.
   */
  const sidesAtSnap =
    (outs !== undefined && (outs.pursuit !== undefined || outs.direction || outs.sideCatch !== undefined)) || slideRules !== undefined
      ? cardSidesAtSnap({
          tunables,
          stunts: preSnap.stunts,
          pickups,
          lineGames,
          card: matchups.map((m) => ({ rusher: m.rusher.bio.id, side: m.side })),
        })
      : undefined;
  /**
   * ADR-089 step 7 (plan §2.5; AM-20 `slide`): D15's tie under the `tieBreak` leaf, read once a play:
   * the card's slide protection side as run (after the adjustments, as the pickups read it), and the
   * side his first read's route breaks to (`routeSideOf`). `undefined` without the leaf, so PARITY
   * decides a tie at a slide and at an escape, as built.
   */
  const breakTie: BreakTie | undefined =
    tieRule === undefined
      ? undefined
      : {
          slideSide: adjusted?.slideSide ?? preSnap.slideSide,
          firstReadSide: ((): RunSide | undefined => {
            const first = tracks.find((t) => t.assignment.receiver === readOrder[0]);
            return first === undefined ? undefined : routeSideOf(first.zone.horizontal);
          })(),
        };

  /**
   * ADR-007 — every threat transition is published, not inferred. ADR-022: the
   * threat states its own `origin`, so the publisher never has to work out why a
   * rusher is coming from where in the play it happens to be standing.
   */
  // ADR-089 step 3 (E6b; P5): the threat's distance and closing speed, both or neither, passed only
  // when the play's rules publish them (`threatGeometry` above), and then as the threat was built.
  const publishThreat = (threat: RushThreat, state: RushThreatState): void => {
    log.rushThreat(
      threat.rusher,
      threat.alignment,
      threat.origin,
      threat.rollRef,
      threat.etaTick,
      state,
      threat.approach,
      threatGeometry ? threatGeometryOf(threat) : undefined,
    );
  };

  /**
   * §7.2 TIME RETIREMENT (owner ruling, July 2026 — `resolve/rushThreat.ts`'s
   * `retiresByTime`). Called immediately after every site below that would
   * otherwise leave a threat published as live: if its whole-life ETA is
   * beyond the play's own terminal tick, the SAME tick immediately follows
   * with `RESET` and the matchup's threat is cleared, so the NEXT tick's
   * `activeThreats`/`pocketStatusFor` never sees it. A no-op whenever the
   * matchup has no threat, or the threat is still within reach.
   */
  const retireIfBeyondClock = (m: RushMatchup): void => {
    if (m.threat === undefined || !retiresByTime(tunables, m.threat)) return;
    publishThreat(m.threat, "RESET");
    m.threat = undefined;
    m.announcedArrival = false;
    places?.release(m.rusher.bio.id);
  };

  /**
   * ADR-089 distance build (D2a): a delay on a man the places hold is a HOLD: his start moves later by the
   * seconds and he is solved against the quarterback as he is now (a shed man comes again by the delay plus
   * whatever the quarterback did meanwhile). A man the places do not hold, and every bundle without them, is
   * `delayThreat`'s plain seconds.
   */
  const delayMan = (m: RushMatchup, before: RushThreat, seconds: number): RushThreat => {
    if (places === undefined || seconds === 0 || !places.hasRunner(m.rusher.bio.id)) return delayThreat(before, seconds);
    const solved = places.hold(m.rusher.bio.id, seconds, tick, before.etaTick);
    return { ...before, etaTick: solved.etaTick };
  };
  /** The contact book's entry after a delay: a held man's is his published tenth again (GRID), any other's the seconds added. */
  const noteDelay = (m: RushMatchup, before: RushThreat, after: RushThreat): void => {
    if (book === undefined) return;
    if (places !== undefined && places.hasRunner(m.rusher.bio.id)) book.startGrid(after);
    else book.delayed(before, after);
  };
  /**
   * ADR-089 distance build (D1, D2a; engine-design.md section 5): after the quarterback's place moves, every live
   * runner of the places is solved again and re-published where his ETA changed: later is DELAYED (and
   * time-retired if beyond the clock), sooner is TRAVELLING. An unchanged ETA is no event. Never earlier than a
   * tenth after the tick (a man whose arrival is this tick comes on the next).
   */
  const republishPlaces = (): void => {
    if (places === undefined) return;
    for (const m of matchups) {
      const before = m.threat;
      if (before === undefined || !places.hasRunner(m.rusher.bio.id) || !liveAtTick(before, tick)) continue;
      const solved = places.solve(m.rusher.bio.id);
      const etaTick = Math.max(solved.etaTick, Number((tick + 0.1).toFixed(1)));
      if (etaTick === before.etaTick) continue;
      // P27 item 2: his geometry is where the quarterback is when he reaches him now (a runner of the places only).
      const after: RushThreat = {
        ...before,
        etaTick,
        ...(before.distanceYards === undefined ? {} : { distanceYards: solved.distanceYards, closingSpeed: solved.closingSpeed }),
      };
      m.threat = after;
      m.announcedArrival = false;
      if (book !== undefined) book.startGrid(after);
      if (etaTick > before.etaTick) {
        publishThreat(after, "DELAYED");
        retireIfBeyondClock(m);
      } else {
        publishThreat(after, "TRAVELLING");
      }
    }
  };
  /** Contact brought a man to the quarterback this tick: he is on him from here, whatever the quarterback does. */
  const pinPlaces = (m: RushMatchup): void => {
    if (places !== undefined && places.hasRunner(m.rusher.bio.id)) places.pinArrival(m.rusher.bio.id, tick);
  };

  /**
   * ADR-089 distance build (D2b; engine-design.md 2.4, 2.5): where the man who blocks him stood at the snap,
   * across (his snap x), which is where his pile is and the row it is read on. A late-blocked man's is his
   * toucher's. No entry in the picture is a configuration fault (`FreeRunTimingError` up front names the known
   * ones; a blocker the pickups bring in later is refused here).
   */
  const pileXOf = (m: RushMatchup): number => {
    const id = m.blocker?.bio.id ?? m.late?.toucher.bio.id;
    const spot = id === undefined ? undefined : calls.snap?.offense.find((o) => String(o.player) === String(id));
    if (spot === undefined) throw new PlacesError(`the snap picture has no entry for ${String(id)}, who blocks ${String(m.rusher.bio.id)}; his pile is at that man's spot (no spot is invented)`);
    return spot.x;
  };
  /**
   * D2b: a rep won on this tick under the places. The threat is built as today (the same `rollRef`, origin and
   * approach) but its ETA is solved from the rusher's place on this tick (beyond his blocker's pile, `rusherPlace`), with no travel table, no dominance shave
   * and no depth offset, no fresh get-off (he is already moving), his own speed, and never faster than one tick
   * (`minWinTravelSeconds`). Returns the threat and the runner it would be; nothing is registered until the
   * caller has chosen it over a sooner threat he already has.
   */
  const placesWon = (m: RushMatchup, base: { readonly origin: RushThreat["origin"]; readonly rollRef: string; readonly side?: RunSide }, margin: number): { readonly threat: RushThreat; readonly spec: RunnerSpec } => {
    if (places === undefined || placesRules === undefined || rules.kind !== "L" || rules.freeRun === undefined) throw new Error("@ff/engine: a won rep solved with no places");
    const at = places.rusherPlace(pileXOf(m), tick, m.rusher.bio.id);
    const steps = Math.floor(Math.max(0, margin - winMinMargin(tunables)) / tunables.arrival.dominanceMarginPerHalfTick);
    const spec: RunnerSpec = {
      rusher: m.rusher.bio.id,
      spot: at,
      from: at,
      crossYards: 0,
      bend: m.alignment === "EDGE" ? rules.freeRun.edgePathFactor : 1,
      reachYards: rules.freeRun.pathShortenYards,
      ratings: freeRunRatingsOf(m.rusher),
      startSeconds: tick,
      v0: 0,
      minEta: tick + placesRules.run.minWinTravelSeconds,
      headStartYards: steps * placesRules.run.dominanceYardsPerStep,
      fromPile: true,
    };
    const solved = places.preview(spec);
    // The threat is built from the facts of the win, never from the travel table (`threatFromWonRep` is not called).
    const threat: RushThreat = {
      rusher: m.rusher.bio.id,
      alignment: m.alignment,
      origin: base.origin,
      wonAtTick: tick,
      etaTick: solved.etaTick,
      rollRef: base.rollRef,
      distanceYards: solved.distanceYards,
      closingSpeed: solved.closingSpeed,
      ...(base.side === undefined ? {} : { side: base.side }),
      ...(m.wonApproach === undefined ? {} : { approach: m.wonApproach }),
    };
    return { threat, spec };
  };
  /**
   * AM-24 (`pocket.places.pressure.feltStart` PACE, P29): the pace a man in his block is timed from at `t`, or `undefined`
   * under TOP (`PlacesBook.feltSeconds` then reads his top speed, and no pile is recorded).
   */
  const feltPaceOf = (m: RushMatchup, t: number, from: { x: number; y: number }): number | undefined =>
    places === undefined || pressureRules?.feltStart !== "PACE"
      ? undefined
      : places.paceToward(m.rusher.bio.id, pileXOf(m), t, tunables.clock.tickStepSeconds, from);
  /** The men still in their blocks this tick, each at his own place beyond his blocker's pile (rebuilt each tick; `felt` is false until pressure by distance). */
  const engagedNow = (): readonly EngagedMan[] => {
    if (places === undefined) return [];
    const q = places.qbAt(tick);
    const men: EngagedMan[] = [];
    for (const m of matchups) {
      if (m.threat !== undefined || (m.blocker === undefined && m.late === undefined)) continue;
      // He stands beyond his blocker's pile (`rusherPlace`), not at it.
      const place = places.rusherPlace(pileXOf(m), tick, m.rusher.bio.id);
      // D3a: the seconds he is felt at, against the moving quarterback, under pressure by distance only.
      const feltSeconds =
        pressureRules === undefined || rules.kind !== "L" || rules.freeRun === undefined
          ? undefined
          : places.feltSeconds(tick, place, freeRunRatingsOf(m.rusher), pressureRules.feltExtraYards, feltPaceOf(m, tick, place));
      men.push(engagedManOf({ rusher: m.rusher.bio.id, alignment: m.alignment, side: m.side, place, qb: q, ...(feltSeconds === undefined ? {} : { feltSeconds }) }));
    }
    return men;
  };
  /**
   * ADR-089 distance build (D4; engine-design.md 4): THE PUSH. The roll each man's tick rested on this tick (the
   * `pass_rush_tick` CHECK's label, which a PUSH arrival names), and the men who had no threat when the tick's line
   * battle began (only they can be reached by a driven pile this tick). Both rebuilt each tick.
   */
  const pushRefs = new Map<string, string>();
  let freeAtTickStart = new Set<string>();
  /**
   * A rusher whose place (beyond his blocker's pile, this tick's push added, `rusherPlace`) is within `arriveYards` of the
   * quarterback's place WHERE THE HIT LANDS (`qbAt` at the threat's ETA, the next tick, not at this tick) has reached him
   * (`arriveYards` is about a yard from his blocker's pile plus his offset beyond it): a quarterback still dropping away is
   * not reached, one stepping up into the pile is reached sooner, one giving ground or sliding away later: a threat of origin WON_REP and approach PUSH, named by this tick's
   * `pass_rush_tick` CHECK, travelling and due on the next tick, built outside the approach card. His geometry is his
   * straight-line run from his place to where the quarterback is then, over the tick (P27 item 2). The rep and the blocker are untouched. No die.
   */
  const pushArrival = (m: RushMatchup): void => {
    if (places === undefined || placesRules?.push === undefined || m.threat !== undefined) return;
    const id = String(m.rusher.bio.id);
    const ref = pushRefs.get(id);
    if (ref === undefined || !freeAtTickStart.has(id) || (m.blocker === undefined && m.late === undefined)) return;
    const pile = places.rusherPlace(pileXOf(m), tick, m.rusher.bio.id);
    const eta = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
    const q = places.qbAt(eta);
    if (!pileReached(pile, q, placesRules.push.arriveYards)) return;
    const run = Math.hypot(q.x - pile.x, q.y - pile.y);
    m.threat = {
      rusher: m.rusher.bio.id,
      alignment: m.alignment,
      origin: "WON_REP",
      wonAtTick: tick,
      etaTick: eta,
      rollRef: ref,
      distanceYards: run,
      closingSpeed: run / tunables.clock.tickStepSeconds,
      approach: "PUSH",
    };
    m.announcedArrival = false;
    publishThreat(m.threat, "TRAVELLING");
    if (book !== undefined) book.startGrid(m.threat);
    retireIfBeyondClock(m);
    if (sightBook !== undefined && m.threat !== undefined) sightBook.noteCreation(m.threat, tick);
    if (stepUpRules !== undefined && m.threat !== undefined) createdOnTick.set(id, tick);
  };

  // §7.3 / §7.4 — a free runner is TRAVELLING from the snap. He is published
  // here, pre-snap, because that is when he started: no rep created him, so
  // there is no tick at which he "won". Which of the three snap-time origins he
  // is, and which roll justifies him, travels on the event.
  //
  // §7.2 TIME RETIREMENT — checked uniformly here too, even though a free
  // runner's arrival is bounded well inside `clock.maxTick` by
  // `blitzPickup.freeRunnerPath.maxArrivalSeconds` at the committed tunables
  // (so this call is not reachable today): TIME retirement is a property of
  // the ETA, not of the `ThreatOrigin` that produced it.
  for (const m of matchups) {
    if (m.threat === undefined) continue;
    publishThreat(m.threat, "TRAVELLING");
    // ADR-089 step 4: a free runner's contact time is his free-run time (D21).
    if (book !== undefined) book.startFreeRunner(m.threat);
    retireIfBeyondClock(m);
  }

  // ---- ADR-089 step 4: contact by approach and the throwing motion (plan §2.2) ---------------
  // Every line below that does anything is reached only when the rules carry a step-4 block
  // (`book !== undefined`, `contact !== undefined` or `motion !== undefined`), so `legacy`, s1, s2
  // and s3 run none of it; and today the gates (`sim/pocketRules.ts`) refuse every such bundle.
  const contact = rules.kind === "LEGACY" ? undefined : rules.contact;
  const motion = rules.kind === "LEGACY" ? undefined : rules.motion;
  /** The play's first shed has happened: every later contact is a second arrival (§4.5 item 6). */
  let shedInPlay = false;
  /** ADR-089 step 7 (plan §2.4): he has sidestepped on this play (once a play); written under the sidestep leaf only. */
  let sidestepUsed = false;
  /**
   * ADR-089 step 7 (plan §2.4; ADR:375): the men he won a SIDESTEP against, each from BEHIND at every
   * later contact. Empty under every rule set without the sidestep leaf, so no `from` changes there.
   */
  const dodgedMen = new Set<string>();
  /**
   * ADR-089 step 7 (plan §2.6): the tick each man's latest threat was created on (a record that
   * replaces his live one is not a creation), so a step-up never walks a threat its own tick's line
   * battle created. Written under the step-up leaf only; empty under every other rule set.
   */
  const createdOnTick = new Map<string, number>();
  /**
   * ADR-089 P27 (the frames): the men a shed has put on hold (the contact's `SHED` delayed their threat). P27's text says a man held after a SHED is
   * ENGAGED, so a frame reads him as in his block while his threat still stands later than the frame. Written only under the places; never read otherwise.
   */
  const heldAfterShed = new Set<string>();
  /**
   * ADR-089 step 7 (plan §2.6 with §2.4; ADR:375, :833; the side review's outcomes-2): a man he dodged
   * comes from BEHIND, so on the list a pick reads he is marked `behind` and shuts no FRONT climb lane
   * (`climbLaneOpen`), whatever his approach. With no won dodge (every rule set without the sidestep
   * leaf, and every play with no won dodge under it) the list itself, untouched. No die.
   */
  const markBehind = (list: readonly RushThreat[]): readonly RushThreat[] =>
    dodgedMen.size === 0 ? list : list.map((t) => (dodgedMen.has(String(t.rusher)) ? { ...t, behind: true } : t));
  /** ADR-089 step 7 (plan §2.5): he has slid the pocket on this play (once a play, in all); written under the slide leaf only. */
  let slideUsed = false;
  /** ADR-089 distance build (D5): he has given ground on this play (once a play); written under `pocket.places.giveGround` only. */
  let giveGroundUsed = false;
  /**
   * ADR-089 step 6 (plan §2.8; under the caught escape as contact only): every contest label drawn on
   * the play, the rusher's `:contest` or `:contest2` fork, so a caught escape's contest draws no
   * label twice (R-4). `undefined` under every other rule set, so step 4's contests add nothing.
   */
  const contestLabelsDrawn = outs?.caughtAsContact === true ? new Set<string>() : undefined;
  /** Rushers live (not ARRIVED) when the quarterback stepped up on this play: an ARC man is BEHIND. */
  const liveAtStepUp = new Set<string>();
  /**
   * The free runners on the free-run clock at the snap under the arm's own reading (AM-2's key); under
   * ONE_ROLL (2.9) also the men whose alarm D20 times, so it is read then with no step-4 block too.
   */
  const freeRunClockMen = new Set<string>();
  if ((book !== undefined || oneRoll !== undefined) && rules.kind !== "LEGACY") {
    for (const plan of plansAtSnap) {
      if (plan.free === undefined) continue;
      const m = matchups.find((x) => x.rusher.bio.id === plan.rusher.bio.id);
      if (m === undefined || m.blocker !== undefined || m.late !== undefined) continue;
      if (onFreeRunClockAtSnap(plan.free, rules.freeRun !== undefined)) freeRunClockMen.add(String(plan.rusher.bio.id));
    }
  }
  // ADR-089 step 7 (plan §2.1): the snap looks, at t0.0, for every threat on the list at the snap (no
  // event or die comes between the snap's threats and here). 2.9: under ONE_ROLL the snap's one rolls,
  // and the free-run set times a free runner's alarm (D20).
  if (sightBook !== undefined) sightBook.snapLooks(liveThreats(matchups), freeRunClockMen);
  /**
   * ADR-089 A9 (the owner's "one real drop for all", 2026-12-19): the quarterback's depth in yards behind the line at `t`. Under the
   * places it is his real depth on the moving drop (`-qbAt(t).y`, his moves included), rounded once to the tenth, the grain of a frame's
   * y; without them it is the card's `dropDepthYards`, exactly as before. Grounding's spot (`groundingSpot`) and the scramble start
   * (`scrambleStartYards`, `scrambleRunYards`) read it.
   */
  const qbDepthAt = (t: number): number => (places === undefined ? calls.offense.dropDepthYards : tenth(-places.qbAt(t).y));
  /**
   * A card rusher on the places at `t`, in the state his matchup is in now, with `q` the quarterback's place:
   * ARRIVED at him, ENGAGED at his own place beyond his blocker's pile, FREE where the book has him running.
   * Read by the frame writer and, under `pocket.chase.run`, at an escape. No die, nothing written.
   */
  const rusherSpotAt = (m: RushMatchup, t: number, q: Place): { readonly state: "ENGAGED" | "FREE" | "ARRIVED"; readonly place: Place } => {
    if (places === undefined) throw new Error("@ff/engine: a rusher's place read with no places");
    const id = m.rusher.bio.id;
    const th = m.threat;
    const inBlock = m.blocker !== undefined || m.late !== undefined;
    // P27: every ARRIVED man is at the quarterback, a driven pile's man (approach PUSH) included (distance 0).
    if (th !== undefined && th.etaTick <= t) return { state: "ARRIVED", place: q };
    const engaged = th === undefined ? inBlock : inBlock && (heldAfterShed.has(String(id)) || th.approach === "PUSH");
    if (engaged) return { state: "ENGAGED", place: places.rusherPlace(pileXOf(m), t, id) };
    if (places.hasRunner(id)) return { state: "FREE", place: places.runnerPlaceAt(id, t) };
    // A free man the book no longer holds (his clock ran past the play's, so it released him): where the snap picture put him.
    const spot = calls.snap?.defense.find((d) => String(d.player) === String(id));
    return { state: "FREE", place: spot === undefined ? q : { x: spot.x, y: spot.y } };
  };
  /**
   * ADR-089 P27: one `POCKET_PLACES` frame at `t` seconds from the snap (`places` only; no die, a function of the stream's rolls and the rules'
   * constants). The quarterback's place, then every card rusher in card order (`matchups`), each in the state his matchup is in NOW (before the
   * tick's line battle and his moves), his place unrounded until `buildFrame` rounds every number once:
   *  - ENGAGED: in his block (a blocker or a late toucher, no threat), or held after a SHED while his threat stands later than the frame,
   *    or a bull rush's PUSH man whose threat has not come due (he is still in his block); his place is `rusherPlace`;
   *  - FREE: running at the quarterback (his threat due after `t`, a runner of the places); his place is the solver's `runnerPlaceAt`;
   *  - ARRIVED: his threat is due at or before `t`: every ARRIVED man is drawn at the quarterback's place (distance 0), a runner of the
   *    places and a driven pile's man (approach PUSH, no runner of the book) alike (P27: "ARRIVED, at the quarterback").
   * Under pressure by distance every man carries both `feltSeconds` and `felt`, else neither: an ENGAGED man's is `PlacesBook.feltSeconds` and
   * whether a look registered him (`SightBook.sees`); a FREE man's his true time to arrive (`etaTick - t`) and the same flag; an ARRIVED man's 0.
   */
  const writePlacesFrame = (t: number): void => {
    if (places === undefined || placesRules === undefined || rules.kind !== "L" || rules.freeRun === undefined) return;
    const q = places.qbAt(t);
    const rushers: { rusher: PlayerId; state: "ENGAGED" | "FREE" | "ARRIVED"; place: { x: number; y: number }; felt?: { seconds: number; registered: boolean } }[] = [];
    for (const m of matchups) {
      const id = m.rusher.bio.id;
      const th = m.threat;
      const { state, place } = rusherSpotAt(m, t, q);
      if (th === undefined || th.etaTick <= t) heldAfterShed.delete(String(id));
      const registered = sightBook?.sees(id) === true;
      const felt =
        pressureRules === undefined
          ? undefined
          : {
              seconds:
                state === "ENGAGED"
                  ? places.feltSeconds(t, place, freeRunRatingsOf(m.rusher), pressureRules.feltExtraYards, feltPaceOf(m, t, place))
                  : Math.max(0, (th?.etaTick ?? t) - t),
              registered,
            };
      rushers.push({ rusher: id, state, place, ...(felt === undefined ? {} : { felt }) });
      // AM-24: after his felt time is read, keep this frame's pile for the next tick's pace.
      if (state === "ENGAGED" && pressureRules?.feltStart === "PACE") places.recordPile(id, pileXOf(m), t);
    }
    const frame = buildFrame(t, q, rushers);
    log.setTick(t);
    log.pocketPlaces(frame);
  };
  // ADR-089 P27: the snap's frame (`seconds` 0, `tick` 0), after the snap's threats and looks, before the first tick's events.
  if (places !== undefined) {
    writePlacesFrame(0);
    log.setTick(undefined);
  }
  /** How a hit came: his approach on the card and where from (§4.0); every threat under pocket-1 is labeled. */
  const contactFactsOf = (t: RushThreat): { readonly approach: ThreatApproach; readonly from: ContactFromClass } => {
    if (t.approach === undefined) throw new Error(`@ff/engine: a contact by ${String(t.rusher)} whose threat carries no approach`);
    return {
      approach: t.approach,
      from: contactFrom({
        approach: t.approach,
        alignment: t.alignment,
        liveAtStepUp: liveAtStepUp.has(String(t.rusher)),
        ...(dodgedMen.has(String(t.rusher)) ? { dodged: true } : {}),
      }),
    };
  };
  /**
   * ADR-089 step 7 (plan §2.2; AM-20 `seen`): whether he had registered this man when the contact
   * came (`SightBook.gradeAtContact`, NEVER when he is not registered at that moment), read by
   * `QB_HIT.seen` and by the contest's tilt; without the book every contact is seen, as before step 7.
   */
  const seenAtContact = (rusher: PlayerId): boolean => readBook === undefined || readBook.gradeAtContact(rusher) !== "NEVER";
  /** A `QB_HIT` (P7) for this threat: approach, from and seen on every hit; `rollRef` on a SHED or a SACK. */
  const qbHitOf = (t: RushThreat, phase: QbHitRecord["phase"], rollRef?: string): QbHitRecord => {
    if (book === undefined) throw new Error("@ff/engine: a QB_HIT outside a step-4 block");
    const { approach, from } = contactFactsOf(t);
    return {
      qb: qb.bio.id,
      rusher: t.rusher,
      phase,
      contactSeconds: book.contactSeconds(t.rusher),
      ...(rollRef === undefined ? {} : { rollRef }),
      approach,
      from,
      seen: seenAtContact(t.rusher),
    };
  };
  /**
   * §4.5 items 4 to 6: the arrived threats resolve in the grid's order. The play's first contact is
   * the rated contest on `rush/t<tick>/<rusherId>:contest`; any contact after the play's first shed
   * is the second arrival on `:contest2` (every one rated on `:contest` when the second arrival is
   * off, D12). RUSHER_SACKS writes `QB_HIT` SACK naming the CHECK and ends the play (the caller's
   * sack); QB_SHEDS writes `QB_HIT` SHED and puts his existing threat back by approach (no new rep,
   * beat or tick die), published DELAYED. Each hit stands right after the CHECK it names.
   */
  const contestArrivals = (arrived: readonly RushThreat[]): "SACK" | "SHED" => {
    if (contact === undefined || book === undefined) throw new Error("@ff/engine: a contest outside the contact block");
    const tickRng = rushRng.fork(`t${tick.toFixed(1)}`);
    for (const t of arrived) {
      const id = String(t.rusher);
      const m = matchups.find((x) => String(x.rusher.bio.id) === id);
      if (m === undefined) throw new Error(`@ff/engine: an arrived threat of ${id} has no matchup`);
      const { approach, from } = contactFactsOf(t);
      let check: ArrivalContestEmission;
      if (!shedInPlay || contact.secondArrival === "RATED") {
        // Each face on its own fork (ADR-004: one label a roll): the rusher's on `<rusherId>:contest`,
        // the quarterback's on `<quarterbackId>:contest:<rusherId>`.
        const dice = tickRng.fork(`${id}:contest`);
        const qbDice = tickRng.fork(`${String(qb.bio.id)}:contest:${id}`);
        const rusherFace = dice.d100();
        const quarterbackFace = qbDice.d100();
        contestLabelsDrawn?.add(dice.label);
        const tilt = tiltOf({ approach, from, seen: seenAtContact(t.rusher), onFreeRunClock: onFreeRunClockAtContact(freeRunClockMen.has(id), t.origin) }, contact.tilts);
        const r = arrivalContest(m.rusher, qb, tilt, { rusher: rusherFace, quarterback: quarterbackFace, rngLabel: dice.label, quarterbackRngLabel: qbDice.label }, contact.boundary, feelRead);
        check = {
          checkKind: ARRIVAL_CONTEST_KIND,
          actors: [t.rusher, qb.bio.id],
          roll: r.rusherRoll,
          opposedRoll: r.quarterbackRoll,
          target: r.boundary,
          tier: tierFor(tunables, r.margin),
          band: r.band,
          margin: r.margin,
          testsAttrs: r.testsAttrs,
        };
      } else {
        const dice = tickRng.fork(`${id}:contest2`);
        const r = secondArrival(dice.d100(), contact.secondArrival.target, dice.label, feelRead === undefined ? undefined : { quarterback: qb, feel: feelRead });
        contestLabelsDrawn?.add(dice.label);
        const margin = r.roll.total - r.target;
        check = {
          checkKind: ARRIVAL_CONTEST_KIND,
          actors: [t.rusher, qb.bio.id],
          roll: r.roll,
          target: r.target,
          tier: tierFor(tunables, margin),
          band: r.band,
          margin,
          testsAttrs: r.testsAttrs,
        };
      }
      log.arrivalContest(check);
      if (check.band === "RUSHER_SACKS") {
        // contracts-guardian G-6: the sack's own QB_HIT, so its approach, from and seen are on the stream.
        log.qbHit(qbHitOf(t, "SACK", check.roll.rngLabel));
        return "SACK";
      }
      shedInPlay = true;
      log.qbHit(qbHitOf(t, "SHED", check.roll.rngLabel));
      const before = m.threat;
      if (before !== undefined) {
        if (places !== undefined) {
          heldAfterShed.add(id);
          places.forgetPile(m.rusher.bio.id);
        }
        const delayed = delayMan(m, before, shedDelaySecondsOf(approach, contact));
        m.threat = delayed;
        m.announcedArrival = false;
        publishThreat(delayed, "DELAYED");
        noteDelay(m, before, delayed);
        retireIfBeyondClock(m);
      }
    }
    return "SHED";
  };

  /**
   * ADR-089 step 6 (plan §2.8; AM-13 `caughtAsContact`, P20, and `caughtSeen`): THE CAUGHT ESCAPE AS
   * CONTACT, at a CAUGHT_FROM_BEHIND escape roll that named a catcher, under the contact block only.
   * Step 4's contest code cannot take it (`contestArrivals` takes threats and reads `contactFactsOf`
   * and the contact book, which throw for a man with no approach or no entry, and a blocked catcher
   * has neither), so the contact is built here from `sim/outs.ts`'s pure functions, and neither of
   * those two throw sites is reached. The contest is step 4's by rule on P6's labels, the tilt by
   * the catch's tilt class. When this man's label was already drawn on this tick (he was shed at the
   * escape's own tick) no die is drawn and the catch is his sack (AM-13, CHOSEN), so no label repeats.
   * A won `:dodge` draws no contest label, so a man dodged at the contact site who catches the tick's
   * escape draws his `:contest`, or `:contest2` after the play's first shed (readings item 42).
   * RUSHER_SACKS is his sack (its QB_HIT SACK credits him); on QB_SHEDS the shed path is
   * `caughtShedDelaySeconds`'s: a live catcher's threat goes back by approach, DELAYED, as step 4's
   * shed, with his contact-time entry restarted at the catch (CHOSEN: the book kept his later D21
   * time, which the catch overtook), and a blocked man is not re-delayed (he has no threat). The
   * caller holds the tick on a shed.
   */
  const caughtContact = (catcher: CaughtCatcher): "SACK" | "SHED" => {
    if (contact === undefined || book === undefined || outs?.caughtSeen === undefined) {
      throw new Error("@ff/engine: a caught escape's contact outside the contact block");
    }
    const id = String(catcher.kind === "BLOCKED" ? catcher.rusher : catcher.threat.rusher);
    const m = matchups.find((x) => String(x.rusher.bio.id) === id);
    if (m === undefined) throw new Error(`@ff/engine: a caught escape's catcher ${id} has no matchup`);
    const tickRng = rushRng.fork(`t${tick.toFixed(1)}`);
    const form = caughtContestForm(contact, shedInPlay);
    const dice = tickRng.fork(form === "RATED" ? `${id}:contest` : `${id}:contest2`);
    if (contestLabelsDrawn?.has(dice.label) === true) return "SACK";
    const facts = caughtFactsOf(outs.caughtSeen, catcher);
    let faces: CaughtFaces;
    if (form === "RATED") {
      // Each face on its own fork (ADR-004), the rusher's first, as step 4 draws them.
      const qbDice = tickRng.fork(`${String(qb.bio.id)}:contest:${id}`);
      const rusherFace = dice.d100();
      const quarterbackFace = qbDice.d100();
      faces = { form, rusher: rusherFace, quarterback: quarterbackFace, rngLabel: dice.label, quarterbackRngLabel: qbDice.label };
    } else {
      faces = { form, rusher: dice.d100(), rngLabel: dice.label };
    }
    contestLabelsDrawn?.add(dice.label);
    const check = caughtEscapeContest({ tunables, contact, rusher: m.rusher, qb, facts, faces, ...(feelRead === undefined ? {} : { feel: feelRead }) });
    log.arrivalContest(check);
    const phase = check.band === "RUSHER_SACKS" ? "SACK" : "SHED";
    // `contactSeconds` is this tick: ticks are seconds from the snap (`clock.tickStepSeconds` 0.5,
    // `clock.maxTick` 6.0; "Times are expressed in seconds"), so no conversion (P20's doc line).
    log.qbHit(caughtHitOf({ qb: qb.bio.id, rusher: m.rusher.bio.id, phase, tick, rollRef: check.roll.rngLabel, facts }));
    if (phase === "SACK") return "SACK";
    shedInPlay = true;
    const delay = caughtShedDelaySeconds(catcher, contact);
    const before = m.threat;
    if (delay !== undefined && before !== undefined) {
      if (places !== undefined) {
        heldAfterShed.add(String(m.rusher.bio.id));
        places.forgetPile(m.rusher.bio.id);
      }
      const delayed = delayMan(m, before, delay);
      m.threat = delayed;
      m.announcedArrival = false;
      publishThreat(delayed, "DELAYED");
      book.startGrid(before);
      noteDelay(m, before, delayed);
      retireIfBeyondClock(m);
    }
    return "SHED";
  };

  /**
   * ADR-089 step 7 (plan §2.4; AM-20 `sidestep`; P15): A SIDESTEP AGAINST `against`, under the sidestep
   * leaf only, after the pick that chose it. His decision first (`QB_DECISION` SIDESTEP, P15's choice,
   * on the stream), then one `arrival_contest` CHECK on the stream on
   * `rush/t<tick>/<rusherId>:dodge`, the rusher's face drawn first and the quarterback's on
   * `<quarterbackId>:dodge:<rusherId>` (`dodgeContest`), against the leaf's boundary. The dodge acts on
   * his record as it stands now, as a step-up and a catch do. QB_DODGES: his threat is DELAYED by
   * `dodgeDelaySeconds`, published DELAYED naming the `:dodge` CHECK (P15.5) while the record he keeps
   * carries his own `rollRef`, so no later publication of his names it (F-04); his contact time moves
   * with it; from now on he comes from BEHIND; and he comes round behind him (`cameRoundBehind`: he is
   * unregistered and gets his `:return` look). No QB_HIT, and a won dodge is not a shed. RUSHER_CONNECTS:
   * contact on this tick with no contact choice, so he is brought forward to this tick and published
   * ARRIVED (his contact time restarted at it, as a caught escape's is), then the contact block's
   * contest takes him (`contestArrivals`: rated on `:contest`, or the second arrival after the play's
   * first shed, §4.5 item 6), SACK or SHED. The caller has marked the tick contested and ends it.
   * 2.7 (plan §2.7, D-p): at the contact site the dodge is against a man who is there already,
   * published ARRIVED at the top of the tick with his contact time standing, so a loss is his contest
   * alone, with no second ARRIVED and no restarted contact time; the contact site goes on to the next
   * man after a win or a shed.
   */
  const sidestepAgainst = (against: RushThreat): "DODGED" | "SACK" | "SHED" => {
    if (sidestepRules === undefined || contact === undefined || book === undefined || sightBook === undefined) {
      throw new Error("@ff/engine: a sidestep outside the sidestep leaf and the contact block");
    }
    const id = String(against.rusher);
    const m = matchups.find((x) => String(x.rusher.bio.id) === id);
    const before = m?.threat;
    if (m === undefined || before === undefined) throw new Error(`@ff/engine: a sidestep against ${id}, who has no live threat`);
    sidestepUsed = true;
    log.qbDecision("SIDESTEP");
    const tickRng = rushRng.fork(`t${tick.toFixed(1)}`);
    const dice = tickRng.fork(`${id}:dodge`);
    const qbDice = tickRng.fork(`${String(qb.bio.id)}:dodge:${id}`);
    const rusherFace = dice.d100();
    const quarterbackFace = qbDice.d100();
    const r = dodgeContest(m.rusher, qb, { rusher: rusherFace, quarterback: quarterbackFace, rngLabel: dice.label, quarterbackRngLabel: qbDice.label }, sidestepRules.boundary, feelRead !== undefined);
    log.arrivalContest({
      checkKind: ARRIVAL_CONTEST_KIND,
      actors: [against.rusher, qb.bio.id],
      roll: r.rusherRoll,
      opposedRoll: r.quarterbackRoll,
      target: r.boundary,
      tier: tierFor(tunables, r.margin),
      band: r.band,
      margin: r.margin,
      testsAttrs: r.testsAttrs,
    });
    if (r.band === "QB_DODGES") {
      // ADR-089 distance build (D1, section 5): the sidestep moves his place across, away from the man dodged,
      // before the hold is solved, so his own ETA reads the quarterback where he now stands.
      if (places !== undefined && placesRules !== undefined) {
        const manX = places.hasRunner(m.rusher.bio.id)
          ? places.runnerPlaceAt(m.rusher.bio.id, tick).x
          : (calls.snap?.defense.find((d) => String(d.player) === id)?.x ?? places.ballX);
        places.move({ at: tick, dy: 0, dx: manX < places.qbAt(tick).x ? placesRules.qb.sidestepYards : -placesRules.qb.sidestepYards, arcYards: 0 });
      }
      const delayed = delayMan(m, before, dodgeDelaySeconds(sidestepRules, getAttr(m.rusher.attributes.values, ATTR.speed), tunables.clock.tickStepSeconds));
      m.threat = delayed;
      m.announcedArrival = false;
      publishThreat({ ...delayed, rollRef: r.rusherRoll.rngLabel }, "DELAYED");
      noteDelay(m, before, delayed);
      dodgedMen.add(id);
      retireIfBeyondClock(m);
      republishPlaces();
      sightBook.cameRoundBehind(tick, [{ rusher: m.rusher.bio.id, threat: m.threat }]);
      return "DODGED";
    }
    if (before.etaTick <= tick) return contestArrivals([before]);
    const arrival = arrivedAt(before, tick);
    publishThreat(arrival, "ARRIVED");
    m.threat = arrival;
    m.announcedArrival = true;
    pinPlaces(m);
    book.startGrid(arrival);
    return contestArrivals([arrival]);
  };

  /**
   * §9.3 / §9.4 — resolve the break point. Called from the route loop when the
   * route's time comes, and from the read loop when the quarterback ANTICIPATES
   * it: a ball thrown on timing arrives as the receiver comes out of his cut, so
   * the coverage rep that decides the window is the same rep, resolved at the
   * same point of the route, whether or not the QB waited to watch it.
   *
   * Which rep it is depends on how HE is being played, not on how the defence is
   * described — which is the entire reason coverage moved onto the assignment.
   */
  const resolveBreakPoint = (track: ReceiverTrack): void => {
    if (track.baseOpenness !== undefined) return;
    // Forked per receiver rather than drawn from a shared stream: a receiver's
    // rep must not depend on the order the QB happened to look at people.
    const rng = coverageRng.fork(String(track.assignment.receiver));

    if (track.coverage.kind === "MAN") {
      const coverage = resolveManCoverage({
        tunables,
        receiver: track.receiver,
        defender: track.coverage.defender,
        coverageRng: rng,
        ...(track.releaseReceiverMod === undefined ? {} : { receiverReleaseModifier: track.releaseReceiverMod }),
        ...(track.releaseDefenderMod === undefined ? {} : { defenderReleaseModifier: track.releaseDefenderMod }),
      });
      log.check(coverage.check);
      track.baseOpenness = coverage.openness;
      track.contestPosition = coverage.contestPosition;
      return;
    }

    const defender = track.coverage.defender;
    if (defender === undefined) {
      // §9.4 step 2 — nobody is responsible for this cell. There is no contest,
      // so there is no die and no CHECK (ADR-005: an absent check means no roll
      // was made, never a failed one). A hole in a zone is not a won rep.
      track.baseOpenness = tunables.zoneCoverage.uncoveredOpenness;
      track.contestPosition = tunables.zoneCoverage.uncoveredContestPosition;
      track.settled = true;
      return;
    }

    const zone = resolveZoneCoverage({ tunables, receiver: track.receiver, defender, coverageRng: rng });
    log.check(zone.check);
    track.baseOpenness = zone.openness;
    track.contestPosition = zone.contestPosition;
    track.settled = zone.settled;
  };

  /**
   * ADR-059 — §7.1's attribute contest, drawn ONCE per matchup and memoized on
   * `m.rep`. Same shape as `resolveBreakPoint` immediately above: guarded by an
   * `undefined` check, forked off a PLAY-scoped RNG with a label stable for the
   * whole play (the rusher's id) rather than the tick, so the same matchup
   * cannot draw twice however many ticks call this. A free runner
   * (`m.blocker === undefined`) has no rep — §7.3/§7.4 already gave him a
   * threat at the snap — so this is a no-op for him.
   */
  const resolvePassRushRepFor = (m: RushMatchup): void => {
    if (m.rep !== undefined || m.blocker === undefined) return;
    const rep = resolvePassRushRep({
      tunables,
      rusher: m.rusher,
      blocker: m.blocker,
      move: m.move,
      repRng: rushRng.fork(`${m.rusher.bio.id}:rep`),
    });
    log.check(rep.check);
    m.rep = { margin: rep.margin, rollRef: rep.check.roll.rngLabel };
  };

  /**
   * A SACK IS AN OUTCOME AND THE STREAM STATES IT AS ONE (ADR-033).
   *
   * This used to rewrite the tick's already-emitted `POCKET_STATUS` to `SACK`.
   * It no longer touches the status at all, because a pocket status describes
   * THE SPACE THE PASSER IS WORKING IN and a sack describes THE PLAY HAVING
   * ENDED — the tick keeps the space it actually had (IMMEDIATE at the arrival
   * site below, and whatever it was on a coverage sack, which is frequently
   * CLEAN and correctly so). Nothing is lost: §17's own rule reads a sack off
   * the stream as a dropback with no `THROW` and no `RUN_RESOLUTION` that lost
   * ground, `PLAY_RESULT` carries the yardage, and `RUSH_THREAT`/`ARRIVED` names
   * the man when there was one.
   */
  const sack = (at: number): PlayOutcome => {
    return {
      yards: -tunables.result.sackYardsLost,
      turnover: false,
      clockRunoff: at + tunables.result.clockRunoff.sack,
    };
  };

  /**
   * ADR-089 step 3 (E4; plan §2.4, critique 3 B1) — ONE TICK OF A LATE BLOCK, its own branch of the
   * line battle. Nothing before `t_e`; from it a tick of
   * two `:late` dice (P17), then today's band and counter tables and today's threat chain,
   * with the beaten threat built by `lateThreatOf` (his origin, the touching CHECK, a won rep's
   * travel) and labelled by §4.0's row 3. No rep, no `:jitter` die.
   */
  const resolveLateTick = (m: RushMatchup, late: LateMatchup, tickRng: Rng): void => {
    if (late.engageTick === undefined || tick < late.engageTick) return;
    let rush: LateTickOutcome;
    if (rules.kind === "L" && rules.lateBlock !== undefined) {
      const l = resolveLateTickL({
        tunables,
        repClock: rules.repClock,
        late: rules.lateBlock,
        rusher: m.rusher.bio.id,
        toucher: late.toucher.bio.id,
        m: late.m,
        touchRollRef: late.touchRollRef,
        tickRng,
        tick,
      });
      log.check(l.check);
      // ADR-089 distance build (D4): the late block's tick roll is what a PUSH arrival at his toucher's pile names.
      if (places !== undefined) pushRefs.set(String(m.rusher.bio.id), l.check.roll.rngLabel);
      rush = l;
    } else {
      throw new Error("@ff/engine: a late block outside a pocket-1 block clock with its late block");
    }
    // D3b: the counter is off under pressure by distance (design 3.3); `m.pressure` stays 0.
    if (pressureRules === undefined) m.pressure = advancePressure(m.pressure, rush);
    m.previousBand = rush.band;
    m.consecutiveContains = continuesContainStreak(rush.band) ? m.consecutiveContains + 1 : 0;
    const before = m.threat;
    if (startsThreat(rush.band)) {
      if (labelThreat !== undefined && m.wonApproach === undefined) {
        m.wonApproach = labelThreat(
          {
            origin: late.origin,
            ...(late.band === undefined ? {} : { band: late.band }),
            alignment: m.alignment,
            move: m.move,
          },
          m.rusher.bio.id,
        );
      }
      const won = places !== undefined ? undefined : withApproach(
        lateThreatOf({
          tunables,
          rusher: m.rusher,
          alignment: m.alignment,
          move: m.move,
          margin: rush.margin,
          tick,
          origin: late.origin,
          touchRollRef: late.touchRollRef,
          side: late.side,
        }),
        m.wonApproach,
      );
      // ADR-089 distance build (D2b): under the places the ETA is solved from his place beyond his toucher's pile (`placesWon`).
      const placed = places === undefined ? undefined : placesWon(m, { origin: late.origin, rollRef: late.touchRollRef, ...(late.side === undefined ? {} : { side: late.side }) }, rush.margin);
      m.threat = soonerThreat(before, placed === undefined ? (won as RushThreat) : placed.threat);
      if (placed !== undefined && m.threat === placed.threat) {
        places?.release(m.rusher.bio.id);
        places?.register(placed.spec);
        if (m.wonApproach === "ARC") places?.markArc(m.rusher.bio.id);
      }
      if (m.threat !== before) {
        publishThreat(m.threat, "TRAVELLING");
        m.announcedArrival = false;
        // ADR-089 step 4: the beaten late block's contact time, from the
        // crossing of the late margin (the late clock's margin is 0 at its first engaged tick).
        if (book !== undefined) {
          if (places !== undefined) {
            book.startGrid(m.threat);
          } else {
            book.startWonRepL(m.threat, {
              tickStepSeconds: tunables.clock.tickStepSeconds,
              threshold: winMinMargin(tunables),
              margin: rush.margin,
              previousMargin: late.previousMargin ?? 0,
            });
          }
        }
        retireIfBeyondClock(m);
        // ADR-089 step 7 (plan §2.1): a beaten late block's threat is a creation, looked at on this
        // tick; a record that replaced his live one is not (his registration stands).
        if (sightBook !== undefined && before === undefined && m.threat !== undefined) sightBook.noteCreation(m.threat, tick);
        // ADR-089 step 7 (plan §2.6): a step-up on this tick does not walk it.
        if (stepUpRules !== undefined && before === undefined && m.threat !== undefined) createdOnTick.set(String(m.rusher.bio.id), tick);
      }
    } else if (clearsThreat(tunables, rush.band)) {
      if (before !== undefined) {
        publishThreat(before, "RESET");
        m.threat = undefined;
        m.announcedArrival = false;
        places?.release(m.rusher.bio.id);
      }
    } else if (before !== undefined) {
      if (retiresBySustainedContainment(tunables, rush.band, m.consecutiveContains)) {
        publishThreat(before, "RESET");
        m.threat = undefined;
        m.announcedArrival = false;
        places?.release(m.rusher.bio.id);
        m.consecutiveContains = 0;
      } else {
        const delayed = delayMan(m, before, recoverySecondsFor(tunables, rush.band));
        if (delayed !== before) {
          m.threat = delayed;
          publishThreat(delayed, "DELAYED");
          m.announcedArrival = false;
          noteDelay(m, before, delayed);
          retireIfBeyondClock(m);
        }
      }
    }
    // ADR-089 step 4: m(t - 0.5) for the next tick's crossing time, under a step-4 block only.
    if (book !== undefined) late.previousMargin = rush.margin;
  };

  /**
   * ADR-089 step 7 (plan §2.6; AM-20 `stepUp`; ADR:833): the step-up's walk under `stepUpSizing`, man
   * by man in card order, each threat read as it stands at the step-up. A man whose threat is not live
   * (`liveAtTick`), or whose threat this tick's line battle created, is not walked. DELAY (every ARC
   * man, and every other EDGE man who is not THROUGH): the sized delay, cut to end at the clock's last
   * tick so that no one is retired (`stepUpDelayed`), published DELAYED keeping the threat's own
   * `rollRef`, his contact time moved with it, and his pressure reset as today. NEXT_TICK (a THROUGH
   * man he has neither registered nor dodged, so under a registration that rolls only, LOOKS or
   * ONE_ROLL; `stepUpNextTick`): one tick from now, re-published TRAVELLING, his contact time sooner by
   * the same seconds. NONE: left as he is: a registered THROUGH man, an INTERIOR man neither ARC nor
   * THROUGH, and a THROUGH man he dodged (`dodgedMen`), who comes from behind him (ADR:375), even when
   * no look has registered him again: the build's reading (CHOSEN, readings item 19), where AM-20
   * `stepUp` (filing.md:869) and plan.md:226 bring every unregistered THROUGH man to the next tick. A
   * record the walk leaves where it was is not published again. No die.
   */
  const walkSized = (sizing: StepUpSizingTunables, seconds: number): void => {
    for (const m of matchups) {
      const id = String(m.rusher.bio.id);
      const before = m.threat;
      if (before === undefined || !liveAtTick(before, tick) || createdOnTick.get(id) === tick) continue;
      // ADR-089 distance build: a man the places hold is moved by geometry (the quarterback's place), not walked.
      if (places?.hasRunner(m.rusher.bio.id) === true) continue;
      const walk = stepUpWalkOf(sizing, {
        approach: before.approach,
        alignment: before.alignment,
        registered: readBook === undefined || readBook.sees(m.rusher.bio.id),
        behind: dodgedMen.has(id),
      });
      if (walk === "DELAY") {
        const after = stepUpDelayed(before, seconds, tunables.clock.maxTick);
        if (after !== before) {
          m.threat = after;
          m.announcedArrival = false;
          if (book !== undefined) book.delayed(before, after);
          publishThreat(after, "DELAYED");
        }
        if (tunables.pocketMovement.stepUp.resetsEdgePressure) m.pressure = 0;
      } else if (walk === "NEXT_TICK") {
        const after = stepUpNextTick(before, tick, tunables.clock.tickStepSeconds);
        if (after === before) continue;
        m.threat = after;
        if (book !== undefined) book.sooner(before, after);
        publishThreat(after, "TRAVELLING");
      }
    }
  };

  /**
   * §7.2's climb, today's in full, factored so that the forced pick's STEP_UP and ADR-089 step 5a's
   * clean MOVE run the same lines (plan §2.1 item d): the step-up counted, `QB_DECISION` STEP_UP
   * published before its consequences, every rusher live at it marked for D21 (a step-4 block), and
   * every EDGE threat delayed by `stepUp.edgeThreatDelaySeconds`, published DELAYED, time-retired if
   * pushed past the clock, and his edge pressure reset; under the step-up leaf (ADR-089 step 7, plan
   * §2.6) the sized walk (`walkSized`) in place of that last loop. The caller advances the tick.
   */
  /**
   * ADR-089 M.41 (`pocket.chase.run`): the chase at the tuck (`sim/chase.ts`). Every card rusher from his place at
   * the escape, then every man and zone defender from the card: a zone man at his landmark, a man defender where his
   * receiver's route took him (a receiver kept in: the defender's own snap spot). No die.
   */
  const chaseAt = (live: ScrambleState, t: number): { readonly men: readonly ChaseMeeting[]; readonly firstYard: number } | undefined => {
    if (chaseRun === undefined || live.chase === undefined || places === undefined || placesRules === undefined || rules.kind !== "L" || rules.freeRun === undefined) return undefined;
    const chasers = chaseMen({
      run: chaseRun,
      rushers: live.chase.rushers,
      assignments: calls.defense.assignments,
      routes: tracks.map((x) => ({ receiver: x.assignment.receiver, lane: x.zone.horizontal, airYards: x.assignment.airYards, readySeconds: x.readySeconds })),
      tick: t,
      playerOf: (id) => requirePlayer(state, id),
      snapSpotOf: (id) => {
        const own = calls.snap?.defense.find((d) => String(d.player) === String(id));
        if (own === undefined) throw new PlacesError(`the snap picture has no entry for ${String(id)}, a man defender with no route to follow (no spot is invented)`);
        return { x: own.x, y: own.y };
      },
    });
    // His depth as A9 reads it for the run: at the escape's tick, whole yards.
    const men = chaseMeetings({
      freeRun: rules.freeRun,
      run: chaseRun,
      passer: {
        start: { x: places.ballX + (live.chase.side === "LEFT" ? -1 : 1) * chaseRun.runLaneOutYards, y: -Math.round(qbDepthAt(live.sinceTick)) },
        side: live.chase.side,
        ratings: freeRunRatingsOf(qb),
        ballX: places.ballX,
      },
      chasers,
      scanSeconds: placesRules.run.scanSeconds,
    });
    const first = men[0];
    return first === undefined ? undefined : { men, firstYard: first.yard };
  };
  const climb = (): void => {
    stepUpsUsed += 1;
    // The decision is published BEFORE its consequences, so the stream reads
    // as cause then effect: he climbed, and these arrivals moved because of it.
    log.qbDecision("STEP_UP");
    // ADR-089 step 7 (plan §2.1; AM-4 `rule.looks.return`): every ARC man live at this step-up comes
    // round behind him, under the sight block only.
    const roundBehind =
      sightBook === undefined ? [] : matchups.filter((m) => liveAtTick(m.threat, tick) && m.threat?.approach === "ARC");
    // ADR-089 step 4 (plan §2.1 `contactFrom`): every rusher live (not ARRIVED) at this STEP_UP
    // comes from BEHIND if his approach is ARC, from this STEP_UP on.
    if (book !== undefined) {
      for (const m of matchups) {
        if (liveAtTick(m.threat, tick)) liveAtStepUp.add(String(m.rusher.bio.id));
      }
    }
    // ADR-089 distance build (D1; engine-design.md section 5): under the places the step up moves HIS PLACE
    // forward (`stepUpYards`, with the ARC overrun), and every runner the places hold is solved again and
    // re-published where his ETA changed. It replaces, for those men, the delays below.
    if (places !== undefined && placesRules !== undefined) {
      const q = placesRules.qb;
      places.move({ at: tick, dy: -q.stepUpYards, dx: 0, arcYards: q.arcOverrunPerYard * q.stepUpYards });
      republishPlaces();
    }
    // ADR-089 step 7 (plan §2.6): under the step-up leaf the sized walk (`walkSized`); otherwise today's.
    if (stepUpRules !== undefined && stepUpDelay !== undefined) {
      walkSized(stepUpRules, stepUpDelay);
    } else {
      for (const m of matchups) {
        if (m.threat === undefined || m.threat.alignment !== "EDGE") continue;
        if (places?.hasRunner(m.rusher.bio.id) === true) continue;
        const beforeStepUp = m.threat;
        m.threat = delayThreat(m.threat, tunables.pocketMovement.stepUp.edgeThreatDelaySeconds);
        m.announcedArrival = false;
        // ADR-089 step 4: the step-up's wait joins his contact time (D21).
        if (book !== undefined) book.delayed(beforeStepUp, m.threat);
        // ADR-007: the climb is exactly the adjustment the printout used to
        // have to disclaim. The arrival it publishes here is the real one.
        publishThreat(m.threat, "DELAYED");
        // §7.2 TIME RETIREMENT: a step-up's own push-back can be what tips
        // an edge threat's ETA past the play's own clock.
        retireIfBeyondClock(m);
        // A rusher run past by a climbing quarterback starts his rep over.
        if (tunables.pocketMovement.stepUp.resetsEdgePressure) m.pressure = 0;
      }
    }
    // ADR-089 step 7: each man who came round behind is unregistered and gets his `:return` look on
    // his new remaining time, after the step-up's delays.
    if (sightBook !== undefined) sightBook.cameRoundBehind(tick, roundBehind.map((m) => ({ rusher: m.rusher.bio.id, threat: m.threat })));
  };

  // ADR-089 step 6 (plan §2.5; AM-13 `horizon`): under the rule the play runs one tick past the last
  // for a live scramble whose deadline is past it (`runsPastLastTick`); otherwise to the last tick.
  while (
    outcome === undefined &&
    (tick <= tunables.clock.maxTick || (outs?.noLateHorizonSack === true && runsPastLastTick(tunables, tick, scramble?.pursuitAtTick)))
  ) {
    log.tickStart(tick);

    // §7.2 — every input is last tick's: the bands each rusher posted (the doc's
    // single-rep rule), how far the nearest travelling rusher still has to come,
    // and the pressure each has accumulated. `previousBand` is exactly tick−0.5.
    // ADR-055 §6 — `activeThreats` no longer synthesises a threat out of the
    // pursuit clock once the pocket is vacated; see its own comment.
    // ADR-089 step 4: a `let` only so that a shed in the tick can rebuild it (§4.5 item 6, under the
    // contact block only); every other rule set never writes it after this line.
    let threats = activeThreats(matchups, scramble);
    // ADR-089 step 7 (plan §2's tick order, step 1): the top-of-tick looks, right after the tick's
    // threat list is built (empty while he scrambles, so no look then).
    if (sightBook !== undefined) sightBook.topOfTickLooks(tick, threats);
    // ADR-089 distance build (D2b): the men still in their blocks this tick, rebuilt each tick (never a threat).
    // D3a: under pressure by distance each unregistered one gets his felt look after the free men's, and the list
    // then carries who has been felt (registered by any look, which stays through a won rep).
    if (places !== undefined) {
      const engaged = scramble === undefined ? engagedNow() : [];
      if (pressureRules !== undefined && sightBook !== undefined) {
        sightBook.feltLooks(
          tick,
          engaged.map((e) => ({ rusher: e.rusher, alignment: e.alignment, side: e.side, feltSeconds: e.feltSeconds as number })),
        );
        places.setEngaged(engaged.map((e) => (sightBook.sees(e.rusher) ? { ...e, felt: true } : e)));
      } else {
        places.setEngaged(engaged);
      }
      // ADR-089 P27: this tick's frame, after the top-of-tick looks (so `felt` is as of them) and before the tick's status, the line battle and
      // his moves; none while he scrambles (`engaged` is empty then and the status is not written).
      if (scramble === undefined) writePlacesFrame(tick);
    }
    /**
     * D3b: the men in their blocks he has felt, as clocks (`etaTick` the tick plus their felt time): read by the status's
     * arrival floor, must act's first minimum, the urgency, the lane and the side he breaks to; never a threat. Empty
     * without pressure by distance.
     */
    const feltNow: FeltClock[] =
      places === undefined || pressureRules === undefined
        ? []
        : places.engaged.flatMap((e) =>
            e.felt === true && e.feltSeconds !== undefined
              ? [{ rusher: e.rusher, alignment: e.alignment, wonAtTick: tick, etaTick: Number((tick + e.feltSeconds).toFixed(1)), rollRef: "", engaged: true as const }]
              : [],
          );
    /** ADR-089 step 4: the arrival contest ran on this tick (CONTEST_BEFORE_THROW's site). */
    let contestedThisTick = false;

    // ADR-007 — he is here. Published before the status it produces, because the
    // arrival is the CAUSE of the IMMEDIATE the next line reports.
    if (scramble === undefined) {
      for (const m of matchups) {
        if (m.threat === undefined || m.announcedArrival) continue;
        if (m.threat.etaTick > tick) continue;
        publishThreat(m.threat, "ARRIVED");
        m.announcedArrival = true;
      }
    }

    /**
     * §7.2's status — `undefined` for exactly as long as `scramble` is
     * defined.
     *
     * ADR-055 §6 (backlog entry 84): a vacated pocket has no status.
     * `POCKET_STATUS` is not published while the quarterback is out of the
     * pocket (point 2 below), and the channel that used to make every
     * pursuit tick dirty by construction — feeding `deadlineTick − tick`
     * into `pocketFloorFromArrival` — is not fed at all any more (point 1):
     * `threats` is `[]` throughout a scramble, so `minTimeToArrival` reads
     * `undefined` and there is nothing here to floor a status with. Nothing
     * is lost: `QB_PURSUIT` (ADR-054) already carries `sinceTick` and
     * `deadlineTick`, the deadline never moves once set, and `deadlineTick −
     * tick` reconstructs exactly what this channel used to compute — the
     * silence is bracketed by that event and the play's terminal event, not
     * ambiguous (backlog entry 84's re-opening of ADR-055 §6).
     */
    let pocket: PocketStatusRung | undefined;
    let statusInputs: TickStatusInputs | undefined;
    /** ADR-089 step 5a: the status this tick published; a rebuild after a shed never changes it. */
    let publishedStatus: PocketStatusRung | undefined;
    if (scramble === undefined) {
      // ADR-089 step 2 — under `pocket.forcing` COUNTER_LESS_SEEN (the narrower counter rule,
      // information only) a matchup whose won rep has a live threat in `threats` is left out of
      // the counter (`counterExcludes`); under every other rule this is today's reduce, and
      // `counterExcludes` is never called.
      const highest =
        forcing === "COUNTER_LESS_SEEN"
          ? matchups.reduce((max, m) => (counterExcludes(m, threats) ? max : Math.max(max, m.pressure)), 0)
          : matchups.reduce((max, m) => Math.max(max, m.pressure), 0);
      // ADR-058 — ARRIVAL IS AUTHORITATIVE FOR A WON REP IT CAN SEE. A won rep
      // (`startsThreat(m.previousBand)`) with a live threat (`m.threat !==
      // undefined`) is already inside `threats` below, so `pocketFloorFromArrival`
      // floors it off the actual time-to-arrival — finer-grained than bandFloor's
      // blanket COLLAPSING, and sometimes lower (a slower EDGE win) or higher (an
      // interior win at `minTta 0.5`, IMMEDIATE). Handing bandFloor that same band
      // would either duplicate arrival's answer or override it with a coarser one,
      // which is the crossing ADR-058 closes. bandFloor keeps flooring a won rep
      // ONLY when arrival cannot see it: `m.threat === undefined` means this
      // matchup's just-won threat was already time-retired
      // (`retireIfBeyondClock`, §7.2 TIME RETIREMENT) because its whole-life ETA
      // was beyond `clock.maxTick` — arrival has nothing to floor with there
      // (§7.1 dates this population at 6 occurrences in 40,000 plays), and this is
      // the "keeps" carve-out `resolve/pocket.ts`'s `pocketFloorFor` doc names.
      // D3b (design 3.3): under pressure by distance the band floor keeps only that carve-out (a won rep whose threat was
      // time-retired, which arrival cannot see); a beaten block floors nothing, the counter is off.
      const previousBands = matchups.flatMap((m) => {
        if (m.previousBand === undefined) return [];
        if (pressureRules !== undefined) return m.previousBand === "RUSHER_WINS_REP" && m.threat === undefined ? [m.previousBand] : [];
        if (startsThreat(m.previousBand) && m.threat !== undefined) return [];
        return [m.previousBand];
      });
      pocket =
        feltTunables === undefined || feltNow.length === 0
          ? pocketStatusFor(tunables, highest, previousBands, minTimeToArrival(threats, tick))
          : pocketStatusWithFelt(tunables, feltTunables, highest, previousBands, minTimeToArrival(threats, tick), minTimeToArrival(feltNow, tick));
      log.pocketStatus(pocket);
      publishedStatus = pocket;
      // ADR-089 step 4: what a rebuild after a shed re-reads the status from (the counter and the
      // band floor stay the tick's own; the shed moved threats, not pressure).
      statusInputs = { highest, previousBands };
    }

    // ---- §7.1 line battle (feeds the NEXT tick's pocket status) -------------
    // Suspended once the QB is out of the pocket: the protection is broken and
    // what is left is pursuit, which runs on the scramble's own clock (§8.8).
    if (scramble === undefined) {
      const tickRng = rushRng.fork(`t${tick.toFixed(1)}`);
      if (places !== undefined) {
        pushRefs.clear();
        freeAtTickStart = new Set(matchups.filter((x) => x.threat === undefined).map((x) => String(x.rusher.bio.id)));
      }
      for (const m of matchups) {
        // ADR-089 step 3 (E4): a late block has its own branch, before the rep (critique 3 B1).
        if (m.late !== undefined) {
          resolveLateTick(m, m.late, tickRng);
          continue;
        }
        // §7.3 / §7.4 — nobody is blocking him, so there is no rep to roll. His
        // threat was created at the snap and nothing at the line can reset it:
        // only the quarterback moving, or the clock, changes what happens next.
        if (m.blocker === undefined) continue;
        const blocker = m.blocker;
        // ADR-059 — lazily draws and memoizes `m.rep` on the first tick this
        // matchup is needed; every later tick is a no-op here and reuses it.
        resolvePassRushRepFor(m);
        const rep = m.rep;
        if (rep === undefined) throw new Error("@ff/engine: pass_rush_rep did not resolve for a blocked matchup");
        // Today's jitter tick (the block clock reads `tick` for its gradual margin). `tickRollRef` is the roll this
        // tick's band rests on: the tick's own jitter roll.
        const rush: PassRushTickOutcome = resolvePassRushTick({
          tunables,
          rusher: m.rusher,
          blocker,
          repMargin: rep.margin,
          rollRef: rep.rollRef,
          tickRng,
          tick,
          ...(m.helpDivisor === undefined ? {} : { helpDivisor: m.helpDivisor }),
        });
        const tickRollRef: string = rush.check.roll.rngLabel;
        log.check(rush.check);
        // ADR-089 distance build (D4): a POWER rep with no threat yet and a tick margin above 0, below the win line,
        // drives his pile back this tick (it enters the next frame); this tick's roll is what a PUSH arrival names.
        if (places !== undefined) {
          pushRefs.set(String(m.rusher.bio.id), tickRollRef);
          if (placesRules?.push !== undefined && m.move === "POWER" && m.threat === undefined) {
            places.addPush(m.rusher.bio.id, pushStepYards(placesRules.push, rush.margin, winMinMargin(tunables) - 1, tunables.clock.tickStepSeconds));
          }
        }
        // ADR-089 step 7 (owner ruling of 2026-12-18, "Look for him like anyone else"): a bull rusher (PUSH)
        // gets NO early registration. The calibration count found nearly every first BLOCKER_BEATEN registration
        // a false alarm, so he is looked for at his threat's creation and at each later half-second tick (LOOKS),
        // or draws the one roll at creation (ONE_ROLL), like any other rusher.
        // ADR-089 §4.0, shape L: PUSH is a POWER rep in the PUSH range that reported BEATEN before it won (F1 option (b)).
        if (rules.kind === "L" && rush.band === "BLOCKER_BEATEN") m.beatenSeen = true;
        // D3b: the counter is off under pressure by distance (design 3.3); `m.pressure` stays 0.
        if (pressureRules === undefined) m.pressure = advancePressure(m.pressure, rush);
        m.previousBand = rush.band;
        // CALIBRATION-BACKLOG entry 73 — the run of consecutive `BLOCKER_CONTAINS`
        // reps this matchup has JUST posted. Any other band breaks the streak,
        // per `continuesContainStreak`; updated before the branch chain below so
        // this tick's own band already counts toward (or resets) it.
        m.consecutiveContains = continuesContainStreak(rush.band)
          ? m.consecutiveContains + 1
          : 0;
        // A won rep does not arrive; it departs. The threat outlives the rep
        // that created it until the blocker resets him, sustained containment
        // retires him (entry 73, below), or the QB moves.
        //
        // `startsThreat` is checked BEFORE `clearsThreat`, so `clearsThreat`
        // is never reached for whichever band `startsThreat` claims — today
        // that is only `RUSHER_WINS_REP`, and deliberately: `resolve/passRush
        // .ts`'s `bandFor` gives a tick exactly one band from one margin, and
        // no band is both "he won" and "the blocker reset him". See
        // `resolve/rushThreat.ts`'s `_WinningBandNeverClearsItsOwnThreat` for
        // the compile-time enforcement and CALIBRATION-BACKLOG entry 59 for
        // the identity-check evidence that reordering this chain is a no-op.
        const before = m.threat;
        if (startsThreat(rush.band)) {
          // ADR-089 P4: the approach, computed once at the matchup's first win, only under `pocket-1`.
          if (labelThreat !== undefined && m.wonApproach === undefined) {
            m.wonApproach = labelThreat(
              {
                origin: "WON_REP",
                alignment: m.alignment,
                move: m.move,
                // ADR-089 step 9: a helped rusher's card reads his gain divided, as his ticks do (§4.0's push range).
                repMargin: m.helpDivisor === undefined ? rep.margin : helpedRepMargin(rep.margin, m.helpDivisor),
                ...(m.beatenSeen === undefined ? {} : { beatenSeen: m.beatenSeen }),
              },
              m.rusher.bio.id,
            );
          }
          const won = places !== undefined ? undefined : withApproach(threatFromWonRep({
            tunables,
            rusher: m.rusher.bio.id,
            alignment: m.alignment,
            move: m.move,
            margin: rush.margin,
            tick,
            rollRef: tickRollRef,
            // CALIBRATION-BACKLOG entry 155 — the blocked path reads its own
            // `arrival.blockedDepthOffsetSecondsByAlignmentAndDepth` (a
            // deliberate copy of §7.4's free-runner offsets, not a shared
            // table — see that field's comment in `tunables.ts`). Those
            // offsets are non-zero on EDGE (BOX +0.5, DEEP +1.0), so this is
            // now LIVE for blocked EDGE rushers at those depths, not inert.
            position: m.rusher.bio.position,
          }), m.wonApproach);
          // ADR-089 distance build (D2b): under the places the ETA is solved from his place beyond his pile (`placesWon`).
          const placed = places === undefined ? undefined : placesWon(m, { origin: "WON_REP", rollRef: tickRollRef }, rush.margin);
          m.threat = soonerThreat(before, placed === undefined ? (won as RushThreat) : placed.threat);
          if (placed !== undefined && m.threat === placed.threat) {
            places?.release(m.rusher.bio.id);
            places?.register(placed.spec);
            if (m.wonApproach === "ARC") places?.markArc(m.rusher.bio.id);
          }
          // Winning again does not slow him down, so an existing sooner arrival
          // survives untouched — and an unchanged threat is not an event.
          if (m.threat !== before) {
            publishThreat(m.threat, "TRAVELLING");
            m.announcedArrival = false;
            // ADR-089 step 4: the won rep's contact time (D21): the crossing time plus his travel
            // (shape L), his `etaTick` on today's clock (T).
            if (book !== undefined) {
              if (places !== undefined) {
                book.startGrid(m.threat);
              } else if (rules.kind === "L") {
                book.startWonRepL(m.threat, {
                  tickStepSeconds: tunables.clock.tickStepSeconds,
                  threshold: winMinMargin(tunables),
                  margin: rush.margin,
                  previousMargin: m.previousMargin,
                });
              } else {
                book.startGrid(m.threat);
              }
            }
            // §7.2 TIME RETIREMENT — a whole-life ETA beyond `clock.maxTick`
            // never becomes a live threat, however decisively the rep was won.
            retireIfBeyondClock(m);
            // ADR-089 step 7 (plan §2.1): a won rep's threat is a creation, looked at on this tick;
            // a record that replaced his live one is not (his registration stands).
            if (sightBook !== undefined && before === undefined && m.threat !== undefined) sightBook.noteCreation(m.threat, tick);
            // ADR-089 step 7 (plan §2.6): a step-up on this tick does not walk it.
            if (stepUpRules !== undefined && before === undefined && m.threat !== undefined) createdOnTick.set(String(m.rusher.bio.id), tick);
          }
        } else if (clearsThreat(tunables, rush.band)) {
          if (before !== undefined) {
            publishThreat(before, "RESET");
            m.threat = undefined;
            m.announcedArrival = false;
            places?.release(m.rusher.bio.id);
          }
        } else if (before !== undefined) {
          if (retiresBySustainedContainment(tunables, rush.band, m.consecutiveContains)) {
            // CALIBRATION-BACKLOG entry 73 — two contained reps in a row against
            // the SAME live threat is the block actually holding, not one tackle
            // recovering position once. `RESET` is ADR-007's existing, already
            // generic word for "this threat is over" — the same publication
            // `BLOCKER_RESETS` and a broken scramble use, not a new event shape.
            publishThreat(before, "RESET");
            m.threat = undefined;
            m.announcedArrival = false;
            places?.release(m.rusher.bio.id);
            m.consecutiveContains = 0;
          } else {
            // Still coming, but a blocker who recovered position costs him ground.
            const delayed = delayMan(m, before, recoverySecondsFor(tunables, rush.band));
            if (delayed !== before) {
              m.threat = delayed;
              publishThreat(delayed, "DELAYED");
              m.announcedArrival = false;
              noteDelay(m, before, delayed);
              // §7.2 TIME RETIREMENT — a recovering blocker can push an
              // already-live threat's ETA past the play's own clock; that
              // threat is retired the moment the push does it, not merely
              // delayed further.
              retireIfBeyondClock(m);
            }
          }
        }
        // ADR-089 step 4: m(t - 0.5) for the next tick's crossing time, under a step-4 block only.
        if (book !== undefined) m.previousMargin = rush.margin;
      }
      // ADR-089 distance build (D4): the rushers this tick's push brought within a yard of him, in card order.
      if (places !== undefined) for (const m of matchups) pushArrival(m);
      // ADR-089 step 7 (plan §2's tick order, step 2): the line battle's beat looks, drawn where each
      // threat was created and written here, by remaining time and then the rusher's id.
      if (sightBook !== undefined) sightBook.beatLooks(tick);
    }

    // ---- §9.1/§9.2/§9.3/§9.4 routes ----------------------------------------
    for (const track of tracks) {
      // `pressed` is only ever true on a MAN assignment, so the defender is
      // present by construction; the guard is the type system's, not football's.
      const presser = track.coverage.kind === "MAN" ? track.coverage.defender : undefined;
      if (tick === tunables.clock.firstTick && track.pressed && presser !== undefined) {
        const release = resolveReleaseVsPress({
          tunables,
          receiver: track.receiver,
          defender: presser,
          coverageRng: coverageRng.fork(String(track.assignment.receiver)),
        });
        log.check(release.check);
        track.jamDelaySeconds = release.delaySeconds;
        track.readySeconds = routeReadySeconds(tunables, track.assignment.depthClass, release.delaySeconds);
        if (track.readyShift !== undefined) track.readySeconds = toMillisecondSeconds(track.readySeconds + track.readyShift);
        track.releaseReceiverMod = release.receiverCoverageModifier;
        track.releaseDefenderMod = release.defenderCoverageModifier;
      }

      if (tick >= track.readySeconds) resolveBreakPoint(track);

      // §8.8 — a receiver who has abandoned the route to find open grass is not
      // at a point on his route's timeline; the play has changed shape (ADR-007).
      // ADR-009 — and one who beat a zone and SAT DOWN in the window is not on
      // that timeline either: he reports SETTLED rather than OPEN and then the
      // flatly false DECAYING.
      const phase: RoutePhase =
        scramble !== undefined && track.scrambleBaseOpenness !== undefined
          ? "SCRAMBLE_DRILL"
          : routePhaseAt(tunables, tick, track.readySeconds, track.jamDelaySeconds, track.settled, decayStartOf(tunables, track));
      const openness = currentOpenness(tunables, track, tick, scramble);
      if (phase !== track.lastPhase || openness !== track.lastOpenness) {
        log.routeStatus(track.receiver.bio.id, track.assignment.routeName, phase, openness);
        track.lastPhase = phase;
        track.lastOpenness = openness;
      }
    }

    // ---- §8.2/§8.3 reads ----------------------------------------------------
    /** One §8.3 read of one receiver, emitted and recorded on his track. */
    const takeRead = (target: ReceiverTrack, labelPart: string): number => {
      // §8.8 — a scrambling QB does not see the whole field. The cone rides on
      // §8.3's awareness roll, which is the check the doc writes it against.
      const vision =
        scramble === undefined ? [] : [visionConeRollModifier(tunables, target.assignment.depthClass)];
      const misread = coverageMisreadModifier(tunables, target, tick, scramble);
      const read = resolveQbRead(
        tunables,
        qb,
        readOpenness(tunables, target, tick, scramble),
        qbReadRng.fork(`t${tick.toFixed(1)}:${labelPart}:${String(target.receiver.bio.id)}:read`),
        misread === undefined ? vision : [...vision, misread],
        // ADR-089 M.25 R74, part 3 (`pocket.window.sticks`): 0 without the block.
        sticksDiscountFor(tunables.pocket.window?.sticks, state.down, lineToGain, target.assignment.airYards),
      );
      log.qbRead(
        target.receiver.bio.id,
        read.actualOpenness,
        read.perceivedOpenness,
        read.effectiveOpenness,
        read.varianceRoll,
        read.testsAttrs,
      );
      target.lastRead = { perceived: read.perceivedOpenness, effective: read.effectiveOpenness, openBeforeSticks: read.openBeforeSticks };
      return read.effectiveOpenness;
    };

    // ADR-089 step 7 (plan §2's tick order, step 3; §2.2): under the book, what the readers read on
    // this tick, known before the reads: must act's registered part, the LATE read penalty and the
    // status the read penalty reads (`sightReadsOf`). Without the book none of it runs.
    const sightReads: SightReads<RushThreat> | undefined =
      readBook === undefined || readings === undefined || pocket === undefined || statusInputs === undefined
        ? undefined
        : sightReadsOf({
            tunables,
            ...(feltTunables === undefined ? {} : { feltTunables }),
            registration: readings,
            forcing,
            tick,
            threats,
            sight: readBook,
            mustActStood,
            published: pocket,
            statusInputs,
            ...(guessRule === undefined ? {} : { guess: guessRule }),
            ...(feltNow.length === 0 ? {} : { felt: feltNow }),
          });
    // ADR-055 §6 point 3 — pursuit's own read-capacity constant, not
    // `pocket.readCapacityDelta` borrowed through a rung it no longer has.
    // ADR-089 step 7 (plan §2.2): under the book the pocket's delta is read from the status the read
    // penalty reads, and the LATE read penalty is added to it (one read fewer, the pocket's own
    // mechanism, so `qb.minReadsPerTick` still floors it); the throw bars are never touched.
    const capacityDelta =
      pocket === undefined
        ? tunables.scramble.readCapacityDelta
        : sightReads === undefined
          ? readCapacityDeltaFor(tunables, pocket)
          : readCapacityDeltaFor(tunables, sightReads.readStatus) + sightReads.lateDelta;
    /**
     * §8.1: he is on this read and the route has not declared. He turns it loose on timing (true, the break
     * resolved) or he waits. Under `pace` a lead off the half-second grid costs the half-tick it starts.
     */
    const anticipates = (step: ProgressionStep): boolean => {
      const target = step.track;
      const lead = Number((target.readySeconds - tick).toFixed(pace === undefined ? 1 : 3));
      // Too early even to consider: no die, so no CHECK (ADR-005).
      if (!anticipationAvailable(tunables, lead)) return false;
      anticipationIndex += 1;
      const antic = resolveAnticipation({
        tunables,
        qb,
        system,
        leadSeconds: lead,
        ...(pace === undefined ? {} : { leadHalfTicks: leadHalfTicks(tunables, lead) }),
        depthClass: target.assignment.depthClass,
        firstRead: step.progressionIndex === 0,
        // ADR-008 — the pair term. Absent table ⇒ neutral ⇒ unchanged.
        receiver: target.assignment.receiver,
        chemistry: state.chemistry,
        anticipationRng: qbReadRng.fork(
          `t${tick.toFixed(1)}:a${anticipationIndex}:${String(target.receiver.bio.id)}:anticipation`,
        ),
      });
      log.check(antic.check);
      if (!antic.anticipated) return false;
      // He is throwing to the spot: the break resolves now, and the window he
      // reads is the window that will exist when the ball gets there.
      resolveBreakPoint(target);
      return true;
    };
    const readCandidates = (): TargetCandidate[] =>
      tracks
        .filter((t) => t.lastRead !== undefined)
        .map((t) => ({ receiver: t.receiver.bio.id, effectiveOpenness: t.lastRead?.effective ?? 0 }));
    const bestOf = (list: readonly TargetCandidate[]): number =>
      list.reduce((max, c) => Math.max(max, c.effectiveOpenness), Number.NEGATIVE_INFINITY);

    /** ADR-089 M.34, `pace`: the throw a look caused this tick, decided when that look ended (never before the floor). */
    let lookThrow: { readonly at: number; readonly outlet?: PlayerId } | undefined;
    if (pace === undefined || scramble !== undefined) {
      readAccumulator += readCapacityPerTick(tunables, qb, system, capacityDelta);
      let reads = Math.floor(readAccumulator);
      readAccumulator -= reads;
      while (reads > 0 && readsUsed < maxReads) {
        // Out of structure the progression is off (§8.8's scramble drill): he is
        // not working a read list any more, he is looking for anyone.
        const step =
          scramble === undefined
            ? progressionStep(tracks, readOrder, readPointer)
            : nextReadable(tracks, readOrder, readPointer);
        if (step === undefined) break;
        const target = step.track;

        // §8.1 — he is ON this read and the route has not declared. He turns it
        // loose on timing or he waits; he does NOT jump to the next man because
        // the next man happens to be ready. That skip is what made every reading
        // system produce the same quarterback (CALIBRATION-BACKLOG 2b).
        if (target.baseOpenness === undefined && !anticipates(step)) break;

        readIndex += 1;
        takeRead(target, `r${readIndex}`);
        target.reachedInProgression = true;
        readPointer = step.nextPointer;
        readsUsed += 1;
        reads -= 1;
      }
    } else {
      // THE LOOK CLOCK (ADR-089 M.34; `sim/timing.ts`): one look at a time, each ending inside a tick.
      const lookSeconds = lookSecondsFor(tunables, pace, qb, system, capacityDelta);
      while (readsUsed < maxReads) {
        const step = progressionStep(tracks, readOrder, readPointer);
        if (step === undefined) break;
        const target = step.track;
        if (firstLookTaken) {
          look = advanceLook(look, tick, lookSeconds);
          if (look.workDoneAt === undefined) break;
        }
        let at: number;
        if (target.baseOpenness === undefined) {
          if (!anticipates(step)) break;
          at = tick;
        } else if (firstLookTaken) {
          const work = look.workDoneAt as number;
          at = target.readySeconds <= tick ? Math.max(work, target.readySeconds) : work;
        } else {
          at = Math.min(target.readySeconds, tick);
        }

        readIndex += 1;
        takeRead(target, `r${readIndex}`);
        target.reachedInProgression = true;
        readPointer = step.nextPointer;
        readsUsed += 1;
        firstLookTaken = true;
        look = freshLook(at);

        // No aimed pocket throw before the drop floor; he reads on.
        if (tick < floorSeconds) continue;
        const decided = Math.max(at, floorSeconds);
        // THE NORMAL BAR, tested after each look: two can end in one tick.
        if (bestOf(readCandidates()) >= throwThreshold) {
          lookThrow = { at: decided };
          break;
        }
        // THE COUNT RUNS SHORT: he cannot finish his next read before it, so he looks at his outlet now, at
        // no look cost, and throws it if it is open enough to throw to at all.
        if (shortCheckdownTaken || readsUsed >= maxReads) continue;
        const following = progressionStep(tracks, readOrder, readPointer)?.track;
        if (following === undefined) continue;
        const soonest = at + lookSeconds;
        const nextAt =
          following.baseOpenness !== undefined && following.readySeconds > tick ? soonest : Math.max(soonest, following.readySeconds);
        if (toMillisecondSeconds(nextAt) <= budgetSeconds) continue;
        const outlet = checkdownTrack(tracks, readOrder);
        if (outlet === undefined || outlet.reachedInProgression) continue;
        shortCheckdownTaken = true;
        takeRead(outlet, "checkdown-short");
        outlet.reachedInProgression = true;
        if ((outlet.lastRead?.openBeforeSticks ?? 0) >= tunables.qb.checkdown.threshold) {
          lookThrow = { at: decided, outlet: outlet.receiver.bio.id };
          break;
        }
      }
    }

    // ---- §8.5/§8.7 decision -------------------------------------------------
    let candidates = readCandidates();
    // The nearest live threat's time to arrival, from the tick's own `threats` (the list the
    // status's arrival floor read above, so the threat part and the published `POCKET_STATUS`
    // agree by construction). Pure: `threats` is never written after it is built, so computing it
    // here rather than at the sack below moves nothing.
    let minTta = minTimeToArrival(threats, tick);
    // ADR-089 step 2 — WHAT FORCES HIM, the pocket's part of `mustDecide` and the movement gate's
    // condition. `STEP_1` and `COUNTER_LESS_SEEN`: the status (`pocket.forcesDecision`), today's
    // expression on today's `pocket`. `PER_RUSHER`: must act's threat part (§4.3), a threat within
    // `arrival.collapsingWithinSeconds` or one arrived. Without step 7's sight every threat counts
    // as registered, so both minima are `minTta`; under it (plan §2.2) the first is the nearest
    // registered threat's (`sightReads`, computed before the reads on this same list), so a man he
    // has not registered sets it only by his arrival. The counter and the band floor alone no
    // longer force. 2.12: under his guess the first part reads his guess of each registered man by the
    // integer test in whole tenths (`mustActByGuess`); his arrival still forces by the truth.
    let forced: boolean =
      pocket !== undefined &&
      (forcing === "PER_RUSHER"
        ? sightReads !== undefined && guessRule !== undefined
          ? mustActByGuess(guessRule, [...sightReads.registered, ...sightReads.felt], minTta, tick)
          : mustActThreat(tunables, sightReads === undefined ? minTta : sightReads.minTtaRegistered, minTta)
        : forcesDecision(tunables, pocket));
    if (readBook !== undefined) mustActStood = forced;
    // ADR-055 §6 point 4 — pursuit's own condition, not `pocket.forcesDecision`'s
    // list membership borrowed through a rung pursuit no longer has. See
    // `resolve/scramble.ts`'s `pursuitForcesDecision` for the derivation.
    // ADR-089 step 2: the pocket branch's count part (`tick >= budgetSeconds || readsUsed >=
    // maxReads`) is unchanged under every rule.
    //
    // ADR-089 step 5a (D26): under `pocket.cleanPocket` the pocket branch is `mustDecideNow`, whose
    // count part also waits for the drop floor; under every other rule set, today's expression.
    let mustDecide =
      pocket === undefined
        ? scramble !== undefined && pursuitForcesDecision(tunables, tick, scramble.pursuitAtTick)
        : cleanPocket === undefined
          ? forced || tick >= budgetSeconds || readsUsed >= maxReads
          : mustDecideNow({ forced, tick, budgetSeconds, readsUsed, maxReads, floorSeconds });
    // ADR-089 step 5a, the drop floor: in the pocket and before it, no aimed throw is decided and no
    // checkdown look is taken (pressured or clean); throws on the run are not bound. Always false
    // without the block (`floorSeconds` 0).
    const beforeFloor = scramble === undefined && tick < floorSeconds;
    /**
     * ADR-089 M.41 (`pocket.chase.takeoff`): no escape before the drop floor his throws wait for; otherwise the
     * escape cap's answer, and nothing without either.
     */
    const escapeGate = (): { readonly escapeAvailable?: boolean } => {
      if (takeoffHeld && beforeFloor) return { escapeAvailable: false };
      return escapeCap === undefined ? {} : { escapeAvailable: escapeLeft(escapeCap, escapesSpent) };
    };
    // ADR-055 §6 point 3 — pursuit's own accuracy constant for any throw released
    // this tick, not `pocket.accuracyModifier` borrowed through a rung it no
    // longer has (`resolveAccuracy`'s consumer, `throwTo`, below).
    let accuracyPenalty: AccuracyPenalty =
      pocket === undefined ? accuracyPenaltyForPursuit(tunables) : accuracyPenaltyForPocket(tunables, pocket);

    /**
     * ADR-089 step 4 (§4.5 item 6; plan §2.2 item 6) — THE REBUILD, after a shed in this tick and
     * under the contact block only: the threat list as it now stands (`activeThreats`), its minimum
     * time to arrival, the status on it and what forces him, then `mustDecide` and the accuracy row,
     * so the move branch reads the threats as they now are. No second `POCKET_STATUS` is published.
     */
    const rebuildAfterShed = (): void => {
      if (contact === undefined || pocket === undefined || statusInputs === undefined) {
        throw new Error("@ff/engine: a rebuild outside the contact block or the pocket");
      }
      // ADR-089 step 7 (plan §2.2): under the book must act's first minimum is over the men he has
      // registered, as at the tick's own must act; a must act first set here carries no LATE penalty
      // (this tick's reads are spent, and on the next tick it stood when this one ended). 2.12: under
      // his guess it reads his guess of them, as at the tick's own must act.
      const r = rebuiltTick({
        tunables,
        live: activeThreats(matchups, scramble),
        tick,
        status: statusInputs,
        forcing,
        ...(readBook === undefined ? {} : { sees: (rusher: PlayerId) => readBook.sees(rusher) }),
        ...(guessRule === undefined ? {} : { guess: guessRule }),
        ...(pressureRules === undefined ? {} : { felt: feltNow, ...(feltTunables === undefined ? {} : { feltTunables }) }),
      });
      threats = r.threats;
      minTta = r.minTta;
      pocket = r.pocket;
      forced = r.forced;
      if (readBook !== undefined) mustActStood = forced;
      mustDecide =
        cleanPocket === undefined
          ? forced || tick >= budgetSeconds || readsUsed >= maxReads
          : mustDecideNow({ forced, tick, budgetSeconds, readsUsed, maxReads, floorSeconds });
      accuracyPenalty = accuracyPenaltyForPocket(tunables, pocket);
    };

    /** When he decided this tick's throw: the look that caused it under `pace` (ADR-089 M.34), else the tick. */
    const decisionAt = lookThrow?.at ?? tick;
    /**
     * A decision inside the tick: who has reached him is read against it in place of the grid (ADR-089 M.34). Only
     * a look under `pace` ends off the tick, so every other throw keeps the grid's rule.
     */
    const decidedEarly = decisionAt < tick;
    const throwTo = (selection: ReturnType<typeof selectTarget>, outletId: PlayerId | undefined): PlayOutcome => {
      const track = tracks.find((t) => t.receiver.bio.id === selection.selected.receiver);
      if (track === undefined) throw new Error("@ff/engine: selected target has no route track");
      log.check(selection.check);
      // A §8.5 decision-quality roll ran, so these branches may carry a tier
      // (ADR-005). CHECKDOWN and THROW differ in WHICH receiver he took, not in
      // whether a decision was made — the outlet competes, it is not a fallback
      // that skips the decision.
      const isCheckdown = outletId !== undefined && selection.selected.receiver === outletId;
      log.qbDecision(isCheckdown ? "CHECKDOWN" : "THROW", {
        target: selection.selected.receiver,
        tier: selection.check.tier,
      });
      // ADR-089 step 4 (§4.5 item 1; plan §2.2 items 1 and 7) — THROW FIRST, then what reached him.
      // A throw on a tick where a threat is ARRIVED is a hit: `QB_HIT` ARRIVAL for the first in the
      // grid's order, no contest (either step-4 block). Under the motion block the release is the
      // decision tick plus rho(release), and the earliest rusher not ARRIVED whose D21 contact time
      // is at or before it (whole milliseconds) is `QB_HIT` THROWING; the ball still goes, on the
      // IMMEDIATE accuracy row with today's poise refund. One of each at most per throw. Under step
      // 7's sizing leaf, and only there, a man whose contact is at or before the decision tick,
      // compared in seconds, races no throw (`throwingHit`'s `afterTick`, below).
      let throwPenalty = accuracyPenalty;
      let releaseAt: number | undefined;
      if (book !== undefined) {
        const arrivedNow = arrivedInGridOrder(
          decidedEarly ? threats.filter((t) => toMilliseconds(book.contactSeconds(t.rusher)) <= toMilliseconds(decisionAt)) : threats,
          tick,
          tunables,
        );
        const first = arrivedNow[0];
        if (first !== undefined) log.qbHit(qbHitOf(first, "ARRIVAL"));
        // No motion after an escape (AM-7 item 6; plan §3.2 item 10): a throw on the run leaves at
        // its tick, with no releaseSeconds and no THROWING race.
        if (motion !== undefined && scramble === undefined) {
          const r = rho(getAttr(qb.attributes.values, ATTR.release), motion);
          releaseAt = toMilliseconds(decisionAt + r) / 1000;
          const arrivedIds = new Set(arrivedNow.map((t) => String(t.rusher)));
          const entrants = activeThreats(matchups, scramble).map((t) => ({
            threat: t,
            rusher: t.rusher,
            alignment: t.alignment,
            etaTick: t.etaTick,
            contactSeconds: book.contactSeconds(t.rusher),
            arrived: (!decidedEarly && t.etaTick <= tick) || arrivedIds.has(String(t.rusher)),
          }));
          // ADR-089 step 7 (the race's bound, behind the sizing leaf; ruling D): under the step-up
          // sized by the drop (`stepUpRules`) a man the walk moved off the half-second grid can have
          // his contact at or before this tick, compared in seconds, while the grid has not ARRIVED
          // him; he races no throw on it. The release stays in whole milliseconds. Without the leaf
          // the race is step 4's, line for line.
          const hit = throwingHit(entrants, decisionAt, r, tunables.arrival.simultaneousArrivalPriority, stepUpRules === undefined ? {} : { afterTick: true });
          if (hit !== undefined) {
            log.qbHit(qbHitOf(hit.threat, "THROWING"));
            throwPenalty = accuracyPenaltyForPocket(tunables, "IMMEDIATE");
          }
        }
      }
      return resolveThrow({
        tunables,
        log,
        qb,
        track,
        tick,
        accuracyPenalty: throwPenalty,
        releaseSeconds: releaseAt,
        // §8.4's throw type is chosen by the window the ball must fit, not by what the catch is worth on
        // the down: the value before the sticks' discount (equal to the candidate's own without it).
        effectiveOpenness: track.lastRead?.openBeforeSticks ?? selection.selected.effectiveOpenness,
        chemistry: chemistryLevel(tunables, state.chemistry, state.quarterback, track.assignment.receiver),
        coverageRng,
        throwRng,
        catchRng,
        tipRng,
        carrierRng,
        ballOn: state.ballOn,
        scramble,
        recoverySpots,
        airYardsOf: (id) => airYardsFor(tracks, id),
      });
    };

    // ADR-089 step 4, `contact.order` CONTEST_BEFORE_THROW (D13, information only): the contest runs
    // before the throw checks, under the sack branch's own condition. The design order
    // (CONTEST_AFTER_THROW) leaves this to the sack site below.
    if (
      contact !== undefined &&
      contact.order === "CONTEST_BEFORE_THROW" &&
      pocket !== undefined &&
      minTta !== undefined &&
      minTta <= 0 &&
      sacksWithoutTarget(tunables, pocket)
    ) {
      contestedThisTick = true;
      if (contestArrivals(arrivedInGridOrder(threats, tick, tunables)) === "SACK") {
        outcome = sack(tick);
        break;
      }
      rebuildAfterShed();
    }

    // ADR-089 M.34: the outlet he came to because his count ran short, and likes. Today's selection die over that
    // one man.
    if (lookThrow?.outlet !== undefined) {
      const short = lookThrow.outlet;
      outcome = throwTo(
        selectTarget(
          tunables,
          qb,
          candidates.filter((c) => c.receiver === short),
          qbReadRng.fork(`t${tick.toFixed(1)}:decision`),
        ),
        short,
      );
      break;
    }

    if (!beforeFloor && candidates.length > 0 && bestOf(candidates) >= throwThreshold) {
      outcome = throwTo(
        selectTarget(tunables, qb, candidates, qbReadRng.fork(`t${tick.toFixed(1)}:decision`)),
        undefined,
      );
      break;
    }

    /**
     * §8.1's "max reads before CHECKDOWN". The outlet is not a progression read
     * and does not cost one — that is what an outlet IS: he can see the back in
     * the flat without leaving his read. So it is looked at whenever the moment
     * forces a decision, whether the pocket forced it or the clock did.
     *
     * It then COMPETES in §8.5's pool rather than pre-empting it. Giving the
     * outlet precedence made 40% of all attempts checkdowns and put half the
     * throws on a single tick; denying it under pressure took full-field sacks to
     * 24%, because a progression quarterback whose read has not broken had
     * nothing to do but wear the hit. Neither is football. He looks at it, and
     * the decision-quality roll ranks it against everything else he has seen —
     * with a floor of its own, so a covered outlet is not thrown to.
     */
    let outletId: PlayerId | undefined;
    if (mustDecide && scramble === undefined && !beforeFloor) {
      const outlet = checkdownTrack(tracks, readOrder);
      if (outlet !== undefined && !outlet.reachedInProgression) {
        takeRead(outlet, "checkdown");
        // ADR-089 M.25 R74: this bar asks whether the outlet is open enough to throw to at all, so it reads
        // him before the sticks' discount; he then competes on the discounted value, as every man does.
        if ((outlet.lastRead?.openBeforeSticks ?? 0) >= tunables.qb.checkdown.threshold) {
          outletId = outlet.receiver.bio.id;
          candidates = readCandidates();
        } else {
          // Looked and did not like it. He keeps the look (it is a real read)
          // but the outlet does not enter the pool at a bar it cannot clear.
          candidates = readCandidates().filter((c) => c.receiver !== outlet.receiver.bio.id);
        }
      }
    }

    // ADR-089 step 5a (item b, D23): on a clean expiry with `d23` the pool is cut to men at the
    // expiry bar (30) or more and today's decision roll runs on it; the desperation throw at 25 is
    // not taken, and nobody at 30 goes on to the pick below. After a clean break-out with
    // `d23OnRun` the desperation throw is not taken on the run either (the normal-bar throw above
    // stays). Before the floor no throw is decided.
    const cleanD23 =
      cleanPocket !== undefined &&
      cleanPocket.d23 &&
      cleanExpiry({ mustDecide, forced, scrambling: scramble !== undefined, publishedStatus, contested: contestedThisTick });
    if (cleanD23) {
      const pool = d23Pool(candidates, cleanPocket.expiryBar);
      if (pool.length > 0) {
        outcome = throwTo(selectTarget(tunables, qb, pool, qbReadRng.fork(`t${tick.toFixed(1)}:decision`)), outletId);
        break;
      }
    } else if (
      mustDecide &&
      !beforeFloor &&
      !(cleanBreakOut && cleanPocket?.d23OnRun === true) &&
      // ADR-089 step 7 (plan §2.2, arm J9; AM-20 `never` LITERAL, information only): no desperation
      // throw on a tick on which a man he has not registered arrives. Under NO_CHOICE it stands.
      sightReads?.noDesperationThrow !== true &&
      candidates.length > 0 &&
      bestOf(candidates) >= tunables.qb.desperationThreshold
    ) {
      outcome = throwTo(
        selectTarget(tunables, qb, candidates, qbReadRng.fork(`t${tick.toFixed(1)}:decision`)),
        outletId,
      );
      break;
    }

    const throwawayAvailable = tick >= tunables.qb.throwawayEarliestSeconds;
    /**
     * ADR-089 step 6 (plan §2.1; AM-13 `throwawayRule`): whether a throwaway is legal in the pocket,
     * read where one can be chosen, the forced pick and the CLOCK_EXPIRED path. Under the throwaway
     * rule it is legal at or past the floor on a tick on which a route has reached its break
     * (`throwawayLegalInPocket`), in place of the 2.0 s gate, and never on a tick that ran an arrival
     * contest: a throwaway with a hand on him is the contact choice, step 7's, so at step 6 none
     * comes on the tick of an `arrival_contest` (S-15's clause as read here; a throwaway on a later
     * tick stands). The rule is read first, so every reading of it is counted
     * (R-4's cut). Every other rule set and block keeps today's gate.
     * ADR-089 step 7 (plan §2.7; AM-20 `contactChoice`): on the contact choice's leaf that bar lifts,
     * wherever the rule is read (the contact site's THROWAWAY, the picks after a shed, CLOCK_EXPIRED).
     */
    const inPocketThrowaway = (): boolean =>
      outs?.throwawayRule === true
        ? throwawayLegalInPocket({ tick, floorSeconds, tracks }) && (contactRules !== undefined || !contestedThisTick)
        : throwawayAvailable;

    if (scramble !== undefined) {
      // Outside the pocket the clock is pursuit's, not the rush's. When it runs
      // out he tucks it — and a quarterback with the ball under his arm is a
      // ball carrier, so he goes through §14.4's machinery like any other one.
      // This replaced a flat five yards; it is not a tuned version of it.
      if (tick >= scramble.pursuitAtTick) {
        // ADR-089 M.41 (`pocket.chase.run`): who reaches him, and where, if he runs now. Arithmetic, no die; read
        // before the pick so the room can weigh on it. `undefined` when off, or nobody reaches him (today's run).
        const chase = chaseAt(scramble, tick);
        const roomPoints = chaseRoom === undefined || chase === undefined ? undefined : roomTerm(chaseRoom, chase.firstYard);
        // ADR-089 step 6 (plan §2.11; AM-13 `deadlinePick`; P9, P10): RUN OR THROW IT AWAY. Nobody is
        // at the normal bar and no desperation throw was taken (none after a clean break-out, D23 on
        // the run), so under the deadline pick he picks between today's run and a throwaway on one
        // d100, today's `pocket_movement` CHECK on `movement/t<tick>:deadline`, over the ranking at
        // urgency 0 (`deadlineRanking`: THROWAWAY first on a tie, and any band below SOUND takes the
        // second). THROWAWAY is an OUT_OF_POCKET throwaway (P9) naming that CHECK, outside the tackle
        // box (P10), with today's throwaway runoff; RUN is today's run.
        const deadlinePick = outs?.deadlinePick;
        if (deadlinePick !== undefined) {
          const pick = rollRankedResponse({
            tunables,
            qb,
            ranked: deadlineRanking(tunables, deadlinePick, qb, situationThrowaway("deadline"), roomPoints),
            urgency: DEADLINE_URGENCY,
            movementRng: movementRng.fork(`t${tick.toFixed(1)}:deadline`),
          });
          log.check(pick.check);
          if (pick.response === "THROWAWAY") {
            // No direction on this decision either (plan §2.6).
            log.qbDecision("THROWAWAY");
            log.throwaway("OUT_OF_POCKET", pick.roll.rngLabel, true);
            outcome = {
              yards: 0,
              turnover: false,
              clockRunoff: tick + tunables.result.clockRunoff.throwaway,
            };
            break;
          }
        }
        // ADR-089 step 6 (plan §2.6): this SCRAMBLE never carries a direction, under any part: he is
        // already running the way his escape's SCRAMBLE stated (the vocabulary test pins it).
        log.qbDecision("SCRAMBLE");
        // ADR-089 step 6 (plan §2.2; AM-13 `scrambleStart`, by the owner's answer): under the
        // scramble start every run starts where he is (`EVERY_RUN`), or a run that gains nothing
        // ends there (`ZERO_GAIN_ONLY`); without it, today's run from the line. The run's dice do
        // not change.
        const scrambleStart = outs?.scrambleStart;
        // A9: his real depth at the tick he left the pocket (`scramble.sinceTick`, the escape's tick, not the tick the run resolves on) under the places, whole yards (a run's yards are whole: the zone contests count whole yards), else the card's drop.
        const scrambleDepth = places === undefined ? calls.offense.dropDepthYards : Math.round(qbDepthAt(scramble?.sinceTick ?? tick));
        // Under the chase the run starts where the first man reaches him, never past the goal line.
        const startYards =
          chase !== undefined
            ? Math.min(chase.firstYard, 100 - state.ballOn)
            : scrambleStart === undefined
              ? undefined
              : scrambleStartYards(scrambleStart, scrambleDepth);
        const run = advanceCarrier({
          tunables,
          carrier: qb,
          mode: "RUSH",
          ...(startYards === undefined ? {} : { startYards }),
          pursuers:
            chase === undefined
              ? buildCarrierPursuers(tunables, recoverySpots, state.quarterback, 0)
              : buildChasePursuers(tunables, recoverySpots, state.quarterback, chase.men, 100 - state.ballOn),
          yardsToGoalLine: 100 - state.ballOn,
          carrierRng: carrierRng.fork("scramble"),
          emitCheck: (check) => log.check(check),
          // A scramble is a carry, so it publishes RUSH_ZONE — never YAC_ZONE,
          // which would put quarterback rushing into a receiving aggregate.
          emitZone: (zone, yardsInZone) => log.rushZone(state.quarterback, zone, yardsInZone),
        });
        // ADR-089 M.41: under the chase `yardsBeforeContact` is the yard the first man reaches him at (the run's
        // start), and under `lossSpot` MET a run met behind the line ends where it was tackled.
        //
        // `gap` is absent, because he did not run one; `yardsBeforeContact` is
        // otherwise zero, because nothing was blocked for him — §14.3's point of attack is
        // a designed-run mechanic and no part of it ran here (ADR-010 item 2).
        //
        // ADR-089 step 6 (plan §2.2): under `ZERO_GAIN_ONLY` a failed scramble's yards are the start
        // rule's, minus the card's drop, while its zone events stay the run as played (zone 1, 0
        // yards), as a designed run's tackle for loss breaks the zone sum.
        const scrambleYards =
          scrambleStart === undefined || (chase !== undefined && chaseRun?.lossSpot === "MET")
            ? run.yards
            : scrambleRunYards(scrambleStart, scrambleDepth, run.yards);
        log.runResolution(state.quarterback, "SCRAMBLE", undefined, chase === undefined ? 0 : (startYards as number), scrambleYards);
        outcome = {
          yards: scrambleYards,
          turnover: false,
          clockRunoff: tick + tunables.result.clockRunoff.scrambleRun,
        };
        break;
      }
      log.qbDecision("HOLD");
      tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
      continue;
    }

    /**
     * ADR-089 step 7 (plan §2.7; §2's tick order, step 5; AM-20 `contactChoice` and `tick`; engine
     * finding F6, D-p): THE CONTACT SITE UNDER THE CONTACT CHOICE, after the throw checks and before
     * the picks, each arrived man in the grid's order. A man with a choice (`seenAtContact`: registered,
     * not NEVER; every man where no book reads sight) gets his `:contact` pick: one d100 on
     * `movement/t<tick>/<rusherId>:contact` and its `pocket_movement` CHECK, today's ranked pick at the
     * arrival's urgency (3 at the filed clock) over FIGHT, THROWAWAY where the in-pocket rule allows it
     * with a hand on him (`contactThrowawayOpen`) and SIDESTEP where he is eligible (`sidestepOpen` at
     * contact, at `contactSidestepAppeal`; never after a contest or a dodge drawn on the tick for a man
     * before him (no SIDESTEP after a contest on its tick, so no label is drawn twice)). FIGHT:
     * `QB_DECISION` HOLD (ADR:1236; no FIGHT choice, P25 not filed), then his contest
     * (`contestArrivals`: `:contest`, or `:contest2` after the play's first shed), tilted by how he
     * came. THROWAWAY: `QB_DECISION` THROWAWAY, `QB_HIT` ARRIVAL (P7: a throwaway with a hand on him),
     * then the act, POCKET_DURESS naming the `:contact` CHECK, with today's throwaway runoff; the ball
     * is gone, so the loop ends. SIDESTEP: 2.4's dodge (`sidestepAgainst`), a loss his contest, a win
     * ending his contact (the loop goes on to the next man); the man dodged stays live, DELAYED and
     * unregistered, so the rebuild and the picks read him, and a caught escape later on the tick can
     * name him, on a contest label not yet drawn for him (readings item 42). A NEVER man gets no pick,
     * only his contest (plan §2.2). A sack ends the play; otherwise the caller rebuilds and the move
     * branch runs, as today. Under the leaf only: without it the contact site is today's one loop.
     */
    const contactSite = (arrived: readonly RushThreat[]): "SACK" | "SHED" | "ENDED" => {
      if (contactRules === undefined) throw new Error("@ff/engine: a contact choice outside the contactChoice leaf");
      let drawn = false;
      for (const t of arrived) {
        if (!seenAtContact(t.rusher)) {
          drawn = true;
          if (contestArrivals([t]) === "SACK") return "SACK";
          continue;
        }
        const id = String(t.rusher);
        const { approach, from } = contactFactsOf(t);
        const urgency = urgencySteps(tunables, timeToArrival(t, tick));
        const throwawayOffered = contactThrowawayOpen({
          legal: inPocketThrowaway(),
          onFreeRunClock: onFreeRunClockAtContact(freeRunClockMen.has(id), t.origin),
          from,
        });
        const sidestepAppeal =
          sidestepRules !== undefined &&
          sightBook !== undefined &&
          // A man the tick's own line battle reset or retired after the grid's list was built has no
          // threat now, and a dodge needs a man to dodge (as `sidestepTarget`'s pick check): no SIDESTEP row.
          matchups.find((x) => String(x.rusher.bio.id) === id)?.threat !== undefined &&
          sidestepOpen({ sidestep: sidestepRules, sight: sightBook, threat: t, tick, used: sidestepUsed, contested: drawn, atContact: true })
            ? contactSidestepAppeal({ tunables, qb, sidestep: sidestepRules, ...(alarmRules === undefined ? {} : { tables: alarmRules.tables }), approach, urgency })
            : undefined;
        const pick = rollRankedResponse<ContactResponse>({
          tunables,
          qb,
          ranked: rankContactChoice({ tunables, qb, choice: contactRules, approach, urgency, throwawayOffered, ...throwawayAt("contact"), ...(sidestepAppeal === undefined ? {} : { sidestepAppeal }) }),
          urgency,
          movementRng: movementRng.fork(`t${tick.toFixed(1)}`).fork(`${id}:contact`),
        });
        log.check(pick.check);
        if (pick.response === "THROWAWAY") {
          log.qbDecision("THROWAWAY");
          log.qbHit(qbHitOf(t, "ARRIVAL"));
          log.throwaway("POCKET_DURESS", pick.check.roll.rngLabel, inPocketTackleBox);
          outcome = { yards: 0, turnover: false, clockRunoff: tick + tunables.result.clockRunoff.throwaway };
          return "ENDED";
        }
        drawn = true;
        if (pick.response === "SIDESTEP") {
          if (sidestepAgainst(t) === "SACK") return "SACK";
          continue;
        }
        log.qbDecision("HOLD");
        if (contestArrivals([t]) === "SACK") return "SACK";
      }
      return "SHED";
    };

    /**
     * ADR-089 M.34, THE HURRIED THROW (`pocket.timing`'s `hurry`): in the pocket, at or past the drop floor and with
     * nobody arrived, he feels a closing rusher when an alarm is due this tick or a man he has registered or felt,
     * free or in his block, is within `arrival.pressureWithinSeconds`; under `closing: "FREE"` (M.37) only a
     * registered threat, never a felt man in his block. Then, after today's throw checks: a look at
     * his outlet (unless the expiry's was taken), and anyone at the clean expiry's bar gets the ball now. With
     * nobody there, today's alarm or must-act pick runs, on a tick neither would have come as well (`hurryPick`).
     */
    let hurryPick = false;
    if (
      hurry &&
      pocket !== undefined &&
      cleanPocket !== undefined &&
      !beforeFloor &&
      (minTta === undefined || minTta > 0)
    ) {
      const registered = markBehind(readBook === undefined ? threats : readBook.registeredOf(threats));
      const due = alarmRules !== undefined && sightBook !== undefined ? sightBook.alarmsDue(tick, threats) : [];
      const felt =
        due.length > 0 ||
        feltClosing<RushThreat | FeltClock>(tunables, hurryClosing === "FREE" ? registered : [...registered, ...feltNow], tick, guessRule) !==
          undefined;
      if (felt) {
        if (!mustDecide) {
          const outlet = checkdownTrack(tracks, readOrder);
          if (outlet !== undefined && !outlet.reachedInProgression) {
            takeRead(outlet, "hurry:checkdown");
            if ((outlet.lastRead?.openBeforeSticks ?? 0) >= tunables.qb.checkdown.threshold) {
              outletId = outlet.receiver.bio.id;
              candidates = readCandidates();
            } else {
              candidates = readCandidates().filter((c) => c.receiver !== outlet.receiver.bio.id);
            }
          }
        }
        const pool = d23Pool(candidates, cleanPocket.expiryBar);
        if (pool.length > 0) {
          // The alarms due fold into the throw.
          for (const a of due) sightBook?.fold(a.rusher);
          // He is hurrying: a throw on a CLEAN tick is charged the PRESSURE row.
          if (pocket === "CLEAN") accuracyPenalty = accuracyPenaltyForPocket(tunables, "PRESSURE");
          outcome = throwTo(selectTarget(tunables, qb, pool, qbReadRng.fork(`t${tick.toFixed(1)}:hurry:decision`)), outletId);
          break;
        }
        // An alarm due is picked by the alarms below; a forced tick by must act. Otherwise he picks here.
        hurryPick = !forced && due.length === 0;
      }
    }

    // §7.2 SACK — "rusher reaches QB before ball released". That is a PHYSICAL
    // EVENT (a rusher's distance has closed to zero), not the `IMMEDIATE`
    // label — `hasArrived` tests `minTta <= tunables.arrival.immediateWithinSeconds`,
    // a tunable horizon that only coincides with arrival at its committed value
    // (0.0, `tunables.ts`'s `immediateWithinSeconds`). Re-anchored directly to
    // `minTta <= 0`, the same fact the `ARRIVED` publication above (`etaTick >
    // tick`) is already hard-coded to, so a future move of that tunable cannot
    // silently change when a quarterback with a live rusher and no target goes
    // down. At the committed default this is the identical comparison — this is
    // the code coming into line with §7.2's doc text, not a rule change.
    //
    // `pocket !== undefined` is never false here in practice — every branch of
    // the `scramble !== undefined` block above (§8.8's tuck-or-hold) either
    // `break`s or `continue`s, so this line is reached only on a tick where
    // `scramble` (and therefore `pocket`) is still undefined-of-pursuit, i.e.
    // pocket-defined. The guard states that invariant in a form the type
    // checker can see rather than asking a reader to re-derive it, and it is
    // also the answer to backlog entry 84's traced finding: `sackWhenNoTarget`
    // was ALREADY structurally unreachable during pursuit before this change
    // (the scramble branch's own control flow never falls through to here). Its
    // absence here asserts nothing new — a pursuing quarterback who gets run
    // down still goes down, via §8.8's own `CAUGHT_FROM_BEHIND` sack path a few
    // dozen lines below, which has always been the only route to that outcome
    // once he has left the pocket.
    //
    // `minTta` is the tick's, computed above beside `mustDecide` (ADR-089 step 2).
    if (pocket !== undefined && minTta !== undefined && minTta <= 0 && sacksWithoutTarget(tunables, pocket)) {
      if (contact === undefined) {
        outcome = sack(tick);
        break;
      }
      // ADR-089 step 4 (§4.5 item 2; plan §2.2 items 2 to 6) — the contest replaces the automatic
      // sack: the arrived threats in the grid's order, FIGHT only. RUSHER_SACKS is the sack; every
      // shed is followed by the rebuild before the move branch. ADR-089 step 7 (plan §2.7): under the
      // contact choice each man's `:contact` pick comes first (`contactSite`), and a throwaway with a
      // hand on him ends the play; without it, today's one loop.
      if (!contestedThisTick) {
        contestedThisTick = true;
        const arrived = arrivedInGridOrder(threats, tick, tunables);
        const end = contactRules === undefined ? contestArrivals(arrived) : contactSite(arrived);
        if (end === "SACK") {
          outcome = sack(tick);
          break;
        }
        if (end === "ENDED") break;
        rebuildAfterShed();
      }
    }

    // §7.2's "move" branch. Reached only when he is not throwing and nobody has
    // arrived: stand in, climb, leave, or eat it — chosen on his own attributes.
    // Same reachability invariant as the guard above: `pocket` is defined on
    // every tick this line is reached.
    //
    // ADR-089 step 2: gated by `forced`, which is `forcesDecision(pocket)` under `STEP_1` and
    // `COUNTER_LESS_SEEN` (today's gate) and must act's THREAT part under `PER_RUSHER` (§4.3:
    // "the movement branch is gated by its threat part"), never its count part: without the
    // clean-pocket block a clean expiry still goes to CLOCK_EXPIRED below, with no movement check.
    //
    // ADR-089 step 5a (item c, D27): under `pocket.cleanPocket` with `move` or `breakOut`, a clean
    // expiry that has not thrown reaches the one ranked pick between MOVE and ESCAPE, on
    // `movement/t<tick>:clean` (`resolveCleanPick`), and its response runs the branch below that
    // today's pick's would. With no option offered there is no die and today's path runs. Never on
    // a forced tick, so a `:clean` and a `:movement` CHECK never share one.
    const climbLane = rules.kind === "LEGACY" ? "INTERIOR" : rules.climbLane;
    // ADR-089 step 7 (plan §2.2; critique 2 item 10): under the book the picks read the threats he has
    // registered, by the truth of their times: the urgency, the climb lane (shut by a registered FRONT
    // threat only) and `noClimbLaneBonus` (`rankResponses`). Without it, the tick's list, as today.
    // ADR-089 step 7 (plan §2.6): a man he dodged is marked BEHIND on it (`markBehind`).
    const pickThreats = markBehind(readBook === undefined ? threats : readBook.registeredOf(threats));
    /**
     * D3b (design 3.5): a felt man in his block in front of him shuts the climb lane: within `pressure.inFrontYards`
     * sideways and no deeper than a step up and the arrival distance from the quarterback's depth (a step up would put him within
     * `push.arriveYards` of that man's place, about a yard from his blocker's pile: exact, since `place` is his own place beyond his blocker's pile, `rusherPlace`). Derived, no new dial. False without pressure by distance, so every other rule set reads the lane as before.
     */
    const feltReach = placesRules === undefined ? 0 : placesRules.qb.stepUpYards + (placesRules.push?.arriveYards ?? PLACES_PUSH_START.arriveYards);
    const feltLaneShut = ((): boolean => {
      if (places === undefined || pressureRules === undefined || placesRules === undefined) return false;
      const q = places.qbAt(tick);
      return places.engaged.some((e) => e.felt && Math.abs(e.place.x - q.x) <= inFrontYards && e.place.y - q.y <= feltReach);
    })();
    /**
     * D5 (design 6.1): giving ground is open when the leaf is on, it is unused, and the man who sets must act (the nearest
     * within the half second among the threats and the felt men) is in front of him (`inFrontYards` sideways) and shuts
     * the climb lane: a felt man in his block by the lane test above, or a bull rusher (approach PUSH, a PUSH arrival among
     * them) whose own front shuts it. A man free of his block, or out of that radius, opens no row. No die.
     */
    const giveGroundOpenFor = (nearest: RushThreat | FeltClock | undefined): boolean => {
      if (giveGroundRules === undefined || giveGroundUsed || nearest === undefined || places === undefined) return false;
      const q = places.qbAt(tick);
      if ("engaged" in nearest) {
        const e = places.engaged.find((x) => String(x.rusher) === String(nearest.rusher));
        return e !== undefined && e.felt && Math.abs(e.place.x - q.x) <= inFrontYards && e.place.y - q.y <= feltReach;
      }
      if (nearest.approach !== "PUSH") return false;
      const m = matchups.find((x) => String(x.rusher.bio.id) === String(nearest.rusher));
      if (m === undefined) return false;
      const place = places.rusherPlace(pileXOf(m), tick, m.rusher.bio.id);
      return Math.abs(place.x - q.x) <= inFrontYards && !climbLaneOpen(tunables, [nearest], 0, climbLane);
    };
    /** D3b: the nearest within the half second among the threats and the felt men sets must act; a felt man sets it with no threat to read (no table, no sidestep, no slide off him). */
    const threatSetterOf = (nearest: RushThreat | FeltClock | undefined): RushThreat | undefined =>
      nearest === undefined || "engaged" in nearest ? undefined : nearest;
    const feltPick = pressureRules === undefined ? {} : { felt: feltNow, laneShut: feltLaneShut };
    /**
     * A pick's response, played: today's lines for STEP_UP, ESCAPE, THROWAWAY and STAND_IN, factored
     * (ADR-089 step 7, plan §2.3) so that must act's pick, the clean pick and an alarm's run the same
     * lines, each in the order it always had. It never advances the tick: it says where the response
     * left him, in the pocket, out of it (an escape), or with the play over (a sack or a throwaway),
     * and the caller ends the tick. `at.clean` is a clean pick (5a's `:clean`): its STEP_UP restarts his
     * reads, its escape is at urgency 0 and starts at D15's second rule.
     */
    /**
     * ADR-089 step 5a (item d): after a clean move, his reads restart at the first read, his count is
     * restated as the move tick plus a tick step plus the reset (D33), and each read-order receiver past
     * his break gets his window bump (D25), openness only. None of it draws a die. A forced move does
     * none of it. Step 7 (plan §2.5): a clean slide runs it as a clean climb does.
     */
    const cleanMoveRestart = (at: PickAt): void => {
      if (!at.clean || cleanPocket === undefined) return;
      cleanMoveUsed = true;
      const after = resetAfterMove(tunables, tick, cleanPocket.resetSeconds);
      readPointer = after.readPointer;
      readsUsed = after.readsUsed;
      budgetSeconds = after.budgetSeconds;
      // ADR-089 M.34: the restarted first read is a new look, so it takes a look's time.
      if (pace !== undefined) look = freshLook(tick);
      if (cleanPocket.bump) {
        for (const id of readOrder) {
          const track = tracks.find((t) => t.assignment.receiver === id);
          if (track === undefined || track.bump !== undefined) continue;
          const bump = bumpFor(tunables, track, tick);
          if (bump !== undefined) track.bump = bump;
        }
      }
    };
    const respond = (movement: Pick<PocketMovementOutcome<SightResponse>, "response" | "roll" | "band" | "check">, at: PickAt): PickEnd => {
      if (movement.response === "STEP_UP") {
        climb();
        cleanMoveRestart(at);
        return "IN_POCKET";
      }

      if (movement.response === "SLIDE_POCKET") {
        // ADR-089 step 7 (plan §2.5; AM-20 `slide`; P14, P11): THE SLIDE, once a play in all, after the
        // pick that chose it. Its side is D15's, read as at an alarm (`slideFacts`, the pick's face at
        // PARITY), never toward a registered live threat (the pick offered it only so, `slideOpen`). The
        // decision first, with its side (`QB_DECISION` SLIDE_POCKET, P14's choice), then the man it is
        // off DELAYED, keeping the threat's own `rollRef` (off a bull rush 1.0 s; off a man straight
        // through 0.5 s), then slide-sooner, then a
        // clean slide's restart and bump. A slide reaches no blocked man. No die.
        if (slideRules === undefined) throw new Error("@ff/engine: a SLIDE_POCKET picked outside the slide leaf");
        slideUsed = true;
        const side = breakSide(tunables, { ...slideFacts(at.clean, at.registered, at.slideOff?.rusher), pickFace: movement.roll.raw }).side;
        log.qbDecision("SLIDE_POCKET", { direction: side });
        const off = at.slideOff;
        // ADR-089 distance build (D1; section 5): under the places the slide moves HIS PLACE across, toward the
        // side he slides to (`slideYards`), and every runner of the places is solved again; the slide's delays
        // and its slide-sooner are for the men the places do not hold.
        const offHeld = places !== undefined && off !== undefined && places.hasRunner(off.rusher);
        if (off !== undefined && !offHeld) {
          const seconds = slideDelaySeconds(slideRules, off.approach);
          if (seconds === undefined) throw new Error(`@ff/engine: a slide off ${String(off.rusher)}, whose approach ${off.approach} no slide is off`);
          const m = matchups.find((x) => String(x.rusher.bio.id) === String(off.rusher));
          if (m === undefined) throw new Error(`@ff/engine: a slide off ${String(off.rusher)}, who is no card rusher`);
          if (m.threat !== undefined) {
            const before = m.threat;
            m.threat = delayThreat(before, seconds);
            m.announcedArrival = false;
            if (book !== undefined) book.delayed(before, m.threat);
            publishThreat(m.threat, "DELAYED");
            retireIfBeyondClock(m);
          }
        }
        // Slide-sooner: each live man on that side he has not registered (under a registration that rolls
        // only, LOOKS or ONE_ROLL; without one every threat counts as registered), one tick sooner,
        // re-published TRAVELLING.
        if (readBook !== undefined && sidesAtSnap !== undefined) {
          for (const m of matchups) {
            if (m.threat === undefined || m.threat.etaTick <= tick || readBook.sees(m.rusher.bio.id)) continue;
            if (places?.hasRunner(m.rusher.bio.id) === true) continue;
            if (sidesAtSnap.get(String(m.rusher.bio.id)) !== side) continue;
            const before = m.threat;
            const sooner = slideSooner(before, tick, slideRules, tunables.clock.tickStepSeconds);
            if (sooner === before) continue;
            m.threat = sooner;
            if (book !== undefined) book.sooner(before, sooner);
            publishThreat(sooner, "TRAVELLING");
          }
        }
        if (places !== undefined && placesRules !== undefined) {
          places.move({ at: tick, dy: 0, dx: side === "LEFT" ? -placesRules.qb.slideYards : placesRules.qb.slideYards, arcYards: 0 });
          republishPlaces();
        }
        cleanMoveRestart(at);
        return "IN_POCKET";
      }

      if (movement.response === "GIVE_GROUND") {
        // ADR-089 distance build (D5; design 6.1): giving ground, a move straight back `giveGroundYards` (his place's depth,
        // clamped at `maxDepthYards`), once a play; the decision with no payload, then every runner of the places solved again
        // (they are all later) and the piles as they were. The pick's one die already ranked it; none drawn here.
        if (giveGroundRules === undefined || places === undefined) throw new Error("@ff/engine: a GIVE_GROUND picked outside the giving-ground leaf");
        giveGroundUsed = true;
        log.qbDecision("GIVE_GROUND");
        places.move({ at: tick, dy: giveGroundRules.giveGroundYards, dx: 0, arcYards: 0 });
        republishPlaces();
        cleanMoveRestart(at);
        return "IN_POCKET";
      }

      if (movement.response === "ESCAPE") {
        // ADR-089 step 6 (plan §2.4, §2.6; D15): the side he breaks to, before the roll, only under a
        // part that reads it, from the tick's threats, the card's sides and the pick that offered
        // ESCAPE (a clean break-out starts at D15's second rule). No die. Pursuit's terms read it.
        // ADR-089 step 7 (plan §2.3; critique 2 item 11): under the book from the threats he has
        // registered, and at an alarm away from the alarm's own man first. 2.14: an escape the hemmed-in
        // pick chose was set off by no man, so it starts at the second rule, as a clean break-out does.
        const broke =
          outs === undefined || sidesAtSnap === undefined
            ? undefined
            : breakSide(tunables, {
                tick,
                forced: !at.clean && at.hemmed === undefined,
                threats: pressureRules === undefined ? at.registered : [...at.registered, ...feltNow],
                sides: sidesAtSnap,
                pickFace: movement.roll.raw,
                ...(at.setOffBy === undefined ? {} : { setOffBy: at.setOffBy }),
                // ADR-089 step 7 (plan §2.5): D15's tie, under the `tieBreak` leaf only.
                ...(breakTie === undefined ? {} : { tie: breakTie }),
                // ADR-089 step 7 (plan §2.12): SET_OFF's men inside the half second and NEAREST by his guess, under it only.
                ...(guessRule === undefined ? {} : { guess: guessRule }),
              });
        /** The men the roll names (`at.list` is what it is handed: last tick's, as §7.2's inputs are). */
        const named = new Set(at.list.map((t) => String(t.rusher)));
        const pursuitTerms =
          outs === undefined || sidesAtSnap === undefined || broke === undefined
            ? undefined
            : escapeTermsOf(
                outs,
                broke.side,
                matchups.map((m) => ({ rusher: m.rusher, side: sidesAtSnap.get(String(m.rusher.bio.id)) })),
              );
        // ADR-089 step 6 (plan §2.7): under the side-aware catch (which needs direction), the side
        // term, the blocked men on his side and the unregistered among them, by the band of the pick
        // that offered ESCAPE. A man is still in his block when the roll does not name him, he has no
        // threat, and a blocker or a late block is on him. No die.
        const sideCatch =
          outs?.sideCatch === undefined || sidesAtSnap === undefined || broke === undefined
            ? undefined
            : sideCatchOf(outs.sideCatch, broke.side, {
                card: matchups.map((m) => ({
                  rusher: m.rusher.bio.id,
                  side: sidesAtSnap.get(String(m.rusher.bio.id)),
                  alignment: m.alignment,
                  blocked: !named.has(String(m.rusher.bio.id)) && m.threat === undefined && (m.blocker !== undefined || m.late !== undefined),
                })),
                threats: at.list,
                sides: sidesAtSnap,
                band: movement.band,
                // ADR-089 step 7 (plan §2.2): under the book a live threat he has not registered is
                // an unregistered man (15), not a live one (10), so no man is in both terms.
                ...(readBook === undefined ? {} : { sees: (rusher: PlayerId) => readBook.sees(rusher) }),
              });
        const outsTerms = sideCatch === undefined ? pursuitTerms : { ...pursuitTerms, sideCatch };
        // ADR-089 step 7, 2.14 (AM-21 `hemmed`): a FORCE's raised target, on the hemmed-in pick's FORCE only.
        const terms = at.hemmed?.option === "FORCE" && hemmedRules !== undefined ? { ...outsTerms, forceRaise: hemmedRules.forceTargetRaise } : outsTerms;
        const escape = resolveScramble({
          tunables,
          qb,
          tick,
          threats: at.list,
          scrambleRng: movementRng.fork(`t${tick.toFixed(1)}:scramble`),
          // ADR-089 step 5a (§4.6 "the break-out at urgency 0"; AM-9 `breakOut`): a break-out at a
          // clean pick is on a tick that published CLEAN, an unhurried tick, so its target carries
          // no urgency term (the clean pick's own rule, `resolveCleanPick`). A forced escape states
          // none and computes its own, as today, and so does an escape at an alarm (ADR-089 step 7,
          // CHOSEN: the alarm's urgency 0 is its appeals', ADR:820, not the roll's). 2.14: an escape the
          // hemmed-in pick chose is at urgency 0 on a tick that published CLEAN, by the same rule (CHOSEN).
          ...(at.clean || at.hemmed?.calm === true ? { urgency: 0 } : {}),
          // ADR-089 step 6 (plan §2.4, §2.7): Mobility's lighter weight and the pursuer, only under
          // pursuit; the side term and the blocked men as actors, only under the side-aware catch.
          ...(terms === undefined ? {} : { terms }),
        });
        log.check(escape.check);
        // ADR-089 step 6 (plan §2.3): under the cap the roll is counted, and spends the escape by its band.
        // ADR-089 step 7, 2.14 (plan §2.14): an escape the hemmed-in pick chose is his second of the play, a named
        // departure from one escape a play: it bypasses the cap and is counted apart (AM-21 `untouched`).
        if (at.hemmed !== undefined) {
          hemmedEscapes += 1;
        } else if (escapeCap !== undefined) {
          escapeRolls += 1;
          if (escapeRollSpends(escapeCap, escape.band)) escapesSpent += 1;
        }
        if (escape.sacked) {
          // ADR-007 — the man who got him is PUBLISHED, not left to be inferred.
          //
          // This site used to end a play in a sack having stated no threat
          // transition at all: the stream said a quarterback went down and never
          // said anybody reached him, so `reduceStatlines` had no
          // `lastArrivedRusher` and 89.7% of every uncredited sack in the
          // 496-game baseline came from these eight lines. The roll decided THAT
          // he was caught; the arrival clock decides BY WHOM, deterministically
          // and with no second die, and `arrivedAt` dates the meeting at this
          // tick because the quarterback closed the last of the distance himself.
          //
          // The pool is an intersection and both halves are load-bearing.
          // `at.list` is what `resolveScramble` was handed, so every man in it is
          // an ACTOR of the check that just caught the quarterback — the
          // attribution is justified by a roll the stream already carries, never
          // by a name the roll did not mention, which is also why a rusher who
          // won his rep in THIS tick's line battle is not eligible (§7.2's inputs
          // are last tick's throughout; he starts travelling for the next one).
          // And a man that battle RESET is dropped, because the stream has
          // already said his threat is over and a RESET followed by an ARRIVED is
          // not a thing that happened.
          //
          // Nobody eligible means nobody named. An escape that fails with every
          // man it named already blocked out of the play is a coverage sack, and
          // a coverage sack has no sacker here for the same reason it has none in
          // the NFL.
          //
          // ADR-089 step 6 (plan §2.7): under the side-aware catch the catcher is, in order, the first
          // unregistered man on his side, the nearest live threat on his side, or the man above
          // (`sideCatcherOf`). A blocked man has no threat to publish ARRIVED for, so without the
          // caught escape as contact (2.8) his catch is a sack that names nobody, as above. Under
          // step 7's sight (plan §2.2) an unregistered live man on his side comes first, by nearest
          // arrival, then an unregistered blocked man there, then the nearest registered threat there.
          const live = liveThreats(matchups).filter((t) => named.has(String(t.rusher)));
          const catcher =
            sideCatch === undefined || broke === undefined || sidesAtSnap === undefined
              ? undefined
              : sideCatcherOf(tunables, broke.side, sideCatch, live, sidesAtSnap);
          const caught =
            catcher === undefined
              ? nearestThreat(live, tunables.arrival.simultaneousArrivalPriority)
              : catcher.kind === "LIVE"
                ? catcher.threat
                : undefined;
          if (caught !== undefined) {
            const arrival = arrivedAt(caught, tick);
            publishThreat(arrival, "ARRIVED");
            for (const m of matchups) {
              if (m.threat !== caught) continue;
              m.threat = arrival;
              m.announcedArrival = true;
              pinPlaces(m);
            }
          }
          // ADR-089 step 6 (plan §2.8; AM-13 `caughtAsContact`): under the caught escape as contact a
          // catch that named a man is a contact with him (`caughtContact`): the unregistered blocked
          // man 2.7 names, or the live man just published ARRIVED. A catch that named nobody stays the
          // sack above, with no sacker. On a shed the ball is still in his hand in the pocket and he
          // holds the tick (no direction: a caught escape publishes no decision of its own, 2.6), and
          // later contacts follow step 4's rules. Under step 7's contact choice (plan §2.7) this contact
          // takes no contact choice: no `:contact` pick, no SIDESTEP and no decision before its contest
          // (CHOSEN, the Orchestrator's ruling A; the build's FL3 readings, item 41).
          if (outs?.caughtAsContact === true) {
            const blockedMan = catcher?.kind === "UNREGISTERED" ? matchups.find((m) => String(m.rusher.bio.id) === String(catcher.rusher)) : undefined;
            const liveMan = caught === undefined ? undefined : matchups.find((m) => String(m.rusher.bio.id) === String(caught.rusher));
            const with_: CaughtCatcher | undefined =
              catcher?.kind === "UNREGISTERED" && blockedMan !== undefined
                ? { kind: "BLOCKED", rusher: catcher.rusher, alignment: blockedMan.alignment, unregistered: true }
                : liveMan?.threat !== undefined
                  ? {
                      kind: "LIVE",
                      threat: liveMan.threat,
                      liveAtStepUp: liveAtStepUp.has(String(liveMan.rusher.bio.id)),
                      onFreeRunClockAtSnap: freeRunClockMen.has(String(liveMan.rusher.bio.id)),
                      // ADR-089 step 7 (plan §2.2; AM-20 `seen`): a live catcher is seen when he had
                      // registered him; a blocked one keeps step 6's leaf (`caughtSeen`).
                      ...(readBook === undefined ? {} : { seen: seenAtContact(liveMan.rusher.bio.id) }),
                      // ADR-089 step 7 (plan §2.4): a man he won a SIDESTEP against comes from BEHIND.
                      ...(dodgedMen.has(String(liveMan.rusher.bio.id)) ? { dodged: true } : {}),
                    }
                  : undefined;
            if (with_ !== undefined && caughtContact(with_) === "SHED") {
              log.qbDecision("HOLD");
              return "IN_POCKET";
            }
          }
          outcome = sack(tick);
          return "ENDED";
        }
        if (escape.escaped) {
          // ADR-089 step 5a (D23 on the run): a break-out at a clean pick.
          if (at.clean) cleanBreakOut = true;
          // ADR-089 M.41: read before the threats are reset and the places let them go.
          const chaseStart =
            chaseRun === undefined || places === undefined || broke === undefined
              ? undefined
              : ((q: Place) => ({ side: broke.side, rushers: matchups.map((m) => ({ player: m.rusher, place: rusherSpotAt(m, tick, q).place })) }))(
                  places.qbAt(tick),
                );
          scramble = {
            sinceTick: tick,
            // ADR-089 step 6 (plan §2.5; AM-13 `horizon`): under the rule the filed deadline, at most a
            // tick past the last, so no escape runs off the clock into the horizon sack below.
            pursuitAtTick: outs?.noLateHorizonSack === true ? horizonDeadline(tunables, tick) : pursuitDeadline(tunables, tick),
            escapeRollRef: escape.check.roll.rngLabel,
            ...(chaseStart === undefined ? {} : { chase: chaseStart }),
          };
          // ADR-054 — publish the pursuit clock itself. One publication per
          // escape: nothing runs step-up logic while `scramble !== undefined`,
          // so the deadline set here never moves and there is no lifecycle to
          // mirror.
          log.qbPursuit(scramble.sinceTick, scramble.pursuitAtTick, scramble.escapeRollRef);
          // The protection is broken and the rush becomes pursuit: every rep
          // and every threat in the pocket stops meaning anything.
          for (const m of matchups) {
            // RESET is the stream's word for "this threat is over" — published
            // whether it was the blocker or the quarterback that ended it, so a
            // threat never simply stops being mentioned (ADR-007).
            if (m.threat !== undefined) publishThreat(m.threat, "RESET");
            m.threat = undefined;
            m.announcedArrival = false;
            places?.release(m.rusher.bio.id);
            m.pressure = 0;
            m.previousBand = undefined;
            m.consecutiveContains = 0;
          }
          // §8.8 — receivers stop running routes and find open grass from here.
          for (const track of tracks) {
            track.scrambleBaseOpenness = currentOpenness(tunables, track, tick, undefined);
          }
          // ADR-089 step 6 (plan §2.9; AM-13 `drill`; P12): THE DRILL'S FRESH REP, after the pursuit
          // clock and the resets and before the SCRAMBLE decision. Each eligible receiver (on a route,
          // his rep resolved), in his read order and then card order, gets one rep against the
          // defender already on him: a covered man one d100 on `movement/t<tick>:drill:<receiverId>`,
          // recorded on a `scramble_drill` CHECK (P12) that names this escape's `scramble` CHECK; a man
          // in a hole is TRAILING with no die. His scramble base gains burst steps for where the rep
          // leaves his defender, before the clamp. Openness only: the track's `contestPosition`, which
          // the passing-lane and catch rules read, is never written (D25).
          if (outs?.drill === true) {
            for (const track of drillOrder(tracks, readOrder)) {
              const dice =
                drillDefenderOf(track) === undefined ? undefined : movementRng.fork(`t${tick.toFixed(1)}:drill:${String(track.receiver.bio.id)}`);
              const rep = drillRepOf({
                tunables,
                track,
                face: dice === undefined ? undefined : { face: dice.d100(), rngLabel: dice.label },
                rollRef: escape.check.roll.rngLabel,
              });
              if (rep.check !== undefined) log.scrambleDrill(rep.check);
              // 2.10 (AM-13 `drillBySide`; D24): under the side-aware drill the burst steps go by where
              // his route breaks against the side he broke to (one to the far side); 2.9's two otherwise.
              const steps = drillStepsOf(outs.drillBySide && broke !== undefined ? broke.side : undefined, track.zone.horizontal);
              const base = track.scrambleBaseOpenness;
              if (base !== undefined) track.scrambleBaseOpenness = base + drillGainOf(tunables, rep.position, steps);
            }
          }
          // ADR-089 step 6 (plan §2.6; P11): under direction, the side he broke to, on this
          // SCRAMBLE and the contained HOLD below only (never the deadline's SCRAMBLE).
          log.qbDecision("SCRAMBLE", outs?.direction === true && broke !== undefined ? { direction: broke.side } : {});
          return "LEFT";
        }
        // CONTAINED: he tried to get out, got walled in, and lost the tick.
        log.qbDecision("HOLD", outs?.direction === true && broke !== undefined ? { direction: broke.side } : {});
        return "IN_POCKET";
      }

      if (movement.response === "THROWAWAY") {
        // No §8.5 roll ran — there was nobody to pick between — so no tier
        // (ADR-005). The pocket_movement CHECK above carries the roll that
        // produced this choice.
        log.qbDecision("THROWAWAY");
        // ADR-056 Option C — the ACT, distinct from the decision above. This is
        // the POCKET_DURESS path: the pocket_movement CHECK just logged is the
        // roll that produced it, so its rngLabel travels as `rollRef`.
        // ADR-089 step 6 (P10): with `outsideTackleBox` false under the parts that write it.
        log.throwaway("POCKET_DURESS", movement.check.roll.rngLabel, inPocketTackleBox);
        outcome = {
          yards: 0,
          turnover: false,
          clockRunoff: tick + tunables.result.clockRunoff.throwaway,
        };
        return "ENDED";
      }

      if (movement.response === "SIDESTEP") {
        // ADR-089 step 7 (plan §2.4): the dodge, against the man the pick's list offered it against;
        // its contest is this tick's (`contestedThisTick`). A lost dodge's sack ends the play; a won
        // dodge, or a lost one he shed, leaves him in the pocket, and the caller ends the tick.
        if (at.against === undefined) throw new Error("@ff/engine: a SIDESTEP picked with no man to sidestep");
        contestedThisTick = true;
        if (sidestepAgainst(at.against) === "SACK") {
          outcome = sack(tick);
          return "ENDED";
        }
        return "IN_POCKET";
      }

      // STAND_IN: he feels it, resets his feet, and keeps reading.
      log.qbDecision("HOLD");
      return "IN_POCKET";
    };
    /**
     * ADR-089 step 7, 2.14 (plan §2.14; AM-21 `hemmed`; P24): what the hemmed-in pick's option does on its
     * tick, after its CHECK. No die but the drill's and the escape roll's.
     *  - THROWAWAY ends the play: `QB_DECISION` THROWAWAY, then the throwaway with cause POCKET_DURESS naming
     *    the `:hemmed` CHECK and `outsideTackleBox` false (his true spot is inside the box, plan §2.13), with
     *    today's throwaway runoff.
     *  - DRILL: each eligible receiver with a defender on him (`drillOrder`, `drillDefenderOf`: on a route,
     *    his rep resolved, in his read order and then card order) gets one rep against that defender, one
     *    d100 on `movement/t<tick>:drill:<receiverId>` recorded on a `scramble_drill` CHECK naming the
     *    `:hemmed` CHECK (step 6's helpers), and the burst steps for where it leaves his defender (2.9's two,
     *    no side: +20 TRAILING, +10 EVEN, none IN_FRONT) go to his `drillBump`, read in the pocket. A man with
     *    nobody on him gets no rep and no steps (CHOSEN: the plan gives the rep to the covered men only, and
     *    the escape drill's man in a hole is TRAILING because he is on the run). Then `QB_DECISION` HOLD.
     *  - LANE: `QB_DECISION` HOLD, and his run waits for his lane (`laneWaiting`, run below the alarms).
     *  - FORCE: the escape roll now (`respond`'s ESCAPE), its target raised by `forceTargetRaise`.
     */
    const hemmedRespond = (pick: PocketMovementOutcome<HemmedOption>): PickEnd => {
      switch (pick.response) {
        case "THROWAWAY": {
          log.qbDecision("THROWAWAY");
          log.throwaway("POCKET_DURESS", pick.check.roll.rngLabel, false);
          const clockRunoff = tick + tunables.result.clockRunoff.throwaway;
          outcome = { yards: 0, turnover: false, clockRunoff };
          // 2.15 (plan §2.15; P23): under CALL a wrong throwaway, on a tick on which no eligible receiver's route has
          // reached its break (the in-pocket rule, `throwawayLegalInPocket`), is intentional grounding: the call's
          // FOUL, the officials' CHECK and, on a flag, the PENALTY_OPTION and the PENALTY, after the THROWAWAY.
          if (groundingCall && !throwawayLegalInPocket({ tick, floorSeconds, tracks })) {
            groundingEnforcement = callGrounding({
              tunables,
              log,
              state,
              rollRef: pick.check.roll.rngLabel,
              decisionRng: hemmedRng(movementRng, tick),
              dropDepthYards: qbDepthAt(tick),
              clockRunoff,
            }).enforcement;
          }
          return "ENDED";
        }
        case "DRILL":
          for (const track of drillOrder(tracks, readOrder)) {
            if (drillDefenderOf(track) === undefined) continue;
            const dice = movementRng.fork(`t${tick.toFixed(1)}:drill:${String(track.receiver.bio.id)}`);
            const rep = drillRepOf({ tunables, track, face: { face: dice.d100(), rngLabel: dice.label }, rollRef: pick.check.roll.rngLabel });
            if (rep.check !== undefined) log.scrambleDrill(rep.check);
            const gain = drillGainOf(tunables, rep.position, DRILL_BURST_STEPS);
            if (gain !== 0) track.drillBump = gain;
          }
          log.qbDecision("HOLD");
          return "IN_POCKET";
        case "LANE":
          laneWaiting = pick;
          log.qbDecision("HOLD");
          return "IN_POCKET";
        case "FORCE":
          return respond(
            { response: "ESCAPE", roll: pick.roll, band: pick.band, check: pick.check },
            { clean: false, list: threats, registered: pickThreats, hemmed: { option: "FORCE", calm: publishedStatus === "CLEAN" } },
          );
      }
    };
    /**
     * 2.4 (plan §2.4; AM-20 `sidestep`): the man a SIDESTEP in a pick's list is against: `t` (the
     * alarm's own man, or the man who set must act) when a SIDESTEP is open against him (`sidestepOpen`,
     * on the pick's list, by the truth of his time; 2.12: its 1.0 s window by his guess) and his threat
     * is still live now (a man this tick's line battle reset is not dodged, as the escape's catch drops
     * him); `undefined` otherwise, and always without the sidestep leaf. No die.
     */
    const sidestepTarget = (t: RushThreat | undefined): RushThreat | undefined => {
      if (sidestepRules === undefined || sightBook === undefined || t === undefined) return undefined;
      if (
        !sidestepOpen({
          sidestep: sidestepRules,
          sight: sightBook,
          threat: t,
          tick,
          used: sidestepUsed,
          contested: contestedThisTick,
          ...(guessRule === undefined ? {} : { guess: guessRule }),
        })
      ) {
        return undefined;
      }
      const m = matchups.find((x) => String(x.rusher.bio.id) === String(t.rusher));
      return m?.threat === undefined ? undefined : t;
    };
    /**
     * 2.5 (plan §2.5): D15's facts for a slide, every one but the pick's face, read as at an alarm: the
     * registered threats of the pick's list, the card's sides, the man the slide is off as its SET_OFF
     * (none at a clean pick, whose slide starts at D15's second rule), and the tie under its leaf. 2.12:
     * and his guess, by which SET_OFF's men inside the half second and NEAREST are read.
     */
    const slideFacts = (clean: boolean, registered: readonly RushThreat[], off: PlayerId | undefined): Omit<BreakSideFacts, "pickFace"> => {
      if (sidesAtSnap === undefined) throw new Error("@ff/engine: a slide with no card sides");
      return {
        tick,
        forced: !clean,
        threats: pressureRules === undefined ? registered : [...registered, ...feltNow],
        sides: sidesAtSnap,
        ...(off === undefined ? {} : { setOffBy: off }),
        ...(breakTie === undefined ? {} : { tie: breakTie }),
        ...(guessRule === undefined ? {} : { guess: guessRule }),
      };
    };
    /** 2.5: whether a SLIDE_POCKET is open now off `off` (`slideOpen`); always false without the slide leaf. No die. */
    const slideOpenNow = (clean: boolean, registered: readonly RushThreat[], off: PlayerId | undefined): boolean =>
      slideRules !== undefined && slideOpen({ tunables, used: slideUsed, facts: slideFacts(clean, registered, off) });
    /** 2.5: a table names SLIDE_POCKET (PUSH's and THROUGH's filed rows). */
    const namesSlide = (table: readonly AlarmTableEntry[]): boolean => table.some((row) => row.option === "SLIDE_POCKET");
    /**
     * 2.3 (AM-20 `approachTables`; ADR:822-827): a pick ranked over an approach's table at `urgency`, on
     * the threats he has registered (`read`), with today's climb lane, throwaway rule and escape cap.
     * 2.4: its SIDESTEP row only against `against`, the man `sidestepTarget` gives. 2.5: its
     * SLIDE_POCKET row only when `slide` (a slide open off the man the pick reads). 2.8: under the
     * signs its HOLD row without the poise term.
     */
    const tablePick = (
      table: readonly AlarmTableEntry[],
      urgency: number,
      read: readonly RushThreat[],
      dice: Rng,
      against: RushThreat | undefined,
      slide: boolean,
      // The alarm's pick leaves this out; must act's states `throwawayAt("mustAct")` (step 8b).
      throwaway: { readonly throwaway?: AppealSpec } = throwawayArg,
    ): PocketMovementOutcome<SightResponse> =>
      rollRankedResponse<SightResponse>({
        tunables,
        qb,
        ranked: rankApproachTable({
          tunables,
          qb,
          table,
          urgency,
          threats: read,
          climbLane,
          stepUpsUsed,
          ...(pressureRules === undefined ? {} : { laneShut: feltLaneShut }),
          throwawayAvailable: inPocketThrowaway(),
          ...throwaway,
          ...escapeGate(),
          ...(against?.approach === undefined ? {} : { sidestepAgainst: against.approach }),
          ...(slide ? { slideOffered: true } : {}),
          ...(signsRules === undefined ? {} : { signs: signsRules }),
        }),
        urgency,
        movementRng: dice,
      });
    /**
     * 2.3 (D36): the alarms due on a tick that is not forced, in D36's order, each one d100 on
     * `movement/t<tick>/<rusherId>:alarm` over his approach's table at urgency 0 (ADR:820), its
     * `pocket_movement` CHECK, then the response, as must act's would play it; an escape goes away from
     * the alarm's own man (`breakSide`'s SET_OFF). Each pick sees the moves before it: the list after
     * them (`afterMoves`), and the order and the men due read again on it. A pick that leaves the
     * pocket or ends the play drops every alarm left (M4 counts them). One escape roll a tick (its
     * `t<tick>:scramble` label is the tick's, CHOSEN): after one that kept him in the pocket the alarms
     * left wait for the next tick's picks. 2.4: a SIDESTEP row is against the alarm's own man, and after a
     * SIDESTEP pick the alarms left wait too (its contest is the tick's, CHOSEN). 2.5: a SLIDE_POCKET row
     * is off the alarm's own man; after a slide the alarms left are picked on the list it left, as after
     * a climb (both are moves inside the pocket).
     */
    const soundAlarms = (first: readonly AlarmDue[]): PickEnd => {
      if (alarmRules === undefined || sightBook === undefined) throw new Error("@ff/engine: an alarm outside the alarm block");
      const records = (): Map<string, RushThreat | undefined> => new Map(matchups.map((m) => [String(m.rusher.bio.id), m.threat]));
      let list: readonly RushThreat[] = threats;
      let due: readonly AlarmDue[] = first;
      for (let a = due[0]; a !== undefined; a = due[0]) {
        const registered = markBehind(readBook === undefined ? list : readBook.registeredOf(list));
        const against = sidestepTarget(a.threat);
        const table = alarmRules.tables[a.approach];
        // 2.5: a SLIDE_POCKET row is off the alarm's own man, whose side D15 slides away from first.
        const slide = namesSlide(table) && slideOpenNow(false, registered, a.rusher);
        const pick = tablePick(table, 0, registered, movementRng.fork(`t${tick.toFixed(1)}`).fork(`${String(a.rusher)}:alarm`), against, slide);
        sightBook.fire(a.rusher);
        log.check(pick.check);
        const before = records();
        const end = respond(pick, {
          clean: false,
          list,
          registered,
          setOffBy: a.rusher,
          ...(against === undefined ? {} : { against }),
          ...(slide ? { slideOff: { rusher: a.rusher, approach: a.approach } } : {}),
        });
        if (end !== "IN_POCKET") {
          sightBook.dropAlarms();
          return end;
        }
        if (pick.response === "ESCAPE" || pick.response === "SIDESTEP") return end;
        list = afterMoves(list, before, records());
        due = sightBook.alarmsDue(tick, list);
      }
      return "IN_POCKET";
    };
    /**
     * 2.3 (plan §2.3, "Must act"; AM-20 `approachTables`): under the alarm, must act's pick reads the
     * table of the registered threat that set it (`setter`, `mustActSetter`: the nearest within the half
     * second, ties EDGE, then the rusher's id), at must act's urgency; with no registered man setting it
     * (his arrival unregistered, a rebuild after a shed, or the count) today's appeals.
     */
    const mustActTable = (setter: RushThreat | undefined): readonly AlarmTableEntry[] | undefined => {
      if (alarmRules === undefined) return undefined;
      if (setter === undefined) return undefined;
      if (setter.approach === undefined) throw new Error(`@ff/engine: must act set by ${String(setter.rusher)}, whose threat carries no approach`);
      return alarmRules.tables[setter.approach];
    };

    // ADR-089 step 7 (plan §2.3; §2's tick order, step 6; D36): THE ALARMS DUE ON THIS TICK, after the
    // throw checks and the contact site, under the alarm only (`sim/sight.ts`). On a forced tick each
    // folds into must act's one pick below (counted fired, no `:alarm` CHECK). Otherwise they are
    // picked one at a time (`soundAlarms`), and after any alarm pick the tick ends, with no clean pick
    // and no CLOCK_EXPIRED, as a movement HOLD ends it; the throw checks have already run.
    if (alarmRules !== undefined && sightBook !== undefined) {
      const due = sightBook.alarmsDue(tick, threats);
      if (forced) {
        for (const a of due) sightBook.fold(a.rusher);
      } else if (due.length > 0) {
        if (soundAlarms(due) === "ENDED") break;
        tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
        continue;
      }
    }
    // ADR-089 step 7, 2.14 (plan §2.14; AM-21 `hemmed`): LANE'S RUN, at the movement branch's place, on the first
    // tick after the hemmed-in pick chose LANE on which no registered FRONT threat is live (`laneRunOpen`: the
    // threat part of the climb-lane rule, without its step-up count). On a forced tick must act's pick runs
    // instead and the run waits (dropped there if that pick leaves the pocket or ends the play); after the
    // alarms' picks the tick has already ended; and on a tick that ran a contest it waits too (CHOSEN: the
    // contest is the tick's, as the clean pick waits for a tick with none, `cleanExpiry`). On every tick it
    // waits the path below runs as it would. The run is the escape roll as built (`respond`'s ESCAPE) on the
    // `:hemmed` pick's face and band, at urgency 0 when the tick published CLEAN, his second escape of the
    // play, counted apart. The tick ends after it.
    if (laneWaiting !== undefined && !forced && !contestedThisTick && laneRunOpen(pickThreats, climbLane)) {
      const lane = laneWaiting;
      laneWaiting = undefined;
      const end = respond(
        { response: "ESCAPE", roll: lane.roll, band: lane.band, check: lane.check },
        { clean: false, list: threats, registered: pickThreats, hemmed: { option: "LANE", calm: publishedStatus === "CLEAN" } },
      );
      if (end !== "IN_POCKET" && alarmRules !== undefined) sightBook?.dropAlarms();
      if (end === "ENDED") break;
      tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
      continue;
    }
    let cleanPick: PocketMovementOutcome<SightResponse> | undefined;
    if (
      !forced &&
      !hurryPick &&
      cleanPocket !== undefined &&
      (cleanPocket.move || cleanPocket.breakOut) &&
      cleanExpiry({ mustDecide, forced, scrambling: scramble !== undefined, publishedStatus, contested: contestedThisTick })
    ) {
      const pick = { tunables, qb, tick, threats: pickThreats, climbLane, stepUpsUsed, ...(pressureRules === undefined ? {} : { laneShut: feltLaneShut }), moveOffered: cleanPocket.move && !cleanMoveUsed, movementRng };
      // ADR-089 step 6 (plan §2.3; AM-13 `escapeCap`): under the cap ESCAPE is offered only while his
      // one escape is not spent; without it, as at 5a.
      // M.41: a clean expiry never comes before the floor; the gate is stated here all the same.
      const escapeOpen = escapeGate().escapeAvailable !== false;
      // ADR-089 step 7 (plan §2.5; AM-20 `slide`): THE CLEAN SLIDE. Under the slide leaf, a clean
      // expiry with no threat on the pick's list, the climb lane shut (with no threat, only when his
      // step-ups are used) and the clean MOVE unused offers MOVE as a slide, at MOVE's appeal at urgency
      // 0, on the clean pick's own die (`rankCleanSlide`). Otherwise the clean pick as at 5a.
      const cleanSlide =
        slideRules !== undefined &&
        pick.moveOffered &&
        pickThreats.length === 0 &&
        !climbLaneOpen(tunables, pickThreats, stepUpsUsed, climbLane, feltLaneShut) &&
        slideOpenNow(true, pickThreats, undefined);
      cleanPick = cleanSlide
        ? rollRankedResponse<SightResponse>({
            tunables,
            qb,
            ranked: rankCleanSlide({ tunables, qb, tick, threats: pickThreats, climbLane, stepUpsUsed, ...(pressureRules === undefined ? {} : { laneShut: feltLaneShut }), escapeOffered: cleanPocket.breakOut && escapeOpen }),
            urgency: 0,
            movementRng: movementRng.fork(`t${tick.toFixed(1)}:clean`),
          })
        : resolveCleanPick({ ...pick, escapeOffered: cleanPocket.breakOut && escapeOpen });
      // ADR-089 step 6 (plan §2.3; AM-13 `spentChecklist`, by the owner's answer): THE SPENT CASE.
      // On a clean expiry with his move used or not offered and his escape spent the pick offers
      // nothing, and the answer's branch runs (`spentBranch`): a second escape offered at the pick,
      // a throw on today's decision roll to the tick's candidates with no floor (a hold when he has
      // read nobody), the path below as today, or a hold with no die, no throwaway and no
      // CLOCK_EXPIRED, after which he keeps reading.
      if (cleanPick === undefined && escapeCap !== undefined && cleanPocket.breakOut && !escapeOpen) {
        // ADR-089 step 7, 2.14 (plan §2.14; AM-21 `hemmed`; P24): THE HEMMED-IN PICK, in the spent case's place
        // on the play's first such tick, under the hemmed-in leaf only. A clean expiry needs him in the pocket
        // (`cleanExpiry`), so his one escape was contained or shed, never won. His feel for the box first
        // (`boxFeelAt`: its `box_feel` CHECK on `:box`, to the step-7 recorder; at the truth no die and he
        // feels INSIDE), then one `pocket_movement` CHECK on `:hemmed` at urgency 0 over the list for what he
        // feels (`hemmedRanking`), naming the `:box` CHECK when one was drawn and none at the truth, then its
        // option (`hemmedRespond`). The tick ends after it, as after a movement pick, and a pick that leaves
        // the pocket or ends the play drops the alarms left, as must act's does.
        if (hemmedRules !== undefined && feelRules !== undefined && !hemmedPicked) {
          hemmedPicked = true;
          const felt = boxFeelAt(feelRules, { tunables, qb, tick, movementRng });
          if (felt.check !== undefined) log.boxFeel(felt.check);
          const hemmed = rollRankedResponse<HemmedOption>({
            tunables,
            qb,
            ranked: hemmedRanking(tunables, qb, hemmedRules, felt.band),
            urgency: HEMMED_URGENCY,
            movementRng: hemmedRng(movementRng, tick),
          });
          log.check(felt.check === undefined ? hemmed.check : { ...hemmed.check, rollRef: felt.check.roll.rngLabel });
          const end = hemmedRespond(hemmed);
          if (end !== "IN_POCKET" && alarmRules !== undefined) sightBook?.dropAlarms();
          if (end === "ENDED") break;
          tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
          continue;
        }
        // 2.14: on a later tick the spent case runs as answered; the escapes the hemmed-in pick chose are
        // rolls the play drew too (`hemmedEscapes`), and LANE's run while it waits one it will draw (CHOSEN),
        // so under SECOND_ESCAPE a second escape is never a third (both 0 without the leaf).
        const branch = spentBranch(escapeCap, escapeRolls + hemmedEscapes + (laneWaiting === undefined ? 0 : 1));
        if (branch === "SECOND_ESCAPE") {
          cleanPick = resolveCleanPick({ ...pick, escapeOffered: true });
        } else if (branch === "BELOW_30" && candidates.length > 0) {
          outcome = throwTo(selectTarget(tunables, qb, candidates, qbReadRng.fork(`t${tick.toFixed(1)}:decision`)), outletId);
          break;
        } else if (branch !== "TODAYS_PATH") {
          log.qbDecision("HOLD");
          tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
          continue;
        }
      }
    }
    if (forced || hurryPick || cleanPick !== undefined) {
      // ADR-089 step 7 (plan §2.3, §2.4, §2.5): the man who set must act, under the alarm (his table),
      // the sidestep (a SIDESTEP in must act's list is against him) or the slide (a SLIDE_POCKET in it is
      // off him); never read at a clean pick.
      const nearestSetter =
        cleanPick === undefined && (alarmRules !== undefined || sidestepRules !== undefined || slideRules !== undefined || giveGroundRules !== undefined)
          ? // ADR-089 M.34: on the hurried pick the man he feels sets it, from the warning's distance.
            (hurryPick ? feltClosing<RushThreat | FeltClock> : mustActSetter<RushThreat | FeltClock>)(
              tunables,
              hurryPick && hurryClosing === "FREE" ? pickThreats : [...pickThreats, ...feltNow],
              tick,
              guessRule,
            )
          : undefined;
      const setter = threatSetterOf(nearestSetter);
      const table = cleanPick === undefined ? mustActTable(setter) : undefined;
      const against = cleanPick === undefined ? sidestepTarget(setter) : undefined;
      /** D5: giving ground is a row of must act's own list only (the alarm's tables are untouched). */
      const giveGroundAppealOpen = cleanPick === undefined && table === undefined && giveGroundOpenFor(nearestSetter);
      /**
       * 2.5 (AM-20 `slide`): a SLIDE_POCKET in must act's list, off the man who set it: in his table when
       * it names one (PUSH's and THROUGH's rows); where no table applies (arm J4's must act), when he is a
       * bull rusher or a man straight through and the climb lane is shut (the slide stands in for the
       * climb there, CHOSEN). Only while a slide is open (`slideOpen`); never at a clean pick.
       */
      const slideOff = ((): PickAt["slideOff"] => {
        if (setter === undefined || setter.approach === undefined || slideRules === undefined) return undefined;
        const listed =
          table === undefined
            ? slideDelaySeconds(slideRules, setter.approach) !== undefined && !climbLaneOpen(tunables, pickThreats, stepUpsUsed, climbLane, feltLaneShut)
            : namesSlide(table);
        return listed && slideOpenNow(false, pickThreats, setter.rusher) ? { rusher: setter.rusher, approach: setter.approach } : undefined;
      })();
      /**
       * 2.4 (AM-20 `sidestep`, arm J3): where no table applies, a SIDESTEP open against the man who set
       * must act joins today's list at its own appeal (`rankWithSidestep`), on today's die; 2.5 (AM-20
       * `slide`, arm J4): so does a SLIDE_POCKET open off him, at its own appeal (`rankWithSlide`); with
       * neither open, today's pick as it was. The throwaway rule is read here only, where today's list
       * reads it. 2.8 (AM-20 `signs`, arm J7): under the signs today's STAND_IN loses its poise term.
       */
      const ownList = (dice: Rng): PocketMovementOutcome<SightResponse> => {
        const pickArgs = {
          tunables,
          qb,
          tick,
          threats: pickThreats,
          // ADR-089 step 3 (E5): FRONT under `pocket-1.s3` with `pocket.climbLane`; INTERIOR otherwise.
          climbLane,
          stepUpsUsed,
          ...feltPick,
          throwawayAvailable: inPocketThrowaway(),
          ...throwawayAt("mustAct"),
          // ADR-089 step 6 (plan §2.3): under the cap no ESCAPE once his one escape is spent; M.41: nor before the floor.
          ...escapeGate(),
          // ADR-089 step 7 (plan §2.8): under the signs STAND_IN's appeal without the poise term.
          ...(signsRules === undefined ? {} : { standIn: holdAppealUnderSigns(tunables.pocketMovement.appeal.standIn) }),
        };
        const sidestepAppeal = against === undefined || sidestepRules === undefined ? undefined : sidestepRules.appeal;
        const slideAppeal = slideOff === undefined || slideRules === undefined ? undefined : slideRules.appeal;
        const giveGroundAppeal = giveGroundAppealOpen && giveGroundRules !== undefined ? giveGroundRules.appeal : undefined;
        if (sidestepAppeal === undefined && slideAppeal === undefined && giveGroundAppeal === undefined) return resolvePocketMovement({ ...pickArgs, movementRng: dice });
        const today = rankResponses(pickArgs);
        let ranked: readonly SightResponseAppeal[] = today.ranked;
        if (sidestepAppeal !== undefined) ranked = rankWithSidestep(today.ranked, appealFrom(tunables, qb, sidestepAppeal, today.urgency));
        if (slideAppeal !== undefined) ranked = rankWithSlide(ranked, appealFrom(tunables, qb, slideAppeal, today.urgency));
        if (giveGroundAppeal !== undefined) ranked = rankWithGiveGround(ranked, appealFrom(tunables, qb, giveGroundAppeal, today.urgency));
        return rollRankedResponse<SightResponse>({ tunables, qb, ranked, urgency: today.urgency, movementRng: dice });
      };
      const movement: PocketMovementOutcome<SightResponse> =
        cleanPick ??
        (table === undefined
          ? ownList(movementRng.fork(`t${tick.toFixed(1)}:movement`))
          : tablePick(
              table,
              urgencySteps(tunables, minTimeToArrival(pressureRules === undefined ? pickThreats : [...pickThreats, ...feltNow], tick)),
              pickThreats,
              movementRng.fork(`t${tick.toFixed(1)}:movement`),
              against,
              slideOff !== undefined,
              throwawayAt("mustAct"),
            ));
      log.check(movement.check);
      const end = respond(movement, {
        clean: cleanPick !== undefined,
        list: threats,
        registered: pickThreats,
        ...(against === undefined ? {} : { against }),
        ...(slideOff === undefined ? {} : { slideOff }),
      });
      // ADR-089 step 7 (plan §2.3): under the alarm a pick that leaves the pocket or ends the play
      // drops every alarm still pending, as an alarm's own pick does (M4 counts them). No die.
      if (end !== "IN_POCKET" && alarmRules !== undefined) sightBook?.dropAlarms();
      // 2.14 (plan §2.14): and drops LANE's waiting run, which yielded to it (never set without the leaf).
      if (end !== "IN_POCKET") laneWaiting = undefined;
      if (end === "ENDED") break;
      tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
      continue;
    }

    // ADR-089 M.17 (R47): under `holdAtClockEnd` he holds here, the HOLD below (no tier, no CHECK), and
    // reads again on the next tick. The throwaway rule is still read first. No die is drawn either way.
    if (mustDecide && inPocketThrowaway() && judgment?.holdAtClockEnd !== true) {
      // The clock ran out rather than the pocket: no duress, so no movement
      // check. No decision-quality roll runs on a throwaway either — there was
      // nobody to pick between — so no tier (ADR-005), and no THROW event.
      log.qbDecision("THROWAWAY");
      // ADR-056 Option C — the ACT. CLOCK_EXPIRED: no roll ran at all, so
      // `rollRef` is omitted entirely rather than invented (ADR-005).
      log.throwaway("CLOCK_EXPIRED", undefined, inPocketTackleBox);
      outcome = {
        yards: 0,
        turnover: false,
        clockRunoff: tick + tunables.result.clockRunoff.throwaway,
      };
      break;
    }

    // A hold forced by nobody being open is correct QB behaviour, not a failed
    // check. No §8.5 roll ran, so there is no honest tier to report (ADR-005).
    log.qbDecision("HOLD");
    tick = Number((tick + tunables.clock.tickStepSeconds).toFixed(1));
  }

  if (outcome === undefined) {
    // Nobody got open and the pocket never broke: coverage sack at the horizon.
    // The last tick's status STANDS (ADR-033) — this is the case where the space
    // genuinely was clean and the quarterback went down anyway, which is what a
    // coverage sack IS. Restating it as a worse status would have the stream
    // assert pressure that no rusher produced.
    outcome = {
      yards: -tunables.result.sackYardsLost,
      turnover: false,
      clockRunoff: tunables.clock.maxTick + tunables.result.clockRunoff.sack,
    };
  }

  const scored =
    !outcome.turnover && state.ballOn + outcome.yards >= 100
      ? { ...outcome, score: tunables.result.touchdownPoints }
      : outcome;

  log.playResult(scored.yards, scored.turnover, scored.clockRunoff, scored.score);

  return {
    events: log.drain(),
    newState: applyPlayOutcome(tunables, state, scored, log.nextSeq, groundingEnforcement),
  };
}

// ---------------------------------------------------------------------------

/** A player and where he is standing, for §12.3. Tracking is per tip, not static. */
interface RecoverySpot {
  readonly player: PlayerState;
  readonly side: "OFFENSE" | "DEFENSE";
  readonly zone: FieldZone;
  readonly engagedInBlock: boolean;
}

interface ThrowArgs {
  readonly tunables: Tunables;
  readonly log: PlayEventLog;
  readonly qb: PlayerState;
  readonly track: ReceiverTrack;
  readonly tick: number;
  /**
   * ADR-055 §6 — the label and magnitude the accuracy check charges for the
   * conditions the passer released under; the pocket ladder's value for one
   * still in the pocket, pursuit's own constant for one who is not. Never a
   * `PocketStatusRung` directly (backlog entry 84 — "PocketStatus is the
   * wrong home" for a state that is not a pocket status).
   */
  readonly accuracyPenalty: AccuracyPenalty;
  readonly effectiveOpenness: number;
  /** ADR-008 — this pair's resolved 0-100 rapport. */
  readonly chemistry: number;
  readonly coverageRng: Rng;
  readonly throwRng: Rng;
  readonly catchRng: Rng;
  readonly tipRng: Rng;
  readonly scramble: ScrambleState | undefined;
  readonly recoverySpots: readonly RecoverySpot[];
  readonly airYardsOf: (id: PlayerId) => number;
  /** §13 — the ball carrier's own fork, so YAC cannot shift any earlier roll. */
  readonly carrierRng: Rng;
  /** Yards from the offence's own goal line; caps every advance at the field. */
  readonly ballOn: number;
  /** ADR-089 step 4 (P8): the release time under the motion block; `undefined` under every other rule. */
  readonly releaseSeconds: number | undefined;
}

function resolveThrow(args: ThrowArgs): PlayOutcome {
  const { log, qb, track, tick, accuracyPenalty, effectiveOpenness, throwRng, catchRng, scramble, tunables } = args;
  // The window the ball actually arrives into. On an anticipation throw that is
  // the window at the BREAK, not at the release — the receiver is still running.
  const actualOpenness = readOpenness(tunables, track, tick, scramble);
  const throwType: ThrowType = selectThrowType(tunables, track.assignment.depthClass, effectiveOpenness);
  const shortfall = armStrengthShortfall(tunables, qb, track.assignment.airYards);
  const defender = coverageDefender(track);

  // §9.4 — the zone defender reads the release. Rolled here and not earlier
  // because the doc's own trigger is the release: he breaks on the BALL.
  let brokeOnBall = false;
  if (track.coverage.kind === "ZONE" && defender !== undefined) {
    const read = resolveZoneRead({
      tunables,
      defender,
      quarterback: qb,
      coverageRng: args.coverageRng.fork(`release:${String(track.assignment.receiver)}`),
    });
    log.check(read.check);
    brokeOnBall = read.brokeOnBall;
  }

  // ADR-089 M.25 R74, part 2 (`pocket.window.contest`): in a window actually tight where the ball arrives,
  // the thrower's §8.4 term falls on the defender, in the lane and at a contested catch. No die.
  const contestRule = tunables.pocket.window?.contest;
  const throwerWindow =
    contestRule?.windowTerm === true && actualOpenness < contestRule.tightLine
      ? windowContestModifiers(tunables, qb)
      : undefined;

  const accuracy = resolveAccuracy({
    tunables,
    qb,
    airYards: track.assignment.airYards,
    throwType,
    accuracyPenalty,
    armShortfall: shortfall,
    chemistryLevel: args.chemistry,
    throwRng,
  });
  log.check(accuracy.check);
  // ADR-011 — the placement band is on the accuracy CHECK; THROW names the roll
  // rather than repeating the band (ADR-004's rule, applied to a derived fact).
  log.throwBall(track.receiver.bio.id, throwType, accuracy.check.tier, accuracy.roll.rngLabel, args.releaseSeconds);

  const incomplete = (): PlayOutcome => ({
    yards: 0,
    turnover: false,
    clockRunoff: tick + tunables.result.clockRunoff.incompletion,
  });

  // §10.4 MISS: not catchable. §12.1 is explicit that an uncatchable ball does
  // NOT trigger the tipped-ball system — nothing downstream fires.
  if (!accuracy.bandEffects.catchable) return incomplete();

  const tip = (deflector: PlayerState, point: DeflectionPoint): PlayOutcome =>
    resolveTippedBall({ ...args, deflector, point, throwType });

  // §10.3 — a defender who has undercut the route, or (§9.4) a zone defender who
  // read the release and left his area early, can get a hand on it.
  const laneEligible =
    defender !== undefined &&
    (laneDefenderEligible(tunables, track.contestPosition, actualOpenness) ||
      (brokeOnBall &&
        tunables.zoneCoverage.readQb.grantsLaneContest &&
        actualOpenness <= tunables.throwExec.lane.contestOpennessMax));

  if (laneEligible && defender !== undefined) {
    const lane = resolvePassingLane({
      tunables,
      defender,
      quarterback: qb,
      throwType,
      // §10.3's angle is where he IS, not what was thrown (ADR-040).
      contestPosition: track.contestPosition,
      throwRng,
      ...(throwerWindow === undefined ? {} : { throwerWindow }),
    });
    log.check(lane.check);
    // §12 — a deflection is a LIVE BALL, not an incompletion.
    if (lane.deflected) return tip(defender, "LANE");
  }

  const forcedContest = brokeOnBall && tunables.zoneCoverage.readQb.forcesContestedCatch;
  // ADR-042 — `actualOpenness` is the quantity published on CATCH_RESOLUTION, and
  // it is THIS binding that is published, not a second call to `readOpenness`.
  // Two of the three arms below do not consult it (no defender; a zone defender
  // who broke on the ball under `forcesContestedCatch`), so the stream carries
  // the window the ball arrived into on every catch and the classification is
  // decided by it only on the third arm. That is a property a consumer can check
  // — `CONTESTED ⟹ openness ≤ contestedMaxOpenness` holds unconditionally under
  // the default tunables, because both other arms are ROUTINE or switched off.
  const catchType =
    defender === undefined ? "ROUTINE" : forcedContest ? "CONTESTED" : catchTypeFor(tunables, actualOpenness);
  const result = resolveCatch({
    tunables,
    receiver: track.receiver,
    defender,
    accuracy: accuracy.bandEffects,
    contestPosition: track.contestPosition,
    catchType,
    ...(brokeOnBall ? { defenderContestModifiers: [brokeOnBallContestModifier(tunables)] } : {}),
    ...(throwerWindow === undefined ? {} : { throwerWindow: { thrower: qb.bio.id, modifiers: throwerWindow } }),
    catchRng,
  });
  // ADR-004: the CHECK carries the roll, the summary references it by rngLabel.
  log.check(result.check);
  log.catchResolution(
    track.receiver.bio.id,
    result.catchType,
    actualOpenness,
    result.check.roll.rngLabel,
    result.caught,
  );

  if (result.interception) {
    return { yards: 0, turnover: true, clockRunoff: tick + tunables.result.clockRunoff.interception };
  }

  // §12.1 — the catch-point triggers. A defender who got a hand on it at the
  // catch point, or a receiver who dropped a ball he had.
  const deflector = catchPointDeflector(tunables, result, track.receiver, defender);
  if (deflector !== undefined) return tip(deflector, "CATCH_POINT");

  if (!result.caught) return incomplete();

  // §13 — the catch is not the end of the play. The gain is air yards PLUS what
  // he does with it, resolved by the same machinery a handoff uses.
  const yac = resolveYac({
    ...args,
    accuracyBand: accuracy.bandEffects.label,
    throwType,
  });
  return {
    yards: track.assignment.airYards + yac,
    turnover: false,
    clockRunoff: tick + tunables.result.clockRunoff.completion,
  };
}

// --- §13 YAC ----------------------------------------------------------------

interface YacArgs extends ThrowArgs {
  readonly accuracyBand: string;
  readonly throwType: ThrowType;
}

/**
 * §13, driven by the shared ball-carrier advance.
 *
 * Two accuracy effects apply and the doc states both, in different places:
 * §13.2's ±15 roll modifier on the immediate defender ("catch in stride" /
 * "catching off-balance", plus the bullet/touch transition), and §10.5's "YAC
 * Mod" column as a reduction of the yardage itself. They stack, deliberately —
 * see the ⚠ note on `TUNABLES.ballCarrier.yacMultiplierByAccuracyBand`, which is
 * the knob that unstacks them.
 */
function resolveYac(args: YacArgs): number {
  const { log, track, carrierRng, recoverySpots, accuracyBand, throwType, tunables } = args;
  const t = tunables.ballCarrier;
  const carrierId = track.receiver.bio.id;
  const catchDepth = track.assignment.airYards;

  const transition = t.catchTransition;
  const zone1Modifiers = [
    flatModifier(
      `Catch transition, ${accuracyBand.toLowerCase()} placement (§13.2)`,
      transition.byAccuracyBand[accuracyBand as keyof typeof transition.byAccuracyBand] ?? 0,
    ),
    flatModifier(`${throwType} caught (§13.2)`, transition.byThrowType[throwType]),
  ];

  const advance = advanceCarrier({
    tunables,
    carrier: track.receiver,
    mode: "YAC",
    pursuers: buildCarrierPursuers(tunables, recoverySpots, carrierId, catchDepth),
    yardsToGoalLine: Math.max(0, 100 - args.ballOn - catchDepth),
    zone1CarrierModifiers: zone1Modifiers,
    carrierRng: carrierRng.fork(String(carrierId)),
    emitCheck: (check) => log.check(check),
    emitZone: (zone, yardsInZone) => log.yacZone(carrierId, zone, yardsInZone),
  });

  // §10.5's YAC Mod column, applied to the total.
  const multiplier =
    t.yacMultiplierByAccuracyBand[accuracyBand as keyof typeof t.yacMultiplierByAccuracyBand] ?? 1;
  return Math.round(advance.yards * multiplier);
}

/**
 * §13.3 step 1 — "count blockers vs. defenders in zone", built from the same
 * §3 placement `buildRecoverySpots` uses for §12.3.
 *
 * Defenders are placed in a §13.1 zone by the depth of their §3 cell relative to
 * the carrier; anyone further behind him than `behindReachYards` is out of the
 * doc's forward-only zone table and does not appear. Blockers are every other
 * offensive player who is not tied up in protection, paired to a defender in the
 * same zone — best blocker to the most dangerous man, which needs no die.
 *
 * Every block here is a STALK: §13.3's CRACK and LEAD are properties of a CALL,
 * and a dropback's play card does not state downfield blocking assignments. A
 * run call does (`RunPlayCall.perimeter`), and there they are honoured.
 */
function buildCarrierPursuers(
  tunables: Tunables,
  spots: readonly RecoverySpot[],
  carrierId: PlayerId,
  carrierDepth: number,
): Pursuer[] {
  const { defenders, blockers } = downfieldMen(tunables, spots, carrierId, carrierDepth);
  return pairPursuers(tunables, defenders, blockers);
}

interface ZonedMan {
  readonly player: PlayerState;
  readonly zone: number;
  /** The chase's meeting (`buildChasePursuers` only). */
  readonly meetYards?: number;
  readonly arrived?: boolean;
}

function downfieldMen(
  tunables: Tunables,
  spots: readonly RecoverySpot[],
  carrierId: PlayerId,
  carrierDepth: number,
): { readonly defenders: readonly ZonedMan[]; readonly blockers: readonly ZonedMan[] } {
  const defenders: ZonedMan[] = [];
  const blockers: ZonedMan[] = [];
  for (const spot of spots) {
    if (String(spot.player.bio.id) === String(carrierId)) continue;
    // A man engaged at the line is not in the chase and is not blocking in
    // space; §13's zones are downfield and his fight was at the snap.
    if (spot.engagedInBlock) continue;
    const zone = zoneOfDefender(tunables, depthOfVerticalZone(tunables, spot.zone.vertical), carrierDepth);
    if (zone === undefined) continue;
    (spot.side === "DEFENSE" ? defenders : blockers).push({ player: spot.player, zone });
  }
  return { defenders, blockers };
}

/** Zone by zone, the best blocker on the most dangerous man (§13.3 step 1). */
function pairPursuers(tunables: Tunables, defenders: readonly ZonedMan[], blockers: readonly ZonedMan[]): Pursuer[] {
  const rank = (p: PlayerState): number =>
    getAttr(p.attributes.values, ATTR.pursuit) + getAttr(p.attributes.values, ATTR.tackling);
  const blockRank = (p: PlayerState): number => getAttr(p.attributes.values, ATTR.runBlock);

  const out: Pursuer[] = [];
  for (const zoneSpec of tunables.ballCarrier.zones) {
    const zone = zoneSpec.zone;
    const inZone = defenders
      .filter((d) => d.zone === zone)
      .sort((a, b) => rank(b.player) - rank(a.player) ||
        String(a.player.bio.id).localeCompare(String(b.player.bio.id)));
    const available = blockers
      .filter((b) => b.zone === zone)
      .sort((a, b) => blockRank(b.player) - blockRank(a.player) ||
        String(a.player.bio.id).localeCompare(String(b.player.bio.id)));
    inZone.forEach((defender, i) => {
      const blocker = available[i];
      out.push({
        defender: defender.player,
        zone,
        ...(defender.meetYards === undefined ? {} : { meetYards: defender.meetYards }),
        ...(defender.arrived === true ? { arrived: true } : {}),
        ...(blocker === undefined ? {} : { blocker: blocker.player, blockType: "STALK" as const }),
      });
    });
  }
  return out;
}

/**
 * ADR-089 M.41: the chase's pursuers. The defenders are the men who reach him short of the goal line, each in the
 * §13.1 zone of the yard he reaches him at, the first of them already there; the blockers are the downfield
 * receivers, paired by zone as `buildCarrierPursuers` pairs them.
 */
function buildChasePursuers(
  tunables: Tunables,
  spots: readonly RecoverySpot[],
  carrierId: PlayerId,
  meetings: readonly ChaseMeeting[],
  yardsToGoalLine: number,
): Pursuer[] {
  const defenders = meetings.flatMap((m, i) =>
    m.yard >= yardsToGoalLine
      ? []
      : [{ player: m.player, zone: chaseZoneOf(tunables, m.yard), meetYards: m.yard, ...(i === 0 ? { arrived: true } : {}) }],
  );
  return pairPursuers(tunables, defenders, downfieldMen(tunables, spots, carrierId, 0).blockers);
}

/**
 * §12.1's catch-point triggers, read off the §11 result band. A ball the
 * receiver had and lost is live; a ball a defender got a hand on is live; a
 * clean pass breakup and a clean drop are not.
 */
function catchPointDeflector(
  tunables: Tunables,
  result: CatchOutcome,
  receiver: PlayerState,
  defender: PlayerState | undefined,
): PlayerState | undefined {
  const t = tunables.tippedBall;
  if (result.catchType === "CONTESTED") {
    const triggers: readonly string[] = t.triggerContestedBands;
    return defender !== undefined && triggers.includes(result.band) ? defender : undefined;
  }
  const triggers: readonly string[] = t.triggerRoutineBands;
  // The receiver tipped it himself. He is also, correctly, eligible to recover.
  return triggers.includes(result.band) ? receiver : undefined;
}

interface TippedBallArgs extends ThrowArgs {
  readonly deflector: PlayerState;
  readonly point: DeflectionPoint;
  readonly throwType: ThrowType;
}

/**
 * §12 — the ball is in the air and nobody owns it.
 *
 * Roll 1 sets how recoverable it is; §12.3 says who may reach it; Roll 2 is each
 * of them in Reaction order until somebody has it. A defensive recovery is an
 * interception, which is the point: this is a real source of turnovers the
 * engine has never had, and the INT rate is expected to move because of it.
 */
function resolveTippedBall(args: TippedBallArgs): PlayOutcome {
  const { log, track, tick, deflector, point, throwType, tipRng, recoverySpots, tunables } = args;

  const quality = resolveDeflectionQuality({
    tunables,
    deflector,
    point,
    depthClass: track.assignment.depthClass,
    throwType,
    tipRng,
  });
  log.check(quality.check);

  // Where the ball comes down: at the catch point, the route's own cell; in the
  // throwing lane, short of it, in the same lane (INTERPRETATION, tunable).
  const ballZone: FieldZone =
    point === "LANE"
      ? { horizontal: track.zone.horizontal, vertical: tunables.zoneModel.laneDeflectionVertical }
      : track.zone;

  // §12.4 "Already tracking ball": the intended receiver, whoever was covering
  // him, and whoever knocked it down were all playing the ball already.
  const trackingIds = new Set<string>([
    String(track.receiver.bio.id),
    String(deflector.bio.id),
    ...(coverageDefender(track) === undefined ? [] : [String(coverageDefender(track)?.bio.id)]),
  ]);
  const candidates: RecoveryCandidate[] = recoverySpots.map((spot) => ({
    player: spot.player,
    side: spot.side,
    zone: spot.zone,
    engagedInBlock: spot.engagedInBlock,
    trackingBall: trackingIds.has(String(spot.player.bio.id)),
  }));

  const ordered = recoveryOrder(eligibleRecoverers(tunables, quality.band, ballZone, candidates));

  const attempts: { player: PlayerId; rollRef: string }[] = [];
  let recovered: (typeof ordered)[number] | undefined;
  // ADR-036: the branch is not defensive padding around a loop that used to be
  // unconditional — it is the loop's precondition, previously only a comment.
  // `eligibleRecoverers` returns [] for an unrecoverable band, so `ordered` is
  // already empty here and no iteration is skipped (asserted in
  // `test/tippedBall.test.ts`, "a dead ball is recoverable by nobody"). What
  // changes is that the target the attempt is rolled against now comes from a
  // band that HAS one, instead of from a number the DEAD row supplied as `0`.
  if (quality.band.recoverable) {
    for (const candidate of ordered) {
      const attempt = resolveRecoveryAttempt({
        tunables,
        candidate,
        band: quality.band,
        tipRng,
      });
      log.check(attempt.check);
      attempts.push({ player: attempt.player, rollRef: attempt.roll.rngLabel });
      // §12.4: "First success = recovery." Everyone behind him in Reaction order
      // never gets an attempt, which is why the order is total and deterministic.
      if (attempt.recovered) {
        recovered = candidate;
        break;
      }
    }
  }

  log.tippedBall(
    deflector.bio.id,
    quality.roll.rngLabel,
    quality.recovery,
    ordered.map((c) => c.player.bio.id),
    attempts,
    recovered?.player.bio.id,
  );

  if (recovered === undefined) {
    return { yards: 0, turnover: false, clockRunoff: tick + tunables.result.clockRunoff.incompletion };
  }
  if (recovered.side === "DEFENSE") {
    // §12.4 step 5.
    return { yards: 0, turnover: true, clockRunoff: tick + tunables.result.clockRunoff.interception };
  }
  // §12.4 step 4: "play continues" — and it now does. He is credited with the
  // air yards of wherever he came up with it (his own route's depth, or zero for
  // a lineman who fell on it) and is then a ball carrier from that spot like any
  // other. This replaced scoring the play as a completion and stopping there.
  const recoveredId = recovered.player.bio.id;
  const airYards = args.airYardsOf(recoveredId);
  const advance = advanceCarrier({
    tunables,
    carrier: recovered.player,
    mode: "YAC",
    pursuers: buildCarrierPursuers(tunables, recoverySpots, recoveredId, airYards),
    yardsToGoalLine: Math.max(0, 100 - args.ballOn - airYards),
    carrierRng: args.carrierRng.fork(`tip:${String(recoveredId)}`),
    emitCheck: (check) => log.check(check),
    emitZone: (zone, yardsInZone) => log.yacZone(recoveredId, zone, yardsInZone),
  });
  return {
    yards: airYards + advance.yards,
    turnover: false,
    clockRunoff: tick + tunables.result.clockRunoff.completion,
  };
}

/**
 * How open the receiver is RIGHT NOW. §8.7 while the play is in structure; §8.8
 * once the quarterback has left it — the receiver stops running his route where
 * he stood and works back to grass, so coverage stops closing on him.
 *
 * A route whose break point has been resolved early by an anticipation throw is
 * still not open yet: this reports zero until he actually gets there, which is
 * what keeps ROUTE_STATUS honest about a receiver the ball is already headed to.
 */
function currentOpenness(
  tunables: Tunables,
  track: ReceiverTrack,
  tick: number,
  scramble: ScrambleState | undefined,
): number {
  if (scramble !== undefined && track.scrambleBaseOpenness !== undefined) {
    return scrambleOpennessAt(tunables, track.scrambleBaseOpenness, scramble.sinceTick, tick);
  }
  if (track.baseOpenness === undefined) return 0;
  if (tick < track.readySeconds) return 0;
  return decayedOpenness(tunables, track, tick);
}

/**
 * §8.7's decay is "coverage closes on him", and zone coverage does not close the
 * same way: a receiver who has sat down in the soft spot is being watched by a
 * defender whose responsibility is the area, not the man. Which curve applies is
 * a property of the coverage rep, not of the receiver.
 */
function decayedOpenness(tunables: Tunables, track: ReceiverTrack, tick: number): number {
  let base = track.baseOpenness ?? 0;
  // ADR-089 step 5a (D25): the clean move's window bump, inside the clamp below, only when the
  // track carries one (never an unconditional `+ 0`). A misread's believed track copies it, so the
  // misread delta cancels it.
  if (track.bump !== undefined) base += track.bump;
  // ADR-089 step 7, 2.14: the hemmed-in drill's burst steps, beside it and the same way (only when the track
  // carries them; a misread's believed track copies them too).
  if (track.drillBump !== undefined) base += track.drillBump;
  // ADR-048 — the rep CONDITIONS the gain, so both curves take the contest
  // position the break point wrote onto the track. `contestPosition` is set in
  // the same assignment as `baseOpenness` at every one of the three break-point
  // sites, so a track with a base always has the rep that produced it.
  return track.settled
    ? settledOpennessAt(tunables, base, track.readySeconds, tick, track.contestPosition, decayStartOf(tunables, track))
    : opennessAt(tunables, base, track.readySeconds, tick, track.contestPosition, decayStartOf(tunables, track));
}

/** When coverage starts closing on this route: the doc's time, moved as far as `pace` moved the route (ADR-089 M.34). */
function decayStartOf(tunables: Tunables, track: ReceiverTrack): number {
  return tunables.route.decayStartsAtSeconds + (track.readyShift ?? 0);
}

/**
 * The window the quarterback is throwing INTO — which for an anticipation throw
 * is the window at the break, not the (empty) one at the release. §8.1's whole
 * premise is that the throw and the break happen together, so the read and the
 * catch both resolve against the receiver's position when the ball gets there.
 *
 * Identical to `currentOpenness` for every route that has actually broken.
 */
function readOpenness(
  tunables: Tunables,
  track: ReceiverTrack,
  tick: number,
  scramble: ScrambleState | undefined,
): number {
  if (scramble !== undefined && track.scrambleBaseOpenness !== undefined) {
    return scrambleOpennessAt(tunables, track.scrambleBaseOpenness, scramble.sinceTick, tick);
  }
  if (track.baseOpenness === undefined) return 0;
  return decayedOpenness(tunables, track, Math.max(tick, track.readySeconds));
}

/**
 * Every rusher with a live clock, as the PUBLISHABLE thing — a `RushThreat`,
 * origin and all, rather than `activeThreats`' weaker `ArrivalClock`. Anything
 * that has to name a rusher in the stream needs this one; anything that only has
 * to know how long he needs can take the weaker one.
 */
function liveThreats(matchups: readonly RushMatchup[]): RushThreat[] {
  return matchups.flatMap((m) => (m.threat === undefined ? [] : [m.threat]));
}

/**
 * Every rusher currently on his way to the passer — and nothing, once the
 * pocket is vacated.
 *
 * ADR-055 §6 DELETED the pursuit-clock synthesis this used to return while
 * `scramble` was defined (a single fabricated "chaser" `ArrivalClock` built
 * from `matchups[0]` — array order, never "the man chasing him" — carrying
 * `scramble.pursuitAtTick` as its ETA). That existed for exactly one
 * consumer, `pocketFloorFromArrival` via `pocketStatusFor`, and that consumer
 * is gone (`sim/passPlay.ts`'s tick loop only computes `pocket` — and only
 * calls this function's result into `minTimeToArrival` — while `scramble ===
 * undefined`). Nothing else ever read the fabricated threat: `hasArrived`/
 * `sacksWithoutTarget` and `resolvePocketMovement`'s `threats` argument are
 * both reached only on the same `scramble === undefined` ticks (backlog entry
 * 84 traced this by hand — `sackWhenNoTarget`'s pursuit membership was
 * already structurally unreachable, the scramble branch's own `continue`/
 * `break` exits the tick before that code runs). Keeping the synthesis around
 * for a consumer that no longer exists would be exactly the "dead cell and
 * dead code are not the same exemption" trap (ADR-035) one level down: an
 * `ArrivalClock` nobody reads is not a null risk, it is a landmine for the
 * next person who wires up a new consumer of `threats` without checking
 * whether it means what it used to.
 */
function activeThreats(
  matchups: readonly RushMatchup[],
  scramble: ScrambleState | undefined,
): RushThreat[] {
  if (scramble !== undefined) return [];
  return liveThreats(matchups);
}

interface ProgressionStep {
  readonly track: ReceiverTrack;
  /** Where he is in the read list — index 0 is the primary / the concept key. */
  readonly progressionIndex: number;
  readonly nextPointer: number;
}

/**
 * §8.1 — the receiver the quarterback is ON. Note what this function does NOT
 * do: it does not look past him. A progression is an ORDER, and a pointer that
 * skips to whoever is ready is not running one — that single behaviour is what
 * made half-field, full-field and concept reads produce identical quarterbacks
 * (CALIBRATION-BACKLOG 2b).
 *
 * It wraps rather than ending, so a system whose `maxReads` exceeds the number
 * of routes comes back to the primary rather than going blind.
 */
function progressionStep(
  tracks: readonly ReceiverTrack[],
  readOrder: readonly PlayerId[],
  pointer: number,
): ProgressionStep | undefined {
  if (readOrder.length === 0) return undefined;
  const index = pointer % readOrder.length;
  const id = readOrder[index];
  const track = tracks.find((t) => t.assignment.receiver === id);
  if (track === undefined) return undefined;
  return { track, progressionIndex: index, nextPointer: (index + 1) % readOrder.length };
}

/**
 * §8.8 — out of structure there is no progression to run. Off-script, the
 * quarterback looks at whoever he can find, which is what this (the engine's
 * pre-progression behaviour) describes, and is correct ONLY here.
 */
function nextReadable(
  tracks: readonly ReceiverTrack[],
  readOrder: readonly PlayerId[],
  pointer: number,
): ProgressionStep | undefined {
  if (readOrder.length === 0) return undefined;
  for (let i = 0; i < readOrder.length; i++) {
    const index = (pointer + i) % readOrder.length;
    const id = readOrder[index];
    const track = tracks.find((t) => t.assignment.receiver === id);
    if (track !== undefined && track.baseOpenness !== undefined) {
      return { track, progressionIndex: index, nextPointer: (index + 1) % readOrder.length };
    }
  }
  return undefined;
}

/** ADR-089 M.25 R74: `PLAY_START.offense.window`, the block's switches as this play runs them. */
function windowPayload(window: WindowTunables, lineToGain: number): ThrowingWindowPayload {
  const { read, contest, sticks } = window;
  return {
    readTerm: read.windowTerm,
    ...(contest.windowTerm ? { contestTightLine: contest.tightLine } : {}),
    ...(sticks.on ? { sticks: { lineToGain, perYard: sticks.perYard, cap: sticks.cap } } : {}),
  };
}

/**
 * §8.1's checkdown: the shortest route on the field that has actually declared.
 * Ties break on read order so the choice is deterministic without a die.
 */
function checkdownTrack(
  tracks: readonly ReceiverTrack[],
  readOrder: readonly PlayerId[],
): ReceiverTrack | undefined {
  let best: ReceiverTrack | undefined;
  for (const id of readOrder) {
    const track = tracks.find((t) => t.assignment.receiver === id);
    if (track === undefined || track.baseOpenness === undefined) continue;
    if (best === undefined || track.assignment.airYards < best.assignment.airYards) best = track;
  }
  return best;
}

/**
 * The line battle as §5's pre-snap phase left it.
 *
 * THIS FUNCTION NO LONGER THROWS. It used to raise `UnsupportedPlayCallError`
 * for a rusher no `ProtectionAssignment` named — the honest refusal of a
 * mechanic that did not exist — and that refusal is what forced every caller to
 * build blocking against the actual defensive card (`CALIBRATION-BACKLOG.md`
 * entry 21). §7.4 now answers the question the exception was standing in for:
 * he is picked up, he is slid to, or he is a free runner with an ETA.
 */
function buildMatchups(
  plans: readonly RushPlan[],
  labelThreat: ThreatLabeller | undefined,
  late: LateBlockBuild | undefined,
): RushMatchup[] {
  return plans.map((plan): RushMatchup => {
    // ADR-089 step 3 (E4): a touched man the reading keeps off the free-run clock is blocked late.
    const free = plan.free;
    const toucher = free?.toucher;
    if (late === undefined || free === undefined || toucher === undefined || free.onClock === true) {
      return untouchedMatchup(plan, labelThreat);
    }
    if (free.touchMargin === undefined || free.origin === "UNBLOCKED") {
      throw new Error(`@ff/engine: ${String(plan.rusher.bio.id)}'s late block has no touching CHECK`);
    }
    return {
      rusher: plan.rusher,
      blocker: undefined,
      move: plan.move,
      alignment: plan.alignment,
      side: plan.side,
      gap: plan.gap,
      pressure: 0,
      previousBand: undefined,
      rep: undefined,
      threat: undefined,
      announcedArrival: false,
      consecutiveContains: 0,
      late: {
        toucher: late.player(toucher),
        m: lateRepMargin(free.touchMargin),
        touchRollRef: free.rollRef,
        origin: free.origin,
        band: free.band,
        side: free.side,
        engageTick: lateEngageTickOf(late.tunables, late.lateBlock),
      },
    };
  });
}

/**
 * ADR-089 step 9: who helps on whom at the snap. The protection as run is every offensive lineman on the
 * snap picture, plus every other man in the card's pairings or the pool as run. Its spares are the pool's
 * men who were given no rusher and contested no pickup, then the linemen neither list names. Who is on the
 * field and where he stands are the snap picture's, so a play without one is refused.
 */
function helpAtSnap(a: {
  readonly help: ProtectionHelpTunables;
  readonly calls: PlayCalls;
  readonly pool: readonly PlayerId[];
  readonly pickups: RushPlans;
  readonly matchups: readonly RushMatchup[];
  readonly player: (id: PlayerId) => PlayerState;
}): readonly Help[] {
  const snap = a.calls.snap;
  if (snap === undefined) {
    throw new PocketRulesError("the protection block (pocket.protection) on a play with no snap picture (PlayCalls.snap)");
  }
  const listed = new Set<PlayerId>([...a.calls.offense.protection.map((p) => p.blocker), ...a.pool]);
  const unlisted = snap.offense.map((s) => s.player).filter((id) => !listed.has(id) && isLineman(a.player(id).bio.position));
  if (!helpApplies(a.help, listed.size + unlisted.length)) return [];
  const xOf = (side: readonly { readonly player: PlayerId; readonly x: number }[], id: PlayerId): number => {
    const spot = side.find((s) => s.player === id);
    if (spot === undefined) throw new PocketRulesError(`the protection block: ${String(id)} is not on the snap picture`);
    return spot.x;
  };
  const used = new Set<PlayerId>([
    ...a.pickups.plans.flatMap((p) => (p.blocker === undefined ? [] : [p.blocker.bio.id])),
    // A lost pickup's man: the first actor of its CHECK.
    ...a.pickups.checks.map((c) => c.actors[0] as PlayerId),
  ]);
  const spares = [...a.pool.filter((id) => !used.has(id)), ...unlisted]
    .map((id) => ({ id, position: a.player(id).bio.position, x: xOf(snap.offense, id) }));
  const rushers = a.matchups
    .filter((m) => m.blocker !== undefined)
    .map((m) => ({ id: m.rusher.bio.id, alignment: m.alignment, x: xOf(snap.defense, m.rusher.bio.id) }));
  return assignHelp(spares, rushers);
}

/** A matchup as every rule set before step 3 builds it: blocked, or a free runner travelling from the snap. */
function untouchedMatchup(plan: RushPlan, labelThreat: ThreatLabeller | undefined): RushMatchup {
  return {
    rusher: plan.rusher,
    blocker: plan.blocker,
    move: plan.move,
    alignment: plan.alignment,
    side: plan.side,
    gap: plan.gap,
    pressure: 0,
    previousBand: undefined,
    rep: undefined,
    threat: freeRunnerThreat(plan, labelThreat),
    announcedArrival: false,
    consecutiveContains: 0,
  };
}

/**
 * Each route, and how the defence is playing it.
 *
 * The precedence is what makes mixed coverage work: a man assignment naming this
 * receiver wins, because somebody is on him personally. Otherwise the route
 * breaks into a cell of the §3 grid, and whoever is responsible for that cell
 * plays it. Nobody responsible for the cell means nobody is there — which is a
 * hole in the zone, not a modelling gap.
 */
function buildReceiverTracks(
  tunables: Tunables,
  state: MatchGameState,
  calls: PlayCalls,
  /** The routes ACTUALLY RUN — §5.3 may have converted some of them. */
  routes: readonly RouteAssignment[],
): ReceiverTrack[] {
  return routes.map((assignment) => {
    const zone = routeZone(tunables, assignment);
    const coverage = trackCoverageFor(tunables, state, calls.defense.assignments, assignment, zone);

    return {
      assignment,
      receiver: requirePlayer(state, assignment.receiver),
      coverage,
      zone,
      // §9.1's jam is a man-coverage technique; a zone defender is not standing
      // on the line waiting to put hands on somebody who may not come to him.
      pressed: coverage.kind === "MAN" && coverage.technique === "PRESS",
      settled: false,
      jamDelaySeconds: 0,
      readySeconds: routeReadySeconds(tunables, assignment.depthClass, 0),
      releaseReceiverMod: undefined,
      releaseDefenderMod: undefined,
      baseOpenness: undefined,
      contestPosition: "EVEN",
      lastPhase: undefined,
      lastOpenness: undefined,
      lastRead: undefined,
      reachedInProgression: false,
      scrambleBaseOpenness: undefined,
      belief: undefined,
    };
  });
}

/**
 * How one route is covered under a given list of assignments: a man assignment naming
 * him wins; otherwise whoever owns the cell he breaks into; otherwise nobody. Taken
 * out of `buildReceiverTracks` so the SHOWN coverage (ADR-068) is worked out by exactly
 * the precedence the played coverage is, rather than by a second copy of it.
 */
function trackCoverageFor(
  tunables: Tunables,
  state: MatchGameState,
  assignments: readonly CoverageAssignment[],
  route: RouteAssignment,
  zone: FieldZone,
): TrackCoverage {
  const manned = assignments.find((a) => a.kind === "MAN" && a.covers === route.receiver);
  if (manned !== undefined && manned.kind === "MAN") {
    return { kind: "MAN", defender: requirePlayer(state, manned.defender), technique: manned.technique };
  }
  const zoned = zoneDefenderFor(tunables, assignments, zone);
  return { kind: "ZONE", defender: zoned === undefined ? undefined : requirePlayer(state, zoned.defender) };
}

/**
 * ADR-070 §3 — what a quarterback expects of one route under one coverage before the snap:
 * the band a rep would land in at the middle of the die, by the same tables the snap
 * resolves with. Nobody there is the hole the engine already values
 * (`zoneCoverage.uncoveredOpenness`, on the settled curve), exactly as step 1 valued it.
 *
 * NO DIE. The expectation is a fact about the look and the two men's ratings, so it needs
 * no roll and publishes none; what is published is the misread modifier it produces.
 */
interface CoverageBelief {
  /** What the look put on him. Names the misread, so the stream says which lie it was. */
  readonly shown: "NOBODY" | "MAN" | "ZONE";
  readonly openness: number;
  readonly contestPosition: ContestPosition;
  readonly settled: boolean;
}

function typicalOutcome(tunables: Tunables, receiver: PlayerState, coverage: TrackCoverage): CoverageBelief {
  if (coverage.defender === undefined) {
    return {
      shown: "NOBODY",
      openness: tunables.zoneCoverage.uncoveredOpenness,
      contestPosition: tunables.zoneCoverage.uncoveredContestPosition,
      settled: true,
    };
  }
  if (coverage.kind === "MAN") {
    const rep = typicalManCoverage(tunables, receiver, coverage.defender);
    return { shown: "MAN", openness: rep.openness, contestPosition: rep.contestPosition, settled: false };
  }
  const rep = typicalZoneCoverage(tunables, receiver, coverage.defender);
  return { shown: "ZONE", openness: rep.openness, contestPosition: rep.contestPosition, settled: rep.settled };
}

/** The receivers a look lies about, each keyed by receiver id. */
interface CoverageLies {
  /** Shown more open than he is played: he looks better than he is. */
  readonly traps: ReadonlySet<string>;
  /** Shown more covered than he is played: he looks worse than he is. */
  readonly hidden: ReadonlySet<string>;
  /** What the look makes the quarterback expect, for every receiver in either set. */
  readonly beliefs: ReadonlyMap<string, CoverageBelief>;
}

const NO_LIES: CoverageLies = { traps: new Set(), hidden: new Set(), beliefs: new Map() };

/**
 * ADR-070 §3 — a receiver the look lies about is one whose SHOWN coverage has a different
 * typical outcome from his PLAYED coverage. Above it, a trap: ADR-068 step 1's case, a
 * receiver shown nobody and played somebody, is one (nobody is the highest expectation
 * there is). Below it, a hidden man: shown covered, open, or covered by a weaker man than
 * the look put on him. Equal expectations are no lie, whatever moved — the same man shown
 * in another zone expects the same rep.
 *
 * Empty whenever `shownAssignments` IS `assignments` (every undisguised card), without
 * comparing anything: the same list cannot produce two coverages.
 */
function coverageLies(
  tunables: Tunables,
  state: MatchGameState,
  calls: PlayCalls,
  tracks: readonly ReceiverTrack[],
): CoverageLies {
  if (calls.defense.shownAssignments === calls.defense.assignments) return NO_LIES;
  const traps = new Set<string>();
  const hidden = new Set<string>();
  const beliefs = new Map<string, CoverageBelief>();
  for (const track of tracks) {
    const shown = trackCoverageFor(tunables, state, calls.defense.shownAssignments, track.assignment, track.zone);
    const belief = typicalOutcome(tunables, track.receiver, shown);
    const truth = typicalOutcome(tunables, track.receiver, track.coverage);
    if (belief.openness === truth.openness) continue;
    const id = String(track.assignment.receiver);
    (belief.openness > truth.openness ? traps : hidden).add(id);
    beliefs.set(id, belief);
  }
  return { traps, hidden, beliefs };
}

const NO_DECISIONS: ReadonlySet<PreSnapDecision> = new Set();

/**
 * What the coverage read wants done to the progression, as ADR-072 §1's decisions: WORK_TO brings
 * a man he reads as open to the front, WORK_AWAY sends a man he reads as covered to the back.
 * SEEING THROUGH the look, the hidden men are the open ones and the traps the covered ones; FOOLED,
 * the reverse. A decision is wanted only when it would move somebody — hot conversions never move
 * (see below) — and any other band wants nothing.
 */
function decisionsWanted(
  lies: CoverageLies,
  read: CoverageReadOutcome | undefined,
  hot: ReadonlySet<string>,
): ReadonlySet<PreSnapDecision> {
  if (read === undefined || lies.beliefs.size === 0 || (!read.seesThrough && !read.fooled)) return NO_DECISIONS;
  const traps = [...lies.traps].filter((id) => !hot.has(id)).length;
  const hidden = [...lies.hidden].filter((id) => !hot.has(id)).length;
  const [toFront, toBack] = read.seesThrough ? [hidden, traps] : [traps, hidden];
  const wanted = new Set<PreSnapDecision>();
  if (toFront > 0) wanted.add("WORK_TO");
  if (toBack > 0) wanted.add("WORK_AWAY");
  return wanted;
}

/**
 * The coverage read's one decision lever (ADR-068 step 1, generalized by ADR-070 §3), as far as
 * the leash lets him pull it (ADR-072): where the receivers the look lies about go in the
 * progression. FOOLED, he believes the look: the traps lead (the shown hole is the best thing on
 * the field) and the hidden men go last (they look smothered). SEEING THROUGH it, the reverse: the
 * hidden men lead and the traps are dead routes, read last. Hot conversions keep the front either
 * way — they answer a pictured pressure, which is a separate read with a separate consequence. Any
 * other band leaves the order as called.
 *
 * `made` is what the leash let him do: WORK_TO moves the men his read likes to the front, and
 * WORK_AWAY the men it gives up on to the back; a man whose move was not made keeps his called
 * place. With both made this is the reorder exactly as it was before the leash.
 *
 * With no hidden man this is step 1's reorder exactly, because hot conversions already lead the
 * called order whenever `presnap.hotRoute.movesToFrontOfProgression` is on.
 */
function reorderForCoverageRead(
  order: readonly PlayerId[],
  lies: CoverageLies,
  read: CoverageReadOutcome | undefined,
  hot: ReadonlySet<string>,
  made: ReadonlySet<PreSnapDecision>,
): readonly PlayerId[] {
  if (read === undefined || lies.beliefs.size === 0) return order;
  // Neither band, or held to the call: the order as called, exactly, whatever the hot-route
  // tunable says about the front of it.
  if ((!read.seesThrough && !read.fooled) || made.size === 0) return order;
  const never = (_: PlayerId): boolean => false;
  const isHot = (id: PlayerId): boolean => hot.has(String(id));
  const isTrap = (id: PlayerId): boolean => lies.traps.has(String(id)) && !isHot(id);
  const isHidden = (id: PlayerId): boolean => lies.hidden.has(String(id)) && !isHot(id);
  const [liked, givenUp] = read.seesThrough ? [isHidden, isTrap] : [isTrap, isHidden];
  const toFront = made.has("WORK_TO") ? liked : never;
  const toBack = made.has("WORK_AWAY") ? givenUp : never;
  const isRest = (id: PlayerId): boolean => !isHot(id) && !toFront(id) && !toBack(id);
  return [...order.filter(isHot), ...order.filter(toFront), ...order.filter(isRest), ...order.filter(toBack)];
}

/** The misread's name, by what the look put on him. Step 1's is kept verbatim. */
const COVERAGE_MISREAD_SOURCE: Readonly<Record<CoverageBelief["shown"], string>> = {
  NOBODY: "Coverage misread: the shown look had nobody on him (ADR-068)",
  MAN: "Coverage misread: the shown look had a man on him (ADR-070)",
  ZONE: "Coverage misread: the shown look had a zone defender on him (ADR-070)",
};

/**
 * What believing the shown coverage does to one §8.3 read (ADR-068 step 1, generalized by
 * ADR-070 §3): he sees what the look led him to expect. The size of the lie is the
 * believed openness minus the real one, both on the curves the engine already runs —
 * POSITIVE for a trap, NEGATIVE for a hidden man — so it is the difference between two
 * quantities the engine computes, not a constant chosen for it.
 *
 * A NAMED MODIFIER ON THE READ, NOT A SUBSTITUTED INPUT. `QB_READ` publishes the real
 * openness as `actual` and the misread as a line in the roll, so the stream says both
 * what was there and why he saw something else; feeding the belief in as the input
 * would publish it as the truth.
 */
function coverageMisreadModifier(
  tunables: Tunables,
  track: ReceiverTrack,
  tick: number,
  scramble: ScrambleState | undefined,
): RollModifier | undefined {
  const belief = track.belief;
  if (belief === undefined || scramble !== undefined || track.baseOpenness === undefined) return undefined;
  const believed: ReceiverTrack = {
    ...track,
    baseOpenness: belief.openness,
    contestPosition: belief.contestPosition,
    settled: belief.settled,
  };
  const delta = readOpenness(tunables, believed, tick, scramble) - readOpenness(tunables, track, tick, scramble);
  return flatModifier(COVERAGE_MISREAD_SOURCE[belief.shown], delta);
}

/**
 * Everyone on the field, and the §3 cell they are standing in, for §12.3's
 * eligibility. This is the point where the field model's limits are most
 * visible: receivers are at their break cell, man defenders wherever the man
 * they are covering is, zone defenders in their stated cell, and everyone in
 * protection in the backfield. Nobody moves and nobody has a path.
 *
 * The quarterback is deliberately absent. A passer recovering his own tipped
 * ball is legal in some circumstances and not in others, and that is a rules
 * question the engine has no business answering to spend one modifier.
 */
export function buildRecoverySpots(
  tunables: Tunables,
  state: MatchGameState,
  calls: PlayCalls,
  tracks: readonly ReceiverTrack[],
): RecoverySpot[] {
  const spots: RecoverySpot[] = [];
  const seen = new Set<string>();
  const add = (spot: RecoverySpot): void => {
    const key = String(spot.player.bio.id);
    if (seen.has(key)) return;
    seen.add(key);
    spots.push(spot);
  };

  for (const track of tracks) {
    add({ player: track.receiver, side: "OFFENSE", zone: track.zone, engagedInBlock: false });
    const defender = coverageDefender(track);
    if (defender !== undefined) {
      add({ player: defender, side: "DEFENSE", zone: track.zone, engagedInBlock: false });
    }
  }
  for (const assignment of calls.defense.assignments) {
    if (assignment.kind !== "ZONE") continue;
    add({
      player: requirePlayer(state, assignment.defender),
      side: "DEFENSE",
      zone: assignment.zone,
      engagedInBlock: false,
    });
  }
  const backfield = backfieldZone(tunables);
  for (const protection of calls.offense.protection) {
    add({ player: requirePlayer(state, protection.blocker), side: "OFFENSE", zone: backfield, engagedInBlock: true });
  }
  // §7.4 — a back who stayed in to scan, or a check-release man the line kept in
  // (ADR-073, through the effective call), is in protection whether or not he
  // ended up with anybody to block. He is in the backfield and he is not in a route.
  for (const id of calls.offense.protectionScheme?.available ?? []) {
    add({ player: requirePlayer(state, id), side: "OFFENSE", zone: backfield, engagedInBlock: true });
  }
  for (const rush of calls.defense.rush) {
    add({ player: requirePlayer(state, rush.rusher), side: "DEFENSE", zone: backfield, engagedInBlock: true });
  }
  return spots;
}

/** Air yards credited to an offensive recovery: his own route, or none. */
function airYardsFor(tracks: readonly ReceiverTrack[], id: PlayerId): number {
  return tracks.find((t) => t.assignment.receiver === id)?.assignment.airYards ?? 0;
}

/** What the defence played, derived from the assignments (never declared). */
function coverageShellFor(calls: PlayCalls): CoverageShell {
  const man = calls.defense.assignments.some((a) => a.kind === "MAN");
  const zone = calls.defense.assignments.some((a) => a.kind === "ZONE");
  if (man && zone) return "MIXED";
  if (man) return "MAN";
  if (zone) return "ZONE";
  return "NONE";
}

/*
 * The possession / down / distance / spot transition used to live here as
 * `applyOutcome`, with a second copy in `runPlay.ts`. Both are gone: there is
 * exactly one owner, `sim/outcome.ts` (FANTASY-GATE-PHASE1 §3.11).
 */
