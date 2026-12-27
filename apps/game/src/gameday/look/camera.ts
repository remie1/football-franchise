/** The camera in the top row. It turns and zooms like a TV camera on a tripod, and never leaves its seat (ADR-108 D1). */
import { clamp, ease, lerp } from "../math.js";
import { FIELD } from "../staged.js";
import type { Mat3, Seat } from "./stadium.js";

/** Which way a camera looks (radians: round the field, up, leaning), and its lens in points of the photo. */
export interface Aim {
  yaw: number;
  pitch: number;
  roll: number;
  lens: number;
}
/** One frame's sums: from the photo and from the field to the picture, and back to the photo. */
export interface Shown {
  w: number;
  h: number;
  /** The lens, in pixels of the picture. */
  lens: number;
  fromPicture: Mat3;
  field: readonly number[];
  /** Where a place on the field is in the picture, in its pixels, and how far away. */
  spot(x: number, y: number, z?: number): [number, number, number];
  /** The place on the grass in the middle of the picture, so far down it (0 to 1). Above the skyline it means nothing. */
  grass(down: number): [number, number];
}

export function times(a: Mat3, b: Mat3): number[] {
  const out: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) out.push(a[r * 3]! * b[c]! + a[r * 3 + 1]! * b[3 + c]! + a[r * 3 + 2]! * b[6 + c]!);
  return out;
}
export function inverse(m: Mat3): number[] {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const [A, B, C] = [e * i - f * h, f * g - d * i, d * h - e * g];
  const t = 1 / (a * A + b * B + c * C);
  return [A * t, (c * h - b * i) * t, (b * f - c * e) * t, B * t, (a * i - c * g) * t, (c * d - a * f) * t, C * t, (b * g - a * h) * t, (a * e - b * d) * t];
}
const over = (m: Mat3): number[] => [m[0]!, m[3]!, m[6]!, m[1]!, m[4]!, m[7]!, m[2]!, m[5]!, m[8]!];
type Corner = readonly [number, number];
/** The unit square laid on four corners: top left, top right, bottom right, bottom left. */
export function square([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]: readonly [Corner, Corner, Corner, Corner]): number[] {
  const [ax, bx, sx] = [x1 - x2, x3 - x2, x0 - x1 + x2 - x3];
  const [ay, by, sy] = [y1 - y2, y3 - y2, y0 - y1 + y2 - y3];
  const d = ax * by - bx * ay;
  const [g, h] = [(sx * by - bx * sy) / d, (ax * sy - sx * ay) / d];
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
}
/** From one aim to another; `dip` opens the lens on the way, so that the picture does not rush. */
export const pan = (a: Aim, b: Aim, k: number, dip = 0): Aim => ({
  yaw: lerp(a.yaw, b.yaw, k), pitch: lerp(a.pitch, b.pitch, k), roll: lerp(a.roll, b.roll, k),
  lens: Math.exp(lerp(Math.log(a.lens), Math.log(b.lens), k) - dip * 4 * k * (1 - k)),
});

/** The closest the hand may go over the field, in yards across the picture; and the longest lens anywhere else, next to the seat's. */
const HAND = { yards: 4.5, beside: 8, over: 4, lens: 4.6 } as const;
/**
 * The longest lens the hand may have, looking the way `aim` does: close over the field and a few yards round it, and further
 * out only as close as the photo still has something to show.
 */
export function handLimit(camera: Camera, aim: Aim): number {
  const { seat } = camera;
  const photo = seat.lens * HAND.lens;
  const { far, beside } = meets(camera, aim);
  if (far === Infinity) return photo;
  const close = Math.max(photo, (seat.size[0] * far) / HAND.yards);
  return Math.exp(lerp(Math.log(close), Math.log(photo), off(beside)));
}
/** How far it is to where the middle of the picture meets the grass, and how far beside the field that is (yards); a look at the sky never meets it. */
function meets(camera: Camera, aim: Aim): { far: number; beside: number } {
  if (aim.pitch > -0.01) return { far: Infinity, beside: Infinity };
  const [a, b, c] = camera.seat.at;
  const [x, y] = camera.show(aim, 1, 1).grass(0.5);
  return { far: Math.hypot(x - a, y - b, c), beside: Math.hypot(x - clamp(x, 0, FIELD.long), y - clamp(y, 0, FIELD.wide)) };
}
/** 0 while it looks at the field or close beside it, 1 when it looks at something else. */
const off = (beside: number): number => ease((beside - HAND.beside) / HAND.over);

/** A lens this much longer than the seat's begins to leave the stands behind the field out of focus, and one this much longer does it fully. */
const BLURS = { from: 7, all: 12 } as const;
/** How far out of focus the stands are, 0 to 1, for a look at the field; `byHand` is how much of the look is the player's own, who may look at the stands themselves. */
export function blurs(camera: Camera, aim: Aim, w: number, h: number, byHand: number): number {
  const long = aim.lens / camera.seat.lens / Math.max(1, h / w);
  return ease((long - BLURS.from) / (BLURS.all - BLURS.from)) * (1 - byHand * off(meets(camera, aim).beside));
}

