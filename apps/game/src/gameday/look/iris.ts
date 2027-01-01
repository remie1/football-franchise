/**
 * How far the camera opens its iris: a close look into the shade lets in more light, as a TV camera does there. Over the stands,
 * in the sun and from farther out, the picture is right as it is.
 */
import { clamp, lerp } from "../math.js";
import { FIELD } from "../staged.js";
import type { Shown } from "./camera.js";

/** How much more light a close look into the shade lets in than the whole field gets. */
const OPENS = 2;
/** Every place on the field counts for as many yards round it, when it is asked how much of it lies in the sun. */
const PATCH_OF_SUN = 4;
/** With so many yards across the picture the iris begins to open, and with so many it is all the way open. */
const LOOKS = { opens: 17, open: 12 } as const;
/** So many yards beside the field it is closed again. */
const BESIDE = 8;

/** How fine the map of the sun is that this reads. */
export const SUN_MAP = { width: Math.ceil(FIELD.long / PATCH_OF_SUN), height: Math.ceil(FIELD.wide / PATCH_OF_SUN) } as const;
/** Four numbers for every patch of the field, the first of them 255 in the sun; the far side comes first. */
export type SunMap = Pick<ImageData, "width" | "height" | "data">;

/** How much of the field round a place lies in the sun, 0 to 1. */
export function sunAt({ width, height, data }: SunMap, x: number, y: number): number {
  // between the middles of the two nearest patches
  const between = (along: number, count: number): [number, number, number] => {
    const p = clamp(along * count - 0.5, 0, count - 1);
    const i = Math.min(Math.floor(p), count - 2);
    return [i, i + 1, p - i];
  };
  const [l, r, u] = between(x / FIELD.long, width);
  const [t, b, v] = between(1 - y / FIELD.wide, height);
  const red = (i: number, j: number): number => data[(j * width + i) * 4]! / 255;
  return lerp(lerp(red(l, t), red(r, t), u), lerp(red(l, b), red(r, b), u), v);
}
/** How bright the picture is taken, 1 as it is: a look at a place of the field with so many yards across. */
export function irisFor(map: SunMap, x: number, y: number, yards: number): number {
  const beside = Math.max(-x, x - FIELD.long, -y, y - FIELD.wide, 0);
  const close = clamp((LOOKS.opens - yards) / (LOOKS.opens - LOOKS.open), 0, 1);
  return (1 + (OPENS - 1) * (1 - sunAt(map, x, y)) * (1 - clamp(beside / BESIDE, 0, 1)) * close) ** (1 / 2.2);
}

/** How far the camera opens its iris for what is in the middle of its picture. */
export function irisOf(map: SunMap, shown: Shown): number {
  const [x, y] = shown.grass(0.5);
  const away = shown.spot(x, y, 0)[2];
  // above the skyline no grass is under the middle of the picture: what the sums give lies behind the camera
  if (away <= 0) return 1;
  // a picture held upright is narrow: its long side says how close the look is
  return irisFor(map, x, y, ((shown.w * away) / shown.lens) * Math.max(1, shown.h / shown.w));
}
