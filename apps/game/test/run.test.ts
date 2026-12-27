/** Walking, jogging and sprinting (ADR-108, amendment 1, A3), with the tests' own stride in place of the pack's. */
import { describe, expect, it } from "vitest";
import { checkMovement, mirror, runner, type Pose } from "../src/gameday/pose.js";
import { MOVEMENT } from "./film.js";

const run = runner(MOVEMENT);
const PHASES = Array.from({ length: 41 }, (_, i) => i / 40 + 0.003);
const SPEEDS = [0.5, 1.6, 2.4, 3.2, 4.5, 6, 9];
const apart = (a: Pose, b: Pose): number => a.reduce((far, x, i) => Math.max(far, Math.abs(x - b[i]!)), 0);
/** The most any joint differs over all of the stride, for every speed and both ways of running. */
const most = (between: (phase: number, v: number, starts: number) => number): number =>
  Math.max(...SPEEDS.flatMap((v) => [0, 0.6].flatMap((starts) => PHASES.map((phase) => between(phase, v, starts)))));

describe("the run", () => {
  it("is the same again after one whole stride", () => {
    expect(most((p, v, s) => apart(run(p + 1, v, s), run(p, v, s)))).toBeLessThan(1e-4);
  });

  it("is its own mirror image half a stride later", () => {
    expect(most((p, v, s) => apart(run(p + 0.5, v, s), mirror(run(p, v, s))))).toBeLessThan(1e-4);
  });

  it("goes over from the walk made by hand into the stride without a jump", () => {
    let worst = 0;
    // a hundredth of a yard a second faster moves no joint by more than two degrees
    for (let v = 1.4; v < 4.2; v += 0.01) for (const p of PHASES) worst = Math.max(worst, apart(run(p, v), run(p, v + 0.01)));
    expect(worst).toBeLessThan(0.035);
  });

  it("refuses a movement that is for other joints, or has a row short", () => {
    const [first, second, ...rest] = MOVEMENT.joints as string[];
    expect(() => checkMovement({ ...MOVEMENT, joints: [second!, first!, ...rest] })).toThrow("other joints");
    expect(() => checkMovement({ ...MOVEMENT, gaits: { ...MOVEMENT.gaits, drive: MOVEMENT.gaits.drive.slice(1) } })).toThrow("a whole row");
    const { stand, ...others } = MOVEMENT.acts;
    expect(() => checkMovement({ ...MOVEMENT, acts: others as typeof MOVEMENT.acts })).toThrow('all of "stand"');
    expect(() => checkMovement({ ...MOVEMENT, acts: { ...others, stand, hit: { ...others.hit, marks: { ...others.hit.marks, down: 60 } } } })).toThrow('marks of "hit"');
    expect(() => checkMovement({ ...MOVEMENT, poses: { ...MOVEMENT.poses, set: [] } })).toThrow('the pose "set"');
    expect(checkMovement(MOVEMENT)).toBe(MOVEMENT);
  });
});