export class Camera {
  private readonly fromPhoto: number[];
  private readonly roll: number;

  constructor(readonly seat: Seat) {
    const { lens, middle, turned } = seat;
    this.fromPhoto = times(over(turned), inverse([lens, 0, middle[0], 0, lens, middle[1], 0, 0, 1]));
    this.roll = Math.atan2(turned[2]!, -turned[5]!);
  }

  /** Looks at a place on the field so that `yards` of it fit across the picture. */
  at(x: number, y: number, z: number, yards: number): Aim {
    const { at: [a, b, c], size, toPhoto } = this.seat;
    const [px, py, d] = [0, 4, 8].map((r) => toPhoto[r]! * x + toPhoto[r + 1]! * y + toPhoto[r + 2]! * z + toPhoto[r + 3]!) as [number, number, number];
    // at where the photo has it: straight from the seat it would be up to a yard beside the middle, too much for a close look
    return { ...this.toward(px / d, py / d, 1), roll: 0, lens: (size[0] * Math.hypot(x - a, y - b, z - c)) / yards };
  }
  /** Looks at a point of the photo so that `across` of its points fit across the picture. */
  toward(px: number, py: number, across: number): Aim {
    const { lens, middle, turned, size } = this.seat;
    const [x, y] = [(px - middle[0]) / lens, (py - middle[1]) / lens];
    const [dx, dy, dz] = [0, 1, 2].map((i) => turned[i]! * x + turned[3 + i]! * y + turned[6 + i]!) as [number, number, number];
    const far = Math.hypot(dx, dy, dz);
    return { yaw: Math.atan2(dy, dx), pitch: Math.asin(dz / far), roll: this.roll, lens: (size[0] * lens * Math.hypot(x, y, 1)) / across };
  }
  /** The same look, moved just enough that nothing outside the photo shows. */
  inside(aim: Aim, w: number, h: number): Aim {
    const out = { ...aim };
    const [W, H] = this.seat.size;
    for (let n = 0; n < 8; n++) {
      const q = this.show(out, w, h).fromPicture;
      const edge = ([[0, 0], [w, 0], [w, h], [0, h], [w / 2, 0], [w / 2, h]] as const).map(([x, y]) => {
        const d = q[6]! * x + q[7]! * y + q[8]!;
        return [(q[0]! * x + q[1]! * y + q[2]!) / d, (q[3]! * x + q[4]! * y + q[5]!) / d] as const;
      });
      const [xs, ys] = [edge.map((p) => p[0]), edge.map((p) => p[1])];
      const [left, right, top, low] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      const big = Math.max((right - left) / (W - 4), (low - top) / (H - 4));
      if (big > 1) {
        out.lens *= big * 1.002;
        continue;
      }
      const dx = left < 1 ? left - 1 : right > W - 1 ? right - W + 1 : 0;
      const dy = top < 1 ? top - 1 : low > H - 1 ? low - H + 1 : 0;
      if (dx === 0 && dy === 0) break;
      out.yaw += dx / this.seat.lens;
      out.pitch += dy / this.seat.lens;
    }
    return out;
  }
  show(aim: Aim, w: number, h: number): Shown {
    const [cy, sy, cp, sp] = [Math.cos(aim.yaw), Math.sin(aim.yaw), Math.cos(aim.pitch), Math.sin(aim.pitch)];
    const [c, s] = [Math.cos(aim.roll), Math.sin(aim.roll)];
    const right = [sy, -cy, 0];
    const up = [-cy * sp, -sy * sp, cp];
    const turned = [...right.map((a, i) => a * c + up[i]! * s), ...up.map((a, i) => -(a * c - right[i]! * s)), cy * cp, sy * cp, sp];
    const lens = (aim.lens * w) / this.seat.size[0];
    const photo = times(times([lens, 0, w / 2, 0, lens, h / 2, 0, 0, 1], turned), this.fromPhoto);
    const { toPhoto, toField } = this.seat;
    const field: number[] = [];
    for (let r = 0; r < 3; r++) for (let j = 0; j < 4; j++) field.push(photo[r * 3]! * toPhoto[j]! + photo[r * 3 + 1]! * toPhoto[4 + j]! + photo[r * 3 + 2]! * toPhoto[8 + j]!);
    const fromPicture = inverse(photo);
    return {
      w, h, lens, field, fromPicture,
      spot(x, y, z = 0) {
        const [a, b, d] = [0, 4, 8].map((r) => field[r]! * x + field[r + 1]! * y + field[r + 2]! * z + field[r + 3]!) as [number, number, number];
        return [a / d, b / d, d];
      },
      grass(down) {
        const seen = times(toField, fromPicture);
        const [x, y, d] = [0, 3, 6].map((r) => (seen[r]! * w) / 2 + seen[r + 1]! * h * down + seen[r + 2]!) as [number, number, number];
        return [x / d, y / d];
      },
    };
  }
}
