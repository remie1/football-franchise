/**
 * ADR-085 step 15 part 3 (2026-12-26, the owner's pick "Fix it next, keep both on"): money in the season, two switches
 * built switched off.
 *  1. weekly pay (`LeagueYearConfig.weeklyPay`): a base salary is paid in the season's 18 weekly checks. A man signed,
 *     called up or claimed in the season counts the checks left; one let go in it leaves the checks he has earned, or
 *     his whole season when he is a vested veteran who was there when it opened;
 *  2. the season's room (`seasonRoom`): the fund for in-season moves grows with the cap; the season's moves stay under
 *     each team's cap, a team making room by restructuring, void years already on a deal used again; a team with nothing
 *     left still has the 44 fit men a club must dress; a retirement before June 1 is filed after it, his bonus split over
 *     two years; what a team is over by comes off its next cap;
 *  3. off (absent, or false), the calls are today's.
 */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, compareStamps, gameId, playerId, stampToString,
  type CalendarStamp, type ContractYear, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type ScheduledGame,
  type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import {
  adjustedCap, briefingInput, buildLeague, capForecast, capNumber, flatCap, gmRead, leagueYearSteps, minimumSalary, releasePlayer, reserveWeek, restructure, runSeason,
  signSquad, signStreetVeteran, teamCapTotal, veteranContract,
  type DayStep, type LeaguePeople, type LeagueYearConfig, type ReserveWeekInput,
} from "../src/index.js";
import { addedInSeason, capCount, forTheWeeksLeft, payLeft, releaseRest } from "../src/cap/money.js";
import { apyOf } from "../src/cap/value.js";
import { teamCapPlan } from "../src/cap/leaning.js";
import { BASE_CAP, LEAST_DRESSED } from "../src/cap/rules.js";
import { restructureFor, seasonRooms, type Book, type SeasonReach } from "../src/cap/seasonRoom.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { cutSaving, cutSavesThisSeason, runCutdown, type PointPrices } from "../src/draft/cutdown.js";
import { claimedDeal, endSquadDeal } from "../src/draft/money.js";
import { emergencySignings } from "../src/players/steps.js";
import { tradePlayer } from "../src/trades/money.js";
import { POSITIONS, SEASON as WORLD_SEASON, league as world, makeClass, player, rate as worldRate, resolve, startingPeople } from "./playersWorld.js";

