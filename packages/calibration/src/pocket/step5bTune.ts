/**
 * ADR-089 RELOCATED STEP 5b, THE TUNE ROUND (AM-24; ADR-089 Appendix M, M.10, readings R23 to R27): one more round of the distance build.
 *
 *   pocket -- --step 5b --tune --fit F0
 *   pocket -- --step 5b --tune --fit F2 [--shard i/n]
 *   pocket -- --step 5b --tune [--shard i/n] [--arms T3,T8] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]
 *   pocket -- --step 5b --tune --fit F2 --refit [--shard i/n]
 *   pocket -- --step 5b --tune --digests --out <file>
 *
 * It is AM-23's pass (`step5bDistance.ts`) with a man in his block timed from his pace (`pocket.places.pressure.feltStart` PACE, petition
 * P29), shorter clocks on the grid, and the quarterback-move rows read as the real script reads them (`tuneReaders.ts`). AM-23's records are
 * final (`STEP5B_DISTANCE_FINAL`) and its commands read the amendments file cut after AM-23.
 *
 *  - THE GATE (`tuneGateState`, `tuneGateWaits`): read from the package and the engine's source, never from a flag given: 5b's view at
 *    `STEP5B_AMENDMENTS_PIN` holding AM-24 (the owner's tap of 2026-12-24T17:53:47Z by its time and words); P26 to P28c and the L lift;
 *    P29 true in BOTH the engine (`P29_IN_CONTRACTS`, read from its source) and calibration's mirror (the owner's typed yes, which lands the
 *    words in contracts and flips both); step 6's and 7's digests; the first pass's and AM-23's records final; F0 then F2 before any grid arm;
 *    a clean tree.
 *  - F0 (`runTuneF0`): the extra yards under PACE, by halving on [-1, 2] against the engaged pressure moment's median distance, 2.3 yd.
 *  - F2 (`runTuneF2`): the felt horizon on the new count's loss. The new count reads what the quarterback does (his picks, hits, sacks), which
 *    another horizon would change, so it cannot be re-read from one stream as AM-23's physical count was: every distinct value of the grid (the
 *    felt times are whole tenths, so 11 of the 21) is played on the generated league's seed set 1. The re-read of F0's stream (the physical
 *    count) is printed as information.
 *  - THE PASS (`runTune`): T3 to T10 on both seed sets, cached by source fingerprint from a clean tree; the pick by the new count's loss on the
 *    generated league's seed set 1 (AM-23's rule), with hit or sack and sacks beside every arm.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tunables } from "@ff/engine";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments, type AmendmentsFile } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import type { SeedSet } from "./corpus.js";
import { buildDistanceArm, DISTANCE_FIT_R, TUNE_GRID_IDS, TUNE_GRID_R, type DistanceArm, type DistanceBuildOptions } from "./distanceArms.js";
import { agreementOf, horizonsOf, physicalCurveAt } from "./distanceReaders.js";
import { STEP0_FILED_DIGEST, type JsonValue } from "./filed.js";
import { SEED_SETS } from "./guardAm1.js";
import type { League } from "./report.js";
import { P26_IN_CONTRACTS, P27_IN_CONTRACTS, P28A_IN_CONTRACTS, P28B_IN_CONTRACTS, P28C_IN_CONTRACTS, P29_IN_CONTRACTS, POCKET_1_S6_DIGEST, POCKET_1_S7_DIGEST, step6Bundle, step7Bundle, STEP7_ON_L_BUILT } from "./rules.js";
import { RELEASE_BINS } from "./selection.js";
import { AFTER_OWNER_FORM, openFiling, sanitize, type Step5bArgs } from "./step0.js";
import { armFileOf, FULL_CORPUS, jsonText, realOf, STEP1_CALLER, step1Env, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { step3StampOf } from "./step3.js";
import { binsOf, preflightStep5b, STEP5B_FIRST_PASS_FILE, STEP5B_FIRST_PASS_FINAL } from "./step5b.js";
import {
  binIndexOf,
  closedDistanceWrites,
  distanceDigestsOf,
  DISTANCE_F1_FILE,
  DISTANCE_REAL,
  DISTANCE_RECORDS,
  FIT_CORPUS,
  lossOf,
  pickOf,
  playDistanceArm,
  readerTable,
  readDistanceRecord,
  rowOf,
  STEP5B_DISTANCE_FINAL,
  summaryOf,
  type DistanceDigestsLeague,
  type DistancePick,
  type DistanceRecord,
  type DistanceRecords,
  type DistanceRow,
  type PlayDistanceOptions,
  type ReaderSummary,
} from "./step5bDistance.js";
import { cachedStep7Problems, step7CacheDir } from "./step7.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { thirdsOf } from "./s6Checks.js";
import type { Step7Record } from "./s7Grade.js";
import type { ArmId } from "./arms.js";
import { emptyTuneFold, foldTuneGame, TUNE_LAP_KINDS, tuneMovesOf, type TuneFold, type TuneMoveSummary } from "./tuneReaders.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

// --- the constants ----------------------------------------------------------------------------------------------

export const TUNE_ENTRY = "AM-24";
/**
 * This round's own view of the amendments file (AM-1 to AM-24): its records are stamped with it, and its commands read the file cut
 * after AM-24 (`amendmentsThrough`), so AM-25, filed before the same step, leaves them where they were.
 */
export const TUNE_AMENDMENTS_PIN = "fnv1a:c671c14b";
const TUNE_VIEW = Object.freeze({ through: TUNE_ENTRY, pin: TUNE_AMENDMENTS_PIN });
/** The owner's word that opens the round (a card tap), as AM-24 files it. It is not the P29 typed yes, which the engine's and calibration's flags carry. */
export const TUNE_OWNER_WORD = Object.freeze({ answeredAt: "2026-12-24T17:53:47Z", words: "Tune it once more", entry: TUNE_ENTRY });

export { TUNE_GRID_IDS, TUNE_GRID_R };
/** The fit arms: TF0 (F0's steps), TF2 (F2's plays) and TF4 (F2's re-fit at the winner). */
export const TUNE_FIT_IDS: readonly string[] = Object.freeze(["TF0", "TF2", "TF4"]);
/** AM-23's fitted cone base (F1), kept: it topped out, and the owner was told "I would leave it at the top". */
export const TUNE_CONE_FREE_BASE = 87.5;

export const TUNE_CACHE = "data-cache/pocket-step5b-tune";
export const TUNE_F0_FILE = "reports/adr-089-step5b.tune.f0.json";
export const TUNE_F2_FILE = "reports/adr-089-step5b.tune.f2.json";
export const TUNE_REFIT_FILE = "reports/adr-089-step5b.tune.f2-refit.json";
/** The round's own records (the grade's `--report` and `--out`), written once: final when they exist. */
export const TUNE_RECORDS = Object.freeze(["reports/adr-089-step5b.tune.md", "reports/adr-089-step5b.tune.json"] as const);
export const TUNE_F0_FORMAT = "adr-089-step5b-tune-f0/v1";
export const TUNE_F2_FORMAT = "adr-089-step5b-tune-f2/v1";
export const TUNE_REFIT_FORMAT = "adr-089-step5b-tune-f2-refit/v1";
export const TUNE_MEASURES_FORMAT = "adr-089-step5b-tune-measures/v1";
export const TUNE_DIGESTS_FORMAT = "adr-089-step5b-tune-digests/v1";

export const F0_TARGET_YARDS = 2.3;
export const F0_BOUNDS: { readonly lo: number; readonly hi: number } = Object.freeze({ lo: -1, hi: 2 });
export const F0_MAX_PLAYS = 6;
export const F0_MIN_BRACKET = 0.125;
/** The felt horizon F0 plays at (AM-23's F2). */
export const F0_FELT_SECONDS = 0.55;

/** F2's grid (AM-24 `fits.F2.grid`): 0.50 to 1.50 by 0.05. */
export const TUNE_F2_GRID: readonly number[] = Object.freeze(Array.from({ length: 21 }, (_, i) => Number((0.5 + 0.05 * i).toFixed(2))));
/** The values played: felt times are whole tenths, so each x.x5 plays exactly as the tenth below it (AM-23's VF2 and VF3 did). */
export const TUNE_F2_PLAYED: readonly number[] = Object.freeze(Array.from({ length: 11 }, (_, i) => Number((0.5 + 0.1 * i).toFixed(1))));

/** AM-23's numbers, printed beside the pick and deciding nothing. */
export const AM23_BESIDE = Object.freeze({ v9GenSet1: 0.1515, v8GenSet1: 0.1666 });

