/**
 * ADR-089 step 5b, AM-24 (the tune round): the gate, the arms, the plan and parser, the fits (with a fake play on a real record), the grade,
 * and Fix 4's move reader on synthetic frames. One short real play (a flat game and the generated league's first week, V8, AM-23's tree: the
 * engine refuses PACE until P29) is shared and takes about ten seconds. Nothing under PACE is played here.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PocketPlacesPayload } from "@ff/contracts";
import { AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { isAnyArmId } from "../src/pocket/arms.js";
import { buildDistanceArm, DISTANCE_START_DIALS, isDistanceArmId } from "../src/pocket/distanceArms.js";
import { RELEASE_BINS } from "../src/metrics/collect.js";
import { P29_IN_CONTRACTS } from "../src/pocket/rules.js";
import { REAL, RELEASE_BINS as SELECTION_BINS } from "../src/pocket/selection.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { FULL_CORPUS } from "../src/pocket/step1.js";
import { step3StampOf } from "../src/pocket/step3.js";
import { preflightStep5b } from "../src/pocket/step5b.js";
import { DISTANCE_F1_FILE, readDistanceFits } from "../src/pocket/step5bDistance.js";
import { step7RecipeOf } from "../src/pocket/step7.js";
import {
  AM23_BESIDE,
  buildTuneArm,
  closedTuneWrites,
  F0_BOUNDS,
  F0_TARGET_YARDS,
  fittedTune,
  gradeTune,
  pickHorizon,
  planTune,
  playTuneArm,
  readTuneFits,
  runTune,
  runTuneDigests,
  runTuneF0,
  runTuneF2,
  TUNE_CONE_FREE_BASE,
  TUNE_DIRTY_REFUSAL,
  TUNE_F0_FILE,
  TUNE_F2_GRID,
  TUNE_F2_PLAYED,
  TUNE_GRID_IDS,
  tuneCacheDir,
  tuneCommand,
  tuneGateRefusal,
  tuneGateState,
  tuneGateWaits,
  tuneMeasuresOf,
  renderTuneReport,
  type TuneGateState,
  type TunePlay,
  type TuneRecord,
} from "../src/pocket/step5bTune.js";
import { emptyTuneFold, foldTunePlay, tuneMovesOf, type TuneFrames } from "../src/pocket/tuneReaders.js";

const PKG = fileURLToPath(new URL("..", import.meta.url));
const ENV = { fingerprint: "fnv1a:tuneprint", commit: "test", dirty: false, node: process.version };
const GRANT = { P29: true } as const;
let pre: ReturnType<typeof preflightStep5b>;
let real: TuneRecord;
let tmp: string;

beforeAll(() => {
  tmp = mkdtempSync(join(tmpdir(), "am24-"));
  pre = preflightStep5b(resolve(PKG, FILED_PATH), resolve(PKG, AMENDMENTS_PATH));
  real = playTuneArm("V8", 1, ENV, { corpus: { flatFirst: 1, genThroughWeek: 1 }, amendments: pre.digest, classify: pre.guard.classify, arm: buildDistanceArm("V8", DISTANCE_START_DIALS) });
}, 120000);
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

/** The committed tree with P29 granted on both sides. */
const open = (): TuneGateState => ({ ...tuneGateState(), p29: { engine: true, mirror: true } });

