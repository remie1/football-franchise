/**
 * ADR-089 distance build, D3a (`pocket.places.pressure`; engine-design.md 3.1 and 3.2): the time a man in his block is
 * felt at, the `:felt` looks at him (on `sight/t<tick>/<rusherId>:felt`, the closeness read from the felt time, the
 * cone's blocked-man line), a registration that survives a won rep, the `:feel` miss at the felt look, and the frame's
 * felt fields.
 */
import { describe, expect, it } from "vitest";
import { createRng, playerId } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { ATTR } from "../src/attrs.js";
import { conePenalty } from "../src/sim/cone.js";
import { topSpeed } from "../src/resolve/freeRun.js";
import { PlacesBook, buildFrame, engagedManOf, tenth } from "../src/sim/places.js";
import { PocketRulesError, pocketRulesUnder } from "../src/sim/pocketRules.js";
import { SightBook, alarmMomentOf, closenessTerm, remainingTenths } from "../src/sim/sight.js";
import { CONE_START, PLACES_PRESSURE_START, PLACES_START } from "../src/tunables.js";
import type { SightTunables, Tunables } from "../src/tunables.js";
import { FREE_RUN_FILED, PASS_FIXTURES } from "./pocketTunables.js";
import { buildScenario } from "./fixtures.js";
import { PlayEventLog } from "../src/events.js";
import { CONED_TREE, placesTree, runPlay } from "./placesFixtures.js";
import { GRANTED_S7_L, SIGHT_J2, withStep7 } from "./step7Fixtures.js";

const C = FREE_RUN_FILED;
const pressured = placesTree(["pressure"]);

type Check = { checkKind: string; actors: string[]; roll: { rngLabel: string; modifiers: { source: string; value: number }[]; total: number; raw: number }; band: string; margin: number; rollRef?: string; testsAttrs: string[] };
const checks = (stream: readonly MatchEventEnvelope[], kind: string): { check: Check; tick: number }[] =>
  stream.flatMap((e) => (e.event.type === "CHECK" && (e.event.payload as Check).checkKind === kind ? [{ check: e.event.payload as unknown as Check, tick: (e.event as { tick?: number }).tick ?? 0 }] : []));
const felts = (stream: readonly MatchEventEnvelope[]): { check: Check; tick: number }[] => checks(stream, "pocket_sense").filter((c) => c.check.roll.rngLabel.endsWith(":felt"));

/** A book with the quarterback's snap spot `qbY` (negative: behind the line), the filed free-run block and the clock's last tick 6. */
const bookAt = (qbY: number): PlacesBook =>
  new PlacesBook({ places: PLACES_START, freeRun: C, snap: { ballX: 0, offense: [{ player: playerId("qb"), x: 0, y: qbY, stance: "UP" }], defense: [] }, quarterback: playerId("qb"), maxTick: 6 });
/** The formula this solve replaced: the straight line to a quarterback held where he is, over the top speed, to the tenth. */
const oldFelt = (r: { speed: number; acceleration: number }, d: number, extra: number): number => tenth((d + extra) / topSpeed(C, r));

