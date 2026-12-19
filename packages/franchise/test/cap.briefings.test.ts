import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, createRng, playerId, staffId,
  type CalendarStamp, type ContractYear, type FranchiseEvent, type PlayerContract, type PlayerState, type SeasonState, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import {
  briefingInput, buildLeague, capBriefingSteps, capMomentDays, gmOutlook, runSeason,
  type DayStepContext, type GameResolver, type LeaguePeople,
} from "../src/index.js";

// ADR-103 step 3: the coach's GM briefs him on the cap at each money moment (GM_CAP_BRIEFING, contracts
// edit C3). A flat $300M cap; 50 men at $5M a season from 2026 through 2028.

const CAP = 300_000_000;
const cap = () => CAP;
const M = 1_000_000;
const league = buildLeague("world-1");
const [t0, t1] = league.teams as [Team, Team];

function man(id: string, team: TeamId = t0.id): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: "MLB", age: 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: 5 },
    attributes: { kind: "true", values: { ovr: 70 }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team,
  };
}
const yr = (season: number, base: number): ContractYear => ({
  season, baseSalary: base, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: base,
});
const signedAt: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const deal = (p: PlayerState): PlayerContract => ({ player: p.bio.id, team: t0.id, signedAt, kind: "VETERAN", years: [2026, 2027, 2028].map((s) => yr(s, 5 * M)) });
const gm = (id: string, team: TeamId, more: Partial<StaffState> = {}): StaffState => ({
  id: staffId(id), displayName: id, role: "GM", age: 50, attributes: {}, lineage: [], personalityType: "quiet", teamId: team, career: [], ...more,
} as StaffState);

const men = Array.from({ length: 50 }, (_, i) => man(`m-${i}`));
const people: LeaguePeople = {
  teams: [{ ...t0, roster: men.map((p) => p.bio.id), depthChart: {} }, t1], players: men, picks: [], classes: [], freeAgents: [],
  contracts: men.map(deal), deadMoney: [], capCarryover: [{ team: t0.id, season: 2026, amount: 3 * M }],
  staff: [gm("gm-0", t0.id), gm("gm-1", t1.id, { retiredAfter: 2025 })],
};
const ctxOn = (day: CalendarStamp): DayStepContext =>
  ({ day, season: day.season, seed: "s", rules: DEFAULT_LEAGUE_RULES, state: {} as SeasonState, games: [] });
const FREE_AGENCY: CalendarStamp = { season: 2026, phase: "OFF_EVAL", week: 4, day: 1 };

describe("the GM's cap briefings (ADR-103 step 3)", () => {
  it("brief the coach on each moment's day with his GM's outlook: the books, the warnings, the first restructures", () => {
    const [step] = capBriefingSteps({ team: t0.id, cap });
    const out = step!.run(people, ctxOn(FREE_AGENCY))!;
    expect(out.people).toBe(people);
    const o = gmOutlook(briefingInput(t0.id, people, FREE_AGENCY, DEFAULT_LEAGUE_RULES, cap));
    expect(out.events).toEqual([{
      type: "GM_CAP_BRIEFING",
      payload: { team: t0.id, gm: staffId("gm-0"), moment: "FREE_AGENCY", at: FREE_AGENCY, books: o.books, warnings: o.warnings, restructures: o.restructures },
    }]);
    // February's books: the coming league year first, with the $53M the team has now carried into it.
    expect(o.books[0]).toMatchObject({ season: 2027, cap: CAP + 53 * M, men: 50 });
  });

  it("say nothing on other days, and nothing to a team with no GM on the job", () => {
    const [step] = capBriefingSteps({ team: t0.id, cap });
    expect(step!.run(people, ctxOn({ ...FREE_AGENCY, day: 2 }))).toBeUndefined();
    // The other team's only GM retired.
    const [other] = capBriefingSteps({ team: t1.id, cap });
    expect(other!.run(people, ctxOn(FREE_AGENCY))).toBeUndefined();
  });
});

describe("a season with the briefings (ADR-103 step 3)", () => {
  const fake: GameResolver = (game, seed) => {
    const rng = createRng(seed, "fake-game");
    const homeScore = rng.int(0, 5) * 7;
    const awayScore = rng.int(0, 5) * 7;
    return { result: { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed } };
  };
  const base: LeaguePeople = { teams: league.teams, players: [], picks: [], classes: [], freeAgents: [], staff: [gm("gm-0", t0.id), gm("gm-1", t1.id)] };
  const run = runSeason({ league, season: 2027, seed: "s", resolve: fake, people: base, briefings: { team: t0.id }, through: "YEAR" });
  const briefings = run.events.map((e) => e.event).filter((e): e is Extract<FranchiseEvent, { type: "GM_CAP_BRIEFING" }> => e.type === "GM_CAP_BRIEFING");

  it("brief only the coach's team, once at each of the six moments, on its day", () => {
    expect(briefings.map((b) => b.payload.moment)).toEqual(["CUTDOWN", "TRADE_DEADLINE", "SEASON_END", "RESIGNING", "FREE_AGENCY", "DRAFT"]);
    expect(briefings.map((b) => b.payload.at)).toEqual(capMomentDays(DEFAULT_LEAGUE_RULES).map((m) => ({ season: 2027, ...m.at })));
    expect(briefings.every((b) => b.payload.team === t0.id && b.payload.gm === staffId("gm-0"))).toBe(true);
    // Counted by the season's cap (the rules' flat cap here), five league years each.
    expect(briefings.every((b) => b.payload.books.length === 5)).toBe(true);
    expect(briefings[0]!.payload.books[0]).toMatchObject({ season: 2027, cap: DEFAULT_LEAGUE_RULES.salaryCap, pay: 0 });
  });

  it("change nothing else: the same season and the same other events as without them", () => {
    const plain = runSeason({ league, season: 2027, seed: "s", resolve: fake, people: base, through: "YEAR" });
    expect(plain.state).toEqual(run.state);
    // The stream's sequence numbers move up past each briefing; the days and the events do not.
    const strip = (es: typeof run.events) => es.map(({ at, event }) => ({ at, event }));
    expect(strip(run.events.filter((e) => e.event.type !== "GM_CAP_BRIEFING"))).toEqual(strip(plain.events));
    expect(plain.events.some((e) => e.event.type === "GM_CAP_BRIEFING")).toBe(false);
  });
});
