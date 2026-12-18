/**
 * ADR-097 step 1's preview: the coaches' weekly snap plan (kept by franchise's players' steps behind
 * `snapSharing`, in `PlayerMemory.snapPlans`) read against the games played. Nothing in the game reads
 * the plan, so the games are the ones played without it; this module only counts.
 *
 * Pure. The watcher (`sim.ts`) hands in what it saw: for each regular game's participant, the man's
 * planned share in the plan in force that day (last week's, since the watcher runs first in the day's
 * order) and whether he is named for a situation; the team-weeks' situational men by group; and each
 * season's final contact tally. From them, per starter:
 *
 * - **Planned share**: the mean over the games he played of his planned share (games where his team had
 *   a plan but he was in no entry are counted apart, `unlisted`, and left out of the mean; a team's
 *   first game of a season has no plan yet and is left out whole).
 * - **If the games followed the plan** (a rough preview): the plan is each man's own weekly snap count (the
 *   share of the snaps he would otherwise play that the coaches plan for him to keep, 1 = never rested),
 *   so the preview is the sum over his games on his side of (his own snaps on that side in the game times
 *   his planned share) over the sum of that game's busiest man's snaps on his side. A man in no entry
 *   counts share 1 in this sum (the plan does not rest him). No in-game tiredness and no relief are
 *   added here; the engine (step 3) will.
 *
 * The types are read off what calibration already holds (`SeasonPeople`), never imported from franchise.
 */

import type { Position } from "@ff/contracts";
import { USAGE_GROUPS } from "../careers/groups.js";
import { CAREER_GROUP, type CareerGroup } from "../season/careerCheck.js";
import type { SeasonPeople } from "../season/realSeason.js";
import { AGE_BANDS, HEALTHY_GAMES, STARTER_SHARE, bandOf, type AgeBand, type GameLine, type Seasons } from "./measure.js";

type Memory = NonNullable<SeasonPeople["playerMemory"]>;
/** Every team's plan by team id, as the memory keeps it. */
export type Plans = NonNullable<Memory["snapPlans"]>;
/** One team's plan: by spot, every man on the chart and his own planned snap count (share). */
export type TeamPlan = Plans[string];

/** What the plan says of one man on one game day. `share` is null when he is in no entry of his team's plan. */
export interface PlanRead {
  readonly share: number | null;
  readonly named: boolean;
}

/**
 * Look a man up in his team's plan: the spot of his listed position first, else the first spot (in the
 * plan's own order) where he appears; null share if he is in no entry. `named` is true if he is named
 * for a situation at any spot he appears in (his own spot or another).
 */
export function lookUp(plan: TeamPlan, id: string, position: Position | undefined): PlanRead {
  let share: number | null = null;
  let named = false;
  const own = position === undefined ? undefined : plan[position]?.find((e) => String(e.player) === id);
  if (own !== undefined) share = own.share;
  for (const entries of Object.values(plan)) {
    for (const e of entries ?? []) {
      if (String(e.player) !== id) continue;
      if (share === null) share = e.share;
      if ((e.situations?.length ?? 0) > 0) named = true;
    }
  }
  return { share, named };
}

/** The men named for any situation in a team's plan, once each, by id. */
export function namedMen(plan: TeamPlan): Set<string> {
  const out = new Set<string>();
  for (const entries of Object.values(plan)) for (const e of entries ?? []) if ((e.situations?.length ?? 0) > 0) out.add(String(e.player));
  return out;
}

/** One participant's plan line in one regular game (kept only when his team had a plan that day). */
export interface PlanLine {
  readonly season: number;
  readonly gameId: string;
  readonly team: string;
  readonly player: string;
  readonly share: number | null;
  readonly named: boolean;
}

/** One man's season against the plan, on his side of the ball (the side `seasonLines` gives him). */
export interface PlanSeason {
  /** Games he played on his side that his team had a plan for. */
  readonly games: number;
  /** Of them, the games he was in an entry, and the sum of his planned shares there. */
  readonly listed: number;
  readonly shareSum: number;
  /** Σ (his own side snaps × his planned share; share 1 when in no entry) and Σ (busiest man's side snaps), over those games. */
  readonly followed: number;
  readonly busiest: number;
  /** Games he was named for a situation. */
  readonly named: number;
}

/** A plan season's columns, in order, as a record keeps them. */
export const PLAN_COLUMNS = ["season", "id", "games", "listed", "shareSum", "followed", "busiest", "named"] as const;
export type PlanRow = readonly [number, string, number, number, number, number, number, number];

const key = (season: number, gameId: string, team: string): string => `${season}|${gameId}|${team}`;

