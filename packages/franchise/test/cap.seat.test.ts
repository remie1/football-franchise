import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, playerId,
  type AttributeMap, type CalendarStamp, type PlayerContract, type PlayerState, type Position, type SeasonState, type StaffState, type Team, type TeamDirection, type TeamId,
} from "@ff/contracts";
import {
  AHEAD, aheadView, buildLeague, draftSteps, makeGm, marketCurves, marketPayAt, minimumContract, minimumSalary, outlookError, outlookSkill, pointPrice,
  runCutdown, seatFuture, veteranContract, type LeaguePeople, type MarketCurve, type SeatFutureInput, type SeatOptions,
} from "../src/index.js";
import { expectedOverallPath, overallWithCarry } from "../src/players/development.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { TAG_GROUP } from "../src/cap/rules.js";
import { cutdownSeatOf } from "../src/season/runSeason.js";

// ADR-085 step 14, the seat pieces (`seatFuture.ts`; built switched off): the seat's future, its cost and
// the spring market's pick seats. The market's own tests are in cap.valueForMoneyMarket.test.ts.

/** The seven Gauss-Hermite weights sum to 1 within a few parts in ten million. */
const WEIGHTS = 1.0000003;
const near = (got: number, want: number) => expect(Math.abs(got - want)).toBeLessThan(1e-6 * Math.max(1, Math.abs(want)) + 1e-6);

describe("the seat's future: a man's coming seasons on his deal over their pay", () => {
  const S = 2030;
  // Rated 50 the market pays $1M, 60 $2M, 70 $5M, 80 $10M, straight between.
  const curve: MarketCurve = { grades: [50, 60, 70, 80], apys: [1e6, 2e6, 5e6, 10e6] };
  const flat = () => 200e6;
  const input = (o: Partial<SeatFutureInput> = {}): SeatFutureInput => ({
    later: [{ season: S + 1, pay: 1e6 }], season: S, horizon: 2,
    mean: () => 65, doubt: () => 0, curve, cap: flat, minimum: () => 0.8e6, ...o,
  });

  it("reads the market's pay for a rating off its group's curve, never under the floor", () => {
    expect(marketPayAt(curve, 65, 0)).toBeCloseTo(3.5e6, 6);
    expect(marketPayAt(curve, 40, 0)).toBe(1e6);
    expect(marketPayAt(curve, 40, 1.2e6)).toBe(1.2e6);
    expect(marketPayAt(curve, 99, 0)).toBe(10e6);
    expect(marketPayAt(undefined, 65, 0.9e6)).toBe(0.9e6);
    expect(marketPayAt({ grades: [60], apys: [2e6] }, 65, 0.9e6)).toBe(0.9e6);
  });

  it("with no doubt, each later season counts the market's pay at his expected rating less his pay then", () => {
    near(seatFuture(input()), 2.5e6 * WEIGHTS);
    near(seatFuture(input({ later: [{ season: S + 1, pay: 1e6 }, { season: S + 2, pay: 1.5e6 }], mean: (k) => (k === 1 ? 65 : 70) })), (2.5e6 + 3.5e6) * WEIGHTS);
    // Paid more than the market pays a man of his rating: nothing, never less.
    expect(seatFuture(input({ later: [{ season: S + 1, pay: 6e6 }] }))).toBe(0);
  });

  it("counts only the seasons within the years his team looks ahead, three at most, never this season", () => {
    const at = (k: number, horizon: number) => seatFuture(input({ later: [{ season: S + k, pay: 1e6 }], horizon }));
    expect(at(0, 2)).toBe(0);
    expect(at(1, 1)).toBeGreaterThan(0);
    expect(at(2, 1)).toBe(0);
    expect(at(2, 2)).toBeGreaterThan(0);
    expect(at(3, 2)).toBe(0);
    expect(at(3, 3)).toBeGreaterThan(0);
    expect(at(4, 9)).toBe(0);
    expect(at(1, 0)).toBeGreaterThan(0); // a horizon under one reads one year
  });

  it("over his GM's doubt, the chance he grows into a better-paid man counts: a fair deal today is worth something", () => {
    const fair = input({ later: [{ season: S + 1, pay: 3.5e6 }] });
    expect(seatFuture(fair)).toBe(0);
    const doubted = seatFuture({ ...fair, doubt: () => 4 });
    expect(doubted).toBeGreaterThan(0.3e6);
    expect(seatFuture({ ...fair, doubt: () => 8 })).toBeGreaterThan(doubted);
    // A negative doubt reads as none.
    expect(seatFuture({ ...fair, doubt: () => -4 })).toBe(0);
  });

  it("never prices him under his minimum then, and grows the market's pay with the cap", () => {
    // Rated 40 the market pays its least, $1M; his minimum then is $1.2M.
    near(seatFuture(input({ mean: () => 40, minimum: () => 1.2e6, later: [{ season: S + 1, pay: 0.9e6 }] })), 0.3e6 * WEIGHTS);
    near(seatFuture(input({ cap: (s) => (s === S ? 200e6 : 220e6) })), (3.5e6 * 1.1 - 1e6) * WEIGHTS);
  });

  it("is nothing with no market at his group", () => {
    expect(seatFuture(input({ curve: undefined }))).toBe(0);
    expect(seatFuture(input({ curve: { grades: [60], apys: [2e6] } }))).toBe(0);
    expect(seatFuture(input({ later: [] }))).toBe(0);
  });
});

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const SEASON = 2030;
/** Free agency's second day: deals signed now are for 2031. */
const AT: CalendarStamp = { season: SEASON, phase: "OFF_RESET_FA", week: 1, day: 2 };
const LEAGUE = buildLeague("world-1");

