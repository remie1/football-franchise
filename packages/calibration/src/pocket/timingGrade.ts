/**
 * ADR-089 THE PASSER'S TIMING STEP: THE GRADE (M.34 R102, R103; AM-32 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --timing --grade
 *
 * It reads the eight cached arm-sets and writes `reports/adr-089-timing.md` and `.json` once: the eight graded checks on X3
 * (the generated league's seed set 1, set 2 beside) and the shown rows. It writes nothing while an arm-set is missing, a
 * stream check holds a fault or X0 does not replay the window step's Z4.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { TIMING_CLAUSES } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentMetrics, JUDGMENT_METRICS, type JudgmentMetric, type Reading } from "./judgmentGrade.js";
import { BOOTSTRAP_RESAMPLES } from "./m5Mirror.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { REAL_P2S } from "./step9Grade.js";
import { sumGroup } from "./step9Rows.js";
import { TIMING_ARM_IDS, TIMING_NAMED_ARM, TIMING_PASS2_ARM_IDS, TIMING_PASS2_NAMED_ARM, type TimingArmId, type TimingFitRecord } from "./timingArms.js";
import { AIR_BINS, emptyTimingCell, R97_FIRST, R97_SECOND, TIMING_CELL_KEYS, TIMING_GROUPS, type Moments, type TimingCell, type TimingFold, type TimingGame, type TimingGroup, type TimingPasser } from "./timingFold.js";
import type { TimingRecord } from "./timingRun.js";
import { windowFaultsOf, windowShown, type TermDials, type WindowShown } from "./windowGrade.js";
import type { WindowRecord } from "./windowRun.js";

export const TIMING_MEASURES_FORMAT = "adr-089-timing-measures/v1";
export const TIMING_RNG_LABEL = "adr-089:s9t";
export const TIMING_GRADED_ARM: TimingArmId = TIMING_NAMED_ARM;
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];

/** R97's and R103's real figures, shown beside, never graded. */
export const TIMING_REAL = Object.freeze({
  checkdownShare: 15.3,
  checkdownSeconds: 2.86,
  lapBallOut: 45,
  lapStay: 42,
  lapStepUp: 29,
  lapGiveGround: 22,
  lapSlide: 7,
  blitzSacksPer100: 8.3,
  completionsPressured: 54.7,
  completionsClean: 71.1,
  interceptionsPressured: 3.56,
  interceptionsClean: 2.01,
  firstSpread: 0.09,
  gapSpread: 0.1,
  /** The plan's real hurried throws per 100 dropbacks without a blitzer, about (M.37 R114, shown in the second pass). */
  hurriedPer100: 13.6,
});

export const recordKeyT = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;
export type TimingRecords = ReadonlyMap<string, TimingRecord>;

const recordOf = (records: TimingRecords, id: TimingArmId, s: SeedSet): TimingRecord => {
  const r = records.get(recordKeyT(id, s));
  if (r === undefined) throw new Error(`pocket --timing --grade: ${recordKeyT(id, s)} is not played`);
  return r;
};

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));
const rate = (k: number, n: number): number | null => (n === 0 ? null : (100 * k) / n);

// --- sums over games -----------------------------------------------------------------------------------------------

export interface TimingSums {
  readonly groups: Record<TimingGroup, TimingCell>;
  readonly first: readonly { readonly n: number; readonly sum: number }[];
  readonly second: readonly { readonly n: number; readonly sum: number }[];
  readonly points: number;
  readonly plays: number;
  readonly games: number;
}

/** Every game's counts summed (`indices`: a resample of them). */
export function timingSums(games: TimingFold["games"], indices?: readonly number[]): TimingSums {
  const groups = Object.fromEntries(TIMING_GROUPS.map((g) => [g, emptyTimingCell()])) as Record<TimingGroup, TimingCell>;
  const first = AIR_BINS.map(() => ({ n: 0, sum: 0 }));
  const second = AIR_BINS.map(() => ({ n: 0, sum: 0 }));
  let points = 0;
  let plays = 0;
  let count = 0;
  const add = (g: TimingGame): void => {
    for (const name of TIMING_GROUPS) for (const k of TIMING_CELL_KEYS) groups[name][k] += g.groups[name][k];
    g.first.forEach((x, i) => { first[i]!.n += x.n; first[i]!.sum += x.sum; });
    g.second.forEach((x, i) => { second[i]!.n += x.n; second[i]!.sum += x.sum; });
    points += g.points;
    plays += g.plays;
    count += 1;
  };
  if (indices === undefined) games.forEach(add);
  else for (const i of indices) add(games[i]!);
  return { groups, first, second, points, plays, games: count };
}

