/**
 * ADR-089's sack fix lane (`src/pocket/chase*.ts`; M.42, AM-34): the fold on hand-built event slices, the arms' trees, the
 * overlay key, the faults, the grade's verdicts and replay, the refusals and R-1's shape. Real plays are cut corpora; the
 * grade's records are played records copied to the eight arm-sets. No arm, digest or grade of record is made.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import { DEFAULT_TUNABLES } from "@ff/engine";
import { stableDigest } from "../src/harness/digest.js";
import { judgmentMetrics } from "../src/pocket/judgmentGrade.js";
import {
  chaseBundle, checkStamp, overlayDigestOf, POCKET_CHASE_START, rulesTunables, withOverlay, POCKET_1_S1_RULES, chaseOverlay, type ChaseBlock,
} from "../src/pocket/rules.js";
import { sanitize } from "../src/pocket/step0.js";
import { buildChaseArm, CHASE_ARM_IDS, CHASE_NAMED_ARM, CHASE_PARTS, chaseBlockOf, type ChaseArmId } from "../src/pocket/chaseArms.js";
import { chaseCommand, chaseRecordsExistRefusal, CHASE_NO_PINS_REFUSAL, parseChaseArgs } from "../src/pocket/chaseCommand.js";
import { chaseKeyOk, emptyChaseFold, foldChaseGame, roleOf, type ChaseFold } from "../src/pocket/chaseFold.js";
import {
  chaseFaultsOf, chaseShown, chaseSums, chaseValue, gradedRowsC, gradeChase, passesChaseCheck, recordKeyC, renderChaseReport, replayProblemsSF0,
  type TimingPass2ArmsJson,
} from "../src/pocket/chaseGrade.js";
import {
  CHASE_CACHE_DIR, CHASE_DIRTY_REFUSAL, CHASE_RECORDS, chaseArmsAt, planChase, playChaseArm, preflightChase, runChase, runChaseDigests,
  type ChaseRecord,
} from "../src/pocket/chaseRun.js";
import { hurriedPer100, timingArmShown } from "../src/pocket/timingGrade.js";
import type { TimingPreflight, TimingRecord } from "../src/pocket/timingRun.js";
import { buildTimingArm } from "../src/pocket/timingArms.js";
import type { TermDials } from "../src/pocket/windowGrade.js";

const ENV = { fingerprint: "test", commit: "abc", dirty: false, node: process.version };
const DIRTY = { ...ENV, dirty: true };
const tmp = mkdtempSync(join(tmpdir(), "chase-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const CORPUS = { flatFirst: 4, genThroughWeek: 1 };
const SETS = [1, 2] as const;
const LEAGUES = ["flat", "gen"] as const;

const ev = (type: string, payload: Record<string, unknown>): MatchEventEnvelope => ({ event: { type, playId: "p1", payload } }) as unknown as MatchEventEnvelope;
const scramble = (band: string): MatchEventEnvelope => ev("CHECK", { checkKind: "scramble", actors: ["qb", "de"], band, margin: 0, roll: { rngLabel: "x", total: 1 } });
const tackle = (who: string): MatchEventEnvelope => ev("CHECK", { checkKind: "break_tackle", actors: ["qb", who], margin: 0, roll: { rngLabel: "y", total: 1 } });

const POSITIONS = { qb: "QB", de: "DE", dt: "DT", lb: "LB", cb: "CB", fs: "S", t1: "LT" } as unknown as Record<string, Position>;
const positionOf = (id: string): Position | undefined => POSITIONS[id];
const SF3_T = buildChaseArm("SF3", { harness: true }).tunables;

interface PlaySpec {
  readonly blitz?: boolean;
  readonly won?: boolean;
  readonly run?: { readonly yards: number; readonly start: number };
  readonly sack?: boolean;
  readonly first?: string;
  readonly coverage?: string;
  readonly key?: unknown;
}

/** One pass play: the escape on tick 1.5, the run on tick 3.0. */
function play(spec: PlaySpec): MatchEventEnvelope[] {
  const rush = [{ rusher: "de", move: "BULL", alignment: "EDGE" }, ...(spec.blitz ? [{ rusher: "lb", move: "BULL", alignment: "EDGE" }] : [])];
  const start = {
    kind: "PASS_PLAY_V1",
    offense: {
      team: "A", call: "c", quarterback: "qb", readSystem: "PROGRESSION", protection: [], availableBlockers: [], routes: [], readOrder: [],
      ...(spec.key === undefined ? { chase: { run: true, room: true, takeoff: true } } : spec.key === null ? {} : { chase: spec.key }),
    },
    defense: {
      team: "B", rush, shownRush: [], coverage: spec.coverage ?? "ZONE",
      assignments: [
        { kind: "ZONE", defender: "fs", zone: { horizontal: "C", vertical: "DEEP" } },
        { kind: "ZONE", defender: "lb", zone: { horizontal: "C", vertical: "SHORT" } },
        { kind: "MAN", defender: "cb", covers: "t1" },
      ],
    },
    situation: { down: 1, distance: 10, ballOn: 25, clockSeconds: 900 },
    scoring: { failedScramble: "SACK" },
    snap: { ballX: 0, offense: [], defense: [] },
  };
  const events: MatchEventEnvelope[] = [
    ev("PLAY_START", start),
    ev("TICK", { tick: 1.5 }),
    ev("POCKET_PLACES", { seconds: 1.5, qb: { x: 0, y: -5 }, rushers: [{ rusher: "de", x: 4, y: -5 }] }),
    scramble(spec.won === false ? "CAUGHT_FROM_BEHIND" : "ESCAPED"),
  ];
  if (spec.won !== false) events.push(ev("QB_DECISION", { choice: "SCRAMBLE", direction: "RIGHT" }));
  if (spec.run !== undefined) {
    events.push(ev("TICK", { tick: 3 }), ev("QB_DECISION", { choice: "SCRAMBLE" }), tackle(spec.first ?? "lb"), tackle("fs"),
      ev("RUN_RESOLUTION", { carryType: "SCRAMBLE", yards: spec.run.yards, yardsBeforeContact: spec.run.start }));
  } else if (spec.sack !== true) events.push(ev("THROW", { target: "t1" }));
  events.push(ev("PLAY_RESULT", { turnover: false, yards: 0, clockRunoff: 6 }));
  return events;
}

