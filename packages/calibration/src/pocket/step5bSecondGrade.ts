/**
 * ADR-089 THE SECOND GRADING AT T6: THE GRADE AND R32'S RECORDS (M.12 readings R29 to R34; AM-10 item 5, AM-13 item 27,
 * AM-14, AM-18 items 4 to 6, AM-19, AM-25). It plays nothing: it reads the second pass's cache (`step5bPass2.ts`) at this
 * build's fingerprint.
 *
 *   pocket -- --step 5b --pass 2 --report reports/adr-089-step5b.md --out reports/adr-089-step5b.json
 *
 * writes the three record pairs: the two named, and beside them (same folders) `adr-089-step6-at-winner.md` / `.json` and
 * `adr-089-step7-at-winner.md` / `.json`. It refuses while any arm-set or fresh base is missing, and any record that is
 * already there.
 *
 * THE ORDER. (1) The faults, and any one stops the grade with nothing written: JFW's streams equal the twin's T6; each
 * interim replay equals its record on that record's own keys (D1 with AM-12's exception on the generated league's seed set
 * 2); the twin's new-count rates and losses equal the tune round's record and AM-23's rule recomputes T6, to 1e-12; each
 * fresh base's streams equal the cached arm's; no CLOCK_EXPIRED throwaway on F0 or F5 comes from a CLEAN dropback (AM-10).
 * (2) AM-19's five pairs. (3) F0's s5b clauses, the miss rule and `missSplit`'s suppliers. (4) Steps 6 and 7 by their own
 * graders (`secondGrading`), keyed by the twin ids (F0 in F5's place, H0W in H0's), each clause beside its committed verdict.
 *
 * CHOSEN, where the filed rules leave the form open: the twin is compared on what the tune round's committed record holds
 * (rates by bin and losses, not raw bins); G1 (F0 with C15's band edges) is owed, and the grade refuses without it, only if
 * a covered row misses on F0; "the new count beside" a step-6 row is the pressured share of releases by the new count's
 * curve (the only new count step 6's path folds), and beside a step-7 row the pressured share of dropbacks; the target M7
 * would set at the winner is read on H0W's streams, as step 7's was on H0's.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalise } from "../harness/digest.js";
import { AMENDMENTS_PATH, amendmentsAtStep, loadAmendments, type AmendmentsFile } from "./amendments.js";
import { recordedStep5 } from "./arms.js";
import { FILED_PATH } from "./bands.js";
import type { SeedSet } from "./corpus.js";
import type { BandClause, JsonValue } from "./filed.js";
import { foldDigests } from "./golden.js";
import { am1ArmReading, guardWithView, replayExceptionOf, SEED_SETS, skipsEqualDials, type Am1Lines, type GuardSide } from "./guardAm1.js";
import { classifyMiss, MISS_OPTIONS, MISS_RULE_COVERS, type MissClassification, type MissSplit } from "./missRule.js";
import { LEAGUES, type League } from "./report.js";
import { POCKET_1_S5B_DIGEST } from "./rules.js";
import { bandTextOf, gradeStep6, leagueProjection, passesClause, verdictWord, S6_REPLAY_LEFT_OUT, STEP6_MEASURES_FORMAT, type Step6ClauseRow, type Step6Grade, type Step6Guard, type Step6Record, type Step6RecordsBySet, type Step6Verdict } from "./s6Grade.js";
import { gradeStep7, S7_REPLAY_LEFT_OUT, STEP7_MEASURES_FORMAT, type Step7Grade, type Step7Guard, type Step7Record, type Step7RecordsBySet } from "./s7Grade.js";
import { newCountBinCounts, type NewCountCurve } from "./s7Rows.js";
import { openFiling, sanitize, type Step5bArgs } from "./step0.js";
import { armFileOf, FULL_CORPUS, jsonText, realOf, step1Env, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { rowValueOf } from "./step3.js";
import { bin20RawOf, binsAboveTwiceFtn, guardAllOf, loadStep4References, STEP5_GUARD_CLOCK } from "./step5.js";
import { binsOf, loadStep7Arms, preflightStep5b, step5bGateRefusal, step5bGateState, step5bPass2Refusal, type Step5bGateState } from "./step5b.js";
import { gradeTune, TUNE_RECORDS, type TuneRecord } from "./step5bTune.js";
import {
  buildPass2Arms,
  cachedPass2Problems,
  closedPass2Writes,
  PASS2_CACHE,
  PASS2_CLOCK_LABEL,
  PASS2_DIRTY_REFUSAL,
  PASS2_FRESH_FORMAT,
  PASS2_FRESH_IDS,
  PASS2_IDS,
  PASS2_SHORT_CORPUS_REFUSAL,
  pass2CacheDir,
  pass2FreshCommandOf,
  pass2FreshFileOf,
  pass2StampOf,
  pass2StreamsOf,
  readPass2Record,
  t6SelectionProblem,
  type Pass2Arm,
  type Pass2Fresh,
  type Pass2Record,
} from "./step5bPass2.js";
import { slimRecord } from "./step7.js";
import { SECOND_TWIN_IDS, T6_ARM_ID } from "./t6Arms.js";
import { STEP6_RECORDS } from "./step6.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const PASS2_MEASURES_FORMAT = "adr-089-step5b-measures/v1";
export const PASS2_AT_WINNER_6 = "adr-089-step6-at-winner";
export const PASS2_AT_WINNER_7 = "adr-089-step7-at-winner";
export const NEW_MISS = "new miss: to the owner before step 8a";
export const BREACH_WORDS = "stops the work before step 8a; to the owner with both seed sets";

export type Pass2BySet = Partial<Record<SeedSet, Pass2Record>>;
export type Pass2Records = ReadonlyMap<string, Pass2BySet>;
export type Pass2Freshes = Partial<Record<"F0" | "H0W", Partial<Record<SeedSet, Pass2Fresh>>>>;

/** A committed grade's rows, as a verdict is compared with. */
export interface CommittedRow {
  readonly id: string;
  readonly verdict: Step6Verdict;
}

export interface SecondReferences {
  /** D1 from step 4's committed records, `D1.set<n>`. */
  readonly step4: ReadonlyMap<string, object>;
  /** Step 6's committed arm records, `<id>.set<n>`, and its clause verdicts. */
  readonly step6: ReadonlyMap<string, object>;
  readonly step6Rows: readonly CommittedRow[];
  readonly step7: ReadonlyMap<string, object>;
  readonly step7Rows: readonly CommittedRow[];
  /** The tune round's committed record (`reports/adr-089-step5b.tune.json`). */
  readonly tune: TuneJson;
}

export interface TuneJson {
  readonly rows: readonly { readonly id: string; readonly newRates: readonly (number | null)[]; readonly physicalRates: readonly (number | null)[]; readonly lossNew: Readonly<Record<string, number | null>>; readonly lossPhysical: Readonly<Record<string, number | null>> }[];
  readonly pick: { readonly winner: string; readonly order: readonly { readonly id: string; readonly loss: number | null }[] };
}

const probeId = (id: string): string => `s7.probe ${id}`;

export function loadSecondReferences(pkgRoot: string = PKG_ROOT): SecondReferences {
  const json = (rel: string): Record<string, unknown> => JSON.parse(readFileSync(join(pkgRoot, rel), "utf8")) as Record<string, unknown>;
  const rowsOf = (j: Record<string, unknown>, key: "clauses" | "probes"): CommittedRow[] =>
    ((j["grade"] as Record<string, unknown>)[key] as CommittedRow[] | undefined ?? []).map((c) => ({ id: key === "probes" ? probeId(c.id) : c.id, verdict: c.verdict }));
  const six = json(STEP6_RECORDS[1]);
  const seven = json("reports/adr-089-step7.json");
  return {
    step4: loadStep4References(pkgRoot),
    step6: new Map(Object.entries(six["arms"] as Record<string, object>)),
    step6Rows: rowsOf(six, "clauses"),
    step7: loadStep7Arms(pkgRoot),
    step7Rows: [...rowsOf(seven, "clauses"), ...rowsOf(seven, "probes")],
    tune: json(TUNE_RECORDS[1]) as unknown as TuneJson,
  };
}