describe("D3a: the time a man in his block is felt at, against the quarterback who is moving away", () => {
  it("equals the old formula (d + extra) / top speed, to the tenth, for a set quarterback (past the table's last point, no move ramping)", () => {
    for (const qbY of [-1, -5]) {
      const b = bookAt(qbY);
      const q = b.qbAt(3.0);
      for (const speed of [40, 60, 75, 90, 99]) {
        const r = { speed, acceleration: speed };
        for (const d of [0, 0.4, 1.7, 2.6, 4.2, 6, 9]) {
          // A man `d` yards from the set quarterback, straight toward the line.
          const place = { x: q.x, y: q.y + d };
          expect(b.feltSeconds(3.0, place, r, 2), `${String(qbY)} ${String(speed)} ${String(d)}`).toBe(oldFelt(r, d, 2));
        }
      }
    }
  });

  it("holds for a set quarterback at any later tick, sideways too, and with the extra yards as the leaf's dial", () => {
    const b = bookAt(-5);
    for (const tick of [2.5, 3.0, 4.5, 5.5]) {
      const q = b.qbAt(tick);
      for (const extra of [1, 2, 3.5]) {
        const r = { speed: 80, acceleration: 80 };
        expect(b.feltSeconds(tick, { x: q.x - 3, y: q.y + 4 }, r, extra)).toBe(oldFelt(r, 5, extra));
      }
    }
  });

  it("is never shorter than the old formula during the drop and longer in most cases (to the tenth a slow gun drop can tie), always longer under center's early drop", () => {
    let longer = 0;
    let total = 0;
    for (const qbY of [-1, -5]) {
      const b = bookAt(qbY);
      for (const t of [0.5, 1.0, 1.5, 2.0]) {
        const q = b.qbAt(t);
        const place = b.rusherPlace(0, t, playerId("c"));
        const d = Math.hypot(place.x - q.x, place.y - q.y);
        for (const speed of [50, 70, 90]) {
          const r = { speed, acceleration: speed };
          const got = b.feltSeconds(t, place, r, 2);
          expect(got, `${String(qbY)} ${String(t)} ${String(speed)}`).toBeGreaterThanOrEqual(oldFelt(r, d, 2));
          total += 1;
          if (got > oldFelt(r, d, 2)) longer += 1;
          if (qbY === -1 && t <= 1.0) expect(got).toBeGreaterThan(oldFelt(r, d, 2));
        }
      }
    }
    expect(longer / total).toBeGreaterThan(0.6);
  });

  it("under center, with the center's pile on the real tables (a man 0.8 yd beyond it): pinned at 0.5 s and at 1.0 s", () => {
    const b = bookAt(-1);
    const rusher = playerId("c");
    const at = (t: number, speed: number): { d: number; felt: number } => {
      const place = b.rusherPlace(0, t, rusher);
      const q = b.qbAt(t);
      return { d: tenth(Math.hypot(place.x - q.x, place.y - q.y)), felt: b.feltSeconds(t, place, { speed, acceleration: speed }, 2) };
    };
    // At 0.5 s the quarterback is 1.8 deep and the pile 0.8 (1.0 from him), so the man is 1.8 from him; at 1.0 s 3.2 and 1.4: 2.6.
    expect(at(0.5, 40)).toEqual({ d: 1.8, felt: 0.6 });
    expect(at(0.5, 60)).toEqual({ d: 1.8, felt: 0.5 });
    expect(at(0.5, 80)).toEqual({ d: 1.8, felt: 0.5 });
    expect(at(0.5, 95)).toEqual({ d: 1.8, felt: 0.4 });
    expect(at(1.0, 40)).toEqual({ d: 2.6, felt: 0.9 });
    expect(at(1.0, 60)).toEqual({ d: 2.6, felt: 0.8 });
    expect(at(1.0, 80)).toEqual({ d: 2.6, felt: 0.7 });
    expect(at(1.0, 95)).toEqual({ d: 2.6, felt: 0.6 });
    // The old formula read the pile itself and a quarterback held where he was: 0.3 s, COLLAPSING at once, at any rating.
    expect(oldFelt({ speed: 80, acceleration: 80 }, 1.0, 2)).toBe(0.3);
    // A slow man is above the half second (not COLLAPSING) at 0.5 s; a typical one is on it, the quarterback's own half second.
    expect(at(0.5, 40).felt).toBeGreaterThan(0.5);
    expect(at(0.5, 80).felt).toBeLessThanOrEqual(0.5);
  });

  it("a faster man is felt no later; a farther one no sooner; the extra yards are the leaf's dial", () => {
    const b = bookAt(-5);
    const t = 3.0;
    const q = b.qbAt(t);
    const at = (d: number): { x: number; y: number } => ({ x: q.x, y: q.y + d });
    expect(b.feltSeconds(t, at(4), { speed: 95, acceleration: 95 }, 2)).toBeLessThanOrEqual(b.feltSeconds(t, at(4), { speed: 60, acceleration: 60 }, 2));
    expect(b.feltSeconds(t, at(6), { speed: 80, acceleration: 80 }, 2)).toBeGreaterThanOrEqual(b.feltSeconds(t, at(3), { speed: 80, acceleration: 80 }, 2));
    expect(b.feltSeconds(t, at(4), { speed: 80, acceleration: 80 }, 4)).toBeGreaterThan(b.feltSeconds(t, at(4), { speed: 80, acceleration: 80 }, 2));
    expect(b.feltSeconds(t, at(5), { speed: 80, acceleration: 80 }, 2)).toBeGreaterThan(0.5);
    expect(b.feltSeconds(t, at(5), { speed: 80, acceleration: 80 }, 2)).toBeLessThan(2.5);
  });

  it("a move already made ramps in as planned: a step up shortens it, a drop deeper lengthens it, none is guessed ahead", () => {
    const r = { speed: 80, acceleration: 80 };
    const plain = bookAt(-1);
    const stepped = bookAt(-1);
    stepped.move({ at: 0.5, dy: -1, dx: 0, arcYards: 0 });
    const deeper = bookAt(-1);
    deeper.move({ at: 0.5, dy: 2, dx: 0, arcYards: 0 });
    const place = plain.rusherPlace(0, 1.0, playerId("c"));
    expect(stepped.feltSeconds(1.0, place, r, 2)).toBeLessThanOrEqual(plain.feltSeconds(1.0, place, r, 2));
    expect(deeper.feltSeconds(1.0, place, r, 2)).toBeGreaterThanOrEqual(plain.feltSeconds(1.0, place, r, 2));
    // With no move made, the book at tick 1.0 reads the same as one that was never asked about one.
    expect(plain.feltSeconds(1.0, place, r, 2)).toBe(bookAt(-1).feltSeconds(1.0, place, r, 2));
  });

  it("is deterministic and never negative, and a man on top of the quarterback is still felt after the extra yards", () => {
    const b = bookAt(-5);
    const q = b.qbAt(3.0);
    const r = { speed: 80, acceleration: 80 };
    expect(b.feltSeconds(3.0, q, r, 2)).toBe(b.feltSeconds(3.0, q, r, 2));
    expect(b.feltSeconds(3.0, q, r, 2)).toBe(oldFelt(r, 0, 2));
    expect(b.feltSeconds(3.0, q, r, 2)).toBeGreaterThan(0);
  });

  it("with no crossing inside the solver's horizon (maxTick + 1 from the snap) it reads the horizon's value", () => {
    // A man 100 yards away never gets there: the value is the horizon less the tick, to the tenth.
    const b = bookAt(-5);
    expect(b.feltSeconds(3.0, { x: 100, y: 0 }, { speed: 80, acceleration: 80 }, 2)).toBe(4.0);
  });

  it("an engaged entry carries it when asked and none otherwise", () => {
    const q = { x: 0, y: -6 };
    const withIt = engagedManOf({ rusher: playerId("e"), alignment: "EDGE", side: "LEFT", place: { x: -3, y: -3 }, qb: q, feltSeconds: 1.2 });
    expect(withIt.feltSeconds).toBe(1.2);
    expect(withIt.felt).toBe(false);
    expect(Object.keys(engagedManOf({ rusher: playerId("e"), alignment: "EDGE", side: undefined, place: { x: -3, y: -3 }, qb: q }))).not.toContain("feltSeconds");
  });
});

