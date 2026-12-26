/**
 * ADR-098 H1-H3 and H5, ADR-107 H6-H8, ADR-108 H9: the game host's messages. The game screens (`apps/game`) send a `HostCommand` and
 * get a `HostReply`; the host (`@ff/host`) holds the league and plays it. A view carries only what
 * the screen shows, ready-made, so the screens compute nothing (Charter D7), and no player ratings
 * at all until the perception system exists (ADR-098 §4). Calls are named by opaque ids, so these
 * types know nothing of the engine's or the playbook's shapes.
 */
import type { CalendarStamp, Authority } from "./calendar.js";
import type { DriveResult, PocketStatus, PossessionCause, RushAlignment, ScoreKind, ThrowawayCause, ThrowType } from "./events.js";
import type { GameId, PlayerId, Position, TeamId } from "./ids.js";
import type { GameKind, WinLossTie } from "./league.js";
import type { BlockType, CoverageTechnique, FieldZone, RunFit, RunGap, RunSide } from "./playcalls.js";
import type { TeamColors } from "./players.js";
import type { SnapPicture } from "./snap.js";
import type { PlayerGameLine } from "./storylines.js";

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
export type HostWindow = "HUB" | "SCHEDULE" | "STANDINGS" | "ROSTER" | "DEPTH_CHART" | "WEEK" | "PLAYOFFS" | "GAME";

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
  /** H9: a game of yours, play by play. None named: your last one. An ERROR in plain words when the host has no film of it. */
  | { kind: "VIEW"; window: "GAME"; game?: GameId }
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
  | { window: "PLAYOFFS"; view: PlayoffsView }
  | { window: "GAME"; view: GameView };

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

// --- H9: a game, play by play -----------------------------------------------------------------

export interface GameScore {
  away: number;
  home: number;
}

/**
 * H9 (ADR-108): a played game as the stands saw it, with both teams' calls. What the screens are told of a game is
 * what these types list, never the event stream itself: no dice, no targets, no ratings, no number for how open a
 * man is (ADR-098 §4).
 */
export interface GameView {
  game: LeagueGame;
  /** Your team, if it is one of the two. */
  yours?: TeamId;
  /** Both squads that day. */
  men: GameMan[];
  /** Every play in order, kicks among them. */
  plays: GamePlay[];
  drives: GameDrive[];
  /** The points of each period, in order. */
  periods: (GameScore & { period: number })[];
  /** The box score: the men with something on their line. */
  lines: PlayerGameLine[];
}

/** H9: a man as he looks from the stands. */
export interface GameMan {
  player: PlayerId;
  team: TeamId;
  name: string;
  position: Position;
  /** On his shirt. The host hands the numbers out until the league keeps them. */
  number: number;
  heightIn: number;
  weightLb: number;
  /** 1 to 10, as `Appearance.skinTone`. The host hands it out until the league draws its men. */
  skinTone: number;
}

/** H9: one play. */
export interface GamePlay {
  kind: "RUN" | "PASS" | "KICKOFF" | "PUNT" | "FIELD_GOAL" | "EXTRA_POINT";
  /** Its number, as `CallPrompt.play` counts: plays from scrimmage, from 1. A kick has none. */
  play?: number;
  /** Its drive (`GameDrive.drive`). A kickoff and an extra point belong to none. */
  drive?: number;
  /** As the ball is snapped or kicked off. */
  start: {
    period: number;
    clockSeconds: number;
    /** The team with the ball; on a kick, the kicking team. */
    ball: TeamId;
    /** Yards from the ball to the goal line that team is driving at. */
    yardsToGo: number;
    /** On plays from scrimmage, punts and field goals. */
    down?: number;
    distance?: number;
    score: GameScore;
  };
  /** Both calls, in plain football words. A screen shows the other side's once the play is over. A kick has none. */
  calls?: {
    offense: { call: string; formation: string };
    defense: { call: string; front: string; personnel: string; tags: string[] };
  };
  /** Where all 22 stand at the snap (ADR-090). A kick has none: the league names only the kicker and the returner. */
  snap?: SnapPicture;
  /** What each man of the 22 was sent to do. A man the calls give nothing to has none; a quarterback who keeps the ball has two. */
  jobs: PlayJob[];
  /** On your own offense: whom the quarterback looks to, in order. The other side's order is never sent. */
  reads?: PlayerId[];
  /** What happened, in order. */
  beats: PlayBeat[];
  end: {
    by: "TACKLE" | "SACK" | "INCOMPLETE" | "INTERCEPTION" | "TOUCHDOWN" | "SAFETY" | "GOOD" | "NO_GOOD" | "TOUCHBACK" | "DOWNED";
    /** The yards gained on the field, never past a goal line, as the drive counts them. A kick has none. */
    yards?: number;
    /** Where the ball is then, in yards to the same goal line as `start.yardsToGo`. Absent after points and after any extra point. */
    yardsToGo?: number;
    clockSeconds: number;
    score: GameScore;
    points?: { team: TeamId; how: ScoreKind; points: number };
    /** The other side has the ball for it, with no kick in between. */
    lost?: Extract<PossessionCause, "INTERCEPTION" | "DOWNS">;
  };
}

