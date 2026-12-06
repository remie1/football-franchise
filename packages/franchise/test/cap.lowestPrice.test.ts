import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId,
  type CalendarStamp, type PlayerContract, type PlayerState, type Position, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import {
  buildLeague, capForecast, lastPays, leagueYearSteps, lowestPrice, minimumContract, minimumSalary, newPayOf, runCutdown, runSeason,
  signPracticeSquad, takesMinimum, veteranContract,
  LOWEST_PRICE, type LeaguePeople, type LeagueYearConfig, type LowestPrice, type LowestPriceRule,
} from "../src/index.js";
import { LEAGUE_YEAR_DAYS } from "../src/cap/leagueYear.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { flatCap } from "../src/draft/money.js";
import { reserveWeek } from "../src/draft/reserve.js";
import { emergencySignings, PLAYER_STEP_PREFIX } from "../src/players/steps.js";
import { SEASON as WORLD_SEASON, league as stepsWorld, makeClass, rate as worldRate, resolve, startingPeople } from "./playersWorld.js";

// ADR-085 step 14, the small walk-away (the cap doc's "A walk-away, tried in scratch", 2026-11-30): past
// 32, the least a man will sign for is a share of his last deal's pay around a draw of his own; built
// switched off (`LeagueYearConfig.lowestPrice`).

/** The CHOSEN rule without its draw: 8% of his last pay at 33, 16% from 34. */
const PLAIN: LowestPriceRule = { ...LOWEST_PRICE, spread: 0 };
/** A strong rule with no draw, so a test turns on the walk-away alone: from 29, 8% more a year, to 90%. */
const STRONG: LowestPriceRule = { fromAge: 28, perYear: 0.08, most: 0.9, spread: 0 };
const strong: LowestPrice = { seed: "walk", rule: STRONG };

const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const cap = capForecast("cap-seed");
const SIGNED: CalendarStamp = { season: 2025, phase: "OFF_RESET_FA", week: 2, day: 1 };
const teams = buildLeague("world-1").teams;

