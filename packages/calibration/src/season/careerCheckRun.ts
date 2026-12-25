/**
 * THE 20-SEASON CHECK, ONE SEED AT A TIME (ADR-087 §9, row D5b): the arms, the seed sets, the cache
 * and the checkpoint behind the `career-check` command (`careerCheckMain.ts`).
 *
 * One seed is one walk of the stand-in league (`runCareerCheck`), about 45-55 minutes for 20
 * seasons, so the command plays one seed per process and keeps what it played:
 *  - the finished rows at `data-cache/career-check/<fingerprint>/<arm>-<seed>-<seasons>.json`, so a
 *    seed is played once per build and the grader reads every seed's rows from there;
 *  - after each season, a checkpoint beside them (`...checkpoint.json`): the people the next season
 *    starts from and both readers' states. A seed stopped part-way (a killed process) carries on from
 *    its last finished season and gives the rows the unbroken walk gives. The checkpoint goes once
 *    the rows are written.
 *
 * The fingerprint covers what a seed's rows depend on: every workspace package's source
 * (`packages/<package>/src`, every file) except the few files of this check that the walk never
 * reaches (`CAREER_FINGERPRINT_LEAVES_OUT`: the grader, the command, the real-NFL side), the league
 * file's sha256, the engine rules (the walk plays `legacy`, the default; `runCapCheck` takes no
 * other), the caller version, the aging options' and the money options' names when they are not the
 * default, and this check's own version. A change to any of them starts a fresh
 * cache; a change to the grader or the report does not, so finished rows can be graded again. The
 * arm and the seed are in each file's name, so one build's folder holds every arm. The grade can
 * also read an earlier build's folder by name (`career-check --grade --build <fingerprint>`).
 *
 * The arms (one walk each):
 *  - `both`: growth and aging, and injuries (the check itself);
 *  - `development`: growth and aging alone (a diagnostic);
 *  - `incumbent` and `form`: both switches, with every head coach's depth-chart leanings
 *    (`StaffState.lineup`, ADR-087 C1) set to stick with the incumbent, or to play who looks best
 *    this week, from the first season (the coach-style check). The walk sets them again before every
 *    season, so a head coach the carousel seats takes them before he coaches a game.
 *
 * The people go to disk through a small codec (`encodeState`, `decodeState`): JSON with tags for
 * what JSON cannot say (a Set, a Map, an undefined property, NaN, an infinity, -0), so a checkpoint
 * comes back as the same objects. Anything else (a class instance, a function) is refused, not
 * guessed at. The walk keeps the coaches as one list under two names (`staff` is
 * `coaching.world.staff`, the coaching world of ADR-084); the checkpoint writes it once and reads it
 * back as one list (`encodePeople`, `decodePeople`). Each checkpoint is read back before it is kept
 * and refused unless it gives the walk's own people (`stateDifference`).
 *
 * Two processes on the same seed (a seed launched again while it still runs) never share a
 * temporary file: each write goes to a name of its own (`<file>.<pid>.<thread>.<n>.tmp`) and is
 * renamed over, so a file on disk is always one writer's whole file.
 *
 * Library code: it reads and writes files, never starts a process.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, sep } from "node:path";
import { threadId } from "node:worker_threads";
import type { StaffState } from "@ff/contracts";
import { DEFAULT_CALLER_VERSION, type CallerVersion } from "../caller/anticipate.js";
import { agingFromRecord, agingLabel, assertRulesAct, sameAging, type AgingSwitches } from "./agingFlags.js";
import { assertInjuryRecordNamed, assertMoneyActs, moneyFromRecord, moneyLabel, sameMoney, type MoneySwitches } from "./moneyFlags.js";
import { isPersonalityPart, type CapCheckInput, type PersonalityPart } from "./capCheck.js";
import { CAREER_ROWS_VERSION, runCareerCheck, type CareerCheckOptions, type CareerCheckpoint, type CareerCheckRows, type CareerReaderState } from "./careerCheck.js";
import type { DraftReaderState } from "./draftCheck.js";
import type { SeasonPeople } from "./realSeason.js";

/**
 * This check's own version: a change to what a record holds starts a fresh cache. 6: the aging
 * redesign's measure-only rows (ADR-087 §12, AB1; `CAREER_ROWS_VERSION` 6). 7: the week-8 rookies by
 * draft status (ADR-087 §12.5, AB4b; `CAREER_ROWS_VERSION` 7). A record of another version, or whose
 * rows are of another rows version, is never read beside these (`checkRecordVersion`): the
 * fingerprint already holds this number, and the loader refuses too. So the v6 baseline (AB1, build
 * 6b118e35f8d06440) is graded from a tree of version 6, as its own record.
 */
export const CAREER_CHECK_VERSION = 7;

/** The engine rules the walk plays (`runCapCheck` plays the default, `legacy`). */
export const CAREER_ENGINE_RULES = "legacy";

// --- arms and seeds ------------------------------------------------------------------------------

export const CAREER_ARMS = ["both", "development", "incumbent", "form"] as const;
export type CareerArm = (typeof CAREER_ARMS)[number];
export const isCareerArm = (a: string): a is CareerArm => (CAREER_ARMS as readonly string[]).includes(a);

