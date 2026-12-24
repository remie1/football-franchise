/**
 * THE STAND-IN LEAGUE'S PAST SEASONS (ADR-100 §12; ADR-088 R1, Charter rule 7).
 *
 * The real NFL's last `PAST_SEASONS` finished seasons before the league's first, written as the league's
 * own finished seasons (`SeasonRecord`, ADR-100 S2) under the stand-in teams' slots: each team's
 * regular-season record and points, its division rank, its playoff seed when it made the playoffs, its
 * playoff wins, and each season's champion. So a new stand-in league starts with the droughts, dynasties
 * and last seasons its real teams carry (the news reads them: ADR-100 §4.6 and §5).
 *
 * Two real tables: nflverse's schedules (every game's result; the records, points, playoff wins and the
 * champion are counted from it) and nfldata's standings (each team's division rank and playoff seed, which
 * the schedules do not hold). Each is checked against the other before anything is made: the same 32 teams
 * a season, the same records and points, the seeded teams exactly those that played a playoff game, and
 * the division ranks one to four within each of the league's divisions. No head coach or GM: the stand-in
 * league's staffs are made up, so no real coach is named.
 *
 * Only `importer/real/` reads the tables (Charter rule 7). What leaves it is slots (`T01`..`T32`) and
 * numbers; no refusal names a team code, only a slot or a count.
 */
import type { SeasonRecord, TeamId, TeamSeasonRecord } from "@ff/contracts";
import { REAL_TEAM_SLOTS } from "./positions.js";

export const PAST_SEASONS_FORMAT = "ff-standin-seasons/1";

/**
 * How many finished seasons the file carries (CHOSEN): twenty, enough for a long playoff drought (ten
 * seasons, ADR-100 §11) twice over, a dynasty's window (four) and a head coach's whole era.
 */
export const PAST_SEASONS = 20;

/** Teams that moved, by the code their seasons were played under before (nflverse spells each season as it was). */
export const MOVED: Readonly<Record<string, string>> = { OAK: "LV", SD: "LAC", STL: "LA" };

/** The playoff games' types in nflverse's schedules, the title game last. */
export const PLAYOFF_TYPES: readonly string[] = ["WC", "DIV", "CON", "SB"];

/** The schedules' columns read here (nflverse `schedules/games.parquet`). */
export interface SeasonGameRow {
  readonly season: number;
  readonly game_type: string;
  readonly home_team: string;
  readonly away_team: string;
  /** Null until the game is played. */
  readonly home_score: number | null;
  readonly away_score: number | null;
}

/** The standings' columns read here (nfldata `standings.csv`). `seed` is null for a team that missed the playoffs. */
export interface StandingRow {
  readonly season: number;
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly divRank: number;
  readonly scored: number;
  readonly allowed: number;
  readonly seed: number | null;
}

/** The file `standin-seasons` writes beside a stand-in league file (`<league>.seasons.json`). */
export interface PastSeasonsFile {
  readonly format: typeof PAST_SEASONS_FORMAT;
  /** The league file's season: the seasons held are the `PAST_SEASONS` before it, oldest first. */
  readonly season: number;
  /** The snapshot it was made from: its folder's date and each table's sha256, so a second run is known to read the same. */
  readonly source: { readonly snapshot: string; readonly sha256: Readonly<Record<string, string>> };
  readonly seasons: readonly SeasonRecord[];
}

/** The slot (`T01`..`T32`) a real team code plays in, or undefined for a code the slot table does not know. */
export function slotOf(code: string): TeamId | undefined {
  const i = REAL_TEAM_SLOTS.indexOf(MOVED[code] ?? code);
  return i < 0 ? undefined : (`T${String(i + 1).padStart(2, "0")}` as TeamId);
}

/** The columns `parseStandings` needs, by header name. */
const STANDING_COLUMNS = ["season", "team", "wins", "losses", "ties", "div_rank", "scored", "allowed", "seed"] as const;

