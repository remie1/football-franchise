/**
 * ADR-089 STEP 9: THE PLAYS AND R-1 (M.26 R79, R80; AM-30).
 *
 *   pocket -- --step 9 [--shard i/n] [--arms Y0,Y2] [--seed-set 1|2]
 *   pocket -- --step 9 --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-step9/`. R-1 plays the golden 50
 * a league under Y0 to Y2 with no cache and holds Y0 to `pocket-1.s8b`'s recorded pins; once `pocket-1.s9` is named it
 * also holds the named build to the harness's own arm.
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
import { playersOfSnapshot } from "./m6Contact.js";
import { namedLeagueRun } from "./namedDigests.js";
import { POCKET_1_S8B_PINS } from "./namedPins.js";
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
import { emptyStep8bFold, foldStep8bGame, type Step8bFold } from "./step8bFold.js";
import { buildStep9Arm, step9Named, STEP9_ARM_IDS, STEP9_NAMED_ARM, STEP9_RULES, type Step9Arm, type Step9ArmId } from "./step9Arms.js";
import { emptyStep9Fold, foldStep9Game, type Step9Fold } from "./step9Fold.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const STEP9_ENTRY = "AM-30";
/** Step 9's view of the amendments file: every entry filed by step 9, cut after AM-30. */
export const STEP9_AMENDMENTS_PIN = "fnv1a:2d04b529";
export const STEP9_RECORDS = Object.freeze(["reports/adr-089-step9.md", "reports/adr-089-step9.json"] as const);
export const STEP9_ARM_FORMAT = "adr-089-step9-arm/v1";
export const STEP9_DIGESTS_FORMAT = "adr-089-step9-digests/v1";
export const STEP9_CACHE_DIR = "data-cache/pocket-step9";
export const STEP9_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

export const STEP9_DIRTY_REFUSAL = "pocket --step 9: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";

export interface Step9Preflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  readonly amendments: string;
}

