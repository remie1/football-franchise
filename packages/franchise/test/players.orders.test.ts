import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, ATTR_SCALE, DEFAULT_LEAGUE_RULES, createRng, playerId, positionOverall, staffId, teamId,
  type AttributeMap, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type GameParticipation, type Injury, type PlayerState,
  type Position, type SaveFile, type StaffRole, type StaffState, type Team,
} from "@ff/contracts";
import { nextDay } from "../src/calendar/clock.js";
import { STARTERS } from "../src/draft/board.js";
import { forget, lineupOrders, makeSave, readSave, runSeason, setLineupOrder, type GameResolver, type LeaguePeople, type LineupOrders } from "../src/index.js";
import { depthChartWeek } from "../src/players/depthChart.js";
import { JOBS, handOutJobs, settle, sideOf, unitOf, type OrderList, type Spot } from "../src/players/orderRules.js";
import { PLAYER_STEP_PREFIX, playerSteps } from "../src/players/steps.js";
import { emptyMemory, type PlayerMemory } from "../src/players/types.js";
import { SEASON, league, resolve, startingPeople } from "./playersWorld.js";

// ADR-110: a lineup set by hand. The rules on a team of a few men, then a season in the walk.

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const RULES = DEFAULT_LEAGUE_RULES;
const T = teamId("T1");

function man(id: string, position: Position, rating: number): PlayerState {
  const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rating]));
  values["volatility"] = 50;
  return {
    bio: { id: playerId(id), displayName: id, position, age: 26, heightIn: 74, weightLb: 220, draft: "UDFA", creditedSeasons: 3 },
    attributes: { kind: "true", values, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: T,
  };
}
const staff: StaffState[] = (["HEAD_COACH", "OC", "DC", "STC"] as const).map((role: StaffRole) => ({
  id: staffId(`S-${role}`), displayName: role, role, age: 50, attributes: { talentEvaluation: 100 }, lineage: [], personalityType: "quiet", teamId: T,
  career: [{ level: "NFL" as const, role, team: T, employer: "T1", firstSeason: 2020, seasons: [] }],
  ...(role === "HEAD_COACH" ? { lineup: { incumbent: 50, veteran: 50, form: 50 } } : {}),
}));

const injury = (since: CalendarStamp): Injury => ({ kind: "ankle", weeksRemaining: 3, playable: false, setting: "GAME", band: "SHORT", since });
type Chart = Team["depthChart"];
const ids = (list: readonly string[]) => list.map(playerId);
const day7 = (week: number, phase: CalendarStamp["phase"] = "REGULAR_SEASON"): CalendarStamp => ({ season: 2026, phase, week, day: 7 });

/** One team, walked by hand: the weekly step, the user's orders and the telling, on a save of just what they read. */
class World {
  players: PlayerState[];
  team: Team;
  memory: PlayerMemory = emptyMemory();
  calendar: CalendarStamp;
  events: FranchiseEventEnvelope[] = [];

  constructor(men: readonly PlayerState[], at: CalendarStamp = day7(1)) {
    this.players = [...men];
    const depthChart: Chart = {};
    for (const p of men) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    this.team = { id: T, displayName: "T1", city: "T1", roster: men.map((p) => p.bio.id), staff: [], depthChart, capState: { capLimit: 0, committed: 0, deadMoney: 0 }, staffBudget: { limit: 0, committed: 0 } };
    this.calendar = at;
    this.week(at);
  }
  week(at: CalendarStamp = nextDay({ ...this.calendar, day: 7 }, RULES)): FranchiseEvent[] {
    const stamp = { ...at, day: 7 };
    const r = depthChartWeek({ at: stamp, rules: RULES, seed: "orders", teams: [this.team], players: this.players, staff, memory: this.memory, reports: [] });
    this.team = r.teams[0]!; this.players = r.players; this.memory = r.memory; this.calendar = stamp;
    this.events.push(...r.events.map((event) => ({ seq: this.events.length, at: stamp, event })));
    return r.events;
  }
  hurt(...who: string[]) { this.condition(who, injury(this.calendar)); }
  heal(...who: string[]) { this.condition(who, undefined); }
  private condition(who: readonly string[], to: Injury | undefined) {
    this.players = this.players.map((p) => {
      if (!who.includes(String(p.bio.id))) return p;
      const { injury: _was, ...rest } = p.condition;
      return { ...p, condition: to ? { ...rest, injury: to } : rest };
    });
  }
  save(): SaveFile {
    return {
      calendar: this.calendar, worldSeed: "orders", leagueRules: RULES,
      world: { teams: [this.team], players: this.players, staff, development: { events: this.events, depthMemory: this.memory } },
    } as unknown as SaveFile;
  }
  set(position: Position, order: readonly string[]) {
    const next = setLineupOrder(this.save(), T, position, ids(order));
    this.team = next.world.teams[0]!;
    this.memory = next.world.development!.depthMemory as PlayerMemory;
  }
  untold(): FranchiseEvent[] { return lineupOrders(this.save(), T).untold; }
  /** The next day's telling step. */
  tell(): FranchiseEvent[] {
    const step = playerSteps({ development: true, injuries: true })[0]!;
    expect(step.id).toBe(`${PLAYER_STEP_PREFIX}orders`);
    const day = nextDay(this.calendar, RULES);
    const people = { teams: [this.team], players: this.players, picks: [], classes: [], freeAgents: [], playerMemory: this.memory } as LeaguePeople;
    const r = step.run(people, { day, season: day.season, seed: "orders", rules: RULES, games: [], state: { season: day.season, schedule: { season: day.season, games: [], byes: [] }, results: [], standings: [] } });
    if (r === undefined) return [];
    expect(r.people.teams).toBe(people.teams);
    this.players = r.people.players; this.memory = r.people.playerMemory!;
    this.events.push(...r.events.map((event) => ({ seq: this.events.length, at: day, event })));
    return r.events;
  }
  chart(position: Position): string[] { return (this.team.depthChart[position] ?? []).map(String); }
  morale(id: string): number { return this.players.find((p) => String(p.bio.id) === id)!.condition.morale; }
  text(): string { return JSON.stringify(this.save(), (_k, v: unknown) => (v instanceof Set ? [...v] : v)); }
}

