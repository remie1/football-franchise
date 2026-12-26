import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, playerId, teamId,
  type AttributeMap, type CalendarStamp, type ContractYear, type InjuryBand, type PlayerContract, type PlayerState, type Team,
} from "@ff/contracts";
import { playerSteps } from "../src/players/steps.js";
import { emptyMemory, type PastInjury, type SeasonStarts } from "../src/players/types.js";
import { HURT_RETIRE, OWN_MOMENTS, flatCap, hurtThisSeason, ownRetirements, pushHurt, type LeaguePeople, type OwnTiming } from "../src/index.js";
import { SEASON as WORLD_SEASON, league, startingPeople } from "./playersWorld.js";

// ADR-087 §12.16: the push to retire after injuries, behind `hurtRetire` (with `retirement: "choice"`;
// off by default). Made-up men only.

const RULES = DEFAULT_LEAGUE_RULES;
const Y = 2026;
const CAP = flatCap(RULES);
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const T1 = teamId("T1");

const momentDay = (t: OwnTiming, year = Y): CalendarStamp => {
  const m = OWN_MOMENTS[t];
  return { season: t === "LATE" ? year + 1 : year, phase: m.phase, week: m.week, day: m.day };
};

function man(id: string, age: number, team: string | null = null): PlayerState {
  const rng = createRng("hurt-man", id);
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rng.int(35, 90)]));
  return {
    bio: { id: playerId(id), displayName: id, position: "WR", age, heightIn: 74, weightLb: 230, draft: { year: Y - 10, round: 3, pick: 70 }, creditedSeasons: 10 },
    attributes: { kind: "true", values, traits: new Set<string>(), development: { growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } } },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet", patience: 1 },
    ...(team === null ? {} : { teamId: teamId(team) }),
  };
}
const yr = (season: number, capHit: number, extra: Partial<ContractYear> = {}): ContractYear => ({
  season, baseSalary: capHit, signingBonusProration: 0, guarantees: { fullyGuaranteed: false }, capHit, ...extra,
});
const ranOut = (p: PlayerState, share = 0.03): PlayerContract => ({
  player: p.bio.id, team: T1, signedAt: { season: Y - 2, phase: "OFF_RESET_FA", week: 1, day: 3 }, kind: "VETERAN", signingBonus: 0,
  years: [yr(Y - 1, share * CAP(Y - 2)), yr(Y, share * CAP(Y - 2))], ended: { at: momentDay("SLOW"), reason: "EXPIRED" },
} as PlayerContract);

const hurtAt = (band: InjuryBand = "LONG", at: CalendarStamp = { season: Y, phase: "REGULAR_SEASON", week: 5, day: 3 }): PastInjury => ({ kind: "knee", band, at });
const starter = (): SeasonStarts => ({ season: Y, snaps: 700, sideSnaps: 1000, charted: {}, started: [] });

interface Opts { starts?: Record<string, SeasonStarts>; injuries?: Record<string, PastInjury[]>; contracts?: PlayerContract[] }
function world(players: PlayerState[], free: PlayerState[], o: Opts = {}): LeaguePeople {
  const [a, b] = league.teams;
  const t1: Team = { ...a!, id: T1, roster: players.filter((p) => p.teamId !== undefined).map((p) => p.bio.id), depthChart: {} };
  return {
    teams: [t1, { ...b!, roster: [], depthChart: {} }], players, picks: [], classes: [], freeAgents: free.map((p) => p.bio.id),
    contracts: o.contracts ?? [], deadMoney: [],
    playerMemory: { ...emptyMemory(), ...(o.starts ? { starts: o.starts } : {}), ...(o.injuries ? { injuries: o.injuries } : {}) },
  };
}

const run = (people: LeaguePeople, timing: OwnTiming, hurtRetire?: boolean, letGoStop?: boolean, seed = "hurt") =>
  ownRetirements({
    people, at: momentDay(timing), timing, seed, rules: RULES, cap: CAP,
    ...(hurtRetire === undefined ? {} : { hurtRetire }), ...(letGoStop === undefined ? {} : { letGoStop }),
  });
const gone = (r: ReturnType<typeof run>) => r.events.flatMap((e) => (e.type === "PLAYER_RETIRED" ? [String(e.payload.player)] : []));
const many = (prefix: string, n: number, age: number, team: string | null = null) =>
  Array.from({ length: n }, (_, i) => man(`${prefix}-${String(i).padStart(4, "0")}`, age, team));
