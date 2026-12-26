/**
 * ADR-089 STEP 8b: WHAT IS COUNTED (M.22 R66, R69, R70; M.23 R71; AM-29 `rule.readers`). A renderer of the event stream, one
 * game at a time: the by-down rows at 7 to 10 to go (goal-to-go left out), third down by distance, the situation windows of
 * section 2.4, the league's totals, the throwaways by place and the three pieces of the term `s`, recomputed from the
 * stream alone (`PLAY_START.situation`, `PERIOD_START`, `SCORE`). Nothing here reads a rating. The judgment fold and step
 * 8a's are beside it.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { BY_DOWN_DISTANCE, downGroupOf, situationWindowOf, type SituationWindow } from "../metrics/collect.js";
import { judgmentDropbackOf } from "./judgmentFold.js";
import { inHalfEndAt, snapStatesOf } from "./situationShift.js";
import { SITUATION_DISTANCE_CAP } from "./step8bArms.js";
import { playsOf, readDropback, releaseTickOf } from "./throwClass.js";

export const STEP8B_CELL_KEYS = Object.freeze([
  "dropbacks", "sacks", "throwaways", "attempts", "release",
  // The new count's pressured dropbacks (the graded one).
  "pressured", "pressuredSacks", "pressuredThrowaways", "pressuredAttempts", "pressuredRelease",
  // The registry's: a worst POCKET_STATUS not CLEAN.
  "regPressured", "regPressuredSacks", "regPressuredThrowaways", "regPressuredAttempts", "regPressuredRelease",
] as const);
export type Step8bCellKey = (typeof STEP8B_CELL_KEYS)[number];
export type Step8bCell = Record<Step8bCellKey, number>;

export const THIRD_BANDS = Object.freeze(["THIRD_1_2", "THIRD_3_4", "THIRD_5_6", "THIRD_7_10", "THIRD_11_UP"] as const);
export const DOWN_ROWS = Object.freeze(["EARLY", "THIRD", "FOURTH"] as const);
export const WINDOW_ROWS = Object.freeze(["HALF_END_TRAILING", "HALF_END_LEVEL_OR_LEADING", "Q1Q3_END", "REST", "OVERTIME"] as const satisfies readonly SituationWindow[]);
export type Step8bGroup = "ALL" | (typeof DOWN_ROWS)[number] | (typeof THIRD_BANDS)[number] | (typeof WINDOW_ROWS)[number];

export const THROWAWAY_PLACES = Object.freeze(["mustAct", "contact", "deadline", "alarm", "hemmed", "clock", "other"] as const);
export type ThrowawayPlace = (typeof THROWAWAY_PLACES)[number];

/** A throwaway's place, by its `rollRef`'s label (R66, R70). */
export function placeOf(rollRef: string | undefined): ThrowawayPlace {
  if (rollRef === undefined) return "clock";
  if (rollRef.endsWith(":movement")) return "mustAct";
  if (rollRef.endsWith(":contact")) return "contact";
  if (rollRef.endsWith(":deadline")) return "deadline";
  if (rollRef.endsWith(":alarm")) return "alarm";
  if (rollRef.endsWith(":hemmed")) return "hemmed";
  return "other";
}

/** One dropback's pieces of `s`, the facts it reads and no rating: `<yards counted>|<half's end>|<behind in it>`. */
export interface TermFacts {
  readonly sticksYards: number;
  readonly halfEnd: boolean;
  readonly behind: boolean;
}
export const termKeyOf = (f: TermFacts): string => `${String(f.sticksYards)}|${f.halfEnd ? "1" : "0"}|${f.behind ? "1" : "0"}`;
export function termFactsOfKey(key: string): TermFacts {
  const [yards, halfEnd, behind] = key.split("|");
  return { sticksYards: Number(yards), halfEnd: halfEnd === "1", behind: behind === "1" };
}

/** R66's pieces at a snap: a half's end is the last `twoMinuteSeconds` of the second and fourth periods and of every overtime period. */
export function termFactsAt(tunables: Tunables, f: { readonly down: number; readonly distance: number; readonly period: number; readonly clockSeconds: number; readonly margin: number }): TermFacts {
  const halfEnd = inHalfEndAt(tunables, f.period, f.clockSeconds);
  return {
    sticksYards: f.down === 3 || f.down === 4 ? Math.min(f.distance, SITUATION_DISTANCE_CAP) : 0,
    halfEnd,
    behind: halfEnd && f.margin < 0,
  };
}

