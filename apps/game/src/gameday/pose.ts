/**
 * How a player holds himself: a pose is a short row of joint angles, and poses are mixed into each other.
 * Angles in radians. "Flex" swings a limb forward, "Out" away from the body.
 */
import { DEG, clamp } from "./math.js";

const JOINTS = [
  "pelvisPitch", "pelvisRoll", "pelvisYaw", "bellyPitch", "bellyRoll", "bellyYaw", "chestPitch", "chestRoll", "chestYaw", "headPitch", "headYaw",
  "armLFlex", "armLOut", "armLTwist", "elbowL", "armRFlex", "armROut", "armRTwist", "elbowR",
  "thighLFlex", "thighLOut", "thighLTwist", "kneeL", "footL", "thighRFlex", "thighROut", "thighRTwist", "kneeR", "footR",
] as const;
export type Joint = (typeof JOINTS)[number];
export type Pose = Float32Array;

/** How many numbers a pose has, and the place of each joint in it. */
export const SIZE = JOINTS.length;
export const J = Object.fromEntries(JOINTS.map((name, i) => [name, i])) as Record<Joint, number>;

/** A pose from the angles that are not zero, in degrees. */
const pose = (angles: Partial<Record<Joint, number>>): Pose => {
  const out = new Float32Array(SIZE);
  for (const [name, a] of Object.entries(angles)) out[J[name as Joint]] = a * DEG;
  return out;
};
export const mix = (a: Pose, b: Pose, t: number): Pose => a.map((x, i) => x + (b[i]! - x) * t);

const OTHER_SIDE = JOINTS.map((name) => {
  const swapped = name.replace(/([LR])(Flex|Out|Twist)?$/, (_, side: string, rest: string | undefined) => (side === "L" ? "R" : "L") + (rest ?? ""));
  return J[swapped as Joint] ?? J[name];
});
const TURNS = JOINTS.map((name) => (/^(pelvis|belly|chest|head)(Roll|Yaw)/.test(name) ? -1 : 1));
/** The same pose with left and right changed over. */
export const mirror = (a: Pose): Pose => a.map((_, i) => a[OTHER_SIDE[i]!]! * TURNS[i]!);

// ---- poses he holds

export const STAND = pose({ armLFlex: 4, armLOut: 9, elbowL: 14, armRFlex: 4, armROut: 9, elbowR: 14, thighLOut: 5, thighROut: 5, thighLFlex: 3, kneeL: 5, footL: 2, thighRFlex: 3, kneeR: 5, footR: 2 });
export const HANDS_ON_HIPS = pose({ pelvisPitch: 4, chestPitch: 3, armLFlex: -14, armLOut: 38, armLTwist: -30, elbowL: 88, armRFlex: -14, armROut: 38, armRTwist: -30, elbowR: 88, thighLOut: 8, thighROut: 8, thighLFlex: 2, kneeL: 4, thighRFlex: 2, kneeR: 4 });
export const HANDS_ON_KNEES = pose({ pelvisPitch: 38, bellyPitch: 12, chestPitch: 6, headPitch: -38, armLFlex: 62, armLOut: 14, elbowL: 14, armRFlex: 62, armROut: 14, elbowR: 14, thighLFlex: 66, thighLOut: 10, kneeL: 40, footL: 10, thighRFlex: 66, thighROut: 10, kneeR: 40, footR: 10 });
/** Knees bent, hands up, ready to go either way. */
export const READY = pose({ pelvisPitch: 26, bellyPitch: 8, chestPitch: 6, headPitch: -26, armLFlex: 28, armLOut: 12, elbowL: 62, armRFlex: 28, armROut: 12, elbowR: 62, thighLFlex: 62, thighLOut: 11, kneeL: 52, footL: 16, thighRFlex: 62, thighROut: 11, kneeR: 52, footR: 16 });
/** A lineman with a hand on the ground. */
export const THREE_POINT = pose({ pelvisPitch: 66, bellyPitch: 12, chestPitch: 6, headPitch: -52, armRFlex: 84, armROut: -4, elbowR: 4, armLFlex: 58, armLOut: 10, elbowL: 62, thighLFlex: 112, thighLOut: 14, kneeL: 88, footL: 26, thighRFlex: 96, thighROut: 14, kneeR: 98, footR: 14 });
/** A receiver, one foot forward. */
export const SPLIT = pose({ pelvisPitch: 20, bellyPitch: 6, chestPitch: 5, headPitch: -18, armLFlex: 14, armLOut: 10, elbowL: 46, armRFlex: 22, armROut: 10, elbowR: 60, thighLFlex: 48, thighLOut: 4, kneeL: 34, footL: 10, thighRFlex: 4, thighROut: 4, kneeR: 34, footR: -4 });
/** A quarterback waiting for the snap: hands out in front of him in the shotgun, low behind the center. */
export const GUN = pose({ pelvisPitch: 16, bellyPitch: 5, chestPitch: 3, headPitch: -14, armLFlex: 46, armLOut: 2, elbowL: 42, armRFlex: 46, armROut: 2, elbowR: 42, thighLFlex: 36, thighLOut: 9, kneeL: 32, footL: 10, thighRFlex: 36, thighROut: 9, kneeR: 32, footR: 10 });
export const UNDER_CENTER = pose({ pelvisPitch: 34, bellyPitch: 8, chestPitch: 4, headPitch: -36, armLFlex: 62, armLOut: -4, elbowL: 22, armRFlex: 62, armROut: -4, elbowR: 22, thighLFlex: 62, thighLOut: 12, kneeL: 46, footL: 14, thighRFlex: 62, thighROut: 12, kneeR: 46, footR: 14 });

