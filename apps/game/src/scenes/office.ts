/**
 * The head coach's office: where its pictures are, how it is put together, and what each thing in it opens.
 * Places are measured on a 1024 x 576 copy of the picture. The files are listed in `assets/scenes/office.json`;
 * they are not in the repository (docs/design/art-style.md, "The rooms' pictures").
 */
import type { Box, Look, Point, Quad, Room } from "./LivingScene.js";
import type { AirNotes } from "./notes.js";
import type { Paint } from "./paint.js";

const at = (x: number, y: number): Point => [x / 1024, y / 576];
const box = (l: number, t: number, r: number, b: number): Box => [l / 1024, t / 576, r / 1024, b / 576];
const quad = (...p: [number, number][]): Quad => p.map(([x, y]) => at(x, y)) as unknown as Quad;

export type OfficeLight = "day" | "gray" | "night";
export type OfficeView = "empty" | "practice" | "gameday" | "gameday-rain" | "rain" | "night";

// The old paint in the pictures that takes the team's color (paint.ts): what each rule finds. The numbers were tried on every picture.

/** Outlines of the office's painted steel: the beams and posts. The wood, the brick and the pipes beside them stay. */
const STEEL_OUTLINE = [
  [at(31, 0), at(128, 0), at(160, 49), at(193, 107), at(224, 157), at(256.7, 200), at(256.7, 256.7), at(229, 256.7), at(180, 191), at(145, 144), at(110, 103), at(97, 85), at(60, 37)],
  [at(228, 193.3), at(269.3, 193.3), at(269.3, 430), at(228, 430)],
  [at(256, 200), at(776.7, 200), at(776.7, 244), at(256, 244)],
  [at(256, 208), at(673.3, 0), at(743.3, 0), at(256, 237.3)],
  [at(760, 193.3), at(795, 168), at(822.5, 121.5), at(849, 76.5), at(867.5, 51.5), at(898, 0), at(990, 0), at(950, 55), at(915, 98), at(889, 133), at(843, 191), at(805, 235), at(793, 254), at(792, 260), at(760, 260)],
  [at(757, 193.3), at(800, 193.3), at(800, 240), at(792, 256), at(791, 285), at(787, 294), at(786, 305), at(776, 305), at(772, 303.5), at(767, 302.5), at(762.5, 305), at(759.5, 311), at(757, 313)],
];
/** The green steel of the office, in the lamp color of one of its lights. Flaked and rusty, so only inside its outlines. */
const steel = (lamp: NonNullable<Paint["lamp"]>): Paint[] => {
  const paint = { of: "green", old: 0.062, fresh: 0.84, lamp } as const;
  return [
    { ...paint, red: [1, 1.28], other: [-1, 0, 0.72, 0.95], outline: STEEL_OUTLINE },
    // The foot of the right post shows between the projector, the reels and the shelf: too many edges to outline, so a stricter tint tells it there.
    { ...paint, red: [0.9, 1.05], other: [-1, 0, 0.68, 0.82], most: [1, 2], within: box(757, 290, 791.5, 440) },
  ];
};

