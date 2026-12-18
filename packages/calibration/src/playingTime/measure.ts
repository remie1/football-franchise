/**
 * ADR-097 step 0: playing time, counted the same way on both sides (real NFL and our league).
 *
 * Pure. Both sides hand in one line per man per team per regular-season game (his offense, defense
 * and special teams snaps) and, per season, each man's group and age. From them:
 *
 * - **A season line** (the shared definitions of `careers/usage.ts`, `snapSeasons`): his team is the
 *   one he logged the most snaps of every kind with (ties: the earlier team code); his side is
 *   offense or defense, whichever he played more (offense on a tie above 0; none with special teams
 *   only, and then he has no line); his **share** is his snaps on that side for that team over the
 *   sum, across that team's games, of each game's busiest man on that side for that team, so games
 *   he missed count zero. Added here: **games**, the games he played on his side over his team's
 *   games, and **per game**, his snaps on his side over the busiest man's snaps in the games he
 *   played on his side.
 * - **A starter** has a share of at least `STARTER_SHARE` (the real-careers report's definition).
 *   Each starter with a line the next season is "followed"; his change in share splits into the part
 *   from games played and the part from his share of the games he plays (`splitChange`), each part
 *   valued at the average of the two years, so the two parts add up to the change.
 * - **Healthy both years**: games of at least `HEALTHY_GAMES` both seasons. Of those, **benched**:
 *   per game under `BENCHED_PER_GAME` the next season; **trimmed**: per game down by at least
 *   `TRIM.from` and less than `TRIM.to` (5 to 25 points). The two are counted apart (ADR-097 §2 lists them as separate
 *   rows), so a man down 20 points to just under half the snaps is in both.
 * - **Backups**: a share under `STARTER_SHARE`, followed the same way.
 *
 * Ages are reported in two bands (25-27 and 30-32): the gap between them is what ADR-097 is about.
 * Nothing here reads a position to decide anything; groups are only how the rows are cut.
 */

import type { CareerGroup } from "../careers/groups.js";
import { USAGE_GROUPS } from "../careers/groups.js";

/** One man's snaps for one team in one regular-season game. */
export interface GameLine {
  readonly season: number;
  readonly gameId: string;
  readonly team: string;
  readonly player: string;
  readonly offense: number;
  readonly defense: number;
  readonly special: number;
}

export type Side = "offense" | "defense";

/** One man's season on his side of the ball. */
export interface SeasonLine {
  readonly team: string;
  readonly side: Side;
  /** 0-1: his snaps on his side over the team's busiest-man snaps on that side, every game. */
  readonly share: number;
  /** 0-1: the games he played on his side over his team's games. */
  readonly games: number;
  /** 0-1: his snaps on his side over the busiest man's, in the games he played on his side. */
  readonly perGame: number;
}

/** A season line with the man's group and age that season (null when not known). */
export interface PlayerSeason extends SeasonLine {
  readonly group: CareerGroup | null;
  readonly age: number | null;
}

/** Every season's men, by season then by id. */
export type Seasons = ReadonlyMap<number, ReadonlyMap<string, PlayerSeason>>;

export const STARTER_SHARE = 0.5;
export const HEALTHY_GAMES = 0.75;
export const BENCHED_PER_GAME = 0.5;
export const TRIM = { from: 0.05, to: 0.25 } as const;

export const AGE_BANDS = [
  { label: "25-27", from: 25, to: 27 },
  { label: "30-32", from: 30, to: 32 },
] as const;
export type AgeBand = (typeof AGE_BANDS)[number]["label"];

export const bandOf = (age: number | null): AgeBand | null => {
  if (age === null) return null;
  for (const b of AGE_BANDS) if (age >= b.from && age <= b.to) return b.label;
  return null;
};

