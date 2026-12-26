/**
 * THE HOMETOWN LEAD (ADR-111): the paper's own team's game, told from its side, with the line
 * under the headline that says the score, where the team stands and what comes next.
 *
 * Pure rules over results, records, the schedule and the seeds, as the other news is (ADR-082).
 * The headlines are in `../content/headlines.json` ("LOCAL_..."), the lines under them in
 * `../content/decks.json`.
 */
import type { ConferenceId, GameId, GameKind, GameResult, ScheduledGame, SeasonSchedule, TeamId } from "@ff/contracts";
import content from "../content/decks.json";
import type { LeagueIndex } from "./league.js";
import { gamesBehind, leadersOf, recordOf, recordText, winShare, type Records } from "./records.js";
import { ROUND, type Seeds } from "./season.js";
import { LINES, type Candidate, type Importance } from "./stories.js";
import { isUpset, scoreText, winnersDeficit } from "./weekly.js";
import { fill, numberWord, ordinalWord, type Facts } from "./words.js";

export interface LeadInput {
  readonly hometown: TeamId;
  /** The hometown's game. */
  readonly game: GameResult;
  readonly gameKind: GameKind;
  /** The calendar week it was played in. */
  readonly week: number;
  /** Regular-season records before and after the week; in the playoffs both are the final ones. */
  readonly before: Records;
  readonly after: Records;
  readonly league: LeagueIndex;
  readonly schedule: SeasonSchedule;
  readonly seeds: Seeds;
  /** Every playoff game played so far, this one among them. */
  readonly playoffs: readonly GameResult[];
}

/** The lead before it has its headline. */
export interface LeadPlan extends Candidate {
  readonly deck: string;
}

/** The deck patterns, by key. */
export const DECKS: Readonly<Record<string, string>> = content.patterns;

const NEXT = ["next"] as const;
const STANDING = ["team", "record", "division"] as const;
const SCORE = ["winner", "winnerScore", "loser", "loserScore"] as const;

/** The facts each deck pattern is given; it may use these placeholders and no others. */
export const DECK_FACTS: Readonly<Record<string, readonly string[]>> = {
  "score": SCORE, "score.overtime": SCORE,
  "standing.alone": STANDING, "standing.tied": STANDING,
  "standing.behind": [...STANDING, "games", "leader"], "standing.out": [...STANDING, "games"],
  "standing.justBehind": [...STANDING, "leader"], "standing.justOut": STANDING,
  "games.half": [], "games.one": [], "games.oneAndHalf": [], "games.whole": ["countWord"], "games.andHalf": ["countWord"],
  "finish": [...STANDING, "place"], "place.alone": ["nth"], "place.tied": ["nth"],
  "next.city": ["city"], "next.nickname": ["nickname"],
  "next.home": NEXT, "next.away": NEXT, "next.neutral": NEXT,
  "next.off.home": NEXT, "next.off.away": NEXT, "next.off.neutral": NEXT,
  "on.WILD_CARD": [], "on.DIVISIONAL": [], "on.CONFERENCE_FINAL": [],
  "champions": ["countWord"], "champions.one": [],
  "out.WILD_CARD": [], "out.DIVISIONAL": [], "out.CONFERENCE_FINAL": [], "out.CHAMPIONSHIP": [],
  "went": ["team", "record"],
};

function say(key: string, facts: Facts = {}): string {
  const pattern = DECKS[key];
  if (pattern === undefined) throw new Error(`news: no deck line is written for ${key}`);
  return fill(pattern, facts);
}

const scoreOf = (g: GameResult, team: TeamId) => (g.home === team ? g.homeScore : g.awayScore);
const opponentOf = (g: GameResult, team: TeamId) => (g.home === team ? g.away : g.home);
const plays = (g: { home: TeamId; away: TeamId }, team: TeamId) => g.home === team || g.away === team;

// The headline.

type Offer = readonly [flavor: string, fires: boolean];

/** The first flavor that applies, in the order given. */
const firstOf = (offers: readonly Offer[]): string | undefined => offers.find(([, fires]) => fires)?.[0];

/** The flavors that make a regular-season game bigger news. */
const BIG_FLAVORS: ReadonlySet<string> = new Set(["comeback", "blownLead", "shutout", "unbeaten", "upset"]);

interface Angle {
  readonly kind: string;
  readonly importance: Importance;
  readonly flavor: string | undefined;
  /** The facts only this angle has. */
  readonly facts: Facts;
}

