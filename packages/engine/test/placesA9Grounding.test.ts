/**
 * ADR-089 A9 (the owner's "one real drop for all", 2026-12-19): grounding's spot under the places is the line less his real
 * depth at the throw tick (`-qbAt(tick).y`, his moves included), a tenth, in place of the card's `dropDepthYards`. A wrong
 * throwaway is forced at the hemmed-in pick with no route at its break (the two seams `pocketGrounding.test.ts` uses), so the
 * call is read on the places' own frame of that tick, the witness of his depth. The card's drop is moved to 11 so no spot can
 * agree with it by chance. Ratings are named by registry id in comments (pocketFeel, awareness), never by display names.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return { ...real, hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => real.hemmedRanking(...a).map((x) => ({ ...x, response: "THROWAWAY" as const })) };
});
// The two devices that bring the hemmed-in pick on the play's tick: no route has reached its break, his one escape is spent, and the
// tick is a clean expiry whatever its status (every fixture's rush is felt, so a real clean expiry does not come on these plays).
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return { ...real, throwawayLegalInPocket: () => false, escapeLeft: () => false };
});
vi.mock("../src/sim/cleanPocket.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/cleanPocket.js")>();
  return { ...real, cleanExpiry: (f: Parameters<typeof real.cleanExpiry>[0]) => f.mustDecide && !f.forced && !f.scrambling && !f.contested };
});

import type { MatchEventEnvelope } from "@ff/contracts";
import type { PlacesFrame } from "../src/sim/places.js";
import { PASS_FIXTURES, tickOf } from "./pocketTunables.js";
import { placesTree, runPlay } from "./placesFixtures.js";
import { pictureWithBlockersFor, withPileInFront } from "./snapFixtures.js";
import { playS7L, withDeclaredAlignments } from "./step7Fixtures.js";
import type { Tunables } from "../src/tunables.js";

const typeOf = (e: MatchEventEnvelope): string => (e.event as { type: string }).type;
const payloadOf = (e: MatchEventEnvelope): Record<string, unknown> => (e.event as unknown as { payload: Record<string, unknown> }).payload;

describe("A9: grounding's spot under the places", () => {
  it("FOUL.yardLine is the line of scrimmage less his depth on the frame of the throw's tick, a tenth, for the gun and under center, and not the card's drop", { timeout: 600_000 }, () => {
    const tree: Tunables = placesTree(["pressure", "push", "giveGround"]);
    let fouls = 0;
    let off = 0;
    let moved = 0;
    for (const [name, build] of PASS_FIXTURES) {
      for (let i = 0; i < 100; i++) {
        const { state, calls } = build();
        const carded = { ...calls, offense: { ...calls.offense, dropDepthYards: 11 } };
        const picture = { ...carded, snap: pictureWithBlockersFor(state, carded, { ballX: 0 }) };
        const placed = i % 2 === 1 ? withPileInFront(picture) : picture;
        const stream = playS7L(state, withDeclaredAlignments(state, placed, tree), `a9-ground-${name}-${i}`, tree).stream;
        const k = stream.findIndex((e) => typeOf(e) === "FOUL" && payloadOf(e).kind === "INTENTIONAL_GROUNDING");
        if (k < 0) continue;
        const at = tickOf(stream[k]!)!;
        const frame = stream.flatMap((e) => (typeOf(e) === "POCKET_PLACES" && tickOf(e) === at ? [payloadOf(e) as unknown as PlacesFrame] : []))[0];
        expect(frame, `${name} ${i}: a frame of the throw's tick`).toBeDefined();
        const spot = payloadOf(stream[k]!).yardLine as number;
        expect(spot, `${name} ${i}`).toBeCloseTo(state.ballOn + frame!.qb.y, 9);
        expect(Number((spot * 10).toFixed(6)) % 1, `${name} ${i}: a tenth`).toBeCloseTo(0, 6);
        if (spot !== state.ballOn - 11) off += 1;
        const snapFrame = stream.flatMap((e) => (typeOf(e) === "POCKET_PLACES" && tickOf(e) === 0 ? [payloadOf(e) as unknown as PlacesFrame] : []))[0]!;
        if (frame!.qb.y !== snapFrame.qb.y) moved += 1;
        fouls += 1;
      }
    }
    expect(fouls).toBeGreaterThan(0);
    expect(off).toBe(fouls);
    // The drop's own motion shows: on some play he is deeper at the throw than at the snap.
    expect(moved).toBeGreaterThan(0);
  });
});
