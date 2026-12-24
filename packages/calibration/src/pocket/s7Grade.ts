/**
 * ADR-089 step 7: THE GRADING AND THE REPORT (step-7 plan §6, §7, §8, §10; AM-15 to AM-17, AM-20 and
 * AM-21 as drafted in `filing.md`). Pure: it reads the arms' records (`step7.ts`'s `playStep7Arm`) and
 * plays nothing.
 *
 *  - **Every s7 clause** as filed (`bands.ts`), each on the arm AM-20 `clauseArms` names, both leagues
 *    and both seed sets, graded on gen seed set 1 with set 2 beside (`verdictWord`); flat beside with its
 *    direction, a D6 miss recorded and never changing gen's verdict; every pressure-keyed row printed on
 *    three counts (rusher got close, pressured, rusher got close or flushed) with the direction each
 *    is expected to move (`S7_EXPECTED`, AM-20 `expected`, deciding nothing).
 *  - **The one-roll order** (AM-20 `missAt7`): beside `s7.pressure`, `s7.sack` and `s7.hitOrSack`, J10
 *    minus H0 and J0 minus J10 are printed against the filed expectation, and a miss on one of the
 *    three names the one roll first.
 *  - **Probes**: the filed ones graded as filed, on the point estimate; every reading AM-20 and AM-21
 *    add, graded by its rule, and a "never rises" reading by `rule.answers.neverRises` (`TWO_SE`: it
 *    fails only when it rises by more than two independent-arm SEs; `AS_FILED`: when it rises at all),
 *    the point-estimate verdict printed beside.
 *  - **The proofs** (R-3): S-21 to S-33 from the folds (`s7Checks.ts`), step 6's S-11 to S-20 on every
 *    step-7 arm with S-33 restating three, the realized-registration proof (|z| at most 4), the stream
 *    equalities JFE and JFT (S-31), H0's replay on the record's own keys (AM-20 `replays`), S-8'.
 *  - **The guard** under AM-16: J0 and JF against H0, AM-1's statistic on the S5 class view; every
 *    other arm "unguarded" with its Z.
 *
 * REAL figures are the filing's and the plan's (each labeled); every sim figure is MEASURED by the arms'
 * records; SEs are binomial on the counts the records carry (INFERRED), labeled "independent-arm SE,
 * conservative for arms on the same seeds" on a difference.
 *
 * FL3 filed AM-20 and AM-21. The three values this harness read as placeholders before it are read as
 * filed (`S7_FL3_FILED`; the Orchestrator's rulings of 2026-12-16): #423's answer for S-25 (AM-20
 * `rule.answers.stepUpSack`, A2), and the box-feel row and the sacks-plus-grounding row in AM-21
 * `probes`' own words.
 */
import { canonicalise } from "../harness/digest.js";
import type { AmendmentsFile, BaseMap, GuardRule } from "./amendments.js";
import { step7ArmDef, STEP7_ARM_DEFS } from "./arms.js";
import type { IntMix } from "./bands.js";
import type { SeedSet } from "./corpus.js";
import type { BandClause, FiledFile, JsonValue } from "./filed.js";
import { am1ArmReading, skipsEqualDials, SEED_SETS, type Am1Lines, type GuardSide } from "./guardAm1.js";
import { m5PairedS7, M5P_S7_CUT, M5P_S7_ROWS, parityTiesOf, type M5Run } from "./m5Mirror.js";
import type { BenchPasser, NoReceiverRow } from "./noReceiverBench.js";
import { LEAGUES, type League } from "./report.js";
import { S6_PROOF_IDS, S6_PROOFS, type Step6LeagueFolds } from "./s6Checks.js";
import { diffSE, isFail, passesClause, bandTextOf, verdictWord, type Reading, type Step6ClauseRow, type Step6ProofRow, type Step6Verdict, contactsInOutOf, ROW_RULE_LABEL, STEP6_CLOCK_LABEL, STEP6_GRADED_SET } from "./s6Grade.js";
import { S7_PROOFS, S7_PROOF_IDS, S33_REPLACES, type Step7LeagueFolds } from "./s7Checks.js";
import { s7BenchRow, s7Rows } from "./s7Rows.js";
import { x3LineOf, x3VerdictOf, X3_PROOF } from "./s7X3.js";
import { rowValueOf, shareSE, type Step3Stamp } from "./step3.js";
import { guardAllOf, STEP5_GUARD_CLOCK, type Step5Record } from "./step5.js";
import type { ThrowClassifier } from "./throwClass.js";

export const STEP7_ARM_FORMAT = "adr-089-step7-arm/v1";
export const STEP7_MEASURES_FORMAT = "adr-089-step7-measures/v1";
export const STEP7_DIGESTS_FORMAT = "adr-089-step7-digests/v1";

/** AM-11 `interimClock`: printed beside the stamp of every record, report and save of step 7 too (AM-20 `interimClock`). */
export const STEP7_CLOCK_LABEL = STEP6_CLOCK_LABEL;
export { ROW_RULE_LABEL };

/** The graded seed set (plan §6.1): gen seed set 1, set 2 beside. */
export const STEP7_GRADED_SET: SeedSet = STEP6_GRADED_SET;

/** How the report names the new count and the flushed count beside the physical one (AM-11 `rowRule`, AM-18, AM-20 `flushed`). */
export const NEW_COUNT_LABEL = "pressured";
export const FLUSHED_COUNT_LABEL = "rusher got close, or flushed";

/** AM-20 `rule.answers.neverRises`: how a "never rises" reading is graded. */
export type NeverRises = "TWO_SE" | "AS_FILED";
/**
 * How S-25 (`s7.stepUpSack`) reads the sacks after a step-up: AM-20 `rule.answers.stepUpSack`, filed at FL3
 * as `A2` (the Orchestrator's reading, CHOSEN and shown in `rule.shown.stepUpSack`; #423's card was not
 * answered). A2 is option A, the structural check of the walk on every arm that carries stepUpSizing,
 * with the graded reading that sacks after a step-up never rise against H0's: each arm's sacks after a
 * step-up per 100 step-ups may not exceed H0's by more than two independent-arm SEs, and the literal
 * count, on the horizon and on the clock, is printed on every arm. A sack after a step-up is not by
 * itself a fault.
 */
export type StepUpSackReading = "A2";

/**
 * What FL3 filed for the three values this harness read as placeholders before it (the Orchestrator's
 * rulings of 2026-12-16): #423's answer for S-25, and the two rows AM-21 `probes` defines in its own
 * words. The report prints them beside the rows that read them.
 */
export const S7_FL3_FILED = Object.freeze({
  stepUpSack: "AM-20 rule.answers.stepUpSack A2 (the Orchestrator's reading, CHOSEN and shown; #423's card was not answered): S-25 holds each arm's sacks after a step-up per 100 step-ups to H0's within two independent-arm SEs, with the literal count on the horizon and on the clock printed on every arm",
  boxFeelRow: "the box-feel row (AM-21 readings.probes): grounding flags per 100 dropbacks (under COUNT, counted wrong throwaways) never rising, on JF5 against JF4 under ONE_RATING and on JF11 against JF10 under TWO_JUDGMENTS",
  groundingFlagsRow: "the sacks plus grounding flags row (AM-21 readings.probes): sacks plus grounding flags per 100 dropbacks (under COUNT, sacks plus counted wrong throwaways) never rising, sacks alone beside, on JF5 against JF4 and JF7 against JF6",
} as const);

/** The recipe a step-7 arm's record carries. */
export interface Step7RecordRecipe {
  readonly kind: "league" | "bench";
  readonly sight: readonly string[];
  readonly feel: readonly string[];
  readonly feelOptions: Readonly<Record<string, string>> | null;
  readonly ratingOverridesDigest: string;
  readonly mirror: boolean;
  readonly passer: BenchPasser | null;
}

/** Step 7's fold per league beside step 6's: everything but `s6` (which a record keeps under its own key, so H0's compares to step 6's). */
export type Step7OwnFolds = Omit<Step7LeagueFolds, "s6">;

/** One league arm on both leagues at one seed set: step 5's record with step 6's folds, step 7's and the clock label. */
export interface Step7Record extends Omit<Step5Record, "format"> {
  readonly format: typeof STEP7_ARM_FORMAT;
  readonly clock: typeof STEP7_CLOCK_LABEL;
  readonly step7?: Step7RecordRecipe;
  /** H0 under step 6's recipe (`step6`), for the replay against step 6's own record (a step-6 H0 carries it). */
  readonly step6?: object;
  readonly s6: Readonly<Record<League, Step6LeagueFolds>>;
  readonly s7: Readonly<Record<League, Step7OwnFolds>>;
}

/** A bench arm at one seed set (JB0, JBH, JBP, JBPH): its rows, per alignment, from the capture and replay. */
export interface Step7BenchRecord {
  readonly format: typeof STEP7_ARM_FORMAT;
  readonly stamp: Step3Stamp;
  readonly clock: typeof STEP7_CLOCK_LABEL;
  readonly step7: Step7RecordRecipe;
  readonly bench: { readonly passer: BenchPasser; readonly rows: readonly NoReceiverRow[] };
}

export type AnyStep7Record = Step7Record | Step7BenchRecord;
export type Step7RecordsBySet = ReadonlyMap<string, Readonly<Partial<Record<SeedSet, AnyStep7Record>>>>;

export const isBenchRecord = (r: AnyStep7Record | undefined): r is Step7BenchRecord => r !== undefined && !("s7" in r);

/** What the grading reads of AM-16 and the readings entries (`step7.ts`'s preflight). */
export interface Step7Guard {
  readonly digest: string;
  readonly view: AmendmentsFile;
  readonly guardEntry: string;
  readonly mirrorEntry: string;
  readonly readingsEntries: readonly string[];
  readonly rule: GuardRule;
  readonly bases: BaseMap;
  readonly lines: Am1Lines;
  readonly classify: ThrowClassifier;
  readonly skipEqualDials: boolean;
  /** AM-20's `neverRises` and `stepUpSack`, AM-21's three answers. */
  readonly answers: {
    readonly neverRises: NeverRises;
    readonly stepUpSack: StepUpSackReading;
    readonly tackleBox: string;
    readonly grounding: string;
    readonly guessTick: string;
  };
}

export type Step7Verdict = Step6Verdict;

export interface Step7GuardRow {
  readonly arm: string;
  readonly against: string;
  readonly league: League;
  readonly role: "graded" | "unguarded";
  readonly verdict: string;
  readonly Z: number | null;
  readonly breaches: readonly string[];
  readonly lines: readonly string[];
}

export interface Step7Outcome {
  readonly faults: readonly string[];
  readonly breaches: readonly string[];
  readonly misses: readonly string[];
  readonly d6Misses: readonly string[];
  readonly splits: readonly string[];
}

export interface Step7Sections {
  readonly oneSet?: SeedSet;
  readonly amendments: { readonly digest: string; readonly guard: string; readonly mirror: string; readonly readings: readonly string[]; readonly answers: Step7Guard["answers"] };
  readonly clauses: readonly Step6ClauseRow[];
  readonly probes: readonly Step6ClauseRow[];
  readonly proofs: readonly Step6ProofRow[];
  readonly guard: readonly Step7GuardRow[];
  readonly replays: readonly string[];
  readonly equality: readonly string[];
  readonly expected: readonly string[];
  readonly counts: readonly string[];
  /** What FL3 filed for the values this harness read as placeholders before it (`S7_FL3_FILED`). */
  readonly filed: readonly string[];
  readonly waits: readonly string[];
  readonly outcome: Step7Outcome;
}

