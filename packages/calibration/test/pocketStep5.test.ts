/**
 * ADR-089 step 5's harness (`step5.ts`; plan §4's row, §7, §9 item 10): the pins, the preflight, the
 * refusing gate, the plan, the parser, the step-5 visit on real games (a tiny corpus, scratch only),
 * the grading of both halves on records built from those games, the replays (S-7), the selection in
 * the measures file and R-7's command on it, and a run with an injected player and a scratch cache.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, amendmentsProblems, loadAmendments } from "../src/pocket/amendments.js";
import { STEP5A_RUN_IDS, STEP7_SECOND_GRADING_BASES, step7ArmRefusal, step7SecondGradingBase, type ArmId } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import type { SeedSet } from "../src/pocket/corpus.js";
import { loadFiled } from "../src/pocket/filed.js";
import { RESELECT_VIEW_PIN, reselectFromFile, reselectInputOf } from "../src/pocket/reselectCommand.js";
import { parsePocketArgs, STEP5_SPLIT_REFUSAL } from "../src/pocket/step0.js";
import { rowValueOf, step3StampOf } from "../src/pocket/step3.js";
import { foldDigests } from "../src/pocket/golden.js";
import {
  binsAboveTwiceFtn,
  bin20RawOf,
  cleanScrambleOf,
  closedStep5Writes,
  fitCorpusProblemOf,
  freshBaseProblems,
  gradeStep5,
  planStep5,
  playableStep5Ids,
  playStep5Arm,
  preflightStep5,
  q5Problems,
  guardAllOf,
  rePointsOf,
  releaseSharesOf,
  step5AliasesOf,
  fitTableLines,
  runStep5,
  s5aRecordProblemOf,
  step5GateRefusal,
  step5GateState,
  step5MeasuresOf,
  step5SecondGradingRefusal,
  STEP5_DIRTY_REFUSAL,
  STEP5_GRID_IDS,
  STEP5_GUARD_CLOCK,
  STEP5A_AMENDMENTS_PIN,
  STEP5A_RECORDS_FINAL,
  STEP5B_AMENDMENTS_PIN,
  STEP5B_OWNER_WAIT,
  STEP5B_RECORDS_FINAL,
  STEP5B_WAIT_REFUSAL,
  type Step5GateState,
  type Step5Record,
  type Step5RecordsBySet,
} from "../src/pocket/step5.js";
import { RELEASE_BINS } from "../src/pocket/selection.js";
import { am1ArmReading, type GuardSide } from "../src/pocket/guardAm1.js";
import { emptyFitFold, type FitRecord } from "../src/pocket/fit5a.js";
import type { Step1Env } from "../src/pocket/step1.js";

const PKG = join(import.meta.dirname, "..");
const FILED = join(PKG, FILED_PATH);
const AMEND = join(PKG, AMENDMENTS_PATH);
const ENV: Step1Env = { fingerprint: "fnv1a:test5", commit: "test", dirty: false, node: "v-test" };
/** A fit record in shape only (fitTableLines reads it and computes nothing it does not print); pocketFit5a builds a real one. */
const SYNTHETIC_FIT = {
  bench: { arm: "E8", league: "gen", seedSet: 1, games: 2, caller: "v7", clock: "S theta 11, k 2, beta 0.5, push window", overlayDigest: "x", corpus: { genThroughWeek: 1, flatFirst: 1 } },
  today: { HALF_FIELD: -0.5, FULL_FIELD: 1, CONCEPT: -1 },
  todayLoss: 3,
  losses: { order: "", values: [3, 1, 2] },
  winner: { offsets: { HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 }, deltas: { HALF_FIELD: -0.5, FULL_FIELD: 1, CONCEPT: -1 }, loss: 3, tiedWith: [], decidedBy: "loss", conceptSetByTie: false, onEdge: { HALF_FIELD: false, FULL_FIELD: false, CONCEPT: false }, e9IsE8: true },
  callDeviation: { HALF_FIELD: 0.01, FULL_FIELD: 0.02, CONCEPT: 0.03 },
  confirm: { deltas: { HALF_FIELD: -0.5, FULL_FIELD: 1, CONCEPT: -1 }, streamDigest: "x", loss: 3.1, estimateLoss: 3, gapPercent: 3.33, named: false },
  runs: [],
} as unknown as FitRecord;
const TINY = { flatFirst: 1, genThroughWeek: 1 } as const;
const OPEN: Step5GateState = { fitPin: "fnv1a:fit", fitRecord: "fnv1a:fit", s5aDigest: "fnv1a:s5a", s5aFinal: true, s5aOutcome: { faults: [], breaches: [], misses: [] } };

let scratch: string;
beforeAll(() => {
  scratch = mkdtempSync(join(tmpdir(), "pocket-step5-"));
});
afterAll(() => {
  rmSync(scratch, { recursive: true, force: true });
});

