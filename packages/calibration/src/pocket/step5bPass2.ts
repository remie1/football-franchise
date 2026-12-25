/**
 * ADR-089 THE SECOND GRADING AT T6, THE SECOND PASS'S PLAYS (M.12 readings R29 to R34; AM-19, AM-25). The grade and the
 * records are `step5bSecondGrade.ts`'s; this module plays, caches and re-reads.
 *
 *   pocket -- --step 5b --pass 2 [--shard i/n] [--arms T6,H0W] [--seed-set 1|2] [--cache <dir>]
 *   pocket -- --step 5b --pass 2 --fresh-base F0|H0W --seed-set 1|2 --out <file.json>
 *
 * WHAT IS PLAYED, on both leagues and both seed sets unless narrowed (`PASS2_IDS`):
 *  - R-9's twin, T3 to T10 (`SECOND_TWIN_IDS`), played by the tune round's own play (`playTuneArm`) at this commit;
 *  - the interim side, each as its step played it: D1, F5 and H0 by step 6's play, J0 and JF by step 7's;
 *  - the winner side at T6 (`t6Arms.ts`): F0 by step 6's play read as F5; H0W by step 7's play read as H0 (that one record
 *    holds step 6's folds and step 7's, as H0's replay at step 7 did); H7W to H15W and H0MW by step 6's play read as their
 *    twins; step 7's W arms by step 7's play read as theirs. Every winner-side arm also folds the new count's curve.
 *
 * Each record keeps its own id in `stamp.arm`, the id its folds are read by in `pass2.foldId`, its stream digests by
 * league in `s5.<league>.fit.games` (the seed set is the stamp's), and every key its step's record has. A winner-side
 * record's clock label says T6 (`PASS2_CLOCK_LABEL`), not step 6's interim clock.
 *
 * The cache is `data-cache/pocket-step5b-pass2/<fingerprint>/<id>.set<n>.json`, made only from a clean tree and read back
 * at the same fingerprint. The fresh bases (AM-19 item 2) are F0 and H0W played again in their own processes with no
 * cache; the lane prints their four commands once both are cached (the default files are beside the cache's records).
 */
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalise } from "../harness/digest.js";
import { AMENDMENTS_PATH } from "./amendments.js";
import { buildStep5Arm, recordedStep5, step5ArmDef, STEP5B_PASS2_IDS, type Arm, type ArmId, type Step6Arm, type Step7Arm } from "./arms.js";
import { FILED_PATH } from "./bands.js";
import type { SeedSet } from "./corpus.js";
import type { JsonValue } from "./filed.js";
import { SEED_SETS } from "./guardAm1.js";
import type { League } from "./report.js";
import { overlayDigestOf, POCKET_1_S5B_DIGEST, POCKET_1_S5B_RULES, refuseShapeS, rulesTunables } from "./rules.js";
import { thirdsOf } from "./s6Checks.js";
import { STEP6_ARM_FORMAT, STEP6_CLOCK_LABEL, type Step6Record } from "./s6Grade.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { STEP7_ARM_FORMAT, STEP7_CLOCK_LABEL, type Step7Record } from "./s7Grade.js";
import { sanitize, type Step5bArgs } from "./step0.js";
import { armFileOf, FULL_CORPUS, jsonText, realOf, step1Env, stampProblems, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { step3StampOf, type Step3Stamp } from "./step3.js";
import { preflightStep5b, step5bGateRefusal, step5bGateState, step5bPass2Refusal, type Step5bGateState } from "./step5b.js";
import { STEP5B_RECORDS } from "./step5.js";
import { buildTuneArm, closedTuneWrites, fittedTune, playTuneArm, readTuneFits, TUNE_RECORDS } from "./step5bTune.js";
import { buildStep6Arms, playStep6Arm, step6RecipeOf } from "./step6.js";
import { buildStep7Arms, playStep7Arm, step7CacheDir, step7RecipeOf, type PlayableArm } from "./step7.js";
import { buildF0, buildT6Arm, SECOND_TWIN_IDS, t6Dials, T6_ARM_ID, type T6Arm } from "./t6Arms.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const PASS2_CACHE = "data-cache/pocket-step5b-pass2";
export const PASS2_FRESH_FORMAT = "adr-089-step5b-pass2-fresh/v1";
export const PASS2_CLOCK_LABEL = "T6: shape L at R = 6 with the distance build (AM-25, ADR-089 M.12)";
/** R32's records. Final once written (`PASS2_RECORDS_FINAL`, set: the second grading's records are committed). */
export const PASS2_RECORDS: readonly string[] = Object.freeze([
  ...STEP5B_RECORDS,
  "reports/adr-089-step6-at-winner.md",
  "reports/adr-089-step6-at-winner.json",
  "reports/adr-089-step7-at-winner.md",
  "reports/adr-089-step7-at-winner.json",
]);
export const PASS2_RECORDS_FINAL: boolean = true;

export const PASS2_DIRTY_REFUSAL =
  "ADR-089 step 5b (AM-25): refused before anything plays: this tree is dirty, and the second pass's cache is made only from a clean tree: commit first. Nothing has played and no cache was made";
export const PASS2_SHORT_CORPUS_REFUSAL =
  "ADR-089 step 5b (AM-25): refused before anything plays: the second pass's cache is made from the full corpus only; a shortened corpus is a test's, outside the package. Nothing has played and no cache was made";
export const PASS2_NO_GRADE_REFUSAL =
  "ADR-089 step 5b (AM-25): refused before anything plays: --report and --out are the grade's (step5bSecondGrade.ts), which takes both and no --shard, --arms or --seed-set. Nothing has played";

/** R-9's twin, then the second pass's plan (`STEP5B_PASS2_IDS`): the interim replays and the winner side. */
export const PASS2_IDS: readonly string[] = Object.freeze([...SECOND_TWIN_IDS, ...STEP5B_PASS2_IDS]);
export const PASS2_INTERIM_IDS: readonly string[] = Object.freeze(["D1", "F5", "H0", "J0", "JF"]);
export const PASS2_FRESH_IDS = Object.freeze(["F0", "H0W"] as const);
/**
 * G1 (F0 with C15's band edges): the miss rule's option A, priced only if a covered row misses on F0 (CHOSEN: played by
 * name, `--arms G1`, never in the default plan). G2 (C11's reading (c)) is not defined at T6 (Phase A).
 */
export const PASS2_ON_MISS_IDS: readonly string[] = Object.freeze(["G1"]);

export type Pass2Side = "twin" | "interim" | "winner";
export type Pass2Path = "tune" | "step6" | "step7";

export function pass2SideOf(id: string): Pass2Side {
  if (PASS2_ON_MISS_IDS.includes(id)) return "winner";
  if (SECOND_TWIN_IDS.includes(id)) return "twin";
  return PASS2_INTERIM_IDS.includes(id) ? "interim" : "winner";
}

export function pass2PathOf(id: string): Pass2Path {
  if (SECOND_TWIN_IDS.includes(id)) return "tune";
  if (id === "D1" || id === "F5" || id === "H0" || id === "F0" || id === "G1") return "step6";
  return id === "H0W" || id.startsWith("J") ? "step7" : "step6";
}

/** Why the recorded 5b selection is not T6's, or undefined: the second pass plays that selection only. */
export function t6SelectionProblem(pkgRoot: string = PKG_ROOT): string | undefined {
  const selection = recordedStep5().selection;
  if (selection === undefined) return "no 5b selection is recorded";
  if (selection.at.shape !== "L" || selection.at.R !== t6Dials().R || selection.overlay?.pocket?.places === undefined) return "the recorded 5b selection is not shape L at T6's clock with the distance build's places";
  const path = join(pkgRoot, TUNE_RECORDS[1]);
  const winner = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as { readonly pick?: { readonly winner?: unknown } }).pick?.winner : undefined;
  if (winner !== T6_ARM_ID) return `the tune round's recorded winner is ${String(winner)}, not ${T6_ARM_ID}`;
  if (overlayDigestOf(rulesTunables(POCKET_1_S5B_RULES)) !== POCKET_1_S5B_DIGEST) return `${POCKET_1_S5B_RULES} does not digest to POCKET_1_S5B_DIGEST`;
  return undefined;
}