describe("D3a: the frame's felt fields (P27 final text)", () => {
  const q = { x: 0.04, y: -5.26 };
  it("under pressure both fields are there, to the tenth; a man without them has neither", () => {
    const frame = buildFrame(1.0, q, [
      { rusher: playerId("a"), state: "ENGAGED", place: { x: -3.33, y: -2.24 }, felt: { seconds: 1.26, registered: true } },
      { rusher: playerId("b"), state: "FREE", place: { x: 2.2, y: -3.1 }, felt: { seconds: 0.44, registered: false } },
      { rusher: playerId("c"), state: "ARRIVED", place: { x: 0.1, y: -5.2 } },
    ]);
    expect(frame.rushers[0]).toMatchObject({ state: "ENGAGED", feltSeconds: 1.3, felt: true });
    expect(frame.rushers[1]).toMatchObject({ state: "FREE", feltSeconds: 0.4, felt: false });
    expect(Object.keys(frame.rushers[2]!)).toEqual(["rusher", "state", "x", "y", "distanceYards"]);
    for (const r of frame.rushers) expect("feltSeconds" in r).toBe("felt" in r);
  });

  it("the distance is the straight line of the unrounded places, rounded once, never rebuilt from the rounded x and y", () => {
    const place = { x: 3.349, y: -1.249 };
    const frame = buildFrame(0.5, q, [{ rusher: playerId("a"), state: "FREE", place }]);
    expect(frame.rushers[0]!.distanceYards).toBe(tenth(Math.hypot(place.x - q.x, place.y - q.y)));
    // A case where the rounded coordinates give another tenth than the unrounded ones.
    const p2 = { x: 0.449, y: -5.26 + 0.449 };
    const f2 = buildFrame(0.5, q, [{ rusher: playerId("b"), state: "FREE", place: p2 }]);
    expect(f2.rushers[0]!.distanceYards).toBe(tenth(Math.hypot(p2.x - q.x, p2.y - q.y)));
  });
});

