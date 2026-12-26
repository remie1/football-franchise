/**
 * ADR-105 §11 (build step 10): off-field marks. The pure rules: a man's hidden risk and how much it matters, the real rates
 * and lengths, his GM's answer and the read behind it, his own team's suspensions, and how his games are counted.
 */
import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, attrId, compareStamps, playerId, staffId,
  type CalendarStamp, type FranchiseEvent, type GameParticipation, type PlayerContract, type PlayerState, type SeasonState, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import { buildLeague, makeSave, moodSteps, personalitySteps, readSave, runSeason, veteranContract, type GameResolver } from "../src/index.js";
import { cutdownStamp } from "../src/draft/reserve.js";
import { reportedMen, suspendedMen } from "../src/personality/didNotReport.js";
import { offFieldStep } from "../src/personality/offFieldStep.js";
import { emptyMemory } from "../src/players/types.js";
import { PLAYER_STEP_PREFIX, emergencySignings, playerWeeks } from "../src/players/steps.js";
import { PERSONALITY_STEP_PREFIX } from "../src/personality/steps.js";
import type { LeaguePeople } from "../src/season/people.js";
import {
  conductChance, drugAgeFactor, gamesFor, gamesForGrave, gamesServed, graveOf, holdOffFieldTolerances, isSuspended, letGoChance, markChance,
  offFieldTolerance, publicImage, readRisk, riskFactor, riskOf, rollRisk, servingMen, OFF_FIELD_TOLERANCE_KEY, RISK_KINDS,
} from "../src/personality/offField.js";
import { OFF_FIELD } from "../src/personality/rates.js";
import { MOOD } from "../src/mood/rates.js";
import { emptyPersonalityMemory, type PersonalityMemory } from "../src/personality/memory.js";
import { tolerancesOf } from "../src/draft/character.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

const stamp = (season: number, phase: CalendarStamp["phase"], week: number, day: number): CalendarStamp => ({ season, phase, week, day });
const mean = (x: readonly number[]) => x.reduce((a, b) => a + b, 0) / x.length;
const risks = Array.from({ length: 4000 }, (_, i) => rollRisk("risk", `P${i}`));

describe("a man's hidden risk", () => {
  it("is his own, the same every time, about the size's mean and spread, within 1 to 99", () => {
    expect(rollRisk("risk", "P7")).toBe(risks[7]);
    expect(rollRisk("other", "P7")).not.toBe(risks[7]);
    expect(mean(risks)).toBeGreaterThan(38.5);
    expect(mean(risks)).toBeLessThan(41.5);
    expect(Math.min(...risks)).toBeGreaterThanOrEqual(1);
    expect(Math.max(...risks)).toBeLessThanOrEqual(99);
  });

  it("averages one over the league, and is worth about eight times the rate from the typical man's to a man suspended before", () => {
    expect(mean(risks.map(riskFactor))).toBeGreaterThan(0.85);
    expect(mean(risks.map(riskFactor))).toBeLessThan(1.15);
    // Whom a mark falls on, by his risk: the next mark's rate among them against the league's.
    const all = risks.map(riskFactor);
    const again = all.reduce((s, x) => s + x * x, 0) / all.reduce((s, x) => s + x, 0) / mean(all);
    expect(again).toBeGreaterThan(5);
    expect(again).toBeLessThan(11);
  });

  it("reads 40 on a man who has none yet", () => {
    expect(riskOf({ attributes: { values: {} } } as unknown as PlayerState)).toBe(OFF_FIELD.risk.mean);
    expect(riskOf({ attributes: { values: { [attrId("offFieldRisk")]: 71 } } } as unknown as PlayerState)).toBe(71);
  });
});

describe("how often a mark comes out", () => {
  it("over a year's weeks adds up to the real league's rate for each kind", () => {
    for (const kind of RISK_KINDS) {
      const year = mean(risks.map((risk) => 52 * markChance(kind, { risk, age: OFF_FIELD.drugAge.age, weeks: 52 }))) * 1000;
      expect(year / OFF_FIELD.rate[kind], kind).toBeGreaterThan(0.85);
      expect(year / OFF_FIELD.rate[kind], kind).toBeLessThan(1.15);
    }
  });

  it("the drug policies catch older men more, trouble with the law does not read his age", () => {
    expect(drugAgeFactor(31) / drugAgeFactor(24)).toBeGreaterThan(2);
    expect(drugAgeFactor(50)).toBe(drugAgeFactor(OFF_FIELD.drugAge.to));
    const at = (age: number) => markChance("LEGAL_TROUBLE", { risk: 40, age, weeks: 52 });
    expect(at(22)).toBe(at(33));
  });
});

