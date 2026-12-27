/** How one man moves (ADR-108, amendment 1): the acts a real man did, played back, and the ground he covers in them. */
import type { GamePlay } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { readAct } from "../src/gameday/acts.js";
import { HZ, Track, embody, type Act, type Figure, type Frame, type Lay } from "../src/gameday/body.js";
import { DEG, wrap } from "../src/gameday/math.js";
import { ARMS, J, SIZE, STAND, mirror, movesOf, type Take } from "../src/gameday/pose.js";
import { YARD, skeletonsOf } from "../src/gameday/skeleton.js";
import { Staged } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";
import { limbs, type Limb } from "./limbs.js";

const moves = movesOf(MOVEMENT);
const skeletons = skeletonsOf(RIGS);
/** Up the field is along x, and the offense's right is toward y's near end. */
const LAY: Lay = { x: (u) => u, y: (r) => -r, about: 0 };

describe("an act that is read", () => {
  const row = (yaw: number): number[] => Array.from({ length: SIZE }, (_, j) => (j === J.pelvisYaw ? yaw * 10 : j === J.armLFlex ? 100 : 0));
  // the second row is written a whole turn and a bit from the first
  const take: Take = { poses: [row(-371), row(-1), row(9)], way: [[0, 0], [100, 500], [300, 700]], face: [0, 100, 300], marks: {} };
  const act = readAct(take);

  it("gives the pose, the way and the turn between two rows", () => {
    expect(act.pose(1.5)[J.pelvisYaw]! - act.pose(1)[J.pelvisYaw]!).toBeCloseTo(5 * DEG, 5);
    expect(act.way(1.5)[0]).toBeCloseTo(0.2, 6);
    expect(act.way(1.5)[1]).toBeCloseTo(0.6, 6);
    expect(act.face(1.5)).toBeCloseTo(20 * DEG, 6);
    expect(act.pose(7)).toEqual(act.pose(2));
  });

  it("never turns more than half way round from one row to the next", () => {
    expect(Math.abs(act.pose(1)[J.pelvisYaw]! - act.pose(0)[J.pelvisYaw]!)).toBeCloseTo(10 * DEG, 5);
    for (const name of ["stand", "tackle", "hit", "throw", "catch"] as const) {
      const one = moves.acts[name];
      for (let i = 1; i < one.length; i++) {
        const [a, b] = [one.pose(i - 1), one.pose(i)];
        for (let j = 0; j < SIZE; j++) expect(Math.abs(b[j]! - a[j]!), `${name} row ${i}`).toBeLessThanOrEqual(Math.PI);
      }
    }
  });

  it("is played the other way round with left and right changed over", () => {
    const [mine, other] = [act.pose(1.5), act.pose(1.5, true)];
    mirror(mine).forEach((v, j) => expect(other[j]).toBeCloseTo(v, 5));
    expect(other[J.armRFlex]).toBeCloseTo(mine[J.armLFlex]!, 6);
    expect(act.way(1.5, true)).toEqual([-act.way(1.5)[0], act.way(1.5)[1]]);
    expect(act.face(1.5, true)).toBeCloseTo(-act.face(1.5), 6);
  });
});

/** A man by himself: what he does at every moment, for some seconds, and where the staging has him. */
function man(own: number, parts: readonly { act: Act; seconds: number; k?: readonly [number, number]; goes?: number }[], facing = 0): Figure {
  const n = parts.reduce((sum, p) => sum + Math.round(p.seconds * HZ), 0);
  const track = new Track(n);
  let i = 0;
  let u = 0;
  for (const { act, seconds, k = [0, 0], goes = 0 } of parts) {
    const m = Math.round(seconds * HZ);
    for (let e = 0; e < m; e++, i++) {
      u += goes / HZ;
      track.u[i] = u;
      track.turn[i] = facing;
      track.act[i] = act;
      track.k[i] = k[0] + ((k[1] - k[0]) * e) / Math.max(1, m - 1);
      track.eyes[i] = Number.NaN;
    }
  }
  const frame: Frame = { set: STAND, body: "lean", size: 1, girth: 0.01, own };
  return embody(frame, track, skeletons.lean, moves, LAY, 0);
}
const sizeOf = (own: number): number => 0.985 + (own % 7) * 0.005;