// --- small readers -----------------------------------------------------------------------------------------

const num = (v: number | null | undefined, dp = 2): string => (v === null || v === undefined || !Number.isFinite(v) ? "n/a" : v.toFixed(dp));
const per100 = (n: number, d: number): number | null => (d > 0 ? (100 * n) / d : null);
const sets = SEED_SETS;

function recordOf(records: Pass2Records, id: string, s: SeedSet): Pass2Record {
  const r = records.get(id)?.[s];
  if (r === undefined) throw new Error(`ADR-089 step 5b (AM-25): ${id} set ${String(s)} is not there to grade`);
  return r;
}

const curveOf = (r: Pass2Record): Record<League, NewCountCurve> | undefined => (r as unknown as { readonly s5b?: { readonly newCount?: Record<League, NewCountCurve> } }).s5b?.newCount;

/** The new count's pressured share of releases, percent (the curve's bins summed). */
export function newShareOf(r: Pass2Record, l: League): number | null {
  const c = curveOf(r)?.[l];
  if (c === undefined) return null;
  const bins = newCountBinCounts(c);
  return per100(bins.reduce((a, b) => a + b.events, 0), bins.reduce((a, b) => a + b.attempts, 0));
}

const gamesFold = (r: Pass2Record, l: League): string => foldDigests(pass2StreamsOf(r)[l]);
const sameStreams = (a: Record<League, readonly string[]>, b: Record<League, readonly string[]>): League[] => LEAGUES.filter((l) => canonicalise(a[l] as unknown as JsonValue) !== canonicalise(b[l] as unknown as JsonValue));

// --- 1. the faults ------------------------------------------------------------------------------------------------

export interface SecondFaults {
  readonly faults: readonly string[];
  /** What was checked, in words, passes and faults alike. */
  readonly lines: readonly string[];
  readonly twin: ReturnType<typeof gradeTune>;
}

/**
 * The interim replays' one comparison (AM-25): the fields of `record` on which `replay` differs on one league, on the
 * record's own keys (a field the replay has and the record lacks is not read), each value read through step 6's
 * `leagueProjection`: a `{flat, gen}` object, and a report note naming both leagues (`flat <a>; gen <b>`), keep only
 * `league`'s part, so what moved on the other league is that league's difference, never this one's.
 */
export function replayDiffersOnLeague(replay: object, record: object, league: League, leftOut: readonly string[]): readonly string[] {
  const a = replay as Readonly<Record<string, unknown>>;
  const b = record as Readonly<Record<string, unknown>>;
  return Object.keys(b)
    .filter((k) => !leftOut.includes(k))
    .sort()
    .filter((k) => canonicalise((leagueProjection(a[k] ?? null, league) ?? null) as JsonValue) !== canonicalise((leagueProjection(b[k] ?? null, league) ?? null) as JsonValue));
}

const TWIN_TOL = 1e-12;
const close = (a: number | null | undefined, b: number | null | undefined): boolean => (a === null || a === undefined || b === null || b === undefined ? (a ?? null) === (b ?? null) : Math.abs(a - b) <= TWIN_TOL);

export function secondFaults(records: Pass2Records, fresh: Pass2Freshes, refs: SecondReferences, amReplayException: (l: League, s: SeedSet) => ReturnType<typeof replayExceptionOf>): SecondFaults {
  const faults: string[] = [];
  const lines: string[] = [];
  const check = (ok: boolean, what: string, why: string): void => {
    lines.push(`${what}: ${ok ? why === "" ? "equal" : why : `FAULT ${why}`}`);
    if (!ok) faults.push(`${what}: ${why}`);
  };
  // JFW is T6's own tree.
  for (const s of sets) {
    const jfw = records.get("JFW")?.[s];
    const t6 = records.get(T6_ARM_ID)?.[s];
    if (jfw === undefined || t6 === undefined) {
      check(false, `JFW against T6 set ${String(s)}`, "not played");
      continue;
    }
    const differ = sameStreams(pass2StreamsOf(jfw), pass2StreamsOf(t6));
    check(differ.length === 0, `JFW's streams against T6's, set ${String(s)}`, differ.length === 0 ? "" : `differ on ${differ.join(", ")}`);
    check(jfw.stamp.overlayDigest === t6.stamp.overlayDigest, `JFW's overlay digest against T6's, set ${String(s)}`, jfw.stamp.overlayDigest === t6.stamp.overlayDigest ? "" : `${String(jfw.stamp.overlayDigest)} against ${String(t6.stamp.overlayDigest)}`);
  }
  for (const s of sets) {
    const f0 = records.get("F0")?.[s];
    if (f0 !== undefined) check(f0.stamp.overlayDigest === POCKET_1_S5B_DIGEST, `F0's overlay digest is POCKET_1_S5B_DIGEST, set ${String(s)}`, f0.stamp.overlayDigest === POCKET_1_S5B_DIGEST ? "" : String(f0.stamp.overlayDigest));
  }
  // The interim replays.
  const replays: readonly { readonly id: string; readonly from: string; readonly ref: ReadonlyMap<string, object> }[] = [
    { id: "D1", from: "step 4", ref: refs.step4 },
    { id: "F5", from: "step 6", ref: refs.step6 },
    { id: "H0", from: "step 6", ref: refs.step6 },
    { id: "J0", from: "step 7", ref: refs.step7 },
    { id: "JF", from: "step 7", ref: refs.step7 },
  ];
  for (const { id, from, ref } of replays) {
    for (const s of sets) {
      const r = records.get(id)?.[s];
      const want = ref.get(`${id}.set${String(s)}`);
      if (r === undefined || want === undefined) {
        check(false, `${id} set ${String(s)} against ${from}'s record`, r === undefined ? "not played" : "the record is not there");
        continue;
      }
      const replay = (id === "J0" || id === "JF" ? slimRecord(r as never) : r) as object;
      for (const l of LEAGUES) {
        const leftOut = id === "D1" ? [...S6_REPLAY_LEFT_OUT, "s5", "pass2", "reportText"] : [...S7_REPLAY_LEFT_OUT];
        const differ = replayDiffersOnLeague(replay, want, l, leftOut);
        const ex = id === "D1" ? amReplayException(l, s) : undefined;
        if (differ.length > 0 && ex !== undefined) {
          lines.push(`${id} set ${String(s)} ${l} against ${from}'s record: re-played (${ex.record}: ${ex.how}); it moved in ${differ.join(", ")}; sack rate ${num(rowValueOf(r as never, "sack_rate", l))} against the record's ${num(rowValueOf(want as never, "sack_rate", l))}`);
          continue;
        }
        check(differ.length === 0, `${id} set ${String(s)} ${l} against ${from}'s record, on its own keys`, differ.length === 0 ? "" : `differs in ${differ.join(", ")}`);
      }
    }
  }
  // The twin.
  const twinRecords = new Map<string, Partial<Record<SeedSet, TuneRecord>>>(SECOND_TWIN_IDS.flatMap((id) => (records.has(id) ? [[id, records.get(id) as unknown as Partial<Record<SeedSet, TuneRecord>>] as const] : [])));
  const twin = gradeTune({ records: twinRecords as never });
  for (const f of twin.faults) check(false, "the twin", f);
  for (const want of refs.tune.rows) {
    const got = twin.rows.find((r) => r.id === want.id);
    if (got === undefined) {
      check(false, `the twin's ${want.id}`, "no row");
      continue;
    }
    const bad: string[] = [];
    for (const [name, a, b] of [["new-count rates", got.newRates, want.newRates], ["physical rates", got.physicalRates, want.physicalRates]] as const) {
      if (a.length !== b.length || a.some((v, i) => !close(v, b[i]))) bad.push(name);
    }
    for (const k of Object.keys(want.lossNew)) if (!close((got.lossNew as unknown as Record<string, number | null>)[k], want.lossNew[k])) bad.push(`lossNew.${k}`);
    for (const k of Object.keys(want.lossPhysical)) if (!close((got.lossPhysical as unknown as Record<string, number | null>)[k], want.lossPhysical[k])) bad.push(`lossPhysical.${k}`);
    check(bad.length === 0, `the twin's ${want.id} against the tune round's record`, bad.length === 0 ? "" : `differs in ${bad.join(", ")}`);
  }
  const pick = twin.pick;
  check(pick?.winner === T6_ARM_ID, "AM-23's rule on the twin picks T6", pick?.winner === T6_ARM_ID ? "" : `picks ${String(pick?.winner)}`);
  if (pick !== undefined) {
    const bad = refs.tune.pick.order.filter((o) => !close(pick.order.find((x) => x.id === o.id)?.loss, o.loss)).map((o) => o.id);
    check(bad.length === 0, "every twin loss against the tune round's, to 1e-12", bad.length === 0 ? "" : `differs on ${bad.join(", ")}`);
  }
  // The fresh bases (AM-19 item 2).
  for (const id of PASS2_FRESH_IDS) {
    for (const s of sets) {
      const second = fresh[id]?.[s];
      const first = records.get(id)?.[s];
      if (second === undefined || first === undefined) {
        check(false, `${id} set ${String(s)}'s second fresh play`, "not there");
        continue;
      }
      const differ = sameStreams(pass2StreamsOf(first), second.streams);
      check(differ.length === 0, `${id} set ${String(s)}'s two fresh plays (stream digests)`, differ.length === 0 ? "" : `differ on ${differ.join(", ")}`);
    }
  }
  // AM-10's CLOCK_EXPIRED build check.
  for (const id of ["F0", "F5"]) {
    for (const s of sets) {
      const r = records.get(id)?.[s];
      if (r === undefined) continue;
      const n = LEAGUES.reduce((a, l) => a + r.s5[l].extra.cleanClockExpired, 0);
      check(n === 0, `no CLOCK_EXPIRED throwaway on ${id} set ${String(s)} comes from a CLEAN dropback`, n === 0 ? "none" : `${String(n)} do`);
    }
  }
  return { faults, lines, twin };
}

