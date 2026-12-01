import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PlayerContract, type PlayerId, type PlayerState, type Position, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import { buildLeague, capForecast, leagueYearSteps, minimumSalary, runCutdown, runSeason, veteranContract, type LeaguePeople } from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { MEDICAL_READ, barredAt, notCleared, notClearedChance, seasonPlayedAt, weeksLost, type MedicalRead } from "../src/cap/medicalRead.js";
import { minimumContract } from "../src/cap/signings.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { flatCap } from "../src/draft/money.js";
import { reserveWeek } from "../src/draft/reserve.js";
import { emergencySignings, PLAYER_STEP_PREFIX } from "../src/players/steps.js";
import { emptyMemory, type PastInjury, type PlayerMemory } from "../src/players/types.js";
import { SEASON as WORLD_SEASON, league as world, makeClass, rate as worldRate, resolve, startingPeople } from "./playersWorld.js";

// ADR-085 step 14, the shared medical read (the cap doc's "Health, tried in scratch", 2026-11-30): built
// switched off (`LeagueYearConfig.medicalRead`).

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const S = 2027;
const reg = (season: number, week: number, day = 1): CalendarStamp => ({ season, phase: "REGULAR_SEASON", week, day });
const offEval = (season: number): CalendarStamp => ({ season, phase: "OFF_EVAL", week: 1, day: 1 });
const hurt = (band: PastInjury["band"], at: CalendarStamp, healed?: CalendarStamp): PastInjury => ({ kind: "knee", band, at, ...(healed ? { healed } : {}) });
const memoryOf = (injuries: Record<string, PastInjury[]>): PlayerMemory => ({ ...emptyMemory(), injuries });
/** Every man who lost any week is not cleared: the rule at its strongest, so a test turns on the bar alone. */
const FORCE = { most: 1, from: 0, to: 0.5 };
const forced: MedicalRead = { seed: "walk", rule: FORCE };
/** Lost the whole regular season of `season` (hurt in its first week, healed in its offseason). */
const wholeSeason = (season: number): PastInjury[] => [hurt("MAJOR", reg(season, 1), offEval(season))];

