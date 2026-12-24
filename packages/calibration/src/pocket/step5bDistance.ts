/**
 * ADR-089 RELOCATED STEP 5b, THE DISTANCE PASS (AM-23; ADR-089 Appendix M.5 to M.8): shape L played again with the distance build.
 *
 *   pocket -- --step 5b --distance --fit F1
 *   pocket -- --step 5b --distance --fit F2 [--refit]
 *   pocket -- --step 5b --distance [--shard i/n] [--arms V4,V8,VC] [--seed-set 1|2] [--report <file.md>] [--out <file.json>]
 *   pocket -- --step 5b --distance --digests --out <file>
 *
 * It is the first pass's harness (`step5b.ts`) with the distance arms (`distanceArms.ts`) and the distance readers
 * (`distanceReaders.ts`), and nothing of the first pass is touched: its records are final (`STEP5B_FIRST_PASS_FINAL`) and never
 * re-graded. What it does:
 *
 *  - THE GATE (`distanceGateState`, `distanceGateWaits`): read from the package, never from a flag; it opens only by AM-23 (the
 *    contracts' typed yes of 2026-12-19T14:00:55Z by its time and words), 5b's view of the amendments file at `STEP5B_AMENDMENTS_PIN`,
 *    the five petitions and `STEP7_ON_L_BUILT` true, step 6's and step 7's digests holding, the first pass's records final with
 *    L:R=8; the grid and the pieces wait for the two fit records. `--after-owner` is refused.
 *  - F1 (`runF1`): the cone's free-line base, by bisection on the metric of `distanceReaders.f1Of`, one play of VF1 a step (generated
 *    league, seed set 1, R = 8); every step recorded; the record is written once (`DISTANCE_F1_FILE`) and refuses to fit again.
 *  - F2 (`runF2`): the felt horizon, first by re-reading F1's final stream at 0.50 to 1.00 by 0.05 (`physicalCurveAt`: the engine's
 *    two-horizon rule rebuilt), then one confirming arm-set (VF2), one more step (VF3) only by the rule AM-23 files; written once
 *    (`DISTANCE_F2_FILE`). `--refit` re-fits at the pick when it is not R = 8 (VF4), written once (`DISTANCE_REFIT_FILE`).
 *  - THE PASS (`runDistance`): the grid V4 to V10 and V12 and the pieces VC, VP and VQ on both seed sets, cached by source fingerprint
 *    from a clean tree; the grade from the cache (`gradeDistance`): the pick by the new count's loss on the generated league's seed
 *    set 1, the edge rule, the readers beside the real numbers.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Tunables } from "@ff/engine";
import { canonicalise } from "../harness/digest.js";
import { releaseBinOf } from "../metrics/collect.js";
import type { MatchEventEnvelope } from "@ff/contracts";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments, type AmendmentsFile } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { goldenGames } from "./corpus.js";
import type { SeedSet } from "./corpus.js";
import {
  buildDistanceArm,
  DISTANCE_FIT_R,
  DISTANCE_GRID_IDS,
  DISTANCE_PIECE_IDS,
  DISTANCE_RUN_IDS,
  DISTANCE_START_DIALS,
  type DistanceArm,
  type DistanceDials,
} from "./distanceArms.js";
import {
  agreementOf,
  emptyDistanceFold,
  f1Of,
  foldDistanceGame,
  horizonsOf,
  median,
  MOVE_DISTANCE_BINS,
  MOVE_KINDS,
  physicalCurveAt,
  quantile,
  DEPTH_TIMES,
  type DistanceFold,
  type F1Result,
} from "./distanceReaders.js";
import { filedDigest, STEP0_FILED_DIGEST, type JsonValue } from "./filed.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES, GOLDEN_STRIP } from "./golden.js";
import { SEED_SETS } from "./guardAm1.js";
import type { League } from "./report.js";
import {
  CONE_START,
  P26_IN_CONTRACTS,
  P27_IN_CONTRACTS,
  P28A_IN_CONTRACTS,
  P28B_IN_CONTRACTS,
  P28C_IN_CONTRACTS,
  PLACES_PRESSURE_START,
  POCKET_1_S6_DIGEST,
  POCKET_1_S7_DIGEST,
  step6Bundle,
  step7Bundle,
  STEP7_ON_L_BUILT,
} from "./rules.js";
import { RELEASE_BINS, REAL, binRates, shapeLoss } from "./selection.js";
import { playStep4Arm, type PlayStep4Options } from "./step4.js";
import { AFTER_OWNER_FORM, openFiling, sanitize, type Step5bArgs } from "./step0.js";
import { armFileOf, FULL_CORPUS, jsonText, realOf, STEP1_CALLER, step1Env, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { step3StampOf } from "./step3.js";
import { binsOf, closedStep5bWrites, preflightStep5b, STEP5B_FIRST_PASS_FILE, STEP5B_FIRST_PASS_FINAL, STEP5B_FIRST_PASS_REPORT, type PointBins } from "./step5b.js";
import { cachedStep7Problems, playStep7Arm, readStep7Record, step7CacheDir, type PlayableArm } from "./step7.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { thirdsOf } from "./s6Checks.js";
import type { Step7Record } from "./s7Grade.js";
import type { ArmId } from "./arms.js";


const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

// --- the constants ----------------------------------------------------------------------------------------------

/** The entry that files the distance pass. */
export const DISTANCE_ENTRY = "AM-23";

/**
 * The owner's typed yes that landed the distance build's contracts edits (2026-12-19T14:00:55Z), as AM-23 files it (`ownersWord`,
 * `rule.gate.distance`). The gate reads the time and the words out of the amendments file and requires them to equal these.
 */
export const DISTANCE_OWNER_YES = Object.freeze({
  answeredAt: "2026-12-19T14:00:55Z",
  words: "Yes, make contracts edits P26, P27, P28a, P28b and P28c",
  entry: DISTANCE_ENTRY,
});

/**
 * This pass's own view of the amendments file (AM-1 to AM-23): its records are stamped with it, and its commands read the file cut
 * after AM-23 (`amendmentsThrough`), so AM-24, filed before the same step, leaves them where they were.
 */
export const DISTANCE_AMENDMENTS_PIN = "fnv1a:53a43313";
const DISTANCE_VIEW = Object.freeze({ through: DISTANCE_ENTRY, pin: DISTANCE_AMENDMENTS_PIN });
/** The first pass's stamp (AM-1 to AM-22): its records are stamped with it and never re-stamped. */
export const STEP5B_FIRST_PASS_AMENDMENTS_PIN = "fnv1a:36801a39";

export const DISTANCE_CACHE = "data-cache/pocket-step5b-distance";
export const DISTANCE_F1_FILE = "reports/adr-089-step5b.distance.f1.json";
export const DISTANCE_F2_FILE = "reports/adr-089-step5b.distance.f2.json";
export const DISTANCE_REFIT_FILE = "reports/adr-089-step5b.distance.f2-refit.json";
/** The pass's own records (the grade's `--report` and `--out`), written by the grade and final once committed. */
export const DISTANCE_RECORDS = Object.freeze(["reports/adr-089-step5b.distance.md", "reports/adr-089-step5b.distance.json"] as const);
/** AM-23's records are final (AM-24, the distance build's one more round, is filed beside them): the grade never writes over them. */
export const STEP5B_DISTANCE_FINAL: boolean = true;
export const DISTANCE_F1_FORMAT = "adr-089-step5b-distance-f1/v1";
export const DISTANCE_F2_FORMAT = "adr-089-step5b-distance-f2/v1";
export const DISTANCE_REFIT_FORMAT = "adr-089-step5b-distance-f2-refit/v1";
export const DISTANCE_MEASURES_FORMAT = "adr-089-step5b-distance-measures/v1";
export const DISTANCE_DIGESTS_FORMAT = "adr-089-step5b-distance-digests/v1";

/** F1's target (REAL, BDB 2025: medians 0.65 s beyond 90 degrees against 0.40 s inside 45), seconds. */
export const F1_TARGET_SECONDS = 0.25;
/** F1's bracket and step cap (AM-23 `fits.F1.method`). */
export const F1_BOUNDS: { readonly lo: number; readonly hi: number } = Object.freeze({ lo: 0, hi: 100 });
export const F1_MAX_STEPS = 8;
export const F1_MIN_BRACKET = 0.5;
/** F2's grid (AM-23 `fits.F2.grid`): 0.50 to 1.00 by 0.05. */
export const F2_GRID: readonly number[] = Object.freeze(Array.from({ length: 11 }, (_, i) => Number((0.5 + 0.05 * i).toFixed(2))));

export const DISTANCE_DIRTY_REFUSAL =
  "ADR-089 step 5b (AM-23): refused before anything plays: this tree is dirty, and the distance pass's cache is made only from a clean tree (its fingerprint must name a commit the records can be re-made from): commit first. Nothing has played and no cache was made";
export const DISTANCE_SHORT_CORPUS_REFUSAL =
  "ADR-089 step 5b (AM-23): refused before anything plays: the distance pass's cache and records are made from the full corpus only (it takes no corpus); the smoke plays a shortened corpus through playDistanceArm, which writes nothing. Nothing has played and no cache was made";

/** The real numbers every reader prints beside (the spec's section 5; each its source). */
export const DISTANCE_REAL = Object.freeze({
  pressurePer100: Object.freeze({ ngs: 33.8, charted: 30.0 }),
  firstPressureSeconds: Object.freeze({ median: 2.5, p10: 1.8, p90: 3.5 }),
  momentDistanceYards: Object.freeze({ engaged: 2.3, free: 2.7 }),
  withinOneYardOfBlockerShare: 59,
  sacksPer100: 6.56,
  hitOrSackPerPressured: 48.8,
  lap: Object.freeze({ BALL_OUT: 45, STAY: 42, STEP_UP: 29, GIVE_GROUND: 22, SLIDE: 7 }),
  freeMovePercent: Object.freeze([15.5, 14.1, 8.0, 1.4, 1.0]),
  blockedMovePercent: Object.freeze([7.7, 1.9, 0.5, 0.5, 0.7]),
  f1: Object.freeze({ outsideMedian: 0.65, insideMedian: 0.4, differenceSeconds: F1_TARGET_SECONDS }),
  s5bFirstPass: Object.freeze({ sBestTheta7GenSet1: 0.2218, n14GenSet1: 0.0813 }),
});

// --- the files ---------------------------------------------------------------------------------------------------

