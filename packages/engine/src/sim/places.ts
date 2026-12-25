/**
 * ADR-089 distance build, D1 and D2a (engine-design.md sections 1, 2.1 to 2.3, 2.6 and 5): THE PLACES. Pure
 * functions and one book per play, no die and no event of their own.
 *
 * FRAME (the snap picture's): x across from the ball (negative the offense's left), y from the line (positive
 * downfield). The quarterback stands at `(ballX + sideways moves, -depth)`; a rusher's snap spot has y of 0 or more.
 *
 * D1, THE QUARTERBACK'S PLACE. `depth(t) = clamp(table(t) + sum of the moves' offsets, snap depth, maxDepthYards)`:
 * the MEASURED gun or under-center row, piecewise linear between the half seconds, held after 2.5 s. A move
 * (a step up, a slide, a sidestep, later giving ground) counts `clamp((t - at) / moveSeconds, 0, 1)` of itself, so
 * it is only ever appended at the tick of the decision and the past never changes. The class (gun or under center)
 * is the snap spot's depth against `underCenterMaxSnapDepth`; no formation name is read.
 *
 * D2a, THE FREE RUNNER AGAINST THE MOVING QUARTERBACK. `etaTick` stays the one clock every reader reads; this
 * module PRODUCES it. A runner has a start `t0` (the snap plus his get-off, any DELAYED wait, any band delay, and
 * every hold since), his covered distance `s(t) = distanceAfter(t - t0)` (the existing function), and the
 * distance he must cover at `t`: `D(t) = max(0, bend x (|Q(t) - from| - reach)) + cross + the ARC overrun`. He
 * arrives at the first `t` with `s(t) >= D(t)`: a scan on the tenth, then a bisection inside the bracket, and the
 * ONE rounding is `roundFreeRunEta`, to the tenth, when the number is stored. With a flat quarterback at the
 * card's drop this is `freeRunClock`'s time to within a tenth (the property test).
 *
 * A HOLD (a shed, a dodge, a recovering blocker) moves his start later by its seconds and re-solves; a man
 * brought to the quarterback by contact (`pinArrival`) is on him and holds from there, whatever the quarterback does.
 */
import type { PlayerId, SnapPicture } from "@ff/contracts";
import { distanceAfter, roundFreeRunEta, topSpeed } from "../resolve/freeRun.js";
import type { FreeRunRatings } from "../resolve/freeRun.js";
import type { FreeRunTunables, PileTunables, PlacesPushTunables, PlacesTunables, QbPlaceTunables } from "../tunables.js";

/** A place in the snap picture's frame, yards. */
export interface Place {
  readonly x: number;
  readonly y: number;
}

/** The quarterback's class by where he stands at the snap. */
export type QbClass = "gun" | "underCenter";

/** The half-second times the depth table's six points sit at. */
const QB_TABLE_STEP_SECONDS = 0.5;
/** The pile table's seven points start at 0.5 s (depth 0 at the snap). */
const PILE_TABLE_STEP_SECONDS = 0.5;

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Piecewise linear through `points` at `step` seconds apart, starting at `first` seconds, held after the last. */
function lerpTable(points: readonly number[], first: number, step: number, before: number, t: number): number {
  if (t <= 0) return before;
  const last = points.length - 1;
  const lastT = first + last * step;
  if (t >= lastT) return points[last] as number;
  if (t < first) return before + ((points[0] as number) - before) * (t / first);
  const k = Math.floor((t - first) / step + 1e-12);
  const a = points[k] as number;
  const b = points[k + 1] as number;
  return a + (b - a) * ((t - (first + k * step)) / step);
}

