/**
 * ADR-105 §10.1 (build step 7): players against an assistant, and coordinators let go in season, with
 * `personality: { complaints: true }` and the coaches' steps:
 *  1. how a unit plays against its men: its place by points a game, its men's by the talent on the depth chart;
 *  2. the weekly step's count: readings in a row at the line or below, over again with a new man or a new season; a case
 *     needs that count, soured leaders and a unit below its men, and waits after an answer;
 *  3. the head coach's answer moves as §10.1 says: his view of the man, his own seat's heat, his edge (only when the
 *     players ask), how far below its men the unit plays, and his read of the man's work, drawn once a season;
 *  4. the step: a complaint and its answer; given up, the coordinator goes and the best position coach on that side takes
 *     the seat, the men who went feel heard and his friends on the staff hold it against the coach; backed, he remembers it
 *     and the men who went are worse for it; not again for a while; one coordinator a week;
 *  5. nobody asking: only a unit far below its men, by a small chance;
 *  6. who is left out: the user's team, an interim in the season he took over, the weeks nobody is fired in, the special
 *     teams' coordinator;
 *  7. in the season's walk: the same twice, every firing whole; stopped and carried on through a save, the straight walk;
 *     off (absent, or false), today's walk, event for event; and it needs the coaches' steps.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps,
  type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type SeasonState, type StaffState, type Team,
} from "@ff/contracts";
import {
  COMPLAINT, MIDSEASON, PERSONALITY_STEP_PREFIX, PLAYER_STEP_PREFIX, ROOM, SEATS, buildStaff, checkViews, complaintStep, currentJob, emptyPersonalityMemory,
  fireCoordinators, giveUpChance, goChance, hasCase, interimFor, isInterimContract, keepUnit, makeSave, personalitySteps, readSave, runSeason,
  seatOf, seatRelationships, shortfall, unitPlay, workRead,
  type LeaguePeople, type PersonalityMemory, type UnitMemory,
} from "../src/index.js";
import { emptyMemory } from "../src/players/types.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const RULES = DEFAULT_LEAGUE_RULES;
const at = (week: number, day = 7): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week, day });
const of = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// ─── A league with its coaching staffs and their views ────────────────────────────────────────────

const built = buildStaff(league, { firstSeason: SEASON, historySeasons: 4, lineups: true }).world;
const VIEWS = seatRelationships(built);
const start = startingPeople();
const T = league.teams.map((t) => String(t.id));
const A = T[0]!;
const coachOf = (people: Pick<LeaguePeople, "staff">, team: string, seat: string): StaffState => people.staff!.find((s) => seatOf(s) === seat && String(s.teamId) === team)!;
const teamOf = (people: LeaguePeople, team: string): Team => people.teams.find((t) => String(t.id) === team)!;

/** Points a game each team scores and allows, after `week` games: every team even but those given. */
function stateOf(week: number, points: Readonly<Record<string, { scores?: number; allows?: number; wins?: number }>> = {}): SeasonState {
  const standings = league.teams.map((t, i) => {
    const x = points[String(t.id)] ?? {};
    const wins = x.wins ?? Math.floor(week / 2);
    // A little apart, so the even teams keep one order.
    return { team: t.id, overall: { wins, losses: week - wins, ties: 0 }, pointsFor: week * (x.scores ?? 22 - i / 100), pointsAgainst: week * (x.allows ?? 22 + i / 100) };
  });
  return { season: SEASON, standings, results: [], schedule: { games: [] } } as unknown as SeasonState;
}
const leadersOf = (people: LeaguePeople, team: string, positions: readonly string[]) =>
  people.players.filter((p) => String(p.teamId) === team && positions.includes(p.bio.position)).slice(0, 3).map((p) => String(p.bio.id));
const against = (coach: StaffState, o: Partial<UnitMemory> = {}): UnitMemory => ({ coach: String(coach.id), season: SEASON, low: COMPLAINT.weeks, leaders: [], ...o });

