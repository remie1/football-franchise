import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, playerId, teamId,
  type AttributeMap, type CalendarStamp, type ContractYear, type PlayerContract, type PlayerState, type Team,
} from "@ff/contracts";
import { playerSteps } from "../src/players/steps.js";
import { emptyMemory } from "../src/players/types.js";
import {
  FREE_AGENT_CHANCE, FREE_AGENT_CHANCE_DEALS, OWN_MOMENTS, RETIREMENT_CHANCE, RETIREMENT_CHANCE_DEALS, flatCap, ownRetirements, retirementChance,
  type LeaguePeople, type OwnTiming, type RetirementChanceModel, type RetirementInputs,
} from "../src/index.js";
import { SEASON as WORLD_SEASON, league, startingPeople } from "./playersWorld.js";

// ADR-087 §12.19: the own choice's age table fitted per man with a deal for the coming season, behind
// `dealRates` (with `retirement: "choice"`; off by default). Made-up men only.

const RULES = DEFAULT_LEAGUE_RULES;
const Y = 2026;
const CAP = flatCap(RULES);
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const T1 = teamId("T1");

const momentDay = (t: OwnTiming, year = Y): CalendarStamp => {
  const m = OWN_MOMENTS[t];
  return { season: t === "LATE" ? year + 1 : year, phase: m.phase, week: m.week, day: m.day };
};

function man(id: string, age: number, team: string | null): PlayerState {
  const rng = createRng("deal-rates-man", id);
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rng.int(35, 90)]));
  return {
    bio: { id: playerId(id), displayName: id, position: "WR", age, heightIn: 74, weightLb: 230, draft: { year: Y - 10, round: 3, pick: 70 }, creditedSeasons: 10 },
    attributes: { kind: "true", values, traits: new Set<string>(), development: { growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } } },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    ...(team === null ? {} : { teamId: teamId(team) }),
  };
}
const yr = (season: number): ContractYear => ({ season, baseSalary: 1e6, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit: 1e6 });
/** A small deal with T1 running two seasons past this one: a deal for the coming season. */
const deal = (p: PlayerState): PlayerContract => ({
  player: p.bio.id, team: T1, signedAt: { season: Y - 1, phase: "OFF_RESET_FA", week: 1, day: 3 }, kind: "VETERAN", signingBonus: 0,
  years: [Y - 1, Y, Y + 1, Y + 2].map(yr),
});

function world(signed: PlayerState[], free: PlayerState[]): LeaguePeople {
  const [a, b] = league.teams;
  const t1: Team = { ...a!, id: T1, roster: signed.map((p) => p.bio.id), depthChart: {} };
  return {
    teams: [t1, { ...b!, roster: [], depthChart: {} }], players: [...signed, ...free], picks: [], classes: [], freeAgents: free.map((p) => p.bio.id),
    contracts: signed.map(deal), deadMoney: [], playerMemory: emptyMemory(),
  };
}
const many = (prefix: string, n: number, age: number, team: string | null) =>
  Array.from({ length: n }, (_, i) => man(`${prefix}-${String(i).padStart(4, "0")}`, age, team));

const run = (people: LeaguePeople, timing: OwnTiming, o: { dealRates?: boolean; freeAgents?: boolean; chance?: RetirementChanceModel } = {}, seed = "deal") =>
  ownRetirements({ people, at: momentDay(timing), timing, seed, rules: RULES, cap: CAP, ...o });
const gone = (r: ReturnType<typeof run>) => r.events.flatMap((e) => (e.type === "PLAYER_RETIRED" ? [String(e.payload.player)] : []));

describe("the table (§12.19)", () => {
  it("is the fitted one, in today's bands, with every other value today's", () => {
    // FITTED to the REAL rates per man with a deal for the coming season, 2021-24: 0.22 / 0.55 / 1.51 / 1.98 / 2.37%.
    expect(RETIREMENT_CHANCE_DEALS.byAge.map((b) => b.rate)).toEqual([0.0025, 0.0069, 0.0179, 0.0225, 0.0257]);
    expect(RETIREMENT_CHANCE_DEALS.byAge.map(({ label, upTo }) => ({ label, upTo }))).toStrictEqual(RETIREMENT_CHANCE.byAge.map(({ label, upTo }) => ({ label, upTo })));
    const { byAge: _new, ...rest } = RETIREMENT_CHANCE_DEALS;
    const { byAge: _today, ...today } = RETIREMENT_CHANCE;
    expect(rest).toStrictEqual(today);
  });
  it("is at or below today's in every band, and lower at 31 and over", () => {
    RETIREMENT_CHANCE_DEALS.byAge.forEach((b, i) => expect(b.rate).toBeLessThanOrEqual(RETIREMENT_CHANCE.byAge[i]!.rate));
    expect(RETIREMENT_CHANCE_DEALS.byAge[3]!.rate).toBeLessThan(RETIREMENT_CHANCE.byAge[3]!.rate);
    expect(RETIREMENT_CHANCE_DEALS.byAge[4]!.rate).toBeLessThan(RETIREMENT_CHANCE.byAge[4]!.rate);
  });
  it("still rises with age, by at least a tenth a band", () => {
    const rates = RETIREMENT_CHANCE_DEALS.byAge.map((b) => b.rate);
    for (let i = 1; i < rates.length; i++) expect(rates[i]!).toBeGreaterThanOrEqual(rates[i - 1]! * 1.1);
    const base: RetirementInputs = { age: 22, longInjury: false, ratingFall: 0, credited: 0, lostJob: false, owed: 0 };
    const ages = [22, 26, 29, 31, 34].map((age) => retirementChance({ ...base, age }, RETIREMENT_CHANCE_DEALS));
    for (let i = 1; i < ages.length; i++) expect(ages[i]!).toBeGreaterThan(ages[i - 1]!);
  });
  it("with free agents weighing it too: the same table and today's no-deal-ahead term", () => {
    const { noDealAhead, ...rest } = FREE_AGENT_CHANCE_DEALS;
    expect(rest).toStrictEqual(RETIREMENT_CHANCE_DEALS);
    expect(noDealAhead).toBe(FREE_AGENT_CHANCE.noDealAhead);
  });
});

