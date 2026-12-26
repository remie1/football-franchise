/**
 * ADR-089 STEP 8b: THE COMMAND (M.22; AM-29). Its own lane of `pocket`.
 *
 *   pocket -- --step 8b [--shard i/n] [--arms V0,V5] [--seed-set 1|2]
 *   pocket -- --step 8b --digests --out <file.json>
 *   pocket -- --step 8b --grade
 *
 * In order: name `pocket-1.s8b`; R-1 in two processes; its pins; the plays in shards; the grade (commit its records).
 * `--cache <dir>` moves the cache (default `data-cache/pocket-step8b`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import * as namedPins from "./namedPins.js";
import { openFiling } from "./step0.js";
import { jsonText, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites } from "./step5b.js";
import { STEP8B_ARM_IDS, STEP8B_RULES, step8bNamed } from "./step8bArms.js";
import { gradeStep8b, recordKey8b, renderStep8bReport, type Step8aArmsJson, type Step8bBounds } from "./step8bGrade.js";
import {
  cachedStep8bProblems, preflightStep8b, runStep8b, runStep8bDigests, step8bArmsAt, step8bCacheDir, step8bFileOf, STEP8B_CACHE_DIR, STEP8B_DIRTY_REFUSAL, 
  STEP8B_PKG_ROOT, STEP8B_RECORDS, type Step8bRecord,
} from "./step8bRun.js";

export const STEP8B_USAGE = "pocket -- --step 8b ([--shard i/n] [--arms V0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";
export const STEP8A_RECORD_JSON = "reports/adr-089-step8a.json";

export interface Step8bArgs {
  readonly mode: "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseStep8bArgs(argv: readonly string[], cwd: string = process.cwd()): Step8bArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--step", "--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${STEP8B_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--step"] !== "8b") throw new SyntaxError(STEP8B_USAGE);
  if (flags["--digests"] !== undefined && flags["--grade"] !== undefined) throw new SyntaxError(`--digests and --grade are different runs (${STEP8B_USAGE})`);
  const mode: Step8bArgs["mode"] = flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${STEP8B_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${STEP8B_USAGE})`);
  let shard: Step8bArgs["shard"];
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

/** `POCKET_1_S8B_PINS`, once recorded in `namedPins.ts`. */
export const step8bPins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S8B_PINS"];

export const STEP8B_NO_PINS_REFUSAL = `pocket --step 8b --grade: refused: the grade waits for ${STEP8B_RULES} to be named and its pins recorded (POCKET_1_S8B_PINS; R68). Nothing was written`;

export function step8bRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --step 8b --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; step 8b's records are final once written. Nothing was written`;
}

export interface Step8bCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
}

export function step8bCommand(argv: readonly string[], log: (line: string) => void, o: Step8bCommandOptions = {}): void {
  const args = parseStep8bArgs(argv);
  const pkgRoot = o.pkgRoot ?? STEP8B_PKG_ROOT;
  const filedPath = join(STEP8B_PKG_ROOT, FILED_PATH);
  const records = STEP8B_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(STEP8B_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(STEP8B_DIRTY_REFUSAL);
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(step8bRecordsExistRefusal(there));
    if (!(o.named ?? step8bNamed()) || ("pins" in o ? o.pins : step8bPins()) === undefined) throw new Error(STEP8B_NO_PINS_REFUSAL);
  }
  const preflight = preflightStep8b(filedPath, join(STEP8B_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, STEP8B_CACHE_DIR);
  if (args.mode === "play") {
    const r = runStep8b({
      env, preflight, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket step 8b: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    if (closed.length > 0 || records.includes(out)) throw new Error("pocket --step 8b --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    const result = runStep8bDigests({ env, preflight, log });
    writeAtomic(out, jsonText(result));
    log(`pocket step 8b digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = step8bArmsAt(preflight);
  const dir = step8bCacheDir(cacheParent, env);
  const got = new Map<string, Step8bRecord>();
  for (const id of STEP8B_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = step8bFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as Step8bRecord;
      const problems = cachedStep8bProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 8b --grade: the cached ${recordKey8b(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKey8b(id, seedSet), record);
    }
  }
  const filing = openFiling(filedPath);
  const bound = (id: string, side: "lo" | "hi"): number => {
    const v = (filing.bands.clauses.find((x) => x.id === id) as unknown as Readonly<Record<string, unknown>> | undefined)?.[side];
    if (typeof v !== "number") throw new Error(`pocket --step 8b --grade: ${id}'s ${side} is not filed in the step-0 filing. Nothing was written`);
    return v;
  };
  const bounds: Step8bBounds = { thirdDownLo: bound("s8b.thirdDown", "lo"), p2sLo: bound("s8b.p2sBySituation", "lo"), p2sHi: bound("s8b.p2sBySituation", "hi") };
  const step8a = JSON.parse(readFileSync(join(STEP8B_PKG_ROOT, STEP8A_RECORD_JSON), "utf8")) as { readonly arms: Step8aArmsJson };
  const grade = gradeStep8b({ records: got, bounds, step8a: step8a.arms, amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit });
  writeAtomic(records[0]!, renderStep8bReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket step 8b: ${String(grade.misses.length)} graded miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
