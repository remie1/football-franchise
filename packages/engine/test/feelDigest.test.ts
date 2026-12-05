/**
 * ADR-089 step 7, plan §3.2 ("The restatements", "The digest form"): the engine's side of the tie
 * between its step-7 functions and calibration's restatements (`calibration/src/pocket/s7Restated.ts`,
 * asserted there by `calibration/test/pocketS7Parity.test.ts`). Each grid's text is digested here
 * from the engine's own functions and pinned as a literal beside its line count, so a drift on
 * either side fails that side's test.
 *
 * The digest form (CHOSEN, plan §3.2): FNV-1a over the text's UTF-16 code units, printed `fnv1a:`
 * and eight hex digits, as `calibration/src/pocket/golden.ts:150-157` computes it (this package's
 * own copy: an engine test cannot import calibration). The text is one line a point, each ended by
 * a newline: the point's inputs in the plan's order, then its outputs, whole numbers in base ten and
 * band and option names as written, joined by commas; the points run in that order, the last input
 * fastest.
 * The text is fed to the hash in chunks, never held whole.
 *
 * The look margin and band (plan §2.1, AM-4): inputs his awareness 0 to 99, the pocketAwareness
 * trait `off` then `on`, the from-class FRONT, SIDE, BEHIND, his remaining time r10 0 to 120 in
 * whole tenths, and the face 1 to 100; outputs the margin and the band; the target 50 for every
 * point (the plan's test target; one value, so it is not written on the lines, CHOSEN), the other
 * dials as filed. 100 x 2 x 3 x 121 x 100 = 7,260,000 lines.
 *
 * His guess's E (plan §2.12, AM-21 `guess` and `missSizes`): inputs his pocketFeel 0 to 99 and the
 * face of the `:feel` die 1 to 100; output E, his miss in percent (`sim/feel.ts`'s `missAt`, the one
 * written expression), at the filed miss sizes (0.33 at 30, 0.25 at 50, 0.10 at 70; one curve, so it is
 * not written on the lines, CHOSEN). 100 x 100 = 10,000 lines.
 *
 * The hemmed-in ranking (plan §2.14, AM-21 `hemmed`): inputs what he feels, OUTSIDE then INSIDE, and
 * his decisionMaking, pocketFeel and discipline, each 0 to 99; outputs the three options in rank order
 * (`sim/hemmed.ts`'s `hemmedRanking` at the filed appeals, ties in the declared order), of which the
 * `:hemmed` band takes the first, second or third. 2 x 100 x 100 x 100 = 2,000,000 lines.
 */
import { describe, expect, it } from "vitest";
import { setAttr } from "@ff/contracts";
import type { PlayerState } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { FEEL_FACES, missAt } from "../src/sim/feel.js";
import { hemmedRanking } from "../src/sim/hemmed.js";
import { lookBand, lookMarginAt } from "../src/sim/sight.js";
import type { LookFrom } from "../src/sim/sight.js";
import { TUNABLES } from "../src/tunables.js";
import type { LooksRegistration } from "../src/tunables.js";
import { buildScenario } from "./fixtures.js";
import { FEEL_CURVE, HEMMED_FILED, LOOKS_FILED } from "./step7Fixtures.js";

/** FNV-1a over UTF-16 code units, fed in chunks: `feed` each chunk in order, then `digest`. */
class Fnv1a {
  private h = 0x811c9dc5;
  private chars = 0;
  feed(text: string): void {
    let h = this.h;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    this.h = h;
    this.chars += text.length;
  }
  get length(): number {
    return this.chars;
  }
  digest(): string {
    return `fnv1a:${(this.h >>> 0).toString(16).padStart(8, "0")}`;
  }
}
const fnv1a = (text: string): string => {
  const f = new Fnv1a();
  f.feed(text);
  return f.digest();
};

/** The plan's test target for the look grid. */
const GRID_TARGET = 50;
const GRID_DIALS: LooksRegistration = { ...LOOKS_FILED, target: GRID_TARGET };
const FROMS: readonly LookFrom[] = ["FRONT", "SIDE", "BEHIND"];

