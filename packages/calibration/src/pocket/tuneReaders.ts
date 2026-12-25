/**
 * ADR-089 AM-24 fix 4: THE QUARTERBACK-MOVE ROWS READ AS THE REAL SCRIPT READS THEM (`rule.readers.moves` of AM-24; the scripts are the
 * project's `design/pressure-distance/scripts/an4.py`, the free and blocked rows, and `an5.py`, the lap row). Every reading is from the
 * typed stream alone (Iron Rule 3): the `POCKET_PLACES` frames, `QB_DECISION`, the throw, the throwaway and `QB_HIT`. AM-23's own rows
 * (`distanceReaders.ts`, set to 0.05 yd, a move of 0.5 yd) are folded unchanged beside these and printed labelled.
 *
 *  - **Set**: a frame at 1.5 s or later on which the quarterback moved less than 0.75 yd since the last frame (under 1.5 yd/s; real: at
 *    1.2 s or later and under 1.5 yd/s).
 *  - **A move**: a quarterback move decision (STEP_UP, SLIDE_POCKET, SIDESTEP, GIVE_GROUND, or SCRAMBLE, the escape) on this frame's
 *    tick, or 1.5 yd or more by the next frame (3 yd/s on average; the real move's top speed runs above its average, so ours reads a
 *    little low).
 *  - **The free and blocked rows** (real `an4`): only set frames with the ball not out within 0.5 s. The free row holds frames with no
 *    man in his block within 6 yd (none at all, or the nearest farther than 6), binned by the nearest man not in a block; the blocked row
 *    frames with no free man within 6 yd, binned by the nearest man in his block. Bins are (2,3], (3,4], (4,5], (5,6], (6,8] as
 *    `pd.cut` reads them. A man not ENGAGED (free, or arrived) counts as free, since the real "engaged" is within a yard of a blocker.
 *  - **The lap row** (the population is AM-23's: a set frame with a man in his block within 3.0 yd): ball out within 0.5 s as a share of
 *    all; stay, step up, give ground and slide as shares of the rest. A move decision on the tick names its kind; else the real `an5` cuts:
 *    depth change by the next frame of -0.5 yd or less is a step up, +0.5 or more a giving of ground, else 1.0 yd or more sideways a
 *    slide, else stay.
 *  - **`an5`'s own population**, printed beside: the pressure moment whose man is ENGAGED, classed the same way.
 */
import type { MatchEventEnvelope, PocketPlacesPayload } from "@ff/contracts";
import { LAP_YARDS, PRESSURE_MOMENT_SECONDS } from "./distanceReaders.js";
import { playsOf, readDropback, type Dropback } from "./throwClass.js";

export const TUNE_SET_SECONDS = 1.5;
export const TUNE_SET_YARDS = 0.75;
export const TUNE_MOVE_YARDS = 1.5;
export const TUNE_NEAR_YARDS = 6;
export const TUNE_BINS = Object.freeze([[2, 3], [3, 4], [4, 5], [5, 6], [6, 8]] as const);
export const TUNE_STEP_YARDS = 0.5;
export const TUNE_SLIDE_YARDS = 1.0;
export const TUNE_MOVE_CHOICES: readonly string[] = Object.freeze(["STEP_UP", "SLIDE_POCKET", "SIDESTEP", "GIVE_GROUND", "SCRAMBLE"]);

export type TuneLapKind = "BALL_OUT" | "STAY" | "STEP_UP" | "GIVE_GROUND" | "SLIDE";
export const TUNE_LAP_KINDS: readonly TuneLapKind[] = Object.freeze(["BALL_OUT", "STAY", "STEP_UP", "GIVE_GROUND", "SLIDE"]);
export type TuneLapCells = { n: number } & Record<TuneLapKind, number>;

export interface TuneCell {
  n: number;
  moved: number;
}

export interface TuneFold {
  /** Set frames with the ball not out within 0.5 s (the real base rate's frames), and those on which he moved. */
  set: TuneCell;
  free: TuneCell[];
  blocked: TuneCell[];
  lap: TuneLapCells;
  lapAtMoment: TuneLapCells;
  /** Set frames with no next frame and no move decision (nothing to read a move from): counted, left out. */
  noNext: number;
}

