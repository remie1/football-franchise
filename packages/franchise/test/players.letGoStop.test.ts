import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, createRng, playerId, teamId,
  type AttributeMap, type CalendarStamp, type ContractEndReason, type ContractYear, type PlayerContract, type PlayerState, type Team,
} from "@ff/contracts";
import { playerSteps } from "../src/players/steps.js";
import { emptyMemory, type SeasonStarts } from "../src/players/types.js";
import { LET_GO_STOP, OWN_MOMENTS, flatCap, ownRetirements, type LeaguePeople, type OwnTiming } from "../src/index.js";
import { SEASON as WORLD_SEASON, league, startingPeople } from "./playersWorld.js";

// ADR-087 §12.15: the stop chance when his own team lets him go, behind `letGoStop` (with
// `retirement: "choice"`; off by default). Made-up men only.

const RULES = DEFAULT_LEAGUE_RULES;
const Y = 2026;
const CAP = flatCap(RULES);
const CAP_Y = CAP(Y);
const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const T1 = teamId("T1");

const momentDay = (t: OwnTiming, year = Y): CalendarStamp => {
  const m = OWN_MOMENTS[t];
  return { season: t === "LATE" ? year + 1 : year, phase: m.phase, week: m.week, day: m.day };
};

function man(id: string, age: number, team: string | null = null): PlayerState {
  const rng = createRng("let-go-man", id);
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
const endedAt = (reason: ContractEndReason, at: CalendarStamp = momentDay("SLOW")): NonNullable<PlayerContract["ended"]> => ({ at, reason });
/** A deal of his that ran out today (EXPIRED at OFF_RESET_FA) at this share of the cap, unless told otherwise. */
const ranOut = (p: PlayerState, share = 0.03, extra: Partial<PlayerContract> = {}): PlayerContract => ({
  player: p.bio.id, team: T1, signedAt: { season: Y - 2, phase: "OFF_RESET_FA", week: 1, day: 3 }, kind: "VETERAN", signingBonus: 0,
  years: [yr(Y - 1, share * CAP(Y - 2)), yr(Y, share * CAP(Y - 2))], ended: endedAt("EXPIRED"), ...extra,
} as PlayerContract);

function world(players: PlayerState[], freeIds: PlayerState[], contracts: PlayerContract[], starts?: Record<string, SeasonStarts>): LeaguePeople {
  const [a, b] = league.teams;
  const t1: Team = { ...a!, id: T1, roster: players.filter((p) => p.teamId !== undefined).map((p) => p.bio.id), depthChart: {} };
  return {
    teams: [t1, { ...b!, roster: [], depthChart: {} }], players, picks: [], classes: [], freeAgents: freeIds.map((p) => p.bio.id),
    contracts, deadMoney: [], playerMemory: { ...emptyMemory(), ...(starts ? { starts } : {}) },
  };
}
const starter = (): SeasonStarts => ({ season: Y, snaps: 700, sideSnaps: 1000, charted: {}, started: [] });
const bench = (): SeasonStarts => ({ season: Y, snaps: 100, sideSnaps: 1000, charted: {}, started: [] });

const run = (people: LeaguePeople, timing: OwnTiming, letGoStop?: boolean, seed = "let-go") =>
  ownRetirements({ people, at: momentDay(timing), timing, seed, rules: RULES, cap: CAP, ...(letGoStop === undefined ? {} : { letGoStop }) });
const gone = (r: ReturnType<typeof run>) => r.events.flatMap((e) => (e.type === "PLAYER_RETIRED" ? [String(e.payload.player)] : []));
/** Men who stop only because of the rule. */
const extra = (people: LeaguePeople, timing: OwnTiming = "SLOW", seed = "let-go") => {
  const off = new Set(gone(run(people, timing, undefined, seed)));
  return gone(run(people, timing, true, seed)).filter((id) => !off.has(id));
};

const many = (prefix: string, n: number, age: number) => Array.from({ length: n }, (_, i) => man(`${prefix}-${String(i).padStart(4, "0")}`, age));

describe("the sizes (§12.15)", () => {
  it("are the chosen ones", () => {
    expect(LET_GO_STOP).toStrictEqual({ minCapShare: 0.015, starters: [0.02, 0, 0.1], rest: [0.15, 0.24, 0.2] });
  });
});

describe("off is today's, to the byte", () => {
  const men = [...many("a", 150, 29), ...many("b", 150, 32), ...many("c", 150, 35)];
  const contracts = men.map((p) => ranOut(p));
  const people = () => world(men, men, contracts);
  it("absent and false are the same as no switch, at every moment", () => {
    for (const t of ["IMMEDIATE", "SLOW", "LATE"] as const) {
      expect(run(people(), t, false)).toStrictEqual(run(people(), t));
    }
  });
  it("at IMMEDIATE and LATE, on is the same too", () => {
    for (const t of ["IMMEDIATE", "LATE"] as const) expect(run(people(), t, true)).toStrictEqual(run(people(), t));
  });
});

describe("the option", () => {
  const ctx = () => ({
    day: { season: WORLD_SEASON, phase: "REGULAR_SEASON" as const, week: 3, day: 7 }, season: WORLD_SEASON, seed: "lg-week", rules: RULES, games: [],
    state: { season: WORLD_SEASON, schedule: { season: WORLD_SEASON, games: [], byes: [] }, results: [], standings: [] },
  });
  const switches = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config).find((s) => s.id === "players:week")!.run(startingPeople(), ctx())!.people.playerMemory!.switches;

  it("needs retirement: choice", () => {
    expect(() => playerSteps({ injuries: true, letGoStop: true })).toThrow(RangeError);
    expect(() => playerSteps({ injuries: true, retirement: "unsigned", letGoStop: true })).toThrow(/letGoStop needs retirement/);
    expect(() => playerSteps({ injuries: true, retirement: "choice", letGoStop: true })).not.toThrow();
    expect(() => playerSteps({ injuries: true, letGoStop: false })).not.toThrow();
  });

  it("is recorded only when on, right after freeAgentsRetire", () => {
    const off = { development: false, injuries: true, retirement: "choice" };
    expect(switches({ injuries: true, retirement: "choice" })).toStrictEqual(off);
    expect(switches({ injuries: true, retirement: "choice", letGoStop: false })).toStrictEqual(off);
    const on = switches({ injuries: true, retirement: "choice", freeAgentsRetire: true, letGoStop: true });
    expect(Object.keys(on!)).toStrictEqual(["development", "injuries", "retirement", "freeAgentsRetire", "letGoStop"]);
    expect(on!.letGoStop).toBe(true);
    expect(Object.keys(switches({ injuries: true, retirement: "choice", letGoStop: true })!)).toStrictEqual(["development", "injuries", "retirement", "letGoStop"]);
  });
});

