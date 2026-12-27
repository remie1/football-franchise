/**
 * ADR-095 §10 step 5a: the computer teams' trade market through the year, run by the day steps
 * (`tradeSteps`, `trades/steps.ts`), switched off unless `runSeason` gets `trades`.
 *
 * On each week's trade day while the window is open (`tradeWindowOpen`), some GMs pick up the phone,
 * as often as real teams do at that time of year (`TRADE_CALENDAR`, counted from the real trades of
 * 2016-25). A call is about one man: a selling or holding team shops one of its own, or a buying team
 * asks after a man on another roster. Each side weighs him in the one currency (§3.1, net surplus in
 * pick units), through its own GM's eyes, biases and style (§3.2, §3.3), and weighs picks on its GM's
 * own chart (§4). A deal happens only when both sides gain by their own eyes: the caller offers, the
 * other side counters, the caller counters once more (`ROUNDS`), and the talk ends if they never meet.
 * An agreed deal must fit both caps and the no-trade clause, and passes the receiving team's physical,
 * read by its strength staff (§6): a concern leads to a lower price or a void; a fail voids it.
 *
 * Draft-day trading and the quarterback ransom came in 5b (`trades/draftDay.ts`); class grades and
 * each GM's landing reads in 5c (`trades/reads.ts`); the user's talks in 6a (`trades/talks.ts`), which
 * reads this file's weighing and makes its deals with `executeDeal`. Step 7 reads each GM's habits
 * off the league (`trades/habits.ts`: his fear of the unknown, his faith in his coaches, his job
 * pressure, his strugglers and the raw men he thinks his coaches can fix) and his read of a man's own
 * growth (§3.3, `styleRead`). Still to come: player-for-player deals between computer teams.
 *
 * Every size here not named REAL is CHOSEN, to be tuned at the many-season check (§10 step 7).
 */
import {
  compareStamps, createRng, tradeId, DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type DeadMoneyCharge, type DraftPick, type FranchiseEvent, type LeagueRules, type PhysicalResult,
  type PlayerContract, type PlayerId, type PlayerState, type Position, type Rng, type SeasonState, type StaffState, type Team, type TeamId,
  type TradeDirection, type TradeId, type TradePiece, type TradeReason, type TradeTalkEndReason,
} from "@ff/contracts";
import { gmEvaluation, gmOf, type AheadView } from "../cap/ahead.js";
import { teamGrade, type CapForSeason } from "../cap/leagueYear.js";
import { capNumber, guaranteedOf, proration, teamCapTotal, transactionYear } from "../cap/money.js";
import { marketCurves, valuePlayer, type PriceList } from "../cap/value.js";
import { TAG_GROUP, TOP_51 } from "../cap/rules.js";
import { adjustedCap } from "../cap/seasonRoom.js";
import { helpOf } from "../cap/valueForMoney.js";
import { STARTERS, WANTED, type Rate } from "../draft/board.js";
import { NEWER_PLAYER_SEASONS, seasonsIn, weeklyPayOf } from "../draft/cutdown.js";
import { isAvailable } from "../players/injuries.js";
import type { PlayerStepsConfig } from "../players/steps.js";
import { DRAFT_DAYS } from "../draft/steps.js";
import { minimumSalary, rookieContract } from "../cap/signings.js";
import { liveContract, release } from "../draft/money.js";
import type { LeaguePeople } from "../season/people.js";
import { talentPlaces } from "../personality/book.js";
import { presidentOf } from "../cap/leaning.js";
import { handReach, hasTheTalks, keepHim, notForTrade, PRESIDENT_HAND, PRESIDENT_HAND_STREAM } from "../staff/hand.js";
import { rating } from "../staff/ratings.js";
import { currentJob } from "../staff/world.js";
import { winNowLean } from "../winNow/lean.js";
import { salaryLeft, tradePlayer } from "./money.js";
import { MIDDLE_HABITS, HABITS, habitsReader, rawNotProducingReader, type GmHabits } from "./habits.js";
import { futurePickDialOf, gmPickValue, landingSpread, marketValue, pickCurveOf, PICK_COUNT, type GmCurve } from "./pickValue.js";
import { biasFactor, netSurplus, toPickUnits } from "./playerValue.js";
import { frontOfficeStyleOf } from "./style.js";
import type { StyleDraw } from "./traits.js";
import { seasonsAheadFor, type TradeValueContext } from "./valueOf.js";
import { tradeableDrafts } from "./window.js";
import { classReads, landingReads, type ClassStrength, type MakeClass } from "./reads.js";
import { bookOf, callWeight, patienceOf, type UserSeat } from "./book.js";
import { didNotReport, hasNotReported, leaveDidNotReport } from "../personality/didNotReport.js";
import { onTheBlock } from "../personality/requests.js";
import { holdsRift } from "../personality/rift.js";
import { TRADE_REQUEST } from "../personality/rates.js";

export interface TradeStepsConfig {
  rate: Rate;
  cap: CapForSeason;
  /** A team's evaluator skill (default its GM's talent evaluation, as the league year reads it). */
  scouting?: (team: TeamId, people: LeaguePeople) => number;
  /** The view ahead, shared with the league year's when `runSeason` has one; else its own over `rate`. */
  ahead?: AheadView;
  priceList?: PriceList;
  /** Scales every window's calls (1 = the real timing's). */
  callRate?: number;
  /**
   * Step 5c: the draft's own class maker, for the league's average class (`classNorm`). Given with the
   * draft's `classesAhead` (`runSeason` sets it); absent, every class reads as average.
   */
  makeClass?: MakeClass;
  /**
   * Step 6a: the user's team and seat. With the GM's seat the market never calls for the user's team:
   * the computer GMs ring the user instead, who answers at the desk (`trades/talks.ts`). With the
   * coach's seat alone the team's computer GM trades, and brings each agreed deal to the user to approve
   * (owner, Q4 b). Absent, every team is the computer's.
   */
  user?: UserSeat;
  /**
   * Step 7: how the GMs' front-office styles are drawn when each first holds his trade traits
   * (`trades/traits.ts`): as drawn (absent), or each flipped, for the many-season check's second run.
   */
  styles?: StyleDraw;
  /**
   * The walk's test of fielding a side, as the players' steps take it (`PlayerStepsConfig.unfilled`):
   * the position a team cannot fill from its fit men, or undefined when it can play. Given, a computer
   * GM deals no man whose going would leave a side it can field today unable to play (`keepsSide`: a
   * backup center playing right guard for a team with no right guard, which `canSpare`'s counts by
   * listed position miss), and a full roster never lets such a man go. Absent, `canSpare` alone guards
   * the lineup.
   */
  unfilled?: PlayerStepsConfig["unfilled"];
  /**
   * ADR-102 step 4: the players' personality (`runSeason`'s `personality` sets it when this is absent; set
   * here, it wins either way, for §11's checks of each part alone, step 6). The draft buzz then reads
   * the public's character read (`draft/character.ts`): its board marks a man down for a public red flag, and
   * from the weeks before the draft it names each man whose flag leaked, with the reason (contracts P4).
   * Absent, the buzz is as before.
   */
  personality?: boolean;
  /**
   * ADR-105 §10.2 (its build step 8): a hands-on president may stop an agreed trade that sends a star of his away
   * (`presidentStops`). `runSeason` sets it with `personality.presidentsHand`. Absent, the default: he never does.
   */
  presidentsHand?: boolean;
  /**
   * ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`; `runSeason` hands the league year's on): a man cut in the
   * season is owed the checks he has earned, so a full roster's cut after a trade counts them, and paying to move a
   * man saves only what a cut would still owe (`savingOverCut`). Absent = his whole season.
   */
  weeklyPay?: boolean;
}

export const TRADE_STREAM = "franchise:trades";
/** The day of each week the trade calls are made. CHOSEN. */
export const TRADE_DAY = 2;

/**
 * REAL (nflverse trades 2016-25, trades with a player under contract, a year; a pick's row names the man
 * later drafted with it, so only rows with no pick count as players): new league year to 19 April 13.7,
 * draft week (20 April to 3 May) 3.4, May-July 2.6, camp to cut-down 18.8, the season to the deadline
 * 13.9. Spread over our calendar's weeks by where those dates fall; the lean toward draft day, cut-down
 * week and the last two weeks before the deadline inside a window is CHOSEN (the real dates bunch
 * there). Draft week's 32.3 picks-only trades are draft-day trading's (step 5b), not these.
 */
export function windowDeals(at: CalendarStamp): number {
  switch (at.phase) {
    case "OFF_RESET_FA": return 13.7 / 6;
    case "OFF_DRAFT": return at.week === 1 ? 13.7 / 6 : at.week === 2 ? 0.9 : at.week === 3 ? 2.5 : 2.6 / 11;
    case "OFF_ROOKIES_OTAS": case "OFF_SUMMER": return 2.6 / 11;
    case "TRAINING_CAMP": return 1.5;
    case "PRESEASON": return at.week === 3 ? 9.3 : 2.5;
    case "REGULAR_SEASON": return at.week >= 9 ? 3.5 : 6.9 / 8;
    default: return 0;
  }
}

/**
 * Calls made for each real deal (most calls end with no deal). CHOSEN, the step-7 knob: 3 made 47.5
 * trades with a player a year (three seeds, 2026-12-18) and 4 made 61.0 (four seeds), against a real
 * 52.4; 3.5 between. The follow-up took out the trades where a team paid a pick to move a man and got
 * nothing back (about 10 a season, none real) and 3.5 made 45.8 (four seeds, two seasons); 4 again.
 */
