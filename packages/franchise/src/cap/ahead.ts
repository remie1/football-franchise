/**
 * ADR-085 step 13: computer teams judge a man ahead (owner's rulings of 2026-10-31 and 2026-11-06).
 *
 * - **How far ahead** follows the team's direction (ADR-081 G3): a contender judges on next season, a
 *   team retooling on the next two, a rebuilding team on the next three; a team with no direction yet
 *   (before its first meeting), two. A backup is judged a year further ahead than the team's starters,
 *   up to three, so a young backup's growth counts for him and an old backup's fade against him.
 * - **What is judged** is his rating today plus his expected change averaged over those years, from
 *   the development week at its mean (`expectedOverallPath`, ADR-087), with no extra age penalty.
 * - **Whose eyes**: the team's GM (owner's answer 1a). His guess at a man's change is the truth plus an
 *   error, refreshed at the new league year, at the end of camp and right after the last games before
 *   the trade deadline (answer 3): half of it stays with the GM and the man, half is drawn again at
 *   each refresh. The error is a misjudged pace: so much a year, every year. A weak GM's error is a
 *   bit bigger than a strong one's (answer 2b). A team with no GM seated reads the truth.
 * - **A newcomer** (a free agent, another team's man) is judged on the role he would have: a year
 *   further ahead when he would not start for the team by today's ratings, as its own backups are.
 * - **No position enters** (owner, 2026-11-06): the cap's age rules (deal length, the extension and cap
 *   casualty gates) read a man with a growth record at the age at which the league's men are expected
 *   to change as he is (`ruleAge`), not at his age shifted by his position.
 *
 * - **Which seasons** (`AheadOptions.seasons`, the spring fix of 2026-11-28, built switched off): by
 *   default each day looks a year, two and three years from itself, so cut-down day judges a man half a
 *   year further ahead than the new league year's market did, and a team can cut in August a man it
 *   signed in March on a darker view of the same man. With `seasons`, every day judges a man at the
 *   same points: the middle of the regular season the decision is for, and the middles of the two
 *   after it, so the market and cut-down day judge the same seasons, as a real team plans its roster
 *   for the coming season. The GM's misjudged pace counts for the time to each point.
 *
 * - **A man on his rookie deal** (`AheadOptions.rookieDeals`, built switched off on 2026-12-03 for the
 *   joint tuning with the aging work; ADR-085's open item on how far ahead cut-down day judges a pick):
 *   every team judges him over the seasons his rookie deal has left, from the season the decision is
 *   for, when that is longer than its usual years (still three at most), as a real team plans a pick
 *   over the years it holds him at rookie pay. A pick at his first camp is judged on three years by every
 *   team, a contender's too. No age and no position: his own deal.
 *
 * - **The aging it foresees** (`AheadOptions.aging`, ADR-087 §12.11 M2): the view reads each man's
 *   expected path by the aging options the season's players grow and age by, so a team foresees the
 *   aging its men will get. A season's walk gives the players' steps' own (`runSeason`, through
 *   `aheadAging`); none at the defaults or with growth off, where the path is today's rules'. Under the
 *   growth curve (ADR-087 §12.13) the path is the typical man's, as every GM reads it.
 *
 * - **The games he is fit for** (`AheadOptions.durability`, ADR-085 step 14, the owner's yes of
 *   2026-11-27, built switched off): a fragile man reads as worth less and a sturdy one as worth more, by
 *   his expected share of games over the team's years against the league's typical man in his role
 *   (`AheadDurability`). A season's walk builds it from `LeagueYearConfig.durability` with the players'
 *   injuries on (`runSeason`).
 *
 * - **Who he is** (`AheadOptions.character`, ADR-105 §8, built switched off): a man past a line of its GM's
 *   tolerances reads as worth less to a team, and one far past it, on another team or on none, is off its
 *   list (`AheadCharacter`). A season's walk builds it with `personality.tolerances` (`runSeason`).
 *
 * A man with no growth record (growth off) and a prospect read as today, under today's rules.
 */
import {
  CALENDAR_PHASE_ORDER, DEFAULT_LEAGUE_RULES, compareStamps, createRng,
  type CalendarStamp, type LeagueRules, type PlayerContract, type PlayerState, type StaffState, type TeamDirection, type TeamId,
} from "@ff/contracts";
import { REPLACEMENT_GRADE, STARTERS, type Rate } from "../draft/board.js";
import { phaseWeeks } from "../calendar/clock.js";
import type { AgingOptions } from "../players/aging.js";
import { expectedAvailability } from "../players/availability.js";
import { injuryRecordRead } from "../players/injuryRecord.js";
import { expectedOverallAt, expectedOverallPath, yearWeeks } from "../players/development.js";
import { leavingShare } from "../personality/leaving.js";
import { holdsRift, riftShare } from "../personality/rift.js";
import type { LeaguePeople } from "../season/people.js";
import { rating } from "../staff/ratings.js";
import { dealsOf } from "./book.js";
import type { SeatDoubt } from "./seatFuture.js";
import { legacyRuleAge, type ValueAhead } from "./value.js";

/** Today and the league as it stands, for `AheadView.setToday`. */
export interface AheadContext {
  readonly at: CalendarStamp;
  readonly people: Pick<LeaguePeople, "teams" | "players" | "staff" | "contracts" | "playerMemory">;
  readonly rules?: LeagueRules;
}