// --- the arms ----------------------------------------------------------------------------------------------

export interface Pass2Arm {
  readonly id: string;
  readonly side: Pass2Side;
  readonly path: Pass2Path;
  /** The id whose folds the play reads, and by which the grade reads the record. */
  readonly foldId: string;
  /** The built arm; absent on D1 and F5, which play as their step played them (`armById`). */
  readonly arm?: Arm | PlayableArm;
  /** On the step-6 path, whether `arm` is a step-6 arm (it carries a step-6 recipe). */
  readonly step6Recipe: boolean;
}

type Pre = ReturnType<typeof preflightStep5b>;

/** Every arm of the second pass, built once under the preflight's answers. */
export function buildPass2Arms(pre: Pick<Pre, "step6Answers" | "feel">, ids: readonly string[] = PASS2_IDS): ReadonlyMap<string, Pass2Arm> {
  const out = new Map<string, Pass2Arm>();
  let s6: ReturnType<typeof buildStep6Arms> | undefined;
  let s7: ReturnType<typeof buildStep7Arms> | undefined;
  for (const id of ids) {
    if (!PASS2_IDS.includes(id) && !PASS2_ON_MISS_IDS.includes(id)) throw new RangeError(`ADR-089 step 5b: ${id} is not an arm of the second pass`);
    const side = pass2SideOf(id);
    const path = pass2PathOf(id);
    const of = (arm: unknown, foldId: string, step6Recipe = false): Pass2Arm => ({ id, side, path, foldId, step6Recipe, ...(arm === undefined ? {} : { arm: arm as Arm }) });
    if (side === "twin") out.set(id, of(buildTuneArm(id, fittedTune(readTuneFits()), { feel: pre.feel }), "JF"));
    else if (id === "D1" || id === "F5") out.set(id, of(undefined, id));
    else if (id === "H0") out.set(id, of((s6 ??= buildStep6Arms(pre.step6Answers)).get("H0"), "H0", true));
    else if (id === "J0" || id === "JF") out.set(id, of((s7 ??= buildStep7Arms(pre)).get(id), id));
    else if (id === "F0") {
      const f0 = buildF0();
      const named = rulesTunables(POCKET_1_S5B_RULES);
      if (f0.overlayDigest !== named.engineRules?.overlayDigest) throw new Error(`ADR-089 step 5b (AM-25): refused: the harness's F0 is not ${POCKET_1_S5B_RULES}'s bundle`);
      out.set(id, of(f0, "F5"));
    } else if (id === "G1") out.set(id, of(buildStep5Arm(step5ArmDef("G1")!, recordedStep5()), "F5"));
    else {
      const a = buildT6Arm(id, { feel: pre.feel, outs: pre.step6Answers }) as Exclude<T6Arm, ReturnType<typeof buildF0>>;
      out.set(id, of(a, a.foldId, "step6" in a));
    }
  }
  return out;
}

