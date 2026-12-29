/**
 * THE NAMED AMENDMENTS OF THE STEP-0 FILING, `adr-089-amendments/v1` (ADR-089 Appendix E's header,
 * ADR-089:2022: "Amendments go in `reports/adr-089-amendments.filed.json`, never in the step-0
 * file"; `filed.ts:16`; step 0's plan §8.1; AM-1, Appendix F, F.11; step-2 plan §4.6, §6 K3; AM-2,
 * Appendix G, G.8; step-3 plan §4.1, §4.2, §4.3; AM-3, G.9; AM-4, G.10; AM-5, G.11).
 *
 * The step-0 filing is append-only and pinned (`STEP0_FILED_DIGEST`, `fnv1a:9a1c90e9`) for ever, so a
 * filed clause is amended by a named entry here, never by an edit there. Each entry carries what it
 * supersedes and what it leaves untouched (clause ids of the step-0 file), the step it is filed
 * before, the design lines it reads, its human record, its reason, the owner's word where one is
 * needed (`null` when the amended rule is an Orchestrator default, §15.3, which is shown, not asked)
 * and its rule. AM-1 is the first entry: the interception guard from step 2 (`guard.mix` and
 * `guard.byClass`), with an explicit base map per step (`rule.bases`). AM-2, filed before step 3
 * (Appendix G, G.8), supersedes `s3.part1.m8` and `s3.part1.monotone` and files the late block's
 * dials and step 3's readings; it carries no guard rule. AM-3, filed before step 3 (G.9), is step 3's
 * guard base map: AM-1's rule word for word but for `bases` (C1 on B3, C2 on B6, C11 on B3). AM-4,
 * filed before step 3 (G.10), is the owner's sight ruling as the Orchestrator reads it (looks, built at
 * step 7): it supersedes `s7.earlyShare` and carries no guard rule, so no step before 7 reads its rule.
 * AM-5, filed before step 3 (G.11), changes AM-2's shape-L toucher die to one per pair
 * (`rule.amends`); it supersedes no clause and carries no guard rule.
 *
 * **The pin.** `AMENDMENTS_DIGEST` is `stableDigest` of the parsed file (as `filedDigest` is of the
 * step-0 file), a literal here. The harness refuses a file that does not equal it, so a changed
 * file is refused unless the pin changes with it, and the pin, being in `src`, moves the arm cache's
 * source fingerprint (step-2 plan §4.6, C2-F20). `adr089Amendments.test.ts` also pins each entry's
 * own digest, so editing a filed entry fails while appending one adds a pin.
 *
 * **A step's view** (step-3 plan §4.3, critique 2 B2). Appending an entry moves the whole file's
 * pin, but a step already played was graded under the entries filed before it. So a step's harness
 * may read the file at its step (`amendmentsAtStep`: the entries whose `filedBeforeStep` is that step
 * or an earlier one, every other key as filed) and pin that view's digest instead: step 2's harness
 * pins `STEP2_AMENDMENTS_DIGEST` (AM-1 alone), so its committed records keep grading after AM-2 and
 * every later entry is filed. The whole file is still loaded and validated first.
 *
 * **The played order** (ADR-089 step 6, plan §3.1 item 1; AM-11). "Earlier" and "later" in this file
 * mean the order the steps play in, `ADR_089_PLAYED_ORDER`, not the order of the ids: after the
 * owner's Wait (2026-11-26 21:56:54Z) step 5b plays after step 7 and before step 8a, and every other
 * step keeps its place. Every lookup of a step's place reads it (`playedIndexOf`): a step's view, the
 * steps an entry reads at, the step a `rule.amends` target is filed before, and a class view's first
 * step. Steps 0 to 5a and 8a to 11 sit at the same place in both orders, so no view of a step already
 * played moves; an entry filed before step 6 reads at 5b, and 5b's view holds it.
 *
 * **What `validateAmendments` refuses** (AM-1 §3.4 item 3): a format other than this one; a `filing`
 * other than `STEP0_FILED_DIGEST`; ids that do not run AM-1, AM-2, ... in order; a `supersedes` or
 * `untouched` id that is not a clause of the step-0 file (or one named in both lists); a superseded
 * clause whose step is `acceptance` (§6.10: an acceptance falsifier is tightened, never widened);
 * an `adrLines` or `cites` entry that is not a line of the design as C0 landed it (1 to
 * `ADR_089_LINES`); a `filedBeforeStep` or `steps` entry that is not a step of ADR-089; and an arm
 * of a base map that is not an arm of this build. An entry that supersedes a guard clause must also
 * carry a guard rule `guardRuleOf` reads (the statistic, the lines and the base maps). A guard rule's
 * optional fields (AM-8, filed before step 5a) are checked when present: `classView` (step 5's class
 * view, "S5", never mapping a step before 5a), `freshBases` (bases no earlier record holds, each a base
 * in the rule's maps), `skipEqualDials` (a boolean) and `reportedSplits` (`GUARD_REPORTED_SPLITS`'
 * classes and splits only); absent, the rule reads as AM-1's. So is `replayExceptions` (ADR-089 step
 * 6, plan §3.1 item 4, §7.2): the replays the rule does not hold to their records, each naming a base
 * arm the rule replays, a league, a seed set, the record that explains it and how it is read instead.
 *
 * **One entry's change to another's rule text** (`rule.amends`; AM-5, ADR-089 Appendix G, G.11). A
 * filed entry is never edited, so a later entry that changes words in an earlier one's rule says so in
 * `rule.amends`: items `{ entry, path, was, becomes }`, each naming an earlier entry, a path to a
 * string under its `rule` ("rule.lateBlock.shapeL"), the words it had and the words it now has.
 * `validateAmendments` refuses an item that names no earlier entry, an entry filed before a later step
 * than its own (a step's view would hold the item without the text it changes), an entry that carries
 * a guard rule (`guardRuleOf` reads a guard rule as filed, so a guard changes only by a new guard entry,
 * as AM-3 did), a path that is not such a string, a `was` not found exactly once in that text as the
 * items before it left it, or a `becomes` equal to its `was`. `amendedRuleText` reads the text with
 * every item applied in filing order; read a step's view first to get the text as that step reads it.
 */
import { readFileSync } from "node:fs";
import { stableDigest } from "../harness/digest.js";
import { isAnyArmId, type ArmId } from "./arms.js";
import type { ThrowClass } from "./constructs.js";
import type { SeedSet } from "./corpus.js";
import { ADR_089_LINES, STEP0_FILED_DIGEST, type FiledFile, type JsonValue } from "./filed.js";
import { THROW_CLASS_VIEWS, type ThrowClassView } from "./throwClass.js";