function man(id: string, position: Position, ovr: number, age: number, cs: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
/** Pay that rises with rating, steeply at the top, so the market has a price for a point at every group. */
const payFor = (ovr: number, cs: number, season: number) => Math.max(minimumSalary(season, cs, cap), 20_000 * Math.max(0, ovr - 50) ** 2);
function deal(p: PlayerState, team: TeamId, season: number, years: number, apy?: number, signedAt: CalendarStamp = SIGNED): PlayerContract {
  const cs = p.bio.creditedSeasons ?? 0;
  return veteranContract({
    player: p.bio.id, team, season, signedAt, apy: apy ?? payFor(rate(p), cs, season), years,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(season + i, cs + i, cap),
  });
}
/** A three-year deal of his, `apy` a year, that ran out after season `last` (at the new league year). */
const ranOut = (p: PlayerState, apy: number, last: number, team: TeamId = teams[9]!.id): PlayerContract => ({
  ...deal(p, team, last - 2, 3, apy, { season: last - 3, phase: "OFF_RESET_FA", week: 2, day: 1 }),
  ended: { at: { season: last, phase: "OFF_RESET_FA", week: 1, day: 1 }, reason: "EXPIRED" },
});
const minimum = (p: PlayerState, season: number) => minimumSalary(season, p.bio.creditedSeasons ?? 0, cap);

describe("the least a man will sign for (ADR-085 step 14's small walk-away)", () => {
  const floor = 1_300_000;
  const at = (age: number, pay: number, price: LowestPrice | undefined = { seed: "walk", rule: PLAIN }, id = "vet") =>
    lowestPrice(man(id, "WR", 70, age, 11), pay, floor, price);

  it("is the CHOSEN rule by default: from 32, 8% of his last deal's pay more a year, to 16%, around a draw of his own", () => {
    expect(LOWEST_PRICE).toEqual({ fromAge: 32, perYear: 0.08, most: 0.16, spread: 0.5 });
    expect(at(35, 20_000_000, { seed: "walk" })).toBe(at(35, 20_000_000, { seed: "walk", rule: LOWEST_PRICE }));
  });

  it("is his minimum switched off, at 32 or younger whatever he earned, and when he earned nothing", () => {
    expect(lowestPrice(man("vet", "WR", 70, 36, 11), 30_000_000, floor, undefined)).toBe(floor);
    expect(at(32, 30_000_000)).toBe(floor);
    expect(at(36, 0)).toBe(floor);
  });

  it("is 8% of his last pay at 33 and 16% from 34 on, and never below his minimum", () => {
    expect(at(33, 30_000_000)).toBe(2_400_000);
    expect(at(34, 30_000_000)).toBe(4_800_000);
    expect(at(38, 30_000_000)).toBe(4_800_000);
    expect(at(34, 15_000_000)).toBe(2_400_000);
    // A man who earned little: 16% of it is under his minimum.
    expect(at(36, 5_000_000)).toBe(floor);
  });

  it("draws his own share once: the same man and walk give the same price; another man or another walk draws again", () => {
    const walk: LowestPrice = { seed: "walk" };
    expect(at(35, 20_000_000, walk)).toBe(at(35, 20_000_000, walk));
    expect(at(35, 20_000_000, walk, "other")).not.toBe(at(35, 20_000_000, walk));
    expect(at(35, 20_000_000, { seed: "another walk" })).not.toBe(at(35, 20_000_000, walk));
    // His draw stays his as he ages: at 34 and 36 the share is the same, so the price is.
    expect(at(34, 20_000_000, walk)).toBe(at(36, 20_000_000, walk));
  });

  it("at the CHOSEN rule, the middle man past 33 will not take less than about 16% of his last pay", () => {
    const leasts = Array.from({ length: 400 }, (_, i) => lowestPrice(man(`m${i}`, "WR", 70, 35, 13), 20_000_000, 0, { seed: "walk" })).sort((a, b) => a - b);
    const middle = leasts[200]!;
    expect(middle).toBeGreaterThan(0.14 * 20_000_000);
    expect(middle).toBeLessThan(0.18 * 20_000_000);
    // A tight draw: nine in ten within a factor of about 2.3 of the middle.
    expect(leasts[20]!).toBeGreaterThan(middle / 2.5);
    expect(leasts[380]!).toBeLessThan(middle * 2.5);
  });

  it("is never more than he earned on it", () => {
    const wild: LowestPrice = { seed: "walk", rule: { fromAge: 28, perYear: 0.5, most: 1, spread: 2 } };
    const leasts = Array.from({ length: 50 }, (_, i) => lowestPrice(man(`m${i}`, "WR", 70, 35, 13), 6_000_000, floor, wild));
    expect(Math.max(...leasts)).toBe(6_000_000);
    expect(leasts.some((x) => x < 6_000_000)).toBe(true);
  });
});

describe("what a man earned on his last deal (lastPays)", () => {
  const p = man("x", "WR", 70, 34, 12);
  const big = deal(p, teams[0]!.id, 2024, 4, 20_000_000, { season: 2023, phase: "OFF_RESET_FA", week: 2, day: 1 });
  const cheap = minimumContract({
    player: p.bio.id, team: teams[1]!.id, season: 2025, signedAt: { season: 2024, phase: "OFF_DRAFT", week: 1, day: 1 }, creditedSeasons: 12, years: 1, capForSeason: cap,
  });

  it("reads the deal he signed last, wherever it sits in the book, and leaves out squad deals", () => {
    expect(lastPays([big]).get("x")).toBe(newPayOf(big));
    expect(newPayOf(big)).toBeCloseTo(20_000_000, -3);
    expect(lastPays([cheap, big]).get("x")).toBe(newPayOf(cheap));
    expect(lastPays([big, cheap]).get("x")).toBe(newPayOf(cheap));
    const squad = signPracticeSquad({ player: p.bio.id, team: teams[2]!.id, season: 2026, signedAt: { season: 2025, phase: "PRESEASON", week: 3, day: 3 }, creditedSeasons: 12, capForSeason: cap });
    expect(lastPays([big, squad]).get("x")).toBe(newPayOf(big));
    expect(lastPays([big]).has("nobody")).toBe(false);
  });

  it("of two deals signed the same day, reads the one that runs later", () => {
    const short = deal(p, teams[0]!.id, 2025, 1, 3_000_000);
    const long = deal(p, teams[0]!.id, 2025, 3, 9_000_000);
    expect(lastPays([short, long]).get("x")).toBe(newPayOf(long));
    expect(lastPays([long, short]).get("x")).toBe(newPayOf(long));
  });
});

describe("who takes his minimum (takesMinimum)", () => {
  const old = man("old", "WR", 70, 35, 13), young = man("young", "WR", 70, 27, 5), modest = man("modest", "WR", 60, 35, 13);
  const book = [ranOut(old, 20_000_000, 2026), ranOut(young, 20_000_000, 2026), ranOut(modest, 1_500_000, 2026)];
  const ask = (will: ReturnType<typeof takesMinimum>) => [old, young, modest].map((p) => will(p, minimum(p, 2027)));

  it("switched off, everyone; on, not a man past the age whose least is above his minimum", () => {
    expect(ask(takesMinimum(undefined, book))).toEqual([true, true, true]);
    expect(ask(takesMinimum({ seed: "walk", rule: PLAIN }, book))).toEqual([false, true, true]);
    // A man the book holds no deal for takes it.
    expect(ask(takesMinimum({ seed: "walk", rule: PLAIN }, []))).toEqual([true, true, true]);
  });
});

// ---------- the league year ----------

interface Seat { position: Position; ovr: number; age?: number; years?: number; apy?: number; id?: string }
/** Teams of the 53's shape, 66 down by two a seat at each position, with `change` swapped in by position. */
function world(rosters: { t: Team; change: Partial<Record<Position, Seat[]>> }[], freeAgents: PlayerState[], season: number, past: PlayerContract[] = []): LeaguePeople {
  const built = rosters.map(({ t, change }) => {
    const men: PlayerState[] = [];
    const contracts: PlayerContract[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) {
      const seats: Seat[] = change[pos] ?? Array.from({ length: WANTED[pos] }, (_, i) => ({ position: pos, ovr: 66 - 2 * i }));
      seats.forEach((s, i) => {
        const p = man(s.id ?? `${String(t.id)}-${pos}-${i}`, pos, s.ovr, s.age ?? 27, 5, t.id);
        men.push(p);
        contracts.push(deal(p, t.id, season, s.years ?? 3, s.apy));
      });
    }
    return { t, men, contracts };
  });
  return {
    teams: built.map((b) => ({ ...b.t, roster: b.men.map((p) => p.bio.id), depthChart: {} })),
    players: [...built.flatMap((b) => b.men), ...freeAgents],
    picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id),
    contracts: [...built.flatMap((b) => b.contracts), ...past], deadMoney: [],
  };
}
const stepsWith = (extra: Partial<LeagueYearConfig> = {}) => leagueYearSteps({ rate, cap, scouting: () => 100, ...extra });
const off = stepsWith();
const on = stepsWith({ lowestPrice: strong });
const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "lowest", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
const run = (steps: ReturnType<typeof stepsWith>, id: string, people: LeaguePeople, day: CalendarStamp) => steps.find((s) => s.id === id)!.run(people, ctxAt(day));
const VALUE: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
const VALUE_NEXT: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 3, day: 1 };
/** What he signed for a year, to the nearest $1,000 (undefined: he did not sign). */
const paid = (r: ReturnType<typeof run>, id: string): number | undefined => {
  const e = (r?.events ?? []).find((x) => x.type === "CONTRACT_SIGNED" && String(x.payload.player) === id);
  return e?.type === "CONTRACT_SIGNED" ? Math.round(e.payload.value! / e.payload.years! / 1000) * 1000 : undefined;
};
const signed = (r: ReturnType<typeof run>, id: string) => (r?.events ?? []).some((e) => e.type === "CONTRACT_SIGNED" && String(e.payload.player) === id);
const wr = (ovrs: number[]): Seat[] => ovrs.map((ovr) => ({ position: "WR", ovr }));

