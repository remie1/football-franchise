/**
 * ADR-089 THE THROWING-WINDOW STEP: THE GRADE (M.29 R87, R88; AM-31 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --window --grade
 *
 * It reads the ten cached arm-sets and writes `reports/adr-089-window.md` and `.json` once: the six graded checks on Z4
 * (the generated league's seed set 1, set 2 beside) and the shown rows. It writes nothing while an arm-set is missing, a
 * stream check holds a fault or Z0 does not replay step 9's Y2.
 *
 * The starters are each team's passer with the most dropbacks, and their thirds are cut on match-engine.md §8.4's term,
 * read from `accuracy`, `armStrength` and `touch`.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { WINDOW_CLAUSES } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentMetrics, JUDGMENT_METRICS, type JudgmentMetric, type Reading } from "./judgmentGrade.js";
import { BOOTSTRAP_RESAMPLES } from "./m5Mirror.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { groupGap, P2S, sumCells } from "./step8bGrade.js";
import { groupShown, leagueShown9, step9FaultsOf, REAL_P2S, type GroupShown } from "./step9Grade.js";
import { shareReading, sumGroup } from "./step9Rows.js";
import type { Step9Record } from "./step9Run.js";
import { WINDOW_ARM_IDS, type WindowArmId } from "./windowArms.js";
import { emptyWindowCell, WINDOW_CELL_KEYS, type PasserFacts, type WindowCell, type WindowFold } from "./windowFold.js";
import type { WindowRecord } from "./windowRun.js";

export const WINDOW_MEASURES_FORMAT = "adr-089-window-measures/v1";
export const WINDOW_RNG_LABEL = "adr-089:s9w";
export const GRADED_ARM: WindowArmId = "Z4";
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];
/** R84's and R88's real figures, shown beside, never graded. */
export const REAL_SPREAD = 5.6;
export const SPREAD_BAND = Object.freeze([2.5, 4.5] as const);

export const recordKeyW = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;
export type WindowRecords = ReadonlyMap<string, WindowRecord>;

const recordOf = (records: WindowRecords, id: WindowArmId, s: SeedSet): WindowRecord => {
  const r = records.get(recordKeyW(id, s));
  if (r === undefined) throw new Error(`pocket --window --grade: ${recordKeyW(id, s)} is not played`);
  return r;
};

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));

// --- the term and the starters ------------------------------------------------------------------------------------------

/** Match-engine.md §8.4's dials, `qb.window` of the arms' tunables. */
export interface TermDials {
  readonly baseline: number;
  readonly accuracyDivisor: number;
  readonly armStrengthDivisor: number;
  readonly touchDivisor: number;
}

export function termOf(p: Pick<PasserFacts, "accuracy" | "armStrength" | "touch">, w: TermDials): number {
  return (
    Math.round((p.accuracy - w.baseline) / w.accuracyDivisor) +
    Math.round((p.armStrength - w.baseline) / w.armStrengthDivisor) +
    Math.round((p.touch - w.baseline) / w.touchDivisor)
  );
}

export function addCells(a: WindowCell, b: WindowCell): WindowCell {
  const out = emptyWindowCell();
  for (const k of WINDOW_CELL_KEYS) out[k] = a[k] + b[k];
  return out;
}

/** Each passer's cells summed over games (`indices`: a resample of them). */
export function passerTotals(games: WindowFold["games"], indices?: readonly number[]): ReadonlyMap<string, WindowCell> {
  const out = new Map<string, WindowCell>();
  const add = (g: WindowFold["games"][number]): void => {
    for (const [id, c] of Object.entries(g)) {
      let into = out.get(id);
      if (into === undefined) out.set(id, (into = emptyWindowCell()));
      for (const k of WINDOW_CELL_KEYS) into[k] += c[k];
    }
  };
  if (indices === undefined) games.forEach(add);
  else for (const i of indices) add(games[i]!);
  return out;
}

export const sumAll = (cells: Iterable<WindowCell>): WindowCell => [...cells].reduce(addCells, emptyWindowCell());