export const TUNE_DIRTY_REFUSAL =
  "ADR-089 step 5b (AM-24): refused before anything plays: this tree is dirty, and the tune round's cache is made only from a clean tree: commit first. Nothing has played and no cache was made";
export const TUNE_SHORT_CORPUS_REFUSAL =
  "ADR-089 step 5b (AM-24): refused before anything plays: the tune round's cache and records are made from the full corpus only (it takes no corpus). Nothing has played and no cache was made";

const fix = (v: number | null | undefined, d = 3): string => (v === null || v === undefined ? "n/a" : v.toFixed(d));

// --- the arms ----------------------------------------------------------------------------------------------------

export interface TuneDials {
  /** `pocket.places.pressure.feltExtraYards` under PACE (F0). */
  readonly extraYards: number;
  /** `pocket.places.pressure.pressureFeltSeconds` (F2). */
  readonly pressureFeltSeconds: number;
}

export const tuneClockOf = (id: string): number | undefined => (TUNE_GRID_IDS.includes(id) ? Number(id.slice(1)) : TUNE_FIT_IDS.includes(id) ? DISTANCE_FIT_R : undefined);

/** One tune arm: AM-23's tree with every piece on, on clock R, under PACE with the dials. */
export function buildTuneArm(id: string, dials: TuneDials, o: DistanceBuildOptions & { readonly R?: number } = {}): DistanceArm {
  const R = o.R ?? tuneClockOf(id);
  if (R === undefined) throw new RangeError(`step5bTune: ${id} is not a tune arm (${[...TUNE_GRID_IDS, ...TUNE_FIT_IDS].join(", ")})`);
  const built = buildDistanceArm(id, { coneFreeBase: TUNE_CONE_FREE_BASE, pressureFeltSeconds: dials.pressureFeltSeconds }, { ...o, R, pieces: "ALL", pace: { extraYards: dials.extraYards } });
  return Object.freeze({
    ...built,
    what: `pocket-1.s7's every part at L R ${String(R)} with the distance build, a man in his block timed from his pace (AM-24)`,
    role: TUNE_GRID_IDS.includes(id) ? "a tune grid point (AM-24)" : "a fit arm (AM-24 F0 or F2)",
  } as DistanceArm);
}

// --- the gate -------------------------------------------------------------------------------------------------------

export interface TuneGateState {
  readonly amendmentsProblem?: string;
  readonly viewDigest?: string;
  readonly viewPin: string | null;
  readonly go?: { readonly ts: unknown; readonly words: unknown; readonly answeredAt: unknown; readonly gateWords: unknown };
  readonly petitions: Readonly<Record<"P26" | "P27" | "P28A" | "P28B" | "P28C", boolean>>;
  readonly lifted: boolean;
  /** P29: the engine's flag as its source declares it (`undefined` when it cannot be read) and calibration's mirror. */
  readonly p29: { readonly engine: boolean | undefined; readonly mirror: boolean };
  readonly digestsHold: { readonly s6: boolean; readonly s7: boolean };
  readonly firstPassFinal: boolean;
  /** AM-23's records: final, and the pick its committed measures record. */
  readonly am23: { readonly final: boolean; readonly winner?: string; readonly problem?: string };
}

/** The engine's `P29_IN_CONTRACTS` as `sim/pocketRules.ts` declares it (off the barrel, so read from its source, as the tests read the other petitions). */
export function engineP29(pkgRoot: string = PKG_ROOT): boolean | undefined {
  const path = join(pkgRoot, "..", "engine", "src", "sim", "pocketRules.ts");
  if (!existsSync(path)) return undefined;
  const m = [...readFileSync(path, "utf8").matchAll(/^export const P29_IN_CONTRACTS = (true|false);$/gm)];
  return m.length === 1 ? m[0]![1] === "true" : undefined;
}

type Rec = Readonly<Record<string, unknown>>;
const recordOf = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : undefined);

export function tuneGoFacts(file: AmendmentsFile): TuneGateState["go"] {
  const e = file.entries.find((x) => x.id === TUNE_ENTRY);
  if (e === undefined) return undefined;
  const word = recordOf(e.ownersWord);
  const gate = recordOf(recordOf(e.rule["gate"])?.["tune"]);
  return { ts: word?.["ts"], words: word?.["words"], answeredAt: gate?.["answeredAt"], gateWords: gate?.["words"] };
}

export function tuneGateState(paths: { readonly pkgRoot?: string; readonly amendments?: string } = {}): TuneGateState {
  const pkgRoot = paths.pkgRoot ?? PKG_ROOT;
  let view: AmendmentsFile | undefined;
  let amendmentsProblem: string | undefined;
  try {
    view = amendmentsThrough(amendmentsAtStep(loadAmendments(paths.amendments ?? join(pkgRoot, AMENDMENTS_PATH), openFiling(join(pkgRoot, FILED_PATH))), "5b"), TUNE_ENTRY);
  } catch (e) {
    amendmentsProblem = e instanceof Error ? e.message : String(e);
  }
  const go = view === undefined ? undefined : tuneGoFacts(view);
  const measures = join(pkgRoot, DISTANCE_RECORDS[1]);
  let am23: TuneGateState["am23"];
  if (!existsSync(measures)) am23 = { final: STEP5B_DISTANCE_FINAL, problem: `AM-23's record ${DISTANCE_RECORDS[1]} is not committed` };
  else {
    const winner = recordOf(recordOf(JSON.parse(readFileSync(measures, "utf8")))?.["pick"])?.["winner"];
    am23 = { final: STEP5B_DISTANCE_FINAL, ...(typeof winner === "string" ? { winner } : { problem: "AM-23's record holds no pick" }) };
  }
  return {
    ...(amendmentsProblem === undefined ? {} : { amendmentsProblem }),
    ...(view === undefined ? {} : { viewDigest: amendmentsDigest(view) }),
    viewPin: TUNE_AMENDMENTS_PIN,
    ...(go === undefined ? {} : { go }),
    petitions: { P26: P26_IN_CONTRACTS, P27: P27_IN_CONTRACTS, P28A: P28A_IN_CONTRACTS, P28B: P28B_IN_CONTRACTS, P28C: P28C_IN_CONTRACTS },
    lifted: STEP7_ON_L_BUILT,
    p29: { engine: engineP29(pkgRoot), mirror: P29_IN_CONTRACTS },
    digestsHold: { s6: step6Bundle().engineRules?.overlayDigest === POCKET_1_S6_DIGEST, s7: step7Bundle().engineRules?.overlayDigest === POCKET_1_S7_DIGEST },
    firstPassFinal: STEP5B_FIRST_PASS_FINAL && existsSync(join(pkgRoot, STEP5B_FIRST_PASS_FILE)),
    am23,
  };
}