// --- one arm-set: the play -----------------------------------------------------------------------------------------

export type Pass2Record = (Step6Record | Step7Record) & { readonly pass2: { readonly id: string; readonly side: Pass2Side; readonly path: Pass2Path; readonly foldId: string } };

export interface Pass2PlayOptions {
  readonly arm: Pass2Arm;
  readonly amendments: string;
  readonly classify: Pre["guard"]["classify"];
  readonly corpus?: Step1Corpus;
  readonly thirdOf?: ReturnType<typeof thirdsOf>;
  readonly thirds?: ReturnType<typeof step7ThirdsOf>;
  readonly log?: (line: string) => void;
}

/** Plays one arm on both leagues at one seed set, by its path, and stamps it as the second pass's. Writes nothing. */
export function playPass2Arm(seedSet: SeedSet, env: Step1Env, o: Pass2PlayOptions): Pass2Record {
  const { arm: a, amendments, classify } = o;
  const id = a.id as ArmId;
  const common = { ...(o.corpus === undefined ? {} : { corpus: o.corpus }), ...(o.log === undefined ? {} : { log: o.log }), amendments, classify, ...(o.thirdOf === undefined ? {} : { thirdOf: o.thirdOf }) };
  const winner = a.side === "winner";
  let record: Step6Record | Step7Record;
  if (a.path === "tune") {
    record = playTuneArm(a.id, seedSet, env, { ...common, arm: a.arm as never, ...(o.thirds === undefined ? {} : { thirds: o.thirds }) });
  } else if (a.path === "step6") {
    record = playStep6Arm(id, seedSet, env, {
      ...common,
      ...(a.step6Recipe ? { arm: a.arm as unknown as Step6Arm } : a.arm === undefined ? {} : { base: a.arm as Arm }),
      ...(winner ? { foldId: a.foldId as ArmId, newCount: true } : {}),
    });
  } else {
    record = playStep7Arm(a.id, seedSet, env, {
      ...common,
      arm: a.arm as unknown as PlayableArm,
      foldId: a.foldId,
      ...(winner ? { newCount: true } : {}),
      ...(a.id === "H0W" ? { lookTarget: true } : {}),
      ...(o.thirds === undefined ? {} : { thirds: o.thirds }),
    }) as Step7Record;
  }
  return sanitize({
    ...(record as object),
    ...(winner ? { clock: PASS2_CLOCK_LABEL } : {}),
    pass2: { id: a.id, side: a.side, path: a.path, foldId: a.foldId },
  }) as unknown as Pass2Record;
}