describe("what it costs him in games", () => {
  it("the real lengths, by kind", () => {
    const lengths = (kind: Parameters<typeof gamesFor>[0]) => Array.from({ length: 1000 }, (_, i) => gamesFor(kind, (i + 0.5) / 1000));
    const share = (xs: readonly (number | undefined)[], n: number | undefined) => xs.filter((x) => x === n).length / xs.length;
    expect(share(lengths("DRUG_POLICY"), 6)).toBeCloseTo(0.6, 2);
    expect(share(lengths("DRUG_POLICY"), 2)).toBeCloseTo(0.28, 2);
    expect(share(lengths("GAMBLING"), undefined)).toBeCloseTo(0.67, 2);
    expect(new Set(lengths("TEAM_CONDUCT"))).toEqual(new Set([1, 3]));
    expect(Math.max(...lengths("LEGAL_TROUBLE").map((x) => x!))).toBe(11);
  });

  it("the league suspends for the gravest trouble with the law only, longer the graver", () => {
    expect(gamesForGrave(0)).toBeUndefined();
    expect(gamesForGrave(OFF_FIELD.suspendedFrom - 0.001)).toBeUndefined();
    expect(gamesForGrave(OFF_FIELD.suspendedFrom)).toBe(1);
    expect(gamesForGrave(0.999)).toBe(11);
  });

  it("the public holds trouble with the law by its own gravity, the rest by kind, half as much a season on", () => {
    expect(graveOf("LEGAL_TROUBLE", 0.9)).toBe(0.9);
    expect(graveOf("DRUG_POLICY", 0.9)).toBe(OFF_FIELD.grave.DRUG_POLICY);
    const marks = [{ kind: "LEGAL_TROUBLE" as const, season: 2026, grave: 0.8 }];
    expect(publicImage(marks, 2026, 0.5)).toBe(0.8);
    expect(publicImage(marks, 2028, 0.5)).toBeCloseTo(0.2, 6);
    expect(publicImage([...marks, ...marks], 2026, 0.5)).toBe(1);
    expect(publicImage([], 2026, 0.5)).toBe(0);
  });
});

describe("his GM's answer", () => {
  const man = { grave: 0.5, risk: 40, importance: 0.5, tolerance: 50, before: 0 };
  it("lets him go sooner the graver it is, the likelier he reads the next one and for a mark before it; later for a man he needs, and the more he tolerates", () => {
    const base = letGoChance(man);
    expect(letGoChance({ ...man, grave: 0.95 })).toBeGreaterThan(base);
    expect(letGoChance({ ...man, risk: 70 })).toBeGreaterThan(base);
    expect(letGoChance({ ...man, before: 1 })).toBeGreaterThan(base);
    expect(letGoChance({ ...man, importance: 1 })).toBeLessThan(base);
    expect(letGoChance({ ...man, tolerance: 90 })).toBeLessThan(base);
  });

  it("a star is let go over the gravest only, a spare man over much less", () => {
    expect(letGoChance({ ...man, importance: 1, grave: 0.5 })).toBeLessThan(0.05);
    expect(letGoChance({ ...man, importance: 0, grave: 0.95 })).toBeGreaterThan(0.45);
  });

  it("reads his risk through the man's marks and two reads, surer with surer scouts", () => {
    const read = (x: Partial<Parameters<typeof readRisk>[0]>) => readRisk({ risk: 40, marks: [], season: 2026, heard: 14, scouts: 12, z: [0, 0], ...x });
    expect(read({})).toBeCloseTo(40, 6);
    expect(read({ risk: 80 })).toBeGreaterThan(60);
    expect(read({ risk: 80, scouts: 4 })).toBeGreaterThan(read({ risk: 80 }));
    const mark = (season: number, grave = 0.9) => [{ kind: "LEGAL_TROUBLE" as const, season, grave }];
    expect(read({ marks: mark(2026) })).toBeGreaterThan(read({ marks: mark(2023) }));
    expect(read({ marks: mark(2023) })).toBeGreaterThan(read({}));
    expect(read({ marks: [...mark(2026), ...mark(2026)] })).toBeGreaterThan(read({ marks: mark(2026) }));
  });

  it("his tolerance is a draw of its own about his others' middle, and holds once he has it", () => {
    const gm = (id: string, attributes: Record<string, number> = {}) => ({ id, attributes }) as unknown as StaffState;
    const drawn = Array.from({ length: 600 }, (_, i) => {
      const g = gm(`GM${i}`);
      const others = mean(Object.values(tolerancesOf(g, "t")));
      return offFieldTolerance(g, "t") - others;
    });
    expect(Math.abs(mean(drawn))).toBeLessThan(2);
    expect(offFieldTolerance(gm("GM1"), "t")).toBe(offFieldTolerance(gm("GM1"), "t"));
    expect(offFieldTolerance(gm("GM1", { toleranceOffField: 12 }), "t")).toBe(12);
    expect(offFieldTolerance(undefined, "t")).toBe(50);
  });
});