export type TimingCheckId = (typeof CHECK_IDS)[number];
export const CHECK_IDS = [
  "s9t.under2", "s9t.over35", "s9t.firstRead", "s9t.noBlitzPressure", "s9.blitz.pressure", "s9.blitz.p2s", "s9t.hitOrSack", "s9t.noBlitzSacks",
] as const;

const pressuredShare = (c: TimingCell): number | null => rate(c.pressured, c.dropbacks);
const p2s = (c: TimingCell): number | null => rate(c.pressuredSacks, c.pressured);
const gap = (a: number | null, b: number | null): number | null => (a === null || b === null ? null : a - b);

/** A check's statistic on a set of sums. `s9t.firstRead`: the largest distance from R97's over the five bins. */
export function checkValue(id: TimingCheckId, t: TimingSums): number | null {
  const none = t.groups.NO_BLITZ;
  const blitz = t.groups.BLITZ;
  switch (id) {
    case "s9t.under2": return rate(t.groups.ALL.under2, t.groups.ALL.attempts);
    case "s9t.over35": return rate(t.groups.ALL.over35, t.groups.ALL.attempts);
    case "s9t.firstRead": {
      const misses = t.first.map((x, i) => (x.n === 0 ? null : Math.abs(x.sum / x.n - R97_FIRST[i]!)));
      return misses.some((v) => v === null) ? null : Math.max(...(misses as number[]));
    }
    case "s9t.noBlitzPressure": return pressuredShare(none);
    case "s9.blitz.pressure": return gap(pressuredShare(blitz), pressuredShare(none));
    case "s9.blitz.p2s": return gap(p2s(blitz), p2s(none));
    case "s9t.hitOrSack": return rate(none.hitThrows + none.sacks, none.pressured);
    case "s9t.noBlitzSacks": return rate(none.sacks, none.dropbacks);
  }
}

export interface TimingEstimate {
  readonly value: number | null;
  /** The game-clustered bootstrap SE. */
  readonly se: number | null;
}

function sdOfList(x: readonly number[]): number | null {
  if (x.length < 2) return null;
  const m = x.reduce((a, v) => a + v, 0) / x.length;
  return Math.sqrt(x.reduce((a, v) => a + (v - m) * (v - m), 0) / (x.length - 1));
}

export function timingEstimate(games: TimingFold["games"], id: TimingCheckId, label: string): TimingEstimate {
  const value = checkValue(id, timingSums(games));
  if (value === null) return { value, se: null };
  const rng = createRng(TIMING_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    const indices = Array.from({ length: games.length }, () => Math.floor(rng.next() * games.length));
    const v = checkValue(id, timingSums(games, indices));
    if (v !== null) values.push(v);
  }
  return { value, se: sdOfList(values) };
}

// --- the clauses -------------------------------------------------------------------------------------------------------

export type TimingVerdict = Step6Verdict | "NOT SCORABLE";

export interface TimingGradedClause {
  readonly id: TimingCheckId;
  readonly kind: "graded";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: TimingVerdict;
}

