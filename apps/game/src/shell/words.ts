/**
 * Plain words for what the host's views say (Spec #8 §7: plain, active, football-native). Wording
 * only: every number shown is one the host sent.
 */
import type { CalendarStamp, Duty, DutyHolder, FranchiseMode, GameKind, HubView, LeagueGame, ScheduleRow, SeasonWeek, TeamId, WeekView, WinLossTie } from "@ff/contracts";

const DUTY_WORDS: Record<Duty, { name: string; what: string }> = {
  PREP: { name: "Opponent prep", what: "Film study and the week's game plan" },
  PRACTICE: { name: "Practice", what: "What the team works on, and how hard" },
  PLAY_CALLING: { name: "Play-calling", what: "Calling the plays on game day" },
  IN_GAME: { name: "Game-day decisions", what: "Fourth downs, timeouts, challenges" },
  ROSTER: { name: "Roster and depth chart", what: "Who starts, who's signed and who's cut" },
  SCOUTING: { name: "Scouting", what: "Where the scouts go and who they watch" },
  CONTRACTS: { name: "Contracts", what: "Re-signings, extensions and the cap" },
  MEDIA: { name: "Media", what: "Press conferences and interviews" },
  PLAYER_TALKS: { name: "Player talks", what: "Check-ins with players in the locker room" },
};

export const dutyName = (d: Duty): string => DUTY_WORDS[d].name;
export const dutyWhat = (d: Duty): string => DUTY_WORDS[d].what;

export function holderWord(h: DutyHolder): string {
  return h === "YOU" ? "You" : h === "STAFF" ? "Staff" : "Staff, asks you when it matters";
}

export function modeWord(m: FranchiseMode): string {
  return m === "TRAINING" ? "Training campaign" : m === "TRAINING_OPEN" ? "Training campaign, your pace" : "Head coach";
}

const PHASE_WORDS: Record<string, string> = {
  TRAINING_CAMP: "Training camp", PRESEASON: "Preseason", REGULAR_SEASON: "Week", PLAYOFFS: "Playoffs, week",
  OFF_EVAL: "Offseason: evaluation", OFF_RESET_FA: "Offseason: free agency", OFF_DRAFT: "Offseason: the draft",
  OFF_ROOKIES_OTAS: "Offseason: rookies and OTAs", OFF_SUMMER: "Offseason: summer",
};

/** "2027, Week 3" or "2027, Preseason". */
export function whenWord(at: CalendarStamp): string {
  const p = PHASE_WORDS[at.phase] ?? at.phase;
  const withWeek = at.phase === "REGULAR_SEASON" || at.phase === "PLAYOFFS";
  return `${at.season}, ${withWeek ? `${p} ${at.week}` : p}`;
}

/** "7-10" or "9-7-1". */
export function recordWord(r: WinLossTie): string {
  return `${r.wins}-${r.losses}${r.ties > 0 ? `-${r.ties}` : ""}`;
}

/** "W 24-17", "L 10-31", "T 20-20", or "" before it is played. */
export function resultWord(row: ScheduleRow): string {
  if (row.result === undefined) return "";
  const letter = row.result.outcome === "WIN" ? "W" : row.result.outcome === "LOSS" ? "L" : "T";
  return `${letter} ${row.result.for}-${row.result.against}`;
}

/** No game is left for you: not one on the schedule, and not one after a first round off. */
export const noGameLeft = (hub: HubView): boolean => hub.seasonOver || (hub.nextGame === undefined && hub.playoffs !== "FIRST_ROUND_OFF");

/** The championship is played on neutral ground, whoever is called the home team. */
export const isNeutral = (row: ScheduleRow): boolean => row.kind === "CHAMPIONSHIP";
/** Played in your own stadium. */
export const atHome = (row: ScheduleRow): boolean => row.home && !isNeutral(row);
export const versusWord = (row: ScheduleRow): "vs" | "at" => (row.home || isNeutral(row) ? "vs" : "at");
/** "at Lakeshore Thunder" or "vs Lakeshore Thunder". */
export function opponentWord(row: ScheduleRow): string {
  return `${versusWord(row)} ${row.opponent.name}`;
}

const KIND_WORDS: Record<string, string> = {
  PRESEASON: "Preseason", REGULAR: "", WILD_CARD: "Wild card", DIVISIONAL: "Divisional round",
  CONFERENCE_FINAL: "Conference final", CHAMPIONSHIP: "Championship",
};
/** The game's round for a playoff game, "" for a regular-season one. */
export const kindWord = (row: ScheduleRow): string => KIND_WORDS[row.kind] ?? row.kind;

const ROUND_WORDS: Record<Exclude<GameKind, "REGULAR" | "PRESEASON">, string> = {
  WILD_CARD: "Wild card round", DIVISIONAL: "Divisional round", CONFERENCE_FINAL: "Conference finals", CHAMPIONSHIP: "Championship",
};
/** "Week 5", "Wild card round", "Preseason, week 2". */
export const weekName = ({ kind, week }: SeasonWeek): string =>
  kind === "REGULAR" ? `Week ${week}` : kind === "PRESEASON" ? `Preseason, week ${week}` : ROUND_WORDS[kind];

/** A game's place in a team's week. A played one names the winner the host names. */
function gameWord(game: LeagueGame, team: TeamId): string {
  const home = game.home.team === team;
  const them = `the ${(home ? game.away : game.home).name}`;
  if (game.result === undefined) return game.neutral ? `Against ${them}, on neutral ground` : home ? `Home to ${them}` : `At ${them}`;
  const { away, home: ours, winner } = game.result;
  const score = `${Math.max(away, ours)}-${Math.min(away, ours)}`;
  if (winner === undefined) return `Tied ${them}, ${score}`;
  return `${winner === team ? "Beat" : "Lost to"} ${them}, ${score}`;
}

/** What a team does in a week, in a few words; "" when the week has nothing to say of it. */
export function teamWeek(view: WeekView, team: TeamId): string {
  const game = view.games.find((g) => g.away.team === team || g.home.team === team);
  if (game !== undefined) return gameWord(game, team);
  if (view.off.some((t) => t.team === team)) return view.week.kind === "REGULAR" || view.week.kind === "PRESEASON" ? "Bye week" : "First round off";
  return view.out.includes(team) ? "Out of the playoffs" : "";
}

const counted = (n: number, one: string): string => `${n} ${one}${n === 1 ? "" : "s"}`;
/** "14 games to play, 4 teams off", "3 of 16 games played". */
export function gamesWord({ games, off }: WeekView): string {
  const played = games.filter((g) => g.result !== undefined).length;
  const what = played === 0 ? `${counted(games.length, "game")} to play`
    : played === games.length ? `${counted(played, "game")} played`
    : `${played} of ${counted(games.length, "game")} played`;
  return off.length === 0 ? what : `${what}, ${counted(off.length, "team")} off`;
}