/** Every condition of the gate still waiting, numbered as AM-24's `rule.gate.tune.reads` numbers them; empty when the round may play. */
export function tuneGateWaits(st: TuneGateState): readonly string[] {
  const waits: string[] = [];
  if (st.amendmentsProblem !== undefined) waits.push(`(1) an amendments file that loads: ${st.amendmentsProblem}`);
  else {
    if (st.viewPin === null) waits.push("(1) the round's view of the amendments file pinned: TUNE_AMENDMENTS_PIN is null");
    else if (st.viewDigest !== st.viewPin) waits.push(`(1) 5b's view of the amendments file, cut after ${TUNE_ENTRY}, as pinned: it digests to ${String(st.viewDigest)}, not TUNE_AMENDMENTS_PIN ${st.viewPin}; an amendment is append-only`);
    const go = st.go;
    if (go === undefined) waits.push(`(1) the owner's word of ${TUNE_OWNER_WORD.answeredAt} filed in ${TUNE_ENTRY} (5b's view holds no ${TUNE_ENTRY}), before the first arm`);
    else {
      if (typeof go.answeredAt !== "string" || !AFTER_OWNER_FORM.test(go.answeredAt)) waits.push(`(1) the time of the owner's word: ${TUNE_ENTRY}'s rule.gate.tune.answeredAt is ${JSON.stringify(go.answeredAt ?? null)}, not an ISO 8601 UTC time`);
      else if (go.answeredAt !== go.ts || go.answeredAt !== TUNE_OWNER_WORD.answeredAt) waits.push(`(1) the owner's word of ${TUNE_OWNER_WORD.answeredAt}: ${TUNE_ENTRY} files ${go.answeredAt} and ownersWord.ts ${JSON.stringify(go.ts ?? null)}`);
      if (go.words !== TUNE_OWNER_WORD.words || go.gateWords !== TUNE_OWNER_WORD.words) waits.push(`(1) the owner's word on file: ${TUNE_ENTRY}'s ownersWord.words and rule.gate.tune.words are ${JSON.stringify(go.words ?? null)} and ${JSON.stringify(go.gateWords ?? null)}, not "${TUNE_OWNER_WORD.words}"`);
    }
  }
  const out = (Object.entries(st.petitions) as [string, boolean][]).filter(([, v]) => !v).map(([k]) => k);
  if (out.length > 0) waits.push(`(2) the distance build's petitions in contracts (${out.join(", ")})`);
  if (!st.lifted) waits.push("(2) STEP7_ON_L_BUILT is true");
  if (st.p29.engine !== true || !st.p29.mirror) {
    waits.push(`(3) contracts edit P29, the owner's typed yes: P29_IN_CONTRACTS is ${st.p29.engine === undefined ? "unreadable" : String(st.p29.engine)} in the engine and ${String(st.p29.mirror)} in calibration's mirror; both must be true`);
  }
  if (!st.digestsHold.s6) waits.push("(4) POCKET_1_S6_DIGEST holds: step 6's bundle no longer digests to it");
  if (!st.digestsHold.s7) waits.push("(4) POCKET_1_S7_DIGEST holds: step 7's bundle no longer digests to it");
  if (!st.firstPassFinal) waits.push("(5) the first pass's records final");
  if (!st.am23.final) waits.push("(5) AM-23's records final (STEP5B_DISTANCE_FINAL)");
  if (st.am23.problem !== undefined) waits.push(`(5) ${st.am23.problem}`);
  else if (st.am23.winner !== "V9") waits.push(`(5) AM-23's recorded pick is V9 (it records ${String(st.am23.winner)})`);
  return waits;
}

export function tuneGateRefusal(st: TuneGateState): string | undefined {
  const waits = tuneGateWaits(st);
  return waits.length === 0 ? undefined : `ADR-089 step 5b (AM-24): refused before anything plays (the gate, AM-24 rule.gate.tune): it waits for ${waits.join("; ")}. Nothing has played and no cache was made`;
}

// --- the fit records -------------------------------------------------------------------------------------------------

export interface F0Step {
  readonly k: number;
  readonly extraYards: number;
  /** The engaged pressure moment's median distance, yards. */
  readonly distance: number;
  readonly freeDistance: number | null;
  readonly engagedShare: number | null;
  readonly arrivedMoments: number;
  readonly pressurePer100: number | null;
  readonly firstPressureMedian: number | null;
  readonly underCenterFlag: number | null;
  readonly overlayDigest: string;
  readonly tunablesDigest: string;
  readonly dropbacks: number;
  readonly pressured: number;
}

export interface TuneF0Record {
  readonly format: typeof TUNE_F0_FORMAT;
  readonly entry: typeof TUNE_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly R: number; readonly league: "gen"; readonly seedSet: 1; readonly arm: "TF0"; readonly coneFreeBase: number; readonly pressureFeltSeconds: number };
  readonly target: number;
  readonly bounds: { readonly lo: number; readonly hi: number };
  readonly steps: readonly F0Step[];
  readonly fitted: { readonly extraYards: number; readonly step: number; readonly distance: number; readonly gap: number };
  readonly boundReached: "low" | "high" | null;
}

export interface TuneF2Value {
  readonly pressureFeltSeconds: number;
  readonly newCountLoss: number | null;
  readonly physicalLoss: number | null;
  readonly overlayDigest: string;
}

export interface TuneF2Record {
  readonly format: typeof TUNE_F2_FORMAT;
  readonly entry: typeof TUNE_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly R: number; readonly league: "gen"; readonly seedSet: 1; readonly arm: "TF2" };
  readonly extraYards: number;
  readonly grid: readonly number[];
  readonly values: readonly TuneF2Value[];
  /** Information: the physical-count loss re-read from F0's final stream at each grid value (no feedback), and the rebuild's agreement. */
  readonly reread: { readonly losses: readonly (number | null)[]; readonly pick: number; readonly agreementAtStart: { readonly agree: number; readonly ticks: number } };
  readonly fitted: { readonly pressureFeltSeconds: number; readonly newCountLoss: number };
}

export interface TuneRefitRecord {
  readonly format: typeof TUNE_REFIT_FORMAT;
  readonly entry: typeof TUNE_ENTRY;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly winner: string;
  readonly R: number;
  /** F0's target read at the winner's grid arm (generated league, seed set 1): printed, not re-fitted. */
  readonly f0TargetAtWinner: { readonly engagedDistance: number | null; readonly target: number };
  readonly values: readonly TuneF2Value[];
  readonly pick: { readonly pressureFeltSeconds: number; readonly newCountLoss: number };
  readonly order: { readonly before: readonly { readonly id: string; readonly loss: number }[]; readonly after: readonly { readonly id: string; readonly loss: number }[]; readonly changed: boolean; readonly winnerAfter: string };
}

export interface TuneFits {
  readonly f0?: TuneF0Record;
  readonly f2?: TuneF2Record;
}

function readFitFile<T extends { readonly format: string }>(path: string, format: string): T | undefined {
  if (!existsSync(path)) return undefined;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as T;
  if (parsed.format !== format) throw new Error(`${path}: not a tune fit record (format ${String(parsed.format)}, wanted ${format})`);
  return parsed;
}

export function readTuneFits(pkgRoot: string = PKG_ROOT): TuneFits {
  const f0 = readFitFile<TuneF0Record>(join(pkgRoot, TUNE_F0_FILE), TUNE_F0_FORMAT);
  const f2 = readFitFile<TuneF2Record>(join(pkgRoot, TUNE_F2_FILE), TUNE_F2_FORMAT);
  return { ...(f0 === undefined ? {} : { f0 }), ...(f2 === undefined ? {} : { f2 }) };
}

const recordedRefusal = (fit: "F0" | "F2" | "F2 re-fit", path: string): string | undefined =>
  existsSync(path) ? `ADR-089 step 5b (AM-24): ${fit} refused: it is recorded (${path} exists); a fit record is written once and never re-fitted. Nothing has played` : undefined;

function writeOnce(path: string, record: unknown): void {
  if (existsSync(path)) throw new Error(`ADR-089 step 5b (AM-24): ${path} already exists; a fit record is written once and never over. Nothing was written`);
  writeAtomic(path, jsonText(sanitize(record)));
}

/** The dials the grid plays at: F0's yards and F2's horizon; refused until both are recorded, F0 first. */
export function fittedTune(fits: TuneFits): TuneDials {
  if (fits.f0 === undefined) throw new Error(`ADR-089 step 5b (AM-24): refused before anything plays: the grid waits for F0's record (${TUNE_F0_FILE}). Run --fit F0, commit its record, then --fit F2. Nothing has played`);
  if (fits.f2 === undefined) throw new Error(`ADR-089 step 5b (AM-24): refused before anything plays: the grid waits for F2's record (${TUNE_F2_FILE}). Run --fit F2 and commit its record. Nothing has played`);
  if (fits.f2.extraYards !== fits.f0.fitted.extraYards) throw new Error(`ADR-089 step 5b (AM-24): refused: F2's record was made at ${String(fits.f2.extraYards)} extra yards, not F0's ${String(fits.f0.fitted.extraYards)}. Nothing has played`);
  return { extraYards: fits.f0.fitted.extraYards, pressureFeltSeconds: fits.f2.fitted.pressureFeltSeconds };
}

// --- one arm-set: the play -----------------------------------------------------------------------------------------

/** AM-23's record with the Fix 4 folds beside it. */
export type TuneRecord = DistanceRecord & { readonly tune: Record<League, TuneFold> };

export function playTuneArm(id: string, seedSet: SeedSet, env: Step1Env, opts: PlayDistanceOptions): TuneRecord {
  const folds: Record<League, TuneFold> = { flat: emptyTuneFold(), gen: emptyTuneFold() };
  const r = playDistanceArm(id, seedSet, env, {
    ...opts,
    visit: (league, events, tunables) => {
      opts.visit?.(league, events, tunables);
      foldTuneGame(folds[league], events);
    },
  });
  return { ...r, tune: sanitize(folds) as unknown as Record<League, TuneFold> };
}

export function tuneCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(TUNE_DIRTY_REFUSAL);
  return step7CacheDir(cacheParent, env);
}

