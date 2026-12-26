/**
 * The Building, your team's own practice facility (ADR-109): a great hall with glass rooms and the rooms you
 * walk into. Where its pictures are, how each is put together, what of it is painted in the team's color and
 * where the team's name, logo and numbers go. The files are listed in `assets/scenes/building.json`; they are
 * not in the repository (docs/design/art-style.md, "The rooms' pictures").
 */
import {
  COACHES_CLOTH, COACHES_STEEL, FAR_SHIRTS, FILM_STEEL, HALL_SHIRTS, HALL_STEEL, HALL_WALK, LOCKER_CLOTH, LOCKER_STEEL,
  REHAB_CLOTH, REHAB_STEEL, TRAINING_CLOTH, TRAINING_STEEL, type Outlines,
} from "./buildingShapes.js";
import { dress, type Dress, type Paint, type Sign } from "./paint.js";
import type { Box, Framing, Point, Quad } from "./Scene.js";

export type Inside = "locker" | "training" | "film" | "coaches" | "rehab";
export type Where = "hall" | "above" | Inside;
export type HallLight = "sun" | "gray" | "night";
export type Hour = "day" | "night";

/** What the team gives the Building: its color, and what is drawn for it (signs.ts). */
export interface Wear {
  color?: string | undefined;
  name?: HTMLCanvasElement | undefined;
  logo?: HTMLCanvasElement | undefined;
  /** Over the lockers behind the near one, whose number is on its shirt. */
  numbers: readonly HTMLCanvasElement[];
}

// ---- places ----

/** Points of the hall's picture and of a room's. */
const on = (x: number, y: number): Point => [x / 3061, y / 1312];
const px = (x: number, y: number): Point => [x / 1360, y / 765];
const quad = (to: (x: number, y: number) => Point, ...p: [number, number][]): Quad => p.map(([x, y]) => to(x, y)) as unknown as Quad;
/** A middle or a corner, then a width and a height. */
const at = (x: number, y: number, w: number, h: number): Box => [...px(x, y), ...px(w, h)];

// ---- the hall ----

export interface Hall {
  framing: Framing;
  /** The vanishing point of the picture. */
  vanish: Point;
  /** The parts of the width that have openings, which alone the far picture holds, side by side. */
  parts: readonly (readonly [number, number])[];
  /** The part of a film's height, from the top, that is picture; below it lies a map of where somebody is. */
  cut: number;
  /** How wide the mask picture is. */
  maskWide: number;
  /** Where dust drifts in the light. */
  beam: Box;
  lights: Record<HallLight, { room: string; far: string; film?: string }>;
  /** The hall at night with every room's light out. */
  off: string;
  maps: string;
  mask: string;
}

/** The hall, with its pictures under `base` (a folder's address, with the slash at its end). */
export function hall(base: string): Hall {
  const light = (name: HallLight) => ({ room: `${base}hall-${name}.jpg`, far: `${base}hall-${name}-far.jpg` });
  return {
    framing: { ratio: 3061 / 1312, start: [0.78, 0], lean: 0, over: 1.055, least: 0, reach: 0.021, rest: 0.34 },
    vanish: on(1531, 700),
    parts: [[190 / 3061, 1078 / 3061], [1384 / 3061, 1680 / 3061], [1987 / 3061, 2860 / 3061]],
    cut: 1316 / 1644,
    maskWide: 3061,
    beam: [0.42, 0.62, 0.42, 0.6],
    // People walk through it by day; at night nobody does.
    lights: { sun: { ...light("sun"), film: `${base}hall-people` }, gray: { ...light("gray"), film: `${base}hall-people-gray` }, night: light("night") },
    off: `${base}hall-off.jpg`,
    maps: `${base}hall-maps.png`,
    mask: `${base}hall-mask.webp`,
  };
}

/** A name in a picture, and the way to what it names. */
export interface Door {
  id: string;
  /** Where its ring is. */
  at: Point;
  /** Where to walk to, if that is not there. */
  door?: Point;
  zoom: number;
  /** Its name goes to the left of the ring. */
  left?: boolean;
  /** Where it leads; absent: it is shut. */
  into?: Where;
}

export const DOORS: readonly Door[] = [
  { id: "draft", at: on(515, 209), zoom: 2.5 },
  { id: "film", at: on(515, 640), zoom: 2.5, into: "film" },
  { id: "weight", at: on(515, 1079), zoom: 2.5 },
  { id: "gm", at: on(958, 387), zoom: 3.4 },
  { id: "training", at: on(958, 983), zoom: 3.2, into: "training" },
  { id: "indoor", at: on(1531, 850), zoom: 3.4 },
  { id: "owner", at: on(2545, 225), zoom: 2.5, left: true },
  { id: "coaches", at: on(2545, 640), zoom: 2.5, left: true, into: "coaches" },
  { id: "locker", at: on(2545, 1063), zoom: 2.5, left: true, into: "locker" },
];

export const NAMES: Readonly<Record<string, string>> = {
  draft: "The Draft Room", film: "The Film Room", weight: "The Weight Room", gm: "Your GM", training: "The Training Room",
  indoor: "The Indoor Field", owner: "The Owner's Office", coaches: "The Coaches' Room", locker: "The Locker Room",
};