function grown(id: string, position: Position, age: number, o: { rating?: number; growth?: number; development?: boolean; prospect?: boolean; team?: TeamId } = {}): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, o.rating ?? 62]));
  const seasons = Math.max(0, age - 22);
  return {
    bio: {
      id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 220,
      draft: o.prospect ? "PROSPECT" : { year: SEASON - seasons, round: 3, pick: 70 }, creditedSeasons: seasons,
    },
    attributes: {
      kind: "true", values, traits: new Set(),
      ...(o.development === false ? {} : {
        development: { growth: o.growth ?? 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } },
      }),
    },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(o.team !== undefined ? { teamId: o.team } : {}),
  };
}
const withRoster = (t: Team, men: readonly PlayerState[], direction?: TeamDirection): Team => {
  const { direction: _none, ...rest } = t;
  return { ...rest, roster: men.map((p) => p.bio.id), depthChart: {}, ...(direction ? { direction } : {}) };
};
const gmFor = (t: Team, skill: number): StaffState => {
  const gm = makeGm(t, "gm-seed");
  return { ...gm, attributes: { ...gm.attributes, forecasting: skill, talentEvaluation: skill } };
};
const base: Rate = overallWithCarry;

describe("what the view ahead tells the seat's future (changeAt, doubtAt, yearsAhead)", () => {
  // Four teams, one of each direction and one with none; each man alone at his position, so each starts.
  const dirs: (TeamDirection | undefined)[] = ["CONTEND", "RETOOL", "REBUILD", undefined];
  const positions: Position[] = ["QB", "RB", "WR", "TE"];
  const men = dirs.map((_, i) => positions.map((pos, j) => grown(`m${i}${j}`, pos, 25, { team: LEAGUE.teams[i]!.id, growth: 0.6 + 0.3 * j })));
  const teams = dirs.map((d, i) => withRoster(LEAGUE.teams[i]!, men[i]!, d));
  const players = men.flat();
  const view = aheadView(base);
  view.setToday({ at: AT, people: { teams, players } });
  const truth = (p: PlayerState) => expectedOverallPath(p, { at: AT, starter: true, years: AHEAD.most });

  it("a team looks ahead by its direction: a contender one year, a team retooling two, a rebuilding team three; no direction, the middle", () => {
    expect(teams.map((t) => view.yearsAhead(t.id))).toEqual([1, 2, 3, AHEAD.noDirection]);
    expect(view.yearsAhead(undefined)).toBe(AHEAD.noDirection);
    expect(aheadView(base).yearsAhead(teams[0]!.id)).toBe(AHEAD.noDirection);
  });

  it("his expected change k years ahead: with no GM, the truth, k read as 1 to 3", () => {
    const p = men[3]![1]!;
    const path = truth(p);
    [1, 2, 3].forEach((k) => expect(view.changeAt(teams[3]!.id, p, k)).toBeCloseTo(path[k - 1]!, 9));
    expect(view.changeAt(teams[3]!.id, p, 0)).toBeCloseTo(path[0]!, 9);
    expect(view.changeAt(teams[3]!.id, p, 7)).toBeCloseTo(path[2]!, 9);
    // The same as the contender's rating a year ahead, less today's.
    const q = men[0]![2]!;
    expect(view.changeAt(teams[0]!.id, q, 1)).toBeCloseTo(view.rate(teams[0]!.id, q) - base(q), 9);
  });

  it("a GM's misjudged pace counts for each year ahead", () => {
    const t = withRoster(LEAGUE.teams[4]!, [], "CONTEND");
    const staff = [gmFor(t, 25)];
    const v = aheadView(base);
    v.setToday({ at: AT, people: { teams: [...teams, t], players, staff } });
    const p = men[3]![0]!;
    const miss = (k: number) => v.changeAt(t.id, p, k) - truth(p)[k - 1]!;
    expect(Math.abs(miss(1))).toBeGreaterThan(0);
    expect(miss(2)).toBeCloseTo(2 * miss(1), 9);
    expect(miss(3)).toBeCloseTo(3 * miss(1), 9);
  });

  it("nothing for a man not judged ahead, or on a day not set", () => {
    const plain = grown("plain", "QB", 30, { development: false });
    const kid = grown("kid", "QB", 21, { prospect: true });
    for (const p of [plain, kid]) {
      expect(view.changeAt(teams[0]!.id, p, 2)).toBe(0);
      expect(view.doubtAt(teams[0]!.id, p, 2, "wide")).toBe(0);
    }
    expect(aheadView(base).changeAt(teams[0]!.id, men[0]![0]!, 1)).toBe(0);
  });

  it("the GM's doubt, \"view\": his own error a year times the years, and the season's luck", () => {
    const luck = 0.29;
    [1, 2, 3].forEach((k) => expect(view.doubtAt(teams[0]!.id, men[0]![0]!, k, "view")).toBeCloseTo(luck * Math.sqrt(k), 9));
    const t = withRoster(LEAGUE.teams[4]!, [], "CONTEND");
    const gm = gmFor(t, 25);
    const v = aheadView(base);
    v.setToday({ at: AT, people: { teams: [...teams, t], players, staff: [gm] } });
    const e = outlookError(outlookSkill(gm));
    [1, 2, 3].forEach((k) => expect(v.doubtAt(t.id, men[0]![0]!, k, "view")).toBeCloseTo(Math.sqrt((k * e) ** 2 + luck * luck * k), 9));
  });

  it("\"wide\" adds the spread of true change among the men on rosters within a year of his age", () => {
    const p = men[0]![0]!;
    const spread = (k: number) => {
      const xs = players.map((q) => truth(q)[k - 1]!);
      const m = xs.reduce((a, x) => a + x, 0) / xs.length;
      return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
    };
    [1, 2, 3].forEach((k) => {
      expect(spread(k)).toBeGreaterThan(0);
      expect(view.doubtAt(teams[0]!.id, p, k, "wide")).toBeCloseTo(Math.hypot(spread(k), view.doubtAt(teams[0]!.id, p, k, "view")), 9);
    });
    // Men alike in every way: no spread, so "wide" reads as "view".
    const twins = LEAGUE.teams.slice(0, 3).map((t, i) => grown(`twin${i}`, "QB", 25, { team: t.id }));
    const v = aheadView(base);
    v.setToday({ at: AT, people: { teams: twins.map((q, i) => withRoster(LEAGUE.teams[i]!, [q])), players: twins } });
    expect(v.doubtAt(LEAGUE.teams[0]!.id, twins[0]!, 2, "wide")).toBeCloseTo(v.doubtAt(LEAGUE.teams[0]!.id, twins[0]!, 2, "view"), 9);
  });
});