function man(id: string, position: Position, ovr: number, age: number, cs: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const minimumDeal = (p: PlayerState, signedAt: CalendarStamp): PlayerContract =>
  minimumContract({ player: p.bio.id, team: buildLeague("world-1").teams[0]!.id, season: signedAt.season + 1, signedAt, creditedSeasons: 5, years: 1 });

describe("the medical read's weeks lost (ADR-085 step 14)", () => {
  it("counts the regular-season weeks from each injury to its healing, past day-to-day, and to the season's end while still hurt", () => {
    const m = memoryOf({
      a: [hurt("LONG", reg(S, 3), reg(S, 13))],
      b: [hurt("DAY_TO_DAY", reg(S, 2), reg(S, 4)), hurt("SHORT", reg(S, 5, 4), reg(S, 7, 4))],
      c: [hurt("MAJOR", reg(S, 11))],
      d: [hurt("LONG", { season: S, phase: "PRESEASON", week: 2, day: 1 }, reg(S, 3))],
      e: [hurt("MAJOR", reg(S - 1, 10), offEval(S - 1))],
      f: [hurt("MAJOR", reg(S, 1)), hurt("LONG", reg(S, 5), reg(S, 9))],
      g: [hurt("LONG", { season: S - 1, phase: "OFF_DRAFT", week: 1, day: 1 }, reg(S, 4))],
    });
    expect(weeksLost(m, "a", S, 18)).toBeCloseTo(10);
    expect(weeksLost(m, "b", S, 18)).toBeCloseTo(2); // the day-to-day knock does not count
    expect(weeksLost(m, "c", S, 18)).toBeCloseTo(8); // still hurt: to the season's end
    expect(weeksLost(m, "d", S, 18)).toBeCloseTo(2); // hurt in the preseason: from the first week
    expect(weeksLost(m, "e", S, 18)).toBe(0); // last season's
    expect(weeksLost(m, "f", S, 18)).toBe(18); // never more than the season
    expect(weeksLost(m, "g", S, 18)).toBeCloseTo(3); // hurt in the spring, back in week 4
    expect(weeksLost(m, "nobody", S, 18)).toBe(0);
    expect(weeksLost(undefined, "a", S, 18)).toBe(0);
    expect(weeksLost(m, "c", S, 17)).toBeCloseTo(7); // the season's length from the rules
  });
});

describe("the medical read's chance and draw (ADR-085 step 14)", () => {
  it("is none up to `from` weeks lost, rises in a line, and holds at `most` from `to` (CHOSEN 0.4, 8, 18)", () => {
    expect(MEDICAL_READ).toEqual({ most: 0.4, from: 8, to: 18 });
    expect(notClearedChance(0, MEDICAL_READ)).toBe(0);
    expect(notClearedChance(8, MEDICAL_READ)).toBe(0);
    expect(notClearedChance(13, MEDICAL_READ)).toBeCloseTo(0.2);
    expect(notClearedChance(18, MEDICAL_READ)).toBeCloseTo(0.4);
    expect(notClearedChance(30, MEDICAL_READ)).toBeCloseTo(0.4);
  });

  it("is one draw a man a season: the same answer for the same walk, season and man, in any order", () => {
    const men = Array.from({ length: 400 }, (_, i) => man(`m${i}`, "WR", 70, 30, 8));
    const m = memoryOf(Object.fromEntries(men.map((p) => [String(p.bio.id), wholeSeason(S)])));
    const read: MedicalRead = { seed: "walk" };
    const first = men.map((p) => notCleared(p, m, read, S, 18));
    expect(men.map((p) => notCleared(p, m, read, S, 18))).toEqual(first);
    expect([...men].reverse().map((p) => notCleared(p, m, read, S, 18)).reverse()).toEqual(first);
    // At the CHOSEN rule, about four in ten men who lost the whole season are not cleared.
    const share = first.filter(Boolean).length / men.length;
    expect(share).toBeGreaterThan(0.33);
    expect(share).toBeLessThan(0.47);
    // Another walk draws again.
    expect(men.map((p) => notCleared(p, m, { seed: "another walk" }, S, 18))).not.toEqual(first);
  });

  it("clears every man who lost fewer weeks than `from`", () => {
    const p = man("x", "WR", 70, 30, 8);
    const m = memoryOf({ x: [hurt("LONG", reg(S, 3), reg(S, 10))] });
    expect(notCleared(p, m, { seed: "walk" }, S, 18)).toBe(false);
    expect(notCleared(p, m, forced, S, 18)).toBe(true);
  });
});

describe("who the medical read bars, and until when (ADR-085 step 14)", () => {
  const p = man("x", "WR", 70, 30, 8);
  const m = memoryOf({ x: wholeSeason(S) });

  it("reads the season just played in the offseason, and last season's from camp to the playoffs", () => {
    expect(seasonPlayedAt(offEval(S))).toBe(S);
    expect(seasonPlayedAt({ season: S, phase: "OFF_RESET_FA", week: 2, day: 1 })).toBe(S);
    expect(seasonPlayedAt({ season: S + 1, phase: "TRAINING_CAMP", week: 1, day: 1 })).toBe(S);
    expect(seasonPlayedAt(reg(S + 1, 9, 7))).toBe(S);
    expect(seasonPlayedAt({ season: S + 1, phase: "PLAYOFFS", week: 2, day: 1 })).toBe(S);
  });

  it("bars him from the offseason after the season he lost through the next season's end, and not before or after", () => {
    expect(barredAt(p, m, forced, reg(S, 15), [], 18)).toBe(false); // the season before's read: nothing lost then
    expect(barredAt(p, m, forced, offEval(S), [], 18)).toBe(true);
    expect(barredAt(p, m, forced, { season: S + 1, phase: "PRESEASON", week: 3, day: 2 }, [], 18)).toBe(true);
    expect(barredAt(p, m, forced, reg(S + 1, 12), [], 18)).toBe(true);
    expect(barredAt(p, m, forced, offEval(S + 1), [], 18)).toBe(false); // the next read: he lost nothing
  });

  it("lifts the bar once he has signed some deal since that regular season ended, and not for a deal signed before it", () => {
    const before = minimumDeal(p, reg(S, 2));
    expect(barredAt(p, m, forced, offEval(S), [before], 18)).toBe(true);
    expect(barredAt(p, m, forced, offEval(S), [minimumDeal(p, { season: S, phase: "PLAYOFFS", week: 1, day: 1 })], 18)).toBe(false);
    expect(barredAt(p, m, forced, reg(S + 1, 3), [minimumDeal(p, { season: S + 1, phase: "TRAINING_CAMP", week: 1, day: 1 })], 18)).toBe(false);
    // Another man's deal does not lift his.
    const other = { ...minimumDeal(p, offEval(S)), player: playerId("y") as PlayerId };
    expect(barredAt(p, m, forced, { season: S, phase: "OFF_RESET_FA", week: 2, day: 1 }, [other], 18)).toBe(true);
  });

  it("switched off, bars nobody", () => {
    expect(barredAt(p, m, undefined, offEval(S), [], 18)).toBe(false);
  });
});

// ---------- the league year: re-signing day and free agency ----------

const cap = capForecast("cap-seed");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const teams = buildLeague("world-1").teams;
const payFor = (ovr: number, cs: number, season: number) => Math.max(minimumSalary(season, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
function deal(p: PlayerState, team: Team, season: number, years: number): PlayerContract {
  const cs = p.bio.creditedSeasons ?? 0;
  return veteranContract({
    player: p.bio.id, team: team.id, season, signedAt: SIGNED, apy: payFor(rate(p), cs, season), years,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(season + i, cs + i, cap),
  });
}
interface Seat { position: Position; ovr: number; years?: number; id?: string }
/** Teams of the 53's shape, 66 down by two a seat at each position, with `change` swapped in by position. */
function yearWorld(rosters: { t: Team; change: Partial<Record<Position, Seat[]>> }[], freeAgents: PlayerState[], season: number, memory?: PlayerMemory): LeaguePeople {
  const built = rosters.map(({ t, change }) => {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      const seats: Seat[] = change[pos] ?? Array.from({ length: WANTED[pos] }, (_, i) => ({ position: pos, ovr: 66 - 2 * i }));
      seats.forEach((s, i) => {
        const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, 27, 5, t.id);
        men.push(p);
        contracts.push(deal(p, t, season, s.years ?? 3));
      });
    }
    return { t, men, contracts };
  });
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: [...built.flatMap((b) => b.men), ...freeAgents],
    picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts: built.flatMap((b) => b.contracts), deadMoney: [],
    ...(memory ? { playerMemory: memory } : {}),
  };
}
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "vfm", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const yearStep = (id: string, read?: MedicalRead) => leagueYearSteps({ rate, cap, scouting: () => 100, ...(read ? { medicalRead: read } : {}) }).find((s) => s.id === id)!;
const signedIn = (r: { events: readonly { type: string; payload?: unknown }[] } | undefined, id: string) =>
  (r?.events ?? []).filter((e) => e.type === "CONTRACT_SIGNED" && String((e.payload as { player: unknown }).player) === id)
    .map((e) => String((e.payload as { team: unknown }).team));

