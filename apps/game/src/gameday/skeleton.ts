/**
 * From joint angles to bones. A bone's matrix is 3 rows of 4; a body has one matrix a bone, one after the other.
 * Meters inside the body, yards on the field.
 */
import { clamp } from "./math.js";
import { J, type Pose } from "./pose.js";

export interface Bone {
  name: string;
  parent: number;
  /** Where the joint is when he stands with his arms a little out: x to his right, y ahead, z up. */
  at: readonly [number, number, number];
}
export type Vec = [number, number, number];
export type Side = "L" | "R";
/** What of a body can touch the grass: the number of a bone, and a point of it on the body as it was modeled. */
export type Touch = readonly [bone: number, x: number, y: number, z: number];
/** What moving a body needs of its file. `girth` is how much heavier than the usual man it was modeled, in the meters it is wider by. */
export interface Rig {
  bones: readonly Bone[];
  touches: readonly Touch[];
  girth: number;
}

/** The bodies in the picture pack: the two that players wear, and the officials'. */
export const BODIES = ["lean", "big", "official"] as const;
export type BodyName = (typeof BODIES)[number];
export type Rigs = Readonly<Record<BodyName, Rig>>;
export type Skeletons = Readonly<Record<BodyName, Skeleton>>;
export const skeletonsOf = (rigs: Rigs): Skeletons => ({ lean: new Skeleton(rigs.lean), big: new Skeleton(rigs.big), official: new Skeleton(rigs.official) });

/** Meters in a yard. */
export const YARD = 0.9144;
/** The arms of the body as it was modeled hang this far out. */
const ARMS_OUT = (38 * Math.PI) / 180;
const COS_OUT = Math.cos(ARMS_OUT);
const SIN_OUT = Math.sin(ARMS_OUT);

const BONES = ["pelvis", "belly", "chest", "head", "armL", "foreL", "thighL", "shinL", "footL", "armR", "foreR", "thighR", "shinR", "footR"] as const;
export const BONE_COUNT = BONES.length;
type BoneName = (typeof BONES)[number];
const B = Object.fromEntries(BONES.map((name, i) => [name, i])) as Record<BoneName, number>;
/** The bones and the joints of one side; `s` is 1 to his right and -1 to his left. */
const sideOf = (side: Side) => ({
  s: side === "L" ? -1 : 1,
  arm: B[`arm${side}`], fore: B[`fore${side}`], thigh: B[`thigh${side}`], shin: B[`shin${side}`], foot: B[`foot${side}`],
  turns: {
    armFlex: J[`arm${side}Flex`], armOut: J[`arm${side}Out`], armTwist: J[`arm${side}Twist`], elbow: J[`elbow${side}`],
    thighFlex: J[`thigh${side}Flex`], thighOut: J[`thigh${side}Out`], thighTwist: J[`thigh${side}Twist`], knee: J[`knee${side}`], foot: J[`foot${side}`],
  },
});
const SIDES = { L: sideOf("L"), R: sideOf("R") } as const;
/** From the elbow to the middle of the palm, in meters. */
const PALM = 0.27;
/** From the elbow to where a hand takes hold, along the forearm; and an arm is never quite straight. */
const GRIP = 0.322;
const STRAIGHT = 0.985;

/** The matrix of bone `i` in a row of them, times a point. */
export function carry(m: ArrayLike<number>, bone: number, x: number, y: number, z: number): Vec {
  const o = bone * 12;
  return [
    m[o]! * x + m[o + 1]! * y + m[o + 2]! * z + m[o + 3]!,
    m[o + 4]! * x + m[o + 5]! * y + m[o + 6]! * z + m[o + 7]!,
    m[o + 8]! * x + m[o + 9]! * y + m[o + 10]! * z + m[o + 11]!,
  ];
}

export class Skeleton {
  /** The number of each bone. */
  readonly bone = B;
  readonly count = BONES.length;
  /** The middle of each palm, on the forearm's bone; and where a ball lies under his right arm, on the chest's. */
  readonly palm: Readonly<Record<Side, Vec>>;
  readonly tucked: Vec;
  /** How much heavier than the usual man it was modeled, in the meters it is wider by. */
  readonly girth: number;
  private readonly at: readonly Vec[];
  /** What of it can touch the grass, four numbers a point. */
  private readonly touches: Float64Array;
  private readonly turn = new Float64Array(9);
  private readonly own = new Float32Array(BONES.length * 12);

  constructor({ bones, touches, girth }: Rig) {
    this.at = BONES.map((name) => {
      const bone = bones.find((b) => b.name === name);
      if (bone === undefined) throw new Error(`the body has no ${name}`);
      return [...bone.at];
    });
    this.touches = Float64Array.from(touches.flat());
    this.girth = girth;
    const palm = (side: Side): Vec => {
      const [x, y, z] = this.at[B[`fore${side}`]]!;
      return [x + (side === "L" ? -1 : 1) * SIN_OUT * PALM, y + 0.032, z - COS_OUT * PALM];
    };
    this.palm = { L: palm("L"), R: palm("R") };
    this.tucked = [this.at[B.armR]![0] - 0.015, 0.125 + girth, 1.2];
  }

