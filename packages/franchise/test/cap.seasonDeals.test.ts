import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import {
  buildLeague, capForecast, leagueYearSteps, minimumSalary, runCutdown, seasonDealYears, signStreetVeteran, veteranContract,
  type LeaguePeople,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { flatCap } from "../src/draft/money.js";
import { reserveWeek } from "../src/draft/reserve.js";
import { emergencySignings } from "../src/players/steps.js";

// ADR-085, "Deals signed in the season run through next season for young men" (the owner, 2026-12-18: "Do
// whatever happens in the real NFL"): a man signed onto a 53 from cut-down day on gets a minimum deal that runs
// through next season when his team would hold his rights then (fewer than three credited seasons now), and
// one for the rest of this season otherwise. Every in-season signing takes it: cut-down day's street market,
// the fill the day after, the season's weekly signings and the players' emergency signings.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const SEASON = 2028;
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
const cap = flatCap(RULES);
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };

function vet(id: string, pos: Position, ovr: number, seasons: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220, draft: { year: SEASON - seasons, round: 4, pick: 120 }, creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
/** A two-year deal at the minimum from last spring, so nobody's pay pushes a team over the cap. */
const minimumDeal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: SIGNED, apy: minimumSalary(SEASON, p.bio.creditedSeasons ?? 0, cap), years: 2,
  bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k, cap),
});
/** Two teams of the 53's shape (each seat 74 down by two, five seasons in), `extra` more men on each, `street` on no team. */
function camp(extra: PlayerState[][], street: PlayerState[], drop: (id: string) => boolean = () => false): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const built = [t0, t1].map((t, k) => {
    const roster: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) roster.push(vet(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, 5, t.id));
    roster.push(...(extra[k] ?? []).map((p) => ({ ...p, teamId: t.id })));
    const on = roster.filter((p) => !drop(String(p.bio.id)));
    players.push(...on);
    contracts.push(...on.map((p) => minimumDeal(p, t.id)));
    const depthChart: Team["depthChart"] = {};
    for (const p of on) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: on.map((p) => p.bio.id), depthChart };
  });
  players.push(...street);
  return {
    teams: built, players, picks: [], classes: [], freeAgents: street.map((p) => p.bio.id), contracts, deadMoney: [], waiverOrder: [t0.id, t1.id],
  };
}
const signedOf = (events: readonly { type: string; payload?: unknown }[]) => events.filter((e) => e.type === "CONTRACT_SIGNED")
  .map((e) => String((e.payload as { player: unknown }).player));
/** The seasons of the open deal `id` signed this season (from cut-down day on). */
const newDealSeasons = (people: LeaguePeople, id: string): number[] => people.contracts!
  .filter((c) => String(c.player) === id && !c.ended && c.signedAt.season === SEASON && c.signedAt.phase !== "OFF_RESET_FA")
  .flatMap((c) => c.years.map((y) => y.season));

describe("how long a deal signed in the season runs", () => {
  it("through next season for a man with fewer than three credited seasons (his team holds his rights then), the rest of this one otherwise", () => {
    expect([0, 1, 2, 3, 4, 10].map(seasonDealYears)).toEqual([2, 2, 2, 1, 1, 1]);
  });

  it("at the minimum for each season, his credited seasons a year on in the second", () => {
    const at: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 6, day: 2 };
    const young = signStreetVeteran(vet("young", "WR", 60, 1), t0.id, SEASON, at, cap);
    expect(young.contract.kind).toBe("MINIMUM");
    expect(young.contract.years.map((y) => [y.season, y.baseSalary])).toEqual([
      [SEASON, minimumSalary(SEASON, 1, cap)], [SEASON + 1, minimumSalary(SEASON + 1, 2, cap)],
    ]);
    expect(young.event).toMatchObject({ type: "CONTRACT_SIGNED", payload: { player: playerId("young"), kind: "MINIMUM", years: 2 } });
    const third = signStreetVeteran(vet("third", "WR", 60, 2), t0.id, SEASON, at, cap);
    expect(third.contract.years.map((y) => y.season)).toEqual([SEASON, SEASON + 1]);
    const old = signStreetVeteran(vet("old", "WR", 60, 3), t0.id, SEASON, at, cap);
    expect(old.contract.years.map((y) => [y.season, y.baseSalary])).toEqual([[SEASON, minimumSalary(SEASON, 3, cap)]]);
    expect(old.event).toMatchObject({ payload: { years: 1 } });
  });
});

