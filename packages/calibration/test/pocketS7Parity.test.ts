/**
 * ADR-089 step 7, step-7 plan §3.2 ("The restatements", "The digest form"; G2-02, D-b; D-g; R49):
 * calibration's side of the tie between the engine's step-7 functions and calibration's own
 * restatements of them (`src/pocket/s7Restated.ts`, whose header carries the digest form and the
 * grids). The engine digests each grid from its own functions and pins the literal beside its line
 * count (`engine/test/feelDigest.test.ts`); this file digests the same grid, in the same line form,
 * from calibration's restatement and asserts the same literal and count, so a drift on either side
 * fails that side's test. No engine function outside ADR-012's named surface is imported and no
 * engine source is read: the tie is the pinned literal.
 *
 * The digest form (CHOSEN, plan §3.2): FNV-1a over the text's UTF-16 code units, printed `fnv1a:`
 * and eight hex digits, as `src/pocket/golden.ts`'s `fnv1a` computes it. The text is one line a
 * point, each ended by a newline: the point's inputs in the plan's order, then its outputs, whole
 * numbers in base ten and band names as written, joined by commas; the points run in that order, the
 * last input fastest. The text is fed to the hash in chunks (one block of 100 faces), never held
 * whole; this file's own copy of the hash is held to `golden.ts`'s on the reference vectors and on a
 * split string, and the grid's first line (the short fixed string) has its digest asserted.
 *
 * The look margin and band (plan §2.1, AM-4 `rule.margin`; `s7Restated.ts`'s `lookAt`, which X3 and
 * the restated scheduler read): inputs his awareness 0 to 99, the pocketAwareness trait `off` then `on`,
 * the from-class FRONT, SIDE, BEHIND, his remaining time r10 0 to 120 in whole tenths, and the face 1 to
 * 100; outputs the margin and the band; the target 50 for every point (the plan's test target; one
 * value, so it is not written on the lines), the other terms as filed. 100 x 2 x 3 x 121 x 100 =
 * 7,260,000 lines (`LOOK_GRID`, whose bounds and target are CHOSEN, plan §3.2). M7 by looks reads
 * `lookMarginOf` and `lookBandOf`, the two parts `lookAt` is built from, with M7's own `senseModifier`
 * in place of `lookAt`'s modifier (`lookModifierOf`); this file's case "a look's modifier is the one
 * roll's" holds the two modifiers equal at every awareness the grid covers, the trait off and on.
 *
 * The look scheduler has no closed input grid, so it is tied by X3 on every J0 play (`s7X3.ts`) and by
 * the fixture test at the end of this file: seed set 1's first game on the generated league, played
 * under J0's overlay through the harness's own path (`genSeason`, which plays each snap through
 * `simulatePlay`), with every look the restated scheduler gives held to the CHECK drawn (its rusher,
 * tick, label and count). It fails as vacuous unless its games hold a `:sense` look, a `:return` look
 * and a look of each from-class, and it widens to more games until they do. No step-7 arm plays before
 * FL3's commit (plan §10.1 item 11), so it is skipped with the refusal that holds it and was never run
 * before the lift, in a scratch copy or anywhere else.
 *
 * His guess's E (plan §2.12; `feelMissOf`, with calibration's own frozen z literals) and the hemmed-in
 * ranking (plan §2.14; `hemmedRankingOf`, AM-21's filed appeals as calibration's own literals) are tied
 * the same way, each over its whole grid in the line form `s7Restated.ts`'s header states: E over every
 * Pocket Feel 0 to 99 and every face 1 to 100 (10,000 lines), the ranking over what he feels (OUTSIDE,
 * INSIDE) and decision making, Pocket Feel and Discipline each 0 to 99 (2,000,000 lines). Each asserts the
 * literal `engine/test/feelDigest.test.ts` pins, with the short fixed string (the grid's first line) and the
 * line count; no engine function is imported and no engine source is read.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import { describe, expect, it } from "vitest";
import { buildStep7Arm, step7ArmDef, step7ArmRefusal } from "../src/pocket/arms.js";
import { genSeason } from "../src/pocket/corpus.js";
import { fnv1a } from "../src/pocket/golden.js";
import { senseModifier } from "../src/pocket/m7Sight.js";
import { playersOfSnapshot } from "../src/pocket/m6Contact.js";
import { recordedStep7Targets, RECOMMENDED_FEEL_OPTIONS } from "../src/pocket/rules.js";
import { FEEL_GRID, feelMissOf, fromNamedOnRoll, HEMMED_GRID, hemmedRankingOf, LOOK_GRID, lookAt, lookKeyOf, lookModifierOf, lookScheduleInputsOf, lookScheduleOf, type LookFrom } from "../src/pocket/s7Restated.js";
import { readS7Play } from "../src/pocket/s7Stream.js";
import { STEP7_AMENDMENTS_PIN } from "../src/pocket/step7.js";
import { playsOf } from "../src/pocket/throwClass.js";
import { S7_GRANTED } from "./s7Fixtures.js";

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

/** The look grid's text, one block of 100 faces at a time, each block handed to `chunk`; returns the line count. */
function lookGrid(chunk: (text: string) => void, bands?: Map<string, number>): number {
  let lines = 0;
  for (let awareness = LOOK_GRID.awareness.min; awareness <= LOOK_GRID.awareness.max; awareness++) {
    for (const trait of LOOK_GRID.trait) {
      for (const from of LOOK_GRID.from) {
        for (let r10 = LOOK_GRID.r10.min; r10 <= LOOK_GRID.r10.max; r10++) {
          const head = `${String(awareness)},${trait ? "on" : "off"},${from},${String(r10)},`;
          let block = "";
          for (let face = LOOK_GRID.face.min; face <= LOOK_GRID.face.max; face++) {
            const { margin, band } = lookAt({ awareness, trait, from, r10, face }, LOOK_GRID.target);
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
    const f = new ChunkedFnv1a();
    f.feed(LOOK_GRID_FIRST_LINE);
    expect(f.digest()).toBe(LOOK_GRID_FIRST_LINE_DIGEST);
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

  it("a look's modifier is the one roll's: lookModifierOf equals M7's senseModifier at every awareness 0 to 99, the trait off and on", () => {
    for (let awareness = 0; awareness <= 99; awareness++) {
      for (const trait of [false, true]) expect(lookModifierOf(awareness, trait), `${String(awareness)} ${String(trait)}`).toBe(senseModifier({ awareness, trait }));
    }
  });
});

/** E's grid's text, one block of 100 faces a rating; returns the line count. */
function guessGrid(chunk: (text: string) => void): number {
  let lines = 0;
  for (let pocketFeel = FEEL_GRID.pocketFeel.min; pocketFeel <= FEEL_GRID.pocketFeel.max; pocketFeel++) {
    let block = "";
    for (let face = FEEL_GRID.face.min; face <= FEEL_GRID.face.max; face++) {
      block += `${String(pocketFeel)},${String(face)},${String(feelMissOf(pocketFeel, face))}\n`;
      lines += 1;
    }
    chunk(block);
  }
  return lines;
}
/** Pinned: the literals `engine/test/feelDigest.test.ts` pins from the engine's `feel.ts` (MEASURED there). */
const GUESS_GRID_DIGEST = "fnv1a:07b45097";
const GUESS_GRID_LINES = 10_000;
const GUESS_GRID_FIRST_LINE = "0,1,-85\n";
const GUESS_GRID_FIRST_LINE_DIGEST = "fnv1a:b6389aa2";

/** The hemmed-in ranking's grid's text, one block of 100 discipline ratings at a time; returns the line count. */
function hemmedGrid(chunk: (text: string) => void): number {
  let lines = 0;
  const { min, max } = HEMMED_GRID.rating;
  for (const felt of HEMMED_GRID.felt) {
    for (let decisionMaking = min; decisionMaking <= max; decisionMaking++) {
      for (let pocketFeel = min; pocketFeel <= max; pocketFeel++) {
        let block = "";
        for (let discipline = min; discipline <= max; discipline++) {
          block += `${felt},${String(decisionMaking)},${String(pocketFeel)},${String(discipline)},${hemmedRankingOf(felt, { decisionMaking, pocketFeel, discipline }).join(",")}\n`;
          lines += 1;
        }
        chunk(block);
      }
    }
  }
  return lines;
}
const HEMMED_GRID_DIGEST = "fnv1a:c1dba309";
const HEMMED_GRID_LINES = 2_000_000;
const HEMMED_GRID_FIRST_LINE = "OUTSIDE,0,0,0,THROWAWAY,DRILL,LANE\n";
const HEMMED_GRID_FIRST_LINE_DIGEST = "fnv1a:b9f6e4bb";

describe("ADR-089 step 7, plan §3.2: calibration's restated E and hemmed-in ranking meet the engine's pinned digests", () => {
  it("E: the short fixed string, its first line, and the pinned digest and line count over the whole grid", () => {
    expect(fnv1a(GUESS_GRID_FIRST_LINE)).toBe(GUESS_GRID_FIRST_LINE_DIGEST);
    const f = new ChunkedFnv1a();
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

  it("E is a whole number, antisymmetric in the face, and its mean over the 100 faces is 0 at every rating", () => {
    for (let pf = 0; pf <= 99; pf++) {
      let sum = 0;
      for (let face = 1; face <= 100; face++) {
        const e = feelMissOf(pf, face);
        expect(Number.isInteger(e)).toBe(true);
        expect(Object.is(e, -0)).toBe(false);
        expect(feelMissOf(pf, 101 - face) + e).toBe(0);
        sum += e;
      }
      expect(sum).toBe(0);
    }
  });

  it("the hemmed-in ranking: the short fixed string, its first line, and the pinned digest and line count over the whole grid", { timeout: 120_000 }, () => {
    expect(fnv1a(HEMMED_GRID_FIRST_LINE)).toBe(HEMMED_GRID_FIRST_LINE_DIGEST);
    const f = new ChunkedFnv1a();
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
});

// --- the look scheduler's fixture test ------------------------------------------------------------------

/** What holds J0 back: FL3's commit (plan §10.1 item 11) and J0's own refusal under contracts' flags (its target, its petitions). */
function heldBy(id: string): string | undefined {
  const held = [
    ...(STEP7_AMENDMENTS_PIN === null ? ["FL3 is not committed (STEP7_AMENDMENTS_PIN is null), and no step-7 arm plays before it (step-7 plan §10.1 item 11)"] : []),
    ...[step7ArmRefusal(id)].filter((r): r is string => r !== undefined),
  ];
  return held.length === 0 ? undefined : held.join("; ");
}

/** Thrown by the visitor once the floor holds, to stop the season there. */
class FloorMet extends Error {}

describe("ADR-089 step 7, plan §3.2: the restated look scheduler gives every look J0 draws (the fixture test; lifts with P13, P14, P15 and P21 and the look target)", () => {
  const held = heldBy("J0");
  it.skipIf(held !== undefined)(
    `seed set 1's first game on the generated league under J0's overlay, widened until it holds a :sense look, a :return look and each from-class: each play's restated schedule is its drawn CHECKs (rusher, tick, label, count) and each look's margin and band${held === undefined ? "" : `; skipped until the lift: ${held}`}`,
    () => {
      // J0 under the owner's recommended answers on the recorded targets, with the petitions passed true (each in contracts by then).
      const arm = buildStep7Arm(step7ArmDef("J0")!, RECOMMENDED_FEEL_OPTIONS, recordedStep7Targets(), S7_GRANTED);
      const { tunables } = arm;
      const labels = new Set<string>();
      const froms = new Set<LookFrom>();
      const mismatches: string[] = [];
      const tally = { games: 0, plays: 0, looks: 0 };
      const floorHolds = (): boolean => labels.has("sense") && labels.has("return") && (["FRONT", "SIDE", "BEHIND"] as const).every((f) => froms.has(f));
      try {
        genSeason(
          1,
          (o, snapshot, meta) => {
            const players = playersOfSnapshot(snapshot);
            for (const slice of playsOf(o.events as readonly MatchEventEnvelope[])) {
              const play = readS7Play(slice.events, tunables);
              if (play === undefined) continue;
              tally.plays += 1;
              const drawn = play.looks;
              const faces = new Map(drawn.map((l) => [lookKeyOf(l.rusher, l.tick, l.label), l.face]));
              const inputs = lookScheduleInputsOf(slice.events, players, tunables);
              const given = lookScheduleOf(inputs, (rusher, tick, label) => faces.get(lookKeyOf(rusher, tick, label)));
              const where = `game ${String(meta.index)} ${play.playId}`;
              const drawnKeys = drawn.map((l) => lookKeyOf(l.rusher, l.tick, l.label));
              const givenKeys = given.map((l) => lookKeyOf(l.rusher, l.tick, l.label));
              if (JSON.stringify(drawnKeys) !== JSON.stringify(givenKeys)) {
                mismatches.push(`${where}: drawn ${String(drawnKeys.length)} looks [${drawnKeys.join(", ")}], restated ${String(givenKeys.length)} [${givenKeys.join(", ")}]`);
                continue;
              }
              drawn.forEach((l, k) => {
                const g = given[k]!;
                const at = lookAt({ awareness: inputs.awareness, trait: inputs.trait, from: g.from, r10: g.r10, face: l.face ?? Number.NaN }, inputs.target!);
                // The roll names its from-class only when the class's term is not 0 (`fromNamedOnRoll`).
                if (l.margin !== at.margin || l.band !== at.band || l.target !== inputs.target || l.from !== fromNamedOnRoll(g.from)) {
                  mismatches.push(`${where} ${givenKeys[k]!}: drawn ${String(l.margin)} ${l.band} target ${String(l.target)} from ${String(l.from)}, restated ${String(at.margin)} ${at.band} target ${String(inputs.target)} from ${g.from}`);
                }
                labels.add(l.label);
                froms.add(g.from);
              });
              tally.looks += drawn.length;
            }
            tally.games += 1;
            if (floorHolds()) throw new FloorMet();
          },
          { tunables },
        );
      } catch (e) {
        if (!(e instanceof FloorMet)) throw e;
      }
      expect(mismatches, "every play's restated schedule is its drawn CHECKs").toEqual([]);
      // Not vacuous (contracts-guardian, check2/guardian5.md): a look of each label and of each from-class, widened game by game until there is.
      expect(floorHolds(), `after ${String(tally.games)} games (${String(tally.plays)} plays, ${String(tally.looks)} looks): labels ${[...labels].join(", ")}; from-classes ${[...froms].join(", ")}`).toBe(true);
      expect(tally.looks).toBeGreaterThan(0);
    },
  );
});
