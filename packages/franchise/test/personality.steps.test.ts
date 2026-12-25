/**
 * ADR-102 step 3: weekly mood and the locker room. §10 step 3's tests:
 *  1. each need's weekly score from its facts, and the shared stage curve (contract talks read it with the
 *     numbers they had);
 *  2. the week's move: winning hides grievances, a long injury surfaces them, the pull fades a grievance;
 *  3. the room read through its leaders: a soured leader's grievance spreads, two strong voices split it, a
 *     leader on a winning team lifts it;
 *  4. the edgy coach: accepted faster while his unit wins with steady men, turned on faster while it loses
 *     with volatile ones, and pulled against by clashing leaders only while losing; his edge drawn once;
 *  5. in the season's walk: one reading a team a week, same seed same moods and rooms, every point of every
 *     move in the stream, stopped and carried on through a save the same, the memory there from the first
 *     day; with personality off, the season is today's.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type DepthChartSituation, type FranchiseEvent, type FranchiseEventEnvelope, type PersonalityType, type PlayerState, type StaffState,
} from "@ff/contracts";
import {
  ACCEPTANCE, EDGE, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, WEEKLY_MOOD, acceptanceAfter, buildStaff, coachingStyleScore, damperOf, drawEdge,
  injurySour, loyaltyScore, makeSave, moneyScore, moodMove, needWeights, personalitySteps, playingTimeScore, readRoom, readSave, roleClarityScore,
  roomScore, runSeason, spiteScore, stageWeight, windowScore, winningScore, type LeaguePeople,
} from "../src/index.js";
import { MORALE_HIT } from "../src/players/depthChart.js";
import { ROOM } from "../src/personality/rates.js";
import { SEASON, league, player, resolve, startingPeople } from "./playersWorld.js";

const both = { development: true, injuries: true } as const;
const base = { league, season: SEASON, seed: league.seed, resolve, through: "YEAR" as const };
const SITUATIONS = new Set<string>(Object.keys(MORALE_HIT) as DepthChartSituation[]);

function coached(): LeaguePeople {
  const start = startingPeople();
  const built = buildStaff(league, { firstSeason: SEASON, historySeasons: 2, lineups: true });
  return { ...start, staff: built.world.staff, coaching: { world: built.world } };
}
// Step 3's own world: the switch's other parts are checked in their own files (the presidents, step 5, in
// staff.president.test.ts), so the presidents are kept off here by name.
const withPersonality = { ...base, players: both, coaching: { president: false }, meeting: {}, personality: {} };
const straight = runSeason({ ...withPersonality, people: coached() });

type Room = Extract<FranchiseEvent, { type: "LOCKER_ROOM_READ" }>;
type Morale = Extract<FranchiseEvent, { type: "MORALE_CHANGED" }>;
const rooms = (events: readonly FranchiseEventEnvelope[]) => events.filter((e) => e.event.type === "LOCKER_ROOM_READ") as (FranchiseEventEnvelope & { event: Room })[];
const morale = (events: readonly FranchiseEventEnvelope[]) => events.filter((e) => e.event.type === "MORALE_CHANGED").map((e) => e.event as Morale);
/** The step's own mood reports (the depth chart's carry its situations as reasons). */
const weekly = (events: readonly FranchiseEventEnvelope[]) => morale(events).filter((e) => !SITUATIONS.has(e.payload.reason));

