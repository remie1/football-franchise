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
  runStep7,
  runStep7Digests,
  STEP7_ONE_ROLL_ARM,
  step7GateState,
  step7GateWaits,
  step7HeldArmRefusal,
  step7HeldArms,
  step7MeasureRefusal,
  step7OneRollOut,
  step7PinRefusal,
} from "../src/pocket/step7.js";
import { STEP7_RUN_IDS, step7ArmsWith } from "../src/pocket/arms.js";
import { RECOMMENDED_FEEL_OPTIONS } from "../src/pocket/rules.js";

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
    // Since FL3 the full preflight holds on the committed file too (AM-20 and AM-21 filed, the view pinned,
    // the rows filed), and refuses a view whose pin is unset.
    expect(preflightStep7(filed, amendments).feel).toEqual({ tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" });
    expect(() => preflightStep7(filed, amendments, { pin: null })).toThrow(/not pinned/);
  });

});

describe("step 7's preflight", () => {
  const filed = join(process.cwd(), FILED_PATH);
  const amendments = join(process.cwd(), AMENDMENTS_PATH);

  it("names the unpinned view and refuses", () => {
    expect(step7PinRefusal("fnv1a:abc", null)).toMatch(/not pinned \(STEP7_AMENDMENTS_PIN/);
    expect(() => preflightStep7(filed, amendments, { pin: null, rowsFiled: true })).toThrow();
  });

  it("FL3 filed the two rows the harness read as placeholders before it (STEP7_ROWS_FILED); with them unfiled it refuses by name", () => {
    expect(STEP7_ROWS_FILED).toBe(true);
    expect(() => preflightStep7(filed, amendments, { rowsFiled: false })).toThrow(/FL3 has not filed the box-feel row and the sacks-plus-grounding-flags row/);
    expect(() => preflightStep7(filed, amendments)).not.toThrow();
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

describe("J10 held by name (the Orchestrator's ruling of 2026-12-16; plan §10.3 item 5 as changed then)", () => {
  const filed = join(process.cwd(), FILED_PATH);
  const amendments = join(process.cwd(), AMENDMENTS_PATH);

  it("holds J10 alone while P13r or P21r is out, and nothing once both are lifted; its refusal names J10 and the petitions still out", () => {
    expect(STEP7_ONE_ROLL_ARM).toBe("J10");
    expect(step7HeldArms()).toEqual(["J10"]);
    expect(step7HeldArms(["P21r"])).toEqual(["J10"]);
    expect(step7HeldArms([])).toEqual([]);
    const why = step7HeldArmRefusal("J10");
    expect(why).toMatch(/^ADR-089 step 7: J10 is held by name, refused before anything plays: it waits on P13r and P21r /);
    expect(why).toContain("its target is filed (K.16)");
    expect(why).toContain("Every other arm may play");
    expect(step7HeldArmRefusal("J10", ["P21r"])).toMatch(/it waits on P21r \(/);
  });

  it("the gate no longer waits on the one roll's petitions: a state open but for them opens", () => {
    const st = step7GateState();
    expect(st.oneRollOut).toEqual(["P13r", "P21r"]);
    expect(step7GateWaits(st).some((w) => w.includes("P13r") || w.includes("P21r"))).toBe(false);
  });

  it("an --arms naming J10 is refused by name before the arms are built, after the gate and the preflight; --digests the same", () => {
    const open = { ...step7GateState(), bundleAnswers: { guessTick: "TO_THE_TENTH", boxRating: "POCKET_FEEL", grounding: "CALL" }, s7Digest: "fnv1a:s7" } as const;
    expect(step7GateWaits(open)).toEqual([]);
    const base = { filedPath: filed, amendmentsPath: amendments, gate: open };
    expect(() => runStep7({ ...base, arms: ["J0", "J10"], cacheParent: join(process.cwd(), "no-such-cache"), env: { fingerprint: "x", commit: "x", dirty: false, node: "x" }, committedDir: join(process.cwd(), "reports") })).toThrow(/^ADR-089 step 7: J10 is held by name, refused before anything plays: it waits on P13r and P21r /);
    expect(() => runStep7Digests({ ...base, node: "x", arms: ["J10"] })).toThrow(/^ADR-089 step 7: J10 is held by name/);
  });

  it("the run leaves a held arm out of what it builds; with the one roll lifted J10 is built with the rest", () => {
    const targets = { look: 50, oneRoll: 37 };
    expect(step7ArmsWith(RECOMMENDED_FEEL_OPTIONS, targets, {}, [], ["J10"]).has("J10")).toBe(false);
    expect(step7ArmsWith(RECOMMENDED_FEEL_OPTIONS, targets, {}, [], ["J10"]).has("J0")).toBe(true);
  });
});