/** The lights that stay on after dark: the rooms that open, and the trophy case. */
export const AT_NIGHT: readonly string[] = ["film", "training", "coaches", "locker", "trophies"];

// ---- the rooms ----

export interface RoomSpec {
  day: string;
  night: string;
  maps: string;
  /** A finer map than the one in `maps`: the water in green, the glass the rain runs on in blue. */
  mask?: string;
  /** Where to stand, so that a sheet of paper on the right covers the room's quiet side. */
  view: { at: Point; zoom: number };
  /** Where the way out leads. */
  out: "hall" | "above";
  /** How far things move against each other when the camera sways. */
  reach: number;
  /**
   * What is on its wall. A board is white where it is bare, so what is put on it multiplies the picture.
   * Something pinned up is clear where there is nothing, and lit by the room, `light` times as much as the wall under it.
   * A screen shines by itself, as strongly as its `light`, and what is on it lights the room around it.
   */
  wall: { as: "board"; corners: Quad } | { as: "pinned" | "screen"; corners: Quad; light: number };
  /** Where steam rises (the middle of its foot, how wide, how high), and how much of it. */
  steam?: readonly { at: Box; much: number }[];
  /** A lamp that flickers a little: its middle, how far it reaches, how strongly. */
  lamp?: Box;
  /** Glass with the rain running on it. */
  window?: Quad;
  /** How lively the water is. */
  water?: number;
  beam?: Box;
}

export function rooms(base: string): Record<Inside, RoomSpec> {
  const room = (id: Inside) => ({ day: `${base}in-${id}.webp`, night: `${base}in-${id}-night.webp`, maps: `${base}in-${id}-maps.png`, out: "hall" as const, reach: 0.02 });
  return {
    locker: {
      ...room("locker"), view: { at: px(330, 400), zoom: 1.08 },
      wall: { as: "pinned", corners: quad(px, [27, 349], [93, 347], [94.4, 434.6], [28.6, 437.4]), light: 3.1 },
      lamp: [...px(680, 190), 0.3, 0.09],
    },
    training: {
      ...room("training"), view: { at: px(330, 380), zoom: 1.06 },
      wall: { as: "board", corners: quad(px, [0, 184], [273.5, 244], [273.5, 472.5], [0, 517]) },
      steam: [{ at: at(656, 446, 150, 96), much: 0.5 }],
      lamp: [...px(454, 264), 0.09, 0.05],
    },
    film: {
      ...room("film"), view: { at: px(420, 330), zoom: 1.14 },
      wall: { as: "screen", corners: quad(px, [183.8, 184.6], [618, 209.6], [618, 429], [184.6, 438.6]), light: 0.95 },
      lamp: [...px(401, 318), 0.3, 0.1],
    },
    coaches: {
      ...room("coaches"), view: { at: px(455, 352), zoom: 1.12 },
      wall: { as: "board", corners: quad(px, [232.5, 185.5], [706, 215], [706, 418], [232.5, 427.5]) },
      steam: [{ at: at(672, 560, 17, 58), much: 0.26 }, { at: at(530.6, 488, 12, 40), much: 0.2 }],
      lamp: [...px(563, 404), 0.06, 0.05],
    },
    rehab: {
      ...room("rehab"), out: "above", view: { at: px(440, 390), zoom: 1.3 }, mask: `${base}in-rehab-mask.webp`,
      wall: { as: "board", corners: quad(px, [199, 259], [332, 295], [332, 430], [199, 446]) },
      window: quad(px, [1164, 243], [1299, 198], [1299, 429], [1164, 422]),
      water: 1,
      steam: [{ at: at(745, 560, 200, 150), much: 0.26 }],
      beam: [0.8, 0.45, 0.4, 0.5],
    },
  };
}

/** The bytes of what comes first, for the bar that fills while the hall opens. */
export const FIRST_BYTES = 4.33e6;

// ---- the paint ----

// The pictures were made with green steel and dark blue cloth. The numbers below were tried on every picture.
type Lamp = NonNullable<Paint["lamp"]>;
/** The color of the light on the steel in each of the hall's lights. */
const LAMPS: Record<HallLight | "off", Lamp> = { sun: [1.06, 1, 0.9], gray: [1, 1, 0.96], night: [1.12, 1, 0.76], off: [0.9, 1, 1.15] };

const STEEL = { of: "green", red: [1, 1.28], other: [-1, 0, 0.72, 0.95], old: 0.062, fresh: 0.84 } as const;
const hallSteel = (lamp: Lamp): Paint => ({ ...STEEL, most: [2.4, 3.8], lamp, outline: HALL_STEEL });
/** The beams the sun falls on, which turns their tint. It goes before the other. */
const SUNLIT: Paint = { ...STEEL, red: [1.42, 1.62], least: 0.04, most: [1e3, 1e4], lamp: [1.3, 1, 0.72], outline: HALL_STEEL, within: [1971 / 3061, 150 / 1312, 1, 830 / 1312] };
/** The staff who walk through, in a film's frames. */
const STAFF: Paint = { of: "blue", red: [0.8, 0.95], other: [-1, 0, 0.7, 0.84], old: 0.045, least: 0.0008, most: [2.4, 4], fresh: 0.92, outline: HALL_WALK };
/** Cloth and vinyl that hang or lie still. */
const cloth = (old: number, outline: Outlines): Paint => ({ of: "blue", red: [0.9, 1.04], other: [-1, 0, 0.94, 1.03], old, least: 0.0012, fresh: 0.92, outline });