// --- 2. AM-19's five pairs -----------------------------------------------------------------------------------------

export interface PairRow {
  readonly arm: string;
  readonly against: string;
  readonly league: League;
  readonly verdict: string;
  readonly Z: number | null;
  readonly breaches: readonly string[];
  readonly lines: readonly string[];
}

export interface GuardAm19 {
  readonly entry: string;
  readonly bases: Readonly<Record<string, string>>;
  readonly rows: readonly PairRow[];
  readonly breaches: readonly string[];
}

const sideOf = (r: Pass2Record, l: League): GuardSide => ({
  all: guardAllOf(r.s5[l].guard),
  byClass: Object.fromEntries(Object.entries(r.s5[l].guard).map(([cls, cell]) => [cls, { aimedByBin: cell.aimedByBin, interceptions: cell.interceptions }])),
});

export function guardAm19(records: Pass2Records, entry: string, bases: Readonly<Record<string, string>>, lines: Am1Lines, skipEqualDials: boolean): GuardAm19 {
  const rows: PairRow[] = [];
  const breaches: string[] = [];
  for (const [arm, base] of Object.entries(bases)) {
    const dial = (id: string): string | undefined => records.get(id)?.[1]?.stamp.overlayDigest;
    const a = dial(arm);
    const b = dial(base);
    for (const l of LEAGUES) {
      if (skipEqualDials && a !== undefined && b !== undefined && skipsEqualDials({ skipEqualDials: true }, a, b)) {
        rows.push({ arm, against: base, league: l, verdict: "SKIPPED (equal dials)", Z: null, breaches: [], lines: [] });
        continue;
      }
      const bySet = (id: string): Partial<Record<SeedSet, GuardSide>> => Object.fromEntries(sets.flatMap((s) => (records.get(id)?.[s] === undefined ? [] : [[s, sideOf(records.get(id)![s]!, l)]])));
      const reading = am1ArmReading(bySet(base), bySet(arm), STEP5_GUARD_CLOCK, lines);
      const verdict = reading.graded ? (reading.breaches.length > 0 ? "BREACH" : "PASS") : "REPORTED";
      const line = (name: string, rd: (typeof reading)["league"]): string =>
        `${name}: Z ${num(rd.Z)}, minimum breaching mean excess ${num(rd.eStar, 3)}, mean excess ${num(rd.meanExcess, 3)}; ${rd.sets.map((st) => `set ${String(st.seedSet)} rise ${num(st.rise, 3)} allowed ${num(st.allowed, 3)} SE ${num(st.se, 3)}`).join(", ")}`;
      rows.push({ arm, against: base, league: l, verdict, Z: reading.league.Z, breaches: reading.breaches, lines: [line("league-wide", reading.league), ...reading.classes.flatMap((c) => (c.reading === undefined ? [] : [line(c.cls, c.reading)]))] });
      if (verdict === "BREACH") breaches.push(`${arm} against ${base}, ${l}: ${reading.breaches.join(", ")}: ${BREACH_WORDS}`);
    }
  }
  return { entry, bases, rows, breaches };
}

// --- 3. F0's grade -----------------------------------------------------------------------------------------------------

export interface F0Row {
  readonly id: string;
  readonly kind: "graded" | "reported";
  readonly filed: string;
  readonly values: readonly string[];
  readonly gen: Readonly<Record<SeedSet, number | null>>;
  readonly verdict: Step6Verdict;
}

export interface F0Miss {
  readonly missed: readonly string[];
  /** The class split per seed set; set 1 decides the class, set 2 beside. */
  readonly bySet: Readonly<Record<SeedSet, MissClassification>>;
  readonly options: readonly string[];
}

export interface F0Grade {
  readonly rows: readonly F0Row[];
  readonly misses: readonly string[];
  readonly beside: readonly string[];
  readonly miss: F0Miss | null;
  /** `missSplit`'s suppliers (AM-18 item 6), sacks per 100 dropbacks. */
  readonly suppliers: readonly string[];
}

const F0_GRADED = ["s5b.sack", "s5b.hitOrSack", "s5b.release", "s5b.clockExpired", "s5b.pressure", "mr.bin20.raw", "mr.unblockedPressures", "mr.unblockedShare"] as const;
const F0_REPORTED = ["s5b.binsTwiceFtn", "s5b.quick", "s5b.standIn", "mr.unblockedMen"] as const;

