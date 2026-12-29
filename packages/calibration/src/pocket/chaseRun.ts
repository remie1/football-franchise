/**
 * ADR-089 THE SACK FIX: THE PLAYS AND R-1 (M.42 R130; AM-34).
 *
 *   pocket -- --chase [--shard i/n] [--arms SF0,SF3] [--seed-set 1|2]
 *   pocket -- --chase --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-chase/`. An arm-set is the timing
 * step's record (`timingRun.ts`) with the chase counts beside it. R-1 plays the golden 50 a league under SF0 to SF3 with
 * no cache and holds SF0 to `pocket-1.s9h`'s recorded pins; once `pocket-1.s9c` is named it also holds the named build to
 * the harness's own SF3.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../harness/digest.js";
import {
  buildChaseArm, CHASE_AMENDMENTS_PIN, CHASE_ARM_IDS, CHASE_ENTRY, CHASE_NAMED_ARM, chaseNamed, CHASE_RULES,
  type ChaseArm, type ChaseArmId,
} from "./chaseArms.js";
import { emptyChaseFold, foldChaseGame, type ChaseFold } from "./chaseFold.js";
import { SEED_SETS, type SeedSet } from "./corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "./golden.js";
import { namedLeagueRun } from "./namedDigests.js";
import { POCKET_1_S9H_PINS } from "./namedPins.js";
import { rulesTunables, type StampedRules } from "./rules.js";
import type { S1PinLeague } from "./s1Pins.js";
import { jsonText, STEP1_CALLER, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import { pinDifferences } from "./step8aRun.js";
import type { TimingArm } from "./timingArms.js";
import { cachedTimingProblems, playTimingArm, preflightTiming, TIMING_ARM_FORMAT, type TimingPreflight, type TimingRecord } from "./timingRun.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const CHASE_RECORDS = Object.freeze(["reports/adr-089-chase.md", "reports/adr-089-chase.json"] as const);
export const CHASE_ARM_FORMAT = "adr-089-chase-arm/v1";
export const CHASE_DIGESTS_FORMAT = "adr-089-chase-digests/v1";
export const CHASE_CACHE_DIR = "data-cache/pocket-chase";

export const CHASE_DIRTY_REFUSAL = "pocket --chase: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";

export function preflightChase(filedPath?: string, amendmentsPath?: string): TimingPreflight {
  return preflightTiming(filedPath, amendmentsPath, CHASE_ENTRY, CHASE_AMENDMENTS_PIN);
}

export function chaseArmsAt(preflight: TimingPreflight): (id: ChaseArmId) => ChaseArm {
  return (id) => buildChaseArm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });
}

export type ChaseRecord = Omit<TimingRecord, "format"> & {
  readonly format: typeof CHASE_ARM_FORMAT;
  readonly chase: Record<GoldenLeague, ChaseFold>;
};

export interface ChaseTarget {
  readonly id: ChaseArmId;
  readonly seedSet: SeedSet;
}

export const chaseTargetName = (t: ChaseTarget): string => `${t.id}.set${String(t.seedSet)}`;
export const chaseFileOf = (dir: string, t: ChaseTarget): string => join(dir, `${chaseTargetName(t)}.json`);

export function planChase(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly ChaseTarget[]; readonly mine: readonly ChaseTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids: readonly string[] = opts.arms ?? CHASE_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(CHASE_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${CHASE_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = CHASE_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface ChasePlayOptions {
  readonly env: Step1Env;
  readonly preflight: TimingPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: the timing step's record with the chase counts. */
