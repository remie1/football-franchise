/**
 * ADR-089 STEP 9: THE GRADE (M.26 R79 to R81; AM-30 `rule.grading`, `rule.readers`, `rule.shown`).
 *
 *   pocket -- --step 9 --grade
 *
 * It reads the six cached arm-sets and plays the max-protect construct, then writes `reports/adr-089-step9.md` and `.json`
 * once: the graded rows on the named arm (the generated league's seed set 1, set 2 beside), the structural proof, the three
 * rows reported by direction and the shown rows. It writes nothing while an arm-set is missing, a stream check holds a
 * fault or Y0 does not replay step 8b's V5.
 */
import { createRng } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import type { GoldenLeague } from "./golden.js";
import { judgmentMetrics, JUDGMENT_METRICS, type JudgmentMetric, type Reading } from "./judgmentGrade.js";
import { BOOTSTRAP_RESAMPLES } from "./m5Mirror.js";
import { diffSE, isFail, verdictWord, type Step6Verdict } from "./s6Grade.js";
import { sanitize } from "./step0.js";
import { step8bFaultsOf, leagueShown } from "./step8bGrade.js";
import type { Step8bRecord } from "./step8bRun.js";
import { STEP9_ARM_IDS, type Step9ArmId } from "./step9Arms.js";
import { emptyCell9, LANE_KEYS, STEP9_CELL_KEYS, STEP9_GROUPS, type LaneKey, type Step9Cell, type Step9Fold } from "./step9Fold.js";
import { laneRow, pressureRow, shareReading, step9Rows, sumGroup, type LaneRow, type PressureRow, type Step9Rows } from "./step9Rows.js";
import type { MaxProtectConstruct } from "./step9Construct.js";
import type { Step9Record } from "./step9Run.js";

export const STEP9_MEASURES_FORMAT = "adr-089-step9-measures/v1";
export const STEP9_RNG_LABEL = "adr-089:s9";
const LEAGUES: readonly GoldenLeague[] = ["flat", "gen"];
/** The real league's P2S (section 2.1, FTN), shown beside the totals, never graded as a level (R49). */
export const REAL_P2S = 22.02;
/** The arms the structural proof reads (R80). */
export const PROOF_ARMS = Object.freeze(["Y1", "Y2"] as const);

export const recordKey9 = (id: string, s: SeedSet): string => `${id}.set${String(s)}`;
export type Step9Records = ReadonlyMap<string, Step9Record>;

const recordOf = (records: Step9Records, id: Step9ArmId, s: SeedSet): Step9Record => {
  const r = records.get(recordKey9(id, s));
  if (r === undefined) throw new Error(`pocket --step 9 --grade: ${recordKey9(id, s)} is not played`);
  return r;
};
const foldOf = (records: Step9Records, id: Step9ArmId, s: SeedSet, l: GoldenLeague): Step9Fold => recordOf(records, id, s).s9[l];

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));

// --- the bootstrap ----------------------------------------------------------------------------------------------------

/** A statistic of the summed cells of some groups; `null` when there is nothing to divide by. */
export type CellStatistic = (cellOf: (group: string) => Step9Cell) => number | null;

export interface Estimate {
  readonly value: number | null;
  /** The game-clustered bootstrap SE. */
  readonly se: number | null;
}

export function estimate(games: Step9Fold["games"], groups: readonly string[], f: CellStatistic, label: string): Estimate {
  const value = f((g) => sumGroup(games, g));
  if (value === null) return { value: null, se: null };
  const per = new Map(groups.map((g) => [g, games.map((x) => x[g])]));
  const rng = createRng(STEP9_RNG_LABEL, label);
  const values: number[] = [];
  for (let k = 0; k < BOOTSTRAP_RESAMPLES; k += 1) {
    const sums = new Map(groups.map((g) => [g, emptyCell9()]));
    for (let i = 0; i < games.length; i += 1) {
      const j = Math.floor(rng.next() * games.length);
      for (const g of groups) {
        const c = per.get(g)![j];
        if (c === undefined) continue;
        const into = sums.get(g)!;
        for (const key of STEP9_CELL_KEYS) into[key] += c[key];
      }
    }
    const v = f((g) => sums.get(g)!);
    if (v !== null) values.push(v);
  }
  if (values.length < 2) return { value, se: null };
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  return { value, se: Math.sqrt(values.reduce((s, v) => s + (v - mean) * (v - mean), 0) / (values.length - 1)) };
}

