/**
 * ADR-089's timing lane, second pass (`pocket -- --timing --pass 2`; M.37, AM-33): the narrowed hurry's leaf, the arms X4
 * and X5, the hurried-throw reader, the fold's key check, the replays of Z4 and of the first pass's X1, the refusals and
 * R-1's shape. Real plays are cut corpora at the fit's route times; no arm, digest or grade of record is made.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { stableDigest } from "../src/harness/digest.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { ENGINE_RULES, overlayDigestOf, POCKET_1_S9T_TIMING, rulesTunables, timingBundle } from "../src/pocket/rules.js";
import { sanitize } from "../src/pocket/step0.js";
import {
  buildTimingArm, TIMING_ARM_IDS, TIMING_FIT_FORMAT, TIMING_PASS2_ARM_IDS, TIMING_PASS2_NAMED_ARM, TIMING_PASS2_RULES, timingBlockOf, timingPass2Named,
  type ReadySeconds, type TimingArmId, type TimingFitRecord,
} from "../src/pocket/timingArms.js";
import { parseTimingArgs, timingCommand, timingPass2Pins, TIMING_PASS2_NO_PINS_REFUSAL } from "../src/pocket/timingCommand.js";
import { hurriedBall, timingKeyOk } from "../src/pocket/timingFold.js";
import {
  gradeTiming, gradeTimingPass2, recordKeyT, renderTimingReport, replayProblemsX1, timingArmShown, type WindowArmsJson,
} from "../src/pocket/timingGrade.js";
import {
  planTiming, playTimingArm, preflightTiming, runTimingDigests, timingArmsAt, TIMING_PASS2_CACHE_DIR, TIMING_PASS2_RECORDS, type TimingPreflight,
  type TimingRecord,
} from "../src/pocket/timingRun.js";
import { TIMING_PASS2_AMENDMENTS_PIN, TIMING_PASS2_ENTRY } from "../src/pocket/timingArms.js";
import { windowShown, type TermDials } from "../src/pocket/windowGrade.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const tmp = mkdtempSync(join(tmpdir(), "timing2-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const CORPUS = { flatFirst: 4, genThroughWeek: 1 };
const SETS = [1, 2] as const;
const LEAGUES = ["flat", "gen"] as const;
const READY: ReadySeconds = POCKET_1_S9T_TIMING.pace.readySeconds;

const classes = Object.fromEntries(["QUICK", "SHORT", "INTERMEDIATE", "DEEP"].map((c) => [c, { n: 1, ours: 2, target: 2 }])) as TimingFitRecord["plays"][number]["classes"];
const FIT: TimingFitRecord = {
  format: TIMING_FIT_FORMAT, entry: "AM-32", filedDigest: "x", amendments: "y", fingerprint: "test", commit: "abc",
  at: { arm: "X3", league: "gen", seedSet: 1 }, start: READY, maxPlays: 4,
  plays: [{ k: 1, readySeconds: READY, classes, bins: [], loss: 0, overlayDigest: "fnv1a:ca5468c5", tunablesDigest: "t" }],
  kept: { k: 1, readySeconds: READY, loss: 0 },
};

let preflight: TimingPreflight;
let played: Record<string, TimingRecord>;
let records: Map<string, TimingRecord>;
let window: WindowArmsJson;
let firstPass: Record<string, unknown>;
let W: TermDials;

beforeAll(() => {
  preflight = preflightTiming(undefined, undefined, TIMING_PASS2_ENTRY, TIMING_PASS2_AMENDMENTS_PIN);
  const armOf = timingArmsAt(preflight, FIT);
  W = armOf("X0").tunables.qb.window;
  played = Object.fromEntries(TIMING_PASS2_ARM_IDS.map((id) => [id, playTimingArm(armOf(id), 1, { env: ENV, preflight, corpus: CORPUS })]));
  records = new Map();
  for (const id of TIMING_PASS2_ARM_IDS) for (const s of SETS) records.set(recordKeyT(id, s), structuredClone(played[id]!));
  const z4 = sanitize({
    league: { flat: windowShown(played.X0 as never, "flat", W), gen: windowShown(played.X0 as never, "gen", W) },
    metrics: { flat: judgmentMetrics(played.X0!.judgment.flat), gen: judgmentMetrics(played.X0!.judgment.gen) },
  });
  window = JSON.parse(JSON.stringify({ "Z4.set1": z4, "Z4.set2": z4 })) as WindowArmsJson;
  const x1 = sanitize(timingArmShown(played.X1!, W));
  firstPass = JSON.parse(JSON.stringify({ "X1.set1": x1, "X1.set2": x1 })) as Record<string, unknown>;
}, 900_000);

describe("the narrowed hurry's leaf (M.37 R112)", () => {
  const block = () => timingBlockOf("X5", READY)!;
  it("takes closing FREE with the hurry on and refuses every other statement of it", () => {
    expect(block().hurry).toEqual({ on: true, closing: "FREE" });
    expect(() => timingBundle(block())).not.toThrow();
    expect(() => timingBundle({ ...block(), hurry: { on: true, closing: "ALL" } } as never)).toThrow(/closing must be FREE/);
    expect(() => timingBundle({ ...block(), hurry: { on: false, closing: "FREE" } })).toThrow(/no hurry for it to narrow/);
    expect(() => timingBundle({ ...block(), hurry: { on: true, other: 1 } } as never)).toThrow(/exactly on/);
  });

  it("leaves every earlier build's digest where it was", () => {
    const digest = (id: TimingArmId): string => overlayDigestOf(buildTimingArm(id, { readySeconds: READY, harness: true }).tunables);
    expect(TIMING_ARM_IDS.map(digest)).toEqual(["fnv1a:b1c4822b", "fnv1a:5925ac0c", "fnv1a:e206fc3a", "fnv1a:ca5468c5"]);
    expect(rulesTunables("pocket-1.s9t").engineRules!.overlayDigest).toBe("fnv1a:ca5468c5");
  });
});

describe("X4 and X5 (R113)", () => {
  it("are X2 and X3 with the closing leaf and nothing else", () => {
    for (const [id, from] of [["X4", "X2"], ["X5", "X3"]] as const) {
      const a = buildTimingArm(id, { readySeconds: READY, harness: true }).tunables;
      const b = buildTimingArm(from, { readySeconds: READY, harness: true }).tunables;
      const { closing, ...hurry } = a.pocket.timing!.hurry;
      expect(closing).toBe("FREE");
      const { engineRules: _a, ...mine } = { ...a, pocket: { ...a.pocket, timing: { pace: a.pocket.timing!.pace, hurry } } };
      const { engineRules: _b, ...theirs } = b;
      expect(stableDigest(mine)).toBe(stableDigest(theirs));
    }
    expect(TIMING_PASS2_NAMED_ARM).toBe("X5");
    expect(TIMING_PASS2_RULES).toBe("pocket-1.s9h");
    expect([timingPass2Named(), (ENGINE_RULES as readonly string[]).includes("pocket-1.s9h")]).toEqual([true, true]);
    const named = buildTimingArm("X5", { readySeconds: READY });
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s9h", rulesTunables("pocket-1.s9h")]);
    expect(buildTimingArm("X5", { readySeconds: READY, harness: true }).rules).toBe("pocket-1.s7");
    expect(() => buildTimingArm("X5", { readySeconds: { ...READY, QUICK: READY.QUICK + 0.1 } })).toThrow(/pocket-1\.s9h's block/);
    expect((timingPass2Pins() as { stamp: unknown } | undefined)?.stamp).toEqual({ harnessArm: "X5", overlayDigest: "fnv1a:015234ba", tunablesDigest: "fnv1a:fa637efc" });
  });

  it("plans eight arm-sets of its own, in a cache and records of its own", () => {
    const p = planTiming({ universe: TIMING_PASS2_ARM_IDS, shard: { index: 2, count: 4 } });
    expect(p.targets).toHaveLength(8);
    expect(p.mine.map((t) => `${t.id}.${String(t.seedSet)}`)).toEqual(["X0.2", "X4.2"]);
    expect(() => planTiming({ universe: TIMING_PASS2_ARM_IDS, arms: ["X2"] })).toThrow(/not an arm/);
    expect(() => planTiming({ arms: ["X5"] })).toThrow(/not an arm/);
    expect([TIMING_PASS2_CACHE_DIR, ...TIMING_PASS2_RECORDS]).toEqual(["data-cache/pocket-timing-pass2", "reports/adr-089-timing-pass2.md", "reports/adr-089-timing-pass2.json"]);
  });
});

describe("the readers (R112, AM-33)", () => {
  const ev = (type: string, payload: Record<string, unknown>): MatchEventEnvelope => ({ event: { type, payload } }) as unknown as MatchEventEnvelope;
  const start = (hurry: boolean) => ev("PLAY_START", { offense: { timing: { pace: false, hurry } } });
  const check = (label: string) => ev("CHECK", { roll: { rngLabel: label } });
  const status = (s: string) => ev("POCKET_STATUS", { status: s });
  const tick = ev("TICK", { tick: 2 });
  const away = (rollRef: string) => ev("THROWAWAY", { cause: "POCKET_DURESS", rollRef });

  it("reads a hurried selection's throw and a hurried pick's throwaway apart, and nothing else", () => {
    expect(hurriedBall([start(true), tick, check("x/t2.0:hurry:decision/quality"), ev("THROW", {})])).toBe("THROW");
    expect(hurriedBall([start(true), tick, status("PRESSURE"), check("x/movement/t2.0:movement"), away("x/movement/t2.0:movement")])).toBe("THROWAWAY");
    expect(hurriedBall([start(true), tick, check("x/t2.0:decision"), ev("THROW", {})])).toBeUndefined();
    expect(hurriedBall([start(true), tick, status("COLLAPSING"), check("x/movement/t2.0:movement"), away("x/movement/t2.0:movement")])).toBeUndefined();
    expect(hurriedBall([start(true), tick, status("CLEAN"), check("x/movement/t2.0/r:alarm"), away("x/movement/t2.0/r:alarm")])).toBeUndefined();
    expect(hurriedBall([start(true), tick, check("x/t2.0:hurry:decision/quality"), tick, ev("THROW", {})])).toBeUndefined();
    expect(hurriedBall([start(false), tick, check("x/t2.0:hurry:decision/quality"), ev("THROW", {})])).toBeUndefined();
  });

  it("holds PLAY_START.offense.timing.hurryClosing to the leaf", () => {
    const t = buildTimingArm("X4", { readySeconds: READY }).tunables;
    const stated = (extra: Record<string, unknown>) => ({ offense: { timing: { pace: false, hurry: true, ...extra } } });
    expect(timingKeyOk(stated({ hurryClosing: "FREE" }), t)).toBe(true);
    expect(timingKeyOk(stated({}), t)).toBe(false);
    const x2 = buildTimingArm("X2", { readySeconds: READY }).tunables;
    expect(timingKeyOk(stated({}), x2)).toBe(true);
    expect(timingKeyOk(stated({ hurryClosing: "FREE" }), x2)).toBe(false);
  });

  it("finds no key fault on the played arms, and fewer hurries when the leaf narrows them than without it", () => {
    for (const id of TIMING_PASS2_ARM_IDS) for (const l of LEAGUES) expect(played[id]!.timing[l].timingKeyFaults, `${id} ${l}`).toBe(0);
    const wide = playTimingArm(buildTimingArm("X3", { readySeconds: READY, harness: true }), 1, { env: ENV, preflight, corpus: CORPUS });
    const hurried = (r: TimingRecord): number => LEAGUES.reduce((a, l) => a + r.timing[l].games.reduce((b, g) => b + g.groups.ALL.hurried, 0), 0);
    expect(hurried(played.X0!)).toBe(0);
    expect(hurried(played.X1!)).toBe(0);
    expect(hurried(played.X5!)).toBeLessThan(hurried(wide));
    expect(hurried(played.X5!)).toBeGreaterThan(0);
  }, 600_000);
});

describe("the second pass's grade (R113, R114)", () => {
  const input = () => ({ records, term: W, window, fit: FIT, amendments: "a", fingerprint: "f", commit: "c", firstPass });

  it("grades the eight checks on X5, shows the hurried row and renders its own report", () => {
    const g = gradeTimingPass2(input());
    expect(g.format).toBe("adr-089-timing-pass2-measures/v1");
    expect(g.clauses).toHaveLength(8);
    expect(g.clauses[0]!.values.some((v) => v.startsWith("gen set 1: X5:"))).toBe(true);
    expect(Object.keys(g.arms)).toHaveLength(8);
    expect(g.arms["X5.set1"]!.hurried.gen).toBeGreaterThanOrEqual(0);
    const text = renderTimingReport(g);
    expect(text).toContain("# ADR-089 the passer's timing step, second pass");
    expect(text).toContain("AM-33");
    expect(text).toContain("hurried throws per 100 dropbacks without a blitzer (real about 13.6)");
    expect(text).toContain("hurried picks that throw it away, per 100");
    expect(text).toContain("| measure | X0 | X1 | X4 | X5 |");
    expect(stableDigest(gradeTimingPass2(input()))).toBe(stableDigest(g));
    expect(() => gradeTiming(input())).toThrow(/not played yet: X2.set1/);
  });

  it("holds X0 to Z4 and X1 to the first pass's X1, and writes nothing on a difference or a missing arm-set", () => {
    expect(replayProblemsX1(records, firstPass, W)).toEqual([]);
    const moved = structuredClone(firstPass) as Record<string, { league: { gen: { under2: number } } }>;
    moved["X1.set2"]!.league.gen.under2 += 1;
    expect(() => gradeTimingPass2({ ...input(), firstPass: moved })).toThrow(/set 2 gen: X1's shown rows differ/);
    const off = JSON.parse(JSON.stringify(window)) as Record<string, { league: { gen: { aimed: number } } }>;
    off["Z4.set1"]!.league.gen.aimed += 1;
    expect(() => gradeTimingPass2({ ...input(), window: off as never })).toThrow(/X0's window rows differ/);
    const short = new Map(records);
    short.delete("X4.set2");
    expect(() => gradeTimingPass2({ ...input(), records: short })).toThrow(/not played yet: X4.set2/);
  });
});

describe("the second pass's command and R-1", () => {
  it("parses --pass 2 and fits nothing", () => {
    expect(parseTimingArgs(["--timing", "--pass", "2", "--arms", "X0,X5"])).toMatchObject({ pass: 2, mode: "play", arms: ["X0", "X5"] });
    expect(parseTimingArgs(["--timing", "--grade"]).pass).toBe(1);
    expect(() => parseTimingArgs(["--timing", "--pass", "3"])).toThrow(/--pass takes 2/);
    expect(() => parseTimingArgs(["--timing", "--pass", "2", "--fit"])).toThrow(/fits nothing/);
  });

  it("refuses the grade on an unnamed build or its own records, and R-1 over a committed record", () => {
    const pkgRoot = join(tmp, "pkg");
    mkdirSync(join(pkgRoot, "reports"), { recursive: true });
    const log = (): void => undefined;
    const run = (argv: string[], extra: Record<string, unknown> = {}) => () => timingCommand(argv, log, { env: ENV, pkgRoot, fit: FIT, ...extra });
    expect(run(["--timing", "--pass", "2", "--grade"], { named: false })).toThrow(TIMING_PASS2_NO_PINS_REFUSAL);
    for (const record of ["reports/adr-089-timing-pass2.json", "reports/adr-089-timing.json", "reports/adr-089-timing.fit.json"]) {
      expect(run(["--timing", "--pass", "2", "--digests", "--out", join(pkgRoot, record)]), record).toThrow(/committed record/);
    }
    writeFileSync(join(pkgRoot, "reports/adr-089-timing-pass2.md"), "x");
    expect(run(["--timing", "--pass", "2", "--grade"])).toThrow(/final once written/);
  });

  it("R-1 plays X0, X1, X4 and X5", () => {
    const d = runTimingDigests({ env: ENV, preflight, fit: FIT, first: 2, universe: TIMING_PASS2_ARM_IDS });
    expect(Object.keys(d.arms)).toEqual([...TIMING_PASS2_ARM_IDS]);
    expect(d.arms.X0!.rules).toBe("pocket-1.s9w");
    expect(d.amendments).toBe(TIMING_PASS2_AMENDMENTS_PIN);
  }, 600_000);
});