const fitDirOf = (cacheDir: string): string => {
  const dir = join(cacheDir, "fit");
  mkdirSync(dir, { recursive: true });
  return dir;
};

function readTuneRecord(path: string): TuneRecord {
  const r = readDistanceRecord(path) as TuneRecord;
  if (r.tune === undefined) throw new Error(`${path}: a cached arm-set with no tune folds is not this round's (delete it)`);
  return r;
}

export type TunePlay = (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayDistanceOptions) => TuneRecord;

export interface TuneFitOptions {
  readonly env: Step1Env;
  readonly amendments: string;
  readonly classify: PlayDistanceOptions["classify"];
  readonly cacheParent: string;
  /** Default: the generated league whole, the flat league one game. Tests cut it. */
  readonly corpus?: Step1Corpus;
  readonly out?: string;
  readonly pkgRoot?: string;
  readonly log?: (line: string) => void;
  readonly play?: TunePlay;
  /** Tests only: the arms' petitions (a test's own set; one left out reads as its constant). */
  readonly petitions?: DistanceBuildOptions["petitions"];
  readonly thirdOf?: PlayDistanceOptions["thirdOf"];
  readonly thirds?: PlayDistanceOptions["thirds"];
}

const petitionsOf = (o: { readonly petitions?: DistanceBuildOptions["petitions"] }): DistanceBuildOptions => (o.petitions === undefined ? {} : { petitions: o.petitions });

/** Plays one fit arm on seed set 1, or reads it from the fit cache (refused when the cached one is not this build's arm). */
function fitStep(opts: TuneFitOptions, name: string, arm: DistanceArm, what: string): { readonly record: TuneRecord; readonly cached: boolean } {
  const cacheDir = tuneCacheDir(opts.cacheParent, opts.env);
  const path = join(fitDirOf(cacheDir), `${name}.json`);
  const corpus = opts.corpus ?? FIT_CORPUS;
  if (existsSync(path)) {
    const record = readTuneRecord(path);
    const problems = cachedStep7Problems(record, step3StampOf(arm.id as ArmId, 1, opts.env, opts.amendments, corpus, arm as never), arm as never);
    if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-24): the cached ${name} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
    return { record, cached: true };
  }
  opts.log?.(what);
  const record = (opts.play ?? playTuneArm)(arm.id, 1, opts.env, { corpus, ...(opts.log === undefined ? {} : { log: opts.log }), amendments: opts.amendments, classify: opts.classify, arm, ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }), ...(opts.thirds === undefined ? {} : { thirds: opts.thirds }) });
  writeAtomic(path, jsonText(record));
  return { record, cached: false };
}

// --- F0 ------------------------------------------------------------------------------------------------------------

function f0StepOf(k: number, extraYards: number, arm: DistanceArm, r: TuneRecord): F0Step {
  const s = summaryOf(r, "gen");
  const fold = r.distance.gen;
  if (s.momentDistance.engagedMedian === null) throw new Error(`ADR-089 step 5b (AM-24) F0: step ${String(k)} at ${String(extraYards)} extra yards has no engaged pressure moment`);
  return {
    k,
    extraYards,
    distance: s.momentDistance.engagedMedian,
    freeDistance: s.momentDistance.freeMedian,
    engagedShare: s.momentDistance.engagedShare,
    arrivedMoments: fold.momentState.ARRIVED,
    pressurePer100: s.pressurePer100,
    firstPressureMedian: s.firstPressure.median,
    underCenterFlag: s.mustAct05.underCenter,
    overlayDigest: arm.overlayDigest!,
    tunablesDigest: arm.tunablesDigest,
    dropbacks: fold.dropbacks,
    pressured: fold.pressured,
  };
}

/**
 * F0: halving of the extra yards on [-1, 2] (the distance falls as they rise), until the bracket is 0.125 yd or less or 6 plays. When every
 * play landed on one side, the end that side points to is played too (within the 6): still above 2.3 at +2, or at or below at -1, is a bound
 * reached, which goes to the owner. The fitted value is the played one nearest 2.3 (a tie to the lower). Written once.
 */
export function runTuneF0(opts: TuneFitOptions): { readonly record: TuneF0Record; readonly played: number; readonly cached: number } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, TUNE_F0_FILE);
  const recorded = recordedRefusal("F0", out);
  if (recorded !== undefined) throw new Error(recorded);
  const log = opts.log ?? ((): void => undefined);
  const steps: F0Step[] = [];
  let played = 0;
  let cached = 0;
  const run = (extraYards: number): F0Step => {
    const k = steps.length + 1;
    const arm = buildTuneArm("TF0", { extraYards, pressureFeltSeconds: F0_FELT_SECONDS }, petitionsOf(opts));
    const r = fitStep(opts, `F0.step${String(k)}`, arm, `pocket step 5b tune F0: step ${String(k)}, ${String(extraYards)} extra yards`);
    if (r.cached) cached += 1;
    else played += 1;
    const step = f0StepOf(k, extraYards, arm, r.record);
    steps.push(step);
    log(`pocket step 5b tune F0: step ${String(k)} extra ${String(extraYards)}: engaged moment's median distance ${fix(step.distance, 2)} yd (target ${String(F0_TARGET_YARDS)}), engaged ${fix(step.engagedShare, 1)}%, pressure ${fix(step.pressurePer100, 1)}/100, first at ${fix(step.firstPressureMedian, 1)} s, under-center flag ${fix(step.underCenterFlag, 1)}%`);
    return step;
  };
  let lo = F0_BOUNDS.lo;
  let hi = F0_BOUNDS.hi;
  while (steps.length < F0_MAX_PLAYS && hi - lo > F0_MIN_BRACKET) {
    const step = run(Number(((lo + hi) / 2).toFixed(6)));
    if (step.distance > F0_TARGET_YARDS) lo = step.extraYards;
    else hi = step.extraYards;
  }
  let boundReached: TuneF0Record["boundReached"] = null;
  const allAbove = steps.every((s) => s.distance > F0_TARGET_YARDS);
  const allBelow = steps.every((s) => s.distance <= F0_TARGET_YARDS);
  if ((allAbove || allBelow) && steps.length < F0_MAX_PLAYS) {
    const end = run(allAbove ? F0_BOUNDS.hi : F0_BOUNDS.lo);
    if (allAbove && end.distance > F0_TARGET_YARDS) boundReached = "high";
    if (allBelow && end.distance <= F0_TARGET_YARDS) boundReached = "low";
  }
  const gapOf = (s: F0Step): number => Math.abs(s.distance - F0_TARGET_YARDS);
  const best = [...steps].sort((a, b) => (Math.abs(gapOf(a) - gapOf(b)) > 1e-9 ? gapOf(a) - gapOf(b) : a.extraYards - b.extraYards))[0]!;
  const record: TuneF0Record = {
    format: TUNE_F0_FORMAT,
    entry: TUNE_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { R: DISTANCE_FIT_R, league: "gen", seedSet: 1, arm: "TF0", coneFreeBase: TUNE_CONE_FREE_BASE, pressureFeltSeconds: F0_FELT_SECONDS },
    target: F0_TARGET_YARDS,
    bounds: F0_BOUNDS,
    steps,
    fitted: { extraYards: best.extraYards, step: best.k, distance: best.distance, gap: Number((best.distance - F0_TARGET_YARDS).toFixed(6)) },
    boundReached,
  };
  writeOnce(out, record);
  return { record, played, cached };
}

// --- F2 ------------------------------------------------------------------------------------------------------------

const genLosses = (r: TuneRecord): { readonly newCount: number | null; readonly physical: number | null } => {
  const b = binsOf(r as unknown as Step7Record, "gen");
  return b === undefined ? { newCount: null, physical: null } : { newCount: lossOf(b.newCount), physical: lossOf(b.physical) };
};

/** A horizon's distance from 1.0 s in whole hundredths (so 0.9 and 1.1 tie exactly). */
const fromOne = (v: number): number => Math.round(Math.abs(1 - v) * 100);

/** Least new-count loss; a tie to the value nearest 1.0, then the larger (AM-23's tie rule). */
export function pickHorizon(values: readonly { readonly pressureFeltSeconds: number; readonly newCountLoss: number | null }[]): { readonly pressureFeltSeconds: number; readonly newCountLoss: number } {
  const order = values.flatMap((v) => (v.newCountLoss === null ? [] : [{ pressureFeltSeconds: v.pressureFeltSeconds, newCountLoss: v.newCountLoss }]));
  if (order.length !== values.length || order.length === 0) throw new Error("ADR-089 step 5b (AM-24) F2: a played value has no scorable new-count curve");
  order.sort((a, b) => a.newCountLoss - b.newCountLoss || fromOne(a.pressureFeltSeconds) - fromOne(b.pressureFeltSeconds) || b.pressureFeltSeconds - a.pressureFeltSeconds);
  return order[0]!;
}

