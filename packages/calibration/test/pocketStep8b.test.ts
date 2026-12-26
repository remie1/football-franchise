/**
 * ADR-089 step 8b's lane (`src/pocket/step8b*.ts`; M.22, M.23, AM-29): the block in calibration's closed set, the arms, the
 * term recomputed from the stream, the groups, the grade's verdict words, the replay check, the refusals and R-1's shape.
 * Real plays are cut corpora; the grade's records are played records copied to the twelve arm-sets and edited.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { canonicalise, stableDigest } from "../src/harness/digest.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { POCKET_1_S8A_PINS, POCKET_1_S8B_PINS } from "../src/pocket/namedPins.js";
import { checkStamp, overlayDigestOf, rulesTunables, situationTermBundle, situationTermOverlay, withOverlay, type SituationTermBlock } from "../src/pocket/rules.js";
import { deadlineChoiceOf } from "../src/pocket/s6Checks.js";
import { situationShiftOf } from "../src/pocket/situationShift.js";
import { sanitize } from "../src/pocket/step0.js";
import { playShown } from "../src/pocket/step8aGrade.js";
import { buildStep8aArm } from "../src/pocket/step8aArms.js";
import { playStep8aArm, preflightStep8a, step8aArmsAt } from "../src/pocket/step8aRun.js";
import { buildStep8bArm, SITUATION_MIX, STEP8B_ARM_IDS, STEP8B_TERMS } from "../src/pocket/step8bArms.js";
import { parseStep8bArgs, step8bCommand, step8bRecordsExistRefusal, STEP8B_NO_PINS_REFUSAL } from "../src/pocket/step8bCommand.js";
import { bandOf, emptyStep8bFold, foldStep8bGame, groupsOf, placeOf, STEP8B_CELL_KEYS, termKeyOf, type Step8bCell, type Step8bFold, type Step8bGroup } from "../src/pocket/step8bFold.js";
import {
  centringClause, gradedRows, gradeStep8b, recordKey8b, renderStep8bReport, replayProblems8b, step8bFaultsOf, termShares, termSummary,
  type Step8aArmsJson, type Step8bBounds,
} from "../src/pocket/step8bGrade.js";
import { planStep8b, playStep8bArm, preflightStep8b, runStep8b, runStep8bDigests, step8bArmsAt, STEP8B_DIRTY_REFUSAL, STEP8B_NOT_NAMED_REFUSAL, type Step8bRecord } from "../src/pocket/step8bRun.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "step8b-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const V5 = STEP8B_TERMS.V5!;

describe("step 8b's block and arms (R66 to R68)", () => {
  it("states each arm's weights and places, every arm with the cap, the mix and the slope", () => {
    expect(STEP8B_ARM_IDS.map((id) => STEP8B_TERMS[id] === undefined ? null : [STEP8B_TERMS[id]!.weights, Object.values(STEP8B_TERMS[id]!.places)])).toEqual([
      null,
      [{ sticks: 0.6, halfEnd: 0, trailingLate: 0 }, [false, true, true, true]],
      [{ sticks: 0.6, halfEnd: 0, trailingLate: 0 }, [true, false, false, false]],
      [{ sticks: 0, halfEnd: -0.35, trailingLate: 0.1 }, [true, true, true, true]],
      [{ sticks: 0.6, halfEnd: 0, trailingLate: 0 }, [true, true, true, true]],
      [{ sticks: 0.6, halfEnd: -0.35, trailingLate: 0.1 }, [true, true, true, true]],
    ]);
    for (const id of STEP8B_ARM_IDS.slice(1)) {
      const t = STEP8B_TERMS[id]!;
      expect([t.distanceCap, t.mix, t.pointsPerSecond]).toEqual([10, { sticksFactor: 0.218, halfEnd: 0.1445, trailingLate: 0.074 }, 16]);
    }
  });

  it("V0 is pocket-1.s8a as named; V1 to V5 add the block alone, stamped pocket-1.s7 at their own digests", () => {
    const v0 = buildStep8bArm("V0");
    expect([v0.rules, v0.tunables]).toEqual(["pocket-1.s8a", rulesTunables("pocket-1.s8a")]);
    for (const id of STEP8B_ARM_IDS.slice(1)) {
      const arm = buildStep8bArm(id, { harness: true });
      expect([arm.rules, arm.tunables.pocket.situation]).toEqual(["pocket-1.s7", STEP8B_TERMS[id]]);
      const { situation: _s, ...pocket } = arm.tunables.pocket;
      expect(pocket).toEqual(v0.tunables.pocket);
      expect(arm.tunables.game).toEqual(v0.tunables.game);
      expect(arm.overlayDigest).toBe(overlayDigestOf(arm.tunables));
      expect(checkStamp(arm.tunables, "pocket-1.s7")).toBe(arm.tunables);
    }
    const named = buildStep8bArm("V5");
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s8b", rulesTunables("pocket-1.s8b")]);
    expect(new Set(STEP8B_ARM_IDS.map((id) => buildStep8bArm(id, { harness: true }).tunablesDigest)).size).toBe(6);
  });

  it("refuses the block under an earlier name, under legacy, without the fixes or with a leaf missing or wrong", () => {
    const s8a = rulesTunables("pocket-1.s8a");
    const patched = { ...s8a, pocket: { ...s8a.pocket, situation: V5 } };
    expect(() => checkStamp(patched, "pocket-1.s8a")).toThrow(/carries no situation term|a dial changed/);
    const restamped = { ...patched, engineRules: { name: "pocket-1.s8a" as const, overlayDigest: overlayDigestOf(patched) } };
    expect(() => checkStamp(restamped, "pocket-1.s8a")).toThrow(/pocket-1\.s8a carries no situation term \(pocket\.situation\)/);
    const { engineRules: _stamp, ...bare } = patched;
    expect(() => checkStamp(bare as never, "legacy")).toThrow(/pocket\.situation/);
    expect(() => withOverlay(rulesTunables("legacy"), "pocket-1.s7l", situationTermOverlay(V5))).toThrow(/carries no situation term|carries no situation fixes/);
    const overlay = situationTermOverlay(V5);
    const { game: _game, ...noFixes } = overlay;
    expect(() => withOverlay(rulesTunables("legacy"), "pocket-1.s7", noFixes, { rule: "PER_RUSHER" })).toThrow(/without the situation fixes' block/);
    const bad = (b: unknown): unknown => situationTermBundle(b as SituationTermBlock);
    expect(() => bad({ ...V5, pointsPerSecond: undefined })).toThrow(/pocket\.situation/);
    expect(() => bad({ ...V5, extra: 1 })).toThrow(/exactly weights, distanceCap, mix, places, pointsPerSecond/);
    expect(() => bad({ ...V5, mix: { ...V5.mix, halfEnd: 1.2 } })).toThrow(/share from 0 to 1/);
    expect(() => bad({ ...V5, distanceCap: 2.5 })).toThrow(/whole number above 0/);
    expect(() => bad({ ...V5, places: { ...V5.places, count: 1 } })).toThrow(/true or false/);
  });
});

describe("the plan and the command line", () => {
  it("plans the twelve arm-sets and shards them", () => {
    expect(planStep8b().targets).toHaveLength(12);
    expect([1, 2, 3, 4].flatMap((index) => planStep8b({ shard: { index, count: 4 } }).mine)).toHaveLength(12);
    expect(planStep8b({ arms: ["V5", "V0"], seedSet: 2, shard: { index: 2, count: 2 } }).mine).toEqual([{ id: "V5", seedSet: 2 }]);
    expect(() => planStep8b({ arms: ["V6"] })).toThrow(/is not an arm/);
  });

  it("parses the three runs and refuses their mixtures", () => {
    expect(parseStep8bArgs(["--step", "8b", "--shard", "1/4", "--arms", "V0,V5"])).toEqual({ mode: "play", shard: { index: 1, count: 4 }, arms: ["V0", "V5"] });
    expect(parseStep8bArgs(["--step", "8b", "--grade"]).mode).toBe("grade");
    expect(parseStep8bArgs(["--step", "8b", "--digests", "--out", "/tmp/a.json"]).out).toBe("/tmp/a.json");
    expect(() => parseStep8bArgs(["--step", "8b", "--digests"])).toThrow(/--out goes with --digests/);
    expect(() => parseStep8bArgs(["--step", "8b", "--grade", "--arms", "V0"])).toThrow(/belong to the plays/);
  });

  it("refuses a dirty tree, existing records, and a grade before the name and the pins are recorded", () => {
    expect(() => step8bCommand(["--step", "8b"], () => {}, { env: DIRTY })).toThrow(STEP8B_DIRTY_REFUSAL);
    const root = join(tmp, "pkg");
    expect(() => step8bCommand(["--step", "8b", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: false })).toThrow(STEP8B_NO_PINS_REFUSAL);
    expect(() => step8bCommand(["--step", "8b", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: true, pins: undefined })).toThrow(STEP8B_NO_PINS_REFUSAL);
    mkdirSync(join(root, "reports"), { recursive: true });
    writeFileSync(join(root, "reports/adr-089-step8b.json"), "x");
    expect(() => step8bCommand(["--step", "8b", "--grade"], () => {}, { env: ENV, pkgRoot: root })).toThrow(step8bRecordsExistRefusal([join(root, "reports/adr-089-step8b.json")]));
    expect(() => runStep8bDigests({ env: DIRTY, preflight: preflightStep8b() })).toThrow(STEP8B_DIRTY_REFUSAL);
    expect(STEP8B_NOT_NAMED_REFUSAL).toContain("pocket-1.s8b");
  });
});

// --- the term and the groups from a stream ----------------------------------------------------------------------------

const ev = (type: string, payload: unknown, playId?: string): MatchEventEnvelope => ({ at: 0, event: { type, payload, ...(playId === undefined ? {} : { playId }) } }) as unknown as MatchEventEnvelope;
const snap = (id: string, offense: string, down: number, distance: number, ballOn: number, clockSeconds: number): MatchEventEnvelope =>
  ev("PLAY_START", { kind: "PASS_PLAY_V1", offense: { call: "c", readSystem: "r", quarterback: "q", team: offense }, defense: { team: "x", rush: [], shownRush: [] }, situation: { down, distance, ballOn, clockSeconds } }, id);

describe("what is counted (R66, R69, R70)", () => {
  it("reads the term's pieces from the situation, the period and the running score", () => {
    const tunables = rulesTunables("pocket-1.s8a");
    const fold = emptyStep8bFold();
    foldStep8bGame(
      fold,
      [
        ev("GAME_START", { home: "H", away: "A" }),
        ev("PERIOD_START", { period: 1, clockSeconds: 900 }), snap("a", "H", 3, 14, 40, 60),
        ev("SCORE", { home: 0, away: 7 }),
        ev("PERIOD_START", { period: 2, clockSeconds: 900 }), snap("b", "H", 1, 10, 30, 120), snap("c", "A", 4, 3, 50, 100), snap("d", "H", 2, 5, 50, 121),
        ev("PERIOD_START", { period: 5, clockSeconds: 600 }), snap("e", "H", 3, 8, 50, 30),
      ],
      tunables,
    );
    expect(fold.term).toEqual({
      [termKeyOf({ sticksYards: 10, halfEnd: false, behind: false })]: 1,
      [termKeyOf({ sticksYards: 0, halfEnd: true, behind: true })]: 1,
      [termKeyOf({ sticksYards: 3, halfEnd: true, behind: false })]: 1,
      [termKeyOf({ sticksYards: 0, halfEnd: false, behind: false })]: 1,
      [termKeyOf({ sticksYards: 8, halfEnd: true, behind: true })]: 1,
    });
    expect(termShares(fold.term)).toEqual({ dropbacks: 5, thirdOrFourth: 0.6, sticksFactor: 0.42, halfEnd: 0.6, trailingLate: 0.4 });
    // V5's weights: 0.6 x 0.42 - 0.35 x 0.6 + 0.1 x 0.4, less c = 0.087625.
    expect(termSummary(fold.term, "V0").mean).toBeCloseTo(0.6 * 0.42 - 0.35 * 0.6 + 0.1 * 0.4 - 0.087625, 12);
    expect(fold.games).toHaveLength(1);
    expect(fold.games[0]!.ALL!.dropbacks).toBe(5);
    expect(fold.games[0]!.OVERTIME!.dropbacks).toBe(1);
    expect(fold.games[0]!.HALF_END_TRAILING!.dropbacks).toBe(1);
  });

  it("leaves goal-to-go out of the by-down rows and the distance bands, keeps 7 to 10, and sorts the bands", () => {
    const g = (down: number, distance: number, ballOn: number): readonly Step8bGroup[] => groupsOf({ down, distance, ballOn, window: "REST" });
    expect(g(3, 8, 50)).toEqual(["ALL", "REST", "THIRD", "THIRD_7_10"]);
    expect(g(3, 8, 92)).toEqual(["ALL", "REST"]);
    expect(g(1, 10, 50)).toEqual(["ALL", "REST", "EARLY"]);
    expect(g(2, 6, 50)).toEqual(["ALL", "REST"]);
    expect(g(4, 7, 50)).toEqual(["ALL", "REST", "FOURTH"]);
    expect([1, 2, 3, 4, 5, 6, 7, 10, 11].map(bandOf)).toEqual(["THIRD_1_2", "THIRD_1_2", "THIRD_3_4", "THIRD_3_4", "THIRD_5_6", "THIRD_5_6", "THIRD_7_10", "THIRD_7_10", "THIRD_11_UP"]);
  });

  it("reads a throwaway's place from its rollRef's label", () => {
    const at = ["movement/t2.0:movement", "movement/t2.0/p:contact", "movement/t3.0:deadline", "movement/t1.0/p:alarm", "movement/t3.0:hemmed", undefined, "movement/t1.0:clean"].map(placeOf);
    expect(at).toEqual(["mustAct", "contact", "deadline", "alarm", "hemmed", "clock", "other"]);
  });
});

// --- the restatements the step-7 proofs read -----------------------------------------------------------------------------

describe("the term in the step-7 restatements (R66)", () => {
  const tunables = situationTermBundle(V5);
  const snapAt = { down: 3, distance: 8, clockSeconds: 30 };

  it("is s at the snap under the block, 0 without it, and needs the period and the score", () => {
    // 0.6 x 0.8 - 0.35 + 0.1, less 0.087625.
    expect(situationShiftOf(tunables, snapAt, { period: 4, margin: -3 }, "t")).toBeCloseTo(0.48 - 0.35 + 0.1 - 0.087625, 12);
    expect(situationShiftOf(tunables, snapAt, { period: 3, margin: -3 }, "t")).toBeCloseTo(0.48 - 0.087625, 12);
    expect(situationShiftOf(rulesTunables("pocket-1.s8a"), snapAt, undefined, "t")).toBe(0);
    expect(() => situationShiftOf(tunables, snapAt, undefined, "t")).toThrow(/reads the period and the score/);
  });

  it("lowers the deadline's THROWAWAY appeal under the deadline place alone", () => {
    const run = (t: typeof tunables, shift: number): string => deadlineChoiceOf(t, 10, () => 70, 0, shift).choice;
    const s8a = rulesTunables("pocket-1.s8a");
    // A large s lowers THROWAWAY below RUN; without the block the shift changes nothing.
    expect([run(tunables, -10), run(tunables, 10), run(s8a, 10)]).toEqual(["THROWAWAY", "RUN", run(s8a, 0)]);
    expect(run(situationTermBundle(STEP8B_TERMS.V2!), 10)).toBe(run(s8a, 0));
  });
});

// --- real plays, then the grade --------------------------------------------------------------------------------------

let records: Map<string, Step8bRecord>;
let played: Record<"V0" | "V5", Step8bRecord>;
let step8a: Step8aArmsJson;
const BOUNDS: Step8bBounds = { thirdDownLo: 3, p2sLo: -3, p2sHi: 3 };
const CORPUS = { flatFirst: 2, genThroughWeek: 1 };

beforeAll(() => {
  const preflight = preflightStep8b();
  const armOf = step8bArmsAt(preflight);
  played = { V0: playStep8bArm(armOf("V0"), 1, { env: ENV, preflight, corpus: CORPUS }), V5: playStep8bArm(armOf("V5"), 1, { env: ENV, preflight, corpus: CORPUS }) };
  records = new Map();
  for (const id of STEP8B_ARM_IDS) for (const s of [1, 2] as const) records.set(recordKey8b(id, s), structuredClone(id === "V0" ? played.V0 : played.V5));
  // Step 8a's U3, played the same way, written as its records hold it.
  const pre8a = preflightStep8a();
  const u3 = playStep8aArm(step8aArmsAt(pre8a)("U3"), 1, { env: ENV, preflight: pre8a, corpus: CORPUS });
  const arm = (s: 1 | 2): unknown => sanitize({
    play: { flat: playShown(u3.s8a.flat, `U3/flat/set${String(s)}`), gen: playShown(u3.s8a.gen, `U3/gen/set${String(s)}`) },
    metrics: { flat: judgmentMetrics(u3.judgment.flat), gen: judgmentMetrics(u3.judgment.gen) },
    causes: { flat: u3.judgment.flat.causes, gen: u3.judgment.gen.causes },
    timeToThrow: u3.report.timeToThrow,
    rows: u3.report.rows,
  });
  step8a = JSON.parse(JSON.stringify({ "U3.set1": arm(1), "U3.set2": arm(2) })) as Step8aArmsJson;
}, 300_000);

describe("real plays", () => {
  it("V0 and V5 count the judgment's dropbacks, carry the fixes and fault nowhere; V5 moves the stream", () => {
    for (const id of ["V0", "V5"] as const) expect(step8bFaultsOf(id, played[id])).toEqual([]);
    for (const l of ["flat", "gen"] as const) {
      const f = played.V5.s8b[l];
      expect(f.places.other).toBe(0);
      expect(termShares(f.term).dropbacks).toBe(played.V5.judgment[l].total.dropbacks);
    }
    expect(canonicalise(played.V5.s8b)).not.toBe(canonicalise(played.V0.s8b));
  });

  it("V0's rows equal step 8a's U3, label for label, and a moved value stops the grade", () => {
    expect(replayProblems8b(records, step8a)).toEqual([]);
    const moved = structuredClone(step8a) as unknown as Record<string, { play: { gen: { passRate: number } } }>;
    moved["U3.set2"]!.play.gen.passRate += 1;
    expect(replayProblems8b(records, moved as unknown as Step8aArmsJson)).toEqual(["set 2 gen: V0's play rows differ from U3's"]);
    expect(() => gradeStep8b({ records, bounds: BOUNDS, step8a: moved as unknown as Step8aArmsJson, amendments: "a", fingerprint: "f", commit: "c" })).toThrow(/replay check fails/);
  });
});

describe("the grade (R69)", () => {
  const grade = (r = records): ReturnType<typeof gradeStep8b> => gradeStep8b({ records: r, bounds: BOUNDS, step8a, amendments: "a", fingerprint: "f", commit: "c" });
  const edit = (f: (r: Map<string, Step8bRecord>) => void): Map<string, Step8bRecord> => {
    const r = new Map([...records].map(([k, v]) => [k, structuredClone(v)]));
    f(r);
    return r;
  };
  const cell = (over: Partial<Step8bCell>): Step8bCell => ({ ...(Object.fromEntries(STEP8B_CELL_KEYS.map((k) => [k, 0])) as Step8bCell), ...over });
  /** Each game of V5's gen at set `s` carries these groups and nothing else (the graded rows read no other). */
  const setGroups = (r: Map<string, Step8bRecord>, s: 1 | 2, groups: Partial<Record<Step8bGroup, Step8bCell>>): void => {
    const fold = r.get(recordKey8b("V5", s))!.s8b.gen as Step8bFold;
    fold.games = fold.games.map(() => structuredClone(groups));
  };
  const clean = (third: number, earlyTA: number, trail: number, trailRelease: number): Partial<Record<Step8bGroup, Step8bCell>> => ({
    EARLY: cell({ pressured: 100, pressuredSacks: 20, pressuredThrowaways: earlyTA }),
    THIRD: cell({ pressured: 100, pressuredSacks: third, pressuredThrowaways: 5 }),
    REST: cell({ pressured: 100, pressuredSacks: 20, attempts: 100, release: 260 }),
    HALF_END_TRAILING: cell({ pressured: 100, pressuredSacks: trail, attempts: 100, release: trailRelease }),
    HALF_END_LEVEL_OR_LEADING: cell({ pressured: 100, pressuredSacks: 21, attempts: 100, release: 262 }),
  });
  const verdicts = (r: Map<string, Step8bRecord>): Record<string, string> => Object.fromEntries(gradedRows(r, BOUNDS).clauses.map((c) => [c.id, c.verdict]));

  it("passes and fails each graded row on gen set 1, set 2 giving the split words", () => {
    const pass = clean(25, 9, 22, 270);
    const fail = clean(21, 4, 30, 255);
    const of = (one: typeof pass, two: typeof pass): Record<string, string> => verdicts(edit((r) => {
      setGroups(r, 1, one);
      setGroups(r, 2, two);
    }));
    const ids = ["s8b.thirdDown", "s8b.pressuredThrowawayByDown", "s8b.p2sBySituation", "s8b.tttTrailing"];
    expect(of(pass, pass)).toEqual(Object.fromEntries(ids.map((i) => [i, "PASS"])));
    expect(of(fail, fail)).toEqual(Object.fromEntries(ids.map((i) => [i, "FAIL"])));
    expect(of(pass, fail)).toEqual(Object.fromEntries(ids.map((i) => [i, "PASS (split)"])));
    expect(of(fail, pass)).toEqual(Object.fromEntries(ids.map((i) => [i, "FAIL (split)"])));
    const g = gradedRows(edit((r) => setGroups(r, 1, fail)), BOUNDS);
    expect(g.misses.some((m) => m.startsWith("s8b.thirdDown"))).toBe(true);
  });

  it("notes D6 when flat's statistic moves against gen's, each against V0", () => {
    const g = gradedRows(edit((r) => {
      for (const l of ["flat", "gen"] as const) {
        for (const [id, third] of [["V0", 20], ["V5", l === "flat" ? 15 : 25]] as const) {
          const fold = r.get(recordKey8b(id, 1))!.s8b[l];
          fold.games = fold.games.map(() => structuredClone(clean(third, 9, 22, 270)));
        }
      }
    }), BOUNDS);
    expect(g.d6.some((d) => d.startsWith("s8b.thirdDown"))).toBe(true);
  });

  it("centers on V0's gen set 1: shares off by a dropback in a thousand fail", () => {
    const shaped = (half: number): Map<string, Step8bRecord> => edit((r) => {
      r.get("V0.set1")!.s8b.gen.term = {
        // 10,000 dropbacks: sticks factor 0.2180, half's end 0.1445, behind 0.0740.
        [termKeyOf({ sticksYards: 10, halfEnd: false, behind: false })]: 2180,
        [termKeyOf({ sticksYards: 0, halfEnd: true, behind: true })]: 740,
        [termKeyOf({ sticksYards: 0, halfEnd: true, behind: false })]: half - 740,
        [termKeyOf({ sticksYards: 0, halfEnd: false, behind: false })]: 10000 - 2180 - half,
      };
    });
    expect(SITUATION_MIX).toEqual({ sticksFactor: 0.218, halfEnd: 0.1445, trailingLate: 0.074 });
    expect(centringClause(shaped(1445)).verdict).toBe("PASS");
    expect(centringClause(shaped(1455)).verdict).toBe("FAIL");
  });

  it("renders the report with every clause, the two structural first", () => {
    const g = grade();
    expect(g.clauses.map((c) => [c.id, c.kind])).toEqual([
      ["s8b.centring", "structural"], ["s8b.patience", "structural"], ["s8b.thirdDown", "graded"], ["s8b.pressuredThrowawayByDown", "graded"],
      ["s8b.p2sBySituation", "graded"], ["s8b.tttTrailing", "graded"], ["s8b.halfEnd.clean", "reported"], ["s8b.halfEnd.pressured", "reported"],
    ]);
    expect(g.clauses[1]!.verdict).toBe("PASS");
    expect(g.differences.some((d) => d.arm === "V5" && d.metric === "THIRD p2s")).toBe(true);
    const md = renderStep8bReport(g);
    expect(md).toContain("**s8b.thirdDown**");
    expect(md).toContain("P2S");
  });

  it("writes nothing on a missing arm-set or a stream fault", () => {
    expect(() => grade(edit((r) => r.delete("V3.set2")))).toThrow(/not played yet: V3.set2/);
    expect(() => grade(edit((r) => void (r.get("V2.set1")!.s8a.gen.distance.above = 1)))).toThrow(/above the yards to the goal line/);
    expect(() => grade(edit((r) => void (r.get("V4.set1")!.s8b.flat.term = {})))).toThrow(/counts differ from the judgment's/);
  });
});

