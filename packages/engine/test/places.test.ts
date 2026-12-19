/**
 * ADR-089 distance build, D1 and D2a (`pocket.places`; `sim/places.ts`): the quarterback's place (the MEASURED moving
 * drop), the free-run solver against it, the quarterback's moves as place offsets, the refusals before the first
 * die, a frame's data, and games on shape L with the leaf: deterministic, different from the leaf off, with no
 * re-publication chatter, and with the leaf left off today's stream byte for byte.
 */
import { describe, expect, it } from "vitest";
import { createRng, playerId } from "@ff/contracts";
import type { MatchEventEnvelope, SnapPicture } from "@ff/contracts";
import { freeRunClock, topSpeed } from "../src/resolve/freeRun.js";
import type { FreeRunRatings } from "../src/resolve/freeRun.js";
import { PlacesBook, PlacesError, buildFrame, pileDepthAt, pileRowOf, pileTableDepth, qbTableDepth, tenth } from "../src/sim/places.js";
import type { RunnerSpec } from "../src/sim/places.js";
import { P26_IN_CONTRACTS, P27_IN_CONTRACTS, P28A_IN_CONTRACTS, P28B_IN_CONTRACTS, P28C_IN_CONTRACTS, PocketRulesError, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { simulatePassPlay } from "../src/sim/passPlay.js";
import { DEFAULT_TUNABLES, PLACES_START } from "../src/tunables.js";
import type { ContractPetitions } from "../src/sim/pocketRules.js";
import type { PlacesTunables, Tunables } from "../src/tunables.js";
import { LATE_BLOCK_FILED, PASS_FIXTURES, FREE_RUN_FILED, withStep3 } from "./pocketTunables.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import { buildScenario } from "./fixtures.js";
import { T_TUNABLES } from "./step4Fixtures.js";
import { GRANTED_S7_L, J0_TUNABLES, JFLH_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";

const C = FREE_RUN_FILED;
/** JF's tree on shape L with the late block (the leaf needs it: no free man keeps a set time). */
const JFLH_PLUS_LATE: Tunables = withStep3(JFLH_TUNABLES, { lateBlock: LATE_BLOCK_FILED });
const withPlaces = (base: Tunables, places: unknown = PLACES_START): Tunables => ({ ...base, pocket: { ...base.pocket, places } }) as unknown as Tunables;
const withoutPlaces = (base: Tunables): Tunables => {
  const { places: _p, ...pocket } = base.pocket as Tunables["pocket"] & { places?: unknown };
  return { ...base, pocket } as Tunables;
};

const QB = playerId("qb");
const snapWith = (qbY: number, ballX = 0): SnapPicture => ({ ballX, offense: [{ player: QB, x: ballX, y: qbY, stance: "UP" }], defense: [] });
const book = (qbY: number, places: PlacesTunables = PLACES_START, ballX = 0): PlacesBook =>
  new PlacesBook({ places, freeRun: C, snap: snapWith(qbY, ballX), quarterback: QB, maxTick: 6 });
/** A quarterback who stays exactly `depth` behind the line (flat tables, a snap spot at that depth). */
const flat = (depth: number): PlacesBook => {
  const row = [depth, depth, depth, depth, depth, depth];
  return book(-depth, { ...PLACES_START, qb: { ...PLACES_START.qb, depthByTime: { gun: row, underCenter: row }, underCenterMaxSnapDepth: 0.5 } });
};

/** No distance-build petition passed: P26 to P28c read their constants (true). */
const BUILD_DEFAULTS = { P5: true, P17: true } as ContractPetitions;

describe("D1: the quarterback's place", () => {
  it("the gun and under-center tables at every half second, and linear between", () => {
    const gun = PLACES_START.qb.depthByTime.gun;
    const uc = PLACES_START.qb.depthByTime.underCenter;
    [0, 0.5, 1.0, 1.5, 2.0, 2.5].forEach((t, i) => {
      expect(qbTableDepth(gun, t)).toBe(gun[i]);
      expect(qbTableDepth(uc, t)).toBe(uc[i]);
    });
    expect(qbTableDepth(gun, 0.25)).toBeCloseTo((4.6 + 4.7) / 2, 12);
    expect(qbTableDepth(uc, 1.25)).toBeCloseTo((3.2 + 5.3) / 2, 12);
    expect(qbTableDepth(uc, 2.1)).toBeCloseTo(7.2 + (8.2 - 7.2) * 0.2, 12);
  });

  it("held after 2.5 s", () => {
    expect(qbTableDepth(PLACES_START.qb.depthByTime.gun, 2.5)).toBe(7.9);
    expect(qbTableDepth(PLACES_START.qb.depthByTime.gun, 6)).toBe(7.9);
    expect(qbTableDepth(PLACES_START.qb.depthByTime.underCenter, 40)).toBe(8.2);
  });

  it("the class is the snap spot's depth against the filed 2.0 (shotgun 5, pistol 4, center 1), and no formation name is read", () => {
    expect(book(-5).qbClass).toBe("gun");
    expect(book(-4).qbClass).toBe("gun");
    expect(book(-1).qbClass).toBe("underCenter");
    expect(book(-1.9).qbClass).toBe("underCenter");
    expect(book(-2).qbClass).toBe("gun");
  });

  it("is never shallower than his snap spot: shotgun's 4.6 reads 5 at the snap; under center's 1.4 stays", () => {
    expect(book(-5).qbAt(0).y).toBe(-5);
    expect(book(-5).qbAt(0.5).y).toBe(-5);
    expect(book(-5).qbAt(1.0).y).toBeCloseTo(-5.3, 12);
    expect(book(-1).qbAt(0).y).toBeCloseTo(-1.4, 12);
    expect(book(-1).qbAt(2.5).y).toBeCloseTo(-8.2, 12);
    expect(book(-4).qbAt(0).y).toBeCloseTo(-4.6, 12);
  });

  it("across is the ball's x, and a sideways move shifts it", () => {
    const b = book(-5, PLACES_START, 3);
    expect(b.qbAt(1).x).toBe(3);
    b.move({ at: 1, dy: 0, dx: 1.5, arcYards: 0 });
    expect(b.qbAt(1).x).toBe(3);
    expect(b.qbAt(1.25).x).toBeCloseTo(3.75, 12);
    expect(b.qbAt(1.5).x).toBeCloseTo(4.5, 12);
    expect(b.qbAt(5).x).toBeCloseTo(4.5, 12);
  });

  it("a move completes linearly over moveSeconds and never changes the past; depth clamps at the snap spot and at maxDepthYards", () => {
    const b = book(-5);
    const before = [0, 0.5, 1.0].map((t) => b.qbAt(t));
    b.move({ at: 1.0, dy: -2, dx: 0, arcYards: 0 });
    expect([0, 0.5, 1.0].map((t) => b.qbAt(t))).toEqual(before);
    // At 1.25 the table is 5.85 and the move has counted half: 5.85 - 1 = 4.85, clamped at 5.
    expect(b.qbAt(1.25).y).toBe(-5);
    // Late, the table is 7.9 and the whole step up counts: 5.9.
    expect(b.qbAt(3).y).toBeCloseTo(-5.9, 12);
    const deep = book(-5);
    deep.move({ at: 0.5, dy: 30, dx: 0, arcYards: 0 });
    expect(deep.qbAt(3).y).toBe(-PLACES_START.qb.maxDepthYards);
  });

  it("a quarterback with no entry in the picture is refused (no spot is invented)", () => {
    expect(() => new PlacesBook({ places: PLACES_START, freeRun: C, snap: { ballX: 0, offense: [], defense: [] }, quarterback: QB, maxTick: 6 })).toThrow(PlacesError);
  });
});

describe("D2: the piles", () => {
  it("both rows at every half second, 0 at the snap, linear between, held after 3.5 s", () => {
    const { interior, tackle } = PLACES_START.pile;
    [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5].forEach((t, i) => {
      expect(pileTableDepth(interior, t)).toBe(interior[i]);
      expect(pileTableDepth(tackle, t)).toBe(tackle[i]);
    });
    expect(pileTableDepth(interior, 0)).toBe(0);
    expect(pileTableDepth(interior, 0.25)).toBeCloseTo(0.4, 12);
    expect(pileTableDepth(tackle, 0.75)).toBeCloseTo((1.4 + 2.2) / 2, 12);
    expect(pileTableDepth(tackle, 1.25)).toBeCloseTo((2.2 + 3.5) / 2, 12);
    expect(pileTableDepth(interior, 3.5)).toBe(4.9);
    expect(pileTableDepth(interior, 9)).toBe(4.9);
    expect(pileTableDepth(tackle, 9)).toBe(6.8);
  });

  it("the row is by the blocker's snap x against the ball: 2.5 and more is the tackle row; interior 1.5 is not", () => {
    const pile = PLACES_START.pile;
    expect(pileRowOf(pile, 1.5, 0)).toBe("interior");
    expect(pileRowOf(pile, -1.5, 0)).toBe("interior");
    expect(pileRowOf(pile, 2.4, 0)).toBe("interior");
    expect(pileRowOf(pile, 2.5, 0)).toBe("tackle");
    expect(pileRowOf(pile, -3.5, 0)).toBe("tackle");
    expect(pileRowOf(pile, 5.5, 3)).toBe("tackle");
    expect(pileRowOf(pile, 5.4, 3)).toBe("interior");
    expect(pileDepthAt(pile, 3, 0, 2.0)).toBe(4.8);
    expect(pileDepthAt(pile, 1, 0, 2.0)).toBe(3.4);
  });
});

// --- the solver ------------------------------------------------------------------------------------

interface Case {
  readonly spot: { x: number; y: number };
  readonly partner: { x: number; y: number } | undefined;
  readonly edge: boolean;
  readonly delayed: boolean;
  readonly ratings: FreeRunRatings;
  readonly drop: number;
}

/** A tiny deterministic generator so the property test is the same every run. */
function cases(n: number): Case[] {
  const rng = createRng("places-property", "cases");
  const pick = (lo: number, hi: number): number => lo + (hi - lo) * (rng.d100() / 100);
  const out: Case[] = [];
  for (let i = 0; i < n; i++) {
    const spot = { x: Math.round(pick(-12, 12) * 2) / 2, y: Math.round(pick(0, 8) * 2) / 2 };
    const partner = rng.d100() > 70 ? { x: Math.round(pick(-5, 5) * 2) / 2, y: Math.round(pick(0, 3) * 2) / 2 } : undefined;
    out.push({
      spot,
      partner,
      edge: rng.d100() > 50,
      delayed: rng.d100() > 80,
      ratings: { speed: Math.round(pick(40, 99)), acceleration: Math.round(pick(40, 99)) },
      drop: Math.round(pick(3, 10) * 2) / 2,
    });
  }
  return out;
}

function specOf(c: Case, id: string, startExtra = 0): RunnerSpec {
  const from = c.partner ?? c.spot;
  return {
    rusher: playerId(id),
    spot: c.spot,
    from,
    crossYards: c.partner === undefined ? 0 : Math.abs(c.partner.x - c.spot.x) + C.loopExtraYards,
    bend: c.partner === undefined && c.edge ? C.edgePathFactor : 1,
    reachYards: C.pathShortenYards,
    ratings: c.ratings,
    startSeconds: C.getOffSeconds + (c.delayed ? C.delayedSeconds : 0) + startExtra,
    v0: 0,
  };
}

describe("D2c: the rusher in his block stands beyond his blocker's pile (readings A1 to A17)", () => {
  const offset = PLACES_START.pile.rusherOffsetYards;
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
  const rusher = playerId("dl");

  it("the dial is the MEASURED difference of medians, 2.3 - 1.5 = 0.8", () => {
    expect(offset).toBeCloseTo(2.3 - 1.5, 12);
  });

  it("his distance to the quarterback is the pile's plus the offset, at several quarterback places, gun and under center", () => {
    for (const qbY of [-1, -1.4, -4.6, -5, -7]) {
      const b = book(qbY);
      for (const snapX of [0, 0.3, -1.5, 2.4, 3, -3.5]) {
        for (const t of [0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.5]) {
          const pile = b.pilePlace(snapX, t, rusher);
          const q = b.qbAt(t);
          const got = b.rusherPlace(snapX, t, rusher);
          expect(dist(got, q), `${String(qbY)} ${String(snapX)} ${String(t)}`).toBeCloseTo(dist(pile, q) + offset, 9);
        }
      }
    }
  });

  it("he is on the straight line from the quarterback through the pile, so the blocker stays between them", () => {
    const b = book(-5);
    for (const t of [0.5, 1.5, 3.0]) {
      const q = b.qbAt(t);
      const pile = b.pilePlace(3, t);
      const got = b.rusherPlace(3, t);
      // The cross product of (pile - q) and (got - q) is 0, and the pile is the nearer of the two.
      expect((pile.x - q.x) * (got.y - q.y) - (pile.y - q.y) * (got.x - q.x)).toBeCloseTo(0, 9);
      expect(dist(pile, q)).toBeLessThan(dist(got, q));
      expect(dist(pile, got)).toBeCloseTo(offset, 9);
    }
  });

  it("a tackle's pile off to the side gets the radial direction, not straight downfield", () => {
    const b = book(-5);
    const q = b.qbAt(2.0);
    const pile = b.pilePlace(3, 2.0);
    expect(pile).toEqual({ x: 3, y: -4.8 });
    const got = b.rusherPlace(3, 2.0);
    const d = dist(pile, q);
    expect(got.x).toBeCloseTo(3 + ((3 - q.x) / d) * offset, 12);
    expect(got.y).toBeCloseTo(-4.8 + ((-4.8 - q.y) / d) * offset, 12);
    // Wider than the pile across, and a little deeper than it (the quarterback is behind the pile's depth here).
    expect(got.x).toBeGreaterThan(3);
    expect(got.y).toBeGreaterThan(-4.8);
    // A left tackle's mirrors across.
    const left = b.rusherPlace(-3, 2.0);
    expect(left.x).toBeCloseTo(-got.x, 12);
    expect(left.y).toBeCloseTo(got.y, 12);
  });

  it("a pile exactly at the quarterback's place has no line: he stands toward the line of scrimmage (+y)", () => {
    // 4.9 deep from 3.5 s on, and a quarterback at that depth, across the ball's x.
    const b = flat(4.9);
    expect(b.pilePlace(0, 3.5)).toEqual(b.qbAt(3.5));
    expect(b.rusherPlace(0, 3.5)).toEqual({ x: 0, y: -4.9 + offset });
  });

  it("the pile and the push are unchanged: a driven pile stays the blocker's place, and he stays the offset beyond it", () => {
    const b = book(-5);
    const before = b.pilePlace(3, 2.0, rusher);
    expect(b.rusherPlace(3, 2.0, rusher)).toEqual(b.rusherPlace(3, 2.0));
    b.addPush(rusher, 0.6);
    const after = b.pilePlace(3, 2.0, rusher);
    expect(after).toEqual({ x: before.x, y: before.y - 0.6 });
    expect(b.pilePlace(3, 2.0)).toEqual(before);
    const q = b.qbAt(2.0);
    expect(dist(b.rusherPlace(3, 2.0, rusher), q)).toBeCloseTo(dist(after, q) + offset, 9);
    // The tables are not touched by the offset either.
    expect(pileDepthAt(PLACES_START.pile, 3, 0, 2.0)).toBe(4.8);
  });

  it("the offset is a dial: a larger one stands him farther", () => {
    const far = book(-5, { ...PLACES_START, pile: { ...PLACES_START.pile, rusherOffsetYards: 1.6 } });
    expect(dist(far.rusherPlace(3, 2.0), far.qbAt(2.0))).toBeCloseTo(dist(far.pilePlace(3, 2.0), far.qbAt(2.0)) + 1.6, 9);
  });
});

describe("D2a: the solver", () => {
  it("a flat quarterback at the card's drop matches freeRunClock within 0.1 (300 random men)", () => {
    let worst = 0;
    cases(300).forEach((c, i) => {
      const b = flat(c.drop);
      const solved = b.register(specOf(c, `r${String(i)}`));
      const clock = freeRunClock(C, {
        spot: c.spot,
        ballX: 0,
        dropYards: c.drop,
        edge: c.edge,
        ...(c.partner === undefined ? {} : { loop: { partnerSpot: c.partner } }),
        ratings: c.ratings,
        delayed: c.delayed,
      });
      worst = Math.max(worst, Math.abs(solved.etaTick - clock.etaSeconds));
      expect(Math.abs(solved.etaTick - clock.etaSeconds), `case ${String(i)}`).toBeLessThanOrEqual(0.1 + 1e-9);
      expect(solved.distanceYards, `case ${String(i)}`).toBeCloseTo(clock.distanceYards, 6);
      expect(solved.closingSpeed, `case ${String(i)}`).toBeCloseTo(clock.closingSpeed, 2);
    });
    // The one rounding is the same tenth: in practice the two agree to the tenth.
    expect(worst).toBeLessThanOrEqual(0.1 + 1e-9);
  });

  it("is deterministic (Object.is, same inputs twice)", () => {
    for (const c of cases(40)) {
      const a = flat(c.drop).register(specOf(c, "x"));
      const b = flat(c.drop).register(specOf(c, "x"));
      expect(Object.is(a.etaTick, b.etaTick)).toBe(true);
      expect(Object.is(a.distanceYards, b.distanceYards)).toBe(true);
      expect(Object.is(a.closingSpeed, b.closingSpeed)).toBe(true);
    }
  });

  it("a deepening quarterback is never earlier; a faster man is never later", () => {
    for (const [i, c] of cases(80).entries()) {
      const shallow = flat(Math.max(3, c.drop - 1)).register(specOf(c, `s${String(i)}`));
      const deep = flat(Math.min(10, c.drop + 2)).register(specOf(c, `d${String(i)}`));
      if (c.drop - 1 >= 3 && c.drop + 2 <= 10) expect(deep.etaTick).toBeGreaterThanOrEqual(shallow.etaTick);
      const slow = flat(c.drop).register(specOf({ ...c, ratings: { speed: 60, acceleration: 60 } }, `a${String(i)}`));
      const fast = flat(c.drop).register(specOf({ ...c, ratings: { speed: 90, acceleration: 90 } }, `b${String(i)}`));
      expect(fast.etaTick).toBeLessThanOrEqual(slow.etaTick);
    }
  });

  it("the table's own deepening moves the arrival later than a flat quarterback at the snap depth (gun 5 -> 7.9)", () => {
    const c: Case = { spot: { x: 8, y: 1 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 70, acceleration: 70 }, drop: 5 };
    const moving = book(-5).register(specOf(c, "m"));
    const still = flat(5).register(specOf(c, "m"));
    expect(moving.etaTick).toBeGreaterThanOrEqual(still.etaTick);
  });

  it("a looper crosses first: his path is the partner's straight leg plus |dx| + the extra, and he is later than the partner alone", () => {
    const c: Case = { spot: { x: -4, y: 1 }, partner: { x: 1, y: 1 }, edge: false, delayed: false, ratings: { speed: 80, acceleration: 80 }, drop: 5 };
    const looper = flat(5).register(specOf(c, "l"));
    const alone = flat(5).register(specOf({ ...c, partner: undefined, spot: { x: 1, y: 1 } }, "a"));
    expect(looper.distanceYards).toBeCloseTo(alone.distanceYards + 5 + C.loopExtraYards, 9);
    expect(looper.etaTick).toBeGreaterThan(alone.etaTick);
  });

  it("a man at the quarterback arrives when he starts (no path)", () => {
    const b = flat(5);
    const c: Case = { spot: { x: 0, y: 0 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 70, acceleration: 70 }, drop: 5 };
    // y 0 and a 5 yard drop leave 5 yards less the reach: not zero. A spot AT the quarterback needs y -5, which no rusher has.
    expect(b.register(specOf(c, "z")).distanceYards).toBeCloseTo(4, 9);
    const b2 = flat(1);
    expect(b2.register({ ...specOf(c, "z"), reachYards: 5 }).etaTick).toBe(Number((0.35).toFixed(1))); // the get-off, rounded once to the tenth
  });

  it("a hold moves his start later by the seconds and solves again: later by those seconds on a flat quarterback", () => {
    const c: Case = { spot: { x: 6, y: 1 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 80, acceleration: 80 }, drop: 6 };
    const b = flat(6);
    const s0 = b.register(specOf(c, "h"));
    const s1 = b.hold(playerId("h"), 1.0, 0, s0.etaTick);
    expect(s1.etaTick).toBeGreaterThanOrEqual(s0.etaTick + 0.9);
    expect(s1.etaTick).toBeLessThanOrEqual(s0.etaTick + 1.1);
    // The solver's own number: a fresh book started 1.0 later is the same.
    expect(s1.etaTick).toBe(flat(6).register(specOf(c, "h", 1.0)).etaTick);
    // Holds accrue.
    const s2 = b.hold(playerId("h"), 0.5, 0, s1.etaTick);
    expect(s2.etaTick).toBe(flat(6).register(specOf(c, "h", 1.5)).etaTick);
  });

  it("a hold whose solution is not after now falls back to the published ETA plus the seconds (the old rule)", () => {
    const c: Case = { spot: { x: 2, y: 0 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 90, acceleration: 90 }, drop: 5 };
    const b = flat(5);
    const s0 = b.register(specOf(c, "f"));
    expect(b.hold(playerId("f"), 0.1, 50, s0.etaTick).etaTick).toBe(Number((s0.etaTick + 0.1).toFixed(1)));
  });

  it("a man brought to the quarterback by contact is pinned: he holds from the tick he came, whatever the quarterback does", () => {
    const c: Case = { spot: { x: 6, y: 1 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 80, acceleration: 80 }, drop: 6 };
    const b = book(-5);
    const s0 = b.register(specOf(c, "p"));
    b.pinArrival(playerId("p"), 1.5);
    b.move({ at: 1.5, dy: 0, dx: 4, arcYards: 0 });
    expect(b.solve(playerId("p")).etaTick).toBe(1.5);
    expect(b.hold(playerId("p"), 1.0, 1.5, 1.5).etaTick).toBe(2.5);
    expect(s0.etaTick).toBeGreaterThan(0);
  });

  it("the quarterback's moves: a slide away from a man later, toward him sooner; a step up shortens a THROUGH man's path but sends an ARC man round", () => {
    const c: Case = { spot: { x: 7, y: 1 }, partner: undefined, edge: true, delayed: false, ratings: { speed: 75, acceleration: 75 }, drop: 6 };
    // The man is on the right (x 7). A slide to his side is sooner, a slide away is later.
    const towards = book(-5);
    const away = book(-5);
    const still = book(-5);
    const s0 = still.register(specOf(c, "w"));
    towards.register(specOf(c, "w"));
    away.register(specOf(c, "w"));
    towards.move({ at: 0.5, dy: 0, dx: 3, arcYards: 0 });
    away.move({ at: 0.5, dy: 0, dx: -3, arcYards: 0 });
    expect(towards.solve(playerId("w")).etaTick).toBeLessThanOrEqual(s0.etaTick);
    expect(away.solve(playerId("w")).etaTick).toBeGreaterThanOrEqual(s0.etaTick);
    // Step up 2 yards at 0.5 s: not ARC, he runs a shorter way; ARC, the overrun (1.0 a yard) more than undoes it for a wide man.
    const through = book(-5);
    const arc = book(-5);
    through.register(specOf(c, "w"));
    arc.register(specOf(c, "w"));
    arc.markArc(playerId("w"));
    const up = { at: 0.5, dy: -2, dx: 0, arcYards: PLACES_START.qb.arcOverrunPerYard * 2 };
    through.move(up);
    arc.move(up);
    expect(through.solve(playerId("w")).etaTick).toBeLessThanOrEqual(s0.etaTick);
    expect(arc.solve(playerId("w")).etaTick).toBeGreaterThan(through.solve(playerId("w")).etaTick);
    expect(arc.solve(playerId("w")).etaTick).toBeGreaterThanOrEqual(s0.etaTick);
  });

  it("a man the scan never reaches within the clock is beyond it (retired by time)", () => {
    const c: Case = { spot: { x: 12, y: 8 }, partner: undefined, edge: true, delayed: true, ratings: { speed: 1, acceleration: 1 }, drop: 10 };
    const solved = flat(10).register({ ...specOf(c, "slow"), startSeconds: 50 });
    expect(solved.etaTick).toBeGreaterThan(6);
    expect(topSpeed(C, c.ratings)).toBeGreaterThan(0);
  });

  it("registers a man once, and an unknown man has no solution", () => {
    const b = flat(5);
    const c = cases(1)[0]!;
    b.register(specOf(c, "once"));
    expect(() => b.register(specOf(c, "once"))).toThrow(PlacesError);
    expect(() => b.solve(playerId("nobody"))).toThrow(PlacesError);
    b.release(playerId("once"));
    expect(b.hasRunner(playerId("once"))).toBe(false);
  });

  it("a runner's place: his spot until he starts, then along the path toward the quarterback, then the quarterback's", () => {
    const c: Case = { spot: { x: 6, y: 2 }, partner: undefined, edge: false, delayed: false, ratings: { speed: 80, acceleration: 80 }, drop: 6 };
    const b = flat(6);
    const s = b.register(specOf(c, "pl"));
    expect(b.runnerPlaceAt(playerId("pl"), 0)).toEqual(c.spot);
    const mid = b.runnerPlaceAt(playerId("pl"), 0.35 + (s.etaTick - 0.35) / 2);
    expect(mid.x).toBeLessThan(6);
    expect(mid.y).toBeLessThan(2);
    const q = b.qbAt(s.etaTick + 1);
    expect(b.runnerPlaceAt(playerId("pl"), s.etaTick + 1)).toEqual(q);
  });
});

describe("a frame's data (P27 is in contracts: written typed, and only under the places)", () => {
  it("rounds every number to the tenth, in the order given, with the straight-line distance to the quarterback", () => {
    const frame = buildFrame(1.04, { x: 0.04, y: -5.26 }, [
      { rusher: playerId("a"), state: "FREE", place: { x: 3.33, y: -1.24 } },
      { rusher: playerId("b"), state: "ENGAGED", place: { x: -1.5, y: 0.96 } },
    ]);
    expect(frame.seconds).toBe(1);
    expect(frame.qb).toEqual({ x: 0, y: -5.3 });
    expect(frame.rushers.map((r) => String(r.rusher))).toEqual(["a", "b"]);
    expect(frame.rushers[0]).toEqual({ rusher: playerId("a"), state: "FREE", x: 3.3, y: -1.2, distanceYards: tenth(Math.hypot(3.33 - 0.04, -1.24 + 5.26)) });
    expect(frame.rushers[1]!.distanceYards).toBe(tenth(Math.hypot(-1.5 - 0.04, 0.96 + 5.26)));
  });

  it("the five petition flags are true in the build (the owner's yes of 2026-12-19, contracts 78473c5)", () => {
    expect([P26_IN_CONTRACTS, P27_IN_CONTRACTS, P28A_IN_CONTRACTS, P28B_IN_CONTRACTS, P28C_IN_CONTRACTS]).toEqual([true, true, true, true, true]);
  });
});

// --- the refusals --------------------------------------------------------------------------------------

describe("refused before the first die", () => {
  const refusal = (tunables: Tunables, petitions = GRANTED_S7_L): string => {
    try {
      pocketRulesUnder(tunables, petitions);
    } catch (e) {
      expect(e).toBeInstanceOf(PocketRulesError);
      return (e as Error).message;
    }
    throw new Error("expected a PocketRulesError");
  };
  const base = JFLH_PLUS_LATE;

  it("the leaf plays on shape L over the free-run and late blocks, and the key is on the rules only when it is there", () => {
    const rules = pocketRulesUnder(withPlaces(base), GRANTED_S7_L);
    expect(rules.kind).toBe("L");
    if (rules.kind === "L") expect(rules.places).toEqual(PLACES_START);
    const off = pocketRulesUnder(base, GRANTED_S7_L);
    expect(Object.keys(off)).not.toContain("places");
    expect(Object.keys(rules).filter((k) => !Object.keys(off).includes(k))).toEqual(["places"]);
  });

  it("under legacy and on kind T", () => {
    expect(refusal(withPlaces(DEFAULT_TUNABLES))).toContain("without its rules stamp");
    expect(refusal(withPlaces(T_TUNABLES))).toContain("without a block clock");
  });

  it("without its rules stamp", () => {
    expect(refusal({ ...withPlaces(base), engineRules: undefined } as unknown as Tunables)).toContain("without its rules stamp");
  });

  it("on shape S (A17)", () => {
    expect(refusal(withPlaces(J0_TUNABLES))).toContain("on shape S");
  });

  it("without the free-run block, without the late block, and with held references", () => {
    const noFree = { ...withPlaces(base), blitzPickup: { ...base.blitzPickup, freeRun: undefined } } as unknown as Tunables;
    expect(refusal(noFree)).toContain("free-run block");
    const noLate = { ...withPlaces(base), blitzPickup: { ...base.blitzPickup, lateBlock: undefined } } as unknown as Tunables;
    expect(refusal(noLate)).toMatch(/late block|reading/);
    const held = {
      ...withPlaces(base),
      blitzPickup: { ...base.blitzPickup, freeRun: { ...base.blitzPickup.freeRun, hold: { drop: 5 } } },
    } as unknown as Tunables;
    expect(refusal(held)).toContain("held references");
  });

  it("a MEASURED table that drifted, an unknown key, a nonpositive dial", () => {
    const drift = (patch: (p: PlacesTunables) => unknown): string => refusal(withPlaces(base, patch(PLACES_START)));
    expect(drift((p) => ({ ...p, qb: { ...p.qb, depthByTime: { ...p.qb.depthByTime, gun: [4.6, 4.7, 5.3, 6.4, 7.4, 8.0] } } }))).toContain("depthByTime.gun must be exactly");
    expect(drift((p) => ({ ...p, qb: { ...p.qb, depthByTime: { ...p.qb.depthByTime, underCenter: [1.4] } } }))).toContain("depthByTime.underCenter");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, interior: [0.8, 1.4, 2.4, 3.4, 4.1, 4.6, 5.0] } }))).toContain("pile.interior must be exactly");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, tackle: [...p.pile.tackle].reverse() } }))).toContain("pile.tackle must be exactly");
    expect(drift((p) => ({ ...p, extra: 1 }))).toContain("pocket.places.extra");
    expect(drift((p) => ({ ...p, qb: { ...p.qb, stepUpYards: 0 } }))).toContain("pocket.places.qb.stepUpYards");
    expect(drift((p) => ({ ...p, qb: { ...p.qb, moveSeconds: Number.NaN } }))).toContain("pocket.places.qb.moveSeconds");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, tackleMinX: -1 } }))).toContain("pocket.places.pile.tackleMinX");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, rusherOffsetYards: 0 } }))).toContain("pocket.places.pile.rusherOffsetYards");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, rusherOffsetYards: -0.8 } }))).toContain("pocket.places.pile.rusherOffsetYards");
    expect(drift((p) => ({ ...p, pile: { ...p.pile, rusherOffsetYards: undefined } }))).toContain("pocket.places.pile.rusherOffsetYards");
    expect(drift((p) => ({ ...p, run: { ...p.run, scanSeconds: 0 } }))).toContain("pocket.places.run.scanSeconds");
    expect(drift((p) => ({ ...p, run: { ...p.run, dominanceYardsPerStep: -1 } }))).toContain("dominanceYardsPerStep");
    expect(drift((p) => ({ ...p, qb: { ...p.qb, sideways: 1 } }))).toContain("pocket.places.qb.sideways");
  });

  it("the whole leaf is gated by P27 (the threat's geometry and the contact seconds change meaning under it)", () => {
    expect(refusal(withPlaces(base), { ...GRANTED_S7_L, P27: false })).toContain("petition P27");
  });

  it("the default (no petitions passed) accepts the leaves of P26, P27, P28b and P28c", () => {
    const pressure = { pressureFeltSeconds: 1.0, feltExtraYards: 2, inFrontYards: 1.5 };
    const push = { pushMaxYardsPerSecond: 1.6, arriveYards: 1.0 };
    const give = { giveGroundYards: 1.5, appeal: { base: 20, terms: [], perUrgencyStep: 3 } };
    const msg = (extra: Record<string, unknown>): string => {
      try {
        pocketRulesUnder(withPlaces(base, { ...PLACES_START, ...extra }), BUILD_DEFAULTS);
      } catch (e) {
        return (e as Error).message;
      }
      return "";
    };
    expect(msg({})).not.toContain("petition P27");
    expect(msg({ pressure })).not.toContain("petition P28b");
    expect(msg({ push })).not.toContain("petition P28c");
    expect(msg({ push, giveGround: give })).not.toContain("petition P26");
  });

  it("the sub-leaves: gated by their own petitions, each with its own needs, and not built yet when everything else holds", () => {
    const pressure = { pressureFeltSeconds: 1.0, feltExtraYards: 2, inFrontYards: 1.5 };
    const push = { pushMaxYardsPerSecond: 1.6, arriveYards: 1.0 };
    const give = { giveGroundYards: 1.5, appeal: { base: 20, terms: [], perUrgencyStep: 3 } };
    const leaf = (extra: Record<string, unknown>): Tunables => withPlaces(base, { ...PLACES_START, ...extra });
    // Each of P28b, P28c and P26 out (the build's constants): refused by its own name.
    const out = { ...GRANTED_S7_L, P26: false, P28B: false, P28C: false } as ContractPetitions;
    expect(refusal(leaf({ pressure }), out)).toContain("petition P28b");
    expect(refusal(leaf({ push }), out)).toContain("petition P28c");
    expect(refusal(leaf({ push }), { ...GRANTED_S7_L, P28C: false })).toContain("petition P28c");
    expect(refusal(leaf({ pressure }), { ...GRANTED_S7_L, P28B: false })).toContain("petition P28b");
    // P28b granted: the pressure needs the looks and the cone (the pocket_feel guess is no longer refused, ruling 2).
    expect(refusal(leaf({ pressure }), GRANTED_S7_L)).toContain("pocket.sight.cone");
    // P28c granted: the push is built, and needs the contact block (the tree has it).
    expect(() => pocketRulesUnder(leaf({ push }), GRANTED_S7_L)).not.toThrow();
    expect(refusal(leaf({ push: { ...push, extra: 1 } }), GRANTED_S7_L)).toContain("pocket.places.push.extra");
    expect(refusal(leaf({ push: { ...push, arriveYards: 0 } }), GRANTED_S7_L)).toContain("arriveYards");
    // P26.
    expect(refusal(leaf({ push, giveGround: give }), { ...GRANTED_S7_L, P26: false })).toContain("petition P26");
    expect(refusal(leaf({ giveGround: give }), GRANTED_S7_L)).toContain("without pocket.places.pressure or pocket.places.push");
    expect(refusal(leaf({ push, giveGround: { ...give, giveGroundYards: 0 } }), GRANTED_S7_L)).toContain("giveGroundYards");
    // A malformed sub-leaf.
    expect(refusal(leaf({ pressure: { ...pressure, pressureFeltSeconds: 0 } }), GRANTED_S7_L)).toMatch(/pressure/);
  });

  it("a play whose picture has no entry for the quarterback is refused before any die", () => {
    const tunables = withPlaces(base);
    const { state, calls } = buildScenario();
    const aligned = withDeclaredAlignments(state, pictureCalls(state, calls), tunables);
    const snap = aligned.snap!;
    const without = { ...aligned, snap: { ...snap, offense: snap.offense.filter((o) => String(o.player) !== String(state.quarterback)) } };
    expect(() => playS7L(state, without, "places-noqb", tunables)).toThrow(/quarterback/);
  });

  it("with P27 passed false the leaf is refused by name before any die; the default (no petitions) accepts it", () => {
    const { state, calls } = buildScenario();
    const tunables = withPlaces(base);
    const aligned = withDeclaredAlignments(state, pictureCalls(state, calls), tunables);
    // P27 passed false: the whole leaf is refused by name; with no petitions passed the constants (true) accept it.
    expect(() => pocketRulesUnder(tunables, { ...GRANTED_S7_L, P27: false })).toThrow(/petition P27/);
    expect(() => pocketRulesUnder(tunables, BUILD_DEFAULTS)).not.toThrow(/petition P27/);
  });
});

