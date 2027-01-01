/** Plays put on the field (ADR-108 D3): who is out there, what happens when, where the ball is dead, whose name shows and where the cameras look. */
import type { GamePlay, PlayerId, TeamId } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { Camera, blurs, handLimit } from "../src/gameday/look/camera.js";
import { FAR_POSTS, SEAT } from "../src/gameday/look/stadium.js";
import { SIZE, movesOf } from "../src/gameday/pose.js";
import { ballAt, closeAt, fieldOf, namesAt, reelOf, stands, type Reel } from "../src/gameday/reel.js";
import { Reels, type ReelAnswer, type ReelAsk, type ReelPort } from "../src/gameday/reels.js";
import { skeletonsOf } from "../src/gameday/skeleton.js";
import { FIELD } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";

const squads = new Squads(FILM.men, FILM.plays);
const skeletons = skeletonsOf(RIGS);
const moves = movesOf(MOVEMENT);
const fresh = (n: number): Reel => reelOf(FILM.plays[n]!, squads, FILM.game.home.team, skeletons, moves, FILM.yours);
const made = new Map<number, Reel>();
const reel = (n: number): Reel => {
  if (!made.has(n)) made.set(n, fresh(n));
  return made.get(n)!;
};
const film = (n: number): GamePlay => FILM.plays[n]!;
const PLAYS = [0, 2, 4, 8, 13, 35, 42, 69, 90, 104, 146, 221];
const KICKS = [0, 4, 8, 69, 104];
/** Making a play takes about half a second. */
const SLOW = 30_000;

const numbers = (r: Reel): ArrayLike<number>[] => [
  [r.from, r.to, r.end, r.origin, ...r.moments.map((m) => m.t)], r.ball, r.views, r.close,
  ...r.names.flatMap((n) => [n.shows, n.z, n.note]),
  ...r.men.flatMap((m) => [[m.size, m.girth, m.own, m.length], m.x, m.y, m.turn, m.lift, m.speed, m.poses]),
  ...(r.called === undefined ? [] : [r.called.strokes.flatMap((s) => s.points.flat()), r.called.zones.flatMap((z) => [...z.middle, z.deep, z.wide])]),
];

