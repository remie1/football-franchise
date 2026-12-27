/** The rush and the men who stop it: who has whom, when he gets loose, and where the two of them are until then. */
import type { PlayerId } from "@ff/contracts";
import { SQUARE } from "./blocks.js";
import { clamp, ease, lerp } from "./math.js";
import type { Man } from "./man.js";
import { apart, glide, type Knot, type Spot } from "./path.js";
import type { Beat } from "./play.js";

interface Rusher {
  man: Man;
  edge: boolean;
  side: number;
  blockers: Man[];
  /** Where he is taken while somebody has him. */
  held: (t: number) => Spot;
  /** When he is loose, and when he is at the passer; never, if the film does not say. */
  loose: number;
  there: number;
  /** When he gets a hand on him and does not bring him down. */
  shaken: number;
}
export interface PocketAsk {
  men: readonly Man[];
  passer: Man;
  /** Every block of the protection that the calls or the film know of. */
  pairs: readonly { by: Man; on: Man }[];
  rushers: readonly Beat<"RUSHER">[];
  /** The film's seconds in the stands' own. */
  clock: (at: number) => number;
  /** Who has to be at the passer when, whatever else is said. */
  gets: ReadonlyMap<PlayerId, number>;
  shaken: ReadonlyMap<PlayerId, number>;
  passerAt: (t: number) => Spot;
  /** How much sooner he has to be loose, from the last try. */
  early: (man: Man) => number;
}

/** From one man to the other while they fight, and how far the blocker stands to the side of the line between them. */
const ARM = 1.15;
const ASIDE = 0.2;
/** Near enough to go at each other. */
const NEAR = 1.7;

export class Pocket {
  private readonly rushers: Rusher[];
  private readonly of = new Map<Man, Rusher>();

  constructor(private readonly ask: PocketAsk) {
    const { men, pairs, rushers, clock, gets, shaken } = ask;
    this.rushers = men.filter((m) => m.side === "other" && m.job("RUSH") !== undefined).map((man) => {
      const job = man.job("RUSH")!;
      const edge = job.from === "EDGE" || Math.abs(man.home[1]) > 4;
      const side = job.side === "LEFT" ? -1 : job.side === "RIGHT" ? 1 : man.out;
      const says = rushers.filter((b) => b.rusher === man.id);
      const first = says.find((b) => b.now !== "SHAKEN_OFF");
      const missed = says.find((b) => b.now === "SHAKEN_OFF");
      const said = says[says.length - 1]?.due;
      const there = gets.get(man.id) ?? (said === undefined ? Infinity : clock(said));
      const held = this.push(man, edge, side, men.find((m) => m.id === job.behind));
      const misses = shaken.get(man.id) ?? (missed === undefined ? Infinity : clock(missed.at ?? 0) + 0.25);
      // loose when the film has him loose, or as soon as he has to be to get there
      const due = Math.min(there, misses);
      let loose = Math.min(first === undefined ? Infinity : clock(first.at ?? 0), due - 0.5);
      if (due < Infinity) {
        const to = ask.passerAt(due);
        while (loose > 0.35 && (apart(held(loose), to) + (edge ? 1.2 : 0) - 0.55) / 4.8 + 0.25 > due - loose) loose -= 0.05;
        loose = Math.max(0.2, loose - ask.early(man));
      }
      return { man, edge, side, blockers: pairs.filter((p) => p.on === man).map((p) => p.by), held, loose, there, shaken: misses };
    });
    for (const r of this.rushers) for (const by of r.blockers) this.of.set(by, r);
  }

  /** His way while he is blocked: outside men around the arc, inside men straight at the pocket, and a man who loops around his teammate. */
  private push(man: Man, edge: boolean, side: number, behind: Man | undefined): (t: number) => Spot {
    const [u, r] = man.home;
    const own = ((man.own % 7) - 3) / 10;
    const from: Knot = [0, u, r];
    if (behind !== undefined) {
      const over = behind.home[1] + Math.sign(behind.home[1] - r) * 0.9;
      return glide([from, [0.5, 0.5, r], [1.15, 0.1, lerp(r, over, 0.55)], [1.7, -0.9, over], [2.8, -2.5, over * 0.8], [4.5, -3.6, over * 0.7]]);
    }
    if (edge) return glide([from, [0.55, -0.4, r + side * 0.5], [1.3, -2.5, side * (4.7 + own)], [2.3, -4.7, side * (4.4 + own)], [3.4, -6.3, side * (4 + own)], [6, -7.6, side * 3.6]]);
    return glide([from, [0.5, -0.15, r * 1.02], [1.4, -1 + own, r * 1.1], [2.4, -1.9 + own, r * 1.15 + own], [3.6, -2.7 + own, r * 1.15], [6, -3.6, r * 1.1]]);
  }

  rushes(man: Man): boolean {
    return this.rushers.some((r) => r.man === man);
  }
  /** When this man is at the passer, if he gets there. */
  there(man: Man): number {
    return this.rushers.find((r) => r.man === man)?.there ?? Infinity;
  }

