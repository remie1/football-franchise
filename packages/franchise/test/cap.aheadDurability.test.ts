import { describe, it, expect } from "vitest";
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, playerId,
  type AttributeMap, type CalendarStamp, type PlayerState, type Position, type Team, type TeamId,
} from "@ff/contracts";
import {
  DURABILITY_READ, aheadOptionsOf, aheadView, buildLeague, capForecast, emptyMemory, expectedAvailability, rookieContract,
  type AheadDurability, type AheadOptions, type AheadView,
} from "../src/index.js";
import { overallWithCarry } from "../src/players/development.js";
import { REPLACEMENT_GRADE, type Rate } from "../src/draft/board.js";
import { aheadDurabilityOf, type RunSeasonInput } from "../src/season/runSeason.js";

// ADR-085 step 14 (durability, put to the owner 2026-11-27; built switched off): teams weigh the games a
// man is expected to be fit for. His points over the replacement grade are scaled by his expected share
// of games over the team's years against the league's mean share for his role. The view takes it in its
// options (`AheadOptions.durability`); a season's walk builds it from the league year's switch
// (`aheadDurabilityOf`).

const ACTIVE = Object.values(ATTRIBUTE_REGISTRY_V1.attributes).filter((d) => d.status === "active").map((d) => String(d.id));
const SEASON = 2030;
/** Free agency's second day: decisions now are for 2031. */
const AT: CalendarStamp = { season: SEASON, phase: "OFF_RESET_FA", week: 1, day: 2 };
const TRUTH: AheadDurability = { sight: "truth" };

function man(id: string, position: Position, age: number, durability: number, team: TeamId, rating = 70): PlayerState {
  const values: AttributeMap = { ...Object.fromEntries(ACTIVE.map((a) => [a, rating])), durability };
  const seasons = Math.max(0, age - 22);
  return {
    bio: {
      id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 220,
      draft: { year: SEASON - seasons, round: 3, pick: 70 }, creditedSeasons: seasons,
    },
    attributes: {
      kind: "true", values, traits: new Set(),
      development: { growth: 1, snaps: 0, carry: {}, body: { forty: 4.6, cone: 7.1, vertical: 33, bench: 18 } },
    },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team,
  };
}

const base: Rate = overallWithCarry;
const LEAGUE = buildLeague("world-1");
const T0 = LEAGUE.teams[0]!;
const T1 = LEAGUE.teams[1]!;
const withRoster = (t: Team, men: readonly PlayerState[]): Team => {
  const { direction: _none, ...rest } = t;
  return { ...rest, roster: men.map((p) => p.bio.id), depthChart: {} };
};

/** One man a position on each team, so every man starts; the team has no direction (two years ahead). */
const team0 = [
  man("fragile", "WR", 27, 35, T0.id), man("typical", "TE", 27, 65, T0.id), man("sturdy", "RB", 27, 90, T0.id),
  man("old", "LT", 33, 65, T0.id), man("young", "LG", 24, 65, T0.id),
];
const team1 = [man("qb", "QB", 28, 50, T1.id), man("rb", "RB", 28, 50, T1.id)];
const people = { teams: [withRoster(T0, team0), withRoster(T1, team1)], players: [...team0, ...team1] };
const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
const get = (id: string) => byId.get(id)!;

/** The view's options with `durability`, and any others. */
const opts = (durability?: AheadDurability, more: AheadOptions = {}): AheadOptions => ({ ...more, ...(durability ? { durability } : {}) });

function rates(durability?: AheadDurability): (team: TeamId, id: string) => number {
  const view = aheadView(base, opts(durability));
  view.setToday({ at: AT, people });
  return (team, id) => view.rate(team, get(id));
}

