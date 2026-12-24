/**
 * THE SEASON'S RECORD (ADR-100 S2, step 2).
 *
 * Once a champion is decided, the run sends `SEASON_RECORDED`: each team's finish (record, points,
 * division rank, playoff seed and wins) and who held its head coach's and GM's seats at the end.
 * Narrative keeps these for good (the league's memory), so a storyline can say a team made its
 * first playoffs in nine years.
 *
 * The wins a team was expected to win are left out for now. They will come from the preseason
 * outlook built from what the league can see (the owner's 5a in the rosters work), never from the
 * teams' true strength, which no one in the league knows; `seasonRecord` takes them when there are
 * some to copy in.
 */
import type { PlayoffBracket, SeasonRecord, SeasonState, StaffState, TeamId, TeamSeasonRecord } from "@ff/contracts";

/** The seed of each team in the field. */
function seedsOf(bracket: PlayoffBracket | undefined): Map<string, number> {
  const out = new Map<string, number>();
  for (const c of bracket?.seeds ?? []) c.teams.forEach((t, i) => out.set(String(t), i + 1));
  return out;
}

/**
 * The finished season's record. Needs a champion. `staff`: the league's staff at the season's end
 * (head coaches and GMs are read off it); `expected`: each team's expected wins, by team id, when
 * a preseason outlook gave them.
 */
export function seasonRecord(state: SeasonState, staff: readonly StaffState[] = [], expected?: ReadonlyMap<string, number>): SeasonRecord {
  const champion = state.bracket?.champion;
  if (champion === undefined) throw new Error(`seasonRecord: ${state.season} has no champion yet`);
  const seeds = seedsOf(state.bracket);
  const playoffIds = new Set((state.bracket?.games ?? []).map((g) => String(g.gameId)));
  const playoffWins = new Map<string, number>();
  for (const r of state.results) {
    if (!playoffIds.has(String(r.gameId)) || r.homeScore === r.awayScore) continue;
    const winner = String(r.homeScore > r.awayScore ? r.home : r.away);
    playoffWins.set(winner, (playoffWins.get(winner) ?? 0) + 1);
  }
  const seat = (team: TeamId, role: "HEAD_COACH" | "GM") => staff.find((s) => s.teamId === team && s.role === role && s.retiredAfter === undefined)?.id;
  const teams: TeamSeasonRecord[] = state.standings.map((row) => {
    const hc = seat(row.team, "HEAD_COACH"), gm = seat(row.team, "GM");
    const seed = seeds.get(String(row.team));
    const exp = expected?.get(String(row.team));
    return {
      team: row.team,
      wins: row.overall.wins, losses: row.overall.losses, ties: row.overall.ties,
      pointsFor: row.pointsFor, pointsAgainst: row.pointsAgainst, divisionRank: row.divisionRank,
      ...(seed === undefined ? {} : { playoffSeed: seed }),
      playoffWins: playoffWins.get(String(row.team)) ?? 0,
      ...(hc === undefined ? {} : { headCoach: hc }),
      ...(gm === undefined ? {} : { gm }),
      ...(exp === undefined ? {} : { expectedWins: Math.round(exp * 10) / 10 }),
    };
  });
  return { season: state.season, champion, teams };
}
