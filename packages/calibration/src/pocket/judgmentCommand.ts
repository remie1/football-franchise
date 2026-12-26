/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT: THE COMMAND (AM-27). Its own lane of `pocket`, not a step's.
 *
 *   pocket -- --judgment --fit
 *   pocket -- --judgment [--shard i/n] [--arms Q0,P50] [--seed-set 1|2]
 *   pocket -- --judgment --digests --out <file.json>
 *   pocket -- --judgment --grade
 *
 * In order: the fit (commit its record); phase C2 names `pocket-1.s7j`; R-1 in two processes; its pins; the plays in
 * shards; the grade (commit its records). `--cache <dir>` moves the cache (default `data-cache/pocket-judgment`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { entryOf, loadAmendments, AMENDMENTS_PATH } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import { buildJudgmentArm, JUDGMENT_ARM_IDS, JUDGMENT_RULES, judgmentNamed } from "./judgmentArms.js";
import { gradeJudgment, recordKey, renderJudgmentReport, type Prediction } from "./judgmentGrade.js";
import {
  cachedJudgmentProblems, judgmentArmsAt, judgmentCacheDir, judgmentFileOf, JUDGMENT_AMENDMENTS_PIN, JUDGMENT_CACHE_DIR, JUDGMENT_DIRTY_REFUSAL, JUDGMENT_ENTRY,
  JUDGMENT_FIT_FILE, JUDGMENT_NO_FIT_REFUSAL, JUDGMENT_PKG_ROOT, JUDGMENT_RECORDS, preflightJudgment, readJudgmentFit, runJudgment, runJudgmentDigests, runJudgmentFit,
  type JudgmentRecord,
} from "./judgmentRun.js";
import * as namedPins from "./namedPins.js";
import { openFiling } from "./step0.js";
import { jsonText, step1Env, writeAtomic, type Step1Env } from "./step1.js";
import { closedStep5bWrites } from "./step5b.js";

export const JUDGMENT_USAGE =
  "pocket -- --judgment (--fit | [--shard i/n] [--arms Q0,..] [--seed-set 1|2] | --digests --out <file.json> | --grade) [--cache <dir>]";

export interface JudgmentArgs {
  readonly mode: "fit" | "play" | "digests" | "grade";
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly out?: string;
  readonly cache?: string;
}

export function parseJudgmentArgs(argv: readonly string[], cwd: string = process.cwd()): JudgmentArgs {
  const flags: Record<string, string | true> = {};
  const takesValue = new Set(["--shard", "--arms", "--seed-set", "--out", "--cache"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg === "--") continue;
    if (!takesValue.has(arg) && !["--judgment", "--fit", "--digests", "--grade"].includes(arg)) throw new SyntaxError(`unknown argument ${arg} (${JUDGMENT_USAGE})`);
    if (flags[arg] !== undefined) throw new SyntaxError(`${arg} is given twice`);
    if (!takesValue.has(arg)) {
      flags[arg] = true;
      continue;
    }
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new SyntaxError(`${arg} requires a value`);
    flags[arg] = value;
  }
  const modes = (["--fit", "--digests", "--grade"] as const).filter((m) => flags[m] !== undefined);
  if (modes.length > 1) throw new SyntaxError(`${modes.join(" and ")} are different runs (${JUDGMENT_USAGE})`);
  const mode = modes[0] === undefined ? "play" : (modes[0].slice(2) as JudgmentArgs["mode"]);
  if (mode !== "play" && ["--shard", "--arms", "--seed-set"].some((f) => flags[f] !== undefined)) throw new SyntaxError(`--shard, --arms and --seed-set belong to the plays (${JUDGMENT_USAGE})`);
  if ((mode === "digests") !== (flags["--out"] !== undefined)) throw new SyntaxError(`--out goes with --digests, and --digests needs it (${JUDGMENT_USAGE})`);
  let shard: JudgmentArgs["shard"];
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

/** `POCKET_1_S7J_PINS`, once phase C2 has recorded them in `namedPins.ts`. */
export const judgmentPins = (): unknown => (namedPins as unknown as Readonly<Record<string, unknown>>)["POCKET_1_S7J_PINS"];

export const JUDGMENT_NO_PINS_REFUSAL = `pocket --judgment --grade: refused: the grade waits for ${JUDGMENT_RULES} to be named and its pins recorded (POCKET_1_S7J_PINS, R50). Nothing was written`;

export function judgmentRecordsExistRefusal(paths: readonly string[]): string {
  return `pocket --judgment --grade: refused: ${paths.join(" and ")} ${paths.length === 1 ? "exists" : "exist"}; the judgment's records are final once written. Nothing was written`;
}

export interface JudgmentCommandOptions {
  /** Tests only. */
  readonly env?: Step1Env;
  readonly pkgRoot?: string;
  readonly named?: boolean;
  readonly pins?: unknown;
}

export function judgmentCommand(argv: readonly string[], log: (line: string) => void, o: JudgmentCommandOptions = {}): void {
  const args = parseJudgmentArgs(argv);
  const pkgRoot = o.pkgRoot ?? JUDGMENT_PKG_ROOT;
  const filedPath = join(JUDGMENT_PKG_ROOT, FILED_PATH);
  const fitPath = join(pkgRoot, JUDGMENT_FIT_FILE);
  const records = JUDGMENT_RECORDS.map((r) => join(pkgRoot, r));
  const env = o.env ?? step1Env(resolve(JUDGMENT_PKG_ROOT, "..", ".."), filedPath);
  if (env.dirty) throw new Error(JUDGMENT_DIRTY_REFUSAL);
  if (args.mode === "grade") {
    const there = records.filter((p) => existsSync(p));
    if (there.length > 0) throw new Error(judgmentRecordsExistRefusal(there));
    if (!(o.named ?? judgmentNamed()) || (o.pins ?? judgmentPins()) === undefined) throw new Error(JUDGMENT_NO_PINS_REFUSAL);
  }
  const preflight = preflightJudgment(filedPath, join(JUDGMENT_PKG_ROOT, AMENDMENTS_PATH));
  const cacheParent = args.cache ?? join(pkgRoot, JUDGMENT_CACHE_DIR);
  if (args.mode === "fit") {
    const r = runJudgmentFit({
      env, amendments: preflight.amendments, cacheParent, out: fitPath, log,
      arm: (base) => buildJudgmentArm("Q1", base, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers, harness: true }),
    });
    log(`pocket judgment fit: base ${String(r.record.fitted.base)} (${r.record.fitted.rate.toFixed(3)}%), ${String(r.played)} play(s), ${String(r.cached)} cached; runFirst ${String(r.record.runFirst.runRanksFirst)}; wrote ${fitPath}. Commit it`);
    return;
  }
  const fit = readJudgmentFit(fitPath);
  if (args.mode === "play") {
    const r = runJudgment({
      env, preflight, fit, cacheParent, log,
      ...(args.arms === undefined ? {} : { arms: args.arms }),
      ...(args.shard === undefined ? {} : { shard: args.shard }),
      ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    });
    log(`pocket judgment: played ${String(r.played.length)}, ${String(r.cached.length)} cached, in ${r.dir}`);
    return;
  }
  if (args.mode === "digests") {
    const out = args.out!;
    const closed = closedStep5bWrites({ out }, process.cwd());
    if (closed.length > 0 || records.includes(out) || out === fitPath) throw new Error("pocket --judgment --digests: --out would write over a committed record, which is never edited. Write elsewhere");
    const result = runJudgmentDigests({ env, preflight, fit, log });
    writeAtomic(out, jsonText(result));
    log(`pocket judgment digests: wrote ${out} (run it in two processes; the outputs must be byte-identical)`);
    return;
  }
  if (fit === undefined) throw new Error(JUDGMENT_NO_FIT_REFUSAL);
  const armOf = judgmentArmsAt(fit, preflight);
  const dir = judgmentCacheDir(cacheParent, env);
  const got = new Map<string, JudgmentRecord>();
  for (const id of JUDGMENT_ARM_IDS) {
    const arm = armOf(id);
    for (const seedSet of SEED_SETS) {
      const path = judgmentFileOf(dir, { id, seedSet });
      if (!existsSync(path)) continue;
      const record = JSON.parse(readFileSync(path, "utf8")) as JudgmentRecord;
      const problems = cachedJudgmentProblems(record, arm, seedSet, env, preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --judgment --grade: the cached ${recordKey(id, seedSet)} is not this build's arm: ${problems.join("; ")}. Delete it`);
      got.set(recordKey(id, seedSet), record);
    }
  }
  const entry = entryOf(loadAmendments(join(JUDGMENT_PKG_ROOT, AMENDMENTS_PATH), openFiling(filedPath)), JUDGMENT_ENTRY);
  const predictions = entry.rule["predictions"] as unknown as readonly Prediction[];
  const grade = gradeJudgment({ predictions, records: got, fit, amendments: JUDGMENT_AMENDMENTS_PIN, fingerprint: env.fingerprint, commit: env.commit });
  writeAtomic(records[0]!, renderJudgmentReport(grade));
  writeAtomic(records[1]!, jsonText(grade));
  log(`pocket judgment: ${String(grade.misses.length)} graded miss(es), ${String(grade.splits.length)} split(s); wrote ${records.join(" and ")}. Commit them`);
  for (const m of grade.misses) log(`  miss: ${m}`);
}