/** The coach-style arms' leanings for every head coach (0..100 each; the veteran leaning left at its middle). */
export const COACH_STYLE_LINEUPS: Readonly<Record<"incumbent" | "form", NonNullable<StaffState["lineup"]>>> = {
  incumbent: { incumbent: 100, veteran: 50, form: 0 },
  form: { incumbent: 0, veteran: 50, form: 100 },
};

/**
 * Is he a head coach: his role, or the job he holds now (the last on his résumé, not ended), says so.
 * Franchise reads a team's leanings from its sitting head coach (`teamLineup`); setting them on every
 * head coach covers him whichever way he is listed.
 */
const isHeadCoach = (s: StaffState): boolean => {
  const job = s.career[s.career.length - 1];
  return s.role === "HEAD_COACH" || (job !== undefined && job.role === "HEAD_COACH" && job.lastSeason === undefined && job.ended === undefined);
};

/** Every head coach given these leanings; everyone else as he was. */
export function withHeadCoachLineups(staff: readonly StaffState[], lineup: NonNullable<StaffState["lineup"]>): StaffState[] {
  return staff.map((s) => (isHeadCoach(s) ? { ...s, lineup: { ...lineup } } : s));
}

/**
 * What an arm changes in the walk's input: the switches, and for the coach-style arms the staff.
 * `aging` (ADR-087 §12.1, AB3 and AB5; settled, `settleAging`) joins every arm's switches; at the
 * defaults (`{}`) nothing is added, so the walk's input is what it was before AB3. Options the arm
 * would not play are refused (`--injury-risk spot` on the `development` arm, which has injuries off),
 * so a record never names rules its walk did not play.
 */
export function armInput(arm: CareerArm, aging: AgingSwitches = {}): Pick<CapCheckInput, "players" | "staffTransform"> {
  assertRulesAct(aging, { development: true, injuries: arm !== "development" }, `the ${arm} arm`);
  switch (arm) {
    case "both": return { players: { development: true, injuries: true, ...aging } };
    case "development": return { players: { development: true, injuries: false, ...aging } };
    case "incumbent":
    case "form": {
      const lineup = COACH_STYLE_LINEUPS[arm];
      return { players: { development: true, injuries: true, ...aging }, staffTransform: (staff) => withHeadCoachLineups(staff, lineup) };
    }
  }
}

/**
 * A walk's players' personality as the many-season checks name it (ADR-102 §11, step 6): `all`, the switch
 * (every part, as the season command's `--personality` plays it), or one part alone (`PERSONALITY_PARTS`).
 */
export type PersonalityArm = "all" | PersonalityPart;
export const isPersonalityArm = (x: string): x is PersonalityArm => x === "all" || isPersonalityPart(x);

/** What a personality arm adds to an arm's input (`armInput`): the switch on the players, or the part alone. Absent, nothing. */
export function withPersonality<T extends Pick<CapCheckInput, "players">>(input: T, personality: PersonalityArm | undefined): T & Pick<CapCheckInput, "personalityPart"> {
  if (personality === undefined) return input;
  if (!isPersonalityArm(personality)) throw new Error(`no personality arm "${String(personality)}" (all, mood, draft, president)`);
  return personality === "all" ? { ...input, players: { ...input.players, personality: true } } : { ...input, personalityPart: personality };
}

/** The seed sets (the D5b plan): four tuning seeds, twelve grade seeds. */
export const CAREER_SEED_SETS: Readonly<Record<"tune" | "grade", readonly string[]>> = {
  tune: Array.from({ length: 4 }, (_, i) => `d5b-t${i + 1}`),
  grade: Array.from({ length: 12 }, (_, i) => `d5b-g${i + 1}`),
};

/** The `index`-th seed (from 1) of a set. */
export function seedOf(set: "tune" | "grade", index: number): string {
  const seeds = CAREER_SEED_SETS[set];
  if (!Number.isInteger(index) || index < 1 || index > seeds.length) throw new RangeError(`--index for the ${set} set runs 1 to ${seeds.length}, not ${index}`);
  return seeds[index - 1]!;
}

/** A seed is part of a file name: letters, digits, dot, dash and underscore only. */
export function assertSeedName(seed: string): void {
  if (!/^[A-Za-z0-9._-]+$/.test(seed)) throw new SyntaxError(`a seed names a cache file: letters, digits, ".", "-" and "_" only, not ${JSON.stringify(seed)}`);
}

// --- the fingerprint -----------------------------------------------------------------------------

export interface CareerFingerprintInput {
  readonly repoRoot: string;
  readonly leagueSha256: string;
  readonly engineRules: string;
  readonly callerVersion: string;
  /**
   * The aging options (ADR-087 §12.1, AB3; settled). Joined to the fingerprint by their name
   * (`agingLabel`) only when not the default, so a default run's fingerprint, and its cache folder,
   * are what they were before AB3.
   */
  readonly aging?: AgingSwitches;
  /**
   * The cap check's money and market options (`moneyFlags.ts`; settled). Joined to the fingerprint by
   * their name (`moneyLabel`) only when not the default, as the aging options are, so a run with none
   * keeps the fingerprint, and the cache folder, it had before they could be named.
   */
  readonly money?: MoneySwitches;
}

