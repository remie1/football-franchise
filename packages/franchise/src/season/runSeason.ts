/**
 * S7 — one season, end to end (season shell plan; ADR-078).
 *
 * Builds the schedule, runs the clock from the first day of camp, plays each game day's games
 * through a `GameResolver`, keeps the standings current, seeds and plays the playoffs, and stops
 * on the first day of the offseason (or, with `through: "YEAR"`, on the last day of OFF_SUMMER).
 *
 * Franchise never imports the engine (Iron Rule 1). Who wins a game is the resolver's business:
 * tests pass a seeded fake, and calibration passes the real sim (ADR-078 R1).
 *
 * Same league, season, seed and resolver → the identical season and event stream.
 *
 * Save and load: `stopAfter` ends the run early on a chosen day, and `resumeFrom` carries on from a
 * saved season. A resumed run replays the season from its first day with the saved games read from
 * the save instead of played, so stopping and carrying on gives the season, event stream included,
 * that one straight run gives.
 *
 * `onEvent` sees each event as it happens, for a caller that reports while the season plays (the
 * season command's headlines, ADR-082 R2). It only watches: the run is the same with or without it.
 *
 * People and day steps (ADR-086 §2): with `people`, the run also carries the league's teams, players,
 * picks and classes through the year, and each `daySteps` entry gets one look at every day the walk
 * passes, after that day's games: the draft, cut-down day and the aging thread's weekly growth all
 * run this way, in one walk. A step decides for itself whether the day is its day.
 *
 * Players (ADR-087 §10): with `players`, the development week, injuries, the weekly depth chart and
 * unsigned retirements run as day steps too, after any `daySteps`. A resumed run does not run a
 * day's steps again; `resumeEvents` hands back what they emitted on those days, so the resumed
 * stream is the one a straight run gives.
 *
 * Officials (ADR-093 step 1): with `officiating`, the league's 17 crews are made, carried in from
 * last season, or taken as a save holds them; each week's crews are drawn on the week's first game
 * day, and on the day a run stops, so a save made in game week keeps them; and each game's crew is
 * handed to the resolver in its context. Absent, nothing changes: no crews, the same resolver calls
 * and the same `SeasonRun`.
 *
 * The season's record (ADR-100 S2, step 2): right after `CHAMPION_DECIDED` the run sends
 * `SEASON_RECORDED`, each team's finish and who held its head coach's and GM's seats that day. A run
 * carried on from a save made after the champion was decided sends the save's record again
 * (`recorded`), since the people it carries on with may have moved on since.
 */
import {
  DEFAULT_LEAGUE_RULES, compareStamps, stampToString,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type GameResult,
  type LeagueRules, type OfficiatingCrew, type ScheduledGame, type SeasonRecord, type SeasonSchedule, type SeasonState, type TeamId,
} from "@ff/contracts";
import type { League } from "../league/buildLeague.js";
import type { LeaguePeople, DayStep } from "./people.js";
import { draftSteps, reserveMoves, turnYear, type DraftStepsConfig } from "../draft/steps.js";
import { PLAYER_STEP_PREFIX, playerSteps, type PlayerStepsConfig } from "../players/steps.js";
import { seedPastInjuries } from "../players/injuries.js";
import { staffSteps, type StaffStepsConfig } from "../staff/steps.js";
import { meetingSteps, type MeetingStepsConfig } from "../meeting/steps.js";
import { leagueYearSteps, type LeagueYearConfig } from "../cap/leagueYear.js";
import type { TradeStepsConfig } from "../trades/market.js";
import { tradeSteps } from "../trades/steps.js";
import { draftDayTrades } from "../trades/draftDay.js";
import { aheadOptionsOf, aheadView, type AheadCharacter, type AheadDurability } from "../cap/ahead.js";
import { agingSwitches, type AgingOptions } from "../players/aging.js";
import type { SeatDoubt } from "../cap/seatFuture.js";
import { moodSteps, type MoodStepsConfig } from "../mood/steps.js";
import { leagueCharacter } from "../personality/character.js";
import { personalitySteps, type PersonalityStepsConfig } from "../personality/steps.js";
import { capBriefingSteps, type CapBriefingConfig } from "../cap/briefings.js";
import { flatCap } from "../draft/money.js";
import { advance, nextDay, phaseWeeks, seasonStart, DAYS_PER_WEEK, type ClockWorld } from "../calendar/clock.js";
import { buildSchedule } from "../schedule/buildSchedule.js";
import { computeStandings } from "../standings/computeStandings.js";
import { advanceBracket, seedPlayoffs } from "../playoffs/bracket.js";
import { seasonOfficials, type OfficiatingInput } from "../officials/season.js";
import { seasonRecord } from "./record.js";
import type { SeasonOfficiating } from "../officials/crews.js";

/**
 * What the league hands one game beside its people. `crew` (ADR-093 step 1): the crew working it,
 * when the season has officials; frozen, since every game the crew works is handed the same one.
 * ADR-092 R1's coaching packet may join it.
 */
export interface GameContext { readonly crew?: OfficiatingCrew }

