/**
 * ADR-085 §4: what a player is worth on the open market, read from the league's own contracts.
 *
 * The market is the league's live veteran deals at his tag group, lowest to highest. A player's
 * price is the deal at the same place in that list as his grade holds among the players on those
 * deals, discounted for age. With the stand-in league these are the real contracts, so prices start
 * where the real market is and move as the league signs new deals. Step 14's "typical" list (`PriceList`)
 * prices him instead at what men rated like him typically earned on the 2026 market, at his place in his
 * group's ratings, grown with the cap (`TYPICAL_PAY_2026`).
 *
 * Constants are CHOSEN (provenance NONE) unless a comment says otherwise.
 */
import type { CalendarStamp, ContractKind, ContractYear, PlayerContract, PlayerId, PlayerState, Position, TeamId } from "@ff/contracts";
import { capNumber, guaranteedOf, liveIn, proration, prorate, withCapHits } from "./money.js";
import { BASE_CAP, TAG_GROUP, type TagGroup } from "./rules.js";
import { TYPICAL_PAY_2026 } from "./typicalPay2026.js";

/** Deals the open market sets. Rookie, practice-squad, tag and tender deals are priced by rule instead. */
const MARKET_KINDS: ReadonlySet<ContractKind | undefined> = new Set([undefined, "VETERAN", "EXTENSION", "MINIMUM"]);

/** A contract's average a year: every cap dollar over its real (not void) years. */
export function apyOf(c: PlayerContract): number {
  const real = c.years.filter((y) => !y.voidYear).length;
  return real === 0 ? 0 : c.years.reduce((s, y) => s + capNumber(y), 0) / real;
}

/**
 * A deal's own pay a year: its pay over its real years and its own signing bonus, without bonus money
 * carried over from an older deal (step 14: an early extension takes over the old deal's later years
 * and their bonus proration). What OverTheCap counts as a deal's APY. Only an extension made here can
 * carry bonus money over, so any other deal is its `apyOf` (the league file's deals keep their bonus as
 * proration alone, with no bonus total to count from).
 */
export function newPayOf(c: PlayerContract): number {
  if (c.kind !== "EXTENSION" || c.signingBonus === undefined) return apyOf(c);
  const real = c.years.filter((y) => !y.voidYear);
  if (real.length === 0) return 0;
  return (real.reduce((s, y) => s + capNumber(y) - proration(y), 0) + c.signingBonus) / real.length;
}

export interface MarketCurve {
  /** Live market deals' APYs, lowest first. */
  apys: number[];
  /** The grades of the players on those deals, lowest first. */
  grades: number[];
}

export type MarketCurves = ReadonlyMap<TagGroup, MarketCurve>;

/**
 * How a market prices a man (ADR-085 step 14). "rank": the deal at his place in the market, the pay of the
 * man rated where he is. "typical": what men rated like him typically earned on the 2026 market
 * (`TYPICAL_PAY_2026`), at his place in his group's ratings today, grown with the cap. A league year reads
 * `LeagueYearConfig.priceList`; the cap check sets "typical" with free agency's "offers" prices.
 */
export type PriceList = "rank" | "typical";

/**
 * The league's market at each tag group in a season, each deal at its own pay a year (`newPayOf`). With `cap`, each deal counts at its share of the
 * cap in its first season, in this season's dollars (as OverTheCap compares deals across years), so
 * prices keep pace with the cap. Each player counts once, on his latest market deal live this season
 * or last: last season's one-year deals (most of them cheap veterans' deals) stay on the list, so the
 * list holds the backups as well as the starters. With the "typical" list, each group's pay is the 2026
 * typical pay at each place, in this season's cap (the 2026 cap without `cap`); the deals still give the
 * ratings a man's place is read against.
 */
