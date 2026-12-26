/**
 * THE GAME LOOP'S VOCABULARY — state, snapshot inputs, and the decision seam.
 *
 * The shape is the play loop's, one level up:
 * `(MatchState, GameInputs, seed) → { events, newState }`.
 *
 * Three properties of this file are load-bearing and are stated here rather than
 * discovered later (`docs/decisions/FANTASY-GATE-PHASE1.md` §3):
 *
 *  1. **`MatchState` is complete, flat, readonly and serializable.** Everything
 *     the loop carries forward lives in it. Nothing lives in an instance field,
 *     a closure or a suspended generator, because "construct a game from
 *     scratch", "run two variants of a week side by side" and "re-run a finished
 *     game with replaced inputs" all require the state to be a value.
 *  2. **The world arrives as a per-game SNAPSHOT argument.** `GameSnapshot` holds
 *     players, personnel and chemistry, by value, for this game only. The loop
 *     never acquires a handle on anything long-lived — the same property that
 *     makes the play simulators trivially re-runnable with mid-season roster
 *     updates.
 *  3. **Every in-game decision point is a TYPED REQUEST carrying an authority
 *     tag**, not an untagged callback. v1 has one human holding COACH+GM, so the
 *     tag is inert; it costs one field and it is the field that keeps
 *     split-authority modes reachable.
 */
import type {
  Cadence,
  CalendarStamp,
  ChemistryTable,
  GameEndReason,
  GameId,
  OfficiatingCrew,
  PlayerId,
  PlayerState,
  PossessionCause,
  Rng,
  ScheduledGame,
  SnapPicture,
  TeamId,
} from "@ff/contracts";
import { gameId as makeGameId } from "@ff/contracts";
import type { Tunables } from "../tunables.js";
import type { AnyPlayCalls, DefensivePlayCall, OffensiveCall } from "../types.js";
import type { CountBattle, StemAtTheSnap } from "./atTheLine.js";

// --- identity ---------------------------------------------------------------

/**
 * The stable schedule coordinates a `GameId` is DERIVED from.
 *
 * Never a counter and never a clock. A play's random stream is a pure function
 * of `(seed, gameId, playNumber)`, so a `gameId` that shifts when the schedule is
 * regenerated moves every downstream game's dice. `replay` distinguishes a
 * deliberate re-run of the same fixture (a what-if, a re-simulated week) from the
 * game as scheduled, so the two are addressable independently.
 *
 * This does not violate `ids.ts`'s opacity rule: nobody PARSES the id, the minter
 * derives it.
 */
export interface GameCoordinates {
  readonly season: number;
  readonly week: number;
  readonly home: TeamId;
  readonly away: TeamId;
  /** 0 = the game as scheduled. */
  readonly replay?: number;
}

export function deriveGameId(coordinates: GameCoordinates): GameId {
  const { season, week, home, away, replay = 0 } = coordinates;
  return makeGameId(`g:${season}:w${week}:${String(away)}@${String(home)}:r${replay}`);
}

// --- the world, by value ----------------------------------------------------

/**
 * The eleven on offence, by role. Stated rather than derived from a depth chart
 * or a formation string, on ADR-006's line: the engine may not read football out
 * of a label, so whoever hands it a game states who is playing where.
 */
export interface OffensivePersonnel {
  readonly quarterback: PlayerId;
  readonly runningBack: PlayerId;
  /** At least three; the corpus uses the first three. */
  readonly receivers: readonly PlayerId[];
  readonly tightEnd: PlayerId;
  readonly leftTackle: PlayerId;
  readonly leftGuard: PlayerId;
  readonly center: PlayerId;
  readonly rightGuard: PlayerId;
  readonly rightTackle: PlayerId;
}

/** The eleven on defence, by role. Same rule. */
export interface DefensivePersonnel {
  /** Two ends. */
  readonly edges: readonly PlayerId[];
  /** Two interior linemen. */
  readonly interior: readonly PlayerId[];
  /** Two linebackers. */
  readonly linebackers: readonly PlayerId[];
  /** Three corners: outside, outside, nickel. */
  readonly corners: readonly PlayerId[];
  /** Two safeties: free, strong. */
  readonly safeties: readonly PlayerId[];
}

/** The kicking game's three jobs. Placeholder depth — see TUNABLES.game.specialTeams. */
export interface SpecialTeamsPersonnel {
  readonly kicker: PlayerId;
  readonly punter: PlayerId;
  readonly returner: PlayerId;
}

