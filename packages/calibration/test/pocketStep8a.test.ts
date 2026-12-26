/**
 * ADR-089 step 8a's lane (`src/pocket/step8a*.ts`; M.20, AM-28): the arms, the folds and the two proofs, the grade's
 * verdict words, the replay check, the refusals and R-1's shape. Real plays are cut corpora; the grade's records are one
 * played record copied to the eight arm-sets and edited.
 */
import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { CALLER_VERSIONS, type CallerVersion } from "../src/caller/anticipate.js";
import { canonicalise, stableDigest } from "../src/harness/digest.js";
import { GOLDEN_PINS } from "../src/pocket/golden.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import { POCKET_1_S7J_PINS, POCKET_1_S8A_OFF, POCKET_1_S8A_PINS } from "../src/pocket/namedPins.js";
import { checkStamp, POCKET_1_S7J_RULES, rulesTunables, situationBundle, situationOverlay, withOverlay, type SituationFixesBlock } from "../src/pocket/rules.js";
import { sanitize } from "../src/pocket/step0.js";
import { buildStep8aArm, STEP8A_FIXES } from "../src/pocket/step8aArms.js";
import { parseStep8aArgs, step8aCommand, step8aRecordsExistRefusal, STEP8A_NO_PINS_REFUSAL } from "../src/pocket/step8aCommand.js";
import { emptyStep8aFold, foldStep8aGame, type Step8aFold } from "../src/pocket/step8aFold.js";
import { gapOf, gradeStep8a, q1q3Clauses, recordKey8a, renderStep8aReport, replayProblems, step8aFaultsOf, type JudgmentArmsJson, type OffRecord } from "../src/pocket/step8aGrade.js";
import {
  EARLIER_BUILD_PINS, pinDifferences, planStep8a, playStep8aArm, preflightStep8a, runStep8a, runStep8aDigests, step8aArmsAt, STEP8A_DIRTY_REFUSAL, STEP8A_NOT_NAMED_REFUSAL,
  type Step8aRecord,
} from "../src/pocket/step8aRun.js";

const BOTH: SituationFixesBlock = { twoMinuteOnHalves: true, goalToGo: true };
const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "step8a-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));

describe("step 8a's arms and rules (R58, R59)", () => {
  it("U0 is pocket-1.s7j as named; U1 to U3 are its tree with each arm's two leaves, stamped pocket-1.s7", () => {
    const u0 = buildStep8aArm("U0");
    expect([u0.rules, u0.tunables]).toEqual([POCKET_1_S7J_RULES, rulesTunables(POCKET_1_S7J_RULES)]);
    for (const id of ["U1", "U2", "U3"] as const) {
      const arm = buildStep8aArm(id, { harness: true });
      expect([arm.rules, arm.tunables.game.situationFixes]).toEqual(["pocket-1.s7", STEP8A_FIXES[id]]);
      const { situationFixes: _fixes, ...game } = arm.tunables.game;
      expect(game).toEqual(u0.tunables.game);
      expect(arm.tunables.pocket).toEqual(u0.tunables.pocket);
      expect(checkStamp(arm.tunables, "pocket-1.s7")).toBe(arm.tunables);
    }
    const named = buildStep8aArm("U3");
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s8a", rulesTunables("pocket-1.s8a")]);
    expect(new Set(["U0", "U1", "U2", "U3"].map((id) => buildStep8aArm(id as "U0", { harness: true }).tunablesDigest)).size).toBe(4);
  });

  it("refuses the block under an earlier name, under legacy, or with a leaf missing", () => {
    const s7j = rulesTunables(POCKET_1_S7J_RULES);
    const patched = { ...s7j, game: { ...s7j.game, situationFixes: BOTH } };
    expect(() => checkStamp(patched, POCKET_1_S7J_RULES)).toThrow(/carries no situation fixes|a dial changed/);
    const { engineRules: _stamp, ...legacyWithBlock } = patched;
    expect(() => checkStamp(legacyWithBlock as never, "legacy")).toThrow(/no rules stamp/);
    const base = situationBundle(BOTH);
    expect(() => withOverlay(rulesTunables("legacy"), "pocket-1.s7l", situationOverlay(BOTH))).toThrow(/carries no situation fixes/);
    expect(() => situationBundle({ twoMinuteOnHalves: true } as never)).toThrow(/must state twoMinuteOnHalves and goalToGo/);
    expect(base.engineRules?.name).toBe("pocket-1.s7");
  });
});