const pct = (k: number, n: number): number | null => (n === 0 ? null : (100 * k) / n);
export const pressuredShareOf = (c: Step9Cell): number | null => pct(c.pressured, c.dropbacks);
export const p2sOf = (c: Step9Cell): number | null => pct(c.pressuredSacks, c.pressured);
const gapOf = (a: string, b: string, of: (c: Step9Cell) => number | null): CellStatistic => (cell) => {
  const x = of(cell(a));
  const y = of(cell(b));
  return x === null || y === null ? null : x - y;
};
const ratioOf = (a: string, b: string, of: (c: Step9Cell) => number | null): CellStatistic => (cell) => {
  const x = of(cell(a));
  const y = of(cell(b));
  return x === null || y === null || y === 0 ? null : x / y;
};

// --- the clauses ------------------------------------------------------------------------------------------------------

export type ClauseVerdict = Step6Verdict | "NOT SCORABLE" | "REPORTED";

export interface GradedClause {
  readonly id: string;
  readonly kind: "structural" | "graded" | "reported";
  readonly filed: string;
  readonly values: readonly string[];
  readonly verdict: ClauseVerdict;
}

/** The step-0 filing's numbers on the three graded rows (ADR-089:1112). */
export interface Step9Bounds {
  readonly pressureLo: number;
  readonly pressureHi: number;
  readonly p2sLo: number;
  readonly p2sHi: number;
  readonly deepHi: number;
}

interface RowDef {
  readonly id: "s9.blitz.pressure" | "s9.blitz.p2s" | "s9.deep";
  readonly filed: string;
  readonly unit: string;
  readonly dp: number;
  readonly label: string;
  readonly groups: readonly string[];
  readonly statistic: CellStatistic;
  readonly passes: (v: number) => boolean;
  /** Other comparisons printed beside, never graded. */
  readonly beside: readonly { readonly label: string; readonly groups: readonly string[]; readonly statistic: CellStatistic }[];
}

export function rowDefs9(b: Step9Bounds): readonly RowDef[] {
  return [
    {
      id: "s9.blitz.pressure",
      filed: `pressured share with at least one blitzer less with none, ${String(b.pressureLo)} to ${String(b.pressureHi)} points`,
      unit: "points",
      dp: 2,
      label: "blitz less none",
      groups: ["BLITZ", "NO_BLITZ"],
      statistic: gapOf("BLITZ", "NO_BLITZ", pressuredShareOf),
      passes: (v) => v >= b.pressureLo && v <= b.pressureHi,
      beside: [{ label: "five or more rushers less fewer (shown)", groups: ["FIVE_UP", "RUSH_3_DOWN", "RUSH_4"], statistic: (cell) => {
        const few = add(cell("RUSH_3_DOWN"), cell("RUSH_4"));
        const x = pressuredShareOf(cell("FIVE_UP"));
        const y = pressuredShareOf(few);
        return x === null || y === null ? null : x - y;
      } }],
    },
    {
      id: "s9.blitz.p2s",
      filed: `P2S with at least one blitzer less with none, ${String(b.p2sLo)} to ${String(b.p2sHi)} points`,
      unit: "points",
      dp: 2,
      label: "blitz less none",
      groups: ["BLITZ", "NO_BLITZ"],
      statistic: gapOf("BLITZ", "NO_BLITZ", p2sOf),
      passes: (v) => v >= b.p2sLo && v <= b.p2sHi,
      beside: [{ label: "five or more rushers less fewer (shown)", groups: ["FIVE_UP", "RUSH_3_DOWN", "RUSH_4"], statistic: (cell) => {
        const x = p2sOf(cell("FIVE_UP"));
        const y = p2sOf(add(cell("RUSH_3_DOWN"), cell("RUSH_4")));
        return x === null || y === null ? null : x - y;
      } }],
    },
    {
      id: "s9.deep",
      filed: `P2S with three or more deep routes over P2S with none, at most ${String(b.deepHi)}`,
      unit: "ratio",
      dp: 3,
      label: "three or more over none",
      groups: ["DEEP_3_UP", "DEEP_0"],
      statistic: ratioOf("DEEP_3_UP", "DEEP_0", p2sOf),
      passes: (v) => v <= b.deepHi,
      beside: [],
    },
  ];
}

