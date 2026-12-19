import { describe, it, expect } from "vitest";
import {
  playerId,
  type CalendarStamp, type ContractYear, type DeadMoneyCharge, type PlayerContract, type PlayerState, type Team, type TeamId,
} from "@ff/contracts";
import { GM_READ, buildLeague, gmRead, minimumSalary, type GmReadInput, type MoneyMove } from "../src/index.js";

// ADR-103: the GM's read of a money move the coach is about to confirm. A flat $300M cap keeps the sums
// plain; the rookie minimum is $930,000 in 2027 and $975,000 in 2028, a five-season man's $1,260,000 in 2027.

const CAP = 300_000_000;
const cap = () => CAP;
const M = 1_000_000;
/** The new league year (2027), the offseason's top-51 count, before June 1. */
const MARCH: CalendarStamp = { season: 2026, phase: "OFF_RESET_FA", week: 2, day: 1 };
/** Training camp: still the top-51 count, after June 1. */
const CAMP: CalendarStamp = { season: 2027, phase: "TRAINING_CAMP", week: 1, day: 1 };
/** The regular season: every deal counts. */
const SEASON: CalendarStamp = { season: 2027, phase: "REGULAR_SEASON", week: 5, day: 1 };
const [t0, t1] = buildLeague("world-1").teams as [Team, Team];

function man(id: string, seasons = 5, team: TeamId = t0.id): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position: "MLB", age: 27, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: seasons },
    attributes: { kind: "true", values: { ovr: 70 }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    teamId: team,
  };
}
const yr = (season: number, base: number, proration = 0, opts: { guaranteed?: boolean; voidYear?: boolean } = {}): ContractYear => ({
  season, baseSalary: base, signingBonusProration: proration, guarantees: { fullyGuaranteed: !!opts.guaranteed },
  capHit: base + proration, ...(opts.voidYear ? { voidYear: true } : {}),
});
function deal(p: PlayerState, years: ContractYear[], team: TeamId = t0.id): PlayerContract {
  const bonus = years.reduce((s, y) => s + y.signingBonusProration, 0);
  return { player: p.bio.id, team, signedAt: MARCH, kind: "VETERAN", ...(bonus ? { signingBonus: bonus } : {}), years };
}
/** `base` a season, no bonus, from 2027 through `last`. */
const plain = (p: PlayerState, base: number, last = 2030, team: TeamId = t0.id) =>
  deal(p, Array.from({ length: last - 2026 }, (_, k) => yr(2027 + k, base)), team);

interface Side { players: PlayerState[]; contracts: PlayerContract[] }
/** `n` men on plain deals. */
function squad(n: number, base: number, last = 2030, prefix = "m"): Side {
  const players = Array.from({ length: n }, (_, i) => man(`${prefix}-${i}`));
  return { players, contracts: players.map((p) => plain(p, base, last)) };
}
function input(side: Side, at: CalendarStamp, more: Partial<GmReadInput> = {}, dead: DeadMoneyCharge[] = []): GmReadInput {
  return {
    team: t0.id, at, contracts: side.contracts, dead, cap,
    players: new Map(side.players.map((p) => [String(p.bio.id), p])), ...more,
  };
}
const withMan = (side: Side, p: PlayerState, c?: PlayerContract): Side =>
  ({ players: [...side.players, p], contracts: c ? [...side.contracts, c] : side.contracts });
const sign = (contract: PlayerContract): MoneyMove => ({ kind: "SIGN", contract });
/** The read of signing `contract`, its man added to the read's players. */
function signing(side: Side, contract: PlayerContract, at: CalendarStamp, more: Partial<GmReadInput> = {}) {
  const p = man(String(contract.player), seasonsOf.get(String(contract.player)) ?? 5, contract.team);
  return gmRead(input(withMan(side, p), at, more), sign(contract));
}
/** Men signed with other than five seasons in the league. */
const seasonsOf = new Map<string, number>([["rookie", 0]]);

