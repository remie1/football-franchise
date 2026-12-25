import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type SeasonState, type StaffState, type Team,
  type TeamId,
} from "@ff/contracts";
import {
  aheadView, boardError, buildLeague, campRate, campViews, capForecast, claimedDeal, gmEvaluation, headCoachEvaluation, knownMen, leagueYearSteps,
  marketError, minimumSalary, springSeasonOf, veteranContract,
  type CampRead, type LeaguePeople, type LeagueYearConfig,
} from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// Cut-down day's dead money (ADR-085, 2026-12-24). The own read: a team reads the men it had last season
// without its scouts' error, in its spring's calls and at camp. The extension read: camp
// extensions grade each man as cut-down day will, and extend only men who make the 53 by that grade. Both
// built switched off.

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const [t0, t1, t2] = buildLeague("world-1").teams as [Team, Team, Team];
const SEASON = 2028;
const SPRING = "walk/2027";
const DAY = "walk/2028";
const at = (season: number, phase: CalendarStamp["phase"], week = 1, day = 1): CalendarStamp => ({ season, phase, week, day });

function man(id: string, position: Position, ovr: number, draft: PlayerState["bio"]["draft"] = "UDFA", cs = 5, team?: TeamId, age = 22 + cs): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 220, draft, creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const deal = (p: PlayerState, team: TeamId, signedAt: CalendarStamp, kind: PlayerContract["kind"] = "VETERAN"): PlayerContract => ({
  ...veteranContract({
    player: p.bio.id, team, season: SEASON, signedAt, apy: 2_000_000, years: 3, bonusShare: 0, guaranteedYears: 0,
    minimum: (k) => minimumSalary(SEASON + k, 5 + k),
  }),
  kind,
});
const traded = (c: PlayerContract, when: CalendarStamp): PlayerContract => ({ ...c, ended: { at: when, reason: "TRADED" } });

