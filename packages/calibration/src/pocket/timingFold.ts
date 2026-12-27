/**
 * ADR-089 THE PASSER'S TIMING STEP: WHAT IS COUNTED (M.34 R97, R100, R103; AM-32 `rule.readers`). A renderer of the event
 * stream, one game at a time.
 *
 *  - **First read**: a THROW to `PLAY_START.offense.readOrder`'s first man, not after an escape (no `QB_PURSUIT` before it)
 *    and not a `QB_DECISION` CHECKDOWN. **Second read**: a THROW to a later man of the read order, the same exclusions.
 *  - **Air yards**: the thrown man's `PLAY_START.offense.routes[].airYards`, the reading `cleanPick.ts` uses (a screen is
 *    air yards below 0). Bins 0-5, 5-10, 10-15, 15-20 and 20 or more; a route below 0 is in no bin and no depth class.
 *  - **Release**: a THROW's `releaseSeconds`, else its tick (a throw on the run); a THROWAWAY's tick. Step 10's
 *    `acc.under2` / `acc.over35` count, over the attempts (aimed throws and throwaways).
 *  - **Blitzer**: a rusher not a defensive lineman by listed position (step 9's). **Pressure**: the distance count (R49).
 *  - **A hit on a throw**: a `QB_HIT` ARRIVAL or THROWING on a play whose ball was thrown (aimed or away), once a play.
 *
 * The only things read off the rosters are each man's listed position.
 */
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { DEPTH_CLASSES, type DepthClass } from "./timingArms.js";
import { judgmentDropbackOf } from "./judgmentFold.js";
import { DEFENSIVE_LINE, protectionFactsOf } from "./step9Fold.js";
import { playsOf, readDropback } from "./throwClass.js";

export const AIR_BINS = Object.freeze([
  Object.freeze({ label: "0-5", lo: 0, hi: 5 }),
  Object.freeze({ label: "5-10", lo: 5, hi: 10 }),
  Object.freeze({ label: "10-15", lo: 10, hi: 15 }),
  Object.freeze({ label: "15-20", lo: 15, hi: 20 }),
  Object.freeze({ label: "20+", lo: 20, hi: Number.POSITIVE_INFINITY }),
] as const);

/** R97's real times by air-yard bin (nflverse 2023-24, MEASURED). */
export const R97_FIRST = Object.freeze([2.055, 2.057, 2.479, 2.732, 2.877] as const);
export const R97_SECOND = Object.freeze([2.721, 2.747, 3.072, 3.265, 3.268] as const);

export const airBinOf = (airYards: number): number => AIR_BINS.findIndex((b) => airYards >= b.lo && airYards < b.hi);

/** Step 10's lines: under 2.0 s, and 3.5 s or later. */
export const UNDER_SECONDS = 2.0;
export const OVER_SECONDS = 3.5;

export const TIMING_GROUPS = Object.freeze(["ALL", "NO_BLITZ", "BLITZ"] as const);
export type TimingGroup = (typeof TIMING_GROUPS)[number];

export const TIMING_CELL_KEYS = Object.freeze([
  "dropbacks", "pressured", "pressuredSacks", "sacks",
  // Attempts (aimed throws and throwaways), their release sum, and those under 2.0 s and at 3.5 s or later.
  "attempts", "release", "under2", "over35",
  // Plays with a ball thrown and a QB_HIT ARRIVAL or THROWING.
  "hitThrows",
  // Aimed throws, pressured and clean.
  "aimed", "aimedPressured", "completionsPressured", "completionsClean", "interceptionsPressured", "interceptionsClean",
  "checkdowns", "checkdownRelease",
  // Dropbacks that end in a hurried throw, and in the hurried pick's throwaway (M.37 R114, shown in the second pass).
  "hurried", "hurriedAway",
] as const);
export type TimingCellKey = (typeof TIMING_CELL_KEYS)[number];
export type TimingCell = Record<TimingCellKey, number>;

export interface Seconds { n: number; sum: number }
export interface Moments { n: number; sum: number; sq: number }

export interface TimingGame {
  groups: Record<TimingGroup, TimingCell>;
  /** First-read and second-read throws by air-yard bin (`AIR_BINS` order). */
  first: Seconds[];
  second: Seconds[];
  points: number;
  plays: number;
}

export interface TimingPasser {
  readonly team: string;
  dropbacks: number;
  first: Moments[];
  second: Moments[];
}

export interface TimingFold {
  games: TimingGame[];
  passers: Record<string, TimingPasser>;
  /** First-read throws by the route's depth class, with the sum of each one's real time (the fit's target). */
  classes: Record<DepthClass, Seconds & { target: number }>;
  /** Dropbacks whose `PLAY_START.offense.timing` is not what the tree says. */
  timingKeyFaults: number;
}

