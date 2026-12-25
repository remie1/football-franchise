/**
 * ADR-095 step 7, the trade check: a season's trade line read off the walk's events and people
 * (`tradeLines.ts`), what it counts in the real counts' terms, and the grade (`tradeGrade.ts`).
 */
import { describe, expect, it } from "vitest";
import {
  playerId, staffId, teamId,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type PlayerState, type StaffState, type TeamId,
} from "@ff/contracts";
import { buildLeague } from "@ff/franchise";
import type { SeasonPeople } from "../src/season/realSeason.js";
import { TRADE_LINE_VERSION, gmOfRecord, leagueYearOf, tradeSeasonLine, windowOf, type TradeSeasonLine } from "../src/trades/tradeLines.js";
import {
  REAL_TRADES, gradeTradeCheck, manMarketValue, marketCurve, oneManPrices, pickForPickMisses, pickMarketValue, renderTradeGrade, seasonCounts,
  styleRows, styleStretches, tradeValueNet,
} from "../src/trades/tradeGrade.js";

const at = (phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season: 2026, phase, week, day });
const CAMP = at("TRAINING_CAMP", 2, 2);
const DEADLINE = at("REGULAR_SEASON", 9, 2);
const SPRING = at("OFF_RESET_FA", 2, 2);
const DRAFT_DAY = at("OFF_DRAFT", 3, 4);
const SUMMER = at("OFF_SUMMER", 2, 2);

describe("the trade windows (ADR-095 step 7)", () => {
  it("put each day in the real counts' window, the draft's own days apart", () => {
    expect(windowOf(CAMP)).toBe("camp");
    expect(windowOf(at("PRESEASON", 3, 2))).toBe("camp");
    expect(windowOf(DEADLINE)).toBe("season");
    expect(windowOf(SPRING)).toBe("leagueYear");
    expect(windowOf(at("OFF_DRAFT", 1, 2))).toBe("leagueYear");
    expect(windowOf(at("OFF_DRAFT", 2, 2))).toBe("draftWeek");
    expect(windowOf(DRAFT_DAY)).toBe("draftWeek");
    expect(windowOf(DRAFT_DAY, new Set(["2026/OFF_DRAFT/3/4"]))).toBe("draftDay");
    expect(windowOf(at("OFF_DRAFT", 5, 2))).toBe("summer");
    expect(windowOf(SUMMER)).toBe("summer");
    expect(windowOf(at("PLAYOFFS", 1, 2))).toBeUndefined();
    expect(windowOf(at("OFF_EVAL", 1, 2))).toBeUndefined();
    expect(leagueYearOf(CAMP)).toBe(2026);
    expect(leagueYearOf(SPRING)).toBe(2027);
  });
});

// A small league: three teams, a few men, one season's events.
const league = buildLeague("trade-check-league");
const [A, B, C] = league.teams.slice(0, 3).map((t) => t.id) as [TeamId, TeamId, TeamId];
const man = (id: string, position: PlayerState["bio"]["position"], age: number, team: TeamId): PlayerState => ({
  bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: 3 },
  attributes: { kind: "true", values: {}, traits: new Set<string>() }, condition: { stamina: 100, morale: 0 },
  personality: { needs: {}, type: "quiet" }, teamId: team,
});
const deal = (player: string, team: TeamId, years: number[], hit: number, ended?: PlayerContract["ended"]): PlayerContract => ({
  player: playerId(player), team, signedAt: at("OFF_RESET_FA", 1, 1),
  years: years.map((season) => ({ season, baseSalary: hit, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: hit })),
  ...(ended ? { ended } : {}),
});
const gm = (team: TeamId, style?: number): StaffState => ({
  id: staffId(`GM-${String(team)}`), displayName: "GM", role: "GM", age: 50, attributes: style === undefined ? {} : { frontOfficeStyle: style },
  lineage: [], personalityType: "quiet", teamId: team, career: [],
} as unknown as StaffState);

