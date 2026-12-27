/** Blocks: at the line of scrimmage, where two men push each other, and out in the open, where one keeps himself between his man and the ball. */
import type { BlockWord } from "@ff/contracts";
import type { WithBall } from "./carry.js";
import { clamp, ease } from "./math.js";
import { HANDS_REACH, type Man } from "./man.js";
import type { Spot } from "./path.js";

export interface Block {
  by: Man;
  on: Man;
  went: BlockWord;
  /** When he sets out for him. */
  from: number;
  /** He comes around from the other side of the line. */
  pulls: boolean;
  /** Out in the open rather than at the line. */
  space: boolean;
  /** When and where they met. */
  met?: number;
  at: Spot;
  over: boolean;
}

/** From the middle of the two to each of them; and each this far to his own right, so that the helmets pass beside each other. */
const HALF = 0.55;
const SIDE = 0.1;
/** They have met when they are this far apart: as far as their hands reach. */
const MEETS = 1.35;
/** A man who has met another faces a little to the left of straight at him: along the line the two push on (radians). */
export const SQUARE = Math.atan2(2 * SIDE, 2 * HALF);

export class Blocks {
  private readonly sent = new Map<Man, Block[]>();
  /** The block a man is held by now. */
  private readonly held = new Map<Man, Block>();

  /** `hole`: where the run goes through, in yards from the ball. */
  constructor(private readonly hole = 0) {}

  send(by: Man | undefined, on: Man | undefined, went: BlockWord, from: number, how: { space?: boolean; pulls?: boolean } = {}): void {
    if (by === undefined || on === undefined) return;
    const list = this.sent.get(by) ?? [];
    list.push({ by, on, went, from, pulls: how.pulls === true, space: how.space === true, at: on.home, over: false });
    this.sent.set(by, list);
  }
  has(by: Man): boolean {
    return this.sent.has(by);
  }
  /** The block he is on, or on his way to. */
  of(man: Man, t: number): Block | undefined {
    const all = this.sent.get(man) ?? [];
    return all.find((b, i) => t >= b.from && !b.over && (all[i + 1] === undefined || t < all[i + 1]!.from));
  }
  /** Who has him. */
  against(man: Man): Block | undefined {
    const block = this.held.get(man);
    return block === undefined || block.over ? undefined : block;
  }
  /** He gets away from whoever has him. */
  loose(man: Man): void {
    const block = this.held.get(man);
    if (block !== undefined) block.over = true;
  }

  /** Where the two push each other `since` seconds after they met, and which way the blocker drives him (0 up the field, more to the right). */
  private front(block: Block, since: number): { at: Spot; way: number } {
    const [u, r] = block.at;
    const side = Math.sign(r - this.hole) || 1;
    // the hole opens: whoever fights next to it gives way
    const near = clamp(1.6 - Math.abs(r - this.hole) / 2.2, 0, 1);
    const gives = side * near * 0.75 * ease(since / 1.1);
    switch (block.went) {
      case "DRIVEN_BACK":
      case "PANCAKED": return { at: [u + 3.2 * ease(since / 2.6), r + gives], way: side * 0.35 * ease(since / 1.2) };
      case "SEALED": return { at: [u + 0.9 * ease(since / 1.6), r + gives], way: side * 1.05 * ease(since / 1) };
      case "IN_THE_BACKFIELD": return { at: [u - 1.9 * ease(since / 1.15), r + gives * 1.3], way: side * 0.5 * ease(since / 0.9) };
      default: return { at: [u + 0.25 * Math.sin(since * 2.1 + block.by.own), r + gives], way: side * 0.4 * ease(since / 1.2) };
    }
  }
  /** How long a man stays on him, once they have met. */
  private lasts({ went, on, space }: Block): number {
    const own = (on.own % 10) / 30;
    if (went === "SHED") return (space ? 0.6 : 0.75) + own;
    if (went === "IN_THE_BACKFIELD") return 0.95 + own;
    if (went === "PANCAKED") return 0.6 + own;
    return 99;
  }

