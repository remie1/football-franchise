/**
 * ADR-089 AM-23: THE DISTANCE READERS (the spec's section 5; `rule.readers` of AM-23). Every reading here comes from the
 * typed stream alone (Iron Rule 3): the `POCKET_PLACES` frames (P27), the `pocket_sense` looks (P28a, P28b), the throw,
 * the throwaway, `QB_HIT`, `QB_DECISION` and `RUSH_THREAT`. No side channel and no die. A reader never rebuilds a fact the stream
 * states (a frame's `distanceYards` is read as written).
 *
 * What is read, per dropback of a play whose rules carry the places (a play with no frame is counted and left out of the rest):
 *
 *  - **The pressure moment** (CHOSEN, AM-23 `readers.pressureMoment`): the first frame, at or before the ball is out, on which any
 *    rusher's `feltSeconds` is 0.5 or less, whether or not the quarterback has registered him (physical, like PFF's charting). The man
 *    is the one with the least `feltSeconds` on that frame (a tie to the card's first). His `distanceYards` and state are kept.
 *  - **Ball out**: the throw's `releaseSeconds` (its tick where it has none), the throwaway's tick, or the sack's `QB_HIT.contactSeconds`.
 *  - **F1's metric** (`f1`): from the pressure moment to the ball out, by the cone's term on the pressuring man's last look at or before
 *    the moment (a `pocket_sense` CHECK naming him, the modifier "cone (look)"): the full term OUTSIDE, half of it MIDDLE (kept apart),
 *    none INSIDE; "full" is the most any look of that quarterback carried over the whole play of the arm (`fullOf`, decided at the end).
 *  - **QB depth by time** against the MEASURED tables, on the dropbacks on which he made no move before the frame (a check that the
 *    frames read back what the engine plays); under center when his depth at the snap is `underCenterMaxSnapDepth` or less.
 *  - **QB moves** (CHOSEN, AM-23 `readers.moves`): a frame on which he is SET (his place the same as the last frame's, to 0.05 yd) with
 *    an ENGAGED rusher within 2.0 yd of him is "a blocked man in his lap"; what he did by the next frame is ball out (the ball went at
 *    or before it), or stay, step up (0.5 yd or more toward the line), give ground (0.5 yd or more back) or slide (0.5 yd or more across).
 *    The same frames are counted by the nearest free man's distance (P(move by the next frame)), and by the nearest engaged man's.
 *  - **PUSH arrivals and giving ground**: the first publication of a `RUSH_THREAT` of approach PUSH, and each `QB_DECISION` GIVE_GROUND.
 *  - **Must act at 0.5 s**: on the frame at 0.5 s, whether any rusher is felt within 0.5 s, under center and in the gun.
 *  - **The cone's share of looks**: every `pocket_sense` CHECK, those carrying the term, full and half apart.
 *  - **The re-read stream** (`stream`, the generated league only): per dropback the release and, per status tick, the published status,
 *    the nearest live threat's time to arrive (`readS2Play`) and the nearest felt man's `feltSeconds`, which `rebuildStatus` takes to
 *    another felt horizon (F2).
 */
import type { MatchEventEnvelope, PocketPlacesPayload } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { readS2Play } from "./s2Stream.js";
import { playsOf, readDropback, type Dropback } from "./throwClass.js";

const median = (xs: readonly number[]): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};
const quantile = (xs: readonly number[], q: number): number | null => {
  if (xs.length === 0) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(q * (s.length - 1) + 0.5)))]!;
};
export { median, quantile };

/** The status codes the re-read stream keeps. */
export const STATUS_CODE = Object.freeze({ CLEAN: 0, PRESSURE: 1, COLLAPSING: 2, IMMEDIATE: 3 } as const);
export const STATUS_NAMES = Object.freeze(["CLEAN", "PRESSURE", "COLLAPSING", "IMMEDIATE"] as const);

