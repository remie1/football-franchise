/**
 * ADR-089 step 5b, AM-23: the distance pass's gate, plan, parser, writes, fits (with a played week as the fake's stream), grade and digests.
 * One short real play (a flat game and the generated league's first week, V8) is shared; it takes about ten seconds.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { buildDistanceArm, DISTANCE_RUN_IDS, DISTANCE_START_DIALS } from "../src/pocket/distanceArms.js";
import { RELEASE_BINS } from "../src/metrics/collect.js";
import { RELEASE_BINS as SELECTION_BINS } from "../src/pocket/selection.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { preflightStep5b, STEP5B_FIRST_PASS_FILE } from "../src/pocket/step5b.js";
import {
  closedDistanceWrites,
  DISTANCE_AMENDMENTS_PIN,
  STEP5B_DISTANCE_FINAL,
  DISTANCE_DIRTY_REFUSAL,
  DISTANCE_ENTRY,
  DISTANCE_F1_FILE,
  DISTANCE_F2_FILE,
  DISTANCE_OWNER_YES,
  distanceCacheDir,
  distanceDigestsOf,
  distanceGateRefusal,
  distanceGateState,
  distanceGateWaits,
  F1_TARGET_SECONDS,
  F2_GRID,
  firstPassSeedNoise,
  fitRecordedRefusal,
  fittedDials,
  gradeWinnerOf,
  pickOf,
  planDistance,
  playDistanceArm,
  readDistanceFits,
  rereadLosses,
  runF1,
  runF2,
  STEP5B_FIRST_PASS_AMENDMENTS_PIN,
  summaryOf,
  type DistanceRecord,
  type DistanceRow,
  type FitPlay,
} from "../src/pocket/step5bDistance.js";
import { FULL_CORPUS } from "../src/pocket/step1.js";
import { step3StampOf } from "../src/pocket/step3.js";
import { step7RecipeOf } from "../src/pocket/step7.js";
import { runDistance, renderDistanceReport } from "../src/pocket/step5bDistance.js";
import { distanceCommand } from "../src/pocket/step5bDistance.js";
import { amendmentsAtStep, amendmentsDigest, amendmentsThrough, loadAmendments } from "../src/pocket/amendments.js";
import { openFiling } from "../src/pocket/step0.js";
import { STEP5B_AMENDMENTS_PIN } from "../src/pocket/step5.js";
import { horizonsOf } from "../src/pocket/distanceReaders.js";

const PKG = fileURLToPath(new URL("..", import.meta.url));
const ENV = { fingerprint: "fnv1a:testprint", commit: "test", dirty: false, node: process.version };
const SHORT = { flatFirst: 1, genThroughWeek: 1 } as const;
let pre: ReturnType<typeof preflightStep5b>;
let real: DistanceRecord;
let again: DistanceRecord;
let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "am23-"));
  pre = preflightStep5b(resolve(PKG, FILED_PATH), resolve(PKG, AMENDMENTS_PATH));
  const arm = buildDistanceArm("V8", DISTANCE_START_DIALS);
  real = playDistanceArm("V8", 1, ENV, { corpus: SHORT, amendments: pre.digest, classify: pre.guard.classify, arm });
  again = playDistanceArm("V8", 1, ENV, { corpus: SHORT, amendments: pre.digest, classify: pre.guard.classify, arm });
}, 120000);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("AM-23's gate", () => {
  it("opens on the committed tree: the typed yes of 2026-12-19T14:00:55Z is filed, the five petitions mirrored, the first pass final and L:R=8", () => {
    expect(distanceGateWaits(distanceGateState())).toEqual([]);
    expect(distanceGateRefusal(distanceGateState())).toBeUndefined();
    expect(DISTANCE_OWNER_YES.answeredAt).toBe("2026-12-19T14:00:55Z");
  });
  it("waits by number on each missing condition", () => {
    const st = distanceGateState();
    expect(distanceGateWaits({ ...st, go: undefined } as never).join(" ")).toMatch(/\(1\) the contracts' typed yes/);
    expect(distanceGateWaits({ ...st, go: { ...st.go!, words: "maybe" } }).join(" ")).toMatch(/\(1\) the typed yes on file/);
    expect(distanceGateWaits({ ...st, go: { ...st.go!, answeredAt: "2026-12-19T14:00:56Z" } }).join(" ")).toMatch(/not the time of its ownersWord/);
    expect(distanceGateWaits({ ...st, petitions: { ...st.petitions, P28B: false } }).join(" ")).toMatch(/\(2\).*P28B/);
    expect(distanceGateWaits({ ...st, lifted: false }).join(" ")).toMatch(/STEP7_ON_L_BUILT/);
    expect(distanceGateWaits({ ...st, digestsHold: { s6: true, s7: false } }).join(" ")).toMatch(/\(3\) POCKET_1_S7_DIGEST/);
    expect(distanceGateWaits({ ...st, firstPass: { final: false, winner: "L:R=8" } }).join(" ")).toMatch(/\(4\)/);
    expect(distanceGateWaits({ ...st, firstPass: { final: true, winner: "L:R=6" } }).join(" ")).toMatch(/L:R=8/);
    expect(distanceGateWaits({ ...st, viewDigest: "fnv1a:00000000" }).join(" ")).toMatch(/append-only/);
    expect(distanceGateRefusal({ ...st, lifted: false })).toMatch(/^ADR-089 step 5b \(AM-23\): refused before anything plays/);
  });
  it("is 5b's view of the file: the first pass's view without AM-23 is still its stored stamp", () => {
    const file = loadAmendments(resolve(PKG, AMENDMENTS_PATH), openFiling(resolve(PKG, FILED_PATH)));
    const view = amendmentsAtStep(file, "5b");
    // AM-24 (the tune round) is filed before 5b too: this pass reads the view cut after AM-23, at its own pin.
    const own = amendmentsThrough(view, DISTANCE_ENTRY);
    expect(view.entries.at(-1)!.id).toBe("AM-24");
    expect(amendmentsDigest(view)).toBe(STEP5B_AMENDMENTS_PIN);
    expect(amendmentsDigest(own)).toBe(DISTANCE_AMENDMENTS_PIN);
    expect(amendmentsDigest({ ...own, entries: own.entries.slice(0, -1) })).toBe(STEP5B_FIRST_PASS_AMENDMENTS_PIN);
    expect(distanceGateState().viewDigest).toBe(DISTANCE_AMENDMENTS_PIN);
    expect(preflightStep5b(resolve(PKG, FILED_PATH), resolve(PKG, AMENDMENTS_PATH), { through: DISTANCE_ENTRY, pin: DISTANCE_AMENDMENTS_PIN }).digest).toBe(DISTANCE_AMENDMENTS_PIN);
  });
});

describe("the command", () => {
  it("is refused by a closed gate before anything plays or is written", async () => {
    const st = { ...distanceGateState(), lifted: false };
    await expect(distanceCommand({ step: "5b", distance: true, fit: "F1" }, () => undefined, st)).rejects.toThrow(/refused before anything plays/);
    await expect(distanceCommand({ step: "5b", distance: true }, () => undefined, { ...st, go: undefined } as never)).rejects.toThrow(/typed yes/);
  });
  it("refuses a --report or --out over a committed record", async () => {
    await expect(distanceCommand({ step: "5b", distance: true, out: resolve(PKG, STEP5B_FIRST_PASS_FILE) }, () => undefined)).rejects.toThrow(/would write over committed records/);
  });
});

describe("the first pass is untouched", () => {
  it("its file is committed and clean, and the distance pass refuses to write over it or the fit records", () => {
    expect(existsSync(resolve(PKG, STEP5B_FIRST_PASS_FILE))).toBe(true);
    expect(closedDistanceWrites({ out: STEP5B_FIRST_PASS_FILE }, PKG, PKG).join(" ")).toMatch(/adr-089-step5b/);
    expect(closedDistanceWrites({ report: "reports/adr-089-step7.md" }, PKG, PKG)).not.toEqual([]);
    expect(closedDistanceWrites({ out: DISTANCE_F1_FILE }, PKG, PKG)).not.toEqual([]);
    expect(closedDistanceWrites({ out: DISTANCE_F2_FILE }, PKG, PKG)).not.toEqual([]);
    expect(closedDistanceWrites({ out: "/tmp/elsewhere.json", report: "/tmp/elsewhere.md" }, PKG, PKG)).toEqual([]);
    // AM-23's own records are final since AM-24.
    expect(STEP5B_DISTANCE_FINAL).toBe(true);
    expect(closedDistanceWrites({ report: "reports/adr-089-step5b.distance.md", out: "reports/adr-089-step5b.distance.json" }, PKG, PKG)).toHaveLength(2);
  });
  it("is 0.0068 of seed noise in N14's physical loss between its two sets", () => {
    const n = firstPassSeedNoise(PKG);
    expect(n.noise).toBeCloseTo(Math.abs(n.set1 - n.set2), 10);
    expect(n.noise).toBeGreaterThan(0.001);
    expect(n.noise).toBeLessThan(0.05);
  });
});

describe("the plan and the parser", () => {
  it("plans 11 arms on both seed sets (22 arm-sets) and shards them round-robin without overlap", () => {
    const all = planDistance();
    expect(all.targets).toHaveLength(DISTANCE_RUN_IDS.length * 2);
    expect(DISTANCE_RUN_IDS).toHaveLength(11);
    const shards = [1, 2, 3].map((index) => planDistance({ shard: { index, count: 3 } }).mine);
    expect(shards.flat()).toHaveLength(22);
    expect(new Set(shards.flat().map((t) => `${t.id}.${String(t.seedSet)}`)).size).toBe(22);
    expect(planDistance({ arms: ["V8"], seedSet: 2 }).targets).toEqual([{ id: "V8", seedSet: 2 }]);
  });
  it("refuses an arm not in the pass, a repeated arm and a bad shard", () => {
    expect(() => planDistance({ arms: ["N14"] })).toThrow(/not in the distance pass/);
    expect(() => planDistance({ arms: ["V8", "V8"] })).toThrow(/twice/);
    expect(() => planDistance({ shard: { index: 4, count: 3 } })).toThrow(/--shard/);
  });
  it("parses --distance, --fit, --refit and --digests, and refuses what they do not take", () => {
    expect(parsePocketArgs(["--step", "5b", "--distance", "--fit", "F1"], "/")).toMatchObject({ distance: true, fit: "F1" });
    expect(parsePocketArgs(["--step", "5b", "--distance", "--fit", "F2", "--refit"], "/")).toMatchObject({ fit: "F2", refit: true });
    expect(parsePocketArgs(["--step", "5b", "--distance", "--shard", "2/3", "--arms", "V8,VQ"], "/")).toMatchObject({ distance: true, shard: { index: 2, count: 3 }, arms: ["V8", "VQ"] });
    expect(parsePocketArgs(["--step", "5b", "--distance", "--digests", "--out", "x.json"], "/")).toMatchObject({ distance: true, digests: true });
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--fit", "F3"], "/")).toThrow(/F1 or F2/);
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--fit", "F1", "--refit"], "/")).toThrow(/--fit F2 --refit/);
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--fit", "F1", "--shard", "1/2"], "/")).toThrow(/takes only/);
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--arms", "N14"], "/")).toThrow(/not a distance arm/);
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--pass", "1"], "/")).toThrow(/takes no --pass/);
    expect(() => parsePocketArgs(["--step", "5b", "--distance", "--digests"], "/")).toThrow(/--out/);
    expect(() => parsePocketArgs(["--step", "5b", "--refit"], "/")).toThrow(/distance pass/);
  });
});

describe("the readers on a played week (V8, one flat game and the generated league's first week)", () => {
  it("fold every dropback and read the numbers the report prints", () => {
    const s = summaryOf(real, "gen");
    expect(s.games).toBe(16);
    expect(s.dropbacks).toBeGreaterThan(1000);
    expect(s.pressurePer100).toBeGreaterThan(5);
    expect(s.pressurePer100).toBeLessThan(80);
    expect(s.timeToThrow.mean).toBeGreaterThan(1.5);
    expect(s.timeToThrow.mean).toBeLessThan(4);
    expect(s.cone.looks).toBeGreaterThan(0);
    expect(s.cone.shareWithCone).toBeGreaterThan(0);
    expect(s.depth.gun).toHaveLength(6);
    expect(s.depth.underCenter[0]!).toBeLessThan(s.depth.underCenter[5]!);
    expect(s.mustAct05.underCenter).toBeGreaterThanOrEqual(0);
    // The lap read is rare on a short week (n was 2 before the push fix, 0 after; e06d88c), so check the fold, not a count.
    expect(Number.isInteger(s.lap.n)).toBe(true);
    expect(s.lap.n).toBeGreaterThanOrEqual(0);
    const lapShares = Object.values(s.lap.shares) as Array<number | null>;
    if (s.lap.n === 0) for (const v of lapShares) expect(v).toBeNull();
    else expect(lapShares.reduce<number>((a, v) => a + (v as number), 0)).toBeCloseTo(100, 6);
  });
  it("is deterministic: the same seeds give the same folds", () => {
    expect(JSON.stringify(again.distance)).toBe(JSON.stringify(real.distance));
  });
  it("re-reads its stream at every grid value, and the felt horizon moves the pressure", () => {
    const arm = buildDistanceArm("VF1", DISTANCE_START_DIALS);
    expect(() => rereadLosses(real.distance.gen.stream.slice(0, 3), arm.tunables)).toThrow(/no scorable curve/);
    const re = rereadLosses(synthStream(), arm.tunables);
    expect(re.losses).toHaveLength(F2_GRID.length);
    expect(F2_GRID[0]).toBe(0.5);
    expect(F2_GRID.at(-1)).toBe(1);
    expect(F2_GRID).toHaveLength(11);
    expect(F2_GRID).toContain(re.pick);
    expect(horizonsOf(arm.tunables).pressure).toBeGreaterThan(0);
  });
});

/** A stream with every release bin filled and the nearest felt time spread, so the re-read scores at every grid value. */
function synthStream(): DistanceRecord["distance"]["gen"]["stream"] {
  const out: { r: number | null; s: [number, number, number | null, number | null][] }[] = [];
  RELEASE_BINS.forEach((b, bi) => {
    const r = Number.isFinite(b.lo) ? b.lo + 0.05 : b.hi - 0.5;
    for (let i = 0; i < 60; i += 1) out.push({ r, s: [[0.5, 0, null, i < (60 * (bi + 1)) / 8 ? 0.3 + 0.012 * ((i * 7) % 60) : null]] });
  });
  return out as never;
}

