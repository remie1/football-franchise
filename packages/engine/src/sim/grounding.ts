/**
 * ADR-089 step 7, 2.15 (plan §2.15; AM-21 `grounding`; P23): THE GROUNDING CALL. Under the feel block's grounding
 * answer CALL, a wrong throwaway is intentional grounding (Rule 8-2-1, REAL): a THROWAWAY at the hemmed-in pick
 * (`sim/hemmed.ts`), from his true spot inside the box (plan §2.13), on a tick on which no eligible receiver's route
 * has reached its break (`throwawayLegalInPocket`, `sim/outs.ts`, the in-pocket rule's stand-in for the NFL's
 * receiver in the area). In order, all after the THROWAWAY and before `PLAY_RESULT`:
 *  1. `FOUL`: INTENTIONAL_GROUNDING, the quarterback, the offense, DURING_PLAY, on the pick's tick, at the line of
 *     scrimmage less his depth at the throw (`groundingSpot`), naming the pick's `:hemmed` CHECK, `flagged` as the
 *     officials judged it;
 *  2. the officials' `official_sees` CHECK (`judgeCommittedFoul`, `officials/officials.ts`): one d100 on the
 *     `:hemmed` label's officials child, `movement/t<tick>:hemmed/officials`, at the officials' seen chance (a plain
 *     foul's 95 in 100 times the crew, let-them-play and road factors, grounding's crew weight 0), naming the
 *     `:hemmed` CHECK;
 *  3. on a flag, the defense's `PENALTY_OPTION`, the rulebook's choice (`chooseOption` over `administer`'s options,
 *     with the game clock: ACCEPT, or after the two-minute warning ACCEPT or ACCEPT_NO_RUNOFF), on the game's base;
 *  4. its `PENALTY`, naming the `:hemmed` CHECK, with the rulebook's enforcement (loss of down and 10 yards from the
 *     previous spot, cut to half the distance, or the spot of the pass when that is worse; a safety from the end
 *     zone; `rulebook/enforce.ts`).
 * The play's own result stays an incomplete pass. One owner for the enforcement: `applyPlayOutcome`
 * (`sim/outcome.ts`) takes it and gives the enforced spot, down and distance, and the game loop reads the safety
 * from the `PENALTY` and applies the runoff and the clock, both re-derived from the stream by the rulebook
 * (`groundingAfterPlay`), so the stream stays the record of the call.
 *
 * Nothing here is called under any rules set but one whose feel block carries the hemmed-in pick and the grounding
 * answer CALL, which `step7Gate` (`sim/pocketRules.ts`) refuses before the first die while P23 is out. Under COUNT
 * the engine writes nothing: the would-be grounding is counted from the stream by step 6's own legality reader.
 * The officials' context (`MatchGameState.officials`) is built here only, at the play's first wrong throwaway.
 */
import type { MatchEventEnvelope, PenaltyEnforcement, Rng } from "@ff/contracts";
import type { PlayEventLog } from "../events.js";
import { OFFICIALS_DIALS, judgeCommittedFoul, officiatingGameOf } from "../officials/officials.js";
import { administer, chooseOption, isRefusal, toDecision, toPenalty } from "../rulebook/index.js";
import type { FlagRecord, RulebookClock, RulebookDown, RulebookFlag, RulebookOption } from "../rulebook/index.js";
import type { Tunables } from "../tunables.js";
import type { GroundingOfficials, MatchGameState } from "../types.js";

/** Thrown when a grounding call, or the stream's record of one, cannot be read as the rulebook builds it. */
export class GroundingError extends Error {
  constructor(message: string) {
    super(`@ff/engine: ${message}`);
    this.name = "GroundingError";
  }
}

/**
 * D-o (a)'s defaults (CHOSEN): with no officials' context (the bench, a harness), the league's average crew at a
 * regular-season game on the offense's field, period 1 and a score of 0 to 0. For grounding none of these moves the
 * seen chance (crew weight 0, a plain foul, no road ratio), and period 1 has no two-minute warning, so no runoff.
 */
export function defaultGroundingOfficials(state: Pick<MatchGameState, "offenseTeam">): GroundingOfficials {
  return { game: officiatingGameOf({}, state.offenseTeam), situation: { period: 1, offenseScore: 0, defenseScore: 0 } };
}

