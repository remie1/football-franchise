/**
 * `pnpm --filter @ff/calibration pocket -- --step 7 [--shard i/3] --report reports/adr-089-step7.md --out reports/adr-089-step7.json`
 * `pnpm --filter @ff/calibration pocket -- --step 7 --digests --out <file>`
 *
 * ADR-089 STEP 7: THE GATE (step-7 plan §10.3; K0, plan §3.1 item 1) AND THE HARNESS (plan §3.2, K2;
 * §5 to §9; "commit 11", switched off). The gate refuses first, by a refusal that names every
 * condition it still waits for; once it is open the preflight (`preflightStep7`) reads the filings,
 * the arms are built under the owner's answers and played (`playStep7Arm`), cached by source
 * fingerprint, and graded (`s7Grade.ts`). FL3 is filed; the gate still waits for the step-7 bundle and its record
 * (items 5 and 6), so nothing plays yet. The gate opens only when all of these hold, numbered as the plan numbers them:
 *  1. step 6's records are final (`STEP6_RECORDS_FINAL`), and the committed record
 *     (`reports/adr-089-step6.json`, a two-seed-set grade) holds no build fault and no guard breach;
 *  2. every graded miss in that record equals, word for word, an item of AM-15's `rule.knownMisses`,
 *     and the owner's Go on is on file, read by its time from AM-15 (`rule.gate.step7.answeredAt`,
 *     equal to the time of AM-15's `ownersWord`, whose words are "Go on"), never from a flag (step 7
 *     takes no `--after-owner`, `STEP7_AFTER_OWNER_REFUSAL`);
 *  3. P19 is in contracts (the attribute registry holds pocketFeel) and its A2 has landed: every
 *     player of the committed stand-in league carries pocketFeel, read through the registry id
 *     (`getAttr`);
 *  4. the step-7 view of the amendments file (`amendmentsAtStep(file, "7")`) equals
 *     `STEP7_AMENDMENTS_PIN`; step 7's guard (`guardFor(view, "7")`) is AM-16's; the entry that
 *     supersedes `s7.mirror` at step 7 is AM-17; AM-18 and AM-19 are filed; AM-20 and AM-21 are
 *     filed with the owner's words (each `ownersWord` with its time and words; AM-21's with the
 *     tackle-box and grounding cards, each with the time of its tap), and each field of their
 *     `rule.answers` names one of its options (`STEP7_FIRST_HALF_ANSWERS`, `STEP7_SECOND_HALF_ANSWERS`;
 *     any option opens the gate, so none is privileged, and the readings filed as CHOSEN, AM-20's
 *     `neverRises` and AM-21's `guessTick`, may be overruled before they are filed); no value in the
 *     view still begins "TO FILL";
 *  5. every step-7 petition an arm reads is lifted (P13, P14, P15 and P21, the first half's; P22
 *     and P24, the second's; and P23 when AM-21's grounding is CALL; `step7PetitionsOut`; all lifted
 *     at step 7's lift, so this part of the item holds), and the step-7 bundle's answer leaves
 *     (`guessTick`, `boxRating`, `grounding`) equal AM-21's answers. The one roll's two doc-only
 *     petitions P13r and P21r (`step7OneRollOut`; lifted on the owner's typed yes of 2026-12-16, in
 *     contracts at a64ce5d and eef0716, the engine's flags true at 5e04669) hold nothing now: J10 plays
 *     with the rest (J1, the Orchestrator's ruling of 2026-12-16; no arm is held by name);
 *  6. `pocket-1.s7` is recorded (`POCKET_1_S7_DIGEST`).
 * Items 1 to 4 hold: step 6's records are final with no fault and no breach, P19 with its A2
 * landed before K0, FL1 filed AM-15 (the Go on, the known misses), FL2 filed AM-18 and AM-19, and FL3
 * filed AM-20 and AM-21 with the owner's words and set `STEP7_AMENDMENTS_PIN`. The first and second
 * halves' petitions are lifted (the lift), but the step-7 bundle (`step7Bundle`, K1) is refused before
 * it is built while the look target is not in the overlays (`POCKET_1_S7_LOOK_TARGET`; measured at 50,
 * and J10's one-roll target at 37, K.16), so item 5 waits for that; and `pocket-1.s7` is not
 * recorded, so item 6 waits. The gate reads the package and plays nothing: no
 * cache is made, no record is written and no clock is read.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ATTRIBUTE_REGISTRY_V1, attrId, getAttr } from "@ff/contracts";
import { canonicalise, stableDigest } from "../harness/digest.js";
import { readStandInFile } from "../season/standInLeague.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, entryOf, guardFor, loadAmendments, STEP3_AMENDMENTS_DIGEST, type AmendmentEntry, type AmendmentsFile } from "./amendments.js";
import { armById, isStep7ArmId, step7ArmDef, step7ArmsWith, step7RunIdsUnder, STEP7_RUN_IDS, type ArmId, type Step6Arm, type Step7Arm } from "./arms.js";
import { FILED_PATH } from "./bands.js";
import { captureNoReceiverPlays, BENCH_ALIGNMENTS, noReceiverRows, replayNoReceiver } from "./noReceiverBench.js";
import type { CleanBenchPlay } from "./oneThreatBench.js";
import { goldenGames, type SeedSet } from "./corpus.js";
import { emptyNewCountCurve, foldNewCountCurve, type NewCountCurve } from "./s7Rows.js";
import { filedDigest, STEP0_FILED_DIGEST, type FiledFile, type JsonValue } from "./filed.js";
import { foldDigests, gameBytesDigest, gameDigest, GOLDEN_LEAGUES } from "./golden.js";
import { guardWithView, SEED_SETS } from "./guardAm1.js";
import { emptyM7Fold, emptyM7LooksFold, foldM7Game, foldM7LooksGame, m7LooksTarget, m7Target, type M7Fold, type M7LooksFold } from "./m7Sight.js";
import { playersOfSnapshot } from "./m6Contact.js";
import type { League } from "./report.js";
import {
  BOX_RATING_OF,
  GROUNDING_ANSWERS,
  GUESS_TICKS,
  P13_IN_CONTRACTS,
  P14_IN_CONTRACTS,
  P15_IN_CONTRACTS,
  P21_IN_CONTRACTS,
  P22_IN_CONTRACTS,
  P23_IN_CONTRACTS,
  P24_IN_CONTRACTS,
  POCKET_1_S6_DIGEST,
  POCKET_1_S7_DIGEST,
  TACKLE_BOX_ANSWERS,
  readsStep3Facts,
  recordedStep7Targets,
  step7DesignBlocks,
  step7LeafPetitionsUnder,
  type FeelOptions,
  type OutsOptions,
  type StampPetitions,
  type Step7Targets,
} from "./rules.js";
import { s2ContextOf } from "./s2Stream.js";
import { s5DropbacksOf } from "./s5Stream.js";
import type { ThirdOf } from "./s6Rows.js";
import { S6_AGREE_ARMS, S6_CROSS_CHECK_ARMS, S6_DIGEST_ARMS, S6_M5_ARMS, STEP6_MEASURES_FORMAT } from "./s6Grade.js";
import { thirdsOf } from "./s6Checks.js";
import { emptyStep7LeagueFolds, finishStep7League, foldStep7Game, newStep7LiveState, step7ThirdsOf, type Step7LeagueFolds, type Step7LiveState, type Step7Thirds } from "./s7Checks.js";
import {
  gradeStep7,
  isBenchRecord,
  renderStep7Report,
  step7SummaryLines,
  STEP7_ARM_FORMAT,
  STEP7_CLOCK_LABEL,
  STEP7_DIGESTS_FORMAT,
  STEP7_MEASURES_FORMAT,
  type NeverRises,
  type Step7BenchRecord,
  type Step7Grade,
  type Step7Guard,
  type Step7OwnFolds,
  type Step7Record,
  type Step7RecordRecipe,
  type Step7RecordsBySet,
  type StepUpSackReading,
} from "./s7Grade.js";
import { emptyHemmedShareFold, foldHemmedShareGame, hemmedShareSummary, type HemmedShareFold } from "./s7Measure.js";
import { s7PinArmIdsUnder, type S7PinStamp } from "./s7Pins.js";
import { AFTER_OWNER_FORM, openFiling, PR33_STATE, sanitize, type Step7Args } from "./step0.js";
import { armFileOf, FULL_CORPUS, isUnder, jsonText, realOf, STEP1_CALLER, step1Env, stampProblems, writeAtomic, type Step1Corpus, type Step1Env } from "./step1.js";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { step3StampOf, unmadeChoicesOf, type Step3Stamp } from "./step3.js";
import { playStep4Arm, STEP4_AMENDMENTS_PIN, type PlayStep4Options, type Step4Record } from "./step4.js";
import { emptyStep5LeagueFolds, foldStep5Game, STEP5A_AMENDMENTS_PIN, type Step5LeagueFolds } from "./step5.js";
import { buildStep6Arms, closedStep6Writes, step6AnswersProblem, step6FoldsOf, step6RecipeOf, STEP6_AMENDMENTS_PIN, STEP6_READINGS_ENTRY, STEP6_RECORDS, STEP6_RECORDS_FINAL } from "./step6.js";
import type { ThrowClassifier } from "./throwClass.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * The step-7 view of the amendments file, pinned when AM-20 and AM-21, step 7's readings, were filed
 * (FL3; step-7 plan §3.1 item 4, §4.2): AM-1 to AM-21, `fnv1a:a5112c3f`, the whole file at FL3 (with
 * the owner's words filled and the Orchestrator's two readings of 2026-12-16 filed; the filing's texts
 * with every value unfilled and neither reading digest to `fnv1a:f24dc3f9`, the planning's). It was
 * null until then, and the gate refused while it was. Unlike `STEP6_AMENDMENTS_PIN`, it never equals
 * the whole file for long: entries filed before 5b (which plays after step 7) are outside step 7's view.
 */
export const STEP7_AMENDMENTS_PIN: string | null = "fnv1a:a5112c3f";

/** The committed stand-in league, from the package folder (P19's A2 gives every player pocketFeel). */
export const STEP7_STANDIN_LEAGUE = "../attributes/leagues/standin-2026-10-23.json";

/**
 * The entries the gate reads: AM-15 files the owner's Go on and step 6's misses as known
 * (`rule.gate.step7`, `rule.knownMisses`), AM-16 is step 7's guard, AM-17 is `s7.mirror`'s rule,
 * AM-18 and AM-19 are the relocated 5b's readings and guard, AM-20 and AM-21 step 7's readings with
 * the owner's answers (the first half and the second).
 */
export const STEP7_GATE_ENTRY = "AM-15";
export const STEP7_GUARD_ENTRY = "AM-16";
export const STEP7_MIRROR_ENTRY = "AM-17";
export const STEP7_RELOCATION_ENTRIES = Object.freeze(["AM-18", "AM-19"] as const);
export const STEP7_FIRST_HALF_ENTRY = "AM-20";
export const STEP7_SECOND_HALF_ENTRY = "AM-21";

/** The clause AM-17 supersedes at step 7 (ADR-089:1094). */
export const STEP7_MIRROR_CLAUSE = "s7.mirror";

/** The owner's words AM-15 files: the Go on of 2026-11-30T03:17:00Z. */
export const STEP7_GO_ON = "Go on";

/** The marker a filing leaves on a value it fills later (`filing.md` §2.3, §7.3, §8.3). */
export const TO_FILL = "TO FILL";

/**
 * AM-20's `rule.answers` (the first half's): how a "never rises" reading is graded, filed as `TWO_SE`
 * (CHOSEN, shown) with `AS_FILED` the other option (step-7 `filing.md` §7.2); and #423's answer on how
 * S-25 (`s7.stepUpSack`) reads the sacks after a step-up, filed at FL3 as `A2` (the Orchestrator's
 * reading of 2026-12-16, CHOSEN and shown in `rule.shown.stepUpSack`, the owner's card unanswered; the
 * build's reading 21): option A, the structural check of the walk on the arms that carry stepUpSizing,
 * with sacks after a step-up never rising against H0's by more than two independent-arm SEs and the
 * literal count printed by route (`s7Grade.ts`, `StepUpSackReading`). It is the one option this build
 * reads; an overrule by the owner is its own entry, and the harness is matched to it then.
 */
