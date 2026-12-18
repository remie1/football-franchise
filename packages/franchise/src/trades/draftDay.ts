/**
 * ADR-095 step 5b: draft-day trading and the draft buzz.
 *
 * The buzz (contracts edit X5, owner's typed yes 2026-12-18): the league's public story of the coming
 * draft, the prospects seen as early picks by the media's consensus board with the range each is
 * projected to go in, and the teams seen to need a position. Told when the class is announced and on
 * the eve of the draft, and with classes made two years early at each regrade moment (step 5c).
 *
 * Trading up on draft day (the live board, §4c): when a pick comes on the clock, a team picking a few
 * slots later whose man will be gone before its turn (by the consensus board's survival read) asks to
 * move up (its survival read: the chance he goes before its turn, by his place on the consensus board
 * against the picks to go). It offers its next pick and, if needed, one more pick, and the team on the
 * clock may send one of its later picks back (step 7); it pays at most what the pick on the clock
 * is worth on its own chart, times how much better the man is than what waiting is worth to it. The holder
 * takes the deal if it gives at least its own chart's value of the pick on the clock, times the same
 * read of its own man (step 7: moving down, the man it would take now may be gone). One offer, no
 * counters: the clock is running (CHOSEN).
 *
 * The quarterback ransom (owner's QB exception, 2026-12-16 22:47Z): when the man is a quarterback the
 * buzz projects in the top five and the team moving up is seen to need one, the holder knows why and
 * asks over its chart, 30% to 50% (REPORTED range), more with more quarterback-needy teams behind it.
 * The needy team's urgency may rise as far to meet it.
 *
 * Every size not named REAL or REPORTED is CHOSEN, tuned at the many-season check (§10 step 7) against
 * the real 32 picks-only trades of draft week a year.
 */
import { tradeId, type DraftPick, type FranchiseEvent, type PlayerId, type PlayerState, type Position, type SeasonState, type StaffState, type Team, type TeamId, type TradePiece } from "@ff/contracts";
import { choose, consensusBoard, needAt, type Board, type Rate } from "../draft/board.js";
import type { OnTheClock, OnTheClockTrade, OnTheClockView } from "../draft/draftDay.js";
import type { LeaguePeople } from "../season/people.js";
import { habitsReader, type GmHabits } from "./habits.js";
import { heldPicks, takenShare, tradeSide, type TradeSide } from "./market.js";
import { FUTURE_DISCOUNT, gmPickValue, landingSpread, marketValue } from "./pickValue.js";
import { classMen, classReads, landingReads, type MakeClass } from "./reads.js";
import type { UserSeat } from "./book.js";

export const BUZZ = {
  /** Prospects the buzz names, by the consensus board. CHOSEN (about the first round and a half). */
  prospects: 48,
  /** A projected range's half-width: two picks, plus a quarter of his rank. CHOSEN. */
  spread: { base: 2, perRank: 0.25 },
  /** How badly a team must need a position for the buzz to say so (`needAt`, 0..1). CHOSEN. */
  need: 0.5,
} as const;

/** The quarterback ransom over the chart (REPORTED 30-50%), and the projection that sets it off. */
export const QB_RANSOM = { least: 0.3, most: 0.5, topOf: 5, needyForMost: 3 } as const;

export const DRAFT_TRADES = {
  /** How many picks after the one on the clock a team may be to ask to move up. CHOSEN. */
  window: 8,
  /** The most a team pays over its next pick's worth, as a multiple, for a man it wants (non-quarterback). CHOSEN. */
  urgency: 1.5,
  /** The most trade-ups one team makes in a draft. CHOSEN. */
  perTeam: 2,
  /** The chance he is gone before its turn that makes a team call. CHOSEN (step 7: 0.15 added no trades). */
  worry: 0.25,
  /** The spread of the survival read, in consensus places. CHOSEN. */
  survivalSpread: 2,
} as const;

/**
 * The chance a man at consensus place `rank` among those left is gone within the next `k` picks: about
 * even when his place equals the picks to go, surer either side (the live board's survival read).
 */
export const survivalGone = (rank: number, k: number): number => 1 / (1 + Math.exp(-(k - rank + 0.5) / DRAFT_TRADES.survivalSpread));

/**
 * The live board's read of a team's own man (§4c; step 7 reads the team on the clock's too): the chance
 * he is gone before its turn, when `first` (the other team's man, if it moves up) goes first and the
 * others take the consensus best `between` picks; and how much better taking him now is than what
 * waiting is worth (him if he lasts, else its best left). Undefined when nobody would be left.
 */