/** Plays the values of this shard on the fit arm at clock `R`; returns those done (all of them without a shard). */
function scanHorizons(opts: TuneFitOptions & { readonly shard?: { readonly index: number; readonly count: number } }, id: "TF2" | "TF4", R: number, extraYards: number, name: string): { readonly values: readonly TuneF2Value[]; readonly played: number; readonly cached: number } {
  const mine = TUNE_F2_PLAYED.filter((_, i) => opts.shard === undefined || i % opts.shard.count === opts.shard.index - 1);
  const values: TuneF2Value[] = [];
  let played = 0;
  let cached = 0;
  for (const v of mine) {
    const arm = buildTuneArm(id, { extraYards, pressureFeltSeconds: v }, { R, ...petitionsOf(opts) });
    const r = fitStep(opts, `${name}.h${String(Math.round(v * 10))}`, arm, `pocket step 5b tune ${name}: playing felt horizon ${String(v)}`);
    if (r.cached) cached += 1;
    else played += 1;
    const l = genLosses(r.record);
    values.push({ pressureFeltSeconds: v, newCountLoss: l.newCount, physicalLoss: l.physical, overlayDigest: arm.overlayDigest! });
    opts.log?.(`pocket step 5b tune ${name}: ${String(v)} s: new count loss ${fix(l.newCount, 4)}, physical ${fix(l.physical, 4)}`);
  }
  return { values, played, cached };
}

/** F2's re-read (information): the physical-count loss of a stream at each grid value. */
export function rereadTune(stream: DistanceRecord["distance"]["gen"]["stream"], tunables: Tunables): { readonly losses: readonly (number | null)[]; readonly pick: number } {
  const h = horizonsOf(tunables);
  const losses = TUNE_F2_GRID.map((v) => lossOf(physicalCurveAt(stream, h, v, binIndexOf, RELEASE_BINS.length)));
  const order = TUNE_F2_GRID.flatMap((v, i) => (losses[i] === null ? [] : [{ v, loss: losses[i]! }])).sort((a, b) => a.loss - b.loss || fromOne(a.v) - fromOne(b.v) || b.v - a.v);
  if (order.length === 0) throw new Error("ADR-089 step 5b (AM-24) F2: the re-read has no scorable curve at any grid value");
  return { losses, pick: order[0]!.v };
}

export interface TuneF2Options extends TuneFitOptions {
  /** A shard plays its values into the cache and writes nothing; the run without one reads them and writes the record. */
  readonly shard?: { readonly index: number; readonly count: number };
}

export function runTuneF2(opts: TuneF2Options): { readonly record?: TuneF2Record; readonly played: number; readonly cached: number } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, TUNE_F2_FILE);
  const recorded = recordedRefusal("F2", out);
  if (recorded !== undefined) throw new Error(recorded);
  const f0 = readFitFile<TuneF0Record>(join(pkgRoot, TUNE_F0_FILE), TUNE_F0_FORMAT);
  if (f0 === undefined) throw new Error(`ADR-089 step 5b (AM-24): F2 refused before anything plays: it waits for F0's record (${TUNE_F0_FILE}); run --fit F0 and commit it. Nothing has played`);
  const cacheDir = tuneCacheDir(opts.cacheParent, opts.env);
  const stepFile = join(fitDirOf(cacheDir), `F0.step${String(f0.fitted.step)}.json`);
  if (!existsSync(stepFile)) throw new Error(`ADR-089 step 5b (AM-24) F2: F0's fitted step ${String(f0.fitted.step)} is not in the cache (${stepFile}); F2 re-reads that stream, so it needs the cache F0 was made in. Nothing has played`);
  const scan = scanHorizons(opts, "TF2", DISTANCE_FIT_R, f0.fitted.extraYards, "F2");
  if (opts.shard !== undefined && opts.shard.count > 1) return { played: scan.played, cached: scan.cached };
  const f0Arm = buildTuneArm("TF0", { extraYards: f0.fitted.extraYards, pressureFeltSeconds: F0_FELT_SECONDS }, petitionsOf(opts));
  const stream = readTuneRecord(stepFile).distance.gen.stream;
  const re = rereadTune(stream, f0Arm.tunables);
  const agreementAtStart = agreementOf(stream, horizonsOf(f0Arm.tunables), F0_FELT_SECONDS);
  const fitted = pickHorizon(scan.values);
  const record: TuneF2Record = {
    format: TUNE_F2_FORMAT,
    entry: TUNE_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { R: DISTANCE_FIT_R, league: "gen", seedSet: 1, arm: "TF2" },
    extraYards: f0.fitted.extraYards,
    grid: TUNE_F2_GRID,
    values: scan.values,
    reread: { losses: re.losses, pick: re.pick, agreementAtStart },
    fitted,
  };
  writeOnce(out, record);
  return { record, played: scan.played, cached: scan.cached };
}

// --- the grade -----------------------------------------------------------------------------------------------------

type BySet = Partial<Record<SeedSet, TuneRecord>>;

/** A grid row: AM-23's, with what the pick's table prints beside (generated league, seed set 1). */
export interface TuneRow extends DistanceRow {
  readonly hitOrSackPerPressured: number | null;
  readonly sacksPer100: number | null;
  readonly engagedDistance: number | null;
  readonly engagedShare: number | null;
  readonly underCenterFlag: number | null;
  readonly firstPressureMedian: number | null;
  readonly pressurePer100: number | null;
}

export interface TuneGrade {
  readonly rows: readonly TuneRow[];
  readonly pick: DistancePick | undefined;
  readonly faults: readonly string[];
  readonly lines: readonly string[];
  readonly waits: readonly string[];
  readonly readers: Readonly<Record<string, ReaderSummary>>;
  readonly moves: Readonly<Record<string, TuneMoveSummary>>;
}

function tuneRowOf(id: string, records: ReadonlyMap<string, BySet>): TuneRow | undefined {
  const base = rowOf(id, Number(id.slice(1)), records as unknown as DistanceRecords);
  const r1 = records.get(id)?.[1];
  if (base === undefined || r1 === undefined) return undefined;
  const s = summaryOf(r1, "gen");
  return {
    ...base,
    hitOrSackPerPressured: s.hitOrSackPerPressured,
    sacksPer100: s.sacksPer100,
    engagedDistance: s.momentDistance.engagedMedian,
    engagedShare: s.momentDistance.engagedShare,
    underCenterFlag: s.mustAct05.underCenter,
    firstPressureMedian: s.firstPressure.median,
    pressurePer100: s.pressurePer100,
  };
}

