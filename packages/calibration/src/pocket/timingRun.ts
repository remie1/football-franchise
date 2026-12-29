/**
 * ADR-089 THE PASSER'S TIMING STEP: THE PLAYS AND R-1 (M.34 R102; AM-32).
 *
 *   pocket -- --timing [--shard i/n] [--arms X0,X3] [--seed-set 1|2]
 *   pocket -- --timing --digests --out <file.json>
 *
 * Every play is from a clean tree, once the fit is recorded, and cached by source fingerprint in `data-cache/pocket-timing/`.
 * R-1 plays the golden 50 a league under X0 to X3 with no cache and holds X0 to `pocket-1.s9w`'s recorded pins; once
 * `pocket-1.s9t` is named it also holds the named build to the harness's own X3.
 *
 * The second pass (`--pass 2`, M.37; AM-33) plays X0, X1, X4 and X5 the same way, cached in `data-cache/pocket-timing-pass2/`,
 * and names X5 `pocket-1.s9h`.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../harness/digest.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import { emptyDistanceFold, foldDistanceGame, type DistanceFold } from "./distanceReaders.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "./golden.js";
import { emptyJudgmentFold, foldJudgmentGame, type JudgmentFold } from "./judgmentFold.js";
import { playersOfSnapshot } from "./m6Contact.js";
import { namedLeagueRun } from "./namedDigests.js";
import { POCKET_1_S9W_PINS } from "./namedPins.js";
import type { S1PinLeague } from "./s1Pins.js";
import { thirdsOf } from "./s6Checks.js";
import { step7ThirdsOf } from "./s7Checks.js";
import { rulesTunables } from "./rules.js";
import { step3StampOf } from "./step3.js";
import { FULL_CORPUS, jsonText, STEP1_CALLER, stampProblems, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { preflightStep5b } from "./step5b.js";
import { openFiling, sanitize } from "./step0.js";
import type { Step7Record } from "./s7Grade.js";
import { playStep7Arm } from "./step7.js";
import { pinDifferences } from "./step8aRun.js";
import { emptyStep8aFold, foldStep8aGame, type Step8aFold } from "./step8aFold.js";
import { emptyStep8bFold, foldStep8bGame, type Step8bFold } from "./step8bFold.js";
import { emptyStep9Fold, foldStep9Game, type Step9Fold } from "./step9Fold.js";
import {
  buildTimingArm, TIMING_AMENDMENTS_PIN, TIMING_ARM_IDS, TIMING_ENTRY, TIMING_NAMED_ARM, TIMING_NO_FIT_REFUSAL, TIMING_PASS2_NAMED_ARM, timingNamed, timingNameOf,
  type TimingArm, type TimingArmId, type TimingFitRecord,
} from "./timingArms.js";
import { emptyTimingFold, foldTimingGame, type TimingFold } from "./timingFold.js";
import { emptyWindowFold, foldWindowGame, type WindowFold } from "./windowFold.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const TIMING_RECORDS = Object.freeze(["reports/adr-089-timing.md", "reports/adr-089-timing.json"] as const);
export const TIMING_ARM_FORMAT = "adr-089-timing-arm/v1";
export const TIMING_DIGESTS_FORMAT = "adr-089-timing-digests/v1";
export const TIMING_CACHE_DIR = "data-cache/pocket-timing";
/** The second pass's records and cache (M.37 R113, R114). */
export const TIMING_PASS2_RECORDS = Object.freeze(["reports/adr-089-timing-pass2.md", "reports/adr-089-timing-pass2.json"] as const);
export const TIMING_PASS2_CACHE_DIR = "data-cache/pocket-timing-pass2";
export const TIMING_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

export const TIMING_DIRTY_REFUSAL = "pocket --timing: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";

export interface TimingPreflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  readonly amendments: string;
}

