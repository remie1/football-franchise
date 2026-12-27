/**
 * From paths to bodies. The staging says where a man is 60 times a second, which way he faces and what he is doing;
 * this smooths his path, gives him steps that fit the ground he covers, keeps a foot where it was put, and lets no
 * joint jump. It knows nothing about the play.
 */
import { DEG, between, blur, clamp, ease, fraction, lerp, wrap } from "./math.js";
import { toward, type Played } from "./acts.js";
import {
  ARMS, ARMS_UP, CROSSED, HAND_OFF, HANDS_ON_HIPS, HOLD, HOLDER, J, READY, RIGHT_ARM, SIZE, SPREAD, STAND, STRETCH, SWAT, SWAT_LEFT, TUCKED, mix, steps, stride, type Moves, type Pose,
} from "./pose.js";
import { YARD, carry, type BodyName, type Skeleton, type Side, type Vec } from "./skeleton.js";

/** Moments a second. */
export const HZ = 60;

export type Act =
  /** As he lines up, waiting for the snap. */
  | "stance"
  /** On his way, at whatever speed: from a walk to a sprint. */
  | "run"
  | "stand"
  /** Knees bent, to go either way; `k` is how far he has straightened up from the lowest, 0 to 1. */
  | "ready"
  /** Going backward or sideways with his eyes on the ball; `k` as for "ready". */
  | "back"
  /** On his way into another man, bent over; `k` as for "engage". */
  | "charge"
  /** A pass blocker waiting for his man. */
  | "set"
  /** Hands on another man, legs driving; `k` is how far he bends into him, 0 upright to 1 as low as he goes. */
  | "engage"
  /** The passer with the ball; `k` goes 0 to 4 through a throw: drawn back, let go, followed through, upright. */
  | "pass"
  /** Holds the ball out to a runner; `k` is how far. */
  | "hand"
  /** Into a tackle: `k` 0 in his run, 1 as he leaves the ground. */
  | "lunge"
  /** Down on his front, as a tackler: `k` 0 as he leaves the ground, 1 down, 2 at rest. */
  | "fall"
  /** Down on his front with the ball: `k` 0 in his run, 1 down, 2 at rest. */
  | "tumble"
  /** Down on his back: `k` 0 on his feet, 1 down, 2 at rest. */
  | "floored"
  /** Up again; `k` 0 at rest on the grass, 1 on his feet. The two are for a man on his front and on his back. */
  | "rise"
  | "sit up"
  | "cheer"
  /** An official: no catch, no good. His arms cross low in front of him and swing out wide, `k` 0 to 1 the whole of it. */
  | "waves"
  /** A kick: `k` 0 to 1 his last steps to the ball, which he strikes at 1, to 2 his leg up to its highest, to 3 upright again. */
  | "kick"
  | "punt"
  | "hold"
  | "jump";

/** What his arms do on top of that. */
export type Arms = "reach" | "stretch" | "tuck" | "swat" | "swat left" | "up";
/** What of another man he has his hands on: his chest, as blockers do it, or his hips with both arms round them, as a tackler does. */
export type Hold = "chest" | "hips";

/** What the body needs to know of a man. */
export interface Frame {
  /** How he lines up. */
  set: Pose;
  /** Which body he wears, how large he is next to the usual one, and how much heavier (in the body's own measure). */
  body: BodyName;
  size: number;
  girth: number;
  /** A number of his own, so that no two men stand or step alike. */
  own: number;
}

/** What a man does, moment by moment. `u` is yards up the field from the ball, `r` yards to the offense's right. */
export class Track {
  readonly u: Float32Array;
  readonly r: Float32Array;
  /** Which way he faces: 0 up the field, more to the left. */
  readonly turn: Float32Array;
  readonly act: Act[] = [];
  readonly k: Float32Array;
  /** Where he looks, measured as `turn`; not a number when nothing holds his eyes. */
  readonly eyes: Float32Array;
  readonly arms: (Arms | null)[] = [];
  readonly armsOn: Float32Array;
  /** Yards off the grass, on a jump. */
  readonly hop: Float32Array;
  /** The man he has his hands on, by his number in the play's row of men (-1: nobody); what of him; and how much of his arms goes into it. */
  readonly on: Int16Array;
  readonly hold: (Hold | null)[] = [];
  readonly holdOn: Float32Array;

  constructor(readonly length: number) {
    this.on = new Int16Array(length).fill(-1);
    this.holdOn = new Float32Array(length);
    [this.u, this.r, this.turn, this.k, this.eyes, this.armsOn, this.hop] = Array.from({ length: 7 }, () => new Float32Array(length)) as [
      Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array];
  }
}

/** A man for every moment of a play: where he stands on the field, and his pose. */
export interface Figure {
  length: number;
  x: Float32Array;
  y: Float32Array;
  turn: Float32Array;
  lift: Float32Array;
  speed: Float32Array;
  poses: Float32Array;
  size: number;
  /** Yards the top of his head is lower than a standing man's while he goes down, lies and gets up; 0 otherwise. */
  drop: Float32Array;
}