export const emptyTimingCell = (): TimingCell => Object.fromEntries(TIMING_CELL_KEYS.map((k) => [k, 0])) as TimingCell;
export const emptyTimingGame = (): TimingGame => ({
  groups: Object.fromEntries(TIMING_GROUPS.map((g) => [g, emptyTimingCell()])) as Record<TimingGroup, TimingCell>,
  first: AIR_BINS.map(() => ({ n: 0, sum: 0 })),
  second: AIR_BINS.map(() => ({ n: 0, sum: 0 })),
  points: 0,
  plays: 0,
});
export const emptyTimingFold = (): TimingFold => ({
  games: [],
  passers: {},
  classes: Object.fromEntries(DEPTH_CLASSES.map((c) => [c, { n: 0, sum: 0, target: 0 }])) as TimingFold["classes"],
  timingKeyFaults: 0,
});

type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});
const listOf = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);

/**
 * Whether `PLAY_START.offense.timing` states what the tree's block says: present exactly under a block with a part on,
 * with the two switches, and under `pace` the count, a look's seconds and the block's ready times.
 */
export function timingKeyOk(payload: unknown, tunables: Tunables): boolean {
  const stated = recOf(recOf(payload)["offense"])["timing"];
  const block = tunables.pocket.timing;
  if (block === undefined || (!block.pace.on && !block.hurry.on)) return stated === undefined;
  if (stated === undefined) return false;
  const t = recOf(stated);
  if (t["pace"] !== block.pace.on || t["hurry"] !== block.hurry.on) return false;
  // ADR-089 M.37: `hurryClosing` is stated exactly as the block's `hurry.closing` is, and absent with it.
  if (t["hurryClosing"] !== block.hurry.closing) return false;
  const paceKeys = ["countEndSeconds", "lookSeconds", "readySeconds"];
  if (!block.pace.on) return paceKeys.every((k) => t[k] === undefined);
  const ready = recOf(t["readySeconds"]);
  return typeof t["countEndSeconds"] === "number" && typeof t["lookSeconds"] === "number" && DEPTH_CLASSES.every((c) => ready[c] === block.pace.readySeconds[c]);
}

/**
 * How a play's ball left in a hurry (M.37 R114, AM-33's reader; CHOSEN), if it did: on a play whose `PLAY_START` states
 * `hurry`, "THROW" for a THROW whose selection roll is on the `.../t<tick>:hurry:decision` fork (its label `.../t<tick>:hurry:decision/quality`; M.36 R107's 25.5 per 100), "THROWAWAY" for a THROWAWAY named by the hurried pick's
 * `pocket_movement` CHECK, which is a `:movement` pick on a tick published CLEAN or PRESSURE (nobody forced him there).
 */
export function hurriedBall(events: readonly MatchEventEnvelope[]): "THROW" | "THROWAWAY" | undefined {
  let hurry = false;
  let status: string | undefined;
  let hurriedRoll = false;
  const hurriedPicks = new Set<string>();
  for (const { event } of events) {
    const type: string = event.type;
    const payload = recOf((event as { readonly payload?: unknown }).payload);
    if (type === "PLAY_START") hurry = recOf(recOf(payload["offense"])["timing"])["hurry"] === true;
    else if (type === "TICK") hurriedRoll = false;
    else if (type === "POCKET_STATUS") status = String(payload["status"]);
    else if (type === "CHECK") {
      const label = String(recOf(payload["roll"])["rngLabel"] ?? "");
      if (label.includes(":hurry:decision")) hurriedRoll = true;
      else if (label.endsWith(":movement") && (status === "CLEAN" || status === "PRESSURE")) hurriedPicks.add(label);
    } else if (type === "THROW") {
      if (hurry && hurriedRoll) return "THROW";
    } else if (type === "THROWAWAY") {
      if (hurry && hurriedPicks.has(String(payload["rollRef"] ?? ""))) return "THROWAWAY";
    }
  }
  return undefined;
}