describe("durability in the view ahead (ADR-085 step 14, built off)", () => {
  const off = rates();
  const on = rates(TRUTH);

  it("is off by default: the view judges every man as before", () => {
    const plain = aheadView(base);
    plain.setToday({ at: AT, people });
    for (const p of people.players) expect(off(p.teamId!, String(p.bio.id))).toBe(plain.rate(p.teamId!, p));
  });

  it("marks a fragile man down and a sturdy one up against the league's typical man, all else alike", () => {
    const [f, t, s] = ["fragile", "typical", "sturdy"].map((id) => on(T0.id, id) - off(T0.id, id)) as [number, number, number];
    expect(f).toBeLessThan(t);
    expect(t).toBeLessThan(s);
    expect(f).toBeLessThan(-0.5);
    expect(s).toBeGreaterThan(0.2);
  });

  it("reads no position: men alike but for their spot are weighed alike", () => {
    const ratio = (id: string) => (on(T1.id, id) - REPLACEMENT_GRADE) / (off(T1.id, id) - REPLACEMENT_GRADE);
    expect(ratio("qb")).toBeCloseTo(ratio("rb"), 12);
  });

  it("reads his age as the injury model does: an older man of the same durability is weighed down more", () => {
    const ratio = (id: string) => (on(T0.id, id) - REPLACEMENT_GRADE) / (off(T0.id, id) - REPLACEMENT_GRADE);
    expect(ratio("old")).toBeLessThan(ratio("young"));
  });

  it("scales only the points over the replacement grade, by his share against the league's mean", () => {
    // The league's mean share for starters is the mean of every rostered starter's share this coming season.
    const at = AT;
    const shareOf = (p: PlayerState) => expectedAvailability({ ...p, condition: { stamina: 100, morale: 0 } }, { at, starter: true, injuryRisk: "spot" }).shareAvailable;
    const mean = people.players.reduce((n, p) => n + shareOf(p), 0) / people.players.length;
    // A contender judges one year ahead, so its factor is this coming season's share alone.
    const contender = { ...people, teams: people.teams.map((t) => (t.id === T0.id ? { ...t, direction: "CONTEND" as const } : t)) };
    const v = aheadView(base, opts(TRUTH));
    v.setToday({ at, people: contender });
    const w = aheadView(base);
    w.setToday({ at, people: contender });
    const p = get("fragile");
    const judged = w.rate(T0.id, p);
    expect(v.rate(T0.id, p)).toBeCloseTo(REPLACEMENT_GRADE + (judged - REPLACEMENT_GRADE) * shareOf(p) / mean, 9);
  });

  it("leaves a man with no growth record as today", () => {
    const { development: _none, ...attributes } = get("fragile").attributes;
    const bare: PlayerState = { ...get("fragile"), attributes };
    const v = aheadView(base, opts(TRUTH));
    v.setToday({ at: AT, people });
    expect(v.rate(T0.id, bare)).toBe(base(bare));
  });

  it("is deterministic", () => {
    const again = rates(TRUTH);
    for (const p of people.players) expect(again(p.teamId!, String(p.bio.id))).toBe(on(p.teamId!, String(p.bio.id)));
  });
});

describe("a season's views weigh durability with the league year's switch and the players' injuries", () => {
  const year = { rate: base, cap: () => 255_000_000 } as unknown as NonNullable<RunSeasonInput["leagueYear"]>;
  it("builds it only when both are on, with the injury step's own durability slope", () => {
    expect(aheadDurabilityOf({})).toBeUndefined();
    expect(aheadDurabilityOf({ leagueYear: year, players: { injuries: true } })).toBeUndefined();
    expect(aheadDurabilityOf({ leagueYear: { ...year, durability: "truth" } })).toBeUndefined();
    expect(aheadDurabilityOf({ leagueYear: { ...year, durability: "truth" }, players: { injuries: false } })).toBeUndefined();
    expect(aheadDurabilityOf({ leagueYear: { ...year, durability: "truth" }, players: { injuries: true } })).toEqual(TRUTH);
    expect(aheadDurabilityOf({ leagueYear: { ...year, durability: "truth" }, players: { injuries: true, durabilityPerPoint: 0.037 } }))
      .toEqual({ sight: "truth", durabilityPerPoint: 0.037 });
    expect(() => aheadDurabilityOf({ leagueYear: { ...year, durability: "guess" as never }, players: { injuries: true } })).toThrow(RangeError);
  });
  it("reaches the view through a config's aheadDurability, which then weighs it", () => {
    expect(aheadOptionsOf({})).toEqual({});
    expect(aheadOptionsOf({ aheadDurability: TRUTH, aheadSeasons: true })).toEqual({ seasons: true, durability: TRUTH });
    const judge = (options: AheadOptions) => {
      const view = aheadView(base, options);
      view.setToday({ at: AT, people });
      return view.rate(T0.id, get("fragile"));
    };
    expect(judge(aheadOptionsOf({ aheadDurability: TRUTH }))).toBeLessThan(judge(aheadOptionsOf({})));
  });
  it("walks the slope it is given, as the draws do: a steeper one weighs the fragile man down more", () => {
    const judge = (durability: AheadDurability) => {
      const view = aheadView(base, opts(durability));
      view.setToday({ at: AT, people });
      return view.rate(T0.id, get("fragile"));
    };
    expect(judge({ sight: "truth", durabilityPerPoint: 0.037 })).toBeLessThan(judge(TRUTH));
  });
});

