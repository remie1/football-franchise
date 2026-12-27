/** Small sums the staging of a play leans on. Nothing here knows about football. */

/** One degree, in radians. */
export const DEG = Math.PI / 180;

export const clamp = (x: number, least: number, most: number): number => Math.min(most, Math.max(least, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** 0 to 1, starting and stopping softly; 0 before and 1 after. */
export const ease = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};
const ROUND = 2 * Math.PI;
/** The same angle, between -180 and 180 degrees. */
export const wrap = (a: number): number => (Math.abs(a) <= Math.PI ? a : a - ROUND * Math.round(a / ROUND));
export const fraction = (x: number): number => x - Math.floor(x);
/** The 0 to 1 a moment has in a window that opens at `from` and closes at `to`, softly at both ends. */
export const between = (t: number, from: number, to: number, soft = 0.3): number =>
  clamp((t - from) / soft, 0, 1) * clamp((to - t) / soft, 0, 1);

/**
 * A row of numbers smoothed over time by about `s` frames each way. `wide` numbers belong to one frame.
 */
export function blur(numbers: ArrayLike<number>, s: number, wide = 1): Float32Array {
  const row = numbers instanceof Float32Array ? numbers : Float32Array.from(numbers);
  const { length } = row;
  const reach = Math.ceil(s * 3);
  const weights = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-((i - reach) ** 2) / (2 * s * s)));
  const sum = weights.reduce((all, w) => all + w, 0);
  const out = new Float32Array(length);
  for (let j = -reach; j <= reach; j++) {
    const w = weights[j + reach]! / sum;
    const off = j * wide;
    // a frame that would look past an end of the row takes the one there
    const from = clamp(-off, 0, length);
    const to = clamp(length - off, from, length);
    for (let i = 0; i < from; i++) out[i]! += w * row[i % wide]!;
    for (let i = from; i < to; i++) out[i]! += w * row[i + off]!;
    for (let i = to; i < length; i++) out[i]! += w * row[length - wide + (i % wide)]!;
  }
  return out;
}

/** A number of his own for every man (0 to 9,972), always the same for the same name: how he stands, when he starts. */
export const ownNumber = (name: string): number => [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
