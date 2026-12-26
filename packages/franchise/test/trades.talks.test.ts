import { describe, it, expect } from "vitest";
import {
  createRng, playerId, tradeId, DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type FranchiseEvent, type PlayerContract, type PlayerState, type Position, type Team, type TeamId,
  type TeamStance, type TradePiece,
} from "@ff/contracts";
import {
  buildLeague, veteranContract, minimumSalary, capForecast, liveIn,
  tradeDesk, talkUpkeep, patienceOf, callWeight, bookOf, withBook, addDays, USER_TALKS, holdForCoach, openToUser,
  marketContext, marketDay, aheadView, aheadOptionsOf, classReads, dealWorth, heldPicks, tradeableMen,
  makeSave, readSave, peopleFromSave, emptyMemory, emptyPersonalityMemory,
  type DeskResult, type LeaguePeople, type MarketDay, type TalkRecord, type UserSeat,
} from "../src/index.js";
import { WANTED, type Rate } from "../src/draft/board.js";

// ADR-095 step 6a: the user's talks, on the made-up league of step 5a's tests (one rating, `ovr`).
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
const rules = DEFAULT_LEAGUE_RULES;

/** 53 a team on deals priced by rating; the first eight teams sell, the next eight buy, the rest hold. */
function startingPeople(): LeaguePeople {
  const players: PlayerState[] = [];
  const contracts: PlayerContract[] = [];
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
      const apy = Math.max(minimumSalary(2026, cs), Math.round(25_000 * Math.max(0, ovr - 52) ** 2 * (pos === "QB" ? 2.5 : 1)));
      const years = 1 + rng.int(0, 3);
      contracts.push(veteranContract({ player: p.bio.id, team: t.id, season: 2026, signedAt: signed, apy, years, bonusShare: 0.2, guaranteedYears: 1, minimum: (i) => minimumSalary(2026 + i, cs + i) }));
    }
    for (const pos of POSITIONS) depthChart[pos]!.sort((a, b) => rate(players.find((p) => p.bio.id === b)!) - rate(players.find((p) => p.bio.id === a)!));
    const stance: TeamStance = ti < 8 ? "SELL" : ti < 16 ? "BUY" : "HOLD";
    return { ...t, roster, depthChart, stance };
  });
  return { teams, players, picks: [], classes: [], freeAgents: [], contracts, deadMoney: [] };
}

const people0 = startingPeople();
const at: CalendarStamp = { season: 2026, phase: "REGULAR_SEASON", week: 3, day: 2 };
const dayAt = (s: CalendarStamp): MarketDay => ({ at: s, season: s.season, seed: "desk", rules });
const day = dayAt(at);
const U = people0.teams[10]!; // the user's team (a buyer)
const P = people0.teams[2]!; // a seller
const gmSeat: UserSeat = { team: U.id, gm: true };
const coachSeat: UserSeat = { team: U.id, gm: false };
const desk = tradeDesk({ rate, cap, user: gmSeat });

/** A context to weigh deals by, as the desk does on `day`. */
const weigh = (people: LeaguePeople = people0, seat?: UserSeat) =>
  marketContext({ rate, cap, ...(seat ? { user: seat } : {}) }, aheadView(rate, aheadOptionsOf({})), classReads(undefined, rate), people, day);
const c0 = weigh();
const sideP = c0.sideOf(P);
const manPiece = (m: PlayerState, from: Team = P, to: Team = U): TradePiece => ({ kind: "PLAYER", player: m.bio.id, from: from.id, to: to.id });
const userPicks = heldPicks(U.id, people0, c0.drafts, 7).map((p): TradePiece => ({
  kind: "PICK", draft: p.draft, round: p.round, originalTeam: p.originalTeam, pickKind: p.kind, from: U.id, to: P.id,
}));
/** P's men it can deal, most valued by P first (what keeping each is worth to it). */
const men = tradeableMen(P, c0).map((m) => ({ m, give: dealWorth(sideP, [manPiece(m)], c0).give })).sort((a, b) => b.give - a.give);
const prized = men[0]!.m;
const draftOf = (p: TradePiece): number => (p.kind === "PICK" ? p.draft : 0);
/** The user's seventh-round pick in the furthest draft: next to nothing. */
const latestPick = userPicks.filter((p) => p.kind === "PICK" && p.round === 7).sort((a, b) => draftOf(b) - draftOf(a))[0]!;
const talkOf = (r: DeskResult): TalkRecord => {
  if (r.reply.kind !== "TALK") throw new Error(`refused: ${r.reply.why}`);
  return r.reply.talk;
};
const ofType = <T extends FranchiseEvent["type"]>(events: readonly FranchiseEvent[], type: T) =>
  events.filter((e) => e.type === type) as Extract<FranchiseEvent, { type: T }>[];