export const AMENDMENTS_FORMAT = "adr-089-amendments/v1";

/** The file, relative to the package (as `FILED_PATH` is). */
export const AMENDMENTS_PATH = "reports/adr-089-amendments.filed.json";

/**
 * The committed amendments file's digest (`amendmentsDigest`, a `stableDigest` of the parsed file):
 * AM-1 as filed by the Orchestrator (commit `b65ab25`, shown to the owner at `200b18b`), then AM-2,
 * filed before step 3 (ADR-089 Appendix G, G.8), then AM-3, step 3's guard base map (G.9), then AM-4,
 * sight by looks (G.10), then AM-5, shape L's toucher die (G.11), then AM-6, the guard at step 4
 * (Appendix H, H.8), and AM-7, step 4's readings (H.9), then AM-8, the guard at step 5 (Appendix I,
 * I.10), AM-9, step 5a's readings (I.11), and AM-10, step 5b's readings (I.12), all three filed before
 * step 5a, then AM-11, the played order after the owner's Wait (Appendix J, J.9), and AM-12, the
 * guard at step 6 (J.10), both filed before step 6, then AM-13, step 6's readings with the owner's
 * three answers (J.11), filed before step 6's first arm, then AM-14, step 6's mirror check (M5-P, a
 * paired noise rule that supersedes `s6.mirror`'s reading of O10; Appendix K, K.10), filed before
 * step 6 after its first arms failed O10's rule, then AM-15, step 7's first entry (the owner's Go on,
 * step 6's eight graded misses recorded as known, and the step-7 gate; K.11), AM-16, the guard at
 * step 7 (K.12), and AM-17, step 7's mirror check (M5-P on the slide's cells, superseding
 * `s7.mirror`'s reading of O10; K.13), all three filed before step 7's first arm, then AM-18, the
 * relocated 5b's readings (the new count, read as Plus contact while the owner's Q1 card is open, and
 * the items AM-11 left to the entry that relocates 5b; K.14), and AM-19, the guard at the relocated
 * 5b (AM-8's two pairs restated, and three of step 7's second grading's; K.15), both filed before
 * step 7's first arm once the build carried step 7's count, then AM-20, step 7's readings for the
 * first half (the owner's typed yes for the first half's edits; K.16), and AM-21, the second half (the
 * owner's two answers and typed yes for the second half's edits; K.17), both filed before step 7's
 * first arm (FL3). A reader of the whole file refuses any
 * other file. Step 2's harness reads the file as it stood at step 2 instead
 * (`STEP2_AMENDMENTS_DIGEST`), step 4's as it stood at step 4 (`STEP4_AMENDMENTS_PIN`,
 * `fnv1a:e0c05cf0`, which AM-8 onward leave where it is), step 5a's as it stood at 5a
 * (`STEP5A_AMENDMENTS_PIN`, `fnv1a:3f9478eb`, which AM-11 onward leave where it is), and step 6's as
 * it stood at step 6 (`STEP6_AMENDMENTS_PIN`, `fnv1a:81f0dee9`, AM-1 to AM-14, which AM-15 onward
 * leave where it is); step 7's view is AM-1 to AM-21 (`STEP7_AMENDMENTS_PIN`, `fnv1a:a5112c3f`, set
 * when step 7's readings were filed; AM-22 is filed before 5b and leaves it where it is), and 5b's view,
 * which plays after step 7, is the whole file, AM-1 to AM-22 (`STEP5B_AMENDMENTS_PIN`). AM-14 moved the whole file, step 6's view and 5b's from
 * `fnv1a:9b4af812` to `fnv1a:81f0dee9` (AM-14 as re-filed before step 6 re-plays, after the
 * independent checks that its record, K.10, names), AM-15 to AM-17 moved the whole file and 5b's
 * view from `fnv1a:81f0dee9` to `fnv1a:d4b6ff39`, AM-18 and AM-19 moved them from
 * `fnv1a:d4b6ff39` to `fnv1a:b20024b5`, and AM-20 and AM-21 moved them, with step 7's view, from
 * `fnv1a:b20024b5` to `fnv1a:a5112c3f`, and AM-22 (the relocated 5b's build and gate, filed before 5b)
 * moved the whole file and 5b's view, with every step played after 5b, from `fnv1a:a5112c3f` to `fnv1a:2f3c17d2`; AM-22's Q1 reading was then revised in place, before 5b's first arm and with no run having read it
 * (the owner's ruling of 2026-12-18T12:40:33Z set the first ruling aside; the entry keeps the history), which moved the whole file and 5b's view
 * from `fnv1a:2f3c17d2` to `fnv1a:7e245221` and AM-22's own pin from `fnv1a:5a4de722` to `fnv1a:6e192f6b`. The quoted card words of AM-22 were then
 * set right, to the cards' words exactly as the owner saw them (ADR-089, again before 5b's first arm and with no run having read it), and the alarm
 * shares added to Q1's history: the whole file and 5b's view moved from `fnv1a:7e245221` to `fnv1a:36801a39` and AM-22's pin from `fnv1a:6e192f6b` to `fnv1a:1e961ddb`.
 * AM-23 (the distance build's re-play of shape L: its arms, two fits, pick and readers; Appendix M, M.5 to M.8), filed before 5b's distance pass
 * and before any of its arms, moved the whole file and 5b's view from `fnv1a:36801a39` to `fnv1a:53a43313` (AM-1 to AM-23), as AM-22 had
 * moved them; step 7's view stays. The first pass's own stamp stays `fnv1a:36801a39` (`STEP5B_FIRST_PASS_AMENDMENTS_PIN`, AM-1 to AM-22):
 * its records are final and never re-stamped.
 * AM-24 (the distance build's one more tuning round: Appendix M, M.10), filed before 5b and before any of the round's arms, moved the whole
 * file and 5b's view from `fnv1a:53a43313` to `fnv1a:c671c14b` (AM-1 to AM-24). AM-23's distance pass keeps its own stamp, `fnv1a:53a43313`
 * (`DISTANCE_AMENDMENTS_PIN`), reading the view cut after AM-23 (`amendmentsThrough`).
 * AM-25 (the second grading at T6: Appendix M, M.12), filed before 5b and before any arm of that grading, moved the whole file and 5b's view
 * from `fnv1a:c671c14b` to `fnv1a:2009c737` (AM-1 to AM-25). AM-24's tune round keeps its own stamp, `fnv1a:c671c14b`
 * (`TUNE_AMENDMENTS_PIN`), reading the view cut after AM-24.
 * AM-25 revised in place for M.12's R34 (H7W to H12W on F0), before any second-pass arm, moved the whole file and 5b's view from
 * `fnv1a:2009c737` to `fnv1a:16147f9c` and AM-25's pin from `fnv1a:2138c027` to `fnv1a:7521a17e`. R-1 at the selection commit was run at
 * `fnv1a:2009c737`; its folds are of F0, H0W and JFW, which the revision does not move.
 * AM-26 (the second grading's fixes after its faulted run: Appendix M, M.13), filed before 5b and before the re-play, moved the whole file
 * and 5b's view from `fnv1a:16147f9c` to `fnv1a:d717bedb` (AM-1 to AM-26).
 * AM-27 (the quarterback's judgment: ADR-089 M.17, R45 to R51), filed before step 8a and before any of its arms, moved the whole file and
 * the views from 8a on from `fnv1a:d717bedb` to `fnv1a:0d711e0f` (AM-1 to AM-27); 5b's view and pin stay `fnv1a:d717bedb`.
 * AM-28 (step 8a: ADR-089 M.20, R58 to R63), filed before step 8a's first arm, moved the whole file and the views from 8a on from
 * `fnv1a:0d711e0f` to `fnv1a:7d18775c` (AM-1 to AM-28); the judgment's view, cut after AM-27, stays `fnv1a:0d711e0f`.
 * AM-29 (step 8b: ADR-089 M.22 and M.23, R66 to R71), filed before step 8b's first arm, moved the whole file and the views from 8b on from
 * `fnv1a:7d18775c` to `fnv1a:44d28316` (AM-1 to AM-29); step 8a's view, cut after AM-28, stays `fnv1a:7d18775c`.
 * AM-30 (step 9: ADR-089 M.26, R75 to R81), filed before step 9's first arm, moved the whole file and the views from 9 on from
 * `fnv1a:44d28316` to `fnv1a:2d04b529` (AM-1 to AM-30); step 8b's view, cut after AM-29, stays `fnv1a:44d28316`.
 * AM-31 (the throwing-window step: ADR-089 M.29, R84 to R89), filed before the step's first arm, moved the whole file and the
 * views from 10 on from `fnv1a:2d04b529` to `fnv1a:d97a768e` (AM-1 to AM-31). The window step has no id of its own, so the
 * entry is filed before step 10; step 9's view, cut after AM-30, stays `fnv1a:2d04b529`.
 * AM-32 (the passer's timing step: ADR-089 M.34, R97 to R104), filed before the step's fit or any of its arms, moved the whole
 * file and the views from 10 on from `fnv1a:d97a768e` to `fnv1a:b3e49079` (AM-1 to AM-32). Like the window step it has no id
 * of its own, so it is filed before step 10; the window step's view, cut after AM-31, stays `fnv1a:d97a768e`.
 * AM-33 (the timing step's second pass, the narrowed hurry: ADR-089 M.37, R109 to R115), filed before any arm of that pass,
 * moved the whole file and the views from 10 on from `fnv1a:b3e49079` to `fnv1a:d0024087` (AM-1 to AM-33); the first pass's
 * view, cut after AM-32, stays `fnv1a:b3e49079`, so its fit record and records stand.
 * AM-34 (the sack fix: ADR-089 M.42, R124 to R135), filed before any arm of the step is played for its grade, moved the whole
 * file and the views from 10 on from `fnv1a:d0024087` to `fnv1a:9585e44f` (AM-1 to AM-34); the second pass's view, cut after
 * AM-33, stays `fnv1a:d0024087`.
 */