export const AHEAD = {
  /** Years ahead a team judges its starters on, by its direction (owner's ruling on the aging thread's doc, §4.2). */
  years: { CONTEND: 1, RETOOL: 2, REBUILD: 3 } as Readonly<Record<TeamDirection, number>>,
  /** A team with no direction yet: the middle (CHOSEN). */
  noDirection: 2,
  /** A backup is judged this many years further ahead than the starters (§4.3; CHOSEN)... */
  backupExtra: 1,
  /** ...and nobody further than this (the owner's three-year view for computer GMs, 2026-11-06). */
  most: 3,
  /**
   * The GM's error at a man's yearly change, in points of overall a year (sd), at outlook skill 25 and
   * 85, straight between and beyond. CHOSEN so that, with the season's own luck counted (sd 0.29 a year,
   * measured by the aging thread 2026-11-06, growth only, made-up players), a strong GM's typical miss
   * is 25% smaller than a weak one's (owner's answer 2b): 0.725 against 1.0 gives 0.78 against 1.04.
   */
  errorAt25: 1.0,
  errorAt85: 0.725,
  /**
   * The share of a GM's error at a man (its variance) that stays with the GM and the man from one
   * refresh to the next; the rest is drawn again at each refresh. CHOSEN: half, so a GM's view of a man
   * is sticky but moves (a fresh draw at every refresh had his opinion jump each time, and teams cut in
   * August the men they had signed in March).
   */
  errorKeep: 0.5,
  /** The ages whose expected change sets the age-for-the-rules line (where it runs straight; COMPUTED from the stand-in league 2026-11-06). */
  fitAges: [23, 33] as const,
  /** Fewer men than this in the line and the rules read a man's own age. */
  fitLeast: 30,
} as const;

/**
 * ADR-085 step 14 (durability, put to the owner 2026-11-27; built switched off): teams weigh the games a
 * man is expected to be fit for, so a fragile man reads as worth less and a sturdy one as worth more.
 * His judged rating's points over the replacement grade are scaled by his expected share of games over
 * the years the team judges him on, against the league's mean share for his role (a starter's snaps or a
 * backup's): a man as available as the league's typical man in his role reads as before, so the
 * market's pay levels hold.
 *
 * - **What is read**: his proneness, from the injury model's own numbers (`expectedAvailability`), walked
 *   as a fit man: no injury he has today, no recent return. The walk is spot-neutral (the spot path with
 *   no chart key: factor 1 and the league's kind mix), so no position enters (owner, 2026-11-06), on
 *   either injury-risk rule. His durability is today's in every year ahead; his age is his age then.
 * - **Whose eyes** (`sight`): `"truth"`, his true durability, the upper bound of what a GM could see,
 *   walked at his age each year; or `"record"`, what a GM sees: his own injury record
 *   (`injuryRecordRead`, kept with `PlayerStepsConfig.keepInjuryRecord`) over the seasons played before
 *   the one the decision is for, O injuries against E, the number a typical man would have had at his
 *   snaps, his practice and his spot, shrunk toward the league's pooled ratio r over the same seasons:
 *   (O + k r) / (E + k) against r, k = `DURABILITY_READ.weight`. It is walked at that factor every
 *   year, with no age and no durability term (the record alone), so a man with no record (a rookie)
 *   reads as the league's typical man.
 * - **His injury today** counts on the record sight in the season the decision is for (out for the
 *   games it costs), but not on cut-down day: a real team puts such a man on injured reserve rather
 *   than cut him (built when the league had no reserve; step 15's is a switch), so reading it there would
 *   cut men real teams keep. The truth sight reads proneness alone.
 * - **Where**: every decision that reads the view (`rate`): the market, re-signing, extensions, cap
 *   casualties, the camp market and cut-down day, claims and practice squads. Never the depth charts or
 *   the lineups, which read today's rating. `dealShift` and `ruleAge` read his rating's change alone.
 * - **The years**: the same years his change is judged over (`rate`'s), the rookie-deal view's included;
 *   under the seasons view the shares are already by season (the decision season from today, the later
 *   ones from their camps).
 */
export interface AheadDurability {
  readonly sight: "truth" | "record";
  /**
   * The injury step's durability slope (ADR-087's AB9 refit, step S3: `PlayerStepsConfig
   * .durabilityPerPoint`), so the walk reads his risk as the draws do. Absent = today's slope.
   */
  readonly durabilityPerPoint?: number;
}

export const DURABILITY_READ = {
  /**
   * The record read's shrink, in expected injuries: 1/θ, the real spread of men's proneness (θ .226 with
   * each team-season's own level taken out; MEASURED by the aging thread, nflverse 2013-24, men's totals
   * at 28 and under). A full-time regular expects about 1.25 a season, so three seasons of record weigh
   * about .46 and one season .22.
   */
  weight: 4.4,
} as const;

/**
 * ADR-105 §8 (its build step 6; built switched off): how each team's GM weighs a man's character, by his own
 * tolerances, in every decision that reads the view (`rate`): the market, re-signing, extensions, cap casualties, the
 * camp market and cut-down day, claims, practice squads, the season's signings and trades; never the depth charts or
 * the lineups. Made by `personality/character.ts` (`leagueCharacter`), whose tolerances and reads are the draft's
 * (`draft/character.ts`, which reads this file, so the shape is here).
 */
export interface AheadCharacter {
  /** Grade points `team`'s GM takes off a man today: 0 within his tolerance. */
  mark(team: TeamId, p: PlayerState, today: AheadContext): number;
  /** Is he off this GM's list: one the team signs, claims or trades for on no terms, and gives no new deal when he is its own. */
  offList(team: TeamId, p: PlayerState, today: AheadContext): boolean;
}

/** A man as the durability walk reads him: fit (no injury today), at `age`. */
function fitAt(p: PlayerState, age: number): PlayerState {
  const { injury: _today, ...condition } = p.condition;
  return { ...p, bio: { ...p.bio, age }, condition };
}

const OFF_EVAL_INDEX = CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL");