/**
 * Source files the fingerprint leaves out, repository-relative: this check's grader and command,
 * the real-NFL side of it (`careers/`, all but the usage and group pieces the reader shares), and the
 * stand-in recount (`standin/`).
 * None is reachable from the walk (`careerCheckRun.ts` and what it imports); a test reads the walk's
 * imports and holds this list to that, so a file the walk comes to import cannot stay left out.
 */
export const CAREER_FINGERPRINT_LEAVES_OUT: readonly string[] = [
  "packages/calibration/src/season/careerGrade.ts",
  "packages/calibration/src/season/careerCheckMain.ts",
  "packages/calibration/src/careers/baseline.ts",
  "packages/calibration/src/careers/data.ts",
  "packages/calibration/src/careers/main.ts",
  "packages/calibration/src/careers/measure.ts",
  "packages/calibration/src/careers/nflCareers.ts",
  "packages/calibration/src/careers/report.ts",
  "packages/calibration/src/careers/stats.ts",
  "packages/calibration/src/careers/wins.ts",
  // The real injury numbers the aging redesign's rows are set against (ADR-087 §12, AB1): the grader's alone.
  "packages/calibration/src/injuries/nflInjuries.ts",
  // The stand-in recount (ADR-087, owner's ruling 2026-11-06): a real-side measurement of the league file, never reached by the walk.
  "packages/calibration/src/standin/main.ts",
  "packages/calibration/src/standin/recount.ts",
  "packages/calibration/src/standin/report.ts",
  "packages/calibration/src/standin/rows.ts",
  "packages/calibration/src/standin/rules.ts",
  // Playing time by age (ADR-097 step 0): a real-side and sim-side count that watches the walk and never feeds it.
  "packages/calibration/src/playingTime/args.ts",
  "packages/calibration/src/playingTime/main.ts",
  "packages/calibration/src/playingTime/measure.ts",
  "packages/calibration/src/playingTime/real.ts",
  "packages/calibration/src/playingTime/plan.ts",
  "packages/calibration/src/playingTime/report.ts",
  "packages/calibration/src/playingTime/sim.ts",
  // The trade check's grade and command (ADR-095 step 7): its line reader (`trades/tradeLines.ts`) watches the walk and stays in.
  "packages/calibration/src/trades/tradeCheckMain.ts",
  "packages/calibration/src/trades/tradeGrade.ts",
  // The personality check's grade and command (ADR-102 step 6): its line reader (`season/personalityLines.ts`) watches the walk and stays in.
  "packages/calibration/src/season/personalityCheckMain.ts",
  "packages/calibration/src/season/personalityGrade.ts",
];

/** Every file under `dir`, repository-relative with "/", sorted. */
function filesUnder(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[])
    .filter((f) => statSync(join(dir, f)).isFile())
    .map((f) => f.split(sep).join("/"))
    .sort();
}

/**
 * The sha256 (first 16 hex digits) over every workspace package's source but the files left out
 * (`CAREER_FINGERPRINT_LEAVES_OUT`), each file framed as `path NUL length NUL bytes` in sorted
 * order, then the league file's sha256, the engine rules, the caller version, the aging options'
 * name when they are not the default (AB3), the money options' name when they are not the default
 * (`moneyLabel`), and `CAREER_CHECK_VERSION`, each framed the same way.
 */
export function careerFingerprint(input: CareerFingerprintInput): { fingerprint: string; files: number } {
  const hash = createHash("sha256");
  const add = (label: string, bytes: Buffer | string): void => {
    const b = typeof bytes === "string" ? Buffer.from(bytes, "utf8") : bytes;
    hash.update(label).update("\0").update(String(b.length)).update("\0").update(b);
  };
  const packages = join(input.repoRoot, "packages");
  const leftOut = new Set(CAREER_FINGERPRINT_LEAVES_OUT);
  let files = 0;
  for (const pkg of readdirSync(packages).sort()) {
    const src = join(packages, pkg, "src");
    if (!existsSync(src) || !statSync(src).isDirectory()) continue;
    for (const f of filesUnder(src)) {
      const path = `packages/${pkg}/src/${f}`;
      if (leftOut.has(path)) continue;
      add(path, readFileSync(join(src, f)));
      files++;
    }
  }
  if (files === 0) throw new Error(`career check's fingerprint: no package source under ${packages}`);
  add("league", input.leagueSha256);
  add("engineRules", input.engineRules);
  add("callerVersion", input.callerVersion);
  const aging = input.aging === undefined ? undefined : agingLabel(input.aging);
  if (aging !== undefined) add("aging", aging);
  const money = input.money === undefined ? undefined : moneyLabel(input.money);
  if (money !== undefined) add("money", money);
  add("version", String(CAREER_CHECK_VERSION));
  return { fingerprint: hash.digest("hex").slice(0, 16), files };
}

/** Where one seed's rows and its checkpoint live in a fingerprint's cache folder. */
export function careerCachePaths(cacheDir: string, arm: CareerArm, seed: string, seasons: number): { rows: string; checkpoint: string } {
  assertSeedName(seed);
  const stem = `${arm}-${seed}-${seasons}`;
  return { rows: join(cacheDir, `${stem}.json`), checkpoint: join(cacheDir, `${stem}.checkpoint.json`) };
}

// --- the codec -----------------------------------------------------------------------------------

