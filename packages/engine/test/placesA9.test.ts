/**
 * ADR-089 A9 (the owner's "one real drop for all", 2026-12-19) and P27's ARRIVED rule, under the places.
 *
 * - Grounding's spot (`FOUL.yardLine`) and a scramble's start read the quarterback's real depth on the moving drop
 *   (`PlacesBook.qbAt`, his moves included) at the tick, not the card's `dropDepthYards`. The depth is the frame's own `qb.y`
 *   (written at the top of the same tick, a tenth), so a frame is the witness. Whole yards for the run (a play's yards are whole),
 *   tenths for the spot (a place on the field).
 * - Without the places the card's drop is read exactly as before (the helpers' arguments are unchanged).
 * - Every ARRIVED man is at the quarterback's place on every frame, distance 0, a driven pile's man (approach PUSH) included.
 * Ratings are named by registry id in comments (pocketFeel, awareness), never by display names.
 */
import { describe, expect, it } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import type { PlacesFrame } from "../src/sim/places.js";
import { groundingSpot } from "../src/sim/grounding.js";
import { scrambleRunYards, scrambleStartYards } from "../src/sim/outs.js";
import { PLACES_PUSH_START } from "../src/tunables.js";
import { PASS_FIXTURES, tickOf } from "./pocketTunables.js";
import { CLOSE_PILE, CONED_TREE, placesTree, runPlay } from "./placesFixtures.js";
import { OUTS_UNSEEN } from "./step7Fixtures.js";
import { withOuts } from "./step6Fixtures.js";

const typeOf = (e: MatchEventEnvelope): string => (e.event as { type: string }).type;
const payloadOf = (e: MatchEventEnvelope): Record<string, unknown> => (e.event as unknown as { payload: Record<string, unknown> }).payload;
const frameOf = (e: MatchEventEnvelope): PlacesFrame => payloadOf(e) as unknown as PlacesFrame;
const bullRush = PASS_FIXTURES.find(([n]) => n === "bull rush")![1];
const pushClose = placesTree(["pressure", "push"], { pile: CLOSE_PILE, push: PLACES_PUSH_START });
const full = placesTree(["pressure", "push", "giveGround"]);

describe("A9: without the places the helpers read the card's drop", () => {
  it("the spot is the line less the drop and a scramble's start and zero-gain end are minus the drop, as before", () => {
    expect(groundingSpot(25, 5)).toBe(20);
    expect(groundingSpot(5, 7)).toBe(-2);
    expect(scrambleStartYards("EVERY_RUN", 7)).toBe(-7);
    expect(scrambleStartYards("ZERO_GAIN_ONLY", 7)).toBeUndefined();
    expect(scrambleRunYards("ZERO_GAIN_ONLY", 5, 0)).toBe(-5);
    expect(scrambleRunYards("ZERO_GAIN_ONLY", 5, 3)).toBe(3);
  });
  it("handed the real depth the same helpers follow it (a tenth for the spot, whole yards for the run)", () => {
    expect(groundingSpot(25, 6.3)).toBeCloseTo(18.7, 9);
    expect(scrambleRunYards("ZERO_GAIN_ONLY", 6, 0)).toBe(-6);
  });
});

