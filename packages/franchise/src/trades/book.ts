/**
 * ADR-095 step 6a: the trade book, the talks with the user's team that last beyond one day.
 *
 * Talks between two computer teams open and close on their trade day (step 5a) and are never kept. A
 * talk with the user's team waits for the user: a computer GM's call or offer, a team's asking price,
 * a deal the team's own computer GM brings the user to approve when the user holds only the coach's
 * seat (owner, Q4 b), a concern from the user's own team's physical. The book keeps them (X4's
 * `world.trades`), and keeps ended and finished ones a while, which is how each GM remembers the user
 * (owner, Q2 a):
 *
 * - Lowballs. An offer worth less than `lowballShare` of what it asks ends the talk (the GM hangs up).
 *   Three such ends with one GM's team in four weeks and that GM takes none of the user's calls, and
 *   makes the user none, for two weeks from the last.
 * - Fair dealing. Each deal done with a team in the last eight weeks makes its GM a quarter more
 *   likely to call the user, up to twice.
 * - Offers to the user stand three days (owner, Q3 a); on the deadline day the window closes behind
 *   them, so they end that day.
 *
 * Every size here is CHOSEN, to be tuned at the many-season check (§10 step 7).
 */
import {
  compareStamps, type CalendarStamp, type FranchiseEvent, type LeagueRules, type MedicalFinding, type PendingPhysical,
  type SaveFile, type TeamId, type TradeId, type TradeTalk,
} from "@ff/contracts";
import { nextDay } from "../calendar/clock.js";
import type { LeaguePeople } from "../season/people.js";

/** The user's place: the team, and whether the user holds the GM's seat (absent it, the team's computer GM asks the user, Q4 b). */
export interface UserSeat {
  team: TeamId;
  gm: boolean;
}

export const USER_TALKS = {
  /** Days an offer to the user stands (owner, Q3 a: "a few days"). */
  standsDays: 3,
  /** An offer worth less than this share of what it asks is a lowball: the GM hangs up. */
  lowballShare: 0.6,
  /** Lowball endings with one team that make its GM stop taking the user's calls, within `lookbackDays`. */
  lowballsToFreeze: 3,
  lookbackDays: 28,
  /** How long that GM stops taking the user's calls, from the last lowball. */
  freezeDays: 14,
  /** How long an ended or finished talk stays in the book. */
  keepDays: 56,
  /** Each deal done with a team in `keepDays` makes its GM this much likelier to call, up to `fairMost`. */
  fairDeal: 0.25,
  fairMost: 2,
  /** Offers and counters in one talk before the computer side ends it (three counters of its own). */
  rounds: 7,
  /** The most calls from computer GMs waiting on the user at once. */
  openCalls: 6,
} as const;

/** How a talk ended (X6, proposed): no deal, a lowball, ran out of time, the window closed, the coach's veto, a voiding physical. */
export type TalkEndReason = "NO_DEAL" | "LOWBALL" | "EXPIRED" | "WINDOW_CLOSED" | "VETOED" | "VOIDED";

/** A talk in the book, with how it ended once it has. */
export type TalkRecord = TradeTalk & { ended?: { by?: TeamId; reason: TalkEndReason; at: CalendarStamp } };

/** The book (X4's `world.trades` shape). */
export interface TradeBook {
  talks: TalkRecord[];
  physicals: PendingPhysical[];
  findings: MedicalFinding[];
}

export const EMPTY_BOOK: TradeBook = { talks: [], physicals: [], findings: [] };

export const bookOf = (people: Pick<LeaguePeople, "trades">): TradeBook => people.trades ?? EMPTY_BOOK;

/** Nothing in it: no talks, physicals or findings. */
export const isEmptyBook = (book: Pick<TradeBook, "talks" | "physicals" | "findings">): boolean =>
  book.talks.length === 0 && book.physicals.length === 0 && book.findings.length === 0;

/** `people` with its book set (the field left out when the book is empty). */
export function withBook(people: LeaguePeople, book: TradeBook): LeaguePeople {
  const { trades: _old, ...rest } = people;
  return isEmptyBook(book) ? rest : { ...rest, trades: book };
}

/** `n` days after `s`. */
export function addDays(s: CalendarStamp, n: number, rules: LeagueRules): CalendarStamp {
  let out = s;
  for (let i = 0; i < n; i++) out = nextDay(out, rules);
  return out;
}

export const isOpen = (t: TalkRecord): boolean => t.stage !== "DONE" && t.stage !== "ENDED";

/** The last day a talk's latest move stands (it lapses the day after). */
export const standsUntil = (t: TalkRecord, rules: LeagueRules): CalendarStamp => addDays(t.lastAt, USER_TALKS.standsDays, rules);