/** The league in season, the first team's offense against its coordinator unless told, its head coach's view of the man set. */
function world(o: { unit?: Partial<UnitMemory>; seat?: "OC" | "DC"; view?: number; edge?: number; memory?: Partial<PersonalityMemory>; both?: boolean } = {}): LeaguePeople {
  const people: LeaguePeople = { ...start, staff: built.staff, coaching: { world: built, relationships: VIEWS } };
  const seat = o.seat ?? "OC";
  const hc = coachOf(people, A, "HEAD_COACH");
  const unit = (s: "OC" | "DC"): UnitMemory => against(coachOf(people, A, s), { leaders: leadersOf(people, A, s === "OC" ? ["WR", "LT"] : ["CB", "MLB"]), ...o.unit });
  const views = VIEWS.map((v) => (o.view !== undefined && v.from === hc.id && "staff" in v.of && v.of.staff === coachOf(people, A, seat).id ? { ...v, score: o.view } : v));
  return {
    ...people, coaching: { world: built, relationships: views },
    playerMemory: { ...emptyMemory(), personality: {
      ...emptyPersonalityMemory(), edge: { [String(hc.id)]: o.edge ?? 50 }, units: { [A]: o.both ? { OC: unit("OC"), DC: unit("DC") } : { [seat]: unit(seat) } }, ...o.memory,
    } },
  };
}
/** The first team scores the least in the league, or allows the most, its men the league's ordinary: it plays far below them. */
const POOR = { [A]: { scores: 5, allows: 45, wins: 1 } };
const ctxAt = (week: number, state: SeasonState, seed = "complaints", day = 7) => ({ day: at(week, day), season: SEASON, seed, rules: RULES, state, games: [] });
const step = (people: LeaguePeople, week = 8, o: { state?: SeasonState; seed?: string; day?: number; user?: string } = {}) =>
  complaintStep(o.user === undefined ? {} : { context: { userTeam: league.teams.find((t) => String(t.id) === o.user)!.id } })
    .run(people, ctxAt(week, o.state ?? stateOf(week, POOR), o.seed, o.day));
/** The answers over many seeds: each run where they went to him. */
const answers = (people: LeaguePeople, n = 200, week = 8, o: Parameters<typeof step>[2] = {}) =>
  Array.from({ length: n }, (_, i) => step(people, week, { ...o, seed: `complaints-${i}` })).filter((r): r is NonNullable<typeof r> => r !== undefined && of(r.events, "UNIT_COMPLAINT").length > 0);
const firedShare = (rs: ReturnType<typeof answers>) => mean(rs.map((r) => (of(r.events, "UNIT_COMPLAINT")[0]!.payload.answer === "FIRED" ? 1 : 0)));

// ─── 1. How a unit plays against its men ──────────────────────────────────────────────────────────

