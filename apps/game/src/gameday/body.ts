/**
 * From paths to bodies. The staging says where a man is 60 times a second, which way he faces and what he is doing;
 * this smooths his path, gives him steps that fit the ground he covers, keeps a foot where it was put, and lets no
 * joint jump. It knows nothing about the play.
 */
import { DEG, between, blur, clamp, ease, fraction, lerp, wrap } from "./math.js";
import {
  ARMS, ARMS_UP, COCK, CROSSED, DOWN, DRAWN_BACK, ENGAGE, FLAT, FOLLOW, HAND_OFF, HANDS_ON_HIPS, HOLD, HOLDER, J, KICKED, KNEEL, PASS_SET, PUNTER, REACH, READY, RELEASE,
  RIGHT_ARM, SIZE, SPREAD, STAND, STRETCH, SWAT, TUCKED, WRAP, mirror, mix, steps, stride, type Moves, type Pose,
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
  | "ready"
  /** Going backward or sideways with his eyes on the ball. */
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
  /** The kick: `k` 0 to 1 the leg drawn back, to 2 swung through, to 3 down again. */
  | "kick"
  | "punt"
  | "hold"
  | "jump";

/** What his arms do on top of that. */
export type Arms = "reach" | "stretch" | "tuck" | "swat" | "up";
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
const OFF_HIS_FEET: ReadonlySet<Act> = new Set<Act>(["fall", "tumble", "floored", "rise", "sit up", "kick", "punt", "jump"]);
const PLANTED: ReadonlySet<Act> = new Set<Act>(["stance", "hold"]);
/** The part of a stride that a foot is down, by speed. */
const share = (v: number): number => (v < 1.5 ? 0.6 : v < 4.5 ? lerp(0.6, 0.33, (v - 1.5) / 3) : lerp(0.33, 0.215, clamp((v - 4.5) / 4, 0, 1)));
function planted(act: Act, phase: number, v: number): [boolean, boolean] {
  if (OFF_HIS_FEET.has(act)) return [false, false];
  if (PLANTED.has(act) || (!STEPPING.has(act) && v < 0.2)) return [true, true];
  const f = fraction(phase);
  if (STEPPING.has(act)) return [f >= 0.5 || f < 0.03, f < 0.53];
  return [f < share(v), fraction(phase + 0.5) < share(v)];
}

// ---- what a body does

const LEFT_DOWN = mirror(DOWN);
/** Nobody stands quite still: his weight goes from one leg to the other. */
function sway(base: Pose, own: number, t: number): Pose {
  const o = Float32Array.from(base);
  const a = Math.sin(t * 0.55 + own);
  const b = Math.sin(t * 0.83 + own * 1.7);
  o[J.pelvisRoll]! += 3.2 * DEG * a;
  o[J.chestRoll]! -= 2.4 * DEG * a;
  o[J.chestYaw]! += 6 * DEG * b;
  o[J.chestPitch]! += (2 + 1.2 * Math.sin(t * 1.6 + own)) * DEG;
  o[J.armLFlex]! += 5 * DEG * b;
  o[J.armRFlex]! -= 4 * DEG * a;
  return o;
}
/** Through a row of poses: at 0 the first, at 1 the second, and so on. */
function through(poses: readonly Pose[], k: number): Pose {
  const i = clamp(Math.floor(k), 0, poses.length - 2);
  return mix(poses[i]!, poses[i + 1]!, ease(k - i));
}
function shape({ run }: Moves, man: Frame, act: Act, k: number, phase: number, v: number, t: number, starts: number): Pose {
  const { own } = man;
  switch (act) {
    case "stance": return mix(man.set, STAND, 0.1 * (0.5 + 0.5 * Math.sin(t * 1.7 + own)));
    case "stand": return v > 0.4 ? run(phase, v) : sway(own % 3 === 0 ? HANDS_ON_HIPS : STAND, own, t);
    case "ready": return v > 0.5 ? mix(run(phase, v), READY, 0.35 * clamp(1.6 - v, 0, 1)) : mix(STAND, READY, 0.55);
    case "back": return steps(READY, phase, clamp(v / 2.4, 0.4, 1.7));
    case "charge": return steps(mix(ENGAGE, READY, 0.3), phase, clamp(v / 2.2, 0.5, 1.7));
    case "set": return steps(PASS_SET, phase, clamp(v / 2.2, 0.35, 1.1));
    case "engage": return steps(ENGAGE, phase, clamp(v / 2, 0.45, 1.1));
    case "pass": {
      const held = v > 4 ? mix(steps(HOLD, phase, 0.8), run(phase, v), 0.7) : steps(HOLD, phase, 0.35 + clamp(v / 2, 0, 0.9));
      return k <= 0 ? held : through([held, COCK, RELEASE, FOLLOW, STAND], k);
    }
    case "hand": return mix(v > 1 ? run(phase, v) : steps(HOLD, phase, 0.4), HAND_OFF, ease(k));
    case "lunge": return mix(run(phase, Math.max(v, 3)), WRAP, k);
    case "fall": return mix(WRAP, DOWN, ease(k));
    case "tumble": return mix(run(phase, Math.max(v, 3)), LEFT_DOWN, ease(k));
    case "floored": return mix(READY, FLAT, ease(k));
    case "rise": return through([own % 2 === 0 ? DOWN : LEFT_DOWN, KNEEL, STAND], k * 2);
    case "sit up": return through([FLAT, KNEEL, STAND], k * 2);
    case "cheer": return mix(v > 0.4 ? run(phase, v) : STAND, ARMS_UP, k);
    case "waves": return mix(STAND, mix(CROSSED, SPREAD, 0.5 - 0.5 * Math.cos(k * 6 * Math.PI)), between(k, 0, 1, 0.14));
    case "kick": return k < 1 ? mix(run(phase, Math.max(v, 2)), DRAWN_BACK, ease(k)) : through([DRAWN_BACK, KICKED, STAND], k - 1);
    case "punt": return k < 0 ? mix(v > 0.5 ? run(phase, v) : STAND, PUNTER, ease(k + 1)) : through([PUNTER, DRAWN_BACK, KICKED, STAND], k);
    case "hold": return mix(HOLDER, STAND, ease(k));
    case "jump": return mix(READY, STRETCH, ease(k));
    default: return v < 0.4 ? STAND : run(phase, v, starts);
  }
}
const ON_TOP: Record<Arms, readonly [Pose, readonly number[]]> = {
  reach: [REACH, ARMS], stretch: [STRETCH, ARMS], tuck: [TUCKED, RIGHT_ARM], swat: [SWAT, ARMS], up: [ARMS_UP, ARMS],
};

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

  // steps that fit the ground he covers
  const phase = new Float32Array(n);
  let strides = (man.own % 100) / 100;
  for (let i = 0; i < n; i++) {
    const does = act[i]!;
    const v = speed[i]!;
    const backward = vu[i]! * Math.cos(facing[i]!) - vr[i]! * Math.sin(facing[i]!) < -0.3;
    if (STEPPING.has(does)) {
      const least = v > 0.35 || does === "engage" || does === "charge" ? 1.45 : does === "pass" ? 1 : 0;
      strides += ((backward ? -1 : 1) * Math.max(v / 1.15, least)) / HZ;
    } else if (!PLANTED.has(does) && v > 0.2) strides += v / stride(v) / HZ;
    phase[i] = strides;
  }

  // where he looks: his head turns, and from far round his shoulders with it
  const eyes = new Float32Array(n);
  const looks = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const at = track.eyes[i]!;
    if (Number.isNaN(at)) eyes[i] = i > 0 ? eyes[i - 1]! * 0.94 : 0;
    else {
      eyes[i] = clamp(wrap(at - facing[i]!), -78 * DEG, 78 * DEG);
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
  for (let i = 0; i < n; i++) {
    const does = act[i]!;
    const [cos, sin] = [Math.cos(facing[i]!), Math.sin(facing[i]!)];
    const gains = pushU[i]! * cos - pushR[i]! * sin;
    const starts = clamp((gains - 1.5) / 3.5, 0, 1) * clamp(speed[i]! / 1.5, 0, 1);
    const o = Float32Array.from(shape(moves, man, does, track.k[i]!, phase[i]!, speed[i]!, from + i / HZ, starts));
    if (!OFF_HIS_FEET.has(does) && does !== "stance" && does !== "lunge" && does !== "pass" && does !== "hold") {
      o[J.pelvisPitch]! += clamp(gains * 0.022 * (1 - 0.7 * starts), -0.2, 0.3);
      o[J.pelvisRoll]! += clamp((pushU[i]! * sin + pushR[i]! * cos) * 0.03, -0.4, 0.4);
    }
    const on = look[i]!;
    if (on > 0.01) {
      const turned = o[J.pelvisYaw]! + o[J.bellyYaw]! + o[J.chestYaw]!;
      const y = clamp(eye[i]! - turned * 0.8, -80 * DEG, 80 * DEG);
      o[J.headYaw] = lerp(o[J.headYaw]!, y, on);
      if (Math.abs(y) > 40 * DEG) o[J.chestYaw]! += Math.sign(y) * Math.min(0.35, (Math.abs(y) - 40 * DEG) * 0.7) * on;
    }
    const arms = track.arms[i];
    if (arms != null) {
      const [pose, joints] = ON_TOP[arms];
      for (const j of joints) o[j] = lerp(o[j]!, pose[j]!, track.armsOn[i]!);
    }
    if (before !== null) {
      let jump = 0;
      for (let j = 0; j < SIZE; j++) jump = Math.max(jump, Math.abs(o[j]! - before[j]!));
      if (does !== act[i - 1] || jump > 0.42) {
        left = new Float32Array(SIZE);
        for (let j = 0; j < SIZE; j++) left[j] = poses[(i - 1) * SIZE + j]! - o[j]!;
        age = 0;
      }
    }
    before = o;
    if (left !== null && age < 1) {
      const x = 1 - age;
      const w = x * x * x * (1 + 3 * age + 6 * age * age);
      for (let j = 0; j < SIZE; j++) poses[i * SIZE + j] = o[j]! + left[j]! * w;
      age += 1 / HZ / 0.24;
    } else poses.set(o, i * SIZE);
  }
  const smooth = blur(poses, 1.1, SIZE);

  // where the pose puts the feet, and how high it carries the hips; all in the body's own meters
  const size = man.size * (0.985 + (man.own % 7) * 0.005);
  const scale = size / YARD;
  const x = u.map((v) => lay.x(v));
  const y = r.map((v) => lay.y(v));
  const about = facing.map((a) => a + lay.about);
  const lift = new Float32Array(n);
  const down = [new Uint8Array(n), new Uint8Array(n)] as const;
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
    const on = planted(act[i]!, phase[i]!, speed[i]!);
    flying[i] = !on[0] && !on[1] && !OFF_HIS_FEET.has(act[i]!) ? 1 : 0;
    for (const e of [0, 1] as const) {
      down[e][i] = on[e] ? 1 : 0;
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
  const stands = blur(act.map((a) => (OFF_HIS_FEET.has(a) ? 0 : 1)), 5);
  const raised = blur(lift, 1.6);
  const sides: readonly Side[] = ["L", "R"];
  for (let i = 0; i < n; i++) {
    const hold = stands[i]!;
    if (hold >= 0.02) {
      const c = Math.cos(about[i]!) / scale;
      const s = Math.sin(about[i]!) / scale;
      const pose = smooth.subarray(i * SIZE, (i + 1) * SIZE);
      for (const e of [0, 1] as const) {
        let dx = nudge[e][i * 2]! * hold;
        let dy = nudge[e][i * 2 + 1]! * hold;
        const far = Math.hypot(dx, dy);
        if (far > 0.42) [dx, dy] = [(dx * 0.42) / far, (dy * 0.42) / far];
        // the hips are carried a little smoother than the lowest point asks for: the feet take that up too
        const to: Vec = [ankle[e][i * 3]! + s * dx - c * dy, ankle[e][i * 3 + 1]! + c * dx + s * dy, ankle[e][i * 3 + 2]! + lift[i]! - raised[i]!];
        skeleton.plant(pose, hips.subarray(i * 12, (i + 1) * 12), sides[e]!, to);
      }
    }
    raised[i]! += track.hop[i]! / scale;
  }
  return { length: n, x, y, turn: about, lift: raised, speed, poses: smooth, size };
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
export function stanceAt(f: Figure, moment: number, pose: Pose = new Float32Array(SIZE)): Stance {
  const at = clamp(moment, 0, f.length - 1);
  const i = Math.floor(at);
  const j = Math.min(f.length - 1, i + 1);
  const k = at - i;
  for (let e = 0; e < SIZE; e++) pose[e] = lerp(f.poses[i * SIZE + e]!, f.poses[j * SIZE + e]!, k);
  return { x: lerp(f.x[i]!, f.x[j]!, k), y: lerp(f.y[i]!, f.y[j]!, k), turn: lerp(f.turn[i]!, f.turn[j]!, k), lift: lerp(f.lift[i]!, f.lift[j]!, k), speed: lerp(f.speed[i]!, f.speed[j]!, k), pose };
}