const lowballFor = (m: PlayerState) => desk.call(people0, day, { kind: "OFFER", to: P.id, pieces: [manPiece(m), latestPick] });

describe("the user calls a team (ADR-095 step 6a, the GM's seat)", () => {
  it("asking the price for a man gets the team's price, and taking it makes the trade", () => {
    expect(men[0]!.give).toBeGreaterThan(0);
    const target = men[2]!.m;
    const asked = desk.call(people0, day, { kind: "CALL", to: P.id, about: [manPiece(target)] });
    const priced = talkOf(asked);
    expect(priced.stage).toBe("ASKING_PRICE");
    expect(priced.offer!.by).toBe(P.id);
    expect(priced.offer!.pieces.some((p) => p.kind === "PLAYER" && p.player === target.bio.id)).toBe(true);
    // Good for the team by its own eyes: its price is at or over even.
    const w = dealWorth(sideP, priced.offer!.pieces, c0);
    expect(w.get - w.give).toBeGreaterThanOrEqual(0);
    expect(ofType(asked.events, "TRADE_OFFER")[0]!.payload.reasons!.length).toBeGreaterThan(0);

    let taken = desk.answer(asked.people, day, { kind: "ACCEPT", talk: priced.id });
    // The user's own staff may find a concern: the user keeps the deal anyway.
    if (talkOf(taken).stage === "PHYSICAL") taken = desk.answer(taken.people, day, { kind: "ACCEPT", talk: priced.id });
    expect(talkOf(taken).stage).toBe("DONE");
    const after = taken.people;
    expect(after.teams.find((t) => t.id === U.id)!.roster).toContain(target.bio.id);
    expect(after.teams.find((t) => t.id === P.id)!.roster).not.toContain(target.bio.id);
    const live = (after.contracts ?? []).filter((k) => k.player === target.bio.id && !k.ended && liveIn(k, 2026));
    expect(live.map((k) => k.team)).toEqual([U.id]);
    for (const p of priced.offer!.pieces) {
      if (p.kind !== "PICK") continue;
      const listed = after.picks.find((x) => x.draft === p.draft && x.round === p.round && x.originalTeam === p.originalTeam);
      expect(listed?.owner).toBe(p.to);
    }
    const all = [...asked.events, ...taken.events];
    expect(ofType(all, "TRADE_EXECUTED")).toHaveLength(1);
    expect(ofType(all, "TRADE_EXECUTED")[0]!.payload.talk).toBe(priced.id);
  });

  it("a lowball ends the talk: the GM hangs up, and the news is told (X6)", () => {
    const r = lowballFor(prized);
    const t = talkOf(r);
    expect(t.stage).toBe("ENDED");
    expect(t.ended).toEqual({ by: P.id, reason: "LOWBALL", at });
    expect(ofType(r.events, "TRADE_EXECUTED")).toHaveLength(0);
    expect(ofType(r.events, "TRADE_TALKS_ENDED").map((e) => e.payload)).toEqual([{ talk: t.id, teams: [U.id, P.id], by: P.id, reason: "LOWBALL" }]);
  });

  it("a short offer gets a counter the team would take, and the man stays in it", () => {
    // An offer worth 65-95% of what the team asks (one or two of the user's picks for the man).
    const target = men[1]!.m;
    const sets: TradePiece[][] = [
      ...userPicks.map((p) => [manPiece(target), p]),
      ...userPicks.flatMap((p, i) => userPicks.slice(i + 1).map((q) => [manPiece(target), p, q])),
    ];
    const short = sets.find((s) => { const w = dealWorth(sideP, s, c0); return w.get > 0.65 * w.give && w.get < 0.95 * w.give; });
    expect(short).toBeDefined();
    const r = desk.call(people0, day, { kind: "OFFER", to: P.id, pieces: short! });
    const t = talkOf(r);
    expect(t.stage).toBe("OFFER");
    expect(t.offer!.by).toBe(P.id);
    expect(t.rounds).toBe(2);
    expect(t.offer!.pieces.some((p) => p.kind === "PLAYER" && p.player === target.bio.id)).toBe(true);
    const w = dealWorth(sideP, t.offer!.pieces, c0);
    expect(w.get - w.give).toBeGreaterThanOrEqual(0);
    expect(ofType(r.events, "TRADE_OFFER").map((e) => e.payload.counter)).toEqual([false, true]);
  });

  it("three lowballs in four weeks: that GM takes none of the user's calls for two weeks", () => {
    let people = people0;
    for (let i = 0; i < USER_TALKS.lowballsToFreeze; i++) {
      const r = desk.call(people, day, { kind: "OFFER", to: P.id, pieces: [manPiece(men[i]!.m), latestPick] });
      expect(talkOf(r).ended?.reason).toBe("LOWBALL");
      people = r.people;
    }
    const until = addDays(at, USER_TALKS.freezeDays, rules);
    const p = patienceOf(bookOf(people), P.id, U.id, at, rules);
    expect(p).toEqual({ lowballs: 3, frozenUntil: until, deals: 0 });
    expect(callWeight(p)).toBe(0);
    expect(desk.call(people, day, { kind: "CALL", to: P.id, about: [manPiece(prized)] }).reply).toEqual({ kind: "REFUSED", why: "NOT_TAKING_CALLS", until });
    // Other teams still take them, and he does again once the two weeks are out.
    const other = people0.teams[3]!;
    const theirs = tradeableMen(other, c0)[0]!;
    expect(desk.call(people, day, { kind: "CALL", to: other.id, about: [manPiece(theirs, other)] }).reply.kind).toBe("TALK");
    const later = dayAt(addDays(at, USER_TALKS.freezeDays + 1, rules));
    expect(desk.call(people, later, { kind: "CALL", to: P.id, about: [manPiece(prized)] }).reply.kind).toBe("TALK");
    expect(callWeight(patienceOf(bookOf(people), P.id, U.id, later.at, rules))).toBe(1);
  });

  it("a deal done lately makes that GM likelier to call", () => {
    const done: TalkRecord = {
      id: tradeId("done-1"), teams: [U.id, P.id], openedBy: U.id, openedAt: at, direction: "BUYING_PLAYER", about: [],
      stage: "DONE", rounds: 2, lastAt: at,
    };
    const p = patienceOf({ talks: [done], physicals: [], findings: [] }, P.id, U.id, at, rules);
    expect(p.deals).toBe(1);
    expect(callWeight(p)).toBe(1 + USER_TALKS.fairDeal);
    // Eight weeks on, it is forgotten.
    expect(patienceOf({ talks: [done], physicals: [], findings: [] }, P.id, U.id, addDays(at, USER_TALKS.keepDays + 1, rules), rules).deals).toBe(0);
  });

  it("refuses what the league would refuse", () => {
    const refused = (people: LeaguePeople, pieces: TradePiece[], d: MarketDay = day) => {
      const r = desk.call(people, d, { kind: "OFFER", to: P.id, pieces });
      return r.reply.kind === "REFUSED" ? r.reply.why : undefined;
    };
    // A pick the user's team does not hold.
    expect(refused(people0, [manPiece(prized), { ...latestPick, originalTeam: P.id } as TradePiece])).toBe("BAD_PIECES");
    // A deal that sends nothing back: every real trade of 2016-25 sent something each way (step 7 follow-up).
    expect(refused(people0, [latestPick])).toBe("BAD_PIECES");
    expect(refused(people0, [manPiece(prized)])).toBe("BAD_PIECES");
    // A man with a no-trade clause.
    const clause = { ...people0, contracts: people0.contracts!.map((k) => (k.player === prized.bio.id ? { ...k, noTradeClause: true } : k)) };
    expect(refused(clause, [manPiece(prized), latestPick])).toBe("NO_TRADE_CLAUSE");
    // A man whose president has said he is not for trade (ADR-105 §10.2), there and on no other team.
    const kept = (team: string): LeaguePeople => ({ ...people0, playerMemory: { ...emptyMemory(), ...people0.playerMemory, personality: { ...emptyPersonalityMemory(), kept: { [String(prized.bio.id)]: team } } } });
    expect(refused(kept(String(P.id)), [manPiece(prized), latestPick])).toBe("NOT_FOR_TRADE");
    expect(refused(kept(String(U.id)), [manPiece(prized), latestPick])).not.toBe("NOT_FOR_TRADE");
    // A team's only kicker: it could not field a lineup.
    const kicker = people0.players.find((p) => p.teamId === P.id && p.bio.position === "K")!;
    expect(refused(people0, [manPiece(kicker), latestPick])).toBe("LINEUP");
    // After the deadline, and on draft day (it waits for the draft-day screen).
    expect(refused(people0, [manPiece(prized), latestPick], dayAt({ season: 2026, phase: "REGULAR_SEASON", week: 12, day: 2 }))).toBe("WINDOW_CLOSED");
    expect(refused(people0, [manPiece(prized), latestPick], dayAt({ season: 2027, phase: "OFF_DRAFT", week: 3, day: 4 }))).toBe("DRAFT_DAY");
    // One talk with a team at a time.
    const open = desk.call(people0, day, { kind: "CALL", to: P.id, about: [manPiece(men[3]!.m)] });
    expect(talkOf(open).stage).toBe("ASKING_PRICE");
    expect(refused(open.people, [manPiece(prized), latestPick])).toBe("TALK_OPEN");
  });
});