type Tagged = { $set: unknown[] } | { $map: [unknown, unknown][] } | { $undef: 1 } | { $num: string } | { $obj: Record<string, unknown> };
const TAGS = new Set(["$set", "$map", "$undef", "$num", "$obj"]);

const isPlain = (v: object): boolean => {
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
};

/**
 * A value as plain JSON, with tags for what JSON cannot say: a Set (`$set`), a Map (`$map`), an
 * undefined property or array item (`$undef`), NaN, an infinity or -0 (`$num`), and a plain object
 * whose only key would read as a tag (`$obj`). Anything that is not a plain object, an array, a Set,
 * a Map, a string, a number, a boolean, null or undefined is refused.
 */
export function encodeState(value: unknown, path = "$"): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (value === undefined) return { $undef: 1 } satisfies Tagged;
  if (typeof value === "number") {
    if (Number.isNaN(value)) return { $num: "NaN" } satisfies Tagged;
    if (value === Infinity) return { $num: "Infinity" } satisfies Tagged;
    if (value === -Infinity) return { $num: "-Infinity" } satisfies Tagged;
    if (Object.is(value, -0)) return { $num: "-0" } satisfies Tagged;
    return value;
  }
  if (typeof value !== "object") throw new TypeError(`career check's codec: ${path} is a ${typeof value}, which a checkpoint cannot keep`);
  if (Array.isArray(value)) return value.map((v, i) => encodeState(v, `${path}[${i}]`));
  if (value instanceof Set) return { $set: [...value].map((v, i) => encodeState(v, `${path}<set ${i}>`)) } satisfies Tagged;
  if (value instanceof Map) return { $map: [...value].map(([k, v], i) => [encodeState(k, `${path}<key ${i}>`), encodeState(v, `${path}<value ${i}>`)]) } satisfies Tagged;
  if (!isPlain(value)) throw new TypeError(`career check's codec: ${path} is a ${value.constructor?.name ?? "class instance"}, which a checkpoint cannot keep`);
  const out: Record<string, unknown> = {};
  const keys = Object.keys(value);
  for (const k of keys) out[k] = encodeState((value as Record<string, unknown>)[k], `${path}.${k}`);
  return keys.length === 1 && TAGS.has(keys[0]!) ? ({ $obj: out } satisfies Tagged) : out;
}

/** `encodeState` undone. */
export function decodeState(value: unknown): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(decodeState);
  const keys = Object.keys(value);
  if (keys.length === 1 && TAGS.has(keys[0]!)) {
    const v = value as Record<string, unknown>;
    if ("$set" in v) return new Set((v.$set as unknown[]).map(decodeState));
    if ("$map" in v) return new Map((v.$map as [unknown, unknown][]).map(([k, x]) => [decodeState(k), decodeState(x)]));
    if ("$undef" in v) return undefined;
    if ("$num" in v) return v.$num === "NaN" ? NaN : v.$num === "Infinity" ? Infinity : v.$num === "-Infinity" ? -Infinity : -0;
    const inner = v.$obj as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(inner)) out[k] = decodeState(inner[k]);
    return out;
  }
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = decodeState((value as Record<string, unknown>)[k]);
  return out;
}

/**
 * Are two states the same objects: the same keys (an undefined property is not a missing one),
 * Sets and Maps with the same members in the same order, numbers by `Object.is`. The first
 * difference's path, or null.
 */