export const AMENDMENTS_DIGEST = "fnv1a:9585e44f";

/**
 * The file's step-2 view (`amendmentsDigestAtStep(file, "2")`): its entries cut to those filed before
 * step 2 or an earlier step, which is AM-1 alone. It is the digest the whole file had when step 2's
 * arms ran, so every step-2 record stamps it (`amendments`) and step 2's harness pins it; an entry
 * filed before a later step (AM-2 on) leaves it where it is, so step 2's records keep grading
 * (step-3 plan §4.3, critique 2 B2).
 */
export const STEP2_AMENDMENTS_DIGEST = "fnv1a:d5f9de6d";

/**
 * The file's step-3 view (`amendmentsDigestAtStep(file, "3")`): AM-1 to AM-5, the entries filed before
 * step 3 or an earlier step, pinned once AM-5, the last entry filed before step 3's arms run, was filed
 * (ADR-089 Appendix G, G.9 item 8 and G.11). Every step-3 record stamps it. An entry filed before a
 * later step leaves it where it is; an edit to one of its entries, or an entry filed before step 3
 * after this, moves it and fails the test that pins it (`adr089Amendments.test.ts`).
 */
export const STEP3_AMENDMENTS_DIGEST = "fnv1a:517bb9fe";

/** ADR-089's steps (§6's table), the ids a `filedBeforeStep`, a `steps` entry or a base map's key may name. */
export const ADR_089_STEP_IDS = ["0", "1", "2", "3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10", "11"] as const;
export type AdrStepId = (typeof ADR_089_STEP_IDS)[number];

export const isAdrStepId = (v: unknown): v is AdrStepId => typeof v === "string" && (ADR_089_STEP_IDS as readonly string[]).includes(v);

/**
 * The order ADR-089's steps play in (ADR-089 step 6, plan §3.1 item 1; AM-11 `rule.playedOrder`): the
 * owner's Wait of 2026-11-26 21:56:54Z holds 5b until step 7 builds the new count, so 5b plays after
 * step 7 and before step 8a. The ids do not change (`ADR_089_STEP_IDS`, §6's table), and every other
 * step keeps its place, so steps 0 to 5a and 8a to 11 have the same index in both lists. Every lookup
 * of a step's place in this file reads this order (`playedIndexOf`).
 */
export const ADR_089_PLAYED_ORDER = ["0", "1", "2", "3", "4", "5a", "6", "7", "5b", "8a", "8b", "9", "10", "11"] as const satisfies readonly AdrStepId[];

/** A step's place in the played order (`ADR_089_PLAYED_ORDER`): what "before" and "after" a step mean in this file. */
export function playedIndexOf(step: AdrStepId): number {
  return (ADR_089_PLAYED_ORDER as readonly AdrStepId[]).indexOf(step);
}