export function gradeTune(inp: { readonly records: ReadonlyMap<string, BySet>; readonly oneSet?: SeedSet }): TuneGrade {
  const { records } = inp;
  const faults: string[] = [];
  const waits: string[] = [];
  const lines: string[] = [];
  const sets: readonly SeedSet[] = inp.oneSet === undefined ? SEED_SETS : [inp.oneSet];
  for (const id of TUNE_GRID_IDS) for (const s of sets) {
    const r = records.get(id)?.[s];
    if (r === undefined) continue;
    for (const league of ["flat", "gen"] as const) {
      const b = binsOf(r as unknown as Step7Record, league);
      if (b === undefined) faults.push(`D-1: ${id} set ${String(s)} ${league} carries no new-count curve (s5b.newCount)`);
      else {
        const off = RELEASE_BINS.flatMap((bin, i) => (b.attempts[i] === b.physical[i]!.attempts ? [] : [`${bin}: new ${String(b.attempts[i])}, physical ${String(b.physical[i]!.attempts)}`]));
        if (off.length > 0) faults.push(`D-1: ${id} set ${String(s)} ${league}: the new count's attempts differ from the physical curve's in ${off.join("; ")}`);
      }
      const f = r.distance[league];
      if (f.withFrames !== f.dropbacks) faults.push(`D-2: ${id} set ${String(s)} ${league}: ${String(f.dropbacks - f.withFrames)} of ${String(f.dropbacks)} dropbacks wrote no POCKET_PLACES frame`);
    }
  }
  const rows = TUNE_GRID_IDS.map((id) => tuneRowOf(id, records)).filter((x): x is TuneRow => x !== undefined);
  let pick: DistancePick | undefined;
  if (inp.oneSet === undefined && rows.length === TUNE_GRID_IDS.length && sets.every((s) => TUNE_GRID_IDS.every((id) => records.get(id)?.[s] !== undefined))) {
    pick = pickOf(rows);
    if (pick === undefined) waits.push("the pick waits until every grid point has a scorable curve on the generated league");
    else {
      lines.push(`the new count's loss, generated league seed set 1 (deciding): ${pick.order.map((o) => `${o.id} ${fix(o.loss, 4)}`).join(", ")}; winner ${pick.winner!}${pick.edge === null ? "" : `, AT THE GRID'S ${pick.edge === "low" ? "LOW" : "HIGH"} EDGE (R = ${String(pick.R)}): reported as an edge, nothing widened (the owner's one more round)`}`);
      lines.push(`beside, deciding nothing: AM-23's V9 ${fix(AM23_BESIDE.v9GenSet1, 4)} and V8 ${fix(AM23_BESIDE.v8GenSet1, 4)}, the first pass's L:R=8 ${fix(pick.beside.n14GenSet1, 4)}, S's best (theta 7) ${fix(pick.beside.sBestTheta7GenSet1, 4)} (gen set 1)`);
    }
  } else if (inp.oneSet === undefined) waits.push("the pick waits until T3 to T10 are played on both seed sets");
  const readers: Record<string, ReaderSummary> = {};
  const moves: Record<string, TuneMoveSummary> = {};
  for (const id of TUNE_GRID_IDS) {
    const r = records.get(id)?.[1];
    if (r === undefined) continue;
    readers[id] = summaryOf(r, "gen");
    moves[id] = tuneMovesOf(r.tune.gen);
  }
  return { rows, pick, faults, lines, waits, readers, moves };
}

const pickTable = (rows: readonly TuneRow[]): string[] => [
  "| arm | R | new count loss gen 1 / 2 | flat 1 / 2 | physical loss gen 1 | hit or sack per pressured % | sacks per 100 | engaged distance yd (2.3) | engaged % (59) | pressure per 100 | first pressure s (2.5) | under-center flag at 0.5 s % |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|",
  ...rows.map((r) => `| ${r.id} | ${String(r.R)} | ${fix(r.lossNew.gen1, 4)} / ${fix(r.lossNew.gen2, 4)} | ${fix(r.lossNew.flat1, 4)} / ${fix(r.lossNew.flat2, 4)} | ${fix(r.lossPhysical.gen1, 4)} | ${fix(r.hitOrSackPerPressured, 1)} | ${fix(r.sacksPer100, 2)} | ${fix(r.engagedDistance, 2)} | ${fix(r.engagedShare, 1)} | ${fix(r.pressurePer100, 1)} | ${fix(r.firstPressureMedian, 1)} | ${fix(r.underCenterFlag, 1)} |`),
  `| real | | | | | ${String(DISTANCE_REAL.hitOrSackPerPressured)} | ${String(DISTANCE_REAL.sacksPer100)} | ${String(F0_TARGET_YARDS)} | ${String(DISTANCE_REAL.withinOneYardOfBlockerShare)} | ${String(DISTANCE_REAL.pressurePer100.ngs)} | ${String(DISTANCE_REAL.firstPressureSeconds.median)} | |`,
];

/** Fix 4's rows for one arm. */
export function tuneMoveTable(m: TuneMoveSummary): string[] {
  const list = (xs: readonly (number | null)[]): string => xs.map((v) => fix(v, 1)).join(" / ");
  const lap = (l: TuneMoveSummary["lap"]): string => `${fix(l.ballOutPercent, 0)} / ${TUNE_LAP_KINDS.filter((k) => k !== "BALL_OUT").map((k) => fix(l.ofRest[k] ?? null, 0)).join(" / ")}`;
  const realLap = `${String(DISTANCE_REAL.lap.BALL_OUT)} / ${String(DISTANCE_REAL.lap.STAY)} / ${String(DISTANCE_REAL.lap.STEP_UP)} / ${String(DISTANCE_REAL.lap.GIVE_GROUND)} / ${String(DISTANCE_REAL.lap.SLIDE)}`;
  return [
    "Fix 4: the moves rows read as the real script reads them.",
    "",
    "| reading | sim | real |",
    "|---|---:|---:|",
    `| set frames (at 1.5 s on, under 0.75 yd since the last, ball not out within 0.5 s); P(move) % | ${String(m.setFrames)}; ${fix(m.basePercent, 1)} | 2.8 |`,
    `| P(move), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd (no blocked man within 6) % | ${list(m.freePercent)} (n ${m.freeN.join("/")}) | ${DISTANCE_REAL.freeMovePercent.join(" / ")} |`,
    `| the same, blocked man (no free man within 6) % | ${list(m.blockedPercent)} (n ${m.blockedN.join("/")}) | ${DISTANCE_REAL.blockedMovePercent.join(" / ")} |`,
    `| blocked man within 3 yd of a set QB (n ${String(m.lap.n)}): ball out / of the rest stay / step up / give ground / slide % | ${lap(m.lap)} | ${realLap} |`,
    `| the engaged pressure moment, an5's own population (n ${String(m.lapAtMoment.n)}): the same | ${lap(m.lapAtMoment)} | ${realLap} |`,
    `| set frames with nothing to read a move from, left out | ${String(m.noNext)} | |`,
  ];
}

export function renderTuneReport(g: TuneGrade, meta: { readonly fingerprint: string; readonly commits: readonly string[]; readonly node: string; readonly amendments: string; readonly fits: TuneFits }): string {
  const { f0, f2 } = meta.fits;
  const out: string[] = [
    "# ADR-089 relocated step 5b: the tune round (AM-24)",
    "",
    `Filing ${STEP0_FILED_DIGEST}; amendments at 5b ${meta.amendments}; fingerprint ${meta.fingerprint}; commits ${meta.commits.join(", ")}; node ${meta.node}; caller ${STEP1_CALLER}.`,
    "",
    `The round plays JF's tree on shape L at R = 3 to 10 with every distance piece on (T3 to T10), a man in his block timed from his pace (PACE), both leagues, both seed sets. AM-23's records (${DISTANCE_RECORDS.join(", ")}) are final and untouched. Nothing here is graded against a band: the pick reads the pressured-by-release curve on the new count, generated league, seed set 1 deciding.`,
    "",
    "## The fitted dials",
    "",
    f0 === undefined ? "- F0 is not recorded." : `- F0 (extra yards under PACE): ${String(f0.fitted.extraYards)} (step ${String(f0.fitted.step)} of ${String(f0.steps.length)}; the engaged moment's median distance ${fix(f0.fitted.distance, 2)} yd against ${String(F0_TARGET_YARDS)}${f0.boundReached === null ? "" : `; BOUND REACHED (${f0.boundReached}): this goes to the owner`}).`,
    f2 === undefined ? "- F2 is not recorded." : `- F2 (the felt horizon): ${String(f2.fitted.pressureFeltSeconds)} s, new count loss ${fix(f2.fitted.newCountLoss, 4)} (every distinct value played: ${f2.values.map((v) => `${String(v.pressureFeltSeconds)} ${fix(v.newCountLoss, 4)}`).join(", ")}). For information, the physical count re-read from F0's stream picks ${String(f2.reread.pick)}.`,
    `- F1 (the cone's free base) is AM-23's, ${String(TUNE_CONE_FREE_BASE)} (${DISTANCE_F1_FILE}).`,
    "",
    "## Faults",
    "",
    ...(g.faults.length === 0 ? ["None."] : g.faults.map((f) => `- ${f}`)),
    "",
    "## The pick",
    "",
    ...g.lines.map((l) => `- ${l}`),
    "",
    ...pickTable(g.rows),
    "",
  ];
  for (const [id, s] of Object.entries(g.readers)) {
    const row = g.rows.find((r) => r.id === id);
    out.push(`## Readers: ${id} (generated league, seed set 1)`, "", `F0's target: the engaged moment's median distance ${fix(s.momentDistance.engagedMedian, 2)} yd against ${String(F0_TARGET_YARDS)}.`, "", ...readerTable(s, row, "AM-23's rows (set to 0.05 yd, a move 0.5 yd): "), "", ...tuneMoveTable(g.moves[id]!), "");
  }
  if (g.waits.length > 0) out.push("## Waiting", "", ...g.waits.map((w) => `- ${w}`), "");
  return `${out.join("\n")}\n`;
}

