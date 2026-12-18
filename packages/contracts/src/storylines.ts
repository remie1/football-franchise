import type { CalendarStamp } from "./calendar.js";
import type { PlayerId, StaffId, StorylineId, TeamId } from "./ids.js";

/**
 * ADR-100 S1: one storyline as narrative keeps it. `template` names which storyline it is and
 * `stage` where it has reached, both in narrative's own vocabulary (plain strings, so a new
 * storyline needs no contracts edit). `heat` is 0-100, how loud it is now. `ended` is set once it
 * is over; ended storylines are kept so later ones can look back.
 */
export interface StorylineState {
  id: StorylineId;
  template: string;
  cast: { teams: TeamId[]; staff: StaffId[]; players: PlayerId[] };
  stage: string;
  heat: number;
  opened: CalendarStamp;
  changed: CalendarStamp;
  ended?: { outcome: string; at: CalendarStamp };
}

/**
 * ADR-100 S2: one team's finished season. `headCoach` and `gm` are who held the seats at the
 * season's end, when the team had one; `expectedWins` is the preseason read when it was made.
 */
export interface TeamSeasonRecord {
  team: TeamId;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
  divisionRank: number;
  /** Absent when the team missed the playoffs. */
  playoffSeed?: number;
  playoffWins: number;
  headCoach?: StaffId;
  gm?: StaffId;
  expectedWins?: number;
}

/** ADR-100 S2: one finished season of the league, kept for good in the save's history. */
export interface SeasonRecord {
  season: number;
  champion: TeamId;
  teams: TeamSeasonRecord[];
}

/**
 * ADR-100 S3: one player's numbers in one game, the engine's stat line keys as data. Built by the
 * season runner from the game's play events; only players with something on the line are sent.
 */
export interface PlayerGameLine {
  player: PlayerId;
  team: TeamId;
  passing: { attempts: number; completions: number; yards: number; touchdowns: number; interceptions: number; sacked: number; sackYards: number };
  rushing: { attempts: number; yards: number; touchdowns: number; longest: number };
  receiving: { targets: number; receptions: number; yards: number; touchdowns: number; drops: number };
  defense: { tackles: number; sacks: number; interceptions: number; passesDefensed: number; tacklesForLoss: number };
  kicking: { fieldGoalAttempts: number; fieldGoalsMade: number; extraPointAttempts: number; extraPointsMade: number; punts: number; puntGrossYards: number };
  returns: { kickReturns: number; kickReturnYards: number; puntReturns: number; puntReturnYards: number };
}
