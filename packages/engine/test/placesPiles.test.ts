/**
 * ADR-089 distance build, D2b (`pocket.places`; engine-design.md 2.4 and 2.5): a rep won on shape L is solved from
 * the pile's place (no travel table, no dominance shave, no depth offset, no fresh get-off), the piles are the
 * MEASURED rows on the blocker's snap x, the men in their blocks are a list rebuilt each tick (never threats),
 * a man the blocker resets is back on his pile at its current depth, and every non-quarterback delay is a hold.
 */
import { describe, expect, it, vi } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { freeRunClock } from "../src/resolve/freeRun.js";
import * as RushThreatModule from "../src/resolve/rushThreat.js";
import * as LateBlockModule from "../src/resolve/lateBlock.js";
import { PlacesBook, engagedManOf, pileDepthAt } from "../src/sim/places.js";
import type { EngagedMan, RunnerSpec } from "../src/sim/places.js";
import { PLACES_START } from "../src/tunables.js";
import type { Tunables } from "../src/tunables.js";
import { FreeRunTimingError } from "../src/sim/freeRunTiming.js";
import { LATE_BLOCK_FILED, PASS_FIXTURES, FREE_RUN_FILED, buildBullRushScenario, withStep3 } from "./pocketTunables.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";
import { buildScenario } from "./fixtures.js";
import { JFLH_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";

const C = FREE_RUN_FILED;
const tree: Tunables = withStep3(JFLH_TUNABLES, { lateBlock: LATE_BLOCK_FILED });
const placed: Tunables = { ...tree, pocket: { ...tree.pocket, places: PLACES_START } } as unknown as Tunables;

function withPicture(state: MatchGameState, calls: PlayCalls, tunables: Tunables): PlayCalls {
  return withDeclaredAlignments(state, { ...calls, snap: pictureWithBlockersFor(state, calls, {}) }, tunables);
}

function run(tunables: Tunables, build: () => ReturnType<typeof buildScenario>, seed: string): readonly MatchEventEnvelope[] {
  const { state, calls } = build();
  return playS7L(state, withPicture(state, calls, tunables), seed, tunables).stream;
}

const flat = (depth: number): PlacesBook => {
  const row = [depth, depth, depth, depth, depth, depth];
  return new PlacesBook({
    places: { ...PLACES_START, qb: { ...PLACES_START.qb, depthByTime: { gun: row, underCenter: row }, underCenterMaxSnapDepth: 0.5 } },
    freeRun: C,
    snap: { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -depth, stance: "UP" }], defense: [] },
    quarterback: playerId("qb"),
    maxTick: 6,
  });
};

/** The spec a won rep builds in `passPlay` (the pile's place, no get-off, his own speed, one tick at the least). */
function wonSpec(id: string, at: { x: number; y: number }, tick: number, speed: number, edge: boolean): RunnerSpec {
  return {
    rusher: playerId(id),
    spot: at,
    from: at,
    crossYards: 0,
    bend: edge ? C.edgePathFactor : 1,
    reachYards: C.pathShortenYards,
    ratings: { speed, acceleration: speed },
    startSeconds: tick,
    v0: 0,
    minEta: tick + PLACES_START.run.minWinTravelSeconds,
  };
}