/** The guard clauses a guard rule supersedes (§8's D9 and D28). */
export const GUARD_CLAUSE_IDS = ["guard.mix", "guard.byClass"] as const;

/** One step's guard base map: graded arm to the arm it is read against (AM-1 §4.3). */
export type BaseMap = Readonly<Record<string, ArmId>>;

export interface AmendmentEntry {
  /** AM-1, AM-2, ... in filing order. */
  readonly id: string;
  readonly name: string;
  readonly filedBeforeStep: AdrStepId;
  /** The steps the entry reads at. */
  readonly steps: readonly AdrStepId[];
  /** Step-0 clause ids this entry supersedes at its steps. */
  readonly supersedes: readonly string[];
  /** Step-0 clause ids it names as untouched. */
  readonly untouched: readonly string[];
  /** The Orchestrator defaults it amends (§15.3), when it amends any. */
  readonly defaults: readonly string[];
  /** The design lines it amends, and the ones it cites (C0's lines, 1 to ADR_089_LINES). */
  readonly adrLines: readonly number[];
  readonly cites: readonly number[];
  /** Its human record ("ADR-089 Appendix F, F.11"). */
  readonly record: string;
  readonly reason: string;
  /** The owner's word, with its time, where one is needed; null when the entry is shown, not asked. */
  readonly ownersWord: null | { readonly ts: string; readonly [key: string]: JsonValue };
  readonly rule: { readonly [key: string]: JsonValue };
}

export interface AmendmentsFile {
  readonly format: typeof AMENDMENTS_FORMAT;
  /** The design the entries amend (its path in the repository). */
  readonly adr: string;
  /** The step-0 filing's digest the entries amend: `STEP0_FILED_DIGEST`. */
  readonly filing: string;
  readonly entries: readonly AmendmentEntry[];
}

export class AmendmentsValidationError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`not an ${AMENDMENTS_FORMAT} file:\n  - ${problems.join("\n  - ")}`);
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isString = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isAdrLine = (v: unknown): boolean => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= ADR_089_LINES;

const ENTRY_FIELDS = ["id", "name", "filedBeforeStep", "steps", "supersedes", "untouched", "defaults", "adrLines", "cites", "record", "reason", "ownersWord", "rule"] as const;

// --- one entry's change to another's rule text (`rule.amends`; AM-5, G.11) -------------------------------

/** One item of `rule.amends`: in entry `entry`'s text at `path`, `was` (found there once) becomes `becomes`. */
export interface TextAmendment {
  readonly entry: string;
  readonly path: string;
  readonly was: string;
  readonly becomes: string;
}

const AMEND_FIELDS = ["entry", "path", "was", "becomes"] as const;

/** The value at a dotted path ("rule.lateBlock.shapeL") inside `v`, through objects only; undefined when there is none. */
function valueAt(v: unknown, path: string): unknown {
  let at = v;
  for (const key of path.split(".")) {
    if (!isObject(at) || !(key in at)) return undefined;
    at = at[key];
  }
  return at;
}

/** Every problem with entry `i`'s `rule.amends`; `amended` carries each amended text forward, in filing order. */
function amendsProblems(v: unknown, entries: readonly unknown[], i: number, at: string, amended: Map<string, string>): string[] {
  if (!Array.isArray(v) || v.length === 0) return [`${at}: must be a non-empty array of { entry, path, was, becomes }`];
  const out: string[] = [];
  v.forEach((a: unknown, j: number) => {
    const here = `${at}.${String(j)}`;
    if (!isObject(a)) {
      out.push(`${here}: must be an object`);
      return;
    }
    for (const key of Object.keys(a)) if (!(AMEND_FIELDS as readonly string[]).includes(key)) out.push(`${here}.${key}: not a field of an amends item`);
    const missing = AMEND_FIELDS.filter((key) => !isString(a[key]));
    for (const key of missing) out.push(`${here}.${key}: must be a non-empty string`);
    if (missing.length > 0) return;
    const { entry, path, was, becomes } = a as unknown as TextAmendment;
    const target = entries.slice(0, i).find((e): e is Record<string, unknown> => isObject(e) && e["id"] === entry);
    if (target === undefined) {
      out.push(`${here}.entry: ${entry} is not an entry filed before this one; an entry amends only an earlier one`);
      return;
    }
    // A step's view holds an item only with the text it changes: the target is filed before the same step or an earlier one (in the played order).
    const own = entries[i] as Record<string, unknown>;
    const stepOf = (e: Record<string, unknown>): number => (isAdrStepId(e["filedBeforeStep"]) ? playedIndexOf(e["filedBeforeStep"]) : -1);
    if (stepOf(own) >= 0 && stepOf(target) > stepOf(own)) {
      out.push(`${here}.entry: ${entry} is filed before step ${String(target["filedBeforeStep"])}, a later step than this entry's ${String(own["filedBeforeStep"])}; an entry amends only one filed before the same step or an earlier one`);
      return;
    }
    // A guard rule is read as filed (`guardRuleOf`, `guardFor`), never through `amendedRuleText`.
    const sup = target["supersedes"];
    if (Array.isArray(sup) && sup.some((id) => (GUARD_CLAUSE_IDS as readonly unknown[]).includes(id))) {
      out.push(`${here}.entry: ${entry} carries a guard rule, which the harness reads as filed; a guard changes only by a new guard entry, as AM-3 did`);
      return;
    }
    const key = `${entry}#${path}`;
    const text = amended.get(key) ?? (path.startsWith("rule.") ? valueAt(target, path) : undefined);
    if (typeof text !== "string") {
      out.push(`${here}.path: ${path} is not a text under ${entry}'s rule`);
      return;
    }
    const n = text.split(was).length - 1;
    if (n !== 1) out.push(`${here}.was: found ${String(n)} times in ${entry}'s ${path} as amended so far, not once`);
    else if (becomes === was) out.push(`${here}.becomes: the same as was`);
    else amended.set(key, text.split(was).join(becomes));
  });
  return out;
}

/**
 * The text at `path` under entry `id`'s rule as the file amends it: the entry's own text, as filed and
 * pinned, with every later entry's `rule.amends` item naming that text applied in filing order. Throws
 * when `path` is not a text under the entry's rule.
 */
export function amendedRuleText(file: AmendmentsFile, id: string, path: string): string {
  const own = path.startsWith("rule.") ? valueAt(entryOf(file, id), path) : undefined;
  if (typeof own !== "string") throw new Error(`ADR-089: ${path} is not a text under ${id}'s rule`);
  let text = own;
  for (const e of file.entries) {
    const items = e.rule["amends"];
    if (!Array.isArray(items)) continue;
    for (const a of items as unknown as readonly TextAmendment[]) if (a.entry === id && a.path === path) text = text.split(a.was).join(a.becomes);
  }
  return text;
}

