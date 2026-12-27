/**
 * ADR-085 §4: the league year as day steps in the season's walk (ADR-086 §2).
 *
 *   OFF_EVAL week 1 day 7       re-signing opens (late winter), the season's credited seasons in: cap
 *                               casualties are cut and a team over next season's cap gets under it;
 *                               teams re-sign their own players, making room as they go, and tender
 *                               restricted free agents
 *   OFF_EVAL week 2 day 1       the cap for next season is set (CAP_SET)
 *   OFF_EVAL week 3 day 1       the tag deadline: a last round of re-signing, then one franchise tag
 *   OFF_RESET_FA week 1 day 1   the new league year: deals run out, every team gets under the cap
 *   OFF_RESET_FA week 1 day 2   free agency opens (premium window), then the value window from week 2,
 *   to cut-down day             then the bargain basement from the draft on, the asking prices falling
 *   TRAINING_CAMP week 1 day 1  camp opens (late summer): teams extend men in the last year of their deals
 *
 * The windows are the real ones (owner, 2026-11-07): real teams negotiate with their own free agents
 * from the season's end to the new league year, clearing room as they need it in February and March,
 * tag by a deadline about a week before it, and extend their stars in camp.
 *
 * Computer teams decide everything here. A human team's choices arrive with the screens for them
 * (Iron Rule 6: re-signing, tags, cuts and signings are GM decisions).
 *
 * Constants are CHOSEN (provenance NONE) unless a comment says otherwise.
 */