describe("how a unit plays against its men (§10.1)", () => {
  it("reads its place by points a game, a bye week or not, and its men's by their talent", () => {
    const [best, worst] = [T[3]!, T[5]!];
    const state = stateOf(6, { [best]: { scores: 40, allows: 3 }, [worst]: { scores: 3, allows: 40 } });
    const plays = unitPlay(state, start.teams, start.players);
    expect(plays.size).toBe(T.length);
    expect(plays.get(best)!.OC.place).toBe(0);
    expect(plays.get(best)!.DC.place).toBe(0);
    expect(plays.get(worst)!.OC.place).toBe(1);
    expect(plays.get(worst)!.DC.place).toBe(1);
    // Half the games at the same points a game changes no place, only how much they tell.
    const bye = { ...state, standings: state.standings.map((r) => (String(r.team) === best ? { ...r, overall: { wins: 1, losses: 2, ties: 0 }, pointsFor: r.pointsFor / 2, pointsAgainst: r.pointsAgainst / 2 } : r)) };
    expect(plays.get(best)!.OC.games).toBe(6);
    expect(unitPlay(bye, start.teams, start.players).get(best)!.OC).toEqual({ ...plays.get(best)!.OC, games: 3 });
    // Better men, a better place for them: the unit is expected to do more, so it falls further short.
    const starters = new Set(["QB", "WR", "LT", "RB"].flatMap((pos) => (teamOf(start, worst).depthChart[pos as "QB"] ?? []).map(String)));
    const better = start.players.map((p) => (starters.has(String(p.bio.id)) ? { ...p, attributes: { ...p.attributes, values: Object.fromEntries(Object.keys(p.attributes.values).map((k) => [k, 95])) } } : p));
    const after = unitPlay(state, start.teams, better).get(worst)!;
    expect(after.OC.men).toBe(0);
    expect(after.DC).toEqual(plays.get(worst)!.DC);
    expect(shortfall("OC", after.OC)).toBeGreaterThan(shortfall("OC", plays.get(worst)!.OC));
  });

  it("trusts a unit's points more the more games they cover, and an offense's sooner than a defense's (real games, 2013-25)", () => {
    const gap = (games: number) => ({ place: 1, men: 0, games });
    expect(shortfall("OC", gap(COMPLAINT.tells.OC))).toBeCloseTo(0.5, 10);
    expect(shortfall("DC", gap(COMPLAINT.tells.DC))).toBeCloseTo(0.5, 10);
    expect(shortfall("OC", gap(12))).toBeGreaterThan(shortfall("OC", gap(4)));
    expect(shortfall("OC", gap(8))).toBeGreaterThan(shortfall("DC", gap(8)));
    expect(shortfall("OC", { place: 0.2, men: 0.6, games: 8 })).toBeLessThan(0);
  });

  it("expects less of a unit whose best men are hurt", () => {
    const team = teamOf(start, A);
    const down = new Set((["QB", "WR", "LT"] as const).map((pos) => String(team.depthChart[pos]![0])));
    const hurt = { ...team, depthChart: Object.fromEntries(Object.entries(team.depthChart).map(([pos, ids]) => [pos, ids!.filter((x) => !down.has(String(x)))])) };
    const men = (t: Team) => unitPlay(stateOf(6), start.teams.map((x) => (x.id === t.id ? t : x)), start.players).get(A)!.OC.men;
    expect(men(hurt)).toBeGreaterThan(men(team));
  });
});

// ─── 2. The count, and the case ───────────────────────────────────────────────────────────────────

describe("the unit's count and its case", () => {
  const read = (value: number, coach = "c1", leaders: string[] = ["x"]) => ({ value, coach, leaders });

  it("counts the readings in a row at the line or below, and starts over above it, with a new man or in a new season", () => {
    let u = keepUnit(undefined, SEASON, read(COMPLAINT.line));
    u = keepUnit(u, SEASON, read(COMPLAINT.line - 10));
    expect(u).toEqual({ coach: "c1", season: SEASON, low: 2, leaders: ["x"] });
    expect(keepUnit(u, SEASON, read(COMPLAINT.line + 0.1)).low).toBe(0);
    expect(keepUnit(u, SEASON, read(COMPLAINT.line, "c2")).low).toBe(1);
    expect(keepUnit(u, SEASON + 1, read(COMPLAINT.line)).low).toBe(1);
    const told = { ...u, answered: 7 };
    expect(keepUnit(told, SEASON, read(COMPLAINT.line, "c1", ["y"]))).toEqual({ coach: "c1", season: SEASON, low: 3, leaders: ["y"], answered: 7 });
    expect(keepUnit(told, SEASON, read(COMPLAINT.line, "c2")).answered).toBeUndefined();
    expect(keepUnit(told, SEASON + 1, read(COMPLAINT.line)).answered).toBeUndefined();
  });

  it("needs the whole count, a soured leader and a unit below its men, and waits after an answer", () => {
    const u: UnitMemory = { coach: "c1", season: SEASON, low: COMPLAINT.weeks, leaders: ["x"] };
    const poor = { place: 0.9, men: 0.4, games: 8 };
    expect(hasCase("OC", u, poor, 8)).toBe(true);
    expect(hasCase("OC", { ...u, low: COMPLAINT.weeks - 1 }, poor, 8)).toBe(false);
    expect(hasCase("OC", { ...u, leaders: [] }, poor, 8)).toBe(false);
    expect(hasCase("OC", u, { place: 0.9, men: 0.9, games: 8 }, 8)).toBe(false);
    expect(hasCase("OC", { ...u, answered: 6 }, poor, 6 + COMPLAINT.again - 1)).toBe(false);
    expect(hasCase("OC", { ...u, answered: 6 }, poor, 6 + COMPLAINT.again)).toBe(true);
    expect(goChance(0)).toBe(0);
    expect(goChance(1)).toBeCloseTo(COMPLAINT.go, 10);
    expect(goChance(3)).toBeGreaterThan(goChance(2));
    expect(goChance(30)).toBeLessThanOrEqual(1);
  });
});