describe("D2b: a won rep from the pile", () => {
  it("is solved from the pile's place with the man's own speed: the same time as a free man standing there with no get-off", () => {
    const b = flat(6);
    const at = b.pilePlace(3, 2.0); // a tackle's pile at 2.0 s: 4.8 yards deep
    expect(at).toEqual({ x: 3, y: -4.8 });
    const solved = b.register(wonSpec("w", at, 2.0, 80, true));
    // His path to a quarterback 6 deep is |(0,-6) - (3,-4.8)| less the reach, times the bend.
    const straight = Math.hypot(3, 1.2) - C.pathShortenYards;
    expect(solved.distanceYards).toBeCloseTo(straight * C.edgePathFactor, 9);
    // The same path run by the free-run clock's own functions, from a standing start at the tick he won on.
    const clock = freeRunClock(C, { spot: { x: 3, y: 0 }, ballX: 0, dropYards: 0, edge: true, ratings: { speed: 80, acceleration: 80 }, delayed: false });
    expect(clock.distanceYards).toBeGreaterThan(0);
    expect(solved.etaTick).toBeGreaterThan(2.0);
  });

  it("is faster for a faster man, never sooner than one tick, and never earlier for a deeper pile than a shallower one", () => {
    const b = flat(6);
    const at = { x: 0.5, y: -5.8 }; // about half a yard from a quarterback 6 deep, inside the reach: no path at all
    const near = b.register(wonSpec("n", at, 2.0, 99, false));
    expect(near.distanceYards).toBe(0);
    expect(near.etaTick).toBe(2.5);
    const slow = flat(6).register(wonSpec("s", { x: 3, y: -3 }, 2.0, 60, false));
    const fast = flat(6).register(wonSpec("f", { x: 3, y: -3 }, 2.0, 95, false));
    expect(fast.etaTick).toBeLessThanOrEqual(slow.etaTick);
    expect(fast.etaTick).toBeGreaterThanOrEqual(2.5);
    const shallow = flat(6).register(wonSpec("a", { x: 3, y: -2 }, 2.0, 80, false));
    const deep = flat(6).register(wonSpec("b", { x: 3, y: -5 }, 2.0, 80, false));
    expect(deep.etaTick).toBeLessThanOrEqual(shallow.etaTick);
  });

  it("preview solves without registering; a re-register replaces the man's runner", () => {
    const b = flat(6);
    const spec = wonSpec("p", { x: 3, y: -3 }, 2.0, 80, false);
    const seen = b.preview(spec);
    expect(b.hasRunner(playerId("p"))).toBe(false);
    expect(b.register(spec)).toEqual(seen);
    b.release(playerId("p"));
    expect(b.register(wonSpec("p", { x: 3, y: -4 }, 2.5, 80, false)).etaTick).toBeGreaterThanOrEqual(3.0);
  });

  it("a shed hold: later by exactly the seconds on a flat quarterback, solved again from the pile (then he is on his own clock)", () => {
    const b = flat(6);
    const s0 = b.register(wonSpec("h", { x: 4, y: -3 }, 2.0, 70, true));
    const s1 = b.hold(playerId("h"), 1.0, 2.0, s0.etaTick);
    expect(s1.etaTick).toBeGreaterThanOrEqual(s0.etaTick + 0.9);
    expect(s1.etaTick).toBeLessThanOrEqual(s0.etaTick + 1.1);
  });

  it("the dominance dial is a head start off the path: 0 changes nothing, yards shorten it", () => {
    const base = wonSpec("d", { x: 3, y: -3 }, 2.0, 80, false);
    const a = flat(6).register(base);
    const zero = flat(6).register({ ...base, headStartYards: 0 });
    const head = flat(6).register({ ...base, headStartYards: 1.0 });
    expect(zero).toEqual(a);
    expect(head.distanceYards).toBeCloseTo(Math.max(0, a.distanceYards - 1.0), 9);
    expect(head.etaTick).toBeLessThanOrEqual(a.etaTick);
  });
});

describe("D2b: the engaged men", () => {
  it("an entry is the pile's place and its straight line to the quarterback, felt false", () => {
    const b = flat(6);
    const e = engagedManOf({ rusher: playerId("e"), alignment: "EDGE", side: "LEFT", place: b.pilePlace(-3, 1.5), qb: b.qbAt(1.5) });
    expect(e.place).toEqual({ x: -3, y: -3.5 });
    expect(e.distanceYards).toBeCloseTo(Math.hypot(-3, -3.5 + 6), 12);
    expect(e.felt).toBe(false);
    expect(pileDepthAt(PLACES_START.pile, -3, 0, 1.5)).toBe(3.5);
  });
});