/** Each man's season lines from one season's game lines, by id. */
export function seasonLines(lines: readonly GameLine[], season: number): Map<string, SeasonLine> {
  // The busiest man on each side in each team's game, and each team's games.
  const busiest = new Map<string, { offense: number; defense: number }>();
  for (const l of lines) {
    if (l.season !== season) continue;
    const key = `${l.team}|${l.gameId}`;
    const b = busiest.get(key) ?? { offense: 0, defense: 0 };
    busiest.set(key, { offense: Math.max(b.offense, l.offense), defense: Math.max(b.defense, l.defense) });
  }
  const teamTotal = new Map<string, { offense: number; defense: number; games: number }>();
  for (const [key, b] of busiest) {
    const team = key.slice(0, key.indexOf("|"));
    const t = teamTotal.get(team) ?? { offense: 0, defense: 0, games: 0 };
    teamTotal.set(team, { offense: t.offense + b.offense, defense: t.defense + b.defense, games: t.games + 1 });
  }
  interface TeamTally { offense: number; defense: number; all: number; games: { offense: number; defense: number }; busiestPlayed: { offense: number; defense: number } }
  const men = new Map<string, Map<string, TeamTally>>();
  for (const l of lines) {
    if (l.season !== season) continue;
    const all = l.offense + l.defense + l.special;
    if (all === 0) continue;
    const byTeam = men.get(l.player) ?? new Map<string, TeamTally>();
    const t = byTeam.get(l.team) ?? { offense: 0, defense: 0, all: 0, games: { offense: 0, defense: 0 }, busiestPlayed: { offense: 0, defense: 0 } };
    const b = busiest.get(`${l.team}|${l.gameId}`)!;
    t.offense += l.offense; t.defense += l.defense; t.all += all;
    if (l.offense > 0) { t.games.offense++; t.busiestPlayed.offense += b.offense; }
    if (l.defense > 0) { t.games.defense++; t.busiestPlayed.defense += b.defense; }
    byTeam.set(l.team, t);
    men.set(l.player, byTeam);
  }
  const out = new Map<string, SeasonLine>();
  for (const [id, byTeam] of men) {
    let offense = 0, defense = 0;
    for (const t of byTeam.values()) { offense += t.offense; defense += t.defense; }
    const side: Side | null = offense > defense ? "offense" : defense > offense ? "defense" : offense > 0 ? "offense" : null;
    if (side === null) continue;
    const [team, own] = [...byTeam.entries()].sort((a, b) => b[1].all - a[1].all || (a[0] < b[0] ? -1 : 1))[0]!;
    const total = teamTotal.get(team)!;
    if (total[side] === 0 || own[side] === 0) continue;
    out.set(id, {
      team, side,
      share: own[side] / total[side],
      games: own.games[side] / total.games,
      perGame: own.busiestPlayed[side] > 0 ? own[side] / own.busiestPlayed[side] : 0,
    });
  }
  return out;
}

/** A man's group and age in one season (null when not known). */
export type InfoOf = (id: string) => { readonly group: CareerGroup | null; readonly age: number | null };

