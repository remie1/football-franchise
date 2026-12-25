/**
 * The head coach's office: where its pictures are, how it is put together, and what each thing in it opens.
 * Places are measured on a 1024 x 576 copy of the picture. The files are listed in `assets/scenes/office.json`;
 * they are not in the repository (docs/design/art-style.md, "The rooms' pictures").
 */
import type { Box, Look, Point, Quad, Room } from "./LivingScene.js";
import type { AirNotes } from "./notes.js";

const at = (x: number, y: number): Point => [x / 1024, y / 576];
const box = (l: number, t: number, r: number, b: number): Box => [l / 1024, t / 576, r / 1024, b / 576];
const quad = (...p: [number, number][]): Quad => p.map(([x, y]) => at(x, y)) as unknown as Quad;

export type OfficeLight = "day" | "gray" | "night";
export type OfficeView = "empty" | "practice" | "gameday" | "gameday-rain" | "rain" | "night";

/** The office, with its pictures under `base` (a folder's address, with the slash at its end). */
export function office(base: string): Room<OfficeLight, OfficeView> {
  const light = (name: OfficeLight) => ({ room: `${base}office-${name}.jpg`, things: `${base}office-${name}-things.webp` });
  const still = (name: OfficeView) => ({ still: `${base}field-${name}.jpg` });
  const moving = (name: OfficeView) => ({ ...still(name), film: `${base}field-${name}` });
  return {
    ratio: 16 / 9, start: [-0.16, 0], lean: 0.9,
    maps: `${base}office-maps.png`,
    lights: { day: light("day"), gray: light("gray"), night: light("night") },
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
      views: { empty: still("empty"), practice: moving("practice"), gameday: moving("gameday"), "gameday-rain": moving("gameday-rain"), rain: still("rain"), night: moving("night") },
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
export const onTv = (film: AirNotes["film"]): { still: string; clip?: string } => ({ still: `tv-${film}.jpg`, ...(film === "stadium" ? {} : { clip: `tv-${film}` }) });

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
