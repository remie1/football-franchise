/**
 * THE STAND-IN LEAGUE'S PAST SEASONS (ADR-100 §12): `pastSeasonsOf` and the `standin-seasons` command, on
 * made-up tables in the real tables' shapes.
 *
 *  1. Each team's record, points, division rank, seed and playoff wins, and each season's champion, under
 *     the teams' slots; a moved team's old code plays in its slot.
 *  2. Refused, by season, slot and count and never by team code, where the two tables disagree, the seeds
 *     are not the playoff teams, the division ranks are not one to four, a season is not over, or a code is
 *     unknown.
 *  3. The command writes `<league>.seasons.json` beside the league file and never the league file, prints no
 *     team code, changes nothing run twice, writes nothing on a dry run, and fetches staged.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { mkdir, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  LEAGUE_FILE_FORMAT, MOVED, PAST_SEASONS, PAST_SEASONS_FORMAT, REAL_TEAM_SLOTS, SEASONS_FILES, parseStandings, pastSeasonsOf, pastSeasonsPath,
  runStandinSeasons, serializeLeagueFile, slotOf, type SeasonGameRow, type StandingRow,
} from "../src/importer/real/index.js";

const slot = (i: number) => `T${String(i + 1).padStart(2, "0")}`;
/** The season's code for slot `i`: a moved team plays under its old code before `movedFrom`. */
const codeOf = (i: number, season: number, movedFrom: number) => {
  const now = REAL_TEAM_SLOTS[i]!;
  const old = Object.entries(MOVED).find(([, to]) => to === now)?.[0];
  return old !== undefined && season < movedFrom ? old : now;
};

/**
 * One made-up season: slot 2k hosts and beats 2k+1 (24-17; slots 4 and 5 tie 10-10). Each division's two
 * winners rank one and two. Playoffs: slot 0 beats slot 2 (wild card), slot 16 beats slot 18, then slot 0
 * beats slot 16 for the title; those four are seeded.
 */
function madeUpSeason(season: number, movedFrom = 0): { games: SeasonGameRow[]; standings: StandingRow[] } {
  const code = (i: number) => codeOf(i, season, movedFrom);
  const games: SeasonGameRow[] = [];
  for (let i = 0; i < 32; i += 2) {
    const tie = i === 4;
    games.push({ season, game_type: "REG", home_team: code(i), away_team: code(i + 1), home_score: tie ? 10 : 24, away_score: tie ? 10 : 17 });
  }
  games.push(
    { season, game_type: "WC", home_team: code(0), away_team: code(2), home_score: 31, away_score: 3 },
    { season, game_type: "WC", home_team: code(16), away_team: code(18), home_score: 20, away_score: 13 },
    { season, game_type: "SB", home_team: code(16), away_team: code(0), home_score: 7, away_score: 14 },
  );
  const seeds: Record<number, number> = { 0: 1, 2: 2, 16: 1, 18: 2 };
  const standings: StandingRow[] = [];
  for (let i = 0; i < 32; i++) {
    const tie = i === 4 || i === 5;
    const won = i % 2 === 0;
    // In each division (four slots), the two hosts won: they rank one and two, the visitors three and four.
    const divRank = (i % 4 === 0 ? 1 : i % 4 === 2 ? 2 : i % 4 === 1 ? 3 : 4);
    standings.push({
      season, team: code(i), wins: tie ? 0 : won ? 1 : 0, losses: tie ? 0 : won ? 0 : 1, ties: tie ? 1 : 0, divRank,
      scored: tie ? 10 : won ? 24 : 17, allowed: tie ? 10 : won ? 17 : 24, seed: seeds[i] ?? null,
    });
  }
  return { games, standings };
}

function madeUpSeasons(first: number, last: number, movedFrom = 0) {
  const games: SeasonGameRow[] = [];
  const standings: StandingRow[] = [];
  for (let y = first; y <= last; y++) {
    const s = madeUpSeason(y, movedFrom);
    games.push(...s.games);
    standings.push(...s.standings);
  }
  return { games, standings };
}