/**
 * Where he threw it (D-o (d), CHOSEN): the line of scrimmage less his depth at the throw, on the field's scale
 * (yards from the offense's own goal line, so 0 or below is in his own end zone), the spot `FOUL.yardLine` carries
 * and the rulebook is handed. His depth is what the caller hands in as `dropDepthYards`: under the places (ADR-089 A9, the
 * owner's "one real drop for all") his real depth at the throw tick on the moving drop, a step up or giving ground
 * included, rounded once to the tenth by the caller; without them the card's drop, which the engine does not move.
 */
export function groundingSpot(ballOn: number, dropDepthYards: number): number {
  return ballOn - dropDepthYards;
}

/**
 * The rulebook's clock at the end of the down (`RulebookClock`), from the game's own facts:
 *  - the period, every overtime period read as the rulebook's 5, regular-season overtime, which has the fourth
 *    period's timing (CHOSEN; the game's later playoff periods are not told apart);
 *  - the seconds left after the play's own runoff, never below 0, and time ran out in the down when they are 0;
 *  - the two-minute warning passed in the second and fourth periods and overtime when the down was snapped with at
 *    most `game.twoMinuteSeconds` left (`snapSeconds`, the game clock at the snap, read for the warning alone): the
 *    warning comes at the end of the last down snapped before 2:00 (ADR-093:286, Rule 3-41), so a down that crosses
 *    2:00 comes before it, and its flag takes no runoff (4-7-1 Item 1 applies only after the warning); the game's
 *    situation reads the warning at the snap too (`twoMinute`; the game stops no clock for the warning);
 *  - without the flag the clock would wait for the snap: the play is an incomplete pass (4-3-2);
 *  - no timeouts on either side: the game models none (CHOSEN; only 4-7-3, on the defense's fouls, reads them);
 *  - the offense's points less the defense's, which only the rulebook's choice reads.
 */
export function groundingClock(a: {
  readonly tunables: Tunables;
  readonly period: number;
  readonly snapSeconds: number;
  readonly secondsLeft: number;
  readonly scoreDifference: number;
}): RulebookClock {
  if (!Number.isInteger(a.period) || a.period < 1) throw new GroundingError(`a period is a whole number from 1, not ${String(a.period)}`);
  if (!(a.snapSeconds >= 0)) throw new GroundingError(`the seconds at the snap are a number from 0, not ${String(a.snapSeconds)}`);
  if (!(a.secondsLeft >= 0)) throw new GroundingError(`the seconds left are a number from 0, not ${String(a.secondsLeft)}`);
  const period = Math.min(5, a.period) as RulebookClock["period"];
  const halfEnd = period === 2 || period === 4 || period === 5;
  return {
    period,
    secondsLeft: a.secondsLeft,
    afterTwoMinuteWarning: halfEnd && a.snapSeconds <= a.tunables.game.twoMinuteSeconds,
    expiredDuringDown: a.secondsLeft === 0,
    withoutFlags: "ON_SNAP",
    timeoutsLeft: { A: 0, B: 0 },
    scoreDifferenceA: a.scoreDifference,
  };
}

/**
 * The rulebook's administration of one grounding flag on an incomplete pass and the defense's pick among its
 * options: the down as snapped (the previous spot, the down, the line to gain capped at the goal line), the flag
 * (the offense's, during the play, with the ball in the air, at `yardLine`; BALL_IN_AIR is CHOSEN, AM-21's phase:
 * the throw is the foul), and `chooseOption` with the clock. Pure; the same input gives the same option.
 */