const emptyLap = (): TuneLapCells => ({ n: 0, BALL_OUT: 0, STAY: 0, STEP_UP: 0, GIVE_GROUND: 0, SLIDE: 0 });
export const emptyTuneFold = (): TuneFold => ({ set: { n: 0, moved: 0 }, free: TUNE_BINS.map(() => ({ n: 0, moved: 0 })), blocked: TUNE_BINS.map(() => ({ n: 0, moved: 0 })), lap: emptyLap(), lapAtMoment: emptyLap(), noNext: 0 });

const binOf = (d: number): number => TUNE_BINS.findIndex(([lo, hi]) => d > lo && d <= hi);
const nearest = (xs: readonly { readonly distanceYards: number }[]): number | undefined => xs.reduce<number | undefined>((m, r) => (m === undefined || r.distanceYards < m ? r.distanceYards : m), undefined);

export interface TuneFrames {
  /** The play's frames in order. */
  readonly frames: readonly PocketPlacesPayload[];
  /** Each move decision: the tick (seconds) and the choice. */
  readonly decisions: readonly { readonly tick: number; readonly choice: string }[];
  /** When the ball is out (a throw, a throwaway or a sack's contact), seconds; undefined when it never is. */
  readonly out: number | undefined;
}

const EPS = 1e-9;

function lapKindOf(f: PocketPlacesPayload, next: PocketPlacesPayload | undefined, choice: string | undefined): Exclude<TuneLapKind, "BALL_OUT"> | undefined {
  if (choice === "STEP_UP" || choice === "GIVE_GROUND") return choice;
  if (choice === "SLIDE_POCKET" || choice === "SIDESTEP") return "SLIDE";
  if (next === undefined) return undefined;
  const depth = -next.qb.y - -f.qb.y;
  if (depth <= -TUNE_STEP_YARDS + EPS) return "STEP_UP";
  if (depth >= TUNE_STEP_YARDS - EPS) return "GIVE_GROUND";
  return Math.abs(next.qb.x - f.qb.x) >= TUNE_SLIDE_YARDS - EPS ? "SLIDE" : "STAY";
}

/** One dropback's frames into the fold. */
export function foldTunePlay(fold: TuneFold, p: TuneFrames): void {
  const { frames, decisions, out } = p;
  const choiceAt = (t: number): string | undefined => decisions.find((d) => Math.abs(d.tick - t) < EPS && TUNE_MOVE_CHOICES.includes(d.choice))?.choice;
  const ballOut = (t: number): boolean => out !== undefined && out <= t + 0.5 + EPS;
  const tally = (lap: TuneLapCells, f: PocketPlacesPayload, next: PocketPlacesPayload | undefined): void => {
    if (ballOut(f.seconds)) {
      lap.n += 1;
      lap.BALL_OUT += 1;
      return;
    }
    const kind = lapKindOf(f, next, choiceAt(f.seconds));
    if (kind === undefined) {
      fold.noNext += 1;
      return;
    }
    lap.n += 1;
    lap[kind] += 1;
  };
  // an5's population: the pressure moment whose man is ENGAGED.
  for (let k = 0; k < frames.length; k += 1) {
    const f = frames[k]!;
    if (out !== undefined && f.seconds > out + EPS) break;
    const felt = f.rushers.filter((r) => r.feltSeconds !== undefined && r.feltSeconds <= PRESSURE_MOMENT_SECONDS);
    if (felt.length === 0) continue;
    const best = felt.reduce((a, b) => ((b.feltSeconds as number) < (a.feltSeconds as number) ? b : a));
    if (best.state === "ENGAGED") tally(fold.lapAtMoment, f, frames[k + 1]);
    break;
  }
  for (let k = 1; k < frames.length; k += 1) {
    const prev = frames[k - 1]!;
    const f = frames[k]!;
    const next = frames[k + 1];
    if (f.seconds < TUNE_SET_SECONDS - EPS) continue;
    if (Math.hypot(f.qb.x - prev.qb.x, f.qb.y - prev.qb.y) >= TUNE_SET_YARDS - EPS) continue;
    const engaged = nearest(f.rushers.filter((r) => r.state === "ENGAGED"));
    const free = nearest(f.rushers.filter((r) => r.state !== "ENGAGED"));
    if (engaged !== undefined && engaged <= LAP_YARDS) tally(fold.lap, f, next);
    if (ballOut(f.seconds)) continue;
    const decided = choiceAt(f.seconds) !== undefined;
    if (!decided && next === undefined) {
      fold.noNext += 1;
      continue;
    }
    const moved = decided || Math.hypot(next!.qb.x - f.qb.x, next!.qb.y - f.qb.y) >= TUNE_MOVE_YARDS - EPS;
    const count = (c: TuneCell): void => {
      c.n += 1;
      if (moved) c.moved += 1;
    };
    count(fold.set);
    if (free !== undefined && (engaged === undefined || engaged > TUNE_NEAR_YARDS)) {
      const b = binOf(free);
      if (b >= 0) count(fold.free[b]!);
    }
    if (engaged !== undefined && (free === undefined || free > TUNE_NEAR_YARDS)) {
      const b = binOf(engaged);
      if (b >= 0) count(fold.blocked[b]!);
    }
  }
}

