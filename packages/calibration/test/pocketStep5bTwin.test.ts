/**
 * ADR-089 relocated step 5b, C9: the twin tool (R-9: AM-18 `twin`, AM-22) reads the new-count first pass and the twin's file,
 * compares their bin counts (the grid and JF's replay) exactly, and recomputes the winner and every loss on both curves to
 * 1e-12 from the filed words, with both separation flags, never reaching `selection.ts`.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH, entryOf, loadAmendments } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { loadFiled } from "../src/pocket/filed.js";
import { RESELECT_VIEW_PIN, reselectFromFile } from "../src/pocket/reselectCommand.js";
import { twinWordsProblems } from "../src/pocket/reselect.js";
import { GRID_POINTS, gridPointId, selectWith, type BinCount, type GridArm } from "../src/pocket/selection.js";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");
const FILED = join(PKG, FILED_PATH);
const AMEND = join(PKG, AMENDMENTS_PATH);
const scratch = mkdtempSync(join(tmpdir(), "step5b-twin-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
const view = loadAmendments(AMEND, loadFiled(FILED));

const ATT = [1438, 852, 199, 181, 72, 57, 43];
function arms(): GridArm[] {
  return GRID_POINTS.map((p, g) => {
    const lean = p.shape === "S" ? Math.abs(p.value - 12) : 3 + (p.value - 4);
    const pr = (set: 1 | 2): BinCount[] => ATT.map((a, i) => ({ attempts: a, events: Math.min(a, Math.round((a * [9, 18, 25, 28, 37, 56, 72][i]!) / 100 / (1 + 0.04 * lean * i) + (set === 2 ? g % 3 : 0))) }));
    const hit = (set: 1 | 2): BinCount[] => ATT.map((a, i) => ({ attempts: a, events: Math.round((a * (3 + i + 0.3 * lean)) / 100) + (set === 2 ? 1 : 0) }));
    return { point: p, hit: { 1: hit(1), 2: hit(2) }, pressured: { 1: pr(1), 2: pr(2) } };
  });
}
const curveRec = (c: ReturnType<typeof selectWith>["pressured"]): unknown => ({ losses: c.points.map((p) => ({ point: p.point, scorable: p.scorable, set1: p.set1 ?? null, set2: p.set2 ?? null })), winner: c.winner ?? null, separated: c.separated ?? null });
/** A first pass's or a twin's file as `step5b.ts` writes it: `selection.count` "new", the points, JF's replay, and the recorded selection. */
function file(mutate: (j: { selection: Record<string, any> }) => void = () => undefined): { selection: Record<string, any> } {
  const a = JSON.parse(JSON.stringify(arms())) as GridArm[];
  const v = selectWith(a, { curve: "pressured" });
  const j = {
    format: "adr-089-step5b-first-pass/v1",
    selection: {
      count: "new",
      points: a.map((x) => ({ point: gridPointId(x.point), hit: { "1": x.hit[1], "2": x.hit[2] }, pressured: { "1": x.pressured[1], "2": x.pressured[2] } })),
      extra: [JSON.parse(JSON.stringify({ point: "JF", hit: { "1": a[4]!.hit[1], "2": a[4]!.hit[2] }, pressured: { "1": a[4]!.pressured[1], "2": a[4]!.pressured[2] } })) as unknown],
      recorded: { curve: v.curve, winner: v.winner ?? null, stopped: v.stop !== undefined, pressured: curveRec(v.pressured), hit: curveRec(v.hit) },
    },
  };
  mutate(j);
  return JSON.parse(JSON.stringify(j)) as typeof j;
}
const write = (name: string, j: unknown): string => {
  const p = join(scratch, name);
  writeFileSync(p, JSON.stringify(j));
  return p;
};

