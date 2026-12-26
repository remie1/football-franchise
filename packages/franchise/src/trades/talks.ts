/**
 * ADR-095 step 6a: the user's trade desk (§8, owner's answers 2026-12-18: Q1 a, Q2 a, Q3 a, Q4 b).
 *
 * With the GM's seat the user trades for the team:
 * - Computer GMs ring the user (`openToUser`, from the market's calls, step 5a): about one of the user's
 *   men or one of theirs, which way they lean, and, as often as each GM's `tradeStyle` says, a full
 *   offer ready, with reasons in plain words and never numbers.
 * - The user calls any team (`call`): to ask its price for a man or a pick, or with a full offer,
 *   players and picks either way.
 * - The user answers (`answer`): accept, counter, ask the price, or decline.
 * - The computer side weighs every proposal by its own eyes, exactly as it weighs another computer
 *   team's (Q1 a): its surplus for each man (§3), its GM's chart for each pick (§4), his biases and
 *   style. Good for it: it agrees. Short: it counters, adjusting picks only (30% over even, then 10%,
 *   then even, as in step 5a), until seven offers in all. Under `lowballShare` of what it asks: its GM
 *   hangs up, and three of those in four weeks stop him taking the user's calls for two weeks (Q2 a,
 *   `book.ts`).
 * - An agreed deal goes to the physicals: the receiving teams' strength staffs read each man. A
 *   computer team failing a man voids the deal; its concern takes 15% off him and it asks for new terms
 *   (or voids). The user's own staff's concern is the user's to weigh: keep the deal or walk away.
 * - Offers to the user stand three days; the window's close ends everything open (Q3 a).
 *
 * With the coach's seat alone, the team's computer GM trades as any GM does, but brings each agreed
 * deal to the user first (Q4 b): the user approves it, or vetoes it, which costs a point of the GM's
 * view of the user (ADR-084's "overrule the GM's advice on a roster move").
 *
 * Each talk that ends with no trade is told (X6's `TRADE_TALKS_ENDED`) and kept with how it ended.
 *
 * Not yet: trades during the draft itself (they wait for the draft-day screen), and conditional picks.
 */
import {
  compareStamps, createRng, tradeId, type CalendarStamp, type DraftPick, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerState,
  type Rng, type Team, type TeamId, type TradeId, type TradePiece, type TradeReason,
} from "@ff/contracts";
import { aheadOptionsOf, aheadView } from "../cap/ahead.js";
import { liveContract } from "../draft/money.js";
import { DRAFT_DAYS } from "../draft/steps.js";
import { hasNotReported } from "../personality/didNotReport.js";
import { applyMove } from "../relationships/ledger.js";
import { isDay, type LeaguePeople } from "../season/people.js";
import { notForTrade } from "../staff/hand.js";
import { rating } from "../staff/ratings.js";
import {
  addDays, bookOf, endTalk, isOpen, openTalkWith, patienceOf, putTalk, standsUntil, talkEndedEvents, talkKey, USER_TALKS, withBook,
  type TalkRecord, type TradeBook, type UserSeat,
} from "./book.js";
import {
  accelerationCost, canSpare, CONCERN_DISCOUNT, COLD_FEET, savingOverCut, dealFits, executeDeal, heldPicks, marketContext, physicalRead, pickTaken, pickWorth, sidesHold,
  streetAlternative,
  TRADE_STREAM, valueTo, type HeldDeal, type MarketContext, type MarketDay, type TradeSide, type TradeStepsConfig, type UserCall,
} from "./market.js";
import { classReads } from "./reads.js";
import { tradeStyleOf } from "./style.js";
import { tradeableDrafts, tradeWindowOpen } from "./window.js";

/** What the computer side asks above even on each of its turns: 30%, 10%, then even (step 5a's steps). */
const ASK_STEPS = [1.3, 1.1, 1] as const;
/** The least a deal's size is taken as, in pick units, so a near-empty deal has a margin. CHOSEN. */
const MIN_SCALE = 0.002;
/** The most pick changes one counter makes (step 5a: one or two picks a side). */
const MOST_CHANGES = 2;

/** What the user asks for at the desk. */
export type DeskAsk =
  /** Ring a team about pieces (a man or a pick of either side): it answers with its price, or says no. */
  | { kind: "CALL"; to: TeamId; about: TradePiece[] }
  /** Ring a team with a full offer. */
  | { kind: "OFFER"; to: TeamId; pieces: TradePiece[] };

/** The user's answer in an open talk. */
export type DeskAnswer =
  | { kind: "ACCEPT"; talk: TradeId }
  | { kind: "COUNTER"; talk: TradeId; pieces: TradePiece[] }
  | { kind: "ASK_PRICE"; talk: TradeId }
  | { kind: "DECLINE"; talk: TradeId }
  /** The coach's seat alone (Q4 b): the team's computer GM's agreed deal, made or not. */
  | { kind: "APPROVE"; talk: TradeId }
  | { kind: "VETO"; talk: TradeId };

