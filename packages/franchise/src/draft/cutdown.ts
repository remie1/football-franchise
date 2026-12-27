/**
 * Cut-down day (ADR-086 §8, D5): every team gets down to its 53, newer players it lets go can be
 * claimed off waivers, and each team fills a practice squad.
 *
 * - The 53: the best at each position up to the number a roster carries there (ADR-079's shape, so
 *   every formation can still be fielded), then the best of the rest for any spot left. Close calls
 *   lean the way the head coach leans (ADR-087 F3), when a lean is given.
 * - Waivers: a cut player with under four seasons in the league can be claimed, in waiver order
 *   (the last draft's order), by a team he would make better at his position; that team lets its
 *   weakest player there go. Veterans become free agents at once.
 * - Practice squad: up to 16 newer players, the team's own cuts first, then the best unclaimed.
 * Everyone else let go becomes a free agent.
 *
 * ADR-085 step 15 (the owner's pick, 2026-11-28: build it, switched off), two real rules of the days
 * after the cuts:
 * - The street market (`streetMarket`): right after the waivers, a veteran on the street signs a
 *   one-year minimum with a team whose 53 he makes better by its own cut-down judgment, his pay
 *   counted; the weakest man it kept at his position is let go.
 * - Veterans on practice squads (`squadVeterans`): up to six of a squad's places for men of any
 *   experience.
 * Money (ADR-085): a cut ends the player's deal and leaves its bonus and guarantees as dead money; a
 * claiming team takes on the rest of his salaries; a practice-squad player signs a squad deal. With the
 * season's room (`seasonRoom`, step 15 part 3) a claim and a street signing are made within the room the
 * team has with every deal counted, as they will be when the season opens.
 *
 * ADR-085 step 14's medical read for men under contract (`MedicalRead.underContract`, switched off): a
 * man his team's doctors did not clear (`outAtCamp`) cannot win a place on its 53, so the cut lets him go
 * unless the team keeps every man it has at his position, its roster is down to the limit anyway, or
 * cutting him would save it nothing this season; no team claims him off waivers or signs him to its
 * practice squad.
 */
import {
  compareStamps, type CalendarStamp, type FranchiseEvent, type LeagueRules, type PlayerContract, type PlayerId, type PlayerState, type Position, type Team, type TeamId,
} from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { WANTED, type Rate } from "./board.js";
import { claimedDeal, creditedSeasons, flatCap, liveContract, release, signSquad, signStreetVeteran, type CapForSeason } from "./money.js";
import { capCount, capNumber, payLeft, releasePlayer, transactionYear, type WeeklyPay } from "../cap/money.js";
import { TAG_GROUP } from "../cap/rules.js";
import { marketCurves, pointPrice, type PriceList } from "../cap/value.js";
import type { AheadView } from "../cap/ahead.js";
import { seatFuture, type SeatDoubt } from "../cap/seatFuture.js";
import { minimumSalary } from "../cap/signings.js";
import { seasonRooms } from "../cap/seasonRoom.js";
import { barredAt, outAtCamp, type MedicalRead } from "../cap/medicalRead.js";
import { takesMinimum, type LowestPrice } from "../cap/negotiation.js";

export type CoachLean = "INCUMBENT" | "VETERAN" | "FORM";
/** Rating points a coach's lean is worth in a close call. */
export const LEAN_POINTS = 1.5;
/** Seasons in the league under which a cut player goes through waivers and can join a practice squad. */
export const NEWER_PLAYER_SEASONS = 4;
/** A claim needs the player to be this much better than the claiming team's weakest at his position. */
export const CLAIM_MARGIN = 8;
/**
 * ADR-085 step 14, §3.2 (owner's "okay", 2026-11-06): in a close call the cheaper man wins. What a cut
 * would save this season (his cap number less the dead money the cut leaves this season) counts
 * against keeping him, read in rating points at his market's price of a point (`pointPrice`), up to
 * this many points (CHOSEN: close calls only).
 */