function add(a: Step9Cell, b: Step9Cell): Step9Cell {
  const out = emptyCell9();
  for (const k of STEP9_CELL_KEYS) out[k] = a[k] + b[k];
  return out;
}

export interface GradedRows {
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
}

export function gradedRows9(records: Step9Records, named: Step9ArmId, bounds: Step9Bounds): GradedRows {
  const clauses: GradedClause[] = [];
  const misses: string[] = [];
  const d6: string[] = [];
  const splits: string[] = [];
  for (const row of rowDefs9(bounds)) {
    const at = (id: Step9ArmId, s: SeedSet, l: GoldenLeague): Estimate => estimate(foldOf(records, id, s, l).games, row.groups, row.statistic, `${row.id}/${id}/${l}/set${String(s)}`);
    const values: string[] = [];
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        for (const id of [named, "Y0"] as const) {
          const e = at(id, s, l);
          values.push(`${l} set ${String(s)}: ${id} ${row.label}: ${num(e.value, row.dp)} ${row.unit} (SE ${num(e.se, row.dp)})`);
          for (const x of row.beside) {
            const b = estimate(foldOf(records, id, s, l).games, x.groups, x.statistic, `${row.id}/${x.label}/${id}/${l}/set${String(s)}`);
            values.push(`${l} set ${String(s)}: ${id} ${x.label}: ${num(b.value, row.dp)} ${row.unit} (SE ${num(b.se, row.dp)})`);
          }
        }
      }
    }
    const passes = (s: SeedSet): boolean | undefined => {
      const v = at(named, s, "gen").value;
      return v === null ? undefined : row.passes(v);
    };
    const p1 = passes(1);
    const verdict: ClauseVerdict = p1 === undefined ? "NOT SCORABLE" : verdictWord(p1, passes(2));
    const move = (l: GoldenLeague): number | null => {
      const a = at(named, 1, l).value;
      const z = at("Y0", 1, l).value;
      return a === null || z === null ? null : a - z;
    };
    const flat = move("flat");
    const gen = move("gen");
    values.push(`${named} less Y0, seed set 1: flat ${num(flat, row.dp)}, gen ${num(gen, row.dp)}`);
    if (flat !== null && gen !== null && flat !== 0 && gen !== 0 && Math.sign(flat) !== Math.sign(gen)) {
      d6.push(`${row.id}: flat moves ${num(flat, row.dp)} against gen's ${num(gen, row.dp)}, each against Y0 (D6; sent to the owner, the verdict stands)`);
      values.push("D6 note: flat moves against gen (sent to the owner; gen's verdict stands)");
    }
    const graded = num(at(named, 1, "gen").value, row.dp);
    if (verdict !== "NOT SCORABLE" && verdict !== "REPORTED" && isFail(verdict)) misses.push(`${row.id}: gen set 1 ${graded} against ${row.filed}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    if (verdict === "PASS (split)") splits.push(`${row.id}: gen set 2 reads the other way (${num(at(named, 2, "gen").value, row.dp)})`);
    clauses.push({ id: row.id, kind: "graded", filed: row.filed, values, verdict });
  }
  return { clauses, misses, d6, splits };
}

/** `s9.maxProtect`: part 1 from the streams of Y1 and Y2, part 2 from the construct. */
export function maxProtectClause(records: Step9Records, construct: Readonly<Record<string, MaxProtectConstruct>>): GradedClause {
  const values: string[] = [];
  let pass = true;
  for (const id of PROOF_ARMS) {
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const p = foldOf(records, id, s, l).maxProtect;
        values.push(`part 1, ${l} set ${String(s)}: ${id}: ${String(p.dropbacks)} dropbacks, ${String(p.helps)} help pairs, ${String(p.problemCount)} violation(s)${p.noTickWithHelp === 0 ? "" : `, ${String(p.noTickWithHelp)} helped play(s) with no tick (blocker not read)`}`);
        if (p.problemCount > 0) values.push(`  first: ${p.problems.slice(0, 3).join("; ")}`);
        if (p.problemCount > 0 || p.dropbacks === 0) pass = false;
      }
    }
    const c = construct[id];
    if (c === undefined) throw new Error(`pocket --step 9 --grade: the construct of ${id} was not played`);
    values.push(`part 2, ${id}: ${String(c.plays)} seven-man plays (${String(c.againstSix)} against six, ${String(c.againstFive)} against five), helped on ${String(c.withHelp)}; more free with seven ${String(c.moreFree)}, free men moved by the help ${String(c.helpMovedFree)}; left out: ${String(c.skipped.windfall)} windfall, ${String(c.skipped.noTick)} no tick, ${String(c.skipped.noDroppable)} nothing to drop`);
    if (c.problems.length > 0) values.push(`  first: ${c.problems.slice(0, 3).join("; ")}`);
    if (c.plays === 0 || c.moreFree > 0 || c.helpMovedFree > 0) pass = false;
  }
  return {
    id: "s9.maxProtect",
    kind: "structural",
    filed: "every helper a spare and every helped rusher blocked at the snap by a named blocker (part 1); seven in protection never leave more rushers free at the snap than five or six on the same defense and dice (part 2)",
    values,
    verdict: pass ? "PASS" : "FAIL",
  };
}

const laneText = (r: LaneRow): string => `winning ticks ${num(r.winShare.value)}% of ${String(r.ticks)}, beaten ${num(r.beatRate.value)}% of ${String(r.matchups)} matchups, beat at ${num(r.beatSeconds)} s`;

/** `s9.doubleTeam`, `s9.chip` and `s9.drop`, reported by direction on the named arm against Y0. */
export function reportedClauses(records: Step9Records, named: Step9ArmId): readonly GradedClause[] {
  const team: string[] = [];
  const drop: string[] = [];
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const lanes = step9Rows(foldOf(records, named, s, l))["row:beat_time_by_lane"];
      const base = step9Rows(foldOf(records, "Y0", s, l))["row:beat_time_by_lane"];
      for (const lane of ["EDGE", "INTERIOR"] as const) {
        const helped = lanes[`${lane}_HELPED`];
        const not = lanes[`${lane}_UNHELPED`];
        const a = helped.winShare.value;
        const b = not.winShare.value;
        team.push(`${l} set ${String(s)}: ${named} ${lane} helped: ${laneText(helped)}; not helped: ${laneText(not)}; ${a === null || b === null ? "n/a" : a < b ? "helped below" : a > b ? "helped above" : "equal"}. Y0 ${lane}: ${laneText(base[`${lane}_UNHELPED`])}`);
      }
      for (const id of [named, "Y0"] as const) {
        const fold = foldOf(records, id, s, l);
        const depths = dropGroupsOf(fold);
        drop.push(`${l} set ${String(s)}: ${id}: ${depths.map((g) => `${g.slice(5)} yd ${num(pressureRow(sumGroup(fold.games, g)).pressuredShare.value)}% of ${String(sumGroup(fold.games, g).dropbacks)}`).join(", ")}`);
        if (depths.length > 1) {
          const e = estimate(fold.games, [depths[0]!, depths[depths.length - 1]!], gapOf(depths[depths.length - 1]!, depths[0]!, pressuredShareOf), `s9.drop/${id}/${l}/set${String(s)}`);
          drop.push(`  deepest less shallowest: ${num(e.value)} points (SE ${num(e.se)})`);
        }
      }
    }
  }
  return [
    { id: "s9.doubleTeam", kind: "reported", filed: "a helped rusher's winning-tick share below an unhelped one's in his lane", values: team, verdict: "REPORTED" },
    { id: "s9.chip", kind: "reported", filed: "a chip delays the edge beat", values: ["not built (R76): no card, tag or route has a chip"], verdict: "REPORTED" },
    { id: "s9.drop", kind: "reported", filed: "a deeper drop raises pressure (the pressured share by the card's drop depth)", values: drop, verdict: "REPORTED" },
  ];
}

const dropGroupsOf = (fold: Step9Fold): readonly string[] =>
  [...new Set(fold.games.flatMap((g) => Object.keys(g)).filter((k) => k.startsWith("DROP_")))].sort((a, b) => Number(a.slice(5)) - Number(b.slice(5)));

// --- the faults and the replay -----------------------------------------------------------------------------------------

/** The streams' faults: step 7's and 8b's on every arm-set, and step 9's fold agreeing with them. */
export function step9FaultsOf(name: string, r: Step9Record): readonly string[] {
  const out = [...step8bFaultsOf(name, r as unknown as Step8bRecord)];
  for (const l of LEAGUES) {
    const f = r.s9[l];
    const total = r.judgment[l].total;
    const all = sumGroup(f.games, "ALL");
    if (f.helpKeyFaults > 0) out.push(`${name} ${l}: PLAY_START.offense.help present or absent against the tree on ${String(f.helpKeyFaults)} play(s)`);
    if (all.dropbacks !== total.dropbacks || all.pressured !== total.pressured || all.sacks !== total.sacks || all.throwaways !== total.throwaways) {
      out.push(`${name} ${l}: step 9's counts differ from the judgment's (dropbacks ${String(all.dropbacks)}/${String(total.dropbacks)}, pressured ${String(all.pressured)}/${String(total.pressured)}, sacks ${String(all.sacks)}/${String(total.sacks)}, throwaways ${String(all.throwaways)}/${String(total.throwaways)})`);
    }
  }
  return out;
}

/** Step 8b's V5 as `reports/adr-089-step8b.json` holds it, by `V5.set<n>`. */
export type Step8bArmsJson = Readonly<
  Record<string, { readonly league: Record<GoldenLeague, unknown>; readonly metrics: Record<GoldenLeague, unknown>; readonly causes: Record<GoldenLeague, unknown> }>
>;

/** Y0 plays `pocket-1.s8b`: step 8b's own fold on its games must give V5's rows, each league and seed set (R80; R11 applies). */
export function replayProblems9(records: Step9Records, step8b: Step8bArmsJson): readonly string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown): boolean => canonicalise(sanitize(a)) === canonicalise(b);
  for (const s of SEED_SETS) {
    const theirs = step8b[`V5.set${String(s)}`];
    const r = records.get(recordKey9("Y0", s));
    if (theirs === undefined || r === undefined) {
      out.push(`set ${String(s)}: ${theirs === undefined ? "step 8b's records hold no V5" : "Y0 is not played"}`);
      continue;
    }
    for (const l of LEAGUES) {
      if (!same(leagueShown(r.s8b[l], "V5"), theirs.league[l])) out.push(`set ${String(s)} ${l}: Y0's by-down, situation and term rows differ from V5's`);
      if (!same(judgmentMetrics(r.judgment[l]), theirs.metrics[l])) out.push(`set ${String(s)} ${l}: Y0's judgment rows differ from V5's`);
      if (!same(r.judgment[l].causes, theirs.causes[l])) out.push(`set ${String(s)} ${l}: Y0's throwaway causes differ from V5's`);
    }
  }
  return out;
}

// --- the shown rows ---------------------------------------------------------------------------------------------------

export interface GroupShown extends PressureRow {
  readonly sacksPer100: Reading;
  readonly hitsPer100: Reading;
  readonly throwawaysPer100: Reading;
  readonly timeToThrow: number | null;
}

export function groupShown(c: Step9Cell): GroupShown {
  return {
    ...pressureRow(c),
    sacksPer100: shareReading(c.sacks, c.dropbacks),
    hitsPer100: shareReading(c.hits, c.dropbacks),
    throwawaysPer100: shareReading(c.throwaways, c.dropbacks),
    timeToThrow: c.attempts === 0 ? null : c.release / c.attempts,
  };
}

export interface LeagueShown9 {
  readonly groups: Readonly<Record<string, GroupShown>>;
  readonly rows: Step9Rows;
  readonly lanes: Readonly<Record<LaneKey, LaneRow>>;
  readonly helpPerDropback: number | null;
  readonly helpers: Step9Fold["helpers"];
  readonly helped: Step9Fold["helped"];
}

export function leagueShown9(fold: Step9Fold): LeagueShown9 {
  const groups = [...STEP9_GROUPS, ...dropGroupsOf(fold)];
  const all = sumGroup(fold.games, "ALL");
  return {
    groups: Object.fromEntries(groups.map((g) => [g, groupShown(sumGroup(fold.games, g))])),
    rows: step9Rows(fold),
    lanes: Object.fromEntries(LANE_KEYS.map((k) => [k, laneRow(fold.lanes[k])])) as Record<LaneKey, LaneRow>,
    helpPerDropback: all.dropbacks === 0 ? null : all.helps / all.dropbacks,
    helpers: fold.helpers,
    helped: fold.helped,
  };
}

export interface Step9Shown {
  readonly league: Record<GoldenLeague, LeagueShown9>;
  readonly metrics: Record<GoldenLeague, Record<JudgmentMetric, Reading>>;
}

export interface Difference9 {
  readonly arm: Step9ArmId;
  readonly league: GoldenLeague;
  readonly seedSet: SeedSet;
  readonly metric: string;
  readonly difference: number | null;
  readonly se: number | null;
}

export interface Step9Grade {
  readonly format: typeof STEP9_MEASURES_FORMAT;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly named: Step9ArmId;
  readonly bounds: Step9Bounds;
  readonly clauses: readonly GradedClause[];
  readonly misses: readonly string[];
  readonly d6: readonly string[];
  readonly splits: readonly string[];
  readonly arms: Readonly<Record<string, Step9Shown>>;
  readonly differences: readonly Difference9[];
  readonly construct: Readonly<Record<string, MaxProtectConstruct>>;
}

export interface Step9GradeInput {
  readonly records: Step9Records;
  readonly named: Step9ArmId;
  readonly bounds: Step9Bounds;
  /** `reports/adr-089-step8b.json`'s arms. */
  readonly step8b: Step8bArmsJson;
  readonly construct: Readonly<Record<string, MaxProtectConstruct>>;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
}

const GROUP_METRICS = ["pressuredShare", "p2s", "sacksPer100", "hitsPer100", "throwawaysPer100"] as const;

/** The grade, pure. Throws, writing nothing, on a missing arm-set, a stream fault or a replay difference. */
export function gradeStep9(x: Step9GradeInput): Step9Grade {
  if (x.named === "Y0") throw new Error("pocket --step 9 --grade: refused: the named arm is Y1 or Y2, never the base. Nothing was written");
  const missing = STEP9_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKey9(id, s))).filter((k) => !x.records.has(k));
  if (missing.length > 0) throw new Error(`pocket --step 9 --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const faults = STEP9_ARM_IDS.flatMap((id) => SEED_SETS.flatMap((s) => step9FaultsOf(recordKey9(id, s), x.records.get(recordKey9(id, s))!)));
  if (faults.length > 0) throw new Error(`pocket --step 9 --grade: refused: ${String(faults.length)} stream fault(s), the first: ${faults.slice(0, 5).join("; ")}. Nothing was written`);
  const replay = replayProblems9(x.records, x.step8b);
  if (replay.length > 0) throw new Error(`pocket --step 9 --grade: refused: the replay check fails (R79; R11 applies): ${replay.join("; ")}. Nothing was written`);
  const graded = gradedRows9(x.records, x.named, x.bounds);
  const clauses = [maxProtectClause(x.records, x.construct), ...graded.clauses, ...reportedClauses(x.records, x.named)];
  const misses = [...clauses.filter((c) => c.kind === "structural" && c.verdict === "FAIL").map((c) => `${c.id}: ${c.filed}`), ...graded.misses];
  const arms: Record<string, Step9Shown> = {};
  for (const id of STEP9_ARM_IDS) {
    for (const s of SEED_SETS) {
      const r = x.records.get(recordKey9(id, s))!;
      arms[recordKey9(id, s)] = {
        league: { flat: leagueShown9(r.s9.flat), gen: leagueShown9(r.s9.gen) },
        metrics: { flat: judgmentMetrics(r.judgment.flat), gen: judgmentMetrics(r.judgment.gen) },
      };
    }
  }
  const differences: Difference9[] = [];
  const push = (arm: Step9ArmId, league: GoldenLeague, seedSet: SeedSet, metric: string, a: number | null, b: number | null, se: number | null): void =>
    void differences.push({ arm, league, seedSet, metric, difference: a === null || b === null ? null : a - b, se });
  for (const id of STEP9_ARM_IDS) {
    if (id === "Y0") continue;
    for (const s of SEED_SETS) {
      for (const l of LEAGUES) {
        const a = arms[recordKey9(id, s)]!;
        const b = arms[recordKey9("Y0", s)]!;
        for (const metric of JUDGMENT_METRICS) push(id, l, s, metric, a.metrics[l][metric].value, b.metrics[l][metric].value, diffSE(a.metrics[l][metric].se, b.metrics[l][metric].se));
        for (const g of Object.keys(b.league[l].groups)) {
          const am = a.league[l].groups[g];
          const bm = b.league[l].groups[g]!;
          if (am === undefined) continue;
          for (const m of GROUP_METRICS) push(id, l, s, `${g} ${m}`, am[m].value, bm[m].value, diffSE(am[m].se, bm[m].se));
          push(id, l, s, `${g} timeToThrow`, am.timeToThrow, bm.timeToThrow, null);
        }
      }
    }
  }
  return {
    format: STEP9_MEASURES_FORMAT, amendments: x.amendments, fingerprint: x.fingerprint, commit: x.commit, named: x.named, bounds: x.bounds,
    clauses, misses, d6: graded.d6, splits: graded.splits, arms, differences, construct: x.construct,
  };
}

