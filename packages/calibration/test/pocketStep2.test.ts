/**
 * ADR-089 step 2 — THE HARNESS (`src/pocket/step2.ts`; step-2 plan §4.1 to §4.7, §6's K3 row).
 *
 *  - the refusals before anything plays (plan §4.6): the filing, a missing amendments file or one
 *    whose step-2 view (the entries filed before step 2 or earlier) is not pinned, a step-2 base map
 *    that is missing, misses an arm, names one step 2 does not grade, or reads an arm against another
 *    base than this build's; `runStep2`, `--m2` and `--digests` alike, with no arm played and no
 *    cache made; AM-2 and any later entry leave the step-2 view, its pin and the guard alone
 *    (step-3 plan §4.3);
 *  - the stamp (step 1's, its `amendments` the pinned digest, the key in its place), the plan's
 *    targets and shards, the packed guard vectors;
 *  - Q-2's projection on the committed step-1 records: equal to itself, moved by a projected field,
 *    blind to the fields it leaves out by name;
 *  - real arms on a cut corpus (A0, A1, B3): step 1's record in every field step 1 has, the step-2
 *    folds clean, deterministic, no clock, host or path field; Q-3's digests through the pins;
 *  - grading synthetic records (cut-corpus records re-stamped and edited): a pass, a graded failure,
 *    an AM-1 breach (league-wide and DESPERATION's), a structural failure, a fold fault (NOT
 *    JUDGED), the amendments-stamp refusal, one seed set (reported), a missing arm, Q-2 against
 *    references, and the report;
 *  - the run through its `play` seam: shards that grade once every target is cached and write the
 *    same bytes, the one-arm `--out`, a stale cache and another amendments digest refused, a committed
 *    report refused from a dirty tree, `--m2` and one seed set;
 *  - Q-3c, when `reports/adr-089-step2.json` is committed: re-grading its records reproduces the
 *    committed report and measures, byte for byte.
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { AMENDMENTS_DIGEST, AMENDMENTS_PATH, amendmentsDigest, amendmentsDigestAtStep, STEP2_AMENDMENTS_DIGEST, type AmendmentsFile } from "../src/pocket/amendments.js";
import { STEP2_RUN_IDS, type ArmId } from "../src/pocket/arms.js";
import { FILED_PATH } from "../src/pocket/bands.js";
import { type SeedSet } from "../src/pocket/corpus.js";
import { loadFiled, type FiledFile } from "../src/pocket/filed.js";
import { GOLDEN_LEAGUES } from "../src/pocket/golden.js";
import { POCKET_1_S1_BASE_PINS } from "../src/pocket/s1BasePins.js";
import { POCKET_1_S1_PINS } from "../src/pocket/s1Pins.js";
import { jsonText, type ArmRecord, type Step1Corpus, type Step1Env } from "../src/pocket/step1.js";
import {
  checkFilingForStep2,
  digestPinProblems,
  gradeStep2,
  loadStep1References,
  packGuardGame,
  planStep2,
  preflightStep2,
  q2Problems,
  rateDiffSE,
  recordsOfMeasures,
  renderStep2Report,
  runStep2,
  runStep2Digests,
  runStep2M2,
  STEP2_DIGESTS_FORMAT,
  step2MeasuresOf,
  unpackGuardGame,
  type Step1References,
  type Step2DigestsResult,
  type Step2Record,
} from "../src/pocket/step2.js";

const PKG = resolve(import.meta.dirname, "..");
const FILED = join(PKG, FILED_PATH);
const AMENDMENTS = join(PKG, AMENDMENTS_PATH);
const TINY: Step1Corpus = { flatFirst: 1, genThroughWeek: 1 };
const ENV: Step1Env = { fingerprint: "0123456789abcdef", commit: "c".repeat(40), dirty: false, node: "v22.0.0-test" };
const NO_REFS: Step1References = new Map();

type W<T> = T extends readonly (infer U)[] ? W<U>[] : T extends object ? { -readonly [K in keyof T]: W<T[K]> } : T;
const clone = <T>(x: T): W<T> => structuredClone(x) as W<T>;

const scratch: string[] = [];
function tempDir(label: string): string {
  const dir = mkdtempSync(join(tmpdir(), `ff-step2-${label}-`));
  scratch.push(dir);
  return dir;
}
afterAll(() => {
  for (const dir of scratch) rmSync(dir, { recursive: true, force: true });
});

const committedFiling = (): FiledFile => loadFiled(FILED);
const committedAmendments = (): Record<string, unknown> => JSON.parse(readFileSync(AMENDMENTS, "utf8")) as Record<string, unknown>;
/** AM-1's step-2 base map in a parsed amendments file. */
const step2Map = (json: Record<string, unknown>): Record<string, string> =>
  ((json["entries"] as Record<string, unknown>[])[0]!["rule"] as { bases: Record<string, Record<string, string>> }).bases["2"]!;