describe("AM-24's gate", () => {
  it("on the committed tree waits for P29 alone, while the flags are false", () => {
    const waits = tuneGateWaits(tuneGateState());
    if (P29_IN_CONTRACTS) expect(waits).toEqual([]);
    else {
      expect(waits).toHaveLength(1);
      expect(waits[0]).toMatch(/^\(3\) contracts edit P29, the owner's typed yes/);
    }
    expect(tuneGateState().p29.engine).toBe(tuneGateState().p29.mirror);
    expect(tuneGateWaits(open())).toEqual([]);
  });
  it("waits by number on each missing condition", () => {
    const st = open();
    const w = (x: Partial<TuneGateState>): string => tuneGateWaits({ ...st, ...x }).join(" ");
    expect(w({ viewDigest: "fnv1a:00000000" })).toMatch(/\(1\).*append-only/);
    expect(w({ go: undefined as never })).toMatch(/\(1\) the owner's word of 2026-12-24T17:53:47Z/);
    expect(w({ go: { ...st.go!, words: "Keep it and move on" } })).toMatch(/\(1\) the owner's word on file/);
    expect(w({ go: { ...st.go!, answeredAt: "2026-12-24T17:53:48Z" } })).toMatch(/\(1\)/);
    expect(w({ petitions: { ...st.petitions, P28C: false } })).toMatch(/\(2\).*P28C/);
    expect(w({ lifted: false })).toMatch(/STEP7_ON_L_BUILT/);
    expect(w({ p29: { engine: true, mirror: false } })).toMatch(/\(3\)/);
    expect(w({ p29: { engine: false, mirror: true } })).toMatch(/\(3\)/);
    expect(w({ p29: { engine: undefined, mirror: true } })).toMatch(/unreadable/);
    expect(w({ digestsHold: { s6: false, s7: true } })).toMatch(/\(4\) POCKET_1_S6_DIGEST/);
    expect(w({ firstPassFinal: false })).toMatch(/\(5\) the first pass/);
    expect(w({ am23: { final: false, winner: "V9" } })).toMatch(/\(5\) AM-23's records final/);
    expect(w({ am23: { final: true, winner: "V8" } })).toMatch(/pick is V9/);
    expect(tuneGateRefusal({ ...st, lifted: false })).toMatch(/^ADR-089 step 5b \(AM-24\): refused before anything plays/);
  });
  it("refuses the command, the run and the digests before anything plays or is written", async () => {
    const shut: TuneGateState = { ...open(), p29: { engine: false, mirror: false } };
    await expect(tuneCommand({ step: "5b", tune: true, fit: "F0" }, () => undefined, shut)).rejects.toThrow(/contracts edit P29/);
    const base = { env: ENV, filedPath: resolve(PKG, FILED_PATH), amendmentsPath: resolve(PKG, AMENDMENTS_PATH), cacheParent: join(tmp, "never") };
    expect(() => runTune({ ...base, gate: shut })).toThrow(/contracts edit P29/);
    expect(() => runTuneDigests({ filedPath: base.filedPath, amendmentsPath: base.amendmentsPath, node: "n", gate: shut })).toThrow(/contracts edit P29/);
    expect(() => runTune({ ...base, gate: open(), fits: {} })).toThrow(/waits for F0's record/);
    expect(() => runTune({ ...base, gate: open(), corpus: {} } as never)).toThrow(/full corpus only/);
    expect(existsSync(join(tmp, "never"))).toBe(false);
  });
  it("refuses a dirty tree", () => {
    expect(() => tuneCacheDir(join(tmp, "d"), { ...ENV, dirty: true })).toThrow(TUNE_DIRTY_REFUSAL);
  });
  it("refuses a --report or --out over AM-23's final records, the first pass's and the tune fit records", () => {
    for (const out of ["reports/adr-089-step5b.distance.json", "reports/adr-089-step5b.first-pass.json", "reports/adr-089-step5b.distance.f1.json", TUNE_F0_FILE]) expect(closedTuneWrites({ out }, PKG, PKG), out).not.toEqual([]);
    expect(closedTuneWrites({ out: join(tmp, "x.json") }, PKG, PKG)).toEqual([]);
  });
});

describe("AM-24's arms", () => {
  const dials = { extraYards: -0.5, pressureFeltSeconds: 0.9 };
  it("are AM-23's tree with PACE, the dials, F1's cone kept, on clocks 3 to 10", () => {
    expect(TUNE_GRID_IDS).toEqual(["T3", "T4", "T5", "T6", "T7", "T8", "T9", "T10"]);
    expect(TUNE_CONE_FREE_BASE).toBe(readDistanceFits(PKG).f1!.fitted.coneFreeBase);
    for (const id of TUNE_GRID_IDS) {
      const a = buildTuneArm(id, dials, { petitions: GRANT });
      expect(a.tunables.passRush.repClock?.fullExpressionSeconds).toBe(Number(id.slice(1)));
      expect(a.tunables.pocket.places!.pressure).toMatchObject({ feltStart: "PACE", feltExtraYards: -0.5, pressureFeltSeconds: 0.9 });
      expect(a.tunables.pocket.sight!.cone!.free.base).toBe(87.5);
      expect(a.tunables.pocket.places!.push).toBeDefined();
      expect(a.tunables.pocket.places!.giveGround).toBeDefined();
      expect(isAnyArmId(id), id).toBe(false);
      expect(isDistanceArmId(id), id).toBe(false);
    }
  });
  it("leave AM-23's arms as they were (no feltStart) and are refused without P29 while the mirror is false", () => {
    expect(buildDistanceArm("V8", DISTANCE_START_DIALS).tunables.pocket.places!.pressure).not.toHaveProperty("feltStart");
    if (!P29_IN_CONTRACTS) expect(() => buildTuneArm("T8", dials)).toThrow(/petition P29/);
  });
  it("hold the engine's bounds on the extra yards under PACE, and TOP stays positive", () => {
    for (const extraYards of [-1, 0, 2]) expect(() => buildTuneArm("T8", { ...dials, extraYards }, { petitions: GRANT })).not.toThrow();
    for (const extraYards of [-1.01, 2.01]) expect(() => buildTuneArm("T8", { ...dials, extraYards }, { petitions: GRANT })).toThrow(/under feltStart PACE must be in \[-1, 2\]/);
    expect(() => buildTuneArm("T8", { ...dials, extraYards: Number.NaN }, { petitions: GRANT })).toThrow(/finite/);
  });
});

describe("the plan and the parser", () => {
  it("plans 16 arm-sets and shards them without overlap", () => {
    const shards = [1, 2, 3].map((index) => planTune({ shard: { index, count: 3 } }).mine);
    expect(shards.flat()).toHaveLength(16);
    expect(new Set(shards.flat().map((t) => `${t.id}.${String(t.seedSet)}`)).size).toBe(16);
    expect(() => planTune({ arms: ["V8"] })).toThrow(/not in the tune round/);
  });
  it("parses the tune commands and refuses what they do not take", () => {
    const p = (...a: string[]): unknown => parsePocketArgs(["--step", "5b", ...a], "/");
    expect(p("--tune", "--fit", "F0")).toMatchObject({ tune: true, fit: "F0" });
    expect(p("--tune", "--fit", "F2", "--shard", "1/3")).toMatchObject({ fit: "F2", shard: { index: 1, count: 3 } });
    expect(p("--tune", "--fit", "F2", "--refit")).toMatchObject({ fit: "F2", refit: true });
    expect(p("--tune", "--shard", "2/3", "--arms", "T3,T9")).toMatchObject({ tune: true, arms: ["T3", "T9"] });
    expect(p("--tune", "--digests", "--out", "x.json")).toMatchObject({ tune: true, digests: true });
    expect(() => p("--tune", "--fit", "F1")).toThrow(/F0 or F2/);
    expect(() => p("--tune", "--fit", "F0", "--shard", "1/2")).toThrow(/takes only/);
    expect(() => p("--tune", "--fit", "F0", "--refit")).toThrow(/--fit F2 --refit/);
    expect(() => p("--tune", "--distance")).toThrow(/two passes/);
    expect(() => p("--tune", "--arms", "V8")).toThrow(/not a tune arm/);
    expect(() => p("--fit", "F0")).toThrow(/--distance\) or the tune round/);
    // AM-23's commands parse as before.
    expect(p("--distance", "--fit", "F1")).toMatchObject({ distance: true, fit: "F1" });
    expect(p("--distance", "--fit", "F2", "--refit")).toMatchObject({ refit: true });
    expect(p("--distance", "--shard", "2/3")).toMatchObject({ distance: true });
    expect(() => p("--distance", "--fit", "F0")).toThrow(/F0 is AM-24's/);
    expect(() => p("--distance", "--fit", "F2", "--shard", "1/2")).toThrow(/takes only/);
  });
});

/** A fake play on the real record: the engaged moment's distance set by the arm's extra yards. */
/** The real record stamped as the arm and corpus asked, so the cache takes it. */
const stamped = (id: string, set: 1 | 2, env: Parameters<TunePlay>[2], o: Parameters<TunePlay>[3]): TuneRecord =>
  ({ ...real, stamp: step3StampOf(id as never, set, env as never, o.amendments, o.corpus ?? FULL_CORPUS, o.arm as never), step7: step7RecipeOf(o.arm as never) }) as unknown as TuneRecord;

const curve = (distanceAt: (extra: number) => number, seen: number[] = []): TunePlay => (id, set, env, o) => {
  expect(id).toBe("TF0");
  const extra = o.arm.tunables.pocket.places!.pressure!.feltExtraYards;
  seen.push(extra);
  const gen = { ...real.distance.gen, momentDistanceEngaged: [distanceAt(extra)], stream: synthStream() };
  return { ...stamped(id, set, env, o), distance: { flat: real.distance.flat, gen } };
};

/** A scorable new-count curve `off` points above the real one in every bin. */
const newCountAt = (off: number): unknown => Object.fromEntries(SELECTION_BINS.map((b, i) => [b, { attempts: 1000, pressured: Math.round(10 * (REAL.pressuredRaw[i]! + off)), a: 0, b: 0, c: 0, bailOnly: 0, physical: 0 }]));
/** The real record's physical curve given every bin's attempts to match `newCountAt`, so the grade faults nothing and scores. */
const scorable = (r: TuneRecord, off: number): TuneRecord => {
  const curve1000 = Object.fromEntries(SELECTION_BINS.map((b, i) => [b, { pressured: Math.round(10 * REAL.pressuredRaw[i]!), attempts: 1000 }]));
  const s5 = { flat: { ...r.s5.flat, curve: curve1000 }, gen: { ...r.s5.gen, curve: curve1000 } };
  return { ...r, s5, s5b: { newCount: { flat: newCountAt(off), gen: newCountAt(off) } } } as unknown as TuneRecord;
};

/** A stream with every release bin filled, so the re-read scores at every grid value. */
function synthStream(): TuneRecord["distance"]["gen"]["stream"] {
  const out: { r: number | null; s: [number, number, number | null, number | null][] }[] = [];
  RELEASE_BINS.forEach((b, bi) => {
    const r = Number.isFinite(b.lo) ? b.lo + 0.05 : b.hi - 0.5;
    for (let i = 0; i < 60; i += 1) out.push({ r, s: [[0.5, 0, null, i < (60 * (bi + 1)) / 8 ? 0.3 + 0.012 * ((i * 7) % 60) : null]] });
  });
  return out as never;
}

const fitBase = (name: string): { env: typeof ENV; amendments: string; classify: never; cacheParent: string; pkgRoot: string; petitions: typeof GRANT } => ({ env: ENV, amendments: pre.digest, classify: pre.guard.classify as never, cacheParent: join(tmp, name, "cache"), pkgRoot: join(tmp, name), petitions: GRANT });

describe("F0 (halving the extra yards to 2.3 yd)", () => {
  it("halves on [-1, 2] from 0.5, stops at a bracket of 0.125 yd, takes the nearest step and writes once", () => {
    const seen: number[] = [];
    // the distance falls as the yards rise: 2.3 exactly at 0.2
    const res = runTuneF0({ ...fitBase("f0a"), play: curve((e) => 2.3 + (0.2 - e), seen) });
    expect(seen[0]).toBe(0.5);
    expect(seen.slice(1)).toEqual([-0.25, 0.125, 0.3125, 0.21875]);
    expect(res.played).toBe(5);
    expect(res.record.fitted.extraYards).toBe(0.21875);
    expect(res.record.boundReached).toBeNull();
    expect(existsSync(join(tmp, "f0a", TUNE_F0_FILE))).toBe(true);
    expect(() => runTuneF0({ ...fitBase("f0a"), play: curve(() => 1) })).toThrow(/is recorded/);
  });
  it("plays the end a one-sided run points to, and records BOUND REACHED only when the end does not cross", () => {
    const high: number[] = [];
    const up = runTuneF0({ ...fitBase("f0b"), play: curve(() => 3, high) });
    expect(high.at(-1)).toBe(F0_BOUNDS.hi);
    expect(high).toHaveLength(6);
    expect(up.record.boundReached).toBe("high");
    const low: number[] = [];
    const down = runTuneF0({ ...fitBase("f0c"), play: curve(() => F0_TARGET_YARDS, low) });
    expect(low.at(-1)).toBe(F0_BOUNDS.lo);
    expect(down.record.boundReached).toBe("low");
    const near = runTuneF0({ ...fitBase("f0d"), play: curve((e) => (e >= 1.97 ? 2.0 : 2.6)) });
    expect(near.record.boundReached).toBeNull();
    expect(near.record.steps.at(-1)!.extraYards).toBe(2);
  });
});

describe("F2 (every distinct horizon on the new count)", () => {
  /** A fake play whose new-count curve is the real one at 0.9 s and moves away from it on either side. */
  const horizons = (seen: number[]): TunePlay => (id, set, env, o) => {
    expect(id).toBe("TF2");
    const h = o.arm.tunables.pocket.places!.pressure!.pressureFeltSeconds;
    seen.push(h);
    return scorable(stamped(id, set, env, o), Math.abs(h - 0.9) * 40);
  };
  it("waits for F0, plays the 11 values (shards first), picks the least new-count loss and writes once", () => {
    expect(TUNE_F2_GRID).toHaveLength(21);
    expect([TUNE_F2_GRID[0], TUNE_F2_GRID.at(-1)]).toEqual([0.5, 1.5]);
    expect(TUNE_F2_PLAYED).toEqual([0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5]);
    expect(() => runTuneF2({ ...fitBase("f2a") })).toThrow(/waits for F0's record/);
    runTuneF0({ ...fitBase("f2a"), play: curve((e) => 2.3 + (0.2 - e)) });
    const seen: number[] = [];
    const shard = runTuneF2({ ...fitBase("f2a"), play: horizons(seen), shard: { index: 1, count: 2 } });
    expect(shard.record).toBeUndefined();
    expect(shard.played).toBe(6);
    const res = runTuneF2({ ...fitBase("f2a"), play: horizons(seen) });
    expect([res.played, res.cached]).toEqual([5, 6]);
    expect(seen.slice().sort((a, b) => a - b)).toEqual(TUNE_F2_PLAYED);
    expect(res.record!.fitted.pressureFeltSeconds).toBe(0.9);
    expect(res.record!.values).toHaveLength(11);
    expect(res.record!.reread.losses).toHaveLength(21);
    expect(res.record!.extraYards).toBe(0.21875);
    expect(() => runTuneF2({ ...fitBase("f2a"), play: horizons([]) })).toThrow(/is recorded/);
    expect(fittedTune(readTuneFits(join(tmp, "f2a")))).toEqual({ extraYards: 0.21875, pressureFeltSeconds: 0.9 });
  });
  it("breaks a tie toward 1.0 then the larger, and refuses an unscorable value", () => {
    expect(pickHorizon([{ pressureFeltSeconds: 0.5, newCountLoss: 0.1 }, { pressureFeltSeconds: 0.9, newCountLoss: 0.1 }, { pressureFeltSeconds: 1.1, newCountLoss: 0.1 }]).pressureFeltSeconds).toBe(1.1);
    expect(() => pickHorizon([{ pressureFeltSeconds: 0.5, newCountLoss: null }])).toThrow(/scorable/);
  });
  it("refuses the grid without both fits, and F2 made at other yards", () => {
    expect(() => fittedTune({})).toThrow(/F0's record/);
    expect(() => fittedTune({ f0: { fitted: { extraYards: 0 } } as never })).toThrow(/F2's record/);
    expect(() => fittedTune({ f0: { fitted: { extraYards: 0 } } as never, f2: { extraYards: 0.5, fitted: { pressureFeltSeconds: 1 } } as never })).toThrow(/not F0's/);
  });
});

describe("the run and the grade, with a fake play that stamps like the full corpus", () => {
  const fits = {
    f0: { fitted: { extraYards: 0, step: 1, distance: 2.3, gap: 0 }, steps: [1], boundReached: null },
    f2: { extraYards: 0, fitted: { pressureFeltSeconds: 0.9, newCountLoss: 0.1 }, values: [], reread: { pick: 0.9 } },
  } as never;
  const fake: TunePlay = (id, set, env, o) => scorable(stamped(id, set, env, { ...o, corpus: FULL_CORPUS }), Number(id.slice(1)));
  it("plays the shards, grades 16 arm-sets, and prints the pick's table, both move readings and the real numbers", () => {
    const base = { env: ENV, filedPath: resolve(PKG, FILED_PATH), amendmentsPath: resolve(PKG, AMENDMENTS_PATH), fits, gate: open(), petitions: GRANT, play: fake, cacheParent: join(tmp, "grid"), thirds: () => ({ mobility: {}, step7: {} }) as never };
    const a = runTune({ ...base, shard: { index: 1, count: 2 } });
    expect([a.played.length, a.graded, a.remaining.length]).toEqual([8, false, 8]);
    const report = join(tmp, "t.md");
    const out = join(tmp, "t.json");
    const b = runTune({ ...base, shard: { index: 2, count: 2 }, report, out });
    expect(b.graded).toBe(true);
    expect(b.grade!.rows).toHaveLength(8);
    expect(b.grade!.faults).toEqual([]);
    const text = readFileSync(report, "utf8");
    expect(text).toMatch(/the tune round \(AM-24\)/);
    expect(text).toMatch(/hit or sack per pressured %/);
    expect(text).toMatch(/AM-23's rows \(set to 0\.05 yd, a move 0\.5 yd\): blocked man/);
    expect(text).toMatch(/Fix 4/);
    expect(text).toContain(String(AM23_BESIDE.v9GenSet1));
    expect(text).toContain(DISTANCE_F1_FILE);
    expect(JSON.parse(readFileSync(out, "utf8")).format).toBe("adr-089-step5b-tune-measures/v1");
    const am23 = JSON.parse(readFileSync(join(PKG, "reports/adr-089-step5b.distance.json"), "utf8")) as { rows: { id: string; lossNew: { gen1: number } }[] };
    expect(am23.rows.find((r) => r.id === "V9")!.lossNew.gen1).toBeCloseTo(AM23_BESIDE.v9GenSet1, 4);
    expect(am23.rows.find((r) => r.id === "V8")!.lossNew.gen1).toBeCloseTo(AM23_BESIDE.v8GenSet1, 4);
  }, 60000);
  it("waits for the pick without the whole grid", () => {
    const g = gradeTune({ records: new Map() });
    expect(g.pick).toBeUndefined();
    expect(g.waits.join(" ")).toMatch(/T3 to T10/);
    expect(renderTuneReport(g, { fingerprint: "f", commits: [], node: "n", amendments: "a", fits: {} })).toMatch(/F0 is not recorded/);
    expect(tuneMeasuresOf(g, { fingerprint: "f", amendments: "a", fits: {} })).toBeTruthy();
  });
});

describe("Fix 4's reader on synthetic frames", () => {
  type R = { state: "ENGAGED" | "FREE"; d: number; felt?: number };
  const frame = (seconds: number, y: number, rushers: R[], x = 0): PocketPlacesPayload =>
    ({ seconds, qb: { x, y }, rushers: rushers.map((r, i) => ({ rusher: `r${String(i)}`, state: r.state, distanceYards: r.d, ...(r.felt === undefined ? {} : { feltSeconds: r.felt }) })) }) as unknown as PocketPlacesPayload;
  const run = (p: TuneFrames): ReturnType<typeof tuneMovesOf> => {
    const fold = emptyTuneFold();
    foldTunePlay(fold, p);
    return tuneMovesOf(fold);
  };
  const free = (d: number): R[] => [{ state: "FREE", d }];

  it("counts a set frame only from 1.5 s and under 0.75 yd since the last, and a move by 1.5 yd or a decision on the tick", () => {
    const still = [frame(0.5, -7, free(4.5)), frame(1.0, -7, free(4.5)), frame(1.5, -7, free(4.5)), frame(2.0, -7, free(4.5)), frame(2.5, -5.5, free(4.5))];
    // 1.5 s: set, next moved 0; 2.0 s: set, next moved 1.5 yd; 2.5 s: moved 1.5 since the last, not set
    const m = run({ frames: still, decisions: [], out: undefined });
    expect(m.setFrames).toBe(2);
    expect(m.freeN).toEqual([0, 0, 2, 0, 0]);
    expect(m.freePercent[2]).toBe(50);
    const d = run({ frames: still, decisions: [{ tick: 1.5, choice: "STEP_UP" }], out: undefined });
    expect(d.freePercent[2]).toBe(100);
    expect(run({ frames: still, decisions: [{ tick: 1.5, choice: "HOLD" }], out: undefined }).freePercent[2]).toBe(50);
  });
  it("leaves out frames with the ball out within 0.5 s, and counts a frame with nothing to read a move from", () => {
    const fs = [frame(1.0, -7, free(2.5)), frame(1.5, -7, free(2.5)), frame(2.0, -7, free(2.5))];
    expect(run({ frames: fs, decisions: [], out: 2.0 }).setFrames).toBe(0);
    const open = run({ frames: fs, decisions: [], out: undefined });
    expect([open.setFrames, open.noNext]).toEqual([1, 1]);
  });
  it("splits free and blocked rows as the real script does: the other kind within 6 yd excludes the frame, bins closed above", () => {
    const fs = (rushers: R[]): PocketPlacesPayload[] => [frame(1.0, -7, rushers), frame(1.5, -7, rushers), frame(2.0, -7, rushers)];
    const at = (rushers: R[]): ReturnType<typeof tuneMovesOf> => run({ frames: fs(rushers), decisions: [], out: 10 });
    expect(at([{ state: "FREE", d: 3 }]).freeN).toEqual([1, 0, 0, 0, 0]);
    expect(at([{ state: "FREE", d: 3 }, { state: "ENGAGED", d: 6 }]).freeN).toEqual([0, 0, 0, 0, 0]);
    expect(at([{ state: "FREE", d: 3 }, { state: "ENGAGED", d: 6.1 }]).freeN).toEqual([1, 0, 0, 0, 0]);
    expect(at([{ state: "ENGAGED", d: 8 }]).blockedN).toEqual([0, 0, 0, 0, 1]);
    expect(at([{ state: "ENGAGED", d: 5 }, { state: "FREE", d: 5 }]).blockedN).toEqual([0, 0, 0, 0, 0]);
  });
  it("reads the lap row's stay, step up, give ground and slide as shares of the rest, with the real depth and side cuts", () => {
    const man: R[] = [{ state: "ENGAGED", d: 2 }];
    const lap = (dy: number, dx: number, out = 10, choice?: string): ReturnType<typeof tuneMovesOf> =>
      run({ frames: [frame(1.0, -7, man), frame(1.5, -7, man), frame(2.0, -7 + dy, man, dx)], decisions: choice === undefined ? [] : [{ tick: 1.5, choice }], out });
    expect(lap(0.5, 0).lap.ofRest["STEP_UP"]).toBe(100);
    expect(lap(-0.5, 0).lap.ofRest["GIVE_GROUND"]).toBe(100);
    expect(lap(0, 1).lap.ofRest["SLIDE"]).toBe(100);
    expect(lap(0.4, 0.9).lap.ofRest["STAY"]).toBe(100);
    expect(lap(0, 0, 10, "SIDESTEP").lap.ofRest["SLIDE"]).toBe(100);
    expect(lap(0, 0, 2.0).lap).toMatchObject({ n: 2, ballOutPercent: 100 });
  });
  it("reads an5's own population at the engaged pressure moment", () => {
    const felt: R[] = [{ state: "ENGAGED", d: 2.3, felt: 0.4 }];
    const m = run({ frames: [frame(0.5, -3, felt), frame(1.0, -2.4, felt)], decisions: [], out: 10 });
    expect(m.lapAtMoment).toMatchObject({ n: 1 });
    expect(m.lapAtMoment.ofRest["STEP_UP"]).toBe(100);
    expect(run({ frames: [frame(0.5, -3, [{ state: "FREE", d: 2, felt: 0.4 }]), frame(1.0, -3, [])], decisions: [], out: 10 }).lapAtMoment.n).toBe(0);
  });
  it("folds a real week's frames", () => {
    const m = tuneMovesOf(real.tune.gen);
    expect(m.setFrames).toBeGreaterThan(0);
  });
});