/** A fake play: a real record whose F1 rows follow the base (OUTSIDE - INSIDE = base / 120 s), so the bisection has a known answer at base 30. */
function fakeRecord(base: number): DistanceRecord {
  const gen = real.distance.gen;
  const rows: { qb: string; cone: number | null; dt: number }[] = [];
  const fullOf: Record<string, number> = {};
  for (let q = 0; q < 40; q += 1) {
    const qb = `qb${String(q)}`;
    fullOf[qb] = 10;
    rows.push({ qb, cone: 10, dt: 0.4 + base / 120 + (q % 2) * 0.001 });
    rows.push({ qb, cone: 0, dt: 0.4 + (q % 2) * 0.001 });
  }
  return { ...real, distance: { flat: real.distance.flat, gen: { ...gen, f1: rows, fullOf } } } as unknown as DistanceRecord;
}

describe("F1 (bisection of the cone's free base to 0.25 s)", () => {
  it("walks 50, 25, 37.5, ... to the base that gives 0.25 s, caches each step, and writes once", () => {
    const bases: number[] = [];
    const play: FitPlay = (id, _set, _env, o) => {
      expect(id).toBe("VF1");
      const base = o.arm.tunables.pocket!.sight!.cone!.free.base as number;
      bases.push(base);
      return fakeRecord(base);
    };
    const out = join(tmp, "f1.json");
    const cache = join(tmp, "cache1");
    const res = runF1({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play, out, pkgRoot: tmp });
    expect(bases[0]).toBe(50);
    expect(bases[1]).toBe(25);
    expect(res.record.fitted.coneFreeBase).toBeGreaterThan(24);
    expect(res.record.fitted.coneFreeBase).toBeLessThan(36);
    expect(Math.abs(res.record.fitted.delta - F1_TARGET_SECONDS)).toBeLessThan(0.05);
    expect(res.record.boundReached).toBeNull();
    expect(res.played).toBe(bases.length);
    expect(existsSync(out)).toBe(true);
    expect(() => runF1({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play, out, pkgRoot: tmp })).toThrow(/is recorded/);
    expect(fitRecordedRefusal("F1", out)).toMatch(/never re-fitted/);
  });
  it("names the bound when no base reaches 0.25 s, and uses the nearest step", () => {
    const play: FitPlay = (_id, _set, _env, o) => fakeRecord((o.arm.tunables.pocket!.sight!.cone!.free.base as number) * 0.001);
    const res = runF1({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: join(tmp, "cache1b"), play, out: join(tmp, "f1b.json"), pkgRoot: tmp });
    expect(res.record.boundReached).toBe("high");
    expect(res.record.fitted.coneFreeBase).toBeGreaterThan(90);
  });
  it("refuses a dirty tree before it plays", () => {
    expect(() => distanceCacheDir(join(tmp, "x"), { ...ENV, dirty: true })).toThrow(DISTANCE_DIRTY_REFUSAL);
  });
});