type Rec = Readonly<Record<string, unknown>>;
const recordOf = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : undefined);

/** The first pass's seed noise on the physical curve (AM-23 `fits.F2.method`): N14's physical-curve loss, generated league, seed sets 1 and 2, as the absolute difference. */
export function firstPassSeedNoise(pkgRoot: string = PKG_ROOT): { readonly set1: number; readonly set2: number; readonly noise: number } {
  const j = JSON.parse(readFileSync(join(pkgRoot, STEP5B_FIRST_PASS_FILE), "utf8")) as { readonly bins: Record<string, { readonly gen?: { readonly physical: readonly { events: number; attempts: number }[] } }> };
  const loss = (k: string): number => {
    const bins = j.bins[k]?.gen?.physical;
    if (bins === undefined) throw new Error(`the first pass's file has no physical bins for ${k}`);
    return shapeLoss(binRates(bins), REAL.pressuredRaw);
  };
  const set1 = loss("N14.set1");
  const set2 = loss("N14.set2");
  return { set1, set2, noise: Math.abs(set1 - set2) };
}

export const lossOf = (bins: readonly { readonly events: number; readonly attempts: number }[]): number | null => {
  try {
    return shapeLoss(binRates(bins), REAL.pressuredRaw);
  } catch {
    return null;
  }
};
export const binIndexOf = (release: number): number => RELEASE_BINS.indexOf(releaseBinOf(release) as (typeof RELEASE_BINS)[number]);
const fix = (v: number | null | undefined, d = 3): string => (v === null || v === undefined ? "n/a" : v.toFixed(d));
const pct = (n: number, d: number, digits = 1): string => (d > 0 ? ((100 * n) / d).toFixed(digits) : "n/a");

// --- the gate -------------------------------------------------------------------------------------------------------

export interface DistanceGoFacts {
  readonly ts: unknown;
  readonly words: unknown;
  readonly answeredAt: unknown;
  readonly gateWords: unknown;
}

export interface DistanceGateState {
  readonly amendmentsProblem?: string;
  readonly viewDigest?: string;
  readonly viewPin: string | null;
  readonly go?: DistanceGoFacts;
  /** The five petitions' flags as calibration mirrors them. */
  readonly petitions: Readonly<Record<"P26" | "P27" | "P28A" | "P28B" | "P28C", boolean>>;
  readonly lifted: boolean;
  readonly digestsHold: { readonly s6: boolean; readonly s7: boolean };
  /** The first pass's committed file: final, and its recorded winner. */
  readonly firstPass: { readonly final: boolean; readonly winner?: string; readonly problem?: string };
}

export interface DistanceGatePaths {
  readonly pkgRoot?: string;
  readonly amendments?: string;
}

/** AM-23's facts in 5b's view of `file`, or undefined when the view holds no AM-23. */
export function distanceGoFacts(file: AmendmentsFile): DistanceGoFacts | undefined {
  const e = amendmentsAtStep(file, "5b").entries.find((x) => x.id === DISTANCE_ENTRY);
  if (e === undefined) return undefined;
  const word = recordOf(e.ownersWord);
  const gate = recordOf(recordOf(e.rule["gate"])?.["distance"]);
  return { ts: word?.["ts"], words: word?.["words"], answeredAt: gate?.["answeredAt"], gateWords: gate?.["words"] };
}

export function distanceGateState(paths: DistanceGatePaths = {}): DistanceGateState {
  const pkgRoot = paths.pkgRoot ?? PKG_ROOT;
  let view: AmendmentsFile | undefined;
  let amendmentsProblem: string | undefined;
  try {
    view = amendmentsThrough(amendmentsAtStep(loadAmendments(paths.amendments ?? join(pkgRoot, AMENDMENTS_PATH), openFiling(join(pkgRoot, FILED_PATH))), "5b"), DISTANCE_ENTRY);
  } catch (e) {
    amendmentsProblem = e instanceof Error ? e.message : String(e);
  }
  const go = view === undefined ? undefined : distanceGoFacts(view);
  const firstPath = join(pkgRoot, STEP5B_FIRST_PASS_FILE);
  let firstPass: DistanceGateState["firstPass"];
  if (!existsSync(firstPath)) firstPass = { final: STEP5B_FIRST_PASS_FINAL, problem: `the first pass's file ${STEP5B_FIRST_PASS_FILE} is not committed` };
  else {
    const j = recordOf(JSON.parse(readFileSync(firstPath, "utf8")));
    const winner = recordOf(recordOf(j?.["selection"])?.["recorded"])?.["winner"];
    firstPass = { final: STEP5B_FIRST_PASS_FINAL, ...(typeof winner === "string" ? { winner } : { problem: "the first pass's file records no winner" }) };
  }
  return {
    ...(amendmentsProblem === undefined ? {} : { amendmentsProblem }),
    ...(view === undefined ? {} : { viewDigest: amendmentsDigest(view) }),
    viewPin: DISTANCE_AMENDMENTS_PIN,
    ...(go === undefined ? {} : { go }),
    petitions: { P26: P26_IN_CONTRACTS, P27: P27_IN_CONTRACTS, P28A: P28A_IN_CONTRACTS, P28B: P28B_IN_CONTRACTS, P28C: P28C_IN_CONTRACTS },
    lifted: STEP7_ON_L_BUILT,
    digestsHold: { s6: step6Bundle().engineRules?.overlayDigest === POCKET_1_S6_DIGEST, s7: step7Bundle().engineRules?.overlayDigest === POCKET_1_S7_DIGEST },
    firstPass,
  };
}

/** Every condition of the gate still waiting, numbered as AM-23's `rule.gate.distance.reads` numbers them; empty when the pass may play. */
export function distanceGateWaits(st: DistanceGateState): readonly string[] {
  const waits: string[] = [];
  if (st.amendmentsProblem !== undefined) waits.push(`(1) an amendments file that loads: ${st.amendmentsProblem}`);
  else {
    if (st.viewPin === null) waits.push("(1) the pass's view of the amendments file pinned: DISTANCE_AMENDMENTS_PIN is null");
    else if (st.viewDigest !== st.viewPin) waits.push(`(1) 5b's view of the amendments file, cut after ${DISTANCE_ENTRY}, as pinned: it digests to ${String(st.viewDigest)}, not DISTANCE_AMENDMENTS_PIN ${st.viewPin}; an amendment is append-only`);
    if (st.go === undefined) waits.push(`(1) the contracts' typed yes of ${DISTANCE_OWNER_YES.answeredAt} filed in ${DISTANCE_ENTRY} (5b's view holds no ${DISTANCE_ENTRY}), before the first arm`);
    else {
      const go = st.go;
      if (typeof go.answeredAt !== "string" || !AFTER_OWNER_FORM.test(go.answeredAt)) waits.push(`(1) the time of the typed yes: ${DISTANCE_ENTRY}'s rule.gate.distance.answeredAt is ${JSON.stringify(go.answeredAt ?? null)}, not an ISO 8601 UTC time`);
      else {
        if (go.answeredAt !== go.ts) waits.push(`(1) the typed yes on file: ${DISTANCE_ENTRY}'s rule.gate.distance.answeredAt ${go.answeredAt} is not the time of its ownersWord (${JSON.stringify(go.ts ?? null)})`);
        if (go.answeredAt !== DISTANCE_OWNER_YES.answeredAt) waits.push(`(1) the typed yes of ${DISTANCE_OWNER_YES.answeredAt}: ${DISTANCE_ENTRY} files ${go.answeredAt}`);
      }
      if (go.words !== DISTANCE_OWNER_YES.words || go.gateWords !== DISTANCE_OWNER_YES.words) {
        waits.push(`(1) the typed yes on file: ${DISTANCE_ENTRY}'s ownersWord.words and rule.gate.distance.words are ${JSON.stringify(go.words ?? null)} and ${JSON.stringify(go.gateWords ?? null)}, not "${DISTANCE_OWNER_YES.words}"`);
      }
    }
  }
  const out = (Object.entries(st.petitions) as [string, boolean][]).filter(([, v]) => !v).map(([k]) => k);
  if (out.length > 0) waits.push(`(2) the distance build's petitions in contracts (${out.join(", ")} not yet in calibration's mirror of the engine's flags)`);
  if (!st.lifted) waits.push("(2) STEP7_ON_L_BUILT is true");
  if (!st.digestsHold.s6) waits.push("(3) POCKET_1_S6_DIGEST holds: step 6's bundle no longer digests to it");
  if (!st.digestsHold.s7) waits.push("(3) POCKET_1_S7_DIGEST holds: step 7's bundle no longer digests to it");
  if (!st.firstPass.final) waits.push("(4) the first pass's records final (STEP5B_FIRST_PASS_FINAL)");
  if (st.firstPass.problem !== undefined) waits.push(`(4) ${st.firstPass.problem}`);
  else if (st.firstPass.winner !== "L:R=8") waits.push(`(4) the first pass's winner is L:R=8 (it records ${String(st.firstPass.winner)})`);
  return waits;
}

export function distanceGateRefusal(st: DistanceGateState): string | undefined {
  const waits = distanceGateWaits(st);
  if (waits.length === 0) return undefined;
  return `ADR-089 step 5b (AM-23): refused before anything plays (the gate, AM-23 rule.gate.distance): it waits for ${waits.join("; ")}. Nothing has played and no cache was made`;
}

// --- the fit records -------------------------------------------------------------------------------------------------

export interface F1Step {
  readonly k: number;
  readonly base: number;
  /** OUTSIDE mean minus INSIDE mean, seconds. */
  readonly delta: number;
  readonly se: number | null;
  readonly result: F1Result;
  readonly overlayDigest: string;
  readonly tunablesDigest: string;
  /** The generated league's dropbacks and the pressure moments the step read. */
  readonly dropbacks: number;
  readonly pressured: number;
}

export interface F1Record {
  readonly format: typeof DISTANCE_F1_FORMAT;
  readonly entry: typeof DISTANCE_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly R: number; readonly league: "gen"; readonly seedSet: 1; readonly arm: "VF1" };
  readonly target: number;
  readonly bounds: { readonly lo: number; readonly hi: number };
  readonly steps: readonly F1Step[];
  readonly fitted: { readonly coneFreeBase: number; readonly step: number; readonly delta: number; readonly gap: number };
  /** Set when the bracket never closed: every step on one side and the bracket still at a bound. */
  readonly boundReached: "low" | "high" | null;
  readonly stoppedBy: "within one standard error" | "bracket" | "step cap";
}

