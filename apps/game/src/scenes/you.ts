/**
 * Your dressing room under the stands (ADR-111): where its pictures are, how it is put together, who you can
 * look like, what of it wears your team's colors, and what each thing in it opens. The files are listed in
 * `assets/scenes/you.json`; they are not in the repository (docs/design/art-style.md, "The rooms' pictures").
 */
import type { TeamLabel } from "@ff/contracts";
import { dress, type Dress, type Paint } from "./paint.js";
import type { Box, Framing, Point } from "./Scene.js";

// ---- who you look like ----

export type FaceId = "gray" | "beard" | "ponytail";
export type OutfitId = "jacket" | "suit" | "leather" | "sweatshirt";
export interface Look {
  face: FaceId;
  outfit: OutfitId;
}

/** `eyes`: where the eyes are in the picture of you from the front, as parts of its width and height. */
export const FACES: readonly { id: FaceId; letter: "a" | "b" | "c"; name: string; eyes: Box }[] = [
  { id: "gray", letter: "a", name: "Gray hair", eyes: eyes([491.5, 333.7], [541.5, 332]) },
  { id: "beard", letter: "b", name: "Short beard", eyes: eyes([488.5, 335.5], [542, 334.2]) },
  { id: "ponytail", letter: "c", name: "Ponytail", eyes: eyes([490, 333], [543, 332]) },
];
export const OUTFITS: readonly { id: OutfitId; number: 0 | 1 | 2 | 3; name: string; says: string }[] = [
  { id: "jacket", number: 0, name: "Team jacket", says: "The team jacket, in your team's colors." },
  { id: "suit", number: 1, name: "Suit and hat", says: "The suit and the hat. Old school." },
  { id: "leather", number: 2, name: "Leather jacket", says: "The leather jacket. Bold." },
  { id: "sweatshirt", number: 3, name: "Sweatshirt and cap", says: "The gray sweatshirt and the team's cap. No nonsense." },
];

function eyes(...at: [number, number][]): Box {
  const [[ax, ay], [bx, by]] = at.map(([x, y]) => [(x - 186) / 594, (y - 188) / 1536]) as [[number, number], [number, number]];
  return [ax, ay, bx, by];
}

/** Your look as the host has it. Without one, or with a name these screens don't know, the first of each. */
export function lookOf(look: { face: string; outfit: string } | undefined): Look {
  return {
    face: FACES.find((f) => f.id === look?.face)?.id ?? "gray",
    outfit: OUTFITS.find((o) => o.id === look?.outfit)?.id ?? "jacket",
  };
}
export const faceOf = (look: Look): (typeof FACES)[number] => FACES.find((f) => f.id === look.face)!;
export const outfitOf = (look: Look): (typeof OUTFITS)[number] => OUTFITS.find((o) => o.id === look.outfit)!;

/** You in one outfit: from the front, and as the mirrors show you. */
export const coachFile = (look: Look): string => `coach-${faceOf(look).letter}${outfitOf(look).number}.webp`;
/** The wardrobe's rail without what you wear; in the team jacket it is as the room's picture has it. */
export function railFile(look: Look): string | undefined {
  const { number } = outfitOf(look);
  return number === 0 ? undefined : `rail-${number}.webp`;
}

// ---- the hour and the weather ----

export interface Sky {
  night: boolean;
  rain: boolean;
  /** It is game day, and the stands are filling. */
  crowd: boolean;
}
export type YouLight = "day" | "night";
export type YouView = "empty" | "rain" | "night" | "gameday" | "gameday-rain";
export function sightOf({ night, rain, crowd }: Sky): { light: YouLight; view: YouView } {
  if (night) return { light: "night", view: "night" };
  const day = crowd ? (rain ? "gameday-rain" : "gameday") : rain ? "rain" : "empty";
  return { light: "day", view: day };
}

// ---- colors ----

/** For a team that has no second color. */
export const PLAIN_SECOND = "#e8e4da";
/** The darkest and the lightest a first color can be and still read as cloth, as light (0 to 1). */
const DARKEST = 0.022;
const LIGHTEST = 0.42;