describe("step 5's pins, preflight and gate", () => {
  it("pins each half's view of the committed amendments file; both halves' records are final; R-7's view pin is 5b's", () => {
    const whole = loadAmendments(AMEND, loadFiled(FILED));
    expect(amendmentsDigest(amendmentsAtStep(whole, "5a"))).toBe(STEP5A_AMENDMENTS_PIN);
    expect(amendmentsDigest(amendmentsAtStep(whole, "5b"))).toBe(STEP5B_AMENDMENTS_PIN);
    expect(STEP5A_AMENDMENTS_PIN).toBe("fnv1a:3f9478eb");
    expect(RESELECT_VIEW_PIN).toBe(STEP5B_AMENDMENTS_PIN);
    expect(STEP5A_RECORDS_FINAL).toBe(true);
    expect(STEP5B_RECORDS_FINAL).toBe(true);
    // Both halves' records are final (5a's committed at 05849dc, 5b's by the second grading, R32): the graded command refuses them by default.
    expect(closedStep5Writes({ report: "reports/adr-089-step5a.md", out: "reports/adr-089-step5a.json" }, PKG)).toEqual(["--report reports/adr-089-step5a.md", "--out reports/adr-089-step5a.json"]);
    expect(closedStep5Writes({ report: "reports/adr-089-step5a.md" }, PKG, PKG, { a: false, b: false })).toEqual([]);
    expect(closedStep5Writes({ report: "reports/adr-089-step5b.md", out: "reports/adr-089-step5b.json" }, PKG)).toEqual(["--report reports/adr-089-step5b.md", "--out reports/adr-089-step5b.json"]);
  });

  it("the preflight reads AM-8 on the S5 view with E0 fresh and AM-9 at 5a, and since FL2 AM-19's guard with F0 and H0W fresh and AM-10 at 5b; a wrong pin is refused", () => {
    const a = preflightStep5("5a", FILED, AMEND).guard;
    expect(a.am8).toBe("AM-8");
    expect(a.readings).toBe("AM-9");
    expect(a.bases).toEqual({ E9: "E0" });
    expect(a.freshBases).toEqual(["E0"]);
    expect(a.skipEqualDials).toBe(true);
    expect(a.secondGrading).toEqual([]);
    // AM-19 (FL2) is the guard at 5b: AM-8's two pairs restated, and three of step 7's second grading's,
    // which a graded 5b run refuses by name (AM-8's map until FL2).
    const b = preflightStep5("5b", FILED, AMEND).guard;
    expect(b.am8).toBe("AM-19");
    expect(b.readings).toBe("AM-10");
    expect(b.bases).toEqual({ F5: "D1", F0: "F5", H0W: "F0", J0W: "H0W", JFW: "H0W" });
    expect(b.freshBases).toEqual(["F0", "H0W"]);
    expect(b.secondGrading).toEqual(["H0W", "J0W", "JFW"]);
    expect(step5SecondGradingRefusal(a)).toBeUndefined();
    expect(step5SecondGradingRefusal(b)).toMatch(/^ADR-089 step 5b: refused before anything plays: AM-19's step-5b map pairs step 7's second grading's arms H0W, J0W and JFW, /);
    expect(() => preflightStep5("5a", FILED, AMEND, { pin: "fnv1a:00000000" })).toThrow(/^ADR-089 step 5a: refused before anything plays: the half's view of the amendments file digests to fnv1a:3f9478eb, not the pin fnv1a:00000000/);
    expect(() => preflightStep5("5b", FILED, AMEND, { pin: null })).toThrow(/is not pinned/);
  });

  it("this build's gate: the fit is recorded and recomputes, so 5a may play; the 5a records are final and hold a graded miss, and 5b is held by the owner's Wait", () => {
    const st = step5GateState();
    expect(st.fitPin).toBe("fnv1a:2874e804");
    expect(st.fitRecord).toBe(st.fitPin);
    expect(st.fitCorpusProblem).toBeUndefined();
    expect(st.fitVerifyProblem).toBeUndefined();
    expect(st.s5aDigest).toBe("fnv1a:972b8b3b");
    expect(st.s5aFinal).toBe(true);
    expect(st.s5aRecordProblem).toBeUndefined();
    expect(st.s5aOutcome).toEqual({ faults: [], breaches: [], misses: ["s5a.cleanScramble: flat 12.96, gen 6.89 against 2 to 6"] });
    expect(step5GateRefusal("5a", st)).toBeUndefined();
    expect(st.s5bHeld).toBe(STEP5B_WAIT_REFUSAL);
    // The owner's Wait (2026-11-26 21:56Z) holds 5b, and --after-owner does not lift it.
    expect(step5GateRefusal("5b", st)).toMatch(/^ADR-089 step 5b: refused before anything plays \(the gate, plan §9 item 10\): step 5b is held by the owner's word: on 2026-11-26 at 21:56Z the owner chose "Wait"/);
    expect(step5GateRefusal("5b", st, "2026-11-26T21:56:54Z")).toBe(step5GateRefusal("5b", st));
    expect(step5GateRefusal("5b", st, "2026-11-27T12:00Z")).toMatch(/--after-owner does not lift this hold\. Nothing has played and no cache was made$/);
    // Without the hold, 5b would wait on the owner's word for the graded miss, as before the Wait.
    const { s5bHeld: _held, ...unheld } = st;
    expect(step5GateRefusal("5b", unheld)).toMatch(/^ADR-089 step 5b: refused before anything plays \(the gate, plan §9 item 10\): the 5a records hold a graded miss \(s5a\.cleanScramble/);
    // Before the 5a records were final, 5b was refused by that name.
    expect(step5GateRefusal("5b", { ...unheld, s5aFinal: false })).toMatch(/the 5a records are not final/);
    // Before the fit commit (no pin, no record, no literal) both halves were refused by name.
    const before: Step5GateState = { fitPin: undefined, fitRecord: undefined, s5aDigest: undefined, s5aFinal: false };
    expect(step5GateRefusal("5a", before)).toMatch(/^ADR-089 step 5a: refused before anything plays \(the gate, plan §9 item 10\): the 5a fit is not recorded/);
    expect(step5GateRefusal("5b", before)).toMatch(/^ADR-089 step 5b: refused .*the 5a fit is not recorded/);
  });

  it("the owner's Wait on 5b (2026-11-26 21:56:54Z) is a named refusal that --after-owner never lifts, and it holds 5b only", () => {
    expect(STEP5B_OWNER_WAIT).toEqual({ at: "2026-11-26T21:56:54Z", choice: "Wait", card: "Run step 5b now on today's count, or wait for the new one?" });
    expect(STEP5B_WAIT_REFUSAL).toContain("on 2026-11-26 at 21:56Z the owner chose \"Wait\"");
    expect(STEP5B_WAIT_REFUSAL).toContain("ADR-089 Appendix J.8");
    const held: Step5GateState = { ...OPEN, s5bHeld: STEP5B_WAIT_REFUSAL };
    // 5a is not held; 5b is, whatever --after-owner names, on an open gate and over a miss or a breach.
    expect(step5GateRefusal("5a", held)).toBeUndefined();
    expect(step5GateRefusal("5a", held, "2026-11-27T12:00Z")).toBeUndefined();
    for (const st of [held, { ...held, s5aOutcome: { faults: [], breaches: [], misses: ["s5a.cleanScramble"] } }, { ...held, s5aOutcome: { faults: [], breaches: ["E9 gen"], misses: [] } }]) {
      expect(step5GateRefusal("5b", st)).toBe(`ADR-089 step 5b: refused before anything plays (the gate, plan §9 item 10): ${STEP5B_WAIT_REFUSAL}. Nothing has played and no cache was made`);
      expect(step5GateRefusal("5b", st, "2026-11-27T12:00Z")).toBe(step5GateRefusal("5b", st));
    }
    // A build fault in the fit still refuses both halves first; an --after-owner with no time is still refused by its own name.
    expect(step5GateRefusal("5b", { ...held, fitRecord: undefined })).toMatch(/is not committed/);
    expect(step5GateRefusal("5b", held, "yes")).toMatch(/--after-owner "yes" is not a timestamp/);
  });

  it("the gate's every refusal, and what --after-owner lifts (a breach, a miss; never a fault)", () => {
    expect(step5GateRefusal("5a", OPEN)).toBeUndefined();
    expect(step5GateRefusal("5b", OPEN)).toBeUndefined();
    expect(step5GateRefusal("5a", { ...OPEN, fitRecord: undefined })).toMatch(/the fit record reports\/adr-089-step5a\.fit\.json is not committed/);
    expect(step5GateRefusal("5a", { ...OPEN, fitRecord: "fnv1a:other" })).toMatch(/digests to fnv1a:other, not POCKET_1_S5A_FIT_DIGEST fnv1a:fit/);
    expect(step5GateRefusal("5a", { ...OPEN, s5aDigest: undefined })).toMatch(/POCKET_1_S5A_DIGEST is unset/);
    expect(step5GateRefusal("5b", { ...OPEN, s5aFinal: false })).toMatch(/the 5a records are not final/);
    const fault = { ...OPEN, s5aOutcome: { faults: ["S-1"], breaches: [], misses: [] } };
    expect(step5GateRefusal("5b", fault)).toMatch(/a build fault \(S-1\)/);
    expect(step5GateRefusal("5b", fault, "2026-11-07T00:00Z")).toMatch(/a build fault/);
    const breach = { ...OPEN, s5aOutcome: { faults: [], breaches: ["E9 against E0, gen"], misses: [] } };
    expect(step5GateRefusal("5b", breach)).toMatch(/an AM-8 breach/);
    expect(step5GateRefusal("5b", breach, "2026-11-07T00:00Z")).toBeUndefined();
    const miss = { ...OPEN, s5aOutcome: { faults: [], breaches: [], misses: ["s5a.cleanScramble"] } };
    expect(step5GateRefusal("5b", miss)).toMatch(/a graded miss \(s5a\.cleanScramble\)/);
    expect(step5GateRefusal("5b", miss, "2026-11-07T00:00Z")).toBeUndefined();
    // Code-tests F6, F7 and F14: a smoke-corpus fit record, 5a records of another half, of one set or with a malformed outcome, and an --after-owner that names no time.
    expect(step5GateRefusal("5b", miss, "yes")).toMatch(/--after-owner "yes" is not a timestamp/);
    expect(fitCorpusProblemOf({ flatFirst: null, genThroughWeek: null })).toBeUndefined();
    expect(fitCorpusProblemOf({ flatFirst: null, genThroughWeek: 2 })).toMatch(/a smoke corpus/);
    expect(fitCorpusProblemOf(undefined)).toMatch(/names no corpus/);
    expect(step5GateRefusal("5a", { ...OPEN, fitCorpusProblem: "the fit record was made on a smoke corpus" })).toMatch(/smoke corpus/);
    expect(s5aRecordProblemOf({ half: "5a", outcome: { faults: [], breaches: [], misses: [] } })).toBeUndefined();
    expect(s5aRecordProblemOf({ half: "5b", outcome: { faults: [], breaches: [], misses: [] } })).toMatch(/not 5a's/);
    expect(s5aRecordProblemOf({ half: "5a", oneSet: 1, outcome: { faults: [], breaches: [], misses: [] } })).toMatch(/one seed set/);
    expect(s5aRecordProblemOf({ half: "5a", outcome: { faults: [] } })).toMatch(/missing or malformed/);
    expect(s5aRecordProblemOf({ half: "5a" })).toMatch(/missing or malformed/);
    expect(step5GateRefusal("5b", { ...OPEN, s5aRecordProblem: "the 5a records were graded on one seed set (1)" })).toMatch(/one seed set/);
    // Fidelity F-15: R-7 with no records file is a named refusal.
    expect(() => reselectFromFile(join(scratch, "absent.json"), FILED, AMEND)).toThrow(/refused: there is no records file at/);
  });

  it("runStep5 is refused before anything plays and no cache is made; a dirty tree is refused once the gate opens", () => {
    const parent = join(scratch, "refused");
    const before: Step5GateState = { fitPin: undefined, fitRecord: undefined, s5aDigest: undefined, s5aFinal: false };
    for (const half of ["5a", "5b"] as const) {
      expect(() => runStep5({ half, cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, gate: before })).toThrow(/the 5a fit is not recorded/);
    }
    // This build's own gate: 5b is held by the owner's Wait, with or without --after-owner.
    expect(() => runStep5({ half: "5b", cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV })).toThrow(/step 5b is held by the owner's word/);
    expect(() => runStep5({ half: "5b", cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, afterOwner: "2026-11-27T12:00Z" })).toThrow(/--after-owner does not lift this hold/);
    expect(existsSync(parent)).toBe(false);
    expect(() => runStep5({ half: "5a", cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: { ...ENV, dirty: true }, gate: OPEN })).toThrow(STEP5_DIRTY_REFUSAL);
    expect(existsSync(parent)).toBe(false);
  });
});

type Json = Record<string, unknown>;

/** The message `f` throws, or a marker when it throws nothing. */
function messageOf(f: () => unknown): string {
  try {
    f();
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
  return "(nothing thrown)";
}

/** The committed amendments file, cut before AM-18 if it holds one, as plain JSON (the committed file is only read). */
function cutBefore18(): Json & { entries: Json[] } {
  const j = JSON.parse(readFileSync(AMEND, "utf8")) as Json & { entries: Json[] };
  const at = j.entries.findIndex((e) => e["id"] === "AM-18");
  if (at >= 0) j.entries = j.entries.slice(0, at);
  return j;
}

/** AM-19's map as `filing.md` §6.2 files it: AM-8's 5b pairs restated, with three of step 7's second grading. */
const AM19_PAIRS: Readonly<Record<string, string>> = Object.freeze({ F5: "D1", F0: "F5", H0W: "F0", J0W: "H0W", JFW: "H0W" });

/**
 * A stand-in of FL2's file (`filing.md` §5.2 and §6.2, the fields the preflight reads): AM-1 to AM-17
 * as committed, a stand-in AM-18 that reads at 7 and 5b, and AM-19 copied from AM-12 (every other rule
 * value of AM-19 is AM-12's, §6.3) with `pairs` as its 5b map, F0 and H0W played fresh where the map
 * holds them as bases (the validator takes a fresh base only from the rule's maps), and AM-12's
 * exception on the generated league's seed set 2 restated.
 */
function fl2StandIn(pairs: Readonly<Record<string, string>> = AM19_PAIRS): Json & { entries: Json[] } {
  const j = cutBefore18();
  j.entries.push({
    id: "AM-18",
    name: "a stand-in AM-18, for the 5b preflight's tests",
    filedBeforeStep: "7",
    steps: ["7", "5b"],
    supersedes: [],
    untouched: [],
    defaults: [],
    adrLines: [948],
    cites: [],
    record: "a stand-in record",
    reason: "a stand-in entry in a test's copy of the amendments file; the committed file is only read",
    ownersWord: null,
    rule: {},
  });
  const am19 = JSON.parse(JSON.stringify(j.entries.find((e) => e["id"] === "AM-12"))) as Json;
  am19["id"] = "AM-19";
  am19["filedBeforeStep"] = "7";
  am19["steps"] = ["5b"];
  const rule = am19["rule"] as Json;
  rule["bases"] = { "5b": { ...pairs } };
  rule["freshBases"] = Object.fromEntries(["F0", "H0W"].filter((b) => Object.values(pairs).includes(b)).map((b) => [b, "played fresh (a stand-in)"]));
  j.entries.push(am19);
  return j;
}

let standIns = 0;
/** Writes `json` to a new file in the scratch folder; returns its path and its 5b view's digest, the pin a test passes. */
function standInFile(json: Json): { readonly path: string; readonly pin: string } {
  standIns += 1;
  const path = join(scratch, `fl2-stand-in-${String(standIns)}.json`);
  writeFileSync(path, JSON.stringify(json));
  return { path, pin: amendmentsDigest(amendmentsAtStep(loadAmendments(path, loadFiled(FILED)), "5b")) };
}

describe("the 5b preflight reads AM-19's map (step-7 plan §10.1 item 6, filing.md §6.1), on stand-ins of FL2's file", () => {
  it("the second grading's table holds AM-19's three pairs and nothing else: H0W against F0, J0W and JFW each against H0W", () => {
    expect(STEP7_SECOND_GRADING_BASES).toEqual({ H0W: "F0", J0W: "H0W", JFW: "H0W" });
    expect(Object.isFrozen(STEP7_SECOND_GRADING_BASES)).toBe(true);
    expect(step7SecondGradingBase("H0W")).toBe("F0");
    expect(step7SecondGradingBase("J0W")).toBe("H0W");
    expect(step7SecondGradingBase("JFW")).toBe("H0W");
    // The second grading's other arms are printed against their bases by its own harness, so they have none here; nor has an arm of steps 5 to 7, or an id of no arm.
    for (const id of ["J0MW", "J2W", "J2RW", "J10W", "JF11W", "H0", "J0", "JF", "F0", "F5", "D1", "X9"]) expect(step7SecondGradingBase(id)).toBeUndefined();
  });

  it("accepts AM-19's five pairs at 5b, AM-8's two read from step 5's definitions and the three new ones from that table; 5a's view and map do not move", () => {
    const j = fl2StandIn();
    expect(amendmentsProblems(j, loadFiled(FILED))).toEqual([]);
    const { path, pin } = standInFile(j);
    // The stand-in's AM-18 and AM-19 are not the committed ones, so its 5b view is not the pinned one.
    expect(pin).not.toBe(STEP5B_AMENDMENTS_PIN);
    expect(messageOf(() => preflightStep5("5b", FILED, path))).toMatch(/^ADR-089 step 5b: refused before anything plays: the half's view of the amendments file digests to fnv1a:[0-9a-f]{8}, not the pin /);
    const b = preflightStep5("5b", FILED, path, { pin }).guard;
    expect(b.am8).toBe("AM-19");
    expect(b.readings).toBe("AM-10");
    expect(b.digest).toBe(pin);
    expect(b.bases).toEqual(AM19_PAIRS);
    expect(b.secondGrading).toEqual(["H0W", "J0W", "JFW"]);
    expect(b.freshBases).toEqual(["F0", "H0W"]);
    expect(b.skipEqualDials).toBe(true);
    expect(b.lines).toEqual({ zLeague: 2, zClass: 3, zSetSE0: 0 });
    // AM-18 and AM-19 are filed before step 7, so 5a's view holds neither: its pin and AM-8's 5a map stand.
    const a = preflightStep5("5a", FILED, path).guard;
    expect(a.digest).toBe(STEP5A_AMENDMENTS_PIN);
    expect(a.am8).toBe("AM-8");
    expect(a.bases).toEqual({ E9: "E0" });
    expect(a.secondGrading).toEqual([]);
    expect(step5SecondGradingRefusal(a)).toBeUndefined();
  });

  it("refuses a pair outside both tables, naming the base this build's arm reads, or undefined when neither table holds one", () => {
    const filing = loadFiled(FILED);
    const cases: readonly (readonly [Readonly<Record<string, string>>, string])[] = [
      // An arm of the second grading whose base the table does not hold.
      [{ ...AM19_PAIRS, J2RW: "H0W" }, "J2RW against H0W, and this build's arm against undefined"],
      // A second-grading pair against a base that is not the table's (JFW against J0W is the chain filing.md §6.4 considered and did not file).
      [{ ...AM19_PAIRS, H0W: "F5" }, "H0W against F5, and this build's arm against F0"],
      [{ ...AM19_PAIRS, JFW: "J0W" }, "JFW against J0W, and this build's arm against H0W"],
      // Step 6's and step 7's own arms are graded by their own steps' maps, never at 5b.
      [{ ...AM19_PAIRS, H0: "F5" }, "H0 against F5, and this build's arm against undefined"],
      [{ ...AM19_PAIRS, J0: "H0" }, "J0 against H0, and this build's arm against undefined"],
      // AM-8's pairs are still read from step 5's own definitions.
      [{ ...AM19_PAIRS, F0: "D1" }, "F0 against D1, and this build's arm against F5"],
    ];
    for (const [pairs, why] of cases) {
      const j = fl2StandIn(pairs);
      expect(amendmentsProblems(j, filing)).toEqual([]);
      const { path, pin } = standInFile(j);
      expect(messageOf(() => preflightStep5("5b", FILED, path, { pin }))).toBe(`ADR-089 step 5b: refused before anything plays: AM-19's step-5b base map reads ${why}`);
    }
  });

  it("a graded 5b run on AM-19's map refuses the second grading's arms by name, after the gate and before anything plays: no cache is made, and the owner's Wait is printed first", () => {
    const { path, pin } = standInFile(fl2StandIn());
    const guard = preflightStep5("5b", FILED, path, { pin }).guard;
    // Defined since the 5b selection is recorded (ADR-089 M.12 R31): the old held 5b still refuses them, as built elsewhere.
    for (const id of ["H0W", "J0W", "JFW"] as const) expect(step7ArmRefusal(id), id).toBeUndefined();
    const named = (["H0W", "J0W", "JFW"] as const).map((id) => `${id} is built only by the second grading's harness (step5bArms.ts, t6Arms.ts)`);
    const refusal = `ADR-089 step 5b: refused before anything plays: AM-19's step-5b map pairs step 7's second grading's arms H0W, J0W and JFW, which only the second grading's harness, built with the relocated 5b's plan, plays and grades: ${named.join("; ")}. Nothing has played and no cache was made`;
    expect(step5SecondGradingRefusal(guard)).toBe(refusal);
    expect(step5SecondGradingRefusal({ half: "5b", am8: "AM-19", secondGrading: ["H0W"] })).toBe(
      `ADR-089 step 5b: refused before anything plays: AM-19's step-5b map pairs step 7's second grading's arm H0W, which only the second grading's harness, built with the relocated 5b's plan, plays and grades: ${named[0]!}. Nothing has played and no cache was made`,
    );
    const parent = join(scratch, "second-grading");
    const play = (): never => {
      throw new Error("an arm was played");
    };
    // With the gate open the run is refused by name, whatever arms or shard it asks for.
    for (const extra of [{}, { arms: ["F5"] as ArmId[] }, { shard: { index: 2, count: 3 } }]) {
      expect(messageOf(() => runStep5({ half: "5b", cacheParent: parent, filedPath: FILED, amendmentsPath: path, env: ENV, gate: OPEN, preflight: { pin }, play, ...extra }))).toBe(refusal);
    }
    expect(existsSync(parent)).toBe(false);
    // This build's gate holds 5b by the owner's Wait, which is refused first.
    expect(messageOf(() => runStep5({ half: "5b", cacheParent: parent, filedPath: FILED, amendmentsPath: path, env: ENV, preflight: { pin }, play }))).toMatch(/^ADR-089 step 5b: refused before anything plays \(the gate, plan §9 item 10\): step 5b is held by the owner's word/);
    expect(existsSync(parent)).toBe(false);
    // The command line and the plan refuse the three ids before any preflight: none is an arm of step 5b's run.
    expect(messageOf(() => parsePocketArgs(["--step", "5b", "--arms", "H0W"], "/"))).toMatch(/^--arms: H0W is not an arm \(step 5b's pass 1: /);
    expect(messageOf(() => planStep5("5b", { arms: ["JFW"] as ArmId[] }))).toMatch(/^--arms: JFW is not in step 5b's run \(D1, /);
  });
});

describe("releaseSharesOf (s5a.under1 and s5a.over35 on the fit's windows; code-tests F11)", () => {
  it("one release in each of the 11 windows: under1 is windows 0 and 1 (2 of 11), over35 windows 6 to 10 (5 of 11)", () => {
    const f = emptyFitFold();
    f.bySystem.HALF_FIELD.counts = f.bySystem.HALF_FIELD.counts.map(() => 1);
    const r = releaseSharesOf(f);
    expect(r.under1).toBeCloseTo((100 * 2) / 11, 12);
    expect(r.over35).toBeCloseTo((100 * 5) / 11, 12);
    expect(releaseSharesOf(emptyFitFold())).toEqual({ under1: null, over35: null });
  });
});

describe("step 5's plan and parser", () => {
  it("plays only the defined arms: with this build's records, every 5a arm and 5b's D1, F1 to F14, F0 and G1; with no fit, 5a E0 and E2 to E8, 5b D1; with a fit and a selection, every arm", () => {
    expect(playableStep5Ids("5a")).toEqual([...STEP5A_RUN_IDS]);
    // ADR-089 M.12 R31: F0 and G1 are defined since the selection is recorded; G2 is not (no late block for the places).
    expect(playableStep5Ids("5b")).toEqual(["D1", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "F13", "F14", "F0", "G1"]);
    expect(playableStep5Ids("5a", {})).toEqual(["E0", "E2", "E3", "E4", "E5", "E6", "E7", "E8"]);
    expect(playableStep5Ids("5b", {})).toEqual(["D1"]);
    const records = { fitted: { HALF_FIELD: 0.5, FULL_FIELD: 0.25, CONCEPT: 0 }, selection: { at: { shape: "S" as const, theta: 12 }, restampOf: "F6" as const } };
    expect(playableStep5Ids("5a", records)).toEqual([...STEP5A_RUN_IDS]);
    expect(playableStep5Ids("5b", records)).toHaveLength(18);
    const p = planStep5("5a", { shard: { index: 2, count: 3 }, records: {} });
    expect(p.complete).toHaveLength(16);
    expect(p.mine.map((t) => `${t.id}.set${String(t.seedSet)}`)).toEqual(["E0.set2", "E3.set1", "E4.set2", "E6.set1", "E7.set2"]);
    expect(() => planStep5("5a", { arms: ["E9"], records: {} })).toThrow(/E9 is not playable: E9 is one of step 5a's arms, named in this build but not yet defined/);
    // This build's fit: the eleven 5a arms on both sets, E9 among them.
    expect(planStep5("5a", {}).complete).toHaveLength(22);
    expect(planStep5("5a", { arms: ["E9"] }).targets.map((t) => `${t.id}.set${String(t.seedSet)}`)).toEqual(["E9.set1", "E9.set2"]);
    expect(() => planStep5("5b", { arms: ["E0"] })).toThrow(/not in step 5b's run/);
  });

  it("parses --step 5a and 5b with each half's flags, and refuses --step 5 and the other half's flags", () => {
    expect(parsePocketArgs(["--step", "5a"], "/")).toEqual({ step: "5a" });
    expect(parsePocketArgs(["--step", "5a", "--arms", "E0,E2", "--shard", "1/3", "--seed-set", "2", "--report", "r.md", "--out", "o.json"], "/")).toEqual({ step: "5a", arms: ["E0", "E2"], shard: { index: 1, count: 3 }, seedSet: 2, report: "/r.md", out: "/o.json" });
    expect(parsePocketArgs(["--step", "5a", "--fit", "--shard", "2/3", "--out", "f.json"], "/")).toEqual({ step: "5a", fit: true, shard: { index: 2, count: 3 }, out: "/f.json" });
    expect(parsePocketArgs(["--step", "5a", "--fit-replay", "0.5,-1", "--gen-through-week", "2", "--out", "x.json"], "/")).toEqual({ step: "5a", fitReplay: [0.5, -1], genThroughWeek: 2, out: "/x.json" });
    expect(parsePocketArgs(["--step", "5a", "--fresh-base", "2", "--out", "x.json"], "/")).toEqual({ step: "5a", freshBase: 2, out: "/x.json" });
    // The relocated 5b (AM-22) has its own parser and takes no --after-owner (its gate reads the owner's tap by its time).
    expect(() => parsePocketArgs(["--arms", "D1", "--step", "5b", "--after-owner", "2026-11-08T14:30Z"], "/")).toThrow(/^--after-owner: the relocated 5b takes no --after-owner/);
    expect(() => parsePocketArgs(["--step", "5b", "--after-owner", "ts1"], "/")).toThrow(/^--after-owner: the relocated 5b takes no --after-owner/);
    // Code-tests F14: --fit-replay refuses an empty or repeated offset; --step once.
    expect(() => parsePocketArgs(["--step", "5a", "--fit-replay", "0,,0.5", "--out", "x.json"], "/")).toThrow(/^--fit-replay takes one to three offsets/);
    expect(() => parsePocketArgs(["--step", "5a", "--fit-replay", "0.5,0.5", "--out", "x.json"], "/")).toThrow(/^--fit-replay names an offset twice/);
    expect(() => parsePocketArgs(["--step", "5a", "--step", "5b"], "/")).toThrow(/^--step is given twice/);
    expect(() => parsePocketArgs(["--step", "5b", "--reselect", "--from", "r.json"], "/")).toThrow(/--first-pass <file\.json>/);
    expect(parsePocketArgs(["--step", "5b", "--reselect", "--from", "r.json", "--first-pass", "f.json"], "/")).toEqual({ step: "5b", reselect: true, from: "/r.json", firstPass: "/f.json" });
    expect(() => parsePocketArgs(["--step", "5b", "--first-pass", "f.json"], "/")).toThrow(/belong to --reselect/);
    expect(parsePocketArgs(["--step", "5b", "--digests", "--out", "d.json"], "/")).toEqual({ step: "5b", digests: true, out: "/d.json" });
    expect(() => parsePocketArgs(["--step", "5"], "/")).toThrow(STEP5_SPLIT_REFUSAL);
    expect(() => parsePocketArgs(["--step", "5a", "--after-owner", "x"], "/")).toThrow(/^--after-owner: step 5b's flag, not step 5a's/);
    expect(() => parsePocketArgs(["--step", "5b", "--fit", "F1"], "/")).toThrow(/belong to the distance pass/);
    expect(() => parsePocketArgs(["--step", "5b", "--reselect"], "/")).toThrow(/--from <file\.json>/);
    expect(() => parsePocketArgs(["--step", "5b", "--reselect", "--from", "r", "--first-pass", "f", "--arms", "N1"], "/")).toThrow(/takes --from and --first-pass \(not --arms\)/);
    expect(() => parsePocketArgs(["--step", "5a", "--fit", "--arms", "E0"], "/")).toThrow(/--fit plays the 5a fit's 19 runs .*\(not --arms\)/);
    expect(() => parsePocketArgs(["--step", "5a", "--arms", "F1"], "/")).toThrow(/^--arms: F1 is not an arm \(step 5a's: E0 to E10\)$/);
    expect(() => parsePocketArgs(["--step", "5b", "--digests"], "/")).toThrow(/--digests writes its folds to --out/);
    expect(() => parsePocketArgs(["--step", "5a", "--gen-through-week", "1"], "/")).toThrow(/--gen-through-week goes with --fit/);
    expect(() => parsePocketArgs(["--step", "5a", "--part1"], "/")).toThrow(/^unknown argument --part1/);
    expect(() => parsePocketArgs(["--step", "4", "--fit"], "/")).toThrow(/^unknown argument --fit/);
  });
});

describe("step 5's visit and grading on a tiny corpus (scratch; nothing is recorded)", () => {
  const classify = (): ReturnType<typeof preflightStep5>["guard"]["classify"] => preflightStep5("5a", FILED, AMEND).guard.classify;
  const plays = new Map<string, Step5Record>();
  const play = (id: ArmId, s: SeedSet): Step5Record => {
    const key = `${id}.${String(s)}`;
    if (!plays.has(key)) plays.set(key, playStep5Arm(id, s, ENV, { corpus: TINY, amendments: STEP5A_AMENDMENTS_PIN!, classify: classify() }));
    return plays.get(key)!;
  };

  it("folds every step-5 reading: E0 has no block and no clean scramble, E8 has the block; the bench is clean", { timeout: 240_000 }, () => {
    const e0 = play("E0", 1);
    const e8 = play("E8", 1);
    expect(e0.format).toBe("adr-089-step5-arm/v1");
    for (const l of ["flat", "gen"] as const) {
      expect(e0.s5[l].extra.dropbacks, l).toBeGreaterThan(0);
      expect(e0.s5[l].extra.nonClean, l).toBe(0);
      expect(e8.s5[l].extra.nonClean, l).toBe(0);
      expect(e0.s5[l].rows.block, l).toBe(false);
      expect(e8.s5[l].rows.block, l).toBe(true);
      expect(e0.s5[l].s5.picks.total, l).toBe(0);
      expect(cleanScrambleOf(e0.s5[l]), l).toBe(0);
      expect(e0.s5[l].fit.games.length, l).toBeGreaterThan(0);
      const attempts = RELEASE_BINS.reduce((a, b) => a + e0.s5[l].curve[b]!.attempts, 0);
      expect(attempts, l).toBeGreaterThan(0);
      expect(RELEASE_BINS.reduce((a, b) => a + e0.s5[l].curve[b]!.pressured, 0), l).toBe(0);
      expect(bin20RawOf(e0.s5[l]) ?? 0, l).toBe(0);
      expect(binsAboveTwiceFtn(e0.s5[l]), l).toBe(0);
    }
    // Determinism: a second play is the same record, and its stream digests are the same.
    const again = playStep5Arm("E0", 1, ENV, { corpus: TINY, amendments: STEP5A_AMENDMENTS_PIN!, classify: classify() });
    expect(freshBaseProblems(e0, again)).toEqual([]);
    expect(q5Problems(e0, again)).toEqual([]);
  });

  it("grades 5a: E9 (stood in by E8's record) against E0, the guard on S5, E0 twice (S-7), and the measures' outcome", { timeout: 240_000 }, () => {
    const { file, guard } = preflightStep5("5a", FILED, AMEND);
    const records: Step5RecordsBySet = new Map<ArmId, Partial<Record<SeedSet, Step5Record>>>([
      ["E0", { 1: play("E0", 1), 2: play("E0", 2) }],
      ["E9", { 1: play("E8", 1), 2: play("E8", 2) }],
    ]);
    const g = gradeStep5({ half: "5a", records, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } });
    const ids = g.sections.clauses.map((c) => c.id);
    for (const id of ["s5a.cleanScramble", "s5a.completion", "s5a.int", "s5a.release", "s5a.cleanOuts", "s5a.removedClass", "s5a.cleanExpiryBar", "s5a.oneCleanMove"]) expect(ids, id).toContain(id);
    const verdict = (id: string): string => g.sections.clauses.find((c) => c.id === id)!.verdict;
    expect(g.sections.clauses.find((c) => c.id === "s5a.cleanScramble")!.note).toMatch(/break-outs may run up to about 0\.5 in 100 high/);
    expect(["PASS", "FAIL"]).toContain(verdict("s5a.cleanScramble"));
    expect(["PASS", "FAIL"]).toContain(verdict("s5a.completion"));
    expect(["PASS", "FAIL"]).toContain(verdict("s5a.int"));
    expect(verdict("s5a.reset")).toBe("NOT PLAYED");
    expect(g.sections.guard.filter((r) => r.arm === "E9").map((r) => r.league)).toEqual(["flat", "gen"]);
    expect(g.sections.replay).toEqual(["E0 set 1, played fresh twice: identical in content (stream digests and records); that the second play ran in a separate process is not proven (build departure 1)", "E0 set 2, played fresh twice: identical in content (stream digests and records); that the second play ran in a separate process is not proven (build departure 1)"]);
    expect(g.sections.proofs.map((p) => p.id)).toEqual(["S-1 proof:clean-expiry-bar", "S-2 proof:one-clean-move", "S-3", "S-6", "rows", "picks:offered", "rows:recomputed", "S-4", "S-9"]);
    // Plan §7.3 (fidelity F-8): time to throw beside the hit and sack figures, the pressured sacks apart.
    const k = play("E8", 1).report.sacks.gen;
    expect(g.sections.affected).toContainEqual(expect.stringContaining(`gen set 1 time to throw ${play("E8", 1).report.timeToThrow.gen.toFixed(2)} s, sacks ${String(k.sacks)} of ${String(k.dropbacks)} dropbacks, pressured sacks ${String(k.pressuredSacks)} of ${String(k.pressuredDropbacks)} pressured dropbacks`));
    expect(g.sections.affected.some((l) => l.startsWith("beside the hit and sack figures, E9: flat set 1 time to throw "))).toBe(true);
    // The nobody-open share "with its split" (measurement M5 item 5): the split rows by class, beside.
    const nobody = g.sections.clauses.find((c) => c.id === "s5a.nobodyOpen")!;
    const split = (s: SeedSet, cls: string): string => {
      const v = rowValueOf(play("E8", s), `nobody_open_share.split.${cls}`, "gen");
      return v === null ? "n/a" : v.toFixed(2);
    };
    expect(nobody.values).toContain(`beside, its split (% of dropbacks): gen set 1 ${["CHECKDOWN", "DESPERATION", "THROWAWAY", "SACK"].map((c) => `${c} ${split(1, c)}`).join(", ")}; set 2 ${["CHECKDOWN", "DESPERATION", "THROWAWAY", "SACK"].map((c) => `${c} ${split(2, c)}`).join(", ")}`);
    // AM-9 reportRows (measurement M5 item 7): the affected plays against §4.6's bounds and the caught share.
    {
      const r8 = play("E8", 1);
      const f = r8.s5.gen.s5;
      const clean = r8.s5.gen.extra.dropbacks - r8.s5.gen.extra.nonClean;
      const pct = (n: number, d: number): string => (d === 0 ? "n/a" : ((100 * n) / d).toFixed(2));
      const caught = f.escapes.clean.CAUGHT + f.escapes.forced.CAUGHT;
      expect(g.sections.affected).toContain(
        `E9 set 1 gen: against §4.6's upper bounds: restarts ${pct(f.restarts, clean)}% and plays with a bump ${pct(f.bumps.moves, clean)}% of ${String(clean)} clean dropbacks (bounds 15.0% and 2.9% of gen clean dropbacks); ` +
          `caught ${String(caught)} of ${String(f.escapes.attempts)} escape attempts (${pct(caught, f.escapes.attempts)}%); coverage sacks ${pct(f.coverageSacks.n, f.coverageSacks.sacks)}% of sacks`,
      );
    }
    // AM-9 reportRows: the fit table is printed from the committed record when there is one (measurement M5 item 1).
    expect(g.sections.affected.some((l) => l.startsWith("the fit table (AM-9)"))).toBe(false);
    // R-6's third clause (measurement M6): with the fit record's confirm digest, E9's set-1 gen stream must equal it.
    expect(g.sections.proofs.some((p) => p.id === "R-6 confirm")).toBe(false);
    const e9Digest = foldDigests(play("E8", 1).s5.gen.fit.games);
    const confirmed = gradeStep5({ half: "5a", records, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) }, fitConfirmDigest: e9Digest });
    expect(confirmed.sections.proofs.find((p) => p.id === "R-6 confirm")).toMatchObject({ verdict: "PASS" });
    const fit = { ...structuredClone(SYNTHETIC_FIT) };
    const withFit = gradeStep5({ half: "5a", records, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) }, fit });
    const table = fitTableLines(fit);
    expect(withFit.sections.affected.filter((l) => table.includes(l))).toEqual(table);
    const unconfirmed = gradeStep5({ half: "5a", records, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) }, fitConfirmDigest: "fnv1a:00000000" });
    expect(unconfirmed.sections.outcome.structuralFailures).toEqual([`R-6 confirm: 1 failing, first: E9 set 1 gen folds to ${e9Digest}, the fit record's confirm run to fnv1a:00000000`]);
    // Fidelity F-10: the two recomputed clauses equal collect's registered rows on every record.
    expect(g.sections.proofs.find((p) => p.id === "rows:recomputed")).toMatchObject({ verdict: "PASS", detail: "clean" });
    expect(rowValueOf(play("E8", 1), "pressured_share_by_release_bin", "gen")).not.toBeNull();
    {
      const doctored = structuredClone(play("E8", 1));
      doctored.s5.gen.curve["2.0-2.5"]!.pressured += 1;
      const r = new Map(records);
      r.set("E9", { 1: doctored, 2: play("E8", 2) });
      const gg = gradeStep5({ half: "5a", records: r, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } });
      expect(gg.sections.proofs.find((p) => p.id === "rows:recomputed")!.detail).toMatch(/^E9 set 1 gen: pressured_share_by_release_bin: the stream's /);
    }
    expect(g.sections.outcome.structuralFailures).toEqual([]);
    // A fresh play that differs is a build fault (S-7).
    const moved = structuredClone(play("E0", 2));
    (moved.s5.gen.fit.games as string[])[0] = "fnv1a:moved";
    const bad = gradeStep5({ half: "5a", records, file, guard, fresh: { 1: play("E0", 1), 2: moved } });
    expect(bad.sections.outcome.structuralFailures).toEqual([expect.stringMatching(/^S-7: E0 set 2's two fresh plays differ: gen: the stream digests differ/)]);
    // AM-9 e9IsE8 (code-tests F1): with the fit on today's deltas E9 is E8; its clauses and guard rows read E8's record.
    expect(step5AliasesOf({ fitted: { HALF_FIELD: 0, FULL_FIELD: 0, CONCEPT: 0 } })).toEqual({ E9: "E8", E1: "E0" });
    expect(step5AliasesOf({ fitted: { HALF_FIELD: 0.5, FULL_FIELD: 0, CONCEPT: 0 } })).toEqual({});
    expect(step5AliasesOf({})).toEqual({});
    const noE9: Step5RecordsBySet = new Map<ArmId, Partial<Record<SeedSet, Step5Record>>>([
      ["E0", { 1: play("E0", 1), 2: play("E0", 2) }],
      ["E8", { 1: play("E8", 1), 2: play("E8", 2) }],
    ]);
    const aliased = gradeStep5({ half: "5a", records: noE9, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) }, aliases: { E9: "E8", E1: "E0" } });
    for (const id of ["s5a.cleanScramble", "s5a.completion", "s5a.int"]) {
      const c = aliased.sections.clauses.find((k) => k.id === id)!;
      expect(c.verdict, id).toBe(g.sections.clauses.find((k) => k.id === id)!.verdict);
      expect(c.values, id).toEqual(g.sections.clauses.find((k) => k.id === id)!.values);
    }
    expect(aliased.sections.outcome.structuralFailures).toEqual([]);
    // The alone arms beside the guard, unguarded (AM-8): E8 against E0 here.
    const alone = aliased.sections.guard.filter((r) => r.arm === "E8");
    expect(alone.map((r) => [r.league, r.role, r.graded])).toEqual([["flat", "information", false], ["gen", "information", false]]);
    // Without the alias, the graded clauses go unplayed, and that is a fault, never a silent pass.
    const silent = gradeStep5({ half: "5a", records: noE9, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } });
    expect(silent.sections.outcome.structuralFailures).toEqual(expect.arrayContaining([expect.stringMatching(/^s5a\.cleanScramble: a graded clause was not played/), expect.stringMatching(/^s5a\.int: a graded clause was not played/)]));
    expect(silent.sections.outcome.mergeCard).toBe(false);
    // The filed report rows (measurement M5, fidelity F-8, code-tests F4, guardian C5): AM-8's reported splits, the break-outs with C5's row, the raw edges, the guard's detail.
    const e8 = play("E8", 1);
    for (const l of ["flat", "gen"] as const) {
      const sp = e8.s5[l].splits;
      expect(Object.keys(sp).sort()).toEqual(["CLEAN_EXPIRY/AFTER_CLEAN_MOVE", "CLEAN_EXPIRY/OTHER", "DESPERATION/CLEAN", "DESPERATION/DIRTY", "ON_THE_RUN/CLEAN_BREAKOUT", "ON_THE_RUN/PRESSURED", "PROGRESSION/AFTER_CLEAN_MOVE", "PROGRESSION/OTHER"]);
      for (const cls of ["PROGRESSION", "CLEAN_EXPIRY", "ON_THE_RUN", "DESPERATION"] as const) {
        const parts = Object.entries(sp).filter(([k]) => k.startsWith(`${cls}/`)).map(([, v]) => v);
        expect(parts.reduce((a, v) => a + v.aimed, 0), `${l} ${cls}`).toBe(e8.s5[l].guard[cls].aimedByBin.reduce((a, b) => a + b, 0));
        expect(parts.reduce((a, v) => a + v.interceptions, 0), `${l} ${cls}`).toBe(e8.s5[l].guard[cls].interceptions);
      }
      expect(e8.s5[l].extra.releases, l).toBeGreaterThan(0);
    }
    expect(Object.values(e8.s5.gen.splits).some((v) => v.aimed > 0)).toBe(true);
    expect(g.sections.affected.some((x) => x.startsWith("E9 set 1 gen: AM-8's reported splits (INT/aimed, never graded): PROGRESSION AFTER_CLEAN_MOVE "))).toBe(true);
    expect(g.sections.affected.some((x) => /^E9 set 1 gen: break-outs beside s5a\.cleanScramble: .*clean CAUGHT sacks with a named rusher \d+ of \d+/.test(x))).toBe(true);
    for (const id of ["s5a.under1", "s5a.over35"]) expect(g.sections.clauses.find((c) => c.id === id)!.values.some((v) => v.startsWith("beside, the raw edge"))).toBe(true);
    const e9gen = g.sections.guard.find((r) => r.arm === "E9" && r.league === "gen")!;
    expect(e9gen.ownClock).toContain("the release clock: raw seconds on both sides (AM-8)");
    expect(e9gen.ownClock.some((x) => /^league-wide: Z .*minimum breaching mean excess .*set 1 rise .* SE /.test(x))).toBe(true);
    // The guard on AM-8's clock: raw release seconds on both sides (bins and rate table), the league mix from the same raw fold.
    expect(STEP5_GUARD_CLOCK).toBe("RAW");
    for (const id of ["E0", "E8"] as const) for (const l of ["flat", "gen"] as const) {
      const r = play(id, 1);
      const all = guardAllOf(r.s5[l].guard);
      const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
      expect(sum(all.aimedByBin), `${id} ${l}`).toBe(sum(r.report.intGuard[l].all.aimedByBin));
      expect(all.interceptions, `${id} ${l}`).toBe(r.report.intGuard[l].all.interceptions);
    }
    const side = (id: ArmId, l: "flat" | "gen"): Partial<Record<SeedSet, GuardSide>> => Object.fromEntries(([1, 2] as const).map((s) => {
      const r = play(id, s);
      return [s, { all: guardAllOf(r.s5[l].guard), byClass: Object.fromEntries(Object.entries(r.s5[l].guard).map(([cls, c]) => [cls, { aimedByBin: c.aimedByBin, interceptions: c.interceptions }])) }];
    }));
    for (const l of ["flat", "gen"] as const) {
      const row = g.sections.guard.find((r) => r.arm === "E9" && r.league === l)!;
      expect(row.Z, l).toBe(am1ArmReading(side("E0", l), side("E8", l), "RAW", guard.lines).league.Z);
    }
    // s5a.intLeague reads the filed int_rate (INT per attempt, intGuard.intPerAttempt), not INT per aimed throw.
    const intLeague = g.sections.clauses.find((c) => c.id === "s5a.intLeague")!;
    const perAttempt = play("E8", 1).report.intGuard.gen.intPerAttempt - play("E0", 1).report.intGuard.gen.intPerAttempt;
    expect(intLeague.values[1]).toBe(`gen set 1 ${perAttempt.toFixed(2)} (set 2 ${(play("E8", 2).report.intGuard.gen.intPerAttempt - play("E0", 2).report.intGuard.gen.intPerAttempt).toFixed(2)})`);
    expect(intLeague.values.some((v) => v.startsWith("beside, per aimed throw: gen set 1 "))).toBe(true);
    // S-1's halves (plan R-3): a clean-expiry THROW to a man below 30, or a desperation THROW after a clean break-out, is a build fault.
    for (const field of ["belowBarTargetThrows", "onRunDesperation", "emptyPoolThrows"] as const) {
      const doctored = structuredClone(play("E8", 1));
      doctored.s5.gen.extra[field] = 1;
      const r = new Map(records);
      r.set("E9", { 1: doctored, 2: play("E8", 2) });
      const gg = gradeStep5({ half: "5a", records: r, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } });
      expect(gg.sections.outcome.structuralFailures, field).toEqual([expect.stringMatching(/^S-1 proof:clean-expiry-bar: 1 failing, first: E9 set 1 gen: /)]);
    }
    // S-4 and S-9 (fidelity F-3): stream checks on every record; a doctored record fails them.
    expect(play("E8", 1).s5.gen.extra.attemptReleases).toBeGreaterThan(0);
    expect(play("E8", 1).s5.gen.extra.attemptReleaseSum / play("E8", 1).s5.gen.extra.attemptReleases).toBeCloseTo(rowValueOf(play("E8", 1), "time_to_throw", "gen")!, 9);
    expect(g.sections.affected.some((l) => /^beside S-4, aimed pocket THROWs decided at or under 0\.5 s: E0 set 1 flat: \d+/.test(l))).toBe(true);
    for (const [field, proofId] of [["earlyFloorThrows", "S-4"], ["attemptReleaseSum", "S-9"]] as const) {
      const doctored = structuredClone(play("E8", 1));
      doctored.s5.gen.extra[field] += 1;
      const r = new Map(records);
      r.set("E9", { 1: doctored, 2: play("E8", 2) });
      const gg = gradeStep5({ half: "5a", records: r, file, guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } });
      expect(gg.sections.outcome.structuralFailures, field).toEqual([expect.stringMatching(new RegExp(`^${proofId}: 1 failing, first: E9 set 1 gen: `))]);
    }
    expect(g.sections.affected.some((l) => /beside S-1: clean-expiry throws rank-pushed inside the cut pool \d+, to a man below 30 0; throws after a clean break-out \d+, of them desperation 0/.test(l))).toBe(true);
    const m = step5MeasuresOf(records, g, guard, ENV.fingerprint, [{ id: "E0", seedSet: 1 }]) as { outcome: { faults: string[]; breaches: string[]; misses: string[] } };
    expect(m.outcome.faults).toEqual([]);
    expect(Array.isArray(m.outcome.misses)).toBe(true);
  });

  it("grades 5b: D1 against step 4's record (S-7), the selection on the grid, its record in the measures and R-7 on it", { timeout: 240_000 }, () => {
    const { file, guard } = preflightStep5("5b", FILED, AMEND);
    // Grid records stood in by E0's, with hand-written curves (the reselect fixture's shape); theta 12 closest.
    const ATT = [1438, 852, 199, 181, 72, 57, 43];
    const grid = new Map<ArmId, Partial<Record<SeedSet, Step5Record>>>();
    STEP5_GRID_IDS.forEach((id, g) => {
      const bySet: Partial<Record<SeedSet, Step5Record>> = {};
      for (const s of [1, 2] as const) {
        const r = structuredClone(play("E0", s));
        const lean = g < 9 ? Math.abs(7 + g - 12) : 3 + g - 9;
        RELEASE_BINS.forEach((b, i) => {
          const a = ATT[i]!;
          r.s5.gen.curve[b] = { attempts: a, pressured: Math.min(a, Math.round((a * [9, 18, 25, 28, 37, 56, 72][i]!) / 100 / (1 + 0.04 * lean * i) + (s === 2 ? g % 3 : 0))) };
          (r.s4.gen.s4.curve as Record<string, { attempts: number; aimed: number; hit: number }>)[b] = { attempts: a, aimed: a, hit: Math.round((a * (3 + i + 0.3 * lean)) / 100) + (s === 2 ? 1 : 0) };
        });
        bySet[s] = r;
      }
      grid.set(id, bySet);
    });
    const d1 = { 1: play("E0", 1), 2: play("E0", 2) };
    const records: Step5RecordsBySet = new Map([...grid.entries(), ["D1" as ArmId, d1]]);
    const step4 = new Map<string, object>([["D1.set1", { ...d1[1], format: "x", stamp: {} }], ["D1.set2", { ...d1[2], report: { moved: true } }]]);
    const g = gradeStep5({ half: "5b", records, file, guard, step4 });
    expect(g.sections.replay).toEqual(["D1 set 1 against step 4's record: equal", "D1 set 2 against step 4's record: differs in report"]);
    expect(g.sections.outcome.structuralFailures).toContainEqual("S-7: D1 set 2 differs from step 4's record in report");
    expect(g.selection?.winner).toBe("S:theta=12");
    expect(g.selection?.stop).toBeUndefined();
    expect(g.sections.selection?.[0]).toBe("gen: winner S:theta=12");
    expect(g.sections.clauses.find((c) => c.id === "s5b.sack")!.verdict).toBe("NOT PLAYED");
    // F0 is not played here: its clauses say so and nothing is printed beside them. Before the fix the
    // pressured-only CLOCK_EXPIRED line read F0's record before the clause's verdict was checked, and threw.
    for (const id of ["s5b.clockExpired", "mr.bin20.raw"]) {
      const c = g.sections.clauses.find((k) => k.id === id)!;
      expect(c.verdict).toBe("NOT PLAYED");
      expect(c.values).toEqual(["not played: F0"]);
    }
    expect(rePointsOf(records, "gen")).toHaveLength(14);
    // R-7: the measures carry the selection; a second recomputation from the filed words agrees, and a moved loss is named.
    const path = join(scratch, "step5b.json");
    writeFileSync(path, JSON.stringify(step5MeasuresOf(records, g, guard, ENV.fingerprint, [])));
    expect(reselectFromFile(path, FILED, AMEND)[0]).toMatch(/agrees with the record/);
    // R-7 (a) and the near-tie listing (fidelity F-4, code-tests F5): the fresh pass's bin counts against the first pass's.
    const lines = reselectFromFile(path, FILED, AMEND, RESELECT_VIEW_PIN, path);
    expect(lines).toContain(`  bin counts identical to the first pass's (${path}), 14 points on both curves and both sets`);
    expect(lines.at(-1)).toMatch(/^ {2}(no two scorable points within 1e-9 on set 1|within 1e-9: )/);
    const firstPath = join(scratch, "step5b-first.json");
    const first = JSON.parse(readFileSync(path, "utf8")) as { selection: { points: { point: string; pressured: Record<"1" | "2", { events: number; attempts: number }[]> }[] } };
    first.selection.points[2]!.pressured["2"][4]!.events += 1;
    writeFileSync(firstPath, JSON.stringify(first));
    expect(() => reselectFromFile(path, FILED, AMEND, RESELECT_VIEW_PIN, firstPath)).toThrow(new RegExp(`the fresh pass's bin counts differ from the first pass's: ${first.selection.points[2]!.point}'s pressured curve on set 2`));
    expect(() => reselectFromFile(path, FILED, AMEND, RESELECT_VIEW_PIN, join(scratch, "no-first.json"))).toThrow(/there is no first-pass records file/);
    const measures = JSON.parse(readFileSync(path, "utf8")) as { selection: { recorded: { pressured: { losses: { set1: number }[] } } } };
    measures.selection.recorded.pressured.losses[0]!.set1 += 1e-6;
    writeFileSync(path, JSON.stringify(measures));
    expect(() => reselectFromFile(path, FILED, AMEND)).toThrow(/the pressured curve's S:theta=7 set1/);
    expect(() => reselectInputOf({})).toThrow(/the records hold no selection/);
    expect(() => reselectFromFile(path, FILED, AMEND, "fnv1a:00000000")).toThrow(/not the pin fnv1a:00000000/);
  });

  it("grades F0's miss split with part 1's free runners earlier than M8's table (measurement M4), and refuses an unfiled guard clause", { timeout: 240_000 }, () => {
    const { file, guard } = preflightStep5("5b", FILED, AMEND);
    const f0 = (s: SeedSet, earlier: number): Step5Record => {
      const r = structuredClone(play("E0", s));
      const s3 = (r as unknown as { s3: { gen: { part1?: { earlier: number } } } }).s3.gen;
      expect(s3.part1, "E0's record folds part 1").toBeDefined();
      s3.part1!.earlier = earlier;
      return r;
    };
    const records: Step5RecordsBySet = new Map<ArmId, Partial<Record<SeedSet, Step5Record>>>([
      ["F0", { 1: f0(1, 3), 2: f0(2, 0) }],
      ["D1", { 1: play("E0", 1), 2: play("E0", 2) }],
    ]);
    const g = gradeStep5({ half: "5b", records, file, guard, step4: new Map() });
    const sack = g.sections.clauses.find((c) => c.id === "s5b.sack")!;
    expect(["PASS", "FAIL"]).toContain(sack.verdict);
    const covered = g.sections.clauses.filter((c) => c.arms[0] === "F0" && (c.verdict === "PASS" || c.verdict === "FAIL"));
    if (covered.some((c) => c.verdict === "FAIL")) {
      expect(g.sections.miss).toContain("free runners earlier than M8's table (part 1): F0 3, D1 beside 0");
      expect(g.sections.miss?.some((l) => l.includes("3 free runner(s) arrive earlier than M8's table"))).toBe(true);
    } else {
      throw new Error("the fixture's F0 should miss a covered row on the tiny corpus");
    }
    // Flat's direction against D1 (plan §7.3; fidelity F-8): F0 and D1 are the same record here, so every row is level.
    expect(g.sections.affected).toContain(`flat's direction against D1 (F0 minus D1, flat, set 1): ${["sack_rate", "hit_or_sack_rate", "release_distribution", "threat_creation_rate", "unblocked_pressures_per_100", "unblocked_share_of_hit_or_sack", "quick_pressure_share_by_origin"].map((row) => `${row} ${rowValueOf(play("E0", 1), row, "flat") === null ? "n/a" : "+0.00 (level)"}`).join("; ")}`);
    expect(g.sections.affected.some((l) => l.startsWith("beside the hit and sack figures, F0: flat set 1 time to throw "))).toBe(true);
    expect(g.sections.affected.some((l) => /^live-WON_REP CLEAN ticks on F0 \(set 1\): flat dropbacks with exactly one \S+%, PUSH ticks \S+; gen /.test(l))).toBe(true);
    // AM-10: the pressured-only CLOCK_EXPIRED count beside s5b.clockExpired, and mr.bin20.raw's fitted-shape status (measurement M5 items 13 and 15).
    const ce = g.sections.clauses.find((c) => c.id === "s5b.clockExpired")!;
    const e1 = f0(1, 3).s5.gen.extra;
    expect(ce.values).toContainEqual(expect.stringContaining(`beside, the pressured-only count (not CLEAN through the throwaway): gen set 1 ${String(e1.clockExpired - e1.cleanClockExpired)} of ${String(e1.clockExpired)} (`));
    // AM-10 acc.liveWonRep.push.L (fidelity F-8): the L band read on every L grid point played.
    expect(g.sections.affected.some((l) => l.startsWith("acc.liveWonRep.push's L band"))).toBe(false);
    {
      const withL = gradeStep5({ half: "5b", records: new Map([...records, ["F10", { 1: play("E0", 1), 2: play("E0", 2) }]]), file, guard, step4: new Map() });
      const cell = (s: SeedSet, l: "flat" | "gen"): string => {
        const v = rowValueOf(play("E0", s), "clean_with_live_won_rep_push_ticks", l);
        return v === null ? "n/a" : v.toFixed(0);
      };
      const values = [1, 2].flatMap((s) => (["flat", "gen"] as const).map((l) => `F10 ${l} set ${String(s)} ${cell(s as SeedSet, l)}`));
      const line = withL.sections.affected.find((l) => l.startsWith("acc.liveWonRep.push's L band"));
      expect(line).toBeDefined();
      expect(line!.startsWith(`acc.liveWonRep.push's L band (at most 0, AM-10) on the L grid points: ${values.join("; ")}; `)).toBe(true);
    }
    // The stand-in row says what it compares (measurement M7).
    expect(g.sections.clauses.find((c) => c.id === "s5b.standIn")!.note).toBe("F0's sack_rate against the stand-in nearest 5b (sacks 1.95, TOT §4.3; reported)");
    const bin = g.sections.clauses.find((c) => c.id === "mr.bin20.raw")!;
    expect(bin.values).toContain("beside, its fitted-shape status: the 2.0 s bin is one of the seven bins of the pressured curve, which AM-10's fallback moves into the fitted ledger; no selection in this run");
    // A guard clause the filing does not hold is refused by name, never skipped (measurement M7).
    const a = preflightStep5("5a", FILED, AMEND);
    const without = { ...a.file, bands: { ...a.file.bands, clauses: a.file.bands.clauses.filter((c) => c.id !== "s5a.int") } };
    const e = new Map<ArmId, Partial<Record<SeedSet, Step5Record>>>([["E0", { 1: play("E0", 1), 2: play("E0", 2) }], ["E9", { 1: play("E8", 1), 2: play("E8", 2) }]]);
    expect(() => gradeStep5({ half: "5a", records: e, file: without, guard: a.guard, fresh: { 1: play("E0", 1), 2: play("E0", 2) } })).toThrow(/the guard clause s5a\.int is not in the filing/);
  });

  it("runs 5a with an injected player into a scratch cache: plays, writes E0's second fresh play, reads the cache, then grades", { timeout: 240_000 }, () => {
    const parent = join(scratch, "run");
    const { guard } = preflightStep5("5a", FILED, AMEND);
    const fake = (id: ArmId, s: SeedSet): Step5Record => ({ ...play("E0", s), stamp: step3StampOf(id, s, ENV, guard.digest, TINY) });
    let fresh = 0;
    const opts = {
      half: "5a" as const,
      cacheParent: parent,
      filedPath: FILED,
      amendmentsPath: AMEND,
      env: ENV,
      corpus: TINY,
      gate: OPEN,
      play: fake,
      fresh: (s: SeedSet): Step5Record => {
        fresh += 1;
        return fake("E0", s);
      },
      report: join(scratch, "r5a.md"),
      out: join(scratch, "r5a.json"),
    };
    const first = runStep5(opts);
    // The fit is recorded, so all eleven 5a arms play, E1, E9 and E10 among them.
    const all = STEP5A_RUN_IDS.flatMap((id) => [`${id}.set1`, `${id}.set2`]);
    expect(first.played).toEqual(all);
    expect(fresh).toBe(2);
    expect(first.graded).toBe(true);
    expect(first.wrote).toEqual([opts.report, opts.out]);
    expect(readFileSync(opts.report, "utf8")).toMatch(/^# ADR-089 step 5a: the arms/);
    const second = runStep5(opts);
    expect(second.played).toEqual([]);
    expect(second.cached).toEqual(all);
    expect(fresh).toBe(2);
    // A shard's part alone does not grade.
    const { report: _r, out: _o, ...noWrites } = opts;
    const part = runStep5({ ...noWrites, cacheParent: join(scratch, "part"), arms: ["E0"] });
    expect(part.graded).toBe(false);
    expect(part.remaining).toHaveLength(20);
    expect(fresh).toBe(4);
    const m = JSON.parse(readFileSync(opts.out, "utf8")) as { format: string; half: string; outcome: object };
    expect(m.format).toBe("adr-089-step5-measures/v1");
    expect(m.half).toBe("5a");
    expect(Object.keys(m.outcome)).toEqual(["faults", "breaches", "misses"]);
  });

  it("without a stand-in, waits for E0's second fresh plays from the operator's process, then refuses one from another build", { timeout: 240_000 }, () => {
    const parent = join(scratch, "wait");
    const { guard } = preflightStep5("5a", FILED, AMEND);
    const fake = (id: ArmId, s: SeedSet): Step5Record => ({ ...play("E0", s), stamp: step3StampOf(id, s, ENV, guard.digest, TINY) });
    const lines: string[] = [];
    const opts = { half: "5a" as const, cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, corpus: TINY, gate: OPEN, play: fake, log: (l: string) => lines.push(l) };
    const first = runStep5(opts);
    expect(first.remaining).toEqual([]);
    expect(first.graded).toBe(false);
    const dir = join(parent, ENV.fingerprint);
    expect(first.awaitingFresh).toEqual([1, 2].map((s) => `pnpm --filter @ff/calibration pocket -- --step 5a --fresh-base ${String(s)} --gen-through-week 1 --out ${join(dir, `E0.set${String(s)}.fresh.json`)}`));
    expect(lines.join("\n")).toContain(first.awaitingFresh![1]!);
    writeFileSync(join(dir, "E0.set1.fresh.json"), JSON.stringify(fake("E0", 1)));
    expect(runStep5(opts).awaitingFresh).toHaveLength(1);
    writeFileSync(join(dir, "E0.set2.fresh.json"), JSON.stringify({ ...fake("E0", 2), stamp: step3StampOf("E0", 2, { ...ENV, fingerprint: "fnv1a:other" }, guard.digest, TINY) }));
    expect(() => runStep5(opts)).toThrow(/E0 set 2's second fresh play at .* is not this build's/);
    writeFileSync(join(dir, "E0.set2.fresh.json"), JSON.stringify(fake("E0", 2)));
    const graded = runStep5(opts);
    expect(graded.graded).toBe(true);
    expect(graded.awaitingFresh).toBeUndefined();
    expect(graded.grade!.sections.replay).toEqual(["E0 set 1, played fresh twice: identical in content (stream digests and records); that the second play ran in a separate process is not proven (build departure 1)", "E0 set 2, played fresh twice: identical in content (stream digests and records); that the second play ran in a separate process is not proven (build departure 1)"]);
  });
});

describe("R-7's command does not reach selection.ts", () => {
  it("no module reselectCommand.ts imports, directly or through another, is selection.ts", () => {
    const seen = new Set<string>();
    const walk = (f: string): void => {
      if (seen.has(f)) return;
      seen.add(f);
      for (const m of readFileSync(f, "utf8").matchAll(/^import[^;]*?from\s+"(\.[^"]+)"/gms)) walk(join(f, "..", m[1]!.replace(/\.js$/, ".ts")));
    };
    walk(join(PKG, "src/pocket/reselectCommand.ts"));
    expect([...seen].some((f) => f.endsWith("pocket/selection.ts"))).toBe(false);
    expect([...seen].some((f) => f.endsWith("pocket/reselect.ts"))).toBe(true);
  });
});