describe("talks over the days (Q3 a)", () => {
  const asked = desk.call(people0, day, { kind: "CALL", to: P.id, about: [manPiece(men[3]!.m)] });
  const id = talkOf(asked).id;
  const stateOf = (people: LeaguePeople) => bookOf(people).talks.find((t) => t.id === id)!;

  it("an offer to the user stands three days, then lapses", () => {
    expect(talkUpkeep(asked.people, addDays(at, USER_TALKS.standsDays, rules), rules)).toBeUndefined();
    const lapsed = talkUpkeep(asked.people, addDays(at, USER_TALKS.standsDays + 1, rules), rules)!;
    expect(stateOf(lapsed.people).ended?.reason).toBe("EXPIRED");
    // Neither side ended it: the news names no team.
    expect(ofType(lapsed.events, "TRADE_TALKS_ENDED").map((e) => e.payload)).toEqual([{ talk: id, teams: [U.id, P.id], reason: "EXPIRED" }]);
  });

  it("the window's close ends every open talk", () => {
    const shut = talkUpkeep(asked.people, { season: 2026, phase: "REGULAR_SEASON", week: 12, day: 1 }, rules)!;
    expect(stateOf(shut.people).ended?.reason).toBe("WINDOW_CLOSED");
  });

  it("a talk whose man went elsewhere ends", () => {
    const gone = { ...asked.people, contracts: asked.people.contracts!.map((k) => (k.player === men[3]!.m.bio.id ? { ...k, team: people0.teams[5]!.id } : k)) };
    const ended = talkUpkeep(gone, addDays(at, 1, rules), rules)!;
    expect(stateOf(ended.people).ended?.reason).toBe("NO_DEAL");
  });

  it("ended talks are dropped after eight weeks", () => {
    const lapsed = talkUpkeep(asked.people, addDays(at, USER_TALKS.standsDays + 1, rules), rules)!;
    const dropped = talkUpkeep(lapsed.people, addDays(at, USER_TALKS.standsDays + 2 + USER_TALKS.keepDays, rules), rules)!;
    expect(bookOf(dropped.people).talks).toHaveLength(0);
    expect(dropped.people.trades).toBeUndefined();
  });

  it("the book rides in the save, with how each talk ended (X6), so a GM's patience carries over", () => {
    const lapsed = talkUpkeep(asked.people, addDays(at, USER_TALKS.standsDays + 1, rules), rules)!.people;
    const both = desk.call(lapsed, day, { kind: "CALL", to: people0.teams[4]!.id, about: [manPiece(tradeableMen(people0.teams[4]!, c0)[0]!, people0.teams[4]!)] }).people;
    const camp = { season: 2026, phase: "TRAINING_CAMP" as const, week: 1, day: 1 };
    const save = makeSave({ league, calendar: camp, season: null, createdBy: "test", trades: bookOf(both) });
    const book = peopleFromSave(readSave(JSON.parse(JSON.stringify(save))).save).trades!;
    expect(book).toEqual(bookOf(both));
    expect(book.talks.find((t) => t.id === id)!.ended).toEqual({ reason: "EXPIRED", at: addDays(at, USER_TALKS.standsDays + 1, rules) });
    // Three lowballs saved and loaded still keep that GM from taking the user's calls.
    let people = people0;
    for (let i = 0; i < USER_TALKS.lowballsToFreeze; i++) {
      people = desk.call(people, day, { kind: "OFFER", to: P.id, pieces: [manPiece(men[i]!.m), latestPick] }).people;
    }
    const reloaded = peopleFromSave(readSave(JSON.parse(JSON.stringify(makeSave({ league, calendar: camp, season: null, createdBy: "test", trades: bookOf(people) })))).save);
    expect(desk.call({ ...people0, trades: reloaded.trades! }, day, { kind: "CALL", to: P.id, about: [manPiece(prized)] }).reply.kind).toBe("REFUSED");
    expect(makeSave({ league, calendar: camp, season: null, createdBy: "test" }).world.trades).toBeUndefined();
  });
});