import {
  compareStamps, createRng, DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type ContractYear, type DeadMoneyCharge, type FranchiseEvent, type LeagueRules, type PlayerContract, type PlayerId, type PlayerState, type Position,
  type SeasonState, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import { isDay, type DayStep, type DayStepContext, type LeaguePeople } from "../season/people.js";
import { STARTERS, WANTED, needAt, type Rate } from "../draft/board.js";
import { seasonsIn } from "../draft/cutdown.js";
import { knownMen, marketError, springSeasonOf } from "./grades.js";
import { DRAFT_DAYS, headCoachEvaluation } from "../draft/steps.js";
import { campViews, type CampRead } from "../draft/campRead.js";
import { aheadOptionsOf, aheadView, gmEvaluation, type AheadCharacter, type AheadDurability, type AheadView } from "./ahead.js";
import type { AgingOptions } from "../players/aging.js";
import { isAvailable } from "../players/injuries.js";
import { capNumber, designatedIn, expireContract, isAfterJune1, isTop51Window, liveIn, payLeft, prorate, proration, releasePlayer, releaseRest, teamCapTotal, withCapHits } from "./money.js";
import { BASE_CAP, CASH_FLOOR, LEAST_DRESSED, MAX_PRORATION_YEARS, MAX_VOID_YEARS, POST_JUNE_1_DESIGNATIONS, RFA_SEASONS, TAG_GROUP, TOP_51, type TenderLevel } from "./rules.js";
import { adjustedCap, restructureFor, seasonRooms, type Book } from "./seasonRoom.js";
import { ROOKIE_SCALE_2026 } from "./rookieScale2026.js";
import { minimumContract, minimumSalary, seasonDealYears, tagContract, tagPrice, tenderPrice } from "./signings.js";
import {
  REAL_STRUCTURE, REAL_TERM_VETERAN, ageFactorAt, apyOf, firstYearShareFor, guaranteedShare, marketCurves, realStructure, termDrawn, valuePlayer,
  veteranContract, type MarketCurves, type PriceList, type TermTable, type Valuation,
} from "./value.js";
import { helpOf, pointPriceAt, pushedOut, valueForMoney, type BackupSeats } from "./valueForMoney.js";
import { seatFuture, type SeatOptions } from "./seatFuture.js";
import { askingPrice, lastPays, lowestPrice, offerWorth, takesMinimum, type LowestPrice, type MarketWindow, type TeamScores } from "./negotiation.js";
import { floorShortfall, planWithFloor, presidentOf, teamCapPlan, type CapPlan } from "./leaning.js";
import { barredAt, outAtCamp, type MedicalRead } from "./medicalRead.js";
import { secondDealShape } from "./secondDeals.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { CAMP_STANCE } from "../personality/rates.js";
import { isReportingDay, raiseOffered, raiseWanted, seasonAsk, stanceLimit, tableReader, talksThisWeek, volatilityOf } from "../personality/stances.js";
import { fancied, hasTheTalks, PRESIDENT_HAND, wantsAName, worthToHim } from "../staff/hand.js";
import { offerReader, type OfferFacts, type OfferReader } from "../personality/offers.js";

/**
 * What a man at each position is worth when a team over the cap picks whom to cut: the draft board's
 * position values as they stood before ADR-086 §15 re-fitted the board's on each position's scale.
 * Kept here, on the plain overall, so the draft's re-fit moves no cut; the cap thread may take up
 * the scaled values.
 */
const CUT_WORTH: Readonly<Record<Position, number>> = {
  QB: 1.3, DE: 1.15, OLB: 1.1, LT: 1.12, CB: 1.08, WR: 1.05, DT: 1.0, RT: 1.0, NT: 0.9,
  TE: 0.95, FS: 0.95, SS: 0.92, LG: 0.93, RG: 0.93, C: 0.95, MLB: 0.9, ILB: 0.88,
  RB: 0.85, FB: 0.55, K: 0.5, P: 0.45, LS: 0.35,
};

export type CapForSeason = (season: number) => number;

export const LEAGUE_YEAR_DAYS = {
  /**
   * Re-signing opens a week after the season: February's cap cuts, then the first round. It comes after
   * the season's credited seasons are in (the draft order's day, `DRAFT_DAYS.order`), so a man who has
   * just played out his fourth season is judged as the unrestricted free agent he is about to be.
   */
  reSignOpens: { phase: "OFF_EVAL", week: 1, day: 7 },
  capSet: { phase: "OFF_EVAL", week: 2, day: 1 },
  /** The franchise tag's deadline, about a week before the new league year, after re-signing's last round. */
  reSign: { phase: "OFF_EVAL", week: 3, day: 1 },
  newYear: { phase: "OFF_RESET_FA", week: 1, day: 1 },
  postDraft: { phase: "OFF_DRAFT", week: 4, day: 1 },
  /** Camp opens: teams extend the men in the last year of their deals. */
  campExtensions: { phase: "TRAINING_CAMP", week: 1, day: 1 },
} as const;

/**
 * Signings that count toward compensatory picks (ADR-086 §5): before the post-draft day. The real
 * cutoff is a date in early May, just after the draft.
 */
export function countsForComp(day: CalendarStamp): boolean {
  return day.phase.startsWith("OFF_") && compareStamps(day, { ...LEAGUE_YEAR_DAYS.postDraft, season: day.season }) < 0;
}

export const MARKET = {
  /** Days the market runs in the premium window (OFF_RESET_FA week 1). */
  premiumDays: [2, 3, 5] as readonly number[],
  /** Rounds of offers each market day. */
  rounds: 8,
  /** Seats kept on the 90 for the draft's picks before it is made. */
  draftSeats: 9,
  /**
   * Step 14, §3.3 (owner's okay, 2026-11-06): seats also kept before the draft for the undrafted rookies
   * signed after it. COUNTED: about 16 undrafted rookie deals a team a year, 2022-25 (OverTheCap's
   * contract histories, nflverse).
   */
  undraftedSeats: 16,
  /** A player a team wants back: he makes its 53 by its own grade. */
  keepIfOnWanted: true,
  /** Percentile at or above which a declined star is franchise-tagged, if the team can afford it. */
  tagPercentile: 0.85,
  /** Is an upgrade worth chasing: grade over the team's starter by this much. */
  upgradeMargin: 3,
  /** A team pays up to its own value times this, more when the need is great. */
  offerBase: 0.95,
  offerNeed: 0.15,
  /**
   * Step 12: a team short of room may let a lesser man at the position go to sign a better one, if
   * cutting him leaves at most this share of the cap in dead money (all seasons). CHOSEN: 2% (about
   * $6M in 2026) brought dead money to about $29M a team over five years (real about $34M).
   */
  swapDeadMost: 0.02,
  /**
   * The new league year: teams restructure and cut to have room for their draft class, the in-season
   * cushion and this share of the cap for free agency (real teams clear space in February and March).
   * Step 11: real teams' new-team deals of $2M+ add up to about 20% of the cap a team a year, in
   * yearly value (counted, OverTheCap 2021-2025: 17.9 to 24.0%). Step 9's $35M was 11% (judgment).
   */
  freeAgencyShare: 0.2,
  /**
   * The most of next season's overage a team holds back now (share of next season's cap): about the
   * 49ers' $31.5M over 2027 against a $301M cap, the largest case in the owner's note (REPORTED case,
   * its use as the bound is judgment).
   */
  lookAheadMost: 0.1,
  /** Camp extensions: the lowest place in his position's market a player is extended at. */
  extendPercentile: 0.4,
  /** ...while his age leaves at least this much of his price in the new deal's first year (`ageFactorAt`, read at his age for the rules: `AheadView.ruleAge`). */
  extendAgeFactor: 0.9,
  /** A drafted player may sign a new deal once this many seasons are done (the real CBA rule). */
  rookieExtensionSeasons: 3,
  /** A cap casualty: a veteran worth less than this share of his cap number this year, when cutting him saves money. */
  casualtyShare: 0.5,
  /** ...and saves at least this much (dollars). */
  casualtySaving: 2_000_000,
  /** A cap casualty is designated post-June-1 only when that moves at least this much dead money to next year. */
  designateLater: 2_000_000,
  /** Void years a restructure may add (the bonus never spreads past five years). */
  maxVoidYears: MAX_VOID_YEARS,
} as const;

/**
 * Free agency's room bids (`LeagueYearConfig.roomBids`, ADR-085 "Unspent cap room's fixes", switched off by
 * default): a team with spare room (its room after its reserve, as a share of the cap) pays up to its limit times
 * 1 + `perShare` x that share, and counts a dollar of a man's cost at 1 / (1 + `perShare` x that share) of a
 * dollar of his help. Sized on the real count (COUNTED, one year, a rough fit): the half of real teams that
 * carried the most room into 2026 (8.4% of the cap against 2.2%, 6.2 points more) charged 11% more of the cap
 * for that year's new deals (OverTheCap's cap space table and contracts), about 1.8% more a point of room; so a
 * team with a tenth of the cap spare bids 18% more.
 */
export const ROOM_BIDS = { perShare: 1.8 } as const;

/** The deal-length table a league year reads (`veteranTerms`); absent, `REAL_TERM`. */
const termsOf = (config: LeagueYearConfig): TermTable | undefined => (config.veteranTerms === true ? REAL_TERM_VETERAN : undefined);

/**
 * How long a deal paid `apy` a year runs (`veteranTerms`): with veterans' lengths, drawn from real veteran deals that
 * size signed by men his age (`termDrawn`, at his age for the rules), on a stream of its own for the league year, the
 * team and the man, so a team offers him the same length each day; without, the valuation's own length (`v.years`),
 * read at the price his grade fetches.
 */
function yearsAtPay(config: YearConfig, v: Valuation, team: TeamId, p: PlayerState, apy: number, cap: number, seed: string, season: number): number {
  if (config.veteranTerms !== true) return v.years;
  const u = createRng(seed, `deal-length|${season}|${String(team)}|${String(p.bio.id)}`).next();
  return termDrawn(config.ahead.ruleAge(team, p), apy / cap, u);
}
/** How the league year counts backup seats (`backupStarts`); absent, a tenth of a starter each. */
const backupsOf = (config: LeagueYearConfig): BackupSeats | undefined => (config.backupStarts === true ? "starts" : undefined);

export interface LeagueYearConfig {
  /** Today's rating: the market's curves and the depth charts. Decisions judge a man ahead (`ahead`). */
  rate: Rate;
  cap: CapForSeason;
  /**
   * A team's evaluator skill, 0..100. Default (step 13, owner's answer 1a): its GM's talent evaluation;
   * with no GM seated, its head coach's (as the draft reads it); 50 without a staff.
   */
  scouting?: (team: TeamId, people: LeaguePeople) => number;
  /** Step 13: the view ahead, shared with the draft's cut-down in a season's walk (default: one of the year's own over `rate`). */
  ahead?: AheadView;
  /**
   * The first season whose camp extends anyone (default: every season). A league read from a file
   * taken after camp (the stand-in league's contracts are as of 23 October) starts the season after,
   * since that camp's extensions are already in its deals.
   */
  campExtensionsFrom?: number;
  /**
   * Step 14, how free agency sets prices (design "Free agency: prices from the offers", 2026-11-07).
   * "calendar", the default: the date sets a free agent's ask (`WINDOW_ASK`, `BARGAIN_WEEKLY`), each
   * team calls its biggest bargain first, offers stop at the ask, and from the draft a man no team can
   * fit drops his ask to the roomiest team's room between a day's rounds. "offers": the four rules of
   * `freeAgency` (no price by the date; a team calls first the man who would help it most; teams that
   * want the same man bid; a man no offer met comes down overnight to the most a team that wanted him
   * would pay). Built switched off while the middle class is looked at.
   */
  marketPrices?: "calendar" | "offers";
  /**
   * Step 14, how the market prices a man all year (`PriceList`): his re-signing, his extension, his
   * market, and cut-down day (a season's walk passes it to the draft's). "rank", the default: the pay of
   * the man at his place in the market. "typical": what men rated like him earned on the 2026 market
   * (`TYPICAL_PAY_2026`), grown with the cap. The cap check sets it with free agency's "offers" prices,
   * one switch, built off.
   */
  priceList?: PriceList;
  /**
   * Step 14, scouting veterans by their tape (owner's pick, 2026-11-28): a team's error grading a man
   * shrinks with the seasons he has played, as real teams judge a veteran from years of NFL games and a
   * young man from little (`teamGrade`, `TAPE_SEASONS`). A rookie is graded as before. Built switched off
   * (default false) for the joint tuning with the aging work.
   */
  veteranTape?: boolean;
  /**
   * Step 13's seasons view (the spring fix, 2026-11-28; `AheadOptions.seasons`): the view this year makes
   * for itself judges a man at the middles of the seasons ahead, so the market and cut-down day judge
   * the same seasons. Built switched off (default false) for the joint tuning with the aging work.
   */
  aheadSeasons?: boolean;
  /**
   * Step 13's view for a man on his rookie deal (2026-12-03; `AheadOptions.rookieDeals`): every team
   * judges him over the seasons his rookie deal has left when that is longer than its usual years (three
   * at most), so cut-down day and the market weigh a pick over the years his team holds him at rookie
   * pay. Built switched off (default false) for the joint tuning with the aging work.
   */
  aheadRookieDeals?: boolean;
  /**
   * The aging options the view this year makes for itself foresees (ADR-087 §12.11 M2; `AheadOptions.aging`).
   * A season's walk gives the players' steps' own (`runSeason`); absent, today's rules.
   */
  aheadAging?: AgingOptions;
  /**
   * Step 14 (durability, the owner's yes of 2026-11-27; built switched off): teams weigh the games each man
   * is expected to be fit for in every decision that reads the view ahead (`AheadDurability`), with the
   * players' injuries on. `"truth"`: his true durability, the upper bound of what a GM could see;
   * `"record"`: a GM's read of his own injury record (needs `PlayerStepsConfig.keepInjuryRecord`). A
   * season's walk builds the views with it (`runSeason`, through `aheadDurability`); with the players'
   * injuries off there is nothing to weigh and it does nothing. Absent, the default: off (every man
   * judged healthy, as before).
   */
  durability?: AheadDurability["sight"];
  /**
   * The durability the view this year makes for itself weighs (`AheadOptions.durability`). A season's
   * walk builds it from `durability` and the players' injury step (`runSeason`); absent, none.
   */
  aheadDurability?: AheadDurability;
  /**
   * ADR-105 §8 (its build step 6): the character reader the view this year makes for itself weighs men by
   * (`AheadOptions.character`): each GM's tolerances, and the men off his list, who get no deal from his team here.
   * A season's walk builds it with `personality.tolerances` (`runSeason`); absent, nobody's character counts.
   */
  aheadCharacter?: AheadCharacter;
  /**
   * The seat pieces (`seatFuture.ts`, the owner's answer of 2026-11-27; built switched off): `future`, a
   * man's coming seasons on his deal over their pay count for him in free agency, and against a signing
   * for the men it would put off the 53 or let go ("wide" or "view", the GM's doubt); `cost`, a newcomer
   * who takes a man's seat is costed against what that man's cut saves; `picks`, before the draft free
   * agency counts a team's coming picks at their positions, as re-signing day does (§3.4). A season's walk
   * hands `future` to the draft's cut-down too, unless the draft brings its own (`DraftStepsConfig.seatFuture`).
   * Absent, all off.
   */
  seat?: SeatOptions;
  /**
   * Free agency's "offers" prices (`marketPrices`), rule 4 heard only from the teams that could sign him
   * (the cap doc, "Prices, fixed on the team side", 2026-11-29): overnight, a man's ask comes down to the
   * most a team with room for him would pay, its offer or, when it finds him worth less than it would
   * offer, the pay at which he would be worth his price. A team that cannot fit him no longer lowers it,
   * as a real agent hears what teams would pay and does not cut his price for a team with no money. Built
   * switched off (default false) for the joint tuning with the aging work; "calendar" prices ignore it.
   */
  asksFromBidders?: boolean;
  /**
   * Step 14, the shared medical read (the cap doc's "Health, tried in scratch", 2026-11-30;
   * `medicalRead.ts`): a man who lost many regular-season weeks to injury in the season just played is
   * not cleared, by any team, with a chance that grows with the weeks lost, and signs nowhere until the
   * next season ends unless he has signed some deal since. `runSeason` hands it to the draft's cut-down
   * and season's signings and to the players' emergency signings, so every signing path reads the same.
   * It reads the players' injuries. Built switched off (default absent) for the joint tuning with the
   * aging work. Its part for men under contract (`underContract`, the owner's yes of 2026-12-01): a man
   * his team's doctors do not clear is out at camp, is not extended there, and on cut-down day cannot win
   * a place on its 53 (`medicalRead.ts`, `outAtCamp`).
   */
  medicalRead?: MedicalRead;
  /**
   * Step 14, the small walk-away (the cap doc's "A walk-away, tried in scratch", 2026-11-30;
   * `negotiation.ts`'s `lowestPrice`): past an age, the least a man will sign for is a share of his last
   * deal's pay a year around a draw of his own, a floor under his ask on re-signing day, at camp
   * extensions and in free agency; a man whose least is above his minimum also turns down every minimum
   * deal (the fill after cut-down, cut-down day's street market and practice squads, the season's
   * signings and the emergency signings, which `runSeason` hands it to). Built switched off (default
   * absent) for the joint tuning with the aging work.
   */
  lowestPrice?: LowestPrice;
  /**
   * ADR-102 step 2: the players read their own personality sheets (their needs) in contract talks: their
   * asks and how they weigh each offer. Off (the default, absent): every man reads the placeholder sheet,
   * as before the sheets were filled (`players/sheet.ts`).
   */
  personality?: boolean;
  /**
   * ADR-105 §8 (its build step 6), with `personality`: each man weighs an offer by every need of his with facts
   * behind it, what the team itself is to him beside the five every offer weighs (`personality/offers.ts`), when
   * his team re-signs or extends him and in free agency, where a team also calls sooner a man it has ties to
   * (`knownHelp`). `runSeason` sets it with `personality.signings`. Absent, the default: only the five weigh, and
   * nobody's ties, as before.
   */
  wholeSheet?: OfferFacts;
  /**
   * ADR-105 §10.2 (its build step 8), with `personality`: a hands-on president may take a star's camp talks over himself,
   * and in the market's opening days sign a man his GM passed on (`staff/hand.ts`). `runSeason` sets it with
   * `personality.presidentsHand`. Absent, the default: no president steps in.
   */
  presidentsHand?: boolean;
  /**
   * ADR-105 §4 (step 9), with `personality`: the players take camp stances, so on camp's reporting day each team's read of
   * whom it would give a new deal or a raise is noted for them (`campWants`). `runSeason` sets it with
   * `personality.holdouts`. Absent, the default: nothing is noted.
   */
  campStances?: boolean;
  /**
   * Step 14's re-signing bids (the cap doc's "Whose men teams keep", 2026-12-05; the owner's yes of
   * 2026-12-18): on re-signing day a team prices its offer to its own free agent as free agency prices a
   * deal (step 12): never more than he asks, than its limit (its value of him, need counted) or than he
   * is worth to it (the pay at which his value for money is nil, §3.1), and never less than his minimum.
   * Without it a team offers its full value of him, and lets him go to the market without an offer when
   * he is worth less than that to it. Either way a man worth less than his minimum to it goes to the
   * market, its last man at a starting seat is offered its full value, and only a man worth his full
   * value may be tagged. Built switched off (default absent or false).
   */
  resignBid?: boolean;
  /**
   * Real teams' cap habit A (ADR-085, "Real teams' cap habits", 2026-12-18): a team plans by its
   * effective cap space, as front offices and OverTheCap count it: the room left once a full roster is
   * signed. Each place short of one (51 men under contract in the offseason's top-51 count, the roster
   * limit in the season) costs a minimum man, so getting under the cap means room to field a full
   * roster, and a cut saves only what the man costs above the man at his own minimum who takes his
   * place. Without it a team over the cap strips cheap depth first, each cut looking like a saving.
   * On by default; `false` turns it off.
   */
  fullRoster?: boolean;
  /**
   * Habit B: a deal that costs more to cut than it saves is left alone. After June 1 a cut's bonus and
   * guarantees still to come land on next season's cap; the cap checks then count that against what
   * the cut saves this season, as cut-down day does (`DraftStepsConfig.uncuttable`). On by default;
   * `false` turns it off.
   */
  uncuttable?: boolean;
  /**
   * The own read (cut-down day's dead money, 2026-12-24): a team reads the men it had last season
   * (`knownMen`) without its scouts' error in its spring's calls (re-signing day, getting under the cap,
   * free agency and camp extensions), as it has watched them practice and play; the camp read does the
   * same with `CampRead.ownRead`. Everyone new to it, it still reads through its scouts. Built switched
   * off (default absent or false).
   */
  ownRead?: boolean;
  /**
   * The extension read (cut-down day's dead money, 2026-12-24): camp extensions grade each man as cut-down
   * day will (through `campRead` when set, by the view ahead when not), and extend only a man who makes the
   * 53 by that grade, as re-signing day keeps only such men. Without it the extension grades him on the
   * coming spring's draw, so a man extended on the first day of camp could be cut on cut-down day.
   * Built switched off (default absent or false).
   */
  extensionRead?: boolean;
  /**
   * Own young stars' second deals (ADR-085, 2026-12-25, the owner's pick "Build all three, then grade"): how a
   * team extends its own man before his deal runs out, at camp and in its answer to a camp stance. The new deal
   * starts light on the cap as real second deals do (`secondDealShape`: the season it takes over counts 0.38 of
   * its yearly average, the next 0.69, the rest share what is left), and when the team checks that the deal's
   * second season fits it counts the room it leaves this season, which rolls over into the next under the real
   * rule. At camp it extends only a man it sees as one of its starters (`wouldStart`, by the grade camp's
   * extensions read him on); the rest come to re-signing day as anyone whose deal is ending. Without it the new
   * deal counts more in the season after signing than in the one it takes over, and the check reads next
   * season's room alone, less the cushion (but in its answer to a camp stance, which counts the room it leaves
   * either way, ADR-105 §4). Built switched off (default absent or false).
   */
  secondDeals?: boolean;
  /**
   * Unspent cap room's fixes (ADR-085, 2026-12-26, the owner's pick "Merge off, then dig"), each built switched off
   * (default absent or false). `roomBids`: in free agency a team with spare room pays more, as real teams with room
   * do: its limit for a man rises with its room left after its reserve (`ROOM_BIDS`, a share of the cap of room
   * adding `perShare` times that share), and value for money counts each dollar of his cost at the same discount.
   * Without it a team bids the same with $1M of room as with $60M, so room it does not need piles up.
   */
  roomBids?: boolean;
  /**
   * `veteranTerms`: a veteran's deal runs as long as real veterans' deals its size (`REAL_TERM_VETERAN`, counted
   * without the rookie deals). Without it the lengths read `REAL_TERM`, whose small deals average 1.4 to 1.85
   * years because four-year rookie deals are counted in, so a role veteran of 28 or younger paid 0.5% to 2% of
   * the cap signs for two years, where most real ones sign for one (93% of veteran deals of 0.5% to 1% of the
   * cap, 62% of those of 1% to 2%). Each deal's length is drawn at the pay it is signed for from real veteran
   * deals that size signed by men his age (`REAL_TERM_MIX_VETERAN`): in free agency, in re-signing and in camp
   * extensions, where the pay may be his ask or the team's limit, far below the price his grade fetches, at which
   * the valuation reads its own length, and where a set length by age gave two years at the minimum to men who
   * read 24 or younger, whom real teams sign for one (87% of real veterans 25 or younger paid up to 1% of the cap).
   */
  veteranTerms?: boolean;
  /**
   * `backupStarts`: value for money counts each backup seat at the share of games its man would start when the men
   * ahead of him are hurt (`backupStartShare`, real players missing about 18% of game weeks): the first backup
   * behind one starter 18%, behind three 45%; the second 3% to 15%. Without it every backup seat counts a tenth of
   * a starter, so a team will rarely pay a backup more than the minimum.
   */
  backupStarts?: boolean;
  /**
   * `rosterSwaps`: in free agency a team with no place left on its roster may still sign a man who would make its 53 by a
   * clear margin (`MARKET.upgradeMargin`), letting another go to make the place, as real teams do. The man who goes costs
   * it the least: the least dead money (and, with the seat's future, the least of his coming years), then the one furthest
   * under the last man who would make the 53 at his own position. Never a man who would make it, one it signed that day,
   * or one who would leave more dead money than a swap may (`MARKET.swapDeadMost`). Without it a team stops shopping once
   * its places are full, 65 men before the draft (25 of the 90 are kept for the rookies), practice-squad men on futures
   * deals among them, so the teams with the most room ran out of places in the market's first days and carried the room.
   * Built switched off (default absent or false).
   */
  rosterSwaps?: boolean;
  /**
   * Money in the season (ADR-085 step 15 part 3), each built switched off (default absent or false). `weeklyPay`: a
   * base salary is paid in the season's weekly checks, as real ones are. A man signed in the season (off the street or
   * a squad, or on waivers) counts the checks left, and one let go in it the checks he has earned, or his whole season
   * when he is a vested veteran who was there when it opened (termination pay). Without it both count whole seasons:
   * a team's 17.5 signings a season came to 5.6% of the cap, where their checks left are 2.0%. `runSeason` hands it to
   * every step that signs or lets men go in the season.
   */
  weeklyPay?: boolean;
  /**
   * `seasonRoom`: teams stay under their cap in the season, as real ones must every day of it. The fund a team keeps for
   * its in-season moves (the cap plan's cushion, $5M to $10M in 2026) grows with the cap; on the day after cut-down day
   * it restructures toward it once its 53 is set; in the season's moves it signs nobody it has no room for, making room
   * by restructuring when a place on its 53 is open, and leaves the place open when it cannot (`cap/seasonRoom.ts`,
   * `draft/reserve.ts`); a team that had to sign a man to field a side makes the room the same day; and what a team is
   * still over by comes off its next cap. Around cut-down day it claims and signs only within its room, fills its bench
   * with rookies when it has none left, and always has the men a club must dress (`LEAST_DRESSED`); a retirement before
   * June 1 is filed after it (`ReleaseOptions.filedAfterJune1`). Without it the fund stays in 2026's dollars, the season's signings never read
   * the cap, and the year's turn forgives what a team is over. Needs the season's own moves (`DraftStepsConfig.injuredReserve`).
   */
  seasonRoom?: boolean;
  /** The camp read the season plays (`DraftStepsConfig.campRead`), for the extension read; absent, none. */
  campRead?: CampRead;
}

/** The year's config with its view ahead, and with the whole sheet read (`wholeSheet`) what each team is to a man. */
interface YearConfig extends LeagueYearConfig {
  readonly ahead: AheadView;
  readonly offers?: OfferReader;
}

/** ADR-105 §8: is he off the list of `team`'s GM, who then offers him no deal? Nobody is with the GMs' tolerances off. */
const offList = (config: YearConfig, team: TeamId, p: PlayerState): boolean => config.ahead.offList?.(team, p) === true;

/** What `team` is to him beside its offer's own terms, for `offerWorth` (`wholeSheet`; without it, nothing). */
function teamSide(config: YearConfig, team: TeamId, p: PlayerState, own: boolean): { more?: TeamScores } {
  return config.offers === undefined ? {} : { more: config.offers.scores(team, p, own) };
}

// ---------- shared helpers ----------

/** Scouting by tape (`LeagueYearConfig.veteranTape`; `grades.ts`). */
export { TAPE_SEASONS } from "./grades.js";

/**
 * A team's grade of a player this offseason: the truth plus its evaluator's error (as the draft board;
 * `marketError`, the draw the camp read makes too). With `tape`, the error shrinks with his seasons in
 * the league (`TAPE_SEASONS`); the draw is the same.
 */
export function teamGrade(team: TeamId, p: PlayerState, skill: number, rate: Rate, seed: string, season: number, tape = false): number {
  return rate(p) + marketError(team, p, skill, seed, season, tape);
}

/**
 * A team's grade of a man in its spring's calls: `teamGrade`, or, with the own read, its view of him
 * (`rate`) when he is one of `own`, the men it had last season (`knownMen`).
 */
function springGrade(team: TeamId, skill: number, rate: Rate, seed: string, season: number, tape: boolean, own: ReadonlySet<string> | undefined): Rate {
  return (p) => (own?.has(String(p.bio.id)) ? rate(p) : teamGrade(team, p, skill, rate, seed, season, tape));
}

/** A team's win share in a finished season, 0..1 (0.5 when unknown). */
export function winShareOf(team: TeamId, state: SeasonState | undefined): number {
  const row = state?.standings.find((r) => r.team === team);
  if (!row) return 0.5;
  const { wins, losses, ties } = row.overall;
  const games = wins + losses + ties;
  return games === 0 ? 0.5 : (wins + ties / 2) / games;
}

const signedEvent = (c: PlayerContract): FranchiseEvent => ({
  type: "CONTRACT_SIGNED",
  payload: {
    player: c.player, team: c.team, ...(c.kind ? { kind: c.kind } : {}), years: c.years.filter((y) => !y.voidYear).length,
    value: (c.signingBonus ?? 0) + c.years.reduce((s, y) => s + y.baseSalary, 0),
    guaranteed: Math.round(guaranteedShare(c) * ((c.signingBonus ?? 0) + c.years.reduce((s, y) => s + y.baseSalary, 0))),
  },
});

/**
 * Room left at the end of a league year, every deal counted: what a team carries into the next. A team over its cap
 * carries nothing, or with the season's room (`seasonRoom`) what it is over by, off its next cap.
 */
function unusedRoom(team: TeamId, season: number, people: Pick<LeaguePeople, "capCarryover">, book: Book, config: Pick<LeagueYearConfig, "cap" | "seasonRoom">): number {
  const room = adjustedCap(team, season, people, config.cap) - teamCapTotal(team, season, book.contracts, book.dead).total;
  return config.seasonRoom === true ? room : Math.max(0, room);
}

/** A team's cap plan for a league year (`teamCapPlan`): with the season's room, its in-season fund grows with the cap. */
const planFor = (team: TeamId, season: number, staff: readonly StaffState[] | undefined, config: Pick<LeagueYearConfig, "cap" | "seasonRoom">): CapPlan =>
  teamCapPlan(team, staff, config.seasonRoom === true ? config.cap(season) : undefined);

/**
 * Step 11: a back-loaded deal's second year must fit the season after's room, as a front office checks
 * before it signs: that season's top 51, less the team's cushion and the free-agency room it will want
 * that March (it does not spend next year's free-agency money now). A one-year deal always passes.
 * `own`: a deal with one of the team's own men (a re-signing or an extension) keeps only the cushion.
 * Next March's free-agency room is money to replace men like him, so a team keeping him does not hold
 * it back from him, as real teams keep their own before they shop.
 * `carried`: room the team will bring into that season from this one (own young stars' second deals,
 * `LeagueYearConfig.secondDeals`, and its answer to a star holding out or in, ADR-105 §4: what it leaves
 * unspent now rolls over); none unless given.
 */
function secondYearFits(team: TeamId, c: PlayerContract, book: Book, cap: CapForSeason, plan: CapPlan, totals?: Map<number, number>, own = false, carried = 0): boolean {
  return secondYearShort(team, c, book, cap, plan, totals, own, carried) <= 0;
}

/** How far a deal's second year is over the room of its season, as `secondYearFits` reads it: nothing or less when it fits. */
function secondYearShort(team: TeamId, c: PlayerContract, book: Book, cap: CapForSeason, plan: CapPlan, totals?: Map<number, number>, own = false, carried = 0): number {
  const y = c.years.filter((x) => !x.voidYear)[1];
  if (!y) return 0;
  const keep = plan.cushion + (own ? 0 : plan.marchRoom * MARKET.freeAgencyShare * cap(y.season));
  // `totals` keeps a team's top-51 totals by season while its book does not change (one team's pass in a round).
  let total = totals?.get(y.season);
  if (total === undefined) { total = teamCapTotal(team, y.season, book.contracts, book.dead, { top51: true }).total; totals?.set(y.season, total); }
  return capNumber(y) - (cap(y.season) - total - keep + carried);
}

/**
 * The cap room a team has for a season, keeping `reserve` free. `carry` is what it brings into that
 * season. A team looks a year ahead: when its deals for the next season already add up to more than
 * that season's cap, it keeps part of the gap unspent now, to roll it over (`lookAhead`, from the
 * president's leaning). The season's own total counts its 51 biggest deals, as the league does until the
 * first game; `everyDeal` counts them all, as it does from then on.
 */
function roomFor(
  team: TeamId, season: number, book: Book, cap: CapForSeason, reserve: number, carry: number, lookAhead: number, at?: CalendarStamp, everyDeal = false,
): number {
  // Next season as it will count next March: the top 51. A team holds back at most the size of the
  // largest real case reported (step 11); more than that, it clears next March as real teams do.
  const over = teamCapTotal(team, season + 1, book.contracts, book.dead, { top51: true }).total - cap(season + 1);
  const ahead = Math.min(Math.max(0, over), MARKET.lookAheadMost * cap(season + 1));
  return cap(season) + carry - teamCapTotal(team, season, book.contracts, book.dead, { top51: !everyDeal, ...(at ? { at } : {}) }).total - reserve
    - lookAhead * ahead;
}

/**
 * Room to keep for a team's coming draft class: its picks' first-year cap numbers, estimated at each
 * round's average slot of the rookie scale (a quarter of the deal, grown with the cap). Untraded
 * picks are not listed in `people.picks`, so a team holds its own unless someone else does.
 */
export function rookieReserve(team: TeamId, draft: number, people: LeaguePeople, rules: LeagueRules, cap: CapForSeason): number {
  const byRound = picksHeld(team, draft, people, rules);
  let total = 0;
  for (let r = 1; r <= byRound.length; r++) {
    const held = byRound[r - 1]!;
    const slots = ROOKIE_SCALE_2026.slice((r - 1) * 32, r * 32);
    const avg = slots.length ? slots.reduce((a, s) => a + s[0], 0) / slots.length : ROOKIE_SCALE_2026.at(-1)![0];
    total += held * avg / 4 * cap(draft) / BASE_CAP;
  }
  return Math.round(total);
}

const playersOf = (t: Team, byId: ReadonlyMap<string, PlayerState>): PlayerState[] =>
  t.roster.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);

