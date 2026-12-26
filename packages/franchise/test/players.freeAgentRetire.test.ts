import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, playerId, teamId,
  type AttributeMap, type CalendarStamp, type ContractYear, type PlayerContract, type PlayerState, type Position, type Team,
} from "@ff/contracts";
import { playerSteps } from "../src/players/steps.js";
import { emptyMemory } from "../src/players/types.js";
import {
  FREE_AGENT_CHANCE, OWN_MOMENTS, RETIREMENT_CHANCE, flatCap, hasDealAhead, momentChance, ownRetirements, retirementChance, retirementInputs,
  type DayStepContext, type LeaguePeople, type OwnTiming, type RetirementInputs,
} from "../src/index.js";
import { SEASON as WORLD_SEASON, league, startingPeople } from "./playersWorld.js";

// ADR-087 §12.14: free agents weigh retiring too, behind `freeAgentsRetire` (with `retirement:
// "choice"`; off by default). A man with no deal for the coming season adds the no-deal-ahead term.

const RULES = DEFAULT_LEAGUE_RULES;
const Y = 2026;
const CAP = flatCap(RULES);
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const T1 = teamId("T1");

const momentDay = (t: OwnTiming, year = Y): CalendarStamp => {
  const m = OWN_MOMENTS[t];
  return { season: t === "LATE" ? year + 1 : year, phase: m.phase, week: m.week, day: m.day };
};

function man(id: string, o: { age?: number; team?: string | null; position?: Position } = {}): PlayerState {
  const rng = createRng("fa-retire-man", id);
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rng.int(35, 90)]));
  const team = o.team === undefined ? "T1" : o.team;
  return {
    bio: { id: playerId(id), displayName: id, position: o.position ?? "WR", age: o.age ?? 33, heightIn: 74, weightLb: 230, draft: { year: Y - 10, round: 3, pick: 70 }, creditedSeasons: 10 },
    attributes: { kind: "true", values, traits: new Set<string>(), development: { growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } } },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    ...(team === null ? {} : { teamId: teamId(team) }),
  };
}
const yr = (season: number, extra: Partial<ContractYear> = {}): ContractYear => ({
  season, baseSalary: 3e6, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 3e6, ...extra,
});
/** A deal of his with T1 whose real years are these seasons. */
const deal = (p: PlayerState, seasons: number[], extra: Partial<PlayerContract> = {}): PlayerContract => ({
  player: p.bio.id, team: T1, signedAt: { season: Y - 2, phase: "OFF_RESET_FA", week: 1, day: 3 }, kind: "VETERAN", signingBonus: 0,
  years: seasons.map((s) => yr(s)), ...extra,
});

function world(players: PlayerState[], freeAgents: PlayerState[], contracts: PlayerContract[]): LeaguePeople {
  const [a, b] = league.teams;
  const t1: Team = { ...a!, id: T1, roster: players.filter((p) => p.teamId !== undefined).map((p) => p.bio.id), depthChart: {} };
  return {
    teams: [t1, { ...b!, roster: [], depthChart: {} }], players, picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts, deadMoney: [], playerMemory: emptyMemory(),
  };
}

const base: RetirementInputs = { age: 33, longInjury: false, ratingFall: 0, credited: 10, lostJob: false, owed: 0 };
const logit = (p: number) => Math.log(p / (1 - p));

describe("the chance (§12.14)", () => {
  it("today's model has no such term: no deal ahead changes nothing", () => {
    expect(RETIREMENT_CHANCE.noDealAhead).toBeUndefined();
    expect(retirementChance({ ...base, noDealAhead: true })).toBe(retirementChance(base));
    expect(retirementChance({ ...base, noDealAhead: true }, RETIREMENT_CHANCE)).toBe(retirementChance(base, RETIREMENT_CHANCE));
  });

  it("the free agents' model is today's plus the one term, added to his logit only with no deal ahead", () => {
    const { noDealAhead, ...rest } = FREE_AGENT_CHANCE;
    expect(rest).toStrictEqual(RETIREMENT_CHANCE);
    expect(noDealAhead).toBeGreaterThan(0);
    expect(retirementChance({ ...base, noDealAhead: false }, FREE_AGENT_CHANCE)).toBe(retirementChance(base, RETIREMENT_CHANCE));
    const up = logit(retirementChance({ ...base, noDealAhead: true }, FREE_AGENT_CHANCE)) - logit(retirementChance(base, FREE_AGENT_CHANCE));
    expect(up).toBeCloseTo(noDealAhead!, 9);
  });
});

