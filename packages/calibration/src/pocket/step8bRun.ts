/**
 * ADR-089 STEP 8b: THE PLAYS AND R-1 (M.22 R68, R69; AM-29).
 *
 *   pocket -- --step 8b [--shard i/n] [--arms V0,V5] [--seed-set 1|2]
 *   pocket -- --step 8b --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-step8b/`. R-1 plays the golden 50
 * a league under V0 to V5 with no cache, holds V0 to `pocket-1.s8a`'s recorded pins, and holds the named build to the
 * harness's own V5.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../harness/digest.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "./golden.js";
import { emptyJudgmentFold, foldJudgmentGame, type JudgmentFold } from "./judgmentFold.js";
import { namedLeagueRun } from "./namedDigests.js";
import { POCKET_1_S8A_PINS } from "./namedPins.js";
import type { S1PinLeague } from "./s1Pins.js";
import { thirdsOf } from "./s6Checks.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { rulesTunables, type StampedRules } from "./rules.js";
import { step3StampOf } from "./step3.js";
import { FULL_CORPUS, jsonText, STEP1_CALLER, stampProblems, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { preflightStep5b } from "./step5b.js";
import { openFiling, sanitize } from "./step0.js";
import type { Step7Record } from "./s7Grade.js";
import { playStep7Arm } from "./step7.js";
import { pinDifferences } from "./step8aRun.js";
import { emptyStep8aFold, foldStep8aGame, type Step8aFold } from "./step8aFold.js";
import { buildStep8bArm, step8bNamed, STEP8B_ARM_IDS, STEP8B_RULES, type Step8bArm, type Step8bArmId } from "./step8bArms.js";
import { emptyStep8bFold, foldStep8bGame, type Step8bFold } from "./step8bFold.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const STEP8B_ENTRY = "AM-29";
/** Step 8b's view of the amendments file: every entry filed by step 8b, cut after AM-29. */
export const STEP8B_AMENDMENTS_PIN = "fnv1a:44d28316";
export const STEP8B_RECORDS = Object.freeze(["reports/adr-089-step8b.md", "reports/adr-089-step8b.json"] as const);
export const STEP8B_ARM_FORMAT = "adr-089-step8b-arm/v1";
export const STEP8B_DIGESTS_FORMAT = "adr-089-step8b-digests/v1";
export const STEP8B_CACHE_DIR = "data-cache/pocket-step8b";
export const STEP8B_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

export const STEP8B_DIRTY_REFUSAL = "pocket --step 8b: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";
export const STEP8B_NOT_NAMED_REFUSAL = `pocket --step 8b --digests: refused before anything plays: R-1 plays V5 as the named build ${STEP8B_RULES}, which this build does not name yet. Nothing has played`;

export interface Step8bPreflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  readonly amendments: string;
}

