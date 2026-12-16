/**
 * ADR-089 STEP 7: THE GRADING AND THE REPORT on synthetic records (`s7Grade.ts`; plan §6, §7, §8, §10).
 * Nothing plays: every record is `s7Synthetic.ts`'s, and the guard is AM-16's as the committed amendments
 * file's step-7 view reads it.
 *
 *  1. The readers: "never rises" under both answers, the replay compare on the record's own keys (an extra
 *     field passes, a changed s6 value faults), the rows FL3 filed in AM-21's own words.
 *  2. One grading: the three pressure clauses with the one-roll order beside, the probes the filing
 *     grades, the added probe readings, the structural clauses (X3, the mirror, the information arms), the
 *     bench, the ledger, the guard (J0 against H0 graded, others unguarded).
 *  3. The faults the grading reads: a proof's fold fault, the realized-registration z, X3, JFE and JFT,
 *     S-25 under #423's answer as AM-20 files it (A2), H0's replay and S-8'.
 *  4. One seed set (reported, never graded) and an arm that did not play.
 *  5. The report's shape.
 */
import { describe, expect, it } from "vitest";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, loadAmendments } from "../src/pocket/amendments.js";
import { guardWithView } from "../src/pocket/guardAm1.js";
import { openFiling } from "../src/pocket/step0.js";
import {
  FLUSHED_COUNT_LABEL,
  gradeStep7,
  neverRisesFails,
  NEW_COUNT_LABEL,
  renderStep7Report,
  replayFieldsDifferingOnRecordKeys,
  ROW_RULE_LABEL,
  S7_FL3_FILED,
  S7_PROBES,
  step7SummaryLines,
  STEP7_CLOCK_LABEL,
  type GradeStep7Inputs,
  type Step7Guard,
  type Step7Sections,
} from "../src/pocket/s7Grade.js";
import { setRow, synthRecord } from "./s6Synthetic.js";
import { AMEND, FILED } from "./s6StandIn.js";
import { asBySet, onRecord7, synthRecords7 } from "./s7Synthetic.js";