export function marketCurves(
  contracts: readonly PlayerContract[], players: readonly PlayerState[], season: number, rate: (p: PlayerState) => number,
  cap?: (season: number) => number, list: PriceList = "rank",
): MarketCurves {
  const byId = new Map(players.map((p) => [String(p.bio.id), p]));
  const latest = new Map<string, PlayerContract>();
  for (const c of contracts) {
    if (!MARKET_KINDS.has(c.kind) || !(liveIn(c, season) || liveIn(c, season - 1))) continue;
    const had = latest.get(String(c.player));
    if (!had || firstSeason(c, season) >= firstSeason(had, season)) latest.set(String(c.player), c);
  }
  const out = new Map<TagGroup, MarketCurve>();
  for (const c of latest.values()) {
    const p = byId.get(String(c.player));
    if (!p) continue;
    const g = TAG_GROUP[p.bio.position];
    const curve = out.get(g) ?? { apys: [], grades: [] };
    const first = firstSeason(c, season);
    const apy = newPayOf(c);
    curve.apys.push(cap ? apy * cap(season) / cap(first) : apy);
    curve.grades.push(rate(p));
    out.set(g, curve);
  }
  for (const c of out.values()) { c.apys.sort((a, b) => a - b); c.grades.sort((a, b) => a - b); }
  if (list === "typical") {
    const capNow = cap ? cap(season) : BASE_CAP;
    for (const [g, c] of out) c.apys = TYPICAL_PAY_2026[g].map((share) => share * capNow);
  }
  return out;
}

const firstSeason = (c: PlayerContract, fallback: number): number => c.years.find((y) => !y.voidYear)?.season ?? fallback;

/** Where `x` sits in an ascending list, 0..1, interpolated between neighbours (lowest = 0, highest = 1). */
export function percentileOf(sorted: readonly number[], x: number): number {
  const n = sorted.length;
  if (n === 0) return 0.5;
  if (n === 1 || x <= sorted[0]!) return n === 1 ? 0.5 : 0;
  if (x >= sorted[n - 1]!) return 1;
  let lo = 0;
  while (sorted[lo + 1]! < x) lo++;
  const span = sorted[lo + 1]! - sorted[lo]!;
  return (lo + (span === 0 ? 0 : (x - sorted[lo]!) / span)) / (n - 1);
}

/** The value at a place in an ascending list, interpolated. */
export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return 0;
  const i = Math.max(0, Math.min(sorted.length - 1, q * (sorted.length - 1)));
  const lo = Math.floor(i);
  const hi = Math.min(sorted.length - 1, lo + 1);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (i - lo);
}

/**
 * What a rating point costs on a market (ADR-085 step 14): the rise in a year's pay across the middle
 * half of the market (its 25th to 75th place), over the rise in grade across it. 0 for no market.
 */
export function pointPrice(curve: MarketCurve | undefined, span: readonly [number, number] = [0.25, 0.75]): number {
  if (!curve || curve.apys.length < 2) return 0;
  const grades = quantile(curve.grades, span[1]) - quantile(curve.grades, span[0]);
  const pay = quantile(curve.apys, span[1]) - quantile(curve.apys, span[0]);
  return grades > 0 && pay > 0 ? pay / grades : 0;
}

/** Positions whose players last longer: their age curve starts this many years later. */
const LATE_AGEING: ReadonlySet<Position> = new Set(["QB", "K", "P", "LS"]);
const AGE_SHIFT = 4;

/**
 * His age for the cap's age rules with growth off: his age, four years younger at QB, K, P and LS.
 * A man with a growth record is read by the age his expected change matches instead, with no
 * position in it (ADR-085 step 13, `AheadView.ruleAge`; owner, 2026-11-06: nothing is based on position).
 */
export function legacyRuleAge(age: number, position: Position): number {
  return age - (LATE_AGEING.has(position) ? AGE_SHIFT : 0);
}

/** What age takes off a price, at a rule age: nothing to 29, then a steady slide. */
export function ageFactorAt(a: number): number {
  if (a <= 29) return 1;
  return Math.max(0.45, 1 - 0.09 * (a - 29));
}

/** What age takes off a price: nothing to 29, then a steady slide (growth off). */
export function ageFactor(age: number, position: Position): number {
  return ageFactorAt(legacyRuleAge(age, position));
}