const foldOf = (...plays: MatchEventEnvelope[][]): ChaseFold => {
  const fold = emptyChaseFold();
  foldChaseGame(fold, plays.flatMap((p, i) => p.map((e) => ({ event: { ...(e.event as object), playId: `p${String(i)}` } }) as unknown as MatchEventEnvelope)), SF3_T, positionOf);
  return fold;
};

describe("the overlay key and the block (M.42 R124)", () => {
  it("restates the engine's CHASE_START", () => {
    const source = readFileSync(fileURLToPath(new URL("../../engine/src/tunables.ts", import.meta.url)), "utf8");
    const from = source.indexOf("export const CHASE_START");
    const literal = source.slice(source.indexOf("= ", from) + 2, source.indexOf("\n});", from) + 3).replace(/;\s*$/, "");
    const theirs = (new Function(`return ${literal};`) as () => unknown)();
    expect(POCKET_CHASE_START).toEqual(theirs);
  });

  it("is covered by the overlay digest and refused outside the harness tag and a block clock", () => {
    const block = chaseBlockOf("SF3")!;
    const t = chaseBundle(block);
    expect(t.pocket.chase).toEqual(block);
    expect(checkStamp(t, "pocket-1.s7")).toBe(t);
    expect(overlayDigestOf(t)).not.toBe(overlayDigestOf(rulesTunables("pocket-1.s9h")));
    expect(() => checkStamp({ ...t, pocket: { ...t.pocket, chase: { ...block, takeoff: { on: false } } } }, "pocket-1.s7")).toThrow(/a dial changed/);
    expect(() => withOverlay(DEFAULT_TUNABLES, POCKET_1_S1_RULES, chaseOverlay(block))).toThrow();
    expect(() => checkStamp({ ...DEFAULT_TUNABLES, pocket: { ...DEFAULT_TUNABLES.pocket, chase: block } }, "legacy")).toThrow(/pocket\.chase/);
  });
});

