/**
 * The street down from the stadium (ADR-111): where its pictures are, its names and the rooms behind its
 * doors, what of it is painted in the team's colors, and where on its walls and boards the city's signs go.
 * The files are listed in `assets/scenes/city.json`; they are not in the repository.
 */
import type { TeamLabel } from "@ff/contracts";
import type { RoomSpec } from "./InsideScene.js";
import { dress, lightOf, type Dress, type Paint, type Sign } from "./paint.js";
import type { PlaceDoor } from "./PlaceStage.js";
import type { Box, Framing, Point, Quad } from "./Scene.js";
import {
  AWNINGS, BAR_FIRST, BAR_SECOND, BUNTING, FAR_CROWD, FAR_PENNANTS, FIRST_HUNG, SECOND_HUNG, SECOND_HUNG_PLAIN, SHOP_WINDOW, STORE_BLUE, STORE_ORANGE, STRIPED,
} from "./streetShapes.js";
import { behind, CHANNEL_WIDE, type StreetArt } from "./streetSigns.js";

export type CityRoom = "paper" | "bar" | "station" | "store";
export type CityWhere = "street" | CityRoom;
export type StreetLight = "day" | "rain" | "sunday" | "sunday-rain" | "night";

/** The hour, the weather, and whether it is game day, with the street full of fans. */
export interface CityOutside {
  night: boolean;
  rain: boolean;
  crowd: boolean;
}
/** The night has one picture; game day and the rain each have their own. */
export const lightFor = ({ night, rain, crowd }: CityOutside): StreetLight => (night ? "night" : crowd ? (rain ? "sunday-rain" : "sunday") : rain ? "rain" : "day");

/** The team in its colors: all the pictures need of it. */
export type Colors = Pick<TeamLabel, "colors">;

// ---- places ----

/** Points of the street's pictures (3061 x 1312), and of a room's (1360 x 765, and for a screen twice that). */
const on = (x: number, y: number): Point => [x / 3061, y / 1312];
const px = (x: number, y: number): Point => [x / 1360, y / 765];
const fine = (x: number, y: number): Point => [x / 2720, y / 1530];
const quad = (to: (x: number, y: number) => Point, ...p: [number, number][]): Quad => p.map(([x, y]) => to(x, y)) as unknown as Quad;

export interface Street {
  framing: Framing;
  vanish: Point;
  /** The part of the picture that the far picture holds. */
  far: Box;
  /** The part of a film's height that is picture, and how wide the map under it is. */
  cut: readonly [number, number];
  /** Where the city's signs are: there a film shows only what is unlike the bare wall, since its own walls are bare. */
  signs: readonly Quad[];
  /** The light on top of the mast, and the lamp that flickers: the middle, and how far each reaches. */
  beacon: readonly [number, number, number];
  lamp: Box;
  maps: string;
  lights: Record<StreetLight, { street: string; far: string; film: string; crowd: boolean }>;
}

/** The street, with its pictures under `base` (a folder's address, with the slash at its end). */
export function street(base: string): Street {
  const light = (name: StreetLight, crowd = false) => ({ street: `${base}street-${name}.jpg`, far: `${base}street-${name}-far.jpg`, film: `${base}street-${name}`, crowd });
  return {
    framing: { ratio: 3061 / 1312, start: [0, 0], lean: 0, over: 1.055, least: 0, reach: 0.021, rest: 0.2 },
    vanish: on(1531, 897),
    far: [640 / 3061, 0, 2000 / 3061, 960 / 1312],
    cut: [1316 / 1644, 0.25],
    // The channel's number is taken at its widest, two digits.
    signs: PLACED.map((p) => (p.at === CHANNEL ? widened(p.at, 1.3) : p.at)),
    beacon: [...on(1040, 75), 0.07],
    lamp: [...on(525, 722), 0.09, 0.14],
    maps: `${base}street-maps.png`,
    lights: { day: light("day"), rain: light("rain"), sunday: light("sunday", true), "sunday-rain": light("sunday-rain", true), night: light("night") },
  };
}

/** The bytes of what comes first, for the bar that fills while the street opens. */
export const FIRST_BYTES = 3.62e6;

// ---- the names ----

export interface StreetDoor extends PlaceDoor {
  id: "bar" | "radio" | "station" | "store" | "agents" | "club" | "paper" | "stadium";
  /** Its name goes to the left of the ring. */
  left?: boolean;
  into?: CityRoom;
  /** It leads off the street, to another place of the game. */
  goes?: "stadium";
}