const mean = (xs: readonly number[]) => xs.reduce((t, x) => t + x, 0) / xs.length;

describe("the size (§12.16)", () => {
  it("is the chosen one", () => {
    expect(HURT_RETIRE).toStrictEqual({ fromAge: 29, logit: 1.5 });
  });
});

describe("hurtThisSeason", () => {
  const to = momentDay("SLOW");
  it("counts a non-day-to-day regular-season injury of the season reviewed, dated by today", () => {
    expect(hurtThisSeason([hurtAt("LONG")], Y, to)).toBe(true);
    expect(hurtThisSeason([hurtAt("SHORT")], Y, to)).toBe(true);
    expect(hurtThisSeason([hurtAt("MAJOR")], Y, to)).toBe(true);
  });
  it("not day-to-day, not preseason or offseason, not another league year, not after today, not no history", () => {
    expect(hurtThisSeason([hurtAt("DAY_TO_DAY")], Y, to)).toBe(false);
    expect(hurtThisSeason([hurtAt("LONG", { season: Y, phase: "PRESEASON", week: 2, day: 3 })], Y, to)).toBe(false);
    expect(hurtThisSeason([hurtAt("LONG", { season: Y, phase: "OFF_RESET_FA", week: 1, day: 3 })], Y, to)).toBe(false);
    expect(hurtThisSeason([hurtAt("LONG", { season: Y - 1, phase: "REGULAR_SEASON", week: 5, day: 3 })], Y, to)).toBe(false);
    expect(hurtThisSeason([hurtAt("LONG")], Y, { season: Y, phase: "REGULAR_SEASON", week: 4, day: 1 })).toBe(false);
    expect(hurtThisSeason(undefined, Y, to)).toBe(false);
    expect(hurtThisSeason([], Y, to)).toBe(false);
  });
});

describe("pushHurt", () => {
  const chances = Array.from({ length: 200 }, (_, i) => 0.02 + (i % 20) * 0.01);
  const hurt = chances.map((_, i) => i % 4 === 0);
  const out = pushHurt(chances, hurt, HURT_RETIRE.logit);
  it("keeps the group's mean, raises hurt men and lowers healthy ones", () => {
    expect(mean(out)).toBeCloseTo(mean(chances), 9);
    chances.forEach((p, i) => { if (hurt[i]) expect(out[i]!).toBeGreaterThan(p); else expect(out[i]!).toBeLessThan(p); });
  });
  it("raises the odds of a hurt man by about the logit, relative to a healthy one of the same chance", () => {
    const o = pushHurt([0.1, 0.1, 0.1, 0.1], [true, false, false, false], 1.5);
    const odds = (p: number) => p / (1 - p);
    expect(odds(o[0]!) / odds(o[1]!)).toBeCloseTo(Math.exp(1.5), 6);
  });
  it("leaves chances of 0 and 1 alone, and changes nothing without a hurt man", () => {
    const o = pushHurt([0, 1, 0.2, 0.2], [true, true, true, false], 1.5);
    expect(o[0]).toBe(0);
    expect(o[1]).toBe(1);
    expect(mean(o)).toBeCloseTo(mean([0, 1, 0.2, 0.2]), 9);
    expect(pushHurt([0.1, 0.2], [false, false], 1.5)).toStrictEqual([0.1, 0.2]);
    expect(pushHurt([0, 0], [true, true], 1.5)).toStrictEqual([0, 0]);
  });
  it("is pure", () => {
    expect(pushHurt(chances, hurt, 1.5)).toStrictEqual(out);
  });
});

describe("off is today's, to the byte", () => {
  const men = [...many("a", 120, 29, "T1"), ...many("b", 120, 32, "T1"), ...many("c", 120, 35, "T1")];
  const injuries = Object.fromEntries(men.filter((_, i) => i % 3 === 0).map((p) => [String(p.bio.id), [hurtAt()]]));
  const people = () => world(men, [], { injuries });
  it("absent and false are the same, at every moment", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      expect(run(people(), t, false)).toStrictEqual(run(people(), t));
      expect(run(people(), t, undefined, false)).toStrictEqual(run(people(), t));
    }
  });
  it("on changes who goes, but not how many in a group on average", () => {
    const a = gone(run(people(), "SLOW"));
    const b = gone(run(people(), "SLOW", true));
    expect(b).not.toStrictEqual(a);
  });
});

