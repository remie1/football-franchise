/**
 * The grounds of the practice facility seen from above (ADR-109): where its pictures are, what has a name in
 * them, and what moves on top of them: cars on the street, traffic on the highway, and gulls.
 * The files are listed in `assets/scenes/building.json`; they are not in the repository.
 *
 * Places are fractions of the picture. They are measured in points of one of two copies of it: the names in a
 * picture 3061 x 1312 pixels, everything else in a view 1960 x 840 points.
 */
import type { Rng } from "@ff/contracts";
import type { Door } from "./building.js";
import type { Box, Framing, Point } from "./Scene.js";
import type { Rgb } from "./TableScene.js";

export const PICTURE = [3061, 1312] as const;
export const VIEW = [1960, 840] as const;
const on = (x: number, y: number): Point => [x / PICTURE[0], y / PICTURE[1]];
const up = (x: number, y: number): Point => [x / VIEW[0], y / VIEW[1]];
/** How far the light reaches that a place gets when it is pointed at: its middle, and how far across and down. */
const glow = (x: number, y: number, rx: number, ry: number): Box => [...up(x, y), ...up(rx, ry)];

export const DOORS: readonly Door[] = [
  { id: "stadium", at: on(1300, 236), door: on(1355, 165), zoom: 3.4 },
  { id: "city", at: on(2560, 300), door: on(2560, 240), zoom: 3.2, left: true },
  { id: "practice", at: on(480, 700), door: up(580, 262), zoom: 3.6 },
  { id: "building", at: on(1690, 640), door: on(1600, 660), zoom: 3.2, into: "hall" },
  { id: "indoor", at: on(2290, 640), zoom: 3.2 },
  { id: "rehab", at: on(2800, 700), zoom: 3, left: true, into: "rehab" },
  { id: "equipment", at: on(2030, 930), door: up(1240, 640), zoom: 3.6 },
  { id: "dining", at: on(700, 1060), zoom: 3 },
  { id: "buses", at: on(2300, 1090), zoom: 3.4 },
  { id: "gate", at: on(2266, 1160), zoom: 3.2, left: true },
];

export const NAMES: Readonly<Record<string, string>> = {
  stadium: "The Stadium", city: "The City", practice: "The Practice Fields", building: "The Great Hall", indoor: "The Indoor Field",
  rehab: "The Rehab Center", equipment: "The Equipment House", dining: "The Dining Hall", buses: "The Team Buses", gate: "The Front Gate",
};

/** Where the hall stands: who comes up out of it starts this close to it, and pulls back. */
export const HALL: { at: Point; zoom: number } = { at: on(1690, 640), zoom: 2.3 };

/** The pictures the grounds can show: a day of practice, the same day with nobody on the fields, rain, and night. */
export type Hour = "sun" | "quiet" | "rain" | "night";

export function hourOf({ practice, night, rain }: { practice: boolean; night: boolean; rain: boolean }): Hour {
  if (night) return "night";
  if (rain) return "rain";
  return practice ? "sun" : "quiet";
}

/** How the grounds are put together. */
export interface Grounds {
  framing: Framing;
  /** How far out of focus the rest gets when the camera moves in. */
  soft: number;
  lights: Record<Hour, string>;
  /** Practice: a looping film of a part of the sunny day, without the end of its name. */
  film: string;
  /** The part of the picture that the film shows: left, top, width, height. */
  filmBox: Box;
  /** Under each frame of the film lies a small map of where something moves. How much of the file's height the frame takes, and how much of its width the map. */
  filmCut: readonly [number, number];
  maps: string;
  mask: string;
  cars: string;
  glows: Readonly<Record<string, Box>>;
  /** Red lights on the masts, for the planes. */
  beacons: readonly Point[];
  /** Steam from the roofs: where it rises, how wide it is there, and how far under that the roof is. */
  puffs: readonly Box[];
}

/** The grounds, with their pictures under `base` (a folder's address, with the slash at its end). */
export function grounds(base: string): Grounds {
  return {
    framing: { ratio: PICTURE[0] / PICTURE[1], start: [-0.1, 0], lean: 0, over: 1.055, least: 0, reach: 0.036, rest: 0.3 },
    soft: 0.3,
    lights: { sun: `${base}above-sun.jpg`, quiet: `${base}above-quiet.jpg`, rain: `${base}above-rain.jpg`, night: `${base}above-night.jpg` },
    film: `${base}above-practice`,
    filmBox: [156 / 3061, 420 / 1312, 1536 / 3061, 656 / 1312],
    filmCut: [1134 / 1462, 768 / 2656],
    maps: `${base}above-maps.png`,
    mask: `${base}above-mask.webp`,
    cars: `${base}above-cars.webp`,
    glows: {
      building: glow(985, 475, 330, 170), practice: glow(330, 440, 380, 105), dining: glow(440, 610, 330, 165), indoor: glow(1500, 400, 270, 150),
      rehab: glow(1790, 445, 130, 110), equipment: glow(1305, 610, 175, 105), buses: glow(1500, 660, 125, 95), gate: glow(1448, 790, 110, 60),
      stadium: glow(868, 108, 210, 55), city: glow(1560, 110, 420, 60),
    },
    beacons: [up(508.8, 54.6), up(543, 55), up(508.9, 62.5), up(1703, 53.5)],
    puffs: [[...up(417, 527), 13 / VIEW[0], 0.02], [...up(1298, 566), 10 / VIEW[0], 0.02], [...up(545, 497), 9 / VIEW[0], 0.02]],
  };
}

