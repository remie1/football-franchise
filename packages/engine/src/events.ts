/**
 * The play's event log. The engine says nothing except through this object:
 * no console output, no side channels. Debug text, calibration and the UI all
 * read the same envelopes.
 */
import type {
  AttrId,
  CalendarStamp,
  CarryType,
  CheckKind,
  FoulKind,
  FoulTiming,
  GameId,
  MatchEvent,
  MatchEventEnvelope,
  PlayId,
  PlayerId,
  QbDecisionChoice,
  QbHitPhase as ContractsQbHitPhase,
  ResultTier,
  RollDetail,
  RoutePhase,
  RunSide,
  RushAlignment,
  RushApproach,
  RushThreatState,
  TeamId,
  ThreatOrigin,
  ThrowawayCause,
  ThrowType,
} from "@ff/contracts";
import type { PocketStatusRung } from "./resolve/pocket.js";
import type { ContestBand, DodgeBand } from "./resolve/contact.js";
import type { AtTheLineRecord, ContestPosition, PassPlayStartPayload, RunPlayStartPayload } from "./types.js";

/**
 * ADR-036 — the recovery state of a deflected ball, as ONE value.
 *
 * The contracts payload spells this as a discriminated union so that a dead ball
 * cannot carry a threshold. This is the same union at the producer's end: it is
 * what `tippedBall` accepts, and spreading it into the payload is what makes the
 * absence structural. Nothing here restates a value — it restates a SHAPE, and
 * the restatement is load-bearing in one direction only: if contracts changes,
 * `tippedBall`'s `this.push` stops compiling, because the payload it assembles
 * from this union must satisfy `MatchEvent`'s.
 *
 * Deliberately not `Pick<>` off the contracts payload: the payload is an
 * intersection of a common half with the union, so `Pick` would flatten the
 * correlation between `recoverable` and `finalTargetNumber` back into
 * `boolean × (number | undefined)` — precisely the reading ADR-036 removed.
 */
export type TippedBallRecovery =
  | { readonly recoverable: true; readonly finalTargetNumber: number }
  | { readonly recoverable: false };

export interface CheckEmission {
  /**
   * Every kind but the officials' two (ADR-093 F4), whose CHECK names the CHECK it judges (`rollRef`): a
   * `penalty_check`, or, for a foul a decision commits, that decision's `pocket_movement` CHECK (ADR-089
   * P23); and states its chance; theirs is `OfficialsCheckEmission` below (ADR-093 step 1).
   */
  readonly checkKind: Exclude<CheckKind, "official_sees" | "phantom_flag">;
  readonly actors: readonly PlayerId[];
  readonly roll: RollDetail;
  readonly target?: number;
  readonly opposedRoll?: RollDetail;
  readonly tier: ResultTier;
  /**
   * ADR-011 — the design doc's own result-band label, present whenever the
   * resolution HAS a band table ("RUSHER_WINS_REP", "HOLE_OPEN", "GOOD").
   *
   * `tier` is the generic 9-tier ladder; the band is the vocabulary §6-§14, the
   * §17 printout and every calibration metric actually speak, and it is the
   * thing four downstream modifiers key on. Absent means the resolution rolled
   * against a bare target with no band table behind it (`pursuit_angle`,
   * `rb_vision`, `passing_lane`, `second_level_climb`, `zone_read_qb`,
   * `deflection_recovery`) — never "the band was not worth carrying".
   */
  readonly band?: string;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
  /**
   * ADR-059 — the `RollDetail.rngLabel` of a PRIOR roll in the SAME play this
   * check derives from. Under `legacy` the one producer is `pass_rush_tick`, pointing at the
   * `pass_rush_rep` CHECK whose latent margin it jitters around. ADR-089 step 1 (`pocket-1`
   * only) adds `pass_rush_beat`, pointing at the rep whose block it times; shape S's dieless
   * tick (`BeatTickEmission`) points at the beat instead. Mirrors the
   * contracts field of the same name (`events.ts`'s `CHECK.payload.rollRef`)
   * exactly, so `checkPayload` below is a pass-through, not a translation.
   */
  readonly rollRef?: string;
}

/**
 * ADR-089 P3 — a `pass_rush_tick` that draws no die: shape S of the block clock (`pocket-1`
 * only, never `legacy`). Its margin, tier and band are set by the block's breaking time, drawn
 * once on the `pass_rush_beat` CHECK its `rollRef` names, so it carries no `roll` and no
 * `opposedRoll` and its `rollRef` is required. An engine-internal shape of its own rather than a
 * `CheckEmission` union, so the resolvers that read `.check.roll` keep a required roll
 * (`resolve/beatClock.ts`'s `resolveBeatTick` is its one producer).
 */
export type BeatTickEmission = Omit<CheckEmission, "checkKind" | "roll" | "opposedRoll"> & {
  readonly checkKind: "pass_rush_tick";
  readonly rollRef: string;
};

/**
 * ADR-093 F4: the officials' two rolls, `official_sees` on a foul and `phantom_flag` on a near-foul.
 * Each is one bare d100 against the chance that the foul's visibility, the crew's lean and the
 * situation set (`officials/officials.ts`). It is written on every foul and every near-foul, whatever
 * its target (ADR-093 §5.1). It names the CHECK it judges (`rollRef`): a `penalty_check`, or, for a
 * foul a decision commits, that decision's `pocket_movement` CHECK (ADR-089 P23); and it states its
 * chance (`target`). It is never opposed or banded, and it tests no rating.
 */
export interface OfficialsCheckEmission {
  readonly checkKind: "official_sees" | "phantom_flag";
  readonly actors: readonly [PlayerId];
  readonly roll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: readonly [];
  readonly rollRef: string;
}

/** ADR-089 P4 — the approach a `RUSH_THREAT` may carry: never BLOCKED, by type. */
export type ThreatApproach = Exclude<RushApproach, "BLOCKED">;

/**
 * ADR-089 P5: how far he had to come and how fast he came, as a `RUSH_THREAT` carries them: both
 * or neither, so the pair is one argument and a threat with half of it cannot be published.
 */
export interface ThreatGeometry {
  readonly distanceYards: number;
  readonly closingSpeed: number;
}

