/**
 * ADR-089 STEP 8b: THE SITUATION TERM RESTATED FROM THE STREAM (M.22 R66, M.23). Calibration's own restatement of the
 * engine's `situationSeconds` (off its barrel, Iron Rule 1), from the facts the stream states: the down, distance and
 * clock of `PLAY_START.situation`, the period of `PERIOD_START` and the score of `SCORE`. The engine publishes no shift.
 * The step-7 restatements (must act's count, the deadline's ranking) read it, so their proofs hold on a tree with the
 * block; on every tree without it the shift is 0 and they read as before. No rating is read.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";

/** A play's period and the offense's score margin at its snap. */
export interface SnapState {
  readonly period: number;
  /** The offense's score less the defense's. */
  readonly margin: number;
}

/** Every play's snap state, by play id, from one game's events. */
export function snapStatesOf(events: readonly MatchEventEnvelope[]): ReadonlyMap<string, SnapState> {
  const out = new Map<string, SnapState>();
  let home: string | undefined;
  let score = { home: 0, away: 0 };
  let period = 0;
  for (const { event } of events) {
    switch (event.type) {
      case "GAME_START":
        home = String(event.payload.home);
        score = { home: 0, away: 0 };
        break;
      case "PERIOD_START":
        period = event.payload.period;
        break;
      case "SCORE":
        score = { home: event.payload.home, away: event.payload.away };
        break;
      case "PLAY_START": {
        const offense = (event.payload as { readonly offense?: { readonly team?: unknown } }).offense?.team;
        if (offense === undefined || home === undefined || period === 0) break;
        out.set(event.playId, { period, margin: String(offense) === home ? score.home - score.away : score.away - score.home });
        break;
      }
      default:
        break;
    }
  }
  return out;
}

/** A half's last `twoMinuteSeconds`: the second and fourth periods and every overtime period (R66, step 8a's flag). */
export function inHalfEndAt(tunables: Tunables, period: number, clockSeconds: number): boolean {
  const G = tunables.game;
  return (period === G.periodsInRegulation / 2 || period >= G.periodsInRegulation) && clockSeconds <= G.twoMinuteSeconds;
}

export interface SnapFacts {
  readonly down: number;
  readonly distance: number;
  readonly clockSeconds: number;
}

/** `s`, in seconds, at a snap under the tree's block; 0 without one. Throws where the block is carried and the snap state is not known. */
export function situationShiftOf(tunables: Tunables, snap: SnapFacts, state: SnapState | undefined, where: string): number {
  const block = tunables.pocket.situation;
  if (block === undefined) return 0;
  if (state === undefined) throw new Error(`${where}: the situation term (pocket.situation) reads the period and the score at the snap, which this reading was not given`);
  const { weights, distanceCap, mix } = block;
  const sticks = snap.down === 3 || snap.down === 4 ? Math.min(snap.distance, distanceCap) / distanceCap : 0;
  const halfEnd = inHalfEndAt(tunables, state.period, snap.clockSeconds);
  const behind = halfEnd && state.margin < 0;
  const own = weights.sticks * sticks + weights.halfEnd * (halfEnd ? 1 : 0) + weights.trailingLate * (behind ? 1 : 0);
  const league = weights.sticks * mix.sticksFactor + weights.halfEnd * mix.halfEnd + weights.trailingLate * mix.trailingLate;
  return own - league;
}
