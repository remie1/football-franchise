/**
 * `pnpm --filter @ff/calibration pocket -- --step 0 [--write-filed reports/adr-089-step0.filed.json] [--out <file.json>]`
 *
 * ADR-089 step 0's measurements, M1 to M9 (plan §6, §6.2), and S3's pocket report rows (§6.4), on
 * the corpora of `corpus.ts`, engine-free (every M reads today's stream; no engine arm runs):
 *
 *  - flat and gen, seed set 1, unmirrored: every fold (M1, M2's four arms, M3 and the report rows,
 *    M4, M5's counts, M6, M7, M8, M9);
 *  - flat and gen, seed set 2, unmirrored: M1, M5's counts and M9 (the rows filed on both sets);
 *  - flat and gen, both seed sets, mirrored (`mirror: true`, C1's seam): M5's counts only.
 *
 * M3's real side is play-by-play 2022-24 from the data cache (`data-cache/`, the package folder's,
 * as every calibration command reads it); without it the real side is reported as unavailable.
 *
 * `--write-filed <path>` loads the step-0 filing (S4's `reports/adr-089-step0.filed.json`) through
 * `filed.ts`, refuses a file that is missing or invalid BEFORE anything is played, and fills ONLY
 * its pending `M.<id>` markers (each with its own M table, keyed by `constructs.ts`'s M ids) and its
 * pending `m1Bound.*` markers (M1 on gen seed set 1: E, SD, B1, H, the dropbacks and the two margin
 * classes). Every other pending marker (a base row's value, a band clause's bound) is left for C3
 * and listed. A filed value is never overwritten (`fillPending` refuses). `--out <path>` writes the
 * whole result as JSON. Paths resolve from the working directory, the package folder when pnpm runs
 * the script (as `injuries/main.ts` resolves its `--out`).
 *
 * Steps 0, 1, 2, 3 and 4 are parsed here (steps 5a, 5b, 6 and 7 by their own parsers, below): any
 * other `--step` is refused, as is a second `--step`, any flag this command does not know and any flag
 * of another step. `--step 1` (its flags parsed here, `Step1Args`) runs
 * `step1.ts`'s `step1Command`, loaded only then; `--step 2` (`Step2Args`) runs `step2.ts`'s
 * `step2Command`, loaded only then, and its `--arms` takes step 2's run list only; `--step 3`
 * (`Step3Args`) runs `step3.ts`'s `step3Command`, loaded only then, its `--arms` takes step 3's run
 * list less any arm whose petition is not in contracts (`armRefusal`; none since P17, E4b), and its
 * `--part1` runs part 1's build check alone; `--step 4` (`Step4Args`) runs `step4.ts`'s
 * `step4Command`, loaded only then, its `--arms` takes step 4's run list less any arm refused until
 * its petitions are in contracts (none since P6, P7 and P8 are, `armRefusal`), and its
 * `--part1` runs step 4's build checks alone. `--step 5b` is the relocated 5b (`Step5bArgs`, `parseStep5bArgs`; AM-22): its
 * harness (`step5b.ts`) is loaded only then, it takes no `--after-owner`, and the gate refuses it until the engine lifts the
 * refusal of step 7's sight and feel on shape L (`STEP7_ON_L_BUILT`). This module only exports; the script's entry is `main.ts`, which calls `pocketCommand` and does
 * nothing else (review finding CT-N6, as `export/main.ts` runs `export/cli.ts`), so importing this
 * module never runs the command.
 *
 * C3 (plan §7.3 items 1 and 5). The seed-set-1 passes also fold S2's accumulator (one game at a
 * time, merged exactly as `runBatch`'s in-process executor merges them) and the guard's class-by-bin
 * counts, so the command (a) fills the filing's remaining markers through `fillC3`: every new row's
 * base value on both leagues (`base.rows.*`) and the twelve clause edges an M table sets (the B1
 * edges, M2's S share, M9's tolerance; `C3_CLAUSE_RULES`), and (b) prints S4's step report
 * (`report.ts`) for the base arm, every row on both leagues. `--out` carries both.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { DEFAULT_CACHE_DIR, fsCacheStore } from "../ingest/cache.js";
import { TUNING_SEASONS } from "../ingest/seasons.js";
import { positionsFromSnapshot } from "../knownTruth/pocketChannelShares.js";
import type { LeagueProvenance } from "../league/provenance.js";
import { emptyAccumulator, foldGame, mergeAccumulators, RELEASE_BINS, releaseBinOf, type SimAccumulator } from "../metrics/collect.js";
import "../metrics/index.js";
import { openRealForTuning, type TuningRealInput } from "../metrics/realInput.js";
import { getMetric } from "../metrics/registry.js";
import { isInapplicable, pointEstimate, type MetricOutcome } from "../metrics/types.js";
import { DISTANCE_RUN_IDS, TUNE_GRID_IDS } from "./distanceArms.js";
import { armRefusal, isRunIdOf, STEP5B_PASS1_IDS, STEP5B_PASS2_IDS, type ArmId, type ArmStep } from "./arms.js";
import { BASE_ROW_IDS, FILED_PATH } from "./bands.js";
import { constructById, M_IDS, NOBODY_OPEN_CLASSES, THROW_CLASSES, type MId, type ThrowClass } from "./constructs.js";
import { ARM_S } from "./m2ForcingSource.js";
import { renderStepReport, type ArmReport, type ClassIntRows, type IntGuardRows, type ReportRow, type StepReportInput } from "./report.js";
import { dropbacksOf, isAimed, throwClassOf, type ThrowClassifier } from "./throwClass.js";
import { flatBaseline, genSeason, type CorpusVisitor, type SeedSet } from "./corpus.js";
import { fillPending, loadFiled, pendingPaths, saveFiled, type FiledFile, type JsonValue } from "./filed.js";
import { emptyM1Fold, foldM1Game, m1Result, type M1Fold, type M1Result } from "./m1PushWindow.js";
import { emptyM2Fold, foldM2Game, M2_ARMS, M2_FAR_SECONDS, m2Summary, type M2Fold } from "./m2ForcingSource.js";
import { D34_BAND, loadRealSackerMix, m3Summary, REAL_SACKER_SEASONS, sharesPct, type RealSackerMix } from "./m3SackerMix.js";
import { emptyM4Fold, foldM4Game, m4Summary, type M4Fold } from "./m4AlarmMix.js";
import { m5Compare, m5GameOf, type M5Game, type M5Run } from "./m5Mirror.js";
import { emptyM6Fold, foldM6Game, m6Summary, type M6Fold } from "./m6Contact.js";
import { emptyM7Fold, foldM7Game, m7Summary, type M7Fold } from "./m7Sight.js";
import { emptyM8Fold, foldM8Game, m8Summary, type M8Fold } from "./m8FreeRunClock.js";
import { m9GameOf, m9Table, type M9Game } from "./m9Situation.js";
import { emptyRowsFold, foldRowsGame, pocketRows, type RowsFold } from "./rows.js";
import { LEGACY_RULES, refuseShapeS, rulesTunables } from "./rules.js";

// --- the arguments -------------------------------------------------------------------------------

export interface PocketArgs {
  readonly step: 0;
  /** Absolute. */
  readonly writeFiled?: string;
  /** Absolute. */
  readonly out?: string;
}

/** Step 1's arguments (`step1.ts`; plan §7.2 item 9). Paths are absolute. */
export interface Step1Args {
  readonly step: 1;
  /** The arms to play, in the order given (`arms.ts`'s ids). Default every arm. */
  readonly arms?: readonly ArmId[];
  /** `--shard i/n`: every n-th arm of the list from the i-th, 1 <= i <= n. */
  readonly shard?: { readonly index: number; readonly count: number };
  /** The cache's parent directory; the source fingerprint is appended. */
  readonly cache?: string;
  /** S-1: only the golden 50 a league under A1 to A4, written to `--out`. */
  readonly digests?: true;
  /** Re-play the named arms on this seed set (the guard-breach rule). */
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
}

/**
 * Step 2's arguments (`step2.ts`; ADR-089 step 2's plan §4.6). Paths are absolute. `--arms` takes
 * step 2's run list only (`STEP2_RUN_IDS`: the bases A0, A14, A1, A5, A11 and the graded B1 to B7).
 */
export interface Step2Args {
  readonly step: 2;
  /** The arms to play, in the order given. Default every arm of `STEP2_RUN_IDS`. */
  readonly arms?: readonly ArmId[];
  /** `--shard i/n`: every n-th (arm, seed set) target of the run from the i-th, 1 <= i <= n. */
  readonly shard?: { readonly index: number; readonly count: number };
  /** The cache's parent directory; the source fingerprint is appended. */
  readonly cache?: string;
  /** Q-3: the bases' golden folds against S-9's pins and the base pins, written to `--out`. */
  readonly digests?: true;
  /** Only M2's section (A1's stream, plus the arms named), printed. */
  readonly m2?: true;
  /** Play (and report) this seed set only; the clauses are then reported, not graded. */
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
}

/**
 * Step 3's arguments (`step3.ts`; ADR-089 step 3's plan §2.10). Paths are absolute. `--arms` takes
 * step 3's run list (`STEP3_RUN_IDS`: the re-played bases A0, A14, A1, A11, B3, B6, B5 and C1 to C16)
 * less any arm refused until its petition is in contracts (`armRefusal`; none since P17, E4b).
 */
export interface Step3Args {
  readonly step: 3;
  /** The arms to play, in the order given. Default every playable arm of `STEP3_RUN_IDS`. */
  readonly arms?: readonly ArmId[];
  /** `--shard i/n`: every n-th (arm, seed set) target of the run from the i-th, 1 <= i <= n. */
  readonly shard?: { readonly index: number; readonly count: number };
  /** The cache's parent directory; the source fingerprint is appended. */
  readonly cache?: string;
  /** R-1: the golden 50 a league under every playable C arm, A1, A5, A11 and B1 to B7, written to `--out`. */
  readonly digests?: true;
  /** Part 1, the touched men's check, the monotone check and the mirror only (the asked arms, default every playable C arm), printed. */
  readonly part1?: true;
  /** Play (and report) this seed set only; the clauses are then reported, not graded. */
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
}

/**
 * Step 4's arguments (`step4.ts`; ADR-089 step 4's plan §5, §8). Paths are absolute. `--arms` takes
 * step 4's run list (`STEP4_RUN_IDS`: the re-played bases A0, A14, A1, A11, C1, C2, C14 and D1 to
 * D17) less any arm refused until its petitions are in contracts (`armRefusal`: every D arm while
 * P6, P7 or P8 is not).
 */
export interface Step4Args {
  readonly step: 4;
  /** The arms to play, in the order given. Default every playable arm of `STEP4_RUN_IDS`. */
  readonly arms?: readonly ArmId[];
  /** `--shard i/n`: every n-th (arm, seed set) target of the run from the i-th, 1 <= i <= n. */
  readonly shard?: { readonly index: number; readonly count: number };
  /** The cache's parent directory; the source fingerprint is appended. */
  readonly cache?: string;
  /** R-1: the golden 50 a league under D1 to D17 and the re-played bases, written to `--out`. */
  readonly digests?: true;
  /** Step 4's build checks only (R-3: C-1 on every s4 arm, T_L on D17, the bases' replay), printed. */
  readonly part1?: true;
  /** Step 4's probes only (`step4Probes.ts`: the release probe and the rating probes, AM-7 items 13 and 14); takes --shard, --cache, --report and --out. */
  readonly probes?: true;
  /** Play (and report) this seed set only; the clauses are then reported, not graded. */
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
}

/**
 * Step 5's arguments (`step5.ts`; ADR-089 step-5 plan §8). Paths are absolute. `--step 5a` plays E0 to
 * E10 on the clean bench (or, with `--fit`, the 5a fit's 19 runs); `--step 5b` plays D1 and the grid
 * (then F0, G1 and G2), with `--reselect --from <records>` (R-7) and `--digests --out <file>` (R-1).
 * `--fit-replay` and `--fresh-base` are the second processes the operator runs in another shell when
 * the harness prints them (the fit's fresh replay, R-6; E0's second fresh play, S-7: library code
 * never starts a process); `--gen-through-week` shortens their corpus and the fit's, for smokes.
 */
