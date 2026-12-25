/**
 * ADR-105 §6 (build step 4): what a rehab rift leaves behind, as his team reads it: lower when it judges its men (the
 * view ahead, `cap/ahead.ts`), and with no ties to him when it weighs a trade (`trades/market.ts`). The rifts are made
 * by the day step (`rehab.ts`); this file reads only the memory's shape and the sizes, so the cap's code can read a
 * rift without importing the day steps. Sizes: `REHAB.read`.
 */
import type { StaffState } from "@ff/contracts";
import type { PersonalityMemory } from "./memory.js";
import { REHAB } from "./rates.js";

/**
 * Does `team` still hold a rehab rift against him: one he had with it, in the season a decision today is for
 * (`decisionSeason`) or one of the `REHAB.read.seasons` before it?
 */
export function holdsRift(memory: PersonalityMemory | undefined, id: string, team: string | undefined, season: number): boolean {
  const r = memory?.rifts?.[id];
  return r !== undefined && team !== undefined && r.team === team && season <= r.season + REHAB.read.seasons;
}

/**
 * The share of a season his team counts him out for after a rift: a rift's usual weeks over the season's, half as much
 * again with a GM who will not have men who trust their own doctors, half as much with one who does not mind (his
 * tolerance for them, `TOLERANCE_KEYS.doctors`; the middle with no GM, or one who holds none yet).
 */
export function riftShare(gm: Pick<StaffState, "attributes"> | undefined, weeksPerSeason: number): number {
  const T = REHAB.read;
  const tolerance = gm?.attributes["toleranceDoctors"] ?? 50;
  return Math.min(1, T.weeks / Math.max(1, weeksPerSeason) * (1 + T.tolerance * (50 - tolerance) / 50));
}