describe("the plan and the command line", () => {
  it("plans the eight arm-sets and shards them", () => {
    expect(planStep8a().targets.map((t) => `${t.id}.${String(t.seedSet)}`)).toEqual(["U0.1", "U0.2", "U1.1", "U1.2", "U2.1", "U2.2", "U3.1", "U3.2"]);
    expect(planStep8a({ arms: ["U3", "U0"], seedSet: 2, shard: { index: 2, count: 2 } }).mine).toEqual([{ id: "U3", seedSet: 2 }]);
    expect(() => planStep8a({ arms: ["U4"] })).toThrow(/is not an arm/);
  });

  it("parses the three runs and refuses their mixtures", () => {
    expect(parseStep8aArgs(["--step", "8a", "--shard", "1/4", "--arms", "U0,U3"])).toEqual({ mode: "play", shard: { index: 1, count: 4 }, arms: ["U0", "U3"] });
    expect(parseStep8aArgs(["--step", "8a", "--grade"]).mode).toBe("grade");
    expect(parseStep8aArgs(["--step", "8a", "--digests", "--out", "/tmp/a.json"]).out).toBe("/tmp/a.json");
    expect(() => parseStep8aArgs(["--step", "8a", "--digests"])).toThrow(/--out goes with --digests/);
    expect(() => parseStep8aArgs(["--step", "8a", "--grade", "--arms", "U0"])).toThrow(/belong to the plays/);
    expect(() => parseStep8aArgs(["--step", "8a", "--fit"])).toThrow(/unknown argument/);
  });

  it("refuses a dirty tree, existing records, and a grade before the name, the pins and the OFF evidence are recorded", () => {
    expect(() => step8aCommand(["--step", "8a"], () => {}, { env: DIRTY })).toThrow(STEP8A_DIRTY_REFUSAL);
    const root = join(tmp, "pkg");
    expect(() => step8aCommand(["--step", "8a", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: false })).toThrow(STEP8A_NO_PINS_REFUSAL);
    expect(() => step8aCommand(["--step", "8a", "--grade"], () => {}, { env: ENV, pkgRoot: root, named: true, pins: undefined })).toThrow(STEP8A_NO_PINS_REFUSAL);
    mkdirSync(join(root, "reports"), { recursive: true });
    writeFileSync(join(root, "reports/adr-089-step8a.md"), "x");
    expect(() => step8aCommand(["--step", "8a", "--grade"], () => {}, { env: ENV, pkgRoot: root })).toThrow(step8aRecordsExistRefusal([join(root, "reports/adr-089-step8a.md")]));
  });

  it("refuses R-1 on a dirty tree, and names the build it needs", () => {
    const preflight = preflightStep8a();
    expect(() => runStep8aDigests({ env: DIRTY, preflight })).toThrow(STEP8A_DIRTY_REFUSAL);
    expect(STEP8A_NOT_NAMED_REFUSAL).toContain("pocket-1.s8a");
  });
});

// --- the folds and the proofs ------------------------------------------------------------------------------------------

const ev = (type: string, payload: unknown, playId?: string): MatchEventEnvelope => ({ at: 0, event: { type, payload, ...(playId === undefined ? {} : { playId }) } }) as unknown as MatchEventEnvelope;
const snap = (id: string, clockSeconds: number, extra: Record<string, unknown> = {}): MatchEventEnvelope => ev("PLAY_START", { kind: "RUN_PLAY_V1", situation: { down: 1, distance: 10, ballOn: 50, clockSeconds, ...extra } }, id);
const result = (id: string, clockRunoff: number): MatchEventEnvelope => ev("PLAY_RESULT", { yards: 0, turnover: false, clockRunoff }, id);

