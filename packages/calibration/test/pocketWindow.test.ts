/**
 * ADR-089's throwing-window lane (`src/pocket/window*.ts`; M.29, AM-31): the filed checks, the block and the arms, what is
 * counted, the statistics over starters, the grade's verdicts, the replay check, the refusals and R-1's shape, with the
 * participation reader under part 2. Real plays are cut corpora; the grade's records are played records copied to the ten
 * arm-sets and edited.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { stableDigest } from "../src/harness/digest.js";
import { CLAUSES, WINDOW_CLAUSES } from "../src/pocket/bands.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { POCKET_1_S9_PINS, POCKET_1_S9W_PINS } from "../src/pocket/namedPins.js";
import { checkStamp, ENGINE_RULES, overlayDigestOf, rulesTunables, windowBundle, type WindowBlock } from "../src/pocket/rules.js";
import { sanitize } from "../src/pocket/step0.js";
import { leagueShown9 } from "../src/pocket/step9Grade.js";
import { buildStep9Arm } from "../src/pocket/step9Arms.js";
import { buildWindowArm, WINDOW_ARM_IDS, WINDOW_BLOCKS, WINDOW_NAMED_ARM, windowNamed, type WindowArmId } from "../src/pocket/windowArms.js";
import { parseWindowArgs, windowCommand, windowPins, windowRecordsExistRefusal, WINDOW_NO_PINS_REFUSAL } from "../src/pocket/windowCommand.js";
import { emptyWindowCell, windowKeyOk, type WindowCell, type WindowFold } from "../src/pocket/windowFold.js";
import {
  gradedRowsW, gradeWindow, passesCheck, pearson, recordKeyW, renderWindowReport, replayProblemsW, sdOf, startersOf, starterStats, termOf,
  thirdsOfStarters, passerTotals, windowFaultsOf, type Step9ArmsJson, type TermDials,
} from "../src/pocket/windowGrade.js";
import {
  planWindow, playWindowArm, preflightWindow, runWindow, runWindowDigests, windowArmsAt, WINDOW_DIRTY_REFUSAL, type WindowRecord,
} from "../src/pocket/windowRun.js";
import { participationFrom } from "../src/season/participation.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "window-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const CORPUS = { flatFirst: 2, genThroughWeek: 1 };
const SETS = [1, 2] as const;
const LEAGUES = ["flat", "gen"] as const;

let played: Record<WindowArmId, WindowRecord>;
let records: Map<string, WindowRecord>;
let step9: Step9ArmsJson;
let W: TermDials;

beforeAll(() => {
  const preflight = preflightWindow();
  const armOf = windowArmsAt(preflight);
  W = armOf("Z0").tunables.qb.window;
  played = Object.fromEntries(WINDOW_ARM_IDS.map((id) => [id, playWindowArm(armOf(id), 1, { env: ENV, preflight, corpus: CORPUS })])) as Record<WindowArmId, WindowRecord>;
  records = new Map();
  for (const id of WINDOW_ARM_IDS) for (const s of SETS) records.set(recordKeyW(id, s), structuredClone(played[id]));
  const y2 = sanitize({
    league: { flat: leagueShown9(played.Z0.s9.flat), gen: leagueShown9(played.Z0.s9.gen) },
    metrics: { flat: judgmentMetrics(played.Z0.judgment.flat), gen: judgmentMetrics(played.Z0.judgment.gen) },
  });
  step9 = JSON.parse(JSON.stringify({ "Y2.set1": y2, "Y2.set2": y2 })) as Step9ArmsJson;
}, 900_000);

describe("the filed checks (R88)", () => {
  it("states the six miss lines apart from the step-0 clauses", () => {
    expect(WINDOW_CLAUSES.map((c) => [c.id, c.kind, c.lo ?? null, c.hi ?? null])).toEqual([
      ["s9w.p2sThirds", "graded", null, 6], ["s9w.p2sByTerm", "graded", -0.35, null], ["s9w.intByAccuracy", "graded", null, 0],
      ["s9w.intThirds", "graded", null, 0.5], ["s9w.thirdDown", "graded", 1.5, null], ["s9w.intLevel", "graded", null, 0.3],
    ]);
    expect(CLAUSES.filter((c) => c.id.startsWith("s9w."))).toEqual([]);
    // A value on the line passes; past it misses.
    expect([passesCheck("s9w.p2sThirds", 6), passesCheck("s9w.p2sThirds", 6.01), passesCheck("s9w.p2sByTerm", -0.35), passesCheck("s9w.p2sByTerm", -0.36)]).toEqual([true, false, true, false]);
    expect([passesCheck("s9w.intByAccuracy", 0), passesCheck("s9w.intThirds", 0.6), passesCheck("s9w.thirdDown", 1.49), passesCheck("s9w.intLevel", 0.3)]).toEqual([true, false, false, true]);
  });
});

describe("the block and the arms (R85, R87)", () => {
  it("Z0 is pocket-1.s9 as named; Z1 to Z4 add the block alone, stamped pocket-1.s7 bar the named Z4", () => {
    const z0 = buildWindowArm("Z0");
    expect([z0.rules, z0.tunables]).toEqual(["pocket-1.s9", rulesTunables("pocket-1.s9")]);
    expect(z0.tunablesDigest).toBe(buildStep9Arm("Y2").tunablesDigest);
    for (const id of ["Z1", "Z2", "Z3", "Z4"] as const) {
      const arm = buildWindowArm(id, { harness: true });
      expect([arm.rules, arm.tunables.pocket.window]).toEqual(["pocket-1.s7", WINDOW_BLOCKS[id]]);
      const { window: _w, ...pocket } = arm.tunables.pocket;
      expect(pocket).toEqual(z0.tunables.pocket);
      expect([arm.tunables.game, arm.tunables.passRush, arm.tunables.qb]).toEqual([z0.tunables.game, z0.tunables.passRush, z0.tunables.qb]);
      expect(arm.overlayDigest).toBe(overlayDigestOf(arm.tunables));
      expect(checkStamp(arm.tunables, "pocket-1.s7")).toBe(arm.tunables);
    }
    const flags = (id: WindowArmId): readonly boolean[] => {
      const b = WINDOW_BLOCKS[id]!;
      return [!b.read.windowTerm, b.contest.windowTerm, b.sticks.on];
    };
    expect([flags("Z1"), flags("Z2"), flags("Z3"), flags("Z4")]).toEqual([[true, false, false], [false, true, false], [true, true, false], [true, true, true]]);
    expect([WINDOW_BLOCKS.Z4!.contest.tightLine, WINDOW_BLOCKS.Z4!.sticks.perYard, WINDOW_BLOCKS.Z4!.sticks.cap]).toEqual([50, 2, 20]);
    // Named now that P33 has landed (R87): Z4 plays the named bundle; its harness copy differs in the stamp alone.
    expect([WINDOW_NAMED_ARM, windowNamed(), (ENGINE_RULES as readonly string[]).includes("pocket-1.s9w")]).toEqual(["Z4", true, true]);
    const named = buildWindowArm("Z4");
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s9w", rulesTunables("pocket-1.s9w")]);
    const { engineRules: _a, ...mine } = named.tunables;
    const { engineRules: _b, ...harness } = buildWindowArm("Z4", { harness: true }).tunables;
    expect(mine).toEqual(harness);
    expect(checkStamp(named.tunables, "pocket-1.s9w")).toBe(named.tunables);
  });

  it("refuses the block under another name, under legacy or with a wrong leaf", () => {
    const window = WINDOW_BLOCKS.Z4!;
    const s9 = rulesTunables("pocket-1.s9");
    const patched = { ...s9, pocket: { ...s9.pocket, window } };
    const restamped = { ...patched, engineRules: { name: "pocket-1.s9" as const, overlayDigest: overlayDigestOf(patched) } };
    expect(() => checkStamp(restamped, "pocket-1.s9")).toThrow(/pocket\.window/);
    const { engineRules: _stamp, ...bare } = patched;
    expect(() => checkStamp(bare as never, "legacy")).toThrow(/pocket\.window/);
    const bad = (b: unknown): unknown => windowBundle(b as WindowBlock);
    expect(() => bad({ ...window, extra: 1 })).toThrow(/pocket\.window/);
    expect(() => bad({ read: window.read, contest: window.contest })).toThrow(/pocket\.window/);
    expect(() => bad({ ...window, sticks: { ...window.sticks, cap: 2.5 } })).toThrow(/pocket\.window/);
    expect(() => bad({ ...window, sticks: { ...window.sticks, perYard: -1 } })).toThrow(/pocket\.window/);
    expect(() => bad({ ...window, contest: { windowTerm: 1, tightLine: 50 } })).toThrow(/pocket\.window/);
  });
});

const ev = (type: string, payload: unknown, playId = "p"): MatchEventEnvelope => ({ at: 0, event: { type, payload, playId } }) as unknown as MatchEventEnvelope;

describe("what is counted (R84, R88)", () => {
  it("holds PLAY_START.offense.window to the tree", () => {
    const z4 = buildWindowArm("Z4").tunables;
    const window = { readTerm: false, contestTightLine: 50, sticks: { lineToGain: 7, perYard: 2, cap: 20 } };
    expect(windowKeyOk({ offense: { window } }, z4)).toBe(true);
    expect(windowKeyOk({ offense: {} }, z4)).toBe(false);
    expect(windowKeyOk({ offense: { window: { ...window, readTerm: true } } }, z4)).toBe(false);
    expect(windowKeyOk({ offense: { window: { readTerm: false, contestTightLine: 50 } } }, z4)).toBe(false);
    expect(windowKeyOk({ offense: {} }, rulesTunables("pocket-1.s9"))).toBe(true);
    expect(windowKeyOk({ offense: { window } }, rulesTunables("pocket-1.s9"))).toBe(false);
  });

  it("folds real games under every arm with no stream fault, and the parts move the stream", () => {
    for (const id of WINDOW_ARM_IDS) {
      expect(windowFaultsOf(id, played[id]), id).toEqual([]);
      for (const l of LEAGUES) {
        const all = [...passerTotals(played[id].window[l].games).values()];
        const sum = (k: keyof WindowCell): number => all.reduce((a, c) => a + c[k], 0);
        expect(sum("dropbacks")).toBe(played[id].judgment[l].total.dropbacks);
        expect(sum("interceptions")).toBeLessThanOrEqual(sum("aimed"));
        expect(sum("aimedUnder50")).toBeLessThanOrEqual(sum("aimedRead"));
        expect(sum("aimedRead")).toBeGreaterThan(0);
      }
    }
    for (const id of ["Z1", "Z2", "Z4"] as const) expect(stableDigest(played[id].window)).not.toBe(stableDigest(played.Z0.window));
    expect(stableDigest(played.Z4.window)).not.toBe(stableDigest(played.Z3.window));
  });

  it("takes each team's passer with the most dropbacks, the term by match-engine.md §8.4, thirds of 10, 11 and 11", () => {
    const dials: TermDials = { baseline: 70, accuracyDivisor: 2, armStrengthDivisor: 4, touchDivisor: 4 };
    expect(termOf({ accuracy: 80, armStrength: 78, touch: 66 }, dials)).toBe(5 + 2 - 1);
    expect(thirdsOfStarters(Array.from({ length: 32 }, (_, i) => i)).map((t) => t.length)).toEqual([10, 11, 11]);
    const cell = (dropbacks: number, pressured: number, pressuredSacks: number, aimed: number, interceptions: number): WindowCell => ({
      ...emptyWindowCell(), dropbacks, pressured, pressuredSacks, aimed, interceptions,
    });
    const passers: WindowFold["passers"] = {};
    const game: Record<string, WindowCell> = {};
    // Three teams: accuracy 50, 70, 90; the weakest is sacked most and intercepted least.
    [["a", 50, 40, 1], ["b", 70, 30, 2], ["c", 90, 20, 3]].forEach(([id, accuracy, sacks, ints]) => {
      passers[id as string] = { team: `T${String(id)}`, accuracy: accuracy as number, armStrength: 70, touch: 70 };
      game[id as string] = cell(100, 100, sacks as number, 100, ints as number);
    });
    passers["backup"] = { team: "Ta", accuracy: 99, armStrength: 99, touch: 99 };
    game["backup"] = cell(3, 3, 3, 3, 3);
    const fold: WindowFold = { passers, games: [game], windowKeyFaults: 0, passerActorFaults: 0 };
    const starters = startersOf(fold, dials);
    expect(starters.map((s) => s.id)).toEqual(["a", "b", "c"]);
    const stats = starterStats(starters, passerTotals(fold.games));
    expect(stats.p2sThirds).toBeCloseTo(20, 10);
    expect(stats.intThirds).toBeCloseTo(2, 10);
    expect(stats.p2sByTerm).toBeCloseTo(-1, 10);
    expect(stats.intByAccuracy).toBeCloseTo(1, 10);
    expect(stats.p2sSpread).toBeCloseTo(10, 10);
    expect([pearson([1, 2], [3, 3]), sdOf([1])]).toEqual([null, null]);
  });
});

describe("the grade (R87, R88)", () => {
  const edit = (f: (r: Map<string, WindowRecord>) => void): Map<string, WindowRecord> => {
    const r = new Map([...records].map(([k, v]) => [k, structuredClone(v)]));
    f(r);
    return r;
  };
  /** Every starter of Z4's generated league at set `s`: sacks on pressure and interceptions by `f(term)`. */
  const shape = (r: Map<string, WindowRecord>, s: 1 | 2, f: (term: number, accuracy: number) => { p2s: number; int: number }): void => {
    const fold = r.get(recordKeyW("Z4", s))!.window.gen;
    const game: Record<string, WindowCell> = {};
    for (const x of startersOf(fold, W)) {
      const v = f(x.term, x.accuracy);
      game[x.id] = { ...emptyWindowCell(), dropbacks: 100000, pressured: 100000, pressuredSacks: Math.round(v.p2s * 1000), aimed: 100000, interceptions: Math.round(v.int * 1000) };
    }
    fold.games = fold.games.map((_, i) => (i === 0 ? game : {}));
  };
  const IDS = ["s9w.p2sThirds", "s9w.p2sByTerm", "s9w.intByAccuracy", "s9w.intThirds"];
  const verdicts = (r: Map<string, WindowRecord>): Record<string, string> => Object.fromEntries(gradedRowsW(r, W).clauses.map((c) => [c.id, c.verdict]));

  it("passes and fails the starter checks on gen set 1, set 2 giving the split words", () => {
    // Flat in the term, interceptions falling with accuracy: every check passes.
    const pass = (_t: number, a: number): { p2s: number; int: number } => ({ p2s: 30, int: 10 - a / 20 });
    // Sacks falling and interceptions rising with the passer.
    const fail = (t: number, a: number): { p2s: number; int: number } => ({ p2s: 40 - t, int: a / 10 });
    const of = (one: typeof pass, two: typeof pass): string[] => {
      const v = verdicts(edit((r) => {
        shape(r, 1, one);
        shape(r, 2, two);
      }));
      return IDS.map((i) => v[i]!);
    };
    // A constant P2S has no correlation: by-term is not scorable on the flat shape.
    expect(of(pass, pass)).toEqual(["PASS", "NOT SCORABLE", "PASS", "PASS"]);
    expect(of(fail, fail)).toEqual(["FAIL", "FAIL", "FAIL", "FAIL"]);
    expect(of(pass, fail)).toEqual(["PASS (split)", "NOT SCORABLE", "PASS (split)", "PASS (split)"]);
    expect(of(fail, pass)).toEqual(["FAIL (split)", "FAIL", "FAIL (split)", "FAIL (split)"]);
  });

  it("reads the third-down gap and the interception level, the flat league beside with D6 notes", () => {
    const rows = gradedRowsW(records, W);
    const level = rows.clauses.find((c) => c.id === "s9w.intLevel")!;
    expect(level.values.filter((v) => v.startsWith("flat set"))).toHaveLength(2);
    expect(level.values[0]).toContain("Z4 less Z0");
    expect(rows.clauses.find((c) => c.id === "s9w.p2sThirds")!.values.some((v) => v.startsWith("flat"))).toBe(false);
    const moved = gradedRowsW(edit((r) => {
      for (const l of LEAGUES) {
        const fold = r.get(recordKeyW("Z4", 1))!.window[l];
        const base = r.get(recordKeyW("Z0", 1))!.window[l];
        const id = Object.keys(base.passers)[0]!;
        const one = (ints: number): Record<string, WindowCell> => ({ [id]: { ...emptyWindowCell(), dropbacks: 100, aimed: 100, interceptions: ints } });
        base.games = [one(5)];
        fold.games = [one(l === "flat" ? 4 : 6)];
      }
    }), W);
    expect(moved.d6.map((d) => d.split(":")[0])).toContain("s9w.intLevel");
    expect(moved.misses.some((m) => m.startsWith("s9w.intLevel: gen set 1 1.00"))).toBe(true);
  });

  it("renders the clauses and the shown rows, and writes nothing on a missing arm-set, a fault or a moved replay", () => {
    const grade = (r = records, s = step9): ReturnType<typeof gradeWindow> => gradeWindow({ records: r, term: W, step9: s, amendments: "a", fingerprint: "f", commit: "c" });
    const g = grade();
    expect(g.clauses.map((c) => c.id)).toEqual(WINDOW_CLAUSES.map((c) => c.id));
    expect(Object.keys(g.arms)).toHaveLength(10);
    expect(g.differences.some((d) => d.arm === "Z4" && d.metric === "under50Share")).toBe(true);
    const md = renderWindowReport(g);
    expect(md).toContain("**s9w.p2sThirds**");
    expect(md).toContain("P2S spread among starters");
    expect(() => grade(edit((r) => r.delete("Z1.set2")))).toThrow(/not played yet: Z1.set2/);
    expect(() => grade(edit((r) => void (r.get("Z4.set1")!.window.gen.windowKeyFaults = 1)))).toThrow(/present or absent against the tree/);
    expect(() => grade(edit((r) => void (r.get("Z3.set1")!.window.flat.games = [])))).toThrow(/window fold's counts differ/);
    expect(replayProblemsW(records, step9)).toEqual([]);
    const moved = structuredClone(step9) as unknown as Record<string, { metrics: { gen: unknown } }>;
    moved["Y2.set2"]!.metrics.gen = {};
    expect(replayProblemsW(records, moved as unknown as Step9ArmsJson)).toEqual(["set 2 gen: Z0's judgment rows differ from Y2's"]);
    expect(() => grade(records, moved as unknown as Step9ArmsJson)).toThrow(/replay check fails/);
  });
});