export interface F2Record {
  readonly format: typeof DISTANCE_F2_FORMAT;
  readonly entry: typeof DISTANCE_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly R: number; readonly league: "gen"; readonly seedSet: 1 };
  readonly coneFreeBase: number;
  readonly grid: readonly number[];
  /** The re-read of F1's final stream: the physical-curve loss at each grid value, and the rebuild's agreement with the published status at F1's own horizon. */
  readonly reread: { readonly losses: readonly (number | null)[]; readonly pick: number; readonly runnerUp: number; readonly agreementAtStart: { readonly agree: number; readonly ticks: number } };
  readonly confirm: { readonly arm: "VF2"; readonly pressureFeltSeconds: number; readonly loss: number | null; readonly overlayDigest: string };
  readonly noise: { readonly set1: number; readonly set2: number; readonly noise: number };
  /** Whether the one more step was taken, and its loss. */
  readonly oneMore: { readonly taken: boolean; readonly arm?: "VF3"; readonly pressureFeltSeconds?: number; readonly loss?: number | null; readonly overlayDigest?: string };
  readonly fitted: { readonly pressureFeltSeconds: number; readonly by: "re-read" | "one more step" };
}

export interface DistanceFits {
  readonly f1?: F1Record;
  readonly f2?: F2Record;
}

function readFitFile<T extends { readonly format: string }>(path: string, format: string): T | undefined {
  if (!existsSync(path)) return undefined;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as T;
  if (parsed.format !== format) throw new Error(`${path}: not a distance fit record (format ${String(parsed.format)}, wanted ${format})`);
  return parsed;
}

export function readDistanceFits(pkgRoot: string = PKG_ROOT): DistanceFits {
  const f1 = readFitFile<F1Record>(join(pkgRoot, DISTANCE_F1_FILE), DISTANCE_F1_FORMAT);
  const f2 = readFitFile<F2Record>(join(pkgRoot, DISTANCE_F2_FILE), DISTANCE_F2_FORMAT);
  return { ...(f1 === undefined ? {} : { f1 }), ...(f2 === undefined ? {} : { f2 }) };
}

/** Why a fit record cannot be written (it is there already), or undefined. */
export function fitRecordedRefusal(fit: "F1" | "F2" | "F2 re-fit", path: string): string | undefined {
  return existsSync(path) ? `ADR-089 step 5b (AM-23): ${fit} refused: it is recorded (${path} exists); a fit record is written once and never re-fitted (AM-23 fits). Nothing has played` : undefined;
}

function writeOnce(path: string, record: unknown): void {
  if (existsSync(path)) throw new Error(`ADR-089 step 5b (AM-23): ${path} already exists; a fit record is written once and never over. Nothing was written`);
  writeAtomic(path, jsonText(sanitize(record)));
}

/** The dials the grid and the pieces play at: F1's base and F2's horizon; refused until both are recorded. */
export function fittedDials(fits: DistanceFits): DistanceDials {
  if (fits.f1 === undefined) throw new Error(`ADR-089 step 5b (AM-23): refused before anything plays: the grid and the pieces wait for F1's record (${DISTANCE_F1_FILE}). Run --fit F1, commit its record, then --fit F2. Nothing has played`);
  if (fits.f2 === undefined) throw new Error(`ADR-089 step 5b (AM-23): refused before anything plays: the grid and the pieces wait for F2's record (${DISTANCE_F2_FILE}). Run --fit F2 and commit its record. Nothing has played`);
  return { coneFreeBase: fits.f1.fitted.coneFreeBase, pressureFeltSeconds: fits.f2.fitted.pressureFeltSeconds };
}

// --- one arm-set: the play ---------------------------------------------------------------------------------------------

/** What the distance folds add beside a step-7 record: each league's `DistanceFold` (the generated league's with the re-read stream). */
export type DistanceRecord = Step7Record & { readonly distance: Record<League, DistanceFold> };

export interface PlayDistanceOptions {
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
  readonly amendments: string;
  readonly classify: Parameters<typeof playStep7Arm>[3]["classify"];
  readonly arm: DistanceArm;
  readonly thirdOf?: Parameters<typeof playStep7Arm>[3]["thirdOf"];
  readonly thirds?: Parameters<typeof playStep7Arm>[3]["thirds"];
  /** A further fold read from the same games (AM-24's Fix 4 reader); it must not change a game. */
  readonly visit?: (league: League, events: readonly MatchEventEnvelope[], tunables: Tunables) => void;
}

/**
 * Plays one distance arm at one seed set: step 7's play with JF's folds and the new count's curve (as the first pass plays a point),
 * and the distance folds beside them, read from the same games through `playStep4`'s own seam. Writes nothing.
 */
export function playDistanceArm(id: string, seedSet: SeedSet, env: Step1Env, opts: PlayDistanceOptions): DistanceRecord {
  const folds: Record<League, DistanceFold> = { flat: emptyDistanceFold(false), gen: emptyDistanceFold(true) };
  const wrapped = (aid: ArmId, set: SeedSet, e: Step1Env, o: PlayStep4Options): ReturnType<typeof playStep4Arm> =>
    playStep4Arm(aid, set, e, {
      ...o,
      visit: (league, ev, snapshot, tunables) => {
        o.visit?.(league, ev, snapshot, tunables);
        foldDistanceGame(folds[league], ev.events, tunables, league === "gen");
        opts.visit?.(league, ev.events, tunables);
      },
    });
  const r = playStep7Arm(id, seedSet, env, {
    ...(opts.corpus === undefined ? {} : { corpus: opts.corpus }),
    ...(opts.log === undefined ? {} : { log: opts.log }),
    amendments: opts.amendments,
    classify: opts.classify,
    arm: opts.arm as unknown as PlayableArm,
    foldId: "JF",
    newCount: true,
    playStep4: wrapped,
    ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }),
    ...(opts.thirds === undefined ? {} : { thirds: opts.thirds }),
  });
  return sanitize({ ...(r as object), distance: folds }) as unknown as DistanceRecord;
}

/** The plain-data fold of a record's league. */
const foldOf = (r: DistanceRecord, league: League): DistanceFold => r.distance[league];

// --- the cache --------------------------------------------------------------------------------------------------------

export function distanceCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(DISTANCE_DIRTY_REFUSAL);
  return step7CacheDir(cacheParent, env);
}

const fitDirOf = (cacheDir: string): string => {
  const dir = join(cacheDir, "fit");
  mkdirSync(dir, { recursive: true });
  return dir;
};

export function readDistanceRecord(path: string): DistanceRecord {
  const r = readStep7Record(path) as DistanceRecord;
  if (r.distance === undefined) throw new Error(`${path}: a cached arm-set with no distance folds is not this pass's (delete it)`);
  return r;
}

// --- the plan ----------------------------------------------------------------------------------------------------------

export interface DistanceTarget {
  readonly id: string;
  readonly seedSet: SeedSet;
}
export const distanceTargetName = (t: DistanceTarget): string => `${t.id}.set${String(t.seedSet)}`;

export interface DistancePlan {
  readonly targets: readonly DistanceTarget[];
  readonly complete: readonly DistanceTarget[];
  readonly mine: readonly DistanceTarget[];
  readonly oneSet?: SeedSet;
}

