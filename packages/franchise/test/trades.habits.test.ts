/**
 * ADR-095 step 7: each GM's habits read off the league (`trades/habits.ts`), and the traditional GM's
 * truer read of a man's own growth (`seasonsAheadFor` with a read, §3.3).
 */
import { describe, expect, it } from "vitest";
import {
  playerId, staffId, teamId,
  type CalendarStamp, type ContractYear, type DraftPick, type PlayerContract, type PlayerState, type RelationshipView, type SeasonState,
  type StaffContract, type StaffState, type Team,
} from "@ff/contracts";
import { seasonsAheadFor, type AheadView, type MarketCurve, type TradeValueContext } from "../src/index.js";
import { TAG_GROUP } from "../src/cap/rules.js";
import {
  MIDDLE_HABITS, RISK_AVERSION, bodyScore, drawRiskAversion, faithInStaff, habitsReader, pressureToday, rawNotProducingReader, riskAversionOf,
} from "../src/trades/habits.js";
import { pickWorth, tradeSide, type MarketContext } from "../src/trades/market.js";
import { OWN_CURVE_READ } from "../src/trades/playerValue.js";
import { viewKey } from "../src/relationships/ledger.js";

const A = teamId("T1"), B = teamId("T2");
const at = (season: number, phase: CalendarStamp["phase"], week = 1, day = 2): CalendarStamp => ({ season, phase, week, day });

const staffer = (id: string, role: StaffState["role"], team: typeof A | undefined, seasons: [number, number][] = [], attributes: Record<string, number> = {}): StaffState => ({
  id: staffId(id), displayName: id, role, age: 50, attributes: { politics: 50, talentEvaluation: 50, ...attributes }, lineage: [], personalityType: "quiet",
  ...(team ? { teamId: team } : {}),
  career: team ? [{
    level: "NFL", role, team, employer: "x", firstSeason: seasons[0]?.[0] ?? 2025,
    seasons: seasons.map(([season, wins]) => ({ season, record: { wins, losses: 17 - wins, ties: 0 } })),
  }] : [],
} as unknown as StaffState);

describe("fear of the unknown, a trait held for life", () => {
  it("is drawn by his id on its own fork, 0..100, and the one he holds wins", () => {
    const gm = staffer("GM-A", "GM", A);
    const d = drawRiskAversion(gm, "seed-1");
    expect(d).toBe(drawRiskAversion(gm, "seed-1"));
    expect(d).toBeGreaterThanOrEqual(0);
    expect(d).toBeLessThanOrEqual(100);
    expect(riskAversionOf({ ...gm, attributes: { ...gm.attributes, [RISK_AVERSION]: 12 } }, "seed-1")).toBe(12);
  });
});

describe("faith in his coaches", () => {
  const gm = staffer("GM-A", "GM", A);
  const hc = staffer("HC-A", "HEAD_COACH", A);
  const view = (score: number): RelationshipView => ({ from: gm.id, of: { staff: hc.id }, score });
  it("is his view of his head coach, -100..100 read as 0..1, and the middle with no view or no coach", () => {
    expect(faithInStaff(gm, hc, new Map([[viewKey(gm.id, { staff: hc.id }), 100]]))).toBeCloseTo(1, 6);
    const read = habitsReader({ at: at(2026, "TRAINING_CAMP"), teamCount: 2, staff: [gm, hc], views: [view(-60)], seed: "s" });
    expect(read(gm, A).faithInStaff).toBeCloseTo(0.2, 6);
    expect(faithInStaff(gm, hc, new Map())).toBe(0.5);
    expect(faithInStaff(gm, undefined, new Map())).toBe(0.5);
  });
});

describe("job pressure", () => {
  const losing = staffer("GM-L", "GM", A, [[2024, 3], [2025, 2]]);
  const winning = staffer("GM-W", "GM", A, [[2024, 13], [2025, 12]]);
  const president = staffer("PR-A", "PRESIDENT", A);
  const spring = { at: at(2025, "OFF_RESET_FA"), teamCount: 32, staff: [president], seed: "s" };
  it("out of season reads his seasons done with an even season so far: a losing GM feels more of it", () => {
    expect(pressureToday(losing, A, spring)).toBeGreaterThan(pressureToday(winning, A, spring));
  });
  it("in the regular season reads the record to date, and the last year of his deal adds to it", () => {
    const gm = staffer("GM-M", "GM", A, [[2025, 9]]);
    const state = (wins: number) => ({ standings: [{ team: A, overall: { wins, losses: 8 - wins, ties: 0 } }] } as unknown as SeasonState);
    const week = { at: at(2026, "REGULAR_SEASON", 9), teamCount: 32, staff: [president], seed: "s" };
    expect(pressureToday(gm, A, { ...week, state: state(1) })).toBeGreaterThan(pressureToday(gm, A, { ...week, state: state(7) }));
    const ending: StaffContract = { staff: gm.id, team: A, role: "GM", firstSeason: 2025, lastSeason: 2026, salary: 1, signedAt: at(2025, "OFF_EVAL") };
    expect(pressureToday(gm, A, { ...week, state: state(4), staffContracts: [ending] }))
      .toBeGreaterThan(pressureToday(gm, A, { ...week, state: state(4) }));
  });
  it("leaves a team with no GM at the middle", () => {
    expect(habitsReader(spring)(undefined, A)).toBe(MIDDLE_HABITS);
  });
});