export const STEP7_FIRST_HALF_ANSWERS = Object.freeze({
  neverRises: Object.freeze(["TWO_SE", "AS_FILED"] as const),
  stepUpSack: Object.freeze(["A2"] as const),
});

/**
 * AM-21's `rule.answers` (the second half's): the owner's two answers, the tackle box (`ONE_RATING`,
 * pocketFeel carries his feel for it, or `TWO_JUDGMENTS`, awareness does) and grounding (`CALL` or
 * `COUNT`), and the guess on the tick, filed as `TO_THE_TENTH` (CHOSEN, shown) with `AT_MOST_HALF`
 * the other option (step-7 `filing.md` §8.2, §8.3). Since K1 the lists are `rules.ts`'s
 * (`TACKLE_BOX_ANSWERS`, and the closed sets of the feel block's leaves, `GROUNDING_ANSWERS` and
 * `GUESS_TICKS`), so the gate's options and the bundles' options are one list each; the check below
 * stops compiling if the answers and the bundles' `FeelOptions` ever differ (step-7 plan §1.2).
 */
export const STEP7_SECOND_HALF_ANSWERS = Object.freeze({
  tackleBox: TACKLE_BOX_ANSWERS,
  grounding: GROUNDING_ANSWERS,
  guessTick: GUESS_TICKS,
});

export type Step7SecondHalfAnswers = { readonly [Q in keyof typeof STEP7_SECOND_HALF_ANSWERS]: (typeof STEP7_SECOND_HALF_ANSWERS)[Q][number] };

/** The owner's answers are the bundles' options, key for key and value for value (compile-time). */
const _answersAreFeelOptions: Step7SecondHalfAnswers = {} as FeelOptions;
const _feelOptionsAreAnswers: FeelOptions = {} as Step7SecondHalfAnswers;
void _answersAreFeelOptions;
void _feelOptionsAreAnswers;

/** The rating each tackle-box answer builds behind `pocket.feel.boxRating` (step-7 `filing.md` §8.3), `rules.ts`'s since K1. */
export { BOX_RATING_OF };

/** The step-7 bundle's leaves that AM-21's answers name (`pocket.feel.guessTick`, `.boxRating`, `.grounding`). */
export interface Step7BundleAnswers {
  readonly guessTick: unknown;
  readonly boxRating: unknown;
  readonly grounding: unknown;
}

/** The leaves AM-21's answers build: the guess on the tick and grounding as answered, the box rating by `BOX_RATING_OF`. */
export function bundleAnswersOf(a: Step7SecondHalfAnswers): Step7BundleAnswers {
  return { guessTick: a.guessTick, boxRating: BOX_RATING_OF[a.tackleBox], grounding: a.grounding };
}

/**
 * Why an entry's `rule.answers` does not hold one option of each of `options`' questions (and nothing
 * else), or undefined when it does.
 */
export function step7AnswersProblem(entryId: string, answers: unknown, options: Readonly<Record<string, readonly string[]>>): string | undefined {
  const questions = Object.keys(options);
  const asked = questions.join(", ");
  if (typeof answers !== "object" || answers === null || Array.isArray(answers)) return `${entryId}'s rule holds no answers (${asked})`;
  const a = answers as Record<string, unknown>;
  const extra = Object.keys(a).filter((k) => !questions.includes(k));
  if (extra.length > 0) return `${entryId}'s rule.answers names ${extra.join(", ")}, which no question asks (${asked})`;
  for (const q of questions) {
    const list = options[q] as readonly string[];
    if (!list.includes(a[q] as string)) return `${entryId}'s rule.answers.${q} is ${JSON.stringify(a[q] ?? null)}, not one of ${list.join(", ")}`;
  }
  return undefined;
}

/**
 * The contract petitions step 7's arms read (step-7 plan §1.2, §10.3 item 5; `petitions.md`): P13,
 * P14, P15 and P21, the first half's typed yes; P22 and P24, the second half's whatever its answers;
 * P23 only when AM-21's grounding is CALL. P10r and P19r are doc-only and gate no code.
 */
export const STEP7_PETITIONS = Object.freeze(["P13", "P14", "P15", "P21", "P22", "P24"] as const);
export const STEP7_CALL_PETITION = "P23" as const;
export type Step7Petition = (typeof STEP7_PETITIONS)[number] | typeof STEP7_CALL_PETITION;
export type Step7Petitions = { readonly [P in Step7Petition]?: boolean };

/**
 * Whether each step-7 petition is lifted in this build, by calibration's restated flags
 * (`P13_IN_CONTRACTS` to `P15_IN_CONTRACTS`, `P21_IN_CONTRACTS` and `P22_IN_CONTRACTS` to
 * `P24_IN_CONTRACTS` in `rules.ts`, K1's): every one true since step 7's lift. `engineRulesS6.test.ts`
 * ties P21 to the engine's by reading its source (step 6's tie); `engineRulesS7.test.ts` ties the
 * step-7 flags by behavior through the barrel and reads no engine source. `petitions` is a test's
 * own set (a withheld petition is an explicit false).
 */
export function step7PetitionsUnder(petitions: Step7Petitions = {}): Readonly<Record<Step7Petition, boolean>> {
  return {
    P13: petitions.P13 ?? P13_IN_CONTRACTS,
    P14: petitions.P14 ?? P14_IN_CONTRACTS,
    P15: petitions.P15 ?? P15_IN_CONTRACTS,
    P21: petitions.P21 ?? P21_IN_CONTRACTS,
    P22: petitions.P22 ?? P22_IN_CONTRACTS,
    P23: petitions.P23 ?? P23_IN_CONTRACTS,
    P24: petitions.P24 ?? P24_IN_CONTRACTS,
  };
}

/** The step-7 petitions not yet lifted, given AM-21's grounding answer when there is one, in `STEP7_PETITIONS`' order with P23 last. */
export function step7PetitionsOut(grounding?: unknown, petitions: Step7Petitions = {}): readonly Step7Petition[] {
  const under = step7PetitionsUnder(petitions);
  const needed: readonly Step7Petition[] = [...STEP7_PETITIONS, ...(grounding === "CALL" ? [STEP7_CALL_PETITION] : [])];
  return needed.filter((name) => !under[name]);
}

/**
 * The one roll's two doc-only petitions not yet lifted (ruling F; plan §10.3 item 5): P13r (the one
 * roll's `pocket_sense` CHECK) and P21r (`QB_HIT.seen` unseen on a live man the one roll has not
 * registered). J10 reads both (`step7ArmPetitions("J10")`). Both are lifted in this build (the
 * owner's typed yes of 2026-12-16T22:06:51Z), so this is empty; a test's own explicit false
 * withholds one, and the arm's tree is then refused by name. `petitions` is a test's own set.
 */
export function step7OneRollOut(petitions: Partial<Record<"P13r" | "P21r", boolean>> = {}): readonly ("P13r" | "P21r")[] {
  const under = step7LeafPetitionsUnder(petitions);
  return (["P13r", "P21r"] as const).filter((p) => !under[p]);
}

/**
 * No arm is held by name. The Orchestrator's ruling of 2026-12-16 (J1) removed the held-by-name
 * machinery (it held J10 alone while P13r or P21r was out, FL3's ruling 1): P13r and P21r are in
 * contracts (a64ce5d, eef0716; the owner's typed yes of 2026-12-16T22:06:51Z), the engine's flags are
 * true (5e04669), and J10 plays with the rest (its target, 37, is filed at K.16). A tree withholding
 * either (a test's explicit false) is refused by name in the gate order, by `step7ArmRefusal` and
 * `checkStamp`, never by this file.
 */
export function step7HeldArms(): readonly string[] {
  return [];
}

/**
 * The step-7 bundle's answer leaves (`pocket.feel.guessTick`, `.boxRating`, `.grounding`), read from the
 * design blocks `step7Bundle` is built on (`step7DesignBlocks`), or undefined while that bundle is
 * refused before it is built: in this build, since the look target is unmeasured
 * (`POCKET_1_S7_LOOK_TARGET`). `targets` is a test's seam (default: this build's recorded targets).
 */
export function step7BundleAnswers(targets: Step7Targets = recordedStep7Targets()): Step7BundleAnswers | undefined {
  if (targets.look === undefined) return undefined;
  const feel = step7DesignBlocks(targets).feel;
  return feel === undefined ? undefined : { guessTick: feel.guessTick, boxRating: feel.boxRating, grounding: feel.grounding };
}

/** What step 7's gate reads (plan §10.3), from the package. */
export interface Step7GateState {
  /** `STEP6_RECORDS_FINAL`. */
  readonly s6Final: boolean;
  /** The committed step-6 record's outcome, when it is step 6's two-set grade. */
  readonly s6Outcome?: { readonly faults: readonly string[]; readonly breaches: readonly string[]; readonly misses: readonly string[] };
  /** Why the committed step-6 record cannot open step 7 (missing, another step's, one seed set's, a malformed outcome), when so. */
  readonly s6RecordProblem?: string;
  /** The attribute registry holds pocketFeel, active (P19). */
  readonly registryHasPocketFeel: boolean;
  /** Why the committed stand-in league does not show P19's A2 landed, when so. */
  readonly standInProblem?: string;
  /** Why the amendments file cannot be read (it does not load or does not validate), when so. */
  readonly amendmentsProblem?: string;
  /** The step-7 view's digest, when the file loads. */
  readonly viewDigest?: string;
  /** `STEP7_AMENDMENTS_PIN`. */
  readonly viewPin: string | null;
  /** The step-7 view's facts, when the file loads (`step7ViewFacts`). */
  readonly view?: Step7ViewFacts;
  /** The step-7 petitions not yet lifted (`step7PetitionsOut`). */
  readonly petitionsOut: readonly string[];
  /** The one roll's doc-only petitions not yet lifted (`step7OneRollOut`; empty in this build, both lifted). */
  readonly oneRollOut?: readonly string[];
  /** The step-7 bundle's answer leaves, when the bundle is built (`step7BundleAnswers`; none in this build, the look target unmeasured). */
  readonly bundleAnswers?: Step7BundleAnswers;
  /** `POCKET_1_S7_DIGEST`. */
  readonly s7Digest: string | undefined;
}

/** What the gate reads of the step-7 view. */
export interface Step7ViewFacts {
  /** Every entry id in the view, in filing order. */
  readonly ids: readonly string[];
  /** AM-15's Go on and known misses, as filed, when AM-15 is in the view. */
  readonly goOn?: { readonly ts: unknown; readonly words: unknown; readonly answeredAt: unknown; readonly knownMisses: unknown };
  /** The entry that maps step 7's guard (`guardFor(view, "7")`), when one does. */
  readonly guard?: string;
  /** The last entry that reads at step 7 and supersedes `s7.mirror`, when one does. */
  readonly mirror?: string;
  /** AM-20's owner's word and answers, as filed, when AM-20 is in the view. */
  readonly firstHalf?: { readonly ownersWord: unknown; readonly answers: unknown };
  /** AM-21's owner's word and answers, as filed, when AM-21 is in the view. */
  readonly secondHalf?: { readonly ownersWord: unknown; readonly answers: unknown };
  /** Every value in the view that still begins "TO FILL", by its path (`<entry id>.<path>`). */
  readonly toFill: readonly string[];
}

const recordOf = (v: unknown): Record<string, unknown> | undefined => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : undefined);
const isStringList = (v: unknown): v is readonly string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Every string value under `v` that begins "TO FILL", by its path from `at`. */
export function toFillPaths(v: unknown, at: string): string[] {
  if (typeof v === "string") return v.startsWith(TO_FILL) ? [at] : [];
  if (Array.isArray(v)) return v.flatMap((x, i) => toFillPaths(x, `${at}.${String(i)}`));
  const r = recordOf(v);
  return r === undefined ? [] : Object.entries(r).flatMap(([k, x]) => toFillPaths(x, `${at}.${k}`));
}

