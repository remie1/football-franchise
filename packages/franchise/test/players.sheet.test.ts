import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PersonalitySheet, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import {
  askingPrice, buildLeague, capForecast, leagueYearSteps, minimumSalary, needWeights, offerWorth, rosterFit, veteranContract,
  type LeaguePeople, type LeagueYearConfig,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { PLACEHOLDER_SHEET, readSheet } from "../src/players/sheet.js";

// ADR-102 step 2: every player carries a rolled sheet, but franchise reads it only with the personality
// switch on. Off (the default), every reader sees the placeholder each man carried before.

const MERCENARY: PersonalitySheet = { needs: { money: 2, winning: 0.2, playingTime: 0.9, loyalty: 0.1, contractStructure: 1.9, coachingStyle: 0.1 }, type: "fiery" };
const LOYAL: PersonalitySheet = { needs: { money: 0.3, winning: 1.8, loyalty: 2, coachingStyle: 1.9 }, type: "demanding" };

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const teams = buildLeague("world-1").teams;

function man(id: string, position: Position, ovr: number, age: number, cs: number, sheet: PersonalitySheet, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: sheet,
    ...(team ? { teamId: team } : {}),
  };
}
const placeholder = (p: PlayerState): PlayerState => ({ ...p, personality: { needs: {}, type: "quiet" } });

describe("the sheet franchise reads (ADR-102 step 2)", () => {
  const p = man("m", "WR", 70, 27, 5, MERCENARY);

  it("is the placeholder with the switch off or absent, and his own with it on", () => {
    expect(PLACEHOLDER_SHEET).toEqual({ needs: {}, type: "quiet" });
    expect(readSheet(p, undefined)).toEqual(PLACEHOLDER_SHEET);
    expect(readSheet(p, false)).toEqual(PLACEHOLDER_SHEET);
    expect(readSheet(p, true)).toBe(p.personality);
  });

  it("contract talks: off, his needs are the placeholder man's at his age; on, his own", () => {
    for (const age of [23, 27, 33]) {
      const m = man("m", "WR", 70, age, 5, MERCENARY);
      expect(needWeights(m)).toEqual(needWeights(placeholder(m)));
      expect(needWeights(m, false)).toEqual(needWeights(placeholder(m)));
      expect(needWeights(m, true).money).toBeGreaterThan(needWeights(placeholder(m)).money);
    }
    const terms = { apy: 9_000_000, guaranteed: 0.5, winShare: 0.7, starts: true, ownTeam: true };
    expect(offerWorth(p, terms, 10_000_000)).toBe(offerWorth(placeholder(p), terms, 10_000_000));
    expect(offerWorth(p, terms, 10_000_000, true)).not.toBe(offerWorth(placeholder(p), terms, 10_000_000));
    const ask = (q: PlayerState, on?: boolean) => askingPrice(q, 10_000_000, "VALUE", 0, 1_000_000, "seed", 2027, on);
    expect(ask(p)).toBe(ask(placeholder(p)));
    expect(ask(p, false)).toBe(ask(placeholder(p)));
    // His agent's optimism scales with the weight he puts on money; the draw is the same, so only the size moves.
    const loyal = man("m", "WR", 70, 27, 5, LOYAL);
    expect(Math.abs(ask(p, true) - 10_000_000)).toBeGreaterThan(Math.abs(ask(loyal, true) - 10_000_000));
  });

  it("roster fit: off, every man is quiet with no needs; on, his own type and how much he cares about style", () => {
    const team: Team = { ...teams[0]!, roster: [playerId("a"), playerId("b")], depthChart: { WR: [playerId("a"), playerId("b")] } };
    const players = new Map([["a", man("a", "WR", 70, 27, 5, MERCENARY, team.id)], ["b", man("b", "WR", 60, 25, 3, LOYAL, team.id)]]);
    const quiet = new Map([...players].map(([k, v]) => [k, placeholder(v)]));
    for (const type of ["demanding", "playersCoach", "cerebral", "fiery", "quiet"] as const) {
      expect(rosterFit(type, team, players)).toBe(rosterFit(type, team, quiet));
      expect(rosterFit(type, team, players, false)).toBe(rosterFit(type, team, quiet));
    }
    expect(["demanding", "playersCoach", "cerebral", "fiery", "quiet"].some((type) =>
      rosterFit(type as "quiet", team, players, true) !== rosterFit(type as "quiet", team, quiet))).toBe(true);
  });
});