describe("free agency with the small walk-away (ADR-085 step 14, switched off)", () => {
  const thin = { t: teams[1]!, change: { WR: wr([70, 60, 55]) } };
  // A 35-year-old receiver who earned $25M a year on the deal that just ran out; teams now value him far lower.
  const vet = man("old-wr", "WR", 68, 35, 12);
  const people = world([thin], [vet], 2027, [ranOut(vet, 25_000_000, 2026)]);
  const least = lowestPrice(vet, 25_000_000, minimum(vet, 2027), strong);

  it("switched off, he signs below the least he would take; on, nobody meets it and he stays a free agent", () => {
    const offPaid = paid(run(off, "free-agency", people, VALUE), "old-wr");
    expect(offPaid).toBeDefined();
    expect(offPaid!).toBeLessThan(least);
    const r = run(on, "free-agency", people, VALUE);
    expect(signed(r, "old-wr")).toBe(false);
    expect((r?.people.freeAgents ?? people.freeAgents).map(String)).toContain("old-wr");
  });

  it("on, a market of young men and of older men who earned little is the same as off, event for event", () => {
    const young = man("young-wr", "WR", 68, 26, 4);
    const modest = man("modest-wr", "WR", 64, 35, 12);
    const p = world([thin], [young, modest], 2027, [ranOut(young, 25_000_000, 2026), ranOut(modest, 1_000_000, 2026)]);
    expect(JSON.stringify(run(on, "free-agency", p, VALUE))).toBe(JSON.stringify(run(off, "free-agency", p, VALUE)));
    const offers = (lp?: LowestPrice) => stepsWith({ marketPrices: "offers", ...(lp ? { lowestPrice: lp } : {}) });
    const day1 = run(offers(), "free-agency", p, VALUE);
    expect(JSON.stringify(run(offers(strong), "free-agency", p, VALUE))).toBe(JSON.stringify(day1));
    expect(JSON.stringify(run(offers(strong), "free-agency", day1!.people, VALUE_NEXT))).toBe(JSON.stringify(run(offers(), "free-agency", day1!.people, VALUE_NEXT)));
  });

  it("with prices from the offers, the ask he carries overnight never falls below it, and he stays unsigned the next day", () => {
    const offersOn = stepsWith({ marketPrices: "offers", lowestPrice: strong });
    const first = run(offersOn, "free-agency", people, VALUE);
    expect(signed(first, "old-wr")).toBe(false);
    const carried = first!.people.freeAgentAsks!.find((a) => String(a.player) === "old-wr")!;
    expect(carried.ask).toBeGreaterThanOrEqual(least);
    expect(signed(run(offersOn, "free-agency", first!.people, VALUE_NEXT), "old-wr")).toBe(false);
    // Switched off, the same carried ask comes down to what the team would pay, and he signs by the next day.
    const offersOff = stepsWith({ marketPrices: "offers" });
    const day1 = run(offersOff, "free-agency", people, VALUE);
    expect(signed(day1, "old-wr") || signed(run(offersOff, "free-agency", day1!.people, VALUE_NEXT), "old-wr")).toBe(true);
  });

  it("same people, day and walk: the same market; his least comes from the walk's seed, whatever the day's", () => {
    expect(JSON.stringify(run(on, "free-agency", people, VALUE))).toBe(JSON.stringify(run(on, "free-agency", people, VALUE)));
    const drawn: LowestPrice = { seed: "walk", rule: { ...STRONG, spread: 0.5 } };
    const steps = stepsWith({ marketPrices: "offers", lowestPrice: drawn });
    const mine = lowestPrice(vet, 25_000_000, minimum(vet, 2027), drawn);
    const carriedOn = (seed: string) => {
      const r = steps.find((s) => s.id === "free-agency")!.run(people, { ...ctxAt(VALUE), seed });
      return r!.people.freeAgentAsks!.find((a) => String(a.player) === "old-wr")!.ask;
    };
    // Two days' reads of him that leave him unsigned (another day's team may grade him high enough to pay it).
    expect([carriedOn("lowest"), carriedOn("season 2027")]).toEqual([mine, mine]);
  });
});