const teams = league.teams.slice(0, 3).map((t) => ({ ...t, roster: t.id === A ? [playerId("a1")] : [] }));
const before: SeasonPeople = {
  teams, players: [man("a1", "WR", 27, A), man("b1", "QB", 30, B)], picks: [], classes: [], freeAgents: [], contracts: [], deadMoney: [],
  staff: [gm(A), gm(B), gm(C)],
} as unknown as SeasonPeople;
const people: SeasonPeople = {
  ...before,
  players: [man("a1", "WR", 28, A), man("b1", "QB", 31, C), man("r1", "QB", 21, C), man("r2", "CB", 22, A)],
  staff: [gm(A, 70), gm(B, 30), gm(C, 50)],
  // The made draft's picks, numbered: A's first-rounder went to C before the draft.
  picks: [
    { draft: 2027, round: 1, originalTeam: A, owner: C, kind: "REGULAR", overall: 3 },
    { draft: 2027, round: 1, originalTeam: C, owner: A, kind: "REGULAR", overall: 20 },
  ],
  contracts: [
    deal("b1", B, [2025, 2026, 2027], 30_000_000, { at: DEADLINE, reason: "TRADED" }),
    deal("b1", C, [2026, 2027], 30_000_000),
  ],
} as unknown as SeasonPeople;
const env = (event: FranchiseEvent, a: CalendarStamp, seq: number): FranchiseEventEnvelope => ({ seq, at: a, event });
const pick = (draft: number, round: number, originalTeam: TeamId, from: TeamId, to: TeamId) =>
  ({ kind: "PICK" as const, draft, round, originalTeam, pickKind: "REGULAR" as const, from, to });
const events: FranchiseEventEnvelope[] = [
  env({ type: "TRADE_CALL", payload: { talk: "t1" as never, from: C, to: B, direction: "BUYING", about: [] } } as unknown as FranchiseEvent, DEADLINE, 1),
  env({ type: "TRADE_CALL", payload: { talk: "t2" as never, from: A, to: B, direction: "BUYING", about: [] } } as unknown as FranchiseEvent, DEADLINE, 2),
  env({ type: "TRADE_TALKS_ENDED", payload: { talk: "t2" as never, teams: [A, B], reason: "NO_DEAL" } }, DEADLINE, 3),
  env({ type: "TRADE_VOIDED", payload: { talk: "t3" as never, by: A, reason: "FAILED_PHYSICAL", pretext: false } }, CAMP, 4),
  // One man for picks at the deadline: C takes b1, B takes C's next first-rounder and a later second.
  env({ type: "TRADE_EXECUTED", payload: { teams: [C, B], pieces: [
    { kind: "PLAYER", player: playerId("b1"), from: B, to: C }, pick(2027, 1, C, C, B), pick(2028, 2, C, C, B),
  ] } }, DEADLINE, 5),
  // A swap in camp: a man each way.
  env({ type: "TRADE_EXECUTED", payload: { teams: [A, B], pieces: [
    { kind: "PLAYER", player: playerId("a1"), from: A, to: B }, { kind: "PLAYER", player: playerId("b1"), from: B, to: A },
  ] } }, CAMP, 6),
  // In the spring C trades up for A's first-rounder with a later pick.
  env({ type: "TRADE_EXECUTED", payload: { teams: [A, C], pieces: [pick(2027, 1, A, A, C), pick(2028, 1, C, C, A)] } }, SPRING, 7),
  // Draft day: picks alone, round 3's earliest.
  env({ type: "TRADE_EXECUTED", payload: { teams: [A, B], pieces: [pick(2027, 3, A, A, B), pick(2027, 4, B, B, A), pick(2027, 6, B, B, A)] } }, DRAFT_DAY, 8),
  env({ type: "DRAFT_PICK_MADE", payload: { team: C, player: playerId("r1"), round: 1, pick: 3, overall: 3, kind: "REGULAR" } }, DRAFT_DAY, 9),
  env({ type: "DRAFT_PICK_MADE", payload: { team: A, player: playerId("r2"), round: 1, pick: 20, overall: 20, kind: "REGULAR" } }, DRAFT_DAY, 10),
  env({ type: "PLAYOFF_FIELD_SET", payload: { season: 2026, seeds: [{ conference: "AFC" as never, teams: [A] }] } }, at("PLAYOFFS", 1, 1), 11),
];
const capOf = (season: number) => (season === 2027 ? 300_000_000 : 280_000_000);
const line = tradeSeasonLine(2026, events, people, before, capOf);