/** Real average deal lengths by a deal's size as a share of the cap, smallest first (`REAL_TERM`, `REAL_TERM_VETERAN`). */
export type TermTable = readonly { upTo: number; years: number }[];

/**
 * The real average length of a new deal by its size as a share of the cap: deals signed 2021 to 2025
 * in OverTheCap's table (REPORTED; counted 2026-10-31): up to 0.5% 1.41 years, to 1% 1.80, to 2%
 * 1.85, to 4% 2.28, to 8% 2.78, above 8% 3.55. The count took in the drafted and undrafted rookie
 * deals, whose lengths are set by rule (`REAL_TERM_VETERAN` leaves them out).
 */
const REAL_TERM: TermTable = [
  { upTo: 0.005, years: 1.41 }, { upTo: 0.01, years: 1.8 }, { upTo: 0.02, years: 1.85 },
  { upTo: 0.04, years: 2.28 }, { upTo: 0.08, years: 2.78 }, { upTo: Infinity, years: 3.55 },
];


/**
 * The same, counted over veteran deals alone (ADR-085, "Unspent cap room's fixes", 2026-12-26; the league year's
 * `veteranTerms`, switched off by default): OverTheCap's deals signed 2021 to 2025 less the drafted and undrafted
 * rookie deals, whose lengths are set by rule (REPORTED; COUNTED 2026-12-26): up to 0.5% of the cap 1.08 years
 * (13,897 deals, 92% of them for one year), to 1% 1.08 (2,062, 93%), to 2% 1.47 (758, 62%), to 4% 2.09 (467,
 * 31%), to 8% 2.75 (361, 18%), above 8% 3.52 (193, 11%). The same count with the rookie deals left in gives
 * 1.41, 1.65, 1.85, 2.28, 2.80 and 3.52, about `REAL_TERM`'s figures, so `REAL_TERM` reads a role veteran's
 * deal as long as a mid-round pick's four-year rookie deal makes the average.
 */
export const REAL_TERM_VETERAN: TermTable = [
  { upTo: 0.005, years: 1.08 }, { upTo: 0.01, years: 1.08 }, { upTo: 0.02, years: 1.47 },
  { upTo: 0.04, years: 2.09 }, { upTo: 0.08, years: 2.75 }, { upTo: Infinity, years: 3.52 },
];

/** Years a younger player adds to the real length (an older one takes off), a year of age (CHOSEN). */
const TERM_PER_AGE = 0.2;

/**
 * How many years a deal runs. Old ones run one year, and the young and good run longest. With the
 * deal's share of the cap, the length starts from the real average for deals that size, longer for
 * a younger man and shorter for an older one, within the age limits.
 */
export function termFor(age: number, position: Position, percentile: number, capShare?: number, table?: TermTable): number {
  return termAt(legacyRuleAge(age, position), percentile, capShare, table);
}

/** `termFor` at a rule age (`legacyRuleAge`, or step 13's age by expected change), reading `table` (default `REAL_TERM`). */
export function termAt(a: number, percentile: number, capShare?: number, table: TermTable = REAL_TERM): number {
  let years = a <= 27 ? 4 : a <= 29 ? 3 : a <= 31 ? 2 : 1;
  if (percentile >= 0.9 && a <= 29) years += 1;
  if (capShare !== undefined) {
    const real = table.find((t) => capShare <= t.upTo)!.years;
    return Math.max(1, Math.min(years, Math.round(real + TERM_PER_AGE * (27 - a))));
  }
  if (percentile < 0.4) years = Math.min(years, 2);
  if (percentile < 0.15) years = 1;
  return years;
}

