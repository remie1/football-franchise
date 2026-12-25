/**
 * ADR-089 distance build, D5 (engine-design.md 6.1): giving ground, a move straight back, as a row of must act's own list.
 *
 * It is a row, never a die: the pick's one `movement/t<tick>:movement` d100 ranks it with the rest. It is offered only when
 * `passPlay.ts` finds it open (the leaf on, unused this play, a felt man in his block or a bull rusher in front of him
 * setting must act and shutting the climb lane).
 */
import type { SightResponseAppeal } from "./sight.js";

/**
 * Must act's own list with GIVE_GROUND at `appeal` (its own spec through `appealFrom` at the pick's urgency, computed by
 * the caller) beside the list it joins. Best first; a tie puts it after SLIDE_POCKET and before ESCAPE, SIDESTEP and
 * THROWAWAY (the order of `sim/sight.ts`'s own list), so the others keep their places among themselves. No die.
 */
export function rankWithGiveGround(ranked: readonly SightResponseAppeal[], appeal: number): SightResponseAppeal[] {
  const row: SightResponseAppeal = { response: "GIVE_GROUND", appeal };
  const after = (r: SightResponseAppeal): boolean => r.response === "ESCAPE" || r.response === "SIDESTEP" || r.response === "THROWAWAY";
  const at = ranked.findIndex((r) => r.appeal < appeal || (r.appeal === appeal && after(r)));
  return at < 0 ? [...ranked, row] : [...ranked.slice(0, at), row, ...ranked.slice(at)];
}
