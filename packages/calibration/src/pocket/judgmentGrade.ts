/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT: THE GRADE (R51, R52; AM-27 `rule.predictions`, `rule.verdicts`, `rule.shown`).
 *
 *   pocket -- --judgment --grade
 *
 * It reads the eighteen cached arm-sets, grades the nine predictions, prints the shown rows and writes
 * `reports/adr-089-judgment.md` and `.json` once. It writes nothing while a stream check of any arm holds a fault, while an
 * arm-set is missing or while the fitted play does not equal Q1's own.
 */
import { trueBinomialSpread, SEASON_SPREAD_MIN_DROPBACKS } from "../metrics/pocketReal.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { JudgmentArmId } from "./judgmentArms.js";
import { JUDGMENT_ARM_IDS } from "./judgmentArms.js";
import type { JudgmentFold, QbTally } from "./judgmentFold.js";
import type { JudgmentFitRecord, JudgmentRecord } from "./judgmentRun.js";
import type { ReportRow } from "./report.js";
import { s6Rows } from "./s6Rows.js";
import { S6_PROOF_IDS } from "./s6Checks.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { S7_PROOF_IDS, step7RowsOf } from "./s7Checks.js";
import { unpackS2Folds } from "./step2.js";

export const JUDGMENT_MEASURES_FORMAT = "adr-089-judgment-measures/v1";
export type League = "flat" | "gen";
const LEAGUES: readonly League[] = ["flat", "gen"];

export interface Reading {
  readonly value: number | null;
  readonly se: number | null;
  readonly n: number;
}

const share = (k: number, n: number, scale = 100): Reading => {
  if (n <= 0) return { value: null, se: null, n };
  const p = k / n;
  return { value: scale * p, se: scale * Math.sqrt(Math.max(0, p * (1 - p)) / n), n };
};

/** The quarterback-seasons the spreads read: 300 or more dropbacks, as `acc.qbSpread`'s reader takes them. */
export function qbSeasonsOf(fold: JudgmentFold): readonly QbTally[] {
  return Object.keys(fold.byQb)
    .sort()
    .map((id) => fold.byQb[id]!)
    .filter((t) => t.dropbacks >= SEASON_SPREAD_MIN_DROPBACKS);
}

const spread = (units: readonly { readonly k: number; readonly n: number }[]): Reading => {
  const v = trueBinomialSpread(units);
  return { value: v === null ? null : 100 * v, se: null, n: units.filter((u) => u.n > 0).length };
};

/**
 * The link between the two habits across quarterback-seasons (AM-27 `readers.link`): the correlation of the sacked and
 * thrown-away rates over pressured dropbacks with the sampling noise taken out; the two are outcomes of the same
 * dropbacks, so their noises run against each other and the mean p x q / n is added back to the covariance.
 */
export function habitLink(units: readonly { readonly sacks: number; readonly throwaways: number; readonly n: number }[]): number | null {
  const kept = units.filter((u) => u.n > 0);
  if (kept.length < 2) return null;
  const sackRates = kept.map((u) => u.sacks / u.n);
  const throwRates = kept.map((u) => u.throwaways / u.n);
  const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const ms = mean(sackRates);
  const mt = mean(throwRates);
  const cov = sackRates.reduce((a, s, i) => a + (s - ms) * (throwRates[i]! - mt), 0) / (kept.length - 1);
  const total = kept.reduce((a, u) => a + u.n, 0);
  const ps = kept.reduce((a, u) => a + u.sacks, 0) / total;
  const pt = kept.reduce((a, u) => a + u.throwaways, 0) / total;
  const noise = mean(kept.map((u) => (ps * pt) / u.n));
  const vs = trueBinomialSpread(kept.map((u) => ({ k: u.sacks, n: u.n })));
  const vt = trueBinomialSpread(kept.map((u) => ({ k: u.throwaways, n: u.n })));
  if (vs === null || vt === null || vs <= 0 || vt <= 0) return null;
  return (cov + noise) / (vs * vt);
}

export const JUDGMENT_METRICS = Object.freeze([
  "thrownPerPressured", "throwawaysPer100", "throwawaysPer100Clean", "sackedPerPressured", "sacksPer100", "intPerAttempt", "spreadSacked", "spreadThrown",
  "sackShareOfSackOrThrow", "pressuredShare", "scrambledPerPressured", "habitLink", "horizonSacksPer100", "completionPct",
] as const);
export type JudgmentMetric = (typeof JUDGMENT_METRICS)[number];

