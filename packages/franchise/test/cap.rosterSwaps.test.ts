/**
 * ADR-085, "Roster places in free agency" (2026-12-27), built switched off (`LeagueYearConfig.rosterSwaps`): a team with
 * no place left on its offseason roster (65 men before the draft, 25 of the 90 places kept for the rookies; 90 after it)
 * may still sign a free agent who would make its 53 by the market's clear margin, letting go the man whose going costs it
 * least. Off (absent, or false), the market is today's.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import { buildLeague, capForecast, leagueYearSteps, minimumContract, minimumSalary, veteranContract, type LeaguePeople, type LeagueYearConfig } from "../src/index.js";
import { MARKET } from "../src/cap/leagueYear.js";
import { WANTED, type Rate } from "../src/draft/board.js";

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("roster-swaps");
const LEAGUE_YEAR = 2027;
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const FA_DAY: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
const SUMMER_DAY: CalendarStamp = { season: 2026, phase: "OFF_SUMMER", week: 1, day: 1 };
const [home, away] = buildLeague("roster-swaps-world").teams as readonly Team[];
/** The places a team may fill before the draft: the 90 less the draft class and the undrafted men it signs after it. */
const SPRING_PLACES = 90 - MARKET.draftSeats - MARKET.undraftedSeats;

function man(id: string, position: Position, ovr: number, seasons: number, team?: Team): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age: 22 + seasons, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team.id } : {}),
  };
}
const payFor = (ovr: number) => Math.max(minimumSalary(LEAGUE_YEAR, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);

/** A man at the end of the roster: `ovr` at `position`, on a one-year deal at the minimum with no bonus, or on `deal`. */
interface Extra { id: string; position: Position; ovr: number; deal?: (p: PlayerState, t: Team) => PlayerContract }
const minimumDeal = (p: PlayerState, t: Team): PlayerContract =>
  minimumContract({ player: p.bio.id, team: t.id, season: LEAGUE_YEAR, signedAt: SIGNED, creditedSeasons: p.bio.creditedSeasons ?? 0, years: 1, capForSeason: cap });
/** A deal whose signing bonus stays on the cap when he goes. */
const bonusDeal = (apy: number) => (p: PlayerState, t: Team): PlayerContract =>
  veteranContract({
    player: p.bio.id, team: t.id, season: LEAGUE_YEAR, signedAt: SIGNED, apy, years: 2, bonusShare: 0.5, guaranteedYears: 0,
    minimum: (i) => minimumSalary(LEAGUE_YEAR + i, (p.bio.creditedSeasons ?? 0) + i, cap),
  });

/** A team of 53, from 66 down by two a seat at each position, with `extras` behind it. */
function squad(t: Team, extras: readonly Extra[]): { men: PlayerState[]; contracts: PlayerContract[] } {
  const men: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) {
    for (let i = 0; i < WANTED[pos]; i++) {
      const p = man(`${String(t.id)}-${pos}-${i}`, pos, 66 - 2 * i, 5, t);
      men.push(p);
      contracts.push(veteranContract({
        player: p.bio.id, team: t.id, season: LEAGUE_YEAR, signedAt: SIGNED, apy: payFor(66 - 2 * i), years: 3, bonusShare: 0, guaranteedYears: 0,
        minimum: (k) => minimumSalary(LEAGUE_YEAR + k, 5 + k, cap),
      }));
    }
  }
  for (const e of extras) {
    const p = man(e.id, e.position, e.ovr, 1, t);
    men.push(p);
    contracts.push((e.deal ?? minimumDeal)(p, t));
  }
  return { men, contracts };
}
function world(teams: { t: Team; extras: readonly Extra[] }[], freeAgents: PlayerState[]): LeaguePeople {
  const built = teams.map((x) => ({ t: x.t, ...squad(x.t, x.extras) }));
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: [...built.flatMap((b) => b.men), ...freeAgents],
    picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts: built.flatMap((b) => b.contracts), deadMoney: [],
  };
}
/** `n` men behind the 53 at four positions, on minimum deals: the first far from making the team, the others closer. */
const depth = (n: number, from = 0): Extra[] =>
  Array.from({ length: n }, (_, i) => ({ id: `depth-${from + i}`, position: (["DT", "TE", "DE", "OLB"] as const)[i % 4]!, ovr: i === 0 ? 20 : 45 }));

