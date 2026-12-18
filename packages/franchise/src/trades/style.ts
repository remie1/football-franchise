/**
 * ADR-095 §3.3: a GM's front-office style, Traditional (0) to Analytic (100). One permanent trait,
 * held as an open rating key like the win-now lean, drawn on its own fork by his id so no existing
 * draw moves (owner, 2026-12-16 22:53Z: the analytics department is part of the GM's style, (a)).
 *
 * The owner's rule (22:59Z): analytic must not read as the good GM and traditional as the bad one.
 * Each is right about different things (ADR-095 §3.3's table); the many-season check balances them
 * (§10 step 7), trimming whichever side wins, never by a rule that makes one lose on purpose.
 *
 * The spread (center 50, sd 20) is CHOSEN.
 */
import { createRng, type StaffState } from "@ff/contracts";
import { clamp, normal } from "../staff/world.js";

export const FRONT_OFFICE_STYLE = "frontOfficeStyle";
export const FRONT_OFFICE_STYLE_STREAM = "franchise:frontOfficeStyle";
export const STYLE_CENTER = 50;
export const STYLE_SPREAD = 20;

/** His drawn style, 0..100, whole points. Pure: the same man and seed always give the same style. */
export function drawFrontOfficeStyle(s: Pick<StaffState, "id">, seed: string): number {
  const rng = createRng(seed, FRONT_OFFICE_STYLE_STREAM).fork(String(s.id));
  return Math.round(clamp(STYLE_CENTER + STYLE_SPREAD * normal(rng), 0, 100));
}

/** His style: the one he holds, or the draw. */
export function frontOfficeStyleOf(s: Pick<StaffState, "id" | "attributes">, seed: string): number {
  const held = s.attributes[FRONT_OFFICE_STYLE];
  return held !== undefined ? held : drawFrontOfficeStyle(s, seed);
}

/** How analytic he is, 0..1. */
export const analyticShare = (style: number): number => clamp(style, 0, 100) / 100;

/** -1 (fully traditional) .. 0 (the middle) .. 1 (fully analytic). */
export const styleLean = (style: number): number => (clamp(style, 0, 100) - STYLE_CENTER) / STYLE_CENTER;

/**
 * ADR-095 §2: how often a GM leads a call with a full offer rather than interest alone, as a share in
 * percent (0..100): the open key `tradeStyle`, drawn once on its own fork. The spread (center 50, sd 20)
 * is CHOSEN.
 */
export const TRADE_STYLE = "tradeStyle";
export const TRADE_STYLE_STREAM = "franchise:tradeStyle";

export function tradeStyleOf(s: Pick<StaffState, "id" | "attributes"> | undefined, seed: string): number {
  if (!s) return STYLE_CENTER;
  const held = s.attributes[TRADE_STYLE];
  if (held !== undefined) return held;
  const rng = createRng(seed, TRADE_STYLE_STREAM).fork(String(s.id));
  return Math.round(clamp(STYLE_CENTER + STYLE_SPREAD * normal(rng), 0, 100));
}