/**
 * ADR-089 step 4: WHAT CONTACT AND THE MOTION WRITE (petitions P6, P7 and P8, in contracts since
 * the owner's yes of 2026-11-07): an `arrival_contest` CHECK (P6), a `QB_HIT` (P7) and
 * `THROW.payload.releaseSeconds` (P8). Before the lift the engine named each in its own stand-in
 * types and refused to write them; they are now the contracts types, and `arrivalContest`, `qbHit`
 * and `throwBall`'s `releaseSeconds` push them onto the stream. Only rules carrying a step-4 block
 * (`pocket.contact` or `throwExec.motion`, `pocket-1` from `pocket-1.s4`) reach any of them.
 */

/** The CHECK kind P6 added: a rusher reaching the quarterback with the ball in his hand. */
export const ARRIVAL_CONTEST_KIND = "arrival_contest" as const satisfies CheckKind;

/**
 * An `arrival_contest` CHECK as P6 writes it. `actors` are the rusher, then the quarterback. On
 * `:contest`, `roll` is the rusher's d100 plus his reads and `opposedRoll` the quarterback's; `margin`
 * is the first total minus the second and `target` the boundary b. On `:contest2`, one d100 against
 * `target` (15), no `opposedRoll`, `margin` the roll's total minus the target, `testsAttrs` empty.
 * `tier` is the result ladder's tier of the margin, as for every other opposed CHECK.
 */
export interface ArrivalContestEmission {
  readonly checkKind: typeof ARRIVAL_CONTEST_KIND;
  readonly actors: readonly [PlayerId, PlayerId];
  readonly roll: RollDetail;
  readonly opposedRoll?: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band: ContestBand;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
}

/**
 * ADR-089 step 7 (plan §2.4; P15): a SIDESTEP's `arrival_contest` CHECK on `:dodge`. `actors` are the
 * rusher, then the quarterback; `roll` is the rusher's d100 plus agility/5 on
 * `.../rush/t<tick>/<rusherId>:dodge`, `opposedRoll` the quarterback's d100 plus agility/5 and
 * awareness/5 on `.../rush/t<tick>/<quarterbackId>:dodge:<rusherId>`; `margin` is the first total minus
 * the second and `target` the boundary b; `band` RUSHER_CONNECTS at b or more, else QB_DODGES. An
 * existing kind on an existing type, so it goes on the stream; only a sidestep leaf draws one, and
 * `sim/pocketRules.ts` refuses that leaf while P15 is out (its `QB_DECISION` SIDESTEP is the stand-in).
 */
export interface DodgeContestEmission {
  readonly checkKind: typeof ARRIVAL_CONTEST_KIND;
  readonly actors: readonly [PlayerId, PlayerId];
  readonly roll: RollDetail;
  readonly opposedRoll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band: DodgeBand;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
}

/** The contracts CHECK payload. */
export type CheckPayload = Extract<MatchEvent, { type: "CHECK" }>["payload"];

/**
 * The CHECK payload an `ArrivalContestEmission` (or a dodge's, step 7) is, in `checkPayload`'s key
 * order for a CHECK with a roll (`checkKind`, `actors`, `roll`, `tier`, `margin`, `testsAttrs`,
 * `target`, `opposedRoll`, `band`); no `rollRef` (a contact derives from no earlier roll).
 */
export function arrivalContestPayload(c: ArrivalContestEmission | DodgeContestEmission): CheckPayload {
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    target: c.target,
    ...(c.opposedRoll === undefined ? {} : { opposedRoll: c.opposedRoll }),
    band: c.band,
  };
}

/**
 * P7's `QbHitPhase`: the ball went on his arrival tick, inside the motion, the quarterback broke
 * free (QB_SHEDS), or the rusher won the contest (RUSHER_SACKS, the play his sack; contracts-guardian
 * G-6). A sack with no `arrival_contest` (rules without the contact block) carries no `QB_HIT`.
 */
export type QbHitPhase = ContractsQbHitPhase;

/**
 * A `QB_HIT` payload as P7 writes it, in its key order. `rollRef` is the `arrival_contest` CHECK
 * behind a SHED or a SACK (absent on ARRIVAL and THROWING); `approach`, `from` and `seen` are on
 * every hit under `pocket-1` (`seen` true on every hit without ADR-089 step 7's sight (a registration
 * that rolls, LOOKS or ONE_ROLL), except a blocked catcher he had not registered under step 6's
 * `caughtSeen` UNSEEN_IF_UNREGISTERED (P21; only a tree with no sight block carries it); under it,
 * false for any man he had not registered, plan §2.2: a live man by his registration, a blocked
 * catcher by that leaf, which the sight holds to UNSEEN_IF_UNREGISTERED (ruling G); under the one
 * roll that live clause is P21r's,
 * "sight by looks or the one roll", and waits on it, ruling F). `contactSeconds` is D21's contact time, seconds
 * from the snap (`sim/contactBook.ts`).
 */
export type QbHitRecord = Extract<MatchEvent, { type: "QB_HIT" }>["payload"];

/**
 * ADR-089 step 6: WHAT THE OUTS WRITE (petitions P9, P10, P11 and P12, in contracts since the
 * owner's yes of 2026-11-28): the `OUT_OF_POCKET` throwaway cause (P9),
 * `THROWAWAY.payload.outsideTackleBox` (P10), `QB_DECISION.payload.direction` (P11) and the
 * `scramble_drill` CHECK (P12). Before the lift the engine named each in its own stand-in types and
 * refused to write them; they are now the contracts types, and `throwaway`, `qbDecision` and
 * `scrambleDrill` push them onto the stream, in the key order the petitions write them. Only rules
 * carrying `pocket.outs` (`pocket-1` from `pocket-1.s6`) reach any of them. P20 and P21 are doc
 * lines on `QB_HIT` (a type the stream already carries), so they are gated in `sim/pocketRules.ts`
 * alone.
 */

/** The CHECK kind P12 added: the scramble drill's fresh rep. */
export const SCRAMBLE_DRILL_KIND = "scramble_drill" as const satisfies CheckKind;

/**
 * A `scramble_drill` CHECK as P12 writes it. `actors` are the receiver, then the defender; `roll` is
 * the receiver's d100 plus his side of his route's own rep (no release carry-over), on
 * `.../movement/t<tick>:drill:<receiverId>`; no `opposedRoll`: the defender's side is set with no
 * die and stated as `target`; `margin` is `roll.total` minus `target` and `tier` its tier; `band` is
 * where the defender stands after the drill; `rollRef` names the escape's `scramble` CHECK;
 * `testsAttrs` lists the ratings read on both sides.
 */
