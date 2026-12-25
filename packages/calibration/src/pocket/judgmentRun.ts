/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT: THE FIT, THE PLAYS AND R-1 (R48, R50; AM-27).
 *
 *   pocket -- --judgment --fit
 *   pocket -- --judgment [--shard i/n] [--arms Q0,P50] [--seed-set 1|2]
 *   pocket -- --judgment --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-judgment/`. The fit's record is
 * written once; every arm but Q0 reads its base, so no arm plays until it is there.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../harness/digest.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments } from "./amendments.js";
import type { Step7Arm } from "./arms.js";
import { FILED_PATH } from "./bands.js";
import { genSeason, SEED_SETS, type SeedSet } from "./corpus.js";
import { STEP0_FILED_DIGEST } from "./filed.js";
import { GOLDEN_LEAGUES } from "./golden.js";
import { buildJudgmentArm, judgmentBlockOf, JUDGMENT_ARM_IDS, JUDGMENT_DIGEST_ARM_IDS, JUDGMENT_RULES, judgmentNamed, type JudgmentArm, type JudgmentArmId } from "./judgmentArms.js";
import { emptyJudgmentFold, foldJudgmentGame, type JudgmentFold } from "./judgmentFold.js";
import { namedLeagueRun } from "./namedDigests.js";
import { judgmentBundle, rulesTunables, type StampedRules } from "./rules.js";
import { step3StampOf } from "./step3.js";
import { thirdsOf } from "./s6Checks.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { FULL_CORPUS, jsonText, STEP1_CALLER, stampProblems, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { preflightStep5b } from "./step5b.js";
import type { Step7Record } from "./s7Grade.js";
import { playStep7Arm } from "./step7.js";
import type { S1PinLeague } from "./s1Pins.js";
import { openFiling, sanitize } from "./step0.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const JUDGMENT_ENTRY = "AM-27";
/** The judgment's view of the amendments file: every entry filed by step 8a, cut after AM-27. */
export const JUDGMENT_AMENDMENTS_PIN = "fnv1a:0d711e0f";
export const JUDGMENT_FIT_FILE = "reports/adr-089-judgment.fit.json";
export const JUDGMENT_RECORDS = Object.freeze(["reports/adr-089-judgment.md", "reports/adr-089-judgment.json"] as const);
export const JUDGMENT_FIT_FORMAT = "adr-089-judgment-fit/v1";
export const JUDGMENT_ARM_FORMAT = "adr-089-judgment-arm/v1";
export const JUDGMENT_DIGESTS_FORMAT = "adr-089-judgment-digests/v1";
export const JUDGMENT_CACHE_DIR = "data-cache/pocket-judgment";
export const JUDGMENT_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

/** R48 and AM-27 `rule.fit`. */
export const JUDGMENT_FIT = Object.freeze({ target: 8.84, lo: -40, hi: 25, maxPlays: 8, minBracket: 1, seedSet: 1 as const });

export const JUDGMENT_DIRTY_REFUSAL = "pocket --judgment: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";
export const JUDGMENT_NO_FIT_REFUSAL = `pocket --judgment: refused before anything plays: every arm but Q0 reads the fitted throwaway base, and ${JUDGMENT_FIT_FILE} is not there. Run --judgment --fit and commit its record. Nothing has played`;
export const JUDGMENT_NOT_NAMED_REFUSAL = `pocket --judgment --digests: refused before anything plays: R-1 plays Q1 as the named build ${JUDGMENT_RULES}, which this build does not name yet (phase C2). Nothing has played`;

export function judgmentFitExistsRefusal(path: string): string {
  return `pocket --judgment --fit: refused: the fit is recorded (${path} exists); it is written once and never fitted again. Nothing has played`;
}

// --- the preflight -------------------------------------------------------------------------------------------------

export interface JudgmentPreflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  /** The judgment view's digest, stamped on every record. */
  readonly amendments: string;
}

export function preflightJudgment(filedPath: string = join(PKG_ROOT, FILED_PATH), amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH)): JudgmentPreflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "8a"), JUDGMENT_ENTRY);
  const amendments = amendmentsDigest(view);
  if (amendments !== JUDGMENT_AMENDMENTS_PIN) {
    throw new Error(`pocket --judgment: refused before anything plays: the amendments file, cut after ${JUDGMENT_ENTRY}, digests to ${amendments}, not the pin ${JUDGMENT_AMENDMENTS_PIN}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

