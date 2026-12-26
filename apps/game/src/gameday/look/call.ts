/** Your call, painted on the grass before the snap. */
import type { Called } from "../called.js";
import { apart, type Spot } from "../path.js";
import type { Vec } from "../skeleton.js";
import { FIELD } from "../staged.js";
import type { CallSheet } from "./look.js";
import { sheet } from "./paint.js";

/** Pixels a yard, and how much of the field the sheet takes in: so far behind the ball, and so much in all. */
const FINE = 30;
const BEHIND = 9;
const LONG = 38;
/** The ring a man stands in, in yards. */
const RING = 0.95;

/**
 * `field` says where a place of the call (yards up the field, yards to the offense's right) is on the field; `first` is the color
 * of what matters most.
 */
export function drawCall({ strokes, zones }: Called, field: (spot: Spot) => Spot, first: Vec): CallSheet {
  const [width, height] = [LONG * FINE, Math.round(FIELD.wide * FINE)];
  const from = Math.min(field([-BEHIND, 0])[0], field([LONG - BEHIND, 0])[0]);
  const px = (spot: Spot): Spot => {
    const [x, y] = field(spot);
    return [(x - from) * FINE, height - y * FINE];
  };
  // three sheets that become one: where there is paint (red), how far along the way (green), and what matters most (blue)
  const [[where, line], [along, way], [most, main]] = [sheet(width, height), sheet(width, height), sheet(width, height)];
  for (const g of [line, way, main]) g.lineCap = g.lineJoin = "round";
  line.strokeStyle = line.fillStyle = "#f00";
  main.strokeStyle = main.fillStyle = "#00f";
  way.lineCap = "butt";

  const trace = (g: CanvasRenderingContext2D, points: readonly Spot[], wide: number): void => {
    g.lineWidth = wide;
    g.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.stroke();
  };
  for (const { middle, deep, wide } of zones) {
    const [x, y] = px(middle);
    line.lineWidth = 0.16 * FINE;
    line.beginPath();
    line.ellipse(x, y, deep * FINE, wide * FINE, 0, 0, 7);
    line.stroke();
    line.globalAlpha = 0.16;
    line.fill();
    line.globalAlpha = 1;
    way.fillStyle = "rgb(0,170,0)";
    way.beginPath();
    way.ellipse(x, y, (deep + 0.5) * FINE, (wide + 0.5) * FINE, 0, 0, 7);
    way.fill();
  }
  // what matters most goes on last, over the others
  for (const { points, end, main: matters, thin } of [...strokes].sort((a, b) => Number(a.main) - Number(b.main))) {
    const all = points.map(px);
    const at = all[0]!;
    const run = all.slice(Math.max(0, all.findIndex((q) => apart(q, at) > RING * FINE)));
    const [last, before] = [run.at(-1)!, run.at(-Math.min(4, run.length))!];
    const a = Math.atan2(last[1] - before[1], last[0] - before[0]);
    const wide = (thin ? 0.2 : matters ? 0.4 : 0.32) * FINE;
    /** The man's ring, his way and its end, `more` pixels wider all round. */
    const mark = (g: CanvasRenderingContext2D, more: number): void => {
      trace(g, run, wide + more);
      g.lineWidth = wide * 0.7 + more;
      g.beginPath();
      g.arc(at[0], at[1], RING * FINE, 0, 7);
      g.stroke();
      g.beginPath();
      if (end === "ARROW") {
        const large = (thin ? 0.75 : 1) * FINE;
        const tip: Spot = [last[0] + Math.cos(a) * 0.9 * FINE, last[1] + Math.sin(a) * 0.9 * FINE];
        for (const [r, turn] of [[1, 0], [0.95, 2.42], [0.42, Math.PI], [0.95, -2.42]] as const) g.lineTo(tip[0] + Math.cos(a + turn) * r * large, tip[1] + Math.sin(a + turn) * r * large);
        g.closePath();
        g.fill();
        g.lineWidth = Math.max(0.1, more);
      } else {
        const reach = 0.75 * FINE;
        g.lineWidth = wide * 1.3 + more;
        g.moveTo(last[0] - Math.sin(a) * reach, last[1] + Math.cos(a) * reach);
        g.lineTo(last[0] + Math.sin(a) * reach, last[1] - Math.cos(a) * reach);
      }
      g.stroke();
    };
    mark(line, 0);
    if (matters) mark(main, 0.24 * FINE);
    for (let i = 1; i < run.length; i++) {
      const [p, q] = [run[i - 1]!, run[i]!];
      way.strokeStyle = `rgb(0,${Math.round(20 + (215 * i) / run.length)},0)`;
      trace(way, [p, [q[0] + (q[0] - p[0]) * 0.4, q[1] + (q[1] - p[1]) * 0.4]], 1.3 * FINE);
    }
    way.save();
    way.fillStyle = "rgb(0,240,0)";
    way.translate(...last);
    way.rotate(a);
    way.fillRect(0, -1.2 * FINE, 2.4 * FINE, 2.4 * FINE);
    way.restore();
  }

  const [all, g] = sheet(width, height);
  g.fillStyle = "#000";
  g.fillRect(0, 0, width, height);
  g.globalCompositeOperation = "lighter";
  for (const part of [where, along, most]) g.drawImage(part, 0, 0);
  return { sheet: all, from, long: LONG, first };
}