/** The other team in a talk. */
export const otherTeam = (t: TradeTalk, team: TeamId): TeamId => (t.teams[0] === team ? t.teams[1] : t.teams[0]);

/** The open talk between two teams, if any. */
export const openTalkWith = (book: TradeBook, a: TeamId, b: TeamId): TalkRecord | undefined =>
  book.talks.find((t) => isOpen(t) && t.teams.includes(a) && t.teams.includes(b));

/** Put a talk in the book, replacing the one with its id. */
export function putTalk(book: TradeBook, talk: TalkRecord): TradeBook {
  const i = book.talks.findIndex((t) => t.id === talk.id);
  const talks = [...book.talks];
  if (i >= 0) talks[i] = talk; else talks.push(talk);
  return { ...book, talks };
}

/** End a talk: its stage, how it ended, and the news of it. */
export function endTalk(
  book: TradeBook, talk: TalkRecord, reason: TalkEndReason, at: CalendarStamp, by: TeamId | undefined, events: FranchiseEvent[],
): TradeBook {
  const ended: TalkRecord = { ...talk, stage: "ENDED", lastAt: at, ended: { reason, at, ...(by !== undefined ? { by } : {}) } };
  events.push(...talkEndedEvents(ended));
  return putTalk({ ...book, physicals: book.physicals.filter((p) => p.talk !== talk.id) }, ended);
}

/**
 * The news that a talk ended (X6's `TRADE_TALKS_ENDED`, proposed; none until it is made). Kept apart so
 * the one place that tells it changes when the event exists.
 */
export function talkEndedEvents(_t: TalkRecord): FranchiseEvent[] {
  return [];
}

/** A GM's memory of the user: lowball endings in the lookback, the day he takes the user's calls again, deals done lately. */
export interface Patience {
  lowballs: number;
  frozenUntil?: CalendarStamp;
  deals: number;
}

export function patienceOf(book: TradeBook, team: TeamId, user: TeamId, at: CalendarStamp, rules: LeagueRules): Patience {
  const withHim = book.talks.filter((t) => t.teams.includes(team) && t.teams.includes(user));
  const since = (days: number, s: CalendarStamp) => compareStamps(addDays(s, days, rules), at) >= 0;
  const lows = withHim.filter((t) => t.ended?.reason === "LOWBALL" && t.ended.by === team && since(USER_TALKS.lookbackDays, t.ended.at))
    .map((t) => t.ended!.at).sort(compareStamps);
  const deals = withHim.filter((t) => t.stage === "DONE" && since(USER_TALKS.keepDays, t.lastAt)).length;
  const last = lows[lows.length - 1];
  const frozenUntil = lows.length >= USER_TALKS.lowballsToFreeze && last ? addDays(last, USER_TALKS.freezeDays, rules) : undefined;
  const frozen = frozenUntil !== undefined && compareStamps(at, frozenUntil) <= 0;
  return { lowballs: lows.length, ...(frozen ? { frozenUntil } : {}), deals };
}

/** How likely a GM is to ring the user, against any other team (1): 0 while frozen, up with fair deals. */
export function callWeight(p: Patience): number {
  if (p.frozenUntil) return 0;
  return Math.min(USER_TALKS.fairMost, 1 + USER_TALKS.fairDeal * p.deals);
}

/** Drop ended and finished talks older than `keepDays`. */
export function pruneBook(book: TradeBook, at: CalendarStamp, rules: LeagueRules): TradeBook {
  const keep = (t: TalkRecord) => isOpen(t) || compareStamps(addDays(t.lastAt, USER_TALKS.keepDays, rules), at) >= 0;
  return book.talks.every(keep) ? book : { ...book, talks: book.talks.filter(keep) };
}

/**
 * The book as the save keeps it (X4's `world.trades`). Until contracts edit X6 gives a talk its typed
 * `ended`, how a talk ended is not saved: an ended talk is kept as ended, so a GM's memory of the user's
 * lowballs starts afresh on load, while open talks, deals done, physicals and findings carry on.
 */
export function bookForSave(book: TradeBook): NonNullable<SaveFile["world"]["trades"]> {
  return {
    talks: book.talks.map(({ ended: _ended, ...talk }) => talk),
    physicals: [...book.physicals],
    findings: [...book.findings],
  };
}

/** The book a loaded save carries on with (X4's `world.trades`). */
export function bookFromSave(saved: SaveFile["world"]["trades"]): TradeBook | undefined {
  if (!saved || isEmptyBook(saved)) return undefined;
  return { talks: [...saved.talks], physicals: [...saved.physicals], findings: [...saved.findings] };
}

/** A talk's id, unique in the league: where it opened and a counter. */
export const talkKey = (at: CalendarStamp, tag: string): string => `${at.season}-${at.phase}-${at.week}-${at.day}-${tag}`;

export type { TradeId };