// --- the refusals ------------------------------------------------------------------------------------------

describe("the refusals before anything plays (plan §4.6)", () => {

  it("refuses a filing that leaves an s2 or guard field pending, then one that is not the committed filing", () => {
    expect(() => checkFilingForStep2(committedFiling())).not.toThrow();
    const pending = clone(committedFiling());
    const i = pending.bands.clauses.findIndex((c) => c.id === "s2.sack");
    (pending.bands.clauses[i] as unknown as Record<string, unknown>)["hi"] = { pending: "M1" };
    expect(() => checkFilingForStep2(pending as unknown as FiledFile)).toThrow(new RegExp(`bands\\.clauses\\.${String(i)}\\.hi pending; every s2 and guard field must be filed first`));
    const changed = clone(committedFiling());
    changed.bands.clauses[0]!.text = `${changed.bands.clauses[0]!.text} `;
    expect(() => checkFilingForStep2(changed as unknown as FiledFile)).toThrow(/digests to fnv1a:[0-9a-f]{8}, not fnv1a:9a1c90e9/);
  });

  /** Writes an amendments file edited by `edit`; returns its path and the step-2 view's digest that would pin it. */
  const amendmentsWith = (dir: string, edit: (json: Record<string, unknown>) => void): { path: string; pin: string } => {
    const json = committedAmendments();
    edit(json);
    const path = join(dir, "amendments.json");
    writeFileSync(path, jsonText(json));
    return { path, pin: amendmentsDigestAtStep(json as unknown as AmendmentsFile, "2") };
  };

  it("refuses a missing amendments file, a changed one under the committed pin, and every faulty step-2 map", () => {
    const dir = tempDir("pre");
    expect(() => preflightStep2(FILED, join(dir, "none.json"))).toThrow(/^ADR-089 step 2: refused before anything plays: the amendments file .*none\.json does not exist/);
    const touched = amendmentsWith(dir, (j) => { (j["entries"] as Record<string, unknown>[])[0]!["reason"] = "changed"; });
    expect(() => preflightStep2(FILED, touched.path)).toThrow(/refused before anything plays: ADR-089: the amendments file .* digests to fnv1a:[0-9a-f]{8}, not the pin fnv1a:d5f9de6d/);
    expect(() => preflightStep2(FILED, touched.path, touched.pin)).not.toThrow();

    const basesOf = (j: Record<string, unknown>): Record<string, unknown> => ((j["entries"] as Record<string, unknown>[])[0]!["rule"] as { bases: Record<string, unknown> }).bases;
    const noBases = amendmentsWith(dir, (j) => { delete basesOf(j)["2"]; });
    expect(() => preflightStep2(FILED, noBases.path, noBases.pin)).toThrow(/^ADR-089 step 2: refused before anything plays: not an adr-089-amendments\/v1 file:\n {2}- entries\.0\.rule\.bases: must map at least one step/);
    const noMap = amendmentsWith(dir, (j) => { const b = basesOf(j); b["3"] = b["2"]; delete b["2"]; });
    expect(() => preflightStep2(FILED, noMap.path, noMap.pin)).toThrow(/^ADR-089 step 2: refused before anything plays: ADR-089: no filed amendment maps step 2's guard bases/);
    const missing = amendmentsWith(dir, (j) => { delete step2Map(j)["B7"]; });
    expect(() => preflightStep2(FILED, missing.path, missing.pin)).toThrow(/refused before anything plays: AM-1's step-2 base map names no base for B7: every graded arm needs one/);
    const extra = amendmentsWith(dir, (j) => { step2Map(j)["A2"] = "A0"; });
    expect(() => preflightStep2(FILED, extra.path, extra.pin)).toThrow(/refused before anything plays: AM-1's step-2 base map names A2, which step 2 does not grade \(B1 to B7\)/);
    const differ = amendmentsWith(dir, (j) => { step2Map(j)["B5"] = "A1"; });
    expect(() => preflightStep2(FILED, differ.path, differ.pin)).toThrow(/refused before anything plays: AM-1's step-2 base map reads B5 against A1, and this build's arm against A5/);
  });

  it("reads the file as it stood at step 2 (step-3 plan §4.3): a later entry moves neither the pin nor the guard; one filed before step 2 after the fact is refused, and the whole file is still validated", () => {
    const dir = tempDir("view");
    const entries = (j: Record<string, unknown>): Record<string, unknown>[] => j["entries"] as Record<string, unknown>[];
    // The committed file holds AM-2 too: its whole digest is not step 2's pin, and step 2 still reads AM-1 under d5f9de6d.
    expect(entries(committedAmendments()).map((e) => e["id"]).slice(0, 2)).toEqual(["AM-1", "AM-2"]);
    expect(amendmentsDigest(committedAmendments())).toBe(AMENDMENTS_DIGEST);
    expect(AMENDMENTS_DIGEST).not.toBe(STEP2_AMENDMENTS_DIGEST);
    const committed = preflightStep2(FILED, AMENDMENTS).guard;
    expect(committed.digest).toBe("fnv1a:d5f9de6d");
    // A stand-in entry filed before a later step: the view, the pin and the guard do not move.
    const later = amendmentsWith(dir, (j) => { const e = entries(j); e.push({ ...structuredClone(e[1]!), id: `AM-${String(e.length + 1)}`, filedBeforeStep: "4", steps: ["4"] }); });
    expect(later.pin).toBe(STEP2_AMENDMENTS_DIGEST);
    expect(preflightStep2(FILED, later.path).guard).toEqual(committed);
    // A stand-in filed before step 2 after the fact: the view moves, and step 2 refuses the file.
    const early = amendmentsWith(dir, (j) => { const e = entries(j); e.push({ ...structuredClone(e[1]!), id: `AM-${String(e.length + 1)}`, filedBeforeStep: "2" }); });
    expect(early.pin).not.toBe(STEP2_AMENDMENTS_DIGEST);
    expect(() => preflightStep2(FILED, early.path)).toThrow(/refused before anything plays: ADR-089: the amendments file .*, read at step 2 \(its entries filed before step 2 or an earlier step\), digests to fnv1a:[0-9a-f]{8}, not the pin fnv1a:d5f9de6d/);
    // A later entry that is not a valid one is refused: the whole file loads and validates first.
    const broken = amendmentsWith(dir, (j) => { const e = entries(j); e.push({ ...structuredClone(e[1]!), id: "AM-99", filedBeforeStep: "4", steps: ["4"] }); });
    expect(broken.pin).toBe(STEP2_AMENDMENTS_DIGEST);
    expect(() => preflightStep2(FILED, broken.path)).toThrow(/^ADR-089 step 2: refused before anything plays: not an adr-089-amendments\/v1 file:\n {2}- entries\.\d+\.id: must be AM-\d+ /);
  });

  it("plays nothing and makes no cache when refused: the run, --m2 and --digests alike", () => {
    const dir = tempDir("refused");
    const differ = amendmentsWith(dir, (j) => { step2Map(j)["B3"] = "A0"; });
    const changedFiling = clone(committedFiling());
    changedFiling.bands.clauses[0]!.text = "changed";
    const badFiling = join(dir, "filed.json");
    writeFileSync(badFiling, jsonText(changedFiling));
    let plays = 0;
    const play = (): Step2Record => {
      plays += 1;
      throw new Error("played");
    };
    const cacheParent = join(dir, "cache");
    const cases: [string, string, string | undefined, RegExp][] = [
      [FILED, join(dir, "none.json"), undefined, /does not exist/],
      [FILED, AMENDMENTS, "fnv1a:00000000", /not the pin fnv1a:00000000/],
      [FILED, differ.path, differ.pin, /reads B3 against A0/],
      [badFiling, AMENDMENTS, undefined, /digests to/],
    ];
    for (const [filedPath, amendmentsPath, pin, why] of cases) {
      const common = { filedPath, amendmentsPath, ...(pin === undefined ? {} : { amendmentsPin: pin }), cacheParent, env: ENV, corpus: TINY, play, references: NO_REFS };
      expect(() => runStep2(common), String(why)).toThrow(why);
      expect(() => runStep2M2(common), String(why)).toThrow(why);
      expect(() => runStep2Digests({ filedPath, amendmentsPath, ...(pin === undefined ? {} : { amendmentsPin: pin }), node: "v", first: 1 }), String(why)).toThrow(why);
    }
    expect(plays).toBe(0);
    expect(existsSync(cacheParent)).toBe(false);
  });
});

describe("the plan", () => {
  const names = (ts: readonly { id: ArmId; seedSet: SeedSet }[]): string[] => ts.map((t) => `${t.id}.set${String(t.seedSet)}`);

  it("plays every arm of the run on both seed sets in STEP2_RUN_IDS order; three shards are 8, 8 and 8, disjoint and complete", () => {
    const all = planStep2({});
    expect(names(all.targets)).toEqual(STEP2_RUN_IDS.flatMap((id) => [`${id}.set1`, `${id}.set2`]));
    expect(all.complete).toEqual(all.targets);
    expect(all.oneSet).toBeUndefined();
    const shards = [1, 2, 3].map((index) => names(planStep2({ shard: { index, count: 3 } }).mine));
    expect(shards.map((s) => s.length)).toEqual([8, 8, 8]);
    expect(shards.flat().sort()).toEqual(names(all.targets).sort());
    expect(new Set(shards.flat()).size).toBe(24);
    for (const n of [1, 5, 24, 30]) {
      const parts = Array.from({ length: n }, (_, i) => names(planStep2({ shard: { index: i + 1, count: n } }).mine));
      expect(parts.flat().sort(), String(n)).toEqual(names(all.targets).sort());
    }
  });

  it("plays named arms in the run's order, the whole step still the complete list; one seed set is its own complete list", () => {
    const named = planStep2({ arms: ["B3", "A1"] });
    expect(names(named.targets)).toEqual(["A1.set1", "A1.set2", "B3.set1", "B3.set2"]);
    expect(named.complete).toHaveLength(24);
    const one = planStep2({ seedSet: 2 });
    expect(names(one.targets)).toEqual(STEP2_RUN_IDS.map((id) => `${id}.set2`));
    expect(one.complete).toEqual(one.targets);
    expect(one.oneSet).toBe(2);
    expect(names(planStep2({ arms: ["B6"], seedSet: 1 }).complete)).toEqual(["B6.set1"]);
  });

  it("refuses a bad shard, an arm named twice and an arm that is not step 2's", () => {
    expect(() => planStep2({ shard: { index: 0, count: 3 } })).toThrow(/--shard takes i\/n/);
    expect(() => planStep2({ shard: { index: 4, count: 3 } })).toThrow(/--shard takes i\/n/);
    expect(() => planStep2({ arms: ["B1", "B1"] })).toThrow(/names an arm twice/);
    expect(() => planStep2({ arms: ["A2", "B1"] })).toThrow(/--arms: A2 is not step 2's/);
  });
});

describe("the packed guard vectors", () => {
  it("round-trip one game a line, the id URI-encoded; a line that is not one is refused", () => {
    const v = {
      game: 12,
      gameId: "g 1|x/é",
      classes: { DESPERATION: { aimedByBin: [1, 0, 2, 0, 0, 0, 0], interceptions: 1, completions: 1 }, CHECKDOWN: { aimedByBin: [0, 3, 0, 0, 0, 0, 1], interceptions: 0, completions: 3 } },
      desperation: { DIRTY: { aimedByBin: [1, 0, 2, 0, 0, 0, 0], interceptions: 1, completions: 1 } },
    };
    const line = packGuardGame(v as never);
    expect(line).toBe("12 g%201%7Cx%2F%C3%A9 DESPERATION=1,0,2,0,0,0,0/1/1 CHECKDOWN=0,3,0,0,0,0,1/0/3 | DIRTY=1,0,2,0,0,0,0/1/1");
    expect(unpackGuardGame(line)).toEqual(v);
    expect(unpackGuardGame("3 g |")).toEqual({ game: 3, gameId: "g", classes: {}, desperation: {} });
    expect(() => unpackGuardGame("x g |")).toThrow(/not a packed guard vector/);
    expect(() => unpackGuardGame("3 g A=1,2/3")).toThrow(/not a packed guard vector/);
    expect(() => unpackGuardGame("3 g A=1,x/0/0 |")).toThrow(/not a packed guard cell/);
  });
});

describe("rateDiffSE", () => {
  it("is the binomial SE of a difference of two per-dropback rates in percent, the arms independent", () => {
    expect(rateDiffSE(30, 1000, 20, 1000)).toBeCloseTo(100 * Math.sqrt((0.3 * 0.7) / 1000 + (0.2 * 0.8) / 1000), 12);
    expect(rateDiffSE(null, 1000, 20, 1000)).toBeNull();
    expect(rateDiffSE(30, 0, 20, 1000)).toBeNull();
  });
});

// --- Q-2 on the committed step-1 records --------------------------------------------------------------------

describe("Q-2: the re-played bases against step 1's records (plan §4.5)", () => {
  const refs = loadStep1References();

  it("reads set 1 from the committed step-1 report and set 2 from the committed fixture, for every re-played base", () => {
    expect([...refs.keys()].sort()).toEqual(["A0", "A1", "A11", "A14", "A5"].flatMap((id) => [`${id}.set1`, `${id}.set2`]).sort());
    for (const [name, r] of refs) expect(`${r.stamp.arm}.set${String(r.stamp.seedSet)}`).toBe(name);
  });

  it("is empty on a record against itself, and names each projected field that moves", () => {
    const a1 = refs.get("A1.set1")!;
    expect(q2Problems(a1, a1)).toEqual([]);
    expect(q2Problems(refs.get("A1.set2")!, a1)).toContain("measures");
    const moved = (edit: (r: W<ArmRecord>) => void): readonly string[] => {
      const r = clone(a1);
      edit(r);
      return q2Problems(r as unknown as ArmRecord, a1);
    };
    expect(moved((r) => { r.measures.gen.pressure = (r.measures.gen.pressure ?? 0) + 0.01; })).toEqual(["measures"]);
    expect(moved((r) => { r.s1.flat.beats.beats += 1; })).toEqual(["s1"]);
    expect(moved((r) => { r.report.intGuard.flat.intPerAimed += 0.001; })).toEqual(["report.intGuard.flat"]);
    expect(moved((r) => { r.report.intGuard.gen.all.interceptions += 1; })).toEqual(["report.intGuard.gen"]);
    expect(moved((r) => { r.report.sacks = clone(refs.get("A0.set1")!.report.sacks); })).toEqual(["report.sacks"]);
  });
});
const templates = new Map<ArmId, Step2Record>();
let a1Again: Step2Record | undefined;

describe("real arms on a cut corpus, and the digests", () => {

  it("is deterministic: the same arm twice is the same bytes", () => {
    expect(jsonText(a1Again)).toBe(jsonText(templates.get("A1")));
  });

  it("holds no clock, host or path field", () => {
    for (const r of templates.values()) {
      const text = jsonText(r);
      expect(text).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:/);
      expect(text).not.toContain(PKG);
      expect(text).not.toContain(tmpdir());
      const keys: string[] = [];
      const walk = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(walk);
        else if (typeof v === "object" && v !== null) for (const [k, x] of Object.entries(v)) { keys.push(k); walk(x); }
      };
      walk(r);
      expect(keys.filter((k) => /wall|elapsed|millis|started|host|cwd|path|date/i.test(k) || /^ms$|[a-z]Ms$/.test(k))).toEqual([]);
    }
  });
});

describe("digestPinProblems (Q-3's base check)", () => {
  const fromPins = (games: 50 | 10): W<Step2DigestsResult> => {
    const pins = [["A1", POCKET_1_S1_PINS.arms.A1], ["A5", POCKET_1_S1_BASE_PINS.arms.A5], ["A11", POCKET_1_S1_BASE_PINS.arms.A11]] as const;
    return {
      format: STEP2_DIGESTS_FORMAT,
      amendments: STEP2_AMENDMENTS_DIGEST,
      node: "v",
      caller: "v7",
      gamesPerLeague: games,
      arms: Object.fromEntries(pins.map(([id, pin]) => [id, {
        stamp: clone(pin.stamp),
        leagues: Object.fromEntries(GOLDEN_LEAGUES.map((l) => {
          const p = games === 50 ? pin.leagues[l] : pin.leagues[l].first10;
          return [l, { games, events: p.events, canonicalFold: p.canonicalFold, byteFold: p.byteFold }];
        })),
      }])),
    } as W<Step2DigestsResult>;
  };

  it("holds on the pins at 50 games and at 10, and names every field that moves", () => {
    expect(digestPinProblems(fromPins(50) as unknown as Step2DigestsResult)).toEqual([]);
    expect(digestPinProblems(fromPins(10) as unknown as Step2DigestsResult)).toEqual([]);
    const moved = fromPins(50);
    moved.arms["A1"]!.leagues["flat"]!.canonicalFold = "fnv1a:00000000";
    moved.arms["A11"]!.leagues["gen"]!.events += 1;
    moved.arms["A5"]!.stamp.tunablesDigest = "fnv1a:00000000";
    expect(digestPinProblems(moved as unknown as Step2DigestsResult)).toEqual([
      "A1 flat canonicalFold: fnv1a:00000000, pinned " + POCKET_1_S1_PINS.arms.A1.leagues.flat.canonicalFold,
      expect.stringMatching(/^A5: stamp /),
      `A11 gen events: ${String(POCKET_1_S1_BASE_PINS.arms.A11.leagues.gen.events + 1)}, pinned ${String(POCKET_1_S1_BASE_PINS.arms.A11.leagues.gen.events)}`,
    ]);
    const ten = fromPins(10);
    ten.arms["A1"]!.leagues["gen"]!.byteFold = "fnv1a:00000000";
    expect(digestPinProblems(ten as unknown as Step2DigestsResult)).toEqual([expect.stringMatching(/^A1 gen byteFold: fnv1a:00000000, pinned /)]);
    const one = fromPins(50);
    one.gamesPerLeague = 1;
    one.arms["A1"]!.leagues["flat"]!.canonicalFold = "fnv1a:00000000";
    expect(digestPinProblems(one as unknown as Step2DigestsResult)).toEqual([]);
  });
});

// --- Q-3c ---------------------------------------------------------------------------------------------------------

const COMMITTED_JSON = join(PKG, "reports", "adr-089-step2.json");
const COMMITTED_MD = join(PKG, "reports", "adr-089-step2.md");

describe("Q-3c: the committed step-2 report", () => {
  it.runIf(existsSync(COMMITTED_JSON) && existsSync(COMMITTED_MD))("re-grading the committed records reproduces the committed report and measures, byte for byte", () => {
    const text = readFileSync(COMMITTED_JSON, "utf8");
    const back = recordsOfMeasures(JSON.parse(text));
    const { file, guard } = preflightStep2(FILED, AMENDMENTS);
    const g = gradeStep2(back.records, file, guard, loadStep1References(), back.oneSet);
    expect(renderStep2Report(g, back.records)).toBe(readFileSync(COMMITTED_MD, "utf8"));
    expect(jsonText(step2MeasuresOf(back.records, g, guard, back.fingerprint, back.targets, back.oneSet))).toBe(text);
  });
});