export interface Step8bFold {
  /** One entry per game, in the corpus's order: the groups that hold a dropback. */
  games: Partial<Record<Step8bGroup, Step8bCell>>[];
  places: Record<ThrowawayPlace, number>;
  /** Dropbacks by the pieces of `s` (`termKeyOf`), goal-to-go included. */
  term: Record<string, number>;
}

export const emptyCell = (): Step8bCell => Object.fromEntries(STEP8B_CELL_KEYS.map((k) => [k, 0])) as Step8bCell;
export const emptyStep8bFold = (): Step8bFold => ({
  games: [],
  places: Object.fromEntries(THROWAWAY_PLACES.map((p) => [p, 0])) as Record<ThrowawayPlace, number>,
  term: {},
});

export function bandOf(distance: number): (typeof THIRD_BANDS)[number] {
  if (distance <= 2) return "THIRD_1_2";
  if (distance <= 4) return "THIRD_3_4";
  if (distance <= 6) return "THIRD_5_6";
  if (distance <= 10) return "THIRD_7_10";
  return "THIRD_11_UP";
}

/** The groups a dropback falls in: the league, its by-down row, its third-down band and its window. */
export function groupsOf(f: { readonly down: number; readonly distance: number; readonly ballOn: number; readonly window: SituationWindow }): readonly Step8bGroup[] {
  const out: Step8bGroup[] = ["ALL", f.window as Step8bGroup];
  if (f.ballOn + f.distance < 100) {
    const down = downGroupOf(f.down);
    if (down !== null && f.distance >= BY_DOWN_DISTANCE.min && f.distance <= BY_DOWN_DISTANCE.max) out.push(down);
    if (f.down === 3) out.push(bandOf(f.distance));
  }
  return out;
}

/** One game into the fold. */
export function foldStep8bGame(fold: Step8bFold, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  const snaps = snapStatesOf(events);
  const game: Partial<Record<Step8bGroup, Step8bCell>> = {};
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const snap = snaps.get(slice.playId);
    if (snap === undefined) throw new Error(`step 8b's fold: play ${slice.playId} has no snap state (no GAME_START, PERIOD_START or PLAY_START before it)`);
    const margin = snap.margin;
    const situation = { down: d.start.down, distance: d.start.distance, ballOn: d.start.ballOn, period: snap.period, clockSeconds: d.start.clockSeconds, margin };

    const key = termKeyOf(termFactsAt(tunables, situation));
    fold.term[key] = (fold.term[key] ?? 0) + 1;

    let releaseSeconds: number | undefined;
    let ref: string | undefined;
    for (const { event } of slice.events) {
      if (event.type === "THROW") releaseSeconds = (event.payload as { readonly releaseSeconds?: number }).releaseSeconds;
      else if (event.type === "THROWAWAY") ref = (event.payload as { readonly rollRef?: string }).rollRef;
    }
    if (d.throwawayTick !== undefined) fold.places[placeOf(ref)] += 1;

    const c = judgmentDropbackOf(slice.events, d, false).counts;
    const tick = releaseTickOf(d);
    const release = tick === undefined ? undefined : (releaseSeconds ?? tick);
    const attempt = release === undefined ? 0 : 1;
    const reg = d.statuses.some((s) => s.status !== "CLEAN") ? 1 : 0;
    const thrownAway = c.throwaways;
    for (const g of groupsOf({ ...situation, window: situationWindowOf(snap.period, d.start.clockSeconds, margin) })) {
      const cell = (game[g] ??= emptyCell());
      cell.dropbacks += 1;
      cell.sacks += c.sacks;
      cell.throwaways += thrownAway;
      cell.attempts += attempt;
      cell.release += release ?? 0;
      cell.pressured += c.pressured;
      cell.pressuredSacks += c.pressuredSacks;
      cell.pressuredThrowaways += c.pressuredThrowaways;
      cell.pressuredAttempts += c.pressured * attempt;
      cell.pressuredRelease += c.pressured * (release ?? 0);
      cell.regPressured += reg;
      cell.regPressuredSacks += reg * c.sacks;
      cell.regPressuredThrowaways += reg * thrownAway;
      cell.regPressuredAttempts += reg * attempt;
      cell.regPressuredRelease += reg * (release ?? 0);
    }
  }
  fold.games.push(game);
}
