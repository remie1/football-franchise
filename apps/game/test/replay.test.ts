/** A big play once more (ADR-108): which plays, what of them is shown, how fast, where the camera looks, and whose colors come with it. */
import type { GamePlay, PlayerId } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { Camera } from "../src/gameday/look/camera.js";
import { SEAT } from "../src/gameday/look/stadium.js";
import { movesOf } from "../src/gameday/pose.js";
import { ballAt, reelOf, stands, type Reel } from "../src/gameday/reel.js";
import { Replay, across, firstSeen, hidden, isShownAgain, lasts, lookAt, paceAt, shotsOf, whose, type Shot } from "../src/gameday/replay.js";
import { skeletonsOf } from "../src/gameday/skeleton.js";
import { FIELD, type View } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";

const squads = new Squads(FILM.men, FILM.plays);
const skeletons = skeletonsOf(RIGS);
const moves = movesOf(MOVEMENT);
const stage = (play: GamePlay): Reel => reelOf(play, squads, FILM.game.home.team, skeletons, moves, FILM.yours);
/** Making a play takes about half a second; all the big ones of a game, some half a minute. */
const SLOW = 180_000;

const BIG = FILM.plays.flatMap((play, n) => (isShownAgain(play) ? [n] : []));
const made = new Map<number, { play: GamePlay; reel: Reel; shots: Shot[] }>();
const shown = (n: number): { play: GamePlay; reel: Reel; shots: Shot[] } => {
  let had = made.get(n);
  if (had === undefined) {
    const play = FILM.plays[n]!;
    const reel = stage(play);
    made.set(n, (had = { play, reel, shots: shotsOf(play, reel) }));
  }
  return had;
};

const camera = new Camera(SEAT);
const WIDE_SCREEN = [1920, 1080] as const;
const PHONE = [390, 844] as const;
/** Whether a place is in the picture while the camera looks at `view`. */
function inPicture(view: View, x: number, y: number, z = 1, [w, h]: readonly [number, number] = WIDE_SCREEN): boolean {
  const [a, b] = camera.show(camera.at(view.x, view.y, view.z, across(view, Math.max(1, (h / w) * 1.1))), w, h).spot(x, y, z);
  return a >= 0 && a <= w && b >= 0 && b <= h;
}
const manOf = (reel: Reel, who: PlayerId) => reel.men.find((m) => m.who === who)!;

describe("which plays are shown again", () => {
  it("are the big ones and the sacks, and no others", () => {
    const wanted = FILM.plays.flatMap(({ kind, end }, n) =>
      kind !== "EXTRA_POINT" && (kind === "FIELD_GOAL" || end.points !== undefined || end.lost !== undefined || (end.yards ?? 0) >= 20 || end.by === "SACK") ? [n] : []);
    expect(BIG).toEqual(wanted);
    expect(BIG.length).toBeGreaterThan(20);
    expect(BIG.length).toBeLessThan(FILM.plays.length / 3);
  });
});