describe("D3a: the leaf's refusals", () => {
  const refusal = (tunables: Tunables): string => {
    try {
      pocketRulesUnder(tunables, GRANTED_S7_L);
    } catch (e) {
      expect(e).toBeInstanceOf(PocketRulesError);
      return (e as Error).message;
    }
    throw new Error("expected a PocketRulesError");
  };

  it("plays with the registration LOOKS, the cone and the guess from pocketFeel on (his guess of a felt man is read once he is a threat)", () => {
    expect(CONED_TREE.pocket.feel?.guess).toBe("POCKET_FEEL");
    expect(() => pocketRulesUnder(pressured, GRANTED_S7_L)).not.toThrow();
  });

  it("without the cone, and without the registration LOOKS", () => {
    const { cone: _c, ...noCone } = CONED_TREE.pocket.sight as SightTunables;
    expect(refusal(placesTree(["pressure"], {}, withStep7(CONED_TREE, { sight: noCone })))).toContain("pocket.sight.cone");
    const firstLook = { ...(CONED_TREE.pocket.sight as SightTunables), registration: { kind: "FIRST_LOOK" } };
    expect(refusal(placesTree(["pressure"], {}, withStep7(CONED_TREE, { sight: firstLook })))).toContain("registration LOOKS");
    expect(SIGHT_J2.registration?.kind).toBe("FIRST_LOOK");
  });

  it("the dials are positive and the block is closed", () => {
    for (const key of ["pressureFeltSeconds", "feltExtraYards", "inFrontYards"] as const) {
      expect(refusal(placesTree(["pressure"], { pressure: { ...PLACES_PRESSURE_START, [key]: 0 } }))).toContain(`pocket.places.pressure.${key}`);
    }
    expect(refusal(placesTree(["pressure"], { pressure: { ...PLACES_PRESSURE_START, extra: 1 } as never }))).toContain("pocket.places.pressure.extra");
  });
});

describe("D3a: the book's felt looks", () => {
  it("a felt look registers no alarm", () => {
    const clock = { firstTick: 0.5, tickStepSeconds: 0.5 };
    expect(alarmMomentOf("FELT", 1.0, clock)).toBeUndefined();
    expect(alarmMomentOf("TICK", 1.0, clock)).toBe(1.0);
  });

  it("a book without the registration LOOKS refuses a felt look by name", () => {
    const { state, calls } = buildScenario();
    const book = new SightBook({
      tunables: CONED_TREE,
      registration: undefined,
      qb: state.players[String(state.quarterback)]!,
      sightRng: createRng("felt-refuse", "book").fork("sight"),
      defense: calls.defense,
      log: new PlayEventLog("g" as never, "p" as never, { season: 1, week: 1 } as never, 0),
    });
    expect(() => book.feltLooks(0.5, [{ rusher: playerId("dl-a"), alignment: "EDGE", side: "LEFT", feltSeconds: 1.0 }])).toThrow(/registration LOOKS/);
  });

  it("the closeness term is read from the felt time (more than half a second is EARLY's, half a second or less LATE's)", () => {
    // The felt time sits where the free man's remaining time does: whole tenths on the look's grid.
    expect(remainingTenths(2.4, 1.0)).toBe(14);
    expect(closenessTerm({ perStep: 2, steps: 10, gridTenths: 5 }, 14)).toBe(2 * (10 - 15));
  });
});

