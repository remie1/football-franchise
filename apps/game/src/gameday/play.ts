/**
 * A play being staged: 22 men, 60 moments a second. What decides it (who is open, who is beaten, who misses, where it
 * ends) is the film's (`GamePlay`, ADR-108); here is what is the same for every kind of play: how the men come to
 * the line, go after the man with the ball, bring him down, and get up again.
 */
import type { GamePlay, PlayBeat, PlayerId } from "@ff/contracts";
import { HZ, Track } from "./body.js";
import type { Blocks } from "./blocks.js";
import type { Meeting, WithBall } from "./carry.js";
import { between, clamp, ease, lerp } from "./math.js";
import type { Man, SideOfBall } from "./man.js";
import { apart, midway, type Spot } from "./path.js";
import type { Flight } from "./ball.js";

export type Beat<K extends PlayBeat["kind"]> = Extract<PlayBeat, { kind: K }>;
export const isBeat = <K extends PlayBeat["kind"]>(kind: K) => (b: PlayBeat): b is Beat<K> => b.kind === kind;

/** What one try at a play teaches the next, so that every man the film names is where he is needed when he is needed. */
export interface Learned {
  /** How far over the ball carrier goes to meet him, in yards. */
  over: Map<string, number>;
  /** How much sooner he leaves for it, in seconds. */
  early: Map<string, number>;
  /** How much of his top speed the ball carrier runs. */
  slower: number;
  /** Who brings a kick back down, when the film does not say and the man of the last try was not there. */
  tackler?: string;
}

/** What happens in a play, for the line under the picture and for whoever talks about it. */
export type What =
  | "SNAP" | "HANDOFF" | "THROW" | "THROWN_AWAY" | "RUNS" | "KICK" | "CATCH" | "DROPPED" | "BROKEN_UP" | "INCOMPLETE" | "PICKED_OFF"
  | "SACK" | "TACKLE" | "TOUCHDOWN" | "SAFETY" | "GOOD" | "NO_GOOD" | "TOUCHBACK" | "DOWNED";
export interface Moment {
  t: number;
  what: What;
}
/** A man whose name belongs on the picture now: `k` is how much of it shows (0 to 1), `note` what he has just done. */
export interface Named {
  man: Man;
  k: number;
  note?: "MISSED" | "TACKLE" | "SACK" | "BROKEN_UP" | "PICKED_OFF" | "DROPPED";
}
/** Where a camera looks: a place, how high over it, and how many yards of the field it takes in. */
export interface Watch {
  at: Spot;
  z: number;
  wide: number;
}

/** When the men leave the huddle, in seconds from the snap; and how long the picture stays after the whistle. */
export const FROM = -5.4;
export const AFTER = 4.4;
/** The most a man is moved aside in a sixtieth of a second, in yards. */
const MOST_ASIDE = 0.04;
/** Where a team gathers: this far behind the ball, or in front of it. */
const HUDDLE = { ball: -7.4, other: 5.2 } as const;

export abstract class Play {
  protected t = FROM;
  carry: WithBall | undefined;
  tracks: Track[] = [];
  /** How often it was tried. */
  tries = 0;
  /** When the ball is dead. */
  abstract readonly end: number;
  /** Where the ball is, in order. */
  readonly flights: Flight[] = [];

  constructor(readonly film: GamePlay, readonly men: readonly Man[], protected readonly learned: Learned) {
    men.forEach((man, i) => {
      man.nth = i;
    });
  }

  /** The middle of the ring a team comes to the line from. */
  protected gathers(side: SideOfBall): Spot {
    return [HUDDLE[side], 0];
  }
  /** Which sideline a man's team has: 1 to the offense's right. */
  benches: Record<SideOfBall, 1 | -1> = { ball: 1, other: -1 };
  protected benchOf(man: Man): Spot {
    return [man.u + (man.own % 7) - 3, 26 * this.benches[man.side]];
  }
  /** Where a man goes when it is over: to the next huddle, or off the field when the other side has the ball now. */
  protected goes(man: Man): Spot {
    const { end } = this.film;
    if (end.points !== undefined || end.lost !== undefined) return this.benchOf(man);
    const team = this.team(man.side);
    const a = (2 * Math.PI * (team.indexOf(man) + 0.35)) / team.length;
    return [(end.yards ?? 0) + HUDDLE[man.side] + Math.cos(a) * 2, Math.sin(a) * 2];
  }