/** The green wall around the field, at the foot of the stands. Its tint is close to the grass's, so the limits are tight. */
const WALL: Paint = { of: "green", red: [1, 1.1], other: [0.42, 0.5, 1.3, 1.6], both: [1.6, 1.78], old: 0.15, least: 0.003, fresh: 0.85 };
/** That wall as the window sees it: a thin band across the far side, outlined to leave the field alone. */
const FAR_WALL: Paint = { ...WALL, outline: [[[0, 0.57], [0.5, 0.556], [0.82, 0.556], [0.82, 0.63], [0.5, 0.627], [0.377, 0.638], [0.25, 0.652], [0.15, 0.664], [0, 0.68]]] };
/** Anything dark blue: the look of the old paint on the pad, the home shirts and the home crowd. */
const BLUE: Paint = { of: "blue", red: [0.62, 0.82], other: [-1, 0, 0.66, 0.82], old: 0.028, most: [1.9, 3.4], least: 0.0016 };
/** The pad on the goal post, as the window sees it: boxed, as it is the only blue thing meant there. */
const PAD: Paint = { ...BLUE, within: [0.222, 0.44, 0.24, 0.68] };
/** The green practice shirts, told from the grass by how little red and blue they have. */
const SHIRTS: Paint = { of: "green", red: [0.62, 0.84], other: [0.12, 0.22, 0.8, 0.92], old: 0.034, most: [5, 8], least: 0.0045 };
/** The same out on the practice field: only the band where the players are. */
const FIELD_SHIRTS: Paint = { ...SHIRTS, within: [0, 0.5, 1, 0.74] };
/** On game day, the home team and its crowd in the stands and along the field; nothing lower in the picture. */
const HOME: Paint = { ...BLUE, within: [0, 0, 1, 0.74] };

// The television's films cut between shots, so an outline would not hold: things are told by tint and by the part of the screen.

/** The pad on the goal post in the practice film. */
const TV_PRACTICE_PAD: Paint = { ...BLUE, within: [0.255, 0.1, 0.32, 0.36] };
/** The wall in the practice film, where it lies in shade. */
const TV_SHADE_WALL: Paint = { ...WALL, red: [0.45, 0.62], other: [0.7, 0.85, 1.5, 1.75], both: [1.7, 1.9], least: 0.005, within: [0, 0.2, 1, 0.5] };
/** The same wall where the sun is on it, which turns its tint. */
const TV_SUN_WALL: Paint = { ...WALL, red: [0.98, 1.06], other: [0.46, 0.52, 0.7, 0.8], both: [1.58, 1.7], least: 0.04, within: [0, 0.2, 1, 0.372] };
/** The home crowd and team on a game day: a stricter blue, as the film is full of other dark clothes. */
const TV_HOME: Paint = { ...BLUE, red: [0.5, 0.68], other: [-1, 0, 0.6, 0.76] };
/** The wall behind the sideline on a game day. */
const TV_GAME_WALL: Paint = { ...WALL, red: [0.92, 1], most: [1.9, 2.6] };
/** The pad on the goal post of the empty stadium. */
const TV_STADIUM_PAD: Paint = { ...BLUE, within: [0.14, 0.5, 0.18, 0.7] };
/** The wall of the empty stadium, outlined as the shot holds still. */
const TV_STADIUM_WALL: Paint = { ...WALL, outline: [[[0, 0.597], [0.3, 0.588], [1, 0.586], [1, 0.64], [0.5, 0.641], [0.19, 0.659], [0, 0.666]]] };

const TV_PAINTS: Record<AirNotes["film"], readonly Paint[]> = {
  practice: [SHIRTS, TV_PRACTICE_PAD, TV_SHADE_WALL, TV_SUN_WALL],
  gameday: [TV_HOME, TV_GAME_WALL],
  stadium: [TV_STADIUM_PAD, TV_STADIUM_WALL],
};