describe("the arms (R130)", () => {
  it("has SF0 as pocket-1.s9h's tree and SF1 to SF3 one block apart, differing in the on flags alone", () => {
    const sf0 = buildChaseArm("SF0");
    const s9h = rulesTunables("pocket-1.s9h");
    expect({ ...sf0.tunables, engineRules: undefined }).toEqual({ ...s9h, engineRules: undefined });
    expect(sf0.overlayDigest).toBe("fnv1a:015234ba");
    // By its own name, so R-1 can hold SF0 to the name's pins (the name is in the stream).
    expect([sf0.rules, sf0.tunables]).toEqual(["pocket-1.s9h", s9h]);
    expect({ ...sf0.tunables, engineRules: undefined }).toEqual({ ...buildTimingArm("X5", { harness: true }).tunables, engineRules: undefined });
    for (const id of ["SF1", "SF2", "SF3"] as const) {
      const arm = buildChaseArm(id, { harness: true });
      expect(arm.rules).toBe("pocket-1.s7");
      expect(checkStamp(arm.tunables, arm.rules)).toBe(arm.tunables);
      const { engineRules: _a, ...mine } = arm.tunables;
      const { engineRules: _b, ...base } = sf0.tunables;
      const { chase, ...pocket } = mine.pocket;
      expect(stableDigest({ ...mine, pocket })).toBe(stableDigest(base));
      const block = chase as ChaseBlock;
      expect({ run: block.run.on, room: block.room.on, takeoff: block.takeoff.on }).toEqual(CHASE_PARTS[id]);
      expect({ ...block, run: { ...block.run, on: true }, room: { ...block.room, on: true }, takeoff: { on: true } }).toEqual(POCKET_CHASE_START);
    }
    const named = buildChaseArm("SF3");
    expect([named.rules, named.tunables]).toEqual(["pocket-1.s9c", rulesTunables("pocket-1.s9c")]);
    expect(named.overlayDigest).toBe("fnv1a:eb7595a7");
    expect(chaseBlockOf("SF0")).toBeUndefined();
    expect(CHASE_NAMED_ARM).toBe("SF3");
    expect(new Set(CHASE_ARM_IDS.map((id) => buildChaseArm(id, { harness: true }).digest)).size).toBe(4);
  });

  it("plans eight arm-sets in a cache and records of their own", () => {
    const p = planChase({ shard: { index: 2, count: 4 } });
    expect(p.targets).toHaveLength(8);
    expect(p.mine.map((t) => `${t.id}.${String(t.seedSet)}`)).toEqual(["SF0.2", "SF2.2"]);
    expect(() => planChase({ arms: ["X5"] })).toThrow(/not an arm/);
    expect([CHASE_CACHE_DIR, ...CHASE_RECORDS]).toEqual(["data-cache/pocket-chase", "reports/adr-089-chase.md", "reports/adr-089-chase.json"]);
  });
});

