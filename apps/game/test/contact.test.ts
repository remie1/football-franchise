/** Who touches whom (ADR-108 amendments 1 and 2): tackles, falls, blocks, the throw's times, and hands on another man. */
import { describe, expect, it } from "vitest";
import { Track, type Figure, type Hold } from "../src/gameday/body.js";
import { asked, lean, passing } from "../src/gameday/heads.js";
import { SIZE, movesOf } from "../src/gameday/pose.js";
import { carry, skeletonsOf, type Side, type Vec } from "../src/gameday/skeleton.js";
import { Staged } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";
import { limbs } from "./limbs.js";

const squads = new Squads(FILM.men, FILM.plays);
const skeletons = skeletonsOf(RIGS);
const moves = movesOf(MOVEMENT);
const HZ = 60;
/** Meters in a yard. */
const Y = 0.9144;
/** Runs, passes with sacks, misses, pancakes, jams, men driven back and dragging on, picks and every kind of kick. */
const PLAYS = [0, 2, 3, 4, 5, 7, 8, 13, 18, 24, 32, 35, 40, 42, 48, 55, 69, 90, 104, 146, 221];
/** Making a play's bodies takes about half a second. */
const SLOW = 60_000;

const made = new Map<number, { staged: Staged; figures: Figure[] }>();
function on(n: number): { staged: Staged; figures: Figure[] } {
  let had = made.get(n);
  if (had === undefined) {
    const staged = new Staged(FILM.plays[n]!, squads, FILM.game.home.team, skeletons, moves);
    made.set(n, (had = { staged, figures: staged.play.men.map((_, m) => staged.figureOf(staged.bodies[m]!)) }));
  }
  return had;
}
const moment = (t: number): number => Math.round((t - -5.4) * HZ);

/** Every bone of a man on the field at a moment, and a point of one. */
function bent(n: number, m: number, i: number): { point: (bone: number, p: Vec) => Vec } {
  const { staged, figures } = on(n);
  const f = figures[m]!;
  const skeleton = skeletons[staged.play.men[m]!.body];
  const bones = skeleton.bend(f.poses.subarray(i * SIZE, (i + 1) * SIZE), f.x[i]!, f.y[i]!, f.turn[i]!, f.size, f.lift[i]!, new Float32Array(skeleton.count * 12));
  return { point: (bone, p) => carry(bones, bone, ...p) };
}
const apart = (a: Vec, b: Vec): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** The points on the other man that a hold goes to, on the field. */
function targets(n: number, o: number, i: number, hold: Hold): Vec[] {
  const skeleton = skeletons[on(n).staged.play.men[o]!.body];
  const him = bent(n, o, i);
  const pads = 0.11 + skeleton.girth - 0.0095;
  return hold === "chest"
    ? [him.point(skeleton.bone.chest, [0.18, pads, 1.33]), him.point(skeleton.bone.chest, [-0.18, pads, 1.33])]
    : [him.point(skeleton.bone.pelvis, [0, 0.155, 1.0]), him.point(skeleton.bone.pelvis, [0, -0.17, 0.98])];
}
const SIDES: readonly Side[] = ["L", "R"];

