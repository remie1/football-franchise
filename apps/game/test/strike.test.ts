/** Kicks as a real man makes them (ADR-108 amendment 2): his way to the ball, his foot on it, and the way of the ball. */
import { describe, expect, it } from "vitest";
import type { PlaceKick } from "../src/gameday/kick.js";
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

describe("a field goal's way", () => {
  const kick = FILM.plays[104]!;
  /** The same try from another place on the field, at two moments of the quarter so that chance falls two ways. */
  const tries = (by: "GOOD" | "NO_GOOD"): { yards: number; staged: Staged; play: PlaceKick }[] =>
    [3, 12, 16, 22, 28, 31, 32, 38, 45, 48].flatMap((yardsToGo) => [100, 333].map((clockSeconds) => {
      const film = { ...kick, start: { ...kick.start, yardsToGo, clockSeconds }, end: { ...kick.end, by } };
      const staged = new Staged(film, squads, FILM.game.home.team, skeletons, moves);
      return { yards: yardsToGo + 17, staged, play: staged.play as PlaceKick };
    }));
  /** How far behind the end line a place on the field is, on the side the kick goes to. */
  const behind = ({ lay }: Staged, x: number): number => (lay.right ? x - 120 : -x);
  const all = [...tries("GOOD"), ...tries("NO_GOOD")];

  it("is over the hands at the line, and high between the posts when it is good", () => {
    for (const { yards, staged, play } of all) {
      const [line, posts] = [staged.ball(play.kicked + 7 / 22)!.at, staged.ball(play.passes)?.at];
      expect(line[2], `${yards} yards`).toBeGreaterThan(3.3);
      if (!play.good) continue;
      expect(behind(staged, posts![0]), `${yards} yards`).toBeCloseTo(0, 1);
      expect(Math.abs(posts![1] - 80 / 3), `${yards} yards`).toBeLessThan(2.6);
      // the bar is 3.33 yards up, and the photo has it nearly half a yard higher; the posts end at 11.67
      expect(posts![2], `${yards} yards`).toBeGreaterThan(yards > 48 ? 5 : 8.5);
      expect(posts![2], `${yards} yards`).toBeLessThan(10);
    }
  });

  it("is beside the posts or short of them when it is no good", () => {
    for (const { yards, staged, play } of tries("NO_GOOD")) {
      const [x, y, z] = staged.ball(play.passes)!.at;
      expect(Math.abs(y - 80 / 3) > 3.5 || (behind(staged, x) < 0 && z < 1), `${yards} yards`).toBe(true);
    }
  });

  it("falls as everything falls, and ends among the people or on the grass before them", () => {
    let kept = 0;
    for (const { yards, staged, play } of all) {
      const heights: number[] = [];
      let last = staged.ball(play.kicked)!.at;
      for (let t = play.kicked; t < play.end + 4; t += 1 / HZ) {
        const now = staged.ball(t);
        if (now === undefined) break;
        last = now.at;
        heights.push(now.at[2]);
      }
      // in the air it is pulled down by the same 10.7 yards a second every second
      for (let i = 2; i < 60; i++) expect((heights[i]! - 2 * heights[i - 1]! + heights[i - 2]!) * HZ * HZ, `${yards} yards`).toBeCloseTo(-10.7, 1);
      if (staged.ball(play.end + 4) === undefined) {
        kept++;
        expect(behind(staged, last[0]), `${yards} yards`).toBeGreaterThan(11);
        expect(last[2], `${yards} yards`).toBeGreaterThan(3);
      } else {
        expect(behind(staged, last[0]), `${yards} yards`).toBeLessThan(11.2);
        expect(last[2], `${yards} yards`).toBeLessThan(0.2);
      }
    }
    // from 48 yards and closer they all go into the stands
    expect(kept).toBe(all.filter(({ yards }) => yards <= 48).length);
  });
});