export interface ScrambleDrillEmission {
  readonly checkKind: typeof SCRAMBLE_DRILL_KIND;
  readonly actors: readonly [PlayerId, PlayerId];
  readonly roll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band: ContestPosition;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
  readonly rollRef: string;
}

/**
 * The CHECK payload a `ScrambleDrillEmission` is, in `checkPayload`'s key order for a CHECK with a
 * roll (`checkKind`, `actors`, `roll`, `tier`, `margin`, `testsAttrs`, `target`, `band`, `rollRef`).
 */
export function scrambleDrillPayload(c: ScrambleDrillEmission): CheckPayload {
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    target: c.target,
    band: c.band,
    rollRef: c.rollRef,
  };
}

/**
 * ADR-089 step 7: WHAT SIGHT AND FEEL WILL WRITE, BEFORE PETITIONS P13, P14, P15 AND P22 ARE LIFTED
 * (step-7 plan §1.3, §10.1 item 5; `petitions.md` §2.1 to §2.3 and §3.1).
 *
 * Contracts has the `pocket_sense` CheckKind (P13) and the `SLIDE_POCKET` (P14) and `SIDESTEP` (P15)
 * choices since 3dfccc1, and the `pocket_feel` and `box_feel` kinds (P22) since 995805a, but until the lift the
 * engine names each in its own types below, in the petitions' words and the key order `checkPayload` writes, and `PlayEventLog`
 * refuses to put any of them on a stream: `pocketSense`, `pocketFeel`, `boxFeel`, and `qbDecision`
 * with either choice, throw a `PetitionNotInContractsError` while the log has no `Step7Recorder`.
 * `sim/pocketRules.ts` refuses every leaf that would write one before the first die while its
 * petition is out (`step7Gate`), so no game reaches them. A test hands a recorder to the engine-internal entry
 * `simulatePassPlayWith` (`sim/passPlay.ts`, never in the barrel) with its own granted petitions; the
 * recorder receives what the stream will carry, and where. At the lift each stand-in gives way to the
 * contracts type of the same shape, each method becomes a `push` of the same payload, and the
 * recorder goes, as step 6's did (`642d4ee`, then the lift `3ae42a2`); `PresnapEmission.kind`
 * excludes the three kinds since 3dfccc1 and 995805a, the petitions' forced edits. P21, P23 and P24 are doc lines on
 * types the stream already carries, so they are gated in `sim/pocketRules.ts` alone.
 */

/** The CHECK kind P13 adds: one look. The lift: `satisfies CheckKind`. */
export const POCKET_SENSE_KIND = "pocket_sense";
/** The CHECK kind P22 adds for his guess of a registered rusher's time. The lift: `satisfies CheckKind`. */
export const POCKET_FEEL_KIND = "pocket_feel";
/** The CHECK kind P22 adds for his feel for the tackle box (contracts-guardian's c6: two kinds, not one). The lift: `satisfies CheckKind`. */
export const BOX_FEEL_KIND = "box_feel";

/** P13's and P22's `CheckKind`: the kinds before step 7 and the three step 7 adds. The lift: contracts' `CheckKind`. */
export type CheckKindS7 = CheckKind | typeof POCKET_SENSE_KIND | typeof POCKET_FEEL_KIND | typeof BOX_FEEL_KIND;

/**
 * P14's and P15's `QbDecisionChoice`: the six before step 7, `SLIDE_POCKET` (he slides the pocket, his own call,
 * once a play in all; its side always `QB_DECISION.direction`, which the engine's tests hold, not the
 * type) and `SIDESTEP` (he tries to make a registered rusher miss, once a play, decided by the
 * `arrival_contest` CHECK on `:dodge` that follows it). Not `SLIDE`, the play cards' slide
 * protection, and no FIGHT, which is published as HOLD. The lift: contracts' `QbDecisionChoice`.
 */
export type QbDecisionChoiceS7 = QbDecisionChoice | "SLIDE_POCKET" | "SIDESTEP";

/** The choices P14 and P15 add, the ones the log keeps off the stream until the lift. */
export type Step7Choice = "SLIDE_POCKET" | "SIDESTEP";

/**
 * P13's bands: a look registers him EARLY (more than half a second left) or LATE, or it is MISSED. NEVER is no
 * band (`QB_HIT.seen` false). Under ONE_ROLL the band is its margin's alone, in P13r's words, which it waits on
 * (ruling F): EARLY at 0 or more, LATE from -30 to -1, MISSED below.
 */
export type PocketSenseBand = "EARLY" | "LATE" | "MISSED";
/** P22's bands for his guess: LONG (he thinks he has more time than he has), SHORT, or EXACT. */
export type PocketFeelBand = "LONG" | "SHORT" | "EXACT";
/** P22's bands for his feel for the box: OUTSIDE (a wrong feel, his true spot there inside) or INSIDE. */
export type BoxFeelBand = "OUTSIDE" | "INSIDE";

/**
 * A `pocket_sense` CHECK as P13 writes it: one look, on `.../sight/t<tick>/<rusherId>:sense` (or
 * `:return` for a man who came round behind him). `actors` are the quarterback, then the rusher;
 * `roll` is his d100 plus his awareness, the pocketAwareness trait, the from term and the closeness
 * term; `target` the league's one sight target; `margin` is `roll.total` minus `target` and `tier`
 * its tier; `band` decides; `testsAttrs` [awareness]; no `opposedRoll` and no `rollRef`. Under ONE_ROLL it
 * is one roll a threat, at the one roll's own target, with no closeness term: P13r's words, which it
 * waits on (ruling F).
 */
export interface PocketSenseEmission {
  readonly checkKind: typeof POCKET_SENSE_KIND;
  readonly actors: readonly [PlayerId, PlayerId];
  readonly roll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band: PocketSenseBand;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
}

/** The CHECK payload a `PocketSenseEmission` will be, in `checkPayload`'s key order for a CHECK with a roll. */
export interface PocketSensePayload {
  readonly checkKind: typeof POCKET_SENSE_KIND;
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly target: number;
  readonly band: PocketSenseBand;
}