// --- the guard rule (AM-1 §4.3 to §4.5, §4.9) ------------------------------------------------------------

/**
 * The splits a guard rule may report for a class (`rule.reportedSplits`; reported, never graded): AM-1's
 * DESPERATION by the last status at or before the release (DIRTY, CLEAN), and AM-8's three at step 5
 * (`filing.md` §3): PROGRESSION and CLEAN_EXPIRY after a clean move or not, ON_THE_RUN after a clean
 * break-out or a pressured escape. A rule naming a class or a split outside this table is refused.
 */
export const GUARD_REPORTED_SPLITS: Readonly<Partial<Record<ThrowClass, readonly string[]>>> = Object.freeze({
  DESPERATION: Object.freeze(["DIRTY", "CLEAN"]),
  PROGRESSION: Object.freeze(["AFTER_CLEAN_MOVE", "OTHER"]),
  CLEAN_EXPIRY: Object.freeze(["AFTER_CLEAN_MOVE", "OTHER"]),
  ON_THE_RUN: Object.freeze(["CLEAN_BREAKOUT", "PRESSURED"]),
});

/** The first step a class view may read at: step 5's view (AM-8) never reads a step before 5a, whose re-grades keep `throwClassOf`. */
const CLASS_VIEW_FROM: Readonly<Record<ThrowClassView, AdrStepId>> = Object.freeze({ S5: "5a" });

/** The leagues a replay exception may name: the flat league and the generated one (every arm plays both). */
export const REPLAY_EXCEPTION_LEAGUES = ["flat", "gen"] as const;

/**
 * One replay a guard rule does not hold to its record (`rule.replayExceptions`; ADR-089 step 6, plan
 * §3.1 item 4, §7.2; AM-12): the base arm the rule replays (`replayMustEqualPreviousRecords`), on one
 * league and one seed set, the record that explains why that replay cannot equal its record (AM-12's
 * D1 on the generated league's seed set 2, dated history on trees with AB-L: ADR-089 Appendix I,
 * I.13) and how it is read instead (re-played, its move printed beside, never a fault).
 */
export interface ReplayException {
  readonly arm: ArmId;
  readonly league: (typeof REPLAY_EXCEPTION_LEAGUES)[number];
  readonly seedSet: SeedSet;
  readonly record: string;
  readonly how: string;
}

const REPLAY_EXCEPTION_FIELDS = ["arm", "league", "seedSet", "record", "how"] as const;

/** The guard rule an entry superseding `guard.mix` and `guard.byClass` carries, as the harness reads it. */
export interface GuardRule {
  /** Per step, the graded arms and their bases (AM-1 §4.3; `rule.bases`). */
  readonly bases: Readonly<Partial<Record<AdrStepId, BaseMap>>>;
  /** The binomial SE with the two arms read as independent (`guardNoise`). */
  readonly se: "binomialIndependent";
  /** Z = (z1 + z2) / sqrt 2 over the seed sets. */
  readonly statistic: "pooledZ";
  readonly seedSets: readonly [1, 2];
  /** The league-wide and class lines; a reading breaches when Z is above its line (strict). */
  readonly zLeague: number;
  readonly zClass: number;
  readonly breachIf: "greaterThan";
  /** The z a set scores when its SE is 0 (S4-13). */
  readonly zSetSE0: number;
  readonly classes: "GUARD_CLASSES";
  readonly dirtyPocket: "lastStatusAtOrBeforeRelease";
  /** The cumulative line (reported, never graded before step 10): design and pricing arms against these. */
  readonly cumulative: { readonly design: ArmId; readonly pricing: ArmId; readonly graded: false };
  /**
   * The class view both sides of every pair are read with (AM-8: "S5", `throwClassOfS5`). Absent:
   * `throwClassOf`, as steps 1 to 4 read (AM-1, AM-3, AM-6 carry none). Refused before step 5a.
   */
  readonly classView?: ThrowClassView;
  /**
   * Bases no earlier record holds, each played fresh (AM-8: E0, "played fresh and twice in separate
   * processes, identical stream digests required"): arm to how it is played. Each must be a base in
   * the rule's maps.
   */
  readonly freshBases?: Readonly<Record<string, string>>;
  /**
   * AM-8: a pair whose two arms have equal dials (their overlay digests, which leave the rules name
   * out) compares a build with itself and is skipped by rule; the report says so.
   */
  readonly skipEqualDials?: boolean;
  /** The splits reported beside a class (AM-1: DESPERATION's DIRTY and CLEAN; AM-8 adds three), never graded (`GUARD_REPORTED_SPLITS`). */
  readonly reportedSplits?: Readonly<Partial<Record<ThrowClass, readonly string[]>>>;
  /**
   * The replays the rule does not hold to their records (AM-12: D1 on gen seed set 2, Appendix I,
   * I.13), each a base in the rule's maps that is replayed, not played fresh. Absent: every replay
   * must equal its record, as AM-1 files. A replay named here is re-played and its move printed beside;
   * it is never a fault, and a pair whose base it is reads the re-played games on that set.
   */
  readonly replayExceptions?: readonly ReplayException[];
}