/** How the offense's measure lies on the field. */
export interface Lay {
  x(u: number): number;
  y(r: number): number;
  /** Radians to add to `turn`. */
  about: number;
}

// ---- which feet are on the grass

const STEPPING: ReadonlySet<Act> = new Set<Act>(["engage", "set", "back", "pass", "charge", "hand"]);
/** Acts in which the pose says where his feet are, and nothing holds them. */
const OFF_HIS_FEET: ReadonlySet<Act> = new Set<Act>(["lunge", "fall", "tumble", "floored", "rise", "sit up", "kick", "punt", "jump"]);
/** Of those, the steps made by hand, which begin with the right foot down: they are taken half a stride on, so that a man's feet go on as they were when he starts to run. */
const HAND_MADE: ReadonlySet<Act> = new Set<Act>(["set", "back", "pass", "hand"]);
const PLANTED: ReadonlySet<Act> = new Set<Act>(["stance", "hold"]);
/** Acts that bring his head down, and those among them in which he looks at nothing. */
const GOES_DOWN: ReadonlySet<Act> = new Set<Act>(["lunge", "fall", "tumble", "floored", "rise", "sit up"]);
const lies = (act: Act, k: number): boolean => act === "fall" || act === "tumble" || act === "floored" || ((act === "rise" || act === "sit up") && k < 0.5);
/** The part of a stride that a foot is down, by speed. */
const share = (v: number): number => (v < 1.5 ? 0.6 : v < 4.5 ? lerp(0.6, 0.33, (v - 1.5) / 3) : lerp(0.33, 0.215, clamp((v - 4.5) / 4, 0, 1)));
/** `runs`: his legs run under whatever else he does. */
function planted(act: Act, phase: number, v: number, runs: boolean): [boolean, boolean] {
  if (!runs && (PLANTED.has(act) || (!STEPPING.has(act) && v < 0.2))) return [true, true];
  const f = fraction(phase);
  const half = fraction(phase + 0.5);
  if (runs || !STEPPING.has(act)) return [f < share(v), half < share(v)];
  return HAND_MADE.has(act) ? [half >= 0.5 || half < 0.03, half < 0.53] : [f < 0.55, half < 0.55];
}

// ---- the passer

/** From this speed on his legs run under him; and from here on he is off and running, and all of him but his arms runs. */
const LEGS = 0.8;
const RUNS = 3.5;
/** Faster than this as the throw starts, he throws on the run. */
const ON_THE_RUN = 2.5;
/**
 * His hips while he moves with the ball, `way` being where he goes next to where he faces: how far they turn, and whether
 * his legs go backward (`was`: as they do already, which he does not change at every step). Slowly, he stays open to his
 * right, side-on; running, he turns the way he goes.
 */
function passersHips(way: number, v: number, onRun: boolean, was: boolean): [turn: number, back: boolean] {
  if (onRun || v > RUNS + 0.5) {
    const back = Math.abs(way) > (was ? 90 : 105) * DEG;
    return [clamp(back ? wrap(way - Math.PI) : way, -90 * DEG, 90 * DEG), back];
  }
  const from = wrap(way + 90 * DEG);
  // to his left he goes backward, or he would have to turn his back on the throw
  if (Math.abs(from) > (was ? 120 : 140) * DEG) return [-90 * DEG, true];
  return [-90 * DEG + clamp(from, -45 * DEG, 50 * DEG), false];
}

// ---- hips that go one way, a chest that faces another

/** From small steps under him to a run, by speed: a man who pushes, slides or backs up does not whirl his feet. */
const STEPS = { to: 2.2, runs: 3.6 } as const;
const UNDER_WAY: ReadonlySet<Act> = new Set<Act>(["engage", "charge", "set", "back"]);
const inARun = (act: Act, v: number): number => (UNDER_WAY.has(act) ? ease((v - STEPS.to) / (STEPS.runs - STEPS.to)) : 0);
/** Anybody else's hips: the way he goes, as far as they turn under a chest that stays where it is. */
function anyHips(way: number, was: boolean): [turn: number, back: boolean] {
  const back = Math.abs(way) > (was ? 95 : 115) * DEG;
  return [clamp(back ? wrap(way - Math.PI) : way, -75 * DEG, 75 * DEG), back];
}
/** The most hips turn from one moment to the next. */
const HIPS_TURN = 6 * DEG;
/** Where everybody's hips point next to where he faces, and whether his legs go backward, at every moment of a play. */
function hipsOf({ act, length }: Track, speed: Float32Array, way: Float32Array, onRun: Uint8Array): { turn: Float32Array; back: Uint8Array } {
  const turn = new Float32Array(length);
  const back = new Uint8Array(length);
  let [now, goes] = [0, false];
  for (let i = 0; i < length; i++) {
    const passes = act[i] === "pass";
    if (!passes && !UNDER_WAY.has(act[i]!)) {
      [now, goes] = [0, false];
      continue;
    }
    let to = passes ? -90 * DEG : 0;
    if (speed[i]! > LEGS) [to, goes] = passes ? passersHips(way[i]!, speed[i]!, onRun[i] === 1, goes) : anyHips(way[i]!, goes);
    now += clamp(to - now, -HIPS_TURN, HIPS_TURN);
    turn[i] = now;
    back[i] = goes ? 1 : 0;
  }
  return { turn, back };
}
const LEG_JOINTS: readonly number[] = [J.thighLFlex, J.thighLOut, J.thighLTwist, J.kneeL, J.footL, J.thighRFlex, J.thighROut, J.thighRTwist, J.kneeR, J.footR];
/** As far as shoulders turn against the hips. */
const TWIST = 80 * DEG;
/** His shoulders turned `all` of the way round over hips at `turn`, or as near to it as his back lets him: the rest is in his back. */
function twisted(o: Pose, turn: number, all: number): void {
  o[J.pelvisYaw] = clamp(turn, all - TWIST, all + TWIST);
  o[J.bellyYaw] = o[J.chestYaw] = (all - o[J.pelvisYaw]!) / 2;
}
const trunk = (o: Pose): number => wrap(o[J.pelvisYaw]! + o[J.bellyYaw]! + o[J.chestYaw]!);

