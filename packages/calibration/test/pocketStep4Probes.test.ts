/**
 * ADR-089 step 4: THE PROBES (`pocket/step4Probes.ts`, `runStep4Probes`; AM-7 items 13 and 14; review F9, F10).
 *
 * P6, P7 and P8 are in contracts, so a probe's arm builds; AM-6 and AM-7 are filed (ADR-089
 * Appendix H, H.8 and H.9) and step 4's view is pinned, so the committed file is refused nothing, and
 * the refusals are held on a copy cut to AM-5. These tests:
 *  - hold the refusals (AM-6, AM-7, the pin, a test's withheld petition, a dirty tree; the arm
 *    itself under a withheld petition), none of which makes a cache;
 *  - hold the probes' own run ids and cache: no arm id, no arm cache path, a stamp naming the overrides;
 *  - check the readings (pure) on hand-made figures: the release probe's 2 SE line in its direction,
 *    the paired SE, the play-level pairs and their verdicts;
 *  - with the gates flipped through the tests' own switch (`STEP4_PETITIONS_GRANTED`), run the whole
 *    probe harness on a constructed case: golden games played under C1 with the probe's real
 *    override, re-stamped pocket-1.s4 in memory and given THROWING hits and contests whose odds read
 *    the overridden ratings. Release that cuts hits passes the release falsifier, release that does
 *    nothing fails it; a quarterback's strength that lowers the margin passes the rating falsifier, one
 *    that raises it fails it. The same run read twice is the same.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { type MatchEventEnvelope } from "@ff/contracts";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_PATH, amendmentsAtStep, amendmentsDigest, loadAmendments } from "../src/pocket/amendments.js";
import { STEP1_RUN_IDS, STEP2_RUN_IDS, STEP3_RUN_IDS, STEP4_RUN_IDS } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { goldenFixtures } from "../src/pocket/corpus.js";
import { buildFixture } from "../src/harness/schedule.js";
import { loadFiled } from "../src/pocket/filed.js";
import { ratingOverridesReach } from "../src/pocket/ratingOverride.js";
import { STEP4_PETITIONS_GRANTED } from "../src/pocket/rules.js";
import { parsePocketArgs } from "../src/pocket/step0.js";
import { jsonText, type Step1Env } from "../src/pocket/step1.js";
import { gradeStep4, preflightStep4, runStep4Probes, STEP4_DIRTY_REFUSAL, STEP4_GATES_REFUSAL } from "../src/pocket/step4.js";
import {
  gradeStep4Probes,
  independentDiff,
  pairedDiff,
  playLevelReading,
  playPairOf,
  probeFileOf,
  releaseReading,
  STEP4_PROBE_RUN_IDS,
  STEP4_PROBE_RUNS,
  STEP4_PROBE_TARGETS,
  type PlayProbeRecord,
  type ProbeGame,
  type ProbeGamesPlayer,
  type ProbeRecord,
  type ProbeRecords,
} from "../src/pocket/step4Probes.js";

const PKG = resolve(import.meta.dirname, "..");
const FILED = join(PKG, FILED_PATH);
const AMENDMENTS = join(PKG, AMENDMENTS_PATH);
const ENV: Step1Env = { fingerprint: "0123456789abcdef", commit: "c".repeat(40), dirty: false, node: "v22.0.0-test" };

const scratch: string[] = [];
const tempDir = (label: string): string => {
  const dir = mkdtempSync(join(tmpdir(), `ff-step4-probes-${label}-`));
  scratch.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

// --- stand-ins for AM-6 and AM-7 (tests only; as pocketStep4.test.ts writes them) -------------------------

const AM_DIR = tempDir("am");
/** A copy of the committed amendments file cut to `keep` entries; its path and its step-4 view's digest. */
const cutTo = (keep: number): { readonly path: string; readonly pin: string } => {
  const json = JSON.parse(readFileSync(AMENDMENTS, "utf8")) as { entries: unknown[] };
  json.entries = json.entries.slice(0, keep);
  const path = join(AM_DIR, `amendments-${String(keep)}.json`);
  writeFileSync(path, jsonText(json));
  return { path, pin: amendmentsDigest(amendmentsAtStep(loadAmendments(path, loadFiled(FILED)), "4")) };
};
/** The committed file: AM-6 and AM-7 filed (ADR-089 Appendix H, H.8 and H.9), step 4's view pinned. */
const BOTH = { path: AMENDMENTS, pin: amendmentsDigest(amendmentsAtStep(loadAmendments(AMENDMENTS, loadFiled(FILED)), "4")) };
/** The file cut to AM-5: neither AM-6 nor AM-7 filed. */
const NONE = cutTo(5);
const granted = { pin: BOTH.pin, petitions: STEP4_PETITIONS_GRANTED };