export interface GradeStep7Inputs {
  readonly records: Step7RecordsBySet;
  readonly file: FiledFile;
  readonly guard: Step7Guard;
  /** H0 from step 6's committed records, keyed `H0.set<n>`. */
  readonly references?: ReadonlyMap<string, object>;
  readonly oneSet?: SeedSet;
  /**
   * The second grading at T6 (AM-18 `secondGrading`; `step5bSecondGrade.ts`): H0 is H0W, keyed by the step-7 twin ids, so
   * H0's replay and S-8' are the second pass's own checks; information arms not re-played read NOT PLAYED, not failed.
   */
  readonly secondGrading?: boolean;
  /** `POCKET_1_S6_DIGEST` and `POCKET_1_S7_DIGEST` (S-8'). */
  readonly s6Digest: string | undefined;
  readonly s7Digest: string | undefined;
}

export interface Step7Grade {
  readonly sections: Step7Sections;
}

// --- small readers -----------------------------------------------------------------------------------

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));
const per100 = (n: number, d: number): number | null => (d > 0 ? (100 * n) / d : null);
const sign = (v: number | null): number => (v === null || !Number.isFinite(v) || v === 0 ? 0 : v > 0 ? 1 : -1);
const dirWord = (v: number | null): string => (sign(v) > 0 ? "up" : sign(v) < 0 ? "down" : "flat");
const rated = (value: number | null, n: number, beside?: string): Reading => ({ value, se: shareSE(value, n), n, ...(beside === undefined ? {} : { beside }) });
const minus = (a: Reading, b: Reading): Reading => ({ value: a.value === null || b.value === null ? null : a.value - b.value, se: diffSE(a.se, b.se) });

/** The labeled caveat printed beside every difference of two arms. */
export const INDEPENDENT_SE_LABEL = "independent-arm SE, conservative for arms on the same seeds";

type Metric = (r: Step7Record, l: League) => Reading;
type At = (id: string, s: SeedSet) => AnyStep7Record | undefined;
/** A clause row whose values the grader may still add to. */
type MutableRow = Omit<Step6ClauseRow, "values"> & { values: string[] };

const own = (r: Step7Record, l: League): Step7OwnFolds => r.s7[l];
const rowsOfS7 = (r: Step7Record, l: League): Readonly<Record<string, unknown>> => s7Rows(own(r, l).rows);
const dropbacksOf = (r: Step7Record, l: League): number => own(r, l).rows.dropbacks;

/** The physical count: "rusher got close", per 100 dropbacks (AM-11 `rowRule`). */
export const pressurePhysical: Metric = (r, l) => rated(per100(own(r, l).rows.physical.pressured, dropbacksOf(r, l)), dropbacksOf(r, l), ROW_RULE_LABEL);
/** The new count (AM-18): "pressured". */
export const pressureNew: Metric = (r, l) => rated(per100(own(r, l).rows.newCount.pressured, dropbacksOf(r, l)), dropbacksOf(r, l), NEW_COUNT_LABEL);
/** The physical count with each flushed dropback counted as pressured (AM-20 `flushed`). */
export const pressureFlushed: Metric = (r, l) => rated(per100(own(r, l).rows.physicalOrFlushed.pressured, dropbacksOf(r, l)), dropbacksOf(r, l), FLUSHED_COUNT_LABEL);
export const sackRate: Metric = (r, l) => rated(rowValueOf(r as never, "sack_rate", l), r.report.sacks[l].dropbacks);
export const hitOrSackRate: Metric = (r, l) => rated(rowValueOf(r as never, "hit_or_sack_rate", l), r.report.sacks[l].dropbacks);
export const p2sOf: Metric = (r, l) => rated(r.report.p2s[l], r.report.sacks[l].pressuredDropbacks, ROW_RULE_LABEL);
/** The clean share: 100 less the physical count. */
export const cleanShare: Metric = (r, l) => {
  const p = pressurePhysical(r, l);
  return { value: p.value === null ? null : 100 - p.value, se: p.se, ...(p.n === undefined ? {} : { n: p.n }) };
};
/** Of the pressured dropbacks, the share reaching a hit-or-sack, on the physical count (s7.pressuredReachingHit). */
export const reachingHit: Metric = (r, l) => {
  const c = own(r, l).rows.physical;
  return rated(per100(c.hitOrSack, c.pressured), c.pressured, ROW_RULE_LABEL);
};
export const sidestepWonShare: Metric = (r, l) => {
  const d = own(r, l).rows.dodges;
  return rated(per100(d.won, d.n), d.n);
};
const contactShare = (choice: string): Metric => (r, l) => {
  const c = own(r, l).rows.contactPicks;
  return rated(per100(c.byChoice[choice] ?? 0, c.n), c.n);
};
export const fightShare = contactShare("FIGHT");
export const throwawayContactShare = contactShare("THROWAWAY");
export const soundShare: Metric = (r, l) => {
  const p = own(r, l).rows.picks;
  return rated(per100(p.sound, p.n), p.n);
};
/** The EARLY share of FRONT and SIDE threats, M7 at the arm's target, in 0..1. */
export const earlyShareOf: Metric = (r, l) => {
  const m7 = own(r, l).m7 as { readonly frontSide?: { readonly EARLY?: number; readonly n?: number } } | null;
  const v = m7?.frontSide?.EARLY;
  return { value: typeof v === "number" ? v : null, se: null, ...(m7?.frontSide?.n === undefined ? {} : { n: m7.frontSide.n }) };
};
/** Grounding flags by AM-21's grounding answer: under CALL the flags thrown (a FOUL the officials saw), under COUNT the wrong throwaways counted. */
const groundingFlagsOf = (r: Step7Record, l: League, grounding: string): number => {
  const g = own(r, l).feel.grounding;
  return grounding === "COUNT" ? g.wrongThrowaways : g.flagged;
};
/** The sacks plus grounding flags row (`S7_FL3_FILED.groundingFlagsRow`): sacks plus grounding flags per 100 dropbacks. */
export const sacksPlusGroundingUnder = (grounding: string): Metric => (r, l) => {
  const n = r.report.sacks[l].dropbacks;
  return rated(per100(r.report.sacks[l].sacks + groundingFlagsOf(r, l, grounding), n), n);
};
/** The box-feel row (`S7_FL3_FILED.boxFeelRow`): grounding flags per 100 dropbacks. */
export const groundingFlagsUnder = (grounding: string): Metric => (r, l) => {
  const n = r.report.sacks[l].dropbacks;
  return rated(per100(groundingFlagsOf(r, l, grounding), n), n);
};

/** The proofs of step 6 that every step-7 arm is read for (S-14 on every league arm, the agreement fold). */
const S6_ON_S7 = S6_PROOF_IDS;

// --- the expected signs (AM-20 `expected`, AM-21; printed, deciding nothing) --------------------------------

/** AM-20 `readings.expected` and AM-21's, as filed in the drafts: each INFERRED or CHOSEN there; printed before the arms and beside each verdict. */
export const S7_EXPECTED: readonly string[] = Object.freeze([
  "s7.agilityProbe.sacks (J16 against J15), s7.strengthProbe (J18 against J17) and s7.ratingProbes on the same two pairs: either way",
  "s7.ratingProbes, J12 against J11: falls; J20 against J19: either way",
  "J22 against J21: sacks rise; J24 against J0: sacks fall; J26 against J25: sacks fall",
  "JF5 against JF4, sacks plus grounding flags: either way; JF7 against JF6: falls; the box-feel row: falls",
  "s7.pressure (J0 against H0): the physical count falls, the new count rises, the flushed row's count either way",
  "s7.pressuredReachingHit (J0's level): the physical share rises; the new count's and the flushed row's shares either way",
  "awareness probe (J12 against J11): the physical count falls, its clean share rising, the new count rises, the flushed row either way",
  "patience probe (J14 against J13): the physical count rises, the new count either way, the flushed row rises by less than the physical count",
]);

/** G.10's expectation for J0 minus J10 (ADR-089:3134, INFERRED there): the one-roll order's yardstick. */
export const ONE_ROLL_EXPECTED = Object.freeze({ hitOrSack: [-0.4, 0.9], sack: [-0.3, 0.5], notAFinding: "A gap under about 1 hit or 0.4 sacks in 100 between the two arms is not a finding (ADR-089:3134)" } as const);

// --- the replays (AM-20 `replays`) --------------------------------------------------------------------------

/** The fields a replay leaves out (AM-20 `replays`): the format, the stamp, the clock label and the report text; and every field the record lacks (the folds step 7 adds). */
export const S7_REPLAY_LEFT_OUT = ["format", "stamp", "clock", "reportText"] as const;

/** `leagueProjection` as step 6 reads it: an object holding both a `flat` and a `gen` key keeps one league's. */
function projection(value: unknown, league: League): unknown {
  if (Array.isArray(value)) return value.map((v) => projection(v, league));
  if (typeof value !== "object" || value === null) return value;
  const o = value as Readonly<Record<string, unknown>>;
  if ("flat" in o && "gen" in o) return projection(o[league], league);
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, projection(v, league)]));
}

/**
 * The top-level fields of `record` (step 6's own record: its keys, step6 and s6 included) on which
 * `replay` differs on one league. A field the replay has that the record lacks is not read (a replay
 * with an extra field passes); a field the record has that the replay lacks, or has changed, differs.
 */
export function replayFieldsDifferingOnRecordKeys(replay: object, record: object, league: League, leftOut: readonly string[] = S7_REPLAY_LEFT_OUT): readonly string[] {
  const a = replay as Readonly<Record<string, unknown>>;
  const b = record as Readonly<Record<string, unknown>>;
  return Object.keys(b)
    .filter((k) => !leftOut.includes(k))
    .sort()
    .filter((k) => canonicalise((projection(a[k] ?? null, league) ?? null) as JsonValue) !== canonicalise((projection(b[k] ?? null, league) ?? null) as JsonValue));
}

/** "never rises" graded by AM-20's answer: fails when the difference rises past the rule (two SEs, or at all). */
export function neverRisesFails(diff: Reading, rule: NeverRises): boolean {
  if (diff.value === null) return true;
  return rule === "TWO_SE" ? diff.value > 2 * (diff.se ?? 0) : diff.value > 0;
}

// --- the grading ------------------------------------------------------------------------------------

const STEP7_PARTLESS = ["J0", "JF"] as const;

/** The clause row of a probe-style reading, its pass rule and its expected sign. */
interface ProbeDef {
  readonly id: string;
  readonly what: string;
  readonly hi: string;
  readonly lo: string;
  readonly metric: Metric;
  /** A row that reads grounding flags: its metric under AM-21's grounding answer (`metric` is CALL's). */
  readonly byGrounding?: (grounding: string) => Metric;
  readonly rule: "NEVER_RISES" | "RISES" | "FALLS" | "PRINTED";
  readonly expected: string;
  /** The definition FL3 filed for the row (`S7_FL3_FILED`), printed beside it. */
  readonly filedAs?: keyof typeof S7_FL3_FILED;
  /** Read only under this tackle-box answer (AM-21: the box-feel row's pair). */
  readonly tackleBox?: string;
  /** Sacks alone printed beside (AM-21: beside the sacks plus grounding flags row). */
  readonly sacksBeside?: true;
}

