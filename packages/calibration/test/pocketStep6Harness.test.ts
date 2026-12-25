/**
 * ADR-089 STEP 6: THE HARNESS (step-6 plan §3.2, K2; §7, §8.2, §10.3), with nothing played: step 6's
 * gate is open since the bundle-record commit recorded `pocket-1.s6`, and every play here is a fake
 * returning `s6Synthetic.ts`'s records. P9 to P12 and P20 are in contracts since the lift, so the
 * arms build with the build's flags under the seen answer; P21 is not lifted, so under the unseen one they
 * build only with a test's own petitions (`STEP6_PETITIONS_GRANTED`). The committed amendments file
 * is only read: AM-13 is filed with the owner's three answers (J.11) and the committed file opens the
 * preflight under `STEP6_AMENDMENTS_PIN`; a test that needs other answers or a refusal reads a copy
 * whose AM-13 is a stand-in (`s6StandIn.ts`), carrying the answers the test gives, never a recorded
 * answer.
 *
 *  1. The gate at this head is open; without the bundle's record (the records seam) it refuses the
 *     run, F5's second fresh play and R-1 before anything plays, on that record alone, and makes no
 *     cache; then the preflight, the arms' build (P21 out, under the unseen answer) and a dirty tree
 *     refuse in that order;
 *     a shortened corpus never reaches the cache or the records (the run takes none, and the cache
 *     refuses a record played on one).
 *  2. The preflight refuses each condition alone, by name: the filing, the amendments file (missing,
 *     unloadable), its step-3, step-4 and step-5a views, the step-6 view's pin, AM-12 (absent, its
 *     class view, its base map), AM-13 (absent, its answers), a choice not yet made; and passes for
 *     every option of the owner's three questions, reading AM-12's guard and AM-13's answers, and on
 *     the committed file under its pin, reading the owner's answers as filed.
 *  3. The arms, the plan, the cache, the records: the arms built with the build's flags under the
 *     seen answer, refused under the unseen one without P21, and distinct with every petition; the
 *     plan's targets and shards; the cache refused on a dirty tree; F5's fresh file and its
 *     command; the writes over committed records; a cached record's problems; the folds and recipe a
 *     step-6 arm plays with; `playStep6Arm`'s refusals and its wiring into step 5's play; step 5's
 *     margin rebuild (S-4) on a step-6 stamp, whose dials no table names (N9): the bundle's own, by
 *     their digest (one F5 golden game restamped, so the rebuild reads the stamp alone).
 *  4. The run with fakes: shards, the cache read back, the grade once every target and F5's second
 *     fresh plays are there (or the commands it waits on), the report and the measures, one seed set,
 *     and each refusal of a cached record, of a fresh play and of a committed report from a dirty tree.
 *  5. R-1's stamp, the pins tied to the bundle's record (empty at the bundle-record commit, filled in
 *     the next, measured at the bundle-record commit), and the replays' references.
 */
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { AMENDMENTS_DIGEST, STEP3_AMENDMENTS_DIGEST, AMENDMENTS_PATH } from "../src/pocket/amendments.js";
import { STEP6_RUN_IDS } from "../src/pocket/arms.js";
import { type SeedSet } from "../src/pocket/corpus.js";
import { STEP0_FILED_DIGEST } from "../src/pocket/filed.js";
import {
  RECOMMENDED_OUTS_OPTIONS,
  everyOutsOptions,
  STEP6_PETITIONS_GRANTED,
} from "../src/pocket/rules.js";
import { FULL_CORPUS, type Step1Env } from "../src/pocket/step1.js";
import { step3StampOf } from "../src/pocket/step3.js";
import { STEP4_AMENDMENTS_PIN } from "../src/pocket/step4.js";
import { STEP5A_AMENDMENTS_PIN } from "../src/pocket/step5.js";
import {
  closedStep6Writes,
  loadStep6References,
  planStep6,
  playStep6Fresh,
  preflightStep6,
  runStep6,
  runStep6Digests,
  step6CacheDir,
  step6Command,
  STEP6_DIRTY_REFUSAL,
  step6FreshCommandOf,
  step6FreshFileOf,
  step6GateRefusal,
  step6GateState,
  step6PinRefusal,
  STEP6_AMENDMENTS_PIN,
  STEP6_RECORDS,
  STEP6_RECORDS_FINAL,
  step6RecipeOf,
  step6TargetName,
  type Step6GateState,
  type Step6Options,
} from "../src/pocket/step6.js";
import { AMEND, entry, FILED, PKG, standInFile } from "./s6StandIn.js";
import { synthRecord } from "./s6Synthetic.js";