const toLight = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toStored = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** A team's color as a dyer could make it: nearly black keeps its folds, nearly white keeps its shadows. */
export function clothColor(hex: string): string {
  const rgb = [1, 3, 5].map((i) => toLight(parseInt(hex.slice(i, i + 2), 16) / 255));
  const bright = 0.2126 * rgb[0]! + 0.7152 * rgb[1]! + 0.0722 * rgb[2]!;
  const out = bright < DARKEST ? rgb.map((v) => v + (DARKEST - bright)) : bright > LIGHTEST ? rgb.map((v) => (v * LIGHTEST) / bright) : rgb;
  return `#${out.map((v) => Math.round(toStored(Math.min(1, v)) * 255).toString(16).padStart(2, "0")).join("")}`;
}

export interface Colors {
  first: string;
  second: string;
}
/** Undefined for a team without colors: then everything stays as the pictures came. */
export function colorsOf(team: Pick<TeamLabel, "colors">): Colors | undefined {
  const { primary, secondary } = team.colors ?? {};
  if (primary === undefined) return undefined;
  return { first: clothColor(primary), second: secondary || PLAIN_SECOND };
}

// ---- what wears them ----

type Shapes = NonNullable<Paint["outline"]>;
const shapes = (wide: number, high: number, ...all: [number, number][][]): Shapes => all.map((s) => s.map(([x, y]) => [x / wide, y / high] as const));
/** Places in the picture of you: 1344 x 1536, you on the left and the mirrors' you on the right. */
const onSheet = (...all: [number, number][][]): Shapes => shapes(1344, 1536, ...all);

/** The team jacket, and the same jacket as both side mirrors show it. */
const JACKET = onSheet(
  [[250, 287], [208, 302], [188, 332], [178, 368], [171, 408], [153, 488], [148, 548], [141, 618], [133, 668], [127, 712], [134, 759], [190, 750], [200, 720], [205, 765], [300, 772], [400, 775], [500, 770], [500, 670], [507, 570], [530, 578], [574, 550], [586, 490], [571, 418], [559, 377], [541, 316], [521, 289], [481, 275], [457, 275], [452, 259], [438, 249], [430, 239], [424, 237], [424, 225], [413, 216], [397, 215], [400, 245], [404, 272], [385, 290], [365, 295], [350, 305], [362, 330], [380, 350], [396, 385], [384, 398], [364, 425], [340, 416], [312, 394], [299, 375], [298, 355], [306, 330], [318, 313], [309, 298], [297, 280], [270, 283]],
  [[656, 234], [674, 220], [704, 206], [719, 214], [734, 202], [751, 212], [735, 287], [722, 367], [712, 430], [705, 506], [690, 513], [669, 515], [639, 507], [634, 501], [632, 511], [611, 511], [611, 405], [619, 342], [626, 292], [641, 260], [659, 247]],
  [[1210, 224], [1227, 207], [1250, 206], [1270, 215], [1288, 236], [1311, 250], [1330, 265], [1331, 388], [1314, 381], [1314, 430], [1318, 501], [1270, 513], [1225, 516], [1170, 501], [1167, 490], [1143, 496], [1142, 405], [1143, 330], [1145, 310], [1155, 275], [1167, 257], [1195, 240]],
);
/** A narrow band along a line, this many pixels to each side of it. */
function band(line: [number, number][], half: number): [number, number][] {
  const side = (s: number): [number, number][] => line.map(([x, y], i) => {
    const [ax, ay] = line[Math.max(0, i - 1)]!;
    const [bx, by] = line[Math.min(line.length - 1, i + 1)]!;
    const long = Math.hypot(bx - ax, by - ay);
    return [x - ((by - ay) / long) * half * s, y + ((bx - ax) / long) * half * s];
  });
  return [...side(1), ...side(-1).reverse()];
}
/** Along the piping: both shoulders, the collar, the zipper and the pockets. The thin warm line down the trousers is the light of the lamps, not a stripe. */
const STRIPES = onSheet(
  band([[251, 297.5], [235, 305], [215, 330], [202, 355], [195, 375]], 4.5),
  band([[421, 282], [445, 292], [460, 310], [471, 335], [475, 358], [473, 375]], 4.5),
  band([[420, 290], [395, 297], [375, 312], [360, 320]], 4),
  band([[309, 387], [306, 420], [300, 470], [296.5, 520], [294, 620], [294, 720], [298, 772]], 6),
  band([[440, 585], [442.5, 610], [445, 645], [448.5, 695], [451, 720], [454, 772]], 4.5),
  band([[212, 620], [205, 650], [204, 675], [204, 670]], 3.5),
);