export function stateDifference(a: unknown, b: unknown, path = "$"): string | null {
  if (typeof a === "number" && typeof b === "number") return Object.is(a, b) ? null : path;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return a === b ? null : path;
  if (Array.isArray(a) !== Array.isArray(b) || (a instanceof Set) !== (b instanceof Set) || (a instanceof Map) !== (b instanceof Map)) return path;
  if (Array.isArray(a)) {
    const bb = b as unknown[];
    if (a.length !== bb.length) return `${path}.length`;
    for (let i = 0; i < a.length; i++) { const d = stateDifference(a[i], bb[i], `${path}[${i}]`); if (d !== null) return d; }
    return null;
  }
  if (a instanceof Set) return stateDifference([...a], [...(b as Set<unknown>)], `${path}<set>`);
  if (a instanceof Map) return stateDifference([...a], [...(b as Map<unknown, unknown>)], `${path}<map>`);
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length || ka.some((k, i) => k !== kb[i])) return `${path}{keys}`;
  for (const k of ka) {
    const d = stateDifference((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${path}.${k}`);
    if (d !== null) return d;
  }
  return null;
}

/**
 * The people as a checkpoint keeps them: `encodeState`, with the coaches written once when the walk
 * keeps them as one list under two names (`staff` the very array `coaching.world.staff` is; `staff`
 * is then written as null in its place and `sharedStaff` is true).
 */
export function encodePeople(people: SeasonPeople): { people: unknown; sharedStaff: boolean } {
  const sharedStaff = people.coaching !== undefined && people.staff !== undefined && people.staff === people.coaching.world.staff;
  return { people: encodeState(sharedStaff ? { ...people, staff: null } : people), sharedStaff };
}

/** `encodePeople` undone: with `sharedStaff`, `staff` is the coaching world's staff again, one array. */
export function decodePeople(encoded: unknown, sharedStaff: boolean): SeasonPeople {
  const people = decodeState(encoded) as SeasonPeople;
  if (!sharedStaff) return people;
  if (people.coaching === undefined || (people as { staff?: unknown }).staff !== null) {
    throw new Error("career check: a checkpoint that shares its staff with the coaching world has no coaching world, or a staff of its own");
  }
  people.staff = people.coaching.world.staff;
  return people;
}

/**
 * Where a checkpoint's people, read back, differ from the walk's own: `stateDifference`, and the
 * coaches still one list when they were one. Null when they are the same.
 */
export function peopleDifference(back: SeasonPeople, people: SeasonPeople): string | null {
  const d = stateDifference(back, people);
  if (d !== null) return d;
  const shared = (p: SeasonPeople) => p.coaching !== undefined && p.staff === p.coaching.world.staff;
  return shared(back) === shared(people) ? null : "$.staff<shared with coaching.world.staff>";
}

// --- one seed ------------------------------------------------------------------------------------

/** One seed's finished rows as the cache keeps them, with how they were made. */
export interface CareerSeedRecord {
  readonly version: typeof CAREER_CHECK_VERSION;
  readonly seed: string;
  readonly arm: CareerArm;
  readonly seasons: number;
  readonly firstSeason: number;
  readonly fingerprint: string;
  readonly league: { readonly path: string; readonly sha256: string };
  readonly engineRules: string;
  readonly callerVersion: string;
  /** The aging options the walk played under (AB3), only when not the default. */
  readonly aging?: AgingSwitches;
  /** The money and market options the walk played under (`moneyFlags.ts`), only when not the default. */
  readonly money?: MoneySwitches;
  /** The players' personality the walk played (ADR-102 step 6), only when on. */
  readonly personality?: PersonalityArm;
  /** Real seconds each season took (a resumed seed's seasons before the checkpoint are the run's that took it). */
  readonly seconds: number[];
  /** The rows (no timing in them: a resumed seed's rows are the unbroken walk's). */
  readonly rows: CareerCheckRows;
}

/** A checkpoint as the cache keeps it. */
interface CheckpointFile {
  readonly version: typeof CAREER_CHECK_VERSION;
  readonly seed: string;
  readonly arm: CareerArm;
  readonly seasons: number;
  readonly fingerprint: string;
  /** The aging options the walk played under (AB3), only when not the default; a resume plays under them. */
  readonly aging?: AgingSwitches;
  /** The money and market options the walk played under, only when not the default; a resume plays under them. */
  readonly money?: MoneySwitches;
  /** The players' personality the walk played (ADR-102 step 6), only when on; a resume must name the same. */
  readonly personality?: PersonalityArm;
  readonly seasonsDone: number;
  readonly seconds: number[];
  readonly reader: CareerReaderState;
  readonly draft: DraftReaderState;
  /** `encodePeople` of the people, and whether it wrote their staff once (shared with the coaching world). */
  readonly people: unknown;
  readonly sharedStaff: boolean;
}

/** Thrown by the `stopAfter` test hook once its checkpoint is on disk: a stand-in for a killed process. */
export class CareerCheckStopped extends Error {
  constructor(readonly seasonsDone: number) {
    super(`career check stopped after ${seasonsDone} seasons (the stopAfter hook)`);
  }
}

export interface CareerSeedOptions {
  readonly file: CapCheckInput["file"];
  /** The league file as the record names it, and its sha256. */
  readonly league: { readonly path: string; readonly sha256: string };
  readonly seed: string;
  readonly arm: CareerArm;
  readonly seasons: number;
  /** The fingerprint's cache folder (`data-cache/career-check/<fingerprint>`). */
  readonly cacheDir: string;
  readonly fingerprint: string;
  readonly callerVersion?: CallerVersion;
  /**
   * The aging options (ADR-087 §12.1, AB3; settled), which the fingerprint must cover
   * (`CareerFingerprintInput.aging`). Absent, the defaults.
   */
  readonly aging?: AgingSwitches;
  /**
   * The cap check's money and market options (`moneyFlags.ts`; settled), which the fingerprint must cover
   * (`CareerFingerprintInput.money`). Absent, the defaults. With the GMs' durability read from the
   * record, `aging` must name the injury record (`withInjuryRecord`).
   */
  readonly money?: MoneySwitches;
  /** After each season played here, with its real seconds. */
  readonly onSeason?: (season: number, seconds: number) => void;
  /** After each season, another check's watcher (`CareerCheckOptions.watch`; ADR-081 M5). Watches only. */
  readonly watch?: CareerCheckOptions["watch"];
  /** Every day, another check's day watcher (`CareerCheckOptions.watchDay`; ADR-102 step 6). Watches only. */
  readonly watchDay?: CareerCheckOptions["watchDay"];
  /**
   * The players' personality (ADR-102 step 6, `withPersonality`), which the caller's cache folder must tell
   * apart (the fingerprint does not cover it): recorded with the rows and the checkpoint, and a record or
   * checkpoint of another is refused. Absent, none.
   */
  readonly personality?: PersonalityArm;
  /** Test hook: stop (throw `CareerCheckStopped`) once this many seasons are done and checkpointed. */
  readonly stopAfter?: number;
}

let tmpCount = 0;

/**
 * Write a file whole or not at all: to a temporary name beside it, then renamed over. The temporary
 * name is this writer's own (`<path>.<pid>.<thread>.<n>.tmp`), so two processes writing the same
 * file never write into one temporary file; the last rename wins with a whole file.
 */
export function writeWhole(path: string, text: string): void {
  const tmp = `${path}.${String(process.pid)}.${String(threadId)}.${String(tmpCount++)}.tmp`;
  try {
    writeFileSync(tmp, text);
    renameSync(tmp, path);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

function readCheckpoint(path: string, o: CareerSeedOptions): CareerCheckpoint & { seconds: number[]; aging: AgingSwitches; money: MoneySwitches } {
  const c = JSON.parse(readFileSync(path, "utf8")) as CheckpointFile;
  const refuse = (what: string): never => {
    throw new Error(`career check: the checkpoint ${path} is for another ${what}; remove it to start the seed again`);
  };
  // The plain fields first, so a checkpoint for another build is refused by name before its people are read.
  const mismatch = c.version !== CAREER_CHECK_VERSION ? "version" : c.seed !== o.seed ? "seed" : c.arm !== o.arm ? "arm"
    : c.seasons !== o.seasons ? "seasons" : c.fingerprint !== o.fingerprint ? "fingerprint"
    : c.personality !== o.personality ? "personality" : undefined;
  if (mismatch !== undefined) refuse(mismatch);
  // AB3: the aging options it recorded, then (its people read) the ones the players' memory says the steps ran with.
  const aging = agingFromRecord(c.aging as Readonly<Record<string, unknown>> | undefined);
  if (!sameAging(aging, o.aging ?? {})) refuse("set of aging options");
  // The money and market options it recorded.
  const money = moneyFromRecord(c.money as Readonly<Record<string, unknown>> | undefined);
  if (!sameMoney(money, o.money ?? {})) refuse("set of money options");
  const people = decodePeople(c.people, c.sharedStaff);
  const ran = people.playerMemory?.switches;
  if (ran !== undefined && !sameAging(agingFromRecord(ran), aging)) refuse("set of aging options");
  return { seasonsDone: c.seasonsDone, people, reader: c.reader, draft: c.draft, seconds: [...c.seconds], aging, money };
}

/**
 * A record read from the cache, refused unless it is this check's version with rows of this rows
 * version: rows of two versions are never pooled or graded together (a record of version 5 lacks
 * version 6's rows, and its rows would read as no data in some rows and as values in others).
 * A record of an older version is graded from a tree of that version (the v6 baseline, AB1's build
 * 6b118e35f8d06440, from a version-6 tree), so the refusal says so; any other is played again.
 */
export function checkRecordVersion(record: CareerSeedRecord, path: string): CareerSeedRecord {
  const v = (record as { version?: unknown }).version, rv = (record as { rows?: { version?: unknown } }).rows?.version;
  if (v !== CAREER_CHECK_VERSION || rv !== CAREER_ROWS_VERSION) throw new CareerRecordVersionError(path, v, rv);
  return record;
}

/**
 * A cached record of another check or rows version, as `checkRecordVersion` refuses it. `older`: its
 * check version is a number under this tree's, so a tree of its own version can grade it.
 */
export class CareerRecordVersionError extends Error {
  readonly older: boolean;
  constructor(readonly path: string, readonly check: unknown, readonly rows: unknown) {
    const older = typeof check === "number" && check < CAREER_CHECK_VERSION;
    super(`career check: ${path} holds a record of check version ${String(check)} (rows version ${String(rows)}), not ${CAREER_CHECK_VERSION} (rows ${CAREER_ROWS_VERSION}); ` +
      "records of two versions are never read together: " +
      (older ? `grade it from a tree of check version ${String(check)} (check one out and grade there), or play the seed again on this build` : "play the seed again on this build"));
    this.name = "CareerRecordVersionError";
    this.older = older;
  }
}

/**
 * One seed's rows: read from the cache if they are there; else played, carrying on from a checkpoint
 * if one is there, a checkpoint written after every season, the rows written at the end and the
 * checkpoint removed. `from` says which.
 */
export function runCareerSeed(o: CareerSeedOptions): { record: CareerSeedRecord; from: "cache" | "run" | "resumed" } {
  if (!Number.isInteger(o.seasons) || o.seasons < 1) throw new RangeError(`seasons must be a whole number, 1 or more, not ${o.seasons}`);
  // Money options the arm would not play, and the GMs' record read without the record named, are refused
  // before anything is read or played (the aging options are refused by the arm's input, `armInput`).
  const injuries = o.arm !== "development";
  assertMoneyActs(o.money ?? {}, { injuries }, `the ${o.arm} arm`);
  assertInjuryRecordNamed(o.aging ?? {}, o.money ?? {}, { injuries });
  mkdirSync(o.cacheDir, { recursive: true });
  const paths = careerCachePaths(o.cacheDir, o.arm, o.seed, o.seasons);
  if (existsSync(paths.rows)) {
    const cached = checkRecordVersion(JSON.parse(readFileSync(paths.rows, "utf8")) as CareerSeedRecord, paths.rows);
    if (!sameAging(agingFromRecord(cached.aging as Readonly<Record<string, unknown>> | undefined), o.aging ?? {})) {
      throw new Error(`career check: ${paths.rows} was played under other aging options than these; its folder's fingerprint should have told them apart`);
    }
    if (!sameMoney(moneyFromRecord(cached.money as Readonly<Record<string, unknown>> | undefined), o.money ?? {})) {
      throw new Error(`career check: ${paths.rows} was played under other money options than these; its folder's fingerprint should have told them apart`);
    }
    if (cached.personality !== o.personality) {
      throw new Error(`career check: ${paths.rows} was played with another personality (${cached.personality ?? "none"}, not ${o.personality ?? "none"}); its folder should have told them apart`);
    }
    return { record: cached, from: "cache" };
  }
  const resume = existsSync(paths.checkpoint) ? readCheckpoint(paths.checkpoint, o) : undefined;
  const seconds: number[] = resume?.seconds ?? [];
  const callerVersion = o.callerVersion ?? DEFAULT_CALLER_VERSION;
  // AB3: a resumed walk plays under the options its checkpoint recorded (checked against these above).
  const aging: AgingSwitches = resume?.aging ?? o.aging ?? {};
  const agingRecord = agingLabel(aging) === undefined ? {} : { aging };
  // The money options likewise: a resumed walk plays under its checkpoint's (checked against these above).
  const money: MoneySwitches = resume?.money ?? o.money ?? {};
  const moneyRecord = moneyLabel(money) === undefined ? {} : { money };
  const personalityRecord = o.personality === undefined ? {} : { personality: o.personality };
  const rows = runCareerCheck({
    seed: o.seed, file: o.file, seasons: o.seasons,
    ...(o.callerVersion === undefined ? {} : { callerVersion: o.callerVersion }),
    ...withPersonality(armInput(o.arm, aging), o.personality),
    ...money,
    onYear: (y) => {
      seconds.push(y.seconds);
      o.onSeason?.(y.leagueYear - 1, y.seconds);
    },
  }, {
    ...(resume === undefined ? {} : { resume }),
    ...(o.watch === undefined ? {} : { watch: o.watch }),
    ...(o.watchDay === undefined ? {} : { watchDay: o.watchDay }),
    onCheckpoint: (cp) => {
      if (cp.seasonsDone < o.seasons) {
        const encoded = encodePeople(cp.people);
        const file: CheckpointFile = {
          version: CAREER_CHECK_VERSION, seed: o.seed, arm: o.arm, seasons: o.seasons, fingerprint: o.fingerprint, ...agingRecord, ...moneyRecord, ...personalityRecord,
          seasonsDone: cp.seasonsDone, seconds: [...seconds], reader: cp.reader, draft: cp.draft, ...encoded,
        };
        const text = JSON.stringify(file);
        // Kept only if it reads back as the walk's own people (the coaching world among them).
        const back = JSON.parse(text) as CheckpointFile;
        const d = peopleDifference(decodePeople(back.people, back.sharedStaff), cp.people);
        if (d !== null) throw new Error(`career check: the checkpoint after ${cp.seasonsDone} seasons does not read back as the walk's people (at ${d})`);
        writeWhole(paths.checkpoint, text);
      }
      if (o.stopAfter !== undefined && cp.seasonsDone === o.stopAfter) throw new CareerCheckStopped(cp.seasonsDone);
    },
  });
  const record: CareerSeedRecord = {
    version: CAREER_CHECK_VERSION, seed: o.seed, arm: o.arm, seasons: o.seasons, firstSeason: o.file.season,
    fingerprint: o.fingerprint, league: o.league, engineRules: CAREER_ENGINE_RULES, callerVersion, ...agingRecord, ...moneyRecord, ...personalityRecord, seconds, rows,
  };
  writeWhole(paths.rows, JSON.stringify(record));
  rmSync(paths.checkpoint, { force: true });
  return { record, from: resume === undefined ? "run" : "resumed" };
}