export function judgmentMetrics(fold: JudgmentFold): Record<JudgmentMetric, Reading> {
  const t = fold.total;
  const qbs = qbSeasonsOf(fold);
  const link = habitLink(qbs.map((q) => ({ sacks: q.pressuredSacks, throwaways: q.pressuredThrowaways, n: q.pressured })));
  return {
    thrownPerPressured: share(t.pressuredThrowaways, t.pressured),
    throwawaysPer100: share(t.throwaways, t.dropbacks),
    throwawaysPer100Clean: share(t.throwaways - t.pressuredThrowaways, t.dropbacks - t.pressured),
    sackedPerPressured: share(t.pressuredSacks, t.pressured),
    sacksPer100: share(t.sacks, t.dropbacks),
    intPerAttempt: share(t.interceptions, t.attempts),
    spreadSacked: spread(qbs.map((q) => ({ k: q.pressuredSacks, n: q.pressured }))),
    spreadThrown: spread(qbs.map((q) => ({ k: q.pressuredThrowaways, n: q.pressured }))),
    sackShareOfSackOrThrow: share(t.pressuredSacks, t.pressuredSacks + t.pressuredThrowaways),
    pressuredShare: share(t.pressured, t.dropbacks),
    scrambledPerPressured: share(t.pressuredScrambles, t.pressured),
    habitLink: { value: link, se: null, n: qbs.length },
    horizonSacksPer100: share(t.horizonSacks, t.dropbacks),
    completionPct: share(t.completions, t.attempts),
  };
}

// --- the predictions -----------------------------------------------------------------------------------------------

export interface Prediction {
  readonly id: string;
  readonly what: string;
  readonly metric: JudgmentMetric;
  readonly arm: JudgmentArmId;
  readonly against: JudgmentArmId | null;
  readonly gradedSet: SeedSet;
  readonly besideSet: SeedSet | null;
  readonly leagues: readonly League[];
  readonly lo: number | null;
  readonly hi: number | null;
  readonly atLeastLower: number | null;
  readonly atLeastHigher: number | null;
  readonly rule: "BAND" | "LOWER_BY" | "HIGHER_BY" | "NOT_ABOVE_2SE" | "ABOVE_2SE";
}

export type JudgmentVerdict = Step6Verdict | "NOT SCORABLE";

export interface GradedPrediction {
  readonly id: string;
  readonly league: League;
  readonly what: string;
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: JudgmentVerdict;
}

export type JudgmentRecords = ReadonlyMap<string, JudgmentRecord>;
export const recordKey = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;

const num = (v: number | null, dp = 2): string => (v === null ? "n/a" : v.toFixed(dp));

function filedText(p: Prediction): string {
  switch (p.rule) {
    case "BAND":
      return p.lo === null ? `at most ${String(p.hi)}` : `${String(p.lo)} to ${String(p.hi)}`;
    case "LOWER_BY":
      return `${p.arm} at least ${String(p.atLeastLower)} points lower than ${String(p.against)}`;
    case "HIGHER_BY":
      return `${p.arm} at least ${String(p.atLeastHigher)} points higher than ${String(p.against)}`;
    case "NOT_ABOVE_2SE":
      return `${p.arm} not above ${String(p.against)} by more than two standard errors of the difference`;
    case "ABOVE_2SE":
      return `${p.arm} above ${String(p.against)} by more than two standard errors of the difference`;
  }
}

