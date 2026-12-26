/**
 * ADR-085, "Unspent cap room's fixes" (2026-12-26, the owner's pick "Merge off, then dig"), each built switched off:
 *  1. room bids (`LeagueYearConfig.roomBids`): in free agency a team with spare room bids more for a man, and weighs a
 *     dollar of his pay less against his help, the more room it has (`ROOM_BIDS`);
 *  2. veterans' deal lengths (`veteranTerms`): a veteran's deal runs as long as real veterans' deals its size, counted
 *     without the rookie deals (`REAL_TERM_VETERAN`), each deal's length drawn at the pay it is signed for from real
 *     veteran deals that size signed by men his age (`termDrawn`);
 *  3. backups at the games they would start (`backupStarts`): value for money counts each backup seat at the share of
 *     games its man would start when the men ahead of him are hurt (`backupStartShare`), in place of a tenth;
 *  4. off (absent, or false), the calls are today's.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, createRng, playerId,
  type CalendarStamp, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import {
  REAL_TERM_MIX_VETERAN, REAL_TERM_VETERAN, buildLeague, capForecast, leagueYearSteps, legacyRuleAge, minimumSalary, termAt, termDrawn,
  veteranContract, type LeaguePeople, type LeagueYearConfig,
} from "../src/index.js";
import { ROOM_BIDS } from "../src/cap/leagueYear.js";
import { VALUE_FOR_MONEY, backupStartShare, depthValue, liftAt, pointPriceAt, valueForMoney } from "../src/cap/valueForMoney.js";
import type { MarketCurve } from "../src/cap/value.js";
import { REPLACEMENT_GRADE, WANTED, type Rate } from "../src/draft/board.js";

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("room-fixes");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const teams = buildLeague("room-fixes-world").teams as readonly Team[];

function man(id: string, position: Position, ovr: number, age: number, cs: number, team?: Team): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team.id } : {}),
  };
}
/** Pay that rises with rating, steeply at the top, so the market has a price for a point at every group. */
const payFor = (ovr: number, cs: number, season: number) => Math.max(minimumSalary(season, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
function deal(p: PlayerState, team: Team, season: number, years: number, apy?: number): PlayerContract {
  const cs = p.bio.creditedSeasons ?? 0;
  return veteranContract({
    player: p.bio.id, team: team.id, season, signedAt: SIGNED, apy: apy ?? payFor(rate(p), cs, season), years,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(season + i, cs + i, cap),
  });
}

interface Seat { position: Position; ovr: number; age?: number; years?: number; apy?: number; id?: string }
/** A team of the 53's shape, 66 down by two a seat at each position, with `change` swapped in by position. */
function team(t: Team, change: Partial<Record<Position, Seat[]>>, season: number, payScale = 1): { men: PlayerState[]; contracts: PlayerContract[] } {
  const men: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) {
    const seats: Seat[] = change[pos] ?? Array.from({ length: WANTED[pos] }, (_, i) => ({ position: pos, ovr: 66 - 2 * i }));
    seats.forEach((s, i) => {
      const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, s.age ?? 27, 5, t);
      men.push(p);
      const apy = s.apy ?? Math.round(payFor(s.ovr, 5, season) * payScale / 1000) * 1000;
      contracts.push(deal(p, t, season, s.years ?? 3, apy));
    });
  }
  return { men, contracts };
}
function world(rosters: { t: Team; change: Partial<Record<Position, Seat[]>>; payScale?: number }[], freeAgents: PlayerState[], season: number): LeaguePeople {
  const built = rosters.map((r) => ({ t: r.t, ...team(r.t, r.change, season, r.payScale ?? 1) }));
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: [...built.flatMap((b) => b.men), ...freeAgents],
    picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts: built.flatMap((b) => b.contracts), deadMoney: [],
  };
}
const stepsWith = (extra: Partial<LeagueYearConfig> = {}) => leagueYearSteps({ rate, cap, scouting: () => 100, ...extra });
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "room-fixes", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const FA_DAY: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
const marketDay = (people: LeaguePeople, extra: Partial<LeagueYearConfig> = {}, day: CalendarStamp = FA_DAY) =>
  stepsWith(extra).find((s) => s.id === "free-agency")!.run(people, ctxAt(day));
