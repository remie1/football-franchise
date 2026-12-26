/**
 * ADR-089 STEP 8a: THE PLAYS AND R-1 (M.20 R58, R62; AM-28).
 *
 *   pocket -- --step 8a [--shard i/n] [--arms U0,U3] [--seed-set 1|2]
 *   pocket -- --step 8a --digests --out <file.json>
 *
 * Every play is from a clean tree and cached by source fingerprint in `data-cache/pocket-step8a/`. R-1 plays with no
 * cache, and beside the folds reads the OFF proof from plays of its own: `legacy` at every caller against the step-0
 * golden pins, and each earlier named build against its recorded pins.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { MatchEventEnvelope } from "@ff/contracts";
import { stableDigest } from "../harness/digest.js";
import { CALLER_VERSIONS } from "../caller/anticipate.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
import { goldenGames, SEED_SETS, type SeedSet } from "./corpus.js";
import { foldDigests, gameBytesDigest, gameDigest, goldenStream, GOLDEN_LEAGUES, GOLDEN_PINS, type GoldenLeague } from "./golden.js";
import { emptyJudgmentFold, foldJudgmentGame, type JudgmentFold } from "./judgmentFold.js";
import { namedLeagueRun } from "./namedDigests.js";
import { POCKET_1_S5B_PINS } from "./s5bPins.js";
import { POCKET_1_S6L_PINS, POCKET_1_S7L_PINS, POCKET_1_S7J_PINS } from "./namedPins.js";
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
import { buildStep8aArm, step8aNamed, STEP8A_ARM_IDS, STEP8A_RULES, type Step8aArm, type Step8aArmId } from "./step8aArms.js";
import { emptyStep8aFold, foldStep8aGame, type Step8aFold } from "./step8aFold.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const STEP8A_ENTRY = "AM-28";
/** Step 8a's view of the amendments file: every entry filed by step 8a, cut after AM-28. */
export const STEP8A_AMENDMENTS_PIN = "fnv1a:7d18775c";
export const STEP8A_RECORDS = Object.freeze(["reports/adr-089-step8a.md", "reports/adr-089-step8a.json"] as const);
export const STEP8A_ARM_FORMAT = "adr-089-step8a-arm/v1";
export const STEP8A_DIGESTS_FORMAT = "adr-089-step8a-digests/v1";
export const STEP8A_CACHE_DIR = "data-cache/pocket-step8a";
export const STEP8A_CLOCK_LABEL = "shape L at R = 6 with the distance build (T6)";

export const STEP8A_DIRTY_REFUSAL = "pocket --step 8a: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";
export const STEP8A_NOT_NAMED_REFUSAL = `pocket --step 8a --digests: refused before anything plays: R-1 plays U3 as the named build ${STEP8A_RULES}, which this build does not name yet. Nothing has played`;

export interface Step8aPreflight {
  readonly pre: ReturnType<typeof preflightStep5b>;
  readonly amendments: string;
}

export function preflightStep8a(filedPath: string = join(PKG_ROOT, FILED_PATH), amendmentsPath: string = join(PKG_ROOT, AMENDMENTS_PATH)): Step8aPreflight {
  const pre = preflightStep5b(filedPath, amendmentsPath);
  const view = amendmentsThrough(amendmentsAtStep(loadAmendments(amendmentsPath, openFiling(filedPath)), "8a"), STEP8A_ENTRY);
  const amendments = amendmentsDigest(view);
  if (amendments !== STEP8A_AMENDMENTS_PIN) {
    throw new Error(`pocket --step 8a: refused before anything plays: the amendments file, cut after ${STEP8A_ENTRY}, digests to ${amendments}, not the pin ${STEP8A_AMENDMENTS_PIN}: an amendment is append-only. Nothing has played`);
  }
  return { pre, amendments };
}

export const step8aArmsAt = (preflight: Step8aPreflight): ((id: Step8aArmId) => Step8aArm) => (id) => buildStep8aArm(id, { feel: preflight.pre.feel, outs: preflight.pre.step6Answers });

export type Step8aRecord = Omit<Step7Record, "format"> & {
  readonly format: typeof STEP8A_ARM_FORMAT;
  readonly judgment: Record<GoldenLeague, JudgmentFold>;
  readonly s8a: Record<GoldenLeague, Step8aFold>;
};

