/**
 * ADR-089 step 7, PART 2.13 (step-7 plan §2.13; AM-21 `boxFeel`; P22's `box_feel`, in contracts since
 * 995805a): HIS FEEL FOR THE TACKLE BOX, behind `pocket.feel` with his feel for the box on
 * (`pocket.feel.boxFeel` FEEL). Its one reader is the hemmed-in pick (plan §2.14; `sim/passPlay.ts` with
 * `sim/hemmed.ts`, tested in `pocketHemmed.test.ts`), which calls `boxFeelAt` once a pick; each test here calls
 * the functions (`sim/feel.ts`) directly. That a play reaches them only there is shown by P-18
 * (`pocketLegacyIsolation.test.ts`: `boxFeelAt` called once a pick on each hemmed-in tree and the other six
 * never, each `box_feel` record's target, band and rating theirs; JF, which carries the grounding answer,
 * refused by name at §2.15 with the spies untouched); the `:box` family by R-4 items 52 and 53
 * (`rollAccounting.test.ts`); the feel block's own refusals by `pocketRulesStep7.test.ts` and
 * `pocketSight.test.ts`.
 *
 * 1. His wrong-feel chance as a line in twentieths (`boxLineTwentieths`): 660 at 30 and below, 500 at 50 and
 *    200 at 70 and above, straight lines between, held beyond (CHOSEN: plan §2.13 sets the chance equal to
 *    AM-21's miss sizes, 0.33, 0.25 and 0.10). It is a whole number at every whole rating, 20 x 100 x the
 *    miss size within float error, and read from the curve it is given; a chance off the whole hundredths
 *    is refused by name.
 * 2. The band by the integer test (`boxBand`): OUTSIDE when 20 x the face is at most the line, else INSIDE.
 *    Over every rating 0 to 99 and every face 1 to 100 it agrees with the margin's sign (OUTSIDE at 0 or
 *    less); the exact ties (20 x the face equal to the line) are 69, each OUTSIDE; a float build of 100 x
 *    the chance is off the exact line at 11 ratings, named, and decides no face the other way; he feels
 *    OUTSIDE on 33, 25 and 10 faces of 100 at 30, 50 and 70. These counts are INFERRED (arithmetic on the
 *    CHOSEN sizes), each counted here from the engine's own functions.
 * 3. The draw (`drawBoxFeel`): one d100 with no modifier on `movement/t<tick>:box`, a box_feel CHECK with
 *    actors the quarterback alone, target the line / 20, margin the face minus the target, band by the
 *    integer test, tier `tierFor(margin)`, no opposedRoll and no rollRef; P22's payload in its key order
 *    (`boxFeelPayload`); the same fork and tick, the same CHECK (rule 4).
 * 4. Each tackle-box answer its own leaf, read by registry id: POCKET_FEEL (One rating, the owner's answer
 *    of 2026-12-01T18:59:29Z, REAL) reads pocketFeel and writes testsAttrs [pocketFeel], as P22's landed
 *    words say; AWARENESS (Two judgments) reads awareness and writes [awareness], as plan §2.13 builds it.
 *    Under each, moving the other rating changes nothing, and one fork and tick give one face under both.
 * 5. At the truth (`boxFeel` TRUTH) no `:box` is drawn and he feels INSIDE, his true spot at the hemmed-in
 *    pick (`boxFeelAt`); with his feel for the box, `boxFeelAt` is the draw; the dials are read only from a
 *    block with his feel for the box on (`boxDialsOf`).
 *
 * Ratings are named by registry id (pocketFeel, awareness). The ratings, ticks and seeds the tests set are
 * test values.
 */
