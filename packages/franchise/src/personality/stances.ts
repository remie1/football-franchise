/**
 * ADR-105 §3, §4 and §4.1 (build step 2): camp stances, holdouts and hold-ins, and holdouts that go on into the
 * season, in the season's walk with `personalitySteps({ holdouts: true })`. A day step after the weekly mood step, so
 * it reads the week's moods:
 *
 *   camp's reporting day   training camp week 1 day 1, after the league year's camp extensions: each man on a
 *                          team's roster, not out hurt, under a deal for the season he has played under that
 *                          a new deal could replace (a rookie deal once his third season is done), or under a
 *                          tag (though a tagged man is not extended before the season is over), weighs
 *                          a stance (`campStanceChance`): his money grievance (the weekly money score, or
 *                          the gap between his pay and his worth, what his position pays men of his talent,
 *                          if larger; heavier in his deal's last year and the year before; a tagged man's at
 *                          least the tag's) times his leverage (his place in his position's talent, less off
 *                          its starting lineup, and his worth), his unhappiness and his volatility, less his
 *                          loyalty bond, all by what he stands to win: the raise in prospect (`stakeOf`), how
 *                          long ago he signed his deal himself (`signedShare`),
 *                          whether his own team would give him a deal or a raise at all, which its league year
 *                          has noted that morning, and how likely it is to talk before the first game, by last
 *                          season's record and its course (`tableChance`). Next to nobody gives up his summer
 *                          for next to nothing.
 *                          One who takes it holds in (reports, does not
 *                          practice) or holds out (stays away), weighing what staying away would cost him
 *                          (`holdoutChance`: camp's fines, a free agent's preseason pay, the bonus his team
 *                          may take back, and the accrued season, which a man short of four weighs most); a
 *                          tagged man stays away, as in the real league (no fines, nothing kept by
 *                          reporting). A holdout under contract loses the season's accrued credit
 *                          (`accruedLost`). Camp stances are public (`PLAYER_STANCE_TAKEN`).
 *   each week's end        of camp and the preseason: his team answers (GM, `STANCE_ANSWERED`, decided by its
 *                          computer staff until the game host has the screens, §13): once it comes to the table
 *                          (`tableChance`: sooner the more it won last season) it extends him at his price, or
 *                          raises this season's pay when it would start him but not buy his next years
 *                          (`raiseOffered`, `raiseWanted`), which the league year's step does earlier the same day
 *                          (`stanceExtensions`); else it shops him (`stanceShopChance`, with the trade market on, whose
 *                          list he is then on for less, `requests.ts` `onTheBlock`), or waits. Shopping stands.
 *                          A holdout's fines add up, and a man not extended may give in (`giveInChance`, rising
 *                          with the fines paid and as the first game nears). A president's taking the talks over
 *                          for his team is §10.2's (step 8).
 *   camp's last day        the Sunday before the first game, when camp's fines stop: a hold-in plays in the
 *                          first game (`FIRST_GAME`); a holdout still away weighs going on into the season
 *                          (`goOnChance`: the week's pay and the bonus each week away would cost him, and his place
 *                          on the field; a tagged man, no pay but no deal to win) or reports (`GAVE_IN`). Going
 *                          on, he is on his team's reserve list as a man who did not report (`didNotReport.ts`):
 *                          off the 53, unpaid.
 *   the season's week ends his team goes on answering as in camp, his price coming down as the weeks pass
 *                          (`seasonAsk`) and shopping him until the trade deadline; he may give in
 *                          (`seasonGiveInChance`, rising with what the season has cost him and as its middle nears).
 *                          Settled or given in, he practices a week and is back on the 53 at that week's end (the
 *                          players' week). A tagged man still away at the tenth week's end can no longer play this
 *                          season; after it, as after the season's last week, nobody answers or weighs anything.
 *   the season's end       the offseason's first day: a man still away ends his holdout (`SEASON_END`), his deal's
 *                          year served, and everyone still on the list is back on his team's roster.
 *   every day              a stance whose man has left his team ends: `TRADED`, `RELEASED`, `RETIRED`.
 *
 * A stance settled by a deal lifts his mood; one he lost (he gave in, played without a new deal, or sat out the
 * season for none) sours it and his loyalty bond, as a head coach he played under leaving does (the weekly step's
 * loyalty fade). The fines, the season's pay he gave up and any bonus his team takes back go on the end event, for the
 * news, never the cap. What a stance does to his weeks the players' steps read from the memory (`campStanceWeek`): a
 * holdout is away from his team (no practice growth or practice injuries; his own workouts), a hold-in is with it but
 * does not practice, and both are off the depth chart, so their backups take the camp snaps, a hold-in back on it on
 * camp's last day.
 *
 * Every draw is forked from the season seed by what it is for and whose it is, so a carried-on walk draws what
 * a straight one draws; what the step needs to carry on lives in `people.playerMemory.personality`, which a save
 * keeps. Sizes: `CAMP_STANCE`, `SEASON_HOLDOUT`.
 */