/** The MEASURED depth row at `t` seconds from the snap: six points at 0.0 to 2.5 s, held after. */
export function qbTableDepth(table: readonly number[], t: number): number {
  const last = table.length - 1;
  if (t <= 0) return table[0] as number;
  if (t >= last * QB_TABLE_STEP_SECONDS) return table[last] as number;
  const k = Math.floor(t / QB_TABLE_STEP_SECONDS + 1e-12);
  const a = table[k] as number;
  const b = table[k + 1] as number;
  return a + (b - a) * ((t - k * QB_TABLE_STEP_SECONDS) / QB_TABLE_STEP_SECONDS);
}

/** The pile's table depth at `t`: 0 at the snap, the seven MEASURED points at 0.5 to 3.5 s, held after. */
export function pileTableDepth(row: readonly number[], t: number): number {
  return lerpTable(row, PILE_TABLE_STEP_SECONDS, PILE_TABLE_STEP_SECONDS, 0, t);
}

/** Which row a blocker is read on, by where he stood at the snap (|x - ballX|, no position label). */
export function pileRowOf(pile: PileTunables, snapX: number, ballX: number): "interior" | "tackle" {
  return Math.abs(snapX - ballX) >= pile.tackleMinX ? "tackle" : "interior";
}

/** The pile's depth behind the line at `t` for a blocker who stood at `snapX`. */
export function pileDepthAt(pile: PileTunables, snapX: number, ballX: number, t: number): number {
  return pileTableDepth(pile[pileRowOf(pile, snapX, ballX)], t);
}

/** One move of the quarterback, appended at the tick of the decision. */
export interface QbMove {
  /** Seconds from the snap the decision was made. */
  readonly at: number;
  /** Yards deeper (positive) or shallower (negative). */
  readonly dy: number;
  /** Yards to his right (positive) or left. */
  readonly dx: number;
  /** Yards this move adds to every ARC runner's remaining path (the overrun), at the same ramp. */
  readonly arcYards: number;
}

/**
 * D4: the yards a bull rush drives a pile back in one tick. A POWER rep whose tick margin is above 0 and at most
 * `marginCeiling` (the band table's last margin below the win line) drives it `margin / marginCeiling x pushMax` yards a
 * second over the tick; a margin of 0 or less adds nothing and never subtracts, and a margin above the ceiling is the
 * won rep (he leaves the pile and runs), which drives nothing.
 */
export function pushStepYards(push: PlacesPushTunables, margin: number, marginCeiling: number, tickStepSeconds: number): number {
  if (margin <= 0 || margin > marginCeiling) return 0;
  return (margin / marginCeiling) * push.pushMaxYardsPerSecond * tickStepSeconds;
}

/**
 * D4 (A14): a man has reached the quarterback when the straight line between the two places is `arriveYards` or less (`pile`
 * is the place of the man: a rusher in his block, `rusherPlace`, so `arriveYards` counts his offset beyond his blocker's
 * pile). `qb` is where the quarterback is when the hit lands: the push reads `qbAt` at the threat's ETA (the next tick),
 * not at the tick, so a quarterback still dropping away is not reached, one stepping up into the pile is reached sooner, and
 * one giving ground or sliding away later.
 */
export function pileReached(pile: Place, qb: Place, arriveYards: number): boolean {
  return Math.hypot(pile.x - qb.x, pile.y - qb.y) <= arriveYards;
}

/** A runner as the book holds him: what the solver reads. */
export interface RunnerSpec {
  readonly rusher: PlayerId;
  /** His own snap spot (the place he is at until he starts). */
  readonly spot: Place;
  /** The place he runs from: his own spot, or a looper's partner's. */
  readonly from: Place;
  /** A looper's crossing leg, yards (0 otherwise). */
  readonly crossYards: number;
  /** `edgePathFactor` for a non-looping EDGE man, else 1. */
  readonly bend: number;
  /** The reach shortening the straight leg (`pathShortenYards`). */
  readonly reachYards: number;
  readonly ratings: FreeRunRatings;
  /** Seconds from the snap he starts running: get-off, any DELAYED wait and any band delay. */
  readonly startSeconds: number;
  /** His speed along his path at the start (the creeper's), else 0. */
  readonly v0: number;
  /** A won rep is never faster than this (seconds from the snap: the tick he won on plus `minWinTravelSeconds`). */
  readonly minEta?: number;
  /** A head start in yards off his path (the dominance dial, 0 while `dominanceYardsPerStep` is 0). */
  readonly headStartYards?: number;
  /**
   * True for a man who runs from his pile (a rep won, a beaten late block): P27 item 2's geometry, the straight line
   * from his pile's place to the quarterback's place where he reaches him, over that run's time (yards a second).
   * A free runner (false) carries his path from his own spot over his whole time from the snap.
   */
  readonly fromPile?: boolean;
}

