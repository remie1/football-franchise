/**
 * ADR-085 §4 with player-personality.md §4 (owner's Q5 b): an offer is judged as need satisfaction,
 * not price alone. Money is weighed against winning, playing time, loyalty and how much is
 * guaranteed, each by the player's own need weights, reweighted by career stage (§2: young players
 * want playing time, prime players money, veterans winning). Players' needs are still placeholders
 * (ADR-079 Q7), so every player starts from the same weights; real personalities make this richer.
 *
 * ADR-105 §8 (its build step 6): with the whole sheet read (`OfferTerms.more`), he also weighs what the
 * team itself is to him (`TeamNeed`: its stars, an old coach there, how it is run and the rest), each by
 * his own weight on it, inside the same reach.
 *
 * Constants are CHOSEN (provenance NONE).
 */
import { compareStamps, createRng, type CalendarStamp, type PlayerContract, type PlayerState } from "@ff/contracts";
import { stageWeight } from "../personality/stage.js";
import { readSheet } from "../players/sheet.js";
import { newPayOf } from "./value.js";

export type NegotiationNeed = "money" | "winning" | "playingTime" | "loyalty" | "contractStructure";
const NEEDS: readonly NegotiationNeed[] = ["money", "winning", "playingTime", "loyalty", "contractStructure"];

/** ADR-105 §8: the needs an offer meets, or not, by the team it comes from (`personality/offers.ts`). */
export type TeamNeed =
  | "coStars" | "reunion" | "orgCompetence" | "positionalCompetition" | "championshipWindow" | "coachingStyle" | "lockerRoom" | "spite";
export const TEAM_NEEDS: readonly TeamNeed[] = [
  "coStars", "reunion", "orgCompetence", "positionalCompetition", "championshipWindow", "coachingStyle", "lockerRoom", "spite",
];
/** How a team meets each of them for one man, -1 (unmet) to 1 (met); an absent need weighs nothing. */
export type TeamScores = Readonly<Partial<Record<TeamNeed, number>>>;

/** The most an offer's non-money side can move its worth, up or down (0.25 = 25%). */
export const NON_MONEY_REACH = 0.25;

/** His five weights before they are shared out over their sum: his sheet's (`needWeights`), by his career stage. */
function rawWeights(p: PlayerState, personality: boolean): Record<NegotiationNeed, number> {
  const raw: Record<NegotiationNeed, number> = { money: 1, winning: 1, playingTime: 1, loyalty: 0.6, contractStructure: 0.6 };
  const needs = readSheet(p, personality).needs;
  for (const k of NEEDS) {
    const w = needs[k];
    if (w !== undefined) raw[k] = w;
  }
  // ADR-102 §3: his career stage's weights, the shared curve (young men playing time, prime men money, veterans winning and loyalty).
  for (const k of NEEDS) raw[k] *= stageWeight(k, p.bio.age);
  return raw;
}

/**
 * A player's weights over what he wants, summing to 1. His own needs are read only with the personality
 * switch on (ADR-102 step 2, `readSheet`); off, every man has the same weights before his age's.
 */
export function needWeights(p: PlayerState, personality = false): Record<NegotiationNeed, number> {
  const raw = rawWeights(p, personality);
  const sum = NEEDS.reduce((s, k) => s + raw[k], 0);
  return Object.fromEntries(NEEDS.map((k) => [k, raw[k] / sum])) as Record<NegotiationNeed, number>;
}

/**
 * ADR-105 §8: what the team itself adds to an offer's pull: each of its scores by his weight on that need (his
 * sheet's, 1 when it has none, by his career stage), over the sum the five needs of every offer are shared by. So a
 * need of weight 1 counts as one of them does, and his weight on money, his ask and the reach stay as they were.
 */
function teamPull(p: PlayerState, more: TeamScores, personality: boolean): number {
  const raw = rawWeights(p, personality);
  const sum = NEEDS.reduce((s, k) => s + raw[k], 0);
  const needs = readSheet(p, personality).needs;
  let pull = 0;
  for (const k of TEAM_NEEDS) {
    const score = more[k];
    if (score !== undefined) pull += (needs[k] ?? 1) * stageWeight(k, p.bio.age) / sum * score;
  }
  return pull;
}