export function pocketSensePayload(c: PocketSenseEmission): PocketSensePayload {
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    target: c.target,
    band: c.band,
  };
}

/**
 * A `pocket_feel` CHECK as P22 writes it: his guess of a registered rusher's time, once a play a
 * rusher, on `.../sight/t<tick>/<rusherId>:feel`. `actors` are the quarterback, then the rusher;
 * `roll` one d100 with no modifier; `margin` 100 times his miss, a whole number; `band` LONG, SHORT
 * or EXACT; `testsAttrs` [pocketFeel]; no `target` and no `opposedRoll`; `tier` carries no meaning,
 * `band` decides; `rollRef` the `pocket_sense` CHECK of the look that registered him, absent for a
 * bull rusher, registered with no look.
 */
export interface PocketFeelEmission {
  readonly checkKind: typeof POCKET_FEEL_KIND;
  readonly actors: readonly [PlayerId, PlayerId];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly band: PocketFeelBand;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
  readonly rollRef?: string;
}

/** The CHECK payload a `PocketFeelEmission` will be, in `checkPayload`'s key order, `rollRef` only when given. */
export interface PocketFeelPayload {
  readonly checkKind: typeof POCKET_FEEL_KIND;
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly band: PocketFeelBand;
  readonly rollRef?: string;
}

export function pocketFeelPayload(c: PocketFeelEmission): PocketFeelPayload {
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    band: c.band,
    ...(c.rollRef === undefined ? {} : { rollRef: c.rollRef }),
  };
}

/**
 * A `box_feel` CHECK as P22 writes it: his feel for the tackle box, at most once a play, on
 * `.../movement/t<tick>:box`, on the hemmed-in pick's tick before that pick. `actors` holds the
 * quarterback alone; `roll` one d100 with no modifier; `target` 100 times his wrong-feel chance;
 * `margin` is `roll.total` minus `target` and `tier` its tier; `band` OUTSIDE at a margin of 0 or
 * less, else INSIDE, and `band` decides; `testsAttrs` the rating the owner's tackle-box answer names
 * ([pocketFeel] under one rating, [awareness] under two judgments); no `opposedRoll` and no `rollRef`.
 */
export interface BoxFeelEmission {
  readonly checkKind: typeof BOX_FEEL_KIND;
  readonly actors: readonly [PlayerId];
  readonly roll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band: BoxFeelBand;
  readonly margin: number;
  readonly testsAttrs: readonly AttrId[];
}

/** The CHECK payload a `BoxFeelEmission` will be, in `checkPayload`'s key order for a CHECK with a roll. */
export interface BoxFeelPayload {
  readonly checkKind: typeof BOX_FEEL_KIND;
  readonly actors: PlayerId[];
  readonly roll: RollDetail;
  readonly tier: ResultTier;
  readonly margin: number;
  readonly testsAttrs: AttrId[];
  readonly target: number;
  readonly band: BoxFeelBand;
}

export function boxFeelPayload(c: BoxFeelEmission): BoxFeelPayload {
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    target: c.target,
    band: c.band,
  };
}

/** A `QB_DECISION` payload with a choice P14 or P15 adds, in the payload's key order (`choice`, `target`, `tier`, `direction`). */
export interface QbDecisionRecordS7 {
  readonly choice: Step7Choice;
  readonly target?: PlayerId;
  readonly tier?: ResultTier;
  readonly direction?: RunSide;
}

/**
 * Where a step-7 record stands in the stream: each is a whole record the log keeps off the stream until the lift, so
 * the `seq` the next event takes (the record would stand just before it), and the tick.
 */
export interface Step7Position {
  readonly seq: number;
  readonly tick: number | undefined;
}

/** What a test hands the log to receive the step-7 records the log keeps off the stream until the lift. */
export interface Step7Recorder {
  /** P13: a look's `pocket_sense` CHECK. */
  pocketSense(payload: PocketSensePayload, at: Step7Position): void;
  /** P14 and P15: a decision to slide the pocket or to sidestep, the whole payload. */
  decision(payload: QbDecisionRecordS7, at: Step7Position): void;
  /** P22: his guess's `pocket_feel` CHECK. */
  pocketFeel(payload: PocketFeelPayload, at: Step7Position): void;
  /** P22: his feel for the box's `box_feel` CHECK. */
  boxFeel(payload: BoxFeelPayload, at: Step7Position): void;
}

/** The named refusals, one per petition with a stand-in (P13, P14, P15, P22). */
export class PetitionNotInContractsError extends Error {
  constructor(petition: "P13" | "P14" | "P15" | "P22", what: string) {
    super(`@ff/engine: ${what} cannot be written: petition ${petition} is not lifted (ADR-089 step 7)`);
    this.name = "PetitionNotInContractsError";
  }
}

/**
 * A PRE-SNAP check (§5). Its own shape rather than a `CheckEmission`, because
 * `PRESNAP_READ`'s payload is genuinely different: ONE actor, a bare target, no
 * opposed roll.
 *
 * `band` is ADR-022 petition 6, ratified — the same field and the same meaning
 * ADR-011 gave `CHECK.band`, for the same reason: a band a consumer re-derives
 * desyncs silently the first time calibration moves a boundary. The pressure
 * read's six bands (`DIAGNOSED`, `IDENTIFIED`, `COUNTED`, `UNSURE`,
 * `MISIDENTIFIED`, `BUSTED`; ADR-073 §2.2) travel in the stream rather than
 * being reconstructed from `tier`, as the coverage read's and the leash's do. Absent means the read rolled against a bare
 * target with no band table behind it, never "the band was not worth carrying".
 */
export interface PresnapEmission {
  readonly actor: PlayerId;
  /**
   * Every kind but the foul roll and the officials' two (ADR-093 F4), which are always CHECKs and
   * never a pre-snap read: a `penalty_check` is a CHECK a foul and a flag name, and each
   * officials' roll names the CHECK it judges (ADR-089 P23). Nor `arrival_contest` (ADR-089 P6),
   * `scramble_drill` (P12), `pocket_sense` (P13), `pocket_feel` or `box_feel` (P22), which happen
   * only at or after the snap.
   */
  readonly kind: Exclude<CheckKind, "penalty_check" | "official_sees" | "phantom_flag" | "arrival_contest" | "scramble_drill" | "pocket_sense" | "pocket_feel" | "box_feel">;
  readonly roll: RollDetail;
  readonly target: number;
  readonly tier: ResultTier;
  readonly band?: string;
}

