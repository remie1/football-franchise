/** Kicks as a real man makes them (ADR-108 amendment 2): his way to the ball, and his foot on it. */
import { describe, expect, it } from "vitest";
import { SIZE, movesOf } from "../src/gameday/pose.js";
import { carry, skeletonsOf } from "../src/gameday/skeleton.js";
import { Staged } from "../src/gameday/staged.js";
import { PLACED, PUNTED, Strike, runUp } from "../src/gameday/strike.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";

const squads = new Squads(FILM.men, FILM.plays);
const skeletons = skeletonsOf(RIGS);
const moves = movesOf(MOVEMENT);
const HZ = 60;
/** Meters in a yard. */
const Y = 0.9144;

describe("a kick", () => {
  it("strikes the ball at its time, however fast he goes through it", () => {
    for (const kick of [PLACED, PUNTED]) {
      for (const quick of [1, 1.3]) {
        const strike = new Strike(kick, 2, [0, 0], quick);
        expect(strike.k(2)).toBeCloseTo(1, 5);
        expect(strike.k(strike.from)).toBeCloseTo(0, 5);
        expect(strike.k(strike.to)).toBeCloseTo(3, 5);
        let was = -1;
        for (let t = strike.from - 0.5; t < strike.to + 0.5; t += 0.02) {
          expect(strike.k(t)).toBeGreaterThanOrEqual(was);
          was = strike.k(t);
        }
        // he faces the way he kicks once he has struck it
        expect(strike.turn(2.01)).toBeCloseTo(0, 5);
      }
    }
  });

  it("takes him past the left of the ball, from behind it to where he lands", () => {
    for (const kick of [PLACED, PUNTED]) {
      const way = new Strike(kick, 0, [3, 1], 1.2).way();
      expect(way[0]![1]).toBeLessThan(3 - 0.8);
      for (const [t, , r] of way) expect(r, `${t}`).toBeLessThan(1);
      for (const [i, [t]] of way.entries()) expect(t).toBeGreaterThan(i === 0 ? -9 : way[i - 1]![0]);
    }
  });

  it("leaves out as much of the beginning as he misses", () => {
    const [all, late] = [new Strike(PLACED, 0, [0, 0]), new Strike(PLACED, 0, [0, 0], 1, 0.3)];
    expect(late.from).toBeGreaterThan(all.from);
    expect(late.way()[0]![0]).toBeGreaterThanOrEqual(late.from - 1e-6);
    expect(late.way().at(-1)).toEqual(all.way().at(-1));
  });

  it("is run up to from rest, faster and faster", () => {
    const knots = [...runUp([-8, -5], -2, [-1, -1], 0), [0, -1, -1] as const];
    const quick = knots.slice(1).map(([t, u, r], i) => Math.hypot(u - knots[i]![1], r - knots[i]![2]) / (t - knots[i]![0]));
    expect(knots[0]).toEqual([-2, -8, -5]);
    quick.forEach((v, i) => expect(v).toBeGreaterThan(i === 0 ? 0 : quick[i - 1]!));
  });

  it("has his right foot on the ball as it leaves: off a tee, out of his hands and off the grass", () => {
    for (const [n, kind, when] of [[0, "KICKOFF", 0], [4, "PUNT", 2], [8, "EXTRA_POINT", 1.32], [104, "FIELD_GOAL", 1.32]] as const) {
      const film = FILM.plays[n]!;
      expect(film.kind).toBe(kind);
      const staged = new Staged(film, squads, FILM.game.home.team, skeletons, moves);
      expect(staged.moments.find((m) => m.what === "KICK")!.t).toBeCloseTo(when, 5);
      const kick = film.beats.find((b) => b.kind === "KICK")!;
      const m = staged.play.men.findIndex((man) => man.id === kick.by);
      const skeleton = skeletons[staged.play.men[m]!.body];
      const f = staged.figureOf(staged.bodies[m]!);
      const [x, y] = skeleton.jointOf(skeleton.bone.footR);
      let nearest = 9;
      for (let i = Math.round((when + 5.4) * HZ) - 3; i <= Math.round((when + 5.4) * HZ) + 3; i++) {
        const bones = skeleton.bend(f.poses.subarray(i * SIZE, (i + 1) * SIZE), f.x[i]!, f.y[i]!, f.turn[i]!, f.size, f.lift[i]!, new Float32Array(skeleton.count * 12));
        // the instep of his boot, against the ball where it is struck
        const boot = carry(bones, skeleton.bone.footR, x, y + 0.12, 0.05);
        const { at } = staged.ball(when)!;
        nearest = Math.min(nearest, Math.hypot(boot[0] - at[0], boot[1] - at[1], boot[2] - at[2]) * Y);
      }
      expect(nearest, kind).toBeLessThan(0.2);
    }
  });
});