describe("what is shown of them", () => {
  it("is one or two shots, in order, inside the scene, 3 to 6 seconds each and 10 at most", () => {
    for (const n of BIG) {
      const { reel, shots } = shown(n);
      expect([1, 2], `play ${n}`).toContain(shots.length);
      let all = 0;
      shots.forEach((shot, i) => {
        expect(shot.from, `play ${n}`).toBeGreaterThanOrEqual(reel.from);
        expect(shot.to, `play ${n}`).toBeLessThanOrEqual(reel.to + 0.5);
        expect(shot.key, `play ${n}`).toBeGreaterThan(shot.from);
        expect(shot.key, `play ${n}`).toBeLessThan(shot.to);
        // no moment is shown twice
        if (i > 0) expect(shot.from, `play ${n}`).toBeGreaterThanOrEqual(shots[i - 1]!.to);
        const long = lasts(shot);
        expect(long, `play ${n}, shot ${i}`).toBeGreaterThanOrEqual(3);
        expect(long, `play ${n}, shot ${i}`).toBeLessThanOrEqual(6);
        all += long;
      });
      expect(all, `play ${n}`).toBeLessThanOrEqual(10);
    }
  }, SLOW);

  it("has the man it is about in the picture at its moment, the ball of a field goal, and both men of a sack", () => {
    let balls = 0;
    let sacks = 0;
    for (const n of BIG) {
      const { play, reel, shots } = shown(n);
      for (const shot of shots) {
        const view = lookAt(shot, shot.key);
        const star = stands(reel, manOf(reel, shot.star!), shot.key);
        // a kicker may be left behind by his ball
        if (play.kind !== "FIELD_GOAL") expect(inPicture(view, star.x, star.y), `play ${n} at ${shot.key}`).toBe(true);
        else {
          const [x, y, z] = ballAt(reel, shot.key - 0.05)!.at;
          expect(inPicture(view, x, y, z), `play ${n}, the ball at ${shot.key}`).toBe(true);
          balls++;
        }
      }
      if (play.kind === "FIELD_GOAL") {
        // and at the end of it an official behind the posts, from his shoes to his raised hands: he shows whether it was good
        const last = shots.at(-1)!;
        const judges = reel.men.filter((m) => m.who === undefined).map((m) => stands(reel, m, last.to)).filter(({ x }) => x < 0 || x > FIELD.long);
        expect(judges, `play ${n}`).toHaveLength(2);
        for (const screen of [WIDE_SCREEN, PHONE]) {
          const seen = judges.filter(({ x, y }) => [0, 2.5].every((z) => inPicture(lookAt(last, last.to), x, y, z, screen)));
          expect(seen.length, `play ${n}, on a screen ${screen[0]} wide`).toBeGreaterThan(0);
        }
      }
      const sack = play.beats.find((b) => b.kind === "SACK");
      if (sack === undefined || !("by" in sack)) continue;
      const passer = reel.men.find((m) => FILM.men.some((x) => x.player === m.who && x.position === "QB" && x.team === play.start.ball))!;
      for (const man of [passer, manOf(reel, sack.by as PlayerId)]) {
        const at = stands(reel, man, shots[0]!.key);
        expect(inPicture(lookAt(shots[0]!, shots[0]!.key), at.x, at.y), `play ${n}, ${String(man.who)}`).toBe(true);
      }
      sacks++;
    }
    expect(balls).toBeGreaterThan(0);
    expect(sacks).toBeGreaterThan(5);
  }, SLOW);

  it("never stops or jumps: time is slowest around the moment, and the camera's way is one piece", () => {
    for (const n of BIG) {
      for (const shot of shown(n).shots) {
        const slowest = paceAt(shot, shot.key);
        let [pace, view] = [paceAt(shot, shot.from), lookAt(shot, shot.from)];
        for (let t = shot.from + 1 / 60; t < shot.to; t += 1 / 60) {
          const [now, next] = [paceAt(shot, t), lookAt(shot, t)];
          expect(now, `play ${n} at ${t}`).toBeGreaterThanOrEqual(slowest);
          expect(Math.abs(now - pace), `play ${n} at ${t}`).toBeLessThan(0.05);
          expect(Math.hypot(next.x - view.x, next.y - view.y, next.z - view.z), `play ${n} at ${t}`).toBeLessThan(1);
          expect(Math.abs(next.wide - view.wide), `play ${n} at ${t}`).toBeLessThan(0.5);
          [pace, view] = [now, next];
        }
        expect(slowest).toBeGreaterThan(0);
      }
    }
  }, SLOW);

  it("picks a moment in which the runner is seen at least as well as at the one it started from", () => {
    let better = 0;
    for (const n of BIG) {
      const { reel } = shown(n);
      for (const man of reel.men.filter((m) => m.who !== undefined).slice(0, 11)) {
        const hides = (t: number): number => Math.max(hidden(reel, man, t), hidden(reel, man, t + 0.2));
        for (const from of [0.5, 1.5, 2.5]) {
          const t = firstSeen(reel, man, from, reel.end);
          expect(t).toBeGreaterThanOrEqual(from);
          expect(hides(t) < 0.3 || hides(t) <= hides(from), `play ${n} from ${from}`).toBe(true);
          if (hides(t) < hides(from)) better++;
        }
      }
    }
    expect(better).toBeGreaterThan(10);
  }, SLOW);

  it("is nothing for a kick nobody ran back, and only its end and a missed tackle for one that was", () => {
    const touchback = FILM.plays.find((p) => p.end.by === "TOUCHBACK")!;
    expect(shotsOf(touchback, stage(touchback))).toEqual([]);
    for (const kind of ["PUNT", "KICKOFF"] as const) {
      const back = FILM.plays.find((p) => p.kind === kind && p.end.by === "TACKLE")!;
      const team = back.start.ball === FILM.game.home.team ? FILM.game.away.team : FILM.game.home.team;
      const beats = back.beats.map((b) => (b.kind === "RETURN" ? { ...b, yards: 100 } : b));
      const scored: GamePlay = { ...back, beats, end: { ...back.end, by: "TOUCHDOWN", yards: 100, points: { team, how: "TOUCHDOWN", points: 6 } as never } };
      const reel = stage(scored);
      const shots = shotsOf(scored, reel);
      expect([1, 2], kind).toContain(shots.length);
      expect(shots.at(-1)!.key, kind).toBe(reel.end);
      // every shot before the goal line is of a man missing him
      const missed = reel.names.flatMap(({ shows, note }) => Array.from(note).flatMap((v, i) => (v === 1 && shows[i]! > 0.5 ? [reel.from + i / 60] : [])));
      for (const shot of shots.slice(0, -1)) expect(missed.some((t) => shot.key >= t && shot.key < t + 2), kind).toBe(true);
      for (const shot of shots) expect(lasts(shot), kind).toBeGreaterThanOrEqual(3);
      // a runner who loses the ball: the tackle, and before it a man who missed him, if there is one
      const dropped: GamePlay = { ...back, end: { ...back.end, lost: "FUMBLE" as never } };
      const ends = stage(dropped);
      const taken = shotsOf(dropped, ends);
      expect([1, 2], kind).toContain(taken.length);
      expect(taken.at(-1)!.key, kind).toBe(ends.moments.find((m) => m.what === "TACKLE")!.t);
      if (taken.length > 1) expect(taken[1]!.from, kind).toBeGreaterThanOrEqual(taken[0]!.to);
    }
  }, SLOW);
});