describe("a season's trade line", () => {
  it("lists each trade with its window, its men and its picks", () => {
    expect(line.deals.map((d) => d.window)).toEqual(["season", "camp", "leagueYear", "draftDay"]);
    const [deadline] = line.deals;
    expect(deadline!.men).toEqual([{ player: "b1", from: String(B), to: String(C), position: "QB", age: 30, apyShare: (90_000_000 / 3) / 280_000_000, yearsLeft: 2, overall: 0 }]);
    // The next draft's first-rounder is numbered once its draft is made; a later draft's is not.
    expect(deadline!.picks.map((p) => [p.draft, p.round, p.overall])).toEqual([[2027, 1, 20], [2028, 2, undefined]]);
    // A spring trade's man is his age then (the season's end).
    expect(line.deals[2]!.picks.map((p) => p.overall)).toEqual([3, undefined]);
  });

  it("counts the calls, the talks ended by reason and the voided deals, and keeps the draft with each pick's original team", () => {
    expect(line.calls).toBe(2);
    expect(line.ended).toEqual({ NO_DEAL: 1 });
    expect(line.voided).toBe(1);
    expect(line.draft).toEqual({ draft: 2027, picks: [
      { overall: 3, round: 1, originalTeam: String(A), team: String(C), position: "QB" },
      { overall: 20, round: 1, originalTeam: String(C), team: String(A), position: "CB" },
    ] });
  });

  it("gives each team its playoff place, its GM of record's style as he holds it, its cap and its roster", () => {
    const a = line.teams.find((t) => t.team === String(A))!;
    expect(a).toMatchObject({ playoffs: true, gm: `GM-${String(A)}`, style: 70, roster: 1 });
    const c = line.teams.find((t) => t.team === String(C))!;
    expect(c.playoffs).toBe(false);
    expect(c.capUsed).toBeCloseTo(30_000_000 / 300_000_000, 6);
    expect(c.dead).toBe(0);
  });
});

describe("a team's GM of record", () => {
  const job = (team: TeamId, season: number, games: number) => ({
    level: "NFL", role: "GM", team, employer: "x", firstSeason: season, seasons: [{ season, record: { wins: games, losses: 0, ties: 0 } }],
  });
  const withJobs = (id: string, team: TeamId | undefined, jobs: ReturnType<typeof job>[]): StaffState =>
    ({ ...gm(A), id: staffId(id), ...(team ? { teamId: team } : { teamId: undefined }), career: jobs } as unknown as StaffState);

  it("is the GM whose job lists the season, though the season started with none seated (the walk's first)", () => {
    const x = withJobs("GM-X", A, [job(A, 2026, 17)]);
    expect(gmOfRecord(String(A), 2026, [x], [])?.id).toBe(staffId("GM-X"));
  });

  it("is the one with the most games when the team changed GMs during the season", () => {
    const fired = withJobs("GM-OLD", undefined, [job(A, 2026, 6)]);
    const hired = withJobs("GM-NEW", A, [job(A, 2026, 11)]);
    expect(gmOfRecord(String(A), 2026, [fired, hired], [fired])?.id).toBe(staffId("GM-NEW"));
  });

  it("falls back to the GM seated as the season started, then as it ended", () => {
    expect(gmOfRecord(String(A), 2026, [gm(B)], [gm(A)])?.id).toBe(staffId(`GM-${String(A)}`));
    expect(gmOfRecord(String(A), 2026, [gm(A)], [])?.id).toBe(staffId(`GM-${String(A)}`));
    expect(gmOfRecord(String(C), 2026, [gm(A)], [gm(B)])).toBeUndefined();
  });
});