/** What the solver says about one runner now. */
export interface Solved {
  /** The ETA, rounded once to the tenth. */
  readonly etaTick: number;
  /** The path he covers to arrive, yards (the crossing leg included). */
  readonly distanceYards: number;
  /** `distanceYards / unrounded arrival seconds`, yards a second from the snap (0 for no yards). */
  readonly closingSpeed: number;
}

interface Runner {
  readonly spec: RunnerSpec;
  /** Seconds of holds served since the snap. */
  holdSeconds: number;
  /** ARC: a step up adds the overrun to his path. */
  arc: boolean;
  /** Brought to the quarterback by contact at this time (seconds), and the holds served since. */
  pinned?: { eta: number; holdSeconds: number };
  /** The distance his last solution covered, for a pinned man's `Solved`. */
  lastDistance: number;
}

export interface PlacesBookArgs {
  readonly places: PlacesTunables;
  readonly freeRun: FreeRunTunables;
  readonly snap: SnapPicture;
  readonly quarterback: PlayerId;
  /** The play's last tick, seconds (`clock.maxTick`): the solver looks one second past it. */
  readonly maxTick: number;
}

/** A configuration fault, never a chance event. */
export class PlacesError extends Error {
  constructor(message: string) {
    super(`@ff/engine: ${message}`);
    this.name = "PlacesError";
  }
}

export class PlacesBook {
  private readonly qbTunables: QbPlaceTunables;
  private readonly moves: QbMove[] = [];
  private readonly runners = new Map<string, Runner>();
  readonly qbClass: QbClass;
  /** His depth at the snap (his own spot's), the floor of every later depth. */
  readonly snapDepth: number;
  readonly ballX: number;

  constructor(private readonly args: PlacesBookArgs) {
    this.qbTunables = args.places.qb;
    const spot = args.snap.offense.find((s) => String(s.player) === String(args.quarterback));
    if (spot === undefined) {
      throw new PlacesError(`the snap picture has no entry for the quarterback ${String(args.quarterback)}; the places need his spot (no spot is invented)`);
    }
    this.snapDepth = -spot.y;
    this.ballX = args.snap.ballX;
    this.qbClass = this.snapDepth < this.qbTunables.underCenterMaxSnapDepth ? "underCenter" : "gun";
  }

  /** The quarterback's place at `t` seconds from the snap. */
  qbAt(t: number): Place {
    const q = this.qbTunables;
    let depth = qbTableDepth(q.depthByTime[this.qbClass], t);
    let x = this.ballX;
    for (const m of this.moves) {
      const ramp = clamp((t - m.at) / q.moveSeconds, 0, 1);
      depth += m.dy * ramp;
      x += m.dx * ramp;
    }
    return { x, y: -clamp(depth, this.snapDepth, q.maxDepthYards) };
  }

  /** Appends a move at the tick of the decision. The past never changes. */
  move(m: QbMove): void {
    this.moves.push(m);
  }

  /** How many moves he has made (a test reads it). */
  get moveCount(): number {
    return this.moves.length;
  }

  hasRunner(rusher: PlayerId): boolean {
    return this.runners.has(String(rusher));
  }

