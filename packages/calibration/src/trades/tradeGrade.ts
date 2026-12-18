/**
 * ADR-095 step 7, the many-season trade check's grade: the walk's trade lines (`tradeLines.ts`) set
 * against the real NFL's counts, and, when the same seeds were also played with every GM's style
 * flipped, analytic-leaning teams against traditional-leaning ones (ADR-095 §3.3).
 *
 * The real side (`REAL_TRADES`) was counted from nflverse's trade list with its draft picks, 2016 to
 * 2025: each measure's mean a season and its lowest and highest season. A measure of ours is "in the
 * real range" when its mean a season over every seed and season lies between the real lowest and
 * highest seasons (CHOSEN: a loose band, the spread of real seasons, never a single number to hit).
 *
 * The style comparison (§3.3): each seed played twice, with the styles as drawn and with every style
 * flipped (100 less the draw), so the same teams carry each style. A team-season leans analytic when
 * its GM's style is over 50 and traditional when under. Per seed, the gap is the analytic teams' mean
 * less the traditional teams', averaged over the two runs, so a team's own strength counts on both
 * sides; the seeds' gaps give the mean gap and its standard error. Balanced means the mean gap lies
 * within two standard errors of zero (CHOSEN), on wins, playoff places, cap used, dead money and the
 * value each side gave and got in trades (picks on the Market curve, men at the real market's price
 * for one man, `manMarketValue`). Beside the gaps, how many seasons each side won more games a team,
 * and its longest such stretch, so each style's winning stretches show.
 */
import type { TradeDealLine, TradeSeasonLine, TradeWindow } from "./tradeLines.js";

/** A real measure: its mean a season, and its lowest and highest season. */
export interface RealRange { readonly mean: number; readonly min: number; readonly max: number }

/**
 * The real counts (nflverse `nfldata/data/trades.csv` with `draft_picks.csv`, seasons 2016-2025,
 * counted 2026-12-18). A pick's row names the man later drafted with it, so only rows with no pick
 * count as players; from 2023 a pick's row names nobody, so a traded first-round pick is matched to
 * the man taken with it by its number. Windows by date: the new league year to 19 April, draft week
 * (20 April to 3 May), May to July, August to 9 September, and the season to the deadline; the draft's
 * own three days apart for picks-only trades.
 */