describe("what a line counts", () => {
  const c = seasonCounts(line);
  it("counts trades with a player by window, draft-day picks-only trades by their earliest round, swaps and one man with picks", () => {
    expect(c.all).toBe(4);
    expect(c.withPlayer).toBe(2);
    expect(c.withPlayerBy).toEqual({ leagueYear: 0, draftWeek: 0, summer: 0, camp: 1, season: 1 });
    expect(c.draftDays).toBe(1);
    expect(c.draftDaysByRounds).toEqual({ first: 0, second: 1, late: 0 });
    expect(c.draftDaysWithFuture).toBe(0);
    expect(c.swaps).toBe(1);
    expect(c.oneManForPicks).toBe(1);
    // The deadline deal: b1 for C's picks, every pick to his old team.
    expect(c.oneManForPicksAlone).toBe(1);
    // Every one of the line's trades sends something each way; one that sends nothing back counts.
    expect(c.oneWay).toBe(0);
    const given = { ...line.deals[0]!, men: [], picks: line.deals[0]!.picks.filter((p) => p.from === line.deals[0]!.picks[0]!.from) };
    expect(seasonCounts({ ...line, deals: [...line.deals, given] }).oneWay).toBe(1);
  });

  it("joins first-round picks traded in the spring to the men taken with them", () => {
    // A's first-rounder, taken at 3 on a quarterback, moved in the new league year; C's moved at the deadline (not the spring).
    expect(c.firstRoundMoved).toBe(1);
    expect(c.quarterbackTradeUps).toBe(1);
  });

  it("counts traded picks from the next draft at the trade, in trades with a player and picks-only trades", () => {
    // Next draft: 2027 (four at the deadline, spring and draft day), 2028 twice (one after); the
    // deadline deal (one of each) is the only one with a man and picks.
    expect(c.pickDrafts).toEqual({ withPlayer: [1, 1, 0], picksOnly: [4, 1, 0] });
  });

  it("prices one man for picks and picks for picks on the Market curve", () => {
    expect(marketCurve(1)).toBe(1);
    expect(marketCurve(32)).toBeLessThan(marketCurve(16));
    expect(pickMarketValue({ draft: 2028, round: 2 }, 2027)).toBeCloseTo(marketCurve(48) * 0.43, 10);
    const [p] = oneManPrices(line);
    expect(p!.value).toBeCloseTo(marketCurve(20) + marketCurve(48) * 0.43, 10);
    // The spring's first-rounders (C's next year's at its round's middle, less a year) and draft day's.
    const [spring, draftDay] = pickForPickMisses(line);
    expect(spring).toBeCloseTo(Math.abs(Math.log((marketCurve(16) * 0.43) / marketCurve(3))), 10);
    expect(draftDay).toBeCloseTo(Math.abs(Math.log(marketCurve(80) / (marketCurve(112) + marketCurve(176)))), 10);
  });
});

describe("what each side got in a season's trades", () => {
  it("prices a man at the real market's price for one man and sums each team's picks and men got less given", () => {
    const f = REAL_TRADES.oneManFit;
    expect(manMarketValue({ apyShare: 0.1, yearsLeft: 2, age: 28 })).toBeCloseTo(Math.exp(f.intercept + f.apyShare * 0.1 + f.yearsLeft * 2 + f.age * 28), 12);
    // A bigger deal is worth more, an older man less.
    expect(manMarketValue({ apyShare: 0.1, yearsLeft: 2, age: 28 })).toBeGreaterThan(manMarketValue({ apyShare: 0.02, yearsLeft: 2, age: 28 }));
    expect(manMarketValue({ apyShare: 0.1, yearsLeft: 2, age: 32 })).toBeLessThan(manMarketValue({ apyShare: 0.1, yearsLeft: 2, age: 28 }));
    const nets = [A, B, C].map((t) => tradeValueNet(line, String(t)));
    // Every piece one team gives another gets: the league's sum is nothing.
    expect(nets.reduce((x, y) => x + y, 0)).toBeCloseTo(0, 12);
    // C: b1 in at the deadline for its first-rounder (number 20, made) and next year's second; A's
    // first-rounder (number 3) in for C's next first in the spring.
    const [b1] = line.deals[0]!.men;
    const cNet = manMarketValue(b1!) - marketCurve(20) - marketCurve(48) * 0.43 + marketCurve(3) - marketCurve(16) * 0.43;
    expect(nets[2]).toBeCloseTo(cNet, 12);
    expect(tradeValueNet(line, "nobody")).toBe(0);
  });
});

/** A season's line where each team wins `wins(team, style)` and every other measure is plain. */
function seasonLine(season: number, styles: Record<string, number>, wins: (team: string, style: number) => number): TradeSeasonLine {
  return {
    version: TRADE_LINE_VERSION, season, calls: 0, ended: {}, voided: 0, deals: [],
    teams: Object.entries(styles).map(([team, style]) => ({
      team, wins: wins(team, style), losses: 17 - wins(team, style), ties: 0, pointsFor: 0, pointsAgainst: 0, playoffs: wins(team, style) >= 10,
      style, capUsed: 0.95, dead: 0.1, roster: 80,
    })),
  };
}