/** The ball at his chest, turned side-on to throw. */
export const HOLD = pose({ pelvisPitch: 9, pelvisYaw: -34, bellyYaw: -14, chestYaw: -10, chestPitch: 4, headYaw: 52, headPitch: -4, armLFlex: 48, armLOut: 6, elbowL: 100, armRFlex: 44, armROut: 12, elbowR: 118, thighLFlex: 30, thighLOut: 10, kneeL: 26, footL: 6, thighRFlex: 18, thighROut: 12, kneeR: 28, footR: 10 });
export const COCK = pose({ pelvisPitch: 4, pelvisYaw: -52, bellyYaw: -20, chestYaw: -16, chestPitch: -6, headYaw: 78, headPitch: -4, armLFlex: 78, armLOut: 34, elbowL: 40, armRFlex: 60, armROut: 84, armRTwist: -70, elbowR: 100, thighLFlex: 40, thighLOut: 12, kneeL: 22, footL: 0, thighRFlex: 10, thighROut: 14, kneeR: 34, footR: 8 });
export const RELEASE = pose({ pelvisPitch: 14, pelvisYaw: 16, bellyYaw: 8, chestYaw: 8, chestPitch: 10, headYaw: -24, headPitch: -10, armLFlex: 12, armLOut: 14, elbowL: 92, armRFlex: 158, armROut: 22, elbowR: 16, thighLFlex: 44, thighLOut: 6, kneeL: 30, footL: 6, thighRFlex: -14, thighROut: 8, kneeR: 22, footR: -18 });
export const FOLLOW = pose({ pelvisPitch: 24, pelvisYaw: 40, bellyYaw: 14, chestYaw: 12, chestPitch: 16, headYaw: -52, headPitch: -22, armLFlex: -8, armLOut: 16, elbowL: 80, armRFlex: 66, armROut: -26, elbowR: 20, thighLFlex: 48, thighLOut: 4, kneeL: 34, footL: 6, thighRFlex: 4, thighROut: 6, kneeR: 58, footR: -10 });
/** Holding the ball out for a runner to take. */
export const HAND_OFF = pose({ pelvisPitch: 20, bellyPitch: 6, chestPitch: 6, headPitch: -16, armLFlex: 34, armLOut: 6, elbowL: 84, armRFlex: 66, armROut: 10, elbowR: 24, thighLFlex: 40, thighLOut: 10, kneeL: 34, footL: 8, thighRFlex: 26, thighROut: 10, kneeR: 34, footR: 8 });