export function tuneMeasuresOf(g: TuneGrade, meta: { readonly fingerprint: string; readonly amendments: string; readonly fits: TuneFits }): JsonValue {
  return sanitize({
    format: TUNE_MEASURES_FORMAT,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: meta.amendments,
    fingerprint: meta.fingerprint,
    fits: { f0: meta.fits.f0?.fitted ?? null, f2: meta.fits.f2?.fitted ?? null, f0BoundReached: meta.fits.f0?.boundReached ?? null },
    rows: g.rows,
    pick: g.pick ?? null,
    faults: g.faults,
    readers: g.readers,
    moves: g.moves,
  }) as JsonValue;
}

// --- the run -------------------------------------------------------------------------------------------------------

export interface TunePlan {
  readonly complete: readonly { readonly id: string; readonly seedSet: SeedSet }[];
  readonly mine: readonly { readonly id: string; readonly seedSet: SeedSet }[];
  readonly oneSet?: SeedSet;
}

export function planTune(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): TunePlan {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  const ids = opts.arms ?? TUNE_GRID_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !TUNE_GRID_IDS.includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} not in the tune round (${TUNE_GRID_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = TUNE_GRID_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  const complete = opts.seedSet === undefined ? TUNE_GRID_IDS.flatMap((id) => SEED_SETS.map((seedSet) => ({ id, seedSet }))) : targets;
  return { complete, mine: targets.filter((_, i) => i % shard.count === shard.index - 1), ...(opts.seedSet === undefined ? {} : { oneSet: opts.seedSet }) };
}

export interface TuneRunOptions {
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cacheParent: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly log?: (line: string) => void;
  /** Tests only. */
  readonly gate?: TuneGateState;
  readonly fits?: TuneFits;
  readonly play?: TunePlay;
  readonly petitions?: DistanceBuildOptions["petitions"];
  readonly thirds?: (seedSet: SeedSet) => { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> };
}

export interface TuneRunResult {
  readonly cacheDir: string;
  readonly played: readonly string[];
  readonly cached: readonly string[];
  readonly remaining: readonly string[];
  readonly graded: boolean;
  readonly wrote: readonly string[];
  readonly grade?: TuneGrade;
}

export function runTune(opts: TuneRunOptions): TuneRunResult {
  if ((opts as { readonly corpus?: unknown }).corpus !== undefined) throw new Error(TUNE_SHORT_CORPUS_REFUSAL);
  const log = opts.log ?? ((): void => undefined);
  const gate = tuneGateRefusal(opts.gate ?? tuneGateState());
  if (gate !== undefined) throw new Error(gate);
  const fits = opts.fits ?? readTuneFits();
  const dials = fittedTune(fits);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath, TUNE_VIEW);
  const plan = planTune({ ...(opts.arms === undefined ? {} : { arms: opts.arms }), ...(opts.shard === undefined ? {} : { shard: opts.shard }), ...(opts.seedSet === undefined ? {} : { seedSet: opts.seedSet }) });
  const cacheDir = tuneCacheDir(opts.cacheParent, opts.env);
  log(`pocket step 5b tune: fingerprint ${opts.env.fingerprint}; amendments at 5b ${pre.digest}; dials: ${String(dials.extraYards)} extra yards, felt horizon ${String(dials.pressureFeltSeconds)}; arms cached in ${cacheDir}`);
  const armOf = (id: string): DistanceArm => buildTuneArm(id, dials, { feel: pre.feel, ...petitionsOf(opts) });
  const thirds = new Map<SeedSet, { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> }>();
  const thirdsOfSet = (s: SeedSet): { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> } => {
    const known = thirds.get(s);
    if (known !== undefined) return known;
    const t = opts.thirds?.(s) ?? { mobility: thirdsOf(s), step7: step7ThirdsOf(s) };
    thirds.set(s, t);
    return t;
  };
  const stampOf = (id: string, seedSet: SeedSet) => step3StampOf(id as ArmId, seedSet, opts.env, pre.digest, FULL_CORPUS, armOf(id) as never);
  const nameOf = (t: { id: string; seedSet: SeedSet }): string => `${t.id}.set${String(t.seedSet)}`;
  const play = opts.play ?? playTuneArm;
  const played: string[] = [];
  const cached: string[] = [];
  const checked = (path: string, id: string, seedSet: SeedSet): TuneRecord => {
    const record = readTuneRecord(path);
    const problems = cachedStep7Problems(record, stampOf(id, seedSet), armOf(id) as never);
    if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-24): the cached ${id}.set${String(seedSet)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it, or use another --cache`);
    return record;
  };
  for (const t of plan.mine) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    if (existsSync(path)) {
      checked(path, t.id, t.seedSet);
      cached.push(nameOf(t));
      continue;
    }
    log(`pocket step 5b tune: playing ${nameOf(t)}`);
    const ts = thirdsOfSet(t.seedSet);
    writeAtomic(path, jsonText(play(t.id, t.seedSet, opts.env, { corpus: FULL_CORPUS, log, amendments: pre.digest, classify: pre.guard.classify, arm: armOf(t.id), thirdOf: ts.mobility, thirds: ts.step7 })));
    played.push(nameOf(t));
  }
  const remaining = plan.complete.filter((t) => !existsSync(armFileOf(cacheDir, t.id as ArmId, t.seedSet))).map(nameOf);
  const wrote: string[] = [];
  if (remaining.length > 0) {
    log(`pocket step 5b tune: ${String(remaining.length)} target(s) still to play (${remaining.join(", ")}); the report is written once every target is in the cache`);
    return { cacheDir, played, cached, remaining, graded: false, wrote };
  }
  const records = new Map<string, BySet>();
  for (const t of plan.complete) records.set(t.id, { ...(records.get(t.id) ?? {}), [t.seedSet]: checked(armFileOf(cacheDir, t.id as ArmId, t.seedSet), t.id, t.seedSet) });
  const grade = gradeTune({ records, ...(plan.oneSet === undefined ? {} : { oneSet: plan.oneSet }) });
  const commits = [...new Set([...records.values()].flatMap((b) => SEED_SETS.flatMap((s) => (b[s] === undefined ? [] : [b[s]!.stamp.commit]))))].sort();
  if (opts.report !== undefined) {
    writeAtomic(opts.report, renderTuneReport(grade, { fingerprint: opts.env.fingerprint, commits, node: opts.env.node, amendments: pre.digest, fits }));
    wrote.push(opts.report);
  }
  if (opts.out !== undefined) {
    writeAtomic(opts.out, jsonText(tuneMeasuresOf(grade, { fingerprint: opts.env.fingerprint, amendments: pre.digest, fits })));
    wrote.push(opts.out);
  }
  return { cacheDir, played, cached, remaining, graded: true, wrote, grade };
}

// --- F2 at the winner -----------------------------------------------------------------------------------------------

/** The grid's records from the cache, both sets. */
function cachedGrid(cacheParent: string, env: Step1Env): Map<string, BySet> {
  const cacheDir = tuneCacheDir(cacheParent, env);
  const records = new Map<string, BySet>();
  for (const id of TUNE_GRID_IDS) for (const s of SEED_SETS) {
    const path = armFileOf(cacheDir, id as ArmId, s);
    if (!existsSync(path)) throw new Error(`ADR-089 step 5b (AM-24): --refit reads the grid's pick; ${id}.set${String(s)} is not in the cache (${path})`);
    records.set(id, { ...(records.get(id) ?? {}), [s]: readTuneRecord(path) });
  }
  return records;
}

export function tuneWinnerOf(cacheParent: string, env: Step1Env): string {
  const records = cachedGrid(cacheParent, env);
  const pick = pickOf(TUNE_GRID_IDS.map((id) => rowOf(id, Number(id.slice(1)), records as unknown as DistanceRecords)).filter((x): x is DistanceRow => x !== undefined));
  if (pick?.winner === undefined) throw new Error("ADR-089 step 5b (AM-24): the grid has no scorable winner");
  return pick.winner;
}