type Signed = Extract<FranchiseEvent, { type: "CONTRACT_SIGNED" }>["payload"];
const signingOf = (r: ReturnType<typeof marketDay>, id: string): Signed | undefined =>
  (r?.events ?? []).flatMap((e) => (e.type === "CONTRACT_SIGNED" && String(e.payload.player) === id ? [e.payload] : []))[0];

const wr = (ovrs: number[]): Seat[] => ovrs.map((ovr) => ({ position: "WR", ovr }));

describe("a backup seat at the games its man would start (backupStarts)", () => {
  it("reads the share of games the kth backup starts from how often the men ahead of him are hurt", () => {
    expect(VALUE_FOR_MONEY.missedShare).toBe(0.18);
    // The first backup: at least one of the starters out.
    expect(backupStartShare(1, 1)).toBeCloseTo(0.18, 10);
    expect(backupStartShare(2, 1)).toBeCloseTo(1 - 0.82 ** 2, 10);
    expect(backupStartShare(3, 1)).toBeCloseTo(1 - 0.82 ** 3, 10);
    // The second: at least two of the starters and the first backup out.
    expect(backupStartShare(1, 2)).toBeCloseTo(0.18 ** 2, 10);
    expect(backupStartShare(2, 2)).toBeCloseTo(3 * 0.18 ** 2 * 0.82 + 0.18 ** 3, 10);
    expect(backupStartShare(3, 2)).toBeCloseTo(1 - 0.82 ** 4 - 4 * 0.18 * 0.82 ** 3, 10);
    // Each later backup starts less often, and none starts when no one is ever hurt.
    for (const starters of [1, 2, 3]) {
      for (let k = 1; k < 4; k++) expect(backupStartShare(starters, k + 1)).toBeLessThan(backupStartShare(starters, k));
      expect(backupStartShare(starters, 1, 0)).toBe(0);
    }
  });

  it("counts a position's backups at those shares, its starters fully, and leaves the tenth as the default", () => {
    // Receivers: three starters, six wanted.
    const grades = [80, 75, 70, 65, 60, 55];
    expect(depthValue("WR", grades)).toBeCloseTo(80 + 75 + 70 + VALUE_FOR_MONEY.backupWeight * (65 + 60 + 55), 6);
    expect(depthValue("WR", grades, undefined, "tenth")).toBe(depthValue("WR", grades));
    expect(depthValue("WR", grades, undefined, "starts"))
      .toBeCloseTo(80 + 75 + 70 + backupStartShare(3, 1) * 65 + backupStartShare(3, 2) * 60 + backupStartShare(3, 3) * 55, 6);
    // A backup quarterback, behind one starter, lifts the room by 18% of his rating over a replacement's, not a tenth.
    expect(liftAt("QB", [80], 70, undefined, "starts")).toBeCloseTo(backupStartShare(1, 1) * (70 - REPLACEMENT_GRADE), 6);
    expect(liftAt("QB", [80], 70)).toBeCloseTo(VALUE_FOR_MONEY.backupWeight * (70 - REPLACEMENT_GRADE), 6);
  });
});

describe("a dollar weighed against a man's help (roomBids' discount in value for money)", () => {
  const curve: MarketCurve = {
    grades: Array.from({ length: 101 }, (_, i) => 50 + i * 0.3),
    apys: Array.from({ length: 101 }, (_, i) => 1_000_000 + (i < 80 ? i * 50_000 : 80 * 50_000 + (i - 80) * 1_000_000)),
  };
  const input = { position: "WR" as const, here: [70, 66, 62, 58, 54], grade: 74, apy: 6_000_000, floor: 1_000_000, curve, extraCost: 500_000 };

  it("counts each dollar of his cost above the minimum at the weight given, and every dollar without one", () => {
    const lift = liftAt("WR", input.here, input.grade);
    const price = pointPriceAt(curve, input.grade);
    expect(price).toBeGreaterThan(0);
    expect(valueForMoney(input)).toBeCloseTo(lift * price - 5_000_000 - 500_000, 3);
    expect(valueForMoney({ ...input, dollarWeight: 0.6 })).toBeCloseTo(lift * price - 0.6 * 5_500_000, 3);
    expect(valueForMoney({ ...input, dollarWeight: 1 })).toBeCloseTo(valueForMoney(input), 3);
    // A market with no price for a point counts his lift alone, as before.
    expect(valueForMoney({ ...input, curve: undefined, dollarWeight: 0.6 })).toBe(valueForMoney({ ...input, curve: undefined }));
  });

  it("bids a tenth of the cap spare up by about 18%", () => {
    expect(ROOM_BIDS.perShare).toBe(1.8);
    expect(1 / (1 / (1 + ROOM_BIDS.perShare * 0.1))).toBeCloseTo(1.18, 10);
  });
});