const F0_READERS: Readonly<Record<string, (r: Pass2Record, l: League) => number | null>> = {
  "s5b.sack": (r, l) => rowValueOf(r as never, "sack_rate", l),
  "s5b.hitOrSack": (r, l) => rowValueOf(r as never, "hit_or_sack_rate", l),
  "s5b.release": (r, l) => rowValueOf(r as never, "release_distribution", l),
  "s5b.clockExpired": (r, l) => per100(r.s5[l].extra.clockExpired, r.s5[l].extra.dropbacks),
  "s5b.pressure": (r, l) => rowValueOf(r as never, "threat_creation_rate", l),
  "mr.bin20.raw": (r, l) => bin20RawOf(r.s5[l]),
  "mr.unblockedPressures": (r, l) => rowValueOf(r as never, "unblocked_pressures_per_100", l),
  "mr.unblockedShare": (r, l) => rowValueOf(r as never, "unblocked_share_of_hit_or_sack", l),
  "s5b.binsTwiceFtn": (r, l) => binsAboveTwiceFtn(r.s5[l]),
  "s5b.quick": (r, l) => rowValueOf(r as never, "quick_pressure_share_by_origin", l),
  "s5b.standIn": (r, l) => rowValueOf(r as never, "sack_rate", l),
  "mr.unblockedMen": (r, l) => rowValueOf(r as never, "unblocked_men_per_100", l),
};

const FLAT_ROWS = ["sack_rate", "hit_or_sack_rate", "release_distribution", "threat_creation_rate", "unblocked_pressures_per_100", "unblocked_share_of_hit_or_sack", "quick_pressure_share_by_origin"] as const;

type S3Gen = { readonly missSplit: { readonly byClock: Readonly<Record<string, number | null>> }; readonly part1?: { readonly earlier: number } };
const s3genOf = (r: Pass2Record): S3Gen => (r as unknown as { readonly s3: Readonly<Record<League, S3Gen>> }).s3.gen;

/** AM-10's missSplit on F0's generated league at one set. */
export function missSplitOf(f0: Pass2Record, rows: readonly F0Row[], s: SeedSet, clauseOf: (id: string) => BandClause | undefined): MissSplit {
  const ms = s3genOf(f0).missSplit;
  const rowOn = (id: string): number => rowValueOf(f0 as never, id, "gen") ?? Number.NaN;
  const hos = clauseOf("s5b.hitOrSack")!;
  return {
    grid: "RAW",
    bin20NoFreeRunner: ms.byClock["bin20NoFreeRunner"] ?? Number.NaN,
    freeRunnerShareOf20: ms.byClock["freeRunnerShareOf20"] ?? Number.NaN,
    quick: rowOn("quick_pressure_share_by_origin"),
    quickNoFreeRunner: ms.byClock["quickNoFreeRunner"] ?? Number.NaN,
    unblockedPressuresPer100: rowOn("unblocked_pressures_per_100"),
    unblockedShareOfHitOrSack: rowOn("unblocked_share_of_hit_or_sack"),
    freeRunnersEarlierThanM8: s3genOf(f0).part1?.earlier ?? 0,
    hitOrSackInBand: passesClause(rowValueOf(f0 as never, "hit_or_sack_rate", "gen"), hos),
    sacksShort: (rowValueOf(f0 as never, "sack_rate", "gen") ?? Number.POSITIVE_INFINITY) < 3.9,
    shareShort: false,
    rows: rows.filter((c) => c.kind === "graded" && MISS_RULE_COVERS.includes(c.id)).map((c) => ({ clause: c.id, value: c.gen[s] ?? Number.NaN, passed: passesClause(c.gen[s], clauseOf(c.id)!) })),
  };
}

export function gradeF0(records: Pass2Records, clauses: readonly BandClause[]): F0Grade {
  const clauseOf = (id: string): BandClause | undefined => clauses.find((c) => c.id === id);
  const f0 = (s: SeedSet): Pass2Record => recordOf(records, "F0", s);
  const d1 = (s: SeedSet): Pass2Record => recordOf(records, "D1", s);
  const rows: F0Row[] = [];
  const misses: string[] = [];
  for (const id of [...F0_GRADED, ...F0_REPORTED]) {
    const c = clauseOf(id);
    if (c === undefined) throw new Error(`ADR-089 step 5b: the clause ${id} is not in the filing`);
    const read = F0_READERS[id]!;
    const graded = (F0_GRADED as readonly string[]).includes(id);
    const gen = { 1: read(f0(1), "gen"), 2: read(f0(2), "gen") } as Record<SeedSet, number | null>;
    const values = LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} ${num(read(f0(s), l))}`));
    const verdict: Step6Verdict = graded ? verdictWord(passesClause(gen[1], c), passesClause(gen[2], c)) : "REPORTED";
    if (verdict === "FAIL" || verdict === "FAIL (split)") misses.push(`${id}: gen set 1 ${num(gen[1])} against ${bandTextOf(c)}${verdict === "FAIL (split)" ? " (set 2 passes)" : ""}`);
    rows.push({ id, kind: graded ? "graded" : "reported", filed: bandTextOf(c), values, gen, verdict });
  }
  const beside: string[] = [];
  beside.push(`s5b.clockExpired, the pressured-only count (not CLEAN through the throwaway): ${LEAGUES.flatMap((l) => sets.map((s) => { const e = f0(s).s5[l].extra; return `${l} set ${String(s)} ${String(e.clockExpired - e.cleanClockExpired)} of ${String(e.clockExpired)}`; })).join(", ")}`);
  beside.push(`the new count beside s5b.pressure (AM-18 rows: pressured share of releases, %, F0): ${LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} ${num(newShareOf(f0(s), l))}`)).join(", ")}; the row "flushed before the pocket turned" is not folded on F0's path`);
  const at = recordedStep5().selection?.at;
  beside.push(`mr.bin20.raw's fitted-shape status: the 2.0 s bin is one of the seven bins of the pressured curve, which AM-10's fallback moves into the fitted ledger; the winner is T6 (shape ${String(at?.shape)}, R = ${at?.shape === "L" ? String(at.R) : "n/a"}), so this grade reads a bin F0's shape was fitted on`);
  for (const s of sets) {
    const dirs = FLAT_ROWS.map((row) => {
      const a = rowValueOf(f0(s) as never, row, "flat");
      const b = rowValueOf(d1(s) as never, row, "flat");
      const delta = a === null || b === null ? null : a - b;
      return `${row} ${delta === null ? "n/a" : `${delta >= 0 ? "+" : ""}${num(delta)} (${delta > 0 ? "up" : delta < 0 ? "down" : "level"})`}`;
    });
    beside.push(`flat's direction against D1 (F0 minus D1, flat, set ${String(s)}): ${dirs.join("; ")}`);
  }
  beside.push(`live-WON_REP CLEAN ticks on F0 (acc.liveWonRep.push's L band: PUSH ticks at most 0, AM-10, reported): ${LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} PUSH ticks ${num(rowValueOf(f0(s) as never, "clean_with_live_won_rep_push_ticks", l), 0)}`)).join(", ")}`);
  const suppliers = [
    ["step 6's rescoring, H12W minus F0", "H12W", "F0"],
    ["step 6's deadline checklist (the deadline pick), H11W minus F0", "H11W", "F0"],
    ["step 7's won-rep half of the alarm, J2RW minus H0W", "J2RW", "H0W"],
  ].map(([what, a, b]) => `${what!}: sacks per 100 dropbacks ${LEAGUES.flatMap((l) => sets.map((s) => {
    const x = rowValueOf(recordOf(records, a!, s) as never, "sack_rate", l);
    const y = rowValueOf(recordOf(records, b!, s) as never, "sack_rate", l);
    return `${l} set ${String(s)} ${num(x === null || y === null ? null : x - y)}`;
  })).join(", ")}`).concat("step 8b's situation term: a forecast, named and not measured at 5b");
  let miss: F0Miss | null = null;
  const covered = rows.filter((c) => c.kind === "graded" && MISS_RULE_COVERS.includes(c.id) && (c.verdict === "FAIL" || c.verdict === "FAIL (split)"));
  if (covered.length > 0) {
    const bySet = { 1: classifyMiss(missSplitOf(f0(1), rows, 1, clauseOf)), 2: classifyMiss(missSplitOf(f0(2), rows, 2, clauseOf)) };
    const g1 = records.get("G1");
    const options = [
      `A. ${MISS_OPTIONS.A} Priced by G1 (F0 with C15's band edges): ${g1?.[1] === undefined || g1[2] === undefined ? "OWED, not played" : [...F0_GRADED].map((id) => `${id} ${LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} ${num(F0_READERS[id]!(g1[s]!, l))}`)).join(", ")}`).join("; ")}`,
      `B. ${MISS_OPTIONS.B} Priced as F0 itself: the rows above.`,
      `C. ${MISS_OPTIONS.C} G2 (F0 with C11's reading (c)) is NOT DEFINED at T6 (Phase A): this option is not priced, and if the owner wants it, it has to be built first.`,
    ];
    miss = { missed: covered.map((c) => c.id), bySet, options };
  }
  return { rows, misses, beside, miss, suppliers };
}