describe("the men a team knows: the men it had last season (the own read)", () => {
  const oldHand = man("old-hand", "CB", 70);
  const lastCamp = man("last-camp", "CB", 66);
  const midSeason = man("mid-season", "CB", 64);
  const spring = man("spring", "CB", 68);
  const thisCamp = man("this-camp", "CB", 62);
  const claimed = man("claimed", "CB", 61);
  const before = man("traded-before", "CB", 65);
  const inSpring = man("traded-in-spring", "CB", 63);
  const chain = man("chain", "CB", 60);
  const longGone = man("long-gone", "CB", 67);
  const ranOut = man("ran-out", "CB", 69);
  const claimedOld: PlayerContract = { ...deal(claimed, t1.id, at(2025, "OFF_RESET_FA", 2)), ended: { at: at(SEASON, "PRESEASON", 3, 2), reason: "RELEASED" } };
  const beforeDeal = deal(before, t1.id, at(2025, "OFF_RESET_FA", 2));
  const springDeal = deal(inSpring, t1.id, at(2025, "OFF_RESET_FA", 2));
  const chainDeal = deal(chain, t1.id, at(2024, "OFF_RESET_FA", 2));
  const ended = (c: PlayerContract, when: CalendarStamp, reason: "EXPIRED" | "RELEASED"): PlayerContract => ({ ...c, ended: { at: when, reason } });
  const contracts: PlayerContract[] = [
    deal(oldHand, t0.id, at(2025, "OFF_RESET_FA", 2)),
    deal(lastCamp, t0.id, at(2027, "TRAINING_CAMP", 1, 3)),
    deal(midSeason, t0.id, at(2027, "REGULAR_SEASON", 10, 3), "MINIMUM"),
    deal(spring, t0.id, at(2027, "OFF_RESET_FA", 2)),
    deal(thisCamp, t0.id, at(SEASON, "TRAINING_CAMP", 1, 3)),
    claimedOld,
    claimedDeal(claimedOld, t0.id, at(SEASON, "PRESEASON", 3, 3))!,
    // Traded during last season: he came to t0 before this league year began.
    traded(beforeDeal, at(2027, "REGULAR_SEASON", 8, 2)), { ...beforeDeal, team: t0.id },
    // Traded at this spring's draft: new to t0.
    traded(springDeal, at(2027, "OFF_DRAFT", 2, 4)), { ...springDeal, team: t0.id },
    // t1 to t2 in the 2026 season, t2 to t0 this spring.
    traded(chainDeal, at(2026, "REGULAR_SEASON", 6, 2)), traded({ ...chainDeal, team: t2.id }, at(2027, "OFF_RESET_FA", 3)), { ...chainDeal, team: t0.id },
    // Back with t0 this spring: one gone since the spring before last season, one whose deal ran out at this new league year.
    ended(deal(longGone, t0.id, at(2023, "OFF_RESET_FA", 2)), at(2026, "OFF_RESET_FA", 1), "EXPIRED"), deal(longGone, t0.id, at(2027, "OFF_RESET_FA", 3)),
    ended(deal(ranOut, t0.id, at(2024, "OFF_RESET_FA", 2)), at(2027, "OFF_RESET_FA", 1), "EXPIRED"), deal(ranOut, t0.id, at(2027, "OFF_RESET_FA", 2)),
  ];
  const known = knownMen(contracts, SEASON - 1);
  const knows = (team: TeamId, p: PlayerState) => known.get(String(team))?.has(String(p.bio.id)) ?? false;

  it("a man signed before this league year's offseason, in a season's play or earlier, is known; one signed since is not", () => {
    for (const p of [oldHand, lastCamp, midSeason]) expect(knows(t0.id, p)).toBe(true);
    for (const p of [spring, thisCamp]) expect(knows(t0.id, p)).toBe(false);
  });

  it("a man it had last season is known when he comes back; one it last had before last season's camp is not", () => {
    expect(knows(t0.id, ranOut)).toBe(true);
    expect(knows(t0.id, longGone)).toBe(false);
  });

  it("a claimed man is new to the team that claimed him, and known to the one that held him", () => {
    expect(knows(t0.id, claimed)).toBe(false);
    expect(knows(t1.id, claimed)).toBe(true);
  });

  it("a traded deal keeps the day it was first signed, but the team that received it has had him only since the trade", () => {
    expect(knows(t0.id, before)).toBe(true);
    expect(knows(t0.id, inSpring)).toBe(false);
    expect(knows(t1.id, inSpring)).toBe(true);
    // Through two trades: t2 had him last season, t0 only since this spring, t1 not since the season before.
    expect(knows(t2.id, chain)).toBe(true);
    expect(knows(t0.id, chain)).toBe(false);
    expect(knows(t1.id, chain)).toBe(false);
  });

  it("gathers one team's men when asked, the same men", () => {
    const one = knownMen(contracts, SEASON - 1, t0.id);
    expect([...one.keys()]).toEqual([String(t0.id)]);
    expect([...one.get(String(t0.id))!].sort()).toEqual([...known.get(String(t0.id))!].sort());
  });

  it("the league year's spring: the day's season in the offseason, the season before from camp on", () => {
    expect(springSeasonOf(at(2027, "OFF_EVAL", 2), 2027)).toBe(2027);
    expect(springSeasonOf(at(2027, "OFF_DRAFT", 2), 2027)).toBe(2027);
    expect(springSeasonOf(at(SEASON, "TRAINING_CAMP"), SEASON)).toBe(2027);
    expect(springSeasonOf(at(SEASON, "REGULAR_SEASON", 9), SEASON)).toBe(2027);
  });
});