/** The finished rows of these seeds in one arm, from the cache; the seeds with none are listed. */
export function readCareerRecords(cacheDir: string, arm: CareerArm, seeds: readonly string[], seasons: number): {
  records: Map<string, CareerSeedRecord>; missing: string[];
} {
  const records = new Map<string, CareerSeedRecord>();
  const missing: string[] = [];
  for (const seed of seeds) {
    const { rows } = careerCachePaths(cacheDir, arm, seed, seasons);
    if (existsSync(rows)) records.set(seed, checkRecordVersion(JSON.parse(readFileSync(rows, "utf8")) as CareerSeedRecord, rows));
    else missing.push(seed);
  }
  return { records, missing };
}

/**
 * The aging options a grade reads (ADR-087 AB3): every record's own (`CareerSeedRecord.aging`), which
 * must all be one set. `asked` (settled) is what the grade was asked for: the typed flags, or for a
 * grade of the tree's own build the defaults when none were typed; a record played under others is
 * refused. With `asked` undefined (a `--build` grade with no aging flags) the records' own options are
 * taken, so the report is named and headed by the rules its rows were played under.
 */
export function gradedAging(records: readonly Pick<CareerSeedRecord, "aging" | "arm" | "seed">[], asked: AgingSwitches | undefined): AgingSwitches {
  let found: { aging: AgingSwitches; from: string } | undefined;
  for (const r of records) {
    const own = agingFromRecord(r.aging as Readonly<Record<string, unknown>> | undefined);
    const from = `${r.arm}-${r.seed}`;
    if (asked !== undefined && !sameAging(own, asked)) {
      throw new Error(`career-check: ${from} was played under aging options ${agingLabel(own) ?? "position (the default)"}, not the ${agingLabel(asked) ?? "position (the default)"} asked for`);
    }
    if (found !== undefined && !sameAging(own, found.aging)) {
      throw new Error(`career-check: the rows mix aging options (${found.from} ${agingLabel(found.aging) ?? "position"}, ${from} ${agingLabel(own) ?? "position"}); grade one set at a time`);
    }
    found ??= { aging: own, from };
  }
  return asked ?? found?.aging ?? {};
}