export interface TimingGradedRows {
  readonly clauses: readonly TimingGradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

const clauseOfTiming = (id: TimingCheckId) => {
  const c = TIMING_CLAUSES.find((x) => x.id === id);
  if (c === undefined) throw new Error(`pocket --timing: ${id} is not a filed timing check`);
  return c;
};

/** Whether a value passes a check's filed line (`TIMING_CLAUSES`), the edges passing. */
export function passesTimingCheck(id: TimingCheckId, v: number): boolean {
  const c = clauseOfTiming(id);
  if (c.lo === undefined && c.hi === undefined) throw new Error(`pocket --timing: ${id} states no line`);
  return (typeof c.lo !== "number" || v >= c.lo - 1e-9) && (typeof c.hi !== "number" || v <= c.hi + 1e-9);
}

const filedText = (id: TimingCheckId): string => {
  const c = clauseOfTiming(id);
  const band = typeof c.lo === "number" && typeof c.hi === "number" ? `${String(c.lo)} to ${String(c.hi)}` : typeof c.hi === "number" ? `at most ${String(c.hi)}` : `at least ${String(c.lo)}`;
  return `${c.row}, ${band}`;
};

const binsText = (t: TimingSums): string => t.first.map((x, i) => `${AIR_BINS[i]!.label} ${num(x.n === 0 ? null : x.sum / x.n, 3)} (real ${String(R97_FIRST[i])})`).join(", ");

export function gradedRowsT(records: TimingRecords, gradedArm: TimingArmId = TIMING_GRADED_ARM): TimingGradedRows {
  const clauses: TimingGradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const clause of TIMING_CLAUSES) {
    const id = clause.id as TimingCheckId;
    const dp = id === "s9t.firstRead" ? 3 : 2;
    const values: string[] = [];
    const got = new Map<string, TimingEstimate>();
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const arm of [gradedArm, "X0"] as const) {
          const games = recordOf(records, arm, s).timing[l].games;
          const e = timingEstimate(games, id, `${id}/${arm}/${l}/set${String(s)}`);
          got.set(`${arm}/${l}/${String(s)}`, e);
          values.push(`${l} set ${String(s)}: ${arm}: ${num(e.value, dp)} (SE ${num(e.se, dp)})${id === "s9t.firstRead" ? `; ${binsText(timingSums(games))}` : ""}`);
        }
      }
    }
    const passes = (s: SeedSet): boolean | undefined => {
      const v = got.get(`${gradedArm}/gen/${String(s)}`)!.value;
      return v === null ? undefined : passesTimingCheck(id, v);
    };
    const p1 = passes(1);
    const verdict: TimingVerdict = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    // AM-12's D6 note: the graded arm less X0, flat against gen, seed set 1; `s9t.firstRead` bin by bin.
    const moves = (l: GoldenLeague): readonly (number | null)[] => {
      if (id !== "s9t.firstRead") return [gap(got.get(`${gradedArm}/${l}/1`)!.value, got.get(`X0/${l}/1`)!.value)];
      const a = timingSums(recordOf(records, gradedArm, 1).timing[l].games).first;
      const b = timingSums(recordOf(records, "X0", 1).timing[l].games).first;
      return a.map((x, i) => (x.n === 0 || b[i]!.n === 0 ? null : x.sum / x.n - b[i]!.sum / b[i]!.n));
    };
    const flat = moves("flat");
    const gen = moves("gen");
    const text = (m: readonly (number | null)[]): string => m.map((v) => num(v, dp)).join(" / ");
    values.push(`${gradedArm} less X0, seed set 1: flat ${text(flat)}, gen ${text(gen)}`);
    const against = flat.map((f, i) => {
      const g = gen[i]!;
      return f !== null && g !== null && f !== 0 && g !== 0 && Math.sign(f) !== Math.sign(g) ? i : -1;
    }).filter((i) => i >= 0);
    if (against.length > 0) {
      const where = id === "s9t.firstRead" ? ` at ${against.map((i) => AIR_BINS[i]!.label).join(", ")}` : "";
      d6.push(`${id}: flat moves ${text(flat)} against gen's ${text(gen)}${where}, each against X0 (D6; sent to the owner, the verdict stands)`);
      values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
    }
    const graded = num(got.get(`${gradedArm}/gen/1`)!.value, dp);
    if (verdict !== "NOT SCORABLE" && isFail(verdict)) misses.push(`${id}: gen set 1 ${graded} against ${filedText(id)}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${id}: gen set 2 reads the other way (${num(got.get(`${gradedArm}/gen/2`)!.value, dp)})`);
    clauses.push({ id, kind: "graded", filed: `${filedText(id)}. ${clause.text}`, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

// --- the faults and the replay -------------------------------------------------------------------------------------------

/** The streams' faults: the window step's on every arm-set, and the timing fold's own. */
export function timingFaultsOf(name: string, r: TimingRecord): readonly string[] {
  const out = [...windowFaultsOf(name, r as unknown as WindowRecord)];
  for (const l of LEAGUES) {
    const f = r.timing[l];
    if (f.timingKeyFaults > 0) out.push(`${name} ${l}: PLAY_START.offense.timing present or absent against the tree, or stating other parts or times, on ${String(f.timingKeyFaults)} dropback(s)`);
    const sums = timingSums(f.games);
    for (const g of TIMING_GROUPS) {
      const mine = sums.groups[g];
      const theirs = sumGroup(r.s9[l].games, g);
      if (mine.dropbacks !== theirs.dropbacks || mine.pressured !== theirs.pressured || mine.sacks !== theirs.sacks || mine.attempts !== theirs.attempts || Math.abs(mine.release - theirs.release) > 1e-6) {
        out.push(`${name} ${l} ${g}: the timing fold's counts differ from step 9's (dropbacks ${String(mine.dropbacks)}/${String(theirs.dropbacks)}, pressured ${String(mine.pressured)}/${String(theirs.pressured)}, sacks ${String(mine.sacks)}/${String(theirs.sacks)}, attempts ${String(mine.attempts)}/${String(theirs.attempts)})`);
      }
    }
  }
  return out;
}

/** The window step's arms as `reports/adr-089-window.json` holds them, by `Z4.set<n>`. */
export type WindowArmsJson = Readonly<Record<string, { readonly league: Record<GoldenLeague, unknown>; readonly metrics: Record<GoldenLeague, unknown> }>>;

/** X0 plays `pocket-1.s9w`: the window step's own rows on its games must give Z4's, each league and seed set (R102; R11 applies). */
export function replayProblemsT(records: TimingRecords, window: WindowArmsJson, term: TermDials): readonly string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown): boolean => canonicalise(sanitize(a)) === canonicalise(b);
  for (const s of SEED_SETS) {
    const theirs = window[`Z4.set${String(s)}`];
    const r = records.get(recordKeyT("X0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "the window step's records hold no Z4" : "X0 is not played"}`);
      continue;
    }
    for (const l of LEAGUES) {
      if (!same(windowShown(r as unknown as WindowRecord, l, term), theirs.league[l])) out.push(`set ${String(s)} ${l}: X0's window rows differ from Z4's`);
      if (!same(judgmentMetrics(r.judgment[l]), theirs.metrics[l])) out.push(`set ${String(s)} ${l}: X0's judgment rows differ from Z4's`);
    }
  }
  return out;
}

// --- the shown rows ----------------------------------------------------------------------------------------------------

export interface StarterSpreads {
  /** Starters with at least 2 first-read and 2 second-read throws. */
  readonly starters: number;
  /** The standard deviation across them of the first-read time against its bin's mean, sampling noise taken out by moments. */
  readonly first: number | null;
  /** The same of the second-read time's difference from the first, each against its bin. */
  readonly gap: number | null;
}

/** Each team's passer with the most dropbacks (ties by id). */
export function timingStarters(passers: Readonly<Record<string, TimingPasser>>): readonly string[] {
  const best = new Map<string, { id: string; dropbacks: number }>();
  for (const id of Object.keys(passers).sort()) {
    const p = passers[id]!;
    const cur = best.get(p.team);
    if (cur === undefined || p.dropbacks > cur.dropbacks) best.set(p.team, { id, dropbacks: p.dropbacks });
  }
  return [...best.values()].map((b) => b.id).sort();
}

/** A passer's throws against their bins' means: their number, mean residual and its sampling variance. */
function residuals(mine: readonly Moments[], means: readonly (number | null)[]): { n: number; mean: number; noise: number } | undefined {
  let n = 0;
  let sum = 0;
  let sq = 0;
  mine.forEach((b, i) => {
    const m = means[i];
    if (m === null || m === undefined || b.n === 0) return;
    n += b.n;
    sum += b.sum - b.n * m;
    sq += b.sq - 2 * m * b.sum + b.n * m * m;
  });
  if (n < 2) return undefined;
  const mean = sum / n;
  return { n, mean, noise: Math.max(0, sq - n * mean * mean) / (n - 1) / n };
}

const trueSd = (rows: readonly { value: number; noise: number }[]): number | null => {
  const sd = sdOfList(rows.map((r) => r.value));
  if (sd === null) return null;
  return Math.sqrt(Math.max(0, sd * sd - rows.reduce((a, r) => a + r.noise, 0) / rows.length));
};

export function starterSpreads(fold: TimingFold): StarterSpreads {
  const sums = timingSums(fold.games);
  const meansOf = (x: TimingSums["first"]): (number | null)[] => x.map((b) => (b.n === 0 ? null : b.sum / b.n));
  const firstMeans = meansOf(sums.first);
  const secondMeans = meansOf(sums.second);
  const first: { value: number; noise: number }[] = [];
  const gaps: { value: number; noise: number }[] = [];
  for (const id of timingStarters(fold.passers)) {
    const p = fold.passers[id]!;
    const a = residuals(p.first, firstMeans);
    const b = residuals(p.second, secondMeans);
    if (a === undefined || b === undefined) continue;
    first.push({ value: a.mean, noise: a.noise });
    gaps.push({ value: b.mean - a.mean, noise: a.noise + b.noise });
  }
  return { starters: first.length, first: trueSd(first), gap: trueSd(gaps) };
}

export interface LapRow {
  readonly n: number;
  readonly ballOut: number | null;
  /** Of the rest (no ball out). */
  readonly stay: number | null;
  readonly stepUp: number | null;
  readonly giveGround: number | null;
  readonly slide: number | null;
}

export function lapRow(l: TimingRecord["lap"]["gen"]): LapRow {
  const rest = l.n - l.BALL_OUT;
  return { n: l.n, ballOut: rate(l.BALL_OUT, l.n), stay: rate(l.STAY, rest), stepUp: rate(l.STEP_UP, rest), giveGround: rate(l.GIVE_GROUND, rest), slide: rate(l.SLIDE, rest) };
}

export interface TimingShown {
  readonly meanSeconds: number | null;
  readonly under2: number | null;
  readonly over35: number | null;
  readonly firstSeconds: readonly (number | null)[];
  readonly secondSeconds: readonly (number | null)[];
  readonly gapSeconds: readonly (number | null)[];
  /** Aimed throws to the outlet, per 100 aimed throws, and their mean release. */
  readonly checkdownShare: number | null;
  readonly checkdownSeconds: number | null;
  readonly lap: LapRow;
  readonly blitzSacksPer100: number | null;
  readonly completionsPressured: number | null;
  readonly completionsClean: number | null;
  readonly interceptionsPressured: number | null;
  readonly interceptionsClean: number | null;
  readonly p2s: number | null;
  readonly pointsPerGame: number | null;
  readonly playsPerGame: number | null;
  readonly starters: StarterSpreads;
  /** The league's rows as the window step reads them. */
  readonly window: WindowShown;
}

export function timingShown(r: TimingRecord, l: GoldenLeague, term: TermDials): TimingShown {
  const fold = r.timing[l];
  const t = timingSums(fold.games);
  const all = t.groups.ALL;
  const mean = (x: TimingSums["first"]): (number | null)[] => x.map((b) => (b.n === 0 ? null : b.sum / b.n));
  const first = mean(t.first);
  const second = mean(t.second);
  return {
    meanSeconds: all.attempts === 0 ? null : all.release / all.attempts,
    under2: rate(all.under2, all.attempts),
    over35: rate(all.over35, all.attempts),
    firstSeconds: first,
    secondSeconds: second,
    gapSeconds: first.map((v, i) => gap(second[i]!, v)),
    checkdownShare: rate(all.checkdowns, all.aimed),
    checkdownSeconds: all.checkdowns === 0 ? null : all.checkdownRelease / all.checkdowns,
    lap: lapRow(r.lap[l]),
    blitzSacksPer100: rate(t.groups.BLITZ.sacks, t.groups.BLITZ.dropbacks),
    completionsPressured: rate(all.completionsPressured, all.aimedPressured),
    completionsClean: rate(all.completionsClean, all.aimed - all.aimedPressured),
    interceptionsPressured: rate(all.interceptionsPressured, all.aimedPressured),
    interceptionsClean: rate(all.interceptionsClean, all.aimed - all.aimedPressured),
    p2s: p2s(all),
    pointsPerGame: t.games === 0 ? null : t.points / t.games,
    playsPerGame: t.games === 0 ? null : t.plays / t.games,
    starters: starterSpreads(fold),
    window: windowShown(r as unknown as WindowRecord, l, term),
  };
}

export interface TimingArmShown {
  readonly league: Record<GoldenLeague, TimingShown>;
  readonly metrics: Record<GoldenLeague, Record<JudgmentMetric, Reading>>;
}

export interface DifferenceT {
  readonly arm: TimingArmId;
  readonly league: GoldenLeague;
  readonly seedSet: SeedSet;
  readonly metric: string;
  readonly difference: number | null;
  readonly se: number | null;
}

export interface TimingGrade {
  readonly format: typeof TIMING_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly fit: TimingFitRecord["kept"];
  readonly clauses: readonly TimingGradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, TimingArmShown>>;
  readonly differences: readonly DifferenceT[];
}

export interface TimingGradeInput {
  readonly records: TimingRecords;
  readonly term: TermDials;
  /** `reports/adr-089-window.json`'s arms. */
  readonly window: WindowArmsJson;
  readonly fit: TimingFitRecord;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

const LEAGUE_METRICS = ["pressuredShare", "p2s", "sacksPer100", "hitsPer100", "throwawaysPer100"] as const;

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
/** An arm-set's shown rows and judgment metrics, as the measures file holds them. */
export function timingArmShown(r: TimingRecord, term: TermDials): TimingArmShown {
  return {
    league: { flat: timingShown(r, "flat", term), gen: timingShown(r, "gen", term) },
    metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
  };
}

/** Throws, writing nothing, on a missing arm-set or a stream fault. */
function requireWhole(records: TimingRecords, ids: readonly TimingArmId[]): void {
  const missing = ids.flatMap((id) => SEED_SETS.map((s) => recordKeyT(id, s))).filter((k) => !records.has(k));
  if (missing.length > 0) throw new Error(`pocket --timing --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = ids.flatMap((id) => SEED_SETS.flatMap((s) => timingFaultsOf(recordKeyT(id, s), records.get(recordKeyT(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --timing --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
}

export function gradeTiming(x: TimingGradeInput): TimingGrade {
  requireWhole(x.records, TIMING_ARM_IDS);
  const replay = replayProblemsT(x.records, x.window, x.term);
  if (replay.length > 0) throw new Error(`pocket --timing --grade: refused: the replay check fails (R102; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRowsT(x.records);
  const arms = armsShown(x.records, x.term, TIMING_ARM_IDS);
  const differences = differencesOf(arms, TIMING_ARM_IDS);
  return {
    format: TIMING_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, fit: x.fit.kept,
    clauses: graded.clauses, misses: graded.misses, d6: graded.d6, splits: graded.splits, arms, differences,
  };
}

function armsShown(records: TimingRecords, term: TermDials, ids: readonly TimingArmId[]): Record<string, TimingArmShown> {
  const arms: Record<string, TimingArmShown> = {};
  for (const id of ids) for (const s of SEED_SETS) arms[recordKeyT(id, s)] = timingArmShown(records.get(recordKeyT(id, s))!, term);
  return arms;
}

function differencesOf(arms: Readonly<Record<string, TimingArmShown>>, ids: readonly TimingArmId[]): DifferenceT[] {
  const differences: DifferenceT[] = [];
  const push = (arm: TimingArmId, league: GoldenLeague, seedSet: SeedSet, metric: string, a: number | null, b: number | null, se: number | null): void =>
    void differences.push({ arm, league, seedSet, metric, difference: gap(a, b), se });
  const SHOWN_NUMBERS = ["meanSeconds", "under2", "over35", "checkdownShare", "checkdownSeconds", "blitzSacksPer100", "completionsPressured", "completionsClean", "interceptionsPressured", "interceptionsClean", "p2s", "pointsPerGame", "playsPerGame"] as const;
  for (const id of ids) {
    if (id === "X0") continue;
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKeyT(id, s)]!;
        const b = arms[recordKeyT("X0", s)]!;
        for (const m of JUDGMENT_METRICS) push(id, l, s, m, a.metrics[l][m].value, b.metrics[l][m].value, diffSE(a.metrics[l][m].se, b.metrics[l][m].se));
        for (const m of LEAGUE_METRICS) push(id, l, s, `ALL ${m}`, a.league[l].window.all[m].value, b.league[l].window.all[m].value, diffSE(a.league[l].window.all[m].se, b.league[l].window.all[m].se));
        for (const m of SHOWN_NUMBERS) push(id, l, s, m, a.league[l][m], b.league[l][m], null);
      }
    }
  }
  return differences;
}

// --- the second pass (M.37; AM-33) ---------------------------------------------------------------------------------------

export const TIMING_PASS2_MEASURES_FORMAT = "adr-089-timing-pass2-measures/v1";

export type TimingPass2ArmShown = TimingArmShown & {
  /** Dropbacks without a blitzer that end in a hurried throw, per 100 (shown, never graded). */
  readonly hurried: Record<GoldenLeague, number | null>;
  /** The same ending in the hurried pick's throwaway. */
  readonly hurriedAway: Record<GoldenLeague, number | null>;
};

export interface TimingPass2Grade extends Omit<TimingGrade, "format" | "arms"> {
  readonly format: typeof TIMING_PASS2_MEASURES_FORMAT;
  readonly arms: Readonly<Record<string, TimingPass2ArmShown>>;
}

export interface TimingPass2GradeInput extends TimingGradeInput {
  /** `reports/adr-089-timing.json`'s arms: X1 replays the first pass's X1. */
  readonly firstPass: Readonly<Record<string, unknown>>;
}

/** X1 plays as in the first pass: its rows must equal the first pass's, each seed set (R113). */
export function replayProblemsX1(records: TimingRecords, firstPass: Readonly<Record<string, unknown>>, term: TermDials): readonly string[] {
  const out: string[] = [];
  for (const s of SEED_SETS) {
    const theirs = firstPass[recordKeyT("X1", s)] as { readonly league?: Record<GoldenLeague, unknown>; readonly metrics?: Record<GoldenLeague, unknown> } | undefined;
    const r = records.get(recordKeyT("X1", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "the first pass's records hold no X1" : "X1 is not played"}`);
      continue;
    }
    const mine = timingArmShown(r, term);
    for (const l of LEAGUES) {
      if (canonicalise(sanitize(mine.league[l])) !== canonicalise(theirs.league?.[l])) out.push(`set ${String(s)} ${l}: X1's shown rows differ from the first pass's`);
      if (canonicalise(sanitize(mine.metrics[l])) !== canonicalise(theirs.metrics?.[l])) out.push(`set ${String(s)} ${l}: X1's judgment rows differ from the first pass's`);
    }
  }
  return out;
}

export const hurriedPer100 = (r: TimingRecord, l: GoldenLeague, key: "hurried" | "hurriedAway" = "hurried"): number | null => {
  const none = timingSums(r.timing[l].games).groups.NO_BLITZ;
  return rate(none[key], none.dropbacks);
};

/** The second pass's grade, pure: X5 on the same eight checks; X0 replays Z4 and X1 the first pass's X1. */
export function gradeTimingPass2(x: TimingPass2GradeInput): TimingPass2Grade {
  requireWhole(x.records, TIMING_PASS2_ARM_IDS);
  const replay = [...replayProblemsT(x.records, x.window, x.term), ...replayProblemsX1(x.records, x.firstPass, x.term)];
  if (replay.length > 0) throw new Error(`pocket --timing --pass 2 --grade: refused: the replay check fails (R113; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRowsT(x.records, TIMING_PASS2_NAMED_ARM);
  const shown = armsShown(x.records, x.term, TIMING_PASS2_ARM_IDS);
  const arms: Record<string, TimingPass2ArmShown> = {};
  for (const id of TIMING_PASS2_ARM_IDS) {
    for (const s of SEED_SETS) {
      const key = recordKeyT(id, s);
      const r = x.records.get(key)!;
      arms[key] = {
        ...shown[key]!,
        hurried: { flat: hurriedPer100(r, "flat"), gen: hurriedPer100(r, "gen") },
        hurriedAway: { flat: hurriedPer100(r, "flat", "hurriedAway"), gen: hurriedPer100(r, "gen", "hurriedAway") },
      };
    }
  }
  const differences = differencesOf(arms, TIMING_PASS2_ARM_IDS);
  for (const id of TIMING_PASS2_ARM_IDS) {
    if (id === "X0") continue;
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const [metric, key] of [["hurriedPer100", "hurried"], ["hurriedAwayPer100", "hurriedAway"]] as const) {
          differences.push({ arm: id, league: l, seedSet: s, metric, difference: gap(arms[recordKeyT(id, s)]![key][l], arms[recordKeyT("X0", s)]![key][l]), se: null });
        }
      }
    }
  }
  return {
    format: TIMING_PASS2_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, fit: x.fit.kept,
    clauses: graded.clauses, misses: graded.misses, d6: graded.d6, splits: graded.splits, arms, differences,
  };
}

// --- the report -----------------------------------------------------------------------------------------------------------

export function renderTimingReport(g: TimingGrade | TimingPass2Grade): string {
  const second = g.format === TIMING_PASS2_MEASURES_FORMAT;
  const ids: readonly TimingArmId[] = second ? TIMING_PASS2_ARM_IDS : TIMING_ARM_IDS;
  const out: string[] = [second ? "# ADR-089 the passer's timing step, second pass: the narrowed hurry" : "# ADR-089 the passer's timing step", ""];
  const arms = second ? "X0 (pocket-1.s9w), X1 (part 1), X4 (the narrowed hurry), X5 (part 1 and the narrowed hurry, graded)" : "X0 (pocket-1.s9w), X1 (part 1), X2 (part 2), X3 (both, graded)";
  out.push(`Amendments ${g.amendments} (${second ? "AM-33" : "AM-32"}); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms ${arms}. Route times (the fit's play ${String(g.fit.k)}): ${Object.entries(g.fit.readySeconds).map(([c, v]) => `${c} ${String(v)}`).join(", ")} s. Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed} **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)", "", `Pressure is the new count. The real figures (R97, R103) are beside their rows; P2S is beside the real ${String(REAL_P2S)}, never graded as a level (R49). The starters' spreads are the standard deviation across each team's passer with the most dropbacks, each throw against its air-yard bin's mean, sampling noise taken out by moments.`);
  const cols = `| measure | ${ids.join(" | ")} |`;
  const rule = `|---|${ids.map(() => "---:").join("|")}|`;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: TimingArmId): TimingShown => g.arms[recordKeyT(id, s)]!.league[l];
      const row = (label: string, f: (a: TimingShown) => string): void => void out.push(`| ${label} | ${ids.map((id) => f(at(id))).join(" | ")} |`);
      const r = TIMING_REAL;
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      row("mean time to throw, s", (a) => num(a.meanSeconds, 3));
      row("released under 2.0 s, %", (a) => num(a.under2));
      row("released at 3.5 s or later, %", (a) => num(a.over35));
      AIR_BINS.forEach((b, i) => {
        row(`first read ${b.label}, s (real ${String(R97_FIRST[i])})`, (a) => num(a.firstSeconds[i], 3));
        row(`second read ${b.label}, s (real ${String(R97_SECOND[i])})`, (a) => num(a.secondSeconds[i], 3));
        row(`read gap ${b.label}, s (real ${(R97_SECOND[i]! - R97_FIRST[i]!).toFixed(3)})`, (a) => num(a.gapSeconds[i], 3));
      });
      row(`checkdowns per 100 aimed (real ${String(r.checkdownShare)})`, (a) => num(a.checkdownShare));
      row(`checkdown time, s (real ${String(r.checkdownSeconds)})`, (a) => num(a.checkdownSeconds, 3));
      row("blocked man in his lap, frames", (a) => String(a.lap.n));
      row(`lap: ball out, % (real ${String(r.lapBallOut)})`, (a) => num(a.lap.ballOut));
      row(`lap, of the rest: stay, % (real ${String(r.lapStay)})`, (a) => num(a.lap.stay));
      row(`lap, of the rest: step up, % (real ${String(r.lapStepUp)})`, (a) => num(a.lap.stepUp));
      row(`lap, of the rest: give ground, % (real ${String(r.lapGiveGround)})`, (a) => num(a.lap.giveGround));
      row(`lap, of the rest: slide, % (real ${String(r.lapSlide)})`, (a) => num(a.lap.slide));
      row(`sacks per 100 with a blitzer (real ${String(r.blitzSacksPer100)})`, (a) => num(a.blitzSacksPer100));
      row(`completions per 100 aimed, pressured (real ${String(r.completionsPressured)})`, (a) => num(a.completionsPressured));
      row(`completions per 100 aimed, clean (real ${String(r.completionsClean)})`, (a) => num(a.completionsClean));
      row(`interceptions per 100 aimed, pressured (real ${String(r.interceptionsPressured)})`, (a) => num(a.interceptionsPressured));
      row(`interceptions per 100 aimed, clean (real ${String(r.interceptionsClean)})`, (a) => num(a.interceptionsClean));
      row(`P2S % (real ${String(REAL_P2S)}, never graded)`, (a) => num(a.p2s));
      if (second) {
        const hurried = ids.map((id) => num((g.arms[recordKeyT(id, s)] as TimingPass2ArmShown).hurried[l]));
        out.push(`| hurried throws per 100 dropbacks without a blitzer (real about ${String(r.hurriedPer100)}) | ${hurried.join(" | ")} |`);
        const away = ids.map((id) => num((g.arms[recordKeyT(id, s)] as TimingPass2ArmShown).hurriedAway[l]));
        out.push(`| hurried picks that throw it away, per 100 dropbacks without a blitzer | ${away.join(" | ")} |`);
      }
      row("points a game", (a) => num(a.pointsPerGame));
      row("plays a game", (a) => num(a.playsPerGame));
      row("pressured %", (a) => num(a.window.all.pressuredShare.value));
      row("sacks per 100 dropbacks", (a) => num(a.window.all.sacksPer100.value));
      row("hits per 100 dropbacks", (a) => num(a.window.all.hitsPer100.value));
      row("throwaways per 100 dropbacks", (a) => num(a.window.all.throwawaysPer100.value));
      if (l === "gen") {
        row("starters", (a) => String(a.starters.starters));
        row(`first-read time spread among starters, s (real ${String(r.firstSpread)})`, (a) => num(a.starters.first, 3));
        row(`read gap spread among starters, s (real ${String(r.gapSpread)})`, (a) => num(a.starters.gap, 3));
      }
    }
  }
  out.push("", `Each of ${ids.slice(1).join(", ")} against X0 on every league and seed set is in the measures file (\`differences\`).`, "");
  return out.join("\n");
}