export const SAVING_MOST = 3;
/**
 * Step 15, the street market: how much better than the weakest man a team kept at his position, by its
 * own cut-down score, a veteran off the street must be. CHOSEN: 0, the same judgment the team cut by.
 */
export const STREET_MARGIN = 0;
/** Step 15: practice-squad places open to men of any experience. REPORTED: six since 2022 (the CBA's). */
export const SQUAD_VETERANS = 6;

export interface CutdownInput {
  season: number;
  rules: LeagueRules;
  /** Today's rating: the depth charts, and the order the cut men go through waivers. */
  rate: Rate;
  /**
   * How a team judges a man for its 53, its claims and its practice squad (ADR-085 step 13: ahead,
   * through its GM's eyes). Default: `rate`.
   */
  rateFor?: (team: TeamId) => Rate;
  lean?: (team: TeamId) => CoachLean | undefined;
  /** When the cuts are made (default: the rules' cut-down day). */
  at?: CalendarStamp;
  /** The cap by season, for practice-squad pay (default: flat at the rules' cap). */
  cap?: CapForSeason;
  /** ADR-085 step 14: how the market prices a man, for a cut's saving in rating points (default "rank"). */
  priceList?: PriceList;
  /**
   * ADR-085 step 15, the street market (switched off by default). Right after the waivers, teams in
   * waiver order each sign at most one veteran a pass (four or more seasons in the league, fit to play,
   * on the street before today or cut today and not claimed) whose cut-down score (his judged rating,
   * less his minimum in rating points, plus the coach's lean) beats the weakest man the team kept at his
   * position by more than `STREET_MARGIN`; that man is let go (never one it signed off the street today).
   * Passes go on until one signs nobody.
   */
  streetMarket?: boolean;
  /** ADR-085 step 15: up to `SQUAD_VETERANS` practice-squad places for men of any experience (switched off by default). */
  squadVeterans?: boolean;
  /**
   * ADR-085 step 14's medical read (`LeagueYearConfig.medicalRead`, handed on by the draft's steps;
   * absent by default): a man no team's doctors cleared is not on the street market or a practice squad.
   * With its part for men under contract (`underContract`), a man his team did not clear cannot win a
   * place on its 53 and is claimed by no team (the module's note).
   */
  medicalRead?: MedicalRead;
  /**
   * ADR-085 step 14's small walk-away (`LeagueYearConfig.lowestPrice`, handed on by the draft's steps;
   * absent by default): a veteran whose least is above his minimum turns the street market's one-year
   * minimum down, and a practice squad's pay with it.
   */
  lowestPrice?: LowestPrice;
  /** The view ahead behind `rateFor`, for the seat's future (`seatFuture`). */
  view?: AheadView;
  /**
   * ADR-085 step 14's seat's future (`seatFuture.ts`; `LeagueYearConfig.seat`, handed on by the draft's
   * steps; absent by default): each man's coming seasons on his deal over their pay, in rating points at
   * his market's price of a point, count for keeping him, read over his GM's doubt ("wide" or "view").
   * Needs `view`.
   */
  seatFuture?: SeatDoubt;
  /**
   * Real teams' cap habit B (ADR-085, "Real teams' cap habits"): a cut's cost to next season's cap counts
   * against what it saves this season (`cutSaving`). On by default; `false` turns it off.
   */
  uncuttable?: boolean;
  /** ADR-085 step 15 part 3 (`LeagueYearConfig.seasonRoom`, handed on by the draft's steps; absent by default): claims and street signings within each team's room. */
  seasonRoom?: boolean;
}

/** Seasons in the league: credited seasons (ADR-085 K5) when kept, else read from the draft line. */
export function seasonsIn(p: PlayerState, season: number): number {
  if (p.bio.creditedSeasons !== undefined) return p.bio.creditedSeasons;
  const d = p.bio.draft;
  if (typeof d === "object") return Math.max(0, season - d.year);
  return Math.max(0, p.bio.age - 22);
}

