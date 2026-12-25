import { describe, it, expect } from "vitest";
import { playerId, type PlayerState, type Position } from "@ff/contracts";
import { INSIDE_LB, POSITION_VALUE, choose, draftNeedAt, needAt, positionScale, scaledRate, type Rate } from "../src/draft/board.js";
import { draftRate } from "../src/draft/draftDay.js";

function man(id: string, position: Position, ovr: number, age = 25): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA" },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
  };
}
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;

describe("each position's scale (ADR-086 §15)", () => {
  // The league's tight ends read 6 points under its corners for the same worth.
  const league = [man("te1", "TE", 60), man("te2", "TE", 62), man("cb1", "CB", 66), man("cb2", "CB", 68)];
  const scale = positionScale(league, rate);

  it("adds to each position what brings its men to the league's average", () => {
    expect(scale.TE).toBeCloseTo(3);
    expect(scale.CB).toBeCloseTo(-3);
    const s = scaledRate(rate, scale);
    expect(s(man("x", "TE", 61))).toBeCloseTo(s(man("y", "CB", 67)));
  });

  it("lets a tight end a little further above his position than a corner is above his go first, though a corner is worth more", () => {
    const te = man("pte", "TE", 74), cb = man("pcb", "CB", 76);
    const board = new Map([[te.bio.id, 74], [cb.bio.id, 76]]);
    const plain = choose({ board, consensus: board, available: [te, cb], roster: [], rate, othersBeforeNext: Infinity });
    expect(plain.player.bio.id).toBe(cb.bio.id);
    const s = scaledRate(rate, scale);
    const scaledBoard = new Map([[te.bio.id, s(te)], [cb.bio.id, s(cb)]]);
    const scaled = choose({ board: scaledBoard, consensus: scaledBoard, available: [te, cb], roster: [], rate: s, othersBeforeNext: Infinity });
    expect(POSITION_VALUE.TE).toBeLessThan(POSITION_VALUE.CB);
    expect(scaled.player.bio.id).toBe(te.bio.id);
  });

  it("is empty with nobody on a roster", () => {
    expect(positionScale([], rate)).toEqual({});
  });
});

describe("the grade the draft picks by (ADR-086 §15; ADR-095 §10: the draft-day trades read it too)", () => {
  it("is the plain rate on each position's scale, read off the men on the teams' rosters only", () => {
    const onRosters = [man("te1", "TE", 60), man("te2", "TE", 62), man("cb1", "CB", 66), man("cb2", "CB", 68)];
    const prospects = [man("pte", "TE", 80), man("pcb", "CB", 50)];
    const teams = [{ roster: onRosters.map((p) => p.bio.id) }] as unknown as Parameters<typeof draftRate>[0]["teams"];
    const graded = draftRate({ teams, players: [...onRosters, ...prospects] }, rate);
    // The prospects, off every roster, leave the scale as the rostered men set it: tight ends +3, corners -3.
    expect(graded(man("x", "TE", 61))).toBeCloseTo(64);
    expect(graded(man("y", "CB", 67))).toBeCloseTo(64);
    expect(graded(prospects[0]!)).toBeCloseTo(scaledRate(rate, positionScale(onRosters, rate))(prospects[0]!));
  });
});

describe("inside linebackers as one group for the draft's need (ADR-086 §15)", () => {
  const room = [man("i1", "ILB", 72), man("i2", "ILB", 71), man("i3", "ILB", 60)];

  it("sees a full room of ILBs with no MLB as no need at MLB", () => {
    expect(needAt("MLB", room, rate)).toBe(1); // the old read: no MLB on the roster is a severe need
    expect(draftNeedAt("MLB", room, rate)).toBe(0);
    expect(draftNeedAt("ILB", room, rate)).toBe(0);
  });

  it("needs inside linebackers when the starter is weak or the room is thin", () => {
    const thin = [man("m1", "MLB", 55)];
    expect(INSIDE_LB.starters).toBe(1);
    expect(INSIDE_LB.wanted).toBe(3);
    expect(draftNeedAt("ILB", thin, rate)).toBeGreaterThan(0.9);
    expect(draftNeedAt("MLB", thin, rate)).toBe(draftNeedAt("ILB", thin, rate));
  });

  it("leaves every other position's need as it was", () => {
    const qbs = [man("q1", "QB", 64, 33), man("q2", "QB", 50)];
    expect(draftNeedAt("QB", qbs, rate)).toBe(needAt("QB", qbs, rate));
  });
});
