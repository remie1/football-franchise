/**
 * ADR-089 THE SACK FIX: THE GRADE (M.42 R131, R132; AM-34 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --chase --grade
 *
 * It reads the eight cached arm-sets and writes `reports/adr-089-chase.md` and `.json` once: the five graded checks on SF3
 * (the generated league's seed set 1, set 2 beside) and the shown rows. It writes nothing while an arm-set is missing, a
 * stream check holds a fault or SF0 does not replay the timing step's X5.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { CHASE_CLAUSES } from "./bands.js";
import { CHASE_ARM_IDS, CHASE_NAMED_ARM, CHASE_PARTS, type ChaseArmId } from "./chaseArms.js";
import { CHASE_CELL_KEYS, CHASE_GROUPS, COVERAGE_KEYS, emptyChaseCell, ROLE_KEYS, type ChaseCell, type ChaseFold, type ChaseGroup, type CoverageKey, type RoleKey } from "./chaseFold.js";
import type { ChaseRecord } from "./chaseRun.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentMetrics } from "./judgmentGrade.js";
import { BOOTSTRAP_RESAMPLES } from "./m5Mirror.js";
import { isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { emptyTimingCell, type TimingFold } from "./timingFold.js";
import { checkValue, hurriedPer100, timingArmShown, timingFaultsOf, timingSums, type TimingCheckId } from "./timingGrade.js";
import type { TimingRecord } from "./timingRun.js";
import type { TermDials } from "./windowGrade.js";

export const CHASE_MEASURES_FORMAT = "adr-089-chase-measures/v1";
export const CHASE_RNG_LABEL = "adr-089:sackfix";
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];

/** R131's and R132's real figures, shown beside, never graded as shown rows. */
export const CHASE_REAL = Object.freeze({
  runsGained: 5.6,
  runMeanGain: 7.3,
  outSacks: 1.5,
  blitzEscapeGap: -1,
  noBlitzSacks: 6.0,
  blitzSacks: 8.3,
  runYards: Object.freeze({ MAN: 8.3, ZONE: 6.9 }),
  startQuartiles: Object.freeze([2.0, 5.0, 9.0]),
  startAtOrBehind: 9.8,
  firstMan: Object.freeze({ UNDERNEATH: 44.9, RUSHER: 36.0, MAN: 11.2, DEEP: 5.1, OTHER: 2.8 }),
  nearestMedian: 3.11,
  nearestWithin: Object.freeze([1.6, 21.7, 46.3]),
});

export const recordKeyC = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;
export type ChaseRecords = ReadonlyMap<string, ChaseRecord>;

const rate = (k: number, n: number): number | null => (n === 0 ? null : (100 * k) / n);
const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));

export type ChaseSums = Record<ChaseGroup, ChaseCell>;

/** Every game's counts summed (`indices`: a resample of them). */
export function chaseSums(games: ChaseFold["games"], indices?: readonly number[]): ChaseSums {
  const out = Object.fromEntries(CHASE_GROUPS.map((g) => [g, emptyChaseCell()])) as ChaseSums;
  const add = (game: ChaseSums): void => {
    for (const g of CHASE_GROUPS) for (const k of CHASE_CELL_KEYS) out[g][k] += game[g][k];
  };
  if (indices === undefined) games.forEach(add);
  else for (const i of indices) add(games[i]!);
  return out;
}

export const CHASE_CHECK_IDS = ["chase.runsGained", "chase.runMeanGain", "chase.outSacks", "chase.blitzEscapeGap", "s9t.noBlitzSacks"] as const;
export type ChaseCheckId = (typeof CHASE_CHECK_IDS)[number];