export const CALLS_PER_DEAL = 4;
/** How a caller is drawn by its stance: sellers and buyers call more. CHOSEN. */
const CALLER_WEIGHT = { SELL: 2, BUY: 2, HOLD: 1 } as const;
/** How many men a shopping team weighs, and how many teams it rings about them. CHOSEN. */
const SHOP = { men: 5, partners: 4 } as const;
/** How many teams a buying team looks at, and how many men on each. CHOSEN. */
const BUY = { partners: 4, men: 3 } as const;
/** The offers and counters in a talk (the caller's offer, a counter, the caller's counter). */
export const ROUNDS = 3;
/**
 * What share of his limit a payer offers in each round of the talk, and what multiple of its need a
 * receiver asks. A payer who speaks first opens with about the least a team takes, a late pick
 * (`openingOffer`), and goes to his limit at his next turn. CHOSEN; step 7 found a buyer who
 * opened at a share of what the man was worth to him (0.7 of it, then 0.4) paying many times the real
 * prices: real men on deals under 4% of the cap went for a median seventh-round pick (2016-25), so the
 * seller's need sets the price.
 */
const PAYER_STEPS = [0, 0.7, 1] as const;
const RECEIVER_STEPS = [1.3, 1.1, 1] as const;
/**
 * Step 7: a later draft's pick taken in a trade is marked down by its taker: by `TAKEN_FUTURE_DOUBT` for
 * the draft after the next, and by `TAKEN_FAR_DOUBT` more for each draft after that (`takenShare`): the
 * team giving it knows more of where it will land, and a pick that far off may outlast both GMs.
 * CHOSEN; real trades of 2016-25 moved picks two drafts on or later rarely: 4% of the picks in trades
 * with a player, 0.3% in picks-only trades (with 0.3 a draft throughout, ours were 28%).
 */
export const TAKEN_FUTURE_DOUBT = 0.3;
export const TAKEN_FAR_DOUBT = 0.5;
/** The share of a pick's worth its taker counts, `ahead` drafts past the next (step 7). */
export const takenShare = (ahead: number): number =>
  ahead <= 0 ? 1 : (1 - TAKEN_FUTURE_DOUBT) * Math.pow(1 - TAKEN_FAR_DOUBT, ahead - 1);
/** How much a concern on the physical lowers the buyer's value of the man. CHOSEN. */
export const CONCERN_DISCOUNT = 0.15;
/** The chance a clean physical is used as a pretext to walk away from a deal (cold feet). CHOSEN, rare. */
export const COLD_FEET = 0.01;
/** The most picks one side gives in a deal. CHOSEN (real deals: one to three). */
const MOST_PICKS = 2;
/**
 * What the second pick in a package costs its payer on top of its own worth, in his worth of the
 * coming draft's last pick (`lastPickWorth`): one pick fewer to use or to deal later, and one more
 * piece to agree on. The receiver asks for it at the open market's worth of that pick on top
 * (`publicWorth`). Real trades of one man for picks, 2016-25: of the 26.4 a season that sent every
 * pick to his old team, 12% sent two, and 17.6 a season sent picks both ways, most often a sixth
 * sent and a seventh sent back. Late picks sit close together on every GM's own chart, so without
 * it two late picks were often the cheapest way to meet a small price: ours sent two in 26% of
 * the first kind and sent picks both ways 10.0 times a season (step 7's check, 4 seeds of 2
 * seasons on main 75e8ff93, 2026-12-24). CHOSEN as one last pick: the unit, not fitted.
 */
export const SECOND_PICK = { lastPicks: 1 } as const;

/** A team in a trade, with its GM's ways of weighing (style, pick chart, future-pick dial) and his habits today (step 7). */
export interface TradeSide {
  team: Team;
  gm?: StaffState;
  style: number;
  curve: GmCurve;
  dial: number;
  habits: GmHabits;
}
type Side = TradeSide;

/**
 * A team's side: its GM's style, chart and dial, and his habits as `habitsOf` reads them today (absent,
 * at their middles). A team with no GM seated weighs at the middle.
 */
export function tradeSide(
  t: Team, staff: readonly StaffState[] | undefined, seed: string, habitsOf?: (gm: StaffState | undefined, team: TeamId) => GmHabits,
): TradeSide {
  const gm = gmOf(t.id, staff);
  const style = gm ? frontOfficeStyleOf(gm, seed) : 50;
  return {
    team: t, ...(gm ? { gm } : {}), style,
    curve: gm ? pickCurveOf(gm, seed, style) : "EVEN_HANDED",
    dial: gm ? futurePickDialOf(gm, seed, winNowLean(gm, seed), style) : 1,
    habits: habitsOf ? habitsOf(gm, t.id) : MIDDLE_HABITS,
  };
}

/** A pick's new owner in the league's list: a listed pick is moved; an untraded own pick is listed now. */
export function movePick(picks: DraftPick[], p: { draft: number; round: number; originalTeam: TeamId; kind: DraftPick["kind"] }, to: TeamId): void {
  const k = pickKey(p);
  const j = picks.findIndex((x) => pickKey(x) === k);
  if (j >= 0) picks[j] = { ...picks[j]!, owner: to };
  else picks.push({ draft: p.draft, round: p.round, originalTeam: p.originalTeam, owner: to, kind: p.kind });
}

interface HeldPick { pick: DraftPick; listed: boolean }

/** What a trade day's talks read, built once a day (`marketContext`); the user's desk builds the same. */
export interface MarketContext {
  people: LeaguePeople;
  at: CalendarStamp;
  rules: LeagueRules;
  seed: string;
  cap: number;
  capFor: CapForSeason;
  value: TradeValueContext;
  byId: Map<string, PlayerState>;
  sideOf: (t: Team) => Side;
  franchiseQbs: Set<string>;
  drafts: number[];
  /** Each GM's guess of where a team's picks land in a round (step 5c's landing read). */
  landing: (gm: StaffState | undefined) => (team: TeamId) => number;
  /** Each tradeable draft's public class grade (step 5c), or undefined for an average class. */
  classOf: (draft: number) => ClassStrength | undefined;
  /** Step 7: who reads as raw tools with poor play today (`trades/habits.ts`); absent, no one. */
  rawNotProducing?: (p: PlayerState) => boolean;
  /** Step 7: each team's street alternative at a position today (`streetAlternative`), read once. */
  street?: Map<string, number>;
  /** Step 6a: the user's seat, when a human runs a team. */
  user?: UserSeat;
  /** After the league changed: read it afresh (players, sides, the view ahead). */
  refresh: () => void;
  /**
   * Step 6a: a computer GM's call that names the user's team, when the user holds the GM's seat: the
   * call goes to the user to answer (`trades/talks.ts`). Absent, no such call is made.
   */
  toUser?: (call: UserCall, rng: Rng, events: FranchiseEvent[]) => void;
  /**
   * Step 6a (owner, Q4 b): a deal agreed for the user's team by its computer GM, when the user holds
   * only the coach's seat, held for the user's yes. True when it is held (not made today).
   */
  holdForCoach?: (deal: HeldDeal, events: FranchiseEvent[]) => boolean;
  /** The walk's test of fielding a side (`TradeStepsConfig.unfilled`); absent, `canSpare` alone guards the lineup. */
  unfilled?: PlayerStepsConfig["unfilled"];
  /**
   * ADR-105 §10.2: each man's place in his position's talent among the men under contract, read once a day, for the
   * presidents who may stop a trade; absent, none may.
   */
  starPlace?: () => ReadonlyMap<string, number>;
  /** ADR-085 step 15 part 3: weekly pay (`TradeStepsConfig.weeklyPay`). */
  weeklyPay?: boolean;
}
type Ctx = MarketContext;

/** A computer GM's call to the user's team: who calls, about whom, which way, and the call's number today. */
export interface UserCall {
  caller: Team;
  holder: Team;
  buyer: Team;
  player: PlayerState;
  direction: TradeDirection;
  n: number;
}

/** A deal agreed by two computer GMs, the user's team's among them, the physicals done. */
export interface HeldDeal {
  talk: TradeId;
  caller: Team;
  other: Team;
  direction: TradeDirection;
  about: TradePiece[];
  pieces: TradePiece[];
  agreedBy: TeamId;
}

const pickKey = (p: { draft: number; round: number; originalTeam: TeamId; kind?: string; pickKind?: string }) =>
  `${p.draft}/${p.round}/${String(p.originalTeam)}/${p.kind ?? p.pickKind}`;

/** The picks a team holds in the tradeable drafts: its own unless listed as traded away, plus those it got. */
export function heldPicks(team: TeamId, people: Pick<LeaguePeople, "picks">, drafts: readonly number[], rounds: number): DraftPick[] {
  const out: DraftPick[] = [];
  for (const d of drafts) {
    const listed = people.picks.filter((p) => p.draft === d);
    for (let r = 1; r <= rounds; r++) {
      const own = listed.find((p) => p.round === r && p.originalTeam === team && p.kind === "REGULAR");
      if (!own) out.push({ draft: d, round: r, originalTeam: team, owner: team, kind: "REGULAR" });
    }
    out.push(...listed.filter((p) => p.owner === team));
  }
  return out;
}

/** The years since this GM took his job (0 in his first season). */
function seasonsInJob(gm: StaffState | undefined, season: number): number | undefined {
  const job = gm ? currentJob(gm) : undefined;
  return job ? season - job.firstSeason : undefined;
}

/** The first season a man played for this team under his current run there (his earliest deal with it). */
function arrivedIn(p: PlayerState, team: TeamId, contracts: readonly PlayerContract[]): number | undefined {
  const mine = contracts.filter((c) => String(c.player) === String(p.bio.id) && c.team === team);
  if (mine.length === 0) return undefined;
  return Math.min(...mine.map((c) => Math.min(...c.years.map((y) => y.season))));
}

/**
 * One team's net surplus for a man, in pick units, with its stance and its GM's biases and habits
 * (§3.2): what he spent on a man he brought in (his deal, or the pick he made him with), a struggler
 * he paid to play, a proven veteran under job pressure, an outside man's unknowns and the raw outside
 * man his coaches could fix. His read of the man's own growth leans by his style (§3.3, `styleRead`).
 */