describe("what is counted (R60 to R63)", () => {
  const tunables = rulesTunables(POCKET_1_S7J_RULES);
  const fold = (events: MatchEventEnvelope[]): Step8aFold => {
    const f = emptyStep8aFold();
    foldStep8aGame(f, events, tunables);
    return f;
  };

  it("reads the flag by the period and the snap's clock", () => {
    const f = fold([
      ev("PERIOD_START", { period: 1, clockSeconds: 900 }), snap("a", 100, { twoMinute: true }),
      ev("PERIOD_START", { period: 2, clockSeconds: 900 }), snap("b", 120, { twoMinute: true }), snap("c", 121, { twoMinute: false }), snap("d", 60, { twoMinute: false }),
      ev("PERIOD_START", { period: 5, clockSeconds: 600 }), snap("e", 10, { twoMinute: true }),
    ]);
    expect(f.flag).toEqual({ snaps: 5, carried: 5, up: 3, upOutsideHalves: 1, offHalvesRule: 2, offQuarterRule: 1, noClock: 0 });
  });

  it("counts snaps above the yards to the goal line, interceptions returned inside the 10 and first-and-goal", () => {
    const f = fold([
      ev("PERIOD_START", { period: 1, clockSeconds: 900 }),
      snap("a", 800, { ballOn: 95, distance: 10 }),
      ev("POSSESSION_CHANGE", { cause: "INTERCEPTION", ballOn: 93 }), snap("b", 700, { ballOn: 93, distance: 7 }),
      ev("POSSESSION_CHANGE", { cause: "INTERCEPTION", ballOn: 20 }), snap("c", 600, { ballOn: 20 }),
      ev("POSSESSION_CHANGE", { cause: "PUNT", ballOn: 93 }), snap("d", 500, { ballOn: 93, distance: 7, down: 2 }),
      ev("GAME_END", { home: 21, away: 17 }),
    ]);
    expect(f.distance).toEqual({ snaps: 4, above: 1, firstAbove: ["a: 10 with 5 to the goal line"], interceptions: 2, inside10: 1, inside10Distances: [7] });
    expect(f.firstAndGoal).toEqual({ snaps: 2, below: 0, equal: 1, above: 1, distanceSum: 17, yardsSum: 12 });
    expect(f.points).toBe(38);
  });

  it("reads the huddle between snaps of one drive and period, to the later snap's window", () => {
    const f = fold([
      ev("PERIOD_START", { period: 1, clockSeconds: 900 }),
      snap("a", 200), result("a", 5), snap("b", 163), result("b", 5), snap("c", 100), result("c", 5), snap("d", 95), result("d", 40),
      ev("DRIVE_START", {}), snap("e", 20), result("e", 1),
      ev("PERIOD_START", { period: 2, clockSeconds: 900 }), snap("g", 900),
    ]);
    // a to b: 200 - 5 - 163 = 32 (REST); b to c: 163 - 5 - 100 = 58 (other, Q1Q3_END); c to d: 0; d to e is a new drive.
    expect([f.huddle.REST, f.huddle.Q1Q3_END]).toEqual([
      { gaps: 1, seconds: 32, zero: 0, huddle: 1, twoMinuteHuddle: 0, other: 0 },
      { gaps: 2, seconds: 58, zero: 1, huddle: 0, twoMinuteHuddle: 0, other: 1 },
    ]);
  });
});

// --- real plays, then the grade --------------------------------------------------------------------------------------

let records: Map<string, Step8aRecord>;
let played: Record<"U0" | "U3", Step8aRecord>;
let q1: JudgmentArmsJson;
const OFF: OffRecord = { measuredAt: "abc", r1Sha256: "def", legacyCallers: ["v1"], builds: ["pocket-1.s7j"] };
const TOL = { "s8a.q1q3": 0.5813, "s8a.q1q3.passRate": 1.2261, "s8a.q1q3.timeToThrow": 0.026065 };

