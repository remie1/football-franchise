/** One moment drawn by `Look` on the make-believe card. A test that uses it mocks `paint.js`: there is no canvas to paint on. */
import { vi } from "vitest";
import { SIZE } from "../src/gameday/pose.js";
import { Look, type Pictures, type Scene, type Skin } from "../src/gameday/look/look.js";
import { STRIPES } from "../src/gameday/look/kit.js";
import type { Rig } from "../src/gameday/skeleton.js";
import { card, type Told } from "./card.js";
import { RIGS } from "./film.js";

const picture = { width: 64, height: 64 } as ImageBitmap;
const skin = (rig: Rig): Skin => ({ body: { ...rig, points: 0, triangles: 0, data: "" }, shape: picture, look: picture, wear: picture });
const PICTURES = {
  photo: picture, sun: picture, crowd: picture, front: picture, turf: picture, turfHeight: picture, above: picture,
  bodies: { lean: skin(RIGS.lean), big: skin(RIGS.big), official: skin(RIGS.official) },
} as unknown as Pictures;

/** What the card is told for one moment with one man in it; `ball` for one with the ball. */
export function drawn(ball: boolean): Told[] {
  vi.stubGlobal("ImageData", class {});
  // the canvas the picture of the sun is read from: all of it in the shade
  const pen = { drawImage: () => {}, getImageData: (_x: number, _y: number, width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }) };
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => pen }) });
  const { gl, told } = card();
  const look = new Look({ getContext: () => gl, width: 1600, height: 900 } as unknown as HTMLCanvasElement, PICTURES);
  const scene: Scene = {
    men: [{ x: 60, y: 26, turn: 0, lift: 0, speed: 0, pose: new Float32Array(SIZE), body: "lean", size: 1.9, wears: { kit: STRIPES, number: 12, girth: 0, skin: 0, sleeves: 0, darkGloves: false, darkShoes: false } }],
    ball: ball ? { at: [60, 26, 1], dir: [1, 0, 0], spin: 0 } : undefined,
    roar: 0, blurs: 0, lines: { scrimmage: 60, first: 70, shows: 1 }, call: { drawn: 0, shows: 0 },
  };
  told.length = 0;
  look.draw(scene, look.camera.at(60, 26, 0, 12), 1);
  vi.unstubAllGlobals();
  return told;
}
