/**
 * ADR-089 step 7: THE HEMMED-IN SHARE (`pocket -- --step 7 --hemmed-share`, plan §9): on H0's streams,
 * the hemmed-in ticks (a clean expiry with his escape spent, where no throw to a man at the expiry bar
 * comes first, the same case step 6's S-20 reads) and those with no route at its break, by step 6's own
 * legality reader (`throwawayLegalAt`): the share AM-21's grounding call reads (a throwaway there is the
 * wrong throwaway) before AM-21 is filed. A plain fold over a game's events; `step7.ts`'s `runHemmedShare`
 * plays H0 under it, and is refused before the lift.
 */
import type { GameSnapshot, Tunables } from "@ff/engine";
import type { MatchEventEnvelope } from "@ff/contracts";
import { s2ContextOf } from "./s2Stream.js";
import { s5DropbacksOf } from "./s5Stream.js";
import { throwBeforeCleanPick } from "./s6Checks.js";
import { outsOf, readS6Play, throwawayLegalAt } from "./s6Stream.js";
import { playsOf, readDropback } from "./throwClass.js";

export interface HemmedShareFold {
  dropbacks: number;
  /** Clean expiries with his escape spent and no D23 throw first: H0's hemmed-in ticks. */
  hemmedTicks: number;
  /** Of them, the ticks on which no eligible route has reached its break (`throwawayLegalAt` false). */
  noRoute: number;
  /** Of them, by what the expiry did (HOLD, THROWAWAY, ...). */
  byOutcome: Record<string, { ticks: number; noRoute: number }>;
}

export function emptyHemmedShareFold(): HemmedShareFold {
  return { dropbacks: 0, hemmedTicks: 0, noRoute: 0, byOutcome: {} };
}

/** One game into the fold. */
export function foldHemmedShareGame(fold: HemmedShareFold, events: readonly MatchEventEnvelope[], tunables: Tunables, snapshot: GameSnapshot): void {
  const cap = outsOf(tunables)?.escapeCap;
  const x5s = s5DropbacksOf(events, s2ContextOf(tunables, snapshot));
  const byPlay = new Map(x5s.map((x) => [x.playId, x]));
  for (const play of playsOf(events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    fold.dropbacks += 1;
    const s6 = readS6Play(play.events, tunables);
    const x5 = byPlay.get(d.playId);
    if (cap === undefined || s6 === undefined || x5 === undefined) continue;
    for (const e of x5.cleanExpiries) {
      const spentBefore = s6.escapes.filter((r) => r.tick < e.tick - 1e-9 && r.spends).length;
      if (spentBefore < cap.maxPerPlay) continue;
      if (throwBeforeCleanPick(tunables, e)) continue;
      fold.hemmedTicks += 1;
      const none = !throwawayLegalAt(d, e.tick, x5.floorSeconds, tunables);
      if (none) fold.noRoute += 1;
      const cell = (fold.byOutcome[e.outcome] ??= { ticks: 0, noRoute: 0 });
      cell.ticks += 1;
      if (none) cell.noRoute += 1;
    }
  }
}

export function hemmedShareSummary(fold: HemmedShareFold): Readonly<Record<string, unknown>> {
  const pct = (n: number, d: number): number | null => (d === 0 ? null : Number(((100 * n) / d).toFixed(2)));
  return {
    dropbacks: fold.dropbacks,
    hemmedTicks: fold.hemmedTicks,
    hemmedPer1000Dropbacks: fold.dropbacks === 0 ? null : Number(((1000 * fold.hemmedTicks) / fold.dropbacks).toFixed(2)),
    noRoute: fold.noRoute,
    noRouteShare: pct(fold.noRoute, fold.hemmedTicks),
    // Binomial SE of the share, in percentage points, treating ticks as independent (they cluster by play, so it is a floor).
    noRouteShareSE: fold.hemmedTicks === 0 ? null : Number((100 * Math.sqrt(((fold.noRoute / fold.hemmedTicks) * (1 - fold.noRoute / fold.hemmedTicks)) / fold.hemmedTicks)).toFixed(3)),
    byOutcome: Object.fromEntries(Object.entries(fold.byOutcome).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, c]) => [k, { ...c, noRouteShare: pct(c.noRoute, c.ticks) }])),
    reading: "MEASURED on H0's streams: hemmed-in ticks are clean expiries with his escape spent where no D23 throw comes first; a tick has no route when no eligible receiver's route has reached its break (step 6's throwawayLegalAt)",
  };
}
