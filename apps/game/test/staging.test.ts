/** Plays put on the field (ADR-108 D3): who is out there, what happens when, where the ball is dead and whose name shows. */
import type { GamePlay, PlayerId, TeamId } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { ballAt, fieldOf, reelOf, type Reel } from "../src/gameday/reel.js";
import { Reels, type ReelAnswer, type ReelAsk, type ReelPort } from "../src/gameday/reels.js";
import { Skeleton } from "../src/gameday/skeleton.js";
import { Squads } from "../src/gameday/units.js";
import { BONES, FILM } from "./film.js";

const squads = new Squads(FILM.men, FILM.plays);
const skeleton = new Skeleton(BONES);
const fresh = (n: number): Reel => reelOf(FILM.plays[n]!, squads, FILM.game.home.team, skeleton, FILM.yours);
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
  [r.from, r.to, r.end, r.origin, ...r.moments.map((m) => m.t)], r.ball, r.views,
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
    const reels = new Reels(worker.port, FILM, BONES);
    expect(worker.asked[0]).toMatchObject({ kind: "GAME", home: FILM.game.home.team, yours: FILM.yours });
    const [first, second] = [reels.get(1), reels.get(1)];
    expect(worker.made).toEqual([1]);
    worker.reply(answer(1));
    expect(await first).toBe(await second);
  });

  it("keeps six, and makes an older one again when it is asked for", () => {
    const worker = stand();
    const reels = new Reels(worker.port, FILM, BONES);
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
    const reels = new Reels(worker.port, FILM, BONES);
    const failed = reels.get(0);
    worker.reply({ n: 0, failed: "no such man" });
    await expect(failed).rejects.toThrow("no such man");
    const waiting = reels.get(1);
    for (let n = 2; n < 8; n++) void reels.get(n).catch(() => {});
    await expect(waiting).rejects.toThrow("let go");
  });

  it("stops the worker when it is let go", () => {
    const worker = stand();
    new Reels(worker.port, FILM, BONES).free();
    expect(worker.stopped()).toBe(true);
    expect(worker.port.onmessage).toBeNull();
  });
});
