/**
 * ADR-098 H1-H3 and H5, ADR-107 H6-H8: the game host's messages. The game screens (`apps/game`) send a `HostCommand` and
 * get a `HostReply`; the host (`@ff/host`) holds the league and plays it. A view carries only what
 * the screen shows, ready-made, so the screens compute nothing (Charter D7), and no player ratings
 * at all until the perception system exists (ADR-098 §4). Calls are named by opaque ids, so these
 * types know nothing of the engine's or the playbook's shapes.
 */
import type { CalendarStamp, Authority } from "./calendar.js";
import type { GameId, PlayerId, Position, TeamId } from "./ids.js";
import type { GameKind, WinLossTie } from "./league.js";
import type { TeamColors } from "./players.js";

// --- H1: commands and replies -----------------------------------------------------------------

/** How a new franchise starts (proposal doc, new-franchise step 1). */
export type FranchiseMode =
  /** The rookie-assistant season (Spec #13), jobs handed over one at a time. */
  | "TRAINING"
  /** The same story, any locked job may be taken early. */
  | "TRAINING_OPEN"
  /** Head coach from day one, every job open. */
  | "HEAD_COACH";

/** The duties a coach can do himself or leave to staff (Spec #8 §3, Spec #11 decision 1). */
export type Duty =
  | "PREP" | "PRACTICE" | "PLAY_CALLING" | "IN_GAME" | "ROSTER"
  | "SCOUTING" | "CONTRACTS" | "MEDIA" | "PLAYER_TALKS";

/** Who does a duty: you, your staff, or staff unless it matters, when they ask you (Spec #8 §3). */
export type DutyHolder = "YOU" | "STAFF" | "ASK";

export interface NewFranchise {
  /** The world seed: the same seed and the same choices give the same league and games (Iron Rule 4). */
  seed: string;
  mode: FranchiseMode;
  team: TeamId;
  coachName: string;
  /** The seats the player holds (ADR-081 Q1a). The owner is never playable (Iron Rule 6). */
  seats: Exclude<Authority, "PRESIDENT">[];
}

/** The windows a screen can ask for. */
export type HostWindow = "HUB" | "SCHEDULE" | "STANDINGS" | "ROSTER" | "DEPTH_CHART" | "WEEK" | "PLAYOFFS";

export type HostCommand =
  /** H5: the league's teams for a seed, before a franchise exists (the new-franchise team picker). */
  | { kind: "LIST_TEAMS"; seed: string }
  | { kind: "NEW_FRANCHISE"; franchise: NewFranchise }
  | { kind: "LOAD"; saveText: string }
  | { kind: "SAVE" }
  /** Play on to the next thing that needs the player (S1: the end of the next week). */
  | { kind: "ADVANCE" }
  | { kind: "VIEW"; window: "HUB" | "STANDINGS" | "PLAYOFFS" }
  /** H6: a window about one team. Any team's; yours when none is named. */
  | { kind: "VIEW"; window: "SCHEDULE" | "ROSTER" | "DEPTH_CHART"; team?: TeamId }
  /** H7: a week around the league. None named: the next one with a game to play, or the last one once the season is over. */
  | { kind: "VIEW"; window: "WEEK"; week?: SeasonWeek }
  /** A choice the player makes: a duty handed back or taken, a depth-chart move. */
  | { kind: "SET"; choice: HostChoice }
  /** The player's answer to a play-call prompt (H3). */
  | { kind: "CALL"; answer: CallAnswer };

export type HostChoice =
  | { kind: "DUTY"; duty: Duty; holder: DutyHolder }
  | { kind: "DEPTH_CHART"; position: Position; order: PlayerId[] };

export type HostView =
  | { window: "HUB"; view: HubView }
  | { window: "SCHEDULE"; view: ScheduleView }
  | { window: "STANDINGS"; view: StandingsView }
  | { window: "ROSTER"; view: RosterView }
  | { window: "DEPTH_CHART"; view: DepthChartView }
  | { window: "WEEK"; view: WeekView }
  | { window: "PLAYOFFS"; view: PlayoffsView };

export type HostReply =
  | { kind: "OK"; hub: HubView }
  /** H5: every team in the seed's league, with its division and conference by name. */
  | { kind: "TEAMS"; seed: string; teams: (TeamLabel & { division: string; conference: string })[] }
  | { kind: "VIEW"; view: HostView }
  | { kind: "SAVED"; saveText: string }
  /** The game waits for the player's call (H3). */
  | { kind: "CALL_PROMPT"; prompt: CallPrompt }
  /** Plain words for the player, saying what went wrong and how to fix it (Spec #8 §7). */
  | { kind: "ERROR"; message: string };

// --- H2: views -------------------------------------------------------------------------------

export interface TeamLabel {
  team: TeamId;
  /** "Baltimore Phantoms". */
  name: string;
  city: string;
  /** ADR-099 I2: the team's two colors, copied from `Team.colors`. Absent when the team has none. */
  colors?: TeamColors;
  /** ADR-099 I2: the team's mark file name, copied from `Team.mark`. Absent when the team has none. */
  mark?: string;
}