describe("his own team's suspension", () => {
  it("only a soured man's, sooner the sourer, the hotter his head and once the season is lost", () => {
    const man = { mood: -50, volatility: 50, lost: false };
    expect(conductChance({ ...man, mood: OFF_FIELD.conduct.line })).toBe(0);
    expect(conductChance({ ...man, mood: 20 })).toBe(0);
    const base = conductChance(man);
    expect(base).toBeGreaterThan(0);
    expect(conductChance({ ...man, mood: -80 })).toBeGreaterThan(base);
    expect(conductChance({ ...man, volatility: 90 })).toBeGreaterThan(base);
    expect(conductChance({ ...man, lost: true })).toBeGreaterThan(base);
  });
});

describe("serving it", () => {
  const T = "T1" as unknown as TeamId, U = "T2" as unknown as TeamId;
  const game = (week: number, home: TeamId, kind = "REGULAR") => ({ gameId: `${week}-${String(home)}-${kind}`, home, away: "T9" as unknown as TeamId, kind, at: stamp(2026, kind === "PRESEASON" ? "PRESEASON" : "REGULAR_SEASON", week, 7) });
  const games = [game(1, T, "PRESEASON"), ...[1, 2, 3, 5, 6].map((w) => game(w, T)), ...[1, 2, 3, 4, 5, 6].map((w) => game(w, U))];
  const state = (through: number) => ({
    schedule: { games }, results: games.filter((g) => g.at.week <= through).map((g) => ({ gameId: g.gameId })),
  }) as unknown as SeasonState;
  const s = { kind: "DRUG_POLICY" as const, by: "LEAGUE" as const, owes: 4, served: 0, from: stamp(2026, "PRESEASON", 3, 2) };

  it("counts his team's games since his started counting: not the preseason's, not its week off", () => {
    expect(gamesServed(s, T, state(3))).toBe(3);
    expect(gamesServed(s, T, state(4))).toBe(3); // the week off
    expect(gamesServed(s, T, state(5))).toBe(4);
    expect(gamesServed({ ...s, from: stamp(2026, "REGULAR_SEASON", 2, 7) }, T, state(5))).toBe(2);
  });

  it("a man with no team serves a game each week of the regular season, and one whose season has not started none", () => {
    expect(gamesServed(s, undefined, state(4))).toBe(4);
    const { from: _from, ...waiting } = s;
    expect(gamesServed(waiting, T, state(6))).toBe(0);
  });

  it("he is suspended until they are served", () => {
    const memory = { ...emptyPersonalityMemory(), suspended: { P1: s } };
    expect(isSuspended(memory, "P1", T, state(4))).toBe(true);
    expect(isSuspended(memory, "P1", T, state(5))).toBe(false);
    expect(isSuspended(memory, "P2", T, state(1))).toBe(false);
    expect(isSuspended(undefined, "P1", T, state(1))).toBe(false);
    // Suspended in the summer, he serves nothing before cut-down day: camp and the preseason are his.
    const { from: _from, ...waiting } = s;
    expect(isSuspended({ ...memory, suspended: { P1: waiting } }, "P1", T, state(0))).toBe(false);
  });
});

// ─── The day step ─────────────────────────────────────────────────────────

const RULES = DEFAULT_LEAGUE_RULES;
const [TA, TB] = buildLeague("off-field-world").teams as [Team, Team];
interface Man { id: string; team?: Team | null; risk?: number; morale?: number; volatility?: number; talent?: number }
const manOf = (m: Man): PlayerState => ({
  bio: { id: playerId(m.id), displayName: m.id, position: "WR", age: 26, heightIn: 74, weightLb: 210, draft: "UDFA", creditedSeasons: 4 },
  attributes: { kind: "true", values: { speed: m.talent ?? 60, volatility: m.volatility ?? 50, ...(m.risk === undefined ? {} : { offFieldRisk: m.risk }) }, traits: new Set<string>() },
  condition: { stamina: 100, morale: m.morale ?? 0 }, personality: { needs: {}, type: "quiet" },
  ...(m.team === null ? {} : { teamId: (m.team ?? TA).id }),
});
function squad(men: Man[], memory: Partial<PersonalityMemory> = {}): LeaguePeople {
  const onTeam = (t: Team) => men.filter((m) => m.team !== null && (m.team ?? TA).id === t.id).map((m) => playerId(m.id));
  return {
    teams: [TA, TB].map((t): Team => ({ ...t, roster: onTeam(t), depthChart: { WR: onTeam(t) } })), players: men.map(manOf), picks: [], classes: [],
    freeAgents: men.filter((m) => m.team === null).map((m) => playerId(m.id)),
    playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), offField: true, ...memory } },
  };
}
/** Every week's game of the first team's (none in week 4), played through `through`. */
const played = (through: number): SeasonState => {
  const games = [1, 2, 3, 5, 6, 7, 8, 9, 10].map((week) => ({ gameId: `G${week}`, home: TA.id, away: TB.id, kind: "REGULAR", at: stamp(2026, "REGULAR_SEASON", week, 7) }));
  return { standings: [], schedule: { games }, results: games.filter((g) => g.at.week <= through).map((g) => ({ gameId: g.gameId })) } as unknown as SeasonState;
};
const run = (people: LeaguePeople, day: CalendarStamp, o: { seed?: string; through?: number } = {}) =>
  offFieldStep().run(people, { day, season: day.season, seed: o.seed ?? "off-field", rules: RULES, state: played(o.through ?? 0), games: [] });
