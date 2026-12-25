/**
 * ADR-098 H2: the views the host hands the screens, read off the save. Public facts only: names,
 * ages, positions, depth spots, results. No player ratings (ADR-098 §4), and no number the host
 * would have to work out by a domain's rules: contracts' cap hits wait until franchise hands one.
 */
import type {
  DepthChartView,
  HubView,
  PlayerId,
  PlayerState,
  Position,
  RosterRow,
  RosterView,
  SaveFile,
  ScheduleRow,
  ScheduleView,
  ScheduledGame,
  StandingsView,
  Team,
  TeamId,
  TeamLabel,
} from "@ff/contracts";

function campaignOf(save: SaveFile): NonNullable<SaveFile["campaign"]> {
  if (save.campaign === undefined) throw new Error("this save has no franchise");
  return save.campaign;
}

function teamOf(save: SaveFile, id: TeamId): Team {
  const t = save.world.teams.find((x) => x.id === id);
  if (t === undefined) throw new Error(`the save has no team ${String(id)}`);
  return t;
}

/** A team as the screens name it, with its colors and its mark when it has them (ADR-099 D3). */
export function teamLabel(t: Team): TeamLabel {
  return {
    team: t.id, name: t.displayName, city: t.city,
    ...(t.colors === undefined ? {} : { colors: { ...t.colors } }),
    ...(t.mark === undefined ? {} : { mark: t.mark }),
  };
}

export function labelOf(save: SaveFile, id: TeamId): TeamLabel {
  return teamLabel(teamOf(save, id));
}

/** Every game your team plays this season, regular season then playoffs, in date order. */
function yourGames(save: SaveFile): ScheduledGame[] {
  const you = campaignOf(save).team;
  const season = save.world.season;
  if (season === null) return [];
  const all = [...season.schedule.games, ...(season.bracket?.games ?? [])];
  const seen = new Set<string>();
  return all.filter((g) => (g.home === you || g.away === you) && !seen.has(String(g.gameId)) && seen.add(String(g.gameId)));
}

function rowOf(save: SaveFile, g: ScheduledGame): ScheduleRow {
  const you = campaignOf(save).team;
  const home = g.home === you;
  const r = save.world.season?.results.find((x) => x.gameId === g.gameId);
  const row: ScheduleRow = { game: g.gameId, kind: g.kind, at: g.at, opponent: labelOf(save, home ? g.away : g.home), home };
  if (r !== undefined) {
    const mine = home ? r.homeScore : r.awayScore;
    const theirs = home ? r.awayScore : r.homeScore;
    row.result = { for: mine, against: theirs, outcome: mine > theirs ? "WIN" : mine < theirs ? "LOSS" : "TIE" };
  }
  return row;
}

export function scheduleView(save: SaveFile): ScheduleView {
  const you = campaignOf(save).team;
  const bye = save.world.season?.schedule.byes.find((b) => b.team === you)?.week;
  return { team: labelOf(save, you), games: yourGames(save).map((g) => rowOf(save, g)), ...(bye === undefined ? {} : { byeWeek: bye }) };
}

export function hubView(save: SaveFile): HubView {
  const c = campaignOf(save);
  const rows = yourGames(save).map((g) => rowOf(save, g));
  const played = rows.filter((r) => r.result !== undefined);
  const next = rows.find((r) => r.result === undefined);
  const last = played.at(-1);
  const standing = save.world.season?.standings.find((s) => s.team === c.team);
  const unlocked = new Set(c.unlocked);
  return {
    calendar: save.calendar,
    you: { coachName: c.coachName, team: labelOf(save, c.team), seats: [...c.seats], mode: c.mode },
    record: standing ? { ...standing.overall } : { wins: 0, losses: 0, ties: 0 },
    ...(next === undefined ? {} : { nextGame: next }),
    ...(last === undefined ? {} : { lastGame: last }),
    duties: c.duties.map((d) => ({ duty: d.duty, holder: d.holder, locked: !unlocked.has(d.duty) })),
    seasonOver: save.world.season?.bracket?.champion !== undefined,
  };
}

export function standingsView(save: SaveFile): StandingsView {
  const rows = save.world.season?.standings ?? [];
  return {
    divisions: save.world.league.divisions.map((d) => ({
      name: d.name,
      rows: d.teams
        .map((team, i) => {
          const s = rows.find((r) => r.team === team);
          return {
            team: labelOf(save, team),
            overall: s ? { ...s.overall } : { wins: 0, losses: 0, ties: 0 },
            division: s ? { ...s.division } : { wins: 0, losses: 0, ties: 0 },
            pointsFor: s?.pointsFor ?? 0,
            pointsAgainst: s?.pointsAgainst ?? 0,
            rank: s?.divisionRank ?? i + 1,
          };
        })
        .sort((a, b) => a.rank - b.rank),
    })),
  };
}

function playersById(save: SaveFile): Map<string, PlayerState> {
  return new Map(save.world.players.map((p) => [String(p.bio.id), p]));
}

export function rosterView(save: SaveFile): RosterView {
  const you = campaignOf(save).team;
  const t = teamOf(save, you);
  const people = playersById(save);
  const row = (id: string, status: RosterRow["status"]): RosterRow[] => {
    const p = people.get(id);
    return p === undefined ? [] : [{ player: p.bio.id, name: p.bio.displayName, position: p.bio.position, age: p.bio.age, status }];
  };
  return {
    team: labelOf(save, you),
    players: [
      ...t.roster.flatMap((id) => row(String(id), "ACTIVE")),
      ...(t.reserve ?? []).flatMap((id) => row(String(id), "RESERVE")),
      ...(t.practiceSquad ?? []).flatMap((id) => row(String(id), "PRACTICE_SQUAD")),
    ],
  };
}

export function depthChartView(save: SaveFile): DepthChartView {
  const c = campaignOf(save);
  const t = teamOf(save, c.team);
  const people = playersById(save);
  const roster = c.duties.find((d) => d.duty === "ROSTER");
  return {
    team: labelOf(save, c.team),
    positions: (Object.entries(t.depthChart) as [Position, PlayerId[] | undefined][]).map(([position, ids]) => ({
      position,
      players: (ids ?? []).flatMap((id) => {
        const p = people.get(String(id));
        return p === undefined ? [] : [{ player: p.bio.id, name: p.bio.displayName }];
      }),
    })),
    editable: roster?.holder === "YOU" && c.unlocked.includes("ROSTER"),
  };
}
