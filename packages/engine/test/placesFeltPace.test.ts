/**
 * ADR-089 AM-24, petition P29 (`pocket.places.pressure.feltStart` PACE): a man still in his block is timed from the pace
 * his pile is moving at toward the quarterback, gaining speed as a free runner does, in place of his top speed from the
 * first instant (TOP, AM-23's rule, which a tree without the key still reads). P29 is lifted, so PACE plays; the leaf is
 * still off in every shipped tree, because no start value or bundle carries the key.
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { distanceAfter, topSpeed } from "../src/resolve/freeRun.js";
import { PlacesBook, tenth } from "../src/sim/places.js";
import { P29_IN_CONTRACTS, pocketRulesOf, pocketRulesUnder } from "../src/sim/pocketRules.js";
import type { ContractPetitions } from "../src/sim/pocketRules.js";
import { PLACES_PRESSURE_START, PLACES_PUSH_START, PLACES_START } from "../src/tunables.js";
import type { PlacesPressureTunables, Tunables } from "../src/tunables.js";
import type { PlayCalls } from "../src/types.js";
import { FREE_RUN_FILED, PASS_FIXTURES } from "./pocketTunables.js";
import { placesTree } from "./placesFixtures.js";
import { pictureWithBlockersFor, withPileInFront } from "./snapFixtures.js";
import { GRANTED_S7_L, playS7, withDeclaredAlignments } from "./step7Fixtures.js";

const C = FREE_RUN_FILED;
const RATINGS = { speed: 70, acceleration: 70 };
const GRANTED_P29: ContractPetitions = Object.freeze({ ...GRANTED_S7_L, P29: true });

const bookAt = (qbY: number): PlacesBook =>
  new PlacesBook({ places: PLACES_START, freeRun: C, snap: { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: qbY, stance: "UP" }], defense: [] }, quarterback: playerId("qb"), maxTick: 6 });
/** Under center: the quarterback 1.4 yd deep, the man 0.8 yd past the line over the ball. */
const UC_QB = -1.4;
const UC_MAN = Object.freeze({ x: 0, y: 0.8 });

const pressureOf = (over: Partial<PlacesPressureTunables>): Tunables => placesTree(["pressure"], { pressure: { ...PLACES_PRESSURE_START, ...over } });
const refusal = (tunables: Tunables, petitions: ContractPetitions = GRANTED_P29): string => {
  try {
    pocketRulesUnder(tunables, petitions);
  } catch (e) {
    return (e as Error).message;
  }
  return "";
};