export interface Step5Args {
  readonly step: "5a" | "5b";
  readonly arms?: readonly ArmId[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cache?: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  /** 5a: the fit (AM-9 item 9). */
  readonly fit?: true;
  /** 5a, hidden: the fit's fresh replay of these offsets. */
  readonly fitReplay?: readonly number[];
  /** 5a, hidden: E0's second fresh play on this seed set. */
  readonly freshBase?: SeedSet;
  /** Smokes only: stop the generated season after this week. */
  readonly genThroughWeek?: number;
  /** 5b: the owner's word to go on after a 5a breach or graded miss (the gate, plan §9 item 10). */
  readonly afterOwner?: string;
  /** 5b: R-1. */
  readonly digests?: true;
  /** 5b: R-7 on the records file `from`. */
  readonly reselect?: true;
  readonly from?: string;
  /** 5b R-7 (a): the first pass's records, whose bin counts the fresh pass's must equal. */
  readonly firstPass?: string;
}

const STEP5A_USAGE =
  "pocket -- --step 5a [--arms E0,E2] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], or pocket -- --step 5a --fit [--shard i/n] [--cache <dir>] --out <file.json>";
const STEP5B_USAGE =
  "pocket -- --step 5b [--arms D1,F5] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--after-owner <ts>] [--report <file.md>] [--out <file.json>], pocket -- --step 5b --reselect --from <file.json> [--first-pass <file.json>], or pocket -- --step 5b --digests --out <file.json>";

/** `--step 5` names no step: step 5 is two halves. */
export const STEP5_SPLIT_REFUSAL = "ADR-089: step 5 is two halves, run apart: --step 5a (his count, the drop floor and the clean-pocket checklist on the clean bench; --fit for the 5a fit) or --step 5b (the block clock's grid on the league); --step 5 is neither";

/** Reads `--step 5a` and `--step 5b`'s arguments; throws `SyntaxError` on any flag of another step or half. */
export function parseStep5Args(half: "5a" | "5b", argv: readonly string[], cwd: string = process.cwd()): Step5Args {
  const usage = half === "5a" ? STEP5A_USAGE : STEP5B_USAGE;
  const seen: string[] = [];
  let arms: ArmId[] | undefined;
  let shard: { index: number; count: number } | undefined;
  let cache: string | undefined;
  let seedSet: SeedSet | undefined;
  let report: string | undefined;
  let out: string | undefined;
  let fitReplay: number[] | undefined;
  let freshBase: SeedSet | undefined;
  let genThroughWeek: number | undefined;
  let afterOwner: string | undefined;
  let from: string | undefined;
  let firstPass: string | undefined;
  const only5a = new Set(["--fit", "--fit-replay", "--fresh-base"]);
  const only5b = new Set(["--after-owner", "--digests", "--reselect", "--from", "--first-pass"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    const value = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      i += 1;
      return v;
    };
    if (arg === "--") continue;
    if (half === "5a" && only5b.has(arg)) throw new SyntaxError(`${arg}: step 5b's flag, not step 5a's (${usage})`);
    if (half === "5b" && only5a.has(arg)) throw new SyntaxError(`${arg}: step 5a's flag, not step 5b's (${usage})`);
    if (arg !== "--step") seen.push(arg);
    switch (arg) {
      case "--step":
        if (argv.indexOf("--step") !== i) throw new SyntaxError("--step is given twice");
        value();
        break;
      case "--arms": {
        const list = value().split(",").map((a) => a.trim());
        if (list.includes("")) throw new SyntaxError(`--arms: an empty arm is not an arm (${list.join(",")})`);
        if (new Set(list).size !== list.length) throw new SyntaxError(`--arms names an arm twice: ${list.join(",")}`);
        for (const a of list) if (!isRunIdOf(half, a)) throw new SyntaxError(`--arms: ${a} is not an arm (${ARMS_NAMED[half]})`);
        arms = list as ArmId[];
        break;
      }
      case "--shard": {
        const v = value();
        const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(v);
        if (m === null || Number(m[1]) > Number(m[2])) throw new SyntaxError(`--shard takes i/n with 1 <= i <= n; ${v} is not`);
        shard = { index: Number(m[1]), count: Number(m[2]) };
        break;
      }
      case "--cache":
        cache = resolve(cwd, value());
        break;
      case "--seed-set":
      case "--fresh-base": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`${arg} takes 1 or 2; ${v} is not`);
        if (arg === "--seed-set") seedSet = v === "1" ? 1 : 2;
        else freshBase = v === "1" ? 1 : 2;
        break;
      }
      case "--report":
        report = resolve(cwd, value());
        break;
      case "--out":
        out = resolve(cwd, value());
        break;
      case "--fit":
      case "--digests":
      case "--reselect":
        break;
      case "--fit-replay": {
        const v = value();
        const items = v.split(",");
        const xs = items.map(Number);
        if (items.some((x) => x.trim() === "") || xs.length > 3 || xs.some((x) => !Number.isFinite(x))) throw new SyntaxError(`--fit-replay takes one to three offsets, comma-separated; ${v} is not`);
        if (new Set(xs).size !== xs.length) throw new SyntaxError(`--fit-replay names an offset twice: ${v}`);
        fitReplay = xs;
        break;
      }
      case "--gen-through-week": {
        const v = value();
        if (!/^[1-9][0-9]*$/.test(v)) throw new SyntaxError(`--gen-through-week takes a week number; ${v} is not`);
        genThroughWeek = Number(v);
        break;
      }
      case "--after-owner":
        afterOwner = value();
        if (!AFTER_OWNER_FORM.test(afterOwner)) throw new SyntaxError(`--after-owner takes the time of the owner's word, ISO 8601 UTC (for example 2026-11-08T14:30Z); ${afterOwner} is not`);
        break;
      case "--from":
        from = resolve(cwd, value());
        break;
      case "--first-pass":
        firstPass = resolve(cwd, value());
        break;
      default:
        throw new SyntaxError(`unknown argument ${arg} (${usage})`);
    }
  }
  const mode = ["--fit", "--fit-replay", "--fresh-base", "--digests", "--reselect"].filter((f) => seen.includes(f));
  if (mode.length > 1) throw new SyntaxError(`${mode.join(" and ")} are separate runs (${usage})`);
  const allowed = (m: string, ok: readonly string[], what: string): void => {
    const others = [...new Set(seen.filter((f) => f !== m && !ok.includes(f)))];
    if (others.length > 0) throw new SyntaxError(`${m} ${what}; it takes ${ok.length === 0 ? "nothing else" : ok.join(", ")} (not ${others.join(", ")})`);
  };
  if (genThroughWeek !== undefined && !["--fit", "--fit-replay", "--fresh-base"].some((f) => seen.includes(f)) && seen.includes("--digests")) throw new SyntaxError("--gen-through-week shortens a 5a corpus, not --digests");
  if (mode[0] === "--fit") {
    allowed("--fit", ["--shard", "--cache", "--out", "--gen-through-week"], "plays the 5a fit's 19 runs and writes its record once");
    return { step: half, fit: true, ...(shard === undefined ? {} : { shard }), ...(cache === undefined ? {} : { cache }), ...(out === undefined ? {} : { out }), ...(genThroughWeek === undefined ? {} : { genThroughWeek }) };
  }
  if (mode[0] === "--fit-replay" || mode[0] === "--fresh-base") {
    allowed(mode[0], ["--out", "--gen-through-week"], "is a fresh second process the harness asks for");
    if (out === undefined) throw new SyntaxError(`${mode[0]} writes to --out <file>`);
    return { step: half, out, ...(fitReplay === undefined ? {} : { fitReplay }), ...(freshBase === undefined ? {} : { freshBase }), ...(genThroughWeek === undefined ? {} : { genThroughWeek }) };
  }
  if (mode[0] === "--digests") {
    allowed("--digests", ["--out"], "plays only the golden 50 a league under the step-5 arms (R-1)");
    if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
    return { step: half, digests: true, out };
  }
  if (mode[0] === "--reselect") {
    allowed("--reselect", ["--from", "--first-pass"], "recomputes the selection from the filed words (R-7)");
    if (from === undefined) throw new SyntaxError("--reselect reads the 5b records: --from <file.json>");
    return { step: half, reselect: true, from, ...(firstPass === undefined ? {} : { firstPass }) };
  }
  if (from !== undefined) throw new SyntaxError("--from goes with --reselect");
  if (firstPass !== undefined) throw new SyntaxError("--first-pass goes with --reselect");
  if (genThroughWeek !== undefined) throw new SyntaxError("--gen-through-week goes with --fit, --fit-replay or --fresh-base");
  return {
    step: half,
    ...(arms === undefined ? {} : { arms }),
    ...(shard === undefined ? {} : { shard }),
    ...(cache === undefined ? {} : { cache }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(report === undefined ? {} : { report }),
    ...(out === undefined ? {} : { out }),
    ...(afterOwner === undefined ? {} : { afterOwner }),
  };
}

/**
 * Step 6's arguments (`step6.ts`; ADR-089 step-6 plan §3.1 item 5, §9). Paths are absolute. `--arms`
 * takes step 6's run list (`STEP6_RUN_IDS`: D1, F5, E9 and the step-6 arms); `--fresh-base <set>
 * --out <file>` is F5's second fresh play, the second process the operator runs when the harness
 * prints it; `--digests --out <file>` is R-1. Step 6 takes no `--after-owner`: its gate reads the
 * owner's words on the 5a miss from the amendments file (AM-11 `rule.gate.step6`, plan §10.3 item 2).
 * In this build the gate is open (`pocket-1.s6` is recorded since step 6's bundle-record commit), so
 * each run plays once the gate and the preflight pass.
 */
export interface Step6Args {
  readonly step: 6;
  readonly arms?: readonly ArmId[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cache?: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  /** F5's second fresh play on this seed set (S-7', plan §7.2). */
  readonly freshBase?: SeedSet;
  /** R-1 (plan §8.2). */
  readonly digests?: true;
}

const STEP6_USAGE =
  "pocket -- --step 6 [--arms H0,F5] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "pocket -- --step 6 --fresh-base 1|2 --out <file.json>, or pocket -- --step 6 --digests --out <file.json>";

/** Why step 6 takes no `--after-owner` (plan §10.3 item 2). */
export const STEP6_AFTER_OWNER_REFUSAL =
  "--after-owner: step 6 takes no --after-owner; its gate reads the owner's words on the 5a miss from the amendments file (AM-11's rule.gate.step6), not a flag (ADR-089 step 6, plan §10.3)";

/** Reads `--step 6`'s arguments (plan §9); throws `SyntaxError` on any flag of another step. */
export function parseStep6Args(argv: readonly string[], cwd: string = process.cwd()): Step6Args {
  const seen: string[] = [];
  let arms: ArmId[] | undefined;
  let shard: { index: number; count: number } | undefined;
  let cache: string | undefined;
  let seedSet: SeedSet | undefined;
  let report: string | undefined;
  let out: string | undefined;
  let freshBase: SeedSet | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    const value = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      i += 1;
      return v;
    };
    if (arg === "--") continue;
    if (arg === "--after-owner") throw new SyntaxError(STEP6_AFTER_OWNER_REFUSAL);
    if (arg !== "--step") seen.push(arg);
    switch (arg) {
      case "--step":
        if (argv.indexOf("--step") !== i) throw new SyntaxError("--step is given twice");
        value();
        break;
      case "--arms": {
        const list = value().split(",").map((a) => a.trim());
        if (list.includes("")) throw new SyntaxError(`--arms: an empty arm is not an arm (${list.join(",")})`);
        if (new Set(list).size !== list.length) throw new SyntaxError(`--arms names an arm twice: ${list.join(",")}`);
        for (const a of list) if (!isRunIdOf(6, a)) throw new SyntaxError(`--arms: ${a} is not an arm (${ARMS_NAMED[6]})`);
        arms = list as ArmId[];
        break;
      }
      case "--shard": {
        const v = value();
        const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(v);
        if (m === null || Number(m[1]) > Number(m[2])) throw new SyntaxError(`--shard takes i/n with 1 <= i <= n; ${v} is not`);
        shard = { index: Number(m[1]), count: Number(m[2]) };
        break;
      }
      case "--cache":
        cache = resolve(cwd, value());
        break;
      case "--seed-set":
      case "--fresh-base": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`${arg} takes 1 or 2; ${v} is not`);
        if (arg === "--seed-set") seedSet = v === "1" ? 1 : 2;
        else freshBase = v === "1" ? 1 : 2;
        break;
      }
      case "--report":
        report = resolve(cwd, value());
        break;
      case "--out":
        out = resolve(cwd, value());
        break;
      case "--digests":
        break;
      default:
        throw new SyntaxError(`unknown argument ${arg} (${STEP6_USAGE})`);
    }
  }
  const mode = ["--fresh-base", "--digests"].filter((f) => seen.includes(f));
  if (mode.length > 1) throw new SyntaxError(`${mode.join(" and ")} are separate runs (${STEP6_USAGE})`);
  const allowed = (m: string, ok: readonly string[], what: string): void => {
    const others = [...new Set(seen.filter((f) => f !== m && !ok.includes(f)))];
    if (others.length > 0) throw new SyntaxError(`${m} ${what}; it takes ${ok.join(", ")} (not ${others.join(", ")})`);
  };
  if (mode[0] === "--fresh-base") {
    allowed("--fresh-base", ["--out"], "is F5's second fresh play, the second process the harness asks for");
    if (out === undefined) throw new SyntaxError("--fresh-base writes to --out <file>");
    return { step: 6, freshBase: freshBase!, out };
  }
  if (mode[0] === "--digests") {
    allowed("--digests", ["--out"], "plays only the golden 50 a league under the step-6 arms (R-1)");
    if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
    return { step: 6, digests: true, out };
  }
  return {
    step: 6,
    ...(arms === undefined ? {} : { arms }),
    ...(shard === undefined ? {} : { shard }),
    ...(cache === undefined ? {} : { cache }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(report === undefined ? {} : { report }),
    ...(out === undefined ? {} : { out }),
  };
}