/** Each team's passer with the most dropbacks (ties by id), sorted by the term, ties by id. */
export function startersOf(fold: WindowFold, w: TermDials): readonly { readonly id: string; readonly term: number; readonly accuracy: number }[] {
  const totals = passerTotals(fold.games);
  const best = new Map<string, { id: string; dropbacks: number }>();
  for (const id of Object.keys(fold.passers).sort()) {
    const team = fold.passers[id]!.team;
    const dropbacks = totals.get(id)?.dropbacks ?? 0;
    const cur = best.get(team);
    if (cur === undefined || dropbacks > cur.dropbacks) best.set(team, { id, dropbacks });
  }
  return [...best.values()]
    .map(({ id }) => ({ id, term: termOf(fold.passers[id]!, w), accuracy: fold.passers[id]!.accuracy }))
    .sort((a, b) => a.term - b.term || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The thirds of the sorted starters: floor(n/3), floor(2n/3) - floor(n/3) and the rest (10, 11 and 11 of 32). */
export function thirdsOfStarters<T>(sorted: readonly T[]): readonly [readonly T[], readonly T[], readonly T[]] {
  const n = sorted.length;
  const a = Math.floor(n / 3);
  const b = Math.floor((2 * n) / 3);
  return [sorted.slice(0, a), sorted.slice(a, b), sorted.slice(b)];
}

const mean = (x: readonly number[]): number => x.reduce((a, b) => a + b, 0) / x.length;
/** Sample standard deviation (n - 1). */
export function sdOf(x: readonly number[]): number | null {
  if (x.length < 2) return null;
  const m = mean(x);
  return Math.sqrt(x.reduce((a, v) => a + (v - m) * (v - m), 0) / (x.length - 1));
}
export function pearson(x: readonly number[], y: readonly number[]): number | null {
  const sx = sdOf(x);
  const sy = sdOf(y);
  if (sx === null || sy === null || sx === 0 || sy === 0) return null;
  const mx = mean(x);
  const my = mean(y);
  return x.reduce((a, v, i) => a + (v - mx) * (y[i]! - my), 0) / ((x.length - 1) * sx * sy);
}

const rate = (k: number, n: number): number | null => (n === 0 ? null : (100 * k) / n);
export const p2sOfCell = (c: WindowCell): number | null => rate(c.pressuredSacks, c.pressured);
export const intPerAimedOf = (c: WindowCell): number | null => rate(c.interceptions, c.aimed);

/** What the four checks over starters read, on one set of passer totals. */
export interface StarterStats {
  readonly p2sThirds: number | null;
  readonly p2sByTerm: number | null;
  readonly intByAccuracy: number | null;
  readonly intThirds: number | null;
  readonly p2sSpread: number | null;
  readonly thirds: readonly { readonly starters: number; readonly meanTerm: number | null; readonly p2s: number | null; readonly intPerAimed: number | null }[];
}

export function starterStats(starters: ReturnType<typeof startersOf>, totals: ReadonlyMap<string, WindowCell>): StarterStats {
  const cellOf = (id: string): WindowCell => totals.get(id) ?? emptyWindowCell();
  const thirds = thirdsOfStarters(starters).map((t) => {
    const pooled = sumAll(t.map((s) => cellOf(s.id)));
    return { starters: t.length, meanTerm: t.length === 0 ? null : mean(t.map((s) => s.term)), p2s: p2sOfCell(pooled), intPerAimed: intPerAimedOf(pooled) };
  });
  const weak = thirds[0]!;
  const strong = thirds[2]!;
  const withP2s = starters.flatMap((s) => {
    const v = p2sOfCell(cellOf(s.id));
    return v === null ? [] : [{ term: s.term, v }];
  });
  const withInt = starters.flatMap((s) => {
    const v = intPerAimedOf(cellOf(s.id));
    return v === null ? [] : [{ accuracy: s.accuracy, v }];
  });
  return {
    p2sThirds: weak.p2s === null || strong.p2s === null ? null : weak.p2s - strong.p2s,
    p2sByTerm: pearson(withP2s.map((s) => s.term), withP2s.map((s) => s.v)),
    intByAccuracy: pearson(withInt.map((s) => s.accuracy), withInt.map((s) => s.v)),
    intThirds: weak.intPerAimed === null || strong.intPerAimed === null ? null : strong.intPerAimed - weak.intPerAimed,
    p2sSpread: sdOf(withP2s.map((s) => s.v)),
    thirds,
  };
}

// --- the statistics and their SEs ---------------------------------------------------------------------------------------

export interface Estimate {
  readonly value: number | null;
  /** The game-clustered bootstrap SE (the starters fixed from the whole season). */
  readonly se: number | null;
}

function bootstrap(n: number, label: string, f: (indices: readonly number[]) => number | null): number | null {
  const rng = createRng(WINDOW_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    const indices = Array.from({ length: n }, () => Math.floor(rng.next() * n));
    const v = f(indices);
    if (v !== null) values.push(v);
  }
  return sdOf(values);
}

export type WindowCheckId = "s9w.p2sThirds" | "s9w.p2sByTerm" | "s9w.intByAccuracy" | "s9w.intThirds" | "s9w.thirdDown" | "s9w.intLevel";
/** The checks the flat league has a row for: it needs no spread of ratings. */
export const FLAT_CHECKS: ReadonlySet<WindowCheckId> = new Set(["s9w.thirdDown", "s9w.intLevel"]);
const STARTER_CHECKS = { "s9w.p2sThirds": "p2sThirds", "s9w.p2sByTerm": "p2sByTerm", "s9w.intByAccuracy": "intByAccuracy", "s9w.intThirds": "intThirds" } as const;

/** One check's statistic on one arm, league and seed set; `s9w.intLevel` is that arm's less Z0's. */
export function checkEstimate(records: WindowRecords, check: WindowCheckId, id: WindowArmId, s: SeedSet, l: GoldenLeague, w: TermDials): Estimate {
  const r = recordOf(records, id, s);
  const label = `${check}/${id}/${l}/set${String(s)}`;
  if (check === "s9w.thirdDown") {
    const g = groupGap(r.s8b[l].games, "THIRD", "EARLY", P2S, label);
    return { value: g.gap, se: g.se };
  }
  if (check === "s9w.intLevel") {
    const base = recordOf(records, "Z0", s).window[l].games;
    const mine = r.window[l].games;
    if (base.length !== mine.length) throw new Error(`pocket --window --grade: ${id} and Z0 hold ${String(mine.length)} and ${String(base.length)} games`);
    const of = (games: WindowFold["games"], indices?: readonly number[]): number | null => intPerAimedOf(sumAll(passerTotals(games, indices).values()));
    const diff = (indices?: readonly number[]): number | null => {
      const a = of(mine, indices);
      const b = of(base, indices);
      return a === null || b === null ? null : a - b;
    };
    return { value: diff(), se: bootstrap(mine.length, label, diff) };
  }
  const fold = r.window[l];
  const key = STARTER_CHECKS[check];
  const starters = startersOf(fold, w);
  const at = (indices?: readonly number[]): number | null => starterStats(starters, passerTotals(fold.games, indices))[key];
  return { value: at(), se: bootstrap(fold.games.length, label, at) };
}

// --- the clauses ----------------------------------------------------------------------------------------------------------

export type ClauseVerdict = Step6Verdict | "NOT SCORABLE";

export interface GradedClause {
  readonly id: WindowCheckId;
  readonly kind: "graded";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: ClauseVerdict;
}

export interface GradedRows {
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

/** Whether a value passes a check's filed line (`WINDOW_CLAUSES`: at or above `lo`, at or below `hi`). */
export function passesCheck(id: WindowCheckId, v: number): boolean {
  const c = WINDOW_CLAUSES.find((x) => x.id === id);
  if (c === undefined) throw new Error(`pocket --window: ${id} is not a filed window check`);
  if (typeof c.lo === "number") return v >= c.lo;
  if (typeof c.hi === "number") return v <= c.hi;
  throw new Error(`pocket --window: ${id} states no line`);
}

const filedText = (id: string): string => {
  const c = WINDOW_CLAUSES.find((x) => x.id === id)!;
  return `${c.row}, ${typeof c.lo === "number" ? `at least ${String(c.lo)}` : `at most ${String(c.hi)}`}`;
};

export function gradedRowsW(records: WindowRecords, w: TermDials): GradedRows {
  const clauses: GradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const clause of WINDOW_CLAUSES) {
    const id = clause.id as WindowCheckId;
    const dp = id === "s9w.p2sByTerm" || id === "s9w.intByAccuracy" ? 3 : 2;
    const leagues: readonly GoldenLeague[] = FLAT_CHECKS.has(id) ? LEAGUES : ["gen"];
    const arms: readonly WindowArmId[] = id === "s9w.intLevel" ? [GRADED_ARM] : [GRADED_ARM, "Z0"];
    const values: string[] = [];
    const got = new Map<string, Estimate>();
    for (const s of SEED_SETS) {
      for (const l of leagues) {
        for (const arm of arms) {
          const e = checkEstimate(records, id, arm, s, l, w);
          got.set(`${arm}/${l}/${String(s)}`, e);
          values.push(`${l} set ${String(s)}: ${arm}${id === "s9w.intLevel" ? " less Z0" : ""}: ${num(e.value, dp)} (SE ${num(e.se, dp)})`);
        }
      }
    }
    const passes = (s: SeedSet): boolean | undefined => {
      const v = got.get(`${GRADED_ARM}/gen/${String(s)}`)!.value;
      return v === null ? undefined : passesCheck(id, v);
    };
    const p1 = passes(1);
    const verdict: ClauseVerdict = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    if (FLAT_CHECKS.has(id)) {
      // AM-12's D6 note: Z4 less Z0, flat against gen, seed set 1 (`s9w.intLevel` is that difference already).
      const move = (l: GoldenLeague): number | null => {
        const a = got.get(`${GRADED_ARM}/${l}/1`)!.value;
        if (id === "s9w.intLevel") return a;
        const z = got.get(`Z0/${l}/1`)!.value;
        return a === null || z === null ? null : a - z;
      };
      const flat = move("flat");
      const gen = move("gen");
      values.push(`${GRADED_ARM} less Z0, seed set 1: flat ${num(flat, dp)}, gen ${num(gen, dp)}`);
      if (flat !== null && gen !== null && flat !== 0 && gen !== 0 && Math.sign(flat) !== Math.sign(gen)) {
        d6.push(`${id}: flat moves ${num(flat, dp)} against gen's ${num(gen, dp)}, each against Z0 (D6; sent to the owner, the verdict stands)`);
        values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
      }
    }
    const graded = num(got.get(`${GRADED_ARM}/gen/1`)!.value, dp);
    if (verdict !== "NOT SCORABLE" && isFail(verdict)) misses.push(`${id}: gen set 1 ${graded} against ${filedText(id)}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${id}: gen set 2 reads the other way (${num(got.get(`${GRADED_ARM}/gen/2`)!.value, dp)})`);
    clauses.push({ id, kind: "graded", filed: `${filedText(id)}. ${clause.text}`, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

// --- the faults and the replay --------------------------------------------------------------------------------------------

/** The streams' faults: step 9's on every arm-set, and the window fold's own. */
export function windowFaultsOf(name: string, r: WindowRecord): readonly string[] {
  const out = [...step9FaultsOf(name, r as unknown as Step9Record)];
  for (const l of LEAGUES) {
    const f = r.window[l];
    const total = r.judgment[l].total;
    const all = sumAll(passerTotals(f.games).values());
    if (f.windowKeyFaults > 0) out.push(`${name} ${l}: PLAY_START.offense.window present or absent against the tree, or stating other switches, on ${String(f.windowKeyFaults)} dropback(s)`);
    if (f.passerActorFaults > 0) out.push(`${name} ${l}: ${String(f.passerActorFaults)} contested catch(es) name the passer without part 2`);
    if (all.dropbacks !== total.dropbacks || all.pressured !== total.pressured || all.sacks !== total.sacks || all.completions > all.aimed) {
      out.push(`${name} ${l}: the window fold's counts differ from the judgment's (dropbacks ${String(all.dropbacks)}/${String(total.dropbacks)}, pressured ${String(all.pressured)}/${String(total.pressured)}, sacks ${String(all.sacks)}/${String(total.sacks)})`);
    }
  }
  return out;
}

/** Step 9's arms as `reports/adr-089-step9.json` holds them, by `Y2.set<n>`. */
export type Step9ArmsJson = Readonly<Record<string, { readonly league: Record<GoldenLeague, unknown>; readonly metrics: Record<GoldenLeague, unknown> }>>;

/** Z0 plays `pocket-1.s9`: step 9's own fold on its games must give Y2's rows, each league and seed set (R87; R11 applies). */
export function replayProblemsW(records: WindowRecords, step9: Step9ArmsJson): readonly string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown): boolean => canonicalise(sanitize(a)) === canonicalise(b);
  for (const s of SEED_SETS) {
    const theirs = step9[`Y2.set${String(s)}`];
    const r = records.get(recordKeyW("Z0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "step 9's records hold no Y2" : "Z0 is not played"}`);
      continue;
    }
    for (const l of LEAGUES) {
      if (!same(leagueShown9(r.s9[l]), theirs.league[l])) out.push(`set ${String(s)} ${l}: Z0's step-9 rows differ from Y2's`);
      if (!same(judgmentMetrics(r.judgment[l]), theirs.metrics[l])) out.push(`set ${String(s)} ${l}: Z0's judgment rows differ from Y2's`);
    }
  }
  return out;
}

// --- the shown rows -------------------------------------------------------------------------------------------------------

export interface WindowShown {
  /** The league's rows, every dropback: the pressured share, P2S, sacks, hits, throwaways, time to throw. */
  readonly all: GroupShown;
  readonly aimed: number;
  readonly completionsPer100Aimed: Reading;
  readonly intPer100Aimed: Reading;
  /** Aimed throws into windows read under 50 in actual openness at the thrown man's last read. */
  readonly under50Share: Reading;
  readonly starters: number;
  readonly checks: Omit<StarterStats, "thirds">;
  readonly thirds: StarterStats["thirds"];
  readonly thirdDownGap: number | null;
  /** The by-down row's pressured dropbacks, third and early (7 to 10 to go). */
  readonly thirdDownPressured: { readonly third: number; readonly early: number };
}

export function windowShown(r: WindowRecord, l: GoldenLeague, w: TermDials): WindowShown {
  const fold = r.window[l];
  const totals = passerTotals(fold.games);
  const all = sumAll(totals.values());
  const starters = startersOf(fold, w);
  const { thirds, ...checks } = starterStats(starters, totals);
  const gap = groupGap(r.s8b[l].games, "THIRD", "EARLY", P2S, `shown/third/${l}`);
  return {
    all: groupShown(sumGroup(r.s9[l].games, "ALL")),
    aimed: all.aimed,
    completionsPer100Aimed: shareReading(all.completions, all.aimed),
    intPer100Aimed: shareReading(all.interceptions, all.aimed),
    under50Share: shareReading(all.aimedUnder50, all.aimedRead),
    starters: starters.length,
    checks,
    thirds,
    thirdDownGap: gap.gap,
    thirdDownPressured: { third: sumCells(r.s8b[l].games, "THIRD").pressured, early: sumCells(r.s8b[l].games, "EARLY").pressured },
  };
}

export interface WindowArmShown {
  readonly league: Record<GoldenLeague, WindowShown>;
  readonly metrics: Record<GoldenLeague, Record<JudgmentMetric, Reading>>;
}

export interface DifferenceW {
  readonly arm: WindowArmId;
  readonly league: GoldenLeague;
  readonly seedSet: SeedSet;
  readonly metric: string;
  readonly difference: number | null;
  readonly se: number | null;
}

export interface WindowGrade {
  readonly format: typeof WINDOW_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly term: TermDials;
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, WindowArmShown>>;
  readonly differences: readonly DifferenceW[];
}

export interface WindowGradeInput {
  readonly records: WindowRecords;
  readonly term: TermDials;
  /** `reports/adr-089-step9.json`'s arms. */
  readonly step9: Step9ArmsJson;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

const GROUP_METRICS = ["pressuredShare", "p2s", "sacksPer100", "hitsPer100", "throwawaysPer100"] as const;
const SHARE_METRICS = ["completionsPer100Aimed", "intPer100Aimed", "under50Share"] as const;

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
export function gradeWindow(x: WindowGradeInput): WindowGrade {
  const missing = WINDOW_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKeyW(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --window --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = WINDOW_ARM_IDS.flatMap((id) => SEED_SETS.flatMap((s) => windowFaultsOf(recordKeyW(id, s), x.records.get(recordKeyW(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --window --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const replay = replayProblemsW(x.records, x.step9);
  if (replay.length > 0) throw new Error(`pocket --window --grade: refused: the replay check fails (R87; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRowsW(x.records, x.term);
  const arms: Record<string, WindowArmShown> = {};
  for (const id of WINDOW_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = x.records.get(recordKeyW(id, s))!;
      arms[recordKeyW(id, s)] = {
        league: { flat: windowShown(r, "flat", x.term), gen: windowShown(r, "gen", x.term) },
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
      };
    }
  }
  const differences: DifferenceW[] = [];
  const push = (arm: WindowArmId, league: GoldenLeague, seedSet: SeedSet, metric: string, a: number | null, b: number | null, se: number | null): void =>
    void differences.push({ arm, league, seedSet, metric, difference: a === null || b === null ? null : a - b, se });
  for (const id of WINDOW_ARM_IDS) {
    if (id === "Z0") continue;
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKeyW(id, s)]!;
        const b = arms[recordKeyW("Z0", s)]!;
        for (const m of JUDGMENT_METRICS) push(id, l, s, m, a.metrics[l][m].value, b.metrics[l][m].value, diffSE(a.metrics[l][m].se, b.metrics[l][m].se));
        for (const m of GROUP_METRICS) push(id, l, s, `ALL ${m}`, a.league[l].all[m].value, b.league[l].all[m].value, diffSE(a.league[l].all[m].se, b.league[l].all[m].se));
        push(id, l, s, "ALL timeToThrow", a.league[l].all.timeToThrow, b.league[l].all.timeToThrow, null);
        for (const m of SHARE_METRICS) push(id, l, s, m, a.league[l][m].value, b.league[l][m].value, diffSE(a.league[l][m].se, b.league[l][m].se));
      }
    }
  }
  return {
    format: WINDOW_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, term: x.term,
    clauses: graded.clauses, misses: graded.misses, d6: graded.d6, splits: graded.splits, arms, differences,
  };
}

// --- the report -----------------------------------------------------------------------------------------------------------

const val = (v: Reading, dp = 2): string => `${num(v.value, dp)} (${num(v.se, dp)})`;

export function renderWindowReport(g: WindowGrade): string {
  const out: string[] = ["# ADR-089 the throwing-window step", ""];
  out.push(`Amendments ${g.amendments} (AM-31); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms Z0 (pocket-1.s9), Z1 (part 1), Z2 (part 2), Z3 (parts 1 and 2), Z4 (parts 1 to 3, graded). Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed} **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)", "", `Pressure is the new count. Shares are followed by their binomial standard error. P2S's spread among starters reads beside the judgment check's band, ${String(SPREAD_BAND[0])} to ${String(SPREAD_BAND[1])}, and the real ${String(REAL_SPREAD)}; P2S beside the real ${String(REAL_P2S)}, never graded as a level.`);
  const cols = `| measure | ${WINDOW_ARM_IDS.join(" | ")} |`;
  const rule = `|---|${WINDOW_ARM_IDS.map(() => "---:").join("|")}|`;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: WindowArmId): WindowShown => g.arms[recordKeyW(id, s)]!.league[l];
      const row = (label: string, f: (a: WindowShown) => string): void => void out.push(`| ${label} | ${WINDOW_ARM_IDS.map((id) => f(at(id))).join(" | ")} |`);
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      row("pressured %", (a) => val(a.all.pressuredShare));
      row(`P2S % (real ${String(REAL_P2S)}, never graded)`, (a) => val(a.all.p2s));
      row("sacks per 100 dropbacks", (a) => val(a.all.sacksPer100));
      row("hits per 100 dropbacks", (a) => val(a.all.hitsPer100));
      row("throwaways per 100 dropbacks", (a) => val(a.all.throwawaysPer100));
      row("time to throw, s", (a) => num(a.all.timeToThrow, 3));
      row("aimed throws", (a) => String(a.aimed));
      row("completions per 100 aimed", (a) => val(a.completionsPer100Aimed));
      row("interceptions per 100 aimed", (a) => val(a.intPer100Aimed));
      row("aimed into windows under 50, %", (a) => val(a.under50Share));
      row("third less early P2S, 7 to 10", (a) => num(a.thirdDownGap));
      if (l === "gen") {
        row("starters", (a) => String(a.starters));
        row("P2S spread among starters (sd)", (a) => num(a.checks.p2sSpread));
        row("P2S weakest less strongest third", (a) => num(a.checks.p2sThirds));
        row("corr(term, P2S)", (a) => num(a.checks.p2sByTerm, 3));
        row("corr(accuracy, INT per aimed)", (a) => num(a.checks.intByAccuracy, 3));
        row("INT strongest less weakest third", (a) => num(a.checks.intThirds));
        row("thirds, P2S %", (a) => a.thirds.map((t) => num(t.p2s)).join(" / "));
        row("thirds, INT per 100 aimed", (a) => a.thirds.map((t) => num(t.intPerAimed)).join(" / "));
      }
    }
  }
  out.push("", "Each of Z1 to Z4 against Z0 on every league and seed set is in the measures file (`differences`).", "");
  return out.join("\n");
}
