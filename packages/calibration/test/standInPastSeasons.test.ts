/**
 * A STAND-IN LEAGUE'S REAL PAST (ADR-100 §12).
 *
 * The past seasons attributes' `standin-seasons` wrote beside the committed stand-in league file, read the
 * way the season command reads them, and the refusals that keep a file made for another league out.
 */
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { teamId, type SeasonRecord, type TeamId } from "@ff/contracts";
import { parsePastSeasons, PAST_SEASONS_FORMAT, pastSeasonsPathOf, readPastSeasons } from "../src/season/pastSeasons.js";
import { readStandInFile } from "../src/season/standInLeague.js";

// The committed league file and its past, by name (a new snapshot is a deliberate change to this test).
const LEAGUE = join(__dirname, "..", "..", "attributes", "leagues", "standin-2026-10-23.json");
const file = readStandInFile(readFileSync(LEAGUE, "utf8"));
const teams: TeamId[] = file.league.teams.map((t) => t.id);

describe("the stand-in league's real past", () => {
  const { seasons, path } = readPastSeasons(LEAGUE, file.season, teams);

  it("is the twenty finished seasons before the league file's, oldest first, every team in each", () => {
    expect(path).toBe(pastSeasonsPathOf(LEAGUE));
    expect(seasons).toHaveLength(20);
    expect(seasons.map((s) => s.season)).toEqual(Array.from({ length: 20 }, (_, i) => file.season - 20 + i));
    for (const s of seasons) {
      expect(s.teams.map((t) => t.team)).toEqual(teams);
      // A 16-game season to 2020, 17 games from 2021; one 2022 game was called off and never played.
      const games = s.season >= 2021 ? 17 : 16;
      const short = s.teams.filter((t) => t.wins + t.losses + t.ties !== games);
      expect(short.map((t) => t.wins + t.losses + t.ties)).toEqual(s.season === 2022 ? [16, 16] : []);
    }
  });

  it("has each season's division winners, seeds and champion as the real league's rules make them", () => {
    for (const s of seasons) {
      expect(s.teams.filter((t) => t.divisionRank === 1)).toHaveLength(8);
      const seeded = s.teams.filter((t) => t.playoffSeed !== undefined);
      // Twelve playoff teams to 2019, fourteen from 2020: seeds 1 to 6 or 7 in each conference.
      expect(seeded).toHaveLength(s.season >= 2020 ? 14 : 12);
      for (const t of seeded) expect(t.playoffSeed).toBeLessThanOrEqual(s.season >= 2020 ? 7 : 6);
      for (const t of s.teams) if (t.playoffSeed === undefined) expect(t.playoffWins).toBe(0);
      const champion = s.teams.find((t) => t.team === s.champion)!;
      // Three wins from a bye, four from the wild-card round; nobody else wins more than three.
      expect(champion.playoffWins).toBeGreaterThanOrEqual(3);
      expect(s.teams.filter((t) => t.team !== s.champion).every((t) => t.playoffWins <= 3)).toBe(true);
      // A made-up staff stands in: the real seasons carry no coach or GM.
      for (const t of s.teams) {
        expect(t.headCoach).toBeUndefined();
        expect(t.gm).toBeUndefined();
      }
    }
  });
});

describe("reading a league's past seasons", () => {
  const two: TeamId[] = [teamId("T01"), teamId("T02")];
  const season = (year: number, champion = "T01"): SeasonRecord => ({
    season: year,
    champion: teamId(champion),
    teams: two.map((team) => ({ team, wins: 8, losses: 9, ties: 0, pointsFor: 300, pointsAgainst: 310, divisionRank: 1, playoffWins: 0 })),
  });
  const text = (seasons: SeasonRecord[], extra: Record<string, unknown> = {}) =>
    JSON.stringify({ format: PAST_SEASONS_FORMAT, season: 2026, source: { snapshot: "2026-12-18", sha256: {} }, seasons, ...extra });

  it("names the file beside the league file", () => {
    expect(pastSeasonsPathOf("leagues/standin-2026-10-23.json")).toBe("leagues/standin-2026-10-23.seasons.json");
    expect(() => pastSeasonsPathOf("leagues/standin")).toThrow(/does not end in \.json/);
  });

  it("reads seasons that end the season before the league's", () => {
    expect(parsePastSeasons(text([season(2024), season(2025)]), "p", 2026, two).map((s) => s.season)).toEqual([2024, 2025]);
    expect(parsePastSeasons(text([]), "p", 2026, two)).toEqual([]);
  });

  it("refuses a file made for another league or out of order, naming the file", () => {
    expect(() => parsePastSeasons(text([season(2025)], { format: "ff-standin-league/1" }), "p.json", 2026, two)).toThrow(/p\.json is not a past seasons file/);
    expect(() => parsePastSeasons(text([season(2025)]), "p.json", 2027, two)).toThrow(/season 2026, and this one's is 2027/);
    expect(() => parsePastSeasons(text([season(2025), season(2024)]), "p.json", 2026, two)).toThrow(/found 2025 where 2024 belongs/);
    expect(() => parsePastSeasons(text([season(2023), season(2024)]), "p.json", 2026, two)).toThrow(/found 2023 where 2024 belongs/);
    expect(() => parsePastSeasons(text([season(2025)]), "p.json", 2026, [...two, teamId("T03")])).toThrow(/season 2025 does not hold the league's teams/);
    expect(() => parsePastSeasons(text([season(2025, "T09")]), "p.json", 2026, two)).toThrow(/season 2025's champion is not one of its teams/);
  });

  it("gives no past for a league file with none beside it", () => {
    const dir = mkdtempSync(join(tmpdir(), "ff-past-"));
    const league = join(dir, "standin-2026-10-23.json");
    expect(readPastSeasons(league, 2026, two)).toEqual({ seasons: [] });
    writeFileSync(pastSeasonsPathOf(league), text([season(2025)]));
    const read = readPastSeasons(league, 2026, two);
    expect(read.path).toBe(join(dir, "standin-2026-10-23.seasons.json"));
    expect(read.seasons.map((s) => s.season)).toEqual([2025]);
  });
});