/** Whether a prediction passes on one set and league, and the line that says by what; `null` when it cannot be read. */
export function passesOn(p: Prediction, records: JudgmentRecords, s: SeedSet, l: League): { readonly pass: boolean | null; readonly line: string } {
  const of = (id: JudgmentArmId): Reading => {
    const r = records.get(recordKey(id, s));
    if (r === undefined) throw new Error(`pocket --judgment --grade: ${recordKey(id, s)} is not played`);
    return judgmentMetrics(r.judgment[l])[p.metric];
  };
  const a = of(p.arm);
  const head = `${l} set ${String(s)}: ${p.arm} ${num(a.value)} (n ${String(a.n)})`;
  if (p.against === null) {
    if (a.value === null) return { pass: null, line: head };
    return { pass: (p.lo === null || a.value >= p.lo) && (p.hi === null || a.value <= p.hi), line: a.se === null ? head : `${head}, SE ${num(a.se)}` };
  }
  const b = of(p.against);
  const se = diffSE(a.se, b.se);
  if (a.value === null || b.value === null) return { pass: null, line: `${head}, ${p.against} ${num(b.value)}` };
  const d = a.value - b.value;
  const line = `${head}, ${p.against} ${num(b.value)} (n ${String(b.n)}), difference ${num(d)} (SE ${num(se)})`;
  switch (p.rule) {
    case "LOWER_BY":
      return { pass: -d >= p.atLeastLower!, line };
    case "HIGHER_BY":
      return { pass: d >= p.atLeastHigher!, line };
    case "NOT_ABOVE_2SE":
      return { pass: se === null ? null : d <= 2 * se, line };
    case "ABOVE_2SE":
      return { pass: se === null ? null : d > 2 * se, line };
    case "BAND":
      throw new Error(`${p.id}: a band reads no second arm`);
  }
}

export function gradePredictions(predictions: readonly Prediction[], records: JudgmentRecords): readonly GradedPrediction[] {
  const out: GradedPrediction[] = [];
  for (const p of predictions) {
    for (const l of p.leagues) {
      const graded = passesOn(p, records, p.gradedSet, l);
      const beside = p.besideSet === null ? undefined : passesOn(p, records, p.besideSet, l);
      const values = [graded.line, ...(beside === undefined ? [] : [beside.line])];
      // AM-27 `verdicts`: a set the metric is shown on but never graded on (J1's set 1, the fit's) and the flat league.
      if (p.besideSet === null) values.push(`${passesOn(p, records, p.gradedSet === 1 ? 2 : 1, l).line} (shown: the fit's own set)`);
      if (l === "gen" && !p.leagues.includes("flat")) values.push(...SEED_SETS.map((s) => `${passesOn(p, records, s, "flat").line} (shown)`));
      const verdict: JudgmentVerdict = graded.pass === null ? "NOT SCORABLE" : verdictWord(graded.pass, beside === undefined || beside.pass === null ? undefined : beside.pass);
      out.push({ id: p.id, league: l, what: p.what, filed: filedText(p), values, verdict });
    }
  }
  return out;
}

// --- the faults ----------------------------------------------------------------------------------------------------

/**
 * The stream checks a step-7 tree is read for: step 7's proofs, step 6's (as S-33 restates them), the witness of the
 * closing holds and the pocket's two readings. Step 2's must-act and arrival folds and step 4's stand-in count are not
 * step-7 checks (`pocket-1.s7l` itself counts in them) and are not read.
 */
export function judgmentFaultsOf(name: string, r: JudgmentRecord): readonly string[] {
  const out: string[] = [];
  for (const l of LEAGUES) {
    for (const [ids, faults] of [[S7_PROOF_IDS, r.s7[l].faults], [S6_PROOF_IDS, r.s6[l].faults]] as const) {
      for (const p of ids as readonly string[]) {
        const f = (faults as unknown as Readonly<Record<string, { readonly n: number; readonly first: readonly string[] } | undefined>>)[p];
        if (f !== undefined && f.n > 0) out.push(`${name} ${l} ${p}: ${String(f.n)} fault(s), first ${f.first[0] ?? ""}`);
      }
    }
    const witness = unpackS2Folds(r.s2[l]).mustAct.witness;
    if (witness.problemCount > 0) out.push(`${name} ${l} witness: ${String(witness.problemCount)} failure(s), first ${witness.problems[0] ?? ""}`);
    if (r.s6[l].rows.wholePlayPocketDisagreements > 0) out.push(`${name} ${l}: ${String(r.s6[l].rows.wholePlayPocketDisagreements)} dropback(s) in two pockets`);
  }
  return out;
}

// --- the grade -----------------------------------------------------------------------------------------------------

export interface ArmShown {
  readonly metrics: Record<League, Record<JudgmentMetric, Reading>>;
  readonly causes: Record<League, Readonly<Record<string, number>>>;
  readonly timeToThrow: Record<League, number | null>;
  readonly rows: readonly ReportRow[];
  readonly s6Rows: Record<League, unknown>;
  readonly s7Rows: Record<League, unknown>;
}

