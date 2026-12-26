/** A run from scrimmage: the handoff, the blocks at the line and beyond it, the hole, and whoever closes it. */
import type { GamePlay, RunGap, RunSide } from "@ff/contracts";
import { Blocks } from "./blocks.js";
import { Carry } from "./carry.js";
import { clamp, lerp } from "./math.js";
import type { Man } from "./man.js";
import { glide, type Spot } from "./path.js";
import { Play, isBeat, type Learned, type Moment } from "./play.js";

/** The middle of a gap, in yards from the ball. */
const GAPS: Record<RunGap, number> = { A: 0.8, B: 2.35, C: 4.1, D: 6.9 };
export const gapAt = (side: RunSide | undefined, gap: RunGap | undefined): number => (side === "LEFT" ? -1 : 1) * GAPS[gap ?? "A"];

/** When the passer has the ball. */
export const snapTakes = (depth: number): number => (depth < -3 ? 0.34 : 0.14);

export class RunPlay extends Play {
  declare readonly carry: Carry;
  readonly end: number;
  private readonly passer: Man | undefined;
  private readonly passerAt: ((t: number) => Spot) | undefined;
  /** Where the ball carrier goes through, and when he takes the ball. */
  private readonly hole: Spot;
  private readonly takes: number;
  private readonly tossed: boolean;
  private readonly blocks: Blocks;

  constructor(film: GamePlay, men: readonly Man[], learned: Learned) {
    super(film, men, learned);
    const given = film.beats.findIndex(isBeat("CARRY"));
    const carries = this.beats("CARRY")[0];
    const back = this.find(carries?.by) ?? men.find((m) => m.side === "ball" && m.position === "RB") ?? men[0]!;
    this.passer = men.find((m) => m.job("QUARTERBACK") !== undefined);
    const drawn = back.job("CARRY");
    const to = gapAt(carries?.side ?? drawn?.side, carries?.gap ?? drawn?.gap);
    const wants = drawn === undefined ? to : gapAt(drawn.side, drawn.gap);
    const s = Math.sign(wants);
    this.hole = [0.5, to];
    const call = film.calls?.offense.call ?? "";
    const gun = (this.passer?.home[0] ?? -5) < -3;
    const sneak = back === this.passer;
    this.tossed = !sneak && /toss/i.test(call);
    const yards = film.end.yards ?? 0;

    // where he takes the ball, his way to the hole, and through it when the play gets that far
    const mesh: Spot = this.tossed ? [back.home[0] + 0.7, back.home[1] + s * 4.2] : gun ? [-4.45, s * 0.3 + back.home[1] * 0.25] : [-4.7, s * 0.55];
    const turns = Math.abs(to - wants) > 1;
    const aims: Spot[] = this.tossed ? [[-3.2, s * 6.6]] : [[-2.4, lerp(mesh[1], wants, turns ? 0.75 : 0.62)]];
    const by = [mesh, ...aims, this.hole];
    const starts = sneak ? snapTakes(back.home[0]) : /draw/i.test(call) ? 0.75 : 0.2 + (back.own % 4) * 0.03;
    this.carry = new Carry({
      man: back, from: starts, start: back.home, takes: !sneak, by: sneak ? [] : by, patience: 6.2,
      beats: film.beats.slice(given + 1), toGo: film.start.yardsToGo, end: yards,
      tackler: this.tackler(), find: this.find, over: learned.over, slower: learned.slower,
    });
    this.takes = this.carry.takes;
    this.end = this.carry.end;

    const got = snapTakes(this.passer?.home[0] ?? -5);
    if (this.passer !== undefined && !sneak) {
      const [u, r] = this.passer.home;
      const gives: Spot = this.tossed ? [u - 1.1, r + s * 0.4] : [mesh[0] - (gun ? 0.55 : -0.35), mesh[1] - s * 0.55];
      const when = this.tossed ? this.takes - 0.5 : this.takes;
      this.passerAt = glide([[0, u, r], [got, u - 0.1, r], [when, ...gives], [when + 0.9, gives[0] - 1.6, gives[1] - s * 1.8], [when + 2.2, gives[0] - 2.4, gives[1] - s * 4]]);
    }
    this.blocks = new Blocks(to);
    this.planBlocks();

    this.flights.push({ kind: "flies", from: 0, to: got, out: [0, 0, 0.16], into: this.passer ?? back, high: gun ? 0.25 : 0 });
    if (!sneak && this.passer !== undefined) {
      this.flights.push({ kind: "held", from: got, by: this.passer });
      if (this.tossed) this.flights.push({ kind: "flies", from: this.takes - 0.48, to: this.takes, out: this.passer, into: back, high: 0.3 });
    }
    this.flights.push({ kind: "held", from: sneak ? got : this.takes, by: back });
  }