describe("a replay while it runs", () => {
  it("goes through every shot, cuts once between two, ends once, and knows what is left", () => {
    for (const count of [1, 2]) {
      const { shots } = shown(BIG.find((n) => shown(n).shots.length === count)!);
      const replay = new Replay(shots);
      const whole = replay.left;
      expect(whole).toBeCloseTo(shots.reduce((sum, s) => sum + lasts(s), 0), 6);
      const said: string[] = [];
      let steps = 0;
      let left = whole;
      while (said.at(-1) !== "OVER") {
        said.push(replay.goes(1 / 60));
        steps++;
        expect(replay.left).toBeLessThan(left + 1e-9);
        expect(Math.abs(replay.left - (whole - steps / 60))).toBeLessThan(0.1);
        left = replay.left;
      }
      expect(said.filter((s) => s === "CUTS")).toHaveLength(count - 1);
      expect(said.filter((s) => s === "OVER")).toHaveLength(1);
      expect(replay.left).toBe(0);
      expect(replay.t).toBe(shots.at(-1)!.to);
    }
  }, SLOW);
});

describe("whose colors come with it", () => {
  const { home, away } = FILM.game;
  const other = (p: GamePlay) => (p.start.ball === home.team ? away.team : home.team);
  const find = (ok: (p: GamePlay) => boolean): GamePlay => FILM.plays.find(ok)!;

  it("are those of the team that did it", () => {
    const touchdown = find((p) => p.end.by === "TOUCHDOWN");
    expect(whose(touchdown, FILM.game)).toBe(touchdown.end.points!.team);
    const safety = find((p) => p.end.by === "SAFETY");
    expect(whose(safety, FILM.game)).toBe(other(safety));
    for (const by of ["INTERCEPTION", "SACK"] as const) {
      const play = find((p) => p.end.by === by && p.end.points === undefined);
      expect(whose(play, FILM.game), by).toBe(other(play));
    }
    const goal = find((p) => p.kind === "FIELD_GOAL" && p.end.by === "GOOD");
    expect(whose(goal, FILM.game)).toBe(goal.start.ball);
    const { points: _, ...end } = goal.end;
    expect(whose({ ...goal, end: { ...end, by: "NO_GOOD" } }, FILM.game)).toBe(other(goal));
    const gain = find((p) => p.kind === "RUN" && p.end.by === "TACKLE" && (p.end.yards ?? 0) >= 20);
    expect(whose(gain, FILM.game)).toBe(gain.start.ball);
  });

  it("on a kick run back are the runner's, unless he lost the ball", () => {
    const punt = find((p) => p.kind === "PUNT" && p.end.by === "TACKLE");
    expect(whose(punt, FILM.game)).toBe(other(punt));
    expect(whose({ ...punt, end: { ...punt.end, lost: "FUMBLE" as never } }, FILM.game)).toBe(punt.start.ball);
  });
});