/** Why the desk would not do it, for the screen to say in plain words. */
export type DeskRefusal =
  | "WINDOW_CLOSED" | "DRAFT_DAY" | "NOT_TAKING_CALLS" | "NO_SUCH_TALK" | "NOT_YOUR_TURN" | "NOT_YOUR_SEAT"
  | "TALK_OPEN" | "BAD_PIECES" | "NO_TRADE_CLAUSE" | "NOT_FOR_TRADE" | "LINEUP" | "CAP";

export type DeskReply =
  | { kind: "REFUSED"; why: DeskRefusal; until?: CalendarStamp }
  /** The talk as it stands after the other side's answer: a price, a counter, agreed and waiting, done, or ended. */
  | { kind: "TALK"; talk: TalkRecord };

export interface DeskResult {
  people: LeaguePeople;
  events: FranchiseEvent[];
  reply: DeskReply;
}

/** An open talk with the user's team, whose turn it is, and the last day its latest move stands. */
export interface UserTalkView {
  talk: TalkRecord;
  yourTurn: boolean;
  standsUntil: CalendarStamp;
}

/** Is it the user's move in this talk? */
export function usersTurn(t: TalkRecord, user: UserSeat): boolean {
  if (!isOpen(t)) return false;
  if (t.stage === "AGREED") return !user.gm;
  if (t.stage === "PHYSICAL") return user.gm;
  if (!user.gm) return false;
  if (!t.offer) return t.openedBy !== user.team;
  return t.offer.by !== user.team;
}

/** The open talks with the user's team. */
export function userTalks(people: Pick<LeaguePeople, "trades">, user: UserSeat, rules: MarketDay["rules"]): UserTalkView[] {
  return bookOf(people).talks.filter((t) => isOpen(t) && t.teams.includes(user.team))
    .map((talk) => ({ talk, yourTurn: usersTurn(talk, user), standsUntil: standsUntil(talk, rules) }));
}

const pieceKey = (p: TradePiece): string => (p.kind === "PLAYER"
  ? `P/${String(p.player)}`
  : `K/${p.draft}/${p.round}/${String(p.originalTeam)}/${p.pickKind}`);

const pickKeyOf = (p: { draft: number; round: number; originalTeam: TeamId; kind: string }): string =>
  `K/${p.draft}/${p.round}/${String(p.originalTeam)}/${p.kind}`;

/** A pick piece as the pick it names, with its number once the order is fixed. */
function asPick(p: Extract<TradePiece, { kind: "PICK" }>, c: MarketContext): DraftPick {
  const listed = c.people.picks.find((x) => x.draft === p.draft && x.round === p.round && x.originalTeam === p.originalTeam && x.kind === p.pickKind);
  return {
    draft: p.draft, round: p.round, originalTeam: p.originalTeam, owner: p.from, kind: p.pickKind,
    ...(listed?.overall !== undefined ? { overall: listed.overall } : {}),
  };
}

const pickPiece = (p: DraftPick, from: TeamId, to: TeamId): TradePiece =>
  ({ kind: "PICK", draft: p.draft, round: p.round, originalTeam: p.originalTeam, pickKind: p.kind, from, to });

/** The men a team's strength staff has found a concern with in this book, since `since`. */
function concernsOf(book: TradeBook, team: TeamId, since: CalendarStamp): Set<string> {
  return new Set(book.findings.filter((f) => f.examiningTeam === team && f.result === "CONCERN" && compareStamps(f.at, since) >= 0)
    .map((f) => String(f.player)));
}

/**
 * What a deal is worth to one side by its own eyes, in pick units: what it gets (each man at his
 * surplus to it, less 15% for a man its staff found a concern with; each pick on its chart) and what
 * it gives (each man at his keep value with the bonus money pulled forward, but never under what
 * cutting him would cost; each pick on its chart).
 */
export function dealWorth(side: TradeSide, pieces: readonly TradePiece[], c: MarketContext, concerns: ReadonlySet<string> = new Set()): { get: number; give: number } {
  let get = 0;
  let give = 0;
  for (const p of pieces) {
    if (p.kind === "PLAYER") {
      const man = c.byId.get(String(p.player));
      if (!man) continue;
      if (p.to === side.team.id) {
        const v = valueTo(side, man, c, false) - streetAlternative(side, man.bio.position, c);
        get += concerns.has(String(p.player)) ? v - Math.abs(v) * CONCERN_DISCOUNT : v;
      } else if (p.from === side.team.id) {
        // A man it would rather lose costs it no less than cutting him would (`savingOverCut`; step 7 follow-up).
        const contract = liveContract(c.people.contracts ?? [], p.player, c.at);
        const keep = valueTo(side, man, c, true) + (contract ? accelerationCost(contract, c) : 0);
        give += contract ? Math.max(keep, -savingOverCut(contract, c)) : keep;
      }
    } else {
      if (p.to === side.team.id) get += pickTaken(side, asPick(p, c), c);
      else if (p.from === side.team.id) give += pickWorth(side, asPick(p, c), c);
    }
  }
  return { get, give };
}

/**
 * Can these pieces be traded between `a` and `b` today: each man on the team sending him (on its roster,
 * or on its reserve list as a man who did not report, ADR-105 §4.1) under a live deal, with no no-trade
 * clause and no president's word that he is not for trade (§10.2), each pick held by its sender in a
 * tradeable draft, nothing twice, each team left enough men to field a lineup (and a computer team its side,
 * `sidesHold`), and both under their caps. A deal sends something each way (step 7 follow-up: every real
 * trade of 2016-25 did); `about`, the pieces a call asks about, may not.
 */