describe("the market with the user at the GM's desk", () => {
  const c = weigh(people0, gmSeat);
  c.toUser = (call, r, events) => openToUser(c, gmSeat, call, r, events);
  const events = marketDay(c, createRng("market", "gm"), 80);

  it("computer GMs ring the user instead of trading for the user's team", () => {
    const calls = ofType(events, "TRADE_CALL").filter((e) => e.payload.to === U.id);
    expect(calls.length).toBeGreaterThan(0);
    expect(ofType(events, "TRADE_CALL").some((e) => e.payload.from === U.id)).toBe(false);
    expect(ofType(events, "TRADE_EXECUTED").some((e) => e.payload.teams.includes(U.id))).toBe(false);
    // Each call is a talk waiting on the user, one a team, and never more than six at once.
    const open = bookOf(c.people).talks.filter((t) => t.stage === "CALL" || t.stage === "OFFER");
    expect(open.length).toBe(calls.length);
    expect(open.length).toBeLessThanOrEqual(USER_TALKS.openCalls);
    expect(new Set(open.map((t) => t.openedBy)).size).toBe(open.length);
    // Some lead with a full offer (`tradeStyle`), which the user can take at the desk.
    for (const t of open) expect(desk.talks(c.people, rules).find((v) => v.talk.id === t.id)?.yourTurn).toBe(true);
  });

  it("a GM not taking the user's calls never rings", () => {
    const X = people0.teams.find((t) => t.stance === "SELL" && t.id !== P.id)!;
    const low = (i: number): TalkRecord => ({
      id: tradeId(`low-${i}`), teams: [U.id, X.id], openedBy: U.id, openedAt: at, direction: "BUYING_PLAYER", about: [],
      stage: "ENDED", rounds: 1, lastAt: at, ended: { by: X.id, reason: "LOWBALL", at },
    });
    const frozen = withBook(people0, { talks: [low(1), low(2), low(3)], physicals: [], findings: [] });
    const cf = weigh(frozen, gmSeat);
    cf.toUser = (call, r, ev) => openToUser(cf, gmSeat, call, r, ev);
    const ev = marketDay(cf, createRng("market", "gm"), 80);
    expect(ofType(ev, "TRADE_CALL").some((e) => e.payload.from === X.id && e.payload.to === U.id)).toBe(false);
  });
});