  /** A moment of the man who blocks. */
  drive(man: Man, block: Block, t: number, carry: WithBall): void {
    const { on } = block;
    if (block.met === undefined) {
      const far = man.from(on.spot);
      const lead = clamp(far / 9, 0, 0.5);
      let aim: Spot = [on.u + on.vu * lead, on.r + on.vr * lead];
      if (block.pulls && t < 1.15) aim = [-2.3, this.hole - Math.sign(this.hole - man.home[1]) * 1.1];
      const top = block.space ? man.legs.top * (far < 3 ? 0.55 : 0.82) : man.legs.top * 0.92;
      if (block.went === "NOT_REACHED" && far < 2.6) block.over = true;
      man.steer(aim, top, { arrive: 0.3, push: man.legs.first * 1.6 });
      man.face(man.speed > 1.6 ? man.going : man.toward(on.spot), 8);
      man.eyes = man.toward(on.spot);
      man.does(far < 2 || (t < 0.5 && man.lineman) ? "charge" : "run");
      const taken = this.against(on) !== undefined;
      if (far < MEETS && !taken && on.fell === undefined) {
        block.met = t;
        block.at = [(man.u + on.u) / 2, (man.r + on.r) / 2];
        this.held.set(on, block);
      } else if (taken && far < 1.6) man.does("engage");
      // the play is past them
      if (t > carry.end - 0.2 || (t > carry.takes + 1.4 && (man.u - on.u) * carry.way > 3)) block.over = true;
      return;
    }
    const since = t - block.met;
    if (since > this.lasts(block) || (carry.at(t)[0] - block.at[0]) * carry.way > 7) {
      block.over = true;
      if (block.went === "PANCAKED" && since < 3) {
        on.fell = t;
        on.floored = true;
      }
    }
    if (block.space) {
      // he stays between his man and the ball
      const now = carry.at(t + 0.3);
      const a = Math.atan2(now[1] - on.r, now[0] - on.u);
      man.steer([on.u + Math.cos(a) * HALF * 2 + Math.sin(a) * SIDE * 2, on.r + Math.sin(a) * HALF * 2 - Math.cos(a) * SIDE * 2], man.legs.top * 0.9, { arrive: 0.25, push: 11 });
    } else {
      const { at, way } = this.front(block, since);
      man.steer([at[0] - Math.cos(way) * HALF - Math.sin(way) * SIDE, at[1] - Math.sin(way) * HALF + Math.cos(way) * SIDE], 5, { arrive: 0.2, push: 14 });
    }
    man.face(man.toward(on.spot) + SQUARE, 9);
    man.does("engage");
  }
  /** A moment of the man who is blocked. */
  resist(man: Man, block: Block, t: number, carry: WithBall): void {
    const since = t - (block.met ?? t);
    if (block.space) {
      const now = carry.at(t + 0.4);
      const a = Math.atan2(now[1] - man.r, now[0] - man.u);
      man.steer([man.u + Math.cos(a) * 1.2 + (block.went === "SHED" ? 0 : 1), man.r + Math.sin(a) * 1.2 + Math.sin(t * 2.4 + man.own) * 0.8], 1.7, { push: 6 });
    } else {
      const { at, way } = this.front(block, since);
      man.steer([at[0] + Math.cos(way) * HALF + Math.sin(way) * SIDE, at[1] + Math.sin(way) * HALF - Math.cos(way) * SIDE], 5, { arrive: 0.2, push: 14 });
    }
    man.face(man.toward(block.by.spot) + SQUARE, 9);
    man.eyes = man.toward(carry.at(t));
    man.does("engage");
    // two may have their hands on him; he has his on the one who took him
    const far = man.from(block.by.spot);
    if (block.met !== undefined && far <= HANDS_REACH.chest[man.held === block.by ? 1 : 0]) man.grips(block.by, "chest");
  }
}