/**
 * How real deals are built, by what they pay and how long they run (ADR-085 step 14): the signing
 * bonus's share of the deal and the share guaranteed at signing, bonus included. COUNTED: OverTheCap's
 * new-team veteran deals signed 2021-25 (the man's previous season with another team), medians, the bonus
 * read from the deal's first season's proration (s14 `real_bonus.py`). Pay is a share of the cap: about
 * the minimum (up to 1.1 times his minimum salary: 95% of real ones guarantee nothing), under the middle
 * class (to $2M of 2026's cap), the middle class (to 4%), big deals. Deals under the middle class run a
 * year (276 real ones against 7 longer), so every length reads the one-year row.
 */
export const REAL_STRUCTURE = {
  minimumUpTo: 1.1,
  middleFrom: 2_000_000 / 301_200_000,
  bigFrom: 0.04,
  /** [bonus share, guaranteed share] for deals of 1, 2 and 3+ years. */
  underMiddle: [[0.10, 0.23], [0.10, 0.23], [0.10, 0.23]],
  middle: [[0.23, 0.74], [0.25, 0.50], [0.23, 0.48]],
  big: [[0.24, 0.90], [0.22, 0.60], [0.25, 0.52]],
} as const;

/** How a real deal at this pay (a share of the cap) and length is built; `atMinimum` when it pays about his minimum. */
export function realStructure(capShare: number, years: number, atMinimum: boolean): { bonusShare: number; guaranteedShare: number } {
  if (atMinimum) return { bonusShare: 0, guaranteedShare: 0 };
  const rows = capShare >= REAL_STRUCTURE.bigFrom ? REAL_STRUCTURE.big
    : capShare >= REAL_STRUCTURE.middleFrom ? REAL_STRUCTURE.middle : REAL_STRUCTURE.underMiddle;
  const [bonusShare, guaranteedShare] = rows[Math.min(3, Math.max(1, Math.round(years))) - 1]!;
  return { bonusShare, guaranteedShare };
}

export interface Valuation {
  /** His place among the players on market deals at his tag group, 0..1. */
  percentile: number;
  /** His price a year. */
  apy: number;
  years: number;
}

/**
 * ADR-085 step 13: how a man with a growth record is valued. The grade already looks ahead, so his
 * age takes nothing off the price; the deal's length comes from the age his expected change matches;
 * and the price is set on his expected rating across the deal's years.
 */
export interface ValueAhead {
  /** His age for the age rules (`AheadView.ruleAge`). */
  readonly ruleAge: number;
  /** What to add to the grade to read his expected rating across a deal of `years` (`AheadView.dealShift`). */
  readonly shift: (years: number) => number;
}

/**
 * A player's market price from a grade (the grader's own view of him). With `cap`, the deal's length
 * follows the real lengths for its size (`terms`, `REAL_TERM` unless given). With `ahead` (step 13), the
 * length is read first, at the grade, and the price then at his expected rating across that many years.
 */
export function valuePlayer(
  p: PlayerState, grade: number, curves: MarketCurves, minimum: number, cap?: number, ahead?: ValueAhead, terms?: TermTable,
): Valuation {
  const curve = curves.get(TAG_GROUP[p.bio.position]);
  const placeOf = (g: number) => (curve ? percentileOf(curve.grades, g) : 0.5);
  const priceAt = (percentile: number, factor: number) =>
    Math.max(minimum, Math.round((curve ? quantile(curve.apys, percentile) : minimum) * factor / 1000) * 1000);
  if (ahead) {
    const first = placeOf(grade);
    const years = termAt(ahead.ruleAge, first, cap ? priceAt(first, 1) / cap : undefined, terms);
    const percentile = placeOf(grade + ahead.shift(years));
    return { percentile, apy: priceAt(percentile, 1), years };
  }
  const percentile = placeOf(grade);
  const apy = priceAt(percentile, ageFactor(p.bio.age, p.bio.position));
  return { percentile, apy, years: termFor(p.bio.age, p.bio.position, percentile, cap ? apy / cap : undefined, terms) };
}

