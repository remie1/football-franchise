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
import { loadFiled } from "../src/pocket/filed.js";
import { RESELECT_VIEW_PIN, reselectFromFile } from "../src/pocket/reselectCommand.js";
import { parsePocketArgs, STEP5_SPLIT_REFUSAL } from "../src/pocket/step0.js";
import {
  closedStep5Writes,
  fitCorpusProblemOf,
  planStep5,
  playableStep5Ids,
  preflightStep5,
  releaseSharesOf,
  runStep5,
  s5aRecordProblemOf,
  step5GateRefusal,
  step5GateState,
  step5SecondGradingRefusal,
  STEP5_DIRTY_REFUSAL,
  STEP5A_AMENDMENTS_PIN,
  STEP5A_RECORDS_FINAL,
  STEP5B_AMENDMENTS_PIN,
  STEP5B_OWNER_WAIT,
  STEP5B_RECORDS_FINAL,
  STEP5B_WAIT_REFUSAL,
  type Step5GateState,
} from "../src/pocket/step5.js";
import { emptyFitFold } from "../src/pocket/fit5a.js";
import type { Step1Env } from "../src/pocket/step1.js";

const PKG = join(import.meta.dirname, "..");
const FILED = join(PKG, FILED_PATH);
const AMEND = join(PKG, AMENDMENTS_PATH);
const ENV: Step1Env = { fingerprint: "fnv1a:test5", commit: "test", dirty: false, node: "v-test" };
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
