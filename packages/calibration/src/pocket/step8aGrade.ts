/**
 * ADR-089 STEP 8a: THE GRADE (M.20 R61 to R63; AM-28 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --step 8a --grade
 *
 * It reads the eight cached arm-sets and writes `reports/adr-089-step8a.md` and `.json` once: the two structural proofs
 * from the folds, `s8a.off` from R-1's recorded evidence (`namedPins.ts`), the three Q1/Q3 clauses on U3, and the shown
 * rows. It writes nothing while an arm-set is missing, a stream check holds a fault or U0's judgment rows differ from the
 * judgment's Q1.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentFaultsOf, judgmentMetrics, JUDGMENT_METRICS, type JudgmentMetric, type Reading } from "./judgmentGrade.js";
import type { JudgmentRecord } from "./judgmentRun.js";
import { BOOTSTRAP_RESAMPLES, clusteredBootstrapSE, ratioOf } from "./m5Mirror.js";
import { M9_ROWS, M9_WINDOWS, type M9Row, type M9Window, type WindowCounts } from "./m9Situation.js";
import type { ReportRow } from "./report.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { STEP8A_ARM_IDS, type Step8aArmId } from "./step8aArms.js";
import { COMPARATOR_WINDOWS, type ComparatorCounts, type ComparatorWindow, type DistanceCounts, type FirstAndGoal, type FlagCounts, type HuddleCounts, type Step8aFold } from "./step8aFold.js";
import type { Step8aRecord } from "./step8aRun.js";

export const STEP8A_MEASURES_FORMAT = "adr-089-step8a-measures/v1";
export const STEP8A_RNG_LABEL = "adr-089:s8a";
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];

export const recordKey8a = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;

/** The graded clauses, each M9's row with its unit's scale (rates in points). */
export const Q1Q3_CLAUSES = Object.freeze([
  Object.freeze({ id: "s8a.q1q3", row: "throwaway_rate", scale: 100, unit: "points" }),
  Object.freeze({ id: "s8a.q1q3.passRate", row: "pass_rate", scale: 100, unit: "points" }),
  Object.freeze({ id: "s8a.q1q3.timeToThrow", row: "time_to_throw", scale: 1, unit: "s" }),
] as const);

export interface Gap {
  readonly window: number | null;
  readonly rest: number | null;
  /** Q1Q3_END less REST, in the clause's unit. */
  readonly gap: number | null;
  /** The paired game-clustered bootstrap SE of the gap. */
  readonly se: number | null;
}

/** A row's Q1Q3_END less REST, with both windows resampled from the same games. */
export function gapOf(games: readonly Record<M9Window, WindowCounts>[], row: M9Row, scale: number, label: string): Gap {
  const of = M9_ROWS[row];
  const a = games.map((g) => of(g.Q1Q3_END));
  const b = games.map((g) => of(g.REST));
  const den = (xs: readonly { readonly den: number }[]): number => xs.reduce((s, x) => s + x.den, 0);
  if (den(a) === 0 || den(b) === 0) return { window: null, rest: null, gap: null, se: null };
  const window = scale * ratioOf(a);
  const rest = scale * ratioOf(b);
  const rng = createRng(STEP8A_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    let an = 0;
    let ad = 0;
    let bn = 0;
    let bd = 0;
    for (let i = 0; i < games.length; i += 1) {
      const j = Math.floor(rng.next() * games.length);
      an += a[j]!.num;
      ad += a[j]!.den;
      bn += b[j]!.num;
      bd += b[j]!.den;
    }
    values.push(scale * ((ad === 0 ? 0 : an / ad) - (bd === 0 ? 0 : bn / bd)));
  }
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const se = Math.sqrt(values.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (values.length - 1));
  return { window, rest, gap: window - rest, se };
}

export interface GradedClause {
  readonly id: string;
  readonly kind: "structural" | "graded";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: Step6Verdict | "NOT SCORABLE";
}

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));

export type Step8aRecords = ReadonlyMap<string, Step8aRecord>;