export function valueTo(side: Side, p: PlayerState, c: Ctx, own: boolean): number {
  const season = transactionYear(c.at);
  const team = side.team.id;
  const rate = c.value.rateFor(team);
  const grade = rate(p);
  const atPosition = side.team.roster.map((id) => c.byId.get(String(id)))
    .filter((x): x is PlayerState => x !== undefined && String(x.bio.id) !== String(p.bio.id) && x.bio.position === p.bio.position);
  const better = atPosition.filter((x) => rate(x) > grade).length;
  const backup = better >= Math.max(1, STARTERS[p.bio.position]);
  const seasons = seasonsAheadFor(team, p, c.value, backup, { style: side.style, own });
  const habits = side.habits;
  // ADR-105 §5, §4: a man his team shops because he asked out, or over his camp stance: its ties to him fall away, and
  // once that is public (a camp stance always is) he goes for less (Q12 a).
  const memory = c.people.playerMemory?.personality;
  const block = own ? onTheBlock(memory, String(p.bio.id), String(team)) : undefined;
  let bias: number;
  // ADR-105 §6: nor does it have ties to a man it had a rehab rift with this season or last.
  if (block || (own && holdsRift(memory, String(p.bio.id), String(team), season))) {
    bias = 1;
  } else if (own) {
    const came = arrivedIn(p, team, c.people.contracts ?? []);
    const job = seasonsInJob(side.gm, season);
    const hired = job === undefined ? undefined : season - job;
    const broughtIn = came !== undefined && hired !== undefined && came >= hired;
    const deal = liveContract(c.people.contracts ?? [], p.bio.id, c.at);
    const apy = deal && deal.years.length > 0 ? deal.years.reduce((x, y) => x + capNumber(y), 0) / deal.years.length : 0;
    // A man he drafted: his first season with the team is his draft's.
    const draft = p.bio.draft;
    const pick = broughtIn && typeof draft === "object" && draft.year === came ? marketValue(draft.pick) : 0;
    const spent = Math.min(1, Math.max(apy / (0.1 * c.cap), pick));
    const proven = came !== undefined && season - came >= 4 && !backup;
    const now = seasons[0];
    const struggling = spent >= HABITS.invested && now !== undefined && now.help < now.cost;
    bias = biasFactor({
      own: true, broughtIn, spent, proven, struggling, style: side.style,
      faithInStaff: habits.faithInStaff, pressure: habits.pressure,
      ...(!broughtIn && job !== undefined ? { seasonsSinceHire: job } : {}),
    });
  } else {
    bias = biasFactor({
      own: false, style: side.style, riskAversion: habits.riskAversion, faithInStaff: habits.faithInStaff,
      rawNotProducing: c.rawNotProducing?.(p) ?? false,
    });
  }
  const dollars = netSurplus({
    seasons,
    ...(side.team.stance ? { stance: side.team.stance } : {}),
    franchiseQb: c.franchiseQbs.has(String(p.bio.id)),
    bias,
  });
  const units = toPickUnits(dollars, c.cap);
  return block?.public ? units - Math.abs(units) * TRADE_REQUEST.publicDiscount : units;
}

/**
 * ADR-105 §5, §4: the men a team shops because they asked out or over a camp stance (its answer to them), by id: on
 * its roster, or on its reserve list as men who did not report (§4.1).
 */
function blockOf(team: Team, c: Ctx): string[] {
  const memory = c.people.playerMemory?.personality;
  if (memory?.requests === undefined && memory?.stances === undefined) return [];
  return [...team.roster, ...didNotReport(team)].map(String).filter((id) => onTheBlock(memory, id, String(team.id)) !== undefined).sort();
}

/**
 * Step 7 follow-up: what moving a man by trade saves his team over cutting him, in pick units: the pay a
 * cut would still owe that his new team carries instead, his guaranteed salary, and in the season the
 * rest of this season's pay (ADR-085 §2: a cut in the season costs the whole season). His bonus shares
 * stay behind either way. A holder pays picks to move a man only up to it (`negotiate`), since past it
 * a cut costs him less: before, our teams paid a pick to move a man 9.3 times a season and got nothing
 * back, most of them men on the minimum with nothing guaranteed; real teams never did (2016-25). Under weekly pay
 * (part 3) a cut in the season owes the rest of it only to a vested veteran, else the guarantees he has not earned.
 */
export function savingOverCut(contract: PlayerContract, c: Pick<Ctx, "at" | "rules" | "cap"> & Partial<Pick<Ctx, "weeklyPay" | "byId">>): number {
  const year = transactionYear(c.at);
  const inSeason = c.at.phase === "REGULAR_SEASON" || c.at.phase === "PLAYOFFS";
  const p = c.weeklyPay ? c.byId?.get(String(contract.player)) : undefined;
  const owedAll = p === undefined || seasonsIn(p, year) >= NEWER_PLAYER_SEASONS;
  const dollars = contract.years.reduce((s, y) => {
    if (y.season < year || y.voidYear) return s;
    if (y.season !== year || !inSeason) return s + guaranteedOf(y);
    const left = salaryLeft(c.at, c.rules);
    return s + (owedAll ? y.baseSalary * left : Math.max(0, guaranteedOf(y) - y.baseSalary * (1 - left)));
  }, 0);
  return toPickUnits(dollars, c.cap);
}

/** What trading him away costs the holder beyond his value: later years' bonus shares pulled forward. CHOSEN as a year's markdown. */
export function accelerationCost(contract: PlayerContract, c: Ctx): number {
  const year = transactionYear(c.at);
  const later = contract.years.filter((y) => y.season > year).reduce((s, y) => s + proration(y), 0);
  return toPickUnits(0.1 * later, c.cap);
}

/** A GM's value of a pick, in pick units. */
export function pickWorth(side: Side, p: DraftPick, c: Ctx): number {
  const yearsAhead = p.draft - c.drafts[0]!;
  const at = p.overall ?? landingSpread(c.landing(side.gm)(p.originalTeam), yearsAhead, p.round);
  const classStrength = c.classOf(p.draft);
  return gmPickValue({
    at, yearsAhead, curve: side.curve, dial: side.dial, style: side.style, pressure: side.habits.pressure,
    ...(side.team.direction ? { direction: side.team.direction } : {}),
    ...(classStrength ? { classStrength } : {}),
  });
}

/** The coming draft's last pick (`PICK_COUNT`), held by the side: the least a pick is worth. */
const lastPick = (side: Side, c: Ctx): DraftPick => ({
  draft: c.drafts[0]!, round: c.rules.draft?.rounds ?? 7, overall: PICK_COUNT,
  originalTeam: side.team.id, owner: side.team.id, kind: "REGULAR",
});

/** A GM's worth of the coming draft's last pick: the unit of `SECOND_PICK`. */
export function lastPickWorth(side: Side, c: Ctx): number {
  return pickWorth(side, lastPick(side, c), c);
}

/**
 * Step 7: a pick's value on the open market, as the league reads it: where the league reckons it lands,
 * priced by an even-handed GM in the middle of the styles with the real markdown a year (dial 1, no
 * hurry, no course tilt): what giving it costs a typical team. A receiver asks for the picks that cost
 * the other side least by it (`negotiate`).
 */
export function publicWorth(p: DraftPick, c: Ctx): number {
  const yearsAhead = Math.max(0, p.draft - c.drafts[0]!);
  const at = p.overall ?? landingSpread(c.landing(undefined)(p.originalTeam), yearsAhead, p.round);
  return gmPickValue({ at, yearsAhead, curve: "EVEN_HANDED", dial: 1, style: 50 });
}

/**
 * Step 7: what the same pick gives a typical team taking it: `publicWorth` with the taker's markdown for
 * a later draft (`takenShare`). A payer reckons by it what his picks give the other side (`negotiate`).
 * Before, he reckoned by `publicWorth`, so a later draft's pick seemed to give as much as a taker counts
 * the next draft's, and payers paid with them: 66% of the picks in real trades with a player were the
 * next draft's (2016-25), ours 34%.
 */
export function publicTaken(p: DraftPick, c: Ctx): number {
  return publicWorth(p, c) * takenShare(Math.max(0, p.draft - c.drafts[0]!));
}

/** A pick's worth to the GM who would take it: his worth of it, marked down for each draft past the next (`takenShare`). */
export function pickTaken(side: Side, p: DraftPick, c: Ctx): number {
  return pickWorth(side, p, c) * takenShare(p.draft - c.drafts[0]!);
}

/**
 * Step 7: the least a team takes in a deal: a last-round pick in the draft after the next, as it would
 * take it (`pickTaken`). No team gives a man away, or takes one on, for nothing. CHOSEN from the real
 * trades: a cheap man went for a median of about that much (2016-25), the picks after the next draft
 * in trades with a player were mostly sixth- and seventh-rounders, and picks two drafts on or more were
 * few (4%); before, the least was nothing, and three drafts out was the market's small change.
 */
export function leastAsk(receiver: Side, c: Ctx): number {
  const round = c.rules.draft?.rounds ?? 7;
  const draft = c.drafts[1] ?? c.drafts[0]!;
  return pickTaken(receiver, { draft, round, originalTeam: receiver.team.id, owner: receiver.team.id, kind: "REGULAR" }, c);
}

/**
 * Step 7: what the street offers a buyer instead of a trade (his outside option): the best free agent
 * at the man's position by the buyer's own eyes, signed at the market's price for him, his help less
 * his pay for what is left of this season, in pick units; 0 when none helps for his pay. Read once a
 * team and position a day.
 */
export function streetAlternative(side: Side, position: Position, c: Ctx): number {
  const key = `${String(side.team.id)}|${position}`;
  const had = c.street?.get(key);
  if (had !== undefined) return had;
  const rate = c.value.rateFor(side.team.id);
  const here = side.team.roster.map((id) => c.byId.get(String(id)))
    .filter((x): x is PlayerState => x !== undefined && x.bio.position === position).map(rate);
  const curve = c.value.curves.get(TAG_GROUP[position]);
  const season = transactionYear(c.at);
  const weeks = c.rules.weeksPerSeason;
  const left = c.at.phase === "REGULAR_SEASON" ? Math.max(0, weeks - c.at.week + 1) / weeks : 1;
  let best = 0;
  for (const id of c.people.freeAgents) {
    const p = c.byId.get(String(id));
    if (!p || p.bio.position !== position || p.bio.draft === "PROSPECT" || !isAvailable(p)) continue;
    const grade = rate(p);
    const pay = valuePlayer(p, grade, c.value.curves, minimumSalary(season, p.bio.creditedSeasons ?? 0, c.capFor)).apy;
    best = Math.max(best, (helpOf({ position, here, grade, curve }) - pay) * left);
  }
  const units = toPickUnits(best, c.cap);
  (c.street ??= new Map()).set(key, units);
  return units;
}

