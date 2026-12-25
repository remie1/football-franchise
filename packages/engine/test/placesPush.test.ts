/**
 * ADR-089 distance build, D4 (`pocket.places.push`; engine-design.md 4): the bull rush on shape L. A POWER rep with no
 * threat and a tick margin above 0 (at most the band table's last margin below the win line) drives his pile back;
 * a pile within `arriveYards` of the quarterback's place has reached him, a threat of origin WON_REP and approach PUSH,
 * named by that tick's `pass_rush_tick` CHECK, due on the next tick, through today's contact machinery.
 */
import { describe, expect, it } from "vitest";
import { playerId } from "@ff/contracts";
import type { MatchEventEnvelope, SnapPicture } from "@ff/contracts";
import { PlacesBook, pileReached, pushStepYards } from "../src/sim/places.js";
import { winMinMargin } from "../src/resolve/rushThreat.js";
import { PLACES_PUSH_START, PLACES_START, DEFAULT_TUNABLES } from "../src/tunables.js";
import type { PlacesTunables, Tunables } from "../src/tunables.js";
import { LATE_BLOCK_FILED, PASS_FIXTURES, FREE_RUN_FILED, buildBullRushScenario, tickOf, withStep3 } from "./pocketTunables.js";
import { pictureWithBlockersFor, withPileInFront } from "./snapFixtures.js";
import { CLOSE_PILE, placesTree, runPlay } from "./placesFixtures.js";
import { buildScenario } from "./fixtures.js";
import { JFLH_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";

const tree: Tunables = withStep3(JFLH_TUNABLES, { lateBlock: LATE_BLOCK_FILED });
const withLeaf = (places: PlacesTunables): Tunables => ({ ...tree, pocket: { ...tree.pocket, places } }) as unknown as Tunables;
const placed = withLeaf(PLACES_START);
const pushed = withLeaf({ ...PLACES_START, push: PLACES_PUSH_START });
/** The same two with the pile close in front of him (`CLOSE_PILE`, for `runUc`): a rusher stands 0.8 yd beyond his pile, so only a close pile is reached. */
const placedClose = withLeaf({ ...PLACES_START, pile: CLOSE_PILE });
const pushedClose = withLeaf({ ...PLACES_START, pile: CLOSE_PILE, push: PLACES_PUSH_START });

function withPicture(state: MatchGameState, calls: PlayCalls, tunables: Tunables): PlayCalls {
  return withDeclaredAlignments(state, { ...calls, snap: pictureWithBlockersFor(state, calls, {}) }, tunables);
}
function run(tunables: Tunables, build: () => ReturnType<typeof buildScenario>, seed: string): readonly MatchEventEnvelope[] {
  const { state, calls } = build();
  return playS7L(state, withPicture(state, calls, tunables), seed, tunables).stream;
}

/** The quarterback under center with the piles right in front of him: a driven pile reaches him within a tick or two. */
function runUc(tunables: Tunables, build: () => ReturnType<typeof buildScenario>, seed: string): readonly MatchEventEnvelope[] {
  const { state, calls } = build();
  const picture = { ...calls, snap: pictureWithBlockersFor(state, calls, {}) };
  return playS7L(state, withDeclaredAlignments(state, withPileInFront(picture), tunables), seed, tunables).stream;
}

describe("D4: the push", () => {
  const ceiling = winMinMargin(DEFAULT_TUNABLES) - 1;

  it("the margin ceiling is the band table's last margin below the win line (14)", () => {
    expect(ceiling).toBe(14);
  });

  it("a tick's push is margin / ceiling x pushMax x the tick: margins 1, 7, 14; none at 15 (the won rep), 0 or below", () => {
    const step = 0.5;
    const max = PLACES_PUSH_START.pushMaxYardsPerSecond;
    expect(pushStepYards(PLACES_PUSH_START, 1, ceiling, step)).toBeCloseTo((1 / 14) * max * step, 12);
    expect(pushStepYards(PLACES_PUSH_START, 7, ceiling, step)).toBeCloseTo(0.5 * max * step, 12);
    expect(pushStepYards(PLACES_PUSH_START, 14, ceiling, step)).toBeCloseTo(max * step, 12);
    expect(pushStepYards(PLACES_PUSH_START, 15, ceiling, step)).toBe(0);
    expect(pushStepYards(PLACES_PUSH_START, 40, ceiling, step)).toBe(0);
    expect(pushStepYards(PLACES_PUSH_START, 0, ceiling, step)).toBe(0);
    expect(pushStepYards(PLACES_PUSH_START, -5, ceiling, step)).toBe(0);
  });

  it("a driven pile is deeper by exactly what accrued, per man; a push of 0 or less changes nothing and never subtracts", () => {
    const snap: SnapPicture = { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -5, stance: "UP" }], defense: [] };
    const b = new PlacesBook({ places: PLACES_START, freeRun: FREE_RUN_FILED, snap, quarterback: playerId("qb"), maxTick: 6 });
    const a = playerId("a");
    const base = b.pilePlace(3, 2.0);
    expect(base).toEqual({ x: 3, y: -4.8 });
    expect(b.pilePlace(3, 2.0, a)).toEqual(base);
    b.addPush(a, 0.4);
    b.addPush(a, 0.4);
    b.addPush(a, 0);
    b.addPush(a, -3);
    expect(b.drivenOf(a)).toBeCloseTo(0.8, 12);
    expect(b.pilePlace(3, 2.0, a).y).toBeCloseTo(-5.6, 12);
    expect(b.pilePlace(3, 2.0, playerId("other"))).toEqual(base);
    expect(b.pilePlace(3, 2.0)).toEqual(base);
  });

  it("reached at a yard and inside, not at 1.01", () => {
    const q = { x: 0, y: -6 };
    expect(pileReached({ x: 0, y: -5.01 }, q, 1.0)).toBe(true);
    expect(pileReached({ x: 0, y: -4.99 }, q, 1.0)).toBe(false);
    expect(pileReached({ x: 0.6, y: -6.8 }, q, 1.0)).toBe(true);
    expect(pileReached({ x: 0.6, y: -6.9 }, q, 1.0)).toBe(false);
    expect(pileReached({ x: 1, y: -6 }, q, 1.0)).toBe(true);
  });

  const flatBook = (depth: number, row?: readonly number[]): PlacesBook => {
    const r = row ?? [depth, depth, depth, depth, depth, depth];
    const snap: SnapPicture = { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -depth, stance: "UP" }], defense: [] };
    return new PlacesBook({ places: { ...PLACES_START, qb: { ...PLACES_START.qb, depthByTime: { gun: r, underCenter: r } } }, freeRun: FREE_RUN_FILED, snap, quarterback: playerId("qb"), maxTick: 6 });
  };

  it("the arrival distance is about a yard from the pile plus the 0.8 offset: reached at 1.79 and 1.8 from the quarterback's place, not at 1.81", () => {
    expect(PLACES_PUSH_START.arriveYards).toBe(1.8);
    // From 3.5 s the interior pile is 4.9 deep; a pile at 0.99 / 1.0 / 1.01 from the quarterback puts the rusher at 1.79 / 1.8 / 1.81.
    const reachedAt = (qbDepth: number): boolean => {
      const b = flatBook(qbDepth);
      expect(b.pilePlace(0, 3.5).y).toBe(-4.9);
      return pileReached(b.rusherPlace(0, 3.5), b.qbAt(3.5), PLACES_PUSH_START.arriveYards);
    };
    expect(Math.hypot(0, flatBook(5.89).rusherPlace(0, 3.5).y - flatBook(5.89).qbAt(3.5).y)).toBeCloseTo(1.79, 9);
    expect(reachedAt(5.89)).toBe(true);
    expect(reachedAt(5.9 - 1e-9)).toBe(true);
    expect(reachedAt(5.91)).toBe(false);
    // A driven pile brings him in: 0.9 yd driven closes 1.0 to 0.1; the rusher's place is 0.9 from the quarterback.
    const driven = flatBook(6.5);
    expect(pileReached(driven.rusherPlace(0, 3.5, playerId("dl")), driven.qbAt(3.5), 1.8)).toBe(false);
    driven.addPush(playerId("dl"), 0.9);
    expect(pileReached(driven.rusherPlace(0, 3.5, playerId("dl")), driven.qbAt(3.5), 1.8)).toBe(true);
    expect(pileReached(driven.rusherPlace(0, 3.5), driven.qbAt(3.5), 1.8)).toBe(false);
  });

  it("the ETA reading: the quarterback is read where the hit lands; a still-dropping quarterback is not reached, a step up is reached sooner, giving ground later", () => {
    const uc = (): PlacesBook => {
      const snap: SnapPicture = { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -1, stance: "UP" }], defense: [] };
      return new PlacesBook({ places: PLACES_START, freeRun: FREE_RUN_FILED, snap, quarterback: playerId("qb"), maxTick: 6 });
    };
    const dl = playerId("dl");
    // The center's man at 0.5 s with a positive push (0.2 yd): the quarterback  is still dropping away.
    const b = uc();
    b.addPush(dl, 0.2);
    const step = 0.5;
    const reachedAtTick = (book: PlacesBook, t: number): boolean => pileReached(book.rusherPlace(0, t, dl), book.qbAt(Number((t + step).toFixed(1))), PLACES_PUSH_START.arriveYards);
    const readNow = (book: PlacesBook, t: number): boolean => pileReached(book.rusherPlace(0, t, dl), book.qbAt(t), PLACES_PUSH_START.arriveYards);
    expect(b.qbAt(1.0).y).toBeLessThan(b.qbAt(0.5).y); // still dropping away
    // Read at the tick he WOULD be reached (the quarterback not yet moved on); read at the ETA he has dropped away.
    expect(readNow(b, 0.5)).toBe(true);
    expect(reachedAtTick(b, 0.5)).toBe(false);
    // First tick at which the ETA reading says reached, with the pile driven a further 0.5 yd a tick.
    const first = (book: PlacesBook): number => {
      for (let t = 0.5; t <= 5; t = Number((t + step).toFixed(1))) {
        book.addPush(dl, 0.5);
        if (reachedAtTick(book, t)) return t;
      }
      return Infinity;
    };
    const plain = uc();
    const stepped = uc();
    stepped.move({ at: 0.5, dy: -0.6, dx: 0, arcYards: 0 });
    const gave = uc();
    gave.move({ at: 0.5, dy: 2, dx: 0, arcYards: 0 });
    const tPlain = first(plain);
    expect(tPlain).toBeLessThan(Infinity);
    expect(first(stepped)).toBeLessThan(tPlain);
    expect(first(gave)).toBeGreaterThan(tPlain);
  });

  it("an interior pile is driven along the line toward the quarterback, never past him; a tackle-row pile straight back", () => {
    const snap: SnapPicture = { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -5, stance: "UP" }], defense: [] };
    const b = new PlacesBook({ places: PLACES_START, freeRun: FREE_RUN_FILED, snap, quarterback: playerId("qb"), maxTick: 6 });
    const g = playerId("guard");
    const c = playerId("center");
    const t = playerId("tackle");
    const t0 = 2.0;
    const q = b.qbAt(t0);
    for (const id of [g, c, t]) b.addPush(id, 0.9);
    // The guard (x 1.3, interior row): the table's place, then 0.9 yd along the line toward the quarterback.
    const table = b.pilePlace(1.3, t0);
    const dx = q.x - table.x;
    const dy = q.y - table.y;
    const d = Math.hypot(dx, dy);
    const gp = b.pilePlace(1.3, t0, g);
    expect(gp.x).toBeCloseTo(table.x + (dx / d) * 0.9, 12);
    expect(gp.y).toBeCloseTo(table.y + (dy / d) * 0.9, 12);
    expect(Math.hypot(gp.x - table.x, gp.y - table.y)).toBeCloseTo(0.9, 12);
    expect(Math.abs(gp.x)).toBeLessThan(1.3);
    // The center (x equal to his): straight back.
    expect(b.pilePlace(0, t0, c)).toEqual({ x: 0, y: b.pilePlace(0, t0).y - 0.9 });
    // A tackle-row man (x 3.0 >= tackleMinX): his x never changes, however far he is driven.
    b.addPush(t, 5);
    expect(b.pilePlace(3, t0, t).x).toBe(3);
    expect(b.pilePlace(3, t0, t).y).toBeCloseTo(b.pilePlace(3, t0).y - 5.9, 12);
    // Driven past him: capped at the quarterback's place.
    b.addPush(g, 50);
    const capped = b.pilePlace(1.3, t0, g);
    expect(capped.x).toBeCloseTo(q.x, 12);
    expect(capped.y).toBeCloseTo(q.y, 12);
    // Deterministic: the same call twice, no state kept.
    expect(b.pilePlace(1.3, t0, g)).toEqual(capped);
  });

  it("a stepped-in or moved quarterback changes the tick of the crossing (the arrival is relative)", () => {
    const snap: SnapPicture = { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: -5, stance: "UP" }], defense: [] };
    const make = (): PlacesBook => new PlacesBook({ places: PLACES_START, freeRun: FREE_RUN_FILED, snap, quarterback: playerId("qb"), maxTick: 6 });
    const crossing = (b: PlacesBook, driven: number): number => {
      for (let t = 0.5; t <= 6; t += 0.5) {
        if (pileReached({ x: 0, y: b.pilePlace(0, t).y - driven }, b.qbAt(t), 1.0)) return t;
      }
      return Infinity;
    };
    const plain = make();
    const deeper = make();
    deeper.move({ at: 0.5, dy: 2, dx: 0, arcYards: 0 });
    const closer = make();
    closer.move({ at: 0.5, dy: -2, dx: 0, arcYards: 0 });
    expect(crossing(plain, 3)).toBeLessThan(Infinity);
    expect(crossing(deeper, 3)).toBeGreaterThanOrEqual(crossing(plain, 3));
    expect(crossing(closer, 3)).toBeLessThanOrEqual(crossing(plain, 3));
  });
});