describe("A9: under the places the spot and the scramble end follow his real depth at the tick", () => {
  it("a zero-gain scramble ends at minus his real depth at the tick he left, whole yards, and a grounding spot is the line less the frame's depth", { timeout: 600_000 }, () => {
    let scrambles = 0;
    let grounded = 0;
    let differsFromCard = 0;
    for (const tree of [full, pushClose]) {
      for (const [name, build] of PASS_FIXTURES) {
        for (let i = 0; i < 300; i++) {
          const { state, calls } = build();
          const stream = runPlay(tree, build, `a9-${name}-${i}`, { pileInFront: i % 2 === 1 });
          const frameIdx = (before: number): PlacesFrame | undefined => {
            for (let k = before - 1; k >= 0; k--) if (typeOf(stream[k]!) === "POCKET_PLACES") return frameOf(stream[k]!);
            return undefined;
          };
          const run = stream.findIndex((e) => typeOf(e) === "RUN_RESOLUTION" && payloadOf(e).carryType === "SCRAMBLE");
          if (run >= 0 && (payloadOf(stream[run]!).yards as number) <= 0) {
            // The frame of the tick he left on (his QB_PURSUIT's `sinceTick`): the last frame is written no later than that tick, none after it.
            const leftAt = stream.findIndex((e) => typeOf(e) === "QB_PURSUIT");
            const f = frameIdx(leftAt)!;
            const depth = -f.qb.y;
            // The start rule is the zero-gain rule: a run that gained nothing ends at minus his real depth.
            const yards = payloadOf(stream[run]!).yards as number;
            if (yards < 0) {
              expect(yards, `${name} ${i}`).toBe(-Math.round(depth));
              expect(Number.isInteger(yards)).toBe(true);
              if (Math.round(depth) !== calls.offense.dropDepthYards) differsFromCard += 1;
              scrambles += 1;
            }
          }
          const foul = stream.findIndex((e) => typeOf(e) === "FOUL" && payloadOf(e).kind === "INTENTIONAL_GROUNDING");
          if (foul >= 0) {
            const f = frameIdx(foul)!;
            expect(payloadOf(stream[foul]!).yardLine as number, `${name} ${i}`).toBeCloseTo(state.ballOn + f.qb.y, 9);
            expect(tickOf(stream[foul]!)).toBeDefined();
            grounded += 1;
          }
        }
      }
    }
    expect(scrambles + grounded).toBeGreaterThan(0);
    // Report what a sweep saw so the pins are not vacuous.
    expect(scrambles).toBeGreaterThan(0);
    expect(differsFromCard).toBeGreaterThan(0);
  });
});

describe("A9: under EVERY_RUN the run starts at minus his real depth at the tick he left", () => {
  it("every scramble run's yards are the zone events' sum less his real depth (whole yards) at his escape's tick", { timeout: 600_000 }, () => {
    const base = withOuts(CONED_TREE, { ...OUTS_UNSEEN, scrambleStart: "EVERY_RUN" });
    const tree = placesTree(["pressure", "push", "giveGround"], {}, base);
    let checked = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 150; i++) {
        const stream = runPlay(tree, build, `a9-every-${name}-${i}`, { pileInFront: i % 2 === 1 });
        const run = stream.findIndex((e) => typeOf(e) === "RUN_RESOLUTION" && payloadOf(e).carryType === "SCRAMBLE");
        if (run < 0) continue;
        const leftAt = stream.findIndex((e) => typeOf(e) === "QB_PURSUIT");
        let depth: number | undefined;
        for (let k = leftAt - 1; k >= 0 && depth === undefined; k--) if (typeOf(stream[k]!) === "POCKET_PLACES") depth = -frameOf(stream[k]!).qb.y;
        const { state } = build();
        const zones = stream.flatMap((e) => (typeOf(e) === "RUSH_ZONE" ? [payloadOf(e).yardsInZone as number] : []));
        const sum = zones.reduce((a, b) => a + b, 0);
        // A run that reached the goal line is cut there, the one case the zone sum is not the run's end.
        if (sum - Math.round(depth!) >= 100 - state.ballOn - 2) continue;
        expect(payloadOf(stream[run]!).yards as number, `${name} ${i}`).toBe(sum - Math.round(depth!));
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("P27: every ARRIVED man is at the quarterback", () => {
  it("on every frame of a sweep an ARRIVED rusher stands at the quarterback's place with distance 0, a PUSH arrival included", { timeout: 600_000 }, () => {
    let arrived = 0;
    let push = 0;
    for (let i = 0; i < 120; i++) {
      const stream = runPlay(pushClose, bullRush, `a9-arrived-${i}`, { pileInFront: true });
      const pushMen = new Set(
        stream.flatMap((e) => (typeOf(e) === "RUSH_THREAT" && payloadOf(e).approach === "PUSH" ? [String(payloadOf(e).rusher)] : [])),
      );
      for (const e of stream) {
        if (typeOf(e) !== "POCKET_PLACES") continue;
        const f = frameOf(e);
        for (const r of f.rushers) {
          if (r.state !== "ARRIVED") continue;
          expect(r.x, `${i}`).toBe(f.qb.x);
          expect(r.y, `${i}`).toBe(f.qb.y);
          expect(r.distanceYards, `${i}`).toBe(0);
          arrived += 1;
          if (pushMen.has(String(r.rusher))) push += 1;
        }
      }
    }
    expect(arrived).toBeGreaterThan(0);
    expect(push).toBeGreaterThan(0);
  });
});
