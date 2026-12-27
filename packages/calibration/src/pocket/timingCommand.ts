/**
 * ADR-089 THE PASSER'S TIMING STEP: THE COMMAND (M.34; AM-32). Its own lane of `pocket`.
 *
 *   pocket -- --timing --fit
 *   pocket -- --timing [--shard i/4] [--arms X0,X3] [--seed-set 1|2]
 *   pocket -- --timing --digests --out <file.json>
 *   pocket -- --timing --grade
 *   pocket -- --timing --pass 2 [...the same, without --fit]
 *
 * `--pass 2` is the narrowed hurry's second pass (M.37; AM-33): X0, X1, X4 and X5, its own cache and records, the fit's
 * route times unchanged.
 *
 * The order: the fit (commit its record); R-1 at the commit that names `pocket-1.s9t` (P34 having landed); its pins are
 * recorded, then the plays and the grade run (commit its records). `--cache <dir>` moves the cache (default
 * `data-cache/pocket-timing`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import * as namedPins from "./namedPins.js";
import { jsonText, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites } from "./step5b.js";
import { STEP9_RECORDS } from "./step9Run.js";
import { WINDOW_RECORDS } from "./windowRun.js";
import {
  buildTimingArm, readTimingFit, TIMING_ARM_IDS, TIMING_FIT_FILE, TIMING_NO_FIT_REFUSAL, TIMING_PASS2_AMENDMENTS_PIN, TIMING_PASS2_ARM_IDS, TIMING_PASS2_ENTRY,
  TIMING_PASS2_RULES, TIMING_RULES, timingNamed, timingPass2Named, type ReadySeconds, type TimingFitRecord,
} from "./timingArms.js";
import { runTimingFit, timingFitExistsRefusal, TIMING_FIT_DIRTY_REFUSAL } from "./timingFit.js";
import { gradeTiming, gradeTimingPass2, recordKeyT, renderTimingReport, type WindowArmsJson } from "./timingGrade.js";
import {
  cachedTimingProblems, preflightTiming, runTiming, runTimingDigests, timingArmsAt, timingCacheDir, timingFileOf, TIMING_CACHE_DIR, TIMING_DIRTY_REFUSAL,
  TIMING_PASS2_CACHE_DIR, TIMING_PASS2_RECORDS, TIMING_PKG_ROOT, TIMING_RECORDS, type TimingRecord,
} from "./timingRun.js";
import type { TermDials } from "./windowGrade.js";

export const TIMING_USAGE = "pocket -- --timing [--pass 2] (--fit | [--shard i/n] [--arms X0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";
export const WINDOW_RECORD_JSON = "reports/adr-089-window.json";

export interface TimingArgs {
  readonly mode: "fit" | "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
  readonly pass: 1 | 2;
}

export function parseTimingArgs(argv: readonly string[], cwd: string = process.cwd()): TimingArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--shard", "--arms", "--seed-set", "--out", "--cache", "--pass"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--timing", "--fit", "--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${TIMING_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--timing"] === undefined) throw new SyntaxError(TIMING_USAGE);
  const modes = ["--fit", "--digests", "--grade"].filter((f) => flags[f] !== undefined);
  if (modes.length > 1) throw new SyntaxError(`${modes.join(" and ")} are different runs (${TIMING_USAGE})`);
  const mode: TimingArgs["mode"] = flags["--fit"] !== undefined ? "fit" : flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${TIMING_USAGE})`);
  if (flags["--pass"] !== undefined && flags["--pass"] !== "2") throw new SyntaxError("--pass takes 2 (the first pass is the default)");
  const pass: 1 | 2 = flags["--pass"] === "2" ? 2 : 1;
  if (pass === 2 && mode === "fit") throw new SyntaxError(`the second pass fits nothing: it plays the recorded route times (M.37 R111) (${TIMING_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${TIMING_USAGE})`);
  let shard: TimingArgs["shard"];
  if (typeof flags["--shard"] === "string") {
    const m = /^(\d+)\/(\d+)$/.exec(flags["--shard"]);
    if (m === null) throw new SyntaxError("--shard takes i/n");
    shard = { index: Number(m[1]), count: Number(m[2]) };
  }
  let seedSet: SeedSet | undefined;
  if (flags["--seed-set"] !== undefined) {
    if (flags["--seed-set"] !== "1" && flags["--seed-set"] !== "2") throw new SyntaxError("--seed-set takes 1 or 2");
    seedSet = Number(flags["--seed-set"]) as SeedSet;
  }
  return {
    mode,
    pass,
    ...(typeof flags["--arms"] === "string" ? { arms: flags["--arms"].split(",") } : {}),
    ...(shard === undefined ? {} : { shard }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(typeof flags["--out"] === "string" ? { out: resolve(cwd, flags["--out"]) } : {}),
    ...(typeof flags["--cache"] === "string" ? { cache: resolve(cwd, flags["--cache"]) } : {}),
  };
}

/** `POCKET_1_S9T_PINS`, once recorded in `namedPins.ts`. */
export const timingPins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S9T_PINS"];
/** The second pass's `POCKET_1_S9H_PINS`, once recorded. */
export const timingPass2Pins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S9H_PINS"];