describe("the coach's seat alone (Q4 b): the computer GM asks first", () => {
  const c = weigh(people0, coachSeat);
  c.holdForCoach = (deal, ev) => holdForCoach(c, coachSeat, deal, ev);
  const events = marketDay(c, createRng("market", "coach"), 80);
  const held = bookOf(c.people).talks.filter((t) => t.stage === "AGREED");
  const coachDesk = tradeDesk({ rate, cap, user: coachSeat });

  it("holds each deal of the user's team for a yes, and makes none of them alone", () => {
    expect(held.length).toBeGreaterThan(0);
    expect(ofType(events, "TRADE_EXECUTED").some((e) => e.payload.teams.includes(U.id))).toBe(false);
    for (const t of held) {
      expect(t.teams).toContain(U.id);
      expect(coachDesk.talks(c.people, rules).find((v) => v.talk.id === t.id)?.yourTurn).toBe(true);
    }
    // The coach does not trade from the desk.
    expect(coachDesk.call(people0, day, { kind: "CALL", to: P.id, about: [manPiece(prized)] }).reply).toEqual({ kind: "REFUSED", why: "NOT_YOUR_SEAT" });
  });

  it("an approved deal is made; a vetoed one ends", () => {
    const t = held[0]!;
    const yes = coachDesk.answer(c.people, day, { kind: "APPROVE", talk: t.id });
    expect(talkOf(yes).stage).toBe("DONE");
    expect(ofType(yes.events, "TRADE_EXECUTED").map((e) => e.payload.talk)).toEqual([t.id]);
    const no = coachDesk.answer(c.people, day, { kind: "VETO", talk: t.id });
    expect(talkOf(no).ended).toEqual({ by: U.id, reason: "VETOED", at });
    expect(ofType(no.events, "TRADE_EXECUTED")).toHaveLength(0);
    expect(ofType(no.events, "TRADE_TALKS_ENDED").map((e) => e.payload.reason)).toEqual(["VETOED"]);
    // The GM's seat answers are not the coach's.
    expect(coachDesk.answer(c.people, day, { kind: "ACCEPT", talk: t.id }).reply).toEqual({ kind: "REFUSED", why: "NOT_YOUR_SEAT" });
  });
});
