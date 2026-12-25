/**
 * ADR-095 step 5b: draft-day trading and the draft buzz.
 *
 * The buzz (contracts edit X5, owner's typed yes 2026-12-18): the league's public story of the coming
 * draft, the prospects seen as early picks by the media's consensus board with the range each is
 * projected to go in, and the teams seen to need a position. Told when the class is announced and on
 * the eve of the draft, and with classes made two years early at each regrade moment (step 5c).
 *
 * Trading up on draft day (the live board, §4c; draft-day trades, owner's yes 2026-12-19): when a pick
 * comes on the clock, a team behind calls to move up when its man may be gone before its turn. Any team
 * whose pick is within an hour of the real draft clock may call (`DRAFT_TRADES.phoneMinutes`), when its
 * survival read (the chance he goes before its turn, counted from our own drafts, by his place on the
 * consensus board, the picks to go, how deep into the draft it is and which teams between are seen to
 * need his position: know who's ahead) passes `DRAFT_TRADES.worry`. It moves up as late as is safe
 * (`waitsAPick`). It offers its next pick and up to two more, at most one of them next year's, and the
 * team on the clock may send one of its later picks back.
 *
 * The price: both sides price on the Market chart, what teams pay each other for picks. The team moving
 * up pays at most the pick's price, times how much better the man is than what waiting is worth to it.
 * The team on the clock takes the deal if it gets at least its own chart's worth of the pick, times the
 * same read of its own man (moving down, the man it would take now may be gone), and no less than the
 * pick's market price; it counts next year's pick at part of its worth (a pick today over next year,
 * `DRAFT_TRADES.today`). Neither side haggles over a small gap (`draftSlack`). Of the deals that work, the
 * simplest goes, the cheapest to the caller of those. One offer, no counters: the clock is running
 * (CHOSEN). Before (to 2026-12-19), the team moving up priced on its own chart, which is flat after the
 * second round (the surplus a pick brings over its rookie pay weighs most there, and the picks after
 * round two bring near the same), so it never gave two of this draft's picks for one, and rounds 2-7
 * traded about a third as often as real ones.
 *
 * The quarterback ransom (owner's QB exception, 2026-12-16 22:47Z): when the man is a quarterback the
 * buzz projects in the top five and the team moving up is seen to need one, the holder knows why and
 * asks over its chart, 30% to 50% (REPORTED range), more with more quarterback-needy teams behind it.
 * The needy team's urgency may rise as far to meet it.
 *
 * Every size not named REAL, REPORTED or COUNTED is CHOSEN, tuned at the many-season check (§10 step 7)
 * against the real picks-only trades of draft day, 2016-25.
 */