export function preflightTiming(
  filedPath: string = join(PKG_ROOT, FILED_PATH),
  amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH),
  entry: string = TIMING_ENTRY,
  pin: string = TIMING_AMENDMENTS_PIN,
): TimingPreflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "10"), entry);
  const amendments = amendmentsDigest(view);
  if (amendments !== pin) {
    throw new Error(`pocket --timing: refused before anything plays: the amendments file, cut after ${entry}, digests to ${amendments}, not the pin ${pin}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

/** The arms at the fit's kept times; X3 must still be the fit's kept play's overlay (the dials unmoved since the fit). */
export function timingArmsAt(preflight: TimingPreflight, fit: TimingFitRecord): (id: TimingArmId) => TimingArm {
  return (id) => {
    const arm = buildTimingArm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers, readySeconds: fit.kept.readySeconds });
    if (id === TIMING_NAMED_ARM && !timingNamed()) {
      const kept = fit.plays.find((p) => p.k === fit.kept.k);
      if (kept === undefined || kept.overlayDigest !== arm.overlayDigest) throw new Error(`pocket --timing: X3's overlay ${String(arm.overlayDigest)} is not the fit's at its kept play (${String(kept?.overlayDigest)}): the dials moved since the fit`);
    }
    return arm;
  };
}

export type TimingRecord = Omit<Step7Record, "format"> & {
  readonly format: typeof TIMING_ARM_FORMAT;
  readonly judgment: Record<GoldenLeague, JudgmentFold>;
  readonly s8a: Record<GoldenLeague, Step8aFold>;
  readonly s8b: Record<GoldenLeague, Step8bFold>;
  readonly s9: Record<GoldenLeague, Step9Fold>;
  /** The window step's counts: every arm carries its block, and X0 must replay Z4. */
  readonly window: Record<GoldenLeague, WindowFold>;
  readonly timing: Record<GoldenLeague, TimingFold>;
  /** The distance readers' lap row (a blocked rusher in his lap). */
  readonly lap: Record<GoldenLeague, DistanceFold["lap"]>;
};

export interface TimingTarget {
  readonly id: TimingArmId;
  readonly seedSet: SeedSet;
}

export const timingTargetName = (t: TimingTarget): string => `${t.id}.set${String(t.seedSet)}`;
export const timingFileOf = (dir: string, t: TimingTarget): string => join(dir, `${timingTargetName(t)}.json`);

export function planTiming(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet; readonly universe?: readonly TimingArmId[] } = {}): { readonly targets: readonly TimingTarget[]; readonly mine: readonly TimingTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const universe = opts.universe ?? TIMING_ARM_IDS;
  const ids: readonly string[] = opts.arms ?? universe;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(universe as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${universe.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = universe.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface TimingPlayOptions {
  readonly env: Step1Env;
  readonly preflight: TimingPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
  /** A later lane's own counts on the same plays (the sack fix's, `chaseRun.ts`). */
  readonly extraVisit?: (league: GoldenLeague, events: Parameters<typeof foldTimingGame>[1], tunables: Parameters<typeof foldTimingGame>[2], positionOf: Parameters<typeof foldTimingGame>[3]) => void;
}

/** One arm at one seed set: the window step's record with the timing counts and the lap row. */
export function playTimingArm(arm: TimingArm, seedSet: SeedSet, opts: TimingPlayOptions): TimingRecord {
  const judgment: Record<GoldenLeague, JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const s8a: Record<GoldenLeague, Step8aFold> = { flat: emptyStep8aFold(), gen: emptyStep8aFold() };
  const s8b: Record<GoldenLeague, Step8bFold> = { flat: emptyStep8bFold(), gen: emptyStep8bFold() };
  const s9: Record<GoldenLeague, Step9Fold> = { flat: emptyStep9Fold(), gen: emptyStep9Fold() };
  const window: Record<GoldenLeague, WindowFold> = { flat: emptyWindowFold(), gen: emptyWindowFold() };
  const timing: Record<GoldenLeague, TimingFold> = { flat: emptyTimingFold(), gen: emptyTimingFold() };
  const distance: Record<GoldenLeague, DistanceFold> = { flat: emptyDistanceFold(false), gen: emptyDistanceFold(false) };
  const r = playStep7Arm(arm.id, seedSet, opts.env, {
    amendments: opts.preflight.amendments,
    classify: opts.preflight.pre.guard.classify,
    arm: arm as never,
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
      const positionOf = (id: string) => players.get(id)?.bio.position;
      foldStep9Game(s9[league], o.events, tunables, positionOf);
      foldWindowGame(window[league], o.events, tunables, (id) => players.get(id));
      foldTimingGame(timing[league], o.events, tunables, positionOf);
      foldDistanceGame(distance[league], o.events, tunables, false);
      opts.extraVisit?.(league, o.events, tunables, positionOf);
    },
  }) as Step7Record;
  return sanitize({
    ...r, format: TIMING_ARM_FORMAT, clock: TIMING_CLOCK_LABEL, judgment, s8a, s8b, s9, window, timing,
    lap: { flat: distance.flat.lap, gen: distance.gen.lap },
  }) as unknown as TimingRecord;
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedTimingProblems(record: TimingRecord, arm: TimingArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== TIMING_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${TIMING_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined || record.s8a === undefined || record.s8b === undefined || record.s9 === undefined || record.window === undefined || record.timing === undefined || record.lap === undefined) problems.push("no timing counts");
  if ((record.clock as string) !== TIMING_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${TIMING_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function timingCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(TIMING_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface TimingRunOptions extends TimingPlayOptions {
  readonly cacheParent: string;
  readonly fit: TimingFitRecord | undefined;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** The pass's arms (default the first pass's). */
  readonly universe?: readonly TimingArmId[];
  /** Tests only. */
  readonly play?: (arm: TimingArm, seedSet: SeedSet) => TimingRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runTiming(opts: TimingRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(TIMING_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --timing: the cache is made from the full corpus alone. Nothing has played");
  if (opts.fit === undefined) throw new Error(TIMING_NO_FIT_REFUSAL);
  const plan = planTiming(opts);
  const armOf = timingArmsAt(opts.preflight, opts.fit);
  // The pass's named arm is built first, so a build whose dials moved since the fit plays nothing.
  armOf((opts.universe ?? TIMING_ARM_IDS).includes(TIMING_PASS2_NAMED_ARM) ? TIMING_PASS2_NAMED_ARM : TIMING_NAMED_ARM);
  const dir = timingCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket timing: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = timingFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedTimingProblems(JSON.parse(readFileSync(path, "utf8")) as TimingRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --timing: the cached ${timingTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(timingTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playTimingArm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(timingTargetName(t));
    log(`pocket timing: ${timingTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 ------------------------------------------------------------------------------------------------------------

export interface TimingDigests {
  readonly format: typeof TIMING_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: once named, the named build against the harness's own arm, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  /** X0 held to `pocket-1.s9w`'s recorded pins, which are those it was measured at. */
  readonly x0Pins: { readonly rules: "pocket-1.s9w"; readonly measuredAt: string; readonly compared: boolean };
}

export interface TimingDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: TimingPreflight;
  readonly fit: TimingFitRecord | undefined;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (X0's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the pins X0 is held to. */
  readonly x0Pins?: Readonly<Record<GoldenLeague, S1PinLeague>>;
  /** The pass's arms (default the first pass's). */
  readonly universe?: readonly TimingArmId[];
  /** Tests only: the arm named (default the pass's, X3 with `pocket-1.s9t` named or X5 with `pocket-1.s9h`). */
  readonly named?: { readonly arm: TimingArmId; readonly tunables: TimingArm["tunables"] };
}

export function runTimingDigests(opts: TimingDigestsOptions): TimingDigests {
  if (opts.env.dirty) throw new Error(TIMING_DIRTY_REFUSAL);
  if (opts.fit === undefined) throw new Error(TIMING_NO_FIT_REFUSAL);
  const fit = opts.fit;
  const armOf = timingArmsAt(opts.preflight, fit);
  const universe = opts.universe ?? TIMING_ARM_IDS;
  const namedArm = universe.includes(TIMING_PASS2_NAMED_ARM) ? TIMING_PASS2_NAMED_ARM : TIMING_NAMED_ARM;
  const name = timingNameOf(namedArm);
  const named = opts.named ?? (name === undefined ? undefined : { arm: namedArm, tunables: rulesTunables(name) });
  const arms: Record<string, TimingDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  const full = opts.first === undefined;
  const pins = opts.x0Pins ?? POCKET_1_S9W_PINS.leagues;
  for (const id of universe) {
    const own = named?.arm === id
      ? { rules: String(named.tunables.engineRules?.name), tunables: named.tunables, overlayDigest: String(named.tunables.engineRules?.overlayDigest), tunablesDigest: stableDigest(named.tunables) }
      : armOf(id);
    const harness = named?.arm === id ? buildTimingArm(id, { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, readySeconds: fit.kept.readySeconds, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    const differ: string[] = [];
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, own.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "X0" && (full || opts.x0Pins !== undefined)) differ.push(...pinDifferences(run.pins, pins[league]).map((d) => `X0 ${league}: ${d}`));
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --timing --digests: ${own.rules} does not play the harness's ${id} (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket timing digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    if (differ.length > 0) throw new Error(`pocket --timing --digests: X0 does not replay pocket-1.s9w's pins: ${differ.join("; ")}. Nothing was written`);
    arms[id] = { rules: own.rules, overlayDigest: String(own.overlayDigest), tunablesDigest: own.tunablesDigest, leagues };
  }
  return {
    format: TIMING_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, x0Pins: { rules: "pocket-1.s9w", measuredAt: POCKET_1_S9W_PINS.measuredAt, compared: full },
  };
}

export { PKG_ROOT as TIMING_PKG_ROOT };