describe("AM-24: the felt time from a pace", () => {
  it("TOP (no v0) is AM-23's solve: a set quarterback reads (d + extra) / top speed, to the tenth", () => {
    const b = bookAt(-5);
    const q = b.qbAt(3);
    for (const d of [0.4, 2.6, 6]) {
      expect(b.feltSeconds(3, { x: q.x, y: q.y + d }, RATINGS, 2)).toBe(tenth((d + 2) / topSpeed(C, RATINGS)));
    }
  });

  it("under center at the snap, E = 0 and no pace: not felt within 0.5 s, where TOP is within it", () => {
    const b = bookAt(UC_QB);
    expect(b.feltSeconds(0, UC_MAN, RATINGS, 0, 0)).toBeGreaterThan(0.5);
    expect(b.feltSeconds(0, UC_MAN, RATINGS, 2)).toBeLessThanOrEqual(0.5);
  });

  it("is the first moment the free-run distance covers the yards: for a set quarterback, to the tenth", () => {
    const b = bookAt(-5);
    const q = b.qbAt(3);
    for (const v0 of [0, 1.5, 4]) {
      for (const d of [1, 3, 7]) {
        const s = b.feltSeconds(3, { x: q.x, y: q.y + d }, RATINGS, 0, v0);
        expect(distanceAfter(C, s + 0.05, RATINGS, v0)).toBeGreaterThanOrEqual(d);
        expect(distanceAfter(C, s - 0.05, RATINGS, v0)).toBeLessThanOrEqual(d);
      }
    }
  });

  it("monotone in E (a larger E never sooner), in v0 (a larger v0 never later), and never sooner than TOP at the same E", () => {
    for (const qbY of [UC_QB, -5]) {
      const b = bookAt(qbY);
      for (const tick of [0, 0.5, 1.5, 3]) {
        for (const d of [1, 2.2, 4, 8]) {
          const q = b.qbAt(tick);
          const place = { x: q.x + 0.3, y: q.y + d };
          for (const v0 of [0, 0.8, 2, 5]) {
            let last = 0;
            for (const e of [-1, -0.5, 0, 0.5, 1, 2]) {
              const s = b.feltSeconds(tick, place, RATINGS, e, v0);
              expect(s).toBeGreaterThanOrEqual(last);
              expect(s).toBeGreaterThanOrEqual(b.feltSeconds(tick, place, RATINGS, e));
              expect(b.feltSeconds(tick, place, RATINGS, e, v0 + 1)).toBeLessThanOrEqual(s);
              last = s;
            }
          }
        }
      }
    }
  });

  it("a man covered by a negative E reads 0, and one who never gets there reads the horizon's value", () => {
    const b = bookAt(-5);
    const q = b.qbAt(3);
    expect(b.feltSeconds(3, { x: q.x, y: q.y + 0.5 }, RATINGS, -1, 0)).toBe(0);
    expect(b.feltSeconds(3, { x: 100, y: 0 }, RATINGS, 0, 0)).toBe(4);
  });

  it("the under-center snap fixture at E = 0, -0.5 and -1, beside TOP at 2", () => {
    const b = bookAt(UC_QB);
    const got = [0, -0.5, -1].map((e) => b.feltSeconds(0, UC_MAN, RATINGS, e, 0));
    expect(got).toEqual([0.9, 0.7, 0.6]);
    expect(b.feltSeconds(0, UC_MAN, RATINGS, 2)).toBe(0.4);
  });
});

describe("AM-24: the pace, from the pile as it was on the previous frame", () => {
  const rusher = playerId("c");
  const pace = (b: PlacesBook, t: number, snapX = 0): number => b.paceToward(rusher, snapX, t, 0.5, b.rusherPlace(snapX, t, rusher));

  it("is 0 with no pile recorded: the snap and his first tick in a block", () => {
    const b = bookAt(-5);
    expect(pace(b, 0)).toBe(0);
    expect(pace(b, 1.5)).toBe(0);
  });

  it("is the pile's movement toward him over the last tick, per second, floored at 0", () => {
    const b = bookAt(-5);
    b.recordPile(rusher, 0, 0.5);
    // Over the ball every place is on x = 0, so the line to him is straight back.
    const moved = b.pilePlace(0, 0.5, rusher).y - b.pilePlace(0, 1, rusher).y;
    expect(moved).toBeGreaterThan(0);
    expect(pace(b, 1)).toBeCloseTo(moved / 0.5, 12);
    // A tackle's pile driven past his depth, then driven on, is moving away from him.
    const past = bookAt(-5);
    const wide = playerId("t");
    past.addPush(wide, 10);
    past.recordPile(wide, 3, 3.5);
    past.addPush(wide, 1);
    expect(past.paceToward(wide, 3, 4, 0.5, past.rusherPlace(3, 4, wide))).toBe(0);
  });

  it("a push added after the frame counts as movement: the recorded pile is not recomputed", () => {
    const b = bookAt(-5);
    b.recordPile(rusher, 0, 3.5);
    expect(pace(b, 4)).toBe(0);
    b.addPush(rusher, 0.6);
    expect(pace(b, 4)).toBeCloseTo(1.2, 12);
    const q = b.qbAt(4);
    const place = b.rusherPlace(0, 4, rusher);
    expect(Math.hypot(place.x - q.x, place.y - q.y)).toBeGreaterThan(0);
    expect(b.feltSeconds(4, place, RATINGS, 0, pace(b, 4))).toBeLessThanOrEqual(b.feltSeconds(4, place, RATINGS, 0, 0));
  });

  it("is 0 after a shed or a reset, a tick missed, and on a new pile", () => {
    const b = bookAt(-5);
    b.recordPile(rusher, 0, 0.5);
    expect(pace(b, 1.5)).toBe(0);
    expect(pace(b, 1, 1.2)).toBe(0);
    expect(pace(b, 1)).toBeGreaterThan(0);
    b.forgetPile(rusher);
    expect(pace(b, 1)).toBe(0);
  });
});