export const REAL_TRADES = {
  all: { mean: 85.3, min: 50, max: 102 },
  withPlayer: { mean: 52.4, min: 24, max: 65 },
  withPlayerBy: {
    leagueYear: { mean: 13.7, min: 5, max: 19 },
    draftWeek: { mean: 3.4, min: 1, max: 7 },
    summer: { mean: 2.6, min: 0, max: 5 },
    camp: { mean: 18.8, min: 9, max: 27 },
    season: { mean: 13.9, min: 5, max: 20 },
  },
  /** Trades of picks alone on the draft's days. */
  draftDays: { mean: 32.1, min: 24, max: 41 },
  /** The same by the earliest round of that draft's picks moved: rounds 1, 2-3 and 4-7 (the draft's three days). */
  draftDaysByRounds: { first: 5.3, second: 12.8, late: 14.0 },
  /** Draft-day trades of picks alone with a later draft's pick in them. */
  draftDaysWithFuture: 7.6,
  /** Trades where each side sends a man. */
  swaps: { mean: 7.3, min: 4, max: 12 },
  /** One man one way, with picks in the trade (either way). */
  oneManForPicks: { mean: 44.0, min: 17, max: 54 },
  /**
   * Of those, every pick to his old team (one man for picks alone), and the rest (a pick back the other
   * way, or picks sent with him): recounted 2026-12-18 from the same file. All 176 of the rest sent
   * picks both ways; none sent picks with him and got nothing back.
   */
  oneManForPicksAlone: { mean: 26.4, min: 13, max: 36 },
  oneManPicksOtherWays: { mean: 17.6, min: 4, max: 25 },
  /**
   * Trades where one side sends nothing: none (851 of the 853 trades sent something each way; the other
   * two are draft-day rows the file keeps with one side missing). Counted 2026-12-18.
   */
  oneWay: { mean: 0, min: 0, max: 0 },
  /** First-round picks of the coming draft traded from the new league year to the draft. */
  firstRoundMoved: { mean: 10.7, min: 5, max: 16 },
  /** Of those, the ones used on a quarterback. */
  quarterbackTradeUps: { mean: 1.6, min: 0, max: 4 },
  /**
   * Traded picks by draft, counted from the next draft at the trade's date (through the draft's third
   * day), in trades with a player (835 picks) and in picks-only trades (1,161; recounted 2026-12-18).
   */
  pickDrafts: {
    withPlayer: { next: 0.660, after: 0.296, twoAfter: 0.044 },
    picksOnly: { next: 0.917, after: 0.079, twoAfter: 0.003 },
  },
  /**
   * One man for picks alone, the picks valued on the Market curve (pick 1 = 1; a later draft's pick at
   * its round's middle, 0.43 a year): the median by his deal's share of the cap (first count,
   * 2026-12-16, 128 trades with a deal found, ADR-095's provenance).
   */
  oneManPrice: { under4: 0.0025, from4to10: 0.01, over10: 0.085 },
  /**
   * The same trades' price as a fit (ADR-095's provenance, R2 0.38): log of the picks' Market value =
   * -4.55 + 27.3 x his deal's share of the cap - 0.03 x years left - 0.061 x age.
   */
  oneManFit: { intercept: -4.55, apyShare: 27.3, yearsLeft: -0.03, age: -0.061 },
  /** Picks-only trades: the typical miss of the two sides' Market values (the curve's fit, 338 trades). */
  pickForPickMiss: 0.10,
} as const;

/** The Market curve (ADR-095 §4; fitted to 338 real picks-only trades): pick n's value, pick 1 = 1. */
export const marketCurve = (n: number): number => Math.exp(-0.08 * Math.pow(Math.max(1, n) - 1, 0.78));
/** The real markdown a year for a later draft's pick (ADR-095 step 3). */
export const FUTURE_MARKDOWN = 0.43;