describe("veterans' deal lengths (veteranTerms)", () => {
  it("reads a role veteran's deal as one year where the table with the rookie deals in it reads two", () => {
    // A 27-year-old paid 0.7% of the cap; a 26-year-old at 1.5%.
    expect(termAt(27, 0.5, 0.007)).toBe(2);
    expect(termAt(27, 0.5, 0.007, REAL_TERM_VETERAN)).toBe(1);
    expect(termAt(26, 0.6, 0.015)).toBe(2);
    expect(termAt(26, 0.6, 0.015, REAL_TERM_VETERAN)).toBe(2);
    expect(termAt(28, 0.6, 0.015, REAL_TERM_VETERAN)).toBe(1);
    // Big deals run about as long either way, and the age limits still hold.
    expect(termAt(26, 0.95, 0.1)).toBe(termAt(26, 0.95, 0.1, REAL_TERM_VETERAN));
    expect(termAt(33, 0.95, 0.1, REAL_TERM_VETERAN)).toBe(1);
  });

  it("keeps the counted veteran lengths, smallest deals first", () => {
    expect(REAL_TERM_VETERAN.map((t) => t.years)).toEqual([1.08, 1.08, 1.47, 2.09, 2.75, 3.52]);
    expect(REAL_TERM_VETERAN.map((t) => t.upTo)).toEqual([0.005, 0.01, 0.02, 0.04, 0.08, Infinity]);
  });
});

describe("the market with the room fixes", () => {
  const thin = { t: teams[1]!, change: { WR: wr([70, 60, 55]) } };

  it("plays today's market to the event with the three switches absent or false", () => {
    const roleman = man("role", "WR", 62, 27, 5);
    const star = man("star", "WR", 84, 26, 4);
    const people = world([{ t: teams[0]!, change: { WR: wr([80, 79, 78, 77, 76, 75]) } }, thin], [roleman, star], 2027);
    const off = marketDay(people, { roomBids: false, veteranTerms: false, backupStarts: false });
    expect(off).toStrictEqual(marketDay(people));
  });

  it("signs a role veteran for one year with veterans' lengths, two without", () => {
    const roleman = man("role", "WR", 62, 27, 5);
    const people = world([thin], [roleman], 2027);
    const off = signingOf(marketDay(people), "role");
    const on = signingOf(marketDay(people, { veteranTerms: true }), "role");
    expect(off?.years).toBe(2);
    expect(on?.years).toBe(1);
  });

  it("draws a good receiver's length at the minimum he signs for, not at the price his grade fetches", () => {
    // His ask came down to his minimum ("offers", rule 4): with veterans' lengths his deal runs as long as one drawn
    // from real veteran deals at the minimum, on the stream of the league year, the team and the man.
    const good = man("wideout", "WR", 80, 26, 4);
    const fresh = world([thin], [good], 2027);
    const carried: LeaguePeople = { ...fresh, freeAgentAsks: [{ player: good.bio.id, season: 2027, ask: 1 }] };
    const offers: Partial<LeagueYearConfig> = { marketPrices: "offers" };
    const u = createRng("room-fixes", `deal-length|2027|${String(thin.t.id)}|wideout`).next();
    const cheap = signingOf(marketDay(carried, { ...offers, veteranTerms: true }), "wideout");
    const floor = minimumSalary(2027, 4, cap);
    // About his minimum each year (the minimum rises with his seasons).
    expect(cheap!.value! / cheap!.years!).toBeLessThan(floor * 1.1);
    expect(cheap?.years).toBe(termDrawn(legacyRuleAge(26, "WR"), floor / cap(2027), u));
    expect(cheap?.years).toBe(1);
    // At his grade's price the same draw reads a longer deal's lengths.
    const full = signingOf(marketDay(fresh, { ...offers, veteranTerms: true }), "wideout")!;
    const pay = full.value! / full.years!;
    expect(pay).toBeGreaterThan(floor * 3);
    expect(full.years).toBe(termDrawn(legacyRuleAge(26, "WR"), pay / cap(2027), u));
    expect(full.years).toBe(2);
    // Without veterans' lengths the cheap deal keeps the valuation's own length, read at his grade's price.
    expect(signingOf(marketDay(carried, offers), "wideout")?.years).toBe(2);
  });

  it("a team with much of the cap spare signs a star it passes over without room bids, and only with that room", () => {
    // Six good receivers: at full weight the star's price is more than his lift is worth to them (step 14, §3.1).
    const deep = { WR: wr([80, 79, 78, 77, 76, 75]) };
    const star = man("star", "WR", 84, 27, 5);
    // The same team, its men paid about a third as much, so it has much more of the cap spare.
    const spare = world([{ t: teams[0]!, change: deep, payScale: 0.35 }], [star], 2027);
    const tight = world([{ t: teams[0]!, change: deep }], [star], 2027);
    expect(signingOf(marketDay(spare), "star")).toBeUndefined();
    expect(signingOf(marketDay(spare, { roomBids: true }), "star")?.team).toBe(teams[0]!.id);
    expect(signingOf(marketDay(tight, { roomBids: true }), "star")).toBeUndefined();
  });

  it("a team with room pays more for the man it signs anyway", () => {
    const people = world([{ t: teams[0]!, change: { WR: wr([76, 74, 72, 62, 60, 58]) } }], [man("star", "WR", 84, 27, 5)], 2027);
    const off = signingOf(marketDay(people), "star");
    const on = signingOf(marketDay(people, { roomBids: true }), "star");
    expect(off).toBeDefined();
    expect(on?.years).toBe(off?.years);
    expect(on!.value!).toBeGreaterThan(off!.value!);
  });

  it("signs a fourth cornerback at a backup's start share where a tenth of a starter would not cover his pay", () => {
    // Three starting cornerbacks and two weak backups: the free agent would be the first backup, who starts
    // 45% of games behind three starters, not a tenth.
    const people = world([{ t: teams[0]!, change: { CB: [70, 68, 66, 52, 50].map((ovr) => ({ position: "CB" as const, ovr })) } }], [man("star", "CB", 66, 28, 6)], 2027);
    expect(signingOf(marketDay(people), "star")).toBeUndefined();
    expect(signingOf(marketDay(people, { backupStarts: true }), "star")?.team).toBe(teams[0]!.id);
  });
});

