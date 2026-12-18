/**
 * ADR-089 step 7: SYNTHETIC ARM RECORDS for the grading and harness tests (step-7 plan §6 to §8).
 *
 * Nothing here was played. A league record is step 6's synthetic record (`s6Synthetic.ts`, itself step
 * 5a's committed E9 record with a test's own figures) with step 7's own folds built by hand
 * (`synthS7Folds`): every proof read once with no fault, and counts chosen so each clause reads a round
 * number. Every figure is a test's own (CHOSEN), never MEASURED.
 */
import { STEP7_RUN_IDS, step7ArmDef } from "../src/pocket/arms.js";
import type { SeedSet } from "../src/pocket/corpus.js";
import { LEAGUES, type League } from "../src/pocket/report.js";
import { emptyX3Fold, type X3Fold } from "../src/pocket/s7X3.js";
import { emptyStep7LeagueFolds, S7_PROOF_IDS } from "../src/pocket/s7Checks.js";
import type { NoReceiverRow } from "../src/pocket/noReceiverBench.js";
import { STEP7_ARM_FORMAT, STEP7_CLOCK_LABEL, type Step7BenchRecord, type Step7OwnFolds, type Step7Record, type Step7RecordRecipe, type Step7RecordsBySet } from "../src/pocket/s7Grade.js";
import { emptyM5Game, type M5Game } from "../src/pocket/m5Mirror.js";
import { setRow, synthRecord } from "./s6Synthetic.js";

/** M5's games on J0 (slides 6 LEFT, 4 RIGHT a game) or its mirror (4 LEFT, 6 RIGHT), ten a league. */
export function synthM5S7(mirrored: boolean): M5Game[] {
  return Array.from({ length: 10 }, (_, i) => ({ ...emptyM5Game(), dropbacks: 100 + i, s7: { slides: 10, directions: mirrored ? { LEFT: 4, RIGHT: 6 } : { LEFT: 6, RIGHT: 4 }, sooner: 2, cleanSlides: 1, parityTies: {} } }));
}

export const ROW_DEFAULTS7: Readonly<Record<string, number>> = Object.freeze({ sack_rate: 6, hit_or_sack_rate: 10 });

/** A passing X3 fold (some looks read, no fault). */
export function synthX3(): X3Fold {
  const f = emptyX3Fold({ id: "J0", graded: ["s7.x3"] }, { pocket: { sight: { registration: { kind: "LOOKS", target: 50 } } } } as never);
  f.games = 10;
  f.plays = 100;
  f.looks = 300;
  f.scheduled = 300;
  return f;
}

/** Step 7's folds for `id` on one league: every proof read once, the rows at round numbers. */
export function synthS7Folds(id: string, _league: League): Step7OwnFolds {
  const { s6: _s6, ...rest } = emptyStep7LeagueFolds();
  void _s6;
  void _league;
  const f = rest as Step7OwnFolds & { -readonly [K in keyof Step7OwnFolds]: Step7OwnFolds[K] };
  for (const p of S7_PROOF_IDS) f.checked[p] = 1;
  const r = f.rows;
  r.dropbacks = 1000;
  r.s7Dropbacks = id === "H0" ? 0 : 1000;
  r.physical = { pressured: 300, hitOrSack: 150 };
  r.physicalOrFlushed = { pressured: 310, hitOrSack: 154 };
  r.newCount = { pressured: 320, hitOrSack: 158 };
  r.flushed = 10;
  r.bails = { picks: 20, onClean: 5, reacting: 12, pressuredOnlyByBail: 3 };
  r.dodges = { n: 100, won: 65, bySite: { ALARM: { n: 60, won: 40 }, CONTACT: { n: 40, won: 25 } } };
  r.contactPicks = { n: 50, byChoice: { FIGHT: 30, THROWAWAY: 10, SIDESTEP: 10 } };
  r.picks = { n: 100, sound: 50, byKind: {} };
  f.feel.dropbacks = 1000;
  f.feel.snaps = 2000;
  f.feel.hemmed.felt = { OUTSIDE: 40, INSIDE: 10 };
  f.stepUp = { plays: 100, stepUps: 80, sackedAfter: 0, onClock: 0, onHorizon: 0 };
  f.m4.alarms = 100;
  f.m4.fired = 90;
  f.m4.folded = 10;
  if (id === "J0") {
    f.m7 = { frontSide: { n: 100, EARLY: 0.9, LATE: 0.08, NEVER: 0.02 }, realized: { registrationsOverLooks: { looks: 100, registered: 60, expected: 59, z: 0.2 } } };
    f.x3 = synthX3();
    f.m5 = synthM5S7(false);
  }
  if (id === "J0M") f.m5 = synthM5S7(true);
  if (id === "J0" || id === "JFE" || id === "JFT") f.equality = { games: ["g0", "g1"], eventHashes: id === "J0" ? ["aaaabbbbcccc", "ddddeeee"] : null, prefix: id === "JFT" ? [{ at: 2, hashes: "aaaabbbb", plays: 3, dropbacks: 2 }, { at: null, hashes: "", plays: 5, dropbacks: 4 }] : null, fouls: 0 };
  return f;
}