/** The labels as [position, situation, up, down], and the battles' ends as [position, "ENDED", starter]. */
const told = (events: readonly FranchiseEvent[]) => events.flatMap((e) =>
  e.type === "DEPTH_CHART_CHANGED" ? [[e.payload.position, e.payload.situation, e.payload.up, e.payload.down].map((x) => (x === undefined ? "-" : String(x)))]
    : e.type === "POSITION_BATTLE_ENDED" ? [[e.payload.position, "ENDED", String(e.payload.starter)]] : []);
const morales = (events: readonly FranchiseEvent[]) => events.flatMap((e) => (e.type === "MORALE_CHANGED" ? [[String(e.payload.player), e.payload.delta]] : []));
const decidedBy = (events: readonly FranchiseEvent[]) => events.flatMap((e) => (e.type === "DEPTH_CHART_CHANGED" ? [e.payload.decidedBy] : []));
/** `untold` first, then the telling: the same events. */
function tells(w: World): FranchiseEvent[] {
  const expected = w.untold();
  const events = w.tell();
  expect(events.filter((e) => e.type === "DEPTH_CHART_CHANGED" || e.type === "POSITION_BATTLE_ENDED")).toEqual(expected);
  expect(w.tell()).toEqual([]);
  expect(w.untold()).toEqual([]);
  return events;
}

const line = () => [man("LT1", "LT", 85), man("LT2", "LT", 65), man("RT1", "RT", 80), man("RT2", "RT", 60), man("LG1", "LG", 75), man("LG2", "LG", 55)];
const passers = () => [man("A", "QB", 85), man("B", "QB", 70), man("C", "QB", 55)];

describe("who plays where (R1)", () => {
  const set = (o: Partial<Record<Position, string[]>>): OrderList => (Object.entries(o) as [Position, string[]][]).map(([position, men]) => ({ position, men: ids(men) }));
  const home = (id: string) => id.split("-")[0] as Position;
  const jobs = (orders: OrderList, unfit: string[] = []) => Object.fromEntries(
    [...handOutJobs(orders, (id) => !unfit.includes(id), home)].flatMap(([unit, men]) => [...men].map(([id, at]) => [`${unit} ${id}`, at] as const)).sort());

  it("sends the right tackle left, and home again once the left tackle is ahead of him", () => {
    expect(jobs(set({ LT: ["RT-a", "LT-a"] }))).toEqual({ "offense RT-a": "LT" });
    expect(jobs(set({ LT: ["LT-a", "RT-a"] }))).toEqual({ "offense LT-a": "LT" });
    expect(jobs(set({ LT: ["LT-a", "RT-a"] }), ["LT-a"])).toEqual({ "offense RT-a": "LT" });
    expect(jobs(set({ LT: ["LT-a"] }), ["LT-a"])).toEqual({});
  });

  it("moves the left tackle to guard while the right tackle takes his place", () => {
    expect(jobs(set({ LG: ["LT-a", "LG-a"], LT: ["RT-a", "LT-a"] }))).toEqual({ "offense LT-a": "LG", "offense RT-a": "LT" });
  });

  it("gives a man wanted away from home twice to the order set last, and to home only after", () => {
    expect(jobs(set({ LT: ["WR-a"], RT: ["WR-a"] }))).toEqual({ "offense WR-a": "RT" });
    expect(jobs(set({ RT: ["WR-a"], LT: ["WR-a"] }))).toEqual({ "offense WR-a": "LT" });
    expect(jobs(set({ LT: ["RT-a"], RT: ["RT-a", "RT-b"] }))).toEqual({ "offense RT-a": "LT", "offense RT-b": "RT" });
  });

  it("gives three receivers a job, one per side of the ball, and a punter may kick too", () => {
    expect(jobs(set({ WR: ["CB-a", "WR-a", "WR-b", "WR-c"] }))).toEqual({ "offense CB-a": "WR", "offense WR-a": "WR", "offense WR-b": "WR" });
    expect(jobs(set({ WR: ["CB-a"], CB: ["CB-a"] }))).toEqual({ "defense CB-a": "CB", "offense CB-a": "WR" });
    expect(jobs(set({ K: ["P-a"], P: ["P-a"] }))).toEqual({ "K P-a": "K", "P P-a": "P" });
    expect(jobs(set({ QB: ["QB-a"], FB: ["WR-a"] }), ["QB-a"])).toEqual({});
  });

  it("has a job count for every position, in the units the rules name", () => {
    expect(Object.keys(JOBS).sort()).toEqual(Object.keys(STARTERS).sort());
    expect([unitOf("QB"), unitOf("CB"), unitOf("K"), unitOf("P")]).toEqual(["offense", "defense", "K", "P"]);
    expect([sideOf("LS"), JOBS.DT, JOBS.OLB, JOBS.WR, JOBS.CB]).toEqual(["special", 2, 1, 3, 3]);
  });
});