/** Depth charts rebuilt from the roster, best first by `rate` (cut-down day reorders again). */
function withDepth(t: Team, byId: ReadonlyMap<string, PlayerState>, rate: Rate): Team {
  const depthChart: Partial<Record<Position, PlayerState["bio"]["id"][]>> = {};
  for (const p of playersOf(t, byId).sort((a, b) => rate(b) - rate(a))) (depthChart[p.bio.position] ??= []).push(p.bio.id);
  return { ...t, depthChart };
}

/** Does `grade` make the team's wanted count at his position, by the team's own grades? */
/** How many picks a team holds in each round of a draft (index 0 = round 1): its own unless traded away, plus those it got. */
function picksHeld(team: TeamId, draft: number, people: Pick<LeaguePeople, "picks">, rules: LeagueRules): number[] {
  const rounds = rules.draft?.rounds ?? DEFAULT_LEAGUE_RULES.draft?.rounds ?? 7;
  const listed = people.picks.filter((p) => p.draft === draft);
  return Array.from({ length: rounds }, (_, i) => {
    const r = i + 1;
    const tradedAway = listed.some((p) => p.round === r && p.originalTeam === team && p.owner !== team);
    return (tradedAway ? 0 : 1) + listed.filter((p) => p.round === r && p.owner === team && p.originalTeam !== team).length;
  });
}

/** Step 14, §3.4: the classes a typical pick of each round is read from, the last this many. CHOSEN. */
export const PICK_SEAT_CLASSES = 3;

/**
 * Step 14, §3.4 (owner's yes, 2026-11-06): what a pick of each round has become in this league, the
 * mean rating today of the picks of that round in the last `PICK_SEAT_CLASSES` classes before `draft`.
 * A round with no such pick is left out.
 */
export function typicalPicks(players: readonly PlayerState[], draft: number, rate: Rate): Map<number, number> {
  const sum = new Map<number, { s: number; n: number }>();
  for (const p of players) {
    const d = p.bio.draft;
    if (typeof d !== "object" || d.year < draft - PICK_SEAT_CLASSES || d.year >= draft) continue;
    const o = sum.get(d.round) ?? { s: 0, n: 0 };
    o.s += rate(p);
    o.n += 1;
    sum.set(d.round, o);
  }
  return new Map([...sum].map(([r, o]) => [r, o.s / o.n]));
}

/**
 * Step 14, §3.4: the seats a team holds on re-signing day for its own coming picks. Each pick is a
 * stand-in man rated what a pick of its round has become here (`typicalPicks`), seated at the position
 * the team needs most that no earlier pick took, rounds in order. Its own free agents are judged with
 * them in the room: whether they make the 53, and what they add for the money.
 */
function pickSeats(
  team: TeamId, kept: readonly PlayerState[], grade: Rate, people: Pick<LeaguePeople, "picks">, draft: number, rules: LeagueRules,
  typical: ReadonlyMap<number, number>,
): Map<Position, number[]> {
  const seats = new Map<Position, number[]>();
  if (typical.size === 0) return seats;
  const need = new Map((Object.keys(WANTED) as Position[]).map((pos) => [pos, needAt(pos, kept, grade)]));
  picksHeld(team, draft, people, rules).forEach((n, i) => {
    const g = typical.get(i + 1);
    for (let k = 0; k < n && g !== undefined; k++) {
      let at: Position | undefined;
      for (const [pos, x] of need) if (!seats.has(pos) && (at === undefined || x > need.get(at)!)) at = pos;
      if (at === undefined) return;
      seats.set(at, [g]);
    }
  });
  return seats;
}

function makesTheRoster(grade: number, position: Position, others: readonly number[]): boolean {
  return others.filter((g) => g > grade).length < WANTED[position];
}

/** Would he start? */
function wouldStart(grade: number, position: Position, others: readonly number[]): boolean {
  return others.filter((g) => g > grade).length < Math.max(1, STARTERS[position]);
}

/** Players' `teamId` set from the teams' lists: on a roster, practice squad or reserve list (ADR-085 step 15 part 2) = that team, else none. */
function placePlayers(players: readonly PlayerState[], teams: readonly Team[]): PlayerState[] {
  const where = new Map<string, TeamId>();
  for (const t of teams) for (const id of [...t.roster, ...(t.practiceSquad ?? []), ...(t.reserve ?? [])]) where.set(String(id), t.id);
  return players.map((p) => {
    const team = where.get(String(p.bio.id));
    if (team !== undefined) return p.teamId === team ? p : { ...p, teamId: team };
    if (p.teamId === undefined) return p;
    const { teamId: _gone, ...rest } = p;
    return rest as PlayerState;
  });
}

// ---------- the steps ----------


export function leagueYearSteps(base: LeagueYearConfig): DayStep[] {
  // Step 13 (owner's rulings, 2026-10-31 and 2026-11-06): every keep, cut, re-sign and signing judges a
  // man ahead, over the years his team's direction sets, through its GM's eyes, and prices a deal on
  // his expected rating across its years (`aheadView`). A man with no growth record reads as today,
  // under today's rules.
  const config: YearConfig = {
    ...base, ahead: base.ahead ?? aheadView(base.rate, aheadOptionsOf(base)),
    ...(base.wholeSheet ? { offers: offerReader(base.wholeSheet, base.rate) } : {}),
  };
  const skillOf = (t: TeamId, people: LeaguePeople) => (config.scouting ?? gmEvaluation)(t, people);
  const steps: DayStep[] = [
    {
      id: "cap-set",
      run: (people, ctx) => {
        if (!isDay(ctx.day, LEAGUE_YEAR_DAYS.capSet)) return undefined;
        return { people, events: [{ type: "CAP_SET", payload: { season: ctx.season + 1, cap: config.cap(ctx.season + 1) } }] };
      },
    },
    {
      id: "re-sign",
      run: (people, ctx) => (isDay(ctx.day, LEAGUE_YEAR_DAYS.reSignOpens) ? reSign(people, ctx, config, skillOf, "opens")
        : isDay(ctx.day, LEAGUE_YEAR_DAYS.reSign) ? reSign(people, ctx, config, skillOf, "deadline") : undefined),
    },
    {
      id: "new-league-year",
      run: (people, ctx) => (isDay(ctx.day, LEAGUE_YEAR_DAYS.newYear) ? newLeagueYear(people, ctx, config, skillOf) : undefined),
    },
    {
      id: "post-draft-compliance",
      run: (people, ctx) => (isDay(ctx.day, LEAGUE_YEAR_DAYS.postDraft) ? complianceCheck(people, ctx, config, skillOf, ctx.season + 1, true) : undefined),
    },
    {
      id: "season-compliance",
      run: (people, ctx) => {
        const cut = ctx.rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!;
        const dayAfter = { phase: cut.phase, week: cut.week, day: cut.day + 1 };
        return isDay(ctx.day, dayAfter) ? complianceCheck(people, ctx, config, skillOf, ctx.season, false, ctx.rules.rosterLimit) : undefined;
      },
    },
    {
      id: "free-agency",
      run: (people, ctx) => {
        const w = marketWindow(ctx.day, ctx.rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!);
        return w ? freeAgency(people, ctx, config, skillOf, w) : undefined;
      },
    },
    {
      id: "camp-extensions",
      run: (people, ctx) => (isDay(ctx.day, LEAGUE_YEAR_DAYS.campExtensions) && ctx.season >= (config.campExtensionsFrom ?? -Infinity)
        ? campExtensions(people, ctx, config, skillOf) : undefined),
    },
  ];
  const today = steps.map((step): DayStep => ({
    ...step,
    run: (people, ctx) => {
      config.ahead.setToday({ at: ctx.day, people, rules: ctx.rules });
      config.offers?.setToday({ at: ctx.day, people });
      return step.run(people, ctx);
    },
  }));
  // ADR-105 §4, §4.1: on camp's reporting day, whom each team would give a new deal or a raise; each week's end of camp, the
  // preseason and the season, the answer to a stance. It sets the view's day itself, only when it has a man to read, so a walk
  // without the stances reads the view on every day as before.
  return [...today, {
    id: "stance-extensions",
    run: (people, ctx) => (config.campStances === true && isReportingDay(ctx.day) ? campWants(people, ctx, config, skillOf)
      : isStanceAnswerDay(ctx.day, ctx.rules) ? stanceExtensions(people, ctx, config, skillOf) : undefined),
  }];
}

/** Which market window a day is in, if the market runs that day (it runs on the first day of each week after the first). */
export function marketWindow(day: CalendarStamp, cutdown: { phase: string; week: number; day: number }): { window: MarketWindow; weeksIntoBargain: number } | undefined {
  if (day.phase === "OFF_RESET_FA" && day.week === 1) return MARKET.premiumDays.includes(day.day) ? { window: "PREMIUM", weeksIntoBargain: 0 } : undefined;
  if (day.day !== 1) return undefined;
  if (day.phase === "OFF_RESET_FA") return { window: "VALUE", weeksIntoBargain: 0 };
  const bargain: CalendarStamp["phase"][] = ["OFF_DRAFT", "OFF_ROOKIES_OTAS", "OFF_SUMMER", "TRAINING_CAMP", "PRESEASON"];
  const i = bargain.indexOf(day.phase);
  if (i < 0) return undefined;
  if (day.phase === cutdown.phase && day.week >= cutdown.week) return undefined;
  // Weeks since the draft opened the bargain basement (phases' lengths are close enough here).
  return { window: "BARGAIN", weeksIntoBargain: i * 4 + (day.week - 1) };
}

/** Is this contract's last real year `season` (it runs out at the next league year)? */
const endsAfter = (c: PlayerContract, season: number): boolean =>
  !c.ended && Math.max(...c.years.filter((y) => !y.voidYear).map((y) => y.season)) === season;

const hasDealIn = (book: readonly PlayerContract[], player: string, season: number): boolean =>
  book.some((c) => String(c.player) === player && liveIn(c, season));

/** A deal he plays under in `season`. A void year only spreads a bonus: nobody plays it, so it is no deal. */
const playsUnderIn = (book: readonly PlayerContract[], player: string, season: number): boolean =>
  book.some((c) => String(c.player) === player && liveIn(c, season) && c.years.some((y) => y.season === season && !y.voidYear));

// ---------- re-signing, tenders and tags (OFF_EVAL) ----------

/**
 * Late winter's re-signing (owner, 2026-11-07: the real windows). On the day it opens, the men the new
 * league year would cut as cap casualties are cut (real teams clear space in February and March;
 * money.ts processes an OFF_EVAL release at the new league year) and a team over next season's cap
 * gets under it. On that day and again at the tag deadline, each team takes its own free agents in
 * value-for-money order: a man it wants who would sign, but who does not fit, gets the room the team
 * can make by restructuring, tried on a copy of the book and kept only when he then fits. At the
 * deadline it tags the best star still unsigned, making room the same way.
 */
