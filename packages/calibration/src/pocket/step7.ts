/**
 * `pnpm --filter @ff/calibration pocket -- --step 7 [--shard i/3] --report reports/adr-089-step7.md --out reports/adr-089-step7.json`
 * `pnpm --filter @ff/calibration pocket -- --step 7 --digests --out <file>`
 *
 * ADR-089 STEP 7: THE GATE (step-7 plan §10.3; K0, plan §3.1 item 1). Step 7's harness (plan §3.2,
 * K2) is not in this build, so `--step 7` plays nothing: the gate refuses first, by a refusal that
 * names every condition it still waits for, and were it open, `STEP7_HARNESS_REFUSAL` would refuse
 * next. The gate opens only when all of these hold, numbered as the plan numbers them:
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
 *  5. every step-7 petition an arm reads is in contracts (P13, P14, P15 and P21, the first half's; P22
 *     and P24, the second's; and P23 when AM-21's grounding is CALL; `step7PetitionsOut`), and the
 *     step-7 bundle's answer leaves (`guessTick`, `boxRating`, `grounding`) equal AM-21's answers;
 *  6. `pocket-1.s7` is recorded (`POCKET_1_S7_DIGEST`).
 * Items 1 and 3 hold: step 6's records are final with no fault and no breach, and P19 with its A2
 * landed before K0. Item 2 waits until FL1 files AM-15 (the Go on, the known misses). Item 4 waits
 * until AM-16 to AM-21 are filed (FL1 to FL3) and `STEP7_AMENDMENTS_PIN`, null until FL3, pins the
 * view; no step-7 petition is in contracts, and the step-7 bundle (`step7Bundle`, K1) is refused before
 * it is built while the look target is unmeasured (`POCKET_1_S7_LOOK_TARGET`), so item 5 waits; and
 * `pocket-1.s7` is not recorded, so item 6 waits. The gate reads the package and plays nothing: no
 * cache is made, no record is written and no clock is read.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ATTRIBUTE_REGISTRY_V1, attrId, getAttr } from "@ff/contracts";
import { canonicalise } from "../harness/digest.js";
import { readStandInFile } from "../season/standInLeague.js";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, guardFor, loadAmendments, type AmendmentsFile } from "./amendments.js";
import { FILED_PATH } from "./bands.js";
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
  POCKET_1_S7_DIGEST,
  TACKLE_BOX_ANSWERS,
  recordedStep7Targets,
  step7DesignBlocks,
  type FeelOptions,
  type Step7Targets,
} from "./rules.js";
import { STEP6_MEASURES_FORMAT } from "./s6Grade.js";
import { AFTER_OWNER_FORM, openFiling, type Step7Args } from "./step0.js";
import { STEP6_RECORDS, STEP6_RECORDS_FINAL } from "./step6.js";

const PKG_ROOT = fileURLToPath(new URL("../..", import.meta.url));

/**
 * The step-7 view of the amendments file, pinned when AM-20 and AM-21, step 7's readings, are filed
 * (FL3; step-7 plan §3.1 item 4, §4.2). Null until then, and the gate refuses while it is null. Unlike
 * `STEP6_AMENDMENTS_PIN`, it never equals the whole file for long: entries filed before 5b (which plays
 * after step 7) are outside step 7's view.
 */
export const STEP7_AMENDMENTS_PIN: string | null = null;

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
 * (CHOSEN, shown) with `AS_FILED` the other option (step-7 `filing.md` §7.2).
 */
export const STEP7_FIRST_HALF_ANSWERS = Object.freeze({
  neverRises: Object.freeze(["TWO_SE", "AS_FILED"] as const),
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
 * Whether each step-7 petition is in contracts in this build, by calibration's restated flags
 * (`P13_IN_CONTRACTS` to `P15_IN_CONTRACTS`, `P21_IN_CONTRACTS` and `P22_IN_CONTRACTS` to
 * `P24_IN_CONTRACTS` in `rules.ts`, K1's): every one false in this build, each until its petition's
 * lift. `engineRulesS6.test.ts` ties P21 to the engine's by reading its source (step 6's tie);
 * `engineRulesS7.test.ts` ties the step-7 flags by behavior through the barrel and reads no engine
 * source. `petitions` is a test's own set.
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

/** The step-7 petitions not yet in contracts, given AM-21's grounding answer when there is one, in `STEP7_PETITIONS`' order with P23 last. */
export function step7PetitionsOut(grounding?: unknown, petitions: Step7Petitions = {}): readonly Step7Petition[] {
  const under = step7PetitionsUnder(petitions);
  const needed: readonly Step7Petition[] = [...STEP7_PETITIONS, ...(grounding === "CALL" ? [STEP7_CALL_PETITION] : [])];
  return needed.filter((name) => !under[name]);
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
  /** The step-7 petitions not yet in contracts (`step7PetitionsOut`). */
  readonly petitionsOut: readonly string[];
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
  // 5. The step-7 petitions in contracts, and the bundle's answer leaves equal to AM-21's answers.
  if (st.petitionsOut.length > 0) waits.push(`(5) ${st.petitionsOut.join(", ")} in contracts (each after the owner's typed yes and contracts-guardian's review, then the lift)`);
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

/** The refusal once the gate is open: this build has no step-7 harness (K2). */
export const STEP7_HARNESS_REFUSAL = "ADR-089 step 7: the gate is open, but this build has no step-7 harness (plan §3.2, K2): nothing has played and no cache was made";

/**
 * `--step 7`: the gate, and in this build nothing else. It refuses with every condition it waits for;
 * were it open, it would say so and refuse with `STEP7_HARNESS_REFUSAL`, since K2 builds the harness.
 * `gate` is a test's own state (default: this build's, read from the package).
 */
export async function step7Command(args: Step7Args, log: (line: string) => void, gate: Step7GateState = step7GateState()): Promise<void> {
  const refusal = step7GateRefusal(gate);
  if (refusal !== undefined) throw new Error(refusal);
  log(`ADR-089 step 7: ${args.digests === true ? "--digests" : "the arms"}: the gate is open`);
  throw new Error(STEP7_HARNESS_REFUSAL);
}
