/**
 * THE STORYLINE ROOM (ADR-100 steps 1 to 3).
 *
 * Storylines that last. The room reads the same events as the news desk, one at a time, and at
 * each week's close moves the storylines it keeps: opens them on real events, heats and cools them,
 * moves their stage, and ends them on real outcomes (Spec #7 §1: narrative never invents a fact).
 * Every opening, change of stage and ending is a `STORYLINE_CHANGED` (S1), and the newsworthy ones
 * are offered to the week's paper. Nothing here reaches the game (Q5 a: news only until step 5).
 *
 * Step 1's storylines, all about the people in charge:
 *  - `COACH_HOT_SEAT`: a head coach heats with each loss and cools with each win; a rift with his GM
 *    and furious fans add to it. Ends when he leaves, when his team makes the playoffs, when it cools, or when the
 *    coaching changes after the season are done and he is still there.
 *  - `FIRST_YEAR_COACH`: a new head coach, read at midseason and judged at the end of his first season.
 *  - `FRONT_OFFICE_SPLIT`: the GM and the head coach fall out (a grudge, or a heated argument over
 *    the course). Ends when one leaves, when the grudge is repaired, or when it cools.
 *  - `GM_HOT_SEAT`: a GM whose team finished with a losing record and missed the playoffs. A second
 *    such season heats it; it ends when he leaves, when the team makes the playoffs, or after a winning season.
 *
 * Step 2 (§4.6 and §5):
 *  - Big games count double: a playoff game, a late game between two teams both still in the race,
 *    and a game between rivals count twice for the storylines of the teams that play it. A big game
 *    lost by a rout, or after leading by two scores, is the last straw for a head coach.
 *  - Big seasons: a season `BIG_SEASON.line` wins or more above or below what the team was expected to
 *    win is news of its own (`BIG_SEASON`), and a collapse heats the head coach's and the GM's seats.
 *    Pressure is relative all season: a loss heats a coach more where winning was expected. Until the
 *    preseason outlook built from what the league can see exists (the owner's 5a in the rosters work),
 *    the expected wins are the public's stand-in: last season's record pulled toward the middle by the
 *    real NFL's carry-over. With no last season, nothing is expected and nothing is a surprise.
 *  - `REBUILD`: a team that turns to a rebuild, or to going all in, opens it quietly (the turn is the
 *    coaching beat's headline). A rebuild wears patience with each season out of the playoffs and ends
 *    when the team makes them; all in ends when the team makes the playoffs or misses them.
 *  - `DROUGHT_OR_DYNASTY`: `DROUGHT.open` straight seasons out of the playoffs, or `DYNASTY.titles`
 *    titles in `DYNASTY.window` seasons, read off the league's finished seasons (S2).
 *  - `RIVALRY`: two teams whose meetings keep mattering (close games, late races, the playoffs). It
 *    cools each offseason and fades quietly.
 *  - `COACHING_TREE`: a coordinator hired as head coach by another team; it ends when he first meets
 *    his old team, or quietly at the end of his first season.
 *
 * ADR-102 step 3 (the players' personality, `LOCKER_ROOM`'s first stages): with personality on, franchise
 * reads each team's locker room once a week (`LOCKER_ROOM_READ`, -100 lost to 100 united). A room at or below
 * -`ROOM_LINES.uneasy` opens `LOCKER_ROOM` ("uneasy"), and at or below -`ROOM_LINES.lost` it is lost. It
 * ends when the room climbs back above -`ROOM_LINES.mended` (mended), when the head coach leaves (his
 * departure is the coaching beat's news), or quietly when the season is over. With personality off no
 * reading comes and it never opens. The behaviors note adds its later stages (the room's choices).
 *
 * Step 3 (`players.ts`): the players' storylines (a revenge game, a comeback, a contract year, a last
 * ride, a position battle, a bust or a steal, a GM's guy), which the room lends its ledger to. They need
 * the desk's book of players; without one there are none. A revenge game counts double, as a rivals' one.
 * `draft.ts` tells of a prospect who fell on draft day and of a veteran whose heir was drafted.
 * `acts.ts` tells of the players who act on their moods (ADR-105) the same way, and `staffActs.ts` of a unit's players
 * against their coordinator and of a president who steps in, which need no book of players. `offField.ts` tells of a man's
 * trouble off the field (step 7), kept vague.
 *
 * How much (Q3): the cap counts step 1's storylines about the people in charge, which move week by
 * week. The long ones that speak only at their moments (a rebuild, a drought or dynasty, a rivalry, a
 * coaching tree, and every player's) do not count against it; a team holds one of each at a time.
 *
 * Every number here is CHOSEN (ADR-100 provenance) and checked at step 6, except `BIG_SEASON.carry`
 * and the five-win line, which are MEASURED (ADR-100 §11).
 *
 * Same events, same storylines, word for word (Iron Rule 4): nothing here rolls a die.
 */
import {
  CALENDAR_PHASE_ORDER, storylineId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type GameKind, type PlayerId, type SeasonRecord, type StaffId, type StaffRole,
  type StorylineState, type TeamDirection, type TeamId,
} from "@ff/contracts";
import type { LeagueIndex } from "../news/league.js";
import { played, recordOf, recordText, winShare, type Records } from "../news/records.js";
import type { Candidate, Importance } from "../news/stories.js";
import { winnersDeficit } from "../news/weekly.js";
import type { PlayerBook } from "../news/players.js";
import { listed, numberWord, ordinalWord, type Facts } from "../news/words.js";
import { ACT_TEMPLATES, createActStories } from "./acts.js";
import { createDraftStories, DRAFT_TEMPLATES } from "./draft.js";
import { createOffFieldStories, OFF_FIELD_TEMPLATES } from "./offField.js";
import { createPlayerStories, PLAYER_TEMPLATES, REVENGE, STAR, type Ledger } from "./players.js";
import { createStaffActStories, STAFF_ACT_TEMPLATES } from "./staffActs.js";

export type StorylineEnvelope = FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }> };

export const TEMPLATES = [
  "COACH_HOT_SEAT", "FIRST_YEAR_COACH", "FRONT_OFFICE_SPLIT", "GM_HOT_SEAT",
  "REBUILD", "DROUGHT_OR_DYNASTY", "RIVALRY", "COACHING_TREE", "LOCKER_ROOM",
  ...PLAYER_TEMPLATES, ...DRAFT_TEMPLATES, ...ACT_TEMPLATES, ...STAFF_ACT_TEMPLATES, ...OFF_FIELD_TEMPLATES,
] as const;
export type Template = (typeof TEMPLATES)[number];

/** Q3: the storylines the cap counts, step 1's about the people in charge. */
export const CAPPED: ReadonlySet<string> = new Set<Template>(["COACH_HOT_SEAT", "FIRST_YEAR_COACH", "FRONT_OFFICE_SPLIT", "GM_HOT_SEAT"]);

/** Q3 a with Q2's "less for other teams": live storylines a team may hold (those the cap counts). */
export const MAX_LIVE = { focus: 3, other: 2 } as const;
/**
 * Q3 a: storyline headlines a week, plus one more when it is the focus team's. In a week with no games (step 3) up to
 * `quiet` more may run, in the places the week's other news leaves empty.
 */
export const ARC_HEADLINES = { any: 1, focusExtra: 1, quiet: 2 } as const;
/** At equal news a storyline of a kind the paper told in its last `weeks` weeks waits behind the others (step 3, CHOSEN). */
export const TOLD_LATELY = { weeks: 2 } as const;
/** Q2: the focus team's storylines open on lower lines. */
export const FOCUS_OPEN_SHARE = 0.8;

