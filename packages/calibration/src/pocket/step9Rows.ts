/**
 * ADR-089 STEP 9'S THREE ROWS (`bands.ts`'s `FUTURE_ROWS` due by step 9; M.26 R80; AM-30 `rule.readers`), from the step-9
 * fold: `row:p2s_by_blitz`, `row:p2s_by_deep_routes` and `row:beat_time_by_lane`. Pressure is the new count, the registry's
 * beside. Shares are percentages with their binomial standard error, without game clustering.
 */
import type { Reading } from "./judgmentGrade.js";
import { emptyCell9, LANE_KEYS, STEP9_CELL_KEYS, type LaneKey, type LaneTally, type Step9Cell, type Step9Fold } from "./step9Fold.js";

/** One group's cells summed over the games. */
export function sumGroup(games: Step9Fold["games"], group: string): Step9Cell {
  const out = emptyCell9();
  for (const g of games) {
    const c = g[group];
    if (c === undefined) continue;
    for (const k of STEP9_CELL_KEYS) out[k] += c[k];
  }
  return out;
}

export const shareReading = (k: number, n: number): Reading => {
  if (n <= 0) return { value: null, se: null, n };
  const p = k / n;
  return { value: 100 * p, se: 100 * Math.sqrt(Math.max(0, p * (1 - p)) / n), n };
};

export interface PressureRow {
  readonly dropbacks: number;
  readonly pressured: number;
  readonly sacks: number;
  readonly pressuredShare: Reading;
  readonly p2s: Reading;
  readonly registry: { readonly pressuredShare: Reading; readonly p2s: Reading };
}

export function pressureRow(c: Step9Cell): PressureRow {
  return {
    dropbacks: c.dropbacks,
    pressured: c.pressured,
    sacks: c.sacks,
    pressuredShare: shareReading(c.pressured, c.dropbacks),
    p2s: shareReading(c.pressuredSacks, c.pressured),
    registry: { pressuredShare: shareReading(c.regPressured, c.dropbacks), p2s: shareReading(c.regPressuredSacks, c.regPressured) },
  };
}

export interface LaneRow {
  readonly matchups: number;
  readonly beaten: number;
  /** Matchups beaten, per 100 blocked at the snap. */
  readonly beatRate: Reading;
  /** The mean first winning tick over the beaten, seconds. */
  readonly beatSeconds: number | null;
  /** `pass_rush_tick` reps in the winning band, per 100 (the `pbwr_sim_only` reading). */
  readonly winShare: Reading;
  readonly ticks: number;
}

export function laneRow(t: LaneTally): LaneRow {
  return {
    matchups: t.matchups,
    beaten: t.beaten,
    beatRate: shareReading(t.beaten, t.matchups),
    beatSeconds: t.beaten === 0 ? null : t.beatSeconds / t.beaten,
    winShare: shareReading(t.winTicks, t.ticks),
    ticks: t.ticks,
  };
}

export interface Step9Rows {
  readonly "row:p2s_by_blitz": { readonly none: PressureRow; readonly blitz: PressureRow; readonly fiveOrMore: PressureRow };
  readonly "row:p2s_by_deep_routes": { readonly none: PressureRow; readonly one: PressureRow; readonly two: PressureRow; readonly threeUp: PressureRow };
  readonly "row:beat_time_by_lane": Readonly<Record<LaneKey, LaneRow>>;
}

export function step9Rows(fold: Step9Fold): Step9Rows {
  const row = (group: string): PressureRow => pressureRow(sumGroup(fold.games, group));
  return {
    "row:p2s_by_blitz": { none: row("NO_BLITZ"), blitz: row("BLITZ"), fiveOrMore: row("FIVE_UP") },
    "row:p2s_by_deep_routes": { none: row("DEEP_0"), one: row("DEEP_1"), two: row("DEEP_2"), threeUp: row("DEEP_3_UP") },
    "row:beat_time_by_lane": Object.fromEntries(LANE_KEYS.map((k) => [k, laneRow(fold.lanes[k])])) as Record<LaneKey, LaneRow>,
  };
}