describe("the fold (R131, R132) on hand-built slices", () => {
  it("counts the won escape once, the run that gains, the failed run's sack and the blitz split", () => {
    const fold = foldOf(
      play({ run: { yards: 6, start: 3 } }),
      play({ run: { yards: -2, start: -4 }, first: "de", coverage: "MAN" }),
      play({ won: false, sack: true }),
      play({ blitz: true }),
    );
    const t = chaseSums(fold.games);
    expect(t.NO_BLITZ).toEqual({ dropbacks: 3, sacks: 2, rolls: 3, rollsUnder2: 3, won: 2, wonUnder2: 2, runs: 2, gained: 1, gainYards: 6, outSacks: 1 });
    expect(t.BLITZ).toMatchObject({ dropbacks: 1, won: 1, runs: 0, sacks: 0 });
    expect(chaseValue("chase.runsGained", t)).toBeCloseTo(100 / 3);
    expect(chaseValue("chase.runMeanGain", t)).toBe(6);
    expect(chaseValue("chase.outSacks", t)).toBeCloseTo(100 / 3);
    expect(chaseValue("chase.blitzEscapeGap", t)).toBeCloseTo(100 - 200 / 3);
    expect(chaseValue("s9t.noBlitzSacks", t)).toBeCloseTo(200 / 3);
    const s = fold.shown.NO_BLITZ;
    expect(s.coverage.ZONE).toEqual({ n: 1, sum: 6 });
    expect(s.coverage.MAN).toEqual({ n: 0, sum: 0 });
    expect(s.startYards).toEqual({ "3": 1, "-4": 1 });
    expect(s.firstMan).toMatchObject({ UNDERNEATH: 1, RUSHER: 1 });
    // The start is (+3, -5) and the rusher stands at (4, -5).
    expect(s.nearest).toEqual([1, 1]);
    expect([fold.keyFaults, fold.runsWithoutEscape]).toEqual([0, 0]);
  });

  it("reads the first man by the card: rusher, underneath, deep, man, else other", () => {
    const assignments = [
      { kind: "ZONE", defender: "a", zone: { vertical: "BACKFIELD" } }, { kind: "ZONE", defender: "b", zone: { vertical: "INTERMEDIATE" } },
      { kind: "ZONE", defender: "c", zone: { vertical: "VERY_DEEP" } }, { kind: "MAN", defender: "d" },
    ];
    const rushers = new Set(["r", "a"]);
    expect(["r", "a", "b", "c", "d", "z"].map((id) => roleOf(id, rushers, assignments))).toEqual(["RUSHER", "RUSHER", "UNDERNEATH", "DEEP", "MAN", "OTHER"]);
  });

  it("faults a PLAY_START key against the tree and a run with no won escape", () => {
    expect(chaseKeyOk({ offense: { chase: { run: true, room: true, takeoff: true } } }, SF3_T)).toBe(true);
    expect(chaseKeyOk({ offense: {} }, SF3_T)).toBe(false);
    expect(chaseKeyOk({ offense: { chase: { run: true, room: true, takeoff: false } } }, SF3_T)).toBe(false);
    const sf0 = buildChaseArm("SF0").tunables;
    expect(chaseKeyOk({ offense: {} }, sf0)).toBe(true);
    expect(chaseKeyOk({ offense: { chase: { run: false, room: false, takeoff: false } } }, sf0)).toBe(false);
    const fold = foldOf(play({ won: false, run: { yards: 4, start: 1 } }), play({ key: null }));
    expect([fold.runsWithoutEscape, fold.keyFaults]).toEqual([1, 1]);
  });

  it("takes each edge of a band as a pass", () => {
    for (const [id, inside, outside] of [["chase.runsGained", [4, 7.5], [3.9, 7.6]], ["chase.runMeanGain", [5.5, 9], [5.4, 9.1]], ["chase.outSacks", [0, 2], [2.1]], ["chase.blitzEscapeGap", [-3, 3], [-3.1, 3.1]], ["s9t.noBlitzSacks", [5, 7.5], [4.9, 7.6]]] as const) {
      for (const v of inside) expect(passesChaseCheck(id, v), `${id} ${String(v)}`).toBe(true);
      for (const v of outside) expect(passesChaseCheck(id, v), `${id} ${String(v)}`).toBe(false);
    }
  });
});