export function waitRatio(now: { player: PlayerState; score: number }, x: {
  board: Board; consensus: Board; available: readonly PlayerState[]; byConsensus: readonly PlayerState[];
  roster: readonly PlayerState[]; rate: Rate; between: number; first?: PlayerState;
}): { gone: number; ratio: number } | undefined {
  const first = x.first;
  const others = first ? x.byConsensus.filter((p) => p.bio.id !== first.bio.id) : x.byConsensus;
  const gone = first?.bio.id === now.player.bio.id ? 1
    : x.between > 0 ? survivalGone(others.findIndex((p) => p.bio.id === now.player.bio.id) + 1, x.between) : 0;
  const taken = new Set([...others.slice(0, x.between), now.player, ...(first ? [first] : [])].map((p) => String(p.bio.id)));
  const left = x.available.filter((p) => !taken.has(String(p.bio.id)));
  if (left.length === 0) return undefined;
  const later = choose({ board: x.board, consensus: x.consensus, available: left, roster: x.roster, rate: x.rate, othersBeforeNext: 0 }).score;
  const wait = (1 - gone) * now.score + gone * later;
  return { gone, ratio: wait > 0 ? now.score / wait : now.score > 0 ? Infinity : 1 };
}

export type BuzzPayload = Extract<FranchiseEvent, { type: "DRAFT_BUZZ" }>["payload"];

/** The buzz for draft `draft` from its class: the consensus board's top prospects and the needs the public sees. */
export function draftBuzz(people: Pick<LeaguePeople, "teams" | "players" | "classes" | "heldProspects">, draft: number, rate: Rate, seed: string, consensus?: Board): BuzzPayload | undefined {
  const prospects = classMen(people, draft);
  if (!prospects || prospects.length === 0) return undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const board = consensus ?? consensusBoard(prospects, rate, seed, draft);
  const ranked = [...prospects].sort((a, b) => (board.get(b.bio.id) ?? 0) - (board.get(a.bio.id) ?? 0) || String(a.bio.id).localeCompare(String(b.bio.id)))
    .slice(0, BUZZ.prospects);
  const named = ranked.map((p, i) => {
    const r = i + 1;
    const half = Math.round(BUZZ.spread.base + BUZZ.spread.perRank * r);
    return { player: p.bio.id, position: p.bio.position, from: Math.max(1, r - half), to: r + half };
  });
  const positions = [...new Set(named.map((x) => x.position))].sort();
  const needs = people.teams.map((t) => {
    const roster = t.roster.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    return { team: t.id, positions: positions.filter((pos) => needAt(pos, roster, rate) >= BUZZ.need) };
  }).filter((x) => x.positions.length > 0);
  return { draft, prospects: named, needs };
}

/** The ransom the holder asks when `team` moves up for `player` (0 = none). */
export function qbRansom(buzz: BuzzPayload | undefined, player: PlayerState, team: TeamId, teamsBehind: readonly TeamId[]): number {
  if (!buzz || player.bio.position !== "QB") return 0;
  const named = buzz.prospects.find((x) => String(x.player) === String(player.bio.id));
  if (!named || named.from > QB_RANSOM.topOf) return 0;
  const needy = (t: TeamId) => buzz.needs.some((n) => n.team === t && n.positions.includes("QB"));
  if (!needy(team)) return 0;
  const behind = teamsBehind.filter((t) => t !== team && needy(t)).length;
  return QB_RANSOM.least + (QB_RANSOM.most - QB_RANSOM.least) * Math.min(1, behind / QB_RANSOM.needyForMost);
}

export interface DraftTradeConfig {
  rate: Rate;
  rounds?: number;
  /** Step 5c: the draft's class maker, for the coming classes' grades (absent: average classes). */
  makeClass?: MakeClass;
  /**
   * Step 6a: the user's team, which makes no draft-day trades yet, in either seat: the user's own (GM's
   * seat) and the computer GM's held for the user's yes (coach's seat) both wait for the draft-day screen.
   */
  user?: UserSeat;
}