  /** Turns a bone about its joint by `turn`, after its parent. */
  private joint(out: Float32Array, i: number, parent: number): void {
    const t = this.turn;
    const [x, y, z] = this.at[i]!;
    const o = i * 12;
    if (parent < 0) {
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out[o + r * 4 + c] = t[r * 3 + c]!;
    } else {
      const p = parent * 12;
      for (let r = 0; r < 3; r++) {
        const a = out[p + r * 4]!;
        const b = out[p + r * 4 + 1]!;
        const d = out[p + r * 4 + 2]!;
        for (let c = 0; c < 3; c++) out[o + r * 4 + c] = a * t[c]! + b * t[3 + c]! + d * t[6 + c]!;
      }
    }
    const w = parent < 0 ? this.at[i]! : carry(out, parent, x, y, z);
    for (let r = 0; r < 3; r++) out[o + r * 4 + 3] = w[r]! - out[o + r * 4]! * x - out[o + r * 4 + 1]! * y - out[o + r * 4 + 2]! * z;
  }
  /** Turned about z, after tipped about x, after leaned about y. */
  private spine(z: number, x: number, y: number): void {
    const [cz, sz, cx, sx, cy, sy] = [Math.cos(z), Math.sin(z), Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y)];
    const t = this.turn;
    t[0] = cz * cy - sz * sx * sy; t[1] = -sz * cx; t[2] = cz * sy + sz * sx * cy;
    t[3] = sz * cy + cz * sx * sy; t[4] = cz * cx; t[5] = sz * sy - cz * sx * cy;
    t[6] = -cx * sy; t[7] = sx; t[8] = cx * cy;
  }
  /** Swung about x, after twisted about z, after spread about y. */
  private limb(x: number, z: number, y: number): void {
    const [cz, sz, cx, sx, cy, sy] = [Math.cos(z), Math.sin(z), Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y)];
    const t = this.turn;
    t[0] = cz * cy; t[1] = -sz; t[2] = cz * sy;
    t[3] = cx * sz * cy + sx * sy; t[4] = cx * cz; t[5] = cx * sz * sy - sx * cy;
    t[6] = sx * sz * cy - cx * sy; t[7] = sx * cz; t[8] = sx * sz * sy + cx * cy;
  }
  /** Bent about an axis in the body's own x-z plane. */
  private hinge(x: number, z: number, a: number): void {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = 1 - c;
    const t = this.turn;
    t[0] = k * x * x + c; t[1] = -s * z; t[2] = k * x * z;
    t[3] = s * z; t[4] = c; t[5] = -s * x;
    t[6] = k * x * z; t[7] = s * x; t[8] = k * z * z + c;
  }

  /** Every bone in the body's own frame. */
  local(a: Pose, out: Float32Array = new Float32Array(BONES.length * 12)): Float32Array {
    this.spine(a[J.pelvisYaw]!, -a[J.pelvisPitch]!, a[J.pelvisRoll]!);
    this.joint(out, B.pelvis, -1);
    this.spine(a[J.bellyYaw]!, -a[J.bellyPitch]!, a[J.bellyRoll]!);
    this.joint(out, B.belly, B.pelvis);
    this.spine(a[J.chestYaw]!, -a[J.chestPitch]!, a[J.chestRoll]!);
    this.joint(out, B.chest, B.belly);
    this.spine(a[J.headYaw]!, -a[J.headPitch]!, 0);
    this.joint(out, B.head, B.chest);
    for (const { s, arm, fore, thigh, shin, foot, turns } of [SIDES.L, SIDES.R]) {
      this.limb(a[turns.armFlex]!, -s * a[turns.armTwist]!, s * (ARMS_OUT - a[turns.armOut]!));
      this.joint(out, arm, B.chest);
      this.hinge(COS_OUT, s * SIN_OUT, a[turns.elbow]!);
      this.joint(out, fore, arm);
      this.limb(a[turns.thighFlex]!, -s * a[turns.thighTwist]!, -s * a[turns.thighOut]!);
      this.joint(out, thigh, B.pelvis);
      this.hinge(1, 0, -a[turns.knee]!);
      this.joint(out, shin, thigh);
      this.hinge(1, 0, a[turns.foot]!);
      this.joint(out, foot, shin);
    }
    return out;
  }
  /** How far a body with these bones has to be raised so that its lowest point rests on the grass. */
  lowest(m: Float32Array): number {
    const { touches } = this;
    let low = 9;
    for (let i = 0; i < touches.length; i += 4) {
      const o = touches[i]! * 12 + 8;
      const high = m[o]! * touches[i + 1]! + m[o + 1]! * touches[i + 2]! + m[o + 2]! * touches[i + 3]! + m[o + 3]!;
      if (high < low) low = high;
    }
    return -low;
  }
  /** A point of the body, on the field: he stands at (x, y), faces `turn` (0 along the field's x), `size` times the usual body, raised by `lift`. */
  place(p: Vec, x: number, y: number, turn: number, size: number, lift: number): Vec {
    const k = size / YARD;
    const c = Math.cos(turn) * k;
    const n = Math.sin(turn) * k;
    return [n * p[0] + c * p[1] + x, -c * p[0] + n * p[1] + y, k * p[2] + lift * k];
  }
  /** Every bone's matrix, on the field, written at `o` in `out`. */
  bend(a: Pose, x: number, y: number, turn: number, size: number, lift: number, out: Float32Array, o = 0): Float32Array {
    const m = this.local(a, this.own);
    const k = size / YARD;
    const c = Math.cos(turn) * k;
    const n = Math.sin(turn) * k;
    for (let i = 0; i < m.length; i += 12) {
      for (let j = 0; j < 4; j++) {
        const [p, q, r] = [m[i + j]!, m[i + 4 + j]!, m[i + 8 + j]!];
        out[o + i + j] = n * p + c * q + (j === 3 ? x : 0);
        out[o + i + 4 + j] = -c * p + n * q + (j === 3 ? y : 0);
        out[o + i + 8 + j] = k * r + (j === 3 ? lift * k : 0);
      }
    }
    return out;
  }
  /** How every bone is turned, as four numbers a bone (x, y, z, w) written at `o`, from its matrices at `m`. */
  turns(m: Float32Array, at: number, o: number): void {
    for (let i = 0; i < BONES.length; i++) {
      const b = at + i * 12;
      const k = 1 / Math.hypot(m[b]!, m[b + 4]!, m[b + 8]!);
      const [a, c, d, e, f, g, h, j, l] = [m[b]! * k, m[b + 1]! * k, m[b + 2]! * k, m[b + 4]! * k, m[b + 5]! * k, m[b + 6]! * k, m[b + 8]! * k, m[b + 9]! * k, m[b + 10]! * k];
      const [w, x, y, z] = [1 + a + f + l, 1 + a - f - l, 1 - a + f - l, 1 - a - f + l];
      const most = Math.max(w, x, y, z);
      const q = most === w ? [j - g, d - h, e - c, w] : most === x ? [x, c + e, d + h, j - g] : most === y ? [c + e, y, g + j, d - h] : [d + h, g + j, z, e - c];
      const n = 1 / (2 * Math.sqrt(most));
      for (let r = 0; r < 4; r++) m[o + i * 4 + r] = q[r]! * n;
    }
  }
  /** The joint of a bone, in the body as it was modeled. */
  jointOf(bone: number): Vec {
    return this.at[bone]!;
  }
  /**
   * Turns hip, knee and foot in the pose `a` so that the ankle comes to `to` (in the body's own frame, `hips` being its hips'
   * matrix there); the sole keeps its slant.
   */
  plant(a: Pose, hips: Float32Array, side: Side, to: Vec): void {
    const { s, thigh, shin, foot, turns } = SIDES[side];
    const [H, K0, A0] = [this.at[thigh]!, this.at[shin]!, this.at[foot]!];
    const K: Vec = [K0[0] - H[0], K0[1] - H[1], K0[2] - H[2]];
    const A: Vec = [A0[0] - K0[0], A0[1] - K0[1], A0[2] - K0[2]];
    const d: Vec = [to[0] - hips[3]!, to[1] - hips[7]!, to[2] - hips[11]!];
    const back = (c: 0 | 1 | 2): number => hips[c]! * d[0] + hips[4 + c]! * d[1] + hips[8 + c]! * d[2] - H[c];
    const v: Vec = [back(0), back(1), back(2)];
    const c0 = K[1] * A[1] + K[2] * A[2];
    const s0 = K[1] * A[2] - K[2] * A[1];
    const square = (p: Vec): number => p[0] * p[0] + p[1] * p[1] + p[2] * p[2];
    const want = clamp(((square(v) - square(K) - square(A)) / 2 - K[0] * A[0]) / Math.hypot(c0, s0), -1, 0.9995);
    const knee = Math.max(0.02, Math.atan2(s0, c0) + Math.acos(want));
    const c = Math.cos(knee);
    const n = Math.sin(knee);
    const w: Vec = [K[0] + A[0], K[1] + A[1] * c + A[2] * n, K[2] - A[1] * n + A[2] * c];
    const spread = Math.atan2(w[2], w[0]) + Math.acos(clamp(v[0] / Math.hypot(w[0], w[2]), -1, 1));
    const z1 = -w[0] * Math.sin(spread) + w[2] * Math.cos(spread);
    const f = Math.atan2(v[2], v[1]) - Math.atan2(z1, w[1]);
    const flex = Math.atan2(Math.sin(f), Math.cos(f));
    const slant = a[turns.thighFlex]! - a[turns.knee]! + a[turns.foot]!;
    a[turns.thighFlex] = flex;
    a[turns.knee] = knee;
    a[turns.thighOut] = -s * spread;
    a[turns.thighTwist] = 0;
    a[turns.foot] = clamp(slant - flex + knee, -0.9, 0.8);
  }
  /** Where a hand of the body as it was modeled takes hold, on the forearm's bone. */
  gripOf(side: Side): Vec {
    const [x, y, z] = this.at[B[`fore${side}`]]!;
    return [x + (side === "L" ? -1 : 1) * SIN_OUT * GRIP, y, z - COS_OUT * GRIP];
  }
  /** From his shoulder to where his hand takes hold, with a straight arm. */
  armLong(side: Side): number {
    const [arm, fore] = [this.at[B[`arm${side}`]]!, this.at[B[`fore${side}`]]!];
    return Math.hypot(fore[0] - arm[0], fore[1] - arm[1], fore[2] - arm[2]) + GRIP;
  }
  /**
   * Turns shoulder and elbow in the pose `a` so that the hand takes hold at `to`, the elbow toward `pole` (both in the body's
   * own frame; `chest` is its chest's matrix there). The meters the point is farther off than the arm is long.
   */
  reach(a: Pose, chest: Float32Array, side: Side, to: Vec, pole: Vec): number {
    const { s, turns, ...bones } = SIDES[side];
    const o = B.chest * 12;
    /** Out of his chest's frame into his own, and back. */
    const out = (v: Vec): Vec => [0, 1, 2].map((r) => chest[o + r * 4]! * v[0] + chest[o + r * 4 + 1]! * v[1] + chest[o + r * 4 + 2]! * v[2]) as Vec;
    const back = (v: Vec): Vec => [0, 1, 2].map((c) => chest[o + c]! * v[0] + chest[o + 4 + c]! * v[1] + chest[o + 8 + c]! * v[2]) as Vec;
    const [arm, fore] = [this.at[bones.arm]!, this.at[bones.fore]!];
    const shoulder = carry(chest, B.chest, ...arm);
    const upper = Math.hypot(fore[0] - arm[0], fore[1] - arm[1], fore[2] - arm[2]);
    const want: Vec = [to[0] - shoulder[0], to[1] - shoulder[1], to[2] - shoulder[2]];
    const far = Math.hypot(...want) || 1e-6;
    const reach = clamp(far, Math.abs(upper - GRIP) + 0.01, (upper + GRIP) * STRAIGHT);
    const v = scale(want, 1 / far);
    // the elbow lies where the two lengths meet, out to the side asked for
    const along = (upper * upper - GRIP * GRIP + reach * reach) / (2 * reach);
    const high = Math.sqrt(Math.max(0, upper * upper - along * along));
    const off = unit(add(pole, v, -dot(pole, v)));
    const elbow = add(add(shoulder, v, along), off, high);
    const hand = add(shoulder, v, reach);
    const u = unit(back(add(elbow, shoulder, -1)));
    const f = unit(back(add(hand, elbow, -1)));
    const bent = Math.acos(clamp(dot(u, f), -1, 1));
    const axis = bent > 0.02 ? unit(cross(u, f)) : unit(cross(u, back(off)));
    const d0: Vec = [s * SIN_OUT, 0, -COS_OUT];
    const e0: Vec = [COS_OUT, 0, s * SIN_OUT];
    const across = unit(add(axis, u, -dot(axis, u)));
    // what turns the arm as it was modeled into this one
    const from = [e0, cross(d0, e0), d0];
    const into = [across, cross(u, across), u];
    const m = (r: number, c: number): number => into[0]![r]! * from[0]![c]! + into[1]![r]! * from[1]![c]! + into[2]![r]! * from[2]![c]!;
    const flex = Math.atan2(m(2, 1), m(1, 1));
    const twist = Math.asin(clamp(-m(0, 1), -1, 1));
    const spread = Math.atan2(m(0, 2), m(0, 0));
    a[turns.armFlex] = flex;
    a[turns.armTwist] = -s * twist;
    a[turns.armOut] = ARMS_OUT - s * spread;
    a[turns.elbow] = bent;
    return far - (upper + GRIP);
  }
}

const add = (a: Vec, b: Vec, k = 1): Vec => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const scale = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: Vec): Vec => scale(a, 1 / (Math.hypot(...a) || 1));
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