  get to(): number {
    return this.end + AFTER;
  }
  protected readonly find = (id: PlayerId | string | undefined): Man | undefined => this.men.find((m) => m.id === id);
  protected team(side: SideOfBall): Man[] {
    return this.men.filter((m) => m.side === side);
  }
  protected beats<K extends PlayBeat["kind"]>(kind: K): Beat<K>[] {
    return this.film.beats.filter(isBeat(kind));
  }
  protected early(man: Man): number {
    return this.learned.early.get(man.id) ?? 0;
  }

  /** What a man does while the play is on. */
  protected abstract act(man: Man): void;
  /** Whether two men may touch: the man with the ball and the one who brings him down. */
  protected touching(a: Man, b: Man): boolean {
    const { carry, t } = this;
    if (carry === undefined || t < carry.hit - 0.5 || (a !== carry.man && b !== carry.man)) return false;
    return a === carry.last?.man || b === carry.last?.man;
  }
  /** Where the ball is dead: what everybody looks at when it is over. */
  protected dead(): Spot {
    return this.carry?.at(this.t) ?? [0, 0];
  }

  run(): void {
    const n = Math.ceil((this.to - FROM) * HZ) + 1;
    this.tracks = this.men.map(() => new Track(n));
    for (let i = 0; i < n; i++) {
      this.t = FROM + i / HZ;
      for (const man of this.men) {
        man.begin();
        if (this.t <= 0) this.lineUp(man);
        else if (this.t > this.end + 0.12) this.whistle(man);
        else this.act(man);
      }
      if (this.t > 0) this.keepApart();
      this.men.forEach((man, m) => man.record(this.tracks[m]!, i));
    }
  }

  // ---- before the snap

  /** Out of the huddle, to his spot, and set. */
  protected lineUp(man: Man): void {
    const { t } = this;
    const [u, r] = man.home;
    if (t <= FROM) {
      const team = this.team(man.side);
      const a = (2 * Math.PI * (team.indexOf(man) + 0.35)) / team.length;
      const round = man.side === "ball" ? 1.9 : 2.3;
      const [middle, across] = this.gathers(man.side);
      const gathers: Spot = [middle + Math.cos(a) * round, across + Math.sin(a) * round];
      // whoever has far to go is on his way already
      const far = apart(gathers, man.home);
      const away = far > 9.5;
      man.put(away ? midway(man.home, gathers, 9.5 / far) : gathers);
      [man.vu, man.vr] = away ? [((u - gathers[0]) / far) * 3.6, ((r - gathers[1]) / far) * 3.6] : [0, 0];
      man.turn = away ? man.going : Math.atan2(Math.sin(a), -Math.cos(a));
    }
    // a man in motion is under way when the ball is snapped
    const under = man.moving === undefined ? 0 : Math.min(0, Math.max(t, -1.1));
    const place: Spot = man.moving === undefined ? man.home : [u + man.moving[0] * under, r + man.moving[1] * under];
    const set = -1.5 - (man.own % 7) * 0.07 - (man.lineman ? 0.2 : 0);
    if (t < set) {
      const far = man.from(place);
      const leave = far > 8 ? 0 : 0.15 + (man.own % 5) * 0.09;
      if (t - FROM >= leave) man.steer(place, clamp(far / Math.max(0.3, set - 0.25 - t), 1.3, 6.4), { arrive: 0.45, push: 5 });
      const ahead = man.side === "ball" ? 0 : Math.PI;
      man.face(far > 0.9 && man.speed > 0.8 ? man.going : ahead, 6);
      man.does(man.speed > 0.35 || far > 0.5 ? "run" : "stand");
      return;
    }
    if (man.moving !== undefined && t > -1.1) {
      man.steer([place[0] + man.moving[0] * 0.2, place[1] + man.moving[1] * 0.2], Math.hypot(...man.moving) * 1.25, { arrive: 0.2, push: 6 });
      man.face(man.side === "ball" ? man.going : Math.PI, 7);
      man.does(man.side === "ball" ? "run" : "back");
      return;
    }
    const near = ease((t - set) / 0.35);
    const drift = man.side === "other" && man.position !== "DT" && man.set[0]! < 0.6 ? ease(-t / 0.6) * ease((t - set) / 0.8) : 0;
    man.put([lerp(man.u, place[0], near) + Math.sin(t * 1.3 + man.own) * 0.1 * drift, lerp(man.r, place[1], near) + Math.cos(t * 0.9 + man.own * 2) * 0.08 * drift]);
    man.face(man.side === "ball" ? 0 : Math.PI, 6);
    man.does("stance");
    if (!man.lineman) man.eyes = man.toward([0, 0]);
  }