const SEASON = 2028;
const RULES = { ...DEFAULT_LEAGUE_RULES, rosterLimit: 53 };
const WEEKS = RULES.weeksPerSeason;
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];
const T = t0.id;
const SIGNED: CalendarStamp = { season: SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
const CUTDOWN: CalendarStamp = { season: SEASON, phase: "PRESEASON", week: 3, day: 2 };
/** A regular-season week's last day, after its games, when the week's moves are made. */
const week = (w: number, day = 7): CalendarStamp => ({ season: SEASON, phase: "REGULAR_SEASON", week: w, day });
const playoffs: CalendarStamp = { season: SEASON, phase: "PLAYOFFS", week: 1, day: 7 };
const cap = flatCap(RULES);
const year = (season: number, base: number, prorated = 0, extra: Partial<ContractYear> = {}): ContractYear => ({
  season, baseSalary: base, signingBonusProration: prorated, guarantees: { fullyGuaranteed: false }, capHit: base + prorated, ...extra,
});
const dealFrom = (signedAt: CalendarStamp, years: ContractYear[], id = "x", kind: PlayerContract["kind"] = "VETERAN"): PlayerContract =>
  ({ player: playerId(id), team: T, signedAt, kind, years: years.map((y) => ({ ...y, capHit: capNumber(y) })) });
const numbers = (r: { charges: readonly { season: number; amount: number }[] }) => r.charges.map((c) => [c.season, c.amount]);

describe("a season's paychecks", () => {
  it("are 18, a week's earned once its games are over: a man signed after week 5's is paid 13 of them", () => {
    expect(WEEKS).toBe(18);
    expect(payLeft(SIGNED, WEEKS)).toBe(1);
    expect(payLeft(CUTDOWN, WEEKS)).toBe(1);
    expect(payLeft(week(1, 2), WEEKS)).toBe(1);
    expect(payLeft(week(1), WEEKS)).toBeCloseTo(17 / 18, 12);
    expect(payLeft(week(5), WEEKS)).toBeCloseTo(13 / 18, 12);
    expect(payLeft(week(6, 2), WEEKS)).toBeCloseTo(13 / 18, 12);
    expect(payLeft(week(18), WEEKS)).toBe(0);
    expect(payLeft(playoffs, WEEKS)).toBe(0);
    expect(payLeft({ season: SEASON, phase: "OFF_EVAL", week: 1, day: 1 }, WEEKS)).toBe(1);
  });

  it("only a man added in the season itself counts part of it: not a spring or cut-down day signing, not an extension", () => {
    expect(addedInSeason(dealFrom(week(5), [year(SEASON, 1e6)]), SEASON)).toBe(true);
    expect(addedInSeason(dealFrom(playoffs, [year(SEASON, 1e6)]), SEASON)).toBe(true);
    expect(addedInSeason(dealFrom(week(5), [year(SEASON, 1e6)]), SEASON + 1)).toBe(false);
    expect(addedInSeason(dealFrom(week(5), [year(SEASON, 1e6)], "x", "EXTENSION"), SEASON)).toBe(false);
    expect(addedInSeason(dealFrom(SIGNED, [year(SEASON, 1e6)]), SEASON)).toBe(false);
    expect(addedInSeason(dealFrom(CUTDOWN, [year(SEASON, 1e6)]), SEASON)).toBe(false);
  });
});

describe("a man signed in the season (weeklyPay)", () => {
  const young = { season: SEASON, base: minimumSalary(SEASON, 1, cap), next: minimumSalary(SEASON + 1, 2, cap) };
  const man = (id: string, seasons: number): PlayerState => person(id, "WR", 60, seasons);

  it("counts the checks left this year and his whole pay next year, on a deal written at his full salary", () => {
    const on = signStreetVeteran(man("young", 1), T, SEASON, week(5), cap, WEEKS).contract;
    expect(on.years.map((y) => y.baseSalary)).toEqual([young.base, young.next]);
    expect(on.years.map((y) => y.capHit)).toEqual([young.base - Math.round(young.base * 5 / 18), young.next]);
    expect(teamCapTotal(T, SEASON, [on], []).total).toBe(young.base - Math.round(young.base * 5 / 18));
    expect(teamCapTotal(T, SEASON + 1, [on], []).total).toBe(young.next);
    // What men are paid a year, which prices the market, reads the deal as written.
    const off = signStreetVeteran(man("young", 1), T, SEASON, week(5), cap).contract;
    expect(apyOf(on)).toBe(apyOf(off));
    // Switched off: his whole season, as before.
    expect(off.years.map((y) => y.capHit)).toEqual([young.base, young.next]);
    expect(teamCapTotal(T, SEASON, [off], []).total).toBe(young.base);
  });

  it("counts his whole season when signed on cut-down day, before it opens, and nothing of it in the playoffs", () => {
    expect(signStreetVeteran(man("a", 6), T, SEASON, CUTDOWN, cap, WEEKS).contract).toEqual(signStreetVeteran(man("a", 6), T, SEASON, CUTDOWN, cap).contract);
    expect(teamCapTotal(T, SEASON, [signStreetVeteran(man("a", 6), T, SEASON, playoffs, cap, WEEKS).contract], []).total).toBe(0);
  });

  it("off a practice squad, he leaves the squad checks he earned on the cap", () => {
    const squad = signSquad(man("ps", 1), T, SEASON, CUTDOWN, cap).contract;
    const pay = squad.years[0]!.baseSalary;
    const on = [squad];
    expect(endSquadDeal(on, playerId("ps"), week(6), WEEKS).map((c) => [c.season, c.amount, c.team, c.reason])).toEqual([[SEASON, Math.round(pay * 6 / 18), T, "RELEASED"]]);
    expect(on[0]!.ended).toEqual({ at: week(6), reason: "EXPIRED" });
    const off = [squad];
    expect(endSquadDeal(off, playerId("ps"), week(6))).toEqual([]);
    expect(off).toEqual(on);
    // Before the season a squad man has earned nothing.
    expect(endSquadDeal([squad], playerId("ps"), CUTDOWN, WEEKS)).toEqual([]);
  });

  it("claimed on waivers, he counts the checks left of the deal taken over, its later years whole", () => {
    const old = dealFrom(SIGNED, [year(SEASON, 1.8e6, 5e5), year(SEASON + 1, 2e6, 5e5)]);
    const claimed = claimedDeal(old, t1.id, week(9), WEEKS)!;
    expect(claimed.years.map((y) => [y.baseSalary, y.signingBonusProration, y.capHit])).toEqual([[1.8e6, 0, 0.9e6], [2e6, 0, 2e6]]);
    expect(claimedDeal(old, t1.id, week(9))!.years.map((y) => y.capHit)).toEqual([1.8e6, 2e6]);
    // Claimed on cut-down day, before the season: all of it.
    expect(claimedDeal(old, t1.id, CUTDOWN, WEEKS)!.years.map((y) => y.capHit)).toEqual([1.8e6, 2e6]);
  });
});

describe("a man let go in the season (weeklyPay)", () => {
  const newer = { weekly: { weeks: WEEKS, vested: false } } as const;
  const vested = { weekly: { weeks: WEEKS, vested: true } } as const;
  // $9M base and a $2M bonus share this year, $10M and $2M next.
  const spring = () => dealFrom(SIGNED, [year(SEASON, 9e6, 2e6), year(SEASON + 1, 10e6, 2e6)]);

  it("a newer man is owed the checks he has earned, and his bonus lands as it always does", () => {
    expect(numbers(releasePlayer(spring(), week(6), newer))).toEqual([[SEASON, 3e6 + 2e6], [SEASON + 1, 2e6]]);
    // Without weekly pay, his whole season.
    expect(numbers(releasePlayer(spring(), week(6)))).toEqual([[SEASON, 9e6 + 2e6], [SEASON + 1, 2e6]]);
  });

  it("a vested veteran who was there when the season opened is owed all of it; one signed since, his checks", () => {
    expect(releasePlayer(spring(), week(6), vested).charges).toEqual(releasePlayer(spring(), week(6)).charges);
    const street = forTheWeeksLeft(dealFrom(week(3), [year(SEASON, 1.8e6)]), WEEKS);
    expect(numbers(releasePlayer(street, week(8), vested))).toEqual([[SEASON, 0.5e6]]);
    // Let go the day he signed, he has earned nothing.
    expect(numbers(releasePlayer(street, week(3), vested))).toEqual([]);
  });

  it("guaranteed pay is owed when it is more than he has earned, and never more than he counted", () => {
    const guaranteed = dealFrom(SIGNED, [year(SEASON, 9e6, 0, { guaranteedSalary: 6e6 })]);
    expect(numbers(releasePlayer(guaranteed, week(6), newer))).toEqual([[SEASON, 6e6]]);
    expect(numbers(releasePlayer(guaranteed, week(15), newer))).toEqual([[SEASON, 7.5e6]]);
    const full = forTheWeeksLeft(dealFrom(week(9), [year(SEASON, 1.8e6, 0, { guarantees: { fullyGuaranteed: true } })]), WEEKS);
    expect(numbers(releasePlayer(full, week(10), newer))).toEqual([[SEASON, 0.9e6]]);
  });

  it("changes nothing outside the season", () => {
    for (const at of [CUTDOWN, { ...CUTDOWN, phase: "OFF_EVAL" as const }, { ...CUTDOWN, phase: "OFF_SUMMER" as const }]) {
      expect(releasePlayer(spring(), at, newer)).toEqual(releasePlayer(spring(), at));
    }
  });

  it("reaches his other deals with the team too, and his whole number leaves the team's count for what he is owed", () => {
    const other = dealFrom({ ...SIGNED, season: SEASON }, [year(SEASON + 1, 12e6, 1e6)], "x", "EXTENSION");
    const book = [spring(), other];
    const first = releasePlayer(book[0]!, week(6), newer);
    book[0] = first.contract;
    const dead = [...first.charges, ...releaseRest(book, 0, week(6), newer.weekly)];
    expect(teamCapTotal(T, SEASON, [spring(), other], []).total).toBe(11e6);
    expect(teamCapTotal(T, SEASON, book, dead).total).toBe(5e6);
    expect(book.every((c) => c.ended !== undefined)).toBe(true);
  });
});

describe("the season's other money under weekly pay", () => {
  it("a trade splits a man added in the season by the weeks he played for each team", () => {
    const street = forTheWeeksLeft(dealFrom(week(3), [year(SEASON, 1.8e6)]), WEEKS);
    // Signed after week 3's game (15 checks), traded in week 9 before its game (8 earned since the season began, 5 of them his).
    const r = tradePlayer(street, t1.id, week(9, 2), RULES);
    expect(r.received.years[0]!.baseSalary).toBe(1e6);
    expect(teamCapTotal(t1.id, SEASON, [r.received], []).total).toBe(1e6);
    expect(teamCapTotal(T, SEASON, [r.sent], r.charges).total).toBe(0.5e6);
    expect(r.capMoves.filter((m) => m.season === SEASON).map((m) => [m.team, m.change])).toEqual([[T, -1e6], [t1.id, 1e6]]);
  });

  it("a restructure keeps off the count the checks a man was not there for", () => {
    const signed = forTheWeeksLeft(dealFrom(week(9), [year(SEASON, 18e6), year(SEASON + 1, 20e6)]), WEEKS);
    expect(signed.years[0]!.capHit).toBe(9e6);
    const { contract } = restructure(signed, SEASON, 4e6, {});
    // $4M of salary moves into a bonus over two years: $2M off this year, $2M onto next, on what he counted.
    expect(capCount(contract, contract.years[0]!)).toBe(7e6);
    expect(contract.years[1]!.capHit).toBe(22e6);
    // A deal signed before the season is restructured as before.
    const spring = dealFrom(SIGNED, [year(SEASON, 18e6), year(SEASON + 1, 20e6)]);
    expect(restructure(spring, SEASON, 4e6, {}).contract.years.map((y) => y.capHit)).toEqual([16e6, 22e6]);
  });

  it("a cut's saving weighs a newer man's pay in the season as cut-down day did, and a vested veteran's not at all", () => {
    const p = person("n", "WR", 60, 2, T);
    const v = person("v", "WR", 60, 6, T);
    const contracts = [dealFrom(SIGNED, [year(SEASON, 1.8e6)], "n"), dealFrom(SIGNED, [year(SEASON, 1.8e6)], "v")];
    const prices: PointPrices = new Map([["WR", 1e6]]);
    expect(cutSaving(contracts, prices, p, T, CUTDOWN, true, WEEKS)).toBeCloseTo(1.8, 10);
    for (const w of [1, 9, 17]) expect(cutSaving(contracts, prices, p, T, week(w), true, WEEKS)).toBeCloseTo(1.8, 6);
    expect(cutSavesThisSeason(contracts, p, T, week(9), WEEKS)).toBe(0.9e6);
    expect(cutSaving(contracts, prices, v, T, week(9), true, WEEKS)).toBe(0);
    // Without weekly pay a cut in the season saves nothing.
    expect(cutSavesThisSeason(contracts, p, T, week(9))).toBe(0);
    expect(cutSaving(contracts, prices, p, T, week(9))).toBe(0);
  });
});

// ─── The season's moves ──────────────────────────────────────────────────────────────────────────

function person(id: string, pos: Position, ovr: number, seasons: number, team?: TeamId, weeksOut?: number): PlayerState {
  return {
    bio: {
      id: playerId(id), displayName: id, position: pos, age: 22 + seasons, heightIn: 74, weightLb: 220,
      draft: { year: SEASON - seasons, round: 4, pick: 120 }, creditedSeasons: seasons,
    },
    attributes: { kind: "true", values: { ovr }, traits: new Set() },
    condition: {
      stamina: 100, morale: 0,
      ...(weeksOut === undefined ? {} : { injury: { kind: "knee", weeksRemaining: weeksOut, playable: false, setting: "GAME" as const, band: "LONG" as const, since: week(1) } }),
    },
    personality: { needs: {}, type: "quiet" },
    ...(team ? { teamId: team } : {}),
  };
}
const minimumDeal = (p: PlayerState, team: TeamId): PlayerContract => veteranContract({
  player: p.bio.id, team, season: SEASON, signedAt: SIGNED, apy: minimumSalary(SEASON, p.bio.creditedSeasons ?? 0, cap), years: 1,
  bonusShare: 0, guaranteedYears: 0, minimum: (k) => minimumSalary(SEASON + k, (p.bio.creditedSeasons ?? 0) + k, cap),
});
const WR0 = `${String(T)}-WR0`;
interface Setup {
  /** t0's men, changed. */
  readonly edit?: (men: PlayerState[]) => PlayerState[];
  readonly street?: PlayerState[];
  /** What t0 has left under its cap before the week's moves. */
  readonly left: number;
  /** Pay for its star quarterback this season and next (the deal a restructure turns into bonus); absent, he is on the minimum. */
  readonly star?: readonly [number, number];
  /** Men of t0's on one-year deals at this pay, a little above their minimum. */
  readonly small?: readonly [readonly string[], number];
}
/** Two teams of the 53's shape, everyone on a one-year minimum, and t0 with exactly `left` under its cap. */
function short({ edit = (m) => m, street = [], left, star, small }: Setup): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const teams = [t0, t1].map((t) => {
    const shaped: PlayerState[] = [];
    for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) shaped.push(person(`${String(t.id)}-${pos}${i}`, pos, 74 - 2 * i, 5, t.id));
    const men = t.id === T ? edit(shaped) : shaped;
    players.push(...men);
    contracts.push(...men.map((p) => (star && String(p.bio.id) === `${String(T)}-QB0`
      ? dealFrom(SIGNED, [year(SEASON, star[0]), year(SEASON + 1, star[1])], String(p.bio.id))
      : small?.[0].includes(String(p.bio.id)) ? dealFrom(SIGNED, [year(SEASON, small[1])], String(p.bio.id)) : minimumDeal(p, t.id))));
    const depthChart: Team["depthChart"] = {};
    for (const p of men) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: men.map((p) => p.bio.id), depthChart };
  });
  players.push(...street);
  // Room carried in (or owed) that leaves t0 what is asked for; the other team has all it needs.
  const spent = teamCapTotal(T, SEASON, contracts, []).total;
  return {
    teams, players, picks: [], classes: [], freeAgents: street.map((p) => p.bio.id), contracts, deadMoney: [], waiverOrder: [T, t1.id],
    capCarryover: [{ team: T, season: SEASON, amount: left + spent - cap(SEASON) }],
  };
}
function stateAt(played: number): SeasonState {
  const games: ScheduledGame[] = Array.from({ length: WEEKS }, (_, i) => ({
    gameId: gameId(`g${i + 1}`), season: SEASON, kind: "REGULAR" as const, at: week(i + 1),
    home: i % 2 === 0 ? t0.id : t1.id, away: i % 2 === 0 ? t1.id : t0.id, neutralSite: false,
  }));
  const results = games.slice(0, played).map((g) => ({ gameId: g.gameId, home: g.home, away: g.away, homeScore: 21, awayScore: 14, reason: "REGULATION" as const, seed: "s" }));
  return { season: SEASON, schedule: { season: SEASON, games, byes: [] }, results, standings: [] };
}
const moves = (people: LeaguePeople, at: CalendarStamp, more: Partial<ReserveWeekInput> = {}) => reserveWeek(people, {
  at, season: SEASON, rules: RULES, state: stateAt(at.week), seed: "s", rate, rateFor: () => rate, cap, playing: new Set([String(T), String(t1.id)]), ...more,
});
const BOTH = { weeklyPay: true, seasonRoom: true } as const;
const room = (people: LeaguePeople, team: TeamId = T) =>
  adjustedCap(team, SEASON, people, cap) - teamCapTotal(team, SEASON, people.contracts!, people.deadMoney!).total;
