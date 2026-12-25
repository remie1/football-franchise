import { describe, it, expect } from "vitest";
import {
  createRng, playerId, teamId, compareStamps, DEFAULT_LEAGUE_RULES,
  type DraftClass, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type TeamId,
} from "@ff/contracts";
import {
  buildLeague, runSeason, runDraftDay, veteranContract, minimumSalary, capForecast, qbRansom, draftBuzz, QB_RANSOM, addDays, USER_TALKS, waitRatio,
  survivalGone, DRAFT_TRADES, PICK_COUNT, marketValue,
  type BuzzPayload, type GameResolver, type LeaguePeople, type UserSeat,
} from "../src/index.js";
import { WANTED, choose, type Rate } from "../src/draft/board.js";
import { draftRate } from "../src/draft/draftDay.js";
import { clockMinutes, draftDayOffers, draftSlack, waitsAPick } from "../src/trades/draftDay.js";

// ADR-095 step 5b: the draft buzz, the quarterback ransom and trading on draft day.
function player(id: string, position: Position, ovr: number, age: number, cs: number, team?: TeamId, draft: PlayerState["bio"]["draft"] = "UDFA"): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft, creditedSeasons: cs },
    attributes: { kind: "true", values: { ovr }, traits: new Set<string>() },
    condition: { stamina: 100, morale: 0 },
    personality: { needs: {}, type: "quiet" },
    ...(team !== undefined ? { teamId: team } : {}),
  };
}
const rate: Rate = (p) => p.attributes.values["ovr"] ?? 50;
const POSITIONS = Object.keys(WANTED) as Position[];
const cap = capForecast("cap-seed");
const signed = { season: 2025, phase: "OFF_RESET_FA" as const, week: 1, day: 1 };

describe("the quarterback ransom (owner's QB exception)", () => {
  const A = teamId("A"), B = teamId("B"), C = teamId("C"), D = teamId("D");
  const qb = player("q", "QB", 75, 21, 0, undefined, "PROSPECT");
  const buzz = (from: number, needy: TeamId[]): BuzzPayload => ({
    draft: 2027, prospects: [{ player: qb.bio.id, position: "QB", from, to: from + 3 }],
    needs: needy.map((team) => ({ team, positions: ["QB" as Position] })),
  });
  it("is asked only of a team seen to need a quarterback, for one the buzz has in the top five", () => {
    expect(qbRansom(buzz(2, [A]), qb, A, [])).toBe(QB_RANSOM.least);
    expect(qbRansom(buzz(2, []), qb, A, [])).toBe(0);
    expect(qbRansom(buzz(8, [A]), qb, A, [])).toBe(0);
    expect(qbRansom(buzz(2, [A]), player("w", "WR", 75, 21, 0, undefined, "PROSPECT"), A, [])).toBe(0);
  });
  it("rises with the quarterback-needy teams behind, to the most", () => {
    expect(qbRansom(buzz(2, [A, B, C, D]), qb, A, [B, C, D])).toBeCloseTo(QB_RANSOM.most, 9);
    const one = qbRansom(buzz(2, [A, B]), qb, A, [B, C]);
    expect(one).toBeGreaterThan(QB_RANSOM.least);
    expect(one).toBeLessThan(QB_RANSOM.most);
  });
});

