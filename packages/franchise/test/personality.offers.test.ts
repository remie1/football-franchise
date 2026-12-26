/**
 * ADR-105 §8 (build step 6): what each team is to a man who weighs its offer, with `personality: { signings: true }`:
 *  1. an offer's worth: with nothing said of the team, today's number to the byte; each score by his own weight on that
 *     need, inside the same 25% reach, his weight on money and his ask as they were;
 *  2. his past off the contracts book: the teams he was with in each finished season, and how he last left one;
 *  3. each score alone, with the real counts' proportions between the ones that are counted;
 *  4. the reader: the needs a team meets are read against the league's mean, his history is his own;
 *  5. in free agency, a team that is more to him wins between equal offers, and calls sooner a man it has ties to;
 *  6. in the season's walk: off (absent, or false), today's walk, event for event; it needs the league year.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId, staffId,
  type CalendarStamp, type ContractEndReason, type FranchiseEvent, type PersonalitySheet, type PersonalityType, type PlayerContract, type PlayerState,
  type Position, type SeasonState, type StaffJob, type StaffState, type Team, type TeamDirection, type TeamId, type TeamStance,
} from "@ff/contracts";
import {
  NON_MONEY_REACH, SIGNING, TEAM_NEEDS, WEEKLY_MOOD, buildLeague, capForecast, coStarScore, competitionScore, emptyPersonalityMemory, lastExits,
  leagueYearSteps, minimumSalary, needWeights, offerReader, offerWorth, orgCompetenceScore, pastSeasons, reunionScore, sharedPast, runSeason, spitePull, stageWeight,
  veteranContract,
  type LeaguePeople, type LeagueYearConfig, type OfferReader, type OfferTerms, type TeamNeed, type TeamScores,
} from "../src/index.js";
import { STARTERS, WANTED, type Rate } from "../src/draft/board.js";
import { emptyMemory } from "../src/players/types.js";
import { walk, walkPeople } from "./stanceWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const SEASON = 2026;
const cap = capForecast("offers-cap");
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const at = (phase: CalendarStamp["phase"], week: number, day: number, season = SEASON): CalendarStamp => ({ season, phase, week, day });
/** The spring after 2026: deals signed now are for 2027, and 2026 is the last finished season. */
const SPRING = at("OFF_RESET_FA", 2, 1);
const [TA, TB, TC, TD] = buildLeague("offers-world").teams as [Team, Team, Team, Team];
const A = String(TA.id), B = String(TB.id), C = String(TC.id), D = String(TD.id);
/** Two divisions: A and B, C and D. */
const divisions = new Map([[A, "east"], [B, "east"], [C, "west"], [D, "west"]]);