// --- the refusals ------------------------------------------------------------------------------------------

describe("the probes are refused by name before anything plays, as every step-4 run is", () => {
  const nothing: ProbeGamesPlayer = () => {
    throw new Error("nothing plays");
  };
  it("runStep4Probes: AM-6 first, then a withheld petition, then a dirty tree; no cache is made", () => {
    const parent = join(tempDir("refuse"), "probes");
    expect(() => runStep4Probes({ cacheParent: parent, filedPath: FILED, amendmentsPath: NONE.path, env: ENV, playGames: nothing, preflight: { pin: NONE.pin } })).toThrow(/AM-6/);
    expect(() => runStep4Probes({ cacheParent: parent, filedPath: FILED, amendmentsPath: BOTH.path, env: ENV, playGames: nothing, preflight: { pin: BOTH.pin, petitions: { P8: false } } })).toThrow(STEP4_GATES_REFUSAL);
    expect(() => runStep4Probes({ cacheParent: parent, filedPath: FILED, amendmentsPath: BOTH.path, env: ENV, playGames: nothing, preflight: { pin: BOTH.pin, petitions: { P6: true, P7: true, P8: false } } })).toThrow(STEP4_GATES_REFUSAL);
    expect(() => runStep4Probes({ cacheParent: parent, filedPath: FILED, amendmentsPath: BOTH.path, env: { ...ENV, dirty: true }, playGames: nothing, preflight: { pin: BOTH.pin } })).toThrow(STEP4_DIRTY_REFUSAL);
    expect(() => runStep4Probes({ cacheParent: parent, filedPath: FILED, amendmentsPath: BOTH.path, env: { ...ENV, dirty: true }, playGames: nothing, preflight: granted })).toThrow(STEP4_DIRTY_REFUSAL);
    expect(existsSync(parent)).toBe(false);
  });

  it("--probes is step 4's flag and takes --shard, --cache, --report and --out only", () => {
    expect(parsePocketArgs(["--step", "4", "--probes"], "/w")).toEqual({ step: 4, probes: true });
    expect(parsePocketArgs(["--step", "4", "--probes", "--shard", "2/3", "--cache", "c", "--report", "r.md", "--out", "o.json"], "/w")).toEqual({ step: 4, probes: true, shard: { index: 2, count: 3 }, cache: "/w/c", report: "/w/r.md", out: "/w/o.json" });
    expect(() => parsePocketArgs(["--step", "4", "--probes", "--arms", "A0"], "/w")).toThrow(/--probes plays step 4's probes only; .*not --arms/);
    expect(() => parsePocketArgs(["--step", "4", "--probes", "--part1"], "/w")).toThrow(/not --part1/);
    expect(() => parsePocketArgs(["--step", "3", "--probes"], "/w")).toThrow(/--probes: step 4's flag, not step 3's/);
  });
});

// --- their own run ids and cache -----------------------------------------------------------------------------

describe("the probes' run ids, cache paths and stamps are their own", () => {
  it("no probe id is an arm id of any step, and every target has its own file", () => {
    const armIds = new Set<string>([...STEP1_RUN_IDS, ...STEP2_RUN_IDS, ...STEP3_RUN_IDS, ...STEP4_RUN_IDS]);
    for (const id of STEP4_PROBE_RUN_IDS) {
      expect(id, id).toMatch(/^PR-/);
      expect(armIds.has(id), id).toBe(false);
    }
    const files = STEP4_PROBE_TARGETS.map((t) => probeFileOf("/c", t));
    expect(new Set(files).size).toBe(files.length);
    expect(STEP4_PROBE_TARGETS).toHaveLength(STEP4_PROBE_RUNS.length * 2 + 1);
    for (const f of files) expect(f).toMatch(/^\/c\/PR-[A-Z0-9-]+(\.set[12])?\.json$/);
  });

  it("the rusher probes raise the men who reach him: every defense's interior linemen and ends (review 2 S1)", () => {
    const { index, fixtures } = goldenFixtures("flat");
    const { snapshot } = buildFixture(index, fixtures[0]!);
    for (const id of ["PR-RUSHER-TACKLING", "PR-RUSHER-SPEED"]) {
      const reach = ratingOverridesReach(snapshot, STEP4_PROBE_RUNS.find((r) => r.id === id)!.ratings);
      const rushers = [snapshot.home, snapshot.away].flatMap((t) => [...t.defense.edges, ...t.defense.interior].map(String));
      expect(rushers.length, id).toBe(8);
      expect([...reach].sort(), id).toEqual([...rushers].sort());
    }
  });
});

// --- the readings (pure) --------------------------------------------------------------------------------------

const game = (aimed: number, throwingHit: number, extra: Partial<ProbeGame["all"]> = {}): ProbeGame => {
  const c = { dropbacks: aimed, aimed, throwingHit, sacks: 0, contests: 0, contestSacks: 0, ...extra };
  return { all: c, home: c, watch: {} };
};
const rec = (games: readonly ProbeGame[]): ProbeRecord => ({ format: "adr-089-step4-probe/v1", stamp: {} as ProbeRecord["stamp"], games });

describe("the readings", () => {
  it("independent and paired SE on known figures", () => {
    const d = independentDiff({ x: 10, n: 100 }, { x: 30, n: 100 });
    expect(d.diff).toBeCloseTo(-20, 10);
    expect(d.se).toBeCloseTo(100 * Math.sqrt(0.1 * 0.9 / 100 + 0.3 * 0.7 / 100), 10);
    // Identical games: the paired SE is zero.
    const same = [{ x: 3, n: 10 }, { x: 5, n: 10 }];
    expect(pairedDiff(same, same)).toEqual({ diff: 0, se: 0 });
    const p = pairedDiff([{ x: 1, n: 10 }, { x: 3, n: 10 }], [{ x: 2, n: 10 }, { x: 2, n: 10 }]);
    expect(p.diff).toBeCloseTo(0, 10);
    // residuals: (1-2)/20 - 0 = -0.05, (3-2)/20 - 0 = 0.05; ss = 0.005; se = 100 sqrt(0.005 * 2) = 10.
    expect(p.se).toBeCloseTo(10, 10);
    expect(() => pairedDiff([{ x: 1, n: 1 }], [])).toThrow(/game by game/);
  });

  it("release: measurable only beyond 2 SE in its direction (more release, fewer hits), both sets summed", () => {
    const records = (lo: number, hi: number): ProbeRecords =>
      new Map([
        ["PR-REL40", { 1: rec([game(400, lo)]), 2: rec([game(400, lo)]) }],
        ["PR-REL80", { 1: rec([game(400, hi)]), 2: rec([game(400, hi)]) }],
      ]);
    expect(releaseReading(records(40, 20)).verdict).toBe("PASS");
    expect(releaseReading(records(20, 40)).verdict).toBe("FAIL");
    expect(releaseReading(records(30, 30)).verdict).toBe("FAIL");
    // 800 aimed a side: p 0.05 against 0.04, SE about 1.03 points: not measurable.
    expect(releaseReading(records(20, 16)).verdict).toBe("FAIL");
    expect(releaseReading(new Map([["PR-REL40", { 1: rec([game(1, 0)]) }]])).verdict).toBe("NOT PLAYED");
    expect(releaseReading(records(40, 20)).values[0]).toMatch(/^both sets summed: THROWING hits per 100 aimed throws, release 80 5\.00 against release 40 10\.00; difference -5\.00 points, SE 1\.31 .*: measurable$/);
  });

  it("the play-level pair: compared only on an equal prefix and the same label; diverged otherwise", () => {
    const ev = (type: string, payload: Record<string, unknown>): MatchEventEnvelope => ({ seq: 0, event: { type, payload } }) as unknown as MatchEventEnvelope;
    const contest = (margin: number, band: string, label = "rush/t4/p:r:contest"): MatchEventEnvelope => ev("CHECK", { checkKind: "arrival_contest", actors: ["p:r", "p:q"], roll: { rngLabel: label }, margin, band });
    const base = [ev("TICK", { tick: 1 }), ev("TICK", { tick: 2 }), contest(6, "RUSHER_SACKS")];
    const meta = { league: "flat", game: 0, rating: "strength", man: "p:q" } as const;
    expect(playPairOf(base, [ev("TICK", { tick: 1 }), ev("TICK", { tick: 2 }), contest(0, "QB_SHEDS")], 2, meta)).toMatchObject({ verdict: "COMPARED", baseMargin: 6, raisedMargin: 0, baseBand: "RUSHER_SACKS", raisedBand: "QB_SHEDS" });
    expect(playPairOf(base, [ev("TICK", { tick: 1 }), ev("TICK", { tick: 3 }), contest(0, "QB_SHEDS")], 2, meta).verdict).toBe("DIVERGED");
    expect(playPairOf(base, [ev("TICK", { tick: 1 }), ev("TICK", { tick: 2 }), contest(0, "QB_SHEDS", "rush/t5/p:r:contest")], 2, meta).verdict).toBe("DIVERGED");
    expect(playPairOf(base, [ev("TICK", { tick: 1 }), ev("TICK", { tick: 2 })], 2, meta).verdict).toBe("DIVERGED");
  });

  it("the rating falsifier fails on a quarterback's raise toward the sack; a rusher's raise away is a build fault beside", () => {
    const pair = (rating: string, man: string, baseMargin: number, raisedMargin: number) => ({ league: "flat" as const, game: 0, rating, man, verdict: "COMPARED" as const, rngLabel: "l", baseBand: baseMargin >= 5 ? "RUSHER_SACKS" : "QB_SHEDS", raisedBand: raisedMargin >= 5 ? "RUSHER_SACKS" : "QB_SHEDS", baseMargin, raisedMargin });
    const play = (pairs: PlayProbeRecord["pairs"]): PlayProbeRecord => ({ format: "adr-089-step4-play-probe/v1", stamp: {} as PlayProbeRecord["stamp"], noContest: 0, pairs });
    expect(playLevelReading(play([pair("strength", "q", 6, 0), pair("agility", "q", 2, -4), pair("tackling", "r", 0, 6)])).verdict).toBe("PASS");
    const bad = playLevelReading(play([pair("strength", "q", 2, 8)]));
    expect(bad.verdict).toBe("FAIL");
    expect(bad.qbWrong[0]).toMatch(/strength on q moved the margin 2 to 8 \(QB_SHEDS to RUSHER_SACKS\)/);
    expect(playLevelReading(play([pair("speed", "r", 8, 2)])).rusherWrong).toHaveLength(1);
    expect(playLevelReading(play([{ league: "flat", game: 0, rating: "strength", man: "q", verdict: "DIVERGED" }])).verdict).toBe("NOT JUDGED");
    // AM-7: a rating falsifier NOT JUDGED is a structural failure; a judged one adds none.
    const unjudged = gradeStep4Probes(new Map(), play([{ league: "flat", game: 0, rating: "strength", man: "q", verdict: "DIVERGED" }]));
    expect(unjudged.structuralFailures.filter((f) => f.startsWith("s4.falsifier.ratingProbes: NOT JUDGED, a structural failure under AM-7"))).toHaveLength(1);
    expect(gradeStep4Probes(new Map(), play([pair("strength", "q", 6, 0)])).structuralFailures.filter((f) => f.startsWith("s4.falsifier.ratingProbes"))).toEqual([]);
    const g = gradeStep4Probes(new Map(), play([pair("speed", "r", 8, 2)]));
    expect(g.structuralFailures.some((f) => f.startsWith("the play-level probe (a build fault beside the clause)"))).toBe(true);
  });
});

describe("with the gates flipped, the probes read the direction on a constructed case", () => {

  it("the step-4 grade reads the probes in place of NOT CHECKED, and waits for them by name without", () => {
    const g = preflightStep4(FILED, BOTH.path, granted).guard;
    const file = loadFiled(FILED);
    const without = gradeStep4(new Map(), file, g, new Map());
    expect(without.sections.clauses.find((c) => c.id === "s4.falsifier.release")!.verdict).toBe("NOT CHECKED");
    expect(without.sections.waits.some((w) => w.startsWith("s4.falsifier.release and s4.falsifier.ratingProbes: the probes (--probes)"))).toBe(true);
    const probes = gradeStep4Probes(
      new Map([
        ["PR-REL40", { 1: rec([game(400, 40)]), 2: rec([game(400, 40)]) }],
        ["PR-REL80", { 1: rec([game(400, 20)]), 2: rec([game(400, 20)]) }],
      ]),
      undefined,
    );
    const withProbes = gradeStep4(new Map(), file, g, new Map(), undefined, probes);
    const release = withProbes.sections.clauses.find((c) => c.id === "s4.falsifier.release")!;
    expect(release).toMatchObject({ verdict: "PASS", kind: "structural" });
    expect(withProbes.sections.clauses.find((c) => c.id === "s4.falsifier.ratingProbes")!.verdict).toBe("NOT PLAYED");
    expect(withProbes.sections.waits.some((w) => w.startsWith("s4.falsifier.release"))).toBe(false);
    expect(withProbes.sections.probes).toBeDefined();
    const oneSet = gradeStep4(new Map(), file, g, new Map(), 1, probes);
    expect(oneSet.sections.clauses.find((c) => c.id === "s4.falsifier.release")!.verdict).toBe("NOT CHECKED");
  });
});