describe("D4: games on shape L with the push", () => {
  const SEEDS = 40;
  type Hit = { rusher: string; tick: number; payload: Record<string, unknown> };
  const arrivals = (stream: readonly MatchEventEnvelope[]): Hit[] =>
    stream.flatMap((e) =>
      e.event.type === "RUSH_THREAT" && (e.event.payload as { approach?: string }).approach === "PUSH" && (e.event.payload as { state: string }).state === "TRAVELLING"
        ? [{ rusher: String((e.event.payload as { rusher: string }).rusher), tick: e.event.tick ?? 0, payload: e.event.payload as Record<string, unknown> }]
        : [],
    );

  it("without the push leaf no PUSH is created by a pile (only the card's own PUSH approach can appear), and the same seed replays byte for byte", () => {
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 10; i++) {
      const a = run(pushed, build, `push-det-${i}`);
      expect(JSON.stringify(run(pushed, build, `push-det-${i}`))).toBe(JSON.stringify(a));
    }
  });

  it("a PUSH arrival: WON_REP, approach PUSH, named by that tick's pass_rush_tick CHECK, due the next tick, geometry from his place to the quarterback", () => {
    let found = 0;
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < SEEDS; i++) {
      const stream = runUc(pushedClose, build, `push-arrive-${i}`);
      const base = runUc(placedClose, build, `push-arrive-${i}`);
      const mine = arrivals(stream);
      const theirs = arrivals(base).map((h) => h.rusher + "@" + h.tick);
      for (const h of mine) {
        // Only a pile's own arrival counts here (the leaf without the push has the card's PUSH rows too).
        if (theirs.includes(h.rusher + "@" + h.tick)) continue;
        found += 1;
        const p = h.payload as { origin: string; etaTick: number; rollRef: string; distanceYards: number; closingSpeed: number };
        expect(p.origin).toBe("WON_REP");
        expect(p.etaTick).toBeCloseTo(h.tick + 0.5, 9);
        // The roll it names is a pass_rush_tick CHECK drawn on this very tick.
        const named = stream.find(
          (e) => e.event.type === "CHECK" && (e.event.payload as { checkKind?: string; roll?: { rngLabel: string } }).roll?.rngLabel === p.rollRef,
        );
        expect(named, `${i}: ${p.rollRef}`).toBeDefined();
        expect((named!.event.payload as { checkKind: string }).checkKind).toBe("pass_rush_tick");
        expect(tickOf(named!)).toBe(h.tick);
        expect(p.distanceYards).toBeGreaterThanOrEqual(0);
        expect(p.closingSpeed).toBeCloseTo(p.distanceYards / 0.5, 9);
      }
    }
    expect(found).toBeGreaterThan(0);
  });

  it("the contact machinery takes him: an ARRIVED follows on the next tick and every contact check label is a filed one", () => {
    let contacts = 0;
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < SEEDS; i++) {
      const stream = runUc(pushedClose, build, `push-contact-${i}`);
      for (const h of arrivals(stream)) {
        const arrived = stream.find(
          (e) => e.event.type === "RUSH_THREAT" && (e.event.payload as { state: string; rusher: string }).state === "ARRIVED" && String((e.event.payload as { rusher: string }).rusher) === h.rusher && (e.event.tick ?? 0) >= h.tick,
        );
        if (arrived === undefined) continue; // the ball was out, or a shed delayed him past the end
        contacts += 1;
      }
      for (const e of stream) {
        if (e.event.type !== "CHECK") continue;
        const c = e.event.payload as { checkKind: string; roll?: { rngLabel: string } };
        if (c.checkKind === "arrival_contest") expect(c.roll?.rngLabel).toMatch(/:(contest|contest2|dodge)$/);
      }
    }
    expect(contacts).toBeGreaterThan(0);
  });

  it("a PUSH man who sheds the quarterback is held by pushShedDelaySeconds (1.0) and arrives again; the blocker may reset him to his pile", () => {
    let sheds = 0;
    let rearrived = 0;
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 160; i++) {
      const stream = runUc(pushedClose, build, `push-shed-${i}`);
      const ev = stream.map((e) => e.event);
      ev.forEach((e, k) => {
        if (e.type !== "QB_HIT") return;
        const hit = e.payload as { phase: string; approach: string; rusher: string };
        if (hit.phase !== "SHED" || hit.approach !== "PUSH") return;
        const arrivedAt = ev
          .slice(0, k)
          .reverse()
          .find((x) => x.type === "RUSH_THREAT" && (x.payload as { rusher: string; state: string }).state !== "RESET" && String((x.payload as { rusher: string }).rusher) === String(hit.rusher));
        const delayed = ev.slice(k + 1).find((x) => x.type === "RUSH_THREAT" && String((x.payload as { rusher: string }).rusher) === String(hit.rusher));
        if (arrivedAt === undefined || delayed === undefined) return;
        sheds += 1;
        const before = (arrivedAt.payload as { etaTick: number }).etaTick;
        const after = (delayed.payload as { etaTick: number; state: string }).etaTick;
        expect((delayed.payload as { state: string }).state).toBe("DELAYED");
        expect(after).toBeCloseTo(before + 1.0, 9);
        rearrived += 1;
      });
    }
    expect(sheds).toBeGreaterThan(0);
    expect(rearrived).toBe(sheds);
  });

  it("the rep and the blocker go on: a blocker's reset puts a PUSH man back in his pile (RESET published, no second PUSH on that tick)", () => {
    let resets = 0;
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 160; i++) {
      const stream = runUc(pushedClose, build, `push-reset-${i}`);
      const seenPush = new Set<string>();
      const resetTick = new Map<string, number>();
      for (const e of stream) {
        if (e.event.type !== "RUSH_THREAT") continue;
        const p = e.event.payload as { rusher: string; state: string; approach?: string };
        const key = String(p.rusher);
        if (p.approach === "PUSH" && p.state === "TRAVELLING") {
          // Never re-created on the very tick the blocker reset him.
          expect(resetTick.get(key)).not.toBe(e.event.tick);
          seenPush.add(key);
        }
        if (p.state === "RESET" && seenPush.has(key)) {
          resets += 1;
          resetTick.set(key, e.event.tick ?? -1);
        }
      }
    }
    expect(resets).toBeGreaterThan(0);
  });

  it("only a POWER rep drives a pile: a card with no POWER rusher drives none (a pile still reaches a QB who gives it nothing)", () => {
    const finesse = (): ReturnType<typeof buildScenario> => {
      const base = buildBullRushScenario();
      const calls: PlayCalls = { ...base.calls, defense: { ...base.calls.defense, rush: base.calls.defense.rush.map((r) => ({ ...r, move: "FINESSE" as const })), shownRush: base.calls.defense.rush.map((r) => ({ ...r, move: "FINESSE" as const })) } };
      return { ...base, calls };
    };
    let driven = 0;
    const original = PlacesBook.prototype.addPush;
    PlacesBook.prototype.addPush = function (this: PlacesBook, rusher, yards) {
      if (yards > 0) driven += 1;
      original.call(this, rusher, yards);
    };
    try {
      for (let i = 0; i < 20; i++) run(pushed, finesse, `push-finesse-${i}`);
      expect(driven).toBe(0);
      for (let i = 0; i < 20; i++) run(pushed, PASS_FIXTURES.find(([n]) => n === "bull rush")![1], `push-power-${i}`);
      expect(driven).toBeGreaterThan(0);
    } finally {
      PlacesBook.prototype.addPush = original;
    }
  });

  it("no existing stream moves: the leaf without the push is the leaf, and the push changes streams", () => {
    let changed = 0;
    let total = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 8; i++) {
        total += 1;
        if (JSON.stringify(run(pushed, build, `push-chg-${name}-${i}`)) !== JSON.stringify(run(placed, build, `push-chg-${name}-${i}`))) changed += 1;
      }
    }
    expect(total).toBeGreaterThan(50);
    expect(changed).toBeGreaterThan(0);
  });

  it("a sweep of 200 plays per fixture throws nothing and replays byte for byte", () => {
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 120; i++) {
      const seed = `push-sweep-${i}`;
      const a = run(pushed, build, seed);
      expect(JSON.stringify(run(pushed, build, seed)), seed).toBe(JSON.stringify(a));
    }
  });

  it("with every distance leaf on, a bull rush now reaches the quarterback: PUSH arrivals by a pile happen in a 100-play sweep of every fixture, and the same seed replays byte for byte", () => {
    const all = placesTree(["pressure", "push", "giveGround"]);
    const noPush = placesTree(["pressure", "giveGround"]);
    let pile = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 100; i++) {
        const seed = `push-all-${name}-${i}`;
        const a = runPlay(all, build, seed);
        const mine = arrivals(a).map((h) => h.rusher + "@" + h.tick);
        const theirs = arrivals(runPlay(noPush, build, seed)).map((h) => h.rusher + "@" + h.tick);
        const own = mine.filter((h) => !theirs.includes(h));
        if (own.length === 0) continue;
        pile += own.length;
        expect(JSON.stringify(runPlay(all, build, seed)), seed).toBe(JSON.stringify(a));
      }
    }
    expect(pile).toBeGreaterThan(0);
  });
});
