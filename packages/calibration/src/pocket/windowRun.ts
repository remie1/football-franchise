/**
 * ADR-089 THE THROWING-WINDOW STEP: THE PLAYS AND R-1 (M.29 R87; AM-31).
 *
 *   pocket -- --window [--shard i/n] [--arms Z0,Z4] [--seed-set 1|2]
 *   pocket -- --window --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-window/`. R-1 plays the golden 50
 * a league under Z0 to Z4 with no cache and holds Z0 to `pocket-1.s9`'s recorded pins; once `pocket-1.s9w` is named it
 * also holds the named build to the harness's own Z4.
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
import { POCKET_1_S9_PINS } from "./namedPins.js";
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
import { buildWindowArm, windowNamed, WINDOW_ARM_IDS, WINDOW_NAMED_ARM, WINDOW_RULES, type WindowArm, type WindowArmId } from "./windowArms.js";
import { emptyStep9Fold, foldStep9Game, type Step9Fold } from "./step9Fold.js";
import { emptyWindowFold, foldWindowGame, type WindowFold } from "./windowFold.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const WINDOW_ENTRY = "AM-31";
/** The window step's view of the amendments file: every entry filed by step 10, cut after AM-31. */
export const WINDOW_AMENDMENTS_PIN = "fnv1a:d97a768e";
export const WINDOW_RECORDS = Object.freeze(["reports/adr-089-window.md", "reports/adr-089-window.json"] as const);
export const WINDOW_ARM_FORMAT = "adr-089-window-arm/v1";
export const WINDOW_DIGESTS_FORMAT = "adr-089-window-digests/v1";
export const WINDOW_CACHE_DIR = "data-cache/pocket-window";
export const WINDOW_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

export const WINDOW_DIRTY_REFUSAL = "pocket --window: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";

export interface WindowPreflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  readonly amendments: string;
}