/**
 * nfldata's `standings.csv`, read. The file has no quoted fields; one with a quote, a row whose field count
 * differs from the header's, or a number that does not read is refused by its line number alone (no value).
 */
export function parseStandings(text: string): StandingRow[] {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const header = (lines[0] ?? "").split(",");
  const at = Object.fromEntries(STANDING_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<(typeof STANDING_COLUMNS)[number], number>;
  const missing = STANDING_COLUMNS.filter((c) => at[c] < 0);
  if (missing.length > 0) throw new Error(`the standings table has no ${missing.join(", ")} column`);
  const rows: StandingRow[] = [];
  for (let n = 1; n < lines.length; n++) {
    const line = lines[n]!;
    if (line.includes("\"")) throw new Error(`the standings table's line ${n + 1} holds a quoted field, which this reader does not read`);
    const f = line.split(",");
    if (f.length !== header.length) throw new Error(`the standings table's line ${n + 1} has ${f.length} fields, its header ${header.length}`);
    const num = (c: (typeof STANDING_COLUMNS)[number]): number => {
      const v = Number(f[at[c]]);
      if (f[at[c]] === "" || !Number.isFinite(v)) throw new Error(`the standings table's line ${n + 1}: its ${c} is not a number`);
      return v;
    };
    const seed = f[at.seed]!;
    rows.push({
      season: num("season"), team: f[at.team]!, wins: num("wins"), losses: num("losses"), ties: num("ties"),
      divRank: num("div_rank"), scored: num("scored"), allowed: num("allowed"),
      seed: seed === "" || seed === "NA" ? null : num("seed"),
    });
  }
  return rows;
}

/** What one built season was checked against, counts only. */
export interface PastSeasonCounts {
  readonly season: number;
  readonly regularGames: number;
  readonly ties: number;
  readonly playoffGames: number;
  readonly playoffTeams: number;
}

/**
 * The `count` finished seasons before `firstSeason`, oldest first, from the two tables; refused (by
 * season, slot and count, never a team code) where they disagree or a season is not over.
 */
export function pastSeasonsOf(
  games: readonly SeasonGameRow[], standings: readonly StandingRow[], firstSeason: number, count: number = PAST_SEASONS,
): { seasons: SeasonRecord[]; counts: PastSeasonCounts[] } {
  const unknown = new Set([...games.flatMap((g) => [g.home_team, g.away_team]), ...standings.map((s) => s.team)].filter((c) => slotOf(c) === undefined));
  if (unknown.size > 0) throw new Error(`${unknown.size} team code(s) in the tables that the slot table does not know`);
  const seasons: SeasonRecord[] = [];
  const counts: PastSeasonCounts[] = [];
  for (let y = firstSeason - count; y < firstSeason; y++) {
    const played = games.filter((g) => g.season === y);
    const regular = played.filter((g) => g.game_type === "REG");
    const playoff = played.filter((g) => PLAYOFF_TYPES.includes(g.game_type));
    if (regular.length === 0) throw new Error(`season ${y}: no regular-season games in the schedules`);
    if (played.some((g) => g.home_score === null || g.away_score === null)) throw new Error(`season ${y} is not over: a game has no score`);
    const other = played.length - regular.length - playoff.length;
    if (other > 0) throw new Error(`season ${y}: ${other} game(s) of a type this step does not read`);

    const team = new Map<string, { wins: number; losses: number; ties: number; pointsFor: number; pointsAgainst: number; playoffWins: number }>();
    const of = (code: string) => {
      const slot = slotOf(code)!;
      let t = team.get(slot);
      if (t === undefined) team.set(slot, (t = { wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, playoffWins: 0 }));
      return t;
    };
    let ties = 0;
    for (const g of regular) {
      const home = of(g.home_team), away = of(g.away_team);
      const hs = g.home_score!, as = g.away_score!;
      home.pointsFor += hs; home.pointsAgainst += as; away.pointsFor += as; away.pointsAgainst += hs;
      if (hs > as) { home.wins++; away.losses++; } else if (as > hs) { away.wins++; home.losses++; } else { home.ties++; away.ties++; ties++; }
    }
    if (team.size !== 32) throw new Error(`season ${y}: ${team.size} teams played regular-season games, expected 32`);
    const inPlayoffs = new Set<string>();
    let champion: TeamId | undefined;
    for (const g of playoff) {
      if (g.home_score === g.away_score) throw new Error(`season ${y}: a playoff game is tied`);
      const winner = g.home_score! > g.away_score! ? g.home_team : g.away_team;
      of(winner).playoffWins++;
      inPlayoffs.add(slotOf(g.home_team)!).add(slotOf(g.away_team)!);
      if (g.game_type === "SB") {
        if (champion !== undefined) throw new Error(`season ${y}: more than one title game`);
        champion = slotOf(winner)!;
      }
    }
    if (champion === undefined) throw new Error(`season ${y}: no title game in the schedules`);

    const standing = new Map<string, StandingRow>();
    for (const s of standings.filter((r) => r.season === y)) {
      const slot = slotOf(s.team)!;
      if (standing.has(slot)) throw new Error(`season ${y}: slot ${slot} has two standings rows`);
      standing.set(slot, s);
    }
    if (standing.size !== 32) throw new Error(`season ${y}: the standings hold ${standing.size} teams, expected 32`);
    const disagree = [...team].filter(([slot, t]) => {
      const s = standing.get(slot);
      return s === undefined || s.wins !== t.wins || s.losses !== t.losses || s.ties !== t.ties || s.scored !== t.pointsFor || s.allowed !== t.pointsAgainst;
    }).map(([slot]) => slot);
    if (disagree.length > 0) throw new Error(`season ${y}: the two tables disagree on ${disagree.length} team(s)' record or points (${disagree.sort().join(", ")})`);
    const seeded = new Set([...standing].filter(([, s]) => s.seed !== null).map(([slot]) => slot));
    const unseeded = [...inPlayoffs].filter((slot) => !seeded.has(slot)).sort();
    const idle = [...seeded].filter((slot) => !inPlayoffs.has(slot)).sort();
    if (unseeded.length > 0 || idle.length > 0) {
      throw new Error(`season ${y}: the seeds and the playoff games disagree (played unseeded: ${unseeded.join(", ") || "none"}; seeded, never played: ${idle.join(", ") || "none"})`);
    }
    // The league's divisions are four slots in a row (positions.ts): each holds ranks one to four once.
    for (let d = 0; d < 8; d++) {
      const ranks = [1, 2, 3, 4].map((k) => standing.get(`T${String(d * 4 + k).padStart(2, "0")}`)!.divRank).sort();
      if (ranks.join() !== "1,2,3,4") throw new Error(`season ${y}: division ${d + 1}'s ranks are ${ranks.join(", ")}, not one to four`);
    }

    const teams: TeamSeasonRecord[] = [...team].sort(([a], [b]) => (a < b ? -1 : 1)).map(([slot, t]) => {
      const s = standing.get(slot)!;
      return {
        team: slot as TeamId, wins: t.wins, losses: t.losses, ties: t.ties, pointsFor: t.pointsFor, pointsAgainst: t.pointsAgainst,
        divisionRank: s.divRank, ...(s.seed === null ? {} : { playoffSeed: s.seed }), playoffWins: t.playoffWins,
      };
    });
    seasons.push({ season: y, champion, teams });
    counts.push({ season: y, regularGames: regular.length, ties, playoffGames: playoff.length, playoffTeams: inPlayoffs.size });
  }
  return { seasons, counts };
}

/** The file as written: one line, ending in a newline, as the league file is. */
export function serializePastSeasons(file: PastSeasonsFile): string {
  return JSON.stringify(file) + "\n";
}

/** The past seasons file's path beside a league file's (`standin-<date>.json` → `standin-<date>.seasons.json`). */
export function pastSeasonsPath(leaguePath: string): string {
  if (!leaguePath.endsWith(".json")) throw new Error("the league file's name does not end in .json");
  return `${leaguePath.slice(0, -".json".length)}.seasons.json`;
}