describe("setting an order, and taking it back (R3)", () => {
  it("puts the board as set at once, and leaves the save as it was when taken back", () => {
    const w = new World([...line(), ...passers()]);
    const before = w.text();
    w.set("QB", ["B", "A"]);
    expect(w.chart("QB")).toEqual(["B", "A", "C"]);
    w.set("LT", ["RT1", "LT1"]);
    w.set("QB", ["C"]);
    w.set("QB", []);
    w.set("LT", []);
    expect(w.text()).toBe(before);
    expect(w.memory.orders).toBeUndefined();
    expect(w.tell()).toEqual([]);
  });

  it("does the same over an order told earlier, and over a change of a told order", () => {
    const w = new World([...line(), ...passers()]);
    w.set("QB", ["B"]);
    tells(w);
    let before = w.text();
    w.set("LT", ["LT2"]);
    w.set("LT", []);
    expect(w.text()).toBe(before);
    w.set("LT", ["LT2"]);
    tells(w);
    before = w.text();
    w.set("LT", ["RT1"]);
    w.set("LT", ["LT2"]);
    expect(w.text()).toBe(before);
    w.set("QB", ["C"]); // Not the one set last: back again, it is still where it was.
    w.set("QB", ["B"]);
    expect(w.text()).toBe(before);
  });

  it("keeps a position it does not touch exactly, and fills in for a man who is away", () => {
    const w = new World(line());
    const was = w.team.depthChart;
    w.set("LT", ["RT1", "LT1"]);
    expect(w.chart("LT")).toEqual(["RT1", "LT1", "LT2"]);
    expect(w.chart("RT")).toEqual(["RT2"]);
    expect(w.team.depthChart.LG).toBe(was.LG);
    expect(Object.keys(w.team.depthChart)).toEqual(Object.keys(was));
  });

  it("adds a position with no key at the end, and says who is wrong", () => {
    const w = new World(passers());
    w.set("FB", ["C"]);
    expect(Object.keys(w.team.depthChart).at(-1)).toBe("FB");
    expect(w.chart("QB")).toEqual(["A", "B", "C"]);
    expect(() => w.set("XX" as Position, ["A"])).toThrow(/no position XX/);
    expect(() => w.set("QB", ["NOBODY"])).toThrow(/roster/);
    expect(() => w.set("QB", ["A", "A"])).toThrow(/once/);
    const bare = w.save();
    delete (bare.world as { development?: unknown }).development;
    expect(() => setLineupOrder(bare, T, "QB", [])).toThrow(/no weekly lineup/);
  });
});

describe("every row of who is told what (R6)", () => {
  /** One man, A, goes out of the starters and B comes in. */
  const spot = (o: Partial<Spot> = {}) => {
    const said: string[][] = [];
    const r = settle({
      team: T, position: "QB", was: ["A"], now: ["B"], at: day7(3), weekly: false, open: false, remembered: [],
      onRoster: () => true, fit: () => true, away: new Set(), startsElsewhere: () => false, justReturned: () => false, formDropped: () => false,
      change: (situation, up, down) => said.push([situation, up ?? "-", down ?? "-"]),
      ...o,
    });
    return { said, held: r.held, remembered: r.remembered.map((e) => [String(e.player), String(e.cover), e.moved === true]) };
  };
  const entry = (player: string, cover: string, moved = false) => ({ team: T, position: "QB" as const, player: playerId(player), cover: playerId(cover), since: day7(1), ...(moved ? { moved } : {}) });
  const out = (id: string) => id !== "A";
  const nothing = { said: [], held: [], remembered: [] };

  it("hurt, away, gone or gone home", () => {
    expect(spot({ fit: out })).toEqual({ said: [["INJURY_COVER", "B", "A"]], held: [], remembered: [["A", "B", false]] });
    expect(spot({ fit: out, now: [] })).toEqual({ ...nothing, held: ["A"] });
    expect(spot({ away: new Set(["A"]) })).toEqual({ ...nothing, remembered: [["A", "B", true]] });
    expect(spot({ away: new Set(["A"]), now: [] })).toEqual({ ...nothing, held: ["A"] });
    expect(spot({ onRoster: out })).toEqual(nothing);
    expect(spot({ startsElsewhere: (id) => id === "A" })).toEqual(nothing);
  });

  it("benched, with the label the man can see", () => {
    const label = (o: Partial<Spot>) => spot(o).said[0]?.[0];
    expect(spot({ remembered: [entry("B", "A", true)] })).toEqual(nothing);
    expect(label({ remembered: [entry("B", "A")] })).toBe("STARTER_RETURNS");
    expect(label({ weekly: true, open: true })).toBe("STARTER_RETURNS");
    expect(label({ open: true, justReturned: () => true })).toBe("OPEN_COMPETITION");
    expect(label({ justReturned: () => true, formDropped: () => true })).toBe("KEPT_AFTER_INJURY");
    expect(label({ formDropped: () => true })).toBe("FORM");
    expect(label({})).toBe("SUDDEN");
  });

  it("a returning man: into a place nobody loses, into his cover's, or left out", () => {
    expect(spot({ was: [], remembered: [entry("B", "C")] }).said).toEqual([["STARTER_RETURNS", "B", "-"]]);
    expect(spot({ was: [] })).toEqual(nothing);
    expect(spot({ fit: out, remembered: [entry("B", "C")] })).toEqual({ said: [["STARTER_RETURNS", "B", "-"]], held: [], remembered: [["A", "B", false]] });
    // His cover's place, though he stands first in the line.
    expect(spot({ was: ["D", "C"], now: ["B", "E"], remembered: [entry("B", "C")] }).said).toEqual([["STARTER_RETURNS", "B", "C"], ["SUDDEN", "E", "D"]]);
    const left = { was: ["C"], now: ["C"], remembered: [entry("B", "C")] };
    expect(spot(left)).toEqual({ ...nothing, said: [["KEPT_AFTER_INJURY", "C", "B"]] });
    expect(spot({ ...left, fit: (id) => id !== "B" })).toEqual({ ...nothing, remembered: [["B", "C", false]] });
    expect(spot({ ...left, away: new Set(["B"]) })).toEqual({ ...nothing, remembered: [["B", "C", true]] });
    expect(spot({ ...left, remembered: [entry("B", "C", true)] })).toEqual(nothing);
    expect(spot({ ...left, fit: (id) => id !== "B", remembered: [entry("B", "C", true)] }).remembered).toEqual([["B", "C", false]]);
  });
});