describe("the runs", () => {
  it("records R-1's pins on the named build", () => {
    expect([POCKET_1_S8B_PINS.stamp.harnessArm, POCKET_1_S8B_PINS.stamp.tunablesDigest]).toEqual(["V5", stableDigest(rulesTunables("pocket-1.s8b"))]);
    expect(POCKET_1_S8B_PINS.stamp.overlayDigest).toBe(rulesTunables("pocket-1.s8b").engineRules!.overlayDigest);
  });

  it("cache only from a clean tree, and each arm-set once", () => {
    const preflight = preflightStep8b();
    expect(() => runStep8b({ env: DIRTY, preflight, cacheParent: tmp })).toThrow(STEP8B_DIRTY_REFUSAL);
    let calls = 0;
    const play = (): Step8bRecord => {
      calls += 1;
      return played.V0;
    };
    const first = runStep8b({ env: ENV, preflight, cacheParent: tmp, arms: ["V0"], seedSet: 1, play });
    expect([first.played, calls]).toEqual([["V0.set1"], 1]);
    // The cached copy is a cut corpus's, so it does not stand for this build's arm.
    expect(() => runStep8b({ env: ENV, preflight, cacheParent: tmp, arms: ["V0"], seedSet: 1, play })).toThrow(/is not this build's arm/);
    expect(calls).toBe(1);
  });

  it("R-1 folds V0 to V5, holds V0 to its pins and the named build to the harness's V5", () => {
    const preflight = preflightStep8b();
    const got = runStep8bDigests({ env: ENV, preflight, first: 1 });
    expect(got.arms["V5"]!.rules).toBe("pocket-1.s8b");
    expect(Object.keys(got.arms)).toEqual([...STEP8B_ARM_IDS]);
    expect(got.check).toEqual({ flat: { games: 1, differing: 0 }, gen: { games: 1, differing: 0 } });
    expect(got.v0Pins.compared).toBe(false);
    expect(stableDigest(got.arms["V0"]!.leagues)).not.toBe(stableDigest(got.arms["V5"]!.leagues));
    // A difference from the pins V0 is held to fails the run.
    expect(() => runStep8bDigests({ env: ENV, preflight, first: 1, v0Pins: POCKET_1_S8A_PINS.leagues })).toThrow(/V0 does not replay pocket-1\.s8a's pins/);
    expect(buildStep8aArm("U3").tunablesDigest).toBe(buildStep8bArm("V0").tunablesDigest);
  }, 300_000);
});