/**
 * Step 7's arguments (`step7.ts`; ADR-089 step-7 plan §3.1 item 3, §9). Paths are absolute. `--arms`
 * takes step 7's run list (`STEP7_RUN_IDS`: H0 and the step-7 arms; the second grading's ids play
 * inside the relocated 5b's command, plan §9 and §13.2); `--digests --out <file>` is R-1. Step 7
 * takes no `--after-owner`: its gate reads the owner's Go on from the amendments file (AM-15's
 * `rule.gate.step7`, plan §10.3 item 2). The two measuring flags of plan §9 (`--look-target` and
 * `--hemmed-share`) each take `--out` and may take `--seed-set`; they are refused before the lift
 * (`step7MeasureRefusal`). In this build the gate is shut, so a parsed run plays nothing:
 * `step7Command` refuses, naming every condition the gate still waits for.
 */
export interface Step7Args {
  readonly step: 7;
  readonly arms?: readonly ArmId[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cache?: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  /** R-1 (plan §8.2). */
  readonly digests?: true;
  /** `--look-target` (plan §9): AM-4's M7 on H0's streams, the look target and J10's one-roll target; refused before the lift. */
  readonly lookTarget?: true;
  /** `--hemmed-share` (plan §9): H0's hemmed-in ticks with no route at its break; refused before the lift. */
  readonly hemmedShare?: true;
}

const STEP7_USAGE =
  "pocket -- --step 7 [--arms H0,J1] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "or pocket -- --step 7 --digests --out <file.json>, " +
  "or pocket -- --step 7 --look-target|--hemmed-share --out <file.json> [--seed-set 1|2]";

/** Why step 7 takes no `--after-owner` (plan §10.3 item 2). */
export const STEP7_AFTER_OWNER_REFUSAL =
  "--after-owner: step 7 takes no --after-owner; its gate reads the owner's Go on from the amendments file (AM-15's rule.gate.step7), not a flag (ADR-089 step 7, plan §10.3)";

/** Reads `--step 7`'s arguments (plan §9); throws `SyntaxError` on any flag of another step, and on a second `--step`. */
export function parseStep7Args(argv: readonly string[], cwd: string = process.cwd()): Step7Args {
  const seen: string[] = [];
  let arms: ArmId[] | undefined;
  let shard: { index: number; count: number } | undefined;
  let cache: string | undefined;
  let seedSet: SeedSet | undefined;
  let report: string | undefined;
  let out: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    const value = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      i += 1;
      return v;
    };
    if (arg === "--") continue;
    if (arg === "--after-owner") throw new SyntaxError(STEP7_AFTER_OWNER_REFUSAL);
    if (arg !== "--step") seen.push(arg);
    switch (arg) {
      case "--step":
        if (argv.indexOf("--step") !== i) throw new SyntaxError("--step is given twice");
        value();
        break;
      case "--arms": {
        const list = value().split(",").map((a) => a.trim());
        if (list.includes("")) throw new SyntaxError(`--arms: an empty arm is not an arm (${list.join(",")})`);
        if (new Set(list).size !== list.length) throw new SyntaxError(`--arms names an arm twice: ${list.join(",")}`);
        for (const a of list) if (!isRunIdOf(7, a)) throw new SyntaxError(`--arms: ${a} is not an arm (${ARMS_NAMED[7]})`);
        arms = list as ArmId[];
        break;
      }
      case "--shard": {
        const v = value();
        const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(v);
        if (m === null || Number(m[1]) > Number(m[2])) throw new SyntaxError(`--shard takes i/n with 1 <= i <= n; ${v} is not`);
        shard = { index: Number(m[1]), count: Number(m[2]) };
        break;
      }
      case "--cache":
        cache = resolve(cwd, value());
        break;
      case "--seed-set": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`--seed-set takes 1 or 2; ${v} is not`);
        seedSet = v === "1" ? 1 : 2;
        break;
      }
      case "--report":
        report = resolve(cwd, value());
        break;
      case "--out":
        out = resolve(cwd, value());
        break;
      case "--digests":
      case "--look-target":
      case "--hemmed-share":
        break;
      default:
        throw new SyntaxError(`unknown argument ${arg} (${STEP7_USAGE})`);
    }
  }
  if (seen.includes("--digests")) {
    const others = [...new Set(seen.filter((f) => f !== "--digests" && f !== "--out"))];
    if (others.length > 0) throw new SyntaxError(`--digests plays only the golden 50 a league under the step-7 arms (R-1); it takes --out (not ${others.join(", ")})`);
    if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
    return { step: 7, digests: true, out };
  }
  for (const flag of ["--look-target", "--hemmed-share"] as const) {
    if (!seen.includes(flag)) continue;
    if (seen.includes("--look-target") && seen.includes("--hemmed-share")) throw new SyntaxError("--look-target and --hemmed-share are two commands; give one");
    const others = [...new Set(seen.filter((f) => f !== flag && f !== "--out" && f !== "--seed-set"))];
    if (others.length > 0) throw new SyntaxError(`${flag} measures H0's streams only (plan §9); it takes --out and --seed-set (not ${others.join(", ")})`);
    if (out === undefined) throw new SyntaxError(`${flag} writes its measurement to --out <file>`);
    return { step: 7, ...(flag === "--look-target" ? { lookTarget: true as const } : { hemmedShare: true as const }), ...(seedSet === undefined ? {} : { seedSet }), out };
  }
  return {
    step: 7,
    ...(arms === undefined ? {} : { arms }),
    ...(shard === undefined ? {} : { shard }),
    ...(cache === undefined ? {} : { cache }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(report === undefined ? {} : { report }),
    ...(out === undefined ? {} : { out }),
  };
}

/**
 * The relocated 5b's arguments (`step5b.ts`; the relocated 5b's plan §2.2 C10). Paths are absolute. `--arms` takes pass 1's ids
 * (N1 to N14 and JF) or, with `--pass 2`, pass 2's; `--fresh-base F0|H0W --seed-set n --out <file>` is a base's second fresh
 * process (AM-19 `freshBases`), `--reselect --from <file> --first-pass <file>` is the twin tool (R-9) and `--digests --out <file>` is R-1.
 * 5b takes no `--after-owner`: its gate reads the owner's tap from AM-22 by its time (`STEP5B_AFTER_OWNER_REFUSAL`).
 */
export interface Step5bArgs {
  readonly step: "5b";
  readonly pass?: 1 | 2;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cache?: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  readonly digests?: true;
  readonly reselect?: true;
  readonly from?: string;
  readonly firstPass?: string;
  readonly freshBase?: "F0" | "H0W";
  /** ADR-089 AM-23: the distance pass (`--distance`), its fits (`--fit F1|F2`) and F2's re-fit at the winner (`--refit`). */
  readonly distance?: true;
  readonly fit?: "F0" | "F1" | "F2";
  readonly refit?: true;
  /** ADR-089 AM-24: the tune round (`--tune`), its fits `--fit F0|F2`. */
  readonly tune?: true;
}