/** The run's targets (the grid and the pieces on both seed sets, or `--arms` and `--seed-set`), and this shard's. */
export function planDistance(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): DistancePlan {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? DISTANCE_RUN_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !DISTANCE_RUN_IDS.includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} ${foreign.length === 1 ? "is" : "are"} not in the distance pass (${DISTANCE_RUN_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = DISTANCE_RUN_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  const complete = opts.seedSet === undefined ? DISTANCE_RUN_IDS.flatMap((id) => SEED_SETS.map((seedSet) => ({ id, seedSet }))) : targets;
  return { targets, complete, mine: targets.filter((_, i) => i % shard.count === shard.index - 1), ...(opts.seedSet === undefined ? {} : { oneSet: opts.seedSet }) };
}

// --- F1 -----------------------------------------------------------------------------------------------------------------

/** One play of an arm-set a fit makes: seam for tests. */
export type FitPlay = (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayDistanceOptions) => DistanceRecord;

export interface FitOptions {
  readonly env: Step1Env;
  readonly amendments: string;
  readonly classify: PlayDistanceOptions["classify"];
  readonly cacheParent: string;
  /** The corpus a fit plays (default: the generated league whole, the flat league one game); tests cut it. */
  readonly corpus?: Step1Corpus;
  readonly out?: string;
  readonly pkgRoot?: string;
  readonly log?: (line: string) => void;
  readonly play?: FitPlay;
  readonly thirdOf?: PlayDistanceOptions["thirdOf"];
  readonly thirds?: PlayDistanceOptions["thirds"];
  /** Tests only: the step-5b first pass's noise (default read from its committed file). */
  readonly noise?: { readonly set1: number; readonly set2: number; readonly noise: number };
}

/** The gen-only corpus F1 steps play: the generated league whole and the flat league's first game (the harness plays both). */
export const FIT_CORPUS: Step1Corpus = Object.freeze({ flatFirst: 1, genThroughWeek: null });

/** F1's metric on a played step. */
export function f1StepOf(k: number, base: number, arm: DistanceArm, r: DistanceRecord): F1Step {
  const gen = foldOf(r, "gen");
  const result = f1Of(gen);
  if (result.delta === null) throw new Error(`ADR-089 step 5b (AM-23) F1: step ${String(k)} at base ${String(base)} has an empty class (OUTSIDE ${String(result.outside.n)}, INSIDE ${String(result.inside.n)}): F1's metric needs both`);
  return { k, base, delta: result.delta, se: result.se, result, overlayDigest: arm.overlayDigest!, tunablesDigest: arm.tunablesDigest, dropbacks: gen.dropbacks, pressured: gen.pressured };
}

/**
 * F1: bisection of the cone's free-line base on [0, 100], first step 50, until a step is within one standard error of 0.25 s, the bracket is under
 * 0.5, or 8 steps are played. A step above the target moves the upper bound (the difference rises with the base); one below the lower. Each step
 * is one play of VF1, cached in `<cache>/fit/F1.step<k>.json` (a stopped fit carries on from the steps there). Written once.
 */
export function runF1(opts: FitOptions): { readonly record: F1Record; readonly played: number; readonly cached: number } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, DISTANCE_F1_FILE);
  const recorded = fitRecordedRefusal("F1", out);
  if (recorded !== undefined) throw new Error(recorded);
  const log = opts.log ?? ((): void => undefined);
  const cacheDir = distanceCacheDir(opts.cacheParent, opts.env);
  const dir = fitDirOf(cacheDir);
  const play = opts.play ?? playDistanceArm;
  const corpus = opts.corpus ?? FIT_CORPUS;
  let lo = F1_BOUNDS.lo;
  let hi = F1_BOUNDS.hi;
  const steps: F1Step[] = [];
  let played = 0;
  let cached = 0;
  let stoppedBy: F1Record["stoppedBy"] = "step cap";
  for (let k = 1; k <= F1_MAX_STEPS; k += 1) {
    const base = Number(((lo + hi) / 2).toFixed(6));
    const arm = buildDistanceArm("VF1", { coneFreeBase: base, pressureFeltSeconds: DISTANCE_START_DIALS.pressureFeltSeconds });
    const path = join(dir, `F1.step${String(k)}.json`);
    let r: DistanceRecord;
    if (existsSync(path)) {
      r = readDistanceRecord(path);
      const problems = cachedStep7Problems(r, step3StampOf("VF1" as ArmId, 1, opts.env, opts.amendments, corpus, arm as never), arm as never);
      if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-23) F1: the cached step ${String(k)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached += 1;
    } else {
      log(`pocket step 5b distance F1: step ${String(k)}, cone free base ${String(base)} (bracket ${String(lo)} to ${String(hi)})`);
      r = play("VF1", 1, opts.env, { corpus, ...(opts.log === undefined ? {} : { log: opts.log }), amendments: opts.amendments, classify: opts.classify, arm, ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }), ...(opts.thirds === undefined ? {} : { thirds: opts.thirds }) });
      writeAtomic(path, jsonText(r));
      played += 1;
    }
    const step = f1StepOf(k, base, arm, r);
    steps.push(step);
    log(`pocket step 5b distance F1: step ${String(k)} base ${String(base)}: OUTSIDE ${fix(step.result.outside.mean)} s (n ${String(step.result.outside.n)}), INSIDE ${fix(step.result.inside.mean)} s (n ${String(step.result.inside.n)}), difference ${fix(step.delta)} s (se ${fix(step.se)}), middle ${String(step.result.middle.n)}, no look ${String(step.result.noLook)}`);
    if (step.delta > F1_TARGET_SECONDS) hi = base;
    else lo = base;
    if (step.se !== null && Math.abs(step.delta - F1_TARGET_SECONDS) <= step.se) {
      stoppedBy = "within one standard error";
      break;
    }
    if (hi - lo < F1_MIN_BRACKET) {
      stoppedBy = "bracket";
      break;
    }
  }
  const best = steps.reduce((a, b) => (Math.abs(b.delta - F1_TARGET_SECONDS) < Math.abs(a.delta - F1_TARGET_SECONDS) - 1e-12 ? b : Math.abs(b.delta - F1_TARGET_SECONDS) <= Math.abs(a.delta - F1_TARGET_SECONDS) + 1e-12 && b.base < a.base ? b : a));
  const allBelow = steps.every((s) => s.delta < F1_TARGET_SECONDS);
  const allAbove = steps.every((s) => s.delta > F1_TARGET_SECONDS);
  const boundReached: F1Record["boundReached"] = allBelow && hi === F1_BOUNDS.hi ? "high" : allAbove && lo === F1_BOUNDS.lo ? "low" : null;
  const record: F1Record = {
    format: DISTANCE_F1_FORMAT,
    entry: DISTANCE_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { R: DISTANCE_FIT_R, league: "gen", seedSet: 1, arm: "VF1" },
    target: F1_TARGET_SECONDS,
    bounds: F1_BOUNDS,
    steps,
    fitted: { coneFreeBase: best.base, step: best.k, delta: best.delta, gap: Number((best.delta - F1_TARGET_SECONDS).toFixed(6)) },
    boundReached,
    stoppedBy,
  };
  writeOnce(out, record);
  return { record, played, cached };
}

// --- F2 -----------------------------------------------------------------------------------------------------------------

/** The generated league's physical curve of a record, from its own bins. */
const physicalLossOf = (r: DistanceRecord): number | null => {
  const b = binsOf(r as unknown as Step7Record, "gen");
  return b === undefined ? null : lossOf(b.physical);
};

/** F2's re-read of one stream: the physical-curve loss at each grid value. */
export function rereadLosses(stream: DistanceFold["stream"], tunables: Tunables): { readonly losses: readonly (number | null)[]; readonly pick: number; readonly runnerUp: number } {
  const h = horizonsOf(tunables);
  const losses = F2_GRID.map((v) => lossOf(physicalCurveAt(stream, h, v, binIndexOf, RELEASE_BINS.length)));
  const order = F2_GRID.map((v, i) => ({ v, loss: losses[i] })).filter((x): x is { v: number; loss: number } => x.loss !== null);
  if (order.length === 0) throw new Error("ADR-089 step 5b (AM-23) F2: the re-read has no scorable curve at any grid value");
  // Least loss; a tie to the value nearest 1.0 (the engine's start), then the larger.
  order.sort((a, b) => a.loss - b.loss || Math.abs(1 - a.v) - Math.abs(1 - b.v) || b.v - a.v);
  return { losses, pick: order[0]!.v, runnerUp: (order[1] ?? order[0]!).v };
}

/**
 * F2: first the re-read of F1's final stream at 0.50 to 1.00 by 0.05, then one confirming arm-set (VF2), and one more step (VF3, the runner-up) only
 * when the confirmation's physical-curve loss is worse than the re-read's by more than the first pass's seed noise. Written once.
 */
export function runF2(opts: FitOptions): { readonly record: F2Record; readonly played: number; readonly cached: number } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, DISTANCE_F2_FILE);
  const recorded = fitRecordedRefusal("F2", out);
  if (recorded !== undefined) throw new Error(recorded);
  const f1 = readFitFile<F1Record>(join(pkgRoot, DISTANCE_F1_FILE), DISTANCE_F1_FORMAT);
  if (f1 === undefined) throw new Error(`ADR-089 step 5b (AM-23): F2 refused before anything plays: it waits for F1's record (${DISTANCE_F1_FILE}); run --fit F1 and commit it. Nothing has played`);
  const log = opts.log ?? ((): void => undefined);
  const cacheDir = distanceCacheDir(opts.cacheParent, opts.env);
  const dir = fitDirOf(cacheDir);
  const play = opts.play ?? playDistanceArm;
  const corpus = opts.corpus ?? FULL_CORPUS;
  const stepFile = join(dir, `F1.step${String(f1.fitted.step)}.json`);
  if (!existsSync(stepFile)) throw new Error(`ADR-089 step 5b (AM-23) F2: F1's final step ${String(f1.fitted.step)} is not in the cache (${stepFile}); F2 re-reads that stream, so it needs the cache F1 was made in. Nothing has played`);
  const f1Arm = buildDistanceArm("VF1", { coneFreeBase: f1.fitted.coneFreeBase, pressureFeltSeconds: DISTANCE_START_DIALS.pressureFeltSeconds });
  const final = readDistanceRecord(stepFile);
  const stream = foldOf(final, "gen").stream;
  const re = rereadLosses(stream, f1Arm.tunables);
  const agreementAtStart = agreementOf(stream, horizonsOf(f1Arm.tunables), DISTANCE_START_DIALS.pressureFeltSeconds);
  log(`pocket step 5b distance F2: the re-read of F1's step ${String(f1.fitted.step)} stream (${String(stream.length)} dropbacks): pick ${String(re.pick)}, runner-up ${String(re.runnerUp)}; the rebuild at ${String(DISTANCE_START_DIALS.pressureFeltSeconds)} s agrees with the published status on ${String(agreementAtStart.agree)} of ${String(agreementAtStart.ticks)} ticks`);
  const noise = opts.noise ?? firstPassSeedNoise(pkgRoot);
  let played = 0;
  let cached = 0;
  const confirmAt = (id: "VF2" | "VF3", value: number): { readonly loss: number | null; readonly overlayDigest: string } => {
    const arm = buildDistanceArm(id, { coneFreeBase: f1.fitted.coneFreeBase, pressureFeltSeconds: value });
    const path = join(dir, `F2.${id}.set1.json`);
    let r: DistanceRecord;
    if (existsSync(path)) {
      r = readDistanceRecord(path);
      const problems = cachedStep7Problems(r, step3StampOf(id as ArmId, 1, opts.env, opts.amendments, corpus, arm as never), arm as never);
      if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-23) F2: the cached ${id} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached += 1;
    } else {
      log(`pocket step 5b distance F2: playing ${id} (felt horizon ${String(value)}), seed set 1, both leagues`);
      r = play(id, 1, opts.env, { corpus, ...(opts.log === undefined ? {} : { log: opts.log }), amendments: opts.amendments, classify: opts.classify, arm, ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }), ...(opts.thirds === undefined ? {} : { thirds: opts.thirds }) });
      writeAtomic(path, jsonText(r));
      played += 1;
    }
    return { loss: physicalLossOf(r), overlayDigest: arm.overlayDigest! };
  };
  const pickIndex = F2_GRID.indexOf(re.pick);
  const rereadLoss = re.losses[pickIndex] ?? null;
  const c = confirmAt("VF2", re.pick);
  log(`pocket step 5b distance F2: VF2 physical-curve loss ${fix(c.loss, 4)} against the re-read's ${fix(rereadLoss, 4)} (seed noise ${fix(noise.noise, 4)})`);
  let oneMore: F2Record["oneMore"] = { taken: false };
  let fitted: F2Record["fitted"] = { pressureFeltSeconds: re.pick, by: "re-read" };
  if (c.loss !== null && rereadLoss !== null && c.loss - rereadLoss > noise.noise && re.runnerUp !== re.pick) {
    const m = confirmAt("VF3", re.runnerUp);
    oneMore = { taken: true, arm: "VF3", pressureFeltSeconds: re.runnerUp, loss: m.loss, overlayDigest: m.overlayDigest };
    if (m.loss !== null && m.loss < c.loss) fitted = { pressureFeltSeconds: re.runnerUp, by: "one more step" };
    log(`pocket step 5b distance F2: the confirmation is worse by more than the noise; VF3 at ${String(re.runnerUp)}: loss ${fix(m.loss, 4)}; fitted ${String(fitted.pressureFeltSeconds)}`);
  }
  const record: F2Record = {
    format: DISTANCE_F2_FORMAT,
    entry: DISTANCE_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { R: DISTANCE_FIT_R, league: "gen", seedSet: 1 },
    coneFreeBase: f1.fitted.coneFreeBase,
    grid: F2_GRID,
    reread: { losses: re.losses, pick: re.pick, runnerUp: re.runnerUp, agreementAtStart },
    confirm: { arm: "VF2", pressureFeltSeconds: re.pick, loss: c.loss, overlayDigest: c.overlayDigest },
    noise,
    oneMore,
    fitted,
  };
  writeOnce(out, record);
  return { record, played, cached };
}