import { describe, expect, it } from "vitest";
import { attrId, createRng } from "@ff/contracts";
import type { PlayerState, Rng } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { BOX_FEEL_KIND, boxFeelPayload } from "../src/events.js";
import { tierFor } from "../src/rolls.js";
import { boxBand, boxDialsOf, boxFeelAt, boxLineTwentieths, boxRatingAttr, boxRng, drawBoxFeel, missSizeAt } from "../src/sim/feel.js";
import type { BoxDials } from "../src/sim/feel.js";
import type { BoxRating, FeelCurve, FeelTunables } from "../src/tunables.js";
import { buildScenario } from "./fixtures.js";
import { FEEL_CURVE, FEEL_FILED, FEEL_GUESS, FEEL_TRUTH, JF_TUNABLES, withQbRatings } from "./step7Fixtures.js";

/** The owner's two tackle-box answers: One rating (POCKET_FEEL) and Two judgments (AWARENESS). */
const ANSWERS: readonly BoxRating[] = ["POCKET_FEEL", "AWARENESS"];
/** The faces of the d100 his feel for the box is drawn by. */
const FACES = 100;
/** The refusal of `boxDialsOf` for a block without his feel for the box on. */
const NO_DIALS = "@ff/engine: his feel for the box's dials read from a feel block without his feel for the box, its tackle-box answer and its wrong-feel chance";

/** The fixtures' quarterback with pocketFeel and awareness set (test values), each by its registry id. */
function qbWith(pocketFeel: number, awareness: number): PlayerState {
  const state = withQbRatings(buildScenario().state, { pocketFeel, awareness });
  return state.players[String(state.quarterback)]!;
}

/** A play's movement fork for a test seed (`sim/passPlay.ts` forks `movement` from the play's own stream). */
const movementOf = (seed: string): Rng => createRng(seed, "play").fork("movement");

/** A fork that throws when anything reads it: a draw at the truth would touch it. */
const UNTOUCHED: Rng = new Proxy({} as Rng, {
  get: (_target, key) => {
    throw new Error(`his feel for the box at the truth touched the movement fork (${String(key)})`);
  },
});

/** How many faces of 100 he feels OUTSIDE on at `rating`, by the engine's integer test. */
function outsideFaces(rating: number): number {
  const line = boxLineTwentieths(FEEL_CURVE, rating);
  let n = 0;
  for (let face = 1; face <= FACES; face++) if (boxBand(face, line) === "OUTSIDE") n += 1;
  return n;
}

// --- 1. his wrong-feel chance, as a line in twentieths ---------------------------------------------------

describe("ADR-089 step 7, 2.13: his wrong-feel chance, as a line in twentieths", () => {
  it("660 at 30 and below, 500 at 50, 200 at 70 and above, straight lines between (CHOSEN, equal to AM-21's miss sizes), falling from 30 to 70", () => {
    for (const r of [-5, 0, 1, 15, 29, 30]) expect(boxLineTwentieths(FEEL_CURVE, r), String(r)).toBe(660);
    expect(boxLineTwentieths(FEEL_CURVE, 50)).toBe(500);
    for (const r of [70, 71, 85, 99, 100]) expect(boxLineTwentieths(FEEL_CURVE, r), String(r)).toBe(200);
    // 8 twentieths a point from 30 to 50, 15 from 50 to 70: the straight lines, falling.
    for (let r = 30; r < 50; r++) expect(boxLineTwentieths(FEEL_CURVE, r) - boxLineTwentieths(FEEL_CURVE, r + 1), String(r)).toBe(8);
    for (let r = 50; r < 70; r++) expect(boxLineTwentieths(FEEL_CURVE, r) - boxLineTwentieths(FEEL_CURVE, r + 1), String(r)).toBe(15);
    expect(boxLineTwentieths(FEEL_CURVE, 41)).toBe(572); // a chance of 0.286
    expect(boxLineTwentieths(FEEL_CURVE, 60)).toBe(350); // a chance of 0.175
  });

  it("a whole number at every rating 0 to 99, and 20 x 100 x his miss size at that rating within float error", () => {
    for (let r = 0; r <= 99; r++) {
      const line = boxLineTwentieths(FEEL_CURVE, r);
      expect(Number.isInteger(line), String(r)).toBe(true);
      expect(Math.abs(line - 2000 * missSizeAt(FEEL_CURVE, r)), String(r)).toBeLessThan(1e-9);
    }
  });

  it("the lines are the curve's own, whatever it holds (a test curve); a chance off the whole hundredths is refused by name", () => {
    const curve = { at30: 0.4, at50: 0.2, at70: 0 } as unknown as FeelCurve;
    expect([20, 30, 40, 50, 60, 70, 80].map((r) => boxLineTwentieths(curve, r))).toEqual([800, 800, 600, 400, 200, 0, 0]);
    const off: readonly (readonly [keyof FeelCurve, number])[] = [
      ["at30", 0.333],
      ["at50", 0.255],
      ["at70", 0.1001],
    ];
    for (const [key, chance] of off) {
      const bad = { ...FEEL_CURVE, [key]: chance } as unknown as FeelCurve;
      // Every anchor is checked, whichever the rating reads.
      for (const r of [10, 50, 90]) {
        expect(() => boxLineTwentieths(bad, r), `${key} ${r}`).toThrow(
          `@ff/engine: pocket.feel.boxChance.${key} is ${chance}, not a whole number of hundredths, which his feel for the box is read in (step-7 plan §2.13)`,
        );
      }
    }
  });
});