  /** Registers a runner and solves him: the ETA at the snap. */
  register(spec: RunnerSpec): Solved {
    if (this.runners.has(String(spec.rusher))) throw new PlacesError(`${String(spec.rusher)} is a runner already`);
    const r: Runner = { spec, holdSeconds: 0, arc: false, lastDistance: 0 };
    this.runners.set(String(spec.rusher), r);
    return this.solveRunner(r);
  }

  /** What a runner of this spec would be solved to now, with nothing registered (a won rep that may not replace a sooner threat). */
  preview(spec: RunnerSpec): Solved {
    return this.solveRunner({ spec, holdSeconds: 0, arc: false, lastDistance: 0 });
  }

  /**
   * A blocker's pile at `t`: on the offense's side of the line at his snap x, as deep as the table (D2b) plus what a
   * bull rush has driven it back (D4; `rusher` names the man whose pile it is, none for a table-only place).
   *
   * Which way it is driven: "An interior bull rush comes straight at the QB. An edge bull rush drives the tackle back wide
   * of him, so it reaches him only if the push bends inside or he drifts toward it." So a blocker on the interior row has
   * the driven yards applied along the straight line from his pile's table place toward the quarterback's place at `t`
   * (`qbAt`, which never reads a pile), never past it; a tackle-row pile is driven straight back (his x is his snap x). The
   * direction is recomputed on each call from `qbAt(t)`: pure, nothing stored beyond the scalar driven yards.
   */
  pilePlace(snapX: number, t: number, rusher?: PlayerId): Place {
    const pile = this.args.places.pile;
    const depth = pileDepthAt(pile, snapX, this.ballX, t);
    const driven = rusher === undefined ? 0 : (this.driven.get(String(rusher)) ?? 0);
    if (driven <= 0 || pileRowOf(pile, snapX, this.ballX) !== "interior") return { x: snapX, y: -(depth + driven) };
    const q = this.qbAt(t);
    const dx = q.x - snapX;
    const dy = q.y - -depth;
    const d = Math.hypot(dx, dy);
    if (d === 0) return { x: snapX, y: -depth };
    const step = Math.min(driven, d);
    return { x: snapX + (dx / d) * step, y: -depth + (dy / d) * step };
  }

  /**
   * The place of a rusher while he is in his block (readings A1 to A17; MEASURED, BDB 2025: at an engaged pressure he
   * stands 2.3 yd from the quarterback and his blocker 1.5): his blocker's pile (`pilePlace`, the push included) moved
   * `pile.rusherOffsetYards` farther from the quarterback's place at `t`, along the straight line from that place
   * through the pile's, so the blocker stays between them. A pile exactly at the quarterback's place has no line: he
   * stands toward the line of scrimmage (+y). His distance to the quarterback is therefore always the pile's plus the
   * offset. The pile itself (the tables, the driven yards, `pilePlace`) does not change: it stays the blocker's place.
   * Pure; no die.
   */
  rusherPlace(snapX: number, t: number, rusher?: PlayerId): Place {
    const pile = this.pilePlace(snapX, t, rusher);
    const q = this.qbAt(t);
    const offset = this.args.places.pile.rusherOffsetYards;
    const dx = pile.x - q.x;
    const dy = pile.y - q.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return { x: pile.x, y: pile.y + offset };
    return { x: pile.x + (dx / d) * offset, y: pile.y + (dy / d) * offset };
  }