export const TIMING_NO_PINS_REFUSAL = `pocket --timing --grade: refused: the grade waits for ${TIMING_RULES} to be named (contracts edit P34, the fit and R-1) and its pins recorded (POCKET_1_S9T_PINS). Nothing was written`;
export const TIMING_PASS2_NO_PINS_REFUSAL = `pocket --timing --pass 2 --grade: refused: the grade waits for ${TIMING_PASS2_RULES} to be named (after R-1) and its pins recorded (POCKET_1_S9H_PINS). Nothing was written`;

export function timingRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --timing --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; the timing step's records are final once written. Nothing was written`;
}

export interface TimingCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
  /** Tests only: the fit's record (default: the committed one). */
  readonly fit?: TimingFitRecord;
}

export function timingCommand(argv: readonly string[], log: (line: string) => void, o: TimingCommandOptions = {}): void {
  const args = parseTimingArgs(argv);
  const second = args.pass === 2;
  const lane = second ? "pocket --timing --pass 2" : "pocket --timing";
  const universe = second ? TIMING_PASS2_ARM_IDS : TIMING_ARM_IDS;
  const pkgRoot = o.pkgRoot ?? TIMING_PKG_ROOT;
  const filedPath = join(TIMING_PKG_ROOT, FILED_PATH);
  const records = (second ? TIMING_PASS2_RECORDS : TIMING_RECORDS).map((r) => join(pkgRoot, r));
  const fitPath = join(pkgRoot, TIMING_FIT_FILE);
  const env = o.env ?? step1Env(resolve(TIMING_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(args.mode === "fit" ? TIMING_FIT_DIRTY_REFUSAL : TIMING_DIRTY_REFUSAL);
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(timingRecordsExistRefusal(there));
    const named = "named" in o ? o.named === true : second ? timingPass2Named() : timingNamed();
    if (!named || ("pins" in o ? o.pins : second ? timingPass2Pins() : timingPins()) === undefined) throw new Error(second ? TIMING_PASS2_NO_PINS_REFUSAL : TIMING_NO_PINS_REFUSAL);
  }
  if (args.mode === "fit" && existsSync(fitPath)) throw new Error(timingFitExistsRefusal(fitPath));
  const fit = args.mode === "fit" ? undefined : (o.fit ?? readTimingFit(fitPath));
  if (args.mode !== "fit" && fit === undefined) throw new Error(TIMING_NO_FIT_REFUSAL);
  const amendmentsPath = join(TIMING_PKG_ROOT, AMENDMENTS_PATH);
  const preflight = second ? preflightTiming(filedPath, amendmentsPath, TIMING_PASS2_ENTRY, TIMING_PASS2_AMENDMENTS_PIN) : preflightTiming(filedPath, amendmentsPath);
  const cacheParent = args.cache ?? join(pkgRoot, second ? TIMING_PASS2_CACHE_DIR : TIMING_CACHE_DIR);
  if (args.mode === "fit") {
    const armAt = (readySeconds: ReadySeconds) => buildTimingArm("X3", { feel: preflight.pre.feel, outs: preflight.pre.step6Answers, readySeconds, harness: true });
    const start = buildTimingArm("X0", { feel: preflight.pre.feel, outs: preflight.pre.step6Answers }).tunables.route.readySeconds;
    const r = runTimingFit({ env, amendments: preflight.amendments, arm: armAt, start, cacheParent, out: fitPath, log });
    log(`pocket timing fit: kept play ${String(r.record.kept.k)} (${String(r.played)} played, ${String(r.cached)} cached); wrote ${fitPath}. Commit it`);
    return;
  }
  if (args.mode === "play") {
    const r = runTiming({
      env, preflight, cacheParent, log, fit: fit!, universe,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket timing: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    const committed = [fitPath, ...[...TIMING_RECORDS, ...TIMING_PASS2_RECORDS, ...STEP9_RECORDS, ...WINDOW_RECORDS].map((r) => join(pkgRoot, r))];
    if (closed.length > 0 || committed.includes(out)) {
      throw new Error(`${lane} --digests: --out would write over a committed record, which is never edited. Write elsewhere`);
    }
    const result = runTimingDigests({ env, preflight, fit: fit!, log, universe });
    writeAtomic(out, jsonText(result));
    log(`pocket timing digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = timingArmsAt(preflight, fit!);
  const dir = timingCacheDir(cacheParent, env);
  const got = new Map<string, TimingRecord>();
  for (const id of universe) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = timingFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as TimingRecord;
      const problems = cachedTimingProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`${lane} --grade: the cached ${recordKeyT(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKeyT(id, seedSet), record);
    }
  }
  const window = JSON.parse(readFileSync(join(TIMING_PKG_ROOT, WINDOW_RECORD_JSON), "utf8")) as { readonly arms: WindowArmsJson };
  const w = armOf("X0").tunables.qb.window;
  const term: TermDials = { baseline: w.baseline, accuracyDivisor: w.accuracyDivisor, armStrengthDivisor: w.armStrengthDivisor, touchDivisor: w.touchDivisor };
  const input = { records: got, term, window: window.arms, fit: fit!, amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit };
  const grade = second
    ? gradeTimingPass2({ ...input, firstPass: (JSON.parse(readFileSync(join(TIMING_PKG_ROOT, TIMING_RECORDS[1]), "utf8")) as { readonly arms: Readonly<Record<string, unknown>> }).arms })
    : gradeTiming(input);
  writeAtomic(records[0]!, renderTimingReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket timing: ${String(grade.misses.length)} miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
