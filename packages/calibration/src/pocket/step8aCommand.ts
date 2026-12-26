/**
 * ADR-089 STEP 8a: THE COMMAND (M.20; AM-28). Its own lane of `pocket`.
 *
 *   pocket -- --step 8a [--shard i/n] [--arms U0,U3] [--seed-set 1|2]
 *   pocket -- --step 8a --digests --out <file.json>
 *   pocket -- --step 8a --grade
 *
 * In order: name `pocket-1.s8a`; R-1 in two processes; its pins; the plays in shards; the grade (commit its records).
 * `--cache <dir>` moves the cache (default `data-cache/pocket-step8a`).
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
import { STEP8A_ARM_IDS, STEP8A_RULES, step8aNamed } from "./step8aArms.js";
import { gradeStep8a, Q1Q3_CLAUSES, recordKey8a, renderStep8aReport, type JudgmentArmsJson, type OffRecord } from "./step8aGrade.js";
import {
  cachedStep8aProblems, preflightStep8a, runStep8a, runStep8aDigests, step8aArmsAt, step8aCacheDir, step8aFileOf, STEP8A_CACHE_DIR, STEP8A_DIRTY_REFUSAL, 
  STEP8A_PKG_ROOT, STEP8A_RECORDS, type Step8aRecord,
} from "./step8aRun.js";

export const STEP8A_USAGE = "pocket -- --step 8a ([--shard i/n] [--arms U0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";
export const JUDGMENT_RECORD_JSON = "reports/adr-089-judgment.json";

export interface Step8aArgs {
  readonly mode: "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseStep8aArgs(argv: readonly string[], cwd: string = process.cwd()): Step8aArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--step", "--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${STEP8A_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--step"] !== "8a") throw new SyntaxError(STEP8A_USAGE);
  if (flags["--digests"] !== undefined && flags["--grade"] !== undefined) throw new SyntaxError(`--digests and --grade are different runs (${STEP8A_USAGE})`);
  const mode: Step8aArgs["mode"] = flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${STEP8A_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${STEP8A_USAGE})`);
  let shard: Step8aArgs["shard"];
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

/** `POCKET_1_S8A_PINS` and `POCKET_1_S8A_OFF`, once recorded in `namedPins.ts`. */
const recorded = (name: string): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)[name];
export const step8aPins = (): unknown => recorded("POCKET_1_S8A_PINS");
export const step8aOff = (): OffRecord | undefined => recorded("POCKET_1_S8A_OFF") as OffRecord | undefined;

export const STEP8A_NO_PINS_REFUSAL = `pocket --step 8a --grade: refused: the grade waits for ${STEP8A_RULES} to be named and its pins and OFF evidence recorded (POCKET_1_S8A_PINS, POCKET_1_S8A_OFF; R58). Nothing was written`;

export function step8aRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --step 8a --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; step 8a's records are final once written. Nothing was written`;
}

export interface Step8aCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
  readonly off?: OffRecord;
}

export function step8aCommand(argv: readonly string[], log: (line: string) => void, o: Step8aCommandOptions = {}): void {
  const args = parseStep8aArgs(argv);
  const pkgRoot = o.pkgRoot ?? STEP8A_PKG_ROOT;
  const filedPath = join(STEP8A_PKG_ROOT, FILED_PATH);
  const records = STEP8A_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(STEP8A_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(STEP8A_DIRTY_REFUSAL);
  const off = o.off ?? step8aOff();
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(step8aRecordsExistRefusal(there));
    if (!(o.named ?? step8aNamed()) || ("pins" in o ? o.pins : step8aPins()) === undefined || off === undefined) throw new Error(STEP8A_NO_PINS_REFUSAL);
  }
  const preflight = preflightStep8a(filedPath, join(STEP8A_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, STEP8A_CACHE_DIR);
  if (args.mode === "play") {
    const r = runStep8a({
      env, preflight, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket step 8a: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    if (closed.length > 0 || records.includes(out)) throw new Error("pocket --step 8a --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    const result = runStep8aDigests({ env, preflight, log });
    writeAtomic(out, jsonText(result));
    log(`pocket step 8a digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = step8aArmsAt(preflight);
  const dir = step8aCacheDir(cacheParent, env);
  const got = new Map<string, Step8aRecord>();
  for (const id of STEP8A_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = step8aFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as Step8aRecord;
      const problems = cachedStep8aProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 8a --grade: the cached ${recordKey8a(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKey8a(id, seedSet), record);
    }
  }
  const filing = openFiling(filedPath);
  const tolerances = Object.fromEntries(
    Q1Q3_CLAUSES.map((c) => {
      const tol = filing.bands.clauses.find((x) => x.id === c.id)?.tolerance;
      if (typeof tol !== "number") throw new Error(`pocket --step 8a --grade: ${c.id}'s tolerance is not filed in the step-0 filing. Nothing was written`);
      return [c.id, tol];
    }),
  );
  const judgment = JSON.parse(readFileSync(join(STEP8A_PKG_ROOT, JUDGMENT_RECORD_JSON), "utf8")) as { readonly arms: JudgmentArmsJson };
  const grade = gradeStep8a({ records: got, tolerances, off: off!, q1: judgment.arms, amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit });
  writeAtomic(records[0]!, renderStep8aReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket step 8a: ${String(grade.misses.length)} graded miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