const STEP5B_RELOCATED_USAGE =
  "pocket -- --step 5b [--pass 1] [--shard i/n] [--arms N1,N9,JF] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "pocket -- --step 5b --pass 2 [--shard i/n] [--arms T6,H0W] [--seed-set 1|2] (the second pass's plays, AM-25), " +
  "pocket -- --step 5b [--pass 2] --fresh-base F0|H0W --seed-set 1|2 --out <file.json>, " +
  "pocket -- --step 5b --reselect --from <file.json> --first-pass <file.json>, pocket -- --step 5b --digests --out <file.json>, " +
  "pocket -- --step 5b --pass 2 --digests --out <file.json> (AM-25), " +
  "pocket -- --step 5b --distance ... (AM-23), or pocket -- --step 5b --tune ... (AM-24)";

/** Why 5b takes no `--after-owner` (plan §2.3 O6). */
export const STEP5B_AFTER_OWNER_REFUSAL =
  "--after-owner: the relocated 5b takes no --after-owner; its gate reads the owner's tap of 2026-12-18T02:58:57Z from the amendments file (AM-22's rule.gate.5b), not a flag (ADR-089 step 5b, plan §2.2 C8)";

/** Reads `--step 5b`'s arguments; throws `SyntaxError` on any flag of another step, and on a second `--step`. */
export function parseStep5bArgs(argv: readonly string[], cwd: string = process.cwd()): Step5bArgs {
  const seen: string[] = [];
  let pass: 1 | 2 | undefined;
  let arms: string[] | undefined;
  let shard: { index: number; count: number } | undefined;
  let cache: string | undefined;
  let seedSet: SeedSet | undefined;
  let report: string | undefined;
  let out: string | undefined;
  let from: string | undefined;
  let firstPass: string | undefined;
  let freshBase: "F0" | "H0W" | undefined;
  let fit: "F0" | "F1" | "F2" | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    const value = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      i += 1;
      return v;
    };
    if (arg === "--") continue;
    if (arg === "--after-owner") throw new SyntaxError(STEP5B_AFTER_OWNER_REFUSAL);
    if (arg !== "--step") seen.push(arg);
    switch (arg) {
      case "--step":
        if (argv.indexOf("--step") !== i) throw new SyntaxError("--step is given twice");
        value();
        break;
      case "--pass": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`--pass takes 1 or 2; ${v} is not`);
        pass = v === "1" ? 1 : 2;
        break;
      }
      case "--arms": {
        const list = value().split(",").map((a) => a.trim());
        if (list.includes("")) throw new SyntaxError(`--arms: an empty arm is not an arm (${list.join(",")})`);
        if (new Set(list).size !== list.length) throw new SyntaxError(`--arms names an arm twice: ${list.join(",")}`);
        arms = list;
        break;
      }
      case "--shard": {
        const v = value();
        const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(v);
        if (m === null || Number(m[1]) > Number(m[2])) throw new SyntaxError(`--shard takes i/n with 1 <= i <= n; ${v} is not`);
        shard = { index: Number(m[1]), count: Number(m[2]) };
        break;
      }
      case "--cache":
        cache = resolve(cwd, value());
        break;
      case "--seed-set": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`--seed-set takes 1 or 2; ${v} is not`);
        seedSet = v === "1" ? 1 : 2;
        break;
      }
      case "--report":
        report = resolve(cwd, value());
        break;
      case "--out":
        out = resolve(cwd, value());
        break;
      case "--from":
        from = resolve(cwd, value());
        break;
      case "--first-pass":
        firstPass = resolve(cwd, value());
        break;
      case "--fresh-base": {
        const v = value();
        if (v !== "F0" && v !== "H0W") throw new SyntaxError(`--fresh-base takes F0 or H0W (AM-19 freshBases); ${v} is not`);
        freshBase = v;
        break;
      }
      case "--fit": {
        const v = value();
        if (v !== "F0" && v !== "F1" && v !== "F2") throw new SyntaxError(`--fit takes F1 or F2 (AM-23 fits, --distance) or F0 or F2 (AM-24 fits, --tune); ${v} is not`);
        fit = v;
        break;
      }
      case "--digests":
      case "--reselect":
      case "--distance":
      case "--tune":
      case "--refit":
        break;
      default:
        throw new SyntaxError(`unknown argument ${arg} (${STEP5B_RELOCATED_USAGE})`);
    }
  }
  if (seen.includes("--tune")) {
    if (seen.includes("--distance")) throw new SyntaxError("--tune (AM-24) and --distance (AM-23) are two passes: give one");
    if (seen.includes("--reselect") || freshBase !== undefined || pass !== undefined || from !== undefined || firstPass !== undefined) throw new SyntaxError("--tune (AM-24) takes no --pass, --reselect, --fresh-base, --from or --first-pass");
    if (fit === "F1") throw new SyntaxError("--tune takes --fit F0 or F2: F1 (the cone) is AM-23's and is kept");
    if (fit !== undefined) {
      const allowedWith = ["--tune", "--fit", "--refit", "--cache", ...(fit === "F2" ? ["--shard"] : [])];
      const others = [...new Set(seen.filter((f) => !allowedWith.includes(f)))];
      if (others.length > 0) throw new SyntaxError(`--tune --fit ${fit} plays one fit and takes only --cache${fit === "F2" ? ", --shard and --refit" : ""} (not ${others.join(", ")})`);
    }
    if (seen.includes("--refit") && fit !== "F2") throw new SyntaxError("--refit is F2's re-fit at the winner: --fit F2 --refit");
    if (seen.includes("--digests")) {
      const others = [...new Set(seen.filter((f) => !["--tune", "--digests", "--out"].includes(f)))];
      if (others.length > 0) throw new SyntaxError(`--tune --digests plays the golden 50 a league (R-1); it takes --out (not ${others.join(", ")})`);
      if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
      return { step: "5b", tune: true, digests: true, out };
    }
    if (arms !== undefined) for (const a of arms) if (!TUNE_GRID_IDS.includes(a)) throw new SyntaxError(`--arms: ${a} is not a tune arm (${TUNE_GRID_IDS.join(", ")})`);
    return {
      step: "5b",
      tune: true,
      ...(fit === undefined ? {} : { fit }),
      ...(seen.includes("--refit") ? { refit: true as const } : {}),
      ...(arms === undefined ? {} : { arms }),
      ...(shard === undefined ? {} : { shard }),
      ...(cache === undefined ? {} : { cache }),
      ...(seedSet === undefined ? {} : { seedSet }),
      ...(report === undefined ? {} : { report }),
      ...(out === undefined ? {} : { out }),
    };
  }
  if (seen.includes("--distance")) {
    if (fit === "F0") throw new SyntaxError("--distance takes --fit F1 or F2; F0 is AM-24's (--tune)");
    if (seen.includes("--reselect") || freshBase !== undefined || pass !== undefined || from !== undefined || firstPass !== undefined) throw new SyntaxError("--distance (AM-23) takes no --pass, --reselect, --fresh-base, --from or --first-pass");
    if (fit !== undefined) {
      const others = [...new Set(seen.filter((f) => !["--distance", "--fit", "--refit", "--cache"].includes(f)))];
      if (others.length > 0) throw new SyntaxError(`--fit plays one fit and takes only --cache and --refit (not ${others.join(", ")})`);
    }
    if (seen.includes("--refit") && fit !== "F2") throw new SyntaxError("--refit is F2's re-fit at the winner: --fit F2 --refit");
    if (seen.includes("--digests")) {
      const others = [...new Set(seen.filter((f) => !["--distance", "--digests", "--out"].includes(f)))];
      if (others.length > 0) throw new SyntaxError(`--distance --digests plays the golden 50 a league (R-1); it takes --out (not ${others.join(", ")})`);
      if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
      return { step: "5b", distance: true, digests: true, out };
    }
    if (arms !== undefined) {
      for (const a of arms) if (!DISTANCE_RUN_IDS.includes(a)) throw new SyntaxError(`--arms: ${a} is not a distance arm (${DISTANCE_RUN_IDS.join(", ")})`);
    }
    return {
      step: "5b",
      distance: true,
      ...(fit === undefined ? {} : { fit }),
      ...(seen.includes("--refit") ? { refit: true as const } : {}),
      ...(arms === undefined ? {} : { arms }),
      ...(shard === undefined ? {} : { shard }),
      ...(cache === undefined ? {} : { cache }),
      ...(seedSet === undefined ? {} : { seedSet }),
      ...(report === undefined ? {} : { report }),
      ...(out === undefined ? {} : { out }),
    };
  }
  if (fit !== undefined || seen.includes("--refit")) throw new SyntaxError("--fit and --refit belong to the distance pass (--distance) or the tune round (--tune)");
  if (arms !== undefined) {
    // The second pass also takes R-9's twin, T3 to T10 (`PASS2_IDS` in `step5bPass2.ts`).
    const names = pass === 2 ? [...TUNE_GRID_IDS, ...STEP5B_PASS2_IDS, "G1"] : STEP5B_PASS1_IDS;
    for (const a of arms) if (!names.includes(a)) throw new SyntaxError(`--arms: ${a} is not an arm (step 5b's pass ${pass === 2 ? "2" : "1"}: ${pass === 2 ? "T3 to T10, D1, F5, F0, H0W, H0, H7W to H15W, H0MW, J0, J0W, J0MW, JF, JFW, J2W, J2RW, J10W, J11W to J27W, JF4W to JF9W, and G1 on a covered miss" : "N1 to N14, JF"})`);
  }
  const only = (flag: string, allowed: readonly string[], why: string): void => {
    const others = [...new Set(seen.filter((f) => f !== flag && !allowed.includes(f)))];
    if (others.length > 0) throw new SyntaxError(`${flag} ${why} (not ${others.join(", ")})`);
  };
  if (seen.includes("--digests")) {
    // --pass 2 --digests is R-1 at the selection commit (AM-25); alone, the first pass's R-1.
    only("--digests", pass === 2 ? ["--out", "--pass"] : ["--out"], "plays only the golden 50 a league under the first pass's arms (R-1), or with --pass 2 under F0, H0W and JFW; it takes --out");
    if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
    return { step: "5b", ...(pass === 2 ? { pass } : {}), digests: true, out };
  }
  if (seen.includes("--reselect")) {
    only("--reselect", ["--from", "--first-pass"], "plays nothing (R-9's twin tool); it takes --from and --first-pass");
    if (from === undefined) throw new SyntaxError("--reselect reads the twin's records: --from <file.json>");
    if (firstPass === undefined) throw new SyntaxError("--reselect compares the twin's bins with the first pass's: --first-pass <file.json>");
    return { step: "5b", reselect: true, from, firstPass };
  }
  if (seen.includes("--from") || seen.includes("--first-pass")) throw new SyntaxError(`--from and --first-pass belong to --reselect (${STEP5B_RELOCATED_USAGE})`);
  if (freshBase !== undefined) {
    only("--fresh-base", pass === 2 ? ["--seed-set", "--out", "--pass"] : ["--seed-set", "--out"], "is one base's second fresh play; it takes --seed-set and --out");
    if (seedSet === undefined) throw new SyntaxError("--fresh-base plays on one seed set: --seed-set 1|2");
    if (out === undefined) throw new SyntaxError("--fresh-base writes its record to --out <file>");
    return { step: "5b", ...(pass === 2 ? { pass } : {}), freshBase, seedSet, out };
  }
  return {
    step: "5b",
    ...(pass === undefined ? {} : { pass }),
    ...(arms === undefined ? {} : { arms }),
    ...(shard === undefined ? {} : { shard }),
    ...(cache === undefined ? {} : { cache }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(report === undefined ? {} : { report }),
    ...(out === undefined ? {} : { out }),
  };
}

const STEP0_USAGE = "pocket -- --step 0 [--write-filed <path>] [--out <path>]";
const STEP1_USAGE = "pocket -- --step 1 [--arms A1,A2] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], or pocket -- --step 1 --digests --out <file.json>";
const STEP2_USAGE =
  "pocket -- --step 2 [--arms A1,B3] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "pocket -- --step 2 --digests --out <file.json>, or pocket -- --step 2 [--arms A1] [--cache <dir>] [--seed-set 1|2] --m2";
const STEP3_USAGE =
  "pocket -- --step 3 [--arms C1,C2] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "pocket -- --step 3 --digests --out <file.json>, or pocket -- --step 3 [--arms C1,C2] [--cache <dir>] [--seed-set 1|2] --part1";
const STEP4_USAGE =
  "pocket -- --step 4 [--arms D1,D6] [--shard i/n] [--cache <dir>] [--seed-set 1|2] [--report <file.md>] [--out <file.json>], " +
  "pocket -- --step 4 --digests --out <file.json>, pocket -- --step 4 [--arms D1,D6] [--cache <dir>] [--seed-set 1|2] --part1, or pocket -- --step 4 --probes [--shard i/n] [--cache <dir>] [--report <file.md>] [--out <file.json>]";

/**
 * Each step's `--arms` list, as its refusal names it (step 3's with its arm ids, plan §5.1; step 4's,
 * plan §4; step 5's halves named with their ids, step-5 plan §5.1 and §5.2; step 6's, step-6 plan §5;
 * step 7's, step-7 plan §3.1 item 2 and §5).
 */
const ARMS_NAMED: Readonly<Record<ArmStep, string>> = {
  1: "A0 to A15, A0b",
  2: "step 2's: A0, A14, A1, A5, A11, B1 to B7",
  3: "step 3's: A0, A14, A1, A11, B3, B6, B5, C1 to C16",
  4: "step 4's: A0, A14, A1, A11, C1, C2, C14, D1 to D17",
  "5a": "step 5a's: E0 to E10",
  "5b": "step 5b's: D1, F1 to F14, F0, G1, G2",
  6: "step 6's: D1, F5, E9, H0 to H15, H2L, H0M, HB0, HB2 to HB5, HB7, HB9 to HB12, HBN, HB2L, HF1 to HF5",
  7: "step 7's: H0, J0, J0M, J1 to J27, JB0, JBH, JBP, JBPH, JF, JFE, JFT, JF1 to JF9, JFM, JF10, JF11",
};

function usageOf(step: 0 | 1 | 2 | 3 | 4 | undefined): string {
  return step === 4 ? STEP4_USAGE : step === 3 ? STEP3_USAGE : step === 2 ? STEP2_USAGE : step === 1 ? STEP1_USAGE : STEP0_USAGE;
}

/**
 * Reads the command's arguments; paths resolve against `cwd` (the package folder under pnpm).
 * Throws `SyntaxError` on anything else: an unknown flag, a step other than 0, 1, 2, 3, 4, 5a, 5b, 6
 * and 7 (`--step 5a`, `5b`, `6` and `7` have their own parsers, `parseStep5Args`, `parseStep6Args`
 * and `parseStep7Args`), a second `--step` (every parser refuses it, steps 0 to 4 here since step 7's
 * K0, ADR-089:4417; the first `--step` routes, so a second would otherwise be read as another step's
 * flag or not at all), or a flag of another step. `--arms` is checked against the step's own list
 * (`runIdsOf`), whatever order `--step` and `--arms` come in; at steps 3 and 4 an arm whose petition
 * is not in contracts is refused with its reason (`armRefusal`: none at step 3 since P17, E4b; every
 * D arm at step 4 until P6, P7 and P8 are in contracts). `--part1` is step 3's and step 4's flag.
 */