describe("men who push each other", () => {
  it("stand a little over a yard apart, their helmets beside each other", () => {
    let [pairs, helmets, near, far] = [0, 0, 9, 0];
    for (const n of PLAYS) {
      const { staged } = on(n);
      const { tracks, men } = staged.play;
      men.forEach((man, m) => {
        const track = tracks[m]!;
        for (let i = 0; i < track.length; i++) {
          const o = track.on[i]!;
          if (track.hold[i] !== "chest" || track.holdOn[i]! < 0.999 || o < m || tracks[o]!.on[i] !== m) continue;
          const d = Math.hypot(track.u[i]! - tracks[o]!.u[i]!, track.r[i]! - tracks[o]!.r[i]!);
          [near, far] = [Math.min(near, d), Math.max(far, d)];
          if (i % 3 !== 0) continue;
          pairs++;
          const [a, b] = [skeletons[man.body], skeletons[men[o]!.body]];
          if (apart(bent(n, m, i).point(a.bone.head, [0, 0.025, 1.7]), bent(n, o, i).point(b.bone.head, [0, 0.025, 1.7])) * Y < 0.24) helmets++;
        }
      });
    }
    expect(pairs).toBeGreaterThan(2000);
    expect(near).toBeGreaterThan(0.93);
    expect(far).toBeLessThan(1.46);
    expect(helmets / pairs).toBeLessThan(0.02);
  }, SLOW);

  it("have their hands where they belong on each other, while the hold shows fully and is in reach", () => {
    let [hands, off] = [0, 0];
    for (const n of PLAYS) {
      const { staged, figures } = on(n);
      const { tracks, men } = staged.play;
      men.forEach((man, m) => {
        const track = tracks[m]!;
        const skeleton = skeletons[man.body];
        const length = (side: Side): number => Math.hypot(...skeleton.jointOf(skeleton.bone[`fore${side}`]).map((v, e) => v - skeleton.jointOf(skeleton.bone[`arm${side}`])[e]!)) + 0.322;
        // not as it begins: the arms are on their way
        for (let i = 12; i < track.length; i += 5) {
          if (track.holdOn[i]! < 0.999 || track.holdOn[i - 12]! < 0.999) continue;
          const to = targets(n, track.on[i]!, i, track.hold[i]!);
          const me = bent(n, m, i);
          for (const [e, side] of SIDES.entries()) {
            const palm = me.point(skeleton.bone[`fore${side}`], skeleton.gripOf(side));
            const shoulder = me.point(skeleton.bone.chest, skeleton.jointOf(skeleton.bone[`arm${side}`]));
            // round the hips either hand may be the one in front
            const spot = track.hold[i] === "chest" ? to[e]! : apart(palm, to[0]!) < apart(palm, to[1]!) ? to[0]! : to[1]!;
            if ((apart(shoulder, spot) * Y) / figures[m]!.size > length(side) * 0.98) continue;
            hands++;
            if (apart(palm, spot) * Y > 0.06) off++;
          }
        }
      });
    }
    expect(hands).toBeGreaterThan(3500);
    expect(off / hands).toBeLessThan(0.01);
  }, SLOW);

  it("moves no arm with a jump as a hold begins, shows and ends", () => {
    const most: Record<string, { by: number; what: string }> = { hand: { by: 0, what: "" }, elbow: { by: 0, what: "" }, between: { by: 0, what: "" } };
    for (const n of PLAYS) {
      const { staged, figures } = on(n);
      figures.forEach((f, m) => {
        const track = staged.play.tracks[m]!;
        if (!track.holdOn.some((much) => much > 0)) return;
        for (const { limb, at, by, off } of limbs(f, skeletons[staged.play.men[m]!.body])) {
          if ((limb !== "hand" && limb !== "elbow") || (track.holdOn[at]! === 0 && track.holdOn[at - 1]! === 0)) continue;
          const what = `play ${n}, man ${m}, ${(at / HZ - 5.4).toFixed(2)} s`;
          if (by * HZ > most[limb]!.by) most[limb] = { by: by * HZ, what };
          if (off > most["between"]!.by) most["between"] = { by: off, what };
        }
      });
    }
    expect(most["hand"]!.by, most["hand"]!.what).toBeLessThan(18);
    expect(most["elbow"]!.by, most["elbow"]!.what).toBeLessThan(18);
    // a picture halfway between two moments has both where they are on their way
    expect(most["between"]!.by, most["between"]!.what).toBeLessThan(0.06);
  }, SLOW);
});