describe("who is told what, at the telling", () => {
  it("calls a change SUDDEN by the user, with the morale of one, and keeps the board", () => {
    const w = new World(passers());
    w.set("QB", ["B", "A"]);
    const board = w.team.depthChart;
    const events = tells(w);
    expect(told(events)).toEqual([["QB", "SUDDEN", "B", "A"]]);
    expect(decidedBy(events)).toEqual(["HUMAN"]);
    expect(morales(events)).toEqual([["A", -10], ["B", 2]]);
    expect(w.morale("A")).toBe(-10);
    expect(w.team.depthChart).toBe(board);
    expect(w.memory.weeksInJob).toEqual({ "T1/QB/B": 0 });
    expect(w.memory.orders!["T1"]).toEqual({ set: [{ position: "QB", men: ids(["B", "A"]) }] });
  });

  it("calls it FORM when his play had slipped, and open competition in camp and the preseason", () => {
    const form = new World(passers());
    form.memory = { ...form.memory, grades: { ...form.memory.grades, A: { game: [70, 30], practice: [] } } };
    form.set("QB", ["B"]);
    expect(told(tells(form))).toEqual([["QB", "FORM", "B", "A"]]);
    const camp = new World(passers(), day7(1, "PRESEASON"));
    camp.set("QB", ["C"]);
    expect(told(tells(camp))).toEqual([["QB", "OPEN_COMPETITION", "C", "A"]]);
  });

  it("ends an open competition at a position you set, also when you name the man who has it", () => {
    for (const [order, expected] of [[["B"], [["QB", "OPEN_COMPETITION", "B", "A"], ["QB", "ENDED", "B"]]], [["A", "B", "C"], [["QB", "ENDED", "A"]]]] as const) {
      const w = new World(passers());
      w.memory = { ...w.memory, battles: [{ team: T, position: "QB", players: ids(["A", "B"]), declared: w.calendar }] };
      w.set("QB", order);
      expect(told(tells(w))).toEqual(expected);
      expect(w.memory.battles).toEqual([]);
    }
  });

  it("says nothing to men who only change places", () => {
    const w = new World([man("W1", "WR", 90), man("W2", "WR", 80), man("W3", "WR", 70), man("W4", "WR", 60)]);
    w.set("WR", ["W3", "W1", "W2", "W4"]);
    expect(tells(w)).toEqual([]);
    expect(w.chart("WR")).toEqual(["W3", "W1", "W2", "W4"]);
  });

  it("calls it KEPT_AFTER_INJURY when he had his job back that very week", () => {
    const w = new World(passers());
    w.hurt("A");
    w.week();
    w.heal("A");
    expect(told(w.week())).toEqual([["QB", "STARTER_RETURNS", "A", "B"]]);
    w.set("QB", ["B", "A"]);
    expect(told(tells(w))).toEqual([["QB", "KEPT_AFTER_INJURY", "B", "A"]]);
  });

  it("tells a hurt man once, when he is back, that he has lost his job", () => {
    const w = new World(passers());
    w.hurt("A");
    expect(told(w.week())).toEqual([["QB", "INJURY_COVER", "B", "A"]]);
    w.set("QB", ["B", "A"]);
    expect(tells(w)).toEqual([]);
    expect(w.week()).toEqual([]);
    w.heal("A");
    const back = w.week();
    expect(told(back)).toEqual([["QB", "KEPT_AFTER_INJURY", "B", "A"]]);
    expect(decidedBy(back)).toEqual(["HUMAN"]);
    expect(morales(back)).toEqual([["A", -4], ["B", 2]]);
    expect(w.memory.injuredStarters).toEqual([]);
    expect(w.week()).toEqual([]);
  });

  it("gives an order given back to the staff", () => {
    const w = new World(passers());
    w.set("QB", ["C"]);
    tells(w);
    w.set("QB", []);
    expect(tells(w)).toEqual([]);
    expect(w.memory.orders).toBeUndefined();
    expect(told(w.week())).toEqual([["QB", "SUDDEN", "A", "C"]]);
  });
});