/**
 * One team's whole contribution to one game, by value. Franchise composes this;
 * the engine reads it and writes nothing back to it.
 */
export interface TeamSnapshot {
  readonly team: TeamId;
  readonly players: Readonly<Record<string, PlayerState>>;
  readonly offense: OffensivePersonnel;
  readonly defense: DefensivePersonnel;
  readonly specialTeams: SpecialTeamsPersonnel;
  /** ADR-008 — resolved pair rapport. Absent ⇒ neutral ⇒ unchanged behaviour. */
  readonly chemistry?: ChemistryTable;
}

export interface GameSnapshot {
  readonly at: CalendarStamp;
  readonly home: TeamSnapshot;
  readonly away: TeamSnapshot;
}

// --- decisions --------------------------------------------------------------

/**
 * What the loop knows when it asks somebody to decide something. Everything on
 * it is already in the event stream by the time the decision is taken, so a
 * consumer can reconstruct why a call was made without the caller telling it.
 */
export interface DecisionSituation {
  readonly period: number;
  readonly clockSeconds: number;
  readonly down: number;
  readonly distance: number;
  /** Yards from the offence's own goal line. */
  readonly ballOn: number;
  readonly offense: TeamId;
  readonly defense: TeamId;
  readonly offenseScore: number;
  readonly defenseScore: number;
  /**
   * At most `TUNABLES.game.twoMinuteSeconds` left. Today (`legacy`, and any tree without
   * `game.situationFixes.twoMinuteOnHalves`) that is of the end of ANY period; with it (ADR-089 step 8a)
   * only of the end of a half: the second and fourth periods and every overtime period.
   */
  readonly twoMinute: boolean;
}

interface DecisionRequestBase {
  /**
   * v1 holds COACH and GM in one pair of hands, so this is inert — and it is the
   * one field that keeps coach-only and split-authority modes reachable without
   * re-shaping the seam. An untagged `onDecision(state)` forecloses both.
   */
  readonly authority: "COACH";
  readonly situation: DecisionSituation;
  /**
   * THE TUNABLES THE GAME IS BEING PLAYED UNDER (ADR-012's open item).
   *
   * A play-caller reads tunables — the default one reads `game.caller` and
   * `game.specialTeams.fieldGoal.maxAttemptDistanceYards` — so it needs them
   * threaded like everything else. They ride on the REQUEST rather than on the
   * caller's constructor deliberately: a caller built with one tunables version
   * and handed to a game run under another would be the silent-mixing failure
   * this whole change exists to prevent, and there is no way to express that
   * mistake if the game states the version at every decision point.
   *
   * A caller is free to ignore it. It cannot disagree with it.
   */
  readonly tunables: Tunables;
}

export interface OffensiveCallRequest extends DecisionRequestBase {
  readonly kind: "OFFENSIVE_PLAY_CALL";
  readonly offense: TeamSnapshot;
  readonly defense: TeamSnapshot;
}

export interface DefensiveCallRequest extends DecisionRequestBase {
  readonly kind: "DEFENSIVE_PLAY_CALL";
  readonly offense: TeamSnapshot;
  readonly defense: TeamSnapshot;
  /** The call the defence is answering. Stated, because the engine has no huddle. */
  readonly against: OffensiveCall;
}

/**
 * WHERE EVERY MAN STANDS AT THE SNAP (ADR-090 step 1, petition S5): asked of the DEFENSE's caller
 * once a scrimmage play's two calls are made, because the defense lines up last, to the offense it
 * sees. Not a decision, so it carries no authority tag; it is the two calls, and the situation and
 * the tunables they were made under.
 */
export interface LineUpRequest {
  readonly kind: "LINE_UP";
  readonly tunables: Tunables;
  readonly situation: DecisionSituation;
  readonly offense: TeamSnapshot;
  readonly defense: TeamSnapshot;
  /** The offense's call, as the play will run it. */
  readonly offenseCall: OffensiveCall;
  /** The defense's call, as the play will run it. */
  readonly defenseCall: DefensivePlayCall;
  /**
   * How the stem the defense's call wears ended at the line (ADR-091 §6; ADR-090 step 3), as the
   * engine's dice decided it, for the picture to draw. Absent when the call wears none, and on every
   * snap under `pocket-1` rules, where the stem is not played out (a worn Stem is drawn on time, as
   * before step 3).
   */
  readonly stem?: StemAtTheSnap;
}