describe("AM-24: the leaf, P29 lifted", () => {
  it("P29 is true: PACE plays by the default petitions, and a set that withholds it is refused", () => {
    expect(P29_IN_CONTRACTS).toBe(true);
    const pace = pressureOf({ feltStart: "PACE" });
    expect(GRANTED_S7_L.P29).toBeUndefined();
    expect(refusal(pace, GRANTED_S7_L)).toBe("");
    expect(() => pocketRulesOf(pace)).not.toThrow();
    expect(refusal(pace, { ...GRANTED_S7_L, P29: false })).toContain("petition P29");
  });

  it("no start value carries the key, TOP needs no petition, and a bad value is refused", () => {
    expect(Object.keys(PLACES_PRESSURE_START)).not.toContain("feltStart");
    expect(refusal(pressureOf({ feltStart: "TOP" }), GRANTED_S7_L)).toBe("");
    expect(refusal(pressureOf({ feltStart: "FAST" as never }))).toContain("pocket.places.pressure.feltStart");
  });

  it("the extra yards: positive under TOP, any finite number in [-1, 2] under PACE", () => {
    for (const feltExtraYards of [-1, -0.5, 0]) {
      expect(refusal(pressureOf({ feltExtraYards }))).toContain("pocket.places.pressure.feltExtraYards");
      expect(refusal(pressureOf({ feltExtraYards, feltStart: "TOP" }))).toContain("pocket.places.pressure.feltExtraYards");
    }
    for (const feltExtraYards of [-1, -0.5, 0, 2]) expect(refusal(pressureOf({ feltStart: "PACE", feltExtraYards }))).toBe("");
    for (const feltExtraYards of [-1.01, 2.01, Number.NaN, Number.NEGATIVE_INFINITY]) {
      expect(refusal(pressureOf({ feltStart: "PACE", feltExtraYards }))).toContain("pocket.places.pressure.feltExtraYards");
    }
    expect(refusal(pressureOf({ feltExtraYards: 3 }))).toBe("");
  });
});

describe("AM-24: plays", () => {
  const stream = (tunables: Tunables, build: (typeof PASS_FIXTURES)[number][1], seed: string, petitions: ContractPetitions, under: boolean): readonly MatchEventEnvelope[] => {
    const { state, calls } = build();
    const picture: PlayCalls = { ...calls, snap: pictureWithBlockersFor(state, calls, { ballX: 0 }) };
    const placed = under ? withPileInFront(picture) : picture;
    return playS7(state, withDeclaredAlignments(state, placed, tunables), seed, tunables, petitions).stream;
  };
  const tree = (over: Partial<PlacesPressureTunables>): Tunables => placesTree(["pressure", "push"], { push: PLACES_PUSH_START, pressure: { ...PLACES_PRESSURE_START, ...over } });
  const all = (tunables: Tunables, petitions: ContractPetitions): string[] =>
    PASS_FIXTURES.flatMap(([name, build]) => [false, true].flatMap((under) => ["a", "b", "c"].map((s) => JSON.stringify(stream(tunables, build, `pace-${name}-${s}`, petitions, under)))));

  it("TOP written out plays the stream of the key left out, byte for byte", () => {
    expect(all(tree({ feltStart: "TOP" }), GRANTED_S7_L)).toEqual(all(tree({}), GRANTED_S7_L));
  });

  it("PACE is deterministic and changes what is felt", () => {
    const pace = tree({ feltStart: "PACE", feltExtraYards: 0 });
    const first = all(pace, GRANTED_P29);
    expect(all(pace, GRANTED_P29)).toEqual(first);
    expect(first).not.toEqual(all(tree({}), GRANTED_S7_L));
  });
});