/** A record's stream digests (one per game) by league. */
export function pass2StreamsOf(r: Pick<Pass2Record, "s5">): Record<League, readonly string[]> {
  return { flat: r.s5.flat.fit.games, gen: r.s5.gen.fit.games };
}

// --- the cache ----------------------------------------------------------------------------------------------------

export function pass2CacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(PASS2_DIRTY_REFUSAL);
  return step7CacheDir(cacheParent, env);
}

export const pass2FreshFileOf = (dir: string, id: "F0" | "H0W", seedSet: SeedSet): string => join(dir, `${id}.set${String(seedSet)}.fresh.json`);
export const pass2FreshCommandOf = (id: "F0" | "H0W", seedSet: SeedSet, file: string): string =>
  `pnpm --filter @ff/calibration pocket -- --step 5b --pass 2 --fresh-base ${id} --seed-set ${String(seedSet)} --out ${file}`;

export function readPass2Record(path: string): Pass2Record {
  const r = JSON.parse(readFileSync(path, "utf8")) as Pass2Record;
  const format = (r as { readonly format?: unknown }).format;
  if ((format !== STEP6_ARM_FORMAT && format !== STEP7_ARM_FORMAT) || r.pass2 === undefined) throw new Error(`${path}: not a second-pass arm record (format ${String(format)})`);
  return r;
}

const same = (a: unknown, b: unknown): boolean => canonicalise((sanitize(a ?? null) ?? null) as JsonValue) === canonicalise((sanitize(b ?? null) ?? null) as JsonValue);

/** Why a cached record does not stand for this build's arm: its stamp (all but commit and dirty), view, tag, clock label and recipe. */
export function cachedPass2Problems(record: Pass2Record, want: Step3Stamp, a: Pass2Arm): readonly string[] {
  const out: string[] = [];
  if (record.stamp?.amendments !== want.amendments) out.push(`stamped with amendments ${String(record.stamp?.amendments)}, not this build's view ${want.amendments}`);
  out.push(...stampProblems(record.stamp, want).filter((p) => !p.startsWith("amendments:")));
  const tag = { id: a.id, side: a.side, path: a.path, foldId: a.foldId };
  if (!same(record.pass2, tag)) out.push(`pass2: cached ${JSON.stringify(record.pass2)}, this build ${JSON.stringify(tag)}`);
  const clock = a.side === "winner" ? PASS2_CLOCK_LABEL : a.path === "step6" ? STEP6_CLOCK_LABEL : STEP7_CLOCK_LABEL;
  if (record.clock !== (clock as string)) out.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${clock}"`);
  // H0W is read as H0 on step 7's path: its record carries step 6's recipe, as H0's replay did.
  const six = a.step6Recipe ? step6RecipeOf(a.arm as unknown as Step6Arm) : undefined;
  const seven = a.path !== "step6" && !a.step6Recipe ? step7RecipeOf(a.arm as unknown as Step7Arm) : undefined;
  const got = record as { readonly step6?: unknown; readonly step7?: unknown };
  if (!same(got.step6, six)) out.push(`step6: cached ${JSON.stringify(got.step6 ?? null)}, this build ${JSON.stringify(six ?? null)}`);
  if (!same(got.step7, seven)) out.push(`step7: cached ${JSON.stringify(got.step7 ?? null)}, this build ${JSON.stringify(seven ?? null)}`);
  return out;
}