// ─── 3. The head coach's answer ───────────────────────────────────────────────────────────────────

describe("the head coach's answer", () => {
  const typical = { asked: true, view: 0, politics: 50, heat: 0.2, edge: 50, short: 0.2, worth: 8, eye: 50, left: 0.5 };

  it("moves with his view of the man, the man's politics, his own seat's heat, how the unit plays, the man's work and the season left", () => {
    const p = giveUpChance(typical);
    expect(p).toBeGreaterThan(0);
    expect(p).toBeLessThan(1);
    expect(giveUpChance({ ...typical, view: 60 })).toBeLessThan(p);
    expect(giveUpChance({ ...typical, view: -60 })).toBeGreaterThan(p);
    expect(giveUpChance({ ...typical, politics: 90 })).toBeLessThan(p);
    expect(giveUpChance({ ...typical, heat: 0.9 })).toBeGreaterThan(p);
    expect(giveUpChance({ ...typical, short: 0.8 })).toBeGreaterThan(p);
    expect(giveUpChance({ ...typical, worth: -10 })).toBeGreaterThan(p);
    // A change in week 5 has the season to pay; one in week 15 hardly any of it.
    expect(giveUpChance({ ...typical, left: 0.7 })).toBeGreaterThan(p);
    expect(giveUpChance({ ...typical, left: 0.2 })).toBeLessThan(p);
  });

  it("a hard man gives in to his players less, and his edge says nothing when nobody asks", () => {
    expect(giveUpChance({ ...typical, edge: 90 })).toBeLessThan(giveUpChance({ ...typical, edge: 10 }));
    const alone = { ...typical, asked: false };
    expect(giveUpChance({ ...alone, edge: 90 })).toBe(giveUpChance({ ...alone, edge: 10 }));
    expect(giveUpChance(alone)).toBeLessThan(giveUpChance(typical));
  });

  it("leans on his read of the man's work the more, the better he judges people", () => {
    const [good, poor] = [{ ...typical, eye: 85 }, { ...typical, eye: 15 }];
    expect(giveUpChance({ ...good, worth: 15 })).toBeLessThan(giveUpChance({ ...poor, worth: 15 }));
    expect(giveUpChance({ ...good, worth: -15 })).toBeGreaterThan(giveUpChance({ ...poor, worth: -15 }));
    expect(giveUpChance({ ...good, worth: 0 })).toBe(giveUpChance({ ...poor, worth: 0 }));
  });

  it("reads a man's work once a season, closer to the truth the better he judges people", () => {
    const people = world();
    const hc = coachOf(people, A, "HEAD_COACH"), oc = coachOf(people, A, "OC");
    const judge = (te: number, id: string): StaffState => ({ ...hc, id: `${id}` as StaffState["id"], attributes: { ...hc.attributes, talentEvaluation: te } });
    expect(workRead(hc, oc, "OC", SEASON, "s")).toBe(workRead(hc, oc, "OC", SEASON, "s"));
    expect(workRead(hc, oc, "OC", SEASON, "s")).not.toBe(workRead(hc, oc, "OC", SEASON + 1, "s"));
    const many = (te: number) => Array.from({ length: 400 }, (_, i) => workRead(judge(te, `hc-${i}`), oc, "OC", SEASON, "s"));
    const sd = (xs: readonly number[]) => Math.sqrt(mean(xs.map((x) => (x - mean(xs)) ** 2)));
    expect(sd(many(90))).toBeLessThan(sd(many(20)));
  });
});