import {
  attrId, compareStamps, createRng, getAttr, playerId, teamId,
  type CalendarStamp, type FranchiseEvent, type LeagueRules, type NeedId, type PlayerContract, type PlayerState, type PlayerStance, type Position,
  type StaffState, type Team, type TeamDirection,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { isDay } from "../season/people.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { ageFactorAt, apyOf } from "../cap/value.js";
import { seasonsIn } from "../draft/cutdown.js";
import { STARTERS } from "../draft/board.js";
import { headCoachOf } from "../players/lineup.js";
import { readSheet } from "../players/sheet.js";
import { emptyMemory } from "../players/types.js";
import { tradeWindowOpen } from "../trades/window.js";
import { presidentOf } from "../cap/leaning.js";
import { hasTheTalks, notForTrade } from "../staff/hand.js";
import type { PersonalityMemory, StanceMemory } from "./memory.js";
import { didNotReport, placeDidNotReport, returnDidNotReport } from "./didNotReport.js";
import { loyaltyBond, lostCoachWeeks } from "./bond.js";
import { moneyScore } from "./needs.js";
import { CAMP_STANCE, SEASON_HOLDOUT, WEEKLY_MOOD } from "./rates.js";
import { stageWeight } from "./stage.js";
import { readBook, type Book } from "./book.js";
import { pastRecords } from "../staff/world.js";

export const STANCE_STREAM = "franchise:personality:stance";

const CAMP: readonly PlayerStance[] = ["HOLDOUT", "HOLD_IN"];
const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));
const logistic = (x: number): number => 1 / (1 + Math.exp(-x));
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

/** Camp's reporting day: the season's first (training camp week 1 day 1). */
export function isReportingDay(day: Pick<CalendarStamp, "phase" | "week" | "day">): boolean {
  return day.phase === "TRAINING_CAMP" && day.week === 1 && day.day === 1;
}

/** Camp's last day: the Sunday before the first game (the preseason's last week's last day), when camp's fines stop. */
export function isCampsLastDay(day: Pick<CalendarStamp, "phase" | "week" | "day">, rules: LeagueRules): boolean {
  return day.phase === "PRESEASON" && day.week === phaseWeeks("PRESEASON", rules) && day.day === DAYS_PER_WEEK;
}

/** Camp's weeks, from the reporting day to its last day (training camp and the preseason). */
export function campWeeks(rules: LeagueRules): number {
  return phaseWeeks("TRAINING_CAMP", rules) + phaseWeeks("PRESEASON", rules);
}

/** The camp week a day is in, 1 to `campWeeks`; 0 out of camp. */
function campWeekOf(day: Pick<CalendarStamp, "phase" | "week">, rules: LeagueRules): number {
  if (day.phase === "TRAINING_CAMP") return day.week;
  if (day.phase === "PRESEASON") return phaseWeeks("TRAINING_CAMP", rules) + day.week;
  return 0;
}

/** REPORTED (`CAMP_STANCE.finePerDay`): a day away from camp's fine in a league year, on a rookie deal or a veteran's. */
export function campFinePerDay(season: number, rookieDeal: boolean): number {
  const table = rookieDeal ? CAMP_STANCE.finePerDay.rookie : CAMP_STANCE.finePerDay.veteran;
  for (const [last, amount] of table) if (season <= last) return amount;
  return table[table.length - 1]![1];
}

/** REPORTED (`CAMP_STANCE.bonusBack`): the share of the year's bonus money a team may take back after `days` days away. */
export function bonusBackShare(days: number): number {
  const B = CAMP_STANCE.bonusBack;
  if (days <= B.freeDays) return 0;
  return Math.min(B.most, B.first + B.perDay * (days - B.freeDays - 1));
}

/**
 * REPORTED (`SEASON_HOLDOUT.bonusBack`): the share of the year's bonus money a team may take back from a man away
 * `campDays` days of camp and then `missed` weeks of the season: camp's, a quarter of the rest at the first game, and
 * a seventeenth more a week past the fourth, never more than all of it.
 */
export function seasonBonusBackShare(campDays: number, missed: number): number {
  const B = SEASON_HOLDOUT.bonusBack;
  const camp = bonusBackShare(campDays);
  if (missed <= 0) return camp;
  return Math.min(1, camp + B.firstGame * (1 - camp) + B.perWeek * Math.max(0, missed - B.freeWeeks));
}

/** The year's bonus money a team may take a share of: the season's signing and option bonus shares and its roster bonus. */
export function yearBonus(c: PlayerContract, season: number): number {
  const y = c.years.find((x) => x.season === season && x.voidYear !== true);
  return y === undefined ? 0 : y.signingBonusProration + (y.optionBonusProration ?? 0) + (y.rosterBonus ?? 0);
}

/** The deal's base salary in a season (0 when it has no such year). */
function baseIn(c: PlayerContract, season: number): number {
  return c.years.find((x) => x.season === season && x.voidYear !== true)?.baseSalary ?? 0;
}

/** Is his deal a tag's (franchise or transition)? */
export const isTagDeal = (c: PlayerContract): boolean => c.kind === "FRANCHISE_TAG" || c.kind === "TRANSITION_TAG";