const memoryOf = (p: LeaguePeople) => p.playerMemory!.personality!;
const typed = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const summer = stamp(2026, "OFF_SUMMER", 2, 7);
const CROWD: Man[] = Array.from({ length: 400 }, (_, i) => ({ id: `m${String(i).padStart(3, "0")}`, risk: 99, team: i % 2 === 0 ? TA : TB }));

describe("the day step", () => {
  it("rolls every man's risk the first day, whatever he carried, and a new man's the day he is first seen; nothing else happens then", () => {
    const { offField: _off, ...before } = memoryOf(squad([]));
    const start = squad([{ id: "a", risk: 50 }, { id: "b" }]);
    const first = run({ ...start, playerMemory: { ...start.playerMemory!, personality: before } }, stamp(2026, "TRAINING_CAMP", 1, 1))!;
    expect(first.events).toEqual([]);
    expect(first.people.players.map(riskOf)).toEqual([rollRisk("off-field", "a"), rollRisk("off-field", "b")]);
    expect(memoryOf(first.people).offField).toBe(true);
    const next = { ...first.people, players: [...first.people.players, manOf({ id: "c", team: null })] };
    const second = run(next, stamp(2026, "TRAINING_CAMP", 1, 2))!;
    expect(second.people.players.map(riskOf)).toEqual([rollRisk("off-field", "a"), rollRisk("off-field", "b"), rollRisk("off-field", "c")]);
    expect(run(second.people, stamp(2026, "TRAINING_CAMP", 1, 3))).toBeUndefined();
  });

  it("each week's end some men of a risky crowd get a mark: drugs and betting suspended at once, trouble with the law answered by his GM and ruled on later", () => {
    let people = squad(CROWD);
    const events: FranchiseEvent[] = [];
    for (let week = 1; week <= 5; week++) { const r = run(people, stamp(2026, "OFF_ROOKIES_OTAS", week, 7))!; people = r.people; events.push(...r.events); }
    const marks = typed(events, "OFF_FIELD_MARK"), answers = typed(events, "OFF_FIELD_ANSWERED"), suspended = typed(events, "PLAYER_SUSPENDED");
    const law = marks.filter((m) => m.payload.kind === "LEGAL_TROUBLE"), rest = marks.filter((m) => m.payload.kind !== "LEGAL_TROUBLE");
    expect(law.length).toBeGreaterThan(5);
    expect(rest.length).toBeGreaterThan(0);
    expect(suspended.filter((s) => s.payload.kind !== "LEGAL_TROUBLE").map((s) => String(s.payload.player)).sort()).toEqual(rest.map((m) => String(m.payload.player)).sort());
    expect(answers.map((a) => String(a.payload.player)).sort()).toEqual(law.map((m) => String(m.payload.player)).sort());
    expect(answers.every((a) => a.payload.authority === "GM" && a.payload.decidedBy === "NPC")).toBe(true);
    for (const m of marks) expect(memoryOf(people).marks![String(m.payload.player)]!.some((x) => x.kind === m.payload.kind && x.season === 2027)).toBe(true); // the league year ahead
    // Whom his team let go is on no roster and free to sign; whom it stood by is where he was.
    const gone = answers.filter((a) => a.payload.answer === "RELEASED").map((a) => String(a.payload.player));
    expect(gone.length).toBeGreaterThan(0);
    for (const id of gone) {
      expect(people.freeAgents.map(String)).toContain(id);
      expect(people.players.find((p) => String(p.bio.id) === id)!.teamId).toBeUndefined();
      expect(people.teams.some((t) => t.roster.some((x) => String(x) === id) || (t.depthChart.WR ?? []).some((x) => String(x) === id))).toBe(false);
    }
    for (const a of answers.filter((x) => x.payload.answer === "STOOD_BY")) expect(people.teams.find((t) => t.id === a.payload.team)!.roster.map(String)).toContain(String(a.payload.player));
    // Nobody is on a list yet: his games start on cut-down day.
    expect(people.teams.every((t) => (t.reserve ?? []).length === 0)).toBe(true);
  });

  it("the league rules when its weeks are up", () => {
    const people = squad([{ id: "a", risk: 1 }], { rulings: { a: { games: 6, weeks: 2 } } });
    const one = run(people, summer)!;
    expect(one.events).toEqual([]);
    const two = run(one.people, stamp(2026, "OFF_SUMMER", 3, 7))!;
    expect(typed(two.events, "PLAYER_SUSPENDED").map((e) => e.payload)).toEqual([{ player: playerId("a"), team: TA.id, kind: "LEGAL_TROUBLE", by: "LEAGUE", games: 6 }]);
    expect(memoryOf(two.people).rulings).toBeUndefined();
    expect(memoryOf(two.people).suspended).toEqual({ a: { kind: "LEGAL_TROUBLE", by: "LEAGUE", owes: 6, served: 0 } });
  });

  const owing = { a: { kind: "DRUG_POLICY" as const, by: "LEAGUE" as const, owes: 2, served: 0 } };
  const men: Man[] = [{ id: "a", risk: 1 }, { id: "b", risk: 1 }, { id: "c", risk: 1, team: TB }];
  const cut = cutdownStamp(2026, RULES);
  const listed = (p: LeaguePeople) => p.teams.flatMap((t) => suspendedMen(t).map(String));

  it("goes on his team's list on cut-down day, off its 53 and chart, and in the season the day it is ruled", () => {
    const before = run(squad(men, { suspended: owing }), { ...cut, day: cut.day - 1 });
    expect(before === undefined || listed(before.people).length === 0).toBe(true);
    const on = run(squad(men, { suspended: owing }), cut)!.people;
    expect(listed(on)).toEqual(["a"]);
    expect(on.teams[0]!.roster.map(String)).toEqual(["b"]);
    expect(on.teams[0]!.depthChart.WR!.map(String)).toEqual(["b"]);
    expect(memoryOf(on).suspended!.a!.from).toEqual(cut);
    const ruled = run(squad(men, { rulings: { a: { games: 2, weeks: 1 } } }), stamp(2026, "REGULAR_SEASON", 3, 7), { through: 3 })!.people;
    expect(listed(ruled)).toEqual(["a"]);
  });

  it("is over once his team has played his games; the players' week brings him back that day", () => {
    const on = run(squad(men, { suspended: owing }), cut)!.people;
    const team = on.teams[0]!;
    expect(reportedMen(team, memoryOf(on), played(1))).toEqual([]);
    expect(reportedMen(team, memoryOf(on), played(2)).map(String)).toEqual(["a"]);
    const one = run(on, stamp(2026, "REGULAR_SEASON", 1, 7), { through: 1 })!;
    expect(typed(one.events, "SUSPENSION_ENDED")).toEqual([]);
    const two = run(one.people, stamp(2026, "REGULAR_SEASON", 2, 7), { through: 2 })!;
    expect(typed(two.events, "SUSPENSION_ENDED").map((e) => e.payload)).toEqual([{ player: playerId("a"), team: TA.id, games: 2 }]);
    expect(memoryOf(two.people).suspended).toBeUndefined();
  });

  it("a man signed while he is suspended goes on his new team's list the day he signs", () => {
    const people = squad([{ id: "a", risk: 1, team: TB }, ...men.slice(1)], { suspended: { a: { ...owing.a, owes: 6, from: cut } } });
    const r = run(people, stamp(2026, "REGULAR_SEASON", 2, 3), { through: 1 })!.people;
    expect(suspendedMen(r.teams[1]!).map(String)).toEqual(["a"]);
  });

  it("what he still owes when the season ends he owes the next, and he is back on the roster until then", () => {
    const on = run(squad(men, { suspended: { a: { ...owing.a, owes: 12 } } }), cut)!.people;
    const end = run(on, stamp(2026, "OFF_EVAL", 1, 1), { through: 10 })!;
    expect(typed(end.events, "SUSPENSION_ENDED")).toEqual([]);
    expect(end.people.teams[0]!.roster.map(String).sort()).toEqual(["a", "b"]);
    expect(end.people.teams[0]!.reserveLog).toEqual([]);
    expect(memoryOf(end.people).suspended).toEqual({ a: { kind: "DRUG_POLICY", by: "LEAGUE", owes: 3, served: 9 } });
  });

  it("a boiling man is suspended by his own team, in the season only", () => {
    const sour = Array.from({ length: 1500 }, (_, i): Man => ({ id: `s${i}`, risk: 1, morale: -100, volatility: 99 }));
    const week = run(squad(sour), stamp(2026, "REGULAR_SEASON", 14, 7), { through: 10 })!;
    const by = typed(week.events, "PLAYER_SUSPENDED").filter((e) => e.payload.by === "TEAM");
    expect(by.length).toBeGreaterThan(0);
    for (const e of by) {
      expect([1, 3]).toContain(e.payload.games);
      expect(listed(week.people)).toContain(String(e.payload.player));
    }
    expect(typed(week.events, "OFF_FIELD_ANSWERED").filter((e) => e.payload.answer === "SUSPENDED")).toHaveLength(by.length);
    expect(typed(run(squad(sour), summer)!.events, "PLAYER_SUSPENDED").filter((e) => e.payload.by === "TEAM")).toEqual([]);
  });

  it("every seated GM holds his tolerance for it from the first day, whatever a later season's seed would draw him", () => {
    const gm = (t: Team): StaffState => ({ id: staffId(`GM-${String(t.id)}`), displayName: "GM", role: "GM", age: 50, attributes: {}, lineage: [], personalityType: "quiet", teamId: t.id, career: [] });
    const start = { ...squad(men), staff: [gm(TA), gm(TB)] };
    const day = stamp(2026, "TRAINING_CAMP", 1, 2);
    const first = run(start, day)!;
    expect(first.events).toEqual([]);
    const held = (p: LeaguePeople) => p.staff!.map((x) => x.attributes[OFF_FIELD_TOLERANCE_KEY]);
    expect(held(first.people)).toEqual(start.staff.map((x) => offFieldTolerance(x, "off-field")));
    expect(run(first.people, day, { seed: "next season" })).toBeUndefined();
    expect(holdOffFieldTolerances(first.people, "next season")).toBe(first.people);
  });

  it("the same day twice is the same", () => {
    const day = stamp(2026, "REGULAR_SEASON", 5, 7);
    expect(run(squad(CROWD), day)).toEqual(run(squad(CROWD), day));
  });
});

