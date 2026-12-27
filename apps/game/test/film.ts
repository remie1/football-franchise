/**
 * One real game as the host hands it to the screens, for the Stadium's tests (ADR-108). It is the host's own league, seed
 * `iron`, the tenth team of LIST_TEAMS, its second game (NEW_FRANCHISE, ADVANCE twice, VIEW of the GAME window): you are
 * T10, the Miami Surf, at home to T11, the Boston Blizzard; 237 plays, 54 drives, 67 to 66 for you. `RIGS` are three bodies
 * with the fourteen bones of those in the picture pack, and `MOVEMENT` is movement of our own for the pack's `movement.json`;
 * none of those files is in the repository.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { GameView } from "@ff/contracts";
import { J, type Joint, type Movement, type Take } from "../src/gameday/pose.js";
import type { Bone, Rig, Rigs, Touch } from "../src/gameday/skeleton.js";

export const FILM = JSON.parse(gunzipSync(readFileSync(join(__dirname, "film.json.gz"))).toString("utf8")) as GameView;

type At = [number, number, number];
const bone = (name: string, parent: number, at: At, to: At): Bone & { to: At } => ({ name, parent, at, to });

const BONES: Bone[] = [
  bone("pelvis", -1, [0, 0, 0.965], [0, -0.005, 1.085]), bone("belly", 0, [0, -0.005, 1.085], [0, -0.01, 1.29]),
  bone("chest", 1, [0, -0.01, 1.29], [0, -0.004, 1.515]), bone("head", 2, [0, -0.004, 1.515], [0, 0.018, 1.695]),
  bone("armL", 2, [-0.205, -0.012, 1.455], [-0.3866, -0.012, 1.2225]), bone("foreL", 4, [-0.3866, -0.012, 1.2225], [-0.6003, -0.012, 0.9491]),
  bone("thighL", 0, [-0.098, 0, 0.945], [-0.128, 0.012, 0.515]), bone("shinL", 6, [-0.128, 0.012, 0.515], [-0.142, -0.02, 0.095]),
  bone("footL", 7, [-0.142, -0.02, 0.095], [-0.158, 0.155, 0.032]),
  bone("armR", 2, [0.205, -0.012, 1.455], [0.3866, -0.012, 1.2225]), bone("foreR", 9, [0.3866, -0.012, 1.2225], [0.6003, -0.012, 0.9491]),
  bone("thighR", 0, [0.098, 0, 0.945], [0.128, 0.012, 0.515]), bone("shinR", 11, [0.128, 0.012, 0.515], [0.142, -0.02, 0.095]),
  bone("footR", 12, [0.142, -0.02, 0.095], [0.158, 0.155, 0.032]),
];

/** What can touch the grass, by bone: soles, knees, elbows, hands, chest, hips, helmet. */
const N = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<string, number>;
const TOUCHES: Touch[] = [
  ...([["L", -1], ["R", 1]] as const).flatMap(([side, s]): Touch[] => [
    [N[`foot${side}`]!, s * 0.158, 0.17, 0], [N[`foot${side}`]!, s * 0.142, -0.07, 0], [N[`shin${side}`]!, s * 0.128, 0.05, 0.47],
    [N[`fore${side}`]!, s * 0.6, 0, 0.94], [N[`fore${side}`]!, s * 0.4, -0.04, 1.2],
  ]),
  [N["chest"]!, 0, 0.13, 1.35], [N["chest"]!, 0, -0.13, 1.35], [N["pelvis"]!, 0, 0.12, 0.95], [N["pelvis"]!, 0, -0.12, 0.95], [N["head"]!, 0, 0.15, 1.7], [N["head"]!, 0, -0.13, 1.72],
];
/** The big man's shoulders and hips are wider, and he was modeled heavier. */
const WIDER: Record<string, number> = { arm: 0.023, fore: 0.021, thigh: 0.014, shin: 0.018, foot: 0.024 };
const wider = ({ at: [x, y, z], ...b }: Bone): Bone => ({ ...b, at: [x + Math.sign(x) * (WIDER[b.name.slice(0, -1)] ?? 0), y, z] });
const LEAN: Rig = { bones: BONES, touches: TOUCHES, girth: 0.0095 };
export const RIGS: Rigs = { lean: LEAN, big: { bones: BONES.map(wider), touches: TOUCHES, girth: 0.0326 }, official: { ...LEAN, girth: 0 } };

/*
 * A runner's stride and start for the tests, made up by hand and no measurement of anybody: for the left side and the
 * middle of him, the mean and two waves of each angle that moves, in degrees (mean, cos, sin, cos of twice, sin of twice).
 */
