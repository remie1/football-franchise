/**
 * ADR-089 STEP 8b: THE GRADE (M.22 R67, R69, R70; M.23 R71; AM-29 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --step 8b --grade
 *
 * It reads the twelve cached arm-sets and writes `reports/adr-089-step8b.md` and `.json` once: the graded rows on V5 (the
 * generated league's seed set 1, set 2 beside), the two structural clauses, the two rows reported by direction and the
 * shown rows. It writes nothing while an arm-set is missing, a stream check holds a fault or V0 does not replay
 * `pocket-1.s8a`'s rows in step 8a's records.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentFaultsOf, judgmentMetrics, JUDGMENT_METRICS, type JudgmentMetric, type Reading } from "./judgmentGrade.js";
import type { JudgmentRecord } from "./judgmentRun.js";
import { BOOTSTRAP_RESAMPLES } from "./m5Mirror.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { flagViolations, playShown } from "./step8aGrade.js";
import { STEP8B_ARM_IDS, STEP8B_TERMS, SITUATION_MIX, type Step8bArmId } from "./step8bArms.js";
import {
  DOWN_ROWS, emptyCell, STEP8B_CELL_KEYS, termFactsOfKey, THIRD_BANDS, THROWAWAY_PLACES, WINDOW_ROWS,
  type Step8bCell, type Step8bFold, type Step8bGroup, type ThrowawayPlace,
} from "./step8bFold.js";
import type { Step8bRecord } from "./step8bRun.js";

export const STEP8B_MEASURES_FORMAT = "adr-089-step8b-measures/v1";
export const STEP8B_RNG_LABEL = "adr-089:s8b";
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];
/** The real league's P2S (section 2.1, FTN), shown beside the totals, never graded as a level (R49). */
export const REAL_P2S = 22.02;

export const recordKey8b = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;

export type Step8bRecords = ReadonlyMap<string, Step8bRecord>;

const foldOf = (records: Step8bRecords, id: Step8bArmId, s: SeedSet, l: GoldenLeague): Step8bFold => {
  const r = records.get(recordKey8b(id, s));
  if (r === undefined) throw new Error(`pocket --step 8b --grade: ${recordKey8b(id, s)} is not played`);
  return r.s8b[l];
};

export function sumCells(games: Step8bFold["games"], group: Step8bGroup): Step8bCell {
  const out = emptyCell();
  for (const g of games) {
    const c = g[group];
    if (c === undefined) continue;
    for (const k of STEP8B_CELL_KEYS) out[k] += c[k];
  }
  return out;
}

/** A row's ratio on a cell: `scale` x num / den, `null` with nothing to divide by. */
export interface Ratio {
  readonly scale: number;
  readonly of: (c: Step8bCell) => { readonly num: number; readonly den: number };
}
export const P2S: Ratio = { scale: 100, of: (c) => ({ num: c.pressuredSacks, den: c.pressured }) };
export const PRESSURED_THROWAWAYS: Ratio = { scale: 100, of: (c) => ({ num: c.pressuredThrowaways, den: c.pressured }) };
export const CLEAN_THROWAWAYS: Ratio = { scale: 100, of: (c) => ({ num: c.throwaways - c.pressuredThrowaways, den: c.dropbacks - c.pressured }) };
export const TIME_TO_THROW: Ratio = { scale: 1, of: (c) => ({ num: c.release, den: c.attempts }) };

export const valueOf = (c: Step8bCell, r: Ratio): number | null => {
  const { num, den } = r.of(c);
  return den === 0 ? null : (r.scale * num) / den;
};

export interface Gap {
  readonly a: number | null;
  readonly b: number | null;
  /** a less b, in the ratio's unit. */
  readonly gap: number | null;
  /** The paired game-clustered bootstrap SE of the gap. */
  readonly se: number | null;
}