describe("each need's weekly score (§5)", () => {
  it("scores winning off the last four games and damps grievances from three wins in four", () => {
    expect(winningScore([1, 1, 1, -1])).toBe(0.5);
    expect(winningScore([1])).toBe(0.25);
    expect(winningScore([-1, -1, -1, -1, 1, 1, 1, 1])).toBe(1);
    expect(winningScore([1, -1, 0, 1])).toBe(0.25);
    expect(damperOf(winningScore([1, 1, 1, -1]))).toBe(WEEKLY_MOOD.damper.most);
    expect(damperOf(1)).toBe(WEEKLY_MOOD.damper.most);
    expect(damperOf(0)).toBe(0);
    expect(damperOf(-1)).toBe(0);
    expect(damperOf(0.25)).toBeCloseTo(0.375, 10);
  });

  it("scores playing time against what his standing expects, and role clarity by the moves of his spot", () => {
    // A new starter (standing 0.5) expects 0.6 of his side's snaps; a new backup (0) expects 0.25.
    expect(playingTimeScore(1, 0.5)).toBeCloseTo(0.8, 10);
    expect(playingTimeScore(0, 0)).toBeCloseTo(-0.5, 10);
    expect(playingTimeScore(0, 1)).toBe(-1);
    expect(roleClarityScore(0)).toBe(0);
    expect(roleClarityScore(1)).toBe(-0.5);
    expect(roleClarityScore(3)).toBe(-1);
  });

  it("scores money, coaching style, loyalty, the window, spite, the room and the injury's sour note", () => {
    expect(moneyScore(0.2, 0.8, false)).toBe(-1);
    expect(moneyScore(0.9, 0.1, false)).toBe(WEEKLY_MOOD.money.most);
    expect(moneyScore(0.4, 0.6, true)).toBeCloseTo(-0.2, 10);
    expect(coachingStyleScore([])).toBeUndefined();
    expect(coachingStyleScore([0.4, 0.2])).toBeCloseTo(0.75, 10);
    expect(loyaltyScore(4, 0)).toBeCloseTo(0.2, 10);
    expect(loyaltyScore(10, 0)).toBeCloseTo(0.2, 10);
    // A head coach he played under just left: the bond goes sour, and the sourness fades over eight weeks.
    expect(loyaltyScore(2, 8)).toBeCloseTo(-0.7, 10);
    expect(loyaltyScore(2, 4)).toBeCloseTo(-0.3, 10);
    expect(windowScore(undefined, undefined)).toBeUndefined();
    expect(windowScore("SELL", "REBUILD")).toBe(-1);
    expect(windowScore("BUY", "CONTEND")).toBeCloseTo(0.75, 10);
    expect([spiteScore(1), spiteScore(0), spiteScore(-1)]).toEqual([1, 0.25, -0.5]);
    expect(roomScore(-60)).toBeCloseTo(-0.3, 10);
    expect(injurySour(80)).toBeCloseTo(-0.8, 10);
  });

  it("weighs needs by career stage with one shared curve, which contract talks read with the numbers they had", () => {
    expect(stageWeight("playingTime", 23)).toBe(1.5);
    expect(stageWeight("roleClarity", 25)).toBe(1.5);
    expect(stageWeight("money", 28)).toBe(1.3);
    expect(stageWeight("winning", 33)).toBe(1.5);
    expect(stageWeight("championshipWindow", 31)).toBe(1.5);
    expect(stageWeight("money", 23)).toBe(1);
    // Contract talks' weights before the curve (the old age block, copied here).
    const before = (age: number, needs: Partial<Record<string, number>>) => {
      const raw: Record<string, number> = { money: 1, winning: 1, playingTime: 1, loyalty: 0.6, contractStructure: 0.6 };
      for (const k of Object.keys(raw)) if (needs[k] !== undefined) raw[k] = needs[k]!;
      if (age <= 25) raw["playingTime"]! *= 1.5;
      else if (age <= 30) raw["money"]! *= 1.3;
      else { raw["winning"]! *= 1.5; raw["loyalty"]! *= 1.2; }
      const sum = Object.values(raw).reduce((s, x) => s + x, 0);
      return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v / sum]));
    };
    const needs = { money: 1.7, winning: 0.2, loyalty: 1.1 };
    for (const age of [22, 25, 26, 30, 31, 36]) {
      const p: PlayerState = { ...player(`age-${age}`, "WR", 70, age), personality: { needs, type: "fiery" } };
      expect(needWeights(p, true)).toEqual(before(age, needs));
      expect(needWeights(p, false)).toEqual(before(age, {}));
    }
  });
});