const mean = (xs: readonly number[]) => (xs.length === 0 ? NaN : xs.reduce((s, x) => s + x, 0) / xs.length);
const median = (xs: readonly number[]) => {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const sd = (xs: readonly number[]) => {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const corr = (a: readonly number[], b: readonly number[]) => {
  const ma = mean(a), mb = mean(b);
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < a.length; i++) { sab += (a[i]! - ma) * (b[i]! - mb); saa += (a[i]! - ma) ** 2; sbb += (b[i]! - mb) ** 2; }
  return saa === 0 || sbb === 0 ? NaN : sab / Math.sqrt(saa * sbb);
};

// --- one season's counts --------------------------------------------------------------------------

/** The draft held in a season's line, or the season after its season when none was held. */
const draftOf = (l: TradeSeasonLine) => l.draft?.draft ?? l.season + 1;
const withPlayer = (d: TradeDealLine) => d.men.length > 0;
const picksOnly = (d: TradeDealLine) => d.men.length === 0 && d.picks.length > 0;
const isSwap = (d: TradeDealLine) => new Set(d.men.map((m) => m.from)).size >= 2;
/** One man and picks, as the real count takes it (the picks may go either way). */
const isOneManAndPicks = (d: TradeDealLine) => d.men.length === 1 && d.picks.length > 0;
/** One man for picks alone, every pick to his old team: the trades the real price fit read. */
const isOneManForPicks = (d: TradeDealLine) => isOneManAndPicks(d) && d.picks.every((p) => p.to === d.men[0]!.from);
/** A trade where one side sends nothing. */
const isOneWay = (d: TradeDealLine) => new Set([...d.men.map((m) => m.from), ...d.picks.map((p) => p.from)]).size < 2;
/** A trade made after the draft, in the spring and summer, looks to the next season's draft. */
const afterDraft = (d: TradeDealLine) => d.window === "summer";
const springBeforeDraft = (d: TradeDealLine) => d.window === "leagueYear" || d.window === "draftWeek" || d.window === "draftDay";

export interface SeasonCounts {
  readonly all: number;
  readonly withPlayer: number;
  readonly withPlayerBy: Record<Exclude<TradeWindow, "draftDay">, number>;
  readonly draftDays: number;
  readonly draftDaysByRounds: { first: number; second: number; late: number };
  readonly draftDaysWithFuture: number;
  readonly swaps: number;
  readonly oneManForPicks: number;
  readonly oneManForPicksAlone: number;
  readonly oneWay: number;
  readonly firstRoundMoved: number;
  readonly quarterbackTradeUps: number;
  readonly calls: number;
  readonly voided: number;
  readonly ended: Record<string, number>;
  /** Traded picks by draft from the next one at the trade, [next, the one after, two after or later], in trades with a player and in picks-only trades. */
  readonly pickDrafts: { readonly withPlayer: [number, number, number]; readonly picksOnly: [number, number, number] };
}

/** What one season's line counts, in the real counts' own terms. */
export function seasonCounts(l: TradeSeasonLine): SeasonCounts {
  const draft = draftOf(l);
  const byWindow = { leagueYear: 0, draftWeek: 0, summer: 0, camp: 0, season: 0 };
  const rounds = { first: 0, second: 0, late: 0 };
  let draftDays = 0, withFuture = 0;
  const r1 = new Map<string, number | undefined>();
  const pickDrafts = { withPlayer: [0, 0, 0] as [number, number, number], picksOnly: [0, 0, 0] as [number, number, number] };
  for (const d of l.deals) {
    if (withPlayer(d)) {
      const w = d.window === "draftDay" ? "draftWeek" : d.window;
      if (w !== "shut") byWindow[w]++;
    }
    if (d.window === "draftDay" && picksOnly(d)) {
      draftDays++;
      const now = d.picks.filter((p) => p.draft === draft).map((p) => p.round);
      const top = now.length > 0 ? Math.min(...now) : 0;
      if (top === 1) rounds.first++; else if (top === 2 || top === 3) rounds.second++; else rounds.late++;
      if (d.picks.some((p) => p.draft > draft)) withFuture++;
    }
    for (const p of d.picks) {
      const next = afterDraft(d) ? draft + 1 : draft;
      const ahead = Math.min(2, Math.max(0, p.draft - next)) as 0 | 1 | 2;
      pickDrafts[withPlayer(d) ? "withPlayer" : "picksOnly"][ahead] += 1;
      if (p.round === 1 && p.draft === draft && springBeforeDraft(d)) r1.set(`${p.originalTeam}/${p.kind}`, p.overall);
    }
  }
  const qbAt = new Set((l.draft?.picks ?? []).filter((p) => p.round === 1 && p.position === "QB").map((p) => p.overall));
  const quarterbackTradeUps = [...r1.values()].filter((n) => n !== undefined && qbAt.has(n)).length;
  return {
    all: l.deals.length, withPlayer: l.deals.filter(withPlayer).length, withPlayerBy: byWindow,
    draftDays, draftDaysByRounds: rounds, draftDaysWithFuture: withFuture,
    swaps: l.deals.filter(isSwap).length, oneManForPicks: l.deals.filter(isOneManAndPicks).length,
    oneManForPicksAlone: l.deals.filter(isOneManForPicks).length,
    oneWay: l.deals.filter(isOneWay).length,
    firstRoundMoved: r1.size, quarterbackTradeUps,
    calls: l.calls, voided: l.voided, ended: l.ended, pickDrafts,
  };
}

/** A traded pick's Market value as the real count values it: its number when known, else its round's middle, less 0.43 a year past the next draft. */
export function pickMarketValue(p: { draft: number; round: number; overall?: number }, nextDraft: number): number {
  const n = p.overall ?? 16 + 32 * (p.round - 1);
  return marketCurve(n) * Math.pow(FUTURE_MARKDOWN, Math.max(0, p.draft - nextDraft));
}

/** One man for picks: his deal's share of the cap and the picks' Market value. */
export function oneManPrices(l: TradeSeasonLine): { apyShare: number; age: number; yearsLeft: number; value: number }[] {
  const draft = draftOf(l);
  return l.deals.filter(isOneManForPicks).filter((d) => d.men[0]!.apyShare > 0).map((d) => {
    const next = afterDraft(d) ? draft + 1 : draft;
    const m = d.men[0]!;
    return { apyShare: m.apyShare, age: m.age, yearsLeft: m.yearsLeft, value: d.picks.reduce((s, p) => s + pickMarketValue(p, next), 0) };
  });
}

/** Picks-only trades between two teams: how far apart the two sides' Market values are (|log| of the ratio). */
export function pickForPickMisses(l: TradeSeasonLine): number[] {
  const draft = draftOf(l);
  return l.deals.filter((d) => picksOnly(d) && d.teams.length === 2).flatMap((d) => {
    const [a, b] = d.teams as [string, string];
    const side = (to: string) => d.picks.filter((p) => p.to === to).reduce((s, p) => s + pickMarketValue(p, draft), 0);
    const va = side(a), vb = side(b);
    return va > 0 && vb > 0 ? [Math.abs(Math.log(va / vb))] : [];
  });
}

/** A traded man at the real market's price for one man alone (`REAL_TRADES.oneManFit`), pick 1 = 1. */
export function manMarketValue(m: { apyShare: number; yearsLeft: number; age: number }): number {
  const f = REAL_TRADES.oneManFit;
  return Math.exp(f.intercept + f.apyShare * m.apyShare + f.yearsLeft * m.yearsLeft + f.age * m.age);
}

/**
 * What a team got less what it gave in a season's trades, pick 1 = 1: picks on the Market curve as
 * the real count values them (`pickMarketValue`), men at the real one-man price (`manMarketValue`).
 * Over the league it sums to zero; a style's mean shows whether it gets the better of the other.
 */
export function tradeValueNet(l: TradeSeasonLine, team: string): number {
  const draft = draftOf(l);
  let net = 0;
  for (const d of l.deals) {
    if (!d.teams.includes(team)) continue;
    const next = afterDraft(d) ? draft + 1 : draft;
    for (const p of d.picks) {
      const v = pickMarketValue(p, next);
      if (p.to === team) net += v;
      if (p.from === team) net -= v;
    }
    for (const m of d.men) {
      const v = manMarketValue(m);
      if (m.to === team) net += v;
      if (m.from === team) net -= v;
    }
  }
  return net;
}

// --- the grade ------------------------------------------------------------------------------------

export interface MeasureRow {
  readonly name: string;
  /** Ours: the mean a season over every seed and season, and the lowest and highest season. */
  readonly ours: { readonly mean: number; readonly min: number; readonly max: number };
  readonly real?: RealRange;
  /** Within the real seasons' range; undefined when there is no real range. */
  readonly inRange?: boolean;
}

export interface StyleRow {
  readonly name: string;
  /** Analytic-leaning less traditional-leaning, the mean of the seeds' gaps, and its standard error. */
  readonly gap: number;
  readonly se: number;
  readonly seeds: number;
  readonly balanced: boolean;
}

/** Seasons each side won more games a team, over every seed played both ways, and each side's longest such stretch. */
export interface StyleStretches {
  readonly seasons: number;
  readonly analytic: number;
  readonly traditional: number;
  readonly longestAnalytic: number;
  readonly longestTraditional: number;
}

export interface TradeGrade {
  readonly seeds: string[];
  readonly seasons: number;
  readonly counts: MeasureRow[];
  readonly calls: { readonly perSeason: number; readonly voidedPerSeason: number; readonly endedPerSeason: Record<string, number> };
  readonly pickDrafts: Record<"withPlayer" | "picksOnly", { readonly ours: [number, number, number]; readonly real: [number, number, number] }>;
  readonly prices: {
    readonly oneMan: { readonly band: string; readonly trades: number; readonly ours: number; readonly real: number }[];
    readonly pickForPick: { readonly trades: number; readonly ours: number; readonly real: number };
  };
  readonly health: { readonly lowestRoster: number; readonly overCapShare: number; readonly deadShare: number };
  readonly league: { readonly winSd: number; readonly carryOver: number; readonly baseline?: { readonly winSd: number; readonly carryOver: number; readonly lowestRoster: number; readonly deadShare: number } };
  readonly styles?: StyleRow[];
  readonly stretches?: StyleStretches;
}

function measure(name: string, per: readonly number[], real?: RealRange | number): MeasureRow {
  const ours = { mean: mean(per), min: Math.min(...per), max: Math.max(...per) };
  if (real === undefined) return { name, ours };
  // A real mean with no seasons' range: shown beside ours, not graded.
  if (typeof real === "number") return { name, ours, real: { mean: real, min: NaN, max: NaN } };
  return { name, ours, real, inRange: ours.mean >= real.min && ours.mean <= real.max };
}

/** The league's shape: the spread of wins across teams a season, and how a team's wins carry to the next season. */
function shape(bySeed: ReadonlyMap<string, readonly TradeSeasonLine[]>) {
  const sds: number[] = [];
  const a: number[] = [], b: number[] = [];
  let lowest = Infinity;
  const dead: number[] = [];
  for (const lines of bySeed.values()) {
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]!;
      const wins = l.teams.map((t) => t.wins + t.ties / 2);
      sds.push(sd(wins));
      for (const t of l.teams) { lowest = Math.min(lowest, t.roster); dead.push(t.dead); }
      const next = lines[i + 1];
      if (next) {
        const after = new Map(next.teams.map((t) => [t.team, t.wins + t.ties / 2]));
        for (const t of l.teams) { const w = after.get(t.team); if (w !== undefined) { a.push(t.wins + t.ties / 2); b.push(w); } }
      }
    }
  }
  return { winSd: mean(sds), carryOver: corr(a, b), lowestRoster: lowest, deadShare: mean(dead) };
}

