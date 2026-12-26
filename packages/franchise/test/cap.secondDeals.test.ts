/**
 * ADR-085, "Own young stars' second deals" (2026-12-25, the owner's pick "Build all three, then grade"), built
 * switched off (`LeagueYearConfig.secondDeals`):
 *  1. the real shape: a deal of three real seasons or more counts 0.38 and 0.69 of its yearly average in its first
 *     two seasons and the rest share what is left evenly, its total about kept; no base below the minimum and no
 *     guarantee above its base; a shorter deal, and a void season, as they were;
 *  2. camp's extensions: only a man the team sees as one of its starters; the new deal light in the season it takes
 *     over; the room left this season counted when next season is tight;
 *  3. the answer to a camp stance: the new deal in that shape; the room left this season counts there with the switch or
 *     without it (ADR-105 §4, step 9);
 *  4. off (absent, or false), the calls are today's.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId, staffId,
  type CalendarStamp, type ContractYear, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type SeasonState, type StaffState,
  type Team,
} from "@ff/contracts";
import {
  SECOND_DEAL_SHAPE, buildLeague, capForecast, capNumber, emptyPersonalityMemory, leagueYearSteps, minimumSalary, secondDealShape, teamCapTotal,
  veteranContract,
  type LeaguePeople, type LeagueYearConfig, type StanceMemory,
} from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { emptyMemory } from "../src/players/types.js";
import { WANTED, type Rate } from "../src/draft/board.js";

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("second-deals");
const [T0, T1, T2] = buildLeague("second-deals-world").teams as [Team, Team, Team];
const SEASON = 2026;
const CAMP: CalendarStamp = { season: SEASON, ...LEAGUE_YEAR_DAYS.campExtensions };
const SIGNED: CalendarStamp = { season: SEASON - 2, phase: "OFF_RESET_FA", week: 2, day: 1 };
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "second-deals", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const run = (config: Partial<LeagueYearConfig>, id: string, people: LeaguePeople, day: CalendarStamp) =>
  leagueYearSteps({ rate, cap, scouting: () => 100, ...config }).find((s) => s.id === id)!.run(people, ctxAt(day));
const extendedIn = (r: ReturnType<typeof run>) => (r?.events ?? [])
  .filter((e): e is Extract<FranchiseEvent, { type: "CONTRACT_SIGNED" }> => e.type === "CONTRACT_SIGNED" && e.payload.kind === "EXTENSION")
  .map((e) => String(e.payload.player));
const extensionOf = (r: ReturnType<typeof run>, name: string) => r?.people.contracts?.find((c) => String(c.player) === name && c.kind === "EXTENSION");
const realYears = (c: PlayerContract) => c.years.filter((y) => !y.voidYear);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const NAMES = ["a", "b", "c", "d", "e", "f", "g", "h"].map((n) => `receiver-${n}`);

// ─── 1. The real shape ────────────────────────────────────────────────────────────────────────────

describe("the real shape of a second deal", () => {
  const minimum = (k: number) => minimumSalary(SEASON + k, 4 + k, cap);
  const deal = (years: number, apy: number, more: { bonusShare?: number; guaranteedShare?: number } = {}): PlayerContract => veteranContract({
    player: playerId("x"), team: T0.id, season: SEASON, signedAt: CAMP, apy, years, bonusShare: more.bonusShare ?? 0.2, guaranteedYears: 2,
    ...(more.guaranteedShare !== undefined ? { guaranteedShare: more.guaranteedShare } : {}), minimum,
  });
  const caps = (c: PlayerContract) => realYears(c).map((y) => capNumber(y));

  it("its first two seasons count 0.38 and 0.69 of its yearly average and the rest share what is left, its total about kept", () => {
    for (const years of [3, 4, 5, 6]) {
      const fresh = deal(years, 20_000_000);
      const before = caps(fresh);
      const total = before.reduce((a, b) => a + b, 0);
      const average = total / years;
      const shaped = secondDealShape(fresh, minimum(0));
      const after = caps(shaped);
      // Each base is rounded to the thousand, so each season lands within $500 of its share.
      expect(Math.abs(after[0]! - SECOND_DEAL_SHAPE.first * average)).toBeLessThanOrEqual(500);
      expect(Math.abs(after[1]! - SECOND_DEAL_SHAPE.second * average)).toBeLessThanOrEqual(500);
      const rest = (total - (SECOND_DEAL_SHAPE.first + SECOND_DEAL_SHAPE.second) * average) / (years - 2);
      for (const c of after.slice(2)) expect(Math.abs(c - rest)).toBeLessThanOrEqual(500);
      expect(Math.abs(after.reduce((a, b) => a + b, 0) - total)).toBeLessThanOrEqual(500 * years);
      // Before, the deal counted more in its second season than in its first; now it rises.
      expect(before[1]!).toBeGreaterThan(before[0]! * 0.9);
      expect(after[0]!).toBeLessThan(after[1]!);
      expect(after[1]!).toBeLessThan(after[2]!);
      // Only base salaries move: the bonus and its proration are the deal's own.
      expect(realYears(shaped).map((y) => y.signingBonusProration)).toEqual(realYears(fresh).map((y) => y.signingBonusProration));
    }
  });

  it("no base below the minimum, and no season's guarantee above its base", () => {
    // Mostly bonus: the first season's share is less than its bonus money alone counts, so its base sits at the minimum.
    const heavy = deal(5, 10_000_000, { bonusShare: 0.6, guaranteedShare: 0.8 });
    const shaped = secondDealShape(heavy, minimum(0));
    expect(realYears(heavy).some((y) => y.guaranteedSalary !== undefined)).toBe(true);
    for (const y of realYears(shaped)) {
      expect(y.baseSalary).toBeGreaterThanOrEqual(minimum(0));
      if (y.guaranteedSalary !== undefined) expect(y.guaranteedSalary).toBeLessThanOrEqual(y.baseSalary);
    }
    expect(realYears(shaped)[0]!.baseSalary).toBe(minimum(0));
  });

  it("a deal of one or two seasons is left as it is, and a void season too", () => {
    for (const years of [1, 2]) {
      const fresh = deal(years, 20_000_000);
      expect(secondDealShape(fresh, minimum(0))).toBe(fresh);
    }
    const four = deal(4, 20_000_000);
    const voidSeason: ContractYear = {
      season: SEASON + 4, baseSalary: 0, signingBonusProration: 1_000_000, guarantees: { fullyGuaranteed: false }, capHit: 1_000_000, voidYear: true,
    };
    const shaped = secondDealShape({ ...four, years: [...four.years, voidSeason] }, minimum(0));
    const after = shaped.years.find((y) => y.voidYear)!;
    expect([after.season, after.baseSalary, after.signingBonusProration]).toEqual([voidSeason.season, 0, 1_000_000]);
    // The shape reads the four real seasons alone.
    expect(caps(shaped)).toEqual(caps(secondDealShape(four, minimum(0))));
  });
});

// ─── 2. Camp's extensions ─────────────────────────────────────────────────────────────────────────

// Three teams of the 53's shape, every man paid by his rating on a deal from 2025 to 2027; the first team's
// receivers as each test sets them.
interface Seat { position: Position; ovr: number; id?: string; age?: number; years?: number; apy?: number }
const payFor = (ovr: number, season: number) => Math.max(minimumSalary(season, 4, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
function man(id: string, position: Position, ovr: number, team: Team, age: number): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 220, draft: "UDFA", creditedSeasons: 4 },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 }, personality: { needs: {}, type: "quiet" }, teamId: team.id,
  };
}
function world(receivers: Seat[]): LeaguePeople {
  const teams = [T0, T1, T2].map((t, n) => {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      const seats: Seat[] = n === 0 && pos === "WR" ? receivers : Array.from({ length: WANTED[pos] }, (_, i) => ({ position: pos, ovr: 66 - 2 * i }));
      seats.forEach((s, i) => {
        const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, t, s.age ?? 27);
        men.push(p);
        contracts.push(veteranContract({
          player: p.bio.id, team: t.id, season: SEASON - 1, signedAt: SIGNED, apy: s.apy ?? payFor(s.ovr, SEASON - 1), years: s.years ?? 3,
          bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON - 1 + k, 3 + k, cap),
        }));
      });
    }
    return { team: { ...t, roster: men.map((p) => p.bio.id), depthChart: {} }, men, contracts };
  });
  return {
    teams: teams.map((t) => t.team), players: teams.flatMap((t) => t.men), picks: [], classes: [], freeAgents: [],
    contracts: teams.flatMap((t) => t.contracts), deadMoney: [],
  };
}
/**
 * The first team's receivers, all 25: three on longer, cheap deals (so the team has room this season) and `name`,
 * rated `ovr`, in the last year of his, paid by his rating.
 */