  /**
   * D3a (engine-design.md 3.1, readings A1 to A17): the seconds a man still in his block is felt at, against the quarterback
   * who is moving away: the least `s >= 0` with `topSpeed x s >= |Q(tick + s) - P| + extraYards`, rounded once to the tenth when
   * stored. Like a free runner's ETA (D2a) it is solved against the moving quarterback, and a blocked man reads "like a free man
   * 2 yards farther" (MEASURED, `feltExtraYards`):
   *  - `P` is his place now (`rusherPlace`), HELD FIXED: he is imagined free from where he stands, not walking down his path;
   *  - `Q` is `qbAt`: the drop's table and the moves already made ramp in as planned, and no future move is guessed;
   *  - with `v0` left out (`feltStart` TOP, AM-23's rule, reading R19): the speed is his own `topSpeed`, at top speed from the
   *    start. This is CHOSEN: a standing start (his get-off, his acceleration) would leave a blocked man's time so long that
   *    he is never COLLAPSING;
   *  - with `v0` given (`feltStart` PACE, AM-24's, petition P29): the least `s` with `distanceAfter(freeRun, s, ratings, v0)`
   *    covering the same yards, the free-run model's start by his own speed and acceleration ratings from the pace `v0`
   *    (`paceToward`), no get-off. `extraYards` may then be 0 or below, and a man already covered reads 0.
   * The solve scans on `run.scanSeconds` from 0, bisects inside the first bracket, and rounds once. With no crossing inside the
   * solver's horizon (`maxTick + 1` from the snap) it reads the horizon's value, `horizon - tick`; that is unreachable at the
   * filed numbers (the quarterback stops at `maxDepthYards`, 12). Once he is set (no move ramping and past the depth table's
   * last point, 2.5 s) it equals `tenth((d + extra) / topSpeed)` exactly.
   */
  feltSeconds(tick: number, place: Place, ratings: FreeRunRatings, extraYards: number, v0?: number): number {
    const c = this.args.freeRun;
    const v = topSpeed(c, ratings);
    const covered = v0 === undefined ? (s: number): number => v * s : (s: number): number => distanceAfter(c, s, ratings, v0);
    const gap = (s: number): number => {
      const q = this.qbAt(tick + s);
      return covered(s) - (Math.hypot(q.x - place.x, q.y - place.y) + extraYards);
    };
    if (v0 !== undefined && gap(0) >= 0) return 0;
    const step = this.args.places.run.scanSeconds;
    const horizon = this.args.maxTick + 1;
    let lo = 0;
    for (let k = 1; ; k++) {
      const hi = k * step;
      if (tick + hi > horizon + step) break;
      if (gap(hi) >= 0) {
        let a = lo;
        let b = hi;
        for (let i = 0; i < 60; i++) {
          const mid = (a + b) / 2;
          if (gap(mid) >= 0) b = mid;
          else a = mid;
        }
        return tenth(b);
      }
      lo = hi;
    }
    return tenth(Math.max(0, horizon - tick));
  }

  /** AM-24 (PACE only): each man's pile as it was on the last frame that had him in his block, by rusher. */
  private readonly pileSeen = new Map<string, { readonly t: number; readonly snapX: number; readonly pile: Place }>();
  /**
   * AM-24: records his pile's place on the frame at `t`. Kept as it was then: `addPush` adds yards after a frame, so the
   * past cannot be read again from today's driven yards.
   */
  recordPile(rusher: PlayerId, snapX: number, t: number): void {
    this.pileSeen.set(String(rusher), { t, snapX, pile: this.pilePlace(snapX, t, rusher) });
  }
  /** AM-24: he shed or was reset: his next tick in a block starts from no pace. */
  forgetPile(rusher: PlayerId): void {
    this.pileSeen.delete(String(rusher));
  }
  /**
   * AM-24's `v0`: the pace a man in his block is moving at toward the quarterback at `t`, yards a second:
   * `max(0, ((pile_t - pile_{t - tick}) . u) / tick)`, `u` the unit line from his place `from` to the quarterback. 0 with no
   * pile recorded for him a tick ago (the snap, his first tick in a block, after a shed or a reset), with a pile at another
   * snap x (a new pile), and for a man on the quarterback (no line).
   */
  paceToward(rusher: PlayerId, snapX: number, t: number, tickStepSeconds: number, from: Place): number {
    const last = this.pileSeen.get(String(rusher));
    if (last === undefined || last.snapX !== snapX || Math.abs(t - last.t - tickStepSeconds) > 1e-9) return 0;
    const q = this.qbAt(t);
    const dx = q.x - from.x;
    const dy = q.y - from.y;
    const d = Math.hypot(dx, dy);
    if (d === 0) return 0;
    const pile = this.pilePlace(snapX, t, rusher);
    return Math.max(0, ((pile.x - last.pile.x) * dx + (pile.y - last.pile.y) * dy) / d / tickStepSeconds);
  }