interface Package {
  picks: DraftPick[];
  /** Step 7: a later pick the receiver sends back, to even out a price the payer's pick overshoots. */
  back?: DraftPick;
  men?: PlayerState[];
  payerCost: number;
  receiverWorth: number;
  /** What the package costs a typical team giving it (step 7): its picks' `publicWorth`, and a swap's man at his worth to the receiver. */
  open: number;
  /** What it gives a typical team taking it (step 7): its picks' `publicTaken`, and a swap's man at his worth to the receiver. */
  appeal: number;
  /** A swap's man: his worth to the receiver (step 7). */
  menWorth?: number;
}

/** A man a buying payer could send in place of picks: his keep value to the payer and his worth to the receiver, in pick units. */
interface SwapMan { man: PlayerState; cost: number; worth: number }

/**
 * Step 7: may `back` be sent back to even out `pick`? A pick of the same draft in a later round, or of
 * the next draft in the same round or later: real picks sent back in a trade with a player are the
 * small change of the deal, close to the pick they even out (2016-25). CHOSEN as the reach.
 */
const evensOut = (back: DraftPick, pick: DraftPick): boolean =>
  (back.draft === pick.draft && back.round > pick.round) || (back.draft === pick.draft + 1 && back.round >= pick.round);

/**
 * Every package of one or two of the payer's picks, priced by both sides; with `swaps` (step 7), also
 * each of those men alone or with one pick (a player swap: each side sends a man). Step 7: a one-pick
 * package may also carry a later pick of the receiver's sent back (`evensOut`), the small change of the
 * deal: in each draft, the pick of those the receiver values least. Real trades of one man with picks,
 * 2016-25: 26.4 a season sent every pick to his old team and 17.6 sent picks both ways; of the 122 with
 * one pick each way, the pick sent back was a seventh-rounder 91 times and a sixth 17, and the pick it
 * evened out a sixth 63 times, a fifth 25 and a fourth 12, from the same draft 103 times. With any of
 * the receiver's picks as the change, ours evened out firsts with seconds (2026-12-18). CHOSEN as the
 * rule that keeps the change small; the same draft's change alone, when it held one, made fewer deals
 * send a pick back (7.0 a season against 8.9) and sent 66% from the same draft against 46%. A
 * two-pick package costs the payer, and the receiver's ask, a last pick more (`SECOND_PICK`); a man
 * with one pick carries one pick.
 */
function packages(payer: Side, receiver: Side, c: Ctx, swaps: readonly SwapMan[] = []): Package[] {
  const rounds = c.rules.draft?.rounds ?? 7;
  const held = heldPicks(payer.team.id, c.people, c.drafts, rounds);
  const last = lastPick(payer, c);
  const second = SECOND_PICK.lastPicks * pickWorth(payer, last, c);
  const secondOpen = SECOND_PICK.lastPicks * publicWorth(last, c);
  const priced = held.map((pick) => ({ pick, cost: pickWorth(payer, pick, c), worth: pickTaken(receiver, pick, c), open: publicWorth(pick, c), appeal: publicTaken(pick, c) }));
  const out: Package[] = priced.map((x) => ({ picks: [x.pick], payerCost: x.cost, receiverWorth: x.worth, open: x.open, appeal: x.appeal }));
  const backs = heldPicks(receiver.team.id, c.people, c.drafts, rounds)
    .map((pick) => ({ pick, gets: pickTaken(payer, pick, c), gives: pickWorth(receiver, pick, c), open: publicWorth(pick, c), appeal: publicTaken(pick, c) }));
  for (const x of priced) {
    // The change: of the receiver's picks that may even this one out, the one it values least in each
    // draft, most often its last-rounder.
    for (const draft of [x.pick.draft, x.pick.draft + 1]) {
      const b = backs.filter((y) => y.pick.draft === draft && evensOut(y.pick, x.pick))
        .reduce<(typeof backs)[number] | undefined>((m, y) => (!m || y.gives < m.gives ? y : m), undefined);
      if (b) out.push({ picks: [x.pick], back: b.pick, payerCost: x.cost - b.gets, receiverWorth: x.worth - b.gives, open: x.open - b.open, appeal: x.appeal - b.appeal });
    }
  }
  if (MOST_PICKS >= 2) {
    for (let i = 0; i < priced.length; i++) {
      for (let j = i + 1; j < priced.length; j++) {
        const a = priced[i]!, b = priced[j]!;
        out.push({ picks: [a.pick, b.pick], payerCost: a.cost + b.cost + second, receiverWorth: a.worth + b.worth, open: a.open + b.open + secondOpen, appeal: a.appeal + b.appeal });
      }
    }
  }
  for (const m of swaps) {
    const man = { men: [m.man], menWorth: m.worth };
    out.push({ picks: [], ...man, payerCost: m.cost, receiverWorth: m.worth, open: m.worth, appeal: m.worth });
    for (const x of priced) out.push({ picks: [x.pick], ...man, payerCost: m.cost + x.cost, receiverWorth: m.worth + x.worth, open: m.worth + x.open, appeal: m.worth + x.appeal });
  }
  return out.sort((a, b) => a.payerCost - b.payerCost);
}

/** Step 7: how many of his own men a buying team weighs sending back in a talk (a player swap). CHOSEN. */
export const SWAP = { men: 3 } as const;

/**
 * Step 7, player swaps (real: 7.3 a year, each side sending a man, 2016-25): a few of the buyer's own
 * men he could spare (`tradeableMen`, his side kept: `keepsSide`), drawn by the talk, whose money fits both caps with the man he
 * buys, each at his keep value to the buyer (his bonus money pulled forward) and his worth to the
 * holder against the street.
 */
function swapMen(t: Talk, c: Ctx): SwapMan[] {
  const rng = createRng(c.seed, "franchise:trades/swap").fork(String(t.id));
  const men = tradeableMen(t.buyer.team, c).filter((m) => String(m.bio.id) !== String(t.player.bio.id));
  for (let i = men.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [men[i], men[j]] = [men[j]!, men[i]!]; }
  const main: TradePiece = { kind: "PLAYER", player: t.player.bio.id, from: t.holder.team.id, to: t.buyer.team.id };
  return men.slice(0, SWAP.men).flatMap((man) => {
    const contract = liveContract(c.people.contracts ?? [], man.bio.id, c.at);
    if (!contract) return [];
    // Both men's money must fit both caps (the league's check, as for any deal).
    if (!dealFits([main, { kind: "PLAYER", player: man.bio.id, from: t.buyer.team.id, to: t.holder.team.id }], c)) return [];
    const cost = valueTo(t.buyer, man, c, true) + accelerationCost(contract, c);
    const worth = valueTo(t.holder, man, c, false) - streetAlternative(t.holder, man.bio.position, c);
    // He goes back only if the buyer still fields its side without him, with the man it buys (`keepsSide`).
    return worth > 0 && keepsSide(t.buyer.team, new Set([String(man.bio.id)]), [t.player], c) ? [{ man, cost, worth }] : [];
  });
}

interface Talk {
  id: ReturnType<typeof tradeId>;
  caller: Side;
  other: Side;
  holder: Side;
  buyer: Side;
  player: PlayerState;
  contract: PlayerContract;
  /** Holder's keep value and buyer's value, in pick units. */
  keep: number;
  want: number;
  direction: TradeDirection;
}

/** The pieces of a deal: the man to the buyer, the payer's men (a swap) and picks to the receiver, and a pick sent back. */
function piecesOf(t: Talk, pkg: Package, payer: Side, receiver: Side): TradePiece[] {
  const pick = (p: DraftPick, from: Side, to: Side): TradePiece => ({
    kind: "PICK", draft: p.draft, round: p.round, originalTeam: p.originalTeam, pickKind: p.kind, from: from.team.id, to: to.team.id,
  });
  return [
    { kind: "PLAYER", player: t.player.bio.id, from: t.holder.team.id, to: t.buyer.team.id },
    ...(pkg.men ?? []).map((m): TradePiece => ({ kind: "PLAYER", player: m.bio.id, from: payer.team.id, to: receiver.team.id })),
    ...pkg.picks.map((p) => pick(p, payer, receiver)),
    ...(pkg.back ? [pick(pkg.back, receiver, payer)] : []),
  ];
}

function reasonsFor(t: Talk, by: Side, counter: boolean, payerIsHolder: boolean): TradeReason[] {
  const r: TradeReason[] = [];
  if (by === t.buyer && by.team.stance === "BUY") r.push("HELP_NOW");
  if (by === t.holder && (by.team.stance === "SELL" || by.team.direction === "REBUILD")) r.push("FUTURE_VALUE");
  if (payerIsHolder) r.push("SALARY");
  if (counter) r.push("PRICE");
  return r.length > 0 ? r : ["FIT"];
}

/**
 * A payer's opening offer (step 7): the one pick of the next draft that costs him least (most often its
 * last-rounder, the real market's small change), else his cheapest package. Before, it was the cheapest
 * of the next two drafts, most often the draft after the next's last-rounder, and our trades with a
 * player paid 38% of their picks in the next draft; real one-man, one-pick trades of 2016-25 paid 64%
 * there (a next draft's seventh 46 times, sixth 41, the draft after's seventh 37).
 */
function openingOffer(all: readonly Package[], c: Ctx): Package | undefined {
  const next = c.drafts[0]!;
  return all.find((p) => !p.men && !p.back && p.picks.length === 1 && p.picks[0]!.draft === next) ?? all[0];
}