/** Group a's ratio less group b's, both resampled from the same games. */
export function groupGap(games: Step8bFold["games"], a: Step8bGroup, b: Step8bGroup, r: Ratio, label: string): Gap {
  const va = valueOf(sumCells(games, a), r);
  const vb = valueOf(sumCells(games, b), r);
  if (va === null || vb === null) return { a: va, b: vb, gap: null, se: null };
  const per = (g: Step8bGroup): { num: number; den: number }[] => games.map((x) => r.of(x[g] ?? emptyCell()));
  const xa = per(a);
  const xb = per(b);
  const rng = createRng(STEP8B_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    let an = 0;
    let ad = 0;
    let bn = 0;
    let bd = 0;
    for (let i = 0; i < games.length; i += 1) {
      const j = Math.floor(rng.next() * games.length);
      an += xa[j]!.num;
      ad += xa[j]!.den;
      bn += xb[j]!.num;
      bd += xb[j]!.den;
    }
    values.push(r.scale * ((ad === 0 ? 0 : an / ad) - (bd === 0 ? 0 : bn / bd)));
  }
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const se = Math.sqrt(values.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (values.length - 1));
  return { a: va, b: vb, gap: va - vb, se };
}

export type ClauseVerdict = Step6Verdict | "NOT SCORABLE" | "REPORTED";

export interface GradedClause {
  readonly id: string;
  readonly kind: "structural" | "graded" | "reported";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: ClauseVerdict;
}

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));

// --- the term -----------------------------------------------------------------------------------------------------------

export interface TermShares {
  readonly dropbacks: number;
  readonly thirdOrFourth: number;
  /** The average of min(yards to go, cap) / cap over every dropback, 0 on first and second down. */
  readonly sticksFactor: number;
  readonly halfEnd: number;
  readonly trailingLate: number;
}

export function termShares(term: Step8bFold["term"]): TermShares {
  let n = 0;
  let third = 0;
  let yards = 0;
  let half = 0;
  let behind = 0;
  for (const [key, count] of Object.entries(term)) {
    const f = termFactsOfKey(key);
    n += count;
    if (f.sticksYards > 0) third += count;
    yards += count * f.sticksYards;
    if (f.halfEnd) half += count;
    if (f.behind) behind += count;
  }
  const over = (x: number): number => (n === 0 ? 0 : x / n);
  return { dropbacks: n, thirdOrFourth: over(third), sticksFactor: n === 0 ? 0 : yards / (10 * n), halfEnd: over(half), trailingLate: over(behind) };
}

export interface TermSummary extends TermShares {
  readonly mean: number | null;
  readonly sd: number | null;
}

/** `s` over a league's dropbacks under an arm's weights (V0 carries no block and reads V5's). */
export function termSummary(term: Step8bFold["term"], id: Step8bArmId): TermSummary {
  const block = STEP8B_TERMS[id] ?? STEP8B_TERMS.V5!;
  const w = block.weights;
  const c = w.sticks * block.mix.sticksFactor + w.halfEnd * block.mix.halfEnd + w.trailingLate * block.mix.trailingLate;
  let n = 0;
  let sum = 0;
  let squares = 0;
  for (const [key, count] of Object.entries(term)) {
    const f = termFactsOfKey(key);
    const s = w.sticks * (f.sticksYards / block.distanceCap) + w.halfEnd * (f.halfEnd ? 1 : 0) + w.trailingLate * (f.behind ? 1 : 0) - c;
    n += count;
    sum += count * s;
    squares += count * s * s;
  }
  const mean = n === 0 ? null : sum / n;
  return { ...termShares(term), mean, sd: mean === null ? null : Math.sqrt(Math.max(0, squares / n - mean * mean)) };
}

