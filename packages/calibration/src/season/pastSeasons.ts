/**
 * A STAND-IN LEAGUE'S REAL PAST (ADR-100 §12).
 *
 * attributes' `standin-seasons` writes the real NFL's last twenty finished seasons beside a stand-in league
 * file, as `<league>.seasons.json`: the league's own finished seasons (`SeasonRecord`, ADR-100 S2) under the
 * stand-in teams' slots. A new league from that file, playing the file's own season, starts with them: the
 * news reads its droughts, dynasties and what each team was expected to win off them. (A save cannot hold
 * the stand-in league yet; once one can, its history carries them on, as it does a made-up league's.)
 * Without the file, a league starts with no past, as before.
 *
 * Calibration does not import the importer (Charter §4), so the file's format and its name rule have
 * twins here, named after attributes' (`importer/real/pastSeasons.ts`).
 */
import { existsSync, readFileSync } from "node:fs";
import type { SeasonRecord, TeamId } from "@ff/contracts";

/** attributes' `PAST_SEASONS_FORMAT`, its twin. */
export const PAST_SEASONS_FORMAT = "ff-standin-seasons/1";

/** attributes' `pastSeasonsPath`, its twin: `standin-<date>.json` → `standin-<date>.seasons.json`. */
export function pastSeasonsPathOf(leaguePath: string): string {
  if (!leaguePath.endsWith(".json")) throw new Error("the league file's name does not end in .json");
  return `${leaguePath.slice(0, -".json".length)}.seasons.json`;
}

interface PastSeasonsFile {
  readonly format: string;
  readonly season: number;
  readonly seasons: readonly SeasonRecord[];
}

/**
 * The past seasons in `text`, checked against the league they are for: the format, the league file's season,
 * consecutive seasons ending the season before it, each with every one of the league's teams once and a
 * champion among them. `path` names the file in a refusal.
 */
export function parsePastSeasons(text: string, path: string, leagueSeason: number, teams: readonly TeamId[]): SeasonRecord[] {
  const file = JSON.parse(text) as PastSeasonsFile;
  if (file.format !== PAST_SEASONS_FORMAT) throw new Error(`${path} is not a past seasons file (expected "${PAST_SEASONS_FORMAT}")`);
  if (file.season !== leagueSeason) {
    throw new Error(`${path} was made for a league file of season ${file.season}, and this one's is ${leagueSeason}: run standin-seasons again`);
  }
  const want = [...teams].map(String).sort().join();
  file.seasons.forEach((s, i) => {
    const expected = leagueSeason - file.seasons.length + i;
    if (s.season !== expected) throw new Error(`${path}: its seasons are not the ones just before ${leagueSeason}, in order (found ${s.season} where ${expected} belongs)`);
    if (s.teams.map((t) => String(t.team)).sort().join() !== want) throw new Error(`${path}: season ${s.season} does not hold the league's teams, each once`);
    if (!s.teams.some((t) => t.team === s.champion)) throw new Error(`${path}: season ${s.season}'s champion is not one of its teams`);
  });
  return [...file.seasons];
}

/** The past seasons beside a stand-in league file, or none when `standin-seasons` has written none there. */
export function readPastSeasons(leaguePath: string, leagueSeason: number, teams: readonly TeamId[]): { seasons: SeasonRecord[]; path?: string } {
  const path = pastSeasonsPathOf(leaguePath);
  if (!existsSync(path)) return { seasons: [] };
  return { seasons: parsePastSeasons(readFileSync(path, "utf8"), path, leagueSeason, teams), path };
}