describe("the weekly step at a position of yours (R5)", () => {
  it("keeps the order week after week: no coach's call, and no battle declared", () => {
    const w = new World(passers(), day7(1, "TRAINING_CAMP"));
    w.set("QB", ["C", "A"]);
    tells(w);
    for (let week = 2; week <= 4; week++) {
      expect(w.week()).toEqual([]);
      expect(w.chart("QB")).toEqual(["C", "A", "B"]);
    }
    expect(w.memory.weeksInJob["T1/QB/C"]).toBe(3);
  });

  it("gives a hurt man first in the order the job when he is fit, and lets the next one cover", () => {
    const w = new World(passers());
    w.hurt("B");
    w.set("QB", ["B", "C"]);
    expect(w.chart("QB")).toEqual(["C", "A"]);
    tells(w);
    w.heal("B");
    const back = w.week();
    expect(told(back)).toEqual([["QB", "STARTER_RETURNS", "B", "C"]]);
    expect(morales(back)).toEqual([["C", -1], ["B", 2]]);
    w.hurt("B");
    const out = w.week();
    expect(told(out)).toEqual([["QB", "INJURY_COVER", "C", "B"]]);
    expect(morales(out)).toEqual([["C", 2]]);
    expect(w.memory.injuredStarters).toEqual([{ team: T, position: "QB", player: "B", cover: "C", since: w.calendar }]);
    w.heal("B");
    expect(told(w.week())).toEqual([["QB", "STARTER_RETURNS", "B", "C"]]);
    expect(w.memory.injuredStarters).toEqual([]);
  });

  it("drops from the order a man who has left, and the order with its last man", () => {
    const w = new World(passers());
    w.set("QB", ["C", "B"]);
    tells(w);
    w.team = { ...w.team, roster: w.team.roster.filter((id) => String(id) !== "C") };
    expect(w.week()).toEqual([]);
    expect(w.memory.orders!["T1"]!.set[0]!.men).toEqual(["B"]);
    w.team = { ...w.team, roster: ids(["A"]) };
    w.week();
    expect("orders" in w.memory).toBe(false);
  });

  it("does not let a man the order leaves out pass one who holds a job on the read", () => {
    const w = new World([man("W1", "WR", 90), man("W2", "WR", 80), man("W3", "WR", 70), man("W4", "WR", 60)]);
    w.set("WR", ["W4"]);
    expect(w.chart("WR")).toEqual(["W4", "W1", "W2", "W3"]);
    tells(w);
    w.players = w.players.map((p) => (String(p.bio.id) === "W3" ? { ...man("W3", "WR", 99), condition: p.condition } : p));
    expect(w.week()).toEqual([]);
    expect(w.chart("WR")).toEqual(["W4", "W1", "W2", "W3"]);
  });

  it("ends a battle that stands at a position of yours", () => {
    const w = new World(passers());
    w.set("QB", ["A"]);
    tells(w);
    w.memory = { ...w.memory, battles: [{ team: T, position: "QB", players: ids(["A", "B"]), declared: w.calendar }] };
    expect(told(w.week())).toEqual([["QB", "ENDED", "A"]]);
    expect(w.memory.battles).toEqual([]);
  });
});

describe("a man who starts somewhere else", () => {
  it("is filled in for at home without a label, and has his place back without one when the order lets him go", () => {
    const w = new World(line());
    w.set("LT", ["LT1", "LG1"]);
    expect(tells(w)).toEqual([]);
    w.hurt("LT1");
    const out = w.week();
    // The guard moves to tackle: told at tackle only, and his own position is filled without a label.
    expect(told(out)).toEqual([["LT", "INJURY_COVER", "LG1", "LT1"]]);
    expect([w.chart("LT"), w.chart("LG")]).toEqual([["LG1", "LT2"], ["LG2"]]);
    expect(w.memory.injuredStarters).toContainEqual({ team: T, position: "LG", player: "LG1", cover: "LG2", since: w.calendar, moved: true });
    expect(w.week()).toEqual([]);
    w.heal("LT1");
    const back = w.week();
    // The guard goes home, so nobody loses a job to the man coming back.
    expect(told(back)).toEqual([["LT", "STARTER_RETURNS", "LT1", "-"]]);
    expect(morales(back)).toEqual([["LT1", 2]]);
    expect(w.chart("LG")).toEqual(["LG1", "LG2"]);
    expect(morales(back).filter(([id]) => String(id).startsWith("LG"))).toEqual([]);
    expect(w.memory.injuredStarters).toEqual([]);
    expect(w.memory.weeksInJob["T1/LG/LG1"]).toBe(1);
  });

  it("is moved and given back by the user without a word at home", () => {
    const w = new World(line());
    w.set("LT", ["LG1"]);
    const moved = tells(w);
    expect(told(moved)).toEqual([["LT", "SUDDEN", "LG1", "LT1"]]);
    expect(w.memory.injuredStarters).toEqual([expect.objectContaining({ position: "LG", player: "LG1", cover: "LG2", moved: true })]);
    w.set("LT", []);
    expect(w.chart("LG")).toEqual(["LG1", "LG2"]);
    expect(tells(w).filter((e) => e.type === "DEPTH_CHART_CHANGED" && e.payload.position === "LG")).toEqual([]);
    expect(w.memory.injuredStarters).toEqual([]);
  });

  it("who is hurt while he is away is an injured starter at home like any other", () => {
    const w = new World(line());
    w.set("LT", ["LG1"]);
    tells(w);
    w.hurt("LG1");
    expect(told(w.week())).toEqual([["LT", "INJURY_COVER", "LT1", "LG1"]]);
    expect(w.memory.injuredStarters.find((e) => e.position === "LG")).toEqual(expect.not.objectContaining({ moved: true }));
    w.heal("LG1");
    const back = w.week();
    // Fit again, the order takes him again: still away, and marked so.
    expect(told(back)).toEqual([["LT", "STARTER_RETURNS", "LG1", "LT1"]]);
    expect(w.memory.injuredStarters).toContainEqual(expect.objectContaining({ position: "LG", player: "LG1", moved: true }));
  });

  it("who was hurt and is fit again but away is marked moved", () => {
    const w = new World(line());
    w.hurt("LG1");
    w.week();
    w.set("LT", ["LG1"]);
    tells(w);
    w.heal("LG1");
    w.week();
    expect(w.chart("LT")[0]).toBe("LG1");
    expect(w.memory.injuredStarters).toContainEqual(expect.objectContaining({ position: "LG", player: "LG1", moved: true }));
    w.set("LT", []);
    expect(w.chart("LG")).toEqual(["LG1", "LG2"]);
    tells(w);
    expect(w.memory.injuredStarters).toEqual([]);
  });
});

