/**
 * ADR-089 THE SECOND GRADING AT T6, THE SECOND PASS'S LANE (`src/pocket/step5bPass2.ts`; M.12, AM-19, AM-25): the arms
 * and their paths, the shard plan, the refusals, the command line, and a smoke on a shortened corpus (one flat game and
 * the generated league's week 1, in a cache outside the package): the lane plays, caches, re-reads, refuses a cached
 * record that is not this build's, and F0's second fresh play gives the cached streams.
 */
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { recordedStep5, STEP5B_PASS2_IDS } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { POCKET_1_S5B_DIGEST } from "../src/pocket/rules.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { closedStep5Writes, STEP5B_RECORDS, STEP5B_RECORDS_FINAL } from "../src/pocket/step5.js";
import { armFileOf } from "../src/pocket/step1.js";
import { preflightStep5b, step5bGateRefusal, step5bGateState } from "../src/pocket/step5b.js";
import {
  buildPass2Arms,
  closedPass2Writes,
  PASS2_CLOCK_LABEL,
  PASS2_DIRTY_REFUSAL,
  PASS2_IDS,
  PASS2_NO_GRADE_REFUSAL,
  PASS2_RECORDS,
  PASS2_RECORDS_FINAL,
  PASS2_SHORT_CORPUS_REFUSAL,
  pass2Command,
  pass2FreshFileOf,
  pass2PathOf,
  pass2SideOf,
  pass2StreamsOf,
  pass2WeightOf,
  planPass2,
  playPass2Fresh,
  readPass2Record,
  runPass2,
  t6SelectionProblem,
} from "../src/pocket/step5bPass2.js";
import { TUNE_RECORDS } from "../src/pocket/step5bTune.js";
import { SECOND_TWIN_IDS } from "../src/pocket/t6Arms.js";

const PKG = join(import.meta.dirname, "..");
const PATHS = { filedPath: join(PKG, FILED_PATH), amendmentsPath: join(PKG, AMENDMENTS_PATH) };
const ENV = { fingerprint: "test", commit: "test", dirty: false, node: "v0" };
const SHORT = { flatFirst: 1, genThroughWeek: 1 };
const tmp = mkdtempSync(join(tmpdir(), "adr089-pass2-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("the second pass's arms and plan", () => {
  it("plays R-9's twin, the interim replays and the winner side, each by its path", () => {
    expect(PASS2_IDS).toEqual([...SECOND_TWIN_IDS, ...STEP5B_PASS2_IDS]);
    expect(new Set(PASS2_IDS).size).toBe(PASS2_IDS.length);
    expect(PASS2_IDS.filter((id) => pass2SideOf(id) === "interim")).toEqual(["D1", "F5", "H0", "J0", "JF"]);
    expect(PASS2_IDS.filter((id) => pass2PathOf(id) === "step6")).toEqual(["D1", "F5", "F0", "H0", "H7W", "H8W", "H9W", "H10W", "H11W", "H12W", "H13W", "H14W", "H15W", "H0MW"]);
    expect(PASS2_IDS.filter((id) => pass2PathOf(id) === "step7")).toEqual(PASS2_IDS.filter((id) => id === "H0W" || id.startsWith("J")));
  });

  it("builds every arm, read by its twin's id, F0 as F5 on the recorded selection", () => {
    const pre = preflightStep5b(PATHS.filedPath, PATHS.amendmentsPath);
    const arms = buildPass2Arms(pre);
    expect([...arms.keys()]).toEqual([...PASS2_IDS]);
    const folds = Object.fromEntries([...arms].map(([id, a]) => [id, a.foldId]));
    expect([folds["T6"], folds["D1"], folds["F0"], folds["H0W"], folds["H7W"], folds["H0MW"], folds["J2RW"], folds["JFW"]]).toEqual(["JF", "D1", "F5", "H0", "H7", "H0M", "J2", "JF"]);
    const digest = (id: string): string | undefined => (arms.get(id)!.arm as { overlayDigest?: string }).overlayDigest;
    expect([digest("F0"), digest("H0W"), digest("JFW"), digest("T6")]).toEqual([POCKET_1_S5B_DIGEST, "fnv1a:62ad67bf", "fnv1a:f0954996", "fnv1a:f0954996"]);
  });

  it("deals the targets to the shards by weight, each target once", () => {
    const plan = planPass2({ shard: { index: 1, count: 4 } });
    expect(plan.complete).toHaveLength(PASS2_IDS.length * 2);
    const all = plan.shards.flat().map((t) => `${t.id}.set${String(t.seedSet)}`);
    expect(all).toHaveLength(plan.complete.length);
    expect(new Set(all).size).toBe(all.length);
    const loads = plan.shards.map((s) => s.reduce((n, t) => n + pass2WeightOf(t.id), 0));
    expect(Math.max(...loads) - Math.min(...loads)).toBeLessThan(2);
    expect(planPass2({ arms: ["F0", "H0W"], seedSet: 2 }).mine).toEqual([{ id: "F0", seedSet: 2 }, { id: "H0W", seedSet: 2 }]);
    expect(() => planPass2({ arms: ["N1"] })).toThrow(/not in the second pass/);
  });
});