describe("the books the GM reads (ADR-103)", () => {
  it("count the top 51 in March, a rookie's minimum for each place short of 51, the draft class kept", () => {
    const read = signing(squad(45, 5 * M), plain(man("x"), minimumSalary(2027, 5), 2027), MARCH, { draftClass: () => 10 * M });
    const [now, next] = read.before;
    expect(now).toMatchObject({ season: 2027, cap: CAP, pay: 225 * M, dead: 0, men: 45, fill: 6 * 930_000, draftClass: 10 * M, room: 75 * M });
    expect(now!.effective).toBe(75 * M - 6 * 930_000 - 10 * M);
    expect(next).toMatchObject({ season: 2028, men: 45, fill: 6 * 975_000 });
    // Five restructures of $5M bases, four seasons left: $3.74M each above the $1.26M minimum, $935,000 kept now.
    expect(now!.fixable).toBe(5 * 935_000 * 3);
    expect(read.before.map((b) => b.season)).toEqual([2027, 2028, 2029, 2030]);
  });

  it("carry this league year's carryover on this season only", () => {
    const read = gmRead(input(squad(51, 5 * M), MARCH, { carryover: 4 * M }), { kind: "CUT", player: playerId("m-0") });
    expect(read.before[0]!.cap).toBe(CAP + 4 * M);
    expect(read.before[1]!.cap).toBe(CAP);
  });
});

describe("only what the real rules forbid is refused", () => {
  it("a deal that takes the team over this season's cap", () => {
    const read = signing(squad(51, 5 * M), plain(man("x"), 60 * M, 2027), MARCH);
    expect(read).toMatchObject({ legal: false, refused: "OVER_CAP", over: 10 * M, confirm: false });
  });

  it("not a move that leaves a team already over no worse, but one that takes it further over", () => {
    const over = squad(51, 6 * M);
    // A rookie at his $930,000 minimum falls outside the top 51.
    const cheap = signing(over, plain(man("rookie", 0), 930_000, 2027), MARCH);
    expect(cheap.before[0]!.room).toBe(-6 * M);
    expect(cheap.legal).toBe(true);
    expect(signing(over, plain(man("y"), 7 * M, 2027), MARCH)).toMatchObject({ legal: false, refused: "OVER_CAP", over: 7 * M });
  });

  it("a third post-June-1 designation in a league year, and only before June 1", () => {
    const gone = [man("d-1"), man("d-2")].map((p) => ({ ...plain(p, 3 * M), ended: { at: MARCH, reason: "RELEASED" as const, postJune1: true } }));
    const side = { players: squad(50, 5 * M).players, contracts: [...squad(50, 5 * M).contracts, ...gone] };
    const cut: MoneyMove = { kind: "CUT", player: playerId("m-0"), designatedPostJune1: true };
    const march = gmRead(input(side, MARCH), cut);
    expect(march).toMatchObject({ legal: false, refused: "DESIGNATIONS", warnings: [], confirm: false });
    expect(march.after).toEqual(march.before);
    expect(gmRead(input(side, MARCH), { kind: "CUT", player: playerId("m-0") }).legal).toBe(true);
    expect(gmRead(input(side, CAMP), cut).legal).toBe(true);
  });

  it("a restructure that would leave him under his minimum", () => {
    const side = withMan(squad(50, 5 * M), man("star"), plain(man("star"), 10 * M));
    const restructure = (amount: number): MoneyMove => ({ kind: "RESTRUCTURE", player: playerId("star"), amount });
    expect(gmRead(input(side, MARCH), restructure(9 * M))).toMatchObject({ legal: false, refused: "BELOW_MINIMUM", most: 10 * M - 1_260_000 });
    expect(gmRead(input(side, MARCH), restructure(10 * M - 1_260_000)).legal).toBe(true);
  });

  it("a new deal that pays a year under his minimum for the seasons he has now", () => {
    const side = squad(50, 5 * M);
    expect(signing(side, deal(man("x"), [yr(2027, 1 * M)]), MARCH)).toMatchObject({ legal: false, refused: "BELOW_MINIMUM", season: 2027 });
    // A five-season man's minimum is $1,305,000 in 2028.
    expect(signing(side, deal(man("x"), [yr(2027, 1_260_000), yr(2028, 1_300_000)]), MARCH)).toMatchObject({ refused: "BELOW_MINIMUM", season: 2028 });
    expect(signing(side, deal(man("x"), [yr(2027, 1_260_000), yr(2028, 1_305_000)]), MARCH).legal).toBe(true);
    // A practice squad deal is paid by its own weekly scale.
    expect(signing(side, { ...deal(man("x"), [yr(2027, 300_000)]), kind: "PRACTICE_SQUAD" }, MARCH).legal).toBe(true);
  });
});