/** Into a run under the same trunk, the faster the more: his hips turn to where he goes, and his legs run that way. */
function underWay({ run }: Moves, act: Act, o: Pose, phase: number, v: number, turn: number): Pose {
  const fast = inARun(act, v);
  if (fast <= 0) return o;
  const runs = run(phase, v);
  const legs = Float32Array.from(o);
  for (const j of LEG_JOINTS) legs[j] = runs[j]!;
  legs[J.pelvisPitch] = runs[J.pelvisPitch]!;
  legs[J.pelvisRoll] = runs[J.pelvisRoll]!;
  legs[J.bellyPitch]! += clamp(wrap(o[J.pelvisPitch]! - runs[J.pelvisPitch]!), -0.3, 0.4);
  twisted(legs, turn, trunk(o));
  return toward(o, legs, fast);
}

/** The row of the throw at `k`: held, drawn back, let go, followed through, upright. */
function throwRow({ marks }: Played, k: number): number {
  const rows = [marks.held!, marks.back!, marks.gone!, marks.through!, marks.up!];
  const i = clamp(Math.floor(k), 0, 3);
  return lerp(rows[i]!, rows[i + 1]!, clamp(k - i, 0, 1));
}
function passer(moves: Moves, k: number, phase: number, v: number, turn: number, onRun: boolean): Pose {
  const act = moves.acts.throw;
  const held = act.pose(act.marks.held!);
  let o = k > 0 ? act.pose(throwRow(act, k)) : held;
  const waits = 1 - ease(k * 2);
  if (!onRun && waits > 0) o = toward(o, steps(o, phase + 0.5, 0.35 + clamp(v / 2, 0, 0.9)), waits);
  // how much of him is moving: a man who throws from the pocket has stopped
  const moving = ease((v - LEGS) / 0.6) * (onRun || k <= 0 ? 1 : 1 - ease(k));
  if (moving <= 0) return o;
  const fast = k <= 0 ? ease((v - RUNS) / 1) : 0;
  const run = moves.run(phase, v);
  const legs = Float32Array.from(o);
  for (const j of LEG_JOINTS) legs[j] = run[j]!;
  if (onRun) {
    // hips and legs run on; trunk and arms throw
    legs[J.pelvisPitch] = run[J.pelvisPitch]!;
    legs[J.pelvisRoll] = run[J.pelvisRoll]!;
    legs[J.bellyPitch]! += clamp(wrap(o[J.pelvisPitch]! - run[J.pelvisPitch]!), -0.3, 0.4);
  }
  twisted(legs, turn, trunk(o));
  if (fast > 0) {
    const off = toward(legs, run, fast);
    for (const j of ARMS) off[j] = held[j]!;
    return toward(o, off, moving);
  }
  return toward(o, legs, moving);
}

// ---- what a body does

/**
 * Where a man is in his stride as he comes to a kick from his run, on his right foot with the left one going forward; and where
 * he goes on from: after a punt his right foot comes down, after a kick off the ground he has come down on it, or stands.
 */