export function runTuneRefit(opts: TuneF2Options & { readonly winner: string }): { readonly record?: TuneRefitRecord } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, TUNE_REFIT_FILE);
  const recorded = recordedRefusal("F2 re-fit", out);
  if (recorded !== undefined) throw new Error(recorded);
  const dials = fittedTune(readTuneFits(pkgRoot));
  if (!TUNE_GRID_IDS.includes(opts.winner)) throw new Error(`ADR-089 step 5b (AM-24): --refit names a grid point (${TUNE_GRID_IDS.join(", ")}); ${opts.winner} is not one`);
  const R = Number(opts.winner.slice(1));
  if (R === DISTANCE_FIT_R) throw new Error("ADR-089 step 5b (AM-24): --refit is for a winner that is not R = 8 (the fits were made at R = 8); nothing to re-fit");
  const grid = cachedGrid(opts.cacheParent, opts.env);
  const scan = scanHorizons(opts, "TF4", R, dials.extraYards, `F2.refit.${opts.winner}`);
  if (opts.shard !== undefined && opts.shard.count > 1) return {};
  const pick = pickHorizon(scan.values);
  const rows = TUNE_GRID_IDS.map((id) => rowOf(id, Number(id.slice(1)), grid as unknown as DistanceRecords)).filter((x): x is DistanceRow => x !== undefined);
  const before = pickOf(rows)?.order ?? [];
  const after = rows.flatMap((row) => {
    const loss = row.id === opts.winner ? pick.newCountLoss : row.lossNew.gen1;
    return loss === null ? [] : [{ id: row.id, loss }];
  }).sort((a, b) => a.loss - b.loss);
  const record: TuneRefitRecord = {
    format: TUNE_REFIT_FORMAT,
    entry: TUNE_ENTRY,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    winner: opts.winner,
    R,
    f0TargetAtWinner: { engagedDistance: summaryOf(grid.get(opts.winner)![1]!, "gen").momentDistance.engagedMedian, target: F0_TARGET_YARDS },
    values: scan.values,
    pick,
    order: { before, after, changed: before.map((o) => o.id).join() !== after.map((o) => o.id).join(), winnerAfter: after[0]?.id ?? "" },
  };
  writeOnce(out, record);
  return { record };
}

// --- R-1 -------------------------------------------------------------------------------------------------------------

export interface TuneDigestsResult {
  readonly format: typeof TUNE_DIGESTS_FORMAT;
  readonly amendments: string;
  readonly node: string;
  readonly caller: string;
  readonly gamesPerLeague: number;
  readonly dials: TuneDials;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, DistanceDigestsLeague>> }>>;
}

export function runTuneDigests(opts: { readonly filedPath: string; readonly amendmentsPath: string; readonly node: string; readonly first?: number; readonly arms?: readonly string[]; readonly log?: (line: string) => void; readonly gate?: TuneGateState; readonly fits?: TuneFits; readonly petitions?: DistanceBuildOptions["petitions"] }): TuneDigestsResult {
  const gate = tuneGateRefusal(opts.gate ?? tuneGateState());
  if (gate !== undefined) throw new Error(gate);
  const dials = fittedTune(opts.fits ?? readTuneFits());
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath, TUNE_VIEW);
  const arms: Record<string, TuneDigestsResult["arms"][string]> = {};
  for (const id of opts.arms ?? TUNE_GRID_IDS) {
    const a = buildTuneArm(id, dials, { feel: pre.feel, ...petitionsOf(opts) });
    arms[id] = { rules: a.rules, overlayDigest: a.overlayDigest ?? "none", tunablesDigest: a.tunablesDigest, leagues: distanceDigestsOf(a.tunables, opts.first) };
    opts.log?.(`pocket step 5b tune digests: ${id}`);
  }
  return { format: TUNE_DIGESTS_FORMAT, amendments: pre.digest, node: opts.node, caller: STEP1_CALLER, gamesPerLeague: opts.first ?? 50, dials, arms };
}

// --- the command -----------------------------------------------------------------------------------------------------

/** The `--report` and `--out` that would write over committed records: the first pass's, AM-23's, the tune fit records, and the round's own once they exist. */
export function closedTuneWrites(args: Pick<Step5bArgs, "report" | "out">, cwd: string, pkgRoot: string = PKG_ROOT): readonly string[] {
  const own = new Set([TUNE_F0_FILE, TUNE_F2_FILE, TUNE_REFIT_FILE, ...TUNE_RECORDS.filter((r) => existsSync(join(pkgRoot, r)))].map((r) => realOf(join(pkgRoot, r))));
  const mine = (["report", "out"] as const).flatMap((flag) => {
    const value = args[flag];
    return value !== undefined && own.has(realOf(resolve(cwd, value))) ? [`--${flag} ${value}`] : [];
  });
  return [...new Set([...closedDistanceWrites(args, cwd, pkgRoot), ...mine])];
}

/** `pocket --step 5b --tune`. */
export async function tuneCommand(args: Step5bArgs, log: (line: string) => void, gate: TuneGateState = tuneGateState()): Promise<void> {
  const refusal = tuneGateRefusal(gate);
  if (refusal !== undefined) throw new Error(refusal);
  const closed = closedTuneWrites(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b (AM-24): ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  log("ADR-089 step 5b (AM-24): the tune round: the gate is open");
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const amendmentsPath = join(PKG_ROOT, AMENDMENTS_PATH);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 5b tune: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  if (args.digests === true) {
    writeAtomic(args.out!, jsonText(runTuneDigests({ filedPath, amendmentsPath, node: process.version, log, gate })));
    log(`pocket step 5b tune: wrote the digests to ${args.out!}`);
    return;
  }
  const cacheParent = args.cache ?? join(PKG_ROOT, TUNE_CACHE);
  if (args.fit !== undefined) {
    const pre = preflightStep5b(filedPath, amendmentsPath, TUNE_VIEW);
    const t = { mobility: thirdsOf(1), step7: step7ThirdsOf(1) };
    const fitOpts: TuneF2Options = { env, amendments: pre.digest, classify: pre.guard.classify, cacheParent, log, thirdOf: t.mobility, thirds: t.step7, ...(args.shard === undefined ? {} : { shard: args.shard }) };
    if (args.fit === "F0") {
      const res = runTuneF0(fitOpts);
      log(`pocket step 5b tune F0: fitted ${String(res.record.fitted.extraYards)} extra yards (step ${String(res.record.fitted.step)}, distance ${fix(res.record.fitted.distance, 2)} yd${res.record.boundReached === null ? "" : `; BOUND REACHED (${res.record.boundReached}): it goes to the owner`}); played ${String(res.played)}, cached ${String(res.cached)}; wrote ${TUNE_F0_FILE}. Commit it before F2.`);
    } else if (args.refit === true) {
      const winner = tuneWinnerOf(cacheParent, env);
      const res = runTuneRefit({ ...fitOpts, winner });
      if (res.record === undefined) log(`pocket step 5b tune F2 re-fit at ${winner}: this shard's plays are cached; run --fit F2 --refit without --shard when all shards are done`);
      else log(`pocket step 5b tune F2 re-fit at ${winner}: pick ${String(res.record.pick.pressureFeltSeconds)}, order ${res.record.order.changed ? "CHANGED" : "unchanged"} (winner after: ${res.record.order.winnerAfter}); F0's target at the winner ${fix(res.record.f0TargetAtWinner.engagedDistance, 2)} yd; wrote ${TUNE_REFIT_FILE}`);
    } else {
      const res = runTuneF2(fitOpts);
      if (res.record === undefined) log(`pocket step 5b tune F2: this shard played ${String(res.played)}, cached ${String(res.cached)}; run --fit F2 without --shard when all shards are done`);
      else log(`pocket step 5b tune F2: fitted felt horizon ${String(res.record.fitted.pressureFeltSeconds)} s (new count loss ${fix(res.record.fitted.newCountLoss, 4)}); played ${String(res.played)}, cached ${String(res.cached)}; wrote ${TUNE_F2_FILE}. Commit it before the grid.`);
    }
    return;
  }
  const result = runTune({
    ...(args.arms === undefined ? {} : { arms: args.arms }),
    ...(args.shard === undefined ? {} : { shard: args.shard }),
    ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    ...(args.report === undefined ? {} : { report: args.report }),
    ...(args.out === undefined ? {} : { out: args.out }),
    cacheParent,
    filedPath,
    amendmentsPath,
    env,
    log,
    gate,
  });
  log(`pocket step 5b tune: played ${String(result.played.length)}, cached ${String(result.cached.length)}, remaining ${String(result.remaining.length)}`);
  if (result.grade !== undefined) {
    for (const l of result.grade.lines) log(`  ${l}`);
    if (result.grade.faults.length > 0) log(`pocket step 5b tune: FAULTS (a build fault stops here, nothing committed): ${result.grade.faults.join("; ")}`);
    for (const w of result.wrote) log(`pocket step 5b tune: wrote ${w}`);
  }
}