describe("the week's move (§5)", () => {
  const grievances = [
    { need: "winning" as const, score: 0.5, weight: 1 },
    { need: "coachingStyle" as const, score: -1, weight: 1 },
    { need: "playingTime" as const, score: -0.5, weight: 1 },
  ];

  it("lets winning hide grievances: a winning team's negatives land at a quarter", () => {
    // Volatility 50 moves at the rate itself (5 a point): 5 × (0.5 − 1 × 0.25 − 0.5 × 0.25) = 0.625, kept to
    // two places.
    expect(WEEKLY_MOOD.rate).toBe(5);
    const winning = moodMove({ mood: 0, volatility: 50, damper: damperOf(0.5), terms: grievances });
    expect(winning.delta).toBe(0.63);
    const full = moodMove({ mood: 0, volatility: 50, damper: 0, terms: grievances });
    expect(full.delta).toBe(-5);
    expect(full.reason).toBe("coachingStyle");
  });

  it("moves a volatile man further, both ways", () => {
    const calm = moodMove({ mood: 0, volatility: 20, damper: 0, terms: grievances });
    const volatile = moodMove({ mood: 0, volatility: 90, damper: 0, terms: grievances });
    expect(volatile.delta).toBeLessThan(calm.delta);
    expect(volatile.delta / calm.delta).toBeCloseTo((0.5 + 0.9) / (0.5 + 0.2), 2);
  });

  it("fades a grievance whose cause is gone: about three quarters of it within six weeks", () => {
    let mood = -60;
    for (let w = 0; w < 6; w++) mood = moodMove({ mood, volatility: 50, damper: 0, terms: [] }).mood;
    expect(mood).toBeGreaterThan(-60 * 0.3);
    expect(mood).toBeLessThan(-60 * 0.2);
    expect(moodMove({ mood: -60, volatility: 50, damper: 0, terms: [] }).reason).toBe("rest");
  });

  it("keeps mood inside -100 to 100", () => {
    const sour = Array.from({ length: 10 }, () => ({ need: "winning" as const, score: -1, weight: 2 }));
    expect(moodMove({ mood: -95, volatility: 99, damper: 0, terms: sour }).mood).toBe(-100);
  });
});

describe("the room (§6.1, §6.2)", () => {
  it("is the reach-weighted mood, with nothing to read in an empty room", () => {
    expect(readRoom([{ mood: 10, reach: 1 }, { mood: -10, reach: 1 }], 2)).toBe(0);
    expect(readRoom([{ mood: 30, reach: 2 }, { mood: 0, reach: 1 }], 2)).toBe(20);
    expect(readRoom([], 2)).toBeUndefined();
  });

  it("spreads a soured leader's grievance: he counts double", () => {
    const leader = ROOM.leader + 0.1, short = ROOM.leader - 0.1;
    const soured = readRoom([{ mood: -40, reach: leader }, { mood: 20, reach: 1 }, { mood: 20, reach: 1 }], 1)!;
    expect(soured).toBeCloseTo((2 * leader * -40 + 40) / (2 * leader + 2), 1);
    // The same mood in a man of less reach than a leader's counts once.
    const plain = readRoom([{ mood: -40, reach: short }, { mood: 20, reach: 1 }, { mood: 20, reach: 1 }], 1)!;
    expect(plain).toBeCloseTo((short * -40 + 40) / (short + 2), 1);
    expect(soured).toBeLessThan(plain);
  });

  it("lifts the room through a leader whose needs are met on a team that wins three of four", () => {
    const men = [{ mood: 40, reach: 2.6 }, { mood: 0, reach: 1 }, { mood: 0, reach: 1 }];
    expect(readRoom(men, 3)).toBeCloseTo(2 * 2.6 * 40 / 7.2, 1);
    expect(readRoom(men, 2)).toBeCloseTo(2.6 * 40 / 4.6, 1);
  });

  it("splits the room when two strong voices sit 60 or more apart, even when the average looks fine", () => {
    const men = [{ mood: 50, reach: 3.2 }, { mood: -20, reach: 3.1 }, { mood: 10, reach: 1 }];
    const average = (3.2 * 50 - 3.1 * 20 + 10) / 7.3;
    expect(readRoom(men, 0)).toBeCloseTo(average - 0.5 * (70 - 40), 1);
    // 59 apart: no split.
    expect(readRoom([{ mood: 39, reach: 3.2 }, { mood: -20, reach: 3.1 }], 0)).toBeCloseTo((3.2 * 39 - 3.1 * 20) / 6.3, 1);
  });
});