export interface HubView {
  calendar: CalendarStamp;
  you: { coachName: string; team: TeamLabel; seats: Exclude<Authority, "PRESIDENT">[]; mode: FranchiseMode };
  record: WinLossTie;
  /** The next game on your schedule, if one is left. */
  nextGame?: ScheduleRow;
  /** Your last game, once one is played. */
  lastGame?: ScheduleRow;
  /** Every duty and who holds it; a duty the training season has not handed over yet is `locked`. */
  duties: { duty: Duty; holder: DutyHolder; locked: boolean }[];
  /** The season is over (champion crowned). */
  seasonOver: boolean;
  /** H8: how you stand in the playoffs, once the field is set: in (or the champion), in with the first round off, or out. */
  playoffs?: "IN" | "FIRST_ROUND_OFF" | "OUT";
}

export interface ScheduleRow {
  game: GameId;
  kind: GameKind;
  at: CalendarStamp;
  opponent: TeamLabel;
  home: boolean;
  /** Present once played: your score first. */
  result?: { for: number; against: number; outcome: "WIN" | "LOSS" | "TIE" };
}

export interface ScheduleView {
  team: TeamLabel;
  games: ScheduleRow[];
  /** The bye week, if the schedule has one. */
  byeWeek?: number;
}

export interface StandingsView {
  divisions: {
    name: string;
    rows: { team: TeamLabel; overall: WinLossTie; division: WinLossTie; pointsFor: number; pointsAgainst: number; rank: number }[];
  }[];
}

/** H7: a week that has games: which round it is ("REGULAR", "WILD_CARD", ...), and its number in that part of the season. */
export interface SeasonWeek {
  kind: GameKind;
  week: number;
}

/** H7: a game as everybody sees it, whoever is asking. */
export interface LeagueGame {
  game: GameId;
  kind: GameKind;
  at: CalendarStamp;
  away: TeamLabel;
  home: TeamLabel;
  /** On neither team's field (the championship): `home` is only a name's place. */
  neutral: boolean;
  /** Present once played. Without a `winner` it was a tie. */
  result?: { away: number; home: number; winner?: TeamId };
}

/** H7: every game of one week. */
export interface WeekView {
  week: SeasonWeek;
  /** Every week that has games so far, in order, to leaf through. */
  weeks: SeasonWeek[];
  games: LeagueGame[];
  /** Teams without a game that week whose season goes on: a bye, or the first round of the playoffs off. */
  off: TeamLabel[];
  /** In the playoffs, the teams whose season is over with that week, those it knocked out among them. */
  out: TeamId[];
}

/** H8: the playoffs. */
export interface PlayoffsView {
  /** Best seed first. No seeds until the field is set, on the morning after the last regular week. */
  conferences: { name: string; seeds: PlayoffSeed[] }[];
  /** Every round drawn so far, with its games. */
  rounds: { week: SeasonWeek; games: LeagueGame[] }[];
  champion?: TeamLabel;
}
export interface PlayoffSeed {
  seed: number;
  team: TeamLabel;
  /** No game in the first round. */
  firstRoundOff: boolean;
  /** Lost a playoff game. */
  out: boolean;
}

/** A player as the screens show him: public facts only, no ratings (ADR-098 §4). */
export interface RosterRow {
  player: PlayerId;
  name: string;
  position: Position;
  age: number;
  /** Absent when he is a free agent or the contract is not known to the host. */
  contract?: { yearsLeft: number; capHit: number };
  status: "ACTIVE" | "RESERVE" | "PRACTICE_SQUAD";
}

export interface RosterView {
  team: TeamLabel;
  players: RosterRow[];
}

export interface DepthChartView {
  team: TeamLabel;
  positions: { position: Position; players: { player: PlayerId; name: string }[] }[];
  /** Whether the player may change it today (his own team's, and the ROSTER duty is his, not locked). */
  editable: boolean;
}

// --- H3: calling plays -----------------------------------------------------------------------

/** Which of the engine's play-caller questions is being asked (ADR-098 §6.1). */
export type CallKind = "OFFENSE" | "DEFENSE" | "FOURTH_DOWN" | "COIN_TOSS";

/** The game as a coach sees it when the call is due. */
export interface CallSituation {
  period: number;
  /** Seconds left in the period. */
  clockSeconds: number;
  /** Absent for the coin toss. */
  down?: number;
  distance?: number;
  /** Yards from the offense to the goal line it is driving at. */
  yardsToGo?: number;
  yourScore: number;
  theirScore: number;
}

export interface CallOption {
  /** Opaque: the host maps it back to the call. */
  id: string;
  /** Plain football words: "Shotgun, 11 personnel, Mesh". */
  label: string;
}

export interface CallPrompt {
  game: GameId;
  /** The play's number in the game, from 1. */
  play: number;
  kind: CallKind;
  situation: CallSituation;
  /** The coordinator's call for the same question (ADR-098 §6.2), one click to take. */
  coordinatorCall: CallOption;
  options: CallOption[];
}

export interface CallAnswer {
  game: GameId;
  play: number;
  kind: CallKind;
  /** An option's id from the prompt. */
  choice: string;
}