/**
 * Plays one game. Must return a result for exactly `game` (same id, home and away) and must be a
 * pure function of its arguments, or the season is not reproducible. `context` comes only when the
 * season has something to hand the game (ADR-093 step 1: its crew); a season with none calls the
 * resolver exactly as before.
 */
export type GameResolver = (game: ScheduledGame, seed: string, people?: LeaguePeople, context?: GameContext) => GameResult | ResolvedGame;

/** A result with whatever else the resolver learned (ADR-086 §2; e.g. who played, for ADR-087). Day steps see it. */
export interface ResolvedGame { result: GameResult; extras?: unknown }

const unwrap = (r: GameResult | ResolvedGame): ResolvedGame => ("result" in r ? r : { result: r });

export interface RunSeasonInput {
  league: League;
  season: number;
  seed: string;
  resolve: GameResolver;
  rules?: LeagueRules;
  /** Last season's division finishes, for the same-place games (see `buildSchedule`). */
  previousFinish?: Readonly<Record<string, readonly TeamId[]>>;
  /** Where to stop: the first day of the offseason (default) or the last day of the year. */
  through?: "PLAYOFFS" | "YEAR";
  /**
   * Stop early: play every game day up to and including this day, move the clock to it, and return
   * with `complete: false`. A day's games are played all together or not at all.
   */
  stopAfter?: CalendarStamp;
  /**
   * Carry on from a saved season: its results are used as they stand and only the rest is played.
   * The save must be of this season, built from the same league and seed.
   */
  resumeFrom?: SeasonState;
  /** Called with each event as it is added, and the season's schedule. Watches only. */
  onEvent?: (envelope: FranchiseEventEnvelope, schedule: SeasonSchedule) => void;
  /** ADR-086 §2: the league's people, carried through the walk and handed to the resolver. */
  people?: LeaguePeople;
  /** ADR-086 §2: run on every day the walk passes, after the day's games, in this order. Needs `people`. */
  daySteps?: readonly DayStep[];
  /**
   * A resumed run: the steps already ran on every day up to and including this one (the save's
   * calendar), and `people` is as they left it, so they are not run again.
   */
  stepsDoneThrough?: CalendarStamp;
  /**
   * ADR-086: play the draft's offseason. Its steps run after `daySteps` (`draftSteps`), and a run that
   * completes its year turns the year for the next season (`turnYear`), so `SeasonRun.people` is ready
   * to start it. Needs `people`.
   */
  draft?: DraftStepsConfig;
  /**
   * ADR-087 §10: the players' steps (development, injuries, depth charts, unsigned retirements), with
   * their switches. Needs `people`. Absent, or both switches off, adds no steps. With no `cap` of its
   * own, its emergency signings are priced by the year's one cap, `draft.cap`, else `leagueYear.cap`
   * (else flat at the rules' cap).
   */
  players?: PlayerStepsConfig;
  /**
   * ADR-084 step 1: the coaching staff's steps (views seated, weekly drift, the carousel after the
   * playoffs), after the players' and before the league year's and the draft's. Needs `people.coaching`.
   */
  coaching?: StaffStepsConfig;
  /**
   * ADR-081: the end-of-season meeting's steps (GMs seated; each team meets the day after its last
   * game), before the coaches' steps so a meeting comes before the carousel. Needs `people.coaching`.
   */
  meeting?: MeetingStepsConfig;
  /**
   * ADR-085: play the league year (the cap, re-signings and tags, deals running out, free agency,
   * cap compliance). Its steps run after the players' and before the draft's. Needs `people`.
   */
  leagueYear?: LeagueYearConfig;
  /**
   * ADR-095 step 5a: the computer teams' trade market through the year (`tradeSteps`), after the league
   * year's steps and before the draft's. Off when absent. It judges by the league year's view ahead when
   * the walk shares one. With `trades.user` (step 6a), the user's team is the user's: the computer GMs
   * ring the user (GM's seat) or the team's computer GM holds each agreed deal for the user's yes
   * (coach's seat), the talks kept in `people.trades`; the user's team makes no draft-day trades yet.
   */
  trades?: TradeStepsConfig;
  /**
   * A resumed run: the events the players' steps emitted on the days up to `stepsDoneThrough` (a
   * save's `world.development.events`, S1), emitted again on their days in place of running the steps.
   */
  resumeEvents?: readonly FranchiseEventEnvelope[];
  /**
   * ADR-093 step 1: the league's crews (§6.1 to §6.3). Absent: none, and every game is played
   * without one, as before.
   */
  officiating?: OfficiatingInput;
  /**
   * ADR-103 step 3: the coach's GM briefs him on the cap at each money moment (`capBriefingSteps`,
   * `GM_CAP_BRIEFING`), after every other step but the players' personality and the fans' mood. Needs
   * `people`. Absent: no briefing, and the run is as before.
   */
  briefings?: CapBriefingConfig;
  /**
   * ADR-096 step 2: fan and media mood (`moodSteps`), run after every other step. Needs `people`.
   * Absent: no mood, and the run is as before.
   */
  mood?: MoodStepsConfig;
  /**
   * ADR-102 step 3: the players' personality (`personalitySteps`): each man's weekly mood by his needs, the
   * locker room's weekly reading (`LOCKER_ROOM_READ`) and each unit's acceptance of its coach, run after
   * every other step but the fans' mood. It turns on the sheets' other readers with it: the coaches' roster
   * fit (`coaching.personality`), contract talks (`leagueYear.personality`), (step 4) the teams' character
   * reads in the draft, each GM's tolerances on his board (`draft.personality`) and the draft buzz's public
   * read (`trades.personality`), and (step 5) the presidents' patience and players' voice in their firings
   * (`coaching.president`). Needs `people`. Absent: no weekly mood, the sheets read as each step's own
   * switch says, and the run is as before. A part's own setting, when given, wins over this switch either
   * way (ADR-102 §11, step 6: each part alone): `draft.personality`, `trades.personality` and
   * `coaching.president` set to false keep that part off with the switch on, and set to true turn it on
   * without the switch (the president then reads no locker room, which only the weekly step keeps).
   * ADR-105 step 1: `offseason` keeps the weekly mood moving out of the season too (§9; off by default).
   * ADR-105 step 2: `holdouts` adds camp's holdouts and hold-ins, and holdouts that go on into the season
   * (§4, §4.1; off by default): it needs the league year, whose step answers them, and the players' week
   * (`players`, growing or getting hurt), where its men sit out the depth chart and a holdout who has
   * reported comes back to the 53. With the trade market on (`trades`), a team may shop its man.
   * ADR-105 step 3: `requests` adds trade requests (§5; off by default): it needs the trade market (`trades`),
   * which shops a man his team agrees to move, and a head coach's promise of playing time reaches the depth
   * chart through the players' steps.
   * ADR-105 step 4: `rehab` adds rehab plans and rifts (§6; off by default): it needs the players' injuries
   * (`players.injuries`), whose men out four weeks or more choose whose plan they follow.
   * ADR-105 step 6 (§8; both off by default, both need the league year): `signings` has each man weigh an offer by his
   * whole sheet, what the team itself is to him beside its terms, and each team call sooner a free agent it has ties to;
   * `tolerances` has each GM weigh every man of the league by the character tolerances he weighs the draft's prospects by,
   * in the league year's moves, cut-down day's, the season's and the trade market's.
   */
  personality?: PersonalityStepsConfig;
  /**
   * ADR-100 S2: the seasons a save has recorded already (its `history.seasons`). When this season is
   * among them (the save was made after its champion was decided), the run sends that record again,
   * unchanged, in place of reading the seats off people who may have moved on since (the carousel).
   * Absent, or without this season: the record is read when the champion is decided.
   */
  recorded?: readonly SeasonRecord[];
}

