import { describe, it, expect } from "vitest";
import { playerId, teamId, type CalendarStamp, type ContractYear, type PlayerContract, type PlayerState, type Team } from "@ff/contracts";
import { netSurplus, playerTradeValue, seasonsAheadFor, type AheadView, type MarketCurve, type TradeValueContext } from "../src/index.js";
import { TAG_GROUP } from "../src/cap/rules.js";
import { helpOf } from "../src/cap/valueForMoney.js";

// ADR-095 §3.1 (step 4): a man's net surplus value to a team, read off a hand-made league.
const A = teamId("T1"), B = teamId("T2");
const stamp = (season: number, phase: CalendarStamp["phase"], week = 1, day = 1): CalendarStamp => ({ season, phase, week, day });
const yr = (season: number, base: number, prorated: number): ContractYear => ({
  season, baseSalary: base, signingBonusProration: prorated, guarantees: { fullyGuaranteed: false }, capHit: base + prorated,
});
const man = (id: string, ovr: number): PlayerState => ({
  bio: { id: playerId(id), displayName: id, position: "WR", age: 27, heightIn: 74, weightLb: 200, draft: { year: 2021, round: 2, pick: 50 } },
  attributes: { kind: "true", values: { ovr }, traits: new Set() },
  condition: { stamina: 100, morale: 0 },
  personality: { needs: {}, type: "quiet" },
  teamId: A,
});
const star = man("star", 80);
const deal: PlayerContract = {
  player: star.bio.id, team: A, signedAt: stamp(2025, "OFF_RESET_FA"), kind: "VETERAN", signingBonus: 12e6,
  years: [yr(2026, 10e6, 4e6), yr(2027, 12e6, 4e6), yr(2028, 14e6, 4e6)],
};
const receivers = [man("a1", 70), man("a2", 62), man("b1", 66), man("b2", 55)];
const curve: MarketCurve = { grades: [50, 60, 70, 80, 90], apys: [1e6, 3e6, 8e6, 18e6, 30e6] };
const view = (years: number, change: number): AheadView => ({
  setToday: () => undefined, judgesAhead: () => true, rate: () => 0, forTeam: () => () => 0, dealShift: () => 0,
  ruleAge: () => 27, value: () => undefined, changeAt: (_t, _p, k) => change * k, doubtAt: () => 0, yearsAhead: () => years,
});
const ctx = (years: number, change = 0, at = stamp(2025, "OFF_RESET_FA", 2, 2) /* the 2026 league year */): TradeValueContext => ({
  people: {
    teams: [{ id: A, roster: [star.bio.id, receivers[0]!.bio.id, receivers[1]!.bio.id] } as Team, { id: B, roster: [receivers[2]!.bio.id, receivers[3]!.bio.id] } as Team],
    players: [star, ...receivers], contracts: [deal],
  },
  at, curves: new Map([[TAG_GROUP.WR, curve]]),
  rateFor: () => (p) => p.attributes.values["ovr"] ?? 50, view: view(years, change),
});

describe("a man's value to a team, read off the league (ADR-095 §3.1)", () => {
  it("counts the seasons the team looks ahead, his help to its men less what it would pay him without the bonus money", () => {
    const s = seasonsAheadFor(B, star, ctx(2));
    expect(s.map((x) => x.cost)).toEqual([10e6, 12e6]);
    expect(s[0]!.help).toBeCloseTo(helpOf({ position: "WR", here: [66, 55], grade: 80, curve }), 6);
    expect(seasonsAheadFor(B, star, ctx(3)).length).toBe(3);
    expect(seasonsAheadFor(B, star, ctx(3), true).length).toBe(3); // three at most, and his deal's three
  });

  it("the holder judges him without himself among the men he lifts; his expected change moves later seasons", () => {
    const own = seasonsAheadFor(A, star, ctx(1));
    expect(own[0]!.help).toBeCloseTo(helpOf({ position: "WR", here: [70, 62], grade: 80, curve }), 6);
    const fading = seasonsAheadFor(B, star, ctx(2, -5));
    expect(fading[1]!.help).toBeLessThan(fading[0]!.help);
  });

  it("at the deadline the buyer pays only the weeks left, so a rental is cheap", () => {
    const at = stamp(2026, "REGULAR_SEASON", 10, 2);
    expect(seasonsAheadFor(B, star, ctx(1, 0, at))[0]!.cost).toBe(5e6);
  });

  it("is the net surplus of those seasons, with the caller's stance and extras", () => {
    const c = ctx(2);
    expect(playerTradeValue(B, star, c, { stance: "BUY" })).toBeCloseTo(netSurplus({ seasons: seasonsAheadFor(B, star, c), stance: "BUY" }), 6);
    expect(playerTradeValue(B, man("nobody", 70), c)).toBe(0);
  });
});