describe("F2 (the felt horizon: the re-read of F1's stream, one confirming arm-set, one more step)", () => {
  it("waits for F1's record, then re-reads, confirms with VF2 at the pick, and writes once", () => {
    const cache = join(tmp, "cache2");
    const out = join(tmp, "f2.json");
    expect(() => runF2({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, out, pkgRoot: tmp })).toThrow(/waits for F1's record/);
    // F1 at base 30 in its own cache, then F2 over it
    const f1out = join(tmp, "distance-f1-for-f2");
    void f1out;
    const play1: FitPlay = (_i, _s, _e, o) => ({ ...fakeRecord(o.arm.tunables.pocket!.sight!.cone!.free.base as number), distance: { ...real.distance, gen: { ...fakeRecord(30).distance.gen, stream: synthStream() } } }) as DistanceRecord;
    const f1 = runF1({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play: play1, out: join(tmp, "reports", "adr-089-step5b.distance.f1.json"), pkgRoot: tmp });
    const seen: string[] = [];
    const play2: FitPlay = (id, _s, _e, o) => {
      seen.push(`${id}:${String(o.arm.tunables.pocket!.places!.pressure!.pressureFeltSeconds)}`);
      return real;
    };
    const res = runF2({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play: play2, out, pkgRoot: tmp, corpus: SHORT, noise: { set1: 0.2, set2: 0.2, noise: 1 } });
    expect(f1.record.fitted.step).toBeGreaterThan(0);
    expect(seen[0]!.startsWith("VF2:")).toBe(true);
    expect(seen).toHaveLength(1);
    expect(res.record.oneMore.taken).toBe(false);
    expect(F2_GRID).toContain(res.record.fitted.pressureFeltSeconds);
    expect(res.record.fitted.by).toBe("re-read");
    expect(() => runF2({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play: play2, out, pkgRoot: tmp })).toThrow(/is recorded/);
  });
  it("takes one more step (VF3) only when the confirmation is worse than the re-read by more than the first pass's noise", () => {
    const cache = join(tmp, "cache2b");
    const play1: FitPlay = (_i, _s, _e, o) => ({ ...fakeRecord(o.arm.tunables.pocket!.sight!.cone!.free.base as number), distance: { ...real.distance, gen: { ...fakeRecord(30).distance.gen, stream: synthStream() } } }) as DistanceRecord;
    runF1({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play: play1, out: join(tmp, "r2", "reports", "adr-089-step5b.distance.f1.json"), pkgRoot: join(tmp, "r2") });
    const seen: string[] = [];
    // a confirmation that presses every attempt in every bin: far from the real curve, so worse than the re-read by more than the noise
    const curve = Object.fromEntries(SELECTION_BINS.map((b) => [b, { pressured: 50, attempts: 100 }]));
    const bad = { ...real, s5: { ...real.s5, gen: { ...real.s5.gen, curve } } } as unknown as DistanceRecord;
    const play2: FitPlay = (id) => {
      seen.push(id);
      return bad;
    };
    const res = runF2({ env: ENV, amendments: pre.digest, classify: pre.guard.classify, cacheParent: cache, play: play2, out: join(tmp, "f2b.json"), pkgRoot: join(tmp, "r2"), corpus: SHORT, noise: { set1: 0.2, set2: 0.2, noise: 0.0068 } });
    expect(res.record.reread.pick).not.toBe(res.record.reread.runnerUp);
    expect(seen).toEqual(["VF2", "VF3"]);
    expect(res.record.oneMore).toMatchObject({ taken: true, arm: "VF3", pressureFeltSeconds: res.record.reread.runnerUp });
    expect(res.record.confirm.loss).not.toBeNull();
  });
});

describe("the dials and the fit files", () => {
  it("refuses the grid and the pieces until both fit records are filed", () => {
    expect(() => fittedDials({}))  .toThrow(/wait for F1's record/);
    expect(() => fittedDials({ f1: { fitted: { coneFreeBase: 30 } } as never })).toThrow(/wait for F2's record/);
    expect(fittedDials({ f1: { fitted: { coneFreeBase: 30 } } as never, f2: { fitted: { pressureFeltSeconds: 0.8 } } as never })).toEqual({ coneFreeBase: 30, pressureFeltSeconds: 0.8 });
  });
  it("reads no fit before one is committed, and --refit needs the grid in the cache", () => {
    expect(readDistanceFits(mkdtempSync(join(tmp, "empty-")))).toEqual({});
    expect(() => gradeWinnerOf(join(tmp, "nocache"), ENV)).toThrow(/not in the cache/);
  });
});

describe("the grade's pick", () => {
  const row = (id: string, R: number, loss: number | null): DistanceRow => ({ id, R, lossNew: { gen1: loss, gen2: loss, flat1: loss, flat2: loss } } as unknown as DistanceRow);
  it("picks the least new-count loss and flags an edge", () => {
    const rows = [4, 5, 6, 7, 8, 9, 10, 12].map((R, i) => row(`V${String(R)}`, R, [0.5, 0.4, 0.3, 0.2, 0.25, 0.3, 0.35, 0.4][i]!));
    const p = pickOf(rows)!;
    expect(p.winner).toBe("V7");
    expect(pickOf([])).toBeUndefined();
    const edge = pickOf([4, 5, 6, 7, 8, 9, 10, 12].map((R) => row(`V${String(R)}`, R, R)))!;
    expect(edge.winner).toBe("V4");
    expect(edge.edge).toBeTruthy();
  });
});

describe("the run and the grade, with a fake play that stamps like the full corpus", () => {
  const fits = {
    f1: { fitted: { coneFreeBase: 30, step: 3, delta: 0.26, gap: 0.01 }, steps: [1, 2, 3], stoppedBy: "bracket", boundReached: null },
    f2: { fitted: { pressureFeltSeconds: 0.8, by: "re-read" }, reread: { pick: 0.8, runnerUp: 0.75 }, confirm: { loss: 0.1 }, oneMore: { taken: false } },
  } as never;
  const fake = (id: string, set: 1 | 2, env: typeof ENV, o: { arm: unknown; amendments: string }): DistanceRecord =>
    ({ ...real, stamp: step3StampOf(id as never, set, env as never, o.amendments, FULL_CORPUS, o.arm as never), step7: step7RecipeOf(o.arm as never) }) as unknown as DistanceRecord;
  const base = { env: ENV, filedPath: resolve(PKG, FILED_PATH), amendmentsPath: resolve(PKG, AMENDMENTS_PATH), fits, play: fake as never, thirds: () => ({ mobility: {}, step7: {} }) as never };
  it("plays each shard's targets into the cache, grades when all 22 are there, and writes the report and the measures", () => {
    const cacheParent = join(tmp, "grid");
    const a = runDistance({ ...base, cacheParent, shard: { index: 1, count: 2 } });
    expect(a.played).toHaveLength(11);
    expect(a.graded).toBe(false);
    expect(a.remaining).toHaveLength(11);
    const report = join(tmp, "d.md");
    const out = join(tmp, "d.json");
    const b = runDistance({ ...base, cacheParent, shard: { index: 2, count: 2 }, report, out });
    expect(b.played).toHaveLength(11);
    expect(b.graded).toBe(true);
    expect(b.wrote).toEqual([report, out]);
    const again2 = runDistance({ ...base, cacheParent });
    expect(again2.played).toEqual([]);
    expect(again2.cached).toHaveLength(22);
    const text = readFileSync(report, "utf8");
    expect(text).toMatch(/AM-23/);
    expect(JSON.parse(readFileSync(out, "utf8")).format).toBe("adr-089-step5b-distance-measures/v1");
    expect(b.grade!.rows).toHaveLength(8);
    expect(b.grade!.pieces).toHaveLength(3);
    expect(typeof renderDistanceReport).toBe("function");
  }, 60000);
  it("refuses a corpus given, a closed gate and fits not yet recorded, before anything plays", () => {
    expect(() => runDistance({ ...base, cacheParent: join(tmp, "g2"), corpus: SHORT } as never)).toThrow(/corpus/i);
    expect(() => runDistance({ ...base, cacheParent: join(tmp, "g2"), gate: { ...distanceGateState(), lifted: false } })).toThrow(/refused before anything plays/);
    expect(() => runDistance({ ...base, cacheParent: join(tmp, "g2"), fits: {} })).toThrow(/wait for F1's record/);
    expect(existsSync(join(tmp, "g2"))).toBe(false);
  });
});

describe("the digests (R-1)", () => {
  it("are the same twice for a short corpus under every arm asked", () => {
    const t = buildDistanceArm("V8", DISTANCE_START_DIALS).tunables;
    const a = distanceDigestsOf(t, 1);
    const b = distanceDigestsOf(t, 1);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(Object.keys(a).length).toBeGreaterThan(0);
  });
});

describe("smoke records stay out of the arm cache", () => {
  it("wrote nothing under the package's cache folder", () => {
    expect(existsSync(join(PKG, "data-cache", "pocket-step5b-distance", "fnv1a:testprint"))).toBe(false);
  });
});