describe("the ground he covers in an act", () => {
  for (const [name, act, up, take] of [["on his front", "fall", "rise", moves.acts.tackle], ["on his back", "floored", "sit up", moves.acts.hit]] as const) {
    it(`is added to the place where the staging holds him, ${name}`, () => {
      for (const own of [14, 15]) {
        const facing = 0.7;
        const other = own % 2 === 1;
        const f = man(own, [{ act, seconds: 0.5, k: [0, 1] }, { act, seconds: 0.5, k: [1, 2] }, { act: up, seconds: 2, k: [0, 1] }, { act: "stand", seconds: 1 }], facing);
        const { down, rises, up: stands } = take.marks;
        const spot = (row: number): [number, number] => {
          const [right, ahead] = take.way(row, other);
          const [right0, ahead0] = take.way(down!, other);
          const [dr, da] = [((right - right0) * sizeOf(own)) / YARD, ((ahead - ahead0) * sizeOf(own)) / YARD];
          const heading = facing - take.face(down!, other);
          return [Math.sin(heading) * dr + Math.cos(heading) * da, -Math.cos(heading) * dr + Math.sin(heading) * da];
        };
        // lying at rest, half up, and standing again: the sum of the staged place (none) and the act's own way
        for (const [t, row] of [[0.5 + 0.5 - 1 / HZ, rises!], [1 + 1, (rises! + stands!) / 2], [3, stands!], [3.9, stands!]] as const) {
          const i = Math.round(t * HZ);
          const [x, y] = spot(row);
          expect(Math.abs(f.x[i]! - x), `${own} ${t}`).toBeLessThan(0.03);
          expect(Math.abs(f.y[i]! - y), `${own} ${t}`).toBeLessThan(0.03);
          expect(wrap(f.turn[i]! - facing - take.face(row, other) + take.face(down!, other)), `${own} ${t}`).toBeCloseTo(0, 2);
        }
      }
    });
  }

  it("goes away again as he walks after a throw, with the ground he covers and never faster", () => {
    const f = man(14, [{ act: "pass", seconds: 0.3 }, { act: "pass", seconds: 1.5, k: [0.01, 4] }, { act: "stand", seconds: 0.5 }, { act: "run", seconds: 4, goes: 1.5 }]);
    const off = (i: number, walked: number): number => Math.hypot(f.x[i]! - walked, f.y[i]!);
    const thrown = Math.round(2.2 * HZ);
    const gained = off(thrown, 0);
    expect(gained).toBeGreaterThan(0.7);
    const starts = Math.round(2.3 * HZ);
    for (let i = starts + 20; i < f.length - 20; i++) {
      // the staged path is 1.5 yards a second from then on; what was gained goes at no more than a third of that
      const walked = ((i - starts + 1) * 1.5) / HZ;
      const before = off(i - 1, walked - 1.5 / HZ);
      expect(before - off(i, walked), `${i}`).toBeLessThan(((gained / 3) * 1.5 * 1.1) / HZ + 1e-4);
    }
    expect(off(f.length - 1, (f.length - starts) * (1.5 / HZ))).toBeLessThan(0.05);
  });

  it("is nothing for a man who throws on the run", () => {
    const f = man(14, [{ act: "pass", seconds: 1, goes: 4 }, { act: "pass", seconds: 1, k: [0.01, 4], goes: 4 }]);
    for (let i = 30; i < f.length - 30; i++) expect(Math.abs(f.x[i]! - (4 * (i + 1)) / HZ), `${i}`).toBeLessThan(0.05);
  });
});