/** Each man's season against the plan, for the men and sides `men` gives (his season team's games only). */
export function planSeasons(lines: readonly GameLine[], plans: readonly PlanLine[], men: ReadonlyMap<number, ReadonlyMap<string, { team: string; side: "offense" | "defense" }>>): Map<number, Map<string, PlanSeason>> {
  const busiest = new Map<string, { offense: number; defense: number }>();
  for (const l of lines) {
    const k = key(l.season, l.gameId, l.team);
    const b = busiest.get(k) ?? { offense: 0, defense: 0 };
    busiest.set(k, { offense: Math.max(b.offense, l.offense), defense: Math.max(b.defense, l.defense) });
  }
  const played = new Map<string, GameLine>();
  for (const l of lines) played.set(`${key(l.season, l.gameId, l.team)}|${l.player}`, l);
  const out = new Map<number, Map<string, PlanSeason>>();
  for (const p of plans) {
    const own = men.get(p.season)?.get(p.player);
    if (own === undefined || own.team !== p.team) continue;
    const l = played.get(`${key(p.season, p.gameId, p.team)}|${p.player}`);
    const b = busiest.get(key(p.season, p.gameId, p.team));
    if (l === undefined || b === undefined || l[own.side] === 0) continue;
    const season = out.get(p.season) ?? out.set(p.season, new Map()).get(p.season)!;
    const was = season.get(p.player) ?? { games: 0, listed: 0, shareSum: 0, followed: 0, busiest: 0, named: 0 };
    season.set(p.player, {
      games: was.games + 1,
      listed: was.listed + (p.share === null ? 0 : 1),
      shareSum: was.shareSum + (p.share ?? 0),
      followed: was.followed + l[own.side] * (p.share ?? 1),
      busiest: was.busiest + b[own.side],
      named: was.named + (p.named ? 1 : 0),
    });
  }
  return out;
}

/** The plan rows of a record (men in sorted order). */
export function planRows(seasons: ReadonlyMap<number, ReadonlyMap<string, PlanSeason>>): PlanRow[] {
  const rows: PlanRow[] = [];
  for (const season of [...seasons.keys()].sort((a, b) => a - b)) {
    for (const id of [...seasons.get(season)!.keys()].sort()) {
      const m = seasons.get(season)!.get(id)!;
      rows.push([season, id, m.games, m.listed, m.shareSum, m.followed, m.busiest, m.named]);
    }
  }
  return rows;
}

/** What a record keeps of the plan (version 2, `--snap-sharing` runs only). */
export interface PlanBlock {
  readonly columns: readonly string[];
  readonly rows: readonly PlanRow[];
  /** Team-weeks watched each season (a team's regular game with a plan in force): [season, count]. */
  readonly teamWeeks: readonly (readonly [number, number])[];
  /** Situational men named in those team-weeks, by group: [season, group, count]. */
  readonly named: readonly (readonly [number, string, number])[];
  /** Each season's final contact tally, men with some contact: [season, id, contests]. */
  readonly contact: readonly (readonly [number, string, number])[];
}

/** Several seeds' plan blocks read together: ids are prefixed, as `seasonsOfRecord` does, so they line up with its men. */
export interface PlanData {
  readonly seasons: Map<number, Map<string, PlanSeason>>;
  readonly teamWeeks: Map<number, number>;
  readonly named: Map<string, number>;
  readonly contact: Map<number, Map<string, number>>;
}

export const emptyPlanData = (): PlanData => ({ seasons: new Map(), teamWeeks: new Map(), named: new Map(), contact: new Map() });

/** Add one record's plan block to `into`, ids prefixed with `prefix`. */
export function addPlanBlock(into: PlanData, block: PlanBlock, prefix = ""): void {
  for (const [season, id, games, listed, shareSum, followed, busiest, named] of block.rows) {
    const men = into.seasons.get(season) ?? into.seasons.set(season, new Map()).get(season)!;
    men.set(prefix + id, { games, listed, shareSum, followed, busiest, named });
  }
  for (const [season, n] of block.teamWeeks) into.teamWeeks.set(season, (into.teamWeeks.get(season) ?? 0) + n);
  for (const [, group, n] of block.named) into.named.set(group, (into.named.get(group) ?? 0) + n);
  for (const [season, id, n] of block.contact) {
    const men = into.contact.get(season) ?? into.contact.set(season, new Map()).get(season)!;
    men.set(prefix + id, n);
  }
}

// ─── The aggregates ───────────────────────────────────────────────────────────────────────────────

const mean = (xs: readonly number[]): number | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0) / xs.length);

/** The `q`-quantile (0-1) by linear interpolation on the sorted values; null with none. */
export function quantile(xs: readonly number[], q: number): number | null {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const at = (s.length - 1) * q;
  const lo = Math.floor(at), hi = Math.ceil(at);
  return s[lo]! + (s[hi]! - s[lo]!) * (at - lo);
}

/** The planned-share window of the "planned trims" row (ADR-097 step 1's brief). */
export const PLANNED_TRIM = { from: 0.75, to: 0.95 } as const;

/** One cell of the plan section: starters with plan data in one slice (a group and an age band, or all). */
export interface PlanCell {
  /** Starter seasons with plan games. */
  readonly starters: number;
  /** (a) mean over the starters of his mean planned share over the games he was in an entry. */
  readonly planned: number | null;
  /** (b) mean per-game share if the games followed the plan, and ours today (step 0's per-game share) for the same men. */
  readonly followed: number | null;
  readonly today: number | null;
  /** (c) healthy starters (games of at least 75%) and the share of them with mean planned share 0.75-0.95. */
  readonly healthy: number;
  readonly trimmed: number | null;
  /** Share of starters' plan games in which he was in no entry. */
  readonly unlisted: number | null;
}