describe("the plan, the command line and the runs", () => {
  it("plans the ten arm-sets and shards them", () => {
    expect(planWindow().targets).toHaveLength(10);
    expect([1, 2, 3, 4].flatMap((index) => planWindow({ shard: { index, count: 4 } }).mine)).toHaveLength(10);
    expect(planWindow({ arms: ["Z4", "Z0"], seedSet: 2, shard: { index: 2, count: 2 } }).mine).toEqual([{ id: "Z4", seedSet: 2 }]);
    expect(() => planWindow({ arms: ["Z5"] })).toThrow(/is not an arm/);
  });

  it("parses the three runs and refuses their mixtures", () => {
    expect(parseWindowArgs(["--window", "--shard", "1/4", "--arms", "Z0,Z4"])).toEqual({ mode: "play", shard: { index: 1, count: 4 }, arms: ["Z0", "Z4"] });
    expect(parseWindowArgs(["--window", "--grade"]).mode).toBe("grade");
    expect(parseWindowArgs(["--window", "--digests", "--out", "/tmp/a.json"]).out).toBe("/tmp/a.json");
    expect(() => parseWindowArgs(["--window", "--digests"])).toThrow(/--out goes with --digests/);
    expect(() => parseWindowArgs(["--window", "--grade", "--arms", "Z0"])).toThrow(/belong to the plays/);
  });

  it("refuses a dirty tree, existing records, and a grade before pocket-1.s9w is named and pinned", () => {
    expect(windowPins()).toBe(POCKET_1_S9W_PINS);
    expect([POCKET_1_S9W_PINS.stamp.harnessArm, POCKET_1_S9W_PINS.stamp.tunablesDigest, POCKET_1_S9W_PINS.stamp.overlayDigest]).toEqual(
      [WINDOW_NAMED_ARM, stableDigest(rulesTunables("pocket-1.s9w")), rulesTunables("pocket-1.s9w").engineRules!.overlayDigest],
    );
    expect(() => windowCommand(["--window"], () => {}, { env: DIRTY })).toThrow(WINDOW_DIRTY_REFUSAL);
    const root = join(tmp, "pkg");
    expect(() => windowCommand(["--window", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: false })).toThrow(WINDOW_NO_PINS_REFUSAL);
    expect(() => windowCommand(["--window", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: true, pins: undefined })).toThrow(WINDOW_NO_PINS_REFUSAL);
    mkdirSync(join(root, "reports"), { recursive: true });
    writeFileSync(join(root, "reports/adr-089-window.json"), "x");
    expect(() => windowCommand(["--window", "--grade"], () => {}, { env: ENV, pkgRoot: root })).toThrow(windowRecordsExistRefusal([join(root, "reports/adr-089-window.json")]));
    expect(() => runWindowDigests({ env: DIRTY, preflight: preflightWindow() })).toThrow(WINDOW_DIRTY_REFUSAL);
  });

  it("caches only from a clean tree and the full corpus, each arm-set once", () => {
    const preflight = preflightWindow();
    expect(() => runWindow({ env: DIRTY, preflight, cacheParent: tmp })).toThrow(WINDOW_DIRTY_REFUSAL);
    expect(() => runWindow({ env: ENV, preflight, cacheParent: tmp, corpus: CORPUS })).toThrow(/full corpus alone/);
    let calls = 0;
    const play = (): WindowRecord => {
      calls += 1;
      return played.Z0;
    };
    const first = runWindow({ env: ENV, preflight, cacheParent: tmp, arms: ["Z0"], seedSet: 1, play });
    expect([first.played, calls]).toEqual([["Z0.set1"], 1]);
    expect(() => runWindow({ env: ENV, preflight, cacheParent: tmp, arms: ["Z0"], seedSet: 1, play })).toThrow(/is not this build's arm/);
    expect(calls).toBe(1);
  });

  it("R-1 folds Z0 to Z4, holds Z0 to pocket-1.s9's pins and the named build to the harness's Z4", () => {
    const preflight = preflightWindow();
    const got = runWindowDigests({ env: ENV, preflight, first: 1 });
    expect(Object.keys(got.arms)).toEqual([...WINDOW_ARM_IDS]);
    expect([got.arms["Z0"]!.rules, got.arms["Z3"]!.rules, got.arms["Z4"]!.rules, got.z0Pins.compared]).toEqual(["pocket-1.s9", "pocket-1.s7", "pocket-1.s9w", false]);
    expect(got.check).toEqual({ flat: { games: 1, differing: 0 }, gen: { games: 1, differing: 0 } });
    expect(got.arms["Z0"]!.tunablesDigest).toBe(POCKET_1_S9_PINS.stamp.tunablesDigest);
    expect(stableDigest(got.arms["Z0"]!.leagues)).not.toBe(stableDigest(got.arms["Z4"]!.leagues));
    const named = runWindowDigests({ env: ENV, preflight, first: 1, named: { arm: "Z4", tunables: rulesTunables("pocket-1.s9w") } });
    expect(named.check).toEqual({ flat: { games: 1, differing: 0 }, gen: { games: 1, differing: 0 } });
    expect(() => runWindowDigests({ env: ENV, preflight, first: 1, z0Pins: got.arms["Z4"]!.leagues as never })).toThrow(/Z0 does not replay pocket-1\.s9's pins/);
  }, 900_000);
});

describe("the participation reader under part 2 (R85)", () => {
  const team = (id: string, players: readonly string[]): unknown => ({ team: id, players: Object.fromEntries(players.map((p) => [p, {}])), offense: {} });
  const snapshot = { home: team("H", ["qb", "wr"]), away: team("A", ["cb"]) } as never;
  const mod = (attr: string): unknown => ({ source: attr, attr, value: 1 });
  const contested = (actors: readonly string[], extra: readonly string[]): MatchEventEnvelope =>
    ev("CHECK", {
      checkKind: "contested_catch", actors, margin: -5,
      roll: { modifiers: [mod("catching")] },
      opposedRoll: { modifiers: [mod("ballSkills"), ...extra.map(mod)] },
    });
  const read = (e: MatchEventEnvelope): Record<string, readonly string[]> =>
    Object.fromEntries(participationFrom([e], snapshot, { uses: true }).map((p) => [String(p.player), [...p.contests.map((c) => `${String(c.attr)}:${String(c.won)}-${String(c.lost)}`), ...(p.uses ?? []).map((u) => String(u.attr))]]));

  it("keeps the receiver's and the defender's contest, and credits nobody with the thrower's ratings", () => {
    const plain = read(contested(["wr", "cb"], []));
    expect(plain).toEqual({ cb: ["ballSkills:1-0", "ballSkills"], wr: ["catching:0-1", "catching"] });
    expect(read(contested(["wr", "cb", "qb"], ["accuracy", "armStrength", "touch"]))).toEqual(plain);
    const lane = ev("CHECK", { checkKind: "passing_lane", actors: ["cb", "qb"], margin: 3, roll: { modifiers: [mod("reaction"), mod("accuracy")] } });
    expect(read(lane)).toEqual({ cb: ["reaction"] });
  });
});