// ─── 4. The step: they go to him, and he answers ──────────────────────────────────────────────────

describe("the complaint and its answer", () => {
  it("is a coach's call by the computer, about the unit's own coordinator, and only of a unit with a case", () => {
    const people = world();
    const rs = answers(people);
    expect(rs.length).toBeGreaterThan(40);
    for (const r of rs) {
      const [e, ...more] = of(r.events, "UNIT_COMPLAINT");
      expect(more).toEqual([]);
      expect(e!.payload).toMatchObject({ team: teamOf(people, A).id, seat: "OC", coach: coachOf(people, A, "OC").id, authority: "COACH", decidedBy: "NPC" });
    }
    const share = firedShare(rs);
    expect(share).toBeGreaterThan(0);
    expect(share).toBeLessThan(1);
    // Nothing to say: happy leaders, too few weeks, or a unit that plays as its men should.
    expect(answers(world({ unit: { leaders: [] } }), 60)).toEqual([]);
    expect(answers(world({ unit: { low: COMPLAINT.weeks - 1 } }), 60)).toEqual([]);
    expect(answers(people, 60, 8, { state: stateOf(8, { [A]: { scores: 40 } }) })).toEqual([]);
  });

  it("given up: he goes, the best position coach on that side takes the seat, and the men who went feel heard", () => {
    const people = world({ view: -90 });
    const r = answers(people).find((x) => of(x.events, "UNIT_COMPLAINT")[0]!.payload.answer === "FIRED")!;
    const oc = coachOf(people, A, "OC");
    const next = r.people;
    expect(r.events.map((e) => e.type).filter((t) => t === "UNIT_COMPLAINT" || t.startsWith("STAFF_"))).toEqual(["UNIT_COMPLAINT", "STAFF_DEPARTED", "STAFF_HIRED"]);
    expect(of(r.events, "STAFF_DEPARTED")[0]!.payload).toEqual({ staff: oc.id, team: teamOf(people, A).id, reason: "FIRED" });
    const seated = coachOf(next, A, "OC");
    expect(of(r.events, "STAFF_HIRED")[0]!.payload).toEqual({ staff: seated.id, team: teamOf(people, A).id, role: "OC" });
    const best = interimFor(built, teamOf(people, A), "OC");
    if (best) expect(seated.id).toBe(best.id);
    expect(next.staff).toBe(next.coaching!.world.staff);
    expect(next.coaching!.world.contracts.some((c) => c.staff === seated.id && c.terminated === undefined && isInterimContract(c))).toBe(true);
    expect(currentJob(next.staff!.find((s) => s.id === oc.id)!)).toBeUndefined();
    for (const seat of SEATS) expect(next.staff!.filter((s) => seatOf(s) === seat && String(s.teamId) === A), seat).toHaveLength(1);
    checkViews(next.coaching!.relationships!, next.coaching!.world);
    const went = people.playerMemory!.personality!.units![A]!.OC!.leaders;
    for (const id of went) expect(next.players.find((p) => String(p.bio.id) === id)!.condition.morale).toBe(COMPLAINT.heard);
    expect(of(r.events, "MORALE_CHANGED").map((e) => String(e.payload.player)).sort()).toEqual([...went].sort());
    // Nothing it was handed is changed.
    expect(coachOf(people, A, "OC")).toBe(oc);
    expect(people.playerMemory!.personality!.units![A]!.OC!.answered).toBeUndefined();
  });

  it("backed: the coordinator remembers it, the men who went are worse for it, and they wait before they go again", () => {
    const people = world({ view: 90 });
    const r = answers(people).find((x) => of(x.events, "UNIT_COMPLAINT")[0]!.payload.answer === "BACKED")!;
    const hc = coachOf(people, A, "HEAD_COACH"), oc = coachOf(people, A, "OC");
    const view = (p: LeaguePeople) => p.coaching!.relationships!.find((v) => v.from === oc.id && "staff" in v.of && v.of.staff === hc.id)!.score;
    expect(view(r.people)).toBe(view(people) + 5);
    expect(of(r.events, "RELATIONSHIP_CHANGED")[0]!.payload).toMatchObject({ from: oc.id, delta: 5, cause: "BACKED_IN_CLASH" });
    expect(of(r.events, "STAFF_DEPARTED")).toEqual([]);
    expect(r.people.staff).toBe(people.staff);
    const unit = r.people.playerMemory!.personality!.units![A]!.OC!;
    expect(unit.answered).toBe(8);
    for (const id of unit.leaders) expect(r.people.players.find((p) => String(p.bio.id) === id)!.condition.morale).toBe(COMPLAINT.unheard);
    // Still rejecting him, they do not go again the next weeks.
    expect(answers(r.people, 60, 8 + COMPLAINT.again - 1)).toEqual([]);
    expect(answers(r.people, 60, 8 + COMPLAINT.again).length).toBeGreaterThan(0);
  });

  it("backs a man he thinks well of more, and gives him up sooner on the hot seat", () => {
    expect(firedShare(answers(world({ view: 90 })))).toBeLessThan(firedShare(answers(world({ view: -90 }))));
    expect(firedShare(answers(world({ edge: 99 })))).toBeLessThan(firedShare(answers(world({ edge: 1 }))));
  });

  it("keeps a man far better than the assistant behind him the more often, the better he judges people", () => {
    const people = world();
    const hc = coachOf(people, A, "HEAD_COACH"), oc = coachOf(people, A, "OC");
    const next = interimFor(built, teamOf(people, A), "OC")!;
    const judged = (te: number): LeaguePeople => {
      const staff = built.staff.map((s) => (s.id === hc.id ? { ...s, attributes: { ...s.attributes, talentEvaluation: te } }
        : s.id === oc.id ? { ...s, attributes: Object.fromEntries(Object.entries(next.attributes).map(([id, v]) => [id, id === "politics" ? 50 : Math.min(99, v! + 20)])) } : s));
      return { ...people, staff, coaching: { ...people.coaching!, world: { ...built, staff } } };
    };
    expect(firedShare(answers(judged(90)))).toBeLessThan(firedShare(answers(judged(10))) - 0.1);
  });

  it("the men on the staff who thought well of him hold it against the head coach", () => {
    const people = world();
    const hc = coachOf(people, A, "HEAD_COACH"), oc = coachOf(people, A, "OC"), dc = coachOf(people, A, "DC");
    const views = VIEWS.map((v) => (v.from === dc.id && "staff" in v.of && v.of.staff === oc.id ? { ...v, score: 60 } : v));
    const records = new Map(stateOf(8, POOR).standings.map((r) => [String(r.team), r.overall]));
    const r = fireCoordinators({ world: built, season: SEASON, week: 8, at: at(8), records, seed: "s", out: [{ team: hc.teamId!, seat: "OC" }], relationships: { views } });
    const felt = r.events.map((e) => e.event).filter((e): e is Extract<FranchiseEvent, { type: "RELATIONSHIP_CHANGED" }> => e.type === "RELATIONSHIP_CHANGED");
    expect(felt.some((e) => e.payload.from === dc.id && "staff" in e.payload.of && e.payload.of.staff === hc.id && e.payload.cause === "CLOSE_FRIEND_FIRED")).toBe(true);
    expect(r.events.map((e) => e.seq)).toEqual(r.events.map((_, i) => i));
    checkViews(r.relationships!, r.world);
  });

  it("lets at most one coordinator go a week, whoever asks", () => {
    const people = world({ both: true, edge: 1 });
    let one = 0;
    for (let i = 0; i < 200; i++) {
      const n = of(step(people, 8, { seed: `both-${i}` })?.events ?? [], "STAFF_DEPARTED").length;
      expect(n).toBeLessThanOrEqual(1);
      one += n;
    }
    expect(one).toBeGreaterThan(0);
  });
});

