/**
 * ADR-089 THE SACK FIX: WHAT IS COUNTED (M.42 R131, R132; AM-34 `rule.readers`). A renderer of the event stream, one game
 * at a time.
 *
 *  - **Won escape**: a `scramble` CHECK in band CLEAN_ESCAPE or ESCAPED, once a dropback, at the tick of the first.
 *  - **Run**: a RUN_RESOLUTION with carryType SCRAMBLE after a won escape; it gains when its yards are above 0.
 *  - **Blitzer**: a rusher not a defensive lineman by listed position (step 9's).
 *  - **Shown** (R132): run yards by `PLAY_START.defense.coverage`; the run's start (`yardsBeforeContact`); the first man to
 *    reach him (the first `break_tackle` CHECK after the run's SCRAMBLE decision) by role; and the nearest card rusher to
 *    the run's start, from the `POCKET_PLACES` frame at the won escape's tick.
 *
 * The only things read off the rosters are each man's listed position.
 */
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { DEFENSIVE_LINE, protectionFactsOf } from "./step9Fold.js";
import { playsOf, readDropback } from "./throwClass.js";
import { POCKET_CHASE_START } from "./rules.js";

export const CHASE_GROUPS = Object.freeze(["NO_BLITZ", "BLITZ"] as const);
export type ChaseGroup = (typeof CHASE_GROUPS)[number];

export const CHASE_CELL_KEYS = Object.freeze([
  "dropbacks", "sacks",
  // Escape rolls (every `scramble` CHECK) and won escapes, and those on a tick before 2.0 s.
  "rolls", "rollsUnder2", "won", "wonUnder2",
  // Runs after a won escape, those that gain, their yards; sacks on a dropback whose escape he won.
  "runs", "gained", "gainYards", "outSacks",
] as const);
export type ChaseCellKey = (typeof CHASE_CELL_KEYS)[number];
export type ChaseCell = Record<ChaseCellKey, number>;

export const ROLE_KEYS = Object.freeze(["UNDERNEATH", "RUSHER", "MAN", "DEEP", "OTHER", "NONE"] as const);
export type RoleKey = (typeof ROLE_KEYS)[number];
export const COVERAGE_KEYS = Object.freeze(["MAN", "ZONE", "MIXED", "NONE"] as const);
export type CoverageKey = (typeof COVERAGE_KEYS)[number];

/** Seconds before which an escape roll or a won escape is early (R132). */
export const EARLY_SECONDS = 2.0;

export interface ChaseShownCounts {
  /** The gaining runs' yards, by the play's coverage shell. */
  coverage: Record<CoverageKey, { n: number; sum: number }>;
  /** `yardsBeforeContact` of every run, a count per yard. */
  startYards: Record<string, number>;
  firstMan: Record<RoleKey, number>;
  /** The nearest card rusher's distance from the run's start, yards to two places. */
  nearest: number[];
  /** Runs with no frame at the won escape's tick or no escape side: no distance is read. */
  nearestMissing: number;
}

export interface ChaseFold {
  /** One entry per game, in the corpus's order. */
  games: Record<ChaseGroup, ChaseCell>[];
  shown: Record<ChaseGroup, ChaseShownCounts>;
  /** Dropbacks whose `PLAY_START.offense.chase` is not what the tree says. */
  keyFaults: number;
  /** SCRAMBLE runs with no won escape before them. */
  runsWithoutEscape: number;
}

export const emptyChaseCell = (): ChaseCell => Object.fromEntries(CHASE_CELL_KEYS.map((k) => [k, 0])) as ChaseCell;
const emptyShown = (): ChaseShownCounts => ({
  coverage: Object.fromEntries(COVERAGE_KEYS.map((k) => [k, { n: 0, sum: 0 }])) as ChaseShownCounts["coverage"],
  startYards: {},
  firstMan: Object.fromEntries(ROLE_KEYS.map((k) => [k, 0])) as ChaseShownCounts["firstMan"],
  nearest: [],
  nearestMissing: 0,
});
export const emptyChaseFold = (): ChaseFold => ({
  games: [],
  shown: Object.fromEntries(CHASE_GROUPS.map((g) => [g, emptyShown()])) as ChaseFold["shown"],
  keyFaults: 0,
  runsWithoutEscape: 0,
});

type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});
const listOf = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);

/** Whether `PLAY_START.offense.chase` states what the tree's block says: present exactly with a part on, naming all three. */
export function chaseKeyOk(payload: unknown, tunables: Tunables): boolean {
  const stated = recOf(recOf(payload)["offense"])["chase"];
  const block = tunables.pocket.chase;
  if (block === undefined || (!block.run.on && !block.room.on && !block.takeoff.on)) return stated === undefined;
  const s = recOf(stated);
  return s["run"] === block.run.on && s["room"] === block.room.on && s["takeoff"] === block.takeoff.on;
}

/** The role of the man `who` on a play, from the card (R132, CHOSEN): a rusher first, else his coverage assignment. */
export function roleOf(who: string, rushers: ReadonlySet<string>, assignments: readonly unknown[]): RoleKey {
  if (rushers.has(who)) return "RUSHER";
  const a = assignments.map(recOf).find((x) => String(x["defender"]) === who);
  if (a?.["kind"] === "MAN") return "MAN";
  if (a?.["kind"] === "ZONE") {
    const depth = recOf(a["zone"])["vertical"];
    return depth === "DEEP" || depth === "VERY_DEEP" ? "DEEP" : "UNDERNEATH";
  }
  return "OTHER";
}

