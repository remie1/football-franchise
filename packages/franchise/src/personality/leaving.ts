/**
 * ADR-105 §7 (build step 5): what a retirement watch says to the teams before he has decided. A team that plans for his
 * exit, and every other team, counts on him less when it judges its men and a free agent (the view ahead, `cap/ahead.ts`),
 * and the first drafts as if he were gone (`draft/draftDay.ts`); a team that talked to him counts on him. The watches are
 * the day step's (`watch.ts`); this file reads only the memory's shape and the sizes, so the cap's and the draft's code
 * can read a watch without importing the day steps. Sizes: `RETIREMENT_WATCH`.
 */
import type { PersonalityMemory, WatchMemory } from "./memory.js";
import { RETIREMENT_WATCH } from "./rates.js";

/** His retirement watch with this team, the one that answers it (absent: none, or one from a team he has left). */
export function watchOf(memory: PersonalityMemory | undefined, id: string, team: string | undefined): WatchMemory | undefined {
  const w = memory?.watches?.[id];
  return w !== undefined && team !== undefined && w.team === team ? w : undefined;
}

/** The share of the coming seasons `team` counts him out for while he thinks about retiring (none off a watch, or for his own team once it has talked to him). */
export function leavingShare(memory: PersonalityMemory | undefined, id: string, team: string | undefined): number {
  const w = memory?.watches?.[id];
  return w === undefined || (w.team === team && w.answer === "TALK") ? 0 : RETIREMENT_WATCH.leaving;
}

/** Does `team` plan for the exit of this man of its own? */
export function plansForExit(memory: PersonalityMemory | undefined, id: string, team: string): boolean {
  return watchOf(memory, id, team)?.answer === "WAIT";
}
