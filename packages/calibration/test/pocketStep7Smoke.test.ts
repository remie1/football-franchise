/**
 * ADR-089 step 7: THE SMOKE (step-7 plan §10.1 item 11; next.md §7 item 5; the Orchestrator's ruling of 2026-12-16).
 *
 * The plan puts the smoke before the bundle is recorded (item 12), and the gate's item 6 refuses
 * `pocket -- --step 7` until `POCKET_1_S7_DIGEST` is recorded, so the smoke is this test and not a flag
 * of the command, as step 6's was (`pocketStep6Smoke.test.ts`): a flag would have needed a gate bypass.
 * It reads gate items 1 to 5 (`step7GateWaits` holds at most item 6's wait), plays the smoke arms
 * uncached through the harness's own per-arm play-and-fold path (`playStep7Arm`) on the generated
 * league's weeks 1 and 2 of seed set 1 (the harness plays both leagues, so the flat league's first 32
 * games come with them), and writes nothing: no cache, no record, no `--out`.
 *
 * The arms: H0 (step 6's design arm, replayed against step 6's own `playStep6Arm` on the same short
 * corpus, the record's own keys), J0 with X3's shadow check, J10 (the one roll), J0M (M5-P's mirror), JFE and JFT (S-31's
 * equalities), and the bench's JB0 and JBP on a short capture. J10 plays with them
 * (P13r and P21r are in contracts; the Orchestrator's ruling J1 of 2026-12-16). It grades no s7 clause and no AM-20 or AM-21 reading (each NOT PLAYED) and
 * prints no difference between arms on a graded measure; it prints each arm's plays, dropbacks,
 * pressured share, sacks and throwaways per 100 dropbacks. A structural failure is a build fault.
 *
 * Seed set 1 only. Skipped nowhere: the gate's items 1 to 5 hold (a wait on any of them fails the test).
 */
import { existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { step7ArmDef } from "../src/pocket/arms.js";
import { captureNoReceiverPlays } from "../src/pocket/noReceiverBench.js";
import { LEAGUES, type League } from "../src/pocket/report.js";
import { POCKET_1_S6_DIGEST, POCKET_1_S7_DIGEST } from "../src/pocket/rules.js";
import { S6_PROOF_IDS, thirdsOf } from "../src/pocket/s6Checks.js";
import { gradeStep7, isBenchRecord, replayFieldsDifferingOnRecordKeys, type AnyStep7Record, type Step7Record } from "../src/pocket/s7Grade.js";
import { S7_PROOF_IDS, step7ThirdsOf } from "../src/pocket/s7Checks.js";
import type { Step1Corpus, Step1Env } from "../src/pocket/step1.js";
import { playStep6Arm, buildStep6Arms } from "../src/pocket/step6.js";
import { buildStep7Arms, playStep7Arm, preflightStep7, step7GateState, step7GateWaits, step7HeldArms, STEP7_RECORDS } from "../src/pocket/step7.js";
import { AMEND, FILED, PKG } from "./s6StandIn.js";

/** The smoke's corpus (CHOSEN, as step 6's): the generated league through week 2, and the flat league's first 32 games. */
const SMOKE_CORPUS: Step1Corpus = Object.freeze({ flatFirst: 32, genThroughWeek: 2 });
/** The bench's short capture: plays of the flat league's games, not a league corpus. */
const SMOKE_BENCH_PLAYS = 150;
/** No record is made, so the build's fingerprint is not read: the stamp says smoke, on a dirty tree. */
const SMOKE_ENV: Step1Env = Object.freeze({ fingerprint: "smoke", commit: "smoke", dirty: true, node: process.version });
/**
 * The smoke's arms in play order; J10 plays with the rest (J1: no arm is held by name). J8, J9 and J10 are
 * in so that `s7.informationArms` is read in the smoke and not left not-graded (Orchestrator ruling
 * 2026-12-16, J3).
 */
const SMOKE_ARMS = ["H0", "J0", "J0M", "JFE", "JFT", "JB0", "JBP", "J8", "J9", "J10"] as const;

/** What the cache directory and the step-7 records hold, to show the smoke wrote neither. */
function written(): string {
  const cache = join(PKG, "data-cache", "pocket-step7");
  const records = STEP7_RECORDS.map((r) => join(PKG, r)).map((p) => (existsSync(p) ? `${p} ${String(statSync(p).size)} ${String(statSync(p).mtimeMs)}` : `${p} none`));
  return JSON.stringify({ cache: existsSync(cache) ? readdirSync(cache, { recursive: true }).map(String).sort() : null, records });
}

const COUNTER_KEYS: ReadonlySet<string> = new Set(["problemCount", "monotoneProblemCount", "offerFaults"]);
/** Every structural counter of steps 1 to 5 in a record (everything but its `s6` and `s7`), by path. */
function inheritedCounters(r: Step7Record): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  const walk = (x: unknown, path: string): void => {
    if (x === null || typeof x !== "object" || Array.isArray(x)) return;
    for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
      if (COUNTER_KEYS.has(k) && typeof v === "number") out[`${path}.${k}`] = v;
      else walk(v, `${path}.${k}`);
    }
  };
  const { s6: _s6, s7: _s7, ...rest } = r;
  void _s6;
  void _s7;
  walk(rest, "record");
  return out;
}

