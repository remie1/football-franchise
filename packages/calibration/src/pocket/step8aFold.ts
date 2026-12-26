/**
 * ADR-089 STEP 8a: WHAT IS COUNTED (M.20 R60 to R63; AM-28 `rule.readers`). A renderer of the event stream, one game at a
 * time: M9's windows (`m9Situation.ts`), the throwaway comparator by window, the two-minute flag's proof, the goal-to-go
 * distance's proof, the huddle read between snaps, first-and-goal snaps and points. The judgment fold is beside it
 * (`judgmentFold.ts`).
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { M9_WINDOWS, m9GameOf, windowOf, type M9Window, type WindowCounts } from "./m9Situation.js";
import { newCountOf } from "./s7Rows.js";
import { playsOf, readDropback } from "./throwClass.js";

export const COMPARATOR_WINDOWS = ["Q1Q3_END", "REST"] as const satisfies readonly M9Window[];
export type ComparatorWindow = (typeof COMPARATOR_WINDOWS)[number];

export interface ComparatorCounts {
  /** The registry's `situation_q1q3_last_two`: pressure is a worst POCKET_STATUS not CLEAN. */
  pressured: number;
  pressuredThrowaways: number;
  /** The same on the new count's pressured dropbacks (AM-18 `newCount`). */
  newPressured: number;
  newPressuredThrowaways: number;
}
export type ComparatorGame = Record<ComparatorWindow, ComparatorCounts>;

export interface FlagCounts {
  snaps: number;
  /** Snaps whose situation carries the `twoMinute` key, and those where it is true. */
  carried: number;
  up: number;
  /** True outside the last two minutes of a half (a snap with no published clock counts in `noClock`). */
  upOutsideHalves: number;
  /** Carried snaps that differ from the halves' rule, and from the per-quarter rule. */
  offHalvesRule: number;
  offQuarterRule: number;
  noClock: number;
}

export interface DistanceCounts {
  snaps: number;
  /** Snaps whose distance is above 100 less `ballOn`. */
  above: number;
  firstAbove: string[];
  /** Interceptions, and those whose next scrimmage snap has fewer than 10 yards to the goal line, with its distance. */
  interceptions: number;
  inside10: number;
  inside10Distances: number[];
}

export interface HuddleCounts {
  gaps: number;
  seconds: number;
  zero: number;
  huddle: number;
  twoMinuteHuddle: number;
  other: number;
}

export interface FirstAndGoal {
  snaps: number;
  /** Distance below, equal to and above the yards to the goal line. */
  below: number;
  equal: number;
  above: number;
  distanceSum: number;
  yardsSum: number;
}

export interface Step8aFold {
  /** One entry per game, in the corpus's order: the windows of M9's three rows, the comparator and the huddle. */
  games: Record<M9Window, WindowCounts>[];
  comparator: ComparatorGame[];
  flag: FlagCounts;
  distance: DistanceCounts;
  huddle: Record<M9Window, HuddleCounts>;
  firstAndGoal: FirstAndGoal;
  points: number;
}

const emptyComparator = (): ComparatorCounts => ({ pressured: 0, pressuredThrowaways: 0, newPressured: 0, newPressuredThrowaways: 0 });
const emptyHuddle = (): HuddleCounts => ({ gaps: 0, seconds: 0, zero: 0, huddle: 0, twoMinuteHuddle: 0, other: 0 });

export function emptyStep8aFold(): Step8aFold {
  return {
    games: [],
    comparator: [],
    flag: { snaps: 0, carried: 0, up: 0, upOutsideHalves: 0, offHalvesRule: 0, offQuarterRule: 0, noClock: 0 },
    distance: { snaps: 0, above: 0, firstAbove: [], interceptions: 0, inside10: 0, inside10Distances: [] },
    huddle: Object.fromEntries(M9_WINDOWS.map((w) => [w, emptyHuddle()])) as Record<M9Window, HuddleCounts>,
    firstAndGoal: { snaps: 0, below: 0, equal: 0, above: 0, distanceSum: 0, yardsSum: 0 },
    points: 0,
  };
}

interface Situation {
  readonly down?: number;
  readonly distance?: number;
  readonly ballOn?: number;
  readonly clockSeconds?: number;
  readonly twoMinute?: boolean;
}

