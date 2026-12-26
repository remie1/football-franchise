/**
 * ADR-089 STEP 9: WHAT IS COUNTED (M.26 R77, R80, R81; AM-30 `rule.readers`). A renderer of the event stream, one game at
 * a time: the dropback groups the three rows and the shown rows read (blitzers, rushers, men in protection, deep routes,
 * drop depth), the lanes' beats (`row:beat_time_by_lane`), who helped whom, and part 1 of `proof:max-protect`. The only
 * thing read off the rosters is each man's listed position; no rating is read.
 */
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { dropOfCall } from "./freeRun.js";
import { judgmentDropbackOf } from "./judgmentFold.js";
import { helpOfPlayStart, type HelpPair } from "./protectionHelp.js";
import { playsOf, readDropback, releaseTickOf } from "./throwClass.js";

export const STEP9_CELL_KEYS = Object.freeze([
  "dropbacks", "sacks", "hits", "throwaways", "attempts", "release",
  // The new count's pressured dropbacks (the graded one).
  "pressured", "pressuredSacks",
  // The registry's: a worst POCKET_STATUS not CLEAN.
  "regPressured", "regPressuredSacks",
  // Help pairs.
  "helps",
] as const);
export type Step9CellKey = (typeof STEP9_CELL_KEYS)[number];
export type Step9Cell = Record<Step9CellKey, number>;

export const BLITZ_GROUPS = Object.freeze(["NO_BLITZ", "BLITZ", "FIVE_UP"] as const);
export const RUSHER_GROUPS = Object.freeze(["RUSH_3_DOWN", "RUSH_4", "RUSH_5", "RUSH_6_UP"] as const);
export const PROTECT_GROUPS = Object.freeze(["PROT_5_DOWN", "PROT_6", "PROT_7_UP"] as const);
export const DEEP_GROUPS = Object.freeze(["DEEP_0", "DEEP_1", "DEEP_2", "DEEP_3_UP"] as const);
/** The fixed groups; the drop depths (`DROP_<yards>`) are whatever the cards played. */
export const STEP9_GROUPS = Object.freeze(["ALL", ...BLITZ_GROUPS, ...RUSHER_GROUPS, ...PROTECT_GROUPS, ...DEEP_GROUPS] as const);

/** A rusher who is a defensive lineman by position is no blitzer (R75, as FTN's `n_blitzers` counts non-linemen). */
export const DEFENSIVE_LINE: ReadonlySet<string> = new Set(["DE", "DT", "NT"]);
export const OFFENSIVE_LINE: ReadonlySet<string> = new Set(["LT", "LG", "C", "RG", "RT"]);
export const WIN_BAND = "RUSHER_WINS_REP";

export const LANE_KEYS = Object.freeze(["EDGE_HELPED", "EDGE_UNHELPED", "INTERIOR_HELPED", "INTERIOR_UNHELPED"] as const);
export type LaneKey = (typeof LANE_KEYS)[number];
export interface LaneTally {
  /** Matchups blocked at the snap: the rusher has a `pass_rush_rep`. */
  matchups: number;
  /** Those he beats: a tick in the winning band. */
  beaten: number;
  /** The sum of the first winning tick's times, over the beaten. */
  beatSeconds: number;
  /** `pass_rush_tick` reps, and those in the winning band (the `pbwr_sim_only` reading). */
  ticks: number;
  winTicks: number;
}

export interface MaxProtectStream {
  /** Dropbacks checked; help pairs on them; plays with help and no TICK (a helped rusher's rep cannot be read). */
  dropbacks: number;
  helps: number;
  noTickWithHelp: number;
  problemCount: number;
  problems: string[];
}

export interface Step9Fold {
  /** One entry per game, in the corpus's order: the groups that hold a dropback. */
  games: Partial<Record<string, Step9Cell>>[];
  lanes: Record<LaneKey, LaneTally>;
  helpers: { lineman: number; other: number };
  helped: { EDGE: number; INTERIOR: number };
  maxProtect: MaxProtectStream;
  /** A play whose `PLAY_START.offense.help` is present where the tree has no block, or absent where it has one. */
  helpKeyFaults: number;
}

export const emptyCell9 = (): Step9Cell => Object.fromEntries(STEP9_CELL_KEYS.map((k) => [k, 0])) as Step9Cell;
const emptyLane = (): LaneTally => ({ matchups: 0, beaten: 0, beatSeconds: 0, ticks: 0, winTicks: 0 });
export const emptyStep9Fold = (): Step9Fold => ({
  games: [],
  lanes: Object.fromEntries(LANE_KEYS.map((k) => [k, emptyLane()])) as Record<LaneKey, LaneTally>,
  helpers: { lineman: 0, other: 0 },
  helped: { EDGE: 0, INTERIOR: 0 },
  maxProtect: { dropbacks: 0, helps: 0, noTickWithHelp: 0, problemCount: 0, problems: [] },
  helpKeyFaults: 0,
});

