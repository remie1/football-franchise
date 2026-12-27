/**
 * ADR-089 THE PASSER'S TIMING STEP: THE ROUTE FIT (M.34 R100; AM-32 `rule.fit`).
 *
 *   pocket -- --timing --fit
 *
 * On the generated league's seed set 1 with both parts on (X3), from the doc's `route.readySeconds`, each play moves each
 * depth class by its target less ours (the target being the mean, over our first-read throws to routes of the class, of
 * R97's real first-read time of each throw's air-yard bin; ours their mean release time). At most 4 plays; the play with
 * the least summed squared miss over the four classes is kept. Written once, never fitted again; plays are cached, and
 * made only from a clean tree.
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { stableDigest } from "../harness/digest.js";
import { genSeason } from "./corpus.js";
import { STEP0_FILED_DIGEST } from "./filed.js";
import { playersOfSnapshot } from "./m6Contact.js";
import { jsonText, STEP1_CALLER, writeAtomic, type Step1Env } from "./step1.js";
import {
  DEPTH_CLASSES, TIMING_ENTRY, TIMING_FIT_FORMAT, type DepthClass, type ReadySeconds, type TimingArm, type TimingFitClass, type TimingFitPlay, type TimingFitRecord,
} from "./timingArms.js";
import { AIR_BINS, emptyTimingFold, foldTimingGame, R97_FIRST, type TimingFold } from "./timingFold.js";

export const TIMING_FIT_MAX_PLAYS = 4;
export const TIMING_FIT_SEED_SET = 1 as const;

export const TIMING_FIT_DIRTY_REFUSAL = "pocket --timing --fit: refused before anything plays: this tree is dirty, and a play is a commit's: commit first. Nothing has played";
export function timingFitExistsRefusal(path: string): string {
  return `pocket --timing --fit: refused: the fit is recorded (${path} exists); it is written once and never fitted again. Nothing has played`;
}

const ms = (x: number): number => Math.round(x * 1000) / 1000;

/** A play's four classes; a class with no first-read throw has no miss to move by and is refused. */
export function fitClassesOf(fold: TimingFold): Readonly<Record<DepthClass, TimingFitClass>> {
  return Object.fromEntries(
    DEPTH_CLASSES.map((c) => {
      const x = fold.classes[c];
      if (x.n === 0) throw new Error(`pocket --timing --fit: no first-read throw to a ${c} route`);
      return [c, { n: x.n, ours: x.sum / x.n, target: x.target / x.n }];
    }),
  ) as Record<DepthClass, TimingFitClass>;
}

export function fitBinsOf(fold: TimingFold): TimingFitPlay["bins"] {
  return AIR_BINS.map((b, i) => {
    let n = 0;
    let sum = 0;
    for (const g of fold.games) {
      n += g.first[i]!.n;
      sum += g.first[i]!.sum;
    }
    return { bin: b.label, n, ours: n === 0 ? null : sum / n, real: R97_FIRST[i]! };
  });
}

/** The summed squared miss over the four classes. */
export const fitLossOf = (classes: Readonly<Record<DepthClass, TimingFitClass>>): number =>
  DEPTH_CLASSES.reduce((a, c) => a + (classes[c].ours - classes[c].target) ** 2, 0);

/** Each class moved by its target less ours, to the millisecond. */
export function nextReadySeconds(at: ReadySeconds, classes: Readonly<Record<DepthClass, TimingFitClass>>): ReadySeconds {
  return Object.fromEntries(
    DEPTH_CLASSES.map((c) => {
      const v = ms(at[c] + (classes[c].target - classes[c].ours));
      if (!(v > 0)) throw new Error(`pocket --timing --fit: the ${c} time would be ${String(v)} s`);
      return [c, v];
    }),
  ) as ReadySeconds;
}

/**
 * The plays from `start`, at most `maxPlays`, stopping early once no time would move; the kept play is the least loss, a
 * tie to the earlier.
 */
export function iterateTimingFit<P extends { readonly readySeconds: ReadySeconds; readonly classes: Readonly<Record<DepthClass, TimingFitClass>>; readonly loss: number }>(
  start: ReadySeconds,
  play: (k: number, at: ReadySeconds) => P,
  maxPlays: number = TIMING_FIT_MAX_PLAYS,
): { readonly plays: readonly P[]; readonly kept: P } {
  const plays: P[] = [];
  let at = start;
  while (plays.length < maxPlays) {
    const p = play(plays.length + 1, at);
    plays.push(p);
    const next = nextReadySeconds(at, p.classes);
    if (DEPTH_CLASSES.every((c) => next[c] === at[c])) break;
    at = next;
  }
  const kept = plays.reduce((a, b) => (b.loss < a.loss ? b : a));
  return { plays, kept };
}