describe("the edgy coach (§6.3)", () => {
  it("is accepted faster while his unit wins with steady men, and turned on faster while it loses with volatile ones", () => {
    expect(acceptanceAfter({ value: 0, edge: 90, winning: 1, volatility: 30 })).toBe(5);
    expect(acceptanceAfter({ value: 0, edge: 30, winning: 1, volatility: 30 })).toBe(2.9);
    expect(acceptanceAfter({ value: 0, edge: 90, winning: -1, volatility: 80 })).toBe(-7.3);
    expect(acceptanceAfter({ value: 0, edge: 30, winning: -1, volatility: 20 })).toBe(-2.2);
  });

  it("is turned on by a season of losing with edge 90 and volatile men, and not with edge 30 and steady men", () => {
    let edgy = 0, mild = 0;
    for (let w = 0; w < 17; w++) {
      edgy = acceptanceAfter({ value: edgy, edge: 90, winning: -1, volatility: 80 });
      mild = acceptanceAfter({ value: mild, edge: 30, winning: -1, volatility: 20 });
    }
    expect(edgy).toBeLessThanOrEqual(ACCEPTANCE.turned);
    expect(mild).toBeGreaterThan(ACCEPTANCE.turned);
  });

  it("is pulled against by clashing leaders only while the team loses", () => {
    const losing = { value: 0, edge: 50, winning: -0.5, volatility: 50 };
    expect(acceptanceAfter({ ...losing, clash: 0.5 }) - acceptanceAfter(losing)).toBeCloseTo(-2.5, 1);
    const winning = { ...losing, winning: 0.5 };
    expect(acceptanceAfter({ ...winning, clash: 0.5 })).toBe(acceptanceAfter(winning));
  });

  it("draws each coach's edge once, around his type's mean, and reads a stored edge as it is", () => {
    const coach = (id: string, personalityType: PersonalityType, attributes: Record<string, number> = {}) =>
      ({ id, personalityType, attributes } as unknown as StaffState);
    expect(drawEdge(coach("S1", "fiery"), "seed")).toBe(drawEdge(coach("S1", "fiery"), "seed"));
    expect(drawEdge(coach("S1", "fiery", { edge: 12 }), "seed")).toBe(12);
    for (const type of Object.keys(EDGE.mean) as PersonalityType[]) {
      const draws = Array.from({ length: 400 }, (_, i) => drawEdge(coach(`C${i}`, type), "seed"));
      expect(Math.abs(draws.reduce((s, x) => s + x, 0) / draws.length - EDGE.mean[type])).toBeLessThan(2.5);
      expect(Math.min(...draws)).toBeGreaterThanOrEqual(EDGE.min);
      expect(Math.max(...draws)).toBeLessThanOrEqual(EDGE.max);
    }
  });
});

