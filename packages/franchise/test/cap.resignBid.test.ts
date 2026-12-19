import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import { buildLeague, capForecast, leagueYearSteps, minimumSalary, veteranContract, type LeagueYearConfig, type LeaguePeople } from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { apyOf } from "../src/cap/value.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-085 step 14's re-signing bids (`LeagueYearConfig.resignBid`, switched off): on re-signing day a team
// prices its offer to its own free agent as free agency prices a deal, in place of offering its full value
// of him and letting him go without an offer when he is worth less than that to it.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const teams = buildLeague("world-1").teams;

function man(id: string, position: Position, ovr: number, age: number, team: Team): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: 5 },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team.id,
  };
}
/** Pay that rises with rating, steeply at the top, so the market has a price for a point at every group. */
const payFor = (ovr: number, season: number) => Math.max(minimumSalary(season, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
const deal = (p: PlayerState, team: Team, season: number, years: number): PlayerContract => veteranContract({
  player: p.bio.id, team: team.id, season, signedAt: SIGNED, apy: payFor(rate(p), season), years,
  bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(season + i, 5 + i, cap),
});

interface Seat { position: Position; ovr: number; age?: number; years?: number; id?: string }
/** Teams of the 53's shape, 66 down by two a seat at each position, with `change` swapped in by position; deals as of 2026. */
function world(rosters: { t: Team; change: Partial<Record<Position, Seat[]>> }[]): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const built: Team[] = [];
  for (const { t, change } of rosters) {
    const men: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      const seats = change[pos] ?? Array.from({ length: WANTED[pos] }, (_, i): Seat => ({ position: pos, ovr: 66 - 2 * i }));
      seats.forEach((s, i) => {
        const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, s.age ?? 27, t);
        men.push(p);
        contracts.push(deal(p, t, 2026, s.years ?? 3));
      });
    }
    players.push(...men);
    built.push({ ...t, roster: men.map((p) => p.bio.id), depthChart: {} });
  }
  return { teams: built, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [] };
}
// The seed sets each man's ask and his team's read of him, so the single-man cases below are read under this one.
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "vfm", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
/** Re-signing day (its deadline) of 2026, for deals for 2027, under `extra`. */
const reSignDay = (people: LeaguePeople, extra: Partial<LeagueYearConfig> = {}) =>
  leagueYearSteps({ rate, cap, scouting: () => 100, ...extra }).find((s) => s.id === "re-sign")!.run(people, ctxAt({ season: 2026, ...LEAGUE_YEAR_DAYS.reSign }))!;
/** The deal re-signing day gave `id`, if any. */
const dealOf = (r: ReturnType<typeof reSignDay>, id: string) => r.people.contracts!.find((c) => String(c.player) === id && c.signedAt.season === 2026 && c.signedAt.phase === LEAGUE_YEAR_DAYS.reSign.phase);
const wr = (ovrs: number[]): Seat[] => ovrs.map((ovr) => ({ position: "WR", ovr }));
/** One team's receivers, its five under deals that run on, and `m`, whose deal runs out after 2026. */
const receivers = (others: number[], ovr: number, age: number) => world([{ t: teams[0]!, change: { WR: [...wr(others), { position: "WR", ovr, age, years: 1, id: "m" }] } }]);

describe("re-signing bids (ADR-085 step 14, switched off)", () => {
  // Four teams whose every other man's deal runs out after 2026, rated and aged around their seats.
  const broad = world(teams.slice(0, 4).map((t, ti) => ({
    t,
    change: Object.fromEntries((Object.keys(WANTED) as Position[]).map((pos) => [pos, Array.from({ length: WANTED[pos] }, (_, i): Seat => ({
      position: pos, ovr: 70 - 3 * i + ti, years: i % 2 === 0 ? 1 : 3, age: 26 + (i % 6),
    }))])),
  })));

  it("is off by default: re-signing day is the same with the switch absent or false", () => {
    expect(JSON.stringify(reSignDay(broad, { resignBid: false }))).toBe(JSON.stringify(reSignDay(broad)));
  });

  it("keeps more of a team's own free agents, each on a deal of at least his minimum", () => {
    const off = reSignDay(broad), on = reSignDay(broad, { resignBid: true });
    const signed = (r: typeof off) => r.events.filter((e) => e.type === "CONTRACT_SIGNED").length;
    expect(signed(on)).toBeGreaterThan(signed(off));
    for (const c of on.people.contracts!.filter((c) => c.signedAt.season === 2026 && c.signedAt.phase === LEAGUE_YEAR_DAYS.reSign.phase)) {
      expect(c.years[0]!.baseSalary + c.years[0]!.signingBonusProration).toBeGreaterThanOrEqual(minimumSalary(2027, 6, cap));
    }
  });

  it("bids for a man worth less to the team than its full value of him, where it used to let him go without an offer", () => {
    const people = receivers([72, 70, 66, 64, 62], 70, 26);
    expect(dealOf(reSignDay(people), "m")).toBeUndefined();
    const kept = dealOf(reSignDay(people, { resignBid: true }), "m")!;
    expect(kept).toMatchObject({ kind: "EXTENSION", team: teams[0]!.id });
    expect(apyOf(kept)).toBeGreaterThanOrEqual(minimumSalary(2027, 6, cap));
  });

  it("pays a man it keeps either way what free agency would, here less than its full value of him", () => {
    const people = receivers([72, 70, 66, 64, 62], 74, 26);
    const full = dealOf(reSignDay(people), "m")!, bid = dealOf(reSignDay(people, { resignBid: true }), "m")!;
    expect(apyOf(bid)).toBeLessThan(apyOf(full));
    expect(apyOf(bid)).toBeGreaterThanOrEqual(minimumSalary(2027, 6, cap));
  });

  it("offers its last man at a starting seat its full value either way", () => {
    const people = world([{ t: teams[0]!, change: { QB: [{ position: "QB", ovr: 62, years: 1, id: "only-qb" }] } }]);
    const off = dealOf(reSignDay(people), "only-qb");
    expect(off).toBeDefined();
    expect(dealOf(reSignDay(people, { resignBid: true }), "only-qb")).toEqual(off);
  });
});