describe("re-signing day and camp with the small walk-away (ADR-085 step 14, switched off)", () => {
  it("a team keeps its old starter when he takes what it offers, and loses him when that is below his least", () => {
    // His deal runs out after 2026; he earned $24M a year on it and the team now values him far lower. On,
    // a rule at which a man past 28 will not take less than all he earned.
    const keeper: Seat = { position: "WR", ovr: 76, age: 34, years: 1, apy: 24_000_000, id: "keeper" };
    const people = world([{ t: teams[0]!, change: { WR: [...wr([80, 79, 60, 57, 56]), keeper] } }], [], 2026);
    const day: CalendarStamp = { season: 2026, ...LEAGUE_YEAR_DAYS.reSignOpens };
    const all = stepsWith({ lowestPrice: { seed: "walk", rule: { fromAge: 28, perYear: 1, most: 1, spread: 0 } } });
    expect(signed(run(off, "re-sign", people, day), "keeper")).toBe(true);
    expect(signed(run(all, "re-sign", people, day), "keeper")).toBe(false);
  });

  it("on, camp extensions for men it does not bite are the same as off", () => {
    // Deals from 2025: a good young receiver and a 34-year-old on a big deal, both in their last year at camp in 2026.
    const change = { WR: [{ position: "WR", ovr: 80, age: 26, years: 2, id: "ext" }, { position: "WR", ovr: 80, age: 34, years: 2, apy: 20_000_000, id: "old-ext" }, ...wr([66, 64, 62, 60])] as Seat[] };
    const people = world([{ t: teams[0]!, change }], [], 2025);
    const day: CalendarStamp = { season: 2026, ...LEAGUE_YEAR_DAYS.campExtensions };
    const offCamp = run(off, "camp-extensions", people, day);
    expect(signed(offCamp, "ext")).toBe(true);
    expect(JSON.stringify(run(on, "camp-extensions", people, day))).toBe(JSON.stringify(offCamp));
  });
});

