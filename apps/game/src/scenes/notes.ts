/**
 * What the things in the office say, worked out from the host's views: the whiteboard, the season on the
 * desk, and the television. Wording and layout only: every number here is one the host sent.
 */
import type { CalendarStamp, HubView, ScheduleRow, ScheduleView, StandingsView, TeamLabel } from "@ff/contracts";
import { kindWord, opponentWord, recordWord, versusWord } from "../shell/words.js";

type StandingsRow = StandingsView["divisions"][number]["rows"][number];

/** "1st", "2nd", "3rd", "4th". */
export const placeWord = (rank: number): string => `${rank}${["th", "st", "nd", "rd"][rank % 100 > 10 && rank % 100 < 14 ? 0 : rank % 10] ?? "th"}`;
/** "Foundry" of the Cleveland Foundry. */
export const nickname = (t: TeamLabel): string => (t.name.startsWith(`${t.city} `) ? t.name.slice(t.city.length + 1) : t.name);

export function standing(view: StandingsView | null, team: TeamLabel["team"]): { division: string; row: StandingsRow } | undefined {
  for (const d of view?.divisions ?? []) {
    const row = d.rows.find((r) => r.team.team === team);
    if (row !== undefined) return { division: d.name, row };
  }
  return undefined;
}
/** "2-1, 1st in the American North", or only the record before anybody has played. */
export function standingWord(view: StandingsView | null, team: TeamLabel["team"]): string {
  const s = standing(view, team);
  if (s === undefined) return "";
  const { overall } = s.row;
  return overall.wins + overall.losses + overall.ties === 0 ? recordWord(overall) : `${recordWord(overall)}, ${placeWord(s.row.rank)} in the ${s.division}`;
}

/** Whether a game is the very next thing on the calendar (no bye before it): next week, or later in this one. */
export function comesNext(now: CalendarStamp, game: CalendarStamp): boolean {
  if (game.season !== now.season) return false;
  if (game.phase !== now.phase) return game.week === 1;
  return game.week === now.week + 1 || (game.week === now.week && game.day > now.day);
}
/** No game, in the playoffs, and none played there yet: the team has the first round off or didn't get in. */
const offOrOut = (hub: HubView): boolean => hub.nextGame === undefined && hub.calendar.phase === "PLAYOFFS" && hub.lastGame?.kind === "REGULAR";
/** A conference's top seed. Every other division winner has a game in the first round, so first place with none means this. */
export const firstRoundOff = (hub: HubView, standings: StandingsView | null): boolean => offOrOut(hub) && standing(standings, hub.you.team.team)?.row.rank === 1;
/** Without the standings the two can't be told apart yet, and nothing should claim either. */
export const untold = (hub: HubView, standings: StandingsView | null): boolean => !hub.seasonOver && offOrOut(hub) && standing(standings, hub.you.team.team) === undefined;
/** Whether the season is over for them: no game left, and none to come. */
export const isOut = (hub: HubView, standings: StandingsView | null): boolean => hub.nextGame === undefined && !firstRoundOff(hub, standings);
/** "Week 4", "Divisional round". */
export const roundWord = (row: ScheduleRow): string => kindWord(row) || `Week ${row.at.week}`;

/** The week ahead, for the top of the screen and for the button that plays it. */
export function weekAhead(hub: HubView, standings: StandingsView | null): { title: string; what: string } {
  const { calendar: now, nextGame: next } = hub;
  if (hub.seasonOver) return { title: "Season over", what: "" };
  if (next !== undefined) {
    if (comesNext(now, next.at)) return { title: roundWord(next), what: opponentWord(next) };
    if (next.kind === "REGULAR") return { title: `Week ${now.week + 1}`, what: "Bye week" };
    if (next.kind === "CHAMPIONSHIP") return { title: "The playoffs", what: "Off week before the championship" };
    return { title: roundWord(next), what: opponentWord(next) };
  }
  if (firstRoundOff(hub, standings)) return { title: "The playoffs", what: "First round off" };
  return { title: "The playoffs", what: untold(hub, standings) ? "" : "Without you" };
}

/** The whiteboard: who is next, how they stand, and how it went the last time. */
export interface BoardNotes {
  heading: string;
  /** "vs" or "at", and whose city it is. */
  where: string;
  city: string;
  opponent?: TeamLabel;
  lines: { text: string; tone: "plain" | "good" | "bad" }[];
}
export function boardNotes(hub: HubView, schedule: ScheduleView | null, standings: StandingsView | null): BoardNotes {
  const next = hub.nextGame;
  const mine = standing(standings, hub.you.team.team);
  if (next === undefined) {
    const champions = hub.lastGame?.kind === "CHAMPIONSHIP" && hub.lastGame.result?.outcome === "WIN";
    return {
      heading: champions ? "CHAMPIONS" : firstRoundOff(hub, standings) ? "FIRST ROUND OFF" : untold(hub, standings) ? "THE PLAYOFFS" : `${hub.calendar.season} is over`,
      where: "", city: recordWord(hub.record), opponent: hub.you.team,
      lines: mine === undefined ? [] : [{ text: `${placeWord(mine.row.rank)} in the ${mine.division}`, tone: "plain" }],
    };
  }
  const theirs = standing(standings, next.opponent.team);
  const played = schedule?.games.filter((g) => g.result !== undefined && g.opponent.team === next.opponent.team) ?? [];
  const lines: BoardNotes["lines"] = [];
  if (theirs !== undefined) {
    const { overall, rank } = theirs.row;
    if (overall.wins + overall.losses + overall.ties > 0) lines.push({ text: `${recordWord(overall)}, ${placeWord(rank)} ${theirs.division}`, tone: "plain" });
  }
  const last = played.at(-1)?.result;
  if (last !== undefined) {
    const word = last.outcome === "WIN" ? "We won" : last.outcome === "LOSS" ? "We lost" : "We tied";
    lines.push({ text: `${word} ${last.for}-${last.against}`, tone: last.outcome === "WIN" ? "good" : last.outcome === "LOSS" ? "bad" : "plain" });
  }
  const heading = comesNext(hub.calendar, next.at) ? roundWord(next).toUpperCase() : `${next.kind === "CHAMPIONSHIP" ? "OFF" : "BYE"}, then ${roundWord(next).toLowerCase()}`;
  return { heading, where: versusWord(next), city: next.opponent.city, opponent: next.opponent, lines };
}