// ─── 5. Nobody asking ─────────────────────────────────────────────────────────────────────────────

describe("without a complaint", () => {
  it("a head coach lets a coordinator go only when the unit plays far below its men, and seldom", () => {
    const quiet = world({ unit: { leaders: [], low: 0 }, view: -90 });
    const go = (people: LeaguePeople, state: SeasonState) => Array.from({ length: 1500 }, (_, i) => step(people, 8, { seed: `alone-${i}`, state })).filter((r) => r !== undefined);
    const far = go(quiet, stateOf(8, POOR));
    expect(far.length).toBeGreaterThan(0);
    expect(far.length / 1500).toBeLessThan(COMPLAINT.unasked.scale);
    for (const r of far) {
      expect(of(r!.events, "UNIT_COMPLAINT")).toEqual([]);
      expect(of(r!.events, "STAFF_DEPARTED")).toHaveLength(1);
      expect(of(r!.events, "MORALE_CHANGED")).toEqual([]);
    }
    expect(go(quiet, stateOf(8))).toEqual([]);
  });
});

// ─── 6. Who is left out ───────────────────────────────────────────────────────────────────────────

describe("who is left out", () => {
  it("the user's own team, and the weeks nobody is fired in", () => {
    expect(answers(world(), 60, 8, { user: A })).toEqual([]);
    expect(answers(world(), 60, 8, { user: T[1]! }).length).toBeGreaterThan(0);
    for (const week of [MIDSEASON.firstWeek - 1, RULES.weeksPerSeason - MIDSEASON.quietWeeks + 1]) expect(answers(world(), 60, week)).toEqual([]);
    expect(answers(world(), 60, 8, { day: 3 })).toEqual([]);
  });

  it("an interim in the season he took over, whose unit starts over with him", () => {
    const people = world({ view: -90 });
    const r = answers(people).find((x) => of(x.events, "STAFF_DEPARTED").length > 0)!;
    const interim = coachOf(r.people, A, "OC");
    // His predecessor's count does not follow him, and even one of his own sends nobody.
    expect(answers(r.people, 60, 12)).toEqual([]);
    const memory = r.people.playerMemory!.personality!;
    const soured = { ...r.people, playerMemory: { ...r.people.playerMemory!, personality: { ...memory, units: { [A]: { OC: against(interim, { leaders: memory.units![A]!.OC!.leaders }) } } } } };
    expect(answers(soured, 60, 14)).toEqual([]);
  });

  it("is a step of its own, after the weekly one and before the GMs' tolerances, only when asked", () => {
    const ids = (c: Parameters<typeof personalitySteps>[0]) => personalitySteps(c).map((s) => s.id);
    expect(ids({ complaints: true })).toEqual(["personality:week", "personality:complaints"]);
    expect(ids({ complaints: true, tolerances: { seed: "s" } })).toEqual(["personality:week", "personality:complaints", "personality:character"]);
    expect(ids({ complaints: false })).toEqual(ids({}));
  });
});

