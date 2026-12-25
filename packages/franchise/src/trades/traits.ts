/**
 * ADR-095 §3.3 and §4 (step 7): a GM's trade traits are his for his whole career.
 *
 * Each trait is drawn by his id on its own fork (`trades/style.ts`, `trades/pickValue.ts`), from the
 * seed of the day that reads it. Within one season that seed never changes, but each season of a
 * many-season walk plays on a seed of its own, so a GM read only through the draw would take a new
 * front-office style, a new pick chart, a new future-pick dial, a new habit of leading with an offer
 * and a new fear of the unknown (`trades/habits.ts`) every season. The design has one permanent trait
 * each. So the first time the market sees a seated GM, he holds what he drew as open keys on his
 * ratings (the way a president holds his cap leaning), and every later read takes what he holds: the
 * same draws on the day he is first seen, his own from then on, wherever the carousel seats him.
 *
 * The many-season check plays each seed twice (§3.3): with the styles as drawn, and again with every
 * style flipped (100 less the draw), so the same teams carry each style. A flipped GM's chart and dial
 * are drawn with his flipped style, so they lean as his style does. A style he already holds is never
 * flipped again.
 */
import type { StaffState } from "@ff/contracts";
import { gmOf } from "../cap/ahead.js";
import type { LeaguePeople } from "../season/people.js";
import { winNowLean } from "../winNow/lean.js";
import { RISK_AVERSION, riskAversionOf } from "./habits.js";
import { FUTURE_PICK_DIAL, GM_CURVE_NAMES, PICK_CURVE, drawFuturePickDial, drawPickCurve } from "./pickValue.js";
import { FRONT_OFFICE_STYLE, TRADE_STYLE, drawFrontOfficeStyle, tradeStyleOf } from "./style.js";

/** How the styles are drawn: as drawn, or each flipped (100 less the draw), for the many-season check's second run. */
export type StyleDraw = "drawn" | "flipped";

/** The open keys a GM holds his trade traits under. */
export const TRADE_TRAITS = [FRONT_OFFICE_STYLE, PICK_CURVE, FUTURE_PICK_DIAL, TRADE_STYLE, RISK_AVERSION] as const;

/** Does he hold every trade trait. */
export const holdsTradeTraits = (s: Pick<StaffState, "attributes">): boolean => TRADE_TRAITS.every((k) => s.attributes[k] !== undefined);

/**
 * A copy of him holding his trade traits: each one he holds is kept, each one he lacks is drawn as the
 * reads draw it (`frontOfficeStyleOf`, `pickCurveOf`, `futurePickDialOf`, `tradeStyleOf`, `riskAversionOf`), with his
 * style flipped when asked and he holds none yet. Himself when he holds them all.
 */
export function withTradeTraits(s: StaffState, seed: string, styles: StyleDraw = "drawn"): StaffState {
  if (holdsTradeTraits(s)) return s;
  const a = s.attributes;
  const drawn = drawFrontOfficeStyle(s, seed);
  const style = a[FRONT_OFFICE_STYLE] ?? (styles === "flipped" ? 100 - drawn : drawn);
  const curve = a[PICK_CURVE] ?? GM_CURVE_NAMES.indexOf(drawPickCurve(s, seed, style));
  const dial = a[FUTURE_PICK_DIAL] ?? drawFuturePickDial(s, seed, winNowLean(s, seed), style);
  const leads = a[TRADE_STYLE] ?? tradeStyleOf(s, seed);
  const risk = riskAversionOf(s, seed);
  return { ...s, attributes: { ...a, [FRONT_OFFICE_STYLE]: style, [PICK_CURVE]: curve, [FUTURE_PICK_DIAL]: dial, [TRADE_STYLE]: leads, [RISK_AVERSION]: risk } };
}

/**
 * The people with every seated GM holding his trade traits (`withTradeTraits`). The staff is changed
 * in both places the walk may keep it: `staff`, and the coaching world's staff, which stay one list
 * when they were one. The same people when every seated GM already holds them, or there is no staff.
 */
export function holdTradeTraits(people: LeaguePeople, seed: string, styles: StyleDraw = "drawn"): LeaguePeople {
  const staff = people.staff;
  if (!staff || staff.length === 0) return people;
  const changed = new Map<string, StaffState>();
  for (const t of people.teams) {
    const gm = gmOf(t.id, staff);
    if (gm && !holdsTradeTraits(gm)) changed.set(String(gm.id), withTradeTraits(gm, seed, styles));
  }
  if (changed.size === 0) return people;
  const swap = (list: readonly StaffState[]): StaffState[] => list.map((s) => changed.get(String(s.id)) ?? s);
  const next = swap(staff);
  const coaching = people.coaching;
  if (!coaching) return { ...people, staff: next };
  const world = coaching.world;
  return { ...people, staff: next, coaching: { ...coaching, world: { ...world, staff: world.staff === staff ? next : swap(world.staff) } } };
}