describe("the camp read with the own read", () => {
  const base: Rate = (p) => rate(p) + 1.5; // stands in for the view ahead
  const headCoach = { id: `hc-${String(t0.id)}`, teamId: t0.id, role: "HEAD_COACH", attributes: { talentEvaluation: 60 } } as unknown as StaffState;
  const oldHand = man("old-hand", "CB", 70, { year: SEASON - 5, round: 4, pick: 120 }, 5, t0.id);
  const spring = man("spring", "CB", 68, { year: SEASON - 6, round: 3, pick: 90 }, 6, t0.id);
  const udfa = man("udfa", "CB", 58, "UDFA", 0, t0.id);
  const pick = man("pick", "CB", 64, { year: SEASON, round: 2, pick: 40 }, 0, t0.id);
  const people = {
    staff: [headCoach],
    contracts: [
      deal(oldHand, t0.id, at(2025, "OFF_RESET_FA", 2)),
      deal(spring, t0.id, at(2027, "OFF_RESET_FA", 2)),
      deal(udfa, t0.id, at(2027, "OFF_ROOKIES_OTAS", 1), "MINIMUM"),
    ],
  };
  const skill = gmEvaluation(t0.id, people);

  it("sees a man on its books before this league year with no error; everyone new to it as before", () => {
    for (const tape of [false, true]) {
      const read: CampRead = { springSeed: SPRING, ownRead: true, ...(tape ? { tape } : {}) };
      const off: CampRead = { springSeed: SPRING, ...(tape ? { tape } : {}) };
      const on = campRate(t0.id, base, people, SEASON, read, 35, DAY);
      const was = campRate(t0.id, base, people, SEASON, off, 35, DAY);
      expect(on(oldHand)).toBe(base(oldHand));
      expect(was(oldHand)).toBe(base(oldHand) + marketError(t0.id, oldHand, skill, SPRING, SEASON - 1, tape));
      expect(was(oldHand)).not.toBe(on(oldHand));
      // A spring signing, an undrafted rookie and a pick: the same draws as without it.
      expect(on(spring)).toBe(was(spring));
      expect(on(spring)).toBe(base(spring) + marketError(t0.id, spring, skill, SPRING, SEASON, tape));
      expect(on(udfa)).toBe(was(udfa));
      expect(on(udfa)).toBe(base(udfa) + marketError(t0.id, udfa, skill, SPRING, SEASON - 1, tape));
      expect(on(pick)).toBe(was(pick));
      expect(on(pick)).toBe(base(pick) + boardError(t0.id, pick.bio.id, 35, SPRING, SEASON));
    }
  });

  it("another team does not know him", () => {
    const view = campRate(t1.id, base, people, SEASON, { springSeed: SPRING, ownRead: true }, 35, DAY);
    expect(view(oldHand)).toBe(base(oldHand) + marketError(t1.id, oldHand, gmEvaluation(t1.id, people), SPRING, SEASON - 1, false));
  });

  it("each team's views for a day read the same men as known", () => {
    const players = [oldHand, spring, udfa, pick];
    const league: LeaguePeople = {
      teams: [{ ...t0, roster: players.map((p) => p.bio.id) }, { ...t1, roster: [] }],
      players, picks: [], classes: [], freeAgents: [], ...people,
    };
    const ahead = aheadView(rate);
    ahead.setToday({ at: at(SEASON, "PRESEASON", 3, 2), people: league, rules: DEFAULT_LEAGUE_RULES });
    const read: CampRead = { springSeed: SPRING, ownRead: true };
    const views = campViews(read, ahead, league, SEASON, headCoachEvaluation, DAY);
    for (const p of players) {
      expect(views(t0.id)(p)).toBe(campRate(t0.id, ahead.forTeam(t0.id), league, SEASON, read, headCoachEvaluation(t0.id, league), DAY)(p));
    }
    expect(views(t0.id)(oldHand)).toBe(ahead.forTeam(t0.id)(oldHand));
  });
});