// --- the grade ---------------------------------------------------------------------------------------------------------------

type BySet = Partial<Record<SeedSet, DistanceRecord>>;
export type DistanceRecords = ReadonlyMap<string, BySet>;

export interface DistanceRow {
  readonly id: string;
  readonly R: number;
  /** The new count's loss, generated league seed set 1 (deciding), seed set 2, and the flat league's. */
  readonly lossNew: { readonly gen1: number | null; readonly gen2: number | null; readonly flat1: number | null; readonly flat2: number | null };
  readonly lossPhysical: { readonly gen1: number | null; readonly gen2: number | null };
  readonly newRates: readonly (number | null)[];
  readonly physicalRates: readonly (number | null)[];
}

export interface DistancePick {
  readonly winner: string | undefined;
  readonly R: number | undefined;
  readonly edge: "low" | "high" | null;
  readonly order: readonly { readonly id: string; readonly loss: number }[];
  readonly beside: { readonly sBestTheta7GenSet1: number; readonly n14GenSet1: number };
}

export interface DistanceGrade {
  readonly rows: readonly DistanceRow[];
  readonly pieces: readonly DistanceRow[];
  readonly pick: DistancePick | undefined;
  readonly faults: readonly string[];
  readonly lines: readonly string[];
  readonly waits: readonly string[];
  /** The readers' tables (generated league, seed set 1 deciding), by arm. */
  readonly readers: Readonly<Record<string, ReaderSummary>>;
}

const rateOf = (b: { readonly events: number; readonly attempts: number }): number | null => (b.attempts > 0 ? (100 * b.events) / b.attempts : null);

export function rowOf(id: string, R: number, records: DistanceRecords): DistanceRow | undefined {
  const r1 = records.get(id)?.[1];
  if (r1 === undefined) return undefined;
  const bins = (r: DistanceRecord | undefined, league: League): PointBins | undefined => (r === undefined ? undefined : binsOf(r as unknown as Step7Record, league));
  const g1 = bins(r1, "gen");
  const g2 = bins(records.get(id)?.[2], "gen");
  const f1 = bins(r1, "flat");
  const f2 = bins(records.get(id)?.[2], "flat");
  return {
    id,
    R,
    lossNew: { gen1: g1 === undefined ? null : lossOf(g1.newCount), gen2: g2 === undefined ? null : lossOf(g2.newCount), flat1: f1 === undefined ? null : lossOf(f1.newCount), flat2: f2 === undefined ? null : lossOf(f2.newCount) },
    lossPhysical: { gen1: g1 === undefined ? null : lossOf(g1.physical), gen2: g2 === undefined ? null : lossOf(g2.physical) },
    newRates: g1 === undefined ? [] : g1.newCount.map(rateOf),
    physicalRates: g1 === undefined ? [] : g1.physical.map(rateOf),
  };
}

/** The pick: the least new-count loss on the generated league's seed set 1 among the grid; a winner at the grid's edge says so. */
export function pickOf(rows: readonly DistanceRow[]): DistancePick | undefined {
  const scored = rows.flatMap((r) => (r.lossNew.gen1 === null ? [] : [{ id: r.id, R: r.R, loss: r.lossNew.gen1 }]));
  if (scored.length !== rows.length || scored.length === 0) return undefined;
  const order = [...scored].sort((a, b) => a.loss - b.loss || a.R - b.R);
  const win = order[0]!;
  const Rs = scored.map((s) => s.R);
  const edge = win.R === Math.min(...Rs) ? "low" : win.R === Math.max(...Rs) ? "high" : null;
  return { winner: win.id, R: win.R, edge, order: order.map(({ id, loss }) => ({ id, loss })), beside: { sBestTheta7GenSet1: DISTANCE_REAL.s5bFirstPass.sBestTheta7GenSet1, n14GenSet1: DISTANCE_REAL.s5bFirstPass.n14GenSet1 } };
}

export interface ReaderSummary {
  readonly games: number;
  readonly dropbacks: number;
  readonly pressurePer100: number | null;
  readonly newCountPer100Attempts: number | null;
  readonly firstPressure: { readonly median: number | null; readonly p10: number | null; readonly p90: number | null };
  readonly momentDistance: { readonly engagedMedian: number | null; readonly freeMedian: number | null; readonly engagedShare: number | null };
  readonly sacksPer100: number | null;
  readonly hitOrSackPerPressured: number | null;
  readonly timeToThrow: { readonly mean: number | null; readonly median: number | null };
  readonly depth: { readonly underCenter: (number | null)[]; readonly gun: (number | null)[]; readonly nUnderCenter: number[]; readonly nGun: number[] };
  readonly lap: { readonly n: number; readonly shares: Readonly<Record<string, number | null>> };
  readonly freeMoves: readonly (number | null)[];
  readonly blockedMoves: readonly (number | null)[];
  readonly freeMoveN: readonly number[];
  readonly blockedMoveN: readonly number[];
  readonly pushPerGame: number | null;
  readonly giveGroundPerGame: number | null;
  readonly mustAct05: { readonly underCenter: number | null; readonly gun: number | null; readonly nUnderCenter: number; readonly nGun: number };
  readonly cone: { readonly looks: number; readonly shareWithCone: number | null; readonly byLabel: Record<string, { readonly n: number; readonly cone: number }> };
  readonly f1: F1Result;
}

/** The readers' summary of one record's league. */
export function summaryOf(r: DistanceRecord, league: League): ReaderSummary {
  const f = foldOf(r, league);
  const newCurve = (r as unknown as { readonly s5b?: { readonly newCount?: Record<League, Record<string, { readonly attempts: number; readonly pressured: number }>> } }).s5b?.newCount?.[league];
  const nc = newCurve === undefined ? undefined : Object.values(newCurve).reduce((a, b) => ({ attempts: a.attempts + b.attempts, pressured: a.pressured + b.pressured }), { attempts: 0, pressured: 0 });
  const meanOf = (xs: readonly number[]): number | null => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);
  const lapShares: Record<string, number | null> = {};
  for (const k of MOVE_KINDS) lapShares[k] = f.lap.n === 0 ? null : (100 * f.lap[k]) / f.lap.n;
  const share = (c: { n: number; moved: number }): number | null => (c.n === 0 ? null : (100 * c.moved) / c.n);
  return {
    games: f.games,
    dropbacks: f.dropbacks,
    pressurePer100: f.withFrames === 0 ? null : (100 * f.pressured) / f.withFrames,
    newCountPer100Attempts: nc === undefined || nc.attempts === 0 ? null : (100 * nc.pressured) / nc.attempts,
    firstPressure: { median: median(f.momentTime), p10: quantile(f.momentTime, 0.1), p90: quantile(f.momentTime, 0.9) },
    momentDistance: { engagedMedian: median(f.momentDistanceEngaged), freeMedian: median(f.momentDistanceFree), engagedShare: f.pressured === 0 ? null : (100 * f.momentState.ENGAGED) / f.pressured },
    sacksPer100: f.dropbacks === 0 ? null : (100 * f.sacks) / f.dropbacks,
    hitOrSackPerPressured: f.pressured === 0 ? null : (100 * f.pressuredHitOrSack) / f.pressured,
    timeToThrow: { mean: meanOf(f.releases), median: median(f.releases) },
    depth: { underCenter: f.depth.underCenter.map((xs) => median(xs)), gun: f.depth.gun.map((xs) => median(xs)), nUnderCenter: f.depth.underCenter.map((xs) => xs.length), nGun: f.depth.gun.map((xs) => xs.length) },
    lap: { n: f.lap.n, shares: lapShares },
    freeMoves: f.freeMoves.map(share),
    blockedMoves: f.blockedMoves.map(share),
    freeMoveN: f.freeMoves.map((c) => c.n),
    blockedMoveN: f.blockedMoves.map((c) => c.n),
    pushPerGame: f.games === 0 ? null : f.pushArrivals / f.games,
    giveGroundPerGame: f.games === 0 ? null : f.giveGround / f.games,
    mustAct05: {
      underCenter: f.mustAct05.underCenter.n === 0 ? null : (100 * f.mustAct05.underCenter.felt) / f.mustAct05.underCenter.n,
      gun: f.mustAct05.gun.n === 0 ? null : (100 * f.mustAct05.gun.felt) / f.mustAct05.gun.n,
      nUnderCenter: f.mustAct05.underCenter.n,
      nGun: f.mustAct05.gun.n,
    },
    cone: { looks: f.looks, shareWithCone: f.looks === 0 ? null : (100 * f.looksWithCone) / f.looks, byLabel: f.looksByLabel },
    f1: f1Of(f),
  };
}

export interface GradeDistanceInputs {
  readonly records: DistanceRecords;
  readonly oneSet?: SeedSet;
}