export interface OfferTerms {
  apy: number;
  /** Share of the deal's money guaranteed at signing, 0..1. */
  guaranteed: number;
  /** The offering team's win share last season, 0..1. */
  winShare: number;
  /** Would he start there? */
  starts: boolean;
  /** Is it his own team? */
  ownTeam: boolean;
  /** ADR-105 §8: what the team itself is to him (`offerReader`'s scores); absent, only the terms above weigh, as before. */
  more?: TeamScores;
}

/** An offer's worth to him, in units of his asking price (1 = exactly what he asked for). `personality` as in `needWeights`. */
export function offerWorth(p: PlayerState, offer: OfferTerms, ask: number, personality = false): number {
  const w = needWeights(p, personality);
  const terms = w.winning * (offer.winShare - 0.5) * 2
    + w.playingTime * (offer.starts ? 1 : -0.5)
    + w.loyalty * (offer.ownTeam ? 1 : 0)
    + w.contractStructure * Math.max(-1, Math.min(1, (offer.guaranteed - 0.3) * 2));
  const tilt = offer.more === undefined ? terms : terms + teamPull(p, offer.more, personality);
  // Money's own weight scales how much the rest can matter: a mercenary barely notices it.
  const reach = NON_MONEY_REACH * (1 - w.money);
  return (offer.apy / Math.max(1, ask)) * (1 + reach * Math.max(-1, Math.min(1, tilt / Math.max(1e-9, 1 - w.money))));
}

/** The market windows (franchise-calendar.md §6): the asking price starts high and falls. */
export type MarketWindow = "PREMIUM" | "VALUE" | "BARGAIN";
export const WINDOW_ASK: Readonly<Record<MarketWindow, number>> = { PREMIUM: 1.1, VALUE: 1.0, BARGAIN: 0.85 };
/** In the bargain basement the ask keeps falling each week. */
export const BARGAIN_WEEKLY = 0.97;
/** How far an agent's optimism moves an ask (1 SD), times the weight he puts on money. */
export const AGENT_SPREAD = 0.15;

/** His asking price: his value, his agent's optimism, the window. Never below `floor`. `personality` as in `needWeights`. */
export function askingPrice(
  p: PlayerState, value: number, window: MarketWindow, weeksIntoBargain: number, floor: number, seed: string, season: number,
  personality = false,
): number {
  const rng = createRng(seed, `ask/${season}/${String(p.bio.id)}`);
  const optimism = 1 + AGENT_SPREAD * needWeights(p, personality).money * (2 * rng.next() - 1);
  const fall = window === "BARGAIN" ? BARGAIN_WEEKLY ** Math.max(0, weeksIntoBargain) : 1;
  return Math.max(floor, Math.round(value * optimism * WINDOW_ASK[window] * fall / 1000) * 1000);
}

/**
 * ADR-085 step 14, the small walk-away (the cap doc's "A walk-away, tried in scratch", 2026-11-30; built
 * switched off for the owner to see before anything turns on; `LeagueYearConfig.lowestPrice`). Real
 * established veterans mostly take the cut their market offers, but some who earned well walk away
 * rather than play for far less (the owner's notes, 2026-11-29). Past `fromAge` a man will not sign
 * for less than a share of his last deal's pay a year, growing by `perYear` a year to `most`, times a
 * draw of his own: in practice a man who earned well turns the minimum down.
 */
export interface LowestPriceRule {
  /** The age at or below which a man plays for his minimum (the share starts to grow past it). */
  readonly fromAge: number;
  /** How much of his last deal's pay a year the share grows by each year past `fromAge`. */
  readonly perYear: number;
  /** The share's ceiling. */
  readonly most: number;
  /** The spread of his own draw: the standard deviation of its log. */
  readonly spread: number;
}