// --- the report -------------------------------------------------------------------------------------------------------

const val = (v: Reading, dp = 2): string => `${num(v.value, dp)} (${num(v.se, dp)})`;

export function renderStep9Report(g: Step9Grade): string {
  const out: string[] = ["# ADR-089 step 9: scheme, the spare blocker's help", ""];
  out.push(`Amendments ${g.amendments} (AM-30); source fingerprint ${g.fingerprint}; commit ${g.commit}. Arms Y0 (pocket-1.s8b), Y1 (help on max protection plays), Y2 (help from every spare). Named arm ${g.named} (pocket-1.s9). Seeds: the golden seed sets 1 and 2 of both leagues.`);
  out.push("", "## Clauses", "");
  for (const c of g.clauses) {
    out.push(`- **${c.id}** (${c.kind}). Filed: ${c.filed}. **${c.verdict}**`);
    for (const v of c.values) out.push(`  - ${v}`);
  }
  out.push("", "## Graded misses (to the owner by name)", "", ...(g.misses.length === 0 ? ["None."] : g.misses.map((m) => `- ${m}`)));
  if (g.d6.length > 0) out.push("", "D6 notes:", ...g.d6.map((m) => `- ${m}`));
  if (g.splits.length > 0) out.push("", "Splits:", ...g.splits.map((m) => `- ${m}`));
  out.push("", "## Shown (never graded)", "", "Pressure is the new count; the registry's count is in brackets. Shares are followed by their binomial standard error, without game clustering.");
  const cols = `| measure | ${STEP9_ARM_IDS.join(" | ")} |`;
  const rule = `|---|${STEP9_ARM_IDS.map(() => "---:").join("|")}|`;
  for (const s of SEED_SETS) {
    for (const l of LEAGUES) {
      const at = (id: Step9ArmId): LeagueShown9 => g.arms[recordKey9(id, s)]!.league[l];
      const row = (label: string, f: (a: LeagueShown9) => string): void => void out.push(`| ${label} | ${STEP9_ARM_IDS.map((id) => f(at(id))).join(" | ")} |`);
      out.push("", `### ${l}, seed set ${String(s)}`, "", cols, rule);
      row("help pairs per dropback", (a) => num(a.helpPerDropback, 4));
      row("helpers: linemen / others", (a) => `${String(a.helpers.lineman)} / ${String(a.helpers.other)}`);
      row("helped rushers: edge / interior", (a) => `${String(a.helped.EDGE)} / ${String(a.helped.INTERIOR)}`);
      row(`league P2S % (real ${String(REAL_P2S)}, never graded)`, (a) => val(a.groups["ALL"]!.p2s));
      for (const group of Object.keys(at("Y0").groups)) {
        const of = (a: LeagueShown9): GroupShown | undefined => a.groups[group];
        row(`${group} dropbacks / pressured`, (a) => (of(a) === undefined ? "n/a" : `${String(of(a)!.dropbacks)} / ${String(of(a)!.pressured)}`));
        row(`${group} pressured %`, (a) => (of(a) === undefined ? "n/a" : `${val(of(a)!.pressuredShare)} [${num(of(a)!.registry.pressuredShare.value)}]`));
        row(`${group} P2S %`, (a) => (of(a) === undefined ? "n/a" : `${val(of(a)!.p2s)} [${num(of(a)!.registry.p2s.value)}]`));
        row(`${group} sacks / hits / throwaways per 100`, (a) => (of(a) === undefined ? "n/a" : `${num(of(a)!.sacksPer100.value)} / ${num(of(a)!.hitsPer100.value)} / ${num(of(a)!.throwawaysPer100.value)}`));
        row(`${group} time to throw, s`, (a) => (of(a) === undefined ? "n/a" : num(of(a)!.timeToThrow, 3)));
      }
      for (const lane of LANE_KEYS) row(`lane ${lane}`, (a) => laneText(a.lanes[lane]));
    }
  }
  out.push("", "Each of Y1 and Y2 against Y0 on every league and seed set is in the measures file (`differences`).", "");
  return out.join("\n");
}