/** The readings AM-20 `probes` and AM-21 `probes` add to the filed clauses, each against its own base. */
export const S7_PROBES: readonly ProbeDef[] = Object.freeze([
  { id: "J22/J21 sacks", what: "J22 against J21 never raises sacks per dropback", hi: "J22", lo: "J21", metric: sackRate, rule: "NEVER_RISES", expected: "rises (INFERRED)" },
  { id: "J27/J23 sidestep", what: "J27 against J23 lowers SIDESTEP's won share", hi: "J27", lo: "J23", metric: sidestepWonShare, rule: "FALLS", expected: "falls" },
  { id: "J24/J0 early", what: "J24 against J0 raises the EARLY share", hi: "J24", lo: "J0", metric: earlyShareOf, rule: "RISES", expected: "rises" },
  { id: "J24/J0 sacks", what: "J24 against J0 never raises sacks", hi: "J24", lo: "J0", metric: sackRate, rule: "NEVER_RISES", expected: "falls (INFERRED)" },
  { id: "J26/J25 throwaway", what: "J26 against J25 raises the THROWAWAY share of :contact picks", hi: "J26", lo: "J25", metric: throwawayContactShare, rule: "RISES", expected: "rises" },
  { id: "J26/J25 sacks", what: "J26 against J25 never raises sacks", hi: "J26", lo: "J25", metric: sackRate, rule: "NEVER_RISES", expected: "falls (INFERRED)" },
  { id: "J20/J19 sound", what: "J20 against J19 raises the share of SOUND picks", hi: "J20", lo: "J19", metric: soundShare, rule: "RISES", expected: "rises" },
  { id: "J12/J11 sidestep", what: "J12 against J11 raises SIDESTEP's won share (own output)", hi: "J12", lo: "J11", metric: sidestepWonShare, rule: "RISES", expected: "rises" },
  { id: "J12/J11 throwaway", what: "J12 against J11 raises the THROWAWAY share of :contact picks (own output)", hi: "J12", lo: "J11", metric: throwawayContactShare, rule: "RISES", expected: "rises" },
  { id: "J16/J15 fight", what: "J16 against J15 raises the FIGHT share of :contact picks (own output)", hi: "J16", lo: "J15", metric: fightShare, rule: "RISES", expected: "rises" },
  { id: "J18/J17 fight", what: "J18 against J17 raises the FIGHT share of :contact picks (own output)", hi: "J18", lo: "J17", metric: fightShare, rule: "RISES", expected: "rises" },
  { id: "JF5/JF4 sacks+grounding", what: "JF5 against JF4, sacks plus grounding flags per dropback never rise", hi: "JF5", lo: "JF4", metric: sacksPlusGroundingUnder("CALL"), byGrounding: sacksPlusGroundingUnder, rule: "NEVER_RISES", expected: "either way", filedAs: "groundingFlagsRow", sacksBeside: true },
  { id: "JF7/JF6 sacks+grounding", what: "JF7 against JF6, sacks plus grounding flags per dropback never rise", hi: "JF7", lo: "JF6", metric: sacksPlusGroundingUnder("CALL"), byGrounding: sacksPlusGroundingUnder, rule: "NEVER_RISES", expected: "falls", filedAs: "groundingFlagsRow", sacksBeside: true },
  { id: "JF7/JF6 grounding", what: "JF7 against JF6, grounding flags alone, printed with their direction and not graded", hi: "JF7", lo: "JF6", metric: groundingFlagsUnder("CALL"), byGrounding: groundingFlagsUnder, rule: "PRINTED", expected: "may rise (AM-20 readings.expected: few, printed apart)" },
  { id: "JF9/JF8 grounding", what: "JF9 against JF8, grounding flags, printed and not graded", hi: "JF9", lo: "JF8", metric: groundingFlagsUnder("CALL"), byGrounding: groundingFlagsUnder, rule: "PRINTED", expected: "none filed (they differ by chance alone, AM-21 readings.probes)" },
  { id: "JF5/JF4 box feel", what: "JF5 against JF4, the box-feel row: grounding flags never rise (under ONE_RATING)", hi: "JF5", lo: "JF4", metric: groundingFlagsUnder("CALL"), byGrounding: groundingFlagsUnder, rule: "NEVER_RISES", expected: "falls", filedAs: "boxFeelRow", tackleBox: "ONE_RATING" },
  { id: "JF11/JF10 box feel", what: "JF11 against JF10, the box-feel row: grounding flags never rise (under TWO_JUDGMENTS)", hi: "JF11", lo: "JF10", metric: groundingFlagsUnder("CALL"), byGrounding: groundingFlagsUnder, rule: "NEVER_RISES", expected: "falls", filedAs: "boxFeelRow", tackleBox: "TWO_JUDGMENTS" },
]);