export function parsePocketArgs(argv: readonly string[], cwd: string = process.cwd()): PocketArgs | Step1Args | Step2Args | Step3Args | Step4Args | Step5Args | Step5bArgs | Step6Args | Step7Args {
  const stepAt = argv.indexOf("--step");
  const stepValue = stepAt < 0 ? undefined : argv[stepAt + 1];
  if (stepValue === "5") throw new SyntaxError(STEP5_SPLIT_REFUSAL);
  if (stepValue === "5a") return parseStep5Args("5a", argv, cwd);
  // The relocated 5b (AM-22): its own parser. `parseStep5Args("5b", ...)` is the old, held 5b's, kept for its tests and history.
  if (stepValue === "5b") return parseStep5bArgs(argv, cwd);
  if (stepValue === "6") return parseStep6Args(argv, cwd);
  if (stepValue === "7") return parseStep7Args(argv, cwd);
  let step: 0 | 1 | 2 | 3 | 4 | undefined;
  let writeFiled: string | undefined;
  let out: string | undefined;
  let armList: string[] | undefined;
  let shard: { index: number; count: number } | undefined;
  let cache: string | undefined;
  let digests = false;
  let m2 = false;
  let part1 = false;
  let probes = false;
  let seedSet: SeedSet | undefined;
  let report: string | undefined;
  const armFlags: string[] = [];
  const step0Only: string[] = [];
  const step2Only: string[] = [];
  const step3Only: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] as string;
    const value = (): string => {
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
      i += 1;
      return v;
    };
    switch (arg) {
      case "--":
        break;
      case "--step": {
        if (argv.indexOf("--step") !== i) throw new SyntaxError("--step is given twice");
        const v = value();
        if (v !== "0" && v !== "1" && v !== "2" && v !== "3" && v !== "4") {
          throw new SyntaxError(
            `ADR-089: steps 0, 1, 2, 3, 4, 5a, 5b, 6 and 7 are built (step 0's measurements and filing, the arms of steps 1 to 4, steps 5a and 5b, step 6's open gate and arms harness, and step 7's gate); --step ${v} is not`,
          );
        }
        step = v === "0" ? 0 : v === "1" ? 1 : v === "2" ? 2 : v === "3" ? 3 : 4;
        break;
      }
      case "--write-filed":
        writeFiled = resolve(cwd, value());
        step0Only.push(arg);
        break;
      case "--out":
        out = resolve(cwd, value());
        break;
      case "--arms": {
        const list = value().split(",").map((a) => a.trim());
        if (list.includes("")) throw new SyntaxError(`--arms: an empty arm is not an arm (${list.join(",")})`);
        if (new Set(list).size !== list.length) throw new SyntaxError(`--arms names an arm twice: ${list.join(",")}`);
        armList = list;
        armFlags.push(arg);
        break;
      }
      case "--shard": {
        const v = value();
        const m = /^([1-9][0-9]*)\/([1-9][0-9]*)$/.exec(v);
        const index = m === null ? Number.NaN : Number(m[1]);
        const count = m === null ? Number.NaN : Number(m[2]);
        if (m === null || index > count) throw new SyntaxError(`--shard takes i/n with 1 <= i <= n; ${v} is not`);
        shard = { index, count };
        armFlags.push(arg);
        break;
      }
      case "--cache":
        cache = resolve(cwd, value());
        armFlags.push(arg);
        break;
      case "--digests":
        digests = true;
        armFlags.push(arg);
        break;
      case "--m2":
        m2 = true;
        step2Only.push(arg);
        break;
      case "--part1":
        part1 = true;
        step3Only.push(arg);
        break;
      case "--probes":
        probes = true;
        break;
      case "--seed-set": {
        const v = value();
        if (v !== "1" && v !== "2") throw new SyntaxError(`--seed-set takes 1 or 2; ${v} is not`);
        seedSet = v === "1" ? 1 : 2;
        armFlags.push(arg);
        break;
      }
      case "--report":
        report = resolve(cwd, value());
        armFlags.push(arg);
        break;
      default:
        throw new SyntaxError(`unknown argument ${arg} (${usageOf(step)})`);
    }
  }
  if (step === undefined) throw new SyntaxError(`--step is required: ${STEP0_USAGE}; ${STEP1_USAGE}; ${STEP2_USAGE}; ${STEP3_USAGE}; ${STEP4_USAGE}`);
  if (probes && step !== 4) throw new SyntaxError(`--probes: step 4's flag, not step ${String(step)}'s (${usageOf(step)})`);
  if (step === 0) {
    if (armFlags.length > 0) throw new SyntaxError(`${armFlags.join(", ")}: step 1's and step 2's flags, not step 0's (${STEP0_USAGE})`);
    if (step2Only.length > 0) throw new SyntaxError(`${step2Only.join(", ")}: step 2's flag, not step 0's (${STEP0_USAGE})`);
    if (step3Only.length > 0) throw new SyntaxError(`${step3Only.join(", ")}: step 3's and step 4's flag, not step 0's (${STEP0_USAGE})`);
    return { step, ...(writeFiled === undefined ? {} : { writeFiled }), ...(out === undefined ? {} : { out }) };
  }
  const usage = usageOf(step);
  if (step0Only.length > 0) throw new SyntaxError(`${step0Only.join(", ")}: step 0's flag, not step ${String(step)}'s (${usage})`);
  if (step !== 2 && step2Only.length > 0) throw new SyntaxError(`${step2Only.join(", ")}: step 2's flag, not step ${String(step)}'s (${usage})`);
  if (step !== 3 && step !== 4 && step3Only.length > 0) throw new SyntaxError(`${step3Only.join(", ")}: step 3's and step 4's flag, not step ${String(step)}'s (${usage})`);
  for (const a of armList ?? []) {
    if (!isRunIdOf(step, a)) throw new SyntaxError(`--arms: ${a} is not an arm (${ARMS_NAMED[step]})`);
    const refusal = step === 3 || step === 4 ? armRefusal(a) : undefined;
    if (refusal !== undefined) throw new SyntaxError(`--arms: ${a} is not playable: ${refusal}`);
  }
  const arms = armList as ArmId[] | undefined;
  if (probes) {
    const others = [arms && "--arms", seedSet && "--seed-set", digests && "--digests", part1 && "--part1"].filter((x): x is string => typeof x === "string");
    if (others.length > 0) throw new SyntaxError(`--probes plays step 4's probes only; it takes --shard, --cache, --report and --out (not ${others.join(", ")})`);
    return {
      step: 4,
      probes: true,
      ...(shard === undefined ? {} : { shard }),
      ...(cache === undefined ? {} : { cache }),
      ...(report === undefined ? {} : { report }),
      ...(out === undefined ? {} : { out }),
    };
  }
  if (digests) {
    const others = [arms && "--arms", shard && "--shard", cache && "--cache", seedSet && "--seed-set", report && "--report", m2 && "--m2", part1 && "--part1"].filter((x): x is string => typeof x === "string");
    const what =
      step === 1
        ? "plays only the golden 50 a league under A1 to A4"
        : step === 2
          ? "plays only the bases' golden folds (Q-3)"
          : step === 3
            ? "plays only the golden 50 a league under every playable C arm, A1, A5, A11 and B1 to B7 (R-1)"
            : "plays only the golden 50 a league under D1 to D17 and the re-played bases (R-1)";
    if (others.length > 0) throw new SyntaxError(`--digests ${what}; it takes --out and nothing else (not ${others.join(", ")})`);
    if (out === undefined) throw new SyntaxError("--digests writes its folds to --out <file>");
    return { step, digests: true, out };
  }
  if (step === 1) {
    if (seedSet !== undefined && arms === undefined) throw new SyntaxError("--seed-set re-plays named arms: give --arms <arm>,<base>");
    return {
      step,
      ...(arms === undefined ? {} : { arms }),
      ...(shard === undefined ? {} : { shard }),
      ...(cache === undefined ? {} : { cache }),
      ...(seedSet === undefined ? {} : { seedSet }),
      ...(report === undefined ? {} : { report }),
      ...(out === undefined ? {} : { out }),
    };
  }
  if (step === 3 || step === 4) {
    if (part1) {
      const others = [shard && "--shard", report && "--report", out && "--out"].filter((x): x is string => typeof x === "string");
      const what = step === 3 ? "part 1's build check" : "step 4's build checks";
      if (others.length > 0) throw new SyntaxError(`--part1 runs ${what} only; it takes --arms, --cache and --seed-set (not ${others.join(", ")})`);
      return {
        step,
        part1: true,
        ...(arms === undefined ? {} : { arms }),
        ...(cache === undefined ? {} : { cache }),
        ...(seedSet === undefined ? {} : { seedSet }),
      };
    }
    return {
      step,
      ...(arms === undefined ? {} : { arms }),
      ...(shard === undefined ? {} : { shard }),
      ...(cache === undefined ? {} : { cache }),
      ...(seedSet === undefined ? {} : { seedSet }),
      ...(report === undefined ? {} : { report }),
      ...(out === undefined ? {} : { out }),
    };
  }
  if (m2) {
    const others = [shard && "--shard", report && "--report", out && "--out"].filter((x): x is string => typeof x === "string");
    if (others.length > 0) throw new SyntaxError(`--m2 prints M2's section only; it takes --arms, --cache and --seed-set (not ${others.join(", ")})`);
    return {
      step,
      m2: true,
      ...(arms === undefined ? {} : { arms }),
      ...(cache === undefined ? {} : { cache }),
      ...(seedSet === undefined ? {} : { seedSet }),
    };
  }
  return {
    step,
    ...(arms === undefined ? {} : { arms }),
    ...(shard === undefined ? {} : { shard }),
    ...(cache === undefined ? {} : { cache }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(report === undefined ? {} : { report }),
    ...(out === undefined ? {} : { out }),
  };
}

// --- the run ---------------------------------------------------------------------------------------

export type Step0League = "flat" | "gen";
export const STEP0_LEAGUES: readonly Step0League[] = ["flat", "gen"];

export interface Step0Options {
  /** Tests only: play the first n flat games of each pass. */
  readonly flatFirst?: number;
  /** Tests only: stop the generated season after this week. */
  readonly genThroughWeek?: number;
  /** M3's real side: the data cache, or null to skip it. Default `data-cache` under the working directory. */
  readonly realSackerCache?: string | null;
  readonly log?: (line: string) => void;
}

/** The folds of one league's seed-set-1 unmirrored pass. */
interface FullFolds {
  m2: Map<string, M2Fold>;
  rows: RowsFold;
  m4: M4Fold;
  m6: M6Fold;
  m7: M7Fold;
  m8: M8Fold;
  /** C3: S2's accumulator, each game folded alone and merged, as `runBatch`'s in-process executor does. */
  accumulator: SimAccumulator;
  guard: GuardFold;
}

export interface Step0Result {
  readonly format: "adr-089-step0-measures/v1";
  readonly corpora: Readonly<Record<string, unknown>>;
  /** M1 to M9, keyed by `constructs.ts`'s M ids. */
  readonly M: Readonly<Record<MId, JsonValue>>;
  /** S3's pocket report rows (plan §6.4), by league, seed set 1. */
  readonly rows: Readonly<Record<Step0League, JsonValue>>;
  /** The m1Bound block's values: M1 on gen seed set 1 (deviation O1). */
  readonly m1Bound: {
    readonly E: number;
    readonly SD: number;
    readonly B1: number;
    readonly H: number;
    readonly dropbacks: number;
    readonly margins1to4: JsonValue;
    readonly margins5to14: JsonValue;
  };
  /** C3: every new row's base value on both leagues, seed set 1 (`base.rows`), and the base arm's step report input. */
  readonly base: {
    readonly rows: Readonly<Record<string, { readonly flat: JsonValue; readonly gen: JsonValue }>>;
    readonly report: StepReportInput;
  };
}

// --- C3: the base rows, the guard's class-by-bin counts and the base arm's report ----------------------

/** The provenance each base league's metric context carries (no new row reads it; tier 3 and 4 rows do). */
export const BASE_PROVENANCE: Readonly<Record<Step0League, LeagueProvenance>> = Object.freeze({ flat: "FLAT_SYNTHETIC", gen: "GENERATED_FICTIONAL" });

/**
 * A metric outcome as the filing records it: the counts behind the value, and the value
 * (`pointEstimate`, the number the baseline report and its carry-forward print). A shape keeps its
 * size and mean only (its vector is the fold's); a categorical row keeps its counts.
 */
export function baseRowValue(outcome: MetricOutcome): JsonValue {
  if (isInapplicable(outcome)) return { reason: outcome.reason, detail: outcome.detail };
  const value = pointEstimate(outcome);
  switch (outcome.kind) {
    case "RATE":
      return { kind: "RATE", successes: outcome.successes, trials: outcome.trials, value };
    case "MEAN":
      return { kind: "MEAN", total: outcome.total, n: outcome.n, value };
    case "SAMPLES":
      return { kind: "SAMPLES", n: outcome.values.length, value };
    case "CATEGORICAL":
      return { kind: "CATEGORICAL", counts: Object.fromEntries(Object.entries(outcome.counts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) };
  }
}

/** One league's metric outcome for a registered row, on the league's accumulator. */
export function outcomeOn(id: string, accumulator: SimAccumulator, league: Step0League): MetricOutcome {
  return getMetric(id).computeFromEvents({ accumulator, provenance: BASE_PROVENANCE[league] });
}

/** The registry rows' base values (S2's rows: `constructs.ts` home "registry") on one league. */
export function registryBaseRows(accumulator: SimAccumulator, league: Step0League): Record<string, JsonValue> {
  const out: Record<string, JsonValue> = {};
  for (const id of BASE_ROW_IDS) if (constructById(id)?.home === "registry") out[id] = baseRowValue(outcomeOn(id, accumulator, league));
  return out;
}

/** D28's classes that are aimed throws (THROWAWAY, SCRAMBLE and SACK are not). */
export const AIMED_CLASSES: readonly ThrowClass[] = ["PROGRESSION", "RANK_PUSHED", "CHECKDOWN", "CLEAN_EXPIRY", "DESPERATION", "ON_THE_RUN"];

/** The guard's population by class: aimed throws by release bin (the decision tick, `RELEASE_BINS` order), interceptions, completions. */
export type GuardFold = Record<ThrowClass, { aimedByBin: number[]; interceptions: number; completions: number }>;

export function emptyGuardFold(): GuardFold {
  return Object.fromEntries(THROW_CLASSES.map((c) => [c, { aimedByBin: RELEASE_BINS.map(() => 0), interceptions: 0, completions: 0 }])) as GuardFold;
}

/**
 * Adds a game's aimed throws to the guard fold by class. `classify` is the guard rule's class view
 * (`guardAm1.ts`'s `guardClassifier`): `throwClassOf` by default, as steps 0 to 4 read, or step 5's
 * `throwClassOfS5` under AM-8.
 */
export function foldGuardGame(fold: GuardFold, events: readonly MatchEventEnvelope[], tunables: Tunables, classify: ThrowClassifier = throwClassOf): void {
  for (const d of dropbacksOf(events)) {
    if (!isAimed(d) || d.throwTick === undefined) continue;
    const cell = fold[classify(d, tunables).cls];
    const label = releaseBinOf(d.throwTick);
    const i = RELEASE_BINS.findIndex((b) => b.label === label);
    cell.aimedByBin[i] = (cell.aimedByBin[i] ?? 0) + 1;
    if (d.intercepted) cell.interceptions += 1;
    if (d.caught) cell.completions += 1;
  }
}

const pctOf = (n: number, d: number): number | null => (d === 0 ? null : (100 * n) / d);

/** A registered row's report value: a rate in percent, a mean as it is, a shape's mean; a categorical row has none (its shares go in the note). */
export function reportValue(outcome: MetricOutcome | undefined): number | null {
  if (outcome === undefined || isInapplicable(outcome)) return null;
  const v = pointEstimate(outcome);
  if (v === null || !Number.isFinite(v)) return null;
  return outcome.kind === "RATE" ? 100 * v : v;
}

function categoricalShares(outcome: MetricOutcome): string | undefined {
  if (isInapplicable(outcome) || outcome.kind !== "CATEGORICAL") return undefined;
  const total = Object.values(outcome.counts).reduce((a, b) => a + b, 0);
  if (total === 0) return undefined;
  return Object.entries(outcome.counts)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([k, v]) => `${k} ${((100 * v) / total).toFixed(2)}%`)
    .join(", ");
}