const KICKS = { comes: 0.7, punted: 0.4, hopped: 0.55, stood: 0.97 } as const;
/** The row of a kick at `k`: his last steps, struck, his leg at its highest, upright. */
function kickRow({ marks }: Played, k: number): number {
  const rows = [0, marks.struck!, marks.through!, marks.up!];
  const i = clamp(Math.floor(k), 0, 2);
  return lerp(rows[i]!, rows[i + 1]!, clamp(k - i, 0, 1));
}
/** Half of the men do their falls and get up the other way round. */
const otherWay = (own: number): boolean => own % 2 === 1;
/** The row of the hit at which a man who is run into starts. */
const HIT_FROM = 5;
/** Where in an act of going down or getting up a man is, and the row from which the ground he covers counts. */
function downRow(moves: Moves, act: Act, k: number): { take: Played; row: number; from: number } | null {
  if (act === "fall" || act === "tumble" || act === "floored") {
    const take = act === "floored" ? moves.acts.hit : moves.acts.tackle;
    const { down, rises, leaves } = take.marks;
    const first = act === "floored" ? Math.min(HIT_FROM, down!) : leaves!;
    return { take, row: k <= 1 ? lerp(first, down!, clamp(k, 0, 1)) : lerp(down!, rises!, clamp(k - 1, 0, 1)), from: down! };
  }
  if (act === "rise" || act === "sit up") {
    const take = act === "rise" ? moves.acts.tackle : moves.acts.hit;
    const { rises, up } = take.marks;
    return { take, row: lerp(rises!, up!, clamp(k, 0, 1)), from: rises! };
  }
  return null;
}
/** A man who stands about: the real one, forward and back again, each at a place of his own in it. */
function standing({ acts }: Moves, own: number, t: number): Pose {
  const n = acts.stand.length - 1;
  const at = (((t * 30 + own * 13) % (2 * n)) + 2 * n) % (2 * n);
  const o = acts.stand.pose(at <= n ? at : 2 * n - at, otherWay(own));
  if (own % 3 === 0) for (const j of ARMS) o[j] = HANDS_ON_HIPS[j]!;
  return o;
}
function shape(moves: Moves, man: Frame, act: Act, k: number, phase: number, v: number, t: number, starts: number, turn: number, onRun: boolean): Pose {
  const { run } = moves;
  const { own } = man;
  const down = downRow(moves, act, k);
  if (down !== null) {
    const o = down.take.pose(down.row, otherWay(own));
    // the man with the ball goes over from his run into the fall
    return act === "tumble" ? toward(run(phase, Math.max(v, 3)), o, ease(k / 0.35)) : o;
  }
  switch (act) {
    case "stance": return mix(man.set, STAND, 0.1 * (0.5 + 0.5 * Math.sin(t * 1.7 + own)));
    case "stand": return v > 0.4 ? run(phase, v) : standing(moves, own, t);
    case "ready": return v > 0.5 ? toward(run(phase, v), moves.ready, 0.35 * clamp(1.6 - v, 0, 1)) : toward(STAND, moves.ready, 0.7 * (1 - k));
    case "back": return underWay(moves, act, steps(toward(moves.ready, STAND, k), phase + 0.5, clamp(v / 2.4, 0.4, 1.5)), phase, v, turn);
    case "set": return underWay(moves, act, steps(moves.set, phase + 0.5, clamp(v / 2.2, 0.35, 1.1)), phase, v, turn);
    case "charge":
    case "engage": return underWay(moves, act, moves.push(phase, clamp(k, 0, 1)), phase, v, turn);
    case "pass": return passer(moves, k, phase, v, turn, onRun);
    case "hand": return mix(v > 1 ? run(phase, v) : steps(HOLD, phase + 0.5, 0.4), HAND_OFF, ease(k));
    case "lunge": return moves.acts.tackle.pose(clamp(k, 0, 1) * moves.acts.tackle.marks.leaves!, otherWay(own));
    case "cheer": return mix(v > 0.4 ? run(phase, v) : STAND, ARMS_UP, k);
    case "waves": return mix(STAND, mix(CROSSED, SPREAD, 0.5 - 0.5 * Math.cos(k * 6 * Math.PI)), between(k, 0, 1, 0.14));
    case "kick":
    case "punt": return moves.acts[act].pose(kickRow(moves.acts[act], k));
    case "hold": return mix(HOLDER, STAND, ease(k));
    case "jump": return mix(READY, STRETCH, ease(k));
    default: return v < 0.4 ? STAND : run(phase, v, starts);
  }
}
/** What his arms do on top of that, and which joints it takes. */
function onTop(moves: Moves, arms: Arms): readonly [Pose, readonly number[]] {
  switch (arms) {
    case "reach": return [moves.acts.catch.pose(moves.acts.catch.marks.has!), ARMS];
    case "stretch": return [STRETCH, ARMS];
    case "tuck": return [TUCKED, RIGHT_ARM];
    case "swat": return [SWAT, ARMS];
    case "swat left": return [SWAT_LEFT, ARMS];
    case "up": return [ARMS_UP, ARMS];
  }
}

// ---- the ground he covers in an act

/** Yards he walks until what an act moved him by is gone again. */
const GIVEN_BACK = 3;
/**
 * The staging holds him still from the moment he is down until he is up, and from the start of a throw out of the pocket;
 * what the real man covered and turned in that time is added to his place, so that whatever he pushes himself up on stays
 * where it is. Afterwards it goes away with the ground he covers. Returns, for every moment, yards along the field's x and y
 * and radians to his left.
 */