// --- 4. steps 6 and 7 again ------------------------------------------------------------------------------------------------

/** The twin ids the step-6 grader reads each winner-side record by. */
export const STEP6_TWINS: Readonly<Record<string, string>> = Object.freeze({ F5: "F0", H0: "H0W", H7: "H7W", H8: "H8W", H9: "H9W", H10: "H10W", H11: "H11W", H12: "H12W", H13: "H13W", H14: "H14W", H15: "H15W", H0M: "H0MW" });

/** The twin ids the step-7 grader reads each by; J2RW keeps its own (J2W is J2's: the alarm alone, AM-18). */
export const STEP7_TWINS: Readonly<Record<string, string>> = Object.freeze({
  H0: "H0W",
  J0: "J0W",
  J0M: "J0MW",
  JF: "JFW",
  J2: "J2W",
  J2RW: "J2RW",
  J10: "J10W",
  ...Object.fromEntries(Array.from({ length: 17 }, (_, i) => [`J${String(11 + i)}`, `J${String(11 + i)}W`])),
  ...Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`JF${String(4 + i)}`, `JF${String(4 + i)}W`])),
});

function keyed(records: Pass2Records, twins: Readonly<Record<string, string>>): Map<string, Pass2BySet> {
  return new Map(Object.entries(twins).flatMap(([twin, id]) => (records.has(id) ? [[twin, records.get(id)!] as const] : [])));
}

export interface Compared {
  readonly id: string;
  readonly committed: Step6Verdict | "not in the record";
  readonly now: Step6Verdict;
  readonly flags: readonly string[];
}

const set1Of = (v: string): boolean | undefined => (v.startsWith("PASS") ? true : v.startsWith("FAIL") ? false : undefined);
const isSplit = (v: string): boolean => v.endsWith("(split)");

/** Each clause beside its step's committed verdict (R33; AM-13 item 27, AM-18 item 5). */
export function compareVerdicts(committed: readonly CommittedRow[], now: readonly CommittedRow[]): Compared[] {
  const old = new Map(committed.map((c) => [c.id, c.verdict]));
  return now.map((c) => {
    const was = old.get(c.id);
    const flags: string[] = [];
    if (was !== undefined) {
      const a = set1Of(was);
      const b = set1Of(c.verdict);
      if (a === true && b === false) flags.push(NEW_MISS);
      if (a === false && b === true) flags.push("FAIL to PASS");
      if (a !== undefined && b !== undefined && isSplit(was) !== isSplit(c.verdict)) flags.push(isSplit(c.verdict) ? "a split comes" : "a split goes");
      if (a !== undefined && c.verdict === "NOT PLAYED") flags.push("not re-graded: its arms are not re-played at the second grading");
    }
    return { id: c.id, committed: was ?? "not in the record", now: c.verdict, flags };
  });
}

export interface SecondStep<G> {
  readonly grade: G;
  readonly compared: readonly Compared[];
  readonly newMisses: readonly string[];
}