describe("what the room shows (R7)", () => {
  it("lists every man of the 53 once, the hurt in their places, with the coordinator's words", () => {
    const w = new World([...passers(), man("R1", "RB", 70)]);
    w.hurt("A");
    w.week();
    const room = () => lineupOrders(w.save(), T);
    const qb = () => room().positions.find((p) => p.position === "QB")!;
    expect(room().positions.map((p) => p.position)).toEqual(Object.keys(STARTERS));
    for (const p of room().positions) expect([...p.men, ...p.others].map((m) => String(m.player)).sort()).toEqual(["A", "B", "C", "R1"]);
    expect(qb().coach).toBe("S-OC");
    expect(qb().men.map((m) => String(m.player))).toEqual(["A", "B", "C"]);
    expect(qb().men.map((m) => m.says.place)).toEqual([1, 2, 3]);
    expect(qb().men[1]!.says.gap).toBe("WELL_BEHIND");
    // Where nobody is in line they are measured against each other.
    const kicker = room().positions.find((p) => p.position === "K")!;
    expect(kicker.men).toEqual([]);
    expect(kicker.others[0]!.says.place).toBe(1);
    expect(kicker.others.at(-1)!.says.place).toBeGreaterThan(1);
    w.set("QB", ["C", "A"]);
    expect(qb().yours).toBe(true);
    expect(qb().men.map((m) => String(m.player))).toEqual(["C", "A", "B"]);
    const nobody = w.save();
    nobody.world.staff = [];
    expect(lineupOrders(nobody, T).positions[0]).not.toHaveProperty("coach");
  });

  it("starts each word at its border", () => {
    const w = new World([man("A", "QB", 70), man("B", "QB", 70)]);
    const says = (game: number[], practice: number[]) => {
      w.memory = { ...w.memory, grades: { A: { game, practice } } };
      return lineupOrders(w.save(), T).positions[0]!.men.find((m) => String(m.player) === "A")!.says;
    };
    expect(says([], [])).not.toHaveProperty("games");
    expect(says([], [])).not.toHaveProperty("practice");
    expect(says([57.5], []).games).toBe("GOOD");
    expect(says([57], [])).not.toHaveProperty("games");
    expect(says([42], []).games).toBe("POOR");
    expect(says([60, 35], [])).not.toHaveProperty("games", "GOOD");
    expect(says([80, 60, 60], [])).not.toHaveProperty("games");
    expect(says([], [90]).practice).toBe("BETTER");
    expect(says([], [50]).practice).toBe("WORSE");
    expect(says([], [70])).not.toHaveProperty("practice");
    w.hurt("A");
    expect(Object.keys(says([42], [50])).filter((k) => k === "practice" || k === "games")).toEqual([]);
    // Level men are even; the one he rates first has no gap.
    const two = lineupOrders(w.save(), T).positions[0]!.men.map((m) => m.says);
    expect(two.filter((s) => s.place === 1 && s.gap === undefined)).toHaveLength(1);
    expect(two.find((s) => s.place === 2)!.gap).toBe("EVEN");
  });
});

/** Every man in every position's lists, with the middle and the half width of his range. */
const ranges = (room: LineupOrders) => room.positions.flatMap((p) => [...p.men, ...p.others].map((m) => ({
  position: p.position, id: String(m.player), place: m.says.place, ...m.says.range!, middle: (m.says.range!.low + m.says.range!.high) / 2, half: (m.says.range!.high - m.says.range!.low) / 2,
})));
/** Whole numbers on the scale, the right way round, and by place the middles never go up. */
function sound(room: LineupOrders) {
  const all = ranges(room);
  for (const r of all) {
    expect([Number.isInteger(r.low), Number.isInteger(r.high)]).toEqual([true, true]);
    expect(r.low).toBeGreaterThanOrEqual(ATTR_SCALE.min);
    expect(r.high).toBeLessThanOrEqual(ATTR_SCALE.max);
    expect(r.low).toBeLessThanOrEqual(r.high);
  }
  for (const p of room.positions) {
    // A range cut off at an end of the scale has lost its middle.
    const byPlace = all.filter((r) => r.position === p.position && r.low > ATTR_SCALE.min && r.high < ATTR_SCALE.max).sort((a, b) => a.place - b.place || b.middle - a.middle);
    // Men outside the line can share a place, so their middles may differ; a better place never has a lower one.
    for (let i = 1; i < byPlace.length; i++) expect(byPlace[i]!.middle).toBeLessThanOrEqual(byPlace[i - 1]!.middle);
  }
}

