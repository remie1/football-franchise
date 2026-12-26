/**
 * ADR-089 M.17, THE QUARTERBACK'S JUDGMENT, the calibration lane (AM-27): the arms, the probes, the fit's halving and its
 * one write, the plays' and R-1's refusals, the grade on synthetic rows, and the stream readers that restate the block.
 * No long play: the few real games are golden games of the flat league.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { getAttr, type MatchEventEnvelope } from "@ff/contracts";
import { AMENDMENTS_PATH, entryOf, loadAmendments } from "../src/pocket/amendments.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { flatBaselineFixtures, goldenGames } from "../src/pocket/corpus.js";
import { playsOf } from "../src/pocket/throwClass.js";
import { runOneGame } from "../src/harness/runGame.js";
import { buildFixture } from "../src/harness/schedule.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../src/caller/frozenTendencies.js";
import { loadFiled, STEP0_FILED_DIGEST } from "../src/pocket/filed.js";
import { buildJudgmentArm, JUDGMENT_ARM_IDS, judgmentBlockOf, judgmentNamed, probeOverrideOf, type JudgmentArm, type JudgmentArmId } from "../src/pocket/judgmentArms.js";
import { judgmentCommand, JUDGMENT_NO_PINS_REFUSAL, parseJudgmentArgs } from "../src/pocket/judgmentCommand.js";
import { addDropback, emptyJudgmentFold, emptyQbTally, foldJudgmentGame, type JudgmentFold, type QbTally } from "../src/pocket/judgmentFold.js";
import { gradeJudgment, habitLink, judgmentMetrics, recordKey, renderJudgmentReport, type Prediction } from "../src/pocket/judgmentGrade.js";
import {
  halveJudgmentBase, JUDGMENT_AMENDMENTS_PIN, JUDGMENT_ARM_FORMAT, JUDGMENT_DIRTY_REFUSAL, JUDGMENT_FIT, JUDGMENT_NO_FIT_REFUSAL, JUDGMENT_NOT_NAMED_REFUSAL,
  JUDGMENT_CLOCK_LABEL, planJudgment, preflightJudgment, readJudgmentFit, runJudgment, runJudgmentDigests, runJudgmentFit, type JudgmentFitRecord, type JudgmentRecord,
} from "../src/pocket/judgmentRun.js";
import { JUDGED_THROWAWAY_TERMS, throwawaySpecOf } from "../src/pocket/m6Contact.js";
import { applyRatingOverrides } from "../src/pocket/ratingOverride.js";
import { POCKET_1_S6_RULES, POCKET_1_S7L_DIGEST, POCKET_1_S7L_RULES, POCKET_1_S7J_THROWAWAY_BASE, judgmentBundle, judgmentOverlay, rulesTunables, withOverlay } from "../src/pocket/rules.js";
import { cleanMoveTicksOf, emptyMustActFold, emptyS2Folds, mustActCheck, s2ContextOf, s2PlaysOf } from "../src/pocket/s2Stream.js";
import { packS2Folds } from "../src/pocket/step2.js";
import { deadlineChoiceOf } from "../src/pocket/s6Checks.js";
import { FULL_CORPUS } from "../src/pocket/step1.js";
import { step3StampOf } from "../src/pocket/step3.js";
import { emptyStep7LeagueFolds } from "../src/pocket/s7Checks.js";
import { SEED_SETS } from "../src/pocket/corpus.js";

const PKG = join(dirname(fileURLToPath(import.meta.url)), "..");
const scratch = mkdtempSync(join(tmpdir(), "adr089-judgment-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const preflight = preflightJudgment();
const answers = { feel: preflight.pre.feel, outs: preflight.pre.step6Answers };
/** The fitted base: once `pocket-1.s7j` is named, Q1 and the probes are built at no other. */
const BASE = POCKET_1_S7J_THROWAWAY_BASE;
const arm = (id: JudgmentArmId): JudgmentArm => buildJudgmentArm(id, BASE, answers);
const env = { fingerprint: "test-fingerprint", commit: "test", dirty: false, node: process.version };
const dirty = { ...env, dirty: true };

