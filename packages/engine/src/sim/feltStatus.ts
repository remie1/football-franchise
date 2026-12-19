/**
 * ADR-089 distance build (D3b; engine-design.md 3.3): THE STATUS UNDER PRESSURE BY DISTANCE, with two horizons.
 *
 * The owner kept "Follows" on 2026-12-18: a loose rusher's warning stays the bundle's own `arrival.pressureWithinSeconds`
 * (the July rule's C + (C - I), 1.0 s on every pocket-1 bundle), never fitted. `pocket.places.pressure.pressureFeltSeconds`
 * (FITTED later) is the PRESSURE horizon of the men still in their blocks only. IMMEDIATE and COLLAPSING read the bundle's own
 * I and C for both. The status is the worst of the counter, the carved band floor, the live threats' arrival floor (the
 * bundle's own horizons) and the felt men's floor (the felt horizon). `resolve/pocket.ts` is untouched: this composes its
 * functions.
 */
import { pocketStatusFor, worsePocketStatus } from "../resolve/pocket.js";
import type { PocketStatusRung } from "../resolve/pocket.js";
import type { PassRushBandLabel } from "../resolve/passRush.js";
import { pocketFloorFromArrival } from "../resolve/rushThreat.js";
import type { Tunables } from "../tunables.js";

/** The bundle's tunables with the felt PRESSURE horizon in place of `arrival.pressureWithinSeconds`; built once a play. */
export function feltStatusTunables(tunables: Tunables, pressureFeltSeconds: number): Tunables {
  return { ...tunables, arrival: { ...tunables.arrival, pressureWithinSeconds: pressureFeltSeconds } } as Tunables; // `Tunables` types the shipped dial as its literal
}

/**
 * The status on `minTta` (the nearest live threat's time to arrival, `undefined` when none) and `minFelt` (the nearest felt
 * man's, `undefined` when none). With no felt man it is exactly `pocketStatusFor(tunables, ...)`.
 */
export function pocketStatusWithFelt(
  tunables: Tunables,
  feltTunables: Tunables,
  highestPressure: number,
  previousTickBands: readonly PassRushBandLabel[],
  minTta: number | undefined,
  minFelt: number | undefined,
): PocketStatusRung {
  const own = pocketStatusFor(tunables, highestPressure, previousTickBands, minTta);
  if (minFelt === undefined) return own;
  return worsePocketStatus(tunables, own, pocketFloorFromArrival(feltTunables, minFelt));
}