/** The rows the base report prints beside the sacks, P2S and the guard: the four headline rows, then every new row. */
export const REPORT_HEADLINE_ROWS: readonly string[] = ["threat_creation_rate", "hit_or_sack_rate", "sack_rate", "time_to_throw"];

export interface BaseArmInput {
  readonly accumulators: Readonly<Record<Step0League, SimAccumulator>>;
  readonly rows: Readonly<Record<Step0League, Readonly<Record<string, unknown>>>>;
  readonly guard: Readonly<Record<Step0League, GuardFold>>;
  readonly real?: TuningRealInput;
}

/** The base arm of the step-0 report (`report.ts`'s input), from the base corpora's folds. Plain data. */
export function baseArm(input: BaseArmInput): ArmReport {
  const lg = (f: (league: Step0League) => number | null): Record<Step0League, number | null> => ({ flat: f("flat"), gen: f("gen") });
  // No catch (review finding CT-N7): a row without a real figure says so through its outcome (a sim-only
  // row returns NO_OBSERVATIONS, which reportValue prints as nothing); a throw is a bug and fails the run.
  const realOf = (id: string): number | null | undefined =>
    input.real === undefined ? undefined : reportValue(getMetric(id).computeFromReal(input.real));
  const rows: ReportRow[] = [];
  const registryIds = [...REPORT_HEADLINE_ROWS, ...BASE_ROW_IDS.filter((id) => constructById(id)?.home === "registry" && !REPORT_HEADLINE_ROWS.includes(id))];
  for (const id of registryIds) {
    const metric = getMetric(id);
    const outcomes = { flat: outcomeOn(id, input.accumulators.flat, "flat"), gen: outcomeOn(id, input.accumulators.gen, "gen") };
    const shares = [categoricalShares(outcomes.flat), categoricalShares(outcomes.gen)];
    const real = realOf(id);
    rows.push({
      id,
      values: lg((l) => reportValue(outcomes[l])),
      ...(real === undefined ? {} : { real }),
      unit: outcomes.flat !== undefined && !isInapplicable(outcomes.flat) && outcomes.flat.kind === "RATE" ? "%" : metric.unit,
      dp: metric.unit === "seconds" || id === "time_to_throw" ? 3 : 2,
      ...(shares[0] === undefined && shares[1] === undefined ? {} : { note: `flat ${shares[0] ?? "n/a"}; gen ${shares[1] ?? "n/a"}` }),
    });
  }
  const pocket = <T>(league: Step0League, id: string): T => input.rows[league][id] as T;
  type Share = { pct: number };
  type ByClass = Record<string, { aimed: number; value: number }>;
  type Sacker = { splitPct: Record<string, number>; unsplitPct: Record<string, number> };
  for (const part of ["interior", "edge", "offball", "db"]) {
    rows.push({ id: `sacker_mix.split.${part}`, values: lg((l) => pocket<Sacker>(l, "sacker_mix").splitPct[part] ?? null), unit: "%", note: "same-tick arrivals split 0.5 (M3)" });
  }
  rows.push({ id: "sacker_mix.unsplit.interior", values: lg((l) => pocket<Sacker>(l, "sacker_mix").unsplitPct["interior"] ?? null), unit: "%", note: "last ARRIVED rusher, unsplit" });
  rows.push({ id: "multi_channel_share", values: lg((l) => pocket<Share>(l, "multi_channel_share").pct), unit: "%" });
  for (const cls of AIMED_CLASSES) {
    rows.push({ id: `int_per_aimed_by_throw_class.${cls}`, values: lg((l) => (pocket<ByClass>(l, "int_per_aimed_by_throw_class")[cls]?.aimed ? pocket<ByClass>(l, "int_per_aimed_by_throw_class")[cls]!.value : null)), unit: "%" });
  }
  for (const cls of AIMED_CLASSES) {
    rows.push({ id: `completion_per_aimed_by_throw_class.${cls}`, values: lg((l) => (pocket<ByClass>(l, "completion_per_aimed_by_throw_class")[cls]?.aimed ? pocket<ByClass>(l, "completion_per_aimed_by_throw_class")[cls]!.value : null)), unit: "%" });
  }
  rows.push({ id: "nobody_open_share", values: lg((l) => pocket<Share>(l, "nobody_open_share").pct), unit: "% of dropbacks" });
  for (const cls of NOBODY_OPEN_CLASSES) {
    rows.push({
      id: `nobody_open_share.split.${cls}`,
      values: lg((l) => pocket<{ split: Record<string, number> }>(l, "nobody_open_share").split[cls] ?? null),
      unit: "% of dropbacks",
      ...(cls === "SACK" ? { hitOrSack: true } : {}),
    });
  }
  rows.push({ id: "clean_checkdown_share", values: lg((l) => pocket<Share>(l, "clean_checkdown_share").pct), unit: "% of clean aimed throws" });
  rows.push({ id: "clean_later_read_share", values: lg((l) => pocket<Share>(l, "clean_later_read_share").pct), unit: "% of clean aimed throws" });

  const num = (id: string, league: Step0League): number => {
    const v = reportValue(outcomeOn(id, input.accumulators[league], league));
    return v === null ? Number.NaN : v;
  };
  const per = <T>(f: (league: Step0League) => T): Record<Step0League, T> => ({ flat: f("flat"), gen: f("gen") });
  const intGuard = per((league): IntGuardRows => {
    const acc = input.accumulators[league];
    const p = acc.play.pocket;
    const mix = outcomeOn("int_source_mix", acc, league);
    const mixTotal = !isInapplicable(mix) && mix.kind === "CATEGORICAL" ? Object.values(mix.counts).reduce((a, b) => a + b, 0) : 0;
    const byClass: Partial<Record<ThrowClass, ClassIntRows>> = {};
    for (const cls of AIMED_CLASSES) {
      const c = input.guard[league][cls];
      byClass[cls] = { aimedByBin: [...c.aimedByBin], interceptions: c.interceptions, completions: c.completions };
    }
    return {
      intPerAttempt: num("int_rate", league),
      intPerAimed: pctOf(p.aimedInterceptions, p.aimedThrows) ?? Number.NaN,
      forcedThrowShare: pctOf(p.forcedAimedThrows, p.aimedThrows) ?? Number.NaN,
      completionPerAttempt: num("completion_pct", league),
      completionPerAimed: pctOf(p.aimedCompletions, p.aimedThrows) ?? Number.NaN,
      intSourceMix: !isInapplicable(mix) && mix.kind === "CATEGORICAL" && mixTotal > 0 ? Object.fromEntries(Object.entries(mix.counts).map(([k, v]) => [k, (100 * v) / mixTotal])) : {},
      all: { aimedByBin: RELEASE_BINS.map((b) => p.releaseBins[b.label]?.aimed ?? 0), interceptions: p.aimedInterceptions },
      byClass,
    };
  });
  return {
    arm: "base",
    isBase: true,
    clock: "TICK",
    rows,
    timeToThrow: per((l) => num("time_to_throw", l)),
    sacks: per((l) => {
      const play = input.accumulators[l].play;
      return { dropbacks: play.dropbacks, sacks: play.sacks, pressuredSacks: play.pressuredSacks, pressuredDropbacks: play.pressuredDropbacks };
    }),
    p2s: per((l) => num("pressure_to_sack", l)),
    intGuard,
  };
}

/** PR #33 is held open by the owner (2026-10-24 00:18Z), so P2S prints against both references (ADR-089:159, :987). */
export const PR33_STATE = "OPEN" as const;

/** A JSON round trip: plain data only (a Map or an undefined field cannot reach the filing). */
/** `--after-owner` names the owner's word by its time: an ISO 8601 UTC timestamp (code-tests F14, fidelity F-14). */
export const AFTER_OWNER_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?Z$/;

export function sanitize(value: unknown): JsonValue {
  return JSON.parse(JSON.stringify(value)) as JsonValue;
}

function playLeague(league: Step0League, set: SeedSet, mirror: boolean, visit: CorpusVisitor, opts: Step0Options): number {
  const corpus = { ...(mirror ? { mirror: true } : {}) };
  const run =
    league === "flat"
      ? flatBaseline(set, visit, { ...corpus, ...(opts.flatFirst === undefined ? {} : { first: opts.flatFirst }) })
      : genSeason(set, visit, { ...corpus, ...(opts.genThroughWeek === undefined ? {} : { throughWeek: opts.genThroughWeek }) });
  return run.games;
}

function realSackerSide(real: RealSackerMix | { readonly unavailable: string }): JsonValue {
  if ("unavailable" in real) return sanitize({ seasons: REAL_SACKER_SEASONS, ...real });
  return sanitize({
    seasons: REAL_SACKER_SEASONS,
    source: "play-by-play regular-season dropbacks: sack_player_id 1.0, else half_sack_1/2 0.5 each, joined to the season's most common depth-chart position",
    sacks: real.sacks,
    credits: real.credits,
    unknownCredits: real.unknownCredits,
    sharesPct: sharesPct(real.credits),
  });
}