describe("durability reads the same years as his change (the seasons view, the rookie-deal view)", () => {
  /** (rate - R) / (judged healthy - R): the factor his points over the replacement grade are scaled by. */
  const factor = (options: AheadOptions, team: TeamId, p: PlayerState, ps: Parameters<AheadView["setToday"]>[0] = { at: AT, people }) => {
    const on = aheadView(base, opts(TRUTH, options));
    on.setToday(ps);
    const off = aheadView(base, options);
    off.setToday(ps);
    return (on.rate(team, p) - REPLACEMENT_GRADE) / (off.rate(team, p) - REPLACEMENT_GRADE);
  };

  it("under the seasons view, scales his points by the same factor", () => {
    for (const p of team0) expect(factor({ seasons: true }, T0.id, p)).toBeCloseTo(factor({}, T0.id, p), 12);
  });

  it("with the rookie-deal view, a contender weighs a pick's games over the seasons his deal has left, as a rebuilding team does", () => {
    const cap = capForecast("cap-seed");
    const draftDay: CalendarStamp = { season: SEASON, phase: "OFF_DRAFT", week: 2, day: 1 };
    // A fragile pick starting on a deal from 2031 (four seasons): the rookie-deal view judges him on three.
    const kid = man("kid", "WR", 22, 35, T0.id);
    const others = team0.filter((p) => p.bio.position !== "WR");
    const contracts = [rookieContract({ player: kid.bio.id, team: T0.id, season: SEASON + 1, signedAt: draftDay, pick: 40, cap: cap(SEASON + 1), capForSeason: cap })];
    const world = (direction: "CONTEND" | "REBUILD") => ({
      at: AT,
      people: {
        teams: [{ ...withRoster(T0, [kid, ...others]), direction }, withRoster(T1, team1)],
        players: [kid, ...others, ...team1],
        contracts,
      },
    });
    const contender = factor({ rookieDeals: true }, T0.id, kid, world("CONTEND"));
    expect(contender).toBeCloseTo(factor({}, T0.id, kid, world("REBUILD")), 12);
    // Without the rookie-deal view, the contender weighs his coming season alone: another factor.
    expect(Math.abs(factor({}, T0.id, kid, world("CONTEND")) - contender)).toBeGreaterThan(1e-6);
  });
});