/**
 * The money and market options a grade reads, as `gradedAging` reads the aging options: every record's
 * own (`CareerSeedRecord.money`), which must all be one set; `asked` (settled) is what the grade was
 * asked for, and a record played under others is refused; with `asked` undefined (a `--build` grade
 * with no money flags) the records' own are taken.
 */
export function gradedMoney(records: readonly Pick<CareerSeedRecord, "money" | "arm" | "seed">[], asked: MoneySwitches | undefined): MoneySwitches {
  let found: { money: MoneySwitches; from: string } | undefined;
  for (const r of records) {
    const own = moneyFromRecord(r.money as Readonly<Record<string, unknown>> | undefined);
    const from = `${r.arm}-${r.seed}`;
    if (asked !== undefined && !sameMoney(own, asked)) {
      throw new Error(`career-check: ${from} was played under money options ${moneyLabel(own) ?? "none (the default)"}, not the ${moneyLabel(asked) ?? "none (the default)"} asked for`);
    }
    if (found !== undefined && !sameMoney(own, found.money)) {
      throw new Error(`career-check: the rows mix money options (${found.from} ${moneyLabel(found.money) ?? "none"}, ${from} ${moneyLabel(own) ?? "none"}); grade one set at a time`);
    }
    found ??= { money: own, from };
  }
  return asked ?? found?.money ?? {};
}