const scratch = mkdtempSync(join(tmpdir(), "pocket-step6-harness-"));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));
let dirs = 0;
const freshDir = (name: string): string => {
  dirs += 1;
  const d = join(scratch, `${name}-${String(dirs)}`);
  mkdirSync(d, { recursive: true });
  return d;
};

/** A gate state with every condition of plan §10.3 met (synthetic: no build holds it yet; as K0's test). */
const OPEN: Step6GateState = {
  s5aFinal: true,
  s5aOutcome: { faults: [], breaches: [], misses: ["s5a.cleanScramble: flat 12.96, gen 6.89 against 2 to 6"] },
  viewDigest: "fnv1a:view6",
  viewPin: "fnv1a:view6",
  ownersAnswer: { s5aMiss: "s5a.cleanScramble", answeredAt: "2026-11-27T14:28:48Z" },
  guard: "AM-12",
  readings: { answers: RECOMMENDED_OUTS_OPTIONS },
  petitionsOut: [],
  s6Digest: "fnv1a:s6",
};

const ENV: Step1Env = { fingerprint: "synthfp", commit: "c0ffee", dirty: false, node: "v22" };

/** The stand-in file with the recommended answers (the gate privileges none; each option is read below). */
let SI: { readonly path: string; readonly pin: string };
beforeAll(() => {
  SI = standInFile(scratch);
});

interface PlayCall {
  readonly id: string;
  readonly seedSet: SeedSet;
  readonly arm?: string;
  readonly amendments: string;
  readonly thirdOf: boolean;
}

/** A fake player: each target's synthetic record, stamped as the harness stamps it (`step3StampOf`), with the built arm's recipe. */
function fakePlayer(calls: PlayCall[]): NonNullable<Step6Options["play"]> {
  return (id, s, env, o) => {
    calls.push({ id, seedSet: s, ...(o.arm === undefined ? {} : { arm: o.arm.id }), amendments: o.amendments, thirdOf: o.thirdOf !== undefined });
    return synthRecord(id, s, { stamp: () => step3StampOf(id, s, env, o.amendments, o.corpus ?? FULL_CORPUS, o.arm), recipe: () => (o.arm === undefined ? undefined : step6RecipeOf(o.arm)) });
  };
}

/** The references the replays read: the synthetic D1 and E9 (the replays leave the stamp out). */
const synthRefs = (): Map<string, object> => new Map((["D1", "E9"] as const).flatMap((id) => ([1, 2] as const).map((s) => [`${id}.set${String(s)}`, synthRecord(id, s)] as [string, object])));

/** A run's options with fakes for everything that would play. */
function runOptions(dir: string, calls: PlayCall[], thirdCalls: SeedSet[], lines: string[], over: Partial<Step6Options> = {}): Step6Options {
  return {
    cacheParent: join(dir, "cache"),
    filedPath: FILED,
    amendmentsPath: SI.path,
    env: ENV,
    gate: OPEN,
    preflight: { pin: SI.pin },
    petitions: STEP6_PETITIONS_GRANTED,
    play: fakePlayer(calls),
    thirds: (s) => {
      thirdCalls.push(s);
      return () => "MID";
    },
    references: synthRefs(),
    fresh: (s) => synthRecord("F5", s, { stamp: () => step3StampOf("F5", s, ENV, SI.pin, FULL_CORPUS) }),
    log: (l) => {
      lines.push(l);
    },
    report: join(dir, "s6.md"),
    out: join(dir, "s6.json"),
    ...over,
  };
}