export function preflightStep8b(filedPath: string = join(PKG_ROOT, FILED_PATH), amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH)): Step8bPreflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "8b"), STEP8B_ENTRY);
  const amendments = amendmentsDigest(view);
  if (amendments !== STEP8B_AMENDMENTS_PIN) {
    throw new Error(`pocket --step 8b: refused before anything plays: the amendments file, cut after ${STEP8B_ENTRY}, digests to ${amendments}, not the pin ${STEP8B_AMENDMENTS_PIN}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

export const step8bArmsAt = (preflight: Step8bPreflight): ((id: Step8bArmId) => Step8bArm) => (id) => buildStep8bArm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });

export type Step8bRecord = Omit<Step7Record, "format"> & {
  readonly format: typeof STEP8B_ARM_FORMAT;
  readonly judgment: Record<GoldenLeague, JudgmentFold>;
  /** Step 8a's counts: the replay check reads V0's against step 8a's records, and every arm carries its two fixes. */
  readonly s8a: Record<GoldenLeague, Step8aFold>;
  readonly s8b: Record<GoldenLeague, Step8bFold>;
};

export interface Step8bTarget {
  readonly id: Step8bArmId;
  readonly seedSet: SeedSet;
}

export const step8bTargetName = (t: Step8bTarget): string => `${t.id}.set${String(t.seedSet)}`;
export const step8bFileOf = (dir: string, t: Step8bTarget): string => join(dir, `${step8bTargetName(t)}.json`);

export function planStep8b(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly Step8bTarget[]; readonly mine: readonly Step8bTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? STEP8B_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(STEP8B_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${STEP8B_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = STEP8B_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface Step8bPlayOptions {
  readonly env: Step1Env;
  readonly preflight: Step8bPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: step 7's record with the judgment's counts, step 8a's and step 8b's. */
export function playStep8bArm(arm: Step8bArm, seedSet: SeedSet, opts: Step8bPlayOptions): Step8bRecord {
  const judgment: Record<GoldenLeague, JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const s8a: Record<GoldenLeague, Step8aFold> = { flat: emptyStep8aFold(), gen: emptyStep8aFold() };
  const s8b: Record<GoldenLeague, Step8bFold> = { flat: emptyStep8bFold(), gen: emptyStep8bFold() };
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
    visit: (league, o, _snapshot, tunables) => {
      foldJudgmentGame(judgment[league], o.events, tunables);
      foldStep8aGame(s8a[league], o.events, tunables);
      foldStep8bGame(s8b[league], o.events, tunables);
    },
  }) as Step7Record;
  return sanitize({ ...r, format: STEP8B_ARM_FORMAT, clock: STEP8B_CLOCK_LABEL, judgment, s8a, s8b }) as unknown as Step8bRecord;
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedStep8bProblems(record: Step8bRecord, arm: Step8bArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== STEP8B_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${STEP8B_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined || record.s8a === undefined || record.s8b === undefined) problems.push("no step 8b counts");
  if ((record.clock as string) !== STEP8B_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${STEP8B_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function step8bCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(STEP8B_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface Step8bRunOptions extends Step8bPlayOptions {
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** Tests only. */
  readonly play?: (arm: Step8bArm, seedSet: SeedSet) => Step8bRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runStep8b(opts: Step8bRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(STEP8B_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --step 8b: the cache is made from the full corpus alone. Nothing has played");
  const plan = planStep8b(opts);
  const armOf = step8bArmsAt(opts.preflight);
  const dir = step8bCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket step 8b: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = step8bFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedStep8bProblems(JSON.parse(readFileSync(path, "utf8")) as Step8bRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 8b: the cached ${step8bTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(step8bTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playStep8bArm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(step8bTargetName(t));
    log(`pocket step 8b: ${step8bTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 ------------------------------------------------------------------------------------------------------------

export interface Step8bDigests {
  readonly format: typeof STEP8B_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: the named build against the harness's own V5, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  /** V0 held to `pocket-1.s8a`'s recorded pins, which are those it was measured at. */
  readonly v0Pins: { readonly rules: "pocket-1.s8a"; readonly measuredAt: string; readonly compared: boolean };
}

export interface Step8bDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: Step8bPreflight;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (V0's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the named bundle (default `rulesTunables("pocket-1.s8b")`, refused until the build is named). */
  readonly named?: () => Step8bArm["tunables"];
  /** Tests only: the pins V0 is held to. */
  readonly v0Pins?: Readonly<Record<GoldenLeague, S1PinLeague>>;
}

export function runStep8bDigests(opts: Step8bDigestsOptions): Step8bDigests {
  if (opts.env.dirty) throw new Error(STEP8B_DIRTY_REFUSAL);
  if (opts.named === undefined && !step8bNamed()) throw new Error(STEP8B_NOT_NAMED_REFUSAL);
  const armOf = step8bArmsAt(opts.preflight);
  const named = opts.named?.() ?? rulesTunables(STEP8B_RULES as StampedRules);
  const arms: Record<string, Step8bDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  const differ: string[] = [];
  const full = opts.first === undefined;
  const pins = opts.v0Pins ?? POCKET_1_S8A_PINS.leagues;
  for (const id of STEP8B_ARM_IDS) {
    const arm = id === "V5" ? { rules: String(named.engineRules?.name), tunables: named, overlayDigest: String(named.engineRules?.overlayDigest), tunablesDigest: stableDigest(named) } : armOf(id);
    const harness = id === "V5" ? buildStep8bArm("V5", { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, arm.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "V0" && (full || opts.v0Pins !== undefined)) differ.push(...pinDifferences(run.pins, pins[league]).map((d) => `V0 ${league}: ${d}`));
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --step 8b --digests: ${STEP8B_RULES} does not play the harness's V5 (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket step 8b digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    if (differ.length > 0) throw new Error(`pocket --step 8b --digests: V0 does not replay pocket-1.s8a's pins: ${differ.join("; ")}. Nothing was written`);
    arms[id] = { rules: arm.rules, overlayDigest: String(arm.overlayDigest), tunablesDigest: arm.tunablesDigest, leagues };
  }
  return {
    format: STEP8B_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, v0Pins: { rules: "pocket-1.s8a", measuredAt: POCKET_1_S8A_PINS.measuredAt, compared: full },
  };
}

export { PKG_ROOT as STEP8B_PKG_ROOT };