/** How a view ahead reads the years (`aheadView`). */
export interface AheadOptions {
  /**
   * Judge a man at the middle of the regular season the decision is for and the middles of the next two,
   * on every day, instead of a year, two and three years from the day (the module's note, "Which
   * seasons"). Absent or false, as before.
   */
  readonly seasons?: boolean;
  /**
   * Judge a man on his rookie deal over the seasons it has left, when that is longer than the team's
   * usual years (three at most; the module's note, "A man on his rookie deal"). Reads the contracts of
   * the league the view is given. Absent or false, as before.
   */
  readonly rookieDeals?: boolean;
  /**
   * The aging options the men's expected paths are read by (ADR-087 §12.11 M2; the module's note, "The
   * aging it foresees"). Absent or empty, today's rules.
   */
  readonly aging?: AgingOptions;
  /**
   * Weigh the games each man is expected to be fit for (`AheadDurability`; the module's note, "The games
   * he is fit for"). The record sight reads the injury records of the league the view is given. Absent,
   * every man is judged healthy, as before.
   */
  readonly durability?: AheadDurability;
  /** Weigh each man's character by the team's GM's tolerances (`AheadCharacter`; the module's note, "Who he is"). Absent, nobody's counts, as before. */
  readonly character?: AheadCharacter;
}

/** The view's options from a config's switches (`aheadSeasons`, `aheadRookieDeals`, `aheadAging`, `aheadDurability`, `aheadCharacter`); none set, none. */
export function aheadOptionsOf(config: {
  readonly aheadSeasons?: boolean; readonly aheadRookieDeals?: boolean; readonly aheadAging?: AgingOptions; readonly aheadDurability?: AheadDurability;
  readonly aheadCharacter?: AheadCharacter;
}): AheadOptions {
  return {
    ...(config.aheadSeasons === true ? { seasons: true } : {}),
    ...(config.aheadRookieDeals === true ? { rookieDeals: true } : {}),
    ...(config.aheadAging && Object.keys(config.aheadAging).length > 0 ? { aging: config.aheadAging } : {}),
    ...(config.aheadDurability ? { durability: config.aheadDurability } : {}),
    ...(config.aheadCharacter ? { character: config.aheadCharacter } : {}),
  };
}

/**
 * The seasons his live rookie deal has left from the season a decision on `at` is for, that one
 * included (`decisionSeason`); 0 when he is on no rookie deal (drafted or undrafted, kind "ROOKIE").
 */
export function rookieYearsLeft(contracts: readonly PlayerContract[] | undefined, p: PlayerState, at: CalendarStamp): number {
  const season = decisionSeason(at);
  const id = String(p.bio.id);
  const left = (c: PlayerContract) => c.years.filter((y) => y.season >= season && y.voidYear !== true).length;
  let most = 0;
  if (contracts === undefined) return most;
  for (const i of dealsOf(contracts, id)) {
    const c = contracts[i]!;
    if (c.kind === "ROOKIE" && !c.ended) most = Math.max(most, left(c));
  }
  return most;
}

/** What a team sees of a man ahead. */
export interface AheadView {
  /** The day and the league the view reads from now on: each step that reads it sets them first. Unset, every man reads as today. */
  setToday(ctx: AheadContext | undefined): void;
  /** Is he judged ahead: a growth record, and not a prospect. */
  judgesAhead(p: PlayerState): boolean;
  /** The rating `team` judges him on: today's plus his expected change over the team's years, as its GM sees it. No team: the truth over the middle years. */
  rate(team: TeamId | undefined, p: PlayerState): number;
  /** ADR-105 §8: is he off the list of `team`'s GM (`AheadCharacter`)? Nobody is without `AheadOptions.character`, or in a view that does not say. */
  offList?(team: TeamId, p: PlayerState): boolean;
  /** `rate` for one team. */
  forTeam(team: TeamId | undefined): Rate;
  /** What to add to `rate(team, p)` to read his expected rating across a deal of `years` instead (§4.1; three at most). */
  dealShift(team: TeamId | undefined, p: PlayerState, years: number): number;
  /** His age for the cap's age rules: for a man judged ahead, the age his expected change (as the team's GM sees it) matches; otherwise `legacyRuleAge`. */
  ruleAge(team: TeamId | undefined, p: PlayerState): number;
  /** `valuePlayer`'s step-13 reading for `team`, or undefined for a man not judged ahead. */
  value(team: TeamId | undefined, p: PlayerState): ValueAhead | undefined;
  /**
   * The seat pieces (ADR-085 step 14, `seatFuture.ts`): his expected change `k` years ahead (1 to 3), as
   * `team`'s GM sees it (the truth plus his misjudged pace), whatever the seasons view. 0 for a man not judged ahead.
   */
  changeAt(team: TeamId | undefined, p: PlayerState, k: number): number;
  /**
   * The GM's doubt about that change, sd in points: "view", his own error and the season's luck; "wide",
   * those and the league's spread of true change among the men on rosters within a year of his age.
   */
  doubtAt(team: TeamId | undefined, p: PlayerState, k: number, mode: SeatDoubt): number;
  /** The years `team` looks ahead by its direction (its starters' years); no team or no direction yet, the middle. */
  yearsAhead(team: TeamId | undefined): number;
  /**
   * ADR-095 §3.3 (trades, step 7): under the growth curve (ADR-087 §12.13), how far a man's own hidden
   * curve's expected change `k` years ahead (1 to 3) lies from the typical man's, which `changeAt`
   * reads. The trade market's traditional GM reads a share of it (`styleRead`). 0 under today's
   * growth, which every reader already reads as his own, and for a man not judged ahead.
   */
  curveGapAt?(p: PlayerState, k: number): number;
}

/**
 * The season's own luck at a man's yearly change, sd in points a year, for the seat's doubt (measured by
 * the aging thread 2026-11-06, growth only, made-up players; `AHEAD.errorAt25`'s note).
 */
const SEASON_LUCK = 0.29;

/** The season whose roster a decision on this day is for: the offseason's decisions are for the next one. */
export function decisionSeason(at: CalendarStamp): number {
  return CALENDAR_PHASE_ORDER.indexOf(at.phase) >= CALENDAR_PHASE_ORDER.indexOf("OFF_EVAL") ? at.season + 1 : at.season;
}