const run = (people: LeaguePeople, extra: Partial<LeagueYearConfig> = {}, day: CalendarStamp = FA_DAY) =>
  leagueYearSteps({ rate, cap, scouting: () => 100, ...extra }).find((s) => s.id === "free-agency")!
    .run(people, { day, season: day.season, seed: "roster-swaps", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
type Result = ReturnType<typeof run>;
const signed = (r: Result) => (r?.events ?? []).flatMap((e: FranchiseEvent) => (e.type === "CONTRACT_SIGNED" ? [String(e.payload.player)] : []));
const rosterOf = (r: Result, t: Team) => r!.people.teams.find((x) => x.id === t.id)!.roster.map(String);
/** The men of `people`'s team `t` who are gone after the day. */
const goneFrom = (people: LeaguePeople, r: Result, t: Team) => {
  const now = new Set(rosterOf(r, t));
  return people.teams.find((x) => x.id === t.id)!.roster.map(String).filter((id) => !now.has(id));
};

describe("roster places in free agency (rosterSwaps)", () => {
  const star = () => man("star", "WR", 78, 5);

  it("has a full team sign a man who would make its 53, letting go the man furthest from making it", () => {
    const people = world([{ t: home!, extras: depth(SPRING_PLACES - 53) }], [star()]);
    expect(people.teams[0]!.roster).toHaveLength(SPRING_PLACES);
    // Today a full team is done shopping, whatever its room.
    expect(run(people)).toBeUndefined();
    const on = run(people, { rosterSwaps: true });
    expect(signed(on)).toEqual(["star"]);
    expect(goneFrom(people, on, home!)).toEqual(["depth-0"]);
    expect(rosterOf(on, home!)).toHaveLength(SPRING_PLACES);
    expect(rosterOf(on, home!)).toContain("star");
    // He is a free agent again, his deal is over and nothing of it stays on the cap.
    expect(on!.people.freeAgents.map(String)).toEqual(["depth-0"]);
    expect(on!.people.contracts!.find((c) => String(c.player) === "depth-0")!.ended?.reason).toBe("RELEASED");
    expect(on!.people.deadMoney).toEqual([]);
  });

  it("lets a man who costs nothing go before one whose bonus would stay on the cap, however far under he is", () => {
    const extras: Extra[] = [
      ...Array.from({ length: SPRING_PLACES - 54 }, (_, i): Extra => ({ id: `paid-${i}`, position: "CB", ovr: 30, deal: bonusDeal(2_000_000) })),
      { id: "free", position: "CB", ovr: 50 },
    ];
    const people = world([{ t: home!, extras }], [star()]);
    const on = run(people, { rosterSwaps: true });
    expect(signed(on)).toEqual(["star"]);
    expect(goneFrom(people, on, home!)).toEqual(["free"]);
  });

  it("never lets go a man who would make the 53, or one who would leave more dead money than a swap may", () => {
    // Everybody behind the 53 has a big bonus: with nobody to let go, the team is done, as today.
    const dear = Array.from({ length: SPRING_PLACES - 53 }, (_, i): Extra => ({ id: `dear-${i}`, position: "CB", ovr: 30, deal: bonusDeal(30_000_000) }));
    expect(MARKET.swapDeadMost * cap(LEAGUE_YEAR)).toBeLessThan(15_000_000);
    expect(run(world([{ t: home!, extras: dear }], [star()]), { rosterSwaps: true })).toBeUndefined();
  });

  it("makes a place only for a man who would make the 53 by the market's clear margin", () => {
    // The six receivers who make it run from 66 down to 56. Each man would sign for the minimum (his ask has come down),
    // but one about as good as the last of the six is no reason to let anybody go.
    const market = (ovr: number): string[] => {
      const p = man("receiver", "WR", ovr, 5);
      const people = { ...world([{ t: home!, extras: depth(SPRING_PLACES - 53) }], [p]), freeAgentAsks: [{ player: p.bio.id, season: LEAGUE_YEAR, ask: 1 }] };
      return signed(run(people, { rosterSwaps: true, marketPrices: "offers" }));
    };
    expect(market(73)).toEqual(["receiver"]);
    expect(market(55)).toEqual([]);
  });

  it("fills its open places first and swaps only once they are gone", () => {
    const people = world([{ t: home!, extras: depth(SPRING_PLACES - 54) }], [star(), man("second", "CB", 76, 5)]);
    const off = run(people);
    const on = run(people, { rosterSwaps: true });
    expect(signed(off)).toHaveLength(1);
    expect(signed(on)).toHaveLength(2);
    expect(signed(on)[0]).toBe(signed(off)[0]);
    expect(goneFrom(people, on, home!)).toHaveLength(1);
    expect(rosterOf(on, home!)).toHaveLength(SPRING_PLACES);
  });

  it("works on the whole 90 once the draft is made", () => {
    const people = world([{ t: home!, extras: depth(90 - 53) }], [star()]);
    expect(run(people, {}, SUMMER_DAY)).toBeUndefined();
    const on = run(people, { rosterSwaps: true }, SUMMER_DAY);
    expect(signed(on)).toEqual(["star"]);
    expect(rosterOf(on, home!)).toHaveLength(90);
    expect(goneFrom(people, on, home!)).toHaveLength(1);
  });

  it("lets nobody go for a man who signs elsewhere", () => {
    // Two full teams want the one star: he picks one, and only that team lets a man go.
    const people = world([{ t: home!, extras: depth(SPRING_PLACES - 53) }, { t: away!, extras: depth(SPRING_PLACES - 53, 100) }], [star()]);
    const on = run(people, { rosterSwaps: true });
    expect(signed(on)).toEqual(["star"]);
    const gone = [goneFrom(people, on, home!), goneFrom(people, on, away!)];
    expect(gone.map((g) => g.length).sort()).toEqual([0, 1]);
    for (const [i, t] of [home!, away!].entries()) expect(rosterOf(on, t).includes("star")).toBe(gone[i]!.length === 1);
  });

  it("plays today's market to the event when it is absent or false, and the same market twice when on", () => {
    const people = world([{ t: home!, extras: depth(SPRING_PLACES - 54) }, { t: away!, extras: depth(SPRING_PLACES - 53, 100) }], [star(), man("second", "CB", 76, 5), man("third", "DE", 74, 4)]);
    expect(run(people, { rosterSwaps: false })).toStrictEqual(run(people));
    expect(run(people, { rosterSwaps: true })).toStrictEqual(run(people, { rosterSwaps: true }));
    expect(run(people, { rosterSwaps: true })).not.toStrictEqual(run(people));
  });
});