describe("has he a deal ahead (§12.14)", () => {
  const p = man("d-man");
  it("reads live deals with a real year after the season reviewed, with any team", () => {
    expect(hasDealAhead([deal(p, [Y, Y + 1])], p.bio.id, Y)).toBe(true);
    expect(hasDealAhead([deal(p, [Y])], p.bio.id, Y)).toBe(false);
    expect(hasDealAhead([{ ...deal(p, [Y]), years: [yr(Y), yr(Y + 1, { voidYear: true })] }], p.bio.id, Y)).toBe(false);
    expect(hasDealAhead([{ ...deal(p, [Y, Y + 1]), ended: { at: momentDay("IMMEDIATE"), reason: "RELEASED" } } as PlayerContract], p.bio.id, Y)).toBe(false);
    expect(hasDealAhead([deal(man("someone-else"), [Y, Y + 1])], p.bio.id, Y)).toBe(false);
    expect(hasDealAhead([{ ...deal(p, [Y + 1]), team: teamId("T2") }], p.bio.id, Y)).toBe(true);
    expect(hasDealAhead(undefined, p.bio.id, Y)).toBe(false);
  });

  it("is read into his inputs only with freeAgents: a free agent has none, a man in his last year has none, a man signed on has one", () => {
    const free = man("i-free", { team: null });
    const last = man("i-last");
    const on = man("i-on");
    const contracts = [deal(last, [Y]), deal(on, [Y, Y + 1])];
    const at = momentDay("IMMEDIATE");
    const read = (p: PlayerState, freeAgents?: boolean) => retirementInputs({ player: p, memory: emptyMemory(), at, season: Y, contracts, cap: CAP, ...(freeAgents ? { freeAgents } : {}) });
    expect("noDealAhead" in read(free)).toBe(false);
    expect("noDealAhead" in read(last)).toBe(false);
    expect(read(free, true).noDealAhead).toBe(true);
    expect(read(last, true).noDealAhead).toBe(true);
    expect(read(on, true).noDealAhead).toBe(false);
    // A signed man in a league with no deal book (a test league) is read as signed on.
    expect(retirementInputs({ player: on, memory: emptyMemory(), at, season: Y, cap: CAP, freeAgents: true }).noDealAhead).toBe(false);
  });
});

describe("the moments (§12.14)", () => {
  const men = Array.from({ length: 400 }, (_, i) => man(`m-${String(i).padStart(3, "0")}`, { team: i % 2 === 0 ? null : "T1" }));
  const free = men.filter((p) => p.teamId === undefined);
  const contracts = men.filter((p) => p.teamId !== undefined).map((p, i) => deal(p, i % 2 === 0 ? [Y] : [Y, Y + 1]));
  const people = () => world(men, free, contracts);
  const run = (timing: OwnTiming, freeAgents?: boolean) =>
    ownRetirements({ people: people(), at: momentDay(timing), timing, seed: "fa-moments", rules: RULES, cap: CAP, ...(freeAgents === undefined ? {} : { freeAgents }) });

  it("off (absent or false) is today's, to the byte", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) expect(run(t, false)).toStrictEqual(run(t));
  });

  it("on, more men with no deal ahead go, and the men signed on go as before", () => {
    const signedOn = new Set(contracts.filter((c) => c.years.length > 1).map((c) => String(c.player)));
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      const off = run(t).events.map((e) => (e.type === "PLAYER_RETIRED" ? String(e.payload.player) : ""));
      const on = run(t, true).events.map((e) => (e.type === "PLAYER_RETIRED" ? String(e.payload.player) : ""));
      expect(on.length).toBeGreaterThan(off.length);
      // The draws are the same; only the chance moved, so everyone who went before goes again.
      expect(off.every((id) => on.includes(id))).toBe(true);
      expect(on.filter((id) => signedOn.has(id))).toEqual(off.filter((id) => signedOn.has(id)));
    }
  });

  it("each free agent's moment chance is the free agents' model's at that moment's share", () => {
    const p = free[0]!;
    const x = retirementInputs({ player: p, memory: emptyMemory(), at: momentDay("SLOW"), season: Y, contracts, cap: CAP, freeAgents: true });
    expect(x.noDealAhead).toBe(true);
    const yearly = retirementChance(x, FREE_AGENT_CHANCE);
    expect(momentChance(yearly, "SLOW")).toBeGreaterThan(momentChance(retirementChance({ ...x, noDealAhead: false }, FREE_AGENT_CHANCE), "SLOW"));
  });
});

describe("the option (§12.14)", () => {
  const ctx = (): DayStepContext => ({
    day: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 3, day: 7 }, season: WORLD_SEASON, seed: "fa-week", rules: RULES, games: [],
    state: { season: WORLD_SEASON, schedule: { season: WORLD_SEASON, games: [], byes: [] }, results: [], standings: [] },
  });
  const switches = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config).find((s) => s.id === "players:week")!.run(startingPeople(), ctx())!.people.playerMemory!.switches;

  it("needs retirement: choice", () => {
    expect(() => playerSteps({ injuries: true, freeAgentsRetire: true })).toThrow(RangeError);
    expect(() => playerSteps({ injuries: true, retirement: "unsigned", freeAgentsRetire: true })).toThrow(RangeError);
    expect(() => playerSteps({ injuries: true, retirement: "choice", freeAgentsRetire: true })).not.toThrow();
  });

  it("is recorded in the switches only when on, after retirement", () => {
    expect(switches({ injuries: true, retirement: "choice" })).toStrictEqual({ development: false, injuries: true, retirement: "choice" });
    expect(switches({ injuries: true, retirement: "choice", freeAgentsRetire: false })).toStrictEqual({ development: false, injuries: true, retirement: "choice" });
    const on = switches({ injuries: true, retirement: "choice", freeAgentsRetire: true });
    expect(on).toStrictEqual({ development: false, injuries: true, retirement: "choice", freeAgentsRetire: true });
    expect(Object.keys(on!)).toStrictEqual(["development", "injuries", "retirement", "freeAgentsRetire"]);
  });
});