/** `s8b.centring` (R67): V0, the generated league, seed set 1. */
export function centringClause(records: Step8bRecords): GradedClause {
  const t = termSummary(foldOf(records, "V0", 1, "gen").term, "V0");
  const w = STEP8B_TERMS.V5!.weights;
  const tolerance = 0.00005 * (Math.abs(w.sticks) + Math.abs(w.halfEnd) + Math.abs(w.trailingLate));
  const pass =
    t.dropbacks > 0 &&
    t.sticksFactor.toFixed(4) === SITUATION_MIX.sticksFactor.toFixed(4) &&
    t.halfEnd.toFixed(4) === SITUATION_MIX.halfEnd.toFixed(4) &&
    t.trailingLate.toFixed(4) === SITUATION_MIX.trailingLate.toFixed(4) &&
    t.mean !== null &&
    Math.abs(t.mean) <= tolerance;
  return {
    id: "s8b.centring",
    kind: "structural",
    filed: `V0, gen set 1: shares round to ${SITUATION_MIX.sticksFactor.toFixed(4)}, ${SITUATION_MIX.halfEnd.toFixed(4)} and ${SITUATION_MIX.trailingLate.toFixed(4)}, and s averages 0 within ${tolerance.toFixed(7)}`,
    values: [
      `${String(t.dropbacks)} dropbacks: third or fourth down ${num(100 * t.thirdOrFourth)}%, sticks factor ${t.sticksFactor.toFixed(6)}, half's end ${t.halfEnd.toFixed(6)}, behind in it ${t.trailingLate.toFixed(6)}`,
      `s with V5's weights averages ${t.mean === null ? "n/a" : t.mean.toFixed(7)} s (spread ${num(t.sd, 4)})`,
    ],
    verdict: pass ? "PASS" : "FAIL",
  };
}

export function patienceClause(): GradedClause {
  return {
    id: "s8b.patience",
    kind: "structural",
    filed: "the term never reads patience; the patience probe runs at fixed situations",
    values: [
      "by construction: the engine's situationSeconds takes the snap's down, distance, period, clock and scores and no player, and s here is recomputed from the stream with none",
      "8b plays no patience probe; step 10's probes compare arms at the same down, distance, window and score, so s is equal on both sides",
    ],
    verdict: "PASS",
  };
}

// --- the graded rows ------------------------------------------------------------------------------------------------------

/** The step-0 filing's numbers on the two rows that carry them (ADR-089:1104, :1106). */
export interface Step8bBounds {
  readonly thirdDownLo: number;
  readonly p2sLo: number;
  readonly p2sHi: number;
}