describe("the fill the day after cut-down with the small walk-away (ADR-085 step 14, switched off)", () => {
  const DAY_AFTER: CalendarStamp = { season: 2026, phase: "PRESEASON", week: 3, day: 3 };
  const noQb = { t: teams[2]!, change: { QB: [] as Seat[] } };
  const oldQb = man("old-qb", "QB", 80, 37, 15);
  const youngQb = man("young-qb", "QB", 55, 25, 3);

  // The hole comes first (one quarterback, the best free agent there); then the roster's shape takes any other.
  it("a team with no quarterback takes the best free agent on a minimum deal, but not a man whose least is above it", () => {
    const people = world([noQb], [oldQb, youngQb], 2026, [ranOut(oldQb, 30_000_000, 2025)]);
    expect(lowestPrice(oldQb, 30_000_000, minimum(oldQb, 2026), strong)).toBeGreaterThan(minimum(oldQb, 2026));
    const offDay = run(off, "season-compliance", people, DAY_AFTER);
    expect([signed(offDay, "old-qb"), signed(offDay, "young-qb")]).toEqual([true, true]);
    const onDay = run(on, "season-compliance", people, DAY_AFTER);
    expect([signed(onDay, "old-qb"), signed(onDay, "young-qb")]).toEqual([false, true]);
  });

  it("reads the deal he signed last: a man cut from a big deal who then played for his minimum takes it again", () => {
    // His big deal ran from 2024 to 2027, but he was cut before 2025; he then signed for his minimum for 2025.
    const big: PlayerContract = {
      ...deal(oldQb, teams[9]!.id, 2024, 4, 30_000_000, { season: 2023, phase: "OFF_RESET_FA", week: 2, day: 1 }),
      ended: { at: { season: 2024, phase: "OFF_RESET_FA", week: 1, day: 1 }, reason: "RELEASED" },
    };
    const cheap: PlayerContract = {
      ...minimumContract({ player: oldQb.bio.id, team: teams[8]!.id, season: 2025, signedAt: { season: 2024, phase: "OFF_DRAFT", week: 1, day: 1 }, creditedSeasons: 14, years: 1, capForSeason: cap }),
      ended: { at: { season: 2025, phase: "OFF_RESET_FA", week: 1, day: 1 }, reason: "EXPIRED" },
    };
    expect(signed(run(on, "season-compliance", world([noQb], [oldQb, youngQb], 2026, [big, cheap]), DAY_AFTER), "old-qb")).toBe(true);
    // The same man with only the big deal on the book is read at it.
    expect(signed(run(on, "season-compliance", world([noQb], [oldQb, youngQb], 2026, [big]), DAY_AFTER), "old-qb")).toBe(false);
  });
});