export interface SeasonRun {
  state: SeasonState;
  calendar: CalendarStamp;
  events: FranchiseEventEnvelope[];
  /** False when `stopAfter` ended the run before its end date. */
  complete: boolean;
  /** The people as the run left them; absent when the run was given none. */
  people?: LeaguePeople;
  /**
   * Every event a day step emitted (or a resumed run handed back through `resumeEvents`), with the
   * step's id, in stream order. Absent when the run had no steps.
   */
  stepEvents?: { step: string; envelope: FranchiseEventEnvelope }[];
  /**
   * ADR-093 step 1: the crews as they stand this season, and every game given one so far, played
   * or not. A run that stops in a game week has that week's crews. Absent when the input had none.
   */
  officiating?: SeasonOfficiating;
}

/** A playoff game the resolver returns level is played again on a fresh seed, at most this often. */
export const MAX_PLAYOFF_REPLAYS = 10;

export function gameSeed(seed: string, game: ScheduledGame): string {
  return `${seed}/${String(game.gameId)}`;
}

function play(
  game: ScheduledGame, seed: string, resolve: GameResolver, saved: ReadonlyMap<string, GameResult>, people?: LeaguePeople, context?: GameContext,
): ResolvedGame {
  const base = gameSeed(seed, game);
  const kept = saved.get(String(game.gameId));
  if (kept) {
    const replays = Array.from({ length: MAX_PLAYOFF_REPLAYS }, (_, k) => `${base}/replay-${k + 1}`);
    if (kept.home !== game.home || kept.away !== game.away || (kept.seed !== base && !replays.includes(kept.seed))) {
      throw new Error(`runSeason: the saved result for ${String(game.gameId)} was not played in this season`);
    }
    return { result: kept };
  }
  for (let replay = 0; replay <= MAX_PLAYOFF_REPLAYS; replay++) {
    const s = replay === 0 ? base : `${base}/replay-${replay}`;
    // Today's calls exactly when there is no context.
    const resolved = unwrap(context ? resolve(game, s, people, context) : people ? resolve(game, s, people) : resolve(game, s));
    const r = resolved.result;
    if (r.gameId !== game.gameId || r.home !== game.home || r.away !== game.away) {
      throw new Error(`runSeason: resolver answered ${String(r.gameId)} (${String(r.away)}@${String(r.home)}) for ${String(game.gameId)}`);
    }
    if (game.kind === "REGULAR" || game.kind === "PRESEASON" || r.homeScore !== r.awayScore) return resolved;
  }
  throw new Error(`runSeason: playoff game ${String(game.gameId)} was level after ${MAX_PLAYOFF_REPLAYS} replays`);
}

