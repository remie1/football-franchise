import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type DeadMoneyCharge, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import { buildLeague, capForecast, leagueYearSteps, minimumSalary, teamCapTotal, veteranContract, type LeaguePeople } from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { reserveSeasonEnd } from "../src/draft/reserve.js";

// ADR-085 (cap compliance, found while chasing the aging thread's camp extensions failure, 2026-12-05): the
// compliance check the day after cut-down day may cut any deal on the books, a man on the reserve list's too.
// He left the books and the roster but stayed on the reserve list, so at the season's end he rejoined the
// roster with no deal, and a team that had signed him again in the season listed him twice.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const T = buildLeague("world-1").teams[0]!;

function man(id: string, position: Position, ovr: number, age: number, cs: number): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: T.id,
  };
}
/** A deal from 2025 for three seasons, no bonus and no guarantee. */
const deal = (p: PlayerState, apy: number): PlayerContract => veteranContract({
  player: p.bio.id, team: T.id, season: 2025, signedAt: { season: 2024, phase: "OFF_RESET_FA", week: 2, day: 1 }, apy, years: 3,
  bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(2025 + i, (p.bio.creditedSeasons ?? 0) + i, cap),
});
/** A deal for 2026 alone, all base salary, with void years to the proration limit: no restructure can spread it. */
const oneSeason = (p: PlayerState, pay: number): PlayerContract => ({
  player: p.bio.id, team: T.id, signedAt: { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 }, kind: "VETERAN",
  years: [0, 1, 2, 3, 4].map((k) => ({
    season: 2026 + k, baseSalary: k === 0 ? pay : 0, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: k === 0 ? pay : 0,
    ...(k > 0 ? { voidYear: true } : {}),
  })),
});

describe("a cap cut of a man on the reserve list", () => {
  // A roster of the 53's shape on minimum deals (nothing to restructure), and on the reserve list a hurt
  // receiver paid far more than his play is worth, on a one-season deal no restructure can spread, beside a
  // young one on a minimum deal; dead money from a deal long gone puts the team $10M over this season's cap.
  // (Were his deal one a restructure could spread, the check would spread it first and then keep him: his
  // cut would put the new bonus on next season's cap, which ADR-085's cap habit B weighs against cutting.)
  const men: PlayerState[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) men.push(man(`${pos}-${i}`, pos, 66 - 2 * i, 27, 5));
  const hurt = man("hurt-vet", "WR", 50, 31, 9);
  const young = man("hurt-young", "WR", 72, 24, 2);
  const contracts = [...men.map((p) => deal(p, minimumSalary(2025, 5, cap))), oneSeason(hurt, 15_000_000), deal(young, minimumSalary(2025, 2, cap))];
  const used = teamCapTotal(T.id, 2026, contracts, [], {}).total;
  const dead: DeadMoneyCharge[] = [{ team: T.id, player: playerId("long-gone"), season: 2026, amount: cap(2026) - used + 10_000_000, reason: "RELEASED" }];
  const team: Team = { ...T, roster: men.map((p) => p.bio.id), depthChart: {}, reserve: [hurt.bio.id, young.bio.id] };
  const people: LeaguePeople = { teams: [team], players: [...men, hurt, young], picks: [], classes: [], freeAgents: [], contracts, deadMoney: dead };
  const cut = DEFAULT_LEAGUE_RULES.cutdown!;
  const dayAfter: CalendarStamp = { season: 2026, phase: cut.phase as CalendarStamp["phase"], week: cut.week, day: cut.day + 1 };
  const ctx = { day: dayAfter, season: 2026, seed: "vfm", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] };
  const after = leagueYearSteps({ rate, cap, scouting: () => 100 }).find((s) => s.id === "season-compliance")!.run(people, ctx)!;
  const released = after.events.flatMap((e) => (e.type === "PLAYER_RELEASED" ? [String(e.payload.player)] : []));
  const t = after.people.teams[0]!;

  it("lets him go from the reserve list as well as the books: a free agent, on no list of the team's", () => {
    expect(released).toContain("hurt-vet");
    expect(after.people.contracts!.find((c) => String(c.player) === "hurt-vet")!.ended?.reason).toBe("RELEASED");
    expect(after.people.freeAgents.map(String)).toContain("hurt-vet");
    expect((t.reserve ?? []).map(String)).not.toContain("hurt-vet");
    expect(t.roster.map(String)).not.toContain("hurt-vet");
  });

  it("keeps the rest of the reserve list, and at the season's end only the team's own men rejoin its roster, each once", () => {
    expect(released).not.toContain("hurt-young");
    expect((t.reserve ?? []).map(String)).toEqual(["hurt-young"]);
    const end = reserveSeasonEnd(after.people).people.teams[0]!;
    const ids = end.roster.map(String);
    expect(ids).toContain("hurt-young");
    expect(ids).not.toContain("hurt-vet");
    expect(new Set(ids).size).toBe(ids.length);
  });
});