/**
 * The talk's offers: the payer opens low and goes up to his limit, the receiver asks a shrinking
 * multiple of its need; the first proposal the other side accepts is the deal.
 */
function negotiate(t: Talk, c: Ctx, events: FranchiseEvent[]): { pkg: Package; payer: Side; receiver: Side; need: number } | undefined {
  const payerIsHolder = t.want < 0 && t.keep < t.want;
  const payer = payerIsHolder ? t.holder : t.buyer;
  const receiver = payerIsHolder ? t.buyer : t.holder;
  // A holder pays to move his man only up to what cutting him would cost (`savingOverCut`; step 7 follow-up).
  const limit = payerIsHolder ? Math.min(-t.keep, savingOverCut(t.contract, c)) : t.want;
  const need = Math.max(leastAsk(receiver, c), payerIsHolder ? -t.want : t.keep);
  if (limit < need) return undefined;
  // A buying payer may send a man back in place of picks (step 7's player swaps).
  const swaps = payer === t.buyer ? swapMen(t, c) : [];
  // Every trade sends something each way (real trades of 2016-25: 851 of 853, the other two draft-day
  // rows the data keeps with one side missing): a team paid to take a man sends a pick back.
  const all = packages(payer, receiver, c, swaps)
    .filter((p) => (!payerIsHolder || p.back !== undefined) && (p.payerCost <= limit * 1.5 || p.receiverWorth <= need * 1.5));
  if (all.length === 0) return undefined;
  let turn: Side = t.caller;
  for (let k = 0; k < ROUNDS; k++) {
    let pkg: Package | undefined;
    if (turn === payer && k === 0) {
      // His opening, or a man he can spare whom the open market rates as high and who costs him less.
      const plan = openingOffer(all, c);
      pkg = plan ? all.find((p) => p === plan || (p.men !== undefined && p.appeal >= plan.appeal)) : undefined;
    } else if (turn === payer) {
      // Step 7: of the picks he would give for this share of his limit, he plans the ones that give a
      // typical taker most (`publicTaken`), and offers the package that costs him least of those that give
      // as much: a man he can spare may stand in (rated by what he adds where the other team is thin; its
      // depth is public). CHOSEN.
      const target = limit * PAYER_STEPS[Math.min(PAYER_STEPS.length - 1, k)]!;
      const plan = all.filter((p) => !p.men && p.payerCost <= target).reduce<Package | undefined>((b, p) => (!b || p.appeal > b.appeal ? p : b), undefined);
      pkg = plan ? all.find((p) => p.appeal >= plan.appeal) : all[0];
    } else {
      // The receiver asks for what it needs in the picks that cost the other side least by the open
      // market's read (step 7; before, the least it would take, whatever the draft).
      const target = need * RECEIVER_STEPS[Math.min(RECEIVER_STEPS.length - 1, k)]!;
      pkg = all.filter((p) => p.receiverWorth >= target).sort((a, b) => a.open - b.open || a.receiverWorth - b.receiverWorth)[0];
    }
    if (!pkg) return undefined;
    const pieces = piecesOf(t, pkg, payer, receiver);
    events.push({ type: "TRADE_OFFER", payload: { talk: t.id, by: turn.team.id, pieces, reasons: reasonsFor(t, turn, k > 0, payerIsHolder), counter: k > 0 } });
    const accepted = turn === payer ? pkg.receiverWorth >= need : pkg.payerCost <= limit;
    if (accepted) return { pkg, payer, receiver, need };
    turn = turn === t.caller ? t.other : t.caller;
  }
  return undefined;
}

/** The receiving team's physical: its strength staff's read of the man's health. */
export function physicalRead(p: PlayerState, skill: number, rng: Rng): PhysicalResult {
  const inj = p.condition.injury;
  const truth: PhysicalResult = !inj || inj.weeksRemaining <= 0 ? "CLEAN"
    : inj.band === "MAJOR" || inj.band === "LONG" || inj.weeksRemaining > 6 ? "FAIL" : "CONCERN";
  const misread = 0.3 * (1 - Math.max(0, Math.min(100, skill)) / 100);
  if (rng.next() >= misread) return truth;
  const order: PhysicalResult[] = ["CLEAN", "CONCERN", "FAIL"];
  const i = order.indexOf(truth);
  return order[Math.max(0, Math.min(2, i + (rng.next() < 0.5 ? -1 : 1)))]!;
}

/**
 * Does every team stay under its cap after the trade, this league year (top 51 before the season, the
 * real rule) and next (its top 51 at the new league year), each of the 51 places not yet filled counted
 * at the rookie minimum (the real effective cap space)? A team already over may still trade if the
 * trade does not add to its total. Next year's check is CHOSEN: GMs do not take on money they cannot
 * fit next spring without cuts.
 */
export function capsFit(people: LeaguePeople, contracts: PlayerContract[], dead: DeadMoneyCharge[], teams: TeamId[], c: Ctx): boolean {
  const season = transactionYear(c.at);
  const book0 = c.people.contracts ?? [];
  const dead0 = c.people.deadMoney ?? [];
  const beforeDraft = c.at.phase.startsWith("OFF_") && compareStamps(c.at, { ...DRAFT_DAYS.draft, season: c.at.season }) < 0;
  for (const [year, top51] of [[season, topFiftyOne(c.at)], [season + 1, true]] as const) {
    // Step 7: under the top-51 count, each place of the 51 not yet filled counts at the rookie minimum,
    // as the real "effective cap space" does: a team that takes on money cannot leave itself unable to
    // fill a roster (found: teams trading into next spring with 20 men signed and no room for more).
    const fill = top51 ? minimumSalary(year, 0, c.capFor) : 0;
    const counted = (x: { total: number; counted: number }) => x.total + Math.max(0, TOP_51 - x.counted) * fill;
    for (const t of teams) {
      const opts = { top51, at: c.at };
      const before = counted(teamCapTotal(t, year, book0, dead0, opts));
      const total = counted(teamCapTotal(t, year, contracts, dead, opts));
      const pool = beforeDraft && year === season ? rookieRoom(t, year, c) : 0;
      if (total > before && total + pool > adjustedCap(t, year, people, c.capFor)) return false;
    }
  }
  return true;
}

/**
 * Before the draft, the room a team keeps for its coming picks' rookie deals: each pick's first-year cap
 * number over the rookie minimum it bumps off the top 51 (a pick at its known slot, else at the team's
 * guessed slot in its round). CHOSEN as the read; real teams keep the rookie pool clear.
 */
function rookieRoom(team: TeamId, year: number, c: Ctx): number {
  const minimum = minimumSalary(year, 0, c.capFor);
  return heldPicks(team, c.people, [year], c.rules.draft?.rounds ?? 7).reduce((s, p) => {
    const pick = p.overall ?? (p.round - 1) * 32 + c.landing(undefined)(p.originalTeam);
    const deal = rookieContract({ player: "__pool__" as PlayerId, team, season: year, signedAt: c.at, pick, cap: c.capFor(year), capForSeason: c.capFor });
    return s + Math.max(0, capNumber(deal.years[0]!) - minimum);
  }, 0);
}

/** Could the buyer take him on, and the holder let him go, within their caps (the league's check, run before a call)? */
function capRoomFor(holder: Team, buyer: Team, player: PlayerState, c: Ctx): boolean {
  const contract = liveContract(c.people.contracts ?? [], player.bio.id, c.at);
  if (!contract) return false;
  const book = c.people.contracts ?? [];
  const dead = c.people.deadMoney ?? [];
  const money = tradePlayer(contract, buyer.id, c.at, c.rules);
  const after = book.map((k) => (k === contract ? money.sent : k));
  after.push(money.received);
  return capsFit(c.people, after, [...dead, ...money.charges], [holder.id, buyer.id], c);
}

/** The top-51 count runs from the new league year to the regular season (the real rule). */
export const topFiftyOne = (at: CalendarStamp): boolean => at.phase.startsWith("OFF_") || at.phase === "TRAINING_CAMP" || at.phase === "PRESEASON";

/**
 * A deal's money: each man's deal moved by step 2's rules (`tradePlayer`), in the order the pieces name
 * them. Undefined if a man named has no live deal with the team sending him.
 */
export function dealMoney(pieces: readonly TradePiece[], c: Ctx): { book: PlayerContract[]; dead: DeadMoneyCharge[]; capMoves: { team: TeamId; season: number; change: number }[] } | undefined {
  const book = [...(c.people.contracts ?? [])];
  const dead = [...(c.people.deadMoney ?? [])];
  const capMoves: { team: TeamId; season: number; change: number }[] = [];
  for (const m of pieces) {
    if (m.kind !== "PLAYER") continue;
    const contract = liveContract(book, m.player, c.at);
    if (!contract || contract.team !== m.from) return undefined;
    const money = tradePlayer(contract, m.to, c.at, c.rules);
    book[book.indexOf(contract)] = money.sent;
    book.push(money.received);
    dead.push(...money.charges);
    capMoves.push(...money.capMoves);
  }
  return { book, dead, capMoves };
}

/** The teams a deal names, in the order its pieces name them. */
export const dealTeams = (pieces: readonly TradePiece[]): TeamId[] => [...new Set(pieces.flatMap((p) => [p.from, p.to]))];

/** Would every team in the deal stay under its caps (`capsFit`)? */
export function dealFits(pieces: readonly TradePiece[], c: Ctx): boolean {
  const money = dealMoney(pieces, c);
  return money !== undefined && capsFit(c.people, money.book, money.dead, dealTeams(pieces), c);
}

/**
 * Make the deal: contracts, dead money, rosters, depth charts, pick owners; a team over its roster limit
 * lets its lowest man go (by its own grades), never a man it just got nor, with the walk's lineup test, one
 * whose going leaves its side unable to play (`keepsSide`). A man who did not report (ADR-105 §4.1) comes off his old
 * team's reserve list and joins his new team's 53. False, and nothing changes, if a cap would break.
 */