import { tradeId, type DraftPick, type FranchiseEvent, type PlayerId, type PlayerState, type Position, type SeasonState, type StaffState, type Team, type TeamId, type TradePiece } from "@ff/contracts";
import { OFF_BOARD, choiceScores, choose, consensusBoard, draftNeedAt, needAt, type Board, type Rate } from "../draft/board.js";
import type { OnTheClock, OnTheClockTrade, OnTheClockView } from "../draft/draftDay.js";
import type { LeaguePeople } from "../season/people.js";
import { habitsReader, type GmHabits } from "./habits.js";
import { heldPicks, takenShare, tradeSide, type TradeSide } from "./market.js";
import { FUTURE_DISCOUNT, PICK_COUNT, gmPickValue, landingSpread, marketValue } from "./pickValue.js";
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
  /** The most a team pays over the pick's price, as a multiple, for a man it wants (non-quarterback). CHOSEN. */
  urgency: 1.5,
  /**
   * The chance he is gone before its turn that makes a team call. CHOSEN, tuned with `phoneMinutes` to the
   * real number of picks-only trades on draft day (32.1 a draft, 2016-25). Was 0.25 with only the teams
   * within eight picks calling, then 0.4 on the raw public board. On the media board (ADR-086 §18) a
   * team's own man sits higher among the men left, so the read sees him in more danger: 0.4 made 43.6 such
   * trades a draft there (45.5 with the need lift at every place), 0.5 makes 32.0 (4 seeds of 2 drafts).
   */
  worry: 0.5,
  /**
   * The survival read (step 7): the chance, at each pick before its turn, that a team's own man is taken,
   * `perPick / place^placePower / (1 + pick / depth)` by his place on the consensus board among those
   * left and how deep into the draft the pick on the clock is. COUNTED from our own drafts (two seeds,
   * 10,634 team-picks: a team's own man at consensus places 26-60 went before its turn 12% of the time
   * 4-8 picks away in the first round, 59% 9-16 away in rounds 2-3, 42% 17-32 away in rounds 4-7; in the
   * first round the read gives 64% where 62% went). Before, the read was a logistic in consensus places,
   * spread two, sure that a man further down than the picks to go would last (the fit's log-likelihood
   * -27,258 against -4,632). Counted again on the media board (ADR-086 §18; eight seeds' two drafts, 31,335
   * team-picks within the phone time), it holds: in rounds 2-7 a team's own man went 8% of the time where
   * the read says under 20% (9% on average) and 24% where it says 20% to 40% (26%); round 1 reads a few
   * points low (13% and 34% went where it says 11% and 28%), a count with the day's trades held off a
   * little high (9% and 23%).
   */
  survival: { perPick: 0.3, placePower: 0.5, depth: 130 },
  /**
   * How long before its pick a team works the phones, in minutes of the real draft clock (`DRAFT_CLOCK`):
   * six picks in the first round, eight or nine in the second, twelve to fifteen later. Real trade-ups of
   * 2016-25 jumped a median 54 minutes of the clock in the first round, 50 in rounds 2-3 and 65 later
   * (5.5, 8 and 13.5 picks). CHOSEN, tuned with `worry`. Before, a team within eight picks called, and no
   * team moved up more than twice in a draft (real teams up to five times, 11% of the teams that moved up
   * three times or more).
   */
  phoneMinutes: 60,
  /**
   * Know who's ahead: how much likelier a team the public sees needing a man's position (the buzz's line,
   * `BUZZ.need`) is to take him, rounds 1-3 and 4-7, at every place on the board. COUNTED from our own
   * drafts on the media board, with each man read on his position's scale as the draft reads him (ADR-086
   * §18; eight seeds' two drafts, the picks traded on the day left out): a team with the need took a man
   * 3.7 times as often in rounds 1-3 and 3.4 times in rounds 4-7, about as much at the top of the board as
   * further down (3.1 to 4.4 by place in rounds 1-3); a count with the day's trades held off gave 3.2 in
   * both. First counted on the raw board and the plain rating: 3.3 and 1.95, below the first 25 left only.
   * With the board weighing each position's value as the teams do, what parts a team's pick from the board
   * is mostly its needs, at the top too. The league's mean weight stays one pick.
   */
  needLift: { early: 3.7, late: 3.4 },
  /**
   * The most picks a team moving up gives: its next pick and up to two more, at most one of them next
   * year's. Real draft-day trade-ups of 2016-25 gave three picks for one in a quarter of the first-round
   * deals and a tenth of the later ones. CHOSEN.
   */
  most: 3,
  /**
   * The give in a draft-day price: neither side haggles over less than `share` of the pick's price on the
   * Market chart or `lastPicks` of the draft's last picks, whichever is more (the throw-in seventh). Real
   * sellers got a median 1.00 of the pick's price on the Market chart, a quarter of them 3% or more short
   * and a quarter 3% or more over (2016-25). CHOSEN, `share` tuned to the real number of first-round
   * trades (5.3 a draft).
   */
  slack: { share: 0.0175, lastPicks: 1 },
  /**
   * A pick today over next year: the share of next year's pick the team on the clock counts, on its own
   * chart and on the market's, past the Market chart's yearly markdown (`FUTURE_DISCOUNT`, about a round).
   * CHOSEN, tuned to the real number of draft-day trades with next year's pick (7.6 a draft, 2016-25).
   * Before, it counted next year's pick as a later draft's pick taken in any trade (`takenShare`, 0.7).
   */
  today: 0.6,
  /** The coming drafts a team offers picks from on draft day: next year's alone (REAL: 82 of 83 coming picks in draft-day trades of 2016-25 were next year's). */
  ahead: 1,
} as const;

