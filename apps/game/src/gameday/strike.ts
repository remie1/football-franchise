/**
 * A kick with the right foot as a real man made it: where he is next to the ball at every moment, how far he has turned to
 * it, and how much of the movement he has done. The numbers are the movement's own way (`kick` and `punt` in the picture
 * pack's `movement.json`): moved like that, the foot that stands beside the ball does not slide and the other one meets it.
 */
import { DEG, clamp, ease } from "./math.js";
import type { Knot, Spot } from "./path.js";

/** Seconds from the moment he strikes it, and where his hips are then: yards ahead of the ball, and to its right. */
type Next = readonly [since: number, ahead: number, right: number];
interface Kick {
  way: readonly Next[];
  /** Seconds from the first pose until he strikes it, until his leg is at its highest, and until he is upright. */
  lasts: readonly [number, number, number];
  /** How far he turns to his left until he strikes it. */
  turns: number;
  /** When the foot beside the ball comes down, and when it leaves the grass again. */
  stands: readonly [number, number];
}
/** Off the grass or a tee: a leap onto his left foot, his leg swung through, a hop down on the right one. */
export const PLACED: Kick = {
  way: [
    [-0.557, -0.9, -1.4], [-0.457, -0.85, -1.24], [-0.357, -0.76, -1.08], [-0.29, -0.67, -0.95], [-0.223, -0.54, -0.81], [-0.157, -0.4, -0.69], [-0.09, -0.28, -0.65],
    [0, -0.19, -0.67], [0.11, -0.09, -0.71], [0.243, 0.05, -0.79], [0.377, 0.25, -0.96], [0.477, 0.43, -1.1], [0.577, 0.55, -1.19], [0.71, 0.52, -1.28],
  ],
  lasts: [0.557, 0.243, 0.467], turns: 50 * DEG, stands: [-0.19, 0.36],
};
/** Out of his hands: a step with the right foot, a long one with the left, his leg swung up to his face. */
export const PUNTED: Kick = {
  way: [
    [-1.1, -2.67, -0.49], [-0.967, -2.61, -0.49], [-0.833, -2.49, -0.47], [-0.7, -2.29, -0.44], [-0.567, -2.04, -0.41], [-0.433, -1.8, -0.39], [-0.333, -1.59, -0.36],
    [-0.233, -1.31, -0.34], [-0.167, -1.11, -0.35], [-0.1, -0.97, -0.38], [0, -0.88, -0.43], [0.167, -0.8, -0.46], [0.267, -0.78, -0.49], [0.367, -0.72, -0.48],
  ],
  lasts: [1.1, 0.167, 0.2], turns: 0, stands: [-0.17, 0.4],
};

export class Strike {
  /** When his run ends in it, and when it is over. */
  readonly from: number;
  readonly to: number;

  /**
   * He strikes the ball at `at`, where it is then, `quick` times as fast as the real man. `misses` is how much of the
   * movement's beginning he leaves out, 0 to 1, because he comes to it from a run.
   */
  constructor(private readonly kick: Kick, private readonly at: number, private readonly ball: Spot, private readonly quick = 1, misses = 0) {
    const [before, up, down] = kick.lasts;
    this.from = at - (before * (1 - misses)) / quick;
    this.to = at + (up + down) / quick;
  }
  /** His way through it. From a faster run than the real man's he leaps `far` yards farther, and is carried `on` as far when he has struck it. */
  way(far = 0, on = 0): Knot[] {
    const { kick, at, ball, quick } = this;
    const [down, off] = kick.stands;
    return kick.way.filter(([since]) => at + since / quick >= this.from - 1e-6).map(([since, ahead, right]) => {
      const back = far * ease((down - since) / 0.25) * Math.SQRT1_2;
      return [at + since / quick, ball[0] + ahead - back + on * ease((since - off) / 0.12), ball[1] + right - back] as const;
    });
  }
  /** `k` of "kick" and "punt" in `body.ts`: 1 as he strikes it. */
  k(t: number): number {
    const [before, up, down] = this.kick.lasts;
    const since = (t - this.at) * this.quick;
    return since < 0 ? clamp(1 + since / before, 0, 1) : since < up ? 1 + since / up : 2 + clamp((since - up) / down, 0, 1);
  }
  /** Which way he faces next to the way he kicks: from the side at first. */
  turn(t: number): number {
    return -this.kick.turns * (1 - ease(this.k(t)));
  }
}

/** A run-up: from rest, faster and faster, from one place to another. */
export function runUp(from: Spot, starts: number, to: Spot, ends: number): Knot[] {
  return [0, 0.25, 0.5, 0.75].map((k) => {
    const far = k ** 1.6;
    return [starts + (ends - starts) * k, from[0] + (to[0] - from[0]) * far, from[1] + (to[1] - from[1]) * far] as const;
  });
}