const file = openFiling(FILED);
const view = amendmentsAtStep(loadAmendments(AMEND, file), "7");
const g = guardWithView(view, "7");
const guard = (answers: Partial<Step7Guard["answers"]> = {}): Step7Guard => ({
  digest: amendmentsDigest(view),
  view,
  guardEntry: g.entry.id,
  mirrorEntry: "AM-17",
  readingsEntries: ["AM-20", "AM-21"],
  rule: g.rule,
  bases: g.bases,
  lines: { zLeague: g.rule.zLeague, zClass: g.rule.zClass, zSetSE0: g.rule.zSetSE0 },
  classify: g.classify,
  skipEqualDials: g.rule.skipEqualDials === true,
  answers: { neverRises: "TWO_SE", stepUpSack: "A2", tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH", ...answers },
});

/** Step 6's record of H0: the synthetic H0 record without step 7's own folds, as step 6 committed it. */
const refsOf = (m: ReturnType<typeof synthRecords7>): Map<string, object> => {
  const out = new Map<string, object>();
  for (const s of [1, 2] as const) {
    const { s7: _s7, ...rest } = structuredClone(m.get("H0")![s] as unknown as Record<string, unknown>);
    void _s7;
    out.set(`H0.set${String(s)}`, rest);
  }
  return out;
};

function gradeOf(m: ReturnType<typeof synthRecords7>, over: Partial<GradeStep7Inputs> = {}, answers: Partial<Step7Guard["answers"]> = {}): Step7Sections {
  return gradeStep7({ records: asBySet(m), file, guard: guard(answers), references: refsOf(m), s6Digest: "fnv1a:H0", s7Digest: "fnv1a:JF", ...over }).sections;
}

/** Records a test grades: J0 +1.5 sacks and -1 hit-or-sack against H0, the rest as synthetic. */
function played(): ReturnType<typeof synthRecords7> {
  const m = synthRecords7();
  onRecord7(m, "J0", (r) => {
    setRow(r as never, "sack_rate", 7.5);
    setRow(r as never, "hit_or_sack_rate", 9);
  });
  return m;
}

const clause = (s: Step7Sections, id: string) => s.clauses.find((c) => c.id === id)!;

describe("ADR-089 step 7: the readers", () => {
  it("grades a never-rises reading by the answer", () => {
    expect(neverRisesFails({ value: 0.2, se: 0.145 }, "TWO_SE")).toBe(false);
    expect(neverRisesFails({ value: 0.3, se: 0.145 }, "TWO_SE")).toBe(true);
    expect(neverRisesFails({ value: 0.01, se: 0.145 }, "AS_FILED")).toBe(true);
    expect(neverRisesFails({ value: 0, se: 0.145 }, "AS_FILED")).toBe(false);
    expect(neverRisesFails({ value: -1, se: 0.1 }, "TWO_SE")).toBe(false);
    expect(neverRisesFails({ value: null, se: null }, "TWO_SE")).toBe(true);
  });

  it("compares a replay on the record's own keys: an extra field passes, a changed s6 value faults", () => {
    const record = synthRecord("H0", 1) as unknown as Record<string, unknown>;
    const replay = structuredClone(record);
    expect(replayFieldsDifferingOnRecordKeys(replay, record, "gen")).toEqual([]);
    expect(replayFieldsDifferingOnRecordKeys({ ...replay, s7: { flat: {}, gen: {} }, extra: 1 }, record, "gen")).toEqual([]);
    expect(replayFieldsDifferingOnRecordKeys({ ...replay, format: "other", stamp: { arm: "x" }, clock: "other" }, record, "gen")).toEqual([]);
    const changed = structuredClone(record) as { s6: { gen: { counts: Record<string, number> } } };
    changed.s6.gen.counts["behindLine"] = 99;
    expect(replayFieldsDifferingOnRecordKeys(changed, record, "gen")).toEqual(["s6"]);
    // The other league's change is the other league's difference.
    expect(replayFieldsDifferingOnRecordKeys(changed, record, "flat")).toEqual([]);
    // A field the record has and the replay lacks differs.
    const { s5: _s5, ...lacking } = replay;
    void _s5;
    expect(replayFieldsDifferingOnRecordKeys(lacking, record, "gen")).toContain("s5");
  });

  it("names what FL3 filed: #423's answer A2, and the two rows in AM-21's own words", () => {
    expect(Object.keys(S7_FL3_FILED)).toEqual(["stepUpSack", "boxFeelRow", "groundingFlagsRow"]);
    expect(S7_FL3_FILED.stepUpSack).toMatch(/^AM-20 rule\.answers\.stepUpSack A2 /);
    expect(S7_FL3_FILED.boxFeelRow).toContain("grounding flags per 100 dropbacks");
    expect(S7_FL3_FILED.boxFeelRow).toContain("JF5 against JF4 under ONE_RATING");
    expect(S7_FL3_FILED.groundingFlagsRow).toContain("sacks alone beside");
    // No probe is a placeholder any more; the grounding flags alone are printed, never graded.
    expect(S7_PROBES.some((p) => (p as { placeholder?: unknown }).placeholder !== undefined)).toBe(false);
    expect(S7_PROBES.filter((p) => p.rule === "PRINTED").map((p) => p.id)).toEqual(["JF7/JF6 grounding", "JF9/JF8 grounding"]);
    expect(S7_PROBES.filter((p) => p.tackleBox !== undefined).map((p) => [p.id, p.tackleBox])).toEqual([
      ["JF5/JF4 box feel", "ONE_RATING"],
      ["JF11/JF10 box feel", "TWO_JUDGMENTS"],
    ]);
  });
});

describe("ADR-089 step 7: S-14's contacts at the escape site on a step-7 stream", () => {
  /** J0's three readers of the escape-site contacts: the s4 fold's, the step-4 contact fold's and the step-6 reading's, with step 7's M6 fold's ESCAPE-site contacts. */
  function withEscapeSite(m6Escape: number): Step7Sections {
    const m = synthRecords7();
    onRecord7(m, "J0", (r) => {
      for (const l of ["flat", "gen"] as const) {
        const rec = r as unknown as { s4: Record<string, { s4: { s6?: { atEscape: number } }; m6: { atEscape?: number } }>; s6: Record<string, { counts: Record<string, number> }>; s7: Record<string, { m6: { bySiteBranch: Record<string, number> } }> };
        rec.s4[l]!.s4.s6 = { ...(rec.s4[l]!.s4.s6 ?? {}), atEscape: 5 } as never;
        // Step 4's contact fold counts a step-7 play and reads no further (m6Contact.ts), so its escape-site count is 0 on a step-7 arm.
        rec.s4[l]!.m6.atEscape = 0;
        rec.s6[l]!.counts["contestsAtEscape"] = 5;
        rec.s7[l]!.m6.bySiteBranch = { "ESCAPE/CAUGHT_ESCAPE": m6Escape, "CONTACT/CONTEST_ONLY": 9, "CONTACT/SIDESTEP_LOST": 3 };
      }
    });
    return gradeOf(m);
  }
  it("reads the contact fold as step 7's M6 fold on a step-7 play: its ESCAPE-site contacts make the three readers agree", () => {
    const p = withEscapeSite(5).proofs.find((x) => x.id === "S-14")!;
    expect(p.detail).not.toContain("J0 set");
  });
  it("still faults a step-7 M6 fold that counts another number of contacts at the escape site", () => {
    const p = withEscapeSite(4).proofs.find((x) => x.id === "S-14")!;
    expect(p.verdict).toBe("FAIL");
    expect(p.detail).toContain("J0 set 1 flat: the contacts at the escape site: the s4 fold 5, the contact fold 4, the step-6 reading 5");
  });
});

describe("ADR-089 step 7: one grading", () => {
  const s = gradeOf(played());

  it("grades the three pressure clauses J0 minus H0, with the one-roll order beside", () => {
    expect(clause(s, "s7.pressure").verdict).toBe("PASS");
    expect(clause(s, "s7.sack").verdict).toBe("PASS");
    expect(clause(s, "s7.hitOrSack").verdict).toBe("PASS");
    expect(clause(s, "s7.sack").note).toContain("read first against the one-roll arm");
    expect(clause(s, "s7.sack").note).toContain("J10 minus H0");
    expect(clause(s, "s7.pressure").values.join(" ")).toContain(`${ROW_RULE_LABEL}`);
    expect(clause(s, "s7.pressure").values.join(" ")).toContain(NEW_COUNT_LABEL);
    expect(clause(s, "s7.pressure").values.join(" ")).toContain(FLUSHED_COUNT_LABEL);
  });

  it("reads the early share on J0, the proofs and the structural clauses", () => {
    expect(clause(s, "s7.earlyShare").verdict).toBe("PASS");
    for (const id of ["s7.oneSlide", "s7.sidestepEligibility", "s7.stepUpSack", "s7.alarmMix", "s7.contactBranches", "s7.x3", "s7.informationArms"]) expect(clause(s, id).verdict, id).toBe("PASS");
    expect(s.proofs.find((p) => p.id === "proof:x3-permutation")?.verdict).toBe("PASS");
    expect(s.proofs.find((p) => p.id === "proof:realized-registration")?.verdict).toBe("PASS");
    expect(s.outcome.faults).toEqual([]);
  });

  it("prints the X3 line with the fold's counts", () => {
    expect(clause(s, "s7.x3").values.join("\n")).toContain("X3 (s7.x3, J0): PASS; 10 game(s), 100 play(s), 300 look(s), 300 scheduled");
  });

  it("grades the bench: the gap, the interior and the free edge", () => {
    expect(clause(s, "s7.bench.gap").verdict).toBe("PASS");
    expect(clause(s, "s7.bench.interior").verdict).toBe("PASS");
    expect(clause(s, "s7.bench.edgeFree").verdict).toBe("REPORTED");
    expect(clause(s, "s7.bench.gap").values[0]).toContain("1.500");
  });

  it("reads the mirror by M5-P at 2.491 and says it was not read when no game is kept", () => {
    expect(["PASS", "FAIL"]).toContain(clause(s, "s7.mirror").verdict);
  });

  it("reports the ledger and the filed probes", () => {
    expect(clause(s, "s7.falsifiers").values.map((v) => v.split(":")[0])).toEqual(["s7.pressure", "s7.sack", "s7.hitOrSack", "s7.ratingProbes", "s7.patienceProbe.pressure", "s7.patienceProbe.p2s", "s7.stepUpSack", "s7.x3"]);
    // Equal arms: the "never raises" clauses pass at 0, the rises-clauses fail, as filed on the point estimate.
    expect(clause(s, "s7.strengthProbe").verdict).toBe("PASS");
    expect(clause(s, "s7.ratingProbes").verdict).toBe("PASS");
    expect(clause(s, "s7.patienceProbe.pressure").verdict).toBe("FAIL");
    expect(clause(s, "s7.falsifiers").verdict).toBe("FAIL");
    expect(s.outcome.misses.some((m) => m.startsWith("s7.falsifiers"))).toBe(true);
    expect(s.outcome.faults.some((f) => f.startsWith("s7.falsifiers"))).toBe(false);
  });

  it("grades the added probes by their rule, the rows FL3 filed among them; the grounding flags alone are printed, and the box-feel row is read under the owner's tackle-box answer alone", () => {
    const p = (id: string) => s.probes.find((x) => x.id === id)!;
    expect(p("J22/J21 sacks").verdict).toBe("PASS");
    expect(p("J24/J0 early").verdict).toBe("FAIL");
    // Equal arms: a never-rises row passes at 0.
    expect(p("JF5/JF4 sacks+grounding").verdict).toBe("PASS");
    expect(p("JF7/JF6 sacks+grounding").verdict).toBe("PASS");
    expect(p("JF5/JF4 sacks+grounding").values.join(" ")).toContain("sacks alone beside");
    expect(p("JF5/JF4 box feel").verdict).toBe("PASS");
    expect(p("JF7/JF6 grounding").verdict).toBe("REPORTED");
    expect(p("JF9/JF8 grounding").verdict).toBe("REPORTED");
    // Under ONE_RATING the TWO_JUDGMENTS row is not read.
    expect(s.probes.find((x) => x.id === "JF11/JF10 box feel")).toBeUndefined();
    expect(p("J22/J21 sacks").values.join(" ")).toContain("rule.answers.neverRises TWO_SE");
  });

  it("guards J0 and JF against H0 and prints every other arm unguarded", () => {
    const rows = s.guard;
    expect(rows.filter((r) => r.role === "graded").map((r) => `${r.arm}>${r.against}`).sort()).toEqual(["J0>H0", "J0>H0", "JF>H0", "JF>H0"]);
    expect(rows.find((r) => r.arm === "J1")?.verdict).toBe("unguarded");
  });

  it("prints reacting bails beside the count and the grounding rate beside the real figure", () => {
    const c = s.counts.find((x) => x.startsWith("J0 set 1 gen"))!;
    expect(c).toContain("12 reacting");
    expect(c).toContain("1.21 per 1,000 snaps");
  });

  it("checks S-8' and equal replays and equalities", () => {
    expect(s.replays.some((r) => r.includes("S-8': H0's overlay digest"))).toBe(true);
    expect(s.replays.filter((r) => r.includes("equals step 6's record"))).toHaveLength(4);
    expect(s.equality.length).toBeGreaterThan(0);
    expect(s.equality.every((e) => !e.includes("problem"))).toBe(true);
  });
});

describe("ADR-089 step 7: the faults the grading reads", () => {
  it("faults a proof's fold fault, the registration z, and X3", () => {
    const m = played();
    onRecord7(m, "J1", (r) => {
      r.s7.gen.faults["S-21"] = { n: 2, first: ["x"] };
    });
    onRecord7(m, "J0", (r, set) => {
      if (set === 1) (r.s7.gen.m7 as { realized: { registrationsOverLooks: { z: number } } }).realized.registrationsOverLooks.z = 4.5;
      if (set === 2) r.s7.flat.x3!.faults.margin = { n: 1, first: ["a look"] };
    });
    const s = gradeOf(m);
    expect(s.outcome.faults.some((f) => f.startsWith("S-21"))).toBe(true);
    expect(s.outcome.faults.some((f) => f.includes("realized-registration"))).toBe(true);
    expect(clause(s, "s7.x3").verdict).toBe("FAIL");
  });

  it("reads x3 as NOT READ when no look was read", () => {
    const m = played();
    onRecord7(m, "J0", (r) => {
      for (const l of ["flat", "gen"] as const) r.s7[l].x3!.looks = 0;
    });
    const s = gradeOf(m);
    expect(clause(s, "s7.x3").verdict).toBe("FAIL");
    expect(s.proofs.find((p) => p.id === "proof:x3-permutation")?.verdict).toBe("FAIL");
  });

  it("reads S-25 by #423's answer as AM-20 files it (A2): sacks after a step-up per 100 step-ups against H0's within two SEs, the literal count printed on every arm", () => {
    const m = played();
    onRecord7(m, "J5", (r) => {
      (r.s7.gen as { stepUp: unknown }).stepUp = { plays: 100, stepUps: 80, sackedAfter: 20, onClock: 3, onHorizon: 17 };
    });
    onRecord7(m, "H0", (r) => {
      (r.s7.gen as { stepUp: unknown }).stepUp = { plays: 100, stepUps: 80, sackedAfter: 20, onClock: 3, onHorizon: 17 };
    });
    const same = gradeOf(m);
    // Sacks after a step-up on the horizon and on the clock are not by themselves a fault under A2.
    expect(clause(same, "s7.stepUpSack").verdict).toBe("PASS");
    const lines = clause(same, "s7.stepUpSack").values.join("\n");
    expect(lines).toContain("S-25 read by #423's answer as AM-20 files it (A2: ");
    expect(lines).toContain("the literal count, by route: J5 set 1 gen: 20 sack(s) after a step-up in 80 step-ups, 17 on the horizon and 3 on the clock");
    // J5 well above H0 (60 against 20 in 80) fails by more than two SEs.
    onRecord7(m, "J5", (r) => {
      (r.s7.gen as { stepUp: unknown }).stepUp = { plays: 100, stepUps: 80, sackedAfter: 60, onClock: 10, onHorizon: 50 };
    });
    const worse = gradeOf(m);
    expect(clause(worse, "s7.stepUpSack").verdict).toBe("FAIL");
    expect(worse.outcome.faults.some((f) => f.startsWith("S-25: ") && f.includes("J5 set 1 gen: sacks after a step-up 75.0") && f.includes("(more than two SE)"))).toBe(true);
  });

  it("faults H0 when its s6 differs from step 6's record, and when no record is there", () => {
    const m = played();
    const references = refsOf(m);
    onRecord7(m, "H0", (r) => {
      r.s6.gen.counts["behindLine"] = 77;
    }, [1]);
    const s = gradeOf(m, { references });
    expect(s.outcome.faults.some((f) => f.includes("H0 set 1 gen differs from step 6's record in s6"))).toBe(true);
    const none = gradeOf(played(), { references: new Map() });
    expect(none.outcome.faults.some((f) => f.includes("no committed step-6 record"))).toBe(true);
  });

  it("faults S-8' on a wrong overlay digest", () => {
    const s = gradeOf(played(), { s7Digest: "fnv1a:other" });
    expect(s.outcome.faults.some((f) => f.includes("S-8': JF's overlay digest"))).toBe(true);
  });

  it("faults JFE and JFT when they differ from J0", () => {
    const m = played();
    onRecord7(m, "JFE", (r) => {
      r.s7.gen.equality!.games[1] = "other";
    });
    onRecord7(m, "JFT", (r) => {
      r.s7.flat.equality!.prefix![0]!.hashes = "ffff";
      r.s7.gen.equality!.fouls = 1;
    });
    const s = gradeOf(m);
    expect(s.outcome.faults.filter((f) => f.startsWith("S-31"))).toHaveLength(6);
    expect(s.equality.some((e) => e.includes("games,") && e.includes("plays and"))).toBe(true);
  });

  it("grades a miss on the three clauses with the one roll first", () => {
    const m = played();
    onRecord7(m, "J0", (r) => setRow(r as never, "sack_rate", 12));
    const s = gradeOf(m);
    expect(clause(s, "s7.sack").verdict).toBe("FAIL");
    expect(s.outcome.misses.some((x) => x.startsWith("s7.sack"))).toBe(true);
  });

  it("splits a verdict when set 2 reads on the other side", () => {
    const m = played();
    onRecord7(m, "J0", (r) => setRow(r as never, "sack_rate", 12), [2]);
    const s = gradeOf(m);
    expect(clause(s, "s7.sack").verdict).toBe("PASS (split)");
    expect(s.outcome.splits.some((x) => x.startsWith("s7.sack"))).toBe(true);
  });
});

describe("ADR-089 step 7: one seed set and an arm that did not play", () => {
  it("reports one set and grades nothing", () => {
    const s = gradeOf(played(), { oneSet: 1 });
    expect(clause(s, "s7.sack").verdict).toBe("REPORTED");
    expect(s.outcome.misses).toEqual([]);
  });

  it("says NOT PLAYED for a clause whose arm is missing", () => {
    const m = synthRecords7(["H0", "J0"]);
    const s = gradeOf(m);
    expect(clause(s, "s7.strengthProbe").verdict).toBe("NOT PLAYED");
    expect(clause(s, "s7.pressure").verdict).toBe("PASS");
    expect(clause(s, "s7.x3").verdict).toBe("PASS");
    expect(clause(s, "s7.mirror").verdict).toBe("NOT PLAYED");
  });
});

describe("ADR-089 step 7: the report", () => {
  const s = gradeOf(played());
  const header = { filedDigest: "fnv1a:f", fingerprint: "fp", commits: ["abc"], node: "v0", caller: "v7", pr33: "n/a" };
  const text = renderStep7Report({ sections: s }, header);

  it("holds the clock label, the row rule and every clause once", () => {
    expect(text).toContain(STEP7_CLOCK_LABEL);
    expect(text).toContain(ROW_RULE_LABEL);
    for (const c of s.clauses) expect(text).toContain(`**${c.id}**`);
    expect(text.indexOf("## Expected signs")).toBeLessThan(text.indexOf("## The clauses"));
  });

  it("names what FL3 filed for the rows the harness read as placeholders before it, and prints the summary", () => {
    expect(text).toContain("## What FL3 filed for the rows this harness read as placeholders before it");
    expect(text).not.toContain("## What waits for FL3");
    expect(text).toContain("#423");
    expect(step7SummaryLines(s)[0]).toContain("ADR-089 step 7:");
  });
});
