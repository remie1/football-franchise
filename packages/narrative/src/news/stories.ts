/**
 * What a story is before it runs, and the lines that decide when one fires (ADR-082).
 *
 * The lines are fixed in football terms (owner's Q3): 28 is four touchdowns whatever this
 * league happens to score, so a rout today fires too often and will read right once scoring is
 * tuned. None of them is derived from the sim's numbers.
 */
import type { GameId, PlayerId, TeamId } from "@ff/contracts";
import type { Facts } from "./words.js";

export type Importance = 1 | 2 | 3 | 4 | 5;

/** A story a rule offers. The edition decides which run (ADR-082 "The desk", 2). */
export interface Candidate {
  readonly kind: string;
  readonly importance: Importance;
  readonly teams: readonly TeamId[];
  readonly games: readonly GameId[];
  /** The players it names or is about (ADR-100 step 3). Absent: none. */
  readonly players?: readonly PlayerId[];
  readonly facts: Facts;
  /** A variant of the kind with lines of its own ("SHOWDOWN.tied"). */
  readonly flavor?: string;
  /** Runs whatever the weekly cap, as every playoff game does (owner's Q4). */
  readonly always?: boolean;
}

export const LINES = {
  /** Won by this much or more: four touchdowns. */
  rout: 28,
  /** Won by this much or less, in regulation: a field goal. */
  close: 3,
  /** The winner trailed by this much after some quarter: two scores. */
  comeback: 14,
  bigComeback: 21,
  /** Both teams together scored this much or more. */
  shootout: 70,
  /** The loser's win share before kickoff was this much higher (6-2 against 2-6 is .500). */
  upsetGap: 0.4,
  /** Each team has played this many games before an upset counts. */
  upsetMinGames: 4,
  /** A win or losing streak is news from this long. */
  streak: 4,
  /** A win streak this long is news when it ends. */
  snapped: 5,
  lastUnbeatenFromWeek: 3,
  lastWinlessFromWeek: 4,
  newLeaderFromWeek: 4,
  showdownFromWeek: 8,
  /** A showdown's leader is at least .500: two winless teams sharing first is not a showdown. */
  showdownMinShare: 0.5,
  /** ADR-111: beating a team that had not lost is the hometown's story from this many of its wins. */
  unbeaten: 4,
  /** ADR-111: a first win is the hometown's story after this many losses. */
  firstWinLosses: 2,
  /** ADR-111: the hometown's own streaks and skids are news from this long, going on or ending. */
  run: 3,
} as const;

/**
 * Stories that can happen at most once a season. At equal importance they run ahead of the kinds
 * that come round every week: the last unbeaten team is rarer news than a sixth straight win.
 */
export const ONCE_A_SEASON: ReadonlySet<string> = new Set([
  "LAST_UNBEATEN", "UNBEATEN_FALLS", "LAST_WINLESS", "FIRST_WIN",
  "CLINCHED_DIVISION", "CLINCHED_PLAYOFFS", "ELIMINATED",
  // ADR-100 step 2: a season far above or below what was expected.
  "BIG_SEASON",
]);

/** At most this many stories of one kind in an edition, so a week isn't four routs. */
export const MAX_PER_KIND = 2;

/** Headlines a regular-season week keeps (owner's Q4). */
export const DEFAULT_PER_WEEK = 4;

const GAME = [
  "winner", "loser", "winnerCity", "loserCity", "score", "margin", "total", "deficit",
  "winnerRecord", "loserRecord", "winnerRecordBefore", "loserRecordBefore",
] as const;
const ONE_TEAM = ["team", "teamCity", "record"] as const;
const TWO_TEAMS = [...ONE_TEAM, "opponent", "opponentCity", "opponentRecord", "score"] as const;
const STREAK = [...TWO_TEAMS, "count", "countWord", "nth"] as const;
const FIXTURE = ["home", "away", "homeCity", "awayCity", "homeRecord", "awayRecord", "division"] as const;
const RACE = [...ONE_TEAM, "division", "conference"] as const;
const PLAYOFF = [
  "winner", "loser", "winnerCity", "loserCity", "score", "margin", "deficit", "round", "conference",
  "winnerSeed", "loserSeed",
] as const;
const LOCAL = ["team", "teamCity", "opponent", "score", "margin", "record"] as const;
const LOCAL_GAME = [...LOCAL, "deficit", "count", "countWord", "nth"] as const;
const LOCAL_PLAYOFFS = [...LOCAL, "round", "conference", "seed"] as const;

/** ADR-100 step 3: a player in the news, with his team. */
const PLAYER = [...ONE_TEAM, "player", "lastName", "position", "age"] as const;
const MOVED = ["newTeam", "newCity"] as const;
const RIVAL = ["other", "otherLast"] as const;