/**
 * The style comparison over seeds played both ways: per seed, the analytic-leaning team-seasons' mean
 * less the traditional-leaning ones', in each run, averaged over the two.
 */
export function styleRows(drawn: ReadonlyMap<string, readonly TradeSeasonLine[]>, flipped: ReadonlyMap<string, readonly TradeSeasonLine[]>): StyleRow[] {
  const measures: [string, (t: TradeSeasonLine["teams"][number], l: TradeSeasonLine) => number][] = [
    ["wins a season", (t) => t.wins + t.ties / 2],
    ["playoff places a season", (t) => (t.playoffs ? 1 : 0)],
    ["cap used next year (share of the cap)", (t) => t.capUsed],
    ["dead money next year (share of the cap)", (t) => t.dead],
    ["trade value got less given a season (pick 1 = 1)", (t, l) => tradeValueNet(l, t.team)],
  ];
  const seeds = [...drawn.keys()].filter((s) => flipped.has(s));
  return measures.map(([name, f]) => {
    const gaps = seeds.map((s) => {
      const gapIn = (lines: readonly TradeSeasonLine[]) => {
        const an: number[] = [], tr: number[] = [];
        for (const l of lines) for (const t of l.teams) {
          if (t.style === undefined || t.style === 50) continue;
          (t.style > 50 ? an : tr).push(f(t, l));
        }
        return mean(an) - mean(tr);
      };
      return (gapIn(drawn.get(s)!) + gapIn(flipped.get(s)!)) / 2;
    });
    const gap = mean(gaps), se = sd(gaps) / Math.sqrt(gaps.length);
    return { name, gap, se, seeds: gaps.length, balanced: gaps.length >= 2 && Math.abs(gap) <= 2 * se };
  });
}