/**
 * Specks that were cut out with you by mistake: these parts of your picture are cleared. The same for every
 * face: along the shoulders in front, by outfit, and in the left mirror the end of a dark bar that would show
 * beside you.
 */
const SHOULDERS: Record<OutfitId, Shapes> = {
  jacket: onSheet(
    [[225, 225], [277, 225], [277, 262], [280, 281], [262, 284], [246, 290], [228, 300]],
    [[451, 250], [505, 250], [505, 281], [456, 281], [451, 266]],
  ),
  suit: onSheet(
    [[240, 235], [283, 245], [283, 258], [272, 280], [258, 281], [240, 286]],
    [[451, 245], [470, 256], [508, 270], [508, 280], [470, 278], [456, 275], [451, 262]],
  ),
  leather: onSheet(
    [[235, 235], [275, 245], [272, 262], [264, 276], [252, 281], [236, 285]],
    [[451, 250], [470, 262], [505, 275], [505, 281], [460, 279], [451, 270]],
  ),
  sweatshirt: onSheet(
    [[230, 225], [268, 225], [268, 270], [266, 284], [250, 287], [235, 292]],
    [[441, 210], [505, 210], [505, 283], [476, 269], [464, 262], [456, 244], [447, 224]],
  ),
};
const BAR: Shapes = onSheet([[735, 236], [742, 180], [752, 125], [776, 92], [802, 92], [802, 200], [776, 236], [756, 262], [742, 262]]);
export const trimsOf = (outfit: OutfitId): Shapes => [...SHOULDERS[outfit], ...BAR];
/** Clear those specks from a drawing of your picture; `from` is the part of the picture that is drawn, at its own size. */
export function clearTrims(c: CanvasRenderingContext2D, look: Look, [x, y]: Box): void {
  c.save();
  c.globalCompositeOperation = "destination-out";
  c.filter = "blur(1px)";
  for (const shape of trimsOf(look.outfit)) {
    c.beginPath();
    for (const [u, v] of shape) c.lineTo(u * 1344 - x, v * 1536 - y);
    c.fill();
  }
  c.restore();
}
/** The team's cap, on your head and on the mirrors'. */
const CAP = onSheet(
  [[268, 130], [271, 97], [277, 68], [296, 49], [325, 40], [356, 43], [378, 56], [394, 84], [398, 108], [402, 132], [391, 124], [362, 96], [325, 88], [303, 94], [285, 107], [273, 126]],
  [[658, 161], [664, 147], [673, 136], [690, 131], [705, 135], [720, 146], [721, 174], [706, 176], [692, 177], [679, 174], [664, 170], [658, 169], [641, 175], [639, 170], [649, 164]],
  [[1215, 176], [1216, 159], [1223, 143], [1242, 133], [1263, 136], [1276, 150], [1281, 165], [1289, 176], [1281, 179], [1272, 175], [1254, 180], [1235, 182], [1224, 182], [1215, 179]],
);