describe("the league year with the medical read (ADR-085 step 14, switched off)", () => {
  const wr = (ovrs: number[]): Seat[] => ovrs.map((ovr) => ({ position: "WR", ovr }));

  it("re-signing day does not keep a man its doctors did not clear, even its only quarterback", () => {
    const t = { t: teams[0]!, change: { QB: [{ position: "QB", ovr: 62, years: 1, id: "only-qb" }] as Seat[] } };
    const day = { season: 2026, ...LEAGUE_YEAR_DAYS.reSign };
    const people = yearWorld([t], [], 2026, memoryOf({ "only-qb": wholeSeason(2026) }));
    const off = yearStep("re-sign").run(people, ctxAt(day));
    const on = yearStep("re-sign", forced).run(people, ctxAt(day));
    expect(signedIn(off, "only-qb")).toEqual([String(teams[0]!.id)]);
    expect(signedIn(on, "only-qb")).toEqual([]);
    // Hurt the season before, he is cleared and kept.
    const earlier = yearWorld([t], [], 2026, memoryOf({ "only-qb": wholeSeason(2025) }));
    expect(signedIn(yearStep("re-sign", forced).run(earlier, ctxAt(day)), "only-qb")).toEqual([String(teams[0]!.id)]);
  });

  it("free agency passes over a star no team's doctors cleared, and he stays a free agent", () => {
    const thin = { t: teams[1]!, change: { WR: wr([70, 60, 55]) } };
    const star = man("star", "WR", 84, 26, 4);
    const day: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
    const people = yearWorld([thin], [star], 2027, memoryOf({ star: wholeSeason(2026) }));
    expect(signedIn(yearStep("free-agency").run(people, ctxAt(day)), "star")).toEqual([String(thin.t.id)]);
    const on = yearStep("free-agency", forced).run(people, ctxAt(day));
    expect(signedIn(on, "star")).toEqual([]);
    expect((on?.people.freeAgents ?? people.freeAgents).map(String)).toContain("star");
  });

  it("switched off, or with nobody hurt, the league year is the same, event for event", () => {
    const thin = { t: teams[1]!, change: { WR: wr([70, 60, 55]) } };
    const day: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
    const people = yearWorld([thin], [man("star", "WR", 84, 26, 4)], 2027);
    const off = JSON.stringify(yearStep("free-agency").run(people, ctxAt(day)));
    expect(JSON.stringify(yearStep("free-agency", { seed: "walk" }).run(people, ctxAt(day)))).toBe(off);
    expect(JSON.stringify(yearStep("free-agency", forced).run(people, ctxAt(day)))).toBe(off);
  });
});

