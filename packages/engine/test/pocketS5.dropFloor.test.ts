/**
 * ADR-089 step 5a, THE DROP FLOOR (§4.6, CHOSEN; plan §2.1 row 1; AM-9 `floor`).
 *
 * 1. The floor by the first read's depth class: QUICK 1.0, SHORT 1.5, INTERMEDIATE and DEEP 2.0 s;
 *    a screen (declared `airYards` below 0) has none. The engine's own cards (`game/playbook.ts`)
 *    each get theirs; the playbook's 28 concepts are a calibration test (the engine cannot import
 *    the playbook package).
 * 2. Before the floor no non-screen aimed pocket THROW is decided and no checkdown look is taken,
 *    pressured or clean; the s4 base does both before its floor on the same plays (the test bites).
 * 3. Throws on the run are not bound; every throwaway waits for `throwawayEarliestSeconds` (2.0),
 *    at or past every floor, so the floor never binds one.
 * 4. A forced tick before the floor goes to today's movement pick (`:movement`), with no throwaway
 *    before 2.0 s.
 * 5. A screen plays as the block without a floor.
 * 6. The floor reads the first read's route as RUN (guardian C9): a pre-snap hot conversion that
 *    puts the X's hot slant (QUICK) at the front of the progression gives the play the QUICK floor,
 *    not the INTERMEDIATE of the called first read or the DEEP of the X's called Go.
 */
import { describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { simulatePassPlay } from "../src/index.js";
import { PASS_CARDS } from "../src/game/playbook.js";
import { floorSecondsOf, isScreen } from "../src/sim/cleanPocket.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { Tunables } from "../src/tunables.js";
import { buildCleanPocketScenario, buildFrontScenario } from "./fixtures.js";
import { buildTeamSnapshot } from "./gameFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { S4L_TUNABLES, S4_TUNABLES } from "./step4Fixtures.js";
import { withPicture } from "./snapFixtures.js";
import {
  CLEAN_POCKET_FILED,
  DROP_FLOOR_FILED,
  S5L_TUNABLES,
  S5_TUNABLES,
  checkOf,
  cleanParts,
  floorOfPlay,
  restampS5,
  throwDecisionsOf,
  tickOfEvent,
  withCleanPocket,
} from "./step5Fixtures.js";

const PAIRS: readonly { readonly name: string; readonly base: Tunables; readonly arm: Tunables; readonly picture: boolean }[] = [
  { name: "S5 / S4", base: S4_TUNABLES, arm: S5_TUNABLES, picture: true },
  { name: "S5L / S4L", base: S4L_TUNABLES, arm: S5L_TUNABLES, picture: false },
  // The floor alone (E2's parts) on the step-4 tree without the picture.
  {
    name: "floor only / S4L",
    base: S4L_TUNABLES,
    arm: withCleanPocket(restampS5(S4L_TUNABLES, "fnv1a:7f5a00e2"), cleanParts({ d23: false, move: false, bump: false, breakOut: false, d23OnRun: false })),
    picture: false,
  },
];

const checkdownLooksBefore = (events: readonly MatchEventEnvelope[], floor: number): number =>
  events.filter((e) => e.event.type === "QB_READ" && (tickOfEvent(e) ?? 0) < floor && /:checkdown:[^:]+:read$/.test((e.event.payload as { varianceRoll: { rngLabel: string } }).varianceRoll.rngLabel)).length;

describe("ADR-089 step 5a: the drop floor by the first read", () => {
  it("QUICK 1.0, SHORT 1.5, INTERMEDIATE and DEEP 2.0 s; a screen has none", () => {
    expect(floorSecondsOf(DROP_FLOOR_FILED, "QUICK")).toBe(1.0);
    expect(floorSecondsOf(DROP_FLOOR_FILED, "SHORT")).toBe(1.5);
    expect(floorSecondsOf(DROP_FLOOR_FILED, "INTERMEDIATE")).toBe(2.0);
    expect(floorSecondsOf(DROP_FLOOR_FILED, "DEEP")).toBe(2.0);
    expect(isScreen({ airYards: -1 })).toBe(true);
    expect(isScreen({ airYards: -3 })).toBe(true);
    expect(isScreen({ airYards: 0 })).toBe(false);
    expect(isScreen({ airYards: 2 })).toBe(false);
  });

  it("every throwaway already waits for 2.0 s, at or past every floor, so the floor never binds one", () => {
    expect(DEFAULT_TUNABLES.qb.throwawayEarliestSeconds).toBe(2.0);
    expect(Math.max(...Object.values(DROP_FLOOR_FILED))).toBeLessThanOrEqual(DEFAULT_TUNABLES.qb.throwawayEarliestSeconds);
  });

  it("the engine's own cards: each first read's floor (pinned)", () => {
    const offense = buildTeamSnapshot("t-a", 0);
    const defense = buildTeamSnapshot("t-b", 0);
    const floors = Object.fromEntries(
      PASS_CARDS.map((card) => {
        const call = card.build(offense.offense, defense.defense);
        const first = call.routes.find((r) => r.receiver === call.readOrder[0]);
        if (first === undefined) throw new Error(`${card.name}: no first read`);
        return [card.name, isScreen(first) ? 0 : floorSecondsOf(DROP_FLOOR_FILED, first.depthClass)];
      }),
    );
    expect(floors).toEqual({ "Y Cross": 2.0, "Stick": 1.5, "Four Verticals": 2.0, "Quick Slants": 1.0 });
  });
});

describe("ADR-089 step 5a: before the floor nothing is decided in the pocket", () => {
  it("no aimed pocket throw is decided and no checkdown look is taken before the first read's floor; the s4 base does both", () => {
    let onTheRunEarlyAll = 0;
    for (const { name, base, arm, picture } of PAIRS) {
      let armThrows = 0;
      let baseEarly = 0;
      let baseEarlyLooks = 0;
      let onTheRunEarly = 0;
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 60; i++) {
          const { state, calls } = build();
          const c = picture ? withPicture(state, calls) : calls;
          const seed = `floor-${fixture}-${i}`;
          const x = simulatePassPlay(state, c, seed, arm).events;
          const b = simulatePassPlay(state, c, seed, base).events;
          const floor = floorOfPlay(x);
          expect(floorOfPlay(b)).toBe(floor);
          for (const d of throwDecisionsOf(x)) {
            armThrows += 1;
            if (d.onTheRun) {
              if (d.tick < floor) onTheRunEarly += 1;
              continue;
            }
            expect(d.tick, `${name} ${seed}`).toBeGreaterThanOrEqual(floor);
          }
          expect(checkdownLooksBefore(x, floor), `${name} ${seed}`).toBe(0);
          baseEarly += throwDecisionsOf(b).filter((d) => !d.onTheRun && d.tick < floor).length;
          baseEarlyLooks += checkdownLooksBefore(b, floor);
          // Every throwaway waits for 2.0 s, at or past every floor.
          for (const e of x) if (e.event.type === "THROWAWAY") expect(tickOfEvent(e) ?? 0).toBeGreaterThanOrEqual(2.0);
        }
      }
      expect(armThrows, name).toBeGreaterThan(300);
      expect(baseEarly, name).toBeGreaterThan(20);
      expect(baseEarlyLooks, name).toBeGreaterThan(0);
      onTheRunEarlyAll += onTheRunEarly;
    }
    // Item 3 (code-tests F10): a throw on the run is not bound; some are decided before the floor.
    expect(onTheRunEarlyAll).toBeGreaterThan(0);
  });

  it("a forced tick before the floor goes to today's movement pick (`:movement`), with no throwaway before 2.0 s", () => {
    let forcedEarly = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < 60; i++) {
        const { state, calls } = build();
        const x = simulatePassPlay(state, withPicture(state, calls), `floor-forced-${fixture}-${i}`, S5_TUNABLES).events;
        const floor = floorOfPlay(x);
        x.forEach((e, n) => {
          const c = checkOf(e);
          if (c?.checkKind !== "pocket_movement" || !(c.roll?.rngLabel ?? "").endsWith(":movement")) return;
          const tick = tickOfEvent(e) ?? 0;
          if (tick >= floor) return;
          forcedEarly += 1;
          const next = x.slice(n + 1).find((f) => f.event.type === "QB_DECISION" || checkOf(f)?.checkKind === "scramble");
          if (next?.event.type === "QB_DECISION") expect(["HOLD", "STEP_UP"]).toContain((next.event.payload as { choice: string }).choice);
        });
      }
    }
    expect(forcedEarly).toBeGreaterThan(0);
  });

  it("a screen (first read's air yards below 0) has no floor: it plays as the block without one", () => {
    // The filed block without the floor's key (never `dropFloor: undefined`), on the same stamp.
    const { dropFloor: _dropped, ...withoutKey } = CLEAN_POCKET_FILED;
    void _dropped;
    const noFloorClean = withCleanPocket(restampS5(S4L_TUNABLES, "fnv1a:7f5a0003"), withoutKey);
    let differ = 0;
    for (let i = 0; i < 80; i++) {
      const { state, calls } = buildCleanPocketScenario();
      const first = calls.offense.readOrder[0];
      const screen = { ...calls, offense: { ...calls.offense, routes: calls.offense.routes.map((r) => (r.receiver === first ? { ...r, airYards: -1 } : r)) } };
      const a = simulatePassPlay(state, screen, `screen-${i}`, S5L_TUNABLES).events;
      const b = simulatePassPlay(state, screen, `screen-${i}`, noFloorClean).events;
      expect(floorOfPlay(a)).toBe(0);
      expect(JSON.stringify(a), `screen-${i}`).toBe(JSON.stringify(b));
      // Not a screen: the floor binds somewhere in these plays.
      const c = simulatePassPlay(state, calls, `screen-${i}`, S5L_TUNABLES).events;
      const d = simulatePassPlay(state, calls, `screen-${i}`, noFloorClean).events;
      if (JSON.stringify(c) !== JSON.stringify(d)) differ += 1;
    }
    expect(differ).toBeGreaterThan(0);
  });
});