/** Every problem with an entry's guard rule; empty when `guardRuleOf` can read it. */
function guardRuleProblems(rule: Record<string, unknown>, at: string, steps: readonly unknown[]): string[] {
  const out: string[] = [];
  const want = (key: string, value: unknown): void => {
    if (JSON.stringify(rule[key]) !== JSON.stringify(value)) out.push(`${at}.${key}: must be ${JSON.stringify(value)} (got ${JSON.stringify(rule[key] ?? null)})`);
  };
  want("se", "binomialIndependent");
  want("statistic", "pooledZ");
  want("seedSets", [1, 2]);
  want("breachIf", "greaterThan");
  want("classes", "GUARD_CLASSES");
  want("dirtyPocket", "lastStatusAtOrBeforeRelease");
  for (const key of ["zLeague", "zClass", "zSetSE0"]) {
    const v = rule[key];
    if (typeof v !== "number" || !Number.isFinite(v)) out.push(`${at}.${key}: must be a finite number`);
  }
  const bases = rule["bases"];
  if (!isObject(bases) || Object.keys(bases).length === 0) out.push(`${at}.bases: must map at least one step to its arms' bases`);
  else {
    for (const [step, map] of Object.entries(bases)) {
      if (!isAdrStepId(step)) out.push(`${at}.bases.${step}: not a step of ADR-089`);
      else if (!steps.includes(step)) out.push(`${at}.bases.${step}: a base map for a step the entry does not read at`);
      if (!isObject(map) || Object.keys(map).length === 0) {
        out.push(`${at}.bases.${step}: must map each graded arm to its base`);
        continue;
      }
      for (const [arm, base] of Object.entries(map)) {
        if (!isAnyArmId(arm)) out.push(`${at}.bases.${step}.${arm}: not an arm of this build`);
        if (typeof base !== "string" || !isAnyArmId(base)) out.push(`${at}.bases.${step}.${arm}: its base ${JSON.stringify(base)} is not an arm of this build`);
        else if (base === arm) out.push(`${at}.bases.${step}.${arm}: an arm is not its own base`);
      }
    }
  }
  const cum = rule["cumulative"];
  if (!isObject(cum) || typeof cum["design"] !== "string" || !isAnyArmId(cum["design"]) || typeof cum["pricing"] !== "string" || !isAnyArmId(cum["pricing"]) || cum["graded"] !== false) {
    out.push(`${at}.cumulative: must name a design arm and a pricing arm of this build, with graded false`);
  }
  out.push(...guardRuleOptionalProblems(rule, at));
  return out;
}

/**
 * Every problem with a guard rule's optional fields (ADR-089 step 5, AM-8; `filing.md` §3.1): absent,
 * each leaves the rule as AM-1 reads it. `classView` is a view of `THROW_CLASS_VIEWS` and maps no step
 * before the view's first ("S5": 5a); `freshBases` maps arms that are bases in the rule's maps to how
 * each is played; `skipEqualDials` is a boolean; `reportedSplits` names only `GUARD_REPORTED_SPLITS`'
 * classes and splits, each list non-empty and without repeats. `replayExceptions` (ADR-089 step 6,
 * plan §3.1 item 4) is a non-empty list of `{ arm, league, seedSet, record, how }` on a rule whose
 * `replayMustEqualPreviousRecords` is true: each arm a base in the rule's maps that it replays (not a
 * fresh base), a league of `REPLAY_EXCEPTION_LEAGUES`, a seed set of the rule's, a non-empty record
 * and a non-empty reading, and no arm, league and set named twice.
 */
function guardRuleOptionalProblems(rule: Record<string, unknown>, at: string): string[] {
  const out: string[] = [];
  const bases = isObject(rule["bases"]) ? rule["bases"] : {};
  if ("classView" in rule) {
    const view = rule["classView"];
    if (typeof view !== "string" || !(THROW_CLASS_VIEWS as readonly string[]).includes(view)) out.push(`${at}.classView: must be one of ${THROW_CLASS_VIEWS.join(", ")} (got ${JSON.stringify(view ?? null)})`);
    else {
      const from = CLASS_VIEW_FROM[view as ThrowClassView];
      for (const step of Object.keys(bases)) {
        if (isAdrStepId(step) && playedIndexOf(step) < playedIndexOf(from)) {
          out.push(`${at}.classView: ${view} reads from step ${from}; the rule maps step ${step}, which keeps the classes it was graded with`);
        }
      }
    }
  }
  if ("freshBases" in rule) {
    const fresh = rule["freshBases"];
    const used = new Set(Object.values(bases).flatMap((m) => (isObject(m) ? Object.values(m) : [])));
    if (!isObject(fresh) || Object.keys(fresh).length === 0) out.push(`${at}.freshBases: must map at least one base arm to how it is played`);
    else {
      for (const [arm, how] of Object.entries(fresh)) {
        if (!isAnyArmId(arm)) out.push(`${at}.freshBases.${arm}: not an arm of this build`);
        else if (!used.has(arm)) out.push(`${at}.freshBases.${arm}: not a base in the rule's maps`);
        if (!isString(how)) out.push(`${at}.freshBases.${arm}: must say how it is played (a non-empty string)`);
      }
    }
  }
  if ("skipEqualDials" in rule && typeof rule["skipEqualDials"] !== "boolean") out.push(`${at}.skipEqualDials: must be true or false`);
  if ("reportedSplits" in rule) {
    const splits = rule["reportedSplits"];
    if (!isObject(splits) || Object.keys(splits).length === 0) out.push(`${at}.reportedSplits: must map at least one class to its splits`);
    else {
      for (const [cls, list] of Object.entries(splits)) {
        const known = GUARD_REPORTED_SPLITS[cls as ThrowClass];
        if (known === undefined) {
          out.push(`${at}.reportedSplits.${cls}: no split is read for this class (${Object.keys(GUARD_REPORTED_SPLITS).join(", ")})`);
          continue;
        }
        if (!Array.isArray(list) || list.length === 0 || !list.every((x) => typeof x === "string" && known.includes(x)) || new Set(list).size !== list.length) {
          out.push(`${at}.reportedSplits.${cls}: must list distinct splits of ${known.join(", ")}`);
        }
      }
    }
  }
  if ("replayExceptions" in rule) out.push(...replayExceptionsProblems(rule, bases, at));
  return out;
}