describe("R-9: the twin tool on the relocated 5b's files", () => {
  it("agrees on identical bins: the winner, the losses, both flags and the curve used, with JF's replay's bins compared too", () => {
    const first = write("first.json", file());
    const twin = write("twin.json", file());
    const lines = reselectFromFile(twin, FILED, AMEND, RESELECT_VIEW_PIN, first);
    expect(lines[0]).toMatch(/agrees with the record/);
    expect(lines.join("\n")).toContain("bin counts identical to the first pass's");
    expect(lines.join("\n")).toContain("15 points");
    expect(lines.join("\n")).toContain("winner S:theta=12");
  });

  it("catches one perturbed bin in the grid or in JF's replay", () => {
    const first = write("first.json", file());
    const grid = write("twin-grid.json", file((j) => (j.selection["points"][6].pressured["1"][3].events += 1)));
    expect(() => reselectFromFile(grid, FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the fresh pass's bin counts differ from the first pass's: S:theta=13's pressured curve on set 1/);
    const jf = write("twin-jf.json", file((j) => (j.selection["extra"][0].hit["2"][0].attempts += 1)));
    expect(() => reselectFromFile(jf, FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the fresh pass's bin counts differ from the first pass's: JF's hit curve on set 2/);
  });

  it("catches a loss that drifted by 1e-11 and lets 1e-13 through", () => {
    const first = write("first.json", file());
    const drift = (by: number) => file((j) => {
      const l = j.selection["recorded"].pressured.losses[2];
      l.set1 += by;
    });
    expect(() => reselectFromFile(write("drift11.json", drift(1e-11)), FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the recomputed selection differs from the recorded one: the pressured curve's S:theta=9 set1/);
    expect(reselectFromFile(write("drift13.json", drift(1e-13)), FILED, AMEND, RESELECT_VIEW_PIN, first)[0]).toMatch(/agrees/);
  });

  it("catches a recorded winner, a flipped separation flag and the first pass's own record disagreeing", () => {
    const first = write("first.json", file());
    expect(() => reselectFromFile(write("w.json", file((j) => (j.selection["recorded"].winner = "S:theta=11"))), FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the winner: S:theta=11 recorded, S:theta=12 recomputed/);
    expect(() => reselectFromFile(write("s.json", file((j) => (j.selection["recorded"].pressured.separated = !j.selection["recorded"].pressured.separated))), FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the pressured curve's separation/);
    const badFirst = write("bad-first.json", file((j) => (j.selection["recorded"].winner = "S:theta=8")));
    expect(() => reselectFromFile(write("twin.json", file()), FILED, AMEND, RESELECT_VIEW_PIN, badFirst)).toThrow(/the recomputed selection differs from the first pass's record: the winner: S:theta=8 recorded, S:theta=12 recomputed/);
  });

  it("refuses a twin with no first pass beside it, and a count that is not the new one (in either file)", () => {
    const first = write("first.json", file());
    expect(() => reselectFromFile(write("twin.json", file()), FILED, AMEND, RESELECT_VIEW_PIN)).toThrow(/the twin is compared with the first pass: --first-pass/);
    expect(() => reselectFromFile(write("phys.json", file((j) => (j.selection["count"] = "physical"))), FILED, AMEND, RESELECT_VIEW_PIN, first)).toThrow(/the twin's records read the count "physical", not "new"/);
    const physFirst = write("phys-first.json", file((j) => (j.selection["count"] = "physical")));
    expect(() => reselectFromFile(write("twin.json", file()), FILED, AMEND, RESELECT_VIEW_PIN, physFirst)).toThrow(/the first pass reads the count "physical", not "new"/);
  });

  it("reads AM-18's twin words and AM-22's O2, and names a change in them", () => {
    const am18 = entryOf(view, "AM-18");
    const am22 = entryOf(view, "AM-22");
    expect(twinWordsProblems(am18, am22)).toEqual([]);
    const o2 = JSON.parse(JSON.stringify(am22)) as { rule: { readings: { O2: { reading: string } } } };
    o2.rule.readings.O2.reading = "something else";
    expect(twinWordsProblems(am18, o2)).toEqual(["AM-22 rule.readings.O2.reading does not say the new count's attempts are the physical curve's"]);
    const t = JSON.parse(JSON.stringify(am18)) as { rule: { readings: { twin: string } } };
    t.rule.readings.twin = "no twin";
    expect(twinWordsProblems(t, am22)).toHaveLength(2);
  });

  it("does not reach selection.ts from the command it runs: no module reselectCommand.ts imports, directly or through another, is selection.ts", () => {
    const seen = new Set<string>();
    const walk = (f: string): void => {
      if (seen.has(f)) return;
      seen.add(f);
      for (const m of readFileSync(f, "utf8").matchAll(/^import[^;]*?from\s+"(\.[^"]+)"/gms)) walk(resolve(dirname(f), m[1]!.replace(/\.js$/, ".ts")));
    };
    walk(join(PKG, "src/pocket/reselect.ts"));
    expect([...seen].map((f) => f.slice(join(PKG, "src").length + 1))).not.toContain("pocket/selection.ts");
  });
});