export interface Step8aTarget {
  readonly id: Step8aArmId;
  readonly seedSet: SeedSet;
}

export const step8aTargetName = (t: Step8aTarget): string => `${t.id}.set${String(t.seedSet)}`;
export const step8aFileOf = (dir: string, t: Step8aTarget): string => join(dir, `${step8aTargetName(t)}.json`);

export function planStep8a(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet } = {}): { readonly targets: readonly Step8aTarget[]; readonly mine: readonly Step8aTarget[] } {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const ids = opts.arms ?? STEP8A_ARM_IDS;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !(STEP8A_ARM_IDS as readonly string[]).includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} is not an arm (${STEP8A_ARM_IDS.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = STEP8A_ARM_IDS.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  return { targets, mine: targets.filter((_, i) => i % shard.count === shard.index - 1) };
}

export interface Step8aPlayOptions {
  readonly env: Step1Env;
  readonly preflight: Step8aPreflight;
  /** Tests only: a cut corpus, never written to the cache. */
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
}

/** One arm at one seed set: step 7's record with the judgment's counts and step 8a's. */
export function playStep8aArm(arm: Step8aArm, seedSet: SeedSet, opts: Step8aPlayOptions): Step8aRecord {
  const judgment: Record<GoldenLeague, JudgmentFold> = { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() };
  const s8a: Record<GoldenLeague, Step8aFold> = { flat: emptyStep8aFold(), gen: emptyStep8aFold() };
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
    },
  }) as Step7Record;
  return sanitize({ ...r, format: STEP8A_ARM_FORMAT, clock: STEP8A_CLOCK_LABEL, judgment, s8a }) as unknown as Step8aRecord;
}

/** Why a cached record does not stand for this build's arm; empty when it does. */
export function cachedStep8aProblems(record: Step8aRecord, arm: Step8aArm, seedSet: SeedSet, env: Step1Env, amendments: string): readonly string[] {
  if (record.format !== STEP8A_ARM_FORMAT) return [`format ${String((record as { format?: unknown }).format)}, not ${STEP8A_ARM_FORMAT}`];
  const want = step3StampOf(arm.id as never, seedSet, env, amendments, FULL_CORPUS, arm as never);
  const problems = [...stampProblems(record.stamp, want)];
  if (record.judgment === undefined || record.s8a === undefined) problems.push("no step 8a counts");
  if ((record.clock as string) !== STEP8A_CLOCK_LABEL) problems.push(`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${STEP8A_CLOCK_LABEL}"`);
  if ((record.step7 as { readonly ratingOverridesDigest?: unknown } | undefined)?.ratingOverridesDigest !== (arm as unknown as { readonly ratingOverridesDigest: unknown }).ratingOverridesDigest) problems.push("the rating overrides are not this arm's");
  return problems;
}

