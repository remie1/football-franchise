/** Coverage: where a man without the ball in his hands wants to be, so that every receiver is as open as the film says. */
import type { FieldZone, WindowWord } from "@ff/contracts";
import { clamp, ease, lerp } from "./math.js";
import type { Man } from "./man.js";
import { apart, midway, type Spot } from "./path.js";
import type { Beat } from "./play.js";
import { LANE } from "./routes.js";

/** How far the nearest man is, by the film's word for it, in yards. */
const ROOM: Record<WindowWord, number> = { NO_WINDOW: 0.95, COVERED: 1.2, TIGHT_WINDOW: 1.7, OPEN: 2.9, WIDE_OPEN: 5 };
/** How deep a man plays who has that part of the field. */
export const DEPTH: Record<FieldZone["vertical"], number> = { BACKFIELD: 3.2, SHORT: 7.5, INTERMEDIATE: 13, DEEP: 21, VERY_DEEP: 28 };

export interface Runner {
  man: Man;
  at: (t: number) => Spot;
}
interface Said {
  t: number;
  room: number;
}
export interface CoverAsk {
  defenders: readonly Man[];
  runners: readonly Runner[];
  windows: readonly Beat<"WINDOW">[];
  clock: (at: number) => number;
  /** When the ball is thrown, or the play breaks down. */
  key: number;
  passerAt: (t: number) => Spot;
  /** The man the ball goes to, and how much room he has when it comes. */
  target?: { man: Man; room?: number };
}

export class Cover {
  private readonly said = new Map<Man, Said[]>();
  /** Who has whom. */
  private readonly has = new Map<Man, Runner>();

  constructor(private readonly ask: CoverAsk) {
    const { defenders, runners, windows, clock, key, target } = ask;
    for (const runner of runners) {
      const said = windows.filter((w) => w.receiver === runner.man.id).map((w) => ({ t: clock(w.at ?? 0), room: ROOM[w.window] }));
      if (target?.man === runner.man && target.room !== undefined) said.push({ t: key + 0.6, room: target.room });
      this.said.set(runner.man, said);
    }
    for (const man of defenders) {
      const runner = runners.find((q) => q.man.id === man.job("MAN")?.man);
      if (runner !== undefined) this.has.set(man, runner);
    }
    // a receiver nobody follows, and who is covered all the same: the nearest man whose part of the field he is in
    const first = (q: Runner): number => (q.man === target?.man ? 0 : 1);
    for (const runner of [...runners].sort((a, b) => first(a) - first(b))) {
      const last = this.said.get(runner.man)!.at(-1);
      if (last === undefined || last.room > 2 || [...this.has.values()].includes(runner)) continue;
      const there = runner.at(last.t);
      const free = defenders.filter((d) => !this.has.has(d) && d.job("RUSH") === undefined).map((d) => ({ d, far: apart(this.landmark(d), there) })).sort((a, b) => a.far - b.far)[0];
      if (free !== undefined && free.far < 17) this.has.set(free.d, runner);
    }
  }

  /** How far away everybody has to be from him. */
  room(runner: Runner, t: number): number {
    const said = this.said.get(runner.man) ?? [];
    let room = said[0]?.room ?? 2.4;
    room = lerp(2.4, room, ease((t - (said[0]?.t ?? 9) + 0.8) / 0.8));
    for (let i = 1; i < said.length; i++) room = lerp(room, said[i]!.room, ease((t - said[i]!.t + 0.45) / 0.45));
    return room;
  }
  /** The man he follows, if he follows one. */
  mine(man: Man): Man | undefined {
    return this.has.get(man)?.man;
  }
  private landmark(man: Man): Spot {
    const zone = man.job("ZONE");
    if (zone === undefined) return man.home;
    const u = DEPTH[zone.zone.vertical];
    return [zone.zone.vertical.endsWith("DEEP") ? Math.max(u, man.home[0] + 4) : u, LANE[zone.zone.horizontal]];
  }