/** Every problem with a guard rule's `replayExceptions` (see `guardRuleOptionalProblems`). */
function replayExceptionsProblems(rule: Record<string, unknown>, bases: Record<string, unknown>, at: string): string[] {
  const out: string[] = [];
  const list = rule["replayExceptions"];
  if (!Array.isArray(list) || list.length === 0) return [`${at}.replayExceptions: must be a non-empty array of { ${REPLAY_EXCEPTION_FIELDS.join(", ")} }`];
  if (rule["replayMustEqualPreviousRecords"] !== true) out.push(`${at}.replayExceptions: the rule holds no replay to its records (replayMustEqualPreviousRecords is not true), so it has no replay to except`);
  const used = new Set(Object.values(bases).flatMap((m) => (isObject(m) ? Object.values(m) : [])));
  const fresh = isObject(rule["freshBases"]) ? rule["freshBases"] : {};
  const seedSets = Array.isArray(rule["seedSets"]) ? (rule["seedSets"] as readonly unknown[]) : [];
  const seen = new Set<string>();
  list.forEach((x: unknown, j: number) => {
    const here = `${at}.replayExceptions.${String(j)}`;
    if (!isObject(x)) {
      out.push(`${here}: must be an object`);
      return;
    }
    for (const key of Object.keys(x)) if (!(REPLAY_EXCEPTION_FIELDS as readonly string[]).includes(key)) out.push(`${here}.${key}: not a field of a replay exception`);
    const arm = x["arm"];
    if (typeof arm !== "string" || !isAnyArmId(arm)) out.push(`${here}.arm: ${JSON.stringify(arm ?? null)} is not an arm of this build`);
    else if (!used.has(arm)) out.push(`${here}.arm: ${arm} is not a base in the rule's maps`);
    else if (Object.prototype.hasOwnProperty.call(fresh, arm)) out.push(`${here}.arm: ${arm} is played fresh (freshBases), so no record holds it and there is no replay to except`);
    const league = x["league"];
    if (typeof league !== "string" || !(REPLAY_EXCEPTION_LEAGUES as readonly string[]).includes(league)) out.push(`${here}.league: must be one of ${REPLAY_EXCEPTION_LEAGUES.join(", ")} (got ${JSON.stringify(league ?? null)})`);
    const seedSet = x["seedSet"];
    if (!seedSets.includes(seedSet)) out.push(`${here}.seedSet: must be one of the rule's seed sets ${JSON.stringify(seedSets)} (got ${JSON.stringify(seedSet ?? null)})`);
    if (!isString(x["record"])) out.push(`${here}.record: must name the record that explains it (a non-empty string)`);
    if (!isString(x["how"])) out.push(`${here}.how: must say how the replay is read instead (a non-empty string)`);
    const key = `${String(arm)} ${String(league)} ${String(seedSet)}`;
    if (seen.has(key)) out.push(`${here}: ${String(arm)} on ${String(league)} seed set ${String(seedSet)} is named twice`);
    seen.add(key);
  });
  return out;
}

/** The guard rule of an entry that supersedes the guard clauses; throws on an entry that is not one. */
export function guardRuleOf(entry: AmendmentEntry): GuardRule {
  if (!GUARD_CLAUSE_IDS.every((id) => entry.supersedes.includes(id))) throw new Error(`${entry.id} supersedes ${entry.supersedes.join(", ") || "nothing"}, not the guard (${GUARD_CLAUSE_IDS.join(", ")})`);
  const problems = guardRuleProblems(entry.rule, `${entry.id}.rule`, entry.steps);
  if (problems.length > 0) throw new AmendmentsValidationError(problems);
  return entry.rule as unknown as GuardRule;
}

// --- validation ------------------------------------------------------------------------------------------

/** Every problem with `json` as an `adr-089-amendments/v1` file against the step-0 filing; empty when it is one. */
export function amendmentsProblems(json: unknown, filing: FiledFile): readonly string[] {
  const out: string[] = [];
  if (!isObject(json)) return ["(root): must be an object"];
  for (const key of Object.keys(json)) if (!["format", "adr", "filing", "entries"].includes(key)) out.push(`${key}: not a field of ${AMENDMENTS_FORMAT}`);
  if (json["format"] !== AMENDMENTS_FORMAT) out.push(`format: must be "${AMENDMENTS_FORMAT}"`);
  if (!isString(json["adr"])) out.push("adr: must name the design");
  if (json["filing"] !== STEP0_FILED_DIGEST) out.push(`filing: must be the step-0 filing's digest ${STEP0_FILED_DIGEST} (got ${JSON.stringify(json["filing"] ?? null)})`);
  const entries = json["entries"];
  if (!Array.isArray(entries) || entries.length === 0) return [...out, "entries: must be a non-empty array"];
  const clauses = new Map(filing.bands.clauses.map((c) => [c.id, c]));
  const amended = new Map<string, string>();
  entries.forEach((e: unknown, i: number) => {
    const at = `entries.${String(i)}`;
    if (!isObject(e)) {
      out.push(`${at}: must be an object`);
      return;
    }
    for (const key of ENTRY_FIELDS) if (!(key in e)) out.push(`${at}.${key}: missing`);
    for (const key of Object.keys(e)) if (!(ENTRY_FIELDS as readonly string[]).includes(key)) out.push(`${at}.${key}: not a field of an entry`);
    if (e["id"] !== `AM-${String(i + 1)}`) out.push(`${at}.id: must be AM-${String(i + 1)} (ids run AM-1, AM-2, ... in order; got ${JSON.stringify(e["id"] ?? null)})`);
    for (const key of ["name", "record", "reason"]) if (!isString(e[key])) out.push(`${at}.${key}: must be a non-empty string`);
    if (!isAdrStepId(e["filedBeforeStep"])) out.push(`${at}.filedBeforeStep: ${JSON.stringify(e["filedBeforeStep"] ?? null)} is not a step of ADR-089`);
    const steps = e["steps"];
    if (!Array.isArray(steps) || steps.length === 0) out.push(`${at}.steps: must list the steps it reads at`);
    else steps.forEach((s: unknown, j: number) => {
      if (!isAdrStepId(s)) out.push(`${at}.steps.${String(j)}: ${JSON.stringify(s)} is not a step of ADR-089`);
      // An entry reads only at steps not yet played when it was filed: none before filedBeforeStep in the played order (review CT-F8).
      else if (isAdrStepId(e["filedBeforeStep"]) && playedIndexOf(s) < playedIndexOf(e["filedBeforeStep"])) {
        out.push(`${at}.steps.${String(j)}: step ${s} comes before filedBeforeStep ${e["filedBeforeStep"]}; an entry reads only at the step it was filed before and later ones`);
      }
    });
    const lists: Record<string, readonly unknown[]> = {};
    for (const key of ["supersedes", "untouched", "defaults"]) {
      const v = e[key];
      if (!Array.isArray(v) || !v.every(isString)) out.push(`${at}.${key}: must be an array of strings`);
      else lists[key] = v;
    }
    for (const key of ["supersedes", "untouched"]) {
      for (const id of lists[key] ?? []) {
        const clause = clauses.get(id as string);
        if (clause === undefined) out.push(`${at}.${key}: ${String(id)} is not a clause of the step-0 filing`);
        else if (key === "supersedes" && clause.step === "acceptance") out.push(`${at}.supersedes: ${String(id)} is an acceptance clause, which an amendment never widens (§6.10)`);
      }
    }
    for (const id of lists["supersedes"] ?? []) if ((lists["untouched"] ?? []).includes(id)) out.push(`${at}: ${String(id)} is both superseded and untouched`);
    for (const key of ["adrLines", "cites"]) {
      const v = e[key];
      if (!Array.isArray(v)) out.push(`${at}.${key}: must be an array of design lines`);
      else v.forEach((l: unknown, j: number) => { if (!isAdrLine(l)) out.push(`${at}.${key}.${String(j)}: ${JSON.stringify(l)} is not a line of the design as C0 landed it (1 to ${String(ADR_089_LINES)})`); });
    }
    const word = e["ownersWord"];
    if (word !== null && !(isObject(word) && isString(word["ts"]))) out.push(`${at}.ownersWord: must be null (shown, not asked) or carry the owner's word with its ts`);
    const rule = e["rule"];
    if (isObject(rule) && "amends" in rule) out.push(...amendsProblems(rule["amends"], entries, i, `${at}.rule.amends`, amended));
    if (!isObject(rule)) out.push(`${at}.rule: must be an object`);
    else if ((lists["supersedes"] ?? []).some((id) => (GUARD_CLAUSE_IDS as readonly unknown[]).includes(id))) {
      out.push(...guardRuleProblems(rule, `${at}.rule`, Array.isArray(steps) ? steps : []));
    } else if (isObject(rule["bases"])) {
      // A base map outside a guard rule still names arms of this build only.
      for (const [step, map] of Object.entries(rule["bases"])) {
        if (!isObject(map)) continue;
        for (const [arm, base] of Object.entries(map)) if (!isAnyArmId(arm) || typeof base !== "string" || !isAnyArmId(base)) out.push(`${at}.rule.bases.${step}.${arm}: not an arm of this build`);
      }
    }
  });
  return out;
}