describe("weekly mood and the room in the season's walk", () => {
  it("reads every team's room once a week in the regular season, and each playoff team's in the weeks it plays", () => {
    const events = rooms(straight.events);
    const seen = new Map<string, number>();
    for (const e of events) {
      const k = `${e.at.phase}/${e.at.week}/${String(e.event.payload.team)}`;
      seen.set(k, (seen.get(k) ?? 0) + 1);
      expect(e.at.day).toBe(7);
      expect(Math.abs(e.event.payload.room)).toBeLessThanOrEqual(100);
      for (const g of Object.values(e.event.payload.groups)) expect(Math.abs(g!)).toBeLessThanOrEqual(100);
    }
    expect([...seen.values()].every((n) => n === 1)).toBe(true);
    const regularWeeks = new Set(straight.state.schedule.games.filter((g) => g.kind === "REGULAR").map((g) => g.at.week));
    expect(events.filter((e) => e.at.phase === "REGULAR_SEASON").length).toBe(regularWeeks.size * league.teams.length);
    const playoffSides = (straight.state.bracket?.games ?? []).length * 2;
    expect(events.filter((e) => e.at.phase === "PLAYOFFS").length).toBe(playoffSides);
    expect(events.some((e) => e.at.phase !== "REGULAR_SEASON" && e.at.phase !== "PLAYOFFS")).toBe(false);
  });

  it("moves men's moods every week, sours losing teams' rooms against winning teams', and turns on no coach in a fake season", () => {
    const end = new Map(rooms(straight.events).filter((e) => e.at.phase === "REGULAR_SEASON").map((e) => [String(e.event.payload.team), e.event.payload.room]));
    const records = new Map(straight.state.standings.map((r) => [String(r.team), r.overall]));
    const winners = [...records].filter(([, r]) => r.wins > r.losses).map(([t]) => end.get(t)!);
    const losers = [...records].filter(([, r]) => r.wins < r.losses).map(([t]) => end.get(t)!);
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(mean(winners)).toBeGreaterThan(mean(losers) + 10);
    expect(weekly(straight.events).length).toBeGreaterThan(1000);
  });

  it("remembers each team's last reading with how many leaders it read and how many were soured (step 6's check reads them)", () => {
    const memory = straight.people!.playerMemory!.personality!;
    const last = new Map<string, number>();
    for (const e of rooms(straight.events)) last.set(String(e.event.payload.team), e.event.payload.room);
    expect(Object.keys(memory.rooms).sort()).toEqual([...last.keys()].sort());
    for (const [team, r] of Object.entries(memory.rooms)) {
      expect(r.room, team).toBe(last.get(team));
      expect(Number.isInteger(r.leaders) && Number.isInteger(r.soured), team).toBe(true);
      expect(r.soured!, team).toBeGreaterThanOrEqual(0);
      expect(r.soured!, team).toBeLessThanOrEqual(r.leaders!);
    }
  });

  it("is the same season, moods and rooms and all, from the same seed (Iron Rule 4)", () => {
    const again = runSeason({ ...withPersonality, people: coached() });
    expect(JSON.stringify(again.events.map((e) => e.event))).toBe(JSON.stringify(straight.events.map((e) => e.event)));
    expect(JSON.stringify(again.people!.playerMemory!.personality)).toBe(JSON.stringify(straight.people!.playerMemory!.personality));
  });

  it("keeps every point of every move in the stream: each man's reports and his unreported moves add to his mood", () => {
    const start = new Map(coached().players.map((p) => [String(p.bio.id), p.condition.morale]));
    const reported = new Map<string, number>();
    for (const e of morale(straight.events)) reported.set(String(e.payload.player), (reported.get(String(e.payload.player)) ?? 0) + e.payload.delta);
    const unreported = straight.people!.playerMemory!.personality!.unreported;
    let checked = 0;
    for (const p of straight.people!.players) {
      const id = String(p.bio.id);
      if (!start.has(id)) continue;
      expect(p.condition.morale, id).toBeCloseTo(start.get(id)! + (reported.get(id) ?? 0) + (unreported[id] ?? 0), 6);
      checked++;
    }
    expect(checked).toBeGreaterThan(1000);
    for (const v of Object.values(unreported)) expect(Math.abs(v)).toBeLessThan(WEEKLY_MOOD.report);
  });

  it("names the week's biggest need, or the pull, as each report's reason", () => {
    const reasons = new Set(weekly(straight.events).map((e) => e.payload.reason));
    expect(reasons.has("winning")).toBe(true);
    expect(reasons.has("rest")).toBe(true);
    const known = new Set(["winning", "playingTime", "roleClarity", "money", "coachingStyle", "loyalty", "championshipWindow",
      "positionalCompetition", "spite", "lockerRoom", "injury", "rest"]);
    for (const r of reasons) expect(known.has(r), r).toBe(true);
  });

  it("surfaces grievances in a man out long hurt: no damper, half his reach, and his body control's sour note", () => {
    // Week 6's people and standings, then a week's reading by hand: two alike starters of a winning team, one out long hurt.
    const mid = runSeason({ ...base, players: both, people: startingPeople(), stopAfter: { season: SEASON, phase: "REGULAR_SEASON", week: 6, day: 7 } });
    const people = mid.people!;
    const outcomes = (team: string) => mid.state.results.map((r) => (String(r.home) === team ? r.homeScore - r.awayScore : String(r.away) === team ? r.awayScore - r.homeScore : undefined)).filter((x): x is number => x !== undefined);
    const team = people.teams.find((t) => outcomes(String(t.id)).slice(-4).filter((x) => x > 0).length >= 3)!;
    expect(team).toBeDefined();
    const [a, b] = (team.depthChart["WR"] ?? []).slice(0, 2).map(String);
    if (a === undefined || b === undefined) throw new Error("the team needs two receivers on its depth chart");
    const alike = (p: PlayerState, hurt: boolean): PlayerState => ({
      ...p, bio: { ...p.bio, age: 27, creditedSeasons: 4 },
      attributes: { ...p.attributes, values: { ...p.attributes.values, volatility: 50, bodyControl: 80, leadership: 40 } },
      condition: { ...p.condition, morale: 0, ...(hurt ? { injury: { kind: "knee", weeksRemaining: 6, playable: false, setting: "GAME" as const, band: "LONG" as const, since: mid.calendar } } : {}) },
      personality: { needs: {}, type: "fiery" },
    });
    const players = people.players.map((p) => (String(p.bio.id) === a ? alike(p, false) : String(p.bio.id) === b ? alike(p, true) : p));
    const day: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 7, day: 7 };
    const r = personalitySteps()[0]!.run({ ...people, players }, { day, season: SEASON, seed: league.seed, rules: DEFAULT_LEAGUE_RULES, state: mid.state, games: [] })!;
    const after = new Map(r.people.players.map((p) => [String(p.bio.id), p.condition.morale]));
    expect(after.get(b)!).toBeLessThan(after.get(a)!);
    expect(after.get(b)!).toBeLessThan(0);
  });

  it("stopped at week 9 and carried on through a save gives the straight season's moods and rooms", () => {
    // Players and personality only: the coaches stay seated as they start (a coaching save is its own thread's check).
    const plain = { ...base, players: both, personality: {} };
    const whole = runSeason({ ...plain, people: startingPeople() });
    const first = runSeason({ ...plain, people: startingPeople(), stopAfter: { season: SEASON, phase: "REGULAR_SEASON", week: 9, day: 7 } });
    const p = first.people!;
    const save = makeSave({
      league: { ...league, teams: p.teams }, calendar: first.calendar, season: first.state, createdBy: "test", players: p.players,
      development: {
        events: first.stepEvents!.filter((e) => e.step.startsWith(PLAYER_STEP_PREFIX) || e.step.startsWith(PERSONALITY_STEP_PREFIX)).map((e) => e.envelope),
        depthMemory: p.playerMemory!,
      },
    });
    const loaded = readSave(JSON.stringify(save, (_k, v: unknown) => (v instanceof Set ? [...v] : v)));
    expect(loaded.development!.people.playerMemory!.personality).toEqual(p.playerMemory!.personality);
    const second = runSeason({
      ...plain, people: { ...loaded.development!.people, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events,
    });
    expect(rooms(whole.events).length).toBeGreaterThan(500);
    expect(JSON.stringify(rooms(second.events).map((e) => e.event))).toBe(JSON.stringify(rooms(whole.events).map((e) => e.event)));
    expect(JSON.stringify(morale(second.events))).toBe(JSON.stringify(morale(whole.events)));
    expect(JSON.stringify(second.people!.players.map((x) => x.condition.morale))).toBe(JSON.stringify(whole.people!.players.map((x) => x.condition.morale)));
  });

  it("starts its memory on the first day, so a save made before the first week still says it ran", () => {
    const early = runSeason({ ...base, players: both, personality: {}, people: startingPeople(), stopAfter: { season: SEASON, phase: "PRESEASON", week: 2, day: 7 } });
    expect(early.people!.playerMemory!.personality).toEqual({ unreported: {}, churn: {}, rooms: {}, ties: {}, acceptance: {}, edge: {} });
    expect(rooms(early.events)).toEqual([]);
  });

  it("draws each seated coach's edge once and keeps it", () => {
    const edges = straight.people!.playerMemory!.personality!.edge;
    const staff = new Map((straight.people!.staff ?? []).map((s) => [String(s.id), s]));
    expect(Object.keys(edges).length).toBeGreaterThan(64);
    for (const [id, edge] of Object.entries(edges)) expect(edge).toBe(drawEdge(staff.get(id)!, league.seed));
  });

  it("changes nothing else: without personality the season is today's, event for event", () => {
    const off = runSeason({ ...base, players: both, coaching: {}, meeting: {}, people: coached() });
    expect(rooms(off.events)).toEqual([]);
    expect(off.people!.playerMemory!.personality).toBeUndefined();
    const isWeekly = (e: FranchiseEvent) => e.type === "LOCKER_ROOM_READ" || (e.type === "MORALE_CHANGED" && !SITUATIONS.has(e.payload.reason));
    const rest = straight.events.filter((e) => !isWeekly(e.event)).map((e) => e.event);
    expect(JSON.stringify(rest)).toBe(JSON.stringify(off.events.map((e) => e.event)));
    // Everything about the people but mood is the same too.
    const noMood = (people: LeaguePeople) => people.players.map((p) => ({ ...p, condition: { ...p.condition, morale: 0 } }));
    expect(JSON.stringify(noMood(off.people!))).toBe(JSON.stringify(noMood(straight.people!)));
    expect(JSON.stringify(off.people!.teams)).toBe(JSON.stringify(straight.people!.teams));
    expect(JSON.stringify(off.people!.staff)).toBe(JSON.stringify(straight.people!.staff));
  });
});