/** The step-7 view's facts the gate reads. */
export function step7ViewFacts(view: AmendmentsFile): Step7ViewFacts {
  const find = (id: string) => view.entries.find((e) => e.id === id);
  const am15 = find(STEP7_GATE_ENTRY);
  const word15 = recordOf(am15?.ownersWord);
  const gate = recordOf(recordOf(am15?.rule["gate"])?.["step7"]);
  let guard: string | undefined;
  try {
    guard = guardFor(view, "7").entry.id;
  } catch {
    guard = undefined;
  }
  const mirror = [...view.entries].reverse().find((e) => e.steps.includes("7") && e.supersedes.includes(STEP7_MIRROR_CLAUSE))?.id;
  const am20 = find(STEP7_FIRST_HALF_ENTRY);
  const am21 = find(STEP7_SECOND_HALF_ENTRY);
  return {
    ids: view.entries.map((e) => e.id),
    ...(am15 === undefined ? {} : { goOn: { ts: word15?.["ts"], words: word15?.["words"], answeredAt: gate?.["answeredAt"], knownMisses: am15.rule["knownMisses"] } }),
    ...(guard === undefined ? {} : { guard }),
    ...(mirror === undefined ? {} : { mirror }),
    ...(am20 === undefined ? {} : { firstHalf: { ownersWord: am20.ownersWord, answers: am20.rule["answers"] } }),
    ...(am21 === undefined ? {} : { secondHalf: { ownersWord: am21.ownersWord, answers: am21.rule["answers"] } }),
    toFill: view.entries.flatMap((e) => toFillPaths(e, e.id)),
  };
}

/**
 * Why the committed step-6 record cannot open step 7, or undefined: it must be step 6's measures
 * (`STEP6_MEASURES_FORMAT`), graded on both seed sets (no `oneSet`), with an outcome whose faults,
 * breaches and misses are lists, equal to its `grade.outcome` (the place AM-15's reason reads).
 */
export function s6RecordProblemOf(parsed: unknown): string | undefined {
  const r = recordOf(parsed) ?? {};
  if (r["format"] !== STEP6_MEASURES_FORMAT) return `the step-6 records file is not step 6's measures (format ${JSON.stringify(r["format"] ?? null)}, not ${STEP6_MEASURES_FORMAT})`;
  if (r["oneSet"] !== undefined) return `the step-6 records were graded on one seed set (${JSON.stringify(r["oneSet"])}); only a two-set grade opens step 7`;
  const o = recordOf(r["outcome"]);
  if (o === undefined || !isStringList(o["faults"]) || !isStringList(o["breaches"]) || !isStringList(o["misses"])) {
    return "the step-6 records' outcome is missing or malformed (faults, breaches and misses must each be a list)";
  }
  const graded = recordOf(recordOf(r["grade"])?.["outcome"]);
  if (graded === undefined || canonicalise(graded) !== canonicalise(o)) return "the step-6 records' outcome is not the outcome of their grade (grade.outcome)";
  return undefined;
}

/** Why the stand-in league file does not show P19's A2 landed, or undefined when every player carries pocketFeel. */
export function standInProblemOf(path: string): string | undefined {
  if (!existsSync(path)) return `the stand-in league ${path} is not there`;
  const players = readStandInFile(readFileSync(path, "utf8")).league.players;
  if (players.length === 0) return `the stand-in league ${path} holds no players`;
  const feel = attrId("pocketFeel");
  const without = players.filter((p) => !Number.isFinite(getAttr(p.attributes.values, feel, Number.NaN)));
  if (without.length === 0) return undefined;
  return `${String(without.length)} of ${String(players.length)} players of the stand-in league ${path} carry no pocketFeel (the first: ${String(without[0]!.bio.id)}); P19's A2 gives every player one`;
}

/** Where the gate reads, from the package (tests give stand-in files). */
export interface Step7GatePaths {
  readonly pkgRoot?: string;
  /** The committed step-6 record (default `STEP6_RECORDS[1]` under the package). */
  readonly s6Record?: string;
  /** The amendments file (default `AMENDMENTS_PATH` under the package). */
  readonly amendments?: string;
  /** The stand-in league (default `STEP7_STANDIN_LEAGUE` from the package). */
  readonly standIn?: string;
}

/** The gate state of this build, read from the package (nothing plays). */
export function step7GateState(paths: Step7GatePaths = {}): Step7GateState {
  const pkgRoot = paths.pkgRoot ?? PKG_ROOT;
  const sPath = paths.s6Record ?? join(pkgRoot, STEP6_RECORDS[1]);
  let s6Outcome: Step7GateState["s6Outcome"];
  let s6RecordProblem: string | undefined;
  if (!existsSync(sPath)) s6RecordProblem = `step 6's records ${STEP6_RECORDS[1]} are not committed`;
  else {
    const parsed: unknown = JSON.parse(readFileSync(sPath, "utf8"));
    s6RecordProblem = s6RecordProblemOf(parsed);
    if (s6RecordProblem === undefined) {
      const o = (parsed as { readonly outcome: NonNullable<Step7GateState["s6Outcome"]> }).outcome;
      s6Outcome = { faults: o.faults, breaches: o.breaches, misses: o.misses };
    }
  }
  const attrs = ATTRIBUTE_REGISTRY_V1.attributes as Readonly<Record<string, { readonly status?: string } | undefined>>;
  const registryHasPocketFeel = Object.prototype.hasOwnProperty.call(attrs, "pocketFeel") && attrs["pocketFeel"]?.status === "active";
  let standInProblem: string | undefined;
  try {
    standInProblem = standInProblemOf(paths.standIn ?? join(pkgRoot, STEP7_STANDIN_LEAGUE));
  } catch (e) {
    standInProblem = `the stand-in league does not read: ${e instanceof Error ? e.message : String(e)}`;
  }
  let view: AmendmentsFile | undefined;
  let amendmentsProblem: string | undefined;
  try {
    view = amendmentsAtStep(loadAmendments(paths.amendments ?? join(pkgRoot, AMENDMENTS_PATH), openFiling(join(pkgRoot, FILED_PATH))), "7");
  } catch (e) {
    amendmentsProblem = e instanceof Error ? e.message : String(e);
  }
  const facts = view === undefined ? undefined : step7ViewFacts(view);
  const bundleAnswers = step7BundleAnswers();
  return {
    s6Final: STEP6_RECORDS_FINAL,
    ...(s6Outcome === undefined ? {} : { s6Outcome }),
    ...(s6RecordProblem === undefined ? {} : { s6RecordProblem }),
    registryHasPocketFeel,
    ...(standInProblem === undefined ? {} : { standInProblem }),
    ...(amendmentsProblem === undefined ? {} : { amendmentsProblem }),
    ...(view === undefined ? {} : { viewDigest: amendmentsDigest(view) }),
    viewPin: STEP7_AMENDMENTS_PIN,
    ...(facts === undefined ? {} : { view: facts }),
    petitionsOut: step7PetitionsOut(recordOf(facts?.secondHalf?.answers)?.["grounding"]),
    oneRollOut: step7OneRollOut(),
    ...(bundleAnswers === undefined ? {} : { bundleAnswers }),
    s7Digest: POCKET_1_S7_DIGEST,
  };
}

const isUtc = (v: unknown): boolean => typeof v === "string" && AFTER_OWNER_FORM.test(v);
const isWords = (v: unknown): boolean => typeof v === "string" && v.trim().length > 0 && !v.startsWith(TO_FILL);

/** Why an entry's `ownersWord` does not hold the owner's words with their time, in order; empty when it does. */
function ownersWordProblems(entryId: string, ownersWord: unknown): string[] {
  const w = recordOf(ownersWord);
  if (w === undefined) return [`${entryId}'s ownersWord holds no owner's word (it is ${JSON.stringify(ownersWord ?? null)})`];
  const out: string[] = [];
  if (!isUtc(w["ts"])) out.push(`${entryId}'s ownersWord.ts is ${JSON.stringify(w["ts"] ?? null)}, not an ISO 8601 UTC time`);
  if (!isWords(w["words"])) out.push(`${entryId}'s ownersWord.words is ${JSON.stringify(w["words"] ?? null)}, not the owner's words`);
  return out;
}

/**
 * Every condition of plan §10.3 the gate still waits for, numbered as the plan numbers them, in order;
 * empty when step 7 may play.
 */
export function step7GateWaits(st: Step7GateState): readonly string[] {
  const waits: string[] = [];
  const v = st.view;
  // 1. Step 6's records: final, with no build fault and no guard breach.
  if (st.s6RecordProblem !== undefined) waits.push(`(1) ${st.s6RecordProblem}`);
  else if (!st.s6Final || st.s6Outcome === undefined) waits.push(`(1) step 6's records are not final (STEP6_RECORDS_FINAL, ${STEP6_RECORDS[1]})`);
  else {
    const o = st.s6Outcome;
    if (o.faults.length > 0) waits.push(`(1) step 6's records hold a build fault (${o.faults.join("; ")}); a build fault is fixed, never waived`);
    if (o.breaches.length > 0) waits.push(`(1) step 6's records hold a guard breach (${o.breaches.join("; ")}); it goes to the owner, and step 7 opens only on step-6 records with no breach`);
  }
  // 2. Every graded step-6 miss known word for word in AM-15, and the owner's Go on by its time.
  const goOn = v?.goOn;
  if (v !== undefined && goOn === undefined) {
    const n = st.s6Outcome === undefined ? "" : ` and step 6's ${String(st.s6Outcome.misses.length)} graded misses recorded as known`;
    waits.push(`(2) the owner's Go on${n}, filed in ${STEP7_GATE_ENTRY} (the step-7 view holds no ${STEP7_GATE_ENTRY})`);
  } else if (goOn !== undefined) {
    const known = isStringList(goOn.knownMisses) ? goOn.knownMisses : undefined;
    if (known === undefined) waits.push(`(2) step 6's graded misses recorded as known: ${STEP7_GATE_ENTRY}'s rule.knownMisses is not a list of the record's words`);
    else for (const miss of st.s6Outcome?.misses ?? []) {
      if (!known.includes(miss)) waits.push(`(2) step 6's graded miss "${miss}" recorded as known, word for word, in ${STEP7_GATE_ENTRY}'s rule.knownMisses (it is not there)`);
    }
    if (!isUtc(goOn.answeredAt)) waits.push(`(2) the time of the owner's Go on: ${STEP7_GATE_ENTRY}'s rule.gate.step7.answeredAt is ${JSON.stringify(goOn.answeredAt ?? null)}, not an ISO 8601 UTC time`);
    else if (goOn.answeredAt !== goOn.ts) waits.push(`(2) the owner's Go on on file: ${STEP7_GATE_ENTRY}'s rule.gate.step7.answeredAt ${String(goOn.answeredAt)} is not the time of its ownersWord (${JSON.stringify(goOn.ts ?? null)})`);
    if (goOn.words !== STEP7_GO_ON) waits.push(`(2) the owner's Go on on file: ${STEP7_GATE_ENTRY}'s ownersWord.words is ${JSON.stringify(goOn.words ?? null)}, not "${STEP7_GO_ON}"`);
  }
  // 3. P19 in contracts, and its A2 landed.
  if (!st.registryHasPocketFeel) waits.push("(3) P19 in contracts: the attribute registry holds no active pocketFeel");
  if (st.standInProblem !== undefined) waits.push(`(3) P19's A2 landed: ${st.standInProblem}`);
  // 4. The step-7 view pinned, its guard, its mirror rule, the relocation's entries, the readings with the owner's answers.
  if (st.amendmentsProblem !== undefined) waits.push(`(4) an amendments file that loads: ${st.amendmentsProblem}`);
  else if (v !== undefined) {
    if (st.viewPin === null) waits.push(`(4) the step-7 view of the amendments file (${String(st.viewDigest)}) pinned: STEP7_AMENDMENTS_PIN is set when ${STEP7_FIRST_HALF_ENTRY} and ${STEP7_SECOND_HALF_ENTRY}, step 7's readings, are filed (FL3)`);
    else if (st.viewDigest !== st.viewPin) waits.push(`(4) the step-7 view of the amendments file as pinned: it digests to ${String(st.viewDigest)}, not STEP7_AMENDMENTS_PIN ${st.viewPin}; an amendment is append-only`);
    if (v.guard === undefined) waits.push(`(4) step 7's guard map, filed as ${STEP7_GUARD_ENTRY} (no filed entry maps step 7's guard bases)`);
    else if (v.guard !== STEP7_GUARD_ENTRY) waits.push(`(4) step 7's guard as ${STEP7_GUARD_ENTRY} files it: the view's guard at step 7 is ${v.guard}'s`);
    if (v.mirror === undefined) waits.push(`(4) ${STEP7_MIRROR_CLAUSE}'s rule, filed as ${STEP7_MIRROR_ENTRY} (no filed entry that reads at step 7 supersedes ${STEP7_MIRROR_CLAUSE})`);
    else if (v.mirror !== STEP7_MIRROR_ENTRY) waits.push(`(4) ${STEP7_MIRROR_CLAUSE}'s rule as ${STEP7_MIRROR_ENTRY} files it: the view's is ${v.mirror}'s`);
    for (const id of STEP7_RELOCATION_ENTRIES) {
      if (!v.ids.includes(id)) waits.push(`(4) ${id}, ${id === "AM-18" ? "the relocated 5b's readings" : "the guard at the relocated 5b"}, filed (FL2)`);
    }
    if (v.firstHalf === undefined) waits.push(`(4) ${STEP7_FIRST_HALF_ENTRY}, step 7's readings for the first half, filed with the owner's typed yes for the first half's contracts edits (FL3)`);
    else {
      for (const p of ownersWordProblems(STEP7_FIRST_HALF_ENTRY, v.firstHalf.ownersWord)) waits.push(`(4) the owner's typed yes for the first half in ${STEP7_FIRST_HALF_ENTRY}: ${p}`);
      const problem = step7AnswersProblem(STEP7_FIRST_HALF_ENTRY, v.firstHalf.answers, STEP7_FIRST_HALF_ANSWERS);
      if (problem !== undefined) waits.push(`(4) the first half's reading in ${STEP7_FIRST_HALF_ENTRY}: ${problem}`);
    }
    if (v.secondHalf === undefined) waits.push(`(4) ${STEP7_SECOND_HALF_ENTRY}, step 7's second half, filed with the owner's two answers (the tackle box, grounding) and typed yes for the second half's contracts edits (FL3)`);
    else {
      for (const p of ownersWordProblems(STEP7_SECOND_HALF_ENTRY, v.secondHalf.ownersWord)) waits.push(`(4) the owner's typed yes for the second half in ${STEP7_SECOND_HALF_ENTRY}: ${p}`);
      const cards = recordOf(recordOf(v.secondHalf.ownersWord)?.["cards"]);
      for (const card of ["tackleBox", "grounding"]) {
        const ts = recordOf(cards?.[card])?.["ts"];
        if (!isUtc(ts)) waits.push(`(4) the owner's tap on the ${card} card in ${STEP7_SECOND_HALF_ENTRY}: ownersWord.cards.${card}.ts is ${JSON.stringify(ts ?? null)}, not an ISO 8601 UTC time`);
      }
      const problem = step7AnswersProblem(STEP7_SECOND_HALF_ENTRY, v.secondHalf.answers, STEP7_SECOND_HALF_ANSWERS);
      if (problem !== undefined) waits.push(`(4) the owner's answers in ${STEP7_SECOND_HALF_ENTRY}: ${problem}`);
    }
    if (v.toFill.length > 0) waits.push(`(4) every value the filings leave to fill, filled: ${v.toFill.join(", ")} still begin${v.toFill.length === 1 ? "s" : ""} "${TO_FILL}"`);
  }
  // 5. The step-7 petitions lifted, and the bundle's answer leaves equal to AM-21's answers.
  if (st.petitionsOut.length > 0) waits.push(`(5) ${st.petitionsOut.join(", ")} lifted (each after the owner's typed yes, contracts-guardian's review and its contracts commit)`);
  if (st.bundleAnswers === undefined) waits.push("(5) the step-7 bundle (plan §3.2, K1), whose answer leaves (guessTick, boxRating, grounding) equal AM-21's answers");
  else {
    const answers = v?.secondHalf?.answers;
    if (step7AnswersProblem(STEP7_SECOND_HALF_ENTRY, answers, STEP7_SECOND_HALF_ANSWERS) === undefined) {
      const want = bundleAnswersOf(answers as Step7SecondHalfAnswers);
      for (const leaf of ["guessTick", "boxRating", "grounding"] as const) {
        if (st.bundleAnswers[leaf] !== want[leaf]) waits.push(`(5) the step-7 bundle's pocket.feel.${leaf} as ${STEP7_SECOND_HALF_ENTRY}'s answers build it: the bundle has ${JSON.stringify(st.bundleAnswers[leaf] ?? null)}, the answers build ${String(want[leaf])}`);
      }
    }
  }
  // 6. pocket-1.s7 recorded.
  if (st.s7Digest === undefined) waits.push("(6) pocket-1.s7 recorded (POCKET_1_S7_DIGEST is unset)");
  return waits;
}