/**
 * Each season of each seed's two runs: which side won more games a team (the analytic-leaning teams'
 * mean against the traditional-leaning ones'), counted, with each side's longest run of such seasons.
 */
export function styleStretches(drawn: ReadonlyMap<string, readonly TradeSeasonLine[]>, flipped: ReadonlyMap<string, readonly TradeSeasonLine[]>): StyleStretches {
  let seasons = 0, analytic = 0, traditional = 0, longestAnalytic = 0, longestTraditional = 0;
  for (const s of [...drawn.keys()].filter((x) => flipped.has(x))) {
    for (const lines of [drawn.get(s)!, flipped.get(s)!]) {
      let runA = 0, runT = 0;
      for (const l of lines) {
        const an: number[] = [], tr: number[] = [];
        for (const t of l.teams) if (t.style !== undefined && t.style !== 50) (t.style > 50 ? an : tr).push(t.wins + t.ties / 2);
        if (an.length === 0 || tr.length === 0) continue;
        seasons++;
        const gap = mean(an) - mean(tr);
        runA = gap > 0 ? runA + 1 : 0;
        runT = gap < 0 ? runT + 1 : 0;
        if (gap > 0) analytic++;
        if (gap < 0) traditional++;
        longestAnalytic = Math.max(longestAnalytic, runA);
        longestTraditional = Math.max(longestTraditional, runT);
      }
    }
  }
  return { seasons, analytic, traditional, longestAnalytic, longestTraditional };
}