/** A check's statistic on a set of sums. */
export function chaseValue(id: ChaseCheckId, t: ChaseSums): number | null {
  const none = t.NO_BLITZ;
  const blitz = t.BLITZ;
  switch (id) {
    case "chase.runsGained": return rate(none.gained, none.dropbacks);
    case "chase.runMeanGain": return none.gained === 0 ? null : none.gainYards / none.gained;
    case "chase.outSacks": return rate(none.outSacks, none.dropbacks);
    case "chase.blitzEscapeGap": {
      const a = rate(blitz.won, blitz.dropbacks);
      const b = rate(none.won, none.dropbacks);
      return a === null || b === null ? null : a - b;
    }
    case "s9t.noBlitzSacks": return rate(none.sacks, none.dropbacks);
  }
}

export interface ChaseEstimate {
  readonly value: number | null;
  /** The game-clustered bootstrap SE. */
  readonly se: number | null;
}

export function chaseEstimate(games: ChaseFold["games"], id: ChaseCheckId, label: string): ChaseEstimate {
  const value = chaseValue(id, chaseSums(games));
  if (value === null) return { value, se: null };
  const rng = createRng(CHASE_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    const indices = Array.from({ length: games.length }, () => Math.floor(rng.next() * games.length));
    const v = chaseValue(id, chaseSums(games, indices));
    if (v !== null) values.push(v);
  }
  if (values.length < 2) return { value, se: null };
  const m = values.reduce((a, v) => a + v, 0) / values.length;
  return { value, se: Math.sqrt(values.reduce((a, v) => a + (v - m) * (v - m), 0) / (values.length - 1)) };
}

export type ChaseVerdict = Step6Verdict | "NOT SCORABLE";

export interface ChaseGradedClause {
  readonly id: ChaseCheckId;
  readonly kind: "graded";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: ChaseVerdict;
}

const clauseOfChase = (id: ChaseCheckId) => {
  const c = CHASE_CLAUSES.find((x) => x.id === id);
  if (c === undefined) throw new Error(`pocket --chase: ${id} is not a filed chase check`);
  return c;
};

/** Whether a value passes a check's filed line (`CHASE_CLAUSES`), the edges passing. */
export function passesChaseCheck(id: ChaseCheckId, v: number): boolean {
  const c = clauseOfChase(id);
  if (c.lo === undefined && c.hi === undefined) throw new Error(`pocket --chase: ${id} states no line`);
  return (typeof c.lo !== "number" || v >= c.lo - 1e-9) && (typeof c.hi !== "number" || v <= c.hi + 1e-9);
}

const filedText = (id: ChaseCheckId): string => {
  const c = clauseOfChase(id);
  const band = typeof c.lo === "number" && typeof c.hi === "number" ? `${String(c.lo)} to ${String(c.hi)}` : typeof c.hi === "number" ? `at most ${String(c.hi)}` : `at least ${String(c.lo)}`;
  return `${c.row}, ${band}`;
};

const recordOf = (records: ChaseRecords, id: ChaseArmId, s: SeedSet): ChaseRecord => {
  const r = records.get(recordKeyC(id, s));
  if (r === undefined) throw new Error(`pocket --chase --grade: ${recordKeyC(id, s)} is not played`);
  return r;
};