/** A draft day's trade hook (`DraftStepsConfig.onTheClock`), for the season just played. */
export function draftDayTrades(config: DraftTradeConfig, seed: string, state: SeasonState | undefined, staff: readonly StaffState[] | undefined): OnTheClock {
  const rounds = config.rounds ?? 7;
  const sides = new Map<TeamId, TradeSide>();
  const made = new Map<TeamId, number>();
  let buzz: BuzzPayload | undefined;
  let buzzFor: unknown;
  const classRead = classReads(config.makeClass, config.rate);
  let landing: ReturnType<typeof landingReads> | undefined;
  // Step 7: each GM's habits on the draft's day (his job pressure hurries his future-pick dial).
  let habitsOf: ((gm: StaffState | undefined, team: TeamId) => GmHabits) | undefined;

  return (v: OnTheClockView): OnTheClockTrade | undefined => {
    if (buzzFor !== v.consensus) { buzz = draftBuzz(v.people, v.draft, config.rate, seed, v.consensus); buzzFor = v.consensus; }
    // Later drafts' picks land by each GM's read (step 5c): the season just played sets the next order.
    landing ??= landingReads(v.people, state, v.draft + 1, seed);
    const classOf = classRead(v.people, v.at, seed);
    habitsOf ??= habitsReader({
      at: v.at, ...(state ? { state } : {}), teamCount: v.people.teams.length, staff: v.people.staff ?? staff ?? [],
      ...(v.people.coaching ? { staffContracts: v.people.coaching.world.contracts } : {}),
      ...(v.people.coaching?.relationships ? { views: v.people.coaching.relationships } : {}), seed,
    });
    const sideOf = (team: TeamId) => {
      let s = sides.get(team);
      if (!s) { s = tradeSide(v.people.teams.find((t) => t.id === team)!, v.people.staff ?? staff, seed, habitsOf); sides.set(team, s); }
      return s;
    };
    const worth = (side: TradeSide, p: DraftPick): number => {
      const yearsAhead = p.draft - v.draft;
      const at = p.overall ?? landingSpread(landing!(side.gm)(p.originalTeam), yearsAhead, p.round);
      const classStrength = classOf(p.draft);
      return gmPickValue({
        at, yearsAhead, curve: side.curve, dial: side.dial, style: side.style, pressure: side.habits.pressure,
        ...(side.team.direction ? { direction: side.team.direction } : {}), ...(classStrength ? { classStrength } : {}),
      });
    };
    // Step 7: a pick's price on the open market: what teams pay each other for it (the Market chart,
    // COUNTED from real picks-only trades), where the league reckons it lands, marked down a year as the
    // market does, and as a team taking a later draft's pick counts it (`takenShare`).
    const market = (p: DraftPick): number => {
      const yearsAhead = p.draft - v.draft;
      const at = p.overall ?? landingSpread(landing!(undefined)(p.originalTeam), yearsAhead, p.round);
      const base = typeof at === "number" ? marketValue(at) : at.reduce((s, l) => s + l.p * marketValue(l.slot), 0);
      return base * Math.pow(FUTURE_DISCOUNT, yearsAhead) * takenShare(yearsAhead);
    };
    const onClock = v.order[v.index]!;
    const owner = onClock.owner;
    if (config.user && owner === config.user.team) return undefined;
    const available = v.available;
    const byConsensus = [...available].sort((a, b) => (v.consensus.get(b.bio.id) ?? 0) - (v.consensus.get(a.bio.id) ?? 0) || String(a.bio.id).localeCompare(String(b.bio.id)));
    const tried = new Set<TeamId>([owner]);
    for (let j = v.index + 1; j < Math.min(v.order.length, v.index + 1 + DRAFT_TRADES.window); j++) {
      const team = v.order[j]!.owner;
      if (tried.has(team) || team === config.user?.team) continue;
      tried.add(team);
      if ((made.get(team) ?? 0) >= DRAFT_TRADES.perTeam) continue;
      const roster = v.rosterOf(team);
      const board = v.boardOf(team);
      // The man it wants now, and whether the others take him before its turn (the survival read).
      const now = choose({ board, consensus: v.consensus, available, roster, rate: config.rate, othersBeforeNext: j - v.index - 1 });
      const k = j - v.index;
      // What waiting is worth: him if he lasts, else the best left (the live board's survival odds).
      const read = waitRatio(now, { board, consensus: v.consensus, available, byConsensus, roster, rate: config.rate, between: k });
      if (!read || read.gone < DRAFT_TRADES.worry) continue;
      const ratio = read.ratio;
      const behind = v.order.slice(j + 1).map((p) => p.owner);
      const ransom = qbRansom(buzz, now.player, team, behind);
      const cap = ransom > 0 ? 1 + QB_RANSOM.most : DRAFT_TRADES.urgency;
      const buyer = sideOf(team);
      const seller = sideOf(owner);
      const theirs = v.order[j]!;
      // The pick on the clock at its own chart's worth, more by how much better the man is than waiting.
      const maxPay = worth(buyer, onClock) * Math.min(cap, Math.max(1, ratio));
      // Step 7: the team on the clock weighs its own man the same way. Moving down to the caller's place,
      // the man it would take now may be gone by then: the caller's own man, or taken by the others
      // between (its survival read). Before, it asked only its chart's worth of the pick, and first
      // rounds traded about three times as often as real ones (5.3 a year).
      const sBoard = v.boardOf(owner), sRoster = v.rosterOf(owner);
      const sNow = choose({ board: sBoard, consensus: v.consensus, available, roster: sRoster, rate: config.rate, othersBeforeNext: k });
      const sRead = waitRatio(sNow, { board: sBoard, consensus: v.consensus, available, byConsensus, roster: sRoster, rate: config.rate, between: k - 1, first: now.player });
      const need = worth(seller, onClock) * (1 + ransom) * Math.min(DRAFT_TRADES.urgency, Math.max(1, sRead?.ratio ?? 1));
      // Step 7: and no team sells its pick for less than the open market pays for it (other teams would pay
      // that): a GM whose own chart rates the pick lower still asks the market's price and counts the gain.
      // Before, a team that rated its first-round pick near the picks behind it (the surplus chart is flat
      // there) swapped it for one of them straight or near it (sellers got a median 0.91 of the pick on the
      // Market chart), and first rounds traded about three times as often as real ones (14.9 a year
      // against 5.3; 39 of 119 in the first eight picks).
      const marketNeed = market(onClock) * (1 + ransom);
      // Its next pick alone, or with one more of its picks (this draft's later ones or a coming draft's).
      const extras: DraftPick[] = [
        ...v.order.filter((p, k) => k > j && p.owner === team),
        ...heldPicks(team, v.people, [v.draft + 1, v.draft + 2], rounds),
      ];
      const offers: DraftPick[][] = [[theirs], ...extras.map((x) => [theirs, x])];
      // Step 7: the team on the clock may send back one of its later picks in this draft, to even out a
      // price that one more pick overshoots (real day-three trades 2016-25: 14% two picks for two).
      const backs: (DraftPick | undefined)[] = [undefined, ...v.order.filter((p, x) => x > v.index && p.owner === owner)];
      // The seller marks a later draft's pick down for each draft ahead (step 7, `takenShare`).
      const taken = (p: DraftPick) => worth(seller, p) * takenShare(p.draft - v.draft);
      // The simplest deal that works, the cheapest to it of those: this draft's picks alone, then with a
      // coming draft's pick, then with a pick sent back (step 7; real draft-day trades of 2016-25: 24% with
      // a later draft's pick, two picks for two 14% on day three). CHOSEN order.
      const tier = (x: { o: DraftPick[]; y: DraftPick | undefined }) => (x.y ? 2 : x.o.some((p) => p.draft !== v.draft) ? 1 : 0);
      const priced = offers.flatMap((o) => {
        const cost = o.reduce((s, p) => s + worth(buyer, p), 0), get = o.reduce((s, p) => s + taken(p), 0);
        const open = o.reduce((s, p) => s + market(p), 0);
        // A pick sent back evens out this draft's picks only: no real deal both reaches into a coming draft
        // and makes change (step 7: allowed, half our draft-day deals did both, odd ones such as a seventh
        // and a later seventh for a seventh and a coming fourth).
        const evens = o.every((p) => p.draft === v.draft) ? backs : [undefined];
        return evens.map((y) => ({ o, y, cost: cost - (y ? worth(buyer, y) : 0), get: get - (y ? worth(seller, y) : 0), open: open - (y ? market(y) : 0) }));
      }).filter((x) => x.cost <= maxPay && x.get >= need && x.open >= marketNeed)
        .sort((a, b) => tier(a) - tier(b) || a.cost - b.cost);
      const deal = priced[0];
      if (!deal) continue;
      made.set(team, (made.get(team) ?? 0) + 1);
      const talk = tradeId(`${v.draft}-draft-${onClock.overall ?? v.index + 1}`);
      const piece = (p: DraftPick, from: TeamId, to: TeamId): TradePiece => ({ kind: "PICK", draft: p.draft, round: p.round, originalTeam: p.originalTeam, pickKind: p.kind, from, to });
      const pieces = [piece(onClock, owner, team), ...(deal.y ? [piece(deal.y, owner, team)] : []), ...deal.o.map((p) => piece(p, team, owner))];
      const reasons = ransom > 0 ? ["FIT" as const, "PRICE" as const] : ["PICK_TIMING" as const];
      const events: FranchiseEvent[] = [
        { type: "TRADE_CALL", payload: { talk, from: team, to: owner, direction: "MOVING_UP", about: [pieces[0]!] } },
        { type: "TRADE_OFFER", payload: { talk, by: team, pieces, reasons, counter: false } },
        { type: "TRADE_AGREED", payload: { talk, pieces } },
        { type: "TRADE_EXECUTED", payload: { teams: [owner, team], talk, pieces } },
      ];
      const thisDraft = new Set(deal.o.filter((p) => p.draft === v.draft));
      const order = v.order.map((p, k) => (k === v.index || p === deal.y ? { ...p, owner: team } : thisDraft.has(p) ? { ...p, owner } : p));
      const moved = deal.o.filter((p) => p.draft !== v.draft).map((p) => ({ draft: p.draft, round: p.round, originalTeam: p.originalTeam, kind: p.kind, to: owner }));
      return { order, moved, events };
    }
    return undefined;
  };
}

/** For tests: the prospects a buzz names at a position. */
export const buzzedAt = (b: BuzzPayload, position: Position): PlayerId[] => b.prospects.filter((x) => x.position === position).map((x) => x.player);