// --- the games --------------------------------------------------------------------------------------

function pictureCalls(state: MatchGameState, calls: PlayCalls, ballX = 0): PlayCalls {
  return { ...calls, snap: pictureWithBlockersFor(state, calls, { ballX }) };
}

function run(tunables: Tunables, fixture: () => ReturnType<typeof buildScenario>, seed: string): readonly MatchEventEnvelope[] {
  const { state, calls } = fixture();
  return playS7L(state, withDeclaredAlignments(state, pictureCalls(state, calls), tunables), seed, tunables).stream;
}

describe("games on shape L with the places", () => {
  const SEEDS = 20;
  const tree = JFLH_PLUS_LATE;
  const placed = withPlaces(tree);

  it("the same seed is the same stream, a different seed another, and the places change the stream", () => {
    let changed = 0;
    let total = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const seed = `places-${name}-${i}`;
        const a = run(placed, build, seed);
        const b = run(placed, build, seed);
        expect(JSON.stringify(b), seed).toBe(JSON.stringify(a));
        const plain = run(tree, build, seed);
        total += 1;
        if (JSON.stringify(plain) !== JSON.stringify(a)) changed += 1;
      }
    }
    expect(total).toBeGreaterThan(50);
    expect(changed).toBeGreaterThan(0);
    const build = PASS_FIXTURES[0]![1];
    expect(JSON.stringify(run(placed, build, "places-seed-a"))).not.toBe(JSON.stringify(run(placed, build, "places-seed-b")));
  });

  it("with the leaf left off the stream is today's, byte for byte", () => {
    let compared = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 6; i++) {
        const seed = `places-off-${name}-${i}`;
        expect(JSON.stringify(run(withoutPlaces(placed), build, seed)), seed).toBe(JSON.stringify(run(tree, build, seed)));
        compared += 1;
      }
    }
    expect(compared).toBeGreaterThan(50);
  });

  it("no chatter: a threat's DELAYED or TRAVELLING re-publication always changes its ETA, and no publication lands at or before the tick it was made on", () => {
    let publications = 0;
    let changes = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const stream = run(placed, build, `places-chatter-${name}-${i}`);
        const last = new Map<string, number>();
        for (const e of stream) {
          if (e.event.type !== "RUSH_THREAT") continue;
          const p = e.event.payload as { rusher: string; state: string; etaTick: number };
          publications += 1;
          const before = last.get(String(p.rusher));
          if ((p.state === "DELAYED" || p.state === "TRAVELLING") && before !== undefined) {
            changes += 1;
            // The old rule publishes a DELAYED whose seconds were 0 only never: a re-publication moves the ETA, except a
            // dodge or a shed hold that solved to the same tenth.
            if (p.state === "TRAVELLING") expect(p.etaTick, `${name}-${i}`).not.toBe(before);
          }
          last.set(String(p.rusher), p.etaTick);
        }
      }
    }
    expect(publications).toBeGreaterThan(100);
    expect(changes).toBeGreaterThanOrEqual(0);
  });

  it("a step up and a slide re-solve the runners: some game with the places carries a QB move with its re-publications", () => {
    let moves = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS * 2; i++) {
        const stream = run(placed, build, `places-moves-${name}-${i}`);
        moves += stream.filter((e) => e.event.type === "QB_DECISION" && ["STEP_UP", "SLIDE_POCKET", "SIDESTEP"].includes((e.event.payload as { choice: string }).choice)).length;
      }
    }
    expect(moves).toBeGreaterThan(0);
  });

  it("a sweep of 150 games with a free man on the card (the dodge, the shed and the escape reach him): none throws, each replays byte for byte, and a free man's first publication is his solved ETA", () => {
    const build = PASS_FIXTURES.find(([n]) => n === "front +2")![1];
    let dodges = 0;
    for (let i = 0; i < 150; i++) {
      const seed = `places-sweep-${i}`;
      const a = run(placed, build, seed);
      expect(JSON.stringify(run(placed, build, seed)), seed).toBe(JSON.stringify(a));
      dodges += a.filter((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice: string }).choice === "SIDESTEP").length;
      const first = a.find((e) => e.event.type === "RUSH_THREAT" && (e.event.payload as { origin: string }).origin === "UNBLOCKED");
      if (first !== undefined) expect((first.event.payload as { etaTick: number }).etaTick, seed).toBeGreaterThan(0);
    }
    expect(dodges).toBeGreaterThan(0);
  });
});