describe("every in-season signing takes it", () => {
  it("cut-down day's street market, which signs only veterans: the rest of the season", () => {
    // Newer men go through waivers on cut-down day (a claim takes over his deal), so the street market's
    // men all have four credited seasons or more, and their deals end with the season, as before.
    const cutdown = (street: PlayerState) => runCutdown(camp([[vet(`${String(t0.id)}-camp`, "WR", 50, 1)], []], [street]), {
      season: SEASON, rules: RULES, rate, streetMarket: true, squadVeterans: true,
    });
    const young = cutdown(vet("street-young", "WR", 80, 1));
    expect(signedOf(young.events)).not.toContain("street-young");
    const old = cutdown(vet("street-old", "WR", 80, 6));
    expect(signedOf(old.events)).toContain("street-old");
    expect(newDealSeasons(old.people, "street-old")).toEqual([SEASON]);
  });

  it("the fill the day after cut-down day", () => {
    // t0 is two receivers short of its 53's shape; on the street, a young receiver and an older one.
    const short = (id: string) => id === `${String(t0.id)}-WR0` || id === `${String(t0.id)}-WR1`;
    const people = camp([[], []], [vet("fa-wr-young", "WR", 70, 1), vet("fa-wr-old", "WR", 70, 6)], short);
    const cut = RULES.cutdown!;
    const dayAfter: CalendarStamp = { season: SEASON, phase: cut.phase as CalendarStamp["phase"], week: cut.week, day: cut.day + 1 };
    const ctx = { day: dayAfter, season: SEASON, seed: "fill", rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] };
    const after = leagueYearSteps({ rate, cap: capForecast("cap-seed"), scouting: () => 100 }).find((s) => s.id === "season-compliance")!.run(people, ctx)!;
    expect(signedOf(after.events).sort()).toEqual(["fa-wr-old", "fa-wr-young"]);
    expect(newDealSeasons(after.people, "fa-wr-young")).toEqual([SEASON, SEASON + 1]);
    expect(newDealSeasons(after.people, "fa-wr-old")).toEqual([SEASON]);
  });

  it("the season's weekly signings, off the street", () => {
    const week = (w: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day: 7 });
    const state = { season: SEASON, schedule: { season: SEASON, games: [], byes: [] }, results: [], standings: [] } as unknown as SeasonState;
    const input = { at: week(2), season: SEASON, rules: RULES, state, seed: "s", rate, rateFor: () => rate, cap, playing: new Set([String(t0.id), String(t1.id)]) };
    /** t0's first receiver out four more weeks, so it lists him and fills his place off the street. */
    const listed = (seasons: number): LeaguePeople => {
      const people = camp([[], []], [vet("fa-wr-70", "WR", 70, seasons), vet("fa-wr-60", "WR", 60, 6)]);
      return {
        ...people,
        players: people.players.map((p) => (String(p.bio.id) === `${String(t0.id)}-WR0`
          ? { ...p, condition: { ...p.condition, injury: { kind: "knee", weeksRemaining: 4, playable: false, setting: "GAME" as const, band: "LONG" as const, since: week(1) } } }
          : p)),
      };
    };
    const young = reserveWeek(listed(1), input);
    expect(signedOf(young.events)).toEqual(["fa-wr-70"]);
    expect(newDealSeasons(young.people, "fa-wr-70")).toEqual([SEASON, SEASON + 1]);
    const old = reserveWeek(listed(11), input);
    expect(signedOf(old.events)).toEqual(["fa-wr-70"]);
    expect(newDealSeasons(old.people, "fa-wr-70")).toEqual([SEASON]);
  });

  it("the players' emergency signings", () => {
    const at: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 5, day: 7 };
    const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
      t.roster.some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";
    /** t0 without a quarterback, one on the street. */
    const short = (seasons: number): LeaguePeople => {
      const people = camp([[], []], [vet("fa-qb", "QB", 70, seasons)]);
      return { ...people, teams: people.teams.map((t) => (t.id === t0.id ? { ...t, roster: t.roster.filter((id) => !String(id).includes("-QB")) } : t)) };
    };
    const years = (r: ReturnType<typeof emergencySignings>) => r.events.flatMap((e) => (e.type === "CONTRACT_SIGNED" ? [(e.payload as { years: number }).years] : []));
    const young = emergencySignings(short(0), at, noQb, { seed: "s", rules: RULES, cap });
    expect(signedOf(young.events)).toEqual(["fa-qb"]);
    expect(years(young)).toEqual([2]);
    expect(newDealSeasons(young.people, "fa-qb")).toEqual([SEASON, SEASON + 1]);
    const old = emergencySignings(short(8), at, noQb, { seed: "s", rules: RULES, cap });
    expect(years(old)).toEqual([1]);
    expect(newDealSeasons(old.people, "fa-qb")).toEqual([SEASON]);
  });
});