  /** The yards a bull rush has driven each man's pile back, by rusher (D4). */
  private readonly driven = new Map<string, number>();
  /** D4: this tick's push, added to his pile for the next frame; it never subtracts. */
  addPush(rusher: PlayerId, yards: number): void {
    if (yards <= 0) return;
    this.driven.set(String(rusher), (this.driven.get(String(rusher)) ?? 0) + yards);
  }
  /** The yards his pile has been driven back so far. */
  drivenOf(rusher: PlayerId): number {
    return this.driven.get(String(rusher)) ?? 0;
  }

  private engagedNow: readonly EngagedMan[] = [];
  /** The men still in their blocks as of the last tick's list (rebuilt each tick; `felt` false until pressure by distance). */
  get engaged(): readonly EngagedMan[] {
    return this.engagedNow;
  }
  setEngaged(men: readonly EngagedMan[]): void {
    this.engagedNow = men;
  }

  /** Marks a runner whose approach is ARC: a step up sends him round, adding the overrun to his path. */
  markArc(rusher: PlayerId): void {
    const r = this.runners.get(String(rusher));
    if (r !== undefined) r.arc = true;
  }

  /** Drops a man from the book (he is a pile again, or his threat is gone for good). */
  release(rusher: PlayerId): void {
    this.runners.delete(String(rusher));
  }

  /** The current solution for a runner. */
  solve(rusher: PlayerId): Solved {
    const r = this.runners.get(String(rusher));
    if (r === undefined) throw new PlacesError(`${String(rusher)} is no runner of the book`);
    return this.solveRunner(r);
  }

  /**
   * A hold: his start moves later by `seconds` and he is solved again. `fallback` is the ETA to use when the
   * solution would not be after `now` (a man brought forward by contact and shed again): the old rule, the
   * published ETA plus the seconds. A pinned man holds from his pin.
   */
  hold(rusher: PlayerId, seconds: number, now: number, previousEta: number): Solved {
    const r = this.runners.get(String(rusher));
    if (r === undefined) throw new PlacesError(`${String(rusher)} is no runner of the book`);
    if (r.pinned !== undefined) r.pinned.holdSeconds += seconds;
    else r.holdSeconds += seconds;
    const solved = this.solveRunner(r);
    if (solved.etaTick > now) return solved;
    return { ...solved, etaTick: roundFreeRunEta(previousEta + seconds) };
  }

  /** Contact brought him to the quarterback at `seconds`: he is on him from now, whatever the quarterback does. */
  pinArrival(rusher: PlayerId, seconds: number): void {
    const r = this.runners.get(String(rusher));
    if (r !== undefined) r.pinned = { eta: seconds, holdSeconds: 0 };
  }

  /** The distance he must cover at `t`, yards. */
  private requiredAt(r: Runner, t: number): number {
    const { spec } = r;
    const q = this.qbAt(t);
    const straight = Math.hypot(q.x - spec.from.x, q.y - spec.from.y) - spec.reachYards;
    let extra = 0;
    if (r.arc) {
      for (const m of this.moves) extra += m.arcYards * clamp((t - m.at) / this.qbTunables.moveSeconds, 0, 1);
    }
    return Math.max(0, spec.bend * straight - (spec.headStartYards ?? 0)) + spec.crossYards + extra;
  }