beforeAll(() => {
  const preflight = preflightStep8a();
  const armOf = step8aArmsAt(preflight);
  const corpus = { flatFirst: 2, genThroughWeek: 1 };
  played = { U0: playStep8aArm(armOf("U0"), 1, { env: ENV, preflight, corpus }), U3: playStep8aArm(armOf("U3"), 1, { env: ENV, preflight, corpus }) };
  records = new Map();
  for (const id of ["U0", "U1", "U2", "U3"] as const) {
    for (const s of [1, 2] as const) records.set(recordKey8a(id, s), structuredClone(id === "U0" || id === "U2" ? played.U0 : played.U3));
  }
  // U2's flag is the per-quarter one; make its copy read so, its distance the fixed one.
  for (const s of [1, 2] as const) {
    const u2 = records.get(recordKey8a("U2", s))!;
    for (const l of ["flat", "gen"] as const) {
      u2.s8a[l].flag.carried = u2.s8a[l].flag.snaps;
      u2.s8a[l].distance.above = 0;
    }
  }
  q1 = Object.fromEntries([1, 2].map((s) => [`Q1.set${String(s)}`, { metrics: sanitize({ flat: judgmentMetrics(played.U0.judgment.flat), gen: judgmentMetrics(played.U0.judgment.gen) }), causes: sanitize({ flat: played.U0.judgment.flat.causes, gen: played.U0.judgment.gen.causes }) }])) as unknown as JudgmentArmsJson;
}, 300_000);

describe("real plays", () => {
  it("U3 keeps the flag to the halves and the distance to the goal line; U0 publishes no flag; no stream fault", () => {
    for (const l of ["flat", "gen"] as const) {
      const u3 = played.U3.s8a[l];
      expect([u3.flag.carried, u3.flag.offHalvesRule, u3.flag.upOutsideHalves, u3.distance.above]).toEqual([u3.flag.snaps, 0, 0, 0]);
      expect(u3.flag.up).toBeGreaterThan(0);
      expect(played.U0.s8a[l].flag.carried).toBe(0);
      // The comparator's Q1Q3_END is the registry's row, count for count.
      const q = played.U3.s8a[l].comparator.reduce((a, g) => ({ n: a.n + g.Q1Q3_END.pressured, k: a.k + g.Q1Q3_END.pressuredThrowaways }), { n: 0, k: 0 });
      const row = played.U3.report.rows.find((r) => r.id === "situation_q1q3_last_two")!.values[l];
      if (q.n === 0) expect(row).toBeNull();
      else expect((100 * q.k) / q.n).toBeCloseTo(row!, 9);
    }
    expect([...step8aFaultsOf("U0", "U0", played.U0), ...step8aFaultsOf("U3", "U3", played.U3)]).toEqual([]);
  });
});