/** The grade from the cache: faults, the grid's rows and the pick, the pieces' rows, the readers. */
export function gradeDistance(inp: GradeDistanceInputs): DistanceGrade {
  const { records } = inp;
  const faults: string[] = [];
  const waits: string[] = [];
  const lines: string[] = [];
  const sets: readonly SeedSet[] = inp.oneSet === undefined ? SEED_SETS : [inp.oneSet];
  // F-1: each bin's new-count attempts equal the physical curve's (as the first pass's S5b-1).
  for (const id of DISTANCE_RUN_IDS) for (const s of sets) {
    const r = records.get(id)?.[s];
    if (r === undefined) continue;
    for (const league of ["flat", "gen"] as const) {
      const b = binsOf(r as unknown as Step7Record, league);
      if (b === undefined) {
        faults.push(`D-1: ${id} set ${String(s)} ${league} carries no new-count curve (s5b.newCount)`);
        continue;
      }
      const off = RELEASE_BINS.flatMap((bin, i) => (b.attempts[i] === b.physical[i]!.attempts ? [] : [`${bin}: new ${String(b.attempts[i])}, physical ${String(b.physical[i]!.attempts)}`]));
      if (off.length > 0) faults.push(`D-1: ${id} set ${String(s)} ${league}: the new count's attempts differ from the physical curve's in ${off.join("; ")}`);
    }
    // F-2: a play with no frame under the places is a build fault (every L play of an arm carrying the places writes one).
    for (const league of ["flat", "gen"] as const) {
      const f = foldOf(r, league);
      if (id !== "VC" && f.withFrames !== f.dropbacks) faults.push(`D-2: ${id} set ${String(s)} ${league}: ${String(f.dropbacks - f.withFrames)} of ${String(f.dropbacks)} dropbacks wrote no POCKET_PLACES frame`);
      if (id === "VC" && f.withFrames !== 0) faults.push(`D-2: VC set ${String(s)} ${league}: the cone alone wrote ${String(f.withFrames)} frames`);
    }
  }
  const rows: DistanceRow[] = [];
  for (const id of DISTANCE_GRID_IDS) {
    const row = rowOf(id, Number(id.slice(1)), records);
    if (row !== undefined) rows.push(row);
  }
  const pieces: DistanceRow[] = [];
  for (const id of DISTANCE_PIECE_IDS) {
    const row = rowOf(id, DISTANCE_FIT_R, records);
    if (row !== undefined) pieces.push(row);
  }
  let pick: DistancePick | undefined;
  if (inp.oneSet === undefined && rows.length === DISTANCE_GRID_IDS.length) {
    pick = pickOf(rows);
    if (pick === undefined) waits.push("the pick waits until every grid point has a scorable curve on the generated league");
    else {
      lines.push(`the new count's loss, generated league seed set 1 (deciding): ${pick.order.map((o) => `${o.id} ${fix(o.loss, 4)}`).join(", ")}; winner ${pick.winner!}${pick.edge === null ? "" : `, AT THE GRID'S ${pick.edge === "low" ? "LOW" : "HIGH"} EDGE (R = ${String(pick.R)}): reported as an edge, no further widening without the owner`}`);
      lines.push(`beside, deciding nothing: S's best from the first pass (theta 7) ${fix(pick.beside.sBestTheta7GenSet1, 4)}, the first pass's L:R=8 ${fix(pick.beside.n14GenSet1, 4)} (gen set 1)`);
    }
  } else if (inp.oneSet === undefined) waits.push("the pick waits until V4 to V12 are played on both seed sets");
  const readers: Record<string, ReaderSummary> = {};
  for (const id of DISTANCE_RUN_IDS) {
    const r = records.get(id)?.[1];
    if (r !== undefined) readers[id] = summaryOf(r, "gen");
  }
  for (const row of [...rows, ...pieces]) {
    lines.push(`${row.id} (R ${String(row.R)}): new count loss gen ${fix(row.lossNew.gen1, 4)} / ${fix(row.lossNew.gen2, 4)}, flat ${fix(row.lossNew.flat1, 4)} / ${fix(row.lossNew.flat2, 4)}; physical loss gen ${fix(row.lossPhysical.gen1, 4)} / ${fix(row.lossPhysical.gen2, 4)}`);
  }
  return { rows, pieces, pick, faults, lines, waits, readers };
}

/** One arm's reader table beside the real numbers (`row` its pressured-by-release rates). `moves` labels the move rows (AM-24 prints AM-23's old ones beside its own). */
export function readerTable(s: ReaderSummary, row: DistanceRow | undefined, moves = ""): string[] {
  const out: string[] = [];
  out.push("| reading | sim | real |", "|---|---:|---:|");
  out.push(`| pressure per 100 dropbacks (physical, the moment) | ${fix(s.pressurePer100, 1)} | ${String(DISTANCE_REAL.pressurePer100.ngs)} NGS, ${String(DISTANCE_REAL.pressurePer100.charted)} charted |`);
  out.push(`| the new count per 100 attempts | ${fix(s.newCountPer100Attempts, 1)} | (the new count has no real number) |`);
  out.push(`| first pressure, median (10th to 90th) s | ${fix(s.firstPressure.median, 1)} (${fix(s.firstPressure.p10, 1)} to ${fix(s.firstPressure.p90, 1)}) | ${String(DISTANCE_REAL.firstPressureSeconds.median)} (${String(DISTANCE_REAL.firstPressureSeconds.p10)} to ${String(DISTANCE_REAL.firstPressureSeconds.p90)}) |`);
  out.push(`| the moment's man, median distance engaged / free yd | ${fix(s.momentDistance.engagedMedian, 1)} / ${fix(s.momentDistance.freeMedian, 1)} | ${String(DISTANCE_REAL.momentDistanceYards.engaged)} / ${String(DISTANCE_REAL.momentDistanceYards.free)} |`);
  out.push(`| the moment's man engaged (within 1 yd of a blocker, INFERRED from R18's 0.8 yd) % | ${fix(s.momentDistance.engagedShare, 1)} | ${String(DISTANCE_REAL.withinOneYardOfBlockerShare)} |`);
  out.push(`| sacks per 100 dropbacks | ${fix(s.sacksPer100, 2)} | ${String(DISTANCE_REAL.sacksPer100)} |`);
  out.push(`| hit or sack per pressured dropback % | ${fix(s.hitOrSackPerPressured, 1)} | ${String(DISTANCE_REAL.hitOrSackPerPressured)} |`);
  out.push(`| time to throw, mean / median s | ${fix(s.timeToThrow.mean, 2)} / ${fix(s.timeToThrow.median, 2)} | (the release curve below) |`);
  out.push(`| the physical count by release bin % | ${row?.physicalRates.map((v) => fix(v, 1)).join(" / ") ?? "n/a"} | ${REAL.pressuredRaw.join(" / ")} |`);
  out.push(`| the new count by release bin % | ${row?.newRates.map((v) => fix(v, 1)).join(" / ") ?? "n/a"} | (the new count has no real curve) |`);
  out.push(`| ${moves}blocked man in his lap (n ${String(s.lap.n)}): ball out / stay / step up / give ground / slide % | ${MOVE_KINDS.map((k) => fix(s.lap.shares[k] ?? null, 0)).join(" / ")} | ${MOVE_KINDS.map((k) => String(DISTANCE_REAL.lap[k])).join(" / ")} (stay, step up, give ground, slide are shares of the rest in the real; here of all) |`);
  out.push(`| ${moves}P(move by the next frame), free man 2-3 / 3-4 / 4-5 / 5-6 / 6-8 yd % | ${s.freeMoves.map((v) => fix(v, 1)).join(" / ")} (n ${s.freeMoveN.join("/")}) | ${DISTANCE_REAL.freeMovePercent.join(" / ")} |`);
  out.push(`| ${moves}the same, blocked man % | ${s.blockedMoves.map((v) => fix(v, 1)).join(" / ")} (n ${s.blockedMoveN.join("/")}) | ${DISTANCE_REAL.blockedMovePercent.join(" / ")} |`);
  out.push(`| PUSH arrivals per game / giving ground per game | ${fix(s.pushPerGame, 2)} / ${fix(s.giveGroundPerGame, 2)} | (no real number) |`);
  out.push(`| must act at 0.5 s: a man felt within 0.5 s on the 0.5 s frame, under center / gun % | ${fix(s.mustAct05.underCenter, 1)} (n ${String(s.mustAct05.nUnderCenter)}) / ${fix(s.mustAct05.gun, 1)} (n ${String(s.mustAct05.nGun)}) | (watch) |`);
  out.push(`| the cone's share of looks % | ${fix(s.cone.shareWithCone, 1)} of ${String(s.cone.looks)} | (no real number) |`);
  out.push(`| F1's metric: OUTSIDE / INSIDE mean s, difference (n) | ${fix(s.f1.outside.mean)} / ${fix(s.f1.inside.mean)}, ${fix(s.f1.delta)} (${String(s.f1.outside.n)} / ${String(s.f1.inside.n)}; middle ${String(s.f1.middle.n)}, no look ${String(s.f1.noLook)}) | ${String(DISTANCE_REAL.f1.outsideMedian)} / ${String(DISTANCE_REAL.f1.insideMedian)} (medians), ${String(DISTANCE_REAL.f1.differenceSeconds)} |`);
  out.push(`| the QB's depth by time, median yd, under center (0.0 to 2.5 s) | ${s.depth.underCenter.map((v) => fix(v, 1)).join(" / ")} | 1.4 / 1.8 / 3.2 / 5.3 / 7.2 / 8.2 |`);
  out.push(`| the same, gun | ${s.depth.gun.map((v) => fix(v, 1)).join(" / ")} | 4.6 / 4.7 / 5.3 / 6.4 / 7.4 / 7.9 |`);
  return out;
}

/** The report text: the grade's lines and the readers' tables beside the real numbers. */
export function renderDistanceReport(g: DistanceGrade, meta: { readonly fingerprint: string; readonly commits: readonly string[]; readonly node: string; readonly amendments: string; readonly fits: DistanceFits }): string {
  const out: string[] = [
    "# ADR-089 relocated step 5b: the distance pass (AM-23)",
    "",
    `Filing ${STEP0_FILED_DIGEST}; amendments at 5b ${meta.amendments}; fingerprint ${meta.fingerprint}; commits ${meta.commits.join(", ")}; node ${meta.node}; caller ${STEP1_CALLER}.`,
    "",
    `The pass plays JF's tree on shape L at R = 4 to 10 and 12 with every distance piece on (V4 to V12), and the pieces alone at R = 8 (VC, VP, VQ), both leagues, both seed sets. The first pass's records (${STEP5B_FIRST_PASS_FILE}, ${STEP5B_FIRST_PASS_REPORT}) are final and untouched. Nothing here is graded against a band: the pick reads the pressured-by-release curve on the new count, generated league, seed set 1 deciding (AM-23 pick).`,
    "",
    "## The fitted dials",
    "",
    meta.fits.f1 === undefined ? "- F1 is not recorded." : `- F1 (the cone's free base): ${String(meta.fits.f1.fitted.coneFreeBase)} (step ${String(meta.fits.f1.fitted.step)} of ${String(meta.fits.f1.steps.length)}, OUTSIDE minus INSIDE ${fix(meta.fits.f1.fitted.delta)} s against ${String(F1_TARGET_SECONDS)}; stopped by ${meta.fits.f1.stoppedBy}${meta.fits.f1.boundReached === null ? "" : `; THE BOUND WAS REACHED (${meta.fits.f1.boundReached}): the cone cannot give 0.25 s within [0, 100], which goes to the owner`}).`,
    meta.fits.f2 === undefined ? "- F2 is not recorded." : `- F2 (the felt horizon): ${String(meta.fits.f2.fitted.pressureFeltSeconds)} s (by the ${meta.fits.f2.fitted.by}; the re-read picked ${String(meta.fits.f2.reread.pick)}, VF2's loss ${fix(meta.fits.f2.confirm.loss, 4)}${meta.fits.f2.oneMore.taken ? `, VF3 at ${String(meta.fits.f2.oneMore.pressureFeltSeconds)} ${fix(meta.fits.f2.oneMore.loss ?? null, 4)}` : ""}).`,
    "",
    "## Faults",
    "",
    ...(g.faults.length === 0 ? ["None."] : g.faults.map((f) => `- ${f}`)),
    "",
    "## The pick and the rows",
    "",
    ...g.lines.map((l) => `- ${l}`),
    "",
  ];
  for (const [id, s] of Object.entries(g.readers)) {
    const row = g.rows.find((r) => r.id === id) ?? g.pieces.find((r) => r.id === id);
    out.push(`## Readers: ${id} (generated league, seed set 1)`, "", ...readerTable(s, row), "");
  }
  if (g.waits.length > 0) out.push("## Waiting", "", ...g.waits.map((w) => `- ${w}`), "");
  return `${out.join("\n")}\n`;
}

/** The measures file's content: the rows, the pick, the faults and each arm's reader summary (what a twin reads). */
export function distanceMeasuresOf(g: DistanceGrade, meta: { readonly fingerprint: string; readonly amendments: string; readonly fits: DistanceFits }): JsonValue {
  return sanitize({
    format: DISTANCE_MEASURES_FORMAT,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: meta.amendments,
    fingerprint: meta.fingerprint,
    fits: { f1: meta.fits.f1?.fitted ?? null, f2: meta.fits.f2?.fitted ?? null },
    rows: g.rows,
    pieces: g.pieces,
    pick: g.pick ?? null,
    faults: g.faults,
    readers: g.readers,
  }) as JsonValue;
}

// --- the run ---------------------------------------------------------------------------------------------------------------

export interface DistanceOptions {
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
  readonly gate?: DistanceGateState;
  readonly fits?: DistanceFits;
  readonly play?: (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayDistanceOptions) => DistanceRecord;
  readonly thirds?: (seedSet: SeedSet) => { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> };
}

export interface DistanceRunResult {
  readonly cacheDir: string;
  readonly played: readonly string[];
  readonly cached: readonly string[];
  readonly remaining: readonly string[];
  readonly graded: boolean;
  readonly wrote: readonly string[];
  readonly grade?: DistanceGrade;
}

/**
 * Plays this shard's targets, then grades once every target is cached. Refused, before anything plays, by a corpus given, the gate, the
 * fit records not yet there, and the preflight.
 */
export function runDistance(opts: DistanceOptions): DistanceRunResult {
  if ((opts as { readonly corpus?: unknown }).corpus !== undefined) throw new Error(DISTANCE_SHORT_CORPUS_REFUSAL);
  const log = opts.log ?? ((): void => undefined);
  const gate = distanceGateRefusal(opts.gate ?? distanceGateState());
  if (gate !== undefined) throw new Error(gate);
  const fits = opts.fits ?? readDistanceFits();
  const dials = fittedDials(fits);
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath, DISTANCE_VIEW);
  const plan = planDistance({ ...(opts.arms === undefined ? {} : { arms: opts.arms }), ...(opts.shard === undefined ? {} : { shard: opts.shard }), ...(opts.seedSet === undefined ? {} : { seedSet: opts.seedSet }) });
  const cacheDir = distanceCacheDir(opts.cacheParent, opts.env);
  log(`pocket step 5b distance: fingerprint ${opts.env.fingerprint}; amendments at 5b ${pre.digest}; dials: cone free base ${String(dials.coneFreeBase)}, felt horizon ${String(dials.pressureFeltSeconds)}; arms cached in ${cacheDir}`);
  const armOf = (id: string): DistanceArm => buildDistanceArm(id, dials, { feel: pre.feel });
  const thirds = new Map<SeedSet, { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> }>();
  const thirdsOfSet = (s: SeedSet): { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> } => {
    const known = thirds.get(s);
    if (known !== undefined) return known;
    const t = opts.thirds?.(s) ?? { mobility: thirdsOf(s), step7: step7ThirdsOf(s) };
    thirds.set(s, t);
    return t;
  };
  const stampOf = (t: DistanceTarget) => step3StampOf(t.id as ArmId, t.seedSet, opts.env, pre.digest, FULL_CORPUS, armOf(t.id) as never);
  const played: string[] = [];
  const cached: string[] = [];
  const play = opts.play ?? playDistanceArm;
  for (const t of plan.mine) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const arm = armOf(t.id);
    if (existsSync(path)) {
      const problems = cachedStep7Problems(readDistanceRecord(path), stampOf(t), arm as never);
      if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-23): the cached ${distanceTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it, or use another --cache`);
      cached.push(distanceTargetName(t));
      continue;
    }
    log(`pocket step 5b distance: playing ${distanceTargetName(t)}`);
    const ts = thirdsOfSet(t.seedSet);
    writeAtomic(path, jsonText(play(t.id, t.seedSet, opts.env, { corpus: FULL_CORPUS, log, amendments: pre.digest, classify: pre.guard.classify, arm, thirdOf: ts.mobility, thirds: ts.step7 })));
    played.push(distanceTargetName(t));
  }
  const remaining = plan.complete.filter((t) => !existsSync(armFileOf(cacheDir, t.id as ArmId, t.seedSet))).map(distanceTargetName);
  const wrote: string[] = [];
  if (remaining.length > 0) {
    log(`pocket step 5b distance: ${String(remaining.length)} target(s) still to play (${remaining.join(", ")}); the report is written once every target is in the cache`);
    return { cacheDir, played, cached, remaining, graded: false, wrote };
  }
  const records = new Map<string, BySet>();
  for (const t of plan.complete) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const record = readDistanceRecord(path);
    const problems = cachedStep7Problems(record, stampOf(t), armOf(t.id) as never);
    if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-23): refused to grade: the cached ${distanceTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}`);
    records.set(t.id, { ...(records.get(t.id) ?? {}), [t.seedSet]: record });
  }
  const grade = gradeDistance({ records, ...(plan.oneSet === undefined ? {} : { oneSet: plan.oneSet }) });
  const commits = [...new Set([...records.values()].flatMap((b) => SEED_SETS.flatMap((s) => (b[s] === undefined ? [] : [b[s]!.stamp.commit]))))].sort();
  if (opts.report !== undefined) {
    writeAtomic(opts.report, renderDistanceReport(grade, { fingerprint: opts.env.fingerprint, commits, node: opts.env.node, amendments: pre.digest, fits }));
    wrote.push(opts.report);
  }
  if (opts.out !== undefined) {
    writeAtomic(opts.out, jsonText(distanceMeasuresOf(grade, { fingerprint: opts.env.fingerprint, amendments: pre.digest, fits })));
    wrote.push(opts.out);
  }
  return { cacheDir, played, cached, remaining, graded: true, wrote, grade };
}