/** Heat lines for each stage, in order; the first is the opening line. */
export const STAGE_LINES: Readonly<Record<"COACH_HOT_SEAT" | "FRONT_OFFICE_SPLIT" | "RIVALRY" | "REBUILD" | "LOCKER_ROOM", readonly { stage: string; heat: number }[]>> = {
  COACH_HOT_SEAT: [{ stage: "whispers", heat: 25 }, { stage: "hot", heat: 55 }, { stage: "brink", heat: 80 }],
  FRONT_OFFICE_SPLIT: [{ stage: "split", heat: 30 }, { stage: "feud", heat: 60 }, { stage: "breaking", heat: 85 }],
  RIVALRY: [{ stage: "heated", heat: 40 }, { stage: "bitter", heat: 70 }],
  REBUILD: [{ stage: "rebuilding", heat: 0 }, { stage: "growingPains", heat: 60 }, { stage: "restless", heat: 90 }],
  // ADR-102 step 3: a room's heat is how far its reading sits below neutral (ROOM_LINES).
  LOCKER_ROOM: [{ stage: "uneasy", heat: 25 }, { stage: "lost", heat: 50 }],
};

/**
 * ADR-102 step 3 (CHOSEN): `LOCKER_ROOM`'s lines on the room's reading (-100 to 100): it opens uneasy at
 * -`uneasy` or below, is lost at -`lost` or below (ADR-102 §11's lost room), and is mended above -`mended`.
 */
export const ROOM_LINES = { uneasy: 25, lost: 50, mended: 10 } as const;

/** The head coach's heat (CHOSEN). */
export const COACH_HEAT = {
  loss: 10, win: -7,
  /** After this many games, a team winning less than `poorShare` of them adds `poor` a week. */
  poorAfter: 4, poorShare: 0.35, poor: 4,
  /** The fans' mood of him at or below `fumingAt` adds `fuming`; at or above `happyAt`, `happy`. */
  fumingAt: -60, fuming: 5, happyAt: 20, happy: -3,
  /** An argument over the course with his GM. */
  openArgument: 3, rift: 6,
  /** A coach in his first season heats at this share (the honeymoon). */
  honeymoon: 0.5,
  /** A week without a game or anything else cools him by this much, outside the regular season. */
  coolOffseason: 4,
  /** Below this, a live hot seat ends as cooled. */
  cooledBelow: 12,
  /**
   * Step 3: a coach whose team has won this share of its games or more is asked nothing: his seat neither opens nor
   * climbs. And with a winning record it is hot at the most, never the brink.
   */
  safeShare: 0.6,
  /**
   * Step 2, pressure is relative: with an expectation, a loss heats `loss` times (this plus the
   * share of its games the team was expected to win), so more where winning was expected.
   */
  expectedBase: 0.5,
  /** Step 2, the last straw: a big game lost by `lastStrawRout` points or more, or after leading by `lastStrawLead`, adds this. */
  lastStraw: 15, lastStrawRout: 28, lastStrawLead: 14,
} as const;

/** The GM and the head coach falling out (CHOSEN). */
export const SPLIT_HEAT = { openArgument: 12, rift: 20, polite: -3, grudge: 45, loss: 2, cool: 3, cooledBelow: 10 } as const;

/** The GM's seat (CHOSEN): a losing season out of the playoffs opens it; another adds `again`. */
export const GM_HEAT = { open: 30, again: 35, loss: 2, win: -2, fuming: 4, fumingAt: -60 } as const;
export const GM_STAGES: readonly { stage: string; heat: number }[] = [{ stage: "questions", heat: 0 }, { stage: "hot", heat: 55 }, { stage: "brink", heat: 80 }];

/** `FIRST_YEAR_COACH` is read once at this regular-season week. */
export const FIRST_YEAR_READ_WEEK = 9;

/**
 * §4.6, big games (CHOSEN): a big game counts `weight` times; a regular-season game is late in the
 * last `lateWeeks` weeks of the regular season.
 */
export const BIG_GAME = { weight: 2, lateWeeks: 4 } as const;

/**
 * §4.6, big seasons. `carry` (MEASURED, nflverse games 2002-2025 regular seasons, 736 team-season
 * pairs): last season's win share carries 0.335 of its distance from .500 into this one's (r 0.332),
 * the public's stand-in for what a team is expected to win. `line` (MEASURED check): 5 wins above or
 * below that fit is 4.3% of real team-seasons each way, about one team in 23. The heat a collapse
 * adds to the head coach's and the GM's seats is CHOSEN.
 */
export const BIG_SEASON = { carry: 0.335, line: 5, coachHeat: 25, gmHeat: 25 } as const;

/** `RIVALRY` (CHOSEN): what one meeting adds, how much it cools each offseason, and when it fades. */
export const RIVALRY_HEAT = {
  meeting: 3, oneScore: 8, oneScoreMargin: 8, overtime: 4, playoff: 25, race: 10,
  seasonCool: 25, fadedBelow: 15,
} as const;
/** The playoffs' weeks, the one before the championship with them: how long a team that makes them may still need a man. */
export const PLAYOFF_WEEKS = 5;
/** Live rivalries a team may hold at once (CHOSEN). */
export const MAX_RIVALRIES = 1;

/** `REBUILD` (CHOSEN): the heat it opens at, and what each season out of the playoffs adds. */
export const REBUILD_HEAT = { open: 20, missed: 25 } as const;

/** `DROUGHT_OR_DYNASTY` (CHOSEN): straight seasons out of the playoffs to open it and to call it long. */
export const DROUGHT = { open: 5, long: 10, heatPerSeason: 10 } as const;
/** `DROUGHT_OR_DYNASTY` (CHOSEN): titles in `window` seasons for a dynasty, and for more than one. */
export const DYNASTY = { titles: 2, empire: 3, window: 4, heatPerTitle: 30 } as const;
const DROUGHT_STAGES: readonly { stage: string; heat: number }[] = [{ stage: "drought", heat: 50 }, { stage: "longDrought", heat: 100 }];
const DYNASTY_STAGES: readonly { stage: string; heat: number }[] = [{ stage: "dynasty", heat: 60 }, { stage: "empire", heat: 90 }];
const isDrought = (s: StorylineState) => s.template === "DROUGHT_OR_DYNASTY" && (s.stage === "drought" || s.stage === "longDrought");
const isDynasty = (s: StorylineState) => s.template === "DROUGHT_OR_DYNASTY" && (s.stage === "dynasty" || s.stage === "empire");

