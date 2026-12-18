/**
 * ADR-089 STEP 7, K0 (step-7 plan §3.1 items 1 to 6; §10.3): before FL1 files AM-15 to AM-17 and
 * before any step-7 arm, with no play change.
 *
 *  1. Step 7's arm ids are named and inert: `STEP7_ARM_IDS` (48 ids) and the second grading's
 *     (`STEP7_SECOND_GRADING_IDS`, 32 ids) are arms of this build (`isAnyArmId`, so AM-16's and
 *     AM-19's base maps validate), `runIdsOf(7)` is H0 and then step 7's arms, no other step's run
 *     list takes one, no run list takes a second grading's id, and `armById` refuses each by name.
 *     Step 7's arms are defined since K1 (plan §3.2; pocketStep7Arms.test.ts): `armById` still
 *     refuses each, by its refusal or as the step-7 harness's alone.
 *  2. The name `pocket-1.s7` is recorded (`POCKET_1_S7_DIGEST`; the bundle-record commit): `pocketStepOf`
 *     maps it to 7 and `readsStep7Facts` reads it, it is a stamped name since K1 and an engine rules
 *     name now, `rulesTunables` builds it at the recorded digest, and its refusal
 *     (`POCKET_1_S7_REFUSAL`) keeps its test through the records seam (`step7RulesRefusal`).
 *  3. `--step 7` is parsed (`parseStep7Args`: the run flags and `--digests --out`; no
 *     `--after-owner`), and a second `--step` is refused at every step, steps 0 to 4 included
 *     (ADR-089:4417).
 *  4. Step 7's gate (`step7.ts`) refuses before anything plays, naming every condition it waits for:
 *     in this build, since FL3 filed AM-20 and AM-21 and set the pin, items 1 to 4 hold and items 5
 *     (the bundle) and 6 (the recorded name) wait; J10 is held by name, not by the gate (ruling F,
 *     the Orchestrator's ruling of 2026-12-16).
 *     On synthetic states it opens only when all six hold, for every option of each answer AM-20 and
 *     AM-21 file, so no answer is privileged, and each condition refuses alone, by name; on stand-in
 *     files (a step-6 record, a copy of the amendments file, a stand-in league) it reads what the
 *     files hold.
 *  5. The pins: `STEP7_AMENDMENTS_PIN` was null until FL3 and is the step-7 view since; the views at steps 0 to 6 digest as
 *     before (no entry filed before step 7 is in them); step 5b is still held by the owner's Wait.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import {
  AMENDMENTS_DIGEST,
  AMENDMENTS_PATH,
  amendmentsAtStep,
  amendmentsDigest,
  amendmentsProblems,
  guardFor,
  loadAmendments,
  STEP2_AMENDMENTS_DIGEST,
  STEP3_AMENDMENTS_DIGEST,
  validateAmendments,
  type AmendmentsFile,
} from "../src/pocket/amendments.js";
import {
  ALL_ARM_IDS,
  ARM_STEPS,
  armById,
  armRefusal,
  everyArm,
  isAnyArmId,
  isRunIdOf,
  isStep7ArmId,
  isStep7SecondGradingId,
  runIdsOf,
  step5ArmRefusal,
  step6ArmRefusal,
  step7ArmRefusal,
  step7HarnessOnly,
  STEP6_RUN_IDS,
  STEP7_ARM_IDS,
  STEP7_RUN_IDS,
  STEP7_SECOND_GRADING_IDS,
  STEP5B_POINT_IDS,
  type ArmId,
} from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { loadFiled } from "../src/pocket/filed.js";
import {
  ENGINE_RULES,
  EngineRulesError,
  engineRulesNamed,
  isEngineRules,
  isStampedRules,
  P21_IN_CONTRACTS,
  pocketStepOf,
  POCKET_1_S7_DIGEST,
  POCKET_1_S7_LOOK_TARGET,
  POCKET_1_S7_ONE_ROLL_TARGET,
  POCKET_1_S7_REFUSAL,
  POCKET_1_S7_RULES,
  step7RulesRefusal,
  readsStep6Facts,
  readsStep7Facts,
  rulesTunables,
  type StampedRules,
} from "../src/pocket/rules.js";
import { STEP6_MEASURES_FORMAT } from "../src/pocket/s6Grade.js";
import { parsePocketArgs, parseStep7Args, pocketCommand, STEP5_SPLIT_REFUSAL, STEP7_AFTER_OWNER_REFUSAL } from "../src/pocket/step0.js";
import { STEP4_AMENDMENTS_PIN } from "../src/pocket/step4.js";
import { STEP5A_AMENDMENTS_PIN, STEP5B_AMENDMENTS_PIN, STEP5B_WAIT_REFUSAL, step5GateRefusal, step5GateState } from "../src/pocket/step5.js";
import { STEP6_AMENDMENTS_PIN, STEP6_RECORDS, STEP6_RECORDS_FINAL } from "../src/pocket/step6.js";
import {
  BOX_RATING_OF,
  bundleAnswersOf,
  s6RecordProblemOf,
  standInProblemOf,
  STEP7_AMENDMENTS_PIN,
  STEP7_FIRST_HALF_ANSWERS,
  STEP7_GATE_ENTRY,
  STEP7_GO_ON,
  STEP7_GUARD_ENTRY,
  STEP7_MIRROR_CLAUSE,
  STEP7_MIRROR_ENTRY,
  STEP7_PETITIONS,
  STEP7_SECOND_HALF_ANSWERS,
  STEP7_STANDIN_LEAGUE,
  step7AnswersProblem,
  step7Command,
  step7GateRefusal,
  step7GateState,
  step7GateWaits,
  step7OneRollOut,
  step7PetitionsOut,
  step7PetitionsUnder,
  step7ViewFacts,
  toFillPaths,
  TO_FILL,
  type Step7GateState,
  type Step7Petitions,
  type Step7SecondHalfAnswers,
  type Step7ViewFacts,
} from "../src/pocket/step7.js";

const PKG = join(import.meta.dirname, "..");
const FILED = join(PKG, FILED_PATH);
const AMEND = join(PKG, AMENDMENTS_PATH);
const whole = (): AmendmentsFile => loadAmendments(AMEND, loadFiled(FILED));

const scratch = mkdtempSync(join(tmpdir(), "pocket-step7-k0-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/** The time of the owner's Go on (2026-11-30T03:17:00Z), which AM-15's `rule.gate.step7.answeredAt` files. */
const GO_ON_AT = "2026-11-30T03:17:00Z";

/** Step 6's final record's graded misses, word for word (`reports/adr-089-step6.json`, `grade.outcome.misses`). */
const S6_MISSES: readonly string[] = [
  "s6.pressuredThrowaway: gen set 1 18.22 against 7 to 11",
  "s6.falsifier.pressuredThrowaway: gen set 1 18.22 against at most 15",
  "s6.throwaways: gen set 1 7.46 against at most 5",
  "s6.rescoring: gen set 1 3.88 against 0.3 to 1",
  "s6.failedScrambles: gen set 1 27.93 against 5 to 15",
  "s6.cleanOutOfPocket: gen set 1 5.63 against 6 to 16",
  "s6.contactsInOut: gen set 1 -63.31 against -5 to 5",
  "s6.falsifiers: s6.falsifier.pressuredThrowaway, s6.cleanOutOfPocket, s6.contactsInOut",
];

/** Every step-7 petition lifted: a test's own set (none is, in this build). */
/** Every step-7 petition withheld by a test (an explicit false; the build's flags are true since the lift). */
const NONE_IN: Step7Petitions = { P13: false, P14: false, P15: false, P21: false, P22: false, P23: false, P24: false };
const ALL_IN: Step7Petitions = { P13: true, P14: true, P15: true, P21: true, P22: true, P23: true, P24: true };

/** One option of each of AM-21's questions; the gate privileges none. */
const SECOND_HALF: Step7SecondHalfAnswers = { tackleBox: "ONE_RATING", grounding: "COUNT", guessTick: "TO_THE_TENTH" };

/** The view facts of a step-7 view with every entry filed and filled (synthetic: no build holds it yet). */
const OPEN_VIEW: Step7ViewFacts = {
  ids: Array.from({ length: 21 }, (_, i) => `AM-${String(i + 1)}`),
  goOn: { ts: GO_ON_AT, words: STEP7_GO_ON, answeredAt: GO_ON_AT, knownMisses: S6_MISSES },
  guard: STEP7_GUARD_ENTRY,
  mirror: STEP7_MIRROR_ENTRY,
  firstHalf: { ownersWord: { ts: "2026-12-02T10:00:00Z", words: "a typed yes (a test's words)" }, answers: { neverRises: "TWO_SE", stepUpSack: "A2" } },
  secondHalf: {
    ownersWord: { ts: "2026-12-03T10:00:00Z", words: "a typed yes (a test's words)", cards: { tackleBox: { ts: "2026-12-03T09:00:00Z" }, grounding: { ts: "2026-12-03T09:00:10Z" } } },
    answers: SECOND_HALF,
  },
  toFill: [],
};

/** A gate state with every condition of plan §10.3 met (synthetic: no build holds it yet). */
const OPEN: Step7GateState = {
  s6Final: true,
  s6Outcome: { faults: [], breaches: [], misses: S6_MISSES },
  registryHasPocketFeel: true,
  viewDigest: "fnv1a:view7",
  viewPin: "fnv1a:view7",
  view: OPEN_VIEW,
  petitionsOut: [],
  oneRollOut: [],
  bundleAnswers: bundleAnswersOf(SECOND_HALF),
  s7Digest: "fnv1a:s7",
};

