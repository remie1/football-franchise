/**
 * Hands on another man. A body is worked out without knowing of the others (`body.ts`); afterwards, wherever a man has
 * his hands on one, his arms are turned so that they are there: on his chest as blockers do it, or round his hips as a
 * tackler does. Only the arms change.
 */
import type { Figure, Hold, Track } from "./body.js";
import { clamp, ease, wrap } from "./math.js";
import { J, SIZE } from "./pose.js";
import { YARD, carry, type Skeleton, type Side, type Vec } from "./skeleton.js";

export interface Gripped {
  track: Track;
  figure: Figure;
  skeleton: Skeleton;
}

/** Where the elbows go, seen from his own body: out to each side, and ahead (y) and up (z). */
const ELBOWS: Record<Hold, Vec> = { chest: [0.55, -0.2, -1], hips: [0.7, -0.1, 0.2] };
/** On the other man as he was modeled, in meters: the pads of his chest, and in front of his hips and behind them. */
const CHEST = { wide: 0.18, out: 0.11 - 0.0095, high: 1.33 } as const;
const FRONT: Vec = [0, 0.155, 1.0];
const BACK: Vec = [0, -0.17, 0.98];
/** A point this much farther off than his arm is long still draws all of the hand to it; from this far off, none of it. */
const SHORT = { all: 0.1, none: 0.3 } as const;
/** The most a joint of an arm is turned from one moment to the next (radians) by the hold. */
const QUICK = 0.3;

const SIDES: readonly Side[] = ["L", "R"];
const JOINTS = (side: Side): number[] => [J[`arm${side}Flex`], J[`arm${side}Twist`], J[`arm${side}Out`], J[`elbow${side}`]];
/** The same turn of an arm has two sets of angles; the second of them. */
const other = ([flex, twist, out, bent]: number[]): number[] => [flex! + Math.PI, Math.PI - twist!, out! + Math.PI, bent!];
/** Of all the ways to write `angles`, the nearest to `near`, and no whole turns away from it. */
function nearest(angles: number[], near: number[]): number[] {
  const turned = (a: number[]): number[] => a.map((v, j) => (j === 3 ? v : near[j]! + wrap(v - near[j]!)));
  const far = (a: number[]): number => a.reduce((sum, v, j) => sum + Math.abs(v - near[j]!), 0);
  const [a, b] = [turned(angles), turned(other(angles))];
  return far(a) <= far(b) ? a : b;
}

/** The matrix of bone `n` of a body at a moment, in its own frame. */
const at = (who: Gripped, i: number, bones: Float32Array): Float32Array => who.skeleton.local(who.figure.poses.subarray(i * SIZE, (i + 1) * SIZE), bones);

/** Where on the field a point of a man's own frame is at a moment, and the other way round. */
function toField({ figure: f, skeleton }: Gripped, i: number, p: Vec): Vec {
  return skeleton.place(p, f.x[i]!, f.y[i]!, f.turn[i]!, f.size, f.lift[i]!);
}
function toOwn({ figure: f }: Gripped, i: number, [x, y, z]: Vec): Vec {
  const k = f.size / YARD;
  const [c, s] = [Math.cos(f.turn[i]!) * k, Math.sin(f.turn[i]!) * k];
  const [dx, dy] = [x - f.x[i]!, y - f.y[i]!];
  return [(s * dx - c * dy) / (k * k), (c * dx + s * dy) / (k * k), z / k - f.lift[i]!];
}

/**
 * The hand that goes in front of him, when both arms go round his hips: the one on the side of the tackler that is nearer
 * his front. It is settled as the hold begins and stays.
 */
function frontHand(me: Gripped, him: Gripped, i: number): Side {
  const [a, b] = [me.figure, him.figure];
  // to the tackler's right, and the way the other man faces, on the field
  const right: Vec = [Math.sin(a.turn[i]!), -Math.cos(a.turn[i]!), 0];
  const ahead = right[0] * Math.cos(b.turn[i]!) + right[1] * Math.sin(b.turn[i]!);
  if (Math.abs(ahead) > 0.3) return ahead > 0 ? "R" : "L";
  // head on: by which side of him he stands, however little
  const beside = (a.x[i]! - b.x[i]!) * Math.sin(b.turn[i]!) - (a.y[i]! - b.y[i]!) * Math.cos(b.turn[i]!);
  return beside >= 0 ? "L" : "R";
}

/** Brings his hands to the men he has them on, in his figure's poses. `of` is the other man, by his number in the play. */
export function grip(track: Track, figure: Figure, skeleton: Skeleton, of: (nth: number) => Gripped): void {
  const me: Gripped = { track, figure, skeleton };
  const mine = new Float32Array(skeleton.count * 12);
  const his = new Float32Array(skeleton.count * 12);
  const asked = new Float32Array(SIZE);
  /** For each arm: the angles asked for a moment before, and what the hold added to the pose then. */
  const was: Record<Side, number[] | null> = { L: null, R: null };
  const added: Record<Side, number[]> = { L: [0, 0, 0, 0], R: [0, 0, 0, 0] };
  let front: Side = "R";
  for (let i = 0; i < figure.length; i++) {
    const much = track.holdOn[i]!;
    const hold = track.hold[i];
    const pose = figure.poses.subarray(i * SIZE, (i + 1) * SIZE);
    let him: Gripped | undefined;
    if (much > 0 && hold != null) {
      him = of(track.on[i]!);
      at(me, i, mine);
      at(him, i, his);
      if (hold === "hips" && (i === 0 || track.hold[i - 1] !== "hips")) front = frontHand(me, him, i);
    }
    for (const side of SIDES) {
      const s = side === "L" ? -1 : 1;
      const joints = JOINTS(side);
      let want = [0, 0, 0, 0];
      if (him !== undefined && hold != null) {
        const { bone, girth } = him.skeleton;
        const point: Vec = hold === "chest"
          ? carry(his, bone.chest, -s * CHEST.wide, CHEST.out + girth, CHEST.high)
          : carry(his, bone.pelvis, ...(side === front ? FRONT : BACK));
        const to = toOwn(me, i, toField(him, i, point));
        const [px, py, pz] = ELBOWS[hold];
        asked.set(pose);
        const short = skeleton.reach(asked, mine, side, to, [s * px, py, pz]);
        const near = was[side] ?? joints.map((j) => pose[j]!);
        was[side] = nearest(joints.map((j) => asked[j]!), near);
        const w = much * (1 - ease((short - SHORT.all) / (SHORT.none - SHORT.all)));
        want = joints.map((j, n) => (was[side]![n]! - pose[j]!) * clamp(w, 0, 1));
      } else was[side] = null;
      const before = added[side];
      joints.forEach((j, n) => {
        before[n]! += clamp(want[n]! - before[n]!, -QUICK, QUICK);
        pose[j]! += before[n]!;
      });
    }
  }
}