/** The look grid's text, one block of 100 faces at a time, each block handed to `chunk`; returns the line count. */
function lookGrid(chunk: (text: string) => void): number {
  let lines = 0;
  for (let awareness = 0; awareness <= 99; awareness++) {
    for (const trait of [false, true]) {
      for (const from of FROMS) {
        for (let r10 = 0; r10 <= 120; r10++) {
          const head = `${awareness},${trait ? "on" : "off"},${from},${r10},`;
          let block = "";
          for (let face = 1; face <= 100; face++) {
            const margin = lookMarginAt(GRID_DIALS, { awareness, trait, from, r10, face });
            block += `${head}${face},${margin},${lookBand(margin, r10)}\n`;
            lines += 1;
          }
          chunk(block);
        }
      }
    }
  }
  return lines;
}

/**
 * Pinned: the look grid's digest and line count (MEASURED by this test at its writing, from the engine's `sight.ts`; the
 * same digest and count came from an independent restatement of AM-4's margin and band written outside the repository).
 */
const LOOK_GRID_DIGEST = "fnv1a:18f67e49";
const LOOK_GRID_LINES = 7_260_000;
/** The grid's first line, the short fixed string whose digest each package also asserts. */
const LOOK_GRID_FIRST_LINE = "0,off,FRONT,0,1,-9,MISSED\n";
const LOOK_GRID_FIRST_LINE_DIGEST = "fnv1a:20b5b345";

/** His guess's E grid's text, one block of 100 faces a rating, each block handed to `chunk`; returns the line count. */
function guessGrid(chunk: (text: string) => void): number {
  let lines = 0;
  for (let pocketFeel = 0; pocketFeel <= 99; pocketFeel++) {
    let block = "";
    for (let face = 1; face <= FEEL_FACES; face++) {
      block += `${pocketFeel},${face},${missAt(FEEL_CURVE, pocketFeel, face)}\n`;
      lines += 1;
    }
    chunk(block);
  }
  return lines;
}

/**
 * Pinned: E's grid digest and line count (MEASURED by this test at its writing, from the engine's `feel.ts`; the same
 * digest, count and first line came from an independent restatement of AM-21's E written outside the repository, step-7
 * build note part-2.12, `e_grid.py`).
 */
const GUESS_GRID_DIGEST = "fnv1a:07b45097";
const GUESS_GRID_LINES = 10_000;
/** E's grid's first line (pocketFeel 0, face 1: 100 x 0.33 x z of face 1, -85.0, so -85), and its digest. */
const GUESS_GRID_FIRST_LINE = "0,1,-85\n";
const GUESS_GRID_FIRST_LINE_DIGEST = "fnv1a:b6389aa2";

/**
 * The hemmed-in ranking's grid's text, one block of 100 discipline ratings at a time, each handed to `chunk`; returns
 * the line count. The quarterback is the fixtures' man with the three ratings set by registry id (`setAttr`); the
 * ranking reads no other rating.
 */
function hemmedGrid(chunk: (text: string) => void): number {
  const state = buildScenario().state;
  const man = state.players[String(state.quarterback)];
  if (man === undefined) throw new Error("the fixtures' state has no quarterback");
  let lines = 0;
  for (const felt of ["OUTSIDE", "INSIDE"] as const) {
    for (let decisionMaking = 0; decisionMaking <= 99; decisionMaking++) {
      const dm = setAttr(man.attributes.values, ATTR.decisionMaking, decisionMaking);
      for (let pocketFeel = 0; pocketFeel <= 99; pocketFeel++) {
        const pf = setAttr(dm, ATTR.pocketFeel, pocketFeel);
        let block = "";
        for (let discipline = 0; discipline <= 99; discipline++) {
          const qb: PlayerState = { ...man, attributes: { ...man.attributes, values: setAttr(pf, ATTR.discipline, discipline) } };
          const ranked = hemmedRanking(TUNABLES, qb, HEMMED_FILED, felt);
          block += `${felt},${decisionMaking},${pocketFeel},${discipline},${ranked.map((r) => r.response).join(",")}\n`;
          lines += 1;
        }
        chunk(block);
      }
    }
  }
  return lines;
}