/** The depth tables' times (seconds): 0.0 to 2.5 s by 0.5, six values. */
export const DEPTH_TIMES = Object.freeze([0, 0.5, 1.0, 1.5, 2.0, 2.5] as const);
/** Distance bins of the free-man and blocked-man move rows (yards): 2-3, 3-4, 4-5, 5-6, 6-8. */
export const MOVE_DISTANCE_BINS = Object.freeze([[2, 3], [3, 4], [4, 5], [5, 6], [6, 8]] as const);
/** CHOSEN, AM-23 `readers.moves`: set means no more than this many yards from the last frame; a move is this many or more. */
export const SET_YARDS = 0.05;
export const MOVE_YARDS = 0.5;
/** CHOSEN, AM-23 `readers.moves`: an engaged rusher this close to a set quarterback is a blocked man in his lap. */
export const LAP_YARDS = 2.0;
/** The pressure moment's horizon (seconds): a rusher felt this soon is pressure. */
export const PRESSURE_MOMENT_SECONDS = 0.5;

export type MoveKind = "BALL_OUT" | "STAY" | "STEP_UP" | "GIVE_GROUND" | "SLIDE";
export const MOVE_KINDS: readonly MoveKind[] = Object.freeze(["BALL_OUT", "STAY", "STEP_UP", "GIVE_GROUND", "SLIDE"]);

/** One dropback's F1 row: the cone's size on the pressuring man's last look, and the seconds from the pressure moment to the ball out. */
export interface F1Row {
  readonly qb: string;
  /** The cone's term on his last look at or before the moment, as a positive number; 0 when none; `null` when he had no look. */
  readonly cone: number | null;
  readonly dt: number;
}

/** One status tick of the re-read stream: `[tick, published code, minTta | null, minFelt | null]`. */
export type StreamTick = readonly [number, number, number | null, number | null];
export interface StreamDropback {
  /** The release (a throw's seconds, a throwaway's tick) or `null` (no attempt). */
  readonly r: number | null;
  readonly s: readonly StreamTick[];
}

export interface MoveCell {
  n: number;
  moved: number;
}

/** One league's distance folds. Plain data. */
export interface DistanceFold {
  games: number;
  dropbacks: number;
  /** Dropbacks of a play that wrote a frame. */
  withFrames: number;
  /** Dropbacks with a pressure moment. */
  pressured: number;
  pressuredHitOrSack: number;
  sacks: number;
  /** A pressured dropback's pressuring man: engaged, free or arrived at the moment. */
  momentState: { ENGAGED: number; FREE: number; ARRIVED: number };
  momentDistanceEngaged: number[];
  momentDistanceFree: number[];
  /** The moment's tick, per pressured dropback. */
  momentTime: number[];
  /** Seconds of each pass attempt's release (a throw's, a throwaway's). */
  releases: number[];
  /** [underCenter|gun][time index] -> depth values (yards, to the tenth), on dropbacks with no move before the frame. */
  depth: { underCenter: number[][]; gun: number[][] };
  /** Dropbacks of each kind. */
  kinds: { underCenter: number; gun: number };
  lap: { n: number } & Record<MoveKind, number>;
  freeMoves: MoveCell[];
  blockedMoves: MoveCell[];
  pushArrivals: number;
  giveGround: number;
  /** [underCenter|gun]: dropbacks, and those with a rusher felt within 0.5 s on the 0.5 s frame. */
  mustAct05: { underCenter: { n: number; felt: number }; gun: { n: number; felt: number } };
  looks: number;
  looksWithCone: number;
  looksByLabel: Record<string, { n: number; cone: number }>;
  /** The most any look of each quarterback carried: his full term. */
  fullOf: Record<string, number>;
  f1: F1Row[];
  /** The generated league's re-read stream. */
  stream: StreamDropback[];
}