/** Hands inside another man's shoulders, legs driving. */
export const ENGAGE = pose({ pelvisPitch: 26, bellyPitch: 6, chestPitch: 2, headPitch: -24, armLFlex: 74, armLOut: 6, elbowL: 34, armRFlex: 74, armROut: 6, elbowR: 34, thighLFlex: 60, thighLOut: 14, kneeL: 48, footL: 14, thighRFlex: 44, thighROut: 14, kneeR: 50, footR: 12 });
export const PASS_SET = pose({ pelvisPitch: 14, bellyPitch: 3, headPitch: -10, armLFlex: 52, armLOut: 8, elbowL: 78, armRFlex: 52, armROut: 8, elbowR: 78, thighLFlex: 56, thighLOut: 18, kneeL: 58, footL: 18, thighRFlex: 56, thighROut: 18, kneeR: 58, footR: 18 });
/** Both hands up for a ball at his face, or low in front of him. */
export const REACH = pose({ pelvisPitch: 6, chestPitch: -4, headPitch: -8, armLFlex: 112, armLOut: 4, elbowL: 30, armRFlex: 112, armROut: 4, elbowR: 30 });
export const STRETCH = pose({ pelvisPitch: 18, chestPitch: -6, headPitch: -26, armLFlex: 160, armLOut: 8, elbowL: 6, armRFlex: 160, armROut: 8, elbowR: 6 });
/** One arm up to knock a ball away. */
export const SWAT = pose({ pelvisPitch: 8, chestPitch: -6, headPitch: -16, armLFlex: 30, armLOut: 30, elbowL: 50, armRFlex: 168, armROut: 6, elbowR: 4 });
export const WRAP = pose({ pelvisPitch: 46, bellyPitch: 14, chestPitch: 6, headPitch: -42, armLFlex: 92, armLOut: 40, elbowL: 40, armRFlex: 92, armROut: 40, elbowR: 40, thighLFlex: 66, thighLOut: 10, kneeL: 40, footL: 6, thighRFlex: -6, thighROut: 8, kneeR: 40, footR: -20 });
export const DOWN = pose({ pelvisPitch: 84, bellyPitch: 6, chestPitch: 2, headPitch: -14, armLFlex: 120, armLOut: 34, elbowL: 60, armRFlex: 40, armROut: 24, elbowR: 96, thighLFlex: 34, thighLOut: 14, kneeL: 62, footL: -20, thighRFlex: 6, thighROut: 10, kneeR: 28, footR: -30 });
/** On his back. */
export const FLAT = pose({ pelvisPitch: -84, bellyPitch: 4, chestPitch: 6, headPitch: 14, armLFlex: 30, armLOut: 52, elbowL: 40, armRFlex: 44, armROut: 46, elbowR: 60, thighLFlex: 40, thighLOut: 12, kneeL: 66, footL: 10, thighRFlex: 14, thighROut: 14, kneeR: 24, footR: 0 });
export const KNEEL = pose({ pelvisPitch: 34, bellyPitch: 10, headPitch: -26, armLFlex: 58, armLOut: 12, elbowL: 30, armRFlex: 40, armROut: 14, elbowR: 40, thighLFlex: 104, thighLOut: 10, kneeL: 84, footL: 14, thighRFlex: 26, thighROut: 8, kneeR: 96, footR: -26 });
export const ARMS_UP = pose({ armLFlex: 172, armLOut: 10, elbowL: 6, armRFlex: 172, armROut: 10, elbowR: 6, thighLOut: 6, thighROut: 6, headPitch: -8 });

/** An official's arms for a pass nobody caught: crossed low in front of him, and spread. */
export const CROSSED = pose({ chestPitch: 5, armLFlex: 44, armLOut: -24, elbowL: 12, armRFlex: 44, armROut: -24, elbowR: 12, thighLOut: 6, thighROut: 6 });
export const SPREAD = pose({ armLFlex: 8, armLOut: 82, elbowL: 6, armRFlex: 8, armROut: 82, elbowR: 6, thighLOut: 6, thighROut: 6 });