describe("the arms (R50)", () => {
  it("are the nine of AM-27, each piece in or out", () => {
    const entry = entryOf(loadAmendments(join(PKG, AMENDMENTS_PATH), loadFiled(join(PKG, FILED_PATH))), "AM-27");
    expect((entry.rule["arms"] as { id: string }[]).map((a) => a.id)).toEqual([...JUDGMENT_ARM_IDS]);
    const feel = { center: 60, divisor: 2.5 };
    const throwaway = { base: BASE, terms: "JUDGMENT" };
    expect(judgmentBlockOf("Q0", BASE)).toBeUndefined();
    expect(judgmentBlockOf("Q1", BASE)).toEqual({ feel, throwaway, holdAtClockEnd: true });
    expect(judgmentBlockOf("Q2", BASE)).toEqual({ throwaway, holdAtClockEnd: true });
    expect(judgmentBlockOf("Q3", BASE)).toEqual({ feel, throwaway });
    expect(judgmentBlockOf("Q4", BASE)).toEqual({ feel, throwaway: { base: BASE, terms: "TODAYS" }, holdAtClockEnd: true });
    for (const id of ["P50", "P90", "D50", "D90"] as const) expect(judgmentBlockOf(id, BASE)).toEqual(judgmentBlockOf("Q1", BASE));
  });

  it("Q0 is pocket-1.s7l as named; the others are its tree with the block, told apart by dials and ratings", () => {
    const q0 = arm("Q0");
    expect([q0.rules, q0.tunables.pocket.judgment, (q0 as unknown as { overlayDigest: string }).overlayDigest]).toEqual([POCKET_1_S7L_RULES, undefined, POCKET_1_S7L_DIGEST]);
    const q1 = arm("Q1");
    const { judgment, ...rest } = q1.tunables.pocket;
    expect(judgment).toEqual(judgmentBlockOf("Q1", BASE));
    expect(rest).toEqual(q0.tunables.pocket);
    const keys = JUDGMENT_ARM_IDS.map((id) => {
      const a = arm(id) as unknown as { tunables: Tunables; ratingOverridesDigest: string | null };
      return `${JSON.stringify(a.tunables.pocket.judgment)}|${String(a.ratingOverridesDigest)}`;
    });
    expect(new Set(keys).size).toBe(JUDGMENT_ARM_IDS.length);
    expect(() => buildJudgmentArm("Q1", null, answers)).toThrow(/no fit is recorded/);
  });

  it("only step 7's names carry the judgment block", () => {
    const block = judgmentBlockOf("Q1", BASE)!;
    expect(() => withOverlay(rulesTunables("legacy"), POCKET_1_S6_RULES, judgmentOverlay(block))).toThrow();
    expect(judgmentBundle(block).engineRules?.name).toBe("pocket-1.s7");
  });

  it("the probes set one rating on every quarterback on every roster and nothing else", () => {
    let snapshot: GameSnapshot | undefined;
    goldenGames("flat", (_o, s) => (snapshot ??= s), { tunables: arm("Q0").tunables, callerVersion: "v7", first: 1 });
    for (const [id, attr, value] of [["P50", "pocketFeel", 50], ["D90", "decisionMaking", 90]] as const) {
      const after = applyRatingOverrides(snapshot!, [probeOverrideOf(id)!]);
      for (const side of ["home", "away"] as const) {
        const was = snapshot![side].players;
        for (const [pid, p] of Object.entries(after[side].players)) {
          const old = was[pid as keyof typeof was]!;
          if (p.bio.position !== "QB") expect(p).toBe(old);
          else {
            expect(getAttr(p.attributes.values, attr as never), pid).toBe(value);
            expect([p.bio, p.condition, p.personality]).toEqual([old.bio, old.condition, old.personality]);
          }
        }
        expect(Object.values(after[side].players).filter((p) => p.bio.position === "QB").length).toBeGreaterThan(1);
      }
    }
  });
});