// ─── 7. In the season's walk ──────────────────────────────────────────────────────────────────────

describe("in the season's walk", () => {
  /** The players' test league with its staffs, every man of it unhappy, so the units that lose turn on their coaches. */
  function walkPeople(): LeaguePeople {
    const p = startingPeople();
    const loud = (id: string) => /-0$/.test(id);
    return {
      ...p, staff: built.staff, coaching: { world: built },
      players: p.players.map((x) => ({
        ...x, attributes: { ...x.attributes, values: { ...x.attributes.values, volatility: 90, ...(loud(String(x.bio.id)) ? { leadership: 95 } : {}) } }, condition: { ...x.condition, morale: -60 },
      })),
    };
  }
  const walk = { league, season: SEASON, seed: league.seed, resolve, players: { development: true, injuries: true }, coaching: { president: false } } as const;
  const STOP = at(16);
  const MID = at(9, 3);
  const on = runSeason({ ...walk, personality: { complaints: true }, people: walkPeople(), stopAfter: STOP });
  const off = runSeason({ ...walk, personality: {}, people: walkPeople(), stopAfter: STOP });
  const said = (r: typeof on) => r.events.filter((e) => ["UNIT_COMPLAINT", "STAFF_DEPARTED", "STAFF_HIRED"].includes(e.event.type)).map((e) => ({ at: e.at, event: e.event }));
  const complaints = (r: typeof on) => r.events.filter((e) => e.event.type === "UNIT_COMPLAINT") as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "UNIT_COMPLAINT" }> })[];

  it("every complaint comes at a week's end in its weeks, and a coordinator given up goes that day, his seat filled", () => {
    const all = complaints(on);
    expect(all.length).toBeGreaterThan(3);
    for (const c of all) {
      expect(c.at).toMatchObject({ phase: "REGULAR_SEASON", day: 7 });
      expect(c.at.week).toBeGreaterThanOrEqual(MIDSEASON.firstWeek);
      expect(c.at.week).toBeLessThanOrEqual(RULES.weeksPerSeason - MIDSEASON.quietWeeks);
      const gone = on.events.some((e) => e.event.type === "STAFF_DEPARTED" && e.event.payload.staff === c.event.payload.coach && compareStamps(e.at, c.at) === 0);
      expect(gone).toBe(c.event.payload.answer === "FIRED");
    }
    const people = on.people!;
    for (const t of people.teams) for (const seat of SEATS) expect(people.staff!.filter((s) => seatOf(s) === seat && s.teamId === t.id), `${String(t.id)} ${seat}`).toHaveLength(1);
    expect(people.staff).toBe(people.coaching!.world.staff);
    checkViews(people.coaching!.relationships!, people.coaching!.world);
    // The weekly step's count is there for every unit, of the man in the seat now.
    const units = people.playerMemory!.personality!.units!;
    expect(Object.keys(units)).toHaveLength(people.teams.length);
    const reach = ROOM.leader;
    expect(reach).toBeGreaterThan(1);
  });

  it("stopped mid-season and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, personality: { complaints: true }, people: walkPeople(), stopAfter: MID });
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
    expect(loaded.development!.people.playerMemory!.personality!.units).toBeDefined();
    const second = runSeason({
      ...walk, personality: { complaints: true }, people: { ...p, ...loaded.development!.people, freeAgents: p.freeAgents, staff: p.staff!, coaching: p.coaching! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: STOP,
    });
    const later = (r: typeof on) => said(r).filter((e) => compareStamps(e.at, MID) > 0);
    expect(JSON.stringify(later(second))).toBe(JSON.stringify(later(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
    expect(JSON.stringify(second.people!.staff)).toBe(JSON.stringify(on.people!.staff));
  });

  it("switched off, is today's walk, event for event, whether left out or set to false", () => {
    const no = runSeason({ ...walk, personality: { complaints: false }, people: walkPeople(), stopAfter: STOP });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(complaints(off)).toEqual([]);
    expect(off.people!.playerMemory!.personality!.units).toBeUndefined();
  });

  it("needs the coaches' steps", () => {
    const { coaching: _none, ...bare } = walk;
    expect(() => runSeason({ ...bare, personality: { complaints: true }, people: walkPeople(), stopAfter: MID })).toThrow(/coaches' steps/);
  });
});
