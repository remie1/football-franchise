import { describe, it, expect } from "vitest";
import {
  createRng, DEFAULT_LEAGUE_RULES, playerId, teamId, tradeId,
  type CalendarStamp, type DraftPick, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type Team, type TeamId, type TeamStance, type TradePiece,
} from "@ff/contracts";
import {
  buildLeague, runSeason, veteranContract, minimumSalary, capForecast, teamCapTotal, liveIn, toPickUnits,
  windowDeals, heldPicks, physicalRead, PHASE_WEEKS, tradePlayer, releasePlayer, transactionYear, isTop51Window,
  aheadView, aheadOptionsOf, classReads, executeDeal, keepsSide, marketContext, sidesHold,
  type GameResolver, type LeaguePeople, type MarketContext,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";
import { lastPickWorth, pickWorth, savingOverCut, SECOND_PICK, tradeSide } from "../src/trades/market.js";
import { PICK_COUNT } from "../src/trades/pickValue.js";

// ADR-095 step 5a: the computer teams' trade market, on a small made-up league with one rating, `ovr`.
function player(id: string, position: Position, ovr: number, age: number, cs: number, team?: TeamId): PlayerState {
  return {
    bio: { id: playerId(id), displayName: id, position, age, heightIn: 74, weightLb: 230, draft: "UDFA", creditedSeasons: cs },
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
const league = buildLeague("world-1");

/** 53 a team on deals priced by rating; the first eight teams sell, the next eight buy, the rest hold. */
function startingPeople(season = 2026, street = 0): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
  const signedAt = { ...signed, season: season - 1 };
  const teams = league.teams.map((t, ti) => {
    const rng = createRng("roster", String(t.id));
    const roster = [];
    const depthChart: Partial<Record<Position, PlayerState["bio"]["id"][]>> = {};
    for (const pos of POSITIONS) for (let i = 0; i < WANTED[pos]; i++) {
      const ovr = 55 + rng.int(0, 25) - 4 * i;
      const cs = 1 + rng.int(0, 9);
      const p = player(`${String(t.id)}-${pos}-${i}`, pos, ovr, 22 + cs, cs, t.id);
      players.push(p); roster.push(p.bio.id);
      (depthChart[pos] ??= []).push(p.bio.id);
      const apy = Math.max(minimumSalary(season, cs, cap), Math.round(25_000 * Math.max(0, ovr - 52) ** 2 * (pos === "QB" ? 2.5 : 1)));
      const years = 1 + rng.int(0, 3);
      contracts.push(veteranContract({ player: p.bio.id, team: t.id, season, signedAt, apy, years, bonusShare: 0.2, guaranteedYears: 1, minimum: (i) => minimumSalary(season + i, cs + i, cap) }));
    }
    for (const pos of POSITIONS) depthChart[pos]!.sort((a, b) => rate(players.find((p) => p.bio.id === b)!) - rate(players.find((p) => p.bio.id === a)!));
    const stance: TeamStance = ti < 8 ? "SELL" : ti < 16 ? "BUY" : "HOLD";
    return { ...t, roster, depthChart, stance };
  });
  // Men on the street with no deal (step 7: the buyers weigh the street's best at a position).
  const rng = createRng("street", String(season));
  const freeAgents = Array.from({ length: street }, (_, i) => player(`street-${i}`, rng.pick(POSITIONS), 60 + rng.int(0, 15), 28, 6));
  return { teams, players: [...players, ...freeAgents], picks: [], classes: [], freeAgents: freeAgents.map((p) => p.bio.id), contracts, deadMoney: [] };
}

const fake: GameResolver = (game, seed) => {
  const rng = createRng(seed, "fake-game");
  const homeScore = rng.int(0, 5) * 7, awayScore = rng.int(0, 5) * 7;
  return { gameId: game.gameId, home: game.home, away: game.away, homeScore, awayScore, reason: homeScore === awayScore ? "TIE" : "REGULATION", seed };
};

const people0 = startingPeople();
const run = (seed = "s") => runSeason({ league, season: 2026, seed, resolve: fake, people: people0, trades: { rate, cap } });
const r1 = run();
const people = r1.people!;
const events = r1.events.map((e) => e.event);
const of = <T extends FranchiseEvent["type"]>(type: T) => events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];

describe("the trade calendar (ADR-095 step 5a)", () => {
  it("spreads the real ~52 trades with a player a year over the weeks the window is open", () => {
    let total = 0;
    for (const phase of ["OFF_RESET_FA", "OFF_DRAFT", "OFF_ROOKIES_OTAS", "OFF_SUMMER", "TRAINING_CAMP", "PRESEASON", "REGULAR_SEASON"] as const) {
      const weeks = phase === "REGULAR_SEASON" ? 10 : PHASE_WEEKS[phase];
      for (let w = 1; w <= weeks; w++) total += windowDeals({ season: 2026, phase, week: w, day: 2 });
    }
    expect(total).toBeCloseTo(13.7 + 3.4 + 2.6 + 18.8 + 13.9, 0);
    expect(windowDeals({ season: 2026, phase: "OFF_EVAL", week: 1, day: 2 })).toBe(0);
  });
});

describe("the picks a team can trade", () => {
  it("are its own unless listed as gone, plus those it got", () => {
    const A = teamId("A"), B = teamId("B");
    const picks = [
      { draft: 2027, round: 1, originalTeam: A, owner: B, kind: "REGULAR" as const },
      { draft: 2027, round: 3, originalTeam: B, owner: A, kind: "REGULAR" as const },
    ];
    const a = heldPicks(A, { picks }, [2027], 7);
    expect(a.map((p) => `${p.round}${String(p.originalTeam)}`).sort()).toEqual(["2A", "3A", "3B", "4A", "5A", "6A", "7A"]);
    expect(heldPicks(B, { picks }, [2027], 7).some((p) => p.round === 1 && p.originalTeam === A)).toBe(true);
  });
});

describe("the physical", () => {
  const hurt = (weeks: number, band: "SHORT" | "LONG"): PlayerState => ({
    ...player("x", "WR", 70, 27, 5),
    condition: { stamina: 100, morale: 0, injury: { kind: "knee", weeksRemaining: weeks, playable: false, setting: "GAME", band, since: signed as CalendarStamp } },
  });
  it("a perfect staff reads the truth: healthy clean, a short injury a concern, a long one a fail", () => {
    const rng = createRng("phys", "1");
    expect(physicalRead(player("y", "WR", 70, 27, 5), 100, rng)).toBe("CLEAN");
    expect(physicalRead(hurt(3, "SHORT"), 100, rng)).toBe("CONCERN");
    expect(physicalRead(hurt(10, "LONG"), 100, rng)).toBe("FAIL");
  });
});

describe("the computer market in a season's walk", () => {
  it("makes trades, and the same seed makes the same ones", () => {
    expect(of("TRADE_CALL").length).toBeGreaterThan(0);
    expect(of("TRADE_EXECUTED").length).toBeGreaterThan(0);
    expect(run().events.map((e) => e.event)).toEqual(events);
  });

  it("each call is answered in order: offers, then agreement, physical and the trade", () => {
    for (const e of of("TRADE_EXECUTED")) {
      const talk = e.payload.talk!;
      const seq = events.filter((x) => "payload" in x && (x.payload as { talk?: unknown }).talk === talk).map((x) => x.type);
      expect(seq[0]).toBe("TRADE_CALL");
      expect(seq).toContain("TRADE_OFFER");
      expect(seq.indexOf("TRADE_AGREED")).toBeLessThan(seq.indexOf("TRADE_PHYSICAL"));
      expect(seq[seq.length - 1]).toBe("TRADE_EXECUTED");
    }
  });

  it("every call ends in a trade or is told as ended with no trade (X6)", () => {
    const executed = new Set(of("TRADE_EXECUTED").map((e) => e.payload.talk));
    const ended = new Map(of("TRADE_TALKS_ENDED").map((e) => [e.payload.talk, e.payload]));
    expect(ended.size).toBeGreaterThan(0);
    for (const c of of("TRADE_CALL")) {
      const talk = c.payload.talk;
      expect(executed.has(talk) !== ended.has(talk)).toBe(true);
      if (ended.has(talk)) expect(ended.get(talk)!.teams).toEqual([c.payload.from, c.payload.to]);
    }
    // A voided trade is told ended by the team that called it off.
    for (const v of of("TRADE_VOIDED")) expect(ended.get(v.payload.talk)).toMatchObject({ reason: "VOIDED", by: v.payload.by });
  });

  it("a traded man is on exactly one roster, his new team's, on a live deal with it", () => {
    for (const e of of("TRADE_EXECUTED")) {
      for (const piece of e.payload.pieces ?? []) {
        if (piece.kind !== "PLAYER") continue;
        const id = String(piece.player);
        const last = of("TRADE_EXECUTED").filter((x) => x.payload.pieces?.some((q) => q.kind === "PLAYER" && String(q.player) === id)).pop()!;
        const to = last.payload.pieces!.find((q) => q.kind === "PLAYER" && String(q.player) === id)!.to;
        const holders = people.teams.filter((t) => t.roster.some((r) => String(r) === id));
        if (holders.length === 0) continue; // let go later by a full roster
        expect(holders.map((t) => t.id)).toEqual([to]);
        expect(people.players.find((p) => String(p.bio.id) === id)!.teamId).toBe(to);
        const live = (people.contracts ?? []).filter((c) => String(c.player) === id && !c.ended && liveIn(c, 2026));
        expect(live.map((c) => c.team)).toEqual([to]);
      }
    }
  });

  it("every traded pick is listed with its new owner", () => {
    const last = new Map<string, TeamId>();
    for (const e of of("TRADE_EXECUTED")) for (const p of e.payload.pieces ?? []) {
      if (p.kind === "PICK") last.set(`${p.draft}/${p.round}/${String(p.originalTeam)}`, p.to);
    }
    expect(last.size).toBeGreaterThan(0);
    for (const [k, owner] of last) {
      const [d, r, o] = k.split("/");
      const listed = people.picks.find((p) => p.draft === Number(d) && p.round === Number(r) && String(p.originalTeam) === o);
      expect(listed?.owner).toBe(owner);
    }
  });

  it("no trade takes a team over the cap, each under the rule of its day (top 51 until the first game, every deal after)", () => {
    // The walk's money replayed in order: each trade and each release, on the book the season began with.
    // A team's total after the walk mixes the two rules (step 7 found an in-season trade, legal on every
    // deal, that raised a team's top 51 as a small deal came into it), so each trade is checked on its day.
    const book = [...people0.contracts!];
    const dead = [...people0.deadMoney!];
    const live = (player: unknown, at: CalendarStamp) =>
      book.find((c) => String(c.player) === String(player) && !c.ended && liveIn(c, transactionYear(at)));
    let checked = 0;
    for (const { at, event } of r1.events) {
      if (event.type === "PLAYER_RELEASED") {
        const c = live(event.payload.player, at);
        if (!c) continue;
        const r = releasePlayer(c, at);
        book[book.indexOf(c)] = r.contract;
        dead.push(...r.charges);
      } else if (event.type === "TRADE_EXECUTED") {
        const year = transactionYear(at);
        const opts = { top51: isTop51Window(at), at };
        const before = new Map(event.payload.teams.map((t) => [t, teamCapTotal(t, year, book, dead, opts).total]));
        for (const piece of event.payload.pieces ?? []) {
          if (piece.kind !== "PLAYER") continue;
          const c = live(piece.player, at)!;
          const m = tradePlayer(c, piece.to, at);
          book[book.indexOf(c)] = m.sent;
          book.push(m.received);
          dead.push(...m.charges);
        }
        for (const t of event.payload.teams) {
          const after = teamCapTotal(t, year, book, dead, opts).total;
          if (after > before.get(t)!) expect(after).toBeLessThanOrEqual(cap(year));
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
    // The replay is the walk's book: every team ends where the walk left it.
    for (const t of people.teams) {
      expect(teamCapTotal(t.id, 2026, book, dead).total).toBe(teamCapTotal(t.id, 2026, people.contracts!, people.deadMoney!).total);
    }
  });

  it("stops at the deadline", () => {
    const calls = r1.events.filter((e) => e.event.type === "TRADE_CALL");
    expect(calls.length).toBeGreaterThan(0);
    for (const e of calls) {
      expect(["TRAINING_CAMP", "PRESEASON", "REGULAR_SEASON"]).toContain(e.at.phase);
      if (e.at.phase === "REGULAR_SEASON") expect(e.at.week).toBeLessThanOrEqual(10);
    }
  });

  it("is off unless asked for", () => {
    const off = runSeason({ league, season: 2026, seed: "s", resolve: fake, people: people0 });
    expect(off.events.some((e) => e.event.type.startsWith("TRADE_"))).toBe(false);
  });
});

describe("the depth a team keeps when it deals (step 7)", () => {
  // ADR-095 step 7: a team dealt its line's depth away until a game could not field five; a lineup's group keeps a floor.
  it("keeps its starters at the position and its group's floor of men able to play", async () => {
    const { canSpare, GROUP_FLOOR } = await import("../src/trades/market.js");
    expect(GROUP_FLOOR).toMatchObject({ OL: 7, DL: 7, LB: 5, DB: 8, WR: 5, QB: 2, RB: 3, TE: 2, K: 1 });
    const line = (["LT", "LT", "LG", "LG", "C", "RG", "RG", "RT"] as Position[]).map((pos, i) => player(`ol${i}`, pos, 60, 25, 3, teamId("D1")));
    expect(canSpare(line, "LG")).toBe(true); // eight, the floor seven
    const hurt = { ...line[0]!, condition: { ...line[0]!.condition, injury: { kind: "x", weeksRemaining: 3, playable: false } } } as unknown as PlayerState;
    expect(canSpare([hurt, ...line.slice(1)], "LG")).toBe(false); // seven able to play
    expect(canSpare(line, "RT")).toBe(false); // his position's last man
    // The user's own talks: a team already under the floor may still deal at another position's spare.
    expect(canSpare(line.slice(0, 6), "LT", 1, false)).toBe(true);
    expect(canSpare(line.slice(0, 7), "LT", 1, false)).toBe(false);
  });
});

describe("the side a team fields when it deals (the walk's lineup test)", () => {
  // The draft thread's crash (2026-12-19): a team with no right guard played its backup center there,
  // traded him (two centers and eight linemen, so `canSpare` let him go) and could not field a side that
  // week. The walk's lineup test fills each spot from the men who can play it; this one stands in for its
  // interior line: the center and both guards, each from the centers and guards.
  const INTERIOR = new Set<string>(["C", "LG", "RG"]);
  const interior = (team: Team, available: ReadonlySet<string>): Position | undefined =>
    Object.entries(team.depthChart).flatMap(([pos, ids]) => (INTERIOR.has(pos) ? ids ?? [] : []))
      .filter((id) => available.has(String(id))).length >= 3 ? undefined : "RG";
  const T = teamId("S1"), U = teamId("S2");
  const line = (["LT", "LT", "LT", "LG", "C", "C", "RT", "RT"] as Position[]).map((pos, i) => player(`s${i}`, pos, 60, 25, 3, T));
  const backupC = line[5]!;
  const guard = player("u-rg", "RG", 60, 25, 3, U);
  const teamOf = (men: readonly PlayerState[], id: TeamId): Team => {
    const depthChart: Team["depthChart"] = {};
    for (const p of men) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...league.teams[0]!, id, roster: men.map((p) => p.bio.id), depthChart };
  };
  const ctxOf = (teams: Team[], unfilled?: typeof interior) => ({
    people: { teams }, byId: new Map([...line, guard].map((p) => [String(p.bio.id), p])), ...(unfilled ? { unfilled } : {}),
  }) as unknown as MarketContext;

  it("keeps a backup center playing guard for a side with no right guard, whom the counts by position would let go", async () => {
    const { canSpare } = await import("../src/trades/market.js");
    const t = teamOf(line, T);
    expect(canSpare(line, "C")).toBe(true); // two centers, eight linemen
    const out = new Set([String(backupC.bio.id)]);
    expect(keepsSide(t, out, [], ctxOf([t], interior))).toBe(false);
    expect(keepsSide(t, out, [], ctxOf([t]))).toBe(true); // no lineup test: the counts alone
    expect(keepsSide(t, out, [guard], ctxOf([t], interior))).toBe(true); // a right guard comes back
    expect(keepsSide(t, new Set([String(line[0]!.bio.id)]), [], ctxOf([t], interior))).toBe(true); // a tackle he can spare
  });

  it("asks every team that sends a man, but the one skipped (the user's own), and leaves a team already short as it is", () => {
    const t = teamOf(line, T), u = teamOf([guard], U);
    const c = ctxOf([t, u], interior);
    const pieces: TradePiece[] = [{ kind: "PLAYER", player: backupC.bio.id, from: T, to: U }];
    expect(sidesHold(pieces, c)).toBe(false);
    expect(sidesHold(pieces, c, T)).toBe(true); // the user's own team, at the GM's desk: the user's call
    // A swap: the right guard comes back, and the other side (one man, no side today) loses nothing by the test.
    expect(sidesHold([...pieces, { kind: "PLAYER", player: guard.bio.id, from: U, to: T }], c)).toBe(true);
    expect(sidesHold([{ kind: "PICK", draft: 2027, round: 3, originalTeam: T, pickKind: "REGULAR", from: T, to: U }], c)).toBe(true);
    const short = teamOf(line.filter((p) => p.bio.position !== "LG"), T); // two centers only: no side today
    expect(keepsSide(short, new Set([String(backupC.bio.id)]), [], ctxOf([short], interior))).toBe(true);
  });

  it("never lets go, at a full roster, a man its side cannot do without", () => {
    const base = startingPeople();
    const A = base.teams[0]!, B = base.teams[1]!;
    // Team A has no right guard (its two right guards and its second left guard play tackle), and its
    // backup center, who plays guard, is its lowest man.
    const moved = new Map<string, Position>([[`${String(A.id)}-RG-0`, "LT"], [`${String(A.id)}-RG-1`, "RT"], [`${String(A.id)}-LG-1`, "LT"]]);
    const backup = `${String(A.id)}-C-1`;
    const players = base.players.map((p) => {
      const id = String(p.bio.id);
      const to = moved.get(id);
      if (to) return { ...p, bio: { ...p.bio, position: to } };
      return id === backup ? { ...p, attributes: { ...p.attributes, values: { ovr: 1 } } } : p;
    });
    const depthChart: Team["depthChart"] = {};
    for (const id of A.roster) (depthChart[players.find((x) => x.bio.id === id)!.bio.position] ??= []).push(id);
    const people: LeaguePeople = { ...base, players, teams: base.teams.map((t) => (t.id === A.id ? { ...t, depthChart } : t)) };
    // In the season (a 53-man limit), A takes one of B's receivers and goes one over (with the cap's room
    // doubled: this made-up league's rosters are priced over the real cap).
    const at: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 3, day: 2 };
    const pieces: TradePiece[] = [{ kind: "PLAYER", player: playerId(`${String(B.id)}-WR-5`), from: B.id, to: A.id }];
    const roomy = (season: number) => 2 * cap(season);
    const after = (unfilled?: typeof interior) => {
      const c = marketContext({ rate, cap: roomy, ...(unfilled ? { unfilled } : {}) }, aheadView(rate, aheadOptionsOf({})), classReads(undefined, rate), people,
        { at, season: 2026, seed: "release", rules: DEFAULT_LEAGUE_RULES });
      expect(executeDeal(pieces, tradeId("release-1"), c, [])).toBe(true);
      return c.people.teams.find((t) => t.id === A.id)!;
    };
    const plain = after();
    expect(plain.roster).toHaveLength(53);
    expect(plain.roster.map(String)).not.toContain(backup); // by the counts, the lowest man he could spare
    const kept = after(interior);
    expect(kept.roster).toHaveLength(53);
    expect(kept.roster.map(String)).toContain(backup);
  });

  it("changes nothing in a walk when every side holds; a test that wants every man keeps each team at 53", () => {
    let asked = 0;
    const neutral = runSeason({ league, season: 2026, seed: "s", resolve: fake, people: people0, trades: { rate, cap, unfilled: () => { asked++; return undefined; } } });
    expect(asked).toBeGreaterThan(0);
    expect(neutral.events).toEqual(r1.events);
    // Without the test, a team that sold a man for picks ends the season short (nobody signs here).
    expect(people.teams.some((t) => t.roster.length < 53)).toBe(true);
    // With a test that wants all 53, a team deals a man only for a man back, or from a roster over 53.
    const full = runSeason({ league, season: 2026, seed: "s", resolve: fake, people: people0, trades: { rate, cap, unfilled: (_t, available) => (available.size < 53 ? "QB" : undefined) } });
    expect(full.people!.teams.every((t) => t.roster.length >= 53)).toBe(true);
  });
});

describe("player swaps (step 7)", () => {
  // Real: 7.3 trades a year send a man each way (2016-25). A buying team may send one of its own men
  // back; the test walk's few in-season deals make one now and then, so three seeds are pooled.
  const walks = ["a", "c", "d"].map((seed) => run(seed).events.map((e) => e.event));
  const swaps = walks.flatMap((evs) => evs.filter((e): e is Extract<FranchiseEvent, { type: "TRADE_EXECUTED" }> => {
    if (e.type !== "TRADE_EXECUTED") return false;
    const men = (e.payload.pieces ?? []).filter((p) => p.kind === "PLAYER");
    return men.length >= 2 && new Set(men.map((m) => m.to)).size === 2;
  }).map((e) => ({ e, evs })));
  it("happen, and each man passes the physical of the team that gets him", () => {
    expect(swaps.length).toBeGreaterThan(0);
    for (const { e, evs } of swaps) {
      for (const piece of e.payload.pieces!) {
        if (piece.kind !== "PLAYER") continue;
        const read = evs.find((x): x is Extract<FranchiseEvent, { type: "TRADE_PHYSICAL" }> =>
          x.type === "TRADE_PHYSICAL" && x.payload.talk === e.payload.talk && String(x.payload.player) === String(piece.player));
        expect(read?.payload.examiningTeam).toBe(piece.to);
        expect(read?.payload.result).not.toBe("FAIL");
      }
    }
  });
});

describe("picks sent back (step 7)", () => {
  // Real trades of one man with picks, 2016-25: 17.6 a season had picks going the other way too. The team
  // that receives picks may send a later one back to even out the price; three seeds pooled.
  const deals = ["a", "c", "d"].flatMap((seed) => run(seed).events.map((e) => e.event)).filter((e): e is Extract<FranchiseEvent, { type: "TRADE_EXECUTED" }> => {
    if (e.type !== "TRADE_EXECUTED") return false;
    const pieces = e.payload.pieces ?? [];
    const men = pieces.filter((p) => p.kind === "PLAYER");
    const picks = pieces.filter((p) => p.kind === "PICK");
    return men.length === 1 && new Set(picks.map((p) => p.to)).size === 2;
  });
  it("happen, each pick sent back later than the pick it evens out: the same draft's later round, or the next draft's", () => {
    expect(deals.length).toBeGreaterThan(0);
    for (const e of deals) {
      // One pick paid one way, one pick sent back the other, later than the one it evens out.
      const picks = e.payload.pieces!.filter((p): p is Extract<TradePiece, { kind: "PICK" }> => p.kind === "PICK");
      expect(picks).toHaveLength(2);
      const [a, b] = picks as [Extract<TradePiece, { kind: "PICK" }>, Extract<TradePiece, { kind: "PICK" }>];
      const evens = (y: typeof a, x: typeof a) => (y.draft === x.draft && y.round > x.round) || (y.draft === x.draft + 1 && y.round >= x.round);
      expect(evens(b, a) || evens(a, b)).toBe(true);
    }
  });
  it("every deal sends something each way: a team paid to take a man sends a pick back (follow-up)", () => {
    // Real trades of 2016-25: 851 of 853 sent something each way, the other two draft-day rows kept with
    // one side missing. Before, ours paid a pick to move a man 9.3 times a season and got nothing back.
    const all = ["a", "c", "d"].flatMap((seed) => run(seed).events.map((e) => e.event))
      .filter((e): e is Extract<FranchiseEvent, { type: "TRADE_EXECUTED" }> => e.type === "TRADE_EXECUTED");
    expect(all.length).toBeGreaterThan(0);
    for (const e of all) expect(new Set((e.payload.pieces ?? []).map((p) => p.from)).size).toBe(2);
  });
});

describe("the second pick in a package (follow-up)", () => {
  // Real trades of one man for picks, 2016-25: of the 26.4 a season that sent every pick to his old
  // team, 12% sent two; 17.6 a season sent picks both ways. A second pick costs its payer his own
  // worth of the coming draft's last pick on top (`SECOND_PICK`).
  it("costs its payer his own worth of the coming draft's last pick: pick 262 of that draft on his chart", () => {
    const T = league.teams[0]!;
    const c = { drafts: [2027, 2028], rules: DEFAULT_LEAGUE_RULES, landing: () => () => 16, classOf: () => undefined } as unknown as MarketContext;
    const last: DraftPick = { draft: 2027, round: 7, overall: PICK_COUNT, originalTeam: T.id, owner: T.id, kind: "REGULAR" };
    const typical = tradeSide(T, undefined, "s");
    const analytic = { ...typical, style: 85 }, traditional = { ...typical, style: 15 };
    for (const side of [typical, analytic, traditional]) {
      expect(lastPickWorth(side, c)).toBe(pickWorth(side, last, c));
      expect(lastPickWorth(side, c)).toBeGreaterThan(0);
      expect(lastPickWorth(side, c)).toBeLessThan(pickWorth(side, { ...last, overall: 200 }, c));
    }
    expect(lastPickWorth(analytic, c)).not.toBeCloseTo(lastPickWorth(traditional, c), 6); // each GM's own
    expect(SECOND_PICK.lastPicks).toBe(1);
  });
  it("so a man sent for picks alone goes for one pick far more often than two, and picks go both ways more often", () => {
    let one = 0, two = 0, both = 0;
    for (const seed of ["a", "c", "d", "e", "f", "g"]) for (const { event: e } of run(seed).events) {
      if (e.type !== "TRADE_EXECUTED") continue;
      const pieces = e.payload.pieces ?? [];
      const men = pieces.filter((p) => p.kind === "PLAYER"), picks = pieces.filter((p) => p.kind === "PICK");
      if (men.length !== 1 || picks.length === 0) continue;
      if (picks.every((p) => p.to === men[0]!.from)) { if (picks.length === 1) one++; else two++; } else both++;
    }
    // Six seeds of the test walk: 58 for one pick and 13 for two (18%), 38 both ways; with no cost on
    // the second pick, 54 and 26 (33%), 28 both ways.
    expect(two / (one + two)).toBeLessThan(0.25);
    expect(both).toBeGreaterThan(2 * two);
  });
});

describe("what moving a man saves his team over cutting him (step 7 follow-up)", () => {
  const capNow = cap(2026);
  const at = (phase: CalendarStamp["phase"], week = 1): CalendarStamp => ({ season: 2026, phase, week, day: 1 });
  const deal = (guaranteedYears: number) => veteranContract({
    player: playerId("cut-1"), team: teamId("T01"), season: 2026, signedAt: signed, apy: 2_000_000, years: 2, bonusShare: 0.2,
    guaranteedYears, minimum: (i) => minimumSalary(2026 + i, 4 + i, cap),
  });
  const ctx = (when: CalendarStamp) => ({ at: when, rules: DEFAULT_LEAGUE_RULES, cap: capNow });
  it("is nothing for a man with no salary guaranteed before the season: a cut costs his team no more", () => {
    expect(savingOverCut(deal(0), ctx(at("TRAINING_CAMP")))).toBe(0);
  });
  it("is his guaranteed salary before the season, and the rest of this season's pay in it (a cut costs the whole season)", () => {
    const k = deal(1);
    const base = k.years[0]!.baseSalary;
    expect(savingOverCut(k, ctx(at("TRAINING_CAMP")))).toBeCloseTo(toPickUnits(base, capNow), 12);
    // Week 10 of 18: nine weekly cheques left.
    expect(savingOverCut(k, ctx(at("REGULAR_SEASON", 10)))).toBeCloseTo(toPickUnits(base * 9 / 18, capNow), 12);
    // His bonus shares stay with his team either way, so they are no saving.
    expect(savingOverCut(deal(0), ctx(at("REGULAR_SEASON", 10)))).toBeCloseTo(toPickUnits(deal(0).years[0]!.baseSalary * 9 / 18, capNow), 12);
  });
});

describe("past the CBA's last season (step 7: the ten-season check stopped there)", () => {
  it("the buyers price the street's men at a minimum grown with the cap, through the league year after 2030", () => {
    // Season 2030's offseason is league year 2031, whose minimum needs the cap (ADR-085). Before, the
    // street's price asked for 2031's minimum without the cap and the walk threw in its fifth season.
    const late = startingPeople(2030, 40);
    const r = runSeason({ league, season: 2030, seed: "late", resolve: fake, people: late, through: "YEAR", trades: { rate, cap } });
    expect(r.events.some((e) => e.event.type === "TRADE_EXECUTED" && e.at.season === 2030 && e.at.phase.startsWith("OFF_"))).toBe(true);
  });
});