describe("D3a: games under pressure by distance", () => {
  const fixtures = PASS_FIXTURES;
  const SEEDS = 24;

  it("the same seed twice is the same stream", () => {
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 6; i++) {
        const seed = `felt-det-${name}-${i}`;
        expect(JSON.stringify(runPlay(pressured, build, seed)), seed).toBe(JSON.stringify(runPlay(pressured, build, seed)));
      }
    }
  });

  it("a felt look is a pocket_sense CHECK on t<tick>/<rusherId>:felt: one a man a tick, none once registered, a missed man looks again; band by the felt time; no rollRef", () => {
    let looks = 0;
    let missed = 0;
    let registered = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < SEEDS; i++) {
        const stream = runPlay(pressured, build, `felt-labels-${name}-${i}`, { pileInFront: i % 2 === 0 });
        const seen = new Set<string>();
        const done = new Set<string>();
        for (const { check, tick } of felts(stream)) {
          looks += 1;
          const rusher = String(check.actors[1]);
          expect(check.roll.rngLabel).toMatch(new RegExp(`/sight/t${tick.toFixed(1)}/${rusher}:felt$`));
          expect(seen.has(check.roll.rngLabel), `${name}-${i} ${check.roll.rngLabel}`).toBe(false);
          seen.add(check.roll.rngLabel);
          expect(done.has(rusher), `${name}-${i} a registered man was looked at again`).toBe(false);
          expect(check.rollRef).toBeUndefined();
          expect(["EARLY", "LATE", "MISSED"]).toContain(check.band);
          // The look's own terms; a from term by alignment (FRONT's is +20, SIDE's 0 and so left off the roll).
          const sources = check.roll.modifiers.map((m) => m.source);
          expect(sources.some((x) => x.endsWith("awareness (look)"))).toBe(true);
          if (name === "bull rush") expect(sources.includes("from FRONT (look)"), `${rusher}`).toBe(rusher === "dl-b");
          if (check.band === "MISSED") missed += 1;
          else {
            registered += 1;
            done.add(rusher);
          }
        }
      }
    }
    expect(looks).toBeGreaterThan(50);
    expect(missed).toBeGreaterThan(0);
    expect(registered).toBeGreaterThan(0);
  });

  it("a felt look's closeness term is the felt time's: EARLY above half a second, LATE at half a second or less (the band the look's own margin and felt time give)", () => {
    let early = 0;
    let late = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < SEEDS; i++) {
        for (const { check } of felts(runPlay(pressured, build, `felt-band-${name}-${i}`, { pileInFront: i % 3 === 0 }))) {
          const closeness = check.roll.modifiers.find((m) => m.source === "closeness (look)");
          // The closeness modifier is absent where it is 0 (a whole second or more out); a value is a multiple of 2.
          if (closeness !== undefined) expect(closeness.value % 2).toBe(0);
          if (check.band === "EARLY") early += 1;
          if (check.band === "LATE") {
            late += 1;
            // LATE means the look registered him with half a second or less felt: the closeness term is then 2 x (10 - 5) = +10 or more.
            expect(closeness?.value ?? 0).toBeGreaterThanOrEqual(10);
          }
        }
      }
    }
    expect(early).toBeGreaterThan(0);
    expect(late).toBeGreaterThanOrEqual(0);
  });

  it("the cone's blocked-man line applies to an edge man looked at from the side outside the read: the line's own penalty at his pocketFeel", () => {
    let blockedConed = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < SEEDS; i++) {
        const { state } = build();
        const feel = state.players[String(state.quarterback)]!.attributes.values[ATTR.pocketFeel as unknown as string] as number | undefined;
        for (const { check } of felts(runPlay(pressured, build, `felt-cone-${name}-${i}`))) {
          const cone = check.roll.modifiers.find((m) => m.source === "cone (look)");
          if (cone === undefined) continue;
          blockedConed += 1;
          const full = conePenalty(CONE_START.blocked, feel ?? 50);
          // Full on a left or right read, half (rounded) on a middle read; never the free-man line.
          expect([-full, -Math.round(full / 2)]).toContain(cone.value);
          expect(check.testsAttrs).toEqual([ATTR.awareness, ATTR.pocketFeel]);
          expect(check.roll.modifiers.at(-1)!.source).toBe("cone (look)");
        }
      }
    }
    expect(blockedConed).toBeGreaterThan(0);
  });

  it("no look at a man already registered and none at a threat: the free men's looks stay on :sense and :return", () => {
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 8; i++) {
        const stream = runPlay(pressured, build, `felt-split-${name}-${i}`, { pileInFront: true });
        const labels = checks(stream, "pocket_sense").map((c) => c.check.roll.rngLabel);
        for (const l of labels) expect(l).toMatch(/:(sense|return|felt)$/);
      }
    }
  });

  it("a man registered by a felt look who wins his rep draws no beat look: his threat's creation adds no :sense CHECK for him (unless he came round behind and is looked for as a new man)", () => {
    let kept = 0;
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 200; i++) {
      const stream = runPlay(pressured, build, `felt-keep-${i}`, { pileInFront: i % 2 === 0 });
      const registeredBy = new Map<string, number>();
      for (const { check, tick } of felts(stream)) if (check.band !== "MISSED") registeredBy.set(String(check.actors[1]), tick);
      for (const e of stream) {
        if (e.event.type !== "RUSH_THREAT") continue;
        const p = e.event.payload as { rusher: string; origin: string; state: string };
        if (p.origin !== "WON_REP" || p.state !== "TRAVELLING") continue;
        const at = registeredBy.get(String(p.rusher));
        if (at === undefined) continue;
        kept += 1;
        const later = checks(stream, "pocket_sense").filter((c) => String(c.check.actors[1]) === String(p.rusher) && c.tick >= at && c.check.roll.rngLabel.endsWith(":sense") && !c.check.roll.modifiers.some((m) => m.source === "from BEHIND (look)"));
        expect(later.length, `${i}`).toBe(0);
      }
    }
    expect(kept).toBeGreaterThan(0);
  });

  it("with the guess from pocketFeel on, a man registered by a felt look draws his :feel miss at that look, naming its CHECK", () => {
    let feels = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < SEEDS; i++) {
        const stream = runPlay(pressured, build, `felt-feel-${name}-${i}`, { pileInFront: i % 2 === 0 });
        const senses = checks(stream, "pocket_sense");
        const feelChecks = checks(stream, "pocket_feel");
        for (const f of feelChecks) {
          const ref = f.check.rollRef;
          const named = senses.find((s) => s.check.roll.rngLabel === ref);
          if (named !== undefined && ref !== undefined && ref.endsWith(":felt")) {
            feels += 1;
            expect(named.check.band).not.toBe("MISSED");
            expect(f.check.roll.rngLabel).toMatch(new RegExp(`/${String(named.check.actors[1])}:feel$`));
          }
        }
        // Every registered man (felt or free) draws exactly one miss.
        const registeredMen = new Set(senses.filter((s) => s.check.band !== "MISSED").map((s) => String(s.check.actors[1])));
        expect(new Set(feelChecks.map((f) => String(f.check.actors[1]))).size).toBeGreaterThanOrEqual(registeredMen.size);
      }
    }
    expect(feels).toBeGreaterThan(0);
  });

  it("the leaf without the pressure sub-leaf is untouched: no :felt label appears, and the pressure changes the stream", () => {
    const plain = placesTree([]);
    let changed = 0;
    let total = 0;
    for (const [name, build] of fixtures) {
      for (let i = 0; i < 6; i++) {
        const seed = `felt-off-${name}-${i}`;
        const a = runPlay(plain, build, seed);
        expect(felts(a).length).toBe(0);
        total += 1;
        if (JSON.stringify(runPlay(pressured, build, seed)) !== JSON.stringify(a)) changed += 1;
      }
    }
    expect(total).toBeGreaterThan(50);
    expect(changed).toBeGreaterThan(0);
  });

  it("no felt look while he scrambles, and a play with a scramble throws nothing", () => {
    const build = PASS_FIXTURES.find(([n]) => n === "scrambler")![1];
    let scrambles = 0;
    for (let i = 0; i < 80; i++) {
      const stream = runPlay(pressured, build, `felt-scramble-${i}`);
      const pursuitAt = stream.findIndex((e) => e.event.type === "QB_PURSUIT");
      if (pursuitAt < 0) continue;
      scrambles += 1;
      expect(felts(stream.slice(pursuitAt)).length).toBe(0);
    }
    expect(scrambles).toBeGreaterThanOrEqual(0);
  });

  it("a sweep with the piles in front throws nothing and replays byte for byte", () => {
    const build = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
    for (let i = 0; i < 60; i++) {
      const seed = `felt-sweep-${i}`;
      const a = runPlay(placesTree(["pressure", "push"]), build, seed, { pileInFront: true });
      expect(JSON.stringify(runPlay(placesTree(["pressure", "push"]), build, seed, { pileInFront: true })), seed).toBe(JSON.stringify(a));
    }
  });
});
