import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps, playerId,
  type CalendarStamp, type ContractYear, type DeadMoneyCharge, type LeagueRules, type PlayerContract, type PlayerState, type Team, type TeamId,
} from "@ff/contracts";
import {
  GM_READ, LEAGUE_YEAR_DAYS, briefingInput, buildLeague, capMomentDays, capMomentOn, gmOutlook, gmRead, minimumSalary, rookieReserve,
  teamCapPlan, weekBefore,
  type GmReadInput, type LeaguePeople,
} from "../src/index.js";

// ADR-103 step 3: the GM's outlook for his briefings at the money moments. The fixture is the read's: a flat
// $300M cap, the rookie minimum $930,000 in 2027 and $975,000 in 2028, a five-season man's $1,260,000 in 2027.

const CAP = 300_000_000;
const cap = () => CAP;
const M = 1_000_000;
/** February: the 2026 league year still runs, but its moves count in 2027's. */
const FEB: CalendarStamp = { season: 2026, phase: "OFF_EVAL", week: 2, day: 1 };
/** The new league year (2027), the offseason's top-51 count, before June 1. */
const MARCH: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
/** The regular season: every deal counts. */
const SEASON: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 5, day: 1 };
const [t0] = buildLeague("world-1").teams as [Team];

function man(id: string, seasons = 5, team: TeamId = t0.id): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: "MLB", age: 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr: 70 }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team,
  };
}
const yr = (season: number, base: number): ContractYear => ({
  season, baseSalary: base, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: base,
});
const deal = (p: PlayerState, years: ContractYear[]): PlayerContract => ({ player: p.bio.id, team: t0.id, signedAt: MARCH, kind: "VETERAN", years });
/** `base` a season, from `first` through `last`. */
const plain = (p: PlayerState, base: number, last = 2030, first = 2027) =>
  deal(p, Array.from({ length: last - first + 1 }, (_, k) => yr(first + k, base)));

interface Side { players: PlayerState[]; contracts: PlayerContract[] }
function squad(n: number, base: number, last = 2030, first = 2027): Side {
  const players = Array.from({ length: n }, (_, i) => man(`m-${i}`));
  return { players, contracts: players.map((p) => plain(p, base, last, first)) };
}
const withMan = (side: Side, p: PlayerState, c: PlayerContract): Side => ({ players: [...side.players, p], contracts: [...side.contracts, c] });
function input(side: Side, at: CalendarStamp, more: Partial<GmReadInput> = {}, dead: DeadMoneyCharge[] = []): GmReadInput {
  return { team: t0.id, at, contracts: side.contracts, dead, cap, players: new Map(side.players.map((p) => [String(p.bio.id), p])), ...more };
}
/** 45 men at $5M, and a man whose 2028 pays $75M: 2028 has no room left for its five empty places. */
function balloon(last: number): Side {
  const big = man("big");
  return withMan(squad(45, 5 * M, last), big, deal(big, [yr(2027, 1 * M), yr(2028, 75 * M)]));
}