// The league year's calls, on teams of the 53's shape (the re-signing calendar's world).
const cap = capForecast("cap-seed");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const T = buildLeague("world-1").teams;
const payFor = (ovr: number, cs: number, season: number) => Math.max(minimumSalary(season, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
interface Seat { position: Position; ovr: number; id?: string; age?: number; cs?: number; years?: number; apy?: number }
function team(t: Team, change: Partial<Record<Position, Seat[]>>, season: number): { men: PlayerState[]; contracts: PlayerContract[] } {
  const men: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) {
    const seats: Seat[] = change[pos] ?? Array.from({ length: WANTED[pos] }, (_, i) => ({ position: pos, ovr: 66 - 2 * i }));
    seats.forEach((s, i) => {
      const cs = s.cs ?? 5;
      const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, "UDFA", cs, t.id, s.age ?? 27);
      men.push(p);
      contracts.push(veteranContract({
        player: p.bio.id, team: t.id, season, signedAt: { ...SIGNED, season: season - 1 }, apy: s.apy ?? payFor(s.ovr, cs, season), years: s.years ?? 3,
        bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(season + k, cs + k, cap),
      }));
    });
  }
  return { men, contracts };
}
function world(change: Partial<Record<Position, Seat[]>>, season: number): LeaguePeople {
  const built = [T[0]!, T[1]!, T[2]!].map((t, i) => ({ t, ...team(t, i === 0 ? change : {}, season) }));
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: built.flatMap((b) => b.men), picks: [], classes: [], freeAgents: [], contracts: built.flatMap((b) => b.contracts), deadMoney: [],
  };
}
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "vfm", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const CAMP: CalendarStamp = { season: 2026, ...LEAGUE_YEAR_DAYS.campExtensions };
const OPENS: CalendarStamp = { season: 2026, ...LEAGUE_YEAR_DAYS.reSignOpens };
const DEADLINE: CalendarStamp = { season: 2026, ...LEAGUE_YEAR_DAYS.reSign };
const stepRun = (config: Partial<LeagueYearConfig>, id: string, people: LeaguePeople, day: CalendarStamp) =>
  leagueYearSteps({ rate, cap, ...config }).find((s) => s.id === id)!.run(people, ctxAt(day));
const extendedIn = (r: ReturnType<typeof stepRun>) => (r?.events ?? [])
  .filter((e): e is Extract<FranchiseEvent, { type: "CONTRACT_SIGNED" }> => e.type === "CONTRACT_SIGNED" && e.payload.kind === "EXTENSION")
  .map((e) => String(e.payload.player)).sort();
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

describe("the league year's calls with the own read", () => {
  // Receivers in the last year of their deals, of every grade; the rest of the team on longer deals.
  const camp = world({
    WR: [
      { position: "WR", ovr: 80, age: 25, cs: 4, years: 2, id: "wr-80" }, { position: "WR", ovr: 76, age: 26, cs: 4, years: 2, id: "wr-76" },
      { position: "WR", ovr: 72, age: 25, cs: 4, years: 2, id: "wr-72" }, { position: "WR", ovr: 70, age: 26, cs: 4, years: 2, id: "wr-70" },
      { position: "WR", ovr: 68, age: 25, cs: 4, years: 2, id: "wr-68" }, { position: "WR", ovr: 64, age: 26, cs: 4, years: 3 },
    ],
  }, 2025);
  // Receivers whose deals end with the season just played, for re-signing day.
  const winter = world({
    WR: [
      { position: "WR", ovr: 78, age: 26, cs: 5, years: 1, id: "fa-78" }, { position: "WR", ovr: 72, age: 27, cs: 6, years: 1, id: "fa-72" },
      { position: "WR", ovr: 66, age: 26, cs: 4, years: 3 }, { position: "WR", ovr: 64, age: 26, cs: 4, years: 3 },
      { position: "WR", ovr: 62, age: 26, cs: 4, years: 3 }, { position: "WR", ovr: 60, age: 26, cs: 4, years: 3 },
    ],
  }, 2026);

  it("without it, its scouts' skill changes its calls", () => {
    expect(same(stepRun({ scouting: () => 0 }, "camp-extensions", camp, CAMP), stepRun({ scouting: () => 100 }, "camp-extensions", camp, CAMP))).toBe(false);
  });

  it("camp extensions: every man on its books before this league year graded without error, so its scouts' skill no longer matters", () => {
    const at0 = stepRun({ ownRead: true, scouting: () => 0 }, "camp-extensions", camp, CAMP);
    const at100 = stepRun({ ownRead: true, scouting: () => 100 }, "camp-extensions", camp, CAMP);
    expect(extendedIn(at0).length).toBeGreaterThan(0);
    expect(same(at0, at100)).toBe(true);
  });

  it("re-signing day, from the day it opens to the deadline: the same for its own free agents", () => {
    for (const day of [OPENS, DEADLINE]) {
      expect(same(stepRun({ ownRead: true, scouting: () => 0 }, "re-sign", winter, day), stepRun({ ownRead: true, scouting: () => 100 }, "re-sign", winter, day))).toBe(true);
    }
  });

  it("switched off, absent or false, the calls are today's", () => {
    for (const [id, people, day] of [["camp-extensions", camp, CAMP], ["re-sign", winter, OPENS], ["re-sign", winter, DEADLINE]] as const) {
      const today = stepRun({ scouting: () => 40 }, id, people, day);
      expect(same(stepRun({ scouting: () => 40, ownRead: false, extensionRead: false }, id, people, day), today)).toBe(true);
    }
  });
});