describe("two helmets", () => {
  /** A man who drives forward with his head down, at (x, y), facing `turn`, for a second. */
  const drives = (x: number, y: number, turn: number) => {
    const length = 60;
    const poses = new Float32Array(length * SIZE);
    for (let i = 0; i < length; i++) poses.set(moves.push(0, 1), i * SIZE);
    const same = (v: number): Float32Array => new Float32Array(length).fill(v);
    const figure: Figure = { length, poses, x: same(x), y: same(y), turn: same(turn), lift: same(0), speed: same(0), drop: same(0), size: 1 };
    return { track: new Track(length), figure, skeleton: skeletons.big };
  };
  const heads = (men: ReturnType<typeof drives>[], i: number): Vec[] =>
    men.map(({ figure: f, skeleton }) => {
      const bones = skeleton.local(f.poses.subarray(i * SIZE, (i + 1) * SIZE));
      return skeleton.place(carry(bones, skeleton.bone.head, 0, 0.02, 1.72), f.x[i]!, f.y[i]!, f.turn[i]!, f.size, f.lift[i]!);
    });

  it("that would be in one place pass, each man bending as far as the other", () => {
    // so far from each other that their helmets are level
    const far = 2 * heads([drives(0, 0, 0)], 0)[0]![0];
    const pair = [drives(0, 0, 0), drives(far, 0.05, Math.PI)];
    expect(apart(...(heads(pair, 30) as [Vec, Vec])) * Y).toBeLessThan(0.1);
    const by = passing(pair[0]!, pair[1]!);
    expect([...passing(pair[1]!, pair[0]!)]).toEqual([...by]);
    for (const man of pair) lean(man, by.map((v) => v / 2));
    expect(apart(...(heads(pair, 30) as [Vec, Vec])) * Y).toBeGreaterThan(0.22);
    // and men whose heads are not near each other's stay as they were
    expect(passing(drives(0, 0, 0), drives(far, 0.6, Math.PI)).every((v) => v === 0)).toBe(true);
  });

  it("leave the way around to the two when two men are on one", () => {
    const [left, right] = [new Float32Array(3).fill(0.2), new Float32Array(3).fill(-0.2)];
    const middle = asked([left, right], [[left], [right]], 3);
    expect(Math.abs(middle[1]!)).toBeLessThan(0.001);
    expect(asked([left], [[left, right]], 3)[1]).toBeGreaterThan(0.17);
    expect(asked([left], [[left]], 3)[1]).toBeCloseTo(0.1, 5);
  });
});

describe("the man with the ball is brought down", () => {
  it("has his tackler next to him from the hit until both are down, a hand on his hips until they roll apart", () => {
    let tackles = 0;
    const off = { holds: 0, rolls: 0 };
    for (const n of PLAYS) {
      const { staged } = on(n);
      const { carry: run, men, tracks } = staged.play;
      if (run?.last === undefined) continue;
      tackles++;
      const [m, o] = [men.indexOf(run.last.man), men.indexOf(run.man)];
      const skeleton = skeletons[run.last.man.body];
      // his hands are still on their way up at the hit
      for (let i = moment(run.hit + 0.1); i <= moment(run.falls + 0.6); i++) {
        expect(Math.hypot(tracks[m]!.u[i]! - tracks[o]!.u[i]!, tracks[m]!.r[i]! - tracks[o]!.r[i]!), `play ${n}`).toBeLessThan(1.45);
        const hips = targets(n, o, i, "hips");
        const me = bent(n, m, i);
        const best = Math.min(...SIDES.flatMap((s) => hips.map((h) => apart(me.point(skeleton.bone[`fore${s}`], skeleton.gripOf(s)), h) * Y)));
        const now = i <= moment(run.falls + 0.35) ? "holds" : "rolls";
        off[now] = Math.max(off[now], best);
      }
    }
    expect(tackles).toBeGreaterThan(8);
    expect(off.holds).toBeLessThan(0.15);
    expect(off.rolls).toBeLessThan(0.5);
  }, SLOW);

  it("is down just after the whistle, and the ball is dead where the film has it", () => {
    for (const n of PLAYS) {
      const { staged } = on(n);
      const { carry: run, end, men, tracks } = staged.play;
      if (run === undefined || run.scores) continue;
      expect(run.fallen(end + 0.3), `play ${n}`).toBeGreaterThanOrEqual(1);
      const track = tracks[men.indexOf(run.man)]!;
      const act = track.act[moment(end + 0.3)]!;
      expect(act === (run.floored ? "floored" : "tumble"), `play ${n}, ${act}`).toBe(true);
      const { yards } = FILM.plays[n]!.end;
      // whoever took a pick comes back his own way
      if (yards !== undefined && run.way === 1) expect(Math.abs(run.at(end)[0] - yards), `play ${n}`).toBeLessThan(0.05);
    }
  }, SLOW);

  it("lies a moment, and everybody who went down is up again before the scene ends", () => {
    const down = new Set(["fall", "tumble", "floored", "rise", "sit up"]);
    for (const n of PLAYS) {
      for (const [m, track] of on(n).staged.play.tracks.entries()) expect(down.has(track.act[track.length - 1]!), `play ${n}, man ${m}`).toBe(false);
    }
  }, SLOW);

  it("leaves a man who is getting up where he lies", () => {
    let rises = 0;
    for (const n of PLAYS) {
      const { staged } = on(n);
      const dragged = staged.play.carry?.man;
      for (const [m, track] of staged.play.tracks.entries()) {
        // the man with the ball and whoever has him go where the film's spot is
        if (staged.play.men[m] === dragged || staged.play.men[m] === staged.play.carry?.last?.man) continue;
        for (let i = 1; i < track.length; i++) {
          if (!(track.act[i] === "rise" || track.act[i] === "sit up") || track.act[i - 1] !== track.act[i]) continue;
          rises++;
          expect(Math.hypot(track.u[i]! - track.u[i - 1]!, track.r[i]! - track.r[i - 1]!), `play ${n}, man ${m}`).toBeLessThan(1e-4);
        }
      }
    }
    expect(rises).toBeGreaterThan(100);
  }, SLOW);
});

