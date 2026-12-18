/**
 * ADR-095 §10 step 5a: the computer teams' trade market through the year. A day step (`tradeSteps`),
 * switched off unless `runSeason` gets `trades`.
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
 * each GM's landing reads in 5c (`trades/reads.ts`). Still to come: player-for-player deals, the talks
 * kept between days in the save (X4's `world.trades`), and hot-seat pressure (0 here).
 *
 * Every size here not named REAL is CHOSEN, to be tuned at the many-season check (§10 step 7).
 */
import {
  compareStamps, createRng, tradeId, DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type DeadMoneyCharge, type DraftPick, type FranchiseEvent, type LeagueRules, type PhysicalResult,
  type PlayerContract, type PlayerId, type PlayerState, type Rng, type StaffState, type Team, type TeamId, type TradeDirection,
  type TradePiece, type TradeReason,
} from "@ff/contracts";
import { aheadOptionsOf, aheadView, gmEvaluation, gmOf, type AheadView } from "../cap/ahead.js";
import { teamGrade, adjustedCap, type CapForSeason } from "../cap/leagueYear.js";
import { capNumber, proration, teamCapTotal, transactionYear } from "../cap/money.js";
import { marketCurves, type PriceList } from "../cap/value.js";
import { STARTERS, type Rate } from "../draft/board.js";
import { DRAFT_DAYS } from "../draft/steps.js";
import { minimumSalary, rookieContract } from "../cap/signings.js";
import { liveContract, release } from "../draft/money.js";
import { isDay, type DayStep, type LeaguePeople } from "../season/people.js";
import { draftBuzz } from "./draftDay.js";
import { rating } from "../staff/ratings.js";
import { currentJob } from "../staff/world.js";
import { winNowLean } from "../winNow/lean.js";
import { tradePlayer } from "./money.js";
import { futurePickDialOf, gmPickValue, landingSpread, pickCurveOf, type GmCurve } from "./pickValue.js";
import { biasFactor, toPickUnits } from "./playerValue.js";
import { frontOfficeStyleOf } from "./style.js";
import { playerTradeValue, type TradeValueContext } from "./valueOf.js";
import { tradeableDrafts, tradeWindowOpen } from "./window.js";
import { classReads, isRegradeDay, landingReads, type ClassStrength, type MakeClass } from "./reads.js";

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

/** Calls made for each real deal (most calls end with no deal). CHOSEN, the step-7 knob. */
export const CALLS_PER_DEAL = 3;
/** How a caller is drawn by its stance: sellers and buyers call more. CHOSEN. */
const CALLER_WEIGHT = { SELL: 2, BUY: 2, HOLD: 1 } as const;
/** How many men a shopping team weighs, and how many teams it rings about them. CHOSEN. */
const SHOP = { men: 5, partners: 4 } as const;
/** How many teams a buying team looks at, and how many men on each. CHOSEN. */
const BUY = { partners: 4, men: 3 } as const;
/** The offers and counters in a talk (the caller's offer, a counter, the caller's counter). */
export const ROUNDS = 3;
/** What share of his limit a payer offers in each of his turns, and what multiple of its need a receiver asks. CHOSEN. */
const PAYER_STEPS = [0.7, 0.9, 1] as const;
const RECEIVER_STEPS = [1.3, 1.1, 1] as const;
/** How much a concern on the physical lowers the buyer's value of the man. CHOSEN. */
export const CONCERN_DISCOUNT = 0.15;
/** The chance a clean physical is used as a pretext to walk away from a deal (cold feet). CHOSEN, rare. */
export const COLD_FEET = 0.01;
/** The most picks one side gives in a deal. CHOSEN (real deals: one to three). */
const MOST_PICKS = 2;

/** A team in a trade, with its GM's ways of weighing (style, pick chart, future-pick dial). */
export interface TradeSide {
  team: Team;
  gm?: StaffState;
  style: number;
  curve: GmCurve;
  dial: number;
}
type Side = TradeSide;