export function checkPieces(pieces: readonly TradePiece[], a: TeamId, b: TeamId, c: MarketContext, opts: { about?: boolean } = {}): DeskRefusal | undefined {
  if (pieces.length === 0) return "BAD_PIECES";
  if (!opts.about && new Set(pieces.map((p) => p.from)).size < 2) return "BAD_PIECES";
  const keys = pieces.map(pieceKey);
  if (new Set(keys).size !== keys.length) return "BAD_PIECES";
  const rounds = c.rules.draft?.rounds ?? 7;
  const held = new Map<TeamId, Set<string>>([a, b].map((t) => [t, new Set(heldPicks(t, c.people, c.drafts, rounds).map(pickKeyOf))]));
  const teamOf = new Map(c.people.teams.map((t) => [t.id, t]));
  const lost = new Map<string, number>();
  for (const p of pieces) {
    if (!((p.from === a && p.to === b) || (p.from === b && p.to === a))) return "BAD_PIECES";
    if (p.kind === "PLAYER") {
      const man = c.byId.get(String(p.player));
      const from = teamOf.get(p.from);
      // A man who did not report (ADR-105 §4.1) can be dealt off his team's reserve list.
      const listed = from !== undefined && hasNotReported(from, String(p.player));
      if (!man || man.teamId !== p.from || !(listed || from?.roster.some((id) => String(id) === String(p.player)))) return "BAD_PIECES";
      const k = liveContract(c.people.contracts ?? [], p.player, c.at);
      if (!k || k.team !== p.from) return "BAD_PIECES";
      if (k.noTradeClause === true) return "NO_TRADE_CLAUSE";
      if (notForTrade(c.people.playerMemory?.personality, String(p.player), String(p.from))) return "NOT_FOR_TRADE";
      if (!listed) lost.set(`${String(p.from)}/${man.bio.position}`, (lost.get(`${String(p.from)}/${man.bio.position}`) ?? 0) + 1);
      lost.set(`${String(p.to)}/${man.bio.position}`, (lost.get(`${String(p.to)}/${man.bio.position}`) ?? 0) - 1);
    } else if (!held.get(p.from)?.has(pieceKey(p))) {
      return "BAD_PIECES";
    }
  }
  for (const [key, n] of lost) {
    if (n <= 0) continue;
    const [team, position] = key.split("/") as [string, PlayerState["bio"]["position"]];
    const men = (teamOf.get(team as TeamId)?.roster ?? []).map((id) => c.byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    if (!canSpare(men, position, n, false)) return "LINEUP";
  }
  // No computer GM leaves the side he fields unable to play (`sidesHold`); the user's own team, at the
  // GM's desk, is the user's call.
  if (!sidesHold(pieces, c, c.user?.gm ? c.user.team : undefined)) return "LINEUP";
  return dealFits(pieces, c) ? undefined : "CAP";
}

/**
 * The computer side's proposal around `base`: the men stay as named; picks are added (its own to give,
 * the user's to ask) or taken out, one or two changes, to land its gain just at or over its ask on this
 * turn (`ASK_STEPS[k]` over even), or failing that at even. Undefined if no change of picks gets it
 * to even, or none it finds is a legal deal.
 */
export function proposeAround(cpu: TradeSide, user: Team, base: readonly TradePiece[], k: number, c: MarketContext, concerns?: ReadonlySet<string>): TradePiece[] | undefined {
  const w = dealWorth(cpu, base, c, concerns);
  const gain0 = w.get - w.give;
  const scale = Math.max(Math.abs(w.give), Math.abs(w.get), MIN_SCALE);
  const margin = (ASK_STEPS[Math.min(ASK_STEPS.length - 1, k)]! - 1) * scale;
  const rounds = c.rules.draft?.rounds ?? 7;
  const inBase = new Set(base.map(pieceKey));
  type Change = { remove?: number; add?: TradePiece; delta: number };
  const changes: Change[] = [];
  base.forEach((p, i) => {
    if (p.kind !== "PICK") return;
    const v = pickWorth(cpu, asPick(p, c), c);
    changes.push({ remove: i, delta: p.from === cpu.team.id ? v : -v });
  });
  for (const p of heldPicks(cpu.team.id, c.people, c.drafts, rounds)) {
    const piece = pickPiece(p, cpu.team.id, user.id);
    if (inBase.has(pieceKey(piece))) continue;
    changes.push({ add: piece, delta: -pickWorth(cpu, p, c) });
  }
  for (const p of heldPicks(user.id, c.people, c.drafts, rounds)) {
    const piece = pickPiece(p, user.id, cpu.team.id);
    if (inBase.has(pieceKey(piece))) continue;
    changes.push({ add: piece, delta: pickWorth(cpu, { ...p, owner: user.id }, c) });
  }
  const sets: { picks: number[]; gain: number }[] = [{ picks: [], gain: gain0 }];
  for (let i = 0; i < changes.length; i++) {
    sets.push({ picks: [i], gain: gain0 + changes[i]!.delta });
    if (MOST_CHANGES < 2) continue;
    for (let j = i + 1; j < changes.length; j++) sets.push({ picks: [i, j], gain: gain0 + changes[i]!.delta + changes[j]!.delta });
  }
  const build = (picks: number[]): TradePiece[] => {
    const drop = new Set(picks.map((i) => changes[i]!.remove).filter((x): x is number => x !== undefined));
    return [...base.filter((_, i) => !drop.has(i)), ...picks.map((i) => changes[i]!.add).filter((x): x is TradePiece => x !== undefined)];
  };
  const order = (target: number) => sets.filter((s) => s.gain >= target - 1e-12)
    .sort((a, b) => a.gain - b.gain || a.picks.length - b.picks.length);
  for (const target of margin > 0 ? [margin, 0] : [0]) {
    for (const s of order(target).slice(0, 12)) {
      const pieces = build(s.picks);
      if (pieces.length === 0) continue;
      if (checkPieces(pieces, cpu.team.id, user.id, c) === undefined) return pieces;
    }
  }
  return undefined;
}

/** The computer GM's plain-words reasons for a proposal (never numbers); a weak reader's can mislead. */
function reasonsOf(cpu: TradeSide, pieces: readonly TradePiece[], c: MarketContext, counter: boolean, rng: Rng): TradeReason[] {
  const r: TradeReason[] = [];
  const gets = pieces.some((p) => p.kind === "PLAYER" && p.to === cpu.team.id);
  const gives = pieces.filter((p): p is Extract<TradePiece, { kind: "PLAYER" }> => p.kind === "PLAYER" && p.from === cpu.team.id);
  if (gets && cpu.team.stance === "BUY") r.push("HELP_NOW");
  if (gives.length > 0 && (cpu.team.stance === "SELL" || cpu.team.direction === "REBUILD")) r.push("FUTURE_VALUE");
  if (gives.some((p) => { const man = c.byId.get(String(p.player)); return man !== undefined && valueTo(cpu, man, c, true) < 0; })) r.push("SALARY");
  if (pieces.some((p) => p.kind === "PICK" && p.draft > c.drafts[0]!)) r.push("PICK_TIMING");
  if (counter) r.push("PRICE");
  const out = r.length > 0 ? r : ["FIT" as const];
  // His read of his own reasons: up to 30% of the time at the lowest skill, one is swapped for another.
  const skill = cpu.gm ? (rating(cpu.gm.attributes, "forecasting") + rating(cpu.gm.attributes, "performanceAnalysis")) / 2 : 50;
  if (rng.next() < 0.3 * (1 - Math.max(0, Math.min(100, skill)) / 100)) {
    const all: TradeReason[] = ["HELP_NOW", "FUTURE_VALUE", "SALARY", "PICK_TIMING", "FIT", "PRICE"];
    out[Math.floor(rng.next() * out.length)] = all[Math.floor(rng.next() * all.length)]!;
    return [...new Set(out)];
  }
  return out;
}

const teamIn = (c: MarketContext, id: TeamId): Team | undefined => c.people.teams.find((t) => t.id === id);

/**
 * A computer GM's call that names the user's team (step 5a's call, routed here): a talk opens, with his
 * full offer when he leads with one (`tradeStyle`), else his interest alone. One talk with a team at a
 * time; at most `openCalls` calls waiting on the user; none while that GM is not taking the user's calls.
 */
export function openToUser(c: MarketContext, user: UserSeat, call: UserCall, rng: Rng, events: FranchiseEvent[]): void {
  const book = bookOf(c.people);
  const caller = call.caller;
  if (openTalkWith(book, caller.id, user.team)) return;
  if (book.talks.filter((t) => isOpen(t) && t.teams.includes(user.team) && t.openedBy !== user.team).length >= USER_TALKS.openCalls) return;
  if (patienceOf(book, caller.id, user.team, c.at, c.rules).frozenUntil) return;
  const userTeam = teamIn(c, user.team);
  if (!userTeam) return;
  const cpu = c.sideOf(caller);
  const about: TradePiece[] = [{ kind: "PLAYER", player: call.player.bio.id, from: call.holder.id, to: call.buyer.id }];
  const id = tradeId(talkKey(c.at, `${String(caller.id)}-${call.n}`));
  const leads = rng.next() < tradeStyleOf(cpu.gm, c.seed) / 100;
  const offer = leads ? proposeAround(cpu, userTeam, about, 0, c) : undefined;
  events.push({ type: "TRADE_CALL", payload: { talk: id, from: caller.id, to: user.team, direction: call.direction, about } });
  let reasons: TradeReason[] | undefined;
  if (offer) {
    reasons = reasonsOf(cpu, offer, c, false, rng);
    events.push({ type: "TRADE_OFFER", payload: { talk: id, by: caller.id, pieces: offer, reasons, counter: false } });
  }
  const talk: TalkRecord = {
    id, teams: [caller.id, user.team], openedBy: caller.id, openedAt: c.at, direction: call.direction, about,
    stage: offer ? "OFFER" : "CALL", ...(offer ? { offer: { by: caller.id, pieces: offer, ...(reasons ? { reasons } : {}) } } : {}),
    rounds: offer ? 1 : 0, lastAt: c.at,
  };
  c.people = withBook(c.people, putTalk(book, talk));
}

/**
 * The coach's seat alone (Q4 b): the team's computer GM's agreed deal, held for the user's yes. One held
 * deal with a team at a time: a second agreed while one waits is let go (told as ended with no deal; the
 * GMs may talk again later). Always true: the market makes none of these deals itself.
 */
export function holdForCoach(c: MarketContext, _user: UserSeat, deal: HeldDeal, events: FranchiseEvent[] = []): boolean {
  const book = bookOf(c.people);
  const talk: TalkRecord = {
    id: deal.talk, teams: [deal.caller.id, deal.other.id], openedBy: deal.caller.id, openedAt: c.at, direction: deal.direction,
    about: deal.about, stage: "AGREED", offer: { by: deal.agreedBy, pieces: deal.pieces }, rounds: 1, lastAt: c.at,
  };
  if (openTalkWith(book, deal.caller.id, deal.other.id)) {
    events.push(...talkEndedEvents({ ...talk, stage: "ENDED", ended: { reason: "NO_DEAL", at: c.at } }));
    return true;
  }
  c.people = withBook(c.people, putTalk(book, talk));
  return true;
}

/** Is every piece still where the talk found it (each man with his team, each pick held, in a tradeable draft)? */
export function piecesStand(pieces: readonly TradePiece[], people: LeaguePeople, at: CalendarStamp, rounds: number): boolean {
  const drafts = tradeableDrafts(at);
  for (const p of pieces) {
    if (p.kind === "PLAYER") {
      const k = liveContract(people.contracts ?? [], p.player, at);
      if (!k || k.team !== p.from) return false;
    } else {
      if (!drafts.includes(p.draft)) return false;
      if (!heldPicks(p.from, people, [p.draft], rounds).some((x) => pickKeyOf(x) === pieceKey(p))) return false;
    }
  }
  return true;
}

/**
 * The day's upkeep of the user's talks: the window's close ends every open one, a talk whose latest
 * move has stood its three days lapses, one whose pieces moved elsewhere ends; old ones are dropped.
 */
export function talkUpkeep(people: LeaguePeople, at: CalendarStamp, rules: MarketDay["rules"]): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const start = bookOf(people);
  if (start.talks.length === 0 && start.findings.length === 0) return undefined;
  let book = start;
  const events: FranchiseEvent[] = [];
  const rounds = rules.draft?.rounds ?? 7;
  const open = tradeWindowOpen(at, rules);
  for (const t of start.talks) {
    if (!isOpen(t)) continue;
    if (!open) book = endTalk(book, t, "WINDOW_CLOSED", at, undefined, events);
    else if (compareStamps(at, standsUntil(t, rules)) > 0) book = endTalk(book, t, "EXPIRED", at, undefined, events);
    else if (!piecesStand(t.offer?.pieces ?? t.about, people, at, rounds)) book = endTalk(book, t, "NO_DEAL", at, undefined, events);
  }
  const keepFrom = (s: CalendarStamp) => compareStamps(addDays(s, USER_TALKS.keepDays, rules), at) >= 0;
  const talks = book.talks.filter((t) => isOpen(t) || keepFrom(t.lastAt));
  const findings = book.findings.filter((f) => keepFrom(f.at));
  if (talks.length !== book.talks.length || findings.length !== book.findings.length) book = { ...book, talks, findings };
  if (book === start) return undefined;
  return { people: withBook(people, book), events };
}

