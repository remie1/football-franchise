/** How far the camera opens its iris: for no look from far off, over the stands or into the sun; all the way for a close one into the shade. */
import { describe, expect, it } from "vitest";
import { Camera } from "../src/gameday/look/camera.js";
import { SUN_MAP, irisFor, irisOf, sunAt, type SunMap } from "../src/gameday/look/iris.js";
import { SEAT } from "../src/gameday/look/stadium.js";
import { movesOf } from "../src/gameday/pose.js";
import { reelOf, viewAt } from "../src/gameday/reel.js";
import { skeletonsOf } from "../src/gameday/skeleton.js";
import { FIELD } from "../src/gameday/staged.js";
import { Squads } from "../src/gameday/units.js";
import { FILM, MOVEMENT, RIGS } from "./film.js";

/** A map of the sun: `lit` says for every patch whether the sun reaches it, from the far side on. */
function map(lit: (column: number, row: number) => number): SunMap {
  const { width, height } = SUN_MAP;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let j = 0; j < height; j++) for (let i = 0; i < width; i++) data[(j * width + i) * 4] = 255 * lit(i, j);
  return { width, height, data };
}
const SHADE = map(() => 0);
const SUN = map(() => 1);
/** The sun on the left half of the field as the map has it, and on its far half. */
const LEFT = map((i) => (i < SUN_MAP.width / 2 ? 1 : 0));
const FAR = map((_, j) => (j < SUN_MAP.height / 2 ? 1 : 0));
const FULL = 2 ** (1 / 2.2);

describe("how much of a place lies in the sun", () => {
  it("is read off the map, with the far side of the field first", () => {
    expect(sunAt(SHADE, 60, 26)).toBe(0);
    expect(sunAt(SUN, -40, 200)).toBe(1);
    expect([sunAt(LEFT, 10, 26), sunAt(LEFT, 110, 26)]).toEqual([1, 0]);
    expect([sunAt(FAR, 60, FIELD.wide - 5), sunAt(FAR, 60, 5)]).toEqual([1, 0]);
  });
});

describe("how far the iris opens", () => {
  it("is not at all for a wide picture, in the sun, or well beside the field", () => {
    for (const yards of [17, 19, 24, 60, 400]) expect(irisFor(SHADE, 60, 26, yards)).toBe(1);
    expect(irisFor(SUN, 60, 26, 6)).toBe(1);
    for (const [x, y] of [[-20, 26], [140, 26], [60, -9], [60, 70], [3890, -2680]] as const) expect(irisFor(SHADE, x, y, 6)).toBe(1);
  });

  it("is all the way for a close look into the shade", () => {
    for (const yards of [12, 8, 4.5]) expect(irisFor(SHADE, 60, 26, yards)).toBeCloseTo(FULL, 12);
    const half = irisFor(SHADE, 60, 26, 14.5);
    expect(half).toBeGreaterThan(1);
    expect(half).toBeLessThan(FULL);
  });

  it("changes without a jump over the edge of the shade, off the field, and as the camera comes closer", () => {
    for (const look of [(k: number) => irisFor(LEFT, 30 + k * 60, 26, 8), (k: number) => irisFor(SHADE, -k * 20, 26, 8), (k: number) => irisFor(SHADE, 60, 26, 24 - k * 18)]) {
      const row = Array.from({ length: 601 }, (_, i) => look(i / 600));
      for (let i = 1; i < row.length; i++) expect(Math.abs(row[i]! - row[i - 1]!)).toBeLessThan(0.02);
      expect(Math.abs(row.at(-1)! - row[0]!)).toBeGreaterThan(0.3);
    }
  });

});

describe("the iris for what the camera sees", () => {
  const camera = new Camera(SEAT);
  const sees = (aim: Parameters<Camera["show"]>[0], w = 1920, h = 1080) => camera.show(aim, w, h);

  it("stays shut over the stands and above the skyline, where the middle of the picture has no grass", () => {
    const sky = sees(camera.toward(2230, 300, 1500));
    const [x, y] = sky.grass(0.5);
    // what the sums give up there lies behind the camera
    expect(sky.spot(x, y, 0)[2]).toBeLessThan(0);
    expect(irisOf(SHADE, sky)).toBe(1);
    for (const [px, py, across] of [[2230, 600, 900], [700, 700, 600], [2230, 1130, 3950]] as const) expect(irisOf(SHADE, sees(camera.toward(px, py, across)))).toBe(1);
  });

  it("opens for a close look at the field on a wide screen and on a phone", () => {
    for (const [w, h] of [[1920, 1080], [1170, 540]] as const) expect(irisOf(SHADE, sees(camera.at(60, 26, 1, 8), w, h))).toBeCloseTo(FULL, 12);
    expect(irisOf(SHADE, sees(camera.at(60, 26, 1, 4.5), 390, 844))).toBeCloseTo(FULL, 12);
  });

  it("leaves the TV camera's picture exactly as it is, on every screen", () => {
    const squads = new Squads(FILM.men, FILM.plays);
    const skeletons = skeletonsOf(RIGS);
    const moves = movesOf(MOVEMENT);
    for (const n of [0, 2, 8, 13, 104, 146]) {
      const reel = reelOf(FILM.plays[n]!, squads, FILM.game.home.team, skeletons, moves, FILM.yours);
      for (const [w, h] of [[1920, 1080], [2560, 1440], [1440, 1080], [1000, 1000], [800, 1200], [390, 844]] as const) {
        const tall = Math.max(1, (h / w) * 1.1);
        for (let t = reel.from; t < reel.to; t += 0.25) {
          const { x, y, z, wide } = viewAt(reel, t);
          // as `Show` aims the TV camera
          const aim = camera.inside(camera.at(x, y, z, Math.max(wide / tall ** 0.75, Math.min(wide, 14))), w, h);
          expect(irisOf(SHADE, sees(aim, w, h)), `play ${n} at ${t}, ${w} by ${h}`).toBe(1);
        }
      }
    }
  }, 60_000);
});