export function emptyDistanceFold(withStream: boolean): DistanceFold {
  void withStream;
  return {
    games: 0,
    dropbacks: 0,
    withFrames: 0,
    pressured: 0,
    pressuredHitOrSack: 0,
    sacks: 0,
    momentState: { ENGAGED: 0, FREE: 0, ARRIVED: 0 },
    momentDistanceEngaged: [],
    momentDistanceFree: [],
    momentTime: [],
    releases: [],
    depth: { underCenter: DEPTH_TIMES.map(() => []), gun: DEPTH_TIMES.map(() => []) },
    kinds: { underCenter: 0, gun: 0 },
    lap: { n: 0, BALL_OUT: 0, STAY: 0, STEP_UP: 0, GIVE_GROUND: 0, SLIDE: 0 },
    freeMoves: MOVE_DISTANCE_BINS.map(() => ({ n: 0, moved: 0 })),
    blockedMoves: MOVE_DISTANCE_BINS.map(() => ({ n: 0, moved: 0 })),
    pushArrivals: 0,
    giveGround: 0,
    mustAct05: { underCenter: { n: 0, felt: 0 }, gun: { n: 0, felt: 0 } },
    looks: 0,
    looksWithCone: 0,
    looksByLabel: {},
    fullOf: {},
    f1: [],
    stream: [],
  };
}

type Frame = PocketPlacesPayload;

const binOf = (d: number): number => MOVE_DISTANCE_BINS.findIndex(([lo, hi]) => d >= lo && d < hi);

/** The label of a look's roll (`.../sight/t<tick>/<rusher>:<label>`): sense, felt or return. */
function labelOf(rngLabel: string): string {
  const i = rngLabel.lastIndexOf(":");
  return i < 0 ? "?" : rngLabel.slice(i + 1);
}

interface Look {
  readonly tick: number;
  readonly rusher: string;
  readonly qb: string;
  readonly cone: number;
  readonly label: string;
}

/** One game's events into the fold. */
export function foldDistanceGame(fold: DistanceFold, events: readonly MatchEventEnvelope[], tunables: Tunables, withStream: boolean): void {
  fold.games += 1;
  const places = tunables.pocket.places;
  const underCenterMax = places?.qb.underCenterMaxSnapDepth ?? 2.0;
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    fold.dropbacks += 1;
    foldDropback(fold, slice.events, d, tunables, underCenterMax, withStream, slice.playId);
  }
}