describe("the room for a full roster, now and ahead (the owner's 1a)", () => {
  // $1.5M a season to 2029 (outside the top 51), then $80M in 2030.
  const balloon = deal(man("x"), [yr(2027, 1_500_000), yr(2028, 1_500_000), yr(2029, 1_500_000), yr(2030, 80 * M)]);
  it("a season ahead short even after the routine restructures asks for a second confirm", () => {
    // Every deal ends in 2030, so no restructure can spread anything that season.
    const read = signing(squad(51, 5 * M), balloon, MARCH);
    expect(read.legal).toBe(true);
    expect(read.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CONFIRM", season: 2030, amount: 30 * M, against: 0 }]);
    expect(read.confirm).toBe(true);
  });

  it("the GM's own cheap cuts count among the routine fixes", () => {
    const read = signing(squad(51, 5 * M), balloon, MARCH, { cheapCuts: (s) => (s === 2030 ? 35 * M : 0) });
    expect(read.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CAUTION", season: 2030, amount: 30 * M, against: 35 * M }]);
    expect(read.confirm).toBe(false);
  });

  it("a season ahead the routine restructures would cover is a caution", () => {
    const big = deal(man("x"), [yr(2027, 1_500_000), yr(2028, 60 * M), yr(2029, 1_500_000), yr(2030, 1_500_000)]);
    const read = signing(squad(51, 5 * M), big, MARCH);
    // 2028: his $60M base ($58.695M above his $1.305M minimum, over three seasons) and four $5M bases.
    const fixable = Math.floor(58_695_000 / 3) * 2 + 4 * Math.floor(3_695_000 / 3) * 2;
    expect(read.warnings).toEqual([{ kind: "FUTURE_CAP", level: "CAUTION", season: 2028, amount: 10 * M, against: fixable }]);
    expect(read.confirm).toBe(false);
  });

  it("this season's room to fill the roster gone, with nothing to restructure, asks for a second confirm", () => {
    const read = signing(squad(40, 6 * M, 2027), plain(man("x"), 55 * M, 2027), MARCH);
    expect(read.after[0]).toMatchObject({ room: 5 * M, men: 41, fill: 10 * 930_000 });
    expect(read.legal).toBe(true);
    expect(read.warnings).toEqual([{ kind: "ROOM_NOW", level: "CONFIRM", season: 2027, amount: 10 * 930_000 - 5 * M, against: 0 }]);
  });

  it("a move that takes no more than the least from a short season says nothing", () => {
    const read = signing(squad(40, 7_400_000, 2027), plain(man("x"), 1_260_000, 2027), MARCH);
    expect(read.before[0]!.effective).toBeLessThan(0);
    expect(read.before[0]!.effective - read.after[0]!.effective).toBeLessThanOrEqual(GM_READ.least);
    expect(read.warnings).toEqual([]);
  });

  it("only the draft class short is a caution", () => {
    // 50 men at $5.6M: $20M of room, $930,000 to fill the 51st place, picks to cost $12M.
    const read = signing(squad(50, 5_600_000, 2027), plain(man("x"), 10 * M, 2027), MARCH, { draftClass: (s) => (s === 2027 ? 12 * M : 0) });
    expect(read.after[0]).toMatchObject({ room: 10 * M, fill: 0, draftClass: 12 * M, effective: -2 * M });
    expect(read.warnings).toEqual([{ kind: "ROOM_NOW", level: "CAUTION", season: 2027, amount: 2 * M, against: 0 }]);
  });

  it("in the season, the roster's places count, and a signing that eats the injury cushion is a note", () => {
    const side = squad(53, 5_500_000, 2027);
    const read = signing(side, plain(man("x"), 4 * M, 2027), SEASON, { roster: 53 });
    expect(read.before[0]).toMatchObject({ room: 8_500_000, fill: 0, effective: 8_500_000 });
    expect(read.warnings).toEqual([{ kind: "CUSHION", level: "NOTE", season: 2027, amount: 500_000, against: GM_READ.cushion }]);
  });

  it("in the season, a cut opens a place to fill", () => {
    const read = gmRead(input(squad(53, 5_500_000, 2027), SEASON, { roster: 53 }), { kind: "CUT", player: playerId("m-0") });
    expect(read.before[0]!.fill).toBe(0);
    // His whole season's cap number is dead money in the season, and his place costs a rookie's minimum.
    expect(read.after[0]).toMatchObject({ dead: 5_500_000, room: 8_500_000, fill: 930_000 });
    expect(read.warnings).toEqual([]);
  });
});

describe("habit B: a cut that costs more than it saves asks for a second confirm", () => {
  // 50 men at $5M and a four-season deal of $2M base and $6M of signing bonus a season.
  const target = man("t");
  const side = withMan(squad(50, 5 * M), target, deal(target, [2027, 2028, 2029, 2030].map((s) => yr(s, 2 * M, 6 * M))));
  const cut = (designatedPostJune1 = false): MoneyMove => ({ kind: "CUT", player: playerId("t"), ...(designatedPostJune1 ? { designatedPostJune1 } : {}) });

  it("a camp cut that saves $2M now and puts $18M on next season", () => {
    const read = gmRead(input(side, CAMP), cut());
    // He leaves $8M, $6M of it stays as dead money, and his place costs the $930,000 rookie minimum.
    expect(read.warnings).toEqual([{ kind: "CUT_COSTS_MORE", level: "CONFIRM", season: 2028, amount: 18 * M, against: 2 * M - 930_000 }]);
    expect(read.after[1]!.dead).toBe(18 * M);
    expect(read.confirm).toBe(true);
  });

  it("a March cut whose dead money is more than his cap number costs room now", () => {
    const read = gmRead(input(side, MARCH), cut());
    expect(read.after[0]!.dead).toBe(24 * M);
    expect(read.warnings).toEqual([{ kind: "CUT_COSTS_MORE", level: "CONFIRM", season: 2027, amount: 0, against: 8 * M - 24 * M - 930_000 }]);
  });

  it("a March cut designated post-June-1 still counts in full until June 2", () => {
    const read = gmRead(input(side, MARCH), cut(true));
    expect(read.after[0]!.room).toBe(read.before[0]!.room);
    expect(read.warnings).toEqual([{ kind: "CUT_COSTS_MORE", level: "CONFIRM", season: 2028, amount: 18 * M, against: -930_000 }]);
  });

  it("a cut with no dead money says nothing", () => {
    expect(gmRead(input(side, CAMP), { kind: "CUT", player: playerId("m-0") }).warnings).toEqual([]);
  });
});

describe("pay pushed into later seasons is a note", () => {
  const star = man("star");
  const side = withMan(squad(50, 5 * M), star, plain(star, 10 * M));

  it("a restructure: $3M over four seasons frees $2.25M now and moves $2.25M on to 2028-30", () => {
    const read = gmRead(input(side, MARCH), { kind: "RESTRUCTURE", player: playerId("star"), amount: 3 * M });
    expect(read.after[0]!.room - read.before[0]!.room).toBe(2_250_000);
    expect(read.warnings).toEqual([{ kind: "PAY_PUSHED_LATER", level: "NOTE", season: 2030, amount: 2_250_000, against: 2_250_000 }]);
  });

  it("with a void year it spreads over five seasons, the last after the deal ends", () => {
    const read = gmRead(input(side, MARCH), { kind: "RESTRUCTURE", player: playerId("star"), amount: 3 * M, addVoidYears: 1 });
    expect(read.warnings).toEqual([{ kind: "PAY_PUSHED_LATER", level: "NOTE", season: 2031, amount: 2_400_000, against: 2_400_000 }]);
  });

  it("a new deal's void years", () => {
    const voids = deal(man("x"), [yr(2027, 2 * M, 1 * M), yr(2028, 2 * M, 1 * M), yr(2029, 0, 1 * M, { voidYear: true }), yr(2030, 0, 1 * M, { voidYear: true })]);
    const read = signing(squad(50, 5 * M), voids, MARCH);
    expect(read.warnings).toEqual([{ kind: "PAY_PUSHED_LATER", level: "NOTE", season: 2029, amount: 2 * M }]);
  });
});

describe("the GM's own opinion (the owner's 2a): never more than a caution", () => {
  // $12M a season for four seasons, the first two fully guaranteed.
  const offer = deal(man("x"), [yr(2027, 12 * M, 0, { guaranteed: true }), yr(2028, 12 * M, 0, { guaranteed: true }), yr(2029, 12 * M), yr(2030, 12 * M)]);
  const side = squad(50, 5 * M);

  it("a deal above his worth: a note past 1.2 times, a caution past 1.5", () => {
    expect(signing(side, offer, MARCH, { opinion: { worth: 9 * M } }).warnings)
      .toEqual([{ kind: "OVERPAID", level: "NOTE", amount: 12 * M, against: 9 * M }]);
    expect(signing(side, offer, MARCH, { opinion: { worth: 7 * M } }).warnings)
      .toEqual([{ kind: "OVERPAID", level: "CAUTION", amount: 12 * M, against: 7 * M }]);
    expect(signing(side, offer, MARCH, { opinion: { worth: 11 * M } }).warnings).toEqual([]);
  });

  it("guaranteed pay in seasons he will be worth less", () => {
    const worthBySeason = new Map([[2027, 12 * M], [2028, 4 * M], [2029, 2 * M]]);
    const read = signing(side, offer, MARCH, { opinion: { worth: 7 * M, worthBySeason } });
    // 2029 is not guaranteed, so only 2028's $8M above his worth counts.
    expect(read.warnings).toEqual([
      { kind: "OVERPAID", level: "CAUTION", amount: 12 * M, against: 7 * M },
      { kind: "PAST_PRIME", level: "CAUTION", season: 2028, amount: 8 * M },
    ]);
    expect(read.confirm).toBe(false);
  });

  it("no opinion without the GM's worth", () => {
    expect(signing(side, offer, MARCH).warnings).toEqual([]);
  });
});

describe("a trade's money", () => {
  // His deal: $5M base and $4M of bonus a season to 2029. Theirs: $3M base and $2M of bonus to 2028.
  const target = man("t");
  const side = withMan(squad(50, 5 * M), target, deal(target, [2027, 2028, 2029].map((s) => yr(s, 5 * M, 4 * M))));
  const theirs = deal(man("y", 5, t1.id), [yr(2027, 3 * M, 2 * M), yr(2028, 3 * M, 2 * M)], t1.id);
  const trade: MoneyMove = { kind: "TRADE", partner: t1.id, away: [playerId("t")], coming: [theirs] };

  it("before June 1: his bonus left counts now, and the bonus on the deal coming stays with the partner", () => {
    const read = gmRead(input(side, MARCH), trade);
    expect(read.after[0]!.dead).toBe(12 * M);
    expect(read.after[0]!.pay - read.before[0]!.pay).toBe(3 * M - 9 * M);
    expect(read.after[1]).toMatchObject({ dead: 0, pay: 253 * M });
    expect(read.after[2]!.pay).toBe(250 * M);
  });

  it("after June 1, the later bonus lands next season", () => {
    const read = gmRead(input(side, CAMP), trade);
    expect(read.after[0]!.dead).toBe(4 * M);
    expect(read.after[1]!.dead).toBe(8 * M);
  });
});

describe("the read is pure", () => {
  it("changes nothing it was handed, and the same books read the same", () => {
    const target = man("t");
    const side = withMan(withMan(squad(50, 5 * M), target, deal(target, [2027, 2028, 2029, 2030].map((s) => yr(s, 2 * M, 6 * M)))), man("x"));
    const dead: DeadMoneyCharge[] = [{ team: t0.id, player: playerId("old"), season: 2027, amount: 3 * M, reason: "RELEASED" }];
    const was = JSON.stringify({ contracts: side.contracts, dead });
    const moves: MoneyMove[] = [
      { kind: "CUT", player: playerId("t") },
      { kind: "RESTRUCTURE", player: playerId("m-1"), amount: 2 * M },
      { kind: "TRADE", partner: t1.id, away: [playerId("m-2")], coming: [] },
      sign(plain(man("x"), 4 * M)),
    ];
    for (const move of moves) {
      const a = gmRead(input(side, MARCH, {}, dead), move);
      expect(gmRead(input(side, MARCH, {}, dead), move)).toEqual(a);
    }
    expect(JSON.stringify({ contracts: side.contracts, dead })).toBe(was);
  });

  it("refuses to sign a deal for another team, or to read a man it does not know", () => {
    const side = squad(50, 5 * M);
    expect(() => gmRead(input(side, MARCH), sign(plain(man("x", 5, t1.id), 4 * M, 2030, t1.id)))).toThrow(/not .*'s to sign/);
    expect(() => gmRead(input(side, MARCH), { kind: "CUT", player: playerId("nobody") })).toThrow(/no live 2027 deal/);
    expect(() => gmRead(input(side, MARCH), sign(plain(man("stranger"), 4 * M)))).toThrow(/needs stranger's record/);
  });
});