  // ---- after the man with the ball

  /** Where he has to run to meet the carrier, `gap` yards behind him and `aside` yards to one side. */
  protected meeting(man: Man, carry: WithBall, top: number, gap: number, aside: number): Spot {
    let ahead = 0;
    let place = carry.at(this.t);
    while (ahead < 3) {
      place = carry.at(Math.min(this.t + ahead, carry.scores ? carry.end + 1 : carry.end));
      if (man.from(place) <= top * ahead + gap) break;
      ahead += 0.08;
    }
    const h = carry.heading(this.t + ahead);
    return [place[0] - Math.cos(h) * gap - Math.sin(h) * aside, place[1] + Math.sin(h) * gap - Math.cos(h) * aside];
  }
  /** The next time the film has this man meet the ball carrier, once he has to be on his way to it. */
  protected due(man: Man): { meeting: Meeting; last: boolean } | undefined {
    const { carry, t } = this;
    if (carry === undefined) return undefined;
    const missed = carry.tries.find((m) => m.man === man && t < m.t + (carry.last?.man === man || carry.tries.some((o) => o.man === man && o.t > m.t) ? 0 : 9));
    const meeting = missed ?? (carry.last?.man === man ? carry.last : undefined);
    if (meeting === undefined) return undefined;
    const needs = man.from(meeting.spot) / (man.legs.top * 0.82) + 0.3 + this.early(man);
    return t >= meeting.t - needs ? { meeting, last: missed === undefined } : undefined;
  }
  /** Takes the straight way to a place, to be there at `t` and not before. */
  protected comesTo(man: Man, spot: Spot, t: number, eyes: Spot): void {
    const left = Math.max(1 / HZ, t - this.t);
    man.steer(spot, clamp(man.from(spot) / left, 0.9, man.legs.top * 1.12), { arrive: 0.1, push: left < 0.6 ? 13 : man.legs.first * 1.5 });
    man.face(man.speed > 3 && left > 0.4 ? man.going : man.toward(eyes), 9);
    man.eyes = man.toward(eyes);
    man.does(man.speed < 2.6 && left < 1.4 ? "ready" : "run");
  }
  /** Goes to the meeting the film gives him; false when he has none yet. */
  protected meets(man: Man): boolean {
    const due = this.due(man);
    if (due === undefined || this.carry === undefined) return false;
    if (due.last) this.bringDown(man, this.carry, due.meeting);
    else this.dive(man, this.carry, due.meeting);
    return true;
  }
  /** Runs after him with the others, and does not get there: that is for the man the film names. */
  protected pursue(man: Man, carry: WithBall, effort = 0.94): void {
    const now = carry.at(this.t);
    const rank = man.own % 5;
    const far = man.from(now);
    const side = man.r > now[1] ? -1 : 1;
    man.eyes = man.toward(now);
    // the runner comes his way: he is caught leaning, and lets him by
    for (let ahead = 0.1; ahead < 1.1; ahead += 0.1) {
      const [u, r] = carry.at(this.t + ahead);
      if (Math.abs(u - man.u) > 0.8 || Math.abs(r - man.r) > 2.1) continue;
      const aside = Math.sign(man.r - r) || 1;
      man.steer([man.u - 0.4 * carry.way, r + aside * 2.4], 4.2, { push: 9 });
      man.face(man.toward(now), 7);
      man.does(man.speed > 0.8 ? "back" : "ready");
      return;
    }
    const aim = this.meeting(man, carry, man.legs.top * effort, 1.9 + rank * 1.05, side * (0.8 + rank * 0.5));
    man.steer(aim, far < 2.4 ? 4.8 : man.legs.top * effort, { push: man.legs.first * 1.2 });
    man.faceOn(now, 8);
    man.does("run");
  }
  /** His chance at the man with the ball, and his miss. */
  protected dive(man: Man, carry: WithBall, miss: Meeting): void {
    const late = this.t - miss.t;
    if (late < 0) {
      const wait = clamp(-late / 0.8, 0, 1);
      const aim: Spot = [miss.spot[0] + 0.7 * carry.way * wait, miss.spot[1] + miss.side * 0.5 * wait];
      man.steer(aim, clamp(man.from(aim) / Math.max(0.06, -late), 1.2, man.legs.top * 1.12), { arrive: 0.08, push: 15 });
      man.face(man.speed > 2.4 ? man.going : man.toward(carry.at(this.t)), 9);
      man.eyes = man.toward(carry.at(this.t));
      man.does(late > -0.28 ? "lunge" : "run", ease((late + 0.28) / 0.28));
      return;
    }
    man.fell ??= this.t;
    this.onTheGrass(man);
  }
  /** Goes down where he is, and gets up again. */
  protected onTheGrass(man: Man, stays = 1.15): void {
    const since = this.t - (man.fell ?? this.t);
    man.coast(since < 0.5 ? 0.93 : 0.8);
    if (since < stays) man.does(man.floored ? "floored" : "fall", clamp(since / 0.42, 0, 1));
    else if (since < stays + 1) man.does(man.floored ? "sit up" : "rise", since - stays);
    else man.does("stand");
  }
  /** Runs him down: there when the film says so, and down with him. */
  protected bringDown(man: Man, carry: WithBall, last: Meeting): void {
    const left = last.t - this.t;
    const now = carry.at(this.t);
    if (left > 0) {
      this.comesTo(man, last.spot, last.t, now);
      if (left < 0.24) man.does("lunge", ease(1 - left / 0.24));
      return;
    }
    man.fell ??= this.t;
    const at = carry.at(this.t);
    if (this.t < carry.end) man.steer([at[0] + 0.35 * carry.way, at[1] + last.side * 0.3], 5, { arrive: 0.2, push: 16 });
    else man.coast(0.9);
    man.does("fall", clamp(-left / 0.45, 0, 1));
  }
  /** Everybody else, once there is a man to run down: his own side blocks for him, the other side comes. */
  protected downTheField(man: Man, carry: WithBall, blocks: Blocks): void {
    if (man.side === carry.man.side) {
      const block = blocks.of(man, this.t);
      if (block === undefined) this.escorts(man, carry);
      else blocks.drive(man, block, this.t, carry);
      return;
    }
    if (this.meets(man)) return blocks.loose(man);
    if (man.fell !== undefined) return this.onTheGrass(man);
    const block = blocks.against(man);
    if (block === undefined) this.pursue(man, carry, man.lineman ? 0.8 : 0.94);
    else blocks.resist(man, block, this.t, carry);
  }
  /** Down the field behind the ball, looking for somebody to block. */
  protected escorts(man: Man, carry: WithBall): void {
    const now = carry.at(this.t);
    const side = Math.sign(man.r - now[1]) || 1;
    man.steer([now[0] - (2.5 + (man.own % 4)) * carry.way, now[1] + side * (2.6 + (man.own % 3))], man.legs.top * (man.lineman ? 0.55 : 0.75));
    man.faceOn(now, 6, 1);
    man.does("run");
  }
  /** How far the man with the ball was from where his run starts, and when. */
  private off: { man: Man; t: number; by: Spot } | undefined;
  /** The man with the ball. */
  protected runs(man: Man, carry: WithBall): void {
    const { t } = this;
    const [u, r] = carry.at(t);
    if (this.off?.man !== man) this.off = { man, t, by: [man.u + man.vu / HZ - u, man.r + man.vr / HZ - r] };
    const left = 1 - ease((t - this.off.t) / 0.7);
    man.put([u + this.off.by[0] * left, r + this.off.by[1] * left]);
    if (man.speed > 1 && t < carry.hit) man.face(man.going, 11);
    const fallen = carry.fallen(t);
    if (fallen > 0) man.does("tumble", fallen);
    else man.does("run");
    man.arms = "tuck";
    man.armsOn = ease((t - carry.takes) / 0.22);
  }