/**
 * Real veteran deal lengths by size and age (ADR-085, "Unspent cap room's fixes"; the league year's `veteranTerms`,
 * switched off by default): OverTheCap's deals signed 2021 to 2025 less the drafted and undrafted rookie deals, by
 * size as a share of the cap, the men 31 or older at signing (the signing year less the birth year) apart from the
 * rest, the number running one, two, three, four and five or more years (REPORTED; COUNTED 2026-12-26). The deals
 * with no birth date in the table, about a quarter of them and most of those above 4% of the cap, count with the
 * rest. Up to 1% of the cap age matters little: 87% of the men 25 or younger sign for one year, 94% of those 26 to
 * 28 and 98% to 99% of those 29 or older. From 2% the older men's deals run about a year shorter.
 */
export type TermMix = readonly { upTo: number; rest: readonly number[]; older: readonly number[] }[];
export const REAL_TERM_MIX_VETERAN: TermMix = [
  { upTo: 0.005, rest: [11949, 1051, 39, 1, 0], older: [852, 5, 0, 0, 0] },
  { upTo: 0.01, rest: [1506, 98, 15, 10, 0], older: [418, 14, 0, 1, 0] },
  { upTo: 0.02, rest: [382, 194, 47, 9, 0], older: [88, 33, 4, 1, 0] },
  { upTo: 0.04, rest: [107, 132, 132, 21, 3], older: [40, 24, 8, 0, 0] },
  { upTo: 0.08, rest: [48, 45, 146, 68, 13], older: [16, 13, 10, 1, 1] },
  { upTo: Infinity, rest: [21, 11, 37, 80, 35], older: [1, 1, 5, 1, 1] },
];

/** The age from which a deal is drawn from the older men's lengths (`REAL_TERM_MIX_VETERAN`). */
const TERM_OLDER_AGE = 31;

/**
 * How long a deal runs, drawn from real veteran deals its size (`capShare`, its pay as a share of the cap) signed by
 * men his age (`a`, his age for the rules): `u` is a draw in [0, 1), and the length is the one at that place among
 * the real deals' lengths, so the deals a league signs run as real ones do, most small ones for one year.
 */
export function termDrawn(a: number, capShare: number, u: number, mix: TermMix = REAL_TERM_MIX_VETERAN): number {
  const band = mix.find((m) => capShare <= m.upTo) ?? mix[mix.length - 1]!;
  const counts = Math.round(a) >= TERM_OLDER_AGE ? band.older : band.rest;
  let left = u * counts.reduce((sum, c) => sum + c, 0);
  for (let k = 0; k < counts.length; k++) {
    left -= counts[k]!;
    if (left < 0) return k + 1;
  }
  return counts.length;
}

export interface VeteranDeal {
  player: PlayerId;
  team: TeamId;
  /** The first season of the deal. */
  season: number;
  signedAt: CalendarStamp;
  apy: number;
  years: number;
  bonusShare: number;
  /** Whole years fully guaranteed from the first. `guaranteedShare`, when given, takes its place. */
  guaranteedYears: number;
  /**
   * The share of the deal guaranteed at signing, bonus included (`realStructure`): base salary is
   * guaranteed from the first year on until the deal reaches it, the last year it reaches in part.
   */
  guaranteedShare?: number;
  /** Each year's minimum salary (index 0 = the first season). */
  minimum: (yearIndex: number) => number;
  kind?: Extract<ContractKind, "VETERAN" | "EXTENSION" | "MINIMUM">;
  /**
   * The first year's cap number as a share of the deal's yearly value (step 11). Absent = base
   * salaries rise evenly. With it, the first year's base is set so its cap number comes to this share
   * (never under the minimum), and the rest of the base rises over the later years.
   */
  firstYearShare?: number;
}

/**
 * Step 11: a real multi-year deal's first-year cap number as a share of its yearly value, by its size
 * as a share of the cap (REPORTED, counted: OverTheCap's table, deals of $2M+ a year and 2+ years
 * signed 2021 to 2024, median; new-team and own-team deals agree within 0.02). Real deals put the
 * money in later years and spread signing bonuses, so a big deal costs about a third of its value now.
 */