export function step8aCacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(STEP8A_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export interface Step8aRunOptions extends Step8aPlayOptions {
  readonly cacheParent: string;
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly seedSet?: SeedSet;
  /** Tests only. */
  readonly play?: (arm: Step8aArm, seedSet: SeedSet) => Step8aRecord;
}

/** This shard's arm-sets, each played once and cached. */
export function runStep8a(opts: Step8aRunOptions): { readonly played: readonly string[]; readonly cached: readonly string[]; readonly dir: string } {
  if (opts.env.dirty) throw new Error(STEP8A_DIRTY_REFUSAL);
  if (opts.corpus !== undefined) throw new Error("pocket --step 8a: the cache is made from the full corpus alone. Nothing has played");
  const plan = planStep8a(opts);
  const armOf = step8aArmsAt(opts.preflight);
  const dir = step8aCacheDir(opts.cacheParent, opts.env);
  const log = opts.log ?? ((): void => undefined);
  log(`pocket step 8a: fingerprint ${opts.env.fingerprint}; amendments ${opts.preflight.amendments}; arms cached in ${dir}`);
  const played: string[] = [];
  const cached: string[] = [];
  for (const t of plan.mine) {
    const arm = armOf(t.id);
    const path = step8aFileOf(dir, t);
    if (existsSync(path)) {
      const problems = cachedStep8aProblems(JSON.parse(readFileSync(path, "utf8")) as Step8aRecord, arm, t.seedSet, opts.env, opts.preflight.amendments);
      if (problems.length > 0) throw new Error(`pocket --step 8a: the cached ${step8aTargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it`);
      cached.push(step8aTargetName(t));
      continue;
    }
    const record = opts.play?.(arm, t.seedSet) ?? playStep8aArm(arm, t.seedSet, opts);
    writeAtomic(path, jsonText(record));
    played.push(step8aTargetName(t));
    log(`pocket step 8a: ${step8aTargetName(t)} done`);
  }
  return { played, cached, dir };
}

// --- R-1 and the OFF proof -------------------------------------------------------------------------------------------

export interface LegacyFold {
  readonly canonicalFold: string;
  readonly byteFold: string;
  readonly events: number;
}

export interface OffEvidence {
  /** `legacy` at every caller, by league, each equal to the step-0 golden pin. */
  readonly legacy: Readonly<Record<string, Readonly<Record<string, LegacyFold>>>>;
  /** Each earlier named build's folds, each equal to its recorded pins. */
  readonly builds: Readonly<Record<string, Readonly<Record<string, S1PinLeague>>>>;
}

export interface Step8aDigests {
  readonly format: typeof STEP8A_DIGESTS_FORMAT;
  readonly commit: string;
  readonly fingerprint: string;
  readonly node: string;
  readonly caller: typeof STEP1_CALLER;
  readonly amendments: string;
  readonly arms: Readonly<Record<string, { readonly rules: string; readonly overlayDigest: string; readonly tunablesDigest: string; readonly leagues: Readonly<Record<string, S1PinLeague>> }>>;
  /** A check, never a pin: the named build against the harness's own U3, the rules name set aside. */
  readonly check: Readonly<Record<string, { readonly games: number; readonly differing: number }>>;
  readonly off: OffEvidence;
}

/** The recorded pins of each earlier named build, by name (`s8a.off`). */
export const EARLIER_BUILD_PINS: Readonly<Record<string, Readonly<Record<GoldenLeague, S1PinLeague>>>> = Object.freeze({
  "pocket-1.s5b": POCKET_1_S5B_PINS.arms.F0.leagues,
  "pocket-1.s6l": POCKET_1_S6L_PINS.leagues,
  "pocket-1.s7l": POCKET_1_S7L_PINS.leagues,
  "pocket-1.s7j": POCKET_1_S7J_PINS.leagues,
});

/** A named build's folds against its pins on one league; a difference names the field. */
export function pinDifferences(got: S1PinLeague, pin: S1PinLeague): readonly string[] {
  const out: string[] = [];
  for (const key of ["games", "canonicalFold", "byteFold", "events"] as const) if (got[key] !== pin[key]) out.push(`${key} ${String(got[key])}, pinned ${String(pin[key])}`);
  for (const key of ["canonicalFold", "byteFold", "events"] as const) if (got.first10[key] !== pin.first10[key]) out.push(`first10.${key} ${String(got.first10[key])}, pinned ${String(pin.first10[key])}`);
  return out;
}

/** `legacy`'s golden 50 games under one caller, folded as `GOLDEN_PINS` fold them. */
export function legacyFold(league: GoldenLeague, caller: (typeof CALLER_VERSIONS)[number]): LegacyFold {
  const canonical: string[] = [];
  const bytes: string[] = [];
  let events = 0;
  goldenGames(league, (o: { readonly events: readonly MatchEventEnvelope[] }) => {
    canonical.push(gameDigest(o.events));
    bytes.push(gameBytesDigest(o.events));
    events += goldenStream(o.events).length;
  }, { callerVersion: caller });
  return { canonicalFold: foldDigests(canonical), byteFold: foldDigests(bytes), events };
}

export interface Step8aDigestsOptions {
  readonly env: Step1Env;
  readonly preflight: Step8aPreflight;
  readonly log?: (line: string) => void;
  /** Tests only: a cut corpus (the OFF proof's pins are then not compared). */
  readonly first?: number;
  /** Tests only: the named bundle (default `rulesTunables("pocket-1.s8a")`, refused until the build is named). */
  readonly named?: () => Step8aArm["tunables"];
  /** Tests only: the OFF proof's plays. */
  readonly legacyPlay?: typeof legacyFold;
  readonly callers?: readonly (typeof CALLER_VERSIONS)[number][];
}

export function runStep8aDigests(opts: Step8aDigestsOptions): Step8aDigests {
  if (opts.env.dirty) throw new Error(STEP8A_DIRTY_REFUSAL);
  if (opts.named === undefined && !step8aNamed()) throw new Error(STEP8A_NOT_NAMED_REFUSAL);
  const armOf = step8aArmsAt(opts.preflight);
  const named = opts.named?.() ?? rulesTunables(STEP8A_RULES as StampedRules);
  const arms: Record<string, Step8aDigests["arms"][string]> = {};
  const check: Record<string, { games: number; differing: number }> = {};
  for (const id of STEP8A_ARM_IDS) {
    const arm = id === "U3" ? { rules: String(named.engineRules?.name), tunables: named, overlayDigest: String(named.engineRules?.overlayDigest), tunablesDigest: stableDigest(named) } : armOf(id);
    const harness = id === "U3" ? buildStep8aArm("U3", { feel: opts.preflight.pre.feel, outs: opts.preflight.pre.step6Answers, harness: true }) : undefined;
    const leagues: Record<string, S1PinLeague> = {};
    for (const league of GOLDEN_LEAGUES) {
      const run = namedLeagueRun(league, arm.tunables, opts.first);
      leagues[league] = run.pins;
      if (harness !== undefined) {
        const theirs = namedLeagueRun(league, harness.tunables, opts.first).nameless;
        const differing = run.nameless.filter((d, i) => d !== theirs[i]).length + Math.abs(theirs.length - run.nameless.length);
        if (differing > 0) throw new Error(`pocket --step 8a --digests: ${STEP8A_RULES} does not play the harness's U3 (${league}: ${String(differing)} game(s) differ with the rules name set aside). Nothing was written`);
        check[league] = { games: run.nameless.length, differing };
      }
      opts.log?.(`pocket step 8a digests: ${id} ${league}: ${String(run.pins.games)} games`);
    }
    arms[id] = { rules: arm.rules, overlayDigest: String(arm.overlayDigest), tunablesDigest: arm.tunablesDigest, leagues };
  }
  return {
    format: STEP8A_DIGESTS_FORMAT, commit: opts.env.commit, fingerprint: opts.env.fingerprint, node: opts.env.node, caller: STEP1_CALLER,
    amendments: opts.preflight.amendments, arms, check, off: offProof(opts, arms["U0"]!),
  };
}

/** The OFF proof (`s8a.off`), played here. U0 is `pocket-1.s7j` as named, so its plays are that build's evidence. Throws on any difference. */
function offProof(opts: Step8aDigestsOptions, u0: Step8aDigests["arms"][string]): OffEvidence {
  const full = opts.first === undefined;
  const legacy: Record<string, Record<string, LegacyFold>> = {};
  const builds: Record<string, Record<string, S1PinLeague>> = {};
  const differ: string[] = [];
  for (const league of GOLDEN_LEAGUES) {
    legacy[league] = {};
    for (const caller of opts.callers ?? CALLER_VERSIONS) {
      const got = (opts.legacyPlay ?? legacyFold)(league, caller);
      legacy[league]![caller] = got;
      const pin = GOLDEN_PINS[league][caller];
      if (got.canonicalFold !== pin.canonicalFold || got.byteFold !== pin.byteFold || got.events !== pin.events) differ.push(`legacy ${league} ${caller}`);
      opts.log?.(`pocket step 8a digests: OFF legacy ${league} ${caller}`);
    }
  }
  for (const [name, pins] of Object.entries(EARLIER_BUILD_PINS)) {
    builds[name] = {};
    for (const league of GOLDEN_LEAGUES) {
      const got = name === u0.rules ? u0.leagues[league]! : namedLeagueRun(league, rulesTunables(name as StampedRules), opts.first).pins;
      builds[name]![league] = got;
      if (full) differ.push(...pinDifferences(got, pins[league]).map((d) => `${name} ${league}: ${d}`));
      opts.log?.(`pocket step 8a digests: OFF ${name} ${league}`);
    }
  }
  if (differ.length > 0) throw new Error(`pocket --step 8a --digests: the OFF proof fails: ${differ.join("; ")}. Nothing was written`);
  return { legacy, builds };
}

export { PKG_ROOT as STEP8A_PKG_ROOT };