const kinds = (events: readonly FranchiseEvent[]) => events.map((e) => {
  const p = e.payload as { player?: unknown; team?: unknown };
  return `${e.type}:${String(p.player)}`;
});
const rosterOf = (people: LeaguePeople, team: TeamId = T) => people.teams.find((t) => t.id === team)!.roster.map(String);
/** t0's first receiver is out for ten more weeks, so it lists him and his place opens. */
const listed = (men: PlayerState[]) => men.map((p) => (String(p.bio.id) === WR0 ? person(WR0, "WR", 74, 5, T, 10) : p));
/** What a man of `seasons` costs signed after week `w`. */
const partPay = (seasons: number, w: number) => { const m = minimumSalary(SEASON, seasons, cap); return m - Math.round(m * w / WEEKS); };

describe("the season's moves with the season's room (seasonRoom)", () => {
  const street = () => [person("fa-old", "WR", 70, 11), person("fa-young", "WR", 66, 1), person("fa-worse", "WR", 50, 1)];

  it("with room, a team fills an open place with the best man for it, as it does without the switch", () => {
    const people = short({ edit: listed, street: street(), left: 20e6 });
    const on = moves(people, week(8), BOTH);
    expect(kinds(on.events)).toEqual(kinds(moves(people, week(8)).events));
    expect(kinds(on.events)).toEqual([`RESERVE_PLACED:${WR0}`, "CONTRACT_SIGNED:fa-old"]);
    expect(room(on.people)).toBe(20e6 - partPay(11, 8));
    // Today's book charges his whole season.
    expect(room(moves(people, week(8)).people)).toBe(20e6 - minimumSalary(SEASON, 11, cap));
  });

  it("with none, and nothing to restructure, it takes the best man it can pay, or leaves the place open", () => {
    // Enough for a second-year man's checks left, not for an eleven-year veteran's.
    const some = moves(short({ edit: listed, street: street(), left: partPay(1, 8) + 1000 }), week(8), BOTH);
    expect(kinds(some.events)).toEqual([`RESERVE_PLACED:${WR0}`, "CONTRACT_SIGNED:fa-young"]);
    expect(room(some.people)).toBe(1000);
    const none = moves(short({ edit: listed, street: street(), left: partPay(1, 8) - 1 }), week(8), BOTH);
    expect(kinds(none.events)).toEqual([`RESERVE_PLACED:${WR0}`]);
    expect(rosterOf(none.people)).toHaveLength(52);
    // Without the switch it signs him anyway and goes over.
    expect(room(moves(short({ edit: listed, street: street(), left: 0 }), week(8)).people)).toBeLessThan(0);
    // The place is still open the next week, when a man costs a check less, and the team signs the one it can now pay.
    const later = moves(none.people, week(9), BOTH);
    expect(kinds(later.events)).toEqual(["CONTRACT_SIGNED:fa-young"]);
  });

  it("with none, a team with a big deal turns pay still to come into bonus first, toward the man and what is left of its fund", () => {
    const people = short({ edit: listed, street: street(), left: 0, star: [54e6, 54e6] });
    const on = moves(people, week(9), BOTH);
    expect(kinds(on.events)).toEqual([`RESERVE_PLACED:${WR0}`, `CONTRACT_RESTRUCTURED:${String(T)}-QB0`, "CONTRACT_SIGNED:fa-old"]);
    // Room for him, and the share of the fund for the nine weeks to come (its plan's cushion at this cap).
    const fund = teamCapPlan(T, undefined, cap(SEASON)).cushion * 9 / 18;
    expect(room(on.people)).toBeGreaterThanOrEqual(fund);
    expect(room(on.people)).toBeLessThan(fund + 2000);
    // Only what is left of his salary can be turned into bonus, but the deal is worth reworking all season: with one check
    // left it still pays for a man, where a deal with little above the minimum does not.
    const oneCheck = (base: number) => moves(short({ edit: listed, street: street(), left: 0, star: [base, base] }), week(17), BOTH);
    const late = oneCheck(18e6);
    expect(kinds(late.events)).toEqual([`RESERVE_PLACED:${WR0}`, `CONTRACT_RESTRUCTURED:${String(T)}-QB0`, "CONTRACT_SIGNED:fa-old"]);
    const reworked = late.people.contracts!.find((c) => String(c.player) === `${String(T)}-QB0`)!;
    expect(18e6 - reworked.years[0]!.baseSalary).toBeLessThanOrEqual((18e6 - minimumSalary(SEASON, 5, cap)) / 18);
  });

  it("after the last check there is no pay left to turn into bonus, and a man costs nothing", () => {
    const on = moves(short({ edit: listed, street: street(), left: -1, star: [18e6, 18e6] }), week(18), BOTH);
    expect(on.events.filter((e) => e.type === "CONTRACT_RESTRUCTURED")).toEqual([]);
    expect(room(on.people)).toBe(-1);
  });

  it("with nobody it can pay, a team reworks its small deals too, for the man who costs the least", () => {
    // Two men $700,000 above their minimum: not worth reworking for a better man, but together they open the seat.
    const small = minimumSalary(SEASON, 5, cap) + 7e5;
    const two = ["QB0", "CB0"].map((x) => `${String(T)}-${x}`);
    const people = short({ edit: listed, street: street(), left: 0, small: [two, small] });
    const on = moves(people, week(4), BOTH);
    expect(kinds(on.events).slice(0, 1)).toEqual([`RESERVE_PLACED:${WR0}`]);
    expect(kinds(on.events).slice(1, 3).sort()).toEqual(two.map((id) => `CONTRACT_RESTRUCTURED:${id}`).sort());
    expect(kinds(on.events).slice(3)).toEqual(["CONTRACT_SIGNED:fa-young"]);
    expect(room(on.people)).toBeGreaterThanOrEqual(0);
    // Void years are added, whatever its plan says of them, and only pay still to come moves.
    for (const id of two) {
      const deal = on.people.contracts!.find((c) => String(c.player) === id)!;
      expect(deal.years.filter((y) => y.voidYear)).toHaveLength(4);
      expect(small - deal.years[0]!.baseSalary).toBeLessThanOrEqual(7e5 * 14 / 18);
    }
  });

  it("a team with nothing left leaves places open, but never has fewer fit men than a club must dress", () => {
    const hurt = (n: number) => (men: PlayerState[]) => men.map((p, i) => (i % 5 === 2 && Math.floor(i / 5) < n ? person(String(p.bio.id), p.bio.position, rate(p), 5, T, 10) : p));
    const enough = moves(short({ edit: hurt(9), street: street(), left: 0 }), week(4), BOTH);
    expect(enough.events.map((e) => e.type)).toEqual(Array.from({ length: 9 }, () => "RESERVE_PLACED"));
    expect(rosterOf(enough.people)).toHaveLength(LEAST_DRESSED);
    // One more hurt: the best of the men who cost the least signs, over the cap, and nobody goes to pay for him.
    const more = moves(short({ edit: hurt(10), street: street(), left: 0 }), week(4), BOTH);
    expect(kinds(more.events).slice(10)).toEqual(["CONTRACT_SIGNED:fa-young"]);
    expect(rosterOf(more.people)).toHaveLength(LEAST_DRESSED);
    expect(room(more.people)).toBe(-partPay(1, 4));
    expect(moves(more.people, week(5), BOTH).events).toEqual([]);
  });

  it("swaps for a better man on the street only within the room it has", () => {
    // Nobody hurt; a much better receiver is on the street (the street market is on).
    const better = () => [person("fa-star", "WR", 90, 5)];
    const swap = (left: number, more: Partial<ReserveWeekInput> = BOTH) => kinds(moves(short({ street: better(), left }), week(8), { streetMarket: true, ...more }).events);
    expect(swap(20e6)).toEqual([`PLAYER_RELEASED:${String(T)}-WR5`, "CONTRACT_SIGNED:fa-star"]);
    // The vested man he replaces is owed his whole season, so the swap costs the new man's checks.
    expect(swap(partPay(5, 8))).toEqual([`PLAYER_RELEASED:${String(T)}-WR5`, "CONTRACT_SIGNED:fa-star"]);
    expect(swap(partPay(5, 8) - 1).filter((x) => x.includes(String(T)))).toEqual([]);
    expect(swap(partPay(5, 8) - 1, {})).toEqual([`PLAYER_RELEASED:${String(T)}-WR5`, "CONTRACT_SIGNED:fa-star"]);
  });

  it("claims a man on waivers only within the room it has", () => {
    // t1 brings a healthy man back off its list this week and lets go its weakest newer man, whom t0 rates above its own.
    const claimWorld = (left: number): LeaguePeople => {
      const people = short({ left });
      const back = person("t1-back", "WR", 80, 5, t1.id);
      const waivedId = `${String(t1.id)}-WR5`;
      const waivedMan = person(waivedId, "WR", 64, 1, t1.id);
      return {
        ...people,
        players: [...people.players.map((p) => (String(p.bio.id) === waivedId ? waivedMan
          : String(p.bio.id) === `${String(T)}-WR5` ? person(`${String(T)}-WR5`, "WR", 50, 5, T) : p)), back],
        contracts: [...people.contracts!.filter((c) => String(c.player) !== waivedId), minimumDeal(back, t1.id),
          dealFrom(SIGNED, [year(SEASON, 18e6)], waivedId)].map((c) => (String(c.player) === waivedId ? { ...c, team: t1.id } : c)),
        teams: people.teams.map((t) => (t.id === t1.id ? { ...t, reserve: [back.bio.id], reserveLog: [{ player: back.bio.id, placed: week(1) }] } : t)),
        capCarryover: [...people.capCarryover!, { team: t1.id, season: SEASON, amount: 100e6 }],
      };
    };
    const claims = (left: number, more: Partial<ReserveWeekInput> = BOTH) =>
      moves(claimWorld(left), week(9), more).events.filter((e) => e.type === "WAIVER_CLAIMED").length;
    expect(claims(9e6)).toBe(1);
    expect(claims(9e6 - 1)).toBe(0);
    expect(claims(0, {})).toBe(1);
  });

  it("a team over its cap makes the room the same day: it restructures, even past its plan, else lets go spare men whose cut saves", () => {
    // $4M over, with a star's deal in its last year: only void years spread a bonus past this season.
    const star = short({ left: -4e6, star: [54e6, 54e6] });
    const ends = { ...star, contracts: star.contracts!.map((c) => (String(c.player) === `${String(T)}-QB0` ? { ...c, years: c.years.slice(0, 1) } : c)) };
    const voids = moves(ends, week(9), BOTH);
    expect(kinds(voids.events)).toEqual([`CONTRACT_RESTRUCTURED:${String(T)}-QB0`]);
    expect(room(voids.people)).toBeGreaterThanOrEqual(0);
    expect(voids.people.contracts!.find((c) => String(c.player) === `${String(T)}-QB0`)!.years.some((y) => y.voidYear)).toBe(true);
    // No big deals: its weakest spare newer men go, until it is under. A vested man's cut would save nothing.
    const young = short({
      left: -5e5, edit: (men) => men.map((p) => (/-(WR|CB)[45]$/.test(String(p.bio.id)) ? { ...p, bio: { ...p.bio, creditedSeasons: 1, draft: { year: SEASON - 1, round: 4, pick: 120 } } } : p)),
    });
    const cuts = moves(young, week(9), BOTH);
    expect(room(cuts.people)).toBeGreaterThanOrEqual(0);
    expect(cuts.events.length).toBeGreaterThan(0);
    for (const e of kinds(cuts.events)) expect(e).toMatch(new RegExp(`^PLAYER_RELEASED:${String(T)}-(WR|CB)[45]$`));
    expect(cuts.people.freeAgents.length).toBe(cuts.events.length);
    // Without the switch nothing reads the cap.
    expect(moves(young, week(9)).events).toEqual([]);
  });
});

