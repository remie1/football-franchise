import { describe, it, expect } from "vitest";
import {
  createRng, playerId, teamId, compareStamps, DEFAULT_LEAGUE_RULES,
  type DraftClass, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type TeamId,
} from "@ff/contracts";
import {
  buildLeague, runSeason, veteranContract, minimumSalary, capForecast, qbRansom, draftBuzz, QB_RANSOM, addDays, USER_TALKS, waitRatio,
  type BuzzPayload, type GameResolver, type LeaguePeople, type UserSeat,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";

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

describe("the live board's read of a team's own man (step 7: both sides weigh it)", () => {
  // Five prospects; the consensus and this team's board agree on their order.
  const men = [80, 74, 70, 66, 60].map((g, i) => player(`p${i}`, "WR", g, 21, 0, undefined, "PROSPECT"));
  const board = new Map(men.map((p) => [p.bio.id, rate(p)]));
  const read = (man: PlayerState, between: number, first?: PlayerState) =>
    waitRatio({ player: man, score: rate(man) }, { board, consensus: board, available: men, byConsensus: men, roster: [], rate, between, ...(first ? { first } : {}) })!;
  it("he surely lasts when nobody picks between: waiting costs nothing", () => {
    expect(read(men[1]!, 0)).toEqual({ gone: 0, ratio: 1 });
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
  it("teams move up for a man they would lose, giving their next pick and maybe one more (and maybe getting one back)", () => {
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
      expect(gives.length).toBeLessThanOrEqual(2);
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
