/**
 * ADR-089 step 9's lane (`src/pocket/step9*.ts`, `protectionHelp.ts`; M.26, AM-30): the help block and the arms, the
 * divisor in the stream readers, what is counted, the three rows, both parts of `proof:max-protect`, the grade's verdicts,
 * the replay check, the refusals and R-1's shape. Real plays are cut corpora; the grade's records are played records
 * copied to the six arm-sets and edited.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import { simulatePlay } from "@ff/engine";
import { canonicalise, stableDigest } from "../src/harness/digest.js";
import { approachesOfPlay, pushMarginOf } from "../src/pocket/approach.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { streamTickMargin } from "../src/pocket/m2ForcingSource.js";
import { POCKET_1_S8B_PINS, POCKET_1_S9_PINS } from "../src/pocket/namedPins.js";
import { helpedRepMargin, helpedRushersOf, helpOfPlayStart, PROTECTION_HELP_DIVISOR } from "../src/pocket/protectionHelp.js";
import { checkStamp, overlayDigestOf, protectionBundle, protectionOverlay, rulesTunables, withOverlay, type ProtectionHelp } from "../src/pocket/rules.js";
import { sanitize } from "../src/pocket/step0.js";
import { leagueShown } from "../src/pocket/step8bGrade.js";
import { buildStep8bArm } from "../src/pocket/step8bArms.js";
import { buildStep9Arm, step9Named, STEP9_ARM_IDS, STEP9_HELP, STEP9_NAMED_ARM } from "../src/pocket/step9Arms.js";
import { parseStep9Args, step9Bounds, step9Command, step9RecordsExistRefusal, STEP9_NO_PINS_REFUSAL } from "../src/pocket/step9Command.js";
import {
  calledProtection, captureMaxProtectPlays, constructPlay, droppableOf, emptyConstruct, protectionVariant, runMaxProtectConstruct, type MaxProtectConstruct,
} from "../src/pocket/step9Construct.js";
import {
  checkHelpOfPlay, emptyCell9, emptyStep9Fold, foldStep9Game, groupsOf9, protectionFactsOf, STEP9_CELL_KEYS, type Step9Cell, type Step9Fold,
} from "../src/pocket/step9Fold.js";
import {
  gradedRows9, gradeStep9, maxProtectClause, recordKey9, renderStep9Report, replayProblems9, rowDefs9, type Step8bArmsJson, type Step9Bounds,
} from "../src/pocket/step9Grade.js";
import { pressureRow, step9Rows, sumGroup } from "../src/pocket/step9Rows.js";
import { planStep9, playStep9Arm, preflightStep9, runStep9, runStep9Digests, step9ArmsAt, STEP9_DIRTY_REFUSAL, type Step9Record } from "../src/pocket/step9Run.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "step9-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const CORPUS = { flatFirst: 2, genThroughWeek: 1 };
const SETS = [1, 2] as const;
const LEAGUES = ["flat", "gen"] as const;
const BOUNDS: Step9Bounds = { pressureLo: 8, pressureHi: 16, p2sLo: -6, p2sHi: 0, deepHi: 2 };

let played: Record<"Y0" | "Y1" | "Y2", Step9Record>;
let records: Map<string, Step9Record>;
let step8b: Step8bArmsJson;
let construct: Record<string, MaxProtectConstruct>;

beforeAll(() => {
  const preflight = preflightStep9();
  const armOf = step9ArmsAt(preflight);
  const play = (id: "Y0" | "Y1" | "Y2"): Step9Record => playStep9Arm(armOf(id), 1, { env: ENV, preflight, corpus: CORPUS });
  played = { Y0: play("Y0"), Y1: play("Y1"), Y2: play("Y2") };
  records = new Map();
  for (const id of STEP9_ARM_IDS) for (const s of SETS) records.set(recordKey9(id, s), structuredClone(played[id]));
  const v5 = sanitize({
    league: { flat: leagueShown(played.Y0.s8b.flat, "V5"), gen: leagueShown(played.Y0.s8b.gen, "V5") },
    metrics: { flat: judgmentMetrics(played.Y0.judgment.flat), gen: judgmentMetrics(played.Y0.judgment.gen) },
    causes: { flat: played.Y0.judgment.flat.causes, gen: played.Y0.judgment.gen.causes },
  });
  step8b = JSON.parse(JSON.stringify({ "V5.set1": v5, "V5.set2": v5 })) as Step8bArmsJson;
  construct = runMaxProtectConstruct(armOf("Y0").tunables, { Y1: armOf("Y1").tunables, Y2: armOf("Y2").tunables }, { first: 8 });
}, 600_000);

describe("the help block and the arms (R76 to R79)", () => {
  it("Y0 is pocket-1.s8b as named; Y1 and Y2 add the block alone, stamped pocket-1.s7", () => {
    const y0 = buildStep9Arm("Y0");
    expect([y0.rules, y0.tunables]).toEqual(["pocket-1.s8b", rulesTunables("pocket-1.s8b")]);
    expect(y0.tunablesDigest).toBe(buildStep8bArm("V5").tunablesDigest);
    for (const id of ["Y1", "Y2"] as const) {
      const arm = buildStep9Arm(id, { harness: true });
      expect([arm.rules, arm.tunables.pocket.protection]).toEqual(["pocket-1.s7", { help: STEP9_HELP[id] }]);
      const { protection: _p, ...pocket } = arm.tunables.pocket;
      expect(pocket).toEqual(y0.tunables.pocket);
      expect(arm.tunables.game).toEqual(y0.tunables.game);
      expect(arm.tunables.passRush).toEqual(y0.tunables.passRush);
      expect(arm.overlayDigest).toBe(overlayDigestOf(arm.tunables));
      expect(checkStamp(arm.tunables, "pocket-1.s7")).toBe(arm.tunables);
    }
    expect([STEP9_HELP.Y1!.scope, STEP9_HELP.Y2!.scope]).toEqual(["MAX_PROTECT", "EVERY_SPARE"]);
    // The owner's pick (M.27): Y2 is pocket-1.s9, the named bundle; its harness copy differs in the stamp alone.
    expect([STEP9_NAMED_ARM, step9Named()]).toEqual(["Y2", true]);
    const named = buildStep9Arm("Y2");
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s9", rulesTunables("pocket-1.s9")]);
    const { engineRules: _a, ...mine } = named.tunables;
    const { engineRules: _b, ...harness } = buildStep9Arm("Y2", { harness: true }).tunables;
    expect(mine).toEqual(harness);
    expect(buildStep9Arm("Y1").rules).toBe("pocket-1.s7");
    expect(checkStamp(named.tunables, "pocket-1.s9")).toBe(named.tunables);
  });

  it("refuses the block under another name, under legacy, without the block clock or with a wrong leaf", () => {
    const help = STEP9_HELP.Y1!;
    const s8b = rulesTunables("pocket-1.s8b");
    const patched = { ...s8b, pocket: { ...s8b.pocket, protection: { help } } };
    const restamped = { ...patched, engineRules: { name: "pocket-1.s8b" as const, overlayDigest: overlayDigestOf(patched) } };
    expect(() => checkStamp(restamped, "pocket-1.s8b")).toThrow(/pocket\.protection/);
    const { engineRules: _stamp, ...bare } = patched;
    expect(() => checkStamp(bare as never, "legacy")).toThrow(/pocket\.protection/);
    const { passRush: _clock, ...noClock } = protectionOverlay(help) as unknown as Record<string, unknown>;
    expect(() => withOverlay(rulesTunables("legacy"), "pocket-1.s7", noClock as never, { rule: "PER_RUSHER" })).toThrow();
    const bad = (b: unknown): unknown => protectionBundle(b as ProtectionHelp);
    expect(() => bad({ ...help, scope: "SOME" })).toThrow(/pocket\.protection/);
    expect(() => bad({ ...help, divisor: 0 })).toThrow(/pocket\.protection/);
    expect(() => bad({ ...help, extra: 1 })).toThrow(/pocket\.protection/);
    expect(() => bad({ scope: "EVERY_SPARE", divisor: 2 })).toThrow(/pocket\.protection/);
  });
});

const ev = (type: string, payload: unknown, playId = "p"): MatchEventEnvelope => ({ at: 0, event: { type, payload, playId } }) as unknown as MatchEventEnvelope;

describe("the stream readers divide as the engine does (R77, R80)", () => {
  it("reads the help pairs, divides positive margins alone", () => {
    const start = { offense: { help: [{ helper: "rb", rusher: "de" }] } };
    expect(helpOfPlayStart(start)).toEqual([{ helper: "rb", rusher: "de" }]);
    expect(helpOfPlayStart({ offense: {} })).toBeUndefined();
    expect([...helpedRushersOf(start)]).toEqual(["de"]);
    expect([helpedRepMargin(30, 2), helpedRepMargin(31, 2), helpedRepMargin(-30, 2), helpedRepMargin(0, 2)]).toEqual([15, 16, -30, 0]);
    expect(PROTECTION_HELP_DIVISOR).toBe(2);
  });

  it("divides a helped rusher's positive tick margin on the gradual clock, rounded once", () => {
    const tunables = rulesTunables("pocket-1.s8b");
    const R = tunables.passRush.repClock!.fullExpressionSeconds;
    expect(streamTickMargin(tunables, 3, 20, 5, 2)).toBe(Math.round((Math.min(3, R) * 25) / (2 * R)));
    expect(streamTickMargin(tunables, 3, 20, 5)).toBe(Math.round((Math.min(3, R) * 25) / R));
    expect(streamTickMargin(tunables, 3, -20, 5, 2)).toBe(streamTickMargin(tunables, 3, -20, 5));
  });

  it("derives every published approach of a helped play under the divisor, and not without it", () => {
    const tunables = buildStep9Arm("Y2").tunables;
    const push = pushMarginOf(tunables);
    let helpedThreats = 0;
    let wrong = 0;
    for (const p of captureMaxProtectPlays("gen", rulesTunables("pocket-1.s8b"), 12)) {
      const events = simulatePlay(p.play.state, p.calls, p.seed, tunables).events;
      const start = events.find((e) => e.event.type === "PLAY_START");
      const helped = helpedRushersOf((start?.event as { payload?: unknown } | undefined)?.payload);
      if (helped.size === 0) continue;
      for (const [rusher, a] of approachesOfPlay(events, push)) {
        if (!helped.has(rusher) || a.label.row !== "PUBLISHED") continue;
        helpedThreats += 1;
        expect(a.derived?.approach).toBe(a.label.approach);
      }
      for (const [rusher, a] of approachesOfPlay(events, push, 1)) {
        if (helped.has(rusher) && a.label.row === "PUBLISHED" && a.derived?.approach !== a.label.approach) wrong += 1;
      }
    }
    expect(helpedThreats).toBeGreaterThan(0);
    expect(wrong).toBeGreaterThan(0);
  });
});

describe("what is counted (R75, R80, R81)", () => {
  const positions: Record<string, Position> = { c: "C", lg: "LG", rt: "RT", rb: "RB", te: "TE", de: "DE", lb: "ILB" };
  const positionOf = (id: string): Position => positions[id]!;
  const start = {
    offense: {
      protection: [{ blocker: "lg", rusher: "de" }], availableBlockers: ["c", "rb"],
      routes: [{ depthClass: "DEEP" }, { depthClass: "SHORT" }, { depthClass: "DEEP" }], help: [{ helper: "rb", rusher: "de" }],
    },
    defense: { rush: [{ rusher: "de", alignment: "EDGE" }] },
    snap: { offense: ["c", "lg", "rt", "rb", "te"].map((player) => ({ player })) },
  };

  it("reads the protection as run, the deep routes and the groups", () => {
    const f = protectionFactsOf(start, positionOf);
    expect([f.count, [...f.unlistedLinemen], f.deepRoutes]).toEqual([4, ["rt"], 2]);
    expect(groupsOf9({ rushers: 5, blitzers: 1, protection: 7, deep: 3, drop: 7 })).toEqual(["ALL", "BLITZ", "FIVE_UP", "RUSH_5", "PROT_7_UP", "DEEP_3_UP", "DROP_7"]);
    expect(groupsOf9({ rushers: 3, blitzers: 0, protection: 5, deep: 0, drop: 3 })).toEqual(["ALL", "NO_BLITZ", "RUSH_3_DOWN", "PROT_5_DOWN", "DEEP_0", "DROP_3"]);
  });

  it("part 1 faults a helper with a man of his own, one in a contest, a helped man nobody blocked and help below seven", () => {
    const f = protectionFactsOf(start, positionOf);
    const run = (events: readonly MatchEventEnvelope[], scope = "EVERY_SPARE"): readonly string[] => {
      const proof = emptyStep9Fold().maxProtect;
      checkHelpOfPlay(proof, "p", f, events, { scope, maxProtectMinBlockers: 7 });
      return proof.problems;
    };
    const rep = (rusher: string, blocker: string): MatchEventEnvelope => ev("CHECK", { checkKind: "pass_rush_rep", actors: [rusher, blocker] });
    const tick = ev("TICK", { tick: 1 });
    expect(run([rep("de", "lg"), tick])).toEqual([]);
    expect(run([rep("de", "lg"), rep("lb", "rb"), tick])).toEqual(["p: the helper rb blocks a rusher of his own"]);
    expect(run([rep("de", "lg"), ev("CHECK", { checkKind: "blitz_pickup", actors: ["rb", "lb"] }), tick])).toEqual(["p: the helper rb was in a pickup contest"]);
    expect(run([tick])).toEqual(["p: the helped de was not blocked at the snap by a named blocker"]);
    expect(run([rep("de", "lg"), tick], "MAX_PROTECT")).toEqual(["p: help with 4 in protection, below 7"]);
  });

  it("folds real games: Y0 names no help, Y2 helps and faults nowhere, and Y2 moves the stream", () => {
    for (const l of LEAGUES) {
      expect(played.Y0.s9[l].helpKeyFaults).toBe(0);
      expect(sumGroup(played.Y0.s9[l].games, "ALL").helps).toBe(0);
      for (const id of ["Y1", "Y2"] as const) {
        expect([played[id].s9[l].helpKeyFaults, played[id].s9[l].maxProtect.problemCount]).toEqual([0, 0]);
      }
      const all = sumGroup(played.Y2.s9[l].games, "ALL");
      expect(all.dropbacks).toBe(played.Y2.judgment[l].total.dropbacks);
      expect(all.pressured).toBe(played.Y2.judgment[l].total.pressured);
      expect(all.helps).toBeGreaterThan(0);
      expect(sumGroup(played.Y2.s9[l].games, "BLITZ").dropbacks + sumGroup(played.Y2.s9[l].games, "NO_BLITZ").dropbacks).toBe(all.dropbacks);
    }
    expect(canonicalise(played.Y2.s9)).not.toBe(canonicalise(played.Y0.s9));
  });

  it("has no legacy help key to read and counts an empty game list as nothing", () => {
    const fold = emptyStep9Fold();
    foldStep9Game(fold, [], rulesTunables("pocket-1.s8b"), () => undefined);
    expect([fold.games, sumGroup(fold.games, "ALL").dropbacks]).toEqual([[{}], 0]);
  });

  it("builds the three rows from the groups and lanes", () => {
    const rows = step9Rows(played.Y2.s9.gen);
    expect(rows["row:p2s_by_blitz"].blitz.dropbacks + rows["row:p2s_by_blitz"].none.dropbacks).toBe(sumGroup(played.Y2.s9.gen.games, "ALL").dropbacks);
    const deep = rows["row:p2s_by_deep_routes"];
    expect(deep.none.dropbacks + deep.one.dropbacks + deep.two.dropbacks + deep.threeUp.dropbacks).toBe(sumGroup(played.Y2.s9.gen.games, "ALL").dropbacks);
    const lanes = rows["row:beat_time_by_lane"];
    expect(lanes.EDGE_HELPED.matchups + lanes.INTERIOR_HELPED.matchups).toBeGreaterThan(0);
    expect(pressureRow({ ...emptyCell9(), dropbacks: 200, pressured: 50, pressuredSacks: 10 }).p2s.value).toBe(20);
  });
});

describe("proof:max-protect part 2 (R80)", () => {
  it("compares seven with six and five on the same defense and dice: never more free, the help moves no one", () => {
    for (const id of ["Y1", "Y2"]) {
      const c = construct[id]!;
      expect(c.plays).toBeGreaterThan(0);
      expect([c.moreFree, c.helpMovedFree, c.problems]).toEqual([0, 0, []]);
      expect(c.againstSix).toBeGreaterThan(0);
    }
    expect(construct["Y2"]!.withHelp).toBeGreaterThan(0);
  });

  it("cuts only unpaired men off the line, keeping five, and strips the check release", () => {
    const tunables = rulesTunables("pocket-1.s8b");
    const plays = captureMaxProtectPlays("gen", tunables, 4);
    const p = plays.find((x) => x.droppable === 2)!;
    expect(calledProtection(p.calls, p.positionOf)).toBeGreaterThanOrEqual(7);
    expect(droppableOf(p.calls, p.positionOf)).toBe(2);
    const full = protectionVariant(p.calls, 0, p.positionOf).offense.protectionScheme!;
    const cut = protectionVariant(p.calls, 2, p.positionOf).offense.protectionScheme!;
    expect(cut.available).toEqual(full.available!.slice(0, -2));
    expect(Object.keys(full).sort()).not.toContain("checkRelease");
    // A play with nobody to drop is left out by name.
    const out = emptyConstruct();
    constructPlay(out, { ...p, droppable: 0 }, tunables, tunables);
    expect([out.plays, out.skipped.noDroppable]).toEqual([0, 1]);
  });
});

describe("the grade (R79 to R81)", () => {
  const grade = (r = records): ReturnType<typeof gradeStep9> => gradeStep9({ records: r, named: "Y2", bounds: BOUNDS, step8b, construct, amendments: "a", fingerprint: "f", commit: "c" });
  const edit = (f: (r: Map<string, Step9Record>) => void): Map<string, Step9Record> => {
    const r = new Map([...records].map(([k, v]) => [k, structuredClone(v)]));
    f(r);
    return r;
  };
  const cell = (dropbacks: number, pressured: number, pressuredSacks: number): Step9Cell => ({
    ...(Object.fromEntries(STEP9_CELL_KEYS.map((k) => [k, 0])) as Step9Cell), dropbacks, pressured, pressuredSacks,
  });
  /** Each game of Y2's gen at set `s` carries these graded groups and nothing else (the graded rows read no other). */
  const setGroups = (r: Map<string, Step9Record>, s: 1 | 2, groups: Record<string, Step9Cell>, id: "Y0" | "Y2" = "Y2", l: "flat" | "gen" = "gen"): void => {
    const fold = r.get(recordKey9(id, s))!.s9[l] as Step9Fold;
    fold.games = fold.games.map(() => structuredClone(groups));
  };
  /** Pressured share: blitz less none = `gap` points; P2S gap = `p2s`; deep ratio = `deep`. */
  const shaped = (gap: number, p2s: number, deep: number): Record<string, Step9Cell> => ({
    NO_BLITZ: cell(1000, 300, 60),
    BLITZ: cell(1000, 300 + gap * 10, ((300 + gap * 10) * (20 + p2s)) / 100),
    DEEP_0: cell(1000, 200, 40),
    DEEP_3_UP: cell(1000, 200, 40 * deep),
  });
  const verdicts = (r: Map<string, Step9Record>): Record<string, string> => Object.fromEntries(gradedRows9(r, "Y2", BOUNDS).clauses.map((c) => [c.id, c.verdict]));
  const IDS = ["s9.blitz.pressure", "s9.blitz.p2s", "s9.deep"];

  it("reads the filing's numbers", () => {
    const b = step9Bounds();
    expect(b.pressureLo).toBeLessThan(b.pressureHi);
    expect(b.p2sLo).toBeLessThan(b.p2sHi);
    expect(rowDefs9(b).map((r) => r.id)).toEqual(IDS);
    expect(b.deepHi).toBe(2);
  });

  it("passes and fails each graded row on gen set 1, set 2 giving the split words", () => {
    const pass = shaped(12, -3, 1.5);
    const fail = shaped(2, 5, 3);
    const of = (one: typeof pass, two: typeof pass): Record<string, string> => verdicts(edit((r) => {
      setGroups(r, 1, one);
      setGroups(r, 2, two);
    }));
    expect(of(pass, pass)).toEqual(Object.fromEntries(IDS.map((i) => [i, "PASS"])));
    expect(of(fail, fail)).toEqual(Object.fromEntries(IDS.map((i) => [i, "FAIL"])));
    expect(of(pass, fail)).toEqual(Object.fromEntries(IDS.map((i) => [i, "PASS (split)"])));
    expect(of(fail, pass)).toEqual(Object.fromEntries(IDS.map((i) => [i, "FAIL (split)"])));
    const empty = verdicts(edit((r) => setGroups(r, 1, {})));
    expect(empty).toEqual(Object.fromEntries(IDS.map((i) => [i, "NOT SCORABLE"])));
  });

  it("notes D6 when flat moves against gen, each against Y0", () => {
    const g = gradedRows9(edit((r) => {
      for (const l of LEAGUES) {
        setGroups(r, 1, shaped(10, -3, 1.5), "Y0", l);
        setGroups(r, 1, shaped(l === "flat" ? 8 : 12, -3, 1.5), "Y2", l);
      }
    }), "Y2", BOUNDS);
    expect(g.d6.map((d) => d.split(":")[0])).toEqual(["s9.blitz.pressure"]);
  });

  it("fails the structural clause on a violation or a construct that leaves more free", () => {
    expect(maxProtectClause(records, construct).verdict).toBe("PASS");
    expect(maxProtectClause(edit((r) => void (r.get("Y1.set2")!.s9.flat.maxProtect.problemCount = 1)), construct).verdict).toBe("FAIL");
    expect(maxProtectClause(records, { ...construct, Y2: { ...construct["Y2"]!, moreFree: 1 } }).verdict).toBe("FAIL");
    expect(maxProtectClause(records, { ...construct, Y1: emptyConstruct() }).verdict).toBe("FAIL");
    expect(() => maxProtectClause(records, {})).toThrow(/construct of Y1 was not played/);
  });

  it("renders every clause, the structural first, with the differences against Y0", () => {
    const g = grade();
    expect(g.clauses.map((c) => [c.id, c.kind])).toEqual([
      ["s9.maxProtect", "structural"], ["s9.blitz.pressure", "graded"], ["s9.blitz.p2s", "graded"], ["s9.deep", "graded"],
      ["s9.doubleTeam", "reported"], ["s9.chip", "reported"], ["s9.drop", "reported"],
    ]);
    expect(g.differences.some((d) => d.arm === "Y2" && d.metric === "BLITZ p2s")).toBe(true);
    const md = renderStep9Report(g);
    expect(md).toContain("**s9.maxProtect**");
    expect(md).toContain("not built");
    expect(md).toContain("lane EDGE_HELPED");
  });

  it("writes nothing on a missing arm-set, a stream fault, a moved replay or the base as the named arm", () => {
    expect(() => grade(edit((r) => r.delete("Y1.set2")))).toThrow(/not played yet: Y1.set2/);
    expect(() => grade(edit((r) => void (r.get("Y2.set1")!.s9.gen.helpKeyFaults = 1)))).toThrow(/present or absent against the tree/);
    expect(() => grade(edit((r) => void (r.get("Y1.set1")!.s9.flat.games = [])))).toThrow(/step 9's counts differ/);
    expect(replayProblems9(records, step8b)).toEqual([]);
    const moved = structuredClone(step8b) as unknown as Record<string, { causes: { gen: unknown } }>;
    moved["V5.set2"]!.causes.gen = {};
    expect(replayProblems9(records, moved as unknown as Step8bArmsJson)).toEqual(["set 2 gen: Y0's throwaway causes differ from V5's"]);
    expect(() => gradeStep9({ records, named: "Y2", bounds: BOUNDS, step8b: moved as unknown as Step8bArmsJson, construct, amendments: "a", fingerprint: "f", commit: "c" })).toThrow(/replay check fails/);
    expect(() => gradeStep9({ records, named: "Y0", bounds: BOUNDS, step8b, construct, amendments: "a", fingerprint: "f", commit: "c" })).toThrow(/never the base/);
  });
});