// ─── What a suspension does to his weeks ──────────────────────────────────

describe("while he serves his games", () => {
  const cut = cutdownStamp(2026, RULES);
  const serving = (id: string) => ({ suspended: { [id]: { kind: "DRUG_POLICY" as const, by: "LEAGUE" as const, owes: 2, served: 0, from: cut } } });
  const ctx = (day: CalendarStamp, through: number) => ({ day, season: day.season, seed: "off-field", rules: RULES, state: played(through), games: [] });

  it("he trains on his own, not with his team; in camp, before they count, with it", () => {
    const people = squad([{ id: "a", risk: 1 }, { id: "b", risk: 1 }], serving("a"));
    const week = playerWeeks(people, ctx(stamp(2026, "REGULAR_SEASON", 1, 7), 1), []);
    expect(week.get("a")).toMatchObject({ withTeam: false, practiced: 0 });
    expect(week.get("b")).toMatchObject({ withTeam: true, practiced: 1 });
    expect(playerWeeks(people, ctx(stamp(2026, "REGULAR_SEASON", 2, 7), 2), []).get("a")).toMatchObject({ withTeam: true, practiced: 1 });
    const { from: _from, ...waiting } = serving("a").suspended.a!;
    const camp = playerWeeks(squad([{ id: "a", risk: 1 }], { suspended: { a: waiting } }), ctx(stamp(2026, "TRAINING_CAMP", 2, 7), 0), []);
    expect(camp.get("a")).toMatchObject({ withTeam: true, practiced: 1 });
  });

  it("nobody signs or calls him up for the next game", () => {
    const noReceiver = (t: Team) => (t.id === TA.id && t.roster.length === 0 ? "WR" as const : undefined);
    const signed = (people: LeaguePeople, through: number) => typed(emergencySignings(people, stamp(2026, "REGULAR_SEASON", through, 7), noReceiver, {
      seed: "off-field", rules: RULES, serving: servingMen(people, played(through)),
    }).events, "CONTRACT_SIGNED").map((e) => String(e.payload.player));
    const him: Man = { id: "a", risk: 1, team: null };
    const alone = squad([him], serving("a")), beside = squad([him, { id: "b", risk: 1, team: null }], serving("a"));
    expect([...servingMen(alone, played(1))]).toEqual(["a"]);
    expect(signed(alone, 1)).toEqual([]);
    expect(signed(beside, 1)).toEqual(["b"]);
    expect([...servingMen(alone, played(2))]).toEqual([]);
    expect(signed(alone, 2)).toEqual(["a"]);
    // The same on a practice squad.
    const squadMan = squad([{ id: "a", risk: 1 }], serving("a"));
    const down: LeaguePeople = { ...squadMan, teams: squadMan.teams.map((t) => (t.id === TA.id ? { ...t, roster: [], depthChart: {}, practiceSquad: t.roster } : t)) };
    expect(signed(down, 1)).toEqual([]);
    expect(signed(down, 2)).toEqual(["a"]);
  });
});