/** The real NFL draft clock, minutes a pick by round (REAL: 10, 7, then 5 through round 6, 4 in round 7). */
export const DRAFT_CLOCK = [10, 7, 5, 5, 5, 5, 4] as const;
const clockOf = (round: number): number => DRAFT_CLOCK[Math.min(DRAFT_CLOCK.length, Math.max(1, round)) - 1]!;

/** The minutes of the real draft clock from pick `from` coming on the clock to pick `to` (indexes into the order). */
export const clockMinutes = (order: readonly { readonly round: number }[], from: number, to: number): number => {
  let minutes = 0;
  for (let j = from; j < to; j++) minutes += clockOf(order[j]!.round);
  return minutes;
};

/**
 * The chance a man at consensus place `rank` among those left is gone within the next `k` picks, with the
 * pick on the clock `pick` picks into the draft (0 the first): the live board's survival read. `k` may be
 * a weighed count of picks (know who's ahead: a pick whose team needs his position counts for more).
 */
export const survivalGone = (rank: number, k: number, pick = 0): number => {
  const s = DRAFT_TRADES.survival;
  return k <= 0 ? 0 : 1 - Math.exp((-k * s.perPick) / Math.pow(Math.max(1, rank), s.placePower) / (1 + pick / s.depth));
};

/** The give in a draft-day price for a pick priced `price` on the Market chart (`DRAFT_TRADES.slack`). */
export const draftSlack = (price: number): number =>
  Math.max(DRAFT_TRADES.slack.share * price, DRAFT_TRADES.slack.lastPicks * marketValue(PICK_COUNT));

/**
 * Move up as late as is safe: a team with picks to go before its turn lets this pick pass when the chance
 * the team on the clock takes its man (`here`), times what losing him costs (`full`: him against its best
 * left, as a share of the pick's price), is less than what moving up a pick later saves (the step to the
 * next pick's price on the Market chart, less the give). Real trade-ups of 2016-25 jumped a median 5.5
 * picks in the first round; with every team behind calling as soon as he might go, ours jumped longer
 * and the first round traded about twice as often as real ones.
 */
export const waitsAPick = (x: { here: number; full: number; price: number; nextPrice: number; slack: number }): boolean =>
  x.here * Math.max(0, x.full - 1) * x.price < x.price - x.nextPrice - x.slack;

/**
 * The live board's read of a team's own man (§4c; step 7 reads the team on the clock's too): the chance
 * he is gone before its turn, when `first` (the other team's man, if it moves up) goes first and the
 * others pick `between` before its turn; how much better taking him now is than what waiting is worth
 * (him if he lasts, else its best left); and than its best left (`full`, what losing him costs).
 * Its best left is read man by man down its own board, each gone by the same survival read (step 7: our
 * drafts stray far from the consensus order; before, the others took the consensus best `between`).
 * A man off the team's board (ADR-102 step 4: its will-not-draft list, `OFF_BOARD`) is never its best left,
 * so its read walks only the men it would take. Undefined when nobody would be left.
 */