describe("the range he gives (H17)", () => {
  /** Men whose ratings differ from one another, so that each is another player at another position. */
  const uneven = (id: string, position: Position): PlayerState => {
    const p = man(id, position, 60);
    const rng = createRng("uneven", id);
    const values: AttributeMap = Object.fromEntries(ACTIVE.map((a) => [a, rng.int(40, 80)]));
    return { ...p, attributes: { ...p.attributes, values: { ...values, volatility: 50 } } };
  };
  const squad = () => (Object.keys(STARTERS) as Position[]).flatMap((position) => [uneven(`${position}-1`, position), uneven(`${position}-2`, position)]);
  /** The save with every coach's eye at `eye`. */
  const eyed = (w: World, eye: number): SaveFile => {
    const save = w.save();
    save.world.staff = staff.map((c) => ({ ...c, attributes: { talentEvaluation: eye } }));
    return save;
  };
  const home = (id: string) => id.split("-")[0] as Position;

  it("is whole numbers on the scale, one width for a coordinator at home and wider away", () => {
    const w = new World(squad());
    for (const eye of [0, 10, 50, 90, 95, 100]) {
      const room = lineupOrders(eyed(w, eye), T);
      sound(room);
      for (const side of ["offense", "defense", "special"] as const) {
        const here = ranges(room).filter((r) => sideOf(r.position) === side && r.low > ATTR_SCALE.min && r.high < ATTR_SCALE.max);
        const athome = new Set(here.filter((r) => home(r.id) === r.position).map((r) => r.half));
        const away = new Set(here.filter((r) => home(r.id) !== r.position).map((r) => r.half));
        expect([athome.size, away.size]).toEqual([1, 1]);
        expect([...away][0]!).toBeGreaterThan([...athome][0]!);
      }
    }
  });

  it("is narrower for a coordinator with a better eye", () => {
    const w = new World(squad());
    const [good, poor] = [ranges(lineupOrders(eyed(w, 90), T)), ranges(lineupOrders(eyed(w, 10), T))];
    const width = new Map(poor.map((r) => [`${r.position}/${r.id}`, r.high - r.low]));
    for (const r of good) expect(r.high - r.low).toBeLessThan(width.get(`${r.position}/${r.id}`)!);
  });

  it("is not given while nobody holds the coordinator's job", () => {
    const save = new World(squad()).save();
    save.world.staff = staff.filter((c) => c.role !== "DC");
    for (const { position, men, others } of lineupOrders(save, T).positions) {
      for (const { says } of [...men, ...others]) expect(says.range !== undefined, position).toBe(sideOf(position) !== "defense");
    }
  });

  it("gives no exact difference between two positions away", () => {
    const w = new World(squad());
    const all = ranges(lineupOrders(eyed(w, 50), T));
    const middle = new Map(all.map((r) => [`${r.position}/${r.id}`, r.middle]));
    const values = new Map(w.players.map((p) => [String(p.bio.id), p.attributes.values]));
    // Under one coordinator: across two of them the blurs differ anyway.
    const pairs = all.filter((r) => r.position !== home(r.id) && sideOf(r.position) === sideOf(home(r.id)));
    const given = pairs.filter((r) =>
      r.middle - middle.get(`${home(r.id)}/${r.id}`)! === Math.round(positionOverall(r.position, values.get(r.id)!) - positionOverall(home(r.id), values.get(r.id)!)));
    expect(pairs.length).toBeGreaterThan(200);
    expect(given.length / pairs.length).toBeLessThan(0.3);
  });

  it("is the same from the same save, also after an order is set and taken back", () => {
    const w = new World(squad());
    const room = () => ranges(lineupOrders(w.save(), T));
    const before = room();
    expect(room()).toEqual(before);
    w.set("LT", ["RT-1", "LT-1"]);
    const set = new Map(room().map((r) => [`${r.position}/${r.id}`, [r.low, r.high]]));
    for (const r of before) expect(set.get(`${r.position}/${r.id}`)).toEqual([r.low, r.high]);
    w.set("LT", []);
    expect(room()).toEqual(before);
  });
});

describe("forget", () => {
  it("takes men gone out of the orders, and empty orders with them", () => {
    const memory: PlayerMemory = {
      ...emptyMemory(),
      orders: {
        T1: {
          set: [{ position: "QB", men: ids(["A", "B"]) }, { position: "LT", men: ids(["B"]) }],
          before: { chart: { QB: ids(["A", "B"]) }, set: [{ position: "QB", men: ids(["B"]) }], returned: ids(["B"]), at: day7(1) },
        },
        T2: { set: [{ position: "QB", men: ids(["B"]) }] },
      },
    };
    expect(forget(memory, new Set(["B"])).orders).toEqual({
      T1: { set: [{ position: "QB", men: ["A"] }], before: { chart: { QB: ["A"] }, set: [], returned: [], at: day7(1) } },
    });
    expect("orders" in forget({ ...emptyMemory(), orders: { T2: memory.orders!["T2"]! } }, new Set(["B"]))).toBe(false);
    expect("orders" in forget(emptyMemory(), new Set(["B"]))).toBe(false);
  });
});