export function preflightStep9(filedPath: string = join(PKG_ROOT, FILED_PATH), amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH)): Step9Preflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "9"), STEP9_ENTRY);
  const amendments = amendmentsDigest(view);
  if (amendments !== STEP9_AMENDMENTS_PIN) {
    throw new Error(`pocket --step 9: refused before anything plays: the amendments file, cut after ${STEP9_ENTRY}, digests to ${amendments}, not the pin ${STEP9_AMENDMENTS_PIN}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

export const step9ArmsAt = (preflight: Step9Preflight): ((id: Step9ArmId) => Step9Arm) => (id) => buildStep9Arm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });

export type Step9Record = Omit<Step7Record, "format"> & {
  readonly format: typeof STEP9_ARM_FORMAT;
  readonly judgment: Record<GoldenLeague, JudgmentFold>;
  /** Step 8a's counts: the replay check reads V0's against step 8a's records, and every arm carries its two fixes. */
  readonly s8a: Record<GoldenLeague, Step8aFold>;
  /** Step 8b's counts: the replay check reads Y0's against step 8b's V5. */
  readonly s8b: Record<GoldenLeague, Step8bFold>;
  readonly s9: Record<GoldenLeague, Step9Fold>;
};

export interface Step9Target {
  readonly id: Step9ArmId;
  readonly seedSet: SeedSet;
}

export const step9TargetName = (t: Step9Target): string => `${t.id}.set${String(t.seedSet)}`;
export const step9FileOf = (dir: string, t: Step9Target): string => join(dir, `${step9TargetName(t)}.json`);

export function planStep9(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly Step9Target[]; readonly mine: readonly Step9Target[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? STEP9_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(STEP9_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${STEP9_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = STEP9_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface Step9PlayOptions {
  readonly env: Step1Env;
  readonly preflight: Step9Preflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: step 7's record with the judgment's counts, step 8a's, 8b's and step 9's. */
export function playStep9Arm(arm: Step9Arm, seedSet: SeedSet, opts: Step9PlayOptions): Step9Record {
  const judgment: Record<GoldenLeague, JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const s8a: Record<GoldenLeague, Step8aFold> = { flat: emptyStep8aFold(), gen: emptyStep8aFold() };
  const s8b: Record<GoldenLeague, Step8bFold> = { flat: emptyStep8bFold(), gen: emptyStep8bFold() };
  const s9: Record<GoldenLeague, Step9Fold> = { flat: emptyStep9Fold(), gen: emptyStep9Fold() };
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
    visit: (league, o, snapshot, tunables) => {
      foldJudgmentGame(judgment[league], o.events, tunables);
      foldStep8aGame(s8a[league], o.events, tunables);
      foldStep8bGame(s8b[league], o.events, tunables);
      const players = playersOfSnapshot(snapshot);
      foldStep9Game(s9[league], o.events, tunables, (id) => players.get(id)?.bio.position);
    },
  }) as Step7Record;
  return sanitize({ ...r, format: STEP9_ARM_FORMAT, clock: STEP9_CLOCK_LABEL, judgment, s8a, s8b, s9 }) as unknown as Step9Record;
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedStep9Problems(record: Step9Record, arm: Step9Arm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== STEP9_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${STEP9_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined || record.s8a === undefined || record.s8b === undefined || record.s9 === undefined) problems.push("no step 9 counts");
  if ((record.clock as string) !== STEP9_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${STEP9_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function step9CacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(STEP9_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface Step9RunOptions extends Step9PlayOptions {
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** Tests only. */
  readonly play?: (arm: Step9Arm, seedSet: SeedSet) => Step9Record;
}

/** This shard's arm-sets, each played once and cached. */
export function runStep9(opts: Step9RunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(STEP9_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --step 9: the cache is made from the full corpus alone. Nothing has played");
  const plan = planStep9(opts);
  const armOf = step9ArmsAt(opts.preflight);
  const dir = step9CacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket step 9: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = step9FileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedStep9Problems(JSON.parse(readFileSync(path, "utf8")) as Step9Record, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 9: the cached ${step9TargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(step9TargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playStep9Arm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(step9TargetName(t));
    log(`pocket step 9: ${step9TargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 ------------------------------------------------------------------------------------------------------------

export interface Step9Digests {
  readonly format: typeof STEP9_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: once named, the named build against the harness's own arm, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  /** Y0 held to `pocket-1.s8b`'s recorded pins, which are those it was measured at. */
  readonly y0Pins: { readonly rules: "pocket-1.s8b"; readonly measuredAt: string; readonly compared: boolean };
}

export interface Step9DigestsOptions {
  readonly env: Step1Env;
  readonly preflight: Step9Preflight;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (Y0's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the pins Y0 is held to. */
  readonly y0Pins?: Readonly<Record<GoldenLeague, S1PinLeague>>;
  /** Tests only: the arm named (default `STEP9_NAMED_ARM`, with `pocket-1.s9` named). */
  readonly named?: { readonly arm: Step9ArmId; readonly tunables: Step9Arm["tunables"] };
}

export function runStep9Digests(opts: Step9DigestsOptions): Step9Digests {
  if (opts.env.dirty) throw new Error(STEP9_DIRTY_REFUSAL);
  const armOf = step9ArmsAt(opts.preflight);
  const named = opts.named ?? (step9Named() && STEP9_NAMED_ARM !== undefined ? { arm: STEP9_NAMED_ARM, tunables: rulesTunables(STEP9_RULES as StampedRules) } : undefined);
  const arms: Record<string, Step9Digests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  const full = opts.first === undefined;
  const pins = opts.y0Pins ?? POCKET_1_S8B_PINS.leagues;
  for (const id of STEP9_ARM_IDS) {
    const own = named?.arm === id
      ? { rules: String(named.tunables.engineRules?.name), tunables: named.tunables, overlayDigest: String(named.tunables.engineRules?.overlayDigest), tunablesDigest: stableDigest(named.tunables) }
      : armOf(id);
    const harness = named?.arm === id ? buildStep9Arm(id, { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    const differ: string[] = [];
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, own.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "Y0" && (full || opts.y0Pins !== undefined)) differ.push(...pinDifferences(run.pins, pins[league]).map((d) => `Y0 ${league}: ${d}`));
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --step 9 --digests: ${STEP9_RULES} does not play the harness's ${id} (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket step 9 digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    if (differ.length > 0) throw new Error(`pocket --step 9 --digests: Y0 does not replay pocket-1.s8b's pins: ${differ.join("; ")}. Nothing was written`);
    arms[id] = { rules: own.rules, overlayDigest: String(own.overlayDigest), tunablesDigest: own.tunablesDigest, leagues };
  }
  return {
    format: STEP9_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, y0Pins: { rules: "pocket-1.s8b", measuredAt: POCKET_1_S8B_PINS.measuredAt, compared: full },
  };
}

export { PKG_ROOT as STEP9_PKG_ROOT };