describe("ADR-089 step 5a: the floor after a hot conversion (guardian C9)", () => {
  it("a hot slant converted to the front of the progression gives the QUICK floor, and pocket throws come before 2.0 s", () => {
    let converted = 0;
    let quickWindow = 0;
    for (let i = 0; i < 200; i++) {
      const { state, calls } = buildFrontScenario({ extras: 1, hot: true });
      const x = simulatePassPlay(state, calls, `hotfloor-${i}`, S5L_TUNABLES).events;
      const start = x.find((e) => e.event.type === "PLAY_START");
      if (start?.event.type !== "PLAY_START") throw new Error("no PLAY_START");
      const offense = (start.event.payload as { readonly offense: unknown }).offense as { readonly hotConversions?: readonly { readonly receiver: string }[]; readonly readOrder: readonly string[] };
      const x1 = calls.offense.routes[0];
      if (x1 === undefined) throw new Error("fixture has no X");
      if ((offense.hotConversions ?? []).length === 0) {
        expect(floorOfPlay(x), `hotfloor-${i}`).toBe(2.0);
        continue;
      }
      converted += 1;
      // The called first read is the Dig (INTERMEDIATE) and the X's called route the Go (DEEP).
      expect(x1.depthClass).toBe("DEEP");
      expect(calls.offense.routes.find((r) => r.receiver === calls.offense.readOrder[0])?.depthClass).toBe("INTERMEDIATE");
      expect(String(offense.readOrder[0])).toBe(String(x1.receiver));
      expect(floorOfPlay(x), `hotfloor-${i}`).toBe(1.0);
      for (const d of throwDecisionsOf(x)) {
        if (d.onTheRun) continue;
        expect(d.tick, `hotfloor-${i}`).toBeGreaterThanOrEqual(1.0);
        if (d.tick < 2.0) quickWindow += 1;
      }
    }
    expect(converted).toBeGreaterThan(50);
    // Read from the called routes, the floor would be 2.0 and none of these would be decided.
    expect(quickWindow).toBeGreaterThan(10);
  });
});