type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});
const listOf = (v: unknown): readonly unknown[] => (Array.isArray(v) ? v : []);

/** What a play's `PLAY_START` states of its protection, routes and rush. */
export interface ProtectionFacts {
  readonly pairBlockers: ReadonlySet<string>;
  readonly pool: ReadonlySet<string>;
  /** Linemen on the snap picture that neither names (R77's "the protection as run"). */
  readonly unlistedLinemen: ReadonlySet<string>;
  /** Men in protection: pair blockers, pool and unlisted linemen. */
  readonly count: number;
  readonly deepRoutes: number;
  readonly rush: readonly { readonly rusher: string; readonly alignment: "EDGE" | "INTERIOR" }[];
  readonly help: readonly HelpPair[] | undefined;
}

export function protectionFactsOf(payload: unknown, positionOf: (id: string) => Position): ProtectionFacts {
  const start = recOf(payload);
  const offense = recOf(start["offense"]);
  const pairBlockers = new Set(listOf(offense["protection"]).map((p) => String(recOf(p)["blocker"])));
  const pool = new Set(listOf(offense["availableBlockers"]).map(String));
  const onField = listOf(recOf(start["snap"])["offense"]).map((s) => String(recOf(s)["player"]));
  const unlistedLinemen = new Set(onField.filter((id) => !pairBlockers.has(id) && !pool.has(id) && OFFENSIVE_LINE.has(positionOf(id))));
  return {
    pairBlockers,
    pool,
    unlistedLinemen,
    count: new Set([...pairBlockers, ...pool]).size + unlistedLinemen.size,
    deepRoutes: listOf(offense["routes"]).filter((r) => recOf(r)["depthClass"] === "DEEP").length,
    rush: listOf(recOf(start["defense"])["rush"]).map((r) => ({ rusher: String(recOf(r)["rusher"]), alignment: recOf(r)["alignment"] as "EDGE" | "INTERIOR" })),
    help: helpOfPlayStart(payload),
  };
}

/** The groups a dropback falls in. */
export function groupsOf9(f: { readonly rushers: number; readonly blitzers: number; readonly protection: number; readonly deep: number; readonly drop: number }): readonly string[] {
  return [
    "ALL",
    f.blitzers > 0 ? "BLITZ" : "NO_BLITZ",
    ...(f.rushers >= 5 ? ["FIVE_UP"] : []),
    f.rushers <= 3 ? "RUSH_3_DOWN" : f.rushers === 4 ? "RUSH_4" : f.rushers === 5 ? "RUSH_5" : "RUSH_6_UP",
    f.protection <= 5 ? "PROT_5_DOWN" : f.protection === 6 ? "PROT_6" : "PROT_7_UP",
    f.deep === 0 ? "DEEP_0" : f.deep === 1 ? "DEEP_1" : f.deep === 2 ? "DEEP_2" : "DEEP_3_UP",
    `DROP_${String(f.drop)}`,
  ];
}

const PROBLEM_LIMIT = 10;

/** Part 1 of `proof:max-protect` on one dropback (AM-30 `readers.maxProtectStream`). */
export function checkHelpOfPlay(
  proof: MaxProtectStream,
  playId: string,
  facts: ProtectionFacts,
  events: readonly MatchEventEnvelope[],
  help: { readonly scope: string; readonly maxProtectMinBlockers: number },
): void {
  const pairs = facts.help ?? [];
  proof.dropbacks += 1;
  proof.helps += pairs.length;
  if (pairs.length === 0) return;
  const fail = (what: string): void => {
    proof.problemCount += 1;
    if (proof.problems.length < PROBLEM_LIMIT) proof.problems.push(`${playId}: ${what}`);
  };
  const repBlockerOf = new Map<string, string>();
  const contestants = new Set<string>();
  let ticked = false;
  for (const { event } of events) {
    if (event.type === "TICK") ticked = true;
    if (event.type !== "CHECK") continue;
    const c = event.payload;
    if (c.checkKind === "pass_rush_rep") repBlockerOf.set(String(c.actors[0]), String(c.actors[1]));
    else if (c.checkKind === "blitz_pickup") contestants.add(String(c.actors[0]));
  }
  if (!ticked) proof.noTickWithHelp += 1;
  const blockers = new Set(repBlockerOf.values());
  const helpers = new Set<string>();
  const helped = new Set<string>();
  if (help.scope === "MAX_PROTECT" && facts.count < help.maxProtectMinBlockers) fail(`help with ${String(facts.count)} in protection, below ${String(help.maxProtectMinBlockers)}`);
  for (const { helper, rusher } of pairs) {
    if (helpers.has(helper)) fail(`${helper} helps twice`);
    if (helped.has(rusher)) fail(`${rusher} is helped twice`);
    helpers.add(helper);
    helped.add(rusher);
    if (!facts.pool.has(helper) && !facts.unlistedLinemen.has(helper)) fail(`the helper ${helper} is neither a man of the pool nor a lineman the card lists nowhere`);
    if (blockers.has(helper)) fail(`the helper ${helper} blocks a rusher of his own`);
    if (contestants.has(helper)) fail(`the helper ${helper} was in a pickup contest`);
    if (!facts.rush.some((r) => r.rusher === rusher)) fail(`the helped ${rusher} is not on the rush`);
    const blocker = repBlockerOf.get(rusher);
    if (ticked && (blocker === undefined || blocker === helper)) fail(`the helped ${rusher} was not blocked at the snap by a named blocker`);
  }
}