// ---------- cut-down day's street market and squads, and the season's signings ----------

const SEASON = 2028;
const CUT_SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
function vet(id: string, pos: Position, ovr: number, seasons: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220, draft: { year: SEASON - seasons, round: 4, pick: 120 }, creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const payOf = (ovr: number, seasons: number) => Math.max(minimumSalary(SEASON, seasons), 60_000 * Math.max(0, ovr - 55) ** 2);
const vetDeal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: CUT_SIGNED, apy: payOf(rate(p), p.bio.creditedSeasons ?? 0), years: 2, bonusShare: 0,
  guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k),
});
/** His deal, `apy` a year, that ran out after last season. */
const ranOutLastSeason = (p: PlayerState, apy: number): PlayerContract => ranOut(p, apy, SEASON - 1);
/** Teams of the 53's shape (each seat 74 down by two, five seasons in), `extra` more men on each, `street` on no team, and `past` deals. */
function camp(extra: PlayerState[][], street: PlayerState[], past: PlayerContract[] = []): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const built = [t0, t1].map((t, k) => {
    const roster: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) roster.push(vet(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, 5, t.id));
    roster.push(...(extra[k] ?? []).map((p) => ({ ...p, teamId: t.id })));
    players.push(...roster);
    contracts.push(...roster.map((p) => vetDeal(p, t.id)));
    const depthChart: Team["depthChart"] = {};
    for (const p of roster) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: roster.map((p) => p.bio.id), depthChart };
  });
  players.push(...street);
  return {
    teams: built, players, picks: [], classes: [], freeAgents: street.map((p) => p.bio.id), contracts: [...contracts, ...past], deadMoney: [], waiverOrder: [t0.id, t1.id],
  };
}
const signedOf = (events: readonly { type: string; payload?: unknown }[]) => events.filter((e) => e.type === "CONTRACT_SIGNED")
  .map((e) => String((e.payload as { player: unknown }).player));

