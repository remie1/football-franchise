import { describe, it, expect } from "vitest";
import { POSITION_PROFILES, createRng, playerId, teamId, type DraftClass, type PlayerState, type Position, type SeasonState, type StaffState, type Team } from "@ff/contracts";
import {
  CLASS_READ, REGRADE_MOMENTS, classNorm, classReads, classValue, fogAt, landingMissSd, landingReads, publicStrength, regradesPassed, trueStrength,
  classMultiplier, gmPickValue,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-095 step 5c: class grades and landing reads.
const POSITIONS = Object.keys(WANTED) as Position[];
function man(id: string, position: Position, ovr: number, teamIdOf?: string): PlayerState {
  const profile = POSITION_PROFILES[position];
  const values: Record<string, number> = { ovr };
  for (const a of [...profile.core, ...profile.keyPhysical]) values[a] = ovr;
  return {
    bio: { id: playerId(id), displayName: id, position, age: 22, heightIn: 74, weightLb: 230, draft: "PROSPECT", creditedSeasons: 0 },
    attributes: { kind: "true", values, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(teamIdOf ? { teamId: teamId(teamIdOf) } : {}),
  };
}
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
/** A class whose men are `lift` points better than usual. */
const makeClassWith = (lift: (draft: number) => number) => (draft: number): { draftClass: DraftClass; players: PlayerState[] } => {
  const rng = createRng("class", String(draft));
  const players = Array.from({ length: 300 }, (_, i) => man(`d${draft}-${i}`, rng.pick(POSITIONS), 40 + rng.int(0, 35) + lift(draft)));
  return { draftClass: { draft, prospects: players.map((p) => p.bio.id) }, players };
};

describe("class grades", () => {
  const makeClass = makeClassWith(() => 0);
  it("measure a class against the league's own average class", () => {
    const norm = classNorm(makeClass, rate);
    expect(norm.whole).toBeGreaterThan(0);
    expect(norm.firstRound).toBeLessThan(norm.whole);
    expect(classNorm(makeClass, rate)).toBe(norm);
    const strong = makeClassWith(() => 3)(2030).players;
    const usual = makeClass(2030).players;
    expect(trueStrength(strong, rate, norm).whole).toBeGreaterThan(trueStrength(usual, rate, norm).whole);
    expect(classValue(strong, rate).firstRound).toBeGreaterThan(classValue(usual, rate).firstRound);
  });
  it("count the regrade moments from the class's making to its combine", () => {
    expect(regradesPassed(2030, { season: 2027, phase: "OFF_SUMMER", week: 1, day: 1 })).toBe(0);
    expect(regradesPassed(2030, { season: 2028, phase: "REGULAR_SEASON", week: 1, day: 1 })).toBe(1);
    expect(regradesPassed(2030, { season: 2028, phase: "OFF_SUMMER", week: 1, day: 1 })).toBe(REGRADE_MOMENTS.length);
    expect(regradesPassed(2030, { season: 2029, phase: "OFF_DRAFT", week: 3, day: 4 })).toBe(2 * REGRADE_MOMENTS.length);
  });
  it("clear the fog as the draft nears, a step at a time, the same read for every GM", () => {
    expect(fogAt(0)).toBe(CLASS_READ.fogAtMaking);
    expect(fogAt(12)).toBeCloseTo(CLASS_READ.fogAtCombine, 9);
    const norm = { whole: 100, firstRound: 30, sdWhole: 0.06, sdFirstRound: 0.12 };
    const truth = { whole: 0.05, firstRound: 0.1 };
    let early = 0, late = 0;
    for (let d = 0; d < 400; d++) {
      early += Math.abs(publicStrength(truth, norm, 3000 + d, 0, "s").whole - truth.whole);
      late += Math.abs(publicStrength(truth, norm, 3000 + d, 12, "s").whole - truth.whole);
    }
    expect(late).toBeLessThan(early * 0.4);
    expect(publicStrength(truth, norm, 2030, 5, "s")).toEqual(publicStrength(truth, norm, 2030, 5, "s"));
  });
  it("move a first-round pick by the first round's grade and a later one by the whole class's", () => {
    const s = { whole: 0.05, firstRound: 0.12 };
    expect(classMultiplier(s, 10)).toBeCloseTo(1.12, 9);
    expect(classMultiplier(s, 60)).toBeCloseTo(1.05, 9);
    const base = gmPickValue({ at: 10, yearsAhead: 1, curve: "EVEN_HANDED" });
    expect(gmPickValue({ at: 10, yearsAhead: 1, curve: "EVEN_HANDED", classStrength: s })).toBeCloseTo(base * 1.12, 9);
  });
  it("read nothing for a class not made yet, or with no class maker", () => {
    const makeOne = makeClassWith(() => 0);
    const made = makeOne(2030);
    const people = { classes: [made.draftClass], players: [], heldProspects: made.players };
    const at = { season: 2028, phase: "REGULAR_SEASON" as const, week: 1, day: 1 };
    expect(classReads(makeOne, rate)(people, at, "s")(2030)).toBeDefined();
    expect(classReads(makeOne, rate)(people, at, "s")(2031)).toBeUndefined();
    expect(classReads(undefined, rate)(people, at, "s")(2030)).toBeUndefined();
  });
});

describe("landing reads", () => {
  const ids = ["A", "B", "C", "D"];
  // Team A is far the strongest; B the weakest.
  const level: Record<string, number> = { A: 80, B: 45, C: 60, D: 62 };
  const players = ids.flatMap((t) => POSITIONS.flatMap((pos) => Array.from({ length: WANTED[pos] }, (_, i) => man(`${t}-${pos}-${i}`, pos, level[t]!, t))));
  const teams = ids.map((t) => ({
    id: teamId(t), roster: players.filter((p) => String(p.teamId) === t).map((p) => p.bio.id), depthChart: {},
  })) as unknown as Team[];
  const gm = (skill: number): StaffState => ({ id: `gm${skill}`, attributes: { forecasting: skill, performanceAnalysis: skill } } as unknown as StaffState);
  const standings = (w: Record<string, number>, games: number): SeasonState => ({
    season: 2026, schedule: { season: 2026, games: [], byes: [] }, results: [],
    standings: ids.map((t) => ({ team: teamId(t), overall: { wins: w[t]!, losses: games - w[t]!, ties: 0 } })),
  }) as unknown as SeasonState;
  it("size each GM's miss by his read skill (ADR-094 §3)", () => {
    expect(landingMissSd(gm(25))).toBeCloseTo(0.6, 9);
    expect(landingMissSd(gm(85))).toBeCloseTo(0.45, 9);
    expect(landingMissSd(undefined)).toBeGreaterThan(0.45);
  });
  it("read strength before the games and the record once it is in", () => {
    const before = landingReads({ teams, players }, standings({ A: 0, B: 0, C: 0, D: 0 }, 0), 2027, "s")(gm(99));
    expect(before(teamId("B"))).toBe(1);
    expect(before(teamId("A"))).toBe(4);
    // Seventeen games in, the record decides: A went 2-15, B 15-2.
    const after = landingReads({ teams, players }, standings({ A: 2, B: 15, C: 8, D: 9 }, 17), 2027, "s")(gm(99));
    expect(after(teamId("A"))).toBe(1);
    expect(after(teamId("B"))).toBe(4);
    // A record from the season before the one that sets this draft's order is not read.
    const nextDraft = landingReads({ teams, players }, standings({ A: 2, B: 15, C: 8, D: 9 }, 17), 2028, "s")(gm(99));
    expect(nextDraft(teamId("B"))).toBe(1);
  });
});