const camp = (name: string, ovr: number): LeaguePeople => world([
  ...[82, 81, 80].map((o, i): Seat => ({ position: "WR", ovr: o, age: 25, apy: 1_200_000, id: `wr-${i}` })),
  { position: "WR", ovr, age: 25, years: 2, id: name },
  { position: "WR", ovr: 64, age: 25 }, { position: "WR", ovr: 62, age: 25 },
]);
/**
 * Next season already over the cap for the first team, by dead money from a man it let go, while this season it
 * is far under it: what it leaves this season is all the room it will have for a new deal's second season.
 */
function tight(people: LeaguePeople, over = 10_000_000): LeaguePeople {
  const next = SEASON + 1;
  const books = teamCapTotal(T0.id, next, people.contracts ?? [], people.deadMoney ?? [], { top51: true }).total;
  return { ...people, deadMoney: [{ team: T0.id, player: playerId("let-go"), season: next, amount: cap(next) - books + over, reason: "RELEASED" }] };
}

describe("camp's extensions with own young stars' second deals", () => {
  it("before his deal runs out, a team extends only a man it sees as one of its starters", () => {
    // Graded as cut-down day will grade them, its own men without its scouts' error (the money rules' own read and
    // extension read), so the order it sees is the true one.
    const read: Partial<LeagueYearConfig> = { ownRead: true, extensionRead: true };
    let benchOff = 0;
    let starterOn = 0;
    for (const name of NAMES) {
      // The fourth best of its receivers, and three start.
      const bench = camp(name, 78);
      if (extendedIn(run(read, "camp-extensions", bench, CAMP)).includes(name)) benchOff++;
      expect(extendedIn(run({ ...read, secondDeals: true }, "camp-extensions", bench, CAMP))).not.toContain(name);
      // Its best receiver.
      if (extendedIn(run({ ...read, secondDeals: true }, "camp-extensions", camp(name, 85), CAMP)).includes(name)) starterOn++;
    }
    expect(benchOff).toBeGreaterThan(0);
    expect(starterOn).toBeGreaterThan(0);
  });

  it("the new deal is light in its first two seasons and rises after, where today's piles into its second", () => {
    let both = 0;
    for (const name of NAMES) {
      const people = camp(name, 85);
      const off = extensionOf(run({}, "camp-extensions", people, CAMP), name);
      const on = extensionOf(run({ secondDeals: true }, "camp-extensions", people, CAMP), name);
      if (!off || !on) continue;
      both++;
      const [offReal, onReal] = [realYears(off).map((y) => capNumber(y)), realYears(on).map((y) => capNumber(y))];
      expect(on.years[0]!.season).toBe(SEASON);
      expect(onReal.length).toBe(offReal.length);
      expect(offReal[1]!).toBeGreaterThan(offReal[0]!);
      expect(onReal[1]!).toBeLessThan(offReal[1]!);
      expect(onReal[0]! + onReal[1]!).toBeLessThan(offReal[0]! + offReal[1]!);
      for (let i = 1; i < Math.min(3, onReal.length); i++) expect(onReal[i]!).toBeGreaterThan(onReal[i - 1]!);
    }
    expect(both).toBeGreaterThan(0);
  });

  it("counts the room it leaves this season, which rolls over, when next season's books are already full", () => {
    let on = 0;
    for (const name of NAMES) {
      const people = tight(camp(name, 85));
      expect(extendedIn(run({}, "camp-extensions", people, CAMP))).not.toContain(name);
      if (extendedIn(run({ secondDeals: true }, "camp-extensions", people, CAMP)).includes(name)) on++;
    }
    expect(on).toBeGreaterThan(0);
  });
});

