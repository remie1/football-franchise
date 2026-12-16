/**
 * ADR-089 step 6: M5-P, THE PAIRED NOISE RULE FOR `s6.mirror` (AM-14, ADR-089 Appendix K, K.10).
 *
 *  - (a) the statistic on a small fixture against a hand computation, and the pooling;
 *  - (b) a null (two runs built to have d = 0) passes;
 *  - (c) a shift on one cell above the stated size fails that cell and the clause, the other cells
 *    stay within, and a shift under one SE passes;
 *  - (d) unequal game counts refuse;
 *  - (e) each edge case: a set with no denominator or fewer than 2 games is left out of the pool, an
 *    exact set (SE 0), a cell read on its exact sets alone, a cell not read at all;
 *  - (f) the cut is Sidak's for six cells at 5%, to three decimals.
 *
 * The grade's own reading of the rule (O10 beside it, a fixture where O10 fails and M5-P passes) is in
 * `pocketStep6Grade.test.ts`; the filed entry is tested in `adr089Amendments.test.ts`.
 */
import { describe, expect, it } from "vitest";
import { emptyM5Game, m5Paired, M5_S6_ROWS, M5P_CUT, M5P_ROWS, type M5Game, type M5Run } from "../src/pocket/m5Mirror.js";

/** One game with the three step-6 rows' counts. */
const game = (escapes: number, sacked: number, shed = 0, left = 0, right = 0): M5Game => ({ ...emptyM5Game(), escapes, s6: { catchesSacked: sacked, catchesShed: shed, directions: { LEFT: left, RIGHT: right } } });

const run = (set: number, mirrored: boolean, games: readonly M5Game[], league = "flat"): M5Run => ({ league, set, mirrored, games });

/** The rows of a pair of runs on one seed set. */
const pair = (set: number, u: readonly M5Game[], m: readonly M5Game[], league = "flat"): M5Run[] => [run(set, false, u, league), run(set, true, m, league)];