export const pass2StampOf = (a: Pass2Arm, seedSet: SeedSet, env: Step1Env, amendments: string, corpus: Step1Corpus = FULL_CORPUS): Step3Stamp =>
  step3StampOf(a.id as ArmId, seedSet, env, amendments, corpus, a.arm as Arm | undefined);

// --- the plan ----------------------------------------------------------------------------------------------------------

export interface Pass2Target {
  readonly id: string;
  readonly seedSet: SeedSet;
}
export const pass2TargetName = (t: Pass2Target): string => `${t.id}.set${String(t.seedSet)}`;

/**
 * A target's cost in the shard plan, relative to H0's replay (measured at 2e1d2a1a on 4 cores with four lanes at once:
 * H0 349 s an arm-set, F0 488 s, JFW 512 s, T6 519 s). The distance build makes the winner side and the twin the slow
 * plays; J0 and JF replay step 7's lighter trees (1.2 estimated, not measured).
 */
export function pass2WeightOf(id: string): number {
  const side = pass2SideOf(id);
  if (side === "interim") return pass2PathOf(id) === "step7" ? 1.2 : 1;
  return side === "twin" ? 1.5 : 1.45;
}

export interface Pass2Plan {
  readonly complete: readonly Pass2Target[];
  readonly mine: readonly Pass2Target[];
  readonly shards: readonly (readonly Pass2Target[])[];
  readonly oneSet?: SeedSet;
}

/**
 * The targets and this shard's share: the asked arms in `PASS2_IDS` order on the asked seed sets, dealt heaviest first to
 * the lightest shard (ties to the lower shard), each shard then played in list order.
 */