// ---------- cut-down day's street market and squads, and the season's signings ----------

const SEASON = 2028;
const CUT_SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
function vet(id: string, pos: Position, ovr: number, seasons: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220, draft: { year: SEASON - seasons, round: 4, pick: 120 }, creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const payOf = (ovr: number, seasons: number) => Math.max(minimumSalary(SEASON, seasons), 60_000 * Math.max(0, ovr - 55) ** 2);
const vetDeal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: CUT_SIGNED, apy: payOf(rate(p), p.bio.creditedSeasons ?? 0), years: 2, bonusShare: 0,
  guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k),
});
/** Teams of the 53's shape (each seat 74 down by two, five seasons in), `extra` more men on each, and `street` on no team. */
function camp(extra: PlayerState[][], street: PlayerState[], memory?: PlayerMemory): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const built = [t0, t1].map((t, k) => {
    const roster: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) roster.push(vet(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, 5, t.id));
    roster.push(...(extra[k] ?? []).map((p) => ({ ...p, teamId: t.id })));
    players.push(...roster);
    contracts.push(...roster.map((p) => vetDeal(p, t.id)));
    const depthChart: Team["depthChart"] = {};
    for (const p of roster) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: roster.map((p) => p.bio.id), depthChart };
  });
  players.push(...street);
  return {
    teams: built, players, picks: [], classes: [], freeAgents: street.map((p) => p.bio.id), contracts, deadMoney: [], waiverOrder: [t0.id, t1.id],
    ...(memory ? { playerMemory: memory } : {}),
  };
}
const signedOf = (events: readonly { type: string; payload?: unknown }[]) => events.filter((e) => e.type === "CONTRACT_SIGNED")
  .map((e) => String((e.payload as { player: unknown }).player));

describe("cut-down day with the medical read (ADR-085 step 14, switched off)", () => {
  const cutdown = (people: LeaguePeople, read?: MedicalRead) =>
    runCutdown(people, { season: SEASON, rules: RULES, rate, streetMarket: true, squadVeterans: true, ...(read ? { medicalRead: read } : {}) });
  const campBody = (team: TeamId) => [vet(`${String(team)}-camp`, "WR", 50, 1, team)];

  it("the street market passes over a veteran no team's doctors cleared, and he stays on the street", () => {
    const people = camp([campBody(t0.id), campBody(t1.id)], [vet("vet", "WR", 80, 6)], memoryOf({ vet: wholeSeason(SEASON - 1) }));
    expect(signedOf(cutdown(people).events)).toContain("vet");
    const on = cutdown(people, forced);
    expect(signedOf(on.events)).not.toContain("vet");
    expect(on.people.freeAgents.map(String)).toContain("vet");
  });

  it("no practice squad takes a street veteran no team's doctors cleared", () => {
    const young = Array.from({ length: 3 }, (_, i) => vet(`young${i}`, "DE", 55 - i, 1));
    const people = camp([young, []], [vet("street-vet", "DE", 61, 7)], memoryOf({ "street-vet": wholeSeason(SEASON - 1) }));
    const squads = (r: ReturnType<typeof cutdown>) => r.people.teams.flatMap((t) => t.practiceSquad ?? []).map(String);
    expect(squads(cutdown(people))).toContain("street-vet");
    expect(squads(cutdown(people, forced))).not.toContain("street-vet");
  });

  it("switched off, or with nobody hurt, cut-down day is the same", () => {
    const people = camp([campBody(t0.id), campBody(t1.id)], [vet("vet", "WR", 80, 6)]);
    const off = JSON.stringify(cutdown(people));
    expect(JSON.stringify(cutdown(people, forced))).toBe(off);
  });
});