function covered(moves: Moves, man: Frame, track: Track, u: Float32Array, r: Float32Array, facing: Float32Array, onRun: Uint8Array, about: number, scale: number): Float32Array {
  const out = new Float32Array(track.length * 3);
  let within: { take: Played; from: number; heading: number; had: readonly number[] } | null = null;
  let kept: readonly number[] = [0, 0, 0];
  let walked = 0;
  for (let i = 0; i < track.length; i++) {
    const act = track.act[i]!;
    const k = track.k[i]!;
    let now = downRow(moves, act, k);
    // on the way down the staging still moves him
    if (now !== null && (act === "fall" || act === "tumble" || act === "floored") && k < 1) now = null;
    if (act === "pass" && k > 0 && onRun[i] === 0) {
      const take = moves.acts.throw;
      now = { take, row: throwRow(take, k), from: take.marks.held! };
    }
    const before = i > 0 ? [out[i * 3 - 3]!, out[i * 3 - 2]!, out[i * 3 - 1]!] : [0, 0, 0];
    // only the man who goes down is moved the other way round with it; a throw is as it was made
    const other = act !== "pass" && otherWay(man.own);
    if (now !== null) {
      if (within === null || within.take !== now.take) within = { take: now.take, from: now.from, heading: about + facing[i]! - now.take.face(now.from, other), had: before };
      const [right, ahead] = now.take.way(now.row, other);
      const [right0, ahead0] = now.take.way(within.from, other);
      const [dr, da] = [(right - right0) * scale, (ahead - ahead0) * scale];
      const [c, s] = [Math.cos(within.heading), Math.sin(within.heading)];
      out.set([within.had[0]! + s * dr + c * da, within.had[1]! - c * dr + s * da, within.had[2]! + now.take.face(now.row, other) - now.take.face(within.from, other)], i * 3);
      continue;
    }
    if (within !== null) {
      within = null;
      kept = before;
      walked = 0;
    }
    if (i > 0) walked += Math.hypot(u[i]! - u[i - 1]!, r[i]! - r[i - 1]!);
    const left = Math.max(0, 1 - walked / GIVEN_BACK);
    out.set([kept[0]! * left, kept[1]! * left, kept[2]! * left], i * 3);
  }
  return out;
}

/** Where the swing of an arm is cut: straight behind his back. From one pose to another it goes in front of him, never round behind. */
const BEHIND = -100 * DEG;
const SWINGS: readonly number[] = [J.armLFlex, J.armRFlex];
const swing = (a: number): number => wrap(a - BEHIND - Math.PI) + BEHIND + Math.PI;
/** A change of what he does takes this long, in seconds: a joint that has far to go longer than one that hardly moves. */
const CHANGES = { least: 0.22, most: 0.42, far: 1.8 } as const;

/** The most a planted foot turns a thigh out or in from where the pose has it. */
const SPLAY = 30 * DEG;
/** The bodies' own space for sums, so that nothing is made anew for every moment. */
const bones = new Float32Array(14 * 12);