describe("the deals a team reworks in the season (restructureFor's reach)", () => {
  const VOIDS = [1, 2, 3, 4].map((k) => year(SEASON + k, 0, 1e6, { voidYear: true }));
  const rework = (deal: PlayerContract, seasons: number, wanted: number, reach?: SeasonReach, voidYears = false) => {
    const book: Book = { contracts: [deal], dead: [], events: [] };
    const start = capNumber(deal.years[0]!);
    const short = () => wanted - (start - capNumber(book.contracts[0]!.years[0]!));
    restructureFor(T, SEASON, short, book, new Map([["x", person("x", "QB", 80, seasons, T)]]), cap, voidYears, undefined, 1, reach);
    return { deal: book.contracts[0]!, done: book.events.length === 1, still: short() };
  };

  it("spreads a bonus over the void years a deal has already, which a spring restructure does not", () => {
    const last = dealFrom(SIGNED, [year(SEASON, 20e6, 1e6), ...VOIDS]);
    expect(rework(last, 8, 4e6, undefined, true).done).toBe(false);
    const on = rework(last, 8, 4e6, "WORTH_IT");
    expect(on.still).toBeLessThanOrEqual(0);
    // $5M of salary becomes five shares of $1M.
    expect(on.deal.years.map((y) => [y.baseSalary, y.signingBonusProration])).toEqual([[15e6, 2e6], ...VOIDS.map(() => [0, 2e6])]);
  });

  it("leaves a rookie deal alone until his third season is over", () => {
    const rookie = dealFrom(SIGNED, [year(SEASON, 10e6), year(SEASON + 1, 10e6)], "x", "ROOKIE");
    expect(rework(rookie, 2, 2e6, "WORTH_IT").done).toBe(false);
    expect(rework(rookie, 2, 2e6, "LAST_RESORT", true).done).toBe(false);
    expect(rework(rookie, 3, 2e6, "WORTH_IT").done).toBe(true);
    expect(rework({ ...rookie, kind: "VETERAN" }, 2, 2e6, "WORTH_IT").done).toBe(true);
  });

  it("judges a deal by the pay it has to give, not by how little the team is short of", () => {
    const deal = dealFrom(SIGNED, [year(SEASON, 10e6), year(SEASON + 1, 10e6)]);
    // $200,000 short: today's rule passes, for want of $1M to move; in the season the team moves the $1M.
    expect(rework(deal, 8, 2e5).done).toBe(false);
    const on = rework(deal, 8, 2e5, "WORTH_IT");
    expect(on.done).toBe(true);
    expect(10e6 - on.deal.years[0]!.baseSalary).toBe(1e6);
    // $600,000 above his minimum is worth it only to a team with nothing else.
    const small = dealFrom(SIGNED, [year(SEASON, minimumSalary(SEASON, 8, cap) + 6e5), year(SEASON + 1, 5e6)]);
    expect(rework(small, 8, 2e5, "WORTH_IT").done).toBe(false);
    expect(rework(small, 8, 2e5, "LAST_RESORT").done).toBe(true);
  });
});