/** The bytes of what comes first (the maps, the mask, the cars and one picture), for the bar that fills while the grounds open. */
export const FIRST_BYTES = 3.29e6;

// ---- how near the ground is ----

/** The height of the horizon, and how much nearer the ground is for each point below it. */
export const HORIZON = 66;
export const SLOPE = 0.0006;
export const nearGround = (y: number): number => Math.max(0, y - HORIZON) * SLOPE;

/**
 * For every small block of a map of nearness: the least and the most near that anything is that the camera's
 * sway can bring there, two numbers a block. A line of sight is then followed only between the two.
 */
export function bounds(depth: Float32Array, width: number, height: number, block = 16, around = 3): { w: number; h: number; both: Float32Array } {
  const w = Math.max(1, Math.round(width / block));
  const h = Math.max(1, Math.round(height / block));
  const low = new Float32Array(w * h).fill(9);
  const high = new Float32Array(w * h);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(((y + 0.5) * h) / height) * w;
    for (let x = 0; x < width; x++) {
      const k = row + Math.floor(((x + 0.5) * w) / width);
      const d = depth[y * width + x]!;
      if (d < low[k]!) low[k] = d;
      if (d > high[k]!) high[k] = d;
    }
  }
  const both = new Float32Array(w * h * 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let least = 9;
      let most = 0;
      for (let v = Math.max(0, y - around); v <= Math.min(h - 1, y + around); v++) {
        for (let u = Math.max(0, x - around); u <= Math.min(w - 1, x + around); u++) {
          least = Math.min(least, low[v * w + u]!);
          most = Math.max(most, high[v * w + u]!);
        }
      }
      both.set([least, most], (y * w + x) * 2);
    }
  }
  return { w, h, both };
}

// ---- what moves on top of the picture ----

/** What a piece that is drawn on top is: a light (or a car far off), a car, the dark under it, its headlights, a gull. */
export const KIND = { light: 0, car: 1, shade: 2, lamps: 3, gull: 4 } as const;

/** A piece as it is drawn: a square that stands or flies at a point of the view. */
export interface Piece {
  kind: (typeof KIND)[keyof typeof KIND];
  /** In points of the view. */
  at: Point;
  near: number;
  /** Half as wide as it is, in points. For a car and what goes with it: how large it is against its picture. */
  size: number;
  /** What its kind needs: for a light, how solid it is; for a car, which one and how strong its lamps are; for a gull, how high its wings are and which way it leans. */
  how: readonly [number, number];
  color: Rgb;
  alpha: number;
}

const between = (rng: Rng, low: number, high: number): number => low + (high - low) * rng.next();
const WHITE: Rgb = [1, 1, 1];
const BLACK: Rgb = [0, 0, 0];

// The lane of the street that comes toward us, measured on the ground: it starts behind the trees at the
// right edge and ends below the picture.
export const LANE = { x: 2540.8, slope: 649 / 829.8, from: 470, to: 905 };
/** Where each of the three cars stands in the picture it was cut from: how large it is there. */
const CUT_AT = [708, 551.4, 596.2] as const;
const SHADE = [1, 1.12, 1.05] as const;

/** Where a car is when it has come `t` of its way (0 to 1). It keeps its speed, so on the screen it comes faster and faster. */
export function carAt(t: number): Point {
  const first = 1 / (LANE.from - HORIZON);
  const last = 1 / (LANE.to - HORIZON);
  const n = 1 / (first + (last - first) * t);
  return [LANE.x - n / LANE.slope, HORIZON + n];
}

export interface Car {
  /** Which of the three it is. */
  kind: number;
  /** How far it has come, 0 to 1, and how many seconds the whole way takes. */
  t: number;
  long: number;
}
export interface Street {
  cars: Car[];
  /** Seconds until the next one comes. */
  wait: number;
}

export const emptyStreet = (): Street => ({ cars: [], wait: 1.5 });

/** Time passes on the street: a car comes now and then, sometimes close behind another one. */
export function drive(street: Street, dt: number, rng: Rng): void {
  street.wait -= dt;
  if (street.wait < 0) {
    street.cars.push({ kind: rng.int(0, 2), t: 0, long: between(rng, 11, 15) });
    street.wait = rng.next() < 0.3 ? between(rng, 2.4, 3.4) : between(rng, 6, 15);
  }
  for (const car of street.cars) car.t += dt / car.long;
  street.cars = street.cars.filter((car) => car.t < 1);
}