function foldDropback(fold: DistanceFold, evs: readonly MatchEventEnvelope[], d: Dropback, tunables: Tunables, underCenterMax: number, withStream: boolean, playId: string): void {
  const frames: Frame[] = [];
  const looks: Look[] = [];
  const pushSeen = new Set<string>();
  const moveTicks: number[] = [];
  let tick = 0;
  let release: number | undefined;
  let throwawayTick: number | undefined;
  let sackAt: number | undefined;
  let hit = false;
  for (const { event } of evs) {
    switch (event.type) {
      case "TICK":
        tick = event.payload.tick;
        break;
      case "POCKET_PLACES":
        frames.push(event.payload);
        break;
      case "CHECK": {
        const c = event.payload;
        if (c.checkKind !== "pocket_sense") break;
        const roll = (c as { readonly roll?: { readonly rngLabel: string; readonly modifiers: readonly { readonly source: string; readonly value: number }[] } }).roll;
        if (roll === undefined) break;
        const cone = roll.modifiers.find((m) => m.source === "cone (look)");
        const actors = (c as { readonly actors: readonly unknown[] }).actors.map(String);
        looks.push({ tick, rusher: actors[1] ?? "", qb: actors[0] ?? "", cone: cone === undefined ? 0 : Math.abs(cone.value), label: labelOf(roll.rngLabel) });
        break;
      }
      case "THROW":
        release = event.payload.releaseSeconds ?? tick;
        break;
      case "THROWAWAY":
        throwawayTick = tick;
        break;
      case "QB_HIT":
        hit = true;
        if (event.payload.phase === "SACK") sackAt = event.payload.contactSeconds;
        break;
      case "QB_DECISION":
        if (event.payload.choice === "GIVE_GROUND") fold.giveGround += 1;
        if (event.payload.choice === "STEP_UP" || event.payload.choice === "GIVE_GROUND" || event.payload.choice === "SLIDE_POCKET" || event.payload.choice === "SIDESTEP") moveTicks.push(tick);
        break;
      case "RUSH_THREAT":
        if (event.payload.approach === "PUSH" && !pushSeen.has(String(event.payload.rusher))) {
          pushSeen.add(String(event.payload.rusher));
          fold.pushArrivals += 1;
        }
        break;
      default:
        break;
    }
  }
  const qb = d.start.quarterback;
  const out = release ?? throwawayTick ?? sackAt;
  const attempt = release ?? throwawayTick;
  if (attempt !== undefined) fold.releases.push(attempt);
  if (sackAt !== undefined || d.sacked) fold.sacks += 1;
  for (const l of looks) {
    fold.looks += 1;
    if (l.cone > 0) fold.looksWithCone += 1;
    const cell = (fold.looksByLabel[l.label] ??= { n: 0, cone: 0 });
    cell.n += 1;
    if (l.cone > 0) cell.cone += 1;
    if (l.cone > (fold.fullOf[l.qb] ?? 0)) fold.fullOf[l.qb] = l.cone;
  }
  if (frames.length === 0) return;
  fold.withFrames += 1;
  const first = frames[0]!;
  const underCenter = -first.qb.y <= underCenterMax;
  const kind = underCenter ? "underCenter" : "gun";
  fold.kinds[kind] += 1;
  // The depth tables: his depth at each frame time, on a dropback with no move before it.
  for (const f of frames) {
    const i = DEPTH_TIMES.findIndex((t) => Math.abs(t - f.seconds) < 1e-9);
    if (i < 0) continue;
    if (moveTicks.some((t) => t <= f.seconds + 1e-9)) continue;
    fold.depth[kind][i]!.push(-f.qb.y);
  }
  // Must act at 0.5 s.
  const at05 = frames.find((f) => Math.abs(f.seconds - 0.5) < 1e-9);
  if (at05 !== undefined) {
    fold.mustAct05[kind].n += 1;
    if (at05.rushers.some((r) => r.feltSeconds !== undefined && r.feltSeconds <= PRESSURE_MOMENT_SECONDS)) fold.mustAct05[kind].felt += 1;
  }
  // The pressure moment.
  let momentTick: number | undefined;
  let momentRusher: string | undefined;
  for (const f of frames) {
    if (out !== undefined && f.seconds > out + 1e-9) break;
    let best: (typeof f.rushers)[number] | undefined;
    for (const r of f.rushers) {
      if (r.feltSeconds === undefined || r.feltSeconds > PRESSURE_MOMENT_SECONDS) continue;
      if (best === undefined || r.feltSeconds < (best.feltSeconds as number)) best = r;
    }
    if (best !== undefined) {
      momentTick = f.seconds;
      momentRusher = String(best.rusher);
      fold.pressured += 1;
      fold.momentState[best.state] += 1;
      (best.state === "FREE" ? fold.momentDistanceFree : fold.momentDistanceEngaged).push(best.distanceYards);
      fold.momentTime.push(f.seconds);
      if (hit || sackAt !== undefined || d.sacked) fold.pressuredHitOrSack += 1;
      break;
    }
  }
  if (momentTick !== undefined && momentRusher !== undefined && out !== undefined) {
    const mine = looks.filter((l) => l.rusher === momentRusher && l.tick <= momentTick! + 1e-9);
    const last = mine.length === 0 ? undefined : mine[mine.length - 1];
    fold.f1.push({ qb, cone: last === undefined ? null : last.cone, dt: Number((out - momentTick).toFixed(3)) });
  }
  // The moves: set frames with a blocked man in the lap, and by distance.
  for (let k = 1; k + 1 < frames.length; k += 1) {
    const prev = frames[k - 1]!;
    const f = frames[k]!;
    const next = frames[k + 1]!;
    const set = Math.abs(f.qb.x - prev.qb.x) <= SET_YARDS && Math.abs(f.qb.y - prev.qb.y) <= SET_YARDS;
    if (!set) continue;
    const ballOut = out !== undefined && out <= next.seconds + 1e-9;
    const dx = next.qb.x - f.qb.x;
    const dy = next.qb.y - f.qb.y;
    const moved = Math.abs(dx) >= MOVE_YARDS || Math.abs(dy) >= MOVE_YARDS;
    const engaged = f.rushers.filter((r) => r.state === "ENGAGED");
    const free = f.rushers.filter((r) => r.state === "FREE");
    const nearestEngaged = engaged.reduce<number | undefined>((m, r) => (m === undefined || r.distanceYards < m ? r.distanceYards : m), undefined);
    const nearestFree = free.reduce<number | undefined>((m, r) => (m === undefined || r.distanceYards < m ? r.distanceYards : m), undefined);
    if (nearestEngaged !== undefined && nearestEngaged <= LAP_YARDS) {
      fold.lap.n += 1;
      const kindOfMove: MoveKind = ballOut ? "BALL_OUT" : !moved ? "STAY" : Math.abs(dx) >= MOVE_YARDS && Math.abs(dx) >= Math.abs(dy) ? "SLIDE" : dy > 0 ? "STEP_UP" : "GIVE_GROUND";
      fold.lap[kindOfMove] += 1;
    }
    if (ballOut) continue;
    if (nearestFree !== undefined) {
      const b = binOf(nearestFree);
      if (b >= 0) {
        fold.freeMoves[b]!.n += 1;
        if (moved) fold.freeMoves[b]!.moved += 1;
      }
    }
    if (nearestEngaged !== undefined) {
      const b = binOf(nearestEngaged);
      if (b >= 0) {
        fold.blockedMoves[b]!.n += 1;
        if (moved) fold.blockedMoves[b]!.moved += 1;
      }
    }
  }
  // The re-read stream.
  if (withStream) {
    const s2 = readS2Play(playId, evs);
    const ticks: StreamTick[] = [];
    if (s2 !== undefined) {
      for (const st of s2.statuses) {
        const frame = frames.find((f) => Math.abs(f.seconds - st.tick) < 1e-9);
        let minFelt: number | null = null;
        if (frame !== undefined) {
          for (const r of frame.rushers) {
            if (r.state === "ENGAGED" && r.felt === true && r.feltSeconds !== undefined && (minFelt === null || r.feltSeconds < minFelt)) minFelt = r.feltSeconds;
          }
        }
        ticks.push([st.tick, STATUS_CODE[st.status], st.minTta ?? null, minFelt]);
      }
    }
    fold.stream.push({ r: attempt === undefined ? null : attempt, s: ticks });
  }
}