/** Plays every pass and assembles M1-M9 and the rows. */
export async function runStep0(opts: Step0Options = {}): Promise<Step0Result> {
  // K14: the base arm's tunables are what the legacy rules name (the engine's default object itself,
  // the same reference), passed to every fold; no fold file reads the default outside a parameter.
  const tunables: Tunables = rulesTunables(LEGACY_RULES);
  const log = opts.log ?? ((): void => undefined);
  const m1 = new Map<string, M1Result>();
  const m5Runs: M5Run[] = [];
  const m9 = new Map<Step0League, Map<number, M9Game[]>>(STEP0_LEAGUES.map((l) => [l, new Map()]));
  const full = new Map<Step0League, FullFolds>();
  const played: Record<string, number> = {};

  for (const league of STEP0_LEAGUES) {
    for (const set of [1, 2] as const) {
      const started = Date.now();
      const m1Fold: M1Fold = emptyM1Fold();
      const m5Games: M5Game[] = [];
      const m9Games: M9Game[] = [];
      const folds: FullFolds | undefined =
        set === 1
          ? {
              m2: new Map(M2_ARMS.map((a) => [a.id, emptyM2Fold()])),
              rows: emptyRowsFold(),
              m4: emptyM4Fold(),
              m6: emptyM6Fold(),
              m7: emptyM7Fold(),
              m8: emptyM8Fold(),
              accumulator: emptyAccumulator(),
              guard: emptyGuardFold(),
            }
          : undefined;
      const games = playLeague(
        league,
        set,
        false,
        (o, snapshot: GameSnapshot, meta) => {
          const events: readonly MatchEventEnvelope[] = o.events;
          foldM1Game(m1Fold, events);
          m5Games.push(m5GameOf(events, tunables));
          m9Games.push(m9GameOf(events));
          if (folds === undefined) return;
          const positions = positionsFromSnapshot(snapshot);
          foldM2Game(folds.m2, events, { tunables, positions, gameSeed: meta.seed });
          foldRowsGame(folds.rows, events, tunables, positions);
          foldM4Game(folds.m4, events, tunables, positions, meta.seed);
          foldM6Game(folds.m6, events, snapshot, positions, tunables, meta.seed);
          foldM7Game(folds.m7, events, snapshot);
          foldM8Game(folds.m8, events, snapshot, positions, tunables);
          folds.accumulator = mergeAccumulators(folds.accumulator, foldGame(emptyAccumulator(), o));
          foldGuardGame(folds.guard, events, tunables);
        },
        opts,
      );
      played[`${league}/set${String(set)}/unmirrored`] = games;
      m1.set(`${league}/set${String(set)}`, m1Result(m1Fold));
      m5Runs.push({ league, set, mirrored: false, games: m5Games });
      m9.get(league)?.set(set, m9Games);
      if (folds !== undefined) full.set(league, folds);
      log(`pocket: ${league} set ${String(set)} unmirrored, ${String(games)} games, ${String(Math.round((Date.now() - started) / 1000))} s`);

      const mirroredStarted = Date.now();
      const mirroredGames: M5Game[] = [];
      const n = playLeague(league, set, true, (o) => mirroredGames.push(m5GameOf(o.events, tunables)), opts);
      played[`${league}/set${String(set)}/mirrored`] = n;
      m5Runs.push({ league, set, mirrored: true, games: mirroredGames });
      log(`pocket: ${league} set ${String(set)} mirrored, ${String(n)} games, ${String(Math.round((Date.now() - mirroredStarted) / 1000))} s`);
    }
  }

  let real: RealSackerMix | { readonly unavailable: string };
  let realInput: TuningRealInput | undefined;
  const cache = opts.realSackerCache === undefined ? resolve(DEFAULT_CACHE_DIR) : opts.realSackerCache;
  if (cache === null) real = { unavailable: "not asked for (realSackerCache: null)" };
  else {
    try {
      real = await loadRealSackerMix(cache);
    } catch (e: unknown) {
      real = { unavailable: `${cache}: ${e instanceof Error ? e.message : String(e)}` };
    }
    try {
      realInput = await openRealForTuning(fsCacheStore(cache), TUNING_SEASONS, { withParticipation: true, withFtn: true });
    } catch (e: unknown) {
      log(`pocket: the report's real sides are unavailable (${cache}: ${e instanceof Error ? e.message : String(e)})`);
    }
  }

  const byLeague = <T>(f: (folds: FullFolds, league: Step0League) => T): Record<Step0League, T> => {
    const out = {} as Record<Step0League, T>;
    for (const league of STEP0_LEAGUES) {
      const folds = full.get(league);
      if (folds === undefined) throw new Error(`pocket: no seed-set-1 folds for ${league}`);
      out[league] = f(folds, league);
    }
    return out;
  };
  const m1Of = (key: string): M1Result => {
    const r = m1.get(key);
    if (r === undefined) throw new Error(`pocket: no M1 for ${key}`);
    return r;
  };
  const m1PerLeague = (league: Step0League): Record<string, M1Result> => ({ set1: m1Of(`${league}/set1`), set2: m1Of(`${league}/set2`) });

  const M: Record<MId, JsonValue> = {
    M1: sanitize({ definition: "B1 = E + 3 SD over POWER reps of latent margin 1-14 on dropbacks released at 1.0 s or later (deviation O1)", filedFrom: "gen/set1", flat: m1PerLeague("flat"), gen: m1PerLeague("gen") }),
    M2: sanitize({ farSeconds: M2_FAR_SECONDS, firstOrder: "counted at or before today's release; censored share printed (K1)", ...byLeague((f) => Object.fromEntries([...f.m2].map(([arm, fold]) => [arm, m2Summary(fold)]))) }),
    M3: sanitize({ band: D34_BAND, verdict: "reported against D34's band, never pass or fail", sim: byLeague((f) => m3Summary(f.rows.m3)), real: realSackerSide(real) }),
    M4: sanitize(byLeague((f) => m4Summary(f.m4))),
    M5: sanitize({ flat: m5Compare("flat", m5Runs), gen: m5Compare("gen", m5Runs) }),
    M6: sanitize(byLeague((f) => m6Summary(f.m6))),
    M7: sanitize(byLeague((f) => m7Summary(f.m7))),
    M8: sanitize(byLeague((f) => m8Summary(f.m8))),
    M9: sanitize({ flat: m9Table(m9.get("flat") ?? new Map()), gen: m9Table(m9.get("gen") ?? new Map()) }),
  };
  for (const id of M_IDS) if (M[id] === undefined) throw new Error(`pocket: no ${id}`);

  const filedM1 = m1Of("gen/set1");
  const rows = byLeague((f) => sanitize(pocketRows(f.rows)));
  const registry = byLeague((f, league) => registryBaseRows(f.accumulator, league));
  const baseRows: Record<string, { flat: JsonValue; gen: JsonValue }> = {};
  for (const id of BASE_ROW_IDS) {
    const of = (league: Step0League): JsonValue => {
      const v = constructById(id)?.home === "registry" ? registry[league][id] : (rows[league] as Record<string, JsonValue>)[id];
      if (v === undefined) throw new Error(`pocket: no base value for ${id} on ${league}`);
      return v;
    };
    baseRows[id] = { flat: of("flat"), gen: of("gen") };
  }
  const arm = baseArm({
    accumulators: byLeague((f) => f.accumulator),
    rows: rows as Record<Step0League, Record<string, unknown>>,
    guard: byLeague((f) => f.guard),
    ...(realInput === undefined ? {} : { real: realInput }),
  });
  return {
    format: "adr-089-step0-measures/v1",
    corpora: { played, flatFirst: opts.flatFirst ?? null, genThroughWeek: opts.genThroughWeek ?? null },
    M,
    rows,
    m1Bound: {
      E: filedM1.all.E,
      SD: filedM1.all.SD,
      B1: filedM1.all.B1,
      H: filedM1.all.H,
      dropbacks: filedM1.dropbacks,
      margins1to4: sanitize(filedM1.margins1to4),
      margins5to14: sanitize(filedM1.margins5to14),
    },
    base: {
      rows: sanitize(baseRows) as Record<string, { flat: JsonValue; gen: JsonValue }>,
      report: sanitize({ step: "0", pr33: PR33_STATE, arms: [arm] }) as unknown as StepReportInput,
    },
  };
}

// --- the filing -----------------------------------------------------------------------------------

const M1_BOUND_FIELDS = ["E", "SD", "B1", "H", "dropbacks", "margins1to4", "margins5to14"] as const;

export interface FillOutcome {
  readonly file: FiledFile;
  readonly filled: readonly string[];
  /** Pending markers this command does not fill (C3's), with their sources. */
  readonly left: readonly string[];
}

/** Fills the filing's pending `M.<id>` and `m1Bound.*` markers from a step-0 result; nothing else. */
export function fillStep0(file: FiledFile, result: Pick<Step0Result, "M" | "m1Bound">): FillOutcome {
  let out = file;
  const filled: string[] = [];
  const left: string[] = [];
  for (const { path, source } of pendingPaths(file)) {
    const parts = path.split(".");
    if (parts.length === 2 && parts[0] === "M" && (M_IDS as readonly string[]).includes(parts[1] as string)) {
      const id = parts[1] as MId;
      if (source !== id) throw new Error(`pocket: ${path} is pending ${source}, not ${id}`);
      out = fillPending(out, path, result.M[id]);
      filled.push(path);
    } else if (parts.length === 2 && parts[0] === "m1Bound" && (M1_BOUND_FIELDS as readonly string[]).includes(parts[1] as string)) {
      if (source !== "M1") throw new Error(`pocket: ${path} is pending ${source}, not M1`);
      out = fillPending(out, path, sanitize(result.m1Bound[parts[1] as (typeof M1_BOUND_FIELDS)[number]]));
      filled.push(path);
    } else left.push(`${path} (pending ${source})`);
  }
  return { file: out, filled, left };
}

// --- C3: the base rows and the clause edges (plan §7.3 item 1) ---------------------------------------

/**
 * The value each M-set clause edge is filed at, by clause id and field. The filing's `lo`, `hi`
 * and `tolerance` hold ONE number (`filed.ts`), while M1, M2 and M9 measure each league (and M9
 * each row) apart, so each rule says which single number it files; the per-league (and per-row)
 * figures stay in the M block beside it, filed in the same commit:
 *
 *  - **the B1 edges** (s1.S.pressure, s1.window.pressure, s5b.pressure): B1 in points =
 *    100 x `m1Bound.B1` / `m1Bound.dropbacks`, the one filed quantity (deviation O1: one B1 in all
 *    three uses; `m1Bound` is M1 on gen seed set 1). It is the largest of the four league-and-set
 *    figures in `M.M1`, so on flat it is the looser bound;
 *  - **s2.m2** (reported, never graded): `lo` and `hi` are the smaller and the larger of the two
 *    leagues' counter-forced shares under shape S (`M.M2.<league>["S-theta11-window"]`), so the one
 *    interval holds both leagues' figure;
 *  - **M9's tolerances** (s8a.q1q3, acc.q1q3 and their `.passRate` and `.timeToThrow` clauses):
 *    one clause per row, each filed with its own row's Q1/Q3 tolerance in its own unit (review F3):
 *    the throwaway clauses (comparator `situation_q1q3_last_two`, a throwaway row in percent) and
 *    the pass-rate clauses in points (100 x `M.M9.<league>.rows.<row>.Q1Q3_END.tolerance`), the
 *    time-to-throw clauses in seconds; each M9 figure is already the larger of the two seed sets
 *    (deviation O10), and the clause files the larger of the two leagues.
 */
export type ClauseEdge = "lo" | "hi" | "tolerance";

export interface C3Inputs {
  readonly m1Bound: { readonly B1: number; readonly dropbacks: number };
  readonly M2: JsonValue;
  readonly M9: JsonValue;
}

export function b1Points(m1: C3Inputs["m1Bound"]): number {
  if (!(m1.dropbacks > 0)) throw new Error("C3: the M1 bound has no dropbacks");
  return (100 * m1.B1) / m1.dropbacks;
}

function m2SShare(M2: JsonValue, league: Step0League): number {
  const v = (M2 as Record<string, Record<string, { counterFarSharePct?: unknown }>> | null)?.[league]?.[ARM_S.id]?.counterFarSharePct;
  if (typeof v !== "number") throw new Error(`C3: M.M2.${league}["${ARM_S.id}"].counterFarSharePct is not filed`);
  return v;
}

/** M9's Q1/Q3 tolerance for one row on one league, as M9 files it (a fraction for the rates, seconds for time to throw). */
function m9Q1Q3Tolerance(M9: JsonValue, league: Step0League, row: "pass_rate" | "throwaway_rate" | "time_to_throw"): number {
  const v = (M9 as Record<string, { rows?: Record<string, Record<string, { tolerance?: unknown }>> }> | null)?.[league]?.rows?.[row]?.["Q1Q3_END"]?.tolerance;
  if (typeof v !== "number") throw new Error(`C3: M.M9.${league}.rows.${row}.Q1Q3_END.tolerance is not filed`);
  return v;
}

/** The larger league's M9 Q1/Q3 tolerance for one row, in the clause's unit: points for a rate, seconds for time to throw (review F3). */
function m9Q1Q3Clause(row: "pass_rate" | "throwaway_rate" | "time_to_throw"): (x: C3Inputs) => number {
  const scale = row === "time_to_throw" ? 1 : 100;
  return (x) => Math.max(scale * m9Q1Q3Tolerance(x.M9, "flat", row), scale * m9Q1Q3Tolerance(x.M9, "gen", row));
}

export const C3_CLAUSE_RULES: Readonly<Record<string, Readonly<Partial<Record<ClauseEdge, (x: C3Inputs) => number>>>>> = Object.freeze({
  "s1.S.pressure": { hi: (x) => 40 + b1Points(x.m1Bound) },
  "s1.window.pressure": { lo: (x) => -b1Points(x.m1Bound), hi: (x) => b1Points(x.m1Bound) },
  "s5b.pressure": { hi: (x) => 42 + b1Points(x.m1Bound) },
  "s2.m2": { lo: (x) => Math.min(m2SShare(x.M2, "flat"), m2SShare(x.M2, "gen")), hi: (x) => Math.max(m2SShare(x.M2, "flat"), m2SShare(x.M2, "gen")) },
  "s8a.q1q3": { tolerance: m9Q1Q3Clause("throwaway_rate") },
  "s8a.q1q3.passRate": { tolerance: m9Q1Q3Clause("pass_rate") },
  "s8a.q1q3.timeToThrow": { tolerance: m9Q1Q3Clause("time_to_throw") },
  "acc.q1q3": { tolerance: m9Q1Q3Clause("throwaway_rate") },
  "acc.q1q3.passRate": { tolerance: m9Q1Q3Clause("pass_rate") },
  "acc.q1q3.timeToThrow": { tolerance: m9Q1Q3Clause("time_to_throw") },
});

/** The M-set inputs the clause rules read, from a filing whose `m1Bound`, `M.M2` and `M.M9` are filed. */
export function c3InputsOf(file: FiledFile): C3Inputs {
  const { B1, dropbacks } = file.m1Bound;
  if (typeof B1 !== "number" || typeof dropbacks !== "number") throw new Error("C3: m1Bound.B1 and m1Bound.dropbacks must be filed before the clause edges");
  for (const id of ["M2", "M9"] as const) if (isPendingValue(file.M[id])) throw new Error(`C3: M.${id} must be filed before the clause edges`);
  return { m1Bound: { B1, dropbacks }, M2: file.M.M2 as JsonValue, M9: file.M.M9 as JsonValue };
}