const league = buildLeague("world-1");
function makeClass(draft: number): { draftClass: DraftClass; players: PlayerState[] } {
  const rng = createRng("class", String(draft));
  const players = Array.from({ length: 400 }, (_, i) => player(`d${draft}-${i}`, rng.pick(POSITIONS), 40 + rng.int(0, 35), 22, 0, undefined, "PROSPECT"));
  return { draftClass: { draft, prospects: players.map((p) => p.bio.id) }, players };
}
function startingPeople(): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const teams = league.teams.map((t) => {
    const rng = createRng("roster", String(t.id));
    const roster = [];
    for (const pos of POSITIONS) for (let i = 0; i < WANTED[pos]; i++) {
      const ovr = 55 + rng.int(0, 25) - 4 * i;
      const cs = 1 + rng.int(0, 9);
      const p = player(`${String(t.id)}-${pos}-${i}`, pos, ovr, 22 + cs, cs, t.id);
      players.push(p); roster.push(p.bio.id);
      const apy = Math.max(minimumSalary(2026, cs), Math.round(25_000 * Math.max(0, ovr - 52) ** 2 * (pos === "QB" ? 2.5 : 1)));
      contracts.push(veteranContract({ player: p.bio.id, team: t.id, season: 2026, signedAt: signed, apy, years: 1 + rng.int(0, 3), bonusShare: 0.2, guaranteedYears: 1, minimum: (i) => minimumSalary(2026 + i, cs + i) }));
    }
    return { ...t, roster, depthChart: {} };
  });
  return { teams, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [] };
}
const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "fake-game");
  const homeScore = rng.int(0, 5) * 7, awayScore = rng.int(0, 5) * 7;
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};
const people0 = startingPeople();
const walk = (trades: boolean, user?: UserSeat) => runSeason({
  league, season: 2026, seed: "s", resolve: fake, people: people0, through: "YEAR",
  draft: { rate, makeClass, cap }, leagueYear: { rate, cap }, ...(trades ? { trades: { rate, cap, ...(user ? { user } : {}) } } : {}),
});
const on = walk(true);
const events = on.events.map((e) => e.event);
const of = <T extends FranchiseEvent["type"]>(type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];

describe("the grade a draft-day trade reads by (ADR-095 §10, the draft thread's find of 2026-12-24)", () => {
  // The draft grades each man on his position's scale (ADR-086 §15). The trades' read graded him on the plain
  // overall, so the man it thought a team would take was not always the man it took. The draft now shows a
  // trade hook its own grade. Here the rostered tight ends read eight points low, so the draft lifts the
  // class's tight ends about eight points over the plain overall.
  const base = startingPeople();
  const lowered = base.players.map((p) => p.bio.position === "TE"
    ? { ...p, attributes: { ...p.attributes, values: { ovr: (p.attributes.values["ovr"] ?? 50) - 8 } } } : p);
  const cls = makeClass(2027);
  const people: LeaguePeople = { ...base, players: [...lowered, ...cls.players], classes: [cls.draftClass] };
  const graded = draftRate(people, rate);
  const picks = [1, 2, 3, 4, 5, 6, 7].flatMap((round) => league.teams.map((t, i) => ({
    draft: 2027, round, originalTeam: t.id, owner: t.id, kind: "REGULAR" as const, overall: (round - 1) * league.teams.length + i + 1,
  })));
  const seen: { rate: Rate; byIt: string; byPlain: string }[] = [];
  const result = runDraftDay(people, {
    draft: 2027, picks, seed: "scale", rules: DEFAULT_LEAGUE_RULES, rate, scouting: () => 50,
    onTheClock: (v) => {
      // What the hook thinks the team on the clock takes: its own board and needs, by a grade.
      const owner = v.order[v.index]!.owner;
      const next = v.order.findIndex((q, j) => j > v.index && q.owner === owner);
      const takes = (r: Rate) => String(choose({
        board: v.boardOf(owner), consensus: v.consensus, available: v.available, roster: v.rosterOf(owner), rate: r,
        othersBeforeNext: next < 0 ? Infinity : next - v.index - 1,
      }).player.bio.id);
      seen.push({ rate: v.rate, byIt: takes(v.rate), byPlain: takes(rate) });
      return undefined;
    },
  });
  const made = result.selections.map((x) => String(x.player));
  it("is the draft's own: each position on its scale, the tight ends lifted", () => {
    const te = cls.players.find((p) => p.bio.position === "TE")!;
    for (const p of cls.players) expect(seen[0]!.rate(p)).toBeCloseTo(graded(p));
    expect(seen[0]!.rate(te) - rate(te)).toBeGreaterThan(6);
  });
  it("names, at every pick, the man the team takes; the plain overall named another now and then", () => {
    expect(seen.map((x) => x.byIt)).toEqual(made);
    expect(seen.filter((x, i) => x.byPlain !== made[i]).length).toBeGreaterThan(0);
  });
});