export function groundingOption(a: {
  readonly snapSpot: number;
  readonly down: number;
  readonly distance: number;
  readonly yardLine: number;
  readonly rollRef: string;
  readonly clock: RulebookClock;
}): { readonly option: RulebookOption; readonly record: FlagRecord } {
  if (a.down !== 1 && a.down !== 2 && a.down !== 3 && a.down !== 4) throw new GroundingError(`a down is 1 to 4, not ${String(a.down)}`);
  const down: RulebookDown = { snapSpot: a.snapSpot, down: a.down, lineToGain: Math.min(100, a.snapSpot + a.distance), clock: a.clock };
  const flag: RulebookFlag = { ref: a.rollRef, kind: "INTENTIONAL_GROUNDING", by: "A", when: "DURING_PLAY", spot: a.yardLine, phase: "BALL_IN_AIR" };
  const admin = administer(down, { kind: "PASS", outcome: { result: "INCOMPLETE" } }, [flag]);
  if (isRefusal(admin)) throw new GroundingError(`the rulebook refuses the grounding flag (${admin.refused}, ${admin.rule})`);
  const option = chooseOption(down, admin);
  const record = option.flags[0];
  if (record === undefined || option.flags.length !== 1) throw new GroundingError("the rulebook's option does not carry the one grounding flag");
  return { option, record };
}

/** What `callGrounding` did: where he threw it, whether the officials flagged it, and what is marked off. */
export interface GroundingCall {
  readonly yardLine: number;
  readonly flagged: boolean;
  /** Present exactly when the defense accepted the flag (ENFORCED): what `applyPlayOutcome` marks off. */
  readonly enforcement?: PenaltyEnforcement;
}

/**
 * The call on a wrong throwaway, after its THROWAWAY: the officials' roll, then the `FOUL` and their CHECK, then on a
 * flag the defense's `PENALTY_OPTION` and the `PENALTY`. `decisionRng` is the hemmed-in pick's generator, whose label
 * is `rollRef`, the pick's `:hemmed` CHECK; `clockRunoff` is the play's own runoff, so the rulebook reads the clock as
 * the down left it, and the two-minute warning from the clock at the snap (`groundingClock`). The officials' context is the play state's (`state.officials`, built now), else D-o (a)'s
 * defaults.
 */
export function callGrounding(a: {
  readonly tunables: Tunables;
  readonly log: PlayEventLog;
  readonly state: MatchGameState;
  readonly rollRef: string;
  readonly decisionRng: Rng;
  readonly dropDepthYards: number;
  readonly clockRunoff: number;
}): GroundingCall {
  const { tunables, log, state, rollRef } = a;
  const officials = state.officials?.() ?? defaultGroundingOfficials(state);
  const player = state.quarterback;
  const team = state.offenseTeam;
  const judged = judgeCommittedFoul({
    dials: OFFICIALS_DIALS,
    tunables,
    game: officials.game,
    situation: officials.situation,
    foul: { kind: "INTENTIONAL_GROUNDING", phase: "SCRIMMAGE", player, team },
    rollRef,
    decisionRng: a.decisionRng,
  });
  const yardLine = groundingSpot(state.ballOn, a.dropDepthYards);
  log.foul({ kind: "INTENTIONAL_GROUNDING", player, team, when: "DURING_PLAY", yardLine, rollRef, flagged: judged.flagged });
  log.officialsCheck(judged.check);
  if (!judged.flagged) return { yardLine, flagged: false };
  const clock = groundingClock({
    tunables,
    period: officials.situation.period,
    snapSeconds: state.clockSeconds,
    secondsLeft: Math.max(0, state.clockSeconds - a.clockRunoff),
    scoreDifference: officials.situation.offenseScore - officials.situation.defenseScore,
  });
  const { record } = groundingOption({ snapSpot: state.ballOn, down: state.down, distance: state.distance, yardLine, rollRef, clock });
  const decision = toDecision(record);
  if (decision === null || decision.team !== "B") throw new GroundingError("a grounding flag is the defense's to choose on");
  const fields = toPenalty(record);
  if ("gap" in fields) throw new GroundingError(`the contract cannot write the grounding flag's record (${fields.gap})`);
  log.penaltyOption(rollRef, state.defenseTeam, decision.choice);
  log.penalty({ kind: "INTENTIONAL_GROUNDING", player, team, rollRef, ...fields });
  return fields.outcome === "ENFORCED" ? { yardLine, flagged: true, enforcement: fields.enforcement } : { yardLine, flagged: true };
}