/** Deterministic spread of integers (a small LCG), so a fixture has noise without a PRNG import. */
function lcg(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** `n` games of 1,000 escapes with a sacked count near 5%, a shed count near 9% and a direction near half. */
function noisyGames(n: number, seed: number): M5Game[] {
  const r = lcg(seed);
  return Array.from({ length: n }, () => game(1000, Math.round(40 + 20 * r()), Math.round(80 + 30 * r()), Math.round(40 + 40 * r()), Math.round(40 + 40 * r())));
}

/** The same games in the other run: reversed in order, each with its sides turned round (a null: every ratio of sums is equal). */
const reversedMirror = (games: readonly M5Game[]): M5Game[] =>
  [...games].reverse().map((g) => ({ ...g, s6: { catchesSacked: g.s6!.catchesSacked, catchesShed: g.s6!.catchesShed, directions: { LEFT: g.s6!.directions["RIGHT"] ?? 0, RIGHT: g.s6!.directions["LEFT"] ?? 0 } } }));

/** `g` with `delta` x its escapes added to its sacked count (a shift of the sacked rate by `delta`). */
const shiftSacked = (games: readonly M5Game[], delta: number): M5Game[] => games.map((g) => ({ ...g, s6: { ...g.s6!, catchesSacked: g.s6!.catchesSacked + delta * g.escapes } }));

describe("M5-P's statistic (AM-14): paired by game, game-clustered, pooled by inverse variance", () => {
  // A hand fixture, the sacked row on one set, three games a run:
  //   H0   escapes 10, 10, 20; sacked 1, 2, 3: r_u = 6/40 = 0.15, b_u = 40/3, e_u = (-0.5, 0.5, 0) / b_u
  //   H0M  escapes 10, 10, 20; sacked 2, 2, 5: r_m = 9/40 = 0.225, b_m = 40/3,
  //        e_m = (-0.25, -0.25, 0.5) / b_m
  //   d = 0.075; e_m - e_u = (0.25, -0.75, 0.5) / b = (0.01875, -0.05625, 0.0375)
  //   sum of squares = 0.000351563 + 0.003164063 + 0.001406250 = 0.004921875 = 0.0049218750
  //   SE = sqrt(0.004921875 / (3 x 2)) = 0.0286410..., z = 0.075 / SE = 2.6187...
  const u = [game(10, 1), game(10, 2), game(20, 3)];
  const m = [game(10, 2), game(10, 2), game(20, 5)];
  const SE_HAND = Math.sqrt(0.004921875 / 6);

  it("(a) one set: d, the paired SE and z are the hand computation", () => {
    const cell = m5Paired("flat", pair(1, u, m)).cells.escape_caught_sacked_rate;
    const s = cell.sets[0]!;
    expect(s.games).toBe(3);
    expect(s.unmirrored).toBeCloseTo(0.15, 12);
    expect(s.mirrored).toBeCloseTo(0.225, 12);
    expect(s.difference).toBeCloseTo(0.075, 12);
    expect(s.se).toBeCloseTo(SE_HAND, 12);
    expect(s.se).toBeCloseTo(0.028641, 6);
    expect(s.z).toBeCloseTo(0.075 / SE_HAND, 10);
    expect(s.status).toBe("pooled");
    // One set pooled alone is that set.
    expect(cell.pooled).toEqual({ sets: [1], difference: s.difference, se: s.se, z: s.z });
    // z is 2.6187: just under 2.631, so this cell is within noise at the cut.
    expect(cell.pooled!.z).toBeGreaterThan(2.61);
    expect(cell.pooled!.z).toBeLessThan(M5P_CUT);
    expect(cell.withinNoise).toBe(true);
  });

  it("(a) the same two sets pool to the same d, an SE 1/sqrt(2) as large and z sqrt(2) as large; unequal sets weight by 1/SE^2", () => {
    const same = m5Paired("flat", [...pair(1, u, m), ...pair(2, u, m)]).cells.escape_caught_sacked_rate;
    expect(same.pooled!.difference).toBeCloseTo(0.075, 12);
    expect(same.pooled!.se).toBeCloseTo(SE_HAND / Math.SQRT2, 12);
    expect(same.pooled!.z).toBeCloseTo((0.075 / SE_HAND) * Math.SQRT2, 10);
    expect(same.withinNoise).toBe(false);
    // Set 2 with a different difference and SE: w_s = 1 / SE_s^2, d = sum(w d) / sum(w),
    // SE = 1 / sqrt(sum w).
    const u2 = [game(10, 1), game(10, 3), game(10, 2), game(10, 2)];
    const m2 = [game(10, 1), game(10, 4), game(10, 2), game(10, 2)];
    const cell = m5Paired("flat", [...pair(1, u, m), ...pair(2, u2, m2)]).cells.escape_caught_sacked_rate;
    const [a, b] = cell.sets;
    const wa = 1 / (a!.se! * a!.se!);
    const wb = 1 / (b!.se! * b!.se!);
    const d = (wa * a!.difference + wb * b!.difference) / (wa + wb);
    expect(cell.pooled!.sets).toEqual([1, 2]);
    expect(cell.pooled!.difference).toBeCloseTo(d, 12);
    expect(cell.pooled!.se).toBeCloseTo(1 / Math.sqrt(wa + wb), 12);
    expect(cell.pooled!.z).toBeCloseTo(d * Math.sqrt(wa + wb), 10);
    // Set 2 by hand: r_u = 8/40 = 0.2, r_m = 9/40 = 0.225, d = 0.025.
    expect(b!.difference).toBeCloseTo(0.025, 12);
  });

  it("(a) the direction row reads LEFT of the unmirrored run and RIGHT of the mirrored one, over that run's sided escapes", () => {
    // H0 LEFT 6 of 10 sided; H0M RIGHT 3 of 10: shares 0.6 and 0.3 over two games each.
    const du = [game(10, 0, 0, 3, 2), game(10, 0, 0, 3, 2)];
    const dm = [game(10, 0, 0, 2, 2), game(10, 0, 0, 1, 3)];
    const s = m5Paired("flat", pair(1, du, dm)).cells.escape_direction_share.sets[0]!;
    expect(s.unmirrored).toBeCloseTo(0.6, 12);
    expect(s.mirrored).toBeCloseTo(5 / 8, 12);
    expect(s.difference).toBeCloseTo(5 / 8 - 0.6, 12);
  });

  it("it is the three rows of M5_S6_ROWS, each a cell, on the league asked for", () => {
    expect([...M5P_ROWS]).toEqual(Object.keys(M5_S6_ROWS));
    const r = m5Paired("gen", pair(1, u, m, "gen"));
    expect(Object.keys(r.cells)).toEqual([...M5P_ROWS]);
    expect(r.league).toBe("gen");
    expect(r.cut).toBe(M5P_CUT);
    expect(() => m5Paired("gen", pair(1, u, m, "flat"))).toThrow(/^m5Paired: no runs for gen$/);
    expect(() => m5Paired("flat", [run(1, false, u)])).toThrow(/^m5Paired: no mirrored run for flat set 1$/);
  });
});

describe("(b) a null passes and (c) a shift fails the one cell", () => {
  const u1 = noisyGames(60, 11);
  const u2 = noisyGames(60, 22);
  const nullRuns = (): M5Run[] => [...pair(1, u1, reversedMirror(u1)), ...pair(2, u2, reversedMirror(u2))];

  it("(b) two runs with every ratio equal (d = 0 on every cell): every cell reads z 0, the clause passes", () => {
    const r = m5Paired("flat", nullRuns());
    expect(r.withinNoiseOnEveryCell).toBe(true);
    expect(r.unread).toEqual([]);
    for (const row of M5P_ROWS) {
      const c = r.cells[row];
      expect(c.read, row).toBe(true);
      expect(Math.abs(c.pooled!.difference), row).toBeLessThan(1e-12);
      expect(Math.abs(c.pooled!.z), row).toBeLessThan(1e-6);
      expect(c.withinNoise, row).toBe(true);
    }
  });

  it("(c) a shift of the sacked rate at 4 pooled SEs (above the 80%-power size, 3.47 SE) fails that cell and the clause; the other five cells stay within; 1 SE passes", () => {
    const base = m5Paired("flat", nullRuns()).cells.escape_caught_sacked_rate;
    // The pooled SE of the null's shifted cell does not depend on the shift (a constant per escape
    // moves no residual).
    const withShift = (delta: number): ReturnType<typeof m5Paired> =>
      m5Paired("flat", [...pair(1, u1, shiftSacked(reversedMirror(u1), delta)), ...pair(2, u2, shiftSacked(reversedMirror(u2), delta))]);
    const se = base.pooled!.se;
    expect(se).toBeGreaterThan(0);
    const shifted = withShift(4 * se);
    expect(shifted.cells.escape_caught_sacked_rate.pooled!.difference).toBeCloseTo(4 * se, 10);
    expect(shifted.cells.escape_caught_sacked_rate.pooled!.z).toBeGreaterThan(3.9);
    expect(shifted.cells.escape_caught_sacked_rate.withinNoise).toBe(false);
    expect(shifted.cells.escape_caught_shed_rate.withinNoise).toBe(true);
    expect(shifted.cells.escape_direction_share.withinNoise).toBe(true);
    expect(shifted.withinNoiseOnEveryCell).toBe(false);
    // A shift just above and just below the cut.
    expect(withShift(2.7 * se).cells.escape_caught_sacked_rate.withinNoise).toBe(false);
    expect(withShift(2.5 * se).cells.escape_caught_sacked_rate.withinNoise).toBe(true);
    const small = withShift(1 * se);
    expect(small.cells.escape_caught_sacked_rate.withinNoise).toBe(true);
    expect(small.withinNoiseOnEveryCell).toBe(true);
    // A shift the other way fails the same way: the test is two-sided.
    expect(withShift(-4 * se).cells.escape_caught_sacked_rate.withinNoise).toBe(false);
  });

  it("the cut is an argument: the same cell reads within noise under a wider cut", () => {
    const [a, b] = [shiftSacked(reversedMirror(u1), 0.01), shiftSacked(reversedMirror(u2), 0.01)];
    const runs = [...pair(1, u1, a), ...pair(2, u2, b)];
    const z = m5Paired("flat", runs).cells.escape_caught_sacked_rate.pooled!.z;
    expect(m5Paired("flat", runs, Math.abs(z) + 0.01).cells.escape_caught_sacked_rate.withinNoise).toBe(true);
    expect(m5Paired("flat", runs, Math.abs(z) - 0.01).cells.escape_caught_sacked_rate.withinNoise).toBe(false);
  });
});

describe("(d) the pairing is by game: unequal game counts refuse", () => {
  it("refuses a set whose two runs play different numbers of games, naming the league, the set and the counts", () => {
    const u = noisyGames(10, 1);
    expect(() => m5Paired("flat", pair(1, u, u.slice(0, 9)))).toThrow(/^m5Paired: flat set 1 plays 10 unmirrored and 9 mirrored games; the pairing needs the same games in the same order$/);
    // One bad set among good ones refuses the league.
    expect(() => m5Paired("flat", [...pair(1, u, reversedMirror(u)), ...pair(2, u, [...u, u[0]!])])).toThrow(/flat set 2 plays 10 unmirrored and 11 mirrored games/);
  });
});

describe("(e) the edge cases", () => {
  const u = noisyGames(30, 5);
  const m = reversedMirror(shiftSacked(u, 0.002));
  const good = (set: number): M5Run[] => pair(set, u, m);

  it("a set where either run has a zero total denominator in the cell is left out of the pool, with its reason, and the other set is read alone", () => {
    // Set 2's unmirrored escapes are all 0: no denominator in any row's unmirrored run; the direction
    // row has no sided escapes either.
    const none = Array.from({ length: 30 }, () => game(0, 0));
    const r = m5Paired("flat", [...good(1), ...pair(2, none, m)]);
    const cell = r.cells.escape_caught_sacked_rate;
    expect(cell.sets.map((s) => s.status)).toEqual(["pooled", "left out"]);
    expect(cell.sets[1]!.why).toBe("no denominator in the unmirrored run");
    expect(cell.sets[1]!.se).toBeNull();
    expect(cell.sets[1]!.z).toBeNull();
    expect(cell.pooled!.sets).toEqual([1]);
    expect(cell.pooled!.z).toBeCloseTo(cell.sets[0]!.z!, 12);
    // The mirrored run's is named the same way.
    const r2 = m5Paired("flat", [...good(1), ...pair(2, u, none)]);
    expect(r2.cells.escape_caught_sacked_rate.sets[1]!.why).toBe("no denominator in the mirrored run");
    // The direction row's denominator is its own: sided escapes. A set with escapes but no side is
    // left out of that cell alone.
    const unsided = u.map((g) => ({ ...g, s6: { ...g.s6!, directions: {} } }));
    const r3 = m5Paired("flat", [...good(1), ...pair(2, unsided, reversedMirror(unsided))]);
    expect(r3.cells.escape_direction_share.sets[1]!.status).toBe("left out");
    expect(r3.cells.escape_caught_sacked_rate.sets[1]!.status).toBe("pooled");
  });

  it("a set with fewer than 2 games is left out of the pool", () => {
    const r = m5Paired("flat", [...good(1), ...pair(2, u.slice(0, 1), m.slice(0, 1))]);
    const cell = r.cells.escape_caught_sacked_rate;
    expect(cell.sets[1]!).toMatchObject({ games: 1, status: "left out", why: "fewer than 2 games", se: null, z: null });
    expect(cell.pooled!.sets).toEqual([1]);
    expect(cell.withinNoise).toBe(true);
  });

  it("a set with SE 0 is exact: within noise iff its difference is 0, and it is left out of the pool", () => {
    // Identical runs: every residual equal, d = 0, SE = 0.
    const exactZero = m5Paired("flat", [...good(1), ...pair(2, u, u)]);
    const c0 = exactZero.cells.escape_caught_sacked_rate;
    expect(c0.sets[1]!).toMatchObject({ status: "exact", se: 0, z: null, difference: 0 });
    expect(c0.pooled!.sets).toEqual([1]);
    expect(c0.withinNoise).toBe(true);
    // Constant games, 2 of 8 against 4 of 8 (every residual exactly 0): d is 0.25 and SE is 0. The
    // pool is within noise, the exact set is not, so the cell is outside.
    const twos = Array.from({ length: 30 }, () => game(8, 2));
    const fours = Array.from({ length: 30 }, () => game(8, 4));
    const exactShift = m5Paired("flat", [...good(1), ...pair(2, twos, fours)]);
    const c1 = exactShift.cells.escape_caught_sacked_rate;
    expect(c1.sets[1]!.status).toBe("exact");
    expect(c1.sets[1]!.se).toBe(0);
    expect(c1.sets[1]!.difference).toBe(0.25);
    expect(c1.pooled!.sets).toEqual([1]);
    expect(Math.abs(c1.pooled!.z)).toBeLessThan(M5P_CUT);
    expect(c1.withinNoise).toBe(false);
    expect(exactShift.withinNoiseOnEveryCell).toBe(false);
  });

  it("exactness is read to 1e-12, not SE === 0: two runs at one ratio that is not a binary fraction are exact", () => {
    // 7 of 10 on every game of the unmirrored run, 63 of 90 on every game of the mirrored run: the
    // ratio is 0.7 in exact arithmetic, SE_s is 0, and floating point leaves residuals near 1e-16.
    const ten = Array.from({ length: 30 }, () => game(10, 7));
    const ninety = Array.from({ length: 30 }, () => game(90, 63));
    const r = m5Paired("flat", [...good(1), ...pair(2, ten, ninety)]);
    const c = r.cells.escape_caught_sacked_rate;
    expect(c.sets[1]!.status).toBe("exact");
    expect(c.pooled!.sets).toEqual([1]);
    expect(c.withinNoise).toBe(true);
    // The same exact set beside a pooled set that is outside noise: the exact set does not drown it.
    const far = m5Paired("flat", [...pair(1, noisyGames(30, 3), shiftSacked(noisyGames(30, 4), 0.05)), ...pair(2, ten, ninety)]);
    expect(far.cells.escape_caught_sacked_rate.sets[1]!.status).toBe("exact");
    expect(far.cells.escape_caught_sacked_rate.withinNoise).toBe(false);
  });

  it("a set is exact only when every paired residual agrees to 1e-12: its largest gap is 3.8e-12 and its SE 2.0e-13, with an escape-free game first and last", () => {
    // Integer counts, two kinds of game between two escape-free ones (which pair (0, 0) with (0, 0)
    // and agree exactly). The SE is under 1e-12 yet the largest paired gap is over it, so the set is
    // pooled, and a rule that read the gap from the first game or the last alone, or exactness from
    // the SE, would call it exact.
    const times = (k: number, g: M5Game): M5Game[] => Array.from({ length: k }, () => g);
    const u = [game(0, 0), ...times(135, game(38, 21)), ...times(161, game(31, 17)), game(0, 0)];
    const m = [game(0, 0), ...times(135, game(38, 32)), ...times(161, game(37, 31)), game(0, 0)];
    const s = m5Paired("flat", pair(1, u, m)).cells.escape_caught_sacked_rate.sets[0]!;
    expect(s.status).toBe("pooled");
    expect(s.se!).toBeLessThan(1e-12);
    expect(s.se!).toBeGreaterThan(0);
  });

  it("a cell with two exact sets is within noise only when every exact set has a difference of 0", () => {
    const times = (k: number, g: M5Game): M5Game[] => Array.from({ length: k }, () => g);
    const c = m5Paired("flat", [...pair(1, times(30, game(10, 7)), times(30, game(10, 7))), ...pair(2, times(30, game(10, 7)), times(30, game(10, 8)))]).cells.escape_caught_sacked_rate;
    expect(c.sets.map((x) => x.status)).toEqual(["exact", "exact"]);
    expect(c.sets.map((x) => x.difference === 0)).toEqual([true, false]);
    expect(c.withinNoise).toBe(false);
  });

  it("an exact set's difference counts as 0 when it is at most 1e-12 in size (fractional counts, which integer counts cannot reach)", () => {
    const times = (k: number, g: M5Game): M5Game[] => Array.from({ length: k }, () => g);
    const c = m5Paired("flat", pair(1, times(30, game(10, 7)), times(30, game(10, 7 + 5e-12)))).cells.escape_caught_sacked_rate;
    expect(c.sets[0]!.status).toBe("exact");
    expect(Math.abs(c.sets[0]!.difference)).toBeGreaterThan(0);
    expect(c.sets[0]!.why).toBe("SE 0 (residuals agree to 1e-12): exact, within noise iff the difference is 0");
    expect(c.withinNoise).toBe(true);
  });

  it("a cell with no set in the pool is read on its exact sets alone", () => {
    const same = m5Paired("flat", pair(1, u, u));
    expect(same.cells.escape_caught_sacked_rate.pooled).toBeNull();
    expect(same.cells.escape_caught_sacked_rate.read).toBe(true);
    expect(same.cells.escape_caught_sacked_rate.withinNoise).toBe(true);
    expect(same.withinNoiseOnEveryCell).toBe(true);
    const shifted = m5Paired("flat", pair(1, Array.from({ length: 30 }, () => game(8, 2)), Array.from({ length: 30 }, () => game(8, 4))));
    expect(shifted.cells.escape_caught_sacked_rate.pooled).toBeNull();
    expect(shifted.cells.escape_caught_sacked_rate.read).toBe(true);
    expect(shifted.cells.escape_caught_sacked_rate.withinNoise).toBe(false);
    // Another exact set, one with a pooled set: a pooled set in another cell does not read this one.
    expect(shifted.cells.escape_caught_shed_rate.withinNoise).toBe(true);
  });

  it("a cell with no set in the pool and no exact set is not read: read false, within noise null, listed as unread, and the league does not pass", () => {
    const none = Array.from({ length: 30 }, () => game(0, 0));
    const r = m5Paired("flat", pair(1, none, none));
    for (const row of M5P_ROWS) {
      expect(r.cells[row].read, row).toBe(false);
      expect(r.cells[row].withinNoise, row).toBeNull();
      expect(r.cells[row].pooled, row).toBeNull();
    }
    expect(r.unread).toEqual(M5P_ROWS.map((row) => `flat ${row}`));
    expect(r.withinNoiseOnEveryCell).toBe(false);
    // One unread cell among six: only it is listed.
    const sided = noisyGames(30, 9).map((g, i) => (i === 0 ? g : { ...g, s6: { ...g.s6!, directions: {} } }));
    const one = m5Paired("flat", pair(1, sided, reversedMirror(sided)));
    expect(one.unread).toEqual([]);
    const noSide = sided.map((g) => ({ ...g, s6: { ...g.s6!, directions: {} } }));
    expect(m5Paired("flat", pair(1, noSide, reversedMirror(noSide))).unread).toEqual(["flat escape_direction_share"]);
  });
});

describe("(f) the cut is Sidak's for six cells at 5% for the clause", () => {
  // erf by its Maclaurin series (exact to 1e-15 for |x| < 5), the normal's cdf from it, the
  // quantile by bisection.
  const erf = (x: number): number => {
    let term = x;
    let sum = x;
    for (let n = 1; n < 80; n += 1) {
      term *= (-x * x) / n;
      sum += term / (2 * n + 1);
    }
    return (2 / Math.sqrt(Math.PI)) * sum;
  };
  const cdf = (x: number): number => 0.5 * (1 + erf(x / Math.SQRT2));
  const quantile = (p: number): number => {
    let lo = 0;
    let hi = 6;
    for (let i = 0; i < 100; i += 1) {
      const mid = (lo + hi) / 2;
      if (cdf(mid) < p) lo = mid;
      else hi = mid;
    }
    return lo;
  };

  it("two-sided level 1 - 0.95^(1/6) = 0.0085 per cell is |z| 2.631 to three decimals", () => {
    const level = 1 - Math.pow(0.95, 1 / 6);
    expect(level).toBeCloseTo(0.0085, 4);
    expect(quantile(1 - level / 2)).toBeCloseTo(2.631, 3);
    expect(M5P_CUT).toBeCloseTo(quantile(1 - level / 2), 3);
    expect(M5P_CUT).toBe(2.631);
    // Six cells at that level hold the clause's false-alarm rate at 5%.
    expect(1 - Math.pow(1 - level, 6)).toBeCloseTo(0.05, 12);
  });
});