/** The new count beside each step-6 row, by the arms it reads. */
function withNewCount6(rows: readonly Step6ClauseRow[], keyedRecords: Map<string, Pass2BySet>): Step6ClauseRow[] {
  return rows.map((c) => {
    const lines = c.arms.flatMap((arm) => {
      const by = keyedRecords.get(arm);
      if (by?.[1] === undefined) return [];
      return [`new count beside (pressured share of releases, %) ${arm} (${STEP6_TWINS[arm] ?? arm}): ${LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} ${num(newShareOf(by[s]!, l))}`)).join(", ")}`];
    });
    return lines.length === 0 ? c : { ...c, values: [...c.values, ...lines] };
  });
}

const s7New = (r: Pass2Record, l: League): number | null => {
  const rows = (r as unknown as Step7Record).s7?.[l].rows;
  return rows === undefined ? null : per100(rows.newCount.pressured, rows.dropbacks);
};

/** The new count beside each step-7 row, and M7's target at the winner beside s7.earlyShare (AM-4 as AM-18 reads it). */
function withNewCount7(rows: readonly Step6ClauseRow[], keyedRecords: Map<string, Pass2BySet>): Step6ClauseRow[] {
  return rows.map((c) => {
    const lines = c.arms.flatMap((arm) => {
      const by = keyedRecords.get(arm);
      if (by?.[1] === undefined || (by[1] as unknown as Step7Record).s7 === undefined) return [];
      return [`new count beside (pressured per 100 dropbacks) ${arm} (${STEP7_TWINS[arm] ?? arm}): ${LEAGUES.flatMap((l) => sets.map((s) => `${l} set ${String(s)} ${num(s7New(by[s]!, l))}`)).join(", ")}`];
    });
    if (c.id === "s7.earlyShare") {
      const h0w = keyedRecords.get("H0");
      lines.push(`the look target is step 7's, held and not re-set; the target M7 would set at the winner, read on H0W's streams by looks (AM-4; the one-roll target's reader cannot read a shape-L stream): ${LEAGUES.flatMap((l) => sets.map((s) => {
        const t = (h0w?.[s] as unknown as { readonly s5b?: { readonly lookTarget?: Record<League, { readonly lookTarget: number; readonly lookEarly: number | null }> } } | undefined)?.s5b?.lookTarget?.[l];
        return `${l} set ${String(s)} ${t === undefined ? "n/a" : `${String(t.lookTarget)} (EARLY share there ${num(t.lookEarly, 4)})`}`;
      })).join(", ")}`);
    }
    return lines.length === 0 ? c : { ...c, values: [...c.values, ...lines] };
  });
}

export interface SecondGradeGuard {
  readonly digest: string;
  readonly rule: Step6Guard["rule"];
  readonly lines: Am1Lines;
  readonly skipEqualDials: boolean;
  readonly bases: Readonly<Record<string, string>>;
  readonly entry: string;
}

export function secondStep6(records: Pass2Records, file: Parameters<typeof gradeStep6>[0]["file"], step6: Step6Guard, committed: readonly CommittedRow[]): SecondStep<Step6Grade> {
  const k = keyed(records, STEP6_TWINS);
  const overlay = (id: string): string | undefined => k.get(id)?.[1]?.stamp.overlayDigest;
  const g = gradeStep6({ records: k as unknown as Step6RecordsBySet, file, guard: step6, secondGrading: true, s5aDigest: overlay("F5"), s6Digest: overlay("H0") });
  const grade: Step6Grade = { sections: { ...g.sections, clauses: withNewCount6(g.sections.clauses, k) } };
  const compared = compareVerdicts(committed, grade.sections.clauses);
  return { grade, compared, newMisses: compared.filter((c) => c.flags.includes(NEW_MISS)).map((c) => `step 6 ${c.id}: ${c.committed} to ${c.now}`) };
}

export function secondStep7(records: Pass2Records, file: Parameters<typeof gradeStep7>[0]["file"], step7: Step7Guard, committed: readonly CommittedRow[]): SecondStep<Step7Grade> {
  const k = keyed(records, STEP7_TWINS);
  const overlay = (id: string): string | undefined => k.get(id)?.[1]?.stamp.overlayDigest;
  const g = gradeStep7({ records: k as unknown as Step7RecordsBySet, file, guard: step7, secondGrading: true, s6Digest: overlay("H0"), s7Digest: overlay("JF") });
  const grade: Step7Grade = { sections: { ...g.sections, clauses: withNewCount7(g.sections.clauses, k), probes: withNewCount7(g.sections.probes, k) } };
  const now = [...grade.sections.clauses, ...grade.sections.probes.map((p) => ({ ...p, id: probeId(p.id) }))];
  const compared = compareVerdicts(committed, now);
  return { grade, compared, newMisses: compared.filter((c) => c.flags.includes(NEW_MISS)).map((c) => `step 7 ${c.id}: ${c.committed} to ${c.now}`) };
}

// --- the whole grade -----------------------------------------------------------------------------------------------------

export interface SecondGrade {
  readonly faults: SecondFaults;
  readonly guard: GuardAm19;
  readonly f0: F0Grade;
  readonly step6: SecondStep<Step6Grade>;
  readonly step7: SecondStep<Step7Grade>;
}

type Pre = ReturnType<typeof preflightStep5b>;

/** The guards and the grade. The faults are returned, never thrown: the command stops on them. */
export function gradeSecond(records: Pass2Records, fresh: Pass2Freshes, refs: SecondReferences, pre: Pre, view: AmendmentsFile): SecondGrade {
  const g = guardWithView(view, "5b");
  if (g.entry.id !== "AM-19") throw new Error(`ADR-089 step 5b: the guard at 5b is ${g.entry.id}'s, not AM-19's`);
  const lines: Am1Lines = { zLeague: g.rule.zLeague, zClass: g.rule.zClass, zSetSE0: g.rule.zSetSE0 };
  const skipEqualDials = g.rule.skipEqualDials === true;
  const bases = Object.fromEntries(Object.entries(g.bases).map(([a, b]) => [a, String(b)]));
  const faults = secondFaults(records, fresh, refs, (l, s) => replayExceptionOf(g.rule, "D1", l, s));
  const guard = guardAm19(records, g.entry.id, bases, lines, skipEqualDials);
  const f0 = gradeF0(records, pre.file.bands.clauses);
  const step6Guard: Step6Guard = {
    digest: pre.digest,
    view,
    guardEntry: g.entry.id,
    readingsEntry: "AM-13",
    rule: g.rule,
    bases: { H0: "F5" },
    lines,
    classify: pre.guard.classify,
    freshBases: [],
    skipEqualDials,
    answers: pre.step6Answers,
  };
  const step7Guard: Step7Guard = { ...pre.guard, digest: pre.digest, guardEntry: g.entry.id, rule: g.rule, bases: { J0: "H0", JF: "H0" }, lines, skipEqualDials };
  return {
    faults,
    guard,
    f0,
    step6: secondStep6(records, pre.file, step6Guard, refs.step6Rows),
    step7: secondStep7(records, pre.file, step7Guard, refs.step7Rows),
  };
}

// --- the records ------------------------------------------------------------------------------------------------------------

export interface SecondMeta {
  readonly fingerprint: string;
  readonly commits: readonly string[];
  readonly node: string;
  readonly amendments: string;
  /** The corpus was shortened: a test's render, never a record. */
  readonly dryRun?: boolean;
}

const headOf = (title: string, meta: SecondMeta): string[] => [
  `# ${title}`,
  ...(meta.dryRun === true ? ["", "DRY RUN on a shortened corpus: not a record, and nothing in it is a result."] : []),
  "",
  `Amendments at 5b ${meta.amendments}; fingerprint ${meta.fingerprint}; commits ${meta.commits.join(", ")}; node ${meta.node}. Clock: ${PASS2_CLOCK_LABEL}.`,
  "",
];
const section = (title: string, body: readonly string[]): string[] => [`## ${title}`, "", ...(body.length === 0 ? ["none"] : body), ""];
const bullets = (xs: readonly string[]): string[] => xs.map((x) => `- ${x}`);
const clauseLines = (rows: readonly Step6ClauseRow[]): string[] => rows.map((c) => `- **${c.id}** (${c.kind}; ${c.arms.join(", ")}; filed ${c.filed}): **${c.verdict}**${c.note === undefined ? "" : `. ${c.note}`}\n${c.values.map((v) => `  - ${v}`).join("\n")}`);
const comparedLines = (rows: readonly Compared[]): string[] => [
  "| clause | step's own verdict | at T6 | flags |",
  "|---|---|---|---|",
  ...rows.map((r) => `| ${r.id} | ${r.committed} | ${r.now} | ${r.flags.join("; ")} |`),
];
const guardText = (rows: readonly { readonly arm: string; readonly against: string; readonly league: League; readonly verdict: string; readonly Z: number | null; readonly lines: readonly string[] }[]): string[] =>
  rows.map((g) => `- ${g.arm} against ${g.against}, ${g.league}: ${g.verdict}${g.Z === null ? "" : ` (Z ${num(g.Z)})`}${g.lines.length === 0 ? "" : `\n${g.lines.map((x) => `  - ${x}`).join("\n")}`}`);

export function renderStep5bSecondReport(g: SecondGrade, records: Pass2Records, meta: SecondMeta): string {
  const newMisses = [...g.step6.newMisses, ...g.step7.newMisses];
  const structural = [...g.step6.grade.sections.outcome.faults.map((f) => `step 6: ${f}`), ...g.step7.grade.sections.outcome.faults.map((f) => `step 7: ${f}`)];
  const comeGo = [...g.step6.compared, ...g.step7.compared].filter((c) => c.flags.some((f) => f !== NEW_MISS && !f.startsWith("not re-graded"))).map((c) => `${c.id}: ${c.flags.join("; ")} (${c.committed} to ${c.now})`);
  const out = headOf("ADR-089 the relocated step 5b: the second pass at T6", meta);
  out.push(
    ...section("Summary", [
      `- Faults that stop the grade: ${g.faults.faults.length === 0 ? "none" : g.faults.faults.join("; ")}`,
      `- Guard (AM-19, five pairs): ${g.guard.breaches.length === 0 ? "no breach" : g.guard.breaches.join("; ")}`,
      `- F0's misses: ${g.f0.misses.length === 0 ? "none" : g.f0.misses.join("; ")}`,
      `- New misses of steps 6 and 7 (${NEW_MISS}): ${newMisses.length === 0 ? "none" : newMisses.join("; ")}`,
      `- Structural faults of steps 6 and 7 at T6 (told): ${structural.length === 0 ? "none" : structural.join("; ")}`,
      `- FAIL to PASS and splits (told): ${comeGo.length === 0 ? "none" : comeGo.join("; ")}`,
      `- Step 6's and step 7's own guard rows at T6: ${[...g.step6.grade.sections.outcome.breaches, ...g.step7.grade.sections.outcome.breaches].join("; ") || "no breach"}`,
    ]),
    ...section("The faults' checks (any one stops the grade)", bullets(g.faults.lines)),
    ...section("R-9's twin, T3 to T10", [
      `- AM-23's rule picks ${String(g.faults.twin.pick?.winner)}; losses (gen set 1, new count): ${g.faults.twin.pick?.order.map((o) => `${o.id} ${num(o.loss, 4)}`).join(", ") ?? "n/a"}`,
    ]),
    ...section("The guard (AM-19)", guardText(g.guard.rows)),
    ...section("F0 (pocket-1.s5b), graded on the generated league's seed set 1 with set 2 beside", g.f0.rows.map((c) => `- **${c.id}** (${c.kind}; filed ${c.filed}): **${c.verdict}**: ${c.values.join(", ")}`)),
    ...section("Beside F0", bullets(g.f0.beside)),
    ...section(
      "The miss rule on F0 (decided by the owner)",
      g.f0.miss === null
        ? ["No covered row misses on F0: G1 is not played and the rule does not apply."]
        : [
            `- missed: ${g.f0.miss.missed.join(", ")}`,
            ...sets.flatMap((s) => g.f0.miss!.bySet[s].classes.map((c) => `- set ${String(s)} class ${c.class}: ${c.because.join("; ")}`)),
            ...bullets(g.f0.miss.options),
          ],
    ),
    ...section("Class (iii)'s suppliers (missSplit, AM-18 item 6)", bullets(g.f0.suppliers)),
    ...section("Stream folds by arm", [...records.keys()].flatMap((id) => sets.flatMap((s) => (records.get(id)?.[s] === undefined ? [] : [`- ${id} set ${String(s)}: ${LEAGUES.map((l) => `${l} ${gamesFold(records.get(id)![s]!, l)}`).join(", ")}`])))),
  );
  return `${out.join("\n")}\n`;
}