const runFacts = (length: number): Facts => ({ count: length, countWord: numberWord(length), nth: ordinalWord(length) });

function winAngle(input: LeadInput): Angle {
  const { game, hometown, before, after } = input;
  const them = opponentOf(game, hometown);
  const was = recordOf(before, hometown);
  const other = recordOf(before, them);
  const now = recordOf(after, hometown);
  const margin = scoreOf(game, hometown) - scoreOf(game, them);
  const { worst, afterThree } = winnersDeficit(game);
  const skid = was.streak?.result === "L" ? was.streak.length : 0;
  const streak = now.streak?.result === "W" ? now.streak.length : 0;
  const flavor = firstOf([
    ["comeback", worst >= LINES.comeback],
    ["shutout", scoreOf(game, them) === 0],
    ["unbeaten", other.losses === 0 && other.wins >= LINES.unbeaten],
    ["upset", isUpset(was, other)],
    ["firstWin", was.wins === 0 && was.losses >= LINES.firstWinLosses],
    ["overtime", game.reason === "OVERTIME"],
    ["skidEnds", skid >= LINES.run],
    ["late", afterThree > 0],
    ["rout", margin >= LINES.rout],
    ["streak", streak >= LINES.run],
    ["close", margin <= LINES.close],
    ["opener", input.week === 1],
  ]);
  const facts: Facts = flavor === "comeback" ? { deficit: worst }
    : flavor === "skidEnds" ? runFacts(skid)
    : flavor === "streak" ? runFacts(streak)
    : {};
  return { kind: "LOCAL_WIN", importance: flavor !== undefined && BIG_FLAVORS.has(flavor) ? 4 : 3, flavor, facts };
}

function lossAngle(input: LeadInput): Angle {
  const { game, hometown, before, after } = input;
  const them = opponentOf(game, hometown);
  const was = recordOf(before, hometown);
  const now = recordOf(after, hometown);
  const margin = scoreOf(game, them) - scoreOf(game, hometown);
  // The winner's deficit is the lead the hometown had.
  const { worst, afterThree } = winnersDeficit(game);
  const ended = was.streak?.result === "W" ? was.streak.length : 0;
  const skid = now.streak?.result === "L" ? now.streak.length : 0;
  const flavor = firstOf([
    ["blownLead", worst >= LINES.comeback],
    ["shutout", scoreOf(game, hometown) === 0],
    ["upset", isUpset(recordOf(before, them), was)],
    ["overtime", game.reason === "OVERTIME"],
    ["streakEnds", ended >= LINES.run],
    ["late", afterThree > 0],
    ["rout", margin >= LINES.rout],
    ["skid", skid >= LINES.run],
    ["close", margin <= LINES.close],
    ["opener", input.week === 1],
  ]);
  const facts: Facts = flavor === "blownLead" ? { deficit: worst }
    : flavor === "streakEnds" ? runFacts(ended)
    : flavor === "skid" ? runFacts(skid)
    : {};
  return { kind: "LOCAL_LOSS", importance: flavor !== undefined && BIG_FLAVORS.has(flavor) ? 4 : 3, flavor, facts };
}

function playoffWinAngle(input: LeadInput): Angle {
  const { game, gameKind, hometown, seeds } = input;
  if (gameKind === "CHAMPIONSHIP") return { kind: "LOCAL_CHAMPIONS", importance: 5, flavor: undefined, facts: {} };
  if (gameKind === "CONFERENCE_FINAL") return { kind: "LOCAL_CONFERENCE_WIN", importance: 5, flavor: undefined, facts: {} };
  const them = opponentOf(game, hometown);
  const mine = seeds.get(String(hometown));
  const theirs = seeds.get(String(them));
  const { worst } = winnersDeficit(game);
  const flavor = firstOf([
    ["comeback", worst >= LINES.comeback],
    ["overtime", game.reason === "OVERTIME"],
    ["upset", mine !== undefined && theirs !== undefined && mine > theirs],
    ["rout", scoreOf(game, hometown) - scoreOf(game, them) >= LINES.rout],
  ]);
  return { kind: "LOCAL_PLAYOFF_WIN", importance: 4, flavor, facts: flavor === "comeback" ? { deficit: worst } : {} };
}