describe("the push at a moment", () => {
  const N = 4000;
  it("hurt men leave more often than healthy ones, the group's total about the same", () => {
    const men = many("h", N, 34, "T1");
    const hurtIds = new Set(men.filter((_, i) => i % 2 === 0).map((p) => String(p.bio.id)));
    const injuries = Object.fromEntries([...hurtIds].map((id) => [id, [hurtAt()]]));
    const people = world(men, [], { injuries });
    let hurtOff = 0, hurtOn = 0, healthyOff = 0, healthyOn = 0;
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      for (const id of gone(run(people, t))) hurtIds.has(id) ? hurtOff++ : healthyOff++;
      for (const id of gone(run(people, t, true))) hurtIds.has(id) ? hurtOn++ : healthyOn++;
    }
    expect(hurtOn).toBeGreaterThan(hurtOff);
    expect(healthyOn).toBeLessThan(healthyOff);
    expect(Math.abs(hurtOn + healthyOn - (hurtOff + healthyOff)) / (hurtOff + healthyOff)).toBeLessThan(0.15);
  });

  it("under 29 is untouched", () => {
    const men = many("y", 600, 28, "T1");
    const injuries = Object.fromEntries(men.map((p) => [String(p.bio.id), [hurtAt()]]));
    const people = world(men, [], { injuries });
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) expect(run(people, t, true)).toStrictEqual(run(people, t));
  });

  const untouched = (what: string, inj: PastInjury) => it(`does not count ${what}`, () => {
    const men = many("u", 600, 34, "T1");
    const injuries = Object.fromEntries(men.map((p) => [String(p.bio.id), [inj]]));
    const people = world(men, [], { injuries });
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) expect(run(people, t, true)).toStrictEqual(run(people, t));
  });
  untouched("a day-to-day injury", hurtAt("DAY_TO_DAY"));
  untouched("a preseason injury", hurtAt("LONG", { season: Y, phase: "PRESEASON", week: 2, day: 3 }));
  untouched("an offseason injury", hurtAt("LONG", { season: Y, phase: "OFF_RESET_FA", week: 1, day: 3 }));
  untouched("an injury of another league year", hurtAt("LONG", { season: Y - 1, phase: "REGULAR_SEASON", week: 5, day: 3 }));

  it("holds each role's total: a hurt free agent does not take a signed starter's place", () => {
    const signed = many("sg", 1500, 34, "T1");
    const free = many("fr", 1500, 34);
    const starts = Object.fromEntries(signed.map((p) => [String(p.bio.id), starter()]));
    // Only free agents are hurt: signed starters must keep exactly today's draws.
    const injuries = Object.fromEntries(free.filter((_, i) => i % 2 === 0).map((p) => [String(p.bio.id), [hurtAt()]]));
    const people = world([...signed, ...free], free, { starts, injuries });
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      const off = gone(run(people, t));
      const on = gone(run(people, t, true));
      const sIds = new Set(signed.map((p) => String(p.bio.id)));
      expect(on.filter((id) => sIds.has(id))).toStrictEqual(off.filter((id) => sIds.has(id)));
    }
  });
  it("starters and the rest are separate groups too", () => {
    const a = many("st", 1500, 34, "T1");
    const b = many("ot", 1500, 34, "T1");
    const starts = Object.fromEntries(a.map((p) => [String(p.bio.id), starter()]));
    const injuries = Object.fromEntries(b.filter((_, i) => i % 2 === 0).map((p) => [String(p.bio.id), [hurtAt()]]));
    const people = world([...a, ...b], [], { starts, injuries });
    const aIds = new Set(a.map((p) => String(p.bio.id)));
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      expect(gone(run(people, t, true)).filter((id) => aIds.has(id))).toStrictEqual(gone(run(people, t)).filter((id) => aIds.has(id)));
    }
  });
});