const isNewer = (p: PlayerState, season: number) => seasonsIn(p, season) < NEWER_PLAYER_SEASONS;

/** Each market group's price of a rating point (`pointPrice`), from the book as it stands (ADR-085 step 14, §3.2). */
export type PointPrices = ReadonlyMap<(typeof TAG_GROUP)[Position], number>;
export function pointPrices(
  contracts: readonly PlayerContract[], players: readonly PlayerState[], season: number, rate: Rate, cap: CapForSeason, priceList?: PriceList,
): PointPrices {
  return new Map([...marketCurves(contracts, players, season, rate, cap, priceList)].map(([g, c]) => [g, pointPrice(c)]));
}

/**
 * ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`): what a man let go in the season is owed under weekly pay,
 * the season's paychecks and whether he is vested (`NEWER_PLAYER_SEASONS` or more behind him). Undefined with
 * weekly pay off (`weeks` absent): his whole season, as `releasePlayer` charges without it.
 */
export const weeklyPayOf = (p: PlayerState, season: number, weeks: number | undefined): WeeklyPay | undefined =>
  (weeks === undefined ? undefined : { weeks, vested: !isNewer(p, season) });

/**
 * What cutting him at `at` would save his team this season, in dollars: what he counts less the dead money
 * the cut leaves this season (none or less when it leaves as much or more). 0 when he has no deal with
 * the team for this season. `weeks`: the season's paychecks under weekly pay, which leaves a man cut in the
 * season owed only what he has earned.
 */
export function cutSavesThisSeason(contracts: readonly PlayerContract[], p: PlayerState, team: TeamId, at: CalendarStamp, weeks?: number): number {
  const c = liveContract(contracts, p.bio.id, at);
  if (!c || c.team !== team) return 0;
  const year = transactionYear(at);
  const now = c.years.find((y) => y.season === year);
  if (!now) return 0;
  const weekly = weeklyPayOf(p, year, weeks);
  return capCount(c, now) - releasePlayer(c, at, weekly ? { weekly } : {}).charges.filter((x) => x.season === year).reduce((s, x) => s + x.amount, 0);
}

/**
 * Real teams' cap habit B (ADR-085, "Real teams' cap habits", 2026-12-18): what cutting him at `at` adds
 * to next season's cap, in dollars. After June 1 his bonus and guarantees still to come land there (a
 * release before June 1 charges this season alone). 0 when he has no deal with the team.
 */
export function cutAddsNextSeason(contracts: readonly PlayerContract[], p: PlayerState, team: TeamId, at: CalendarStamp): number {
  const c = liveContract(contracts, p.bio.id, at);
  if (!c || c.team !== team) return 0;
  const year = transactionYear(at);
  return releasePlayer(c, at).charges.filter((x) => x.season === year + 1).reduce((s, x) => s + x.amount, 0);
}

/**
 * Habit B: the most rating points a cut's cost can weigh for keeping a man (CHOSEN: a man whose cut
 * costs more than it saves stays unless he is this much worse than the man who would take his place).
 */
export const UNCUTTABLE_MOST = 30;

/**
 * §3.2: what cutting him at `at` would save his team this season, in rating points at his market's price
 * of a point, up to `SAVING_MOST`. With habit B (`uncuttable`), what the cut adds to next season's cap
 * counts against it, and a cut that costs more than it saves weighs for keeping him, up to `UNCUTTABLE_MOST`.
 * Under weekly pay (`weeks`), a cut in the season saves only the checks he has not earned, over the price of a
 * point for the weeks they cover (one at the least), so a man's pay weighs as it did on cut-down day.
 */