/** The office, with its pictures under `base` (a folder's address, with the slash at its end). */
export function office(base: string): Room<OfficeLight, OfficeView> {
  const light = (name: OfficeLight, lamp: NonNullable<Paint["lamp"]>) => ({ room: `${base}office-${name}.jpg`, things: `${base}office-${name}-things.webp`, paints: steel(lamp) });
  const still = (name: OfficeView, paints: readonly Paint[]) => ({ still: `${base}field-${name}.jpg`, paints });
  const moving = (name: OfficeView, paints: readonly Paint[]) => ({ ...still(name, paints), film: `${base}field-${name}` });
  const quiet = [PAD, FAR_WALL];
  const game = [HOME, FAR_WALL];
  return {
    ratio: 16 / 9, start: [-0.16, 0], lean: 0.9,
    maps: `${base}office-maps.png`,
    lights: { day: light("day", [1.1, 1, 0.8]), gray: light("gray", [1.02, 1, 0.9]), night: light("night", [1.12, 1, 0.76]) },
    things: {
      box: box(200, 324, 744, 500),
      each: [
        { name: "chair", box: box(361, 336, 531, 456), near: [0.376, 0, 0.2016, 1] },
        { name: "desk", box: box(127, 437, 896, 577), near: [-1.1459, 0, 2.2918, 0.955], table: quad([281.5, 441], [747, 441], [888, 530], [134, 530.6]) },
        { name: "lamp", box: box(631, 329, 736, 467), near: [0.657, 0, 0, 1], glows: true },
        { name: "phone", box: box(206, 424, 323, 498), near: [0.3057, 0, 0.5574, 1] },
      ],
    },
    outside: {
      near: -0.05, box: [0.183, 0.313333, 0.64, 0.362667],
      views: {
        empty: still("empty", quiet), practice: moving("practice", [FIELD_SHIRTS, ...quiet]), gameday: moving("gameday", game),
        "gameday-rain": moving("gameday-rain", game), rain: still("rain", quiet), night: moving("night", quiet),
      },
    },
    window: quad([300, 249], [725, 249], [725, 358], [300, 358]),
    surfaces: {
      television: quad([861, 217.5], [987.5, 187.5], [993, 313], [866, 309]),
      calendar: quad([611, 480.5], [773, 480], [823, 518], [628.5, 518.3]),
      whiteboard: quad([29.3, 179.7], [138.7, 207.5], [138.7, 352.5], [29.3, 372]),
    },
    beam: [0.33, 0.6, 0.6, 0.62], lamp: [0.672, 0.66, 0.16, 0.1], tvLight: [0.93, 0.46, 0.2, 0.2],
  };
}

/** What the television plays for each of its films: a still, and a clip where there is one (the empty stadium has none). */
export const onTv = (film: AirNotes["film"]): { still: string; clip?: string; paints: readonly Paint[] } =>
  ({ still: `tv-${film}.jpg`, paints: TV_PAINTS[film], ...(film === "stadium" ? {} : { clip: `tv-${film}` }) });

/** What is going on outside, and the hour and the weather, which are only a switch for now: the league keeps neither yet. */
export interface Outside {
  field: "empty" | "practice" | "gameday";
  night: boolean;
  rain: boolean;
}
export function lookOf({ field, night, rain }: Outside): Look<OfficeLight, OfficeView> {
  const view = night ? "night" : rain ? (field === "gameday" ? "gameday-rain" : "rain") : field;
  return { light: night ? "night" : rain ? "gray" : "day", view, night, rain };
}
/** The bytes of what comes first, for the bar that fills while the office opens. */
export const FIRST_BYTES = 3.6e6;

/** What the things in the office open. */
export type SpotId = "next" | "field" | "standings" | "duties" | "depth" | "roster" | "schedule";
export interface Spot {
  id: SpotId;
  at: Point;
  /** The thing it is on, if that is one of the cut-out ones. */
  on?: string;
  /** Its name goes to the left of the ring, where there is room for it. */
  left?: boolean;
  /** What the camera walks up to, if not the ring itself. */
  see?: Point;
  zoom?: number;
}
export const SPOTS: readonly Spot[] = [
  { id: "next", at: at(66, 389), see: at(84, 276), zoom: 1.7 },
  { id: "field", at: at(562, 300), zoom: 1.85 },
  { id: "standings", at: at(928, 326), see: at(927, 257), zoom: 2.6 },
  { id: "duties", at: at(252, 446), on: "phone", left: true },
  { id: "depth", at: at(380, 463), on: "desk" },
  { id: "roster", at: at(556, 466), on: "desk" },
  { id: "schedule", at: at(690, 519), see: at(712, 499), on: "desk", zoom: 1.9 },
];