// --- 2. the band, by the integer test ---------------------------------------------------------------------

describe("ADR-089 step 7, 2.13: the band, by the integer test, never a float", () => {
  it("OUTSIDE (a wrong feel) when 20 x the face is at most the line in twentieths, else INSIDE", () => {
    expect(boxBand(33, 660)).toBe("OUTSIDE");
    expect(boxBand(34, 660)).toBe("INSIDE");
    expect(boxBand(28, 572)).toBe("OUTSIDE"); // 560 against 572
    expect(boxBand(29, 572)).toBe("INSIDE"); // 580 against 572
    expect(boxBand(10, 200)).toBe("OUTSIDE");
    expect(boxBand(11, 200)).toBe("INSIDE");
    expect(boxBand(1, 0)).toBe("INSIDE");
    expect(boxBand(100, 2000)).toBe("OUTSIDE");
  });

  it("over every rating 0 to 99 and every face it agrees with the margin's sign, OUTSIDE at 0 or less; its 69 exact ties each OUTSIDE (INFERRED, counted here)", () => {
    const disagree: string[] = [];
    const ties: string[] = [];
    for (let r = 0; r <= 99; r++) {
      const line = boxLineTwentieths(FEEL_CURVE, r);
      for (let face = 1; face <= FACES; face++) {
        const band = boxBand(face, line);
        const margin = face - line / 20;
        if (band !== (margin <= 0 ? "OUTSIDE" : "INSIDE")) disagree.push(`${r}:${face}`);
        if (20 * face === line) {
          ties.push(`${r}:${face}`);
          if (margin !== 0 || band !== "OUTSIDE") disagree.push(`tie ${r}:${face}`);
        }
      }
    }
    expect(disagree).toEqual([]);
    expect(ties).toHaveLength(69);
    // Every rating 0 to 30 at face 33, every rating 70 to 99 at face 10, and between them the eight ratings
    // whose chance is a whole number of hundredths, so that a face sits on the line.
    const between = ties.filter((t) => Number(t.split(":")[0]) > 30 && Number(t.split(":")[0]) < 70);
    expect(between).toEqual(["35:31", "40:29", "45:27", "50:25", "54:22", "58:19", "62:16", "66:13"]);
  });

  it("a float build of 100 x the chance is off the exact line at 11 ratings, named, and at none of them decides a face the other way (INFERRED, counted here)", () => {
    const offLine: number[] = [];
    const flips: string[] = [];
    for (let r = 0; r <= 99; r++) {
      const line = boxLineTwentieths(FEEL_CURVE, r);
      const float = 100 * missSizeAt(FEEL_CURVE, r);
      if (float !== line / 20) offLine.push(r);
      for (let face = 1; face <= FACES; face++) if ((face <= float ? "OUTSIDE" : "INSIDE") !== boxBand(face, line)) flips.push(`${r}:${face}`);
    }
    expect(offLine).toEqual([36, 38, 40, 42, 43, 44, 47, 64, 65, 68, 69]);
    expect(flips).toEqual([]);
    // Of the 11, only 40 has a face on its line (29): the float build reads above it there, and happens to
    // agree; the integer test needs no such luck.
    expect(offLine.filter((r) => boxLineTwentieths(FEEL_CURVE, r) % 20 === 0)).toEqual([40]);
    expect(100 * missSizeAt(FEEL_CURVE, 40)).toBeGreaterThan(29);
    expect(boxBand(29, boxLineTwentieths(FEEL_CURVE, 40))).toBe("OUTSIDE");
  });

  it("he feels OUTSIDE on 33, 25 and 10 faces of 100 at 30, 50 and 70 (INFERRED, counted here), and never on more as the rating rises", () => {
    expect([30, 50, 70].map(outsideFaces)).toEqual([33, 25, 10]);
    // Off the anchors, the faces at or under the line: 28 at 41 (a chance of 0.286), 17 at 60 (0.175).
    expect(outsideFaces(41)).toBe(28);
    expect(outsideFaces(60)).toBe(17);
    for (let r = 0; r < 99; r++) expect(outsideFaces(r + 1), String(r)).toBeLessThanOrEqual(outsideFaces(r));
  });
});