export const REAL_FIRST_YEAR: readonly { upTo: number; share: number }[] = [
  { upTo: 0.01, share: 0.81 },
  { upTo: 0.02, share: 0.75 },
  { upTo: 0.04, share: 0.59 },
  { upTo: 0.08, share: 0.45 },
  { upTo: Infinity, share: 0.34 },
];

export function firstYearShareFor(capShare: number): number {
  return (REAL_FIRST_YEAR.find((b) => capShare <= b.upTo) ?? REAL_FIRST_YEAR[REAL_FIRST_YEAR.length - 1]!).share;
}

/** Raises a year in base salary over a deal (CHOSEN; real deals usually rise). */
const BASE_RAISE = 0.05;

/**
 * A veteran deal worth `apy × years`: part paid as a signing bonus spread over the years, the rest
 * as base salary rising 5% a year, never below the minimum. The first `guaranteedYears` are fully
 * guaranteed, or, with `guaranteedShare`, base salary from the first year on up to that share of the deal.
 */
export function veteranContract(d: VeteranDeal): PlayerContract {
  const total = Math.round(d.apy * d.years / 1000) * 1000;
  const bonus = Math.round(total * d.bonusShare / 1000) * 1000;
  const weights = Array.from({ length: d.years }, (_, i) => (1 + BASE_RAISE) ** i);
  const shares = prorate(bonus, d.years);
  // The first year's base, when the deal sets its first-year cap number; the later years share the rest.
  const first = d.firstYearShare !== undefined && d.years >= 2
    ? Math.min(total - bonus, Math.max(d.minimum(0), Math.round((d.firstYearShare * d.apy - (shares[0] ?? 0)) / 1000) * 1000))
    : undefined;
  const later = first === undefined ? weights : weights.slice(1);
  const sum = later.reduce((a, b) => a + b, 0);
  const left = total - bonus - (first ?? 0);
  const years: ContractYear[] = weights.map((w, i) => ({
    season: d.season + i,
    baseSalary: i === 0 && first !== undefined ? first : Math.max(d.minimum(i), Math.round(left * w / sum / 1000) * 1000),
    signingBonusProration: shares[i] ?? 0,
    guarantees: { fullyGuaranteed: i < d.guaranteedYears },
    capHit: 0,
  }));
  if (d.guaranteedShare !== undefined) {
    let owed = Math.max(0, Math.round((d.guaranteedShare * total - bonus) / 1000) * 1000);
    for (const y of years) {
      const whole = owed > 0 && owed >= y.baseSalary;
      y.guarantees = { fullyGuaranteed: whole };
      if (!whole && owed > 0) y.guaranteedSalary = owed;
      owed = whole ? owed - y.baseSalary : 0;
    }
  } else if (first !== undefined && d.guaranteedYears > 0) {
    // A shaped deal guarantees as much base as the even deal would: its small first year is not all of it.
    const target = d.guaranteedYears * (total - bonus) / d.years;
    let held = 0;
    for (const y of years) {
      y.guarantees = { fullyGuaranteed: held < target };
      if (held < target) held += y.baseSalary;
    }
  }
  return withCapHits({
    player: d.player, team: d.team, signedAt: d.signedAt, kind: d.kind ?? (d.apy <= d.minimum(0) ? "MINIMUM" : "VETERAN"),
    ...(bonus > 0 ? { signingBonus: bonus } : {}), years,
  });
}

/** Share of a deal's money that is guaranteed at signing (bonus plus guaranteed base, whole years and part ones). */
export function guaranteedShare(c: PlayerContract): number {
  const total = (c.signingBonus ?? 0) + c.years.reduce((s, y) => s + y.baseSalary, 0);
  const g = (c.signingBonus ?? 0) + c.years.reduce((s, y) => s + guaranteedOf(y), 0);
  return total === 0 ? 0 : g / total;
}

/** Re-exported for the market: a year's cap number. */
export { capNumber };
export const contractYearOf = (c: PlayerContract, season: number): ContractYear | undefined => c.years.find((y) => y.season === season);