function playoffLossAngle(input: LeadInput): Angle {
  const { game, gameKind, hometown } = input;
  if (gameKind === "CHAMPIONSHIP") return { kind: "LOCAL_CHAMPIONSHIP_LOSS", importance: 5, flavor: undefined, facts: {} };
  const margin = scoreOf(game, opponentOf(game, hometown)) - scoreOf(game, hometown);
  const flavor = firstOf([
    ["overtime", game.reason === "OVERTIME"],
    ["close", margin <= LINES.close],
    ["rout", margin >= LINES.rout],
  ]);
  return { kind: "LOCAL_PLAYOFF_LOSS", importance: 4, flavor, facts: {} };
}

// The line under it.

function scoreSentence(input: LeadInput): string {
  const { game, hometown, league } = input;
  const them = opponentOf(game, hometown);
  // A tie has the hometown first.
  const [first, second] = scoreOf(game, hometown) >= scoreOf(game, them) ? [hometown, them] : [them, hometown];
  return say(game.reason === "OVERTIME" ? "score.overtime" : "score", {
    winner: league.team(first).nickname, winnerScore: scoreOf(game, first),
    loser: league.team(second).nickname, loserScore: scoreOf(game, second),
  });
}

/** "half a game", "a game and a half", "two games". `back` is a whole number of halves, above 0. */
function gamesText(back: number): string {
  const whole = Math.floor(back);
  const half = back > whole;
  if (whole === 0) return say("games.half");
  if (whole === 1) return say(half ? "games.oneAndHalf" : "games.one");
  return say(half ? "games.andHalf" : "games.whole", { countWord: numberWord(whole) });
}

const standingFacts = (input: LeadInput) => {
  const me = input.league.team(input.hometown);
  return { team: me.nickname, record: recordText(recordOf(input.after, input.hometown)), division: me.divisionName };
};

const divisionOf = (input: LeadInput): readonly TeamId[] =>
  input.league.divisions.get(String(input.league.team(input.hometown).division)) ?? [];

function standingSentence(input: LeadInput): string {
  const { hometown, after, league } = input;
  const facts = standingFacts(input);
  const leaders = leadersOf(after, divisionOf(input));
  if (leaders.includes(hometown)) return say(leaders.length === 1 ? "standing.alone" : "standing.tied", facts);
  const mine = recordOf(after, hometown);
  const back = Math.min(...leaders.map((t) => gamesBehind(recordOf(after, t), mine)));
  const only = leaders.length === 1 ? leaders[0] : undefined;
  // A lower share and no games behind: the two have played a different number of games.
  if (only !== undefined) {
    const leader = league.team(only).nickname;
    return back <= 0 ? say("standing.justBehind", { ...facts, leader }) : say("standing.behind", { ...facts, leader, games: gamesText(back) });
  }
  return back <= 0 ? say("standing.justOut", facts) : say("standing.out", { ...facts, games: gamesText(back) });
}

/** The hometown's regular-season games still to come, the nearest first. */
function gamesAhead(input: LeadInput): ScheduledGame[] {
  return input.schedule.games
    .filter((g) => g.kind === "REGULAR" && g.at.week > input.week && plays(g, input.hometown))
    .sort((a, b) => a.at.week - b.at.week);
}

/** The finishing place in the division, by win share. */
function finishSentence(input: LeadInput): string {
  const own = winShare(recordOf(input.after, input.hometown));
  const others = divisionOf(input).filter((t) => t !== input.hometown).map((t) => winShare(recordOf(input.after, t)));
  const nth = ordinalWord(1 + others.filter((s) => s > own).length);
  return say("finish", { ...standingFacts(input), place: say(others.includes(own) ? "place.tied" : "place.alone", { nth }) });
}

/** His city, or "the Empire" when another team of the league has the same city. */
function opponentName(team: TeamId, league: LeagueIndex): string {
  const t = league.team(team);
  const shared = [...league.teams.values()].some((o) => o.id !== team && o.city === t.city);
  return shared ? say("next.nickname", { nickname: t.nickname }) : say("next.city", { city: t.city });
}

/** What comes next: this coming week's game, or the one after a week off; else nothing. */
function nextSentence(input: LeadInput, next: ScheduledGame): string | undefined {
  const wait = next.at.week - input.week;
  if (wait > 2) return undefined;
  const home = next.home === input.hometown;
  const side = next.neutralSite ? "neutral" : home ? "home" : "away";
  const opponent = opponentName(home ? next.away : next.home, input.league);
  return say(`next.${wait === 2 ? "off." : ""}${side}`, { next: opponent });
}

function regularDeck(input: LeadInput): string {
  const score = scoreSentence(input);
  const next = gamesAhead(input)[0];
  if (next === undefined) return `${score} ${finishSentence(input)}`;
  return [score, standingSentence(input), nextSentence(input, next)].filter((s) => s !== undefined).join(" ");
}

