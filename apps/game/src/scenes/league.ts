/**
 * The League's table: where its pictures are, how it is put together, and where each team lies on it.
 * Places are measured on a 1600 x 900 copy of the picture. The files are listed in `assets/scenes/league.json`;
 * they are not in the repository (docs/design/art-style.md, "The rooms' pictures").
 */
import type { TeamLabel } from "@ff/contracts";
import type { Box, Point } from "./Scene.js";
import type { Table } from "./TableScene.js";

export const PICTURE = [1600, 900] as const;
const at = (x: number, y: number): Point => [x / PICTURE[0], y / PICTURE[1]];

/** Where a team's disc lies, and where its city is if the disc stands away from it. */
export interface Place {
  disc: Point;
  city?: Point;
}

/** By the team's full name, in points of the 1600 x 900 picture. */
export const PLACES: Readonly<Record<string, Place>> = {
  "Arizona Scorpions": { disc: [330, 506] },
  "Atlanta Wolves": { disc: [1212, 498] },
  "Baltimore Phantoms": { disc: [1412, 460], city: [1372, 338] },
  "Boston Blizzard": { disc: [1502, 201], city: [1462, 247] },
  "Buffalo Rangers": { disc: [1257, 201], city: [1247, 245] },
  "Carolina Rapids": { disc: [1300, 450] },
  "Chicago Hellhounds": { disc: [1011, 314], city: [1055, 300] },
  "Cincinnati Comets": { disc: [1165, 351] },
  "Cleveland Foundry": { disc: [1211, 285] },
  "Dallas Wranglers": { disc: [813, 540] },
  "Denver Rush": { disc: [585, 340] },
  "Detroit Motors": { disc: [1164, 242], city: [1168, 282] },
  "Houston Firebirds": { disc: [868, 635] },
  "Indianapolis Racers": { disc: [1103, 339] },
  "Jacksonville Tarpons": { disc: [1381, 592], city: [1335, 602] },
  "Kansas City Marshals": { disc: [878, 368] },
  "Las Vegas High Rollers": { disc: [262, 420] },
  "Los Angeles Barons": { disc: [95, 490], city: [150, 490] },
  "Los Angeles Outlaws": { disc: [125, 546], city: [150, 490] },
  "Miami Surf": { disc: [1487, 725], city: [1447, 745] },
  "Milwaukee Stars": { disc: [1010, 238], city: [1040, 272] },
  "Minnesota Centurions": { disc: [897, 223] },
  "New Orleans Krewe": { disc: [1052, 624] },
  "New York Corsairs": { disc: [1484, 289], city: [1415, 295] },
  "New York Empire": { disc: [1506, 349], city: [1415, 295] },
  "Philadelphia Founders": { disc: [1462, 402], city: [1396, 318] },
  "Pittsburgh Gargoyles": { disc: [1268, 313] },
  "San Francisco Tremors": { disc: [85, 370] },
  "Seattle Squall": { disc: [118, 186], city: [222, 112] },
  "Tampa Bay Breakers": { disc: [1299, 682], city: [1345, 682] },
  "Tennessee Sound": { disc: [1120, 440] },
  "Washington Sentinels": { disc: [1328, 368], city: [1362, 348] },
};

/** A team's place in fractions of the picture, or undefined for a team the table has no place for. */
export function placeOf(name: string): Place | undefined {
  const p = Object.hasOwn(PLACES, name) ? PLACES[name] : undefined;
  if (p === undefined) return undefined;
  return p.city === undefined ? { disc: at(...p.disc) } : { disc: at(...p.disc), city: at(...p.city) };
}

/** Whether every one of these teams has a place. A league saved before the teams had these names has teams without one. */
export const placed = (teams: readonly Pick<TeamLabel, "name">[]): boolean => teams.every((t) => Object.hasOwn(PLACES, t.name));

/** The League Office: its whistle and rule book. The name goes to the right of the ring. */
export const OFFICE: { at: Point; glow: Box } = { at: at(104, 740), glow: [81 / 1600, 700 / 900, 0.062, 0.062] };

/** The table, with its pictures under `base` (a folder's address, with the slash at its end). */
export function table(base: string): Table {
  return {
    framing: { ratio: 16 / 9, start: [0.72, -0.1], lean: 0, over: 1.045, least: 1180, reach: 0.05, rest: 0.37 },
    plane: [0.2829, 0.192, 0.4568],
    lights: { day: `${base}table-day.jpg`, night: `${base}table-night.jpg` },
    maps: `${base}table-maps.png`,
    clouds: `${base}table-clouds.jpg`,
    beam: [0.3, 0.42, 0.62, 0.8],
    glows: { office: OFFICE.glow },
  };
}

/** The bytes of what comes first (both maps, the clouds and one photograph), for the bar that fills while the table opens. */
export const FIRST_BYTES = 3.66e6;