describe("the fit (R48)", () => {
  const linear = (at: number) => (_k: number, base: number) => ({ base, rate: at + 0.4 * base });

  it("halves on -40 to 25, at most 8 plays, and takes the nearest", () => {
    const r = halveJudgmentBase(linear(11));
    expect(r.steps.length).toBeLessThanOrEqual(8);
    expect(r.steps[0]!.base).toBe(-7.5);
    expect(Math.abs(r.fitted.base - (8.84 - 11) / 0.4)).toBeLessThan(1.1);
    expect(r.boundReached).toBeNull();
  });

  it("reports a bound reached and never widens; a tie takes the lower base", () => {
    const low = halveJudgmentBase(linear(40));
    expect([low.boundReached, low.fitted.base, Math.min(...low.steps.map((s) => s.base))]).toEqual(["low", -40, -40]);
    const high = halveJudgmentBase(linear(-40));
    expect([high.boundReached, high.fitted.base, Math.max(...high.steps.map((s) => s.base))]).toEqual(["high", 25, 25]);
    const flat = halveJudgmentBase((_k, base) => ({ base, rate: base < 0 ? 8.34 : 9.34 }));
    expect(flat.fitted.base).toBe(Math.min(...flat.steps.filter((s) => s.base < 0).map((s) => s.base)));
  });

  const playOf = (a: JudgmentArm): JudgmentFold => {
    const base = a.tunables.pocket.judgment!.throwaway!.base;
    const f = emptyJudgmentFold();
    f.total.dropbacks = 40000;
    f.total.pressured = 10000;
    f.total.pressuredThrowaways = Math.round(100 * (11 + 0.4 * base));
    f.total.throwaways = f.total.pressuredThrowaways;
    return f;
  };
  const out = join(scratch, "fit.json");
  const opts = { env, amendments: JUDGMENT_AMENDMENTS_PIN, arm: (b: number) => buildJudgmentArm("Q1", b, { ...answers, harness: true }), cacheParent: join(scratch, "cache"), out, play: playOf };

  it("writes its record once, caches its plays and records runFirst", () => {
    expect(() => runJudgmentFit({ ...opts, env: dirty })).toThrow(JUDGMENT_DIRTY_REFUSAL);
    const first = runJudgmentFit(opts);
    expect(first.played).toBe(first.record.steps.length);
    expect(first.record.runFirst).toEqual({ runBase: 26, throwawayBase: first.record.fitted.base, runRanksFirst: true });
    expect(first.record.filedDigest).toBe(STEP0_FILED_DIGEST);
    expect(readJudgmentFit(out)).toEqual(first.record);
    expect(() => runJudgmentFit(opts)).toThrow(/written once/);
    const again = runJudgmentFit({ ...opts, out: join(scratch, "fit2.json") });
    expect([again.played, again.cached]).toEqual([0, first.record.steps.length]);
  });

  it("the plays refuse on a dirty tree and with no fit; R-1 also until the build is named", () => {
    const run = { env, preflight, fit: undefined, cacheParent: join(scratch, "cache") };
    expect(() => runJudgment({ ...run, env: dirty })).toThrow(JUDGMENT_DIRTY_REFUSAL);
    expect(() => runJudgment(run)).toThrow(JUDGMENT_NO_FIT_REFUSAL);
    expect(() => runJudgmentDigests(run)).toThrow(JUDGMENT_NO_FIT_REFUSAL);
    if (!judgmentNamed()) expect(() => runJudgmentDigests({ ...run, fit: readJudgmentFit(out) })).toThrow(JUDGMENT_NOT_NAMED_REFUSAL);
  });

  it("an arm-set is played once, read from the cache after, and a foreign record is refused", () => {
    const fit = readJudgmentFit()!;
    const cacheParent = join(scratch, "plays");
    let calls = 0;
    const stub = (a: JudgmentArm, seedSet: 1 | 2): JudgmentRecord => {
      calls += 1;
      return {
        format: JUDGMENT_ARM_FORMAT,
        clock: JUDGMENT_CLOCK_LABEL,
        stamp: step3StampOf(a.id as never, seedSet, env, preflight.amendments, FULL_CORPUS, a as never),
        step7: { ratingOverridesDigest: (a as unknown as { ratingOverridesDigest: unknown }).ratingOverridesDigest },
        judgment: { flat: emptyJudgmentFold(), gen: emptyJudgmentFold() },
      } as unknown as JudgmentRecord;
    };
    const run = { env, preflight, fit, cacheParent, arms: ["Q0", "P50"], play: stub };
    expect(runJudgment(run).played).toEqual(["Q0.set1", "Q0.set2", "P50.set1", "P50.set2"]);
    expect(runJudgment(run).cached).toHaveLength(4);
    expect(calls).toBe(4);
    expect(() => runJudgment({ ...run, preflight: { ...preflight, amendments: "fnv1a:00000000" } })).toThrow(/not this build's arm/);
  });

  it("R-1 folds Q0 to Q4 and checks the named build plays the harness's Q1", () => {
    const fit = readJudgmentFit()!;
    const named = judgmentNamed() ? {} : { named: (): Tunables => judgmentBundle(judgmentBlockOf("Q1", fit.fitted.base)!) };
    const r = runJudgmentDigests({ env, preflight, fit, first: 1, ...named });
    expect(Object.keys(r.arms)).toEqual(["Q0", "Q1", "Q2", "Q3", "Q4"]);
    expect(r.check["flat"]).toEqual({ games: 1, differing: 0 });
    expect(r.arms["Q0"]!.overlayDigest).toBe(POCKET_1_S7L_DIGEST);
  }, 240000);

  it("shards every arm on both seed sets", () => {
    const all = planJudgment().targets.map((t) => `${t.id}.${String(t.seedSet)}`);
    expect(all.length).toBe(18);
    const shards = [1, 2, 3, 4].flatMap((index) => planJudgment({ shard: { index, count: 4 } }).mine.map((t) => `${t.id}.${String(t.seedSet)}`));
    expect([...shards].sort()).toEqual([...all].sort());
    expect(() => planJudgment({ arms: ["Q9"] })).toThrow(/not an arm/);
  });
});

describe("the command", () => {
  it("parses its four runs", () => {
    expect(parseJudgmentArgs(["--judgment", "--fit"]).mode).toBe("fit");
    expect(parseJudgmentArgs(["--", "--judgment", "--shard", "2/4", "--arms", "Q0,P50", "--seed-set", "2"])).toEqual({ mode: "play", arms: ["Q0", "P50"], shard: { index: 2, count: 4 }, seedSet: 2 });
    expect(parseJudgmentArgs(["--judgment", "--digests", "--out", "/tmp/x.json"]).mode).toBe("digests");
    expect(parseJudgmentArgs(["--judgment", "--grade"]).mode).toBe("grade");
    for (const bad of [["--judgment", "--fit", "--grade"], ["--judgment", "--digests"], ["--judgment", "--out", "x"], ["--judgment", "--fit", "--arms", "Q0"], ["--judgment", "--nope"]]) expect(() => parseJudgmentArgs(bad), bad.join(" ")).toThrow(SyntaxError);
  });

  it("the grade waits for the named build and its pins, and never writes over its records", () => {
    const log = (): void => undefined;
    const root = join(scratch, "root");
    expect(() => judgmentCommand(["--judgment", "--grade"], log, { env: dirty, pkgRoot: root })).toThrow(JUDGMENT_DIRTY_REFUSAL);
    expect(() => judgmentCommand(["--judgment", "--grade"], log, { env, pkgRoot: root, named: false })).toThrow(JUDGMENT_NO_PINS_REFUSAL);
    expect(existsSync(join(root, "reports"))).toBe(false);
  });
});

// --- the grade on synthetic rows ---------------------------------------------------------------------------------

interface Rates {
  readonly thrown?: number;
  readonly sacked?: number;
  readonly clean?: number;
  readonly ints?: number;
  readonly sacks?: number;
}

/** A league-season of 8 quarterbacks, 600 dropbacks each, 200 pressured; `spreadStep` sets how far apart their habits are. */
function fold(r: Rates, spreadStep = 0.02): JudgmentFold {
  const out = emptyJudgmentFold();
  for (let q = 0; q < 8; q += 1) {
    const c: QbTally = emptyQbTally();
    const lean = (q - 3.5) * spreadStep;
    c.dropbacks = 600;
    c.pressured = 200;
    c.pressuredThrowaways = Math.round(200 * ((r.thrown ?? 0.085) + lean));
    c.pressuredSacks = Math.round(200 * ((r.sacked ?? 0.2) - lean));
    c.throwaways = c.pressuredThrowaways + Math.round(400 * (r.clean ?? 0.01));
    c.sacks = r.sacks === undefined ? c.pressuredSacks : Math.round(600 * r.sacks);
    c.attempts = 500;
    c.interceptions = Math.round(500 * (r.ints ?? 0.02));
    addDropback(out, { quarterback: `qb${String(q)}`, counts: c, cause: undefined });
  }
  return out;
}

const emptyLeague = () => {
  const { s6, ...own } = emptyStep7LeagueFolds();
  return { s6, own };
};

function record(f: JudgmentFold, gen: JudgmentFold = f): JudgmentRecord {
  const a = emptyLeague();
  const b = emptyLeague();
  return {
    format: JUDGMENT_ARM_FORMAT,
    judgment: { flat: f, gen },
    report: { timeToThrow: { flat: 2.7, gen: 2.8 }, rows: [{ id: "sack_rate", values: { flat: 7, gen: 7.5 } }] },
    s2: { flat: packS2Folds(emptyS2Folds()), gen: packS2Folds(emptyS2Folds()) },
    s6: { flat: a.s6, gen: b.s6 },
    s7: { flat: a.own, gen: b.own },
  } as unknown as JudgmentRecord;
}

const amendments = loadAmendments(join(PKG, AMENDMENTS_PATH), loadFiled(join(PKG, FILED_PATH)));
const predictions = entryOf(amendments, "AM-27").rule["predictions"] as unknown as readonly Prediction[];

function world(edit: Partial<Record<string, Rates>> = {}): Map<string, JudgmentRecord> {
  const plain: Partial<Record<JudgmentArmId, Rates>> = {
    Q0: { thrown: 0.26, sacked: 0.13, sacks: 0.03 },
    P50: { sacked: 0.24 },
    P90: { sacked: 0.18 },
    D50: { thrown: 0.06 },
    D90: { thrown: 0.12 },
  };
  const out = new Map<string, JudgmentRecord>();
  for (const id of JUDGMENT_ARM_IDS) for (const s of SEED_SETS) out.set(recordKey(id, s), record(fold(edit[recordKey(id, s)] ?? plain[id] ?? { sacks: 0.07 })));
  return out;
}

const fitFor = (records: Map<string, JudgmentRecord>): JudgmentFitRecord => {
  const t = records.get(recordKey("Q1", 1))!.judgment.gen.total;
  return {
    steps: [{ k: 1, base: BASE, rate: 8.5, pressured: t.pressured, pressuredThrowaways: t.pressuredThrowaways, throwaways: t.throwaways, dropbacks: t.dropbacks, overlayDigest: "x", tunablesDigest: "y" }],
    fitted: { base: BASE, step: 1, rate: 8.5, gap: -0.34 },
    target: JUDGMENT_FIT.target,
    boundReached: null,
    runFirst: { runBase: 26, throwawayBase: BASE, runRanksFirst: true },
  } as unknown as JudgmentFitRecord;
};

const grade = (records: Map<string, JudgmentRecord>, fit: JudgmentFitRecord = fitFor(records)) =>
  gradeJudgment({ predictions, records, fit, amendments: JUDGMENT_AMENDMENTS_PIN, fingerprint: "f", commit: "c" });
const verdicts = (g: ReturnType<typeof grade>): Record<string, string> => Object.fromEntries(g.predictions.map((p) => [`${p.id}.${p.league}`, p.verdict]));

describe("the grade (R51)", () => {
  it("passes every prediction on a world that meets them, J8 on each league", () => {
    const g = grade(world());
    const v = verdicts(g);
    expect(Object.keys(v)).toEqual(["J1.gen", "J2.gen", "J3.gen", "J4.gen", "J5.gen", "J6.gen", "J7.gen", "J8.gen", "J8.flat", "J9.gen"]);
    for (const [id, word] of Object.entries(v)) if (!["J6.gen", "J7.gen"].includes(id)) expect(word, id).toBe("PASS");
    const md = renderJudgmentReport(g);
    expect(md).toContain("**J9**");
    expect(md).toContain("### Q3 against Q1");
    expect(md).toContain("| sack_rate |");
  });

  it("J1 reads seed set 2 alone", () => {
    const g1 = grade(world({ "Q1.set1": { thrown: 0.2, sacks: 0.07 } }));
    expect(verdicts(g1)["J1.gen"]).toBe("PASS");
    const g2 = grade(world({ "Q1.set2": { thrown: 0.2, sacks: 0.07 } }));
    expect(verdicts(g2)["J1.gen"]).toBe("FAIL");
    expect(g2.misses.some((m) => m.startsWith("J1 gen"))).toBe(true);
  });

  it("splits when the set beside reads the other way, each direction", () => {
    expect(verdicts(grade(world({ "P90.set1": { sacked: 0.23 } })))["J4.gen"]).toBe("FAIL (split)");
    expect(verdicts(grade(world({ "P90.set2": { sacked: 0.23 } })))["J4.gen"]).toBe("PASS (split)");
    expect(verdicts(grade(world({ "D90.set1": { thrown: 0.07 }, "D90.set2": { thrown: 0.07 } })))["J5.gen"]).toBe("FAIL");
  });

  it("J8 and J9 read the difference against two standard errors of both arms", () => {
    const at = (ints: number) => grade(world({ "Q1.set1": { sacks: 0.07, ints }, "Q1.set2": { sacks: 0.07, ints } }));
    const n = 4000;
    const se = Math.sqrt((0.02 * 0.98) / n);
    const limit = 0.02 + 2 * Math.SQRT2 * se;
    expect(verdicts(at(limit - 0.002))["J8.gen"]).toBe("PASS");
    expect(verdicts(at(limit + 0.003))["J8.gen"]).toBe("FAIL");
    const none = grade(world({ "Q1.set1": { sacks: 0.03, sacked: 0.13 }, "Q1.set2": { sacks: 0.03, sacked: 0.13 } }));
    expect(verdicts(none)["J9.gen"]).toBe("FAIL");
  });

  it("the spreads take the luck out and need 300 dropbacks", () => {
    const wide = judgmentMetrics(fold({}, 0.02));
    const narrow = judgmentMetrics(fold({}, 0));
    expect(narrow.spreadSacked.value).toBe(0);
    expect(wide.spreadSacked.value!).toBeGreaterThan(3);
    expect(wide.spreadSacked.value!).toBeLessThan(5);
    const thin = emptyJudgmentFold();
    addDropback(thin, { quarterback: "a", counts: { ...emptyQbTally(), dropbacks: 299, pressured: 90 }, cause: undefined });
    expect(judgmentMetrics(thin).spreadSacked.value).toBeNull();
    expect(habitLink([{ sacks: 10, throwaways: 30, n: 100 }, { sacks: 50, throwaways: 5, n: 100 }, { sacks: 30, throwaways: 18, n: 100 }])!).toBeLessThan(0);
  });

  it("refuses a missing arm-set, a stream fault and a fitted play that is not Q1's", () => {
    const short = world();
    const fit = fitFor(short);
    short.delete("D90.set2");
    expect(() => grade(short, fit)).toThrow(/not played yet: D90.set2/);
    const faulted = world();
    (faulted.get("Q3.set1")!.s7.gen as unknown as { faults: Record<string, unknown> }).faults["S-25"] = { n: 1, first: ["a test fault"] };
    expect(() => grade(faulted)).toThrow(/stream fault/);
    const moved = world();
    expect(() => grade(world({ "Q1.set1": { thrown: 0.11, sacks: 0.07 } }), fitFor(moved))).toThrow(/the tree moved since the fit/);
  });
});

// --- a clean slide restarts his reads ---------------------------------------------------------------------------

/**
 * The play that refused the first judgment grade (Q0, `pocket-1.s7l`, flat seed set 1, week 6, t:07 at t:14, play
 * 149): a clean pick at tick 1.0 answered by SLIDE_POCKET restarts his reads (`cleanMoveRestart`), so his HOLD at tick
 * 1.5 is on one read, not three.
 */
describe("the closing-hold witness after a clean slide", () => {
  const tunables = rulesTunables(POCKET_1_S7L_RULES);
  const { index, fixtures, seeds } = flatBaselineFixtures(1);
  const at = fixtures.findIndex((f) => f.week === 6 && String(f.home) === "t:14" && String(f.away) === "t:07");
  const built = buildFixture(index, fixtures[at]!);
  const { observation } = runOneGame({ built, seed: seeds[at]!, tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, tunables, callerVersion: "v7" });
  const ctx = s2ContextOf(tunables, built.snapshot);
  const PLAY = "g:2024:w6:t:07@t:14:r0:play:149";
  const witnessOf = (events: readonly MatchEventEnvelope[]) => {
    const fold = emptyMustActFold();
    for (const play of s2PlaysOf(events)) mustActCheck(fold, play, ctx);
    return fold.witness;
  };

  it("reads no fault over the game", () => {
    const play = s2PlaysOf(observation.events).find((p) => p.playId === PLAY)!;
    expect(cleanMoveTicksOf(play)).toEqual([1]);
    const witness = witnessOf(observation.events);
    expect(witness.problems).toEqual([]);
    expect(witness.countHolds).toBeGreaterThan(0);
  });

  const playEventsOf = (): readonly MatchEventEnvelope[] => playsOf(observation.events).find((p) => p.playId === PLAY)!.events;

  it("still faults the same HOLD when no clean move restarted his reads", () => {
    // The play without its slide: the clean pick is answered by no move, so three reads stand at the HOLD.
    const events = playEventsOf();
    const unmoved = events.filter((e) => !(e.event.type === "QB_DECISION" && e.event.payload.choice === "SLIDE_POCKET"));
    expect(unmoved.length).toBe(events.length - 1);
    const witness = witnessOf(unmoved);
    expect(witness.problemCount).toBe(1);
    expect(witness.problems[0]).toMatch(/tick 1\.5: witness: a closing HOLD .*3 of 2 reads.*too generous/);
  });

  it("restarts nothing for a slide that answers no clean pick", () => {
    // The same slide after an alarm's pick in place of the clean pick.
    const events = JSON.parse(JSON.stringify(playEventsOf()).replace("/movement/t1.0:clean", "/movement/t1.0:p:t:07:DT0:alarm")) as readonly MatchEventEnvelope[];
    const play = s2PlaysOf(events)[0]!;
    expect(play.slidesAndGives).toHaveLength(1);
    expect(cleanMoveTicksOf(play)).toEqual([]);
  });
});

// --- the stream readers ----------------------------------------------------------------------------------------

describe("the readers that restate the block", () => {
  const q1 = arm("Q1").tunables;

  it("the judged throwaway terms are the engine's, and the deadline reads them with RUN's base untied", () => {
    const source = readFileSync(join(PKG, "..", "engine", "src", "tunables.ts"), "utf8");
    const at = source.indexOf("export const JUDGMENT_THROWAWAY_TERMS");
    expect(source.slice(at, at + 260)).toContain('Object.freeze({ attr: "decisionMaking", divisor: 2 } as const)');
    expect(JUDGED_THROWAWAY_TERMS).toEqual([{ attr: "decisionMaking", divisor: 2 }]);
    expect(throwawaySpecOf(arm("Q0").tunables)).toBe(arm("Q0").tunables.pocketMovement.appeal.throwaway);
    expect(throwawaySpecOf(q1)).toEqual({ base: BASE, terms: JUDGED_THROWAWAY_TERMS, perUrgencyStep: q1.pocketMovement.appeal.throwaway.perUrgencyStep });
    expect(throwawaySpecOf(arm("Q4").tunables).terms).toEqual(q1.pocketMovement.appeal.throwaway.terms);
    const margin = q1.pocket.outs!.deadlinePick!.runMargin!;
    const average = (): number => 70;
    expect(deadlineChoiceOf(q1, margin, average, 100).choice).toBe("RUN");
    expect(deadlineChoiceOf(arm("Q0").tunables, margin, average, 100).choice).toBe("RUN");
    const high = buildJudgmentArm("Q1", 30, { ...answers, harness: true }).tunables;
    expect(deadlineChoiceOf(high, margin, average, 100).choice).toBe("THROWAWAY");
  });

  it("a hold at the clock's end is no fault under the block, and the dropback counts add up", () => {
    const taught = emptyMustActFold();
    const unaware = emptyMustActFold();
    const j = emptyJudgmentFold();
    const { judgment: block, ...pocket } = q1.pocket;
    const without = { ...q1, pocket: { ...pocket, judgment: { feel: block!.feel!, throwaway: block!.throwaway! } } } as Tunables;
    goldenGames("flat", (o, snapshot) => {
      const events: readonly MatchEventEnvelope[] = o.events;
      for (const play of s2PlaysOf(events)) {
        mustActCheck(taught, play, s2ContextOf(q1, snapshot));
        mustActCheck(unaware, play, s2ContextOf(without, snapshot));
      }
      foldJudgmentGame(j, events, q1);
    }, { tunables: q1, callerVersion: "v7", first: 20 });
    expect(taught.witness.problems).toEqual([]);
    expect(unaware.witness.problemCount).toBeGreaterThan(0);
    const t = j.total;
    expect(t.dropbacks).toBeGreaterThan(800);
    expect(t.pressuredSacks).toBe(t.sacks);
    expect(t.attempts + t.sacks).toBeLessThanOrEqual(t.dropbacks);
    expect(t.horizonSacks).toBeGreaterThan(0);
    expect(Object.values(j.byQb).reduce((a, q) => a + q.dropbacks, 0)).toBe(t.dropbacks);
    expect(j.causes["CLOCK_EXPIRED"]).toBeUndefined();
  }, 240000);
});