export const DOORS: readonly StreetDoor[] = [
  { id: "bar", at: on(486, 850), zoom: 2.4, into: "bar" },
  { id: "radio", at: on(905, 652), zoom: 3.1 },
  { id: "station", at: on(1180, 470), zoom: 2.7, into: "station" },
  { id: "store", at: on(1884, 772), door: on(1878, 902), zoom: 3.4, left: true, into: "store" },
  { id: "agents", at: on(2112, 640), door: on(2112, 800), zoom: 3.1, left: true },
  { id: "club", at: on(2424, 838), zoom: 3.1, left: true },
  { id: "paper", at: on(2553, 560), zoom: 2.3, left: true, into: "paper" },
  { id: "stadium", at: on(1531, 664), door: on(1531, 868), zoom: 3.6, goes: "stadium" },
];

// ---- the rooms ----

/** The station's small monitor, which shows the channel's own slate. */
export const MONITOR: Quad = quad(px, [151, 348.5], [253.5, 349.5], [253, 422], [151.5, 420]);

export function cityRooms(base: string): Record<CityRoom, RoomSpec<"street">> {
  const room = (id: CityRoom) => ({ day: `${base}in-${id}.webp`, maps: `${base}in-${id}-maps.png`, out: "street" as const, reach: 0.02 });
  const lit = (id: CityRoom) => ({ ...room(id), night: `${base}in-${id}-night.webp` });
  return {
    paper: {
      ...lit("paper"), view: { at: px(500, 560), zoom: 1.12 },
      // A little down from the top edge of the sheet, or the paper's name would lie on the fold there.
      wall: { as: "board", corners: within(quad(px, [277.1, 538.2], [682.9, 507.7], [792.3, 626.4], [229.5, 690.7]), 0, 0.04, 1, 1.01) },
      lamp: [...px(485, 330), 0.2, 0.04],
    },
    bar: {
      ...lit("bar"), view: { at: px(470, 330), zoom: 1.08 },
      wall: {
        as: "screen", light: 0.95, corners: quad(fine, [812.5, 161], [1113, 219.5], [1113, 473], [812.5, 432.5]),
        glass: [[818, 172], [850, 174], [900, 179.5], [950, 188], [1000, 199], [1050, 213], [1085, 225], [1099, 232], [1106, 243], [1110, 262], [1112.5, 300], [1112.5, 340], [1110, 380], [1107, 420], [1103, 450], [1098, 462], [1080, 463.5], [1050, 462], [1000, 457.5], [950, 451], [900, 444], [850, 435], [825, 430], [815, 424], [812.5, 410], [812.5, 350], [813, 250], [813.5, 200], [814.5, 178]].map(([x, y]) => fine(x!, y!)),
      },
      lamp: [...px(1040, 100), 0.16, 0.05],
    },
    // The control room has no window: it looks the same at any hour.
    station: {
      ...room("station"), view: { at: px(460, 330), zoom: 1.08 },
      wall: {
        as: "screen", light: 0.95, corners: quad(fine, [636.5, 484], [1032, 520], [1032, 802], [636.5, 812]),
        glass: [[640, 492], [700, 493], [750, 495], [800, 499], [850, 504.5], [900, 508.5], [950, 512], [1000, 515], [1021, 517], [1025, 522], [1028, 560], [1030.5, 600], [1032, 650], [1031, 700], [1029, 750], [1026, 794], [1022, 798], [1000, 799.5], [950, 802], [900, 804], [850, 806.3], [800, 807.8], [750, 808], [700, 807.4], [650, 806], [638, 804], [636.5, 795], [636.5, 700], [636.5, 600], [637, 498]].map(([x, y]) => fine(x!, y!)),
      },
      lamp: [...px(1290, 90), 0.12, 0.3],
    },
    store: {
      ...lit("store"), view: { at: px(470, 400), zoom: 1.08 },
      wall: { as: "pinned", corners: quad(px, [415.5, 319], [532.5, 318], [531.5, 431], [416.5, 432]), light: 5 },
      beam: [0.55, 0.4, 0.7, 0.6],
    },
  };
}

// ---- the paint ----

// The pictures were made in the first city's navy and orange. The numbers below were tried on every one of them.
const BLUE = { of: "blue", least: 0.0008, fresh: 0.92 } as const;
const ORANGE = { of: "red", gets: "second", least: 0.002, fresh: 0.95 } as const;