/** One square of the season on the desk. */
export interface SeasonCell {
  /** "1" to "18", "WC", "DIV", "CONF", "FINAL". */
  label: string;
  row?: ScheduleRow;
  bye: boolean;
  next: boolean;
}
const ROUNDS = [["WILD_CARD", "WC"], ["DIVISIONAL", "DIV"], ["CONFERENCE_FINAL", "CONF"], ["CHAMPIONSHIP", "FINAL"]] as const;
/** The regular season's weeks, then the four rounds of the playoffs. */
export function seasonCells(schedule: ScheduleView, hub: HubView): { weeks: SeasonCell[]; rounds: SeasonCell[] } {
  const next = hub.nextGame?.game;
  const regular = schedule.games.filter((g) => g.kind === "REGULAR");
  const last = Math.max(schedule.byeWeek ?? 0, ...regular.map((g) => g.at.week));
  const cell = (label: string, row: ScheduleRow | undefined, bye = false): SeasonCell => ({ label, bye, next: row !== undefined && row.game === next, ...(row === undefined ? {} : { row }) });
  return {
    weeks: Array.from({ length: last }, (_, i) => cell(String(i + 1), regular.find((g) => g.at.week === i + 1), schedule.byeWeek === i + 1)),
    rounds: ROUNDS.map(([kind, label]) => cell(label, schedule.games.find((g) => g.kind === kind))),
  };
}

/** What a final score means for them: the record, or in the playoffs what comes of it. */
export function finalWord(us: TeamLabel, row: ScheduleRow, record: string): string {
  if (row.kind === "REGULAR" || row.kind === "PRESEASON") return `${us.name} ${record}`;
  if (row.result?.outcome !== "WIN") return `The season ends here for the ${us.name}`;
  return row.kind === "CHAMPIONSHIP" ? `The ${us.name} are the champions` : `The ${us.name} go on to the next round`;
}

/** A game as the public sees it: the visitors on the left, the home team on the right (style guide §6). */
export interface Matchup {
  away: { team: TeamLabel; score?: number };
  home: { team: TeamLabel; score?: number };
  winner?: "away" | "home";
}
export function matchup(us: TeamLabel, row: ScheduleRow): Matchup {
  const mine = { team: us, ...(row.result === undefined ? {} : { score: row.result.for }) };
  const theirs = { team: row.opponent, ...(row.result === undefined ? {} : { score: row.result.against }) };
  const won = row.result === undefined || row.result.outcome === "TIE" ? undefined : (row.result.outcome === "WIN") === row.home ? "home" : "away";
  return { ...(row.home ? { away: theirs, home: mine } : { away: mine, home: theirs }), ...(won === undefined ? {} : { winner: won }) };
}

/** What is on the television. */
export interface AirNotes {
  tag: string;
  game?: Matchup;
  crawl: string;
  film: "gameday" | "practice" | "stadium";
  /** The color worn in the film: the home team's at a game, your own otherwise. Absent when that team has none. */
  color?: string;
}
export function airNotes(hub: HubView, standings: StandingsView | null, live = false): AirNotes {
  const us = hub.you.team;
  const table = (standings?.divisions ?? []).map((d) => `${d.name}:  ${d.rows.map((r) => `${nickname(r.team)} ${recordWord(r.overall)}`).join(",  ")}`);
  const crawl = table.join("        ");
  const air = (tag: string, film: AirNotes["film"], row?: ScheduleRow): AirNotes => {
    const game = row === undefined ? undefined : matchup(us, row);
    const color = (film === "gameday" && game !== undefined ? game.home.team : us).colors?.primary;
    return { tag, crawl, film, ...(game === undefined ? {} : { game }), ...(color === undefined ? {} : { color }) };
  };
  if (live && hub.nextGame !== undefined) return air(roundWord(hub.nextGame), "gameday", hub.nextGame);
  if (hub.lastGame !== undefined) return air("Final", "gameday", hub.lastGame);
  if (hub.nextGame !== undefined) return air(roundWord(hub.nextGame), "practice", hub.nextGame);
  return air(us.name, "stadium");
}