describe("refused before anything plays, in order: the gate, the preflight, the arms, a dirty tree", () => {
  it("the gate at this head is open (the bundle is recorded); without the record (the records seam) it refuses the run, F5's second fresh play and R-1 on the bundle's record alone, and makes no cache", () => {
    expect(step6GateRefusal(step6GateState())).toBeUndefined();
    const shut: Step6GateState = { ...step6GateState(), s6Digest: undefined };
    const refusal = step6GateRefusal(shut)!;
    expect(refusal).toMatch(/: it waits for \(5\) pocket-1\.s6 recorded \(POCKET_1_S6_DIGEST is unset\)\. Nothing has played and no cache was made$/);
    // Since the lift no petition is waited on: the seen answer needs none of P21. Since AM-13 item 3 holds.
    expect(step6GateState().petitionsOut).toEqual([]);
    expect(refusal).not.toMatch(/\((1|2|3|4)\) /);
    const dir = freshDir("gate");
    const calls: PlayCall[] = [];
    expect(() => runStep6({ ...runOptions(dir, calls, [], []), gate: shut })).toThrow(refusal);
    expect(() => playStep6Fresh({ seedSet: 1, filedPath: FILED, amendmentsPath: SI.path, env: ENV, gate: shut, preflight: { pin: SI.pin }, play: fakePlayer(calls) })).toThrow(refusal);
    expect(() => runStep6Digests({ filedPath: FILED, amendmentsPath: SI.path, node: "v22", gate: shut, preflight: { pin: SI.pin }, petitions: STEP6_PETITIONS_GRANTED })).toThrow(refusal);
    expect(calls).toEqual([]);
    expect(existsSync(join(dir, "cache"))).toBe(false);
  });

  it("the command with the gate open refuses a write over committed records before its preflight", async () => {
    const lines: string[] = [];
    await expect(step6Command({ step: 6, report: join(PKG, "reports/adr-089-step5a.md") }, (l) => lines.push(l), OPEN)).rejects.toThrow(/--report .*adr-089-step5a\.md would write over committed records, which are never edited\. Write elsewhere$/);
    expect(lines).toEqual(["ADR-089 step 6: the arms: the gate is open"]);
    await expect(step6Command({ step: 6, digests: true, out: join(PKG, AMENDMENTS_PATH) }, () => undefined, OPEN)).rejects.toThrow(/would write over committed records/);
    // Step 6's own records are final (committed at 102dbac), so the graded command refuses them too.
    await expect(step6Command({ step: 6, report: join(PKG, STEP6_RECORDS[0]), out: join(PKG, STEP6_RECORDS[1]) }, () => undefined, OPEN)).rejects.toThrow(/--report .*adr-089-step6\.md and --out .*adr-089-step6\.json would write over committed records, which are never edited\. Write elsewhere$/);
  });
});

