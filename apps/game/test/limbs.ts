/** How the parts of a man move next to his hips from one moment of a play to the next, for the tests of bodies. */
import type { Figure } from "../src/gameday/body.js";
import { SIZE } from "../src/gameday/pose.js";
import { carry, type Skeleton, type Vec } from "../src/gameday/skeleton.js";

export type Limb = "hand" | "elbow" | "knee" | "foot";
export interface Moved {
  limb: Limb;
  /** The moment it arrives at. */
  at: number;
  /** Meters from the moment before. */
  by: number;
  /** Meters that a picture halfway between the two moments has it away from the middle of its way: a joint written a turn apart, or an arm written the other way round, shows here. */
  off: number;
}

/** Every hand, elbow, knee and foot at every moment from `from` until `to`. */
export function* limbs(figure: Figure, skeleton: Skeleton, from = 1, to = figure.length): Generator<Moved> {
  const { bone } = skeleton;
  const parts: readonly (readonly [Limb, number, Vec])[] = (["L", "R"] as const).flatMap((side) => [
    ["hand", bone[`fore${side}`], skeleton.gripOf(side)], ["elbow", bone[`fore${side}`], skeleton.jointOf(bone[`fore${side}`])],
    ["knee", bone[`shin${side}`], skeleton.jointOf(bone[`shin${side}`])], ["foot", bone[`foot${side}`], skeleton.jointOf(bone[`foot${side}`])],
  ] as const);
  const bones = new Float32Array(skeleton.count * 12);
  const pose = (i: number): Float32Array => figure.poses.subarray(i * SIZE, (i + 1) * SIZE);
  const places = (of: Float32Array): Vec[] => {
    skeleton.local(of, bones);
    return parts.map(([, on, p]) => carry(bones, on, ...p));
  };
  let was = places(pose(from - 1));
  for (let i = from; i < to; i++) {
    const half = pose(i).map((v, j) => (v + pose(i - 1)[j]!) / 2);
    const [now, between] = [places(pose(i)), places(half)];
    for (const [e, [limb]] of parts.entries()) {
      const [a, b, c] = [was[e]!, now[e]!, between[e]!];
      yield {
        limb, at: i, by: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * figure.size,
        off: Math.hypot(c[0] - (a[0] + b[0]) / 2, c[1] - (a[1] + b[1]) / 2, c[2] - (a[2] + b[2]) / 2) * figure.size,
      };
    }
    was = now;
  }
}