const PETITIONS_WAIT = (out: readonly string[]): string => `(5) ${out.join(", ")} lifted (each after the owner's typed yes, contracts-guardian's review and its contracts commit)`;
const BUNDLE_WAIT = "(5) the step-7 bundle (plan §3.2, K1), whose answer leaves (guessTick, boxRating, grounding) equal AM-21's answers";
const RECORD_WAIT = "(6) pocket-1.s7 recorded (POCKET_1_S7_DIGEST is unset)";
/** Since FL3 the pin is set, so a stand-in file's view (another digest) is named against it. */
const PINNED_WAIT = (digest: string): string => `(4) the step-7 view of the amendments file as pinned: it digests to ${digest}, not STEP7_AMENDMENTS_PIN ${String(STEP7_AMENDMENTS_PIN)}; an amendment is append-only`;
const PIN_WAIT = (digest: string): string => `(4) the step-7 view of the amendments file (${digest}) pinned: STEP7_AMENDMENTS_PIN is set when AM-20 and AM-21, step 7's readings, are filed (FL3)`;
const LATER_ENTRY_WAITS: readonly string[] = [
  "(4) AM-18, the relocated 5b's readings, filed (FL2)",
  "(4) AM-19, the guard at the relocated 5b, filed (FL2)",
  "(4) AM-20, step 7's readings for the first half, filed with the owner's typed yes for the first half's contracts edits (FL3)",
  "(4) AM-21, step 7's second half, filed with the owner's two answers (the tackle box, grounding) and typed yes for the second half's contracts edits (FL3)",
];
const refusalOf = (waits: readonly string[]): string => `ADR-089 step 7: refused before anything plays (the gate, plan §10.3): it waits for ${waits.join("; ")}. Nothing has played and no cache was made`;

type Json = Record<string, unknown>;

/** The committed amendments file, cut before AM-15 if it holds one, as plain JSON (the committed file is only read). */
function cutBefore15(): Json & { entries: Json[] } {
  const j = JSON.parse(readFileSync(AMEND, "utf8")) as Json & { entries: Json[] };
  const at = j.entries.findIndex((e) => e["id"] === STEP7_GATE_ENTRY);
  if (at >= 0) j.entries = j.entries.slice(0, at);
  return j;
}

/** A stand-in entry filed before step 7, with `over`'s fields. */
function standInEntry(id: string, over: Json): Json {
  return {
    id,
    name: `a stand-in ${id}, for step 7's gate tests`,
    filedBeforeStep: "7",
    steps: ["7"],
    supersedes: [],
    untouched: [],
    defaults: [],
    adrLines: [948],
    cites: [],
    record: "a stand-in record",
    reason: "a stand-in entry in a test's copy of the amendments file; the committed file is only read",
    ownersWord: null,
    rule: {},
    ...over,
  };
}

/** A stand-in AM-15: the owner's words and the known misses, with the gate's reading. */
const standIn15 = (knownMisses: readonly string[] = S6_MISSES, words: string = STEP7_GO_ON, answeredAt: string = GO_ON_AT): Json =>
  standInEntry("AM-15", {
    untouched: ["s6.pressuredThrowaway", "s5a.cleanScramble"],
    defaults: ["D31"],
    ownersWord: { ts: GO_ON_AT, words },
    rule: { knownMisses, gate: { step7: { answeredAt, reads: "a stand-in reading" } } },
  });

/** A guard entry copied from AM-12 with `id`, `steps` and `bases` (and `freshBases`, `replayExceptions` when given). */
function standInGuard(j: { entries: Json[] }, id: string, steps: readonly string[], bases: Json, extra: Json = {}): Json {
  const e = JSON.parse(JSON.stringify(j.entries.find((x) => x["id"] === "AM-12"))) as Json;
  e["id"] = id;
  e["filedBeforeStep"] = "7";
  e["steps"] = [...steps];
  const rule = e["rule"] as Json;
  rule["bases"] = bases;
  delete rule["freshBases"];
  delete rule["replayExceptions"];
  Object.assign(rule, extra);
  return e;
}

/** AM-16's map as `filing.md` §3.2 files it: J0 and JF, each against H0. */
const AM16_BASES = { "7": { J0: "H0", JF: "H0" } };
/** AM-19's map as `filing.md` §6.2 files it: AM-8's 5b pairs restated, with the second grading's. */
const AM19_BASES = { "5b": { F5: "D1", F0: "F5", H0W: "F0", J0W: "H0W", JFW: "H0W" } };
const AM19_EXTRA = (j: { entries: Json[] }): Json => {
  const am12 = j.entries.find((x) => x["id"] === "AM-12")!["rule"] as Json;
  return { freshBases: { F0: "played fresh (a stand-in)", H0W: "played fresh (a stand-in)" }, replayExceptions: am12["replayExceptions"] };
};

/** The stand-in AM-15, AM-16 and AM-17 (FL1's entries' gate-facing fields). */
function withFl1(j: Json & { entries: Json[] }, am15: Json = standIn15()): Json & { entries: Json[] } {
  j.entries.push(am15);
  j.entries.push(standInGuard(j, "AM-16", ["7"], AM16_BASES));
  j.entries.push(
    standInEntry("AM-17", {
      steps: ["7", "5b"],
      supersedes: [STEP7_MIRROR_CLAUSE],
      untouched: ["s7.falsifiers", "acc.mirror"],
      rule: { mirrorNoise: { name: "M5-P", clause: STEP7_MIRROR_CLAUSE, arms: { unmirrored: "J0", mirrored: "J0M" } } },
    }),
  );
  return j;
}

/** The stand-in AM-18 to AM-21 (FL2's and FL3's entries' gate-facing fields), AM-21 with `answers`. */
function withFl2Fl3(j: Json & { entries: Json[] }, answers: Json = { ...SECOND_HALF }, am21Word: Json = {}): Json & { entries: Json[] } {
  j.entries.push(standInEntry("AM-18", { steps: ["7", "5b"] }));
  j.entries.push(standInGuard(j, "AM-19", ["5b"], AM19_BASES, AM19_EXTRA(j)));
  j.entries.push(standInEntry("AM-20", { ownersWord: { ts: "2026-12-02T10:00:00Z", words: "a typed yes (a test's words)" }, rule: { answers: { neverRises: "TWO_SE", stepUpSack: "A2" } } }));
  j.entries.push(
    standInEntry("AM-21", {
      ownersWord: { ts: "2026-12-03T10:00:00Z", words: "a typed yes (a test's words)", cards: { tackleBox: { ts: "2026-12-03T09:00:00Z" }, grounding: { ts: "2026-12-03T09:00:10Z" } }, ...am21Word },
      rule: { answers },
    }),
  );
  return j;
}

let files = 0;
/** Writes `json` to a new file in the scratch folder and returns its path. */
function scratchFile(json: unknown, name = "f.json"): string {
  files += 1;
  const path = join(scratch, `${String(files)}-${name}`);
  writeFileSync(path, typeof json === "string" ? json : JSON.stringify(json));
  return path;
}

/** A step-6 record with only the fields the gate reads (format, outcome, grade.outcome). */
const s6Record = (outcome: Json, extra: Json = {}): Json => ({ format: STEP6_MEASURES_FORMAT, outcome, grade: { outcome }, ...extra });
const S6_OUTCOME: Json = { faults: [], breaches: [], misses: [...S6_MISSES], d6Misses: [], splits: [] };

/** A stand-in league of players with these attribute maps (the gate reads pocketFeel by its registry id). */
const league = (values: readonly Json[]): Json => ({
  format: "ff-standin-league/1",
  league: { players: values.map((v, i) => ({ bio: { id: `r:${String(i + 1)}` }, attributes: { kind: "QB", values: v, traits: [] } })) },
});

/** The paths of a small step-6 record and a small league, so a stand-in test reads no committed record. */
const smallPaths = (): { readonly s6Record: string; readonly standIn: string } => ({
  s6Record: scratchFile(s6Record(S6_OUTCOME), "s6.json"),
  standIn: scratchFile(league([{ pocketFeel: 50 }, { pocketFeel: 61 }]), "league.json"),
});

/** The error a call throws, or undefined. */
function thrown(f: () => unknown): unknown {
  try {
    f();
  } catch (e) {
    return e;
  }
  return undefined;
}