// ---------- men under contract: camp and cut-down day (the owner's yes, 2026-12-01) ----------

/** The read for men under contract too, at its strongest. */
const forcedContract: MedicalRead = { ...forced, underContract: true };
const LOST = SEASON - 1;
const EARLY: CalendarStamp = { season: SEASON - 2, phase: "OFF_RESET_FA", week: 2, day: 1 };
/** `id`'s deal swapped for one signed before the season he lost, through this season, `guaranteed` of its two years fully guaranteed. */
function signedEarly(people: LeaguePeople, id: string, guaranteed = 0): LeaguePeople {
  const p = people.players.find((q) => String(q.bio.id) === id)!;
  const old = people.contracts!.find((c) => String(c.player) === id)!;
  const cs = p.bio.creditedSeasons ?? 0;
  const early = veteranContract({
    player: p.bio.id, team: old.team, season: SEASON - 1, signedAt: EARLY, apy: payOf(rate(p), cs), years: 2, bonusShare: 0,
    guaranteedYears: guaranteed, minimum: (k) => minimumSalary(SEASON - 1 + k, cs + k),
  });
  return { ...people, contracts: [...people.contracts!.filter((c) => String(c.player) !== id), early] };
}
const rosterOf = (people: LeaguePeople, team: TeamId) => people.teams.find((t) => t.id === team)!.roster.map(String);

describe("cut-down day for men under contract with the medical read (ADR-085 step 14, switched off)", () => {
  const cutdown = (people: LeaguePeople, read?: MedicalRead) =>
    runCutdown(people, { season: SEASON, rules: RULES, rate, streetMarket: true, squadVeterans: true, ...(read ? { medicalRead: read } : {}) });
  const campBody = (team: TeamId) => [vet(`${String(team)}-camp`, "WR", 50, 1, team)];
  const best = `${String(t0.id)}-WR0`;
  /** Each team one over the limit with a camp body; t0's best receiver lost last season on a deal signed before it. */
  const world = (guaranteed = 0, memory = memoryOf({ [best]: wholeSeason(LOST) })) =>
    signedEarly(camp([campBody(t0.id), campBody(t1.id)], [], memory), best, guaranteed);

  it("a man his team's doctors did not clear cannot win a place: the cut lets him go, not the camp body, and he signs nowhere", () => {
    const people = world();
    const off = cutdown(people);
    expect(rosterOf(off.people, t0.id)).toContain(best);
    expect(rosterOf(off.people, t0.id)).not.toContain(`${String(t0.id)}-camp`);
    const on = cutdown(people, forcedContract);
    expect(rosterOf(on.people, t0.id)).not.toContain(best);
    expect(rosterOf(on.people, t0.id)).toContain(`${String(t0.id)}-camp`);
    expect(on.people.freeAgents.map(String)).toContain(best);
    expect(signedOf(on.events)).not.toContain(best); // not off the street, not to a squad
    expect(on.people.teams.flatMap((t) => [...t.roster, ...(t.practiceSquad ?? [])]).map(String)).not.toContain(best);
  });

  it("the read without its part for men under contract keeps him, as before", () => {
    const people = world();
    expect(JSON.stringify(cutdown(people, forced))).toBe(JSON.stringify(cutdown(people)));
  });

  it("keeps him when cutting him would save nothing this season (his pay this season guaranteed)", () => {
    const people = world(2);
    const on = cutdown(people, forcedContract);
    expect(rosterOf(on.people, t0.id)).toContain(best);
    expect(rosterOf(on.people, t0.id)).not.toContain(`${String(t0.id)}-camp`);
  });

  it("keeps him where it keeps every man it has at his position", () => {
    const qb = `${String(t0.id)}-QB0`;
    const people = signedEarly(camp([campBody(t0.id), campBody(t1.id)], [], memoryOf({ [qb]: wholeSeason(LOST) })), qb);
    const on = cutdown(people, forcedContract);
    expect(rosterOf(on.people, t0.id)).toContain(qb); // the team carries every quarterback it has
    expect(rosterOf(on.people, t0.id)).not.toContain(`${String(t0.id)}-camp`);
  });

  it("clears a man who signed a deal since the season he lost (a physical passed), and one hurt only the season before", () => {
    const since = camp([campBody(t0.id), campBody(t1.id)], [], memoryOf({ [best]: wholeSeason(LOST) })); // camp's deals: signed after that season
    expect(JSON.stringify(cutdown(since, forcedContract))).toBe(JSON.stringify(cutdown(since)));
    const older = world(0, memoryOf({ [best]: wholeSeason(LOST - 1) }));
    expect(JSON.stringify(cutdown(older, forcedContract))).toBe(JSON.stringify(cutdown(older)));
  });

  it("no team claims a newer man his team's doctors did not clear off waivers, nor takes him on its squad", () => {
    const young = vet("young-wr", "WR", 80, 2, t0.id);
    const people = signedEarly(camp([[young], campBody(t1.id)], [], memoryOf({ "young-wr": wholeSeason(LOST) })), "young-wr");
    // His own team thinks little of him, so it cuts him either way; the other team thinks him worth a claim.
    const doubts = (team: TeamId) => (team === t0.id ? (p: PlayerState) => (String(p.bio.id) === "young-wr" ? 40 : rate(p)) : rate);
    const run = (read?: MedicalRead) => runCutdown(people, {
      season: SEASON, rules: RULES, rate, rateFor: doubts, streetMarket: true, squadVeterans: true, ...(read ? { medicalRead: read } : {}),
    });
    const claimsIn = (r: ReturnType<typeof run>) => r.events.filter((e) => e.type === "WAIVER_CLAIMED").map((e) => String((e.payload as { player: unknown }).player));
    const off = run();
    expect(claimsIn(off)).toContain("young-wr");
    expect(rosterOf(off.people, t1.id)).toContain("young-wr");
    expect(JSON.stringify(run(forced))).toBe(JSON.stringify(off)); // the read for signings alone never stopped a claim
    const on = run(forcedContract);
    expect(claimsIn(on)).not.toContain("young-wr");
    expect(on.people.teams.flatMap((t) => [...t.roster, ...(t.practiceSquad ?? [])]).map(String)).not.toContain("young-wr");
    expect(on.people.freeAgents.map(String)).toContain("young-wr");
  });

  it("is one draw: the same men are out on every run", () => {
    const people = world();
    expect(JSON.stringify(cutdown(people, forcedContract))).toBe(JSON.stringify(cutdown(people, forcedContract)));
  });
});