/** A team's side: its GM's style, chart and dial (a team with no GM seated weighs at the middle). */
export function tradeSide(t: Team, staff: readonly StaffState[] | undefined, seed: string): TradeSide {
  const gm = gmOf(t.id, staff);
  const style = gm ? frontOfficeStyleOf(gm, seed) : 50;
  return {
    team: t, ...(gm ? { gm } : {}), style,
    curve: gm ? pickCurveOf(gm, seed, style) : "EVEN_HANDED",
    dial: gm ? futurePickDialOf(gm, seed, winNowLean(gm, seed), style) : 1,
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

interface Ctx {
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

/** One team's net surplus for a man, in pick units, with its stance and its GM's biases. */
function valueTo(side: Side, p: PlayerState, c: Ctx, own: boolean): number {
  const season = transactionYear(c.at);
  const team = side.team.id;
  const rate = c.value.rateFor(team);
  const grade = rate(p);
  const atPosition = side.team.roster.map((id) => c.byId.get(String(id)))
    .filter((x): x is PlayerState => x !== undefined && String(x.bio.id) !== String(p.bio.id) && x.bio.position === p.bio.position);
  const better = atPosition.filter((x) => rate(x) > grade).length;
  const backup = better >= Math.max(1, STARTERS[p.bio.position]);
  let bias: number;
  if (own) {
    const came = arrivedIn(p, team, c.people.contracts ?? []);
    const job = seasonsInJob(side.gm, season);
    const hired = job === undefined ? undefined : season - job;
    const broughtIn = came !== undefined && hired !== undefined && came >= hired;
    const deal = liveContract(c.people.contracts ?? [], p.bio.id, c.at);
    const apy = deal && deal.years.length > 0 ? deal.years.reduce((x, y) => x + capNumber(y), 0) / deal.years.length : 0;
    const spent = Math.min(1, apy / (0.1 * c.cap));
    const proven = came !== undefined && season - came >= 4 && !backup;
    bias = biasFactor({
      own: true, broughtIn, spent, proven, style: side.style,
      ...(!broughtIn && job !== undefined ? { seasonsSinceHire: job } : {}),
    });
  } else {
    bias = biasFactor({ own: false, style: side.style });
  }
  const dollars = playerTradeValue(team, p, c.value, {
    ...(side.team.stance ? { stance: side.team.stance } : {}),
    franchiseQb: c.franchiseQbs.has(String(p.bio.id)),
    bias, backup,
  });
  return toPickUnits(dollars, c.cap);
}

/** What trading him away costs the holder beyond his value: later years' bonus shares pulled forward. CHOSEN as a year's markdown. */
function accelerationCost(contract: PlayerContract, c: Ctx): number {
  const year = transactionYear(c.at);
  const later = contract.years.filter((y) => y.season > year).reduce((s, y) => s + proration(y), 0);
  return toPickUnits(0.1 * later, c.cap);
}

/** A GM's value of a pick, in pick units. */
function pickWorth(side: Side, p: DraftPick, c: Ctx): number {
  const yearsAhead = p.draft - c.drafts[0]!;
  const at = p.overall ?? landingSpread(c.landing(side.gm)(p.originalTeam), yearsAhead, p.round);
  const classStrength = c.classOf(p.draft);
  return gmPickValue({
    at, yearsAhead, curve: side.curve, dial: side.dial, style: side.style,
    ...(side.team.direction ? { direction: side.team.direction } : {}),
    ...(classStrength ? { classStrength } : {}),
  });
}

interface Package { picks: DraftPick[]; payerCost: number; receiverWorth: number }

/** Every package of one or two of the payer's picks, priced by both sides. */
function packages(payer: Side, receiver: Side, c: Ctx): Package[] {
  const held = heldPicks(payer.team.id, c.people, c.drafts, c.rules.draft?.rounds ?? 7);
  const priced = held.map((pick) => ({ pick, cost: pickWorth(payer, pick, c), worth: pickWorth(receiver, pick, c) }));
  const out: Package[] = priced.map((x) => ({ picks: [x.pick], payerCost: x.cost, receiverWorth: x.worth }));
  if (MOST_PICKS >= 2) {
    for (let i = 0; i < priced.length; i++) {
      for (let j = i + 1; j < priced.length; j++) {
        out.push({ picks: [priced[i]!.pick, priced[j]!.pick], payerCost: priced[i]!.cost + priced[j]!.cost, receiverWorth: priced[i]!.worth + priced[j]!.worth });
      }
    }
  }
  return out.sort((a, b) => a.payerCost - b.payerCost);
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

/** The pieces of a deal: the man to the buyer, the picks from the payer. */
function piecesOf(t: Talk, pkg: Package, payer: Side, receiver: Side): TradePiece[] {
  return [
    { kind: "PLAYER", player: t.player.bio.id, from: t.holder.team.id, to: t.buyer.team.id },
    ...pkg.picks.map((p): TradePiece => ({
      kind: "PICK", draft: p.draft, round: p.round, originalTeam: p.originalTeam, pickKind: p.kind,
      from: payer.team.id, to: receiver.team.id,
    })),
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
 * The talk's offers: the payer offers a growing share of his limit, the receiver asks a shrinking
 * multiple of its need; the first proposal the other side accepts is the deal.
 */
function negotiate(t: Talk, c: Ctx, events: FranchiseEvent[]): { pkg: Package; payer: Side; receiver: Side } | undefined {
  const payerIsHolder = t.want < 0 && t.keep < t.want;
  const payer = payerIsHolder ? t.holder : t.buyer;
  const receiver = payerIsHolder ? t.buyer : t.holder;
  const limit = payerIsHolder ? -t.keep : t.want;
  const need = Math.max(0, payerIsHolder ? -t.want : t.keep);
  if (limit < need) return undefined;
  const all = packages(payer, receiver, c).filter((p) => p.payerCost <= limit * 1.5 || p.receiverWorth <= need * 1.5);
  if (all.length === 0) return undefined;
  let turn: Side = t.caller;
  for (let k = 0; k < ROUNDS; k++) {
    let pkg: Package | undefined;
    if (turn === payer) {
      const target = limit * PAYER_STEPS[Math.min(PAYER_STEPS.length - 1, k)]!;
      pkg = [...all].reverse().find((p) => p.payerCost <= target) ?? all[0];
    } else {
      const target = need * RECEIVER_STEPS[Math.min(RECEIVER_STEPS.length - 1, k)]!;
      pkg = all.filter((p) => p.receiverWorth >= target).sort((a, b) => a.receiverWorth - b.receiverWorth)[0];
    }
    if (!pkg) return undefined;
    const pieces = piecesOf(t, pkg, payer, receiver);
    events.push({ type: "TRADE_OFFER", payload: { talk: t.id, by: turn.team.id, pieces, reasons: reasonsFor(t, turn, k > 0, payerIsHolder), counter: k > 0 } });
    const accepted = turn === payer ? pkg.receiverWorth >= need : pkg.payerCost <= limit;
    if (accepted) return { pkg, payer, receiver };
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
 * real rule) and next (its top 51 at the new league year)? A team already over may still trade if the
 * trade does not add to its total. Next year's check is CHOSEN: GMs do not take on money they cannot
 * fit next spring without cuts.
 */
function capsFit(people: LeaguePeople, contracts: PlayerContract[], dead: DeadMoneyCharge[], teams: TeamId[], c: Ctx): boolean {
  const season = transactionYear(c.at);
  const book0 = c.people.contracts ?? [];
  const dead0 = c.people.deadMoney ?? [];
  const beforeDraft = c.at.phase.startsWith("OFF_") && compareStamps(c.at, { ...DRAFT_DAYS.draft, season: c.at.season }) < 0;
  for (const [year, top51] of [[season, topFiftyOne(c.at)], [season + 1, true]] as const) {
    for (const t of teams) {
      const opts = { top51, at: c.at };
      const before = teamCapTotal(t, year, book0, dead0, opts).total;
      const total = teamCapTotal(t, year, contracts, dead, opts).total;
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
const topFiftyOne = (at: CalendarStamp): boolean => at.phase.startsWith("OFF_") || at.phase === "TRAINING_CAMP" || at.phase === "PRESEASON";

/** Make the deal: contracts, dead money, rosters, depth charts, pick owners; a full roster cuts its lowest man. */
function execute(t: Talk, pkg: Package, payer: Side, receiver: Side, c: Ctx, events: FranchiseEvent[], pieces: TradePiece[]): boolean {
  const people = c.people;
  const book = [...(people.contracts ?? [])];
  const dead = [...(people.deadMoney ?? [])];
  const i = book.indexOf(t.contract);
  if (i < 0) return false;
  const top51 = topFiftyOne(c.at);
  const teams = [t.holder.team.id, t.buyer.team.id];
  const money = tradePlayer(t.contract, t.buyer.team.id, c.at, c.rules);
  book[i] = money.sent;
  book.push(money.received);
  dead.push(...money.charges);
  if (!capsFit(people, book, dead, teams, c)) return false;

  const pid = String(t.player.bio.id);
  const pos = t.player.bio.position;
  const moved = { ...t.player, teamId: t.buyer.team.id };
  let players = people.players.map((p) => (String(p.bio.id) === pid ? moved : p));
  const byId = new Map(players.map((p) => [String(p.bio.id), p]));
  const resort = (team: Team, ids: PlayerId[]): Team => {
    const rate = c.value.rateFor(team.id);
    const list = ids.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined)
      .sort((a, b) => rate(b) - rate(a)).map((p) => p.bio.id);
    return { ...team, depthChart: { ...team.depthChart, [pos]: list } };
  };
  let teamsOut = people.teams.map((team) => {
    if (team.id === t.holder.team.id) {
      const roster = team.roster.filter((id) => String(id) !== pid);
      return resort({ ...team, roster }, (team.depthChart[pos] ?? []).filter((id) => String(id) !== pid));
    }
    if (team.id === t.buyer.team.id) {
      return resort({ ...team, roster: [...team.roster, t.player.bio.id] }, [...(team.depthChart[pos] ?? []), t.player.bio.id]);
    }
    return team;
  });

  // Picks change owner: a listed pick is moved; an untraded own pick is listed now.
  const picks = [...people.picks];
  for (const p of pkg.picks) movePick(picks, p, receiver.team.id);

  events.push({ type: "TRADE_EXECUTED", payload: { teams: [t.holder.team.id, t.buyer.team.id], talk: t.id, pieces, capMoves: money.capMoves } });

  // A full roster lets its lowest man go (by its own grades), not the man it just got.
  const limit = top51 ? (c.rules.offseasonRosterLimit ?? 90) : c.rules.rosterLimit;
  let freeAgents = people.freeAgents;
  teamsOut = teamsOut.map((team) => {
    if (team.id !== t.buyer.team.id || team.roster.length <= limit) return team;
    const rate = c.value.rateFor(team.id);
    const men = team.roster.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    const count = new Map<string, number>();
    for (const p of men) count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
    const lowest = men.filter((p) => String(p.bio.id) !== pid && (count.get(p.bio.position) ?? 0) - 1 >= Math.max(1, STARTERS[p.bio.position]))
      .sort((a, b) => rate(a) - rate(b))[0];
    if (!lowest) return team;
    events.push(...release(book, dead, lowest.bio.id, team.id, c.at));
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

/** One call: find the man, weigh him on both sides, talk, check, examine, and trade. */
function call(caller: Team, c: Ctx, rng: Rng, n: number, events: FranchiseEvent[]): void {
  const stance = caller.stance ?? "HOLD";
  const direction: TradeDirection = stance === "SELL" ? "SHOPPING_PLAYER" : stance === "BUY" ? "BUYING_PLAYER"
    : rng.next() < 0.5 ? "SHOPPING_PLAYER" : "BUYING_PLAYER";
  const others = c.people.teams.filter((t) => t.id !== caller.id);
  const shuffled = (ts: Team[], first: "BUY" | "SELL") => ts.map((t) => ({ t, k: (t.stance === first ? 0 : 1) + rng.next() }))
    .sort((a, b) => a.k - b.k).map((x) => x.t);
  // A team deals a man only if it still has enough at his position to field a lineup without him.
  const tradeable = (team: Team) => {
    const men = team.roster.map((id) => c.byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    const count = new Map<string, number>();
    for (const p of men) count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
    return men.filter((p) => {
      if ((count.get(p.bio.position) ?? 0) - 1 < Math.max(1, STARTERS[p.bio.position])) return false;
      const k = liveContract(c.people.contracts ?? [], p.bio.id, c.at);
      return k !== undefined && k.team === team.id && k.noTradeClause !== true;
    });
  };
  const sample = <T>(xs: T[], k: number): T[] => {
    const a = [...xs];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng.next() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
    return a.slice(0, k);
  };

  // The caller reads only its own side: a shopping team offers the man it values least against what he
  // would be worth to a team without its ties to him; a buying team asks after the man it wants most.
  // The other side's price comes out in the talk.
  const fits = (holder: Team, buyer: Team, player: PlayerState) => capRoomFor(holder, buyer, player, c);
  let pickd: { holder: Team; buyer: Team; player: PlayerState } | undefined;
  if (direction === "SHOPPING_PLAYER") {
    const side = c.sideOf(caller);
    const men = sample(tradeable(caller), SHOP.men)
      .map((m) => ({ m, edge: valueTo(side, m, c, false) - valueTo(side, m, c, true) }))
      .sort((a, b) => b.edge - a.edge);
    const partners = shuffled(others, "BUY").slice(0, SHOP.partners);
    for (const { m } of men.slice(0, 1)) {
      const b = partners.find((t) => fits(caller, t, m));
      if (b) pickd = { holder: caller, buyer: b, player: m };
    }
  } else {
    const side = c.sideOf(caller);
    const looks = shuffled(others, "SELL").slice(0, BUY.partners)
      .flatMap((h) => sample(tradeable(h), BUY.men).map((m) => ({ h, m, want: valueTo(side, m, c, false) })))
      .filter((x) => x.want > 0)
      .sort((a, b) => b.want - a.want);
    const top = looks.find((x) => fits(x.h, caller, x.m));
    if (top) pickd = { holder: top.h, buyer: caller, player: top.m };
  }
  if (!pickd) return;
  const contract0 = liveContract(c.people.contracts ?? [], pickd.player.bio.id, c.at)!;
  const best = {
    ...pickd,
    keep: valueTo(c.sideOf(pickd.holder), pickd.player, c, true) + accelerationCost(contract0, c),
    want: valueTo(c.sideOf(pickd.buyer), pickd.player, c, false),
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
  const deal = negotiate(t, c, events);
  if (!deal) return;
  let { pkg } = deal;
  let pieces = piecesOf(t, pkg, deal.payer, deal.receiver);
  events.push({ type: "TRADE_AGREED", payload: { talk: id, pieces } });

  // The physical, by the receiving team's strength staff.
  const strength = c.people.staff?.find((s) => s.teamId === found.buyer.id && s.role === "STRENGTH" && s.retiredAfter === undefined);
  const result = physicalRead(found.player, strength ? rating(strength.attributes, "performanceAnalysis") : 50, rng);
  events.push({ type: "TRADE_PHYSICAL", payload: { talk: id, player: found.player.bio.id, examiningTeam: found.buyer.id, result } });
  if (result === "FAIL") {
    events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: found.buyer.id, reason: "FAILED_PHYSICAL", pretext: false } });
    return;
  }
  if (result === "CLEAN" && rng.next() < COLD_FEET) {
    events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: found.buyer.id, reason: "FAILED_PHYSICAL", pretext: true } });
    return;
  }
  if (result === "CONCERN") {
    const want = t.want - Math.abs(t.want) * CONCERN_DISCOUNT;
    const buyerPays = deal.payer === t.buyer;
    const stillFits = buyerPays ? pkg.payerCost <= want : -want <= pkg.receiverWorth;
    if (!stillFits) {
      // The buyer asks for a lower price; the holder takes it if it still covers his keep value.
      const lower = buyerPays
        ? packages(t.buyer, t.holder, c).filter((p) => p.payerCost <= want && p.receiverWorth >= Math.max(0, t.keep)).pop()
        : undefined;
      if (!lower) {
        events.push({ type: "TRADE_VOIDED", payload: { talk: id, by: buyerPays ? found.holder.id : found.buyer.id, reason: buyerPays ? "ADJUSTMENT_REFUSED" : "PHYSICAL_CONCERN", pretext: false } });
        return;
      }
      pkg = lower;
      pieces = piecesOf(t, pkg, deal.payer, deal.receiver);
      events.push({ type: "TRADE_ADJUSTED", payload: { talk: id, by: found.buyer.id, pieces } });
    }
  }
  const trial: FranchiseEvent[] = [];
  if (!execute(t, pkg, deal.payer, deal.receiver, c, trial, pieces)) {
    // Over a cap: the league would refuse it. The talk ends.
    return;
  }
  events.push(...trial);
}

/** Step 5b: the days the draft buzz is told once the class is announced; with classes made early, each regrade moment too (5c). */
export const BUZZ_DAYS = [{ phase: "OFF_DRAFT", week: 1, day: 2 }, { phase: "OFF_DRAFT", week: 3, day: 3 }] as const;

/**
 * ADR-095 step 5a's day step: the trade calls of each trade day while the window is open; and step 5b's
 * draft buzz on its days (`draftBuzz`). Draft-day trading itself runs inside the draft (`draftDayTrades`).
 */
export function tradeSteps(config: TradeStepsConfig): DayStep[] {
  const ahead = config.ahead ?? aheadView(config.rate, aheadOptionsOf({}));
  const classRead = classReads(config.makeClass, config.rate);
  return [{
    id: "draft-buzz",
    run: (people, ctx) => {
      // Step 5b's days once the class is announced; with classes made early (5c), each regrade moment too.
      const upcoming = tradeableDrafts(ctx.day)[0]!;
      const early = isRegradeDay(ctx.day) && (people.heldProspects?.length ?? 0) > 0;
      if (!BUZZ_DAYS.some((d) => isDay(ctx.day, d)) && !early) return undefined;
      const payload = draftBuzz(people, early ? upcoming : ctx.season + 1, config.rate, ctx.seed);
      return payload ? { people, events: [{ type: "DRAFT_BUZZ", payload }] } : undefined;
    },
  }, {
    id: "trade-market",
    run: (people, ctx) => {
      if (ctx.day.day !== TRADE_DAY || !tradeWindowOpen(ctx.day, ctx.rules)) return undefined;
      const rng = createRng(ctx.seed, TRADE_STREAM).fork(`${ctx.day.season}/${ctx.day.phase}/${ctx.day.week}/${ctx.day.day}`);
      const expected = windowDeals(ctx.day) * CALLS_PER_DEAL * (config.callRate ?? 1) * people.teams.length / 32;
      const calls = Math.floor(expected) + (rng.next() < expected - Math.floor(expected) ? 1 : 0);
      if (calls === 0) return undefined;
      ahead.setToday({ at: ctx.day, people, rules: ctx.rules });
      const season = transactionYear(ctx.day);
      const cap = config.cap(season);
      const skillOf = (t: TeamId) => (config.scouting ?? gmEvaluation)(t, people);
      const skills = new Map(people.teams.map((t) => [t.id, skillOf(t.id)]));
      const rateFor = (team: TeamId): Rate => {
        const judge = ahead.forTeam(team);
        const skill = skills.get(team) ?? 50;
        return (p) => teamGrade(team, p, skill, judge, ctx.seed, ctx.season);
      };
      const curves = marketCurves(people.contracts ?? [], people.players, season, config.rate, config.cap, config.priceList);
      const sides = new Map<TeamId, Side>();
      const sideOf = (t: Team): Side => {
        const had = sides.get(t.id);
        if (had && had.team === t) return had;
        const s = tradeSide(t, people.staff, ctx.seed);
        sides.set(t.id, s);
        return s;
      };
      // The league's franchise quarterbacks: the ten best starting quarterbacks by today's rating (the QB exception).
      const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
      const qbs = people.teams.map((t) => (t.depthChart.QB ?? [])[0]).map((id) => (id ? byId.get(String(id)) : undefined))
        .filter((p): p is PlayerState => p !== undefined).sort((a, b) => config.rate(b) - config.rate(a)).slice(0, 10);
      // Where each team's picks will land (each GM's read of record and strength) and the class grades (step 5c).
      const drafts = tradeableDrafts(ctx.day);
      const landing = landingReads(people, ctx.state, drafts[0]!, ctx.seed);
      const classOf = classRead(people, ctx.day, ctx.seed);
      const c: Ctx = {
        people, at: ctx.day, rules: ctx.rules ?? DEFAULT_LEAGUE_RULES, seed: ctx.seed, cap, capFor: config.cap,
        value: { people, at: ctx.day, rules: ctx.rules, curves, rateFor, view: ahead },
        byId, sideOf, franchiseQbs: new Set(qbs.map((q) => String(q.bio.id))),
        drafts, landing, classOf,
      };
      const events: FranchiseEvent[] = [];
      const weight = (t: Team) => CALLER_WEIGHT[t.stance ?? "HOLD"];
      for (let n = 0; n < calls; n++) {
        const teams = c.people.teams;
        const total = teams.reduce((s, t) => s + weight(t), 0);
        let x = rng.next() * total;
        const caller = teams.find((t) => (x -= weight(t)) < 0) ?? teams[teams.length - 1]!;
        const before = c.people;
        call(caller, c, rng, n, events);
        if (c.people !== before) {
          // The league changed: refresh what the next call reads.
          c.byId = new Map(c.people.players.map((p) => [String(p.bio.id), p]));
          c.value = { ...c.value, people: c.people };
          sides.clear();
          ahead.setToday({ at: ctx.day, people: c.people, rules: ctx.rules });
        }
      }
      return events.length > 0 ? { people: c.people, events } : undefined;
    },
  }];
}