describe("step 7's arm ids, named and inert (plan §3.1 item 2, §5, §13.2)", () => {
  it("lists the 48 step-7 arms and the 32 of the second grading in the plan's order, with no JX; step 7's run list is H0 and then its arms", () => {
    const J = Array.from({ length: 27 }, (_, i) => `J${String(i + 1)}`);
    const JF = Array.from({ length: 9 }, (_, i) => `JF${String(i + 1)}`);
    expect([...STEP7_ARM_IDS]).toEqual(["J0", "J0M", ...J, "JB0", "JBH", "JBP", "JBPH", "JF", "JFE", "JFT", ...JF, "JFM", "JF10", "JF11"]);
    expect(STEP7_ARM_IDS).toHaveLength(48);
    expect(new Set(STEP7_ARM_IDS).size).toBe(48);
    const JW = Array.from({ length: 17 }, (_, i) => `J${String(i + 11)}W`);
    const JFW = Array.from({ length: 6 }, (_, i) => `JF${String(i + 4)}W`);
    expect([...STEP7_SECOND_GRADING_IDS]).toEqual(["J0W", "J0MW", "JFW", "J2W", "J2RW", "J10W", ...JW, ...JFW, "JF10W", "JF11W", "H0W"]);
    expect(STEP7_SECOND_GRADING_IDS).toHaveLength(32);
    expect(new Set([...STEP7_ARM_IDS, ...STEP7_SECOND_GRADING_IDS]).size).toBe(80);
    // No JX: the X3 guard is a shadow check on J0's own streams (plan §6.6).
    expect(isAnyArmId("JX")).toBe(false);
    expect([...STEP7_RUN_IDS]).toEqual(["H0", ...STEP7_ARM_IDS]);
    expect(runIdsOf(7)).toBe(STEP7_RUN_IDS);
    expect([...ARM_STEPS]).toEqual([1, 2, 3, 4, "5a", "5b", 6, 7]);
    // ALL_ARM_IDS gains them after step 6's 35, so AM-16's and AM-19's maps name arms of this build.
    // The relocated 5b's ids (N1 to N14, then step 6's second grading's ids that step 7's list lacks) follow, append-only.
    expect(ALL_ARM_IDS).toHaveLength(224);
    expect(ALL_ARM_IDS.slice(120, 168)).toEqual([...STEP7_ARM_IDS]);
    expect(ALL_ARM_IDS.slice(168, 200)).toEqual([...STEP7_SECOND_GRADING_IDS]);
    expect(ALL_ARM_IDS.slice(200)).toEqual([...STEP5B_POINT_IDS, "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW"]);
    expect(Object.isFrozen(ALL_ARM_IDS)).toBe(true);
  });

  it("every step-7 id is an arm of this build that nothing plays: armById refuses each by name, and only step 7's run list takes its arms", () => {
    const defined = everyArm().map((a) => a.id as string);
    const others = ARM_STEPS.filter((s) => s !== 7);
    for (const id of STEP7_ARM_IDS) {
      expect(isAnyArmId(id), id).toBe(true);
      expect([isStep7ArmId(id), isStep7SecondGradingId(id)], id).toEqual([true, false]);
      expect(isRunIdOf(7, id), id).toBe(true);
      for (const s of others) expect(isRunIdOf(s, id), `${id} at ${String(s)}`).toBe(false);
      // Defined since K1 (pocketStep7Arms.test.ts reads each refusal's words): refused, or built only by the step-7 harness's builder.
      const refusal = step7ArmRefusal(id);
      // Since the bundle commit (the look target 50 and J10's 37 in the overlays) J10 plays (P13r and P21r lifted; the one roll is refused only by a test's withheld flag), only JF10 and JF11 (played under two judgments only) are refused.
      expect(refusal === undefined, id).toBe(!["JF10", "JF11"].includes(id));
      if (refusal !== undefined) {
        expect(refusal.startsWith(`${id} is one of step 7's arms, defined in this build (ADR-089 step 7, plan §5), `), id).toBe(true);
        expect(refusal.endsWith("; nothing plays it before step 7's gate opens (step7.ts, plan §10.3)"), id).toBe(true);
      }
      const e = thrown(() => armById(id));
      expect(e, id).toBeInstanceOf(EngineRulesError);
      expect((e as Error).message, id).toBe(`arms: ${refusal ?? step7HarnessOnly(id)}: nothing plays it`);
      expect([armRefusal(id), step5ArmRefusal(id), step6ArmRefusal(id)], id).toEqual([undefined, undefined, undefined]);
      expect(defined.includes(id), id).toBe(false);
    }
    // The second grading's ids are arms (AM-19's map names them) that no run list of this build takes.
    for (const id of STEP7_SECOND_GRADING_IDS) {
      expect(isAnyArmId(id), id).toBe(true);
      expect([isStep7ArmId(id), isStep7SecondGradingId(id)], id).toEqual([false, true]);
      for (const s of ARM_STEPS) expect(isRunIdOf(s, id), `${id} at ${String(s)}`).toBe(false);
      expect(step7ArmRefusal(id), id).toBe(
        `${id} is one of step 7's second grading's arms, named in this build but not yet defined (ADR-089 step 7, plan §13.2): played at the winning clock by the relocated 5b's command, under its own plan`,
      );
      expect((thrown(() => armById(id)) as Error).message, id).toBe(`arms: ${step7ArmRefusal(id)!}: nothing plays it`);
      expect(defined.includes(id), id).toBe(false);
    }
    // Every earlier id reads as before: none is a step-7 id, and H0 is in step 6's run and step 7's (its base).
    for (const id of ALL_ARM_IDS.slice(0, 120)) {
      expect([isStep7ArmId(id), isStep7SecondGradingId(id), step7ArmRefusal(id)], id).toEqual([false, false, undefined]);
      expect(isRunIdOf(7, id), id).toBe(id === "H0");
    }
    expect([isRunIdOf(6, "H0"), STEP6_RUN_IDS[3]]).toEqual([true, "H0"]);
    for (const id of ["J28", "JX", "J0WW", "H1W", "JF12", "JB1"]) {
      expect([isAnyArmId(id), isStep7ArmId(id), isStep7SecondGradingId(id), step7ArmRefusal(id)], id).toEqual([false, false, false, undefined]);
    }
    expect(() => armById("J28" as ArmId)).toThrow(/^arms: no arm J28$/);
  });

  it("AM-16's and AM-19's base maps, as filed in filing.md §3.2 and §6.2, name arms of this build on stand-in entries; an id past J27 or JF11W does not (the committed file is only read)", () => {
    const filing = loadFiled(FILED);
    const j = cutBefore15();
    const n = j.entries.length;
    const base = (): Json & { entries: Json[] } => JSON.parse(JSON.stringify(j)) as Json & { entries: Json[] };
    const with16 = base();
    with16.entries.push(standIn15());
    with16.entries.push(standInGuard(with16, "AM-16", ["7"], AM16_BASES));
    expect(amendmentsProblems(with16, filing)).toEqual([]);
    // guardFor reads AM-16's map at step 7, and AM-12's at step 6 still.
    const view7 = amendmentsAtStep(validateAmendments(with16, filing), "7");
    expect(guardFor(view7, "7").entry.id).toBe("AM-16");
    expect(guardFor(view7, "7").bases).toEqual({ J0: "H0", JF: "H0" });
    expect(guardFor(amendmentsAtStep(validateAmendments(with16, filing), "6"), "6").entry.id).toBe("AM-12");
    const past16 = base();
    past16.entries.push(standIn15());
    past16.entries.push(standInGuard(past16, "AM-16", ["7"], { "7": { J0: "H0", J28: "H0" } }));
    expect(amendmentsProblems(past16, filing)).toEqual([`entries.${String(n + 1)}.rule.bases.7.J28: not an arm of this build`]);
    const with19 = withFl1(base());
    with19.entries.push(standInEntry("AM-18", { steps: ["7", "5b"] }));
    with19.entries.push(standInGuard(with19, "AM-19", ["5b"], AM19_BASES, AM19_EXTRA(with19)));
    expect(amendmentsProblems(with19, filing)).toEqual([]);
    // AM-19 maps 5b alone: step 7's guard stays AM-16's, and 5b's is AM-19's.
    const file19 = validateAmendments(with19, filing);
    expect(guardFor(amendmentsAtStep(file19, "7"), "7").entry.id).toBe("AM-16");
    expect(guardFor(amendmentsAtStep(file19, "5b"), "5b").entry.id).toBe("AM-19");
    const past19 = withFl1(base());
    past19.entries.push(standInEntry("AM-18", { steps: ["7", "5b"] }));
    past19.entries.push(standInGuard(past19, "AM-19", ["5b"], { "5b": { ...AM19_BASES["5b"], J28W: "H0W" } }, AM19_EXTRA(past19)));
    expect(amendmentsProblems(past19, filing)).toEqual([`entries.${String(n + 4)}.rule.bases.5b.J28W: not an arm of this build`]);
  });
});

describe("the name pocket-1.s7, recorded at step 7's bundle-record commit (plan §1.1, §3.1 item 2, §3.2 K1)", () => {
  it("pocketStepOf maps it to 7 and readsStep7Facts reads it; rulesTunables builds it at the recorded digest; it is a stamped name since K1 and an engine rules name since the record", () => {
    expect(POCKET_1_S7_RULES).toBe("pocket-1.s7");
    expect(pocketStepOf(POCKET_1_S7_RULES)).toBe(7);
    expect([readsStep6Facts(POCKET_1_S7_RULES), readsStep7Facts(POCKET_1_S7_RULES)]).toEqual([true, true]);
    expect(POCKET_1_S7_DIGEST).toBe("fnv1a:d2ad1a66");
    expect(rulesTunables(POCKET_1_S7_RULES).engineRules?.overlayDigest).toBe(POCKET_1_S7_DIGEST);
    // The refusal keeps its words and its test through the records seam.
    expect(step7RulesRefusal(POCKET_1_S7_RULES, {})).toBe(POCKET_1_S7_REFUSAL);
    expect(POCKET_1_S7_REFUSAL).toBe(
      "pocket-1.s7 is named but not recorded: it is recorded after step 7's bundle commit (its overlay digest POCKET_1_S7_DIGEST, with ENGINE_RULES taking the name), so no run, export or save names it before then (ADR-089 step 7, plan §1.1)",
    );
    expect([isEngineRules(POCKET_1_S7_RULES), isStampedRules(POCKET_1_S7_RULES)]).toEqual([true, true]);
    expect([...ENGINE_RULES]).toEqual(["legacy", "pocket-1.s1", "pocket-1.s2", "pocket-1.s3", "pocket-1.s4", "pocket-1.s5a", "pocket-1.s6", "pocket-1.s7"]);
    expect(engineRulesNamed(POCKET_1_S7_RULES, "--engine-rules")).toBe(POCKET_1_S7_RULES);
    // A name past it is refused as any unknown name is.
    expect(pocketStepOf("pocket-1.s8")).toBeUndefined();
    expect(() => rulesTunables("pocket-1.s8" as unknown as StampedRules)).toThrow(/^no bundle for engine rules pocket-1\.s8$/);
    expect(() => engineRulesNamed("pocket-1.s8", "--engine-rules")).toThrow(/^--engine-rules: engine rules "pocket-1\.s8" are not in this build/);
  });
});