describe("raw tools with poor play", () => {
  const wr = (id: string, body: number, ovr: number): PlayerState => ({
    bio: { id: playerId(id), displayName: id, position: "WR", age: 25, heightIn: 74, weightLb: 200, draft: "UDFA" },
    attributes: { kind: "true", values: { speed: body, acceleration: body, agility: body, jumping: body, strength: body, ovr }, traits: new Set() },
    condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: A,
  });
  const men = [50, 55, 60, 65, 70, 75, 80, 85].map((x, i) => wr(`w${i}`, x, x));
  const raw = wr("raw", 90, 52);
  const read = rawNotProducingReader([...men, raw], (p) => p.attributes.values["ovr"] ?? 50);
  it("is a man whose body ratings sit in his position's top quarter and his rating in its bottom half", () => {
    expect(bodyScore(raw)).toBe(90);
    expect(read(raw)).toBe(true);
    expect(read(men[7]!)).toBe(false); // the best of them: tools and play alike
    expect(read(men[0]!)).toBe(false); // neither
  });
});

describe("the hot seat on a GM's picks and the habits on his side", () => {
  const gm = staffer("GM-A", "GM", A);
  const team = { id: A, roster: [], depthChart: {} } as unknown as Team;
  const c = { drafts: [2027, 2028, 2029], landing: () => () => 16, classOf: () => undefined } as unknown as MarketContext;
  const later: DraftPick = { draft: 2029, round: 1, originalTeam: A, owner: A, kind: "REGULAR" };
  it("a side carries its GM's habits today, the middle when none is read", () => {
    expect(tradeSide(team, [gm], "s").habits).toBe(MIDDLE_HABITS);
    const h = { riskAversion: 0.2, faithInStaff: 0.9, pressure: 0.7 };
    expect(tradeSide(team, [gm], "s", () => h).habits).toBe(h);
  });
  it("a GM on the hot seat marks a later draft's pick down more", () => {
    const calm = tradeSide(team, [gm], "s", () => ({ ...MIDDLE_HABITS, pressure: 0 }));
    const hot = tradeSide(team, [gm], "s", () => ({ ...MIDDLE_HABITS, pressure: 1 }));
    expect(pickWorth(hot, later, c)).toBeLessThan(pickWorth(calm, later, c));
  });
});

describe("the traditional GM's read of a man's own growth (§3.3)", () => {
  const yr = (season: number, base: number): ContractYear => ({ season, baseSalary: base, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: base });
  const star: PlayerState = {
    bio: { id: playerId("star"), displayName: "star", position: "WR", age: 25, heightIn: 74, weightLb: 200, draft: { year: 2022, round: 1, pick: 20 } },
    attributes: { kind: "true", values: { ovr: 75 }, traits: new Set() }, condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" }, teamId: A,
  };
  const other: PlayerState = { ...star, bio: { ...star.bio, id: playerId("b1") }, attributes: { ...star.attributes, values: { ovr: 70 } }, teamId: B };
  const deal: PlayerContract = { player: star.bio.id, team: A, signedAt: at(2025, "OFF_RESET_FA", 1, 1), years: [yr(2026, 5e6), yr(2027, 5e6), yr(2028, 5e6)] };
  const curve: MarketCurve = { grades: [50, 60, 70, 80, 90], apys: [1e6, 3e6, 8e6, 18e6, 30e6] };
  // The typical man stays put; this man's own curve climbs 3 points a year.
  const view: AheadView = {
    setToday: () => undefined, judgesAhead: () => true, rate: () => 0, forTeam: () => () => 0, dealShift: () => 0, ruleAge: () => 25,
    value: () => undefined, changeAt: () => 0, doubtAt: () => 0, yearsAhead: () => 3, curveGapAt: (_p, k) => 3 * k,
  };
  const ctx: TradeValueContext = {
    people: { teams: [{ id: A, roster: [star.bio.id] } as Team, { id: B, roster: [other.bio.id] } as Team], players: [star, other], contracts: [deal] },
    at: at(2025, "OFF_RESET_FA", 2, 2), curves: new Map([[TAG_GROUP.WR, curve]]), rateFor: () => (p) => p.attributes.values["ovr"] ?? 50, view,
  };
  const third = (team: typeof A, read?: { style: number; own: boolean }) => seasonsAheadFor(team, star, ctx, false, read)[2]!.help;
  it("reads a share of his own curve: most for his own men when fully traditional, none when fully analytic", () => {
    const typical = third(B);
    expect(third(B, { style: 100, own: false })).toBeCloseTo(typical, 6);
    expect(third(B, { style: 0, own: true })).toBeGreaterThan(third(B, { style: 0, own: false }));
    expect(third(B, { style: 0, own: false })).toBeGreaterThan(typical);
    expect(OWN_CURVE_READ.own).toBeGreaterThan(OWN_CURVE_READ.outside);
  });
});