// --- 3. the draw --------------------------------------------------------------------------------------------

describe("ADR-089 step 7, 2.13: the draw, one box_feel CHECK", () => {
  it("one d100 with no modifier on movement/t<tick>:box; actors the quarterback alone; target the line / 20; margin the face minus the target; band by the integer test; tier by tierFor; no opposedRoll and no rollRef", () => {
    const qb = qbWith(41, 64);
    const movement = movementOf("pocket-box-unit");
    const bands = new Set<string>();
    for (let k = 0; k < 20; k++) {
      const tick = k / 2;
      for (const boxRating of ANSWERS) {
        const check = drawBoxFeel({ tunables: JF_TUNABLES, dials: { boxRating, boxChance: FEEL_CURVE }, qb, tick, movementRng: movement });
        const line = boxLineTwentieths(FEEL_CURVE, boxRating === "POCKET_FEEL" ? 41 : 64);
        expect(check.checkKind).toBe(BOX_FEEL_KIND);
        expect(check.actors).toEqual([qb.bio.id]);
        expect(check.roll.die).toBe("d100");
        expect(check.roll.modifiers).toEqual([]);
        expect(check.roll.total).toBe(check.roll.raw);
        expect(check.roll.rngLabel).toBe(`play/movement/t${tick.toFixed(1)}:box`);
        expect(check.roll.raw).toBe(boxRng(movement, tick).d100());
        expect(check.target).toBe(line / 20);
        expect(check.margin).toBe(check.roll.total - line / 20);
        expect(check.band).toBe(boxBand(check.roll.total, line));
        expect(check.band).toBe(check.margin <= 0 ? "OUTSIDE" : "INSIDE");
        expect(check.tier).toBe(tierFor(JF_TUNABLES, check.margin));
        expect(check.testsAttrs).toEqual([boxRatingAttr(boxRating)]);
        expect("opposedRoll" in check).toBe(false);
        expect("rollRef" in check).toBe(false);
        bands.add(check.band);
      }
    }
    // Both bands are drawn on these 20 ticks (test values).
    expect([...bands].sort()).toEqual(["INSIDE", "OUTSIDE"]);
  });

  it("P22's payload: boxFeelPayload of the drawn CHECK in checkPayload's key order for a CHECK with a roll, target and band last, testsAttrs the answer's rating, no opposedRoll and no rollRef", () => {
    const qb = qbWith(30, 70);
    for (const boxRating of ANSWERS) {
      const check = drawBoxFeel({ tunables: JF_TUNABLES, dials: { boxRating, boxChance: FEEL_CURVE }, qb, tick: 4.5, movementRng: movementOf("pocket-box-payload") });
      const payload = boxFeelPayload(check);
      expect(Object.keys(payload)).toEqual(["checkKind", "actors", "roll", "tier", "margin", "testsAttrs", "target", "band"]);
      expect(payload).toEqual({
        checkKind: "box_feel",
        actors: [qb.bio.id],
        roll: check.roll,
        tier: check.tier,
        margin: check.margin,
        testsAttrs: [boxRating === "POCKET_FEEL" ? "pocketFeel" : "awareness"],
        target: boxRating === "POCKET_FEEL" ? 33 : 10,
        band: check.band,
      });
    }
  });

  it("the same fork and tick give the same CHECK (rule 4); each tick its own label", () => {
    const qb = qbWith(30, 70);
    const draw = (seed: string, tick: number) => drawBoxFeel({ tunables: JF_TUNABLES, dials: boxDialsOf(FEEL_FILED), qb, tick, movementRng: movementOf(seed) });
    for (const tick of [0.5, 1, 2.5]) expect(draw("pocket-box-again", tick)).toEqual(draw("pocket-box-again", tick));
    expect(new Set([0.5, 1, 2.5].map((tick) => draw("pocket-box-again", tick).roll.rngLabel)).size).toBe(3);
    // Another seed, its own faces (over 20 ticks, test values, at least one differs).
    const faces = (seed: string): string => Array.from({ length: 20 }, (_, k) => draw(seed, k / 2).roll.raw).join(",");
    expect(faces("pocket-box-again")).not.toBe(faces("pocket-box-other"));
  });
});