// --- F2 at the winner ----------------------------------------------------------------------------------------------------------

export interface RefitRecord {
  readonly format: typeof DISTANCE_REFIT_FORMAT;
  readonly entry: typeof DISTANCE_ENTRY;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly winner: string;
  readonly R: number;
  readonly reread: { readonly losses: readonly (number | null)[]; readonly pick: number };
  readonly confirm: { readonly arm: "VF4"; readonly pressureFeltSeconds: number; readonly loss: number | null; readonly newCountLoss: number | null };
  /** The grid's own order on the generated league seed set 1 (new count), and the winner's loss at the re-fitted horizon in its place. */
  readonly order: { readonly before: readonly { readonly id: string; readonly loss: number }[]; readonly after: readonly { readonly id: string; readonly loss: number }[]; readonly changed: boolean; readonly winnerAfter: string };
}

/**
 * F2 at the winner (AM-23 `fits.F2.atWinner`): when the pick is not R = 8, the winner's cached generated-league stream is re-read at the grid, the
 * pick is played once as VF4 (the winner's tree, seed set 1, both leagues), and the order on the new count is read again with VF4's loss in the
 * winner's place. The pick stands unless that changes the order (reported either way). Written once.
 */
export function runRefit(opts: FitOptions & { readonly winner: string }): { readonly record: RefitRecord } {
  const pkgRoot = opts.pkgRoot ?? PKG_ROOT;
  const out = opts.out ?? join(pkgRoot, DISTANCE_REFIT_FILE);
  const recorded = fitRecordedRefusal("F2 re-fit", out);
  if (recorded !== undefined) throw new Error(recorded);
  const fits = readDistanceFits(pkgRoot);
  const dials = fittedDials(fits);
  const cacheDir = distanceCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  if (!DISTANCE_GRID_IDS.includes(opts.winner)) throw new Error(`ADR-089 step 5b (AM-23): --refit names a grid point (${DISTANCE_GRID_IDS.join(", ")}); ${opts.winner} is not one`);
  const R = Number(opts.winner.slice(1));
  if (R === DISTANCE_FIT_R) throw new Error("ADR-089 step 5b (AM-23): --refit is for a winner that is not R = 8 (the fits were made at R = 8); nothing to re-fit");
  const grid = new Map<string, BySet>();
  for (const id of DISTANCE_GRID_IDS) for (const s of SEED_SETS) {
    const path = armFileOf(cacheDir, id as ArmId, s);
    if (!existsSync(path)) throw new Error(`ADR-089 step 5b (AM-23): --refit needs the grid in the cache (${id}.set${String(s)} is not at ${path})`);
    grid.set(id, { ...(grid.get(id) ?? {}), [s]: readDistanceRecord(path) });
  }
  const winnerArm = buildDistanceArm(opts.winner, dials);
  const stream = foldOf(grid.get(opts.winner)![1]!, "gen").stream;
  const re = rereadLosses(stream, winnerArm.tunables);
  const arm = buildDistanceArm("VF4", dials, { R, pieces: "ALL" });
  const tuned = buildDistanceArm("VF4", { ...dials, pressureFeltSeconds: re.pick }, { R, pieces: "ALL" });
  void arm;
  const play = opts.play ?? playDistanceArm;
  const dir = fitDirOf(cacheDir);
  const path = join(dir, `F2.VF4.${opts.winner}.set1.json`);
  let r: DistanceRecord;
  if (existsSync(path)) r = readDistanceRecord(path);
  else {
    log(`pocket step 5b distance F2 re-fit: playing VF4 (${opts.winner} at felt horizon ${String(re.pick)}), seed set 1, both leagues`);
    r = play("VF4", 1, opts.env, { corpus: FULL_CORPUS, ...(opts.log === undefined ? {} : { log: opts.log }), amendments: opts.amendments, classify: opts.classify, arm: tuned, ...(opts.thirdOf === undefined ? {} : { thirdOf: opts.thirdOf }), ...(opts.thirds === undefined ? {} : { thirds: opts.thirds }) });
    writeAtomic(path, jsonText(r));
  }
  const gen = binsOf(r as unknown as Step7Record, "gen");
  const newLoss = gen === undefined ? null : lossOf(gen.newCount);
  const rows = DISTANCE_GRID_IDS.map((id) => rowOf(id, Number(id.slice(1)), grid)).filter((x): x is DistanceRow => x !== undefined);
  const before = pickOf(rows)?.order ?? [];
  const after = rows.flatMap((row) => {
    const loss = row.id === opts.winner ? newLoss : row.lossNew.gen1;
    return loss === null ? [] : [{ id: row.id, loss }];
  }).sort((a, b) => a.loss - b.loss);
  const record: RefitRecord = {
    format: DISTANCE_REFIT_FORMAT,
    entry: DISTANCE_ENTRY,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    winner: opts.winner,
    R,
    reread: { losses: re.losses, pick: re.pick },
    confirm: { arm: "VF4", pressureFeltSeconds: re.pick, loss: physicalLossOf(r), newCountLoss: newLoss },
    order: { before, after, changed: canonicalise(before.map((o) => o.id) as unknown as JsonValue) !== canonicalise(after.map((o) => o.id) as unknown as JsonValue), winnerAfter: after[0]?.id ?? "" },
  };
  writeOnce(out, record);
  return { record };
}