/** The plain awnings, and the dark stripes of the others. */
const AWNING: Paint = { ...BLUE, red: [0.84, 0.96], other: [-1, 0, 1, 1.14], old: 0.085, outline: AWNINGS };
/** The brick-red stripes, faded by the sun on top and dark in front. */
const STRIPE: Paint = { ...ORANGE, red: [0.74, 0.84], other: [-1, 0, 0.66, 0.76], old: 0.2, fresh: 0.76, outline: STRIPED };
/** Navy cloth, far bluer than it is green: denim is half way to gray. */
const NAVY = { ...BLUE, red: [0.52, 0.64], other: [-1, 0, 0.46, 0.6] } as const;
const SHOP: Paint = { ...NAVY, old: 0.04, outline: SHOP_WINDOW };
/** Game day's fans. The near ones are traced garment by garment, so their cloth is told widely, in every fold and shade. */
const CLOTH: Paint = { ...BLUE, red: [0.6, 0.95], other: [-1, 0, 0.8, 1.05], old: 0.028, least: 0.0003 };
const ORANGE_CLOTH: Paint = { ...ORANGE, red: [0.5, 0.62], other: [-1, 0, 0.42, 0.58], old: 0.12, least: 0.0006 };
/** The far crowd goes by the two tints alone. */
const FANS: Paint = { ...NAVY, old: 0.04, outline: FAR_CROWD };
const FANS_ORANGE: Paint = { ...ORANGE, red: [0.3, 0.37], other: [-1, 0, 0.16, 0.22], old: 0.12, outline: FAR_CROWD };
/** What hangs ends here, and the near fans begin below; one boy's arm reaches up beside the awning, whose left end is the second number. */
const HANGS = 1509 / 2270;
const BESIDE = 3081 / 5296;
const FAR: readonly Paint[] = [
  { ...BLUE, red: [0.68, 0.8], other: [-1, 0, 0.46, 0.6], old: 0.1, outline: FAR_PENNANTS },
  { ...ORANGE, red: [0.42, 0.52], other: [-1, 0, 0.26, 0.34], old: 0.14, outline: FAR_PENNANTS },
];