// --- the market, event for event --------------------------------------------------------------------

const payFor = (ovr: number, cs: number, season: number) => Math.max(minimumSalary(season, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
function deal(p: PlayerState, team: TeamId, season: number, years: number, apy?: number, signedAt: CalendarStamp = SIGNED): PlayerContract {
  const cs = p.bio.creditedSeasons ?? 0;
  return veteranContract({
    player: p.bio.id, team, season, signedAt, apy: apy ?? payFor(rate(p), cs, season), years,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(season + i, cs + i, cap),
  });
}
const ranOut = (p: PlayerState, apy: number, last: number, team: TeamId = teams[9]!.id): PlayerContract => ({
  ...deal(p, team, last - 2, 3, apy, { season: last - 3, phase: "OFF_RESET_FA", week: 2, day: 1 }),
  ended: { at: { season: last, phase: "OFF_RESET_FA", week: 1, day: 1 }, reason: "EXPIRED" },
});
/** Teams of the 53's shape, 66 down by two a seat; each man's sheet by `sheetOf`. */
function world(rosters: Team[], freeAgents: PlayerState[], season: number, past: PlayerContract[], sheetOf: (i: number) => PersonalitySheet): LeaguePeople {
  let n = 0;
  const built = rosters.map((t) => {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      for (let i = 0; i < WANTED[pos]; i++) {
        const p = man(`${String(t.id)}-${pos}-${i}`, pos, (pos === "WR" ? 60 : 66) - 2 * i, 27, 5, sheetOf(n++), t.id);
        men.push(p);
        contracts.push(deal(p, t.id, season, 3));
      }
    }
    return { t, men, contracts };
  });
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: [...built.flatMap((b) => b.men), ...freeAgents],
    picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts: [...built.flatMap((b) => b.contracts), ...past], deadMoney: [],
  };
}
const stepsWith = (extra: Partial<LeagueYearConfig> = {}) => leagueYearSteps({ rate, cap, scouting: () => 100, ...extra });
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "sheets", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const run = (steps: ReturnType<typeof stepsWith>, id: string, people: LeaguePeople, day: CalendarStamp) => steps.find((s) => s.id === id)!.run(people, ctxAt(day));
const VALUE: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
/** Free-agency events with each man's sheet put back to the placeholder in the people they carry. */
const plain = (r: ReturnType<typeof run>) => JSON.stringify(r, (k, v) => (k === "personality" ? { needs: {}, type: "quiet" } : v));

describe("free agency with filled sheets (ADR-102 step 2, switch off)", () => {
  const sheets = [MERCENARY, LOYAL, { needs: { playingTime: 2, money: 1.6 }, type: "cerebral" } as PersonalitySheet];
  const fas = [
    man("fa-wr-1", "WR", 70, 27, 5, MERCENARY), man("fa-wr-2", "WR", 66, 30, 8, LOYAL), man("fa-cb-1", "CB", 68, 25, 4, sheets[2]!),
  ];
  const past = fas.map((p) => ranOut(p, 8_000_000, 2025));
  const filled = world([teams[1]!, teams[2]!], fas, 2026, past, (i) => sheets[i % 3]!);
  const blank = world([teams[1]!, teams[2]!], fas.map(placeholder), 2026, past, () => ({ needs: {}, type: "quiet" }));

  it("off (absent or false): the same market, event for event, as the same men with the placeholder sheet", () => {
    const want = plain(run(stepsWith(), "free-agency", blank, VALUE));
    expect(plain(run(stepsWith(), "free-agency", filled, VALUE))).toBe(want);
    expect(plain(run(stepsWith({ personality: false }), "free-agency", filled, VALUE))).toBe(want);
    const offers = (extra: Partial<LeagueYearConfig> = {}) => stepsWith({ marketPrices: "offers", ...extra });
    expect(plain(run(offers(), "free-agency", filled, VALUE))).toBe(plain(run(offers(), "free-agency", blank, VALUE)));
  });

  it("on: the men's own needs move the market (asks and how they weigh offers)", () => {
    const off = plain(run(stepsWith(), "free-agency", filled, VALUE));
    expect(plain(run(stepsWith({ personality: true }), "free-agency", filled, VALUE))).not.toBe(off);
    // The placeholder league reads the same either way: on reads only what the sheets hold.
    expect(plain(run(stepsWith({ personality: true }), "free-agency", blank, VALUE))).toBe(plain(run(stepsWith(), "free-agency", blank, VALUE)));
  });
});