// --- the fit record ------------------------------------------------------------------------------------------------

export interface JudgmentFitStep {
  readonly k: number;
  readonly base: number;
  /** Thrown away when pressured, percent of the new count's pressured dropbacks. */
  readonly rate: number;
  readonly pressuredThrowaways: number;
  readonly pressured: number;
  readonly throwaways: number;
  readonly dropbacks: number;
  readonly overlayDigest: string;
  readonly tunablesDigest: string;
}

export interface JudgmentFitRecord {
  readonly format: typeof JUDGMENT_FIT_FORMAT;
  readonly entry: typeof JUDGMENT_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly arm: "Q1"; readonly league: "gen"; readonly seedSet: 1 };
  readonly target: number;
  readonly bounds: { readonly lo: number; readonly hi: number };
  readonly steps: readonly JudgmentFitStep[];
  readonly fitted: { readonly base: number; readonly step: number; readonly rate: number; readonly gap: number };
  readonly boundReached: "low" | "high" | null;
  /** s10.dial.runFirst: whether a baseline quarterback ranks RUN first at the pursuit deadline at the fitted base. */
  readonly runFirst: { readonly runBase: number; readonly throwawayBase: number; readonly runRanksFirst: boolean };
}

export function readJudgmentFit(path: string = join(PKG_ROOT, JUDGMENT_FIT_FILE)): JudgmentFitRecord | undefined {
  if (!existsSync(path)) return undefined;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as JudgmentFitRecord;
  if (parsed.format !== JUDGMENT_FIT_FORMAT) throw new Error(`${path}: not the judgment's fit record (format ${String(parsed.format)})`);
  if (parsed.amendments !== JUDGMENT_AMENDMENTS_PIN || parsed.filedDigest !== STEP0_FILED_DIGEST) throw new Error(`${path}: stamped with amendments ${String(parsed.amendments)} and filing ${String(parsed.filedDigest)}, not this build's`);
  if (!Number.isFinite(parsed.fitted?.base)) throw new Error(`${path}: holds no fitted base`);
  return parsed;
}

/**
 * AM-27 `rule.fit`: the base halves on lo to hi (throwaways rise with it). `rate` plays one base. When every play landed on
 * one side, the end that side points to is played too; still on that side there is a bound reached, never widened. The
 * fitted base is the played one nearest the target, a tie to the lower.
 */
export function halveJudgmentBase<S extends { readonly base: number; readonly rate: number }>(
  rate: (k: number, base: number) => S,
  dials: { readonly target: number; readonly lo: number; readonly hi: number; readonly maxPlays: number; readonly minBracket: number } = JUDGMENT_FIT,
): { readonly steps: readonly S[]; readonly fitted: S; readonly boundReached: "low" | "high" | null } {
  const steps: S[] = [];
  const run = (base: number): S => {
    const s = rate(steps.length + 1, base);
    if (!Number.isFinite(s.rate)) throw new Error(`pocket --judgment --fit: base ${String(base)} gave no rate (no pressured dropback)`);
    steps.push(s);
    return s;
  };
  let lo = dials.lo;
  let hi = dials.hi;
  while (steps.length < dials.maxPlays && hi - lo > dials.minBracket) {
    const s = run(Number(((lo + hi) / 2).toFixed(6)));
    if (s.rate < dials.target) lo = s.base;
    else hi = s.base;
  }
  let boundReached: "low" | "high" | null = null;
  const allUnder = steps.every((s) => s.rate < dials.target);
  const allOver = steps.every((s) => s.rate >= dials.target);
  if ((allUnder || allOver) && steps.length < dials.maxPlays) {
    const end = run(allUnder ? dials.hi : dials.lo);
    if (allUnder && end.rate < dials.target) boundReached = "high";
    if (allOver && end.rate >= dials.target) boundReached = "low";
  }
  const gap = (s: S): number => Math.abs(s.rate - dials.target);
  const fitted = [...steps].sort((a, b) => (Math.abs(gap(a) - gap(b)) > 1e-9 ? gap(a) - gap(b) : a.base - b.base))[0]!;
  return { steps, fitted, boundReached };
}