describe("R32's six records are final", () => {
  const SHA256: Readonly<Record<string, string>> = {
    "reports/adr-089-step5b.md": "bdb36b234ad0249e4c51bed81a01488731c9b029cac641c7a1446444b8c3590b",
    "reports/adr-089-step5b.json": "c4279e22c08d1cc7dbd57fa7e294a4b373f6aee3348b824719648c337eb3d417",
    "reports/adr-089-step6-at-winner.md": "651b16af2759368afdfbd7367d651385e55da70706f0fd0cfb1eb2dfb116ae1f",
    "reports/adr-089-step6-at-winner.json": "34ec61834470f9b9a92f31e9ab4a14932db38835f8351494664296dfbe528b73",
    "reports/adr-089-step7-at-winner.md": "841ab10efb34d59a27da2459f92510ec6756d70acb9e2948417e34c4e54efaba",
    "reports/adr-089-step7-at-winner.json": "6a0aecfe5cd42f75c640fa70583d5b9f42b0e2f20c05cc20706a68093345d920",
  };

  it("sets both flags, refuses --report and --out over each record, and holds their bytes", () => {
    expect(PASS2_RECORDS_FINAL).toBe(true);
    expect(STEP5B_RECORDS_FINAL).toBe(true);
    expect([...PASS2_RECORDS].sort()).toEqual(Object.keys(SHA256).sort());
    for (const record of PASS2_RECORDS) {
      expect(closedPass2Writes({ report: record }, PKG), record).toEqual([`--report ${record}`]);
      expect(closedPass2Writes({ out: record }, PKG), record).toEqual([`--out ${record}`]);
      expect(createHash("sha256").update(readFileSync(join(PKG, record))).digest("hex"), record).toBe(SHA256[record]);
    }
    for (const record of STEP5B_RECORDS) {
      expect(closedStep5Writes({ report: record }, PKG), record).toEqual([`--report ${record}`]);
      expect(closedStep5Writes({ out: record }, PKG), record).toEqual([`--out ${record}`]);
    }
  });
});

