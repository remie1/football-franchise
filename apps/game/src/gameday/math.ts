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
/** The same angle, between -180 and 180 degrees. */
export const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
export const fraction = (x: number): number => x - Math.floor(x);
/** The 0 to 1 a moment has in a window that opens at `from` and closes at `to`, softly at both ends. */
export const between = (t: number, from: number, to: number, soft = 0.3): number =>
  clamp((t - from) / soft, 0, 1) * clamp((to - t) / soft, 0, 1);

/**
 * A row of numbers smoothed over time by about `s` frames each way. `wide` numbers belong to one frame.
 */
export function blur(row: ArrayLike<number>, s: number, wide = 1): Float32Array {
  const reach = Math.ceil(s * 3);
  const weights: number[] = [];
  let sum = 0;
  for (let i = -reach; i <= reach; i++) {
    const w = Math.exp(-(i * i) / (2 * s * s));
    weights.push(w);
    sum += w;
  }
  const frames = row.length / wide;
  const out = new Float32Array(row.length);
  for (let i = 0; i < frames; i++) {
    for (let j = -reach; j <= reach; j++) {
      const from = clamp(i + j, 0, frames - 1) * wide;
      const w = weights[j + reach]! / sum;
      for (let e = 0; e < wide; e++) out[i * wide + e]! += w * row[from + e]!;
    }
  }
  return out;
}

/** A number of his own for every man (0 to 9,972), always the same for the same name: how he stands, when he starts. */
export const ownNumber = (name: string): number => [...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