describe("the preflight (plan §10.3, once the gate is open): each refusal alone, and every answer read", () => {
  const refusalOf = (o: Parameters<typeof standInFile>[1], pin?: string | null): string => {
    const f = standInFile(scratch, o);
    try {
      preflightStep6(FILED, f.path, { pin: pin === undefined ? f.pin : pin });
    } catch (e) {
      return e instanceof Error ? e.message : String(e);
    }
    return "passed";
  };
  const lead = "ADR-089 step 6: refused before anything plays: ";

  it("the filing, the amendments file and its step-3, step-4 and step-5a views", () => {
    const filed = JSON.parse(readFileSync(FILED, "utf8")) as { bands: { clauses: { text: string }[] } };
    filed.bands.clauses[0]!.text += " (edited)";
    const tampered = join(scratch, "filed-edited.json");
    writeFileSync(tampered, `${JSON.stringify(filed, null, 2)}\n`);
    expect(() => preflightStep6(tampered, SI.path, { pin: SI.pin })).toThrow(new RegExp(`^${lead}the step-0 filing digests to fnv1a:[0-9a-f]{8}, not ${STEP0_FILED_DIGEST}$`));
    const missing = join(scratch, "no-such-amendments.json");
    expect(() => preflightStep6(FILED, missing, { pin: SI.pin })).toThrow(`${lead}the amendments file ${missing} does not exist`);
    expect(refusalOf({ text: "{" })).toMatch(new RegExp(`^${lead}`));
    const edited = (id: string) => (j: { entries: Record<string, unknown>[] }): void => {
      const e = entry(j as never, id);
      e["reason"] = `${String(e["reason"])} (edited)`;
    };
    expect(refusalOf({ edit: edited("AM-1") })).toMatch(new RegExp(`^${lead}the step-3 view digests to fnv1a:[0-9a-f]{8}, not ${STEP3_AMENDMENTS_DIGEST}$`));
    expect(refusalOf({ edit: edited("AM-6") })).toMatch(new RegExp(`^${lead}the step-4 view digests to fnv1a:[0-9a-f]{8}, not ${String(STEP4_AMENDMENTS_PIN)}$`));
    expect(refusalOf({ edit: edited("AM-8") })).toMatch(new RegExp(`^${lead}the step-5a view digests to fnv1a:[0-9a-f]{8}, not ${String(STEP5A_AMENDMENTS_PIN)}$`));
    // AM-11 and AM-12 are filed before step 6 only: an edit there is the step-6 view's, read by its pin.
    expect(refusalOf({ edit: edited("AM-12") }, SI.pin)).toBe(step6PinRefusal(standInFile(scratch, { edit: edited("AM-12") }).pin, SI.pin));
  });

  it("the step-6 view's pin: the committed file opens under it (AM-13 filed) with the owner's answers as filed; unset, or another, refuses", () => {
    // Step 6's view, pinned since AM-14; an entry filed before step 7 is outside it, so the pin is
    // read, not the whole file's digest.
    expect(STEP6_AMENDMENTS_PIN).toBe("fnv1a:81f0dee9");
    const g = preflightStep6(FILED, AMEND).guard;
    expect(g.digest).toBe(STEP6_AMENDMENTS_PIN);
    expect([g.guardEntry, g.readingsEntry]).toEqual(["AM-12", "AM-13"]);
    expect(g.answers).toEqual({ spentChecklist: "HOLD", scrambleStart: "ZERO_GAIN_ONLY", seen: "SEEN" });
    expect(g.answers).toEqual(RECOMMENDED_OUTS_OPTIONS);
    // The committed file under no pin, or another, refuses as a copy does.
    expect(() => preflightStep6(FILED, AMEND, { pin: null })).toThrow(step6PinRefusal(STEP6_AMENDMENTS_PIN!, null));
    expect(refusalOf({}, null)).toBe(step6PinRefusal(SI.pin, null));
    expect(refusalOf({}, "fnv1a:00000000")).toBe(step6PinRefusal(SI.pin, "fnv1a:00000000"));
    expect(SI.pin).not.toBe(AMENDMENTS_DIGEST);
  });

  it("AM-12: absent, its class view, its base map", () => {
    const noAm12 = refusalOf({ am13: false, edit: (j) => void (j.entries = j.entries.filter((e) => e["id"] !== "AM-12")) });
    expect(noAm12).toMatch(new RegExp(`^${lead}AM-12 \\(the guard at step 6\\) is not filed in the view: `));
    expect(refusalOf({ edit: (j) => void delete (entry(j, "AM-12")["rule"] as Record<string, unknown>)["classView"] })).toBe(`${lead}AM-12 maps step 6's guard on the class view undefined, not S5`);
    const withBase = (arm: string, base: string) => (j: { entries: Record<string, unknown>[] }): void => {
      ((entry(j as never, "AM-12")["rule"] as { bases: Record<string, Record<string, string>> }).bases["6"]!)[arm] = base;
    };
    expect(refusalOf({ edit: withBase("HB0", "F5") })).toBe(`${lead}AM-12's step-6 base map reads HB0 against F5, and this build's arm against E9`);
    expect(refusalOf({ edit: withBase("H1", "D1") })).toBe(`${lead}AM-12's step-6 base map reads H1 against D1, and this build's arm against F5`);
  });

  it("AM-13: absent, its answers, a choice not yet made", () => {
    expect(refusalOf({ am13: false })).toMatch(new RegExp(`^${lead}AM-13 \\(step 6's readings\\) is not filed in the view: `));
    expect(refusalOf({ answers: { ...RECOMMENDED_OUTS_OPTIONS, seen: "MAYBE" } })).toBe(`${lead}AM-13's ownersWord.answers.seen is "MAYBE", not one of SEEN, UNSEEN_IF_UNREGISTERED`);
    expect(refusalOf({ answers: { spentChecklist: "HOLD" } })).toBe(`${lead}AM-13's ownersWord.answers.scrambleStart is null, not one of ZERO_GAIN_ONLY, EVERY_RUN`);
    expect(refusalOf({ answers: null })).toBe(`${lead}AM-13's ownersWord holds no answers (spentChecklist, scrambleStart, seen)`);
    expect(refusalOf({ edit: (j) => void (entry(j, "AM-13")["reason"] = "a stand-in, <HOLD|SECOND_ESCAPE>") })).toMatch(new RegExp(`^${lead}the view holds a choice not yet made: .*AM-13.* holds the choice <HOLD\\|SECOND_ESCAPE>$`));
  });

  it("passes for every option of the owner's three questions, reading AM-12's guard on the S5 view and AM-13's answers", () => {
    const all = everyOutsOptions();
    expect(all).toHaveLength(20);
    for (const answers of all) {
      const f = standInFile(scratch, { answers });
      const { file, guard } = preflightStep6(FILED, f.path, { pin: f.pin });
      expect(file.bands.clauses.length).toBeGreaterThan(0);
      expect(guard.answers, JSON.stringify(answers)).toEqual(answers);
      expect(guard.digest).toBe(f.pin);
      expect([guard.guardEntry, guard.readingsEntry, guard.rule.classView, guard.skipEqualDials]).toEqual(["AM-12", "AM-13", "S5", true]);
      expect(guard.bases).toEqual({ H0: "F5", F5: "D1" });
      expect(guard.freshBases).toEqual(["F5"]);
      expect(guard.lines).toEqual({ zLeague: 2, zClass: 3, zSetSE0: 0 });
      expect(guard.view.entries.map((e) => e.id).at(-1)).toBe("AM-13");
      expect(typeof guard.classify).toBe("function");
    }
  });
});