/** How newsworthy each change is, by template and stage or outcome; absent = no headline. */
const IMPORTANCE: Readonly<Record<Template, Readonly<Record<string, Importance>>>> = {
  COACH_HOT_SEAT: { whispers: 2, hot: 3, brink: 4, saved: 3, cooled: 2, survived: 3 },
  FIRST_YEAR_COACH: { honeymoon: 2, doubts: 3, goodStart: 2, roughStart: 2 },
  FRONT_OFFICE_SPLIT: { split: 3, feud: 3, breaking: 4, patched: 3, cooled: 2 },
  GM_HOT_SEAT: { questions: 2, hot: 3, brink: 4, saved: 3, eased: 2, fired: 4, gone: 3 },
  REBUILD: { growingPains: 2, restless: 3, arrived: 4, fellShort: 3, reset: 3 },
  DROUGHT_OR_DYNASTY: { drought: 3, longDrought: 3, ended: 4, dynasty: 4, empire: 4, broken: 3 },
  RIVALRY: { heated: 3, bitter: 3 },
  COACHING_TREE: { beatOld: 3, lostToOld: 2, tiedOld: 2 },
  LOCKER_ROOM: { uneasy: 2, lost: 3, mended: 2 },
  // Step 3: news about a well-known man (`STAR`) is one bigger.
  REVENGE_GAME: { gameWeek: 2, won: 3, lost: 2, tied: 2, coachGameWeek: 2, coachWon: 3, coachLost: 2, coachTied: 2 },
  COMEBACK_TRAIL: { out: 2, lostSeason: 2, back: 2, lostJob: 3, cut: 3, neverBack: 3 },
  CONTRACT_YEAR: { lastYear: 2, hurt: 3, hurtSeason: 3, benched: 3, paid: 2, tagged: 3, walks: 3, traded: 3, cut: 3 },
  LAST_RIDE: { camp: 2, hurt: 3, hurtSeason: 3, benched: 3, hungItUp: 3, cut: 3, traded: 3, newTeam: 2 },
  POSITION_BATTLE: { open: 2, held: 2, taken: 3 },
  BUST_OR_STEAL: { steal: 2, undrafted: 2, bust: 3, storyOver: 2, turnsItAround: 3, cutLoose: 3, freshStart: 3, paid: 3 },
  HIS_GUYS: { arrival: 3, tradedUp: 3, hurt: 3, hurtSeason: 3, benched: 3, hit: 2, miss: 3, movedOn: 3 },
  // The draft: the longest fall, and an heir to a well-known veteran.
  DRAFT_FALL: { fell: 3, fellCharacter: 3, passedOn: 3, starting: 2, provedThem: 3, gotAway: 3, rightToPass: 2, letGo: 3 },
  SUCCESSOR: { drafted: 2, stepsIn: 2, tookOver: 3, cut: 3, traded: 3, retired: 3, left: 2, heirGone: 2, stillHis: 2 },
  // Step 3's second half: the players who act (ADR-105).
  CAMP_HOLDOUT: { holdOut: 3, holdIn: 2, shopped: 3, missesGames: 4, paid: 3, traded: 4, gaveIn: 2, gaveInFined: 3, satOut: 4, released: 3, hungItUp: 3 },
  TRADE_DEMAND: { asksOut: 3, wantsToPlay: 3, heirBehind: 3, wantsToWin: 3, payMe: 3, notForSale: 2, shopped: 2, traded: 4, withdrawn: 2, paid: 3, released: 3 },
  REHAB_RIFT: { ownWay: 2, rift: 3, back: 2, traded: 3, released: 3 },
  RETIREMENT_WATCH: { thinking: 2, hungItUp: 3, oneMore: 2, newTeam: 2 },
  // Step 7: trouble off the field (ADR-105 B5).
  OFF_FIELD: {
    stoodBy: 2, again: 3, letGo: 3, suspended: 3, suspendedAgain: 4, betting: 3, barred: 4, byHisTeam: 3, cut: 3,
    back: 2, secondChance: 3, tradedFor: 3, fansBalk: 4,
  },
  // And who runs a team: a unit against its coordinator, and a president who steps in.
  PLAYERS_VS_ASSISTANT: { backed: 3, backedAgain: 3, letGo: 3, gaveUp: 4, outAfter: 2, provedRight: 3, playersRight: 3 },
  THE_BOSS: { talks: 3, signing: 3, trade: 3, interim: 3, again: 4, keptOn: 3, gmOut: 3, gotAway: 3, talksFailed: 3, signingHit: 3, signingMiss: 3 },
};
/**
 * ADR-111 amendment 1: a man the followed team loses for long. His story opens like any other, but the loss is his team's
 * own news, as a result is, and waits for no storyline's place in the paper.
 */
const LOSSES: ReadonlySet<string> = new Set([
  "COMEBACK_TRAIL.out", "COMEBACK_TRAIL.lostSeason", ...["CONTRACT_YEAR", "LAST_RIDE", "HIS_GUYS"].flatMap((kind) => [`${kind}.hurt`, `${kind}.hurtSeason`]),
]);
/** One a man, which their files see to: his act, his trouble, his fall. */
const ONE_A_MAN: ReadonlySet<string> = new Set<string>([...ACT_TEMPLATES, ...OFF_FIELD_TEMPLATES, "DRAFT_FALL"]);
const STAFF_ACTS: ReadonlySet<string> = new Set<string>(STAFF_ACT_TEMPLATES);
const PLAYERS: ReadonlySet<string> = new Set<string>([...PLAYER_TEMPLATES, ...DRAFT_TEMPLATES, ...ACT_TEMPLATES, ...OFF_FIELD_TEMPLATES]);

/** The roles a coaching tree grows from: a coordinator hired as head coach elsewhere. */
const TREE_FROM: ReadonlySet<string> = new Set(["OC", "DC", "STC"]);

export interface StoryRoomInput {
  readonly league: LeagueIndex;
  /** Seats at the stream's start: head coaches and GMs, and the coordinators (coaching trees); others are ignored. */
  readonly seats?: readonly { readonly id: StaffId; readonly team: TeamId; readonly role: StaffRole }[];
  /** Storylines from a save (S1): live ones carry on, ended ones are remembered. */
  readonly storylines?: readonly StorylineState[];
  /** The user's team (Q2): more storylines, opened on lower lines. */
  readonly focus?: TeamId;
  /** The league's finished seasons from a save (S2), any order. Absent: none, so nothing is expected yet. */
  readonly seasons?: readonly SeasonRecord[];
  /** Step 3: the desk's book of players, which the room reads and the desk keeps. Absent: no players' storylines. */
  readonly players?: PlayerBook;
}

/** What the desk knows of the week that the room does not: its late race games (§4.6), by game id. */
export interface WeekContext {
  readonly raceGames?: ReadonlySet<string>;
  /** Step 3: next week's games, for the revenge game a week off, and the weeks the regular season has left. */
  readonly next?: readonly { readonly home: TeamId; readonly away: TeamId }[];
  readonly weeksLeft?: number;
  /** And the weeks until its first game, in an offseason: an injury that heals by then costs nobody a game. */
  readonly weeksToOpening?: number;
}

export interface StoryRoom {
  take(event: FranchiseEvent, at: CalendarStamp): void;
  /**
   * Close the week: move every storyline on what happened in it. Returns the changes (each with
   * the `STORYLINE_CHANGED` it makes), the storyline headlines on offer, best first, already capped
   * (§4.3), the best of the rest for a week with places to spare (`more`), and the week's one-off stories,
   * ranked with the rest of the news (a big season).
   */
  close(at: CalendarStamp, records: Records, context?: WeekContext): {
    changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[];
    headlines: Candidate[];
    more: Candidate[];
    stories: Candidate[];
  };
  /** Every storyline kept, live and ended, oldest first: what a save holds (S1). */
  storylines(): StorylineState[];
}

/** One team's side of one game. */
interface WeekGame {
  readonly id: string;
  readonly team: TeamId;
  readonly opponent: TeamId;
  readonly kind: GameKind;
  readonly won: boolean;
  readonly lost: boolean;
  /** Its points less the opponent's. */
  readonly margin: number;
  readonly overtime: boolean;
  /** When it lost: the lead it held after a quarter and gave up (0 when it never led then). */
  readonly blewLead: number;
}