/** A day's week, counted from season 0's camp as the development walk counts weeks (a phase with no weeks takes one). */
function weekIndex(at: Pick<CalendarStamp, "season" | "phase" | "week">, rules: LeagueRules): number {
  let n = at.season * yearWeeks(rules);
  for (const phase of CALENDAR_PHASE_ORDER) {
    if (phase === at.phase) break;
    n += phaseWeeks(phase, rules);
  }
  return n + Math.max(1, Math.min(at.week, phaseWeeks(at.phase, rules))) - 1;
}

/**
 * The seasons view's points (`AheadOptions.seasons`): the weeks the development walk takes from `at`
 * (its own week included) to the middle week of the regular season the decision on that day is for,
 * and to the middles of the two after it. 0 or less for a middle already past.
 */
export function seasonMarks(at: CalendarStamp, rules: LeagueRules = DEFAULT_LEAGUE_RULES): number[] {
  const d = decisionSeason(at);
  const middle = Math.max(1, Math.ceil(phaseWeeks("REGULAR_SEASON", rules) / 2));
  const today = weekIndex(at, rules);
  return [0, 1, 2].map((k) => weekIndex({ season: d + k, phase: "REGULAR_SEASON", week: middle }, rules) - today + 1);
}

/**
 * The stretch of the year a GM's guess holds for (owner's answer 3): from the new league year to the
 * end of camp (cut-down day), from there to right after the last games before the trade deadline (the
 * first day of the deadline's week), and from there to the next league year.
 */
export function outlookPeriod(at: CalendarStamp, rules: LeagueRules = DEFAULT_LEAGUE_RULES): string {
  const i = CALENDAR_PHASE_ORDER.indexOf(at.phase);
  if (i >= CALENDAR_PHASE_ORDER.indexOf("OFF_RESET_FA")) return `${at.season + 1}/A`;
  if (i >= CALENDAR_PHASE_ORDER.indexOf("PLAYOFFS")) return `${at.season}/C`;
  const cut = rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!;
  const td = rules.tradeDeadline;
  const stamp = (s: { phase: string; week: number; day: number }) => ({ season: at.season, phase: s.phase as CalendarStamp["phase"], week: s.week, day: s.day });
  if (compareStamps(at, stamp(cut)) < 0) return `${at.season}/A`;
  if (compareStamps(at, stamp({ phase: td.phase, week: td.week, day: 1 })) < 0) return `${at.season}/B`;
  return `${at.season}/C`;
}

/** A team's GM, if one is seated. */
export function gmOf(team: TeamId, staff: readonly StaffState[] | undefined): StaffState | undefined {
  return staff?.find((s) => s.role === "GM" && s.teamId === team && s.retiredAfter === undefined);
}

/**
 * Who judges players for a team's contract calls (owner's answer 1a): its GM's talent evaluation; with
 * no GM seated, its head coach's (as before step 13); with neither, 50.
 */
export function gmEvaluation(team: TeamId, people: Pick<LeaguePeople, "staff">): number {
  const gm = gmOf(team, people.staff);
  if (gm) return rating(gm.attributes, "talentEvaluation");
  const hc = people.staff?.find((s) => s.teamId === team && s.role === "HEAD_COACH" && s.retiredAfter === undefined);
  return hc?.attributes["talentEvaluation"] ?? 50;
}

/** A GM's outlook skill: Forecasting and Talent Evaluation half and half, as the meeting's growth read (ADR-081). */
export function outlookSkill(gm: Pick<StaffState, "attributes">): number {
  return 0.5 * rating(gm.attributes, "forecasting") + 0.5 * rating(gm.attributes, "talentEvaluation");
}

/** The sd of a GM's error at a man's yearly change, by outlook skill (`AHEAD.errorAt25`, `errorAt85`). */
export function outlookError(skill: number): number {
  const s = Math.max(0, Math.min(100, skill));
  return Math.max(0, AHEAD.errorAt25 + (s - 25) * (AHEAD.errorAt85 - AHEAD.errorAt25) / 60);
}

