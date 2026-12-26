/**
 * Your call as a coach draws it: routes, blocks and the runner's way on offense; rushes, zones and who has whom on defense. It
 * is what was called, never what will come of it.
 */
import type { GamePlay } from "@ff/contracts";
import { DEPTH } from "./cover.js";
import type { Man, SideOfBall } from "./man.js";
import { Line, apart, midway, type Spot } from "./path.js";
import { LANE, routeOf } from "./routes.js";
import { gapAt } from "./run.js";

/** One line of the drawing. */
export interface Stroke {
  points: Spot[];
  end: "ARROW" | "BAR";
  /** What matters most: the first look, the runner's way, a man who comes on a blitz. */
  main: boolean;
  thin: boolean;
}
/** A part of the field somebody has: its middle, and how far it reaches up and across the field. */
export interface Zone {
  middle: Spot;
  deep: number;
  wide: number;
}
export interface Called {
  strokes: Stroke[];
  zones: Zone[];
}
const stroke = (points: Spot[], more: Partial<Stroke> = {}): Stroke => ({ points, end: "ARROW", main: false, thin: false, ...more });
const curve = (through: Spot[]): Spot[] => new Line(through).points;
/** From a man toward a place, stopping `short` yards before it; nothing when that is no way at all. */
function toward(from: Spot, to: Spot, short: number, least: number, more: Partial<Stroke>): Stroke[] {
  const far = apart(from, to);
  return far - short < least ? [] : [stroke([0, 0.25, 0.5, 0.75, 1].map((k) => midway(from, to, (k * (far - short)) / far)), more)];
}

function passing(men: readonly Man[], first: string | undefined): Stroke[] {
  return men.flatMap((man) => {
    const job = man.job("ROUTE");
    if (job === undefined) return [];
    const line = routeOf(man, job);
    // up to where the ball is meant to come, not the few yards he runs on
    const points: Spot[] = [];
    for (let s = 0; s <= line.length; s += 0.4) {
      points.push(line.at(s));
      if (s > 2 && line.at(s)[0] >= job.yards) break;
    }
    return [stroke(points, { main: man.id === first })];
  });
}
function running(men: readonly Man[], others: readonly Man[]): Stroke[] {
  return men.flatMap((man) => {
    const carry = man.job("CARRY");
    if (carry !== undefined) {
      const to = gapAt(carry.side, carry.gap);
      return [stroke(curve([man.home, [Math.min(-1.6, man.home[0] * 0.45), to * 0.75], [0.6, to], [7, to * 1.08]]), { main: true })];
    }
    const block = man.job("BLOCK") ?? man.job("LEAD_BLOCK");
    const on = block === undefined ? undefined : others.find((o) => o.id === block.man);
    if (on === undefined) return [];
    if (block?.kind !== "BLOCK" || !block.pulls) return toward(man.home, on.home, 0.9, 0.3, { end: "BAR", thin: true });
    return [stroke(curve([man.home, [man.home[0] - 1, lerpAcross(man.home, on.home)], midway(on.home, man.home, 0.2)]), { end: "BAR", thin: true })];
  });
}
const lerpAcross = (from: Spot, to: Spot): number => from[1] + (to[1] - from[1]) * 0.35;

function defending(men: readonly Man[], others: readonly Man[]): Called {
  const strokes: Stroke[] = [];
  const zones: Zone[] = [];
  for (const man of men) {
    const rush = man.job("RUSH");
    const zone = man.job("ZONE")?.zone;
    const has = others.find((o) => o.id === man.job("MAN")?.man);
    if (rush !== undefined) {
      const gap = gapAt(rush.side, rush.gap);
      // whoever comes from behind the line is the blitz
      const main = man.home[0] > 2.4;
      strokes.push(stroke(curve(Math.abs(gap) > 4 ? [man.home, [-1, gap * 1.05], [-4.6, gap * 0.45]] : [man.home, [0.3, gap], [-3.6, gap * 0.7]]), { main }));
    } else if (zone !== undefined) {
      const deep = zone.vertical.endsWith("DEEP");
      const u = DEPTH[zone.vertical];
      const middle: Spot = [deep ? Math.max(u, man.home[0] + 4) : u, LANE[zone.horizontal]];
      zones.push(deep ? { middle, deep: 4.6, wide: 7 } : { middle, deep: 2.7, wide: 4.6 });
      strokes.push(...toward(man.home, middle, deep ? 5 : 3.4, 1.5, { thin: true }));
    } else if (has !== undefined) strokes.push(...toward(man.home, has.home, 1.2, 1, { end: "BAR", thin: true }));
  }
  return { strokes, zones };
}

/** What one side was told to do; nothing for a kick. */
export function calledFor(film: GamePlay, men: readonly Man[], side: SideOfBall): Called | undefined {
  if (film.snap === undefined || (film.kind !== "RUN" && film.kind !== "PASS")) return undefined;
  const [mine, others] = [men.filter((m) => m.side === side), men.filter((m) => m.side !== side)];
  if (side === "other") return defending(mine, others);
  const runs = mine.some((m) => m.job("CARRY") !== undefined);
  return { strokes: runs ? running(mine, others) : passing(mine, film.reads?.[0]), zones: [] };
}