describe("camp extensions for men under contract with the medical read (ADR-085 step 14, switched off)", () => {
  const CAMP = { season: 2027, ...LEAGUE_YEAR_DAYS.campExtensions };
  /** One team; its star receiver in the last year of his deal (signed in 2025's spring, through 2027) lost `lost`. */
  const starWorld = (lost: number) => yearWorld([{ t: teams[0]!, change: { WR: [{ position: "WR", ovr: 92, years: 2, id: "star" }] as Seat[] } }], [], 2026,
    memoryOf({ star: wholeSeason(lost) }));

  it("his team does not extend a star its doctors did not clear, and does extend him with the read for men under contract off", () => {
    const people = starWorld(2026);
    const off = yearStep("camp-extensions").run(people, ctxAt(CAMP));
    expect(signedIn(off, "star")).toEqual([String(teams[0]!.id)]);
    expect(signedIn(yearStep("camp-extensions", forced).run(people, ctxAt(CAMP)), "star")).toEqual([String(teams[0]!.id)]);
    expect(signedIn(yearStep("camp-extensions", forcedContract).run(people, ctxAt(CAMP)), "star")).toEqual([]);
  });

  it("extends him when he lost only the season before last", () => {
    const people = starWorld(2025);
    expect(signedIn(yearStep("camp-extensions", forcedContract).run(people, ctxAt(CAMP)), "star")).toEqual([String(teams[0]!.id)]);
  });
});