describe("the moments with dealRates", () => {
  const old = many("o", 3000, 34, "T1");
  const young = many("y", 3000, 24, "T1");
  const people = () => world([...old, ...young], []);
  const oldIds = new Set(old.map((p) => String(p.bio.id)));
  it("send fewer older men, each one of those who would go without it (same draws, a lower chance)", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      const off = gone(run(people(), t)).filter((id) => oldIds.has(id));
      const on = gone(run(people(), t, { dealRates: true })).filter((id) => oldIds.has(id));
      expect(on.length).toBeLessThan(off.length);
      const offSet = new Set(off);
      expect(on.every((id) => offSet.has(id))).toBe(true);
    }
  });
  it("leave men of 25 and under as they are (the same rate)", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      expect(gone(run(people(), t, { dealRates: true })).filter((id) => !oldIds.has(id))).toStrictEqual(gone(run(people(), t)).filter((id) => !oldIds.has(id)));
    }
  });
  it("send about the fitted share of older men over a year", () => {
    // Three moments together give the yearly chance; these men have no terms but money ahead (a small deal) and years past six.
    const n = old.length;
    const share = (o: { dealRates?: boolean }) => (["IMMEDIATE", "SLOW", "LATE"] as const).reduce((t, m) => t + gone(run(people(), m, o)).filter((id) => oldIds.has(id)).length, 0) / n;
    const expected = (c: RetirementChanceModel) => {
      const x: RetirementInputs = { age: 34, longInjury: false, ratingFall: 0, credited: 10, lostJob: false, owed: (2 * 1e6) / CAP(Y + 1) };
      return retirementChance(x, c);
    };
    expect(share({ dealRates: true })).toBeCloseTo(expected(RETIREMENT_CHANCE_DEALS), 1);
    expect(share({})).toBeCloseTo(expected(RETIREMENT_CHANCE), 1);
  });
  it("with free agents weighing it too, free agents read the refitted table and the no-deal-ahead term", () => {
    const fa = many("f", 3000, 34, null);
    const w = world([], fa);
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      const off = gone(run(w, t, { freeAgents: true }));
      const on = gone(run(w, t, { freeAgents: true, dealRates: true }));
      expect(on.length).toBeLessThan(off.length);
      expect(gone(run(w, t, { freeAgents: true, chance: FREE_AGENT_CHANCE_DEALS }))).toStrictEqual(on);
    }
  });
  it("the test hook's model wins over it", () => {
    expect(run(people(), "SLOW", { dealRates: true, chance: RETIREMENT_CHANCE })).toStrictEqual(run(people(), "SLOW"));
  });
  it("off, every output is today's", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      expect(run(people(), t, { dealRates: false })).toStrictEqual(run(people(), t));
    }
  });
});

describe("the option", () => {
  const ctx = () => ({
    day: { season: WORLD_SEASON, phase: "REGULAR_SEASON" as const, week: 3, day: 7 }, season: WORLD_SEASON, seed: "dr-week", rules: RULES, games: [],
    state: { season: WORLD_SEASON, schedule: { season: WORLD_SEASON, games: [], byes: [] }, results: [], standings: [] },
  });
  const switches = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config).find((s) => s.id === "players:week")!.run(startingPeople(), ctx())!.people.playerMemory!.switches;
  it("needs retirement: choice", () => {
    expect(() => playerSteps({ injuries: true, dealRates: true })).toThrow(RangeError);
    expect(() => playerSteps({ injuries: true, retirement: "unsigned", dealRates: true })).toThrow(/dealRates needs retirement/);
    expect(() => playerSteps({ injuries: true, retirement: "choice", dealRates: true })).not.toThrow();
    expect(() => playerSteps({ injuries: true, dealRates: false })).not.toThrow();
  });
  it("is recorded only when on, right after hurtRetire", () => {
    const off = { development: false, injuries: true, retirement: "choice" };
    expect(switches({ injuries: true, retirement: "choice" })).toStrictEqual(off);
    expect(switches({ injuries: true, retirement: "choice", dealRates: false })).toStrictEqual(off);
    const on = switches({ injuries: true, retirement: "choice", freeAgentsRetire: true, letGoStop: true, hurtRetire: true, dealRates: true });
    expect(Object.keys(on!)).toStrictEqual(["development", "injuries", "retirement", "freeAgentsRetire", "letGoStop", "hurtRetire", "dealRates"]);
    expect(on!.dealRates).toBe(true);
  });
});

describe("determinism", () => {
  const men = many("d", 500, 33, "T1");
  const people = () => world(men, []);
  it("same seed, same events; another seed, other events", () => {
    expect(run(people(), "SLOW", { dealRates: true }, "s1")).toStrictEqual(run(people(), "SLOW", { dealRates: true }, "s1"));
    expect(gone(run(people(), "IMMEDIATE", { dealRates: true }, "s1"))).not.toStrictEqual(gone(run(people(), "IMMEDIATE", { dealRates: true }, "s2")));
  });
});