describe("real plays, the grade, the command and R-1", () => {
  let preflight: TimingPreflight;
  let played: Record<ChaseArmId, ChaseRecord>;
  let records: Map<string, ChaseRecord>;
  let pass2: TimingPass2ArmsJson;
  let W: TermDials;

  beforeAll(() => {
    preflight = preflightChase();
    const armOf = chaseArmsAt(preflight);
    W = armOf("SF0").tunables.qb.window;
    played = Object.fromEntries(CHASE_ARM_IDS.map((id) => [id, playChaseArm(armOf(id), 1, { env: ENV, preflight, corpus: CORPUS })])) as Record<ChaseArmId, ChaseRecord>;
    records = new Map();
    for (const id of CHASE_ARM_IDS) for (const s of SETS) records.set(recordKeyC(id, s), structuredClone(played[id]));
    const sf0 = played.SF0 as unknown as TimingRecord;
    const x5 = sanitize({
      ...timingArmShown(sf0, W),
      hurried: { flat: hurriedPer100(sf0, "flat"), gen: hurriedPer100(sf0, "gen") },
      hurriedAway: { flat: hurriedPer100(sf0, "flat", "hurriedAway"), gen: hurriedPer100(sf0, "gen", "hurriedAway") },
    });
    pass2 = JSON.parse(JSON.stringify({ "X5.set1": x5, "X5.set2": x5 })) as TimingPass2ArmsJson;
  }, 900_000);

  it("holds no stream fault on any arm, and SF0 runs from the line while SF3 starts its runs by the chase", () => {
    for (const id of CHASE_ARM_IDS) expect(chaseFaultsOf(id, played[id]), id).toEqual([]);
    for (const l of LEAGUES) {
      const starts = (id: ChaseArmId): string[] => Object.keys(played[id].chase[l].shown.NO_BLITZ.startYards).concat(Object.keys(played[id].chase[l].shown.BLITZ.startYards));
      expect(starts("SF0").every((y) => y === "0"), l).toBe(true);
      expect(starts("SF3").some((y) => y !== "0"), l).toBe(true);
      expect(chaseShown(played.SF0, l, "SF0").start.ALL.median).toBeNull();
    }
  });

  it("grades the five checks on SF3, renders its report, and refuses a missing arm-set, a replay difference and a fault", () => {
    const input = () => ({ records, term: W, pass2, amendments: "a", fingerprint: "f", commit: "c" });
    const g = gradeChase(input());
    expect(g.clauses.map((c) => c.id)).toEqual(["chase.runsGained", "chase.runMeanGain", "chase.outSacks", "chase.blitzEscapeGap", "s9t.noBlitzSacks"]);
    expect(g.clauses[0]!.values.some((v) => v.startsWith("gen set 1: SF3:"))).toBe(true);
    expect(Object.keys(g.arms)).toHaveLength(8);
    const text = renderChaseReport(g);
    expect(text).toContain("AM-34");
    expect(text).toContain("| measure | SF0 | SF1 | SF2 | SF3 |");
    expect(stableDigest(gradedRowsC(records))).toBe(stableDigest(gradedRowsC(records)));
    const short = new Map(records);
    short.delete("SF2.set2");
    expect(() => gradeChase({ ...input(), records: short })).toThrow(/not played yet: SF2.set2/);
    expect(replayProblemsSF0(records, pass2, W)).toEqual([]);
    const moved = structuredClone(pass2) as Record<string, { league: { gen: { under2: number } } }>;
    moved["X5.set2"]!.league.gen.under2 += 1;
    expect(() => gradeChase({ ...input(), pass2: moved as never })).toThrow(/set 2 gen: SF0's shown rows differ/);
    const faulty = new Map(records);
    const bad = structuredClone(records.get("SF1.set1")!);
    bad.chase.gen.keyFaults = 2;
    faulty.set("SF1.set1", bad);
    expect(() => gradeChase({ ...input(), records: faulty })).toThrow(/stream fault/);
  });

  it("parses its own flags and refuses a dirty tree, an unrecorded pin, its own records and a committed --out", () => {
    expect(parseChaseArgs(["--chase", "--shard", "1/4", "--arms", "SF0,SF3"])).toMatchObject({ mode: "play", arms: ["SF0", "SF3"] });
    expect(() => parseChaseArgs(["--chase", "--digests"])).toThrow(/--out goes with --digests/);
    expect(() => parseChaseArgs(["--chase", "--grade", "--arms", "SF0"])).toThrow(/belong to the plays/);
    const pkgRoot = join(tmp, "pkg");
    mkdirSync(join(pkgRoot, "reports"), { recursive: true });
    const log = (): void => undefined;
    const run = (argv: string[], extra: Record<string, unknown> = {}) => () => chaseCommand(argv, log, { env: ENV, pkgRoot, ...extra });
    expect(() => chaseCommand(["--chase"], log, { env: DIRTY, pkgRoot })).toThrow(CHASE_DIRTY_REFUSAL);
    expect(run(["--chase", "--grade"], { named: false })).toThrow(CHASE_NO_PINS_REFUSAL);
    expect(run(["--chase", "--grade"], { named: true, pins: undefined })).toThrow(CHASE_NO_PINS_REFUSAL);
    expect(run(["--chase", "--digests", "--out", join(pkgRoot, "reports/adr-089-chase.json")])).toThrow(/committed record/);
    writeFileSync(join(pkgRoot, "reports/adr-089-chase.md"), "x");
    expect(run(["--chase", "--grade"])).toThrow(chaseRecordsExistRefusal([join(pkgRoot, "reports/adr-089-chase.md")]));
  });

  it("caches an arm-set once and refuses another build's", () => {
    const cacheParent = join(tmp, "cache");
    const opts = { env: ENV, preflight, cacheParent, arms: ["SF0"], seedSet: 1 as const };
    const first = runChase({ ...opts, play: () => played.SF0 });
    expect(first.played).toEqual(["SF0.set1"]);
    expect(() => runChase({ ...opts, play: () => played.SF0 })).toThrow(/is not this build's arm/);
  });

  it("R-1 plays SF0 to SF3", () => {
    const d = runChaseDigests({ env: ENV, preflight, first: 2 });
    expect(Object.keys(d.arms)).toEqual([...CHASE_ARM_IDS]);
    expect(d.sf0Pins.compared).toBe(false);
    expect(d.amendments).toBe(preflight.amendments);
  }, 600_000);
});