function reSign(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number, round: "opens" | "deadline",
): { people: LeaguePeople; events: FranchiseEvent[] } {
  const next = ctx.season + 1;
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const freeAgents = [...people.freeAgents];
  const curves = marketCurves(book.contracts, people.players, next, config.rate, config.cap, config.priceList);
  // Step 14's small walk-away: what each man earned on the deal now running out (`lowestPrice`).
  const pays = config.lowestPrice ? lastPays(book.contracts) : undefined;
  const at = ctx.day;
  // The own read: the men each team had last season, read without its scouts' error.
  const known = config.ownRead === true ? knownMen(book.contracts, springSeasonOf(ctx.day, ctx.season)) : undefined;
  const plan = (t: TeamId) => planFor(t, next, people.staff, config);
  const reserveFor = (t: TeamId) => rookieReserve(t, next, people, ctx.rules, config.cap) + plan(t).cushion;
  const typical = typicalPicks(people.players, next, config.rate);
  // Before the new league year the carryover is not set: the team counts on the room it has now.
  const carries = new Map(people.teams.map((t) => [String(t.id), unusedRoom(t.id, ctx.season, people, book, config)]));
  let teams = people.teams;
  if (round === "opens") {
    const carried: Pick<LeaguePeople, "capCarryover"> = {
      capCarryover: [...(people.capCarryover ?? []), ...people.teams.map((t) => ({ team: t.id, season: next, amount: carries.get(String(t.id))! }))],
    };
    teams = teams.map((t) => {
      const fp = floorPlan(t.id, next, people.staff, carried, book, config);
      return getUnderCap(t, next, ctx, book, byId, freeAgents, config, skillOf(t.id, people), true, carried, {
        want: rookieReserve(t.id, next, people, ctx.rules, config.cap) + fp.cushion + fp.marchRoom * MARKET.freeAgencyShare * config.cap(next),
        curves, plan: fp, restructureTo: 0,
      });
    });
  }
  for (const team of teams) {
    const carry = carries.get(String(team.id))!;
    const p0 = plan(team.id);
    const roomIn = (b: Book) => roomFor(team.id, next, b, config.cap, reserveFor(team.id), carry, p0.lookAhead);
    /**
     * Sign `c` if its first year fits, making room by restructuring when it does not (on a copy of the
     * book, kept only when he then fits); `fits` checks the rest (the second year).
     */
    const signWithRoom = (c: PlayerContract, fits: (b: Book) => boolean): boolean => {
      const need = capNumber(c.years[0]!);
      let b = book;
      if (need > roomIn(book)) {
        b = { contracts: [...book.contracts], dead: book.dead, events: [] };
        const trial = b;
        restructureFor(team.id, next, () => need - roomIn(trial), trial, byId, config.cap, p0.voidYears);
        if (need > roomIn(trial)) return false;
      }
      if (!fits(b)) return false;
      if (b !== book) {
        book.contracts = b.contracts;
        book.events.push(...b.events);
      }
      book.contracts.push(c);
      book.events.push(signedEvent(c));
      return true;
    };
    const skill = skillOf(team.id, people);
    const roster = playersOf(team, byId);
    const grade = springGrade(team.id, skill, config.ahead.forTeam(team.id), ctx.seed, ctx.season, config.veteranTape === true, known?.get(String(team.id)));
    // Kept: every man with a deal for next season (one re-signed when re-signing opened among them)
    // or whose deal does not end now; the rest are its own free agents to be. A deal whose bonus runs
    // on into void years still ends now: the void years are played by nobody, so he is a free agent to be.
    const kept = roster.filter((p) => playsUnderIn(book.contracts, String(p.bio.id), next)
      || !book.contracts.some((c) => String(c.player) === String(p.bio.id) && endsAfter(c, ctx.season)));
    const expiring = roster.filter((p) => !kept.includes(p)).map((p) => ({ p, g: grade(p) }));
    // Step 14, §3.4: seats held for the team's own coming picks count as men at their positions.
    const picks = pickSeats(team.id, kept, grade, people, next, ctx.rules, typical);
    const gradesAt = (pos: Position) => [...kept.filter((k) => k.bio.position === pos).map(grade), ...(picks.get(pos) ?? [])];
    // Step 14, §3.1: the team takes its own free agents in value-for-money order, every man it keeps at
    // his position counted, so the room goes first to the men worth most over their price.
    const worthFirst = new Map(expiring.map((e) => {
      const floor = minimumSalary(next, seasonsIn(e.p, next), config.cap);
      const v = valuePlayer(e.p, e.g, curves, floor, config.cap(next), config.ahead.value(team.id, e.p), termsOf(config));
      return [e, valueForMoney({ position: e.p.bio.position, here: gradesAt(e.p.bio.position), grade: e.g, apy: v.apy, floor, curve: curves.get(TAG_GROUP[e.p.bio.position]), backups: backupsOf(config) })] as const;
    }));
    expiring.sort((a, b) => worthFirst.get(b)! - worthFirst.get(a)!);
    const declined: { p: PlayerState; g: number; percentile: number; prior: number }[] = [];
    for (const { p, g } of expiring) {
      const pos = p.bio.position;
      // Step 14's medical read: a man its doctors did not clear is not kept (nor tendered or tagged).
      if (barredAt(p, people.playerMemory, config.medicalRead, at, book.contracts, ctx.rules.weeksPerSeason)) continue;
      if (!makesTheRoster(g, pos, gradesAt(pos))) continue;
      const cs = seasonsIn(p, next);
      // ADR-105 §4: his rights count his accrued seasons, one fewer for each league year he held out of camp under
      // contract (Article 8 §1(b), `accruedLost`); his minimum pay still counts every credited season.
      const accrued = cs - (people.playerMemory?.personality?.accruedLost?.[String(p.bio.id)] ?? 0);
      // A team does not let its last man at a starting seat walk over next year's room.
      const lastMan = gradesAt(pos).length < Math.max(1, STARTERS[pos]);
      // ADR-105 §8: a man off his own GM's list is not kept, unless he is its last at a starting seat.
      if (!lastMan && offList(config, team.id, p)) continue;
      let signed = false;
      if (accrued < RFA_SEASONS) {
        // Exclusive-rights: a one-year minimum tender he must take.
        const c = { ...minimumContract({ player: p.bio.id, team: team.id, season: next, signedAt: at, creditedSeasons: cs, years: 1, capForSeason: config.cap }), kind: "ERFA_TENDER" as const };
        book.contracts.push(c);
        book.events.push(signedEvent(c));
        signed = true;
      }
      if (accrued === RFA_SEASONS) {
        // A restricted free agent is tendered at the highest level his value covers, when the tender is
        // worth its price to the team (§3.1). One worth less than the lowest tender is not tendered, as
        // real teams let such a man become an unrestricted free agent; it may still re-sign him for
        // less, as any of its own free agents (below).
        const v = valuePlayer(p, g, curves, minimumSalary(next, cs, config.cap), undefined, config.ahead.value(team.id, p), termsOf(config));
        const prior = capNumber(book.contracts.find((c) => String(c.player) === String(p.bio.id) && endsAfter(c, ctx.season))!.years.find((y) => y.season === ctx.season) ?? { season: 0, baseSalary: 0, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 0 });
        const levels: TenderLevel[] = ["FIRST_ROUND", "SECOND_ROUND", "ORIGINAL_ROUND", "RIGHT_OF_FIRST_REFUSAL"];
        const level = levels.find((l) => tenderPrice(l, config.cap(next), prior) <= v.apy);
        if (level) {
          const price = tenderPrice(level, config.cap(next), prior);
          const floor = minimumSalary(next, cs, config.cap);
          if (lastMan || valueForMoney({ position: pos, here: gradesAt(pos), grade: g, apy: price, floor, curve: curves.get(TAG_GROUP[pos]), backups: backupsOf(config) }) >= 0) {
            signed = signWithRoom(oneYear(p, team.id, next, at, price, "RFA_TENDER"), () => true);
          }
        }
      }
      if (!signed && accrued >= RFA_SEASONS) {
        const floor = minimumSalary(next, cs, config.cap);
        const v = valuePlayer(p, g, curves, floor, config.cap(next), config.ahead.value(team.id, p), termsOf(config));
        const full = buildOffer(p, team.id, next, at, v.apy, yearsAtPay(config, v, team.id, p, v.apy, config.cap(next), ctx.seed, next), cs, config.cap, "EXTENSION");
        // What he is worth to the team over his price, at its full value of him (step 14, §3.1).
        const overFull = valueForMoney({ position: pos, here: gradesAt(pos), grade: g, apy: apyOf(full), floor: dealFloor(full, cs, config.cap), curve: curves.get(TAG_GROUP[pos]), backups: backupsOf(config) });
        // Re-signing bids (`resignBid`, switched off): the offer priced as free agency prices a deal.
        const bid = config.resignBid === true && !lastMan;
        // A team does not keep a man worth less to it than his price (step 14, §3.1), unless he is its last
        // man at a starting seat: he goes to the market.
        if (!bid && !lastMan && overFull < 0) continue;
        // Step 14's small walk-away: his ask never goes below the least he will sign for (switched off, his minimum).
        const least = lowestPrice(p, pays?.get(String(p.bio.id)) ?? 0, floor, config.lowestPrice);
        const ask = Math.max(least, askingPrice(p, askValue(p, config, curves, floor, config.cap(next)), "VALUE", 0, floor, ctx.seed, ctx.season, config.personality));
        let offer = full;
        if (bid) {
          // Never more than he asks, than the team's limit (free agency's, step 12) or than he is worth to it,
          // the pay at which his value for money is nil; a man worth less than his minimum goes to the market.
          const most = Math.floor((apyOf(full) + overFull) / 1000) * 1000;
          if (most < floor) continue;
          const need = needAt(pos, kept, config.ahead.forTeam(team.id));
          const limit = Math.max(floor, Math.round(v.apy * (MARKET.offerBase + MARKET.offerNeed * need) / 1000) * 1000);
          const pay = Math.max(floor, Math.min(ask, limit, most));
          offer = buildOffer(p, team.id, next, at, pay, yearsAtPay(config, v, team.id, p, pay, config.cap(next), ctx.seed, next), cs, config.cap, "EXTENSION");
        }
        const worth = offerWorth(p, {
          apy: offer === full ? v.apy : apyOf(offer), guaranteed: guaranteedShare(offer), winShare: winShareOf(team.id, ctx.state),
          starts: wouldStart(g, pos, gradesAt(pos)), ownTeam: true, ...teamSide(config, team.id, p, true),
        }, ask, config.personality);
        if (worth >= 1) signed = signWithRoom(offer, (b) => lastMan || secondYearFits(team.id, offer, b, config.cap, p0, undefined, true));
        // A star who said no may be tagged at the deadline (a restricted free agent has his tenders instead):
        // only one the team found worth its full value of him, as without re-signing bids.
        if (!signed && accrued > RFA_SEASONS && (lastMan || overFull >= 0)) {
          const prior = book.contracts.find((c) => String(c.player) === String(p.bio.id) && endsAfter(c, ctx.season));
          declined.push({ p, g, percentile: v.percentile, prior: prior ? capNumber(prior.years.find((y) => y.season === ctx.season) ?? prior.years.at(-1)!) : 0 });
        }
      }
      if (signed) kept.push(p);
    }
    // At the deadline, one franchise tag: the best player who said no, if he is a star and it fits.
    if (round === "deadline" && ctx.rules.franchiseTagEnabled) {
      const star = declined.find((d) => d.percentile >= MARKET.tagPercentile);
      if (star) {
        const price = tagPrice(star.p.bio.position, "FRANCHISE_TAG", config.cap(next), star.prior);
        const c = tagContract({ player: star.p.bio.id, team: team.id, season: next, signedAt: at, position: star.p.bio.position, kind: "FRANCHISE_TAG", cap: config.cap(next), priorSalary: star.prior });
        // The tag comes just before its signing in the stream, after any restructure that made its room.
        if (capNumber(c.years[0]!) <= price && signWithRoom(c, () => true)) {
          book.events.splice(book.events.length - 1, 0, { type: "TAG_APPLIED", payload: { player: star.p.bio.id, tagType: "FRANCHISE_TAG" } });
        }
      }
    }
  }
  return {
    people: {
      ...people, contracts: book.contracts, deadMoney: book.dead,
      // Only the day re-signing opens cuts anyone.
      ...(round === "opens" ? { teams, players: placePlayers(people.players, teams), freeAgents: freeAgents.filter((id, i) => freeAgents.findIndex((x) => String(x) === String(id)) === i) } : {}),
    },
    events: book.events,
  };
}

// ---------- camp extensions (TRAINING_CAMP week 1 day 1) ----------

/** An extension as the team builds it: in the real shape with own young stars' second deals (`secondDealShape`), else as offered. */
function shapedExtension(config: LeagueYearConfig, fresh: PlayerContract, minimum: number): PlayerContract {
  return config.secondDeals === true ? secondDealShape(fresh, minimum) : fresh;
}

/**
 * The room a team carries into next season from this one once it signs an extension costing it `extra` now:
 * with own young stars' second deals, what is left of this season's room (`room`), which rolls over in full
 * under the real rule; else none, as before.
 */
function carriedRoom(config: LeagueYearConfig, room: number, extra: number): number {
  return config.secondDeals === true ? Math.max(0, room - extra) : 0;
}

/**
 * Late summer (owner, 2026-11-07: the real windows): camp is when real teams extend the men in the
 * last year of their deals, their stars above all, before the season starts. A player the team rates
 * highly and who is still in his prime is extended now. The new deal takes over this season from the
 * old deal's last year, as a real extension tears it up (step 14): what that year has already paid
 * (its roster and workout bonuses) stays in it, and the old deal's bonus money still to count moves
 * into the new deal's real years, so the new bonus spreads from this season (a star whose last year
 * was dear counts less this season). The team takes its stars first and, short of room, restructures
 * other deals as at re-signing.
 */
function campExtensions(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const season = ctx.season;
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  if (book.contracts.length === 0) return undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const curves = marketCurves(book.contracts, people.players, season, config.rate, config.cap, config.priceList);
  // Step 14's small walk-away: what each man earns on the deal he is on (`lowestPrice`).
  const pays = config.lowestPrice ? lastPays(book.contracts) : undefined;
  const at = ctx.day;
  const known = config.ownRead === true ? knownMen(book.contracts, springSeasonOf(ctx.day, season)) : undefined;
  // The extension read: each man graded as cut-down day will grade him: its camp read, with this spring's
  // picks seen through the draft's evaluator as cut-down day sees them (`headCoachEvaluation`, the draft's
  // own when it names no other), or its view ahead.
  const campView = config.extensionRead === true
    ? campViews(config.campRead, config.ahead, { ...people, contracts: book.contracts }, season, headCoachEvaluation, ctx.seed)
    : undefined;
  for (const team of people.teams) {
    const plan = floorPlan(team.id, season, people.staff, people, book, config);
    const carry = adjustedCap(team.id, season, people, config.cap) - config.cap(season);
    const skill = skillOf(team.id, people);
    const roster = playersOf(team, byId);
    const grade = campView
      ? campView(team.id)
      : springGrade(team.id, skill, config.ahead.forTeam(team.id), ctx.seed, ctx.season, config.veteranTape === true, known?.get(String(team.id)));
    const gradesAt = (pos: Position) => roster.filter((k) => k.bio.position === pos).map(grade);
    const oldDeal = (p: PlayerState) => book.contracts.findIndex((c) => String(c.player) === String(p.bio.id) && c.team === team.id && endsAfter(c, season));
    // The men it would extend, its stars first: the room goes to them before the rest.
    const candidates = roster.flatMap((p) => {
      const oi = oldDeal(p);
      const old = oi >= 0 ? book.contracts[oi] : undefined;
      if (!old) return [];
      // Not a deal that started this season (nothing of it to keep), nor a man with another deal for it.
      if (!old.years.some((y) => y.season < season && !y.voidYear)) return [];
      if (book.contracts.some((c, j) => j !== oi && String(c.player) === String(p.bio.id) && liveIn(c, season))) return [];
      const cs = seasonsIn(p, season);
      // A drafted player cannot sign a new deal until his third season is over (the real rookie rule).
      if (old.kind === "ROOKIE" && cs < MARKET.rookieExtensionSeasons) return [];
      // Step 14's medical read for men under contract: no extension for a man its doctors did not clear.
      if (outAtCamp(p, people.playerMemory, config.medicalRead, at, book.contracts, ctx.rules.weeksPerSeason)) return [];
      // ADR-105 §8: nor for one off its GM's list.
      if (offList(config, team.id, p)) return [];
      if (ageFactorAt(config.ahead.ruleAge(team.id, p) + 2) < MARKET.extendAgeFactor) return [];
      const g = grade(p);
      // The extension read: only a man who makes the 53 by the grade cut-down day will give him.
      if (campView && !makesTheRoster(g, p.bio.position, gradesAt(p.bio.position))) return [];
      // Own young stars' second deals: before his deal runs out a team extends only a man it sees as one of its starters.
      if (config.secondDeals === true && !wouldStart(g, p.bio.position, gradesAt(p.bio.position))) return [];
      const floor = minimumSalary(season, cs, config.cap);
      const v = valuePlayer(p, g, curves, floor, config.cap(season), config.ahead.value(team.id, p), termsOf(config));
      return v.percentile < MARKET.extendPercentile ? [] : [{ p, g, cs, floor, v }];
    }).sort((a, b) => b.v.percentile - a.v.percentile);
    const roomIn = (b: Book) => roomFor(team.id, season, b, config.cap, plan.cushion, carry, plan.lookAhead, at);
    for (const { p, g, cs, floor, v } of candidates) {
      const oi = oldDeal(p);
      const old = book.contracts[oi]!;
      const years = yearsAtPay(config, v, team.id, p, v.apy, config.cap(season), ctx.seed, season);
      const fresh = shapedExtension(config, buildOffer(p, team.id, season, at, v.apy, years, cs, config.cap, "EXTENSION"), floor);
      const left = old.years.filter((y) => y.season >= season).reduce((a, y) => a + proration(y), 0);
      const each = prorate(left, fresh.years.filter((y) => !y.voidYear).length);
      const lastYear = old.years.find((y) => y.season === season);
      // What the old deal's last year has paid by camp stays in this season.
      const paid = (y: ContractYear): ContractYear => ({
        ...y,
        ...(lastYear?.rosterBonus ? { rosterBonus: (y.rosterBonus ?? 0) + lastYear.rosterBonus } : {}),
        ...(lastYear?.workoutBonus ? { workoutBonus: (y.workoutBonus ?? 0) + lastYear.workoutBonus } : {}),
      });
      const offer = withCapHits({
        ...fresh,
        years: fresh.years.map((y, i) => (y.voidYear || i >= each.length ? y : { ...(i === 0 ? paid(y) : y), signingBonusProration: y.signingBonusProration + each[i]! })),
      });
      const shortened: PlayerContract = { ...old, years: old.years.filter((y) => y.season < season) };
      // The old deal's last year leaves the books as the new deal's first comes on. A team short of the
      // room for the difference restructures other deals, as at re-signing: tried on a copy of the
      // book, kept only when he signs.
      const extra = capNumber(offer.years[0]!) - (lastYear ? capNumber(lastYear) : 0);
      let b = book;
      if (extra > roomIn(book)) {
        const trial: Book = { contracts: [...book.contracts], dead: book.dead, events: [] };
        restructureFor(team.id, season, () => extra - roomIn(trial), trial, byId, config.cap, plan.voidYears, (c) => String(c.player) === String(p.bio.id));
        if (extra > roomIn(trial)) continue;
        b = trial;
      }
      const carried = carriedRoom(config, roomIn(b), extra);
      if (!secondYearFits(team.id, offer, { ...b, contracts: b.contracts.map((c, j) => (j === oi ? shortened : c)) }, config.cap, plan, undefined, true, carried)) continue;
      // Step 14's small walk-away: his ask never goes below the least he will sign for (switched off, his minimum).
      const ask = Math.max(lowestPrice(p, pays?.get(String(p.bio.id)) ?? 0, floor, config.lowestPrice),
        askingPrice(p, askValue(p, config, curves, floor, config.cap(season)), "VALUE", 0, floor, ctx.seed, ctx.season, config.personality));
      const worth = offerWorth(p, {
        // He weighs the new deal's own pay, not the bonus money it carries over from his old one.
        apy: apyOf(fresh), guaranteed: guaranteedShare(offer), winShare: winShareOf(team.id, ctx.state),
        starts: wouldStart(g, p.bio.position, gradesAt(p.bio.position)), ownTeam: true, ...teamSide(config, team.id, p, true),
      }, ask, config.personality);
      if (worth < 1) continue;
      if (b !== book) {
        book.contracts = b.contracts;
        book.events.push(...b.events);
      }
      book.contracts[oi] = shortened;
      book.contracts.push(offer);
      book.events.push(signedEvent(offer));
    }
  }
  if (book.events.length === 0) return undefined;
  return { people: { ...people, contracts: book.contracts }, events: book.events };
}

// ---------- camp stances' extensions (ADR-105 §4, §4.1; each week's end of camp, the preseason and the season) ----------

/**
 * The days a team answers its camp stances (ADR-105 §4): each week's end of camp and the preseason, and, for a holdout
 * who went on into the season (§4.1), of the regular season but its last (nothing is left of it to play).
 */
export function isStanceAnswerDay(day: CalendarStamp, rules: LeagueRules = DEFAULT_LEAGUE_RULES): boolean {
  if (day.day !== DAYS_PER_WEEK) return false;
  return day.phase === "TRAINING_CAMP" || day.phase === "PRESEASON"
    || (day.phase === "REGULAR_SEASON" && day.week < phaseWeeks("REGULAR_SEASON", rules));
}

/** What a team would give a man on camp's days (ADR-105 §4): a new deal for the years ahead, or a raise for this season alone. */
type CampWant = "YEARS" | "SEASON";

/**
 * ADR-105 §4: how a team reads one of its men on camp's days, for his stance's answer and for whether he takes one. It
 * rates him as camp's extensions rate a man (`campExtensions`): not off its GM's list, on its 53 by the camp read, high
 * enough in his position's market. A man still on his first deal, his rookie deal or one from before he could be a free
 * agent, is due his second: it wants him for the years ahead while he is young enough by the market's age rule as his GM
 * expects him to age, and past that gives him nothing. Everyone else signed his deal as a veteran, and a team pays only a
 * starter past it: years while he is younger still, since they come after the ones his deal has, else a raise for this
 * season, unless it is set to rebuild, as real ones do (`CAMP_STANCE.raise`). Undefined for a man no deal can be made with
 * today: a drafted man before his third season is done, or one its doctors did not clear.
 */