describe("cut-down day with the small walk-away (ADR-085 step 14, switched off)", () => {
  const cutdown = (people: LeaguePeople, price?: LowestPrice) =>
    runCutdown(people, { season: SEASON, rules: RULES, rate, streetMarket: true, squadVeterans: true, ...(price ? { lowestPrice: price } : {}) });
  const campBody = (team: TeamId) => [vet(`${String(team)}-camp`, "WR", 50, 1, team)];

  it("the street market passes over a veteran whose least is above his minimum, and he stays on the street", () => {
    const old = vet("vet", "WR", 80, 11);
    const people = camp([campBody(t0.id), campBody(t1.id)], [old], [ranOutLastSeason(old, 15_000_000)]);
    expect(signedOf(cutdown(people).events)).toContain("vet");
    const r = cutdown(people, strong);
    expect(signedOf(r.events)).not.toContain("vet");
    expect(r.people.freeAgents.map(String)).toContain("vet");
  });

  it("no practice squad takes a street veteran whose least is above his minimum", () => {
    const young = Array.from({ length: 3 }, (_, i) => vet(`young${i}`, "DE", 55 - i, 1));
    const old = vet("street-vet", "DE", 61, 11);
    const people = camp([young, []], [old], [ranOutLastSeason(old, 10_000_000)]);
    const squads = (r: ReturnType<typeof cutdown>) => r.people.teams.flatMap((t) => t.practiceSquad ?? []).map(String);
    expect(squads(cutdown(people))).toContain("street-vet");
    expect(squads(cutdown(people, strong))).not.toContain("street-vet");
  });

  it("on, with nobody it bites, cut-down day is the same", () => {
    const street = vet("vet", "WR", 80, 6);
    const people = camp([campBody(t0.id), campBody(t1.id)], [street], [ranOutLastSeason(street, 15_000_000)]);
    expect(JSON.stringify(cutdown(people, strong))).toBe(JSON.stringify(cutdown(people)));
  });
});

describe("the season's signings with the small walk-away (ADR-085 step 14, switched off)", () => {
  const week = (w: number): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day: 7 });
  const state = { season: SEASON, schedule: { season: SEASON, games: [], byes: [] }, results: [], standings: [] } as unknown as SeasonState;
  const input = (price?: LowestPrice) => ({
    at: week(2), season: SEASON, rules: RULES, state, seed: "s", rate, rateFor: () => rate,
    cap: flatCap(RULES), playing: new Set([String(t0.id), String(t1.id)]), ...(price ? { lowestPrice: price } : {}),
  });
  /** t0's first receiver out four more weeks, so it lists him and fills his place off the street. */
  const listed = (seasons: number) => {
    const best = vet("fa-wr-70", "WR", 70, seasons);
    const people = camp([[], []], [best, vet("fa-wr-60", "WR", 60, 6)], [ranOutLastSeason(best, 12_000_000)]);
    return {
      ...people,
      players: people.players.map((p) => (String(p.bio.id) === `${String(t0.id)}-WR0`
        ? { ...p, condition: { ...p.condition, injury: { kind: "knee", weeksRemaining: 4, playable: false, setting: "GAME" as const, band: "LONG" as const, since: week(1) } } }
        : p)),
    };
  };

  it("fills a place with the best man who takes his minimum", () => {
    expect(signedOf(reserveWeek(listed(11), input()).events)).toEqual(["fa-wr-70"]);
    expect(signedOf(reserveWeek(listed(11), input(strong)).events)).toEqual(["fa-wr-60"]);
  });

  it("on, with nobody it bites, the week is the same", () => {
    expect(JSON.stringify(reserveWeek(listed(6), input(strong)))).toBe(JSON.stringify(reserveWeek(listed(6), input())));
  });
});

describe("the emergency signings with the small walk-away (ADR-085 step 14, switched off)", () => {
  const at: CalendarStamp = { season: SEASON, phase: "REGULAR_SEASON", week: 5, day: 7 };
  const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
    t.roster.some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";
  /** t0 without a quarterback; on the street, a quarterback paid well last and a young receiver. */
  const short = (): LeaguePeople => {
    const old = vet("fa-qb-old", "QB", 70, 11);
    const people = camp([[], []], [old, vet("fa-wr-young", "WR", 60, 4)], [ranOutLastSeason(old, 20_000_000)]);
    return { ...people, teams: people.teams.map((t) => (t.id === t0.id ? { ...t, roster: t.roster.filter((id) => !String(id).includes("-QB")) } : t)) };
  };

  it("pass over a man whose least is above his minimum", () => {
    expect(signedOf(emergencySignings(short(), at, noQb, { seed: "s", rules: RULES }).events)).toEqual(["fa-qb-old"]);
    // The quarterback turns it down: the team takes the street's other man to play there.
    expect(signedOf(emergencySignings(short(), at, noQb, { seed: "s", rules: RULES, lowestPrice: strong }).events)).toEqual(["fa-wr-young"]);
  });
});