/** What the game loop applies after a play whose stream carries a grounding flag (`groundingAfterPlay`). */
export interface GroundingAfterPlay {
  /** The `PENALTY`'s enforcement is a safety: the defense scores 2 and the offense kicks. */
  readonly safety: boolean;
  /** The runoff after the play's own clock (4-7-1 Item 1): 10 seconds when the defense took it, else 0. */
  readonly runoff: 0 | 10;
  /** The game clock waits for the snap (the rulebook's ON_SNAP); false when it starts on the ready signal. */
  readonly clockStopped: boolean;
}

/**
 * The game loop's reading of a play's grounding call, from the stream and the game's own facts: the play's one
 * grounding `FOUL`; when the officials flagged it, its `PENALTY_OPTION` and `PENALTY` (each naming the FOUL's
 * `rollRef`), checked against the rulebook's own option for the same down, spot and clock (`groundingOption`); then
 * the safety, the runoff and the clock. `undefined` when the play has no FOUL, or when it was not flagged (the play
 * stands, its clock as today's). `snapSeconds` is the game clock at the snap (the two-minute warning is read from it),
 * `secondsLeft` the game clock after the play's own runoff, `snapSpot`, `down` and `distance` the down as snapped,
 * `period` and `scoreDifference` the moment as the officials' context gave them.
 * Refuses a FOUL of another kind, two FOULs, a flag with no `PENALTY_OPTION` or `PENALTY`, and a choice or an
 * enforcement that is not the rulebook's.
 */
export function groundingAfterPlay(a: {
  readonly events: readonly MatchEventEnvelope[];
  readonly tunables: Tunables;
  readonly period: number;
  readonly snapSeconds: number;
  readonly secondsLeft: number;
  readonly snapSpot: number;
  readonly down: number;
  readonly distance: number;
  readonly scoreDifference: number;
}): GroundingAfterPlay | undefined {
  const events = a.events.map((e) => e.event);
  const fouls = events.flatMap((e) => (e.type === "FOUL" ? [e.payload] : []));
  if (fouls.length === 0) return undefined;
  const foul = fouls[0]!;
  if (fouls.length > 1 || foul.kind !== "INTENTIONAL_GROUNDING") {
    throw new GroundingError(`a play's one foul is a grounding call, not ${fouls.map((f) => f.kind).join(", ")}`);
  }
  if (!foul.flagged) return undefined;
  const choice = events.flatMap((e) =>
    e.type === "COACH_DECISION" && e.payload.kind === "PENALTY_OPTION" && e.payload.rollRef === foul.rollRef ? [e.payload.choice] : [],
  );
  const penalty = events.flatMap((e) => (e.type === "PENALTY" && e.payload.rollRef === foul.rollRef ? [e.payload] : []));
  if (choice.length !== 1 || penalty.length !== 1) {
    throw new GroundingError(`a flagged grounding names one PENALTY_OPTION and one PENALTY, not ${choice.length} and ${penalty.length}`);
  }
  const clock = groundingClock({ tunables: a.tunables, period: a.period, snapSeconds: a.snapSeconds, secondsLeft: a.secondsLeft, scoreDifference: a.scoreDifference });
  const { option, record } = groundingOption({ snapSpot: a.snapSpot, down: a.down, distance: a.distance, yardLine: foul.yardLine, rollRef: foul.rollRef, clock });
  if (option.id !== `${foul.rollRef}=${choice[0]!}`) {
    throw new GroundingError(`the stream's PENALTY_OPTION (${choice[0]!}) is not the rulebook's option (${option.id})`);
  }
  const fields = toPenalty(record);
  const flag = penalty[0]!;
  const written = { outcome: flag.outcome, freePlay: flag.freePlay, ...(flag.enforcement === undefined ? {} : { enforcement: flag.enforcement }) };
  if (JSON.stringify(written) !== JSON.stringify(fields)) {
    throw new GroundingError(`the stream's PENALTY (${JSON.stringify(written)}) is not the rulebook's (${JSON.stringify(fields)})`);
  }
  const after = option.result.clock;
  if (after === undefined) throw new GroundingError("the rulebook's option carries no clock");
  return { safety: flag.outcome === "ENFORCED" && flag.enforcement.safety, runoff: after.runoff, clockStopped: after.gameClockStarts === "ON_SNAP" };
}