describe("--step 7, parsed, and a second --step refused at every step (plan §3.1 item 3, §9; ADR-089:4417)", () => {
  it("takes the run flags and --digests --out, paths resolved against the package", () => {
    expect(parsePocketArgs(["--step", "7"], "/")).toEqual({ step: 7 });
    expect(parsePocketArgs(["--", "--step", "7", "--arms", "H0,J0", "--shard", "2/3", "--cache", "c", "--seed-set", "2", "--report", "r.md", "--out", "o.json"], "/pkg")).toEqual({
      step: 7,
      arms: ["H0", "J0"],
      shard: { index: 2, count: 3 },
      cache: resolve("/pkg", "c"),
      seedSet: 2,
      report: resolve("/pkg", "r.md"),
      out: resolve("/pkg", "o.json"),
    });
    expect(parsePocketArgs(["--arms", "JF11,J27,JBPH", "--step", "7"], "/")).toEqual({ step: 7, arms: ["JF11", "J27", "JBPH"] });
    expect(parseStep7Args(["--step", "7", "--digests", "--out", "d.json"], "/pkg")).toEqual({ step: 7, digests: true, out: resolve("/pkg", "d.json") });
    expect(parsePocketArgs(["--step", "7", "--out", "d.json", "--digests"], "/pkg")).toEqual({ step: 7, digests: true, out: resolve("/pkg", "d.json") });
  });

  it("refuses --after-owner, an id outside step 7's run list, --digests with other flags or without --out, and every flag of another step or mode", () => {
    expect(() => parsePocketArgs(["--step", "7", "--after-owner", GO_ON_AT], "/")).toThrow(STEP7_AFTER_OWNER_REFUSAL);
    expect(STEP7_AFTER_OWNER_REFUSAL).toBe(
      "--after-owner: step 7 takes no --after-owner; its gate reads the owner's Go on from the amendments file (AM-15's rule.gate.step7), not a flag (ADR-089 step 7, plan §10.3)",
    );
    const list = "step 7's: H0, J0, J0M, J1 to J27, JB0, JBH, JBP, JBPH, JF, JFE, JFT, JF1 to JF9, JFM, JF10, JF11";
    for (const arm of ["J0W", "H0W", "J28", "JX", "D1", "F5", "E9", "H1", "A1"]) {
      expect(() => parsePocketArgs(["--step", "7", "--arms", arm], "/"), arm).toThrow(`--arms: ${arm} is not an arm (${list})`);
    }
    expect(() => parsePocketArgs(["--step", "7", "--arms", "J0,J0"], "/")).toThrow(/^--arms names an arm twice: J0,J0$/);
    expect(() => parsePocketArgs(["--step", "7", "--arms", "J0,"], "/")).toThrow(/^--arms: an empty arm is not an arm \(J0,\)$/);
    expect(() => parsePocketArgs(["--step", "7", "--shard", "4/3"], "/")).toThrow(/^--shard takes i\/n with 1 <= i <= n; 4\/3 is not$/);
    expect(() => parsePocketArgs(["--step", "7", "--seed-set", "3"], "/")).toThrow(/^--seed-set takes 1 or 2; 3 is not$/);
    expect(() => parsePocketArgs(["--step", "7", "--digests"], "/")).toThrow(/^--digests writes its folds to --out <file>$/);
    for (const [flag, value] of [["--shard", "1/3"], ["--arms", "J0"], ["--seed-set", "1"], ["--cache", "c"], ["--report", "r.md"]] as const) {
      expect(() => parsePocketArgs(["--step", "7", "--digests", flag, value, "--out", "d.json"], "/"), flag).toThrow(
        `--digests plays only the golden 50 a league under the step-7 arms (R-1); it takes --out (not ${flag})`,
      );
    }
    // The two measuring flags of plan §9 are parsed (and refused before the lift by the command); every other step's flag is unknown.
    for (const flag of ["--fresh-base", "--fit", "--reselect", "--part1", "--m2", "--probes", "--write-filed", "--from", "--first-pass"]) {
      expect(() => parsePocketArgs(["--step", "7", flag, "1"], "/"), flag).toThrow(new RegExp(`^unknown argument ${flag} \\(pocket -- --step 7 \\[--arms H0,J1\\] `));
    }
    expect(() => parsePocketArgs(["--step", "7", "--out"], "/")).toThrow(/^--out requires a value$/);
  });

  it("refuses a second --step, whatever the first routes to: steps 0 to 4 here (the case ADR-089:4417 names), and steps 5a, 5b, 6 and 7 in their own parsers", () => {
    const twice = [
      ["--step", "1", "--step", "6"],
      ["--step", "0", "--step", "0"],
      ["--step", "1", "--step", "1"],
      ["--step", "2", "--step", "3"],
      ["--step", "3", "--step", "7"],
      ["--step", "4", "--arms", "D1", "--step", "4"],
      ["--arms", "A1", "--step", "1", "--step", "1"],
      ["--step", "5a", "--step", "1"],
      ["--step", "5b", "--step", "5b"],
      ["--step", "6", "--step", "1"],
      ["--step", "7", "--step", "1"],
      ["--step", "7", "--step", "7"],
    ];
    for (const argv of twice) expect(() => parsePocketArgs(argv, "/"), argv.join(" ")).toThrow(/^--step is given twice$/);
    for (const argv of twice) {
      const e = thrown(() => parsePocketArgs(argv, "/"));
      expect(e, argv.join(" ")).toBeInstanceOf(SyntaxError);
    }
    // One --step still parses as before, and a step not built is still refused by name.
    for (const s of [0, 1, 2, 3, 4] as const) expect(parsePocketArgs(["--step", String(s)], "/").step, String(s)).toBe(s);
    expect(() => parsePocketArgs(["--step", "8a"], "/")).toThrow(
      "ADR-089: steps 0, 1, 2, 3, 4, 5a, 5b, 6 and 7 are built (step 0's measurements and filing, the arms of steps 1 to 4, steps 5a and 5b, step 6's open gate and arms harness, and step 7's gate); --step 8a is not",
    );
    expect(() => parsePocketArgs(["--step", "5"], "/")).toThrow(STEP5_SPLIT_REFUSAL);
  });
});