/** The counts the smoke prints for one league of one arm. */
function countsOf(r: Step7Record, l: League): Readonly<Record<string, unknown>> {
  const c = r.s6[l].counts;
  const rows = r.s7[l].rows as unknown as { dropbacks: number; newCount: { pressured: number }; physical: { pressured: number } };
  const dropbacks = c["dropbacks"] ?? 0;
  const per100 = (n: number): number | null => (dropbacks > 0 ? Math.round((10000 * n) / dropbacks) / 100 : null);
  const byCause = r.s6[l].pocket?.throwawaysByCause as Readonly<Record<string, number>> | null | undefined;
  const throwaways = byCause === null || byCause === undefined ? 0 : Object.values(byCause).reduce((a, b) => a + b, 0);
  return {
    games: r.measures[l].games,
    passPlays: r.s1[l].margins.plays,
    dropbacks,
    pressuredPer100: rows.dropbacks > 0 ? Math.round((10000 * rows.newCount.pressured) / rows.dropbacks) / 100 : null,
    rusherGotClosePer100: rows.dropbacks > 0 ? Math.round((10000 * rows.physical.pressured) / rows.dropbacks) / 100 : null,
    sacksPer100: per100(c["sacks"] ?? 0),
    throwawaysPer100: per100(throwaways),
    sacks: c["sacks"] ?? 0,
    throwaways,
  };
}