describe("past seasons from the two real tables (ADR-100 §12)", () => {
  it("knows each code's slot, a moved team's old one too", () => {
    expect(slotOf("BAL")).toBe("T01");
    expect(slotOf("OAK")).toBe(slotOf("LV"));
    expect(slotOf("SD")).toBe(slotOf("LAC"));
    expect(slotOf("STL")).toBe(slotOf("LA"));
    expect(slotOf("XXX")).toBeUndefined();
  });

  it("writes each team's season under its slot, with the champion, oldest season first", () => {
    const { games, standings } = madeUpSeasons(2004, 2006, 2006);
    const { seasons, counts } = pastSeasonsOf(games, standings, 2007, 3);
    expect(seasons.map((s) => s.season)).toEqual([2004, 2005, 2006]);
    expect(counts[0]).toEqual({ season: 2004, regularGames: 16, ties: 1, playoffGames: 3, playoffTeams: 4 });
    const s = seasons[0]!;
    expect(s.champion).toBe("T01");
    expect(s.teams.map((t) => t.team)).toEqual(Array.from({ length: 32 }, (_, i) => slot(i)));
    expect(s.teams[0]).toEqual({ team: "T01", wins: 1, losses: 0, ties: 0, pointsFor: 24, pointsAgainst: 17, divisionRank: 1, playoffSeed: 1, playoffWins: 2 });
    expect(s.teams[4]).toEqual({ team: "T05", wins: 0, losses: 0, ties: 1, pointsFor: 10, pointsAgainst: 10, divisionRank: 1, playoffWins: 0 });
    expect(s.teams[16]!.playoffWins).toBe(1);
    expect(s.teams.filter((t) => t.playoffSeed !== undefined).map((t) => t.team)).toEqual(["T01", "T03", "T17", "T19"]);
    // A moved team's old code (before 2006 here) lands in its slot: every season holds the same 32.
    expect(seasons.every((x) => x.teams.length === 32)).toBe(true);
  });

  const refusal = (edit: (t: { games: SeasonGameRow[]; standings: StandingRow[] }) => void) => {
    const t = madeUpSeasons(2004, 2005);
    edit(t);
    try {
      pastSeasonsOf(t.games, t.standings, 2006, 2);
    } catch (e) {
      return (e as Error).message;
    }
    return "built";
  };
  const codes = new Set([...REAL_TEAM_SLOTS, ...Object.keys(MOVED)]);
  const namesNoCode = (m: string) => !(m.match(/[A-Za-z]+/g) ?? []).some((w) => codes.has(w));

  it("refuses tables that disagree, by season and slot, never by code", () => {
    const m1 = refusal((t) => { t.standings[3] = { ...t.standings[3]!, wins: 5 }; });
    expect(m1).toMatch(/season 2004: the two tables disagree on 1 team\(s\)' record or points \(T04\)/);
    const m2 = refusal((t) => { t.standings[40] = { ...t.standings[40]!, seed: 3 }; });
    expect(m2).toMatch(/season 2005: the seeds and the playoff games disagree \(played unseeded: none; seeded, never played: T09\)/);
    const m3 = refusal((t) => { t.standings[0] = { ...t.standings[0]!, divRank: 2 }; });
    expect(m3).toMatch(/season 2004: division 1's ranks are 2, 2, 3, 4/);
    const m4 = refusal((t) => { t.games[0] = { ...t.games[0]!, home_score: null }; });
    expect(m4).toMatch(/season 2004 is not over/);
    const m5 = refusal((t) => { t.games.push({ season: 2005, game_type: "REG", home_team: "ZZZ", away_team: "BAL", home_score: 1, away_score: 0 }); });
    expect(m5).toMatch(/1 team code\(s\) in the tables that the slot table does not know/);
    const m6 = refusal((t) => { t.games = t.games.filter((g) => !(g.season === 2005 && g.game_type === "SB")); });
    expect(m6).toMatch(/season 2005: no title game/);
    for (const m of [m1, m2, m3, m4, m5, m6]) expect(namesNoCode(m), m).toBe(true);
  });

  it("reads the standings table, and refuses a quoted field or a short row by its line alone", () => {
    const head = "season,conf,division,team,wins,losses,ties,pct,div_rank,scored,allowed,net,sov,sos,seed,playoff";
    const rows = parseStandings(`${head}\n2020,AFC,AFC North,BAL,11,5,0,0.6875,2,468,303,165,0.5,0.4,5,LostDV\n2020,AFC,AFC North,CIN,4,11,1,0.28,4,311,424,-113,0.4,0.5,,\n`);
    expect(rows).toEqual([
      { season: 2020, team: "BAL", wins: 11, losses: 5, ties: 0, divRank: 2, scored: 468, allowed: 303, seed: 5 },
      { season: 2020, team: "CIN", wins: 4, losses: 11, ties: 1, divRank: 4, scored: 311, allowed: 424, seed: null },
    ]);
    expect(() => parseStandings(`${head}\n2020,AFC,"AFC, North",BAL,11,5,0,0.6,2,468,303,165,0.5,0.4,5,LostDV\n`)).toThrow(/line 2 holds a quoted field/);
    expect(() => parseStandings(`${head}\n2020,AFC,AFC North,BAL,11\n`)).toThrow(/line 2 has 5 fields, its header 16/);
    expect(() => parseStandings("season,team\n")).toThrow(/no wins, losses, ties, div_rank, scored, allowed, seed column/);
  });
});

describe("the standin-seasons command", () => {
  const SEASON = 2030;
  const today = new Date("2030-02-20T12:00:00Z");
  const standingsText = (rows: readonly StandingRow[]) => [
    "season,conf,division,team,wins,losses,ties,pct,div_rank,scored,allowed,net,sov,sos,seed,playoff",
    ...rows.map((r) => [r.season, "X", "Y", r.team, r.wins, r.losses, r.ties, 0.5, r.divRank, r.scored, r.allowed, 0, 0.5, 0.5, r.seed ?? "", ""].join(",")),
  ].join("\n") + "\n";
  const sha = (b: string | Uint8Array) => createHash("sha256").update(b).digest("hex");

  /** A made-up package: a league file of `SEASON`, and the tables for the twenty seasons before it. */
  async function setUp() {
    const pkg = await mkdtemp(join(tmpdir(), "ff-seasons-"));
    await mkdir(join(pkg, "leagues"), { recursive: true });
    const league = join(pkg, "leagues", "standin-2030-01-01.json");
    await writeFile(league, serializeLeagueFile({ format: LEAGUE_FILE_FORMAT, season: SEASON, snapshotDate: "2030-01-01", league: { teams: [] } }));
    const tables = madeUpSeasons(SEASON - PAST_SEASONS, SEASON - 1, SEASON - 10);
    const schedulesBytes = new TextEncoder().encode("made-up schedules: the rows come through the read seam");
    const standings = standingsText(tables.standings);
    const lines: string[] = [];
    const deps = {
      now: today, pkg, cwd: pkg, log: (l: string) => lines.push(l),
      read: (async <T>(_dir: string, key: string) => { expect(key).toBe("schedules"); return tables.games as unknown as T[]; }),
      download: async (url: string) => {
        if (url === SEASONS_FILES.schedules.url) return schedulesBytes;
        if (url === SEASONS_FILES.standings.url) return new TextEncoder().encode(standings);
        throw new Error(`no such table: ${url}`);
      },
    };
    return { pkg, league, lines, deps, schedulesBytes, standings };
  }

  it("fetches staged, writes the seasons beside the league file and never the league file, and prints no team code", async () => {
    const { pkg, league, lines, deps, schedulesBytes, standings } = await setUp();
    const leagueBefore = readFileSync(league, "utf8");
    await runStandinSeasons(["--fetch"], deps);
    const dir = join(pkg, "data-cache", "real", "seasons", "2030-02-20");
    expect((await readdir(join(pkg, "data-cache", "real", "seasons"))).sort()).toEqual(["2030-02-20"]);
    const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
    expect(manifest.files.schedules.sha256).toBe(sha(schedulesBytes));
    expect(manifest.files.standings.sha256).toBe(sha(standings));
    expect(readFileSync(league, "utf8")).toBe(leagueBefore);
    const out = pastSeasonsPath(league);
    const file = JSON.parse(readFileSync(out, "utf8"));
    expect(file.format).toBe(PAST_SEASONS_FORMAT);
    expect(file.season).toBe(SEASON);
    expect(file.source).toEqual({ snapshot: "2030-02-20", sha256: { schedules: sha(schedulesBytes), standings: sha(standings) } });
    expect(file.seasons.map((s: { season: number }) => s.season)).toEqual(Array.from({ length: PAST_SEASONS }, (_, i) => SEASON - PAST_SEASONS + i));
    expect(lines.at(-1)).toMatch(/wrote leagues\/standin-2030-01-01\.seasons\.json/);
    const codes = new Set([...REAL_TEAM_SLOTS, ...Object.keys(MOVED)]);
    for (const text of [...lines, readFileSync(out, "utf8")]) {
      expect((text.match(/[A-Za-z0-9]+/g) ?? []).filter((w) => codes.has(w))).toEqual([]);
    }
  });

  it("changes nothing run twice, writes nothing on a dry run, and refuses a second fetch the same day", async () => {
    const { league, lines, deps } = await setUp();
    await runStandinSeasons(["--fetch"], deps);
    const out = pastSeasonsPath(league);
    const first = readFileSync(out, "utf8");
    lines.length = 0;
    await runStandinSeasons([], deps);
    expect(readFileSync(out, "utf8")).toBe(first);
    expect(lines.at(-1)).toMatch(/unchanged: leagues\/standin-2030-01-01\.seasons\.json/);
    await expect(runStandinSeasons(["--fetch"], deps)).rejects.toThrow(/is there already/);

    const fresh = await setUp();
    await runStandinSeasons(["--fetch", "--dry-run"], fresh.deps);
    expect(existsSync(pastSeasonsPath(fresh.league))).toBe(false);
    expect(fresh.lines.at(-1)).toMatch(/dry run, nothing written/);
  });

  it("refuses a table that is not the one fetched, an unknown flag, and a cache outside data-cache", async () => {
    const { pkg, deps } = await setUp();
    await runStandinSeasons(["--fetch", "--dry-run"], deps);
    const dir = join(pkg, "data-cache", "real", "seasons", "2030-02-20");
    await writeFile(join(dir, SEASONS_FILES.standings.file), "season,team\n");
    await expect(runStandinSeasons(["--snapshot", dir], deps)).rejects.toThrow(/standings\.csv is not the file that was fetched/);
    await expect(runStandinSeasons(["--seasons", "5"], deps)).rejects.toThrow(/unknown argument --seasons/);
    await expect(runStandinSeasons(["--cache", "elsewhere"], deps)).rejects.toThrow(/--cache must be inside/);
  });
});