describe("who can stop", () => {
  it("a free agent 29 or over whose deal ran out today, EXPIRED or VOIDED, can stop with OWN_CHOICE and leaves the league", () => {
    for (const reason of ["EXPIRED", "VOIDED"] as const) {
      const men = many(reason, 400, 33);
      const people = world(men, men, men.map((p) => ranOut(p, 0.03, { ended: endedAt(reason) })));
      const id = extra(people)[0];
      expect(id, reason).toBeDefined();
      const r = run(people, "SLOW", true);
      const ev = r.events.find((e) => e.type === "PLAYER_RETIRED" && String(e.payload.player) === id)!;
      expect(ev.type === "PLAYER_RETIRED" && ev.payload).toMatchObject({ reason: "OWN_CHOICE", timing: "SLOW" });
      expect(r.people.players.some((p) => String(p.bio.id) === id)).toBe(false);
      expect(r.people.freeAgents.map(String)).not.toContain(id);
    }
  });

  const never = (what: string, men: PlayerState[], contracts: PlayerContract[], freeMen: PlayerState[] = men, timing: OwnTiming = "SLOW") => {
    it(`never: ${what}`, () => {
      const people = world(men, freeMen, contracts);
      expect(gone(run(people, timing, true))).toStrictEqual(gone(run(people, timing)));
    });
  };
  const old = many("n", 500, 34);
  never("under 29", many("y", 500, 28), many("y", 500, 28).map((p) => ranOut(p)));
  never("a deal under 1.5% of the cap", old, old.map((p) => ranOut(p, 0.01)));
  never("a practice-squad deal", old, old.map((p) => ranOut(p, 0.03, { kind: "PRACTICE_SQUAD" })));
  never("a deal ended in another season", old, old.map((p) => ranOut(p, 0.03, { ended: endedAt("EXPIRED", { ...momentDay("SLOW"), season: Y - 1 }) })));
  never("a deal ended in another phase", old, old.map((p) => ranOut(p, 0.03, { ended: endedAt("EXPIRED", { ...momentDay("IMMEDIATE") }) })));
  never("a deal ended another way", old, old.map((p) => ranOut(p, 0.03, { ended: endedAt("RELEASED") })));
  never("a deal not ended", old, old.map((p) => { const { ended, ...c } = ranOut(p); return c as PlayerContract; }));
  never("a man not in free agents (signed again)", old.map((p) => ({ ...p, teamId: T1 })), old.map((p) => ranOut(p)), []);
  never("at IMMEDIATE", old, old.map((p) => ranOut(p)), old, "IMMEDIATE");
  never("at the third moment", old, old.map((p) => ranOut(p)), old, "LATE");

  it("never a starter at 31-32 (chance 0)", () => {
    const men = many("s", 800, 31);
    const people = world(men, men, men.map((p) => ranOut(p)), Object.fromEntries(men.map((p) => [String(p.bio.id), starter()])));
    expect(extra(people)).toStrictEqual([]);
  });
});

