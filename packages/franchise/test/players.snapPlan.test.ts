import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, POSITION_PROFILES, playerId, staffId, teamId,
  type AttributeMap, type CalendarStamp, type PersonalityType, type PlayerState, type Position, type StaffRole, type StaffState, type Team,
} from "@ff/contracts";
import { STARTERS } from "../src/draft/board.js";
import type { Lineup } from "../src/players/lineup.js";
import {
  CONTINUITY, REST, SITUATION, closeness, inStepOf, leaningOf, restGiven, restNeed, snapPlanWeek, type TeamSnapPlan,
} from "../src/players/snapPlan.js";
import { playerSteps } from "../src/players/steps.js";
import { emptyMemory, type PlayerMemory } from "../src/players/types.js";
import type { DayStepContext } from "../src/index.js";
import { SEASON as WORLD_SEASON, startingPeople } from "./playersWorld.js";

// ADR-097 build step 1: the weekly snap plan, computed and reported only, behind `snapSharing`.

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const AT: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 6, day: 7 };

function man(id: string, position: Position, rating: number, o: { stamina?: number; over?: Record<string, number> } = {}): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rating]));
  values["volatility"] = 50;
  if (o.stamina !== undefined) values["stamina"] = o.stamina;
  for (const [k, v] of Object.entries(o.over ?? {})) values[k] = v;
  return {
    bio: { id: playerId(id), displayName: id, position, age: 26, heightIn: 74, weightLb: 220, draft: "UDFA", creditedSeasons: 3 },
    attributes: { kind: "true", values, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: teamId("T1"),
  };
}
function team(players: readonly PlayerState[]): Team {
  const depthChart: Team["depthChart"] = {};
  for (const p of players) (depthChart[p.bio.position] ??= []).push(p.bio.id);
  return { id: teamId("T1"), displayName: "T1", city: "T1", roster: players.map((p) => p.bio.id), staff: [], depthChart, capState: { capLimit: 0, committed: 0, deadMoney: 0 }, staffBudget: { limit: 0, committed: 0 } };
}
function staffFor(lineup: Lineup, type: PersonalityType = "quiet"): StaffState[] {
  return (["HEAD_COACH", "OC", "DC", "STC"] as const).map((role: StaffRole) => ({
    id: staffId(`S-T1-${role}`), displayName: `T1 ${role}`, role, age: 50, attributes: { talentEvaluation: 100 }, lineage: [],
    personalityType: type, teamId: teamId("T1"),
    career: [{ level: "NFL" as const, role, team: teamId("T1"), employer: "T1", firstSeason: 2020, seasons: [] }],
    ...(role === "HEAD_COACH" ? { lineup } : {}),
  }));
}
const EVEN: Lineup = { incumbent: 50, veteran: 50, form: 50 };
function plan(players: readonly PlayerState[], o: { memory?: Partial<PlayerMemory>; lineup?: Lineup } = {}): TeamSnapPlan {
  const out = snapPlanWeek({
    at: AT, seed: "snap", teams: [team(players)], players, staff: staffFor(o.lineup ?? EVEN),
    memory: { ...emptyMemory(), ...(o.memory ?? {}) },
  });
  return out["T1"]!;
}
const shareOf = (p: TeamSnapPlan, position: Position, id: string) => p[position]!.find((e) => String(e.player) === id)!.share;

describe("the plan's shape", () => {
  const roster = [
    man("QB1", "QB", 70), man("QB2", "QB", 60),
    man("RB1", "RB", 70, { stamina: 40 }), man("RB2", "RB", 69), man("RB3", "RB", 50),
    ...["A", "B", "C", "D", "E"].map((x, i) => man(`WR${x}`, "WR", 75 - 3 * i)),
    man("K1", "K", 70), man("FB1", "FB", 60),
  ];

  it("is the same every time", () => {
    expect(plan(roster)).toStrictEqual(plan(roster));
  });

  it("sums to the starter count at each spot with a starter; none for a spot with no starters", () => {
    const p = plan(roster);
    for (const [position, entries] of Object.entries(p) as [Position, NonNullable<TeamSnapPlan[Position]>][]) {
      const sum = entries.reduce((s, e) => s + e.share, 0);
      expect(sum, position).toBeCloseTo(STARTERS[position], 6);
      for (const e of entries) { expect(e.share).toBeGreaterThanOrEqual(0); expect(e.share).toBeLessThanOrEqual(1); }
    }
    expect(p.WR!.length).toBe(5);
    expect(p.FB).toBeUndefined();
  });

  it("shares nothing where there is no second man on the chart", () => {
    expect(plan(roster).K).toStrictEqual([{ player: playerId("K1"), share: 1 }]);
  });
});