export function cutSaving(
  contracts: readonly PlayerContract[], prices: PointPrices, p: PlayerState, team: TeamId, at: CalendarStamp, uncuttable = true, weeks?: number,
): number {
  const price = (prices.get(TAG_GROUP[p.bio.position]) ?? 0) * (weeks === undefined ? 1 : Math.max(payLeft(at, weeks), 1 / weeks));
  if (price <= 0) return 0;
  const saves = Math.max(0, cutSavesThisSeason(contracts, p, team, at, weeks));
  if (!uncuttable) return Math.min(SAVING_MOST, saves / price);
  return Math.max(-UNCUTTABLE_MOST, Math.min(SAVING_MOST, (saves - cutAddsNextSeason(contracts, p, team, at)) / price));
}

/** A close call leans the way the head coach leans (ADR-087 F3), in rating points. */
export function leanFor(p: PlayerState, lean: CoachLean | undefined, season: number): number {
  return (lean === "VETERAN" && p.bio.age >= 27 ? LEAN_POINTS : 0) + (lean === "INCUMBENT" && seasonsIn(p, season) > 0 ? LEAN_POINTS : 0);
}

/** Step 15: what signing a man off the street costs, his minimum in rating points at his market's price of a point, up to `SAVING_MOST`. */
export function minimumCost(prices: PointPrices, p: PlayerState, season: number, cap: CapForSeason): number {
  const price = prices.get(TAG_GROUP[p.bio.position]) ?? 0;
  return price > 0 ? Math.min(SAVING_MOST, minimumSalary(season, creditedSeasons(p), cap) / price) : 0;
}

