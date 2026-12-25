/**
 * ADR-089 step 3, E4 — THE LATE, WEAK BLOCK (plan §2.4; AM-2's `lateBlock`): the records it keeps and
 * the gates it sits behind. Its ticks and dice are `lateBlockL.test.ts`'s.
 *
 *  1. The beaten threat keeps the man's origin, names the touching CHECK, takes §4.0's row 3 and a won
 *     rep's travel.
 *  2. A carried record's late ticks name the carrier and keep the toucher.
 *  3. The clean bench's t_e 50 never engages; legacy and the trees without step 3 never build one; the
 *     free-run block without a late block keeps touched men's times.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/resolve/lateBlock.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/lateBlock.js")>();
  return {
    ...real,
    resolveLateTickL: vi.fn(real.resolveLateTickL),
    lateThreatOf: vi.fn(real.lateThreatOf),
  };
});

import { playerId } from "@ff/contracts";
import type { MatchEvent, MatchEventEnvelope, PlayerId } from "@ff/contracts";
import { simulatePassPlay } from "../src/index.js";
import { lateThreatOf, resolveLateTickL } from "../src/resolve/lateBlock.js";
import { travelSecondsFor } from "../src/resolve/rushThreat.js";
import type { Tunables } from "../src/tunables.js";
import {
  FREE_RUN_FILED,
  L5_TUNABLES,
  LATE_BLOCK_FILED,
  RULE_SETS,
  isStep3,
  L5F_TUNABLES,
  L3_TUNABLES,
  tickOf,
  withStep3,
} from "./pocketTunables.js";
import { frontWithPicture, withPicture } from "./snapFixtures.js";
import type { Step3FrontOptions } from "./snapFixtures.js";

const spies = [resolveLateTickL, lateThreatOf].map((f) => vi.mocked(f));
afterEach(() => {
  for (const s of spies) s.mockClear();
});

const id = (s: string): PlayerId => playerId(s);
const DE1 = id("de1");
const DT1 = id("dt1");
const BLZ0 = id("blz0");
const RB1 = id("rb1");
const LT1 = id("lt1");

type CheckPayload = Extract<MatchEvent, { type: "CHECK" }>["payload"];

function play(options: Step3FrontOptions, seed: string, tunables: Tunables = L3_TUNABLES) {
  const f = frontWithPicture(options);
  return { f, events: simulatePassPlay(f.scenario.state, f.calls, seed, tunables).events };
}

const checks = (events: readonly MatchEventEnvelope[], kind: string): { payload: CheckPayload; at: number; tick: number | undefined }[] =>
  events.flatMap((e, at) =>
    e.event.type === "CHECK" && e.event.payload.checkKind === kind ? [{ payload: e.event.payload, at, tick: tickOf(e) }] : [],
  );

/** The late block's ticks: `pass_rush_tick` CHECKs naming a pre-snap CHECK. */
const lateTicks = (events: readonly MatchEventEnvelope[]) => checks(events, "pass_rush_tick").filter((c) => String(c.payload.rollRef).includes("/presnap/"));

function findSeed(prefix: string, options: Step3FrontOptions, holds: (events: readonly MatchEventEnvelope[]) => boolean, limit = 400): string {
  for (let i = 0; i < limit; i++) {
    const seed = `${prefix}-${i}`;
    if (holds(play(options, seed).events)) return seed;
  }
  throw new Error(`no seed in ${limit} for ${prefix}`);
}

const pickupBand = (events: readonly MatchEventEnvelope[]): string | undefined => checks(events, "blitz_pickup")[0]?.payload.band;
const stuntBand = (events: readonly MatchEventEnvelope[], n = 0): string | undefined => checks(events, "stunt_communication")[n]?.payload.band;

describe("ADR-089 step 3, E4: the beaten threat", () => {
  it("keeps his origin and band, names the touching CHECK, takes row 3's approach and a won rep's travel", () => {
    // de1 (EDGE) loops behind dt1; with lt1 on him a missed exchange is a LATE_EXCHANGE, touched.
    const options: Step3FrontOptions = { extras: 2, stunts: [{ penetrator: DT1, looper: DE1, complexity: "TRIPLE" }] };
    let beaten = 0;
    for (let i = 0; i < 400 && beaten < 6; i++) {
      const seed = `beaten-${i}`;
      const { events } = play(options, seed);
      const touches = [
        ...(stuntBand(events) === "LATE_EXCHANGE" ? [{ who: DE1, check: checks(events, "stunt_communication")[0]?.payload, origin: "STUNT_LOOPER", approach: "ARC", toucher: LT1, alignment: "EDGE" as const }] : []),
        ...(pickupBand(events) === "RAN_THROUGH" ? [{ who: BLZ0, check: checks(events, "blitz_pickup")[0]?.payload, origin: "PICKUP_LOST", approach: "THROUGH", toucher: RB1, alignment: "INTERIOR" as const }] : []),
      ];
      for (const t of touches) {
        for (const tick of lateTicks(events).filter((c) => c.payload.actors[0] === t.who)) {
          expect(tick.payload.actors).toEqual([t.who, t.toucher]);
          expect(tick.payload.rollRef).toBe(t.check?.roll?.rngLabel);
        }
        const won = events.find((e) => e.event.type === "RUSH_THREAT" && e.event.payload.rusher === t.who && e.event.payload.state === "TRAVELLING");
        if (won === undefined || won.event.type !== "RUSH_THREAT") continue;
        const payload = won.event.payload;
        const tick = tickOf(won);
        expect(tick).toBeDefined();
        expect(payload.origin).toBe(t.origin);
        expect(payload.rollRef).toBe(t.check?.roll?.rngLabel);
        expect(payload.approach).toBe(t.approach);
        const m = lateTicks(events).find((c) => c.payload.actors[0] === t.who && c.tick === tick)?.payload.margin ?? 0;
        const move = "SPEED"; // the front's default move for both
        const position = t.who === DE1 ? "DE" : "OLB";
        const travel = travelSecondsFor(L3_TUNABLES, t.alignment, move, m, position);
        expect(payload.etaTick).toBe(Number(((tick ?? 0) + travel).toFixed(1)));
        // P5 (E6b; the Orchestrator's FID-F-9 ruling): the beaten late threat publishes the nominal
        // pair it was built with, a won rep's travel times the one nominal closing speed.
        const nominal = L3_TUNABLES.arrival.nominalClosingSpeedYardsPerSecond;
        expect(payload.closingSpeed).toBe(nominal);
        expect(payload.distanceYards).toBe(travel * nominal);
        beaten += 1;
      }
    }
    expect(beaten).toBeGreaterThanOrEqual(6);
  });
});