describe("rest", () => {
  it("a far worse next man takes about nothing; a close one takes snaps", () => {
    const far = plan([man("S", "RB", 80, { stamina: 30 }), man("B", "RB", 40)]);
    const close = plan([man("S", "RB", 80, { stamina: 30 }), man("B", "RB", 79)]);
    expect(shareOf(far, "RB", "B")).toBeLessThan(0.01);
    expect(shareOf(close, "RB", "B")).toBeGreaterThan(0.1);
  });

  it("a worn or low-stamina starter rests more than a fresh one", () => {
    const fresh = plan([man("S", "RB", 70, { stamina: 90 }), man("B", "RB", 70)]);
    const tired = plan([man("S", "RB", 70, { stamina: 30 }), man("B", "RB", 70)]);
    const worn = plan([man("S", "RB", 70, { stamina: 90 }), man("B", "RB", 70)], { memory: { snapPlanContact: { season: 2026, contact: { S: 500 } } } });
    expect(shareOf(tired, "RB", "B")).toBeGreaterThan(shareOf(fresh, "RB", "B"));
    expect(shareOf(worn, "RB", "B")).toBeGreaterThan(shareOf(fresh, "RB", "B"));
  });

  it("recent injuries weigh more than old ones, and no contact count means no contact term", () => {
    const p = man("S", "RB", 70, { stamina: 90 });
    const hurt = (season: number): Pick<PlayerMemory, "injuries" | "snapPlanContact"> => ({ injuries: { S: [{ kind: "x", band: "MINOR" as never, at: { ...AT, season } }] } });
    const none = restNeed(p, { injuries: {} }, AT);
    expect(restNeed(p, hurt(2026), AT)).toBeGreaterThan(restNeed(p, hurt(2022), AT));
    expect(restNeed(p, hurt(2022), AT)).toBeGreaterThan(none);
    expect(restNeed(p, { injuries: {}, snapPlanContact: { season: 2026, contact: {} } }, AT)).toBe(none);
  });

  it("a fresh-season starter rests less than the same man late in a heavy season", () => {
    const p = man("S", "RB", 70, { stamina: 90 });
    const at = (n: number) => restNeed(p, { injuries: {}, snapPlanContact: { season: 2026, contact: { S: n } } }, AT);
    expect(at(0)).toBeLessThan(at(300));
    expect(at(300)).toBeLessThan(at(REST.seasonContactFull));
    expect(at(REST.seasonContactFull * 3)).toBe(at(REST.seasonContactFull));
  });

  it("counts a history injury once when it was copied into memory, and once when it was not", () => {
    const stamp = { ...AT, season: 2025, week: 3 };
    const rec = { kind: "x", band: "MINOR" as never, at: stamp, healed: { ...stamp, week: 5 } };
    const base = man("S", "RB", 70, { stamina: 90 });
    const withHistory = { ...base, condition: { ...base.condition, injuryHistory: [{ kind: "x", weeks: 2, since: stamp, healed: rec.healed }] } } as unknown as PlayerState;
    const none = restNeed(base, { injuries: {} }, AT);
    const once = restNeed(base, { injuries: { S: [rec] } }, AT);
    expect(once).toBeGreaterThan(none);
    expect(restNeed(withHistory, { injuries: { S: [rec] } }, AT)).toBe(once);
    expect(restNeed(withHistory, { injuries: {} }, AT)).toBe(once);
    const other = { ...rec, at: { ...stamp, week: 9 } };
    expect(restNeed(withHistory, { injuries: { S: [other] } }, AT)).toBeGreaterThan(once);
  });

  it("has no age term: need reads only wear, injuries and stamina", () => {
    const young = man("S", "RB", 70, { stamina: 60 });
    const old = { ...young, bio: { ...young.bio, age: 36 } };
    expect(restNeed(old, { injuries: {} }, AT)).toBe(restNeed(young, { injuries: {} }, AT));
  });

  it("a form-leaning head coach shares more than an incumbent-leaning one", () => {
    const roster = [man("S", "RB", 70, { stamina: 50 }), man("B", "RB", 68)];
    const form = plan(roster, { lineup: { incumbent: 10, veteran: 50, form: 90 } });
    const incumbent = plan(roster, { lineup: { incumbent: 90, veteran: 50, form: 10 } });
    expect(shareOf(form, "RB", "B")).toBeGreaterThan(shareOf(incumbent, "RB", "B"));
    expect(leaningOf({ form: 90, incumbent: 10 })).toBeGreaterThan(1);
    expect(leaningOf({ form: 10, incumbent: 90 })).toBeLessThan(1);
  });

  it("closeness falls smoothly with the gap, and a better next man counts as even", () => {
    expect(closeness(-5)).toBe(1);
    expect(closeness(0)).toBe(1);
    expect(closeness(4)).toBeGreaterThan(closeness(8));
    expect(closeness(40)).toBeLessThan(0.001);
  });
});