interface Man {
  id: string; team?: Team; position?: Position; ovr?: number; age?: number; cs?: number; sheet?: Partial<PersonalitySheet>; identity?: number;
}
function man(m: Man): PlayerState {
  return {
    bio: { id: playerId(m.id), displayName: m.id, position: m.position ?? "WR", age: m.age ?? 27, heightIn: 74, weightLb: 200, draft: "UDFA", creditedSeasons: m.cs ?? 5 },
    attributes: { kind: "true", values: { ovr: m.ovr ?? 60, footballIdentity: m.identity ?? 50 }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", ...m.sheet },
    ...(m.team ? { teamId: m.team.id } : {}),
  };
}

interface Deal { id: string; team: Team; from: number; years?: number; signed?: CalendarStamp; ended?: { at: CalendarStamp; reason: ContractEndReason }; kind?: PlayerContract["kind"]; apy?: number }
/** A deal from season `from` on, signed the spring before it unless told. */
function deal(d: Deal): PlayerContract {
  const c = veteranContract({
    player: playerId(d.id), team: d.team.id, season: d.from, signedAt: d.signed ?? at("OFF_RESET_FA", 2, 1, d.from - 1), apy: d.apy ?? 3_000_000,
    years: d.years ?? 1, bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(d.from + k, 4 + k, cap),
  });
  return { ...c, ...(d.kind ? { kind: d.kind } : {}), ...(d.ended ? { ended: d.ended } : {}) };
}
/** His seasons, as `[team, season]` pairs in order. */
const seasonsOf = (contracts: readonly PlayerContract[], id: string, before = SEASON + 1) => [...(pastSeasons(contracts, before).of.get(id) ?? [])].sort();

const job = (team: Team, role: StaffJob["role"], firstSeason: number, lastSeason?: number, records: readonly (readonly [number, number, number])[] = []): StaffJob => ({
  level: "NFL", role, team: team.id, employer: String(team.id), firstSeason, ...(lastSeason === undefined ? {} : { lastSeason }),
  seasons: records.map(([season, wins, losses]) => ({ season, record: { wins, losses, ties: 0 } })),
} as StaffJob);
function coach(id: string, team: Team, role: "HEAD_COACH" | "OC" | "DC" | "GM", career: readonly StaffJob[], type: PersonalityType = "quiet"): StaffState {
  return { id: staffId(id), displayName: id, role, age: 50, attributes: {}, lineage: [], personalityType: type, teamId: team.id, career: [...career] } as StaffState;
}

// ─── 1. An offer's worth ──────────────────────────────────────────────────────────────────────────

describe("an offer's worth with the team's side (§8)", () => {
  const ASK = 10_000_000;
  const terms: OfferTerms = { apy: ASK, guaranteed: 0.3, winShare: 0.5, starts: true, ownTeam: false };
  const p = man({ id: "p" });
  const worth = (more: TeamScores | undefined, who = p, on = true) => offerWorth(who, { ...terms, ...(more ? { more } : {}) }, ASK, on);

  it("is today's number to the byte with nothing said of the team, or nothing either way", () => {
    for (const age of [23, 27, 33]) for (const on of [true, false]) {
      const who = man({ id: "q", age, sheet: { needs: { money: 1.7, reunion: 1.9, spite: 1.4 } } });
      expect(worth({}, who, on)).toBe(worth(undefined, who, on));
      expect(worth(Object.fromEntries(TEAM_NEEDS.map((k) => [k, 0])), who, on)).toBe(worth(undefined, who, on));
    }
  });

  it("each need lifts it when met and lowers it when not, a need of weight 1 by about 5% of the offer", () => {
    for (const k of TEAM_NEEDS) {
      const up = worth({ [k]: 1 }) / worth(undefined) - 1;
      expect(up, k).toBeGreaterThan(0.03);
      expect(up, k).toBeLessThan(0.07);
      expect(worth({ [k]: -1 }), k).toBeLessThan(worth(undefined));
    }
  });

  it("by his own weight on it: twice for a man who wants it twice as much, nothing for one who does not care", () => {
    const wants = (k: TeamNeed, w: number) => man({ id: "w", sheet: { needs: { [k]: w } } });
    for (const k of TEAM_NEEDS) {
      const lift = (w: number) => worth({ [k]: 0.5 }, wants(k, w)) - worth(undefined, wants(k, w));
      expect(lift(2) / lift(1), k).toBeCloseTo(2, 9);
      expect(lift(0), k).toBe(0);
    }
    // And by his career stage's weight on it, as his weekly mood weighs it: an old man's window counts for more.
    const at27 = worth({ championshipWindow: 0.5 }) - worth(undefined);
    const old = man({ id: "old", age: 34 });
    expect(stageWeight("championshipWindow", 34)).toBeGreaterThan(stageWeight("championshipWindow", 27));
    expect(worth({ championshipWindow: 0.5 }, old) - worth(undefined, old)).toBeGreaterThan(at27);
  });

  it("never moves an offer past the same 25% reach, his weights on the five needs untouched; a mercenary barely notices", () => {
    const all = (score: number) => Object.fromEntries(TEAM_NEEDS.map((k) => [k, score])) as TeamScores;
    const w = needWeights(p, true);
    const reach = NON_MONEY_REACH * (1 - w.money);
    expect(worth(all(1))).toBeCloseTo(1 + reach, 12);
    expect(worth(all(-1))).toBeCloseTo(1 - reach, 12);
    const mercenary = man({ id: "m", sheet: { needs: { money: 2, winning: 0.1, playingTime: 0.1, loyalty: 0.1, contractStructure: 0.1 } } });
    expect(Math.abs(worth(all(1), mercenary) - worth(all(-1), mercenary))).toBeLessThan((2 * reach) / 2);
    // Money still counts in full: a tenth more is a tenth more.
    const more = { reunion: 1 };
    expect(offerWorth(p, { ...terms, more, apy: 1.1 * ASK }, ASK, true)).toBeCloseTo(1.1 * offerWorth(p, { ...terms, more }, ASK, true), 12);
  });
});

// ─── 2. His past ──────────────────────────────────────────────────────────────────────────────────

describe("his past, off the contracts book", () => {
  it("every season from the one his deal began to the one it ended, never one not finished", () => {
    const three = deal({ id: "x", team: TA, from: 2024, years: 4 });
    expect(seasonsOf([three], "x")).toEqual([`${A}|2024`, `${A}|2025`, `${A}|2026`]);
    expect(seasonsOf([three], "x", 2026)).toEqual([`${A}|2024`, `${A}|2025`]);
    // The men of a team-season, both ways round.
    const read = pastSeasons([three, deal({ id: "y", team: TA, from: 2025 })], SEASON + 1);
    expect([...read.men.get(`${A}|2025`)!].sort()).toEqual(["x", "y"]);
    expect([...read.men.get(`${A}|2024`)!]).toEqual(["x"]);
  });

  it("a deal signed in the season counts it; one ended by camp does not count that season, one ended in the season does", () => {
    expect(seasonsOf([deal({ id: "x", team: TA, from: 2025, signed: at("REGULAR_SEASON", 5, 3, 2025) })], "x")).toEqual([`${A}|2025`]);
    const cut = (when: CalendarStamp) => seasonsOf([deal({ id: "x", team: TA, from: 2024, years: 3, ended: { at: when, reason: "RELEASED" } })], "x");
    expect(cut(at("TRAINING_CAMP", 2, 1, 2025))).toEqual([`${A}|2024`]);
    expect(cut(at("PRESEASON", 3, 2, 2025))).toEqual([`${A}|2024`]);
    expect(cut(at("REGULAR_SEASON", 3, 2, 2025))).toEqual([`${A}|2024`, `${A}|2025`]);
    expect(cut(at("OFF_SUMMER", 1, 1, 2025))).toEqual([`${A}|2024`, `${A}|2025`]);
    // Signed in the spring and cut before the season: never there.
    expect(cut(at("OFF_SUMMER", 1, 1, 2023))).toEqual([]);
  });

  it("a man traded in the season was with both teams that year, from the day of the trade with the second", () => {
    const traded = at("REGULAR_SEASON", 8, 2, 2025);
    const old = deal({ id: "x", team: TA, from: 2024, years: 3, ended: { at: traded, reason: "TRADED" } });
    const here = { ...deal({ id: "x", team: TB, from: 2024, years: 3 }), signedAt: old.signedAt };
    expect(seasonsOf([old, here], "x")).toEqual([`${A}|2024`, `${A}|2025`, `${B}|2025`, `${B}|2026`]);
  });

  it("a void year is no season of his, and a practice squad is", () => {
    const voided = deal({ id: "x", team: TA, from: 2024, years: 1 });
    const longer = { ...voided, years: [...voided.years, { ...voided.years[0]!, season: 2025, voidYear: true }] };
    expect(seasonsOf([longer], "x")).toEqual([`${A}|2024`]);
    expect(seasonsOf([deal({ id: "x", team: TA, from: 2024, kind: "PRACTICE_SQUAD" })], "x")).toEqual([`${A}|2024`]);
  });

  it("how he last left a team, by the calendar: let go when released or traded, not when his deal ran out", () => {
    const left = (team: Team, when: CalendarStamp, reason: ContractEndReason, kind?: PlayerContract["kind"]) =>
      deal({ id: "x", team, from: 2024, years: 3, ended: { at: when, reason }, ...(kind ? { kind } : {}) });
    const last = (...deals: PlayerContract[]) => lastExits(deals).get("x");
    expect(last(left(TA, at("OFF_RESET_FA", 1, 3), "EXPIRED"))).toMatchObject({ team: A, letGo: false });
    expect(last(left(TA, at("OFF_RESET_FA", 1, 3), "RELEASED"))).toMatchObject({ team: A, letGo: true });
    expect(last(left(TA, at("REGULAR_SEASON", 8, 2), "TRADED"))).toMatchObject({ team: A, letGo: true });
    // The later day, whatever order the book is in: the draft comes after the new league year.
    const [reset, draft] = [left(TA, at("OFF_RESET_FA", 1, 3), "RELEASED"), left(TB, at("OFF_DRAFT", 1, 3), "EXPIRED")];
    expect(last(reset, draft)).toMatchObject({ team: B, letGo: false });
    expect(last(draft, reset)).toMatchObject({ team: B, letGo: false });
    // A practice squad's end, a retirement and a live deal are no exits.
    expect(last(left(TA, at("REGULAR_SEASON", 9, 2), "RELEASED", "PRACTICE_SQUAD"))).toBeUndefined();
    expect(last(left(TA, at("OFF_EVAL", 1, 3), "RETIRED"))).toBeUndefined();
    expect(last(deal({ id: "x", team: TA, from: 2026 }))).toBeUndefined();
  });
});

// ─── 3. Each score alone ──────────────────────────────────────────────────────────────────────────

describe("the scores (§8)", () => {
  it("co-stars: more of the best men than the league's mean pull him, and push a man who wants to be the centerpiece", () => {
    const star = man({ id: "s", sheet: { needs: { production: 1.8, coStars: 0.4 } } });
    expect(coStarScore(4, 2, man({ id: "p" }))).toBeCloseTo(2 * SIGNING.coStars.each, 12);
    expect(coStarScore(0, 2, man({ id: "p" }))).toBeCloseTo(-2 * SIGNING.coStars.each, 12);
    expect(coStarScore(4, 2, star)).toBeCloseTo(-2 * SIGNING.coStars.each, 12);
    // One who wants both plays with stars gladly.
    expect(coStarScore(4, 2, man({ id: "b", sheet: { needs: { production: 1.8, coStars: 1.8 } } }))).toBeGreaterThan(0);
    expect(coStarScore(40, 2, man({ id: "p" }))).toBe(1);
  });

  it("how it is run: by its record, less each change of head coach or GM", () => {
    expect(orgCompetenceScore(0.5, 0)).toBe(0);
    expect(orgCompetenceScore(0.7, 0)).toBeGreaterThan(orgCompetenceScore(0.7, 1));
    expect(orgCompetenceScore(0.7, 1)).toBeCloseTo(0.2 * SIGNING.orgCompetence.record - SIGNING.orgCompetence.change, 12);
    expect(orgCompetenceScore(0.3, 0)).toBeLessThan(0);
  });

  it("competition: most men want the clear path; a competitor wants the job he would have to win; nobody one far above him", () => {
    const { points } = SIGNING.competition;
    expect(competitionScore(undefined, 50)).toBe(1);
    expect(competitionScore(points, 50)).toBe(1);
    expect(competitionScore(0, 50)).toBe(0);
    expect(competitionScore(-points, 50)).toBe(-1);
    expect(competitionScore(0, 100)).toBe(1);
    expect(competitionScore(points, 100)).toBe(0);
    expect(competitionScore(undefined, 100)).toBe(0);
    expect(competitionScore(-points, 100)).toBe(-1);
    // Between the two, some of each.
    expect(competitionScore(0, 75)).toBeCloseTo(0.5, 12);
    expect(competitionScore(points, 20)).toBe(1);
  });

  it("reunion and spite in the real counts' order: an old head coach who has moved (×2.9), one still at the old club (×1.7), a rival of the team that cut him (×1.4), a rival of the one he left (×1.16), a doubling of old teammates (×1.13) a like step", () => {
    const { reunion, spite } = SIGNING;
    const order = [reunion.headCoach, reunion.oldClub * reunion.headCoach, spite.rival, spite.ranOut, 0];
    expect([...order].sort((a, b) => b - a)).toEqual(order);
    expect(new Set(order).size).toBe(order.length);
    // The count's own proportions where they hold: half a pull at the old club, and a ninth of one a doubling.
    const real = (times: number) => Math.log(times) / Math.log(2.92);
    expect(reunion.oldClub).toBeCloseTo(real(1.67), 1);
    expect(reunion.perDoubling / reunion.headCoach).toBeCloseTo(real(1.13), 2);
    expect(reunionScore(undefined, undefined, 0)).toBe(0);
    expect(reunionScore("ELSEWHERE", "ELSEWHERE", 0)).toBe(reunionScore("ELSEWHERE", undefined, 0));
    expect(reunionScore(undefined, "ELSEWHERE", 0)).toBeLessThan(reunionScore("ELSEWHERE", undefined, 0));
    expect(reunionScore("HERE", undefined, 0)).toBe(reunion.oldClub * reunion.headCoach);
    // The more of the two, where the head coach was here with him and the coordinator somewhere else.
    expect(reunionScore("HERE", "ELSEWHERE", 0)).toBe(Math.max(reunion.oldClub * reunion.headCoach, reunion.coordinator));
    expect(reunionScore(undefined, undefined, 3)).toBeCloseTo(2 * reunion.perDoubling, 12);
    expect(reunionScore("ELSEWHERE", "HERE", 30)).toBe(1);
    // What they share adds up past 1, for the team's half of it.
    expect(sharedPast("ELSEWHERE", "HERE", 30)).toBeCloseTo(1 + reunion.perDoubling * Math.log2(31), 12);
    expect(sharedPast(undefined, "ELSEWHERE", 1)).toBe(reunionScore(undefined, "ELSEWHERE", 1));
  });

  it("spite: the team that let him go pushes him away and its division rivals pull him, less when his deal only ran out", () => {
    const cut = { team: A, letGo: true }, ran = { team: A, letGo: false };
    expect(spitePull(A, cut, divisions)).toBe(SIGNING.spite.letGo);
    expect(spitePull(A, ran, divisions)).toBe(0);
    expect(spitePull(B, cut, divisions)).toBe(SIGNING.spite.rival);
    expect(spitePull(B, ran, divisions)).toBe(SIGNING.spite.ranOut);
    expect(spitePull(C, cut, divisions)).toBe(0);
    expect(spitePull(B, undefined, divisions)).toBe(0);
    expect(SIGNING.spite.letGo).toBeLessThan(0);
  });
});

// ─── 4. The reader ────────────────────────────────────────────────────────────────────────────────

describe("the day's reader", () => {
  interface World {
    men: readonly PlayerState[]; contracts?: readonly PlayerContract[]; staff?: readonly StaffState[]; day?: CalendarStamp;
    direction?: Readonly<Record<string, TeamDirection>>; stance?: Readonly<Record<string, TeamStance>>; rooms?: Readonly<Record<string, number>>;
  }
  const people = (w: World) => ({
    teams: [TA, TB, TC, TD].map((t): Team => {
      const { direction: _d, stance: _s, ...rest } = t;
      const id = String(t.id);
      return {
        ...rest, roster: w.men.filter((p) => p.teamId === t.id).map((p) => p.bio.id), depthChart: {},
        ...(w.direction?.[id] ? { direction: w.direction[id]! } : {}), ...(w.stance?.[id] ? { stance: w.stance[id]! } : {}),
      };
    }),
    players: [...w.men], contracts: [...(w.contracts ?? [])], staff: [...(w.staff ?? [])],
    playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), rooms: Object.fromEntries(Object.entries(w.rooms ?? {}).map(([k, room]) => [k, { room }])) } },
  }) as unknown as LeaguePeople;
  const reader = (w: World): OfferReader => {
    const r = offerReader({ divisions }, rate);
    r.setToday({ at: w.day ?? SPRING, people: people(w) });
    return r;
  };
  const read = (w: World, p: PlayerState, need: TeamNeed, own = false): Record<string, number> => {
    const r = reader(w);
    return Object.fromEntries([TA, TB, TC, TD].map((t) => [String(t.id), r.scores(t.id, p, own)[need]!]));
  };
  const sum = (xs: Record<string, number>) => Object.values(xs).reduce((a, b) => a + b, 0);
  const me = man({ id: "me" });
  /** Sixteen receivers of one rating a team, so nobody stands out. */
  const depth = [TA, TB, TC, TD].flatMap((t) => Array.from({ length: 4 }, (_, i) => man({ id: `${String(t.id)}-${i}`, team: t, ovr: 55 - i })));

  it("says nothing before a day is set, or of a team it does not know", () => {
    expect(offerReader({ divisions }, rate).scores(TA.id, me, false)).toEqual({});
    expect(reader({ men: depth }).scores("nobody" as TeamId, me, false)).toEqual({});
  });

  it("a reunion: the head coach or his side's coordinator he has played under, now there; only for the seasons they shared, and not at his own team's table", () => {
    const contracts = [deal({ id: "me", team: TC, from: 2024, years: 2, ended: { at: at("OFF_RESET_FA", 1, 3, 2025), reason: "EXPIRED" } })];
    const headThere = (first: number, last: number) => coach("HC-A", TA, "HEAD_COACH", [job(TC, "HEAD_COACH", first, last), job(TA, "HEAD_COACH", 2026)]);
    const over = (staff: StaffState[]) => read({ men: depth, contracts, staff }, me, "reunion");
    expect(over([headThere(2023, 2025)])).toEqual({ [A]: 1, [B]: 0, [C]: 0, [D]: 0 });
    // He left before the man came, or came after he left.
    expect(over([headThere(2021, 2023)])[A]).toBe(0);
    // His side's coordinator there: half as much; the other side's coordinator, or a coordinator of his side who was the other side's then, nothing.
    expect(over([coach("OC-A", TA, "OC", [job(TC, "OC", 2023, 2025), job(TA, "OC", 2026)])])[A]).toBe(SIGNING.reunion.coordinator);
    expect(over([coach("DC-A", TA, "DC", [job(TC, "DC", 2023, 2025), job(TA, "DC", 2026)])])[A]).toBe(0);
    // A head coach who was his side's coordinator then has coached him too.
    expect(over([coach("HC-A", TA, "HEAD_COACH", [job(TC, "OC", 2023, 2025), job(TA, "HEAD_COACH", 2026)])])[A]).toBe(1);
    // Still at the club that had them both, which has let him go since: half of it, though the coach had him elsewhere too.
    const still = (first: number) => coach("HC-C", TC, "HEAD_COACH", [job(TA, "HEAD_COACH", 2020, first - 1), job(TC, "HEAD_COACH", first)]);
    const past = [...contracts, deal({ id: "me", team: TA, from: 2023, years: 1, ended: { at: at("OFF_RESET_FA", 1, 3, 2023), reason: "EXPIRED" } })];
    expect(read({ men: depth, contracts: past, staff: [still(2024)] }, me, "reunion")).toEqual({ [A]: 0, [B]: 0, [C]: SIGNING.reunion.oldClub, [D]: 0 });
    // He came to the club after the man had left it, and had him elsewhere before: all of it.
    expect(read({ men: depth, contracts: past, staff: [coach("HC-A", TA, "HEAD_COACH", [job(TC, "HEAD_COACH", 2023, 2025), job(TA, "HEAD_COACH", 2026)])] }, me, "reunion")[A]).toBe(1);
    // His own team, or the one his deal just ran out with, offers him no reunion.
    expect(read({ men: depth, contracts, staff: [headThere(2023, 2025)] }, me, "reunion", true)[A]).toBe(0);
  });

  it("old teammates on its roster, a doubling at a time; not men he only overlapped on the books", () => {
    const mates = depth.filter((p) => p.teamId === TB.id).slice(0, 3);
    const contracts = [
      deal({ id: "me", team: TC, from: 2025, ended: { at: at("OFF_RESET_FA", 1, 3, 2025), reason: "EXPIRED" } }),
      ...mates.map((p) => deal({ id: String(p.bio.id), team: TC, from: 2025, ended: { at: at("OFF_RESET_FA", 1, 3, 2025), reason: "EXPIRED" } })),
      // At C the year before he came.
      deal({ id: String(depth[0]!.bio.id), team: TC, from: 2024 }),
    ];
    const got = read({ men: depth, contracts }, me, "reunion");
    expect(got[B]).toBeCloseTo(2 * SIGNING.reunion.perDoubling, 12);
    expect(got[A]).toBe(0);
  });

  it("the team's half: a man its head coach has had counts as helping it most, old teammates and a rival's castoff less, each tie on top of the others, his last team's too; a stranger no more than he does", () => {
    const mates = depth.filter((p) => p.teamId === TB.id).slice(0, 3);
    const contracts = (reason: ContractEndReason) => ["me", ...mates.map((p) => String(p.bio.id))].map((id) => deal({ id, team: TC, from: 2025, ended: { at: at("OFF_RESET_FA", 1, 3, 2025), reason } }));
    const headAt = (team: Team) => [coach("HC-A", team, "HEAD_COACH", [job(TC, "HEAD_COACH", 2025, 2025), job(team, "HEAD_COACH", 2026)])];
    const knows = (reason: ContractEndReason, staff: StaffState[]) => {
      const r = reader({ men: depth, contracts: contracts(reason), staff });
      return [TA, TB, TC, TD].map((t) => r.knownHelp(t.id, me));
    };
    const more = (...ties: number[]) => 1 + SIGNING.calls * ties.reduce((a, b) => a + b, 0);
    const { reunion, spite } = SIGNING;
    const three = 2 * reunion.perDoubling;
    knows("EXPIRED", headAt(TA)).forEach((x, i) => expect(x).toBeCloseTo([more(reunion.headCoach), more(three), 1, more(spite.ranOut)][i]!, 12));
    expect(knows("RELEASED", headAt(TA))[3]).toBeCloseTo(more(spite.rival), 12);
    // His old coach at B, beside his old teammates there: the two add up, though his own score for it stops at 1.
    expect(knows("EXPIRED", headAt(TB))[1]).toBeCloseTo(more(reunion.headCoach, three), 12);
    // The team he has just left, its coach still there, knows him as an old club does; less when it let him go, and never less than a stranger.
    const stayed = [coach("HC-C", TC, "HEAD_COACH", [job(TC, "HEAD_COACH", 2024)])];
    const stillThere = reunion.oldClub * reunion.headCoach;
    expect(knows("EXPIRED", stayed)[2]).toBeCloseTo(more(stillThere), 12);
    expect(knows("RELEASED", stayed)[2]).toBeCloseTo(more(stillThere, spite.letGo), 12);
    expect(knows("RELEASED", [])[2]).toBe(1);
    // Three men he played with there are still there: they speak for him too.
    const home = Array.from({ length: 3 }, (_, i) => String(depth.filter((p) => p.teamId === TC.id)[i]!.bio.id));
    const withMates = [...contracts("EXPIRED"), ...home.map((id) => deal({ id, team: TC, from: 2025, years: 3 }))];
    expect(reader({ men: depth, contracts: withMates, staff: stayed }).knownHelp(TC.id, me)).toBeCloseTo(more(stillThere, three), 12);
    // A year at B in between: the coach at C asks for him again, no more than before.
    const since = [deal({ id: "me", team: TC, from: 2024, ended: { at: at("OFF_RESET_FA", 1, 3, 2024), reason: "EXPIRED" } }), deal({ id: "me", team: TB, from: 2025, ended: { at: at("OFF_RESET_FA", 1, 3, 2025), reason: "EXPIRED" } })];
    expect(reader({ men: depth, contracts: since, staff: stayed }).knownHelp(TC.id, me)).toBeCloseTo(more(stillThere), 12);
    // Nobody he knows anywhere, no day set, or a team it does not know: his help as it is.
    expect(reader({ men: depth }).knownHelp(TA.id, me)).toBe(1);
    expect(offerReader({ divisions }, rate).knownHelp(TA.id, me)).toBe(1);
    expect(reader({ men: depth }).knownHelp("nobody" as TeamId, me)).toBe(1);
  });

  it("spite only for a man with no team", () => {
    const contracts = [deal({ id: "me", team: TA, from: 2025, years: 3, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "RELEASED" } })];
    expect(read({ men: depth, contracts }, me, "spite")).toEqual({ [A]: SIGNING.spite.letGo, [B]: SIGNING.spite.rival, [C]: 0, [D]: 0 });
    expect(read({ men: [...depth, man({ id: "me", team: TD })], contracts }, man({ id: "me", team: TD }), "spite")).toEqual({ [A]: 0, [B]: 0, [C]: 0, [D]: 0 });
  });

  it("co-stars: a team's men of the best in their positions against the league's mean, himself left out", () => {
    // Forty backs, two of them A's: the best 5% are the two best of them.
    const backs = Array.from({ length: 40 }, (_, i) => man({ id: `rb-${i}`, position: "RB", team: [TA, TB, TC, TD][i < 2 ? 0 : i % 4]!, ovr: 90 - i }));
    const got = read({ men: backs }, me, "coStars");
    expect(got[A]).toBeCloseTo(2 * SIGNING.coStars.each - (2 / 4) * SIGNING.coStars.each, 12);
    expect(got[B]).toBeCloseTo(-(2 / 4) * SIGNING.coStars.each, 12);
    expect(sum(got)).toBeCloseTo(0, 12);
    // The best back himself, asked to stay: one star beside him there, and the league's mean without him.
    const own = read({ men: backs }, backs[0]!, "coStars", true);
    expect(own[A]).toBeCloseTo((1 - 1 / 4) * SIGNING.coStars.each, 12);
  });

  it("how it is run: the last three seasons' records off its people's careers, less each change of head coach or GM; a fired coach's team keeps the rest of its season", () => {
    const seat = (team: Team, id: string, w: number) => coach(id, team, "HEAD_COACH", [job(team, "HEAD_COACH", 2020, undefined, [2023, 2024, 2025, 2026].map((s) => [s, s === 2023 ? 0 : w, s === 2023 ? 17 : 17 - w] as const))]);
    const steady = { men: depth, staff: [seat(TA, "a", 12), seat(TB, "b", 9), seat(TC, "c", 6), seat(TD, "d", 7)] };
    const got = read(steady, me, "orgCompetence");
    expect(got[A]).toBeGreaterThan(got[B]!);
    expect(got[B]).toBeGreaterThan(got[D]!);
    expect(got[D]).toBeGreaterThan(got[C]!);
    expect(sum(got)).toBeCloseTo(0, 12);
    expect(got[A]! - got[C]!).toBeCloseTo((6 / 17) * SIGNING.orgCompetence.record, 9);
    // The same records under a second head coach since: his firing after five games does not cut the team's season short.
    const fired = coach("a1", TA, "HEAD_COACH", [job(TA, "HEAD_COACH", 2020, 2026, [[2024, 12, 5], [2025, 12, 5], [2026, 1, 4]])]);
    const after = coach("a2", TA, "HEAD_COACH", [job(TA, "HEAD_COACH", 2026)]);
    const gm = coach("ga", TA, "GM", [job(TA, "GM", 2015, undefined, [[2024, 12, 5], [2025, 12, 5], [2026, 12, 5]])]);
    const changed = read({ ...steady, staff: [{ ...fired, teamId: undefined } as unknown as StaffState, after, gm, ...steady.staff.slice(1)] }, me, "orgCompetence");
    expect(changed[A]! - changed[C]!).toBeCloseTo((6 / 17) * SIGNING.orgCompetence.record - SIGNING.orgCompetence.change, 9);
  });

  it("the window: the course each team has set, and its stance only in the season it was taken in", () => {
    const w = { men: depth, direction: { [A]: "CONTEND", [B]: "RETOOL", [C]: "REBUILD", [D]: "RETOOL" } as const, stance: { [A]: "SELL", [B]: "HOLD", [C]: "BUY", [D]: "HOLD" } as const };
    const spring = read(w, me, "championshipWindow");
    expect(spring[A]).toBeGreaterThan(spring[B]!);
    expect(spring[C]).toBeLessThan(spring[B]!);
    expect(sum(spring)).toBeCloseTo(0, 12);
    const season = read({ ...w, day: at("REGULAR_SEASON", 9, 7, 2027) }, me, "championshipWindow");
    expect(season[A]! - season[C]!).toBeCloseTo(
      spring[A]! - spring[C]! + WEEKLY_MOOD.window.stance.SELL - WEEKLY_MOOD.window.stance.BUY, 9);
  });

  it("the room and the coaches' style, by his own type", () => {
    const rooms = read({ men: depth, rooms: { [A]: 60, [B]: 0, [C]: -60, [D]: 0 } }, me, "lockerRoom");
    expect(rooms[A]).toBeGreaterThan(0);
    expect(rooms[C]).toBeCloseTo(-rooms[A]!, 12);
    const staff = [
      coach("ha", TA, "HEAD_COACH", [job(TA, "HEAD_COACH", 2020)], "playersCoach"), coach("hb", TB, "HEAD_COACH", [job(TB, "HEAD_COACH", 2020)], "demanding"),
      coach("oa", TA, "OC", [job(TA, "OC", 2020)], "quiet"),
    ];
    const quiet = read({ men: depth, staff }, me, "coachingStyle");
    const hard = read({ men: depth, staff }, man({ id: "me", sheet: { type: "demanding" } }), "coachingStyle");
    expect(quiet[A]).toBeGreaterThan(quiet[B]!);
    expect(hard[B]).toBeGreaterThan(hard[A]!);
    expect(sum(quiet)).toBeCloseTo(0, 12);
  });

  it("competition: his path to a job at each team against the others', by his taste for a fight", () => {
    const seat = Math.max(1, STARTERS["WR"]);
    // A's receivers all stand far above him, B's far below, C's last starter is his equal, D has none.
    const at4 = (t: Team, ovr: number) => Array.from({ length: seat }, (_, i) => man({ id: `${String(t.id)}-w${i}`, team: t, ovr }));
    const men = [...at4(TA, 80), ...at4(TB, 40), ...at4(TC, 60)];
    const clear = read({ men }, me, "positionalCompetition");
    expect(clear[A]).toBeLessThan(clear[C]!);
    expect(clear[C]).toBeLessThan(clear[B]!);
    expect(clear[D]).toBe(clear[B]);
    const fight = read({ men }, man({ id: "me", identity: 100 }), "positionalCompetition");
    expect(fight[C]).toBeGreaterThan(fight[B]!);
    expect(fight[C]).toBeGreaterThan(fight[A]!);
  });
});