/** The piping: orange, thin, and told from skin by the outline. */
const PIPING: Paint = { of: "red", gets: "second", red: [0.86, 0.98], other: [0.04, 0.1, 0.85, 1.05], old: 0.085, least: 0.002, outline: STRIPES, within: [0, 0, 594 / 1344, 1] };
/** The navy cloth in front, lit from the front. */
const CLOTH: Paint = { of: "blue", red: [2, 2.5], other: [-1, 0, 1.6, 2], old: 0.072, least: 0.0002, outline: JACKET, within: [0, 0, 594 / 1344, 1] };
/** The same cloth in the mirrors, where the room's warm light has turned it nearly gray. */
const MIRRORED: Paint = { of: "blue", red: [4.5, 6], other: [-1, 0, 3, 4], old: 0.052, least: 0.0002, fresh: 0.82, lamp: [1.08, 1, 0.9], outline: JACKET, within: [594 / 1344, 0, 1, 1] };
const CAP_FRONT: Paint = { of: "blue", red: [1.5, 2.4], other: [-1, 0, 1.6, 2], old: 0.075, least: 0.0002, outline: CAP, within: [0, 0, 594 / 1344, 1] };
const CAP_BEHIND: Paint = { of: "blue", red: [3, 5], other: [-1, 0, 2.6, 3.5], old: 0.055, least: 0.0002, fresh: 0.85, outline: CAP, within: [594 / 1344, 0, 1, 1] };

/** What of the picture of you in this outfit is the team's. The suit, the leather and the gray sweatshirt stay as they are. */
export function coachPaints(look: Look): readonly Paint[] {
  if (look.outfit === "jacket") return [PIPING, CLOTH, MIRRORED];
  return look.outfit === "sweatshirt" ? [CAP_FRONT, CAP_BEHIND] : [];
}

/** In the room: the team's jacket on the rail and the team's cap on the shelf above it. */
const WARDROBE = shapes(5296, 2270,
  [[1264, 937], [1293, 917], [1313, 937], [1353, 933], [1404, 938], [1420, 933], [1433, 930], [1466, 950], [1499, 979], [1526, 1037], [1553, 1143], [1574, 1230], [1579, 1270], [1573, 1320], [1564, 1400], [1560, 1479], [1513, 1485], [1507, 1559], [1267, 1563], [1263, 1250]],
  [[173, 619], [177, 581], [207, 541], [260, 515], [320, 517], [362, 556], [389, 602], [411, 640], [327, 632], [273, 625], [227, 621]],
);
export const ROOM_PAINTS: readonly Paint[] = [
  { of: "blue", red: [1.8, 2.5], other: [-1, 0, 1.8, 2.3], old: 0.032, least: 0.0001, outline: WARDROBE, within: [0.2, 0.35, 0.32, 0.72] },
  { of: "blue", red: [2, 3], other: [-1, 0, 2, 2.6], old: 0.022, least: 0.0001, outline: WARDROBE, within: [0, 0.18, 0.1, 0.3] },
];
/** Through the door: the padded wall at the foot of the stands. */
export const OUT_PAINTS: readonly Paint[] = [
  { of: "blue", red: [0.9, 1.1], other: [-1, 0, 1.3, 1.5], old: 0.19, least: 0.002, fresh: 0.85, outline: shapes(443, 1189, [[0, 674], [443, 674], [443, 750], [0, 750]]) },
];

export const wearOf = (paints: readonly Paint[], colors: Colors | undefined): Dress | undefined =>
  dress(paints, colors?.first, { second: colors?.second });

// ---- the room ----

/** A place in a 1960 x 840 copy of the room's picture, which is what the names are measured on. */
const at = (x: number, y: number): Point => [x / 1960, y / 840];
/** A place in the room's picture itself. */
export const ROOM_SIZE = [5296, 2270] as const;

/** Where you stand, and how near you are. */
export const FIGURE = { box: [2293, 672, 2887, 2208] as Box, near: 0.36 };
/** The size of your picture from the front, and of the part of its sheet that the mirrors take. */
export const FRONT_SIZE = [594, 1536] as const;
/** The mirrors: where they are in the room, and so how large the canvas is that is shown in them. */
export const MIRRORS = { from: [64, 486] as const, size: [3042, 1274] as const };