describe("the live board's read of a team's own man (step 7: both sides weigh it)", () => {
  // Five prospects; the consensus and this team's board agree on their order.
  const men = [80, 74, 70, 66, 60].map((g, i) => player(`p${i}`, "WR", g, 21, 0, undefined, "PROSPECT"));
  const board = new Map(men.map((p) => [p.bio.id, rate(p)]));
  const read = (man: PlayerState, between: number, first?: PlayerState) =>
    waitRatio({ player: man, score: rate(man) }, { board, consensus: board, available: men, byConsensus: men, roster: [], rate, between, ...(first ? { first } : {}) })!;
  it("he surely lasts when nobody picks between: waiting costs nothing", () => {
    expect(read(men[1]!, 0)).toMatchObject({ gone: 0, ratio: 1 });
  });
  it("the other team's man is his: he is gone, and waiting is worth the best left", () => {
    const r = read(men[0]!, 0, men[0]!);
    expect(r.gone).toBe(1);
    expect(r.ratio).toBeGreaterThan(1);
  });
  it("the consensus best is likelier gone than a man further down", () => {
    expect(read(men[0]!, 2).gone).toBeGreaterThan(read(men[3]!, 2).gone);
    expect(read(men[0]!, 2).ratio).toBeGreaterThan(1);
  });
  it("know who's ahead reaches the top of the board: the best left is likelier gone when the picks between need his position", () => {
    // Two picks between, weighed by the teams' needs at his position (the media board's count: at every place).
    const weighed = (picks: number) => waitRatio({ player: men[0]!, score: rate(men[0]!) }, {
      board, consensus: board, available: men, byConsensus: men, roster: [], rate, between: 2, picksFor: () => picks,
    })!;
    expect(weighed(3).gone).toBeGreaterThan(read(men[0]!, 2).gone);
    expect(weighed(1).gone).toBeLessThan(read(men[0]!, 2).gone);
    expect(weighed(2).gone).toBeCloseTo(read(men[0]!, 2).gone, 12);
  });
});

describe("the draft buzz", () => {
  it("is told when the class is announced and on the eve of the draft, naming prospects with ranges", () => {
    const buzz = on.events.filter((e) => e.event.type === "DRAFT_BUZZ");
    expect(buzz.map((e) => `${e.at.phase} ${e.at.week}`)).toEqual(["OFF_DRAFT 1", "OFF_DRAFT 3"]);
    const b = (buzz[1]!.event as Extract<FranchiseEvent, { type: "DRAFT_BUZZ" }>).payload;
    expect(b.draft).toBe(2027);
    expect(b.prospects.length).toBeGreaterThan(0);
    for (const x of b.prospects) expect(x.from).toBeLessThanOrEqual(x.to);
  });
  it("is none for a draft with no class", () => {
    expect(draftBuzz(people0, 2030, rate, "s")).toBeUndefined();
  });
});