describe("the grade (R61, R62)", () => {
  const grade = (r = records, q = q1): ReturnType<typeof gradeStep8a> => gradeStep8a({ records: r, tolerances: TOL, off: OFF, q1: q, amendments: "a", fingerprint: "f", commit: "c" });
  const edit = (f: (r: Map<string, Step8aRecord>) => void): Map<string, Step8aRecord> => {
    const r = new Map([...records].map(([k, v]) => [k, structuredClone(v)]));
    f(r);
    return r;
  };

  it("passes the structural clauses on clean records, and renders the report", () => {
    const g = grade();
    expect(g.clauses.map((c) => [c.id, c.kind])).toEqual([["s8a.flag", "structural"], ["s8a.distance", "structural"], ["s8a.off", "structural"], ["s8a.q1q3", "graded"], ["s8a.q1q3.passRate", "graded"], ["s8a.q1q3.timeToThrow", "graded"]]);
    expect(g.clauses.slice(0, 3).map((c) => c.verdict)).toEqual(["PASS", "PASS", "PASS"]);
    expect(g.differences.some((d) => d.arm === "U1" && d.metric === "pass rate %")).toBe(true);
    const md = renderStep8aReport(g);
    expect(md).toContain("**s8a.q1q3**");
    expect(md).toContain("P2S");
  });

  it("fails a structural clause by name on a flag outside a half or a distance above the goal line", () => {
    const g = grade(edit((r) => {
      r.get("U3.set2")!.s8a.flat.flag.offHalvesRule = 1;
      r.get("U2.set1")!.s8a.gen.distance.above = 2;
    }));
    expect(g.clauses.slice(0, 2).map((c) => c.verdict)).toEqual(["FAIL", "FAIL"]);
    expect(g.misses.filter((m) => m.startsWith("s8a.flag") || m.startsWith("s8a.distance"))).toHaveLength(2);
  });

  it("reads the gap on gen set 1 against the filed tolerance, set 2 beside, with the split words", () => {
    // Every game's Q1Q3_END has the rest's pass rate, or a far one.
    const set = (set1: boolean, set2: boolean): Map<string, Step8aRecord> => edit((r) => {
      for (const [s, ok] of [[1, set1], [2, set2]] as const) {
        for (const g of r.get(`U3.set${String(s)}`)!.s8a.gen.games) {
          g.REST = { snaps: 100, dropbacks: 60, throwaways: 3, attempts: 50, releaseSum: 130 };
          g.Q1Q3_END = ok ? { ...g.REST } : { snaps: 100, dropbacks: 80, throwaways: 3, attempts: 50, releaseSum: 130 };
        }
      }
    });
    const word = (a: boolean, b: boolean): string => q1q3Clauses(set(a, b), TOL).clauses.find((c) => c.id === "s8a.q1q3.passRate")!.verdict;
    expect([word(true, true), word(false, false), word(true, false), word(false, true)]).toEqual(["PASS", "FAIL", "PASS (split)", "FAIL (split)"]);
    const g = q1q3Clauses(set(false, true), TOL);
    expect(g.misses.some((m) => m.startsWith("s8a.q1q3.passRate"))).toBe(true);
  });

  it("pairs the two windows' games in the gap's SE: identical windows have none", () => {
    const games = records.get("U3.set1")!.s8a.gen.games.map((g) => ({ ...g, Q1Q3_END: { ...g.REST } }));
    expect(gapOf(games, "pass_rate", 100, "t")).toMatchObject({ gap: 0, se: 0 });
  });

  it("notes D6 when flat's gap moves against gen's, the verdict standing", () => {
    const g = q1q3Clauses(edit((r) => {
      for (const l of ["flat", "gen"] as const) {
        for (const [id, dropbacks] of [["U0", 60], ["U3", l === "flat" ? 70 : 50]] as const) {
          for (const x of r.get(`${id}.set1`)!.s8a[l].games) {
            x.REST = { snaps: 100, dropbacks: 60, throwaways: 3, attempts: 50, releaseSum: 130 };
            x.Q1Q3_END = { ...x.REST, dropbacks };
          }
        }
      }
    }), TOL);
    expect(g.d6.some((d) => d.startsWith("s8a.q1q3.passRate"))).toBe(true);
  });

  it("replays U0 against the judgment's Q1: a difference stops the grade", () => {
    expect(replayProblems(records, q1)).toEqual([]);
    const moved = structuredClone(q1) as unknown as Record<string, { metrics: { gen: { sacksPer100: { value: number } } } }>;
    moved["Q1.set2"]!.metrics.gen.sacksPer100.value += 1;
    expect(replayProblems(records, moved as unknown as JudgmentArmsJson)).toEqual(["set 2 gen: U0's judgment rows differ from Q1's"]);
    expect(() => grade(records, moved as unknown as JudgmentArmsJson)).toThrow(/replay check fails/);
  });

  it("writes nothing on a missing arm-set or a stream fault", () => {
    expect(() => grade(edit((r) => r.delete("U2.set2")))).toThrow(/not played yet: U2.set2/);
    expect(() => grade(edit((r) => void (r.get("U0.set1")!.s8a.gen.flag.carried = 3)))).toThrow(/U0 carries twoMinute/);
    expect(() => grade(edit((r) => void (r.get("U2.set1")!.s8a.flat.flag.offQuarterRule = 1)))).toThrow(/U2's flag differs/);
  });
});

describe("the runs", () => {
  it("cache only from a clean tree, and each arm-set once", () => {
    const preflight = preflightStep8a();
    expect(() => runStep8a({ env: DIRTY, preflight, cacheParent: tmp })).toThrow(STEP8A_DIRTY_REFUSAL);
    let calls = 0;
    const play = (): Step8aRecord => {
      calls += 1;
      return played.U0;
    };
    const first = runStep8a({ env: ENV, preflight, cacheParent: tmp, arms: ["U0"], seedSet: 1, play });
    expect([first.played, calls]).toEqual([["U0.set1"], 1]);
    // The cached copy is a cut corpus's, so it does not stand for this build's arm.
    expect(() => runStep8a({ env: ENV, preflight, cacheParent: tmp, arms: ["U0"], seedSet: 1, play })).toThrow(/is not this build's arm/);
    expect(calls).toBe(1);
  });

  it("R-1 folds U0 to U3, checks the named build plays U3, and reads the OFF proof from its own plays", () => {
    const preflight = preflightStep8a();
    const legacyPlay = (league: "flat" | "gen", caller: CallerVersion): { canonicalFold: string; byteFold: string; events: number } => {
      const p = GOLDEN_PINS[league][caller];
      return { canonicalFold: p.canonicalFold, byteFold: p.byteFold, events: p.events };
    };
    const got = runStep8aDigests({ env: ENV, preflight, first: 1, legacyPlay, callers: ["v7"] });
    expect(got.arms["U3"]!.rules).toBe("pocket-1.s8a");
    expect(Object.keys(got.arms)).toEqual(["U0", "U1", "U2", "U3"]);
    expect(got.check).toEqual({ flat: { games: 1, differing: 0 }, gen: { games: 1, differing: 0 } });
    expect(Object.keys(got.off.builds)).toEqual(["pocket-1.s5b", "pocket-1.s6l", "pocket-1.s7l", "pocket-1.s7j"]);
    expect(got.off.builds["pocket-1.s7j"]!["gen"]!.first10).toBeDefined();
    expect(canonicalise(got.arms["U1"]!.leagues)).not.toBe(canonicalise(got.arms["U0"]!.leagues));
    expect(stableDigest(got.arms["U0"]!.leagues)).not.toBe(stableDigest(got.arms["U3"]!.leagues));
    expect(() => runStep8aDigests({ env: ENV, preflight, first: 1, legacyPlay: () => ({ canonicalFold: "x", byteFold: "x", events: 0 }), callers: ["v7"] })).toThrow(/OFF proof fails: legacy flat v7/);
  }, 300_000);

  it("records R-1's OFF evidence: every caller under legacy and every earlier named build", () => {
    expect([...POCKET_1_S8A_OFF.legacyCallers]).toEqual([...CALLER_VERSIONS]);
    expect([...POCKET_1_S8A_OFF.builds]).toEqual(Object.keys(EARLIER_BUILD_PINS));
    expect(POCKET_1_S8A_OFF.measuredAt).toBe(POCKET_1_S8A_PINS.measuredAt);
    expect(POCKET_1_S8A_PINS.stamp.tunablesDigest).toBe(stableDigest(rulesTunables("pocket-1.s8a")));
  });

  it("names a pin's differences field by field", () => {
    const pin = POCKET_1_S7J_PINS.leagues.flat;
    expect(pinDifferences(pin, pin)).toEqual([]);
    expect(pinDifferences({ ...pin, events: pin.events + 1, first10: { ...pin.first10, byteFold: "x" } }, pin)).toEqual([`events ${String(pin.events + 1)}, pinned ${String(pin.events)}`, `first10.byteFold x, pinned ${pin.first10.byteFold}`]);
  });
});
