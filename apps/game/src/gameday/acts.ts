/**
 * What a real man did once, read for playing back: the movement file's rows turned into radians, a moment between two of
 * them, the ground he covered and how far he turned, and all of that the other way round (left and right changed over).
 * Uses `pose.js` only inside functions: `pose.js` calls this to make its moves.
 */
import { DEG, clamp, lerp, wrap } from "./math.js";
import { SIZE, mirror, type Movement, type Pose, type Take } from "./pose.js";

/** The same pose mixed into another, each joint the short way round. */
export const toward = (a: Pose, b: Pose, t: number): Pose => a.map((x, j) => x + wrap(b[j]! - x) * t);

/** One act, ready to be played. A row may lie between two; `other` plays it the other way round. */
export interface Played {
  length: number;
  marks: Readonly<Record<string, number>>;
  pose(row: number, other?: boolean): Pose;
  /** How far his hips have come since the first row, in meters of the usual body, to his right and ahead of the way he faced then. */
  way(row: number, other?: boolean): [number, number];
  /** How far he has turned to his left since the first row, in radians. */
  face(row: number, other?: boolean): number;
}

export function readAct(take: Take): Played {
  const rows: Pose[] = [];
  for (const tenths of take.poses) {
    const row = Float32Array.from(tenths, (v) => (v / 10) * DEG);
    // a row is never more than half a turn from the one before it, however the angle was written down
    const was = rows[rows.length - 1];
    if (was !== undefined) for (let j = 0; j < SIZE; j++) row[j] = was[j]! + wrap(row[j]! - was[j]!);
    rows.push(row);
  }
  const others = rows.map(mirror);
  const last = rows.length - 1;
  const at = (row: number): [number, number, number] => {
    const x = clamp(row, 0, last);
    const i = Math.min(last - 1, Math.floor(x));
    return [i, i + 1, x - i];
  };
  return {
    length: rows.length,
    marks: take.marks,
    pose(row, other = false) {
      const [i, j, k] = at(row);
      const from = other ? others : rows;
      return from[i]!.map((v, e) => v + (from[j]![e]! - v) * k);
    },
    way(row, other = false) {
      const [i, j, k] = at(row);
      const [a, b] = [take.way[i]!, take.way[j]!];
      return [(other ? -1 : 1) * lerp(a[0]!, b[0]!, k) * 0.001, lerp(a[1]!, b[1]!, k) * 0.001];
    },
    face(row, other = false) {
      const [i, j, k] = at(row);
      return (other ? -1 : 1) * lerp(take.face[i]!, take.face[j]!, k) * 0.1 * DEG;
    },
  };
}

export type Acts = Readonly<Record<keyof Movement["acts"], Played>>;
export const readActs = ({ acts }: Movement): Acts => ({
  stand: readAct(acts.stand), tackle: readAct(acts.tackle), hit: readAct(acts.hit), throw: readAct(acts.throw), catch: readAct(acts.catch), kick: readAct(acts.kick), punt: readAct(acts.punt),
});
