/**
 * ADR-089 THE SECOND GRADING AT T6, THE GRADE AND R32'S RECORDS (`src/pocket/step5bSecondGrade.ts`): the twin ids, each
 * verdict beside its step's own (R33), the refusals (a record already there, a missing arm-set or fresh base, a dirty tree,
 * a short corpus in the package), G1 as the lane's arm on a covered miss, and the committed references.
 *
 * THE DRY RUN (not in the suite, since it plays about 100 short arm-sets): every arm on one flat game and the generated
 * league's week 1, in a folder outside the package, then the grade, which renders all six files.
 *   PASS2_DRY_DIR=/tmp/dry PASS2_DRY_SHARD=1/4 npx vitest run test/pocketStep5bSecondGrade.test.ts -t "dry run"   (and 2/4 to 4/4)
 *   PASS2_DRY_DIR=/tmp/dry npx vitest run test/pocketStep5bSecondGrade.test.ts -t "dry run"
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { STEP5B_PASS2_IDS } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { armFileOf, jsonText, writeAtomic } from "../src/pocket/step1.js";
import { preflightStep5b } from "../src/pocket/step5b.js";
import { buildPass2Arms, PASS2_DIRTY_REFUSAL, PASS2_IDS, PASS2_SHORT_CORPUS_REFUSAL, pass2FreshFileOf, pass2PathOf, pass2SideOf, planPass2, playPass2Fresh, runPass2 } from "../src/pocket/step5bPass2.js";
import { compareVerdicts, loadSecondReferences, NEW_MISS, pass2GradeCommand, runSecondGrade, secondFaults, secondRecordFiles, STEP6_TWINS, STEP7_TWINS, type Pass2Records, type SecondReferences } from "../src/pocket/step5bSecondGrade.js";

const PKG = join(import.meta.dirname, "..");
const PATHS = { filedPath: join(PKG, FILED_PATH), amendmentsPath: join(PKG, AMENDMENTS_PATH) };
const ENV = { fingerprint: "test", commit: "test", dirty: false, node: "v0" };
const SHORT = { flatFirst: 1, genThroughWeek: 1 };
const tmp = mkdtempSync(join(tmpdir(), "adr089-second-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("the second grade's readings", () => {
  it("reads every winner-side arm of the second pass by a step's twin id", () => {
    const winners = STEP5B_PASS2_IDS.filter((id) => pass2SideOf(id) === "winner");
    const read = new Set([...Object.values(STEP6_TWINS), ...Object.values(STEP7_TWINS)]);
    expect(winners.filter((id) => !read.has(id))).toEqual([]);
    expect([STEP6_TWINS["F5"], STEP6_TWINS["H0"], STEP7_TWINS["H0"], STEP7_TWINS["J2"], STEP7_TWINS["J2RW"], STEP7_TWINS["JF9"]]).toEqual(["F0", "H0W", "H0W", "J2W", "J2RW", "JF9W"]);
    for (const id of read) expect(PASS2_IDS).toContain(id);
  });

  it("puts each verdict beside its step's own: PASS to FAIL goes to the owner, the rest is told", () => {
    const old = [
      { id: "a", verdict: "PASS" as const },
      { id: "b", verdict: "FAIL" as const },
      { id: "c", verdict: "PASS (split)" as const },
      { id: "d", verdict: "PASS" as const },
      { id: "e", verdict: "REPORTED" as const },
    ];
    const out = compareVerdicts(old, [
      { id: "a", verdict: "FAIL (split)" },
      { id: "b", verdict: "PASS" },
      { id: "c", verdict: "PASS" },
      { id: "d", verdict: "NOT PLAYED" },
      { id: "e", verdict: "REPORTED" },
      { id: "f", verdict: "PASS" },
    ]);
    expect(out.map((r) => r.flags)).toEqual([[NEW_MISS, "a split comes"], ["FAIL to PASS"], ["a split goes"], ["not re-graded: its arms are not re-played at the second grading"], [], []]);
    expect(out[5]!.committed).toBe("not in the record");
  });

  it("finds the committed verdicts, records and the tune round", () => {
    const refs = loadSecondReferences();
    for (const k of ["D1.set1", "D1.set2"]) expect(refs.step4.has(k)).toBe(true);
    for (const k of ["F5.set1", "H0.set2"]) expect(refs.step6.has(k)).toBe(true);
    for (const k of ["J0.set1", "JF.set2"]) expect(refs.step7.has(k)).toBe(true);
    expect(refs.step6Rows.find((r) => r.id === "s6.pursuerProbe")?.verdict).toBe("PASS");
    expect(refs.step7Rows.find((r) => r.id === "s7.probe J22/J21 sacks")?.verdict).toBe("FAIL");
    expect(refs.tune.pick.winner).toBe("T6");
  });

  it("G1 is the lane's arm when a covered row misses, played by name and not by default", () => {
    expect(planPass2().complete.map((t) => t.id)).not.toContain("G1");
    expect(planPass2({ arms: ["G1"] }).mine).toEqual([{ id: "G1", seedSet: 1 }, { id: "G1", seedSet: 2 }]);
    expect([pass2SideOf("G1"), pass2PathOf("G1")]).toEqual(["winner", "step6"]);
    const pre = preflightStep5b(PATHS.filedPath, PATHS.amendmentsPath);
    const arms = buildPass2Arms(pre, ["F0", "G1"]);
    const digest = (id: string): string | undefined => (arms.get(id)!.arm as { overlayDigest?: string }).overlayDigest;
    expect(arms.get("G1")!.foldId).toBe("F5");
    expect(digest("G1")).not.toBe(digest("F0"));
  });
});

describe("the interim replays read one league at a time (AM-25)", () => {
  // A report row's note names both leagues in one string; D1's on the generated league's seed set 2 is re-played (AM-12).
  const note = (flat: string, gen: string): object => ({ report: { rows: [{ note: `flat ${flat}; gen ${gen}` }] } });
  const RECORD = note("WON_REP 26.64%", "WON_REP 3.92%");
  const d1Lines = (replay: (s: number) => object) => {
    const records = new Map([["D1", { 1: replay(1), 2: replay(2) }]]) as unknown as Pass2Records;
    const refs = { step4: new Map([["D1.set1", RECORD], ["D1.set2", RECORD]]), step6: new Map(), step7: new Map(), tune: { rows: [], pick: { winner: "T6", order: [] } } } as unknown as SecondReferences;
    const got = secondFaults(records, {}, refs, (l, s) => (l === "gen" && s === 2 ? { arm: "D1", league: l, seedSet: s, record: "I.13", how: "printed" } : undefined));
    const d1 = (xs: readonly string[]) => xs.filter((x) => x.startsWith("D1 "));
    return { faults: d1(got.faults), lines: d1(got.lines) };
  };

  it("does not fault flat for a note whose gen half moved, and prints D1's gen set 2 without a fault", () => {
    const got = d1Lines((s) => (s === 2 ? note("WON_REP 26.64%", "WON_REP 3.94%") : RECORD));
    expect(got.faults).toEqual([]);
    expect(got.lines.find((x) => x.startsWith("D1 set 2 flat"))).toContain("equal");
    expect(got.lines.find((x) => x.startsWith("D1 set 2 gen"))).toContain("re-played (I.13: printed); it moved in report");
  });

  it("faults flat for a note whose flat half moved, and gen off the exception's seed set", () => {
    expect(d1Lines((s) => (s === 2 ? note("WON_REP 26.65%", "WON_REP 3.92%") : RECORD)).faults).toEqual(["D1 set 2 flat against step 4's record, on its own keys: differs in report"]);
    expect(d1Lines((s) => (s === 1 ? note("WON_REP 26.64%", "WON_REP 3.94%") : RECORD)).faults).toEqual(["D1 set 1 gen against step 4's record, on its own keys: differs in report"]);
  });

  it("does not read a field the replay has and the record lacks", () => {
    expect(d1Lines(() => ({ ...RECORD, extra: 1 })).faults).toEqual([]);
  });
});

describe("the second grade's refusals", () => {
  const out = (name: string): { report: string; out: string } => ({ report: join(tmp, name, "adr-089-step5b.md"), out: join(tmp, name, "adr-089-step5b.json") });
  const run = { ...PATHS, cacheParent: join(tmp, "cache"), env: ENV };

  it("names the at-winner pairs beside the two asked", () => {
    const f = secondRecordFiles("/a/r.md", "/b/o.json");
    expect([f.report6, f.out6, f.report7, f.out7]).toEqual(["/a/adr-089-step6-at-winner.md", "/b/adr-089-step6-at-winner.json", "/a/adr-089-step7-at-winner.md", "/b/adr-089-step7-at-winner.json"]);
  });

  it("takes --report and --out together and no shard, and parses as the command line does", () => {
    expect(parsePocketArgs(["--step", "5b", "--pass", "2", "--report", "r.md", "--out", "o.json"], "/")).toEqual({ step: "5b", pass: 2, report: "/r.md", out: "/o.json" });
    expect(() => pass2GradeCommand({ step: "5b", pass: 2, out: "/x.json" }, () => undefined)).toThrow(/both --report and --out/);
    expect(() => pass2GradeCommand({ step: "5b", pass: 2, out: "/x.json", report: "/x.md", shard: { index: 1, count: 2 } }, () => undefined)).toThrow(/no --shard/);
  });

  it("refuses a record already there, a dirty tree, a short corpus in the package, and a cache with arms or bases missing", () => {
    mkdirSync(join(tmp, "there"), { recursive: true });
    writeFileSync(join(tmp, "there", "adr-089-step7-at-winner.json"), "{}");
    expect(() => runSecondGrade({ ...run, ...out("there") })).toThrow(/adr-089-step7-at-winner\.json is there already/);
    expect(() => runSecondGrade({ ...run, ...out("dirty"), env: { ...ENV, dirty: true } })).toThrow(PASS2_DIRTY_REFUSAL);
    expect(() => runSecondGrade({ ...run, cacheParent: join(PKG, "data-cache", "x"), ...out("pkg"), testCorpus: SHORT })).toThrow(PASS2_SHORT_CORPUS_REFUSAL);
    const gate = { testCorpus: SHORT };
    let message = "";
    try {
      runSecondGrade({ ...run, ...gate, ...out("empty") });
    } catch (e) {
      message = e instanceof Error ? e.message : String(e);
    }
    expect(message).toContain("108 arm-set(s) are not cached");
    expect(message).toContain("pnpm --filter @ff/calibration pocket -- --step 5b --pass 2 --arms T3,");
    expect(message).toContain("--fresh-base F0 --seed-set 1 --out ");
    expect(message).toContain("--fresh-base H0W --seed-set 2 --out ");
    expect(existsSync(join(tmp, "empty"))).toBe(false);
  });
});

const DRY = process.env["PASS2_DRY_DIR"];
const SHARD = process.env["PASS2_DRY_SHARD"]?.split("/").map(Number);

describe.skipIf(DRY === undefined)("dry run", () => {
  const cacheParent = join(DRY ?? tmp, "cache");

  it.skipIf(SHARD === undefined)("dry run: plays one shard of the short corpus", () => {
    runPass2({ ...PATHS, cacheParent, env: ENV, shard: { index: SHARD![0]!, count: SHARD![1]! }, testCorpus: SHORT });
  }, 3_600_000);

  it.skipIf(SHARD !== undefined)("dry run: the fresh bases, then the grade renders all six files", () => {
    const dir = join(cacheParent, ENV.fingerprint);
    expect(existsSync(armFileOf(dir, "F0" as never, 2))).toBe(true);
    for (const id of ["F0", "H0W"] as const) {
      for (const s of [1, 2] as const) {
        const file = pass2FreshFileOf(dir, id, s);
        if (!existsSync(file)) writeAtomic(file, jsonText(playPass2Fresh({ ...PATHS, env: ENV, id, seedSet: s, testCorpus: SHORT })));
      }
    }
    const report = join(DRY!, "records", "adr-089-step5b.md");
    const r = runSecondGrade({ ...PATHS, cacheParent, env: ENV, report, out: join(DRY!, "records", "adr-089-step5b.json"), testCorpus: SHORT, log: (l) => process.stdout.write(`${l}\n`) });
    expect(r.wrote).toHaveLength(6);
    for (const f of r.wrote) expect(readFileSync(f, "utf8").length).toBeGreaterThan(200);
    expect(readFileSync(report, "utf8")).toContain("DRY RUN");
    process.stdout.write(`faults on the short corpus (expected: the replays and the twin): ${String(r.grade.faults.faults.length)}\n${r.grade.faults.faults.slice(0, 8).join("\n")}\n`);
    process.stdout.write(`structural: ${[...r.grade.step6.grade.sections.outcome.faults, ...r.grade.step7.grade.sections.outcome.faults].join(" | ")}\n`);
  }, 3_600_000);
});