function atWinnerReport(title: string, which: "6" | "7", sec: SecondStep<Step6Grade> | SecondStep<Step7Grade>, twins: Readonly<Record<string, string>>, meta: SecondMeta): string {
  const s = sec.grade.sections;
  const o = s.outcome;
  const out = headOf(title, meta);
  out.push(
    `The arms are read by their step's ids: ${Object.entries(twins).filter(([a, b]) => a !== b).map(([a, b]) => `${a} is ${b}`).join(", ")}. The verdicts stand beside step ${which}'s own committed record, never over it.`,
    "",
    ...section("Summary", [
      `- New misses (${NEW_MISS}): ${sec.newMisses.length === 0 ? "none" : sec.newMisses.join("; ")}`,
      `- Structural faults: ${o.faults.length === 0 ? "none" : o.faults.join("; ")}`,
      `- Guard breaches: ${o.breaches.length === 0 ? "none" : o.breaches.join("; ")}`,
      `- Graded misses at T6: ${o.misses.length === 0 ? "none" : o.misses.join("; ")}`,
      `- D6 misses: ${o.d6Misses.length === 0 ? "none" : o.d6Misses.join("; ")}`,
      `- Splits: ${o.splits.length === 0 ? "none" : o.splits.join("; ")}`,
    ]),
    ...section("Each clause beside its step's own verdict", comparedLines(sec.compared)),
    ...section("The clauses", clauseLines(s.clauses)),
    ...("probes" in s ? section("The probe readings AM-20 and AM-21 add", clauseLines(s.probes)) : []),
    ...section("The proofs and fold checks", s.proofs.map((p) => `- **${p.id}** ${p.verdict}: ${p.what} (arms ${p.arms.join(", ") || "none"}); ${p.detail}`)),
    ...section("The replays and stream equalities of this grader", bullets([...s.replays, ...("equality" in s ? s.equality : [])])),
    ...section(`The guard rows at T6 (AM-19's rule, step ${which}'s pairs)`, guardText(s.guard)),
    ...section("Counts beside the clauses", bullets(s.counts)),
    ...section("What this grader does not read", bullets(s.waits)),
  );
  return `${out.join("\n")}\n`;
}

export interface SecondRecordFiles {
  readonly report: string;
  readonly out: string;
  readonly report6: string;
  readonly out6: string;
  readonly report7: string;
  readonly out7: string;
}

/** R32's six paths: the two named, and the at-winner pairs beside each. */
export function secondRecordFiles(report: string, out: string): SecondRecordFiles {
  return {
    report,
    out,
    report6: join(dirname(report), `${PASS2_AT_WINNER_6}.md`),
    out6: join(dirname(out), `${PASS2_AT_WINNER_6}.json`),
    report7: join(dirname(report), `${PASS2_AT_WINNER_7}.md`),
    out7: join(dirname(out), `${PASS2_AT_WINNER_7}.json`),
  };
}

export function renderSecondRecords(g: SecondGrade, records: Pass2Records, meta: SecondMeta, files: SecondRecordFiles): Readonly<Record<string, string>> {
  const armsOf = (twins: Readonly<Record<string, string>>): Record<string, unknown> =>
    Object.fromEntries(Object.values(twins).flatMap((id) => sets.flatMap((s) => (records.get(id)?.[s] === undefined ? [] : [[`${id}.set${String(s)}`, slimRecord(records.get(id)![s]! as never)]]))));
  const head = { filedDigest: (records.get("F0")?.[1]?.stamp as { readonly filedDigest?: string } | undefined)?.filedDigest, amendments: meta.amendments, fingerprint: meta.fingerprint, commits: meta.commits, clock: PASS2_CLOCK_LABEL, ...(meta.dryRun === true ? { dryRun: true } : {}) };
  const json = (v: unknown): string => jsonText(sanitize(v) as JsonValue);
  const atWinner = (format: string, sec: SecondStep<Step6Grade> | SecondStep<Step7Grade>, twins: Readonly<Record<string, string>>): string =>
    json({ format, ...head, twins, outcome: sec.grade.sections.outcome, newMisses: sec.newMisses, compared: sec.compared, arms: armsOf(twins), grade: sec.grade.sections });
  return {
    [files.report]: renderStep5bSecondReport(g, records, meta),
    [files.out]: json({
      format: PASS2_MEASURES_FORMAT,
      ...head,
      faults: g.faults.faults,
      checks: g.faults.lines,
      twin: { rows: g.faults.twin.rows, pick: g.faults.twin.pick },
      guard: g.guard,
      f0: g.f0,
      newMisses: [...g.step6.newMisses, ...g.step7.newMisses],
      streams: Object.fromEntries([...records.keys()].flatMap((id) => sets.flatMap((s) => (records.get(id)?.[s] === undefined ? [] : [[`${id}.set${String(s)}`, pass2StreamsOf(records.get(id)![s]!)]])))),
    }),
    [files.report6]: atWinnerReport("ADR-089 step 6 at the winner: the second grading at T6 (AM-13 item 27)", "6", g.step6, STEP6_TWINS, meta),
    [files.out6]: atWinner(`${STEP6_MEASURES_FORMAT}+at-winner`, g.step6, STEP6_TWINS),
    [files.report7]: atWinnerReport("ADR-089 step 7 at the winner: the second grading at T6 (AM-18 item 5)", "7", g.step7, STEP7_TWINS, meta),
    [files.out7]: atWinner(`${STEP7_MEASURES_FORMAT}+at-winner`, g.step7, STEP7_TWINS),
  };
}

// --- the run ------------------------------------------------------------------------------------------------------------------

export interface SecondGradeOptions {
  readonly report: string;
  readonly out: string;
  readonly cacheParent: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly log?: (line: string) => void;
  readonly gate?: Step5bGateState;
  /** Tests only, with a cache and records outside the package: a shortened corpus, graded despite its faults as a DRY RUN. */
  readonly testCorpus?: Step1Corpus;
  readonly references?: SecondReferences;
}

export interface SecondGradeResult {
  readonly grade: SecondGrade;
  readonly wrote: readonly string[];
}

