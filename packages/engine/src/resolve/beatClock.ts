/**
 * ADR-089 — THE PLAY CLOCK'S TICK GRID, AS THE BLOCK CLOCK READS IT (`pocket-1` only): the first tick
 * at or after a time in seconds. `resolve/lateBlock.ts` reads it for a late block's engage tick (`t_e`).
 */
import type { Tunables } from "../tunables.js";

/** The play clock's grid, from `tunables.clock`. */
export interface ClockGrid {
  readonly firstTick: number;
  readonly tickStepSeconds: number;
  readonly maxTick: number;
}

/** Ticks compare to within this, as calibration's `beatTickOf` does. */
const TICK_TOLERANCE = 1e-9;

function roundTick(t: number): number {
  return Number(t.toFixed(6));
}

export function clockGridOf(tunables: Tunables): ClockGrid {
  const c = tunables.clock;
  return { firstTick: c.firstTick, tickStepSeconds: c.tickStepSeconds, maxTick: c.maxTick };
}

/**
 * The first tick at or after T (1e-9 tolerance), or `undefined` when T is past the last tick of
 * the play. The same arithmetic as calibration's `beatTickOf`.
 */
export function beatTickOf(tunables: Tunables, T: number): number | undefined {
  if (!Number.isFinite(T)) throw new RangeError(`@ff/engine: a breaking time must be finite, got ${String(T)}`);
  const clock = clockGridOf(tunables);
  const n = Math.max(0, Math.ceil((T - clock.firstTick) / clock.tickStepSeconds - TICK_TOLERANCE));
  const tick = roundTick(clock.firstTick + n * clock.tickStepSeconds);
  return tick > clock.maxTick + TICK_TOLERANCE ? undefined : tick;
}