describe("ADR-089 step 7: the smoke, H0, J0 with X3, J10, J0M, JFE, JFT, JB0 and JBP, with J10, on the generated league's weeks 1 and 2 through the harness's own play-and-fold path", () => {
  it(
    "gate items 1 to 5 hold; every fold runs with no exception and no structural failure; nothing is written; it prints what it read",
    () => {
      const before = written();
      const gate = step7GateState();
      // The ruling: the smoke reads gate items 1 to 5; item 6 (the recorded name) is what the record commit adds.
      const waits = step7GateWaits(gate);
      expect(waits.filter((w) => !w.startsWith("(6)")), "a gate item before 6 waits").toEqual([]);
      expect(waits.length === 0 ? POCKET_1_S7_DIGEST !== undefined : POCKET_1_S7_DIGEST === undefined).toBe(true);
      expect(step7HeldArms(), "no arm is held by name (J1)").toEqual([]);
      const pre = preflightStep7(FILED, AMEND);
      const { file, guard } = pre;
      const built = buildStep7Arms(pre, undefined, {}, step7HeldArms());
      expect(built.has("J10"), "J10 is built").toBe(true);
      const thirds = { mobility: thirdsOf(1), step7: step7ThirdsOf(1) };
      const lines: string[] = [];
      const records = new Map<string, Partial<Record<1, AnyStep7Record>>>();
      const timings: Record<string, number> = {};
      for (const id of SMOKE_ARMS) {
        const arm = built.get(id);
        expect(arm, `${id} is built`).toBeDefined();
        const bench = step7ArmDef(id)?.step7.kind === "bench";
        const t0 = Date.now();
        let r: AnyStep7Record | undefined;
        expect(() => {
          r = playStep7Arm(id, 1, SMOKE_ENV, {
            corpus: SMOKE_CORPUS,
            log: (l) => lines.push(l),
            amendments: guard.digest,
            classify: guard.classify,
            arm: arm!,
            ...(bench ? { capture: (s) => captureNoReceiverPlays(s, SMOKE_BENCH_PLAYS) } : { thirdOf: thirds.mobility, thirds: thirds.step7 }),
          });
        }, `${id}: a fold threw`).not.toThrow();
        timings[id] = Date.now() - t0;
        records.set(id, { 1: r! });
      }
      const league = (id: string): Step7Record => {
        const r = records.get(id)![1]!;
        expect(isBenchRecord(r), id).toBe(false);
        return r as Step7Record;
      };
      const printed: Record<string, unknown> = {};
      /** Every structural failure the smoke finds, kept (not thrown) so the whole list prints before the test fails: each is a build fault. */
      const found: string[] = [];
      for (const id of SMOKE_ARMS) {
        const r = records.get(id)![1]!;
        if (isBenchRecord(r)) {
          expect(r.bench.rows.length, `${id}: the bench has both alignments`).toBe(2);
          printed[id] = { bench: r.bench.passer, rows: r.bench.rows.map((x) => ({ alignment: x.alignment, plays: x.plays, skipped: x.skipped, notExact: x.notExact, sacksPct: x.sacksPct, throwawaysPct: x.throwawaysPct, pressuredPct: x.pressuredPct })) };
          continue;
        }
        expect(r.stamp.corpus).toEqual(SMOKE_CORPUS);
        const faultsOf = (l: League): string[] => [
          ...S6_PROOF_IDS.flatMap((p) => (r.s6[l].faults[p]?.n ?? 0) > 0 ? [`${p}: ${(r.s6[l].faults[p]?.first ?? []).join(" | ")}`] : []),
          ...S7_PROOF_IDS.flatMap((p) => ((r.s7[l] as unknown as { faults: Record<string, { n: number; first: string[] }> }).faults?.[p]?.n ?? 0) > 0 ? [`${p}: ${((r.s7[l] as unknown as { faults: Record<string, { first: string[] }> }).faults[p]?.first ?? []).join(" | ")}`] : []),
        ];
        for (const l of LEAGUES) found.push(...faultsOf(l).map((f) => `${id} ${l} ${f.slice(0, 400)}`));
        printed[id] = { flat: countsOf(r, "flat"), gen: countsOf(r, "gen") };
      }
      // H0's replay: step 6's own play of H0 on the same short corpus, compared on the record's own keys.
      const h6 = buildStep6Arms(pre.step6Answers).get("H0")!;
      const ref = playStep6Arm("H0", 1, SMOKE_ENV, { corpus: SMOKE_CORPUS, amendments: guard.digest, classify: guard.classify, arm: h6, thirdOf: thirds.mobility });
      for (const l of LEAGUES) found.push(...replayFieldsDifferingOnRecordKeys(league("H0"), ref, l).map((f) => `H0 ${l}: differs from step 6's own play on the record's key ${f}`));
      // The grade's proofs and equalities over the smoke arms (every s7 clause NOT PLAYED, no reading graded).
      const g = gradeStep7({
        records: records as never,
        file,
        guard,
        references: new Map([["H0.set1", ref as unknown as object]]),
        oneSet: 1,
        s6Digest: POCKET_1_S6_DIGEST,
        s7Digest: POCKET_1_S7_DIGEST,
      });
      const failing = g.sections.proofs.filter((p) => p.verdict === "FAIL").map((p) => `${p.id}: ${p.detail}`);
      // M1 (the Orchestrator's ruling of 2026-12-16): s7.mirror is "smoke, not graded". A match-engine triage played 148 games a set
      // (pooled z 0.94 and 0.79; the block-z SD is about 1.3 at n=32), and the id tie-break flips with the mirror (plan 2.5, mirror.ts), so a
      // cell outside M5-P's noise at 32 games is printed and never fails the smoke. The full arms grade it as filed (AM-17); the filed grade is unchanged.
      const SMOKE_NOT_GRADED = (f: string): boolean => /^s7\.mirror\b/.test(f);
      const mirrorNotGraded = g.sections.outcome.faults.filter(SMOKE_NOT_GRADED);
      found.push(...failing.map((f) => `grade proof ${f.slice(0, 400)}`), ...g.sections.outcome.faults.filter((f) => !SMOKE_NOT_GRADED(f)).map((f) => `grade fault ${f.slice(0, 400)}`));
      if (mirrorNotGraded.length > 0) process.stdout.write(`pocketStep7Smoke s7.mirror: smoke, not graded (M1): ${JSON.stringify(mirrorNotGraded)}\n`);
      const inherited = Object.fromEntries(SMOKE_ARMS.filter((id) => !isBenchRecord(records.get(id)![1]!)).map((id) => [id, Object.entries(inheritedCounters(league(id))).filter(([, n]) => n !== 0)]));
      expect(written(), "the smoke wrote a cache or a record").toBe(before);
      const proofs = Object.fromEntries(g.sections.proofs.map((p) => [p.id, `${p.verdict} (${p.detail.slice(0, 160)})`]));
      process.stdout.write(`pocketStep7Smoke set 1 (ms ${JSON.stringify(timings)}): ${JSON.stringify(printed)}\n`);
      process.stdout.write(`pocketStep7Smoke proofs: ${JSON.stringify(proofs)}\n`);
      process.stdout.write(`pocketStep7Smoke mirror: ${JSON.stringify(g.sections.clauses.find((c) => c.id === "s7.mirror")?.values ?? null)}\n`);
      process.stdout.write(`pocketStep7Smoke replays: ${JSON.stringify(g.sections.replays)}; equality: ${JSON.stringify(g.sections.equality)}\n`);
      process.stdout.write(`pocketStep7Smoke nonzero inherited structural counters: ${JSON.stringify(inherited)}\n`);
      process.stdout.write(`pocketStep7Smoke structural failures (${String(found.length)}): ${JSON.stringify(found, null, 1)}\n`);
      expect(found, "the smoke found a structural failure: a build fault, stop and report it").toEqual([]);
    },
    3_600_000,
  );
});