/**
 * THE QUARTERBACK'S COUNT (ADR-091 §5.1; ADR-090 step 3): asked of the OFFENSE's caller once both
 * calls are made, on a snap whose defense wears a stem, because nothing else reads the count yet
 * (ADR-005: a die that decides nothing is not thrown). The loop writes the answer onto the
 * offense's call (`cadence`) and plays the stem against it. Not a decision of its own, so it
 * carries no authority tag: it is a detail of the offense's call, as `lineUp` is of both.
 */
export interface CadenceRequest {
  readonly kind: "CADENCE";
  readonly tunables: Tunables;
  readonly situation: DecisionSituation;
  /** Whether the offense is the home team: a hard count only at home (`match-engine.md` §16.3). */
  readonly home: boolean;
  /** ADR-092 §5.4 (D8): hard counts still owed after the offensive coordinator changed his count. */
  readonly hardCountsOwed: number;
  readonly offense: TeamSnapshot;
  readonly defense: TeamSnapshot;
  /** The offense's call, as the play will run it. */
  readonly offenseCall: OffensiveCall;
}

export type FourthDownChoice = "GO_FOR_IT" | "PUNT" | "FIELD_GOAL";

export interface FourthDownRequest extends DecisionRequestBase {
  readonly kind: "FOURTH_DOWN";
  readonly offense: TeamSnapshot;
  /** Distance of the field goal this would be, in yards. */
  readonly fieldGoalDistanceYards: number;
}

export type CoinTossChoice = "RECEIVE" | "DEFER";

export interface CoinTossRequest extends DecisionRequestBase {
  readonly kind: "COIN_TOSS";
  /** The team that won the toss, and is therefore choosing. */
  readonly winner: TeamId;
}

export type CoachDecisionRequest =
  | OffensiveCallRequest
  | DefensiveCallRequest
  | FourthDownRequest
  | CoinTossRequest;

/**
 * THE PLAY-CALLER SEAM.
 *
 * Calibration owns the frozen baseline caller (`calibration.md` §3.1) and it does
 * not exist yet, so this is an INTERFACE plus one minimal deterministic default
 * (`defaultPlayCaller`) — enough for a game to complete, and deliberately not a
 * tendency model.
 *
 * A caller is a pure function of its request. It is handed a seeded `Rng` rather
 * than owning one, so two identical games call the same plays.
 */
export interface PlayCaller {
  /** For the stream and the printout. Not interpreted. */
  readonly name: string;
  callOffense(request: OffensiveCallRequest, rng: Rng): OffensiveCall;
  callDefense(request: DefensiveCallRequest, rng: Rng): DefensivePlayCall;
  /**
   * The snap picture for the two calls (ADR-090 S5), drawn with the playbook, which the engine may
   * not read (ADR-006, Iron Rule 1). The loop puts it on the calls (`PlayCalls.snap`) and the
   * simulation copies it onto `PLAY_START` (S2); the engine never builds one.
   *
   * OPTIONAL: a caller with no playbook draws none (`defaultPlayCaller`), and its plays carry none.
   * Drawing a picture rolls no die (ADR-090 §7). `rng` is the snap's address, `call:<n>/line-up`,
   * for a caller that re-derives its own resolution of the snap from it, as calibration's frozen
   * pair does; a fork is made by label, so asking moves no other stream.
   */
  lineUp?(request: LineUpRequest, rng: Rng): SnapPicture | undefined;
  /**
   * The quarterback's count on a snap whose defense wears a stem (ADR-091 §5.1, `CadenceRequest`).
   * `rng` is the snap's address, `call:<n>/cadence`. OPTIONAL: a caller without one has its
   * quarterback on his normal count.
   */
  cadence?(request: CadenceRequest, rng: Rng): Cadence;
  decideFourthDown(request: FourthDownRequest): FourthDownChoice;
  decideCoinToss(request: CoinTossRequest): CoinTossChoice;
}

// --- the state -------------------------------------------------------------

export type MatchPhase = "PREGAME" | "KICKOFF" | "SCRIMMAGE" | "EXTRA_POINT" | "FINAL";

export interface Scoreboard {
  readonly home: number;
  readonly away: number;
}

/**
 * The drive in progress. `undefined` between drives, which is the honest state
 * during a kickoff or an extra point — neither is a drive and neither should
 * accrue to one.
 */
export interface DriveState {
  readonly driveNumber: number;
  readonly offense: TeamId;
  readonly defense: TeamId;
  readonly startPeriod: number;
  readonly startClockSeconds: number;
  /** Seconds of game clock consumed at the moment the drive began. */
  readonly startElapsedSeconds: number;
  readonly startYardLine: number;
  readonly plays: number;
}