/** One game into the fold. `positionOf` reads the game snapshot's listed positions. */
export function foldTimingGame(fold: TimingFold, events: readonly MatchEventEnvelope[], tunables: Tunables, positions: (id: string) => Position | undefined): void {
  const positionOf = (id: string): Position => {
    const p = positions(id);
    if (p === undefined) throw new Error(`the timing fold: ${id} is not on the game's snapshot`);
    return p;
  };
  const game = emptyTimingGame();
  for (const { event } of events) {
    if (event.type === "GAME_END") {
      game.points += event.payload.home + event.payload.away;
      game.plays += event.payload.plays;
    }
  }
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const start = (slice.events.find((e) => e.event.type === "PLAY_START")!.event as { readonly payload: unknown }).payload;
    if (!timingKeyOk(start, tunables)) fold.timingKeyFaults += 1;
    const offense = recOf(recOf(start)["offense"]);
    const readOrder = listOf(offense["readOrder"]).map(String);
    const routeOf = new Map(listOf(offense["routes"]).map((r) => [String(recOf(r)["receiver"]), recOf(r)] as const));
    const facts = protectionFactsOf(start, positionOf);
    const blitz = facts.rush.some((r) => !DEFENSIVE_LINE.has(positionOf(r.rusher)));

    let release: number | undefined;
    let escaped = false;
    let afterEscape = false;
    let checkdown = false;
    let hitOnBall = false;
    for (const { event } of slice.events) {
      if (event.type === "QB_PURSUIT") escaped = true;
      else if (event.type === "QB_DECISION") {
        if (event.payload.choice === "CHECKDOWN" && String(event.payload.target) === d.throwTarget) checkdown = true;
      } else if (event.type === "THROW") {
        release = event.payload.releaseSeconds ?? d.throwTick;
        afterEscape = escaped;
      } else if (event.type === "QB_HIT" && (event.payload.phase === "ARRIVAL" || event.payload.phase === "THROWING")) hitOnBall = true;
    }
    const aimed = d.throwTick !== undefined && d.throwawayTick === undefined && d.throwTarget !== undefined;
    const attemptAt = d.throwTick !== undefined ? (release ?? d.throwTick) : d.throwawayTick;
    const counts = judgmentDropbackOf(slice.events, d, false).counts;
    const hurried = hurriedBall(slice.events);

    const id = d.start.quarterback;
    const passer = (fold.passers[id] ??= {
      team: String(d.start.offenseTeam),
      dropbacks: 0,
      first: AIR_BINS.map(() => ({ n: 0, sum: 0, sq: 0 })),
      second: AIR_BINS.map(() => ({ n: 0, sum: 0, sq: 0 })),
    });
    passer.dropbacks += 1;

    for (const g of ["ALL", blitz ? "BLITZ" : "NO_BLITZ"] as const) {
      const c = game.groups[g];
      c.dropbacks += 1;
      c.pressured += counts.pressured;
      c.pressuredSacks += counts.pressuredSacks;
      c.sacks += counts.sacks;
      c.hurried += hurried === "THROW" ? 1 : 0;
      c.hurriedAway += hurried === "THROWAWAY" ? 1 : 0;
      if (attemptAt !== undefined) {
        c.attempts += 1;
        c.release += attemptAt;
        c.under2 += attemptAt < UNDER_SECONDS ? 1 : 0;
        c.over35 += attemptAt >= OVER_SECONDS ? 1 : 0;
        c.hitThrows += hitOnBall ? 1 : 0;
      }
      if (aimed) {
        c.aimed += 1;
        c.aimedPressured += counts.pressured;
        if (counts.pressured > 0) {
          c.completionsPressured += d.caught ? 1 : 0;
          c.interceptionsPressured += d.intercepted ? 1 : 0;
        } else {
          c.completionsClean += d.caught ? 1 : 0;
          c.interceptionsClean += d.intercepted ? 1 : 0;
        }
        if (checkdown) {
          c.checkdowns += 1;
          c.checkdownRelease += attemptAt!;
        }
      }
    }

    if (!aimed || afterEscape || checkdown) continue;
    const order = readOrder.indexOf(d.throwTarget!);
    if (order < 0) continue;
    const route = routeOf.get(d.throwTarget!);
    const airYards = route?.["airYards"];
    const depthClass = route?.["depthClass"];
    if (typeof airYards !== "number" || typeof depthClass !== "string") throw new Error(`the timing fold: ${slice.playId}: the thrown man's route carries no depth class or air yards`);
    const bin = airBinOf(airYards);
    if (bin < 0) continue;
    const t = attemptAt!;
    const cell = (order === 0 ? game.first : game.second)[bin]!;
    cell.n += 1;
    cell.sum += t;
    const mine = (order === 0 ? passer.first : passer.second)[bin]!;
    mine.n += 1;
    mine.sum += t;
    mine.sq += t * t;
    if (order === 0) {
      const cls = fold.classes[depthClass as DepthClass];
      cls.n += 1;
      cls.sum += t;
      cls.target += R97_FIRST[bin]!;
    }
  }
  fold.games.push(game);
}
