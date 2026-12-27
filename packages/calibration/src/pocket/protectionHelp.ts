/**
 * ADR-089 STEP 9, THE SPARE BLOCKER'S HELP AS THE STREAM STATES IT (M.26 R77, R80; AM-30 `rule.readers`).
 *
 * `PLAY_START.offense.help` names each `{ helper, rusher }` pair, present exactly under `pocket.protection`. A helped
 * rusher's POSITIVE tick margin on the gradual clock is divided by the divisor, and §4.0's approach card reads his
 * positive `pass_rush_rep` margin divided the same way; no die is added. Every calibration reader that rebuilds a tick
 * margin or an approach from the rep reads the pairs here and divides as the engine does. The engine's `sim/help.ts` is
 * off its barrel, so the two rules are restated (Iron Rule 1).
 */

/** The filed divisor (R77, `help.divisor`): what every step-9 arm plays. Readers with the tree read its own. */
export const PROTECTION_HELP_DIVISOR = 2;

/** A helped rusher's `pass_rush_rep` gain as the approach card reads it: divided when it is a gain, as it is otherwise. */
export function helpedRepMargin(repMargin: number, divisor: number): number {
  return repMargin > 0 ? Math.round(repMargin / divisor) : repMargin;
}

export interface HelpPair {
  readonly helper: string;
  readonly rusher: string;
}

/**
 * `PLAY_START.offense.help`, read structurally: `undefined` on a play with no such key (every bundle without the
 * block), a list (empty when nobody helps) with it. A pair without both ids is refused.
 */
export function helpOfPlayStart(payload: unknown): readonly HelpPair[] | undefined {
  if (typeof payload !== "object" || payload === null) return undefined;
  const offense = (payload as { readonly offense?: { readonly help?: unknown } }).offense;
  if (offense === undefined || offense.help === undefined) return undefined;
  if (!Array.isArray(offense.help)) throw new Error("PLAY_START.offense.help is not a list of { helper, rusher }");
  return (offense.help as readonly unknown[]).map((p) => {
    const pair = p as { readonly helper?: unknown; readonly rusher?: unknown };
    if (typeof pair.helper !== "string" || typeof pair.rusher !== "string") throw new Error("PLAY_START.offense.help holds a pair without a helper and a rusher");
    return { helper: pair.helper, rusher: pair.rusher };
  });
}

/** The helped rushers of a play, empty without the key. */
export function helpedRushersOf(payload: unknown): ReadonlySet<string> {
  return new Set((helpOfPlayStart(payload) ?? []).map((p) => p.rusher));
}