  // ---- after the whistle

  protected whistle(man: Man): void {
    const { t, carry } = this;
    const over = t - this.end;
    const down = this.dead();
    if (carry !== undefined && man === carry.man && !carry.scores) {
      man.put(down);
      const up = 1.55;
      man.does(over < up ? "tumble" : over < up + 1 ? "rise" : "stand", over < up ? 1 : over - up);
      man.arms = "tuck";
      man.armsOn = 1 - ease((over - 1.8) / 0.4);
      return;
    }
    if (carry !== undefined && man === carry.last?.man) {
      if (over < 1.2) {
        man.coast(0.9);
        man.does("fall", 1);
      } else if (over < 2.2) man.does("rise", over - 1.2);
      else this.wander(man);
      return;
    }
    if (man.fell !== undefined && t < man.fell + 2.15) {
      this.onTheGrass(man);
      return;
    }
    if (carry?.scores === true && carry.way === 1 && this.celebrates(man, carry, over)) return;
    if (over < 1.1 + (man.own % 9) * 0.16) {
      // his friends come to him, the others pull up
      const friend = carry !== undefined && man.side === carry.man.side && !man.lineman && man.from(down) < 22;
      const ring = 1.7 + (man.own % 3) * 0.5;
      if (friend && man.from(down) > ring) {
        const a = Math.atan2(man.r - down[1], man.u - down[0]);
        man.steer([down[0] + Math.cos(a) * ring, down[1] + Math.sin(a) * ring], 4.4, { arrive: 1.4 });
      } else man.coast();
      man.faceOn(down, 5, 1.6);
      man.eyes = man.toward(down);
      man.does("stand");
      return;
    }
    this.wander(man);
  }
  /** He scored: he slows down in the end zone and throws his arms up, and his teammates run to him. */
  private celebrates(man: Man, carry: WithBall, over: number): boolean {
    const at = carry.at(this.t);
    if (man === carry.man) {
      man.put(at);
      if (man.speed > 1) man.face(man.going, 8);
      else if (over > 1.2) man.face(Math.PI * 0.9, 3);
      man.does("cheer", ease((over - 0.7) / 0.4) * (1 - ease((over - 3.2) / 0.6)));
      return true;
    }
    if (man.side !== carry.man.side || man.from(at) > 45) return false;
    const a = Math.atan2(man.r - at[1], man.u - at[0]);
    const ring = 1.3 + (man.own % 4) * 0.35;
    if (man.from(at) > ring + 0.2) man.steer([at[0] + Math.cos(a) * ring, at[1] + Math.sin(a) * ring], 5.6 + (man.own % 5) * 0.3, { arrive: 1.2 });
    else man.coast(0.9);
    man.faceOn(at, 6, 1.2);
    man.does(man.from(at) < 4 && man.own % 3 !== 0 ? "cheer" : "run", ease((over - 1) / 0.5));
    return true;
  }
  /** Off to where the next play starts. */
  protected wander(man: Man): void {
    const spot = this.goes(man);
    const far = man.from(spot);
    man.steer(spot, lerp(1.75 + (man.own % 5) * 0.13, 4 + (man.own % 6) * 0.2, ease((far - 7) / 9)), { arrive: 0.9, push: 4.2 });
    man.face(far > 1 && man.speed > 0.5 ? man.going : man.toward([spot[0], 0]), 3.4);
    man.does("stand");
  }