type Waves = Partial<Record<Joint, readonly [number, number, number, number, number]>>;
const RUN: Waves = {
  pelvisPitch: [8, 0, 0, 2, 0], pelvisRoll: [0, 0, 4, 0, 0], pelvisYaw: [0, -8, 0, 0, 0], chestPitch: [5, 0, 0, 1, 1], chestYaw: [0, 14, 0, 0, 0], headPitch: [-10, 0, 0, 1, 0],
  armLFlex: [4, -38, 6, 0, 0], armLOut: [14, 0, 2, 0, 0], elbowL: [88, -14, 0, 0, 0],
  thighLFlex: [22, 6, -44, 3, 4], thighLOut: [3, 0, 0, 0, 0], kneeL: [62, -40, -22, -6, 8], footL: [-4, 8, -10, 2, 0],
};
const DRIVE: Waves = {
  ...RUN, pelvisPitch: [34, 0, 0, 2, 0], bellyPitch: [10, 0, 0, 0, 0], headPitch: [-34, 0, 0, 0, 0], thighLFlex: [46, 10, -38, 2, 2], kneeL: [68, -30, -26, -4, 4],
};
/** Every joint's row: the right side does what the left does half a stride later, so its odd waves change sign. */
function rows(waves: Waves): number[][] {
  return Object.keys(J).map((joint) => {
    const right = /R(Flex|Out|Twist)?$/.test(joint);
    const left = joint.replace(/R(Flex|Out|Twist)?$/, (_, rest: string | undefined) => `L${rest ?? ""}`) as Joint;
    const [mean, c1, s1, c2, s2] = waves[right ? left : (joint as Joint)] ?? [0, 0, 0, 0, 0];
    const odd = right ? -1 : 1;
    return [mean, c1 * odd, s1 * odd, c2, s2].map((degrees) => (degrees * Math.PI) / 180);
  });
}
/** A man who pushes another one: bent over, his hands up, short steps. */
const PUSH: Waves = {
  pelvisPitch: [36, 0, 0, 1, 0], bellyPitch: [24, 0, 0, 0, 0], chestPitch: [26, 0, 0, 0, 0], headPitch: [-40, 0, 0, 0, 0], pelvisRoll: [0, 0, 3, 0, 0], armLFlex: [44, -4, 0, 0, 0], armLOut: [40, 0, 0, 0, 0], elbowL: [80, 3, 0, 0, 0],
  thighLFlex: [58, 8, -26, 2, 2], thighLOut: [8, 0, 0, 0, 0], kneeL: [58, -18, -20, -4, 4], footL: [6, 4, -8, 0, 0],
};