export function executeDeal(pieces: readonly TradePiece[], talk: TradeId, c: Ctx, events: FranchiseEvent[]): boolean {
  const people = c.people;
  const money = dealMoney(pieces, c);
  if (!money) return false;
  const { book, dead } = money;
  const teams = dealTeams(pieces);
  if (!capsFit(people, book, dead, teams, c)) return false;
  const top51 = topFiftyOne(c.at);

  const men = pieces.filter((p): p is Extract<TradePiece, { kind: "PLAYER" }> => p.kind === "PLAYER");
  const got = new Set(men.map((m) => String(m.player)));
  let players = people.players;
  let teamsOut = people.teams;
  const gained = new Map<TeamId, number>();
  for (const m of men) {
    const pid = String(m.player);
    const man = players.find((p) => String(p.bio.id) === pid);
    if (!man) return false;
    const pos = man.bio.position;
    const holder = teamsOut.find((t) => t.id === m.from);
    const listed = holder !== undefined && hasNotReported(holder, pid);
    players = players.map((p) => (String(p.bio.id) === pid ? { ...p, teamId: m.to } : p));
    const byId = new Map(players.map((p) => [String(p.bio.id), p]));
    const resort = (team: Team, ids: PlayerId[]): Team => {
      const rate = c.value.rateFor(team.id);
      const list = ids.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined)
        .sort((a, b) => rate(b) - rate(a)).map((p) => p.bio.id);
      return { ...team, depthChart: { ...team.depthChart, [pos]: list } };
    };
    teamsOut = teamsOut.map((team) => {
      if (team.id === m.from && listed) return leaveDidNotReport(team, pid, c.at);
      if (team.id === m.from) {
        const roster = team.roster.filter((id) => String(id) !== pid);
        return resort({ ...team, roster }, (team.depthChart[pos] ?? []).filter((id) => String(id) !== pid));
      }
      if (team.id === m.to) {
        return resort({ ...team, roster: [...team.roster, m.player] }, [...(team.depthChart[pos] ?? []), m.player]);
      }
      return team;
    });
    gained.set(m.to, (gained.get(m.to) ?? 0) + 1);
    // Off the reserve list, he leaves no place on his old team's 53.
    if (!listed) gained.set(m.from, (gained.get(m.from) ?? 0) - 1);
  }

  // Picks change owner: a listed pick is moved; an untraded own pick is listed now.
  const picks = [...people.picks];
  for (const p of pieces) {
    if (p.kind === "PICK") movePick(picks, { draft: p.draft, round: p.round, originalTeam: p.originalTeam, kind: p.pickKind }, p.to);
  }

  events.push({ type: "TRADE_EXECUTED", payload: { teams, talk, pieces: [...pieces], capMoves: money.capMoves } });

  // A full roster lets its lowest man go (by its own grades), not a man it just got, nor one its side
  // cannot do without (the walk's lineup test, when given).
  const byId = new Map(players.map((p) => [String(p.bio.id), p]));
  const limit = top51 ? (c.rules.offseasonRosterLimit ?? 90) : c.rules.rosterLimit;
  let freeAgents = people.freeAgents;
  teamsOut = teamsOut.map((team) => {
    if ((gained.get(team.id) ?? 0) <= 0 || team.roster.length <= limit) return team;
    const rate = c.value.rateFor(team.id);
    const roster = team.roster.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    const unfilled = c.unfilled;
    const fieldsNow = unfilled !== undefined && unfilled(team, fitOf(team.roster, byId), byId) === undefined;
    const keeps = (p: PlayerState) => {
      if (!fieldsNow) return true;
      const after = teamAfter(team, new Set([String(p.bio.id)]), []);
      return unfilled!(after, fitOf(after.roster, byId), byId) === undefined;
    };
    const lowest = roster.filter((p) => !got.has(String(p.bio.id)) && canSpare(roster, p.bio.position))
      .sort((a, b) => rate(a) - rate(b)).find(keeps);
    if (!lowest) return team;
    events.push(...release(book, dead, lowest.bio.id, team.id, c.at, weeklyPayOf(lowest, transactionYear(c.at), c.weeklyPay ? c.rules.weeksPerSeason : undefined)));
    const lid = String(lowest.bio.id);
    players = players.map((p) => {
      if (String(p.bio.id) !== lid) return p;
      const { teamId: _gone, ...rest } = p;
      return rest as PlayerState;
    });
    freeAgents = [...freeAgents, lowest.bio.id];
    const depthChart = Object.fromEntries(Object.entries(team.depthChart).map(([k, ids]) => [k, (ids ?? []).filter((id) => String(id) !== lid)]));
    return { ...team, roster: team.roster.filter((id) => String(id) !== lid), depthChart };
  });

  c.people = { ...people, teams: teamsOut, players, picks, contracts: book, deadMoney: dead, freeAgents };
  return true;
}

/** The groups a lineup fills from when a man is missing: a game's fallbacks stay within them (a tackle for a tackle, a guard). */
export const LINEUP_GROUP: Readonly<Record<Position, string>> = {
  QB: "QB", RB: "RB", FB: "RB", WR: "WR", TE: "TE", LT: "OL", LG: "OL", C: "OL", RG: "OL", RT: "OL",
  DE: "DL", DT: "DL", NT: "DL", OLB: "LB", MLB: "LB", ILB: "LB", CB: "DB", FS: "DB", SS: "DB", K: "K", P: "P", LS: "LS",
};

/**
 * Each group's floor of men able to play: its starters and half the backups a team wants there,
 * rounded up (offensive line 7, defensive line 7, backs 8), so a lineup survives an injury or two
 * after a trade (CHOSEN; step 7 found teams trading their line's depth away until a game could not
 * field five).
 */
export const GROUP_FLOOR: Readonly<Record<string, number>> = (() => {
  const starters = new Map<string, number>(), wanted = new Map<string, number>();
  for (const pos of Object.keys(LINEUP_GROUP) as Position[]) {
    const g = LINEUP_GROUP[pos];
    starters.set(g, (starters.get(g) ?? 0) + STARTERS[pos]);
    wanted.set(g, (wanted.get(g) ?? 0) + WANTED[pos]);
  }
  return Object.fromEntries([...starters].map(([g, n]) => [g, Math.max(1, n + Math.ceil((wanted.get(g)! - n) / 2))]));
})();

/**
 * Can a team lose `n` men at `position` and still field its lineup: `STARTERS` there (at least one),
 * and its group's floor of men able to play (`GROUP_FLOOR`). A team already under either loses nothing
 * by the measure it is under, so it may still deal when `strict` is false (the user's own talks).
 */
export function canSpare(men: readonly PlayerState[], position: Position, n = 1, strict = true): boolean {
  const here = men.filter((p) => p.bio.position === position).length;
  const need = Math.max(1, STARTERS[position]);
  const group = LINEUP_GROUP[position];
  const able = men.filter((p) => LINEUP_GROUP[p.bio.position] === group && isAvailable(p)).length;
  const floor = GROUP_FLOOR[group]!;
  if (strict) return here - n >= need && able - n >= floor;
  return !(here >= need && here - n < need) && !(able >= floor && able - n < floor);
}

/**
 * The men a team can deal: under a live deal with it, no no-trade clause, not men its president has said are
 * not for trade (ADR-105 §10.2), and not men it needs to field a lineup (`canSpare`). A man who did not report
 * (ADR-105 §4.1) is on no lineup, so it can always spare him.
 */