describe("the record sight: what a GM reads from each man's own injury record (ADR-085 step 14, built off)", () => {
  const RECORD: AheadDurability = { sight: "record" };
  type Record_ = Record<string, Record<string, [number, number]>>;
  /** O injuries that cost a week or more against E, a typical man's at his exposure, by season (a regular's E is about 1.25). */
  const record: Record_ = {
    fragile: { 2028: [3, 1.2], 2029: [4, 1.3], 2030: [3, 1.25] },
    typical: { 2029: [1, 1.2], 2030: [1, 1.2] },
    sturdy: { 2028: [0, 1.2], 2029: [0, 1.3], 2030: [0, 1.25] },
    old: { 2030: [2, 1.25] },
    young: { 2030: [2, 1.25] },
    qb: { 2030: [1, 1] },
    rb: { 2030: [1, 1] },
  };
  const withRecord = (r: Record_) => ({ ...people, playerMemory: { ...emptyMemory(), injuryRecord: r } });
  const viewAt = (at: CalendarStamp, durability: AheadDurability | undefined, ps = withRecord(record)): AheadView => {
    const v = aheadView(base, opts(durability));
    v.setToday({ at, people: ps });
    return v;
  };
  const ratio = (v: AheadView, w: AheadView, team: TeamId, p: PlayerState) =>
    (v.rate(team, p) - REPLACEMENT_GRADE) / (w.rate(team, p) - REPLACEMENT_GRADE);
  const hurt = (p: PlayerState, weeks: number, since: CalendarStamp): PlayerState => ({
    ...p,
    condition: { ...p.condition, injury: { kind: "knee", weeksRemaining: weeks, playable: false, setting: "GAME", band: weeks >= 9 ? "MAJOR" : "LONG", since } },
  });

  it("marks a man with many injuries for his exposure down and one with none up, against the league's own", () => {
    const on = viewAt(AT, RECORD);
    const off = viewAt(AT, undefined);
    const [f, t, s] = ["fragile", "typical", "sturdy"].map((id) => on.rate(T0.id, get(id)) - off.rate(T0.id, get(id))) as [number, number, number];
    expect(f).toBeLessThan(t);
    expect(t).toBeLessThan(s);
    expect(f).toBeLessThan(-0.5);
    expect(s).toBeGreaterThan(0.2);
  });

  it("reads (O + k r) / (E + k) against the league's pooled r, walked at that factor: a contender's one year", () => {
    const k = DURABILITY_READ.weight;
    const sum = (his: Record<string, [number, number]> | undefined) => Object.values(his ?? {}).reduce(([o, e], [a, b]) => [o + a, e + b], [0, 0]);
    // Every season here was played before 2031's, the season decided for: all of it counts.
    let O = 0, E = 0;
    for (const his of Object.values(record)) { const [o, e] = sum(his); O += o; E += e; }
    const r = O / E;
    const factor = (id: string) => { const [o, e] = sum(record[id]); return (o + k * r) / (e + k) / r; };
    const shareOf = (p: PlayerState) => expectedAvailability(p, { at: AT, starter: true, injuryRisk: "spot", riskFactor: factor(String(p.bio.id)) }).shareAvailable;
    const mean = people.players.reduce((n, p) => n + shareOf(p), 0) / people.players.length;
    const contender = { ...withRecord(record), teams: people.teams.map((t) => (t.id === T0.id ? { ...t, direction: "CONTEND" as const } : t)) };
    const v = viewAt(AT, RECORD, contender);
    const w = viewAt(AT, undefined, contender);
    for (const id of ["fragile", "sturdy", "old"]) {
      const p = get(id);
      expect(v.rate(T0.id, p)).toBeCloseTo(REPLACEMENT_GRADE + (w.rate(T0.id, p) - REPLACEMENT_GRADE) * shareOf(p) / mean, 9);
    }
  });

  it("reads no age, no durability and no position: men with the same record are weighed alike", () => {
    // Every man on the first team has one record, the second team's men another, so the pool is neither.
    const same: Record_ = Object.fromEntries(people.players.map((p) => [String(p.bio.id), p.teamId === T0.id ? { 2030: [2, 1.25] } : { 2030: [0, 2] }]));
    const v = viewAt(AT, RECORD, withRecord(same));
    const w = viewAt(AT, undefined, withRecord(same));
    const first = ratio(v, w, T0.id, get("fragile"));
    expect(first).toBeLessThan(1);
    for (const p of team0) expect(ratio(v, w, T0.id, p)).toBeCloseTo(first, 12);
    expect(ratio(v, w, T1.id, get("qb"))).toBeCloseTo(ratio(v, w, T1.id, get("rb")), 12);
    expect(ratio(v, w, T1.id, get("qb"))).toBeGreaterThan(1);
  });

  it("reads a league whose men all have the same injuries for their exposure, and a man with no record, as its typical man", () => {
    const twice: Record_ = Object.fromEntries(people.players.filter((p) => String(p.bio.id) !== "young").map((p) => [String(p.bio.id), { 2029: [2, 1], 2030: [3, 1.5] }]));
    // Contenders judge one year ahead, the season the league's mean is for (later years are walked from
    // their camps, so a typical man's two or three years read a shade above it, alike for every man).
    const contend = { ...withRecord(twice), teams: people.teams.map((t) => ({ ...t, direction: "CONTEND" as const })) };
    const v = viewAt(AT, RECORD, contend);
    const w = viewAt(AT, undefined, contend);
    for (const p of people.players) expect(v.rate(p.teamId!, p)).toBeCloseTo(w.rate(p.teamId!, p), 9);
  });

  it("counts only the seasons played before the one the decision is for", () => {
    const later: Record_ = { ...record, fragile: { ...record["fragile"], 2031: [6, 0.6] } };
    // In 2031's season its own record is not yet read; from its offseason on, it is.
    const inSeason: CalendarStamp = { season: 2031, phase: "REGULAR_SEASON", week: 9, day: 1 };
    expect(viewAt(inSeason, RECORD, withRecord(later)).rate(T0.id, get("fragile"))).toBe(viewAt(inSeason, RECORD).rate(T0.id, get("fragile")));
    const after: CalendarStamp = { season: 2031, phase: "OFF_RESET_FA", week: 1, day: 2 };
    expect(viewAt(after, RECORD, withRecord(later)).rate(T0.id, get("fragile"))).toBeLessThan(viewAt(after, RECORD).rate(T0.id, get("fragile")));
  });

  it("counts his injury today in the spring, but not on cut-down day (no injured reserve); the true sight reads proneness alone", () => {
    const p = get("typical");
    const spring = hurt(p, 40, { season: SEASON, phase: "REGULAR_SEASON", week: 16, day: 7 });
    const record = viewAt(AT, RECORD);
    expect(record.rate(T0.id, spring)).toBeLessThan(record.rate(T0.id, p) - 0.5);
    const truth = viewAt(AT, TRUTH);
    expect(truth.rate(T0.id, spring)).toBe(truth.rate(T0.id, p));
    const camp = (day: number): CalendarStamp => ({ season: SEASON + 1, phase: "PRESEASON", week: 3, day });
    const cut = DEFAULT_LEAGUE_RULES.cutdown!;
    expect(camp(cut.day)).toEqual({ season: SEASON + 1, phase: cut.phase, week: cut.week, day: cut.day });
    const sore = hurt(p, 4, { season: SEASON + 1, phase: "PRESEASON", week: 2, day: 7 });
    const onCut = viewAt(camp(cut.day), RECORD);
    expect(onCut.rate(T0.id, sore)).toBe(onCut.rate(T0.id, p));
    const dayBefore = viewAt(camp(cut.day - 1), RECORD);
    expect(dayBefore.rate(T0.id, sore)).toBeLessThan(dayBefore.rate(T0.id, p));
  });

  it("is deterministic", () => {
    const a = viewAt(AT, RECORD);
    const b = viewAt(AT, RECORD);
    for (const p of people.players) expect(a.rate(p.teamId!, p)).toBe(b.rate(p.teamId!, p));
  });

  it("needs the injury record kept: a season's views refuse the record sight without it", () => {
    const year = { rate: base, cap: () => 255_000_000 } as unknown as NonNullable<RunSeasonInput["leagueYear"]>;
    expect(() => aheadDurabilityOf({ leagueYear: { ...year, durability: "record" }, players: { injuries: true } })).toThrow(RangeError);
    // With no injuries there is nothing to weigh, record kept or not.
    expect(aheadDurabilityOf({ leagueYear: { ...year, durability: "record" }, players: { injuries: false } })).toBeUndefined();
    const durability = aheadDurabilityOf({ leagueYear: { ...year, durability: "record" }, players: { injuries: true, keepInjuryRecord: true } });
    expect(durability).toEqual(RECORD);
    const views = aheadView(base, aheadOptionsOf({ aheadDurability: durability! }));
    views.setToday({ at: AT, people: withRecord(record) });
    const plain = aheadView(base, aheadOptionsOf({}));
    plain.setToday({ at: AT, people: withRecord(record) });
    expect(views.rate(T0.id, get("fragile"))).toBeLessThan(plain.rate(T0.id, get("fragile")));
  });
});