export interface GradedRows {
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

interface Statistic {
  readonly label: string;
  readonly a: Step8bGroup;
  readonly b: Step8bGroup;
  readonly ratio: Ratio;
}

interface RowDef {
  readonly id: string;
  readonly filed: string;
  readonly unit: string;
  readonly statistics: readonly Statistic[];
  readonly passes: (gaps: readonly number[]) => boolean;
}

export function rowDefs(b: Step8bBounds): readonly RowDef[] {
  return [
    {
      id: "s8b.thirdDown",
      filed: `third-down P2S less first-and-second-down P2S at least ${String(b.thirdDownLo)} points (7 to 10 to go, goal-to-go left out)`,
      unit: "points",
      statistics: [{ label: "third less early", a: "THIRD", b: "EARLY", ratio: P2S }],
      passes: ([g]) => g! >= b.thirdDownLo,
    },
    {
      id: "s8b.pressuredThrowawayByDown",
      filed: "third-down pressured throwaways less first-and-second-down below 0",
      unit: "points",
      statistics: [{ label: "third less early", a: "THIRD", b: "EARLY", ratio: PRESSURED_THROWAWAYS }],
      passes: ([g]) => g! < 0,
    },
    {
      id: "s8b.p2sBySituation",
      filed: `each half-end window's P2S less the rest's within ${String(b.p2sLo)} to ${String(b.p2sHi)} points`,
      unit: "points",
      statistics: [
        { label: "half's end trailing less the rest", a: "HALF_END_TRAILING", b: "REST", ratio: P2S },
        { label: "half's end level or ahead less the rest", a: "HALF_END_LEVEL_OR_LEADING", b: "REST", ratio: P2S },
      ],
      passes: (gs) => gs.every((g) => g >= b.p2sLo && g <= b.p2sHi),
    },
    {
      id: "s8b.tttTrailing",
      filed: "time to throw at a half's end, trailing less the rest, above level or ahead less the rest (the difference above 0)",
      unit: "s",
      statistics: [{ label: "trailing less level or ahead", a: "HALF_END_TRAILING", b: "HALF_END_LEVEL_OR_LEADING", ratio: TIME_TO_THROW }],
      passes: ([g]) => g! > 0,
    },
  ];
}

export function gradedRows(records: Step8bRecords, bounds: Step8bBounds): GradedRows {
  const clauses: GradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const row of rowDefs(bounds)) {
    const gap = (id: Step8bArmId, s: SeedSet, l: GoldenLeague, x: Statistic): Gap => groupGap(foldOf(records, id, s, l).games, x.a, x.b, x.ratio, `${row.id}/${x.a}/${id}/${l}/set${String(s)}`);
    const dp = row.unit === "s" ? 3 : 2;
    const values: string[] = [];
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const id of ["V5", "V0"] as const) {
          for (const x of row.statistics) {
            const g = gap(id, s, l, x);
            values.push(`${l} set ${String(s)}: ${id} ${x.label}: ${num(g.a, dp)} less ${num(g.b, dp)} = ${num(g.gap, dp)} ${row.unit} (SE ${num(g.se, dp)})`);
          }
        }
      }
    }
    const passes = (s: SeedSet): boolean | undefined => {
      const gaps = row.statistics.map((x) => gap("V5", s, "gen", x).gap);
      return gaps.some((g) => g === null) ? undefined : row.passes(gaps as number[]);
    };
    const p1 = passes(1);
    const verdict: ClauseVerdict = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    const notes: string[] = [];
    for (const x of row.statistics) {
      const move = (l: GoldenLeague): number | null => {
        const a = gap("V5", 1, l, x).gap;
        const z = gap("V0", 1, l, x).gap;
        return a === null || z === null ? null : a - z;
      };
      const flat = move("flat");
      const gen = move("gen");
      values.push(`V5 less V0, seed set 1, ${x.label}: flat ${num(flat, dp)}, gen ${num(gen, dp)}`);
      if (flat !== null && gen !== null && flat !== 0 && gen !== 0 && Math.sign(flat) !== Math.sign(gen)) notes.push(`${row.id} (${x.label}): flat moves ${num(flat, dp)} against gen's ${num(gen, dp)}, each against V0 (D6; sent to the owner, the verdict stands)`);
    }
    d6.push(...notes);
    if (notes.length > 0) values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
    const graded = row.statistics.map((x) => `${x.label} ${num(gap("V5", 1, "gen", x).gap, dp)}`).join(", ");
    if (verdict !== "NOT SCORABLE" && verdict !== "REPORTED" && isFail(verdict)) misses.push(`${row.id}: gen set 1 ${graded} against ${row.filed}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${row.id}: gen set 2 reads the other way (${row.statistics.map((x) => `${x.label} ${num(gap("V5", 2, "gen", x).gap, dp)}`).join(", ")})`);
    clauses.push({ id: row.id, kind: "graded", filed: row.filed, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

/** A half's end (both windows together) as one cell. */
const bothHalfEnds = (fold: Step8bFold): Step8bFold["games"] =>
  fold.games.map((g) => {
    const out = emptyCell();
    for (const w of ["HALF_END_TRAILING", "HALF_END_LEVEL_OR_LEADING"] as const) {
      const c = g[w];
      if (c !== undefined) for (const k of STEP8B_CELL_KEYS) out[k] += c[k];
    }
    return { HALF_END_TRAILING: out, ...(g.REST === undefined ? {} : { REST: g.REST }) };
  });

/** `s8b.halfEnd.clean` and `.pressured`, reported by direction (V5). */
export function halfEndClauses(records: Step8bRecords): readonly GradedClause[] {
  return (
    [
      ["s8b.halfEnd.clean", "clean throwaways at the end of a half above the rest (real about 2.5 times)", CLEAN_THROWAWAYS],
      ["s8b.halfEnd.pressured", "pressured throwaways at the end of a half higher than the rest (real 1.6 to 2.9 points)", PRESSURED_THROWAWAYS],
    ] as const
  ).map(([id, filed, ratio]) => {
    const values: string[] = [];
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const arm of ["V5", "V0"] as const) {
          const fold = foldOf(records, arm, s, l);
          const tag = `${id}/${arm}/${l}/set${String(s)}`;
          const line = (what: string, games: Step8bFold["games"], a: Step8bGroup): void => {
            const g = groupGap(games, a, "REST", ratio, `${tag}/${what}`);
            values.push(`${l} set ${String(s)}: ${arm} ${what}: ${num(g.a)} against the rest's ${num(g.b)}, ${g.gap === null ? "n/a" : g.gap > 0 ? "above" : g.gap < 0 ? "below" : "equal"} by ${num(g.gap === null ? null : Math.abs(g.gap))} points (SE ${num(g.se)})`);
          };
          line("both half ends", bothHalfEnds(fold), "HALF_END_TRAILING");
          line("trailing", fold.games, "HALF_END_TRAILING");
          line("level or ahead", fold.games, "HALF_END_LEVEL_OR_LEADING");
        }
      }
    }
    return { id, kind: "reported" as const, filed, values, verdict: "REPORTED" as const };
  });
}