/** The holder of a place kick: one knee down, a hand for the ball. */
export const HOLDER = pose({ pelvisPitch: 34, bellyPitch: 16, chestPitch: 10, headPitch: -24, armLFlex: 74, armLOut: 10, elbowL: 8, armRFlex: 60, armROut: 8, elbowR: 40, thighLFlex: 108, thighLOut: 16, kneeL: 92, footL: 14, thighRFlex: 34, thighROut: 12, kneeR: 112, footR: -26 });
/** A kick with the right foot: the leg drawn back, and swung through. */
export const DRAWN_BACK = pose({ pelvisPitch: 12, pelvisYaw: -18, chestYaw: 24, chestPitch: 4, headPitch: -18, armLFlex: 40, armLOut: 74, elbowL: 16, armRFlex: -30, armROut: 24, elbowR: 24, thighLFlex: 26, thighLOut: 4, kneeL: 22, footL: 6, thighRFlex: -34, thighROut: 14, kneeR: 92, footR: -34 });
export const KICKED = pose({ pelvisPitch: -14, pelvisYaw: 26, chestYaw: -22, chestPitch: 16, headPitch: -6, armLFlex: 52, armLOut: 40, elbowL: 20, armRFlex: -18, armROut: 52, elbowR: 14, thighLFlex: -4, thighLOut: 2, kneeL: 10, footL: -26, thighRFlex: 104, thighROut: 2, kneeR: 10, footR: -34 });
/** The ball held out over his right foot. */
export const PUNTER = pose({ pelvisPitch: 12, bellyPitch: 4, chestPitch: 4, headPitch: -20, armLFlex: 48, armLOut: 4, elbowL: 34, armRFlex: 62, armROut: 4, elbowR: 10, thighLFlex: 22, thighLOut: 5, kneeL: 20, footL: 4, thighRFlex: 12, thighROut: 5, kneeR: 22, footR: 0 });

/** The arms of a man with the ball under his right arm; and what "arms" means. */
export const TUCKED = pose({ armRFlex: 14, armROut: 8, elbowR: 112 });
export const RIGHT_ARM: readonly number[] = [J.armRFlex, J.armROut, J.armRTwist, J.elbowR];
export const ARMS: readonly number[] = [J.armLFlex, J.armLOut, J.armLTwist, J.elbowL, ...RIGHT_ARM];

// ---- running

/** Ten angles through one whole stride, from foot down to foot down, joined by a smooth curve. */
const curve = (points: readonly number[]) => (u: number): number => {
  const n = points.length;
  const x = (u - Math.floor(u)) * n;
  const i = Math.floor(x);
  const t = x - i;
  const [a, b, c, d] = [points[(i + n - 1) % n]!, points[i % n]!, points[(i + 1) % n]!, points[(i + 2) % n]!];
  return (b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))) * DEG;
};
interface Gait { hip: (u: number) => number; knee: (u: number) => number; foot: (u: number) => number }
// A foot comes down at 0 and leaves the grass at about .21 of a stride in a sprint, .33 at a jog and .6 at a walk.
const SPRINT: Gait = { hip: curve([31, 5, -25, -31, -9, 29, 61, 74, 67, 48]), knee: curve([17, 35, 21, 34, 84, 122, 112, 74, 33, 15]), foot: curve([4, 15, -18, -34, -14, 4, 8, 10, 10, 8]) };
const JOG: Gait = { hip: curve([28, 15, -3, -19, -15, 8, 31, 43, 44, 38]), knee: curve([14, 32, 27, 16, 38, 70, 78, 55, 26, 12]), foot: curve([4, 16, 12, -12, -20, -6, 2, 6, 6, 6]) };
const WALK: Gait = { hip: curve([24, 17, 8, -1, -9, -16, -14, 6, 23, 27]), knee: curve([5, 15, 13, 8, 6, 14, 36, 56, 38, 11]), foot: curve([2, 4, 6, 8, 6, -8, -14, 0, 4, 4]) };

const STRIDES = [[0, 0.55], [1.5, 1.45], [2.5, 1.85], [4.5, 2.55], [7, 3.6], [9.5, 4.6]] as const;
/** Yards covered in one whole stride (left and right), at a speed in yards a second. */
export function stride(v: number): number {
  for (let i = 1; i < STRIDES.length; i++) {
    const [b, y] = STRIDES[i]!;
    const [a, x] = STRIDES[i - 1]!;
    if (v < b) return x + ((y - x) * (v - a)) / (b - a);
  }
  return STRIDES[STRIDES.length - 1]![1];
}