describe("veterans' deal lengths drawn from the real mix", () => {
  /** The share of draws on an even grid of `n` places that come out at each length, one to five years. */
  const mixOf = (a: number, share: number, n = 20_000) => {
    const out = [0, 0, 0, 0, 0];
    for (let i = 0; i < n; i++) out[termDrawn(a, share, (i + 0.5) / n) - 1]! += 1 / n;
    return out;
  };
  const sharesOf = (counts: readonly number[]) => counts.map((c) => c / counts.reduce((x, y) => x + y, 0));

  it("draws each length as often as real veteran deals that size and age run it", () => {
    const cases: [number, number, readonly number[]][] = [
      [24, 0.003, REAL_TERM_MIX_VETERAN[0]!.rest], [33, 0.003, REAL_TERM_MIX_VETERAN[0]!.older],
      [27, 0.015, REAL_TERM_MIX_VETERAN[2]!.rest], [29, 0.03, REAL_TERM_MIX_VETERAN[3]!.rest],
      [32, 0.06, REAL_TERM_MIX_VETERAN[4]!.older], [26, 0.12, REAL_TERM_MIX_VETERAN[5]!.rest],
    ];
    for (const [a, share, counts] of cases) {
      const got = mixOf(a, share);
      sharesOf(counts).forEach((x, k) => expect(got[k]!).toBeCloseTo(x, 3));
    }
  });

  it("runs most small deals one year at every age, and older men's bigger deals shorter", () => {
    for (const a of [23, 27, 30, 34]) expect(mixOf(a, 0.004)[0]!).toBeGreaterThan(0.9);
    const mean = (m: number[]) => m.reduce((sum, x, k) => sum + x * (k + 1), 0);
    expect(mean(mixOf(27, 0.06))).toBeCloseTo(2.85, 2);
    expect(mean(mixOf(32, 0.06))).toBeCloseTo(1.98, 2);
    // His age for the rules decides the older men's lengths from 31.
    expect(termDrawn(30, 0.03, 0.5)).toBe(2);
    expect(termDrawn(31, 0.03, 0.5)).toBe(1);
  });

  it("reads deals past the top of the table at its top", () => {
    expect(termDrawn(27, 0.5, 0.999)).toBe(5);
    expect(termDrawn(27, 0.5, 0)).toBe(1);
  });
});