const foldOf = (records: Step8aRecords, id: Step8aArmId, s: SeedSet, l: GoldenLeague): Step8aFold => {
  const r = records.get(recordKey8a(id, s));
  if (r === undefined) throw new Error(`pocket --step 8a --grade: ${recordKey8a(id, s)} is not played`);
  return r.s8a[l];
};

/** Whether the flag holds on one arm-set's league: every snap carries it and it is the halves' rule. */
export const flagViolations = (f: FlagCounts): number => f.offHalvesRule + (f.snaps - f.carried) + f.noClock;

/** The two structural proofs, over the arms and every league and seed set. */
export function structuralClauses(records: Step8aRecords): readonly GradedClause[] {
  const flag: string[] = [];
  let flagBad = 0;
  for (const id of ["U1", "U3"] as const) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const f = foldOf(records, id, s, l).flag;
        flagBad += flagViolations(f);
        flag.push(`${id} ${l} set ${String(s)}: ${String(f.snaps)} snaps, ${String(f.carried)} carry the flag, up on ${String(f.up)}; outside a half's last two minutes ${String(f.upOutsideHalves)}; differing from the halves' rule ${String(f.offHalvesRule)}`);
      }
    }
  }
  const distance: string[] = [];
  let distanceBad = 0;
  for (const id of ["U2", "U3"] as const) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const d = foldOf(records, id, s, l).distance;
        distanceBad += d.above;
        distance.push(`${id} ${l} set ${String(s)}: ${String(d.above)} of ${String(d.snaps)} snaps above the yards to the goal line; ${String(d.interceptions)} interceptions, ${String(d.inside10)} returned inside the 10${d.firstAbove.length === 0 ? "" : `; first: ${d.firstAbove.join("; ")}`}`);
      }
    }
  }
  return [
    { id: "s8a.flag", kind: "structural", filed: "no two-minute flag outside a half's last two minutes (U1, U3)", values: flag, verdict: flagBad === 0 ? "PASS" : "FAIL" },
    { id: "s8a.distance", kind: "structural", filed: "no distance above the yards to the goal line (U2, U3)", values: distance, verdict: distanceBad === 0 ? "PASS" : "FAIL" },
  ];
}

export interface OffRecord {
  readonly measuredAt: string;
  readonly r1Sha256: string;
  readonly legacyCallers: readonly string[];
  readonly builds: readonly string[];
}

export function offClause(off: OffRecord): GradedClause {
  return {
    id: "s8a.off",
    kind: "structural",
    filed: "every caller's stream byte-identical under legacy and every named build",
    values: [`R-1 at ${off.measuredAt} (sha256 ${off.r1Sha256}): legacy ${off.legacyCallers.join(", ")} equal the step-0 golden pins and ${off.builds.join(", ")} equal their recorded pins, both leagues`],
    verdict: "PASS",
  };
}