const sameDay = (a: CalendarStamp, b: CalendarStamp) => compareStamps(a, b) === 0;

/**
 * ADR-087 §12.11 M2: the aging a season's views ahead foresee, the players' steps' own options as they
 * record them (`agingSwitches`): undefined at the defaults, with growth off or with no players' steps,
 * where the views read today's rules.
 */
export function aheadAgingOf(players: PlayerStepsConfig | undefined): AgingOptions | undefined {
  const aging = players ? agingSwitches(players, players.development === true) : {};
  return Object.keys(aging).length > 0 ? aging : undefined;
}

/**
 * ADR-085 step 14 (durability, the owner's yes of 2026-11-27; built switched off): the durability a season's
 * views ahead weigh, the league year's sight (`LeagueYearConfig.durability`) with the players' injury step's
 * own durability slope, when the players get hurt at all; undefined (off) otherwise. The record sight reads
 * each man's injury record, which only the players' steps keep, so it needs `PlayerStepsConfig.keepInjuryRecord`.
 */
export function aheadDurabilityOf(input: Pick<RunSeasonInput, "leagueYear" | "players">): AheadDurability | undefined {
  const sight = input.leagueYear?.durability;
  if (sight === undefined) return undefined;
  if (sight !== "truth" && sight !== "record") throw new RangeError(`leagueYear.durability is "truth" or "record", not ${JSON.stringify(sight)}`);
  const players = input.players;
  if (players?.injuries !== true) return undefined;
  if (sight === "record" && players.keepInjuryRecord !== true) {
    throw new RangeError("leagueYear.durability \"record\" reads each man's injury record: it needs players.keepInjuryRecord on");
  }
  return { sight, ...(players.durabilityPerPoint !== undefined ? { durabilityPerPoint: players.durabilityPerPoint } : {}) };
}

/**
 * ADR-085 step 14: the seat's future cut-down day reads, the draft's own (`DraftStepsConfig.seatFuture`), else
 * the league year's (`LeagueYearConfig.seat.future`), so a year judges a man's coming seasons alike from the
 * market to cut-down day; undefined (off) when neither names one.
 */
export function cutdownSeatOf(input: Pick<RunSeasonInput, "draft" | "leagueYear">): SeatDoubt | undefined {
  return input.draft?.seatFuture ?? input.leagueYear?.seat?.future;
}