  // ---- nobody stands inside anybody

  private keepApart(): void {
    const { men, t } = this;
    const moved = men.map(() => [0, 0] as [number, number]);
    for (let i = 0; i < men.length; i++) {
      for (let j = i + 1; j < men.length; j++) {
        const [a, b] = [men[i]!, men[j]!];
        const [du, dr] = [b.u - a.u, b.r - a.r];
        const far = Math.hypot(du, dr);
        // two who line up closer than that (the center and a passer under him) get no farther apart than they were
        const least = Math.min(a.act === "engage" || b.act === "engage" ? 0.8 : 1, t < 0.7 ? apart(a.home, b.home) : 9);
        if (far >= least || far < 1e-3 || this.touching(a, b)) continue;
        const [fa, fb] = [a.placed || (a.shoves && !b.shoves) ? 0 : 1, b.placed || (b.shoves && !a.shoves) ? 0 : 1];
        if (fa + fb === 0) continue;
        // they stop each other, and are eased apart
        const [nu, nr] = [du / far, dr / far];
        const closing = Math.min(4, Math.max(0, (a.vu - b.vu) * nu + (a.vr - b.vr) * nr) / (fa + fb));
        const k = Math.min((least - far) * lerp(0.18, 0.5, (least - far) / least), MOST_ASIDE);
        a.vu -= nu * closing * fa;
        a.vr -= nr * closing * fa;
        b.vu += nu * closing * fb;
        b.vr += nr * closing * fb;
        moved[i]![0] -= nu * k * fa;
        moved[i]![1] -= nr * k * fa;
        moved[j]![0] += nu * k * fb;
        moved[j]![1] += nr * k * fb;
      }
    }
    men.forEach((man, i) => {
      // a man between two others is not thrown about
      const [du, dr] = moved[i]!;
      const over = Math.max(1, Math.hypot(du, dr) / MOST_ASIDE);
      man.u += du / over;
      man.r += dr / over;
      if (man.placed) return;
      const quick = Math.max(1, man.speed / man.legs.top);
      man.vu /= quick;
      man.vr /= quick;
    });
  }