/** The gate's refusal, or undefined when step 7 may play. */
export function step7GateRefusal(st: Step7GateState): string | undefined {
  const waits = step7GateWaits(st);
  if (waits.length === 0) return undefined;
  return `ADR-089 step 7: refused before anything plays (the gate, plan §10.3): it waits for ${waits.join("; ")}. Nothing has played and no cache was made`;
}

// --- the harness (plan §3.2, K2; §5 to §9) ----------------------------------------------------------------------

/**
 * Step 7's records, relative to the package; never written over once final. They are final (the
 * relocated 5b's C1, as `7206d51` did for 5a): `--report` and `--out` refuse them, the closed steps'
 * records, the filing and the amendments file (`closedStep7Writes`).
 */
export const STEP7_RECORDS = ["reports/adr-089-step7.md", "reports/adr-089-step7.json"] as const;
/** Step 7's records are committed (`116f3f6`; sha256 `8b46eef3...` and `033ed68d...`), so they are final. */
export const STEP7_RECORDS_FINAL: boolean = true;

/**
 * Whether FL3 has filed the definitions of the two rows the grader read as placeholders before it (the
 * box-feel row and the sacks-plus-grounding-flags row; `S7_FL3_FILED`). The preflight refuses while it
 * is false. FL3's commit set it: AM-21 `probes` defines both in its own words (the box-feel row is
 * grounding flags never rising, on JF5 against JF4 under ONE_RATING; the other is sacks plus grounding
 * flags per dropback never rising, on JF5 against JF4 and JF7 against JF6).
 */
export const STEP7_ROWS_FILED: boolean = true;

/**
 * ORCHESTRATOR RULING (2026-12-16): the two measuring flags, `--look-target` and `--hemmed-share`, are
 * gated by the LIFT only, not by FL3. Plan §9 and §10.1 item 9 put K's measurements BEFORE FL3 (FL3
 * files their results). They run when the step-7 parts they read are lifted (P13, P14, P15, P21, P22,
 * P23, P24), read H0 only, write only `--out`, and are refused once `pocket-1.s7` is recorded
 * (POCKET_1_S7_DIGEST set, as it is since the bundle-record commit, so in this build both flags refuse). They need no AM-20, AM-21, STEP7_AMENDMENTS_PIN, P13r or P21r: the one
 * roll's target (J10) is read off H0's own streams, so no one-roll tree is played.
 */
export function step7MeasureRefusal(flag: "--look-target" | "--hemmed-share", petitions: readonly string[] = [...step7PetitionsOut()], digest: string | null | undefined = POCKET_1_S7_DIGEST): string | undefined {
  // `null` is a test's seam for "no record" (an `undefined` argument takes the default, this build's recorded literal).
  if (digest !== undefined && digest !== null) return `ADR-089 step 7: ${flag} is refused once pocket-1.s7 is recorded (POCKET_1_S7_DIGEST ${digest}): it measures H0 before the bundle is recorded (plan §9). Nothing has played`;
  if (petitions.length > 0) return `ADR-089 step 7: ${flag} is refused until the step-7 parts it reads are lifted: petitions ${petitions.join(", ")} are not in contracts (plan §9, §10.1 item 11). Nothing has played and no file was written`;
  return undefined;
}

/**
 * What the two measuring flags need before they play (ruling of 2026-12-16): the filing, the amendments
 * file whole, steps 3 to 6's views unchanged, and AM-13's three answers (H0 is built under them). Not
 * the step-7 view, its pin, AM-20 or AM-21.
 */
export function preflightStep7Measure(filedPath: string, amendmentsPath: string): { readonly digest: string; readonly step6Answers: OutsOptions } {
  const refuse = (why: string): never => {
    throw new Error(`ADR-089 step 7: refused before anything plays: ${why}`);
  };
  const file = openFiling(filedPath);
  const fd = filedDigest(file);
  if (fd !== STEP0_FILED_DIGEST) refuse(`the step-0 filing digests to ${fd}, not ${STEP0_FILED_DIGEST}`);
  if (!existsSync(amendmentsPath)) refuse(`the amendments file ${amendmentsPath} does not exist`);
  let whole: AmendmentsFile;
  try {
    whole = loadAmendments(amendmentsPath, file);
  } catch (e) {
    return refuse(e instanceof Error ? e.message : String(e));
  }
  for (const [step, want] of [["3", STEP3_AMENDMENTS_DIGEST], ["4", STEP4_AMENDMENTS_PIN], ["5a", STEP5A_AMENDMENTS_PIN], ["6", STEP6_AMENDMENTS_PIN]] as const) {
    const got = amendmentsDigest(amendmentsAtStep(whole, step));
    if (got !== want) refuse(`the step-${step} view digests to ${got}, not ${String(want)}`);
  }
  const view6 = amendmentsAtStep(whole, "6");
  let entry: AmendmentEntry;
  try {
    entry = entryOf(view6, STEP6_READINGS_ENTRY);
  } catch (e) {
    return refuse(`${STEP6_READINGS_ENTRY} (step 6's readings, which H0 is built under) is not in the view: ${e instanceof Error ? e.message : String(e)}`);
  }
  const answers6 = recordOf(entry.ownersWord)?.["answers"];
  const p6 = step6AnswersProblem(answers6);
  if (p6 !== undefined) refuse(p6);
  return { digest: amendmentsDigest(view6), step6Answers: answers6 as OutsOptions };
}

export const STEP7_DIRTY_REFUSAL =
  "ADR-089 step 7: refused before anything plays: this tree is dirty, and step 7's cache is made only from a clean tree (its fingerprint must name a commit the records can be re-made from): commit first. Nothing has played and no cache was made";

// --- the preflight ----------------------------------------------------------------------------------------------

export interface PreflightStep7Options {
  /** Tests only: the pin the step-7 view must equal (default `STEP7_AMENDMENTS_PIN`). */
  readonly pin?: string | null;
  /** Tests only: whether the placeholder rows are filed (default `STEP7_ROWS_FILED`). */
  readonly rowsFiled?: boolean;
}

export function step7PinRefusal(digest: string, pin: string | null): string {
  return pin === null
    ? `ADR-089 step 7: refused before anything plays: the step-7 view of the amendments file (${digest}) is not pinned (STEP7_AMENDMENTS_PIN is set when ${STEP7_FIRST_HALF_ENTRY} and ${STEP7_SECOND_HALF_ENTRY}, step 7's readings, are filed, FL3)`
    : `ADR-089 step 7: refused before anything plays: the step-7 view of the amendments file digests to ${digest}, not the pin ${pin}: an amendment is append-only, and a step's view never changes once its arms have run`;
}

export interface Step7Preflight {
  readonly file: FiledFile;
  readonly guard: Step7Guard;
  /** AM-13's answers (H0 is step 6's design arm, built under them). */
  readonly step6Answers: OutsOptions;
  /** AM-21's answers as the feel block's options. */
  readonly feel: FeelOptions;
}

/**
 * Every refusal a step-7 run makes once the gate is open, before anything plays, in order: the filing;
 * the amendments file whole; its step-3, step-4, step-5a and step-6 views unchanged; the step-7 view
 * pinned; AM-16 maps step 7's guard on the S5 class view, every arm against the base this build's arm
 * reads; AM-17 is the mirror's entry; AM-20 and AM-21 hold the owner's answers (and #423's) as options
 * of the build; AM-13 still holds step 6's three; no choice left unmade; the rows FL3 files are filed.
 */