export interface GradeInput {
  /** Each seed's lines, the styles as drawn. */
  readonly drawn: ReadonlyMap<string, readonly TradeSeasonLine[]>;
  /** The same seeds with every style flipped, when played. */
  readonly flipped?: ReadonlyMap<string, readonly TradeSeasonLine[]>;
  /** The same seeds with no trades, when played (the league's shape and health without them). */
  readonly baseline?: ReadonlyMap<string, readonly TradeSeasonLine[]>;
}

export function gradeTradeCheck(input: GradeInput): TradeGrade {
  const lines = [...input.drawn.values()].flat();
  const counts = lines.map(seasonCounts);
  const per = (f: (c: SeasonCounts) => number) => counts.map(f);
  const rows: MeasureRow[] = [
    measure("all trades", per((c) => c.all), REAL_TRADES.all),
    measure("trades with a player", per((c) => c.withPlayer), REAL_TRADES.withPlayer),
    ...(["leagueYear", "draftWeek", "summer", "camp", "season"] as const).map((w) =>
      measure(`  with a player: ${WINDOW_NAMES[w]}`, per((c) => c.withPlayerBy[w]), REAL_TRADES.withPlayerBy[w])),
    measure("picks-only trades on draft day", per((c) => c.draftDays), REAL_TRADES.draftDays),
    measure("  earliest pick in round 1", per((c) => c.draftDaysByRounds.first), REAL_TRADES.draftDaysByRounds.first),
    measure("  earliest pick in rounds 2-3", per((c) => c.draftDaysByRounds.second), REAL_TRADES.draftDaysByRounds.second),
    measure("  earliest pick in rounds 4-7", per((c) => c.draftDaysByRounds.late), REAL_TRADES.draftDaysByRounds.late),
    measure("  with a later draft's pick", per((c) => c.draftDaysWithFuture), REAL_TRADES.draftDaysWithFuture),
    measure("player swaps (each side sends a man)", per((c) => c.swaps), REAL_TRADES.swaps),
    measure("one man and picks", per((c) => c.oneManForPicks), REAL_TRADES.oneManForPicks),
    measure("  one man for picks alone", per((c) => c.oneManForPicksAlone), REAL_TRADES.oneManForPicksAlone),
    measure("  picks the other way too, or with him", per((c) => c.oneManForPicks - c.oneManForPicksAlone), REAL_TRADES.oneManPicksOtherWays),
    measure("trades where one side sends nothing", per((c) => c.oneWay), REAL_TRADES.oneWay),
    measure("first-round picks traded before the draft", per((c) => c.firstRoundMoved), REAL_TRADES.firstRoundMoved),
    measure("  then used on a quarterback", per((c) => c.quarterbackTradeUps), REAL_TRADES.quarterbackTradeUps),
  ];
  const ended: Record<string, number> = {};
  for (const c of counts) for (const [k, v] of Object.entries(c.ended)) ended[k] = (ended[k] ?? 0) + v / counts.length;
  const shares = (kind: "withPlayer" | "picksOnly") => {
    const d = counts.reduce<[number, number, number]>((s, c) => [s[0] + c.pickDrafts[kind][0], s[1] + c.pickDrafts[kind][1], s[2] + c.pickDrafts[kind][2]], [0, 0, 0]);
    const total = d[0] + d[1] + d[2];
    const real = REAL_TRADES.pickDrafts[kind];
    return {
      ours: (total === 0 ? [NaN, NaN, NaN] : [d[0] / total, d[1] / total, d[2] / total]) as [number, number, number],
      real: [real.next, real.after, real.twoAfter] as [number, number, number],
    };
  };
  const prices = lines.flatMap(oneManPrices);
  const bands: [string, (x: number) => boolean, number][] = [
    ["under 4% of the cap", (x) => x < 0.04, REAL_TRADES.oneManPrice.under4],
    ["4% to 10%", (x) => x >= 0.04 && x < 0.10, REAL_TRADES.oneManPrice.from4to10],
    ["10% and over", (x) => x >= 0.10, REAL_TRADES.oneManPrice.over10],
  ];
  const misses = lines.flatMap(pickForPickMisses);
  const s = shape(input.drawn);
  const base = input.baseline ? shape(input.baseline) : undefined;
  return {
    seeds: [...input.drawn.keys()], seasons: Math.max(0, ...[...input.drawn.values()].map((x) => x.length)),
    counts: rows,
    calls: { perSeason: mean(per((c) => c.calls)), voidedPerSeason: mean(per((c) => c.voided)), endedPerSeason: ended },
    pickDrafts: { withPlayer: shares("withPlayer"), picksOnly: shares("picksOnly") },
    prices: {
      oneMan: bands.map(([band, inBand, real]) => {
        const v = prices.filter((p) => inBand(p.apyShare)).map((p) => p.value);
        return { band, trades: v.length, ours: median(v), real };
      }),
      pickForPick: { trades: misses.length, ours: median(misses), real: REAL_TRADES.pickForPickMiss },
    },
    health: {
      lowestRoster: s.lowestRoster,
      overCapShare: mean(lines.flatMap((l) => l.teams.map((t) => (t.capUsed > 1.0001 ? 1 : 0)))),
      deadShare: s.deadShare,
    },
    league: { winSd: s.winSd, carryOver: s.carryOver, ...(base ? { baseline: base } : {}) },
    ...(input.flipped ? { styles: styleRows(input.drawn, input.flipped), stretches: styleStretches(input.drawn, input.flipped) } : {}),
  };
}

