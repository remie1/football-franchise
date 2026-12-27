/**
 * One real game as the host hands it to the screens, for the Stadium's tests (ADR-108). It is the host's own league, seed
 * `iron`, the tenth team of LIST_TEAMS, its second game (NEW_FRANCHISE, ADVANCE twice, VIEW of the GAME window): you are
 * T10, the Miami Surf, at home to T11, the Boston Blizzard; 237 plays, 54 drives, 67 to 66 for you. `BONES` are the
 * fourteen of the bodies in the picture pack, and `MOVEMENT` is a stride of our own for the pack's `movement.json`; neither
 * file is in the repository.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { GameView } from "@ff/contracts";
import { J, type Joint, type Movement } from "../src/gameday/pose.js";
import type { Bone } from "../src/gameday/skeleton.js";

export const FILM = JSON.parse(gunzipSync(readFileSync(join(__dirname, "film.json.gz"))).toString("utf8")) as GameView;

type At = [number, number, number];
const bone = (name: string, parent: number, at: At, to: At): Bone & { to: At } => ({ name, parent, at, to });

export const BONES: Bone[] = [
  bone("pelvis", -1, [0, 0, 0.965], [0, -0.005, 1.085]), bone("belly", 0, [0, -0.005, 1.085], [0, -0.01, 1.29]),
  bone("chest", 1, [0, -0.01, 1.29], [0, -0.004, 1.515]), bone("head", 2, [0, -0.004, 1.515], [0, 0.018, 1.695]),
  bone("armL", 2, [-0.205, -0.012, 1.455], [-0.3866, -0.012, 1.2225]), bone("foreL", 4, [-0.3866, -0.012, 1.2225], [-0.6003, -0.012, 0.9491]),
  bone("thighL", 0, [-0.098, 0, 0.945], [-0.128, 0.012, 0.515]), bone("shinL", 6, [-0.128, 0.012, 0.515], [-0.142, -0.02, 0.095]),
  bone("footL", 7, [-0.142, -0.02, 0.095], [-0.158, 0.155, 0.032]),
  bone("armR", 2, [0.205, -0.012, 1.455], [0.3866, -0.012, 1.2225]), bone("foreR", 9, [0.3866, -0.012, 1.2225], [0.6003, -0.012, 0.9491]),
  bone("thighR", 0, [0.098, 0, 0.945], [0.128, 0.012, 0.515]), bone("shinR", 11, [0.128, 0.012, 0.515], [0.142, -0.02, 0.095]),
  bone("footR", 12, [0.142, -0.02, 0.095], [0.158, 0.155, 0.032]),
];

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
export const MOVEMENT: Movement = { joints: Object.keys(J), waves: 2, gaits: { run: rows(RUN), drive: rows(DRIVE) } };
