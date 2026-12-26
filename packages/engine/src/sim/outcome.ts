/**
 * THE ONE OWNER OF THE BALL TRANSITION.
 *
 * Until this file existed there were two copies of these rules —
 * `applyOutcome` in `sim/passPlay.ts` and `applyRunOutcome` in `sim/runPlay.ts`
 * — and they had already drifted: the run copy had no turnover branch at all,
 * which was invisible only because §13/§14 specify no fumble (ADR-010) so a
 * carry could not turn the ball over. The day one does, the two copies produce
 * two different `newState`s from the same event stream.
 *
 * That is not a tidiness argument. Replay verification is "re-run the stream and
 * check you land in the same state"; two transition functions make the answer
 * depend on which one ran (FANTASY-GATE-PHASE1 §3.11).
 *
 * WHAT THIS FUNCTION OWNS: the spot, the clock, the down, the distance, and the
 * possession flip on a turnover.
 *
 * ADR-089 step 7, 2.15 (plan §2.15; D-o (c)): it also takes a flag's enforcement, the grounding call's only,
 * absent under every earlier rules set, and gives the enforced spot, down and distance; the game loop reads
 * the safety from the play's PENALTY and applies the runoff and the clock (`sim/grounding.ts`).
 *
 * WHAT IT DOES NOT OWN, because they are GAME rules rather than PLAY rules and
 * live in `game/simulateGame.ts`: the end of a series (this function will hand
 * you `down: 5`; turning that into a turnover on downs needs to know a series is
 * four downs), the scoreboard, a safety, and everything about drives, periods
 * and kickoffs. Splitting it there keeps one owner per rule rather than one
 * owner per layer.
 */
import type { PenaltyEnforcement } from "@ff/contracts";
import type { Tunables } from "../tunables.js";
import { clamp } from "../rolls.js";
import { firstDownDistance } from "./situation.js";
import type { MatchGameState } from "../types.js";

/** What one play did to the ball. Produced by both simulators. */
export interface PlayOutcome {
  readonly yards: number;
  readonly turnover: boolean;
  readonly clockRunoff: number;
  /** Points scored ON THE PLAY, by whoever had the ball. Absent means none. */
  readonly score?: number;
}

export function applyPlayOutcome(
  tunables: Tunables,
  state: MatchGameState,
  outcome: PlayOutcome,
  nextSeq: number,
  enforcement?: PenaltyEnforcement,
): MatchGameState {
  const ballOn = clamp(state.ballOn + outcome.yards, 0, 100);
  const clockSeconds = Math.max(0, state.clockSeconds - outcome.clockRunoff);
  // ADR-091 step S-a: what happened at the line belongs to the play just run, never to the next one, and so
  // does the officials' context (ADR-089 step 7, 2.15).
  // ADR-089 step 8a: nor are the period, the score and the two-minute flag, which are the snap's own; on a
  // turnover the sides swap, so a carried score would be the wrong way round.
  const {
    atTheLine: _played,
    officials: _officials,
    period: _period,
    offenseScore: _offenseScore,
    defenseScore: _defenseScore,
    twoMinute: _twoMinute,
    ...carried
  } = state;
  const base = {
    ...carried,
    nextEventSeq: nextSeq,
    playNumber: state.playNumber + 1,
    clockSeconds,
  };

  // ADR-089 step 7, 2.15 (plan §2.15; D-o (c)): a flag the rulebook enforced on the play, the grounding call's
  // only. The play's own result is an incomplete pass, so the ball was dead at the previous spot: a safety leaves
  // it at the goal line (the game loop scores it and kicks, reading no down or distance), and loss of down marks
  // it back `yards` from the previous spot, the line to gain kept.
  if (enforcement !== undefined) {
    if (outcome.turnover || outcome.yards !== 0 || outcome.score !== undefined) {
      throw new Error("@ff/engine: an enforcement rides only on a play whose own result is an incomplete pass");
    }
    if (enforcement.safety) return { ...base, ballOn: 0, down: state.down, distance: state.distance };
    if (enforcement.spot !== "PREVIOUS_SPOT" || enforcement.down !== "LOSS_OF_DOWN" || !(enforcement.yards > 0 && enforcement.yards < state.ballOn)) {
      throw new Error(`@ff/engine: only intentional grounding's enforcement is built (loss of down from the previous spot), not ${JSON.stringify(enforcement)}`);
    }
    return { ...base, ballOn: state.ballOn - enforcement.yards, down: state.down + 1, distance: state.distance + enforcement.yards };
  }

  if (outcome.turnover) {
    return {
      ...base,
      offenseTeam: state.defenseTeam,
      defenseTeam: state.offenseTeam,
      ballOn: 100 - ballOn,
      down: 1,
      distance: firstDownDistance(tunables, 100 - ballOn, tunables.result.firstDownResetsDistance),
    };
  }

  const gotFirstDown = outcome.yards >= state.distance;
  return {
    ...base,
    ballOn,
    down: gotFirstDown ? 1 : state.down + 1,
    distance: gotFirstDown
      ? firstDownDistance(tunables, ballOn, tunables.result.firstDownResetsDistance)
      : Math.max(1, state.distance - outcome.yards),
  };
}