/**
 * A `CheckEmission` as the contract's CHECK payload. Shared by both logs
 * (`PlayEventLog` here, `GameEventLog` in `game/events.ts`) so a check emitted
 * for a field goal is byte-identical in shape to one emitted for a pass rush.
 *
 * ADR-089 P3: a `BeatTickEmission` (no `roll` key at all) takes the dieless branch, keyed on the
 * key's absence, and keeps today's key order less `roll` and `opposedRoll`. Every legacy emission
 * carries `roll`, so the branch below it is today's body, untouched.
 *
 * ADR-093 step 1: an `OfficialsCheckEmission` takes its own branch, keyed on its two kinds, in the
 * general branch's key order with `opposedRoll` and `band` absent. No other emission can carry those
 * kinds (`CheckEmission` excludes them), so no existing CHECK moves a byte.
 */
export function checkPayload(
  c: CheckEmission | BeatTickEmission | OfficialsCheckEmission,
): Extract<MatchEvent, { type: "CHECK" }>["payload"] {
  if (!("roll" in c)) {
    return {
      checkKind: c.checkKind,
      actors: [...c.actors],
      tier: c.tier,
      margin: c.margin,
      testsAttrs: [...c.testsAttrs],
      ...(c.target === undefined ? {} : { target: c.target }),
      ...(c.band === undefined ? {} : { band: c.band }),
      rollRef: c.rollRef,
    };
  }
  switch (c.checkKind) {
    case "official_sees":
    case "phantom_flag":
      return {
        checkKind: c.checkKind,
        actors: [...c.actors],
        roll: c.roll,
        tier: c.tier,
        margin: c.margin,
        testsAttrs: [...c.testsAttrs],
        target: c.target,
        rollRef: c.rollRef,
      };
  }
  return {
    checkKind: c.checkKind,
    actors: [...c.actors],
    roll: c.roll,
    tier: c.tier,
    margin: c.margin,
    testsAttrs: [...c.testsAttrs],
    ...(c.target === undefined ? {} : { target: c.target }),
    ...(c.opposedRoll === undefined ? {} : { opposedRoll: c.opposedRoll }),
    ...(c.band === undefined ? {} : { band: c.band }),
    ...(c.rollRef === undefined ? {} : { rollRef: c.rollRef }),
  };
}

export class PlayEventLog {
  private seq: number;
  private readonly envelopes: MatchEventEnvelope[] = [];
  private tick: number | undefined;

  /**
   * NO `tunables` ARGUMENT ANY MORE (ADR-033). It was here for exactly one
   * method: `escalatePocketStatus` compared two statuses on `pocket.severity`,
   * which is a tunable, and taking it as an argument kept the ONE ordering the
   * pocket model rests on from being read off an ambient constant (ADR-012's
   * open item). That method is gone — both of its callers rewrote a tick's
   * status to `SACK`, and a sack is an OUTCOME, not a description of the space
   * the passer is working in — so the log ranks nothing and needs nothing to
   * rank it with.
   *
   * The log is now what it claims to be: a buffer that appends. A tick has
   * exactly one `POCKET_STATUS` because exactly one call site emits one, not
   * because a later call rewrites the first.
   *
   * If a mechanic ever needs to restate an already-emitted status, the
   * comparison it needs is `pocketSeverityOfEmitted` in `resolve/pocket.ts`,
   * which takes its tunables explicitly and throws on a status the ladder does
   * not rank.
   */
  constructor(
    private readonly gameId: GameId,
    private readonly playId: PlayId,
    private readonly at: CalendarStamp,
    startSeq: number,
    /**
     * ADR-089 step 7: a test's recorder for the records petitions P13, P14, P15 and P22 will put on
     * the stream (`Step7Recorder` above). Absent everywhere but `simulatePassPlayWith` under a test.
     */
    private readonly step7?: Step7Recorder,
  ) {
    this.seq = startSeq;
  }

  /** Every event emitted after this call carries the given tick. */
  setTick(tick: number | undefined): void {
    this.tick = tick;
  }

  get nextSeq(): number {
    return this.seq;
  }

  drain(): readonly MatchEventEnvelope[] {
    return this.envelopes;
  }

  private push(event: MatchEvent): void {
    this.envelopes.push({ seq: this.seq++, at: this.at, event });
  }

  private base(): { gameId: GameId; playId: PlayId; tick?: number } {
    return this.tick === undefined
      ? { gameId: this.gameId, playId: this.playId }
      : { gameId: this.gameId, playId: this.playId, tick: this.tick };
  }

  playStart(payload: PassPlayStartPayload | RunPlayStartPayload): void {
    this.push({ type: "PLAY_START", payload, ...this.base() });
  }

  /**
   * ADR-091 step S-a and ADR-092: what happened at the line before the snap (the game loop's
   * records, `MatchGameState.atTheLine`), written right after `PLAY_START` by both simulations, in
   * the order given. Nothing after the snap reads them.
   */
  atTheLine(records: readonly AtTheLineRecord[] | undefined): void {
    for (const r of records ?? []) {
      switch (r.type) {
        case "CHECK":
          this.push({ type: "CHECK", payload: r.payload, ...this.base() });
          break;
        case "SIDELINE_ADJUSTMENT":
          this.push({ type: "SIDELINE_ADJUSTMENT", payload: r.payload, ...this.base() });
          break;
        case "STEM":
          this.push({ type: "STEM", payload: r.payload, ...this.base() });
          break;
      }
    }
  }

  tickStart(tick: number): void {
    this.setTick(tick);
    this.push({ type: "TICK", payload: { tick }, ...this.base() });
  }

  check(c: CheckEmission | BeatTickEmission): void {
    this.push({ type: "CHECK", payload: checkPayload(c), ...this.base() });
  }

  /**
   * §5's pre-snap phase. `PRESNAP_READ` has had a `CheckKind` slot and no
   * producer since contracts v0; §5.3's blitz recognition is the first.
   *
   * ADR-004 counts rolls from CHECK **and PRESNAP_READ**, so a roll recorded
   * here is recorded exactly once and must not also appear as a CHECK.
   */
  presnapRead(p: PresnapEmission): void {
    this.push({
      type: "PRESNAP_READ",
      payload: {
        actor: p.actor,
        kind: p.kind,
        roll: p.roll,
        target: p.target,
        tier: p.tier,
        // `exactOptionalPropertyTypes` — an absent band is an ABSENT key, the
        // same treatment `checkPayload` gives ADR-011's.
        ...(p.band === undefined ? {} : { band: p.band }),
      },
      ...this.base(),
    });
  }

