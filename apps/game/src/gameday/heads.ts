/**
 * Two helmets in one place. Bodies are worked out without knowing of each other (`body.ts`), and men who push each other
 * drive with their heads down: where two helmets would go into each other, both men bend aside at the waist, each to his
 * own left or each to his own right, and the helmets pass.
 */
import type { Gripped } from "./grip.js";
import { blur, clamp } from "./math.js";
import { J, SIZE } from "./pose.js";
import { YARD, carry, type Vec } from "./skeleton.js";

/** The middle of the helmet on a man as he was modeled, and from one to the other when two of them touch (meters). */
const MIDDLE: Vec = [0, 0.02, 1.72];
const TOUCH = 0.27;
/** Men closer than the first or farther than the second (yards) are not looked at: they lie on each other, or do not reach. */
const APART = [0.35, 1.8] as const;
/** The most that waist and chest each bend aside for it (radians). */
const MOST = 0.16;
/** To change over from one side to the other costs as much as this many moments of bending the whole way. */
const CHANGES = 20;

function head({ figure: f, skeleton }: Gripped, i: number, bones: Float32Array): Vec {
  skeleton.local(f.poses.subarray(i * SIZE, (i + 1) * SIZE), bones);
  return skeleton.place(carry(bones, skeleton.bone.head, ...MIDDLE), f.x[i]!, f.y[i]!, f.turn[i]!, f.size, f.lift[i]!);
}

/**
 * Which side of each other two helmets pass at every moment (1: each to his own left, -1: to his right). `wants` is how far
 * apart they have to be, seen along the line between the men, and `beside` how far they are. It is the way through the
 * whole play on which they bend the least in all; changing over is the dearer the more the helmets are level with each other.
 */
function sides(wants: Float32Array, beside: Float32Array): Int8Array {
  const { length } = wants;
  const cost = (i: number, side: number): number => Math.max(0, wants[i]! - side * beside[i]!);
  // the cheapest way to every moment that ends on the left and on the right, and whether it changed over to get there
  let [left, right] = [0, 0];
  const changed = [new Uint8Array(length), new Uint8Array(length)] as const;
  for (let i = 0; i < length; i++) {
    const over = CHANGES * wants[i]!;
    const [l, r] = [Math.min(left, right + over), Math.min(right, left + over)];
    changed[0][i] = l < left ? 1 : 0;
    changed[1][i] = r < right ? 1 : 0;
    [left, right] = [l + cost(i, 1), r + cost(i, -1)];
  }
  const out = new Int8Array(length);
  let side = left <= right ? 1 : -1;
  for (let i = length - 1; i >= 0; i--) {
    out[i] = side;
    if (changed[side === 1 ? 0 : 1][i] === 1) side = -side;
  }
  return out;
}

/** At every moment, how far the two have to take their helmets to their own left so that they pass (meters, both together; to their right below 0). */
export function passing(a: Gripped, b: Gripped): Float32Array {
  const { length } = a.figure;
  const bones = new Float32Array(a.skeleton.count * 12);
  const beside = new Float32Array(length);
  const wants = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const [dx, dy] = [b.figure.x[i]! - a.figure.x[i]!, b.figure.y[i]! - a.figure.y[i]!];
    const far = Math.hypot(dx, dy);
    if (far < APART[0] || far > APART[1]) continue;
    const [p, q] = [head(a, i, bones), head(b, i, bones)];
    const [x, y, z] = [(p[0] - q[0]) * YARD, (p[1] - q[1]) * YARD, (p[2] - q[2]) * YARD];
    // along the line from one man to the other; and across it, to the left of both
    const along = (x * dx + y * dy) / far;
    wants[i] = Math.sqrt(Math.max(0, TOUCH * TOUCH - along * along - z * z));
    beside[i] = (y * dx - x * dy) / far;
  }
  const side = sides(wants, beside);
  const by = wants.map((w, i) => (w === 0 ? 0 : side[i]! * Math.max(0, w - side[i]! * beside[i]!)));
  if (by.every((v) => v === 0)) return by;
  // he bends a little before he has to, and gently
  const most = (sign: number, i: number): number => by.subarray(Math.max(0, i - 5), i + 6).reduce((m, v) => Math.max(m, sign * v), 0);
  return blur(by.map((_, i) => most(1, i) - most(-1, i)), 4);
}

/**
 * How far a man goes to his left altogether. `mine` is what each man he pushes asks of the two of them, and `theirs` everything
 * that is asked of that man: whoever has two men on him leaves the way around to them, or he would have to go both ways.
 */
export function asked(mine: readonly Float32Array[], theirs: readonly (readonly Float32Array[])[], length: number): Float32Array {
  const load = (all: readonly Float32Array[], but: Float32Array, i: number): number => all.reduce((sum, by) => (by === but ? sum : sum + Math.abs(by[i]!)), 0.02);
  const out = new Float32Array(length);
  mine.forEach((by, n) => {
    for (let i = 0; i < length; i++) {
      if (by[i] === 0) continue;
      const [me, him] = [load(mine, by, i), load(theirs[n]!, by, i)];
      out[i]! += (by[i]! * him) / (me + him);
    }
  });
  return out;
}

/** Bends a man aside in his figure's poses, so that his helmet goes `by` meters to his left. */
export function lean(me: Gripped, by: Float32Array): void {
  const { figure, skeleton } = me;
  const bones = new Float32Array(skeleton.count * 12);
  const tried = new Float32Array(SIZE);
  const x = (pose: Float32Array): number => carry(skeleton.local(pose, bones), skeleton.bone.head, ...MIDDLE)[0];
  for (let i = 0; i < figure.length; i++) {
    if (Math.abs(by[i]!) < 0.001) continue;
    const pose = figure.poses.subarray(i * SIZE, (i + 1) * SIZE);
    tried.set(pose);
    tried[J.bellyRoll]! -= 0.1;
    tried[J.chestRoll]! -= 0.1;
    // how far to his left a radian of both takes it
    const goes = Math.max(0.3, (x(pose) - x(tried)) / 0.1);
    const roll = clamp(by[i]! / figure.size / goes, -MOST, MOST);
    pose[J.bellyRoll]! -= roll;
    pose[J.chestRoll]! -= roll;
  }
}
