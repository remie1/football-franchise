/**
 * ADR-089 THE PASSER'S TIMING STEP: THE ARMS AND THE FIT'S RECORD (M.34 R97 to R102; AM-32).
 *
 *  - **X0** `pocket-1.s9w` as named (the window step's Z4).
 *  - **X1** part 1 alone: routes and reads at real times (`pocket.timing.pace`).
 *  - **X2** part 2 alone: the hurried throw (`pocket.timing.hurry`).
 *  - **X3** both, the owner's choice.
 *
 * X1 to X3 are `pocket-1.s9w`'s build with `pocket.timing` on it, stamped `pocket-1.s7` (the harness's tag). Their blocks
 * differ in the two switches alone: `lookSeconds`, `spreadSeconds` and `ratingSd` are R98's, and `readySeconds` is the
 * route fit's kept times (`reports/adr-089-timing.fit.json`, R100), so X1 to X3 are refused until that record exists
 * (X2 carries the times unused). X3 is named `pocket-1.s9t` once P34 has landed, the fit is recorded and R-1 has played
 * (R102); until then no build names it (`timingNamed`).
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { stableDigest } from "../harness/digest.js";
import { STEP0_FILED_DIGEST } from "./filed.js";
import { ENGINE_RULES, overlayDigestOf, POCKET_1_S7_RULES, rulesTunables, timingBundle, type StampedRules, type TimingBlock } from "./rules.js";
import { buildWindowArm, type WindowArm, type WindowArmOptions } from "./windowArms.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

export const TIMING_ARM_IDS = Object.freeze(["X0", "X1", "X2", "X3"] as const);
export type TimingArmId = (typeof TIMING_ARM_IDS)[number];
/** The name R102 gives X3. Not in `ENGINE_RULES` yet. */
export const TIMING_RULES = "pocket-1.s9t";
/** The owner's choice (M.33 R96): both parts. */
export const TIMING_NAMED_ARM: TimingArmId = "X3";

export const isTimingArmId = (v: string): v is TimingArmId => (TIMING_ARM_IDS as readonly string[]).includes(v);

/** Whether this build names `pocket-1.s9t` (`ENGINE_RULES`). */
export const timingNamed = (): boolean => (ENGINE_RULES as readonly string[]).includes(TIMING_RULES);

/** R98's values, MEASURED from R97's: the look, the real spread of the read gap and the starters' `decisionMaking` spread. */
export const TIMING_LOOK_SECONDS = 0.6;
export const TIMING_SPREAD_SECONDS = 0.1;
export const TIMING_RATING_SD = 10.9;

export const DEPTH_CLASSES = Object.freeze(["QUICK", "SHORT", "INTERMEDIATE", "DEEP"] as const);
export type DepthClass = (typeof DEPTH_CLASSES)[number];
export type ReadySeconds = Readonly<Record<DepthClass, number>>;

/** Each arm's switches; X0 carries no block. */
export const TIMING_PARTS: Readonly<Record<TimingArmId, { readonly pace: boolean; readonly hurry: boolean } | undefined>> = Object.freeze({
  X0: undefined,
  X1: { pace: true, hurry: false },
  X2: { pace: false, hurry: true },
  X3: { pace: true, hurry: true },
});

/** An arm's block at `readySeconds`; `undefined` for X0. */
export function timingBlockOf(id: TimingArmId, readySeconds: ReadySeconds): TimingBlock | undefined {
  const parts = TIMING_PARTS[id];
  if (parts === undefined) return undefined;
  return Object.freeze({
    pace: Object.freeze({
      on: parts.pace,
      readySeconds: Object.freeze({ ...readySeconds }),
      lookSeconds: TIMING_LOOK_SECONDS,
      spreadSeconds: TIMING_SPREAD_SECONDS,
      ratingSd: TIMING_RATING_SD,
    }),
    hurry: Object.freeze({ on: parts.hurry }),
  });
}

// --- the fit record -------------------------------------------------------------------------------------------------

export const TIMING_ENTRY = "AM-32";
/** The timing step's view of the amendments file: every entry filed by step 10, cut after AM-32. */
export const TIMING_AMENDMENTS_PIN = "fnv1a:b3e49079";
export const TIMING_FIT_FILE = "reports/adr-089-timing.fit.json";
export const TIMING_FIT_FORMAT = "adr-089-timing-fit/v1";
export const TIMING_NO_FIT_REFUSAL = `pocket --timing: refused before anything plays: every arm but X0 reads the fitted route times, and ${TIMING_FIT_FILE} is not there. Run --timing --fit and commit its record. Nothing has played`;

