/**
 * ADR-098 H2 and ADR-107 H6-H8: the views the host hands the screens, read off the save. Public facts only: names,
 * ages, positions, depth spots, results. No player ratings (ADR-098 §4), and no number the host
 * would have to work out by a domain's rules: contracts' cap hits wait until franchise hands one.
 */
import type {
  DepthChartView,
  HubView,
  LeagueGame,
  PlayerId,
  PlayerState,
  PlayoffsView,
  Position,
  RosterRow,
  RosterView,
  SaveFile,
  ScheduleRow,
  ScheduleView,
  ScheduledGame,
  SeasonWeek,
  StandingsView,
  Team,
  TeamId,
  TeamLabel,
  WeekView,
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

/** Every game of the season so far, regular season then playoffs, in date order. */
function seasonGames(save: SaveFile): ScheduledGame[] {
  const season = save.world.season;
  if (season === null) return [];
  const all = [...season.schedule.games, ...(season.bracket?.games ?? [])];
  const seen = new Set<string>();
  return all.filter((g) => !seen.has(String(g.gameId)) && seen.add(String(g.gameId)));
}
const plays = (g: ScheduledGame, team: TeamId): boolean => g.home === team || g.away === team;
const gamesOf = (save: SaveFile, team: TeamId): ScheduledGame[] => seasonGames(save).filter((g) => plays(g, team));

/** A game as one of its two teams sees it. */
function rowOf(save: SaveFile, g: ScheduledGame, team: TeamId): ScheduleRow {
  const home = g.home === team;
  const r = save.world.season?.results.find((x) => x.gameId === g.gameId);
  const row: ScheduleRow = { game: g.gameId, kind: g.kind, at: g.at, opponent: labelOf(save, home ? g.away : g.home), home };
  if (r !== undefined) {
    const mine = home ? r.homeScore : r.awayScore;
    const theirs = home ? r.awayScore : r.homeScore;
    row.result = { for: mine, against: theirs, outcome: mine > theirs ? "WIN" : mine < theirs ? "LOSS" : "TIE" };
  }
  return row;
}

/** A team's season (H6): yours unless another is named. */
export function scheduleView(save: SaveFile, team: TeamId = campaignOf(save).team): ScheduleView {
  const bye = save.world.season?.schedule.byes.find((b) => b.team === team)?.week;
  return { team: labelOf(save, team), games: gamesOf(save, team).map((g) => rowOf(save, g, team)), ...(bye === undefined ? {} : { byeWeek: bye }) };
}

export function hubView(save: SaveFile): HubView {
  const c = campaignOf(save);
  const rows = gamesOf(save, c.team).map((g) => rowOf(save, g, c.team));
  const played = rows.filter((r) => r.result !== undefined);
  const next = rows.find((r) => r.result === undefined);
  const last = played.at(-1);
  const standing = save.world.season?.standings.find((s) => s.team === c.team);
  const unlocked = new Set(c.unlocked);
  const playoffs = playoffPlace(save, c.team);
  return {
    calendar: save.calendar,
    you: { coachName: c.coachName, team: labelOf(save, c.team), seats: [...c.seats], mode: c.mode },
    record: standing ? { ...standing.overall } : { wins: 0, losses: 0, ties: 0 },
    ...(next === undefined ? {} : { nextGame: next }),
    ...(last === undefined ? {} : { lastGame: last }),
    duties: c.duties.map((d) => ({ duty: d.duty, holder: d.holder, locked: !unlocked.has(d.duty) })),
    seasonOver: save.world.season?.bracket?.champion !== undefined,
    ...(playoffs === undefined ? {} : { playoffs }),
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

/** The teams that lost a playoff game, up to the end of a week of the playoffs. */
function knockedOut(save: SaveFile, week = Infinity): Set<TeamId> {
  const { bracket, results } = save.world.season ?? {};
  const out = new Set<TeamId>();
  for (const g of bracket?.games ?? []) {
    const r = g.at.week > week ? undefined : results?.find((x) => x.gameId === g.gameId);
    if (r !== undefined) out.add(r.homeScore > r.awayScore ? r.away : r.home);   // a playoff game always has a winner
  }
  return out;
}

/** How a team stands in the playoffs (H8); undefined until the field is set. */
function playoffPlace(save: SaveFile, team: TeamId): HubView["playoffs"] {
  const bracket = save.world.season?.bracket;
  if (bracket === undefined) return undefined;
  if (!bracket.seeds.some((s) => s.teams.includes(team)) || knockedOut(save).has(team)) return "OUT";
  return bracket.games.some((g) => plays(g, team)) ? "IN" : "FIRST_ROUND_OFF";
}

const weekOf = (g: ScheduledGame): SeasonWeek => ({ kind: g.kind, week: g.at.week });
const sameWeek = (a: SeasonWeek, b: SeasonWeek): boolean => a.kind === b.kind && a.week === b.week;

/** A game as everybody sees it (H7). */
export function leagueGame(save: SaveFile, g: ScheduledGame): LeagueGame {
  const r = save.world.season?.results.find((x) => x.gameId === g.gameId);
  const game: LeagueGame = { game: g.gameId, kind: g.kind, at: g.at, away: labelOf(save, g.away), home: labelOf(save, g.home), neutral: g.neutralSite };
  if (r !== undefined) {
    game.result = { away: r.awayScore, home: r.homeScore, ...(r.homeScore === r.awayScore ? {} : { winner: r.homeScore > r.awayScore ? g.home : g.away }) };
  }
  return game;
}

/** The weeks of these games, in order, each once. */
function weeksOf(games: readonly ScheduledGame[]): SeasonWeek[] {
  const weeks: SeasonWeek[] = [];
  for (const g of games) if (!weeks.some((w) => sameWeek(w, weekOf(g)))) weeks.push(weekOf(g));
  return weeks;
}

/**
 * Every game of one week around the league (H7): the one asked for, or else the next one with a game to play
 * (the last one once the season is over). Undefined when there are no games then.
 */
export function weekView(save: SaveFile, asked?: SeasonWeek): WeekView | undefined {
  const all = seasonGames(save);
  const weeks = weeksOf(all);
  const played = new Set(save.world.season?.results.map((r) => r.gameId));
  const next = all.find((g) => !played.has(g.gameId));
  const week = asked === undefined ? (next === undefined ? weeks.at(-1) : weekOf(next)) : weeks.find((w) => sameWeek(w, asked));
  if (week === undefined) return undefined;
  const games = all.filter((g) => sameWeek(weekOf(g), week));
  const teams = save.world.league.divisions.flatMap((d) => d.teams);
  // Whose season was still on when the week began, and when it ended: until the playoffs, everybody's.
  const bracket = games[0]!.at.phase === "PLAYOFFS" ? save.world.season?.bracket : undefined;
  const alive = (end: number): TeamId[] => {
    if (bracket === undefined) return teams;
    const gone = knockedOut(save, end);
    return bracket.seeds.flatMap((s) => s.teams).filter((t) => !gone.has(t));
  };
  const after = new Set(alive(week.week));
  return {
    week, weeks,
    games: games.map((g) => leagueGame(save, g)),
    off: alive(week.week - 1).filter((t) => !games.some((g) => plays(g, t))).map((t) => labelOf(save, t)),
    out: teams.filter((t) => !after.has(t)),
  };
}

/** The playoffs (H8): the seeds, every round drawn so far, and the champion. */
export function playoffsView(save: SaveFile): PlayoffsView {
  const bracket = save.world.season?.bracket;
  const games = bracket?.games ?? [];
  const rounds = weeksOf(games).map((week) => ({ week, of: games.filter((g) => sameWeek(weekOf(g), week)) }));
  const out = knockedOut(save);
  return {
    conferences: save.world.league.conferences.map((c) => ({
      name: c.name,
      seeds: (bracket?.seeds.find((s) => s.conference === c.id)?.teams ?? []).map((team, i) => ({
        seed: i + 1, team: labelOf(save, team), firstRoundOff: !(rounds[0]?.of ?? []).some((g) => plays(g, team)), out: out.has(team),
      })),
    })),
    rounds: rounds.map(({ week, of }) => ({ week, games: of.map((g) => leagueGame(save, g)) })),
    ...(bracket?.champion === undefined ? {} : { champion: labelOf(save, bracket.champion) }),
  };
}

function playersById(save: SaveFile): Map<string, PlayerState> {
  return new Map(save.world.players.map((p) => [String(p.bio.id), p]));
}

/** A team's men (H6): yours unless another is named. */
export function rosterView(save: SaveFile, team: TeamId = campaignOf(save).team): RosterView {
  const t = teamOf(save, team);
  const people = playersById(save);
  const row = (id: string, status: RosterRow["status"]): RosterRow[] => {
    const p = people.get(id);
    return p === undefined ? [] : [{ player: p.bio.id, name: p.bio.displayName, position: p.bio.position, age: p.bio.age, status }];
  };
  return {
    team: teamLabel(t),
    players: [
      ...t.roster.flatMap((id) => row(String(id), "ACTIVE")),
      ...(t.reserve ?? []).flatMap((id) => row(String(id), "RESERVE")),
      ...(t.practiceSquad ?? []).flatMap((id) => row(String(id), "PRACTICE_SQUAD")),
    ],
  };
}

/** A team's depth chart (H6): yours unless another is named. Only your own can ever be changed. */
export function depthChartView(save: SaveFile, team: TeamId = campaignOf(save).team): DepthChartView {
  const c = campaignOf(save);
  const t = teamOf(save, team);
  const people = playersById(save);
  const roster = c.duties.find((d) => d.duty === "ROSTER");
  return {
    team: teamLabel(t),
    positions: (Object.entries(t.depthChart) as [Position, PlayerId[] | undefined][]).map(([position, ids]) => ({
      position,
      players: (ids ?? []).flatMap((id) => {
        const p = people.get(String(id));
        return p === undefined ? [] : [{ player: p.bio.id, name: p.bio.displayName }];
      }),
    })),
    editable: team === c.team && roster?.holder === "YOU" && c.unlocked.includes("ROSTER"),
  };
}