describe("trading on draft day", () => {
  const draftTalks = of("TRADE_CALL").filter((e) => e.payload.direction === "MOVING_UP");
  it("teams move up for a man they would lose, giving their next pick and up to two more (and maybe getting one back)", () => {
    expect(draftTalks.length).toBeGreaterThan(0);
    for (const c of draftTalks) {
      const done = of("TRADE_EXECUTED").find((e) => e.payload.talk === c.payload.talk)!;
      expect(done).toBeDefined();
      const gets = done.payload.pieces!.filter((p) => p.to === c.payload.from);
      const gives = done.payload.pieces!.filter((p) => p.from === c.payload.from);
      expect(gets.length).toBeGreaterThanOrEqual(1);
      expect(gets.length).toBeLessThanOrEqual(2);
      // A pick sent back is a later one in the same draft.
      for (const g of gets.slice(1)) if (g.kind === "PICK") expect(g.draft).toBe(2027);
      expect(gives.length).toBeGreaterThanOrEqual(1);
      expect(gives.length).toBeLessThanOrEqual(DRAFT_TRADES.most);
      // A pick today over next year: of a coming draft, next year's alone, and one at most.
      const coming = gives.filter((p) => p.kind === "PICK" && p.draft > 2027);
      expect(coming.length).toBeLessThanOrEqual(1);
      for (const p of coming) if (p.kind === "PICK") expect(p.draft).toBe(2028);
    }
  });
  it("the team that moved up makes the pick", () => {
    for (const c of draftTalks) {
      const done = of("TRADE_EXECUTED").find((e) => e.payload.talk === c.payload.talk)!;
      const up = done.payload.pieces!.find((p) => p.to === c.payload.from)!;
      if (up.kind !== "PICK") throw new Error("a pick");
      const made = events.findIndex((e) => e === done);
      const next = events.slice(made).find((e) => e.type === "DRAFT_PICK_MADE") as Extract<FranchiseEvent, { type: "DRAFT_PICK_MADE" }>;
      expect(next.payload.team).toBe(c.payload.from);
    }
  });
  it("a later draft's pick traded is listed with its new owner", () => {
    const later = of("TRADE_EXECUTED").filter((e) => draftTalks.some((c) => c.payload.talk === e.payload.talk))
      .flatMap((e) => e.payload.pieces!).filter((p) => p.kind === "PICK" && p.draft > 2027);
    expect(later.length).toBeGreaterThan(0);
    for (const p of later) {
      if (p.kind !== "PICK") continue;
      // Its last owner by any trade that year (the market may move it again after the draft).
      const last = of("TRADE_EXECUTED").flatMap((e) => e.payload.pieces!)
        .filter((q) => q.kind === "PICK" && q.draft === p.draft && q.round === p.round && q.originalTeam === p.originalTeam).pop()!;
      const listed = on.people!.picks.find((x) => x.draft === p.draft && x.round === p.round && x.originalTeam === p.originalTeam);
      expect(listed?.owner).toBe(last.to);
    }
  });
  it("is the same with the same seed, and off without the trade market", () => {
    expect(walk(true).events.map((e) => e.event)).toEqual(events);
    expect(walk(false).events.some((e) => e.event.type === "DRAFT_BUZZ" || e.event.type.startsWith("TRADE_"))).toBe(false);
  });
  it("the user's team makes none yet (ADR-095 step 6a: they wait for the draft-day screen)", () => {
    const team = draftTalks[0]!.payload.from;
    const run = walk(true, { team, gm: true });
    const ev = run.events.map((e) => e.event);
    const moves = ev.filter((e): e is Extract<FranchiseEvent, { type: "TRADE_CALL" }> => e.type === "TRADE_CALL" && e.payload.direction === "MOVING_UP");
    expect(moves.length).toBeGreaterThan(0);
    expect(moves.some((e) => e.payload.from === team || e.payload.to === team)).toBe(false);
    // Through the year the computer GMs rang the user instead, made no deal for the user's team, and
    // every talk still open at the end was moved in its last three days (older ones lapsed).
    const rang = ev.filter((e) => e.type === "TRADE_CALL" && e.payload.to === team && e.payload.direction !== "MOVING_UP");
    expect(rang.length).toBeGreaterThan(0);
    expect(ev.some((e) => e.type === "TRADE_EXECUTED" && e.payload.teams.includes(team))).toBe(false);
    const talks = run.people!.trades?.talks ?? [];
    expect(talks.every((t) => t.teams.includes(team))).toBe(true);
    for (const t of talks.filter((x) => x.stage !== "DONE" && x.stage !== "ENDED")) {
      expect(compareStamps(addDays(t.lastAt, USER_TALKS.standsDays, DEFAULT_LEAGUE_RULES), run.calendar)).toBeGreaterThanOrEqual(0);
    }
  });
});