/** H9: what a man was sent to do, as film shows it afterwards. */
export type PlayJob = { player: PlayerId } & (
  /** He takes the snap. */
  | { kind: "QUARTERBACK" }
  /** `yards` past the line, and the part of the field he breaks into. */
  | { kind: "ROUTE"; route: string; yards: number; to?: FieldZone }
  /** Pass protection. Without a `man` he looks for work. */
  | { kind: "PROTECT"; man?: PlayerId }
  /** A block at the line on a run, alone or together with a teammate. */
  | { kind: "BLOCK"; man: PlayerId; side: RunSide; gap: RunGap; pulls: boolean; with?: PlayerId }
  /** A block out in space on a run. */
  | { kind: "LEAD_BLOCK"; man: PlayerId; how: BlockType }
  /** The run is drawn up for him, through this gap. */
  | { kind: "CARRY"; side: RunSide; gap: RunGap }
  /** After the quarterback, or into his gap on a run. `behind`: he loops around this teammate. */
  | { kind: "RUSH"; from: RushAlignment; side?: RunSide; gap?: RunGap; behind?: PlayerId }
  | { kind: "MAN"; man: PlayerId; technique: CoverageTechnique; fit?: RunFit }
  /** `lanes` and `depths`: how many zones he covers on either side of `zone`. */
  | { kind: "ZONE"; zone: FieldZone; lanes: number; depths: number; fit?: RunFit }
);

/** H9: how open a receiver is, in the match engine's own five words (match-engine.md §8.4). */
export type WindowWord = "NO_WINDOW" | "COVERED" | "TIGHT_WINDOW" | "OPEN" | "WIDE_OPEN";

/** H9: what became of the man who was blocked: from flat on his back to in the backfield, or never reached. */
export type BlockWord = "PANCAKED" | "DRIVEN_BACK" | "SEALED" | "STANDOFF" | "SHED" | "IN_THE_BACKFIELD" | "NOT_REACHED";

/**
 * H9: one thing that happened on a play. `at`: seconds after the snap, up to the throw, the sack or the moment a
 * runner has the ball; what comes after has no time of its own, only its order. `yards`: past the line of scrimmage,
 * on every beat but KICK and RETURN.
 */
export type PlayBeat = { at?: number } & (
  /** The quarterback turns to a receiver. On your own offense only, as `GamePlay.reads`. */
  | { kind: "LOOK"; receiver: PlayerId }
  /** A receiver is this open from now on. */
  | { kind: "WINDOW"; receiver: PlayerId; window: WindowWord }
  | { kind: "JAMMED"; receiver: PlayerId; by: PlayerId }
  | { kind: "POCKET"; now: PocketStatus }
  /** A rusher nobody blocks any more: how he got loose and past whom, and the second he will be at the quarterback if nothing changes (how close he is). */
  | { kind: "RUSHER"; rusher: PlayerId; past?: PlayerId; how: "BEAT_HIS_MAN" | "BEAT_THE_PICKUP" | "LOOPED_AROUND" | "UNBLOCKED"; now: "FREE" | "SLOWED" | "SHAKEN_OFF" | "THERE"; due: number }
  | { kind: "PASSER"; does: "STEPS_UP" | "SLIDES" | "SIDESTEPS" | "GIVES_GROUND" | "BREAKS_OUT" | "HEMMED_IN"; side?: RunSide }
  /** A rusher gets his hands on the quarterback and does not bring him down: as the ball goes, or shaken off. */
  | { kind: "HIT"; by: PlayerId; when: "THROWING" | "SHAKEN_OFF" }
  | { kind: "SACK"; by?: PlayerId; yards: number }
  | { kind: "THROW"; to: PlayerId; touch: ThrowType; aim: "ON_THE_MONEY" | "CATCHABLE" | "OFF" }
  | { kind: "THROWN_AWAY"; why: ThrowawayCause }
  /** On a touchdown `yards` may lie in the end zone. */
  | { kind: "CATCH"; by: PlayerId; yards: number; contested: boolean }
  | { kind: "DROP"; by: PlayerId }
  | { kind: "OUT_OF_REACH" }
  | { kind: "BROKEN_UP"; by: PlayerId }
  | { kind: "TIPPED"; by: PlayerId }
  | { kind: "PICKED_OFF"; by: PlayerId }
  /** He has the ball and runs: a back through the gap he takes, or a quarterback who tucks it. */
  | { kind: "CARRY"; by: PlayerId; side?: RunSide; gap?: RunGap }
  | { kind: "BLOCK"; by: PlayerId; on: PlayerId; went: BlockWord }
  /** A defender who had a shot at him and never got there. */
  | { kind: "OUTRUN"; by: PlayerId; yards: number }
  | { kind: "MISSED_TACKLE"; by: PlayerId; yards: number }
  /** Nobody left in front of him. */
  | { kind: "BREAKAWAY"; yards: number }
  /** The tackler got hold of him at `hit`, and he was down at `yards`. Without `by` the league does not say who it was. */
  | { kind: "TACKLE"; by?: PlayerId; hit: number; yards: number }
  /** `yards`: how far the ball went; on a field goal or an extra point the length of the try, made or not. Absent on a kickoff into the end zone. */
  | { kind: "KICK"; by: PlayerId; yards?: number }
  | { kind: "RETURN"; by: PlayerId; yards: number }
);

/** H9: one team's turn with the ball. */
export interface GameDrive {
  /** From 1. */
  drive: number;
  team: TeamId;
  start: { period: number; clockSeconds: number; yardsToGo: number; after: PossessionCause };
  result: DriveResult;
  plays: number;
  yards: number;
  seconds: number;
  points: number;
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
  /** H9: the heading it stands under when there are dozens: "Run", "Play action". */
  group?: string;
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
  /** H9: the plays since the last prompt, or since the opening kickoff. While the game waits for a call, the host answers no VIEW. */
  played?: GamePlay[];
}

export interface CallAnswer {
  game: GameId;
  play: number;
  kind: CallKind;
  /** An option's id from the prompt. */
  choice: string;
}