describe("the chances by role", () => {
  const N = 2000;
  const rate = (age: number, starts: () => SeasonStarts) => {
    const men = many(`r${age}`, N, age);
    const people = world(men, men, men.map((p) => ranOut(p)), Object.fromEntries(men.map((p) => [String(p.bio.id), starts()])));
    return extra(people).length / N;
  };
  it("starters and the rest, by age band", () => {
    const want = (q: number, base: number) => q * (1 - base);
    // The own-choice draw may take some first, so the extra share is q times what is left, within a loose band.
    for (const [age, band] of [[29, 0], [30, 0], [31, 1], [32, 1], [33, 2], [36, 2]] as const) {
      const s = LET_GO_STOP.starters[band];
      const r = LET_GO_STOP.rest[band];
      expect(Math.abs(rate(age, starter) - s), `starter ${age}`).toBeLessThan(0.04);
      expect(rate(age, starter)).toBeLessThanOrEqual(want(s, 0) + 0.04);
      expect(Math.abs(rate(age, bench) - r), `rest ${age}`).toBeLessThan(0.05);
    }
  });
  it("a man with no starts record counts as the rest", () => {
    const men = many("ns", N, 31);
    const people = world(men, men, men.map((p) => ranOut(p)));
    expect(Math.abs(extra(people).length / N - LET_GO_STOP.rest[1])).toBeLessThan(0.05);
  });
});

describe("determinism", () => {
  const men = many("d", 500, 32);
  const people = () => world(men, men, men.map((p) => ranOut(p)));
  it("same seed, same result; another seed, another", () => {
    expect(run(people(), "SLOW", true, "s1")).toStrictEqual(run(people(), "SLOW", true, "s1"));
    expect(gone(run(people(), "SLOW", true, "s1"))).not.toStrictEqual(gone(run(people(), "SLOW", true, "s2")));
  });
  it("does not depend on the order men are listed in", () => {
    const rev = world([...men].reverse(), [...men].reverse(), men.map((p) => ranOut(p)));
    expect(gone(run(rev, "SLOW", true)).sort()).toStrictEqual(gone(run(people(), "SLOW", true)).sort());
  });
});
