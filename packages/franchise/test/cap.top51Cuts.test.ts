import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import { buildLeague, capForecast, leagueYearSteps, minimumSalary, teamCapTotal, type LeaguePeople } from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-085, "Fix: offseason cuts count what they save under the top-51 count": in the offseason only a
// team's 51 highest cap numbers count, so cutting a man outside them gains no room. The cap check after
// the draft read every cut as saving his whole cap number and cut man after man outside the 51.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const YEAR = 2027;
const SIGNED: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
const t0: Team = buildLeague("world-1").teams[0]!;

function man(id: string, position: Position, ovr: number): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age: 26, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: 4 },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: t0.id,
  };
}
/**
 * A one-season deal for `YEAR` paying `pay`, all of it base salary (no bonus, nothing guaranteed), with
 * empty void years to the proration limit, so a restructure cannot spread it and only cuts make room.
 */
const deal = (p: PlayerState, pay: number): PlayerContract => ({
  player: p.bio.id, team: t0.id, signedAt: SIGNED, kind: "VETERAN",
  years: [
    { season: YEAR, baseSalary: pay, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: pay },
    ...[1, 2, 3, 4].map((k) => ({ season: YEAR + k, baseSalary: 0, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 0, voidYear: true })),
  ],
});

/**
 * A team of the 53's shape whose 51 highest cap numbers come to `over` above the cap, each core man paid a
 * step more than the last, and `extras` cheap backups (receivers and corners rated 42, on the minimum)
 * outside its 51 highest numbers.
 */
function overTheCap(over: number, extras: number): { people: LeaguePeople; extraIds: Set<string> } {
  const seats = (Object.keys(WANTED) as Position[]).flatMap((pos) => Array.from({ length: WANTED[pos] }, (_, i) => ({ pos, i })));
  const step = 100_000;
  // The 51 highest of base + k * step (k = 0..52) are k = 2..52: 51 * base + step * (2 + ... + 52).
  const base = Math.round((cap(YEAR) + over - step * (52 * 53 / 2 - 1)) / 51);
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  seats.forEach(({ pos, i }, k) => {
    const p = man(`${pos}-${i}`, pos, 70);
    players.push(p);
    contracts.push(deal(p, base + k * step));
  });
  const extraIds = new Set<string>();
  for (let j = 0; j < extras; j++) {
    const p = man(`extra-${j}`, j % 2 === 0 ? "WR" : "CB", 42);
    players.push(p);
    contracts.push(deal(p, minimumSalary(YEAR, 4, cap)));
    extraIds.add(String(p.bio.id));
  }
  return {
    people: { teams: [{ ...t0, roster: players.map((p) => p.bio.id), depthChart: {} }], players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [] },
    extraIds,
  };
}
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "top51", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const postDraft = (people: LeaguePeople) => leagueYearSteps({ rate, cap, scouting: () => 100 })
  .find((s) => s.id === "post-draft-compliance")!.run(people, ctxAt({ season: 2026, ...LEAGUE_YEAR_DAYS.postDraft }))!;
const top51 = (people: LeaguePeople) => teamCapTotal(t0.id, YEAR, people.contracts!, people.deadMoney!, { top51: true, at: { season: 2026, ...LEAGUE_YEAR_DAYS.postDraft } }).total;

describe("offseason cuts count what they save under the top-51 count (ADR-085)", () => {
  it("gets a team under by cutting men among its 51 highest numbers, never the cheap men outside them", () => {
    const { people, extraIds } = overTheCap(3_000_000, 12);
    expect(top51(people)).toBeGreaterThan(cap(YEAR));
    const r = postDraft(people);
    const cut = r.events.filter((e) => e.type === "PLAYER_RELEASED").map((e) => String((e.payload as { player: string }).player));
    expect(cut.length).toBeGreaterThan(0);
    expect(cut.length).toBeLessThanOrEqual(3);
    expect(cut.filter((id) => extraIds.has(id))).toEqual([]);
    expect(top51(r.people)).toBeLessThanOrEqual(cap(YEAR));
    expect(r.people.teams[0]!.roster).toHaveLength(people.teams[0]!.roster.length - cut.length);
  });

  it("cuts nobody when the team is under the cap", () => {
    const { people } = overTheCap(-1_000_000, 12);
    expect(top51(people)).toBeLessThanOrEqual(cap(YEAR));
    expect(postDraft(people)).toBeUndefined();
  });
});