/** One game's events into the fold. */
export function foldTuneGame(fold: TuneFold, events: readonly MatchEventEnvelope[]): void {
  for (const slice of playsOf(events)) {
    const d: Dropback | undefined = readDropback(slice);
    if (d === undefined) continue;
    const frames: PocketPlacesPayload[] = [];
    const decisions: { tick: number; choice: string }[] = [];
    let tick = 0;
    let release: number | undefined;
    let throwawayTick: number | undefined;
    let sackAt: number | undefined;
    for (const { event } of slice.events) {
      switch (event.type) {
        case "TICK":
          tick = event.payload.tick;
          break;
        case "POCKET_PLACES":
          frames.push(event.payload);
          break;
        case "QB_DECISION":
          decisions.push({ tick, choice: event.payload.choice });
          break;
        case "THROW":
          release = event.payload.releaseSeconds ?? tick;
          break;
        case "THROWAWAY":
          throwawayTick = tick;
          break;
        case "QB_HIT":
          if (event.payload.phase === "SACK") sackAt = event.payload.contactSeconds;
          break;
        default:
          break;
      }
    }
    foldTunePlay(fold, { frames, decisions, out: release ?? throwawayTick ?? sackAt });
  }
}

export interface TuneMoveSummary {
  readonly setFrames: number;
  readonly basePercent: number | null;
  readonly freePercent: readonly (number | null)[];
  readonly freeN: readonly number[];
  readonly blockedPercent: readonly (number | null)[];
  readonly blockedN: readonly number[];
  readonly lap: { readonly n: number; readonly ballOutPercent: number | null; readonly ofRest: Readonly<Record<string, number | null>> };
  readonly lapAtMoment: { readonly n: number; readonly ballOutPercent: number | null; readonly ofRest: Readonly<Record<string, number | null>> };
  readonly noNext: number;
}

const share = (moved: number, n: number): number | null => (n === 0 ? null : (100 * moved) / n);

function lapSummary(l: TuneLapCells): TuneMoveSummary["lap"] {
  const rest = l.n - l.BALL_OUT;
  return { n: l.n, ballOutPercent: share(l.BALL_OUT, l.n), ofRest: Object.fromEntries(TUNE_LAP_KINDS.filter((k) => k !== "BALL_OUT").map((k) => [k, share(l[k], rest)])) };
}

export function tuneMovesOf(f: TuneFold): TuneMoveSummary {
  return {
    setFrames: f.set.n,
    basePercent: share(f.set.moved, f.set.n),
    freePercent: f.free.map((c) => share(c.moved, c.n)),
    freeN: f.free.map((c) => c.n),
    blockedPercent: f.blocked.map((c) => share(c.moved, c.n)),
    blockedN: f.blocked.map((c) => c.n),
    lap: lapSummary(f.lap),
    lapAtMoment: lapSummary(f.lapAtMoment),
    noNext: f.noNext,
  };
}
