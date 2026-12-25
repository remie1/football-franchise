/**
 * ADR-089 relocated step 5b, C8 and C10: the harness on constructed inputs (stand-in records; nothing is played on a
 * league corpus): the gate's words for each condition, the plan, the parser, the replay comparison, the faults, the
 * selection on fixtures (an L winner stops the run), the write refusals, the cache and the grade through a stand-in play.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { STEP5B_PASS1_IDS, STEP5B_PASS2_IDS, STEP5B_POINT_IDS } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { REAL, RELEASE_BINS } from "../src/pocket/selection.js";
import { STEP7_ARM_FORMAT, STEP7_CLOCK_LABEL, type Step7Record } from "../src/pocket/s7Grade.js";
import { parsePocketArgs, parseStep5bArgs, STEP5B_AFTER_OWNER_REFUSAL } from "../src/pocket/step0.js";
import { step3StampOf } from "../src/pocket/step3.js";
import { buildStep5bArms, closedStep5bWrites, gradeStep5bFirstPass, planStep5b, preflightStep5b, replayProblems, runStep5b, s7RecordProblemOf, smokeStep5b, step5bCacheDir, step5bGateRefusal, step5bGateState, step5bGateWaits, step5bPass2Refusal, STEP5B_AFTER_OWNER_REFUSAL as RE, STEP5B_DIRTY_REFUSAL, STEP5B_OWNER_GO, STEP5B_SMOKE_IDS, twinProblems, type Step5bGateState, type Step5bRecords } from "../src/pocket/step5b.js";
import { pointArmRefusal, POINT_GRID } from "../src/pocket/step5bArms.js";
import { step7RecipeOf, type PlayableArm } from "../src/pocket/step7.js";
import { STEP5B_RECORDS_FINAL } from "../src/pocket/step5.js";
import { RESELECT_VIEW_PIN, reselectFromFile } from "../src/pocket/reselectCommand.js";
import type { SeedSet } from "../src/pocket/corpus.js";
import type { Step1Env } from "../src/pocket/step1.js";
import { fileURLToPath } from "node:url";

const PKG = fileURLToPath(new URL("..", import.meta.url));
const FILED = join(PKG, FILED_PATH);
const AMEND = join(PKG, AMENDMENTS_PATH);
const ENV: Step1Env = { fingerprint: "fnv1a:5b5b5b5b", commit: "0000000", dirty: false, node: process.version };
const scratch = mkdtempSync(join(tmpdir(), "step5b-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/** The committed state: the engine's L lift is in this build (P25r), so the gate reads open. */
const OPEN: Step5bGateState = step5bGateState();
/** The state with the lift withdrawn, to keep the gate's condition (6) covered. */
const UNLIFTED: Step5bGateState = { ...step5bGateState(), lifted: false };