/**
 * §3, §4: the chance he takes a camp stance on the reporting day (`CAMP_STANCE.take`). `grievance` is his money
 * grievance, weighted (0 and up); `leverage` his place in his position's talent, less off the starting lineup
 * and for a worth below the league's yardstick (0 to 1); `mood` -100 to 100; `bond` his loyalty bond, weighted;
 * `stake` what he stands to win (0 to 1, `stakeOf`), a share of the whole.
 */
export function campStanceChance(x: { grievance: number; leverage: number; mood: number; volatility: number; bond: number; stake: number }): number {
  const T = CAMP_STANCE.take;
  return clamp(x.stake, 0, 1) * logistic(T.base + T.grievance * x.grievance * x.leverage + T.mood * Math.max(0, -x.mood) / 100
    + T.volatility * (x.volatility - 50) / 50 - T.bond * Math.max(0, x.bond));
}

/** §3 (step 9): what a man stands to win by a stance, 0 to 1: the raise in prospect, his worth over what his deal pays him a year, against the league's yardstick for worth. */
export const stakeOf = (worth: number, pay: number, scale: number): number => clamp((worth - pay) / Math.max(1, scale), 0, 1);

/**
 * §3 (step 9, `CAMP_STANCE.take.signed`): how much of it counts on a deal he signed as a veteran, by the seasons he has
 * played under it: he agreed to it himself. All of it on a rookie deal, whose pay the draft set, and on a tag, which he
 * never asked for.
 */
export function signedShare(deal: Pick<PlayerContract, "kind" | "signedAt">, season: number): number {
  if (deal.kind === "ROOKIE" || deal.kind === "FRANCHISE_TAG" || deal.kind === "TRANSITION_TAG") return 1;
  return CAMP_STANCE.take.signed[Math.max(0, season - decisionSeason(deal.signedAt) - 1)] ?? 1;
}

/**
 * §4 (Q10 a): the chance a man not on a tag stays away rather than holds in (`CAMP_STANCE.holdout`). `costShare`
 * is what staying away all camp would cost him over his pay a year; `shortOfFreeAgency` whether he has fewer
 * accrued seasons than free agency needs.
 */
export function holdoutChance(x: { volatility: number; grievance: number; costShare: number; shortOfFreeAgency: boolean }): number {
  const H = CAMP_STANCE.holdout;
  return logistic(H.base + H.volatility * (x.volatility - 50) / 50 + H.grievance * x.grievance - H.cost * Math.max(0, x.costShare)
    - (x.shortOfFreeAgency ? H.accrued : 0));
}

/** §4: the chance he gives in this week, while his team waits (`CAMP_STANCE.giveIn`). `campGone` 0 to 1. */
export function giveInChance(x: { finesShare: number; campGone: number }): number {
  const G = CAMP_STANCE.giveIn;
  return logistic(G.base + G.fines * Math.max(0, x.finesShare) + G.near * clamp(x.campGone, 0, 1));
}

/** His team's limit at his price this week (`CAMP_STANCE.extend`): its value of him, a little more each week the stance has stood. */
export function stanceLimit(value: number, weeks: number): number {
  const E = CAMP_STANCE.extend;
  return value * (1 + Math.min(E.most, E.stretch * Math.max(0, weeks)));
}

/** His volatility, 1 to 99; the typical man's when he has no rating. */
export const volatilityOf = (p: PlayerState): number => getAttr(p.attributes.values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);

/** §4, `CAMP_STANCE.table`: the chance his team comes to the table in a week. `won`: its share of last season's games won (a half when unknown); `direction`: the course it has set. */
export function tableChance(x: { won: number; direction: TeamDirection | undefined }): number {
  const T = CAMP_STANCE.table;
  return logistic(T.base + T.record * (x.won - 0.5) + (x.direction === undefined ? 0 : T.course[x.direction]));
}

/** Each team's `tableChance` this season, by the record its people's careers keep of the last one. */
export function tableReader(staff: readonly StaffState[] | undefined, season: number): (team: Team) => number {
  const records = pastRecords(staff, season - 1, season);
  return (team) => tableChance({ won: records.get(String(team.id))?.get(season - 1)?.share ?? 0.5, direction: team.direction });
}

/** Does his team come to the table this week (the league year's step, each week's end)? `chance` is its `tableChance`. */
export const talksThisWeek = (seed: string, day: CalendarStamp, season: number, id: string, chance: number): boolean =>
  createRng(seed, `${STANCE_STREAM}/table/${season}/${day.phase}/${day.week}/${id}`).next() < chance;

/** §4, `CAMP_STANCE.raise`: the share of the gap between his ask and his pay a team offers a man it wants for this season alone, in the stance's `weeks`th week. */
export function raiseOffered(x: { weeks: number; leverage: number }): number {
  const R = CAMP_STANCE.raise;
  return clamp(R.from + R.step * x.weeks + R.importance * (x.leverage - 0.5), 0, 1);
}

/** §4, `CAMP_STANCE.raise`: the least share of that gap he takes for coming back to work, in the stance's `weeks`th week. */
export function raiseWanted(x: { weeks: number; volatility: number }): number {
  const R = CAMP_STANCE.raise;
  return clamp(R.want - R.ease * x.weeks + R.volatility * (x.volatility - 50) / 50, R.least, 1);
}