// ─── 5. At the table ──────────────────────────────────────────────────────────────────────────────

describe("signing with a team that is more to him (§8)", () => {
  const of = (events: readonly FranchiseEvent[]) => events.filter((e): e is Extract<FranchiseEvent, { type: "CONTRACT_SIGNED" }> => e.type === "CONTRACT_SIGNED");
  const ctxAt = (day: CalendarStamp, seed: string) => ({ day, season: day.season, seed, rules: RULES, state: { standings: [] } as unknown as SeasonState, games: [] });

  /** Two teams of one shape, each short its starting quarterback, and the one good quarterback on the market. */
  function market(coachOf: Team | undefined): LeaguePeople {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const t of [TA, TC]) for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) {
      const passer = pos === "QB";
      const id = `${String(t.id)}-${pos}-${i}`;
      const ovr = passer ? 50 : 66 - 2 * i;
      men.push(man({ id, team: t, position: pos, ovr }));
      contracts.push(deal({ id, team: t, from: SEASON, years: 3, apy: Math.max(minimumSalary(SEASON, 5, cap), 20_000 * Math.max(0, ovr - 50) ** 2) }));
    }
    // Other teams' passers price the position.
    for (let i = 0; i < 12; i++) {
      const id = `passer-${i}`;
      men.push(man({ id, position: "QB", ovr: 62 + i }));
      contracts.push(deal({ id, team: TD, from: SEASON, years: 3, apy: 4_000_000 + 1_000_000 * i }));
    }
    men.push(man({ id: "free", position: "QB", ovr: 72 }));
    contracts.push(deal({ id: "free", team: TB, from: 2025, years: 2, apy: 9_000_000, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "EXPIRED" } }));
    const head = (t: Team) => coach(`hc-${String(t.id)}`, t, "HEAD_COACH", [
      ...(coachOf === t ? [job(TB, "HEAD_COACH", 2024, 2025)] : []), job(t, "HEAD_COACH", 2026),
    ]);
    return {
      teams: [TA, TC].map((t): Team => ({ ...t, roster: men.filter((p) => p.teamId === t.id).map((p) => p.bio.id), depthChart: {} })),
      players: men, picks: [], classes: [], freeAgents: [playerId("free")], contracts, deadMoney: [], staff: [head(TA), head(TC)],
      playerMemory: { ...emptyMemory(), personality: emptyPersonalityMemory() },
    };
  }
  const signs = (people: LeaguePeople, config: Partial<LeagueYearConfig>, seed = "offers") => {
    const steps = leagueYearSteps({ rate, cap, scouting: () => 100, personality: true, ...config });
    const r = steps.find((s) => s.id === "free-agency")!.run(people, ctxAt(SPRING, seed));
    return of(r?.events ?? []).filter((e) => String(e.payload.player) === "free").map((e) => String(e.payload.team));
  };
  /** Divisions where his last team, B, has no rival among the two. */
  const apart = new Map([[A, "east"], [B, "north"], [C, "west"]]);

  it("between two equal offers he goes to the coach he has played for, wherever that is; the coach did not count before", () => {
    // At the prices of the calendar both teams offer what he asks.
    const on = { wholeSheet: { divisions: apart } };
    expect(signs(market(TA), on)).toEqual([A]);
    expect(signs(market(TC), on)).toEqual([C]);
    expect(signs(market(TA), {})).toHaveLength(1);
    expect(signs(market(TA), {})).toEqual(signs(market(TC), {}));
    // Read, but with nobody he knows: the market of before.
    expect(signs(market(undefined), on)).toEqual(signs(market(undefined), {}));
  });

  it("and with no old coach at either, to the division rival of the team that let him walk", () => {
    const rivalOf = (t: Team) => new Map([[A, "east"], [C, "west"], [B, t === TA ? "east" : "west"]]);
    for (const t of [TA, TC]) expect(signs(market(undefined), { wholeSheet: { divisions: rivalOf(t) } })).toEqual([String(t.id)]);
  });

  it("a team calls sooner a man its head coach has had: more often first of two as good, seldom in place of a clearly better one", () => {
    /** One team short its starting quarterback, and two on the market, one of whom its head coach has had. */
    const pair = (had: "one" | "two" | undefined, ovr: readonly [number, number]): LeaguePeople => {
      const base = market(TA);
      const free = (["one", "two"] as const).map((id, i) => man({ id, position: "QB", ovr: ovr[i]! }));
      const deals = free.map((p) => deal({ id: String(p.bio.id), team: String(p.bio.id) === had ? TB : TD, from: 2025, years: 2, apy: 9_000_000, ended: { at: at("OFF_RESET_FA", 1, 2), reason: "EXPIRED" } }));
      return {
        ...base, teams: base.teams.filter((t) => t.id === TA.id), players: [...base.players.filter((p) => String(p.bio.id) !== "free"), ...free],
        contracts: [...base.contracts!.filter((c) => String(c.player) !== "free"), ...deals], freeAgents: free.map((p) => p.bio.id),
      };
    };
    const seeds = Array.from({ length: 40 }, (_, i) => `calls-${i}`);
    /** Of the seeds, how often he is the first of the two that team signs. */
    const first = (id: string, people: LeaguePeople, config: Partial<LeagueYearConfig>) => seeds.filter((seed) => {
      const steps = leagueYearSteps({ rate, cap, scouting: () => 50, personality: true, ...config });
      const r = steps.find((s) => s.id === "free-agency")!.run(people, ctxAt(SPRING, seed));
      return String(of(r?.events ?? [])[0]?.payload.player) === id;
    }).length;
    for (const marketPrices of ["calendar", "offers"] as const) {
      const on = { marketPrices, wholeSheet: { divisions: apart } };
      const before = first("one", pair(undefined, [72, 72]), on);
      expect(before, marketPrices).toBe(first("one", pair("one", [72, 72]), { marketPrices }));
      expect(first("one", pair("one", [72, 72]), on), marketPrices).toBeGreaterThan(before);
      expect(first("one", pair("two", [72, 72]), on), marketPrices).toBeLessThan(before);
    }
    // Under the offers' prices the man who would help most comes first, when he is worth his price: a tie seldom makes up twelve points.
    const offers = { marketPrices: "offers", wholeSheet: { divisions: apart } } as const;
    expect(first("one", pair("one", [60, 72]), offers) - first("one", pair(undefined, [60, 72]), offers)).toBeLessThanOrEqual(2);
  });

  it("when the teams bid against each other the money comes first: his old coach's team wins more of the bidding, and most men still go where they went", () => {
    // Each seed grades him anew at each team, so the most each would pay for him differs.
    const seeds = Array.from({ length: 60 }, (_, i) => `bids-${i}`);
    const teams = (coachOf: Team, config: Partial<LeagueYearConfig>) => seeds.map((seed) => signs(market(coachOf), { marketPrices: "offers", ...config }, seed)[0]);
    const before = teams(TA, {});
    const wins = (ts: readonly (string | undefined)[], id: string) => ts.filter((t) => t === id).length;
    for (const t of [TA, TC]) {
      const now = teams(t, { wholeSheet: { divisions: apart } });
      expect(wins(now, String(t.id)), String(t.id)).toBeGreaterThan(wins(before, String(t.id)));
      expect(now.filter((x, i) => x === before[i]).length).toBeGreaterThan(0.6 * seeds.length);
      // The bidding he moved, he moved to his old coach.
      for (const [i, x] of now.entries()) if (x !== before[i]) expect(x).toBe(String(t.id));
    }
  });
});