  private solveRunner(r: Runner): Solved {
    if (r.pinned !== undefined) {
      const eta = roundFreeRunEta(r.pinned.eta + r.pinned.holdSeconds);
      return { etaTick: eta, distanceYards: r.lastDistance, closingSpeed: r.lastDistance === 0 || eta <= 0 ? 0 : r.lastDistance / eta };
    }
    const { spec } = r;
    const c = this.args.freeRun;
    const t0 = spec.startSeconds + r.holdSeconds;
    const gap = (t: number): number => distanceAfter(c, t - t0, spec.ratings, spec.v0) - this.requiredAt(r, t);
    const step = this.args.places.run.scanSeconds;
    const horizon = this.args.maxTick + 1;
    let arrival: number | undefined;
    if (gap(t0) >= 0) {
      arrival = t0;
    } else {
      let lo = t0;
      for (let k = 1; ; k++) {
        const hi = t0 + k * step;
        if (hi > horizon + step) break;
        if (gap(hi) >= 0) {
          let a = lo;
          let b = hi;
          for (let i = 0; i < 60; i++) {
            const mid = (a + b) / 2;
            if (gap(mid) >= 0) b = mid;
            else a = mid;
          }
          arrival = b;
          break;
        }
        lo = hi;
      }
    }
    if (arrival !== undefined && spec.minEta !== undefined && arrival < spec.minEta) arrival = spec.minEta;
    if (arrival === undefined) {
      // Beyond the play's clock: an ETA the time retirement retires (never inside the play).
      r.lastDistance = this.requiredAt(r, horizon);
      return { etaTick: roundFreeRunEta(horizon + 1), distanceYards: r.lastDistance, closingSpeed: 0 };
    }
    const etaTick = roundFreeRunEta(arrival);
    if (spec.fromPile === true) {
      // P27 item 2: his straight-line run from his pile's place to where the quarterback is when he reaches him, over
      // that run's time (the tick he won on to the tenth he arrives at), yards a second.
      const q = this.qbAt(arrival);
      const run = Math.hypot(q.x - spec.from.x, q.y - spec.from.y);
      r.lastDistance = run;
      const seconds = etaTick - spec.startSeconds;
      return { etaTick, distanceYards: run, closingSpeed: run === 0 || seconds <= 0 ? 0 : run / seconds };
    }
    const distanceYards = this.requiredAt(r, arrival);
    r.lastDistance = distanceYards;
    return { etaTick, distanceYards, closingSpeed: distanceYards === 0 || arrival <= 0 ? 0 : distanceYards / arrival };
  }

  /** A runner's place at `t`: his spot until he starts, then along his path, then the quarterback's. */
  runnerPlaceAt(rusher: PlayerId, t: number): Place {
    const r = this.runners.get(String(rusher));
    if (r === undefined) throw new PlacesError(`${String(rusher)} is no runner of the book`);
    const { spec } = r;
    const q = this.qbAt(t);
    const t0 = spec.startSeconds + r.holdSeconds;
    const covered = t <= t0 ? 0 : distanceAfter(this.args.freeRun, t - t0, spec.ratings, spec.v0);
    if (covered <= 0) return spec.spot;
    if (covered >= this.requiredAt(r, t)) return q;
    let origin = spec.from;
    let along = covered;
    if (spec.crossYards > 0) {
      if (covered <= spec.crossYards) {
        const f = covered / spec.crossYards;
        return { x: spec.spot.x + (spec.from.x - spec.spot.x) * f, y: spec.spot.y + (spec.from.y - spec.spot.y) * f };
      }
      along = covered - spec.crossYards;
      origin = spec.from;
    }
    const dx = q.x - origin.x;
    const dy = q.y - origin.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) return q;
    const reach = Math.min(length, along / spec.bend);
    return { x: origin.x + (dx / length) * reach, y: origin.y + (dy / length) * reach };
  }
}