/** §4: the chance his team shops him this week rather than waits (`CAMP_STANCE.shop`). `importance` is his leverage, 0 to 1; `weeks` the weeks the stance has stood. */
export function stanceShopChance(x: { selling: boolean; rebuilding: boolean; importance: number; weeks: number }): number {
  const S = CAMP_STANCE.shop;
  return logistic(S.base + (x.selling ? S.selling : 0) + (x.rebuilding ? S.rebuild : 0) - S.importance * clamp(x.importance, 0, 1)
    + S.weeks * Math.max(0, x.weeks));
}

/**
 * §4.1: the chance a holdout still away on camp's last day goes on into the season (`SEASON_HOLDOUT.goOn`). `grievance`
 * is his money grievance, weighted (0 and up); `costShare` what the season's first weeks away would cost him over his
 * pay a year (a tagged man weighs none); `leverage` 0 to 1.
 */
export function goOnChance(x: { volatility: number; grievance: number; costShare: number; leverage: number; tagged: boolean }): number {
  const G = SEASON_HOLDOUT.goOn;
  return logistic(G.base + G.volatility * (x.volatility - 50) / 50 + G.grievance * x.grievance
    - (x.tagged ? G.tagged : G.cost * Math.max(0, x.costShare)) - G.place * (1 - clamp(x.leverage, 0, 1)));
}

/** §4.1: the chance a holdout gives in at a week's end of the season (`SEASON_HOLDOUT.giveIn`). `costShare` is what the season has cost him over his pay a year (a tagged man weighs none); `missed` its weeks he has missed. */
export function seasonGiveInChance(x: { costShare: number; missed: number }): number {
  const G = SEASON_HOLDOUT.giveIn;
  return logistic(G.base + G.cost * Math.max(0, x.costShare) + G.near * clamp(x.missed / SEASON_HOLDOUT.tagWeek, 0, 1));
}

/** §4.1: his price after `missed` weeks of the season without him (`SEASON_HOLDOUT.ask`): his ask, a little less for each. */
export function seasonAsk(ask: number, missed: number): number {
  const A = SEASON_HOLDOUT.ask;
  return ask * (1 - Math.min(A.most, A.perWeek * Math.max(0, missed)));
}

/** His live camp stance against his team, in camp or gone on into the season (absent: none, or one against a team he has left). */
export function campStanceOf(memory: PersonalityMemory | undefined, id: string, team: string | undefined): StanceMemory | undefined {
  const s = memory?.stances?.[id];
  return s !== undefined && team !== undefined && s.team === team && CAMP.includes(s.stance) ? s : undefined;
}

/**
 * What a live camp stance does to his week (§4), for the players' steps: a holdout is away from his team (`away`),
 * a hold-in is with it but does not practice; both are off the depth chart (`offChart`), so their backups take
 * the camp snaps, except a hold-in on camp's last day, whose chart is the first game's: he plays in it.
 */
export function campStanceWeek(
  memory: PersonalityMemory | undefined, id: string, team: string | undefined, day: CalendarStamp, rules: LeagueRules,
): { away: boolean; offChart: boolean } | undefined {
  const s = campStanceOf(memory, id, team);
  if (s === undefined) return undefined;
  const away = s.stance === "HOLDOUT";
  return { away, offChart: away || !isCampsLastDay(day, rules) };
}

/** The ids off the depth chart this week for a camp stance (`campStanceWeek`), of the men on these teams' rosters. */
export function offChartForStances(people: Pick<LeaguePeople, "teams" | "playerMemory">, day: CalendarStamp, rules: LeagueRules): ReadonlySet<string> | undefined {
  const stances = people.playerMemory?.personality?.stances;
  if (stances === undefined || Object.keys(stances).length === 0) return undefined;
  const out = new Set<string>();
  for (const team of people.teams) {
    for (const pid of team.roster) {
      const w = campStanceWeek(people.playerMemory?.personality, String(pid), String(team.id), day, rules);
      if (w?.offChart) out.add(String(pid));
    }
  }
  return out.size > 0 ? out : undefined;
}

/**
 * §3's worth: what his position pays men of his talent (the pay at his place in its talent, among the men with
 * live deals), less with age as the market's prices are (`ageFactorAt`); and the league's yardstick for it, the
 * pay at `CAMP_STANCE.take.worthPlace` among every live deal.
 */
function worthReader(book: Book, players: ReadonlyMap<string, PlayerState>): { worth: (p: PlayerState) => number; scale: number } {
  const pays = new Map<Position, number[]>();
  const all: number[] = [];
  for (const [id, c] of book.deal) {
    const pos = players.get(id)?.bio.position;
    if (pos === undefined) continue;
    const apy = apyOf(c);
    (pays.get(pos) ?? pays.set(pos, []).get(pos)!).push(apy);
    all.push(apy);
  }
  for (const list of pays.values()) list.sort((a, b) => a - b);
  all.sort((a, b) => a - b);
  const at = (list: readonly number[], place: number): number => {
    if (list.length === 0) return 0;
    const x = clamp(place, 0, 1) * (list.length - 1);
    const i = Math.floor(x);
    return list[i]! + (list[Math.min(i + 1, list.length - 1)]! - list[i]!) * (x - i);
  };
  return {
    worth: (p) => at(pays.get(p.bio.position) ?? [], book.talentPlace.get(String(p.bio.id)) ?? 0) * ageFactorAt(p.bio.age),
    scale: Math.max(1, at(all, CAMP_STANCE.take.worthPlace)),
  };
}