  /**
   * A tick has exactly ONE pocket status, and this is the only method that
   * emits one.
   *
   * `PocketStatusRung`, not contracts' `PocketStatus`: the engine publishes only
   * statuses its own ladder ranks (ADR-033). A rung widens to a `PocketStatus`
   * for the payload, so the event schema is unchanged and the narrowing is the
   * engine declining to emit a value it cannot rank.
   */
  pocketStatus(status: PocketStatusRung): void {
    this.push({ type: "POCKET_STATUS", payload: { status }, ...this.base() });
  }

  routeStatus(
    receiver: PlayerId,
    route: string,
    phase: RoutePhase,
    openness: number,
  ): void {
    this.push({ type: "ROUTE_STATUS", payload: { receiver, route, phase, openness }, ...this.base() });
  }

  /**
   * ADR-007 — a won rep starts a rusher TRAVELLING, and his time of arrival is
   * what separates COLLAPSING from SACK. No die produces the ETA: it is a
   * deterministic function of the `pass_rush_tick` rep named by `rollRef`, so
   * this event carries neither a RollDetail nor a tier (ADR-004/005).
   *
   * `DELAYED` is the honest reason the printout no longer says "projected": a
   * step-up or a blocker who recovered position pushes the arrival back, and the
   * adjusted number is stated here rather than recomputed by every consumer.
   *
   * `origin` is ADR-022 petition 5, ratified: there are four ways to become a
   * threat and only one of them is a won rep, so an unblocked blitzer and a
   * beaten left tackle used to arrive in the stream looking identical. It is a
   * REQUIRED argument — a publisher that does not know why a rusher is coming
   * has no business publishing him — and `rollRef` names the roll the ADR's
   * table says justifies that origin.
   *
   * ADR-089 P4: `approach` is how he got there (§4.0's card), present on every threat of a play
   * under `pocket-1` and spread in only when present; a legacy threat writes no key. Typed without
   * BLOCKED, as the contract field is.
   *
   * ADR-089 P5: `geometry` is his distance and closing speed, spread in after `approach` (the
   * contract's key order) only when given, both keys or neither. The caller passes it only when
   * the play's rules say so (`PocketRules.threatGeometry`, `sim/passPlay.ts`), never because the
   * threat happens to carry a pair.
   */
  rushThreat(
    rusher: PlayerId,
    alignment: RushAlignment,
    origin: ThreatOrigin,
    rollRef: string,
    etaTick: number,
    state: RushThreatState,
    approach?: ThreatApproach,
    geometry?: ThreatGeometry,
  ): void {
    this.push({
      type: "RUSH_THREAT",
      payload: {
        rusher,
        alignment,
        origin,
        rollRef,
        etaTick,
        state,
        ...(approach === undefined ? {} : { approach }),
        ...(geometry === undefined ? {} : { distanceYards: geometry.distanceYards, closingSpeed: geometry.closingSpeed }),
      },
      ...this.base(),
    });
  }

  /**
   * ADR-004: `varianceRoll` is the one roll in the stream that lives outside a
   * CHECK — it is a perception roll with no contested counterpart. It pays for
   * that exception by carrying `testsAttrs` like every other roll does.
   */
  qbRead(
    target: PlayerId,
    actualOpenness: number,
    perceivedOpenness: number,
    effectiveOpenness: number,
    varianceRoll: RollDetail,
    testsAttrs: readonly AttrId[],
  ): void {
    this.push({
      type: "QB_READ",
      payload: {
        target,
        actualOpenness,
        perceivedOpenness,
        effectiveOpenness,
        varianceRoll,
        testsAttrs: [...testsAttrs],
      },
      ...this.base(),
    });
  }

  /**
   * ADR-005: `tier` is emitted when and only when §8.5's decision-quality roll
   * actually ran. A hold with no available target had no roll behind it, so it
   * carries no tier — absent means "no roll", never "bad decision".
   *
   * ADR-089 step 7: `SLIDE_POCKET` (P14) and `SIDESTEP` (P15) are refused while their petitions are
   * not lifted, unless a test's recorder takes them (`Step7Recorder`): the whole decision goes
   * to the recorder, where the stream will carry it, and nothing is pushed.
   */
  qbDecision(
    choice: QbDecisionChoiceS7,
    options: {
      readonly target?: PlayerId;
      readonly tier?: ResultTier;
      /**
       * ADR-089 P11: the side of an escape (step-6 plan §2.6), on the SCRAMBLE of one he won and the
       * HOLD of one he was contained on; written after `tier`, so a decision without it keeps its
       * bytes. From step 7 also the side of a slide (P14).
       */
      readonly direction?: RunSide;
    } = {},
  ): void {
    if (choice === "SLIDE_POCKET" || choice === "SIDESTEP") {
      if (this.step7 === undefined) {
        throw new PetitionNotInContractsError(choice === "SLIDE_POCKET" ? "P14" : "P15", `QB_DECISION ${choice}`);
      }
      this.step7.decision(
        {
          choice,
          ...(options.target === undefined ? {} : { target: options.target }),
          ...(options.tier === undefined ? {} : { tier: options.tier }),
          ...(options.direction === undefined ? {} : { direction: options.direction }),
        },
        { seq: this.seq, tick: this.tick },
      );
      return;
    }
    const payload = {
      choice,
      ...(options.target === undefined ? {} : { target: options.target }),
      ...(options.tier === undefined ? {} : { tier: options.tier }),
      ...(options.direction === undefined ? {} : { direction: options.direction }),
    };
    this.push({ type: "QB_DECISION", payload, ...this.base() });
  }