export function playChaseArm(arm: ChaseArm, seedSet: SeedSet, opts: ChasePlayOptions): ChaseRecord {
  const chase: Record<GoldenLeague, ChaseFold> = { flat: emptyChaseFold(), gen: emptyChaseFold() };
  const r = playTimingArm(arm as unknown as TimingArm, seedSet, {
    env: opts.env,
    preflight: opts.preflight,
    ...(opts.corpus === undefined ? {} : { corpus: opts.corpus }),
    ...(opts.log === undefined ? {} : { log: opts.log }),
    extraVisit: (league, events, tunables, positionOf) => foldChaseGame(chase[league], events, tunables, positionOf),
  });
  return { ...r, format: CHASE_ARM_FORMAT, chase };
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedChaseProblems(record: ChaseRecord, arm: ChaseArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== CHASE_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${CHASE_ARM_FORMAT}`];
  const timing = { ...record, format: TIMING_ARM_FORMAT } as unknown as TimingRecord;
  const problems = [...cachedTimingProblems(timing, arm as unknown as TimingArm, seedSet, env, amendments)];
  if (record.chase === undefined) problems.push("no chase counts");
  return problems;
}

export function chaseCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(CHASE_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface ChaseRunOptions extends ChasePlayOptions {
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** Tests only. */
  readonly play?: (arm: ChaseArm, seedSet: SeedSet) => ChaseRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runChase(opts: ChaseRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(CHASE_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --chase: the cache is made from the full corpus alone. Nothing has played");
  const plan = planChase(opts);
  const armOf = chaseArmsAt(opts.preflight);
  const dir = chaseCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket chase: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = chaseFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedChaseProblems(JSON.parse(readFileSync(path, "utf8")) as ChaseRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --chase: the cached ${chaseTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(chaseTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playChaseArm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(chaseTargetName(t));
    log(`pocket chase: ${chaseTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 ------------------------------------------------------------------------------------------------------------

export interface ChaseDigests {
  readonly format: typeof CHASE_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: once named, the named build against the harness's own arm, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  /** SF0 held to `pocket-1.s9h`'s recorded pins, which are those it was measured at. */
  readonly sf0Pins: { readonly rules: "pocket-1.s9h"; readonly measuredAt: string; readonly compared: boolean };
}

export interface ChaseDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: TimingPreflight;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (SF0's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the pins SF0 is held to. */
  readonly sf0Pins?: Readonly<Record<GoldenLeague, S1PinLeague>>;
  /** Tests only: the named arm (default SF3 once `pocket-1.s9c` is named). */
  readonly named?: { readonly arm: ChaseArmId; readonly tunables: ChaseArm["tunables"] };
}

export function runChaseDigests(opts: ChaseDigestsOptions): ChaseDigests {
  if (opts.env.dirty) throw new Error(CHASE_DIRTY_REFUSAL);
  const armOf = chaseArmsAt(opts.preflight);
  const named = opts.named ?? (chaseNamed() ? { arm: CHASE_NAMED_ARM, tunables: rulesTunables(CHASE_RULES as StampedRules) } : undefined);
  const arms: Record<string, ChaseDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  const full = opts.first === undefined;
  const pins = opts.sf0Pins ?? POCKET_1_S9H_PINS.leagues;
  for (const id of CHASE_ARM_IDS) {
    const own = named?.arm === id
      ? { rules: String(named.tunables.engineRules?.name), tunables: named.tunables, overlayDigest: String(named.tunables.engineRules?.overlayDigest), tunablesDigest: stableDigest(named.tunables) }
      : armOf(id);
    const harness = named?.arm === id ? buildChaseArm(id, { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    const differ: string[] = [];
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, own.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "SF0" && (full || opts.sf0Pins !== undefined)) differ.push(...pinDifferences(run.pins, pins[league]).map((d) => `SF0 ${league}: ${d}`));
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --chase --digests: ${own.rules} does not play the harness's ${id} (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket chase digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    if (differ.length > 0) throw new Error(`pocket --chase --digests: SF0 does not replay pocket-1.s9h's pins: ${differ.join("; ")}. Nothing was written`);
    arms[id] = { rules: own.rules, overlayDigest: String(own.overlayDigest), tunablesDigest: own.tunablesDigest, leagues };
  }
  return {
    format: CHASE_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, sf0Pins: { rules: "pocket-1.s9h", measuredAt: POCKET_1_S9H_PINS.measuredAt, compared: full },
  };
}

export { PKG_ROOT as CHASE_PKG_ROOT };