/** One game into the fold. */
export function foldStep8aGame(fold: Step8aFold, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  const G = tunables.game;
  fold.games.push(m9GameOf(events).windows);
  let period = 0;
  /** The last scrimmage snap of the running drive and period, for the huddle. */
  let last: { playId: string; clock: number; runoff: number | undefined } | undefined;
  let intercepted = false;
  const windowByPlay = new Map<string, M9Window>();
  for (const { event } of events) {
    switch (event.type) {
      case "PERIOD_START":
        period = event.payload.period;
        last = undefined;
        break;
      case "DRIVE_START":
        last = undefined;
        break;
      case "POSSESSION_CHANGE":
        last = undefined;
        intercepted = event.payload.cause === "INTERCEPTION";
        if (intercepted) fold.distance.interceptions += 1;
        break;
      case "SCORE":
        intercepted = false;
        break;
      case "PLAY_START": {
        const payload = event.payload as { readonly kind?: unknown; readonly situation?: Situation };
        if (payload.kind !== "PASS_PLAY_V1" && payload.kind !== "RUN_PLAY_V1") break;
        const s = payload.situation ?? {};
        const clock = s.clockSeconds;
        fold.flag.snaps += 1;
        if (clock === undefined) fold.flag.noClock += 1;
        const late = clock !== undefined && clock <= G.twoMinuteSeconds;
        const endsAHalf = period === G.periodsInRegulation / 2 || period >= G.periodsInRegulation;
        if ("twoMinute" in s) {
          fold.flag.carried += 1;
          if (s.twoMinute === true) fold.flag.up += 1;
          if (s.twoMinute === true && !(late && endsAHalf)) fold.flag.upOutsideHalves += 1;
          if (s.twoMinute !== (late && endsAHalf)) fold.flag.offHalvesRule += 1;
          if (s.twoMinute !== late) fold.flag.offQuarterRule += 1;
        }
        const w = windowOf(period, clock ?? Number.POSITIVE_INFINITY);
        windowByPlay.set(event.playId, w);
        if (last !== undefined && clock !== undefined && last.runoff !== undefined) {
          const gap = last.clock - last.runoff - clock;
          const h = fold.huddle[w];
          h.gaps += 1;
          h.seconds += gap;
          if (gap === 0) h.zero += 1;
          else if (gap === G.huddleSeconds) h.huddle += 1;
          else if (gap === G.twoMinuteHuddleSeconds) h.twoMinuteHuddle += 1;
          else h.other += 1;
        }
        last = clock === undefined ? undefined : { playId: event.playId, clock, runoff: undefined };
        if (s.ballOn !== undefined && s.distance !== undefined) {
          const yards = G.field.goalLine - s.ballOn;
          fold.distance.snaps += 1;
          if (s.distance > yards) {
            fold.distance.above += 1;
            if (fold.distance.firstAbove.length < 3) fold.distance.firstAbove.push(`${event.playId}: ${String(s.distance)} with ${String(yards)} to the goal line`);
          }
          if (intercepted && yards < 10) {
            fold.distance.inside10 += 1;
            fold.distance.inside10Distances.push(s.distance);
          }
          if (s.down === 1 && yards <= 10) {
            const f = fold.firstAndGoal;
            f.snaps += 1;
            f.distanceSum += s.distance;
            f.yardsSum += yards;
            if (s.distance < yards) f.below += 1;
            else if (s.distance > yards) f.above += 1;
            else f.equal += 1;
          }
        }
        intercepted = false;
        break;
      }
      case "PLAY_RESULT":
        if (last !== undefined && last.playId === event.playId) last.runoff = event.payload.clockRunoff;
        break;
      case "GAME_END":
        fold.points += event.payload.home + event.payload.away;
        break;
      default:
        break;
    }
  }
  const game: ComparatorGame = { Q1Q3_END: emptyComparator(), REST: emptyComparator() };
  for (const play of playsOf(events)) {
    const w = windowByPlay.get(play.playId);
    if (w !== "Q1Q3_END" && w !== "REST") continue;
    const d = readDropback(play);
    if (d === undefined) continue;
    const c = game[w];
    const thrownAway = d.throwawayTick !== undefined;
    if (d.statuses.some((s) => s.status !== "CLEAN")) {
      c.pressured += 1;
      if (thrownAway && !d.scramble) c.pressuredThrowaways += 1;
    }
    if (newCountOf(play.events, d).pressured) {
      c.newPressured += 1;
      if (thrownAway) c.newPressuredThrowaways += 1;
    }
  }
  fold.comparator.push(game);
}