describe("continuity (Q4 a)", () => {
  it("is high for jobs whose core is blocking or passing and low otherwise, from the profiles", () => {
    for (const p of ["QB", "LT", "LG", "C", "RG", "RT"] as const) expect(inStepOf(p), p).toBeGreaterThan(0.9);
    for (const p of ["RB", "WR", "CB", "DE", "DT", "FS", "K"] as const) expect(inStepOf(p), p).toBe(0);
    // Recomputed here from the profile, with no spot named.
    for (const p of Object.keys(POSITION_PROFILES) as Position[]) {
      const core = POSITION_PROFILES[p].core;
      const share = core.filter((id) => CONTINUITY.blocking.includes(id) || CONTINUITY.passing.includes(id)).length / core.length;
      expect(inStepOf(p)).toBeCloseTo(Math.min(1, share / CONTINUITY.full), 9);
    }
  });

  it("every continuity id is a registry id", () => {
    for (const id of [...CONTINUITY.blocking, ...CONTINUITY.passing, ...SITUATION.PASSING_DOWN, ...SITUATION.SHORT_YARDAGE]) expect(ACTIVE, id).toContain(id);
  });

  it("an in-step spot rotates far less than an open one, yet a badly worn man is still rested", () => {
    const need = REST.max;
    expect(restGiven(need, 1, 0, 1)).toBeLessThan(restGiven(need, 1, 0, 0) / 2);
    const line = (contact: number) => plan([man("S", "LT", 70, { stamina: 20 }), man("B", "LT", 70)], { memory: { snapPlanContact: { season: 2026, contact: { S: contact } } } });
    const open = plan([man("S", "RB", 70, { stamina: 20 }), man("B", "RB", 70)], { memory: { snapPlanContact: { season: 2026, contact: { S: 3000 } } } });
    expect(shareOf(line(3000), "LT", "B")).toBeLessThan(shareOf(open, "RB", "B"));
    expect(shareOf(line(3000), "LT", "B")).toBeGreaterThan(shareOf(line(0), "LT", "B"));
    expect(shareOf(line(3000), "LT", "B")).toBeGreaterThan(0.05);
  });
});

describe("situational men", () => {
  const starter = man("S", "RB", 70, { over: { catching: 50, routeRunning: 50, passBlock: 50, catchInTraffic: 50 } });
  const named = (backup: PlayerState) => plan([starter, backup])["RB"]!.find((e) => String(e.player) === "B")!.situations;

  it("names a man for passing downs only above the margin", () => {
    const bump = (by: number) => man("B", "RB", 60, { over: { catching: 50 + by, routeRunning: 50 + by, passBlock: 50 + by, catchInTraffic: 50 + by } });
    expect(named(bump(SITUATION.margin + 4))).toStrictEqual(["PASSING_DOWN"]);
    expect(named(bump(SITUATION.margin - 3))).toBeUndefined();
  });

  it("names a man for short yardage from run ratings, at most one man a situation", () => {
    const power = man("B", "RB", 60, { over: { power: 95, vision: 95, patience: 95 } });
    expect(named(power)).toContain("SHORT_YARDAGE");
    const two = plan([starter, man("B", "RB", 60, { over: { catching: 90, routeRunning: 90, passBlock: 90, catchInTraffic: 90 } }),
      man("C", "RB", 60, { over: { catching: 95, routeRunning: 95, passBlock: 95, catchInTraffic: 95 } })]);
    expect(two.RB!.filter((e) => e.situations?.includes("PASSING_DOWN")).map((e) => String(e.player))).toStrictEqual(["C"]);
  });

  it("names nobody for a job that holds none of the situation's ratings", () => {
    const p = plan([man("S", "K", 50), man("B", "K", 99)]);
    expect(p.K!.every((e) => e.situations === undefined)).toBe(true);
  });
});