interface Week {
  readonly games: WeekGame[];
  readonly arguments: { team: TeamId; heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT" }[];
  readonly grudges: { team: TeamId; a: StaffId; b: StaffId; rift: "OPENED" | "REPAIRED" }[];
  readonly departed: { staff: StaffId; team: TeamId; reason: string }[];
  readonly hired: { staff: StaffId; team: TeamId; role: StaffRole }[];
  readonly fans: Map<string, number>;
  readonly courses: { team: TeamId; direction: TeamDirection }[];
  readonly trees: { staff: StaffId; team: TeamId; from: TeamId }[];
  /** ADR-102 step 3: each team's room reading this week, by team id (the last, should two come). */
  readonly rooms: Map<string, number>;
  field: Set<string> | null;
  seasonOver: boolean;
  recorded: SeasonRecord | null;
}

const emptyWeek = (): Week => ({
  games: [], arguments: [], grudges: [], departed: [], hired: [], fans: new Map(), courses: [], trees: [], rooms: new Map(),
  field: null, seasonOver: false, recorded: null,
});
const OFFSEASON_FROM = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");
const inOffseason = (at: CalendarStamp) => CALENDAR_PHASE_ORDER.indexOf(at.phase) >= OFFSEASON_FROM;
/** The season a head coach named that day is first judged by: the next, also for the man who takes over during one (step 3: he is the interim until then). */
const firstOf = (at: CalendarStamp) => at.season + (at.phase === "TRAINING_CAMP" || at.phase === "PRESEASON" ? 0 : 1);
const clamp = (h: number) => Math.max(0, Math.min(100, h));

function stageFor(lines: readonly { stage: string; heat: number }[], heat: number, share = 1): string | null {
  let stage: string | null = null;
  for (const l of lines) if (heat >= l.heat * share) stage = l.stage;
  return stage;
}

/** The men a team lost in a week as one headline (ADR-111 amendment 1): a man's own, or theirs together, the first the biggest. */
function lostTogether(losses: readonly Candidate[]): Candidate {
  const first = losses[0]!;
  if (losses.length === 1) return first;
  const names = (fact: string) => losses.map((c) => String(c.facts[fact]));
  const last = names("lastName");
  return {
    ...first, kind: "COMEBACK_TRAIL", flavor: "several", players: losses.flatMap((c) => c.players ?? []),
    facts: { ...first.facts, names: listed(new Set(last).size === last.length ? last : names("player")), count: losses.length, countWord: numberWord(losses.length) },
  };
}

/** The stages a storyline climbs, in order. */
function linesOf(s: StorylineState): readonly { stage: string; heat: number }[] {
  if (s.template === "GM_HOT_SEAT") return GM_STAGES;
  if (s.template === "DROUGHT_OR_DYNASTY") return isDynasty(s) ? DYNASTY_STAGES : DROUGHT_STAGES;
  return STAGE_LINES[s.template as keyof typeof STAGE_LINES] ?? [];
}

/**
 * §4.6: the share of its games the league expects a team to win this season, from what it can see.
 * The stand-in until the preseason outlook exists: last season's win share, carried `BIG_SEASON.carry`
 * of its distance from .500. Undefined with no last season.
 */
export function expectedShare(last: { wins: number; losses: number; ties: number } | undefined): number | undefined {
  if (last === undefined) return undefined;
  const games = last.wins + last.losses + last.ties;
  if (games === 0) return undefined;
  return 0.5 + BIG_SEASON.carry * ((last.wins + last.ties / 2) / games - 0.5);
}

export function createStoryRoom(input: StoryRoomInput): StoryRoom {
  const { league } = input;
  const focus = input.focus === undefined ? undefined : String(input.focus);
  const kept: StorylineState[] = (input.storylines ?? []).map((s) => structuredClone(s));
  const allTeams = [...league.teams.values()].map((t) => t.id);
  /** Head coach and GM of each team, as the room has learned them. */
  const coach = new Map<string, StaffId>();
  const gm = new Map<string, StaffId>();
  /** The team of each head coach and GM, by his id. */
  const teamOf = new Map<string, TeamId>();
  /** The last head coach's or coordinator's seat each man held, kept after he leaves (a coaching tree's root). */
  const lastSeat = new Map<string, { team: TeamId; role: StaffRole }>();
  for (const s of input.seats ?? []) {
    if (s.role === "HEAD_COACH") coach.set(String(s.team), s.id);
    else if (s.role === "GM") gm.set(String(s.team), s.id);
    if (s.role === "HEAD_COACH" || s.role === "GM") teamOf.set(String(s.id), s.team);
    if (s.role === "HEAD_COACH" || TREE_FROM.has(s.role)) lastSeat.set(String(s.id), { team: s.team, role: s.role });
  }
  /** The league's finished seasons, by season (S2): the save's, and each one recorded since. */
  const history = new Map<number, SeasonRecord>((input.seasons ?? []).map((r) => [r.season, r]));
  /** Each team's course as the room has seen it set (ADR-081), to tell a turn from a course kept. */
  const direction = new Map<string, TeamDirection>();
  /** Teams in this season's playoff field: their coaches' seats do not heat in the playoffs. And those knocked out of it since. */
  const inField = new Set<string>();
  const knockedOut = new Set<string>();
  /** Heat building on a team before its storyline opens (not saved: it rebuilds from the games). */
  const simmer = new Map<string, number>();
  const men = input.players === undefined ? undefined : createPlayerStories(input.players, league);
  const acts = input.players === undefined ? undefined : createActStories(input.players, league);
  const draft = input.players === undefined ? undefined : createDraftStories(input.players, league);
  const staffActs = createStaffActStories(league, input.players);
  const offField = input.players === undefined ? undefined : createOffFieldStories(input.players, league, kept);
  /** Step 3: head coaches fired and without a job since, by id: the team that fired each. */
  const fired = new Map<string, TeamId>();
  /** A head coach's first season, by his id. */
  const firstSeason = new Map<string, number>();
  for (const s of kept) if (s.template === "FIRST_YEAR_COACH" && s.ended === undefined && s.cast.staff[0] !== undefined) firstSeason.set(String(s.cast.staff[0]), firstOf(s.opened));
  let week = emptyWeek();
  /** The weeks closed, and the one each kind last made a headline in. */
  let closes = 0;
  const told = new Map<string, number>();

  const live = (template?: Template) => kept.filter((s) => s.ended === undefined && (template === undefined || s.template === template));
  const isFocus = (team: TeamId) => String(team) === focus;
  /** The cap (Q3) counts the storylines about the people in charge, each its team's own. */
  const cappedOn = (team: TeamId) => live().filter((s) => CAPPED.has(s.template) && s.cast.teams[0] === team).length;
  const room = (team: TeamId) => cappedOn(team) < (isFocus(team) ? MAX_LIVE.focus : MAX_LIVE.other);
  /** Room for a new storyline: the cap for the capped ones; one of each long one a team (a rivalry on both). */
  const roomFor = (template: Template, teams: readonly TeamId[]): boolean => {
    if (CAPPED.has(template)) return room(teams[0]!);
    if (template === "RIVALRY") return teams.every((t) => live("RIVALRY").filter((s) => s.cast.teams.includes(t)).length < MAX_RIVALRIES);
    if (ONE_A_MAN.has(template) || STAFF_ACTS.has(template)) return true; // or one a coordinator or a president, which their file keeps
    if (template === "REVENGE_GAME") return live(template).filter((s) => s.cast.teams[0] === teams[0]).length < REVENGE.waiting;
    if (template === "COMEBACK_TRAIL" && isFocus(teams[0]!)) return true; // every starter your team loses for long (ADR-111, amendment 1)
    return !live(template).some((s) => s.cast.teams[0] === teams[0]);
  };
  const share = (teams: readonly TeamId[]) => (teams.some(isFocus) ? FOCUS_OPEN_SHARE : 1);
  /** Seasons in a row out of the playoffs before `season`, as far back as the league's finished seasons go. */
  const missesBefore = (team: TeamId, season: number): number => {
    let n = 0;
    for (let y = season - 1; ; y--) {
      const t = history.get(y)?.teams.find((x) => x.team === team);
      if (t === undefined || t.playoffSeed !== undefined) return n;
      n++;
    }
  };
  /** Titles in the `DYNASTY.window` seasons up to `season`, and the span from the first of them. */
  const titlesTo = (team: TeamId, season: number): { titles: number; span: number } => {
    let titles = 0, first = season;
    for (let y = season - DYNASTY.window + 1; y <= season; y++) {
      if (history.get(y)?.champion !== team) continue;
      titles++;
      first = Math.min(first, y);
    }
    return { titles, span: season - first + 1 };
  };

  return {
    take(e, at) {
      men?.take(e, at);
      draft?.take(e);
      acts?.take(e);
      staffActs.take(e);
      offField?.take(e);
      switch (e.type) {
        case "GAME_COMPLETED": {
          if (e.payload.kind === "PRESEASON") return;
          const r = e.payload.result;
          const kind = e.payload.kind;
          const homeWon = r.homeScore > r.awayScore;
          const tie = r.homeScore === r.awayScore;
          const lead = tie ? 0 : winnersDeficit(r).worst;
          const overtime = r.reason === "OVERTIME";
          const id = String(r.gameId);
          week.games.push(
            { id, team: r.home, opponent: r.away, kind, won: homeWon, lost: !homeWon && !tie, margin: r.homeScore - r.awayScore, overtime, blewLead: !homeWon && !tie ? lead : 0 },
            { id, team: r.away, opponent: r.home, kind, won: !homeWon && !tie, lost: homeWon, margin: r.awayScore - r.homeScore, overtime, blewLead: homeWon ? lead : 0 },
          );
          return;
        }
        case "COURSE_ARGUED":
          week.arguments.push({ team: e.payload.team, heat: e.payload.heat });
          return;
        case "RELATIONSHIP_CHANGED": {
          const p = e.payload;
          if (p.rift === undefined || !("staff" in p.of)) return;
          const team = teamOf.get(String(p.from));
          if (team !== undefined) week.grudges.push({ team, a: p.from, b: p.of.staff, rift: p.rift });
          return;
        }
        case "STAFF_DEPARTED": {
          const p = e.payload;
          week.departed.push({ staff: p.staff, team: p.team, reason: p.reason });
          if (p.reason === "FIRED" && coach.get(String(p.team)) === p.staff) fired.set(String(p.staff), p.team);
          if (coach.get(String(p.team)) === p.staff) coach.delete(String(p.team));
          if (gm.get(String(p.team)) === p.staff) gm.delete(String(p.team));
          teamOf.delete(String(p.staff));
          return;
        }
        case "STAFF_HIRED": {
          const p = e.payload;
          const before = lastSeat.get(String(p.staff));
          if (p.role === "HEAD_COACH" || TREE_FROM.has(p.role)) lastSeat.set(String(p.staff), { team: p.team, role: p.role });
          // Step 3: a head coach one team fired, with a job at another: he meets his old team again.
          const from = fired.get(String(p.staff));
          if (from !== undefined && (p.role === "HEAD_COACH" || TREE_FROM.has(p.role))) {
            fired.delete(String(p.staff));
            if (from !== p.team) men?.coachMoved(p.staff, from, p.team);
          }
          // A coordinator hired as another team's head coach: a branch of his old team's coaching tree.
          if (p.role === "HEAD_COACH" && before !== undefined && TREE_FROM.has(before.role) && before.team !== p.team) {
            week.trees.push({ staff: p.staff, team: p.team, from: before.team });
          }
          if (p.role === "HEAD_COACH") {
            coach.set(String(p.team), p.staff);
            firstSeason.set(String(p.staff), firstOf(at));
          } else if (p.role === "GM") gm.set(String(p.team), p.staff);
          if (p.role === "HEAD_COACH" || p.role === "GM") {
            teamOf.set(String(p.staff), p.team);
            week.hired.push({ staff: p.staff, team: p.team, role: p.role });
          }
          return;
        }
        case "PUBLIC_MOOD_UPDATED":
          for (const r of e.payload.readings) {
            if (r.audience === "FANS" && r.subject.kind === "STAFF") week.fans.set(String(r.subject.staff), r.value);
          }
          return;
        case "PLAYOFF_FIELD_SET":
          week.field = new Set(e.payload.seeds.flatMap((c) => c.teams.map(String)));
          for (const t of week.field) inField.add(t);
          return;
        case "TEAM_DIRECTION_SET":
          week.courses.push({ team: e.payload.team, direction: e.payload.direction });
          return;
        case "LOCKER_ROOM_READ":
          week.rooms.set(String(e.payload.team), e.payload.room);
          return;
        case "SEASON_RECORDED":
          history.set(e.payload.record.season, e.payload.record);
          week.recorded = e.payload.record;
          return;
        case "CALENDAR_PHASE_ENTERED":
          if (e.payload.phase === "OFF_EVAL") week.seasonOver = true;
          if (e.payload.phase === "TRAINING_CAMP") { inField.clear(); knockedOut.clear(); simmer.clear(); }
          return;
        default:
          return;
      }
    },

    close(at, records, context = {}) {
      const w = week;
      week = emptyWeek();
      const raceGames = context.raceGames ?? new Set<string>();
      const changes: Extract<FranchiseEvent, { type: "STORYLINE_CHANGED" }>[] = [];
      const offers: { c: Candidate; heat: number; focus: boolean }[] = [];
      const stories: Candidate[] = [];
      const facts = (team: TeamId): Facts => {
        const t = league.team(team);
        return { team: t.nickname, teamCity: t.city, record: recordText(recordOf(records, team)) };
      };
      const pairFacts = (team: TeamId, opponent: TeamId): Facts => {
        const o = league.team(opponent);
        return { ...facts(team), opponent: o.nickname, opponentCity: o.city, opponentRecord: recordText(recordOf(records, opponent)) };
      };

      function change(s: StorylineState, from: string | undefined, headline: boolean, extra: Facts = {}): void {
        changes.push({ type: "STORYLINE_CHANGED", payload: { storyline: structuredClone(s), ...(from === undefined ? {} : { from }) } });
        const key = s.ended?.outcome ?? s.stage;
        const plain = IMPORTANCE[s.template as Template]?.[key];
        if (!headline || plain === undefined) return;
        const importance = (PLAYERS.has(s.template) && s.heat >= STAR ? plain + 1 : plain) as Importance;
        const [team, other] = s.cast.teams;
        offers.push({
          c: {
            kind: s.template, flavor: key, importance, teams: [...s.cast.teams], games: [],
            facts: { ...(other === undefined ? facts(team!) : pairFacts(team!, other)), ...extra },
            ...(s.cast.players.length === 0 ? {} : { players: [...s.cast.players] }),
          },
          heat: s.heat, focus: s.cast.teams.some(isFocus),
        });
      }
      function open(
        template: Template, teams: TeamId | readonly TeamId[], staff: StaffId[], stage: string, heat: number, headline = true, extra: Facts = {}, players: PlayerId[] = [],
      ): StorylineState | null {
        const cast = typeof teams === "string" ? [teams] : [...(teams as readonly TeamId[])];
        if (!roomFor(template, cast)) return null;
        // A team may tell two men's stories of one kind in a week (one ends, the next opens), so a player's names him.
        const whose = [...cast.map(String), ...players.slice(0, 1).map(String), ...((PLAYERS.has(template) && players.length === 0) || STAFF_ACTS.has(template) ? staff.map(String) : [])];
        const s: StorylineState = {
          id: storylineId(`${template}/${whose.join("/")}/${at.season}-${at.phase}-${at.week}`),
          template, cast: { teams: cast, staff, players }, stage, heat: clamp(heat), opened: at, changed: at,
        };
        kept.push(s);
        change(s, undefined, headline, extra);
        return s;
      }
      function restage(s: StorylineState, stage: string | null, extra: Facts = {}): void {
        if (stage === null || stage === s.stage) return;
        const lines = linesOf(s);
        // Stages only climb while a storyline lives; it cools to an ending, not back down a stage.
        if (lines.findIndex((l) => l.stage === stage) <= lines.findIndex((l) => l.stage === s.stage)) return;
        const from = s.stage;
        s.stage = stage;
        s.changed = at;
        change(s, from, true, extra);
      }
      /** Step 3: whether a storyline got past its first stage. An all-clear is news only then: calm does not return where nobody heard of trouble. */
      const climbed = (s: StorylineState) => s.stage !== linesOf(s)[0]!.stage;
      function end(s: StorylineState, outcome: string, headline: boolean, extra: Facts = {}): void {
        const from = s.stage;
        s.ended = { outcome, at };
        s.changed = at;
        change(s, from, headline, extra);
      }
      /** Step 3: a stage an event sets, up or back (a player's storyline has no line of heat). */
      function move(s: StorylineState, stage: string, headline: boolean, extra: Facts = {}): void {
        if (stage === s.stage) return;
        const from = s.stage;
        s.stage = stage;
        s.changed = at;
        change(s, from, headline, extra);
      }

      // §4.6: a playoff game, a late race game between two teams still in it, or a game between rivals
      // (as they stood before this week moved anything) counts double. So does a revenge game (step 3).
      const rivals = (a: TeamId, b: TeamId) => live().some((s) => s.cast.teams.includes(a) && s.cast.teams.includes(b)
        && (s.template === "RIVALRY" || (s.template === "REVENGE_GAME" && s.stage !== "waiting")));
      const weightOf = new Map<string, number>();
      for (const g of w.games) {
        if (!weightOf.has(g.id)) weightOf.set(g.id, g.kind !== "REGULAR" || raceGames.has(g.id) || rivals(g.team, g.opponent) ? BIG_GAME.weight : 1);
      }
      const weight = (g: WeekGame) => weightOf.get(g.id) ?? 1;
      const gamesOf = (team: TeamId) => w.games.filter((g) => g.team === team);
      const quiet = (team: TeamId) => gamesOf(team).length === 0 && !w.arguments.some((a) => a.team === team);
      const departedStaff = new Map(w.departed.map((d) => [String(d.staff), d]));
      /** What the league expected of each team this season (§4.6), from the season before. */
      const expected = (team: TeamId) => expectedShare(history.get(at.season - 1)?.teams.find((t) => t.team === team));

      // --- endings by departure (from the storyline's own team). A head coach's departure is the coaching
      // beat's news, so no headline; a GM's is not news anywhere else yet, so his seat's ending is, and so is
      // a rebuild starting over.
      for (const s of live()) {
        if (STAFF_ACTS.has(s.template)) continue; // `staffActs.ts` reads who left, and why
        const gone = s.cast.staff.map((id) => departedStaff.get(String(id))).find((d) => d !== undefined && d.team === s.cast.teams[0]);
        if (gone === undefined) continue;
        // Step 3: a GM's guy is no longer his; a fired coach's revenge waits for his next team.
        if (PLAYERS.has(s.template)) { end(s, "gone", false); continue; }
        if (s.template === "REBUILD") { end(s, s.stage === "allIn" ? "newGm" : "reset", s.stage !== "allIn"); continue; }
        const outcome = s.template === "FRONT_OFFICE_SPLIT" ? "oneGone" : gone.reason === "FIRED" ? "fired" : "gone";
        end(s, outcome, s.template === "GM_HOT_SEAT");
      }

      // --- big seasons (§4.6), read when the regular season ends: news of their own, and a collapse heats the seats
      const collapsed = new Set<string>();
      if (w.field !== null) {
        for (const team of allTeams) {
          const exp = expected(team);
          const r = recordOf(records, team);
          if (exp === undefined || played(r) === 0) continue;
          const wins = exp * played(r);
          const off = r.wins + r.ties / 2 - wins;
          if (Math.abs(off) < BIG_SEASON.line) continue;
          if (off < 0) collapsed.add(String(team));
          stories.push({ kind: "BIG_SEASON", flavor: off > 0 ? "surprise" : "collapse", importance: 3, teams: [team], games: [], facts: { ...facts(team), expected: Math.round(wins) } });
        }
      }

      // --- the head coach's seat
      // A seat opens and climbs only between a season's first game and its last, and not on a team that wins. When the season is
      // over the changes come, and in the first week after them the seats that were in doubt are told of once: he survived.
      /** The first week of the offseason in which nobody left or was hired, or free agency: the coaching changes are done. */
      const carouselDone = inOffseason(at) && (at.phase !== "OFF_EVAL" || (!w.seasonOver && w.departed.length === 0 && w.hired.length === 0));
      for (const team of allTeams) {
        const hc = coach.get(String(team));
        if (hc === undefined || (firstSeason.get(String(hc)) ?? 0) > at.season) continue; // an interim's seat is not his yet (step 3)
        const key = `COACH_HOT_SEAT/${String(team)}/${String(hc)}`;
        const story = live("COACH_HOT_SEAT").find((s) => s.cast.teams[0] === team && s.cast.staff[0] === hc);
        const exp = expected(team);
        const lossHeat = COACH_HEAT.loss * (exp === undefined ? 1 : COACH_HEAT.expectedBase + exp);
        let delta = 0;
        for (const g of gamesOf(team)) {
          const big = weight(g);
          delta += (g.lost ? lossHeat : g.won ? COACH_HEAT.win : 0) * big;
          if (big > 1 && g.lost && (g.margin <= -COACH_HEAT.lastStrawRout || g.blewLead >= COACH_HEAT.lastStrawLead)) delta += COACH_HEAT.lastStraw;
        }
        const r = recordOf(records, team);
        if (gamesOf(team).length > 0 && played(r) >= COACH_HEAT.poorAfter && winShare(r) < COACH_HEAT.poorShare) delta += COACH_HEAT.poor;
        const fans = w.fans.get(String(hc));
        if (fans !== undefined && fans <= COACH_HEAT.fumingAt) delta += COACH_HEAT.fuming;
        if (fans !== undefined && fans >= COACH_HEAT.happyAt) delta += COACH_HEAT.happy;
        for (const a of w.arguments.filter((x) => x.team === team)) delta += a.heat === "RIFT" ? COACH_HEAT.rift : a.heat === "OPEN_ARGUMENT" ? COACH_HEAT.openArgument : 0;
        if (collapsed.has(String(team))) delta += BIG_SEASON.coachHeat;
        if (delta > 0 && firstSeason.get(String(hc)) === at.season) delta *= COACH_HEAT.honeymoon;
        if (quiet(team) && inOffseason(at)) delta -= COACH_HEAT.coolOffseason;
        const asked = (at.phase === "REGULAR_SEASON" || at.phase === "PLAYOFFS") && played(r) > 0 && winShare(r) < COACH_HEAT.safeShare;
        /** The stage his heat gives; nobody hangs by a thread at 10-7. */
        const stageAt = (heat: number) => {
          const stage = asked ? stageFor(STAGE_LINES.COACH_HOT_SEAT, heat, share([team])) : null;
          return stage === "brink" && winShare(r) > 0.5 ? "hot" : stage;
        };
        if (story === undefined) {
          const heat = clamp((simmer.get(key) ?? 0) + (inField.has(String(team)) ? Math.min(0, delta) : delta));
          simmer.set(key, heat);
          const stage = stageAt(heat);
          if (stage !== null && open("COACH_HOT_SEAT", team, [hc], stage, heat) !== null) simmer.delete(key);
          continue;
        }
        story.heat = clamp(story.heat + delta);
        if (w.field?.has(String(team))) { end(story, "saved", climbed(story)); continue; }
        // Step 3: still in his seat when the coaching changes are done, he survived.
        if (carouselDone) { end(story, "survived", climbed(story)); continue; }
        if (inOffseason(at)) continue;
        if (story.heat < COACH_HEAT.cooledBelow) { end(story, "cooled", climbed(story)); continue; }
        restage(story, stageAt(story.heat));
      }

      // --- a new head coach's first season
      for (const h of w.hired.filter((x) => x.role === "HEAD_COACH")) open("FIRST_YEAR_COACH", h.team, [h.staff], "new", 0, false);
      for (const s of live("FIRST_YEAR_COACH")) {
        const team = s.cast.teams[0]!;
        const first = firstSeason.get(String(s.cast.staff[0]));
        const r = recordOf(records, team);
        if (s.stage === "new" && at.phase === "REGULAR_SEASON" && at.season === first && at.week >= FIRST_YEAR_READ_WEEK && gamesOf(team).length > 0) {
          const from = s.stage;
          s.stage = r.wins >= r.losses ? "honeymoon" : "doubts";
          s.changed = at;
          change(s, from, true);
        } else if (w.seasonOver && at.season === first) {
          end(s, r.wins >= r.losses ? "goodStart" : "roughStart", true);
        }
      }

      // --- the GM and the head coach falling out
      for (const team of allTeams) {
        const g = gm.get(String(team));
        const hc = coach.get(String(team));
        if (g === undefined || hc === undefined) continue;
        const pair = (x: StaffId, y: StaffId) => (x === g && y === hc) || (x === hc && y === g);
        const key = `FRONT_OFFICE_SPLIT/${String(team)}/${String(g)}/${String(hc)}`;
        const story = live("FRONT_OFFICE_SPLIT").find((s) => s.cast.teams[0] === team && s.cast.staff.includes(g) && s.cast.staff.includes(hc));
        let delta = 0;
        for (const a of w.arguments.filter((x) => x.team === team)) delta += a.heat === "RIFT" ? SPLIT_HEAT.rift : a.heat === "OPEN_ARGUMENT" ? SPLIT_HEAT.openArgument : SPLIT_HEAT.polite;
        const grudges = w.grudges.filter((x) => pair(x.a, x.b));
        if (grudges.some((x) => x.rift === "OPENED")) delta += SPLIT_HEAT.grudge;
        if (story === undefined) {
          const heat = clamp((simmer.get(key) ?? 0) + delta - (delta === 0 ? SPLIT_HEAT.cool : 0));
          simmer.set(key, heat);
          const stage = stageFor(STAGE_LINES.FRONT_OFFICE_SPLIT, heat, share([team]));
          if (stage !== null && open("FRONT_OFFICE_SPLIT", team, [g, hc], stage, heat) !== null) simmer.delete(key);
          continue;
        }
        for (const x of gamesOf(team)) if (x.lost) delta += SPLIT_HEAT.loss * weight(x);
        if (delta === 0) delta = -SPLIT_HEAT.cool;
        story.heat = clamp(story.heat + delta);
        if (grudges.some((x) => x.rift === "REPAIRED")) { end(story, "patched", true); continue; }
        if (story.heat < SPLIT_HEAT.cooledBelow) { end(story, "cooled", climbed(story)); continue; }
        restage(story, stageFor(STAGE_LINES.FRONT_OFFICE_SPLIT, story.heat, share([team])));
      }

      // --- the GM's seat: heats in the season a little, and at the playoff field a lot
      for (const s of live("GM_HOT_SEAT")) {
        const team = s.cast.teams[0]!;
        let delta = 0;
        for (const x of gamesOf(team)) delta += (x.lost ? GM_HEAT.loss : x.won ? GM_HEAT.win : 0) * weight(x);
        const fans = w.fans.get(String(s.cast.staff[0]));
        if (fans !== undefined && fans <= GM_HEAT.fumingAt) delta += GM_HEAT.fuming;
        s.heat = clamp(s.heat + delta);
      }
      if (w.field !== null) {
        const field = w.field;
        for (const team of allTeams) {
          const g = gm.get(String(team));
          if (g === undefined) continue;
          const story = live("GM_HOT_SEAT").find((s) => s.cast.teams[0] === team && s.cast.staff[0] === g);
          const r = recordOf(records, team);
          if (field.has(String(team))) {
            if (story !== undefined) end(story, "saved", true);
            continue;
          }
          if (r.wins >= r.losses) continue;
          const collapse = collapsed.has(String(team)) ? BIG_SEASON.gmHeat : 0;
          if (story === undefined) {
            const heat = GM_HEAT.open + collapse;
            open("GM_HOT_SEAT", team, [g], stageFor(GM_STAGES, heat) ?? "questions", heat);
            continue;
          }
          // A second losing season out of the playoffs (the first is the one that opened it).
          if (story.opened.season < at.season) {
            story.heat = clamp(story.heat + GM_HEAT.again + collapse);
            restage(story, stageFor(GM_STAGES, story.heat));
          }
        }
      }
      if (w.seasonOver) {
        for (const s of live("GM_HOT_SEAT")) {
          const r = recordOf(records, s.cast.teams[0]!);
          if (s.opened.season < at.season && r.wins > r.losses) end(s, "eased", true);
        }
      }

      // --- the rebuild, or going all in: opened quietly on a turn of course (the coaching beat's headline)
      for (const c of w.courses) {
        const team = c.team;
        const s = live("REBUILD").find((x) => x.cast.teams[0] === team);
        const before = direction.get(String(team)) ?? (s === undefined ? undefined : s.stage === "allIn" ? "CONTEND" : "REBUILD");
        direction.set(String(team), c.direction);
        if (c.direction === "RETOOL") {
          if (s !== undefined) end(s, "turned", false);
          continue;
        }
        // As the coaching beat reads a turn: a first course only when it is a rebuild.
        const turned = before === undefined ? c.direction === "REBUILD" : before !== c.direction;
        if (!turned) continue;
        if (s !== undefined) end(s, "turned", false);
        const g = gm.get(String(team));
        const rebuild = c.direction === "REBUILD";
        open("REBUILD", team, g === undefined ? [] : [g], rebuild ? "rebuilding" : "allIn", rebuild ? REBUILD_HEAT.open : 0, false);
      }
      if (w.field !== null) {
        const field = w.field;
        for (const s of live("REBUILD")) {
          if (s.opened.season >= at.season) continue;
          const made = field.has(String(s.cast.teams[0]));
          if (s.stage === "allIn") { end(s, made ? "paidOff" : "fellShort", !made); continue; }
          if (made) { end(s, "arrived", true); continue; }
          s.heat = clamp(s.heat + REBUILD_HEAT.missed);
          restage(s, stageFor(STAGE_LINES.REBUILD, s.heat));
        }
      }

      // --- droughts, ended or growing, and dynasties broken, at the playoff field
      if (w.field !== null) {
        const field = w.field;
        const droughtFacts = (n: number): Facts => ({ count: n, countWord: numberWord(n), nth: ordinalWord(n), spanWord: numberWord(n) });
        for (const team of allTeams) {
          const s = live("DROUGHT_OR_DYNASTY").find((x) => x.cast.teams[0] === team);
          const before = missesBefore(team, at.season);
          if (field.has(String(team))) {
            if (s !== undefined && isDrought(s)) end(s, "ended", true, droughtFacts(before));
            else if (s === undefined && before >= DROUGHT.open) {
              // A drought the league's seasons show but no storyline held (a save's history): it ends here.
              const opened = open("DROUGHT_OR_DYNASTY", team, [], before >= DROUGHT.long ? "longDrought" : "drought", before * DROUGHT.heatPerSeason, false, droughtFacts(before));
              if (opened !== null) end(opened, "ended", true, droughtFacts(before));
            }
            continue;
          }
          if (s !== undefined && isDynasty(s)) { end(s, "broken", true); continue; }
          const misses = before + 1;
          if (misses < DROUGHT.open) continue;
          const stage = misses >= DROUGHT.long ? "longDrought" : "drought";
          if (s === undefined) { open("DROUGHT_OR_DYNASTY", team, [], stage, misses * DROUGHT.heatPerSeason, true, droughtFacts(misses)); continue; }
          s.heat = clamp(misses * DROUGHT.heatPerSeason);
          restage(s, stage, droughtFacts(misses));
        }
      }
      // --- a dynasty, once the champion is decided
      if (w.recorded !== null) {
        const season = w.recorded.season;
        const champion = w.recorded.champion;
        for (const s of live("DROUGHT_OR_DYNASTY").filter(isDynasty)) {
          if (s.cast.teams[0] !== champion && titlesTo(s.cast.teams[0]!, season).titles < DYNASTY.titles) end(s, "faded", false);
        }
        const { titles, span } = titlesTo(champion, season);
        if (titles >= DYNASTY.titles) {
          const stage = titles >= DYNASTY.empire ? "empire" : "dynasty";
          const f: Facts = { count: titles, countWord: numberWord(titles), nth: ordinalWord(titles), spanWord: numberWord(span) };
          const s = live("DROUGHT_OR_DYNASTY").find((x) => x.cast.teams[0] === champion);
          if (s === undefined) open("DROUGHT_OR_DYNASTY", champion, [], stage, titles * DYNASTY.heatPerTitle, true, f);
          else if (isDynasty(s)) {
            s.heat = clamp(titles * DYNASTY.heatPerTitle);
            restage(s, stage, f);
          }
        }
      }

      // --- coaching trees: the first meeting with his old team ends it; else his first season's end
      for (const s of live("COACHING_TREE")) {
        const [mine, old] = s.cast.teams;
        const g = w.games.find((x) => x.team === mine && x.opponent === old);
        if (g !== undefined) { end(s, g.won ? "beatOld" : g.lost ? "lostToOld" : "tiedOld", true); continue; }
        if (w.seasonOver && s.opened.season < at.season) end(s, "remembered", false);
      }
      for (const t of w.trees) open("COACHING_TREE", [t.team, t.from], [t.staff], "branch", 0, false);

      // --- the locker room (ADR-102 step 3): opened uneasy on a sour reading, lost further down, mended when it
      // climbs back; a head coach's departure ended it above; the season's end ends it quietly
      for (const team of allTeams) {
        const reading = w.rooms.get(String(team));
        const story = live("LOCKER_ROOM").find((s) => s.cast.teams[0] === team);
        if (reading === undefined) continue;
        const heat = clamp(-reading);
        if (story === undefined) {
          // Not again in the week one ended (its head coach left): the next week's reading opens it anew.
          if (kept.some((s) => s.template === "LOCKER_ROOM" && s.cast.teams[0] === team && s.ended?.at === at)) continue;
          const stage = stageFor(STAGE_LINES.LOCKER_ROOM, heat, share([team]));
          const hc = coach.get(String(team));
          if (stage !== null) open("LOCKER_ROOM", team, hc === undefined ? [] : [hc], stage, heat);
          continue;
        }
        story.heat = heat;
        if (reading > -ROOM_LINES.mended) { end(story, "mended", climbed(story)); continue; }
        restage(story, stageFor(STAGE_LINES.LOCKER_ROOM, heat, share([team])));
      }
      if (w.seasonOver) for (const s of live("LOCKER_ROOM")) end(s, "offseason", false);

      // --- rivalries: each meeting heats the pair; a live one cools each offseason and fades quietly
      const met = new Set<string>();
      for (const g of w.games) {
        if (met.has(g.id)) continue;
        met.add(g.id);
        let heat = RIVALRY_HEAT.meeting;
        if (Math.abs(g.margin) <= RIVALRY_HEAT.oneScoreMargin) heat += RIVALRY_HEAT.oneScore;
        if (g.overtime) heat += RIVALRY_HEAT.overtime;
        if (g.kind !== "REGULAR") heat += RIVALRY_HEAT.playoff;
        if (raceGames.has(g.id)) heat += RIVALRY_HEAT.race;
        // The home side first, unless the user's team is the other.
        const pair: TeamId[] = isFocus(g.opponent) ? [g.opponent, g.team] : [g.team, g.opponent];
        const lines = STAGE_LINES.RIVALRY;
        const story = live("RIVALRY").find((s) => s.cast.teams.includes(g.team) && s.cast.teams.includes(g.opponent));
        if (story !== undefined) {
          story.heat = clamp(story.heat + heat);
          restage(story, stageFor(lines, story.heat, share(pair)));
          continue;
        }
        const key = `RIVALRY/${[String(g.team), String(g.opponent)].sort().join("/")}`;
        const simmering = clamp((simmer.get(key) ?? 0) + heat);
        simmer.set(key, simmering);
        const stage = stageFor(lines, simmering, share(pair));
        if (stage !== null && open("RIVALRY", pair, [], stage, simmering) !== null) simmer.delete(key);
      }
      if (w.seasonOver) {
        for (const s of live("RIVALRY")) {
          s.heat = clamp(s.heat - RIVALRY_HEAT.seasonCool);
          if (s.heat < RIVALRY_HEAT.fadedBelow) end(s, "faded", false);
        }
      }

      // --- the players' storylines, and who runs a team (step 3)
      for (const g of w.games) if (g.kind !== "REGULAR" && g.lost) knockedOut.add(String(g.team));
      const playsOn = (team: TeamId) => at.phase === "PLAYOFFS"
        ? gamesOf(team).length > 0 || (inField.has(String(team)) && !knockedOut.has(String(team)))
        : !inOffseason(at);
      /** In the season a man is lost for, or not: a team in the playoff field, or before there is one a team that doesn't lose more than it wins, may play on. */
      const mayPlayOn = (team: TeamId) => {
        const r = recordOf(records, team);
        return inField.size > 0 ? inField.has(String(team)) : played(r) === 0 || winShare(r) >= 0.5;
      };
      const weeksLeft = (team: TeamId) => (context.weeksLeft ?? 0) + (at.phase === "REGULAR_SEASON" && mayPlayOn(team) ? PLAYOFF_WEEKS : 0);
      const ledger: Ledger = {
        at, live: (template) => live(template),
        open: (o) => open(o.template, o.teams, [...(o.staff ?? [])], o.stage, o.heat, o.headline, o.facts ?? {}, [...(o.players ?? [])]),
        move, end, isFocus, gm: (team) => gm.get(String(team)), departed: w.departed, games: w.games, next: context.next ?? [], weeksLeft, playsOn, weeksToOpening: context.weeksToOpening ?? 0,
      };
      staffActs.close(ledger);
      acts?.close(ledger); // before the rest: a man heard to think about stopping is no longer on a last ride like another
      offField?.close(ledger);
      men?.close(ledger);
      draft?.close(ledger); // after the rest: an heir who still waits is no bust the week his veteran has held him off

      // --- the week's storyline headlines (§4.3): the biggest news, of a kind not told lately where there is a
      // choice, then the hottest; and one more of the focus team's (a stable sort: the storyline opened first)
      closes++;
      const lately = (o: { c: Candidate }) => (closes - (told.get(o.c.kind) ?? -TOLD_LATELY.weeks) <= TOLD_LATELY.weeks ? 1 : 0);
      offers.sort((a, b) => b.c.importance - a.c.importance || lately(a) - lately(b) || b.heat - a.heat);
      // Step 3: a man is in one headline a week, told from the user's team's side when it is one of his (a big signing is one
      // team's arrival and the other's loss).
      const inPaper = new Set<string>(), twice = new Set<(typeof offers)[number]>();
      for (const o of [...offers.filter((x) => x.focus), ...offers.filter((x) => !x.focus)]) {
        const cast = (o.c.players ?? []).map(String);
        if (cast.some((p) => inPaper.has(p))) twice.add(o);
        else for (const p of cast) inPaper.add(p);
      }
      const once = offers.filter((o) => !twice.has(o));
      // ADR-111 amendment 1: the men the followed team lost this week are one headline that always runs.
      const losses = once.filter((o) => o.focus && LOSSES.has(`${o.c.kind}.${o.c.flavor}`));
      if (losses.length > 0) stories.push({ ...lostTogether(losses.map((o) => o.c)), always: true });
      const arcs = once.filter((o) => !losses.includes(o));
      const top = arcs.slice(0, ARC_HEADLINES.any);
      const extra = top.some((o) => o.focus) ? [] : arcs.filter((o) => o.focus && !top.includes(o)).slice(0, ARC_HEADLINES.focusExtra);
      const headlines: Candidate[] = [...top, ...extra].map((o) => o.c);
      for (const c of [...headlines, ...losses.map((o) => o.c)]) told.set(c.kind, closes);
      return { changes, headlines, more: arcs.filter((o) => !top.includes(o) && !extra.includes(o)).map((o) => o.c), stories };
    },

    storylines() {
      return kept.map((s) => structuredClone(s));
    },
  };
}