/** A car: the dark under it, the car itself and, after dark or in the rain, its headlights. */
export function carPieces({ kind, t }: Car, dark: number, wet: number): Piece[] {
  const at = carAt(t);
  const size = (at[1] - HORIZON) / (CUT_AT[kind]! - HORIZON);
  const near = nearGround(at[1]);
  const alpha = Math.max(0, Math.min(1, t * 12, (1 - t) * 12));
  const pieces: Piece[] = [
    { kind: KIND.shade, at, near, size: size * SHADE[kind]!, how: [kind, 0], color: BLACK, alpha },
    { kind: KIND.car, at, near, size, how: [kind, 0], color: WHITE, alpha },
  ];
  if (dark > 0.02 || wet > 0.02) pieces.push({ kind: KIND.lamps, at, near, size, how: [kind, Math.max(dark, wet * 0.5)], color: WHITE, alpha });
  return pieces;
}

/** The highway over the tracks, far off. */
const ROAD: readonly Point[] = [[1056, 115.5], [1130, 117], [1200, 120.5], [1300, 130], [1380, 138.6], [1438, 143.6]];
const TRAFFIC = 26;
/** Paint and glass, as they glint by day. */
const PAINTS: readonly Rgb[] = [[0.92, 0.93, 0.94], [0.2, 0.22, 0.25], [0.75, 0.76, 0.78], [0.5, 0.16, 0.13]];
const HEADLIGHT: Rgb = [1, 0.92, 0.74];
const TAILLIGHT: Rgb = [1, 0.16, 0.08];

function onRoad(t: number): Point {
  const s = t * (ROAD.length - 1);
  const i = Math.min(ROAD.length - 2, Math.floor(s));
  const f = s - i;
  const [a, b] = [ROAD[i]!, ROAD[i + 1]!];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

/** The traffic on the highway after `time` seconds. After dark, white lights come and red ones go; by day they are only specks. */
export function traffic(time: number, night: boolean): Piece[] {
  return Array.from({ length: TRAFFIC }, (_, i): Piece => {
    const going = i % 2 === 1;
    const u = (time * (0.016 + 0.003 * ((i * 7) % 5)) + i * 0.0777 + ((i * i * 13) % 17) * 0.03) % 1;
    const [x, y] = onRoad(going ? u : 1 - u);
    const fade = Math.min(1, u * 14, (1 - u) * 14);
    return {
      kind: KIND.light, at: [x, y + (going ? 0.7 : -0.7)], near: nearGround(y), size: night ? 3.4 : 1.9, how: [night ? 0 : 1, 0],
      color: night ? (going ? TAILLIGHT : HEADLIGHT) : PAINTS[i % PAINTS.length]!, alpha: fade * (night ? 0.85 : 0.75),
    };
  });
}

export interface Gull {
  /** The middle of its circle, in points, and how wide the circle is. */
  x: number;
  y: number;
  r: number;
  /** How fast it goes round (with the sign of which way), and where on the circle it is. */
  v: number;
  a: number;
  size: number;
  /** Its own clock for the wings, and how long it glides between beats. */
  t: number;
  glide: number;
}

/** The gulls over the harbor: five over one part of it, four over another. */
export function flock(rng: Rng): Gull[] {
  return Array.from({ length: 9 }, (_, i) => {
    const [x, y] = i < 5 ? [470, 176] : [850, 205];
    return {
      x: x!, y: y!,
      r: between(rng, 26, 92), v: between(rng, 0.1, 0.2) * (i % 2 === 1 ? 1 : -1), a: between(rng, 0, 6.3),
      size: between(rng, 4.6, 7.8), t: between(rng, 0, 9), glide: between(rng, 2, 6),
    };
  });
}

export function fly(gulls: readonly Gull[], dt: number): void {
  for (const g of gulls) {
    g.a += g.v * dt;
    g.t += dt;
  }
}

/** A gull: it circles, and beats its wings now and then. `much` is how much of it shows. */
export function gullPiece(g: Gull, much: number): Piece {
  const x = g.x + Math.cos(g.a) * g.r * 1.5 + Math.sin(g.a * 0.37) * 30;
  const y = g.y + Math.sin(g.a) * g.r * 0.42 - 12 * Math.sin(g.a * 0.61);
  const wings = g.t % (g.glide + 1.9) > g.glide ? 0.35 + 0.95 * Math.sin(g.t * 14) : 0.62 + 0.12 * Math.sin(g.t * 1.4);
  return {
    kind: KIND.gull, at: [x, y], near: nearGround(y) * 1.35, size: g.size * (0.72 + y / 640),
    how: [wings, Math.cos(g.a) * 0.7 * Math.sign(g.v)], color: [0.93, 0.94, 0.95], alpha: much * 0.95,
  };
}