// --- R-1 -----------------------------------------------------------------------------------------------------------------------

export interface DistanceDigestsLeague {
  readonly games: number;
  readonly events: number;
  readonly canonicalFold: string;
  readonly byteFold: string;
}

export interface DistanceDigestsResult {
  readonly format: typeof DISTANCE_DIGESTS_FORMAT;
  readonly amendments: string;
  readonly node: string;
  readonly caller: string;
  readonly gamesPerLeague: number;
  readonly dials: DistanceDials;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, DistanceDigestsLeague>> }>>;
}

/** The golden games a league under a tree, folded as R-1 folds them. */
export function distanceDigestsOf(tunables: Tunables, first?: number): Record<string, DistanceDigestsLeague> {
  const leagues: Record<string, DistanceDigestsLeague> = {};
  for (const league of GOLDEN_LEAGUES) {
    const canonical: string[] = [];
    const bytes: string[] = [];
    let events = 0;
    goldenGames(league, (o) => {
      canonical.push(gameDigest(o.events, GOLDEN_STRIP));
      bytes.push(gameBytesDigest(o.events, GOLDEN_STRIP));
      events += o.events.length;
    }, { tunables, callerVersion: STEP1_CALLER, ...(first === undefined ? {} : { first }) });
    leagues[league] = { games: canonical.length, events, canonicalFold: foldDigests(canonical), byteFold: foldDigests(bytes) };
  }
  return leagues;
}

/** R-1: the golden 50 games a league under every arm of the run at the fitted dials, no cache. Two processes must give byte-identical output. */
export function runDistanceDigests(opts: { readonly filedPath: string; readonly amendmentsPath: string; readonly node: string; readonly first?: number; readonly arms?: readonly string[]; readonly log?: (line: string) => void; readonly gate?: DistanceGateState; readonly fits?: DistanceFits }): DistanceDigestsResult {
  const gate = distanceGateRefusal(opts.gate ?? distanceGateState());
  if (gate !== undefined) throw new Error(gate);
  const dials = fittedDials(opts.fits ?? readDistanceFits());
  const pre = preflightStep5b(opts.filedPath, opts.amendmentsPath, DISTANCE_VIEW);
  const arms: Record<string, DistanceDigestsResult["arms"][string]> = {};
  for (const id of opts.arms ?? DISTANCE_RUN_IDS) {
    const a = buildDistanceArm(id, dials, { feel: pre.feel });
    arms[id] = { rules: a.rules, overlayDigest: a.overlayDigest ?? "none", tunablesDigest: a.tunablesDigest, leagues: distanceDigestsOf(a.tunables, opts.first) };
    opts.log?.(`pocket step 5b distance digests: ${id}`);
  }
  return { format: DISTANCE_DIGESTS_FORMAT, amendments: pre.digest, node: opts.node, caller: STEP1_CALLER, gamesPerLeague: opts.first ?? 50, dials, arms };
}

// --- the command ------------------------------------------------------------------------------------------------------------------

/** The `--report` and `--out` that would write over committed records: the first pass's, the fit records, and the pass's own once final. */
export function closedDistanceWrites(args: Pick<Step5bArgs, "report" | "out">, cwd: string, pkgRoot: string = PKG_ROOT, o: { readonly final?: boolean } = {}): readonly string[] {
  const final = o.final ?? STEP5B_DISTANCE_FINAL;
  const own = new Set([STEP5B_FIRST_PASS_FILE, STEP5B_FIRST_PASS_REPORT, DISTANCE_F1_FILE, DISTANCE_F2_FILE, DISTANCE_REFIT_FILE, ...(final ? DISTANCE_RECORDS : [])].map((r) => realOf(join(pkgRoot, r))));
  const mine = (["report", "out"] as const).flatMap((flag) => {
    const value = args[flag];
    return value !== undefined && own.has(realOf(resolve(cwd, value))) ? [`--${flag} ${value}`] : [];
  });
  return [...new Set([...closedStep5bWrites(args, cwd, pkgRoot), ...mine])];
}

/** `pocket --step 5b --distance`. Refused before anything plays by the gate, a write over a committed record, and the preflight. */
export async function distanceCommand(args: Step5bArgs, log: (line: string) => void, gate: DistanceGateState = distanceGateState()): Promise<void> {
  const refusal = distanceGateRefusal(gate);
  if (refusal !== undefined) throw new Error(refusal);
  const closed = closedDistanceWrites(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b (AM-23): ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  log("ADR-089 step 5b (AM-23): the distance pass: the gate is open");
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const amendmentsPath = join(PKG_ROOT, AMENDMENTS_PATH);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 5b distance: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  if (args.digests === true) {
    writeAtomic(args.out!, jsonText(runDistanceDigests({ filedPath, amendmentsPath, node: process.version, log, gate })));
    log(`pocket step 5b distance: wrote the digests to ${args.out!}`);
    return;
  }
  const cacheParent = args.cache ?? join(PKG_ROOT, DISTANCE_CACHE);
  if (args.fit !== undefined) {
    const pre = preflightStep5b(filedPath, amendmentsPath, DISTANCE_VIEW);
    const t = { mobility: thirdsOf(1), step7: step7ThirdsOf(1) };
    const fitOpts: FitOptions = { env, amendments: pre.digest, classify: pre.guard.classify, cacheParent, log, thirdOf: t.mobility, thirds: t.step7 };
    if (args.fit === "F1") {
      const res = runF1(fitOpts);
      log(`pocket step 5b distance F1: fitted cone free base ${String(res.record.fitted.coneFreeBase)} (step ${String(res.record.fitted.step)}, difference ${fix(res.record.fitted.delta)} s${res.record.boundReached === null ? "" : `; BOUND REACHED (${res.record.boundReached})`}); played ${String(res.played)}, cached ${String(res.cached)}; wrote ${DISTANCE_F1_FILE}. Commit it before F2.`);
    } else if (args.refit === true) {
      const winner = gradeWinnerOf(cacheParent, env);
      const res = runRefit({ ...fitOpts, winner });
      log(`pocket step 5b distance F2 re-fit at ${winner}: pick ${String(res.record.reread.pick)}, order ${res.record.order.changed ? "CHANGED" : "unchanged"} (winner after: ${res.record.order.winnerAfter}); wrote ${DISTANCE_REFIT_FILE}`);
    } else {
      const res = runF2(fitOpts);
      log(`pocket step 5b distance F2: fitted felt horizon ${String(res.record.fitted.pressureFeltSeconds)} s (${res.record.fitted.by}); played ${String(res.played)}, cached ${String(res.cached)}; wrote ${DISTANCE_F2_FILE}. Commit it before the grid.`);
    }
    return;
  }
  const result = runDistance({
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
  log(`pocket step 5b distance: played ${String(result.played.length)}, cached ${String(result.cached.length)}, remaining ${String(result.remaining.length)}`);
  if (result.grade !== undefined) {
    for (const l of result.grade.lines) log(`  ${l}`);
    if (result.grade.faults.length > 0) log(`pocket step 5b distance: FAULTS (a build fault stops here, nothing committed): ${result.grade.faults.join("; ")}`);
    for (const w of result.wrote) log(`pocket step 5b distance: wrote ${w}`);
  }
}

/** The grid's winner from the cache (for `--refit`): the pick of `gradeDistance` over the cached grid on both sets. */
export function gradeWinnerOf(cacheParent: string, env: Step1Env): string {
  const cacheDir = distanceCacheDir(cacheParent, env);
  const records = new Map<string, BySet>();
  for (const id of DISTANCE_GRID_IDS) for (const s of SEED_SETS) {
    const path = armFileOf(cacheDir, id as ArmId, s);
    if (!existsSync(path)) throw new Error(`ADR-089 step 5b (AM-23): --refit reads the grid's pick; ${id}.set${String(s)} is not in the cache (${path})`);
    records.set(id, { ...(records.get(id) ?? {}), [s]: readDistanceRecord(path) });
  }
  const pick = pickOf(DISTANCE_GRID_IDS.map((id) => rowOf(id, Number(id.slice(1)), records)).filter((x): x is DistanceRow => x !== undefined));
  if (pick?.winner === undefined) throw new Error("ADR-089 step 5b (AM-23): the grid has no scorable winner");
  return pick.winner;
}

export { CONE_START, PLACES_PRESSURE_START, DEPTH_TIMES, MOVE_DISTANCE_BINS, filedDigest };
