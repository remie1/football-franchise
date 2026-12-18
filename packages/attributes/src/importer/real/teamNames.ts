/**
 * The owner's rename of the 32 teams (2026-10-31), as a named, reversible step on a league file.
 * Each team's `city` and `displayName` (`${city} ${nickname}`) are written by slot (T01..T32);
 * nothing else in the file changes. Running either step twice changes nothing.
 */
import type { LeagueFileLike } from "./leagueFile.js";
import { REAL_CITY, STANDIN_NAMES_BEFORE_2026_10_31, STANDIN_NICKNAME } from "./positions.js";

function named<F extends LeagueFileLike>(file: F, cities: readonly string[], nicknames: readonly string[]): F {
  const teams = file.league.teams;
  if (teams.length !== cities.length) throw new Error(`team names: the file has ${teams.length} teams, expected ${cities.length}`);
  const slot = (i: number) => `T${String(i + 1).padStart(2, "0")}`;
  const renamed = teams.map((t, i) => {
    if (t.id !== slot(i)) throw new Error(`team names: slot ${i + 1} holds ${t.id}, expected ${slot(i)}`);
    return { ...t, city: cities[i]!, displayName: `${cities[i]!} ${nicknames[i]!}` };
  });
  return { ...file, league: { ...file.league, teams: renamed } };
}

/** The file with the owner's 2026-10-31 names on its teams, by slot. */
export function withTeamNames<F extends LeagueFileLike>(file: F): F {
  return named(file, REAL_CITY, STANDIN_NICKNAME);
}

/** The file with the names the teams carried before 2026-10-31 put back, by slot. */
export function withTeamNamesBefore_2026_10_31<F extends LeagueFileLike>(file: F): F {
  return named(file, STANDIN_NAMES_BEFORE_2026_10_31.city, STANDIN_NAMES_BEFORE_2026_10_31.nickname);
}