describe("the refusals and the command line", () => {
  it("the recorded selection is T6 and the 5b gate is open", () => {
    expect(recordedStep5().selection).toBeDefined();
    expect(t6SelectionProblem()).toBeUndefined();
    expect(step5bGateRefusal(step5bGateState())).toBeUndefined();
  });

  it("parses the plays and the fresh bases", () => {
    expect(parsePocketArgs(["--step", "5b", "--pass", "2", "--shard", "2/4"], "/")).toEqual({ step: "5b", pass: 2, shard: { index: 2, count: 4 } });
    expect(parsePocketArgs(["--step", "5b", "--pass", "2", "--arms", "T3,F0", "--seed-set", "1"], "/")).toEqual({ step: "5b", pass: 2, arms: ["T3", "F0"], seedSet: 1 });
    expect(parsePocketArgs(["--step", "5b", "--pass", "2", "--fresh-base", "H0W", "--seed-set", "2", "--out", "f.json"], "/")).toEqual({ step: "5b", pass: 2, freshBase: "H0W", seedSet: 2, out: "/f.json" });
    expect(() => parsePocketArgs(["--step", "5b", "--pass", "1", "--fresh-base", "F0", "--seed-set", "2", "--out", "f.json"], "/")).toThrow(/--fresh-base/);
  });

  it("refuses every final record, --report and --out until the grade is built, a dirty tree and a short corpus in the package", () => {
    for (const record of ["reports/adr-089-step6.json", "reports/adr-089-step7.md", "reports/adr-089-step5b.first-pass.json", "reports/adr-089-step5b.distance.json", TUNE_RECORDS[1], "reports/adr-089-step5b.tune.f0.json", "reports/adr-089-step5b.distance.f1.json", "reports/adr-089-step5a.fit.json"]) {
      expect(closedPass2Writes({ out: join(PKG, record) }, "/"), record).toHaveLength(1);
    }
    expect(() => pass2Command({ step: "5b", pass: 2, out: join(tmp, "g.json") }, () => undefined)).toThrow(PASS2_NO_GRADE_REFUSAL);
    const run = { ...PATHS, cacheParent: join(tmp, "dirty"), env: { ...ENV, dirty: true }, arms: ["F0"] };
    expect(() => runPass2(run)).toThrow(PASS2_DIRTY_REFUSAL);
    expect(() => playPass2Fresh({ ...PATHS, env: { ...ENV, dirty: true }, id: "F0", seedSet: 1 })).toThrow(PASS2_DIRTY_REFUSAL);
    expect(() => runPass2({ ...PATHS, cacheParent: join(PKG, "data-cache", "x"), env: ENV, testCorpus: SHORT })).toThrow(PASS2_SHORT_CORPUS_REFUSAL);
  });
});

describe("the smoke: an interim replay, F0, H0W and one step-7 W arm on a shortened corpus", () => {
  const ids = ["H0", "F0", "H0W", "J11W"];
  const run = { ...PATHS, cacheParent: join(tmp, "cache"), env: ENV, arms: ids, seedSet: 1 as const, testCorpus: SHORT };

  it("plays and caches, reads the cache back, prints the fresh bases' commands, and F0's fresh play gives its streams", () => {
    const lines: string[] = [];
    const first = runPass2({ ...run, log: (l) => lines.push(l) });
    expect(first.played).toEqual(["F0.set1", "H0W.set1", "H0.set1", "J11W.set1"]);
    expect([first.cached, first.remaining]).toEqual([[], []]);
    expect(first.awaitingFresh).toHaveLength(2);
    expect(lines.join("\n")).toContain("--step 5b --pass 2 --fresh-base H0W --seed-set 1 --out ");

    const rec = (id: "H0" | "F0" | "H0W" | "J11W") => readPass2Record(armFileOf(first.cacheDir, id, 1));
    const f0 = rec("F0") as any;
    expect([f0.stamp.arm, f0.pass2.foldId, f0.clock]).toEqual(["F0", "F5", PASS2_CLOCK_LABEL]);
    expect(f0.s6.gen).toBeDefined();
    expect(f0.s5b.newCount.gen).toBeDefined();
    const h0w = rec("H0W") as any;
    expect([h0w.pass2.foldId, h0w.step6.kind, h0w.step7]).toEqual(["H0", "league", undefined]);
    expect([h0w.s6.gen, h0w.s7.gen, h0w.s5b.newCount.gen].every((x) => x !== undefined)).toBe(true);
    expect((rec("H0") as any).s5b).toBeUndefined();
    expect((rec("J11W") as any).pass2).toEqual({ id: "J11W", side: "winner", path: "step7", foldId: "J11" });
    expect(pass2StreamsOf(rec("J11W")).gen.length).toBeGreaterThan(0);

    const again = runPass2(run);
    expect([again.played, again.cached]).toEqual([[], first.played]);

    const fresh = playPass2Fresh({ ...PATHS, env: ENV, id: "F0", seedSet: 1, testCorpus: SHORT });
    expect(fresh.streams).toEqual(pass2StreamsOf(rec("F0")));
    expect(pass2FreshFileOf(first.cacheDir, "F0", 1)).toMatch(/F0\.set1\.fresh\.json$/);

    const path = armFileOf(first.cacheDir, "J11W", 1);
    const broken = JSON.parse(readFileSync(path, "utf8"));
    broken.pass2.foldId = "J12";
    writeFileSync(path, JSON.stringify(broken));
    expect(() => runPass2(run)).toThrow(/is not this build's arm: pass2: cached/);
  }, 900_000);
});