describe("a season's walk with the small walk-away (ADR-085 step 14, switched off)", () => {
  // The players' world, past the CBA's table; a team wants a quarterback whenever it has fewer fit ones
  // than it started with, so hurt quarterbacks bring signings. The street's two quarterbacks are 35 and
  // earned $30M a year on the deals that ran out after last season.
  const streetQbs = ["FA-QB-0", "FA-QB-1"];
  const base = startingPeople();
  const players = base.players.map((p) => (streetQbs.includes(String(p.bio.id)) ? { ...p, bio: { ...p.bio, age: 35, creditedSeasons: 13 } } : p));
  const past = players.filter((p) => streetQbs.includes(String(p.bio.id))).map((p) => ranOut(p, 30_000_000, WORLD_SEASON - 1, stepsWorld.teams[0]!.id));
  const wanted = new Map(base.teams.map((t) => [String(t.id), (t.depthChart.QB ?? []).length]));
  const unfilled = (t: Team, available: ReadonlySet<string>, byId: ReadonlyMap<string, PlayerState>): Position | undefined =>
    (t.depthChart.QB ?? []).filter((id) => available.has(String(id)) && byId.get(String(id))!.bio.position === "QB").length < wanted.get(String(t.id))! ? "QB" : undefined;
  const walk = (people: LeaguePeople, price?: LowestPrice) => runSeason({
    league: stepsWorld, season: WORLD_SEASON, seed: stepsWorld.seed, resolve, people,
    players: { injuries: true, unfilled }, draft: { rate: worldRate, makeClass },
    leagueYear: { rate: worldRate, cap: flatCap(DEFAULT_LEAGUE_RULES), ...(price ? { lowestPrice: price } : {}) },
    through: "YEAR", stopAfter: { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 9, day: 7 },
  });
  /** Each signing in the walk: its step, the man, and whether it paid a minimum (or a squad's pay). */
  const signedBySteps = (r: ReturnType<typeof walk>) => r.stepEvents!
    .filter(({ envelope }) => envelope.event.type === "CONTRACT_SIGNED")
    .map(({ step, envelope }) => {
      const payload = envelope.event.payload as { player: unknown; kind?: string };
      return { step, player: String(payload.player), minimum: payload.kind === "MINIMUM" || payload.kind === "PRACTICE_SQUAD" };
    });

  it("reaches every signing path: neither street quarterback takes a minimum deal, and other men still do", () => {
    // (In this world's market, with no other deals to price them by, teams pay both their least in free
    // agency; the minimums come once they are let go.)
    const people: LeaguePeople = { ...base, players, contracts: past };
    const offWalk = signedBySteps(walk(people));
    const onWalk = signedBySteps(walk(people, strong));
    expect(offWalk.some((s) => s.minimum && streetQbs.includes(s.player))).toBe(true);
    expect(onWalk.filter((s) => s.minimum && streetQbs.includes(s.player))).toEqual([]);
    expect(onWalk.some((s) => s.minimum && s.step.startsWith(PLAYER_STEP_PREFIX))).toBe(true);
  });

  it("on, with nobody it bites, the walk is the same, event for event", () => {
    const people: LeaguePeople = { ...base, contracts: [] };
    expect(JSON.stringify(walk(people, strong).stepEvents)).toBe(JSON.stringify(walk(people).stepEvents));
  });
});