  /**
   * ADR-011 item 2 — `rollRef` names the accuracy CHECK's `rngLabel`, and
   * §10.4's PLACEMENT BAND lives there. A reference rather than a copy, exactly
   * as `CATCH_RESOLUTION` and `TIPPED_BALL` do it (ADR-004): the band drives the
   * catch modifier, the defender's contest modifier, the catch difficulty and
   * §10.5's YAC multiplier, and it is carried ONCE, on the roll that produced it.
   */
  throwBall(
    target: PlayerId,
    throwType: ThrowType,
    accuracyTier: ResultTier,
    rollRef: string,
    /**
     * ADR-089 P8: the ball left his hand at this many seconds from the snap, in whole milliseconds,
     * under the throwing motion only; written after `rollRef`, so a THROW without it keeps its bytes.
     */
    releaseSeconds?: number,
  ): void {
    this.push({
      type: "THROW",
      payload: { target, throwType, accuracyTier, rollRef, ...(releaseSeconds === undefined ? {} : { releaseSeconds }) },
      ...this.base(),
    });
  }

  /** ADR-089 P6: an `arrival_contest` CHECK (from step 7 also a SIDESTEP's `:dodge`, plan §2.4). */
  arrivalContest(c: ArrivalContestEmission | DodgeContestEmission): void {
    this.push({ type: "CHECK", payload: arrivalContestPayload(c), ...this.base() });
  }

  /** ADR-089 P7: a `QB_HIT`, right after the `arrival_contest` CHECK it names (SHED, SACK) or before its THROW. */
  qbHit(hit: QbHitRecord): void {
    this.push({ type: "QB_HIT", payload: { ...hit }, ...this.base() });
  }

  /**
   * ADR-056 Option C — THE ACT, not the decision. `QB_DECISION{choice:"THROWAWAY"}`
   * stays as the decision; this is the ball leaving his hand with no target.
   *
   * `cause` is required (every emit site knows which closed path it is on).
   * `rollRef` is present for `POCKET_DURESS`, which has the `pocket_movement`
   * CHECK behind it, and (ADR-089 P9, from step 6) for `OUT_OF_POCKET`, which has
   * the deadline pick's; `CLOCK_EXPIRED` has no roll at all (ADR-005), so it must
   * be omitted, never invented.
   *
   * ADR-089 P10: `outsideTackleBox`, whether he was outside the tackle box, on
   * every throwaway of a play whose rules carry step 6's throwaway parts; written
   * after `rollRef`, so a throwaway without it keeps its bytes.
   */
  throwaway(cause: ThrowawayCause, rollRef?: string, outsideTackleBox?: boolean): void {
    this.push({
      type: "THROWAWAY",
      payload: {
        cause,
        ...(rollRef === undefined ? {} : { rollRef }),
        ...(outsideTackleBox === undefined ? {} : { outsideTackleBox }),
      },
      ...this.base(),
    });
  }

  /** ADR-089 P12: a `scramble_drill` CHECK (step-6 plan §2.9). */
  scrambleDrill(c: ScrambleDrillEmission): void {
    this.push({ type: "CHECK", payload: scrambleDrillPayload(c), ...this.base() });
  }

  /** ADR-089 P13: a look's `pocket_sense` CHECK (step-7 plan §2.1). Refused while P13 is not lifted, unless a test's recorder takes it. */
  pocketSense(c: PocketSenseEmission): void {
    if (this.step7 === undefined) throw new PetitionNotInContractsError("P13", "a pocket_sense CHECK");
    this.step7.pocketSense(pocketSensePayload(c), { seq: this.seq, tick: this.tick });
  }

  /** ADR-089 P22: his guess's `pocket_feel` CHECK (step-7 plan §2.12). Refused while P22 is not lifted, unless a test's recorder takes it. */
  pocketFeel(c: PocketFeelEmission): void {
    if (this.step7 === undefined) throw new PetitionNotInContractsError("P22", "a pocket_feel CHECK");
    this.step7.pocketFeel(pocketFeelPayload(c), { seq: this.seq, tick: this.tick });
  }

  /** ADR-089 P22: his feel for the box's `box_feel` CHECK (step-7 plan §2.13). Refused while P22 is not lifted, unless a test's recorder takes it. */
  boxFeel(c: BoxFeelEmission): void {
    if (this.step7 === undefined) throw new PetitionNotInContractsError("P22", "a box_feel CHECK");
    this.step7.boxFeel(boxFeelPayload(c), { seq: this.seq, tick: this.tick });
  }

  /**
   * ADR-054 — §8.8's pursuit clock, published as the thing it is rather than a
   * `RUSH_THREAT` with a fabricated `rusher`/`alignment`. One publication per
   * escape: the deadline never moves once set, so there is no
   * `DELAYED`/`RESET`/`ARRIVED` lifecycle to mirror here the way `rushThreat`
   * has one.
   *
   * Every argument is already computed at the call site — no new roll, no new
   * derivation. `rollRef` is `escape.check.roll.rngLabel`, whose CHECK is
   * already on the stream (ADR-004).
   */
  qbPursuit(sinceTick: number, deadlineTick: number, rollRef: string): void {
    this.push({
      type: "QB_PURSUIT",
      payload: { sinceTick, deadlineTick, rollRef },
      ...this.base(),
    });
  }

  /**
   * ADR-004: the outcome REFERENCES the roll that produced it. `rollRef` is the
   * `rngLabel` of the catch CHECK's RollDetail, which must already have been
   * emitted — a RollDetail appears exactly once in the stream.
   *
   * ADR-042 — `openness` is the QUANTITY THAT DECIDED `catchType`, and the caller
   * must hand over the very number it compared against
   * `catching.contestedMaxOpenness`. This method deliberately takes it as an
   * argument rather than deriving it: a second derivation would publish a number
   * that merely USUALLY agrees with the one that decided, which is worse than
   * publishing nothing, because it renders as a fact.
   *
   * ⚠ THE CONTRACT'S OWN DOC COMMENT NAMES A DIFFERENT QUANTITY, and the engine
   * publishes the deciding one. `MatchEvent.CATCH_RESOLUTION.openness` is
   * described as "the EFFECTIVE openness ... after §8.7's decay and §8.4's window
   * modifier". The engine classifies on ACTUAL openness — post-§8.7-decay, but
   * WITHOUT §8.3's perception variance and WITHOUT §8.4's window modifier —
   * because whether a defender is inside a yard is a fact about the defender, not
   * about what the quarterback believed or what his arm talent can compensate
   * for. Effective openness exists at this site (`ThrowArgs.effectiveOpenness`)
   * and is NOT what `catchTypeFor` reads. Publishing it would satisfy the comment
   * and break the field's entire purpose. Reported as a contracts doc-comment
   * defect; a petition, not an engine edit.
   */
  catchResolution(
    receiver: PlayerId,
    catchType: string,
    openness: number,
    rollRef: string,
    caught: boolean,
  ): void {
    this.push({
      type: "CATCH_RESOLUTION",
      payload: { receiver, catchType, openness, rollRef, caught },
      ...this.base(),
    });
  }