describe("ADR-089 step 3, E4: a carried record", () => {
  it("a passed-off twist hands the touched record on: the late ticks name the carrier and keep the toucher", () => {
    // blz0 (RAN_THROUGH by rb1) twists with de1, whom lt1 blocks; passed off, de1 carries blz0's record.
    const options: Step3FrontOptions = { extras: 2, stunts: [{ penetrator: BLZ0, looper: DE1, complexity: "T_E" }] };
    let carried = 0;
    for (let i = 0; i < 400 && carried < 4; i++) {
      const { events } = play(options, `carried-${i}`);
      if (pickupBand(events) !== "RAN_THROUGH" || !String(stuntBand(events)).startsWith("PASSED_OFF")) continue;
      const pickup = checks(events, "blitz_pickup")[0]?.payload;
      const late = lateTicks(events);
      if (late.length === 0) continue; // the play ended before t_e
      expect(pickup?.actors).toEqual([RB1, BLZ0]);
      for (const t of late) {
        expect(t.payload.actors).toEqual([DE1, RB1]);
        expect(t.payload.rollRef).toBe(pickup?.roll?.rngLabel);
      }
      // blz0 is now lt1's man, an ordinary rep.
      expect(checks(events, "pass_rush_rep").some((c) => c.payload.actors[0] === BLZ0 && c.payload.actors[1] === LT1)).toBe(true);
      carried += 1;
    }
    expect(carried).toBe(4);
  });
});

describe("ADR-089 step 3, E4: the gates", () => {
  it("t_e 50 (the clean bench) never engages: no tick, never a threat", () => {
    const bench = withStep3(L3_TUNABLES, { lateBlock: { engageSeconds: 50, weakMultiplier: 0.1 } });
    const options: Step3FrontOptions = { extras: 2 };
    const seed = findSeed("bench", options, (e) => pickupBand(e) === "RAN_THROUGH");
    const { events } = play(options, seed, bench);
    expect(vi.mocked(lateThreatOf)).not.toHaveBeenCalled();
    expect(checks(events, "pass_rush_tick").some((c) => c.payload.actors[0] === BLZ0)).toBe(false);
    expect(events.some((e) => e.event.type === "RUSH_THREAT" && e.event.payload.rusher === BLZ0)).toBe(false);
  });

  it("legacy and the trees without step 3 never build a late block", () => {
    for (const { name, tunables } of RULE_SETS) {
      if (isStep3(name)) continue;
      for (let i = 0; i < 30; i++) {
        const f = frontWithPicture({ extras: 2, stunts: [{ penetrator: DT1, looper: DE1, complexity: "TRIPLE" }] });
        const { snap: _snap, ...plain } = f.calls;
        simulatePassPlay(f.scenario.state, plain, `gate-${i}`, tunables);
      }
    }
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it("reading C runs no late block; the free-run block without one keeps touched men's times", () => {
    const options: Step3FrontOptions = { extras: 2 };
    const seed = findSeed("no-late", options, (e) => pickupBand(e) === "RAN_THROUGH");
    // The search plays under L3_TUNABLES, which runs late blocks; only the arms below are counted.
    for (const s of spies) s.mockClear();
    for (const tunables of [
      withStep3(L5F_TUNABLES, { freeRun: { ...FREE_RUN_FILED, reading: "C" } }),
      withStep3(L5F_TUNABLES, { freeRun: FREE_RUN_FILED }),
    ]) {
      const { events } = play(options, seed, tunables);
      expect(lateTicks(events)).toHaveLength(0);
      expect(events.some((e) => e.event.type === "RUSH_THREAT" && e.event.payload.rusher === BLZ0 && tickOf(e) === undefined)).toBe(true);
    }
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });

  it("the late block plays with the free-run block, and only with a late block in the tree", () => {
    const options: Step3FrontOptions = { extras: 2 };
    const seed = findSeed("l-plays", options, (e) => pickupBand(e) === "RAN_THROUGH");
    for (const s of spies) s.mockClear();
    const l = withStep3(L5_TUNABLES, { freeRun: FREE_RUN_FILED, lateBlock: LATE_BLOCK_FILED });
    const { events } = play(options, seed, l);
    expect(lateTicks(events).length).toBeGreaterThan(0);
    expect(vi.mocked(resolveLateTickL)).toHaveBeenCalled();
    // The free-run block alone builds no late block; its touched men keep today's times.
    for (const s of spies) s.mockClear();
    const f = frontWithPicture(options);
    const lFree = withStep3(L5_TUNABLES, { freeRun: FREE_RUN_FILED });
    expect(() => simulatePassPlay(f.scenario.state, withPicture(f.scenario.state, f.calls), "l-free", lFree)).not.toThrow();
    for (const s of spies) expect(s).not.toHaveBeenCalled();
  });
});