describe("the switch", () => {
  const ctx = (): DayStepContext => ({
    day: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 3, day: 7 }, season: WORLD_SEASON, seed: "snap-week", rules: DEFAULT_LEAGUE_RULES, games: [],
    state: { season: WORLD_SEASON, schedule: { season: WORLD_SEASON, games: [], byes: [] }, results: [], standings: [] },
  });
  const run = (config: Parameters<typeof playerSteps>[0]) => playerSteps(config)[0]!.run(startingPeople(), ctx())!.people.playerMemory!;

  it("is off by default: no plans, and the switches are as before", () => {
    const off = run({ injuries: true });
    expect(off.snapPlans).toBeUndefined();
    expect(off.switches).toStrictEqual({ development: false, injuries: true });
    const explicit = run({ injuries: true, snapSharing: false });
    expect(explicit.switches).toStrictEqual({ development: false, injuries: true });
    expect("snapPlans" in explicit).toBe(false);
    expect(JSON.stringify(explicit)).toBe(JSON.stringify(off));
  });

  it("when on, records itself and keeps a plan for every team, leaving the rest of the memory as it was", () => {
    const on = run({ injuries: true, snapSharing: true });
    expect(on.switches).toStrictEqual({ development: false, injuries: true, snapSharing: true });
    const teams = startingPeople().teams;
    expect(Object.keys(on.snapPlans!).sort()).toStrictEqual(teams.map((t) => String(t.id)).sort());
    const { snapPlans: _plans, switches: _s, snapPlanContact: _c, ...rest } = on;
    const { switches: _o, ...base } = run({ injuries: true });
    expect(rest).toStrictEqual(base);
  });

  it("keeps this season's contact only when on, and starts it empty when the season changes", () => {
    expect("snapPlanContact" in run({ injuries: true })).toBe(false);
    const on = run({ injuries: true, snapSharing: true });
    expect(on.snapPlanContact).toStrictEqual({ season: WORLD_SEASON, contact: {} });
    const step = playerSteps({ injuries: true, snapSharing: true })[0]!;
    const stale: PlayerMemory = { ...emptyMemory(), snapPlanContact: { season: WORLD_SEASON - 1, contact: { X: 99 } } };
    const later = step.run({ ...startingPeople(), playerMemory: stale }, ctx())!.people.playerMemory!;
    expect(later.snapPlanContact).toStrictEqual({ season: WORLD_SEASON, contact: {} });
    const same: PlayerMemory = { ...emptyMemory(), snapPlanContact: { season: WORLD_SEASON, contact: { X: 99 } } };
    const kept = step.run({ ...startingPeople(), playerMemory: same }, ctx())!.people.playerMemory!;
    expect(kept.snapPlanContact).toStrictEqual({ season: WORLD_SEASON, contact: { X: 99 } });
  });

  it("refuses a value it does not take", () => {
    expect(() => playerSteps({ injuries: true, snapSharing: "yes" as unknown as boolean })).toThrow(RangeError);
  });
});

describe("the owner's rules", () => {
  it("snapPlan.ts holds no rule keyed by a listed position and names no age", () => {
    const text = readFileSync(new URL("../src/players/snapPlan.ts", import.meta.url), "utf8");
    expect(text).not.toMatch(/position\s*[!=]==/);
    expect(text).not.toMatch(/\bkey\s*[!=]==/);
    expect(text).not.toMatch(/\.age\b/);
    expect(text).not.toMatch(/STARTERS\.[A-Z]/);
    expect(text).not.toMatch(/POSITION_GROUP/);
  });
});