describe("each team's room as the season's moves are made (seasonRooms)", () => {
  it("reads the book as it changes, and restructures nobody it added this season", () => {
    const street = forTheWeeksLeft(dealFrom(week(2), [year(SEASON, 30e6), year(SEASON + 1, 30e6)], "street"), WEEKS);
    const book: Book = { contracts: [street], dead: [], events: [] };
    const byId = new Map([["street", person("street", "QB", 80, 6, T)]]);
    const people = { capCarryover: [{ team: T, season: SEASON, amount: capCount(street, street.years[0]!) - cap(SEASON) }] };
    const rooms = seasonRooms({ at: week(9), season: SEASON, weeks: WEEKS, cap, book, people, byId });
    expect(rooms.left(T)).toBe(0);
    expect(rooms.fits(T, 0)).toBe(true);
    expect(rooms.fits(T, 1e6, true)).toBe(false);
    expect(book.events).toEqual([]);
    book.contracts.push(dealFrom(SIGNED, [year(SEASON, 1e6)], "more"));
    expect(rooms.left(T)).toBe(0);
    rooms.changed(T);
    expect(rooms.left(T)).toBe(-1e6);
  });
});

describe("the emergency signings under weekly pay", () => {
  const at = week(5);
  const noQb = (t: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>): Position | undefined =>
    t.roster.some((id) => available.has(String(id)) && players.get(String(id))!.bio.position === "QB") ? undefined : "QB";

  it("count a street man's checks left, and a called-up man's with the squad checks he earned", () => {
    const base = short({ edit: (men) => men.filter((p) => p.bio.position !== "QB"), street: [person("fa-qb", "QB", 60, 6)], left: 0 });
    const signed = emergencySignings(base, at, noQb, { seed: "s", rules: RULES, cap, playing: new Set([String(T)]), weeklyPay: true });
    expect(signed.people.contracts!.find((c) => String(c.player) === "fa-qb")!.years[0]!.capHit).toBe(partPay(6, 5));
    expect(signed.people.deadMoney).toEqual([]);
    const ps = person("ps-qb", "QB", 62, 1, T);
    const squad = signSquad(ps, T, SEASON, CUTDOWN, cap).contract;
    const withSquad: LeaguePeople = {
      ...base, players: [...base.players, ps], contracts: [...base.contracts!, squad],
      teams: base.teams.map((t) => (t.id === T ? { ...t, practiceSquad: [ps.bio.id] } : t)),
    };
    const call = (weeklyPay: boolean) => emergencySignings(withSquad, at, noQb, { seed: "s", rules: RULES, cap, playing: new Set([String(T)]), weeklyPay });
    const up = call(true);
    expect(up.events.map((e) => String((e.payload as { player: unknown }).player))).toEqual(["ps-qb"]);
    expect(up.people.deadMoney!.map((d) => [d.season, d.amount])).toEqual([[SEASON, Math.round(squad.years[0]!.baseSalary * 5 / 18)]]);
    expect(up.people.contracts!.filter((c) => String(c.player) === "ps-qb" && !c.ended)[0]!.years[0]!.capHit).toBe(partPay(1, 5));
    // Off: whole pay and no charge, as before.
    expect(call(false).people.deadMoney).toEqual([]);
    expect(call(false).people.contracts!.filter((c) => String(c.player) === "ps-qb" && !c.ended)[0]!.years[0]!.capHit).toBe(minimumSalary(SEASON, 1, cap));
  });
});

