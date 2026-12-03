/**
 * ADR-089 step 7, step-7 plan §3.2 ("The restatements", "The digest form"; G2-02, D-b; R49):
 * calibration's side of the tie between the engine's step-7 functions and calibration's own
 * restatements of them. The engine digests each grid from its own functions and pins the literal
 * beside its line count (`engine/test/feelDigest.test.ts`); this file digests the same grid, in the
 * same line form, from calibration's restatement and asserts the same literal and count, so a drift
 * on either side fails that side's test. No engine function is imported and no engine source is read
 * (ADR-012): the tie is the pinned literal.
 *
 * The digest form (CHOSEN, plan §3.2): FNV-1a over the text's UTF-16 code units, printed `fnv1a:`
 * and eight hex digits, as `src/pocket/golden.ts`'s `fnv1a` computes it. The text is one line a
 * point, each ended by a newline: the point's inputs in the plan's order, then its outputs, whole
 * numbers in base ten and band names as written, joined by commas; the points run in that order, the
 * last input fastest. The text is fed to the hash in chunks (one block of 100 faces), never held
 * whole; the chunked hash is held to `golden.ts`'s on the reference vectors and on a split string.
 *
 * The look margin and band (plan §2.1, AM-4 `rule.margin`; M7 by looks reads them,
 * `src/pocket/m7Sight.ts`'s `senseModifier`, `lookMarginOf` and `lookBandOf`): inputs his awareness
 * 0 to 99, the pocketAwareness trait `off` then `on`, the from-class FRONT, SIDE, BEHIND, his
 * remaining time r10 0 to 120 in whole tenths, and the face 1 to 100; outputs the margin and the
 * band; the target 50 for every point (the plan's test target; one value, so it is not written on the
 * lines), the other terms as filed. 100 x 2 x 3 x 121 x 100 = 7,260,000 lines.
 *
 * Not here yet: his guess's E (plan §2.12) and the hemmed-in ranking (§2.14) join this file when the
 * second half builds them, as they join the engine's; the look scheduler, which has no closed input
 * grid, is tied by X3 on every J0 play and by a fixture test that plays a game under J0's overlay,
 * which waits on the lift.
 */
import { describe, expect, it } from "vitest";
import { fnv1a } from "../src/pocket/golden.js";
import { lookBandOf, lookMarginOf, senseModifier } from "../src/pocket/m7Sight.js";

/** FNV-1a over UTF-16 code units, fed in chunks: `feed` each chunk in order, then `digest`. */
class ChunkedFnv1a {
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

/** The plan's test target for the look grid. */
const GRID_TARGET = 50;
const FROMS = ["FRONT", "SIDE", "BEHIND"] as const;

/** The look grid's text, one block of 100 faces at a time, each block handed to `chunk`; returns the line count. */
function lookGrid(chunk: (text: string) => void, bands?: Map<string, number>): number {
  let lines = 0;
  for (let awareness = 0; awareness <= 99; awareness++) {
    for (const trait of [false, true]) {
      const modifier = senseModifier({ awareness, trait });
      for (const from of FROMS) {
        for (let r10 = 0; r10 <= 120; r10++) {
          const head = `${String(awareness)},${trait ? "on" : "off"},${from},${String(r10)},`;
          let block = "";
          for (let face = 1; face <= 100; face++) {
            const margin = lookMarginOf(face, modifier, from, r10, GRID_TARGET);
            const band = lookBandOf(margin, r10);
            block += `${head}${String(face)},${String(margin)},${band}\n`;
            if (bands !== undefined) bands.set(band, (bands.get(band) ?? 0) + 1);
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
 * Pinned: the look grid's digest and line count, the literals `engine/test/feelDigest.test.ts` pins
 * from the engine's `sight.ts` (MEASURED there). This file computes them from calibration's
 * restatement and must meet the same two values.
 */
const LOOK_GRID_DIGEST = "fnv1a:18f67e49";
const LOOK_GRID_LINES = 7_260_000;
/** The grid's first line, the short fixed string whose digest each package also asserts. */
const LOOK_GRID_FIRST_LINE = "0,off,FRONT,0,1,-9,MISSED\n";
const LOOK_GRID_FIRST_LINE_DIGEST = "fnv1a:20b5b345";

describe("ADR-089 step 7, plan §3.2: calibration's restated look margin and band meet the engine's pinned digest", () => {
  it("the chunked hash is golden.ts's FNV-1a: the reference vectors (REAL: the FNV reference's 32-bit FNV-1a test vectors), and feeding in chunks changes nothing", () => {
    for (const [text, digest] of [["", "fnv1a:811c9dc5"], ["a", "fnv1a:e40c292c"], ["foobar", "fnv1a:bf9cf968"]] as const) {
      expect(fnv1a(text)).toBe(digest);
      const f = new ChunkedFnv1a();
      f.feed(text);
      expect(f.digest()).toBe(digest);
    }
    const f = new ChunkedFnv1a();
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

  it("the look margin and band over their whole grid (7,260,000 points): the engine's pinned digest and line count, with every band met", () => {
    const f = new ChunkedFnv1a();
    const bands = new Map<string, number>();
    const lines = lookGrid((block) => f.feed(block), bands);
    expect(lines).toBe(LOOK_GRID_LINES);
    expect(lines).toBe(100 * 2 * 3 * 121 * 100);
    // Not vacuous: the grid reaches all three bands.
    expect([...bands.keys()].sort()).toEqual(["EARLY", "LATE", "MISSED"]);
    expect(f.digest()).toBe(LOOK_GRID_DIGEST);
  });
});