export interface TimingFitClass {
  /** First-read throws to routes of the class (screens and air yards below 0 left out). */
  readonly n: number;
  /** Their mean release time, seconds. */
  readonly ours: number;
  /** The mean of R97's real first-read time of each of those throws' air-yard bin. */
  readonly target: number;
}

export interface TimingFitBin {
  readonly bin: string;
  readonly n: number;
  readonly ours: number | null;
  readonly real: number;
}

export interface TimingFitPlay {
  readonly k: number;
  readonly readySeconds: ReadySeconds;
  readonly classes: Readonly<Record<DepthClass, TimingFitClass>>;
  readonly bins: readonly TimingFitBin[];
  /** The summed squared miss over the four classes. */
  readonly loss: number;
  readonly overlayDigest: string;
  readonly tunablesDigest: string;
}

export interface TimingFitRecord {
  readonly format: typeof TIMING_FIT_FORMAT;
  readonly entry: typeof TIMING_ENTRY;
  readonly filedDigest: string;
  readonly amendments: string;
  readonly fingerprint: string;
  readonly commit: string;
  readonly at: { readonly arm: "X3"; readonly league: "gen"; readonly seedSet: 1 };
  readonly start: ReadySeconds;
  readonly maxPlays: number;
  readonly plays: readonly TimingFitPlay[];
  readonly kept: { readonly k: number; readonly readySeconds: ReadySeconds; readonly loss: number };
}

export function readTimingFit(path: string = join(PKG_ROOT, TIMING_FIT_FILE)): TimingFitRecord | undefined {
  if (!existsSync(path)) return undefined;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as TimingFitRecord;
  if (parsed.format !== TIMING_FIT_FORMAT) throw new Error(`${path}: not the timing step's fit record (format ${String(parsed.format)})`);
  if (parsed.amendments !== TIMING_AMENDMENTS_PIN || parsed.filedDigest !== STEP0_FILED_DIGEST) throw new Error(`${path}: stamped with amendments ${String(parsed.amendments)} and filing ${String(parsed.filedDigest)}, not this build's`);
  const kept = parsed.kept?.readySeconds;
  if (kept === undefined || DEPTH_CLASSES.some((c) => !Number.isFinite(kept[c]) || kept[c] <= 0)) throw new Error(`${path}: holds no kept route times`);
  return parsed;
}

// --- the arms -------------------------------------------------------------------------------------------------------

export type TimingArm = Omit<WindowArm, "id"> & { readonly id: TimingArmId };

export interface TimingArmOptions extends Pick<WindowArmOptions, "feel" | "outs" | "harness"> {
  /** The route times (the fit itself, and tests); otherwise the fit's record is read. */
  readonly readySeconds?: ReadySeconds;
  /** Where the fit's record is (tests). */
  readonly fitPath?: string;
}

export function buildTimingArm(id: TimingArmId, o: TimingArmOptions = {}): TimingArm {
  if (!isTimingArmId(id)) throw new RangeError(`the timing arms: ${String(id)} is not an arm (${TIMING_ARM_IDS.join(", ")})`);
  const base = buildWindowArm("Z4", {
    ...(o.feel === undefined ? {} : { feel: o.feel }),
    ...(o.outs === undefined ? {} : { outs: o.outs }),
    ...(o.harness === undefined ? {} : { harness: o.harness }),
  });
  let rules: StampedRules = base.rules;
  let tunables: WindowArm["tunables"] = base.tunables;
  if (id !== "X0") {
    const ready = o.readySeconds ?? readTimingFit(o.fitPath)?.kept.readySeconds;
    if (ready === undefined) throw new Error(TIMING_NO_FIT_REFUSAL);
    const block = timingBlockOf(id, ready)!;
    if (id === TIMING_NAMED_ARM && o.harness !== true && timingNamed()) {
      rules = TIMING_RULES as StampedRules;
      tunables = rulesTunables(rules);
      if (stableDigest(tunables.pocket.timing) !== stableDigest(block)) {
        throw new Error(`the timing arms: ${TIMING_RULES}'s block ${JSON.stringify(tunables.pocket.timing)} is not ${id}'s ${JSON.stringify(block)}`);
      }
    } else {
      rules = POCKET_1_S7_RULES;
      tunables = timingBundle(block);
    }
  }
  const digest = overlayDigestOf(tunables);
  const stamped = tunables.engineRules?.overlayDigest;
  const { overlayDigest: _overlay, ...rest } = base as unknown as Record<string, unknown>;
  void _overlay;
  return Object.freeze({
    ...rest,
    id,
    what: `AM-32's ${id}`,
    rules,
    tunables,
    digest,
    ...(stamped === undefined ? {} : { overlayDigest: stamped }),
    tunablesDigest: stableDigest(tunables),
  }) as unknown as TimingArm;
}