export function runCutdown(people: LeaguePeople, input: CutdownInput): { people: LeaguePeople; events: FranchiseEvent[] } {
  const { season, rules, rate } = input;
  const judge = input.rateFor ?? (() => rate);
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const events: FranchiseEvent[] = [];
  const limit = rules.rosterLimit;
  const psLimit = rules.practiceSquadLimit;
  const kept = new Map<TeamId, PlayerState[]>();
  const cutFrom = new Map<string, TeamId>();
  const day = rules.cutdown ?? { phase: "PRESEASON", week: 3, day: 2 };
  const at: CalendarStamp = input.at ?? { season, phase: day.phase as CalendarStamp["phase"], week: day.week, day: day.day };
  const cap = input.cap ?? flatCap(rules);
  const contracts = [...(people.contracts ?? [])];
  const deadMoney = [...(people.deadMoney ?? [])];
  /** Each team's room with every deal counted (the season's room); undefined without it. */
  const rooms = input.seasonRoom === true ? seasonRooms({ at, season, weeks: rules.weeksPerSeason, cap, book: { contracts, dead: deadMoney, events }, people, byId }) : undefined;
  /** Can the team take a man on at `pay` this season for `out`, whom it lets go? */
  const affords = (team: TeamId, pay: number, out: PlayerState) =>
    !rooms || pay - cutSavesThisSeason(contracts, out, team, at) <= Math.max(0, rooms.left(team));
  const cut = (player: PlayerId, team: TeamId) => {
    events.push(...release(contracts, deadMoney, player, team, at));
    rooms?.changed(team);
  };
  // §3.2: what each cut would save this season, in rating points at his market's price of a point.
  const prices = pointPrices(contracts, people.players, season, rate, cap, input.priceList);
  const savingPoints = (p: PlayerState, team: TeamId): number => cutSaving(contracts, prices, p, team, at, input.uncuttable !== false);
  // The seat's future (`input.seatFuture`): each man's coming years on his deal over their pay, in rating
  // points at his market's price of a point, for keeping him.
  const seatDoubt = input.seatFuture;
  const curvesNow = seatDoubt && input.view ? marketCurves(contracts, people.players, season, rate, cap, input.priceList) : undefined;
  const futurePoints = (p: PlayerState, team: TeamId): number => {
    const view = input.view;
    if (!seatDoubt || !view) return 0;
    const c = liveContract(contracts, p.bio.id, at);
    const price = prices.get(TAG_GROUP[p.bio.position]) ?? 0;
    if (!c || c.team !== team || price <= 0) return 0;
    const later = c.years.filter((y) => !y.voidYear && y.season > season).map((y) => ({ season: y.season, pay: capNumber(y) }));
    if (later.length === 0) return 0;
    const today = rate(p);
    const cs = seasonsIn(p, season);
    return seatFuture({
      later, season, horizon: view.yearsAhead(team),
      mean: (k) => today + view.changeAt(team, p, k),
      doubt: (k) => view.doubtAt(team, p, k, seatDoubt),
      curve: curvesNow?.get(TAG_GROUP[p.bio.position]), cap,
      minimum: (s, k) => minimumSalary(s, cs + k, cap),
    }) / price;
  };

  // A close call leans the way the head coach leans (ADR-087 F3).
  const leanPoints = (p: PlayerState, lean: CoachLean | undefined) => leanFor(p, lean, season);

  // Step 14's medical read for men under contract: a man his team's doctors did not clear (out at camp)
  // cannot win a place on its 53, unless cutting him would save it nothing this season.
  const outNow = (p: PlayerState) => outAtCamp(p, people.playerMemory, input.medicalRead, at, contracts, rules.weeksPerSeason);
  for (const team of people.teams) {
    const roster = team.roster.map((id) => byId.get(String(id))!);
    const lean = input.lean?.(team.id);
    const judged = judge(team.id);
    const money = new Map(roster.length > limit ? roster.map((p) => [p, savingPoints(p, team.id)]) : []);
    const future = new Map(roster.length > limit && seatDoubt ? roster.map((p) => [p, futurePoints(p, team.id)]) : []);
    const score = (p: PlayerState) => judged(p) - (money.get(p) ?? 0) + (future.get(p) ?? 0) + leanPoints(p, lean);
    if (roster.length <= limit) { kept.set(team.id, roster); continue; }
    const out = new Set(input.medicalRead?.underContract === true
      ? roster.filter((p) => outNow(p) && cutSavesThisSeason(contracts, p, team.id, at)
        - (input.uncuttable !== false ? cutAddsNextSeason(contracts, p, team.id, at) : 0) > 0) : []);
    const rank = (a: PlayerState, b: PlayerState) =>
      Number(out.has(a)) - Number(out.has(b)) || score(b) - score(a) || String(a.bio.id).localeCompare(String(b.bio.id));
    const keep: PlayerState[] = [];
    const rest: PlayerState[] = [];
    const byPos = new Map<Position, PlayerState[]>();
    for (const p of roster) byPos.set(p.bio.position, [...(byPos.get(p.bio.position) ?? []), p]);
    for (const [pos, list] of byPos) {
      list.sort(rank);
      keep.push(...list.slice(0, WANTED[pos]));
      rest.push(...list.slice(WANTED[pos]));
    }
    rest.sort(rank);
    while (keep.length < limit && rest.length > 0) keep.push(rest.shift()!);
    kept.set(team.id, keep);
    for (const p of rest) {
      cutFrom.set(String(p.bio.id), team.id);
      cut(p.bio.id, team.id);
    }
  }

  // Waivers, best player first, claims in waiver order.
  const order = people.waiverOrder ?? people.teams.map((t) => t.id);
  const claimed = new Set<string>();
  const waived = [...cutFrom.keys()].map((id) => byId.get(id)!).filter((p) => isNewer(p, season))
    .sort((a, b) => rate(b) - rate(a) || String(a.bio.id).localeCompare(String(b.bio.id)));
  // What cutting each man would save his team, kept from one claim to the next: the book changes only when a
  // claim lands (the claimed man's deal, the release of the man he replaces), and reading it afresh for every
  // comparison of every team's men for every man on waivers grew with the book, which keeps every deal ever
  // signed. The same values as `savingPoints`, read once between claims.
  const saved = new Map<string, number>();
  const savedPoints = (q: PlayerState, team: TeamId): number => {
    const key = `${String(team)}|${String(q.bio.id)}`;
    let v = saved.get(key);
    if (v === undefined) {
      v = savingPoints(q, team);
      saved.set(key, v);
    }
    return v;
  };
  for (const p of waived) {
    // Step 14's medical read for men under contract: no team's doctors clear a man his own did not.
    if (outNow(p)) continue;
    for (const team of order) {
      if (team === cutFrom.get(String(p.bio.id))) continue;
      const roster = kept.get(team)!;
      const judged = judge(team);
      // Habit B (`uncuttable`): the man it lets go to make room is weighed as the cut weighed him, a cut that
      // costs more next season than it saves counting for keeping him (turned off, today's rating alone).
      const hold = (q: PlayerState) => judged(q) + (input.uncuttable !== false ? Math.max(0, -savedPoints(q, team)) : 0);
      const here = roster.filter((q) => q.bio.position === p.bio.position).sort((a, b) => hold(a) - hold(b));
      const weakest = here[0];
      if (!weakest || judged(p) < hold(weakest) + CLAIM_MARGIN) continue;
      // The deal his old team just ended for him (release marks it ended at this day).
      const old = [...contracts].reverse().find((c) => String(c.player) === String(p.bio.id) && c.ended !== undefined && compareStamps(c.ended.at, at) === 0);
      const deal = claimedDeal(old, team, at);
      const thisYear = deal?.years.find((y) => y.season === season);
      if (thisYear && !affords(team, capNumber(thisYear), weakest)) continue;
      kept.set(team, [...roster.filter((q) => q !== weakest), p]);
      claimed.add(String(p.bio.id));
      events.push({ type: "WAIVER_CLAIMED", payload: { player: p.bio.id, from: cutFrom.get(String(p.bio.id))!, to: team } });
      if (deal) contracts.push(deal);
      cutFrom.set(String(weakest.bio.id), team);
      claimed.delete(String(weakest.bio.id));
      cut(weakest.bio.id, team);
      // The book changed: every saving is read afresh from here.
      saved.clear();
      break;
    }
  }

  // Step 15: a man fit to play today (no injury, or one he plays through).
  const fitNow = (p: PlayerState) => p.condition.injury === undefined || p.condition.injury.playable;
  // Step 14's medical read: a man no team's doctors cleared signs nowhere today.
  const barred = (p: PlayerState) => barredAt(p, people.playerMemory, input.medicalRead, at, contracts, input.rules.weeksPerSeason);
  // Step 14's small walk-away: a man whose least is above his minimum takes no minimum deal today, nor a
  // squad's lower pay (switched off, everyone does). What he earned last is read from the morning's book.
  const willing = takesMinimum(input.lowestPrice, people.contracts);
  const takesMinimumNow = (p: PlayerState) => willing(p, minimumSalary(season, creditedSeasons(p), cap));

  // Step 15, the street market: real teams sign released veterans in the days after the cuts.
  if (input.streetMarket) {
    const street = new Map<string, PlayerState>();
    const onStreet = (p: PlayerState | undefined) => {
      if (p && !isNewer(p, season) && fitNow(p) && p.bio.draft !== "PROSPECT" && !barred(p) && takesMinimumNow(p)) street.set(String(p.bio.id), p);
    };
    for (const id of people.freeAgents) onStreet(byId.get(String(id)));
    for (const id of cutFrom.keys()) if (!claimed.has(id)) onStreet(byId.get(id));
    // Each team's cut-down score: a kept man's as the cut read it (judged, less what cutting him saves,
    // plus the lean), a street veteran's with his minimum's cost in its place. Fixed for the day.
    const scores = new Map<TeamId, { kept: (p: PlayerState) => number; street: (p: PlayerState) => number }>();
    const scoresOf = (team: TeamId) => {
      let s = scores.get(team);
      if (!s) {
        const judged = judge(team);
        const lean = input.lean?.(team);
        const memo = (f: (p: PlayerState) => number) => {
          const cache = new Map<string, number>();
          return (p: PlayerState) => {
            let v = cache.get(String(p.bio.id));
            if (v === undefined) { v = f(p); cache.set(String(p.bio.id), v); }
            return v;
          };
        };
        s = {
          kept: memo((p) => judged(p) - savingPoints(p, team) + leanPoints(p, lean)),
          street: memo((p) => judged(p) - minimumCost(prices, p, season, cap) + leanPoints(p, lean)),
        };
        scores.set(team, s);
      }
      return s;
    };
    // A man a team signs off the street today is its pick of the day: it does not let him go the same day.
    const signedToday = new Set<string>();
    for (let signed = true; signed && street.size > 0;) {
      signed = false;
      for (const team of order) {
        if (street.size === 0) break;
        const roster = kept.get(team);
        if (!roster) continue;
        const s = scoresOf(team);
        const weakest = new Map<Position, PlayerState>();
        for (const q of roster) {
          if (signedToday.has(String(q.bio.id))) continue;
          const w = weakest.get(q.bio.position);
          if (!w || s.kept(q) < s.kept(w) || (s.kept(q) === s.kept(w) && String(q.bio.id) > String(w.bio.id))) weakest.set(q.bio.position, q);
        }
        let best: { vet: PlayerState; out: PlayerState; gain: number } | undefined;
        for (const vet of street.values()) {
          const out = weakest.get(vet.bio.position);
          if (!out) continue;
          const gain = s.street(vet) - s.kept(out);
          if (gain > STREET_MARGIN && (!best || gain > best.gain || (gain === best.gain && String(vet.bio.id) < String(best.vet.bio.id)))
            && affords(team, minimumSalary(season, creditedSeasons(vet), cap), out)) {
            best = { vet, out, gain };
          }
        }
        if (!best) continue;
        const { vet, out } = best;
        kept.set(team, [...roster.filter((q) => q !== out), vet]);
        street.delete(String(vet.bio.id));
        signedToday.add(String(vet.bio.id));
        claimed.add(String(vet.bio.id));
        const { contract, event } = signStreetVeteran(vet, team, season, at, cap);
        contracts.push(contract);
        events.push(event);
        claimed.delete(String(out.bio.id));
        cutFrom.set(String(out.bio.id), team);
        cut(out.bio.id, team);
        onStreet(out);
        signed = true;
      }
    }
  }

  // Practice squads: men already on one stay (on their deals); the room left goes to the team's own
  // cuts first, then the best unclaimed newer players, in waiver order. With `squadVeterans` (step 15),
  // up to SQUAD_VETERANS of a squad's men may have any number of seasons: veterans cut today, and fit
  // veterans already on the street.
  const onRoster = new Set([...kept.values()].flat().map((p) => String(p.bio.id)));
  const already = new Map(people.teams.map((t) => [t.id, (t.practiceSquad ?? [])
    .map((id) => byId.get(String(id))!).filter((p) => p.teamId === t.id && !onRoster.has(String(p.bio.id)))]));
  const unsigned = [...cutFrom.keys()].filter((id) => !claimed.has(id)).map((id) => byId.get(id)!);
  const squads = new Map<TeamId, PlayerState[]>();
  const taken = new Set<string>();
  const veterans = input.squadVeterans === true;
  const vetsOn = new Map(people.teams.map((t) => [t.id, (already.get(t.id) ?? []).filter((p) => !isNewer(p, season)).length]));
  // Step 14's medical read for men under contract: a man cut today whom his team's doctors did not clear
  // signs no squad deal either (switched off, nobody is out).
  const squadable = (p: PlayerState, team: TeamId) => (isNewer(p, season) || (veterans && (vetsOn.get(team) ?? 0) < SQUAD_VETERANS)) && takesMinimumNow(p) && !outNow(p);
  const join = (p: PlayerState, team: TeamId, squad: PlayerState[]) => {
    taken.add(String(p.bio.id));
    squad.push(p);
    if (!isNewer(p, season)) vetsOn.set(team, (vetsOn.get(team) ?? 0) + 1);
  };
  const byRate = (r: Rate) => (a: PlayerState, b: PlayerState) => r(b) - r(a) || String(a.bio.id).localeCompare(String(b.bio.id));
  for (const team of order) {
    const room = Math.max(0, psLimit - (already.get(team)?.length ?? 0));
    const own: PlayerState[] = [];
    for (const p of unsigned.filter((q) => cutFrom.get(String(q.bio.id)) === team && (veterans || isNewer(q, season))).sort(byRate(judge(team)))) {
      if (own.length >= room) break;
      if (squadable(p, team)) join(p, team, own);
    }
    squads.set(team, own);
  }
  const streetVeterans = veterans
    ? people.freeAgents.map((id) => byId.get(String(id))).filter((p): p is PlayerState =>
      p !== undefined && !claimed.has(String(p.bio.id)) && !isNewer(p, season) && p.bio.draft !== "PROSPECT" && fitNow(p) && !barred(p))
    : [];
  const pool = [...unsigned.filter((p) => !taken.has(String(p.bio.id)) && (veterans || isNewer(p, season))), ...streetVeterans];
  // Each team takes the best left by its own judgment: the pool in its order, made when it first picks.
  const orders = new Map<TeamId, PlayerState[]>();
  const orderFor = (team: TeamId): PlayerState[] => {
    let o = orders.get(team);
    if (!o) {
      const judged = judge(team);
      const value = new Map(pool.map((p) => [p, judged(p)]));
      o = [...pool].sort((a, b) => value.get(b)! - value.get(a)! || String(a.bio.id).localeCompare(String(b.bio.id)));
      orders.set(team, o);
    }
    return o;
  };
  for (let more = true; more;) {
    more = false;
    for (const team of order) {
      const squad = squads.get(team)!;
      if (squad.length + (already.get(team)?.length ?? 0) >= psLimit) continue;
      const next = orderFor(team).find((p) => !taken.has(String(p.bio.id)) && squadable(p, team));
      if (!next) continue;
      join(next, team, squad);
      more = true;
    }
  }

  for (const [team, list] of squads) {
    for (const p of list) {
      const { contract, event } = signSquad(p, team, season, at, cap);
      contracts.push(contract);
      events.push(event);
    }
    squads.set(team, [...(already.get(team) ?? []), ...list]);
  }

  // Write back: rosters, depth charts best first, practice squads, free agents.
  const teamOf = new Map<string, TeamId>();
  for (const [team, list] of kept) for (const p of list) teamOf.set(String(p.bio.id), team);
  for (const [team, list] of squads) for (const p of list) teamOf.set(String(p.bio.id), team);
  const players = people.players.map((p) => {
    const team = teamOf.get(String(p.bio.id));
    if (team !== undefined) return p.teamId === team ? p : { ...p, teamId: team };
    if (cutFrom.has(String(p.bio.id))) { const { teamId: _gone, ...rest } = p; return rest as PlayerState; }
    return p;
  });
  // Free agents in the players' order, as a loaded save lists them (`peopleFromSave`).
  const free = new Set([...people.freeAgents.map(String), ...cutFrom.keys()].filter((id) => !teamOf.has(id)));
  const freeAgents = players.filter((p) => free.has(String(p.bio.id))).map((p) => p.bio.id);
  const teams: Team[] = people.teams.map((t) => {
    const list = kept.get(t.id)!;
    const depthChart: Team["depthChart"] = {};
    for (const p of [...list].sort((a, b) => rate(b) - rate(a))) (depthChart[p.bio.position] ??= []).push(p.bio.id);
    return { ...t, roster: list.map((p) => p.bio.id), depthChart, practiceSquad: squads.get(t.id)!.map((p) => p.bio.id) };
  });
  return { people: { ...people, teams, players, freeAgents, contracts, deadMoney }, events };
}