/**
 * His money grievance at camp (§4, `CAMP_STANCE.take`): the larger of the weekly money score's and the gap to his
 * worth, weighted, heavier near his deal's end; a tag's at least the tag's.
 */
function grievanceOf(p: PlayerState, deal: PlayerContract, book: Book, season: number, worth: number): number {
  const id = String(p.bio.id);
  const real = deal.years.filter((y) => y.voidYear !== true && y.season >= season);
  const last = real.length <= 1;
  const early = deal.kind === "ROOKIE" && season - decisionSeason(deal.signedAt) < WEEKLY_MOOD.money.rookieSeasons;
  const score = moneyScore(book.payPlace.get(id) ?? 0.5, book.talentPlace.get(id) ?? 0.5, early);
  const pay = Math.max(1, apyOf(deal));
  const gap = worth > pay ? Math.min(CAMP_STANCE.take.gapMost, Math.log(worth / pay)) : 0;
  const weight = (readSheet(p, true).needs.money ?? 1) * stageWeight("money", p.bio.age);
  const near = last ? WEEKLY_MOOD.money.contractYear : real.length === 2 ? CAMP_STANCE.take.yearBefore : 1;
  const g = Math.max(0, -score, gap) * weight * near;
  return isTagDeal(deal) ? Math.max(g, CAMP_STANCE.take.tagged * weight) : g;
}

/** What staying away all camp would cost him, over his pay a year (§4): the fines (a rookie deal's in part), a free agent's preseason pay, the bonus his team may take back. */
function holdoutCost(deal: PlayerContract, season: number, rules: LeagueRules): number {
  const pay = Math.max(1, apyOf(deal));
  const days = campWeeks(rules) * DAYS_PER_WEEK;
  const rookie = deal.kind === "ROOKIE";
  const fines = days * campFinePerDay(season, rookie) * (rookie ? CAMP_STANCE.holdout.rookieFines : 1);
  const preseason = deal.kind === "VETERAN" ? CAMP_STANCE.preseasonGames * baseIn(deal, season) / rules.weeksPerSeason : 0;
  const bonus = bonusBackShare(days) * yearBonus(deal, season);
  return (fines + preseason + bonus) / pay;
}

/** What the season has cost a holdout after `missed` weeks of it, over his pay a year (§4.1): the pay he gave up, and the bonus his team may take back beyond camp's. */
function seasonCostShare(s: NonNullable<StanceMemory["season"]>, missed: number, campDays: number): number {
  const bonus = seasonBonusBackShare(campDays, missed) - seasonBonusBackShare(campDays, 0);
  return (s.weekPay * missed + s.bonus * bonus) / s.pay;
}

/** Can a new deal replace this one now (§4)? A rookie deal once his third season is done; never a practice squad's. */
function replaceable(p: PlayerState, deal: PlayerContract, season: number): boolean {
  if (deal.kind === "PRACTICE_SQUAD") return false;
  return deal.kind !== "ROOKIE" || seasonsIn(p, season) >= ROOKIE_EXTENSION_SEASONS;
}

/** A drafted player may sign a new deal once his third season is done (the real rule; the league year's `MARKET.rookieExtensionSeasons`). */
const ROOKIE_EXTENSION_SEASONS = 3;

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

/** The season's end: the offseason's first day, after the season's credited seasons are counted (`DRAFT_DAYS.order`). */
const SEASON_END = { phase: "OFF_EVAL", week: 1, day: 1 } as const;

type Ending = Extract<FranchiseEvent, { type: "PLAYER_STANCE_ENDED" }>["payload"]["how"];

export interface StanceStepConfig {
  /** The trade market is on, so his team may shop him instead of waiting (§4). Absent: it extends him or waits. */
  readonly market?: boolean;
  /** ADR-105 §10.2: a hands-on president may take a star's talks over himself (`staff/hand.ts`). Absent or false: he never does. */
  readonly presidentsHand?: boolean;
}

/** The camp stances' day step (§3, §4, §4.1); see the file's head. */
export function stanceStep(config: StanceStepConfig = {}): DayStep {
  const market = config.market === true;
  const hand = config.presidentsHand === true;
  return { id: "personality:stances", run: (people, ctx) => stanceDay(people, ctx, market, hand) };
}