/** Two colors so close in light that stripes of them would be one blur: then the awnings keep their red. */
export function drowned(first: string, second: string): boolean {
  const light = (hex: string): number => {
    const [r, g, b] = lightOf(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05;
  };
  const [a, b] = [light(first), light(second)];
  return Math.max(a, b) / Math.min(a, b) < 1.4;
}

// ---- the signs ----

/** Where a sign is, and how much light its wall has. */
export interface Placed {
  art: keyof StreetArt;
  at: Quad;
  /** How light the bare wall is by day, and, as parts of that, in the rain and at night. */
  old: number;
  rain: number;
  night: number;
  /** The least and the most light it takes, as parts of its wall's. */
  least: number;
  most: number;
  strength?: number;
  /** Lit by itself: how strong by day and at night (absent or 0: it takes the wall's light). */
  shines?: { day: number; night: number };
  /** Only by day, or only after dark. */
  only?: "day" | "night";
}

const at = (...p: [number, number][]): Quad => quad(on, ...p);
/** A smaller part of a four-cornered face: from `u0` to `u1` across it and `v0` to `v1` down it. */
export function within(q: Quad, u0: number, v0: number, u1: number, v1: number): Quad {
  const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const of = (u: number, v: number): Point => mix(mix(q[0], q[1], u), mix(q[3], q[2], u), v);
  return [of(u0, v0), of(u1, v0), of(u1, v1), of(u0, v1)];
}

/** The same face made `by` times as wide about its middle: two digits of a channel need more of the wall. */
export function widened(q: Quad, by: number): Quad {
  return by === 1 ? q : within(q, 0.5 - by / 2, 0, 0.5 + by / 2, 1);
}

const PAPER_WALL = at([2534, 189], [2786, 191], [2791, 522], [2538, 522]);
const RADIO_LIGHT = at([893, 573], [941, 596.5], [941, 620.5], [893, 598.5]);
const CHANNEL = at([1016, 408], [1116, 408], [1116, 591], [1016, 591]);
const STORE_BOARD = at([1828, 817.8], [1883, 802.6], [1883, 813.6], [1828, 827.2]);
const AWNING_FACES = [at([1818, 832.5], [1843.5, 826], [1806, 859], [1783, 863]), at([1848, 825.5], [1880, 817.5], [1837, 855], [1809, 859])];

export const PLACED: readonly Placed[] = [
  { art: "paper", at: PAPER_WALL, old: 0.198, rain: 1, night: 0.55, least: 0.3, most: 1.45, strength: 0.94 },
  { art: "stand", at: at([2612, 816.6], [2738, 816.6], [2738, 826.6], [2612, 826.6]), old: 0.042, rain: 0.98, night: 0.66, least: 0.6, most: 1.3, strength: 0.94 },
  { art: "board", at: at([78, 646.5], [548, 648.5], [548, 682], [78, 680]), old: 0.028, rain: 1, night: 1.7, least: 0.75, most: 1.3 },
  { art: "round", at: at([597.5, 588.5], [693.5, 588.5], [693.5, 684.5], [597.5, 684.5]), old: 0.034, rain: 0.97, night: 0.6, least: 0.75, most: 1.35, strength: 0.97 },
  { art: "radio", at: at([904, 447], [949.5, 474.5], [949.5, 515], [904, 485]), old: 0.178, rain: 0.98, night: 0.42, least: 0.6, most: 1.3 },
  { art: "airBoard", at: RADIO_LIGHT, old: 0.206, rain: 1, night: 1.3, least: 0.7, most: 1.2, strength: 0.9 },
  { art: "airTube", at: RADIO_LIGHT, old: 0.206, rain: 1, night: 1.3, least: 0, most: 1.5, shines: { day: 0.95, night: 1 } },
  { art: "channelSide", at: CHANNEL, old: 0.255, rain: 0.97, night: 0.3, least: 0.9, most: 1.05 },
  { art: "channel", at: CHANNEL, old: 0.255, rain: 0.97, night: 0.3, least: 0.985, most: 1.01, only: "day" },
  { art: "channelLit", at: CHANNEL, old: 0.255, rain: 0.97, night: 0.3, least: 0, most: 1.5, only: "night", shines: { day: 0, night: 1 } },
  { art: "store", at: STORE_BOARD, old: 0.073, rain: 0.71, night: 0.48, least: 0.8, most: 1.3, strength: 0.96 },
  { art: "store", at: STORE_BOARD, old: 0.073, rain: 0.71, night: 0.48, least: 0, most: 1.5, only: "night", shines: { day: 0, night: 0.3 } },
  ...AWNING_FACES.map((face, i): Placed => ({ art: "mark", at: within(face, 0.12, 0.06, 0.88, 0.9), old: i === 0 ? 0.148 : 0.122, rain: 0.93, night: i === 0 ? 0.53 : 0.45, least: 0.55, most: 1.35, strength: 0.95 })),
  { art: "club", at: at([2363.6, 856], [2385.4, 856], [2385.4, 883.6], [2363.6, 883.6]), old: 0.08, rain: 0.84, night: 0.71, least: 0.6, most: 1.3 },
  { art: "parking", at: at([1979, 812.4], [2001.6, 812.4], [2001.6, 857.8], [1979, 857.8]), old: 0.246, rain: 1.02, night: 0.68, least: 0.85, most: 1.1 },
];

/** Signs as they show through the bunting, each made once: the painter knows its pictures by their canvas. */
const HUNG = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();

function hung(canvas: HTMLCanvasElement, at: Quad): HTMLCanvasElement {
  const made = HUNG.get(canvas) ?? behind(canvas, at, BUNTING);
  HUNG.set(canvas, made);
  return made;
}

/** The signs as one light of the street takes them. */
export function streetSigns(light: StreetLight, art: StreetArt): Sign[] {
  const strung = light === "sunday" || light === "sunday-rain";
  const night = light === "night";
  const wet = light === "rain" || light === "sunday-rain";
  return PLACED.flatMap((p): Sign[] => {
    const canvas = art[p.art];
    if (canvas === undefined || (p.only !== undefined && (p.only === "night") !== night)) return [];
    const much = night ? p.night : wet ? p.rain : 1;
    const shines = night ? p.shines?.night : p.shines?.day;
    const at = p.at === CHANNEL ? widened(p.at, canvas.width / CHANNEL_WIDE || 1) : p.at;
    const seen = strung && (p.at === CHANNEL || p.art === "radio") ? hung(canvas, at) : canvas;
    return [{ art: seen, at, old: p.old, least: p.least * much, most: p.most * much, ...(p.strength === undefined ? {} : { strength: p.strength }), ...(shines ? { shines } : {}) }];
  });
}

// ---- the dress ----

/** One of the street's pictures: the street itself, a film's frame of it, what lies far behind it, or the bare walls a film is held against. */
export type StreetPicture = "still" | "film" | "far" | "wall";

/** What is done to one of the street's pictures. A film gets no signs: nobody walks in front of one. */
export function streetDress(picture: StreetPicture, light: StreetLight, { colors }: Colors, art: StreetArt): Dress | undefined {
  const [color, second] = [colors?.primary, colors?.secondary];
  const crowd = light === "sunday" || light === "sunday-rain";
  // Stripes of two colors that would drown each other keep their red; the pennants take the color all the same.
  const red = color !== undefined && second !== undefined && drowned(color, second);
  if (picture === "far") return dress(crowd ? FAR : [], color, { second });
  const paints = crowd ? gameDay(red) : [AWNING, SHOP, ...(red ? [] : [STRIPE])];
  if (picture === "wall") return dress(paints, color, { second, fine: crowd });
  if (picture === "still") return dress(paints, color, { second, fine: crowd, signs: streetSigns(light, art) });
  // On game day two men in jerseys run past close by, tossing a ball; the film's strip shows where, beside its map.
  const [part, map] = street("").cut;
  return dress(paints, color, { second, part, fine: crowd, ...(crowd ? { runs: map } : {}) });
}

/** The street hung with pennants and full of fans. `red`: the awnings' stripes keep their red. */
function gameDay(red: boolean): Paint[] {
  const first = FIRST_HUNG;
  const second = red ? SECOND_HUNG_PLAIN : SECOND_HUNG;
  return [
    { ...CLOTH, outline: first, within: [0, 1480 / 2270, BESIDE, 1] },
    { ...AWNING, outline: first, within: [0, 0, 1, HANGS] },
    { ...CLOTH, outline: first, within: [BESIDE, HANGS, 1, 1] },
    { ...STRIPE, outline: second, within: [0, 0, 1, HANGS] },
    { ...ORANGE_CLOTH, outline: second, within: [0, HANGS, 1, 1] },
    FANS,
    FANS_ORANGE,
  ];
}

/** The store's cloth is told by close outlines: the camera sees its folds and its shaded sleeves as gray, so in there all that is not brown is slate. */
const SLATE: Paint = { ...BLUE, red: [1.3, 1.6], other: [-1, 0, 1.15, 1.35], old: 0.16, least: 0.0002, outline: STORE_BLUE };
const STORE_STRIPE: Paint = { ...ORANGE, red: [0.52, 0.62], other: [-1, 0, 0.3, 0.4], old: 0.11, outline: STORE_ORANGE };
/** Parts of the store where the light changes the tints: the front rail's sleeves, whose shade is as brown as their stripes; the scarves, under a warm lamp; the stripes that the window bleaches. */
const inStore = (l: number, t: number, r: number, b: number) => [l / 3840, t / 2160, r / 3840, b / 2160] as const;
const SLEEVES = inStore(285, 1310, 915, 1490);
const WARM = inStore(2900, 780, 3460, 1470);
const BLEACHED = inStore(1515, 1040, 2145, 1235);
/** The store's goods: first its orange, then its slate and navy with what the orange left over. */
const STORE: readonly Paint[] = [
  STORE_STRIPE,
  { ...STORE_STRIPE, red: [0.62, 0.78], other: [-1, 0, 0.5, 0.7], within: BLEACHED },
  SLATE,
  { ...SLATE, red: [3, 5], other: [-1, 0, 1.7, 2.4], within: SLEEVES },
  { ...SLATE, red: [2.6, 3.6], other: [-1, 0, 1.6, 2], within: WARM },
];
/** The pennants over the bar: a gray and a navy one in the first color, an orange and a gray one in the second. */
const FELT = { ...BLUE, red: [2, 3.4], other: [-1, 0, 1.5, 2] } as const;
const BAR: readonly Paint[] = [
  { ...FELT, old: 0.035, outline: BAR_FIRST },
  { ...ORANGE, red: [0.38, 0.46], other: [-1, 0, 0.16, 0.24], old: 0.11, outline: BAR_SECOND },
  { ...FELT, gets: "second", old: 0.05, outline: BAR_SECOND },
];

/** What is done to a room's picture, by day and at night alike. */
export function cityDress(id: CityRoom, { colors }: Colors, art: StreetArt): Dress | undefined {
  const [color, second] = [colors?.primary, colors?.secondary];
  if (id === "store") return dress(STORE, color, { second });
  if (id === "bar") return dress(BAR, color, { second });
  if (id !== "station" || art.slate === undefined) return undefined;
  return dress([], undefined, { signs: [{ art: art.slate, at: MONITOR, old: 0.02, shines: 0.92 }] });
}