/** The poses that an act of our own goes through, each with the number it has: the angles that are not zero, in degrees. */
type Through = readonly (readonly [nth: number, angles: Partial<Record<Joint, number>>])[];
const tenths = (angles: Partial<Record<Joint, number>>): number[] => (Object.keys(J) as Joint[]).map((joint) => (angles[joint] ?? 0) * 10);
/** `goes` is how far his hips have come at the end (millimeters to his right and ahead), `turns` how far he has turned (degrees to his left). */
function take(through: Through, marks: Record<string, number>, goes: readonly [number, number] = [0, 0], turns = 0): Take {
  const n = through.at(-1)![0] + 1;
  const poses = Array.from({ length: n }, (_, i) => {
    const e = Math.max(1, through.findIndex(([nth]) => nth >= i));
    const [[p, a], [q, b]] = [through[e - 1]!, through[e]!];
    const [from, to] = [tenths(a), tenths(b)];
    return from.map((v, j) => Math.round(v + ((to[j]! - v) * (i - p)) / (q - p)));
  });
  const part = (i: number, of: number): number => Math.round((of * i) / (n - 1));
  return { poses, way: poses.map((_, i) => goes.map((mm) => part(i, mm))), face: poses.map((_, i) => part(i, turns * 10)), marks };
}
const UP = { armLOut: 9, armROut: 9, elbowL: 14, elbowR: 14, thighLOut: 5, thighROut: 5, kneeL: 5, kneeR: 5 };
const LUNGE = { pelvisPitch: 40, bellyPitch: 14, headPitch: -40, armLFlex: 80, armLOut: 40, elbowL: 40, armRFlex: 80, armROut: 40, elbowR: 40, thighLFlex: 60, kneeL: 40, thighRFlex: -6, kneeR: 40 };
const FRONT = { pelvisPitch: 84, headPitch: -20, armLFlex: 110, armLOut: 34, elbowL: 60, armRFlex: 60, armROut: 24, elbowR: 90, thighLFlex: 20, kneeL: 40, kneeR: 30 };
const BACK = { pelvisPitch: -84, headPitch: 14, armLFlex: 30, armLOut: 50, elbowL: 40, armRFlex: 40, armROut: 46, elbowR: 60, thighLFlex: 40, kneeL: 60, kneeR: 24 };
const KNEE = { pelvisPitch: 34, bellyPitch: 10, headPitch: -26, armLFlex: 58, elbowL: 30, armRFlex: 40, elbowR: 40, thighLFlex: 104, kneeL: 84, thighRFlex: 26, kneeR: 96 };
const HELD = { pelvisPitch: 10, pelvisYaw: -80, headYaw: 60, armLFlex: 48, elbowL: 100, armRFlex: 44, armROut: 12, elbowR: 118, thighLFlex: 30, kneeL: 26, thighRFlex: 18, kneeR: 28 };
/** Beside the ball on his left foot, leaning away from it, his right leg swung out to it; and that leg up in front of him. */
const STRUCK = { pelvisPitch: -14, pelvisRoll: -22, bellyPitch: 24, chestPitch: 12, armLFlex: 40, armLOut: 70, armROut: 40, thighLFlex: 26, thighLOut: 20, kneeL: 66, footL: 28, thighRFlex: 28, thighROut: 14, kneeR: 40 };
const SWUNG = { pelvisPitch: -12, bellyPitch: 20, armLFlex: 50, armLOut: 60, armROut: 60, thighLFlex: -4, kneeL: 12, thighRFlex: 92, kneeR: 24 };
const DRAWN = { pelvisPitch: 6, pelvisRoll: -14, armLFlex: 60, armLOut: 70, armROut: 30, thighLFlex: 60, thighLOut: 20, kneeL: 56, thighRFlex: -26, thighROut: 20, kneeR: 76 };
const BENT = { bellyPitch: 40, headPitch: -40, armLOut: 45, elbowL: 100, armROut: 45, elbowR: 100, thighLFlex: 58, thighLOut: 26, kneeL: 80, footL: 30, thighRFlex: 50, thighROut: 28, kneeR: 78, footR: 28 };
export const MOVEMENT: Movement = {
  joints: Object.keys(J), waves: 2, gaits: { run: rows(RUN), drive: rows(DRIVE), push: rows(PUSH) },
  acts: {
    stand: take([[0, UP], [40, { ...UP, headYaw: 30, chestYaw: 8 }], [80, { ...UP, headYaw: -30 }]], {}, [40, 30]),
    tackle: take([[0, UP], [10, LUNGE], [36, FRONT], [47, FRONT], [80, KNEE], [120, UP]], { leaves: 10, down: 36, rises: 47, up: 118 }, [300, 1200], 14),
    hit: take([[0, UP], [26, BACK], [47, BACK], [90, KNEE], [132, UP]], { down: 26, rises: 47, up: 130 }, [-200, -700], 32),
    throw: take([[0, HELD], [22, HELD], [39, { ...HELD, armRFlex: 60, armROut: 84, armRTwist: -70, elbowR: 100 }], [47, { ...UP, pelvisYaw: 16, armRFlex: 158, elbowR: 16 }], [56, { ...UP, pelvisYaw: 50, pelvisPitch: 24, armRFlex: 60 }], [100, UP]],
      { held: 22, back: 39, gone: 47, through: 56, up: 96 }, [30, 1000], 30),
    catch: take([[0, UP], [8, { ...UP, armLFlex: 100, armRFlex: 100, elbowL: 40, elbowR: 40 }], [32, { ...UP, armLFlex: 120, armRFlex: 120, elbowL: 30, elbowR: 30, headPitch: -10 }], [78, { ...UP, armLFlex: 40, armRFlex: 30, elbowL: 90, elbowR: 100 }]],
      { up: 8, has: 32, face: 60, in: 75 }),
    kick: take([[0, { ...UP, thighLFlex: 40, kneeL: 90 }], [12, DRAWN], [17, STRUCK], [24, SWUNG], [40, UP]], { struck: 17, through: 24, up: 38 }, [-900, 900], 50),
    punt: take([[0, { ...UP, armLFlex: 40, armRFlex: 40, elbowL: 30, elbowR: 30 }], [28, { ...DRAWN, pelvisRoll: 0, armRFlex: 40 }], [33, { ...STRUCK, pelvisRoll: -8, thighRFlex: 60, kneeR: 20 }], [38, SWUNG], [46, UP]], { struck: 33, through: 38, up: 44 }, [0, 1750]),
  },
  poses: { set: tenths(BENT), ready: tenths({ ...BENT, pelvisPitch: 14 }) },
};