describe("the gate (C8): AM-22's words by their time; the engine's L lift is its last condition", () => {
  it("in this build waits for nothing: step 7's records, AM-22, the pin, both digests and the L lift all hold; withdrawing the lift waits for (6) alone", () => {
    expect(step5bGateWaits(step5bGateState())).toEqual([]);
    expect(step5bGateState().lifted).toBe(true);
    const waits = step5bGateWaits(UNLIFTED);
    expect(waits[0]).toMatch(/^\(6\) step 7's sight and feel on shape L lifted in the engine \(O1 option D\): STEP7_ON_L_BUILT is false\. STEP7_ON_L_BUILT = true in packages\/engine/);
    expect(step5bGateWaits(OPEN)).toEqual([]);
    expect(step5bGateRefusal(OPEN)).toBeUndefined();
    expect(step5bGateRefusal(UNLIFTED)).toMatch(/^ADR-089 step 5b: refused before anything plays \(the gate, plan §2\.2 C8\): it waits for \(6\)/);
  });

  it("no longer holds 5b by the owner's Wait of 2026-11-26 (the old s5bHeld refusal is gone)", () => {
    expect(step5bGateRefusal(OPEN) ?? "").not.toContain("held by the owner's word");
    expect(JSON.stringify(step5bGateWaits(UNLIFTED))).not.toContain("Wait");
  });

  it("holds the owner's tap of 2026-12-18T02:58:57Z, read by its time from AM-22", () => {
    expect(STEP5B_OWNER_GO).toMatchObject({ answeredAt: "2026-12-18T02:58:57Z", words: "Accept, start 5b" });
    expect(OPEN.go).toMatchObject({ ts: STEP5B_OWNER_GO.answeredAt, answeredAt: STEP5B_OWNER_GO.answeredAt, words: STEP5B_OWNER_GO.words });
  });

  const wait = (patch: Partial<Step5bGateState>): readonly string[] => step5bGateWaits({ ...OPEN, ...patch });
  it("(1) waits for step 7's records final, with no fault and no breach", () => {
    expect(wait({ s7Final: false })[0]).toMatch(/^\(1\) step 7's records are not final/);
    expect(wait({ s7Outcome: { faults: ["S-1"], breaches: [], misses: [...OPEN.s7Outcome!.misses] } })[0]).toMatch(/^\(1\) .*build fault \(S-1\); a build fault is fixed, never waived/);
    expect(wait({ s7Outcome: { faults: [], breaches: ["B"], misses: [...OPEN.s7Outcome!.misses] } })[0]).toMatch(/^\(1\) .*guard breach \(B\)/);
    expect(wait({ s7RecordProblem: "no records" })).toEqual(["(1) no records"]);
  });
  it("(2) waits for step 7's four misses word for word, and the tap's time and words", () => {
    expect(OPEN.s7Outcome!.misses).toHaveLength(4);
    const extra = wait({ s7Outcome: { faults: [], breaches: [], misses: [...OPEN.s7Outcome!.misses, "s7.new: gen set 1 9 against 1 to 2"] } });
    expect(extra).toEqual([`(2) step 7's graded miss "s7.new: gen set 1 9 against 1 to 2" recorded as known, word for word, in AM-22's rule.knownMisses (it is not there)`]);
    expect(wait({ go: { ...OPEN.go!, answeredAt: "2026-12-18T02:58:58Z" } }).join(" ")).toContain("is not the time of its ownersWord");
    expect(wait({ go: { ...OPEN.go!, ts: "2026-12-18T02:58:58Z", answeredAt: "2026-12-18T02:58:58Z" } }).join(" ")).toContain("the owner's tap of 2026-12-18T02:58:57Z: AM-22 files 2026-12-18T02:58:58Z");
    expect(wait({ go: { ...OPEN.go!, answeredAt: "yesterday" } }).join(" ")).toContain("not an ISO 8601 UTC time");
    expect(wait({ go: { ...OPEN.go!, words: "Go on" } }).join(" ")).toContain(`not "Accept, start 5b"`);
    expect(wait({ go: { ...OPEN.go!, knownMisses: "none" } }).join(" ")).toContain("is not a list of the record's words");
    const noGo = { ...OPEN } as { go?: unknown };
    delete noGo.go;
    expect(step5bGateWaits(noGo as Step5bGateState)[0]).toMatch(/^\(2\) the owner's tap of 2026-12-18T02:58:57Z and step 7's graded misses recorded as known, filed in AM-22/);
  });
  it("(3) waits for 5a's miss in AM-22's list", () => {
    expect(wait({ go: { ...OPEN.go!, s5aMiss: "s5a.other: flat 1 against 2" } }).join(" ")).toContain("(3) step 5a's miss recorded as known in AM-22's rule.knownMisses");
    expect(OPEN.go!.s5aMiss).toBe("s5a.cleanScramble: flat 12.96, gen 6.89 against 2 to 6");
  });
  it("(4) waits for 5b's view equal to STEP5B_AMENDMENTS_PIN", () => {
    expect(wait({ viewDigest: "fnv1a:00000000" })[0]).toMatch(/^\(4\) 5b's view of the amendments file as pinned: it digests to fnv1a:00000000, not STEP5B_AMENDMENTS_PIN fnv1a:d717bedb/);
    expect(wait({ viewPin: null })[0]).toMatch(/^\(4\) 5b's view .* pinned: STEP5B_AMENDMENTS_PIN is null/);
    expect(wait({ amendmentsProblem: "it does not load" })).toEqual(["(4) an amendments file that loads: it does not load"]);
  });
  it("(5) waits for POCKET_1_S6_DIGEST and POCKET_1_S7_DIGEST to hold", () => {
    expect(OPEN.digestsHold).toEqual({ s6: true, s7: true });
    expect(wait({ digestsHold: { s6: false, s7: true } })).toEqual(["(5) POCKET_1_S6_DIGEST holds: step 6's bundle no longer digests to it"]);
    expect(wait({ digestsHold: { s6: true, s7: false } })).toEqual(["(5) POCKET_1_S7_DIGEST holds: step 7's bundle no longer digests to it"]);
  });
  it("reads step 7's committed measures as a two-set grade, and refuses another step's", () => {
    expect(s7RecordProblemOf({ format: "adr-089-step6-measures/v1" })).toMatch(/not step 7's measures/);
    expect(s7RecordProblemOf({ format: "adr-089-step7-measures/v1", oneSet: 1 })).toMatch(/one seed set/);
    expect(s7RecordProblemOf({ format: "adr-089-step7-measures/v1", outcome: { faults: [] } })).toMatch(/malformed/);
  });
});

describe("the plan and the parser (C8, C10)", () => {
  it("pass 1 is N1 to N14 and JF on both seed sets: 30 arm-sets; a shard takes every n-th; --arms and --seed-set narrow it", () => {
    expect(STEP5B_PASS1_IDS).toEqual([...STEP5B_POINT_IDS, "JF"]);
    const all = planStep5b();
    expect(all.targets).toHaveLength(30);
    expect(all.complete).toEqual(all.targets);
    const shards = [1, 2, 3].map((index) => planStep5b({ shard: { index, count: 3 } }).mine);
    expect(shards.flat()).toHaveLength(30);
    expect(new Set(shards.flat().map((t) => `${t.id}.${String(t.seedSet)}`)).size).toBe(30);
    const some = planStep5b({ arms: ["N1", "JF"], seedSet: 1 });
    expect(some.targets.map((t) => `${t.id}.${String(t.seedSet)}`)).toEqual(["N1.1", "JF.1"]);
    expect(some.oneSet).toBe(1);
    expect(() => planStep5b({ arms: ["N1", "N1"] })).toThrow(/names an arm twice/);
    expect(() => planStep5b({ arms: ["F5"] })).toThrow(/F5 is not in 5b's pass 1/);
    expect(() => planStep5b({ shard: { index: 4, count: 3 } })).toThrow(RangeError);
  });
  it("pass 2's plan lists the guard's arms, both second gradings' replays and the W arms; it is refused by name until the winner is recorded", () => {
    expect(STEP5B_PASS2_IDS).toContain("F0");
    expect(STEP5B_PASS2_IDS).toContain("J2RW");
    expect(planStep5b({ pass: 2 }).targets).toHaveLength(STEP5B_PASS2_IDS.length * 2);
    expect(step5bPass2Refusal(false)).toMatch(/^ADR-089 step 5b: pass 2 is refused before anything plays: it is played at the selection commit/);
    expect(step5bPass2Refusal(true)).toBeUndefined();
  });
  it("parses the relocated 5b's flags", () => {
    expect(parsePocketArgs(["--step", "5b"], "/")).toEqual({ step: "5b" });
    expect(parsePocketArgs(["--step", "5b", "--pass", "1", "--shard", "2/3", "--arms", "N1,N9,JF", "--seed-set", "1", "--report", "r.md", "--out", "o.json", "--cache", "c"], "/")).toEqual({ step: "5b", pass: 1, shard: { index: 2, count: 3 }, arms: ["N1", "N9", "JF"], seedSet: 1, report: "/r.md", out: "/o.json", cache: "/c" });
    expect(parsePocketArgs(["--step", "5b", "--fresh-base", "F0", "--seed-set", "2", "--out", "f.json"], "/")).toEqual({ step: "5b", freshBase: "F0", seedSet: 2, out: "/f.json" });
    expect(parsePocketArgs(["--step", "5b", "--digests", "--out", "d.json"], "/")).toEqual({ step: "5b", digests: true, out: "/d.json" });
    expect(parsePocketArgs(["--step", "5b", "--reselect", "--from", "t.json", "--first-pass", "f.json"], "/")).toEqual({ step: "5b", reselect: true, from: "/t.json", firstPass: "/f.json" });
    expect(parseStep5bArgs(["--step", "5b", "--pass", "2", "--arms", "H0W,F0"], "/")).toEqual({ step: "5b", pass: 2, arms: ["H0W", "F0"] });
  });
  it("refuses what it does not take, each by name", () => {
    expect(() => parsePocketArgs(["--step", "5b", "--after-owner", "2026-12-18T02:58:57Z"], "/")).toThrow(STEP5B_AFTER_OWNER_REFUSAL);
    expect(RE).toBe(STEP5B_AFTER_OWNER_REFUSAL);
    expect(() => parsePocketArgs(["--step", "5b", "--arms", "F5"], "/")).toThrow(/^--arms: F5 is not an arm \(step 5b's pass 1: N1 to N14, JF\)/);
    expect(() => parsePocketArgs(["--step", "5b", "--arms", "N1", "--arms", "N2"], "/")).not.toThrow();
    expect(() => parsePocketArgs(["--step", "5b", "--arms", "N1,N1"], "/")).toThrow(/names an arm twice/);
    expect(() => parsePocketArgs(["--step", "5b", "--pass", "3"], "/")).toThrow(/--pass takes 1 or 2/);
    expect(() => parsePocketArgs(["--step", "5b", "--fresh-base", "F5", "--seed-set", "1", "--out", "x"], "/")).toThrow(/--fresh-base takes F0 or H0W/);
    expect(() => parsePocketArgs(["--step", "5b", "--fresh-base", "F0", "--out", "x"], "/")).toThrow(/--seed-set 1\|2/);
    expect(() => parsePocketArgs(["--step", "5b", "--fresh-base", "F0", "--seed-set", "1"], "/")).toThrow(/--out/);
    expect(() => parsePocketArgs(["--step", "5b", "--fresh-base", "F0", "--seed-set", "1", "--out", "x", "--shard", "1/2"], "/")).toThrow(/is one base's second fresh play/);
    expect(() => parsePocketArgs(["--step", "5b", "--digests"], "/")).toThrow(/--digests writes its folds to --out/);
    expect(() => parsePocketArgs(["--step", "5b", "--digests", "--out", "x", "--arms", "N1"], "/")).toThrow(/plays only the golden 50/);
    expect(() => parsePocketArgs(["--step", "5b", "--reselect", "--from", "x"], "/")).toThrow(/--first-pass/);
    expect(() => parsePocketArgs(["--step", "5b", "--reselect", "--first-pass", "x"], "/")).toThrow(/--from/);
    expect(() => parsePocketArgs(["--step", "5b", "--from", "x"], "/")).toThrow(/belong to --reselect/);
    expect(() => parsePocketArgs(["--step", "5b", "--fit", "F1"], "/")).toThrow(/belong to the distance pass/);
    expect(() => parsePocketArgs(["--step", "5b", "--shard", "4/3"], "/")).toThrow(/--shard takes i\/n/);
    expect(() => parsePocketArgs(["--step", "5b", "--step", "5b"], "/")).toThrow(/--step is given twice/);
  });
});

describe("the writes (C8): steps 1 to 7's records, the fit, the filing and the amendments are closed", () => {
  const refused = (args: { report?: string; out?: string }, o?: Parameters<typeof closedStep5bWrites>[3]): readonly string[] => closedStep5bWrites(args, PKG, PKG, o);
  it("refuses every closed step's records, the 5a fit, the filing and the amendments file, by --report or --out", () => {
    for (const r of ["reports/adr-089-step1.json", "reports/adr-089-step4.md", "reports/adr-089-step5a.json", "reports/adr-089-step5a.fit.json", "reports/adr-089-step6.json", "reports/adr-089-step7.md", "reports/adr-089-step7.json", FILED_PATH, AMENDMENTS_PATH]) {
      expect(refused({ out: r }), r).toEqual([`--out ${r}`]);
      expect(refused({ report: r }), r).toEqual([`--report ${r}`]);
    }
  });
  it("refuses 5b's own records once final, as they are, and the first pass's file once it is", () => {
    expect(STEP5B_RECORDS_FINAL).toBe(true);
    expect(refused({ out: "reports/adr-089-step5b.json" })).toEqual(["--out reports/adr-089-step5b.json"]);
    // Step 6's closed writes, which this chains through, read the flag itself, so the seam does not reopen them.
    expect(refused({ out: "reports/adr-089-step5b.json" }, { final: false })).toEqual(["--out reports/adr-089-step5b.json"]);
    expect(refused({ report: "reports/adr-089-step5b.md" })).toEqual(["--report reports/adr-089-step5b.md"]);
    expect(refused({ report: "reports/adr-089-step5b.first-pass.json" }, { firstPassFinal: true })).toEqual(["--report reports/adr-089-step5b.first-pass.json"]);
    expect(refused({ out: join(scratch, "x.json") })).toEqual([]);
  });
});

describe("the grade on stand-in records: the replay comparison, the faults and the selection", () => {
  it("compares on the reference's own keys: an extra field passes, a changed value faults, the stamp and the report text are left out", () => {
    const ref = { stamp: { a: 1 }, report: "r", s5: { gen: 1 }, s7: { m: [1, 2] } };
    expect(replayProblems({ ...ref, stamp: { a: 2 }, report: "q", s5b: { newCount: {} } }, ref)).toEqual([]);
    expect(replayProblems({ ...ref, s7: { m: [1, 3] } }, ref)).toEqual(["s7"]);
    expect(replayProblems({ stamp: {}, s5: { gen: 1 } }, ref)).toContain("s7");
    expect(twinProblems({ ...ref, s5b: 1 }, ref)).toEqual(["s5b"]);
    expect(twinProblems({ ...ref, stamp: { a: 9 } }, ref)).toEqual([]);
  });

  const RATES = REAL.pressuredRaw;
  const bins = (skew: number, attempts = 1000): { events: number; attempts: number }[] =>
    RELEASE_BINS.map((_, i) => ({ attempts, events: Math.round((attempts * Math.min(99, Math.max(1, RATES[i]! * (1 + skew * (i - 3) / 3)))) / 100) }));
  const curveOf = (b: readonly { events: number; attempts: number }[]): Record<string, { attempts: number; pressured: number }> => Object.fromEntries(RELEASE_BINS.map((bin, i) => [bin, { attempts: b[i]!.attempts, pressured: b[i]!.events }]));
  const newOf = (b: readonly { events: number; attempts: number }[]): Record<string, { attempts: number; pressured: number }> => curveOf(b);
  const hitCurve = (): Record<string, { aimed: number; hit: number }> => Object.fromEntries(RELEASE_BINS.map((bin, i) => [bin, { aimed: 900, hit: Math.round((900 * REAL.hitRaw[i]!) / 100) }]));
  /** A stand-in step-7 record whose new-count curve has `skew`, and whose physical curve is the same shape. */
  const record = (id: string, seedSet: SeedSet, skew: number, extra: Record<string, unknown> = {}): Step7Record => {
    const b = bins(skew);
    const league = { curve: curveOf(b) };
    const nc = { newCount: { flat: newOf(b), gen: newOf(b) } };
    return {
      format: STEP7_ARM_FORMAT,
      stamp: { arm: id, seedSet, overlayDigest: "fnv1a:d2ad1a66", commit: "x" },
      clock: STEP7_CLOCK_LABEL,
      s4: { flat: { s4: { curve: hitCurve() } }, gen: { s4: { curve: hitCurve() } } },
      s5: { flat: league, gen: league },
      s5b: nc,
      s7: { flat: { m7: { frontSide: { EARLY: 0.9, n: 100 } }, m4: {} }, gen: { m7: { frontSide: { EARLY: 0.9, n: 100 } }, m4: {} } },
      ...extra,
    } as unknown as Step7Record;
  };
  /** The 14 points on both sets, point `win` (an id) closest to the real curve, plus JF equal to N5. */
  const grid = (win: string, jfOverride?: Partial<Record<string, unknown>>): Step5bRecords => {
    const m = new Map<string, Partial<Record<SeedSet, Step7Record>>>();
    STEP5B_POINT_IDS.forEach((id, i) => {
      const d = Math.abs(i - STEP5B_POINT_IDS.indexOf(win as never));
      m.set(id, { 1: record(id, 1, 0.12 * d), 2: record(id, 2, 0.12 * d) });
    });
    const n5 = m.get("N5")!;
    m.set("JF", { 1: { ...n5[1]!, stamp: { ...n5[1]!.stamp, arm: "JF" }, ...(jfOverride ?? {}) } as Step7Record, 2: { ...n5[2]!, stamp: { ...n5[2]!.stamp, arm: "JF" } } as Step7Record });
    return m;
  };

  it("selects by the new count with gen set 1 deciding: an S point wins, the physical curve and J0's are printed beside, and the run goes on", () => {
    const g = gradeStep5bFirstPass({ records: grid("N7") });
    expect(g.faults).toEqual([]);
    expect(g.selection?.winner).toBe("S:theta=13");
    expect(g.selection?.stop).toBeUndefined();
    expect(g.selection?.winnerShape).toBe("S");
    expect(g.physicalSelection?.winner).toBe("S:theta=13");
    expect(g.lines.join("\n")).toContain("gen, the new count: winner S:theta=13");
    expect(g.lines.join("\n")).toContain("beside, the physical count on the same plays (decides nothing)");
    expect(g.rows).toHaveLength(14);
    expect(g.rows[6]!.earlyShare).toMatchObject({ "gen.set1": 0.9 });
  });

  it("stops after the first pass when a shape-L point wins, and labels each L point's clauses read by design (no R8 false-alarm row: the ruling of 2026-12-18T12:40:33Z)", () => {
    const records = new Map(grid("N12"));
    const r = records.get("N12")!;
    records.set("N12", { 1: record("N12", 1, 0, { s7: { flat: { m4: {}, m7: null }, gen: { m4: {}, m7: null } } }), 2: r[2]! });
    const g = gradeStep5bFirstPass({ records });
    expect(g.selection?.winner).toBe("L:R=6");
    expect(g.selection?.stop).toBe("a shape-L point wins");
    const text = g.lines.join("\n");
    expect(text).not.toContain("R8 PUSH registrations");
    expect(text).toContain("read differently on L by design (not misses): s7.pressure; s7.sack; s7.hitOrSack");
    expect(g.rows.find((x) => x.id === "N12")?.byDesign).toContain("s7.pressure");
    expect(g.rows.find((x) => x.id === "N5")?.byDesign).toBeUndefined();
  });

  it("faults when N5 differs from JF re-played, their overlay digests differ, or JF's replay differs from its step-7 record", () => {
    expect(gradeStep5bFirstPass({ records: grid("N5"), step7: new Map() }).faults).toEqual([]);
    const differs = gradeStep5bFirstPass({ records: grid("N5", { s7: { flat: { m4: {} }, gen: { m4: {} } } }) });
    expect(differs.faults.join("\n")).toContain("S5b-2: N5 set 1 differs from JF re-played in s7");
    const m = new Map(grid("N5"));
    const jf = m.get("JF")!;
    m.set("JF", { 1: { ...jf[1]!, stamp: { ...jf[1]!.stamp, overlayDigest: "fnv1a:11111111" } } as Step7Record, 2: jf[2]! });
    expect(gradeStep5bFirstPass({ records: m }).faults.join("\n")).toContain("S5b-4: N5's overlay digest fnv1a:d2ad1a66 is not JF's fnv1a:11111111");
    const ref = JSON.parse(JSON.stringify(m.get("JF")![2]!)) as Record<string, unknown>;
    const same = gradeStep5bFirstPass({ records: grid("N5"), step7: new Map([["JF.set2", ref]]) });
    expect(same.faults).toEqual([]);
    expect(same.lines.join("\n")).toContain("JF set 2 re-played equals its step-7 record on that record's own keys");
    const changed = gradeStep5bFirstPass({ records: grid("N5"), step7: new Map([["JF.set2", { ...ref, s6: { changed: true } }]]) });
    expect(changed.faults.join("\n")).toContain("S5b-3: JF re-played set 2 differs from its step-7 record in s6");
  });

  it("faults when a bin's new-count attempts differ from the physical curve's, and when a record carries no new-count curve", () => {
    const m = new Map(grid("N5"));
    const r = m.get("N3")!;
    const bad = record("N3", 1, 0.2);
    (bad as unknown as { s5b: { newCount: { gen: Record<string, { attempts: number }> } } }).s5b.newCount.gen["2.0-2.5"]!.attempts += 1;
    m.set("N3", { 1: bad, 2: r[2]! });
    const g = gradeStep5bFirstPass({ records: m });
    expect(g.faults.join("\n")).toContain("S5b-1: N3 set 1 gen: the new count's attempts differ from the physical curve's in 2.0-2.5: new 1001, physical 1000");
    const none = new Map(grid("N5"));
    const n1 = none.get("N1")!;
    const { s5b: _s5b, ...rest } = n1[1]! as unknown as Record<string, unknown>;
    void _s5b;
    none.set("N1", { 1: rest as unknown as Step7Record, 2: n1[2]! });
    expect(gradeStep5bFirstPass({ records: none }).faults.join("\n")).toContain("S5b-1: N1 set 1 flat carries no new-count curve (s5b.newCount)");
  });

  it("waits on the selection until every point is on both sets, and grades one set alone without selecting", () => {
    const m = new Map(grid("N5"));
    m.delete("N14");
    const g = gradeStep5bFirstPass({ records: m });
    expect(g.selection).toBeUndefined();
    expect(g.waits.join(" ")).toContain("the selection waits until N1 to N14 are played on both seed sets");
    expect(gradeStep5bFirstPass({ records: grid("N5"), oneSet: 1 }).selection).toBeUndefined();
  });
});

describe("the first pass through a stand-in play: the cache, the refusals and the grade", () => {
  const pre = preflightStep5b(FILED, AMEND);
  const built = buildStep5bArms(pre, { lift: true });
  const fakePlay = (id: string, seedSet: SeedSet, env: Step1Env, o: { arm: PlayableArm; amendments: string }): Step7Record => {
    const arm = o.arm;
    return {
      format: STEP7_ARM_FORMAT,
      stamp: step3StampOf(id as never, seedSet, env, o.amendments, { flatFirst: null, genThroughWeek: null }, arm as never),
      clock: STEP7_CLOCK_LABEL,
      step7: step7RecipeOf(arm as never),
      s4: { flat: { s4: { curve: Object.fromEntries(RELEASE_BINS.map((b, i) => [b, { aimed: 900, hit: Math.round((900 * REAL.hitRaw[i]!) / 100) }])) } }, gen: { s4: { curve: Object.fromEntries(RELEASE_BINS.map((b, i) => [b, { aimed: 900, hit: Math.round((900 * REAL.hitRaw[i]!) / 100) }])) } } },
      s5: Object.fromEntries((["flat", "gen"] as const).map((l) => [l, { curve: Object.fromEntries(RELEASE_BINS.map((b, i) => [b, { attempts: 1000, pressured: Math.round(10 * REAL.pressuredRaw[i]!) }])) }])),
      s5b: { newCount: Object.fromEntries((["flat", "gen"] as const).map((l) => [l, Object.fromEntries(RELEASE_BINS.map((b, i) => [b, { attempts: 1000, pressured: Math.round(10 * REAL.pressuredRaw[i]!), a: 0, b: 0, c: 0, bailOnly: 0, physical: 0 }]))])) },
      s6: {},
      s7: { flat: { m4: {}, m7: null }, gen: { m4: {}, m7: null } },
    } as unknown as Step7Record;
  };

  it("builds the 14 points and JF by default (the lift is in), and leaves the L points out, with the engine's words, when the seam withdraws it", () => {
    expect([...built.points.keys()]).toEqual([...STEP5B_POINT_IDS]);
    expect(built.refused.size).toBe(0);
    const d = buildStep5bArms(pre, { allowRefused: true });
    expect([...d.points.keys()]).toEqual([...STEP5B_POINT_IDS]);
    expect(d.refused.size).toBe(0);
    const s = buildStep5bArms(pre, { allowRefused: true, lift: false });
    expect([...s.points.keys()]).toEqual(STEP5B_POINT_IDS.slice(0, 9));
    expect([...s.refused.keys()]).toEqual(STEP5B_POINT_IDS.slice(9));
    expect(s.refused.get("N10")).toBe(pointArmRefusal("N10", false));
    expect(() => buildStep5bArms(pre, { lift: false })).toThrow(/^ADR-089 step 5b: N10 \(shape L, R 4\) is refused before it is built: the sight block \(pocket\.sight\) on shape L \(passRush\.repClock\)/);
  });

  it("refuses by the gate first (with the L lift withdrawn), and plays nothing", () => {
    const parent = join(scratch, "gated");
    expect(() => runStep5b({ cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, gate: UNLIFTED, built, play: fakePlay as never })).toThrow(/it waits for \(6\) step 7's sight and feel on shape L lifted/);
    expect(existsSync(parent)).toBe(false);
  });

  it("refuses --pass 2, a dirty tree and a shortened corpus by name before anything plays", () => {
    const parent = join(scratch, "refusals");
    const base = { cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, gate: OPEN, built, play: fakePlay as never };
    expect(() => runStep5b({ ...base, pass: 2 })).toThrow(step5bPass2Refusal(false)!);
    expect(() => runStep5b({ ...base, env: { ...ENV, dirty: true } })).toThrow(STEP5B_DIRTY_REFUSAL);
    expect(() => step5bCacheDir(parent, { ...ENV, dirty: true })).toThrow(STEP5B_DIRTY_REFUSAL);
    expect(() => runStep5b({ ...base, corpus: { flatFirst: 1, genThroughWeek: 1 } } as never)).toThrow(/the full corpus only/);
    expect(existsSync(parent)).toBe(false);
  });

  it("plays a shard, caches it, reads it back on a re-run, then grades once every target is in and writes the files", () => {
    const parent = join(scratch, "run");
    const played: string[] = [];
    const play = (id: string, s: SeedSet, env: Step1Env, o: never): Step7Record => {
      played.push(`${id}.${String(s)}`);
      return fakePlay(id, s, env, o);
    };
    const base = { cacheParent: parent, filedPath: FILED, amendmentsPath: AMEND, env: ENV, gate: OPEN, built, play: play as never, step7: new Map<string, object>() };
    const a = runStep5b({ ...base, shard: { index: 1, count: 2 } });
    expect(a.graded).toBe(false);
    expect(a.played).toHaveLength(15);
    expect(a.remaining).toHaveLength(15);
    const again = runStep5b({ ...base, shard: { index: 1, count: 2 } });
    expect(again.played).toEqual([]);
    expect(again.cached).toHaveLength(15);
    const report = join(scratch, "first.md");
    const out = join(scratch, "first.json");
    const b = runStep5b({ ...base, shard: { index: 2, count: 2 }, report, out });
    expect(b.graded).toBe(true);
    expect(played).toHaveLength(30);
    expect(b.grade!.faults).toEqual([]);
    // Every point has the real curve exactly, so the minimum is the first scorable point (ties go to the earlier one).
    expect(b.grade!.selection?.winner).toBe("S:theta=7");
    expect(readFileSync(report, "utf8")).toContain("# ADR-089 relocated step 5b: the first pass");
    const first = JSON.parse(readFileSync(out, "utf8")) as { format: string; bins: Record<string, unknown>; selection: { count: string; recorded: { winner: string } } };
    expect(first.format).toBe("adr-089-step5b-first-pass/v1");
    expect(first.selection.count).toBe("new");
    expect(Object.keys(first.bins)).toHaveLength(30);
    expect(first.selection.recorded.winner).toBe("S:theta=7");
    // The twin tool recomputes the first pass's own file (the selection's record round-trips through R-9).
    expect(reselectFromFile(out, FILED, AMEND, RESELECT_VIEW_PIN, out)[0]).toMatch(/agrees with the record/);
  });
});

describe("the smoke (C10): three arms on a shortened corpus, nothing graded, N10's refusal shown", () => {
  it("plays N1, N9 and JF through the play given, returns their bins and shows N10's refusal's words", () => {
    const pre = preflightStep5b(FILED, AMEND);
    const built = buildStep5bArms(pre, { allowRefused: true });
    const seen: { id: string; corpus: unknown }[] = [];
    const play = (id: string, _s: SeedSet, _env: Step1Env, o: { corpus?: unknown }): Step7Record => {
      seen.push({ id, corpus: o.corpus });
      const curve = Object.fromEntries(RELEASE_BINS.map((b) => [b, { attempts: 10, pressured: 3 }]));
      return { s4: { gen: { s4: { curve: {} } }, flat: { s4: { curve: {} } } }, s5: { gen: { curve }, flat: { curve } }, s5b: { newCount: { gen: Object.fromEntries(RELEASE_BINS.map((b) => [b, { attempts: 10, pressured: 4 }])), flat: {} } } } as unknown as Step7Record;
    };
    const r = smokeStep5b({ filedPath: FILED, amendmentsPath: AMEND, env: ENV, built, play });
    expect(STEP5B_SMOKE_IDS).toEqual(["N1", "N9", "JF"]);
    expect(seen.map((s) => s.id)).toEqual(["N1", "N9", "JF"]);
    expect(seen[0]!.corpus).toEqual({ flatFirst: 1, genThroughWeek: 2 });
    expect(r.played.map((p) => [p.id, p.newCountAttempts, p.physicalAttempts])).toEqual([["N1", 70, 70], ["N9", 70, 70], ["JF", 70, 70]]);
    expect(r.n10Refusal, "the lift is in: N10 has no refusal").toBeUndefined();
    expect(pointArmRefusal("N10", false)).toMatch(/^N10 \(shape L, R 4\) is refused before it is built: the sight block \(pocket\.sight\) on shape L/);
    expect(POINT_GRID.N10).toMatchObject({ shape: "L", R: 4 });
  });
});