// ─── In the season's walk ─────────────────────────────────────────────────

describe("in the season's walk", () => {
  /** The players' test league, every man of it as likely to find trouble as a man can be. */
  const walkPeople = (): LeaguePeople => {
    const p = startingPeople();
    return {
      ...p, players: p.players.map((x) => ({ ...x, attributes: { ...x.attributes, values: { ...x.attributes.values, offFieldRisk: 99 } } })),
      playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), offField: true } },
    };
  };
  /** Who played in each game, as its report had it. */
  const played = new Map<string, Set<string>>();
  const watched: GameResolver = (game, seed, people) => {
    const r = resolve(game, seed, people);
    const reports = ("extras" in r ? r.extras : undefined) as { participation: readonly GameParticipation[] } | undefined;
    if (reports) played.set(String(game.gameId), new Set(reports.participation.map((x) => String(x.player))));
    return r;
  };
  const walk = { league, season: SEASON, seed: league.seed, players: { development: true, injuries: true } } as const;
  const STOP = stamp(SEASON, "REGULAR_SEASON", 11, 7), MID = stamp(SEASON, "REGULAR_SEASON", 6, 3);
  const on = runSeason({ ...walk, resolve: watched, personality: { offField: true }, people: walkPeople(), stopAfter: STOP });
  const told = (r: typeof on) => r.events.filter((e) => ["OFF_FIELD_MARK", "OFF_FIELD_ANSWERED", "PLAYER_SUSPENDED", "SUSPENSION_ENDED"].includes(e.event.type)).map((e) => ({ at: e.at, event: e.event }));

  it("a suspended man plays in none of his team's games while he serves, takes no place on its 53, and is back when they are served", () => {
    const suspensions = on.events.flatMap((e) => (e.event.type === "PLAYER_SUSPENDED" && e.event.payload.team !== undefined && e.event.payload.games !== undefined ? [{ at: e.at, ...e.event.payload, games: e.event.payload.games }] : []));
    expect(suspensions.length).toBeGreaterThan(20);
    const cut = cutdownStamp(SEASON, RULES);
    const games = on.state.schedule.games.filter((g) => g.kind === "REGULAR");
    let servedOut = 0;
    for (const s of suspensions) {
      if (suspensions.filter((x) => x.player === s.player).length > 1) continue; // one after another: longer than either
      const from = compareStamps(s.at, cut) > 0 ? s.at : cut;
      const his = games.filter((g) => (g.home === s.team || g.away === s.team) && compareStamps(g.at, from) > 0 && played.has(String(g.gameId))).sort((a, b) => compareStamps(a.at, b.at));
      for (const g of his.slice(0, s.games)) expect(played.get(String(g.gameId))!.has(String(s.player)), `${String(s.player)} ${g.at.week}`).toBe(false);
      if (his.length < s.games) continue;
      servedOut++;
      const over = on.events.find((e) => e.event.type === "SUSPENSION_ENDED" && e.event.payload.player === s.player)!;
      expect(over.event.payload).toMatchObject({ games: s.games });
      expect(over.at).toEqual({ ...his[s.games - 1]!.at, day: 7 });
    }
    expect(servedOut).toBeGreaterThan(5);
    const people = on.people!;
    expect(people.teams.some((t) => suspendedMen(t).length > 0)).toBe(true);
    for (const t of people.teams) {
      const here = new Set(t.roster.map(String));
      expect(here.size).toBeLessThanOrEqual(53);
      for (const id of suspendedMen(t).map(String)) {
        expect(here.has(id)).toBe(false);
        expect(Object.values(t.depthChart).flat().map(String)).not.toContain(id);
      }
    }
  });

  it("stopped mid-season and carried on through a save gives the straight walk", () => {
    const first = runSeason({ ...walk, resolve, personality: { offField: true }, people: walkPeople(), stopAfter: MID });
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
    expect(Object.keys(loaded.development!.people.playerMemory!.personality!.suspended!).length).toBeGreaterThan(0);
    const second = runSeason({
      ...walk, resolve, personality: { offField: true }, people: { ...p, ...loaded.development!.people, freeAgents: p.freeAgents, staff: p.staff! },
      resumeFrom: loaded.save.world.season!, stepsDoneThrough: loaded.save.calendar, resumeEvents: loaded.development!.events, stopAfter: STOP,
    });
    const later = (r: typeof on) => told(r).filter((e) => compareStamps(e.at, MID) > 0);
    expect(later(on).length).toBeGreaterThan(20);
    expect(JSON.stringify(later(second))).toBe(JSON.stringify(later(on)));
    expect(second.people!.playerMemory!.personality).toEqual(on.people!.playerMemory!.personality);
  });

  it("switched off, is today's walk, event for event, whether left out or set to false: no rating rolled, no mark", () => {
    const from = { ...walk, resolve, people: startingPeople(), stopAfter: MID };
    const off = runSeason({ ...from, personality: {} }), no = runSeason({ ...from, personality: { offField: false } });
    expect(JSON.stringify(no.events)).toBe(JSON.stringify(off.events));
    expect(JSON.stringify(no.people)).toBe(JSON.stringify(off.people));
    expect(told(off)).toEqual([]);
    expect(off.people!.playerMemory!.personality!.offField).toBeUndefined();
    expect(off.people!.players.map(riskOf)).toEqual(from.people.players.map(riskOf));
  });

  it("is a step of its own, after the weekly one and before the GMs' tolerances, only when asked, and needs the players' week", () => {
    const ids = (c: Parameters<typeof personalitySteps>[0]) => personalitySteps(c).map((x) => x.id);
    expect(ids({ offField: true })).toEqual(["personality:week", "personality:off-field"]);
    expect(ids({ offField: true, tolerances: { seed: "s" } })).toEqual(["personality:week", "personality:off-field", "personality:character"]);
    expect(ids({ offField: false })).toEqual(ids({}));
    expect(() => runSeason({ league, season: SEASON, seed: league.seed, resolve, personality: { offField: true }, people: walkPeople(), stopAfter: MID })).toThrow(/off-field marks \(personality.offField\) need the players' week/);
  });
});

