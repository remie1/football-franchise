/**
 * ADR-089 step 7's harness (commit 11), on constructed inputs only: the plan, the closed writes, the preflight's
 * refusals, the measuring flags' refusals and the hemmed-share fold. Nothing is played and no league is read.
 */
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILED_PATH } from "../src/pocket/bands.js";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { emptyHemmedShareFold, hemmedShareSummary } from "../src/pocket/s7Measure.js";
import { parseStep7Args } from "../src/pocket/step0.js";
import {
  STEP7_RECORDS,
  STEP7_ROWS_FILED,
  closedStep7Writes,
  planStep7,
  preflightStep7,
  preflightStep7Measure,
  step7GateState,
  step7MeasureRefusal,
  step7OneRollOut,
  step7PinRefusal,
} from "../src/pocket/step7.js";
import { STEP7_RUN_IDS } from "../src/pocket/arms.js";

describe("step 7's plan", () => {
  it("takes every run id on both seed sets, in the run's order, and a shard takes every n-th", () => {
    const all = planStep7();
    expect(all.targets).toHaveLength(STEP7_RUN_IDS.length * 2);
    expect(all.complete).toEqual(all.targets);
    const shards = [1, 2, 3].map((index) => planStep7({ shard: { index, count: 3 } }).mine);
    expect(shards.flat()).toHaveLength(all.targets.length);
    expect(new Set(shards.flat().map((t) => `${t.id}.${String(t.seedSet)}`)).size).toBe(all.targets.length);
  });

  it("--arms and --seed-set narrow it, and bad names and shards are errors", () => {
    const one = planStep7({ arms: ["J0"], seedSet: 1 });
    expect(one.targets).toEqual([{ id: "J0", seedSet: 1 }]);
    expect(one.oneSet).toBe(1);
    expect(planStep7({ arms: ["J0"], seedSet: 1 }).complete).toEqual(one.targets);
    expect(() => planStep7({ arms: ["J0", "J0"] })).toThrow(/twice/);
    expect(() => planStep7({ arms: ["Z9"] })).toThrow(/not in step 7's run/);
    expect(() => planStep7({ shard: { index: 4, count: 3 } })).toThrow(/--shard/);
  });
});

describe("step 7's closed writes and measuring flags", () => {
  const cwd = join(process.cwd());
  it("refuses a --report or --out over the filing, the amendments file and step 6's records, and step 7's own only once final", () => {
    expect(closedStep7Writes({ report: FILED_PATH, out: "x.json" }, cwd)).toEqual([`--report ${FILED_PATH}`]);
    expect(closedStep7Writes({ report: "r.md", out: AMENDMENTS_PATH }, cwd)).toEqual([`--out ${AMENDMENTS_PATH}`]);
    expect(closedStep7Writes({ report: STEP7_RECORDS[0], out: STEP7_RECORDS[1] }, cwd, undefined, false)).toEqual([]);
    expect(closedStep7Writes({ report: STEP7_RECORDS[0], out: STEP7_RECORDS[1] }, cwd, undefined, true)).toEqual([`--report ${STEP7_RECORDS[0]}`, `--out ${STEP7_RECORDS[1]}`]);
  });

  it("--look-target and --hemmed-share parse, need --out, exclude each other and allow only --seed-set", () => {
    expect(parseStep7Args(["--step", "7", "--look-target", "--out", "a.json"]).lookTarget).toBe(true);
    expect(parseStep7Args(["--step", "7", "--hemmed-share", "--out", "a.json", "--seed-set", "2"]).hemmedShare).toBe(true);
    expect(() => parseStep7Args(["--step", "7", "--look-target"])).toThrow();
    expect(() => parseStep7Args(["--step", "7", "--look-target", "--hemmed-share", "--out", "a.json"])).toThrow();
    expect(() => parseStep7Args(["--step", "7", "--hemmed-share", "--out", "a.json", "--shard", "1/2"])).toThrow();
  });

  it("gates both measures by the lift and the recorded digest only (ruling 2026-12-16), not by FL3 or the one roll's petitions", () => {
    expect(step7OneRollOut()).toEqual(["P13r", "P21r"]);
    expect(step7OneRollOut({ P13r: true })).toEqual(["P21r"]);
    expect(step7OneRollOut({ P13r: true, P21r: true })).toEqual([]);
    for (const flag of ["--look-target", "--hemmed-share"] as const) {
      expect(step7MeasureRefusal(flag, ["P13"], undefined)).toMatch(/until the step-7 parts it reads are lifted.*P13/);
      expect(step7MeasureRefusal(flag, [], "fnv1a:x")).toMatch(/once pocket-1.s7 is recorded/);
      expect(step7MeasureRefusal(flag, [], undefined)).toBeUndefined();
      // The default reads the build's own lift: open, so no refusal, while the FL3 gate stays shut.
      expect(step7MeasureRefusal(flag)).toBeUndefined();
    }
  });

  it("the measuring preflight needs no step-7 view, pin, AM-20 or AM-21, and yields AM-13's answers", () => {
    const filed = join(process.cwd(), FILED_PATH);
    const amendments = join(process.cwd(), AMENDMENTS_PATH);
    const pre = preflightStep7Measure(filed, amendments);
    expect(pre.digest).toMatch(/^fnv1a:|^[0-9a-f]+/);
    expect(Object.keys(pre.step6Answers).length).toBeGreaterThan(0);
    expect(() => preflightStep7(filed, amendments)).toThrow();
  });

});

describe("step 7's preflight", () => {
  const filed = join(process.cwd(), FILED_PATH);
  const amendments = join(process.cwd(), AMENDMENTS_PATH);

  it("names the unpinned view and refuses", () => {
    expect(step7PinRefusal("fnv1a:abc", null)).toMatch(/not pinned \(STEP7_AMENDMENTS_PIN/);
    expect(() => preflightStep7(filed, amendments, { pin: null, rowsFiled: true })).toThrow();
  });

  it("refuses while FL3 has not filed the two placeholder rows", () => {
    expect(STEP7_ROWS_FILED).toBe(false);
    expect(() => preflightStep7(filed, amendments, { pin: null })).toThrow();
  });
});

describe("the hemmed-share fold", () => {
  it("starts empty and summarizes an empty fold without dividing by zero", () => {
    const fold = emptyHemmedShareFold();
    expect(fold).toEqual({ dropbacks: 0, hemmedTicks: 0, noRoute: 0, byOutcome: {} });
    const s = hemmedShareSummary(fold);
    expect(JSON.stringify(s)).not.toMatch(/NaN|Infinity/);
  });
});