// ─── 3. The answer to a camp stance ───────────────────────────────────────────────────────────────

describe("the answer to a camp stance with own young stars' second deals", () => {
  // The first team's best receiver, paid far less than he is worth in the second of his first deal's three seasons,
  // holding out; next season's books already full by `over`, when given. The team won every game last season, so it is
  // sure to come to the table (`CAMP_STANCE.table`).
  const gm: StaffState = {
    id: staffId("gm"), displayName: "GM", role: "GM", age: 50, attributes: {}, lineage: [], personalityType: "quiet", teamId: T0.id,
    career: [{ level: "NFL", role: "GM", team: T0.id, employer: T0.displayName, firstSeason: SEASON - 1, seasons: [{ season: SEASON - 1, record: { wins: 17, losses: 0, ties: 0 } }] }],
  };
  const holding = (weeks: number, over?: number): LeaguePeople => {
    const people = world([
      { position: "WR", ovr: 85, age: 27, id: "star" },
      ...[66, 64, 62, 60, 58].map((ovr): Seat => ({ position: "WR", ovr, age: 27 })),
    ]);
    const cheap = (people.contracts ?? []).map((c): PlayerContract => (String(c.player) === "star" ? { ...veteranContract({
      player: c.player, team: T0.id, season: SEASON - 1, signedAt: SIGNED, apy: 2_000_000, years: 3, bonusShare: 0.2, guaranteedYears: 0,
      minimum: (k) => minimumSalary(SEASON - 1 + k, 3 + k, cap),
    }), kind: "ROOKIE" } : c));
    const stance: StanceMemory = { stance: "HOLDOUT", team: String(T0.id), cause: "money", public: true, since: CAMP, weeks, fines: 0 };
    const full = over === undefined ? { ...people, contracts: cheap } : tight({ ...people, contracts: cheap }, over);
    return { ...full, staff: [gm], playerMemory: { ...emptyMemory(), personality: { ...emptyPersonalityMemory(), holdouts: true, stances: { star: stance } } } };
  };
  const ANSWER: CalendarStamp = { season: SEASON, phase: "TRAINING_CAMP", week: 1, day: 7 };

  const weeks = [0, 1, 2, 3, 4, 5, 6, 7];

  it("counts the room it leaves this season when next season's books are already full, with the switch or without it", () => {
    for (const config of [{}, { secondDeals: true }]) {
      const settles = (over?: number) => weeks.some((w) => extendedIn(run(config, "stance-extensions", holding(w, over), ANSWER)).includes("star"));
      // Room enough next season: it extends him once his ask is within its limit.
      expect(settles()).toBe(true);
      // Next season full: the room it leaves now rolls over; more than that owed, never.
      expect(settles(10_000_000)).toBe(true);
      expect(settles(cap(SEASON))).toBe(false);
    }
  });

  it("gives him the real shape, light in its first two seasons, only with the switch", () => {
    let both = 0;
    for (const w of weeks) {
      const people = holding(w);
      const [off, on] = [{}, { secondDeals: true }].map((config) => extensionOf(run(config, "stance-extensions", people, ANSWER), "star"));
      if (!off || !on) continue;
      both++;
      const [offReal, onReal] = [realYears(off).map((y) => capNumber(y)), realYears(on).map((y) => capNumber(y))];
      expect(onReal.length).toBe(offReal.length);
      expect(onReal[0]! + onReal[1]!).toBeLessThan(offReal[0]! + offReal[1]!);
    }
    expect(both).toBeGreaterThan(0);
  });
});

// ─── 4. Off ───────────────────────────────────────────────────────────────────────────────────────

describe("switched off", () => {
  it("absent or false, the calls are today's", () => {
    for (const people of [camp(NAMES[0]!, 85), camp(NAMES[1]!, 79), tight(camp(NAMES[2]!, 85))]) {
      expect(same(run({ secondDeals: false }, "camp-extensions", people, CAMP), run({}, "camp-extensions", people, CAMP))).toBe(true);
    }
  });
});