export function waitRatio(now: { player: PlayerState; score: number }, x: {
  board: Board; consensus: Board; available: readonly PlayerState[]; byConsensus: readonly PlayerState[];
  roster: readonly PlayerState[]; rate: Rate; between: number; first?: PlayerState; pick?: number;
  /** Know who's ahead: the picks before its turn, weighed against a man at `position` (`between` when absent). */
  picksFor?: (position: Position) => number;
}): { gone: number; ratio: number; full: number } | undefined {
  const first = x.first;
  const others = first ? x.byConsensus.filter((p) => p.bio.id !== first.bio.id) : x.byConsensus;
  const place = new Map(others.map((p, i) => [p.bio.id, i + 1] as const));
  const goneOf = (p: PlayerState): number => (first?.bio.id === p.bio.id ? 1
    : x.between > 0 ? survivalGone(place.get(p.bio.id) ?? others.length, x.picksFor ? x.picksFor(p.bio.position) : x.between, x.pick ?? 0) : 0);
  const gone = goneOf(now.player);
  const ranked = choiceScores({ board: x.board, consensus: x.consensus, available: x.available, roster: x.roster, rate: x.rate, othersBeforeNext: 0 })
    .filter((c) => c.player.bio.id !== now.player.bio.id && c.player.bio.id !== first?.bio.id && (x.board.get(c.player.bio.id) ?? 0) > OFF_BOARD)
    .sort((a, b) => b.score - a.score || String(a.player.bio.id).localeCompare(String(b.player.bio.id)));
  if (ranked.length === 0) return undefined;
  let reach = 1, later = 0;
  for (const c of ranked) {
    const left = 1 - goneOf(c.player);
    later += reach * left * c.score;
    reach *= 1 - left;
    if (reach < 1e-6) break;
  }
  later += reach * ranked[ranked.length - 1]!.score;
  const wait = (1 - gone) * now.score + gone * later;
  const of = (v: number) => (v > 0 ? now.score / v : now.score > 0 ? Infinity : 1);
  return { gone, ratio: of(wait), full: of(later) };
}

export type BuzzPayload = Extract<FranchiseEvent, { type: "DRAFT_BUZZ" }>["payload"];

/**
 * The buzz for draft `draft` from its class: the consensus board's top prospects and the needs the public sees.
 * ADR-102 step 4 (contracts P4): with `leaked` (the men whose red flag leaked, by id), each of them is named
 * too, wherever the board now ranks him, with the reason "CHARACTER"; absent, the buzz is as before.
 */