  // ---- is everybody where the film needs him?

  /** The meetings that did not come off: who was how far away, over (across the field) and in all. */
  protected missed(man: Man, t: number, spot: Spot): { over: number; far: number } {
    const track = this.tracks[this.men.indexOf(man)]!;
    const i = clamp(Math.round((t - FROM) * HZ), 0, track.length - 1);
    const at: Spot = [track.u[i]!, track.r[i]!];
    return { over: at[1] - spot[1], far: apart(at, spot) };
  }
  /** Every time and place the film needs a defender at. */
  protected meetings(): Meeting[] {
    return this.carry === undefined ? [] : [...this.carry.tries, ...(this.carry.last === undefined ? [] : [this.carry.last])];
  }
  /** What to do better next time; false when nothing needs to be. */
  learn(): boolean {
    const meets = this.meetings();
    let worst = 0;
    for (const m of meets) {
      const { over, far } = this.missed(m.man, m.t, m.spot);
      worst = Math.max(worst, far);
      if (far < 0.9) continue;
      this.learned.over.set(m.man.id, clamp((this.learned.over.get(m.man.id) ?? 0) + over * 0.6, -14, 14));
      this.learned.early.set(m.man.id, this.early(m.man) + 0.25 + far / m.man.legs.top);
    }
    if (worst > 3) this.learned.slower = Math.max(0.72, this.learned.slower - 0.07);
    return worst >= 0.9;
  }
  /** Where a man has to be at a moment, besides the meetings that can be learned. */
  protected alsoAt(): Pick<Meeting, "man" | "t" | "spot">[] {
    return [];
  }
  /** After the last try: whoever is still a step short of where the film needs him takes a little longer strides, and is there. */
  settle(): void {
    const { carry } = this;
    const before = new Map<Man, number>();
    for (const { man, t, spot } of [...this.meetings(), ...this.alsoAt()].sort((a, b) => a.t - b.t)) {
      const track = this.tracks[this.men.indexOf(man)]!;
      const nth = (at: number): number => clamp(Math.round((at - FROM) * HZ), 0, track.length - 1);
      const there = nth(t);
      const [du, dr] = [spot[0] - track.u[there]!, spot[1] - track.r[there]!];
      const far = Math.hypot(du, dr);
      // where he was needed before this he stays
      const takes = Math.max(0.05, Math.min(clamp(far / 1.4, 0.5, 2.6), t - (before.get(man) ?? 0.15)));
      before.set(man, t);
      if (far < 0.15) continue;
      const was = { u: track.u.slice(), r: track.r.slice() };
      const last = carry?.last?.man === man && carry.last.t === t ? carry.last : undefined;
      const short = (i: number): number => {
        const [u, r] = carry!.at(FROM + i / HZ);
        return Math.hypot(was.u[i]! - u - 0.35 * carry!.way, was.r[i]! - r - last!.side * 0.3);
      };
      // how much of it is left afterwards: none once he has hold of the man he brings down, or runs with the ball
      const left = (i: number): number => {
        const since = (i - there) / HZ;
        if (since <= 0) return ease(1 + since / takes);
        if (man === carry?.man) return 1 - ease(since / 0.7);
        if (last === undefined) return 1 - ease((since - 1.2) / 2.5);
        return clamp(short(Math.min(i, nth(carry!.end))) / Math.max(0.1, short(there)), 0, 1);
      };
      for (let i = nth(t - takes); i < track.length; i++) {
        const k = left(i);
        track.u[i] = was.u[i]! + du * k;
        track.r[i] = was.r[i]! + dr * k;
      }
    }
  }

