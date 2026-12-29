/**
 * ADR-089's timing lane (`src/pocket/timing*.ts`; M.34, AM-32): the filed checks, the arms, the fit's update and keep rules,
 * the constructs on synthetic streams, the paced proofs (P34), the clauses' bands, the grade's verdicts and replay, the
 * refusals and R-1's shape. Real plays are cut corpora with stand-in route times; the grade's records are played records
 * copied to the eight arm-sets and edited. No fit, arm, digest or grade of record is made.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import { DEFAULT_TUNABLES, type Tunables } from "@ff/engine";
import { stableDigest } from "../src/harness/digest.js";
import { CLAUSES, TIMING_CLAUSES } from "../src/pocket/bands.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { POCKET_1_S9T_PINS, POCKET_1_S9W_PINS } from "../src/pocket/namedPins.js";
import { checkStamp, ENGINE_RULES, overlayDigestOf, POCKET_1_S9T_TIMING, rulesTunables, timingBundle } from "../src/pocket/rules.js";
import { releaseInPacedWindow, s4Problems } from "../src/pocket/s4Stream.js";
import { sanitize } from "../src/pocket/step0.js";
import {
  buildTimingArm, readTimingFit, TIMING_ARM_IDS, TIMING_FIT_FORMAT, TIMING_NAMED_ARM, TIMING_NO_FIT_REFUSAL, TIMING_PARTS, timingBlockOf, timingNamed,
  type ReadySeconds, type TimingArmId, type TimingFitRecord,
} from "../src/pocket/timingArms.js";
import { parseTimingArgs, timingCommand, timingPins, timingRecordsExistRefusal, TIMING_NO_PINS_REFUSAL } from "../src/pocket/timingCommand.js";
import { fitClassesOf, fitLossOf, iterateTimingFit, nextReadySeconds, runTimingFit, TIMING_FIT_DIRTY_REFUSAL } from "../src/pocket/timingFit.js";
import { airBinOf, emptyTimingFold, foldTimingGame, R97_FIRST, timingKeyOk, type TimingFold } from "../src/pocket/timingFold.js";
import {
  checkValue, gradedRowsT, gradeTiming, lapRow, passesTimingCheck, recordKeyT, renderTimingReport, replayProblemsT, starterSpreads, timingFaultsOf,
  timingSums, timingStarters, type WindowArmsJson,
} from "../src/pocket/timingGrade.js";
import {
  planTiming, playTimingArm, preflightTiming, runTiming, runTimingDigests, timingArmsAt, TIMING_DIRTY_REFUSAL, type TimingPreflight, type TimingRecord,
} from "../src/pocket/timingRun.js";
import { buildWindowArm } from "../src/pocket/windowArms.js";
import { windowShown, type TermDials } from "../src/pocket/windowGrade.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "timing-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const CORPUS = { flatFirst: 4, genThroughWeek: 1 };
const SETS = [1, 2] as const;
const LEAGUES = ["flat", "gen"] as const;
/** The route times the plays use: `pocket-1.s9t`'s, the fit's kept ones, which the named arm alone may play. */
const READY: ReadySeconds = POCKET_1_S9T_TIMING.pace.readySeconds;

/** A fit record as the fit would write it, at stand-in times. */
function standInFit(overlayDigest: string): TimingFitRecord {
  const classes = Object.fromEntries(["QUICK", "SHORT", "INTERMEDIATE", "DEEP"].map((c) => [c, { n: 1, ours: 2, target: 2 }])) as TimingFitRecord["plays"][number]["classes"];
  return {
    format: TIMING_FIT_FORMAT, entry: "AM-32", filedDigest: "x", amendments: "y", fingerprint: "test", commit: "abc",
    at: { arm: "X3", league: "gen", seedSet: 1 }, start: READY, maxPlays: 4,
    plays: [{ k: 1, readySeconds: READY, classes, bins: [], loss: 0, overlayDigest, tunablesDigest: "t" }],
    kept: { k: 1, readySeconds: READY, loss: 0 },
  };
}

let preflight: TimingPreflight;
let fit: TimingFitRecord;
let played: Record<TimingArmId, TimingRecord>;
let records: Map<string, TimingRecord>;
let window: WindowArmsJson;
let W: TermDials;