/** A walk or a slow jog, made by hand. */
function stroll(phase: number, v: number): Pose {
  const out = new Float32Array(SIZE);
  const jogs = v < 1.5 ? 0 : Math.min(1, (v - 1.5) / 2.2);
  const small = v < 1.5 ? 0.35 + (0.65 * v) / 1.5 : 1;
  const joint = (u: number, part: keyof Gait): number => {
    const walks = WALK[part](u) * small;
    return walks + (JOG[part](u) - walks) * jogs;
  };
  const swing = Math.cos(2 * Math.PI * (phase - 0.03)) * small;
  const loose = 0.25 + 0.75 * jogs;
  const lean = (3 + 7 * jogs) * DEG;
  out[J.thighLFlex] = joint(phase, "hip") + lean * 0.7;
  out[J.kneeL] = joint(phase, "knee") + 3 * DEG;
  out[J.footL] = joint(phase, "foot");
  out[J.thighRFlex] = joint(phase + 0.5, "hip") + lean * 0.7;
  out[J.kneeR] = joint(phase + 0.5, "knee") + 3 * DEG;
  out[J.footR] = joint(phase + 0.5, "foot");
  out[J.thighLOut] = out[J.thighROut] = 2.5 * DEG;
  out[J.pelvisPitch] = lean * 0.7;
  out[J.bellyPitch] = out[J.chestPitch] = lean * 0.3;
  out[J.headPitch] = -lean * 1.1;
  // the arms go against the legs, the shoulders with the arms
  const arm = (12 + 22 * jogs) * DEG;
  out[J.armLFlex] = -4 * DEG * jogs - swing * arm;
  out[J.armRFlex] = -4 * DEG * jogs + swing * arm;
  out[J.armLOut] = out[J.armROut] = (9 + 5 * jogs) * DEG;
  out[J.elbowL] = (22 + 54 * jogs - swing * 16) * DEG;
  out[J.elbowR] = (22 + 54 * jogs + swing * 16) * DEG;
  out[J.pelvisYaw] = -swing * 7 * loose * DEG;
  out[J.chestYaw] = swing * 16 * loose * DEG;
  out[J.headYaw] = -swing * 8 * loose * DEG;
  out[J.pelvisRoll] = Math.sin(2 * Math.PI * phase) * 3 * loose * DEG;
  out[J.chestRoll] = -out[J.pelvisRoll]!;
  return out;
}

type Rows = readonly (readonly number[])[];
/** Something a man does once, as a real one did it: 30 poses a second. */
export interface Take {
  /** The joints' angles in tenths of a degree, in the joints' order. */
  poses: Rows;
  /**
   * How far his hips have come since the first pose, in millimeters of the usual body, to his right and ahead of the way he faced
   * then: whatever he lies or pushes himself up on stays where it is.
   */
  way: Rows;
  /** How far he has turned to his left since then, in tenths of a degree. It is not in the poses. */
  face: readonly number[];
  /** The numbers of the poses where a part of it ends. */
  marks: Readonly<Record<string, number>>;
}
/** Real movement, as `movement.json` of the picture pack has it. */
export interface Movement {
  joints: readonly string[];
  /**
   * Strides, each with a row for every joint, in the joints' order: its mean and then the cosine and sine of each of its waves.
   * A run, a start, and the steps of a man who pushes another one.
   */
  waves: number;
  gaits: Readonly<Record<"run" | "drive" | "push", Rows>>;
  /**
   * `stand`: he stands about and looks around. `tackle`: he leaves the ground, lies on his front, gets up (leaves, down, rises, up).
   * `hit`: somebody runs into him, he goes down on his back and gets up (down, rises, up). `throw`: with the ball at his chest, drawn
   * back, let go, followed through, upright (held, back, gone, through, up). `catch`: his hands up for it, on it, and in with it (up, has, face, in).
   */
  acts: Readonly<Record<"stand" | "tackle" | "hit" | "throw" | "catch", Take>>;
  /** A pass blocker in his stance, and a man ready to go either way: angles in tenths of a degree. */
  poses: Readonly<Record<"set" | "ready", readonly number[]>>;
}
const MARKS: Readonly<Record<keyof Movement["acts"], readonly string[]>> = {
  stand: [], tackle: ["leaves", "down", "rises", "up"], hit: ["down", "rises", "up"], throw: ["held", "back", "gone", "through", "up"], catch: ["up", "has", "face", "in"],
};
/** The movement as it was read, or an error when it is not for the joints we have or something of it is not there. */
export function checkMovement(movement: Movement): Movement {
  const { joints, waves, gaits, acts, poses } = movement;
  if (joints.join() !== JOINTS.join()) throw new Error(`the movement is for other joints: ${joints.join(", ")}`);
  for (const gait of ["run", "drive", "push"] as const) {
    const rows = gaits[gait];
    if (rows?.length !== SIZE || rows.some((row) => row.length !== 1 + 2 * waves)) throw new Error(`the movement does not have a whole row for every joint of "${gait}"`);
  }
  for (const [name, marks] of Object.entries(MARKS) as [keyof Movement["acts"], readonly string[]][]) {
    const act = acts?.[name];
    const n = act?.poses.length ?? 0;
    if (act === undefined || n < 2 || act.way.length !== n || act.face.length !== n || act.poses.some((row) => row.length !== SIZE)) throw new Error(`the movement does not have all of "${name}"`);
    if (marks.some((mark, i) => !(act.marks[mark]! >= (i === 0 ? 0 : act.marks[marks[i - 1]!]!) && act.marks[mark]! < n))) throw new Error(`the marks of "${name}" are not in order`);
  }
  for (const name of ["set", "ready"] as const) if (poses?.[name]?.length !== SIZE) throw new Error(`the movement does not have the pose "${name}"`);
  return movement;
}