/** A piece of a picture, and where it goes on the mirrors' canvas. */
export interface Piece {
  file: string;
  /** Left, top, width, height in the file. */
  from: Box;
  /** Where its top left corner goes. */
  to: readonly [number, number];
}
/** What is shown in the mirrors, from the bottom up: the wardrobe without what you wear, and you from behind. */
export function mirrorPieces(look: Look): Piece[] {
  const [x, y] = MIRRORS.from;
  const rail = railFile(look);
  return [
    ...(rail === undefined ? [] : [{ file: rail, from: [0, 0, 2013, 1783] as Box, to: [-x, -y] as const }]),
    { file: coachFile(look), from: [594, 0, 750, 932] as Box, to: [2355 - x, 828 - y] as const },
  ];
}

export interface YouRoom {
  framing: Framing;
  lights: Record<YouLight, string>;
  views: Record<YouView, string>;
  maps: string;
  /** Red where the open door shows what is behind the room, blue the air one can see into. */
  mask: string;
  outside: { near: number; box: Box };
  lamp: Box;
  beam: Box;
}
/** The room, with its pictures under `base` (a folder's address, with the slash at its end). */
export function you(base: string): YouRoom {
  const view = (name: YouView): string => `${base}out-${name}.webp`;
  return {
    framing: { ratio: 3061 / 1312, start: [0, 0], lean: 0, over: 1.055, least: 0, reach: 0.024, rest: 0.3 },
    lights: { day: `${base}room-day.webp`, night: `${base}room-night.webp` },
    views: { empty: view("empty"), rain: view("rain"), night: view("night"), gameday: view("gameday"), "gameday-rain": view("gameday-rain") },
    maps: `${base}room-maps.png`,
    mask: `${base}room-mask.webp`,
    outside: { near: 0.21, box: [1700 / 1960, 180 / 840, 164 / 1960, 440 / 840] },
    lamp: [965 / 1960, 470 / 840, 0.2, 0.03],
    beam: [0.88, 0.52, 0.2, 0.7],
  };
}
/** How much of a walk it is up to a thing here: less than in the office, as you stand close. */
export const WALK = 0.3;
/** The bytes of what comes first, for the bar that fills while the room opens. */
export const FIRST_BYTES = 1.85e6;

// ---- the names ----

export type SpotId = "wardrobe" | "look" | "tree" | "headsets" | "contract" | "phone" | "lights" | "tunnel";
export interface Spot {
  id: SpotId;
  name: string;
  /** Where its name hangs, and where the camera goes. */
  at: Point;
  door: Point;
  zoom: number;
  /** Its name goes to the left of the ring. */
  left?: boolean;
  /** It is on you, not on the room behind. */
  on?: "you";
  /** It opens in a later build. */
  shut?: boolean;
}
export const SPOTS: readonly Spot[] = [
  { id: "wardrobe", name: "The Wardrobe", at: at(456, 168), door: at(640, 440), zoom: 1.04 },
  { id: "look", name: "Your Look", at: at(972, 244), door: at(985, 440), zoom: 1.6, on: "you" },
  { id: "tree", name: "Your Coaching Tree", at: at(1364, 170), door: at(1410, 325), zoom: 1.8, shut: true },
  { id: "headsets", name: "The Headsets", at: at(1236, 549), door: at(1290, 480), zoom: 2.3 },
  { id: "contract", name: "Your Contract", at: at(1476, 556), door: at(1500, 520), zoom: 2.4, shut: true },
  { id: "phone", name: "The Wall Phone", at: at(1564, 481), door: at(1577, 420), zoom: 2.4, left: true, shut: true },
  { id: "lights", name: "The Light Switch", at: at(1640, 446), door: at(1640, 400), zoom: 2.6 },
  { id: "tunnel", name: "The Tunnel", at: at(1752, 684), door: at(1780, 440), zoom: 3 },
];
export const spotOf = (id: SpotId): Spot => SPOTS.find((s) => s.id === id)!;