export interface JudgmentDifference {
  readonly arm: string;
  readonly against: string;
  readonly league: League;
  readonly seedSet: SeedSet;
  readonly metric: JudgmentMetric;
  readonly difference: number | null;
  readonly se: number | null;
}

export interface JudgmentGrade {
  readonly format: typeof JUDGMENT_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly fit: JudgmentFitRecord;
  readonly predictions: readonly GradedPrediction[];
  /** R52: each graded miss, by name. */
  readonly misses: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, ArmShown>>;
  /** Q2, Q3 and Q4 each against Q1 (each piece out), and the probes' pairs. */
  readonly differences: readonly JudgmentDifference[];
}

export const JUDGMENT_PAIRS = Object.freeze([["Q2", "Q1"], ["Q3", "Q1"], ["Q4", "Q1"], ["P90", "P50"], ["D90", "D50"], ["Q1", "Q0"]] as const);

export interface GradeInput {
  readonly predictions: readonly Prediction[];
  readonly records: JudgmentRecords;
  readonly fit: JudgmentFitRecord;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a fitted play that is not Q1's own. */
export function gradeJudgment(x: GradeInput): JudgmentGrade {
  const missing = JUDGMENT_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKey(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --judgment --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = [...x.records.entries()].flatMap(([k, r]) => judgmentFaultsOf(k, r));
  if (faults.length > 0) throw new Error(`pocket --judgment --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const fitted = x.fit.steps.find((s) => s.k === x.fit.fitted.step)!;
  const q1 = x.records.get(recordKey("Q1", 1))!.judgment.gen.total;
  if (q1.pressured !== fitted.pressured || q1.pressuredThrowaways !== fitted.pressuredThrowaways) {
    throw new Error(`pocket --judgment --grade: refused: Q1 on the fit's own set reads ${String(q1.pressuredThrowaways)} of ${String(q1.pressured)}, the fit ${String(fitted.pressuredThrowaways)} of ${String(fitted.pressured)} at base ${String(fitted.base)}: the tree moved since the fit. Nothing was written`);
  }
  const predictions = gradePredictions(x.predictions, x.records);
  const name = (p: GradedPrediction): string => `${p.id} ${p.league}: ${p.what}: ${p.values[0] ?? ""} against ${p.filed}`;
  const arms: Record<string, ArmShown> = {};
  const differences: JudgmentDifference[] = [];
  for (const id of JUDGMENT_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = x.records.get(recordKey(id, s))!;
      arms[recordKey(id, s)] = {
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
        causes: { flat: r.judgment.flat.causes, gen: r.judgment.gen.causes },
        timeToThrow: r.report.timeToThrow,
        rows: r.report.rows,
        s6Rows: { flat: s6Rows(r.s6.flat.rows), gen: s6Rows(r.s6.gen.rows) },
        s7Rows: { flat: step7RowsOf({ ...r.s7.flat, s6: r.s6.flat } as never), gen: step7RowsOf({ ...r.s7.gen, s6: r.s6.gen } as never) },
      };
    }
  }
  for (const [arm, against] of JUDGMENT_PAIRS) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKey(arm, s)]!.metrics[l];
        const b = arms[recordKey(against, s)]!.metrics[l];
        for (const metric of JUDGMENT_METRICS) {
          const d = a[metric].value === null || b[metric].value === null ? null : a[metric].value! - b[metric].value!;
          differences.push({ arm, against, league: l, seedSet: s, metric, difference: d, se: diffSE(a[metric].se, b[metric].se) });
        }
      }
    }
  }
  return {
    format: JUDGMENT_MEASURES_FORMAT,
    amendments: x.amendments,
    fingerprint: x.fingerprint,
    commit: x.commit,
    fit: x.fit,
    predictions,
    misses: predictions.filter((p) => p.verdict !== "NOT SCORABLE" && isFail(p.verdict)).map(name),
    splits: predictions.filter((p) => p.verdict === "PASS (split)" || p.verdict === "FAIL (split)").map(name),
    arms,
    differences,
  };
}

// --- the report ----------------------------------------------------------------------------------------------------