describe("a play on the field", () => {
  it("has eleven a side, each man once, and seven officials", () => {
    for (const n of PLAYS) {
      const { men } = reel(n);
      expect(men.length, `play ${n}`).toBe(29);
      const players = men.flatMap((m) => (m.who === undefined ? [] : [m.who]));
      expect(new Set(players).size, `play ${n}`).toBe(22);
      for (const team of [FILM.game.home.team, FILM.game.away.team]) expect(players.filter((p) => FILM.men.find((m) => m.player === p)!.team === team).length, `play ${n}`).toBe(11);
    }
  }, SLOW);

  it("is a number in every row", () => {
    for (const n of PLAYS) {
      let odd = 0;
      for (const row of numbers(reel(n))) for (let i = 0; i < row.length; i++) if (!Number.isFinite(row[i]!)) odd++;
      expect(odd, `play ${n}`).toBe(0);
    }
  }, SLOW);

  it("goes from the snap or the kick, in order, to what the film says it ended with", () => {
    const ends: Record<GamePlay["end"]["by"], string> = {
      TACKLE: "TACKLE", SACK: "SACK", INCOMPLETE: "INCOMPLETE", INTERCEPTION: "PICKED_OFF", TOUCHDOWN: "TOUCHDOWN", SAFETY: "SAFETY",
      GOOD: "GOOD", NO_GOOD: "NO_GOOD", TOUCHBACK: "TOUCHBACK", DOWNED: "DOWNED",
    };
    for (const n of PLAYS) {
      const { moments, end } = reel(n);
      expect(moments[0], `play ${n}`).toEqual({ t: 0, what: film(n).kind === "KICKOFF" ? "KICK" : "SNAP" });
      expect(moments.map((m) => m.t), `play ${n}`).toEqual(moments.map((m) => m.t).sort((a, b) => a - b));
      expect(moments.at(-1)!.t, `play ${n}`).toBeLessThanOrEqual(end);
      const what = moments.map((m) => m.what);
      // The film has no run back of a pick: whoever took it is brought down where the staging says, and that is all that follows.
      if (film(n).end.by === "INTERCEPTION") expect(what.slice(-2), `play ${n}`).toEqual(["PICKED_OFF", "TACKLE"]);
      else expect(what.at(-1), `play ${n}`).toBe(ends[film(n).end.by]);
    }
  }, SLOW);

  it("leaves the ball where the film says, and takes it over the goal line on a touchdown", () => {
    for (const n of [2, 13, 42, 221]) {
      const r = reel(n);
      const [x] = fieldOf(r)([film(n).end.yards!, 0]);
      expect(Math.abs(ballAt(r, r.end)!.at[0] - x), `play ${n}`).toBeLessThan(1.5);
    }
    const r = reel(146);
    const x = ballAt(r, r.end)!.at[0];
    if (r.right) expect(x).toBeGreaterThan(110);
    else expect(x).toBeLessThan(10);
  }, SLOW);

  it("puts names only over men the film names, and on a kick over the kicker and the returner alone", () => {
    for (const n of PLAYS) {
      const p = film(n);
      const spoken = new Set<PlayerId>([
        ...p.beats.flatMap((b) => Object.values(b).filter((v): v is PlayerId => typeof v === "string")),
        ...p.jobs.map((j) => j.player),
        ...(p.snap === undefined ? [] : [...p.snap.offense, ...p.snap.defense].map((s) => s.player)),
      ]);
      for (const { who } of reel(n).names) expect(spoken.has(who), `play ${n}, ${String(who)}`).toBe(true);
    }
    for (const n of KICKS) {
      const league = film(n).beats.flatMap((b) => (b.kind === "KICK" || b.kind === "RETURN" ? [b.by] : []));
      expect(reel(n).names.map((x) => x.who).sort(), `play ${n}`).toEqual([...league].sort());
    }
  }, SLOW);

  it("lets a name glide with its man between two moments, as slow motion shows it", () => {
    const r = reel(13);
    let seen = 0;
    for (let t = -1; t < r.end + 1; t += 0.0437) {
      for (const { who, x, y } of namesAt(r, t)) {
        const at = stands(r, r.men.find((m) => m.who === who)!, t);
        expect(Math.hypot(at.x - x, at.y - y), `${who} ${t}`).toBeLessThan(1e-4);
        seen++;
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("says a man made the tackle or the sack only when the film says it was he", () => {
    for (const n of PLAYS) {
      for (const { who, note, shows } of reel(n).names) {
        // 2 and 3 are the notes "the tackle" and "the sack"
        if (!note.some((v, i) => (v === 2 || v === 3) && shows[i]! > 0)) continue;
        expect(film(n).beats.some((b) => (b.kind === "TACKLE" || b.kind === "SACK") && b.by === who), `play ${n}, ${String(who)}`).toBe(true);
      }
    }
  }, SLOW);

  it("has your call on your offense and on your defense, and none on a kick", () => {
    for (const n of PLAYS) expect(reel(n).called !== undefined, `play ${n}`).toBe(!KICKS.includes(n));
    expect(new Set(PLAYS.filter((n) => !KICKS.includes(n)).map((n) => film(n).start.ball === (FILM.yours as TeamId)))).toEqual(new Set([true, false]));
  }, SLOW);

  it("is staged the same to the last number every time", () => {
    for (const n of [2, 13]) {
      const [a, b] = [reel(n), fresh(n)];
      expect(b.moments).toEqual(a.moments);
      const [was, is] = [numbers(a), numbers(b)];
      expect(is.length).toBe(was.length);
      const differ = was.filter((row, i) => row.length !== is[i]!.length || Array.prototype.some.call(row, (v: number, j: number) => !Object.is(v, is[i]![j])));
      expect(differ.length, `play ${n}`).toBe(0);
    }
  }, SLOW);
});

describe("how the bodies are turned", () => {
  it("is told to the shader as each bone's matrix turns it", () => {
    const bones = skeletons.lean.count;
    const out = new Float32Array(bones * 16);
    let worst = 0;
    for (const n of [2, 13, 42, 146]) {
      for (const man of reel(n).men) {
        const skeleton = skeletons[man.body];
        for (let i = 0; i < man.length; i += 37) {
          skeleton.bend(man.poses.subarray(i * SIZE, (i + 1) * SIZE), man.x[i]!, man.y[i]!, man.turn[i]!, man.size, man.lift[i]!, out);
          skeleton.turns(out, 0, bones * 12);
          for (let b = 0; b < bones; b++) {
            const m = out.subarray(b * 12, b * 12 + 12);
            const [x, y, z, w] = out.subarray(bones * 12 + b * 4, bones * 12 + b * 4 + 4) as unknown as [number, number, number, number];
            const long = Math.hypot(m[0]!, m[4]!, m[8]!);   // a matrix also sizes him; a turn does not
            for (const [p, q, r] of [[1, 0, 0], [0, 1, 0], [0.3, -0.5, 0.8]] as const) {
              const [cx, cy, cz] = [y * r - z * q + w * p, z * p - x * r + w * q, x * q - y * p + w * r];
              const turned = [p + 2 * (y * cz - z * cy), q + 2 * (z * cx - x * cz), r + 2 * (x * cy - y * cx)];
              for (let e = 0; e < 3; e++) worst = Math.max(worst, Math.abs(turned[e]! - (m[e * 4]! * p + m[e * 4 + 1]! * q + m[e * 4 + 2]! * r) / long));
            }
          }
        }
      }
    }
    expect(worst).toBeLessThan(1e-4);
  }, SLOW);
});

describe("the camera in the top row", () => {
  it("has the place it looks at in the middle of the picture, all over the field", () => {
    const camera = new Camera(SEAT);
    for (const x of [-8, 0, 30, 60, 90, 120, 128]) {
      for (const y of [-5, 0, FIELD.wide / 2, FIELD.wide, FIELD.wide + 5]) {
        const shown = camera.show(camera.at(x, y, 1.2, 6), 1600, 900);
        const [px, py] = shown.spot(x, y, 1.2);
        expect([px, py].map(Math.round), `${x} ${y}`).toEqual([800, 450]);
        // and from the picture back to the grass
        const [gx, gy] = shown.grass(0.5);
        expect(shown.spot(gx, gy, 0).slice(0, 2).map(Math.round), `${x} ${y}`).toEqual([800, 450]);
      }
    }
  });
});

describe("the close view", () => {
  const camera = new Camera(SEAT);
  const [w, h] = [1600, 900];
  /** How far from the middle of the picture the ball is, 1 at its edge. */
  const aside = (r: Reel, t: number): number => {
    const { x, y, z, wide } = closeAt(r, t);
    const [px, py] = camera.show(camera.inside(camera.at(x, y, z, wide), w, h), w, h).spot(...ballAt(r, t)!.at);
    return Math.max(Math.abs(px / w - 0.5), Math.abs(py / h - 0.5)) * 2;
  };
  const moments = (from: number, to: number): number[] => Array.from({ length: Math.floor((to - from) * 60) + 1 }, (_, i) => from + i / 60);

  /** What climbs this high has left the picture on its way. */
  const high = (r: Reel): boolean => Math.max(...moments(0, r.end).map((t) => ballAt(r, t)?.at[2] ?? 0)) > 5.5;

  it("has the ball well inside a 16:9 picture from the snap to the whistle", () => {
    for (const n of PLAYS.filter((n) => !high(reel(n)))) {
      const r = reel(n);
      const seen = moments(0, r.end).filter((t) => ballAt(r, t) !== undefined);
      expect(seen.length, `play ${n}`).toBeGreaterThan(30);
      expect(Math.max(...seen.map((t) => aside(r, t))), `play ${n}`).toBeLessThan(0.75);
    }
  }, SLOW);

  it("goes ahead of a kick, over the field, to where it comes down or through", () => {
    for (const n of KICKS) {
      const r = reel(n);
      // never up into the stands after the ball: at most halfway up the goal posts
      expect(Math.max(...moments(r.from, r.to).map((t) => closeAt(r, t).z)), `play ${n}`).toBeLessThan(6.51);
      const down = r.moments.find((m) => m.what !== "SNAP" && m.what !== "KICK")!.t;
      expect(aside(r, down), `play ${n}`).toBeLessThan(0.75);
      // it is there before the ball is, and stays there
      const [early, there] = [closeAt(r, down - 0.4), closeAt(r, down)];
      expect(Math.hypot(there.x - early.x, there.y - early.y), `play ${n}`).toBeLessThan(6);
    }
  }, SLOW);

  it("never jumps, also when the ball changes hands", () => {
    // it takes more than half a second to move by what it shows, and opens or closes by no more than 18 yards a second
    for (const n of PLAYS) {
      const r = reel(n);
      let was = closeAt(r, r.from);
      let [moved, opened] = [0, 0];
      for (const t of moments(r.from, r.to)) {
        const now = closeAt(r, t);
        moved = Math.max(moved, (Math.hypot(now.x - was.x, now.y - was.y, now.z - was.z) * 60) / now.wide);
        opened = Math.max(opened, Math.abs(now.wide - was.wide) * 60);
        was = now;
      }
      expect(moved, `play ${n}`).toBeLessThan(1.6);
      expect(opened, `play ${n}`).toBeLessThan(18);
    }
  }, SLOW);

  it("stays about 8 yards wide with the man who has the ball, and opens for a kick", () => {
    for (const n of [2, 221]) {
      const r = reel(n);
      expect(Math.abs(closeAt(r, r.end + 1).wide - 8), `play ${n}`).toBeLessThan(1);
    }
    for (const n of KICKS) {
      const r = reel(n);
      const widest = Math.max(...moments(0, r.end).map((t) => closeAt(r, t).wide));
      expect(widest, `play ${n}`).toBeGreaterThan(16);
      expect(widest, `play ${n}`).toBeLessThanOrEqual(28.01);
    }
  }, SLOW);
});

describe("how close the hand may take the camera", () => {
  const camera = new Camera(SEAT);
  const today = SEAT.lens * 4.6;
  /** Looking at a place on the grass: the longest lens there, and how many yards fit across the picture with it. */
  const at = (x: number, y: number): { lens: number; yards: number } => {
    const aim = camera.at(x, y, 0, 20);
    const lens = handLimit(camera, aim);
    return { lens, yards: (aim.lens * 20) / lens };
  };

  it("is 4.5 yards across over the field and up to 8 yards beside it", () => {
    for (const [x, y] of [[60, 26], [1, 1], [119, 52], [60, -7.5], [60, 61], [-7.5, 26], [127.5, 26]] as const) expect(at(x, y).yards, `${x} ${y}`).toBeCloseTo(4.5, 6);
  });

  it("is as before over the stands and the sky", () => {
    for (const [x, y] of [[60, 70], [60, 120], [-20, 26], [145, 26]] as const) expect(at(x, y).lens, `${x} ${y}`).toBeCloseTo(today, 6);
    expect(handLimit(camera, { yaw: 2, pitch: 0.05, roll: 0, lens: 1 })).toBeCloseTo(today, 6);
    expect(at(60, 26).lens).toBeGreaterThan(today * 2);
  });

  it("goes back over a few yards, never all at once", () => {
    let was = at(60, 55).lens;
    const steps: number[] = [];
    for (let y = 55; y <= 75; y += 0.25) {
      const { lens } = at(60, y);
      expect(lens, `${y}`).toBeLessThanOrEqual(was * 1.01);
      steps.push(was / lens);
      was = lens;
    }
    // a quarter of a yard farther out takes off less than a third
    expect(Math.max(...steps)).toBeLessThan(1.3);
    expect(was).toBeCloseTo(today, 6);
  });
});

describe("the stands behind a long lens", () => {
  const camera = new Camera(SEAT);
  /** How far out of focus they are when the camera looks at a place on the grass with so many yards across a wide picture. */
  const soft = (x: number, y: number, yards: number, byHand = 0): number => blurs(camera, camera.at(x, y, 0, yards), 1600, 900, byHand);

  it("are sharp while the whole play is in the picture, and out of focus close to a man or to the posts", () => {
    for (const [x, y] of [[60, 26], [1, 1], [119, 52]] as const) expect(soft(x, y, 45), `${x} ${y}`).toBe(0);
    expect(soft(60, 26, 9)).toBe(1);
    expect(soft(0, 26, 20)).toBe(1);
  });

  it("go out of focus steadily as the lens gets longer", () => {
    let was = 0;
    for (let yards = 40; yards >= 10; yards -= 0.5) {
      const now = soft(60, 26, yards);
      expect(now, `${yards}`).toBeGreaterThanOrEqual(was);
      expect(now - was, `${yards}`).toBeLessThan(0.16);
      was = now;
    }
    expect(was).toBe(1);
  });

  it("stay sharp for a player who looks at them himself", () => {
    expect(soft(60, 90, 9)).toBe(1);
    expect(soft(60, 90, 9, 0.5)).toBeCloseTo(0.5, 6);
    expect(soft(60, 90, 9, 1)).toBe(0);
    expect(soft(60, 26, 9, 1)).toBe(1);
  });

  it("have the far goal posts before them, which are left sharp where the photo has them", () => {
    const [left, right, bar] = FAR_POSTS;
    const width = SEAT.size[0];
    // the camera's own look at the photo puts the crossbar, 10 feet up behind the middle of the end line, on the line drawn over it
    const { spot } = camera.show(camera.toward(width / 2, SEAT.size[1] / 2, width), width, SEAT.size[1]);
    const middle = spot(-0.6, 26.667, 3.333);
    expect(Math.hypot(middle[0] - (bar!.from[0] + bar!.to[0]) / 2, middle[1] - (bar!.from[1] + bar!.to[1]) / 2)).toBeLessThan(12);
    for (const post of [left!, right!]) expect(post.to[1] - post.from[1]).toBeGreaterThan(200);
  });
});

describe("the plays made ahead", () => {
  /** A worker that answers only when told to. */
  function stand(): { port: ReelPort; asked: ReelAsk[]; made: number[]; stopped: () => boolean; reply: (answer: ReelAnswer) => void } {
    const asked: ReelAsk[] = [];
    let stopped = false;
    const port: ReelPort = { postMessage: (ask) => void asked.push(ask), onmessage: null, terminate: () => { stopped = true; } };
    return {
      port, asked, stopped: () => stopped, reply: (data) => port.onmessage!({ data }),
      get made() { return asked.flatMap((a) => (a.kind === "REEL" ? [a.n] : [])); },
    };
  }
  const answer = (n: number): ReelAnswer => ({ n, reel: { from: n } as Reel });

  it("tells the worker the game first, and makes a play asked for twice once", async () => {
    const worker = stand();
    const reels = new Reels(worker.port, FILM, RIGS, MOVEMENT);
    expect(worker.asked[0]).toMatchObject({ kind: "GAME", home: FILM.game.home.team, yours: FILM.yours, movement: MOVEMENT });
    const [first, second] = [reels.get(1), reels.get(1)];
    expect(worker.made).toEqual([1]);
    worker.reply(answer(1));
    expect(await first).toBe(await second);
  });

  it("keeps six, and makes an older one again when it is asked for", () => {
    const worker = stand();
    const reels = new Reels(worker.port, FILM, RIGS, MOVEMENT);
    for (let n = 0; n < 6; n++) void reels.get(n).catch(() => {});
    void reels.get(0).catch(() => {});
    expect(worker.made).toEqual([0, 1, 2, 3, 4, 5]);
    void reels.get(6).catch(() => {});   // the one asked for longest ago goes: play 1
    void reels.get(0).catch(() => {});
    void reels.get(1).catch(() => {});
    expect(worker.made).toEqual([0, 1, 2, 3, 4, 5, 6, 1]);
  });

  it("rejects a play that failed, and one it let go before it was made", async () => {
    const worker = stand();
    const reels = new Reels(worker.port, FILM, RIGS, MOVEMENT);
    const failed = reels.get(0);
    worker.reply({ n: 0, failed: "no such man" });
    await expect(failed).rejects.toThrow("no such man");
    const waiting = reels.get(1);
    for (let n = 2; n < 8; n++) void reels.get(n).catch(() => {});
    await expect(waiting).rejects.toThrow("let go");
  });

  it("stops the worker when it is let go", () => {
    const worker = stand();
    new Reels(worker.port, FILM, RIGS, MOVEMENT).free();
    expect(worker.stopped()).toBe(true);
    expect(worker.port.onmessage).toBeNull();
  });
});