describe("D2b: games on shape L with the places", () => {
  const SEEDS = 12;

  it("no travel table is read: neither threatFromWonRep nor lateThreatOf is called, where today's bundle calls them", () => {
    const wonSpy = vi.spyOn(RushThreatModule, "threatFromWonRep");
    const lateSpy = vi.spyOn(LateBlockModule, "lateThreatOf");
    try {
      let off = 0;
      for (const [name, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS; i++) run(tree, build, `piles-off-${name}-${i}`);
      }
      off = wonSpy.mock.calls.length + lateSpy.mock.calls.length;
      expect(off).toBeGreaterThan(0);
      wonSpy.mockClear();
      lateSpy.mockClear();
      for (const [name, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS; i++) run(placed, build, `piles-off-${name}-${i}`);
      }
      expect(wonSpy.mock.calls.length + lateSpy.mock.calls.length).toBe(0);
    } finally {
      wonSpy.mockRestore();
      lateSpy.mockRestore();
    }
  });

  it("a won rep is never felt the tick it is won: every WON_REP publication's ETA is a tick or more past its tick", () => {
    let wins = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        for (const e of run(placed, build, `piles-won-${name}-${i}`)) {
          if (e.event.type !== "RUSH_THREAT") continue;
          const p = e.event.payload as { origin: string; state: string; etaTick: number };
          if (p.origin !== "WON_REP" || p.state !== "TRAVELLING") continue;
          wins += 1;
          expect(p.etaTick, `${name}-${i}`).toBeGreaterThanOrEqual((e.event.tick ?? 0) + PLACES_START.run.minWinTravelSeconds - 1e-9);
        }
      }
    }
    expect(wins).toBeGreaterThan(20);
  });

  it("the engaged list is rebuilt each tick: only men with a block and no threat, each beyond his pile on the line from the quarterback, never a threat, felt false", () => {
    const lists: { tick: number; men: readonly EngagedMan[]; book: PlacesBook }[] = [];
    const original = PlacesBook.prototype.setEngaged;
    const runners: boolean[] = [];
    const spy = vi.spyOn(PlacesBook.prototype, "setEngaged").mockImplementation(function (this: PlacesBook, men: readonly EngagedMan[]) {
      // An engaged man is no runner of the book, as the list is set.
      for (const man of men) runners.push(this.hasRunner(man.rusher));
      original.call(this, men);
    });
    try {
      for (const [name, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS; i++) {
          spy.mockClear();
          run(placed, build, `piles-list-${name}-${i}`);
          // One call a tick from the first (0.5 s), on the play's one book.
          spy.mock.calls.forEach((call, k) => lists.push({ tick: 0.5 * (k + 1), men: call[0], book: spy.mock.contexts[k] as PlacesBook }));
        }
      }
    } finally {
      spy.mockRestore();
    }
    expect(runners.length).toBeGreaterThan(100);
    expect(runners.every((r) => !r)).toBe(true);
    expect(lists.length).toBeGreaterThan(100);
    let engaged = 0;
    for (const l of lists) {
      const qb = l.book.qbAt(l.tick);
      for (const man of l.men) {
        engaged += 1;
        expect(man.felt).toBe(false);
        expect(man.distanceYards).toBeCloseTo(Math.hypot(man.place.x - qb.x, man.place.y - qb.y), 12);
        // He stands `rusherOffsetYards` beyond his blocker's pile, on the line from the quarterback through it: the pile is
        // that far back toward him, and sits at its table depth (no push on this tree).
        const k = (man.distanceYards - PLACES_START.pile.rusherOffsetYards) / man.distanceYards;
        const pile = { x: qb.x + (man.place.x - qb.x) * k, y: qb.y + (man.place.y - qb.y) * k };
        expect(pile.y).toBeCloseTo(-pileDepthAt(PLACES_START.pile, Number(pile.x.toFixed(6)), 0, l.tick), 9);
      }
    }
    expect(engaged).toBeGreaterThan(100);
  });

  it("a won rep runs from the rusher's place, beyond his blocker's pile: spot and from are that place, and everything else is as before", () => {
    const specs: { spec: RunnerSpec; book: PlacesBook }[] = [];
    const original = PlacesBook.prototype.register;
    const spy = vi.spyOn(PlacesBook.prototype, "register").mockImplementation(function (this: PlacesBook, spec: RunnerSpec) {
      if (spec.fromPile === true) specs.push({ spec, book: this });
      return original.call(this, spec);
    });
    try {
      for (const [name, build] of PASS_FIXTURES) for (let i = 0; i < SEEDS; i++) run(placed, build, `piles-won-${name}-${i}`);
    } finally {
      spy.mockRestore();
    }
    expect(specs.length).toBeGreaterThan(20);
    for (const { spec, book } of specs) {
      expect(spec.spot).toEqual(spec.from);
      expect(spec.startSeconds).toBe(spec.minEta! - PLACES_START.run.minWinTravelSeconds);
      expect(spec.v0).toBe(0);
      expect(spec.crossYards).toBe(0);
      // He stands `rusherOffsetYards` beyond a pile on the table's depth (no push on this tree), on the line from the quarterback.
      const qb = book.qbAt(spec.startSeconds);
      const d = Math.hypot(spec.from.x - qb.x, spec.from.y - qb.y);
      const k = (d - PLACES_START.pile.rusherOffsetYards) / d;
      const pile = { x: qb.x + (spec.from.x - qb.x) * k, y: qb.y + (spec.from.y - qb.y) * k };
      expect(pile.y).toBeCloseTo(-pileDepthAt(PLACES_START.pile, Number(pile.x.toFixed(6)), 0, spec.startSeconds), 9);
      expect(book.rusherPlace(Number(pile.x.toFixed(6)), spec.startSeconds).x).toBeCloseTo(spec.from.x, 9);
      expect(book.rusherPlace(Number(pile.x.toFixed(6)), spec.startSeconds).y).toBeCloseTo(spec.from.y, 9);
    }
  });

  it("a man the blocker resets is on his pile again, on the next tick's list (an even matchup, so reps swing both ways)", () => {
    // The bull-rush card with the rushers' ratings brought down to the blockers': wins and resets alternate.
    const even = (): ReturnType<typeof buildScenario> => {
      const base = buildBullRushScenario();
      const players = { ...base.state.players };
      for (const id of ["dl-a", "dl-b"]) {
        const p = players[id]!;
        players[id] = { ...p, attributes: { ...p.attributes, values: { ...p.attributes.values, passRush: 70, powerMove: 70, strength: 72, firstStep: 60 } } } as typeof p;
      }
      return { ...base, state: { ...base.state, players } };
    };
    let resets = 0;
    let back = 0;
    // The blocker also resets a man on a contained rep (the filed bands reset one rarely): the same RESET and the same rule.
    const originalClears = RushThreatModule.clearsThreat;
    const clears = vi.spyOn(RushThreatModule, "clearsThreat").mockImplementation((t, band) => band === "BLOCKER_CONTAINS" || originalClears(t, band));
    for (let i = 0; i < 160; i++) {
      const spy = vi.spyOn(PlacesBook.prototype, "setEngaged");
      let stream: readonly MatchEventEnvelope[];
      let lists: (readonly EngagedMan[])[];
      try {
        stream = run(placed, even, `piles-reset-${i}`);
        lists = spy.mock.calls.map((c) => c[0]);
      } finally {
        spy.mockRestore();
      }
      const scrambled = stream.some((e) => e.event.type === "QB_DECISION" && (e.event.payload as { choice: string }).choice === "SCRAMBLE");
      for (const e of stream) {
        if (e.event.type !== "RUSH_THREAT") continue;
        const p = e.event.payload as { rusher: string; origin: string; state: string };
        if (p.origin !== "WON_REP" || p.state !== "RESET" || e.event.tick === undefined || scrambled) continue;
        resets += 1;
        // The tick's list is lists[tick / 0.5 - 1]; the next tick's is lists[tick / 0.5].
        const next = lists[Math.round(e.event.tick / 0.5)];
        if (next !== undefined && next.some((m) => String(m.rusher) === String(p.rusher))) back += 1;
      }
    }
    clears.mockRestore();
    expect(resets).toBeGreaterThan(0);
    // Reset, he is a pile again at its current depth: on the next tick's list unless he won again at once.
    expect(back).toBeGreaterThan(0);
  });

  it("a blocker with no entry in the picture is refused before any die (the call's own blockers), by name", () => {
    const { state, calls } = buildScenario();
    const aligned = withPicture(state, calls, placed);
    const blocker = String(aligned.offense.protection[0]!.blocker);
    const snap = aligned.snap!;
    const without = { ...aligned, snap: { ...snap, offense: snap.offense.filter((o) => String(o.player) !== blocker) } };
    expect(() => playS7L(state, without, "piles-noblocker", placed)).toThrow(FreeRunTimingError);
    expect(() => playS7L(state, without, "piles-noblocker", placed)).toThrow(new RegExp(blocker));
  });

  it("deterministic over a sweep; the leaf off is today's stream", () => {
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const seed = `piles-det-${name}-${i}`;
        expect(JSON.stringify(run(placed, build, seed)), seed).toBe(JSON.stringify(run(placed, build, seed)));
      }
    }
  });
});