export function tradeableMen(team: Team, c: Ctx): PlayerState[] {
  const people = (ids: readonly PlayerId[]) => ids.map((id) => c.byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
  const dealable = (p: PlayerState) => {
    const k = liveContract(c.people.contracts ?? [], p.bio.id, c.at);
    return k !== undefined && k.team === team.id && k.noTradeClause !== true && !notForTrade(c.people.playerMemory?.personality, String(p.bio.id), String(team.id));
  };
  const men = people(team.roster);
  return [...men.filter((p) => canSpare(men, p.bio.position) && dealable(p)), ...people(didNotReport(team)).filter(dealable)];
}

/** The men of a roster fit to play today, by id. */
function fitOf(ids: readonly PlayerId[], byId: ReadonlyMap<string, PlayerState>): Set<string> {
  return new Set(ids.map(String).filter((id) => { const p = byId.get(id); return p !== undefined && isAvailable(p); }));
}

/**
 * The team as a deal would leave it: the men `out` gone from its roster and every depth chart, the men
 * `got` added at the foot of their positions' charts (where `executeDeal` places them).
 */
function teamAfter(team: Team, out: ReadonlySet<string>, got: readonly PlayerState[]): Team {
  const depthChart: Team["depthChart"] = {};
  for (const [pos, ids] of Object.entries(team.depthChart) as [Position, PlayerId[] | undefined][]) {
    depthChart[pos] = (ids ?? []).filter((id) => !out.has(String(id)));
  }
  for (const p of got) depthChart[p.bio.position] = [...(depthChart[p.bio.position] ?? []), p.bio.id];
  return { ...team, roster: [...team.roster.filter((id) => !out.has(String(id))), ...got.map((p) => p.bio.id)], depthChart };
}

/** Whether each team, as it stands, can field a side today: read once a team a context. */
const FIELDING = new WeakMap<MarketContext, WeakMap<Team, boolean>>();

/** Can `team`, as it stands, field a side today by the walk's lineup test? True when there is no test. */
function fieldsSide(team: Team, c: Ctx): boolean {
  const unfilled = c.unfilled;
  if (!unfilled) return true;
  let memo = FIELDING.get(c);
  if (!memo) { memo = new WeakMap(); FIELDING.set(c, memo); }
  const had = memo.get(team);
  if (had !== undefined) return had;
  const yes = unfilled(team, fitOf(team.roster, c.byId), c.byId) === undefined;
  memo.set(team, yes);
  return yes;
}

/**
 * Does `team` keep its side when the men `out` go and the men `got` come: by the walk's lineup test
 * (`TradeStepsConfig.unfilled`), which fills each spot from the men who can play it (a center at guard,
 * say). A team that cannot field a side today loses nothing by this measure (as `canSpare` lets a team
 * already under its counts deal); with no test, every team keeps its side.
 */
export function keepsSide(team: Team, out: ReadonlySet<string>, got: readonly PlayerState[], c: Ctx): boolean {
  const unfilled = c.unfilled;
  if (!unfilled || out.size === 0 || !fieldsSide(team, c)) return true;
  const after = teamAfter(team, out, got);
  return unfilled(after, fitOf(after.roster, c.byId), c.byId) === undefined;
}

/**
 * Does every team that sends a man in `pieces` keep its side (`keepsSide`), counting the men the deal
 * brings it? `skip`: a team not asked (the user's own, at the GM's desk: the user's call).
 */
export function sidesHold(pieces: readonly TradePiece[], c: Ctx, skip?: TeamId): boolean {
  if (!c.unfilled) return true;
  const men = pieces.filter((p): p is Extract<TradePiece, { kind: "PLAYER" }> => p.kind === "PLAYER");
  for (const from of new Set(men.map((m) => m.from))) {
    if (from === skip) continue;
    const team = c.people.teams.find((t) => t.id === from);
    if (!team) continue;
    const out = new Set(men.filter((m) => m.from === from).map((m) => String(m.player)));
    const got = men.filter((m) => m.to === from).map((m) => c.byId.get(String(m.player))).filter((p): p is PlayerState => p !== undefined);
    if (!keepsSide(team, out, got, c)) return false;
  }
  return true;
}

/** One call: find the man, weigh him on both sides, talk, check, examine, and trade. */
function call(caller: Team, c: Ctx, rng: Rng, n: number, events: FranchiseEvent[]): void {
  const stance = caller.stance ?? "HOLD";
  // ADR-105 §5, §4: a team shopping a man who asked out, or over his camp stance, calls to shop him.
  const block = blockOf(caller, c);
  const direction: TradeDirection = block.length > 0 || stance === "SELL" ? "SHOPPING_PLAYER" : stance === "BUY" ? "BUYING_PLAYER"
    : rng.next() < 0.5 ? "SHOPPING_PLAYER" : "BUYING_PLAYER";
  const others = c.people.teams.filter((t) => t.id !== caller.id);
  // Step 6a: with the user at the GM's desk, the user's team's place in the order shifts with how this
  // GM gets on with the user (`callWeight`: none while he is not taking the user's calls, more with
  // fair deals lately).
  const userWeight = c.user?.gm ? callWeight(patienceOf(bookOf(c.people), caller.id, c.user.team, c.at, c.rules)) : 1;
  const shuffled = (ts: Team[], first: "BUY" | "SELL") => ts.map((t) => {
    const u = rng.next();
    const k = (t.stance === first ? 0 : 1) + (c.user?.gm && t.id === c.user.team ? (userWeight > 0 ? u / userWeight : Infinity) : u);
    return { t, k };
  }).sort((a, b) => a.k - b.k).map((x) => x.t);
  // A team deals a man only if it still has enough at his position to field a lineup without him
  // (`tradeableMen`), and still fields its side by the walk's lineup test (`keepsSide`, read once a man a call).
  const tradeable = (team: Team) => tradeableMen(team, c);
  const spared = new Map<string, boolean>();
  const spares = (holder: Team, m: PlayerState) => {
    const key = `${String(holder.id)}/${String(m.bio.id)}`;
    let yes = spared.get(key);
    if (yes === undefined) { yes = keepsSide(holder, new Set([String(m.bio.id)]), [], c); spared.set(key, yes); }
    return yes;
  };
  const sample = <T>(xs: T[], k: number): T[] => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    return a.slice(0, k);
  };

  // The caller reads only its own side: a shopping team offers the man it values least against what he
  // would be worth to a team without its ties to him; a buying team asks after the man it wants most.
  // The other side's price comes out in the talk.
  // ADR-105 §8: no team deals for a man off its GM's list (nobody is with the GMs' tolerances off).
  const wants = (buyer: Team, player: PlayerState) => c.value.view.offList?.(buyer.id, player) !== true;
  const fits = (holder: Team, buyer: Team, player: PlayerState) => wants(buyer, player) && capRoomFor(holder, buyer, player, c) && spares(holder, player);
  let pickd: { holder: Team; buyer: Team; player: PlayerState } | undefined;
  if (direction === "SHOPPING_PLAYER") {
    const side = c.sideOf(caller);
    // ADR-105 §5, §4: a man his team shops because he asked out, or over his camp stance, is always among the men it shops, and first.
    const pool = tradeable(caller);
    const asked = pool.filter((m) => block.includes(String(m.bio.id)));
    const men = [
      ...asked.map((m) => ({ m, edge: Infinity })),
      ...sample(asked.length === 0 ? pool : pool.filter((m) => !block.includes(String(m.bio.id))), Math.max(0, SHOP.men - asked.length))
        .map((m) => ({ m, edge: valueTo(side, m, c, false) - valueTo(side, m, c, true) }))
        .sort((a, b) => b.edge - a.edge),
    ];
    const partners = shuffled(others, "BUY").slice(0, SHOP.partners);
    const first = men.find(({ m }) => spares(caller, m));
    for (const { m } of first ? [first] : []) {
      const b = partners.find((t) => fits(caller, t, m));
      if (b) pickd = { holder: caller, buyer: b, player: m };
    }
  } else {
    const side = c.sideOf(caller);
    const looks = shuffled(others, "SELL").slice(0, BUY.partners)
      .flatMap((h) => sample(tradeable(h), BUY.men).map((m) => ({ h, m, want: valueTo(side, m, c, false) - streetAlternative(side, m.bio.position, c) })))
      .filter((x) => x.want > 0)
      .sort((a, b) => b.want - a.want);
    const top = looks.find((x) => fits(x.h, caller, x.m));
    if (top) pickd = { holder: top.h, buyer: caller, player: top.m };
  }
  if (!pickd) return;
  // Step 6a: a call that names the user's team goes to the user, at the GM's desk.
  if (c.user?.gm && (pickd.holder.id === c.user.team || pickd.buyer.id === c.user.team)) {
    c.toUser?.({ caller, holder: pickd.holder, buyer: pickd.buyer, player: pickd.player, direction, n }, rng, events);
    return;
  }
  const contract0 = liveContract(c.people.contracts ?? [], pickd.player.bio.id, c.at)!;
  const best = {
    ...pickd,
    keep: valueTo(c.sideOf(pickd.holder), pickd.player, c, true) + accelerationCost(contract0, c),
    // The buyer weighs him against what the street offers at his position (step 7).
    want: valueTo(c.sideOf(pickd.buyer), pickd.player, c, false) - streetAlternative(c.sideOf(pickd.buyer), pickd.player.bio.position, c),
  };
  const found = best;
  const other = found.holder.id === caller.id ? found.buyer : found.holder;
  const contract = liveContract(c.people.contracts ?? [], found.player.bio.id, c.at)!;
  const id = tradeId(`${c.at.season}-${c.at.phase}-${c.at.week}-${c.at.day}-${n}`);
  const t: Talk = {
    id, caller: c.sideOf(caller), other: c.sideOf(other), holder: c.sideOf(found.holder), buyer: c.sideOf(found.buyer),
    player: found.player, contract, keep: found.keep, want: found.want, direction,
  };
  const about: TradePiece[] = [{ kind: "PLAYER", player: found.player.bio.id, from: found.holder.id, to: found.buyer.id }];
  events.push({ type: "TRADE_CALL", payload: { talk: id, from: caller.id, to: other.id, direction, about } });
  // X6: a talk that ends with no trade is told, by the team that ended it when one did.
  const ended = (reason: TradeTalkEndReason, by?: TeamId) =>
    events.push({ type: "TRADE_TALKS_ENDED", payload: { talk: id, teams: [caller.id, other.id], reason, ...(by !== undefined ? { by } : {}) } });
  const deal = negotiate(t, c, events);
  if (!deal) { ended("NO_DEAL"); return; }
  let { pkg } = deal;
  let pieces = piecesOf(t, pkg, deal.payer, deal.receiver);
  // No GM agrees to a deal that leaves the side he fields unable to play (`sidesHold`).
  if (!sidesHold(pieces, c)) { ended("NO_DEAL"); return; }
  events.push({ type: "TRADE_AGREED", payload: { talk: id, pieces } });

  // The physical, by the receiving team's strength staff.
  const strength = c.people.staff?.find((s) => s.teamId === found.buyer.id && s.role === "STRENGTH" && s.retiredAfter === undefined);
  const result = physicalRead(found.player, strength ? rating(strength.attributes, "performanceAnalysis") : 50, rng);
  events.push({ type: "TRADE_PHYSICAL", payload: { talk: id, player: found.player.bio.id, examiningTeam: found.buyer.id, result } });
  if (result === "FAIL") {
    events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: found.buyer.id, reason: "FAILED_PHYSICAL", pretext: false } });
    ended("VOIDED", found.buyer.id);
    return;
  }
  if (result === "CLEAN" && rng.next() < COLD_FEET) {
    events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: found.buyer.id, reason: "FAILED_PHYSICAL", pretext: true } });
    ended("VOIDED", found.buyer.id);
    return;
  }
  if (result === "CONCERN") {
    const want = t.want - Math.abs(t.want) * CONCERN_DISCOUNT;
    const buyerPays = deal.payer === t.buyer;
    const stillFits = buyerPays ? pkg.payerCost <= want : -want <= pkg.receiverWorth;
    if (!stillFits) {
      // The buyer asks for a lower price; the holder takes it if it still covers his keep value.
      const lower = buyerPays
        ? [...packages(t.buyer, t.holder, c)].reverse().find((p) => p.payerCost <= want && p.receiverWorth >= Math.max(0, t.keep)
          && sidesHold(piecesOf(t, p, deal.payer, deal.receiver), c))
        : undefined;
      if (!lower) {
        const by = buyerPays ? found.holder.id : found.buyer.id;
        events.push({ type: "TRADE_VOIDED", payload: { talk: id, by, reason: buyerPays ? "ADJUSTMENT_REFUSED" : "PHYSICAL_CONCERN", pretext: false } });
        ended("VOIDED", by);
        return;
      }
      pkg = lower;
      pieces = piecesOf(t, pkg, deal.payer, deal.receiver);
      events.push({ type: "TRADE_ADJUSTED", payload: { talk: id, by: found.buyer.id, pieces } });
    }
  }
  // Step 7: a man sent back in a swap passes the other team's physical too. A fail ends the deal; a
  // concern takes CONCERN_DISCOUNT off his worth, and the deal stands only if it still covers what that
  // team asked (CHOSEN, as for the man it buys).
  for (const man of pkg.men ?? []) {
    const examiner = deal.receiver.team.id;
    const staff = c.people.staff?.find((s) => s.teamId === examiner && s.role === "STRENGTH" && s.retiredAfter === undefined);
    const read = physicalRead(man, staff ? rating(staff.attributes, "performanceAnalysis") : 50, rng);
    events.push({ type: "TRADE_PHYSICAL", payload: { talk: id, player: man.bio.id, examiningTeam: examiner, result: read } });
    const short = read === "CONCERN" && pkg.receiverWorth - Math.abs(pkg.menWorth ?? 0) * CONCERN_DISCOUNT < deal.need;
    if (read === "FAIL" || short) {
      events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: examiner, reason: read === "FAIL" ? "FAILED_PHYSICAL" : "PHYSICAL_CONCERN", pretext: false } });
      ended("VOIDED", examiner);
      return;
    }
  }
  // Step 6a (owner, Q4 b): the user's computer GM brings the deal to the user to approve before it is made.
  if (c.user && !c.user.gm && (found.holder.id === c.user.team || found.buyer.id === c.user.team) && c.holdForCoach) {
    if (!dealFits(pieces, c)) { ended("NO_DEAL"); return; }
    if (c.holdForCoach({ talk: id, caller, other, direction, about, pieces, agreedBy: deal.receiver.team.id }, events)) return;
  }
  // ADR-105 §10.2: a hands-on president may stop his GM's agreed deal for a star of his, when it could be made at all.
  const stopped = presidentStops(pieces, id, c);
  if (stopped && dealFits(pieces, c)) {
    events.push({
      type: "PRESIDENT_STEPPED_IN",
      payload: { team: stopped.team, act: "OVERRULED_TRADE", subject: stopped.star, talk: id, authority: "PRESIDENT", decidedBy: "NPC" },
    });
    ended("VETOED", stopped.team);
    const memory = c.people.playerMemory!;
    c.people = { ...c.people, playerMemory: { ...memory, personality: keepHim(memory.personality!, String(stopped.star), String(stopped.team)) } };
    return;
  }
  const trial: FranchiseEvent[] = [];
  if (!executeDeal(pieces, id, c, trial)) {
    // Over a cap: the league would refuse it. The talk ends.
    ended("NO_DEAL");
    return;
  }
  events.push(...trial);
}