describe("the throw", () => {
  it("draws back, lets go as the ball leaves, follows through and steps on", () => {
    let throws = 0;
    for (const n of PLAYS) {
      const { staged } = on(n);
      const key = staged.moments.find((m) => m.what === "THROW")?.t;
      // after a pick he goes after the man
      if (key === undefined || FILM.plays[n]!.end.by === "INTERCEPTION") continue;
      const passer = staged.play.men.findIndex((m) => m.job("QUARTERBACK") !== undefined);
      const track = staged.play.tracks[passer]!;
      // hit as he let it go, he does not get to follow through
      if (FILM.plays[n]!.beats.some((b) => b.kind === "HIT" && b.when === "THROWING")) continue;
      throws++;
      const k = (t: number): number => track.k[moment(t)]!;
      expect(k(key), `play ${n}`).toBeCloseTo(2, 0);
      expect(k(key + 0.3), `play ${n}`).toBeGreaterThan(2.9);
      // his arm is through: he steps on out of it, and does not stand there until he is upright
      expect(track.act[moment(key + 0.35)], `play ${n}`).toBe("pass");
      expect(track.act[moment(key + 0.5)], `play ${n}`).toBe("run");
      for (let i = moment(0); i < moment(key + 0.4); i++) {
        if (track.act[i] !== "pass" || track.act[i + 1] !== "pass") continue;
        expect(track.k[i + 1]!, `play ${n}`).toBeGreaterThanOrEqual(track.k[i]! - 1e-6);
      }
    }
    expect(throws).toBeGreaterThan(2);
  }, SLOW);
});

describe("on the field", () => {
  it("moves nobody more than .35 yards between two moments", () => {
    for (const n of PLAYS) {
      for (const [m, track] of on(n).staged.play.tracks.entries()) {
        for (let i = moment(0) + 1; i < track.length; i++) expect(Math.hypot(track.u[i]! - track.u[i - 1]!, track.r[i]! - track.r[i - 1]!), `play ${n}, man ${m}`).toBeLessThan(0.35);
      }
    }
  }, SLOW);

  it("has the same hands every time", () => {
    const first = on(55).figures;
    made.delete(55);
    const again = on(55).figures;
    expect(again.every((f, m) => f.poses.every((v, i) => Object.is(v, first[m]!.poses[i])))).toBe(true);
  }, SLOW);
});

describe("an arm that reaches for a point", () => {
  const skeleton = skeletons.lean;
  const pose = new Float32Array(SIZE);
  it("puts the hand there, and says how far it falls short", () => {
    for (const side of SIDES) {
      const s = side === "L" ? -1 : 1;
      for (const to of [[0.2, 0.45, 1.3], [0.35, 0.3, 1.05], [0.1, 0.4, 1.55], [0.5, 0.15, 1.2]] as const) {
        const a = Float32Array.from(pose);
        const point: Vec = [s * to[0], to[1], to[2]];
        const short = skeleton.reach(a, skeleton.local(pose), side, point, [s * 0.55, -0.2, -1]);
        const hand = carry(skeleton.local(a), skeleton.bone[`fore${side}`], ...skeleton.gripOf(side));
        expect(short).toBeLessThan(0);
        expect(apart(hand, point)).toBeLessThan(0.002);
      }
      expect(skeleton.reach(Float32Array.from(pose), skeleton.local(pose), side, [s * 0.2, 1.4, 1.3], [s, 0, -1])).toBeGreaterThan(0.5);
    }
  });
});