  /** The man who brings him down; when the league does not say who it was, the nearest one not busy with a miss. */
  private tackler(): Man | undefined {
    const tackle = this.beats("TACKLE")[0];
    if (tackle === undefined) return undefined;
    const named = this.find(tackle.by);
    if (named !== undefined) return named;
    const missed = new Set(this.beats("MISSED_TACKLE").map((b) => b.by));
    const near = (m: Man): number => m.from([tackle.yards, this.hole[1]]);
    return this.team("other").filter((m) => !missed.has(m.id)).sort((a, b) => near(a) - near(b))[0];
  }

  private planBlocks(): void {
    const { blocks, carry } = this;
    for (const b of this.beats("BLOCK")) {
      const by = this.find(b.by);
      if (by === undefined || by === carry.man) continue;
      const pulls = by.job("BLOCK")?.pulls === true && !blocks.has(by);
      // a block out in the open is the one he was sent to make, or the next man he finds
      if (b.at === undefined) blocks.send(by, this.find(b.on), b.went, by.job("LEAD_BLOCK")?.man === b.on ? 0 : this.takes + 0.3, { space: true });
      else blocks.send(by, this.find(b.on), b.went, b.at < 0.75 ? 0 : 1.05, { pulls });
    }
    for (const man of this.team("ball")) {
      if (blocks.has(man) || man === carry.man) continue;
      const [block, lead] = [man.job("BLOCK"), man.job("LEAD_BLOCK")];
      if (block !== undefined) blocks.send(man, this.find(block.man), "STANDOFF", 0, { pulls: block.pulls });
      else if (lead !== undefined) blocks.send(man, this.find(lead.man), "SEALED", 0, { space: true });
    }
  }

  moments(): Moment[] {
    const sneak = this.carry.man === this.passer;
    return [{ t: 0, what: "SNAP" }, ...(sneak ? [] : [{ t: this.takes, what: "HANDOFF" } as const]), ...this.ending()];
  }

  protected act(man: Man): void {
    const { carry, t } = this;
    if (man === carry.man) {
      if (t < carry.from) man.does("stance");
      else this.runs(man, carry);
      return;
    }
    if (man === this.passer && this.passerAt !== undefined) return this.handsOff(man);
    const free = man.side === "other" && man.fell === undefined && this.due(man) === undefined && this.blocks.against(man) === undefined;
    if (free && !this.comes(man)) return;
    this.downTheField(man, carry, this.blocks);
  }

  private handsOff(man: Man): void {
    const { t, takes } = this;
    man.put(this.passerAt!(t));
    const gives = this.tossed ? takes - 0.5 : takes;
    man.face(t < gives + 0.25 ? man.toward(this.carry.at(t)) : man.toward(this.carry.at(t + 0.2)), 9);
    if (t < gives + 0.12) man.does("hand", clamp((t - gives + 0.4) / 0.35, 0, 1));
    else man.does(man.speed > 1 ? "run" : "stand");
    man.eyes = man.toward(this.carry.at(t));
  }

  /** Nobody has him: he does what he was sent to do until he sees who has the ball. True once he goes after it. */
  private comes(man: Man): boolean {
    const { t, carry } = this;
    const now = carry.at(t);
    const rush = man.job("RUSH");
    const reads = rush === undefined ? 0.4 + (man.own % 5) * 0.05 : 0;
    man.eyes = man.toward(now);
    if (rush !== undefined && t < carry.takes + 0.2) {
      const gap = gapAt(rush.side, rush.gap);
      man.steer([-0.9, Math.abs(gap) > 5 ? gap * 0.85 : gap], t < 0.5 ? 4.6 : 3, { arrive: 0.5 });
      man.face(man.toward([-3, gap * 0.6]), 7);
      man.does("charge");
      return false;
    }
    if (t < reads) {
      man.steer([man.home[0] - 0.4, man.home[1]], 1.4);
      man.face(man.toward(now), 7);
      man.does("ready");
      return false;
    }
    if (now[0] < -0.6 && carry.end - t > 0.5) {
      // he comes up to where the run is going, no closer than his job lets him
      const fit = man.job("ZONE")?.fit ?? man.job("MAN")?.fit;
      const deep = man.home[0] > 9;
      const lane = fit === undefined ? lerp(man.home[1], this.hole[1], deep ? 0.25 : 0.15) : lerp(gapAt(fit.side, fit.gap), this.hole[1], 0.35);
      const place: Spot = deep ? [man.home[0] - 1.4, lane] : [Math.max(2.6, man.home[0] - 1.6), lane];
      man.steer(place, deep ? 2.6 : 4.4);
      man.face(man.toward(now), 7);
      man.does(man.speed > 0.8 ? "back" : "ready");
      return false;
    }
    return true;
  }
}