/** One game into the fold. `positions` reads the game snapshot's listed positions. */
export function foldChaseGame(fold: ChaseFold, events: readonly MatchEventEnvelope[], tunables: Tunables, positions: (id: string) => Position | undefined): void {
  const positionOf = (id: string): Position => {
    const p = positions(id);
    if (p === undefined) throw new Error(`the chase fold: ${id} is not on the game's snapshot`);
    return p;
  };
  const lane = tunables.pocket.chase?.run.runLaneOutYards ?? POCKET_CHASE_START.run.runLaneOutYards;
  const game = Object.fromEntries(CHASE_GROUPS.map((g) => [g, emptyChaseCell()])) as Record<ChaseGroup, ChaseCell>;
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const start = recOf((slice.events.find((e) => e.event.type === "PLAY_START")!.event as { readonly payload: unknown }).payload);
    if (!chaseKeyOk(start, tunables)) fold.keyFaults += 1;
    const facts = protectionFactsOf(start, positionOf);
    const group: ChaseGroup = facts.rush.some((r) => !DEFENSIVE_LINE.has(positionOf(r.rusher))) ? "BLITZ" : "NO_BLITZ";
    const defense = recOf(start["defense"]);

    let tick = 0;
    let frame: Rec | undefined;
    let wonFrame: Rec | undefined;
    let wonTick: number | undefined;
    let side: string | undefined;
    let rolls = 0;
    let rollsUnder2 = 0;
    let run: Rec | undefined;
    // The first tackler after the latest SCRAMBLE decision: the run's own, once the play is read.
    let first: string | undefined;
    let decided = false;
    for (const { event } of slice.events) {
      const type: string = event.type;
      const payload = recOf((event as { readonly payload?: unknown }).payload);
      if (type === "TICK") tick = Number(payload["tick"]);
      else if (type === "POCKET_PLACES") frame = payload;
      else if (type === "CHECK" && payload["checkKind"] === "scramble") {
        rolls += 1;
        if (tick < EARLY_SECONDS) rollsUnder2 += 1;
        if (wonTick === undefined && (payload["band"] === "CLEAN_ESCAPE" || payload["band"] === "ESCAPED")) {
          wonTick = tick;
          wonFrame = frame !== undefined && Number(frame["seconds"]) === tick ? frame : undefined;
        }
      } else if (type === "QB_DECISION" && payload["choice"] === "SCRAMBLE") {
        if (wonTick !== undefined) side ??= payload["direction"] === undefined ? undefined : String(payload["direction"]);
        decided = true;
        first = undefined;
      } else if (type === "CHECK" && payload["checkKind"] === "break_tackle" && decided) {
        first ??= String(listOf(payload["actors"])[1]);
      } else if (type === "RUN_RESOLUTION" && payload["carryType"] === "SCRAMBLE") run = payload;
    }

    const c = game[group];
    c.dropbacks += 1;
    c.sacks += d.sacked ? 1 : 0;
    c.rolls += rolls;
    c.rollsUnder2 += rollsUnder2;
    if (wonTick !== undefined) {
      c.won += 1;
      c.wonUnder2 += wonTick < EARLY_SECONDS ? 1 : 0;
      c.outSacks += d.sacked ? 1 : 0;
    }
    if (run === undefined) continue;
    if (wonTick === undefined) {
      fold.runsWithoutEscape += 1;
      continue;
    }
    const yards = Number(run["yards"]);
    const shown = fold.shown[group];
    c.runs += 1;
    if (yards > 0) {
      c.gained += 1;
      c.gainYards += yards;
      const shell = String(defense["coverage"]) as CoverageKey;
      const cell = shown.coverage[COVERAGE_KEYS.includes(shell) ? shell : "NONE"];
      cell.n += 1;
      cell.sum += yards;
    }
    const at = String(Number(run["yardsBeforeContact"]));
    shown.startYards[at] = (shown.startYards[at] ?? 0) + 1;
    shown.firstMan[first === undefined ? "NONE" : roleOf(first, new Set(facts.rush.map((r) => r.rusher)), listOf(defense["assignments"]))] += 1;
    const rushers = listOf(wonFrame?.["rushers"]);
    if (wonFrame === undefined || side === undefined || rushers.length === 0) {
      shown.nearestMissing += 1;
      continue;
    }
    // The engine's start (`sim/passPlay.ts`): the ball's x plus the run lane toward the side, at his depth in whole yards.
    const ballX = Number(recOf(start["snap"])["ballX"] ?? 0);
    const x = ballX + (side === "LEFT" ? -1 : 1) * lane;
    const y = -Math.round(-Number(recOf(wonFrame["qb"])["y"]));
    const near = Math.min(...rushers.map((r) => Math.hypot(Number(recOf(r)["x"]) - x, Number(recOf(r)["y"]) - y)));
    shown.nearest.push(Math.round(near * 100) / 100);
  }
  fold.games.push(game);
}
