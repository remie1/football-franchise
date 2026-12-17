import { describe, it, expect } from "vitest";
import {
  DEFAULT_LEAGUE_RULES, playerId, teamId,
  type CalendarStamp, type ContractYear, type DeadMoneyCharge, type PlayerContract, type PlayerId, type PlayerState, type Position, type SeasonState, type Team,
} from "@ff/contracts";
import {
  buildLeague, capForecast, expireContract, leagueYearSteps, liveIn, minimumSalary, release, releasePlayer, releaseRest, veteranContract,
  type LeaguePeople,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-085 K3, found by the aging thread's book check (2026-12-17): a release ended one of a man's deals
// and left the rest open. The book keeps a camp extension as a deal of its own beside his old one (cut
// back to its years already played, open until it runs out at the new league year), so a man cut after
// his extension still held the old deal, which then ran out at the new league year months after he was
// gone (a CONTRACT_EXPIRED for a released man); a man with a futures deal beside the deal he came with
// kept the futures deal live on the team's cap after his cut; and the draft's release looked up his
// first open deal with any team. A real team releases a man from his contract, all of it.
const T = teamId("T1");
const T2 = teamId("T2");
const p = (n: number) => `P${n}` as PlayerId;
const stamp = (season: number, phase: CalendarStamp["phase"], week = 1, day = 1): CalendarStamp => ({ season, phase, week, day });
const yr = (season: number, base: number, prorated: number, extra: Partial<ContractYear> = {}): ContractYear => ({
  season, baseSalary: base, signingBonusProration: prorated, guarantees: { fullyGuaranteed: false }, capHit: 0, ...extra,
});
const cutdown2027 = stamp(2027, "PRESEASON", 3, 2);
const reSignDay2026 = stamp(2026, "OFF_EVAL", 1, 7);
const newYear2028 = stamp(2027, "OFF_RESET_FA");
const total = (charges: readonly DeadMoneyCharge[]) => charges.reduce((s, c) => s + c.amount, 0);

/** His old deal after a camp extension at the 2027 camp: cut back to 2026, the year already played. */
const oldDeal = (player = p(1), team = T): PlayerContract => ({
  player, team, signedAt: stamp(2025, "OFF_RESET_FA"), kind: "VETERAN", signingBonus: 2e6, years: [yr(2026, 2e6, 1e6)],
});
/** The extension signed at the 2027 camp: it takes over this season. */
const extension = (player = p(1), team = T): PlayerContract => ({
  player, team, signedAt: stamp(2027, "TRAINING_CAMP"), kind: "EXTENSION", signingBonus: 3e6,
  years: [yr(2027, 3e6, 1.5e6, { guaranteedSalary: 3e6 }), yr(2028, 4e6, 1.5e6)],
});

describe("release(): a cut ends every deal he holds with the team", () => {
  it("a man cut after a camp extension: both deals end, one PLAYER_RELEASED, the old deal costs nothing", () => {
    for (const order of [[oldDeal(), extension()], [extension(), oldDeal()]]) {
      const book = order.map((c) => ({ ...c }));
      const dead: DeadMoneyCharge[] = [];
      const events = release(book, dead, p(1), T, cutdown2027);
      // Cut-down day falls after June 1: the deals end as post-June-1 releases.
      expect(book.map((c) => c.ended)).toEqual([{ at: cutdown2027, reason: "RELEASED", postJune1: true }, { at: cutdown2027, reason: "RELEASED", postJune1: true }]);
      expect(events).toEqual([{ type: "PLAYER_RELEASED", payload: { player: p(1), team: T, postJune1: true } }]);
      // Only the extension's money: its guaranteed 2027 salary and this year's proration now, next year's then.
      expect(dead).toEqual(releasePlayer(extension(), cutdown2027).charges);
      expect(total(dead)).toBe(3e6 + 1.5e6 + 1.5e6);
      // The new league year finds nothing of his to run out: no CONTRACT_EXPIRED for a man cut months before.
      for (const c of book) expect(expireContract(c, 2028, newYear2028)).toBeNull();
    }
  });

  it("on re-signing day (counting in the coming league year) the deal whose last year was just played ends too, its void year landing as it would have", () => {
    // Before: his deal runs out in 2026 with a 2027 void year; an extension signed in 2026 starts in 2027.
    const current: PlayerContract = {
      player: p(1), team: T, signedAt: stamp(2024, "OFF_RESET_FA"), kind: "VETERAN", signingBonus: 3e6,
      years: [yr(2025, 2e6, 1e6), yr(2026, 2e6, 1e6), yr(2027, 0, 1e6, { voidYear: true })],
    };
    const ext: PlayerContract = {
      player: p(1), team: T, signedAt: stamp(2026, "TRAINING_CAMP"), kind: "EXTENSION", signingBonus: 4e6,
      years: [yr(2027, 5e6, 2e6, { rosterBonus: 1e6 }), yr(2028, 5e6, 2e6)],
    };
    const book = [current, ext].map((c) => ({ ...c }));
    const dead: DeadMoneyCharge[] = [];
    release(book, dead, p(1), T, reSignDay2026);
    expect(book.every((c) => c.ended?.reason === "RELEASED")).toBe(true);
    // The void year's $1M is what the new league year would have voided, in the same league year (2027)
    // (his deal is the one found, its void year being in 2027); the extension's $4M of proration
    // accelerates with it; its roster bonus is not yet earned.
    expect(expireContract(current, 2027, stamp(2026, "OFF_RESET_FA"))!.charges.map((c) => [c.season, c.amount])).toEqual([[2027, 1e6]]);
    expect(dead.map((c) => [c.season, c.amount])).toEqual([[2027, 1e6], [2027, 4e6]]);
    for (const c of book) expect(expireContract(c, 2027, stamp(2026, "OFF_RESET_FA"))).toBeNull();
  });

  it("a futures deal beside the deal he came with for the same season ends with it: nothing of his stays on the cap", () => {
    const came: PlayerContract = {
      player: p(1), team: T, signedAt: stamp(2025, "OFF_RESET_FA"), kind: "VETERAN", years: [yr(2026, 9e5, 0), yr(2027, 1e6, 0)],
    };
    const future: PlayerContract = {
      player: p(1), team: T, signedAt: stamp(2026, "OFF_EVAL"), kind: "MINIMUM", years: [yr(2027, 1e6, 0)],
    };
    const book = [came, future].map((c) => ({ ...c }));
    const dead: DeadMoneyCharge[] = [];
    release(book, dead, p(1), T, cutdown2027);
    expect(book.every((c) => c.ended?.reason === "RELEASED")).toBe(true);
    expect(book.some((c) => liveIn(c, 2027))).toBe(false);
    expect(dead).toEqual([]);
  });

  it("ends the team's own deal, never another team's, and books nothing to the other team", () => {
    const elsewhere: PlayerContract = { ...extension(p(1), T2), signedAt: stamp(2026, "OFF_RESET_FA") };
    const mine = extension();
    const book = [elsewhere, mine].map((c) => ({ ...c }));
    const dead: DeadMoneyCharge[] = [];
    release(book, dead, p(1), T, cutdown2027);
    expect(book[0]!.ended).toBeUndefined();
    expect(book[1]!.ended?.reason).toBe("RELEASED");
    expect(dead.length).toBeGreaterThan(0);
    expect(dead.every((c) => c.team === T)).toBe(true);
    // A man with no deal with the team on the book costs it nothing (the other team's deal is not touched).
    const none: DeadMoneyCharge[] = [];
    const only = [{ ...elsewhere }];
    expect(release(only, none, p(1), T, cutdown2027)).toEqual([{ type: "PLAYER_RELEASED", payload: { player: p(1), team: T, postJune1: true } }]);
    expect(only[0]!.ended).toBeUndefined();
    expect(none).toEqual([]);
  });
});

describe("releaseRest(): the rest of a release", () => {
  it("ends only the same man's open deals with the same team, as plain releases, and returns their charges", () => {
    const later: PlayerContract = {
      player: p(1), team: T, signedAt: stamp(2027, "REGULAR_SEASON", 4), kind: "EXTENSION", signingBonus: 6e6,
      years: [yr(2029, 9e6, 3e6), yr(2030, 9e6, 3e6)],
    };
    const gone: PlayerContract = { ...oldDeal(), signedAt: stamp(2023, "OFF_RESET_FA"), ended: { at: stamp(2025, "OFF_RESET_FA"), reason: "EXPIRED" } };
    const book: PlayerContract[] = [extension(), oldDeal(), later, oldDeal(p(2)), oldDeal(p(1), T2), gone];
    const r = releasePlayer(book[0]!, cutdown2027);
    book[0] = r.contract;
    const rest = releaseRest(book, 0, cutdown2027);
    expect(book.map((c) => c.ended?.reason)).toEqual(["RELEASED", "RELEASED", "RELEASED", undefined, undefined, "EXPIRED"]);
    expect(book[5]!.ended?.at).toEqual(stamp(2025, "OFF_RESET_FA"));
    // The later extension's proration, all of it in 2028 (a cut after June 1 sends it to next year); the old deal costs nothing.
    expect(rest).toEqual(releasePlayer(later, cutdown2027).charges);
    expect(rest.map((c) => [c.season, c.amount])).toEqual([[2028, 6e6]]);
  });
});

describe("a cap casualty on re-signing day ends the old deal a camp extension took over", () => {
  // A roster of the 53's shape on three-year minimum deals from 2025, and an older receiver extended at
  // the 2026 camp: his old deal cut back to 2025, his extension paid far more than his play is worth.
  const rate: Rate = (q) => q.attributes.values["ovr"] ?? 50;
  const cap = capForecast("cap-seed");
  const team0 = buildLeague("world-1").teams[0]!;
  const man = (id: string, position: Position, ovr: number, age: number, cs: number): PlayerState => ({
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team0.id,
  });
  const men: PlayerState[] = [];
  for (const pos of Object.keys(WANTED) as Position[]) for (let i = 0; i < WANTED[pos]; i++) men.push(man(`${pos}-${i}`, pos, 66 - 2 * i, 27, 5));
  const vet = man("ext-vet", "WR", 50, 33, 11);
  const deals = men.map((q) => veteranContract({
    player: q.bio.id, team: team0.id, season: 2025, signedAt: stamp(2024, "OFF_RESET_FA", 2), apy: minimumSalary(2025, 5, cap), years: 3,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(2025 + i, 5 + i, cap),
  }));
  const old: PlayerContract = {
    ...veteranContract({
      player: vet.bio.id, team: team0.id, season: 2025, signedAt: stamp(2024, "OFF_RESET_FA", 2), apy: 4e6, years: 2,
      bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(2025 + i, 11 + i, cap),
    }),
  };
  const shortened: PlayerContract = { ...old, years: old.years.filter((y) => y.season < 2026) };
  const ext = veteranContract({
    player: vet.bio.id, team: team0.id, season: 2026, signedAt: stamp(2026, "TRAINING_CAMP"), apy: 15e6, years: 3,
    bonusShare: 0, guaranteedYears: 0, minimum: (i) => minimumSalary(2026 + i, 11 + i, cap), kind: "EXTENSION",
  });
  const team: Team = { ...team0, roster: [...men, vet].map((q) => q.bio.id), depthChart: {} };
  const people: LeaguePeople = { teams: [team], players: [...men, vet], picks: [], classes: [], freeAgents: [], contracts: [...deals, shortened, ext], deadMoney: [] };
  const ctx = { day: reSignDay2026, season: 2026, seed: "release", rules: DEFAULT_LEAGUE_RULES, state: { standings: [] } as unknown as SeasonState, games: [] };
  const after = leagueYearSteps({ rate, cap, scouting: () => 100 }).find((s) => s.id === "re-sign")!.run(people, ctx)!;
  const his = after.people.contracts!.filter((c) => String(c.player) === "ext-vet");

  it("cuts him, and both his deals end that day: nothing of his is left to run out at the new league year", () => {
    expect(after.events.some((e) => e.type === "PLAYER_RELEASED" && String(e.payload.player) === "ext-vet")).toBe(true);
    expect(his).toHaveLength(2);
    expect(his.map((c) => c.ended)).toEqual([{ at: reSignDay2026, reason: "RELEASED" }, { at: reSignDay2026, reason: "RELEASED" }]);
    for (const c of his) expect(expireContract(c, 2027, stamp(2026, "OFF_RESET_FA"))).toBeNull();
    expect(after.people.freeAgents.map(String)).toContain("ext-vet");
  });

  it("books the same dead money as a release of the extension alone (the old deal's years are all played)", () => {
    const mine = after.people.deadMoney!.filter((d) => String(d.player) === "ext-vet");
    expect(mine).toEqual(releasePlayer(ext, reSignDay2026).charges);
  });
});