const isInPackage = (path: string): boolean => realOf(resolve(path)).startsWith(`${realOf(PKG_ROOT).replace(/\/$/, "")}/`);

const playCommandOf = (ids: readonly string[]): string => `pnpm --filter @ff/calibration pocket -- --step 5b --pass 2 --arms ${ids.join(",")}`;

/** Everything the grade needs from the cache, or the refusal naming what is missing and the command that plays it. */
export function readSecondCache(cacheDir: string, arms: ReadonlyMap<string, Pass2Arm>, env: Step1Env, amendments: string, corpus: Step1Corpus): { readonly records: Map<string, Pass2BySet>; readonly fresh: Pass2Freshes } {
  const records = new Map<string, Pass2BySet>();
  const missing: { id: string; s: SeedSet }[] = [];
  const read = (id: string, s: SeedSet): void => {
    const path = armFileOf(cacheDir, id as never, s);
    if (!existsSync(path)) return void missing.push({ id, s });
    const r = readPass2Record(path);
    const a = arms.get(id)!;
    const problems = cachedPass2Problems(r, pass2StampOf(a, s, env, amendments, corpus), a);
    if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-25): refused to grade: the cached ${id} set ${String(s)} at ${path} is not this build's arm: ${problems.join("; ")}`);
    records.set(id, { ...(records.get(id) ?? {}), [s]: r });
  };
  for (const id of PASS2_IDS) for (const s of sets) read(id, s);
  if (arms.has("G1") && sets.some((s) => existsSync(armFileOf(cacheDir, "G1" as never, s)))) for (const s of sets) read("G1", s);
  const fresh: Pass2Freshes = {};
  const missingFresh: string[] = [];
  for (const id of PASS2_FRESH_IDS) {
    for (const s of sets) {
      const path = pass2FreshFileOf(cacheDir, id, s);
      if (!existsSync(path)) {
        missingFresh.push(`${id} set ${String(s)} fresh (${pass2FreshCommandOf(id, s, path)})`);
        continue;
      }
      const f = JSON.parse(readFileSync(path, "utf8")) as Pass2Fresh;
      const a = arms.get(id)!;
      const problems: string[] = f.format === PASS2_FRESH_FORMAT && f.id === id && f.seedSet === s ? [...cachedPass2Problems(f.record, pass2StampOf(a, s, env, amendments, corpus), a)] : ["not this base's fresh play"];
      if (problems.length === 0 && canonicalise(f.streams as unknown as JsonValue) !== canonicalise(pass2StreamsOf(f.record) as unknown as JsonValue)) problems.push("its streams are not its record's");
      if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-25): refused to grade: ${path} is not this build's ${id} set ${String(s)} fresh play: ${problems.join("; ")}`);
      fresh[id] = { ...(fresh[id] ?? {}), [s]: f };
    }
  }
  if (missing.length > 0 || missingFresh.length > 0) {
    const ids = [...new Set(missing.map((m) => m.id))];
    const parts = [
      ...(missing.length === 0 ? [] : [`${String(missing.length)} arm-set(s) are not cached (${missing.map((m) => `${m.id}.set${String(m.s)}`).join(", ")}); play them with: ${playCommandOf(ids)}`]),
      ...missingFresh.map((m) => `missing ${m}`),
    ];
    throw new Error(`ADR-089 step 5b (AM-25): refused to grade, nothing written: ${parts.join("; ")}`);
  }
  return { records, fresh };
}

/** The grade from the cache, and R32's three record pairs. */
export function runSecondGrade(opts: SecondGradeOptions): SecondGradeResult {
  const log = opts.log ?? ((): void => undefined);
  const dryRun = opts.testCorpus !== undefined;
  const files = secondRecordFiles(opts.report, opts.out);
  const paths = Object.values(files) as string[];
  if (dryRun && (isInPackage(opts.cacheParent) || paths.some(isInPackage))) throw new Error(PASS2_SHORT_CORPUS_REFUSAL);
  if (opts.env.dirty) throw new Error(PASS2_DIRTY_REFUSAL);
  const already = paths.filter((p) => existsSync(p));
  if (already.length > 0) throw new Error(`ADR-089 step 5b (AM-25): refused before anything is read: ${already.join(", ")} ${already.length === 1 ? "is" : "are"} there already, and R32's records are final once written. Nothing was written`);
  const gate = step5bGateRefusal(opts.gate ?? step5bGateState());
  if (gate !== undefined) throw new Error(gate);
  const why = t6SelectionProblem();
  const refusal = step5bPass2Refusal(why === undefined);
  if (refusal !== undefined) throw new Error(`${refusal} (${why!})`);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath);
  const cacheDir = pass2CacheDir(opts.cacheParent, opts.env);
  const arms = buildPass2Arms(pre, [...PASS2_IDS, "G1"]);
  const { records, fresh } = readSecondCache(cacheDir, arms, opts.env, pre.digest, opts.testCorpus ?? FULL_CORPUS);
  log(`pocket step 5b pass 2: grading from ${cacheDir}`);
  const refs = opts.references ?? loadSecondReferences();
  // The preflight held 5b's view to its pin; this reads the same view for the guard (AM-19).
  const view = amendmentsAtStep(loadAmendments(opts.amendmentsPath, openFiling(opts.filedPath)), "5b");
  const grade = gradeSecond(records, fresh, refs, pre, view);
  if (grade.faults.faults.length > 0 && !dryRun) throw new Error(`ADR-089 step 5b (AM-25): ${String(grade.faults.faults.length)} fault(s), so nothing is written:\n  ${grade.faults.faults.join("\n  ")}`);
  if (grade.f0.miss !== null && records.get("G1")?.[2] === undefined && !dryRun) {
    throw new Error(`ADR-089 step 5b (AM-25): F0 misses ${grade.f0.miss.missed.join(", ")}, so the miss rule's option A is owed: play G1 with ${playCommandOf(["G1"])}, then grade again. Nothing is written`);
  }
  const commits = [...new Set([...records.values()].flatMap((b) => sets.flatMap((s) => (b[s] === undefined ? [] : [b[s]!.stamp.commit]))))].sort();
  const texts = renderSecondRecords(grade, records, { fingerprint: opts.env.fingerprint, commits, node: opts.env.node, amendments: pre.digest, ...(dryRun ? { dryRun } : {}) }, files);
  for (const [path, text] of Object.entries(texts)) writeAtomic(path, text);
  log(`pocket step 5b pass 2: wrote ${Object.keys(texts).join(", ")}`);
  log(`pocket step 5b pass 2: guard breaches ${String(grade.guard.breaches.length)}; F0 misses ${String(grade.f0.misses.length)}; new misses of steps 6 and 7: ${[...grade.step6.newMisses, ...grade.step7.newMisses].join("; ") || "none"}`);
  return { grade, wrote: Object.keys(texts) };
}

/** `pocket --step 5b --pass 2 --report <md> --out <json>`. */
export function pass2GradeCommand(args: Step5bArgs, log: (line: string) => void): void {
  if (args.report === undefined || args.out === undefined || args.shard !== undefined || args.arms !== undefined || args.seedSet !== undefined) {
    throw new Error("ADR-089 step 5b (AM-25): refused before anything plays: the grade takes both --report and --out, and no --shard, --arms or --seed-set. Nothing has played");
  }
  const closed = closedPass2Writes(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b (AM-25): ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 5b pass 2: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  runSecondGrade({ report: args.report, out: args.out, cacheParent: args.cache ?? join(PKG_ROOT, PASS2_CACHE), filedPath, amendmentsPath: join(PKG_ROOT, AMENDMENTS_PATH), env, log });
}