// ─── The league year ─────────────────────────────────────────────────────────────────────────────

describe("the league year with the season's room", () => {
  it("the in-season fund keeps its 2026 share of the cap", () => {
    const now = teamCapPlan(T, undefined).cushion;
    expect(now).toBeGreaterThanOrEqual(5e6);
    expect(teamCapPlan(T, undefined, BASE_CAP)).toEqual(teamCapPlan(T, undefined));
    expect(teamCapPlan(T, undefined, 2 * BASE_CAP).cushion).toBe(2 * now);
    expect({ ...teamCapPlan(T, undefined, 2 * BASE_CAP), cushion: 0 }).toEqual({ ...teamCapPlan(T, undefined), cushion: 0 });
  });

  const forecast = capForecast("in-season");
  const ctxAt = (day: CalendarStamp) => ({ day, season: day.season, seed: "in-season", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
  const step = (id: string, extra: Partial<LeagueYearConfig> = {}) => leagueYearSteps({ rate, cap: forecast, scouting: () => 100, ...extra }).find((s) => s.id === id)!;

  it("what a team ends the season over by comes off its next cap; without the switch it is forgiven", () => {
    const day: CalendarStamp = { season: SEASON, phase: "OFF_RESET_FA", week: 1, day: 1 };
    const base = short({ left: 0 });
    const over = { ...base, capCarryover: [{ team: T, season: SEASON, amount: teamCapTotal(T, SEASON, base.contracts!, []).total - 7e6 - forecast(SEASON) }] };
    const carried = (extra: Partial<LeagueYearConfig>) =>
      step("new-league-year", extra).run(over, ctxAt(day))!.people.capCarryover!.find((c) => c.team === T && c.season === SEASON + 1)!.amount;
    expect(carried({})).toBe(0);
    expect(carried({ seasonRoom: false })).toBe(0);
    expect(carried({ seasonRoom: true })).toBe(-7e6);
  });

  it("the day after cut-down day a team restructures toward its fund, once its 53 is set", () => {
    const day: CalendarStamp = { ...CUTDOWN, day: CUTDOWN.day + 1 };
    const base = short({ left: 0, star: [54e6, 54e6] });
    const flush = { ...base, capCarryover: [{ team: T, season: SEASON, amount: teamCapTotal(T, SEASON, base.contracts!, []).total + 1e6 - forecast(SEASON) }] };
    const left = (extra: Partial<LeagueYearConfig>) => {
      const r = step("season-compliance", extra).run(flush, ctxAt(day));
      const people = r?.people ?? flush;
      return { room: adjustedCap(T, SEASON, people, forecast) - teamCapTotal(T, SEASON, people.contracts!, people.deadMoney!).total, events: kinds(r?.events ?? []) };
    };
    const fund = teamCapPlan(T, undefined, forecast(SEASON)).cushion;
    expect(left({}).room).toBe(1e6);
    const on = left({ seasonRoom: true });
    expect(on.events).toContain(`CONTRACT_RESTRUCTURED:${String(T)}-QB0`);
    expect(on.events.filter((e) => e.startsWith("PLAYER_RELEASED"))).toEqual([]);
    expect(on.room).toBeGreaterThanOrEqual(fund);
    expect(on.room).toBeLessThan(fund + 2000);
  });
});

describe("cut-down day with the season's room", () => {
  // The other team lets a good young receiver go, on $7M a year; one with nine seasons waits on the street for his minimum.
  const start = (left: number): LeaguePeople => {
    const people = short({ left, street: [person("street-WR", "WR", 90, 9)] });
    const waived = person("waived-WR", "WR", 88, 2, t1.id);
    const better = new Set(people.teams[1]!.roster.map(String).filter((id) => id.includes("-WR")));
    return {
      ...people,
      players: [...people.players.map((p) => (better.has(String(p.bio.id)) ? { ...p, attributes: { ...p.attributes, values: { ovr: 99 } } } : p)), waived],
      teams: [people.teams[0]!, { ...people.teams[1]!, roster: [...people.teams[1]!.roster, waived.bio.id] }],
      contracts: [...people.contracts!, { ...dealFrom(SIGNED, [year(SEASON, 7e6)], "waived-WR"), team: t1.id }],
    };
  };
  const day = (left: number, extra: Partial<Parameters<typeof runCutdown>[1]> = { seasonRoom: true }) => {
    const r = runCutdown(start(left), { season: SEASON, rules: RULES, rate, at: CUTDOWN, cap, ...extra });
    return { events: kinds(r.events).filter((e) => /WAIVER_CLAIMED|CONTRACT_SIGNED:street/.test(e)), room: room(r.people) };
  };

  it("a team claims a man, or signs one off the street, only within the room it has with every deal counted", () => {
    expect(day(20e6).events).toEqual(["WAIVER_CLAIMED:waived-WR"]);
    expect(day(20e6, { seasonRoom: true, streetMarket: true }).events).toEqual(["WAIVER_CLAIMED:waived-WR", "CONTRACT_SIGNED:street-WR"]);
    expect(day(20e6)).toEqual(day(20e6, {}));
    // No room: neither, where without the switch it takes both and ends the day over.
    const none = day(0, { seasonRoom: true, streetMarket: true });
    expect(none.events).toEqual([]);
    expect(none.room).toBeGreaterThanOrEqual(0);
    const off = day(0, { streetMarket: true });
    expect(off.events).toEqual(["WAIVER_CLAIMED:waived-WR", "CONTRACT_SIGNED:street-WR"]);
    expect(off.room).toBeLessThan(-5e6);
    // $200,000 pays for the veteran, not for the claim.
    expect(day(2e5, { seasonRoom: true, streetMarket: true }).events).toEqual(["CONTRACT_SIGNED:street-WR"]);
  });
});

describe("the day after cut-down day, for a team over its cap with nothing to rework (the season's room)", () => {
  const day: CalendarStamp = { ...CUTDOWN, day: CUTDOWN.day + 1 };
  const forecast = flatCap(DEFAULT_LEAGUE_RULES);
  const comply = (people: LeaguePeople, extra: Partial<LeagueYearConfig> = { seasonRoom: true }) => {
    const r = leagueYearSteps({ rate, cap: forecast, scouting: () => 100, ...extra }).find((s) => s.id === "season-compliance")!
      .run(people, { day, season: SEASON, seed: "in-season", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] });
    return { people: r?.people ?? people, events: r?.events ?? [] };
  };
  const left = (people: LeaguePeople) => adjustedCap(T, SEASON, people, forecast) - teamCapTotal(T, SEASON, people.contracts!, people.deadMoney!).total;
  const rookies = () => (Object.keys(WANTED) as Position[]).flatMap((pos) => Array.from({ length: 6 }, (_, i) => person(`rookie-${pos}-${i}`, pos, 50 + i, 0)));
  const veterans = () => (Object.keys(WANTED) as Position[]).map((pos) => person(`veteran-${pos}`, pos, 60, 9));
  /** Every man on the 53 is a veteran on his minimum, and the street has rookies and better veterans. */
  const start = (over: number) => short({ left: -over, street: [...rookies(), ...veterans()] });

  it("it goes young: veterans on the minimum make way for rookies on theirs, and its 53 stays full", () => {
    const step = minimumSalary(SEASON, 5, forecast) - minimumSalary(SEASON, 0, forecast);
    const on = comply(start(3 * step));
    const signed = kinds(on.events).filter((e) => e.startsWith("CONTRACT_SIGNED"));
    expect(signed).toHaveLength(3);
    expect(signed.every((e) => e.startsWith("CONTRACT_SIGNED:rookie-"))).toBe(true);
    expect(kinds(on.events).filter((e) => e.startsWith("PLAYER_RELEASED"))).toHaveLength(3);
    expect(rosterOf(on.people)).toHaveLength(53);
    expect(left(on.people)).toBe(0);
    // On one list each: the men it let go are free, the men it signed are not.
    const free = new Set(on.people.freeAgents.map(String));
    expect(rosterOf(on.people).filter((id) => free.has(id))).toEqual([]);
    expect(free.size).toBe(on.people.freeAgents.length);
    // Without the switch nobody saves it anything, and it stays over.
    const off = comply(start(3 * step), {});
    expect(off.events).toEqual([]);
    expect(left(off.people)).toBe(-3 * step);
  });

  it("with more owed than a whole bench saves, it keeps the men a club must dress, at the least pay", () => {
    const on = comply(start(80e6));
    expect(rosterOf(on.people)).toHaveLength(LEAST_DRESSED);
    expect(left(on.people)).toBeLessThan(-50e6);
    const signed = kinds(on.events).filter((e) => e.startsWith("CONTRACT_SIGNED"));
    expect(signed.length).toBeGreaterThan(0);
    expect(signed.every((e) => e.startsWith("CONTRACT_SIGNED:rookie-"))).toBe(true);
  });
});

describe("the coach's GM on the same rules (ADR-103's read and briefings)", () => {
  const men = [person("newer", "WR", 60, 2, T), person("vested", "WR", 60, 8, T)];
  const base = {
    team: T, at: week(9), contracts: [dealFrom(SIGNED, [year(SEASON, 9e6), year(SEASON + 1, 9e6)], "newer"), dealFrom(SIGNED, [year(SEASON, 9e6), year(SEASON + 1, 9e6)], "vested")],
    dead: [], players: new Map(men.map((p) => [String(p.bio.id), p])), cap, rules: RULES,
  };
  const saved = (player: string, weeklyPay?: boolean) => {
    const r = gmRead({ ...base, ...(weeklyPay ? { weeklyPay } : {}) }, { kind: "CUT", player: playerId(player) });
    return r.after[0]!.room - r.before[0]!.room;
  };

  it("a cut in the season saves the checks a newer man has not earned, and nothing for a vested veteran", () => {
    expect([saved("newer", true), saved("vested", true)]).toEqual([4.5e6, 0]);
    expect([saved("newer"), saved("vested")]).toEqual([0, 0]);
  });

  it("a restructure in the season moves only the pay still to come", () => {
    const most = Math.floor((9e6 - minimumSalary(SEASON, 8, cap)) / 2);
    const move = (amount: number, weeklyPay?: boolean) => gmRead({ ...base, ...(weeklyPay ? { weeklyPay } : {}) }, { kind: "RESTRUCTURE", player: playerId("vested"), amount });
    expect(move(most, true).legal).toBe(true);
    expect(move(most + 1, true)).toMatchObject({ legal: false, refused: "BELOW_MINIMUM", most });
    expect(move(most + 1).legal).toBe(true);
    expect(move(1, true).before[0]!.fixable).toBeLessThan(move(1).before[0]!.fixable);
  });

  it("a team over its cap in February is briefed on what comes off its next one, and on its fund at that cap", () => {
    const people = short({ left: -7e6 });
    const feb: CalendarStamp = { season: SEASON, phase: "OFF_EVAL", week: 4, day: 1 };
    const grown = capForecast("in-season");
    expect(briefingInput(T, people, feb, RULES, cap, { seasonRoom: true }).carryover).toBe(-7e6);
    expect(briefingInput(T, people, feb, RULES, cap).carryover).toBe(0);
    expect(briefingInput(T, people, feb, RULES, grown, { seasonRoom: true }).cushion).toBe(teamCapPlan(T, undefined, grown(SEASON + 1)).cushion);
    expect(briefingInput(T, people, feb, RULES, grown).cushion).toBe(teamCapPlan(T, undefined).cushion);
    expect(briefingInput(T, people, feb, RULES, cap, { weeklyPay: true }).weeklyPay).toBe(true);
    expect(briefingInput(T, people, feb, RULES, cap)).not.toHaveProperty("weeklyPay");
  });
});

// ─── A whole season ──────────────────────────────────────────────────────────────────────────────

describe("a season's walk under weekly pay and the season's room", () => {
  // The players' test league on deals paid by rating, each team a dollar amount from its cap when the season starts,
  // with injuries, injured reserve and the street market.
  const leagueCap = flatCap(DEFAULT_LEAGUE_RULES);
  const start = (): LeaguePeople => {
    const base = startingPeople();
    const signedAt: CalendarStamp = { season: WORLD_SEASON - 1, phase: "OFF_RESET_FA", week: 2, day: 1 };
    const contracts = base.teams.flatMap((t) => t.roster.map((id) => {
      const p = base.players.find((x) => x.bio.id === id)!;
      const cs = p.bio.creditedSeasons ?? 0;
      return veteranContract({
        player: id, team: t.id, season: WORLD_SEASON, signedAt, apy: Math.max(minimumSalary(WORLD_SEASON, cs, leagueCap), 30_000 * Math.max(0, worldRate(p) - 45) ** 2),
        years: 3, bonusShare: 0.2, guaranteedYears: 1, minimum: (k) => minimumSalary(WORLD_SEASON + k, cs + k, leagueCap),
      });
    }));
    // Enough men on the street for a season of hurt starters: the test league's own runs dry by the opener, and 12 a
    // position on the last day.
    const street = POSITIONS.flatMap((pos) => Array.from({ length: 16 }, (_, i) => player(`street-${pos}-${i}`, pos, 45 + i % 12, 23 + i % 12)));
    return {
      ...base, players: [...base.players, ...street], freeAgents: [...base.freeAgents, ...street.map((p) => p.bio.id)], contracts, deadMoney: [],
      // Each team starts with $2M of room, less than the season's signings cost.
      capCarryover: base.teams.map((t) => ({ team: t.id, season: WORLD_SEASON, amount: teamCapTotal(t.id, WORLD_SEASON, contracts, []).total + 2e6 - leagueCap(WORLD_SEASON) })),
    };
  };
  const wantQb = (t: Team, available: ReadonlySet<string>, byId: ReadonlyMap<string, PlayerState>): Position | undefined =>
    t.roster.some((id) => available.has(String(id)) && byId.get(String(id))!.bio.position === "QB") ? undefined : "QB";
  const lastDay: CalendarStamp = { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 18, day: 7 };
  const walk = (extra: Partial<LeagueYearConfig> = {}, stopAfter: CalendarStamp = lastDay, daySteps: DayStep[] = []) => runSeason({
    league: world, season: WORLD_SEASON, seed: world.seed, resolve, people: start(), daySteps, stopAfter, through: "YEAR",
    players: { injuries: true, unfilled: wantQb }, draft: { rate: worldRate, makeClass, injuredReserve: true, streetMarket: true },
    leagueYear: { rate: worldRate, cap: leagueCap, ...extra },
  });
  const teamsOver = (people: LeaguePeople) => people.teams.filter((t) =>
    teamCapTotal(t.id, WORLD_SEASON, people.contracts!, people.deadMoney!).total > adjustedCap(t.id, WORLD_SEASON, people, leagueCap)).length;

  it("switched off, or set to false, is today's season, event for event", () => {
    const at: CalendarStamp = { season: WORLD_SEASON, phase: "REGULAR_SEASON", week: 6, day: 7 };
    const off = walk({ weeklyPay: false, seasonRoom: false }, at);
    const none = walk({}, at);
    expect(JSON.stringify(off)).toBe(JSON.stringify(none));
  });

  it("no team ends a week over its cap, where many do without it, and the same seed plays the same season", () => {
    const over: string[] = [];
    // A day step reads each day before that day's weekly moves: every regular-season Monday, last week's book.
    const watch: DayStep = {
      id: "watch-the-cap",
      run: (people, ctx) => {
        if (ctx.day.phase !== "REGULAR_SEASON" || ctx.day.day !== 1) return undefined;
        const n = teamsOver(people);
        if (n > 0) over.push(`${stampToString(ctx.day)}: ${n}`);
        return undefined;
      },
    };
    const on = walk({ weeklyPay: true, seasonRoom: true }, lastDay, [watch]);
    expect(over).toEqual([]);
    expect(teamsOver(on.people!)).toBe(0);
    const off = walk();
    expect(teamsOver(off.people!)).toBeGreaterThan(16);
    // It still signs as many men through the season, and, with men left on the street, every 53 is full.
    expect(on.people!.freeAgents.length).toBeGreaterThan(20);
    const signed = (r: typeof on) => r.events.filter((e) => e.event.type === "CONTRACT_SIGNED" && compareStamps(e.at, { ...lastDay, week: 1, day: 1 }) > 0).length;
    expect(signed(on)).toBeGreaterThan(0.9 * signed(off));
    expect(on.people!.teams.filter((t) => t.roster.length < 53)).toEqual([]);
    const again = walk({ weeklyPay: true, seasonRoom: true }, { ...lastDay, week: 6 });
    expect(JSON.stringify(again.events)).toBe(JSON.stringify(on.events.slice(0, again.events.length)));
  });

  it("the season's room needs the season's own moves", () => {
    expect(() => runSeason({
      league: world, season: WORLD_SEASON, seed: world.seed, resolve, people: start(), players: { injuries: true, unfilled: wantQb },
      draft: { rate: worldRate, makeClass }, leagueYear: { rate: worldRate, cap: leagueCap, seasonRoom: true }, through: "YEAR",
    })).toThrow(/seasonRoom.*needs injured reserve/);
  });
});