export function validateAmendments(json: unknown, filing: FiledFile): AmendmentsFile {
  const problems = amendmentsProblems(json, filing);
  if (problems.length > 0) throw new AmendmentsValidationError(problems);
  return json as AmendmentsFile;
}

/** `stableDigest` of the parsed file: key order does not move it, any value does. */
export function amendmentsDigest(json: unknown): string {
  return stableDigest(json);
}

/** Reads and validates the file (it does not check the pin; `openAmendments` does). */
export function loadAmendments(path: string, filing: FiledFile): AmendmentsFile {
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, "utf8")) as unknown;
  } catch (e) {
    throw new Error(`ADR-089: the amendments file ${path} does not load: ${e instanceof Error ? e.message : String(e)}`);
  }
  return validateAmendments(json, filing);
}

/** Loads, validates and requires the pin: the committed file and no other (`AMENDMENTS_DIGEST`). */
export function openAmendments(path: string, filing: FiledFile, pin: string = AMENDMENTS_DIGEST): AmendmentsFile {
  const file = loadAmendments(path, filing);
  const digest = amendmentsDigest(file);
  if (digest !== pin) {
    throw new Error(`ADR-089: the amendments file ${path} digests to ${digest}, not the pin ${pin}: an amendment is append-only; file a new named entry, and change the pin in amendments.ts with it`);
  }
  return file;
}

/**
 * The file as it stood for `step`: its `entries` cut to those whose `filedBeforeStep` is `step` or a
 * step played before it (the played order, `ADR_089_PLAYED_ORDER`), in filing order, every other key
 * as filed. An entry filed before a later step is not in it, so appending one never moves the view;
 * an entry filed before step 6 is in 5b's view, because 5b plays after step 7.
 */
export function amendmentsAtStep(file: AmendmentsFile, step: AdrStepId): AmendmentsFile {
  const at = playedIndexOf(step);
  return { ...file, entries: file.entries.filter((e) => playedIndexOf(e.filedBeforeStep) <= at) };
}

/**
 * A view cut after the entry `through` (in filing order): a later entry filed before the same step is left out, so a pass
 * whose arms have run keeps reading the file as it stood (AM-23's distance pass after AM-24 was filed before 5b too). Throws
 * when the view holds no such entry.
 */
export function amendmentsThrough(view: AmendmentsFile, through: string): AmendmentsFile {
  const at = view.entries.findIndex((e) => e.id === through);
  if (at < 0) throw new Error(`ADR-089: the view holds no ${through} to cut after (it holds ${view.entries.map((e) => e.id).join(", ")})`);
  return { ...view, entries: view.entries.slice(0, at + 1) };
}

/** `stableDigest` of the file's view at `step` (`amendmentsAtStep`). */
export function amendmentsDigestAtStep(file: AmendmentsFile, step: AdrStepId): string {
  return amendmentsDigest(amendmentsAtStep(file, step));
}

/**
 * Loads and validates the whole file, requires its view at `step` to equal `pin`, and returns that
 * view: a played step's harness reads the amendments as they stood when its arms ran (step 2's pin
 * is `STEP2_AMENDMENTS_DIGEST`), so an entry filed before a later step never refuses its records,
 * while an edit to an entry it reads, or an entry filed before it after the fact, is refused.
 */
export function openAmendmentsAtStep(path: string, filing: FiledFile, step: AdrStepId, pin: string): AmendmentsFile {
  const view = amendmentsAtStep(loadAmendments(path, filing), step);
  const digest = amendmentsDigest(view);
  if (digest !== pin) {
    throw new Error(`ADR-089: the amendments file ${path}, read at step ${step} (its entries filed before step ${step} or an earlier step), digests to ${digest}, not the pin ${pin}: an amendment is append-only, and a step's view never changes once its arms have run`);
  }
  return view;
}

/** The entry with this id; throws when the file does not hold it. */
export function entryOf(file: AmendmentsFile, id: string): AmendmentEntry {
  const e = file.entries.find((x) => x.id === id);
  if (e === undefined) throw new Error(`ADR-089: the amendments file holds no ${id} (it holds ${file.entries.map((x) => x.id).join(", ")})`);
  return e;
}

/**
 * The guard entry that reads at `step` (the last one filed whose guard rule names that step), with
 * its rule and its base map for the step. Throws when no filed guard rule maps the step: the harness
 * refuses a step with no filed map (AM-1 §4.3, "the harness refuses a step with no filed map").
 */
export function guardFor(file: AmendmentsFile, step: AdrStepId): { readonly entry: AmendmentEntry; readonly rule: GuardRule; readonly bases: BaseMap } {
  for (let i = file.entries.length - 1; i >= 0; i -= 1) {
    const entry = file.entries[i]!;
    if (!entry.steps.includes(step) || !GUARD_CLAUSE_IDS.every((id) => entry.supersedes.includes(id))) continue;
    const rule = guardRuleOf(entry);
    const bases = rule.bases[step];
    if (bases !== undefined) return { entry, rule, bases };
  }
  throw new Error(`ADR-089: no filed amendment maps step ${step}'s guard bases; a step's guard reads only a base map filed before its arms run (AM-1 §4.3)`);
}
