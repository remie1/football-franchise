/**
 * ADR-089 THE SACK FIX: THE COMMAND (M.42; AM-34). Its own lane of `pocket`.
 *
 *   pocket -- --chase [--shard i/4] [--arms SF0,SF3] [--seed-set 1|2]
 *   pocket -- --chase --digests --out <file.json>
 *   pocket -- --chase --grade
 *
 * The order: R-1 at the commit that names `pocket-1.s9c`; its pins are recorded; then the plays and the grade (commit its
 * records). `--cache <dir>` moves the cache (default `data-cache/pocket-chase`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { CHASE_ARM_IDS, CHASE_RULES, chaseNamed } from "./chaseArms.js";
import { gradeChase, recordKeyC, renderChaseReport, type TimingPass2ArmsJson } from "./chaseGrade.js";
import {
  cachedChaseProblems, CHASE_CACHE_DIR, CHASE_DIRTY_REFUSAL, CHASE_PKG_ROOT, CHASE_RECORDS, chaseArmsAt, chaseCacheDir, chaseFileOf,
  preflightChase, runChase, runChaseDigests, type ChaseRecord,
} from "./chaseRun.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import * as namedPins from "./namedPins.js";
import { jsonText, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites } from "./step5b.js";
import { TIMING_PASS2_RECORDS, TIMING_RECORDS } from "./timingRun.js";

export const CHASE_USAGE = "pocket -- --chase ([--shard i/n] [--arms SF0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";

export interface ChaseArgs {
  readonly mode: "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseChaseArgs(argv: readonly string[], cwd: string = process.cwd()): ChaseArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--chase", "--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${CHASE_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--chase"] === undefined) throw new SyntaxError(CHASE_USAGE);
  if (flags["--digests"] !== undefined && flags["--grade"] !== undefined) throw new SyntaxError(`--digests and --grade are different runs (${CHASE_USAGE})`);
  const mode: ChaseArgs["mode"] = flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${CHASE_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${CHASE_USAGE})`);
  let shard: ChaseArgs["shard"];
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

/** `POCKET_1_S9C_PINS`, once recorded in `namedPins.ts`. */
export const chasePins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S9C_PINS"];

export const CHASE_NO_PINS_REFUSAL = `pocket --chase --grade: refused: the grade waits for ${CHASE_RULES} to be named (after R-1) and its pins recorded (POCKET_1_S9C_PINS). Nothing was written`;

export function chaseRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --chase --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; the sack fix's records are final once written. Nothing was written`;
}

export interface ChaseCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
}

export function chaseCommand(argv: readonly string[], log: (line: string) => void, o: ChaseCommandOptions = {}): void {
  const args = parseChaseArgs(argv);
  const pkgRoot = o.pkgRoot ?? CHASE_PKG_ROOT;
  const filedPath = join(CHASE_PKG_ROOT, FILED_PATH);
  const records = CHASE_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(CHASE_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(CHASE_DIRTY_REFUSAL);
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(chaseRecordsExistRefusal(there));
    const named = "named" in o ? o.named === true : chaseNamed();
    if (!named || ("pins" in o ? o.pins : chasePins()) === undefined) throw new Error(CHASE_NO_PINS_REFUSAL);
  }
  const preflight = preflightChase(filedPath, join(CHASE_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, CHASE_CACHE_DIR);
  if (args.mode === "play") {
    const r = runChase({
      env, preflight, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket chase: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    const committed = [...CHASE_RECORDS, ...TIMING_RECORDS, ...TIMING_PASS2_RECORDS].map((r) => join(pkgRoot, r));
    if (closed.length > 0 || committed.includes(out)) throw new Error("pocket --chase --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    const result = runChaseDigests({ env, preflight, log });
    writeAtomic(out, jsonText(result));
    log(`pocket chase digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = chaseArmsAt(preflight);
  const dir = chaseCacheDir(cacheParent, env);
  const got = new Map<string, ChaseRecord>();
  for (const id of CHASE_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = chaseFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as ChaseRecord;
      const problems = cachedChaseProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --chase --grade: the cached ${recordKeyC(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKeyC(id, seedSet), record);
    }
  }
  const pass2 = (JSON.parse(readFileSync(join(CHASE_PKG_ROOT, TIMING_PASS2_RECORDS[1]), "utf8")) as { readonly arms: TimingPass2ArmsJson }).arms;
  const grade = gradeChase({ records: got, term: armOf("SF0").tunables.qb.window, pass2, amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit });
  writeAtomic(records[0]!, renderChaseReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket chase: ${String(grade.misses.length)} miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