/**
 * ADR-105 §10.2: the president who stops this deal, and the star of his it would send away: a man near the top of his
 * position's talent (`PRESIDENT_HAND.trade.star`), whose going his president has a chance to stop by his reach. Not the
 * user's team, whose trades the user answers until the game host has the screens (§13), and not a man whose talks he has
 * taken over himself and broken off: that man he wants gone.
 */
function presidentStops(pieces: readonly TradePiece[], talk: TradeId, c: Ctx): { team: TeamId; star: PlayerId } | undefined {
  if (!c.starPlace || c.people.playerMemory?.personality === undefined) return undefined;
  const T = PRESIDENT_HAND.trade;
  for (const piece of pieces) {
    if (piece.kind !== "PLAYER" || piece.from === c.user?.team) continue;
    const id = String(piece.player);
    if ((c.starPlace().get(id) ?? 0) < T.star) continue;
    const boss = presidentOf(piece.from, c.people.staff);
    if (!boss) continue;
    const s = c.people.playerMemory?.personality?.stances?.[id];
    if (s !== undefined && s.answer === "SHOP" && hasTheTalks(boss, { seed: c.seed, season: c.at.season, player: id, weeks: s.weeks, leverage: s.leverage })) continue;
    if (createRng(c.seed, `${PRESIDENT_HAND_STREAM}/trade/${String(talk)}/${id}`).next() < T.chance * handReach(boss)) return { team: piece.from, star: piece.player };
  }
  return undefined;
}

/** The day a context is built for (a day step's context, or the user's desk's). */
export interface MarketDay {
  at: CalendarStamp;
  season: number;
  seed: string;
  rules: LeagueRules;
  state?: SeasonState;
}

/**
 * What a trade day's talks read (step 5a), built once a day: each team's eyes (its scouts through the
 * view ahead), the market's prices, the franchise quarterbacks, the landing reads and class grades (5c).
 * The user's desk builds the same for the day the user acts (step 6a).
 */
export function marketContext(
  config: TradeStepsConfig, ahead: AheadView, classRead: ReturnType<typeof classReads>, people: LeaguePeople, day: MarketDay,
  hooks: Pick<MarketContext, "toUser" | "holdForCoach"> = {},
): MarketContext {
  ahead.setToday({ at: day.at, people, rules: day.rules });
  const season = transactionYear(day.at);
  const cap = config.cap(season);
  const skillOf = (t: TeamId) => (config.scouting ?? gmEvaluation)(t, people);
  const skills = new Map(people.teams.map((t) => [t.id, skillOf(t.id)]));
  const rateFor = (team: TeamId): Rate => {
    const judge = ahead.forTeam(team);
    const skill = skills.get(team) ?? 50;
    return (p) => teamGrade(team, p, skill, judge, day.seed, day.season);
  };
  const curves = marketCurves(people.contracts ?? [], people.players, season, config.rate, config.cap, config.priceList);
  const sides = new Map<TeamId, Side>();
  // Step 7: each GM's habits today, read once a GM a day.
  const habitsOf = habitsReader({
    at: day.at, ...(day.state ? { state: day.state } : {}), teamCount: people.teams.length, staff: people.staff ?? [],
    ...(people.coaching ? { staffContracts: people.coaching.world.contracts } : {}),
    ...(people.coaching?.relationships ? { views: people.coaching.relationships } : {}), seed: day.seed,
  });
  const sideOf = (t: Team): Side => {
    const had = sides.get(t.id);
    if (had && had.team === t) return had;
    const s = tradeSide(t, people.staff, day.seed, habitsOf);
    sides.set(t.id, s);
    return s;
  };
  // The league's franchise quarterbacks: the ten best starting quarterbacks by today's rating (the QB exception).
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const qbs = people.teams.map((t) => (t.depthChart.QB ?? [])[0]).map((id) => (id ? byId.get(String(id)) : undefined))
    .filter((p): p is PlayerState => p !== undefined).sort((a, b) => config.rate(b) - config.rate(a)).slice(0, 10);
  // Where each team's picks will land (each GM's read of record and strength) and the class grades (step 5c).
  const drafts = tradeableDrafts(day.at);
  const landing = landingReads(people, day.state, drafts[0]!, day.seed);
  const classOf = classRead(people, day.at, day.seed);
  let places: ReadonlyMap<string, number> | undefined;
  const c: MarketContext = {
    people, at: day.at, rules: day.rules ?? DEFAULT_LEAGUE_RULES, seed: day.seed, cap, capFor: config.cap,
    value: { people, at: day.at, rules: day.rules, curves, rateFor, view: ahead },
    byId, sideOf, franchiseQbs: new Set(qbs.map((q) => String(q.bio.id))),
    drafts, landing, classOf, rawNotProducing: rawNotProducingReader(people.players, config.rate),
    ...(config.user ? { user: config.user } : {}),
    ...(config.unfilled ? { unfilled: config.unfilled } : {}),
    ...(config.weeklyPay === true ? { weeklyPay: true } : {}),
    ...(config.presidentsHand === true ? { starPlace: () => (places ??= talentPlaces(
      [...new Set((people.contracts ?? []).filter((k) => k.ended === undefined).map((k) => String(k.player)))]
        .map((x) => byId.get(x)).filter((p): p is PlayerState => p !== undefined))) } : {}),
    refresh: () => {
      c.byId = new Map(c.people.players.map((p) => [String(p.bio.id), p]));
      c.value = { ...c.value, people: c.people };
      sides.clear();
      c.street?.clear();
      ahead.setToday({ at: day.at, people: c.people, rules: day.rules });
    },
    ...hooks,
  };
  return c;
}

/**
 * Step 5a: one trade day's calls among the computer teams (with the user at the GM's desk, the user's
 * team never calls here: the user calls from the desk). `n` calls are drawn by stance; the league is
 * read afresh after each deal.
 */
export function marketDay(c: MarketContext, rng: Rng, calls: number): FranchiseEvent[] {
  const events: FranchiseEvent[] = [];
  // ADR-105 §5, §4: a team shopping a man who asked out, or over his camp stance, calls more (none without either).
  const weight = (t: Team) => (c.user?.gm && t.id === c.user.team ? 0
    : CALLER_WEIGHT[t.stance ?? "HOLD"] + (blockOf(t, c).length > 0 ? TRADE_REQUEST.callerWeight : 0));
  for (let n = 0; n < calls; n++) {
    const teams = c.people.teams;
    const total = teams.reduce((s, t) => s + weight(t), 0);
    let x = rng.next() * total;
    const caller = teams.find((t) => (x -= weight(t)) < 0) ?? teams[teams.length - 1]!;
    const before = c.people;
    call(caller, c, rng, n, events);
    if (c.people !== before) c.refresh();
  }
  return events;
}

/** The calls a trade day makes: the window's real deals times the calls a deal (a fraction is a draw). */
export function callsToday(config: TradeStepsConfig, at: CalendarStamp, teams: number, rng: Rng): number {
  const expected = windowDeals(at) * CALLS_PER_DEAL * (config.callRate ?? 1) * teams / 32;
  return Math.floor(expected) + (rng.next() < expected - Math.floor(expected) ? 1 : 0);
}