export function draftBuzz(
  people: Pick<LeaguePeople, "teams" | "players" | "classes" | "heldProspects">, draft: number, rate: Rate, seed: string, consensus?: Board,
  leaked?: ReadonlySet<string>,
): BuzzPayload | undefined {
  const prospects = classMen(people, draft);
  if (!prospects || prospects.length === 0) return undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const board = consensus ?? consensusBoard(prospects, rate, seed, draft);
  const sorted = [...prospects].sort((a, b) => (board.get(b.bio.id) ?? 0) - (board.get(a.bio.id) ?? 0) || String(a.bio.id).localeCompare(String(b.bio.id)));
  const ranked = leaked && leaked.size > 0
    ? sorted.map((p, i) => ({ p, r: i + 1 })).filter((x) => x.r <= BUZZ.prospects || leaked.has(String(x.p.bio.id)))
    : sorted.slice(0, BUZZ.prospects).map((p, i) => ({ p, r: i + 1 }));
  const named = ranked.map(({ p, r }) => {
    const half = Math.round(BUZZ.spread.base + BUZZ.spread.perRank * r);
    const range = { player: p.bio.id, position: p.bio.position, from: Math.max(1, r - half), to: r + half };
    return leaked?.has(String(p.bio.id)) ? { ...range, reason: "CHARACTER" as const } : range;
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

/**
 * The offers a team moving up may make (`DRAFT_TRADES.most`): its next pick alone, or with one or two more
 * of its picks (`extras`: this draft's later ones and next year's), never two from a coming draft (`draft`
 * is the one being picked).
 */
export function draftDayOffers(next: DraftPick, extras: readonly DraftPick[], draft: number): DraftPick[][] {
  const offers: DraftPick[][] = [[next]];
  if (DRAFT_TRADES.most >= 2) for (const x of extras) offers.push([next, x]);
  if (DRAFT_TRADES.most >= 3) {
    for (let a = 0; a < extras.length; a++) for (let b = a + 1; b < extras.length; b++) {
      if (extras[a]!.draft !== draft && extras[b]!.draft !== draft) continue;
      offers.push([next, extras[a]!, extras[b]!]);
    }
  }
  return offers;
}

/** A draft day's trade hook (`DraftStepsConfig.onTheClock`), for the season just played. */
export function draftDayTrades(config: DraftTradeConfig, seed: string, state: SeasonState | undefined, staff: readonly StaffState[] | undefined): OnTheClock {
  const rounds = config.rounds ?? 7;
  const sides = new Map<TeamId, TradeSide>();
  let buzz: BuzzPayload | undefined;
  let buzzFor: unknown;
  const classRead = classReads(config.makeClass, config.rate);
  let landing: ReturnType<typeof landingReads> | undefined;
  // Step 7: each GM's habits on the draft's day (his job pressure hurries his future-pick dial).
  let habitsOf: ((gm: StaffState | undefined, team: TeamId) => GmHabits) | undefined;
  // Know who's ahead: each team's needs as the public sees them, read again when its roster changes.
  const needCache = new Map<TeamId, { size: number; needs: Set<Position> }>();

  return (v: OnTheClockView): OnTheClockTrade | undefined => {
    if (buzzFor !== v.consensus) { buzz = draftBuzz(v.people, v.draft, v.rate, seed, v.consensus); buzzFor = v.consensus; }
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
    // A pick's worth on a GM's own chart, and its price on the open market, each read once a pick on the clock.
    const worthMemo = new Map<TradeSide, Map<DraftPick, number>>();
    const worth = (side: TradeSide, p: DraftPick): number => {
      let m = worthMemo.get(side);
      if (!m) { m = new Map(); worthMemo.set(side, m); }
      let x = m.get(p);
      if (x === undefined) { x = worthOf(side, p); m.set(p, x); }
      return x;
    };
    const worthOf = (side: TradeSide, p: DraftPick): number => {
      const yearsAhead = p.draft - v.draft;
      const at = p.overall ?? landingSpread(landing!(side.gm)(p.originalTeam), yearsAhead, p.round);
      const classStrength = classOf(p.draft);
      return gmPickValue({
        at, yearsAhead, curve: side.curve, dial: side.dial, style: side.style, pressure: side.habits.pressure,
        ...(side.team.direction ? { direction: side.team.direction } : {}), ...(classStrength ? { classStrength } : {}),
      });
    };
    // A pick's price on the open market: what teams pay each other for it (the Market chart and its yearly
    // markdown, both COUNTED from real picks-only trades, most of them in draft week), where the league
    // reckons it lands. Before (to 2026-12-19), next year's pick was marked down again as a team taking it
    // counts it (`takenShare`), about two rounds in all, where real teams moving up on draft day gave next
    // year's pick of about the round they got, a round's markdown (2016-25).
    const marketMemo = new Map<DraftPick, number>();
    const market = (p: DraftPick): number => {
      let x = marketMemo.get(p);
      if (x === undefined) { x = marketOf(p); marketMemo.set(p, x); }
      return x;
    };
    const marketOf = (p: DraftPick): number => {
      const yearsAhead = p.draft - v.draft;
      const at = p.overall ?? landingSpread(landing!(undefined)(p.originalTeam), yearsAhead, p.round);
      const base = typeof at === "number" ? marketValue(at) : at.reduce((s, l) => s + l.p * marketValue(l.slot), 0);
      return base * Math.pow(FUTURE_DISCOUNT, yearsAhead) * takenShare(Math.max(0, yearsAhead - 1));
    };
    const onClock = v.order[v.index]!;
    const owner = onClock.owner;
    if (config.user && owner === config.user.team) return undefined;
    const available = v.available;
    const byConsensus = [...available].sort((a, b) => (v.consensus.get(b.bio.id) ?? 0) - (v.consensus.get(a.bio.id) ?? 0) || String(a.bio.id).localeCompare(String(b.bio.id)));
    // Know who's ahead: the needs the public sees (the buzz's line) at each team's roster as it stands. A
    // pick whose team needs a man's position counts for more in the survival read, the league's mean kept
    // at one pick (`DRAFT_TRADES.needLift`).
    const positionsLeft = [...new Set(available.map((p) => p.bio.position))];
    const needsOf = (team: TeamId): Set<Position> => {
      const roster = v.rosterOf(team);
      const had = needCache.get(team);
      if (had && had.size === roster.length) return had.needs;
      const needs = new Set(positionsLeft.filter((pos) => draftNeedAt(pos, roster, v.rate) >= BUZZ.need));
      needCache.set(team, { size: roster.length, needs });
      return needs;
    };
    const lift = onClock.round <= 3 ? DRAFT_TRADES.needLift.early : DRAFT_TRADES.needLift.late;
    const share = new Map<Position, number>();
    const shareOf = (pos: Position) => {
      let f = share.get(pos);
      if (f === undefined) { f = v.people.teams.filter((t) => needsOf(t.id).has(pos)).length / Math.max(1, v.people.teams.length); share.set(pos, f); }
      return f;
    };
    /** A pick's weight against a man at `pos`. */
    const weightOf = (team: TeamId, pos: Position) => {
      const f = shareOf(pos);
      return (needsOf(team).has(pos) ? lift : 1) / (f * lift + 1 - f);
    };
    /** The picks from `from` (in the order) up to but not including `to`, weighed against a man at each position. */
    const picksFor = (from: number, to: number) => {
      const memo = new Map<Position, number>();
      return (pos: Position) => {
        let n = memo.get(pos);
        if (n === undefined) { n = 0; for (let m = from; m < to; m++) n += weightOf(v.order[m]!.owner, pos); memo.set(pos, n); }
        return n;
      };
    };
    const price = market(onClock);
    const slack = draftSlack(price);
    const tried = new Set<TeamId>([owner]);
    const teams = new Set(v.order.slice(v.index).map((p) => p.owner)).size;
    for (let j = v.index + 1; j < v.order.length && tried.size < teams; j++) {
      // A team further off than its phone time is not calling yet.
      if (clockMinutes(v.order, v.index, j) > DRAFT_TRADES.phoneMinutes) break;
      const team = v.order[j]!.owner;
      if (tried.has(team) || team === config.user?.team) continue;
      tried.add(team);
      const roster = v.rosterOf(team);
      const board = v.boardOf(team);
      // The man it wants now, and whether the others take him before its turn (the survival read).
      const now = choose({ board, consensus: v.consensus, available, roster, rate: v.rate, othersBeforeNext: j - v.index - 1 });
      const k = j - v.index;
      // What waiting is worth: him if he lasts, else the best left (the live board's survival odds).
      const read = waitRatio(now, { board, consensus: v.consensus, available, byConsensus, roster, rate: v.rate, between: k, pick: v.index, picksFor: picksFor(v.index, j) });
      if (!read || read.gone < DRAFT_TRADES.worry) continue;
      // Move up as late as is safe: with picks to go before its turn, it lets this one pass while the team
      // on the clock is unlikely enough to take him (that team's need for his position read).
      if (k > 1) {
        const place = byConsensus.findIndex((p) => p.bio.id === now.player.bio.id) + 1;
        const here = survivalGone(place, weightOf(owner, now.player.bio.position), v.index);
        if (waitsAPick({ here, full: read.full, price, nextPrice: market(v.order[v.index + 1]!), slack })) continue;
      }
      const behind = v.order.slice(j + 1).map((p) => p.owner);
      const ransom = qbRansom(buzz, now.player, team, behind);
      const cap = ransom > 0 ? 1 + QB_RANSOM.most : DRAFT_TRADES.urgency;
      const seller = sideOf(owner);
      const theirs = v.order[j]!;
      // The pick on the clock at its market price, more by how much better the man is than waiting, and the give.
      const maxPay = price * Math.min(cap, Math.max(1, read.ratio)) + slack;
      // Step 7: the team on the clock weighs its own man the same way. Moving down to the caller's place,
      // the man it would take now may be gone by then: the caller's own man, or taken by the others
      // between (its survival read). Before, it asked only its chart's worth of the pick, and first
      // rounds traded about three times as often as real ones (5.3 a year).
      const sBoard = v.boardOf(owner), sRoster = v.rosterOf(owner);
      const sNow = choose({ board: sBoard, consensus: v.consensus, available, roster: sRoster, rate: v.rate, othersBeforeNext: k });
      const sRead = waitRatio(sNow, { board: sBoard, consensus: v.consensus, available, byConsensus, roster: sRoster, rate: v.rate, between: k - 1, first: now.player, pick: v.index, picksFor: picksFor(v.index + 1, j) });
      const need = worth(seller, onClock) * (1 + ransom) * Math.min(DRAFT_TRADES.urgency, Math.max(1, sRead?.ratio ?? 1));
      // Step 7: and no team sells its pick for less than the open market pays for it, the give aside (other
      // teams would pay that): a GM whose own chart rates the pick lower still asks the market's price.
      // Before, a team that rated its first-round pick near the picks behind it (the surplus chart is flat
      // there) swapped it for one of them straight or near it (sellers got a median 0.91 of the pick on the
      // Market chart), and first rounds traded about three times as often as real ones.
      const marketNeed = price * (1 + ransom) - slack;
      // Its next pick, alone or with up to two more of its picks (this draft's later ones, next year's).
      const extras: DraftPick[] = [
        ...v.order.filter((p, x) => x > j && p.owner === team),
        ...heldPicks(team, v.people, Array.from({ length: DRAFT_TRADES.ahead }, (_, i) => v.draft + 1 + i), rounds),
      ];
      const offers = draftDayOffers(theirs, extras, v.draft);
      // Step 7: the team on the clock may send back one of its later picks in this draft, to even out a
      // price that one more pick overshoots (real day-three trades 2016-25: 14% two picks for two).
      const backs: (DraftPick | undefined)[] = [undefined, ...v.order.filter((p, x) => x > v.index && p.owner === owner)];
      // A pick today over next year: the team on the clock counts a coming draft's pick at part of its worth
      // and of its price, and marks a later draft's down again for each draft past next year (`takenShare`).
      const today = (p: DraftPick) => (p.draft > v.draft ? DRAFT_TRADES.today : 1);
      const taken = (p: DraftPick) => worth(seller, p) * takenShare(Math.max(0, p.draft - v.draft - 1)) * today(p);
      // The simplest deal that works: this draft's picks alone, then with next year's pick, then with a pick
      // sent back (step 7; real draft-day trades of 2016-25: 24% with a later draft's pick, two picks for two
      // 14% on day three); and of those the cheapest to the caller, each pick in it counting the give
      // (a pick more is not worth a small saving). CHOSEN order.
      const tier = (x: { o: DraftPick[]; y: DraftPick | undefined }) => (x.y ? 2 : x.o.some((p) => p.draft !== v.draft) ? 1 : 0);
      const priced = offers.flatMap((o) => {
        const cost = o.reduce((s, p) => s + market(p), 0), get = o.reduce((s, p) => s + taken(p), 0);
        const open = o.reduce((s, p) => s + market(p) * today(p), 0);
        // A pick sent back evens out this draft's picks only: no real deal both reaches into a coming draft
        // and makes change (step 7: allowed, half our draft-day deals did both, odd ones such as a seventh
        // and a later seventh for a seventh and a coming fourth).
        const evens = o.every((p) => p.draft === v.draft) ? backs : [undefined];
        return evens.map((y) => ({
          o, y, pieces: o.length + (y ? 1 : 0),
          cost: cost - (y ? market(y) : 0), get: get - (y ? worth(seller, y) : 0), open: open - (y ? market(y) : 0),
        }));
      }).filter((x) => x.cost <= maxPay && x.get >= need && x.open >= marketNeed)
        .sort((a, b) => tier(a) - tier(b) || a.cost + slack * a.pieces - (b.cost + slack * b.pieces) || a.cost - b.cost);
      const deal = priced[0];
      if (!deal) continue;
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
      const order = v.order.map((p, x) => (x === v.index || p === deal.y ? { ...p, owner: team } : thisDraft.has(p) ? { ...p, owner } : p));
      const moved = deal.o.filter((p) => p.draft !== v.draft).map((p) => ({ draft: p.draft, round: p.round, originalTeam: p.originalTeam, kind: p.kind, to: owner }));
      return { order, moved, events };
    }
    return undefined;
  };
}

/** For tests: the prospects a buzz names at a position. */
export const buzzedAt = (b: BuzzPayload, position: Position): PlayerId[] => b.prospects.filter((x) => x.position === position).map((x) => x.player);