/** One dropback's lanes: each blocked matchup's beat and ticks. */
function addLanes(fold: Step9Fold, facts: ProtectionFacts, events: readonly MatchEventEnvelope[]): void {
  const alignment = new Map(facts.rush.map((r) => [r.rusher, r.alignment]));
  const helped = new Set((facts.help ?? []).map((p) => p.rusher));
  const state = new Map<string, { ticks: number; wins: number; beat: number | undefined }>();
  let tick = 0;
  for (const { event } of events) {
    if (event.type === "TICK") tick = event.payload.tick;
    if (event.type !== "CHECK") continue;
    const c = event.payload;
    if (c.checkKind === "pass_rush_rep") {
      const rusher = String(c.actors[0]);
      if (!state.has(rusher)) state.set(rusher, { ticks: 0, wins: 0, beat: undefined });
    } else if (c.checkKind === "pass_rush_tick") {
      const s = state.get(String(c.actors[0]));
      if (s === undefined) continue;
      s.ticks += 1;
      if (c.band === WIN_BAND) {
        s.wins += 1;
        s.beat ??= tick;
      }
    }
  }
  for (const [rusher, s] of state) {
    const lane = alignment.get(rusher);
    if (lane === undefined) continue;
    const t = fold.lanes[`${lane}_${helped.has(rusher) ? "HELPED" : "UNHELPED"}`];
    t.matchups += 1;
    t.ticks += s.ticks;
    t.winTicks += s.wins;
    if (s.beat !== undefined) {
      t.beaten += 1;
      t.beatSeconds += s.beat;
    }
  }
}

/** One game into the fold. `positions` is the game snapshot's listed positions by player id. */
export function foldStep9Game(fold: Step9Fold, events: readonly MatchEventEnvelope[], tunables: Tunables, positions: (id: string) => Position | undefined): void {
  const help = tunables.pocket.protection?.help;
  const positionOf = (id: string): Position => {
    const p = positions(id);
    if (p === undefined) throw new Error(`step 9's fold: ${id} is not on the game's snapshot`);
    return p;
  };
  const game: Partial<Record<string, Step9Cell>> = {};
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const startEvent = slice.events.find((e) => e.event.type === "PLAY_START");
    const facts = protectionFactsOf((startEvent!.event as { readonly payload: unknown }).payload, positionOf);
    if ((facts.help !== undefined) !== (help !== undefined)) fold.helpKeyFaults += 1;
    if (help !== undefined) checkHelpOfPlay(fold.maxProtect, slice.playId, facts, slice.events, help);
    addLanes(fold, facts, slice.events);
    const alignment = new Map(facts.rush.map((r) => [r.rusher, r.alignment]));
    for (const { helper, rusher } of facts.help ?? []) {
      fold.helpers[OFFENSIVE_LINE.has(positionOf(helper)) ? "lineman" : "other"] += 1;
      const a = alignment.get(rusher);
      if (a !== undefined) fold.helped[a] += 1;
    }

    let releaseSeconds: number | undefined;
    for (const { event } of slice.events) if (event.type === "THROW") releaseSeconds = (event.payload as { readonly releaseSeconds?: number }).releaseSeconds;
    const c = judgmentDropbackOf(slice.events, d, false).counts;
    const tick = releaseTickOf(d);
    const release = tick === undefined ? undefined : (releaseSeconds ?? tick);
    const attempt = release === undefined ? 0 : 1;
    const reg = d.statuses.some((s) => s.status !== "CLEAN") ? 1 : 0;
    const hit = slice.events.some((e) => (e.event.type as string) === "QB_HIT") ? 1 : 0;
    const groups = groupsOf9({
      rushers: facts.rush.length,
      blitzers: facts.rush.filter((r) => !DEFENSIVE_LINE.has(positionOf(r.rusher))).length,
      protection: facts.count,
      deep: facts.deepRoutes,
      drop: dropOfCall(d.start.call),
    });
    for (const g of groups) {
      const cell = (game[g] ??= emptyCell9());
      cell.dropbacks += 1;
      cell.sacks += c.sacks;
      cell.hits += hit;
      cell.throwaways += c.throwaways;
      cell.attempts += attempt;
      cell.release += release ?? 0;
      cell.pressured += c.pressured;
      cell.pressuredSacks += c.pressuredSacks;
      cell.regPressured += reg;
      cell.regPressuredSacks += reg * c.sacks;
      cell.helps += (facts.help ?? []).length;
    }
  }
  fold.games.push(game);
}