// --- the faults and the replay -----------------------------------------------------------------------------------------

/** The streams' faults: step 7's proofs on every arm-set, step 8a's two structural facts, and the folds agreeing. */
export function step8bFaultsOf(name: string, r: Step8bRecord): readonly string[] {
  const out = [...judgmentFaultsOf(name, r as unknown as JudgmentRecord)];
  for (const l of LEAGUES) {
    const f = r.s8a[l].flag;
    if (flagViolations(f) > 0) out.push(`${name} ${l}: the two-minute flag differs from the halves' rule or is not carried on ${String(flagViolations(f))} snap(s)`);
    if (r.s8a[l].distance.above > 0) out.push(`${name} ${l}: ${String(r.s8a[l].distance.above)} snap(s) above the yards to the goal line`);
    const total = r.judgment[l].total;
    const all = sumCells(r.s8b[l].games, "ALL");
    const terms = Object.values(r.s8b[l].term).reduce((a, b) => a + b, 0);
    const places = Object.values(r.s8b[l].places).reduce((a, b) => a + b, 0);
    if (all.dropbacks !== total.dropbacks || terms !== total.dropbacks || all.pressured !== total.pressured || all.sacks !== total.sacks || places !== total.throwaways) {
      out.push(`${name} ${l}: step 8b's counts differ from the judgment's (dropbacks ${String(all.dropbacks)}/${String(terms)}/${String(total.dropbacks)}, pressured ${String(all.pressured)}/${String(total.pressured)}, sacks ${String(all.sacks)}/${String(total.sacks)}, throwaways ${String(places)}/${String(total.throwaways)})`);
    }
  }
  return out;
}

/** Step 8a's U3 as `reports/adr-089-step8a.json` holds it, by `U3.set<n>`. */
export type Step8aArmsJson = Readonly<
  Record<string, { readonly play: Record<GoldenLeague, unknown>; readonly metrics: Record<GoldenLeague, unknown>; readonly causes: Record<GoldenLeague, unknown>; readonly timeToThrow: unknown; readonly rows: unknown }>
>;