beforeAll(() => {
  preflight = preflightTiming();
  const x3 = buildTimingArm("X3", { feel: preflight.pre.feel, outs: preflight.pre.step6Answers, readySeconds: READY });
  fit = standInFit(x3.digest);
  const armOf = timingArmsAt(preflight, fit);
  W = armOf("X0").tunables.qb.window;
  played = Object.fromEntries(TIMING_ARM_IDS.map((id) => [id, playTimingArm(armOf(id), 1, { env: ENV, preflight, corpus: CORPUS })])) as Record<TimingArmId, TimingRecord>;
  records = new Map();
  for (const id of TIMING_ARM_IDS) for (const s of SETS) records.set(recordKeyT(id, s), structuredClone(played[id]));
  const z4 = sanitize({
    league: { flat: windowShown(played.X0 as never, "flat", W), gen: windowShown(played.X0 as never, "gen", W) },
    metrics: { flat: judgmentMetrics(played.X0.judgment.flat), gen: judgmentMetrics(played.X0.judgment.gen) },
  });
  window = JSON.parse(JSON.stringify({ "Z4.set1": z4, "Z4.set2": z4 })) as WindowArmsJson;
}, 900_000);

describe("the filed checks (R103)", () => {
  it("states the eight lines apart from the step-0 clauses", () => {
    expect(TIMING_CLAUSES.map((c) => [c.id, c.lo, c.hi])).toEqual([
      ["s9t.under2", 18, 34], ["s9t.over35", 10, 22], ["s9t.firstRead", undefined, 0.15], ["s9t.noBlitzPressure", 23, 30],
      ["s9.blitz.pressure", 8, 16], ["s9.blitz.p2s", -3, 3], ["s9t.hitOrSack", 40, 58], ["s9t.noBlitzSacks", 5, 7.5],
    ]);
    expect(CLAUSES.some((c) => c.id.startsWith("s9t."))).toBe(false);
  });

  it("takes each edge as a pass", () => {
    for (const [id, inside, outside] of [["s9t.under2", [18, 34], [17.9, 34.1]], ["s9t.over35", [10, 22], [9.9, 22.1]], ["s9t.firstRead", [0, 0.15], [0.151]], ["s9.blitz.p2s", [-3, 3], [-3.1, 3.1]]] as const) {
      for (const v of inside) expect(passesTimingCheck(id, v), `${id} ${String(v)}`).toBe(true);
      for (const v of outside) expect(passesTimingCheck(id, v), `${id} ${String(v)}`).toBe(false);
    }
  });
});