// ─── The public ───────────────────────────────────────────────────────────

describe("the public (ADR-096's readings)", () => {
  const today = stamp(2026, "OFF_SUMMER", 2, 1);
  const deal = (id: string, team: Team, signedAt: CalendarStamp) => ({ ...veteranContract({ player: playerId(id), team: team.id, season: 2026, signedAt, apy: 2_000_000, years: 1, bonusShare: 0, guaranteedYears: 0, minimum: () => 1_000_000 }) });
  const marks = { law: [{ kind: "LEGAL_TROUBLE" as const, season: 2027, grave: 0.8 }], old: [{ kind: "LEGAL_TROUBLE" as const, season: 2025, grave: 0.8 }] };
  const world = (contracts: PlayerContract[] = []): LeaguePeople => ({ ...squad([{ id: "law" }, { id: "old" }, { id: "clean" }], { marks }), contracts });
  const moodOn = (people: LeaguePeople, earlier: FranchiseEvent[]) => moodSteps()[0]!.run(people, { day: today, season: 2026, seed: "public", rules: RULES, state: played(0), games: [], earlier });
  const fans = (r: ReturnType<typeof moodOn>, of: "TEAM" | string, team = TA) =>
    r?.people.teams.find((t) => t.id === team.id)!.mood?.filter((m) => (of === "TEAM" ? m.subject.kind === "TEAM" : m.subject.kind === "PLAYER" && String(m.subject.player) === of)).map((m) => m.value);
  const signs = (id: string, team = TA): FranchiseEvent => ({ type: "CONTRACT_SIGNED", payload: { player: playerId(id), team: team.id, kind: "VETERAN", years: 1, value: 1_000_000 } });
  const M = MOOD.offField;

  it("think less of a man the day it comes out, fans and media, the graver the more", () => {
    const comesOut = (id: string): FranchiseEvent => ({ type: "OFF_FIELD_MARK", payload: { player: playerId(id), team: TA.id, kind: "LEGAL_TROUBLE" } });
    expect(fans(moodOn(world(), [comesOut("law")]), "law")).toEqual([-M.mark * 0.8, -M.mark * 0.8]);
    expect(fans(moodOn(world(), []), "law") ?? []).toEqual([]);
  });

  it("hold it against a team that signs him, whatever it pays him, or trades for him, half as much for each season since", () => {
    const now = -Math.round(M.arrival * 8) / 10; // readings keep one decimal
    expect(fans(moodOn(world(), [signs("law")]), "TEAM")).toEqual([now, now]);
    expect(fans(moodOn(world([deal("law", TB, stamp(2025, "OFF_RESET_FA", 2, 1))]), [signs("law")]), "TEAM")).toEqual([now, now]);
    const traded: FranchiseEvent = { type: "TRADE_EXECUTED", payload: { teams: [TA.id, TB.id], pieces: [{ kind: "PLAYER", player: playerId("law"), from: TB.id, to: TA.id }] } } as unknown as FranchiseEvent;
    expect(fans(moodOn(world(), [traded]), "TEAM")).toEqual([now, now]);
    // Two seasons ago: a quarter of it is left.
    const old = fans(moodOn(world(), [signs("old")]), "TEAM")!;
    for (const x of old) expect(x).toBeCloseTo(now / 4, 1);
  });

  it("not against his own team's new deal with him, nor for a man with nothing against him", () => {
    const own = [deal("law", TB, stamp(2023, "OFF_RESET_FA", 2, 1)), deal("law", TA, stamp(2025, "OFF_RESET_FA", 2, 1))];
    for (const r of [moodOn(world(own), [signs("law")]), moodOn(world(), [signs("clean")])]) expect((fans(r, "TEAM") ?? []).every((x) => x === 0)).toBe(true);
  });
});