// --- 4. each tackle-box answer, its own leaf ------------------------------------------------------------

describe("ADR-089 step 7, 2.13: each tackle-box answer, its own leaf, read by registry id", () => {
  it("the answer names the rating: POCKET_FEEL reads pocketFeel, AWARENESS reads awareness, each by its registry id", () => {
    expect(boxRatingAttr("POCKET_FEEL")).toBe(ATTR.pocketFeel);
    expect(boxRatingAttr("AWARENESS")).toBe(ATTR.awareness);
    expect(ATTR.pocketFeel).toBe(attrId("pocketFeel"));
    expect(ATTR.awareness).toBe(attrId("awareness"));
  });

  it("POCKET_FEEL (One rating, the owner's answer): target 33, 25 and 10 at pocketFeel 30, 50 and 70, testsAttrs [pocketFeel]; moving awareness changes nothing", () => {
    const dials: BoxDials = { boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE };
    for (const [pocketFeel, target] of [
      [30, 33],
      [50, 25],
      [70, 10],
    ] as const) {
      const at = (awareness: number) => drawBoxFeel({ tunables: JF_TUNABLES, dials, qb: qbWith(pocketFeel, awareness), tick: 3, movementRng: movementOf("pocket-box-leaf") });
      expect(at(20).target).toBe(target);
      expect(at(20).testsAttrs).toEqual([attrId("pocketFeel")]);
      expect(at(20)).toEqual(at(90));
    }
  });

  it("AWARENESS (Two judgments): target 33, 25 and 10 at awareness 30, 50 and 70, testsAttrs [awareness]; moving pocketFeel changes nothing", () => {
    const dials: BoxDials = { boxRating: "AWARENESS", boxChance: FEEL_CURVE };
    for (const [awareness, target] of [
      [30, 33],
      [50, 25],
      [70, 10],
    ] as const) {
      const at = (pocketFeel: number) => drawBoxFeel({ tunables: JF_TUNABLES, dials, qb: qbWith(pocketFeel, awareness), tick: 3, movementRng: movementOf("pocket-box-leaf") });
      expect(at(20).target).toBe(target);
      expect(at(20).testsAttrs).toEqual([attrId("awareness")]);
      expect(at(20)).toEqual(at(90));
    }
  });

  it("one fork and tick give one face under both answers, each answer reading it against its own rating", () => {
    const qb = qbWith(30, 70);
    const movement = movementOf("pocket-box-both");
    for (const tick of [0.5, 1, 2.5, 4.5]) {
      const one = drawBoxFeel({ tunables: JF_TUNABLES, dials: { boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE }, qb, tick, movementRng: movement });
      const two = drawBoxFeel({ tunables: JF_TUNABLES, dials: { boxRating: "AWARENESS", boxChance: FEEL_CURVE }, qb, tick, movementRng: movement });
      expect(two.roll).toEqual(one.roll);
      expect([one.target, two.target]).toEqual([33, 10]);
      expect(one.band).toBe(boxBand(one.roll.total, 660));
      expect(two.band).toBe(boxBand(two.roll.total, 200));
    }
  });
});