/** s10.dial.runFirst at a base: a baseline quarterback's ratings add nothing to either appeal, so RUN ranks first exactly while the base is below RUN's. */
export function runFirstAt(tunables: Step7Arm["tunables"], base: number): JudgmentFitRecord["runFirst"] {
  const runBase = tunables.pocketMovement.appeal.throwaway.base + (tunables.pocket.outs?.deadlinePick?.runMargin ?? Number.NaN);
  if (!Number.isFinite(runBase)) throw new Error("pocket --judgment --fit: the tree carries no deadline pick");
  return { runBase, throwawayBase: base, runRanksFirst: runBase > base };
}

export interface JudgmentFitOptions {
  readonly env: Step1Env;
  readonly amendments: string;
  readonly arm: (base: number) => JudgmentArm;
  readonly cacheParent: string;
  readonly out: string;
  readonly log?: (line: string) => void;
  /** Tests only: one play's counts (default: the generated league's seed set 1 under the arm). */
  readonly play?: (arm: JudgmentArm) => JudgmentFold;
}

function genFold(arm: JudgmentArm): JudgmentFold {
  const fold = emptyJudgmentFold();
  genSeason(JUDGMENT_FIT.seedSet, (o) => foldJudgmentGame(fold, o.events, arm.tunables), { tunables: arm.tunables, callerVersion: STEP1_CALLER });
  return fold;
}