describe("the extension read: camp extensions graded as cut-down day will grade, for men who make the 53", () => {
  // Six receivers on longer, cheap deals (so the team has room), each a little better than a seventh in
  // the last year of his deal: the 53 keeps six receivers, so he is not one of them by cut-down day's
  // grade. Whether he takes an extension offered him turns on his agent's ask, drawn by his name, so the
  // test tries a few names.
  const crowded = (name: string) => world({
    WR: [
      ...[80, 80, 79, 79, 79, 79].map((ovr, i): Seat => ({ position: "WR", ovr, age: 25, cs: 4, years: 3, apy: 1_200_000, id: `wr-${i}` })),
      { position: "WR", ovr: 78, age: 25, cs: 4, years: 2, id: name },
    ],
  }, 2025);
  const NAMES = ["seventh-a", "seventh-b", "seventh-c", "seventh-d", "seventh-e", "seventh-f", "seventh-g", "seventh-h"];

  it("a man who would not make the 53 is never extended; without the read, he may be", () => {
    let extendedOff = 0;
    let extendedWithRoom = 0;
    for (const name of NAMES) {
      const people = crowded(name);
      if (extendedIn(stepRun({ scouting: () => 100 }, "camp-extensions", people, CAMP)).includes(name)) extendedOff++;
      expect(extendedIn(stepRun({ scouting: () => 100, extensionRead: true }, "camp-extensions", people, CAMP))).not.toContain(name);
      // One receiver fewer ahead of him and he makes the 53: the read extends him as before.
      const room = { ...people, teams: people.teams.map((t, i) => (i === 0 ? { ...t, roster: t.roster.filter((id) => String(id) !== "wr-0") } : t)) };
      if (extendedIn(stepRun({ scouting: () => 100, extensionRead: true }, "camp-extensions", room, CAMP)).includes(name)) extendedWithRoom++;
    }
    expect(extendedOff).toBeGreaterThan(0);
    expect(extendedWithRoom).toBeGreaterThan(0);
  });

  it("with the camp read, each man is graded through it: a man is extended only if he makes the 53 by it", () => {
    let extended = 0;
    let read53 = 0;
    for (const name of NAMES) {
      for (const springSeed of ["walk/2025", "walk-b/2025"]) {
        const people = crowded(name);
        const read: CampRead = { springSeed };
        const ahead = aheadView(rate);
        ahead.setToday({ at: CAMP, people, rules: DEFAULT_LEAGUE_RULES });
        const view = campViews(read, ahead, people, 2026, headCoachEvaluation, "vfm")(T[0]!.id);
        const him = people.players.find((p) => String(p.bio.id) === name)!;
        const makes = people.players.filter((p) => p.bio.position === "WR" && view(p) > view(him)).length < WANTED.WR;
        if (makes) read53++;
        const on = extendedIn(stepRun({ scouting: () => 100, extensionRead: true, campRead: read, ahead }, "camp-extensions", people, CAMP)).includes(name);
        if (on) extended++;
        if (!makes) expect(on).toBe(false);
      }
    }
    // The camp read's error puts him on the 53 for some names and seeds, and some of those take the offer.
    expect(read53).toBeGreaterThan(0);
    expect(extended).toBeGreaterThan(0);
  });
});