// --- 5. at the truth, and the dials ---------------------------------------------------------------------

describe("ADR-089 step 7, 2.13: at the truth no die, and the dials", () => {
  it("at the truth no :box is drawn and he feels INSIDE, his true spot at the hemmed-in pick", () => {
    const qb = qbWith(30, 30);
    for (const tick of [0, 2.5, 9.5]) {
      const read = boxFeelAt(FEEL_TRUTH, { tunables: JF_TUNABLES, qb, tick, movementRng: UNTOUCHED });
      expect(read).toEqual({ band: "INSIDE" });
      expect("check" in read).toBe(false);
    }
    // His guess on and his feel for the box at the truth (JF1's block): no draw either.
    expect(boxFeelAt(FEEL_GUESS, { tunables: JF_TUNABLES, qb, tick: 1, movementRng: UNTOUCHED })).toEqual({ band: "INSIDE" });
  });

  it("with his feel for the box, boxFeelAt is the draw: its band, and the CHECK beside it, under either answer", () => {
    const qb = qbWith(30, 70);
    for (const boxRating of ANSWERS) {
      const feel: FeelTunables = { ...FEEL_FILED, boxRating };
      for (const tick of [0.5, 2.5, 4.5]) {
        const at = { tunables: JF_TUNABLES, qb, tick, movementRng: movementOf("pocket-box-at") };
        const read = boxFeelAt(feel, at);
        const check = drawBoxFeel({ ...at, dials: { boxRating, boxChance: FEEL_CURVE } });
        expect(read).toEqual({ band: check.band, check });
        expect(read.check!.testsAttrs).toEqual([boxRatingAttr(boxRating)]);
      }
    }
  });

  it("the dials: the tackle-box answer and the wrong-feel chance, read only from a block with his feel for the box on", () => {
    expect(boxDialsOf(FEEL_FILED)).toEqual({ boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE });
    expect(boxDialsOf({ ...FEEL_FILED, boxRating: "AWARENESS" })).toEqual({ boxRating: "AWARENESS", boxChance: FEEL_CURVE });
    expect(() => boxDialsOf(FEEL_TRUTH)).toThrow(NO_DIALS);
    expect(() => boxDialsOf(FEEL_GUESS)).toThrow(NO_DIALS);
    // Hand-built blocks `pocketRulesOf` refuses before any play: his feel for the box on with a dial missing,
    // and at the truth with the dials present.
    const { boxRating: _answer, ...noAnswer } = FEEL_FILED;
    const { boxChance: _chance, ...noChance } = FEEL_FILED;
    expect(() => boxDialsOf(noAnswer as FeelTunables)).toThrow(NO_DIALS);
    expect(() => boxDialsOf(noChance as FeelTunables)).toThrow(NO_DIALS);
    expect(() => boxDialsOf({ ...FEEL_TRUTH, boxRating: "POCKET_FEEL", boxChance: FEEL_CURVE } as unknown as FeelTunables)).toThrow(NO_DIALS);
    // With his feel for the box on and a dial missing, boxFeelAt refuses before any die.
    expect(() => boxFeelAt(noAnswer as FeelTunables, { tunables: JF_TUNABLES, qb: qbWith(50, 50), tick: 1, movementRng: UNTOUCHED })).toThrow(NO_DIALS);
  });
});
