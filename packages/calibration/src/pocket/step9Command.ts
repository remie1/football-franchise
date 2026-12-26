/**
 * ADR-089 STEP 9: THE COMMAND (M.26; AM-30). Its own lane of `pocket`.
 *
 *   pocket -- --step 9 [--shard i/n] [--arms Y0,Y2] [--seed-set 1|2]
 *   pocket -- --step 9 --digests --out <file.json>
 *   pocket -- --step 9 --grade
 *
 * The plays and R-1 run before the owner picks Y1 or Y2; then `pocket-1.s9` is named, its pins recorded and the grade run
 * (commit its records). `--cache <dir>` moves the cache (default `data-cache/pocket-step9`).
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
import { STEP9_ARM_IDS, STEP9_NAMED_ARM, STEP9_RULES, step9Named, type Step9ArmId } from "./step9Arms.js";
import { runMaxProtectConstruct, type MaxProtectConstruct } from "./step9Construct.js";
import { gradeStep9, PROOF_ARMS, recordKey9, renderStep9Report, type Step8bArmsJson, type Step9Bounds } from "./step9Grade.js";
import {
  cachedStep9Problems, preflightStep9, runStep9, runStep9Digests, step9ArmsAt, step9CacheDir, step9FileOf, STEP9_CACHE_DIR, STEP9_DIRTY_REFUSAL,
  STEP9_PKG_ROOT, STEP9_RECORDS, type Step9Record,
} from "./step9Run.js";

export const STEP9_USAGE = "pocket -- --step 9 ([--shard i/n] [--arms Y0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";
export const STEP8B_RECORD_JSON = "reports/adr-089-step8b.json";

export interface Step9Args {
  readonly mode: "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseStep9Args(argv: readonly string[], cwd: string = process.cwd()): Step9Args {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--step", "--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${STEP9_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  if (flags["--step"] !== "9") throw new SyntaxError(STEP9_USAGE);
  if (flags["--digests"] !== undefined && flags["--grade"] !== undefined) throw new SyntaxError(`--digests and --grade are different runs (${STEP9_USAGE})`);
  const mode: Step9Args["mode"] = flags["--digests"] !== undefined ? "digests" : flags["--grade"] !== undefined ? "grade" : "play";
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${STEP9_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${STEP9_USAGE})`);
  let shard: Step9Args["shard"];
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

/** `POCKET_1_S9_PINS`, once recorded in `namedPins.ts`. */
export const step9Pins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S9_PINS"];

export const STEP9_NO_PINS_REFUSAL = `pocket --step 9 --grade: refused: the grade waits for the owner's pick, ${STEP9_RULES} named and its pins recorded (POCKET_1_S9_PINS). Nothing was written`;

export function step9RecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --step 9 --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; step 9's records are final once written. Nothing was written`;
}

/** The graded rows' numbers from the step-0 filing (`s9.blitz.pressure`, `s9.blitz.p2s`, `s9.deep`). */
export function step9Bounds(filedPath: string = join(STEP9_PKG_ROOT, FILED_PATH)): Step9Bounds {
  const filing = openFiling(filedPath);
  const bound = (id: string, side: "lo" | "hi"): number => {
    const v = (filing.bands.clauses.find((x) => x.id === id) as unknown as Readonly<Record<string, unknown>> | undefined)?.[side];
    if (typeof v !== "number") throw new Error(`pocket --step 9 --grade: ${id}'s ${side} is not filed in the step-0 filing. Nothing was written`);
    return v;
  };
  return {
    pressureLo: bound("s9.blitz.pressure", "lo"), pressureHi: bound("s9.blitz.pressure", "hi"),
    p2sLo: bound("s9.blitz.p2s", "lo"), p2sHi: bound("s9.blitz.p2s", "hi"), deepHi: bound("s9.deep", "hi"),
  };
}

export interface Step9CommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: Step9ArmId | null;
  readonly pins?: unknown;
}

export function step9Command(argv: readonly string[], log: (line: string) => void, o: Step9CommandOptions = {}): void {
  const args = parseStep9Args(argv);
  const pkgRoot = o.pkgRoot ?? STEP9_PKG_ROOT;
  const filedPath = join(STEP9_PKG_ROOT, FILED_PATH);
  const records = STEP9_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(STEP9_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(STEP9_DIRTY_REFUSAL);
  const named = "named" in o ? (o.named ?? undefined) : step9Named() ? STEP9_NAMED_ARM : undefined;
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(step9RecordsExistRefusal(there));
    if (named === undefined || ("pins" in o ? o.pins : step9Pins()) === undefined) throw new Error(STEP9_NO_PINS_REFUSAL);
  }
  const preflight = preflightStep9(filedPath, join(STEP9_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, STEP9_CACHE_DIR);
  if (args.mode === "play") {
    const r = runStep9({
      env, preflight, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket step 9: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    if (closed.length > 0 || records.includes(out)) throw new Error("pocket --step 9 --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    const result = runStep9Digests({ env, preflight, log });
    writeAtomic(out, jsonText(result));
    log(`pocket step 9 digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  const armOf = step9ArmsAt(preflight);
  const dir = step9CacheDir(cacheParent, env);
  const got = new Map<string, Step9Record>();
  for (const id of STEP9_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = step9FileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as Step9Record;
      const problems = cachedStep9Problems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 9 --grade: the cached ${recordKey9(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKey9(id, seedSet), record);
    }
  }
  const missing = STEP9_ARM_IDS.flatMap((id) => SEED_SETS.map((s) => recordKey9(id, s))).filter((k) => !got.has(k));
  if (missing.length > 0) throw new Error(`pocket --step 9 --grade: refused: not played yet: ${missing.join(", ")}. Nothing was written`);
  const step8b = JSON.parse(readFileSync(join(STEP9_PKG_ROOT, STEP8B_RECORD_JSON), "utf8")) as { readonly arms: Step8bArmsJson };
  const construct: Record<string, MaxProtectConstruct> = runMaxProtectConstruct(
    armOf("Y0").tunables,
    Object.fromEntries(PROOF_ARMS.map((id) => [id, armOf(id).tunables])),
    { log },
  );
  const grade = gradeStep9({
    records: got, named: named!, bounds: step9Bounds(filedPath), step8b: step8b.arms, construct,
    amendments: preflight.amendments, fingerprint: env.fingerprint, commit: env.commit,
  });
  writeAtomic(records[0]!, renderStep9Report(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket step 9: ${String(grade.misses.length)} miss(es), ${String(grade.d6.length)} D6 note(s), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