const SHOWN_COLUMNS: readonly (readonly [JudgmentMetric, string])[] = [
  ["thrownPerPressured", "thrown away when pressured % (real 8.84)"],
  ["sackedPerPressured", "sacked when pressured % (P2S 22.02 and 15.46, never graded)"],
  ["sackShareOfSackOrThrow", "sacks of sacks plus throwaways, pressured % (real 71)"],
  ["pressuredShare", "pressured % of dropbacks (real about 31)"],
  ["scrambledPerPressured", "scrambled when pressured % (real 7.89)"],
  ["habitLink", "link of the two habits (real -0.02)"],
  ["sacksPer100", "sacks per 100 dropbacks"],
  ["horizonSacksPer100", "horizon sacks per 100"],
  ["throwawaysPer100", "throwaways per 100"],
  ["throwawaysPer100Clean", "throwaways per 100 clean"],
  ["completionPct", "completions % of attempts"],
  ["intPerAttempt", "interceptions % of attempts"],
  ["spreadSacked", "QB spread, sacked (points)"],
  ["spreadThrown", "QB spread, thrown away (points)"],
];

export function renderJudgmentReport(g: JudgmentGrade): string {
  const out: string[] = ["# ADR-089 M.17: the quarterback's judgment", ""];
  out.push(`Amendments ${g.amendments} (AM-27); source fingerprint ${g.fingerprint}; commit ${g.commit}. Seeds: the golden seed sets 1 and 2 of both leagues.`);
  const f = g.fit;
  out.push(`Fitted throwaway base ${String(f.fitted.base)} (${f.fitted.rate.toFixed(3)}% against ${String(f.target)}, ${String(f.steps.length)} play(s)${f.boundReached === null ? "" : `; bound reached: ${f.boundReached}`}). A baseline quarterback ranks RUN first at the deadline: ${f.runFirst.runRanksFirst ? "yes" : "no"} (RUN ${String(f.runFirst.runBase)}).`);
  out.push("", "## Predictions", "");
  for (const p of g.predictions) {
    out.push(`- **${p.id}** (${p.league}) ${p.what}. Filed: ${p.filed}. **${p.verdict}**`);
    for (const v of p.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name, R52)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)");
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      out.push("", `### ${l}, seed set ${String(s)}`, "", `| measure | ${JUDGMENT_ARM_IDS.join(" | ")} |`, `|---|${JUDGMENT_ARM_IDS.map(() => "---:").join("|")}|`);
      for (const [metric, label] of SHOWN_COLUMNS) out.push(`| ${label} | ${JUDGMENT_ARM_IDS.map((id) => num(g.arms[recordKey(id, s)]!.metrics[l][metric].value)).join(" | ")} |`);
      out.push(`| time to throw, s | ${JUDGMENT_ARM_IDS.map((id) => num(g.arms[recordKey(id, s)]!.timeToThrow[l], 3)).join(" | ")} |`);
      // Every acceptance row, as each arm's report holds them.
      const rows = JUDGMENT_ARM_IDS.map((id) => new Map(g.arms[recordKey(id, s)]!.rows.map((r) => [r.id, r])));
      for (const r of g.arms[recordKey("Q0", s)]!.rows) out.push(`| ${r.id} | ${rows.map((m) => num(m.get(r.id)?.values[l] ?? null, r.dp ?? 2)).join(" | ")} |`);
    }
  }
  out.push("", "## Differences (standard errors in brackets; independent arms)");
  for (const [arm, against] of JUDGMENT_PAIRS) {
    out.push("", `### ${arm} against ${against}`, "", "| measure | flat set 1 | flat set 2 | gen set 1 | gen set 2 |", "|---|---:|---:|---:|---:|");
    for (const [metric, label] of SHOWN_COLUMNS) {
      const cells = LEAGUES.flatMap((l) =>
        SEED_SETS.map((s) => {
          const d = g.differences.find((x) => x.arm === arm && x.against === against && x.league === l && x.seedSet === s && x.metric === metric)!;
          return `${num(d.difference)}${d.se === null ? "" : ` (${num(d.se)})`}`;
        }),
      );
      out.push(`| ${label} | ${cells.join(" | ")} |`);
    }
  }
  out.push("", "The s6 and s7 rows on their own counts, and the throwaways by cause, are in the measures file, by arm and seed set.", "");
  return out.join("\n");
}