/** The user's desk for a league: one view ahead and one class read, kept between the user's actions. */
export function tradeDesk(config: TradeStepsConfig & { user: UserSeat }) {
  const user = config.user;
  const ahead = config.ahead ?? aheadView(config.rate, aheadOptionsOf({}));
  const classRead = classReads(config.makeClass, config.rate);
  const contextOf = (people: LeaguePeople, day: MarketDay) => marketContext(config, ahead, classRead, people, day);
  const rngOf = (day: MarketDay, talk: TradeId, round: number) => createRng(day.seed, TRADE_STREAM).fork(`desk/${String(talk)}/${round}`);

  const refuse = (people: LeaguePeople, why: DeskRefusal, until?: CalendarStamp): DeskResult =>
    ({ people, events: [], reply: { kind: "REFUSED", why, ...(until ? { until } : {}) } });
  const closed = (people: LeaguePeople, day: MarketDay): DeskResult | undefined => {
    if (!tradeWindowOpen(day.at, day.rules)) return refuse(people, "WINDOW_CLOSED");
    if (isDay(day.at, DRAFT_DAYS.draft)) return refuse(people, "DRAFT_DAY");
    return undefined;
  };
  const done = (c: MarketContext, talk: TalkRecord, events: FranchiseEvent[]): DeskResult =>
    ({ people: c.people, events, reply: { kind: "TALK", talk: bookOf(c.people).talks.find((t) => t.id === talk.id) ?? talk } });
  const store = (c: MarketContext, talk: TalkRecord) => { c.people = withBook(c.people, putTalk(bookOf(c.people), talk)); };
  const end = (c: MarketContext, talk: TalkRecord, reason: Parameters<typeof endTalk>[2], by: TeamId | undefined, events: FranchiseEvent[]) => {
    c.people = withBook(c.people, endTalk(bookOf(c.people), talk, reason, c.at, by, events));
  };

  /**
   * Make the deal now (the physicals done), or end the talk if it no longer stands (a piece moved, a cap
   * or a lineup would break: the league would refuse it).
   */
  function make(c: MarketContext, talk: TalkRecord, pieces: readonly TradePiece[], events: FranchiseEvent[]): void {
    const trial: FranchiseEvent[] = [];
    if (checkPieces(pieces, talk.teams[0], talk.teams[1], c) !== undefined || !executeDeal(pieces, talk.id, c, trial)) {
      end(c, talk, "NO_DEAL", undefined, events);
      return;
    }
    events.push(...trial);
    store(c, { ...talk, stage: "DONE", offer: { by: talk.offer?.by ?? user.team, pieces: [...pieces] }, lastAt: c.at });
  }

  /** Both sides agree: the physicals, then the deal (or new terms, a decision for the user, or a void). */
  function agree(c: MarketContext, talk: TalkRecord, cpuTeam: Team, pieces: readonly TradePiece[], events: FranchiseEvent[], day: MarketDay): void {
    const why = checkPieces(pieces, cpuTeam.id, user.team, c);
    if (why) { end(c, talk, "NO_DEAL", undefined, events); return; }
    events.push({ type: "TRADE_AGREED", payload: { talk: talk.id, pieces: [...pieces] } });
    let book = bookOf(c.people);
    const cpu = c.sideOf(cpuTeam);
    const rng = rngOf(day, talk.id, talk.rounds);
    const readBy = (team: TeamId, man: PlayerState) => {
      const had = book.findings.find((f) => f.player === man.bio.id && f.examiningTeam === team && compareStamps(f.at, talk.openedAt) >= 0);
      if (had) return had.result;
      const strength = c.people.staff?.find((s) => s.teamId === team && s.role === "STRENGTH" && s.retiredAfter === undefined);
      const result = physicalRead(man, strength ? rating(strength.attributes, "performanceAnalysis") : 50, rng);
      events.push({ type: "TRADE_PHYSICAL", payload: { talk: talk.id, player: man.bio.id, examiningTeam: team, result } });
      book = { ...book, findings: [...book.findings, { player: man.bio.id, examiningTeam: team, at: c.at, result, leaked: false }] };
      return result;
    };
    const incoming = (team: TeamId) => pieces.filter((p): p is Extract<TradePiece, { kind: "PLAYER" }> => p.kind === "PLAYER" && p.to === team)
      .map((p) => c.byId.get(String(p.player))).filter((p): p is PlayerState => p !== undefined);
    // The computer side's physicals first: a fail or cold feet voids; a concern wants new terms.
    let concern = false;
    for (const man of incoming(cpuTeam.id)) {
      const r = readBy(cpuTeam.id, man);
      if (r === "FAIL" || (r === "CLEAN" && rng.next() < COLD_FEET)) {
        events.push({ type: "TRADE_VOIDED", payload: { talk: talk.id, by: cpuTeam.id, reason: "FAILED_PHYSICAL", pretext: r === "CLEAN" } });
        c.people = withBook(c.people, book);
        end(c, talk, "VOIDED", cpuTeam.id, events);
        return;
      }
      if (r === "CONCERN") concern = true;
    }
    c.people = withBook(c.people, book);
    if (concern) {
      const concerns = concernsOf(book, cpuTeam.id, talk.openedAt);
      const w = dealWorth(cpu, pieces, c, concerns);
      if (w.get - w.give < 0) {
        const userTeam = teamIn(c, user.team)!;
        const lower = proposeAround(cpu, userTeam, pieces, ASK_STEPS.length - 1, c, concerns);
        if (!lower) {
          events.push({ type: "TRADE_VOIDED", payload: { talk: talk.id, by: cpuTeam.id, reason: "PHYSICAL_CONCERN", pretext: false } });
          end(c, talk, "VOIDED", cpuTeam.id, events);
          return;
        }
        events.push({ type: "TRADE_ADJUSTED", payload: { talk: talk.id, by: cpuTeam.id, pieces: lower } });
        store(c, { ...talk, stage: "OFFER", offer: { by: cpuTeam.id, pieces: lower, reasons: ["PRICE"] }, rounds: talk.rounds + 1, lastAt: c.at });
        return;
      }
    }
    // The user's own staff's physicals: a fail voids; a concern is the user's to weigh.
    for (const man of incoming(user.team)) {
      const r = readBy(user.team, man);
      if (r === "FAIL") {
        events.push({ type: "TRADE_VOIDED", payload: { talk: talk.id, by: user.team, reason: "FAILED_PHYSICAL", pretext: false } });
        c.people = withBook(c.people, book);
        end(c, talk, "VOIDED", user.team, events);
        return;
      }
      if (r === "CONCERN") {
        const physicals = [...book.physicals, { talk: talk.id, player: man.bio.id, examiningTeam: user.team, agreedAt: c.at, dueBy: addDays(c.at, USER_TALKS.standsDays, c.rules) }];
        c.people = withBook(c.people, { ...book, physicals });
        store(c, { ...talk, stage: "PHYSICAL", offer: { by: talk.offer?.by ?? cpuTeam.id, pieces: [...pieces] }, lastAt: c.at });
        return;
      }
    }
    c.people = withBook(c.people, book);
    make(c, talk, pieces, events);
  }

  /** The computer side's answer to the user's proposal on the table. */
  function respond(c: MarketContext, talk: TalkRecord, cpuTeam: Team, pieces: readonly TradePiece[], events: FranchiseEvent[], day: MarketDay): void {
    const cpu = c.sideOf(cpuTeam);
    const concerns = concernsOf(bookOf(c.people), cpuTeam.id, talk.openedAt);
    const w = dealWorth(cpu, pieces, c, concerns);
    const gain = w.get - w.give;
    if (gain >= 0) { agree(c, talk, cpuTeam, pieces, events, day); return; }
    const scale = Math.max(Math.abs(w.give), Math.abs(w.get), MIN_SCALE);
    if (gain < -(1 - USER_TALKS.lowballShare) * scale) { end(c, talk, "LOWBALL", cpuTeam.id, events); return; }
    if (talk.rounds >= USER_TALKS.rounds) { end(c, talk, "NO_DEAL", cpuTeam.id, events); return; }
    const k = Math.min(ASK_STEPS.length - 1, Math.floor(talk.rounds / 2));
    const counter = proposeAround(cpu, teamIn(c, user.team)!, pieces, k, c, concerns);
    if (!counter) { end(c, talk, "NO_DEAL", cpuTeam.id, events); return; }
    const reasons = reasonsOf(cpu, counter, c, true, rngOf(day, talk.id, talk.rounds));
    events.push({ type: "TRADE_OFFER", payload: { talk: talk.id, by: cpuTeam.id, pieces: counter, reasons, counter: true } });
    store(c, { ...talk, stage: "OFFER", offer: { by: cpuTeam.id, pieces: counter, reasons }, rounds: talk.rounds + 1, lastAt: c.at });
  }

  /** The user rings a team. */
  function call(people: LeaguePeople, day: MarketDay, ask: DeskAsk): DeskResult {
    if (!user.gm) return refuse(people, "NOT_YOUR_SEAT");
    const shut = closed(people, day);
    if (shut) return shut;
    if (ask.to === user.team || !people.teams.some((t) => t.id === ask.to)) return refuse(people, "BAD_PIECES");
    const book = bookOf(people);
    if (openTalkWith(book, ask.to, user.team)) return refuse(people, "TALK_OPEN");
    const patience = patienceOf(book, ask.to, user.team, day.at, day.rules);
    if (patience.frozenUntil) return refuse(people, "NOT_TAKING_CALLS", patience.frozenUntil);
    const c = contextOf(people, day);
    const pieces = ask.kind === "CALL" ? ask.about : ask.pieces;
    const why = checkPieces(pieces, ask.to, user.team, c, { about: ask.kind === "CALL" });
    if (why) return refuse(people, why);
    const cpuTeam = teamIn(c, ask.to)!;
    const n = book.talks.filter((t) => t.openedBy === user.team && compareStamps(t.openedAt, day.at) === 0).length;
    const id = tradeId(talkKey(day.at, `${String(user.team)}-${String(ask.to)}-${n}`));
    const players = pieces.filter((p) => p.kind === "PLAYER");
    const direction = players.length === 0 ? "OPEN" : players.every((p) => p.to === user.team) ? "BUYING_PLAYER"
      : players.every((p) => p.from === user.team) ? "SHOPPING_PLAYER" : "OPEN";
    const events: FranchiseEvent[] = [{ type: "TRADE_CALL", payload: { talk: id, from: user.team, to: ask.to, direction, about: [...pieces] } }];
    const talk: TalkRecord = {
      id, teams: [user.team, ask.to], openedBy: user.team, openedAt: day.at, direction, about: [...pieces], stage: "CALL", rounds: 0, lastAt: day.at,
    };
    if (ask.kind === "CALL") {
      const cpu = c.sideOf(cpuTeam);
      const price = proposeAround(cpu, teamIn(c, user.team)!, pieces, 0, c);
      if (!price) {
        store(c, talk);
        end(c, talk, "NO_DEAL", ask.to, events);
        return done(c, talk, events);
      }
      const reasons = reasonsOf(cpu, price, c, false, rngOf(day, id, 0));
      events.push({ type: "TRADE_OFFER", payload: { talk: id, by: ask.to, pieces: price, reasons, counter: false } });
      const priced: TalkRecord = { ...talk, stage: "ASKING_PRICE", offer: { by: ask.to, pieces: price, reasons }, rounds: 1 };
      store(c, priced);
      return done(c, priced, events);
    }
    events.push({ type: "TRADE_OFFER", payload: { talk: id, by: user.team, pieces: [...pieces], counter: false } });
    const offered: TalkRecord = { ...talk, stage: "OFFER", offer: { by: user.team, pieces: [...pieces] }, rounds: 1 };
    store(c, offered);
    respond(c, offered, cpuTeam, pieces, events, day);
    return done(c, offered, events);
  }

  /**
   * The user's move in an open talk. `thisWeek`: the week's events so far, for ADR-084's weekly cap on
   * everyday moves of a view of the user (a veto's cost); absent, none count.
   */
  function answer(people: LeaguePeople, day: MarketDay, a: DeskAnswer, opts: { thisWeek?: readonly FranchiseEventEnvelope[] } = {}): DeskResult {
    const talk = bookOf(people).talks.find((t) => t.id === a.talk && t.teams.includes(user.team));
    if (!talk || !isOpen(talk)) return refuse(people, "NO_SUCH_TALK");
    if (!usersTurn(talk, user)) return refuse(people, "NOT_YOUR_TURN");
    if (a.kind === "APPROVE" || a.kind === "VETO") {
      if (user.gm || talk.stage !== "AGREED") return refuse(people, "NOT_YOUR_SEAT");
    } else if (!user.gm) {
      return refuse(people, "NOT_YOUR_SEAT");
    }
    const shut = closed(people, day);
    if (shut) return shut;
    const c = contextOf(people, day);
    const events: FranchiseEvent[] = [];
    const other = teamIn(c, talk.teams[0] === user.team ? talk.teams[1] : talk.teams[0])!;
    switch (a.kind) {
      case "APPROVE":
        make(c, talk, talk.offer!.pieces, events);
        return done(c, talk, events);
      case "VETO": {
        end(c, talk, "VETOED", user.team, events);
        // ADR-084: overruling the GM's advice on a roster move costs a point of the GM's view of the user.
        const gm = c.people.staff?.find((s) => s.role === "GM" && s.teamId === user.team && s.retiredAfter === undefined);
        const coaching = c.people.coaching;
        if (gm && coaching?.relationships?.some((v) => v.from === gm.id && "user" in v.of && v.of.user === user.team)) {
          const moved = applyMove(
            coaching.relationships, { move: "OVERRULED_GM", from: gm.id, of: { user: user.team } }, coaching.world, day.at,
            { userTeam: user.team }, opts.thisWeek ? { thisWeek: opts.thisWeek } : {},
          );
          c.people = { ...c.people, coaching: { ...coaching, relationships: moved.views } };
          events.push(...moved.events.map((e) => e.event));
        }
        return done(c, talk, events);
      }
      case "DECLINE":
        if (talk.stage === "PHYSICAL") {
          events.push({ type: "TRADE_VOIDED", payload: { talk: talk.id, by: user.team, reason: "PHYSICAL_CONCERN", pretext: false } });
          end(c, talk, "VOIDED", user.team, events);
        } else {
          end(c, talk, "NO_DEAL", user.team, events);
        }
        return done(c, talk, events);
      case "ACCEPT": {
        if (!talk.offer) return refuse(people, "NOT_YOUR_TURN");
        if (talk.stage === "PHYSICAL") {
          // The user keeps the deal despite the staff's concern.
          c.people = withBook(c.people, { ...bookOf(c.people), physicals: bookOf(c.people).physicals.filter((p) => p.talk !== talk.id) });
          make(c, talk, talk.offer.pieces, events);
          return done(c, talk, events);
        }
        agree(c, { ...talk, rounds: talk.rounds + 1, lastAt: day.at }, other, talk.offer.pieces, events, day);
        return done(c, talk, events);
      }
      case "ASK_PRICE": {
        if (talk.stage !== "CALL") return refuse(people, "NOT_YOUR_TURN");
        const cpu = c.sideOf(other);
        const price = proposeAround(cpu, teamIn(c, user.team)!, talk.about, 0, c);
        if (!price) { end(c, talk, "NO_DEAL", other.id, events); return done(c, talk, events); }
        const reasons = reasonsOf(cpu, price, c, false, rngOf(day, talk.id, talk.rounds));
        events.push({ type: "TRADE_OFFER", payload: { talk: talk.id, by: other.id, pieces: price, reasons, counter: false } });
        const priced: TalkRecord = { ...talk, stage: "ASKING_PRICE", offer: { by: other.id, pieces: price, reasons }, rounds: talk.rounds + 1, lastAt: day.at };
        store(c, priced);
        return done(c, priced, events);
      }
      case "COUNTER": {
        const why = checkPieces(a.pieces, other.id, user.team, c);
        if (why) return refuse(people, why);
        events.push({ type: "TRADE_OFFER", payload: { talk: talk.id, by: user.team, pieces: [...a.pieces], counter: true } });
        const offered: TalkRecord = { ...talk, stage: "OFFER", offer: { by: user.team, pieces: [...a.pieces] }, rounds: talk.rounds + 1, lastAt: day.at };
        store(c, offered);
        respond(c, offered, other, a.pieces, events, day);
        return done(c, offered, events);
      }
    }
  }

  return {
    user,
    /** The open talks with the user's team, whose turn, and how long each move stands. */
    talks: (people: LeaguePeople, rules: MarketDay["rules"]) => userTalks(people, user, rules),
    /** How the GM of `team` gets on with the user: lowballs lately, and the day he takes the user's calls again. */
    patience: (people: LeaguePeople, team: TeamId, day: MarketDay) => patienceOf(bookOf(people), team, user.team, day.at, day.rules),
    call,
    answer,
  };
}

export type TradeDesk = ReturnType<typeof tradeDesk>;