export function preflightStep7(filedPath: string, amendmentsPath: string, opts: PreflightStep7Options = {}): Step7Preflight {
  const refuse = (why: string): never => {
    throw new Error(`ADR-089 step 7: refused before anything plays: ${why}`);
  };
  const file = openFiling(filedPath);
  const fd = filedDigest(file);
  if (fd !== STEP0_FILED_DIGEST) refuse(`the step-0 filing digests to ${fd}, not ${STEP0_FILED_DIGEST}`);
  if (!existsSync(amendmentsPath)) refuse(`the amendments file ${amendmentsPath} does not exist`);
  let whole: AmendmentsFile;
  try {
    whole = loadAmendments(amendmentsPath, file);
  } catch (e) {
    return refuse(e instanceof Error ? e.message : String(e));
  }
  for (const [step, want] of [["3", STEP3_AMENDMENTS_DIGEST], ["4", STEP4_AMENDMENTS_PIN], ["5a", STEP5A_AMENDMENTS_PIN], ["6", STEP6_AMENDMENTS_PIN]] as const) {
    const got = amendmentsDigest(amendmentsAtStep(whole, step));
    if (got !== want) refuse(`the step-${step} view digests to ${got}, not ${String(want)}`);
  }
  const view = amendmentsAtStep(whole, "7");
  const digest = amendmentsDigest(view);
  const pin = opts.pin === undefined ? STEP7_AMENDMENTS_PIN : opts.pin;
  if (pin === null || digest !== pin) throw new Error(step7PinRefusal(digest, pin));
  let g: ReturnType<typeof guardWithView>;
  try {
    g = guardWithView(view, "7");
  } catch (e) {
    return refuse(`${STEP7_GUARD_ENTRY} (the guard at step 7) is not filed in the view: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (g.entry.id !== STEP7_GUARD_ENTRY) refuse(`step 7's guard is ${g.entry.id}'s, not ${STEP7_GUARD_ENTRY}'s`);
  if (g.rule.classView !== "S5") refuse(`${g.entry.id} maps step 7's guard on the class view ${String(g.rule.classView)}, not S5`);
  const differ = Object.entries(g.bases).filter(([arm, base]) => step7ArmDef(arm)?.base !== base);
  if (differ.length > 0) refuse(`${g.entry.id}'s step-7 base map reads ${differ.map(([a, b]) => `${a} against ${String(b)}, and this build's arm against ${String(step7ArmDef(a)?.base)}`).join("; ")}`);
  const facts = step7ViewFacts(view);
  if (facts.mirror !== STEP7_MIRROR_ENTRY) refuse(`${STEP7_MIRROR_CLAUSE}'s rule is ${String(facts.mirror)}'s, not ${STEP7_MIRROR_ENTRY}'s`);
  const first = facts.firstHalf?.answers;
  const second = facts.secondHalf?.answers;
  const p1 = step7AnswersProblem(STEP7_FIRST_HALF_ENTRY, first, STEP7_FIRST_HALF_ANSWERS);
  if (p1 !== undefined) refuse(p1);
  const p2 = step7AnswersProblem(STEP7_SECOND_HALF_ENTRY, second, STEP7_SECOND_HALF_ANSWERS);
  if (p2 !== undefined) refuse(p2);
  let step6Entry: AmendmentEntry;
  try {
    step6Entry = entryOf(view, STEP6_READINGS_ENTRY);
  } catch (e) {
    return refuse(`${STEP6_READINGS_ENTRY} (step 6's readings, which H0 is built under) is not in the view: ${e instanceof Error ? e.message : String(e)}`);
  }
  const answers6 = recordOf(step6Entry.ownersWord)?.["answers"];
  const p6 = step6AnswersProblem(answers6);
  if (p6 !== undefined) refuse(p6);
  const choices = unmadeChoicesOf(view);
  if (choices.length > 0) refuse(`the view holds a choice not yet made: ${choices.join("; ")}`);
  if (facts.toFill.length > 0) refuse(`the view still holds values that begin "${TO_FILL}": ${facts.toFill.join(", ")}`);
  if (!(opts.rowsFiled ?? STEP7_ROWS_FILED)) refuse("FL3 has not filed the box-feel row and the sacks-plus-grounding-flags row (STEP7_ROWS_FILED is false): the grader would read them as placeholders and print nothing graded on them");
  const a1 = first as { readonly neverRises: NeverRises; readonly stepUpSack: StepUpSackReading };
  const a2 = second as Step7SecondHalfAnswers;
  return {
    file,
    step6Answers: answers6 as OutsOptions,
    feel: Object.freeze({ tackleBox: a2.tackleBox, grounding: a2.grounding, guessTick: a2.guessTick }),
    guard: {
      digest,
      view,
      guardEntry: g.entry.id,
      mirrorEntry: STEP7_MIRROR_ENTRY,
      readingsEntries: [STEP7_FIRST_HALF_ENTRY, STEP7_SECOND_HALF_ENTRY],
      rule: g.rule,
      bases: g.bases,
      lines: { zLeague: g.rule.zLeague, zClass: g.rule.zClass, zSetSE0: g.rule.zSetSE0 },
      classify: g.classify,
      skipEqualDials: g.rule.skipEqualDials === true,
      answers: Object.freeze({ neverRises: a1.neverRises, stepUpSack: a1.stepUpSack, tackleBox: a2.tackleBox, grounding: a2.grounding, guessTick: a2.guessTick }),
    },
  };
}

/**
 * Every arm of step 7's run built under the answers, before anything plays: H0 (step 6's design arm,
 * under AM-13's answers) and the step-7 arms (`step7ArmsWith`, each refused while a target or a petition
 * its tree needs is missing, all distinct among themselves and against H0, D1, F5 and E9), but the arms
 * `held` by name (`step7HeldArms`, empty since J1), which are not built.
 */
export function buildStep7Arms(pre: Pick<Step7Preflight, "step6Answers" | "feel">, targets?: Step7Targets, petitions: StampPetitions = {}, held: readonly string[] = []): ReadonlyMap<string, Step6Arm | Step7Arm> {
  const h0 = buildStep6Arms(pre.step6Answers, petitions).get("H0");
  if (h0 === undefined) throw new Error("ADR-089 step 7: step 6's H0 is not built");
  const arms = step7ArmsWith(pre.feel, targets ?? recordedStep7Targets(), petitions, [armById("D1"), armById("F5"), armById("E9"), h0], held);
  return new Map<string, Step6Arm | Step7Arm>([["H0", h0], ...arms]);
}

// --- one arm ------------------------------------------------------------------------------------------------------

/** The arms whose folds keep M5's games for the mirror (J0 and J0M, JF and JFM). */
export const S7_M5_ARMS: readonly string[] = Object.freeze(["J0", "J0M", "JF", "JFM"]);
/** The arms whose folds keep the equality digests (S-31). */
export const S7_EQUALITY_ARMS = Object.freeze(["J0", "JFE", "JFT"] as const);

/** The recipe a step-7 arm's record carries. */
export function step7RecipeOf(arm: Step7Arm): Step7RecordRecipe {
  const r = arm.step7;
  return { kind: r.kind, sight: [...(r.sight ?? [])], feel: [...(r.feel ?? [])], feelOptions: arm.feelOptions === undefined ? null : { ...arm.feelOptions }, ratingOverridesDigest: arm.ratingOverridesDigest, mirror: arm.mirror, passer: arm.passer ?? null };
}

/** An arm of the relocated 5b: a step-6 or step-7 build whose id is its own (N5, J0W) and not a step-7 id. */
export type PlayableArm = (Omit<Step6Arm, "id"> | Omit<Step7Arm, "id">) & { readonly id: string };

export interface PlayStep7Options {
  readonly corpus?: Step1Corpus;
  readonly log?: (line: string) => void;
  /** The step-7 view's digest the record stamps. */
  readonly amendments: string;
  /** The guard's class view (AM-16: S5). */
  readonly classify: ThrowClassifier;
  /** The built arm: H0 as step 6 built it, or a step-7 arm; at the relocated 5b a point or a W arm (own id, `foldId` names the recipe). */
  readonly arm: Step6Arm | Step7Arm | PlayableArm;
  /** The passer's Mobility third on the generated league (H0's step-6 reading), from the seed set's rosters. */
  readonly thirdOf?: ThirdOf;
  /** The step-7 thirds (Pocket Feel, Strength, Agility; Speed among the rushers), from the same rosters. */
  readonly thirds?: Step7Thirds;
  /**
   * The relocated 5b's arms (N1 to N14, the second grading's W arms): the id whose folds and part list the play reads (JF's for
   * a first-pass point), the record keeping the arm's own id. Without it the arm's id is read, as at step 7.
   */
  readonly foldId?: string;
  /**
   * The relocated 5b's first pass: also fold the new count's curve by release bin (`s7Rows.ts`), kept in the record's `s5b`
   * section beside the others, which are untouched. Off by default, so no step-7 record changes.
   */
  readonly newCount?: boolean;
  /**
   * The second grading's H0W (AM-4 as AM-18 `secondGrading` reads it): also fold M7 by looks on its streams, as
   * `--look-target` read step 7's look target on H0's, and keep the target M7 would set in `s5b.lookTarget`. Read only,
   * printed beside; the held target is what every arm plays. The one-roll target is not read: its reader cannot read a
   * shape-L stream.
   */
  readonly lookTarget?: boolean;
  /**
   * AM-27's judgment fold: called on each game of a league arm after step 7's folds, with the rosters as played. It reads
   * only and writes nothing into the record. Off by default, so no earlier record changes.
   */
  readonly visit?: (league: League, o: { readonly events: readonly MatchEventEnvelope[] }, snapshot: GameSnapshot, tunables: Tunables) => void;
  /** Tests only: plays the step-4 part (default `playStep4Arm`). */
  readonly playStep4?: (id: ArmId, seedSet: SeedSet, env: Step1Env, opts: PlayStep4Options) => Step4Record;
  /** Tests only: the bench's captured plays (default `captureNoReceiverPlays`, memoized per seed set). */
  readonly capture?: (seedSet: SeedSet) => readonly CleanBenchPlay[];
}

const captured = new Map<SeedSet, readonly CleanBenchPlay[]>();
function captureOnce(seedSet: SeedSet, capture: (s: SeedSet) => readonly CleanBenchPlay[]): readonly CleanBenchPlay[] {
  const known = captured.get(seedSet);
  if (known !== undefined) return known;
  const plays = capture(seedSet);
  captured.set(seedSet, plays);
  return plays;
}

/** AM-4's M7 by looks on one league's fold: the target it would set, its EARLY share there, and the dropbacks read. */
function lookReadingOf(fold: M7LooksFold): { readonly lookTarget: number; readonly lookEarly: number | null; readonly dropbacks: number } {
  const t = m7LooksTarget(fold);
  return { lookTarget: t.target, lookEarly: t.early, dropbacks: fold.dropbacks };
}

/** Whether `id` is a bench arm (JB0, JBH, JBP, JBPH): played by the capture and the replay, never on a league corpus. */
export const isStep7BenchId = (id: string): boolean => step7ArmDef(id)?.step7.kind === "bench";

/** Why `playStep7Arm` will not play `id` with `arm`, or undefined. */
function playedArmProblem(id: string, arm: Step6Arm | Step7Arm, foldId: string = id): string | undefined {
  if (arm.id !== id) return `the built arm is ${arm.id}, not ${id}`;
  if (foldId !== "H0" && !isStep7ArmId(foldId)) return `${foldId} is not in step 7's run (${STEP7_RUN_IDS.join(", ")})`;
  return undefined;
}

/**
 * Plays one arm at one seed set. A league arm plays on both leagues: step 4's record through step 5's
 * play, with step 5's folds, step 6's and step 7's on every game (`foldStep7Game`, which runs step 6's
 * beside, so H0's `s6` is what step 6 recorded), each league's totals at its end, AM-20's clock label
 * and the recipe beside the stamp. A bench arm plays by the capture and the replay of 1,500 plays an
 * alignment (`noReceiverRows`), its record holding the rows. It writes nothing and reads no gate:
 * `runStep7` writes the cache from the full corpus alone.
 */
export function playStep7Arm(id: string, seedSet: SeedSet, env: Step1Env, opts: PlayStep7Options): Step7Record | Step7BenchRecord {
  // A point or a W arm carries its own id (`N5`, `J0W`), a union member of `ArmId` since the relocated 5b's arms table; its recipe is its fold id's.
  const arm = opts.arm as Step6Arm | Step7Arm;
  const fid = opts.foldId ?? id;
  const problem = playedArmProblem(id, arm, fid);
  if (problem !== undefined) throw new Error(`ADR-089 step 7: ${problem}`);
  if (isStep7BenchId(fid)) {
    const a = arm as Step7Arm;
    const plays = captureOnce(seedSet, opts.capture ?? ((s) => captureNoReceiverPlays(s)));
    const rows = noReceiverRows(plays, a.passer!, a.tunables);
    return sanitize({ format: STEP7_ARM_FORMAT, stamp: step3StampOf(id as ArmId, seedSet, env, opts.amendments, opts.corpus ?? FULL_CORPUS, a), clock: STEP7_CLOCK_LABEL, step7: step7RecipeOf(a), bench: { passer: a.passer!, rows } }) as unknown as Step7BenchRecord;
  }
  const isH0 = fid === "H0";
  const def = step7ArmDef(fid);
  const newCount: Record<League, NewCountCurve> | undefined = opts.newCount === true ? { flat: emptyNewCountCurve(), gen: emptyNewCountCurve() } : undefined;
  const state5: Record<League, Step5LeagueFolds> = { flat: emptyStep5LeagueFolds(), gen: emptyStep5LeagueFolds() };
  const state7: Record<League, Step7LeagueFolds> = { flat: emptyStep7LeagueFolds(), gen: emptyStep7LeagueFolds() };
  const m7At: Record<League, M7LooksFold> | undefined = opts.lookTarget === true ? { flat: emptyM7LooksFold(), gen: emptyM7LooksFold() } : undefined;
  const registration = arm.tunables.pocket.sight?.registration;
  const withM7 = registration?.kind === "LOOKS";
  const live: Record<League, Step7LiveState> = { flat: newStep7LiveState(withM7), gen: newStep7LiveState(withM7) };
  const x3 = def?.graded.includes("s7.x3") === true ? { id: fid, graded: def.graded } : undefined;
  const equality = (S7_EQUALITY_ARMS as readonly string[]).includes(fid) ? (fid as "J0" | "JFE" | "JFT") : undefined;
  const play = opts.playStep4 ?? playStep4Arm;
  const ratings = isH0 ? undefined : (arm as Step7Arm).step7.ratings;
  const folds: NonNullable<PlayStep4Options["folds"]> = isH0 ? step6FoldsOf("H0", arm as Step6Arm) : { s3Folds: readsStep3Facts(arm.rules) && arm.tunables.blitzPickup.freeRun !== undefined, m2: false, m5: false };
  const r = play(id as ArmId, seedSet, env, {
    ...(opts.corpus === undefined ? {} : { corpus: opts.corpus }),
    ...(opts.log === undefined ? {} : { log: opts.log }),
    amendments: opts.amendments,
    label: "pocket step 7",
    folds,
    arm: {
      arm,
      ...(ratings === undefined || ratings.length === 0 ? {} : { ratings }),
      ...(isH0 ? {} : (arm as Step7Arm).mirror ? { mirror: true } : {}),
    },
    finish: (league, accumulator) => finishStep7League(state7[league], live[league], accumulator, registration?.kind === "LOOKS" ? registration.target : undefined),
    visit: (league, o, snapshot, tunables) => {
      foldStep5Game(state5[league], o.events, tunables, snapshot, opts.classify);
      if (newCount !== undefined) foldNewCountCurve(newCount[league], o.events, tunables);
      if (m7At !== undefined) foldM7LooksGame(m7At[league], o.events, snapshot, tunables);
      const x5s = s5DropbacksOf(o.events, s2ContextOf(tunables, snapshot));
      foldStep7Game(
        state7[league],
        live[league],
        o,
        snapshot,
        tunables,
        {
          // H0 is read as step 6 read it (the replay must equal step 6's record); every other arm reads S-14.
          agree: isH0 ? S6_AGREE_ARMS.includes("H0") : true,
          s6M5: isH0 && S6_M5_ARMS.includes("H0"),
          ...(isH0 && S6_DIGEST_ARMS.includes("H0") ? { digests: true } : {}),
          crossCheck: isH0 && S6_CROSS_CHECK_ARMS.includes("H0"),
          ...(league === "gen" && opts.thirdOf !== undefined ? { thirdOf: opts.thirdOf } : {}),
          ...(league === "gen" && !isH0 && opts.thirds !== undefined ? { thirds: opts.thirds } : {}),
          classify: opts.classify,
          players: playersOfSnapshot(snapshot),
          ...(S7_M5_ARMS.includes(fid) ? { m5: true } : {}),
          ...(withM7 ? { m7: true } : {}),
          ...(x3 === undefined ? {} : { x3 }),
          ...(equality === undefined ? {} : { equality }),
        },
        x5s,
      );
      opts.visit?.(league, o, snapshot, tunables);
    },
  });
  const { format: _format, ...rest } = r;
  void _format;
  const own = (l: League): Step7OwnFolds => {
    const { s6: _s6, ...others } = state7[l];
    void _s6;
    return others;
  };
  return sanitize({
    format: STEP7_ARM_FORMAT,
    ...rest,
    clock: STEP7_CLOCK_LABEL,
    ...(isH0 ? { step6: step6RecipeOf(arm as Step6Arm) } : { step7: step7RecipeOf(arm as Step7Arm) }),
    s5: state5,
    s6: { flat: state7.flat.s6, gen: state7.gen.s6 },
    s7: { flat: own("flat"), gen: own("gen") },
    ...(newCount === undefined && m7At === undefined
      ? {}
      : { s5b: { ...(newCount === undefined ? {} : { newCount }), ...(m7At === undefined ? {} : { lookTarget: { flat: lookReadingOf(m7At.flat), gen: lookReadingOf(m7At.gen) } }) } }),
  }) as unknown as Step7Record;
}

// --- the plan ---------------------------------------------------------------------------------------------------------

export interface Step7Target {
  readonly id: string;
  readonly seedSet: SeedSet;
}

export const step7TargetName = (t: Step7Target): string => `${t.id}.set${String(t.seedSet)}`;

export interface Step7Plan {
  readonly targets: readonly Step7Target[];
  readonly complete: readonly Step7Target[];
  readonly mine: readonly Step7Target[];
  readonly oneSet?: SeedSet;
}

/** Step 7's targets (`runIds` on both seed sets, or `--arms` and `--seed-set`), and this shard's. */
export function planStep7(opts: { readonly arms?: readonly string[]; readonly shard?: { readonly index: number; readonly count: number }; readonly seedSet?: SeedSet; readonly runIds?: readonly string[] } = {}): Step7Plan {
  const shard = opts.shard ?? { index: 1, count: 1 };
  if (!Number.isInteger(shard.count) || shard.count < 1 || !Number.isInteger(shard.index) || shard.index < 1 || shard.index > shard.count) {
    throw new RangeError(`--shard takes i/n with 1 <= i <= n (got ${String(shard.index)}/${String(shard.count)})`);
  }
  const runIds: readonly string[] = opts.runIds ?? STEP7_RUN_IDS;
  const ids = opts.arms ?? runIds;
  if (new Set(ids).size !== ids.length) throw new RangeError(`--arms names an arm twice: ${ids.join(",")}`);
  const foreign = ids.filter((id) => !runIds.includes(id));
  if (foreign.length > 0) throw new RangeError(`--arms: ${foreign.join(", ")} ${foreign.length === 1 ? "is" : "are"} not in step 7's run (${runIds.join(", ")})`);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const targets = runIds.filter((id) => ids.includes(id)).flatMap((id) => sets.map((seedSet) => ({ id, seedSet })));
  const complete = opts.seedSet === undefined ? runIds.flatMap((id) => SEED_SETS.map((seedSet) => ({ id, seedSet }))) : targets;
  return { targets, complete, mine: targets.filter((_, i) => i % shard.count === shard.index - 1), ...(opts.seedSet === undefined ? {} : { oneSet: opts.seedSet }) };
}

// --- the references, the cache and the records -----------------------------------------------------------------------------

/** H0's replay reference: step 6's committed H0 records (`reports/adr-089-step6.json`), keyed `H0.set<n>`. */
export function loadStep7References(pkgRoot: string = PKG_ROOT): ReadonlyMap<string, object> {
  const out = new Map<string, object>();
  const path = join(pkgRoot, STEP6_RECORDS[1]);
  if (!existsSync(path)) return out;
  const arms = (JSON.parse(readFileSync(path, "utf8")) as { readonly arms?: Readonly<Record<string, object>> }).arms ?? {};
  for (const s of SEED_SETS) {
    const r = arms[`H0.set${String(s)}`];
    if (r !== undefined) out.set(`H0.set${String(s)}`, r);
  }
  return out;
}

export function step7CacheDir(cacheParent: string, env: Step1Env): string {
  if (env.dirty) throw new Error(STEP7_DIRTY_REFUSAL);
  const dir = join(cacheParent, env.fingerprint);
  mkdirSync(dir, { recursive: true });
  return dir;
}

export function readStep7Record(path: string): Step7Record | Step7BenchRecord {
  const parsed = JSON.parse(readFileSync(path, "utf8")) as Step7Record;
  if (parsed.format !== STEP7_ARM_FORMAT) throw new Error(`${path}: not a step-7 arm record (format ${String((parsed as { format?: unknown }).format)})`);
  return parsed;
}

/**
 * Why a cached record does not stand for this build's arm: its stamp (all but commit and dirty), the
 * view it was played under, the clock label, and its recipe (H0's is step 6's; a step-7 arm's its own).
 */
export function cachedStep7Problems(record: Step7Record | Step7BenchRecord, want: Step3Stamp, arm: Step6Arm | Step7Arm): readonly string[] {
  const amend = record.stamp?.amendments;
  const lead = amend !== want.amendments ? [`stamped with amendments ${String(amend)}, not this build's view ${want.amendments}`] : [];
  const clock = record.clock === STEP7_CLOCK_LABEL ? [] : [`clock: cached ${JSON.stringify(record.clock ?? null)}, this build "${STEP7_CLOCK_LABEL}"`];
  const isH0 = arm.id === "H0";
  const recipe = isH0 ? step6RecipeOf(arm as Step6Arm) : step7RecipeOf(arm as Step7Arm);
  const got = isH0 ? (record as Step7Record).step6 : (record as Step7Record).step7;
  const recipeProblems = canonicalise((got ?? null) as JsonValue) === canonicalise(recipe as unknown as JsonValue) ? [] : [`${isH0 ? "step6" : "step7"}: cached ${JSON.stringify(got ?? null)}, this build ${JSON.stringify(recipe)}`];
  return [...lead, ...stampProblems(record.stamp, want).filter((p) => !p.startsWith("amendments:")), ...clock, ...recipeProblems];
}

/** A record as the measures file keeps it: J0's per-event hashes (which hold the S-31 comparison) are replaced by their digest, so the file stays small. */
export function slimRecord(r: Step7Record | Step7BenchRecord): unknown {
  if (isBenchRecord(r)) return r;
  const out = structuredClone(r) as unknown as { s7: Record<League, { equality: { eventHashes: unknown } | null }> };
  for (const l of ["flat", "gen"] as const) {
    const eq = out.s7[l].equality;
    if (eq !== null && eq !== undefined && eq.eventHashes !== null && eq.eventHashes !== undefined) eq.eventHashes = { digest: stableDigest(eq.eventHashes as never), games: (eq.eventHashes as readonly string[]).length };
  }
  return out;
}

export function step7MeasuresOf(records: Step7RecordsBySet, grade: Step7Grade, guard: Step7Guard, fingerprint: string, targets: readonly Step7Target[]): JsonValue {
  const o = grade.sections.outcome;
  return sanitize({
    format: STEP7_MEASURES_FORMAT,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: guard.digest,
    guard: guard.guardEntry,
    mirror: guard.mirrorEntry,
    readings: guard.readingsEntries,
    answers: guard.answers,
    fingerprint,
    clock: STEP7_CLOCK_LABEL,
    ...(grade.sections.oneSet === undefined ? {} : { oneSet: grade.sections.oneSet }),
    outcome: { faults: o.faults, breaches: o.breaches, misses: o.misses, d6Misses: o.d6Misses, splits: o.splits },
    arms: Object.fromEntries(targets.map((t) => [step7TargetName(t), slimRecord(records.get(t.id)![t.seedSet]!)])),
    grade: grade.sections,
  }) as JsonValue;
}

// --- the run -----------------------------------------------------------------------------------------------------------------

export interface Step7Options {
  readonly arms?: readonly string[];
  readonly shard?: { readonly index: number; readonly count: number };
  readonly cacheParent: string;
  readonly seedSet?: SeedSet;
  readonly report?: string;
  readonly out?: string;
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly committedDir?: string;
  readonly log?: (line: string) => void;
  /** Tests only: the gate's state (default `step7GateState()`), the preflight's options, the targets and petitions the arms are built under (default: this build's), the one roll's petitions out (default `step7OneRollOut()`), the player, the references, the thirds. */
  readonly gate?: Step7GateState;
  readonly oneRollOut?: readonly string[];
  readonly preflight?: PreflightStep7Options;
  readonly targets?: Step7Targets;
  readonly petitions?: StampPetitions;
  readonly play?: (id: string, seedSet: SeedSet, env: Step1Env, opts: PlayStep7Options) => Step7Record | Step7BenchRecord;
  readonly references?: ReadonlyMap<string, object>;
  readonly thirds?: (seedSet: SeedSet) => { readonly mobility: ThirdOf; readonly step7: Step7Thirds };
}

export interface Step7RunResult {
  readonly cacheDir: string;
  readonly played: readonly string[];
  readonly cached: readonly string[];
  readonly remaining: readonly string[];
  readonly graded: boolean;
  readonly wrote: readonly string[];
  readonly grade?: Step7Grade;
}

export const STEP7_SHORT_CORPUS_REFUSAL =
  "ADR-089 step 7: refused before anything plays: step 7's cache and records are made from the full corpus only (it takes no corpus); a shortened corpus plays one arm through playStep7Arm, which writes nothing. Nothing has played and no cache was made";

/**
 * Plays this shard's targets, then grades once every target is cached. Refused, before anything
 * plays, by a corpus given, then the gate (plan §10.3), then the preflight, then the arms' build
 * (no arm is held by name since J1 of 2026-12-16).
 */
export function runStep7(opts: Step7Options): Step7RunResult {
  if ((opts as { readonly corpus?: unknown }).corpus !== undefined) throw new Error(STEP7_SHORT_CORPUS_REFUSAL);
  const log = opts.log ?? ((): void => undefined);
  const gate = step7GateRefusal(opts.gate ?? step7GateState());
  if (gate !== undefined) throw new Error(gate);
  const pre = preflightStep7(opts.filedPath, opts.amendmentsPath, opts.preflight);
  const { file, guard } = pre;
  const held = step7HeldArms();
  const built = buildStep7Arms(pre, opts.targets, opts.petitions, held);
  const runIds = step7RunIdsUnder(pre.feel).filter((id) => !held.includes(id));
  const plan = planStep7({ ...(opts.arms === undefined ? {} : { arms: opts.arms }), ...(opts.shard === undefined ? {} : { shard: opts.shard }), ...(opts.seedSet === undefined ? {} : { seedSet: opts.seedSet }), runIds });
  const corpus = FULL_CORPUS;
  const committed = opts.committedDir !== undefined && [opts.report, opts.out].some((p) => p !== undefined && isUnder(p, opts.committedDir!));
  const cacheDir = step7CacheDir(opts.cacheParent, opts.env);
  log(`pocket step 7: fingerprint ${opts.env.fingerprint}; amendments at step 7 ${guard.digest} (${guard.guardEntry}, ${guard.readingsEntries.join(", ")}); the owner's answers ${canonicalise(guard.answers as unknown as JsonValue)}; ${STEP7_CLOCK_LABEL}; arms cached in ${cacheDir}`);
  const play = opts.play ?? playStep7Arm;
  const thirds = new Map<SeedSet, { readonly mobility: ThirdOf; readonly step7: Step7Thirds }>();
  const thirdsOfSet = (s: SeedSet): { readonly mobility: ThirdOf; readonly step7: Step7Thirds } => {
    const known = thirds.get(s);
    if (known !== undefined) return known;
    const t = opts.thirds?.(s) ?? { mobility: thirdsOf(s), step7: step7ThirdsOf(s) };
    thirds.set(s, t);
    return t;
  };
  for (const s of new Set(plan.mine.filter((t) => !isStep7BenchId(t.id)).map((t) => t.seedSet))) thirdsOfSet(s);
  const played: string[] = [];
  const cached: string[] = [];
  const armOf = (id: string): Step6Arm | Step7Arm => {
    const a = built.get(id);
    if (a === undefined) throw new Error(`ADR-089 step 7: ${id} is not built under the owner's answers`);
    return a;
  };
  for (const t of plan.mine) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const arm = armOf(t.id);
    const want = step3StampOf(t.id as ArmId, t.seedSet, opts.env, guard.digest, corpus, arm);
    if (existsSync(path)) {
      const problems = cachedStep7Problems(readStep7Record(path), want, arm);
      if (problems.length > 0) throw new Error(`ADR-089 step 7: the cached ${step7TargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}. Delete it, or use another --cache`);
      cached.push(step7TargetName(t));
      continue;
    }
    log(`pocket step 7: playing ${step7TargetName(t)}`);
    const bench = isStep7BenchId(t.id);
    const ts = bench ? undefined : thirdsOfSet(t.seedSet);
    writeAtomic(path, jsonText(play(t.id, t.seedSet, opts.env, { corpus, log, amendments: guard.digest, classify: guard.classify, arm, ...(ts === undefined ? {} : { thirdOf: ts.mobility, thirds: ts.step7 }) })));
    played.push(step7TargetName(t));
  }
  const remaining = plan.complete.filter((t) => !existsSync(armFileOf(cacheDir, t.id as ArmId, t.seedSet))).map(step7TargetName);
  const wrote: string[] = [];
  if (remaining.length > 0) {
    log(`pocket step 7: ${String(remaining.length)} target(s) still to play (${remaining.join(", ")}); the report is written once every target is in the cache`);
    return { cacheDir, played, cached, remaining, graded: false, wrote };
  }
  const records = new Map<string, Partial<Record<SeedSet, Step7Record | Step7BenchRecord>>>();
  for (const t of plan.complete) {
    const path = armFileOf(cacheDir, t.id as ArmId, t.seedSet);
    const record = readStep7Record(path);
    const problems = cachedStep7Problems(record, step3StampOf(t.id as ArmId, t.seedSet, opts.env, guard.digest, corpus, armOf(t.id)), armOf(t.id));
    if (problems.length > 0) throw new Error(`ADR-089 step 7: refused to grade: the cached ${step7TargetName(t)} at ${path} is not this build's arm: ${problems.join("; ")}`);
    records.set(t.id, { ...(records.get(t.id) ?? {}), [t.seedSet]: record });
  }
  if (committed && [...records.values()].some((b) => SEED_SETS.some((s) => b[s]?.stamp.dirty === true))) throw new Error("ADR-089 step 7: refused to grade a committed report: a record was played on a dirty tree");
  const grade = gradeStep7({ records, file, guard, references: opts.references ?? loadStep7References(), ...(plan.oneSet === undefined ? {} : { oneSet: plan.oneSet }), s6Digest: POCKET_1_S6_DIGEST, s7Digest: POCKET_1_S7_DIGEST });
  if (opts.report !== undefined) {
    const commits = [...new Set([...records.values()].flatMap((b) => SEED_SETS.flatMap((s) => (b[s] === undefined ? [] : [b[s]!.stamp.commit]))))].sort();
    writeAtomic(opts.report, renderStep7Report(grade, { filedDigest: STEP0_FILED_DIGEST, fingerprint: opts.env.fingerprint, commits, node: opts.env.node, caller: STEP1_CALLER, pr33: PR33_STATE }));
    wrote.push(opts.report);
  }
  if (opts.out !== undefined) {
    writeAtomic(opts.out, jsonText(step7MeasuresOf(records, grade, guard, opts.env.fingerprint, plan.complete)));
    wrote.push(opts.out);
  }
  return { cacheDir, played, cached, remaining, graded: true, wrote, grade };
}

// --- R-1 (plan §8.2) --------------------------------------------------------------------------------------------------------

export interface Step7DigestsLeague {
  readonly games: number;
  readonly events: number;
  readonly canonicalFold: string;
  readonly byteFold: string;
  /** The same folds over the first 10 games, which the suite plays. */
  readonly first10: { readonly events: number; readonly canonicalFold: string; readonly byteFold: string };
}

export interface Step7DigestsResult {
  readonly format: typeof STEP7_DIGESTS_FORMAT;
  readonly amendments: string;
  readonly answers: Step7Guard["answers"];
  readonly node: string;
  readonly caller: string;
  readonly clock: typeof STEP7_CLOCK_LABEL;
  readonly gamesPerLeague: number;
  readonly benchPlaysPerAlignment: number;
  readonly arms: Readonly<Record<string, { readonly stamp: S7PinStamp; readonly leagues: Readonly<Record<string, Step7DigestsLeague>> }>>;
}

/** The plays of each alignment a bench arm's R-1 digests (the first of the capture on seed set 1; the league arms play the golden 50 a league). */
export const S7_BENCH_DIGEST_PLAYS = 50;

/** The pin stamp of a built step-7 arm (R-1): step 1's, with its ratings' digest, its mirror and the bench's passer. */
export function s7PinStampOf(arm: Step7Arm): S7PinStamp {
  return {
    arm: arm.id,
    rules: arm.rules,
    overlayDigest: arm.overlayDigest ?? "none",
    tunablesDigest: arm.tunablesDigest,
    patches: arm.patches.map((p) => `${p.tunableId}: ${String(p.currentValue)} -> ${String(p.proposedValue)}`),
    ratingOverridesDigest: arm.ratingOverridesDigest,
    mirror: arm.mirror,
    ...(arm.passer === undefined ? {} : { passer: arm.passer }),
  };
}

/**
 * R-1: the golden 50 games a league under the arms R-1 names (`s7PinArmIdsUnder`: 23 under the
 * recommended answers), each with its tree, its probes' overrides and its mirror, folded as step 6's R-1
 * did (`foldDigests` of each game's `gameDigest` and `gameBytesDigest`, with the same folds over the
 * first 10), no cache. A bench arm (JB0, JBH) has no league: its digest is the same two folds over the
 * replays of the first `S7_BENCH_DIGEST_PLAYS` captured plays of each alignment on seed set 1, filed under
 * the leagues "interior" and "edge". Refused, before anything plays, by the gate, the preflight and the
 * arms' build. R-1 runs in two processes whose outputs must be byte-identical.
 */
export function runStep7Digests(opts: { readonly filedPath: string; readonly amendmentsPath: string; readonly node: string; readonly first?: number; readonly arms?: readonly string[]; readonly log?: (line: string) => void; readonly gate?: Step7GateState; readonly preflight?: PreflightStep7Options; readonly targets?: Step7Targets; readonly petitions?: StampPetitions; readonly oneRollOut?: readonly string[]; readonly capture?: (seedSet: SeedSet, plays: number) => readonly CleanBenchPlay[] }): Step7DigestsResult {
  const gate = step7GateRefusal(opts.gate ?? step7GateState());
  if (gate !== undefined) throw new Error(gate);
  const pre = preflightStep7(opts.filedPath, opts.amendmentsPath, opts.preflight);
  const held = step7HeldArms();
  const built = buildStep7Arms(pre, opts.targets, opts.petitions, held);
  const ids: readonly string[] = opts.arms ?? s7PinArmIdsUnder(pre.feel).filter((id) => !held.includes(id));
  const arms: Record<string, { stamp: S7PinStamp; leagues: Record<string, Step7DigestsLeague> }> = {};
  const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
  const foldOf = (canonical: readonly string[], bytes: readonly string[], events: readonly number[]): Step7DigestsLeague => ({
    games: canonical.length,
    events: sum(events),
    canonicalFold: foldDigests(canonical),
    byteFold: foldDigests(bytes),
    first10: { events: sum(events.slice(0, 10)), canonicalFold: foldDigests(canonical.slice(0, 10)), byteFold: foldDigests(bytes.slice(0, 10)) },
  });
  for (const id of ids) {
    const arm = built.get(id);
    if (arm === undefined || id === "H0") throw new RangeError(`${id} is not a step-7 arm`);
    const a = arm as Step7Arm;
    const leagues: Record<string, Step7DigestsLeague> = {};
    if (a.step7.kind === "bench") {
      const plays = (opts.capture ?? ((s, n) => captureNoReceiverPlays(s, n)))(1, opts.first ?? S7_BENCH_DIGEST_PLAYS);
      for (const alignment of BENCH_ALIGNMENTS) {
        const canonical: string[] = [];
        const bytes: string[] = [];
        const events: number[] = [];
        for (const p of plays) {
          const r = replayNoReceiver(p, alignment, a.passer!, a.tunables);
          if (r === undefined) continue;
          canonical.push(gameDigest(r.events));
          bytes.push(gameBytesDigest(r.events));
          events.push(r.events.length);
        }
        leagues[alignment.toLowerCase()] = foldOf(canonical, bytes, events);
      }
    } else {
      const ratings = a.step7.ratings;
      for (const league of GOLDEN_LEAGUES) {
        const canonical: string[] = [];
        const bytes: string[] = [];
        const events: number[] = [];
        goldenGames(league, (o) => {
          canonical.push(gameDigest(o.events));
          bytes.push(gameBytesDigest(o.events));
          events.push(o.events.length);
        }, { tunables: a.tunables, callerVersion: STEP1_CALLER, ...(ratings === undefined || ratings.length === 0 ? {} : { ratings }), ...(a.mirror ? { mirror: true } : {}), ...(opts.first === undefined ? {} : { first: opts.first }) });
        leagues[league] = foldOf(canonical, bytes, events);
      }
    }
    opts.log?.(`pocket step 7 digests: ${id}`);
    arms[id] = { stamp: s7PinStampOf(a), leagues };
  }
  return { format: STEP7_DIGESTS_FORMAT, amendments: pre.guard.digest, answers: pre.guard.answers, node: opts.node, caller: STEP1_CALLER, clock: STEP7_CLOCK_LABEL, gamesPerLeague: opts.first ?? 50, benchPlaysPerAlignment: opts.first ?? S7_BENCH_DIGEST_PLAYS, arms };
}

// --- the two measuring commands (plan §9): built, refused before the lift ----------------------------------------------------------

export interface Step7MeasureOptions {
  readonly filedPath: string;
  readonly amendmentsPath: string;
  readonly env: Step1Env;
  readonly out: string;
  readonly seedSet?: SeedSet;
  readonly log?: (line: string) => void;
  /** Tests only: the petitions out and the recorded digest the refusal reads, and the player. */
  readonly petitionsOut?: readonly string[];
  readonly digest?: string | undefined;
  readonly playStep4?: PlayStep7Options["playStep4"];
  readonly h0?: Step6Arm;
}

/** One league's value of a measuring command on one seed set. */
export interface LookTargetReading {
  readonly lookTarget: number;
  readonly lookEarly: number;
  readonly lookBand: { readonly lo: number; readonly hi: number } | null;
  readonly oneRollTarget: number;
  readonly oneRollEarly: number;
  readonly oneRollBand: { readonly lo: number; readonly hi: number } | null;
  readonly dropbacks: number;
}

/**
 * `--look-target` (plan §9; AM-20 `target`): M7 on H0's streams, the value that puts the EARLY share of
 * FRONT and SIDE threats nearest 0.90, ties to the lower, for the looks (AM-4's `m7LooksTarget`) and for
 * J10's one roll (`m7Target`), on the generated league's seed set 1 (one value serves both leagues),
 * with flat's and set 2's values and the band of targets that keep the share in 0.85 to 0.95 beside.
 * Gated by the lift only (ruling 2026-12-16, `step7MeasureRefusal`); J10's target is read off the same H0 streams; it writes only `out`.
 */
export function runLookTarget(opts: Step7MeasureOptions): Readonly<Record<string, unknown>> {
  const refusal = step7MeasureRefusal("--look-target", opts.petitionsOut, "digest" in opts ? opts.digest ?? null : POCKET_1_S7_DIGEST);
  if (refusal !== undefined) throw new Error(refusal);
  const pre = preflightStep7Measure(opts.filedPath, opts.amendmentsPath);
  const h0 = opts.h0 ?? (buildStep6Arms(pre.step6Answers).get("H0") as Step6Arm);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const result: Record<string, unknown> = {};
  for (const s of sets) {
    const looks: Record<League, M7LooksFold> = { flat: emptyM7LooksFold(), gen: emptyM7LooksFold() };
    const one: Record<League, M7Fold> = { flat: emptyM7Fold(), gen: emptyM7Fold() };
    (opts.playStep4 ?? playStep4Arm)("H0", s, opts.env, {
      amendments: pre.digest,
      label: "pocket step 7 look target",
      ...(opts.log === undefined ? {} : { log: opts.log }),
      folds: step6FoldsOf("H0", h0),
      arm: { arm: h0 },
      visit: (league, o, snapshot, tunables) => {
        foldM7LooksGame(looks[league], o.events, snapshot, tunables);
        foldM7Game(one[league], o.events, snapshot);
      },
    });
    const read = (l: League): LookTargetReading => {
      const a = m7LooksTarget(looks[l]);
      const b = m7Target(one[l]);
      return { lookTarget: a.target, lookEarly: a.early, lookBand: a.band ?? null, oneRollTarget: b.target, oneRollEarly: b.early, oneRollBand: b.band ?? null, dropbacks: looks[l].dropbacks };
    };
    result[`set${String(s)}`] = { flat: read("flat"), gen: read("gen") };
  }
  const out = { format: "adr-089-step7-look-target/v1", rule: "the value that puts the EARLY share of FRONT and SIDE threats nearest 0.90, threat-weighted, ties to the lower; one value serves both leagues, set on gen seed set 1 (AM-20 target)", clock: STEP7_CLOCK_LABEL, graded: "gen set 1", readings: result };
  writeAtomic(opts.out, jsonText(sanitize(out)));
  return out;
}

/**
 * `--hemmed-share` (plan §9): H0's hemmed-in ticks (a clean expiry with his escape spent, where no throw
 * to a man at the expiry bar comes first) with no route at its break, by `throwawayLegalAt`: the share
 * AM-21's grounding call reads before AM-21 is filed. Gated as `--look-target` is; it writes only `out`.
 */
export function runHemmedShare(opts: Step7MeasureOptions): Readonly<Record<string, unknown>> {
  const refusal = step7MeasureRefusal("--hemmed-share", opts.petitionsOut, "digest" in opts ? opts.digest ?? null : POCKET_1_S7_DIGEST);
  if (refusal !== undefined) throw new Error(refusal);
  const pre = preflightStep7Measure(opts.filedPath, opts.amendmentsPath);
  const h0 = opts.h0 ?? (buildStep6Arms(pre.step6Answers).get("H0") as Step6Arm);
  const sets: readonly SeedSet[] = opts.seedSet === undefined ? SEED_SETS : [opts.seedSet];
  const result: Record<string, unknown> = {};
  for (const s of sets) {
    const fold: Record<League, HemmedShareFold> = { flat: emptyHemmedShareFold(), gen: emptyHemmedShareFold() };
    (opts.playStep4 ?? playStep4Arm)("H0", s, opts.env, {
      amendments: pre.digest,
      label: "pocket step 7 hemmed share",
      ...(opts.log === undefined ? {} : { log: opts.log }),
      folds: step6FoldsOf("H0", h0),
      arm: { arm: h0 },
      visit: (league, o, snapshot, tunables) => foldHemmedShareGame(fold[league], o.events, tunables, snapshot),
    });
    result[`set${String(s)}`] = { flat: hemmedShareSummary(fold.flat), gen: hemmedShareSummary(fold.gen) };
  }
  const out = { format: "adr-089-step7-hemmed-share/v1", clock: STEP7_CLOCK_LABEL, readings: result };
  writeAtomic(opts.out, jsonText(sanitize(out)));
  return out;
}

// --- the command ---------------------------------------------------------------------------------------------------------------------

/** The `--report` and `--out` that would write over committed records: every closed step's, the filing, the amendments file, and step 7's own once final. */
export function closedStep7Writes(args: Pick<Step7Args, "report" | "out">, cwd: string, pkgRoot: string = PKG_ROOT, final: boolean = STEP7_RECORDS_FINAL): readonly string[] {
  const own = new Set([FILED_PATH, AMENDMENTS_PATH, ...(final ? STEP7_RECORDS : [])].map((r) => realOf(join(pkgRoot, r))));
  const mine = (["report", "out"] as const).flatMap((flag) => {
    const value = args[flag];
    return value !== undefined && own.has(realOf(resolve(cwd, value))) ? [`--${flag} ${value}`] : [];
  });
  return [...new Set([...closedStep6Writes(args, cwd, pkgRoot), ...mine])];
}

/**
 * `pocket --step 7`. The two measuring flags are checked first and refuse before the lift (`step7MeasureRefusal`); then the gate, refusing
 * before anything plays by a refusal naming every condition it waits for (in this build it is shut);
 * then the writes over committed records and the preflight; then R-1 (`--digests`) or the arms.
 * `gate` is a test's seam (default: this build's state).
 */
export async function step7Command(args: Step7Args, log: (line: string) => void, gate: Step7GateState = step7GateState()): Promise<void> {
  if (args.lookTarget === true || args.hemmedShare === true) {
    // Ruling 2026-12-16: gated by the lift only, never by FL3's gate (`step7GateRefusal`).
    const flag = args.lookTarget === true ? "--look-target" : "--hemmed-share";
    const refused = step7MeasureRefusal(flag);
    if (refused !== undefined) throw new Error(refused);
    log(`ADR-089 step 7: ${flag}: the lift is in; measuring H0`);
    const closedM = closedStep7Writes(args, process.cwd());
    if (closedM.length > 0) throw new Error(`ADR-089 step 7: ${closedM.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
    const filedM = join(PKG_ROOT, FILED_PATH);
    const amendM = join(PKG_ROOT, AMENDMENTS_PATH);
    const fullM = step1Env(resolve(PKG_ROOT, "..", ".."), filedM);
    const envM: Step1Env = { fingerprint: fullM.fingerprint, commit: fullM.commit, dirty: fullM.dirty, node: fullM.node };
    log(`pocket step 7: fingerprint ${envM.fingerprint}; commit ${envM.commit}${envM.dirty ? ` (dirty: ${fullM.reason ?? "?"})` : ""}; node ${envM.node}`);
    const o = { filedPath: filedM, amendmentsPath: amendM, env: envM, out: args.out!, log, ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }) };
    if (args.lookTarget === true) runLookTarget(o);
    else runHemmedShare(o);
    log(`pocket step 7: wrote the measurement to ${args.out!}`);
    return;
  }
  const refusal = step7GateRefusal(gate);
  if (refusal !== undefined) throw new Error(refusal);
  log(`ADR-089 step 7: ${args.digests === true ? "--digests" : "the arms"}: the gate is open`);
  const closed = closedStep7Writes(args, process.cwd());
  if (closed.length > 0) throw new Error(`ADR-089 step 7: ${closed.join(" and ")} would write over committed records, which are never edited. Write elsewhere`);
  const filedPath = join(PKG_ROOT, FILED_PATH);
  const amendmentsPath = join(PKG_ROOT, AMENDMENTS_PATH);
  preflightStep7(filedPath, amendmentsPath);
  const full = step1Env(resolve(PKG_ROOT, "..", ".."), filedPath);
  const env: Step1Env = { fingerprint: full.fingerprint, commit: full.commit, dirty: full.dirty, node: full.node };
  log(`pocket step 7: fingerprint ${env.fingerprint}; commit ${env.commit}${env.dirty ? ` (dirty: ${full.reason ?? "?"})` : ""}; node ${env.node}`);
  if (args.digests === true) {
    writeAtomic(args.out!, jsonText(runStep7Digests({ filedPath, amendmentsPath, node: process.version, log, gate })));
    log(`pocket step 7: wrote the digests to ${args.out!}`);
    return;
  }
  const result = runStep7({
    ...(args.arms === undefined ? {} : { arms: args.arms }),
    ...(args.shard === undefined ? {} : { shard: args.shard }),
    ...(args.seedSet === undefined ? {} : { seedSet: args.seedSet }),
    ...(args.report === undefined ? {} : { report: args.report }),
    ...(args.out === undefined ? {} : { out: args.out }),
    cacheParent: args.cache ?? join(PKG_ROOT, "data-cache", "pocket-step7"),
    filedPath,
    amendmentsPath,
    env,
    log,
    committedDir: join(PKG_ROOT, "reports"),
    gate,
  });
  if (result.graded && result.grade !== undefined) process.stdout.write(`${step7SummaryLines(result.grade.sections).join("\n")}\n`);
}
