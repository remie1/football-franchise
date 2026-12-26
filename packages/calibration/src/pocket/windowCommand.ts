/**
 * ADR-089 THE THROWING-WINDOW STEP: THE COMMAND (M.29; AM-31). Its own lane of `pocket`.
 *
 *   pocket -- --window [--shard i/n] [--arms Z0,Z4] [--seed-set 1|2]
 *   pocket -- --window --digests --out <file.json>
 *   pocket -- --window --grade
 *
 * The plays and R-1 run before the build is named; then, once P33 has landed, `pocket-1.s9w` is named, its pins recorded
 * and the grade run (commit its records). `--cache <dir>` moves the cache (default `data-cache/pocket-window`).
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
import { windowNamed, WINDOW_ARM_IDS, WINDOW_RULES } from "./windowArms.js";
import { gradeWindow, recordKeyW, renderWindowReport, type Step9ArmsJson, type TermDials } from "./windowGrade.js";
import {
  cachedWindowProblems, preflightWindow, runWindow, runWindowDigests, windowArmsAt, windowCacheDir, windowFileOf, WINDOW_CACHE_DIR, WINDOW_DIRTY_REFUSAL,
  WINDOW_PKG_ROOT, WINDOW_RECORDS, type WindowRecord,
} from "./windowRun.js";

export const WINDOW_USAGE = "pocket -- --window ([--shard i/n] [--arms Z0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";
export const STEP9_RECORD_JSON = "reports/adr-089-step9.json";

export interface WindowArgs {
  readonly mode: "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseWindowArgs(argv: readonly string[], cwd: string = process.cwd()): WindowArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--window", "--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${WINDOW_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--window"] === undefined) throw new SyntaxError(WINDOW_USAGE);
  if (flags["--digests"] !== undefined && flags["--grade"] !== undefined) throw new SyntaxError(`--digests and --grade are different runs (${WINDOW_USAGE})`);
  const mode: WindowArgs["mode"] = flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${WINDOW_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${WINDOW_USAGE})`);
  let shard: WindowArgs["shard"];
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
    ...(typeof flags["--arms"] === "string" ? { arms: flags["--arms"].split(",") } : {}),
    ...(shard === undefined ? {} : { shard }),
    ...(seedSet === undefined ? {} : { seedSet }),
    ...(typeof flags["--out"] === "string" ? { out: resolve(cwd, flags["--out"]) } : {}),
    ...(typeof flags["--cache"] === "string" ? { cache: resolve(cwd, flags["--cache"]) } : {}),
  };
}

/** `POCKET_1_S9W_PINS`, once recorded in `namedPins.ts`. */
export const windowPins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S9W_PINS"];

export const WINDOW_NO_PINS_REFUSAL = `pocket --window --grade: refused: the grade waits for ${WINDOW_RULES} to be named (the owner's contracts edit P33) and its pins recorded (POCKET_1_S9W_PINS). Nothing was written`;

export function windowRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --window --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; the window step's records are final once written. Nothing was written`;
}

export interface WindowCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
}

export function windowCommand(argv: readonly string[], log: (line: string) => void, o: WindowCommandOptions = {}): void {
  const args = parseWindowArgs(argv);
  const pkgRoot = o.pkgRoot ?? WINDOW_PKG_ROOT;
  const filedPath = join(WINDOW_PKG_ROOT, FILED_PATH);
  const records = WINDOW_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(WINDOW_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(WINDOW_DIRTY_REFUSAL);
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(windowRecordsExistRefusal(there));
    const named = "named" in o ? o.named === true : windowNamed();
    if (!named || ("pins" in o ? o.pins : windowPins()) === undefined) throw new Error(WINDOW_NO_PINS_REFUSAL);
  }
  const preflight = preflightWindow(filedPath, join(WINDOW_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, WINDOW_CACHE_DIR);
  if (args.mode === "play") {
    const r = runWindow({
      env, preflight, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket window: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    if (closed.length > 0 || records.includes(out) || STEP9_RECORDS.some((r) => join(pkgRoot, r) === out)) {
      throw new Error("pocket --window --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    }
    const result = runWindowDigests({ env, preflight, log });
    writeAtomic(out, jsonText(result));
    log(`pocket window digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = windowArmsAt(preflight);
  const dir = windowCacheDir(cacheParent, env);
  const got = new Map<string, WindowRecord>();
  for (const id of WINDOW_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = windowFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as WindowRecord;
      const problems = cachedWindowProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --window --grade: the cached ${recordKeyW(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKeyW(id, seedSet), record);
    }
  }
  const step9 = JSON.parse(readFileSync(join(WINDOW_PKG_ROOT, STEP9_RECORD_JSON), "utf8")) as { readonly arms: Step9ArmsJson };
  const w = armOf("Z0").tunables.qb.window;
  const term: TermDials = { baseline: w.baseline, accuracyDivisor: w.accuracyDivisor, armStrengthDivisor: w.armStrengthDivisor, touchDivisor: w.touchDivisor };
  const grade = gradeWindow({ records: got, term, step9: step9.arms, amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit });
  writeAtomic(records[0]!, renderWindowReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket window: ${String(grade.misses.length)} miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