describe("a man who goes down", () => {
  const f = man(14, [{ act: "stand", seconds: 1 }, { act: "fall", seconds: 1, k: [0, 2] }, { act: "rise", seconds: 2, k: [0, 1] }, { act: "stand", seconds: 1 }]);

  it("lets his name down with his head, and only then", () => {
    expect(f.drop[20]).toBeLessThan(0.01);
    expect(f.drop[Math.round(1.9 * HZ)]).toBeGreaterThan(1);
    expect(f.drop[f.length - 10]).toBeLessThan(0.01);
    for (let i = 1; i < f.length; i++) expect(Math.abs(f.drop[i]! - f.drop[i - 1]!), `${i}`).toBeLessThan(0.2);
  });

  it("lies on the grass, neither in it nor over it", () => {
    const m = new Float32Array(14 * 12);
    const i = Math.round(1.9 * HZ);
    skeletons.lean.local(f.poses.subarray(i * SIZE, (i + 1) * SIZE), m);
    expect(f.lift[i]! - skeletons.lean.lowest(m)).toBeCloseTo(0, 1);
  });
});

const squads = new Squads(FILM.men, FILM.plays);
const PLAYS = [0, 2, 4, 8, 13, 35, 42, 69, 90, 104, 146, 221];
const staged = (n: number): Staged => new Staged(FILM.plays[n] as GamePlay, squads, FILM.game.home.team, skeletons, moves);
const made = PLAYS.map(staged);
/** Meters a second, next to his hips: a kicking foot comes to about 15. */
const MOST = 18;

describe("the men of real plays", () => {
  it("move no limb faster than a man can, have none out of place between two moments, and no man jumps", () => {
    const fastest: Partial<Record<Limb, { by: number; what: string }>> = {};
    let turned = { by: 0, what: "" };
    let between = { by: 0, what: "" };
    let moved = { by: 0, what: "" };
    made.forEach((play, p) => {
      for (const [who, body] of play.bodies.entries()) {
        const f = play.figureOf(body);
        const at = (i: number): string => `play ${PLAYS[p]} man ${who} at ${(play.from + i / HZ).toFixed(2)} ${body.track.act[i - 1]} to ${body.track.act[i]}`;
        for (const { limb, at: i, by, off } of limbs(f, skeletons[body.frame.body])) {
          if (by * HZ > (fastest[limb]?.by ?? 0)) fastest[limb] = { by: by * HZ, what: `${limb} ${at(i)}` };
          if (off > between.by) between = { by: off, what: `${limb} ${at(i)}` };
        }
        for (let i = 1; i < f.length; i++) {
          const step = Math.hypot(f.x[i]! - f.x[i - 1]!, f.y[i]! - f.y[i - 1]!);
          if (step > moved.by) moved = { by: step, what: at(i) };
          // the arms' angles are left out: an arm that hardly moves can go through a place where two of them do the same
          for (let j = 0; j < SIZE; j++) {
            if (ARMS.includes(j)) continue;
            const by = Math.abs(f.poses[i * SIZE + j]! - f.poses[(i - 1) * SIZE + j]!) / DEG;
            if (by > turned.by) turned = { by, what: `${at(i)}, joint ${j}` };
          }
        }
      }
    });
    for (const { by, what } of Object.values(fastest)) expect(by, what).toBeLessThan(MOST);
    expect(turned.by, turned.what).toBeLessThan(32);
    expect(between.by, between.what).toBeLessThan(0.06);
    expect(moved.by, moved.what).toBeLessThan(0.35);
  }, 60_000);

  it("are the same numbers the second time", () => {
    for (const n of [2, 13]) {
      const [a, b] = [made[PLAYS.indexOf(n)]!, staged(n)];
      a.bodies.forEach((body, i) => {
        const [was, is] = [a.figureOf(body), b.figureOf(b.bodies[i]!)];
        expect(is, `play ${n} man ${i}`).toEqual(was);
      });
    }
  }, 60_000);
});
