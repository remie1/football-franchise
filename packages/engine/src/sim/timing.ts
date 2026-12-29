/**
 * ADR-089 M.34, THE PASSER'S TIMING STEP (`pocket.timing`): routes and reads at real times, and the hurried
 * throw. Pure functions only; no die is drawn and no event is written here. `sim/passPlay.ts` calls them only
 * behind the rules' `timing` (`sim/pocketRules.ts`), so every other rule set calls nothing in this file.
 *
 * THE LOOK CLOCK (`pace`). Seconds are continuous on the half-second tick. The play's first look costs
 * nothing: he is on his first read through the drop, so it ends when the route is ready. Each later look needs
 * `lookSecondsFor` seconds, accrued a fraction a tick so a change of pressure in mid-look is carried; a look
 * ends at the later of that and the route's ready time, one look at a time, none banked.
 */
import { getAttr } from "@ff/contracts";
import type { PlayerState } from "@ff/contracts";
import { ATTR } from "../attrs.js";
import { readCapacityPerTick } from "../resolve/qbRead.js";
import { nearestThreat, timeToArrival } from "../resolve/rushThreat.js";
import type { ArrivalClock } from "../resolve/rushThreat.js";
import type { TimingPaceTunables, Tunables } from "../tunables.js";
import type { ReadSystem, RouteDepthClass } from "../types.js";
import { guessesWithin, nearestByGuess, wholeTenths } from "./feel.js";
import type { GuessRule, GuessedThreat } from "./feel.js";

/** Float noise in the look's sums, in seconds or in looks. */
const EPSILON = 1e-9;

/** A time in seconds, to the millisecond, so sums of decimals land where they read. */
export function toMillisecondSeconds(seconds: number): number {
  return Math.round(seconds * 1000) / 1000;
}

/**
 * Seconds one look takes him: `lookSeconds` over his system's reads a tick (today's pressure delta and floor,
 * without the extra-reads term), less `spreadSeconds / ratingSd` a point of decisionMaking above
 * `qb.extraReads.baseline`, never below 0.
 */
export function lookSecondsFor(
  tunables: Tunables,
  pace: TimingPaceTunables,
  qb: PlayerState,
  system: ReadSystem,
  capacityDelta: number,
): number {
  const capacity = readCapacityPerTick(tunables, qb, system, capacityDelta, { extraReads: false });
  const above = getAttr(qb.attributes.values, ATTR.decisionMaking) - tunables.qb.extraReads.baseline;
  return Math.max(0, pace.lookSeconds / capacity - (pace.spreadSeconds / pace.ratingSd) * above);
}

/** The look in progress. */
export interface LookState {
  /** Seconds from the snap the fraction is accrued through. */
  readonly from: number;
  /** The fraction of the look done, 0 to 1. */
  readonly done: number;
  /** When the look's work was finished; he may still be waiting on the route. */
  readonly workDoneAt?: number;
}

/** A look begun at `at`. */
export function freshLook(at: number): LookState {
  return { from: at, done: 0 };
}

/** The look carried to `tick` at `lookSeconds` a look (this tick's): finished inside it, or further along. */
export function advanceLook(state: LookState, tick: number, lookSeconds: number): LookState {
  if (state.workDoneAt !== undefined || state.from > tick + EPSILON) return state;
  const available = Math.max(0, tick - state.from);
  const remaining = (1 - state.done) * lookSeconds;
  if (remaining <= available + EPSILON) {
    const at = toMillisecondSeconds(state.from + remaining);
    return { from: at, done: 1, workDoneAt: at };
  }
  return { from: tick, done: state.done + available / lookSeconds };
}

/** How far a depth class's route moved: the block's ready time less the doc's. A screen's does not move. */
export function readyShift(tunables: Tunables, pace: TimingPaceTunables, depthClass: RouteDepthClass, screen: boolean): number {
  return screen ? 0 : toMillisecondSeconds(pace.readySeconds[depthClass] - tunables.route.readySeconds[depthClass]);
}

/**
 * What the step adds to his count: the move of his first read's route, and the time each later look of his
 * system's progression got longer, `(maxReads - 1) x (lookSeconds - tickStepSeconds) / readsPerTick`.
 */
export function countShift(tunables: Tunables, pace: TimingPaceTunables, system: ReadSystem, firstReadShift: number): number {
  const s = tunables.qb.readSystem[system];
  return toMillisecondSeconds(firstReadShift + ((s.maxReads - 1) * (pace.lookSeconds - tunables.clock.tickStepSeconds)) / s.readsPerTick);
}

/** Half-ticks ahead of the break, counted up: a lead off the grid costs the half-tick it starts. */
export function leadHalfTicks(tunables: Tunables, leadSeconds: number): number {
  return Math.max(0, Math.ceil(leadSeconds / tunables.clock.tickStepSeconds - EPSILON));
}

/**
 * THE MAN HE FEELS CLOSING (`hurry`): the nearest of `men` (those he has registered or felt, free or in his
 * block) within `arrival.pressureWithinSeconds` of arriving, by his guess where he has one, else by the truth;
 * ties as must act's (`sim/sight.ts`'s `mustActSetter`). `undefined` when none is that close.
 */
export function feltClosing<T extends ArrivalClock & GuessedThreat>(
  tunables: Tunables,
  men: readonly T[],
  tick: number,
  guess?: GuessRule,
): T | undefined {
  const within = tunables.arrival.pressureWithinSeconds;
  const priority = tunables.arrival.simultaneousArrivalPriority;
  if (guess === undefined) {
    return nearestThreat(
      men.filter((m) => timeToArrival(m, tick) <= within + EPSILON),
      priority,
    );
  }
  const bound = wholeTenths(within, "arrival.pressureWithinSeconds");
  return nearestByGuess(
    guess,
    men.filter((m) => guessesWithin(guess, m, tick, bound)),
    tick,
    priority,
  );
}