describe("the season's signings with the medical read (ADR-085 step 14, switched off)", () => {
  const week = (w: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day: 7 });
  const state = { season: SEASON, schedule: { season: SEASON, games: [], byes: [] }, results: [], standings: [] } as unknown as SeasonState;
  const input = (read?: MedicalRead) => ({
    at: week(2), season: SEASON, rules: RULES, state, seed: "s", rate, rateFor: () => rate,
    cap: flatCap(RULES), playing: new Set([String(t0.id), String(t1.id)]), ...(read ? { medicalRead: read } : {}),
  });
  /** t0's first receiver out four more weeks, so it lists him and fills his place off the street. */
  const listed = (memory?: PlayerMemory) => {
    const people = camp([[], []], [vet("fa-wr-70", "WR", 70, 6), vet("fa-wr-60", "WR", 60, 6)], memory);
    return {
      ...people,
      players: people.players.map((p) => (String(p.bio.id) === `${String(t0.id)}-WR0`
        ? { ...p, condition: { ...p.condition, injury: { kind: "knee", weeksRemaining: 4, playable: false, setting: "GAME" as const, band: "LONG" as const, since: week(1) } } }
        : p)),
    };
  };

  it("fills a place with the best man its doctors cleared", () => {
    const memory = memoryOf({ "fa-wr-70": wholeSeason(SEASON - 1) });
    expect(signedOf(reserveWeek(listed(memory), input()).events)).toEqual(["fa-wr-70"]);
    expect(signedOf(reserveWeek(listed(memory), input(forced)).events)).toEqual(["fa-wr-60"]);
  });

  it("switched off, or with nobody hurt, the week is the same", () => {
    const off = JSON.stringify(reserveWeek(listed(), input()));
    expect(JSON.stringify(reserveWeek(listed(), input(forced)))).toBe(off);
  });
});

describe("the emergency signings with the medical read (ADR-085 step 14, switched off)", () => {
  const at: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 5, day: 7 };
  const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
    t.roster.some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";
  /** t0 without a quarterback; one quarterback on the street. */
  const short = (memory?: PlayerMemory): LeaguePeople => {
    const people = camp([[], []], [vet("fa-qb", "QB", 70, 6)], memory);
    return { ...people, teams: people.teams.map((t) => (t.id === t0.id ? { ...t, roster: t.roster.filter((id) => !String(id).includes("-QB")) } : t)) };
  };

  it("pass over a man no team's doctors cleared", () => {
    const memory = memoryOf({ "fa-qb": wholeSeason(SEASON - 1) });
    expect(signedOf(emergencySignings(short(memory), at, noQb, { seed: "s", rules: RULES }).events)).toContain("fa-qb");
    expect(signedOf(emergencySignings(short(memory), at, noQb, { seed: "s", rules: RULES, medicalRead: forced }).events)).not.toContain("fa-qb");
  });
});

describe("a season's walk with the medical read (ADR-085 step 14, switched off)", () => {
  // The players' world, past the CBA's table; a team wants a quarterback whenever it has fewer fit ones
  // than it started with, so hurt quarterbacks bring signings. The street's two quarterbacks lost last season.
  const start: LeaguePeople = { ...startingPeople(), contracts: [] };
  const wanted = new Map(start.teams.map((t) => [String(t.id), (t.depthChart.QB ?? []).length]));
  const unfilled = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
    (t.depthChart.QB ?? []).filter((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB").length < wanted.get(String(t.id))! ? "QB" : undefined;
  const streetQbs = ["FA-QB-0", "FA-QB-1"];
  const memory = memoryOf(Object.fromEntries(streetQbs.map((id) => [id, wholeSeason(WORLD_SEASON - 1)])));
  const run = (read?: MedicalRead, players: { injuries?: boolean } = { injuries: true }) => runSeason({
    league: world, season: WORLD_SEASON, seed: world.seed, resolve, people: { ...start, playerMemory: memory },
    players: { ...players, unfilled }, draft: { rate: worldRate, makeClass },
    leagueYear: { rate: worldRate, cap: flatCap(DEFAULT_LEAGUE_RULES), ...(read ? { medicalRead: read } : {}) },
    through: "YEAR", stopAfter: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 9, day: 7 },
  });
  const signedBySteps = (r: ReturnType<typeof run>) => r.stepEvents!
    .filter(({ envelope }) => envelope.event.type === "CONTRACT_SIGNED")
    .map(({ step, envelope }) => ({ step, player: String((envelope.event.payload as { player: unknown }).player) }));

  it("reaches every signing path: neither street quarterback signs before the season ends, and others do", () => {
    const off = signedBySteps(run());
    const on = signedBySteps(run(forced));
    expect(off.some((s) => streetQbs.includes(s.player))).toBe(true);
    expect(on.some((s) => streetQbs.includes(s.player))).toBe(false);
    expect(on.some((s) => s.step.startsWith(PLAYER_STEP_PREFIX))).toBe(true);
  });

  it("needs the players' injuries", () => {
    expect(() => run(forced, {})).toThrow(/medical read .* needs the players' injuries/);
  });
});