describe("draft-day trades (owner's yes 2026-12-19)", () => {
  const pick = (draft: number, round: number, overall?: number) =>
    ({ draft, round, originalTeam: teamId("T01"), owner: teamId("T01"), kind: "REGULAR" as const, ...(overall ? { overall } : {}) });
  it("a team works the phones an hour before its pick: six picks away in the first round, fifteen in the seventh", () => {
    const rounds = (r: number) => Array.from({ length: 20 }, () => ({ round: r }));
    const reach = (r: number) => { let j = 1; while (clockMinutes(rounds(r), 0, j + 1) <= DRAFT_TRADES.phoneMinutes) j++; return j; };
    expect(reach(1)).toBe(6);
    expect(reach(2)).toBe(8);
    expect(reach(4)).toBe(12);
    expect(reach(7)).toBe(15);
    // Across a round's turn the clock runs at each pick's own round.
    expect(clockMinutes([{ round: 1 }, { round: 2 }, { round: 2 }], 0, 3)).toBe(24);
  });
  it("know who's ahead: a pick whose team needs his position counts for more, the league's mean one pick", () => {
    expect(survivalGone(30, DRAFT_TRADES.needLift.early)).toBeGreaterThan(survivalGone(30, 1));
    expect(survivalGone(30, 0)).toBe(0);
    expect(DRAFT_TRADES.needLift.early).toBeGreaterThan(DRAFT_TRADES.needLift.late);
    expect(DRAFT_TRADES.needLift.late).toBeGreaterThan(1);
  });
  it("neither side haggles over a small gap: a share of the price early, the throw-in seventh late", () => {
    expect(draftSlack(marketValue(1))).toBeCloseTo(DRAFT_TRADES.slack.share * marketValue(1), 12);
    expect(draftSlack(marketValue(200))).toBe(marketValue(PICK_COUNT));
    expect(draftSlack(marketValue(10))).toBeLessThan(0.05 * marketValue(10));
  });
  it("a team moves up as late as is safe: it lets a pick pass while the team on the clock is unlikely to take its man", () => {
    const at = (n: number, here: number, full: number) =>
      waitsAPick({ here, full, price: marketValue(n), nextPrice: marketValue(n + 1), slack: draftSlack(marketValue(n)) });
    // Early, one pick's step is worth waiting for unless the team on the clock may well take him.
    expect(at(5, 0.05, 1.1)).toBe(true);
    expect(at(5, 0.6, 1.3)).toBe(false);
    // Losing him costs nothing when the best left is as good: wait.
    expect(at(5, 0.9, 1)).toBe(true);
    // Late, a pick's step is under the give: nobody waits for it.
    expect(at(150, 0.01, 1.01)).toBe(false);
  });
  it("a team offers its next pick and up to two more, never two of a coming draft's", () => {
    const next = pick(2027, 2, 40);
    const extras = [pick(2027, 4, 110), pick(2027, 6, 190), pick(2028, 2), pick(2028, 3)];
    const offers = draftDayOffers(next, extras, 2027);
    expect(offers[0]).toEqual([next]);
    expect(offers.every((o) => o[0] === next && o.length <= DRAFT_TRADES.most)).toBe(true);
    expect(offers.some((o) => o.length === 3)).toBe(true);
    expect(offers.every((o) => o.filter((p) => p.draft > 2027).length <= 1)).toBe(true);
    // Every pair of extras with at most one coming pick, once.
    expect(offers.length).toBe(1 + extras.length + 5);
  });
  it("the team on the clock counts next year's pick at part of its worth (a pick today over next year)", () => {
    expect(DRAFT_TRADES.today).toBeGreaterThan(0);
    expect(DRAFT_TRADES.today).toBeLessThan(1);
    expect(DRAFT_TRADES.ahead).toBe(1);
  });
});