export function planPass2(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): Pass2Plan {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  const ids = opts.arms ?? PASS2_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !PASS2_IDS.includes(id) && !PASS2_ON_MISS_IDS.includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} not in the second pass (${PASS2_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = [...PASS2_IDS, ...PASS2_ON_MISS_IDS].filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  const complete = opts.seedSet === undefined ? PASS2_IDS.flatMap((id) => SEED_SETS.map((seedSet) => ({ id, seedSet }))) : targets;
  const load = new Array<number>(shard.count).fill(0);
  const dealt = new Array<number>(targets.length);
  const order = targets.map((_, i) => i).sort((a, b) => pass2WeightOf(targets[b]!.id) - pass2WeightOf(targets[a]!.id) || a - b);
  for (const i of order) {
    const k = load.indexOf(Math.min(...load));
    dealt[i] = k;
    load[k]! += pass2WeightOf(targets[i]!.id);
  }
  const shards = load.map((_, k) => targets.filter((_t, i) => dealt[i] === k));
  return { complete, mine: shards[shard.index - 1]!, shards, ...(opts.seedSet === undefined ? {} : { oneSet: opts.seedSet }) };
}

// --- the run -------------------------------------------------------------------------------------------------------------

export interface Pass2RunOptions {
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly cacheParent: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly log?: (line: string) => void;
  /** Tests only: the gate's state. */
  readonly gate?: Step5bGateState;
  /** Tests only, and only with a cache outside the package: a shortened corpus. */
  readonly testCorpus?: Step1Corpus;
}

export interface Pass2RunResult {
  readonly cacheDir: string;
  readonly played: readonly string[];
  readonly cached: readonly string[];
  readonly remaining: readonly string[];
  /** The fresh-base commands still to run, once F0 and H0W are cached. */
  readonly awaitingFresh: readonly string[];
}

const isInPackage = (path: string): boolean => realOf(resolve(path)).startsWith(`${realOf(PKG_ROOT).replace(/\/$/, "")}/`);

function preflightPass2(o: { readonly filedPath: string; readonly amendmentsPath: string; readonly gate?: Step5bGateState }): Pre {
  const gate = step5bGateRefusal(o.gate ?? step5bGateState());
  if (gate !== undefined) throw new Error(gate);
  const why = t6SelectionProblem();
  const refusal = step5bPass2Refusal(why === undefined);
  if (refusal !== undefined) throw new Error(`${refusal} (${why!})`);
  return preflightStep5b(o.filedPath, o.amendmentsPath);
}

function thirdsMemo(): (s: SeedSet) => { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> } {
  const known = new Map<SeedSet, { readonly mobility: ReturnType<typeof thirdsOf>; readonly step7: ReturnType<typeof step7ThirdsOf> }>();
  return (s) => {
    let t = known.get(s);
    if (t === undefined) known.set(s, (t = { mobility: thirdsOf(s), step7: step7ThirdsOf(s) }));
    return t;
  };
}

export function runPass2(opts: Pass2RunOptions): Pass2RunResult {
  if ((opts as { readonly corpus?: unknown }).corpus !== undefined || (opts.testCorpus !== undefined && isInPackage(opts.cacheParent))) throw new Error(PASS2_SHORT_CORPUS_REFUSAL);
  const log = opts.log ?? ((): void => undefined);
  const corpus = opts.testCorpus ?? FULL_CORPUS;
  const pre = preflightPass2(opts);
  const plan = planPass2({ ...(opts.arms === undefined ? {} : { arms: opts.arms }), ...(opts.shard === undefined ? {} : { shard: opts.shard }), ...(opts.seedSet === undefined ? {} : { seedSet: opts.seedSet }) });
  const cacheDir = pass2CacheDir(opts.cacheParent, opts.env);
  const arms = buildPass2Arms(pre, [...new Set(plan.mine.map((t) => t.id))]);
  log(`pocket step 5b pass 2: fingerprint ${opts.env.fingerprint}; amendments at 5b ${pre.digest}; arms cached in ${cacheDir}`);
  const thirdsOfSet = thirdsMemo();
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const a = arms.get(t.id)!;
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    if (existsSync(path)) {
      const problems = cachedPass2Problems(readPass2Record(path), pass2StampOf(a, t.seedSet, opts.env, pre.digest, corpus), a);
      if (problems.length > 0) throw new Error(`ADR-089 step 5b (AM-25): the cached ${pass2TargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it, or use another --cache`);
      cached.push(pass2TargetName(t));
      continue;
    }
    log(`pocket step 5b pass 2: playing ${pass2TargetName(t)}`);
    const ts = thirdsOfSet(t.seedSet);
    writeAtomic(path, jsonText(playPass2Arm(t.seedSet, opts.env, { arm: a, amendments: pre.digest, classify: pre.guard.classify, corpus, thirdOf: ts.mobility, thirds: ts.step7, log })));
    played.push(pass2TargetName(t));
  }
  const remaining = plan.complete.filter((t) => !existsSync(armFileOf(cacheDir, t.id as ArmId, t.seedSet))).map(pass2TargetName);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const basesCached = PASS2_FRESH_IDS.every((id) => sets.every((s) => existsSync(armFileOf(cacheDir, id as ArmId, s))));
  const awaitingFresh = basesCached
    ? PASS2_FRESH_IDS.flatMap((id) => sets.flatMap((s) => (existsSync(pass2FreshFileOf(cacheDir, id, s)) ? [] : [pass2FreshCommandOf(id, s, pass2FreshFileOf(cacheDir, id, s))])))
    : [];
  if (awaitingFresh.length > 0) log(`pocket step 5b pass 2: F0 and H0W are cached; their second fresh plays (AM-19) each run in a shell of their own\n${awaitingFresh.map((c) => `  ${c}`).join("\n")}`);
  log(remaining.length > 0 ? `pocket step 5b pass 2: ${String(remaining.length)} target(s) still to play (${remaining.join(", ")})` : "pocket step 5b pass 2: every target is cached; the grade is this command with no --shard, with --report reports/adr-089-step5b.md --out reports/adr-089-step5b.json");
  return { cacheDir, played, cached, remaining, awaitingFresh };
}

// --- the fresh bases --------------------------------------------------------------------------------------------------------