function normal(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * The men who start for their teams today: the best by today's rating at each position, as many as
 * the position starts (at least one). Free agents start for nobody.
 */
function startersOf(people: AheadContext["people"], rate: Rate): Set<string> {
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const out = new Set<string>();
  for (const t of people.teams) {
    const at = new Map<string, PlayerState[]>();
    for (const id of t.roster) {
      const p = byId.get(String(id));
      if (p) (at.get(p.bio.position) ?? at.set(p.bio.position, []).get(p.bio.position)!).push(p);
    }
    for (const [pos, men] of at) {
      men.sort((a, b) => rate(b) - rate(a));
      for (const p of men.slice(0, Math.max(1, STARTERS[pos as keyof typeof STARTERS]))) out.add(String(p.bio.id));
    }
  }
  return out;
}

const mean = (xs: readonly number[], n: number): number => {
  let s = 0;
  for (let i = 0; i < n; i++) s += xs[i] ?? xs[xs.length - 1] ?? 0;
  return n > 0 ? s / n : 0;
};

/** A team as the view reads it: its direction, its roster, and its men's ratings today at each position, best first. */
interface TeamRead {
  readonly direction: TeamDirection | undefined;
  readonly roster: ReadonlySet<string>;
  readonly ratingsAt: ReadonlyMap<string, readonly number[]>;
}

/**
 * The view over a base rating (today's). Each step that reads it sets the day and the league first
 * (`setToday`). One expected path per man and decision season (a walk of three years, kept), one GM
 * error per GM, man and stretch of the year. A season's walk keeps one view (`runSeason`), so the
 * league year and the draft's cut-down judge a man alike. A path is read on the first day the walk
 * judges him for a season, so a run saved in the regular season, or between walks, carries on
 * exactly; one saved part-way through the offseason reads it again from the day it carries on.
 * With `options.seasons`, the walk runs week by week from that first day to the last of the seasons'
 * points, and a later day reads the change from its own week to each point. With `options.aging`, every
 * walk is read by those aging options. With `options.durability`, each man's expected shares of games
 * are kept per decision season and role, and the league's mean shares per decision season.
 */
export function aheadView(base: Rate, options: AheadOptions = {}): AheadView {
  let now: AheadContext | undefined;
  const bySeasons = options.seasons === true;
  const byRookieDeals = options.rookieDeals === true;
  const aging: AgingOptions = options.aging ?? {};
  const durability = options.durability;
  const paths = new Map<string, readonly number[]>();
  const curves = new Map<string, { readonly from: number; readonly change: readonly number[] }>();
  const shares = new Map<string, readonly number[]>();
  const pooled = new Map<number, number>();
  const hurt = new Map<string, number>();
  const meanShares = new Map<number, { readonly starter: number; readonly backup: number }>();
  const errors = new Map<string, number>();
  const kept = new Map<string, number>();
  const starters = new WeakMap<object, Set<string>>();
  const teamReads = new WeakMap<object, Map<string, TeamRead>>();
  const gms = new WeakMap<object, Map<string, StaffState>>();
  const lines = new Map<number, { a: number; b: number } | null>();
  let periodAt: { key: string; period: string } | undefined;

  const judgesAhead = (p: PlayerState) => p.attributes.development !== undefined && p.bio.draft !== "PROSPECT";
  const startersNow = (ctx: AheadContext) => {
    let s = starters.get(ctx.people.teams);
    if (!s) { s = startersOf(ctx.people, base); starters.set(ctx.people.teams, s); }
    return s;
  };
  const teamRead = (ctx: AheadContext, team: TeamId): TeamRead | undefined => {
    let m = teamReads.get(ctx.people.teams);
    if (!m) {
      const byId = new Map(ctx.people.players.map((p) => [String(p.bio.id), p]));
      m = new Map(ctx.people.teams.map((t) => {
        const ratingsAt = new Map<string, number[]>();
        for (const id of t.roster) {
          const p = byId.get(String(id));
          if (p) (ratingsAt.get(p.bio.position) ?? ratingsAt.set(p.bio.position, []).get(p.bio.position)!).push(base(p));
        }
        for (const xs of ratingsAt.values()) xs.sort((a, b) => b - a);
        return [String(t.id), { direction: t.direction, roster: new Set(t.roster.map(String)), ratingsAt }];
      }));
      teamReads.set(ctx.people.teams, m);
    }
    return m.get(String(team));
  };
  /** Would a man not on the team start for it today: fewer of its men at his position rated above him than it starts (at least one). */
  const wouldStart = (t: TeamRead, p: PlayerState): boolean => {
    const r = base(p);
    const above = (t.ratingsAt.get(p.bio.position) ?? []).filter((x) => x > r).length;
    return above < Math.max(1, STARTERS[p.bio.position]);
  };
  const gmNow = (ctx: AheadContext, team: TeamId): StaffState | undefined => {
    const staff = ctx.people.staff;
    if (!staff) return undefined;
    let m = gms.get(staff);
    if (!m) {
      m = new Map();
      for (const s of staff) if (s.role === "GM" && s.teamId !== undefined && s.retiredAfter === undefined) m.set(String(s.teamId), s);
      gms.set(staff, m);
    }
    return m.get(String(team));
  };
  const periodNow = (ctx: AheadContext): string => {
    const key = `${ctx.at.season}/${ctx.at.phase}/${ctx.at.week}/${ctx.at.day}`;
    if (periodAt?.key !== key) periodAt = { key, period: outlookPeriod(ctx.at, ctx.rules) };
    return periodAt.period;
  };
  /** His expected change at the end of each of the next three years (truth), kept for the decision season. */
  const pathOf = (p: PlayerState, ctx: AheadContext): readonly number[] => {
    const key = `${String(p.bio.id)}|${decisionSeason(ctx.at)}`;
    let path = paths.get(key);
    if (path === undefined) {
      path = expectedOverallPath(p, { at: ctx.at, starter: startersNow(ctx).has(String(p.bio.id)), years: AHEAD.most, ...(ctx.rules ? { rules: ctx.rules } : {}), ...aging });
      paths.set(key, path);
    }
    return path;
  };
  /** Under the growth curve: the same on his own hidden curve (the walk told his level and timing), for `curveGapAt`. */
  const ownPaths = new Map<string, readonly number[]>();
  const ownPathOf = (p: PlayerState, ctx: AheadContext): readonly number[] => {
    const key = `${String(p.bio.id)}|${decisionSeason(ctx.at)}`;
    let path = ownPaths.get(key);
    if (path === undefined) {
      path = expectedOverallPath(p, {
        at: ctx.at, starter: startersNow(ctx).has(String(p.bio.id)), years: AHEAD.most, ...(ctx.rules ? { rules: ctx.rules } : {}), ...aging, truth: true,
      });
      ownPaths.set(key, path);
    }
    return path;
  };
  /**
   * The seasons view: his expected change (truth) from today to each of the seasons' points
   * (`seasonMarks`; 0 for a point already past) and the years from today to each, from one weekly walk
   * per man and decision season, from the first day asked.
   */
  const seasonPathOf = (p: PlayerState, ctx: AheadContext): { readonly path: readonly number[]; readonly years: readonly number[] } => {
    const rules = ctx.rules ?? DEFAULT_LEAGUE_RULES;
    const marks = seasonMarks(ctx.at, rules);
    const today = weekIndex(ctx.at, rules);
    const key = `${String(p.bio.id)}|${decisionSeason(ctx.at)}`;
    let curve = curves.get(key);
    if (curve === undefined || today < curve.from || today - curve.from + marks[2]! > curve.change.length) {
      const weeks = Math.max(0, marks[2]!);
      curve = {
        from: today,
        change: expectedOverallAt(p, { at: ctx.at, starter: startersNow(ctx).has(String(p.bio.id)), ...(ctx.rules ? { rules: ctx.rules } : {}), ...aging }, Array.from({ length: weeks }, (_, i) => i + 1)),
      };
      curves.set(key, curve);
    }
    const { change, from } = curve;
    const after = (weeks: number): number => (weeks <= 0 ? 0 : change[Math.min(weeks, change.length) - 1] ?? 0);
    const done = after(today - from);
    return {
      path: marks.map((m) => (m > 0 ? after(today - from + m) - done : 0)),
      years: marks.map((m) => Math.max(0, m) / yearWeeks(rules)),
    };
  };
  /** The team's GM's error at his yearly change (0 with no GM seated or no team). */
  const errorOf = (team: TeamId | undefined, p: PlayerState, ctx: AheadContext): number => {
    if (team === undefined) return 0;
    const gm = gmNow(ctx, team);
    if (!gm) return 0;
    const period = periodNow(ctx);
    const key = `${String(gm.id)}|${String(p.bio.id)}|${period}`;
    let e = errors.get(key);
    if (e === undefined) {
      // Drawn from the GM himself (made from the run's dice, ADR-081 G1), so the same guess holds all
      // through its stretch of the year, across the turn of the calendar season: a part that stays with
      // the GM and the man, and a part for the stretch.
      const seed = `outlook/${String(gm.id)}/${JSON.stringify(gm.attributes)}`;
      const own = `${String(gm.id)}|${String(p.bio.id)}`;
      let z = kept.get(own);
      if (z === undefined) {
        const rng = createRng(seed, `kept/${String(p.bio.id)}`);
        z = normal(rng.next(), rng.next());
        kept.set(own, z);
      }
      const rng = createRng(seed, `${period}/${String(p.bio.id)}`);
      const fresh = normal(rng.next(), rng.next());
      e = outlookError(outlookSkill(gm)) * (Math.sqrt(AHEAD.errorKeep) * z + Math.sqrt(1 - AHEAD.errorKeep) * fresh);
      errors.set(key, e);
    }
    return e;
  };
  /**
   * Years ahead `team` judges him on: its starters' years, a year more for a backup: a man on its roster
   * who does not start, or a newcomer who would not start for it today. No team (his own view of his
   * worth): the middle years, a year more for a man on a roster who does not start. With
   * `options.rookieDeals`, a man on his rookie deal is judged over the seasons it has left when that is
   * longer (three at most). With it, whether he is judged as a backup (durability reads his role's share).
   */
  const roleFor = (team: TeamId | undefined, p: PlayerState, ctx: AheadContext): { readonly years: number; readonly backup: boolean } => {
    const t = team === undefined ? undefined : teamRead(ctx, team);
    const own = t?.direction !== undefined ? AHEAD.years[t.direction] : AHEAD.noDirection;
    const id = String(p.bio.id);
    const backup = team === undefined ? p.teamId !== undefined && !startersNow(ctx).has(id)
      : t === undefined ? false
      : t.roster.has(id) ? !startersNow(ctx).has(id)
      : !wouldStart(t, p);
    const usual = Math.min(AHEAD.most, own + (backup ? AHEAD.backupExtra : 0));
    const years = byRookieDeals ? Math.max(usual, Math.min(AHEAD.most, rookieYearsLeft(ctx.people.contracts, p, ctx.at))) : usual;
    return { years, backup };
  };
  const yearsFor = (team: TeamId | undefined, p: PlayerState, ctx: AheadContext): number => roleFor(team, p, ctx).years;
  /** His expected change averaged over the next `years`, as `team`'s GM sees it: the truth plus a misjudged pace. */
  const changeOver = (team: TeamId | undefined, p: PlayerState, years: number, ctx: AheadContext): number => {
    const n = Math.max(1, Math.min(AHEAD.most, Math.round(years)));
    if (bySeasons) {
      const s = seasonPathOf(p, ctx);
      return mean(s.path, n) + errorOf(team, p, ctx) * mean(s.years, n);
    }
    return mean(pathOf(p, ctx), n) + errorOf(team, p, ctx) * (n + 1) / 2;
  };
  /**
   * The league's pooled O/E (the record read's center) over every man's seasons played before the
   * decision season, kept for it.
   */
  const pooledOf = (ctx: AheadContext): number => {
    const season = decisionSeason(ctx.at);
    let r = pooled.get(season);
    if (r === undefined) {
      let o = 0, e = 0;
      for (const his of Object.values(ctx.people.playerMemory?.injuryRecord ?? {})) {
        for (const [s, [so, se]] of Object.entries(his)) if (Number(s) < season) { o += so; e += se; }
      }
      r = e > 0 && o > 0 ? o / e : 1;
      pooled.set(season, r);
    }
    return r;
  };
  /**
   * His proneness as a GM reads his record: (O + k r) / (E + k) against the pool's r, over his seasons
   * played before the decision season (a season under way counts once it is over; until then his
   * injury today speaks for it); 1 with none.
   */
  const recordFactorOf = (p: PlayerState, ctx: AheadContext): number => {
    const id = String(p.bio.id);
    const memory = ctx.people.playerMemory;
    const before = decisionSeason(ctx.at);
    const seasons = Object.keys(memory?.injuryRecord?.[id] ?? {}).map(Number).filter((s) => s < before);
    const { o, e } = injuryRecordRead(memory, id, seasons);
    const r = pooledOf(ctx);
    const k = DURABILITY_READ.weight;
    return (o + k * r) / (e + k) / r;
  };
  /** Is today cut-down day (the rules' own), when the record sight leaves a man's injury today out. */
  const cutdownDay = (ctx: AheadContext): boolean => {
    const cut = (ctx.rules ?? DEFAULT_LEAGUE_RULES).cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!;
    return compareStamps(ctx.at, { season: ctx.at.season, phase: cut.phase as CalendarStamp["phase"], week: cut.week, day: cut.day }) === 0;
  };
  /** The record sight's first-year share for a man hurt today, as he stands (kept for the day). */
  const hurtShareOf = (p: PlayerState, backup: boolean, ctx: AheadContext): number => {
    const injury = p.condition.injury!;
    const key = `${String(p.bio.id)}|${ctx.at.season}/${ctx.at.phase}/${ctx.at.week}/${ctx.at.day}|${backup ? "b" : "s"}|${injury.weeksRemaining}|${injury.playable ? 1 : 0}`;
    let a = hurt.get(key);
    if (a === undefined) {
      a = expectedAvailability(p, {
        at: ctx.at, starter: !backup, injuryRisk: "spot", riskFactor: recordFactorOf(p, ctx),
        ...(ctx.rules ? { rules: ctx.rules } : {}),
      }).shareAvailable;
      hurt.set(key, a);
    }
    return a;
  };
  /**
   * Durability (`AheadDurability`): his expected share of games in each of the next three regular
   * seasons as a starter or a backup, walked fit and spot-neutral (`expectedAvailability`), kept for the
   * decision season. The first is the season the decision is for, from today; the others from their
   * camps, at his age then and today's durability.
   */
  const sharesOf = (p: PlayerState, backup: boolean, ctx: AheadContext): readonly number[] => {
    const season = decisionSeason(ctx.at);
    const key = `${String(p.bio.id)}|${season}|${backup ? "b" : "s"}`;
    let out = shares.get(key);
    if (out === undefined) {
      const options = {
        starter: !backup, injuryRisk: "spot" as const,
        ...(ctx.rules ? { rules: ctx.rules } : {}),
        ...(durability?.durabilityPerPoint !== undefined ? { durabilityPerPoint: durability.durabilityPerPoint } : {}),
        ...(durability?.sight === "record" ? { riskFactor: recordFactorOf(p, ctx) } : {}),
      };
      // His age in the decision season: a year older once the offseason has begun (the walk itself
      // ages him entering camp from an offseason day).
      const ageThen = p.bio.age + (CALENDAR_PHASE_ORDER.indexOf(ctx.at.phase) >= OFF_EVAL_INDEX ? 1 : 0);
      out = Array.from({ length: AHEAD.most }, (_, k) => k === 0
        ? expectedAvailability(fitAt(p, p.bio.age), { ...options, at: ctx.at }).shareAvailable
        : expectedAvailability(fitAt(p, ageThen + k), { ...options, at: { season: season + k, phase: "TRAINING_CAMP", week: 1, day: 1 } }).shareAvailable);
      shares.set(key, out);
    }
    return out;
  };
  /** The league's mean share for each role in the decision season: every man judged ahead on a roster, in his own role. */
  const meanShareOf = (ctx: AheadContext): { readonly starter: number; readonly backup: number } => {
    const season = decisionSeason(ctx.at);
    let m = meanShares.get(season);
    if (m === undefined) {
      const byId = new Map(ctx.people.players.map((p) => [String(p.bio.id), p]));
      const on = startersNow(ctx);
      let sn = 0, ss = 0, bn = 0, bs = 0;
      for (const t of ctx.people.teams) for (const id of t.roster) {
        const p = byId.get(String(id));
        if (!p || !judgesAhead(p)) continue;
        const backup = !on.has(String(id));
        const a = sharesOf(p, backup, ctx)[0]!;
        if (backup) { bn++; bs += a; } else { sn++; ss += a; }
      }
      m = { starter: sn > 0 ? ss / sn : 1, backup: bn > 0 ? bs / bn : 1 };
      meanShares.set(season, m);
    }
    return m;
  };
  /** His share of games over the team's years against the league's mean for his role: 1 for the league's typical man. */
  const durabilityOf = (p: PlayerState, role: { readonly years: number; readonly backup: boolean }, ctx: AheadContext): number => {
    const mean = meanShareOf(ctx)[role.backup ? "backup" : "starter"];
    const own = sharesOf(p, role.backup, ctx);
    const n = Math.max(1, Math.min(AHEAD.most, Math.round(role.years)));
    // The record sight counts his injury today in the first season, but not on cut-down day (real teams put him on IR).
    const today = durability?.sight === "record" && p.condition.injury !== undefined && !cutdownDay(ctx) ? hurtShareOf(p, role.backup, ctx) : own[0]!;
    let s = today;
    for (let k = 1; k < n; k++) s += own[k]!;
    return mean > 0 ? s / n / mean : 1;
  };
  const spreads = new Map<string, number>();
  const truthPaths = new Map<string, readonly number[]>();
  /**
   * The seat's "wide" doubt: his true expected change a year, two and three years ahead (under the growth
   * curve his own curve, `truth`; today's growth reads the same path as `pathOf`), kept for the decision season.
   */
  const truthPathOf = (q: PlayerState, ctx: AheadContext): readonly number[] => {
    const key = `${String(q.bio.id)}|${decisionSeason(ctx.at)}`;
    let path = truthPaths.get(key);
    if (path === undefined) {
      path = expectedOverallPath(q, { at: ctx.at, starter: startersNow(ctx).has(String(q.bio.id)), years: AHEAD.most, ...(ctx.rules ? { rules: ctx.rules } : {}), ...aging, truth: true });
      truthPaths.set(key, path);
    }
    return path;
  };
  /** The sd of the true expected change `n` years ahead among the men on rosters within a year of `age`, kept for the decision season. */
  const spreadOf = (age: number, n: number, ctx: AheadContext): number => {
    const key = `${decisionSeason(ctx.at)}|${age}|${n}`;
    let s = spreads.get(key);
    if (s === undefined) {
      const byId = new Map(ctx.people.players.map((q) => [String(q.bio.id), q]));
      let c = 0, sx = 0, sxx = 0;
      for (const t of ctx.people.teams) for (const id of t.roster) {
        const q = byId.get(String(id));
        if (!q || !judgesAhead(q) || Math.abs(q.bio.age - age) > 1) continue;
        const x = truthPathOf(q, ctx)[n - 1] ?? 0;
        c++; sx += x; sxx += x * x;
      }
      s = c >= 2 ? Math.sqrt(Math.max(0, (sxx - (sx * sx) / c) / (c - 1))) : 0;
      spreads.set(key, s);
    }
    return s;
  };
  /** The league's line of three-year change against age (ages `fitAges`), for the decision season. */
  const lineOf = (ctx: AheadContext): { a: number; b: number } | null => {
    const season = decisionSeason(ctx.at);
    if (lines.has(season)) return lines.get(season)!;
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of ctx.people.players) {
      if (!judgesAhead(p) || p.bio.age < AHEAD.fitAges[0] || p.bio.age > AHEAD.fitAges[1]) continue;
      const y = mean(bySeasons ? seasonPathOf(p, ctx).path : pathOf(p, ctx), AHEAD.most);
      n++; sx += p.bio.age; sy += y; sxx += p.bio.age * p.bio.age; sxy += p.bio.age * y;
    }
    const d = n * sxx - sx * sx;
    const b = d > 0 ? (n * sxy - sx * sy) / d : 0;
    const line = n >= AHEAD.fitLeast && b < -0.05 ? { a: (sy - b * sx) / n, b } : null;
    lines.set(season, line);
    return line;
  };

  const character = options.character;
  /** Is his character weighed: a man of the league, by a team, on a day the view has. */
  const weighed = (team: TeamId | undefined, p: PlayerState): team is TeamId => character !== undefined && now !== undefined && team !== undefined && p.bio.draft !== "PROSPECT";

  /** How `team` judges him before any rehab rift or retirement watch: his grade today, his change over its years, and with a GM who reads durability the games he is expected to play. */
  const judge = (team: TeamId | undefined, p: PlayerState): number => {
    const today = base(p);
    if (!now || !judgesAhead(p)) return today;
    if (!durability) return today + changeOver(team, p, yearsFor(team, p, now), now);
    const role = roleFor(team, p, now);
    const judged = today + changeOver(team, p, role.years, now);
    // His points over the replacement grade count for the games he is expected to play.
    return judged - (1 - durabilityOf(p, role, now)) * Math.max(0, judged - REPLACEMENT_GRADE);
  };

  /** `judge`, with what a rehab rift or a retirement watch takes off. */
  const committedRead = (team: TeamId | undefined, p: PlayerState): number => {
    const judged = judge(team, p);
    const memory = now?.people.playerMemory?.personality;
    if (!now || (memory?.rifts === undefined && memory?.watches === undefined)) return judged;
    const id = String(p.bio.id);
    // ADR-105 §6: a man it had a rehab rift with this season or last is read lower, his points over the replacement
    // grade counting for a few weeks fewer (no man has a rift with the switch off).
    const rift = team !== undefined && holdsRift(memory, id, String(team), decisionSeason(now.at))
      ? riftShare(gmNow(now, team), (now.rules ?? DEFAULT_LEAGUE_RULES).weeksPerSeason) : 0;
    // ADR-105 §7: and so is a man thinking about retiring, by the share of such men who go, but by a team that talked
    // to him (nobody is with the switch off).
    const less = Math.min(1, rift + leavingShare(memory, id, team === undefined ? undefined : String(team)));
    return less === 0 ? judged : judged - less * Math.max(0, judged - REPLACEMENT_GRADE);
  };

  const view: AheadView = {
    setToday(ctx) {
      now = ctx;
    },
    judgesAhead,
    rate(team, p) {
      const read = committedRead(team, p);
      if (!weighed(team, p)) return read;
      // ADR-105 §8: past a line of its GM's tolerances he is marked down (nobody is with the switch off).
      const mark = character!.mark(team, p, now!);
      return mark === 0 ? read : read - mark;
    },
    offList(team, p) {
      return weighed(team, p) && character!.offList(team, p, now!);
    },
    forTeam(team) {
      return (p) => view.rate(team, p);
    },
    dealShift(team, p, years) {
      if (!now || !judgesAhead(p)) return 0;
      return changeOver(team, p, years, now) - changeOver(team, p, yearsFor(team, p, now), now);
    },
    ruleAge(team, p) {
      if (!now || !judgesAhead(p)) return legacyRuleAge(p.bio.age, p.bio.position);
      const line = lineOf(now);
      if (!line) return p.bio.age;
      return Math.max(18, Math.min(45, (changeOver(team, p, AHEAD.most, now) - line.a) / line.b));
    },
    value(team, p) {
      if (!now || !judgesAhead(p)) return undefined;
      return { ruleAge: view.ruleAge(team, p), shift: (years) => view.dealShift(team, p, years) };
    },
    changeAt(team, p, k) {
      if (!now || !judgesAhead(p)) return 0;
      const n = Math.max(1, Math.min(AHEAD.most, Math.round(k)));
      return (pathOf(p, now)[n - 1] ?? 0) + errorOf(team, p, now) * n;
    },
    curveGapAt(p, k) {
      if (!now || !judgesAhead(p) || aging.growth !== "curve") return 0;
      const n = Math.max(1, Math.min(AHEAD.most, Math.round(k)));
      return (ownPathOf(p, now)[n - 1] ?? 0) - (pathOf(p, now)[n - 1] ?? 0);
    },
    doubtAt(team, p, k, mode) {
      if (!now || !judgesAhead(p)) return 0;
      const n = Math.max(1, Math.min(AHEAD.most, Math.round(k)));
      const luck = SEASON_LUCK * SEASON_LUCK * n;
      const gm = team === undefined ? undefined : gmNow(now, team);
      const e = gm ? outlookError(outlookSkill(gm)) : 0;
      const own = (n * e) ** 2 + luck;
      if (mode === "wide") { const s = spreadOf(p.bio.age, n, now); return Math.sqrt(s * s + own); }
      return Math.sqrt(own);
    },
    yearsAhead(team) {
      if (!now || team === undefined) return AHEAD.noDirection;
      const t = teamRead(now, team);
      return t?.direction !== undefined ? AHEAD.years[t.direction] : AHEAD.noDirection;
    },
  };
  return view;
}