const isPendingValue = (v: unknown): boolean => typeof v === "object" && v !== null && !Array.isArray(v) && "pending" in v;

/**
 * C3's fill: every pending `base.rows.<id>` from the base run, then every pending clause edge by
 * `C3_CLAUSE_RULES`. Run after `fillStep0` (the clause edges read the filed `m1Bound`, `M.M2` and
 * `M.M9`). A pending marker no rule names is refused, never guessed; a filed value is never
 * overwritten (`fillPending`).
 */
export function fillC3(file: FiledFile, base: Pick<Step0Result["base"], "rows">): FillOutcome {
  let out = file;
  const filled: string[] = [];
  const left: string[] = [];
  let inputs: C3Inputs | undefined;
  for (const { path, source } of pendingPaths(file)) {
    const parts = path.split(".");
    if (parts.length === 3 && parts[0] === "base" && parts[1] === "rows") {
      if (source !== "BASE") throw new Error(`C3: ${path} is pending ${source}, not BASE`);
      const v = base.rows[parts[2] as string];
      if (v === undefined) throw new Error(`C3: the base run has no value for ${path}`);
      out = fillPending(out, path, sanitize(v));
      filled.push(path);
    } else if (parts.length === 4 && parts[0] === "bands" && parts[1] === "clauses") {
      const clause = out.bands.clauses[Number(parts[2])];
      const edge = parts[3] as ClauseEdge;
      const rule = clause === undefined ? undefined : C3_CLAUSE_RULES[clause.id]?.[edge];
      if (rule === undefined) throw new Error(`C3: ${path} (${clause?.id ?? "no clause"}, pending ${source}) has no filed rule in C3_CLAUSE_RULES`);
      inputs ??= c3InputsOf(out);
      out = fillPending(out, path, rule(inputs));
      filled.push(`${path} (${clause!.id}.${edge})`);
    } else left.push(`${path} (pending ${source})`);
  }
  return { file: out, filled, left };
}

/**
 * The whole fill the command writes: `fillStep0`, then `fillC3`. Pure: it returns the filled filing
 * and writes nothing, and it refuses (throws, naming every field) when any pending field would be
 * left, so a partly filled filing is never saved (review finding CT-N5; plan §7.3: C3 fills every
 * one).
 */
export function completeFiling(
  file: FiledFile,
  result: Pick<Step0Result, "M" | "m1Bound"> & { readonly base: Pick<Step0Result["base"], "rows"> },
): { readonly file: FiledFile; readonly filled: readonly string[] } {
  const measured = fillStep0(file, result);
  const integrated = fillC3(measured.file, result.base);
  const left = pendingPaths(integrated.file).map(({ path, source }) => `${path} (pending ${source})`);
  if (left.length > 0) throw new Error(`the step-0 filing would still have ${String(left.length)} pending fields (plan §7.3: C3 fills every one): ${left.join(", ")}`);
  return { file: integrated.file, filled: [...measured.filled, ...integrated.filled] };
}

/** Loads the filing first, so a missing or invalid file is refused before anything is played. */
export function openFiling(path: string): FiledFile {
  if (!existsSync(path)) throw new Error(`the step-0 filing ${path} does not exist (S4 writes reports/adr-089-step0.filed.json)`);
  return loadFiled(path);
}

// --- the command ----------------------------------------------------------------------------------

function brief(result: Step0Result): string {
  const lines: string[] = [];
  const b = result.m1Bound;
  lines.push(`M1 (gen set 1): E ${b.E.toFixed(2)}, SD ${b.SD.toFixed(2)}, B1 ${b.B1.toFixed(2)}, H ${String(b.H)} of ${String(b.dropbacks)} dropbacks`);
  for (const league of STEP0_LEAGUES) {
    const m3 = (result.M.M3 as { sim: Record<string, { splitPct: unknown; unsplitPct: unknown; sacks: number }> }).sim[league];
    const m4 = (result.M.M4 as Record<string, { multiCause: number; firstNonClean: number; multiCauseSharePct: number }>)[league];
    lines.push(`${league}: M3 split ${JSON.stringify(m3?.splitPct)} unsplit ${JSON.stringify(m3?.unsplitPct)} over ${String(m3?.sacks)} sacks; M4 ${String(m4?.multiCause)} of ${String(m4?.firstNonClean)} (${String(m4?.multiCauseSharePct)}%)`);
  }
  return lines.join("\n");
}

export async function pocketCommand(argv: readonly string[]): Promise<void> {
  const log = (line: string): void => {
    process.stderr.write(`${line}\n`);
  };
  // ADR-089 step 8b (M.22, AM-29): its own lane, read the same way.
  if (argv[argv.indexOf("--step") + 1] === "8b" && argv.includes("--step")) {
    const { step8bCommand } = await import("./step8bCommand.js");
    step8bCommand(argv, log);
    return;
  }
  // ADR-089 M.29, the throwing-window step (AM-31): its own lane, read before `--digests` and `--grade` are anyone else's.
  if (argv.includes("--window")) {
    const { windowCommand } = await import("./windowCommand.js");
    windowCommand(argv, log);
    return;
  }
  // ADR-089 M.42, the sack fix (AM-34): its own lane, read the same way.
  if (argv.includes("--chase")) {
    const { chaseCommand } = await import("./chaseCommand.js");
    chaseCommand(argv, log);
    return;
  }
  // ADR-089 M.34, the passer's timing step (AM-32): its own lane, read the same way.
  if (argv.includes("--timing")) {
    const { timingCommand } = await import("./timingCommand.js");
    timingCommand(argv, log);
    return;
  }
  // ADR-089 step 9 (M.26, AM-30): its own lane, read the same way.
  if (argv[argv.indexOf("--step") + 1] === "9" && argv.includes("--step")) {
    const { step9Command } = await import("./step9Command.js");
    step9Command(argv, log);
    return;
  }
  // ADR-089 step 8a (M.20, AM-28): its own lane, read before `--digests` and `--grade` are anyone else's.
  if (argv[argv.indexOf("--step") + 1] === "8a" && argv.includes("--step")) {
    const { step8aCommand } = await import("./step8aCommand.js");
    step8aCommand(argv, log);
    return;
  }
  // ADR-089 M.17's judgment (AM-27): its own lane too, read before `--digests` is anyone else's.
  if (argv.includes("--judgment")) {
    const { judgmentCommand } = await import("./judgmentCommand.js");
    judgmentCommand(argv, log);
    return;
  }
  // R-1 for the named 6-second builds (pocket-1.s6l, pocket-1.s7l): its own lane, not a step's.
  if (argv.includes("--named")) {
    const { namedDigestsCommand } = await import("./namedDigests.js");
    namedDigestsCommand(argv, log);
    return;
  }
  const args = parsePocketArgs(argv);
  if (typeof args.step === "string") {
    if (args.reselect === true) {
      // R-7's second process loads only the recomputation (reselectCommand.ts), never selection.ts.
      const { reselectFromFile } = await import("./reselectCommand.js");
      const { AMENDMENTS_PATH } = await import("./amendments.js");
      const pkg = fileURLToPath(new URL("../..", import.meta.url));
      process.stdout.write(`${reselectFromFile(args.from!, resolve(pkg, FILED_PATH), resolve(pkg, AMENDMENTS_PATH), undefined, args.firstPass).join("\n")}\n`);
      return;
    }
    if (args.step === "5b") {
      // The first pass plays the sudden clock's points (N1 to N9 and JF), and the second pass's grade its
      // interim replays; both are refused before anything plays (ADR-089 M.12). The distance pass, the tune
      // round, R-1 at the selection commit, and the second pass's plays and fresh bases stand on shape L.
      const b = args as Step5bArgs;
      if (b.tune !== true && b.distance !== true) {
        if (b.pass === 2) {
          if (b.digests !== true && b.freshBase === undefined && (b.report !== undefined || b.out !== undefined)) refuseShapeS("pocket --step 5b --pass 2, the grade (its interim replays)");
        } else if (b.freshBase === undefined) refuseShapeS("pocket --step 5b --pass 1");
      }
      // The relocated 5b's harness (step5b.ts) is loaded only for 5b; its gate refuses while the L lift is not in.
      if ((args as Step5bArgs).tune === true) {
        const { tuneCommand } = await import("./step5bTune.js");
        await tuneCommand(args as Step5bArgs, log);
        return;
      }
      if ((args as Step5bArgs).distance === true) {
        const { distanceCommand } = await import("./step5bDistance.js");
        await distanceCommand(args as Step5bArgs, log);
        return;
      }
      // R-1 at the selection commit (AM-25).
      if ((args as Step5bArgs).pass === 2 && (args as Step5bArgs).digests === true) {
        const { selectionDigestsCommand } = await import("./step5bSecond.js");
        selectionDigestsCommand(args as Step5bArgs, log);
        return;
      }
      // The second pass's grade and records (AM-25; M.12 R32): --report and --out, no --fresh-base.
      if ((args as Step5bArgs).pass === 2 && (args as Step5bArgs).freshBase === undefined && ((args as Step5bArgs).report !== undefined || (args as Step5bArgs).out !== undefined)) {
        const { pass2GradeCommand } = await import("./step5bSecondGrade.js");
        pass2GradeCommand(args as Step5bArgs, log);
        return;
      }
      // The second pass's plays and its fresh bases (AM-25).
      if ((args as Step5bArgs).pass === 2 || (args as Step5bArgs).freshBase !== undefined) {
        const { pass2Command } = await import("./step5bPass2.js");
        pass2Command(args as Step5bArgs, log);
        return;
      }
      const { step5bCommand } = await import("./step5b.js");
      await step5bCommand(args as Step5bArgs, log);
      return;
    }
    // Step 5a plays the sudden clock's arms.
    refuseShapeS(`pocket --step ${args.step}`);
    // Step 5's harness (step5.ts, which loads step4.ts) is loaded only for step 5.
    const { step5Command } = await import("./step5.js");
    await step5Command(args as Step5Args, log);
    return;
  }
  // Steps 1 to 4, 6 and 7 play the sudden clock's arms, so each refuses before anything plays.
  if (args.step !== 0) refuseShapeS(`pocket --step ${String(args.step)}`);
  if (args.step === 6) {
    // Step 6's gate and harness (step6.ts) are loaded only for step 6; the gate is open in this build (pocket-1.s6 recorded).
    const { step6Command } = await import("./step6.js");
    await step6Command(args, log);
    return;
  }
  if (args.step === 7) {
    // Step 7's gate (step7.ts) is loaded only for step 7; it refuses in this build, naming what it waits for.
    const { step7Command } = await import("./step7.js");
    await step7Command(args, log);
    return;
  }
  if (args.step === 1) {
    // Step 1's harness (step1.ts) is loaded only for step 1. Step 0 does load arms.ts (isRunIdOf,
    // for --arms), but the arm table and the design bundle are built only on first use (review NPC-5).
    const { step1Command } = await import("./step1.js");
    await step1Command(args, log);
    return;
  }
  if (args.step === 2) {
    // Step 2's harness (step2.ts, which loads step1.ts) is loaded only for step 2.
    const { step2Command } = await import("./step2.js");
    await step2Command(args, log);
    return;
  }
  if (args.step === 3) {
    // Step 3's harness (step3.ts, which loads step1.ts and step2.ts) is loaded only for step 3.
    const { step3Command } = await import("./step3.js");
    await step3Command(args, log);
    return;
  }
  if (args.step === 4) {
    // Step 4's harness (step4.ts, which loads step3.ts) is loaded only for step 4.
    const { step4Command } = await import("./step4.js");
    await step4Command(args, log);
    return;
  }
  const filing = args.writeFiled === undefined ? undefined : openFiling(args.writeFiled);
  const result = await runStep0({ log });
  process.stdout.write(`${brief(result)}\n\n`);
  process.stdout.write(`${renderStepReport(result.base.report).join("\n")}\n`);
  if (args.out !== undefined) {
    mkdirSync(dirname(args.out), { recursive: true });
    writeFileSync(args.out, `${JSON.stringify(result, null, 2)}\n`);
    log(`pocket: wrote ${args.out}`);
  }
  if (filing !== undefined && args.writeFiled !== undefined) {
    // Complete or nothing: completeFiling refuses before anything is written (review CT-N5).
    const { file, filled } = completeFiling(filing, result);
    saveFiled(args.writeFiled, file);
    log(`pocket: filled ${String(filled.length)} pending fields of ${args.writeFiled}: ${filled.join(", ")}`);
  }
}