export interface Pass2Fresh {
  readonly format: typeof PASS2_FRESH_FORMAT;
  readonly id: "F0" | "H0W";
  readonly seedSet: SeedSet;
  readonly streams: Record<League, readonly string[]>;
  readonly record: Pass2Record;
}

/** F0 or H0W played again, with no cache (AM-19 item 2); refused on a dirty tree. */
export function playPass2Fresh(opts: { readonly id: "F0" | "H0W"; readonly seedSet: SeedSet; readonly filedPath: string; readonly amendmentsPath: string; readonly env: Step1Env; readonly log?: (line: string) => void; readonly gate?: Step5bGateState; readonly testCorpus?: Step1Corpus }): Pass2Fresh {
  if (opts.env.dirty) throw new Error(PASS2_DIRTY_REFUSAL);
  const pre = preflightPass2(opts);
  const a = buildPass2Arms(pre, [opts.id]).get(opts.id)!;
  const thirds = thirdsMemo()(opts.seedSet);
  const record = playPass2Arm(opts.seedSet, opts.env, { arm: a, amendments: pre.digest, classify: pre.guard.classify, corpus: opts.testCorpus ?? FULL_CORPUS, thirdOf: thirds.mobility, thirds: thirds.step7, ...(opts.log === undefined ? {} : { log: opts.log }) });
  return { format: PASS2_FRESH_FORMAT, id: opts.id, seedSet: opts.seedSet, streams: pass2StreamsOf(record), record };
}

// --- the command ----------------------------------------------------------------------------------------------------------------

/** The `--report` and `--out` that would write over committed records: every earlier one, and R32's once final. */
export function closedPass2Writes(args: Pick<Step5bArgs, "report" | "out">, cwd: string, pkgRoot: string = PKG_ROOT, o: { readonly final?: boolean } = {}): readonly string[] {
  const own = new Set((o.final ?? PASS2_RECORDS_FINAL ? PASS2_RECORDS : []).map((r) => realOf(join(pkgRoot, r))));
  const mine = (["report", "out"] as const).flatMap((flag) => {
    const value = args[flag];
    return value !== undefined && own.has(realOf(resolve(cwd, value))) ? [`--${flag} ${value}`] : [];
  });
  return [...new Set([...closedTuneWrites(args, cwd, pkgRoot), ...mine])];
}

/** `pocket --step 5b --pass 2` (the plays) and `--pass 2 --fresh-base`. */
export function pass2Command(args: Step5bArgs, log: (line: string) => void): void {
  const closed = closedPass2Writes(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 5b (AM-25): ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  if (args.freshBase === undefined && (args.report !== undefined || args.out !== undefined)) throw new Error(PASS2_NO_GRADE_REFUSAL);
  // The interim replays run on the sudden clock (ADR-089 M.12), so a plan that holds one (the default
  // does) is refused before anything plays; the twin's and the winner side's arms play by name.
  if (args.freshBase === undefined) {
    const interim = (args.arms ?? PASS2_IDS).filter((id) => PASS2_INTERIM_IDS.includes(id));
    if (interim.length > 0) refuseShapeS(`pocket --step 5b --pass 2 with the interim replay${interim.length === 1 ? "" : "s"} ${interim.join(", ")} (name the shape L arms with --arms)`);
  }
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const amendmentsPath = join(PKG_ROOT, AMENDMENTS_PATH);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 5b pass 2: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  if (args.freshBase !== undefined) {
    writeAtomic(args.out!, jsonText(playPass2Fresh({ id: args.freshBase, seedSet: args.seedSet!, filedPath, amendmentsPath, env, log })));
    log(`pocket step 5b pass 2: wrote ${args.freshBase} seed set ${String(args.seedSet)}'s second fresh play to ${args.out!}`);
    return;
  }
  const r = runPass2({
    ...(args.arms === undefined ? {} : { arms: args.arms }),
    ...(args.shard === undefined ? {} : { shard: args.shard }),
    ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    cacheParent: args.cache ?? join(PKG_ROOT, PASS2_CACHE),
    filedPath,
    amendmentsPath,
    env,
    log,
  });
  log(`pocket step 5b pass 2: played ${String(r.played.length)}, cached ${String(r.cached.length)}, remaining ${String(r.remaining.length)}`);
}