/**
 * CHOSEN (provenance NONE) until the joint tuning with the aging work: sized in scratch on its tree
 * (three tuning seeds, eight seasons, the price fix and the medical read on), where men 33 and over
 * whose deals of 1.5% of the cap or more ran out then signed again .79 of the time (starters .83, the
 * rest .69; MEASURED, against real .62 / .73 / .58) and 32 and under did not move.
 */
export const LOWEST_PRICE: LowestPriceRule = { fromAge: 32, perYear: 0.08, most: 0.16, spread: 0.5 };

/** The switch (`LeagueYearConfig.lowestPrice`, shared with the draft's and the players' steps by `runSeason`). */
export interface LowestPrice {
  /** The walk's own seed, the same in every season's walk, so a man's draw is his for his whole career. */
  readonly seed: string;
  /** Default `LOWEST_PRICE`. */
  readonly rule?: LowestPriceRule;
}

function gauss(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * The least he will sign for: `floor` (his minimum), or the rule's share of `lastPay` (his last deal's
 * own pay a year, at most all of it) when that is more. Switched off (no `price`): `floor`. The draw is
 * forked by his id alone, so adding a man never changes another's. Where he names a price it is a floor
 * under his ask, which the rest of an offer can still move him a little below, as with any ask
 * (`offerWorth`); a minimum deal he turns down whenever this is above his minimum (`takesMinimum`).
 */
export function lowestPrice(p: PlayerState, lastPay: number, floor: number, price: LowestPrice | undefined): number {
  if (price === undefined) return floor;
  const r = price.rule ?? LOWEST_PRICE;
  const share = Math.min(r.most, r.perYear * Math.max(0, p.bio.age - r.fromAge));
  if (share <= 0 || lastPay <= 0) return floor;
  const rng = createRng(price.seed, `lowest/${String(p.bio.id)}`);
  const own = Math.exp(r.spread * gauss(rng.next(), rng.next()));
  // Never more than he earned on it: a man who played for his minimum will do so again.
  return Math.max(floor, Math.round(lastPay * Math.min(1, share * own) / 1000) * 1000);
}

/**
 * What each man earned on his last deal, a year: the own pay (`newPayOf`) of the deal the book holds
 * for him that was signed last (squad deals left out; on the same day, the one that runs later), so a
 * man cut from a long deal who then signed a short one is read at the short one. For `lowestPrice`; a
 * man the book holds no deal for is absent.
 */
export function lastPays(contracts: readonly PlayerContract[]): Map<string, number> {
  const latest = new Map<string, { at: CalendarStamp; end: number; pay: number }>();
  for (const c of contracts) {
    if (c.kind === "PRACTICE_SQUAD") continue;
    const real = c.years.filter((y) => !y.voidYear);
    if (real.length === 0) continue;
    const end = Math.max(...real.map((y) => y.season));
    const id = String(c.player);
    const was = latest.get(id);
    const order = was ? compareStamps(c.signedAt, was.at) : 1;
    if (order > 0 || (order === 0 && end >= was!.end)) latest.set(id, { at: c.signedAt, end, pay: newPayOf(c) });
  }
  return new Map([...latest].map(([id, v]) => [id, v.pay]));
}

/**
 * Will he take a deal paying `floor` (his minimum) at all? Switched off, always. A memo over one day's
 * signings, reading what each man earned last (`lastPays`) from `contracts`, the day's book as it stood
 * before them, only once a man is first asked.
 */
export function takesMinimum(price: LowestPrice | undefined, contracts: readonly PlayerContract[] | undefined): (p: PlayerState, floor: number) => boolean {
  if (price === undefined) return () => true;
  let paid: Map<string, number> | undefined;
  const said = new Map<string, boolean>();
  return (p, floor) => {
    const id = String(p.bio.id);
    let yes = said.get(id);
    if (yes === undefined) {
      paid ??= lastPays(contracts ?? []);
      yes = lowestPrice(p, paid.get(id) ?? 0, floor, price) <= floor;
      said.set(id, yes);
    }
    return yes;
  };
}