export function judgmentCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(JUDGMENT_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** The fit: refused once its record is there. Each play is cached, so a stopped fit carries on. */
export function runJudgmentFit(opts: JudgmentFitOptions): { readonly record: JudgmentFitRecord; readonly played: number; readonly cached: number } {
  if (existsSync(opts.out)) throw new Error(judgmentFitExistsRefusal(opts.out));
  const dir = join(judgmentCacheDir(opts.cacheParent, opts.env), "fit");
  mkdirSync(dir, { recursive: true });
  const log = opts.log ?? ((): void => undefined);
  let played = 0;
  let cached = 0;
  let last: JudgmentArm | undefined;
  const result = halveJudgmentBase<JudgmentFitStep>((k, base) => {
    const arm = opts.arm(base);
    last = arm;
    const path = join(dir, `base${String(base)}.json`);
    let fold: JudgmentFold;
    if (existsSync(path)) {
      const got = JSON.parse(readFileSync(path, "utf8")) as { readonly tunablesDigest: string; readonly amendments: string; readonly fold: JudgmentFold };
      if (got.tunablesDigest !== arm.tunablesDigest || got.amendments !== opts.amendments) throw new Error(`pocket --judgment --fit: the cached play ${path} is not this build's arm. Delete it`);
      fold = got.fold;
      cached += 1;
    } else {
      fold = (opts.play ?? genFold)(arm);
      writeAtomic(path, jsonText({ tunablesDigest: arm.tunablesDigest, amendments: opts.amendments, fold }));
      played += 1;
    }
    const t = fold.total;
    const rate = t.pressured === 0 ? Number.NaN : (100 * t.pressuredThrowaways) / t.pressured;
    log(`pocket judgment fit: play ${String(k)} base ${String(base)}: thrown away when pressured ${rate.toFixed(3)}% (${String(t.pressuredThrowaways)} of ${String(t.pressured)}; target ${String(JUDGMENT_FIT.target)})`);
    return { k, base, rate, pressuredThrowaways: t.pressuredThrowaways, pressured: t.pressured, throwaways: t.throwaways, dropbacks: t.dropbacks, overlayDigest: String(arm.overlayDigest), tunablesDigest: arm.tunablesDigest };
  });
  const f = result.fitted;
  const record: JudgmentFitRecord = {
    format: JUDGMENT_FIT_FORMAT,
    entry: JUDGMENT_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { arm: "Q1", league: "gen", seedSet: 1 },
    target: JUDGMENT_FIT.target,
    bounds: { lo: JUDGMENT_FIT.lo, hi: JUDGMENT_FIT.hi },
    steps: result.steps,
    fitted: { base: f.base, step: f.k, rate: f.rate, gap: Number((f.rate - JUDGMENT_FIT.target).toFixed(6)) },
    boundReached: result.boundReached,
    runFirst: runFirstAt(last!.tunables, f.base),
  };
  if (existsSync(opts.out)) throw new Error(judgmentFitExistsRefusal(opts.out));
  writeAtomic(opts.out, jsonText(record));
  return { record, played, cached };
}

// --- the plays -----------------------------------------------------------------------------------------------------

export type JudgmentRecord = Omit<Step7Record, "format"> & { readonly format: typeof JUDGMENT_ARM_FORMAT; readonly judgment: Record<"flat" | "gen", JudgmentFold> };

export interface JudgmentTarget {
  readonly id: JudgmentArmId;
  readonly seedSet: SeedSet;
}

export const judgmentTargetName = (t: JudgmentTarget): string => `${t.id}.set${String(t.seedSet)}`;

export function planJudgment(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly JudgmentTarget[]; readonly mine: readonly JudgmentTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? JUDGMENT_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(JUDGMENT_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${JUDGMENT_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = JUDGMENT_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface JudgmentPlayOptions {
  readonly env: Step1Env;
  readonly preflight: JudgmentPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: step 7's record (the relocated 5b's new count beside) with the judgment's counts. */
export function playJudgmentArm(arm: JudgmentArm, seedSet: SeedSet, opts: JudgmentPlayOptions): JudgmentRecord {
  const folds: Record<"flat" | "gen", JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const r = playStep7Arm(arm.id, seedSet, opts.env, {
    amendments: opts.preflight.amendments,
    classify: opts.preflight.pre.guard.classify,
    arm,
    foldId: "JF",
    newCount: true,
    thirdOf: thirdsOf(seedSet),
    thirds: step7ThirdsOf(seedSet),
    ...(opts.corpus === undefined ? {} : { corpus: opts.corpus }),
    ...(opts.log === undefined ? {} : { log: opts.log }),
    visit: (league, o, _snapshot, tunables) => foldJudgmentGame(folds[league], o.events, tunables),
  }) as Step7Record;
  return sanitize({ ...r, format: JUDGMENT_ARM_FORMAT, clock: JUDGMENT_CLOCK_LABEL, judgment: folds }) as unknown as JudgmentRecord;
}

export const judgmentFileOf = (dir: string, t: JudgmentTarget): string => join(dir, `${judgmentTargetName(t)}.json`);

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedJudgmentProblems(record: JudgmentRecord, arm: JudgmentArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== JUDGMENT_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${JUDGMENT_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined) problems.push("no judgment counts");
  if ((record.clock as string) !== JUDGMENT_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${JUDGMENT_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function judgmentArmsAt(fit: JudgmentFitRecord, preflight: JudgmentPreflight): (id: JudgmentArmId) => JudgmentArm {
  return (id) => {
    const arm = buildJudgmentArm(id, fit.fitted.base, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });
    if (id === "Q1") {
      const step = fit.steps.find((s) => s.k === fit.fitted.step);
      if (step === undefined || step.overlayDigest !== arm.overlayDigest) throw new Error(`pocket --judgment: Q1's overlay ${String(arm.overlayDigest)} is not the fit's at its fitted base (${String(step?.overlayDigest)}): the dials moved since the fit`);
    }
    return arm;
  };
}

export interface JudgmentRunOptions {
  readonly env: Step1Env;
  readonly preflight: JudgmentPreflight;
  readonly fit: JudgmentFitRecord | undefined;
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  readonly log?: (line: string) => void;
  /** Tests only. */
  readonly play?: (arm: JudgmentArm, seedSet: SeedSet) => JudgmentRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runJudgment(opts: JudgmentRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(JUDGMENT_DIRTY_REFUSAL);
  if (opts.fit === undefined) throw new Error(JUDGMENT_NO_FIT_REFUSAL);
  const plan = planJudgment(opts);
  const armOf = judgmentArmsAt(opts.fit, opts.preflight);
  // Q1 is built first, so a build whose dials moved since the fit plays nothing.
  armOf("Q1");
  const dir = judgmentCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket judgment: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; base ${String(opts.fit.fitted.base)}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = judgmentFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedJudgmentProblems(JSON.parse(readFileSync(path, "utf8")) as JudgmentRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --judgment: the cached ${judgmentTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(judgmentTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playJudgmentArm(arm, t.seedSet, { env: opts.env, preflight: opts.preflight, ...(opts.log === undefined ? {} : { log: opts.log }) });
    writeAtomic(path, jsonText(record));
    played.push(judgmentTargetName(t));
    log(`pocket judgment: ${judgmentTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 -----------------------------------------------------------------------------------------------------------

export interface JudgmentDigests {
  readonly format: typeof JUDGMENT_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly fittedBase: number;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: the named build against the harness's own Q1, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
}

export interface JudgmentDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: JudgmentPreflight;
  readonly fit: JudgmentFitRecord | undefined;
  /** A test cuts the corpus. */
  readonly first?: number;
  readonly log?: (line: string) => void;
  /** Tests only: the named bundle (default `rulesTunables("pocket-1.s7j")`, refused until the build is named). */
  readonly named?: () => Step7Arm["tunables"];
}

export function runJudgmentDigests(opts: JudgmentDigestsOptions): JudgmentDigests {
  if (opts.env.dirty) throw new Error(JUDGMENT_DIRTY_REFUSAL);
  if (opts.fit === undefined) throw new Error(JUDGMENT_NO_FIT_REFUSAL);
  if (opts.named === undefined && !judgmentNamed()) throw new Error(JUDGMENT_NOT_NAMED_REFUSAL);
  const base = opts.fit.fitted.base;
  const armOf = judgmentArmsAt(opts.fit, opts.preflight);
  const named = opts.named?.() ?? rulesTunables(JUDGMENT_RULES as StampedRules);
  const harness = judgmentBundle(judgmentBlockOf("Q1", base)!);
  const arms: Record<string, JudgmentDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  for (const id of JUDGMENT_DIGEST_ARM_IDS) {
    const arm = id === "Q1" ? { rules: String(named.engineRules?.name), tunables: named, overlayDigest: String(named.engineRules?.overlayDigest), tunablesDigest: stableDigest(named) } : armOf(id);
    const leagues: Record<string, S1PinLeague> = {};
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, arm.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "Q1") {
        const theirs = namedLeagueRun(league, harness, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --judgment --digests: ${JUDGMENT_RULES} does not play the harness's Q1 (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket judgment digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    arms[id] = { rules: arm.rules, overlayDigest: String(arm.overlayDigest), tunablesDigest: arm.tunablesDigest, leagues };
  }
  return { format: JUDGMENT_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER, amendments: opts.preflight.amendments, fittedBase: base, arms, check };
}

export { PKG_ROOT as JUDGMENT_PKG_ROOT };