/** Everything a man does in a play, as a body. `from` is the time of the first moment. */
export function embody(man: Frame, track: Track, skeleton: Skeleton, moves: Moves, lay: Lay, from: number): Figure {
  const n = track.length;
  const { act } = track;
  const u = blur(track.u, 3);
  const r = blur(track.r, 3);
  const turn = Float32Array.from(track.turn);
  for (let i = 1; i < n; i++) turn[i] = turn[i - 1]! + wrap(turn[i]! - turn[i - 1]!);
  const facing = blur(turn, 4.5);
  const slope = (row: Float32Array, i: number): number => {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    return ((row[b]! - row[a]!) * HZ) / (b - a);
  };
  const vu = u.map((_, i) => slope(u, i));
  const vr = r.map((_, i) => slope(r, i));
  const speed = blur(vu.map((v, i) => Math.hypot(v, vr[i]!)), 4);
  const pushU = blur(vu.map((_, i) => slope(vu, i)), 6);
  const pushR = blur(vr.map((_, i) => slope(vr, i)), 6);

  // whether a throw is made on the run is settled as it starts
  const onRun = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (act[i] !== "pass" || track.k[i]! <= 0) continue;
    onRun[i] = i > 0 && act[i - 1] === "pass" && track.k[i - 1]! > 0 ? onRun[i - 1]! : speed[i]! > ON_THE_RUN ? 1 : 0;
  }
  /** Where he goes, next to where he faces. */
  const way = vu.map((v, i) => wrap(Math.atan2(-vr[i]!, v) - facing[i]!));
  const hipsAt = hipsOf(track, speed, way, onRun);
  const runsUnder = (i: number): boolean => (act[i] === "pass" ? speed[i]! > LEGS && (track.k[i]! <= 0 || onRun[i] === 1) : inARun(act[i]!, speed[i]!) > 0.5);

  // steps that fit the ground he covers
  const phase = new Float32Array(n);
  let strides = (man.own % 100) / 100;
  for (let i = 0; i < n; i++) {
    const does = act[i]!;
    const v = speed[i]!;
    const did = i > 0 ? act[i - 1]! : does;
    const had = i > 0 ? track.k[i - 1]! : 0;
    // out of a throw his weight is on the left foot, and the right one comes round
    if (did === "pass" && does !== "pass" && had > 2 && onRun[i - 1] === 0) strides = Math.ceil(strides) + 0.1;
    if ((did === "kick" || did === "punt") && does !== did) strides = Math.ceil(strides) + (did === "punt" ? KICKS.punted : had < 2.8 ? KICKS.hopped : KICKS.stood);
    if (does === "kick" && did !== "kick") {
      // his steps to the ball are measured, so that he comes to it on the right foot
      const off = fraction(KICKS.comes - strides + 0.5) - 0.5;
      for (let j = 0; j < i; j++) phase[j]! += off;
      strides += off;
    }
    if (does === "pass" && runsUnder(i)) strides += ((hipsAt.back[i] === 1 ? -1 : 1) * v) / stride(v) / HZ;
    else if (STEPPING.has(does)) {
      const least = v > 0.35 || does === "engage" || does === "charge" ? 1.45 : does === "pass" ? 1 : 0;
      strides += ((hipsAt.back[i] === 1 ? -1 : 1) * lerp(Math.max(v / 1.15, least), v / stride(v), inARun(does, v))) / HZ;
    } else if (!PLANTED.has(does) && v > 0.2) strides += v / stride(v) / HZ;
    phase[i] = strides;
  }

  const size = man.size * (0.985 + (man.own % 7) * 0.005);
  const scale = size / YARD;
  const gained = covered(moves, man, track, u, r, facing, onRun, lay.about, scale);

  // where he looks: his head turns, and from far round his shoulders with it
  const eyes = new Float32Array(n);
  const looks = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const at = track.eyes[i]!;
    if (Number.isNaN(at) || lies(act[i]!, track.k[i]!) || (act[i] === "pass" && track.k[i]! > 0)) eyes[i] = i > 0 ? eyes[i - 1]! * 0.94 : 0;
    else {
      // a man who pushes another keeps his face in front of him
      const most = (act[i] === "engage" || act[i] === "charge" ? 40 : 78) * DEG;
      eyes[i] = clamp(wrap(at - facing[i]! - gained[i * 3 + 2]!), -most, most);
      looks[i] = 1;
    }
  }
  const eye = blur(eyes, 6);
  const look = blur(looks, 7);

  // the pose each moment asks for; a change of what he does starts from where every joint is now
  const poses = new Float32Array(n * SIZE);
  let before: Pose | null = null;
  let left: Pose | null = null;
  let age = 1;
  let takes: number = CHANGES.least;
  for (let i = 0; i < n; i++) {
    const does = act[i]!;
    const [cos, sin] = [Math.cos(facing[i]!), Math.sin(facing[i]!)];
    const gains = pushU[i]! * cos - pushR[i]! * sin;
    const starts = clamp((gains - 1.5) / 3.5, 0, 1) * clamp(speed[i]! / 1.5, 0, 1);
    const k = track.k[i]!;
    const o = Float32Array.from(shape(moves, man, does, k, phase[i]!, speed[i]!, from + i / HZ, starts, hipsAt.turn[i]!, onRun[i] === 1));
    if (!OFF_HIS_FEET.has(does) && does !== "stance" && does !== "pass" && does !== "hold") {
      o[J.pelvisPitch]! += clamp(gains * 0.022 * (1 - 0.7 * starts), -0.2, 0.3);
      o[J.pelvisRoll]! += clamp((pushU[i]! * sin + pushR[i]! * cos) * 0.03, -0.4, 0.4);
    }
    // nobody turns his head while he lies, or before he is halfway up
    const on = lies(does, k) ? 0 : look[i]!;
    if (on > 0.01) {
      const y = clamp(wrap(eye[i]! - wrap(trunk(o)) * 0.8), -80 * DEG, 80 * DEG);
      o[J.headYaw]! += wrap(y - o[J.headYaw]!) * on;
      // the passer's shoulders stay side-on
      if (does !== "pass" && Math.abs(y) > 40 * DEG) o[J.chestYaw]! += Math.sign(y) * Math.min(0.35, (Math.abs(y) - 40 * DEG) * 0.7) * on;
    }
    const arms = track.arms[i];
    if (arms != null) {
      const [pose, joints] = onTop(moves, arms);
      for (const j of joints) o[j]! += wrap(pose[j]! - o[j]!) * track.armsOn[i]!;
    }
    for (const j of SWINGS) o[j] = swing(o[j]!);
    if (before !== null) {
      let jump = 0;
      for (let j = 0; j < SIZE; j++) jump = Math.max(jump, Math.abs(wrap(o[j]! - before[j]!)));
      // the rows of a real act follow each other as he did them, however fast
      const real = downRow(moves, does, k) !== null || does === "lunge" || does === "kick" || does === "punt" || (does === "pass" && k > 0 && track.k[i - 1]! > 0);
      if (does !== act[i - 1] || (jump > 0.42 && !real)) {
        const was = poses.subarray((i - 1) * SIZE, i * SIZE);
        left = new Float32Array(SIZE);
        for (let j = 0; j < SIZE; j++) left[j] = wrap(was[j]! - o[j]!);
        for (const j of SWINGS) left[j] = swing(was[j]!) - o[j]!;
        takes = lerp(CHANGES.least, CHANGES.most, clamp(left.reduce((far, a) => Math.max(far, Math.abs(a)), 0) / CHANGES.far, 0, 1));
        age = 0;
      }
    }
    before = o;
    if (left !== null && age < 1) {
      const x = 1 - age;
      const w = x * x * x * (1 + 3 * age + 6 * age * age);
      for (let j = 0; j < SIZE; j++) poses[i * SIZE + j] = o[j]! + left[j]! * w;
      age += 1 / HZ / takes;
    } else poses.set(o, i * SIZE);
    // no joint jumps a whole turn from one moment to the next: they are smoothed and mixed as plain numbers
    if (i > 0) for (let j = i * SIZE; j < (i + 1) * SIZE; j++) poses[j] = poses[j - SIZE]! + wrap(poses[j]! - poses[j - SIZE]!);
  }
  const smooth = blur(poses, 1.1, SIZE);

  // where the pose puts the feet, and how high it carries the hips; all in the body's own meters
  const x = u.map((v, i) => lay.x(v) + gained[i * 3]!);
  const y = r.map((v, i) => lay.y(v) + gained[i * 3 + 1]!);
  const about = facing.map((a, i) => a + lay.about + gained[i * 3 + 2]!);
  const lift = new Float32Array(n);
  const down = [new Uint8Array(n), new Uint8Array(n)] as const;
  const free = act.map((a, i) => OFF_HIS_FEET.has(a) || (a === "pass" && track.k[i]! > 0 && onRun[i] === 0));
  const sunk = new Float32Array(n);
  const crown = skeleton.jointOf(skeleton.bone.head);
  const flying = new Uint8Array(n);
  const ankle = [new Float32Array(n * 3), new Float32Array(n * 3)] as const;
  /** The balls of his feet, on the field. */
  const sole = [new Float32Array(n * 2), new Float32Array(n * 2)] as const;
  const hips = new Float32Array(n * 12);
  const { bone } = skeleton;
  const feet = [bone.footL, bone.footR] as const;
  for (let i = 0; i < n; i++) {
    skeleton.local(smooth.subarray(i * SIZE, (i + 1) * SIZE), bones);
    hips.set(bones.subarray(0, 12), i * 12);
    lift[i] = skeleton.lowest(bones);
    if (GOES_DOWN.has(act[i]!)) sunk[i] = Math.max(0, crown[2] + 0.3 - (carry(bones, bone.head, crown[0], crown[1], crown[2] + 0.3)[2] + lift[i]!)) * scale;
    const on = free[i] ? [false, false] : planted(act[i]!, phase[i]!, speed[i]!, runsUnder(i));
    flying[i] = !on[0] && !on[1] && !free[i] ? 1 : 0;
    for (const e of [0, 1] as const) {
      down[e][i] = on[e]! ? 1 : 0;
      ankle[e].set(carry(bones, feet[e], ...skeleton.jointOf(feet[e])), i * 3);
      const ball = skeleton.place(carry(bones, feet[e], (e * 2 - 1) * 0.15, 0.1, 0), x[i]!, y[i]!, about[i]!, size, 0);
      sole[e].set([ball[0], ball[1]], i * 2);
    }
  }
  // between two steps of a run nothing touches the grass: he sails, a little
  for (let i = 0; i < n; i++) {
    if (flying[i] === 0) continue;
    let j = i;
    while (j < n && flying[j] === 1) j++;
    const a = lift[Math.max(0, i - 1)]!;
    const b = lift[Math.min(n - 1, j)]!;
    const T = (j - i + 1) / HZ;
    const up = Math.min(0.07, (9.8 * T * T) / 8);
    for (let e = i; e < j; e++) {
      const k = (e - i + 1) / (j - i + 1);
      lift[e] = lerp(a, b, k) + up * 4 * k * (1 - k);
    }
    i = j;
  }

  // a foot that is down stays where it is; in between, the correction glides from one step to the next
  const nudge = [new Float32Array(n * 2), new Float32Array(n * 2)] as const;
  for (const e of [0, 1] as const) {
    const at = sole[e];
    const fix = nudge[e];
    interface Step { from: number; to: number; x: number; y: number }
    const made: Step[] = [];
    for (let i = 0; i < n; i++) {
      if (down[e][i] === 0) continue;
      let j = i;
      while (j + 1 < n && down[e][j + 1] === 1 && Math.hypot(at[(j + 1) * 2]! - at[i * 2]!, at[(j + 1) * 2 + 1]! - at[i * 2 + 1]!) < 0.55) j++;
      let [sx, sy] = [0, 0];
      for (let q = i; q <= j; q++) {
        sx += at[q * 2]!;
        sy += at[q * 2 + 1]!;
      }
      made.push({ from: i, to: j, x: sx / (j - i + 1), y: sy / (j - i + 1) });
      i = j;
    }
    made.forEach((step, q) => {
      for (let i = step.from; i <= step.to; i++) fix.set([step.x - at[i * 2]!, step.y - at[i * 2 + 1]!], i * 2);
      const next = made[q + 1];
      if (next === undefined) return;
      const [ax, ay] = [fix[step.to * 2]!, fix[step.to * 2 + 1]!];
      const [bx, by] = [next.x - at[next.from * 2]!, next.y - at[next.from * 2 + 1]!];
      for (let i = step.to + 1; i < next.from; i++) {
        const k = ease((i - step.to) / (next.from - step.to));
        fix.set([lerp(ax, bx, k), lerp(ay, by, k)], i * 2);
      }
    });
    // where two steps follow each other with nothing between them, the foot is carried over instead of jumping
    for (let i = 1; i < n; i++) {
      const moved = Math.hypot(fix[i * 2]! - fix[i * 2 - 2]! + at[i * 2]! - at[i * 2 - 2]!, fix[i * 2 + 1]! - fix[i * 2 - 1]! + at[i * 2 + 1]! - at[i * 2 - 1]!);
      const over = moved - (speed[i]! * 3.2 + 1.2) / HZ;
      if (over < 0.05) continue;
      const wide = Math.min(9, Math.ceil(over / 0.045));
      const p = Math.max(0, i - 1 - (wide >> 1));
      const q = Math.min(n - 1, i + (wide >> 1));
      const [ax, ay, bx, by] = [at[p * 2]! + fix[p * 2]!, at[p * 2 + 1]! + fix[p * 2 + 1]!, at[q * 2]! + fix[q * 2]!, at[q * 2 + 1]! + fix[q * 2 + 1]!];
      for (let j = p + 1; j < q; j++) {
        const k = ease((j - p) / (q - p));
        fix[j * 2] = lerp(ax, bx, k) - at[j * 2]!;
        fix[j * 2 + 1] = lerp(ay, by, k) - at[j * 2 + 1]!;
        ankle[e][j * 3 + 2]! += (0.05 / scale) * 4 * k * (1 - k);
      }
      i = q;
    }
  }
  const stands = blur(free.map((f) => (f ? 0 : 1)), 5);
  const raised = blur(lift, 1.6);
  const sides: readonly Side[] = ["L", "R"];
  for (let i = 0; i < n; i++) {
    const hold = stands[i]!;
    if (hold >= 0.02) {
      const c = Math.cos(about[i]!) / scale;
      const s = Math.sin(about[i]!) / scale;
      const pose = smooth.subarray(i * SIZE, (i + 1) * SIZE);
      const legs = Float32Array.from(pose);
      for (const j of LEG_JOINTS) legs[j] = wrap(legs[j]!);
      for (const e of [0, 1] as const) {
        let dx = nudge[e][i * 2]! * hold;
        let dy = nudge[e][i * 2 + 1]! * hold;
        const far = Math.hypot(dx, dy);
        if (far > 0.42) [dx, dy] = [(dx * 0.42) / far, (dy * 0.42) / far];
        // the hips are carried a little smoother than the lowest point asks for: the feet take that up too
        const to: Vec = [ankle[e][i * 3]! + s * dx - c * dy, ankle[e][i * 3 + 1]! + c * dx + s * dy, ankle[e][i * 3 + 2]! + lift[i]! - raised[i]!];
        skeleton.plant(legs, hips.subarray(i * 12, (i + 1) * 12), sides[e]!, to);
      }
      // with a knee high up, the spread that would reach the spot swings wildly from moment to moment: it is held to the pose's
      for (const j of [J.thighLOut, J.thighROut]) legs[j] = pose[j]! + clamp(wrap(legs[j]! - pose[j]!), -SPLAY, SPLAY);
      // as he comes to stand on them or leaves them, the legs go over from the pose's to the planted ones
      for (const j of LEG_JOINTS) pose[j]! += wrap(legs[j]! - pose[j]!) * Math.min(1, hold);
    }
    raised[i]! += track.hop[i]! / scale;
  }
  // where a knee comes high the planted legs can flick from one moment to the next: they are evened out a little
  const even = blur(smooth, 0.9, SIZE);
  for (let i = 0; i < n; i++) if (stands[i]! >= 0.02) for (const j of LEG_JOINTS) smooth[i * SIZE + j] = even[i * SIZE + j]!;
  return { length: n, x, y, turn: about, lift: raised, speed, poses: smooth, size, drop: blur(sunk, 6) };
}

/** Where a man is and how he holds himself, between two moments. */
export interface Stance {
  x: number;
  y: number;
  turn: number;
  lift: number;
  speed: number;
  pose: Pose;
}
export function stanceAt(f: Omit<Figure, "drop">, moment: number, pose: Pose = new Float32Array(SIZE)): Stance {
  const at = clamp(moment, 0, f.length - 1);
  const i = Math.floor(at);
  const j = Math.min(f.length - 1, i + 1);
  const k = at - i;
  for (let e = 0; e < SIZE; e++) pose[e] = lerp(f.poses[i * SIZE + e]!, f.poses[j * SIZE + e]!, k);
  return { x: lerp(f.x[i]!, f.x[j]!, k), y: lerp(f.y[i]!, f.y[j]!, k), turn: lerp(f.turn[i]!, f.turn[j]!, k), lift: lerp(f.lift[i]!, f.lift[j]!, k), speed: lerp(f.speed[i]!, f.speed[j]!, k), pose };
}
