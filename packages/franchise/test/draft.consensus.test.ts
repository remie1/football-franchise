import { describe, it, expect } from "vitest";
import { playerId, type PlayerState, type Position } from "@ff/contracts";
import { CONSENSUS_ERROR, POSITION_VALUE, REPLACEMENT_GRADE, consensusBoard, type Rate } from "../src/draft/board.js";

function man(id: string, position: Position, ovr: number): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age: 21, heightIn: 74, weightLb: 230, draft: "PROSPECT" },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
  };
}
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;

describe("the public's board weighs position, like real big boards (ADR-086 §18)", () => {
  // Twenty quarterbacks and twenty backs the scouts rate the same.
  const qbs = Array.from({ length: 20 }, (_, i) => man(`qb${i}`, "QB", 70));
  const rbs = Array.from({ length: 20 }, (_, i) => man(`rb${i}`, "RB", 70));
  const all = [...qbs, ...rbs];
  const board = consensusBoard(all, rate, "media", 2027);

  it("ranks quarterbacks above backs of the same grade", () => {
    const top = [...board].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([id]) => String(id));
    expect(top.filter((id) => id.startsWith("qb")).length).toBeGreaterThanOrEqual(15);
  });

  it("gives each man his worth on the teams' scale: the public's grade above replacement times his position's value", () => {
    // Backed out of his worth, the public's grade sits about his rating, one error a man, CONSENSUS_ERROR wide.
    const errors = all.map((p) => board.get(p.bio.id)! / POSITION_VALUE[p.bio.position] + REPLACEMENT_GRADE - rate(p));
    const mean = errors.reduce((a, e) => a + e, 0) / errors.length;
    const sd = Math.sqrt(errors.reduce((a, e) => a + (e - mean) ** 2, 0) / (errors.length - 1));
    expect(Math.abs(mean)).toBeLessThan(2);
    expect(sd).toBeGreaterThan(CONSENSUS_ERROR * 0.6);
    expect(sd).toBeLessThan(CONSENSUS_ERROR * 1.4);
  });

  it("weighs one public grade a man: listed at quarterback or at back, the same man has the same error", () => {
    const asQb = consensusBoard([man("x", "QB", 66)], rate, "media", 2027).get(playerId("x"))!;
    const asRb = consensusBoard([man("x", "RB", 66)], rate, "media", 2027).get(playerId("x"))!;
    expect(asQb / POSITION_VALUE.QB).toBeCloseTo(asRb / POSITION_VALUE.RB, 9);
    expect(asQb).toBeGreaterThan(asRb);
  });

  it("is the same board for the same seed and draft, and new errors for another draft", () => {
    expect([...consensusBoard(all, rate, "media", 2027)]).toEqual([...board]);
    expect([...consensusBoard(all, rate, "media", 2028)]).not.toEqual([...board]);
  });
});