function campReader(people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number, contracts: readonly PlayerContract[]) {
  const season = ctx.season;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const curves = marketCurves(contracts, people.players, season, config.rate, config.cap, config.priceList);
  const known = config.ownRead === true ? knownMen(contracts, springSeasonOf(ctx.day, season)) : undefined;
  const campView = config.extensionRead === true
    ? campViews(config.campRead, config.ahead, { ...people, contracts: [...contracts] }, season, headCoachEvaluation, ctx.seed)
    : undefined;
  const views = new Map<string, { grade: Rate; gradesAt: (pos: Position) => readonly number[] }>();
  const viewOf = (team: Team) => {
    let v = views.get(String(team.id));
    if (v === undefined) {
      const roster = playersOf(team, byId);
      const grade = campView
        ? campView(team.id)
        : springGrade(team.id, skillOf(team.id, people), config.ahead.forTeam(team.id), ctx.seed, ctx.season, config.veteranTape === true, known?.get(String(team.id)));
      const at = new Map<Position, readonly number[]>();
      v = {
        grade,
        gradesAt: (pos) => at.get(pos) ?? at.set(pos, roster.filter((k) => k.bio.position === pos).map(grade)).get(pos)!,
      };
      views.set(String(team.id), v);
    }
    return v;
  };
  const read = (team: Team, p: PlayerState, old: PlayerContract) => {
    const cs = seasonsIn(p, season);
    if (old.kind === "ROOKIE" && cs < MARKET.rookieExtensionSeasons) return undefined;
    if (outAtCamp(p, people.playerMemory, config.medicalRead, ctx.day, contracts, ctx.rules.weeksPerSeason)) return undefined;
    const { grade, gradesAt } = viewOf(team);
    const g = grade(p);
    const pos = p.bio.position;
    const floor = minimumSalary(season, cs, config.cap);
    const v = valuePlayer(p, g, curves, floor, config.cap(season), config.ahead.value(team.id, p), termsOf(config));
    const starts = wouldStart(g, pos, gradesAt(pos));
    const rated = !offList(config, team.id, p) && (campView === undefined || makesTheRoster(g, pos, gradesAt(pos))) && v.percentile >= MARKET.extendPercentile;
    const first = old.kind === "ROOKIE" || cs < CAMP_STANCE.freeAgencySeasons;
    const young = ageFactorAt(config.ahead.ruleAge(team.id, p) + (first ? 2 : CAMP_STANCE.raise.youngFor)) >= MARKET.extendAgeFactor;
    const want: CampWant | undefined = !rated || !(first ? young : starts) ? undefined : young ? "YEARS" : team.direction !== "REBUILD" ? "SEASON" : undefined;
    return { cs, floor, v, starts, want };
  };
  return { byId, curves, read };
}

/** Is this a deal a man could hold out over: one he has played under, and no other live this season (nothing of a deal that started this season to keep)? */
const campDealOf = (contracts: readonly PlayerContract[], id: string, team: TeamId, season: number): number => {
  const i = contracts.findIndex((c) => String(c.player) === id && c.team === team && c.ended === undefined && liveIn(c, season));
  if (i < 0 || !contracts[i]!.years.some((y) => y.season < season && !y.voidYear)) return -1;
  return contracts.some((c, j) => j !== i && String(c.player) === id && liveIn(c, season)) ? -1 : i;
};

/**
 * ADR-105 §3, §4 (step 9): on camp's reporting day, after the day's camp extensions, the men each team would give a new deal
 * or a raise and has not: their agents know it, and the stance step weighs their leverage by it later the same day
 * (`PersonalityMemory.wanted`). Nothing before the personality's memory has started (a walk's first day).
 */
function campWants(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const memory = people.playerMemory;
  if (memory?.personality === undefined || (people.contracts ?? []).length === 0) return undefined;
  config.ahead.setToday({ at: ctx.day, people, rules: ctx.rules });
  const contracts = people.contracts!;
  const { byId, read } = campReader(people, ctx, config, skillOf, contracts);
  const wanted: string[] = [];
  for (const team of people.teams) {
    for (const pid of team.roster) {
      const p = byId.get(String(pid));
      const i = p ? campDealOf(contracts, String(pid), team.id, ctx.season) : -1;
      if (p && i >= 0 && read(team, p, contracts[i]!)?.want !== undefined) wanted.push(String(pid));
    }
  }
  return { people: { ...people, playerMemory: { ...memory, personality: { ...memory.personality, wanted } } }, events: [] };
}

/**
 * ADR-105 §4 and §4.1 (its build step 2): a team's answer to a man holding out or holding in for a new deal, at each
 * week's end of camp and the preseason, and of the season for a holdout who went on into it, before the stance step
 * reads it (`personality/stances.ts`). It talks this week or it does not, sooner the more it won last season
 * (`CAMP_STANCE.table`, step 9). When it does, it extends him at his price, his ask (in the season less a little for each week
 * he has missed, `seasonAsk`), when it wants him for the years ahead as camp's extensions want a man (his grade, his
 * age, his doctors, its room for him and the second year) and his ask is within its limit (`stanceLimit`: its value of
 * him, a little more each week he is not with it); else the stance step has it shop him or wait. An older starter on a deal
 * he signed as a veteran a team not set to rebuild gives a raise for this season, no years added (`CAMP_STANCE.raise`, step 9): the
 * least of the gap to his ask he would take, once it offers as much, inside the same limit and this season's room. Not a tagged man: no
 * long deal for him before the season is over. The room a team keeps in reserve for the season's surprises is his too
 * (step 9: its own star away is one); the check of the deal's second year counts what it leaves unspent this season, which
 * rolls over, and what it could still clear next March. The new deal takes over this season as a camp extension's does
 * (`campExtensions`): what the old deal's year has paid stays in it, and its bonus money still to count moves into the
 * new deal's real years. Signed in the season, its first year counts whole, as every deal signed then does today (the cap
 * never sees the weeks' pay he gave up, §4.1).
 * Nothing runs without a live stance in the personality's memory, so a year without the stances is as before.
 */
function stanceExtensions(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const stances = people.playerMemory?.personality?.stances;
  if (stances === undefined) return undefined;
  const wanted = Object.entries(stances)
    .filter(([, s]) => (s.stance === "HOLDOUT" || s.stance === "HOLD_IN") && s.tagged !== true)
    .sort(([a], [b]) => a.localeCompare(b));
  if (wanted.length === 0) return undefined;
  config.ahead.setToday({ at: ctx.day, people, rules: ctx.rules });
  config.offers?.setToday({ at: ctx.day, people });
  const season = ctx.season;
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  const { byId, curves, read } = campReader(people, ctx, config, skillOf, book.contracts);
  const pays = config.lowestPrice ? lastPays(book.contracts) : undefined;
  const at = ctx.day;
  const table = tableReader(people.staff, season);
  for (const [id, stance] of wanted) {
    const p = byId.get(id);
    const team = people.teams.find((t) => String(t.id) === stance.team);
    if (!p || !team || String(p.teamId) !== stance.team) continue;
    const oi = campDealOf(book.contracts, id, team.id, season);
    if (oi < 0) continue;
    const old = book.contracts[oi]!;
    const seen = read(team, p, old);
    if (seen === undefined) continue;
    const { cs, floor, v, starts, want } = seen;
    const weeks = stance.weeks + 1; // this week's answer counted
    // §10.2: the president may have taken the talks over: his own read decides, not his GM's rules.
    const boss = config.presidentsHand === true ? presidentOf(team.id, people.staff) : undefined;
    const his = boss !== undefined && hasTheTalks(boss, { seed: ctx.seed, season, player: id, weeks, leverage: stance.leverage }) !== undefined ? boss : undefined;
    if (!his && (want === undefined || !talksThisWeek(ctx.seed, at, season, id, table(team)))) continue;
    const price = askingPrice(p, askValue(p, config, curves, floor, config.cap(season)), "VALUE", 0, floor, ctx.seed, ctx.season, config.personality);
    // In the season his price has come down for each week he has missed, never under his minimum (this week counted).
    const ask = Math.max(lowestPrice(p, pays?.get(id) ?? 0, floor, config.lowestPrice),
      stance.season === undefined ? price : Math.max(floor, seasonAsk(price, stance.season.missed + 1)));
    // His team's limit this week: its value of him, a little more each week he is not with it.
    const limit = his ? worthToHim(his, v.apy, { seed: ctx.seed, season, player: id }) : stanceLimit(v.apy, weeks);
    // Its plan with nothing kept in reserve: this is what the reserve is for.
    const plan: CapPlan = { ...floorPlan(team.id, season, people.staff, people, book, config), cushion: 0 };
    const carry = adjustedCap(team.id, season, people, config.cap) - config.cap(season);
    const roomIn = (b: Book) => roomFor(team.id, season, b, config.cap, plan.cushion, carry, plan.lookAhead, at, !isTop51Window(at));
    /** The book with room for `extra` more this season, restructuring the team's other deals if short; undefined when they do not make it. */
    const fitting = (extra: number): Book | undefined => {
      if (extra <= roomIn(book)) return book;
      const trial: Book = { contracts: [...book.contracts], dead: book.dead, events: [] };
      const left = config.weeklyPay === true ? payLeft(at, ctx.rules.weeksPerSeason) : 1;
      restructureFor(team.id, season, () => extra - roomIn(trial), trial, byId, config.cap, plan.voidYears, (c) => String(c.player) === id, left);
      return extra > roomIn(trial) ? undefined : trial;
    };
    const shortened: PlayerContract = { ...old, years: old.years.filter((y) => y.season < season) };
    /**
     * Does the new deal's second year fit, with the room the team could still make next March, as it makes this season's, by
     * restructuring its other deals? Tried on a copy of the book: nothing of next March is done now.
     */
    const fitsNextMarch = (offer: PlayerContract, b: Book, carried: number): boolean => {
      const trial: Book = { contracts: b.contracts.map((c, j) => (j === oi ? shortened : c)), dead: b.dead, events: [] };
      const short = () => secondYearShort(team.id, offer, trial, config.cap, plan, undefined, true, carried);
      restructureFor(team.id, season + 1, short, trial, byId, config.cap, plan.voidYears);
      return short() <= 0;
    };
    const sign = (deal: PlayerContract, b: Book): void => {
      if (b !== book) {
        book.contracts = b.contracts;
        book.events.push(...b.events);
      }
      book.contracts[oi] = shortened;
      book.contracts.push(deal);
      book.events.push(signedEvent(deal));
    };
    if (!his && want === "SEASON") {
      const pay = apyOf(old);
      const share = raiseWanted({ weeks, volatility: volatilityOf(p) });
      if (ask <= pay || raiseOffered({ weeks, leverage: stance.leverage ?? 1 }) < share) continue;
      const raise = Math.round(share * (ask - pay) / 1000) * 1000;
      const b = pay + raise > limit ? undefined : fitting(raise);
      if (b) sign(raisedDeal(old, season, at, raise), b);
      continue;
    }
    if (ask > limit) continue;
    const pay = his ? Math.round(ask * PRESIDENT_HAND.talks.dearer / 1000) * 1000 : ask;
    // For the years ahead: at least one more than his old deal had left.
    const had = old.years.filter((y) => y.season >= season && !y.voidYear).length;
    const years = Math.max(yearsAtPay(config, v, team.id, p, pay, config.cap(season), ctx.seed, season), had + 1);
    const fresh = shapedExtension(config, buildOffer(p, team.id, season, at, pay, years, cs, config.cap, "EXTENSION"), floor);
    const left = old.years.filter((y) => y.season >= season).reduce((a, y) => a + proration(y), 0);
    const each = prorate(left, fresh.years.filter((y) => !y.voidYear).length);
    const lastYear = old.years.find((y) => y.season === season);
    const paid = (y: ContractYear): ContractYear => ({
      ...y,
      ...(lastYear?.rosterBonus ? { rosterBonus: (y.rosterBonus ?? 0) + lastYear.rosterBonus } : {}),
      ...(lastYear?.workoutBonus ? { workoutBonus: (y.workoutBonus ?? 0) + lastYear.workoutBonus } : {}),
    });
    const offer = withCapHits({
      ...fresh,
      years: fresh.years.map((y, i) => (y.voidYear || i >= each.length ? y : { ...(i === 0 ? paid(y) : y), signingBonusProration: y.signingBonusProration + each[i]! })),
    });
    const extra = capNumber(offer.years[0]!) - (lastYear ? capNumber(lastYear) : 0);
    const b = fitting(extra);
    if (b === undefined) continue;
    const carried = Math.max(0, roomIn(b) - extra);
    // Next year's books are his GM's worry, not a president's with the talks in his hands.
    if (!his && !fitsNextMarch(offer, b, carried)) continue;
    const worth = offerWorth(p, {
      apy: apyOf(fresh), guaranteed: guaranteedShare(offer), winShare: winShareOf(team.id, ctx.state),
      starts, ownTeam: true, ...teamSide(config, team.id, p, true),
    }, ask, config.personality);
    if (worth >= 1) sign(offer, b);
  }
  if (book.events.length === 0) return undefined;
  return { people: { ...people, contracts: book.contracts }, events: book.events };
}

/** ADR-105 §4 (step 9): his deal with a raise for this season: the same years from it on, its base up by `raise` and guaranteed. */
function raisedDeal(old: PlayerContract, season: number, at: CalendarStamp, raise: number): PlayerContract {
  const { signingBonus: _paid, ...rest } = old; // the bonus was paid under the old deal; what is left of it on the cap stays in the years
  return withCapHits({
    ...rest, kind: "EXTENSION", signedAt: at,
    years: old.years.filter((y) => y.season >= season).map((y) => (y.season === season && !y.voidYear
      ? { ...y, baseSalary: y.baseSalary + raise, guarantees: { fullyGuaranteed: true } } : y)),
  });
}

function oneYear(p: PlayerState, team: TeamId, season: number, at: CalendarStamp, price: number, kind: PlayerContract["kind"]): PlayerContract {
  return {
    player: p.bio.id, team, signedAt: at, ...(kind ? { kind } : {}),
    years: [{ season, baseSalary: price, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: price }],
  };
}

/** A deal built as real deals at its pay and length are (step 14, `realStructure`), whoever he is. */
function buildOffer(
  p: PlayerState, team: TeamId, season: number, at: CalendarStamp, apy: number, years: number,
  cs: number, cap: CapForSeason, kind: "VETERAN" | "EXTENSION",
): PlayerContract {
  const s = realStructure(apy / cap(season), years, apy <= REAL_STRUCTURE.minimumUpTo * minimumSalary(season, cs, cap));
  return veteranContract({
    player: p.bio.id, team, season, signedAt: at, apy, years, bonusShare: s.bonusShare, guaranteedYears: 0, guaranteedShare: s.guaranteedShare,
    minimum: (i) => minimumSalary(season + i, cs + i, cap), kind, firstYearShare: firstYearShareFor(apy / cap(season)),
  });
}

/**
 * The least a team could pay a man a year over a deal's real years: each year's minimum salary, by his
 * credited seasons then, averaged. Value for money weighs his pay over this, so a deal at the minimum
 * every year costs nothing over it, however long it runs.
 */
function dealFloor(c: PlayerContract, cs: number, cap: CapForSeason): number {
  const real = c.years.filter((y) => !y.voidYear);
  if (real.length === 0) return 0;
  const first = real[0]!.season;
  return real.reduce((a, y) => a + minimumSalary(y.season, cs + (y.season - first), cap), 0) / real.length;
}

/**
 * What a man thinks he is worth a year, the base of his asking price: the market's price for his
 * rating, judged ahead with no team's error over the middle years (step 13; today's with no growth
 * record, at his age's discount).
 */
function askValue(p: PlayerState, config: YearConfig, curves: MarketCurves, floor: number, cap: number): number {
  return valuePlayer(p, config.ahead.rate(undefined, p), curves, floor, cap, config.ahead.value(undefined, p), termsOf(config)).apy;
}

// ---------- the new league year (OFF_RESET_FA week 1 day 1) ----------

/**
 * A team's plan for a league year, with the spending floor (step 10, owner's Q3): behind it, the team
 * spends like a win-now team. The window runs from the first league year the sim holds a carryover
 * for, so seasons before the league began (their deals only partly in the book) never count.
 */
function floorPlan(
  team: TeamId, season: number, staff: readonly StaffState[] | undefined, people: Pick<LeaguePeople, "capCarryover">, book: Book,
  config: Pick<LeagueYearConfig, "cap" | "seasonRoom">,
): CapPlan {
  const seasons = (people.capCarryover ?? []).filter((c) => c.team === team).map((c) => c.season);
  const first = seasons.length > 0 ? Math.min(...seasons) : season;
  return planWithFloor(planFor(team, season, staff, config), floorShortfall(team, season, book.contracts, book.dead, config.cap, first));
}

function newLeagueYear(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
): { people: LeaguePeople; events: FranchiseEvent[] } {
  const year = ctx.season + 1;
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  // Each team carries the room it did not use last league year into this one.
  const capCarryover = [
    // Kept for the spending floor's four-year window (step 10); a lookup reads one season.
    ...(people.capCarryover ?? []).filter((c) => c.season > year - CASH_FLOOR.seasons),
    ...people.teams.map((t) => ({ team: t.id, season: year, amount: unusedRoom(t.id, ctx.season, people, book, config) })),
  ];
  const carried = { capCarryover };
  // Deals run out (void years land as dead money).
  for (let i = 0; i < book.contracts.length; i++) {
    const r = expireContract(book.contracts[i]!, year, ctx.day);
    if (!r) continue;
    book.contracts[i] = r.contract;
    book.dead.push(...r.charges);
    book.events.push(...r.events);
  }
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const freeAgents = [...people.freeAgents];
  const hadDeal = new Set(book.contracts.map((c) => String(c.player)));
  let teams = people.teams.map((t) => {
    // A player whose deal ran out and who has no new one leaves. Players the book never knew stay.
    const gone = t.roster.filter((id) => hadDeal.has(String(id)) && !hasDealIn(book.contracts, String(id), year));
    freeAgents.push(...gone);
    const goneSet = new Set(gone.map(String));
    return withDepth({ ...t, roster: t.roster.filter((id) => !goneSet.has(String(id))) }, byId, config.rate);
  });
  const curves = marketCurves(book.contracts, people.players, year, config.rate, config.cap, config.priceList);
  teams = teams.map((t) => {
    const plan = floorPlan(t.id, year, people.staff, carried, book, config);
    return getUnderCap(t, year, ctx, book, byId, freeAgents, config, skillOf(t.id, people), true, carried, {
      want: rookieReserve(t.id, year, people, ctx.rules, config.cap) + plan.cushion + plan.marchRoom * MARKET.freeAgencyShare * config.cap(year), curves, plan,
    });
  });
  return {
    people: { ...people, capCarryover, teams, players: placePlayers(people.players, teams), freeAgents: freeAgents.filter((id, i) => freeAgents.findIndex((x) => String(x) === String(id)) === i), contracts: book.contracts, deadMoney: book.dead },
    events: book.events,
  };
}