// ─── 6. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  const stopAfter: CalendarStamp = at("OFF_DRAFT", 1, 1, walk.season);
  const go = (personality: NonNullable<Parameters<typeof runSeason>[0]["personality"]>) => runSeason({ ...walk, personality, people: walkPeople(), stopAfter });
  const off = go({});
  const on = go({ signings: true });
  const signings = (r: typeof on) => r.events.filter((e) => e.event.type === "CONTRACT_SIGNED").map((e) => ({ at: e.at, event: e.event }));

  it("switched off, is today's walk, event for event, whether left out or set to false; on, some men sign elsewhere", () => {
    const no = go({ signings: false });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(signings(on).length).toBeGreaterThan(20);
    expect(JSON.stringify(signings(on))).not.toBe(JSON.stringify(signings(off)));
    // Nothing is kept for it: the walk's memory has the same fields.
    expect(Object.keys(on.people!.playerMemory!.personality!).sort()).toEqual(Object.keys(off.people!.playerMemory!.personality!).sort());
  });

  it("is the same twice", () => {
    expect(JSON.stringify(go({ signings: true }).events)).toBe(JSON.stringify(on.events));
  });

  it("needs the league year", () => {
    const { leagueYear: _none, ...without } = walk;
    expect(() => runSeason({ ...without, personality: { signings: true }, people: walkPeople(), stopAfter })).toThrow(/need the league year/);
  });
});