/**
 * Pinned: the hemmed-in ranking's grid digest and line count (MEASURED by this test at its writing, from the engine's
 * `hemmed.ts`, `step7/build/logs/part-2.14/measure/grid1/grid.log`; the same digest, count, first line and count of
 * each first option came from an independent restatement of AM-21's appeals written outside the repository, step-7
 * build note part-2.14, `hemmed_grid.py`, `step7/build/logs/part-2.14/hand/hemmed-grid-py.log`).
 */
const HEMMED_GRID_DIGEST = "fnv1a:c1dba309";
const HEMMED_GRID_LINES = 2_000_000;
/**
 * The grid's first line (felt OUTSIDE, every rating 0: THROWAWAY 68 - 17 = 51, since -70 / 4 is -17.5, which rounds to
 * -17; DRILL 38 - 17 = 21; LANE 55 - 35 = 20) and its digest.
 */
const HEMMED_GRID_FIRST_LINE = "OUTSIDE,0,0,0,THROWAWAY,DRILL,LANE\n";
const HEMMED_GRID_FIRST_LINE_DIGEST = "fnv1a:b9f6e4bb";

describe("ADR-089 step 7, plan §3.2: the digests the engine's functions pin for calibration's restatements", () => {
  it("the hash is FNV-1a: the reference vectors (REAL: the FNV reference's 32-bit FNV-1a test vectors), and feeding in chunks changes nothing", () => {
    expect(fnv1a("")).toBe("fnv1a:811c9dc5");
    expect(fnv1a("a")).toBe("fnv1a:e40c292c");
    expect(fnv1a("foobar")).toBe("fnv1a:bf9cf968");
    const f = new Fnv1a();
    for (const part of ["fo", "", "o", "bar"]) f.feed(part);
    expect(f.digest()).toBe(fnv1a("foobar"));
    expect(f.length).toBe(6);
  });

  it("the short fixed string: the look grid's first line and its digest", () => {
    expect(fnv1a(LOOK_GRID_FIRST_LINE)).toBe(LOOK_GRID_FIRST_LINE_DIGEST);
    let first: string | undefined;
    // Only the first block is needed; the grid is walked by the next test.
    try {
      lookGrid((block) => {
        first = block.slice(0, block.indexOf("\n") + 1);
        throw new Error("first block read");
      });
    } catch (e) {
      if ((e as Error).message !== "first block read") throw e;
    }
    expect(first).toBe(LOOK_GRID_FIRST_LINE);
  });

  it("his guess's E over its whole grid (10,000 points, plan §2.12): the short fixed string, its first line, and the pinned digest and line count", () => {
    expect(fnv1a(GUESS_GRID_FIRST_LINE)).toBe(GUESS_GRID_FIRST_LINE_DIGEST);
    const f = new Fnv1a();
    let first: string | undefined;
    const lines = guessGrid((block) => {
      first ??= block.slice(0, block.indexOf("\n") + 1);
      f.feed(block);
    });
    expect(first).toBe(GUESS_GRID_FIRST_LINE);
    expect(lines).toBe(GUESS_GRID_LINES);
    expect(lines).toBe(100 * 100);
    expect(f.digest()).toBe(GUESS_GRID_DIGEST);
  });

  it("the hemmed-in ranking over its whole grid (2,000,000 points, plan §2.14): the short fixed string, its first line, and the pinned digest and line count", { timeout: 120_000 }, () => {
    expect(fnv1a(HEMMED_GRID_FIRST_LINE)).toBe(HEMMED_GRID_FIRST_LINE_DIGEST);
    const f = new Fnv1a();
    let first: string | undefined;
    const lines = hemmedGrid((block) => {
      first ??= block.slice(0, block.indexOf("\n") + 1);
      f.feed(block);
    });
    expect(first).toBe(HEMMED_GRID_FIRST_LINE);
    expect(lines).toBe(HEMMED_GRID_LINES);
    expect(lines).toBe(2 * 100 * 100 * 100);
    expect(f.digest()).toBe(HEMMED_GRID_DIGEST);
  });

  it("the look margin and band over their whole grid (7,260,000 points): the pinned digest and line count", () => {
    const f = new Fnv1a();
    const lines = lookGrid((block) => f.feed(block));
    expect(lines).toBe(LOOK_GRID_LINES);
    expect(lines).toBe(100 * 2 * 3 * 121 * 100);
    expect(f.digest()).toBe(LOOK_GRID_DIGEST);
  });
});