/** The team's name on the upper footbridge, and its logo on the floor. */
export const BRIDGE = quad(on, [1186, 554.5], [1876, 554.5], [1876, 583.5], [1186, 583.5]);
export const FLOOR = quad(on, [1199.5, 1078.4], [1616.8, 1078.4], [1642.6, 1192.6], [1099.4, 1192.6]);
/** How light the footbridge and the floor are in full light. */
const BARE: Record<HallLight | "off", { bridge: number; floor: number }> = {
  sun: { bridge: 0.06, floor: 0.5 }, gray: { bridge: 0.06, floor: 0.42 }, night: { bridge: 0.022, floor: 0.2 }, off: { bridge: 0.02, floor: 0.17 },
};

function hallSigns(light: HallLight | "off", { name, logo }: Wear): Sign[] {
  const bare = BARE[light];
  return [
    ...(name === undefined ? [] : [{ art: name, at: BRIDGE, old: bare.bridge, least: 0.5, most: 1.5, strength: 0.95 }]),
    ...(logo === undefined ? [] : [{ art: logo, at: FLOOR, old: bare.floor, least: 0, most: 1.5, strength: 0.82 }]),
  ];
}

/** One of the hall's pictures: the hall itself, a film's frame of it, what is behind its glass, or the hall with every light out. */
export type HallPicture = "still" | "film" | "far" | "off";

/** What is done to one of the hall's pictures. */
export function hallDress(picture: HallPicture, light: HallLight, wear: Wear): Dress | undefined {
  const shade = picture === "off" ? "off" : light;
  if (picture === "far") return dress([cloth(0.085, FAR_SHIRTS)], wear.color);
  const steel = [...(shade === "sun" ? [SUNLIT] : []), hallSteel(LAMPS[shade])];
  const paints = [...steel, ...(picture === "film" ? [STAFF] : []), cloth(0.085, HALL_SHIRTS)];
  return dress(paints, wear.color, { signs: hallSigns(shade, wear), ...(picture === "film" ? { part: hall("").cut } : {}) });
}

/** The outlines of each room's steel and cloth, and how light its old cloth is. */
const ROOMS: Record<Inside, { steel: Outlines; cloth?: readonly [number, Outlines] }> = {
  locker: { steel: LOCKER_STEEL, cloth: [0.085, LOCKER_CLOTH] },
  training: { steel: TRAINING_STEEL, cloth: [0.1, TRAINING_CLOTH] },
  film: { steel: FILM_STEEL },
  coaches: { steel: COACHES_STEEL, cloth: [0.04, COACHES_CLOTH] },
  rehab: { steel: REHAB_STEEL, cloth: [0.1, REHAB_CLOTH] },
};

/** A number over each of three lockers in the Locker Room. The near one's own plate lies under the header, and stays bare. */
export const PLATES: readonly Quad[] = [
  quad(px, [201, 160.8], [237.4, 177.8], [237.4, 188.6], [201, 171.6]),
  quad(px, [295.2, 205.6], [318.4, 215.8], [318.4, 224.2], [295.2, 213.8]),
  quad(px, [358.2, 234], [375, 241.8], [375, 249.2], [358.2, 241]),
];
/** The logo on the Locker Room's mat: a square that lies on the floor. */
export const MAT: Quad = (() => {
  const z = 1 / (610 - 375.7);
  const x = 176 / (610 - 375.7);
  const deep = x / 907;
  const corner = (side: number, near: number): Point => px(680 + side / near, 375.7 + 1 / near);
  return [corner(-x, z + deep), corner(x, z + deep), corner(x, z - deep), corner(-x, z - deep)];
})();

function lockerSigns({ logo, numbers }: Wear): Sign[] {
  return [
    ...(logo === undefined ? [] : [{ art: logo, at: MAT, old: 0.14, least: 0.35, most: 1.4, strength: 0.86 }]),
    ...PLATES.flatMap((plate, i) => (numbers[i] === undefined ? [] : [{ art: numbers[i], at: plate, old: 0.05, least: 0.4, most: 1.4, strength: 0.95 }])),
  ];
}

/** What is done to a room's picture, by day and at night alike. */
export function roomDress(id: Inside, wear: Wear): Dress | undefined {
  const { steel, cloth: worn } = ROOMS[id];
  const paints = [{ ...STEEL, lamp: [1.02, 1, 0.9] as Lamp, outline: steel }, ...(worn === undefined ? [] : [cloth(worn[0], worn[1])])];
  return dress(paints, wear.color, id === "locker" ? { signs: lockerSigns(wear) } : {});
}