describe("the push on the stop chance (with letGoStop, at SLOW)", () => {
  const N = 3000;
  const men = many("lg", N, 34);
  const hurtIds = new Set(men.filter((_, i) => i % 2 === 0).map((p) => String(p.bio.id)));
  const injuries = Object.fromEntries([...hurtIds].map((id) => [id, [hurtAt()]]));
  const people = () => world(men, men, { injuries, contracts: men.map((p) => ranOut(p)) });
  it("hurt let-go men stop more often, the total about the same", () => {
    const stops = (hr: boolean) => { const r = gone(run(people(), "SLOW", hr, true)); const base = new Set(gone(run(people(), "SLOW", hr))); return r.filter((id) => !base.has(id)); };
    const off = stops(false), on = stops(true);
    const share = (xs: string[]) => xs.filter((id) => hurtIds.has(id)).length;
    expect(share(on)).toBeGreaterThan(share(off));
    expect(on.length - share(on)).toBeLessThan(off.length - share(off));
    expect(Math.abs(on.length - off.length) / off.length).toBeLessThan(0.2);
  });
  it("men with a stop chance of 0 stay at 0 (starters at 31-32)", () => {
    const m = many("z", 800, 31);
    const starts = Object.fromEntries(m.map((p) => [String(p.bio.id), starter()]));
    const inj = Object.fromEntries(m.filter((_, i) => i % 2 === 0).map((p) => [String(p.bio.id), [hurtAt()]]));
    const w = world(m, m, { starts, injuries: inj, contracts: m.map((p) => ranOut(p)) });
    const base = new Set(gone(run(w, "SLOW", true)));
    expect(gone(run(w, "SLOW", true, true)).filter((id) => !base.has(id))).toStrictEqual([]);
  });
  it("without hurtRetire the stop draws are today's", () => {
    expect(run(people(), "SLOW", false, true)).toStrictEqual(run(people(), "SLOW", undefined, true));
  });
});

describe("the option", () => {
  const ctx = () => ({
    day: { season: WORLD_SEASON, phase: "REGULAR_SEASON" as const, week: 3, day: 7 }, season: WORLD_SEASON, seed: "hr-week", rules: RULES, games: [],
    state: { season: WORLD_SEASON, schedule: { season: WORLD_SEASON, games: [], byes: [] }, results: [], standings: [] },
  });
  const switches = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config).find((s) => s.id === "players:week")!.run(startingPeople(), ctx())!.people.playerMemory!.switches;
  it("needs retirement: choice", () => {
    expect(() => playerSteps({ injuries: true, hurtRetire: true })).toThrow(RangeError);
    expect(() => playerSteps({ injuries: true, retirement: "unsigned", hurtRetire: true })).toThrow(/hurtRetire needs retirement/);
    expect(() => playerSteps({ injuries: true, retirement: "choice", hurtRetire: true })).not.toThrow();
    expect(() => playerSteps({ injuries: true, hurtRetire: false })).not.toThrow();
  });
  it("is recorded only when on, right after letGoStop", () => {
    const off = { development: false, injuries: true, retirement: "choice" };
    expect(switches({ injuries: true, retirement: "choice" })).toStrictEqual(off);
    expect(switches({ injuries: true, retirement: "choice", hurtRetire: false })).toStrictEqual(off);
    const on = switches({ injuries: true, retirement: "choice", freeAgentsRetire: true, letGoStop: true, hurtRetire: true });
    expect(Object.keys(on!)).toStrictEqual(["development", "injuries", "retirement", "freeAgentsRetire", "letGoStop", "hurtRetire"]);
    expect(on!.hurtRetire).toBe(true);
  });
});

describe("determinism", () => {
  const men = many("d", 500, 33, "T1");
  const injuries = Object.fromEntries(men.filter((_, i) => i % 2 === 0).map((p) => [String(p.bio.id), [hurtAt()]]));
  const people = () => world(men, [], { injuries });
  it("same seed, same events; another seed, other events", () => {
    expect(run(people(), "SLOW", true, undefined, "s1")).toStrictEqual(run(people(), "SLOW", true, undefined, "s1"));
    expect(gone(run(people(), "SLOW", true, undefined, "s1"))).not.toStrictEqual(gone(run(people(), "SLOW", true, undefined, "s2")));
  });
  it("does not depend on the order men are listed in", () => {
    const rev = world([...men].reverse(), [], { injuries });
    expect(gone(run(rev, "SLOW", true)).sort()).toStrictEqual(gone(run(people(), "SLOW", true)).sort());
  });
});