export function runSeason(input: RunSeasonInput): SeasonRun {
  const { league, season, seed, resolve, stopAfter, resumeFrom } = input;
  // Order: the caller's steps, the players' (ADR-087), the coaches' (ADR-084), the league year's (ADR-085),
  // then the draft's (ADR-086). One cap for every deal the year signs: the draft's, else the league year's
  // (ADR-085's forecast). The players' emergency signings take it too when they have no cap of their own.
  const sharedCap = input.draft?.cap ?? input.leagueYear?.cap;
  // ADR-085 step 13: one view ahead for the walk, so the league year and the draft's cut-down judge a man
  // alike and read his expected path once, when both rate alike, read the years alike and neither
  // brings its own.
  // ADR-087 §12.11 M2: every view ahead foresees the aging the players' steps give the men, unless a
  // config brings its own (none at the defaults: today's rules). ADR-085 step 14 (built off): with the
  // league year's durability and the players' injuries on, every view weighs each man's expected games.
  const aheadAging = aheadAgingOf(input.players);
  const aheadDurability = aheadDurabilityOf(input);
  // ADR-105 §8 (built off): with the GMs' tolerances on, one reader of the league's men's character for every view.
  const tolerances = input.personality?.tolerances;
  const aheadCharacter = tolerances ? leagueCharacter({ seed: tolerances.seed, seasonSeed: seed, ...(input.personality?.offField === true ? { offField: true } : {}) }) : undefined;
  const withAhead = <C extends { readonly aheadAging?: AgingOptions; readonly aheadDurability?: AheadDurability; readonly aheadCharacter?: AheadCharacter }>(
    c: C | undefined,
  ): C | undefined => {
    if (!c) return c;
    const add = {
      ...(aheadAging && !c.aheadAging ? { aheadAging } : {}),
      ...(aheadDurability && !c.aheadDurability ? { aheadDurability } : {}),
      ...(aheadCharacter && !c.aheadCharacter ? { aheadCharacter } : {}),
    };
    return Object.keys(add).length > 0 ? { ...c, ...add } : c;
  };
  const yearIn = withAhead(input.leagueYear);
  const draftIn = withAhead(input.draft);
  const seasons = yearIn?.aheadSeasons === true;
  const rookieDeals = yearIn?.aheadRookieDeals === true;
  const ahead = yearIn && draftIn && yearIn.rate === draftIn.rate && !yearIn.ahead && !draftIn.ahead
    && seasons === (draftIn.aheadSeasons === true) && rookieDeals === (draftIn.aheadRookieDeals === true) && yearIn.aheadAging === draftIn.aheadAging
    && yearIn.aheadDurability === draftIn.aheadDurability && yearIn.aheadCharacter === draftIn.aheadCharacter
    ? aheadView(yearIn.rate, aheadOptionsOf(yearIn)) : undefined;
  const yearAhead = yearIn && (ahead ? { ...yearIn, ahead } : yearIn);
  // ADR-102 step 3: the personality switch turns on the sheets' readers in contract talks too. ADR-105 §8: with `signings`,
  // every need of the sheet with facts behind it, a division's teams each other's rivals.
  const wholeSheet = input.personality?.signings === true
    ? { divisions: new Map(league.structure.divisions.flatMap((d) => d.teams.map((t): [string, string] => [String(t), String(d.id)]))) } : undefined;
  // ADR-105 §10.2: the president's hand, in the league year's, the market's, the coaches' and the personality's own steps.
  const hand = input.personality?.presidentsHand === true;
  const yearConfig = yearAhead && input.personality
    ? {
        ...yearAhead, personality: true, ...(wholeSheet ? { wholeSheet } : {}), ...(hand ? { presidentsHand: true } : {}),
        // §4: the players take camp stances, weighing what their own teams would give them.
        ...(input.personality.holdouts === true ? { campStances: true } : {}),
      } : yearAhead;
  // ADR-085 step 14: cut-down day prices a man as the league year does, unless the draft brings its own list.
  const priceList = input.draft?.priceList ?? input.leagueYear?.priceList;
  // ADR-085 step 14: one medical read for every signing path, the league year's, unless a step brings its own.
  const medicalRead = input.leagueYear?.medicalRead;
  if (medicalRead && input.players?.injuries !== true) throw new Error("runSeason: the medical read (leagueYear.medicalRead) needs the players' injuries");
  if (input.personality?.holdouts === true && !input.leagueYear) throw new Error("runSeason: camp stances (personality.holdouts) need the league year, which answers them");
  if (input.personality?.holdouts === true && input.players?.development !== true && input.players?.injuries !== true) {
    throw new Error("runSeason: camp stances (personality.holdouts) need the players' week (players.development or players.injuries), which brings a holdout back to the 53");
  }
  if (input.personality?.requests === true && !input.trades) throw new Error("runSeason: trade requests (personality.requests) need the trade market, which shops a man his team agrees to move");
  if (input.personality?.rehab === true && input.players?.injuries !== true) throw new Error("runSeason: rehab plans (personality.rehab) need the players' injuries (players.injuries)");
  if (input.personality?.retirement === true && (input.players?.retirement !== "choice" || (input.players.development !== true && input.players.injuries !== true))) {
    throw new Error('runSeason: the retirement watch (personality.retirement) needs players who retire by their own choice (players.retirement "choice", with players.development or players.injuries)');
  }
  if (input.personality?.signings === true && !input.leagueYear) throw new Error("runSeason: signings by the whole sheet (personality.signings) need the league year");
  if (tolerances && !input.leagueYear) throw new Error("runSeason: the GMs' tolerances outside the draft (personality.tolerances) need the league year");
  if (input.personality?.presidentsHand === true && !input.coaching) throw new Error("runSeason: the president's hand (personality.presidentsHand) needs the coaches' steps (coaching)");
  if (input.personality?.complaints === true && !input.coaching) throw new Error("runSeason: a unit's complaint about its coordinator (personality.complaints) needs the coaches' steps (coaching)");
  if (input.personality?.offField === true && input.players?.development !== true && input.players?.injuries !== true) {
    throw new Error("runSeason: off-field marks (personality.offField) need the players' week (players.development or players.injuries), which brings a suspended man back to the 53");
  }
  // ADR-085 step 14: one small walk-away for every signing path, the league year's, unless a step brings its own.
  const lowestPrice = input.leagueYear?.lowestPrice;
  // ADR-085 step 15 part 3: one pay rule for every move in the season, the league year's.
  const weeklyPay = input.leagueYear?.weeklyPay === true ? { weeklyPay: true } : {};
  const seasonRoom = input.leagueYear?.seasonRoom === true ? { seasonRoom: true } : {};
  // ADR-085 step 14: cut-down day reads the seat's future as the league year does, unless the draft brings its own.
  const seatFuture = cutdownSeatOf(input);
  const draftBase = draftIn && {
    ...draftIn, ...(sharedCap ? { cap: sharedCap } : {}), ...(ahead ? { ahead } : {}), ...(priceList ? { priceList } : {}),
    ...(seatFuture ? { seatFuture } : {}),
    ...(medicalRead && !draftIn.medicalRead ? { medicalRead } : {}),
    ...(lowestPrice && !draftIn.lowestPrice ? { lowestPrice } : {}), ...weeklyPay, ...seasonRoom,
  };
  const playersCapped = input.players && input.players.cap === undefined && sharedCap ? { ...input.players, cap: sharedCap } : input.players;
  const playersRead = playersCapped && medicalRead && !playersCapped.medicalRead ? { ...playersCapped, medicalRead } : playersCapped;
  const playersPriced = playersRead && lowestPrice && !playersRead.lowestPrice ? { ...playersRead, lowestPrice } : playersRead;
  const playersBase = playersPriced && { ...playersPriced, ...weeklyPay, ...seasonRoom };
  // ADR-085 step 15 part 2: with injured reserve, the week's moves run in the players' week, judged by
  // the view the cut-down judges by (the draft's own, made here so both read the one view).
  const reserve = draftBase?.injuredReserve === true;
  if (reserve && playersBase?.injuries !== true) throw new Error("runSeason: injured reserve (draft.injuredReserve) needs the players' injuries");
  if (input.leagueYear?.seasonRoom === true && !reserve) {
    throw new Error("runSeason: cap room in the season (leagueYear.seasonRoom) needs injured reserve and the season's signings (draft.injuredReserve), whose moves read it");
  }
  const draftConfig = reserve && draftBase && !draftBase.ahead
    ? { ...draftBase, ahead: aheadView(draftBase.rate, aheadOptionsOf(draftBase)) } : draftBase;
  const playersConfig = reserve && draftConfig && playersBase
    ? { ...playersBase, rosterMoves: reserveMoves(draftConfig, draftConfig.ahead!, playersBase.unfilled) } : playersBase;
  // ADR-102 step 4: the personality switch turns on the teams' character reads in the draft, and the buzz's,
  // unless the draft's own setting says otherwise (§11's checks of each part alone, step 6).
  const draftWith = draftConfig && input.personality && draftConfig.personality === undefined ? { ...draftConfig, personality: true } : draftConfig;
  const steps = [
    ...(input.daySteps ?? []), ...(playersConfig ? playerSteps(playersConfig) : []),
    // ADR-105 §10.2: with the president's hand, the meeting keeps the views of the presidents too.
    ...(input.meeting ? meetingSteps(hand ? { ...input.meeting, context: { ...input.meeting.context, presidents: true } } : input.meeting) : []),
    // ADR-095 §3.3 (step 7): with the trade market on, each GM reads his chances as his style leans.
    ...(input.coaching ? staffSteps({
      ...input.coaching, ...(input.trades ? { honestOdds: true } : {}),
      // ADR-102 steps 3 and 5: with the personality switch, the carousel's roster fit reads the players' own
      // sheets, and each president's patience and players' voice judge his head coach and GM (unless the
      // coaching config sets the president by name, for the checks of each part alone, §11).
      ...(input.personality ? { personality: true, president: input.coaching.president ?? true } : {}),
      // ADR-105 §10.2: a hands-on president picks his own interim, and his men's views of him are kept.
      ...(hand ? { presidentsHand: true, context: { ...input.coaching.context, presidents: true } } : {}),
    }) : []),
    ...(yearConfig ? leagueYearSteps(yearConfig) : []),
    // ADR-095 step 5c: with classes made two years early, the market grades them against the draft's own class maker.
    ...(input.trades ? tradeSteps({
      ...input.trades,
      // ADR-102 step 4: the buzz's public read with the switch, unless the market's own setting says otherwise (§11).
      ...(input.personality && input.trades.personality === undefined ? { personality: true } : {}),
      ...(hand ? { presidentsHand: true } : {}), ...weeklyPay,
      ...(!input.trades.ahead && ahead ? { ahead } : {}),
      // ADR-105 §8: a market with no view to share still weighs men by their GMs' tolerances.
      ...(!input.trades.ahead && !ahead && aheadCharacter ? { ahead: aheadView(input.trades.rate, aheadOptionsOf({ aheadCharacter })) } : {}),
      // The players' lineup test, when the market has none of its own: no GM deals away the side he fields.
      ...(!input.trades.unfilled && playersBase?.unfilled ? { unfilled: playersBase.unfilled } : {}),
      ...(!input.trades.makeClass && draftConfig?.classesAhead ? { makeClass: draftConfig.makeClass } : {}),
    }) : []),
    ...(draftWith ? draftSteps(input.trades ? {
      ...draftWith,
      // ADR-095 step 5b: with the trade market on, teams trade picks on draft day too.
      onTheClock: (ctx) => draftDayTrades({
        rate: draftWith.rate, rounds: ctx.rules.draft?.rounds ?? 7,
        ...(draftWith.classesAhead ? { makeClass: draftWith.makeClass } : {}),
        ...(input.trades?.user ? { user: input.trades.user } : {}),
      }, ctx.seed, ctx.state, ctx.dayStart?.staff ?? input.people?.staff),
    } : draftWith) : []),
    // ADR-103 step 3: the coach's GM, with the books as the day left them, before the personality and mood read the day.
    ...(input.briefings ? capBriefingSteps({ ...input.briefings, ...weeklyPay, ...seasonRoom, cap: input.briefings.cap ?? sharedCap ?? flatCap(input.rules ?? DEFAULT_LEAGUE_RULES) }) : []),
    // ADR-105 §4: with the trade market on, a team may shop a man over his camp stance. §7: the retirement watch weighs
    // his money ahead against the cap the players' own steps do.
    ...(input.personality ? personalitySteps({
      ...input.personality, market: input.trades !== undefined, ...weeklyPay,
      // §10.1: the human answers for the coordinators of the human's own team.
      ...((input.personality.complaints === true || hand) && (input.coaching?.context || hand)
        ? { context: { ...input.coaching?.context, ...(hand ? { presidents: true } : {}) } } : {}),
      ...(input.personality.retirement === true && playersConfig?.cap ? { cap: playersConfig.cap } : {}),
    }) : []),
    ...(input.mood ? moodSteps(input.mood) : []),
  ];
  if (steps.length > 0 && !input.people) throw new Error("runSeason: daySteps, the players' steps, the coaches', the league year, the trades and the draft need people");
  if (input.coaching && !input.people?.coaching) throw new Error("runSeason: the coaches' steps need people.coaching");
  if (input.meeting && !input.people?.coaching) throw new Error("runSeason: the meeting's steps need people.coaching");
  let people = input.people;
  // ADR-087 AB7: the stand-ins' past injuries (P8) into the injury memory, once, before any day step (spot path only).
  if (people && playersConfig && !resumeFrom) people = seedPastInjuries(people, playersConfig, season);
  const rules = input.rules ?? DEFAULT_LEAGUE_RULES;
  const schedule = buildSchedule(league, season, seed, {
    rules,
    ...(input.previousFinish ? { previousFinish: input.previousFinish } : {}),
  });
  if (stopAfter && compareStamps(stopAfter, seasonStart(season)) < 0) {
    throw new Error(`runSeason: stopAfter ${stampToString(stopAfter)} is before the season starts`);
  }
  if (resumeFrom && (resumeFrom.season !== season || JSON.stringify(resumeFrom.schedule) !== JSON.stringify(schedule))) {
    throw new Error(`runSeason: the saved season is not season ${season} of this league and seed`);
  }
  const saved = new Map((resumeFrom?.results ?? []).map((r) => [String(r.gameId), r]));
  // ADR-100 S2: this season's record as a save kept it, sent again unchanged; else read on the day.
  const savedRecord = input.recorded?.find((r) => r.season === season);
  const recordOf = (s: SeasonState): SeasonRecord => {
    if (savedRecord === undefined) return seasonRecord(s, people?.staff ?? []);
    if (savedRecord.champion !== s.bracket?.champion) {
      throw new Error(`runSeason: the saved record of ${season} names another champion (${String(savedRecord.champion)})`);
    }
    return savedRecord;
  };
  const officials = input.officiating && seasonOfficials(input.officiating, { season, seed, rules, ...(resumeFrom ? { resumeFrom } : {}) });

  // Standings and seeding count regular-season games only.
  const regularIds = new Set(schedule.games.filter((g) => g.kind === "REGULAR").map((g) => String(g.gameId)));
  let state: SeasonState = { season, schedule, results: [], standings: computeStandings(league, [], { seed }) };
  let world: ClockWorld = { calendar: seasonStart(season), leagueRules: rules, season: state };
  const events: FranchiseEventEnvelope[] = [];
  const record = (envelope: FranchiseEventEnvelope) => {
    events.push(envelope);
    input.onEvent?.(envelope, schedule);
  };
  const emit = (event: FranchiseEvent) => record({ seq: events.length, at: world.calendar, event });
  // The last day whose steps have run. A resumed run's steps ran already, up to the save's day.
  let stepped: CalendarStamp | undefined = input.stepsDoneThrough;
  const stepEvents: { step: string; envelope: FranchiseEventEnvelope }[] = [];
  const stepEmit = (step: string, event: FranchiseEvent) => {
    emit(event);
    stepEvents.push({ step, envelope: events[events.length - 1]! });
  };
  // What the steps emitted on the days a resumed run does not run them again, by day.
  const resumed = new Map<string, FranchiseEventEnvelope[]>();
  for (const e of input.resumeEvents ?? []) {
    const k = stampToString(e.at);
    resumed.set(k, [...(resumed.get(k) ?? []), e]);
  }
  // The games played on the current day, for its steps.
  let today: { game: ScheduledGame; result: GameResult; extras?: unknown }[] = [];
  const runSteps = () => {
    const day = world.calendar;
    const games = today;
    today = [];
    if (steps.length === 0) return;
    if (stepped && compareStamps(day, stepped) <= 0) {
      for (const e of resumed.get(stampToString(day)) ?? []) stepEmit(`${PLAYER_STEP_PREFIX}resumed`, e.event);
      return;
    }
    stepped = day;
    const dayStart = people!;
    const earlier: FranchiseEvent[] = [];
    for (const step of steps) {
      const r = step.run(people!, { day, season, seed, rules, state, games, dayStart, earlier });
      if (!r) continue;
      people = r.people;
      for (const event of r.events) { stepEmit(step.id, event); earlier.push(event); }
    }
  };
  const moveTo = (to: CalendarStamp) => {
    if (steps.length === 0) {
      const r = advance(world, to, { firstSeq: events.length });
      for (const envelope of r.events) record(envelope);
      world = r.world;
      return;
    }
    // Day by day, so each day's steps run after its games and before the clock moves on.
    while (compareStamps(world.calendar, to) < 0) {
      runSteps();
      const r = advance(world, nextDay(world.calendar, rules), { firstSeq: events.length });
      for (const envelope of r.events) record(envelope);
      world = r.world;
    }
  };

  emit({ type: "CALENDAR_PHASE_ENTERED", payload: { phase: world.calendar.phase } });

  const played = new Set<string>();
  const past = (at: CalendarStamp) => stopAfter !== undefined && compareStamps(at, stopAfter) > 0;
  // Every game the season knows now: the schedule's, and the bracket's so far.
  const known = () => [...state.schedule.games, ...(state.bracket?.games ?? [])];
  const finish = (complete: boolean): SeasonRun => {
    const unused = [...saved.keys()].filter((id) => !played.has(id));
    if (unused.length > 0) throw new Error(`runSeason: the save has results this run did not reach (${unused.slice(0, 3).join(", ")})`);
    // A run that stops in a game week draws that week, so a save made then keeps its crews. A stop
    // outside the regular season and the playoffs, or in the week off before the final, draws nothing.
    if (!complete) officials?.assignWeekOf(world.calendar, known());
    const lost = officials?.unreached() ?? [];
    if (lost.length > 0) throw new Error(`runSeason: the save has crews for games this run did not reach (${lost.slice(0, 3).join(", ")})`);
    runSteps();
    if (complete && draftConfig && input.through === "YEAR") {
      const turned = turnYear(people!, { season: season + 1, rules, ...(draftConfig.cap ? { cap: draftConfig.cap } : {}) });
      people = turned.people;
      for (const event of turned.events) emit(event);
    }
    return {
      state, calendar: world.calendar, events, complete, ...(people ? { people } : {}), ...(steps.length > 0 ? { stepEvents } : {}),
      ...(officials ? { officiating: officials.result() } : {}),
    };
  };
  const pending = () => known()
    .filter((g) => !played.has(String(g.gameId)))
    .sort((a, b) => compareStamps(a.at, b.at) || String(a.gameId).localeCompare(String(b.gameId)));

  for (;;) {
    const queue = pending();
    if (queue.length === 0) {
      if (state.bracket?.champion !== undefined) break;
      if (state.bracket === undefined) {
        if (past({ season, phase: "PLAYOFFS", week: 1, day: 1 })) break;
        moveTo({ season, phase: "PLAYOFFS", week: 1, day: 1 });
        const regular = state.results.filter((r) => regularIds.has(String(r.gameId)));
        const bracket = advanceBracket(seedPlayoffs(league, regular, season, rules, { seed }), state.results);
        state = { ...state, bracket };
        world = { ...world, season: state };
        emit({ type: "PLAYOFF_FIELD_SET", payload: { season, seeds: bracket.seeds } });
        continue;
      }
      throw new Error(`runSeason: the bracket stalled without a champion at ${stampToString(world.calendar)}`);
    }

    const day = queue[0]!.at;
    if (past(day)) break;
    moveTo(day);
    // The week's crews, drawn on its first game day, before its games.
    officials?.assignWeekOf(day, known());
    const results = [...state.results];
    for (const game of queue.filter((g) => sameDay(g.at, day))) {
      const crew = officials?.crewOf(game);
      const { result, extras } = play(game, seed, resolve, saved, people, crew ? { crew } : undefined);
      if (steps.length > 0) today.push({ game, result, ...(extras !== undefined ? { extras } : {}) });
      results.push(result);
      played.add(String(game.gameId));
      emit({ type: "GAME_COMPLETED", payload: { result, kind: game.kind } });
    }
    const regular = results.filter((r) => regularIds.has(String(r.gameId)));
    state = { ...state, results, standings: computeStandings(league, regular, { seed }) };
    if (state.bracket) {
      const bracket = advanceBracket(state.bracket, results);
      state = { ...state, bracket };
      if (bracket.champion !== undefined) {
        emit({ type: "CHAMPION_DECIDED", payload: { season, team: bracket.champion } });
        emit({ type: "SEASON_RECORDED", payload: { record: recordOf(state) } });
      }
    }
    world = { ...world, season: state };
  }

  const end: CalendarStamp = input.through === "YEAR"
    ? { season, phase: "OFF_SUMMER", week: phaseWeeks("OFF_SUMMER", rules), day: DAYS_PER_WEEK }
    : { season, phase: "OFF_EVAL", week: 1, day: 1 };
  if (stopAfter && compareStamps(stopAfter, end) < 0) {
    moveTo(stopAfter);
    return finish(false);
  }
  moveTo(end);
  return finish(true);
}