  // ---- what a screen makes of it

  /** What happened, in order. */
  abstract moments(): Moment[];
  /** How a man with the ball ends up. */
  protected ending(): Moment[] {
    const { carry, film, end } = this;
    if (carry === undefined) return [];
    return [carry.scores ? { t: end, what: "TOUCHDOWN" } : { t: carry.hit, what: film.end.points?.how === "SAFETY" ? "SAFETY" : "TACKLE" }];
  }
  /** The men the league speaks of in this play; nobody else is ever named. */
  private readonly told = new Set<string>();
  protected isTold(man: Man): boolean {
    if (this.told.size === 0) {
      for (const beat of this.film.beats) for (const id of Object.values(beat)) if (typeof id === "string") this.told.add(id);
    }
    return this.told.has(man.id);
  }
  /** Whose names belong on the picture at a moment. */
  named(t: number): Named[] {
    const { carry, end } = this;
    const out: Named[] = [];
    const before = between(t, FROM + 0.9, -0.3, 0.4);
    // whoever may have the ball in his hands soon, and not who it will be
    if (before > 0) for (const man of this.team("ball")) if (["QB", "RB", "FB", "WR", "TE"].includes(man.position) && this.film.snap !== undefined) out.push({ man, k: before });
    if (carry === undefined) return out;
    out.push({ man: carry.man, k: between(t, carry.takes + 0.2, end + 2.4) });
    for (const m of carry.tries) out.push({ man: m.man, k: between(t, m.t - 0.25, m.t + 1.5), note: "MISSED" });
    // the man who brings him down is named only when the film says it was he: else the staging chose him
    const downs = carry.last?.man.id;
    if (carry.last !== undefined && this.film.beats.some((b) => (b.kind === "TACKLE" || b.kind === "SACK") && b.by === downs)) out.push({ man: carry.last.man, k: between(t, carry.hit - 0.3, end + 2.4), note: "TACKLE" });
    return out;
  }
  /** Where the camera looks, before anybody smooths it. */
  watch(t: number): Watch {
    const near = ease((t + 1.6) / 1.8);
    return this.follows(t, { at: [lerp(8, 3.5, near), 0], z: 1, wide: lerp(45, 35, near) });
  }
  /** With the man who has the ball, a little ahead of him, and closer still when he is brought down. */
  protected follows(t: number, from: Watch): Watch {
    const { carry, end } = this;
    if (carry === undefined || t < carry.takes) return from;
    const goes = ease((t - carry.takes) / 1.4);
    const [u, r] = carry.at(Math.min(t, end + 0.6));
    const ahead = lerp(3.4, 0.6, ease((t - end + 0.3) / 1.4)) * carry.way;
    const close = lerp(24, 19, ease((t - end + 0.7) / 1.7));
    return { at: [lerp(from.at[0], u + ahead, goes), lerp(from.at[1], r, goes)], z: 1, wide: lerp(from.wide, close, goes) };
  }
}