export interface TimingFitOptions {
  readonly env: Step1Env;
  readonly amendments: string;
  /** X3 at the given times. */
  readonly arm: (readySeconds: ReadySeconds) => TimingArm;
  /** The doc's `route.readySeconds`. */
  readonly start: ReadySeconds;
  readonly cacheParent: string;
  readonly out: string;
  readonly log?: (line: string) => void;
  /** Tests only: one play's fold (default: the generated league's seed set 1 under the arm). */
  readonly play?: (arm: TimingArm) => TimingFold;
}

function genFold(arm: TimingArm): TimingFold {
  const fold = emptyTimingFold();
  genSeason(TIMING_FIT_SEED_SET, (o, snapshot) => {
    const players = playersOfSnapshot(snapshot);
    foldTimingGame(fold, o.events, arm.tunables, (id) => players.get(id)?.bio.position);
  }, { tunables: arm.tunables, callerVersion: STEP1_CALLER });
  return fold;
}

/** The fit: refused once its record is there. Each play is cached, so a stopped fit carries on. */
export function runTimingFit(opts: TimingFitOptions): { readonly record: TimingFitRecord; readonly played: number; readonly cached: number } {
  if (opts.env.dirty) throw new Error(TIMING_FIT_DIRTY_REFUSAL);
  if (existsSync(opts.out)) throw new Error(timingFitExistsRefusal(opts.out));
  const dir = join(opts.cacheParent, opts.env.fingerprint, "fit");
  mkdirSync(dir, { recursive: true });
  const log = opts.log ?? ((): void => undefined);
  let played = 0;
  let cached = 0;
  const result = iterateTimingFit<TimingFitPlay>(opts.start, (k, at) => {
    const arm = opts.arm(at);
    const path = join(dir, `${stableDigest(at).replace(":", "-")}.json`);
    let fold: TimingFold;
    if (existsSync(path)) {
      const got = JSON.parse(readFileSync(path, "utf8")) as { readonly tunablesDigest: string; readonly amendments: string; readonly fold: TimingFold };
      if (got.tunablesDigest !== arm.tunablesDigest || got.amendments !== opts.amendments) throw new Error(`pocket --timing --fit: the cached play ${path} is not this build's arm. Delete it`);
      fold = got.fold;
      cached += 1;
    } else {
      fold = (opts.play ?? genFold)(arm);
      writeAtomic(path, jsonText({ tunablesDigest: arm.tunablesDigest, amendments: opts.amendments, fold }));
      played += 1;
    }
    const classes = fitClassesOf(fold);
    const loss = fitLossOf(classes);
    log(`pocket timing fit: play ${String(k)} at ${DEPTH_CLASSES.map((c) => `${c} ${String(at[c])}`).join(", ")}: ${DEPTH_CLASSES.map((c) => `${c} ${classes[c].ours.toFixed(3)} for ${classes[c].target.toFixed(3)}`).join(", ")}; loss ${loss.toFixed(6)}`);
    return { k, readySeconds: at, classes, bins: fitBinsOf(fold), loss, overlayDigest: String(arm.overlayDigest), tunablesDigest: arm.tunablesDigest };
  });
  const record: TimingFitRecord = {
    format: TIMING_FIT_FORMAT,
    entry: TIMING_ENTRY,
    filedDigest: STEP0_FILED_DIGEST,
    amendments: opts.amendments,
    fingerprint: opts.env.fingerprint,
    commit: opts.env.commit,
    at: { arm: "X3", league: "gen", seedSet: TIMING_FIT_SEED_SET },
    start: opts.start,
    maxPlays: TIMING_FIT_MAX_PLAYS,
    plays: result.plays,
    kept: { k: result.kept.k, readySeconds: result.kept.readySeconds, loss: result.kept.loss },
  };
  if (existsSync(opts.out)) throw new Error(timingFitExistsRefusal(opts.out));
  writeAtomic(opts.out, jsonText(record));
  return { record, played, cached };
}