/**
 * Get one team under the cap for `year` (Q7 a, a hard cap): restructure the biggest deals first
 * (base salary above his minimum turned into bonus), then cut whoever saves the most per point of
 * value. Cut players go to `freeAgents`. `top51`: the offseason count.
 */
function getUnderCap(
  t: Team, year: number, ctx: DayStepContext, book: Book, byId: ReadonlyMap<string, PlayerState>, freeAgents: PlayerState["bio"]["id"][],
  config: YearConfig, skill: number, top51: boolean, carried: Pick<LeaguePeople, "capCarryover">,
  /**
   * The new league year: room wanted beyond the cap, and the market to judge who is overpaid.
   * `restructureTo`, when set, is the room restructures aim for instead of `want` (re-signing's
   * opening day restructures only to get under the cap: room for its own men is made as they sign).
   */
  newYear?: { want: number; curves: MarketCurves; plan: CapPlan; restructureTo?: number },
  /** The season's room (`seasonRoom`): once under the cap, the plan whose in-season fund it restructures toward. Nobody is cut for it. */
  fundPlan?: CapPlan,
): Team {
  const own = config.ownRead === true ? knownMen(book.contracts, springSeasonOf(ctx.day, ctx.season), t.id).get(String(t.id)) : undefined;
  const grade = springGrade(t.id, skill, config.ahead.forTeam(t.id), ctx.seed, ctx.season, config.veteranTape === true, own);
  const capNow = adjustedCap(t.id, year, carried, config.cap);
  const live = () => book.contracts.map((c, i) => ({ c, i })).filter(({ c }) => c.team === t.id && liveIn(c, year));
  let roster = [...t.roster];
  let squad = [...(t.practiceSquad ?? [])];
  let reserve = [...(t.reserve ?? [])];
  // Habit A (`fullRoster`): effective cap space. Each place short of a full roster costs a minimum man:
  // short of 51 men under contract in the offseason's top-51 count, short of the roster limit on the
  // roster in the season (practice squad and reserve men leave no place to fill).
  const fillEach = config.fullRoster !== false ? minimumSalary(year, 0, config.cap) : 0;
  const full = top51 ? TOP_51 : ctx.rules.rosterLimit;
  const menUnder = (contracts: readonly PlayerContract[]) =>
    new Set(contracts.filter((c) => c.team === t.id && liveIn(c, year)).map((c) => String(c.player))).size;
  const fill = (men: number) => Math.max(0, full - men) * fillEach;
  const room = () => capNow - teamCapTotal(t.id, year, book.contracts, book.dead, { top51, at: ctx.day }).total
    - fill(top51 ? menUnder(book.contracts) : roster.length);
  // Habit B (`uncuttable`): what a cut adds to next season's cap (after June 1, the bonus and guarantees
  // still to come) counts against what it saves this season. Before June 1 a cut charges this season alone.
  const later = (charges: readonly DeadMoneyCharge[]) =>
    config.uncuttable !== false ? charges.filter((x) => x.season === year + 1).reduce((s, x) => s + x.amount, 0) : 0;
  const countAt = () => {
    const at = new Map<Position, number>();
    for (const id of roster) { const pos = byId.get(String(id))?.bio.position; if (pos) at.set(pos, (at.get(pos) ?? 0) + 1); }
    return at;
  };
  // Never a roster's last men at a position (its starters, at least one).
  const spare = (p: PlayerState, at: ReadonlyMap<Position, number>) =>
    !roster.some((id) => String(id) === String(p.bio.id)) || (at.get(p.bio.position) ?? 0) > Math.max(1, STARTERS[p.bio.position]);
  const release = (i: number, p: PlayerState, r: ReturnType<typeof releasePlayer>) => {
    book.contracts[i] = r.contract;
    // Every other deal he holds with the team ends with this one (a camp extension's old deal among them).
    book.dead.push(...r.charges, ...releaseRest(book.contracts, i, ctx.day));
    book.events.push(...r.events);
    roster = roster.filter((id) => String(id) !== String(p.bio.id));
    squad = squad.filter((id) => String(id) !== String(p.bio.id));
    // A man let go from the reserve list leaves it too: he is no longer the team's, so he must not rejoin
    // its roster when the season ends (`reserveSeasonEnd`), where a team that signed him again had him twice.
    reserve = reserve.filter((id) => String(id) !== String(p.bio.id));
    freeAgents.push(p.bio.id);
  };
  const saving = (c: PlayerContract, r: ReturnType<typeof releasePlayer>) =>
    capNumber(c.years.find((y) => y.season === year)!) - r.charges.filter((x) => x.season === year).reduce((s, x) => s + x.amount, 0);
  /**
   * What each cut would save under the count `room` reads, from the book as it stands. With every deal
   * counted (the season), his cap number less his charges this year (`saving`). With the top-51 count
   * (the offseason), the change in that count: a man outside the 51 highest numbers saves nothing (his
   * cut only adds his dead money) and one inside lets the next man's number in. Read as his cap number,
   * a team over the cap after the draft cut man after man outside the 51 with no room gained, 35 in one
   * walk (ADR-085, "Fix: offseason cuts count what they save under the top-51 count").
   */
  const cutSavings = (goingYoung = false): ((c: PlayerContract, i: number, r: ReturnType<typeof releasePlayer>, p: PlayerState) => number) => {
    // Habit A: the place a cut opens is filled like for like, by a man at the cut man's own minimum, so a
    // man paid his minimum saves nothing (the empty places themselves are priced at a rookie's, `fill`).
    // `goingYoung`: by a rookie, so a veteran on the minimum saves the difference.
    const likeForLike = (p: PlayerState) => (goingYoung ? 0 : Math.max(0, minimumSalary(year, seasonsIn(p, year), config.cap) - fillEach));
    if (!top51) {
      // A man on the roster leaves a place a minimum man must fill (habit A), once the roster is not above its limit.
      const refill = fill(roster.length - 1) - fill(roster.length);
      return (c, _i, r, p) => saving(c, r) - (refill > 0 && roster.some((id) => String(id) === String(p.bio.id)) ? refill + likeForLike(p) : 0) - later(r.charges);
    }
    // The team's own deals and charges: the rest of the book cannot change its count.
    const own = book.contracts.flatMap((c, j) => (c.team === t.id ? [j] : []));
    const dead = book.dead.filter((d) => d.team === t.id);
    const count = (contracts: readonly PlayerContract[], charges: readonly DeadMoneyCharge[]) =>
      teamCapTotal(t.id, year, contracts, charges, { top51, at: ctx.day }).total + fill(menUnder(contracts));
    const ownNow = own.map((j) => book.contracts[j]!);
    const now = count(ownNow, dead);
    const menNow = menUnder(ownNow);
    return (_c, i, r, p) => {
      const trial = own.map((j) => book.contracts[j]!);
      const k = own.indexOf(i);
      trial[k] = r.contract;
      // Every other deal he holds with the team ends with this one, as a release does (`releaseRest`).
      const more = releaseRest(trial, k, ctx.day);
      const opens = fill(menUnder(trial)) > fill(menNow);
      return now - count(trial, [...dead, ...r.charges, ...more]) - later([...r.charges, ...more]) - (opens ? likeForLike(p) : 0);
    };
  };
  const want = newYear?.want ?? 0;
  if (newYear) {
    // Cap casualties: veterans past their prime paid far more than the market would pay them now. A
    // team with room for its rookies and its buffer without the saving may designate the cut
    // post-June-1 (two a year), giving up the free-agency room it would free in March: he counts in
    // full until June 2, and the rest of his bonus lands next year instead of now.
    let designations = POST_JUNE_1_DESIGNATIONS - book.contracts.filter((c) => c.team === t.id && designatedIn(c, year)).length;
    for (const { c, i } of live()) {
      // A deal an earlier cut ended with its man (`releaseRest`) is not cut again.
      if (book.contracts[i]!.ended) continue;
      const p = byId.get(String(c.player));
      if (!p || ageFactorAt(config.ahead.ruleAge(t.id, p)) >= 1 || !spare(p, countAt())) continue;
      const hit = capNumber(c.years.find((y) => y.season === year)!);
      const worth = valuePlayer(p, grade(p), newYear.curves, minimumSalary(year, seasonsIn(p, year), config.cap), config.cap(year), config.ahead.value(t.id, p), termsOf(config)).apy;
      if (worth >= MARKET.casualtyShare * hit) continue;
      const r = releasePlayer(c, ctx.day);
      if (saving(c, r) < MARKET.casualtySaving) continue;
      const designated = designations > 0 && !isAfterJune1(ctx.day) && room() >= want - newYear.plan.marchRoom * MARKET.freeAgencyShare * config.cap(year) ? releasePlayer(c, ctx.day, { designatedPostJune1: true }) : undefined;
      if (designated && (designated.charges.find((x) => x.season === year + 1)?.amount ?? 0) >= MARKET.designateLater) {
        designations--;
        release(i, p, designated);
      } else {
        release(i, p, r);
      }
    }
  }
  // Restructures toward the room wanted. With every deal counted and the season's room on, any deal worth it.
  const target = newYear?.restructureTo ?? want;
  const reach = config.seasonRoom === true && !top51 ? "WORTH_IT" : undefined;
  restructureFor(t.id, year, () => target - room(), book, byId, config.cap, newYear?.plan.voidYears !== false, undefined, 1, reach);
  // Then cuts, only as far as the cap itself (with room to field a full roster, habit A): any deal on the
  // books may go, but never a position's last men. With the season's room, a team over its cap with nothing else to
  // save goes young: veterans on the minimum make way for rookies on theirs, as cap-strapped real teams fill their bench.
  let over = -room();
  let goingYoung = false;
  while (over > 0) {
    const at = countAt();
    const saves = cutSavings(goingYoung);
    const candidates = live().map(({ c, i }) => ({ c, i, p: byId.get(String(c.player)) }))
      .filter((x): x is { c: PlayerContract; i: number; p: PlayerState } => x.p !== undefined && spare(x.p, at))
      .map(({ c, i, p }) => {
        const r = releasePlayer(c, ctx.day);
        return { i, p, r, saves: saves(c, i, r, p), worth: Math.max(1, grade(p) - 40) * CUT_WORTH[p.bio.position] };
      }).filter((x) => x.saves > 0).sort((a, b) => b.saves / b.worth - a.saves / a.worth);
    const cut = candidates[0];
    if (!cut) {
      if (reach === undefined || goingYoung) break;
      goingYoung = true;
      continue;
    }
    release(cut.i, cut.p, cut.r);
    over = -room();
  }
  if (fundPlan) restructureFor(t.id, year, () => fundPlan.cushion - room(), book, byId, config.cap, fundPlan.voidYears, undefined, 1, reach);
  return withDepth({ ...t, roster, ...(t.practiceSquad ? { practiceSquad: squad } : {}), ...(t.reserve ? { reserve } : {}) }, byId, config.rate);
}

/**
 * The roster's most spare man: at a position with more than its wanted number, the lowest graded
 * there whose release costs the least this year. Undefined when no position has a spare.
 */
function mostSpare(
  t: Team, byId: ReadonlyMap<string, PlayerState>, rate: Rate, year: number, book: Book,
): { i: number; p: PlayerState } | undefined {
  const roster = playersOf(t, byId);
  let best: { i: number; p: PlayerState; score: number } | undefined;
  for (const p of roster) {
    const n = roster.filter((r) => r.bio.position === p.bio.position).length;
    if (n <= Math.max(1, WANTED[p.bio.position])) continue;
    const i = book.contracts.findIndex((c) => String(c.player) === String(p.bio.id) && c.team === t.id && liveIn(c, year));
    if (i < 0) continue;
    const dead = releasePlayer(book.contracts[i]!, { season: year, phase: "PRESEASON", week: 1, day: 1 }).charges.reduce((s, x) => s + x.amount, 0);
    const score = rate(p) + dead / 1e6;
    if (!best || score < best.score) best = { i, p, score };
  }
  return best && { i: best.i, p: best.p };
}

/**
 * A compliance check after the draft (still the top-51 count) and the day after cut-down day (every
 * deal counts from the regular season on). After cut-down, a team left short of its 53 fills up with
 * the best free agents on minimum deals, through next season for a man in his first seasons
 * (`seasonDealYears`, ADR-085). With the season's room, a team with no room for them reworks whatever pay it
 * can, and signs the men a club must dress for a game (`LEAST_DRESSED`) even so: its next cap pays.
 */
function complianceCheck(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
  year: number, top51: boolean, fillTo?: number,
): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  if (book.contracts.length === 0) return undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const freeAgents = [...people.freeAgents];
  let teams = people.teams.map((t) => getUnderCap(t, year, ctx, book, byId, freeAgents, config, skillOf(t.id, people), top51, people));
  if (fillTo !== undefined) {
    const rooms = config.seasonRoom === true ? seasonRooms({ at: ctx.day, season: year, weeks: ctx.rules.weeksPerSeason, cap: config.cap, book, people, byId }) : undefined;
    const taken = new Set<string>();
    // Step 14's small walk-away: a man whose least is above his minimum turns these minimum deals down.
    const willing = takesMinimum(config.lowestPrice, people.contracts);
    const minimumOf = (p: PlayerState) => minimumSalary(year, seasonsIn(p, year), config.cap);
    const roomLeft = (team: TeamId) => adjustedCap(team, year, people, config.cap) - teamCapTotal(team, year, book.contracts, book.dead).total;
    // Step 14's medical read: a man no team's doctors cleared is not signed to fill a roster either.
    // With the season's room, nor a man this team let go today off his minimum, for one who counts less (`getUnderCap`).
    const street = (team: TeamId) => {
      const madeWay = new Set(!rooms ? [] : book.contracts.filter((c) => c.team === team && c.ended !== undefined && compareStamps(c.ended.at, ctx.day) === 0).flatMap((c) => {
        const p = byId.get(String(c.player));
        return p && (c.years.find((y) => y.season === year)?.baseSalary ?? 0) <= minimumOf(p) ? [String(c.player)] : [];
      }));
      return freeAgents.map((id) => byId.get(String(id))).filter((p): p is PlayerState => !!p && !taken.has(String(p.bio.id)) && !madeWay.has(String(p.bio.id))
        && !barredAt(p, people.playerMemory, config.medicalRead, ctx.day, book.contracts, ctx.rules.weeksPerSeason) && willing(p, minimumOf(p)));
    };
    const signMinimum = (team: TeamId, roster: PlayerState["bio"]["id"][], pick: PlayerState) => {
      const c = minimumContract({ player: pick.bio.id, team, season: year, signedAt: ctx.day, creditedSeasons: seasonsIn(pick, year), years: seasonDealYears(seasonsIn(pick, year)), capForSeason: config.cap });
      book.contracts.push(c);
      book.events.push(signedEvent(c));
      taken.add(String(pick.bio.id));
      roster.push(pick.bio.id);
    };
    /** With the season's room: the most a team of `men` can pay the next one, a rookie's minimum kept for each place open after his. */
    const canPay = (team: TeamId, men: number) => roomLeft(team) - Math.max(0, fillTo - men - 1) * minimumSalary(year, 0, config.cap);
    /**
     * The best free agents a team can pay, until its 53 is full. With the season's room it keeps enough for the places
     * still open (`canPay`), reworks whatever pay it can when nobody is within its room, and with nothing left signs the
     * men a club must dress even so.
     */
    const fillUp = (t: Team, roster: PlayerState["bio"]["id"][], pool: readonly PlayerState[], judge: Rate) => {
      while (roster.length < fillTo) {
        const here = playersOf({ ...t, roster }, byId);
        const open = pool.filter((p) => !taken.has(String(p.bio.id)));
        const best = (most: number) => open.filter((p) => minimumOf(p) <= most)
          .sort((a, b) => (judge(b) + 10 * needAt(b.bio.position, here, judge)) - (judge(a) + 10 * needAt(a.bio.position, here, judge)))[0];
        let pick = (rooms && best(canPay(t.id, roster.length))) ?? best(roomLeft(t.id));
        if (!pick && rooms && open.length > 0) {
          const least = Math.min(...open.map(minimumOf));
          rooms.changed(t.id);
          if (rooms.fits(t.id, least, true)) pick = best(roomLeft(t.id));
          else if (here.filter(isAvailable).length < LEAST_DRESSED) pick = best(least);
        }
        if (!pick) break;
        signMinimum(t.id, roster, pick);
      }
    };
    teams = teams.map((t) => {
      const judge = config.ahead.forTeam(t.id);
      let roster = [...t.roster];
      const pool = street(t.id);
      // First every hole: a position with fewer than its starters (at least one) gets the best free
      // agent there on a minimum deal. Then the roster's shape (ADR-079's wanted number at each
      // position), so that every personnel group can be fielded. A full roster lets its most spare
      // man go to make the seat. The league must play, so these minimum deals do not wait on room.
      const shape = [(pos: Position) => Math.max(1, STARTERS[pos]), (pos: Position) => Math.max(1, WANTED[pos])];
      for (const [pass, want] of shape.entries()) for (const pos of Object.keys(STARTERS) as Position[]) {
        const here = () => playersOf({ ...t, roster }, byId).filter((p) => p.bio.position === pos).length;
        while (here() < want(pos)) {
          const there = pool.filter((p) => p.bio.position === pos && !taken.has(String(p.bio.id))).sort((a, b) => judge(b) - judge(a));
          // With the season's room, the best the team can pay, or of those who cost the least.
          const pick = rooms ? there.find((p) => minimumOf(p) <= Math.max(canPay(t.id, roster.length), Math.min(...there.map(minimumOf)))) : there[0];
          if (!pick) break;
          if (roster.length >= fillTo) {
            // The shape never costs a man the roster wants: only a starter hole may release.
            if (pass > 0) break;
            const spare = mostSpare({ ...t, roster }, byId, judge, year, book);
            if (!spare) break;
            const r = releasePlayer(book.contracts[spare.i]!, ctx.day);
            book.contracts[spare.i] = r.contract;
            book.dead.push(...r.charges, ...releaseRest(book.contracts, spare.i, ctx.day));
            book.events.push(...r.events);
            roster = roster.filter((id) => String(id) !== String(spare.p.bio.id));
            freeAgents.push(spare.p.bio.id);
          }
          signMinimum(t.id, roster, pick);
        }
      }
      fillUp(t, roster, pool, judge);
      return withDepth({ ...t, roster }, byId, config.rate);
    });
    const left = freeAgents.filter((id) => !taken.has(String(id)));
    freeAgents.length = 0;
    freeAgents.push(...left);
    // The season's room: with its 53 set, a team the last signings put over gets under again, restructures toward its fund,
    // and fills the places its cuts opened.
    if (config.seasonRoom === true) {
      teams = teams.map((t) => {
        const under = getUnderCap(t, year, ctx, book, byId, freeAgents, config, skillOf(t.id, people), top51, people, undefined, planFor(t.id, year, people.staff, config));
        if (under.roster.length >= fillTo) return under;
        const roster = [...under.roster];
        fillUp(under, roster, street(t.id), config.ahead.forTeam(t.id));
        return withDepth({ ...under, roster }, byId, config.rate);
      });
      const placed = new Set(teams.flatMap((t) => t.roster.map(String)));
      freeAgents.splice(0, freeAgents.length, ...freeAgents.filter((id) => !placed.has(String(id))));
    }
  }
  if (book.events.length === 0) return undefined;
  return {
    people: { ...people, teams, players: placePlayers(people.players, teams), freeAgents: freeAgents.filter((id, i) => freeAgents.findIndex((x) => String(x) === String(id)) === i), contracts: book.contracts, deadMoney: book.dead },
    events: book.events,
  };
}