export const WINDOW_NAMES: Readonly<Record<TradeWindow, string>> = {
  leagueYear: "new league year to 19 April", draftWeek: "draft week", draftDay: "draft day", summer: "May to July",
  camp: "camp to cut-down", season: "the season to the deadline",
};

const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "-");
const f3 = (x: number) => (Number.isFinite(x) ? x.toFixed(3) : "-");
const pc = (x: number) => (Number.isFinite(x) ? `${(100 * x).toFixed(1)}%` : "-");

export function renderTradeGrade(g: TradeGrade, meta: { readonly label: string; readonly build: string }): string {
  const out: string[] = [];
  out.push(`# Trade check (ADR-095 step 7)`, "");
  out.push(`Rules ${meta.label}; build ${meta.build}; ${g.seeds.length} seeds (${g.seeds.join(", ")}), up to ${g.seasons} seasons each.`, "");
  out.push("Real: nflverse trades 2016-2025 (`REAL_TRADES`); ours: the mean a season over every seed and season, with the lowest and highest season.", "");
  out.push("| A season | Ours | Lowest-highest | Real | Real lowest-highest | In the real range |", "|---|---|---|---|---|---|");
  for (const r of g.counts) {
    out.push(`| ${r.name} | ${f1(r.ours.mean)} | ${f1(r.ours.min)}-${f1(r.ours.max)} | ${r.real ? f1(r.real.mean) : "-"} | ${r.real && Number.isFinite(r.real.min) ? `${r.real.min}-${r.real.max}` : "-"} | ${r.inRange === undefined ? "-" : r.inRange ? "yes" : "no"} |`);
  }
  out.push("", `Calls a season ${f1(g.calls.perSeason)}; deals voided after the physical ${f1(g.calls.voidedPerSeason)}; talks ended with no trade: ${Object.entries(g.calls.endedPerSeason).map(([k, v]) => `${k} ${f1(v)}`).join(", ") || "none"}.`, "");
  const drafts = (x: { ours: number[]; real: number[] }) => `ours ${x.ours.map(pc).join(" / ")}, real ${x.real.map(pc).join(" / ")}`;
  out.push(`Traded picks by draft (the next at the trade / the one after / later): in trades with a player ${drafts(g.pickDrafts.withPlayer)}; in picks-only trades ${drafts(g.pickDrafts.picksOnly)}.`, "");
  out.push("One man for picks alone, the picks on the Market curve (pick 1 = 1):", "", "| His deal a year | Trades | Ours (median) | Real (median) |", "|---|---|---|---|");
  for (const b of g.prices.oneMan) out.push(`| ${b.band} | ${b.trades} | ${f3(b.ours)} | ${f3(b.real)} |`);
  out.push("", `Picks for picks: the two sides' Market values apart by ${f3(g.prices.pickForPick.ours)} (median |log ratio|, ${g.prices.pickForPick.trades} trades); the real curve's typical miss ${f3(g.prices.pickForPick.real)}.`, "");
  out.push(`Health: the lowest roster at a summer's end ${g.health.lowestRoster}; team-seasons over the coming cap ${pc(g.health.overCapShare)}; dead money ${pc(g.health.deadShare)} of the cap.`, "");
  const b = g.league.baseline;
  out.push(`The league: wins' spread across teams ${f1(g.league.winSd)} a season, carry-over to the next season r = ${f3(g.league.carryOver)}` +
    (b ? `; with no trades ${f1(b.winSd)} and r = ${f3(b.carryOver)} (lowest roster ${b.lowestRoster}, dead money ${pc(b.deadShare)}).` : "."), "");
  if (g.styles) {
    out.push("Styles (ADR-095 §3.3): analytic-leaning less traditional-leaning team-seasons, each seed played as drawn and flipped.", "",
      "| Measure | Gap | Standard error | Seeds | Balanced |", "|---|---|---|---|---|");
    for (const r of g.styles) out.push(`| ${r.name} | ${f3(r.gap)} | ${f3(r.se)} | ${r.seeds} | ${r.balanced ? "yes" : "no"} |`);
    out.push("");
  }
  if (g.stretches) {
    const t = g.stretches;
    out.push(`Seasons each side won more games a team: analytic ${t.analytic}, traditional ${t.traditional}, of ${t.seasons} (both runs of each seed); ` +
      `longest stretch analytic ${t.longestAnalytic} seasons, traditional ${t.longestTraditional}.`, "");
  }
  return out.join("\n");
}