describe("the style comparison (ADR-095 §3.3)", () => {
  const strength: Record<string, number> = { T1: 12, T2: 10, T3: 7, T4: 5 };
  const drawnStyles = { T1: 80, T2: 70, T3: 30, T4: 20 };
  const flippedStyles = { T1: 20, T2: 30, T3: 70, T4: 80 };
  const seeds = ["s1", "s2", "s3"];
  it("takes the team's own strength out by playing each seed with the styles flipped", () => {
    // The strong teams happen to be analytic in the drawn run; style itself adds nothing.
    const noEdge = (team: string) => strength[team]!;
    const rows = styleRows(
      new Map(seeds.map((s, i) => [s, [seasonLine(2026, drawnStyles, (t) => noEdge(t) + (i % 2))]])),
      new Map(seeds.map((s, i) => [s, [seasonLine(2026, flippedStyles, (t) => noEdge(t) + (i % 2))]])),
    );
    const wins = rows.find((r) => r.name === "wins a season")!;
    expect(wins.gap).toBeCloseTo(0, 10);
    expect(wins.seeds).toBe(3);
  });

  it("finds a style that wins more, whoever holds it", () => {
    const edge = (team: string, style: number) => strength[team]! + (style > 50 ? 1 : 0);
    const rows = styleRows(
      new Map(seeds.map((s, i) => [s, [seasonLine(2026, drawnStyles, (t, st) => edge(t, st) + 0.1 * i)]])),
      new Map(seeds.map((s, i) => [s, [seasonLine(2026, flippedStyles, (t, st) => edge(t, st) - 0.1 * i)]])),
    );
    const wins = rows.find((r) => r.name === "wins a season")!;
    expect(wins.gap).toBeCloseTo(1, 10);
    expect(wins.balanced).toBe(false);
  });

  it("weighs the value each side gave and got in trades", () => {
    // Every season the analytic GM's team sells a man to the traditional one for a first-rounder.
    const withDeal = (l: TradeSeasonLine, seller: string, buyer: string): TradeSeasonLine => ({
      ...l, deals: [{
        at: DEADLINE, window: "season", teams: [seller, buyer],
        men: [{ player: "m", from: seller, to: buyer, position: "WR", age: 30, apyShare: 0.01, yearsLeft: 1, overall: 70 }],
        picks: [{ draft: l.season + 1, round: 1, originalTeam: buyer, kind: "REGULAR", from: buyer, to: seller }],
      }],
    });
    const plain = (team: string) => strength[team]!;
    const rows = styleRows(
      new Map(seeds.map((s, i) => [s, [withDeal(seasonLine(2026, drawnStyles, (t) => plain(t) + 0.1 * i), "T1", "T3")]])),
      new Map(seeds.map((s, i) => [s, [withDeal(seasonLine(2026, flippedStyles, (t) => plain(t) - 0.1 * i), "T3", "T1")]])),
    );
    const value = rows.find((r) => r.name.startsWith("trade value"))!;
    expect(value.gap).toBeGreaterThan(0);
    expect(value.balanced).toBe(false);
  });

  it("counts the seasons each side won more games a team and its longest stretch", () => {
    // Analytic ahead in 2026 and 2027, behind in 2028, in both runs of two seeds.
    const ahead = (season: number) => (season < 2028 ? 1 : -1);
    const run = (styles: Record<string, number>) => [2026, 2027, 2028].map((y) => seasonLine(y, styles, (_t, st) => 8 + (st > 50 ? ahead(y) : 0)));
    const two = ["s1", "s2"];
    const t = styleStretches(new Map(two.map((s) => [s, run(drawnStyles)])), new Map(two.map((s) => [s, run(flippedStyles)])));
    expect(t).toEqual({ seasons: 12, analytic: 8, traditional: 4, longestAnalytic: 2, longestTraditional: 1 });
  });
});

describe("the grade", () => {
  it("sets ours beside the real counts and marks what lies in the real seasons' range", () => {
    const g = gradeTradeCheck({ drawn: new Map([["s1", [line, { ...line, season: 2027 }]]]) });
    const all = g.counts.find((r) => r.name === "all trades")!;
    expect(all.ours.mean).toBe(4);
    expect(all.real).toEqual(REAL_TRADES.all);
    expect(all.inRange).toBe(false);
    const qb = g.counts.find((r) => r.name === "  then used on a quarterback")!;
    expect(qb.inRange).toBe(true);
    // A real mean with no seasons' range is shown, never graded.
    expect(g.counts.find((r) => r.name === "  earliest pick in round 1")!.inRange).toBeUndefined();
    expect(g.pickDrafts.withPlayer.ours[0]).toBeCloseTo(1 / 2, 10);
    expect(g.pickDrafts.picksOnly.ours[0]).toBeCloseTo(4 / 5, 10);
    expect(g.health.lowestRoster).toBe(0);
    expect(g.styles).toBeUndefined();
    const md = renderTradeGrade(g, { label: "trades-classesahead", build: "0123456789abcdef" });
    expect(md).toContain("| all trades | 4.0 |");
    expect(md).not.toMatch(/undefined|NaN/);
  });
});