/** A man still in his block, as the tick's list holds him (never a threat: he is never sacked or published). */
export interface EngagedMan {
  readonly rusher: PlayerId;
  readonly alignment: "EDGE" | "INTERIOR";
  /** His card side (`undefined` where the card states none). */
  readonly side: "LEFT" | "RIGHT" | undefined;
  /** His place this tick: beyond his blocker's pile (`PlacesBook.rusherPlace`), never the pile itself. */
  readonly place: Place;
  /** The straight line from his place to the quarterback's place, yards (his blocker's pile's plus the offset). */
  readonly distanceYards: number;
  /** Whether the quarterback has felt him (a felt look registered him): false until pressure by distance. */
  readonly felt: boolean;
  /**
   * D3a (pressure by distance only): the seconds he is felt at, solved against the moving quarterback and rounded to the
   * tenth (`PlacesBook.feltSeconds`); absent without that leaf.
   */
  readonly feltSeconds?: number;
}

/** One engaged man's entry for a tick: his `place` (beyond his blocker's pile) against the quarterback's `qb` (`feltSeconds` under pressure by distance). */
export function engagedManOf(a: {
  rusher: PlayerId;
  alignment: "EDGE" | "INTERIOR";
  side: "LEFT" | "RIGHT" | undefined;
  place: Place;
  qb: Place;
  feltSeconds?: number;
}): EngagedMan {
  return {
    rusher: a.rusher,
    alignment: a.alignment,
    side: a.side,
    place: a.place,
    distanceYards: Math.hypot(a.place.x - a.qb.x, a.place.y - a.qb.y),
    felt: false,
    ...(a.feltSeconds === undefined ? {} : { feltSeconds: a.feltSeconds }),
  };
}

/** The rounding every number on a frame carries: a tenth, so a stream hashes byte-stable. */
export function tenth(x: number): number {
  return Number(x.toFixed(1));
}

/**
 * One rusher on a frame (P27's `PocketPlace`): an ENGAGED rusher's x and y are his own place (`PlacesBook.rusherPlace`,
 * beyond his blocker's pile), never the pile's. `feltSeconds` and `felt` are both there or both absent, and there only
 * under pressure by distance (P28b).
 */
export interface FramePlace {
  readonly rusher: PlayerId;
  readonly state: "ENGAGED" | "FREE" | "ARRIVED";
  readonly x: number;
  readonly y: number;
  readonly distanceYards: number;
  readonly feltSeconds?: number;
  readonly felt?: boolean;
}

/** The data of one `POCKET_PLACES` frame (P27's payload shape); `passPlay` writes it through `PlayEventLog.pocketPlaces` (a cast until contracts carries the event). */
export interface PlacesFrame {
  readonly seconds: number;
  readonly qb: Place;
  readonly rushers: readonly FramePlace[];
}

/**
 * Builds one frame's data as P27's final text has it: the quarterback's place and each rusher's, in the order given
 * (card order), `state` ENGAGED, FREE or ARRIVED, every number rounded once to the tenth at the write from the
 * unrounded places (`distanceYards` is the straight line between the unrounded places, never recomputed from the
 * rounded x and y). `felt` (the seconds he is felt at, and whether a look has registered him) is passed only under
 * pressure by distance, and then both fields are written or neither. Pure. The play writes the event from it
 * (`passPlay.ts`'s `writePlacesFrame`).
 */
export function buildFrame(
  seconds: number,
  qb: Place,
  rushers: readonly { rusher: PlayerId; state: FramePlace["state"]; place: Place; felt?: { readonly seconds: number; readonly registered: boolean } }[],
): PlacesFrame {
  return {
    seconds: tenth(seconds),
    qb: { x: tenth(qb.x), y: tenth(qb.y) },
    rushers: rushers.map((r) => ({
      rusher: r.rusher,
      state: r.state,
      x: tenth(r.place.x),
      y: tenth(r.place.y),
      distanceYards: tenth(Math.hypot(r.place.x - qb.x, r.place.y - qb.y)),
      ...(r.felt === undefined ? {} : { feltSeconds: tenth(r.felt.seconds), felt: r.felt.registered }),
    })),
  };
}