/** The facts each story kind provides; its headlines may use these placeholders and no others. */
export const STORY_FACTS: Readonly<Record<string, readonly string[]>> = {
  ROUT: GAME, SHUTOUT: GAME, NAIL_BITER: GAME, OVERTIME: GAME, COMEBACK: GAME,
  LATE_RALLY: GAME, UPSET: GAME, SHOOTOUT: GAME,
  TIE: TWO_TEAMS,
  WIN_STREAK: STREAK, LOSING_STREAK: STREAK, STREAK_SNAPPED: STREAK,
  LAST_UNBEATEN: ONE_TEAM, LAST_WINLESS: ONE_TEAM,
  UNBEATEN_FALLS: [...TWO_TEAMS, "recordBefore"],
  FIRST_WIN: TWO_TEAMS,
  NEW_LEADER: [...ONE_TEAM, "division"],
  SHOWDOWN: FIXTURE,
  // Step 2: the race, the playoffs, the review.
  CLINCHED_DIVISION: RACE, CLINCHED_PLAYOFFS: RACE, ELIMINATED: RACE,
  PLAYOFF_FIELD: [...ONE_TEAM, "conference", "count"],
  PLAYOFF_WIN: PLAYOFF, CONFERENCE_TITLE: PLAYOFF, CHAMPIONSHIP: PLAYOFF,
  BEST_RECORD: ["teams", "count", "record"], WORST_RECORD: ["teams", "count", "record"],
  LONGEST_WIN_STREAK: ["teams", "count", "length"], LONGEST_LOSING_STREAK: ["teams", "count", "length"],
  TOP_OFFENSE: ["teams", "count", "points"], TOP_DEFENSE: ["teams", "count", "points"],
  CHAMPION_PATH: [...ONE_TEAM, "path", "wins"],
  // ADR-084: the coaching beat (coaching changes, Q5 a; leaks and grudges, Q4 b). Staff by job, never by name.
  COACH_DEPARTS: ONE_TEAM,
  COACH_HIRED: [...ONE_TEAM, "formerJob", "formerTeam", "formerCity"],
  COORDINATOR_ROUNDUP: [...ONE_TEAM, "count", "countWord", "teamCount"],
  LEAK: [...ONE_TEAM, "holder", "target"],
  RIFT: [...ONE_TEAM, "holder", "target"],
  // ADR-094 step 5: the GM and his head coach split over the season's course. Jobs, never names.
  COURSE_LEAK: ONE_TEAM,
  DEADLINE_SPLIT: ONE_TEAM,
  // ADR-081: the end-of-season meeting, a team's turn of course and a heated argument that gets out.
  COURSE_SET: ONE_TEAM,
  MEETING_LEAK: ONE_TEAM,
  // ADR-100 step 1: storylines, one headline at each change of stage or ending (the flavor names it).
  COACH_HOT_SEAT: ONE_TEAM, FIRST_YEAR_COACH: ONE_TEAM, FRONT_OFFICE_SPLIT: ONE_TEAM, GM_HOT_SEAT: ONE_TEAM,
  // ADR-100 step 2: the long storylines (two teams in a rivalry and a coaching tree), a big season, the end of an era.
  REBUILD: ONE_TEAM,
  DROUGHT_OR_DYNASTY: [...ONE_TEAM, "count", "countWord", "nth", "spanWord"],
  RIVALRY: [...ONE_TEAM, "opponent", "opponentCity", "opponentRecord"],
  COACHING_TREE: [...ONE_TEAM, "opponent", "opponentCity", "opponentRecord"],
  BIG_SEASON: [...ONE_TEAM, "expected"],
  END_OF_AN_ERA: [...ONE_TEAM, "count"],
  // ADR-102 step 3: the locker room, read from the weekly room reading (one headline at each change of stage or ending).
  LOCKER_ROOM: ONE_TEAM,
  // ADR-111: the hometown's lead, told from its side, and its place in the playoff field. A flavor
  // has only the facts its game has: a deficit after a comeback, a count with a streak or skid.
  LOCAL_WIN: LOCAL_GAME, LOCAL_LOSS: LOCAL_GAME,
  LOCAL_TIE: ["team", "teamCity", "opponent", "score", "record"],
  LOCAL_PLAYOFF_WIN: [...LOCAL_PLAYOFFS, "deficit"],
  LOCAL_CONFERENCE_WIN: LOCAL_PLAYOFFS, LOCAL_CHAMPIONS: LOCAL_PLAYOFFS,
  LOCAL_PLAYOFF_LOSS: LOCAL_PLAYOFFS, LOCAL_CHAMPIONSHIP_LOSS: LOCAL_PLAYOFFS,
  LOCAL_FIELD: ["team", "teamCity", "record", "conference", "seed"],
  // ADR-100 step 3: the players' storylines. A flavor whose story has no such fact may not use it (tested by telling each one).
  REVENGE_GAME: [...PLAYER, "opponent", "opponentCity", "opponentRecord"],
  COMEBACK_TRAIL: [...PLAYER, ...RIVAL, "count", "countWord", "names"],
  CONTRACT_YEAR: [...PLAYER, ...RIVAL, ...MOVED, "count", "countWord"],
  LAST_RIDE: [...PLAYER, ...RIVAL, ...MOVED, "count", "countWord"],
  POSITION_BATTLE: [...PLAYER, ...RIVAL],
  BUST_OR_STEAL: [...PLAYER, ...RIVAL, ...MOVED],
  HIS_GUYS: [...PLAYER, ...RIVAL, ...MOVED, "count", "countWord"],
  // The draft: a prospect who fell (`pick`: where he went; `top`: "projected in the top 25"; the opponent: the user's team, when it passed), and a veteran's heir.
  DRAFT_FALL: [...PLAYER, "opponent", "opponentCity", "opponentRecord", "pick", "top"],
  SUCCESSOR: [...PLAYER, ...RIVAL],
  // The players who act on their moods (ADR-105), once it is out.
  CAMP_HOLDOUT: [...PLAYER, ...MOVED, "fines"],
  TRADE_DEMAND: [...PLAYER, ...RIVAL, ...MOVED],
  REHAB_RIFT: [...PLAYER, ...MOVED],
  RETIREMENT_WATCH: [...PLAYER, ...MOVED],
  // Trouble off the field (ADR-105 B5), in words as vague as the events.
  OFF_FIELD: [...PLAYER, ...MOVED, "games"],
  // Who runs a team (ADR-105 B3 and B4): a unit against its coordinator, by job, and a president who steps in.
  PLAYERS_VS_ASSISTANT: [...ONE_TEAM, "job", "unit", "since"],
  THE_BOSS: [...PLAYER, ...MOVED],
};
