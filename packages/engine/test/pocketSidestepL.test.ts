/**
 * ADR-089 relocated 5b build fault (arm N10, seed set 2, shape L): "a sidestep against <rusher>, who has
 * no live threat". On the gradual clock a man ARRIVED at the top of tick T is published, and the same
 * tick's line rep can then reset him (a blocker's win clears his threat), after the grid's list of
 * arrived men was built. The contact site then offered SIDESTEP against a man with nothing left to dodge.
 * The football: a man whose threat was reset or retired before the dodge resolves is not dodged (as the
 * pick's `sidestepTarget` already says: "a man this tick's line battle reset is not dodged, as the escape's
 * catch drops him"), so no SIDESTEP row is offered against him; he still gets his FIGHT/THROWAWAY pick and
 * contest as before.
 *
 * The line rep's reset is forced here by the band table's `reset` flag (clearsThreat true for every band
 * that does not start a threat), which produces the same shape on the filed fixtures: JF on H0's tree on L,
 * the bull-rush fixture, seed `scan-292` threw before the fix.
 */
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/resolve/rushThreat.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/resolve/rushThreat.js")>();
  return { ...real, clearsThreat: () => true };
});

import { PASS_FIXTURES } from "./pocketTunables.js";
import { withPicture } from "./snapFixtures.js";
import { JFLH_TUNABLES, playS7L, withDeclaredAlignments } from "./step7Fixtures.js";

const bull = PASS_FIXTURES.find(([name]) => name === "bull rush")![1];
const play = (i: number) => {
  const a = bull();
  const calls = withDeclaredAlignments(a.state, withPicture(a.state, a.calls), JFLH_TUNABLES);
  return playS7L(a.state, calls, `scan-${i}`, JFLH_TUNABLES);
};

describe("ADR-089 step 7 on shape L: no sidestep against a man the tick's line battle reset", () => {
  it("the play that threw plays, and the same stream twice", () => {
    const first = play(292);
    expect(JSON.stringify(play(292).stream)).toBe(JSON.stringify(first.stream));
  });

  it("300 seeds of the same fixture play with no throw", () => {
    for (let i = 0; i < 300; i++) expect(() => play(i), `seed ${i}`).not.toThrow();
  });
});