  /** Where he wants to be, and how fast he goes there. */
  private wants(man: Man, t: number): { spot: Spot; top: number } {
    const { runners, key, passerAt } = this.ask;
    const mine = this.has.get(man);
    const follows = man.job("MAN") !== undefined;
    const deep = man.job("ZONE")?.zone.vertical.endsWith("DEEP") === true;
    let spot: Spot;
    let top = man.legs.top * 0.72;
    if (follows && mine === undefined) spot = [man.home[0] + 0.5, lerp(man.home[1], passerAt(t)[1], 0.3)];
    else if (follows) spot = this.stays(man, mine!, t);
    else {
      // to his part of the field first, and within it toward whoever comes through
      const [u, r] = this.landmark(man);
      const near = runners.map((q) => ({ q, at: q.at(t + 0.25) })).filter(({ at }) => Math.abs(at[1] - r) < 8.5).sort((a, b) => (deep ? b.at[0] - a.at[0] : Math.abs(a.at[1] - r) + Math.abs(a.at[0] - u) * 0.4 - Math.abs(b.at[1] - r) - Math.abs(b.at[0] - u) * 0.4))[0];
      spot = near === undefined ? [u, r] : deep ? [Math.max(man.home[0] + Math.min(t, 1.3) * 3.6, near.at[0] + 2.4), lerp(r, near.at[1], 0.55)] : [u, lerp(r, near.at[1], 0.4)];
      if (mine !== undefined) {
        const when = this.said.get(mine.man)!.at(-1)?.t ?? key;
        const k = ease((t - when + 1.15) / 1);
        spot = midway(spot, this.near(man, mine, t, deep), k);
        top = lerp(top, man.legs.top * 1.02, k);
      }
    }
    if (follows) top = man.legs.top * 1.04;
    // and nobody closer to a receiver than the film has it
    for (const q of runners) {
      const at = q.at(t + 0.12);
      const room = this.room(q, t);
      const far = apart(spot, at);
      if (q === mine || far >= room) continue;
      const a = far < 0.05 ? Math.atan2(man.r - at[1], man.u - at[0]) : Math.atan2(spot[1] - at[1], spot[0] - at[0]);
      spot = [at[0] + Math.cos(a) * room, at[1] + Math.sin(a) * room];
    }
    return { spot, top };
  }
  /** With his man wherever he goes: off him first, then as close as the film has it, on the inside and a step behind. */
  private stays(man: Man, mine: Runner, t: number): Spot {
    const [u, r] = mine.at(t + 0.1);
    const inside = -Math.sign(u > -0.5 && Math.abs(r) > 1 ? r : mine.man.out) || 1;
    const press = man.job("MAN")?.technique === "PRESS";
    const cushion: Spot = press ? [Math.max(man.home[0], u + 0.4), r + inside * 1.05] : [Math.max(man.home[0] + Math.min(t, 1) * 1.6, u + 2.2), lerp(man.home[1], r + inside * 0.8, ease(t / 1.2))];
    return midway(cushion, this.near(man, mine, t, false), ease((t - this.ask.key * (press ? 0.2 : 0.42)) / (this.ask.key * 0.42)));
  }
  private near(man: Man, mine: Runner, t: number, over: boolean): Spot {
    const at = mine.at(t + 0.05);
    const before = mine.at(t - 0.12);
    const room = this.room(mine, t);
    const [hu, hr] = [at[0] - before[0], at[1] - before[1]];
    const v = Math.hypot(hu, hr);
    const inside = -Math.sign(Math.abs(at[1]) > 1 ? at[1] : man.r || 1);
    // over the top of him, or on the inside and behind the way he is going
    let [ou, or] = over ? [0.85, inside * 0.5] : [v > 0.15 ? (-hu / v) * 0.6 : 0.35, inside * 0.8 + (v > 0.15 ? (-hr / v) * 0.5 : 0)];
    const o = Math.hypot(ou, or) || 1;
    [ou, or] = [ou / o, or / o];
    return [at[0] + ou * room, at[1] + or * room];
  }

  /** A moment of a man in coverage, his eyes on the quarterback or on his man. */
  play(man: Man, t: number): void {
    const { passerAt } = this.ask;
    const { spot, top } = this.wants(man, t);
    man.steer(spot, top, { arrive: 0.5, push: man.legs.first * 1.25 });
    const now = passerAt(t);
    const mine = this.has.get(man);
    const watches = man.job("MAN") !== undefined && mine !== undefined ? mine.man.spot : now;
    // he backs up while his place is behind him, and does not change his mind about it at every step
    const does = man.act === "back";
    const backward = man.vu > (does ? 0.2 : 0.6) && spot[0] - man.u > (does ? 0.1 : 0.6) && man.speed < (does ? 5.6 : 5) && man.u < 26;
    man.face(backward ? man.toward(now) : man.speed > 1.4 ? man.going : man.toward(now), 7);
    man.eyes = man.toward(watches);
    man.does(backward ? "back" : man.speed > 0.9 ? "run" : "ready");
  }
  /** While the ball is in the air: to where it comes down, and no closer than the film has it. */
  breaks(man: Man, t: number, spot: Spot, lands: number, room: number): void {
    const far = man.from(spot);
    if (far > 26) return this.play(man, t);
    const a = Math.atan2(man.r - spot[1], man.u - spot[0]);
    const keep = Math.max(room, 1.2) + (man.own % 4) * 0.5;
    man.steer([spot[0] + Math.cos(a) * keep, spot[1] + Math.sin(a) * keep], clamp((far - keep) / Math.max(0.2, lands - t), 1.5, man.legs.top * 0.95), { arrive: 0.5, push: man.legs.first * 1.3 });
    man.faceOn(spot, 8);
    man.eyes = man.toward(spot);
    man.does(man.speed > 0.9 ? "run" : "ready");
  }
}