// --- the status, rebuilt at another felt horizon (F2) ------------------------------------------------------------------

/** `pocketFloorFromArrival`, restated: the rung a nearest time to arrive gives under horizons I, C and P (0 clean, 1 pressure, 2 collapsing, 3 immediate). */
export function floorFromArrival(minTta: number | null, immediate: number, collapsing: number, pressure: number): number {
  if (minTta === null) return 0;
  if (minTta <= immediate) return 3;
  if (minTta <= collapsing) return 2;
  if (minTta <= pressure) return 1;
  return 0;
}

export interface Horizons {
  readonly immediate: number;
  readonly collapsing: number;
  /** The live threats' warning (the bundle's own `arrival.pressureWithinSeconds`; Follows keeps it). */
  readonly pressure: number;
}

export const horizonsOf = (tunables: Tunables): Horizons => ({
  immediate: tunables.arrival.immediateWithinSeconds,
  collapsing: tunables.arrival.collapsingWithinSeconds,
  pressure: tunables.arrival.pressureWithinSeconds,
});

/**
 * The engine's two-horizon rule (`sim/feltStatus.ts`): the worst of the live threats' floor by the bundle's own horizons and the felt men's
 * floor by the felt horizon `feltSeconds`. The counter and the band floor are off under pressure by distance (a won rep whose threat the
 * clock retired keeps one, a few plays in 40,000: left out and counted by the agreement check).
 */
