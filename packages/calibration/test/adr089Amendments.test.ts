/**
 * ADR-089: THE COMMITTED AMENDMENTS FILE, `reports/adr-089-amendments.filed.json` (Appendix E's
 * header, ADR-089:2022; AM-1, Appendix F, F.11; the amendment's §3.4 and §3.5; step-2 plan §4.6;
 * AM-2, Appendix G, G.8; step-3 plan §4.1, §4.2, §4.3, §4.4; AM-3, G.9).
 *
 * The file validates as `adr-089-amendments/v1` against the step-0 filing; it is the pinned file
 * (`AMENDMENTS_DIGEST`, a literal in `amendments.ts`, and the same literal here); every filed entry
 * keeps its own pin, so editing a filed entry fails with the append-only message while appending one
 * adds a pin; AM-1 supersedes `guard.mix` and `guard.byClass` and nothing else, leaving
 * `acc.intGuard`, `s4.motion.int` and `s5a.int` as filed; its lines are 2.0, 3.0 and 0; its step-2
 * base map is exactly B1, B2, B3, B4 and B7 on A1, B5 on A5 and B6 on A11; and its `filing` is the
 * step-0 file's digest. AM-2, filed before step 3, supersedes `s3.part1.m8` and
 * `s3.part1.monotone` and nothing else, leaves `mr.class.timing` and the other s3 clauses untouched,
 * carries no guard rule, and files the late block's `t_e` 1.0 s and `w` 0.1 as CHOSEN values; the
 * file's view at step 2 (the entries filed before step 2 or earlier) is still `fnv1a:d5f9de6d`, so
 * step 2's records keep grading. AM-3, filed before step 3, is step 3's guard base map: AM-1's
 * entry word for word but for its name, steps, cites, record, reason and `rule.bases` (C1 on B3, C2
 * on B6, C11 on B3, each the arm's own base), with its picture choice made (the picture as ruled, the
 * Mug worn, petition S3 granted). AM-4, filed before step 3, is the owner's sight ruling as the
 * Orchestrator reads it (G.10): it supersedes `s7.earlyShare` and nothing else, names every other s7
 * clause untouched, is read from step 7, carries no guard rule and holds no choice not yet made, so
 * step 2's view and step 3's guard are unchanged. AM-5, filed before step 3 (G.11), changes AM-2's
 * shape-L toucher die to `rush/t<tick>/<toucherId>:late:<rusherId>` through `rule.amends`, leaving
 * AM-2's entry, its rusher die and shape S as filed; the step-3 view is then pinned
 * (`STEP3_AMENDMENTS_DIGEST`). AM-6 (step 4's guard map, Appendix H, H.8) and AM-7 (step 4's
 * readings, H.9), filed before step 4, leave step 2's and step 3's views where they are; the whole
 * file is then step 4's view (`STEP4_AMENDMENTS_PIN`, read in `pocketStep4.test.ts`) and `guardFor`
 * at step 4 is AM-6's. Then every rule `validateAmendments` holds, each on a copy that breaks
 * it, `rule.amends` among them. Last, ADR-089 step 5: AM-8 (the guard at step 5, Appendix I, I.10),
 * AM-9 (step 5a's readings, I.11) and AM-10 (step 5b's readings, I.12), filed before step 5a. AM-8 is
 * its filing's text (`filing.md` §3.2) but for the chance sentence, which carries the figure computed
 * before filing; its rule is AM-1's but for the bases and the four optional fields; it is the guard at
 * 5a and 5b, read with step 5's class view, while steps 2 to 4 keep `throwClassOf`; each optional field
 * is refused when malformed. AM-9 and AM-10 carry no guard rule, name every s5a and s5b clause as
 * superseded or untouched, and widen no acceptance clause. Step 4's view stays `fnv1a:e0c05cf0`
 * (`STEP4_AMENDMENTS_PIN`): `amendmentsAtStep(file, "4")` cuts AM-8 onward. Then ADR-089 step 6's K0
 * (step-6 plan §3.1 items 1 and 4): every lookup of a step's place reads the played order
 * (`ADR_089_PLAYED_ORDER`, 5b after step 7), so the views at 2, 3, 4 and 5a digest as before while an
 * entry filed before step 6 reads at 5b and sits in 5b's view; and the guard rule's `replayExceptions`,
 * checked on copies. Last, AM-11 (the played order after the owner's Wait, Appendix J, J.9) and AM-12
 * (the guard at step 6, J.10), filed together before step 6: each is its filing's text (`filing.md`
 * §2.2 and §3.2) byte for byte, with its own pin; the views at 2, 3, 4 and 5a do not move, and 6, 7,
 * 5b and every later step read the whole file; AM-11's two `rule.amends` items give AM-10's texts as
 * the filing quotes them, and its gate names the 5a miss and the time of the owner's words; AM-12 is
 * AM-8's rule but for bases, freshBases and replayExceptions (I.10's pattern), and the guard at step
 * 6 alone, while AM-8 stays the guard at 5a and 5b. Last, AM-13 (step 6's readings with the owner's
 * three answers, J.11), filed before step 6's first arm: it is `filing.md` §4.2's final text but for
 * `ownersWord`, filled with the owner's words, cards, times and answers, and one sentence added to
 * the spent checklist's reading (with both put back it digests as the planning measured the unfilled
 * text); the views at 2, 3, 4 and 5a still do not move, and step 6's view, now pinned
 * (`STEP6_AMENDMENTS_PIN`), and 5b's are the whole file; the answers are the engine leaves'
 * defaults; E9's replay exception in the step-6 grader cites AM-13's replays reading; and J.11 is
 * appended after J.10 with the digests. Last, AM-15 (step 7's first entry, Appendix K, K.11), AM-16
 * (the guard at step 7, K.12) and AM-17 (step 7's mirror check, K.13), filed together before step
 * 7's first arm: AM-15 is `filing.md` §2.2's text but for its ten values that waited, filled with the
 * owner's typed yes for P19 and the two P19 cards (with the placeholders put back it digests as the
 * planning measured the unfilled text), and its known misses are step 6's final record's graded
 * misses, word for word; AM-16 and AM-17 digest as the planning measured their filing's texts
 * (§3.2, §4.2); no value in the file begins "TO FILL"; the views at 2 to 6 do not move, and 7, 5b and
 * every later step read the whole file; `guardFor` gives AM-16 at step 7 and AM-12 still at 6; and
 * K.11 to K.13 are appended after the owner's answers note, which ends the file no longer. Last,
 * AM-18 (the relocated 5b's readings, K.14) and AM-19 (the guard at the relocated 5b, K.15), filed
 * together before step 7's first arm (FL2): each is `filing.md` §5.2's and §6.2's text byte for byte
 * and digests as the planning measured it (§9.1), and with AM-15's ten values put back the file
 * digests as the planning measured the unfilled text; the views at 0 to 6 do not move, and 7, 5b and
 * every later step read the whole file; `guardFor` gives AM-19 at 5b, AM-16 still at 7 and AM-8 still
 * at 5a; and K.14 and K.15 follow K.13, the file ending with K.15's last line.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { stableDigest } from "../src/harness/digest.js";
import { armDefById, isAnyArmId, OTHER_PICTURE, STEP2_ARM_DEFS, STEP2_ARM_IDS, STEP7_ARM_DEFS, STEP7_SECOND_GRADING_BASES, step5ArmDef, type ArmId } from "../src/pocket/arms.js";
import { CHASE_CLAUSES, FILED_PATH, TIMING_CLAUSES } from "../src/pocket/bands.js";
import { TIMING_AMENDMENTS_PIN, TIMING_PASS2_AMENDMENTS_PIN } from "../src/pocket/timingArms.js";
import { loadFiled, STEP0_FILED_DIGEST, type FiledFile } from "../src/pocket/filed.js";
import {
  ADR_089_PLAYED_ORDER,
  ADR_089_STEP_IDS,
  AMENDMENTS_DIGEST,
  AMENDMENTS_FORMAT,
  AMENDMENTS_PATH,
  amendmentsAtStep,
  amendmentsDigest,
  amendmentsDigestAtStep,
  amendmentsThrough,
  amendedRuleText,
  amendmentsProblems,
  AmendmentsValidationError,
  entryOf,
  guardFor,
  GUARD_REPORTED_SPLITS,
  guardRuleOf,
  loadAmendments,
  openAmendments,
  openAmendmentsAtStep,
  playedIndexOf,
  REPLAY_EXCEPTION_LEAGUES,
  STEP2_AMENDMENTS_DIGEST,
  STEP3_AMENDMENTS_DIGEST,
  validateAmendments,
  type AmendmentsFile,
} from "../src/pocket/amendments.js";
import { AM1_LINES, guardClassifier, guardClassView, guardWithView, isFreshBase, replayExceptionOf, skipsEqualDials } from "../src/pocket/guardAm1.js";
import { throwClassOf, throwClassOfS5 } from "../src/pocket/throwClass.js";
import { POCKET_1_S3_FREE_RUN } from "../src/pocket/rules.js";
import { am10WordsProblems } from "../src/pocket/reselect.js";
import { RESELECT_VIEW_PIN } from "../src/pocket/reselectCommand.js";
import { STEP4_AMENDMENTS_PIN } from "../src/pocket/step4.js";
import { STEP5A_AMENDMENTS_PIN, STEP5B_AMENDMENTS_PIN } from "../src/pocket/step5.js";
import { E9_REPLAY_EXCEPTION } from "../src/pocket/s6Grade.js";
import { M5_S6_ROWS, M5P_CUT, M5P_EXACT, M5P_ROWS } from "../src/pocket/m5Mirror.js";
import { ADR_089_LINES } from "../src/pocket/filed.js";
import { STEP6_AMENDMENTS_PIN, STEP6_RECORDS, step6AnswersProblem } from "../src/pocket/step6.js";
import { STEP7_AMENDMENTS_PIN, STEP7_FIRST_HALF_ANSWERS, STEP7_SECOND_HALF_ANSWERS } from "../src/pocket/step7.js";
import { S7_FL3_FILED } from "../src/pocket/s7Grade.js";
import { BOX_RATING_OF, FEEL_PARTS, feelBlockOf, RECOMMENDED_FEEL_OPTIONS, type FeelOptions } from "../src/pocket/rules.js";
import { OUTS_PARTS, outsBlockOf, POCKET_1_S6_OUTS, RECOMMENDED_OUTS_OPTIONS, step6Bundle, type OutsOptions } from "../src/pocket/rules.js";
import { L6_CLOCK } from "./blockClockTrees.js";

const PKG = join(import.meta.dirname, "..");
const PATH = join(PKG, AMENDMENTS_PATH);
const filing = (): FiledFile => loadFiled(join(PKG, FILED_PATH));

/** The committed file's digest: AM-1 as filed (commit b65ab25, shown to the owner at 200b18b), then AM-2 (G.8), AM-3 (G.9), AM-4 (G.10), AM-5 (G.11), AM-6 (H.8), AM-7 (H.9), AM-8 (I.10), AM-9 (I.11), AM-10 (I.12), AM-11 (J.9), AM-12 (J.10), AM-13 (J.11), AM-14 (K.10), AM-15 (K.11), AM-16 (K.12), AM-17 (K.13), AM-18 (K.14), AM-19 (K.15), AM-20 (K.16), AM-21 (K.17) AM-22 (L.9), AM-23 (M.5 to M.8), AM-24 (M.10), AM-25 (M.12), AM-26 (M.13), AM-27 (M.17), AM-28 (M.20), AM-29 (M.22, M.23), AM-30 (M.26), AM-31 (M.29), AM-32 (M.34), AM-33 (M.37) and AM-34 (M.42). */
const PINNED_DIGEST = "fnv1a:9585e44f";
/** The file's digest through AM-33: the timing step's second pass (`TIMING_PASS2_AMENDMENTS_PIN`), which AM-34 leaves where it was. */
const THROUGH_AM33_DIGEST = "fnv1a:d0024087";
/** The file's digest through AM-32: the timing step's first pass (`TIMING_AMENDMENTS_PIN`), which AM-33 leaves where it was. */
const THROUGH_AM32_DIGEST = "fnv1a:b3e49079";
/** The file's digest through AM-31: the window step's view (`WINDOW_AMENDMENTS_PIN`), which AM-32 (the timing step) leaves where it was. */
const THROUGH_AM31_DIGEST = "fnv1a:d97a768e";
/** The file's digest through AM-30: step 9's view (`STEP9_AMENDMENTS_PIN`), which AM-31 (the throwing-window step, filed before step 10) leaves where it was. */
const THROUGH_AM30_DIGEST = "fnv1a:2d04b529";
/** The file's digest through AM-29: step 8b's view (`STEP8B_AMENDMENTS_PIN`), which AM-30 (step 9) leaves where it was. */
const THROUGH_AM29_DIGEST = "fnv1a:44d28316";
/** The file's digest through AM-28: step 8a's view (`STEP8A_AMENDMENTS_PIN`), which AM-29 (step 8b) leaves where it was. */
const THROUGH_AM28_DIGEST = "fnv1a:7d18775c";
/** The file's digest through AM-27: the judgment's view (`JUDGMENT_AMENDMENTS_PIN`), which AM-28 (step 8a) leaves where it was. */
const THROUGH_AM27_DIGEST = "fnv1a:0d711e0f";
/** The file's digest through AM-26: 5b's view (`STEP5B_AMENDMENTS_PIN`, `RESELECT_VIEW_PIN`), which AM-27 (the quarterback's judgment, filed before step 8a) leaves where it was. */
const THROUGH_AM26_DIGEST = "fnv1a:d717bedb";
/** The file's digest through AM-25: what the faulted run of the second grading was stamped with (M.13), before AM-26. */
const THROUGH_AM25_DIGEST = "fnv1a:16147f9c";
/** The file's digest through AM-24: the tune round's own view and stamp (`TUNE_AMENDMENTS_PIN`), which AM-25 (the second grading at T6) leaves readable by cutting after AM-24. */
const THROUGH_AM24_DIGEST = "fnv1a:c671c14b";
/** The file's digest through AM-23: the distance pass's own view and stamp (`DISTANCE_AMENDMENTS_PIN`), which AM-24 (the tune round) leaves readable by cutting after AM-23. */
const THROUGH_AM23_DIGEST = "fnv1a:53a43313";
/** The file's digest through AM-22: 5b's view as the first pass read it (its record's stamp), which AM-23 (the distance build's re-play, filed before the distance pass) moved. */
const THROUGH_AM22_DIGEST = "fnv1a:36801a39";
/** The file's digest through AM-21: step 7's view, which AM-22 (filed before 5b, the relocated 5b's build and gate) leaves where it was. */
const THROUGH_AM21_DIGEST = "fnv1a:a5112c3f";
/** The file's digest with AM-19 the last entry (AM-1 to AM-19), as FL2 filed it and as it stood before AM-20 and AM-21 were filed (FL3). */
const BEFORE_AM20_DIGEST = "fnv1a:b20024b5";
/** The file's digest with AM-17 the last entry (AM-1 to AM-17), as FL1 filed it and as it stood before AM-18 and AM-19 were filed (FL2). */
const BEFORE_AM18_DIGEST = "fnv1a:d4b6ff39";
/** The file's digest with AM-14 the last entry (AM-1 to AM-14), as it stood before AM-15 to AM-17 were filed: step 6's view, which they leave where it is (`STEP6_AMENDMENTS_PIN`). */
const BEFORE_AM15_DIGEST = "fnv1a:81f0dee9";
/** The file's digest with AM-13 the last entry (AM-1 to AM-13), as it stood before AM-14 was filed. */
const BEFORE_AM14_DIGEST = "fnv1a:9b4af812";
/** The file's digest with AM-11 and AM-12 the last entries (AM-1 to AM-12), as it stood before AM-13 was filed. */
const BEFORE_AM13_DIGEST = "fnv1a:558a3a72";
/** The file's view at step 5a (AM-1 to AM-10): the whole file's digest when step 5a's arms ran, which every 5a record stamps (`STEP5A_AMENDMENTS_PIN`). */
const STEP5A_VIEW_DIGEST = "fnv1a:3f9478eb";
/** The file's view at step 4 (AM-1 to AM-7): the whole file's digest when step 4's arms ran, which every step-4 record stamps (`STEP4_AMENDMENTS_PIN`). */
const STEP4_VIEW_DIGEST = "fnv1a:e0c05cf0";
/** The file's view at step 3 (AM-1 to AM-5): the whole file's digest when step 3's arms ran, which every step-3 record stamps. */
const STEP3_VIEW_DIGEST = "fnv1a:517bb9fe";
const UP_TO_AM5 = ["AM-1", "AM-2", "AM-3", "AM-4", "AM-5"];
const UP_TO_AM7 = [...UP_TO_AM5, "AM-6", "AM-7"];
const UP_TO_AM10 = [...UP_TO_AM7, "AM-8", "AM-9", "AM-10"];
const UP_TO_AM12 = [...UP_TO_AM10, "AM-11", "AM-12"];
const UP_TO_AM13 = [...UP_TO_AM12, "AM-13"];
const UP_TO_AM14 = [...UP_TO_AM13, "AM-14"];
const UP_TO_AM17 = [...UP_TO_AM14, "AM-15", "AM-16", "AM-17"];
const UP_TO_AM19 = [...UP_TO_AM17, "AM-18", "AM-19"];
const UP_TO_AM21 = [...UP_TO_AM19, "AM-20", "AM-21"];
const UP_TO_AM22 = [...UP_TO_AM21, "AM-22"];
const UP_TO_AM23 = [...UP_TO_AM22, "AM-23"];
const UP_TO_AM24 = [...UP_TO_AM23, "AM-24"];
const UP_TO_AM25 = [...UP_TO_AM24, "AM-25"];
const UP_TO_AM26 = [...UP_TO_AM25, "AM-26"];
const UP_TO_AM27 = [...UP_TO_AM26, "AM-27"];
const UP_TO_AM28 = [...UP_TO_AM27, "AM-28"];
const UP_TO_AM29 = [...UP_TO_AM28, "AM-29"];
const UP_TO_AM30 = [...UP_TO_AM29, "AM-30"];
const UP_TO_AM31 = [...UP_TO_AM30, "AM-31"];
const UP_TO_AM32 = [...UP_TO_AM31, "AM-32"];
const UP_TO_AM33 = [...UP_TO_AM32, "AM-33"];
const UP_TO_AM34 = [...UP_TO_AM33, "AM-34"];
/** The file's view at step 2 (AM-1 alone): the whole file's digest when step 2's arms ran, which every step-2 record stamps. */
const STEP2_VIEW_DIGEST = "fnv1a:d5f9de6d";
const APPEND_ONLY = "ADR-089: an amendment is append-only; file a new named entry";

/** One pin per filed entry (`stableDigest` of the entry). Appending an entry adds its pin here. */
const ENTRY_PINS: Readonly<Record<string, string>> = {
  "AM-1": "fnv1a:97f0cb84",
  "AM-2": "fnv1a:e8484644",
  "AM-3": "fnv1a:4c935835",
  "AM-4": "fnv1a:76b9abe5",
  "AM-5": "fnv1a:fd8a8dcd",
  "AM-6": "fnv1a:b36ea543",
  "AM-7": "fnv1a:7748c305",
  "AM-8": "fnv1a:dd8a3b2b",
  "AM-9": "fnv1a:1a2783f8",
  "AM-10": "fnv1a:56731b57",
  "AM-11": "fnv1a:41257d77",
  "AM-12": "fnv1a:20b00b24",
  "AM-13": "fnv1a:fb73977f",
  "AM-14": "fnv1a:bddc377a",
  "AM-15": "fnv1a:2ddb2b21",
  "AM-16": "fnv1a:9cf2c944",
  "AM-17": "fnv1a:92382c3a",
  "AM-18": "fnv1a:6bbc01eb",
  "AM-19": "fnv1a:31b0669b",
  "AM-20": "fnv1a:cd0b3b0d",
  "AM-21": "fnv1a:b4f9efd3",
  "AM-22": "fnv1a:1e961ddb",
  "AM-23": "fnv1a:3a0f0eff",
  "AM-24": "fnv1a:1a54b167",
  "AM-25": "fnv1a:7521a17e",
  "AM-26": "fnv1a:e501d356",
  "AM-27": "fnv1a:a9b50a75",
  "AM-28": "fnv1a:c498c3e2",
  "AM-29": "fnv1a:3c45371d",
  "AM-30": "fnv1a:370b72e2",
  "AM-31": "fnv1a:137e3108",
  "AM-32": "fnv1a:f6157362",
  "AM-33": "fnv1a:31e04d33",
  "AM-34": "fnv1a:9ef6b0cb",
};

const committed = (): AmendmentsFile => loadAmendments(PATH, filing());
/** A deep copy of the committed file, as plain JSON, to break. */
const copy = (): Record<string, unknown> & { entries: Record<string, unknown>[] } => JSON.parse(JSON.stringify(committed())) as Record<string, unknown> & { entries: Record<string, unknown>[] };
const ruleOf = (j: { entries: Record<string, unknown>[] }, i = 0): Record<string, unknown> => j.entries[i]!["rule"] as Record<string, unknown>;