describe("the arms (R102)", () => {
  it("has X0 as pocket-1.s9w's own tree, and X1 to X3 one switch apart on it", () => {
    const x0 = buildTimingArm("X0");
    expect(x0.rules).toBe("pocket-1.s9w");
    expect(x0.tunables).toBe(buildWindowArm("Z4").tunables);
    expect(x0.tunables).toBe(rulesTunables("pocket-1.s9w"));
    for (const id of ["X1", "X2", "X3"] as const) {
      const arm = buildTimingArm(id, { readySeconds: READY });
      expect(arm.rules).toBe(id === "X3" ? "pocket-1.s9t" : "pocket-1.s7");
      expect(arm.tunables.engineRules?.overlayDigest).toBe(overlayDigestOf(arm.tunables));
      const { engineRules: _a, ...mine } = arm.tunables;
      const { engineRules: _b, ...base } = x0.tunables;
      const { timing, ...pocket } = mine.pocket;
      expect(stableDigest({ ...mine, pocket })).toBe(stableDigest(base));
      expect(timing).toEqual({ pace: { on: TIMING_PARTS[id]!.pace, readySeconds: READY, lookSeconds: 0.6, spreadSeconds: 0.1, ratingSd: 10.9 }, hurry: { on: TIMING_PARTS[id]!.hurry } });
      expect(checkStamp(arm.tunables, arm.rules)).toBe(arm.tunables);
    }
    expect(timingBlockOf("X0", READY)).toBeUndefined();
    expect(stableDigest(buildTimingArm("X1", { readySeconds: READY }).tunables.pocket.timing?.pace.readySeconds)).toBe(stableDigest(READY));
  });

  it("names X3 pocket-1.s9t, the named bundle at the fit's route times, and X is no other lane's arm letter", () => {
    expect([TIMING_NAMED_ARM, timingNamed(), (ENGINE_RULES as readonly string[]).includes("pocket-1.s9t")]).toEqual(["X3", true, true]);
    const kept = readTimingFit()!.kept.readySeconds;
    const named = buildTimingArm("X3", { readySeconds: kept });
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s9t", rulesTunables("pocket-1.s9t")]);
    expect(buildTimingArm("X3", { readySeconds: kept, harness: true }).rules).toBe("pocket-1.s7");
    expect(() => buildTimingArm("X3", { readySeconds: { ...kept, QUICK: kept.QUICK + 0.1 } })).toThrow(/pocket-1\.s9t's block/);
    expect(timingPins()).toBe(POCKET_1_S9T_PINS);
    expect([POCKET_1_S9T_PINS.stamp.harnessArm, POCKET_1_S9T_PINS.stamp.tunablesDigest, POCKET_1_S9T_PINS.stamp.overlayDigest]).toEqual(
      [TIMING_NAMED_ARM, stableDigest(rulesTunables("pocket-1.s9t")), rulesTunables("pocket-1.s9t").engineRules!.overlayDigest],
    );
  });

  it("refuses the timing block under a name that is not the harness's, and with a leaf wrong", () => {
    const good = buildTimingArm("X3", { readySeconds: READY }).tunables;
    expect(() => timingBundle({ ...good.pocket.timing!, pace: { ...good.pocket.timing!.pace, lookSeconds: 0 } })).toThrow(/lookSeconds must be above 0/);
    expect(() => timingBundle({ ...good.pocket.timing!, pace: { ...good.pocket.timing!.pace, spreadSeconds: -1 } })).toThrow(/spreadSeconds/);
    expect(() => timingBundle({ pace: good.pocket.timing!.pace } as never)).toThrow(/exactly pace, hurry/);
  });

  it("refuses X1 to X3 until the fit is recorded", () => {
    const fitPath = join(tmp, "none.json");
    for (const id of ["X1", "X2", "X3"] as const) expect(() => buildTimingArm(id, { fitPath })).toThrow(TIMING_NO_FIT_REFUSAL);
    expect(() => buildTimingArm("X0", { fitPath })).not.toThrow();
    expect(readTimingFit(fitPath)).toBeUndefined();
    const bad = join(tmp, "bad.json");
    writeFileSync(bad, JSON.stringify({ ...fit, format: "x" }));
    expect(() => readTimingFit(bad)).toThrow(/not the timing step's fit record/);
    writeFileSync(bad, JSON.stringify(fit));
    expect(() => readTimingFit(bad)).toThrow(/not this build's/);
  });

  it("refuses a fit whose route times are not the named build's", () => {
    const moved = standInFit("fnv1a:00000000");
    const other = { ...moved, kept: { ...moved.kept, readySeconds: { ...READY, DEEP: READY.DEEP + 0.1 } } };
    expect(() => timingArmsAt(preflight, other)("X3")).toThrow(/pocket-1\.s9t's block/);
  });
});

describe("the route fit (R100)", () => {
  const cls = (o: Partial<Record<string, [number, number]>> = {}) =>
    Object.fromEntries(["QUICK", "SHORT", "INTERMEDIATE", "DEEP"].map((c) => [c, { n: 1, ours: o[c]?.[0] ?? 2, target: o[c]?.[1] ?? 2 }])) as TimingFitRecord["plays"][number]["classes"];
  const start: ReadySeconds = { QUICK: 1, SHORT: 1.5, INTERMEDIATE: 2, DEEP: 2.5 };

  it("moves each class by its target less ours, to the millisecond", () => {
    expect(nextReadySeconds(start, cls({ QUICK: [1.6, 2.0551], DEEP: [3, 2.8] }))).toEqual({ QUICK: 1.455, SHORT: 1.5, INTERMEDIATE: 2, DEEP: 2.3 });
    expect(() => nextReadySeconds(start, cls({ QUICK: [5, 2] }))).toThrow(/would be/);
  });

  it("plays at most four times and keeps the least loss, a tie to the earlier", () => {
    const losses = [0.5, 0.1, 0.1, 0.3];
    const r = iterateTimingFit(start, (k, at) => ({ k, readySeconds: at, classes: cls({ QUICK: [1.9, 2] }), loss: losses[k - 1]! }));
    expect(r.plays.map((p) => p.readySeconds.QUICK)).toEqual([1, 1.1, 1.2, 1.3]);
    expect(r.kept.k).toBe(2);
    const still = iterateTimingFit(start, (k, at) => ({ k, readySeconds: at, classes: cls(), loss: 0 }));
    expect(still.plays).toHaveLength(1);
  });

  it("targets each class's mean real time of its throws' bins, and refuses an empty class", () => {
    const fold = emptyTimingFold();
    for (const c of ["QUICK", "SHORT", "INTERMEDIATE", "DEEP"] as const) fold.classes[c] = { n: 2, sum: 4, target: 5 };
    const classes = fitClassesOf(fold);
    expect(classes.QUICK).toEqual({ n: 2, ours: 2, target: 2.5 });
    expect(fitLossOf(classes)).toBeCloseTo(1, 12);
    fold.classes.DEEP = { n: 0, sum: 0, target: 0 };
    expect(() => fitClassesOf(fold)).toThrow(/no first-read throw to a DEEP/);
  });

  it("refuses a dirty tree or a written record, caches each play, and writes the record once", () => {
    const out = join(tmp, "fit.json");
    const fakeArm = (at: ReadySeconds) => buildTimingArm("X3", { readySeconds: at, feel: preflight.pre.feel, outs: preflight.pre.step6Answers, harness: true });
    const fold = (): TimingFold => {
      const f = emptyTimingFold();
      for (const c of ["QUICK", "SHORT", "INTERMEDIATE", "DEEP"] as const) f.classes[c] = { n: 1, sum: 2, target: 2.25 };
      return f;
    };
    const opts = { env: ENV, amendments: "a", arm: fakeArm, start, cacheParent: join(tmp, "cache"), out, play: fold };
    expect(() => runTimingFit({ ...opts, env: DIRTY })).toThrow(TIMING_FIT_DIRTY_REFUSAL);
    const r = runTimingFit(opts);
    expect([r.played, r.cached, r.record.plays.length]).toEqual([4, 0, 4]);
    expect(r.record.plays.map((p) => p.readySeconds.QUICK)).toEqual([1, 1.25, 1.5, 1.75]);
    expect(r.record.plays[0]!.bins.map((b) => b.real)).toEqual([...R97_FIRST]);
    expect(r.record.kept.k).toBe(1);
    expect(() => runTimingFit(opts)).toThrow(/written once/);
    const again = runTimingFit({ ...opts, out: join(tmp, "fit2.json") });
    expect([again.played, again.cached]).toEqual([0, 4]);
  });
});

// --- the constructs -----------------------------------------------------------------------------------------------

let at = 0;
const ev = (type: string, payload: unknown, playId = "p1"): MatchEventEnvelope => ({ seq: at++, event: { type, playId, payload } }) as unknown as MatchEventEnvelope;
const ROUTES = [
  { receiver: "a", depthClass: "QUICK", airYards: -2 },
  { receiver: "b", depthClass: "SHORT", airYards: 5 },
  { receiver: "c", depthClass: "DEEP", airYards: 22 },
];
const startPayload = (readOrder: readonly string[], rushers: readonly string[] = ["de"]) => ({
  kind: "PASS_PLAY_V1",
  offense: { team: "H", quarterback: "qb", readSystem: "HALF_FIELD", call: "c", readOrder, routes: ROUTES, protection: [], availableBlockers: [] },
  defense: { team: "A", call: "d", rush: rushers.map((r) => ({ rusher: r, move: "BULL", alignment: "EDGE" })), shownRush: [], stunts: [], coverage: "x", assignments: [] },
  situation: { down: 1, distance: 10, ballOn: 25, clockSeconds: 100 },
  snap: { offense: [] },
});
const POSITIONS: Record<string, Position> = { de: "DE", lb: "MLB", qb: "QB" };
/** One play's events: PLAY_START, then `body` (each with its own tick TICK). */
const play = (id: string, readOrder: readonly string[], body: readonly (readonly [string, unknown])[], rushers?: readonly string[]): MatchEventEnvelope[] =>
  [ev("PLAY_START", startPayload(readOrder, rushers), id), ...body.map(([t, p]) => ev(t, p, id))];
const throwAt = (target: string, release?: number) => ["THROW", { target, ...(release === undefined ? {} : { releaseSeconds: release }) }] as const;
const foldOf = (events: MatchEventEnvelope[]): TimingFold => {
  const f = emptyTimingFold();
  foldTimingGame(f, events, DEFAULT_TUNABLES, (id) => POSITIONS[id]);
  return f;
};

describe("the constructs (R103)", () => {
  const tick = (t: number) => ["TICK", { tick: t }] as const;

  it("bins air yards at the lines, a route below 0 in none", () => {
    expect([-1, 0, 4.9, 5, 10, 15, 19.9, 20, 45].map(airBinOf)).toEqual([-1, 0, 0, 1, 2, 3, 3, 4, 4]);
  });

  it("takes a first read as the read order's first man, not after an escape or as a checkdown; a later man is a second", () => {
    const events = [
      ...play("p1", ["b", "c"], [tick(2), throwAt("b", 1.85)]),
      ...play("p2", ["b", "c"], [tick(3), throwAt("c", 2.9)]),
      ...play("p3", ["b", "c"], [tick(3), ["QB_DECISION", { choice: "CHECKDOWN", target: "b" }], throwAt("b", 3.1)]),
      ...play("p4", ["b", "c"], [tick(3), ["QB_PURSUIT", { sinceTick: 2 }], tick(4), throwAt("b")]),
      ...play("p5", ["a", "b"], [tick(1), throwAt("a", 1.2)]),
      ...play("p6", ["b"], [tick(2), ["THROWAWAY", { cause: "x" }]]),
      ...play("p7", ["b"], [tick(2), throwAt("c", 2.5)]),
    ];
    const f = foldOf(events);
    const t = timingSums(f.games);
    expect(t.first.map((x) => [x.n, x.sum])).toEqual([[0, 0], [1, 1.85], [0, 0], [0, 0], [0, 0]]);
    expect(t.second.map((x) => [x.n, x.sum])).toEqual([[0, 0], [0, 0], [0, 0], [0, 0], [1, 2.9]]);
    expect(f.classes.SHORT).toEqual({ n: 1, sum: 1.85, target: R97_FIRST[1] });
    const c = t.groups.ALL;
    // 7 attempts: releases 1.85, 2.9, 3.1, 4 (on the run, its tick), 1.2, 2 (the throwaway's tick), 2.5.
    expect([c.dropbacks, c.attempts, c.under2, c.over35, c.aimed, c.checkdowns]).toEqual([7, 7, 2, 1, 6, 1]);
    expect(c.release).toBeCloseTo(17.55, 9);
    expect(c.checkdownRelease).toBeCloseTo(3.1, 9);
    expect(f.passers["qb"]!.dropbacks).toBe(7);
  });

  it("splits by blitzer (a rusher not on the defensive line) and counts one hit a play on a thrown ball", () => {
    const events = [
      ...play("p1", ["b"], [tick(2), ["QB_HIT", { phase: "ARRIVAL" }], ["QB_HIT", { phase: "THROWING" }], throwAt("b", 2.2)]),
      ...play("p2", ["b"], [tick(2), ["QB_HIT", { phase: "SACK" }]], ["de", "lb"]),
      ...play("p3", ["b"], [tick(2), ["QB_HIT", { phase: "SHED" }], ["THROWAWAY", { cause: "x" }]], ["de", "lb"]),
    ];
    const t = timingSums(foldOf(events).games);
    expect([t.groups.ALL.dropbacks, t.groups.NO_BLITZ.dropbacks, t.groups.BLITZ.dropbacks]).toEqual([3, 1, 2]);
    expect([t.groups.NO_BLITZ.hitThrows, t.groups.BLITZ.hitThrows]).toEqual([1, 0]);
  });

  it("states PLAY_START.offense.timing as the tree says", () => {
    const on = buildTimingArm("X3", { readySeconds: READY }).tunables;
    const hurry = buildTimingArm("X2", { readySeconds: READY }).tunables;
    const stated = { offense: { timing: { pace: true, hurry: true, countEndSeconds: 3, lookSeconds: 0.6, readySeconds: READY } } };
    expect(timingKeyOk(stated, on)).toBe(true);
    expect(timingKeyOk(stated, DEFAULT_TUNABLES)).toBe(false);
    expect(timingKeyOk({ offense: {} }, DEFAULT_TUNABLES)).toBe(true);
    expect(timingKeyOk({ offense: {} }, on)).toBe(false);
    expect(timingKeyOk({ offense: { timing: { pace: false, hurry: true } } }, hurry)).toBe(true);
    expect(timingKeyOk(stated, hurry)).toBe(false);
    expect(timingKeyOk({ offense: { timing: { ...stated.offense.timing, readySeconds: { ...READY, QUICK: 9 } } } }, on)).toBe(false);
  });

  it("reads a check's statistic from the sums, null where a bin or a denominator is empty", () => {
    const t = timingSums(foldOf(play("p1", ["b"], [tick(2), throwAt("b", 1.9)])).games);
    expect(checkValue("s9t.under2", t)).toBe(100);
    expect(checkValue("s9t.firstRead", t)).toBeNull();
    expect(checkValue("s9.blitz.pressure", t)).toBeNull();
    const all = { ...t, first: R97_FIRST.map((v, i) => ({ n: 1, sum: v + (i === 3 ? -0.2 : 0.1) })) };
    expect(checkValue("s9t.firstRead", all)).toBeCloseTo(0.2, 9);
  });

  it("reads the lap row's moves among those with no ball out, and the starters' spreads", () => {
    expect(lapRow({ n: 10, BALL_OUT: 4, STAY: 3, STEP_UP: 1, GIVE_GROUND: 1, SLIDE: 1 })).toEqual({ n: 10, ballOut: 40, stay: 50, stepUp: 100 / 6, giveGround: 100 / 6, slide: 100 / 6 });
    const bins = (n: number, x: number) => [{ n, sum: n * x, sq: n * x * x }, { n: 0, sum: 0, sq: 0 }, { n: 0, sum: 0, sq: 0 }, { n: 0, sum: 0, sq: 0 }, { n: 0, sum: 0, sq: 0 }];
    const fold = emptyTimingFold();
    const game = timingSums([]).first;
    void game;
    fold.games.push({ ...emptyTimingFold().games[0]!, ...{ groups: timingSums([]).groups, first: [{ n: 4, sum: 8 }, ...Array(4).fill({ n: 0, sum: 0 })], second: [{ n: 4, sum: 10 }, ...Array(4).fill({ n: 0, sum: 0 })], points: 0, plays: 0 } });
    fold.passers["a"] = { team: "1", dropbacks: 9, first: bins(2, 1.9), second: bins(2, 2.5) };
    fold.passers["b"] = { team: "2", dropbacks: 9, first: bins(2, 2.1), second: bins(2, 2.5) };
    fold.passers["c"] = { team: "1", dropbacks: 1, first: bins(2, 9), second: bins(2, 9) };
    expect(timingStarters(fold.passers)).toEqual(["a", "b"]);
    const s = starterSpreads(fold);
    expect(s.starters).toBe(2);
    expect(s.first).toBeCloseTo(Math.SQRT2 * 0.1, 9);
  });
});

describe("P34 in the s4 proofs", () => {
  it("allows a paced release from a step before the tick plus rho to the tick plus rho", () => {
    const t = buildTimingArm("X3", { readySeconds: READY }).tunables;
    const m = t.throwExec.motion!;
    const longest = m.rho0 - (0 - 70) / m.rhoD;
    const shortest = m.rho0 - (99 - 70) / m.rhoD;
    expect(releaseInPacedWindow(3 + longest, 3, t)).toBe(true);
    expect(releaseInPacedWindow(3 - 0.5 + shortest + 0.001, 3, t)).toBe(true);
    expect(releaseInPacedWindow(3 + longest + 0.001, 3, t)).toBe(false);
    expect(releaseInPacedWindow(3 - 0.5 + shortest - 0.001, 3, t)).toBe(false);
  });

  it("holds on the played arms: no release leaves its window", () => {
    for (const id of TIMING_ARM_IDS) {
      for (const l of LEAGUES) {
        const s4 = played[id].s4[l].s4;
        expect(s4.rawBinMoved, `${id} ${l}`).toBe(0);
        // C-1 is not asserted clean: on the control (X0, `pocket-1.s9w`, no pace) a man ARRIVED and then dodged counts in the
        // stand-in and leaves no QB_HIT, step 4's proof read on a tree with step 7's dodge. Nothing else may fail.
        expect(s4Problems(s4).filter((p) => !p.includes("C-1")), `${id} ${l}`).toEqual([]);
      }
    }
  });
});

describe("the played records", () => {
  it("reads every arm with no stream fault, the timing fold agreeing with step 9's", () => {
    for (const id of TIMING_ARM_IDS) expect(timingFaultsOf(id, played[id])).toEqual([]);
  });

  it("moves the releases under pace and leaves X0 without the block", () => {
    const mean = (id: TimingArmId): number => {
      const g = timingSums(played[id].timing.gen.games).groups.ALL;
      return g.release / g.attempts;
    };
    expect(mean("X1")).not.toBe(mean("X0"));
    expect(played.X0.timing.gen.timingKeyFaults).toBe(0);
    expect(timingSums(played.X0.timing.gen.games).plays).toBeGreaterThan(0);
  });

  it("flags a fold that leaves step 9's counts", () => {
    const r = structuredClone(played.X3);
    r.timing.gen.games[0]!.groups.ALL.sacks += 1;
    expect(timingFaultsOf("X3", r).join("; ")).toMatch(/differ from step 9's/);
  });
});

describe("the grade (R102, R103)", () => {
  const input = () => ({ records, term: W, window, fit, amendments: "a", fingerprint: "f", commit: "c" });

  it("grades eight checks on X3 and renders them", () => {
    const g = gradeTiming(input());
    expect(g.clauses.map((c) => c.id)).toEqual(TIMING_CLAUSES.map((c) => c.id));
    for (const c of g.clauses) expect(["PASS", "FAIL", "PASS (split)", "FAIL (split)", "NOT SCORABLE"]).toContain(c.verdict);
    expect(Object.keys(g.arms)).toHaveLength(8);
    const text = renderTimingReport(g);
    expect(text).toContain("# ADR-089 the passer's timing step");
    expect(text).toContain("first read 0-5, s (real 2.055)");
    expect(stableDigest(gradeTiming(input()))).toBe(stableDigest(g));
  });

  it("decides on the generated league's seed set 1 and marks a split and a D6 note", () => {
    const edited = new Map(records);
    const set = (id: TimingArmId, s: 1 | 2, under: number, league: "flat" | "gen" = "gen"): void => {
      const r = structuredClone(edited.get(recordKeyT(id, s))!);
      for (const game of r.timing[league].games) {
        game.groups.ALL.attempts = 100;
        game.groups.ALL.under2 = under;
      }
      edited.set(recordKeyT(id, s), r);
    };
    set("X3", 1, 25);
    set("X3", 2, 90);
    set("X0", 1, 30);
    set("X3", 1, 25, "flat");
    set("X0", 1, 20, "flat");
    const rows = gradedRowsT(edited);
    const under = rows.clauses.find((c) => c.id === "s9t.under2")!;
    expect(under.verdict).toBe("PASS (split)");
    expect(rows.d6.join(" ")).toMatch(/s9t\.under2: flat moves 5\.00 against gen's -5\.00/);
    set("X3", 1, 50);
    expect(gradedRowsT(edited).misses.join(" ")).toMatch(/s9t\.under2: gen set 1 50\.00 against the share of attempts released under 2\.0 s, 18 to 34/);
  });

  it("holds X0 to the window step's Z4 and writes nothing on a difference, a fault or a missing arm-set", () => {
    expect(replayProblemsT(records, window, W)).toEqual([]);
    const off = JSON.parse(JSON.stringify(window)) as Record<string, { league: { gen: { aimed: number } } }>;
    off["Z4.set1"]!.league.gen.aimed += 1;
    expect(() => gradeTiming({ ...input(), window: off as never })).toThrow(/replay check fails.*X0's window rows differ/s);
    const short = new Map(records);
    short.delete("X2.set2");
    expect(() => gradeTiming({ ...input(), records: short })).toThrow(/not played yet: X2.set2/);
  });
});

describe("the lane's refusals and shape", () => {
  it("plans eight arm-sets and shards them", () => {
    expect(planTiming().targets).toHaveLength(8);
    expect(planTiming({ shard: { index: 2, count: 4 } }).mine.map((t) => `${t.id}.${String(t.seedSet)}`)).toEqual(["X0.2", "X2.2"]);
    expect(() => planTiming({ arms: ["Z0"] })).toThrow(/not an arm/);
    expect(() => planTiming({ arms: ["X0", "X0"] })).toThrow(/twice/);
  });

  it("refuses a dirty tree, a cut corpus and a missing fit before anything plays", () => {
    const base = { preflight, cacheParent: join(tmp, "c2"), fit };
    expect(() => runTiming({ ...base, env: DIRTY })).toThrow(TIMING_DIRTY_REFUSAL);
    expect(() => runTiming({ ...base, env: ENV, corpus: CORPUS })).toThrow(/full corpus alone/);
    expect(() => runTiming({ ...base, env: ENV, fit: undefined })).toThrow(TIMING_NO_FIT_REFUSAL);
    expect(() => runTimingDigests({ env: ENV, preflight, fit: undefined })).toThrow(TIMING_NO_FIT_REFUSAL);
    expect(() => runTimingDigests({ env: DIRTY, preflight, fit })).toThrow(TIMING_DIRTY_REFUSAL);
  });

  it("caches each arm-set and reads it back", () => {
    const cacheParent = join(tmp, "c3");
    const stamped = (id: TimingArmId): TimingRecord => structuredClone(played[id]);
    void stamped;
    const opts = { env: ENV, preflight, fit, cacheParent, arms: ["X0"], seedSet: 1 as const, play: () => structuredClone(played.X0) };
    expect(runTiming(opts).played).toEqual(["X0.set1"]);
    // The stand-in record is a cut corpus's, so the cache is not this build's full play.
    expect(() => runTiming(opts)).toThrow(/is not this build's arm/);
  });

  it("parses its flags", () => {
    expect(parseTimingArgs(["--timing", "--fit"]).mode).toBe("fit");
    expect(parseTimingArgs(["--timing", "--shard", "1/4", "--arms", "X0,X3", "--seed-set", "2"])).toMatchObject({ mode: "play", shard: { index: 1, count: 4 }, arms: ["X0", "X3"], seedSet: 2 });
    for (const bad of [["--fit"], ["--timing", "--fit", "--grade"], ["--timing", "--digests"], ["--timing", "--out", "x"], ["--timing", "--fit", "--shard", "1/2"], ["--timing", "--nope"]]) {
      expect(() => parseTimingArgs(bad), bad.join(" ")).toThrow(SyntaxError);
    }
  });

  it("refuses the grade on existing records, then on an unnamed or unpinned build; the fit on a written record", () => {
    const pkgRoot = join(tmp, "pkg");
    mkdirSync(join(pkgRoot, "reports"), { recursive: true });
    const log = (): void => undefined;
    expect(() => timingCommand(["--timing", "--grade"], log, { env: ENV, pkgRoot, named: false })).toThrow(TIMING_NO_PINS_REFUSAL);
    expect(() => timingCommand(["--timing", "--grade"], log, { env: ENV, pkgRoot, pins: undefined })).toThrow(TIMING_NO_PINS_REFUSAL);
    expect(() => timingCommand(["--timing"], log, { env: ENV, pkgRoot })).toThrow(TIMING_NO_FIT_REFUSAL);
    expect(() => timingCommand(["--timing", "--digests", "--out", join(tmp, "d.json")], log, { env: ENV, pkgRoot })).toThrow(TIMING_NO_FIT_REFUSAL);
    writeFileSync(join(pkgRoot, "reports/adr-089-timing.fit.json"), "{}");
    expect(() => timingCommand(["--timing", "--fit"], log, { env: ENV, pkgRoot })).toThrow(/written once/);
    writeFileSync(join(pkgRoot, "reports/adr-089-timing.md"), "x");
    const md = join(pkgRoot, "reports/adr-089-timing.md");
    expect(() => timingCommand(["--timing", "--grade"], log, { env: ENV, pkgRoot })).toThrow(timingRecordsExistRefusal([md]));
  });

  it("R-1 plays four arms and holds X0 to pocket-1.s9w's pins", () => {
    const d = runTimingDigests({ env: ENV, preflight, fit, first: 2 });
    expect(Object.keys(d.arms)).toEqual([...TIMING_ARM_IDS]);
    expect(d.arms.X0!.rules).toBe("pocket-1.s9w");
    expect(d.x0Pins).toEqual({ rules: "pocket-1.s9w", measuredAt: POCKET_1_S9W_PINS.measuredAt, compared: false });
    expect(() => runTimingDigests({ env: ENV, preflight, fit, first: 2, x0Pins: POCKET_1_S9W_PINS.leagues })).toThrow(/does not replay/);
  }, 600_000);
});
