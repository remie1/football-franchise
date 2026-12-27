/**
 * Hands on another man. A body is worked out without knowing of the others (`body.ts`); afterwards, wherever a man has
 * his hands on one, his arms are turned so that they are there: on his chest as blockers do it, or round his hips as a
 * tackler does. Only the arms change.
 */
import type { Figure, Hold, Track } from "./body.js";
import { DEG, clamp, ease, lerp, wrap } from "./math.js";
import { J, SIZE } from "./pose.js";
import { YARD, carry, cross, dot, unit, type Skeleton, type Side, type Vec } from "./skeleton.js";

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
/** So far to the side of where his chest points a hold still shows fully, and from here on not at all (radians). */
const ASIDE = { all: 60 * DEG, none: 95 * DEG } as const;
/** From one moment to the next: the most a hold moves a hand (meters; as he lets go, less), takes over of the elbow, and swings it round (radians). */
const QUICK = { hand: 0.1, off: 0.06, elbow: 0.1, swing: 9 * DEG } as const;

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

const apart = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The way from `b` to `a`. */
const from = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** The way an elbow stands out from an arm that points `along`: toward `to`, but only a little on from the way it `was`. */
function swung(along: Vec, was: Vec, to: Vec): Vec {
  const beside = (v: Vec): Vec => {
    const k = dot(v, along);
    return unit([v[0] - along[0] * k, v[1] - along[1] * k, v[2] - along[2] * k]);
  };
  const [a, b] = [beside(was), beside(to)];
  const turned = Math.atan2(dot(cross(a, b), along), dot(a, b));
  const by = clamp(turned, -QUICK.swing, QUICK.swing);
  const c = cross(along, a);
  return [0, 1, 2].map((e) => a[e]! * Math.cos(by) + c[e]! * Math.sin(by)) as Vec;
}
/** How far to the side of his chest a point is, seen from above; his chest points ahead when he stands and past his head when he lies on it. */
function asideOf(chest: Float32Array, bone: number, to: Vec): number {
  const [ax, ay] = [0, 4].map((r) => chest[bone * 12 + r + 1]! + chest[bone * 12 + r + 2]!) as [number, number];
  const middle = carry(chest, bone, 0, 0, CHEST.high);
  return Math.abs(wrap(Math.atan2(to[0] - middle[0], to[1] - middle[1]) - Math.atan2(ax, ay)));
}

/**
 * Brings his hands to the men he has them on, in his figure's poses. `of` is the other man, by his number in the play. A hand
 * goes from where the pose has it to where it belongs and back again on a way of its own, no faster than a hand can.
 */
export function grip(track: Track, figure: Figure, skeleton: Skeleton, of: (nth: number) => Gripped): void {
  const me: Gripped = { track, figure, skeleton };
  const mine = new Float32Array(skeleton.count * 12);
  const his = new Float32Array(skeleton.count * 12);
  const asked = new Float32Array(SIZE);
  /**
   * For each arm: how far its hand is from where the pose has it, how much of the elbow is the hold's, the way the elbow
   * stood out, and its last angles.
   */
  interface Arm { off: Vec; much: number; out: Vec | null; was: number[] | null }
  const free = (): Arm => ({ off: [0, 0, 0], much: 0, out: null, was: null });
  const arms: Record<Side, Arm> = { L: free(), R: free() };
  let front: Side = "R";
  let last: Hold = "chest";
  for (let i = 0; i < figure.length; i++) {
    const shows = track.holdOn[i]!;
    const hold = track.hold[i];
    const holds = shows > 0 && hold != null;
    if (!holds && arms.L.much === 0 && arms.R.much === 0) continue;
    const pose = figure.poses.subarray(i * SIZE, (i + 1) * SIZE);
    at(me, i, mine);
    let him: Gripped | undefined;
    if (holds) {
      him = of(track.on[i]!);
      at(him, i, his);
      if (hold === "hips" && (i === 0 || track.hold[i - 1] !== "hips")) front = frontHand(me, him, i);
      last = hold;
    }
    for (const side of SIDES) {
      const s = side === "L" ? -1 : 1;
      const arm = arms[side];
      const joints = JOINTS(side);
      const shoulder = carry(mine, skeleton.bone.chest, ...skeleton.jointOf(skeleton.bone[`arm${side}`]));
      const fore = skeleton.bone[`fore${side}`];
      const elbow = carry(mine, fore, ...skeleton.jointOf(fore));
      const hand = carry(mine, fore, ...skeleton.gripOf(side));
      let off: Vec = [0, 0, 0];
      let much = 0;
      if (him !== undefined) {
        const { bone, girth } = him.skeleton;
        const point: Vec = hold === "chest"
          ? carry(his, bone.chest, -s * CHEST.wide, CHEST.out + girth, CHEST.high)
          : carry(his, bone.pelvis, ...(side === front ? FRONT : BACK));
        const to = toOwn(me, i, toField(him, i, point));
        const short = apart(to, shoulder) - skeleton.armLong(side);
        much = shows * (1 - ease((short - SHORT.all) / (SHORT.none - SHORT.all))) * (1 - ease((asideOf(mine, skeleton.bone.chest, to) - ASIDE.all) / (ASIDE.none - ASIDE.all)));
        off = [(to[0] - hand[0]) * much, (to[1] - hand[1]) * much, (to[2] - hand[2]) * much];
      }
      const step: Vec = [off[0] - arm.off[0], off[1] - arm.off[1], off[2] - arm.off[2]];
      const k = Math.min(1, (much < arm.much ? QUICK.off : QUICK.hand) / (Math.hypot(...step) || 1));
      arm.off = [arm.off[0] + step[0] * k, arm.off[1] + step[1] * k, arm.off[2] + step[2] * k];
      arm.much += clamp(much - arm.much, -QUICK.elbow, QUICK.elbow);
      if (Math.hypot(...arm.off) < 0.002 && arm.much < 0.02) {
        arms[side] = free();
        continue;
      }
      // the elbow goes over from where the pose has it, too
      const [px, py, pz] = ELBOWS[last];
      const m = Math.max(0.03, arm.much);
      const pole: Vec = [lerp(elbow[0] - shoulder[0], s * px, m), lerp(elbow[1] - shoulder[1], py, m), lerp(elbow[2] - shoulder[2], pz, m)];
      const goes: Vec = [hand[0] + arm.off[0], hand[1] + arm.off[1], hand[2] + arm.off[2]];
      arm.out = swung(unit(from(goes, shoulder)), arm.out ?? from(elbow, shoulder), pole);
      asked.set(pose);
      skeleton.reach(asked, mine, side, goes, arm.out);
      arm.was = nearest(joints.map((j) => asked[j]!), arm.was ?? joints.map((j) => pose[j]!));
      joints.forEach((j, n) => (pose[j] = arm.was![n]!));
    }
  }
  // the same arm can be written in two ways, and whole turns apart: from moment to moment it is written the way it was
  for (const side of SIDES) {
    const joints = JOINTS(side);
    let was = joints.map((j) => figure.poses[j]!);
    for (let i = 1; i < figure.length; i++) {
      was = nearest(joints.map((j) => figure.poses[i * SIZE + j]!), was);
      joints.forEach((j, n) => (figure.poses[i * SIZE + j] = was[n]!));
    }
  }
}