describe("cut-down day counts the seat's future (switched off by default)", () => {
  const S = 2028;
  const SIGNED: CalendarStamp = { season: S - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
  const CUT: CalendarStamp = { season: S, phase: "PRESEASON", week: 3, day: 2 };
  const t = LEAGUE.teams[0]!;
  const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
  const man = (id: string, pos: Position, ovr: number): PlayerState => ({
    bio: { id: playerId(id), displayName: id, position: pos, age: 27, heightIn: 74, weightLb: 220, draft: { year: S - 5, round: 3, pick: 70 }, creditedSeasons: 5 },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: t.id,
  });
  const minimum = (p: PlayerState, years: number): PlayerContract =>
    minimumContract({ player: p.bio.id, team: t.id, season: S, signedAt: SIGNED, creditedSeasons: 5, years });
  // A full roster on one-year deals paid by rating, so every group's market has a price; a better man on a
  // one-year minimum deal and a lesser one on three years at the minimum; one must go.
  const roster: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) {
    const p = man(`${pos}${i}`, pos, 74 - 2 * i);
    roster.push(p);
    contracts.push(veteranContract({
      player: p.bio.id, team: t.id, season: S, signedAt: SIGNED, apy: Math.max(minimumSalary(S, 5), 60_000 * Math.max(0, rate(p) - 55) ** 2),
      years: 1, bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(S + k, 5 + k),
    }));
  }
  const rent = man("rent", "WR", 60.5);
  const bargain = man("bargain", "WR", 60);
  roster.push(rent, bargain);
  contracts.push(minimum(rent, 1), minimum(bargain, 3));
  // Another team's lesser receivers on veterans' deals, so the market pays a man rated 60 well over the minimum.
  const u = LEAGUE.teams[1]!;
  const others = [50, 52, 54, 56].map((ovr, i) => ({ ...man(`other${i}`, "WR", ovr), teamId: u.id }));
  others.forEach((p, i) => contracts.push(veteranContract({
    player: p.bio.id, team: u.id, season: S, signedAt: SIGNED, apy: 3_000_000 + 200_000 * i,
    years: 1, bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(S + k, 5 + k),
  })));
  const people: LeaguePeople = {
    teams: [{ ...t, roster: roster.map((p) => p.bio.id), depthChart: {} }, { ...u, roster: others.map((p) => p.bio.id), depthChart: {} }],
    players: [...roster, ...others], picks: [], classes: [], freeAgents: [], contracts, deadMoney: [],
  };
  const view = aheadView(rate);
  view.setToday({ at: CUT, people });
  const keeps = (o: { seatFuture?: "view" | "wide"; view?: boolean } = {}) =>
    runCutdown(people, {
      season: S, at: CUT, rules: { ...DEFAULT_LEAGUE_RULES, rosterLimit: roster.length - 1 }, rate,
      ...(o.view === false ? {} : { view }), ...(o.seatFuture ? { seatFuture: o.seatFuture } : {}),
    }).people.teams[0]!.roster.map(String);

  it("the market pays a man rated like the lesser one more than the minimum", () => {
    const wr = marketCurves(contracts, people.players, S, rate).get(TAG_GROUP.WR);
    expect(pointPrice(wr)).toBeGreaterThan(0);
    expect(marketPayAt(wr, 60, 0)).toBeGreaterThan(1.5 * minimumSalary(S + 1, 6));
  });

  it("switched off, the better man stays, as before", () => {
    expect(keeps()).toContain("rent");
    expect(keeps()).not.toContain("bargain");
    // Switched on with no view ahead to read: as off.
    expect(keeps({ seatFuture: "view", view: false })).toEqual(keeps());
  });

  it("on, the lesser man's two more cheap years keep him, in either doubt", () => {
    for (const doubt of ["view", "wide"] as const) {
      expect(keeps({ seatFuture: doubt })).toContain("bargain");
      expect(keeps({ seatFuture: doubt })).not.toContain("rent");
    }
  });

  it("the draft's steps hand it to cut-down day; a season's walk gives the league year's unless the draft names its own", () => {
    const ctx = { day: CUT, season: S, seed: "s", rules: { ...DEFAULT_LEAGUE_RULES, rosterLimit: roster.length - 1 }, state: { standings: [] } as unknown as SeasonState, games: [] };
    const kept = (seatFuture?: "view") =>
      draftSteps({ rate, makeClass: () => { throw new Error("no class today"); }, ...(seatFuture ? { seatFuture } : {}) })
        .find((s) => s.id === "cutdown")!.run(people, ctx)!.people.teams[0]!.roster.map(String);
    expect(kept()).toContain("rent");
    expect(kept()).not.toContain("bargain");
    expect(kept("view")).toContain("bargain");
    expect(kept("view")).not.toContain("rent");
    const year = (seat: SeatOptions) => ({ rate, cap: () => 255_000_000, seat });
    const noClass = () => { throw new Error("no class today"); };
    expect(cutdownSeatOf({})).toBeUndefined();
    expect(cutdownSeatOf({ leagueYear: year({ cost: true, picks: true }) })).toBeUndefined();
    expect(cutdownSeatOf({ leagueYear: year({ future: "wide" }) })).toBe("wide");
    expect(cutdownSeatOf({ leagueYear: year({ future: "wide" }), draft: { rate, makeClass: noClass } })).toBe("wide");
    expect(cutdownSeatOf({ leagueYear: year({ future: "wide" }), draft: { rate, makeClass: noClass, seatFuture: "view" } })).toBe("view");
  });
});