  /**
   * §12 summary. ADR-009 item 1 brought this payload in line with ADR-004: the
   * deflection-quality roll and every recovery attempt live exactly once, in
   * their own `deflection_quality` / `deflection_recovery` CHECKs, and are named
   * here by `rngLabel` — the same treatment `CATCH_RESOLUTION` already had.
   *
   * ADR-036: the recovery state arrives as ONE argument, not as a bare number,
   * so there is no call site at which a dead ball can be handed a target. The
   * old signature's third parameter was `finalTargetNumber: number` and `0` was
   * what a caller with nothing to say put there.
   */
  tippedBall(
    deflector: PlayerId,
    rollRef: string,
    recovery: TippedBallRecovery,
    eligible: readonly PlayerId[],
    attempts: readonly { readonly player: PlayerId; readonly rollRef: string }[],
    recoveredBy?: PlayerId,
  ): void {
    const payload = {
      deflector,
      rollRef,
      ...recovery,
      eligible: [...eligible],
      attempts: attempts.map((a) => ({ player: a.player, rollRef: a.rollRef })),
      ...(recoveredBy === undefined ? {} : { recoveredBy }),
    };
    this.push({ type: "TIPPED_BALL", payload, ...this.base() });
  }

  /**
   * §13.1 — one per zone the ball carrier enters AFTER A CATCH, with the yards
   * he made inside it. A carry emits `RUSH_ZONE` instead.
   *
   * The two are separate events rather than one with a `phase` discriminator
   * because a consumer tallying yards after catch must be able to exclude a
   * handoff and a consumer tallying rushing must be able to exclude a reception
   * — ADR-010's standing rule: widen or add, never overload.
   */
  yacZone(carrier: PlayerId, zone: number, yardsInZone: number): void {
    this.push({ type: "YAC_ZONE", payload: { carrier, zone, yardsInZone }, ...this.base() });
  }

  /**
   * §13.1's zone table read onto a CARRY — a handoff or a scrambling
   * quarterback. Identical shape to `yacZone`, deliberately different name.
   *
   * This is what makes "yards before contact" separable from "yards after
   * contact" for a run, which is the single question a run game exists to
   * answer (ADR-010 item 1).
   */
  rushZone(carrier: PlayerId, zone: number, yardsInZone: number): void {
    this.push({ type: "RUSH_ZONE", payload: { carrier, zone, yardsInZone }, ...this.base() });
  }

  /**
   * §14 summary.
   *
   * `gap` is the gap the ball ACTUALLY went through, which on a zone play is
   * §14.2's vision check speaking; the gap it was DRAWN to is in `PLAY_START`,
   * so "did he find the cutback?" is a join rather than an inference. It is
   * ABSENT on a scramble: a quarterback who tucked it is a ball carrier running
   * the same §14.4 machinery, and he has no designed gap at all (ADR-010 item 2
   * — this replaced a literal `"SCRAMBLE"` sentinel in the free-text field).
   *
   * `yardsBeforeContact` is §14.3's own number, the line's half of the run.
   */
  runResolution(
    carrier: PlayerId,
    carryType: CarryType,
    gap: string | undefined,
    yardsBeforeContact: number,
    yards: number,
  ): void {
    this.push({
      type: "RUN_RESOLUTION",
      payload: {
        carrier,
        carryType,
        ...(gap === undefined ? {} : { gap }),
        yardsBeforeContact,
        yards,
      },
      ...this.base(),
    });
  }

  /**
   * ADR-093 F2; ADR-089 step 7, 2.15 (P23): a foul a player committed, on this play's tick (the base's `tick` says
   * when, on a foul during the play). Written by the grounding call only (`sim/grounding.ts`).
   */
  foul(f: {
    readonly kind: FoulKind;
    readonly player: PlayerId;
    readonly team: TeamId;
    readonly when: FoulTiming;
    readonly yardLine: number;
    readonly rollRef: string;
    readonly flagged: boolean;
  }): void {
    this.push({
      type: "FOUL",
      payload: { kind: f.kind, player: f.player, team: f.team, when: f.when, yardLine: f.yardLine, rollRef: f.rollRef, flagged: f.flagged },
      ...this.base(),
    });
  }

  /** ADR-093 step 1: the officials' roll on a foul (`official_sees`) or a near-foul (`phantom_flag`), in its own CHECK shape. */
  officialsCheck(c: OfficialsCheckEmission): void {
    this.push({ type: "CHECK", payload: checkPayload(c), ...this.base() });
  }

  /**
   * ADR-093 F6: the offended team's PENALTY_OPTION on one flag, naming it by its `rollRef`. A game event, on the
   * game's base with no `playId` and no tick, written inside the play's events before that flag's PENALTY.
   */
  penaltyOption(rollRef: string, team: TeamId, choice: string): void {
    this.push({ type: "COACH_DECISION", payload: { kind: "PENALTY_OPTION", rollRef, authority: "COACH", team, choice }, gameId: this.gameId });
  }

  /** ADR-093 F3: a flag and what became of it, in the contract's key order, `enforcement` only on an ENFORCED flag. */
  penalty(p: Extract<MatchEvent, { type: "PENALTY" }>["payload"]): void {
    const head = { kind: p.kind, player: p.player, team: p.team, rollRef: p.rollRef, freePlay: p.freePlay };
    const payload: Extract<MatchEvent, { type: "PENALTY" }>["payload"] =
      p.outcome === "ENFORCED" ? { ...head, outcome: p.outcome, enforcement: p.enforcement } : { ...head, outcome: p.outcome };
    this.push({ type: "PENALTY", payload, ...this.base() });
  }

  playResult(yards: number, turnover: boolean, clockRunoff: number, score?: number): void {
    const payload = score === undefined
      ? { yards, turnover, clockRunoff }
      : { yards, turnover, score, clockRunoff };
    this.push({ type: "PLAY_RESULT", payload, ...this.base() });
  }
}