export function preflightWindow(filedPath: string = join(PKG_ROOT, FILED_PATH), amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH)): WindowPreflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "10"), WINDOW_ENTRY);
  const amendments = amendmentsDigest(view);
  if (amendments !== WINDOW_AMENDMENTS_PIN) {
    throw new Error(`pocket --window: refused before anything plays: the amendments file, cut after ${WINDOW_ENTRY}, digests to ${amendments}, not the pin ${WINDOW_AMENDMENTS_PIN}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

export const windowArmsAt = (preflight: WindowPreflight): ((id: WindowArmId) => WindowArm) => (id) => buildWindowArm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });

export type WindowRecord = Omit<Step7Record, "format"> & {
  readonly format: typeof WINDOW_ARM_FORMAT;
  readonly judgment: Record<GoldenLeague, JudgmentFold>;
  /** Step 8a's counts: every arm carries its two fixes. */
  readonly s8a: Record<GoldenLeague, Step8aFold>;
  /** Step 8b's counts: step 9's replay read Y0's against step 8b's V5. */
  readonly s8b: Record<GoldenLeague, Step8bFold>;
  readonly s9: Record<GoldenLeague, Step9Fold>;
  readonly window: Record<GoldenLeague, WindowFold>;
};

export interface WindowTarget {
  readonly id: WindowArmId;
  readonly seedSet: SeedSet;
}

export const windowTargetName = (t: WindowTarget): string => `${t.id}.set${String(t.seedSet)}`;
export const windowFileOf = (dir: string, t: WindowTarget): string => join(dir, `${windowTargetName(t)}.json`);

export function planWindow(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly WindowTarget[]; readonly mine: readonly WindowTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? WINDOW_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(WINDOW_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${WINDOW_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = WINDOW_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface WindowPlayOptions {
  readonly env: Step1Env;
  readonly preflight: WindowPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: step 7's record with the judgment's counts, step 8a's, 8b's, step 9's and the window's. */
export function playWindowArm(arm: WindowArm, seedSet: SeedSet, opts: WindowPlayOptions): WindowRecord {
  const judgment: Record<GoldenLeague, JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const s8a: Record<GoldenLeague, Step8aFold> = { flat: emptyStep8aFold(), gen: emptyStep8aFold() };
  const s8b: Record<GoldenLeague, Step8bFold> = { flat: emptyStep8bFold(), gen: emptyStep8bFold() };
  const s9: Record<GoldenLeague, Step9Fold> = { flat: emptyStep9Fold(), gen: emptyStep9Fold() };
  const window: Record<GoldenLeague, WindowFold> = { flat: emptyWindowFold(), gen: emptyWindowFold() };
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
      foldWindowGame(window[league], o.events, tunables, (id) => players.get(id));
    },
  }) as Step7Record;
  return sanitize({ ...r, format: WINDOW_ARM_FORMAT, clock: WINDOW_CLOCK_LABEL, judgment, s8a, s8b, s9, window }) as unknown as WindowRecord;
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedWindowProblems(record: WindowRecord, arm: WindowArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== WINDOW_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${WINDOW_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined || record.s8a === undefined || record.s8b === undefined || record.s9 === undefined || record.window === undefined) problems.push("no window counts");
  if ((record.clock as string) !== WINDOW_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${WINDOW_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function windowCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(WINDOW_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface WindowRunOptions extends WindowPlayOptions {
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** Tests only. */
  readonly play?: (arm: WindowArm, seedSet: SeedSet) => WindowRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runWindow(opts: WindowRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(WINDOW_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --window: the cache is made from the full corpus alone. Nothing has played");
  const plan = planWindow(opts);
  const armOf = windowArmsAt(opts.preflight);
  const dir = windowCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket window: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = windowFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedWindowProblems(JSON.parse(readFileSync(path, "utf8")) as WindowRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --window: the cached ${windowTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(windowTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playWindowArm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(windowTargetName(t));
    log(`pocket window: ${windowTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 ------------------------------------------------------------------------------------------------------------

export interface WindowDigests {
  readonly format: typeof WINDOW_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: once named, the named build against the harness's own arm, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  /** Z0 held to `pocket-1.s9`'s recorded pins, which are those it was measured at. */
  readonly z0Pins: { readonly rules: "pocket-1.s9"; readonly measuredAt: string; readonly compared: boolean };
}

export interface WindowDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: WindowPreflight;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (Z0's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the pins Z0 is held to. */
  readonly z0Pins?: Readonly<Record<GoldenLeague, S1PinLeague>>;
  /** Tests only: the arm named (default `WINDOW_NAMED_ARM`, with `pocket-1.s9w` named). */
  readonly named?: { readonly arm: WindowArmId; readonly tunables: WindowArm["tunables"] };
}

export function runWindowDigests(opts: WindowDigestsOptions): WindowDigests {
  if (opts.env.dirty) throw new Error(WINDOW_DIRTY_REFUSAL);
  const armOf = windowArmsAt(opts.preflight);
  const named = opts.named ?? (windowNamed() ? { arm: WINDOW_NAMED_ARM, tunables: rulesTunables(WINDOW_RULES as StampedRules) } : undefined);
  const arms: Record<string, WindowDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  const full = opts.first === undefined;
  const pins = opts.z0Pins ?? POCKET_1_S9_PINS.leagues;
  for (const id of WINDOW_ARM_IDS) {
    const own = named?.arm === id
      ? { rules: String(named.tunables.engineRules?.name), tunables: named.tunables, overlayDigest: String(named.tunables.engineRules?.overlayDigest), tunablesDigest: stableDigest(named.tunables) }
      : armOf(id);
    const harness = named?.arm === id ? buildWindowArm(id, { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    const differ: string[] = [];
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, own.tunables, opts.first);
      leagues[league] = run.pins;
      if (id === "Z0" && (full || opts.z0Pins !== undefined)) differ.push(...pinDifferences(run.pins, pins[league]).map((d) => `Z0 ${league}: ${d}`));
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --window --digests: ${WINDOW_RULES} does not play the harness's ${id} (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket window digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    if (differ.length > 0) throw new Error(`pocket --window --digests: Z0 does not replay pocket-1.s9's pins: ${differ.join("; ")}. Nothing was written`);
    arms[id] = { rules: own.rules, overlayDigest: String(own.overlayDigest), tunablesDigest: own.tunablesDigest, leagues };
  }
  return {
    format: WINDOW_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, z0Pins: { rules: "pocket-1.s9", measuredAt: POCKET_1_S9_PINS.measuredAt, compared: full },
  };
}

export { PKG_ROOT as WINDOW_PKG_ROOT };