describe("the plan, the command line and the runs", () => {
  it("plans the six arm-sets and shards them", () => {
    expect(planStep9().targets).toHaveLength(6);
    expect([1, 2, 3, 4].flatMap((index) => planStep9({ shard: { index, count: 4 } }).mine)).toHaveLength(6);
    expect(planStep9({ arms: ["Y2", "Y0"], seedSet: 2, shard: { index: 2, count: 2 } }).mine).toEqual([{ id: "Y2", seedSet: 2 }]);
    expect(() => planStep9({ arms: ["Y3"] })).toThrow(/is not an arm/);
  });

  it("parses the three runs and refuses their mixtures", () => {
    expect(parseStep9Args(["--step", "9", "--shard", "1/4", "--arms", "Y0,Y2"])).toEqual({ mode: "play", shard: { index: 1, count: 4 }, arms: ["Y0", "Y2"] });
    expect(parseStep9Args(["--step", "9", "--grade"]).mode).toBe("grade");
    expect(parseStep9Args(["--step", "9", "--digests", "--out", "/tmp/a.json"]).out).toBe("/tmp/a.json");
    expect(() => parseStep9Args(["--step", "9", "--digests"])).toThrow(/--out goes with --digests/);
    expect(() => parseStep9Args(["--step", "9", "--grade", "--arms", "Y0"])).toThrow(/belong to the plays/);
  });

  it("refuses a dirty tree, existing records, and a grade before the pick is named and pinned", () => {
    expect(() => step9Command(["--step", "9"], () => {}, { env: DIRTY })).toThrow(STEP9_DIRTY_REFUSAL);
    const root = join(tmp, "pkg");
    expect(() => step9Command(["--step", "9", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: null })).toThrow(STEP9_NO_PINS_REFUSAL);
    expect([POCKET_1_S9_PINS.stamp.harnessArm, POCKET_1_S9_PINS.stamp.tunablesDigest, POCKET_1_S9_PINS.stamp.overlayDigest]).toEqual(
      [STEP9_NAMED_ARM, stableDigest(rulesTunables("pocket-1.s9")), rulesTunables("pocket-1.s9").engineRules!.overlayDigest],
    );
    expect(() => step9Command(["--step", "9", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: "Y2", pins: undefined })).toThrow(STEP9_NO_PINS_REFUSAL);
    mkdirSync(join(root, "reports"), { recursive: true });
    writeFileSync(join(root, "reports/adr-089-step9.json"), "x");
    expect(() => step9Command(["--step", "9", "--grade"], () => {}, { env: ENV, pkgRoot: root })).toThrow(step9RecordsExistRefusal([join(root, "reports/adr-089-step9.json")]));
    expect(() => runStep9Digests({ env: DIRTY, preflight: preflightStep9() })).toThrow(STEP9_DIRTY_REFUSAL);
  });

  it("caches only from a clean tree and the full corpus, each arm-set once", () => {
    const preflight = preflightStep9();
    expect(() => runStep9({ env: DIRTY, preflight, cacheParent: tmp })).toThrow(STEP9_DIRTY_REFUSAL);
    expect(() => runStep9({ env: ENV, preflight, cacheParent: tmp, corpus: CORPUS })).toThrow(/full corpus alone/);
    let calls = 0;
    const play = (): Step9Record => {
      calls += 1;
      return played.Y0;
    };
    const first = runStep9({ env: ENV, preflight, cacheParent: tmp, arms: ["Y0"], seedSet: 1, play });
    expect([first.played, calls]).toEqual([["Y0.set1"], 1]);
    // The cached copy is a cut corpus's, so it does not stand for this build's arm.
    expect(() => runStep9({ env: ENV, preflight, cacheParent: tmp, arms: ["Y0"], seedSet: 1, play })).toThrow(/is not this build's arm/);
    expect(calls).toBe(1);
  });

  it("R-1 folds Y0 to Y2, holds Y0 to pocket-1.s8b's pins and the named build to the harness's Y2", () => {
    const preflight = preflightStep9();
    const got = runStep9Digests({ env: ENV, preflight, first: 1 });
    expect(Object.keys(got.arms)).toEqual([...STEP9_ARM_IDS]);
    expect([got.arms["Y0"]!.rules, got.arms["Y1"]!.rules, got.arms["Y2"]!.rules, got.y0Pins.compared]).toEqual(["pocket-1.s8b", "pocket-1.s7", "pocket-1.s9", false]);
    expect(got.check).toEqual({ flat: { games: 1, differing: 0 }, gen: { games: 1, differing: 0 } });
    expect(got.arms["Y0"]!.tunablesDigest).toBe(POCKET_1_S8B_PINS.stamp.tunablesDigest);
    expect(stableDigest(got.arms["Y0"]!.leagues)).not.toBe(stableDigest(got.arms["Y2"]!.leagues));
    expect(() => runStep9Digests({ env: ENV, preflight, first: 1, y0Pins: got.arms["Y2"]!.leagues as never })).toThrow(/Y0 does not replay pocket-1\.s8b's pins/);
  }, 600_000);
});