const tmp = mkdtempSync(join(tmpdir(), "adr089-amendments-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("ADR-089: the committed amendments file", () => {
  it("is the pinned file (AMENDMENTS_DIGEST): append-only, extended only by a named entry", () => {
    expect(amendmentsDigest(committed()), APPEND_ONLY).toBe(PINNED_DIGEST);
    expect(AMENDMENTS_DIGEST, "the harness reads the same pin from the source").toBe(PINNED_DIGEST);
    expect(openAmendments(PATH, filing()).entries.map((e) => e.id)).toEqual(UP_TO_AM34);
  });

  it("keeps one pin per filed entry: editing a filed entry fails, appending one adds a pin", () => {
    const file = committed();
    expect(file.entries.map((e) => e.id), "every filed entry has a pin, and every pin an entry").toEqual(Object.keys(ENTRY_PINS));
    for (const e of file.entries) expect(stableDigest(e), `${e.id}: ${APPEND_ONLY}`).toBe(ENTRY_PINS[e.id]);
  });

  it("validates as adr-089-amendments/v1 against the step-0 filing, whose digest it names", () => {
    const file = committed();
    expect(file.format).toBe(AMENDMENTS_FORMAT);
    expect(file.adr).toBe("docs/decisions/ADR-089-the-pocket-on-a-real-clock.md");
    expect(file.filing).toBe(STEP0_FILED_DIGEST);
    expect(amendmentsProblems(file, filing())).toEqual([]);
  });

  it("AM-1 supersedes guard.mix and guard.byClass only; every id it names is a clause of the step-0 file; acceptance and the later guard clauses are untouched", () => {
    const am1 = entryOf(committed(), "AM-1");
    const ids = new Set(filing().bands.clauses.map((c) => c.id));
    expect(am1.supersedes).toEqual(["guard.mix", "guard.byClass"]);
    expect(am1.untouched).toEqual(["acc.intGuard", "s4.motion.int", "s5a.int"]);
    for (const id of [...am1.supersedes, ...am1.untouched]) expect(ids.has(id), id).toBe(true);
    for (const id of ["acc.intGuard", "s4.motion.int", "s5a.int"]) expect(am1.supersedes).not.toContain(id);
    expect(am1.filedBeforeStep).toBe("2");
    expect(am1.steps).toEqual(["2", "3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10"]);
    expect(am1.ownersWord, "D9 and D28 are Orchestrator defaults: shown, not asked").toBeNull();
    expect(am1.record).toBe("ADR-089 Appendix F, F.11");
  });

  it("AM-1's lines are 2.0 league-wide, 3.0 in a class and 0 for a set with SE 0, as guardAm1.ts reads them", () => {
    const rule = guardRuleOf(entryOf(committed(), "AM-1"));
    expect([rule.zLeague, rule.zClass, rule.zSetSE0]).toEqual([2.0, 3.0, 0]);
    expect({ zLeague: rule.zLeague, zClass: rule.zClass, zSetSE0: rule.zSetSE0 }).toEqual(AM1_LINES);
    expect(rule.breachIf).toBe("greaterThan");
    expect(rule.statistic).toBe("pooledZ");
    expect(rule.se).toBe("binomialIndependent");
    expect(rule.seedSets).toEqual([1, 2]);
    expect(rule.cumulative).toEqual({ design: "A0", pricing: "A14", graded: false });
  });

  it("AM-1's step-2 base map is exactly B1, B2, B3, B4, B7 on A1, B5 on A5 and B6 on A11, the arms' own bases", () => {
    const g = guardFor(committed(), "2");
    expect(g.entry.id).toBe("AM-1");
    expect(g.bases).toEqual({ B1: "A1", B2: "A1", B3: "A1", B4: "A1", B5: "A5", B6: "A11", B7: "A1" });
    expect(Object.keys(g.bases)).toEqual([...STEP2_ARM_IDS]);
    for (const def of STEP2_ARM_DEFS) expect(g.bases[def.id], def.id).toBe(def.base);
    // Step 3's map is AM-3's, step 4's AM-6's, 5a's AM-8's, step 6's AM-12's, step 7's AM-16's, and the relocated 5b's AM-19's (FL2; AM-8's until then); a later step has none yet, and its harness refuses until one is filed.
    expect(guardFor(committed(), "3").entry.id).toBe("AM-3");
    expect(guardFor(committed(), "4").entry.id).toBe("AM-6");
    expect(guardFor(committed(), "5a").entry.id).toBe("AM-8");
    expect(guardFor(committed(), "5b").entry.id).toBe("AM-19");
    expect(guardFor(committed(), "6").entry.id).toBe("AM-12");
    expect(guardFor(committed(), "7").entry.id).toBe("AM-16");
    expect(() => guardFor(committed(), "8a")).toThrow(/no filed amendment maps step 8a's guard bases/);
  });
});

describe("AM-2: step 3's filing changes (ADR-089 Appendix G, G.8; step-3 plan §4.1)", () => {
  it("supersedes s3.part1.m8 and s3.part1.monotone only; every other step-3 clause, s10.neverFitted and mr.class.timing untouched; filed before step 3, shown, not asked", () => {
    const am2 = entryOf(committed(), "AM-2");
    const clauses = filing().bands.clauses;
    const ids = new Set(clauses.map((c) => c.id));
    expect(am2.supersedes).toEqual(["s3.part1.m8", "s3.part1.monotone"]);
    expect(am2.untouched).toEqual(["s3.part1.determinism", "s3.part1.mirror", "s3.bin20.tick", "s3.hitOrSack", "s3.quick", "s3.quickOrigin", "s3.unblockedPressures", "s3.unblockedShare", "s3.unblockedMen", "s3.expected.pressure", "s3.expected.sack", "s3.expected.bin20", "s3.expected.quick", "s3.neverOffered", "s10.neverFitted", "mr.class.timing"]);
    for (const id of [...am2.supersedes, ...am2.untouched]) expect(ids.has(id), id).toBe(true);
    // Every step-3 clause of the filing is named, superseded or untouched.
    expect([...am2.supersedes, ...am2.untouched].filter((id) => id.startsWith("s3.")).sort()).toEqual(clauses.filter((c) => c.step === "3").map((c) => c.id).sort());
    expect(am2.filedBeforeStep).toBe("3");
    expect(am2.steps).toEqual(["3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10", "11"]);
    expect(am2.defaults).toEqual(["D16", "D18", "D19", "D21", "D22", "D31"]);
    expect(am2.ownersWord, "Orchestrator defaults and CHOSEN values: shown, not asked").toBeNull();
    expect(am2.record).toBe("ADR-089 Appendix G, G.8");
  });

  it("carries no guard rule: step 2's guard is still AM-1's, and step 3's is the base map filed after it (AM-3)", () => {
    const am2 = entryOf(committed(), "AM-2");
    expect(() => guardRuleOf(am2)).toThrow(/AM-2 supersedes s3\.part1\.m8, s3\.part1\.monotone, not the guard/);
    expect(guardFor(committed(), "2").entry.id).toBe("AM-1");
    expect(guardFor(committed(), "3").entry.id).toBe("AM-3");
  });

  it("files the late block's t_e 1.0 s and w 0.1 as CHOSEN values, and the readings plan §4.1 lists", () => {
    const rule = entryOf(committed(), "AM-2").rule as Record<string, unknown>;
    expect(Object.keys(rule)).toEqual(["lateBlock", "untouchedExchange", "part1", "monotone", "design", "references", "freeRunKey", "timingAgainstAtStep3", "previews", "bench", "readings", "neverOffered"]);
    const late = rule["lateBlock"] as Record<string, unknown>;
    // The s3 overlay's blitzPickup.lateBlock is pinned equal to these once the overlay exists (plan §4.4, critique 1 N12).
    expect([late["engageSeconds"], late["weakMultiplier"]]).toEqual([1.0, 0.1]);
    expect(String(late["provenance"])).toMatch(/^CHOSEN, .*, no measurement; shown to the owner before any pocket-1\.s3 run$/);
    expect(Object.keys(late)).toEqual(["engageSeconds", "weakMultiplier", "provenance", "why", "shapeS", "shapeL", "beaten", "toucher", "invariant"]);
    expect(String(late["shapeL"])).toMatch(/Reachable only once petition P17's doc text is in contracts\.$/);
    expect(Object.keys(rule["readings"] as object)).toEqual(["s10.neverFitted", "selectionRule.freeRunClock"]);
  });

  it("superseding mr.class.timing instead is refused: an acceptance clause is never widened (§6.10), so timingAgainst is read at step 3 only", () => {
    const j = copy();
    const am2 = j.entries[1]!;
    am2["supersedes"] = [...(am2["supersedes"] as string[]), "mr.class.timing"];
    am2["untouched"] = (am2["untouched"] as string[]).filter((id) => id !== "mr.class.timing");
    expect(amendmentsProblems(j, filing())).toEqual(["entries.1.supersedes: mr.class.timing is an acceptance clause, which an amendment never widens (§6.10)"]);
  });
});

describe("AM-3: the guard at step 3 (ADR-089 Appendix G, G.9; step-3 plan §4.2)", () => {
  it("is AM-1's entry word for word but for its name, steps, cites, record, reason and rule.bases; filed before step 3, read at step 3 only, shown, not asked", () => {
    const am1 = entryOf(committed(), "AM-1");
    const am3 = entryOf(committed(), "AM-3");
    for (const key of ["supersedes", "untouched", "defaults", "adrLines", "ownersWord"] as const) expect(am3[key], key).toEqual(am1[key]);
    const { bases: am1Bases, ...am1Rule } = am1.rule;
    const { bases: am3Bases, ...am3Rule } = am3.rule;
    // The rule equals AM-1's but for bases: the same keys in the same order, every other value equal.
    expect(Object.keys(am3.rule)).toEqual(Object.keys(am1.rule));
    expect(am3Rule).toEqual(am1Rule);
    expect(am1Bases).toEqual({ "2": { B1: "A1", B2: "A1", B3: "A1", B4: "A1", B5: "A5", B6: "A11", B7: "A1" } });
    expect(am3Bases).toEqual({ "3": { C1: "B3", C2: "B6", C11: "B3" } });
    expect(am3.name).toBe("the guard at step 3: the design, its pricing arm and reading (c) against step 2's arms");
    expect(am3.filedBeforeStep).toBe("3");
    expect(am3.steps).toEqual(["3"]);
    expect(am3.cites).toEqual([943, 1030, 1287, 1159, 1036, 1053]);
    expect(am3.record).toBe("ADR-089 Appendix G, G.9");
    expect(am3.ownersWord, "D9 and D28 are Orchestrator defaults: shown, not asked").toBeNull();
  });

  it("maps step 3's guard: C1 on B3, C2 on B6 and C11 on B3, each the base this build's arm reads; step 2 keeps AM-1's map, and step 4's is AM-6's", () => {
    const g = guardFor(committed(), "3");
    expect(g.entry.id).toBe("AM-3");
    expect(g.bases).toEqual({ C1: "B3", C2: "B6", C11: "B3" });
    for (const [id, base] of Object.entries(g.bases)) expect(armDefById(id as ArmId).base, id).toBe(base);
    expect({ zLeague: g.rule.zLeague, zClass: g.rule.zClass, zSetSE0: g.rule.zSetSE0 }).toEqual(AM1_LINES);
    expect(g.rule.cumulative).toEqual({ design: "A0", pricing: "A14", graded: false });
    expect(guardFor(committed(), "2").entry.id).toBe("AM-1");
    expect(guardFor(committed(), "4").entry.id).toBe("AM-6");
  });

  it("is filed with its choice made: C1 reads the picture as ruled, the Mug worn (S3 granted), the picture the s3 bundle carries; C6 reads the other", () => {
    const am3 = entryOf(committed(), "AM-3");
    expect(am3.reason).toContain("C1 reads the picture as ruled, the Mug worn, as petition S3 stood when this entry was filed (AM-2's design rule); C6 reads the other.");
    expect(am3.reason).not.toMatch(/<[^<>]*\|[^<>]*>/);
    // The design picture is in every s3 record's stamp through the overlay digest: the bundle carries AS_RULED.
    expect(POCKET_1_S3_FREE_RUN.picture).toBe("AS_RULED");
    expect(OTHER_PICTURE).toBe("MUG_HEAD_ONLY");
  });
});

describe("AM-4: sight by looks (ADR-089 Appendix G, G.10; the owner's ruling of 2026-10-31, G.7 item 3)", () => {
  it("supersedes s7.earlyShare only and names every other step-7 clause untouched; filed before step 3, read from step 7; the owner's word with the Orchestrator's reading", () => {
    const am4 = entryOf(committed(), "AM-4");
    const clauses = filing().bands.clauses;
    const ids = new Set(clauses.map((c) => c.id));
    expect(am4.supersedes).toEqual(["s7.earlyShare"]);
    expect(am4.untouched).toHaveLength(26);
    for (const id of [...am4.supersedes, ...am4.untouched]) expect(ids.has(id), id).toBe(true);
    // Every step-7 clause of the filing is named, superseded or untouched, and none twice.
    expect([...am4.supersedes, ...am4.untouched].sort()).toEqual(clauses.filter((c) => c.step === "7").map((c) => c.id).sort());
    expect(am4.filedBeforeStep).toBe("3");
    expect(am4.steps).toEqual(["7", "8a", "8b", "9", "10"]);
    expect(am4.defaults).toEqual(["D20"]);
    expect(am4.record).toBe("ADR-089 Appendix G, G.10");
    const word = am4.ownersWord as { ts: string; words: string; question: { ts: string }; reading: { ts: string; status: string } };
    expect(word.ts).toBe("2026-10-31T01:44:06Z");
    expect(word.words).toBe("For the first question, there should be multiple awareness rolls. Yes, at the snap. But at other points along the way.");
    expect([word.question.ts, word.reading.ts]).toEqual(["2026-10-31T01:40:36Z", "2026-10-31T01:44:50Z"]);
    expect(word.reading.status).toMatch(/^the Orchestrator's reading, told to the owner; the owner may still switch to set moments/);
  });

  it("carries no guard rule and no choice still to be made: step 2's guard is AM-1's, step 3's AM-3's, and step 4's AM-6's", () => {
    const am4 = entryOf(committed(), "AM-4");
    expect(() => guardRuleOf(am4)).toThrow(/AM-4 supersedes s7\.earlyShare, not the guard/);
    expect(guardFor(committed(), "2").entry.id).toBe("AM-1");
    expect(guardFor(committed(), "3").entry.id).toBe("AM-3");
    expect(guardFor(committed(), "4").entry.id).toBe("AM-6");
    expect(JSON.stringify(am4)).not.toMatch(/<[^<>]*\|[^<>]*>/);
  });

  it("files the looks, the margin's CHOSEN terms, D36 as the Orchestrator's default and s7.earlyShare's band unchanged", () => {
    const rule = entryOf(committed(), "AM-4").rule as Record<string, unknown>;
    expect(rule["sight"]).toBe("LOOKS");
    expect(Object.keys(rule["looks"] as object)).toEqual(["snap", "beat", "ticks", "return", "perRusherPerTick", "orderWithinTick", "rusherNotRecord"]);
    expect(rule["label"]).toEqual({ sense: ".../t<tick>/<rusherId>:sense", return: ".../t<tick>/<rusherId>:return" });
    const margin = rule["margin"] as Record<string, unknown>;
    expect([margin["awarenessDivisor"], margin["traitBonus"], margin["fromTerm"], margin["registersAtOrAbove"], margin["preSnapTerm"]]).toEqual([5, 10, { FRONT: 20, SIDE: 0, BEHIND: -30 }, 0, false]);
    expect((margin["closeness"] as Record<string, unknown>)["slopePerSecond"]).toBe(20);
    expect(String((rule["D36"] as Record<string, unknown>)["status"])).toMatch(/^Orchestrator default, shown to the owner, not asked; not part of the owner's ruling$/);
    const early = rule["earlyShare"] as Record<string, unknown>;
    const filed = filing().bands.clauses.find((c) => c.id === "s7.earlyShare") as unknown as Record<string, unknown>;
    expect([early["lo"], early["hi"]]).toEqual([0.85, 0.95]);
    expect([early["lo"], early["hi"]]).toEqual([filed["lo"], filed["hi"]]);
  });
});

describe("AM-5: shape L's toucher die, one per pair (ADR-089 Appendix G, G.11; review CT-F7)", () => {
  const SHAPE_L = "rule.lateBlock.shapeL";

  it("changes AM-2's shape-L toucher die to the pair label through rule.amends; filed before step 3, read where AM-2 is, superseding no clause; shown, not asked", () => {
    const am2 = entryOf(committed(), "AM-2");
    const am5 = entryOf(committed(), "AM-5");
    expect(am5.rule["amends"]).toEqual([{ entry: "AM-2", path: SHAPE_L, was: "rush/t<tick>/<toucherId>:late", becomes: "rush/t<tick>/<toucherId>:late:<rusherId>" }]);
    expect([am5.supersedes, am5.untouched, am5.defaults, am5.adrLines]).toEqual([[], [], [], []]);
    // The design lines that name the late block's dice: 546 and 1320 the rusher's die, 348, 933 and 1388 the bare label.
    expect(am5.cites).toEqual([348, 546, 933, 1320, 1388]);
    expect(am5.filedBeforeStep).toBe("3");
    expect(am5.steps).toEqual(am2.steps);
    expect(am5.record).toBe("ADR-089 Appendix G, G.11");
    expect(am5.ownersWord, "an Orchestrator ruling on a label: shown, not asked").toBeNull();
    const shapeL = (am5.rule["lateBlock"] as Record<string, Record<string, string>>)["shapeL"]!;
    expect([shapeL["rusherDie"], shapeL["toucherDie"]]).toEqual(["rush/t<tick>/<rusherId>:late", "rush/t<tick>/<toucherId>:late:<rusherId>"]);
    expect((am5.rule["lateBlock"] as Record<string, unknown>)["shapeS"]).toBe("unchanged");
    expect(String(am5.rule["P17"])).toContain("<rusherId>:late and <toucherId>:late:<rusherId>");
  });

  it("reads AM-2's shape L with the pair label, its rusher die and shape S as filed; AM-2's own entry and the text before AM-5 are unchanged", () => {
    const file = committed();
    const am2 = entryOf(file, "AM-2");
    const filedL = (am2.rule["lateBlock"] as Record<string, string>)["shapeL"]!;
    expect(filedL).toContain("two d100s, rush/t<tick>/<rusherId>:late and rush/t<tick>/<toucherId>:late, and jitter");
    const amendedL = amendedRuleText(file, "AM-2", SHAPE_L);
    expect(amendedL).toBe(filedL.replace("rush/t<tick>/<toucherId>:late,", "rush/t<tick>/<toucherId>:late:<rusherId>,"));
    expect(amendedL).toContain("two d100s, rush/t<tick>/<rusherId>:late and rush/t<tick>/<toucherId>:late:<rusherId>, and jitter");
    expect(amendedRuleText(file, "AM-2", "rule.lateBlock.shapeS")).toBe((am2.rule["lateBlock"] as Record<string, string>)["shapeS"]);
    // Before AM-5 the text is AM-2's own; step 2's view holds neither.
    expect(amendedRuleText({ ...file, entries: file.entries.slice(0, 4) }, "AM-2", SHAPE_L)).toBe(filedL);
    expect(amendmentsAtStep(file, "2").entries.map((e) => e.id)).toEqual(["AM-1"]);
    expect(() => amendedRuleText(file, "AM-2", "rule.lateBlock")).toThrow(/rule\.lateBlock is not a text under AM-2's rule/);
    expect(() => amendedRuleText(file, "AM-2", "reason")).toThrow(/reason is not a text under AM-2's rule/);
  });

  it("carries no guard rule and no choice still to be made: step 2's guard is AM-1's and step 3's AM-3's", () => {
    const am5 = entryOf(committed(), "AM-5");
    expect(() => guardRuleOf(am5)).toThrow(/AM-5 supersedes .*not the guard/);
    expect(guardFor(committed(), "2").entry.id).toBe("AM-1");
    expect(guardFor(committed(), "3").entry.id).toBe("AM-3");
    expect(JSON.stringify(am5)).not.toMatch(/<[^<>]*\|[^<>]*>/);
  });

  it("validateAmendments refuses a rule.amends item that names no earlier entry, an entry filed before a later step, an entry with a guard rule, no text under its rule, a was not found once as amended so far, or no change", () => {
    const refusesAmends = (items: unknown, problem: RegExp): void => {
      const j = copy();
      ruleOf(j, 4)["amends"] = items;
      const problems = amendmentsProblems(j, filing());
      expect(problems.some((p) => problem.test(p)), `wanted ${String(problem)}, got:\n${problems.join("\n")}`).toBe(true);
      expect(() => validateAmendments(j, filing())).toThrow(AmendmentsValidationError);
    };
    const item = { entry: "AM-2", path: SHAPE_L, was: "rush/t<tick>/<toucherId>:late", becomes: "rush/t<tick>/<toucherId>:late:<rusherId>" };
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
    refusesAmends([], /entries\.4\.rule\.amends: must be a non-empty array/);
    refusesAmends("AM-2", /entries\.4\.rule\.amends: must be a non-empty array/);
    refusesAmends([{ ...item, entry: "AM-5" }], /entries\.4\.rule\.amends\.0\.entry: AM-5 is not an entry filed before this one/);
    refusesAmends([{ ...item, entry: "AM-6" }], /entries\.4\.rule\.amends\.0\.entry: AM-6 is not an entry filed before this one/);
    refusesAmends([{ ...item, path: "rule.lateBlock" }], /entries\.4\.rule\.amends\.0\.path: rule\.lateBlock is not a text under AM-2's rule/);
    refusesAmends([{ ...item, path: "reason" }], /entries\.4\.rule\.amends\.0\.path: reason is not a text under AM-2's rule/);
    refusesAmends([{ ...item, was: "nowhere" }], /entries\.4\.rule\.amends\.0\.was: found 0 times in AM-2's rule\.lateBlock\.shapeL as amended so far, not once/);
    refusesAmends([{ ...item, was: ":late" }], /entries\.4\.rule\.amends\.0\.was: found 2 times/);
    refusesAmends([{ ...item, becomes: item.was }], /entries\.4\.rule\.amends\.0\.becomes: the same as was/);
    refusesAmends([{ ...item, why: "x" }], /entries\.4\.rule\.amends\.0\.why: not a field of an amends item/);
    refusesAmends([{ ...item, becomes: "" }], /entries\.4\.rule\.amends\.0\.becomes: must be a non-empty string/);
    // A guard rule is read as filed (guardFor), so an item may not change one: a guard changes only by a new guard entry.
    refusesAmends([{ entry: "AM-1", path: "rule.se", was: "binomialIndependent", becomes: "pairedPerGame" }], /entries\.4\.rule\.amends\.0\.entry: AM-1 carries a guard rule, which the harness reads as filed; a guard changes only by a new guard entry, as AM-3 did/);
    refusesAmends([{ entry: "AM-3", path: "rule.dirtyPocket", was: "lastStatusAtOrBeforeRelease", becomes: "lastStatus" }], /entries\.4\.rule\.amends\.0\.entry: AM-3 carries a guard rule/);
    // An entry amends only one filed before the same step or an earlier one, so a step's view never holds an item without its text.
    const early = copy();
    early.entries[4]!["filedBeforeStep"] = "2";
    expect(amendmentsProblems(early, filing())).toContain(
      "entries.4.rule.amends.0.entry: AM-2 is filed before step 3, a later step than this entry's 2; an entry amends only one filed before the same step or an earlier one",
    );
    expect(() => validateAmendments(early, filing())).toThrow(AmendmentsValidationError);
    // Items read the text as the items before them left it.
    refusesAmends([item, { ...item, was: "rush/t<tick>/<toucherId>:late, and", becomes: "x" }], /entries\.4\.rule\.amends\.1\.was: found 0 times in AM-2's rule\.lateBlock\.shapeL as amended so far/);
  });
});

describe("a step's view of the file (step-3 plan §4.3, critique 2 B2)", () => {
  it("at step 2 is AM-1 alone, fnv1a:d5f9de6d, the pin step 2's records stamp; at step 3 it is AM-1 to AM-5, pinned after AM-5; at step 4 AM-1 to AM-7, fnv1a:e0c05cf0, step 4's pin; at step 5a AM-1 to AM-10, fnv1a:3f9478eb, 5a's pin; at step 6 AM-1 to AM-14, fnv1a:81f0dee9, step 6's pin; at step 7 and every step played after it the whole file", () => {
    const file = committed();
    expect(STEP2_AMENDMENTS_DIGEST).toBe(STEP2_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_AMENDMENTS_DIGEST);
    expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
    const two = amendmentsAtStep(file, "2");
    expect(two.entries.map((e) => e.id)).toEqual(["AM-1"]);
    expect({ ...two, entries: [] }).toEqual({ ...file, entries: [] });
    for (const step of ["0", "1"] as const) expect(amendmentsAtStep(file, step).entries, step).toEqual([]);
    expect(amendmentsAtStep(file, "3").entries.map((e) => e.id)).toEqual(UP_TO_AM5);
    expect(STEP3_AMENDMENTS_DIGEST).toBe(STEP3_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
    // Step 4's view cuts AM-8 onward (filed before step 5a), so step 4's records keep grading.
    expect(amendmentsAtStep(file, "4").entries.map((e) => e.id)).toEqual(UP_TO_AM7);
    expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
    expect(STEP4_AMENDMENTS_PIN).toBe(STEP4_VIEW_DIGEST);
    // Step 5a's view cuts AM-11 to AM-14 (filed before step 6), so step 5a's records keep grading.
    expect(amendmentsAtStep(file, "5a").entries.map((e) => e.id)).toEqual(UP_TO_AM10);
    expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
    expect(STEP5A_AMENDMENTS_PIN).toBe(STEP5A_VIEW_DIGEST);
    // Step 6's view cuts AM-15 onward (filed before step 7), so step 6's records keep grading: AM-1 to AM-14, pinned since AM-13 is filed and moved by AM-14.
    expect(amendmentsAtStep(file, "6").entries.map((e) => e.id)).toEqual(UP_TO_AM14);
    expect(amendmentsDigestAtStep(file, "6")).toBe(BEFORE_AM15_DIGEST);
    expect(STEP6_AMENDMENTS_PIN).toBe(BEFORE_AM15_DIGEST);
    // Step 7's view is AM-1 to AM-21 (AM-22 is filed before 5b); from 5b on in the played order (5b, 8a, ...) every view holds every entry filed so far.
    expect(amendmentsAtStep(file, "7").entries.map((e) => e.id)).toEqual(UP_TO_AM21);
    expect(amendmentsDigestAtStep(file, "7")).toBe(THROUGH_AM21_DIGEST);
    for (const step of ADR_089_PLAYED_ORDER.slice(playedIndexOf("5b"))) {
      expect(amendmentsAtStep(file, step).entries.map((e) => e.id), step).toEqual(step === "5b" ? UP_TO_AM26 : step === "8a" ? UP_TO_AM28 : step === "8b" ? UP_TO_AM29 : step === "9" ? UP_TO_AM30 : UP_TO_AM34);
      expect(amendmentsDigestAtStep(file, step), step).toBe(step === "5b" ? THROUGH_AM26_DIGEST : step === "8a" ? THROUGH_AM28_DIGEST : step === "8b" ? THROUGH_AM29_DIGEST : step === "9" ? THROUGH_AM30_DIGEST : PINNED_DIGEST);
    }
    expect(STEP5B_AMENDMENTS_PIN).toBe(THROUGH_AM26_DIGEST);
  });

  it("an edit to AM-2 leaves step 2's view; an edit to AM-1 moves it", () => {
    const j = copy();
    (ruleOf(j, 1)["lateBlock"] as Record<string, unknown>)["engageSeconds"] = 1.5;
    expect(amendmentsDigestAtStep(j as unknown as AmendmentsFile, "2")).toBe(STEP2_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(j as unknown as AmendmentsFile, "3")).not.toBe(PINNED_DIGEST);
    ruleOf(j, 0)["zLeague"] = 2.5;
    expect(amendmentsDigestAtStep(j as unknown as AmendmentsFile, "2")).not.toBe(STEP2_VIEW_DIGEST);
  });

  it("openAmendmentsAtStep returns the view under its pin, and refuses it under another", () => {
    expect(openAmendmentsAtStep(PATH, filing(), "2", STEP2_AMENDMENTS_DIGEST).entries.map((e) => e.id)).toEqual(["AM-1"]);
    expect(openAmendmentsAtStep(PATH, filing(), "4", STEP4_VIEW_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM7);
    expect(openAmendmentsAtStep(PATH, filing(), "5a", STEP5A_VIEW_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM10);
    expect(() => openAmendmentsAtStep(PATH, filing(), "5a", AMENDMENTS_DIGEST)).toThrow(/read at step 5a .*digests to fnv1a:3f9478eb, not the pin/);
    expect(openAmendmentsAtStep(PATH, filing(), "6", STEP6_AMENDMENTS_PIN!).entries.map((e) => e.id)).toEqual(UP_TO_AM14);
    expect(() => openAmendmentsAtStep(PATH, filing(), "6", AMENDMENTS_DIGEST)).toThrow(/read at step 6 .*digests to fnv1a:81f0dee9, not the pin/);
    expect(openAmendmentsAtStep(PATH, filing(), "7", THROUGH_AM21_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM21);
    expect(openAmendmentsAtStep(PATH, filing(), "5b", THROUGH_AM26_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM26);
    expect(openAmendmentsAtStep(PATH, filing(), "8a", THROUGH_AM28_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM28);
    expect(openAmendmentsAtStep(PATH, filing(), "8b", THROUGH_AM29_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM29);
    expect(openAmendmentsAtStep(PATH, filing(), "9", THROUGH_AM30_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM30);
    expect(openAmendmentsAtStep(PATH, filing(), "10", AMENDMENTS_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM34);
    expect(() => openAmendmentsAtStep(PATH, filing(), "4", AMENDMENTS_DIGEST)).toThrow(/read at step 4 .*digests to fnv1a:e0c05cf0, not the pin/);
    expect(openAmendmentsAtStep(PATH, filing(), "3", STEP3_AMENDMENTS_DIGEST).entries.map((e) => e.id)).toEqual(UP_TO_AM5);
    expect(() => openAmendmentsAtStep(PATH, filing(), "3", AMENDMENTS_DIGEST)).toThrow(/read at step 3 .*digests to fnv1a:517bb9fe, not the pin/);
    expect(() => openAmendmentsAtStep(PATH, filing(), "2", AMENDMENTS_DIGEST)).toThrow(
      new RegExp(`read at step 2 \\(its entries filed before step 2 or an earlier step\\), digests to ${STEP2_VIEW_DIGEST}, not the pin ${AMENDMENTS_DIGEST}: an amendment is append-only`),
    );
  });
});

describe("validateAmendments: every rule, on a copy that breaks it", () => {
  const refuses = (mutate: (j: ReturnType<typeof copy>) => void, problem: RegExp): void => {
    const j = copy();
    mutate(j);
    const problems = amendmentsProblems(j, filing());
    expect(problems.some((p) => problem.test(p)), `wanted ${String(problem)}, got:\n${problems.join("\n")}`).toBe(true);
    expect(() => validateAmendments(j, filing())).toThrow(AmendmentsValidationError);
  };

  it("the format and the step-0 filing's digest", () => {
    refuses((j) => (j["format"] = "adr-089-amendments/v0"), /^format: must be "adr-089-amendments\/v1"/);
    refuses((j) => (j["filing"] = "fnv1a:6b9ef02c"), /^filing: must be the step-0 filing's digest fnv1a:9a1c90e9/);
    refuses((j) => (j["extra"] = 1), /^extra: not a field/);
    refuses((j) => (j.entries = []), /^entries: must be a non-empty array/);
    expect(amendmentsProblems([], filing())).toEqual(["(root): must be an object"]);
  });

  it("ids run AM-1, AM-2, ... in order", () => {
    refuses((j) => (j.entries[0]!["id"] = "AM-2"), /entries\.0\.id: must be AM-1/);
    refuses((j) => (j.entries[1]!["id"] = "AM-3"), /entries\.1\.id: must be AM-2/);
    const n = copy().entries.length;
    refuses((j) => j.entries.push({ ...j.entries[0]! }), new RegExp(`entries\\.${String(n)}\\.id: must be AM-${String(n + 1)} `));
  });

  it("every supersedes and untouched id is a clause of the step-0 file, and none is both", () => {
    refuses((j) => (j.entries[0]!["supersedes"] = ["guard.mix", "guard.byClass", "guard.noSuchClause"]), /supersedes: guard\.noSuchClause is not a clause/);
    refuses((j) => (j.entries[0]!["untouched"] = ["s9.nothing"]), /untouched: s9\.nothing is not a clause/);
    refuses((j) => (j.entries[0]!["untouched"] = ["guard.mix"]), /guard\.mix is both superseded and untouched/);
  });

  it("no superseded clause is an acceptance clause (§6.10)", () => {
    refuses((j) => {
      j.entries[0]!["supersedes"] = ["guard.mix", "guard.byClass", "acc.intGuard"];
      j.entries[0]!["untouched"] = ["s4.motion.int", "s5a.int"];
    }, /supersedes: acc\.intGuard is an acceptance clause, which an amendment never widens/);
  });

  it("every adrLines and cites entry is a line of the design as C0 landed it", () => {
    refuses((j) => (j.entries[0]!["adrLines"] = [1306, 2019]), /adrLines\.1: 2019 is not a line of the design as C0 landed it \(1 to 2018\)/);
    refuses((j) => (j.entries[0]!["cites"] = [0]), /cites\.0: 0 is not a line/);
    refuses((j) => (j.entries[0]!["cites"] = [1287.5]), /cites\.0: 1287\.5 is not a line/);
  });

  it("filedBeforeStep and every step are steps of ADR-089", () => {
    expect(ADR_089_STEP_IDS).toEqual(["0", "1", "2", "3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10", "11"]);
    refuses((j) => (j.entries[0]!["filedBeforeStep"] = "12"), /filedBeforeStep: "12" is not a step of ADR-089/);
    refuses((j) => (j.entries[0]!["steps"] = ["2", "5c"]), /steps\.1: "5c" is not a step of ADR-089/);
  });

  it("no step an entry reads at comes before its filedBeforeStep (review CT-F8)", () => {
    refuses((j) => (j.entries[0]!["steps"] = ["1", "2", "3"]), /^entries\.0\.steps\.0: step 1 comes before filedBeforeStep 2; an entry reads only at the step it was filed before and later ones$/);
    refuses((j) => (j.entries[0]!["filedBeforeStep"] = "5a"), /^entries\.0\.steps\.1: step 3 comes before filedBeforeStep 5a/);
    // AM-1 as filed: before step 2, read at steps 2 to 10.
    const j = copy();
    expect(amendmentsProblems(j, filing())).toEqual([]);
    expect([j.entries[0]!["filedBeforeStep"], (j.entries[0]!["steps"] as string[])[0]]).toEqual(["2", "2"]);
  });

  it("every arm in a base map is an arm of this build, mapped from a step the entry reads at", () => {
    refuses((j) => ((ruleOf(j)["bases"] as Record<string, Record<string, string>>)["2"]!["B9"] = "A1"), /bases\.2\.B9: not an arm of this build/);
    refuses((j) => ((ruleOf(j)["bases"] as Record<string, Record<string, string>>)["2"]!["B1"] = "A99"), /bases\.2\.B1: its base "A99" is not an arm of this build/);
    refuses((j) => ((ruleOf(j)["bases"] as Record<string, unknown>)["12"] = { B1: "A1" }), /bases\.12: not a step of ADR-089/);
    refuses((j) => ((ruleOf(j)["bases"] as Record<string, unknown>)["11"] = { B1: "A1" }), /bases\.11: a base map for a step the entry does not read at/);
    refuses((j) => ((ruleOf(j)["bases"] as Record<string, Record<string, string>>)["2"]!["B1"] = "B1"), /an arm is not its own base/);
  });

  it("a guard entry carries the rule the harness reads", () => {
    refuses((j) => (ruleOf(j)["statistic"] = "worstSet"), /rule\.statistic: must be "pooledZ"/);
    refuses((j) => (ruleOf(j)["zLeague"] = "2"), /rule\.zLeague: must be a finite number/);
    refuses((j) => delete ruleOf(j)["bases"], /rule\.bases: must map at least one step/);
    refuses((j) => (ruleOf(j)["breachIf"] = "atLeast"), /rule\.breachIf: must be "greaterThan"/);
  });

  it("every field of an entry, and the owner's word as null or with its ts", () => {
    refuses((j) => delete j.entries[0]!["reason"], /entries\.0\.reason: missing/);
    refuses((j) => (j.entries[0]!["note"] = "x"), /entries\.0\.note: not a field of an entry/);
    refuses((j) => (j.entries[0]!["ownersWord"] = "yes"), /ownersWord: must be null/);
    const j = copy();
    j.entries[0]!["ownersWord"] = { ts: "2026-10-27T02:28:46Z", text: "Yes" };
    expect(amendmentsProblems(j, filing())).toEqual([]);
  });
});

describe("loading and the pin", () => {
  it("an appended valid entry validates, but the file is refused until the pin moves with it (append-only)", () => {
    const j = copy();
    // A stand-in guard entry after the filed ones (the shape AM-3 will have), with a step-3 map of step-2 arms.
    const next = `AM-${String(j.entries.length + 1)}`;
    const standIn = JSON.parse(JSON.stringify(j.entries[0])) as Record<string, unknown>;
    standIn["id"] = next;
    standIn["filedBeforeStep"] = "3";
    standIn["steps"] = ["3", "4", "5a", "5b", "6", "7", "8a", "8b", "9", "10"];
    (standIn["rule"] as Record<string, unknown>)["bases"] = { "3": { B3: "A1" } };
    j.entries.push(standIn);
    expect(amendmentsProblems(j, filing())).toEqual([]);
    const path = join(tmp, "appended.json");
    writeFileSync(path, JSON.stringify(j, null, 2));
    expect(() => openAmendments(path, filing())).toThrow(new RegExp(`digests to fnv1a:[0-9a-f]{8}, not the pin ${AMENDMENTS_DIGEST}: an amendment is append-only; file a new named entry`));
    const opened = openAmendments(path, filing(), amendmentsDigest(j));
    expect(guardFor(opened, "3").entry.id).toBe(next);
    expect(guardFor(opened, "2").entry.id).toBe("AM-1");
    // Step 2's view does not see it: its pin and its guard are as before.
    expect(openAmendmentsAtStep(path, filing(), "2", STEP2_AMENDMENTS_DIGEST).entries.map((e) => e.id)).toEqual(["AM-1"]);
  });

  it("refuses a missing file, a file that is not JSON, and an edited one", () => {
    expect(() => loadAmendments(join(tmp, "none.json"), filing())).toThrow(/does not load/);
    const bad = join(tmp, "bad.json");
    writeFileSync(bad, "{ not json");
    expect(() => loadAmendments(bad, filing())).toThrow(/does not load/);
    const j = copy();
    ruleOf(j)["zLeague"] = 2.5;
    const edited = join(tmp, "edited.json");
    writeFileSync(edited, JSON.stringify(j));
    expect(() => openAmendments(edited, filing())).toThrow(/an amendment is append-only/);
  });

  it("names the entries a file holds when one is asked for that it does not", () => {
    const ids = committed().entries.map((e) => e.id);
    const next = `AM-${String(ids.length + 1)}`;
    expect(() => entryOf(committed(), next)).toThrow(`holds no ${next} (it holds ${ids.join(", ")})`);
    expect(() => guardRuleOf({ ...entryOf(committed(), "AM-1"), supersedes: ["guard.mix"] })).toThrow(/not the guard/);
  });
});

// --- ADR-089 step 5: AM-8, AM-9 and AM-10 (plan section 9 commits 2 and 3; filing.md sections 3 to 5) -----

/**
 * AM-8 as step 5's filing states it (`filing.md` §3.2), verbatim. The committed entry is this text but
 * for one sentence of its reason, the chance figure computed before filing (`AM8_CHANCE`).
 */
const AM8_FILED = {
  "id": "AM-8",
  "name": "the guard at step 5: the clean-pocket build against the s4 clean bench, the checklist on the league against step 4's design, and the clock alone",
  "filedBeforeStep": "5a",
  "steps": [
    "5a",
    "5b"
  ],
  "supersedes": [
    "guard.mix",
    "guard.byClass",
    "s5a.int"
  ],
  "untouched": [
    "acc.intGuard",
    "guard.onTheRun.clean",
    "guard.onTheRun.pressured",
    "guard.removedClass"
  ],
  "defaults": [
    "D9",
    "D28"
  ],
  "adrLines": [
    1306,
    1308,
    1053
  ],
  "cites": [
    945,
    946,
    1049,
    1051,
    1159,
    1287
  ],
  "record": "ADR-089 Appendix I, I.10",
  "reason": "AM-1 (Appendix F, F.11) reads the guard at steps 2 to 10 against the previous step's arm and requires each later step's map filed as a named entry before that step's arms run; this is step 5's, for both halves. At 5a the arms run on the clean bench, which step 4 never played, so the base is the step-4 build on that bench (E0), played fresh and twice in separate processes with identical stream digests; its decisions reproduce step 0's bench exactly and its release adds the motion. The graded 5a pair is the build that can become the game, pocket-1.s5a on the bench (E9), against E0, on both leagues. At 5b the map prices the checklist where throws on the run have a base, pocket-1.s5a on the league (F5) against step 4's design (D1), and the clock alone, the selection's winner restamped (F0) against F5; when F0's dials equal F5's (the winner is S theta 11) that pair compares a build with itself and is skipped by rule. AM-1 left s5a.int to an entry filed before 5a naming its base: its base is E0 and it is E9's by-class reading under this rule, so the clause and the guard cannot disagree on one pair; its filed reading is printed beside. Section 8 says each change is priced at its step under the guard: the checklist and the floor are priced at 5a on the bench and at 5b on the league, the clock at 5b; the alone arms (E1 to E8, E10) are printed beside, unguarded. This entry files step 5's class view, one classifier applied to both sides of every step-5 pair (steps 1 to 4 keep theirs, so their re-grades do not move): CLEAN_EXPIRY is an aimed throw, not on the run, not a CHECKDOWN decision, whose last pocket status at or before the decision is CLEAN, whose best read at the decision is below the normal bar and at 30 or more. On E0 and D1 these are today's clean desperation throws with someone at 30 or more, the very situation D23 changes, so D23's class has a like-for-like base; E0's clean desperation throws with best below 30 stay DESPERATION's clean part and are the removed class (s5a.removedClass). ON_THE_RUN has no base on the bench: it is reported at 5a against the real out-of-pocket rates (2.11% clean, 3.25% pressured) and graded at 5b on F5 against D1, which has escapes. The release clock is each arm's own, raw seconds on both sides. With nothing changed, three graded pairs at AM-1's 4.8% each stop the step by chance at most about 14% of the time (about 9% when F0 against F5 is skipped), less on shared seeds; the exact figure on the classes actually scored is computed on the step-5 harness before filing and printed in I.10. A breach stops the step and goes to the owner with both seed sets (D9).",
  "ownersWord": null,
  "rule": {
    "base": "previousStepArm",
    "pricingBase": "previousStepPricingArm",
    "bases": {
      "5a": {
        "E9": "E0"
      },
      "5b": {
        "F5": "D1",
        "F0": "F5"
      }
    },
    "laterBases": "filed as a named entry before that step's arms run",
    "gradedArms": "every arm in the step's map",
    "replayMustEqualPreviousRecords": true,
    "freshBases": {
      "E0": "no earlier record holds the s4 clean bench: played fresh and twice in separate processes, identical stream digests required, both sets, both leagues"
    },
    "skipEqualDials": true,
    "classView": "S5",
    "allowance": "filed",
    "se": "binomialIndependent",
    "statistic": "pooledZ",
    "seedSets": [
      1,
      2
    ],
    "zLeague": 2.0,
    "zClass": 3.0,
    "breachIf": "greaterThan",
    "zSetSE0": 0,
    "classes": "GUARD_CLASSES",
    "reportedSplits": {
      "DESPERATION": [
        "DIRTY",
        "CLEAN"
      ],
      "PROGRESSION": [
        "AFTER_CLEAN_MOVE",
        "OTHER"
      ],
      "CLEAN_EXPIRY": [
        "AFTER_CLEAN_MOVE",
        "OTHER"
      ],
      "ON_THE_RUN": [
        "CLEAN_BREAKOUT",
        "PRESSURED"
      ]
    },
    "dirtyPocket": "lastStatusAtOrBeforeRelease",
    "onCompositionClassBreach": [
      "DESPERATION",
      "CHECKDOWN"
    ],
    "reportFiledReading": true,
    "reportMinimumExcess": true,
    "reportPairedSE": true,
    "cumulative": {
      "design": "A0",
      "pricing": "A14",
      "graded": false
    },
    "acceptedState": {
      "design": "A1",
      "pricing": "A11",
      "fromStep": "3",
      "graded": false
    }
  }
} as const;

/** AM-8's chance sentence as the filing drafted it, and as filed with the figure (ADR-089 Appendix I, I.10). */
const AM8_CHANCE = {
  drafted:
    "With nothing changed, three graded pairs at AM-1's 4.8% each stop the step by chance at most about 14% of the time (about 9% when F0 against F5 is skipped), less on shared seeds; the exact figure on the classes actually scored is computed on the step-5 harness before filing and printed in I.10.",
  filed:
    "With nothing changed, this map stops the step by chance about 14% of the time (13.9%; 9.3% when F0 against F5 is skipped), less on shared seeds: computed before filing as AM-6's figure was, with AM-1's statistic, step 4's records for D1 and the measured s4 clean bench for E0 standing in for step 5's, on the classes step 5's view scores; I.10 gives the method.",
} as const;

/** The committed entry's index (ids run AM-1, AM-2, ...): AM-8 is the eighth. */
const AM8_AT = 7;

describe("ADR-089 step 5: AM-8, the guard at step 5, and its optional guard rule fields (classView, freshBases, skipEqualDials, reportedSplits)", () => {
  /** A copy of the committed file with AM-8's rule edited. */
  const withAm8 = (edit: (rule: Record<string, unknown>) => void = () => undefined): ReturnType<typeof copy> => {
    const j = copy();
    expect(j.entries[AM8_AT]!["id"]).toBe("AM-8");
    edit(j.entries[AM8_AT]!["rule"] as Record<string, unknown>);
    return j;
  };
  const refusesAm8 = (edit: (rule: Record<string, unknown>) => void, problem: RegExp): void => {
    const problems = amendmentsProblems(withAm8(edit), filing());
    expect(problems.some((p) => problem.test(p)), `wanted ${String(problem)}, got:\n${problems.join("\n")}`).toBe(true);
  };
  const opened = (): AmendmentsFile => openAmendments(PATH, filing());

  it("is filed as its filing states it but for the chance sentence, which carries the figure computed before filing; the file validates under its pin", () => {
    const am8 = JSON.parse(JSON.stringify(entryOf(committed(), "AM-8"))) as Record<string, unknown>;
    const filed = JSON.parse(JSON.stringify(AM8_FILED)) as Record<string, unknown>;
    expect(String(filed["reason"]).split(AM8_CHANCE.drafted)).toHaveLength(2);
    expect(am8["reason"]).toBe(String(filed["reason"]).replace(AM8_CHANCE.drafted, AM8_CHANCE.filed));
    expect({ ...am8, reason: "" }).toEqual({ ...filed, reason: "" });
    expect(am8).toMatchObject({ filedBeforeStep: "5a", steps: ["5a", "5b"], ownersWord: null, record: "ADR-089 Appendix I, I.10" });
    expect(am8["supersedes"]).toEqual(["guard.mix", "guard.byClass", "s5a.int"]);
    expect(amendmentsProblems(committed(), filing())).toEqual([]);
    expect(amendmentsProblems(withAm8(), filing())).toEqual([]);
    expect(amendmentsDigest(committed())).toBe(PINNED_DIGEST);
  });

  it("is AM-1's rule but for bases, classView, freshBases, skipEqualDials and reportedSplits", () => {
    const am1 = ruleOf(copy());
    const am8 = JSON.parse(JSON.stringify(entryOf(committed(), "AM-8").rule)) as Record<string, unknown>;
    expect(am8).toEqual(JSON.parse(JSON.stringify(AM8_FILED.rule)));
    // The composition breach classes stay AM-1's (filing.md §3).
    expect(am8["onCompositionClassBreach"]).toEqual(["DESPERATION", "CHECKDOWN"]);
    const NEW = ["bases", "classView", "freshBases", "skipEqualDials", "reportedSplits"];
    const differ = [...new Set([...Object.keys(am1), ...Object.keys(am8)])].filter((k) => JSON.stringify(am1[k]) !== JSON.stringify(am8[k])).sort();
    expect(differ).toEqual([...NEW].sort());
    for (const k of ["classView", "freshBases", "skipEqualDials"]) expect(k in am1, `AM-1 carries no ${k}`).toBe(false);
    // AM-1 reports DESPERATION's halves; AM-8 keeps them and adds three classes' splits.
    expect(am1["reportedSplits"]).toEqual({ DESPERATION: ["DIRTY", "CLEAN"] });
    expect((am8["reportedSplits"] as Record<string, unknown>)["DESPERATION"]).toEqual(["DIRTY", "CLEAN"]);
    // AM-3 and AM-6 changed only the bases (filing §3.3).
    const j = copy();
    for (const id of ["AM-3", "AM-6"]) {
      const r = j.entries.find((e) => e["id"] === id)!["rule"] as Record<string, unknown>;
      expect(Object.keys(r).filter((k) => JSON.stringify(r[k]) !== JSON.stringify(am1[k])), id).toEqual(["bases"]);
    }
  });

  it("is the guard at 5a, and at 5b until AM-19 (FL2), read with step 5's class view; step 4's is AM-6's, read with throwClassOf", () => {
    const file = opened();
    // AM-19, filed before step 7 (K.15), maps the relocated 5b's guard; in the file as it stood before FL2, AM-8 maps 5b.
    const beforeFl2: AmendmentsFile = { ...file, entries: file.entries.slice(0, file.entries.findIndex((e) => e.id === "AM-18")) };
    for (const [step, f] of [["5a", file], ["5b", beforeFl2]] as const) {
      const g = guardWithView(f, step);
      expect(g.entry.id, step).toBe("AM-8");
      expect(guardFor(f, step).entry.id, step).toBe("AM-8");
      expect(g.view, step).toBe("S5");
      expect(g.classify, step).toBe(throwClassOfS5);
      expect(g.rule.freshBases, step).toEqual(AM8_FILED.rule.freshBases);
      expect(g.rule.skipEqualDials, step).toBe(true);
      expect(g.rule.reportedSplits, step).toEqual(AM8_FILED.rule.reportedSplits);
    }
    expect(guardWithView(file, "5a").bases).toEqual({ E9: "E0" });
    expect(guardWithView(beforeFl2, "5b").bases).toEqual({ F5: "D1", F0: "F5" });
    // Since FL2 the whole file's 5b guard is AM-19's: AM-8's two pairs restated, with three of step 7's second grading.
    expect(guardFor(file, "5b").entry.id).toBe("AM-19");
    expect(guardWithView(file, "5b").bases).toEqual({ F5: "D1", F0: "F5", H0W: "F0", J0W: "H0W", JFW: "H0W" });
    for (const [step, id] of [["2", "AM-1"], ["3", "AM-3"], ["4", "AM-6"]] as const) {
      const g = guardWithView(file, step);
      expect(g.entry.id, step).toBe(id);
      expect(g.view, step).toBeUndefined();
      expect(g.classify, step).toBe(throwClassOf);
    }
    // Step 4's view (AM-1 to AM-7) maps no step-5 guard: AM-8 is filed before 5a, so the view cuts it.
    const four = amendmentsAtStep(committed(), "4");
    expect(four.entries.map((e) => e.id)).toEqual(UP_TO_AM7);
    expect(() => guardWithView(four, "5a")).toThrow(/no filed amendment maps step 5a's guard bases/);
    expect(guardWithView(four, "4").entry.id).toBe("AM-6");
  });

  it("refuses a class view that is not one, or that maps a step before 5a", () => {
    refusesAm8((r) => (r["classView"] = "S6"), /entries\.7\.rule\.classView: must be one of S5 \(got "S6"\)/);
    refusesAm8((r) => (r["classView"] = 5), /entries\.7\.rule\.classView: must be one of S5 \(got 5\)/);
    refusesAm8((r) => (r["bases"] = { "4": { D1: "C1" }, "5a": { E9: "E0" } }), /entries\.7\.rule\.classView: S5 reads from step 5a; the rule maps step 4, which keeps the classes it was graded with/);
  });

  it("refuses freshBases that are empty, name no arm of this build, name an arm the maps do not use as a base, or say nothing", () => {
    refusesAm8((r) => (r["freshBases"] = {}), /entries\.7\.rule\.freshBases: must map at least one base arm to how it is played/);
    refusesAm8((r) => (r["freshBases"] = ["E0"]), /entries\.7\.rule\.freshBases: must map at least one base arm/);
    refusesAm8((r) => (r["freshBases"] = { E11: "played fresh" }), /entries\.7\.rule\.freshBases\.E11: not an arm of this build/);
    refusesAm8((r) => (r["freshBases"] = { E9: "played fresh" }), /entries\.7\.rule\.freshBases\.E9: not a base in the rule's maps/);
    refusesAm8((r) => (r["freshBases"] = { E0: "" }), /entries\.7\.rule\.freshBases\.E0: must say how it is played/);
  });

  it("refuses a skipEqualDials that is not a boolean", () => {
    refusesAm8((r) => (r["skipEqualDials"] = "yes"), /entries\.7\.rule\.skipEqualDials: must be true or false/);
    expect(amendmentsProblems(withAm8((r) => (r["skipEqualDials"] = false)), filing())).toEqual([]);
  });

  it("refuses reportedSplits naming a class or a split outside GUARD_REPORTED_SPLITS, an empty list, or a repeat", () => {
    expect(GUARD_REPORTED_SPLITS).toEqual(AM8_FILED.rule.reportedSplits);
    refusesAm8((r) => (r["reportedSplits"] = {}), /entries\.7\.rule\.reportedSplits: must map at least one class to its splits/);
    refusesAm8((r) => ((r["reportedSplits"] as Record<string, unknown>)["SACK"] = ["DIRTY"]), /entries\.7\.rule\.reportedSplits\.SACK: no split is read for this class/);
    refusesAm8((r) => ((r["reportedSplits"] as Record<string, unknown>)["DESPERATION"] = ["DIRTY", "LATE"]), /entries\.7\.rule\.reportedSplits\.DESPERATION: must list distinct splits of DIRTY, CLEAN/);
    refusesAm8((r) => ((r["reportedSplits"] as Record<string, unknown>)["ON_THE_RUN"] = []), /entries\.7\.rule\.reportedSplits\.ON_THE_RUN: must list distinct splits/);
    refusesAm8((r) => ((r["reportedSplits"] as Record<string, unknown>)["PROGRESSION"] = ["OTHER", "OTHER"]), /entries\.7\.rule\.reportedSplits\.PROGRESSION: must list distinct splits/);
    // A subset of a class's splits is allowed.
    expect(amendmentsProblems(withAm8((r) => (r["reportedSplits"] = { DESPERATION: ["CLEAN"] })), filing())).toEqual([]);
  });

  it("reads a rule without the fields as AM-1's: no view, nothing fresh, no pair skipped", () => {
    const am1 = guardFor(committed(), "2").rule;
    expect(guardClassView(am1)).toBeUndefined();
    expect(guardClassifier(am1)).toBe(throwClassOf);
    expect(isFreshBase(am1, "E0")).toBe(false);
    expect(skipsEqualDials(am1, "fnv1a:00000001", "fnv1a:00000001")).toBe(false);
  });
});

describe("ADR-089 step 5: AM-9, step 5a's readings (Appendix I, I.11; filing.md §4.1)", () => {
  it("supersedes s5a.under1, s5a.over35 and s5a.cleanOuts for their reading only; with AM-8's s5a.int every s5a clause is named; filed before 5a, read at 5a, shown, not asked", () => {
    const am9 = entryOf(committed(), "AM-9");
    const clauses = filing().bands.clauses;
    const ids = new Set(clauses.map((c) => c.id));
    expect(am9.supersedes).toEqual(["s5a.under1", "s5a.over35", "s5a.cleanOuts"]);
    for (const id of [...am9.supersedes, ...am9.untouched]) expect(ids.has(id), id).toBe(true);
    // Every s5a clause is superseded or untouched here, but s5a.int, which AM-8 supersedes.
    const named = [...am9.supersedes, ...am9.untouched, ...entryOf(committed(), "AM-8").supersedes].filter((id) => id.startsWith("s5a."));
    expect([...new Set(named)].sort()).toEqual(clauses.filter((c) => c.step === "5a").map((c) => c.id).sort());
    expect(am9.untouched).toContain("s10.dial.deltas");
    expect(am9.untouched).toContain("s10.fittingOrder");
    expect(am9.filedBeforeStep).toBe("5a");
    expect(am9.steps).toEqual(["5a"]);
    expect(am9.defaults).toEqual(["D23", "D25", "D26", "D27", "D33"]);
    expect(am9.ownersWord, "Orchestrator defaults and readings: shown, not asked").toBeNull();
    expect(am9.record).toBe("ADR-089 Appendix I, I.11");
  });

  it("carries no guard rule, and files the fit rule before the fit runs: three dials, 19 offsets, the clean attempts row, the estimate and its tie rule", () => {
    const am9 = entryOf(committed(), "AM-9");
    expect(() => guardRuleOf(am9)).toThrow(/AM-9 supersedes s5a\.under1, s5a\.over35, s5a\.cleanOuts, not the guard/);
    expect(Object.keys(am9.rule)).toEqual(["readings"]);
    const r = am9.rule["readings"] as Record<string, string>;
    expect(Object.keys(r).filter((k) => k.startsWith("fit."))).toEqual(["fit.dials", "fit.grid", "fit.target", "fit.population", "fit.bench", "fit.method", "fit.approximation", "fit.record", "fit.withdrawn"]);
    expect(r["fit.dials"]).toMatch(/^qb\.readSystem\.HALF_FIELD\.budgetDeltaSeconds, FULL_FIELD and CONCEPT, and nothing else\. Today -0\.5, \+1\.0 and -1\.0 s\.$/);
    expect(r["fit.grid"]).toMatch(/^Offsets from today's values, -1\.5 to \+3\.0 s in 0\.25 s steps \(19 values\)\./);
    expect(r["fit.target"]).toContain("0.5, 5.8, 14.3, 26.2, 23.4, 15.5, 7.9, 3.1, 1.2, 0.8, 1.1 percent, which sum to 99.8 as printed and are renormalized to 100");
    expect(r["fit.method"]).toContain("(6,859 combinations)");
    expect(r["fit.record"]).toMatch(/^reports\/adr-089-step5a\.fit\.json, format adr-089-step5a-fit\/v1, written once by pocket --step 5a --fit, which refuses to overwrite it/);
    expect(r["reset"]).toMatch(/^1\.0 s, CHOSEN by D33 and never fitted\./);
    // Step 5a's guard is AM-8's, and the relocated 5b's AM-19's since FL2 (AM-8's until then); AM-9 and AM-10 file readings only.
    expect(guardFor(committed(), "5a").entry.id).toBe("AM-8");
    expect(guardFor(committed(), "5b").entry.id).toBe("AM-19");
  });
});

describe("ADR-089 step 5: AM-10, step 5b's readings (Appendix I, I.12; filing.md §5)", () => {
  it("supersedes s5b.binsTwiceFtn only, names every other s5b clause untouched, and widens no acceptance clause; filed before 5a, read at 5b and 10", () => {
    const am10 = entryOf(committed(), "AM-10");
    const clauses = filing().bands.clauses;
    const byId = new Map(clauses.map((c) => [c.id, c]));
    expect(am10.supersedes).toEqual(["s5b.binsTwiceFtn"]);
    for (const id of [...am10.supersedes, ...am10.untouched]) expect(byId.has(id), id).toBe(true);
    expect([...am10.supersedes, ...am10.untouched].filter((id) => id.startsWith("s5b.")).sort()).toEqual(clauses.filter((c) => c.step === "5b").map((c) => c.id).sort());
    // mr.bin20.raw and acc.liveWonRep.push are acceptance clauses: untouched, never superseded (§6.10).
    for (const id of ["mr.bin20.raw", "mr.unblockedPressures", "mr.unblockedShare", "mr.unblockedMen", "acc.liveWonRep.push"]) {
      expect(byId.get(id)!.step, id).toBe("acceptance");
      expect(am10.untouched, id).toContain(id);
    }
    expect(am10.filedBeforeStep).toBe("5a");
    expect(am10.steps).toEqual(["5b", "10"]);
    expect(am10.defaults).toEqual(["D1", "D6", "D31"]);
    expect(am10.record).toBe("ADR-089 Appendix I, I.12");
    expect(() => guardRuleOf(am10)).toThrow(/AM-10 supersedes s5b\.binsTwiceFtn, not the guard/);
  });

  it("records the owner's word as I.9 gives it: Accept at 2026-11-07T18:22:30Z, the fallback curve standing for 5b's selection", () => {
    const am10 = entryOf(committed(), "AM-10");
    const word = am10.ownersWord as Record<string, unknown>;
    expect(word["ts"]).toBe("2026-11-07T18:22:30Z");
    expect(word["words"]).toBe("Accept");
    const reading = word["reading"] as Record<string, unknown>;
    expect(reading["record"]).toBe("ADR-089 Appendix I, I.9 item 1");
    expect(reading["words"]).toBe("The falling curve's fallback (default D1) stands for step 5b's selection either way.");
    const adr = readFileSync(join(PKG, "../../docs/decisions/ADR-089-the-pocket-on-a-real-clock.md"), "utf8");
    const i9 = adr.slice(adr.indexOf("### I.9 The owner's answers"));
    expect(i9).toContain("At 2026-11-07 18:22:30Z the owner answered the miss card (posted 2026-11-07 18:16Z");
    expect(i9).toContain(String(reading["words"]));
    const r = am10.rule["readings"] as Record<string, string>;
    expect(Object.keys(r)).toEqual(["selectionCurve", "selectionLeague", "scorable", "selectionSeeds", "ifL", "s5b.arm", "graded", "reported", "s5b.clockExpired", "acc.liveWonRep.push.L", "missSplit", "secondProcess", "step10", "seedSets"]);
    expect(r["selectionCurve"]).toMatch(/^At 5b the pressured-by-release curve \(the filed fallback, D1\) selects/);
    expect(r["acc.liveWonRep.push.L"]).toMatch(/at most 0 on each league and seed set, from step 1's count/);
  });
});

// --- ADR-089 step 6: K0 (step-6 plan §3.1 items 1 and 4) and AM-11 and AM-12, filed before step 6 ---------

/**
 * AM-12, the guard at step 6, as `filing.md` §3.2 states it (its final proposed text, the JSON block
 * copied byte for byte), and as it is filed (ADR-089 Appendix J, J.10). Its own digest on this text is
 * `fnv1a:20b00b24` (MEASURED in the planning, `measure/validate-final-out.json`, and pinned above).
 */
const AM12_FILING = {
  "id": "AM-12",
  "name": "the guard at step 6: the outs against pocket-1.s5a on the league, and the 5a checklist on the league against step 4's design restated from AM-8",
  "filedBeforeStep": "6",
  "steps": ["6"],
  "supersedes": ["guard.mix", "guard.byClass"],
  "untouched": ["acc.intGuard", "guard.onTheRun.clean", "guard.onTheRun.pressured", "guard.removedClass"],
  "defaults": ["D9", "D28"],
  "adrLines": [1306, 1308],
  "cites": [947, 1063, 1287, 1552, 1555],
  "record": "ADR-089 Appendix J, J.10",
  "reason": "AM-1 (Appendix F, F.11) reads the guard at steps 2 to 10 against the previous step's arm and requires each later step's map filed as a named entry before that step's arms run; this is step 6's, filed with AM-11 before any step-6 arm plays, F5 included. In the played order (AM-11) the previous step is 5a, and step 6 builds on pocket-1.s5a on the league (F5), which no record holds: step 5a ran on the clean bench, and AM-8 maps F5 against step 4's design (D1) only at 5b, which now plays after step 7. So this map grades two pairs at step 6: the outs, pocket-1.s6 (H0), against F5; and the 5a checklist on the league, F5 against D1, restated from AM-8 so step 6 does not build on a pair nobody has read. The two pairs share F5's draw. F5 is played fresh, twice in separate processes, with identical stream digests. D1 replays step 4's records, except the generated league's seed set 2, which is dated history on trees with AB-L (Appendix I, I.13): it is re-played, its move printed, and never a fault. Every other rule value is AM-8's, step 5's class view included. Section 8 prices each change at its step, so each part alone, the probes, the information arms, the mirrored arm and every bench arm are printed beside, unguarded, each with its Z. With nothing changed this map stops the step by chance about 10% of the time (9.6%; 9.7% and 9.9% on two more seed offsets), computed before filing as AM-8's figure was: AM-1's statistic, 100,000 trials, step 4's records for D1 standing in for all three arms, on the classes step 5's view scores; J.10 gives the method. A breach stops the step and goes to the owner with both seed sets (D9). How the outs are read is AM-13's.",
  "ownersWord": null,
  "rule": {
    "base": "previousStepArm",
    "pricingBase": "previousStepPricingArm",
    "bases": {
      "6": {
        "H0": "F5",
        "F5": "D1"
      }
    },
    "laterBases": "filed as a named entry before that step's arms run",
    "gradedArms": "every arm in the step's map",
    "replayMustEqualPreviousRecords": true,
    "freshBases": {
      "F5": "no committed record holds pocket-1.s5a on the league (step 5a ran on the clean bench, and AM-8's 5b map plays after step 7): played fresh and twice in separate processes, identical stream digests required, both sets, both leagues; its overlay digest equals POCKET_1_S5A_DIGEST"
    },
    "replayExceptions": [
      {
        "arm": "D1",
        "league": "gen",
        "seedSet": 2,
        "record": "ADR-089 Appendix I, I.13",
        "how": "dated history on trees with AB-L: re-played, its move from step 4's record printed beside, never a fault; the pair F5 against D1 reads the re-played D1 on that set"
      }
    ],
    "skipEqualDials": true,
    "classView": "S5",
    "allowance": "filed",
    "se": "binomialIndependent",
    "statistic": "pooledZ",
    "seedSets": [1, 2],
    "zLeague": 2.0,
    "zClass": 3.0,
    "breachIf": "greaterThan",
    "zSetSE0": 0,
    "classes": "GUARD_CLASSES",
    "reportedSplits": {
      "DESPERATION": ["DIRTY", "CLEAN"],
      "PROGRESSION": ["AFTER_CLEAN_MOVE", "OTHER"],
      "CLEAN_EXPIRY": ["AFTER_CLEAN_MOVE", "OTHER"],
      "ON_THE_RUN": ["CLEAN_BREAKOUT", "PRESSURED"]
    },
    "dirtyPocket": "lastStatusAtOrBeforeRelease",
    "onCompositionClassBreach": ["DESPERATION", "CHECKDOWN"],
    "reportFiledReading": true,
    "reportMinimumExcess": true,
    "reportPairedSE": true,
    "cumulative": {
      "design": "A0",
      "pricing": "A14",
      "graded": false
    },
    "acceptedState": {
      "design": "A1",
      "pricing": "A11",
      "fromStep": "3",
      "graded": false
    }
  }
} as const;

/** AM-11's and AM-12's places in the committed file (entries 10 and 11). */
const AM11_AT = 10;
const AM12_AT = 11;

/** The committed file cut to the entries filed before step 6 (AM-1 to AM-10), as it stood before AM-11 and AM-12. */
const beforeStep6 = (): AmendmentsFile => {
  const j = copy();
  j.entries = j.entries.slice(0, AM11_AT);
  return j as unknown as AmendmentsFile;
};

describe("ADR-089 step 6 (K0): every lookup of a step's place reads the played order (plan §3.1 item 1)", () => {
  it("is the step ids with 5b moved after step 7: the same steps, and 0 to 5a and 8a to 11 at the same place", () => {
    expect([...ADR_089_PLAYED_ORDER]).toEqual(["0", "1", "2", "3", "4", "5a", "6", "7", "5b", "8a", "8b", "9", "10", "11"]);
    expect([...ADR_089_PLAYED_ORDER].sort()).toEqual([...ADR_089_STEP_IDS].sort());
    for (const step of ADR_089_STEP_IDS) {
      expect(playedIndexOf(step), step).toBe(ADR_089_PLAYED_ORDER.indexOf(step));
      if (!["5b", "6", "7"].includes(step)) expect(playedIndexOf(step), step).toBe(ADR_089_STEP_IDS.indexOf(step));
    }
    // Only 5b, 6 and 7 move: 5b comes before 6 in the ids and after 7 in play.
    expect(ADR_089_STEP_IDS.indexOf("5b")).toBeLessThan(ADR_089_STEP_IDS.indexOf("6"));
    expect(playedIndexOf("5b")).toBeGreaterThan(playedIndexOf("7"));
    expect(playedIndexOf("5b")).toBeLessThan(playedIndexOf("8a"));
  });

  it("leaves every view of a step already played where it was: 2, 3, 4 and 5a digest as before with AM-11 and AM-12 filed, exactly as without them", () => {
    for (const file of [committed(), beforeStep6()]) {
      expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
      for (const step of ["0", "1"] as const) expect(amendmentsAtStep(file, step).entries, step).toEqual([]);
    }
    // Before AM-11 and AM-12, the whole file was 5a's view; with them, it is not.
    expect(amendmentsDigest(beforeStep6())).toBe(STEP5A_VIEW_DIGEST);
    expect(amendmentsDigest(committed())).toBe(PINNED_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("an entry filed before step 6 reads at 5b and sits in the views of 6, 7, 5b and every later step, never in 5a's", () => {
    const j = committed();
    const ids = (step: (typeof ADR_089_STEP_IDS)[number]): readonly string[] => amendmentsAtStep(j, step).entries.map((e) => e.id);
    expect(ids("5a")).toEqual(UP_TO_AM10);
    expect(ids("6")).toEqual(UP_TO_AM14);
    expect(ids("7")).toEqual(UP_TO_AM21);
    for (const step of ["5b", "8a", "8b", "9", "10", "11"] as const) expect(ids(step), step).toEqual(step === "5b" ? UP_TO_AM26 : step === "8a" ? UP_TO_AM28 : step === "8b" ? UP_TO_AM29 : step === "9" ? UP_TO_AM30 : UP_TO_AM34);
    expect(entryOf(j, "AM-11").steps).toContain("5b");
    // The same entry is refused where it reads at a step played before the one it is filed before.
    const early = copy();
    early.entries[AM11_AT]!["steps"] = ["5a", "6"];
    expect(amendmentsProblems(early, filing())).toEqual(["entries.10.steps.0: step 5a comes before filedBeforeStep 6; an entry reads only at the step it was filed before and later ones"]);
    // An entry filed before 5b may not read at 6 or 7, which play before it.
    const late = copy();
    late.entries[AM11_AT]!["filedBeforeStep"] = "5b";
    late.entries[AM11_AT]!["steps"] = ["5b", "7"];
    expect(amendmentsProblems(late, filing())).toEqual(["entries.10.steps.1: step 7 comes before filedBeforeStep 5b; an entry reads only at the step it was filed before and later ones"]);
  });

  it("a rule.amends target is filed before the same step or one played earlier: an entry filed before 5b may amend one filed before 6, not the reverse", () => {
    // The stand-in is the next entry, so its id and index follow the file's length.
    const next = copy().entries.length;
    const amending = (targetStep: string, ownStep: string): ReturnType<typeof copy> => {
      const j = copy();
      const target = j.entries[AM11_AT]!;
      target["filedBeforeStep"] = targetStep;
      target["steps"] = [targetStep];
      target["rule"] = { readings: { text: "the stand-in's words" } };
      j.entries.push({
        ...(JSON.parse(JSON.stringify(target)) as Record<string, unknown>),
        id: `AM-${String(next + 1)}`,
        filedBeforeStep: ownStep,
        steps: [ownStep],
        rule: { amends: [{ entry: "AM-11", path: "rule.readings.text", was: "stand-in's", becomes: "amended" }] },
      });
      return j;
    };
    expect(amendmentsProblems(amending("6", "5b"), filing())).toEqual([]);
    expect(amendmentsProblems(amending("5b", "6"), filing())).toEqual([
      `entries.${String(next)}.rule.amends.0.entry: AM-11 is filed before step 5b, a later step than this entry's 6; an entry amends only one filed before the same step or an earlier one`,
    ]);
    // AM-10, filed before 5a, is amended by AM-11, filed before 6: the committed file validates.
    expect((entryOf(committed(), "AM-11").rule["amends"] as { entry: string }[]).map((a) => a.entry)).toEqual(["AM-10", "AM-10"]);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("a class view still reads from 5a: step 5's view may map 6 and 5b, never a step before 5a", () => {
    const j = copy();
    expect((j.entries[AM12_AT]!["rule"] as Record<string, unknown>)["classView"]).toBe("S5");
    expect(amendmentsProblems(j, filing())).toEqual([]);
    ((j.entries[AM12_AT]!["rule"] as Record<string, unknown>)["bases"] as Record<string, unknown>)["4"] = { D1: "C1" };
    j.entries[AM12_AT]!["steps"] = ["4", "6"];
    j.entries[AM12_AT]!["filedBeforeStep"] = "4";
    expect(amendmentsProblems(j, filing())).toContain("entries.11.rule.classView: S5 reads from step 5a; the rule maps step 4, which keeps the classes it was graded with");
  });
});

describe("ADR-089 step 6: the guard rule's replayExceptions (K0, plan §3.1 item 4, §7.2) and AM-12, the guard at step 6 (J.10)", () => {
  const refusesAm12 = (edit: (rule: Record<string, unknown>) => void, problem: RegExp): void => {
    const j = copy();
    edit(j.entries[AM12_AT]!["rule"] as Record<string, unknown>);
    const problems = amendmentsProblems(j, filing());
    expect(problems.some((p) => problem.test(p)), `wanted ${String(problem)}, got:\n${problems.join("\n")}`).toBe(true);
    expect(() => validateAmendments(j, filing())).toThrow(AmendmentsValidationError);
  };

  it("AM-12 is filed as filing.md §3.2 states it, digests as the planning measured it, and maps step 6's guard: H0 on F5 and F5 on D1, read with step 5's class view", () => {
    expect(stableDigest(AM12_FILING)).toBe("fnv1a:20b00b24");
    const j = committed();
    expect(JSON.parse(JSON.stringify(entryOf(j, "AM-12")))).toEqual(AM12_FILING);
    expect(stableDigest(entryOf(j, "AM-12"))).toBe(ENTRY_PINS["AM-12"]);
    expect(j.entries[AM12_AT]!.id).toBe("AM-12");
    expect(amendmentsProblems(j, filing())).toEqual([]);
    const g = guardWithView(j, "6");
    expect(g.entry.id).toBe("AM-12");
    expect(g.bases).toEqual({ H0: "F5", F5: "D1" });
    expect(g.view).toBe("S5");
    expect(g.classify).toBe(throwClassOfS5);
    expect(isFreshBase(g.rule, "F5")).toBe(true);
    expect(isFreshBase(g.rule, "D1")).toBe(false);
    // AM-8 still maps 5a, and mapped 5b until AM-19 (K.15) mapped the relocated 5b; AM-12 reads at step 6 only.
    expect(guardFor(j, "5a").entry.id).toBe("AM-8");
    expect(guardFor(j, "5b").entry.id).toBe("AM-19");
    expect(guardFor({ ...j, entries: j.entries.slice(0, j.entries.findIndex((e) => e.id === "AM-19")) }, "5b").entry.id).toBe("AM-8");
    expect(AM12_FILING.steps).toEqual(["6"]);
    expect(guardFor(j, "6").entry.id).toBe("AM-12");
    // Step 7's guard is AM-16's (K.12), filed before step 7; before it no entry mapped step 7's.
    expect(guardFor(j, "7").entry.id).toBe("AM-16");
    expect(() => guardFor({ ...j, entries: j.entries.slice(0, j.entries.findIndex((e) => e.id === "AM-16")) }, "7")).toThrow(/no filed amendment maps step 7's guard bases/);
    // Before AM-12 no entry mapped step 6's guard.
    expect(() => guardFor(beforeStep6(), "6")).toThrow(/no filed amendment maps step 6's guard bases/);
  });

  it("is AM-8's rule but for bases, freshBases and replayExceptions (I.10's pattern), in AM-8's key order with replayExceptions after freshBases", () => {
    const am8 = JSON.parse(JSON.stringify(entryOf(committed(), "AM-8").rule)) as Record<string, unknown>;
    const am12 = JSON.parse(JSON.stringify(AM12_FILING.rule)) as Record<string, unknown>;
    const differ = [...new Set([...Object.keys(am8), ...Object.keys(am12)])].filter((k) => JSON.stringify(am8[k]) !== JSON.stringify(am12[k])).sort();
    expect(differ).toEqual(["bases", "freshBases", "replayExceptions"]);
    expect("replayExceptions" in am8).toBe(false);
    const order = Object.keys(am8);
    order.splice(order.indexOf("freshBases") + 1, 0, "replayExceptions");
    expect(Object.keys(am12)).toEqual(order);
    expect(am12["bases"]).toEqual({ "6": { H0: "F5", F5: "D1" } });
    // F5 against D1 restates AM-8's 5b pair; F5 is fresh in place of AM-8's E0.
    expect((am8["bases"] as Record<string, Record<string, string>>)["5b"]!["F5"]).toBe("D1");
    expect(Object.keys(am8["freshBases"] as object)).toEqual(["E0"]);
    expect(Object.keys(am12["freshBases"] as object)).toEqual(["F5"]);
    expect(am12["replayExceptions"]).toEqual([
      {
        arm: "D1",
        league: "gen",
        seedSet: 2,
        record: "ADR-089 Appendix I, I.13",
        how: "dated history on trees with AB-L: re-played, its move from step 4's record printed beside, never a fault; the pair F5 against D1 reads the re-played D1 on that set",
      },
    ]);
    // The entry's other fields are AM-8's where a guard entry keeps them.
    const am8Entry = entryOf(committed(), "AM-8");
    expect(AM12_FILING.untouched).toEqual(am8Entry.untouched);
    expect(AM12_FILING.defaults).toEqual(am8Entry.defaults);
    expect(AM12_FILING.supersedes).toEqual(["guard.mix", "guard.byClass"]);
    expect(AM12_FILING.ownersWord).toBeNull();
    expect(AM12_FILING.record).toBe("ADR-089 Appendix J, J.10");
    expect(AM12_FILING.reason).toContain("about 10% of the time (9.6%; 9.7% and 9.9% on two more seed offsets)");
  });

  it("replayExceptionOf reads AM-12's one exception, D1 on gen seed set 2, and nothing else; a rule without the field excepts nothing", () => {
    const rule = guardRuleOf(entryOf(committed(), "AM-12"));
    const x = replayExceptionOf(rule, "D1", "gen", 2);
    expect(x?.record).toBe("ADR-089 Appendix I, I.13");
    expect(x?.how).toMatch(/^dated history on trees with AB-L: re-played, its move from step 4's record printed beside, never a fault/);
    for (const [arm, league, set] of [["D1", "gen", 1], ["D1", "flat", 2], ["D1", "flat", 1], ["F5", "gen", 2], ["H0", "gen", 2]] as const) expect(replayExceptionOf(rule, arm, league, set), `${arm} ${league} ${String(set)}`).toBeUndefined();
    for (const id of ["AM-1", "AM-3", "AM-6", "AM-8"]) expect(replayExceptionOf(guardRuleOf(entryOf(committed(), id)), "D1", "gen", 2), id).toBeUndefined();
    expect([...REPLAY_EXCEPTION_LEAGUES]).toEqual(["flat", "gen"]);
  });

  it("refuses replayExceptions that are empty or not a list, on a rule that holds no replay to its records, or with an item that is not one", () => {
    refusesAm12((r) => (r["replayExceptions"] = []), /^entries\.11\.rule\.replayExceptions: must be a non-empty array of \{ arm, league, seedSet, record, how \}$/);
    refusesAm12((r) => (r["replayExceptions"] = { D1: "gen 2" }), /^entries\.11\.rule\.replayExceptions: must be a non-empty array/);
    refusesAm12((r) => (r["replayMustEqualPreviousRecords"] = false), /^entries\.11\.rule\.replayExceptions: the rule holds no replay to its records \(replayMustEqualPreviousRecords is not true\), so it has no replay to except$/);
    refusesAm12((r) => (r["replayExceptions"] = ["D1"]), /^entries\.11\.rule\.replayExceptions\.0: must be an object$/);
    const item = AM12_FILING.rule.replayExceptions[0];
    refusesAm12((r) => (r["replayExceptions"] = [{ ...item, why: "x" }]), /^entries\.11\.rule\.replayExceptions\.0\.why: not a field of a replay exception$/);
  });

  it("refuses an item whose arm is no arm, no base of the maps, or a fresh base; whose league or seed set is not one; or whose record or reading is empty; and an item named twice", () => {
    const item = AM12_FILING.rule.replayExceptions[0];
    const withItem = (x: Record<string, unknown>) => (r: Record<string, unknown>): void => {
      r["replayExceptions"] = [x];
    };
    refusesAm12(withItem({ ...item, arm: "Z9" }), /^entries\.11\.rule\.replayExceptions\.0\.arm: "Z9" is not an arm of this build$/);
    refusesAm12(withItem({ ...item, arm: "H0" }), /^entries\.11\.rule\.replayExceptions\.0\.arm: H0 is not a base in the rule's maps$/);
    refusesAm12(withItem({ ...item, arm: "F5" }), /^entries\.11\.rule\.replayExceptions\.0\.arm: F5 is played fresh \(freshBases\), so no record holds it and there is no replay to except$/);
    refusesAm12(withItem({ ...item, league: "both" }), /^entries\.11\.rule\.replayExceptions\.0\.league: must be one of flat, gen \(got "both"\)$/);
    refusesAm12(withItem({ ...item, seedSet: 3 }), /^entries\.11\.rule\.replayExceptions\.0\.seedSet: must be one of the rule's seed sets \[1,2\] \(got 3\)$/);
    refusesAm12(withItem({ ...item, seedSet: "2" }), /^entries\.11\.rule\.replayExceptions\.0\.seedSet: must be one of the rule's seed sets \[1,2\] \(got "2"\)$/);
    refusesAm12(withItem({ ...item, record: "" }), /^entries\.11\.rule\.replayExceptions\.0\.record: must name the record that explains it/);
    const { how: _how, ...noHow } = item;
    refusesAm12(withItem(noHow), /^entries\.11\.rule\.replayExceptions\.0\.how: must say how the replay is read instead/);
    refusesAm12((r) => (r["replayExceptions"] = [item, { ...item, how: "again" }]), /^entries\.11\.rule\.replayExceptions\.1: D1 on gen seed set 2 is named twice$/);
    // Another league or set of the same arm is its own exception.
    const j = copy();
    (j.entries[AM12_AT]!["rule"] as Record<string, unknown>)["replayExceptions"] = [item, { ...item, league: "flat" }, { ...item, seedSet: 1 }];
    expect(amendmentsProblems(j, filing())).toEqual([]);
  });
});

/** AM-10's two readings as AM-11 amends them (`filing.md` §2.3; quoted in full in ADR-089 Appendix J, J.9 item 7). */
const AM10_SELECTION_CURVE_AMENDED =
  "At 5b the pressured-by-release curve (the filed fallback, D1) selects, its simulation side read on the count step 7 builds and not the physical one (AM-11 readings.newCount), against the same real curve (ADR-089:179), by the owner's word and the accepted miss of s4.motion.curveRises, whose own text says the fallback applies when the curve still falls. The hit curve's losses, separation and would-be winner are printed beside and decide nothing; a hit curve that cannot be scored is printed as such and never stops the run. If the pressured loss does not separate, its minimum stands and the separation is reported (the filed ifNotSeparatedEither).";
const AM10_STEP10_AMENDED = "Step 10's rerun reads the same curve, on the same count as the relocated 5b's (AM-11 readings.newCount), unless an entry filed before step 10 says otherwise.";
const adrText = (): string => readFileSync(join(PKG, "../../docs/decisions/ADR-089-the-pocket-on-a-real-clock.md"), "utf8");

describe("AM-11: the played order after the owner's Wait (ADR-089 Appendix J, J.9), filed before step 6", () => {
  it("is filed before step 6 and reads at 6, 7, 5b and every later step; supersedes nothing, names 28 rows untouched, each a clause of the step-0 file, and carries no guard rule", () => {
    const am11 = entryOf(committed(), "AM-11");
    expect(committed().entries[AM11_AT]!.id).toBe("AM-11");
    expect(stableDigest(am11)).toBe("fnv1a:41257d77");
    expect(am11.filedBeforeStep).toBe("6");
    expect(am11.steps).toEqual(["6", "7", "5b", "8a", "8b", "9", "10", "11"]);
    expect(am11.supersedes).toEqual([]);
    expect(am11.untouched).toHaveLength(28);
    expect(new Set(am11.untouched).size).toBe(28);
    const ids = new Set(filing().bands.clauses.map((c) => c.id));
    for (const id of am11.untouched) expect(ids.has(id), id).toBe(true);
    expect(am11.untouched).toContain("s5a.cleanScramble");
    expect(am11.defaults).toEqual(["D1", "D6", "D31"]);
    expect(am11.record).toBe("ADR-089 Appendix J, J.9");
    expect(() => guardRuleOf(am11)).toThrow(/^AM-11 supersedes nothing, not the guard/);
    expect(am11.rule["playedOrder"]).toEqual([...ADR_089_PLAYED_ORDER]);
  });

  it("records the owner's words: the Wait as its ts, the five taps after it in order, and the 5a miss answered in words, whose time the step-6 gate reads", () => {
    const am11 = entryOf(committed(), "AM-11");
    const w = am11.ownersWord as Record<string, unknown>;
    expect(w["ts"]).toBe("2026-11-26T21:56:54Z");
    expect(w["words"]).toBe("Wait");
    expect((w["alsoTapped"] as readonly { ts: string; words: string }[]).map((t) => `${t.ts} ${t.words}`)).toEqual([
      "2026-11-26T21:58:16Z New rating",
      "2026-11-26T21:59:00Z His clock",
      "2026-11-26T22:45:14Z Keep it",
      "2026-11-26T23:27:36Z Check twice",
      "2026-11-27T02:20:23Z Merge",
    ]);
    const a = w["answeredInWords"] as Record<string, string>;
    expect(a["ts"]).toBe("2026-11-27T14:28:48Z");
    expect(a["words"]).toBe("Is our 13.0 times per 100 flat something that may change after step 6? If that's the case then we should hold off on this now and revisit it after 6.");
    expect(a["answer"]).toMatch(/^The Orchestrator's answer, as given: step 6 can change it/);
    expect(a["revisedBeforeFiling"]).toMatch(/flat's 12\.96 is forecast near 2\.7 and gen's 6\.89 near 1\.8 \(INFERRED\)\.$/);
    const gate = (am11.rule["gate"] as Record<string, Record<string, unknown>>)["step6"]!;
    expect(gate["s5aMiss"]).toBe("s5a.cleanScramble");
    expect(gate["answeredAt"]).toBe(a["ts"]);
  });

  it("amends AM-10's selectionCurve and step10 in place: the views of 5b and later read them as the filing quotes them, 5a's view reads AM-10 as filed, and the 5b re-selection's words still hold", () => {
    const whole = committed();
    const am10 = entryOf(whole, "AM-10").rule["readings"] as Record<string, string>;
    expect(amendedRuleText(whole, "AM-10", "rule.readings.selectionCurve")).toBe(AM10_SELECTION_CURVE_AMENDED);
    expect(amendedRuleText(whole, "AM-10", "rule.readings.step10")).toBe(AM10_STEP10_AMENDED);
    for (const step of ["6", "5b", "10"] as const) expect(amendedRuleText(amendmentsAtStep(whole, step), "AM-10", "rule.readings.selectionCurve"), step).toBe(AM10_SELECTION_CURVE_AMENDED);
    expect(amendedRuleText(amendmentsAtStep(whole, "5a"), "AM-10", "rule.readings.selectionCurve")).toBe(am10["selectionCurve"]);
    expect(amendedRuleText(amendmentsAtStep(whole, "5a"), "AM-10", "rule.readings.step10")).toBe(am10["step10"]);
    // AM-10's entry is as filed (its pin above), and the amended text keeps the words R-7 checks.
    expect(AM10_SELECTION_CURVE_AMENDED).toMatch(/pressured-by-release curve \(the filed fallback, D1\) selects/);
    expect(am10WordsProblems(entryOf(amendmentsAtStep(whole, "5b"), "AM-10"))).toEqual([]);
  });

  it("is recorded in ADR-089 Appendix J: J.8's appended note, then J.9 and J.10 at the end, each stating the digests", () => {
    const adr = adrText();
    const at = (h: string): number => adr.indexOf(h);
    const note = "*The owner's answers after J.8, appended (2026-11-27; nothing above is changed).*";
    expect(at("### J.8 The owner's answers")).toBeGreaterThan(0);
    expect(at(note)).toBeGreaterThan(at("### J.8 The owner's answers"));
    expect(at("### J.9 The reorder (amendment AM-11)")).toBeGreaterThan(at(note));
    expect(at("### J.10 The guard at step 6 (amendment AM-12)")).toBeGreaterThan(at("### J.9 The reorder (amendment AM-11)"));
    const j8note = adr.slice(at(note), at("### J.9 The reorder (amendment AM-11)"));
    const j9 = adr.slice(at("### J.9 The reorder (amendment AM-11)"), at("### J.10 The guard at step 6 (amendment AM-12)"));
    const j10 = adr.slice(at("### J.10 The guard at step 6 (amendment AM-12)"), at("### J.11 Step 6's readings (amendment AM-13)"));
    expect(j8note).toContain("(5) The revised forecast: at 2026-11-27 20:42:13Z, before AM-11 was filed");
    expect(j9).toContain("its own digest `fnv1a:41257d77`");
    expect(j10).toContain("its own digest `fnv1a:20b00b24`");
    for (const j of [j9, j10]) expect(j).toContain("from `fnv1a:3f9478eb` to `fnv1a:558a3a72`");
    expect(j9).toContain("At 2026-11-27 20:42:13Z, before AM-11 was filed");
    expect(j9).toContain(AM10_SELECTION_CURVE_AMENDED);
    expect(j9).toContain(AM10_STEP10_AMENDED);
    expect(j9.trimEnd().endsWith("AM-11 records the owner's words; nothing in it is asked.")).toBe(true);
    expect(j10.trimEnd().endsWith("AM-12 is the guard alone; step 6's readings are AM-13's.")).toBe(true);
  });
});

/** AM-13's place in the committed file (entry 12). */
const AM13_AT = 12;
/** The owner's words of 2026-11-27 20:59:04Z on the spent case, verbatim (AM-13 `ownersWord.words`). */
const AM13_OWNERS_WORDS =
  "As far as what a QB does if his climb is used, his escape hemmed in and no one is open, this is where decision-making, discipline and pocket feel is a key factor. If the quarterback feels like he's outside of the tackle box then he will likely throw the ball away. If he thinks he's still inside of the tackle box then different QB's will do different things here. He may try to wait and look for an opening in his line to scramble through or he may even try to force one. He may continue to wait for receivers' scramble drills to take affect and find one that's open.";
/** The one sentence the Orchestrator's ruling adds to the spent checklist's reading, after the filing's option (a) word for word. */
const AM13_SPENT_ADDED =
  "The owner's own rule for this case (ownersWord.words: his call by Decision Making, Discipline and Pocket Feel; he throws it away if he feels outside the tackle box, and inside it he waits, looks for a lane or forces one, while the receivers' scramble drill may free a man) is built at step 7 with Pocket Feel, and HOLD is its interim at step 6 by the owner's answer.";
/** `filing.md` §4.2's `ownersWord` before the owner answered: the three questions as written, the rest to be filled. */
const AM13_UNFILLED_OWNERS_WORD = {
  ts: "TO_BE_FILLED: the owner's answers to the three step-6 questions",
  words: "TO_BE_FILLED",
  questions: {
    spentChecklist: "What does he do on a clean expiry with his move used and his one escape spent?",
    scrambleStart: "Which scramble start is graded: the design's words, he starts where he is, or only a run that gains nothing moved back?",
    seen: "Is a man he never saw marked unseen at step 6 when he catches the quarterback from his block?",
  },
} as const;
/** AM-13's replays reading as filed (`filing.md` §4.2). */
const AM13_REPLAYS =
  "D1 must equal step 4's records and E9 step 5a's, each except the generated league's seed set 2 (I.13), which is re-played and printed against its record, never a fault. F5's two fresh plays must give identical stream digests, and its overlay digest equals POCKET_1_S5A_DIGEST.";

type Am13 = Record<string, unknown> & { ownersWord: Record<string, unknown>; rule: { readings: Record<string, string> } };
const am13Of = (): Am13 => JSON.parse(JSON.stringify(entryOf(committed(), "AM-13"))) as Am13;

describe("AM-13: step 6's readings with the owner's three answers (ADR-089 Appendix J, J.11), filed before step 6's first arm", () => {
  it("is filing.md §4.2's final text but for ownersWord, filled, and one sentence added to spentChecklist: with both put back it digests to the planning's fnv1a:4f0116b0", () => {
    const j = committed();
    expect(j.entries[AM13_AT]!.id).toBe("AM-13");
    expect(stableDigest(entryOf(j, "AM-13"))).toBe("fnv1a:fb73977f");
    const am13 = am13Of();
    const spent = am13.rule.readings["spentChecklist"]!;
    expect(spent.endsWith(` ${AM13_SPENT_ADDED}`)).toBe(true);
    const optionA = spent.slice(0, spent.length - AM13_SPENT_ADDED.length - 1);
    expect(optionA).toMatch(/^By the owner's answer \(ownersWord\): on a clean expiry with the move used or not offered and the escape spent, no die is drawn and he holds \(HOLD\), with no throwaway and no CLOCK_EXPIRED, and keeps reading/);
    expect(optionA.endsWith("These holds are counted apart and printed.")).toBe(true);
    // With the placeholder ownersWord and option (a) alone, it is the unfilled text the planning measured (filing.md §4.2).
    const unfilled = { ...am13, ownersWord: AM13_UNFILLED_OWNERS_WORD, rule: { readings: { ...am13.rule.readings, spentChecklist: optionA } } };
    expect(stableDigest(unfilled)).toBe("fnv1a:4f0116b0");
    // The other two answered readings keep the entry's text (option (a) of questions 2 and 3, filing.md §4.4).
    expect(am13.rule.readings["scrambleStart"]).toMatch(/^By the owner's answer \(ownersWord\): under the Sack answer a scramble run that gains nothing ends where he is/);
    expect(am13.rule.readings["caughtAsContact"]).toContain("seen true by the owner's answer (ownersWord), as the contract states for every contact before step 7, so the design's 'unseen if unregistered' acts at step 6 only through the +15.");
  });

  it("is filed before step 6 and reads at 6 and 5b; supersedes nothing, names the 29 s6 clauses and eight more rows untouched, each a clause of the step-0 file, and carries no guard rule", () => {
    const am13 = entryOf(committed(), "AM-13");
    expect(am13.filedBeforeStep).toBe("6");
    expect(am13.steps).toEqual(["6", "5b"]);
    expect(am13.supersedes).toEqual([]);
    expect(am13.record).toBe("ADR-089 Appendix J, J.11");
    expect(am13.defaults).toEqual(["D6", "D15", "D16", "D22", "D23", "D24", "D25", "D31", "D32"]);
    const ids = new Set(filing().bands.clauses.map((c) => c.id));
    const s6 = [...ids].filter((id) => id.startsWith("s6."));
    expect(s6).toHaveLength(29);
    for (const id of s6) expect(am13.untouched, id).toContain(id);
    expect(am13.untouched.filter((id) => !id.startsWith("s6."))).toEqual(["s5a.cleanScramble", "s10.dial.runFirst", "acc.scrambles", "acc.scrambles.pressured", "acc.scrambles.clean", "acc.cleanOutOfPocket", "acc.contactsInOut", "acc.failedScrambles"]);
    for (const id of am13.untouched) expect(ids.has(id), id).toBe(true);
    expect(() => guardRuleOf(am13)).toThrow(/^AM-13 supersedes nothing, not the guard/);
    expect(guardFor(committed(), "6").entry.id).toBe("AM-12");
  });

  it("files the owner's words, their three answers and the typed yes: ts the last answer's time, each answer beside its card, the label tapped and the time; card texts and the owner's words only, no message ids", () => {
    const w = am13Of().ownersWord;
    expect(w["ts"]).toBe("2026-11-28T16:49:40Z");
    expect(w["words"]).toBe(AM13_OWNERS_WORDS);
    expect(w["questions"]).toEqual(AM13_UNFILLED_OWNERS_WORD.questions);
    expect(w["answers"]).toEqual({ spentChecklist: "HOLD", scrambleStart: "ZERO_GAIN_ONLY", seen: "SEEN" });
    expect(step6AnswersProblem(w["answers"]), "the step-6 gate's item 3 reads all three").toBeUndefined();
    const cards = w["cards"] as Record<string, Record<string, unknown>>;
    expect(Object.keys(cards)).toEqual(["spentChecklist", "scrambleStart", "seen"]);
    expect(Object.entries(cards).map(([q, c]) => `${q} ${String(c["ts"])} ${String(c["tapped"])}: ${String(c["card"])}`)).toEqual([
      "spentChecklist 2026-11-27T21:41:50Z At step 7: Build his hemmed-in choice at step 7 with Pocket Feel, or now without it?",
      "scrambleStart 2026-11-28T16:49:40Z Only no-gain runs: Should only scrambles that gain nothing be moved back and scored as sacks?",
      "seen 2026-11-27T21:00:01Z Seen for now: Count a catch by a rusher he never saw as seen, until step 7?",
    ]);
    expect(cards["spentChecklist"]!["option"]).toBe("Step 6 has every passer wait; step 7 builds your full choice, the drill at a hemmed-in try included, once Pocket Feel exists.");
    expect(cards["scrambleStart"]!["option"]).toBe("Runs that gain nothing become sacks at his spot; every other run keeps its yards, as the step's check was priced.");
    expect(cards["seen"]!["option"]).toBe("Keeps the contract's rule until step 7, when his sight is built and decides it.");
    // The first spent-case card was answered in words, not tapped, and withdrawn.
    const inWords = cards["spentChecklist"]!["answeredInWords"] as Record<string, unknown>;
    expect(inWords["ts"]).toBe("2026-11-27T20:59:04Z");
    expect(inWords["card"]).toBe("When a clean pocket runs out of options, should he hold and keep reading?");
    expect("tapped" in inWords).toBe(false);
    // ts is the last of the answers' times (filing.md §4.3).
    const times = [String(inWords["ts"]), ...Object.values(cards).map((c) => String(c["ts"]))];
    expect([...times].sort().at(-1)).toBe(w["ts"]);
    const yes = w["contractsYes"] as Record<string, unknown>;
    expect(yes["ts"]).toBe("2026-11-28T16:48:24Z");
    expect(yes["words"]).toBe("Yes, make contracts edits P9, P10, P11, P12, P18 and P20.");
    expect(JSON.stringify(w)).not.toMatch(/cmsg|TO_BE_FILLED/);
  });

  it("ties each engine leaf's default to the owner's answers: the recommended options, pocket-1.s6's outs block and its bundle carry HOLD, ZERO_GAIN_ONLY and SEEN, as AM-13 files them", () => {
    const answers = am13Of().ownersWord["answers"] as OutsOptions;
    expect(RECOMMENDED_OUTS_OPTIONS).toEqual(answers);
    expect(outsBlockOf(OUTS_PARTS)).toEqual(outsBlockOf(OUTS_PARTS, answers));
    for (const outs of [POCKET_1_S6_OUTS, step6Bundle(undefined, L6_CLOCK).pocket.outs!]) {
      expect(outs.escapeCap?.whenSpent, "pocket.outs.escapeCap.whenSpent").toBe(answers.spentChecklist);
      expect(outs.scrambleStart, "pocket.outs.scrambleStart").toBe(answers.scrambleStart);
      expect(outs.caughtSeen, "pocket.outs.caughtSeen").toBe(answers.seen);
    }
  });

  it("E9's replay exception in the step-6 grader is AM-13's replays reading: E9 against step 5a's records, the generated league's seed set 2 (I.13), re-played, never a fault", () => {
    const replays = am13Of().rule.readings["replays"]!;
    expect(replays).toBe(AM13_REPLAYS);
    expect(E9_REPLAY_EXCEPTION.record).toBe("AM-13 readings.replays, ADR-089 Appendix J, J.11");
    expect(E9_REPLAY_EXCEPTION).toMatchObject({ arm: "E9", league: "gen", seedSet: 2 });
    expect(replays).toContain(`and ${E9_REPLAY_EXCEPTION.arm} step 5a's, each except the generated league's seed set ${String(E9_REPLAY_EXCEPTION.seedSet)} (I.13), which is re-played and printed against its record, never a fault.`);
    expect(E9_REPLAY_EXCEPTION.how).toMatch(/^re-played, .*, never a fault$/);
    // AM-12's rule names D1's exception alone; E9's is this reading's.
    expect((guardRuleOf(entryOf(committed(), "AM-12")).replayExceptions ?? []).map((x) => x.arm)).toEqual(["D1"]);
  });

  it("moves the file's digest from fnv1a:558a3a72 to fnv1a:9b4af812 (AM-14 then moves it to fnv1a:81f0dee9) and leaves every view of a step already played where it was", () => {
    const j = copy();
    j.entries = j.entries.slice(0, AM13_AT);
    expect(amendmentsDigest(j as unknown as AmendmentsFile)).toBe(BEFORE_AM13_DIGEST);
    // AM-14 (filed after AM-13) moves the whole file again; the file as AM-13 left it is
    // `BEFORE_AM14_DIGEST`.
    expect(amendmentsDigest({ ...committed(), entries: committed().entries.slice(0, AM13_AT + 1) })).toBe(BEFORE_AM14_DIGEST);
    expect(amendmentsDigest(committed())).toBe(PINNED_DIGEST);
    for (const file of [committed(), j as unknown as AmendmentsFile]) {
      expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
      expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
    }
    expect(openAmendmentsAtStep(PATH, filing(), "6", STEP6_AMENDMENTS_PIN!).entries.map((e) => e.id)).toEqual(UP_TO_AM14);
    expect(amendmentsAtStep(committed(), "5a").entries.map((e) => e.id)).not.toContain("AM-13");
    expect(amendmentsAtStep(committed(), "5a").entries.map((e) => e.id)).not.toContain("AM-14");
  });

  it("is recorded in ADR-089 Appendix J, J.11, appended after J.10: its digests, the owner's answers with their times, and the spent case's own rule built at step 7", () => {
    const adr = adrText();
    const j10At = adr.indexOf("### J.10 The guard at step 6 (amendment AM-12)");
    const j11At = adr.indexOf("### J.11 Step 6's readings (amendment AM-13)");
    expect(j11At).toBeGreaterThan(j10At);
    expect(adr.slice(j10At, j11At).trimEnd().endsWith("AM-12 is the guard alone; step 6's readings are AM-13's.")).toBe(true);
    // Step 6's record appended Appendix K after J.11, so J.11 runs up to Appendix K's heading.
    const kAt = adr.indexOf("\n## Appendix K", j11At);
    expect(kAt).toBeGreaterThan(j11At);
    const j11 = adr.slice(j11At, kAt);
    expect(j11.indexOf("\n### ")).toBe(-1);
    expect(j11.indexOf("\n## ")).toBe(-1);
    expect(j11).toContain("its own digest `fnv1a:fb73977f`");
    expect(j11).toContain("from `fnv1a:558a3a72` to `fnv1a:9b4af812`");
    expect(j11).toContain("`STEP6_AMENDMENTS_PIN`");
    expect(j11).toContain("`fnv1a:4f0116b0`");
    for (const t of ["2026-11-27 20:59:04Z", "21:41:50Z", "2026-11-28 16:49:40Z", "2026-11-27 21:00:01Z", "2026-11-28 16:48:24Z"]) expect(j11, t).toContain(t);
    for (const label of ["**At step 7**", "**Only no-gain runs**", "**Seen for now**"]) expect(j11, label).toContain(label);
    expect(j11).toContain(`"${AM13_OWNERS_WORDS}"`);
    expect(j11).toContain("is built at step 7 with Pocket Feel");
    expect(j11).toContain(AM13_REPLAYS.slice(0, 120));
    expect(j11.trimEnd().endsWith("AM-13 holds the owner's three answers; the rest is shown.")).toBe(true);
  });
});

/** AM-14's place in the committed file (entry 13). */
const AM14_AT = 13;
type Am14Rule = {
  shown: Record<string, unknown>;
  mirrorNoise: {
    name: string;
    clause: string;
    arms: Record<string, string>;
    seedSets: number[];
    leagues: string[];
    cells: { rows: string[]; perLeague: string[]; count: number };
    statistic: string;
    edgeCases: string[];
    cut: number;
    cutRule: string;
    verdict: string;
    printedBeside: string;
    firstArms: Record<string, string>;
    properties: { falseAlarm: { rate: number; replicates: number; seed: number }[]; power: { minimumDifference: Record<string, number> } };
    provenance: string;
  };
};

describe("AM-14: step 6's mirror check, a paired noise rule (M5-P), filed before step 6 after its first arms failed O10 (ADR-089 Appendix K, K.10)", () => {
  const am14 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-14");
  const rule = (): Am14Rule => am14().rule as unknown as Am14Rule;

  it("is the 14th entry, pinned by its own digest, and validates; every entry after it is filed before step 7, but AM-22 to AM-26, filed before 5b, AM-27 and AM-28, before 8a, AM-29, before 8b, AM-30, before 9, and AM-31 to AM-34, before 10", () => {
    const j = committed();
    expect(j.entries[AM14_AT]!.id).toBe("AM-14");
    expect(j.entries.slice(0, AM14_AT + 1).map((e) => e.id)).toEqual(UP_TO_AM14);
    for (const e of j.entries.slice(AM14_AT + 1)) expect(e.filedBeforeStep, e.id).toBe(e.id === "AM-31" || e.id === "AM-32" || e.id === "AM-33" || e.id === "AM-34" ? "10" : e.id === "AM-30" ? "9" : e.id === "AM-29" ? "8b" : e.id === "AM-27" || e.id === "AM-28" ? "8a" : e.id === "AM-22" || e.id === "AM-23" || e.id === "AM-24" || e.id === "AM-25" || e.id === "AM-26" ? "5b" : "7");
    expect(stableDigest(am14())).toBe("fnv1a:bddc377a");
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("is filed before step 6, reads at 6 and 5b, supersedes s6.mirror alone and names s6.falsifiers, s7.mirror and acc.mirror untouched", () => {
    const e = am14();
    expect(e.name).toBe("step 6's mirror check: a paired noise rule for two runs that draw apart (M5-P), filed after step 6's first arms failed O10's rule");
    expect(e.filedBeforeStep).toBe("6");
    expect(e.steps).toEqual(["6", "5b"]);
    expect(e.supersedes).toEqual(["s6.mirror"]);
    expect(e.untouched).toEqual(["s6.falsifiers", "s7.mirror", "acc.mirror"]);
    expect(e.defaults).toEqual([]);
    expect(e.record).toBe("ADR-089 Appendix K, K.10");
    expect(e.ownersWord).toBeNull();
    // Each superseded or untouched id is a clause of the step-0 filing, and an acceptance clause is
    // never superseded (§6.10).
    const clauses = new Map(filing().bands.clauses.map((c) => [c.id, c]));
    for (const id of [...e.supersedes, ...e.untouched]) expect(clauses.has(id), id).toBe(true);
    expect(clauses.get("acc.mirror")!.step).toBe("acceptance");
    expect(e.supersedes.some((id) => clauses.get(id)!.step === "acceptance")).toBe(false);
    // C0's lines: the lines it amends (the clause's own line and M5's noise rule at :979); it also
    // cites :983, M9's tolerance, which the O10 row (:2136, past C0) names and which keeps O10.
    // The re-filing adds the lines the reason leans on: :1084 (s6.falsifiers), :1094 (s7.mirror), :1136
    // (section 6.10, tightened and never widened) and :1162 (acc.mirror).
    expect(e.adrLines).toEqual([979, 1083]);
    expect(e.cites).toEqual([979, 983, 1083, 1084, 1094, 1136, 1162]);
    for (const l of [...e.adrLines, ...e.cites]) expect(l >= 1 && l <= ADR_089_LINES, String(l)).toBe(true);
    expect(clauses.get("s6.mirror")!.adrLine).toBe(1083);
    expect(() => guardRuleOf(e)).toThrow(/^AM-14 supersedes s6\.mirror, not the guard/);
  });

  it("is in the views of step 6 and 5b and in none before, so steps 2, 3, 4 and 5a keep their digests; the whole file, 6's and 5b's pins move to fnv1a:81f0dee9", () => {
    const file = committed();
    for (const step of ["6", "7", "5b", "8a"] as const) expect(amendmentsAtStep(file, step).entries.map((x) => x.id), step).toContain("AM-14");
    for (const step of ["0", "1", "2", "3", "4", "5a"] as const) expect(amendmentsAtStep(file, step).entries.map((x) => x.id), step).not.toContain("AM-14");
    expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
    expect(amendmentsDigest({ ...file, entries: file.entries.slice(0, AM14_AT) })).toBe(BEFORE_AM14_DIGEST);
    // The file as AM-14 left it; AM-15 onward, filed before step 7, moved the whole file and 5b's pin
    // again and left step 6's where AM-14 put it.
    expect(amendmentsDigest({ ...file, entries: file.entries.slice(0, AM14_AT + 1) })).toBe("fnv1a:81f0dee9");
    expect(STEP6_AMENDMENTS_PIN).toBe("fnv1a:81f0dee9");
  });

  it("files the rule as the Orchestrator ruled it: M5-P on s6.mirror, H0M against H0, six cells, cut 2.631, the owner shown it, with no answer in the entry", () => {
    const r = rule();
    // The card's options, context, reason shown and the correction under it are pinned in the test
    // that follows this one's neighbor ("shows the owner's card as posted").
    expect(r.shown).toMatchObject({
      posted: "2026-11-29T06:58:38Z",
      where: "the owner's thread, as a decision card",
      question: "Grade step 6's left-right check with a fairer test, written after the old one failed?",
      answered: null,
    });
    const m = r.mirrorNoise;
    expect(m.name).toBe("M5-P");
    expect(m.clause).toBe("s6.mirror");
    expect(m.arms).toEqual({ unmirrored: "H0", mirrored: "H0M" });
    expect(m.seedSets).toEqual([1, 2]);
    expect(m.leagues).toEqual(["flat", "gen"]);
    expect(m.cut).toBe(2.631);
    expect(m.cutRule).toBe("Sidak for six cells at 5% for the clause: two-sided per-cell level 1 - 0.95^(1/6) = 0.0085");
    expect(m.verdict).toBe("a cell is within noise iff |z| <= cut; the clause passes iff all six cells are within noise");
    expect(m.firstArms).toEqual({
      commit: "7cff8122b6be1943cdf130ef9e46149be4e84446",
      fingerprint: "58d760f8c6dcc297",
      o10: "FAIL, 4 of 12 row-sets outside",
      m5p: "PASS, largest |z| 2.31 (flat escape_caught_sacked_rate) against 2.631",
    });
    expect(m.provenance).toMatch(/^CHOSEN after step 6's first arms failed O10's rule, with their data in hand;/);
    expect(m.printedBeside).toContain("O10's table as filed at step 0 (m5Compare), marked superseded at step 6 by AM-14 and never a fault");
    expect(m.edgeCases).toHaveLength(4);
    expect(m.statistic).toContain("SE_s = sqrt(sum_i (e_m,i - e_u,i)^2 / (n (n - 1)))");
    expect(m.statistic).toContain("w_s = 1 / SE_s^2, d = sum(w_s d_s) / sum(w_s), SE = 1 / sqrt(sum w_s), z = d / SE");
  });

  it("is the code's rule: the cells are M5_S6_ROWS' three rows on both leagues and the cut is M5P_CUT", () => {
    const m = rule().mirrorNoise;
    expect(m.cells.rows).toEqual([...M5P_ROWS]);
    expect(m.cells.rows).toEqual(Object.keys(M5_S6_ROWS));
    expect(m.cells.perLeague).toEqual(m.leagues);
    expect(m.cells.count).toBe(m.cells.rows.length * m.leagues.length);
    expect(m.cells.count).toBe(6);
    expect(M5P_CUT).toBe(m.cut);
    // The exactness constant is the filed 1e-12 (check 2, F2): the filed edge case names it twice.
    expect(M5P_EXACT).toBe(1e-12);
    expect(m.edgeCases[1]).toContain("is at most 1e-12 in size, and d_s is 0 when it is at most 1e-12 in size");
    // The six minimum differences name the six cells.
    expect(Object.keys(m.properties.power.minimumDifference).sort()).toEqual(m.leagues.flatMap((l) => m.cells.rows.map((r) => `${l} ${r}`)).sort());
    expect(m.properties.falseAlarm.every((f) => f.rate > 0.04 && f.rate < 0.06 && f.replicates >= 2000)).toBe(true);
  });

  it("shows the owner's card as posted, its two options, the correction posted under it and a note on what the card said; the entry holds no answer", () => {
    // Copied from the card (posted 2026-11-29T06:58:38Z) and the Orchestrator's reply under it
    // (2026-11-29T10:39:18Z), word for word.
    const context = "Step 6's runs finished. One check plays every game again with every play call flipped left for right, to catch the game favoring one side. Its yardstick was set when a flipped game came out about the same as the original. With step 6's outs the two games draw apart after the first escape, and then the old yardstick fails about 7 times in 10 even with nothing wrong (two separate reviewers measured it). The plays show no lean the check can see; one tie-break rule gives left a sliver, under half a point of escapes, which the record will note. A fairer test compares each game with its own flipped twin. On these runs it passes (largest gap 2.31 against a 2.63 cut), while the old yardstick fails 4 of 12 rows. It was written after the failure, so the record says so and prints both results. The runs replay once more either way, for a fix to a separate check.";
    const reasonShown = "It is the standard test for paired runs, it passes under every variant tried, and later checks test it on new plays.";
    const correction = "Nothing needed from you. A correction to the left-right card: flipped games always differed from their originals within the first few plays, at a run, because flipping swaps the plays, not the players. Step 6 only changed which numbers the check reads. So the old yardstick was never a fair judge (about 4 false alarms in 10 before step 6, an estimate). The card's choice, numbers and my recommendation stand. Fixing the record's wording delays the results by about two hours.";
    const shown = rule().shown as Record<string, unknown>;
    expect(shown["posted"]).toBe("2026-11-29T06:58:38Z");
    expect(shown["question"]).toBe("Grade step 6's left-right check with a fairer test, written after the old one failed?");
    expect(shown["options"]).toEqual([
      { label: "Fairer test", recommended: true, consequence: "Step 6 closes on the paired test with both results printed, and later replays of this check use it, set in advance." },
      { label: "New games too", consequence: "The check is graded only on a fresh flipped pair of games nobody has seen; needs new harness work and holds the records a few hours." },
    ]);
    expect(shown["answered"]).toBeNull();
    expect(shown["context"]).toBe(context);
    expect(shown["reasonShown"]).toBe(reasonShown);
    expect(shown["correction"]).toEqual({
      posted: "2026-11-29T10:39:18Z",
      where: "the owner's thread, a reply under the card before any answer",
      text: correction,
    });
    expect(am14().ownersWord).toBeNull();
    // The note says where the card's context does not hold, and what stands.
    expect(String(shown["note"])).toContain("Neither holds as measured (this entry's reason)");
    expect(String(shown["note"])).toContain("its \"largest gap 2.31\" is a z, and its \"4 of 12 rows\" are 4 of 12 row-sets");
    expect(String(shown["note"])).toContain("The correction was posted before any answer.");
    const quotes = [...String(shown["note"]).split(". Neither holds")[0]!.matchAll(/"([^"]+)"/g)].map((q) => q[1]!);
    expect(quotes).toHaveLength(2);
    for (const q of quotes) expect(context).toContain(q);
  });

  it("gives PARITY's edge the cause the engine has, bounds the catch rows at 0.0004, and keeps the seam's header off the retracted account", () => {
    const reason = String(am14().reason);
    expect(reason).toContain("13 odd faces, sent LEFT, against 12 even");
    expect(reason).toContain("at most about 0.0004");
    expect(reason).not.toContain("the faces 1 to 29 that reach it");
    expect(reason).not.toContain("at most about 0.0003");
    const header = readFileSync(join(PKG, "src/pocket/mirror.ts"), "utf8");
    expect(header).not.toContain("falls inside M5's two-seed-set");
  });

  it("names the decisions that name a side in the direction row, and the cut and the pooling for what they were set for; cites the ADR's lines it relies on", () => {
    const m = rule().mirrorNoise as unknown as { cells: { numeratorAndDenominator: string }; provenance: string };
    expect(m.cells.numeratorAndDenominator).toContain("escape_direction_share is the decisions that name a side (an escape's SCRAMBLE and a contained roll's HOLD, m5GameOf) that named LEFT in H0 (RIGHT in H0M), over all of that run's decisions that name a side, LEFT plus RIGHT.");
    expect(m.provenance).toContain("the cut was set for a 5% clause rate and the pooling for power (80% at the stated sizes, 3.47 pooled SEs, against 55% to 57% for the per-row-set variant), not fitted to the verdict");
    const e = am14() as unknown as { adrLines: number[]; cites: number[] };
    expect(e.adrLines).toEqual([979, 1083]);
    expect(e.cites).toEqual([979, 983, 1083, 1084, 1094, 1136, 1162]);
  });

  it("states the reason, its line that the owner was shown the rule and decides, and the two clauses it leaves alone; no entry before it changed", () => {
    const reason = am14().reason;
    expect(reason.startsWith("Step 6's first arms (76 arm-sets at 7cff812, fingerprint 58d760f8c6dcc297, 2026-11-29) stopped at the grade on two build faults, S-7' first and then s6.mirror:")).toBe(true);
    expect(reason).toContain("It is filed AFTER that failure, with those plays' data in hand.");
    expect(reason).toContain("A skeptic may reject the rule for its timing; the owner was shown it before the re-play and decides.");
    expect(reason.endsWith("acc.mirror is an acceptance clause, which no amendment widens (§6.10): it keeps O10's rule and goes to the owner before acceptance, with this entry's evidence; s7.mirror is left to step 7's own entry.")).toBe(false);
    expect(reason).toContain("s7.mirror is left to step 7's own entry. s6.falsifiers' own rule is untouched, but its ledger reads s6.mirror's verdict as this entry grades it");
    expect(reason.endsWith("this entry amends only M5's half of O10's row, and that half only for s6.mirror (acc.mirror and s7.mirror keep it).")).toBe(true);
    // Re-filed after the independent checks: a mirrored game is a different game from the first play
    // whose result changes, nearly always a run on the flat games measured (at step 0 too); step 6
    // changed the rows the check reads, not how closely a mirrored game follows its twin; and
    // Cochran's Q does not move with a bias common to both seed sets.
    expect(reason).toContain("0 of 496 games alike");
    expect(reason).toContain("from the base engine on a mirrored game is a different game from the first play whose result changes, nearly always a run");
    expect(reason).toContain("What step 6 changed is the rows the check reads, not how closely a mirrored game follows its twin");
    expect(reason).toContain("Q does not move with a bias common to both sets");
    expect(reason).not.toContain("nearly repeated its unmirrored twin");
    expect(reason).not.toContain("argues against one bias common to both sets");
    expect(reason).not.toContain("near copies");
    expect(reason).not.toContain("draw apart from its first escape");
    expect(reason).toContain("Cochran's Q over the six cells 15.17, chi-square(6) tail P 0.019");
    expect(reason).not.toContain("\u2014");
    // AM-1 to AM-13 are unchanged: each keeps its own pin.
    for (const [id, pin] of Object.entries(ENTRY_PINS)) if (id !== "AM-14") expect(stableDigest(entryOf(committed(), id)), id).toBe(pin);
  });

  it("is recorded in ADR-089 Appendix K, K.10, after Appendix K's heading: AM-14, the rule M5-P on s6.mirror and its cut 2.631; K.10's last line stays as written, the owner's three answers are appended after it, and step 7's records, K.11 to K.15, follow that note", () => {
    const adr = adrText();
    const kAt = adr.indexOf("\n## Appendix K: the step-6 record\n");
    const k10At = adr.indexOf("### K.10 Step 6's mirror check (amendment AM-14)");
    expect(kAt).toBeGreaterThan(adr.indexOf("### J.11 Step 6's readings (amendment AM-13)"));
    expect(k10At).toBeGreaterThan(kAt);
    // K.10 and the note after it run up to K.11, the first record appended after the note (FL1).
    const k11At = adr.indexOf("\n### K.11 ");
    expect(k11At).toBeGreaterThan(k10At);
    const k10 = adr.slice(k10At, k11At);
    expect(k10.indexOf("\n### ")).toBe(-1);
    expect(k10.indexOf("\n## ")).toBe(-1);
    for (const s of ["AM-14", "M5-P", "2.631", "s6.mirror"]) expect(k10, s).toContain(s);
    // K.10 was written before the owner answered, and its last line stays as written. The owner's
    // answer, Fairer test (2026-11-30 03:14:29Z), is appended after that line with the two answers that
    // followed it, and never put in the entry (rule.shown.answered stays null).
    const k10Last = "\nAM-14 waits for the owner's answer; the rest is shown.\n";
    expect(adr.split(k10Last).length).toBe(2);
    expect(adr.split("\n").indexOf("AM-14 waits for the owner's answer; the rest is shown.")).toBe(4792);
    const appended = adr.slice(adr.indexOf(k10Last) + k10Last.length, k11At);
    expect(appended.startsWith("\n*The owner's answers after Appendix K, appended (2026-11-30, after step 6's merge; nothing above is changed).* Lines 1 to 4,793 of this file are unchanged (line 4,793 is K.10's last line).")).toBe(true);
    expect(appended.trim().split("\n")).toHaveLength(1);
    expect(appended).toContain("at 2026-11-30 03:14:29Z the owner tapped **Fairer test** on the card \"Grade step 6's left-right check with a fairer test, written after the old one failed?\"");
    expect(appended).toContain("at 03:17:00Z the owner tapped **Go on**");
    expect(appended).toContain("at 03:17:23Z the owner tapped **Merge**");
    // The note ended the file until FL1, at line 4,795; it ends as it did, with K.11 after it.
    expect(appended.endsWith("and questions 5 and 6 of the 2026-11-26 addendum.\n")).toBe(true);
    expect(adr.split("\n")[4794]).toBe(appended.trim());
    // Step 7's records, each once and in order; Appendix L, step 7's own record, is the first section after Appendix K and follows K.17's last line, which is line 4,892 (K.13's until FL2, K.15's until FL3, K.17's until Appendix L).
    let at = k11At;
    for (const h of STEP7_RECORD_HEADINGS) {
      expect(adr.split(`\n${h}\n`).length, h).toBe(2);
      expect(adr.indexOf(`\n${h}\n`), h).toBeGreaterThanOrEqual(at);
      at = adr.indexOf(`\n${h}\n`);
    }
    const k17Last = "AM-21 holds the owner's typed yes for the second half and two answers; the guess on the tick and the rest are shown.";
    const lAt = adr.indexOf("\n## ", kAt + 1);
    expect(adr.slice(lAt)).toMatch(/^\n## Appendix L: the step-7 record\n/);
    // After Appendix L the only section allowed is Appendix M (the step-5b record), once, and nothing after it.
    const mHeading = "\n## Appendix M: the step-5b record\n";
    const mAt = adr.indexOf("\n## ", lAt + 1);
    expect(adr.slice(mAt)).toMatch(/^\n## Appendix M: the step-5b record\n/);
    expect(adr.split(mHeading)).toHaveLength(2);
    expect(adr.indexOf("\n## ", mAt + 1)).toBe(-1);
    expect(adr.split(`\n${k17Last}\n\n## Appendix L: the step-7 record\n`)).toHaveLength(2);
    expect(adr.split(k17Last)).toHaveLength(2);
    expect(adr.split("\n")[4891]).toBe(k17Last);
    // No K section after K.17.
    expect(adr.slice(at + 1, lAt)).not.toMatch(/\n### K\./);
  });
});

/** AM-15's place in the committed file (entry 14); AM-16 and AM-17 follow it. */
const AM15_AT = 14;
/** Step 7's records in Appendix K, appended after the owner's answers note: K.11 to K.13 by FL1's commit, K.14 and K.15 by FL2's, K.16 and K.17 by FL3's. */
const STEP7_RECORD_HEADINGS = [
  "### K.11 Step 7's first entry (amendment AM-15)",
  "### K.12 The guard at step 7 (amendment AM-16)",
  "### K.13 Step 7's mirror check (amendment AM-17)",
  "### K.14 The relocated 5b's readings (amendment AM-18)",
  "### K.15 The guard at the relocated 5b (amendment AM-19)",
  "### K.16 Step 7's readings, the first half (amendment AM-20)",
  "### K.17 Step 7's second half (amendment AM-21)",
] as const;
/**
 * AM-15's ten values that waited in the filing (`filing.md` §2.2, each a "TO FILL" placeholder), by
 * their path under `ownersWord`, with the value FL1's commit filled from the platform's record of the
 * owner's typed yes for P19 and the two P19 cards (2026-12-01).
 */
const AM15_FILLED: readonly (readonly [path: readonly string[], placeholder: string, value: string])[] = [
  [["contractsYes", "ts"], "TO FILL: the time of the owner's typed yes for P19, as the platform records it", "2026-12-01T14:07:08Z"],
  [["contractsYes", "words"], "TO FILL: the owner's typed yes for P19, word for word", "Yes, make contracts edit P19"],
  [["cards", "handOut", "ts"], "TO FILL: the time of the owner's tap, as the platform records it", "2026-12-01T14:01:05Z"],
  [["cards", "handOut", "question"], "TO FILL: card 1's question as posted", "Hand out Pocket Feel: everyone at 50, or from talent plus luck?"],
  [["cards", "handOut", "tapped"], "TO FILL: the option's label as tapped", "From talent"],
  [["cards", "handOut", "option"], "TO FILL: that option's consequence as posted", "One rule at every position: around 50, a more talented man a little higher, his own luck the rest, so a talented passer can still judge poorly."],
  [["cards", "growth", "ts"], "TO FILL: the time of the owner's tap, as the platform records it", "2026-12-01T14:01:14Z"],
  [["cards", "growth", "question"], "TO FILL: card 2's question as posted", "Let Pocket Feel grow with experience, or keep it fixed for his career?"],
  [["cards", "growth", "tapped"], "TO FILL: the option's label as tapped", "Grows"],
  [["cards", "growth", "option"], "TO FILL: that option's consequence as posted", "With growth switched on, it rises with his playing time while he is young and fades late, like Poise and Pocket Patience; a default game, with growth off, plays the same either way."],
];
/** Every string value in `v` that begins "TO FILL", by its path. */
const toFillIn = (v: unknown, path: string): string[] => {
  if (typeof v === "string") return v.startsWith("TO FILL") ? [path] : [];
  if (Array.isArray(v)) return v.flatMap((x, i) => toFillIn(x, `${path}.${String(i)}`));
  if (v !== null && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => toFillIn(x, `${path}.${k}`));
  return [];
};
/** The standard normal distribution function, by Abramowitz and Stegun 7.1.26 (its erf is within 1.5e-7). */
const normalCdf = (z: number): number => {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
};
type Am15OwnersWord = {
  ts: string;
  words: string;
  alsoTapped: { ts: string; words: string }[];
  contractsYes: { ts: string; words: string };
  cards: Record<"handOut" | "growth", { ts: string; question: string; tapped: string; option: string }>;
};
type MirrorNoise = { name: string; clause: string; arms: Record<string, string>; secondGrading?: Record<string, string>; leagues: string[]; cells: { rows: string[]; perLeague: string[]; count: number }; statistic: string; edgeCases: string[]; cut: number; cutRule: string };

describe("AM-15 to AM-17: step 7's first filing (ADR-089 Appendix K, K.11 to K.13), filed together before step 7's first arm", () => {
  const am = (id: string): ReturnType<typeof entryOf> => entryOf(committed(), id);
  const recordMisses = (): { grade: readonly string[]; outcome: readonly string[] } => {
    const rec = JSON.parse(readFileSync(join(PKG, STEP6_RECORDS[1]), "utf8")) as { grade: { outcome: { misses: string[] } }; outcome: { misses: string[] } };
    return { grade: rec.grade.outcome.misses, outcome: rec.outcome.misses };
  };

  it("appends AM-15, AM-16 and AM-17 after AM-14, each pinned; with AM-15's ten values put back, AM-15 and the file digest as the planning measured filing.md's texts", () => {
    const j = committed();
    expect(j.entries.slice(AM15_AT, AM15_AT + 3).map((e) => e.id)).toEqual(["AM-15", "AM-16", "AM-17"]);
    for (const id of ["AM-15", "AM-16", "AM-17"]) expect(stableDigest(entryOf(j, id)), id).toBe(ENTRY_PINS[id]);
    // filing.md §3.2 and §4.2: AM-16 and AM-17 carry no value that waits, so they are the filing's texts as measured.
    expect([ENTRY_PINS["AM-16"], ENTRY_PINS["AM-17"]]).toEqual(["fnv1a:9cf2c944", "fnv1a:92382c3a"]);
    // filing.md §2.2: AM-15 with its ten placeholders is the text the planning measured, so the ten values are all that differ.
    const unfilled = JSON.parse(JSON.stringify(entryOf(j, "AM-15"))) as Record<string, unknown>;
    const ow = unfilled["ownersWord"] as Record<string, unknown>;
    for (const [path, placeholder, value] of AM15_FILLED) {
      const parent = path.slice(0, -1).reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, ow);
      const key = path[path.length - 1]!;
      expect(parent[key], path.join(".")).toBe(value);
      parent[key] = placeholder;
    }
    expect(stableDigest(unfilled)).toBe("fnv1a:82909b94");
    // The file as FL1 filed it, AM-1 to AM-17 (FL2 appended AM-18 and AM-19 after it).
    const fl1 = j.entries.slice(0, AM15_AT + 3);
    expect(amendmentsDigest({ ...j, entries: [...fl1.slice(0, AM15_AT), unfilled, ...fl1.slice(AM15_AT + 1)] })).toBe("fnv1a:48c62dac");
    expect(amendmentsDigest({ ...j, entries: fl1 })).toBe(BEFORE_AM18_DIGEST);
    expect(amendmentsDigest(j)).toBe(PINNED_DIGEST);
    expect(amendmentsDigest({ ...j, entries: j.entries.slice(0, AM15_AT) })).toBe(BEFORE_AM15_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("holds no value that begins \"TO FILL\": every value the filings left to fill is filled", () => {
    expect(toFillIn(JSON.parse(readFileSync(PATH, "utf8")), "file")).toEqual([]);
    // The scan finds one where there is one, at any depth.
    const j = copy();
    ((j.entries[AM15_AT]!["ownersWord"] as Record<string, unknown>)["contractsYes"] as Record<string, unknown>)["words"] = AM15_FILLED[1]![1];
    expect(toFillIn(j, "file")).toEqual(["file.entries.14.ownersWord.contractsYes.words"]);
  });

  it("AM-15's knownMisses are step 6's final record's graded misses, word for word and in order: the eight the Go on accepts", () => {
    const known = (am("AM-15").rule as { knownMisses: string[] }).knownMisses;
    const rec = recordMisses();
    expect(known).toEqual(rec.grade);
    expect(known).toEqual(rec.outcome);
    expect(known).toHaveLength(8);
  });

  it("AM-15 is filed before step 7 and reads there alone; it supersedes nothing and names the eight missed clauses and s5a.cleanScramble untouched; the Go on, its gate's time, the other taps and P19's typed yes are on file", () => {
    const e = am("AM-15");
    expect(e.filedBeforeStep).toBe("7");
    expect(e.steps).toEqual(["7"]);
    expect(e.supersedes).toEqual([]);
    const known = (e.rule as { knownMisses: string[] }).knownMisses;
    expect(e.untouched).toEqual([...known.map((m) => m.split(":")[0]!), "s5a.cleanScramble"]);
    const ids = new Set(filing().bands.clauses.map((c) => c.id));
    for (const id of e.untouched) expect(ids.has(id), id).toBe(true);
    expect(e.defaults).toEqual(["D31"]);
    expect(e.adrLines).toEqual([948]);
    for (const l of [...e.adrLines, ...e.cites]) expect(l >= 1 && l <= ADR_089_LINES, String(l)).toBe(true);
    expect(e.record).toBe("ADR-089 Appendix K, K.11");
    expect(() => guardRuleOf(e)).toThrow(/^AM-15 supersedes nothing, not the guard/);
    const ow = e.ownersWord as unknown as Am15OwnersWord;
    expect([ow.ts, ow.words]).toEqual(["2026-11-30T03:17:00Z", "Go on"]);
    expect((e.rule as { gate: { step7: { answeredAt: string } } }).gate.step7.answeredAt).toBe(ow.ts);
    expect(ow.alsoTapped.map((t) => [t.ts, t.words])).toEqual([
      ["2026-11-30T03:14:29Z", "Fairer test"],
      ["2026-11-30T03:17:23Z", "Merge"],
    ]);
    // The typed yes names P19 alone (Iron Rule 2) and came after both taps.
    expect(ow.contractsYes).toEqual({ ts: "2026-12-01T14:07:08Z", words: "Yes, make contracts edit P19" });
    expect([ow.cards.handOut.tapped, ow.cards.growth.tapped]).toEqual(["From talent", "Grows"]);
    expect(ow.cards.handOut.ts < ow.cards.growth.ts && ow.cards.growth.ts < ow.contractsYes.ts).toBe(true);
  });

  it("AM-16 is step 7's guard, J0 and JF on H0, with every other rule value AM-12's and no fresh base or replay exception; guardFor gives it at step 7, AM-12 still at 6, and AM-19 at 5b since FL2", () => {
    const e = am("AM-16");
    expect(e.filedBeforeStep).toBe("7");
    expect(e.steps).toEqual(["7"]);
    expect(e.supersedes).toEqual(["guard.mix", "guard.byClass"]);
    expect(e.untouched).toEqual(["acc.intGuard", "guard.onTheRun.clean", "guard.onTheRun.pressured", "guard.removedClass"]);
    expect(e.untouched).toEqual(am("AM-12").untouched);
    expect(e.defaults).toEqual(["D9", "D28"]);
    expect(e.record).toBe("ADR-089 Appendix K, K.12");
    expect(e.ownersWord).toBeNull();
    const r16: Record<string, unknown> = { ...e.rule };
    const r12: Record<string, unknown> = { ...am("AM-12").rule };
    expect(r16["bases"]).toEqual({ "7": { J0: "H0", JF: "H0" } });
    expect(["freshBases", "replayExceptions"].filter((k) => k in r16)).toEqual([]);
    for (const k of ["bases", "freshBases", "replayExceptions"]) {
      delete r16[k];
      delete r12[k];
    }
    expect(r16).toEqual(r12);
    const g = guardWithView(committed(), "7");
    expect(g.entry.id).toBe("AM-16");
    expect(g.bases).toEqual({ J0: "H0", JF: "H0" });
    expect(g.view).toBe("S5");
    expect(g.classify).toBe(throwClassOfS5);
    expect(isFreshBase(g.rule, "H0")).toBe(false);
    for (const id of ["J0", "JF", "H0"]) expect(isAnyArmId(id), id).toBe(true);
    expect(guardFor(committed(), "6").entry.id).toBe("AM-12");
    expect(guardFor(committed(), "5b").entry.id).toBe("AM-19");
  });

  it("AM-17 puts s7.mirror under AM-14's paired rule, M5-P, unchanged but for its arms: J0 against J0M on the slide's two rows on each league, four cells, cut 2.491 (Sidak for 5% on four cells); acc.mirror keeps O10", () => {
    const e = am("AM-17");
    expect(e.filedBeforeStep).toBe("7");
    expect(e.steps).toEqual(["7", "5b"]);
    expect(e.supersedes).toEqual(["s7.mirror"]);
    expect(e.untouched).toEqual(["s7.falsifiers", "acc.mirror"]);
    expect(e.defaults).toEqual([]);
    expect(e.record).toBe("ADR-089 Appendix K, K.13");
    expect(e.ownersWord).toBeNull();
    expect(() => guardRuleOf(e)).toThrow(/^AM-17 supersedes s7\.mirror, not the guard/);
    const clauses = new Map(filing().bands.clauses.map((c) => [c.id, c]));
    expect(clauses.get("s7.mirror")!.adrLine).toBe(1094);
    expect(clauses.get("acc.mirror")!.step).toBe("acceptance");
    expect(e.adrLines).toEqual([1094]);
    for (const l of [...e.adrLines, ...e.cites]) expect(l >= 1 && l <= ADR_089_LINES, String(l)).toBe(true);
    const m17 = (e.rule as unknown as { mirrorNoise: MirrorNoise }).mirrorNoise;
    const m14 = (am("AM-14").rule as unknown as { mirrorNoise: MirrorNoise }).mirrorNoise;
    expect([m17.name, m17.clause]).toEqual(["M5-P", "s7.mirror"]);
    expect(m17.arms).toEqual({ unmirrored: "J0", mirrored: "J0M" });
    expect(m17.secondGrading).toEqual({ unmirrored: "J0W", mirrored: "J0MW" });
    for (const id of ["J0", "J0M", "J0W", "J0MW"]) expect(isAnyArmId(id), id).toBe(true);
    expect(m17.edgeCases).toEqual(m14.edgeCases);
    expect(m17.statistic).toBe(m14.statistic.replace("game i of H0 paired with game i of H0M", "game i of J0 paired with game i of J0M"));
    expect(m17.statistic).not.toBe(m14.statistic);
    expect(m17.leagues).toEqual(m14.leagues);
    expect(m17.cells.rows).toEqual(["slide_direction_share", "slide_sooner_rate"]);
    expect(m17.cells.perLeague).toEqual(m17.leagues);
    expect(m17.cells.count).toBe(m17.cells.rows.length * m17.leagues.length);
    expect(m17.cells.count).toBe(4);
    // Sidak: at the cut the two-sided per-cell level is 1 - 0.95^(1/4), so four cells fail together 5% of the time.
    expect(m17.cut).toBe(2.491);
    expect(m17.cutRule).toBe("Sidak for four cells at 5% for the clause: two-sided per-cell level 1 - 0.95^(1/4) = 0.0127");
    const tail = (z: number): number => 2 * (1 - normalCdf(z));
    expect(Math.abs(tail(m17.cut) - (1 - 0.95 ** (1 / 4)))).toBeLessThan(2e-5);
    expect(Math.abs(1 - (1 - tail(m17.cut)) ** 4 - 0.05)).toBeLessThan(1e-4);
    // The same arithmetic gives AM-14's 2.631 for six cells, and a cut 0.01 off fails it.
    expect(Math.abs(tail(m14.cut) - (1 - 0.95 ** (1 / 6)))).toBeLessThan(2e-5);
    expect(Math.abs(tail(m17.cut + 0.01) - (1 - 0.95 ** (1 / 4)))).toBeGreaterThan(2e-4);
    expect((e.rule as { shown: { answered: unknown } }).shown.answered).toBeNull();
  });

  it("leaves the views at steps 0 to 6 where they were; 7, 5b and every later step read the whole file; step 7's pin, null until its readings were filed, is the whole file's digest since FL3", () => {
    const file = committed();
    expect([amendmentsDigestAtStep(file, "0"), amendmentsDigestAtStep(file, "1")]).toEqual(["fnv1a:3aacb6ea", "fnv1a:3aacb6ea"]);
    expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "6")).toBe(BEFORE_AM15_DIGEST);
    for (const step of ["0", "1", "2", "3", "4", "5a", "6"] as const) for (const id of ["AM-15", "AM-16", "AM-17"]) expect(amendmentsAtStep(file, step).entries.map((x) => x.id), `${step} ${id}`).not.toContain(id);
    expect(amendmentsDigestAtStep(file, "7")).toBe(THROUGH_AM21_DIGEST);
    for (const step of ["5b", "8a", "8b", "9", "10", "11"] as const) expect(amendmentsDigestAtStep(file, step), step).toBe(step === "5b" ? THROUGH_AM26_DIGEST : step === "8a" ? THROUGH_AM28_DIGEST : step === "8b" ? THROUGH_AM29_DIGEST : step === "9" ? THROUGH_AM30_DIGEST : PINNED_DIGEST);
    expect([AMENDMENTS_DIGEST, STEP5B_AMENDMENTS_PIN]).toEqual([PINNED_DIGEST, THROUGH_AM26_DIGEST]);
    expect(STEP6_AMENDMENTS_PIN).toBe(BEFORE_AM15_DIGEST);
    expect(STEP7_AMENDMENTS_PIN).toBe(THROUGH_AM21_DIGEST);
  });

  it("is recorded in K.11 to K.13, appended after the owner's answers note: the entries' digests, the file's move (as FL1 filed it), the owner's typed yes and taps with their times, and K0's commit; no bracketed field is left", () => {
    const adr = adrText();
    const starts = STEP7_RECORD_HEADINGS.map((h) => adr.indexOf(`\n${h}\n`));
    const [k11, k12, k13] = starts.map((s, i) => adr.slice(s, starts[i + 1] ?? adr.length));
    expect(k11).toContain(`(its own digest \`${ENTRY_PINS["AM-15"]!}\` on the filled text; with AM-16 and AM-17 the file's digest moves from \`${BEFORE_AM15_DIGEST}\` to \`${BEFORE_AM18_DIGEST}\`, the new \`AMENDMENTS_DIGEST\``);
    expect(k11).toContain("and after K0 (`654b531`, calibration: the step-7 gate,");
    expect(k11).toContain("and P19's typed yes, \"Yes, make contracts edit P19\", at 2026-12-01 14:07:08Z, with the two P19 cards as answered:");
    for (const [path, , value] of AM15_FILLED) if (path[path.length - 1] !== "ts" && path[0] === "cards") expect(k11, path.join(".")).toContain(path[2] === "tapped" ? `**${value}**` : value);
    for (const t of ["14:01:05Z", "14:01:14Z", "2026-11-30 03:17:00Z", "03:14:29Z", "03:17:23Z"]) expect(k11, t).toContain(t);
    expect(k12).toContain(`(its own digest \`${ENTRY_PINS["AM-16"]!}\`; the file's digest as K.11 gives it)`);
    expect(k13).toContain(`(its own digest \`${ENTRY_PINS["AM-17"]!}\`; the file's digest as K.11 gives it)`);
    for (const k of [k11!, k12!, k13!]) {
      expect(k).not.toMatch(/\[[^\]\n]*\]/);
      expect(k).not.toMatch(/[\u2013\u2014]/);
    }
    expect(k11!.trimEnd().endsWith("AM-15 records the owner's words; nothing in it is asked.")).toBe(true);
    expect(k12!.trimEnd().endsWith("AM-16 is the guard alone; step 7's readings are AM-20's and AM-21's.")).toBe(true);
    expect(k13!.trimEnd().endsWith("AM-17 is set in advance and shown; nothing in it is asked.")).toBe(true);
  });
});

/** AM-18's place in the committed file (entry 17); AM-19 follows it. */
const AM18_AT = 17;
/** AM-19's 5b map as `filing.md` §6.2 files it: AM-8's two pairs restated, with three of step 7's second grading. */
const AM19_5B: Readonly<Record<string, string>> = Object.freeze({ F5: "D1", F0: "F5", H0W: "F0", J0W: "H0W", JFW: "H0W" });

describe("AM-18 and AM-19: the relocated 5b's readings and its guard (ADR-089 Appendix K, K.14 and K.15), filed together before step 7's first arm (FL2)", () => {
  const am = (id: string): ReturnType<typeof entryOf> => entryOf(committed(), id);

  it("appends AM-18 and AM-19 after AM-17, each pinned by the digest the planning measured on filing.md's texts; with AM-15's ten values put back, the file digests as the planning measured it", () => {
    const j = committed();
    expect(j.entries.slice(AM18_AT, AM18_AT + 2).map((e) => e.id)).toEqual(["AM-18", "AM-19"]);
    expect(j.entries.map((e) => e.id)).toEqual(UP_TO_AM34);
    for (const id of ["AM-18", "AM-19"]) expect(stableDigest(entryOf(j, id)), id).toBe(ENTRY_PINS[id]);
    // filing.md §9.1: neither entry carries a value that waits, so each is its filing's text as measured.
    expect([ENTRY_PINS["AM-18"], ENTRY_PINS["AM-19"]]).toEqual(["fnv1a:6bbc01eb", "fnv1a:31b0669b"]);
    // filing.md §9.1's FL2 file digest is on the text with AM-15's ten values unfilled; put back, the committed file gives it.
    const unfilled = JSON.parse(JSON.stringify(entryOf(j, "AM-15"))) as Record<string, unknown>;
    const ow = unfilled["ownersWord"] as Record<string, unknown>;
    for (const [path, placeholder] of AM15_FILLED) {
      const parent = path.slice(0, -1).reduce<Record<string, unknown>>((o, k) => o[k] as Record<string, unknown>, ow);
      parent[path[path.length - 1]!] = placeholder;
    }
    // FL2's file is AM-1 to AM-19 (AM-20 and AM-21 were appended after it, by FL3).
    expect(amendmentsDigest({ ...j, entries: [...j.entries.slice(0, AM15_AT), unfilled, ...j.entries.slice(AM15_AT + 1, AM18_AT + 2)] })).toBe("fnv1a:a40bdccc");
    expect(amendmentsDigest({ ...j, entries: j.entries.slice(0, AM18_AT + 2) })).toBe(BEFORE_AM20_DIGEST);
    expect(amendmentsDigest(j)).toBe(PINNED_DIGEST);
    expect(amendmentsDigest({ ...j, entries: j.entries.slice(0, AM18_AT) })).toBe(BEFORE_AM18_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("AM-18 reads at step 7 and 5b, supersedes nothing, names nine rows untouched, files the readings AM-11 left to the entry that relocates 5b, and amends AM-10's missSplit, which 5b's view reads amended and 5a's and step 6's as filed", () => {
    const e = am("AM-18");
    expect(e.filedBeforeStep).toBe("7");
    expect(e.steps).toEqual(["7", "5b"]);
    expect(e.supersedes).toEqual([]);
    expect(e.untouched).toEqual(["s5b.pressure", "s5b.release", "s7.pressure", "s7.pressuredReachingHit", "s10.dial.blockClock", "mr.class.supply", "mr.class.timing", "acc.pressuredCurve.bins", "acc.pressuredCurve.rms"]);
    const ids = new Set(filing().bands.clauses.map((c) => c.id));
    for (const id of e.untouched) expect(ids.has(id), id).toBe(true);
    expect(e.defaults).toEqual(["D1", "D13"]);
    expect(e.adrLines).toEqual([946, 948]);
    for (const l of [...e.adrLines, ...e.cites]) expect(l >= 1 && l <= ADR_089_LINES, String(l)).toBe(true);
    expect(e.record).toBe("ADR-089 Appendix K, K.14");
    expect(e.ownersWord).toBeNull();
    expect(() => guardRuleOf(e)).toThrow(/^AM-18 supersedes nothing, not the guard/);
    expect(Object.keys(e.rule)).toEqual(["readings", "amends"]);
    const r = e.rule["readings"] as Record<string, string>;
    expect(Object.keys(r)).toEqual(["newCount", "reader", "rows", "selectionBuild", "twin", "secondGrading", "guardMap", "missSplit"]);
    expect(r["newCount"]).toMatch(/^The owner's count of a pressured dropback, read as Plus contact while the Q1 card is open: /);
    expect(r["guardMap"]).toMatch(/^AM-19, filed with this entry in the same commit: /);
    // AM-10's missSplit, amended in place: the views of step 7, 5b and later read it amended; 5a's and step 6's hold no AM-18.
    const [a] = e.rule["amends"] as unknown as readonly { entry: string; path: string; was: string; becomes: string }[];
    expect([a!.entry, a!.path]).toEqual(["AM-10", "rule.readings.missSplit"]);
    expect(a!.becomes.startsWith(`${a!.was} Once steps 6 and 7 are built (AM-18), `)).toBe(true);
    const whole = committed();
    const asFiled = (entryOf(whole, "AM-10").rule["readings"] as Record<string, string>)["missSplit"]!;
    expect(asFiled.split(a!.was)).toHaveLength(2);
    const amended = asFiled.replace(a!.was, a!.becomes);
    for (const step of ["7", "5b", "8a"] as const) expect(amendedRuleText(amendmentsAtStep(whole, step), "AM-10", "rule.readings.missSplit"), step).toBe(amended);
    for (const step of ["5a", "6"] as const) expect(amendedRuleText(amendmentsAtStep(whole, step), "AM-10", "rule.readings.missSplit"), step).toBe(asFiled);
    // The 5b re-selection's words still hold on 5b's view.
    expect(am10WordsProblems(entryOf(amendmentsAtStep(whole, "5b"), "AM-10"))).toEqual([]);
  });

  it("AM-19 is the relocated 5b's guard: AM-12's rule but for its 5b map, AM-8's two pairs restated with H0W against F0 and J0W and JFW against H0W, and F0 and H0W played fresh; guardFor gives it at 5b alone", () => {
    const e = am("AM-19");
    const am12 = am("AM-12");
    expect(e.filedBeforeStep).toBe("7");
    expect(e.steps).toEqual(["5b"]);
    expect([e.supersedes, e.untouched, e.defaults]).toEqual([am12.supersedes, am12.untouched, am12.defaults]);
    expect(e.supersedes).toEqual(["guard.mix", "guard.byClass"]);
    expect(e.adrLines).toEqual([1306, 1308]);
    for (const l of [...e.adrLines, ...e.cites]) expect(l >= 1 && l <= ADR_089_LINES, String(l)).toBe(true);
    expect(e.record).toBe("ADR-089 Appendix K, K.15");
    expect(e.ownersWord).toBeNull();
    const r19: Record<string, unknown> = { ...e.rule };
    const r12: Record<string, unknown> = { ...am12.rule };
    expect(r19["bases"]).toEqual({ "5b": AM19_5B });
    expect(Object.keys(r19["freshBases"] as Record<string, string>)).toEqual(["F0", "H0W"]);
    // AM-12's exception, D1 on the generated league's seed set 2 (I.13), restated as filed.
    expect(r19["replayExceptions"]).toEqual(r12["replayExceptions"]);
    expect(Object.keys(r19)).toEqual(Object.keys(r12));
    for (const k of ["bases", "freshBases"]) {
      delete r19[k];
      delete r12[k];
    }
    expect(r19).toEqual(r12);
    const g = guardWithView(committed(), "5b");
    expect(g.entry.id).toBe("AM-19");
    expect(g.bases).toEqual(AM19_5B);
    expect(g.view).toBe("S5");
    expect(g.classify).toBe(throwClassOfS5);
    for (const [id, fresh] of [["F0", true], ["H0W", true], ["D1", false], ["F5", false]] as const) expect(isFreshBase(g.rule, id), id).toBe(fresh);
    expect(replayExceptionOf(g.rule, "D1", "gen", 2)).toBeDefined();
    for (const id of Object.entries(AM19_5B).flat()) expect(isAnyArmId(id), id).toBe(true);
    // AM-8's two pairs are step 5's own arms' bases; the other three are step 7's second grading's, the table the 5b preflight reads.
    const own = Object.entries(AM19_5B).filter(([arm]) => step5ArmDef(arm as ArmId) !== undefined);
    expect(Object.fromEntries(own)).toEqual((am("AM-8").rule["bases"] as Record<string, Record<string, string>>)["5b"]);
    for (const [arm, base] of own) expect(step5ArmDef(arm as ArmId)!.base, arm).toBe(base);
    expect(Object.fromEntries(Object.entries(AM19_5B).filter(([arm]) => step5ArmDef(arm as ArmId) === undefined))).toEqual(STEP7_SECOND_GRADING_BASES);
    // AM-19 reads at 5b alone: step 7's guard stays AM-16's, step 6's AM-12's and 5a's AM-8's.
    expect(guardFor(committed(), "5b").entry.id).toBe("AM-19");
    expect(guardFor(committed(), "7").entry.id).toBe("AM-16");
    expect(guardFor(committed(), "6").entry.id).toBe("AM-12");
    expect(guardFor(committed(), "5a").entry.id).toBe("AM-8");
  });

  it("leaves the views at steps 0 to 6 where they were; 7, 5b and every later step read the whole file, 5b's under its pin and the re-selection's; step 6's pin stays, and step 7's, null until its readings were filed, is the whole file's digest since FL3", () => {
    const file = committed();
    expect([amendmentsDigestAtStep(file, "0"), amendmentsDigestAtStep(file, "1")]).toEqual(["fnv1a:3aacb6ea", "fnv1a:3aacb6ea"]);
    expect(amendmentsDigestAtStep(file, "2")).toBe(STEP2_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "3")).toBe(STEP3_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "4")).toBe(STEP4_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "5a")).toBe(STEP5A_VIEW_DIGEST);
    expect(amendmentsDigestAtStep(file, "6")).toBe(BEFORE_AM15_DIGEST);
    for (const step of ["0", "1", "2", "3", "4", "5a", "6"] as const) for (const id of ["AM-18", "AM-19"]) expect(amendmentsAtStep(file, step).entries.map((x) => x.id), `${step} ${id}`).not.toContain(id);
    expect(amendmentsAtStep(file, "7").entries.map((x) => x.id)).toEqual(UP_TO_AM21);
    expect(amendmentsDigestAtStep(file, "7")).toBe(THROUGH_AM21_DIGEST);
    for (const step of ["5b", "8a", "8b", "9", "10", "11"] as const) {
      expect(amendmentsAtStep(file, step).entries.map((x) => x.id), step).toEqual(step === "5b" ? UP_TO_AM26 : step === "8a" ? UP_TO_AM28 : step === "8b" ? UP_TO_AM29 : step === "9" ? UP_TO_AM30 : UP_TO_AM34);
      expect(amendmentsDigestAtStep(file, step), step).toBe(step === "5b" ? THROUGH_AM26_DIGEST : step === "8a" ? THROUGH_AM28_DIGEST : step === "8b" ? THROUGH_AM29_DIGEST : step === "9" ? THROUGH_AM30_DIGEST : PINNED_DIGEST);
    }
    expect([AMENDMENTS_DIGEST, STEP5B_AMENDMENTS_PIN, RESELECT_VIEW_PIN]).toEqual([PINNED_DIGEST, THROUGH_AM26_DIGEST, THROUGH_AM26_DIGEST]);
    expect(STEP6_AMENDMENTS_PIN).toBe(BEFORE_AM15_DIGEST);
    expect(STEP7_AMENDMENTS_PIN).toBe(THROUGH_AM21_DIGEST);
  });

  it("is recorded in K.14 and K.15, appended after K.13: the entries' digests, the file's move from FL1's digest, the first half's engine commits and K2's count fold, the time both chances were shown, and the 5b preflight's commit; no bracketed field is left", () => {
    const adr = adrText();
    const starts = STEP7_RECORD_HEADINGS.map((h) => adr.indexOf(`\n${h}\n`));
    const [, , , k14, k15] = starts.map((s, i) => adr.slice(s, starts[i + 1] ?? adr.length));
    expect(k14).toContain(`(its own digest \`${ENTRY_PINS["AM-18"]!}\`; with AM-19 the file's digest moves from \`${BEFORE_AM18_DIGEST}\` to \`${BEFORE_AM20_DIGEST}\`, the new \`AMENDMENTS_DIGEST\`, with 5b's view and \`RESELECT_VIEW_PIN\`; step 6's view stays \`${BEFORE_AM15_DIGEST}\`)`);
    expect(k14).toContain("once the build carried step 7's count (E2's `b7742ab` to `8507bd5` and K2's `3abd862`, gate shut)");
    expect(k15).toContain(`(its own digest \`${ENTRY_PINS["AM-19"]!}\`; the file's digest as K.14 gives it)`);
    expect(k15).toContain("after the owner was shown both chances below (2026-12-01 14:09:01Z, on the step-7 owner page linked in the thread)");
    expect(k15).toContain("reads the three second-grading pairs from their own table (`fd92776`), the arms refused until");
    for (const k of [k14!, k15!]) {
      expect(k).not.toMatch(/\[[^\]\n]*\]/);
      expect(k).not.toMatch(/[–—]/);
    }
    expect(k14!.trimEnd().endsWith("AM-18 is shown; the count reads Plus contact until the owner answers the Q1 card.")).toBe(true);
    expect(k15!.trimEnd().endsWith("AM-19 is the guard alone; the owner was shown both chances.")).toBe(true);
    // K.15 ended the file until FL3; K.16 follows it.
    expect(k15!.endsWith("AM-19 is the guard alone; the owner was shown both chances.\n")).toBe(true);
  });
});

/** AM-20's place in the committed file (entry 19); AM-21 follows it. */
const AM20_AT = 19;
/** AM-20's and AM-21's "TO FILL" leaves as `filing.md` §7.2 and §8.2 file them, each with the value FL3 filled from the owner's words (step 7 `owner-answers.md`, word for word). */
const AM20_FILLED: readonly (readonly [path: readonly string[], placeholder: string, value: string])[] = [
  [["ownersWord", "ts"], "TO FILL: the time of the owner's typed yes for the first half's contracts edits, as the platform records it", "2026-12-01T18:58:15Z"],
  [["ownersWord", "words"], "TO FILL: the owner's typed yes for the first half's contracts edits, word for word", "Yes, make contracts edits P13, P14, P15 and P21"],
];
const AM21_FILLED: readonly (readonly [path: readonly string[], placeholder: string, value: string])[] = [
  [["ownersWord", "ts"], "TO FILL: the time of the owner's typed yes for the second half's contracts edits, the last of the owner's three answers for this entry (two taps and the typed yes), as the platform records it", "2026-12-01T23:35:43Z"],
  [["ownersWord", "words"], "TO FILL: the owner's typed yes for the second half's contracts edits, word for word", "Yes, make contracts edits P10r, P19r, P22, P23 and P24."],
  [["ownersWord", "cards", "tackleBox", "ts"], "TO FILL: the time of the owner's tap, as the platform records it", "2026-12-01T18:59:29Z"],
  [["ownersWord", "cards", "tackleBox", "question"], "TO FILL: the card's question as posted", "Let Pocket Feel also judge whether he is outside the tackle box?"],
  [["ownersWord", "cards", "tackleBox", "tapped"], "TO FILL: the option's label as tapped", "One rating"],
  [["ownersWord", "cards", "tackleBox", "option"], "TO FILL: that option's consequence as posted", "Pocket Feel sets both his clock and his feel for the box, and its one-line description gains a few words (contracts edit P19r)."],
  [["ownersWord", "cards", "grounding", "ts"], "TO FILL: the time of the owner's tap, as the platform records it", "2026-12-01T19:00:57Z"],
  [["ownersWord", "cards", "grounding", "question"], "TO FILL: the card's question as posted", "Call intentional grounding when he throws it away inside the box, no receiver near?"],
  [["ownersWord", "cards", "grounding", "tapped"], "TO FILL: the option's label as tapped", "Call it"],
  [["ownersWord", "cards", "grounding", "option"], "TO FILL: that option's consequence as posted", "A wrong throwaway is flagged under the NFL rule, loss of down and 10 yards or the spot of the pass, with the pocket switch on only; it would be the first foul any game plays."],
  [["rule", "answers", "tackleBox"], "TO FILL from ownersWord.cards.tackleBox: ONE_RATING (Pocket Feel carries his feel for the tackle box) or TWO_JUDGMENTS (Awareness carries it)", "ONE_RATING"],
  [["rule", "answers", "grounding"], "TO FILL from ownersWord.cards.grounding: CALL (a wrong throwaway is flagged as intentional grounding) or COUNT (it is counted and reported, with no flag)", "CALL"],
];
/** The Orchestrator's additions at FL3 (rulings of 2026-12-16), each a leaf the filing's text does not carry: #423's answer A2 and its shown words on AM-20, the bail's reading on AM-21. */
const FL3_ADDED: Readonly<Record<string, readonly (readonly string[])[]>> = {
  "AM-20": [["rule", "answers", "stepUpSack"], ["rule", "shown", "stepUpSack"]],
  "AM-21": [["rule", "shown", "bail"]],
};
const at = (o: unknown, path: readonly string[]): unknown => path.reduce<unknown>((x, k) => (x as Record<string, unknown>)[k], o);
/** The entry as `filing.md` writes it: the Orchestrator's additions taken out and every filled leaf put back to its "TO FILL". */
const asFilingWrites = (e: unknown, id: "AM-20" | "AM-21"): Record<string, unknown> => {
  const u = JSON.parse(JSON.stringify(e)) as Record<string, unknown>;
  for (const path of FL3_ADDED[id]!) delete (at(u, path.slice(0, -1)) as Record<string, unknown>)[path[path.length - 1]!];
  for (const [path, placeholder] of id === "AM-20" ? AM20_FILLED : AM21_FILLED) (at(u, path.slice(0, -1)) as Record<string, unknown>)[path[path.length - 1]!] = placeholder;
  return u;
};

describe("AM-20 and AM-21: step 7's readings, the first half and the second (ADR-089 Appendix K, K.16 and K.17), filed together before step 7's first arm (FL3)", () => {
  const am = (id: string): ReturnType<typeof entryOf> => entryOf(committed(), id);

  it("appends AM-20 and AM-21 after AM-19; put back as filing.md writes them, each digests as the planning measured, and with AM-15's ten values put back too the file digests as the planning measured it", () => {
    const j = committed();
    expect(j.entries.slice(AM20_AT).map((e) => e.id)).toEqual(["AM-20", "AM-21", "AM-22", "AM-23", "AM-24", "AM-25", "AM-26", "AM-27", "AM-28", "AM-29", "AM-30", "AM-31", "AM-32", "AM-33", "AM-34"]);
    expect(j.entries.map((e) => e.id)).toEqual(UP_TO_AM34);
    for (const id of ["AM-20", "AM-21"]) expect(stableDigest(entryOf(j, id)), id).toBe(ENTRY_PINS[id]);
    const u20 = asFilingWrites(am("AM-20"), "AM-20");
    const u21 = asFilingWrites(am("AM-21"), "AM-21");
    // filing.md §9.1: the texts' digests, measured by the planning on filing.md's blocks.
    expect([stableDigest(u20), stableDigest(u21)]).toEqual(["fnv1a:50c26a7f", "fnv1a:bc0be9c0"]);
    const am15 = JSON.parse(JSON.stringify(entryOf(j, "AM-15"))) as Record<string, unknown>;
    for (const [path, placeholder] of AM15_FILLED) (at(am15["ownersWord"], path.slice(0, -1)) as Record<string, unknown>)[path[path.length - 1]!] = placeholder;
    expect(amendmentsDigest({ ...j, entries: [...j.entries.slice(0, AM15_AT), am15, ...j.entries.slice(AM15_AT + 1, AM20_AT), u20, u21] } as AmendmentsFile)).toBe("fnv1a:f24dc3f9");
    expect(amendmentsDigest({ ...j, entries: j.entries.slice(0, AM20_AT) })).toBe(BEFORE_AM20_DIGEST);
    expect(amendmentsDigest(j)).toBe(PINNED_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
    // No "TO FILL" is left, in these entries or any other.
    expect(JSON.stringify(j)).not.toContain("TO FILL");
  });

  it("fills every TO FILL with the owner's words as owner-answers.md gives them, word for word, and the second half's answers from the taps", () => {
    for (const [id, filled] of [["AM-20", AM20_FILLED], ["AM-21", AM21_FILLED]] as const) for (const [path, , value] of filled) expect(at(am(id), path), `${id} ${path.join(".")}`).toBe(value);
    const r21 = am("AM-21").rule as { answers: Record<string, string> };
    expect(r21.answers).toEqual({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });
    expect(at(am("AM-21"), ["ownersWord", "cards", "tackleBox", "tapped"])).toBe("One rating");
    expect(at(am("AM-21"), ["ownersWord", "cards", "grounding", "tapped"])).toBe("Call it");
    // The taps came before the typed yes, which is the entry's time.
    const ts = (p: readonly string[]): number => Date.parse(at(am("AM-21"), p) as string);
    expect(ts(["ownersWord", "cards", "tackleBox", "ts"])).toBeLessThan(ts(["ownersWord", "ts"]));
    expect(ts(["ownersWord", "cards", "grounding", "ts"])).toBeLessThan(ts(["ownersWord", "ts"]));
  });

  it("ties AM-20's answers to the grader: neverRises TWO_SE and #423's A2 are the gate's options, A2 filed as the Orchestrator's reading with no owner's word", () => {
    const e = am("AM-20");
    expect(e.record).toBe("ADR-089 Appendix K, K.16");
    expect([e.filedBeforeStep, e.steps]).toEqual(["7", ["7", "5b"]]);
    const r = e.rule as { answers: Record<string, string>; shown: Record<string, Record<string, unknown>> };
    expect(r.answers).toEqual({ neverRises: "TWO_SE", stepUpSack: "A2" });
    expect(STEP7_FIRST_HALF_ANSWERS.neverRises).toContain(r.answers["neverRises"]);
    expect(STEP7_FIRST_HALF_ANSWERS.stepUpSack).toEqual([r.answers["stepUpSack"]]);
    expect(r.shown["stepUpSack"]!["answered"]).toBeNull();
    expect(r.shown["stepUpSack"]!["ownersWord"]).toBeNull();
    expect(String(r.shown["stepUpSack"]!["basis"])).toContain("the Orchestrator's reading");
    expect(String(r.shown["stepUpSack"]!["answer"])).toContain("40 arms that carry stepUpSizing");
    // 40 of step 7's arms carry the step-up sizing, as the filed answer counts them.
    expect(STEP7_ARM_DEFS.filter((d) => JSON.stringify(d).includes("stepUpSizing")).length).toBe(40);
    expect(S7_FL3_FILED.stepUpSack).toContain("A2");
  });

  it("ties AM-21's answers to the overlay's leaves: ONE_RATING builds Pocket Feel behind the box, CALL is the grounding leaf, TO_THE_TENTH the tick; the recommended options are the filed ones", () => {
    const answers = (am("AM-21").rule as unknown as { answers: FeelOptions }).answers;
    expect(answers).toEqual(RECOMMENDED_FEEL_OPTIONS);
    for (const [q, list] of Object.entries(STEP7_SECOND_HALF_ANSWERS)) expect(list, q).toContain((answers as unknown as Record<string, string>)[q]);
    const block = feelBlockOf(FEEL_PARTS, answers);
    expect(BOX_RATING_OF[answers.tackleBox]).toBe("POCKET_FEEL");
    expect(block.boxRating).toBe("POCKET_FEEL");
    expect(block.grounding).toBe("CALL");
    expect(block.guessTick).toBe("TO_THE_TENTH");
    const bail = (am("AM-21").rule as { shown: Record<string, Record<string, unknown>> }).shown["bail"]!;
    expect(bail["answered"]).toBeNull();
    expect(String(bail["basis"])).toContain("the Orchestrator's reading");
    expect(String(bail["reading"])).toContain("only when its response reacts to a rusher");
  });

  it("sets STEP7_AMENDMENTS_PIN to step 7's view, the whole file; step 6's view stays where it was", () => {
    const file = committed();
    expect(STEP7_AMENDMENTS_PIN).toBe(amendmentsDigestAtStep(file, "7"));
    expect(STEP7_AMENDMENTS_PIN).toBe(THROUGH_AM21_DIGEST);
    expect(amendmentsDigest({ ...file, entries: file.entries.slice(0, AM20_AT + 2) })).toBe(THROUGH_AM21_DIGEST);
    expect([AMENDMENTS_DIGEST, STEP5B_AMENDMENTS_PIN, RESELECT_VIEW_PIN]).toEqual([PINNED_DIGEST, THROUGH_AM26_DIGEST, THROUGH_AM26_DIGEST]);
    expect(amendmentsDigestAtStep(file, "6")).toBe(BEFORE_AM15_DIGEST);
    for (const step of ["0", "1", "2", "3", "4", "5a", "6"] as const) for (const id of ["AM-20", "AM-21"]) expect(amendmentsAtStep(file, step).entries.map((x) => x.id), `${step} ${id}`).not.toContain(id);
  });

  it("is recorded in K.16 and K.17, appended after K.15: the typed yeses and taps with their times, the commits, the digests, the targets and the hemmed-in share, and the Orchestrator's readings; no bracketed field is left, and the file ends with K.17's last line", () => {
    const adr = adrText();
    const starts = STEP7_RECORD_HEADINGS.map((h) => adr.indexOf(`\n${h}\n`));
    const [, , , , , k16, k17] = starts.map((s, i) => adr.slice(s, starts[i + 1] ?? adr.indexOf("\n## Appendix L: the step-7 record\n")));
    expect(k16).toContain(`(its own digest \`${ENTRY_PINS["AM-20"]!}\` on the filled text; with AM-21 the file's digest moves from \`${BEFORE_AM20_DIGEST}\` to \`${THROUGH_AM21_DIGEST}\`, the new \`AMENDMENTS_DIGEST\` and \`STEP7_AMENDMENTS_PIN\`, with 5b's view and \`RESELECT_VIEW_PIN\`; step 6's view stays \`${BEFORE_AM15_DIGEST}\`)`);
    expect(k16).toContain("(\"Yes, make contracts edits P13, P14, P15 and P21\", at 2026-12-01 18:58:15Z)");
    expect(k16).toContain("(contracts commit `3dfccc1`) and the lift (`aeea75e` in the engine and `38caac5` in calibration)");
    expect(k16).toContain("the look target 50 and J10's one-roll target 37");
    expect(k16).toContain("the answer A2");
    expect(k16).toContain("J10 is held by name");
    expect(k17).toContain(`(its own digest \`${ENTRY_PINS["AM-21"]!}\` on the filled text; the file's digest as K.16 gives it)`);
    expect(k17).toContain("(\"Yes, make contracts edits P10r, P19r, P22, P23 and P24.\", at 2026-12-01 23:35:43Z)");
    expect(k17).toContain("(contracts commit `995805a`)");
    for (const [path, , value] of AM21_FILLED) if (path[1] === "cards" && path[3] !== "ts") expect(k17, path.join(".")).toContain(path[3] === "tapped" ? `**${value}**` : value);
    for (const t of ["2026-12-01 18:59:29Z", "2026-12-01 19:00:57Z"]) expect(k17, t).toContain(t);
    expect(k17).toContain("1 of 1,265 hemmed-in ticks");
    expect(k17).toContain("(JF5 against JF4, under ONE_RATING)");
    for (const k of [k16!, k17!]) {
      expect(k).not.toMatch(/\[[^\]\n]*\]/);
      expect(k).not.toMatch(/[–—]/);
    }
    expect(k16!.trimEnd().endsWith("AM-20 holds the owner's typed yes for the first half; \"never rises\" and the rest are shown.")).toBe(true);
    expect(k17!.trimEnd().endsWith("AM-21 holds the owner's typed yes for the second half and two answers; the guess on the tick and the rest are shown.")).toBe(true);
    expect(adr.split("\n")[4891]).toBe(k17!.trimEnd().split("\n").at(-1));
  });

  it("tells ADR-093 by a note after its line 1,058 (under CALL): lines 1 to 1,058 unchanged in count, the note dated FL3's day with the owner's Call it", () => {
    const adr93 = readFileSync(join(PKG, "../../docs/decisions/ADR-093-penalties-called-by-human-officials.md"), "utf8").split("\n");
    expect(adr93).toHaveLength(1061);
    expect(adr93[1058]).toBe("");
    expect(adr93[1057]).toBe("| **total** | **595** | 16 files |");
    expect(adr93[1059]!.startsWith("*A note appended after the last line (2026-12-16, with ADR-089's amendment AM-21; nothing above is changed).* Lines 1 to 1,058 of this file are unchanged.")).toBe(true);
    expect(adr93[1059]).toContain("by the owner's answer **Call it** (2026-12-01 19:00:57Z)");
    expect(adr93[1059]!.endsWith("ADR-089's record of this is its Appendix K, K.17.")).toBe(true);
    expect(adr93[1059]).not.toMatch(/\[[^\]\n]*\]/);
    expect(adr93[1060]).toBe("");
  });
});

describe("AM-22: the relocated 5b's build, readings and gate, filed before 5b (ADR-089 Appendix L, L.9)", () => {
  const am22 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-22");
  const rule = (): Record<string, any> => am22().rule as Record<string, any>;

  it("is the 22nd entry, pinned by its own digest, filed before 5b, read at 5b alone, supersedes nothing, and validates", () => {
    const j = committed();
    expect(j.entries[21]!.id).toBe("AM-22");
    expect(stableDigest(am22())).toBe(ENTRY_PINS["AM-22"]);
    expect(am22().filedBeforeStep).toBe("5b");
    expect(am22().steps).toEqual(["5b"]);
    expect(am22().supersedes).toEqual([]);
    expect(am22().record).toBe("ADR-089 Appendix L, L.9");
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
    expect(JSON.stringify(j)).not.toContain("TO FILL");
  });

  it("moves the whole file and 5b's view, and leaves step 7's view, and every view before it, where it was", () => {
    const file = committed();
    expect(amendmentsDigestAtStep(file, "7")).toBe(THROUGH_AM21_DIGEST);
    expect(amendmentsAtStep(file, "7").entries.map((e) => e.id)).not.toContain("AM-22");
    expect(amendmentsDigestAtStep(file, "5b")).toBe(THROUGH_AM26_DIGEST);
    expect(STEP7_AMENDMENTS_PIN).toBe(THROUGH_AM21_DIGEST);
    expect(STEP5B_AMENDMENTS_PIN).toBe(THROUGH_AM26_DIGEST);
    expect(RESELECT_VIEW_PIN).toBe(THROUGH_AM26_DIGEST);
  });

  it("holds the owner's tap of 2026-12-18 02:58:57Z, the gate's reading by that time, and step 7's four misses word for word from its final record", () => {
    expect(am22().ownersWord).toMatchObject({ ts: "2026-12-18T02:58:57Z", words: "Accept, start 5b" });
    expect(rule()["gate"]["5b"]["answeredAt"]).toBe((am22().ownersWord as { ts: string }).ts);
    const s7 = JSON.parse(readFileSync(join(PKG, "reports/adr-089-step7.json"), "utf8")) as { outcome: { misses: string[] } };
    expect(s7.outcome.misses).toHaveLength(4);
    for (const m of s7.outcome.misses) expect(rule()["knownMisses"], m).toContain(m);
    expect(rule()["s5aMiss"]).toBe("s5a.cleanScramble: flat 12.96, gen 6.89 against 2 to 6");
    expect(rule()["knownMisses"]).toContain(rule()["s5aMiss"]);
  });

  it("files O2 to O9 as CHOSEN, Q1 as the owner's second ruling with the first ruling and its measurement kept as history, and Q2 as one look target", () => {
    const r = rule()["readings"];
    for (const o of ["O2", "O3", "O4", "O5", "O6", "O7", "O8", "O9"]) expect(r[o]["status"], o).toBe("CHOSEN");
    expect(r["Q1"]["status"]).toBe("OWNER RULING");
    expect(r["Q1"]["ts"]).toBe("2026-12-18T12:40:33Z");
    expect(r["Q1"]["reading"]).toContain("Look for him like anyone else");
    expect(r["Q1"]["reading"]).toContain("NO early registration");
    expect(r["Q1"]["reading"]).toContain("noLook.PUSH");
    expect(r["Q1"]["reading"]).toContain("shape S only");
    // The first ruling and its measurement stay in the entry as history.
    for (const h of ["2026-12-18T03:21:59Z", "first BLOCKER_BEATEN report", "a fifth", "second BEATEN report in a row", "92.7%", "96.3%", "98.9%", "99.3%", "99.7%", "91.4% to 100%", "89.4% to 100%"]) expect(r["Q1"]["reading"], h).toContain(h);
    for (const h of ["alarms come to nothing", "alarm shares", "gen N10 84%, N11 92%, N12 98%, N13 98%, N14 99%", "flat 92% to 100%"]) expect(r["Q1"]["reading"], h).toContain(h);
    // The cards' words, exactly as the owner saw them (the thread's record), in the order tapped.
    const ow = am22().ownersWord as unknown as { ts: string; words: string; question: { words: string; option: string }; alsoTapped: { ts: string; words: string; question: { words: string; option: string } }[] };
    expect(ow.question).toEqual({
      words: "Accept step 7's four misses and start the next pocket step (5b)?",
      option: "Step 7's misses go on the record as known, and I start 5b, which picks the line's block timing on the new build. The QB judgment and vision cone are written up meanwhile and built right after.",
    });
    expect(ow.alsoTapped).toEqual([
      {
        ts: "2026-12-18T03:14:14Z",
        words: "Build the feel for it first",
        question: {
          words: "How should 5b test the gradual block clock, which the QB's new feel can't run on?",
          option: "I first make the QB's feel work on the gradual clock, then test all 14 settings on the full build. This adds about 3 to 4 days.",
        },
      },
      {
        ts: "2026-12-18T03:21:59Z",
        words: "Yes, from the first walk-back",
        question: {
          words: "On the gradual clock, should the QB feel a bull rush once his blocker is first walked back?",
          option: "He notices a bull rusher the first half second the blocker gives ground, even if that rusher never gets home. If over a fifth of those alarms come to nothing, it tightens to two half seconds in a row.",
        },
      },
      {
        ts: "2026-12-18T12:40:33Z",
        words: "Look for him like anyone else",
        question: {
          words: "How should the QB sense a bull rusher on the gradual clock?",
          option: "No early warning for a bull rush. The half-second checks find him once he is really winning. Small engine change, then 5b runs.",
        },
      },
    ]);
    expect(r["Q2"]["reading"]).toContain("One look target");
    expect((am22().ownersWord as unknown as { o1: { answer: string } }).o1.answer).toBe("D");
  });
});

describe("AM-24: the distance build's one more tuning round, filed before 5b (ADR-089 Appendix M, M.10)", () => {
  const am24 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-24");

  it("is the 24th entry, pinned by its own digest, filed before 5b, read at 5b alone, supersedes nothing", () => {
    expect(committed().entries[23]!.id).toBe("AM-24");
    expect(stableDigest(am24())).toBe(ENTRY_PINS["AM-24"]);
    expect([am24().filedBeforeStep, am24().steps, am24().supersedes]).toEqual(["5b", ["5b"], []]);
    expect(am24().record).toBe("ADR-089 Appendix M, M.10");
    expect(adrText()).toContain("### M.10 AM-23's results, the owner's word, and AM-24");
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("holds the owner's card tap word for word, cites R23 to R27, and leaves AM-23's view where it was", () => {
    expect(am24().ownersWord).toMatchObject({ ts: "2026-12-24T17:53:47Z", words: "Tune it once more", question: { words: "Tune the distance build once more before moving on?" } });
    expect(Object.keys(am24().rule["readings"] as Record<string, string>)).toEqual(["R23", "R24", "R25", "R26", "R27"]);
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "5b"), "AM-23"))).toBe(THROUGH_AM23_DIGEST);
    expect(amendmentsDigest({ ...committed(), entries: committed().entries.slice(0, 23) })).toBe(THROUGH_AM23_DIGEST);
  });
});

describe("AM-25: the second grading at T6, filed before 5b (ADR-089 Appendix M, M.12)", () => {
  const am25 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-25");

  it("is the 25th entry, pinned by its own digest, filed before 5b, read at 5b alone, supersedes nothing", () => {
    expect(committed().entries[24]!.id).toBe("AM-25");
    expect(stableDigest(am25())).toBe(ENTRY_PINS["AM-25"]);
    expect([am25().filedBeforeStep, am25().steps, am25().supersedes]).toEqual(["5b", ["5b"], []]);
    expect(am25().record).toBe("ADR-089 Appendix M, M.12");
    expect(adrText()).toContain("### M.12 The second grading at T6");
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R29 to R34 in the ADR's words and leaves AM-24's view and step 7's where they were", () => {
    const readings = am25().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R29", "R30", "R31", "R32", "R33", "R34"]);
    const m12 = adrText().slice(adrText().indexOf("### M.12 ")).replaceAll("`", "");
    for (const [id, text] of Object.entries(readings)) expect(m12, id).toContain(text.slice(text.indexOf("): ") + 3, text.indexOf("): ") + 120));
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "5b"), "AM-24"))).toBe(THROUGH_AM24_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "7"))).toBe(THROUGH_AM21_DIGEST);
  });
});

describe("AM-26: the second grading's fixes after its faulted run, filed before 5b (ADR-089 Appendix M, M.13)", () => {
  const am26 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-26");

  it("is the 26th entry, pinned by its own digest, filed before 5b, read at 5b alone, supersedes nothing", () => {
    expect(committed().entries[25]!.id).toBe("AM-26");
    expect(stableDigest(am26())).toBe(ENTRY_PINS["AM-26"]);
    expect([am26().filedBeforeStep, am26().steps, am26().supersedes, am26().ownersWord]).toEqual(["5b", ["5b"], [], null]);
    expect(am26().record).toBe("ADR-089 Appendix M, M.13");
    expect(adrText()).toContain("### M.13 The second grading's faulted run");
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R36 to R39 in the ADR's words, shows its proofs, and leaves AM-25's view and step 7's where they were", () => {
    const readings = am26().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R36", "R37", "R38", "R39"]);
    const m13 = adrText().slice(adrText().indexOf("### M.13 ")).replaceAll("`", "");
    for (const [id, text] of Object.entries(readings)) expect(m13, id).toContain(text.slice(text.indexOf("): ") + 3, text.indexOf("): ") + 120));
    expect((am26().rule["proofs"] as Record<string, string>)["status"]).toBe("MEASURED");
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "5b"), "AM-25"))).toBe(THROUGH_AM25_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "7"))).toBe(THROUGH_AM21_DIGEST);
  });
});

describe("AM-27: the quarterback's judgment, filed before its first arm (ADR-089 M.17)", () => {
  const am27 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-27");

  it("is the 27th entry, pinned by its own digest, filed before step 8a, so 5b's view and step 7's stay", () => {
    expect(committed().entries[26]!.id).toBe("AM-27");
    expect(stableDigest(am27())).toBe(ENTRY_PINS["AM-27"]);
    expect([am27().filedBeforeStep, am27().steps, am27().supersedes]).toEqual(["8a", ["8a", "8b", "9", "10"], []]);
    expect(am27().record).toBe("ADR-089 M.17");
    expect(amendmentsDigest(amendmentsAtStep(committed(), "5b"))).toBe(THROUGH_AM26_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "7"))).toBe(THROUGH_AM21_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R45 to R51 in the ADR's words, the arms and probes, the fit and nine predictions", () => {
    const readings = am27().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R45", "R46", "R47", "R48", "R49", "R50", "R51"]);
    const m17 = adrText().slice(adrText().indexOf("### M.17 ")).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " ");
    for (const [id, text] of Object.entries(readings)) expect(m17, id).toContain(text.slice("M.17: ".length).replaceAll("`", "").replace(/\s+/g, " "));
    const rule = am27().rule as unknown as { arms: { id: string }[]; fit: Record<string, unknown>; predictions: { id: string }[] };
    expect(rule.arms.map((a) => a.id)).toEqual(["Q0", "Q1", "Q2", "Q3", "Q4", "P50", "P90", "D50", "D90"]);
    expect([rule.fit["target"], rule.fit["lo"], rule.fit["hi"], rule.fit["maxPlays"], rule.fit["seedSet"]]).toEqual([8.84, -40, 25, 8, 1]);
    expect(rule.predictions.map((p) => p.id)).toEqual(["J1", "J2", "J3", "J4", "J5", "J6", "J7", "J8", "J9"]);
  });
});

describe("AM-28: step 8a's two situation fixes, filed before the first arm (ADR-089 M.20)", () => {
  const am28 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-28");

  it("is the 28th entry, pinned by its own digest, filed before step 8a; the judgment's view, 5b's and step 7's stay", () => {
    expect(committed().entries[27]!.id).toBe("AM-28");
    expect(stableDigest(am28())).toBe(ENTRY_PINS["AM-28"]);
    expect([am28().filedBeforeStep, am28().steps, am28().supersedes]).toEqual(["8a", ["8a"], []]);
    expect(am28().record).toBe("ADR-089 M.20");
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "8a"), "AM-27"))).toBe(THROUGH_AM27_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "5b"))).toBe(THROUGH_AM26_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "7"))).toBe(THROUGH_AM21_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R58 to R63 in the ADR's words, the four arms, the grading and its clauses", () => {
    const readings = am28().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R58", "R59", "R60", "R61", "R62", "R63"]);
    const m20 = adrText().slice(adrText().indexOf("### M.20 ")).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " ");
    for (const [id, text] of Object.entries(readings)) expect(m20, id).toContain(text.slice("M.20: ".length).replaceAll("`", "").replace(/\s+/g, " "));
    const rule = am28().rule as unknown as { arms: { id: string; situationFixes: unknown }[]; grading: { clauses: { id: string; arms: string[] }[] }; records: string[] };
    expect(rule.arms.map((a) => a.id)).toEqual(["U0", "U1", "U2", "U3"]);
    expect(rule.arms[3]!.situationFixes).toEqual({ twoMinuteOnHalves: true, goalToGo: true });
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(["s8a.flag", "s8a.distance", "s8a.off", "s8a.q1q3", "s8a.q1q3.passRate", "s8a.q1q3.timeToThrow"]);
    expect(rule.records).toEqual(["reports/adr-089-step8a.md", "reports/adr-089-step8a.json"]);
  });
});

describe("AM-29: step 8b's situation term, filed before the first arm (ADR-089 M.22, M.23)", () => {
  const am29 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-29");

  it("is the 29th entry, pinned by its own digest, filed before step 8b; step 8a's view, the judgment's, 5b's and step 7's stay", () => {
    expect(committed().entries[28]!.id).toBe("AM-29");
    expect(stableDigest(am29())).toBe(ENTRY_PINS["AM-29"]);
    expect([am29().filedBeforeStep, am29().steps, am29().supersedes]).toEqual(["8b", ["8b"], []]);
    expect(am29().record).toBe("ADR-089 M.22 and M.23");
    expect(amendmentsDigest(amendmentsAtStep(committed(), "8a"))).toBe(THROUGH_AM28_DIGEST);
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "8a"), "AM-27"))).toBe(THROUGH_AM27_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "5b"))).toBe(THROUGH_AM26_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "7"))).toBe(THROUGH_AM21_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R66 to R71 in the ADR's words, the six arms, the grading and its clauses", () => {
    const readings = am29().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R66", "R67", "R68", "R69", "R70", "R71"]);
    const appendix = adrText().slice(adrText().indexOf("### M.22 ")).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " ");
    for (const [id, text] of Object.entries(readings)) expect(appendix, id).toContain(text.slice("M.22: ".length).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " "));
    const rule = am29().rule as unknown as { arms: { id: string; situation: { weights: unknown; places: unknown; mix: unknown } | null }[]; grading: { clauses: { id: string; arms: string[] }[] }; records: string[] };
    expect(rule.arms.map((a) => a.id)).toEqual(["V0", "V1", "V2", "V3", "V4", "V5"]);
    expect(rule.arms[0]!.situation).toBeNull();
    expect(rule.arms[5]!.situation!.weights).toEqual({ sticks: 0.6, halfEnd: -0.35, trailingLate: 0.1 });
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(["s8b.thirdDown", "s8b.pressuredThrowawayByDown", "s8b.p2sBySituation", "s8b.tttTrailing", "s8b.halfEnd.clean", "s8b.halfEnd.pressured", "s8b.centring", "s8b.patience"]);
    expect(rule.records).toEqual(["reports/adr-089-step8b.md", "reports/adr-089-step8b.json"]);
  });
});

describe("AM-30: step 9's spare blocker's help, filed before the first arm (ADR-089 M.26)", () => {
  const am30 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-30");

  it("is the 30th entry, pinned by its own digest, filed before step 9; step 8b's view and the earlier ones stay", () => {
    expect(committed().entries[29]!.id).toBe("AM-30");
    expect(stableDigest(am30())).toBe(ENTRY_PINS["AM-30"]);
    expect([am30().filedBeforeStep, am30().steps, am30().supersedes]).toEqual(["9", ["9"], []]);
    expect(am30().record).toBe("ADR-089 M.26");
    expect(amendmentsDigest(amendmentsAtStep(committed(), "8b"))).toBe(THROUGH_AM29_DIGEST);
    expect(amendmentsDigest(amendmentsAtStep(committed(), "8a"))).toBe(THROUGH_AM28_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R75 to R81 in the ADR's words, the three arms, the grading and its clauses", () => {
    const readings = am30().rule["readings"] as Record<string, string>;
    expect(Object.keys(readings)).toEqual(["R75", "R76", "R77", "R78", "R79", "R80", "R81"]);
    const appendix = adrText().slice(adrText().indexOf("### M.26 ")).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " ");
    for (const [id, text] of Object.entries(readings)) expect(appendix, id).toContain(text.slice("M.26: ".length).replaceAll("`", "").replaceAll("*", "").replace(/\s+/g, " "));
    const rule = am30().rule as unknown as { arms: { id: string; help: unknown }[]; grading: { clauses: { id: string }[] }; records: string[] };
    expect(rule.arms.map((a) => a.id)).toEqual(["Y0", "Y1", "Y2"]);
    expect(rule.arms.map((a) => a.help)).toEqual([null, { scope: "MAX_PROTECT", maxProtectMinBlockers: 7, divisor: 2 }, { scope: "EVERY_SPARE", maxProtectMinBlockers: 7, divisor: 2 }]);
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(["s9.blitz.pressure", "s9.blitz.p2s", "s9.deep", "s9.maxProtect", "s9.doubleTeam", "s9.chip", "s9.drop"]);
    expect(rule.records).toEqual(["reports/adr-089-step9.md", "reports/adr-089-step9.json"]);
  });
});

describe("AM-32: the passer's timing step, filed before the fit or any arm (ADR-089 M.34)", () => {
  const am32 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-32");

  it("is the 32nd entry, pinned by its own digest, filed before step 10, and leaves the window step's view where it was", () => {
    expect(committed().entries[31]!.id).toBe("AM-32");
    expect(stableDigest(am32())).toBe(ENTRY_PINS["AM-32"]);
    expect(am32().filedBeforeStep).toBe("10");
    expect(amendmentsDigest(amendmentsThrough(amendmentsAtStep(committed(), "10"), "AM-31"))).toBe(THROUGH_AM31_DIGEST);
  });

  it("states R97 to R104 as M.34 words them, the four arms and the eight graded checks", () => {
    const rule = am32().rule as unknown as { readonly readings: Record<string, string>; readonly arms: readonly { readonly id: string }[]; readonly grading: { readonly clauses: readonly { readonly id: string }[] } };
    const adr = adrText();
    expect(Object.keys(rule.readings)).toEqual(["R97", "R98", "R99", "R100", "R101", "R102", "R103", "R104"]);
    for (const [id, text] of Object.entries(rule.readings)) {
      const line = adr.split("\n").find((l) => l.startsWith(`- **${id} (`));
      expect(line, id).toBeDefined();
      expect(text.slice(`M.34: ${id} `.length).replace(/^\((.*?)\)\. /, "")).toBe(line!.replace(/^- \*\*.*?\)\.\*\* /, ""));
    }
    expect(rule.arms.map((a) => a.id)).toEqual(["X0", "X1", "X2", "X3"]);
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(TIMING_CLAUSES.map((c) => c.id));
  });
});

describe("AM-31: the throwing-window step, filed before the first arm (ADR-089 M.29)", () => {
  const am31 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-31");

  it("is the 31st entry, pinned by its own digest, filed before step 10; step 9's view stays", () => {
    expect(committed().entries[30]!.id).toBe("AM-31");
    expect(stableDigest(am31())).toBe(ENTRY_PINS["AM-31"]);
    expect([am31().filedBeforeStep, am31().steps, am31().supersedes]).toEqual(["10", ["10"], []]);
    expect(am31().record).toBe("ADR-089 M.29");
    expect(amendmentsDigest(amendmentsAtStep(committed(), "9"))).toBe(THROUGH_AM30_DIGEST);
    expect(amendmentsProblems(copy(), filing())).toEqual([]);
  });

  it("files R84 to R89 in the ADR's words, the five arms, the six graded checks and the owner's word", () => {
    const adr = readFileSync(join(PKG, "../../docs/decisions/ADR-089-the-pocket-on-a-real-clock.md"), "utf8");
    const rule = am31().rule as unknown as {
      readonly readings: Record<string, string>;
      readonly arms: readonly { readonly id: string }[];
      readonly grading: { readonly clauses: readonly { readonly id: string; readonly kind: string }[] };
    };
    expect(Object.keys(rule.readings)).toEqual(["R84", "R85", "R86", "R87", "R88", "R89"]);
    for (const [id, text] of Object.entries(rule.readings)) {
      const head = `M.29: ${id} (`;
      expect(text.startsWith(head), id).toBe(true);
      const words = text.slice(`M.29: ${id} `.length);
      const close = words.indexOf(").") + 2;
      expect(adr.includes(`- **${id} ${words.slice(0, close)}**${words.slice(close)}\n`), id).toBe(true);
    }
    expect(rule.arms.map((a) => a.id)).toEqual(["Z0", "Z1", "Z2", "Z3", "Z4"]);
    expect(rule.grading.clauses.map((c) => [c.id, c.kind])).toEqual(
      ["p2sThirds", "p2sByTerm", "intByAccuracy", "intThirds", "thirdDown", "intLevel"].map((c) => [`s9w.${c}`, "graded"]),
    );
    expect(am31().ownersWord).toEqual({ ts: "2026-12-26T15:07:33Z", words: "Parts 1 to 3" });
  });
});

describe("AM-33: the timing step's second pass, filed before any of its arms (ADR-089 M.37)", () => {
  const am33 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-33");

  it("is the 33rd entry, filed before step 10, shown and not asked, and leaves AM-32's view where it was", () => {
    expect(committed().entries[32]!.id).toBe("AM-33");
    expect(stableDigest(am33())).toBe(ENTRY_PINS["AM-33"]);
    expect([am33().filedBeforeStep, am33().ownersWord, am33().supersedes]).toEqual(["10", null, []]);
    const at10 = amendmentsAtStep(committed(), "10");
    expect(amendmentsDigest(amendmentsThrough(at10, "AM-32"))).toBe(THROUGH_AM32_DIGEST);
    expect(amendmentsDigest(amendmentsThrough(at10, "AM-33"))).toBe(THROUGH_AM33_DIGEST);
    expect([TIMING_PASS2_AMENDMENTS_PIN, TIMING_AMENDMENTS_PIN]).toEqual([THROUGH_AM33_DIGEST, THROUGH_AM32_DIGEST]);
  });

  it("files R109 to R115 word for word, grades X5 on AM-32's eight checks and names no fit", () => {
    const rule = am33().rule as unknown as {
      readonly readings: Record<string, string>;
      readonly arms: readonly { readonly id: string }[];
      readonly grading: { readonly clauses: readonly { readonly id: string; readonly arms: readonly string[] }[] };
    };
    const adr = adrText();
    expect(Object.keys(rule.readings)).toEqual(["R109", "R110", "R111", "R112", "R113", "R114", "R115"]);
    for (const [id, text] of Object.entries(rule.readings)) {
      const body = text.slice(text.indexOf("). ") + 3);
      expect(adr.includes(body), id).toBe(true);
    }
    expect(rule.arms.map((a) => a.id)).toEqual(["X0", "X1", "X4", "X5"]);
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(TIMING_CLAUSES.map((c) => c.id));
    expect(rule.grading.clauses.every((c) => c.arms.join() === "X5")).toBe(true);
  });
});

describe("AM-34: the sack fix, filed before any of its arms (ADR-089 M.42)", () => {
  const am34 = (): ReturnType<typeof entryOf> => entryOf(committed(), "AM-34");

  it("is the 34th entry, filed before step 10 on the owner's tap, and leaves AM-33's view where it was", () => {
    expect(committed().entries[33]!.id).toBe("AM-34");
    expect(stableDigest(am34())).toBe(ENTRY_PINS["AM-34"]);
    expect([am34().filedBeforeStep, am34().ownersWord?.ts, am34().supersedes]).toEqual(["10", "2026-12-29T16:00:21Z", []]);
    const at10 = amendmentsAtStep(committed(), "10");
    expect(amendmentsDigest(amendmentsThrough(at10, "AM-33"))).toBe(THROUGH_AM33_DIGEST);
    expect(amendmentsDigest(amendmentsThrough(at10, "AM-34"))).toBe(PINNED_DIGEST);
  });

  it("files R124 to R135 word for word and grades SF3 on the five checks", () => {
    const rule = am34().rule as unknown as {
      readonly readings: Record<string, string>;
      readonly arms: readonly { readonly id: string }[];
      readonly grading: { readonly clauses: readonly { readonly id: string; readonly arms: readonly string[] }[] };
    };
    const adr = adrText();
    expect(Object.keys(rule.readings)).toEqual(["R124", "R125", "R126", "R127", "R128", "R129", "R130", "R131", "R132", "R133", "R134", "R135"]);
    for (const [id, text] of Object.entries(rule.readings)) {
      const body = text.slice(text.indexOf("). ") + 3);
      expect(adr.includes(body), id).toBe(true);
    }
    expect(rule.arms.map((a) => a.id)).toEqual(["SF0", "SF1", "SF2", "SF3"]);
    expect(rule.grading.clauses.map((c) => c.id)).toEqual(CHASE_CLAUSES.map((c) => c.id));
    expect(rule.grading.clauses.every((c) => c.arms.join() === "SF3")).toBe(true);
    expect(CHASE_CLAUSES.map((c) => [c.lo ?? null, c.hi ?? null])).toEqual([[4, 7.5], [5.5, 9], [null, 2], [-3, 3], [5, 7.5]]);
  });
});