/** One season's men: their season lines with the group and age `info` gives each (ids in sorted order, so the same lines give the same map). */
export function playerSeasons(lines: readonly GameLine[], season: number, info: InfoOf): Map<string, PlayerSeason> {
  const out = new Map<string, PlayerSeason>();
  for (const [id, line] of [...seasonLines(lines, season).entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
    const i = info(id);
    out.set(id, { ...line, group: i.group, age: i.age });
  }
  return out;
}

/**
 * A change in share (`next.share - was.share`) split into the part from games played and the part
 * from his share of the games he plays. share = games × perGame only when every game's busiest man
 * plays the same number of snaps, so the split is taken on games × perGame, and what that product
 * does not carry (`rest`) is reported, not hidden.
 */
export function splitChange(was: SeasonLine, next: SeasonLine): { change: number; fromGames: number; fromPerGame: number; rest: number } {
  const change = next.share - was.share;
  const fromGames = (next.games - was.games) * (was.perGame + next.perGame) / 2;
  const fromPerGame = (next.perGame - was.perGame) * (was.games + next.games) / 2;
  return { change, fromGames, fromPerGame, rest: change - fromGames - fromPerGame };
}

/** One cell of the table: starters (and backups) in one age band, all groups or one. */
export interface Cell {
  /** Starter seasons in the band (followed or not). */
  readonly starters: number;
  /** Their mean per-game share and games played. */
  readonly perGame: number | null;
  readonly games: number | null;
  /** Starters followed into the next season, and the mean change and its parts (share points, 0-1). */
  readonly followed: number;
  readonly change: number | null;
  readonly fromGames: number | null;
  readonly fromPerGame: number | null;
  /** Followed and healthy both years; of them the share benched and the share trimmed. */
  readonly healthy: number;
  readonly benched: number | null;
  readonly trimmed: number | null;
  /** Backups followed, and their mean change. */
  readonly backups: number;
  readonly backupChange: number | null;
}

const mean = (xs: readonly number[]): number | null => (xs.length === 0 ? null : xs.reduce((s, x) => s + x, 0) / xs.length);
const rate = (hits: number, n: number): number | null => (n === 0 ? null : hits / n);

function cellOf(seasons: Seasons, keep: (m: PlayerSeason) => boolean): Cell {
  const perGame: number[] = [], games: number[] = [];
  const change: number[] = [], fromGames: number[] = [], fromPerGame: number[] = [];
  let healthy = 0, benched = 0, trimmed = 0;
  const backupChange: number[] = [];
  for (const [season, men] of seasons) {
    const next = seasons.get(season + 1);
    for (const [id, m] of men) {
      if (!keep(m)) continue;
      const starter = m.share >= STARTER_SHARE;
      if (starter) { perGame.push(m.perGame); games.push(m.games); }
      const n = next?.get(id);
      if (n === undefined) continue;
      if (!starter) { backupChange.push(n.share - m.share); continue; }
      const s = splitChange(m, n);
      change.push(s.change); fromGames.push(s.fromGames); fromPerGame.push(s.fromPerGame);
      if (m.games >= HEALTHY_GAMES && n.games >= HEALTHY_GAMES) {
        healthy++;
        const d = n.perGame - m.perGame;
        if (n.perGame < BENCHED_PER_GAME) benched++;
        if (d <= -TRIM.from && d > -TRIM.to) trimmed++;
      }
    }
  }
  return {
    starters: perGame.length, perGame: mean(perGame), games: mean(games),
    followed: change.length, change: mean(change), fromGames: mean(fromGames), fromPerGame: mean(fromPerGame),
    healthy, benched: rate(benched, healthy), trimmed: rate(trimmed, healthy),
    backups: backupChange.length, backupChange: mean(backupChange),
  };
}

/** The whole count: by age band, for all groups and each usage group; and every starter's per-game share by group, all ages. */
export interface PlayingTime {
  readonly byBand: Readonly<Record<AgeBand, Cell>>;
  readonly byGroup: Readonly<Record<string, Readonly<Record<AgeBand, Cell>>>>;
  /** Every age: starters' per-game share and games played, all groups and by group. */
  readonly allAges: Cell;
  readonly allAgesByGroup: Readonly<Record<string, Cell>>;
  /** Player seasons read, and seasons. */
  readonly playerSeasons: number;
  readonly seasons: readonly number[];
}

export function measurePlayingTime(seasons: Seasons): PlayingTime {
  const inUsage = (m: PlayerSeason) => m.group !== null && (USAGE_GROUPS as readonly string[]).includes(m.group);
  const byBand = {} as Record<AgeBand, Cell>;
  for (const b of AGE_BANDS) byBand[b.label] = cellOf(seasons, (m) => inUsage(m) && bandOf(m.age) === b.label);
  const byGroup: Record<string, Record<AgeBand, Cell>> = {};
  const allAgesByGroup: Record<string, Cell> = {};
  for (const g of USAGE_GROUPS) {
    const cells = {} as Record<AgeBand, Cell>;
    for (const b of AGE_BANDS) cells[b.label] = cellOf(seasons, (m) => m.group === g && bandOf(m.age) === b.label);
    byGroup[g] = cells;
    allAgesByGroup[g] = cellOf(seasons, (m) => m.group === g);
  }
  let playerSeasons = 0;
  for (const men of seasons.values()) playerSeasons += men.size;
  return {
    byBand, byGroup, allAges: cellOf(seasons, inUsage), allAgesByGroup, playerSeasons,
    seasons: [...seasons.keys()].sort((a, b) => a - b),
  };
}

/**
 * ADR-097 §8's marks, each as a tolerance around the real value counted by the same code (so a
 * recount of the real side moves the target with it). Reported, never enforced: step 0 only counts.
 */
export const MARKS = {
  /** Per-game share of starters, all groups and every age: within this many share points of real. */
  perGameLeague: 0.02,
  /** Each group's per-game share, every age. */
  perGameGroup: 0.06,
  /** Trimmed share of healthy starters, each band. */
  trimmed: 0.05,
  /** Benched share of healthy starters, each band. */
  benched: 0.04,
  /** Backups' change at 30-32. */
  backupChange30: 0.05,
} as const;

export interface Mark {
  readonly name: string;
  readonly real: number | null;
  readonly ours: number | null;
  readonly within: number;
  readonly pass: boolean | null;
}

export function marks(real: PlayingTime, ours: PlayingTime): Mark[] {
  const mk = (name: string, r: number | null, o: number | null, within: number): Mark => ({
    name, real: r, ours: o, within, pass: r === null || o === null ? null : Math.abs(o - r) <= within + 1e-12,
  });
  const out: Mark[] = [mk("starters' per-game share, every age", real.allAges.perGame, ours.allAges.perGame, MARKS.perGameLeague)];
  for (const g of USAGE_GROUPS) out.push(mk(`${g} starters' per-game share`, real.allAgesByGroup[g]!.perGame, ours.allAgesByGroup[g]!.perGame, MARKS.perGameGroup));
  for (const b of AGE_BANDS) {
    out.push(mk(`healthy starters trimmed 5-25 points, ${b.label}`, real.byBand[b.label].trimmed, ours.byBand[b.label].trimmed, MARKS.trimmed));
    out.push(mk(`healthy starters benched, ${b.label}`, real.byBand[b.label].benched, ours.byBand[b.label].benched, MARKS.benched));
  }
  out.push(mk("backups' change, 30-32", real.byBand["30-32"].backupChange, ours.byBand["30-32"].backupChange, MARKS.backupChange30));
  return out;
}