export function synthRecipe7(id: string): Step7RecordRecipe | undefined {
  const d = step7ArmDef(id);
  if (d === undefined) return undefined;
  return { kind: d.step7.kind, sight: [...(d.step7.sight ?? [])], feel: [...(d.step7.feel ?? [])], feelOptions: d.step7.feel === undefined ? null : { tackleBox: "ONE_RATING", grounding: "CALL", guessTick: "TO_THE_TENTH" }, ratingOverridesDigest: d.step7.ratings === undefined ? "none" : `fnv1a:ratings-${id}`, mirror: d.step7.mirror === true, passer: d.step7.passer ?? null };
}

export const synthOverlay7 = (id: string): string => `fnv1a:${id}`;

/** One synthetic league record of `id` (an id of the step-7 run but a bench arm) at `s`. */
export function synthRecord7(id: string, s: SeedSet): Step7Record {
  const base = synthRecord("H0", s) as unknown as Record<string, unknown>;
  const recipe = synthRecipe7(id);
  const r = {
    ...base,
    format: STEP7_ARM_FORMAT,
    clock: STEP7_CLOCK_LABEL,
    ...(id === "H0" ? {} : { step6: undefined }),
    ...(recipe === undefined ? {} : { step7: recipe }),
    stamp: { ...(base["stamp"] as object), arm: id, overlayDigest: synthOverlay7(id) },
    s7: { flat: synthS7Folds(id, "flat"), gen: synthS7Folds(id, "gen") },
  } as unknown as Step7Record & { step6?: unknown };
  if (id !== "H0") delete r.step6;
  for (const [row, v] of Object.entries(ROW_DEFAULTS7)) setRow(r as never, row, v);
  return r;
}

export function synthBench(id: string, s: SeedSet, interior: number, edge: number): Step7BenchRecord {
  const d = step7ArmDef(id)!;
  const row = (alignment: "INTERIOR" | "EDGE", sacksPct: number): NoReceiverRow => ({ alignment, passer: d.step7.passer!, plays: 1500, skipped: 0, notExact: 0, readsFound: 0, thrown: 0, leftAtSnapMean: 1.5, sacksPct, hitsPct: 0, throwawaysPct: 0, scramblesPct: 0, pressuredPct: 0, decisionMix: {}, lastDecisionMix: {} });
  const base = synthRecord("H0", s) as unknown as { stamp: object };
  return { format: STEP7_ARM_FORMAT, stamp: { ...base.stamp, arm: id, overlayDigest: synthOverlay7(id) } as never, clock: STEP7_CLOCK_LABEL, step7: synthRecipe7(id)!, bench: { passer: d.step7.passer!, rows: [row("INTERIOR", interior), row("EDGE", edge)] } };
}

const BENCH_FIGURES: Readonly<Record<string, readonly [number, number]>> = { JB0: [30, 20], JBH: [28, 18], JBP: [45, 6], JBPH: [44, 1.2] };

/** Synthetic records of every arm of step 7's run (or `ids`) on both seed sets. */
export function synthRecords7(ids: readonly string[] = STEP7_RUN_IDS): Map<string, Partial<Record<SeedSet, Step7Record | Step7BenchRecord>>> {
  return new Map(
    ids.map((id) => [
      id,
      Object.fromEntries(([1, 2] as const).map((s) => [s, BENCH_FIGURES[id] === undefined ? synthRecord7(id, s) : synthBench(id, s, BENCH_FIGURES[id]![0], BENCH_FIGURES[id]![1])])),
    ]),
  );
}

export const asBySet = (m: ReturnType<typeof synthRecords7>): Step7RecordsBySet => m;

/** `f` on each league record of `id` at each seed set. */
export function onRecord7(m: ReturnType<typeof synthRecords7>, id: string, f: (r: Step7Record, s: SeedSet) => void, sets: readonly SeedSet[] = [1, 2]): void {
  for (const s of sets) {
    const r = m.get(id)?.[s];
    if (r === undefined) throw new Error(`no synthetic ${id} set ${String(s)}`);
    f(r as Step7Record, s);
  }
}

export const leaguesOf = LEAGUES;