describe("the GM's outlook for a briefing (ADR-103 step 3)", () => {
  it("shows this league year and the four after it, the books a move's read starts from", () => {
    const side = squad(45, 5 * M);
    const o = gmOutlook(input(side, MARCH, { draftClass: () => 10 * M }));
    expect(o.books.map((b) => b.season)).toEqual([2027, 2028, 2029, 2030, 2031]);
    const read = gmRead(input(side, MARCH, { draftClass: () => 10 * M }), { kind: "CUT", player: playerId("m-0") });
    expect(o.books.slice(0, GM_READ.seasonsAhead + 1)).toEqual(read.before);
    expect(o.books[4]).toMatchObject({ season: 2031, men: 0, pay: 0, fill: 51 * minimumSalary(2031, 0, cap), draftClass: 10 * M });
    expect(o.warnings).toEqual([]);
  });

  it("a season short of a full roster's room: a caution when routine fixes cover it, a second-confirm warning when they don't", () => {
    // Every deal ends in 2028: no restructure is left to make that season.
    const stuck = gmOutlook(input(balloon(2028), MARCH));
    expect(stuck.books[1]).toMatchObject({ season: 2028, room: 0, men: 46, fill: 5 * 975_000, fixable: 0 });
    expect(stuck.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CONFIRM", season: 2028, amount: 5 * 975_000, against: 0 }]);
    // The same hole with the 45 deals running to 2030: their restructures cover it.
    const covered = gmOutlook(input(balloon(2030), MARCH));
    const fixes = covered.books[1]!.fixable;
    expect(fixes).toBeGreaterThan(5 * 975_000);
    expect(covered.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CAUTION", season: 2028, amount: 5 * 975_000, against: fixes }]);
    // The GM's own cheap cuts count as routine fixes too.
    const cuts = gmOutlook(input(balloon(2028), MARCH, { cheapCuts: (s) => (s === 2028 ? 6 * M : 0) }));
    expect(cuts.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CAUTION", season: 2028, amount: 5 * 975_000, against: 6 * M }]);
  });

  it("a season short by no more than the least worth raising is not warned about", () => {
    const big = man("big");
    // 2028 room $4M, five places at $975,000: $875,000 short.
    const side = withMan(squad(45, 5 * M, 2028), big, deal(big, [yr(2027, 1 * M), yr(2028, 71 * M)]));
    const o = gmOutlook(input(side, MARCH));
    expect(o.books[1]!.effective).toBe(-875_000);
    expect(o.warnings).toEqual([]);
  });

  it("a first season over the cap as it stands is OVER_CAP, in place of ROOM_NOW", () => {
    const stuck = gmOutlook(input(squad(51, 6 * M, 2027), MARCH));
    expect(stuck.warnings).toEqual([{ kind: "OVER_CAP", level: "CONFIRM", season: 2027, amount: 6 * M, against: 0 }]);
    // Deals to 2030: five restructures of $6M bases free $1,185,000 x 3 each, enough to get under.
    const covered = gmOutlook(input(squad(51, 6 * M), MARCH));
    expect(covered.warnings.filter((w) => w.season === 2027)).toEqual([
      { kind: "OVER_CAP", level: "CAUTION", season: 2027, amount: 6 * M, against: 5 * 1_185_000 * 3 },
    ]);
    // The seasons ahead are over as they stand too; 2030, every deal's last, has nothing to restructure.
    expect(covered.warnings[0]).toMatchObject({ kind: "FUTURE_CAP", level: "CONFIRM", season: 2030, amount: 6 * M, against: 0 });
  });

  it("a first season under the team's cushion is a note", () => {
    const side = squad(51, 5_800_000);
    expect(gmOutlook(input(side, MARCH)).warnings).toEqual([{ kind: "CUSHION", level: "NOTE", season: 2027, amount: 800_000, against: 5 * M }]);
    expect(gmOutlook(input(side, MARCH, { cushion: 4 * M })).warnings).toEqual([]);
  });

  it("names the restructures he would make first, biggest base first, which sum to the first season's routine fixes", () => {
    const star = man("star");
    const o = gmOutlook(input(withMan(squad(45, 5 * M), star, plain(star, 20 * M)), MARCH));
    expect(o.restructures).toHaveLength(GM_READ.routineRestructures);
    // $20M less his $1.26M minimum over four seasons: $4,685,000 kept now, three shares freed.
    expect(o.restructures[0]).toEqual({ player: playerId("star"), frees: 4_685_000 * 3 });
    expect(o.restructures.slice(1).every((r) => r.frees === 935_000 * 3)).toBe(true);
    expect(o.restructures.reduce((s, r) => s + r.frees, 0)).toBe(o.books[0]!.fixable);
  });

  it("in February counts the coming league year's top 51, as the computer teams do; the read too", () => {
    const side = squad(53, 5 * M);
    expect(gmOutlook(input(side, FEB)).books[0]).toMatchObject({ season: 2027, men: 53, pay: 51 * 5 * M, fill: 0 });
    expect(gmRead(input(side, FEB), { kind: "CUT", player: playerId("m-0") }).before[0]!.pay).toBe(51 * 5 * M);
    // Once the games start every deal counts.
    expect(gmOutlook(input(side, SEASON, { roster: 53 })).books[0]).toMatchObject({ season: 2027, pay: 53 * 5 * M, fill: 0 });
  });

  it("is pure", () => {
    const side = squad(51, 6 * M);
    const before = JSON.stringify(side.contracts);
    gmOutlook(input(side, MARCH));
    expect(JSON.stringify(side.contracts)).toBe(before);
  });
});

describe("the money moments (ADR-103 step 3)", () => {
  it("fall a week before each window, on its day of the week, and on the day the offseason opens", () => {
    const days = capMomentDays(DEFAULT_LEAGUE_RULES);
    expect(days).toEqual([
      { moment: "CUTDOWN", at: { phase: "PRESEASON", week: 2, day: 2 } },
      { moment: "TRADE_DEADLINE", at: { phase: "REGULAR_SEASON", week: 9, day: 2 } },
      { moment: "SEASON_END", at: { phase: "OFF_EVAL", week: 1, day: 1 } },
      { moment: "RESIGNING", at: { phase: "OFF_EVAL", week: 2, day: 1 } },
      { moment: "FREE_AGENCY", at: { phase: "OFF_EVAL", week: 4, day: 1 } },
      { moment: "DRAFT", at: { phase: "OFF_DRAFT", week: 2, day: 4 } },
    ]);
    // The re-signing briefing, a week before the tag deadline, comes the day the new cap is set.
    expect(days[3]!.at).toEqual(LEAGUE_YEAR_DAYS.capSet);
    const stamps = days.map((d) => ({ season: 2027, ...d.at }));
    expect([...stamps].sort(compareStamps)).toEqual(stamps);
  });

  it("move with the windows' days", () => {
    const rules: LeagueRules = {
      ...DEFAULT_LEAGUE_RULES, tradeDeadline: { phase: "REGULAR_SEASON", week: 8, day: 3 }, cutdown: { phase: "PRESEASON", week: 1, day: 2 },
    };
    const days = capMomentDays(rules);
    expect(days.find((d) => d.moment === "TRADE_DEADLINE")!.at).toEqual({ phase: "REGULAR_SEASON", week: 7, day: 3 });
    // A window in its phase's first week: the last week of the phase before.
    expect(days.find((d) => d.moment === "CUTDOWN")!.at).toEqual({ phase: "TRAINING_CAMP", week: 3, day: 2 });
  });

  it("say which briefing falls on a day, if one does", () => {
    expect(capMomentOn({ season: 2026, phase: "OFF_EVAL", week: 4, day: 1 }, DEFAULT_LEAGUE_RULES)).toBe("FREE_AGENCY");
    expect(capMomentOn({ season: 2027, phase: "REGULAR_SEASON", week: 9, day: 2 }, DEFAULT_LEAGUE_RULES)).toBe("TRADE_DEADLINE");
    expect(capMomentOn({ season: 2027, phase: "REGULAR_SEASON", week: 9, day: 3 }, DEFAULT_LEAGUE_RULES)).toBeUndefined();
  });

  it("a week before the first week of a phase is the last week of the phase before; the season's first has none", () => {
    expect(weekBefore(LEAGUE_YEAR_DAYS.newYear, DEFAULT_LEAGUE_RULES)).toEqual({ phase: "OFF_EVAL", week: 4, day: 1 });
    expect(() => weekBefore({ phase: "TRAINING_CAMP", week: 1, day: 3 }, DEFAULT_LEAGUE_RULES)).toThrow(/no phase before/);
  });
});

describe("the books a briefing reads (ADR-103 step 3)", () => {
  const rules = DEFAULT_LEAGUE_RULES;
  // 50 men at $5M a season from 2026 through 2028; 2026's league year carried $3M in, 2027's $7M.
  const side = squad(50, 5 * M, 2028, 2026);
  const people: LeaguePeople = {
    teams: [{ ...t0, roster: side.players.map((p) => p.bio.id), depthChart: {} }], players: side.players, picks: [], classes: [], freeAgents: [],
    contracts: side.contracts, deadMoney: [],
    capCarryover: [{ team: t0.id, season: 2026, amount: 3 * M }, { team: t0.id, season: 2027, amount: 7 * M }],
  };

  it("in February, carry the room the team has now into the coming league year", () => {
    const feb = briefingInput(t0.id, people, FEB, rules, cap);
    // $300M and the $3M carried in, less the 50 deals' $250M.
    expect(feb.carryover).toBe(53 * M);
    expect(gmOutlook(feb).books[0]).toMatchObject({ season: 2027, cap: CAP + 53 * M });
  });

  it("from the new league year on, read the carryover the league year set", () => {
    expect(briefingInput(t0.id, people, MARCH, rules, cap).carryover).toBe(7 * M);
  });

  it("keep room for each draft class still to come, none for one already drafted", () => {
    const draftWeek = briefingInput(t0.id, people, { season: 2026, phase: "OFF_DRAFT", week: 2, day: 4 }, rules, cap);
    expect(draftWeek.draftClass!(2027)).toBe(rookieReserve(t0.id, 2027, people, rules, cap));
    expect(draftWeek.draftClass!(2027)).toBeGreaterThan(0);
    const cutdownWeek = briefingInput(t0.id, people, { season: 2027, phase: "PRESEASON", week: 2, day: 2 }, rules, cap);
    expect(cutdownWeek.draftClass!(2027)).toBe(0);
    expect(cutdownWeek.draftClass!(2028)).toBe(rookieReserve(t0.id, 2028, people, rules, cap));
  });

  it("count the 53 for the season and keep the team's own cushion", () => {
    const inp = briefingInput(t0.id, people, SEASON, rules, cap);
    expect(inp.roster).toBe(50);
    expect(inp.cushion).toBe(teamCapPlan(t0.id, undefined).cushion);
    expect(inp.players.size).toBe(50);
  });
});