export function rebuildStatus(tick: StreamTick, h: Horizons, feltSeconds: number): number {
  const live = floorFromArrival(tick[2], h.immediate, h.collapsing, h.pressure);
  const felt = floorFromArrival(tick[3], h.immediate, h.collapsing, feltSeconds);
  return Math.max(live, felt);
}

/** How many status ticks a rebuild at `feltSeconds` reproduces of the published ones, and the ticks read. */
export function agreementOf(stream: readonly StreamDropback[], h: Horizons, feltSeconds: number): { readonly agree: number; readonly ticks: number } {
  let agree = 0;
  let ticks = 0;
  for (const p of stream) for (const t of p.s) {
    ticks += 1;
    if (rebuildStatus(t, h, feltSeconds) === t[1]) agree += 1;
  }
  return { agree, ticks };
}

/**
 * The physical count by release bin at `feltSeconds`: a dropback with an attempt is pressured when any rebuilt status is above CLEAN
 * (the first pass's physical curve: the worst status of the dropback not CLEAN). `binOf` is the release bin's index.
 */
export function physicalCurveAt(stream: readonly StreamDropback[], h: Horizons, feltSeconds: number, binOf: (release: number) => number, bins: number): { readonly events: number; readonly attempts: number }[] {
  const out = Array.from({ length: bins }, () => ({ events: 0, attempts: 0 }));
  for (const p of stream) {
    if (p.r === null) continue;
    const i = binOf(p.r);
    if (i < 0 || i >= bins) continue;
    out[i]!.attempts += 1;
    if (p.s.some((t) => rebuildStatus(t, h, feltSeconds) > 0)) out[i]!.events += 1;
  }
  return out;
}

// --- F1's metric -------------------------------------------------------------------------------------------------------

export interface F1Result {
  /** The rows kept apart by class. */
  readonly outside: { readonly n: number; readonly mean: number | null; readonly median: number | null; readonly sd: number | null };
  readonly inside: { readonly n: number; readonly mean: number | null; readonly median: number | null; readonly sd: number | null };
  readonly middle: { readonly n: number; readonly mean: number | null; readonly median: number | null };
  /** Pressuring men with no look at or before the moment: counted, left out of the fit. */
  readonly noLook: number;
  /** OUTSIDE mean minus INSIDE mean, seconds; null when either class is empty. */
  readonly delta: number | null;
  /** Its standard error. */
  readonly se: number | null;
}

const meanOf = (xs: readonly number[]): number | null => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);
const sdOf = (xs: readonly number[]): number | null => {
  if (xs.length < 2) return null;
  const m = meanOf(xs)!;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1));
};

/** F1's metric from a fold's rows: the class of a row by its cone term against its quarterback's full term (`fullOf`). */
export function f1Of(fold: Pick<DistanceFold, "f1" | "fullOf">): F1Result {
  const outside: number[] = [];
  const inside: number[] = [];
  const middle: number[] = [];
  let noLook = 0;
  for (const r of fold.f1) {
    if (r.cone === null) {
      noLook += 1;
      continue;
    }
    const full = fold.fullOf[r.qb] ?? 0;
    if (r.cone === 0) inside.push(r.dt);
    else if (r.cone >= full) outside.push(r.dt);
    else middle.push(r.dt);
  }
  const mo = meanOf(outside);
  const mi = meanOf(inside);
  const so = sdOf(outside);
  const si = sdOf(inside);
  const se = so === null || si === null ? null : Math.sqrt((so * so) / outside.length + (si * si) / inside.length);
  return {
    outside: { n: outside.length, mean: mo, median: median(outside), sd: so },
    inside: { n: inside.length, mean: mi, median: median(inside), sd: si },
    middle: { n: middle.length, mean: meanOf(middle), median: median(middle) },
    noLook,
    delta: mo === null || mi === null ? null : mo - mi,
    se,
  };
}