/**
 * ★ Everything the loop carries forward. Flat, readonly, serializable, complete.
 *
 * Note what is NOT here: players, chemistry, personnel, the play-caller. Those
 * are the per-game snapshot and the inputs, supplied per call. A state object
 * that reached out to a world would make "run this week twice with different
 * inputs" impossible to express.
 */
export interface MatchState {
  readonly gameId: GameId;
  readonly at: CalendarStamp;
  readonly home: TeamId;
  readonly away: TeamId;

  readonly phase: MatchPhase;
  readonly period: number;
  /** Seconds remaining in the current period. */
  readonly clockSeconds: number;

  /** 1-based; part of the PRNG fork label of every play. */
  readonly playNumber: number;
  /** 1-based; part of the PRNG fork label of every drive-level draw. */
  readonly driveNumber: number;
  /** 1-based; part of the PRNG fork label of every kickoff. */
  readonly kickoffNumber: number;
  /** Sequence number the next emitted event will carry. */
  readonly nextEventSeq: number;

  readonly possession: TeamId;
  readonly down: number;
  readonly distance: number;
  /** Yards from the POSSESSING team's own goal line, 0-100. */
  readonly ballOn: number;

  readonly score: Scoreboard;
  readonly drive: DriveState | undefined;

  /**
   * Who kicks off to start the second half, fixed by the coin toss. Carried in
   * state rather than recomputed, because the toss happens once and the rule it
   * implies is consumed forty minutes of game clock later.
   */
  readonly secondHalfKickoffBy: TeamId;
  /**
   * Why the next kickoff is happening, set when the loop decides there will be
   * one. In state rather than in a local because a kickoff is a phase the loop
   * ENTERS, and the reason for it is decided in the iteration before.
   */
  readonly pendingKickoff: PossessionCause | undefined;
  /**
   * Whether the game clock is stopped going into the next snap. This is the
   * whole of the engine's clock-stoppage model: an incompletion, a score, a
   * change of possession and a period boundary stop it; nothing else does,
   * because the engine models neither out of bounds nor penalties.
   */
  readonly clockStopped: boolean;
  /** Set once the game is over; the reason it ended. */
  readonly finalReason: GameEndReason | undefined;
  /**
   * ADR-092: each defense's read of each offense's count, in the order the offenses first snapped.
   * Carried here because it outlives a snap. Absent until the first scrimmage snap played under
   * today's (`legacy`) rules, and on every `pocket-1` game, whose state is unchanged by ADR-090
   * step 3.
   */
  readonly countBattles?: readonly CountBattle[];
}

export interface GameInputs {
  readonly coordinates: GameCoordinates;
  readonly snapshot: GameSnapshot;
  /** One caller per team. The offence's caller calls offence; the defence's, defence. */
  readonly callers: { readonly home: PlayCaller; readonly away: PlayCaller };
  /**
   * ADR-093 F5, step 1: the crew that works this game, as it stands this season (§6.3). Absent: no
   * crew, every lean 50 (contracts `events.ts:710-716`). Written whole on `GAME_START` through
   * `crewOnRecord`; read by the officials from step 2 (ADR-089 step 7's grounding call aside: under the
   * feel block's grounding answer CALL the officials' context the game loop hands the play reads it,
   * `game/simulateGame.ts`).
   */
  readonly crew?: OfficiatingCrew;
  /**
   * ADR-093 §6.4, step 1: what the schedule says of this game, for Q4's playoffs and Q5's neutral
   * site. Absent: a regular-season game at the home team's field. Nothing in the loop reads it until
   * step 2.
   */
  readonly scheduled?: Readonly<Pick<ScheduledGame, "kind" | "neutralSite">>;
}

/**
 * The provenance record ★3 asks for. `seed` is not derivable from the stream —
 * `RollDetail.rngLabel` carries the fork PATH, never the seed — and a re-runnable
 * game is only re-runnable if the seed that produced it was written down.
 */
export interface GameSummary {
  readonly gameId: GameId;
  readonly coordinates: GameCoordinates;
  readonly seed: string;
  readonly home: TeamId;
  readonly away: TeamId;
  readonly score: Scoreboard;
  readonly periods: readonly Scoreboard[];
  readonly plays: number;
  readonly drives: number;
  readonly finalReason: GameEndReason;
}

/** A call pair the loop resolved for one snap, kept together for the stream. */
export interface ResolvedCalls {
  readonly calls: AnyPlayCalls;
  readonly offenseCaller: string;
  readonly defenseCaller: string;
}