describe("through a season", () => {
  const both = { development: true, injuries: true } as const;
  // The test league's own report draws every man's contests from one stream per game, so a lineup with a man
  // more or less would move the opponent's grades. Here each man's line is his own.
  const perMan: GameResolver = (game, seed, people) => {
    const out = resolve(game, seed, people);
    if (!("extras" in out)) return out;
    const { participation } = out.extras as { participation: GameParticipation[] };
    const own = participation.map((line) => {
      const rng = createRng(seed, "orders-game").fork(String(line.player));
      return { ...line, contests: line.contests.map((c) => ({ ...c, won: rng.int(0, 10), lost: rng.int(0, 10) })) };
    });
    return { result: out.result, extras: { participation: own } };
  };
  const base = { league, season: SEASON, seed: league.seed, resolve: perMan, through: "YEAR" as const };
  const week = (n: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: n, day: 7 });
  const text = (x: unknown) => JSON.stringify(x, (_k, v: unknown) => (v instanceof Set ? [...v] : v));

  const first = runSeason({ ...base, people: startingPeople(), players: both, stopAfter: week(1) });
  const mine = first.people!.teams[0]!;
  const eventsOf = (r: typeof first) => r.stepEvents!.map((e) => e.envelope);
  const saveOf = (people: LeaguePeople, calendar: CalendarStamp, state: typeof first.state, events: readonly FranchiseEventEnvelope[]): SaveFile => {
    const save = makeSave({
      league: { ...league, teams: people.teams }, calendar, season: state, createdBy: "test", players: people.players,
      development: { events, depthMemory: people.playerMemory! },
    });
    return save;
  };

  /** A few orders for one team: a backup passer first, a right tackle at left, a corner at receiver, the punter to kick. */
  const ordered = (() => {
    let save = saveOf(first.people!, first.calendar, first.state, eventsOf(first));
    const chart = (p: Position) => mine.depthChart[p]!;
    const set = (position: Position, order: Team["roster"]) => { save = setLineupOrder(save, mine.id, position, order); };
    set("QB", [chart("QB")[1]!, chart("QB")[0]!]);
    set("LT", [chart("RT")[0]!, chart("LT")[0]!, chart("LT")[1]!]);
    set("WR", [chart("CB")[0]!, ...chart("WR").slice(0, 3)]);
    set("K", [chart("P")[0]!]);
    return save;
  })();
  const people: LeaguePeople = { ...first.people!, teams: ordered.world.teams, playerMemory: ordered.world.development!.depthMemory as PlayerMemory };
  const go = (from: LeaguePeople, state: typeof first.state, calendar: CalendarStamp, events: readonly FranchiseEventEnvelope[], to: number) =>
    runSeason({ ...base, people: from, players: both, resumeFrom: state, stepsDoneThrough: calendar, resumeEvents: events, stopAfter: week(to) });
  const straight = go(people, first.state, first.calendar, eventsOf(first), 18);
  const plain = go(first.people!, first.state, first.calendar, eventsOf(first), 18);

  // Measured here: inside for 93.8% of the 1,696 men at home, and for 87.1% of the 35,616 sightings away.
  it("holds the true overall for most men and not all, over all 32 teams", () => {
    const save = saveOf(first.people!, first.calendar, first.state, eventsOf(first));
    save.world.staff = [...first.people!.staff!];
    const players = new Map(save.world.players.map((p) => [String(p.bio.id), p]));
    const count = { home: [0, 0], away: [0, 0] };
    for (const team of save.world.teams) {
      const room = lineupOrders(save, team.id);
      sound(room);
      for (const r of ranges(room)) {
        const p = players.get(r.id)!;
        const truth = positionOverall(r.position, p.attributes.values);
        const tally = count[p.bio.position === r.position ? "home" : "away"];
        tally[0]! += truth >= r.low && truth <= r.high ? 1 : 0;
        tally[1]! += 1;
      }
    }
    expect(count.home[1]!).toBeGreaterThan(1500);
    for (const [inside, of] of [count.home, count.away]) {
      expect(inside! / of!).toBeGreaterThan(0.75);
      expect(inside! / of!).toBeLessThan(0.97);
    }
  });

  it("keeps the orders every week, and is the same season saved and loaded every week", () => {
    let now = { people, state: first.state, calendar: first.calendar, events: eventsOf(first) };
    for (let n = 2; n <= 18; n++) {
      const save = saveOf(now.people, now.calendar, now.state, now.events);
      const loaded = readSave(text(save));
      const r = go(
        { ...loaded.development!.people, staff: now.people.staff! }, loaded.save.world.season!, loaded.save.calendar, loaded.development!.events, n,
      );
      now = { people: r.people!, state: r.state, calendar: r.calendar, events: eventsOf(r) };

      const team = r.people!.teams.find((t) => t.id === mine.id)!;
      const byId = new Map(r.people!.players.map((p) => [String(p.bio.id), p]));
      const held = r.people!.playerMemory!.orders![String(mine.id)]!;
      expect(held.before, `week ${n}`).toBeUndefined();
      const fit = (id: string) => team.roster.map(String).includes(id) && (byId.get(id)!.condition.injury?.playable ?? true);
      const jobs = handOutJobs(held.set, fit, (id) => byId.get(id)!.bio.position);
      for (const { position, men } of held.set) {
        const away = (id: string) => (jobs.get(unitOf(position))?.get(id) ?? position) !== position;
        const expected = men.map(String).filter((id) => fit(id) && !away(id)).slice(0, JOBS[position]);
        expect((team.depthChart[position] ?? []).map(String).slice(0, expected.length), `week ${n} ${position}`).toEqual(expected);
      }
      for (const [position, list] of Object.entries(team.depthChart)) {
        expect(new Set(list).size, `week ${n} ${position}`).toBe(list.length);
        for (const id of list) expect(fit(String(id)), `week ${n} ${position} ${String(id)}`).toBe(true);
      }
    }
    for (const key of ["teams", "players", "freeAgents", "playerMemory"] as const) expect(text(now.people[key]), key).toBe(text(straight.people![key]));
    expect(text(now.state)).toBe(text(straight.state));
    expect(text(now.events)).toBe(text(eventsOf(straight)));
  }, 60_000);

  it("leaves the other teams' season as it was, and says nothing of orders where there are none", () => {
    const others = (r: typeof straight) => text(r.people!.teams.filter((t) => t.id !== mine.id));
    const theirMen = (r: typeof straight) => text(r.people!.players.filter((p) => p.teamId !== mine.id));
    expect(others(straight)).toBe(others(plain));
    expect(theirMen(straight)).toBe(theirMen(plain));
    expect(text(plain.people)).not.toContain('"orders"');
    expect(straight.events.some((e) => e.event.type === "DEPTH_CHART_CHANGED" && e.event.payload.decidedBy === "HUMAN")).toBe(true);
    expect(plain.events.some((e) => e.event.type === "DEPTH_CHART_CHANGED" && e.event.payload.decidedBy === "HUMAN")).toBe(false);
  });

  it("shows the telling as it will be sent, and the board is what is played", () => {
    const untold = lineupOrders(ordered, mine.id).untold;
    expect(untold.length).toBeGreaterThan(0);
    const day = nextDay(first.calendar, RULES);
    const next = runSeason({
      ...base, people, players: both, resumeFrom: first.state, stepsDoneThrough: first.calendar, resumeEvents: eventsOf(first),
      stopAfter: { ...week(2), day: 6 },
    });
    const sent = next.stepEvents!.filter((e) => e.step === `${PLAYER_STEP_PREFIX}orders`).map((e) => e.envelope);
    expect(sent.every((e) => e.at.week === day.week && e.at.day === day.day)).toBe(true);
    expect(sent.map((e) => e.event).filter((e) => e.type !== "MORALE_CHANGED")).toEqual(untold);
    expect(text(next.people!.teams.find((t) => t.id === mine.id)!.depthChart)).toBe(text(ordered.world.teams.find((t) => t.id === mine.id)!.depthChart));
  });
});