/** How much of a stride a foot is down in the run as it was taken. */
const DOWN_THEN = 0.31;
const LEAN: readonly number[] = [J.pelvisPitch, J.bellyPitch, J.chestPitch, J.headPitch];
/** A pose out of a real stride: `size` is how large its swings are next to the real ones, `lean` the same for how far he bends over. */
function strides(rows: Rows, u: number, size: number, lean: number): Pose {
  const out = new Float32Array(SIZE);
  rows.forEach((row, j) => {
    let swings = 0;
    for (let at = 1; at < row.length; at += 2) {
      const angle = 2 * Math.PI * ((at + 1) / 2) * u;
      swings += row[at]! * Math.cos(angle) + row[at + 1]! * Math.sin(angle);
    }
    out[j] = row[0]! * (LEAN.includes(j) ? lean : 1) + swings * size;
  });
  // the push off his toes
  for (const [j, at] of [[J.footL, 0.35], [J.footR, 0.85]] as const) {
    const d = u - at - Math.round(u - at);
    out[j]! -= 30 * DEG * size * Math.exp(-(d * d) / 0.0072);
  }
  return out;
}

/**
 * Walking, jogging or sprinting: `phase` counts strides, `v` is his speed in yards a second, `starts` (0 to 1) how much he is
 * still getting under way: bent low, driving.
 */
export type Run = (phase: number, v: number, starts?: number) => Pose;
/** The run of a movement. */
export function runner({ gaits }: Movement): Run {
  return (phase, v, starts = 0) => {
    const real = clamp((v - 1.8) / 1.7, 0, 1);
    if (real <= 0) return stroll(phase, v);
    // the faster he is, the shorter a foot is down
    const down = v < 4.5 ? 0.33 : 0.33 - 0.115 * clamp((v - 4.5) / 4, 0, 1);
    const u = phase + (DOWN_THEN - down) * 1.05 * Math.sin(2 * Math.PI * phase) ** 2;
    const fast = strides(gaits.run, u, 0.62 + 0.38 * clamp((v - 2) / 3, 0, 1) + 0.1 * clamp((v - 6) / 3, 0, 1), 0.55 + 0.25 * clamp((v - 2) / 4, 0, 1));
    const out = starts > 0 ? mix(fast, strides(gaits.drive, phase, 1, 1), starts) : fast;
    return real < 1 ? mix(stroll(phase, v), out, real) : out;
  };
}

/** What a man's body is moved by, out of a movement. */
export interface Moves {
  run: Run;
}
export const movesOf = (movement: Movement): Moves => ({ run: runner(movement) });

/** Small quick steps under a held pose: a backpedal, a slide, a drive. */
export function steps(base: Pose, phase: number, size: number): Pose {
  const out = Float32Array.from(base);
  const a = Math.sin(2 * Math.PI * phase);
  const left = Math.max(0, a);
  const right = Math.max(0, -a);
  const k = size * DEG;
  out[J.thighLFlex]! += (a * 16 + left * 10) * k;
  out[J.kneeL]! += left * 34 * k;
  out[J.thighRFlex]! += (-a * 16 + right * 10) * k;
  out[J.kneeR]! += right * 34 * k;
  out[J.armLFlex]! -= a * 10 * k;
  out[J.armRFlex]! += a * 10 * k;
  out[J.pelvisRoll]! += a * 2.5 * k;
  return out;
}