// ---------- free agency (OFF_RESET_FA week 1 day 2 to cut-down day) ----------

/** Puts a hole at a position ahead of every upgrade in a team's market list. */
const HOLE_FIRST = 1e6;

/** The asks carried into this league year's next market day (`LeaguePeople.freeAgentAsks`), by player. */
function carriedAsks(people: LeaguePeople, season: number): Map<string, number> {
  return new Map((people.freeAgentAsks ?? []).filter((a) => a.season === season).map((a) => [String(a.player), a.ask]));
}

/**
 * A market day: rounds of offers until nobody signs. Each round every team with a seat and room makes
 * one offer, to the target at the top of its list, and each man takes the offer worth most to him if it
 * is worth his ask. How prices are set depends on `config.marketPrices` (step 14):
 *
 *   - "calendar" (default): his ask is set by the day's window (`marketWindow`, `askingPrice`); a team's
 *     list puts its biggest bargain (value for money) first; an offer stops at his ask; and from the
 *     draft, a man no team could fit drops his ask, between rounds, to the room of the roomiest team
 *     that wanted him (step 12).
 *   - "offers" (design "Free agency: prices from the offers", 2026-11-07), four rules:
 *     1. no price by the date: his ask is his value times his agent's optimism on every market day,
 *        or the ask he carried from his last market day when that is lower;
 *     2. among the men worth their price to it (value for money), a team calls first the man who would
 *        help it most (`helpOf`); a hole still has its head start (`HOLE_FIRST`);
 *     3. teams that want the same man bid: he goes to the offer worth most to him at its team's limit
 *        (what the team thinks he is worth, need counted), for the money that beats the next team's
 *        best at its limit, never above the winner's limit; a team alone raises its offer up to its
 *        limit when the rest of the offer leaves him short of his ask. A raise that would not fit the
 *        team's room, or that needs a swap, is not made;
 *     4. a man still unsigned at the day's end carries into his next market day the most any team that
 *        wanted him that day would have paid (its offer, or its room when it could not fit him), when
 *        that is less than his ask. His ask never drops inside a day. With `asksFromBidders`, only the
 *        teams that could sign him count: its offer, or, from a team that found him worth less than it
 *        would offer, the pay at which he would be worth his price; a team that could not fit him, none.
 */