export function gradeStep7(x: GradeStep7Inputs): Step7Grade {
  const { records, file, guard, oneSet } = x;
  const sets: readonly SeedSet[] = oneSet === undefined ? SEED_SETS : [oneSet];
  const graded: SeedSet = oneSet ?? STEP7_GRADED_SET;
  const at: At = (id, s) => records.get(id)?.[s];
  const lg = (id: string, s: SeedSet): Step7Record | undefined => {
    const r = at(id, s);
    return r === undefined || isBenchRecord(r) ? undefined : r;
  };
  const played = (ids: readonly string[]): boolean => ids.every((id) => sets.every((s) => at(id, s) !== undefined));
  const clauseOf = (id: string): BandClause | undefined => file.bands.clauses.find((c) => c.id === id);
  const clauses: Step6ClauseRow[] = [];
  const probes: Step6ClauseRow[] = [];
  const proofs: Step6ProofRow[] = [];
  const faults: string[] = [];
  const misses: string[] = [];
  const d6Misses: string[] = [];
  const splits: string[] = [];
  const breaches: string[] = [];
  const waits: string[] = [];
  const replays: string[] = [];
  const equality: string[] = [];
  const counts: string[] = [];
  const rule = guard.answers.neverRises;
  const leagueArms = (ids: readonly string[]): string[] => ids.filter((id) => sets.some((s) => lg(id, s) !== undefined));

  const clauseOrThrow = (id: string): BandClause => {
    const c = clauseOf(id);
    if (c === undefined) throw new Error(`ADR-089 step 7: the clause ${id} is not in the filing`);
    return c;
  };
  const notPlayed = (into: Step6ClauseRow[], id: string, arms: readonly string[], kind: BandClause["kind"], filed: string, needs: readonly string[] = arms): void => {
    into.push({ id, kind, arms, filed, values: [`not played: ${needs.filter((a) => sets.some((s) => at(a, s) === undefined)).join(", ")}`], verdict: "NOT PLAYED" });
  };

  /** A banded or directed clause on a difference or a level: graded on gen at the graded set, set 2 beside, flat beside with its direction. */
  const banded = (id: string, arms: readonly string[], read: (s: SeedSet, l: League) => Reading, change: (s: SeedSet, l: League) => number | null, note?: string, needs: readonly string[] = arms): MutableRow | undefined => {
    const c = clauseOrThrow(id);
    if (!played(needs)) {
      notPlayed(clauses, id, arms, c.kind, bandTextOf(c), needs);
      return undefined;
    }
    const values = sets.flatMap((s) =>
      LEAGUES.map((l) => {
        const r = read(s, l);
        return `${l} set ${String(s)} ${num(r.value)} (SE ${num(r.se)}${r.n === undefined ? "" : `, n ${String(r.n)}`}; ${INDEPENDENT_SE_LABEL})${r.beside === undefined ? "" : `; ${r.beside}`}`;
      }),
    );
    const flat = change(graded, "flat");
    const gen = change(graded, "gen");
    values.push(`flat moves ${dirWord(flat)} (${num(flat)}), gen ${dirWord(gen)} (${num(gen)}), each against the base`);
    const isGraded = c.kind === "graded" && oneSet === undefined;
    let verdict: Step7Verdict = "REPORTED";
    if (isGraded) {
      const p1 = passesClause(read(graded, "gen").value, c);
      const p2 = sets.includes(2) && graded !== 2 ? passesClause(read(2, "gen").value, c) : undefined;
      verdict = verdictWord(p1, p2);
      if (isFail(verdict)) misses.push(`${id}: gen set ${String(graded)} ${num(read(graded, "gen").value)} against ${bandTextOf(c)}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
      if (verdict === "PASS (split)") splits.push(`${id}: gen set 2 ${num(read(2, "gen").value)} lies outside ${bandTextOf(c)}`);
      if (sign(flat) !== 0 && sign(gen) !== 0 && sign(flat) !== sign(gen)) {
        d6Misses.push(`${id}: flat ${dirWord(flat)} (${num(flat)}) against gen ${dirWord(gen)} (${num(gen)}), each against the same arm (D6; sent to the owner, the verdict stands)`);
        values.push("D6 miss: flat moves against gen (sent to the owner with the graded misses; gen's verdict stands)");
      }
    }
    const row: MutableRow = { id, kind: c.kind, arms, filed: bandTextOf(c), values, verdict, ...(note === undefined ? {} : { note }) };
    clauses.push(row);
    return row;
  };

  /** A clause printed only. */
  const printed = (id: string, arms: readonly string[], lines: (s: SeedSet, l: League) => string, note?: string): void => {
    const c = clauseOrThrow(id);
    if (!played(arms)) return notPlayed(clauses, id, arms, c.kind, bandTextOf(c));
    clauses.push({ id, kind: c.kind, arms, filed: bandTextOf(c), values: sets.flatMap((s) => LEAGUES.map((l) => `${l} set ${String(s)} ${lines(s, l)}`)), verdict: "REPORTED", ...(note === undefined ? {} : { note }) });
  };

  /** A structural clause whose verdict is the proofs'; NOT PLAYED when none of its arms did. */
  const structural = (id: string, arms: readonly string[], problems: readonly string[] | undefined, detail: string | readonly string[]): void => {
    const c = clauseOrThrow(id);
    const on = leagueArms(arms).concat(arms.filter((a) => sets.some((s) => isBenchRecord(at(a, s)))));
    if (problems === undefined || on.length === 0) return notPlayed(clauses, id, arms, c.kind, c.text);
    const verdict: Step7Verdict = problems.length === 0 ? "PASS" : "FAIL";
    if (verdict === "FAIL") faults.push(`${id}: ${String(problems.length)} failing, first: ${problems[0] ?? ""}`);
    clauses.push({ id, kind: c.kind, arms: on, filed: c.text, values: [...(typeof detail === "string" ? [detail] : detail), ...problems.slice(0, 5)], verdict });
  };

  const between = (hi: string, lo: string, f: Metric) => (s: SeedSet, l: League): Reading => minus(f(lg(hi, s)!, l), f(lg(lo, s)!, l));
  const onArm = (arm: string, f: Metric) => (s: SeedSet, l: League): Reading => f(lg(arm, s)!, l);
  const valueOf = (read: (s: SeedSet, l: League) => Reading) => (s: SeedSet, l: League): number | null => read(s, l).value;
  /** Every played league record of `ids` on every league: `f`'s problems, prefixed. */
  const every = (ids: readonly string[], f: (r: Step7Record, l: League) => readonly string[]): string[] =>
    ids.flatMap((id) => sets.flatMap((s) => (lg(id, s) === undefined ? [] : LEAGUES.flatMap((l) => f(lg(id, s)!, l).map((p) => `${id} set ${String(s)} ${l}: ${p}`)))));
  const leagueIds = [...records.keys()].filter((id) => sets.some((s) => lg(id, s) !== undefined));
  const benchIds = [...records.keys()].filter((id) => sets.some((s) => isBenchRecord(at(id, s))));

  // --- the proofs ---------------------------------------------------------------------------------------
  const armsBinding = (proof: keyof typeof S7_PROOFS): string[] => {
    // An arm is read for a proof when its checked count is positive anywhere (the fold counts only what the arm carries).
    return leagueIds.filter((id) => sets.some((s) => LEAGUES.some((l) => (lg(id, s)?.s7[l].checked[proof] ?? 0) > 0)));
  };
  const proofProblems = new Map<string, string[]>();
  /** S-25's literal count, by route, on every arm (A2 prints it; it decides nothing). */
  const stepUpLiteral: string[] = [];
  for (const p of S7_PROOF_IDS) {
    let checked = 0;
    const problems: string[] = [];
    for (const id of leagueIds) {
      for (const s of sets) {
        const r = lg(id, s);
        if (r === undefined) continue;
        for (const l of LEAGUES) {
          checked += r.s7[l].checked[p] ?? 0;
          const f = r.s7[l].faults[p];
          if (f !== undefined && f.n > 0) problems.push(`${id} set ${String(s)} ${l}: ${String(f.n)} fault(s), first ${f.first.join("; ")}`);
        }
      }
    }
    if (p === "S-25") {
      // The step-up tally is read by #423's answer as AM-20 files it (A2, S7_FL3_FILED.stepUpSack): such sacks per 100
      // step-ups may not exceed H0's by more than two independent-arm SEs; the literal count is printed on every arm, and a
      // sack after a step-up on the horizon or the clock is not by itself a fault.
      const base = (l: League, s: SeedSet): Reading => {
        const h = lg("H0", s)?.s7[l].stepUp;
        return h === undefined ? { value: null, se: null } : rated(per100(h.sackedAfter, h.stepUps), h.stepUps);
      };
      for (const id of leagueIds) {
        for (const s of sets) {
          const r = lg(id, s);
          if (r === undefined) continue;
          for (const l of LEAGUES) {
            const t = r.s7[l].stepUp;
            stepUpLiteral.push(`${id} set ${String(s)} ${l}: ${String(t.sackedAfter)} sack(s) after a step-up in ${String(t.stepUps)} step-ups, ${String(t.onHorizon)} on the horizon and ${String(t.onClock)} on the clock`);
            if (id !== "H0") {
              const mine = rated(per100(t.sackedAfter, t.stepUps), t.stepUps);
              const b = base(l, s);
              const d = minus(mine, b);
              if (d.value !== null && d.se !== null && d.value > 2 * d.se) problems.push(`${id} set ${String(s)} ${l}: sacks after a step-up ${num(mine.value)} per 100 step-ups against H0's ${num(b.value)} (more than two SE)`);
            }
          }
        }
      }
    }
    proofProblems.set(p, problems);
    const verdict = problems.length > 0 ? "FAIL" : checked > 0 || p === "S-25" ? (leagueIds.length > 0 ? "PASS" : "NOT READ") : "NOT READ";
    if (problems.length > 0) faults.push(`${p}: ${String(problems.length)} failing, first: ${problems[0] ?? ""}`);
    proofs.push({ id: p, what: S7_PROOFS[p].what, arms: armsBinding(p), verdict, detail: problems.length === 0 ? `${String(checked)} play(s) read` : problems.slice(0, 5).join("; ") });
  }
  // Step 6's proofs on every step-7 arm (S-11, S-15 and S-20 are read as S-33 restates them on an arm with the hemmed-in pick).
  for (const p of S6_ON_S7) {
    let checked = 0;
    const problems: string[] = [];
    const restated = (S33_REPLACES as Readonly<Record<string, string>>)[p];
    for (const id of leagueIds) {
      for (const s of sets) {
        const r = lg(id, s);
        if (r === undefined) continue;
        for (const l of LEAGUES) {
          checked += r.s6[l].checked[p] ?? 0;
          const f = r.s6[l].faults[p];
          if (f !== undefined && f.n > 0) problems.push(`${id} set ${String(s)} ${l}: ${String(f.n)} fault(s), first ${f.first.join("; ")}`);
        }
      }
    }
    if (p === "S-14") {
      problems.push(...every(leagueIds, (r, l) => {
        const a = r.s4[l].s4.s6?.atEscape ?? 0;
        // The contact fold reads each play with the fold of its own stamp: step 4's M6 fold stops at a `pocket-1.s7` play
        // (`foldM6Step4Game`, `m6Contact.ts`: it counts it and reads no further, because the contact choice makes contacts
        // that are not FIGHT), so on a step-7 play the same contacts are the step-7 M6 fold's ESCAPE-site ones. The two
        // folds read disjoint plays (H0's, stamped step 6, only the first; a step-7 arm's, only the second).
        const siteEscape = Object.entries(r.s7[l].m6.bySiteBranch).reduce((n, [k, v]) => (k.startsWith("ESCAPE/") ? n + v : n), 0);
        const b = (r.s4[l].m6.atEscape ?? 0) + siteEscape;
        const c = r.s6[l].counts["contestsAtEscape"] ?? 0;
        return a === b && b === c ? [] : [`the contacts at the escape site: the s4 fold ${String(a)}, the contact fold ${String(b)}, the step-6 reading ${String(c)}`];
      }));
    }
    if (p === "S-18") problems.push(...every(leagueIds, (r, l) => (r.s5[l].extra.onRunDesperation > 0 ? [`${String(r.s5[l].extra.onRunDesperation)} desperation throw(s) after a clean break-out`] : [])));
    proofProblems.set(p, problems);
    const verdict = problems.length > 0 ? "FAIL" : checked > 0 ? "PASS" : "NOT READ";
    if (problems.length > 0) faults.push(`${p}: ${String(problems.length)} failing, first: ${problems[0] ?? ""}`);
    proofs.push({ id: p, what: `${S6_PROOFS[p].what}${restated === undefined ? "" : ` (on an arm with the hemmed-in pick, read as ${restated})`}`, arms: leagueIds, verdict, detail: problems.length === 0 ? `${String(checked)} play(s) read` : problems.slice(0, 5).join("; ") });
  }
  const foldCheck = (id: string, what: string, problems: readonly string[], arms: readonly string[]): void => {
    proofs.push({ id, what, arms, verdict: arms.length === 0 ? "NOT READ" : problems.length === 0 ? "PASS" : "FAIL", detail: arms.length === 0 ? "no arm played" : problems.length === 0 ? "clean" : problems.slice(0, 5).join("; ") });
    if (problems.length > 0) faults.push(`${id}: ${String(problems.length)} failing, first: ${problems[0] ?? ""}`);
  };
  foldCheck("rows:pocket", "the whole-play pocket and the rows' pocket agree on every dropback", every(leagueIds, (r, l) => (r.s6[l].rows.wholePlayPocketDisagreements > 0 ? [`${String(r.s6[l].rows.wholePlayPocketDisagreements)} dropback(s) in two pockets`] : [])), leagueIds);
  foldCheck("rows:contacts", "the in-pocket sack share of contacts from the metrics fold's counts equals the registered sack_share_of_contacts_in_out", every(leagueIds, (r, l) => {
    const a = contactsInOutOf(r as never, l).inShare;
    const b = rowValueOf(r as never, "sack_share_of_contacts_in_out", l);
    return a === b || (a !== null && b !== null && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b))) ? [] : [`the fold's ${num(a, 6)} against the row's ${num(b, 6)}`];
  }), leagueIds);
  // The realized-registration proof (AM-4, read as |z| at most 4 on every league and set) on J0.
  {
    const problems: string[] = [];
    const lines: string[] = [];
    for (const s of sets) {
      for (const l of LEAGUES) {
        const r = lg("J0", s);
        if (r === undefined) continue;
        const reg = (own(r, l).m7 as { readonly realized?: { readonly registrationsOverLooks?: { readonly looks: number; readonly registered: number; readonly expected: number; readonly z: number | null } } | null } | null)?.realized?.registrationsOverLooks;
        if (reg === undefined) {
          problems.push(`J0 set ${String(s)} ${l}: no realized-registration reading`);
          continue;
        }
        lines.push(`${l} set ${String(s)}: ${String(reg.registered)} registered of ${String(reg.looks)} looks, expected ${num(reg.expected)}, z ${num(reg.z)}`);
        if (reg.z === null || Math.abs(reg.z) > 4) problems.push(`J0 set ${String(s)} ${l}: |z| ${num(reg.z)} is above 4`);
      }
    }
    proofs.push({ id: "proof:realized-registration", what: "AM-4's proof: the looks' realized registrations match M7's expectation, |z| at most 4 (CHOSEN, AM-20 target)", arms: leagueArms(["J0"]), verdict: lines.length === 0 ? "NOT READ" : problems.length === 0 ? "PASS" : "FAIL", detail: [...lines, ...problems].join("; ") });
    if (problems.length > 0) faults.push(`proof:realized-registration: ${problems[0] ?? ""}`);
  }

  // --- X3 on J0's own streams -----------------------------------------------------------------------------
  let x3Problems: string[] | undefined;
  const x3Lines: string[] = [];
  if (played(["J0"])) {
    x3Problems = [];
    for (const s of sets) {
      for (const l of LEAGUES) {
        const f = lg("J0", s)!.s7[l].x3;
        if (f === null) {
          x3Problems.push(`J0 set ${String(s)} ${l}: no X3 fold`);
          continue;
        }
        const v = x3VerdictOf(f);
        x3Lines.push(`${l} set ${String(s)} ${v.verdict}: ${x3LineOf(f)}`);
        if (v.verdict !== "PASS") x3Problems.push(...v.problems.slice(0, 3).map((p) => `J0 set ${String(s)} ${l}: ${p}`), ...(v.verdict === "NOT READ" ? [`J0 set ${String(s)} ${l}: NOT READ (no look was read)`] : []));
      }
    }
    proofs.push({ id: X3_PROOF, what: "the permutation guard X3: each look's margin and band, and the look schedule, equal the drawn CHECKs with the call and disguise as played and permuted", arms: ["J0"], verdict: x3Problems.length === 0 ? "PASS" : "FAIL", detail: x3Lines.join("; ") });
  }

  // --- the replays, S-8' and the equalities -----------------------------------------------------------------
  const refs = x.references ?? new Map<string, object>();
  for (const s of sets) {
    const r = lg("H0", s);
    if (r === undefined || x.secondGrading === true) continue;
    const ref = refs.get(`H0.set${String(s)}`);
    if (ref === undefined) {
      replays.push(`H0 set ${String(s)}: no committed step-6 record to replay against`);
      faults.push(`S-7': H0 set ${String(s)} has no committed step-6 record to replay against`);
      continue;
    }
    for (const l of LEAGUES) {
      const differ = replayFieldsDifferingOnRecordKeys(r, ref, l);
      if (differ.length === 0) replays.push(`H0 set ${String(s)} ${l}: equals step 6's record on the record's own keys (the stamp, format, clock and fields the record lacks left out)`);
      else {
        replays.push(`H0 set ${String(s)} ${l}: differs from step 6's record in ${differ.join(", ")}`);
        faults.push(`S-7': H0 set ${String(s)} ${l} differs from step 6's record in ${differ.join(", ")}`);
      }
    }
  }
  const overlay = (id: string): string | undefined => sets.map((s) => at(id, s)?.stamp.overlayDigest).find((d) => d !== undefined);
  if (records.has("H0") && x.secondGrading !== true) {
    const ok = x.s6Digest !== undefined && overlay("H0") === x.s6Digest;
    replays.push(`S-8': H0's overlay digest ${String(overlay("H0"))} ${ok ? "equals" : "is not"} POCKET_1_S6_DIGEST ${String(x.s6Digest)}`);
    if (!ok) faults.push(`S-8': H0's overlay digest ${String(overlay("H0"))} is not POCKET_1_S6_DIGEST ${String(x.s6Digest)}`);
  }
  // JF is the design bundle (every part and the feel block on the recommended answers), so its overlay digest is
  // POCKET_1_S7_DIGEST (plan §8.2 S-8'); J0 is the same without the feel block and digests to its own.
  if (records.has("JF") && x.secondGrading !== true) {
    const ok = x.s7Digest !== undefined && overlay("JF") === x.s7Digest;
    replays.push(`S-8': JF's overlay digest ${String(overlay("JF"))} ${ok ? "equals" : "is not"} POCKET_1_S7_DIGEST ${String(x.s7Digest)}`);
    if (!ok) faults.push(`S-8': JF's overlay digest ${String(overlay("JF"))} is not POCKET_1_S7_DIGEST ${String(x.s7Digest)}`);
  }
  // S-31: JFE equals J0 byte for byte apart from PLAY_START.rules; JFT equals J0 game by game up to each game's first hemmed-in tick.
  for (const s of sets) {
    const j0 = lg("J0", s);
    for (const arm of ["JFE", "JFT"] as const) {
      const r = lg(arm, s);
      if (r === undefined || j0 === undefined) continue;
      for (const l of LEAGUES) {
        const a = j0.s7[l].equality;
        const b = r.s7[l].equality;
        const where = `${arm} against J0 set ${String(s)} ${l}`;
        if (a === null || b === null || a === undefined || b === undefined) {
          equality.push(`${where}: no digests`);
          faults.push(`S-31: ${where}: no digests`);
          continue;
        }
        if (a.games.length !== b.games.length) {
          equality.push(`${where}: ${String(a.games.length)} games against ${String(b.games.length)}`);
          faults.push(`S-31: ${where} played different game counts`);
          continue;
        }
        if (arm === "JFE") {
          const bad = a.games.flatMap((g, i) => (g === b.games[i] ? [] : [i]));
          equality.push(`${where}: ${String(a.games.length)} games compared, ${bad.length === 0 ? "equal byte for byte apart from PLAY_START.rules" : `${String(bad.length)} differ (the first: game ${String(bad[0])})`}`);
          if (bad.length > 0) faults.push(`S-31: ${where}: ${String(bad.length)} game(s) differ (the first: game ${String(bad[0])})`);
          continue;
        }
        let plays = 0;
        let dropbacks = 0;
        const bad: string[] = [];
        b.prefix?.forEach((p, i) => {
          plays += p.plays;
          dropbacks += p.dropbacks;
          if (p.at === null) {
            if (a.games[i] !== b.games[i]) bad.push(`game ${String(i)}: no hemmed-in tick, the whole game differs`);
          } else {
            const mine = a.eventHashes?.[i]?.slice(0, 4 * p.at);
            if (mine === undefined) bad.push(`game ${String(i)}: J0 kept no event hashes`);
            else if (mine !== p.hashes) bad.push(`game ${String(i)}: the first ${String(p.at)} events differ`);
          }
        });
        if (b.prefix === null || b.prefix === undefined) bad.push("JFT kept no prefix digests");
        if (b.fouls > 0) bad.push(`${String(b.fouls)} FOUL(s) written (grounding is none before the first hemmed-in tick)`);
        equality.push(`${where}: ${String(b.games.length)} games, ${String(plays)} plays and ${String(dropbacks)} dropbacks compared up to each game's first hemmed-in tick, no grounding on any play: ${bad.length === 0 ? "equal" : `${String(bad.length)} problem(s), the first: ${bad[0] ?? ""}`}`);
        if (bad.length > 0) faults.push(`S-31: ${where}: ${bad[0] ?? ""}`);
      }
    }
  }

  // --- M5-P: s7.mirror, J0M against J0 (AM-17, cut 2.491) -------------------------------------------------------
  let mirrorProblems: string[] | undefined;
  const mirrorLines: string[] = [];
  if (played(["J0", "J0M"])) {
    mirrorProblems = [];
    for (const l of LEAGUES) {
      const runs: M5Run[] = sets.flatMap((s) => [
        { league: l, set: s, mirrored: false, games: lg("J0", s)!.s7[l].m5 ?? [] },
        { league: l, set: s, mirrored: true, games: lg("J0M", s)!.s7[l].m5 ?? [] },
      ]);
      try {
        const p = m5PairedS7(l, runs);
        // Beside, never graded: each run's slides by side and the slides D15's tie left to parity (printed apart, `parityTiesOf`), the lean s7.mirror may show.
        const sides = runs.map((r) => {
          const d: Record<string, number> = {};
          for (const g of r.games) for (const [k, v] of Object.entries(g.s7?.directions ?? {})) d[k] = (d[k] ?? 0) + v;
          return `set${String(r.set)} ${r.mirrored ? "mirrored" : "unmirrored"} LEFT ${String(d["LEFT"] ?? 0)} RIGHT ${String(d["RIGHT"] ?? 0)}`;
        });
        mirrorLines.push(`${l} slides by side (beside, never graded): ${sides.join("; ")}; parity ties ${JSON.stringify(parityTiesOf(runs.filter((r) => r.league === l)))}`);
        for (const row of M5P_S7_ROWS) {
          const c = p.cells[row];
          const pool = c.pooled === null ? "no set in the pool" : `pooled difference ${num(c.pooled.difference, 4)} (SE ${num(c.pooled.se, 4)}, z ${num(c.pooled.z)})`;
          mirrorLines.push(`${l} ${row}: ${c.withinNoise === null ? "not read" : c.withinNoise ? "within noise" : "outside noise"}, ${pool}, cut ${num(M5P_S7_CUT, 3)}`);
          if (c.withinNoise === null) mirrorProblems.push(`${l} ${row} is not read by M5-P: no set has a denominator and a paired SE`);
          else if (!c.withinNoise) mirrorProblems.push(`${l} ${row} is outside M5-P's noise (cut ${num(M5P_S7_CUT, 3)})`);
        }
      } catch (e) {
        mirrorProblems.push(`${l}: M5-P refuses the pairing: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
  }

  // --- the one-roll order (AM-20 missAt7) ------------------------------------------------------------------------
  const oneRoll = (metric: Metric, expected: readonly [number, number] | undefined) => (s: SeedSet, l: League): string => {
    if (lg("J10", s) === undefined) return "J10 not played";
    const a = minus(metric(lg("J10", s)!, l), metric(lg("H0", s)!, l));
    const b = minus(metric(lg("J0", s)!, l), metric(lg("J10", s)!, l));
    return `J10 minus H0 ${num(a.value)} (SE ${num(a.se)}), J0 minus J10 ${num(b.value)} (SE ${num(b.se)})${expected === undefined ? "" : `, filed expectation for J0 minus J10 ${String(expected[0])} to ${String(expected[1])}`}`;
  };
  const oneRollNote = (id: string, metric: Metric, expected?: readonly [number, number]): string => {
    const c = clauseOrThrow(id);
    const line = (s: SeedSet): string => {
      if (lg("J10", s) === undefined || lg("H0", s) === undefined) return "J10 not played";
      const v = minus(metric(lg("J10", s)!, "gen"), metric(lg("H0", s)!, "gen")).value;
      return `on the one roll (J10 minus H0) the clause ${passesClause(v, c) ? "passes" : "fails"} at ${num(v)}`;
    };
    return `read first against the one-roll arm (AM-20 missAt7; ADR-089:3108): gen set ${String(graded)} ${line(graded)}; ${sets.map((s) => `set ${String(s)} gen: ${oneRoll(metric, expected)(s, "gen")}`).join("; ")}; ${ONE_ROLL_EXPECTED.notAFinding}`;
  };

  // --- the clauses ------------------------------------------------------------------------------------------------
  const J0H0 = ["J0", "H0"];
  const pressureRow = banded("s7.pressure", J0H0, between("J0", "H0", pressurePhysical), valueOf(between("J0", "H0", pressurePhysical)), oneRollNote("s7.pressure", pressurePhysical));
  const sackRow = banded("s7.sack", J0H0, between("J0", "H0", sackRate), valueOf(between("J0", "H0", sackRate)), oneRollNote("s7.sack", sackRate, ONE_ROLL_EXPECTED.sack as unknown as readonly [number, number]));
  const hitRow = banded("s7.hitOrSack", J0H0, between("J0", "H0", hitOrSackRate), valueOf(between("J0", "H0", hitOrSackRate)), oneRollNote("s7.hitOrSack", hitOrSackRate, ONE_ROLL_EXPECTED.hitOrSack as unknown as readonly [number, number]));
  if (pressureRow !== undefined && played(["J0", "H0"])) {
    pressureRow.values.push(
      ...sets.flatMap((s) =>
        LEAGUES.map((l) => {
          const d = (f: Metric): string => num(minus(f(lg("J0", s)!, l), f(lg("H0", s)!, l)).value);
          return `${l} set ${String(s)} the same difference on the three counts: ${ROW_RULE_LABEL} ${d(pressurePhysical)}, ${NEW_COUNT_LABEL} ${d(pressureNew)}, ${FLUSHED_COUNT_LABEL} ${d(pressureFlushed)} (expected: physical falls, new rises, flushed either way)`;
        }),
      ),
    );
  }
  void sackRow;
  void hitRow;
  banded("s7.pressuredReachingHit", J0H0, (s, l) => ({ ...between("J0", "H0", reachingHit)(s, l), beside: `J0's level ${num(reachingHit(lg("J0", s)!, l).value)} against H0's ${num(reachingHit(lg("H0", s)!, l).value)} and the real 48.8% (REAL); new count ${num(rowsOfShare(lg("J0", s)!, l, "pressured"))}, ${FLUSHED_COUNT_LABEL} ${num(rowsOfShare(lg("J0", s)!, l, "rusherGotCloseOrFlushed"))}` }), valueOf(between("J0", "H0", reachingHit)), "J0 beside H0; direction UP read on J0 minus H0; three counts beside");
  banded("s7.earlyShare", ["J0"], (s, l) => ({ ...onArm("J0", earlyShareOf)(s, l), beside: `J1's ${num(lg("J1", s) === undefined ? null : earlyShareOf(lg("J1", s)!, l).value, 4)} beside` }), (s, l) => onArm("J0", earlyShareOf)(s, l).value, "M7 on J0 as AM-4 restates it (a check of the setting, not the mechanism)", ["J0"]);
  // Probes the filing grades, each on the point estimate as filed.
  banded("s7.awarenessProbe.p2s", ["J12", "J11"], between("J12", "J11", p2sOf), valueOf(between("J12", "J11", p2sOf)), `J12 minus J11, P2S points, ${ROW_RULE_LABEL}`);
  banded("s7.awarenessProbe.clean", ["J12", "J11"], between("J12", "J11", pressurePhysical), valueOf(between("J12", "J11", pressurePhysical)), `J12 minus J11 on the physical count (the clean share rises as the count falls); the clean share's change is ${sets.map((s) => (played(["J12", "J11"]) ? `set ${String(s)} gen ${num(minus(cleanShare(lg("J12", s)!, "gen"), cleanShare(lg("J11", s)!, "gen")).value)}` : "n/a")).join(", ")}; beside, the new count ${played(["J12", "J11"]) ? num(minus(pressureNew(lg("J12", graded)!, "gen"), pressureNew(lg("J11", graded)!, "gen")).value) : "n/a"} and ${FLUSHED_COUNT_LABEL} ${played(["J12", "J11"]) ? num(minus(pressureFlushed(lg("J12", graded)!, "gen"), pressureFlushed(lg("J11", graded)!, "gen")).value) : "n/a"} (gen, graded set; expected: new rises, flushed either way)`);
  banded("s7.patienceProbe.pressure", ["J14", "J13"], between("J14", "J13", pressurePhysical), valueOf(between("J14", "J13", pressurePhysical)), `J14 minus J13 on the physical count; beside, the new count ${played(["J14", "J13"]) ? num(minus(pressureNew(lg("J14", graded)!, "gen"), pressureNew(lg("J13", graded)!, "gen")).value) : "n/a"} and ${FLUSHED_COUNT_LABEL} ${played(["J14", "J13"]) ? num(minus(pressureFlushed(lg("J14", graded)!, "gen"), pressureFlushed(lg("J13", graded)!, "gen")).value) : "n/a"} (gen, graded set; the flushed row is expected to rise by less than the physical count)`);
  banded("s7.patienceProbe.p2s", ["J14", "J13"], between("J14", "J13", p2sOf), valueOf(between("J14", "J13", p2sOf)), `J14 minus J13, P2S points, ${ROW_RULE_LABEL}`);
  const fightSplit = (hi: string, lo: string) => (s: SeedSet, l: League): string => (played([hi, lo]) ? `${hi} against ${lo}: contacts ${String(own(lg(hi, s)!, l).rows.contactPicks.n)} against ${String(own(lg(lo, s)!, l).rows.contactPicks.n)}, FIGHT share ${num(fightShare(lg(hi, s)!, l).value)} against ${num(fightShare(lg(lo, s)!, l).value)}, THROWAWAY with a hand on him ${String(own(lg(hi, s)!, l).rows.contactPicks.byChoice["THROWAWAY"] ?? 0)} against ${String(own(lg(lo, s)!, l).rows.contactPicks.byChoice["THROWAWAY"] ?? 0)}` : "not played");
  const agilitySacks = banded("s7.agilityProbe.sacks", ["J16", "J15"], between("J16", "J15", sackRate), valueOf(between("J16", "J15", sackRate)), "J16 minus J15, sacks per 100 dropbacks, graded on the point estimate as filed; the FIGHT split is printed so a FAIL can be laid on the choice or on the contest");
  if (agilitySacks !== undefined) agilitySacks.values.push(...sets.flatMap((s) => LEAGUES.map((l) => `${l} set ${String(s)} ${fightSplit("J16", "J15")(s, l)}`)), "the SE is printed above; a true move of 0 fails about half the time on the point estimate (INFERRED)");
  banded("s7.agilityProbe.sidestep", ["J16", "J15"], between("J16", "J15", sidestepWonShare), valueOf(between("J16", "J15", sidestepWonShare)), `J16 minus J15, SIDESTEP's won share; J10's won share ${played(["J10"]) ? num(sidestepWonShare(lg("J10", graded)!, "gen").value) : "n/a"} beside (ADR-089:3109)`);
  const strength = banded("s7.strengthProbe", ["J18", "J17"], between("J18", "J17", sackRate), valueOf(between("J18", "J17", sackRate)), "J18 minus J17, sacks per 100 dropbacks, graded on the point estimate as filed");
  if (strength !== undefined) strength.values.push(...sets.flatMap((s) => LEAGUES.map((l) => `${l} set ${String(s)} ${fightSplit("J18", "J17")(s, l)}`)));
  // The rating probes: four readings, each on its own pair, graded together.
  {
    const c = clauseOrThrow("s7.ratingProbes");
    const pairs: readonly (readonly [string, string])[] = [["J12", "J11"], ["J16", "J15"], ["J18", "J17"], ["J20", "J19"]];
    if (!played(pairs.flat())) notPlayed(clauses, "s7.ratingProbes", pairs.flat(), c.kind, bandTextOf(c));
    else {
      const values: string[] = [];
      let bad = 0;
      for (const [hi, lo] of pairs) {
        const d = between(hi, lo, sackRate);
        for (const s of sets) values.push(...LEAGUES.map((l) => `${hi} minus ${lo} ${l} set ${String(s)}: ${num(d(s, l).value)} (SE ${num(d(s, l).se)}; ${INDEPENDENT_SE_LABEL})`));
        if (!passesClause(d(graded, "gen").value, c)) {
          bad += 1;
          misses.push(`s7.ratingProbes: ${hi} minus ${lo}, gen set ${String(graded)} ${num(d(graded, "gen").value)} against ${bandTextOf(c)}`);
        }
      }
      const verdict: Step7Verdict = oneSet !== undefined ? "REPORTED" : bad === 0 ? "PASS" : "FAIL";
      clauses.push({ id: "s7.ratingProbes", kind: c.kind, arms: pairs.flat(), filed: bandTextOf(c), values, verdict, note: "four readings, each on its own pair (J12/J11, J16/J15, J18/J17, J20/J19), on the point estimate as filed" });
    }
  }
  // Reported rows.
  printed("s7.sidestepWon", ["J0"], (s, l) => `J0 ${num(sidestepWonShare(lg("J0", s)!, l).value)}%${lg("J3", s) === undefined ? "" : `, J3 ${num(sidestepWonShare(lg("J3", s)!, l).value)}%`}${lg("J10", s) === undefined ? "" : `, J10 ${num(sidestepWonShare(lg("J10", s)!, l).value)}%`} (stand-in 65.2%, MEASURED by the stand-in)`);
  // Structural clauses.
  const armsWith = (proof: keyof typeof S7_PROOFS): string[] => armsBinding(proof);
  structural("s7.oneSlide", armsWith("S-23"), proofProblems.get("S-23"), "S-23 on every arm with the slide");
  structural("s7.sidestepEligibility", armsWith("S-24"), proofProblems.get("S-24"), "S-24 on every arm with SIDESTEP");
  structural("s7.stepUpSack", leagueIds, proofProblems.get("S-25"), [`S-25 read by #423's answer as AM-20 files it (${guard.answers.stepUpSack}: ${S7_FL3_FILED.stepUpSack}); the tally is on every arm`, ...stepUpLiteral.map((x) => `the literal count, by route: ${x}`)]);
  structural("s7.alarmMix", armsWith("S-26"), proofProblems.get("S-26"), alarmMixLines(leagueIds, lg, graded));
  structural("s7.contactBranches", armsWith("S-27"), proofProblems.get("S-27"), contactLines(leagueIds, lg, graded));
  structural("s7.x3", ["J0"], x3Problems, x3Lines.length === 0 ? "the X3 shadow check on J0's own streams" : x3Lines);
  structural("s7.mirror", ["J0", "J0M"], mirrorProblems, mirrorLines.length > 0 ? [`M5-P (AM-17: paired by game, the two seed sets pooled, a cell within noise at |z| at most ${num(M5P_S7_CUT, 3)})`, ...mirrorLines] : "M5-P on the slide's direction and the slide-sooner rule, J0M against J0");
  {
    const info = ["J8", "J9", "J10"];
    const ran = info.filter((a) => sets.every((s) => lg(a, s) !== undefined));
    if (x.secondGrading === true && ran.length < info.length) notPlayed(clauses, "s7.informationArms", info, clauseOrThrow("s7.informationArms").kind, clauseOrThrow("s7.informationArms").text);
    else structural("s7.informationArms", info, ran.length === info.length ? [] : [`not played: ${info.filter((a) => !ran.includes(a)).join(", ")}`], info.flatMap((a) => (ran.includes(a) ? [`${a}: sacks ${num(sackRate(lg(a, graded)!, "gen").value)}, hit-or-sack ${num(hitOrSackRate(lg(a, graded)!, "gen").value)}, ${ROW_RULE_LABEL} ${num(pressurePhysical(lg(a, graded)!, "gen").value)} (gen, set ${String(graded)}; run and printed, nothing predicted)`] : [])));
  }
  // The bench.
  const benchRow = (id: string, s: SeedSet, a: "INTERIOR" | "EDGE"): NoReceiverRow | undefined => {
    const r = at(id, s);
    return isBenchRecord(r) ? r.bench.rows.find((row) => row.alignment === a) : undefined;
  };
  const gapOf = (id: string, s: SeedSet): number | null => {
    const i = benchRow(id, s, "INTERIOR");
    const e = benchRow(id, s, "EDGE");
    return i === undefined || e === undefined || e.sacksPct === 0 ? null : i.sacksPct / e.sacksPct;
  };
  const benchClause = (id: string, arms: readonly string[], value: (s: SeedSet) => number | null, beside: (s: SeedSet) => string, note: string): void => {
    const c = clauseOrThrow(id);
    if (!played(arms)) return notPlayed(clauses, id, arms, c.kind, bandTextOf(c));
    const values = sets.map((s) => `set ${String(s)} ${num(value(s), 3)}; ${beside(s)}`);
    let verdict: Step7Verdict = "REPORTED";
    if (c.kind === "graded" && oneSet === undefined) {
      verdict = verdictWord(passesClause(value(graded), c), sets.includes(2) && graded !== 2 ? passesClause(value(2), c) : undefined);
      if (isFail(verdict)) misses.push(`${id}: set ${String(graded)} ${num(value(graded), 3)} against ${bandTextOf(c)}`);
      if (verdict === "PASS (split)") splits.push(`${id}: set 2 ${num(value(2), 3)} lies outside ${bandTextOf(c)}`);
    }
    clauses.push({ id, kind: c.kind, arms, filed: bandTextOf(c), values, verdict, note });
  };
  benchClause("s7.bench.gap", ["JB0", "JBH"], (s) => gapOf("JB0", s), (s) => `JBH's gap ${num(gapOf("JBH", s), 3)}; interior ${num(benchRow("JB0", s, "INTERIOR")?.sacksPct, 2)}% and edge ${num(benchRow("JB0", s, "EDGE")?.sacksPct, 2)}% on JB0, time left at the snap ${num(benchRow("JB0", s, "INTERIOR")?.leftAtSnapMean, 2)} s`, "interior over edge sack rate on the never-finds-a-receiver bench, the flat-60 passer (a ratio, at most 2)");
  benchClause("s7.bench.interior", ["JBP"], (s) => benchRow("JBP", s, "INTERIOR")?.sacksPct ?? null, (s) => `TECH:74 measured 48.20% interior (MEASURED there); JBPH interior ${num(benchRow("JBPH", s, "INTERIOR")?.sacksPct)}%`, "the poised passer, interior free-runner sack rate in percent");
  benchClause(
    "s7.bench.edgeFree",
    ["JBP", "JBPH"],
    (s) => {
      const a = benchRow("JBP", s, "EDGE")?.sacksPct;
      const b = benchRow("JBPH", s, "EDGE")?.sacksPct;
      return a === undefined || b === undefined ? null : a - b;
    },
    (s) => `JBP edge ${num(benchRow("JBP", s, "EDGE")?.sacksPct, 2)}% against JBPH ${num(benchRow("JBPH", s, "EDGE")?.sacksPct, 2)}% (TECH:74 measured 1.17% edge for him; direction UP, reported)`,
    "edge free-runner sack rate, JBP minus JBPH, in points",
  );
  void s7BenchRow;
  // Reported structural rows the filing lists.
  printed("s7.intByClass", ["J0"], (s, l) => `see the guard: J0's interceptions by throw class against H0's, ${guardRowSummary(guardRowsS7(at, guard, [s], oneSet), "J0", l)}`, "interceptions by class under guard.byClass (D28; AM-16)");
  // The guard pairs, then the ledger.
  const guardRows = guardRowsS7(at, guard, sets, oneSet);
  for (const g of guardRows) if (g.role === "graded" && g.verdict === "BREACH") breaches.push(`${g.arm} against ${g.against}, ${g.league}: ${g.breaches.join(", ")}`);
  for (const [id, what] of [["guard.mix", "league-wide"], ["guard.byClass", "class"]] as const) {
    const c = clauseOrThrow(id);
    const rows = guardRows.filter((g) => g.role === "graded");
    const hit = rows.filter((g) => g.breaches.some((b) => (what === "league-wide" ? b === "league-wide" : b !== "league-wide")));
    const verdict: Step7Verdict = rows.length === 0 || rows.every((g) => g.verdict === "NOT PLAYED") ? "NOT PLAYED" : oneSet !== undefined ? "REPORTED" : hit.length > 0 ? "FAIL" : "PASS";
    clauses.push({ id, kind: c.kind, arms: [...new Set(rows.map((g) => g.arm).concat(rows.map((g) => g.against)))], filed: guard.guardEntry, values: rows.map((g) => `${g.arm} against ${g.against} ${g.league} ${g.verdict} (Z ${num(g.Z)})`), verdict, note: `under ${guard.guardEntry}, the S5 class view` });
  }
  const ledger = ["s7.pressure", "s7.sack", "s7.hitOrSack", "s7.ratingProbes", "s7.patienceProbe.pressure", "s7.patienceProbe.p2s", "s7.stepUpSack", "s7.x3"];
  {
    const rowsOfLedger = ledger.map((id) => clauses.find((c) => c.id === id));
    const ledgerC = clauseOrThrow("s7.falsifiers");
    const anyNotPlayed = rowsOfLedger.some((c) => c === undefined || c.verdict === "NOT PLAYED");
    const failed = rowsOfLedger.filter((c): c is Step6ClauseRow => c !== undefined && isFail(c.verdict) || c !== undefined && c.verdict === "FAIL");
    clauses.push({ id: "s7.falsifiers", kind: ledgerC.kind, arms: ["J0"], filed: ledgerC.text, values: rowsOfLedger.map((c, i) => `${ledger[i]!}: ${c?.verdict ?? "NOT PLAYED"}`), verdict: anyNotPlayed ? "NOT PLAYED" : oneSet !== undefined ? "REPORTED" : failed.length > 0 ? "FAIL" : "PASS", note: "the ledger: a FAIL of any is step 7 falsified, a graded miss and never a fault" });
    if (!anyNotPlayed && oneSet === undefined && failed.length > 0) misses.push(`s7.falsifiers: ${failed.map((c) => c.id).join(", ")}`);
  }

  // --- the added probe readings (AM-20 and AM-21), graded by their rules ------------------------------------------------
  for (const def of S7_PROBES) {
    if (def.tackleBox !== undefined && def.tackleBox !== guard.answers.tackleBox) continue;
    const arms = [def.hi, def.lo];
    const kind = def.rule === "PRINTED" ? "reported" : "graded";
    if (!played(arms)) {
      probes.push({ id: def.id, kind, arms, filed: def.what, values: [`not played: ${arms.filter((a) => sets.some((s) => at(a, s) === undefined)).join(", ")}`], verdict: "NOT PLAYED" });
      continue;
    }
    const d = between(def.hi, def.lo, def.byGrounding?.(guard.answers.grounding) ?? def.metric);
    const passes = (s: SeedSet): boolean => {
      const r = d(s, "gen");
      if (def.rule === "NEVER_RISES") return !neverRisesFails(r, rule);
      return def.rule === "RISES" ? sign(r.value) > 0 : sign(r.value) < 0;
    };
    const values = sets.flatMap((s) => LEAGUES.map((l) => `${l} set ${String(s)} ${num(d(s, l).value)} (SE ${num(d(s, l).se)}; ${INDEPENDENT_SE_LABEL})`));
    if (def.filedAs !== undefined) values.push(`as filed: ${S7_FL3_FILED[def.filedAs]} (grounding ${guard.answers.grounding})`);
    if (def.sacksBeside === true) {
      const sacks = between(def.hi, def.lo, sackRate);
      values.push(`sacks alone beside: ${sets.flatMap((s) => LEAGUES.map((l) => `${l} set ${String(s)} ${num(sacks(s, l).value)}`)).join(", ")}`);
    }
    if (def.rule === "NEVER_RISES") values.push(`graded by rule.answers.neverRises ${rule}; point-estimate verdict beside: ${sets.map((s) => `set ${String(s)} gen ${(d(s, "gen").value ?? 1) > 0 ? "rises" : "does not rise"}`).join(", ")}; a true move of 0 fails about half the time on the point estimate (INFERRED)`);
    values.push(`expected: ${def.expected} (AM-20 readings.expected, deciding nothing)`);
    const flat = d(graded, "flat").value;
    const gen = d(graded, "gen").value;
    let verdict: Step7Verdict = "REPORTED";
    if (oneSet === undefined && def.rule !== "PRINTED") {
      verdict = verdictWord(passes(graded), sets.includes(2) && graded !== 2 ? passes(2) : undefined);
      if (isFail(verdict)) misses.push(`s7.probe ${def.id}: gen set ${String(graded)} ${num(gen)} (${def.what})`);
      if (verdict === "PASS (split)") splits.push(`s7.probe ${def.id}: gen set 2 ${num(d(2, "gen").value)} fails ${def.what}`);
      if (sign(flat) !== 0 && sign(gen) !== 0 && sign(flat) !== sign(gen)) d6Misses.push(`s7.probe ${def.id}: flat ${dirWord(flat)} (${num(flat)}) against gen ${dirWord(gen)} (${num(gen)}), each against the probe's lower arm (D6; sent to the owner, the verdict stands)`);
    }
    probes.push({ id: def.id, kind, arms, filed: def.what, values, verdict });
  }

  // --- counts beside the clauses -------------------------------------------------------------------------------------------
  for (const id of leagueIds) {
    for (const s of sets) {
      const r = lg(id, s);
      if (r === undefined) continue;
      for (const l of LEAGUES) {
        const f = own(r, l);
        const rows = rowsOfS7(r, l) as Readonly<Record<string, unknown>>;
        const nc = rows["newCount"] as { readonly bail?: { readonly picks: number; readonly onClean: number; readonly reacting: number; readonly pressuredOnlyByBail: number; readonly per100: number | null } } | undefined;
        const g = f.feel.grounding;
        const real = 1.21;
        counts.push(
          `${id} set ${String(s)} ${l}: dropbacks ${String(f.rows.dropbacks)}; ${ROW_RULE_LABEL} ${num(pressurePhysical(r, l).value)} per 100, ${NEW_COUNT_LABEL} (the new count) ${num(pressureNew(r, l).value)}, ${FLUSHED_COUNT_LABEL} ${num(pressureFlushed(r, l).value)}, flushed ${num(per100(f.rows.flushed, f.rows.dropbacks))} per 100; ` +
            `bails ${String(nc?.bail?.picks ?? f.rows.bails.picks)} (${String(f.rows.bails.onClean)} on a clean status; ${String(f.rows.bails.reacting)} reacting, counted in (a) only when the response reacts; ${String(f.rows.bails.pressuredOnlyByBail)} dropbacks pressured by a bail alone); ` +
            `step-ups ${String(f.stepUp.stepUps)} in ${String(f.stepUp.plays)} plays, sacked after ${String(f.stepUp.sackedAfter)} (clock ${String(f.stepUp.onClock)}, horizon ${String(f.stepUp.onHorizon)}); ` +
            `grounding: ${String(g.fouls)} FOUL(s) and ${String(g.flagged)} flag(s) per ${String(f.feel.snaps)} snaps (${num(per100(g.fouls, f.feel.snaps) === null ? null : 10 * per100(g.fouls, f.feel.snaps)!)} per 1,000; ${String(g.wrongThrowaways)} wrong throwaways counted, ${num(per100(g.wrongThrowaways, f.feel.dropbacks) === null ? null : 10 * per100(g.wrongThrowaways, f.feel.dropbacks)!)} per 1,000 dropbacks) beside the real ${String(real)} per 1,000 snaps (REAL, ADR-093:541)`,
        );
      }
    }
  }
  for (const id of ["J0"] as const) {
    for (const s of sets) {
      const r = lg(id, s);
      if (r === undefined) continue;
      for (const l of LEAGUES) {
        const delay = (rowsOfS7(r, l)["ownOutputs"] as { readonly wonDodgeDelayBySpeedThird?: unknown } | undefined)?.wonDodgeDelayBySpeedThird;
        counts.push(`${id} set ${String(s)} ${l}: the won dodge's delay by the rusher's Speed third (never falls as Speed rises; thirds are terciles of Speed among the rushers in the threats read): ${canonicalise((delay ?? null) as JsonValue)}`);
      }
    }
  }
  for (const id of benchIds) for (const s of sets) {
    const r = at(id, s);
    if (isBenchRecord(r)) counts.push(`${id} set ${String(s)}: bench rows ${r.bench.rows.map((row) => `${row.alignment} sacks ${num(row.sacksPct)}% of ${String(row.plays)} plays (${String(row.notExact)} not exact; time left at the snap ${num(row.leftAtSnapMean, 2)} s)`).join("; ")}`);
  }
  void leagueArms;

  waits.push(
    "R-1 (the golden digests) is not played by this harness: it runs as `--digests` (the S7_PIN_ARM_IDS configurations, no cache, in two processes whose outputs must be byte-identical); R-2's pins (POCKET_1_S7_PINS) are recorded after it",
    x.secondGrading === true ? "this is the second grading at T6 (AM-18 secondGrading); its replays and S-8' are the second pass's checks" : "the second grading at the winning clock (AM-18 secondGrading) runs after the relocated 5b",
    "step 3's late-man check stays off step-7 streams (s7LateMan.ts)",
    "X3 is a shadow check on J0's own streams: the drawn CHECKs against calibration's restated look function and scheduler, once with the play's call and disguise and once permuted",
  );

  return {
    sections: {
      ...(oneSet === undefined ? {} : { oneSet }),
      amendments: { digest: guard.digest, guard: guard.guardEntry, mirror: guard.mirrorEntry, readings: guard.readingsEntries, answers: guard.answers },
      clauses,
      probes,
      proofs,
      guard: guardRows,
      replays,
      equality,
      expected: [...S7_EXPECTED],
      counts,
      filed: Object.entries(S7_FL3_FILED).map(([k, v]) => `${k}: ${v}`),
      waits,
      outcome: { faults, breaches, misses, d6Misses, splits },
    },
  };
}

/** One of the count rows' shares from the rows (rusherGotClose, pressured, rusherGotCloseOrFlushed), the share reaching a hit-or-sack. */
function rowsOfShare(r: Step7Record, l: League, which: "pressured" | "rusherGotCloseOrFlushed"): number | null {
  const c = which === "pressured" ? r.s7[l].rows.newCount : r.s7[l].rows.physicalOrFlushed;
  return per100(c.hitOrSack, c.pressured);
}

function alarmMixLines(ids: readonly string[], lg: (id: string, s: SeedSet) => Step7Record | undefined, s: SeedSet): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const r = lg(id, s);
    if (r === undefined || (r.s7.gen.m4.alarms ?? 0) === 0) continue;
    const m = r.s7.gen.m4;
    out.push(`${id} gen set ${String(s)}: ${String(m.alarms)} alarm(s), ${String(m.fired)} fired, ${String(m.folded)} folded into must act's tick (D36)`);
  }
  return out.length === 0 ? ["M4: the alarm mix on every arm with the alarm"] : out;
}

function contactLines(ids: readonly string[], lg: (id: string, s: SeedSet) => Step7Record | undefined, s: SeedSet): string[] {
  const out: string[] = [];
  for (const id of ids) {
    const r = lg(id, s);
    if (r === undefined) continue;
    const c = r.s7.gen.rows.contactPicks;
    if (c.n === 0) continue;
    out.push(`${id} gen set ${String(s)}: ${String(c.n)} :contact pick(s), ${canonicalise(c.byChoice as unknown as JsonValue)}`);
  }
  return out.length === 0 ? ["M6: the contact branches on every arm with the contact choice"] : out;
}

// --- the guard (AM-16) -------------------------------------------------------------------------------------------------

function sideOf(r: Step7Record, l: League): GuardSide {
  return { all: guardAllOf(r.s5[l].guard), byClass: Object.fromEntries(Object.entries(r.s5[l].guard).map(([cls, cell]) => [cls, { aimedByBin: cell.aimedByBin, interceptions: cell.interceptions } satisfies IntMix])) };
}

const guardRowSummary = (rows: readonly Step7GuardRow[], arm: string, l: League): string => {
  const g = rows.find((x) => x.arm === arm && x.league === l);
  return g === undefined ? "not read" : `${g.verdict}${g.Z === null ? "" : ` (Z ${num(g.Z)})`}`;
};

/**
 * AM-16's guard: the graded pairs of its map (J0 and JF against H0, class view S5), then every other
 * step-7 arm against its base, unguarded, with its Z; equal dials skipped by rule; the splits printed.
 */
export function guardRowsS7(at: At, guard: Step7Guard, sets: readonly SeedSet[], oneSet?: SeedSet): Step7GuardRow[] {
  const out: Step7GuardRow[] = [];
  const leagueAt = (id: string, s: SeedSet): Step7Record | undefined => {
    const r = at(id, s);
    return r === undefined || isBenchRecord(r) ? undefined : r;
  };
  const pairs: { arm: string; base: string; role: Step7GuardRow["role"] }[] = [
    ...Object.entries(guard.bases).flatMap(([arm, base]) => (base === undefined ? [] : [{ arm, base: String(base), role: "graded" as const }])),
    ...STEP7_ARM_DEFS.filter((d) => d.id in guard.bases === false && d.step7.kind === "league" && d.base !== undefined).map((d) => ({ arm: d.id as string, base: String(d.base), role: "unguarded" as const })),
  ];
  for (const { arm, base, role } of pairs) {
    for (const l of LEAGUES) {
      const bySet = (id: string): Partial<Record<SeedSet, GuardSide>> => Object.fromEntries(sets.flatMap((s) => (leagueAt(id, s) === undefined ? [] : [[s, sideOf(leagueAt(id, s)!, l)]])));
      if (!sets.some((s) => leagueAt(arm, s) !== undefined) || !sets.some((s) => leagueAt(base, s) !== undefined)) {
        if (role === "graded") out.push({ arm, against: base, league: l, role, verdict: "NOT PLAYED", Z: null, breaches: [], lines: [] });
        continue;
      }
      const dial = (id: string): string | undefined => sets.map((s) => at(id, s)?.stamp.overlayDigest).find((d) => d !== undefined);
      const a = dial(arm);
      const def = step7ArmDef(arm);
      if (guard.skipEqualDials && a !== undefined && skipsEqualDials({ skipEqualDials: true }, a, dial(base) ?? "") && def?.step7.ratings === undefined && def?.step7.mirror !== true) {
        out.push({ arm, against: base, league: l, role, verdict: "SKIPPED (equal dials, skipEqualDials)", Z: null, breaches: [], lines: [] });
        continue;
      }
      const reading = am1ArmReading(bySet(base), bySet(arm), STEP5_GUARD_CLOCK, guard.lines);
      const verdict = role === "unguarded" ? "unguarded" : reading.graded && oneSet === undefined ? (reading.breaches.length > 0 ? "BREACH" : "PASS") : "REPORTED";
      const line = (name: string, rd: (typeof reading)["league"]): string =>
        `${name}: Z ${num(rd.Z)}, minimum breaching mean excess ${num(rd.eStar, 3)}, mean excess ${num(rd.meanExcess, 3)}; ${rd.sets.map((st) => `set ${String(st.seedSet)} rise ${num(st.rise, 3)} allowed ${num(st.allowed, 3)} SE ${num(st.se, 3)}`).join(", ")}`;
      const splits = Object.entries(guard.rule.reportedSplits ?? {}).map(([cls, names]) =>
        `${cls}: ${(names ?? []).map((n) => sets.map((s) => {
          const c = leagueAt(arm, s)?.s5[l].splits[`${cls}/${n}`];
          return c === undefined ? `${n} set ${String(s)} n/a` : `${n} set ${String(s)} ${String(c.interceptions)} INT of ${String(c.aimed)}`;
        }).join(", ")).join("; ")}`,
      );
      out.push({ arm, against: base, league: l, role, verdict, Z: reading.league.Z, breaches: role === "graded" ? reading.breaches : [], lines: ["the release clock: raw seconds on both sides (AM-8, restated by AM-12)", line("league-wide", reading.league), ...reading.classes.flatMap((c) => (c.reading === undefined ? [] : [line(c.cls, c.reading)])), ...splits] });
    }
  }
  return out;
}

// --- the report and the measures ---------------------------------------------------------------------------------------

export interface Step7ReportHeader {
  readonly filedDigest: string;
  readonly fingerprint: string;
  readonly commits: readonly string[];
  readonly node: string;
  readonly caller: string;
  readonly pr33: string;
}

/** What failed first: the first build fault, else the first breach, else the first graded miss. */
export function firstFailureOf7(o: Step7Outcome): string {
  return o.faults[0] ?? o.breaches[0] ?? o.misses[0] ?? "nothing";
}

export function renderStep7Report(grade: Step7Grade, header: Step7ReportHeader): string {
  const s = grade.sections;
  const o = s.outcome;
  const lines: string[] = [];
  lines.push(`# ADR-089 step 7: the alarm, sight and the slide${s.oneSet === undefined ? "" : `, seed set ${String(s.oneSet)} only (reported, never graded)`}`);
  lines.push("");
  lines.push(`pocket-1.s7 on the league and its bench arms, behind their switch, which nothing plays by default. Stamped beside every record: ${STEP7_CLOCK_LABEL}. Every pressure-keyed row reads the physical count, "${ROW_RULE_LABEL}", with the new count ("${NEW_COUNT_LABEL}") and the flushed count ("${FLUSHED_COUNT_LABEL}") beside it.`);
  lines.push("");
  lines.push(`- filing: ${header.filedDigest}; amendments at step 7: ${s.amendments.digest} (the guard ${s.amendments.guard}; the mirror ${s.amendments.mirror}; the readings ${s.amendments.readings.join(", ")})`);
  lines.push(`- answers: neverRises ${s.amendments.answers.neverRises}; stepUpSack ${s.amendments.answers.stepUpSack} (#423's answer as AM-20 files it, the Orchestrator's reading, shown); tackle box ${s.amendments.answers.tackleBox}; grounding ${s.amendments.answers.grounding}; guess on the tick ${s.amendments.answers.guessTick}`);
  lines.push(`- fingerprint: ${header.fingerprint}; commit: ${header.commits.join(", ")}; node ${header.node}; caller ${header.caller}; ${STEP7_CLOCK_LABEL}`);
  lines.push(`- PR #33: ${header.pr33}`);
  lines.push(`- what failed first: ${firstFailureOf7(o)}`);
  lines.push(`- outcome: ${String(o.faults.length)} build fault(s), ${String(o.breaches.length)} guard breach(es), ${String(o.misses.length)} graded miss(es), ${String(o.d6Misses.length)} D6 miss(es), ${String(o.splits.length)} split(s)`);
  lines.push("");
  const section = (title: string, body: readonly string[]): void => {
    lines.push(`## ${title}`, "", ...(body.length === 0 ? ["none"] : body), "");
  };
  const clauseLines = (rows: readonly Step6ClauseRow[]): string[] => rows.map((c) => `- **${c.id}** (${c.kind}; ${c.arms.join(", ")}; filed ${c.filed}): **${c.verdict}**${c.note === undefined ? "" : `. ${c.note}`}\n${c.values.map((v) => `  - ${v}`).join("\n")}`);
  section("Expected signs, filed before the arms (deciding nothing)", s.expected.map((e) => `- ${e}`));
  section("The clauses", clauseLines(s.clauses));
  section("The probe readings AM-20 and AM-21 add", clauseLines(s.probes));
  section("The proofs and fold checks (R-3; a failure is a build fault)", s.proofs.map((p) => `- **${p.id}** ${p.verdict}: ${p.what} (arms ${p.arms.join(", ") || "none"}); ${p.detail}`));
  section("The replay, S-8' and the stream equalities", [...s.replays, ...s.equality].map((r) => `- ${r}`));
  section("The guard (AM-16)", s.guard.map((g) => `- ${g.arm} against ${g.against}, ${g.league}: ${g.verdict}${g.Z === null ? "" : ` (Z ${num(g.Z)})`}${g.lines.length === 0 ? "" : `\n${g.lines.map((x) => `  - ${x}`).join("\n")}`}`));
  section("Counts beside the clauses", s.counts.map((c) => `- ${c}`));
  section("Misses, D6 and splits (to the owner)", [...o.misses.map((m) => `- graded miss: ${m}`), ...o.d6Misses.map((m) => `- D6: ${m}`), ...o.splits.map((m) => `- split: ${m}`), ...o.breaches.map((b) => `- breach: ${b}`), ...o.faults.map((f) => `- build fault: ${f}`)]);
  section("What FL3 filed for the rows this harness read as placeholders before it", s.filed.map((p) => `- ${p}`));
  section("What this harness does not read (waits)", s.waits.map((w) => `- ${w}`));
  return `${lines.join("\n")}\n`;
}

export function step7SummaryLines(s: Step7Sections): readonly string[] {
  const o = s.outcome;
  return [
    `ADR-089 step 7: ${String(o.faults.length)} build fault(s), ${String(o.breaches.length)} guard breach(es), ${s.oneSet === undefined ? `${String(o.misses.length)} graded miss(es)` : "nothing graded (one seed set)"}, ${String(o.d6Misses.length)} D6 miss(es); first: ${firstFailureOf7(o)}`,
    ...[...o.faults, ...o.breaches, ...o.misses, ...o.d6Misses].map((line) => `  ${line}`),
  ];
}

export { STEP7_PARTLESS };