describe("the arms, the plan, the cache and the records", () => {

  it("plans step 6's run on both seed sets, a shard of it, some arms, or one seed set", () => {
    const all = planStep6();
    expect(all.targets).toHaveLength(STEP6_RUN_IDS.length * 2);
    expect(all.targets.slice(0, 6).map(step6TargetName)).toEqual(["D1.set1", "D1.set2", "F5.set1", "F5.set2", "E9.set1", "E9.set2"]);
    expect(all.complete).toEqual(all.targets);
    expect(all.mine).toEqual(all.targets);
    expect(all.oneSet).toBeUndefined();
    const shard = planStep6({ shard: { index: 2, count: 3 } });
    expect(shard.mine).toEqual(all.targets.filter((_, i) => i % 3 === 1));
    expect(shard.complete).toEqual(all.targets);
    expect(planStep6({ arms: ["H0", "F5"] }).targets.map(step6TargetName)).toEqual(["F5.set1", "F5.set2", "H0.set1", "H0.set2"]);
    expect(planStep6({ arms: ["H0", "F5"] }).complete).toEqual(all.targets);
    const one = planStep6({ seedSet: 2 });
    expect(one.targets.map(step6TargetName)).toEqual(STEP6_RUN_IDS.map((id) => `${id}.set2`));
    expect(one.complete).toEqual(one.targets);
    expect(one.oneSet).toBe(2);
    for (const shardOf of [{ index: 0, count: 3 }, { index: 4, count: 3 }, { index: 1, count: 0 }, { index: 1.5, count: 3 }]) expect(() => planStep6({ shard: shardOf })).toThrow(RangeError);
    expect(() => planStep6({ arms: ["H0", "H0"] })).toThrow("--arms names an arm twice: H0,H0");
    expect(() => planStep6({ arms: ["A1"] })).toThrow(/^--arms: A1 is not in step 6's run \(D1, F5, E9, H0, /);
    expect(() => planStep6({ arms: ["A1", "E0"] })).toThrow(/^--arms: A1, E0 are not in step 6's run/);
  });

  it("makes the cache only from a clean tree; F5's fresh file sits beside the records, with the command the operator runs", () => {
    const parent = join(freshDir("cache"), "parent");
    expect(() => step6CacheDir(parent, { ...ENV, dirty: true })).toThrow(STEP6_DIRTY_REFUSAL);
    expect(existsSync(parent)).toBe(false);
    const dir = step6CacheDir(parent, ENV);
    expect(dir).toBe(join(parent, "synthfp"));
    expect(existsSync(dir)).toBe(true);
    expect(step6FreshFileOf(dir, 2)).toBe(join(dir, "F5.set2.fresh.json"));
    expect(step6FreshCommandOf(1, "/x/F5.set1.fresh.json")).toBe("pnpm --filter @ff/calibration pocket -- --step 6 --fresh-base 1 --out /x/F5.set1.fresh.json");
  });

  it("never writes over the filing, the amendments file or a closed step's records, nor step 6's own, which are final", () => {
    expect(closedStep6Writes({ report: "reports/adr-089-step5a.md", out: "reports/adr-089-step4.json" }, PKG)).toEqual(["--report reports/adr-089-step5a.md", "--out reports/adr-089-step4.json"]);
    expect(closedStep6Writes({ out: "reports/adr-089-step0.filed.json" }, PKG)).toEqual(["--out reports/adr-089-step0.filed.json"]);
    expect(closedStep6Writes({ out: AMENDMENTS_PATH }, PKG)).toEqual([`--out ${AMENDMENTS_PATH}`]);
    expect(STEP6_RECORDS).toEqual(["reports/adr-089-step6.md", "reports/adr-089-step6.json"]);
    expect(STEP6_RECORDS_FINAL).toBe(true);
    // Step 6's records are final (committed at 102dbac): the graded command refuses them by default.
    expect(closedStep6Writes({ report: STEP6_RECORDS[0], out: STEP6_RECORDS[1] }, PKG)).toEqual([`--report ${STEP6_RECORDS[0]}`, `--out ${STEP6_RECORDS[1]}`]);
    expect(closedStep6Writes({ report: STEP6_RECORDS[0], out: STEP6_RECORDS[1] }, PKG, PKG, true)).toEqual([`--report ${STEP6_RECORDS[0]}`, `--out ${STEP6_RECORDS[1]}`]);
    // Before they were final, the same paths were open.
    expect(closedStep6Writes({ report: STEP6_RECORDS[0], out: STEP6_RECORDS[1] }, PKG, PKG, false)).toEqual([]);
    expect(closedStep6Writes({ report: "/tmp/s6.md" }, PKG)).toEqual([]);
  });
});

describe("R-1's stamp, the filled pins, the references", () => {

  it("the replays' references: D1 from step 4's committed records, E9 from step 5a's", () => {
    const refs = loadStep6References();
    for (const k of ["D1.set1", "D1.set2", "E9.set1", "E9.set2"]) expect(refs.has(k), k).toBe(true);
    const a5 = JSON.parse(readFileSync(join(PKG, "reports/adr-089-step5a.json"), "utf8")) as { arms: Record<string, object> };
    expect(refs.get("E9.set2")).toEqual(a5.arms["E9.set2"]);
    expect((refs.get("D1.set1") as { stamp: { arm: string } }).stamp.arm).toBe("D1");
    // A package with no 5a records has D1's only.
    const bare = freshDir("bare");
    mkdirSync(join(bare, "reports"), { recursive: true });
    copyFileSync(join(PKG, "reports/adr-089-step4.json"), join(bare, "reports/adr-089-step4.json"));
    expect([...loadStep6References(bare).keys()].sort()).toEqual(["D1.set1", "D1.set2"]);
  });
});