  /** A moment of a rusher, up to the throw. `falls`: he is on the grass; false once he is up again. */
  rush(man: Man, t: number, falls: (man: Man) => boolean): void {
    const r = this.rushers.find((q) => q.man === man)!;
    const { passerAt } = this.ask;
    const now = passerAt(t);
    man.eyes = man.toward(now);
    man.pushes = "rushes";
    if (t > r.shaken) {
      man.fell ??= t;
      if (falls(man)) return;
      // up again, and after him as well as he can
      man.steer(now, man.legs.top * 0.8);
      man.faceOn(now, 8);
      return man.does("run");
    }
    if (t < r.loose) {
      const near = r.blockers.filter((b) => b.from(man.spot) < NEAR);
      const [u, across] = r.held(t);
      man.steer([u + Math.sin(t * 3.1 + man.own) * 0.12, across + Math.sin(t * 2.3 + man.own * 2) * 0.18], r.edge ? 5 : 3.4, { arrive: 0.35, push: 9 });
      man.face(near.length > 0 ? man.toward(near[0]!.spot) + SQUARE : man.toward(now), 8);
      man.does(near.length > 0 ? "engage" : man.speed > 3.2 ? "run" : "charge");
      return;
    }
    // loose: an outside man turns the corner, an inside man comes straight, and whoever is in the way is shoved aside
    man.shoves = true;
    const due = Math.min(r.there, r.shaken);
    const left = Math.max(0.05, due - t);
    const [tu, tr] = passerAt(due === Infinity ? t + 0.3 : due);
    // each at his own side of him
    const to: Spot = [tu, tr + clamp(man.home[1] - tr, -0.5, 0.5)];
    const round: Spot = [to[0] + 0.9, r.side * Math.max(2.6, Math.abs(to[1] * r.side) + 2)];
    const turning = r.edge && man.u > to[0] + 1.2 && Math.abs(man.r - to[1]) > 1.9;
    const aim: Spot = turning ? round : to;
    const far = turning ? man.from(round) + apart(round, to) : man.from(to);
    const stops = 0.4;
    man.steer(aim, clamp((far - stops) / left, 0.7, man.legs.top * 1.05), { arrive: 0.12, push: left < 0.6 ? 14 : 10 });
    man.face(man.speed > 2.6 ? man.going : man.toward(now), 9);
    const last = left < 0.3 && due < Infinity;
    man.does(last ? "lunge" : man.speed < 2.2 ? "charge" : "run", last ? 1 - left / 0.3 : 0);
  }

  /** A moment of a man who protects, up to the throw. */
  protect(man: Man, t: number): void {
    const { passerAt, passer } = this.ask;
    const now = passerAt(t);
    const mine = this.of.get(man);
    const [u, r] = man.home;
    if (mine === undefined) return this.helps(man, t);
    const { man: foe, blockers } = mine;
    man.eyes = man.toward(foe.spot);
    const beaten = t > mine.loose + 0.12;
    const wide = Math.abs(r) > 1.2;
    // set back first, then between his man and the passer, and never up the field to meet him
    const place: Spot = man.lineman ? [u - 0.55 - Math.abs(r) * 0.2, r * 1.08] : [Math.min(u, -2.4), lerp(r, foe.r, 0.45)];
    // two on one man stand side by side; a beaten man is left at his hip
    const beside = beaten ? Math.sign(r - foe.r || 1) * 1.3 : blockers.length > 1 ? (blockers.indexOf(man) - (blockers.length - 1) / 2) * 0.95 : 0;
    const a = Math.atan2(now[1] - foe.r, now[0] - foe.u) + beside;
    const between: Spot = [Math.min(foe.u + Math.cos(a) * ARM + Math.sin(a) * ASIDE, u - 0.2), foe.r + Math.sin(a) * ARM - Math.cos(a) * ASIDE];
    const closes = ease((2.6 - Math.hypot(foe.u - place[0], foe.r - place[1])) / 1.4);
    const aim: Spot = t < 0.38 ? place : [lerp(place[0], between[0], closes), lerp(place[1], between[1], closes)];
    const holds: Spot = wide ? aim : [aim[0], clamp(aim[1], r - 1, r + 1)];
    man.steer(holds, beaten ? 2.6 : 5.4, { arrive: 0.25, push: beaten ? 5 : 10 });
    const has = man.from(foe.spot) < NEAR && !beaten;
    man.face(man.toward(foe.spot) + (has ? SQUARE : 0), 7);
    man.pushes = "keeps";
    man.does(has ? "engage" : "set");
    if (foe.from(passer.spot) < 1.2) man.eyes = man.toward(now);
  }
  /** Nobody is his: he helps where he is needed. */
  private helps(man: Man, t: number): void {
    const now = this.ask.passerAt(t);
    const [u, r] = man.home;
    const near = [...this.rushers].sort((a, b) => a.man.from(man.spot) - b.man.from(man.spot))[0]?.man;
    if (man.lineman) {
      const to: Spot = near === undefined ? [u - 1.2, r] : [Math.min(u - 0.7, near.u - 0.75), lerp(r, near.r, 0.55)];
      man.steer(to, 3, { arrive: 0.3, push: 8 });
    } else {
      // a back steps up beside his quarterback and looks for the first man through
      const loose = this.rushers.filter((q) => t > q.loose && t < q.shaken).sort((a, b) => a.man.from(now) - b.man.from(now))[0]?.man;
      const side = Math.sign(r - now[1]) || man.out;
      const to: Spot = loose === undefined ? [Math.max(u, -5.2) + 0.9, now[1] + side * 1.9] : [lerp(loose.u, now[0], 0.45), lerp(loose.r, now[1], 0.45) + side * 0.5];
      man.steer(to, 3.4, { arrive: 0.4, push: 7 });
    }
    const facing = near === undefined ? 0 : man.toward(near.spot);
    man.face(facing, 6);
    if (near !== undefined) man.eyes = facing;
    man.pushes = "keeps";
    man.does(near !== undefined && man.from(near.spot) < 1.45 ? "engage" : "set");
  }
}