export interface GradeOfQ1Q3 {
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

export function q1q3Clauses(records: Step8aRecords, tolerances: Readonly<Record<string, number>>): GradeOfQ1Q3 {
  const clauses: GradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const c of Q1Q3_CLAUSES) {
    const tol = tolerances[c.id];
    if (tol === undefined) throw new Error(`pocket --step 8a --grade: ${c.id}'s tolerance is not filed`);
    const gap = (id: Step8aArmId, s: SeedSet, l: GoldenLeague): Gap => gapOf(foldOf(records, id, s, l).games, c.row, c.scale, `${c.id}/${id}/${l}/set${String(s)}`);
    const line = (id: Step8aArmId, s: SeedSet, l: GoldenLeague): string => {
      const g = gap(id, s, l);
      return `${l} set ${String(s)}: ${id} Q1Q3_END ${num(g.window, 3)} against REST ${num(g.rest, 3)}, gap ${num(g.gap, 3)} ${c.unit} (SE ${num(g.se, 3)})`;
    };
    const values = SEED_SETS.flatMap((s) => LEAGUES.flatMap((l) => [line("U3", s, l), line("U0", s, l)]));
    const passes = (s: SeedSet): boolean | undefined => {
      const g = gap("U3", s, "gen").gap;
      return g === null ? undefined : Math.abs(g) <= tol;
    };
    const p1 = passes(1);
    const verdict: GradedClause["verdict"] = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    const move = (l: GoldenLeague): number | null => {
      const u3 = gap("U3", 1, l).gap;
      const u0 = gap("U0", 1, l).gap;
      return u3 === null || u0 === null ? null : u3 - u0;
    };
    const flat = move("flat");
    const gen = move("gen");
    values.push(`U3's gap less U0's, seed set 1: flat ${num(flat, 3)}, gen ${num(gen, 3)}`);
    if (flat !== null && gen !== null && flat !== 0 && gen !== 0 && Math.sign(flat) !== Math.sign(gen)) {
      d6.push(`${c.id}: flat's gap moves ${num(flat, 3)} against gen's ${num(gen, 3)}, each against U0 (D6; sent to the owner, the verdict stands)`);
      values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
    }
    const filed = `|Q1Q3_END - REST| at most ${String(tol)} ${c.unit}, gen set 1 (set 2 beside)`;
    if (verdict !== "NOT SCORABLE" && isFail(verdict)) misses.push(`${c.id}: gen set 1 gap ${num(gap("U3", 1, "gen").gap, 3)} against ${filed}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${c.id}: gen set 2 gap ${num(gap("U3", 2, "gen").gap, 3)} lies outside ${String(tol)}`);
    clauses.push({ id: c.id, kind: "graded", filed, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

/** The streams' faults: step 7's proofs on every arm-set, U0 carrying a flag and U2 not showing the per-quarter one. */
export function step8aFaultsOf(name: string, id: Step8aArmId, r: Step8aRecord): readonly string[] {
  const out = [...judgmentFaultsOf(name, r as unknown as JudgmentRecord)];
  for (const l of LEAGUES) {
    const f = r.s8a[l].flag;
    if (id === "U0" && f.carried > 0) out.push(`${name} ${l}: U0 carries twoMinute on ${String(f.carried)} snap(s)`);
    if (id === "U2" && (f.offQuarterRule > 0 || f.carried !== f.snaps)) out.push(`${name} ${l}: U2's flag differs from the per-quarter rule on ${String(f.offQuarterRule)} snap(s), ${String(f.snaps - f.carried)} without it`);
  }
  return out;
}

/** The judgment's Q1 rows as `reports/adr-089-judgment.json` holds them, by `Q1.set<n>`. */
export type JudgmentArmsJson = Readonly<Record<string, { readonly metrics: Record<GoldenLeague, unknown>; readonly causes: Record<GoldenLeague, unknown> }>>;

export function replayProblems(records: Step8aRecords, q1: JudgmentArmsJson): readonly string[] {
  const out: string[] = [];
  for (const s of SEED_SETS) {
    const theirs = q1[`Q1.set${String(s)}`];
    const r = records.get(recordKey8a("U0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "the judgment's records hold no Q1" : "U0 is not played"}`);
      continue;
    }
    for (const l of LEAGUES) {
      if (canonicalise(sanitize(judgmentMetrics(r.judgment[l]))) !== canonicalise(theirs.metrics[l])) out.push(`set ${String(s)} ${l}: U0's judgment rows differ from Q1's`);
      if (canonicalise(sanitize(r.judgment[l].causes)) !== canonicalise(theirs.causes[l])) out.push(`set ${String(s)} ${l}: U0's throwaway causes differ from Q1's`);
    }
  }
  return out;
}

// --- the shown rows ---------------------------------------------------------------------------------------------------

export interface Value {
  readonly value: number | null;
  readonly se: number | null;
  readonly n: number;
}

export interface WindowShown {
  readonly snaps: number;
  readonly snapsPerTeamGame: number;
  readonly passRate: Value;
  readonly throwawayRate: Value;
  readonly timeToThrow: Value;
  readonly huddle: HuddleCounts;
}

export interface PlayShown {
  readonly games: number;
  readonly playsPerTeamGame: number;
  readonly dropbacksPerTeamGame: number;
  readonly passRate: number | null;
  readonly pointsPerGame: number;
  readonly windows: Readonly<Record<M9Window, WindowShown>>;
  readonly comparator: Readonly<Record<ComparatorWindow, { readonly registry: Value; readonly newCount: Value }>>;
  readonly flag: FlagCounts;
  readonly distance: DistanceCounts;
  readonly firstAndGoal: FirstAndGoal;
}

export interface Step8aShown {
  readonly play: Record<GoldenLeague, PlayShown>;
  readonly metrics: Record<GoldenLeague, Record<JudgmentMetric, Reading>>;
  readonly causes: Record<GoldenLeague, Readonly<Record<string, number>>>;
  readonly timeToThrow: unknown;
  readonly rows: readonly ReportRow[];
}

const rowValue = (games: Step8aFold["games"], w: M9Window, row: M9Row, scale: number, label: string): Value => {
  const ratios = games.map((g) => M9_ROWS[row](g[w]));
  const n = ratios.reduce((s, r) => s + r.den, 0);
  return n === 0 ? { value: null, se: null, n } : { value: scale * ratioOf(ratios), se: scale * clusteredBootstrapSE(ratios, STEP8A_RNG_LABEL, label), n };
};

export function playShown(fold: Step8aFold, label: string): PlayShown {
  const games = fold.games.length;
  const sum = (f: (c: WindowCounts) => number): number => fold.games.reduce((s, g) => s + M9_WINDOWS.reduce((t, w) => t + f(g[w]), 0), 0);
  const snaps = sum((c) => c.snaps);
  const dropbacks = sum((c) => c.dropbacks);
  const windows = Object.fromEntries(
    M9_WINDOWS.map((w) => {
      const n = fold.games.reduce((s, g) => s + g[w].snaps, 0);
      return [w, {
        snaps: n,
        snapsPerTeamGame: games === 0 ? 0 : n / (2 * games),
        passRate: rowValue(fold.games, w, "pass_rate", 100, `${label}/pass_rate/${w}`),
        throwawayRate: rowValue(fold.games, w, "throwaway_rate", 100, `${label}/throwaway_rate/${w}`),
        timeToThrow: rowValue(fold.games, w, "time_to_throw", 1, `${label}/time_to_throw/${w}`),
        huddle: fold.huddle[w],
      }];
    }),
  ) as Record<M9Window, WindowShown>;
  const comparator = Object.fromEntries(
    COMPARATOR_WINDOWS.map((w) => {
      const of = (k: (c: ComparatorCounts) => { num: number; den: number }, tag: string): Value => {
        const ratios = fold.comparator.map((g) => k(g[w]));
        const n = ratios.reduce((s, r) => s + r.den, 0);
        return n === 0 ? { value: null, se: null, n } : { value: 100 * ratioOf(ratios), se: 100 * clusteredBootstrapSE(ratios, STEP8A_RNG_LABEL, `${label}/comparator/${tag}/${w}`), n };
      };
      return [w, { registry: of((c) => ({ num: c.pressuredThrowaways, den: c.pressured }), "registry"), newCount: of((c) => ({ num: c.newPressuredThrowaways, den: c.newPressured }), "new") }];
    }),
  ) as PlayShown["comparator"];
  return {
    games,
    playsPerTeamGame: games === 0 ? 0 : snaps / (2 * games),
    dropbacksPerTeamGame: games === 0 ? 0 : dropbacks / (2 * games),
    passRate: snaps === 0 ? null : (100 * dropbacks) / snaps,
    pointsPerGame: games === 0 ? 0 : fold.points / games,
    windows,
    comparator,
    flag: fold.flag,
    distance: fold.distance,
    firstAndGoal: fold.firstAndGoal,
  };
}

export const AGAINST_U0 = Object.freeze(["U1", "U2", "U3"] as const);

export interface Difference {
  readonly arm: Step8aArmId;
  readonly league: GoldenLeague;
  readonly seedSet: SeedSet;
  readonly metric: string;
  readonly difference: number | null;
  readonly se: number | null;
}

/** The play mix's numbers, each as a flat list so a difference against U0 can be taken. No SE: they are counts over games. */
export function mixNumbers(p: PlayShown): Readonly<Record<string, number | null>> {
  const out: Record<string, number | null> = {
    "plays per team-game": p.playsPerTeamGame,
    "dropbacks per team-game": p.dropbacksPerTeamGame,
    "pass rate %": p.passRate,
    "points per game": p.pointsPerGame,
    "first-and-goal snaps per game": p.games === 0 ? null : p.firstAndGoal.snaps / p.games,
    "first-and-goal mean distance": p.firstAndGoal.snaps === 0 ? null : p.firstAndGoal.distanceSum / p.firstAndGoal.snaps,
  };
  for (const w of M9_WINDOWS) {
    out[`${w} snaps per team-game`] = p.windows[w].snapsPerTeamGame;
    out[`${w} huddle seconds per team-game`] = p.games === 0 ? null : p.windows[w].huddle.seconds / (2 * p.games);
  }
  return out;
}

export interface Step8aGrade {
  readonly format: typeof STEP8A_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly tolerances: Readonly<Record<string, number>>;
  readonly off: OffRecord;
  readonly clauses: readonly GradedClause[];
  /** Each graded miss, by name. */
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, Step8aShown>>;
  readonly differences: readonly Difference[];
}

export interface Step8aGradeInput {
  readonly records: Step8aRecords;
  readonly tolerances: Readonly<Record<string, number>>;
  readonly off: OffRecord;
  /** `reports/adr-089-judgment.json`'s arms. */
  readonly q1: JudgmentArmsJson;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
export function gradeStep8a(x: Step8aGradeInput): Step8aGrade {
  const missing = STEP8A_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKey8a(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --step 8a --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = STEP8A_ARM_IDS.flatMap((id) => SEED_SETS.flatMap((s) => step8aFaultsOf(recordKey8a(id, s), id, x.records.get(recordKey8a(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --step 8a --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const replay = replayProblems(x.records, x.q1);
  if (replay.length > 0) throw new Error(`pocket --step 8a --grade: refused: the replay check fails (R62; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = q1q3Clauses(x.records, x.tolerances);
  const clauses = [...structuralClauses(x.records), offClause(x.off), ...graded.clauses];
  const misses = [...clauses.filter((c) => c.kind === "structural" && c.verdict === "FAIL").map((c) => `${c.id}: ${c.filed}`), ...graded.misses];
  const arms: Record<string, Step8aShown> = {};
  for (const id of STEP8A_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = x.records.get(recordKey8a(id, s))!;
      arms[recordKey8a(id, s)] = {
        play: { flat: playShown(r.s8a.flat, `${id}/flat/set${String(s)}`), gen: playShown(r.s8a.gen, `${id}/gen/set${String(s)}`) },
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
        causes: { flat: r.judgment.flat.causes, gen: r.judgment.gen.causes },
        timeToThrow: r.report.timeToThrow,
        rows: r.report.rows,
      };
    }
  }
  const differences: Difference[] = [];
  for (const id of AGAINST_U0) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKey8a(id, s)]!;
        const b = arms[recordKey8a("U0", s)]!;
        for (const metric of JUDGMENT_METRICS) {
          const av = a.metrics[l][metric];
          const bv = b.metrics[l][metric];
          differences.push({ arm: id, league: l, seedSet: s, metric, difference: av.value === null || bv.value === null ? null : av.value - bv.value, se: diffSE(av.se, bv.se) });
        }
        const am = mixNumbers(a.play[l]);
        const bm = mixNumbers(b.play[l]);
        for (const metric of Object.keys(am)) differences.push({ arm: id, league: l, seedSet: s, metric, difference: am[metric] === null || bm[metric] === null || am[metric] === undefined || bm[metric] === undefined ? null : am[metric]! - bm[metric]!, se: null });
      }
    }
  }
  return {
    format: STEP8A_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, tolerances: x.tolerances, off: x.off,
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

const val = (v: Value, dp = 2): string => `${num(v.value, dp)} (${num(v.se, dp)})`;

export function renderStep8aReport(g: Step8aGrade): string {
  const out: string[] = ["# ADR-089 step 8a: the two situation fixes", ""];
  out.push(`Amendments ${g.amendments} (AM-28); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms U0 (pocket-1.s7j), U1 (two-minute fix), U2 (goal-to-go fix), U3 (both). Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed}. **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded). Standard errors in brackets.");
  const cols = `| measure | ${STEP8A_ARM_IDS.join(" | ")} |`;
  const rule = `|---|${STEP8A_ARM_IDS.map(() => "---:").join("|")}|`;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: Step8aArmId): Step8aShown => g.arms[recordKey8a(id, s)]!;
      const row = (label: string, f: (a: Step8aShown) => string): void => void out.push(`| ${label} | ${STEP8A_ARM_IDS.map((id) => f(at(id))).join(" | ")} |`);
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      for (const label of Object.keys(mixNumbers(at("U0").play[l]))) row(label, (a) => num(mixNumbers(a.play[l])[label]));
      for (const w of M9_WINDOWS) {
        row(`${w} pass rate %`, (a) => val(a.play[l].windows[w].passRate));
        row(`${w} throwaways per dropback %`, (a) => val(a.play[l].windows[w].throwawayRate));
        row(`${w} time to throw, s`, (a) => val(a.play[l].windows[w].timeToThrow, 3));
        row(`${w} snaps`, (a) => String(a.play[l].windows[w].snaps));
        row(`${w} huddle seconds (gaps: 0 / 32 / two-minute / other)`, (a) => {
          const h = a.play[l].windows[w].huddle;
          return `${String(h.seconds)} (${String(h.zero)} / ${String(h.huddle)} / ${String(h.twoMinuteHuddle)} / ${String(h.other)})`;
        });
      }
      for (const w of COMPARATOR_WINDOWS) {
        row(`situation_q1q3_last_two ${w} (registry; real 8.94 / 8.51)`, (a) => val(a.play[l].comparator[w].registry));
        row(`the same ${w}, new count`, (a) => val(a.play[l].comparator[w].newCount));
      }
      row("first-and-goal snaps: distance below / equal / above yards to goal", (a) => {
        const f = a.play[l].firstAndGoal;
        return `${String(f.snaps)}: ${String(f.below)} / ${String(f.equal)} / ${String(f.above)}`;
      });
      row("snaps above the yards to goal", (a) => String(a.play[l].distance.above));
      row("interceptions returned inside the 10 (their distances)", (a) => `${String(a.play[l].distance.inside10)}${a.play[l].distance.inside10Distances.length === 0 ? "" : ` (${a.play[l].distance.inside10Distances.join(", ")})`}`);
      row("snaps with the flag up (outside a half's last two minutes)", (a) => (a.play[l].flag.carried === 0 ? "not published" : `${String(a.play[l].flag.up)} (${String(a.play[l].flag.upOutsideHalves)})`));
    }
  }
  out.push("", "## The judgment's pocket rows, U3 against U0 (difference, SE)", "", "| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |", "|---|---:|---:|---:|---:|");
  for (const [metric, label] of POCKET_COLUMNS) {
    const cells = LEAGUES.flatMap((l) =>
      SEED_SETS.map((s) => {
        const u3 = g.arms[recordKey8a("U3", s)]!.metrics[l][metric];
        const u0 = g.arms[recordKey8a("U0", s)]!.metrics[l][metric];
        const d = g.differences.find((x) => x.arm === "U3" && x.league === l && x.seedSet === s && x.metric === metric)!;
        return `${num(u3.value)} against ${num(u0.value)}: ${num(d.difference)}${d.se === null ? "" : ` (${num(d.se)})`}`;
      }),
    );
    out.push(`| ${label} | ${cells.join(" | ")} |`);
  }
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const u0 = new Map(g.arms[recordKey8a("U0", s)]!.rows.map((r) => [r.id, r]));
      const u3 = new Map(g.arms[recordKey8a("U3", s)]!.rows.map((r) => [r.id, r]));
      out.push("", `### Every acceptance row, ${l}, seed set ${String(s)}`, "", "| row | U0 | U3 |", "|---|---:|---:|");
      for (const [id, r] of u0) out.push(`| ${id} | ${num(r.values[l], r.dp ?? 2)} | ${num(u3.get(id)?.values[l] ?? null, r.dp ?? 2)} |`);
    }
  }
  out.push("", "Each of U1, U2 and U3 against U0 on every league and seed set is in the measures file (`differences`).", "");
  return out.join("\n");
}