export interface PlanMeasure {
  readonly byBand: Readonly<Record<AgeBand, PlanCell>>;
  readonly byGroup: Readonly<Record<string, Readonly<Record<AgeBand, PlanCell>>>>;
  readonly allAges: PlanCell;
  readonly allAgesByGroup: Readonly<Record<string, PlanCell>>;
  /** (d) situational men named per team-week, by group, and all groups together. */
  readonly namedPerTeamWeek: Readonly<Record<string, number | null>>;
  readonly teamWeeks: number;
  /** (e) starters' season-end contact tally: median and 90th percentile, by group and all, with the starters counted. */
  readonly contact: Readonly<Record<string, { readonly n: number; readonly median: number | null; readonly p90: number | null }>>;
}

function cellOf(seasons: Seasons, data: PlanData, keep: (m: { group: CareerGroup | null; age: number | null }) => boolean): PlanCell {
  const planned: number[] = [], followed: number[] = [], today: number[] = [];
  let healthy = 0, trimmed = 0, games = 0, unlisted = 0;
  for (const [season, men] of seasons) {
    const planMen = data.seasons.get(season);
    if (planMen === undefined) continue;
    for (const [id, m] of men) {
      if (m.share < STARTER_SHARE || !keep(m)) continue;
      const p = planMen.get(id);
      if (p === undefined || p.games === 0) continue;
      games += p.games; unlisted += p.games - p.listed;
      const meanPlanned = p.listed > 0 ? p.shareSum / p.listed : null;
      if (meanPlanned !== null) planned.push(meanPlanned);
      if (p.busiest > 0) { followed.push(p.followed / p.busiest); today.push(m.perGame); }
      if (m.games >= HEALTHY_GAMES && meanPlanned !== null) {
        healthy++;
        if (meanPlanned >= PLANNED_TRIM.from - 1e-12 && meanPlanned <= PLANNED_TRIM.to + 1e-12) trimmed++;
      }
    }
  }
  return {
    starters: followed.length, planned: mean(planned), followed: mean(followed), today: mean(today),
    healthy, trimmed: healthy === 0 ? null : trimmed / healthy, unlisted: games === 0 ? null : unlisted / games,
  };
}

/** The plan section's numbers, from our seasons (step 0's) and the plan data read with them. */
export function measurePlan(seasons: Seasons, data: PlanData): PlanMeasure {
  const inUsage = (g: CareerGroup | null) => g !== null && (USAGE_GROUPS as readonly string[]).includes(g);
  const byBand = {} as Record<AgeBand, PlanCell>;
  for (const b of AGE_BANDS) byBand[b.label] = cellOf(seasons, data, (m) => inUsage(m.group) && bandOf(m.age) === b.label);
  const byGroup: Record<string, Record<AgeBand, PlanCell>> = {};
  const allAgesByGroup: Record<string, PlanCell> = {};
  for (const g of USAGE_GROUPS) {
    const cells = {} as Record<AgeBand, PlanCell>;
    for (const b of AGE_BANDS) cells[b.label] = cellOf(seasons, data, (m) => m.group === g && bandOf(m.age) === b.label);
    byGroup[g] = cells;
    allAgesByGroup[g] = cellOf(seasons, data, (m) => m.group === g);
  }
  let teamWeeks = 0;
  for (const n of data.teamWeeks.values()) teamWeeks += n;
  const namedPerTeamWeek: Record<string, number | null> = {};
  let namedAll = 0;
  for (const g of USAGE_GROUPS) {
    const n = data.named.get(g) ?? 0;
    namedAll += n;
    namedPerTeamWeek[g] = teamWeeks === 0 ? null : n / teamWeeks;
  }
  namedPerTeamWeek["All"] = teamWeeks === 0 ? null : namedAll / teamWeeks;
  const tallies: Record<string, number[]> = { All: [] };
  for (const g of USAGE_GROUPS) tallies[g] = [];
  for (const [season, men] of seasons) {
    const contact = data.contact.get(season);
    for (const [id, m] of men) {
      if (m.share < STARTER_SHARE || !inUsage(m.group)) continue;
      const c = contact?.get(id) ?? 0;
      tallies[m.group!]!.push(c); tallies["All"]!.push(c);
    }
  }
  const contactOut: Record<string, { n: number; median: number | null; p90: number | null }> = {};
  for (const [g, xs] of Object.entries(tallies)) contactOut[g] = { n: xs.length, median: quantile(xs, 0.5), p90: quantile(xs, 0.9) };
  return {
    byBand, byGroup, allAges: cellOf(seasons, data, (m) => inUsage(m.group)), allAgesByGroup,
    namedPerTeamWeek, teamWeeks, contact: contactOut,
  };
}

/** A man's group from his listed position, as the watcher reads it. */
export const groupOf = (position: Position): CareerGroup => CAREER_GROUP[position];