/** V0 plays `pocket-1.s8a`: step 8a's own fold on its games must give U3's rows, each league and seed set (R69; R11 applies). */
export function replayProblems8b(records: Step8bRecords, step8a: Step8aArmsJson): readonly string[] {
  const out: string[] = [];
  for (const s of SEED_SETS) {
    const theirs = step8a[`U3.set${String(s)}`];
    const r = records.get(recordKey8b("V0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "step 8a's records hold no U3" : "V0 is not played"}`);
      continue;
    }
    const same = (a: unknown, b: unknown): boolean => canonicalise(sanitize(a)) === canonicalise(b);
    for (const l of LEAGUES) {
      // The labels are step 8a's own, so the bootstrap's SEs are U3's.
      if (!same(playShown(r.s8a[l], `U3/${l}/set${String(s)}`), theirs.play[l])) out.push(`set ${String(s)} ${l}: V0's play rows differ from U3's`);
      if (!same(judgmentMetrics(r.judgment[l]), theirs.metrics[l])) out.push(`set ${String(s)} ${l}: V0's judgment rows differ from U3's`);
      if (!same(r.judgment[l].causes, theirs.causes[l])) out.push(`set ${String(s)} ${l}: V0's throwaway causes differ from U3's`);
    }
    if (!same(r.report.timeToThrow, theirs.timeToThrow)) out.push(`set ${String(s)}: V0's time to throw differs from U3's`);
    if (!same(r.report.rows, theirs.rows)) out.push(`set ${String(s)}: V0's acceptance rows differ from U3's`);
  }
  return out;
}

// --- the shown rows ---------------------------------------------------------------------------------------------------

export const SHOWN_GROUPS = Object.freeze(["ALL", ...DOWN_ROWS, ...THIRD_BANDS, ...WINDOW_ROWS] as const satisfies readonly Step8bGroup[]);

export interface RowShown {
  readonly dropbacks: number;
  readonly pressured: number;
  readonly regPressured: number;
  readonly pressuredShare: Reading;
  readonly p2s: Reading;
  readonly pressuredThrowaways: Reading;
  readonly cleanThrowaways: Reading;
  readonly sacksPer100: Reading;
  readonly timeToThrowClean: number | null;
  readonly timeToThrowPressured: number | null;
  readonly timeToThrow: number | null;
  readonly registry: { readonly pressuredShare: Reading; readonly p2s: Reading; readonly pressuredThrowaways: Reading; readonly cleanThrowaways: Reading; readonly timeToThrowClean: number | null; readonly timeToThrowPressured: number | null };
}

const share = (k: number, n: number): Reading => {
  if (n <= 0) return { value: null, se: null, n };
  const p = k / n;
  return { value: 100 * p, se: 100 * Math.sqrt(Math.max(0, p * (1 - p)) / n), n };
};
const mean = (sum: number, n: number): number | null => (n === 0 ? null : sum / n);

export function rowShown(c: Step8bCell): RowShown {
  return {
    dropbacks: c.dropbacks,
    pressured: c.pressured,
    regPressured: c.regPressured,
    pressuredShare: share(c.pressured, c.dropbacks),
    p2s: share(c.pressuredSacks, c.pressured),
    pressuredThrowaways: share(c.pressuredThrowaways, c.pressured),
    cleanThrowaways: share(c.throwaways - c.pressuredThrowaways, c.dropbacks - c.pressured),
    sacksPer100: share(c.sacks, c.dropbacks),
    timeToThrowClean: mean(c.release - c.pressuredRelease, c.attempts - c.pressuredAttempts),
    timeToThrowPressured: mean(c.pressuredRelease, c.pressuredAttempts),
    timeToThrow: mean(c.release, c.attempts),
    registry: {
      pressuredShare: share(c.regPressured, c.dropbacks),
      p2s: share(c.regPressuredSacks, c.regPressured),
      pressuredThrowaways: share(c.regPressuredThrowaways, c.regPressured),
      cleanThrowaways: share(c.throwaways - c.regPressuredThrowaways, c.dropbacks - c.regPressured),
      timeToThrowClean: mean(c.release - c.regPressuredRelease, c.attempts - c.regPressuredAttempts),
      timeToThrowPressured: mean(c.regPressuredRelease, c.regPressuredAttempts),
    },
  };
}

export interface LeagueShown {
  readonly groups: Readonly<Record<string, RowShown>>;
  readonly term: TermSummary;
  readonly places: Readonly<Record<ThrowawayPlace, number>>;
}

export interface Step8bShown {
  readonly league: Record<GoldenLeague, LeagueShown>;
  readonly metrics: Record<GoldenLeague, Record<JudgmentMetric, Reading>>;
  readonly causes: Record<GoldenLeague, Readonly<Record<string, number>>>;
}

export function leagueShown(fold: Step8bFold, id: Step8bArmId): LeagueShown {
  return {
    groups: Object.fromEntries(SHOWN_GROUPS.map((g) => [g, rowShown(sumCells(fold.games, g))])),
    term: termSummary(fold.term, id),
    places: fold.places,
  };
}

export const AGAINST_V0 = Object.freeze(["V1", "V2", "V3", "V4", "V5"] as const);

export interface Difference {
  readonly arm: Step8bArmId;
  readonly league: GoldenLeague;
  readonly seedSet: SeedSet;
  readonly metric: string;
  readonly difference: number | null;
  readonly se: number | null;
}

export interface Step8bGrade {
  readonly format: typeof STEP8B_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly bounds: Step8bBounds;
  readonly clauses: readonly GradedClause[];
  /** Each graded miss, by name. */
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, Step8bShown>>;
  readonly differences: readonly Difference[];
}

export interface Step8bGradeInput {
  readonly records: Step8bRecords;
  readonly bounds: Step8bBounds;
  /** `reports/adr-089-step8a.json`'s arms. */
  readonly step8a: Step8aArmsJson;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

const GROUP_METRICS = ["pressuredShare", "p2s", "pressuredThrowaways", "cleanThrowaways", "sacksPer100"] as const;

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
export function gradeStep8b(x: Step8bGradeInput): Step8bGrade {
  const missing = STEP8B_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKey8b(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --step 8b --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = STEP8B_ARM_IDS.flatMap((id) => SEED_SETS.flatMap((s) => step8bFaultsOf(recordKey8b(id, s), x.records.get(recordKey8b(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --step 8b --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const replay = replayProblems8b(x.records, x.step8a);
  if (replay.length > 0) throw new Error(`pocket --step 8b --grade: refused: the replay check fails (R69; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRows(x.records, x.bounds);
  const clauses = [centringClause(x.records), patienceClause(), ...graded.clauses, ...halfEndClauses(x.records)];
  const misses = [...clauses.filter((c) => c.kind === "structural" && c.verdict === "FAIL").map((c) => `${c.id}: ${c.filed}`), ...graded.misses];
  const arms: Record<string, Step8bShown> = {};
  for (const id of STEP8B_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = x.records.get(recordKey8b(id, s))!;
      arms[recordKey8b(id, s)] = {
        league: { flat: leagueShown(r.s8b.flat, id), gen: leagueShown(r.s8b.gen, id) },
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
        causes: { flat: r.judgment.flat.causes, gen: r.judgment.gen.causes },
      };
    }
  }
  const differences: Difference[] = [];
  const push = (arm: Step8bArmId, league: GoldenLeague, seedSet: SeedSet, metric: string, a: number | null, b: number | null, se: number | null): void =>
    void differences.push({ arm, league, seedSet, metric, difference: a === null || b === null ? null : a - b, se });
  for (const id of AGAINST_V0) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKey8b(id, s)]!;
        const b = arms[recordKey8b("V0", s)]!;
        for (const metric of JUDGMENT_METRICS) push(id, l, s, metric, a.metrics[l][metric].value, b.metrics[l][metric].value, diffSE(a.metrics[l][metric].se, b.metrics[l][metric].se));
        for (const g of SHOWN_GROUPS) {
          const am = a.league[l].groups[g]!;
          const bm = b.league[l].groups[g]!;
          for (const m of GROUP_METRICS) push(id, l, s, `${g} ${m}`, am[m].value, bm[m].value, diffSE(am[m].se, bm[m].se));
          push(id, l, s, `${g} timeToThrowClean`, am.timeToThrowClean, bm.timeToThrowClean, null);
          push(id, l, s, `${g} timeToThrowPressured`, am.timeToThrowPressured, bm.timeToThrowPressured, null);
        }
      }
    }
  }
  return {
    format: STEP8B_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, bounds: x.bounds,
    clauses, misses, d6: graded.d6, splits: graded.splits, arms, differences,
  };
}

// --- the report -------------------------------------------------------------------------------------------------------

const POCKET_COLUMNS: readonly (readonly [JudgmentMetric, string])[] = [
  ["thrownPerPressured", "thrown away when pressured % (real 8.84)"],
  ["sackedPerPressured", "sacked when pressured % (P2S 22.02 and 15.46, never graded)"],
  ["sackShareOfSackOrThrow", "sacks of sacks plus throwaways, pressured % (real 71)"],
  ["pressuredShare", "pressured % of dropbacks (real about 31)"],
  ["scrambledPerPressured", "scrambled when pressured % (real 7.89)"],
  ["sacksPer100", "sacks per 100 dropbacks"],
  ["horizonSacksPer100", "horizon sacks per 100"],
  ["throwawaysPer100", "throwaways per 100"],
  ["throwawaysPer100Clean", "throwaways per 100 clean"],
  ["completionPct", "completions % of attempts"],
  ["intPerAttempt", "interceptions % of attempts"],
  ["spreadSacked", "QB spread, sacked (points)"],
  ["spreadThrown", "QB spread, thrown away (points)"],
];

const val = (v: Reading, dp = 2): string => `${num(v.value, dp)} (${num(v.se, dp)})`;

export function renderStep8bReport(g: Step8bGrade): string {
  const out: string[] = ["# ADR-089 step 8b: the situation term", ""];
  out.push(`Amendments ${g.amendments} (AM-29); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms V0 (pocket-1.s8a), V1 (sticks at the throwaway places), V2 (sticks in the count), V3 (end of a half and behind late), V4 (sticks at every place), V5 (the whole rule). Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed}. **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)", "", "Pressure is the new count; the registry's count is in brackets after the slash. Shares are followed by their binomial standard error, without game clustering.");
  const cols = `| measure | ${STEP8B_ARM_IDS.join(" | ")} |`;
  const rule = `|---|${STEP8B_ARM_IDS.map(() => "---:").join("|")}|`;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: Step8bArmId): LeagueShown => g.arms[recordKey8b(id, s)]!.league[l];
      const row = (label: string, f: (a: LeagueShown) => string): void => void out.push(`| ${label} | ${STEP8B_ARM_IDS.map((id) => f(at(id))).join(" | ")} |`);
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      row("term s: average over dropbacks, s", (a) => num(a.term.mean, 4));
      row("term s: spread (SD), s", (a) => num(a.term.sd, 4));
      for (const p of THROWAWAY_PLACES) row(`throwaways: ${p}`, (a) => String(a.places[p]));
      row(`league P2S % (real ${String(REAL_P2S)}, never graded)`, (a) => val(a.groups["ALL"]!.p2s));
      for (const group of SHOWN_GROUPS) {
        row(`${group} dropbacks / pressured`, (a) => `${String(a.groups[group]!.dropbacks)} / ${String(a.groups[group]!.pressured)} [${String(a.groups[group]!.regPressured)}]`);
        row(`${group} pressured %`, (a) => `${val(a.groups[group]!.pressuredShare)} / [${num(a.groups[group]!.registry.pressuredShare.value)}]`);
        row(`${group} P2S %`, (a) => `${val(a.groups[group]!.p2s)} / [${num(a.groups[group]!.registry.p2s.value)}]`);
        row(`${group} pressured throwaways %`, (a) => `${val(a.groups[group]!.pressuredThrowaways)} / [${num(a.groups[group]!.registry.pressuredThrowaways.value)}]`);
        row(`${group} clean throwaways %`, (a) => `${val(a.groups[group]!.cleanThrowaways)} / [${num(a.groups[group]!.registry.cleanThrowaways.value)}]`);
        row(`${group} sacks per 100 dropbacks`, (a) => val(a.groups[group]!.sacksPer100));
        row(`${group} time to throw, clean / pressured, s`, (a) => `${num(a.groups[group]!.timeToThrowClean, 3)} / ${num(a.groups[group]!.timeToThrowPressured, 3)} [${num(a.groups[group]!.registry.timeToThrowClean, 3)} / ${num(a.groups[group]!.registry.timeToThrowPressured, 3)}]`);
      }
    }
  }
  out.push("", "## The judgment's pocket rows, V5 against V0 (difference, SE)", "", "| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |", "|---|---:|---:|---:|---:|");
  for (const [metric, label] of POCKET_COLUMNS) {
    const cells = LEAGUES.flatMap((l) =>
      SEED_SETS.map((s) => {
        const v5 = g.arms[recordKey8b("V5", s)]!.metrics[l][metric];
        const v0 = g.arms[recordKey8b("V0", s)]!.metrics[l][metric];
        const d = g.differences.find((x) => x.arm === "V5" && x.league === l && x.seedSet === s && x.metric === metric)!;
        return `${num(v5.value)} against ${num(v0.value)}: ${num(d.difference)}${d.se === null ? "" : ` (${num(d.se)})`}`;
      }),
    );
    out.push(`| ${label} | ${cells.join(" | ")} |`);
  }
  out.push("", "Each of V1 to V5 against V0 on every league and seed set is in the measures file (`differences`).", "");
  return out.join("\n");
}