/** One build's folder in the cache: its finished rows by arm, and the versions its first finished record holds. */
export interface CareerBuild {
  readonly fingerprint: string;
  readonly rows: Record<string, number>;
  /**
   * The aging options' name (`agingLabel`) the folder's first finished record played under (AB3):
   * undefined at the defaults or with no finished record; `"unknown"` for options this version does not know.
   */
  readonly aging?: string;
  /** The money options' name (`moneyLabel`) the same record played under; undefined at the defaults, `"unknown"` for options this version does not know. */
  readonly money?: string;
  /**
   * The check version and rows version of the folder's first finished record (by file name), null
   * with no finished record; a field the record lacks, or a record that does not parse, reads null.
   */
  readonly version: { readonly check: number | null; readonly rows: number | null } | null;
  /** Its records are this build's versions (`CAREER_CHECK_VERSION`, `CAREER_ROWS_VERSION`), so the grader can read them (`checkRecordVersion`). */
  readonly gradable: boolean;
}

/**
 * Each build's folder under the cache root (`data-cache/career-check`), how many finished rows it
 * holds by arm, and whether its records are of this check's versions: a folder of another version
 * is refused by the grader (`checkRecordVersion`), so the command marks it rather than suggest it.
 */
export function listCareerBuilds(cacheRoot: string): CareerBuild[] {
  if (!existsSync(cacheRoot)) return [];
  return readdirSync(cacheRoot).sort().filter((f) => /^[0-9a-f]{16}$/.test(f) && statSync(join(cacheRoot, f)).isDirectory()).map((fingerprint) => {
    const rows: Record<string, number> = {};
    let first: string | undefined;
    for (const f of readdirSync(join(cacheRoot, fingerprint)).sort()) {
      const arm = CAREER_ARMS.find((a) => f.startsWith(`${a}-`) && f.endsWith(".json") && !f.endsWith(".checkpoint.json"));
      if (arm === undefined) continue;
      rows[arm] = (rows[arm] ?? 0) + 1;
      first ??= f;
    }
    let version: CareerBuild["version"] = null;
    let aging: string | undefined;
    let money: string | undefined;
    if (first !== undefined) {
      const num = (x: unknown) => (typeof x === "number" ? x : null);
      try {
        const r = JSON.parse(readFileSync(join(cacheRoot, fingerprint, first), "utf8")) as { version?: unknown; rows?: { version?: unknown }; aging?: unknown; money?: unknown };
        version = { check: num(r?.version), rows: num(r?.rows?.version) };
        try {
          aging = agingLabel(agingFromRecord(r?.aging as Readonly<Record<string, unknown>> | undefined));
        } catch {
          aging = "unknown";
        }
        try {
          money = moneyLabel(moneyFromRecord(r?.money as Readonly<Record<string, unknown>> | undefined));
        } catch {
          money = "unknown";
        }
      } catch {
        version = { check: null, rows: null };
      }
    }
    const gradable = version !== null && version.check === CAREER_CHECK_VERSION && version.rows === CAREER_ROWS_VERSION;
    return { fingerprint, rows, ...(aging === undefined ? {} : { aging }), ...(money === undefined ? {} : { money }), version, gradable };
  });
}