export interface ChaseGradedRows {
  readonly clauses: readonly ChaseGradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

export function gradedRowsC(records: ChaseRecords): ChaseGradedRows {
  const clauses: ChaseGradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const id of CHASE_CHECK_IDS) {
    const values: string[] = [];
    const got = new Map<string, ChaseEstimate>();
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const arm of [CHASE_NAMED_ARM, "SF0"] as const) {
          const e = chaseEstimate(recordOf(records, arm, s).chase[l].games, id, `${id}/${arm}/${l}/set${String(s)}`);
          got.set(`${arm}/${l}/${String(s)}`, e);
          values.push(`${l} set ${String(s)}: ${arm}: ${num(e.value)} (SE ${num(e.se)})`);
        }
      }
    }
    const passes = (s: SeedSet): boolean | undefined => {
      const v = got.get(`${CHASE_NAMED_ARM}/gen/${String(s)}`)!.value;
      return v === null ? undefined : passesChaseCheck(id, v);
    };
    const p1 = passes(1);
    const verdict: ChaseVerdict = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    const move = (l: GoldenLeague): number | null => {
      const a = got.get(`${CHASE_NAMED_ARM}/${l}/1`)!.value;
      const b = got.get(`SF0/${l}/1`)!.value;
      return a === null || b === null ? null : a - b;
    };
    const flat = move("flat");
    const gen = move("gen");
    values.push(`${CHASE_NAMED_ARM} less SF0, seed set 1: flat ${num(flat)}, gen ${num(gen)}`);
    if (flat !== null && gen !== null && flat !== 0 && gen !== 0 && Math.sign(flat) !== Math.sign(gen)) {
      d6.push(`${id}: flat moves ${num(flat)} against gen's ${num(gen)}, each against SF0 (D6; sent to the owner, the verdict stands)`);
      values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
    }
    const graded = num(got.get(`${CHASE_NAMED_ARM}/gen/1`)!.value);
    if (verdict !== "NOT SCORABLE" && isFail(verdict)) misses.push(`${id}: gen set 1 ${graded} against ${filedText(id)}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${id}: gen set 2 reads the other way (${num(got.get(`${CHASE_NAMED_ARM}/gen/2`)!.value)})`);
    clauses.push({ id, kind: "graded", filed: `${filedText(id)}. ${clauseOfChase(id).text}`, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

// --- the faults and the replay -------------------------------------------------------------------------------------------

/** The streams' faults: the timing step's on every arm-set, and the chase fold's own. */
export function chaseFaultsOf(name: string, r: ChaseRecord): readonly string[] {
  const out = [...timingFaultsOf(name, r as unknown as TimingRecord)];
  for (const l of LEAGUES) {
    const f = r.chase[l];
    if (f.keyFaults > 0) out.push(`${name} ${l}: PLAY_START.offense.chase present or absent against the tree, or stating other parts, on ${String(f.keyFaults)} dropback(s)`);
    if (f.runsWithoutEscape > 0) out.push(`${name} ${l}: ${String(f.runsWithoutEscape)} SCRAMBLE run(s) with no won escape`);
    const mine = chaseSums(f.games);
    const theirs = timingSums((r.timing[l] as TimingFold).games).groups;
    for (const g of CHASE_GROUPS) {
      const t = theirs[g] ?? emptyTimingCell();
      if (mine[g].dropbacks !== t.dropbacks || mine[g].sacks !== t.sacks) {
        out.push(`${name} ${l} ${g}: the chase fold's counts differ from the timing fold's (dropbacks ${String(mine[g].dropbacks)}/${String(t.dropbacks)}, sacks ${String(mine[g].sacks)}/${String(t.sacks)})`);
      }
    }
  }
  return out;
}

/** The second pass's arms as `reports/adr-089-timing-pass2.json` holds them, by `X5.set<n>`. */
export type TimingPass2ArmsJson = Readonly<Record<string, { readonly league?: Record<GoldenLeague, unknown>; readonly metrics?: Record<GoldenLeague, unknown>; readonly hurried?: unknown; readonly hurriedAway?: unknown }>>;

/** SF0 plays `pocket-1.s9h`'s tree: its shown, judgment and hurried rows must equal X5's, each league and seed set (R130). */
export function replayProblemsSF0(records: ChaseRecords, pass2: TimingPass2ArmsJson, term: TermDials): readonly string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown): boolean => canonicalise(sanitize(a)) === canonicalise(b);
  for (const s of SEED_SETS) {
    const theirs = pass2[`X5.set${String(s)}`];
    const r = records.get(recordKeyC("SF0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "the second pass's records hold no X5" : "SF0 is not played"}`);
      continue;
    }
    const timing = r as unknown as TimingRecord;
    const mine = timingArmShown(timing, term);
    for (const l of LEAGUES) {
      if (!same(mine.league[l], theirs.league?.[l])) out.push(`set ${String(s)} ${l}: SF0's shown rows differ from X5's`);
      if (!same(mine.metrics[l], theirs.metrics?.[l])) out.push(`set ${String(s)} ${l}: SF0's judgment rows differ from X5's`);
    }
    for (const key of ["hurried", "hurriedAway"] as const) {
      const got = { flat: hurriedPer100(timing, "flat", key), gen: hurriedPer100(timing, "gen", key) };
      if (!same(got, theirs[key])) out.push(`set ${String(s)}: SF0's ${key} rows differ from X5's`);
    }
  }
  return out;
}

// --- the shown rows ----------------------------------------------------------------------------------------------------

/** The timing step's other seven checks (R132), shown and never graded here. */
export const OTHER_TIMING_CHECKS = Object.freeze([
  "s9t.under2", "s9t.over35", "s9t.firstRead", "s9t.noBlitzPressure", "s9.blitz.pressure", "s9.blitz.p2s", "s9t.hitOrSack",
] as const satisfies readonly TimingCheckId[]);

const sortedAsc = (v: readonly number[]): number[] => [...v].sort((a, b) => a - b);
/** The value at share `p` of a sorted list (the lower of two neighbors). */
const quantile = (sorted: readonly number[], p: number): number | null => (sorted.length === 0 ? null : sorted[Math.floor(p * (sorted.length - 1))]!);

export interface ChaseStartRow {
  readonly runs: number;
  /** The quartiles and median of `yardsBeforeContact`; all null under an arm with the run part off. */
  readonly p25: number | null;
  readonly median: number | null;
  readonly p75: number | null;
  readonly atOrBehind: number | null;
}

export interface ChaseNearestRow {
  readonly n: number;
  readonly median: number | null;
  /** Shares within 1, 2 and 3 yd. */
  readonly within: readonly (number | null)[];
  readonly missing: number;
}

export interface ChaseShown {
  /** The five graded statistics, on every arm. */
  readonly checks: Record<ChaseCheckId, number | null>;
  readonly blitzSacksPer100: number | null;
  readonly runYards: Record<CoverageKey, { readonly runs: number; readonly mean: number | null }>;
  readonly rollsUnder2: Record<ChaseGroup, number | null>;
  readonly wonUnder2: Record<ChaseGroup, number | null>;
  readonly start: Record<ChaseGroup | "ALL", ChaseStartRow>;
  readonly firstMan: Record<ChaseGroup | "ALL", Record<RoleKey, number | null>>;
  readonly nearest: Record<ChaseGroup | "ALL", ChaseNearestRow>;
  readonly timing: Record<(typeof OTHER_TIMING_CHECKS)[number], number | null>;
}

const GROUPED = ["ALL", ...CHASE_GROUPS] as const;

export function chaseShown(r: ChaseRecord, l: GoldenLeague, id: ChaseArmId): ChaseShown {
  const fold = r.chase[l];
  const t = chaseSums(fold.games);
  const groupsIn = (g: ChaseGroup | "ALL"): readonly ChaseGroup[] => (g === "ALL" ? CHASE_GROUPS : [g]);
  const timing = timingSums((r.timing[l] as TimingFold).games);
  const runOn = CHASE_PARTS[id]?.run === true;
  const startRow = (g: ChaseGroup | "ALL"): ChaseStartRow => {
    const all: number[] = [];
    for (const k of groupsIn(g)) for (const [yard, n] of Object.entries(fold.shown[k].startYards)) for (let i = 0; i < n; i += 1) all.push(Number(yard));
    const s = sortedAsc(all);
    return {
      runs: s.length,
      p25: runOn ? quantile(s, 0.25) : null,
      median: runOn ? quantile(s, 0.5) : null,
      p75: runOn ? quantile(s, 0.75) : null,
      atOrBehind: runOn ? rate(s.filter((x) => x <= 0).length, s.length) : null,
    };
  };
  const roleRow = (g: ChaseGroup | "ALL"): Record<RoleKey, number | null> => {
    const total = groupsIn(g).reduce((a, k) => a + ROLE_KEYS.reduce((b, role) => b + fold.shown[k].firstMan[role], 0), 0);
    return Object.fromEntries(ROLE_KEYS.map((role) => [role, rate(groupsIn(g).reduce((a, k) => a + fold.shown[k].firstMan[role], 0), total)])) as Record<RoleKey, number | null>;
  };
  const nearestRow = (g: ChaseGroup | "ALL"): ChaseNearestRow => {
    const s = sortedAsc(groupsIn(g).flatMap((k) => fold.shown[k].nearest));
    return {
      n: s.length,
      median: quantile(s, 0.5),
      within: [1, 2, 3].map((y) => rate(s.filter((x) => x <= y).length, s.length)),
      missing: groupsIn(g).reduce((a, k) => a + fold.shown[k].nearestMissing, 0),
    };
  };
  const by = <T>(f: (g: ChaseGroup | "ALL") => T): Record<ChaseGroup | "ALL", T> => Object.fromEntries(GROUPED.map((g) => [g, f(g)])) as Record<ChaseGroup | "ALL", T>;
  return {
    checks: Object.fromEntries(CHASE_CHECK_IDS.map((c) => [c, chaseValue(c, t)])) as ChaseShown["checks"],
    blitzSacksPer100: rate(t.BLITZ.sacks, t.BLITZ.dropbacks),
    runYards: Object.fromEntries(COVERAGE_KEYS.map((k) => {
      const n = CHASE_GROUPS.reduce((a, g) => a + fold.shown[g].coverage[k].n, 0);
      const sum = CHASE_GROUPS.reduce((a, g) => a + fold.shown[g].coverage[k].sum, 0);
      return [k, { runs: n, mean: n === 0 ? null : sum / n }];
    })) as ChaseShown["runYards"],
    rollsUnder2: Object.fromEntries(CHASE_GROUPS.map((g) => [g, rate(t[g].rollsUnder2, t[g].dropbacks)])) as ChaseShown["rollsUnder2"],
    wonUnder2: Object.fromEntries(CHASE_GROUPS.map((g) => [g, rate(t[g].wonUnder2, t[g].dropbacks)])) as ChaseShown["wonUnder2"],
    start: by(startRow),
    firstMan: by(roleRow),
    nearest: by(nearestRow),
    timing: Object.fromEntries(OTHER_TIMING_CHECKS.map((c) => [c, checkValue(c, timing)])) as ChaseShown["timing"],
  };
}

export interface ChaseGrade extends ChaseGradedRows {
  readonly format: typeof CHASE_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly arms: Readonly<Record<string, { readonly league: Record<GoldenLeague, ChaseShown>; readonly metrics: Record<GoldenLeague, unknown> }>>;
}

export interface ChaseGradeInput {
  readonly records: ChaseRecords;
  readonly term: TermDials;
  /** `reports/adr-089-timing-pass2.json`'s arms: SF0 replays its X5. */
  readonly pass2: TimingPass2ArmsJson;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
export function gradeChase(x: ChaseGradeInput): ChaseGrade {
  const missing = CHASE_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKeyC(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --chase --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = CHASE_ARM_IDS.flatMap((id) => SEED_SETS.flatMap((s) => chaseFaultsOf(recordKeyC(id, s), x.records.get(recordKeyC(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --chase --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const replay = replayProblemsSF0(x.records, x.pass2, x.term);
  if (replay.length > 0) throw new Error(`pocket --chase --grade: refused: the replay check fails (R130; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRowsC(x.records);
  const arms: Record<string, ChaseGrade["arms"][string]> = {};
  for (const id of CHASE_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = recordOf(x.records, id, s);
      arms[recordKeyC(id, s)] = {
        league: { flat: chaseShown(r, "flat", id), gen: chaseShown(r, "gen", id) },
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
      };
    }
  }
  return { format: CHASE_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, ...graded, arms };
}

// --- the report -----------------------------------------------------------------------------------------------------------

export function renderChaseReport(g: ChaseGrade): string {
  const ids = CHASE_ARM_IDS;
  const out: string[] = ["# ADR-089 the sack fix: the chase, the room and the takeoff", ""];
  out.push(`Amendments ${g.amendments} (AM-34); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms SF0 (pocket-1.s9h), SF1 (the chase and the room), SF2 (the takeoff), SF3 (both, graded). Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed} **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)", "", "Rates are per 100 dropbacks. The real figures (R131, R132) are beside their rows. A blitzer is a rusher off the defensive line.");
  const cols = `| measure | ${ids.join(" | ")} |`;
  const rule = `|---|${ids.map(() => "---:").join("|")}|`;
  const r = CHASE_REAL;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: ChaseArmId): ChaseShown => g.arms[recordKeyC(id, s)]!.league[l];
      const row = (label: string, f: (a: ChaseShown) => string): void => void out.push(`| ${label} | ${ids.map((id) => f(at(id))).join(" | ")} |`);
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      row(`runs that gain, no blitzer (real ${String(r.runsGained)})`, (a) => num(a.checks["chase.runsGained"]));
      row(`their mean gain, yd (real ${String(r.runMeanGain)})`, (a) => num(a.checks["chase.runMeanGain"]));
      row(`sacks after a won escape, no blitzer (real ${String(r.outSacks)})`, (a) => num(a.checks["chase.outSacks"]));
      row(`won escapes with a blitzer less without (real ${String(r.blitzEscapeGap)})`, (a) => num(a.checks["chase.blitzEscapeGap"]));
      row(`sacks, no blitzer (real ${String(r.noBlitzSacks)})`, (a) => num(a.checks["s9t.noBlitzSacks"]));
      row(`sacks, with a blitzer (real ${String(r.blitzSacks)})`, (a) => num(a.blitzSacksPer100));
      for (const k of COVERAGE_KEYS) {
        const real = k === "MAN" || k === "ZONE" ? ` (real ${String(r.runYards[k])})` : "";
        row(`gaining run yards against ${k}${real}`, (a) => `${num(a.runYards[k].mean)} (${String(a.runYards[k].runs)})`);
      }
      for (const [group, label] of [["NO_BLITZ", "no blitzer"], ["BLITZ", "with a blitzer"]] as const) {
        row(`escape rolls before 2.0 s, ${label}`, (a) => num(a.rollsUnder2[group]));
        row(`won escapes before 2.0 s, ${label}`, (a) => num(a.wonUnder2[group]));
      }
      for (const group of GROUPED) {
        row(`run start yard, ${group}, quartiles (real ${r.startQuartiles.join(" / ")})`, (a) => [a.start[group].p25, a.start[group].median, a.start[group].p75].map((v) => num(v, 0)).join(" / "));
        row(`run start at or behind the line, ${group}, % (real ${String(r.startAtOrBehind)})`, (a) => num(a.start[group].atOrBehind, 1));
      }
      for (const group of GROUPED) {
        for (const role of ROLE_KEYS) {
          const real = role === "NONE" ? "" : ` (real ${String(r.firstMan[role])})`;
          row(`first man to reach him, ${group}: ${role}, %${real}`, (a) => num(a.firstMan[group][role], 1));
        }
      }
      for (const group of GROUPED) {
        row(`nearest rusher to the run's start, ${group}, median yd (real ${String(r.nearestMedian)})`, (a) => num(a.nearest[group].median));
        row(`nearest rusher within 1 / 2 / 3 yd, ${group}, % (real ${r.nearestWithin.join(" / ")})`, (a) => a.nearest[group].within.map((v) => num(v, 1)).join(" / "));
        row(`runs with no nearest rusher read, ${group}`, (a) => String(a.nearest[group].missing));
      }
      for (const c of OTHER_TIMING_CHECKS) row(`timing step's ${c}`, (a) => num(a.timing[c], c === "s9t.firstRead" ? 3 : 2));
    }
  }
  out.push("", "Each arm's judgment rows are in the measures file (`arms.*.metrics`).", "");
  return out.join("\n");
}