function stanceDay(people: LeaguePeople, ctx: DayStepContext, market: boolean, hand: boolean): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const held = people.playerMemory?.personality;
  if (held === undefined) return undefined; // the weekly step starts the memory on its first day
  const { day, rules } = ctx;
  const reporting = isReportingDay(day);
  const week = day.day === DAYS_PER_WEEK ? campWeekOf(day, rules) : 0;
  // The regular season's week that ends today.
  const played = day.day === DAYS_PER_WEEK && day.phase === "REGULAR_SEASON" ? day.week : 0;
  const seasonOver = isDay(day, SEASON_END) && people.teams.some((t) => (t.reserveLog ?? []).some((e) => e.kind === "DID_NOT_REPORT"));
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const left = (id: string, s: StanceMemory) => String(players.get(id)?.teamId ?? "") !== s.team;
  const live = Object.entries(held.stances ?? {});
  // Nothing to do today (the memory already says the step runs): no reporting day, no week's end with a stance, nobody
  // gone, no season's end with a man who did not report.
  if (held.holdouts === true && !reporting && !seasonOver
    && !(live.length > 0 && (week > 0 || played > 0 || live.some(([id, s]) => left(id, s))))) return undefined;

  const memory: PersonalityMemory = structuredClone(held);
  memory.holdouts = true;
  const season = decisionSeason(day);
  const campDays = campWeeks(rules) * DAYS_PER_WEEK;
  const moved = new Map<string, PlayerState>();
  const teams = new Map(people.teams.map((t) => [String(t.id), t]));
  const listed = new Set<string>(); // the teams whose lists changed today
  const events: FranchiseEvent[] = [];
  const book = reporting || week > 0 ? readBook(people, players, season) : undefined;
  let reader: ReturnType<typeof worthReader> | undefined;
  const worths = () => (reader ??= worthReader(book!, players));
  const draw = (what: string) => createRng(ctx.seed, `${STANCE_STREAM}/${what}`).next();

  const end = (id: string, s: StanceMemory, how: Ending, bonusTaken = 0) => {
    const p = players.get(id);
    const fines = s.rookieDeal === true && how === "DEAL" ? 0 : s.fines; // a rookie deal's fines are the team's to waive: waived with a deal (CHOSEN)
    const payLost = (s.season?.weekPay ?? 0) * (s.season?.missed ?? 0);
    events.push({
      type: "PLAYER_STANCE_ENDED",
      payload: {
        player: p?.bio.id ?? playerId(id), team: teamId(s.team), stance: s.stance, how,
        ...(fines > 0 ? { fines } : {}), ...(bonusTaken > 0 ? { bonusTaken } : {}), ...(payLost > 0 ? { payLost } : {}),
      },
    });
    delete memory.stances![id];
    if (p === undefined || (how !== "DEAL" && how !== "GAVE_IN" && how !== "FIRST_GAME" && how !== "SEASON_END")) return;
    // A stance settled by a deal lifts his mood; one he lost sours it, and his loyalty bond with it.
    const settled = how === "DEAL";
    const now = moved.get(id) ?? p;
    const mood = round2(clamp(now.condition.morale + (settled ? CAMP_STANCE.mood.settled : -CAMP_STANCE.mood.lost), WEEKLY_MOOD.min, WEEKLY_MOOD.max));
    const delta = round2(mood - now.condition.morale);
    if (delta !== 0) {
      moved.set(id, { ...now, condition: { ...now.condition, morale: mood } });
      events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason: settled ? "STANCE_SETTLED" : "STANCE_LOST" } });
    }
    if (!settled) {
      const coach = headCoachOf(p.teamId!, people.staff);
      memory.ties[id] = { team: s.team, ...(coach === undefined ? {} : { coach: String(coach.id) }), lost: WEEKLY_MOOD.loyalty.lostWeeks };
    }
  };

  /** Did his team extend him today (the league year's step, earlier the same day)? */
  const extended = (id: string, s: StanceMemory) => (people.contracts ?? []).some((c) => String(c.player) === id && String(c.team) === s.team
    && c.kind === "EXTENSION" && c.ended === undefined && compareStamps(c.signedAt, day) === 0);
  const answered = (id: string, s: StanceMemory, answer: "EXTEND" | "SHOP" | "WAIT", authority: "GM" | "PRESIDENT" = "GM") => events.push({
    type: "STANCE_ANSWERED",
    payload: { player: players.get(id)!.bio.id, team: teamId(s.team), stance: s.stance, answer, authority, decidedBy: "NPC" },
  });
  /**
   * §10.2: whether the president has the talks this week (its count already on the stance), told the week he takes them
   * over. The league year's step read the same draw earlier today and made his deal, if he made one.
   */
  const whoseTalks = (id: string, s: StanceMemory): "GM" | "PRESIDENT" => {
    const boss = hand && s.tagged !== true ? presidentOf(teamId(s.team), people.staff) : undefined;
    const his = boss && hasTheTalks(boss, { seed: ctx.seed, season, player: id, weeks: s.weeks, leverage: s.leverage });
    if (his === "NOW") {
      events.push({
        type: "PRESIDENT_STEPPED_IN",
        payload: { team: teamId(s.team), act: "TOOK_OVER_TALKS", subject: players.get(id)!.bio.id, authority: "PRESIDENT", decidedBy: "NPC" },
      });
    }
    return his ? "PRESIDENT" : "GM";
  };
  /**
   * His team's answer when it has not extended him: shop him while the trade market is open, or wait. Shopping stands; a
   * team already shopping him over his trade request (§5) shops him over this too.
   */
  const shopsOrWaits = (id: string, s: StanceMemory, whose: "GM" | "PRESIDENT"): "SHOP" | "WAIT" => {
    if (!market || !tradeWindowOpen(day, rules)) return "WAIT";
    if (whose === "PRESIDENT") { // his talks broke: he wants him gone, whatever he said before
      s.answer = "SHOP";
      delete memory.kept?.[id];
    }
    if (notForTrade(memory, id, s.team)) return "WAIT"; // §10.2: he stopped a deal for him
    if (s.answer !== "SHOP") {
      const request = memory.requests?.[id];
      const team = teams.get(s.team)!;
      const asked = request !== undefined && request.team === s.team && request.answer === "SHOP";
      if (!asked && draw(`shop/${season}/${day.phase}/${day.week}/${id}`) >= stanceShopChance({
        // A team's buy, hold or sell is read after each week's games, so camp's is last season's: there only a rebuild tells.
        selling: played > 0 && team.stance === "SELL", rebuilding: team.direction === "REBUILD", importance: s.leverage ?? 1, weeks: s.weeks,
      })) return "WAIT";
      s.answer = "SHOP";
    }
    return "SHOP";
  };
  const inOrder = () => Object.entries(memory.stances ?? {}).sort(([a], [b]) => a.localeCompare(b));
  /** The bonus his team takes back from a man who went on into the season and got no deal (§4.1). */
  const seasonBonus = (x: NonNullable<StanceMemory["season"]>) => Math.round(seasonBonusBackShare(campDays, x.missed) * x.bonus);

  // Every day: a stance whose man has left his team ends.
  for (const [id, s] of Object.entries(memory.stances ?? {})) {
    const p = players.get(id);
    if (p === undefined) end(id, s, "RETIRED");
    else if (p.teamId === undefined) end(id, s, "RELEASED");
    else if (String(p.teamId) !== s.team) end(id, s, "TRADED");
  }

  // Each week's end of camp and the preseason: his team's answer, the fines, and maybe he gives in.
  if (week > 0) {
    const last = isCampsLastDay(day, rules);
    for (const [id, s] of inOrder()) {
      if (!CAMP.includes(s.stance)) continue;
      const p = players.get(id)!;
      s.weeks += 1;
      if (s.stance === "HOLDOUT" && s.tagged !== true) s.fines += DAYS_PER_WEEK * campFinePerDay(season, s.rookieDeal === true);
      const whose = whoseTalks(id, s);
      if (extended(id, s)) { answered(id, s, "EXTEND", whose); end(id, s, "DEAL"); continue; }
      answered(id, s, shopsOrWaits(id, s, whose), whose);
      if (last && s.stance === "HOLD_IN") { end(id, s, "FIRST_GAME"); continue; }
      const deal = book?.deal.get(id);
      const bonusTaken = () => (s.stance === "HOLDOUT" && deal ? Math.round(bonusBackShare(s.weeks * DAYS_PER_WEEK) * yearBonus(deal, season)) : 0);
      if (last) {
        // §4.1: camp's fines stop, and a holdout still away weighs going on into the season.
        const ahead = deal && { weekPay: Math.round(baseIn(deal, season) / rules.weeksPerSeason), bonus: yearBonus(deal, season), pay: Math.max(1, apyOf(deal)), missed: 0 };
        // (A man suspended since is off the 53 for that, §11: his holdout is over.)
        if (deal === undefined || ahead === undefined || memory.suspended?.[id] !== undefined || draw(`go-on/${season}/${id}`) >= goOnChance({
          volatility: volatilityOf(p), grievance: grievanceOf(p, deal, book!, season, worths().worth(p)),
          costShare: seasonCostShare(ahead, SEASON_HOLDOUT.goOn.weeks, campDays), leverage: s.leverage ?? 1, tagged: s.tagged === true,
        })) { end(id, s, "GAVE_IN", bonusTaken()); continue; }
        s.season = ahead;
        teams.set(s.team, placeDidNotReport(teams.get(s.team)!, p.bio.id, day));
        listed.add(s.team);
        continue;
      }
      const pay = deal ? Math.max(1, apyOf(deal)) : 1;
      const chance = giveInChance({ finesShare: s.fines / pay, campGone: week / campWeeks(rules) });
      if (draw(`give-in/${season}/${id}/${week}`) < chance) end(id, s, "GAVE_IN", bonusTaken());
    }
  }

  // §4.1, each week's end of the season: another week missed, his team's answer, and maybe he gives in.
  if (played > 0) {
    for (const [id, s] of inOrder()) {
      if (s.season === undefined) continue;
      s.weeks += 1;
      s.season.missed += 1;
      // Nothing is left to settle once the season's last week is over, or, for a tagged man, once he may no longer play in it.
      if (played >= phaseWeeks("REGULAR_SEASON", rules) || (s.tagged === true && played > SEASON_HOLDOUT.tagWeek)) continue;
      const whose = whoseTalks(id, s);
      if (extended(id, s)) { answered(id, s, "EXTEND", whose); end(id, s, "DEAL"); continue; }
      answered(id, s, shopsOrWaits(id, s, whose), whose);
      const costShare = s.tagged === true ? 0 : seasonCostShare(s.season, s.season.missed, campDays);
      if (draw(`season-give-in/${season}/${id}/${played}`) < seasonGiveInChance({ costShare, missed: s.season.missed })) end(id, s, "GAVE_IN", seasonBonus(s.season));
    }
  }

  // §4.1, the season's end: a man still away ends his holdout, and everyone still on the list is back on his team's roster.
  if (seasonOver) {
    for (const [id, s] of inOrder()) if (s.season !== undefined) end(id, s, "SEASON_END", seasonBonus(s.season));
    for (const team of people.teams) {
      if (!(team.reserveLog ?? []).some((e) => e.kind === "DID_NOT_REPORT")) continue;
      const back = didNotReport(team).reduce((t, pid) => returnDidNotReport(t, players.get(String(pid))!, day), team);
      teams.set(String(team.id), { ...back, reserveLog: (back.reserveLog ?? []).filter((e) => e.kind !== "DID_NOT_REPORT") });
      listed.add(String(team.id));
    }
  }

  // Camp's reporting day: who takes a stance.
  if (reporting && book) {
    memory.stances ??= {};
    // The men their own teams would give a deal or a raise, as the league year read them this morning; no list, no word of it.
    const wanted = memory.wanted === undefined ? undefined : new Set(memory.wanted);
    delete memory.wanted;
    const { worth: worthOf, scale } = worths();
    const table = tableReader(people.staff, season);
    for (const team of people.teams) {
      const teamKey = String(team.id);
      const talks = 1 - (1 - table(team)) ** campWeeks(rules); // that it comes to the table in some week before the first game
      const coach = headCoachOf(team.id, people.staff);
      for (const pid of team.roster) {
        const id = String(pid);
        const p = players.get(id);
        const deal = book.deal.get(id);
        if (p === undefined || deal === undefined || memory.stances[id] !== undefined || !replaceable(p, deal, season)) continue;
        // Only over a deal he has played under (none just signed, nor today's camp extensions), or a tag, always this year's:
        // the league year's answer keeps the deal's past years, so a deal with none has nothing to replace.
        if (!isTagDeal(deal) && !deal.years.some((y) => y.season < season && y.voidYear !== true)) continue;
        // A man out hurt reports to rehabilitate (CHOSEN: a stance risks the pay his injury protects).
        if (p.condition.injury !== undefined && !p.condition.injury.playable) continue;
        // Nor does a man with games to sit out from the first week (§11; CHOSEN): he has nothing to hold back.
        if (memory.suspended?.[id] !== undefined) continue;
        const worth = worthOf(p);
        const grievance = grievanceOf(p, deal, book, season, worth);
        if (grievance <= 0) continue;
        const pos = p.bio.position;
        const starter = (team.depthChart[pos] ?? []).slice(0, STARTERS[pos]).some((x) => String(x) === id);
        const tagged = isTagDeal(deal);
        // His standing and his worth at his position (§3).
        const leverage = (book.talentPlace.get(id) ?? 0) * (starter ? 1 : CAMP_STANCE.take.bench) * Math.min(1, worth / scale);
        const bond = loyaltyBond(p, book, season, lostCoachWeeks(memory, id, teamKey, coach === undefined ? undefined : String(coach.id)));
        const volatility = volatilityOf(p);
        // A tagged man fights for the long deal the tag keeps from him, whatever this year pays; the rest for the raise in
        // prospect, less on a deal he signed himself a season or two ago, and where his team can wait him out, or would give
        // him nothing at all.
        const least = CAMP_STANCE.take.unwanted;
        const stake = tagged ? 1 : stakeOf(worth, apyOf(deal), scale) * signedShare(deal, season)
          * (wanted === undefined ? 1 : least + (1 - least) * (wanted.has(id) ? talks : 0));
        const rng = createRng(ctx.seed, `${STANCE_STREAM}/camp/${season}/${id}`);
        if (rng.next() >= campStanceChance({ grievance, leverage, mood: p.condition.morale, volatility, bond, stake })) continue;
        const accrued = seasonsIn(p, season) - (memory.accruedLost?.[id] ?? 0);
        const stance: PlayerStance = tagged || rng.next() < holdoutChance({
          volatility, grievance, costShare: holdoutCost(deal, season, rules), shortOfFreeAgency: accrued < CAMP_STANCE.freeAgencySeasons,
        }) ? "HOLDOUT" : "HOLD_IN";
        const cause: NeedId = "money";
        memory.stances[id] = {
          team: teamKey, stance, cause, public: true, since: day, weeks: 0, fines: 0,
          ...(tagged ? { tagged: true as const } : {}), ...(deal.kind === "ROOKIE" ? { rookieDeal: true as const } : {}), leverage: round2(leverage),
        };
        // A holdout under contract earns no accrued season this league year (Article 8 §1(b)); a tagged man has
        // not signed his tender, so he is not under contract.
        if (stance === "HOLDOUT" && !tagged) (memory.accruedLost ??= {})[id] = (memory.accruedLost?.[id] ?? 0) + 1;
        events.push({ type: "PLAYER_STANCE_TAKEN", payload: { player: p.bio.id, team: team.id, stance, cause, public: true } });
      }
    }
  }

  if (memory.stances !== undefined && Object.keys(memory.stances).length === 0) delete memory.stances;
  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  const nextTeams = listed.size === 0 ? people.teams : people.teams.map((t) => teams.get(String(t.id))!);
  return { people: withMemory({ ...people, teams: nextTeams, players: nextPlayers }, memory), events };
}