describe("step 7's gate in this build (plan §10.3), refusing before anything plays", () => {
  const st = step7GateState();

  it("reads step 6's final record (no fault, no breach, eight graded misses), P19 with its A2, the step-7 view (AM-1 to AM-21 since FL3: the Go on with the eight misses as known, AM-16's guard, AM-17's mirror rule, the relocated 5b's AM-18 and AM-19, and step 7's readings AM-20 and AM-21), the pin, the petitions and the bundle", () => {
    expect(STEP6_RECORDS_FINAL).toBe(true);
    expect(st.s6Final).toBe(true);
    expect(st.s6RecordProblem).toBeUndefined();
    expect(st.s6Outcome).toEqual({ faults: [], breaches: [], misses: S6_MISSES });
    expect(st.registryHasPocketFeel).toBe(true);
    // Every one of the committed stand-in league's 2,528 players carries pocketFeel (P19's A2).
    expect(st.standInProblem).toBeUndefined();
    expect(standInProblemOf(join(PKG, STEP7_STANDIN_LEAGUE))).toBeUndefined();
    expect(st.amendmentsProblem).toBeUndefined();
    expect(st.viewDigest).toBe(amendmentsDigest(amendmentsAtStep(whole(), "7")));
    // Since FL1 the step-7 view is the whole file, and no longer step 6's view, AM-1 to AM-14: AM-1 to
    // AM-17 until FL2 (fnv1a:d4b6ff39), AM-1 to AM-19 until FL3 (fnv1a:b20024b5), and AM-1 to AM-21 since,
    // pinned by FL3.
    expect(st.viewDigest).toBe("fnv1a:a5112c3f");
    // AM-22 (the relocated 5b's build and gate) is filed before 5b: the whole file moved, step 7's view did not.
    expect(st.viewDigest).not.toBe(AMENDMENTS_DIGEST);
    expect(st.viewDigest).not.toBe(STEP6_AMENDMENTS_PIN);
    expect(st.viewPin).toBe("fnv1a:a5112c3f");
    expect(STEP7_AMENDMENTS_PIN).toBe(st.viewDigest);
    expect(st.view).toEqual({
      ids: Array.from({ length: 21 }, (_, i) => `AM-${String(i + 1)}`),
      goOn: { ts: GO_ON_AT, words: "Go on", answeredAt: GO_ON_AT, knownMisses: S6_MISSES },
      guard: "AM-16",
      mirror: "AM-17",
      firstHalf: { ownersWord: { ts: "2026-12-01T18:58:15Z", words: "Yes, make contracts edits P13, P14, P15 and P21" }, answers: { neverRises: "TWO_SE", stepUpSack: "A2" } },
      secondHalf: st.view!.secondHalf,
      toFill: [],
    });
    expect(st.view!.secondHalf!.answers).toEqual({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });
    expect((st.view!.secondHalf!.ownersWord as Json)["words"]).toBe("Yes, make contracts edits P10r, P19r, P22, P23 and P24.");
    // The lift put the first and second halves' petitions in; the one roll's two (P13r, P21r) are still out.
    expect(st.petitionsOut).toEqual([]);
    expect(st.oneRollOut).toEqual([]);
    // The bundle is built since the bundle commit (the look target is in the overlays), on AM-21's recommended answers.
    expect(st.bundleAnswers).toEqual({ guessTick: "TO_THE_TENTH", boxRating: "POCKET_FEEL", grounding: "CALL" });
    // The bundle-record commit recorded the name, so item 6 holds on this build.
    expect(st.s7Digest).toBe(POCKET_1_S7_DIGEST);
    expect(POCKET_1_S7_DIGEST).toBe("fnv1a:d2ad1a66");
  });

  it("since the bundle-record commit the gate is open: items 1 to 6 hold, AM-15 to AM-21 are read from the file, and the one roll's petitions hold J10 by name, not the gate", () => {
    // AM-20 and AM-21 are filed and the view pinned (FL3); the look target is in the overlays (the bundle
    // commit), so item 5 holds, and the bundle-record commit recorded the name (item 6); the one roll's
    // P13r and P21r are in contracts (the Orchestrator's ruling J1 of 2026-12-16).
    expect(step7GateWaits(st)).toEqual([]);
    expect(step7GateRefusal(st)).toBeUndefined();
    // With the record gone (a test's seam) item 6 alone waits, as it did before the record commit.
    const shut: Step7GateState = { ...st, s7Digest: undefined };
    expect(step7GateWaits(shut)).toEqual([RECORD_WAIT]);
    expect(step7GateRefusal(shut)).toBe(refusalOf([RECORD_WAIT]));
  });

  it("on a shut gate (this build's state with the record gone, as step 6's test does) refuses --step 7 and --step 7 --digests before anything plays: nothing is logged, no cache or file is made; the command line refuses an arm outside the run before the gate", async () => {
    const lines: string[] = [];
    const log = (line: string): void => {
      lines.push(line);
    };
    const cache = join(scratch, "cache7");
    const shut: Step7GateState = { ...st, s7Digest: undefined };
    const refusal = step7GateRefusal(shut)!;
    for (const args of [parseStep7Args(["--step", "7", "--cache", cache, "--out", join(scratch, "o.json")]), parseStep7Args(["--step", "7", "--digests", "--out", join(scratch, "d.json")])]) {
      await expect(step7Command(args, log, shut)).rejects.toThrow(refusal);
    }
    // The command line reads this build's gate itself, which is open: it plays (see the smoke), so only a bad arm is run here.
    await expect(pocketCommand(["--step", "7", "--arms", "Z9", "--cache", cache])).rejects.toThrow(/^--arms: Z9 is not an arm \(step 7's: H0, J0, /);
    expect(existsSync(cache)).toBe(false);
    expect(existsSync(join(scratch, "o.json")) || existsSync(join(scratch, "d.json"))).toBe(false);
    expect(lines).toEqual([]);
  });
});

describe("step 7's gate on synthetic states (plan §10.3): it opens only when all six conditions hold", () => {
  it("opens for every option of AM-20's reading and AM-21's three answers, so none is privileged; each answer's petitions are its own (P23 only under CALL)", () => {
    let combos = 0;
    for (const neverRises of STEP7_FIRST_HALF_ANSWERS.neverRises) {
      for (const stepUpSack of STEP7_FIRST_HALF_ANSWERS.stepUpSack) {
      for (const tackleBox of STEP7_SECOND_HALF_ANSWERS.tackleBox) {
        for (const grounding of STEP7_SECOND_HALF_ANSWERS.grounding) {
          for (const guessTick of STEP7_SECOND_HALF_ANSWERS.guessTick) {
            const answers: Step7SecondHalfAnswers = { tackleBox, grounding, guessTick };
            const tag = JSON.stringify({ neverRises, stepUpSack, ...answers });
            const view: Step7ViewFacts = { ...OPEN_VIEW, firstHalf: { ...OPEN_VIEW.firstHalf!, answers: { neverRises, stepUpSack } }, secondHalf: { ...OPEN_VIEW.secondHalf!, answers } };
            const open: Step7GateState = { ...OPEN, view, bundleAnswers: bundleAnswersOf(answers) };
            expect(step7GateWaits(open), tag).toEqual([]);
            expect(step7GateRefusal(open), tag).toBeUndefined();
            // With this build's petitions all lifted nothing is out; withheld by a test, the answers name their own.
            expect(step7PetitionsOut(grounding), tag).toEqual([]);
            const out = step7PetitionsOut(grounding, NONE_IN);
            expect(out, tag).toEqual(grounding === "CALL" ? [...STEP7_PETITIONS, "P23"] : [...STEP7_PETITIONS]);
            expect(step7GateWaits({ ...open, petitionsOut: out }), tag).toEqual([PETITIONS_WAIT(out)]);
            expect(step7PetitionsOut(grounding, ALL_IN), tag).toEqual([]);
            combos += 1;
          }
        }
      }
      }
    }
    // #423's answer is filed as A2 alone (the Orchestrator's reading, FL3), so the first half has two options, not four.
    expect(combos).toBe(16);
    expect(STEP7_FIRST_HALF_ANSWERS).toEqual({ neverRises: ["TWO_SE", "AS_FILED"], stepUpSack: ["A2"] });
    expect(STEP7_SECOND_HALF_ANSWERS).toEqual({ tackleBox: ["ONE_RATING", "TWO_JUDGMENTS"], grounding: ["CALL", "COUNT"], guessTick: ["TO_THE_TENTH", "AT_MOST_HALF"] });
    // The tackle box's answer builds the bundle's boxRating: pocketFeel for one rating, awareness for two judgments.
    expect(BOX_RATING_OF).toEqual({ ONE_RATING: "POCKET_FEEL", TWO_JUDGMENTS: "AWARENESS" });
    expect(bundleAnswersOf({ tackleBox: "TWO_JUDGMENTS", grounding: "CALL", guessTick: "AT_MOST_HALF" })).toEqual({ guessTick: "AT_MOST_HALF", boxRating: "AWARENESS", grounding: "CALL" });
    expect(bundleAnswersOf(SECOND_HALF)).toEqual({ guessTick: "TO_THE_TENTH", boxRating: "POCKET_FEEL", grounding: "COUNT" });
  });

  it("refuses each condition alone, by name: step 6's records, the Go on and the known misses, P19 and its A2", () => {
    const { s6Outcome: _o, ...noOutcome } = OPEN;
    const { goOn: _g, ...noGoOn } = OPEN_VIEW;
    const goOn = OPEN_VIEW.goOn!;
    const withGoOn = (g: Json): Step7GateState => ({ ...OPEN, view: { ...OPEN_VIEW, goOn: { ...goOn, ...g } } });
    const cases: readonly (readonly [Step7GateState, readonly string[]])[] = [
      [{ ...noOutcome, s6RecordProblem: "the step-6 records file is not step 6's measures (format null, not adr-089-step6-measures/v1)" }, ["(1) the step-6 records file is not step 6's measures (format null, not adr-089-step6-measures/v1)"]],
      [{ ...OPEN, s6Final: false }, ["(1) step 6's records are not final (STEP6_RECORDS_FINAL, reports/adr-089-step6.json)"]],
      [noOutcome, ["(1) step 6's records are not final (STEP6_RECORDS_FINAL, reports/adr-089-step6.json)"]],
      [{ ...OPEN, s6Outcome: { ...OPEN.s6Outcome!, faults: ["S-7': a stand-in fault"] } }, ["(1) step 6's records hold a build fault (S-7': a stand-in fault); a build fault is fixed, never waived"]],
      [
        { ...OPEN, s6Outcome: { ...OPEN.s6Outcome!, breaches: ["H0 against F5: a stand-in breach"] } },
        ["(1) step 6's records hold a guard breach (H0 against F5: a stand-in breach); it goes to the owner, and step 7 opens only on step-6 records with no breach"],
      ],
      [{ ...OPEN, view: noGoOn }, ["(2) the owner's Go on and step 6's 8 graded misses recorded as known, filed in AM-15 (the step-7 view holds no AM-15)"]],
      [
        { ...noOutcome, view: noGoOn },
        ["(1) step 6's records are not final (STEP6_RECORDS_FINAL, reports/adr-089-step6.json)", "(2) the owner's Go on, filed in AM-15 (the step-7 view holds no AM-15)"],
      ],
      [withGoOn({ knownMisses: "every miss" }), ["(2) step 6's graded misses recorded as known: AM-15's rule.knownMisses is not a list of the record's words"]],
      [withGoOn({ knownMisses: undefined }), ["(2) step 6's graded misses recorded as known: AM-15's rule.knownMisses is not a list of the record's words"]],
      [withGoOn({ knownMisses: S6_MISSES.slice(0, 7) }), [`(2) step 6's graded miss "${S6_MISSES[7]!}" recorded as known, word for word, in AM-15's rule.knownMisses (it is not there)`]],
      // Word for word: a miss with its number rounded is not the record's.
      [
        withGoOn({ knownMisses: [S6_MISSES[0]!.replace("18.22", "18.2"), ...S6_MISSES.slice(1)] }),
        [`(2) step 6's graded miss "${S6_MISSES[0]!}" recorded as known, word for word, in AM-15's rule.knownMisses (it is not there)`],
      ],
      [withGoOn({ answeredAt: "2026-11-30 03:17" }), ['(2) the time of the owner\'s Go on: AM-15\'s rule.gate.step7.answeredAt is "2026-11-30 03:17", not an ISO 8601 UTC time']],
      [withGoOn({ answeredAt: undefined }), ["(2) the time of the owner's Go on: AM-15's rule.gate.step7.answeredAt is null, not an ISO 8601 UTC time"]],
      [withGoOn({ answeredAt: "2026-11-30T03:17:23Z" }), ['(2) the owner\'s Go on on file: AM-15\'s rule.gate.step7.answeredAt 2026-11-30T03:17:23Z is not the time of its ownersWord ("2026-11-30T03:17:00Z")']],
      [withGoOn({ words: "Merge" }), ['(2) the owner\'s Go on on file: AM-15\'s ownersWord.words is "Merge", not "Go on"']],
      [{ ...OPEN, registryHasPocketFeel: false }, ["(3) P19 in contracts: the attribute registry holds no active pocketFeel"]],
      [{ ...OPEN, standInProblem: "a stand-in problem" }, ["(3) P19's A2 landed: a stand-in problem"]],
    ];
    for (const [state, waits] of cases) {
      expect(step7GateWaits(state), waits.join("; ")).toEqual(waits);
      expect(step7GateRefusal(state), waits.join("; ")).toBe(refusalOf(waits));
    }
    // More known misses than the record graded do not refuse (FL1's test holds AM-15's list equal to the record's).
    expect(step7GateWaits(withGoOn({ knownMisses: [...S6_MISSES, "s6.another: a stand-in"] }))).toEqual([]);
  });

  it("refuses each condition alone, by name: the amendments file, the view's pin, its guard, its mirror rule, AM-18 to AM-21 with the owner's words and answers, and values still to fill", () => {
    const { view: _v, viewDigest: _d, ...noView } = OPEN;
    const first = OPEN_VIEW.firstHalf!;
    const second = OPEN_VIEW.secondHalf!;
    const word2 = second.ownersWord as Json;
    const withView = (v: Partial<Step7ViewFacts>): Step7GateState => ({ ...OPEN, view: { ...OPEN_VIEW, ...v } });
    const { guard: _gu, ...noGuard } = OPEN_VIEW;
    const { mirror: _mi, ...noMirror } = OPEN_VIEW;
    const { firstHalf: _fh, ...noFirst } = OPEN_VIEW;
    const { secondHalf: _sh, ...noSecond } = OPEN_VIEW;
    const cases: readonly (readonly [Step7GateState, readonly string[]])[] = [
      [{ ...noView, amendmentsProblem: "ADR-089: the amendments file /x does not load: a stand-in" }, ["(4) an amendments file that loads: ADR-089: the amendments file /x does not load: a stand-in"]],
      [{ ...OPEN, viewPin: null }, [PIN_WAIT("fnv1a:view7")]],
      [{ ...OPEN, viewDigest: "fnv1a:other" }, ["(4) the step-7 view of the amendments file as pinned: it digests to fnv1a:other, not STEP7_AMENDMENTS_PIN fnv1a:view7; an amendment is append-only"]],
      [{ ...OPEN, view: noGuard }, ["(4) step 7's guard map, filed as AM-16 (no filed entry maps step 7's guard bases)"]],
      [withView({ guard: "AM-19" }), ["(4) step 7's guard as AM-16 files it: the view's guard at step 7 is AM-19's"]],
      [{ ...OPEN, view: noMirror }, ["(4) s7.mirror's rule, filed as AM-17 (no filed entry that reads at step 7 supersedes s7.mirror)"]],
      [withView({ mirror: "AM-18" }), ["(4) s7.mirror's rule as AM-17 files it: the view's is AM-18's"]],
      [withView({ ids: OPEN_VIEW.ids.filter((id) => id !== "AM-18") }), [LATER_ENTRY_WAITS[0]!]],
      [withView({ ids: OPEN_VIEW.ids.filter((id) => id !== "AM-19") }), [LATER_ENTRY_WAITS[1]!]],
      [{ ...OPEN, view: noFirst }, [LATER_ENTRY_WAITS[2]!]],
      [withView({ firstHalf: { ...first, ownersWord: null } }), ["(4) the owner's typed yes for the first half in AM-20: AM-20's ownersWord holds no owner's word (it is null)"]],
      [
        withView({ firstHalf: { ...first, ownersWord: { ts: "TO FILL: the time", words: "TO FILL: the words" } } }),
        [
          '(4) the owner\'s typed yes for the first half in AM-20: AM-20\'s ownersWord.ts is "TO FILL: the time", not an ISO 8601 UTC time',
          '(4) the owner\'s typed yes for the first half in AM-20: AM-20\'s ownersWord.words is "TO FILL: the words", not the owner\'s words',
        ],
      ],
      [withView({ firstHalf: { ...first, ownersWord: { ts: "2026-12-02T10:00:00Z", words: "  " } } }), ['(4) the owner\'s typed yes for the first half in AM-20: AM-20\'s ownersWord.words is "  ", not the owner\'s words']],
      [withView({ firstHalf: { ...first, answers: { neverRises: "ONE_SE", stepUpSack: "A2" } } }), ['(4) the first half\'s reading in AM-20: AM-20\'s rule.answers.neverRises is "ONE_SE", not one of TWO_SE, AS_FILED']],
      [withView({ firstHalf: { ...first, answers: undefined } }), ["(4) the first half's reading in AM-20: AM-20's rule holds no answers (neverRises, stepUpSack)"]],
      [withView({ firstHalf: { ...first, answers: { neverRises: "TWO_SE", stepUpSack: "A2", tackleBox: "ONE_RATING" } } }), ["(4) the first half's reading in AM-20: AM-20's rule.answers names tackleBox, which no question asks (neverRises, stepUpSack)"]],
      [withView({ firstHalf: { ...first, answers: { neverRises: "TWO_SE" } } }), ['(4) the first half\'s reading in AM-20: AM-20\'s rule.answers.stepUpSack is null, not one of A2']],
      [{ ...OPEN, view: noSecond }, [LATER_ENTRY_WAITS[3]!]],
      [withView({ secondHalf: { ...second, ownersWord: null } }), [
        "(4) the owner's typed yes for the second half in AM-21: AM-21's ownersWord holds no owner's word (it is null)",
        "(4) the owner's tap on the tackleBox card in AM-21: ownersWord.cards.tackleBox.ts is null, not an ISO 8601 UTC time",
        "(4) the owner's tap on the grounding card in AM-21: ownersWord.cards.grounding.ts is null, not an ISO 8601 UTC time",
      ]],
      [withView({ secondHalf: { ...second, ownersWord: { ...word2, ts: "yesterday" } } }), ['(4) the owner\'s typed yes for the second half in AM-21: AM-21\'s ownersWord.ts is "yesterday", not an ISO 8601 UTC time']],
      [
        withView({ secondHalf: { ...second, ownersWord: { ...word2, cards: { tackleBox: { ts: "TO FILL: the time of the tap" }, grounding: { ts: "2026-12-03T09:00:10Z" } } } } }),
        ['(4) the owner\'s tap on the tackleBox card in AM-21: ownersWord.cards.tackleBox.ts is "TO FILL: the time of the tap", not an ISO 8601 UTC time'],
      ],
      [withView({ secondHalf: { ...second, answers: { ...SECOND_HALF, grounding: "SEEN" } } }), ['(4) the owner\'s answers in AM-21: AM-21\'s rule.answers.grounding is "SEEN", not one of CALL, COUNT']],
      [withView({ secondHalf: { ...second, answers: { tackleBox: "ONE_RATING", grounding: "COUNT" } } }), ["(4) the owner's answers in AM-21: AM-21's rule.answers.guessTick is null, not one of TO_THE_TENTH, AT_MOST_HALF"]],
      [withView({ secondHalf: { ...second, answers: "ONE_RATING" } }), ["(4) the owner's answers in AM-21: AM-21's rule holds no answers (tackleBox, grounding, guessTick)"]],
      [withView({ toFill: ["AM-21.ownersWord.ts"] }), ['(4) every value the filings leave to fill, filled: AM-21.ownersWord.ts still begins "TO FILL"']],
      [withView({ toFill: ["AM-15.ownersWord.contractsYes.ts", "AM-15.ownersWord.cards.growth.tapped"] }), ['(4) every value the filings leave to fill, filled: AM-15.ownersWord.contractsYes.ts, AM-15.ownersWord.cards.growth.tapped still begin "TO FILL"']],
    ];
    for (const [state, waits] of cases) {
      expect(step7GateWaits(state), waits.join("; ")).toEqual(waits);
      expect(step7GateRefusal(state), waits.join("; ")).toBe(refusalOf(waits));
    }
  });

  it("refuses each condition alone, by name: the petitions, the bundle's answer leaves, the recorded name", () => {
    const { bundleAnswers: _b, ...noBundle } = OPEN;
    const noDigest: Step7GateState = { ...OPEN, s7Digest: undefined };
    const cases: readonly (readonly [Step7GateState, readonly string[]])[] = [
      [{ ...OPEN, petitionsOut: ["P13"] }, [PETITIONS_WAIT(["P13"])]],
      [{ ...OPEN, petitionsOut: step7PetitionsOut("CALL", NONE_IN) }, [PETITIONS_WAIT(["P13", "P14", "P15", "P21", "P22", "P24", "P23"])]],
      [noBundle, [BUNDLE_WAIT]],
      [
        { ...OPEN, bundleAnswers: { ...bundleAnswersOf(SECOND_HALF), boxRating: "AWARENESS" } },
        ['(5) the step-7 bundle\'s pocket.feel.boxRating as AM-21\'s answers build it: the bundle has "AWARENESS", the answers build POCKET_FEEL'],
      ],
      [
        { ...OPEN, bundleAnswers: { guessTick: "AT_MOST_HALF", boxRating: "POCKET_FEEL", grounding: undefined } },
        [
          '(5) the step-7 bundle\'s pocket.feel.guessTick as AM-21\'s answers build it: the bundle has "AT_MOST_HALF", the answers build TO_THE_TENTH',
          "(5) the step-7 bundle's pocket.feel.grounding as AM-21's answers build it: the bundle has null, the answers build COUNT",
        ],
      ],
      [noDigest, [RECORD_WAIT]],
    ];
    for (const [state, waits] of cases) {
      expect(step7GateWaits(state), waits.join("; ")).toEqual(waits);
      expect(step7GateRefusal(state), waits.join("; ")).toBe(refusalOf(waits));
    }
    // The one roll's two hold J10 by name (step7HeldArms), not the gate: with them out it still opens.
    expect(step7GateWaits({ ...OPEN, oneRollOut: ["P13r", "P21r"] })).toEqual([]);
    expect(step7GateRefusal({ ...OPEN, oneRollOut: ["P13r", "P21r"] })).toBeUndefined();
  });

  it("an open gate logs that it is open and the preflight holds; the arms' bundle builds on the recorded look target (50) and J10's (37), so the test stops at the stamp line, before anything plays: no cache or file is made, for the arms and for --digests", async () => {
    // Since the bundle commit the look target is in the overlays, so an open gate would play arms: the log
    // seam throws at the fingerprint line, which comes after the gate's line and the preflight and before
    // any play, and the test reads what was logged until then.
    expect(POCKET_1_S7_LOOK_TARGET).toBe(50);
    expect(POCKET_1_S7_ONE_ROLL_TARGET).toBe(37);
    const STOP = "stop before any play";
    const cache = join(scratch, "cache-open");
    const outFile = join(scratch, "open-d.json");
    const run = async (argv: readonly string[]): Promise<string[]> => {
      const lines: string[] = [];
      const log = (line: string): void => {
        lines.push(line);
        if (line.startsWith("pocket step 7: fingerprint ")) throw new Error(STOP);
      };
      await expect(step7Command(parseStep7Args(argv), log, OPEN)).rejects.toThrow(STOP);
      return lines.filter((l) => !l.startsWith("pocket step 7: fingerprint "));
    };
    expect(await run(["--step", "7", "--cache", cache])).toEqual(["ADR-089 step 7: the arms: the gate is open"]);
    expect(await run(["--step", "7", "--digests", "--out", outFile])).toEqual(["ADR-089 step 7: --digests: the gate is open"]);
    expect(existsSync(cache) || existsSync(outFile)).toBe(false);
  });
});

describe("what the gate reads, piece by piece (plan §10.3)", () => {
  it("step7AnswersProblem holds an entry's answers to one option of each question and nothing else", () => {
    expect(step7AnswersProblem("AM-21", { ...SECOND_HALF }, STEP7_SECOND_HALF_ANSWERS)).toBeUndefined();
    expect(step7AnswersProblem("AM-20", { neverRises: "AS_FILED", stepUpSack: "A2" }, STEP7_FIRST_HALF_ANSWERS)).toBeUndefined();
    for (const bad of [null, undefined, "TWO_SE", ["TWO_SE"], 1]) {
      expect(step7AnswersProblem("AM-20", bad, STEP7_FIRST_HALF_ANSWERS), JSON.stringify(bad ?? null)).toBe("AM-20's rule holds no answers (neverRises, stepUpSack)");
    }
    expect(step7AnswersProblem("AM-21", { ...SECOND_HALF, seen: "SEEN" }, STEP7_SECOND_HALF_ANSWERS)).toBe("AM-21's rule.answers names seen, which no question asks (tackleBox, grounding, guessTick)");
    expect(step7AnswersProblem("AM-21", { ...SECOND_HALF, tackleBox: "one_rating" }, STEP7_SECOND_HALF_ANSWERS)).toBe('AM-21\'s rule.answers.tackleBox is "one_rating", not one of ONE_RATING, TWO_JUDGMENTS');
    expect(step7AnswersProblem("AM-21", { ...SECOND_HALF, guessTick: "TO FILL: the reading" }, STEP7_SECOND_HALF_ANSWERS)).toBe(
      'AM-21\'s rule.answers.guessTick is "TO FILL: the reading", not one of TO_THE_TENTH, AT_MOST_HALF',
    );
  });

  it("the petitions: all of step 7's are lifted in this build (P21 by calibration's restated flag), the one roll's two are not; P23 is needed only under grounding CALL", () => {
    expect(P21_IN_CONTRACTS).toBe(true);
    expect(STEP7_PETITIONS).toEqual(["P13", "P14", "P15", "P21", "P22", "P24"]);
    expect(step7PetitionsUnder()).toEqual({ P13: true, P14: true, P15: true, P21: true, P22: true, P23: true, P24: true });
    expect(step7PetitionsUnder({ P13: false, P23: false })).toEqual({ P13: false, P14: true, P15: true, P21: true, P22: true, P23: false, P24: true });
    expect(step7PetitionsUnder(NONE_IN)).toEqual({ P13: false, P14: false, P15: false, P21: false, P22: false, P23: false, P24: false });
    expect(step7PetitionsOut()).toEqual([]);
    expect(step7PetitionsOut("COUNT")).toEqual([]);
    expect(step7PetitionsOut("CALL")).toEqual([]);
    expect(step7PetitionsOut(undefined, NONE_IN)).toEqual(["P13", "P14", "P15", "P21", "P22", "P24"]);
    expect(step7PetitionsOut("COUNT", NONE_IN)).toEqual(["P13", "P14", "P15", "P21", "P22", "P24"]);
    expect(step7PetitionsOut("CALL", NONE_IN)).toEqual(["P13", "P14", "P15", "P21", "P22", "P24", "P23"]);
    expect(step7OneRollOut()).toEqual([]);
    expect(step7PetitionsOut("CALL", { ...ALL_IN, P23: false })).toEqual(["P23"]);
    expect(step7PetitionsOut("COUNT", { ...ALL_IN, P23: false })).toEqual([]);
    expect(step7PetitionsOut("CALL", { ...ALL_IN, P21: false, P24: false })).toEqual(["P21", "P24"]);
  });

  it("toFillPaths lists every string that begins with the filing's marker, by its path, at any depth", () => {
    expect(TO_FILL).toBe("TO FILL");
    expect(toFillPaths({ a: "TO FILL: the time", b: ["ok", "TO FILL"], c: { d: { e: "TO FILL: words" } }, f: " TO FILL", g: "to fill", h: 1, i: null, j: true }, "AM-9")).toEqual(["AM-9.a", "AM-9.b.1", "AM-9.c.d.e"]);
    expect(toFillPaths("TO FILL: x", "AM-1")).toEqual(["AM-1"]);
    expect(toFillPaths([], "AM-1")).toEqual([]);
    // The committed file holds no such value.
    expect(whole().entries.flatMap((e) => toFillPaths(e, e.id))).toEqual([]);
  });

  it("step7ViewFacts reads AM-15's Go on, the guard and mirror entries, AM-20's and AM-21's words and answers, and the values still to fill", () => {
    const filing = loadFiled(FILED);
    const j = withFl2Fl3(withFl1(cutBefore15()), { ...SECOND_HALF }, { words: "TO FILL: the owner's words" });
    const facts = step7ViewFacts(amendmentsAtStep(validateAmendments(j, filing), "7"));
    expect(facts.ids).toEqual(Array.from({ length: 21 }, (_, i) => `AM-${String(i + 1)}`));
    expect(facts.goOn).toEqual({ ts: GO_ON_AT, words: "Go on", answeredAt: GO_ON_AT, knownMisses: S6_MISSES });
    expect([facts.guard, facts.mirror]).toEqual(["AM-16", "AM-17"]);
    expect(facts.firstHalf).toEqual({ ownersWord: { ts: "2026-12-02T10:00:00Z", words: "a typed yes (a test's words)" }, answers: { neverRises: "TWO_SE", stepUpSack: "A2" } });
    expect(facts.secondHalf?.answers).toEqual(SECOND_HALF);
    expect(facts.toFill).toEqual(["AM-21.ownersWord.words"]);
    // Since FL1 the committed view holds AM-15's Go on, AM-16 and AM-17, since FL2 AM-18 and AM-19 too
    // (the relocated 5b's readings and guard, which step 7's gate does not read), and since FL3 both halves' readings.
    const committedFacts = step7ViewFacts(amendmentsAtStep(whole(), "7"));
    expect(committedFacts.ids).toEqual(whole().entries.filter((e) => e.filedBeforeStep !== "5b").map((e) => e.id));
    expect([committedFacts.guard, committedFacts.mirror, committedFacts.toFill]).toEqual(["AM-16", "AM-17", []]);
    expect(committedFacts.firstHalf?.answers).toEqual({ neverRises: "TWO_SE", stepUpSack: "A2" });
    expect(committedFacts.secondHalf?.answers).toEqual({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });
  });

  it("s6RecordProblemOf takes only step 6's two-set grade, with an outcome of lists equal to its grade's", () => {
    expect(s6RecordProblemOf(s6Record(S6_OUTCOME))).toBeUndefined();
    // Key order does not matter.
    expect(s6RecordProblemOf({ grade: { outcome: { misses: [...S6_MISSES], faults: [], breaches: [], splits: [], d6Misses: [] } }, outcome: S6_OUTCOME, format: STEP6_MEASURES_FORMAT })).toBeUndefined();
    expect(s6RecordProblemOf({})).toBe("the step-6 records file is not step 6's measures (format null, not adr-089-step6-measures/v1)");
    expect(s6RecordProblemOf(null)).toBe("the step-6 records file is not step 6's measures (format null, not adr-089-step6-measures/v1)");
    expect(s6RecordProblemOf({ ...s6Record(S6_OUTCOME), format: "adr-089-step5-measures/v1" })).toBe(
      'the step-6 records file is not step 6\'s measures (format "adr-089-step5-measures/v1", not adr-089-step6-measures/v1)',
    );
    expect(s6RecordProblemOf(s6Record(S6_OUTCOME, { oneSet: 1 }))).toBe("the step-6 records were graded on one seed set (1); only a two-set grade opens step 7");
    const malformed = "the step-6 records' outcome is missing or malformed (faults, breaches and misses must each be a list)";
    expect(s6RecordProblemOf({ format: STEP6_MEASURES_FORMAT })).toBe(malformed);
    expect(s6RecordProblemOf(s6Record({ faults: [], breaches: [] }))).toBe(malformed);
    expect(s6RecordProblemOf(s6Record({ faults: [], breaches: [], misses: [1] }))).toBe(malformed);
    expect(s6RecordProblemOf({ format: STEP6_MEASURES_FORMAT, outcome: S6_OUTCOME })).toBe("the step-6 records' outcome is not the outcome of their grade (grade.outcome)");
    expect(s6RecordProblemOf({ format: STEP6_MEASURES_FORMAT, outcome: S6_OUTCOME, grade: { outcome: { ...S6_OUTCOME, misses: S6_MISSES.slice(1) } } })).toBe(
      "the step-6 records' outcome is not the outcome of their grade (grade.outcome)",
    );
  });

  it("standInProblemOf: every player of the league carries pocketFeel, read by its registry id; a file that is not there, holds no players or leaves a player without one is named", () => {
    expect(standInProblemOf(scratchFile(league([{ pocketFeel: 50 }, { pocketFeel: 0 }, { pocketFeel: 99, awareness: 40 }])))).toBeUndefined();
    const missing = join(scratch, "no-league.json");
    expect(standInProblemOf(missing)).toBe(`the stand-in league ${missing} is not there`);
    const empty = scratchFile(league([]));
    expect(standInProblemOf(empty)).toBe(`the stand-in league ${empty} holds no players`);
    const without = scratchFile(league([{ pocketFeel: 50 }, { awareness: 50 }, { pocketFeel: "high" }]));
    expect(standInProblemOf(without)).toBe(`2 of 3 players of the stand-in league ${without} carry no pocketFeel (the first: r:2); P19's A2 gives every player one`);
    expect(() => standInProblemOf(scratchFile({ format: "another/1", league: { players: [] } }))).toThrow(/^not a stand-in league file \(format "another\/1"/);
  });
});

describe("step 7's gate on stand-in files: it reads what the record, the amendments file and the league hold", () => {
  it("with FL1's entries stood in, items 1 to 3 hold and AM-16 and AM-17 are read from the file: the gate waits on the pin, AM-18 to AM-21, the petitions, the bundle and the record", () => {
    const paths = smallPaths();
    const st = step7GateState({ ...paths, amendments: scratchFile(withFl1(cutBefore15()), "amend.json") });
    expect([st.s6RecordProblem, st.standInProblem, st.amendmentsProblem]).toEqual([undefined, undefined, undefined]);
    expect(st.view?.ids).toEqual(Array.from({ length: 17 }, (_, i) => `AM-${String(i + 1)}`));
    expect(st.view?.goOn).toEqual({ ts: GO_ON_AT, words: "Go on", answeredAt: GO_ON_AT, knownMisses: S6_MISSES });
    expect([st.view?.guard, st.view?.mirror]).toEqual(["AM-16", "AM-17"]);
    expect(step7GateWaits(st)).toEqual([PINNED_WAIT(st.viewDigest!), ...LATER_ENTRY_WAITS]);
    // A stand-in AM-15 that leaves out a graded miss, or files other words, is named.
    const short = step7GateState({ ...paths, amendments: scratchFile(withFl1(cutBefore15(), standIn15(S6_MISSES.slice(1), "Merge")), "amend.json") });
    expect(step7GateWaits(short).filter((w) => w.startsWith("(2)"))).toEqual([
      `(2) step 6's graded miss "${S6_MISSES[0]!}" recorded as known, word for word, in AM-15's rule.knownMisses (it is not there)`,
      '(2) the owner\'s Go on on file: AM-15\'s ownersWord.words is "Merge", not "Go on"',
    ]);
  });

  it("with AM-18 to AM-21 stood in too, it reads the owner's answers from AM-21 and opens once the view is pinned, the petitions are in, the bundle's leaves are the answers' and the name is recorded (all synthetic)", () => {
    const paths = smallPaths();
    for (const grounding of STEP7_SECOND_HALF_ANSWERS.grounding) {
      const answers: Step7SecondHalfAnswers = { tackleBox: "TWO_JUDGMENTS", grounding, guessTick: "AT_MOST_HALF" };
      const st = step7GateState({ ...paths, amendments: scratchFile(withFl2Fl3(withFl1(cutBefore15()), { ...answers }), "amend.json") });
      expect(st.view?.secondHalf?.answers, grounding).toEqual(answers);
      // The petitions the gate waits on follow AM-21's grounding.
      expect(st.petitionsOut, grounding).toEqual(step7PetitionsOut(grounding));
      expect(st.petitionsOut, grounding).toEqual([]);
      // The built bundle carries the recommended answers; AM-21's stood-in ones differ by leaf where they are not those.
      expect(step7GateWaits(st), grounding).toEqual([
        PINNED_WAIT(st.viewDigest!),
        '(5) the step-7 bundle\'s pocket.feel.guessTick as AM-21\'s answers build it: the bundle has "TO_THE_TENTH", the answers build AT_MOST_HALF',
        '(5) the step-7 bundle\'s pocket.feel.boxRating as AM-21\'s answers build it: the bundle has "POCKET_FEEL", the answers build AWARENESS',
        ...(grounding === "CALL" ? [] : ['(5) the step-7 bundle\'s pocket.feel.grounding as AM-21\'s answers build it: the bundle has "CALL", the answers build COUNT']),
      ]);
      const open: Step7GateState = { ...st, viewPin: st.viewDigest ?? null, petitionsOut: step7PetitionsOut(grounding, ALL_IN), oneRollOut: [], bundleAnswers: bundleAnswersOf(answers), s7Digest: "fnv1a:s7" };
      expect(step7GateWaits(open), grounding).toEqual([]);
      expect(step7GateRefusal(open), grounding).toBeUndefined();
      // The bundle built from another tackle-box answer is refused by its leaf.
      expect(step7GateWaits({ ...open, bundleAnswers: bundleAnswersOf({ ...answers, tackleBox: "ONE_RATING" }) }), grounding).toEqual([
        '(5) the step-7 bundle\'s pocket.feel.boxRating as AM-21\'s answers build it: the bundle has "POCKET_FEEL", the answers build AWARENESS',
      ]);
    }
    // A value a filing left to fill is named by its path, and the answers that are not options are named.
    const st = step7GateState({ ...paths, amendments: scratchFile(withFl2Fl3(withFl1(cutBefore15()), { tackleBox: "TO FILL: the owner's answer", grounding: "COUNT", guessTick: "TO_THE_TENTH" }), "amend.json") });
    expect(step7GateWaits(st).filter((w) => w.startsWith("(4)") && !w.startsWith("(4) the step-7 view"))).toEqual([
      '(4) the owner\'s answers in AM-21: AM-21\'s rule.answers.tackleBox is "TO FILL: the owner\'s answer", not one of ONE_RATING, TWO_JUDGMENTS',
      '(4) every value the filings leave to fill, filled: AM-21.rule.answers.tackleBox still begins "TO FILL"',
    ]);
  });

  it("names a step-6 record that is missing, graded on one set or holding a fault; a league whose players lack pocketFeel or that does not read; an amendments file that does not load", () => {
    const paths = smallPaths();
    const amendments = scratchFile(withFl1(cutBefore15()), "amend.json");
    const item = (st: Step7GateState, n: string): readonly string[] => step7GateWaits(st).filter((w) => w.startsWith(n));
    const missing = step7GateState({ ...paths, amendments, s6Record: join(scratch, "no-s6.json") });
    expect(item(missing, "(1)")).toEqual([`(1) step 6's records ${STEP6_RECORDS[1]} are not committed`]);
    const oneSet = step7GateState({ ...paths, amendments, s6Record: scratchFile(s6Record(S6_OUTCOME, { oneSet: 2 }), "s6.json") });
    expect(item(oneSet, "(1)")).toEqual(["(1) the step-6 records were graded on one seed set (2); only a two-set grade opens step 7"]);
    const fault = step7GateState({ ...paths, amendments, s6Record: scratchFile(s6Record({ ...S6_OUTCOME, faults: ["S-7': a stand-in fault"] }), "s6.json") });
    expect(fault.s6Outcome?.faults).toEqual(["S-7': a stand-in fault"]);
    expect(item(fault, "(1)")).toEqual(["(1) step 6's records hold a build fault (S-7': a stand-in fault); a build fault is fixed, never waived"]);
    const extraMiss = step7GateState({ ...paths, amendments, s6Record: scratchFile(s6Record({ ...S6_OUTCOME, misses: [...S6_MISSES, "s6.another: a stand-in miss"] }), "s6.json") });
    expect(item(extraMiss, "(2)")).toEqual(['(2) step 6\'s graded miss "s6.another: a stand-in miss" recorded as known, word for word, in AM-15\'s rule.knownMisses (it is not there)']);
    const lacking = scratchFile(league([{ pocketFeel: 50 }, { awareness: 70 }]), "league.json");
    expect(item(step7GateState({ ...paths, amendments, standIn: lacking }), "(3)")).toEqual([
      `(3) P19's A2 landed: 1 of 2 players of the stand-in league ${lacking} carry no pocketFeel (the first: r:2); P19's A2 gives every player one`,
    ]);
    const unread = scratchFile("{ not json", "league.json");
    expect(item(step7GateState({ ...paths, amendments, standIn: unread }), "(3)")).toEqual([expect.stringMatching(/^\(3\) P19's A2 landed: the stand-in league does not read: /)]);
    const noFile = join(scratch, "no-amendments.json");
    const unloaded = step7GateState({ ...paths, amendments: noFile });
    expect(unloaded.view).toBeUndefined();
    expect(item(unloaded, "(4)")).toEqual([expect.stringMatching(new RegExp(`^\\(4\\) an amendments file that loads: ADR-089: the amendments file ${noFile.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")} does not load: `))]);
    // A file that does not validate is named by its problems.
    const bad = withFl1(cutBefore15());
    (bad.entries[bad.entries.length - 1] as Json)["id"] = "AM-18";
    expect(item(step7GateState({ ...paths, amendments: scratchFile(bad, "amend.json") }), "(4)")).toEqual([expect.stringMatching(/^\(4\) an amendments file that loads: not an [\s\S]*entries\.16\.id: must be AM-17 /)]);
  });
});

describe("the pins (plan §3.1 item 4): step 7's was null until FL3 and is the step-7 view since, and no earlier step's view moves", () => {
  it("views at steps 0 to 6 digest as before: no entry filed before step 7 is in them", () => {
    const file = whole();
    const at = (s: "0" | "1" | "2" | "3" | "4" | "5a" | "6"): string => amendmentsDigest(amendmentsAtStep(file, s));
    expect([at("0"), at("1")]).toEqual(["fnv1a:3aacb6ea", "fnv1a:3aacb6ea"]);
    expect(at("2")).toBe(STEP2_AMENDMENTS_DIGEST);
    expect(STEP2_AMENDMENTS_DIGEST).toBe("fnv1a:d5f9de6d");
    expect(at("3")).toBe(STEP3_AMENDMENTS_DIGEST);
    expect(STEP3_AMENDMENTS_DIGEST).toBe("fnv1a:517bb9fe");
    expect(at("4")).toBe(STEP4_AMENDMENTS_PIN);
    expect(STEP4_AMENDMENTS_PIN).toBe("fnv1a:e0c05cf0");
    expect(at("5a")).toBe(STEP5A_AMENDMENTS_PIN);
    expect(STEP5A_AMENDMENTS_PIN).toBe("fnv1a:3f9478eb");
    expect(at("6")).toBe(STEP6_AMENDMENTS_PIN);
    expect(STEP6_AMENDMENTS_PIN).toBe("fnv1a:81f0dee9");
    // With FL1's entries stood in, none of these views moves.
    const filing = loadFiled(FILED);
    const fl1 = validateAmendments(withFl1(cutBefore15()), filing);
    for (const s of ["0", "1", "2", "3", "4", "5a", "6"] as const) expect(amendmentsDigest(amendmentsAtStep(fl1, s)), s).toBe(at(s));
    expect(STEP7_AMENDMENTS_PIN).toBe(amendmentsDigest(amendmentsAtStep(file, "7")));
    expect(STEP7_AMENDMENTS_PIN).toBe("fnv1a:a5112c3f");
  });

  it("step 5b's pin is its view, the whole file; it is still held by the owner's Wait", () => {
    const file = whole();
    expect(amendmentsDigest(amendmentsAtStep(file, "5b"))).toBe(STEP5B_AMENDMENTS_PIN);
    expect(STEP5B_AMENDMENTS_PIN).toBe(AMENDMENTS_DIGEST);
    expect(step5GateRefusal("5b", step5GateState())).toBe(`ADR-089 step 5b: refused before anything plays (the gate, plan §9 item 10): ${STEP5B_WAIT_REFUSAL}. Nothing has played and no cache was made`);
  });
});