function playoffDeck(input: LeadInput, won: boolean): string {
  const { hometown, gameKind, playoffs } = input;
  const score = scoreSentence(input);
  if (!won) {
    const { team, record } = standingFacts(input);
    return `${score} ${say(`out.${gameKind}`)} ${say("went", { team, record })}`;
  }
  if (gameKind !== "CHAMPIONSHIP") return `${score} ${say(`on.${gameKind}`)}`;
  const wins = playoffs.filter((g) => plays(g, hometown) && scoreOf(g, hometown) > scoreOf(g, opponentOf(g, hometown))).length;
  return `${score} ${wins === 1 ? say("champions.one") : say("champions", { countWord: numberWord(wins) })}`;
}

/** The hometown's lead for its game; null for a playoff game without a winner. */
export function leadStory(input: LeadInput): LeadPlan | null {
  const { hometown, game, gameKind, league, after, seeds } = input;
  const them = opponentOf(game, hometown);
  const margin = scoreOf(game, hometown) - scoreOf(game, them);
  const me = league.team(hometown);
  const round = ROUND[gameKind]?.round;
  if (round !== undefined && margin === 0) return null;

  const angle: Angle = round !== undefined
    ? (margin > 0 ? playoffWinAngle(input) : playoffLossAngle(input))
    : margin > 0 ? winAngle(input)
    : margin < 0 ? lossAngle(input)
    : { kind: "LOCAL_TIE", importance: 3, flavor: undefined, facts: {} };

  const seed = seeds.get(String(hometown));
  const facts: Facts = {
    team: me.nickname, teamCity: me.city, opponent: league.team(them).nickname,
    score: scoreText(game), record: recordText(recordOf(after, hometown)),
    ...(margin === 0 ? {} : { margin: Math.abs(margin) }),
    ...(round === undefined ? {} : { round, conference: me.conferenceName, ...(seed === undefined ? {} : { seed }) }),
    ...angle.facts,
  };
  return {
    kind: angle.kind, importance: angle.importance, teams: [hometown, them], games: [game.gameId], facts,
    ...(angle.flavor === undefined ? {} : { flavor: angle.flavor }),
    deck: round === undefined ? regularDeck(input) : playoffDeck(input, margin > 0),
  };
}

// What the field means for the hometown, and what the other headlines leave to the lead.

/** The hometown's place in the playoff field: in it, with the first round off, or left out. */
export function localFieldStory(
  field: readonly { conference: ConferenceId; teams: readonly TeamId[] }[], records: Records, league: LeagueIndex, hometown: TeamId,
): Candidate {
  const me = league.team(hometown);
  const teams = field.find((c) => c.conference === me.conference)?.teams ?? [];
  const seed = teams.indexOf(hometown) + 1;
  // A field that is not a power of two gives its top seed the first round off.
  const bye = seed === 1 && (teams.length & (teams.length - 1)) !== 0;
  const flavor = seed === 0 ? "missed" : bye ? "bye" : undefined;
  return {
    kind: "LOCAL_FIELD", importance: 5, always: true, teams: [hometown], games: [],
    facts: {
      team: me.nickname, teamCity: me.city, record: recordText(recordOf(records, hometown)), conference: me.conferenceName,
      ...(seed === 0 ? {} : { seed }),
    },
    ...(flavor === undefined ? {} : { flavor }),
  };
}

/** The stories of one game: its own headline, in the season or the playoffs. */
const GAME_STORIES: ReadonlySet<string> = new Set([
  "TIE", "SHUTOUT", "COMEBACK", "UPSET", "OVERTIME", "LATE_RALLY", "ROUT", "NAIL_BITER", "SHOOTOUT",
  "PLAYOFF_WIN", "CONFERENCE_TITLE", "CHAMPIONSHIP",
]);
/** The team stories a game can set off, each about its first team. */
const TEAM_STORIES: ReadonlySet<string> = new Set(["WIN_STREAK", "LOSING_STREAK", "STREAK_SNAPPED", "UNBEATEN_FALLS", "FIRST_WIN"]);

/** Whether the lead on `game` already tells what this story would. What is about the other team stays. */
export function toldByLead(c: Candidate, game: GameId, hometown: TeamId): boolean {
  if (!c.games.includes(game)) return false;
  return GAME_STORIES.has(c.kind) || (TEAM_STORIES.has(c.kind) && c.teams[0] === hometown);
}