function freeAgency(
  people: LeaguePeople, ctx: DayStepContext, config: YearConfig, skillOf: (t: TeamId, p: LeaguePeople) => number,
  market: { window: MarketWindow; weeksIntoBargain: number },
): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  if (people.freeAgents.length === 0) return undefined;
  // The deals being signed are for the league year the day falls in.
  const season = ctx.day.phase.startsWith("OFF_") ? ctx.season + 1 : ctx.season;
  const lastSeason = season - 1;
  const book: Book = { contracts: [...(people.contracts ?? [])], dead: [...(people.deadMoney ?? [])], events: [] };
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const curves: MarketCurves = marketCurves(book.contracts, people.players, season, config.rate, config.cap, config.priceList);
  const limit = ctx.rules.offseasonRosterLimit ?? DEFAULT_LEAGUE_RULES.offseasonRosterLimit ?? 90;
  // Until the draft is made, a team keeps room and seats for its class.
  const beforeDraft = ctx.day.phase.startsWith("OFF_") && compareStamps(ctx.day, { ...DRAFT_DAYS.draft, season: ctx.day.season }) < 0;
  const plans = new Map(people.teams.map((t) => [String(t.id), floorPlan(t.id, season, people.staff, people, book, config)]));
  const plan = (t: TeamId) => plans.get(String(t)) ?? planFor(t, season, people.staff, config);
  // The own read: the men each team had last season, read without its scouts' error.
  const known = config.ownRead === true ? knownMen(book.contracts, springSeasonOf(ctx.day, ctx.season)) : undefined;
  // The seat pieces (`seatFuture.ts`; `LeagueYearConfig.seat`, switched off by default): the seat's
  // future, its cost and the spring market's pick seats.
  const seatOn: SeatOptions = config.seat ?? {};
  const typicalNow = seatOn.picks && beforeDraft ? typicalPicks(people.players, season, config.rate) : undefined;
  const laterOf = (c: PlayerContract) => c.years.filter((y) => !y.voidYear && y.season > season).map((y) => ({ season: y.season, pay: capNumber(y) }));
  const futureFor = (team: TeamId, p: PlayerState, later: readonly { season: number; pay: number }[]): number => {
    if (!seatOn.future || later.length === 0) return 0;
    const view = config.ahead;
    const cs = seasonsIn(p, season);
    const today = config.rate(p);
    return seatFuture({
      later, season, horizon: view.yearsAhead(team),
      mean: (k) => today + view.changeAt(team, p, k),
      doubt: (k) => view.doubtAt(team, p, k, seatOn.future!),
      curve: curves.get(TAG_GROUP[p.bio.position]), cap: config.cap,
      minimum: (s, k) => minimumSalary(s, cs + k, config.cap),
    });
  };
  const displaced = new Map<string, number>();
  const displacedFuture = (team: TeamId, p: PlayerState, i: number): number => {
    const key = `${String(team)}|${String(p.bio.id)}`;
    let f = displaced.get(key);
    if (f === undefined) { f = futureFor(team, p, laterOf(book.contracts[i]!)); displaced.set(key, f); }
    return f;
  };
  const reserve = (t: TeamId) => (beforeDraft ? rookieReserve(t, season, people, ctx.rules, config.cap) : 0) + plan(t).cushion;
  let teams = [...people.teams];
  // Step 14's medical read: a man no team's doctors cleared is not in the market.
  let pool = people.freeAgents.map((id) => byId.get(String(id)))
    .filter((p): p is PlayerState => p !== undefined && !barredAt(p, people.playerMemory, config.medicalRead, ctx.day, book.contracts, ctx.rules.weeksPerSeason));
  const lastTeam = new Map<string, TeamId>();
  // Unrestricted free agents: their deal ran out (not a release). Their moves count for comp picks.
  const ranOut = new Map<string, TeamId>();
  for (const c of book.contracts) {
    if (!c.ended || !c.years.some((y) => y.season === lastSeason)) continue;
    lastTeam.set(String(c.player), c.team);
    if (c.ended.reason === "EXPIRED") ranOut.set(String(c.player), c.team);
  }
  const moves = [...(people.freeAgentMoves ?? [])];
  const offersPrice = config.marketPrices === "offers";
  // "offers", rule 4 with `asksFromBidders`: only the teams that could sign him move his ask.
  const bidders = offersPrice && config.asksFromBidders === true;
  const carried = offersPrice ? carriedAsks(people, season) : new Map<string, number>();
  // Step 14's small walk-away: the men whose least is above their minimum (switched off, nobody), and that
  // least; no ask of theirs goes below it, nor what they carry overnight. Everyone else's market is as before.
  const pays = config.lowestPrice ? lastPays(book.contracts) : undefined;
  const least = new Map<string, number>();
  if (pays) for (const p of pool) {
    const floor = minimumSalary(season, seasonsIn(p, season), config.cap);
    const l = lowestPrice(p, pays.get(String(p.bio.id)) ?? 0, floor, config.lowestPrice);
    if (l > floor) least.set(String(p.bio.id), l);
  }
  const asks = new Map(pool.map((p) => {
    const cs = seasonsIn(p, season);
    const floor = minimumSalary(season, cs, config.cap);
    const lowest = Math.max(floor, least.get(String(p.bio.id)) ?? 0);
    const value = askValue(p, config, curves, floor, config.cap(season));
    if (!offersPrice) return [String(p.bio.id), Math.max(lowest, askingPrice(p, value, market.window, market.weeksIntoBargain, floor, ctx.seed, season, config.personality))];
    // "offers", rule 1: no price by the date; rule 4: the ask he carried, when it is lower.
    const fresh = Math.max(lowest, askingPrice(p, value, "VALUE", 0, floor, ctx.seed, season, config.personality));
    const kept = carried.get(String(p.bio.id));
    return [String(p.bio.id), kept === undefined ? fresh : Math.max(lowest, Math.min(fresh, kept))];
  }));
  const signed = new Set<string>();
  // Men let go to make room (step 12): they join the free agents after today's market.
  const released: PlayerId[] = [];
  // A player who turned a team down today is not asked again today: the team moves to its next target.
  const turnedDown = new Set<string>();
  // ADR-105 §10.2: the presidents who go over their GMs' heads for a free agent this spring, on the market's opening day.
  const bosses = new Map<string, StaffState>();
  if (config.presidentsHand === true && market.window === "PREMIUM" && ctx.day.day === MARKET.premiumDays[0]) {
    for (const t of teams) {
      const boss = presidentOf(t.id, people.staff);
      if (boss && wantsAName(boss, { seed: ctx.seed, season })) bosses.set(String(t.id), boss);
    }
  }
  const graded = new Map<string, number>();
  // "offers", rule 4: the most any team that wanted a man today would pay him, and, of the teams that
  // could not fit him, the most such a team could (the lesser of its room and its limit; not counted
  // with `asksFromBidders`).
  const wantedAt = new Map<string, number>();
  const shortToday = new Map<string, number>();
  for (let round = 0; round < MARKET.rounds && pool.length > 0; round++) {
    const offers = new Map<string, MarketOffer[]>();
    // The most room any team that wanted him had, when none could fit him (step 12).
    const shortOf = new Map<string, number>();
    const order = shuffled(teams.map((t) => t.id), ctx.seed, `fa/${String(ctx.day.phase)}/${ctx.day.week}/${ctx.day.day}/${round}`);
    for (const teamId of order) {
      const t = teams.find((x) => x.id === teamId)!;
      const full = limit - t.roster.length - (beforeDraft ? MARKET.draftSeats + MARKET.undraftedSeats : 0) <= 0;
      if (full && config.rosterSwaps !== true) continue;
      const room = roomFor(t.id, season, book, config.cap, reserve(t.id), adjustedCap(t.id, season, people, config.cap) - config.cap(season), plan(t.id).lookAhead, ctx.day);
      if (room <= 0) continue;
      // `roomBids`: what a dollar of a man's pay weighs against a dollar of his help, less the more room is spare.
      const dollar = config.roomBids === true ? 1 / (1 + ROOM_BIDS.perShare * room / config.cap(season)) : 1;
      const skill = skillOf(t.id, people);
      const judge = config.ahead.forTeam(t.id);
      // A team's grade of a man is fixed for the day, so it is drawn once and kept across rounds.
      const grade = (p: PlayerState) => {
        const k = `${String(t.id)}|${String(p.bio.id)}`;
        let g = graded.get(k);
        if (g === undefined) { g = springGrade(t.id, skill, judge, ctx.seed, season, config.veteranTape === true, known?.get(String(t.id)))(p); graded.set(k, g); }
        return g;
      };
      const roster = playersOf(t, byId);
      const gradesHere = new Map<Position, number[]>();
      const menAt = new Map<Position, { r: PlayerState; g: number }[]>();
      for (const r of roster) {
        const g = grade(r);
        (gradesHere.get(r.bio.position) ?? gradesHere.set(r.bio.position, []).get(r.bio.position)!).push(g);
        (menAt.get(r.bio.position) ?? menAt.set(r.bio.position, []).get(r.bio.position)!).push({ r, g });
      }
      // The spring market's pick seats (`seat.picks`): before the draft, the team's own coming picks count
      // as men at their positions, as on re-signing day (§3.4).
      if (typicalNow) {
        for (const [pos, gs] of pickSeats(t.id, roster, grade, people, season, ctx.rules, typicalNow)) {
          (gradesHere.get(pos) ?? gradesHere.set(pos, []).get(pos)!).push(...gs);
        }
      }
      const needs = new Map<Position, number>();
      // His best target: the most valuable free agent he needs and can afford.
      let best: { p: PlayerState; contract: PlayerContract; score: number; starts: boolean; limit: number; cut?: { i: number; p: PlayerState } } | undefined;
      // Step 12: a team short of room may let go a lesser man at the position to make it (a swap).
      const liveAt = new Map<string, number>();
      book.contracts.forEach((c, i) => { if (c.team === t.id && !c.ended && c.years.some((y) => y.season === season && !y.voidYear)) liveAt.set(String(c.player), i); });
      const cutCost = new Map<number, { dead: number; saving: number }>();
      // What letting the man on deal `i` go today would cost: dead money in all seasons, and this season's saving.
      const costOfCut = (i: number) => cutCost.get(i) ?? (() => {
        const c = book.contracts[i]!;
        const charges = releasePlayer(c, ctx.day).charges;
        const now = charges.filter((x) => x.season === season).reduce((a, x) => a + x.amount, 0);
        const v = { dead: charges.reduce((a, x) => a + x.amount, 0), saving: capNumber(c.years.find((y) => y.season === season)!) - now };
        cutCost.set(i, v);
        return v;
      })();
      // `rosterSwaps`: with every place taken, the man who would go for a better one; with nobody to let go, the team is done.
      const place = full ? lastMan(t.id, menAt, liveAt, (i) => costOfCut(i).dead) : undefined;
      if (full && !place) continue;
      const totals = new Map<number, number>();
      const cutFor = (pos: Position, g: number, short: number) => {
        let pick: { i: number; p: PlayerState; saving: number } | undefined;
        for (const { r, g: gr } of menAt.get(pos) ?? []) {
          if (gr > g - MARKET.upgradeMargin) continue;
          const i = liveAt.get(String(r.bio.id));
          if (i === undefined) continue;
          const k = costOfCut(i);
          if (k.dead > MARKET.swapDeadMost * config.cap(season)) continue;
          const saving = k.saving;
          if (saving >= short && (!pick || saving > pick.saving)) pick = { i, p: r, saving };
        }
        return pick;
      };
      for (const p of pool) {
        if (signed.has(String(p.bio.id)) || turnedDown.has(`${String(t.id)}|${String(p.bio.id)}`)) continue;
        if (offList(config, t.id, p)) continue;
        const pos = p.bio.position;
        const here = gradesHere.get(pos) ?? [];
        if (!needs.has(pos)) needs.set(pos, needAt(pos, roster, judge));
        const need = needs.get(pos)!;
        const g = grade(p);
        // Step 11: a man who would make the 53 by a clear margin is worth a call, not only a starter.
        // With no place left (`rosterSwaps`), only such a man is worth letting another go.
        const upgrade = here.filter((x) => x > g - MARKET.upgradeMargin).length < WANTED[pos];
        if (!upgrade && (full || need < 0.2)) continue;
        const cs = seasonsIn(p, season);
        const floor = minimumSalary(season, cs, config.cap);
        const v = valuePlayer(p, g, curves, floor, config.cap(season), config.ahead.value(t.id, p), termsOf(config));
        // Step 12: a team pays what it thinks he is worth (its limit), but never more than he asks; with
        // `roomBids`, a team with spare room pays more (a dollar weighs less).
        const limit = Math.max(floor, Math.round(v.apy * (MARKET.offerBase + MARKET.offerNeed * need) / dollar / 1000) * 1000);
        const apy = Math.max(floor, Math.min(asks.get(String(p.bio.id))!, limit));
        const years = yearsAtPay(config, v, t.id, p, apy, config.cap(season), ctx.seed, season);
        let contract = buildOffer(p, t.id, season, ctx.day, apy, years, cs, config.cap, "VETERAN");
        // Step 12: when next year has no room for a longer deal, the team offers one year ("prove it").
        if (years > 1 && !secondYearFits(t.id, contract, book, config.cap, plan(t.id), totals)) {
          contract = buildOffer(p, t.id, season, ctx.day, apy, 1, cs, config.cap, "VETERAN");
        }
        let cut: { i: number; p: PlayerState } | undefined;
        if (capNumber(contract.years[0]!) > room) {
          cut = cutFor(pos, g, capNumber(contract.years[0]!) - room);
          if (!cut) {
            const id = String(p.bio.id);
            // "offers": a team that cannot fit him would still pay no more than its limit.
            shortOf.set(id, Math.max(shortOf.get(id) ?? 0, offersPrice ? Math.min(room, limit) : room));
            continue;
          }
        }
        // A hole (fewer than the position's starters, at least one) comes before any upgrade.
        const hole = here.length < Math.max(1, STARTERS[pos]) ? HOLE_FIRST : 0;
        // Step 14, §3.1: then value for money, every man at the position counted (`valueForMoney.ts`).
        // A signing that would push a teammate off the 53 counts that man's dead money, spread over the
        // new deal, and is passed over when the cut would leave more than a swap may (`swapDeadMost`).
        let seat = 0;
        const out = pushedOut(menAt.get(pos) ?? [], pos, g);
        const outAt = out ? liveAt.get(String(out.r.bio.id)) : undefined;
        if (outAt !== undefined) {
          const k = costOfCut(outAt);
          if (k.dead > MARKET.swapDeadMost * config.cap(season)) continue;
          seat = k.dead / Math.max(1, contract.years.filter((y) => !y.voidYear).length);
        }
        // The seat's future (`seat.future`: the men a signing puts off the 53, or lets go for room, lose
        // their coming years; his own later years count for him) and its cost (`seat.cost`: against what
        // the man he puts off saves).
        const dealYears = Math.max(1, contract.years.filter((y) => !y.voidYear).length);
        // `rosterSwaps`: what letting a man go for the place costs, unless a swap for room already makes one.
        if (place && !cut) seat += place.cost / dealYears;
        let own = 0;
        if (seatOn.future) {
          if (out && outAt !== undefined) seat += displacedFuture(t.id, out.r, outAt) / dealYears;
          if (cut && cut.p !== out?.r) seat += displacedFuture(t.id, cut.p, cut.i) / dealYears;
          own = futureFor(t.id, p, laterOf(contract)) / dealYears;
        }
        if (seatOn.cost && out && outAt !== undefined) {
          seat += Math.max(0, dealFloor(contract, cs, config.cap) - Math.max(0, costOfCut(outAt).saving));
        }
        const value = own + valueForMoney({
          position: pos, here, grade: g, apy: apyOf(contract), floor: dealFloor(contract, cs, config.cap), curve: curves.get(TAG_GROUP[pos]), extraCost: seat,
          backups: backupsOf(config), ...(config.roomBids === true ? { dollarWeight: dollar } : {}),
        });
        if (!hole && value < 0) {
          // `asksFromBidders`: a team with room that finds him worth less than it would offer still tells
          // his agent the most it would pay, the pay at which he would be worth his price (value for money
          // falls a dollar with each dollar of pay, where the market has a price for a point; `dollar` of a
          // dollar with `roomBids`).
          if (bidders && pointPriceAt(curves.get(TAG_GROUP[pos]), g) > 0) {
            const most = Math.floor((apyOf(contract) + value / dollar) / 1000) * 1000;
            if (most >= floor) wantedAt.set(String(p.bio.id), Math.max(wantedAt.get(String(p.bio.id)) ?? 0, most));
          }
          continue;
        }
        if (offersPrice) wantedAt.set(String(p.bio.id), Math.max(wantedAt.get(String(p.bio.id)) ?? 0, apy));
        // "calendar": the biggest bargain first. "offers", rule 2: of the men worth their price, the one
        // who would help most first. ADR-105 §8: a man the team knows counts as helping it more (`knownHelp`).
        const help = offersPrice && value >= 0 ? helpOf({ position: pos, here, grade: g, curve: curves.get(TAG_GROUP[pos]), backups: backupsOf(config) }) : value;
        const ties = config.offers === undefined || help <= 0 ? 1 : config.offers.knownHelp(t.id, p);
        const score = hole + help * ties;
        if (!best || score > best.score) best = { p, contract, score, starts: wouldStart(g, pos, here), limit, ...(cut ? { cut: { i: cut.i, p: cut.p } } : {}) };
      }
      // §10.2: the president's own man first; his GM shops with what is left.
      const boss = round === 0 ? bosses.get(String(t.id)) : undefined;
      const his = boss && hisOffer(t.id, boss, best?.p, room, grade, gradesHere);
      if (his) {
        const id = String(his.contract.player);
        offers.set(id, [...(offers.get(id) ?? []), { ...his, ...(place ? { place } : {}) }]);
        continue;
      }
      if (!best) continue;
      const ownTeam = lastTeam.get(String(best.p.bio.id)) === t.id;
      const terms = { winShare: winShareOf(t.id, ctx.state), starts: best.starts, ownTeam, ...teamSide(config, t.id, best.p, ownTeam) };
      const worth = offerWorth(best.p, { ...terms, apy: apyOf(best.contract), guaranteed: guaranteedShare(best.contract) }, asks.get(String(best.p.bio.id))!, config.personality);
      const list = offers.get(String(best.p.bio.id)) ?? [];
      list.push({ team: t.id, contract: best.contract, worth, terms, limit: best.limit, room, ...(best.cut ? { cut: best.cut } : place ? { place } : {}) });
      offers.set(String(best.p.bio.id), list);
    }
    // "offers", rule 4: no drop inside the day; what the teams that could not fit him would pay is kept for tonight.
    if (offersPrice) for (const [id, most] of shortOf) shortToday.set(id, Math.max(shortToday.get(id) ?? 0, most));
    // Step 12: in the bargain basement, a man nobody could fit comes down to what the best of them can pay.
    let lowered = 0;
    if (!offersPrice && market.window === "BARGAIN") {
      for (const [id, most] of shortOf) {
        if (offers.has(id) || signed.has(id)) continue;
        const p = byId.get(id)!;
        const floor = minimumSalary(season, seasonsIn(p, season), config.cap);
        const ask = asks.get(id)!;
        const next = Math.max(floor, Math.floor(most / 1000) * 1000);
        if (next < ask) { asks.set(id, next); lowered++; }
      }
    }
    if (offers.size === 0 && lowered === 0) break;
    // Each player takes his best offer if it is worth his ask ("offers": once the teams have bid).
    for (const [id, list] of offers) {
      const asMade = [...list].sort((a, b) => b.worth - a.worth)[0]!;
      const top = offersPrice ? winningBid(byId.get(id)!, list, asks.get(id)!) ?? asMade : asMade;
      for (const o of list) if (o.team !== top.team || top.worth < 1) turnedDown.add(`${String(o.team)}|${id}`);
      if (top.worth < 1) continue;
      const goes = top.cut ?? top.place;
      if (goes) {
        const r = releasePlayer(book.contracts[goes.i]!, ctx.day);
        book.contracts[goes.i] = r.contract;
        book.dead.push(...r.charges, ...releaseRest(book.contracts, goes.i, ctx.day));
        book.events.push(...r.events);
        released.push(goes.p.bio.id);
        const gone = String(goes.p.bio.id);
        teams = teams.map((t) => (t.id === top.team ? { ...t, roster: t.roster.filter((x) => String(x) !== gone) } : t));
      }
      sign(top.contract, id);
      if (top.his) {
        book.events.push({
          type: "PRESIDENT_STEPPED_IN", payload: { team: top.team, act: "OVERRULED_SIGNING", subject: top.contract.player, authority: "PRESIDENT", decidedBy: "NPC" },
        });
      }
    }
    pool = pool.filter((p) => !signed.has(String(p.bio.id)));
  }
  // "offers", rule 4: a man still unsigned carries into his next market day the most a team that wanted
  // him today would have paid, when that is less than his ask. Only this league year's unsigned men keep one.
  const freeAgentAsks: NonNullable<LeaguePeople["freeAgentAsks"]> = [];
  if (offersPrice) {
    const next = new Map(carried);
    for (const id of new Set([...wantedAt.keys(), ...shortToday.keys()])) {
      if (signed.has(id)) continue;
      const most = Math.max(wantedAt.get(id) ?? 0, bidders ? 0 : shortToday.get(id) ?? 0);
      // The small walk-away: what he carries never goes below the least he will sign for (for everyone
      // else, as before: tomorrow's ask is floored at his minimum when it is read).
      if (most > 0 && most < asks.get(id)!) next.set(id, Math.max(least.get(id) ?? 0, Math.floor(most / 1000) * 1000));
    }
    for (const p of pool) {
      const ask = next.get(String(p.bio.id));
      if (ask !== undefined) freeAgentAsks.push({ player: p.bio.id, season, ask });
    }
  }
  const asksMoved = offersPrice && JSON.stringify(freeAgentAsks) !== JSON.stringify(people.freeAgentAsks ?? []);
  if (signed.size === 0) return asksMoved ? { people: { ...people, freeAgentAsks }, events: [] } : undefined;
  return {
    people: {
      ...people, teams, players: placePlayers(people.players, teams), freeAgents: [...people.freeAgents.filter((id) => !signed.has(String(id))), ...released],
      contracts: book.contracts, deadMoney: book.dead, ...(moves.length > 0 ? { freeAgentMoves: moves } : {}),
      ...(offersPrice ? { freeAgentAsks } : {}),
    },
    events: book.events,
  };

  /**
   * `rosterSwaps`: the man a team with no place left would let go for a better one: whose going costs it least (his dead
   * money, and with the seat's future his coming years), then who is furthest under the last man who would make the 53 at
   * his own position. Nobody who would make it, who signed today or who would leave more dead money than a swap may.
   */
  function lastMan(
    team: TeamId, menAt: ReadonlyMap<Position, readonly { r: PlayerState; g: number }[]>, liveAt: ReadonlyMap<string, number>, deadOf: (i: number) => number,
  ): { i: number; p: PlayerState; cost: number } | undefined {
    let last: { i: number; p: PlayerState; cost: number; under: number } | undefined;
    for (const [pos, men] of menAt) {
      const lastIn = [...men].sort((a, b) => b.g - a.g)[WANTED[pos] - 1]?.g ?? -Infinity;
      for (const { r, g } of men) {
        const i = liveAt.get(String(r.bio.id));
        if (i === undefined || g >= lastIn || signed.has(String(r.bio.id))) continue;
        const dead = deadOf(i);
        if (dead > MARKET.swapDeadMost * config.cap(season)) continue;
        const cost = dead + (seatOn.future ? displacedFuture(team, r, i) : 0);
        const under = lastIn - g;
        if (!last || cost < last.cost || (cost === last.cost && under > last.under)) last = { i, p: r, cost, under };
      }
    }
    return last && { i: last.i, p: last.p, cost: last.cost };
  }

  /** A free agent signs: his deal goes on the book, his move is kept for the comp picks, and he joins the roster. */
  function sign(contract: PlayerContract, id: string): void {
    const p = byId.get(id)!;
    book.contracts.push(contract);
    book.events.push(signedEvent(contract));
    signed.add(id);
    const from = ranOut.get(id);
    if (from !== undefined && from !== contract.team && countsForComp(ctx.day)) {
      moves.push({ player: p.bio.id, from, to: contract.team, apy: apyOf(contract), signedAt: ctx.day });
    }
    teams = teams.map((t) => (t.id === contract.team ? withDepth({ ...t, roster: [...t.roster, p.bio.id] }, byId, config.rate) : t));
  }

  /**
   * ADR-105 §10.2: the offer a hands-on president has his team make first on the market's opening day (`wantsAName`), before
   * his GM spends the money: to the biggest star on the market who would start for it, by his own read (`fancied`), worth the
   * money to his GM or not, for more than the man asks. It may spend next March's free-agency room, as a deal for one of the
   * team's own may. Undefined when his GM is after the same man already (`gms`), or the team has no room for him: he breaks
   * no rule.
   */
  function hisOffer(team: TeamId, boss: StaffState, gms: PlayerState | undefined, room: number, grade: (p: PlayerState) => number, gradesHere: ReadonlyMap<Position, readonly number[]>): MarketOffer | undefined {
    const priced = (x: PlayerState) => valuePlayer(x, grade(x), curves, minimumSalary(season, seasonsIn(x, season), config.cap), config.cap(season), config.ahead.value(team, x), termsOf(config));
    const p = fancied(boss, pool, {
      price: (x) => asks.get(String(x.bio.id))!, starts: (x) => wouldStart(grade(x), x.bio.position, gradesHere.get(x.bio.position) ?? []), place: (x) => priced(x).percentile,
    }, config.cap(season), { seed: ctx.seed, season });
    if (!p || p === gms) return undefined;
    const ask = asks.get(String(p.bio.id))!;
    const cs = seasonsIn(p, season);
    const pay = Math.round(ask * PRESIDENT_HAND.signing.dearer / 1000) * 1000;
    const contract = [priced(p).years, 1].map((n) => buildOffer(p, team, season, ctx.day, pay, n, cs, config.cap, "VETERAN"))
      .find((c) => capNumber(c.years[0]!) <= room && secondYearFits(team, c, book, config.cap, plan(team), undefined, true));
    if (!contract) return undefined;
    const ownTeam = lastTeam.get(String(p.bio.id)) === team;
    const terms = { winShare: winShareOf(team, ctx.state), starts: true, ownTeam, ...teamSide(config, team, p, ownTeam) };
    const worth = offerWorth(p, { ...terms, apy: apyOf(contract), guaranteed: guaranteedShare(contract) }, ask, config.personality);
    return { team, contract, worth, terms, limit: pay, room, his: true };
  }

  /**
   * "offers", rule 3: the teams that want the same man bid. An offer's worth to him is its money over
   * his ask times what the rest of it does for him (`rest`: winning, playing time, home, guarantees), so
   * at its team's limit an offer is worth `limit × rest / ask`. He goes to the offer worth most at its
   * limit, for the money that makes it worth as much as the next team's at that team's limit (and at
   * least his ask), never above the winner's limit: a team alone pays his ask, or raises toward its
   * limit when the rest of its offer leaves him short. Undefined when no raise is made (none is needed,
   * the leader cannot meet his ask even at its limit, needs a swap, or the raise would not fit its
   * room): then he weighs the offers as made.
   */
  function winningBid(p: PlayerState, list: readonly MarketOffer[], ask: number): MarketOffer | undefined {
    const rest = (o: MarketOffer) => o.worth * ask / Math.max(1, apyOf(o.contract));
    const atLimit = (o: MarketOffer) => o.limit * rest(o) / Math.max(1, ask);
    const ranked = [...list].sort((a, b) => atLimit(b) - atLimit(a) || b.worth - a.worth);
    const lead = ranked[0]!;
    if (atLimit(lead) < 1 || lead.cut) return undefined;
    const next = ranked.length >= 2 ? atLimit(ranked[1]!) : 0;
    const price = Math.min(lead.limit, Math.ceil(ask * Math.max(1, next) / Math.max(1e-9, rest(lead)) / 1000) * 1000);
    if (price <= apyOf(lead.contract)) return undefined;
    const raised = buildOffer(p, lead.team, season, ctx.day, price, lead.contract.years.filter((y) => !y.voidYear).length, seasonsIn(p, season), config.cap, "VETERAN");
    if (capNumber(raised.years[0]!) > lead.room) return undefined;
    return { ...lead, contract: raised, worth: offerWorth(p, { ...lead.terms, apy: apyOf(raised), guaranteed: guaranteedShare(raised) }, ask, config.personality) };
  }
}

/** A team's offer to a man in a round of a market day, with what "offers" prices need to bid with. */
interface MarketOffer {
  team: TeamId;
  contract: PlayerContract;
  /** Its worth to him, in units of his ask (`offerWorth`). */
  worth: number;
  /** The rest of the offer, beside the money and guarantees. */
  terms: { winShare: number; starts: boolean; ownTeam: boolean; more?: TeamScores };
  /** The most the team would pay him a year: its value of him, need counted. */
  limit: number;
  /** The team's cap room for him this year. */
  room: number;
  /** The teammate a swap lets go to make room. */
  cut?: { i: number; p: PlayerState };
  /** The teammate let go to make a place on a full roster (`rosterSwaps`). */
  place?: { i: number; p: PlayerState };
  /** ADR-105 §10.2: the president's own offer, over his GM's head. */
  his?: true;
}

function shuffled<T>(xs: readonly T[], seed: string, label: string): T[] {
  const rng = createRng(seed, label);
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
