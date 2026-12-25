/**
 * ADR-089 M.17, the quarterback's judgment (`pocket.judgment`, R45 and R46): the throwaway appeal the
 * alarm, must act, the contact choice and the pursuit deadline read under it. No die.
 */
import type { AppealSpec } from "../resolve/pocketMovement.js";
import { JUDGMENT_THROWAWAY_TERMS } from "../tunables.js";
import type { JudgmentThrowawayTunables, Tunables } from "../tunables.js";

/**
 * The fitted base, the piece's terms (`JUDGMENT`: decisionMaking over 2, no awareness; `TODAYS`: those
 * of `pocketMovement.appeal.throwaway`) and today's urgency slope (8 a step).
 */
export function judgmentThrowawayAppeal(tunables: Tunables, throwaway: JudgmentThrowawayTunables): AppealSpec {
  const todays = tunables.pocketMovement.appeal.throwaway;
  return {
    base: throwaway.base,
    terms: throwaway.terms === "JUDGMENT" ? JUDGMENT_THROWAWAY_TERMS : todays.terms,
    perUrgencyStep: todays.perUrgencyStep,
  };
}
