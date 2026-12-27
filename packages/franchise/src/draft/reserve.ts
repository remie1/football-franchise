/**
 * Injured reserve and the season's signings (ADR-085 step 15 part 2; the owner's typed yes for contracts
 * edits R1 to R3, 2026-11-28). Built switched off: `DraftStepsConfig.injuredReserve`.
 *
 * The real rules copied (REPORTED: the league's roster rules as of 2024, as publicly summarised):
 * - A man on injured reserve is off the 53 (`Team.reserve`). One placed after the 53 is set may come back
 *   once he has missed four of his team's games (`RESERVE_GAMES`), and a team may bring back eight a
 *   season (`RESERVE_RETURNS`). One placed before the 53 is set is out for the season.
 * - A newer man let go in the season goes through waivers; a vested one (four or more seasons) is a free
 *   agent at once (the rule before the trade deadline; after it real waivers take every man, not copied).
 * - Waiver order is the draft order through the regular season's third week, then the season's
 *   standings, worst first (`waiverOrderOn`; the real tie-break, strength of schedule, is not copied:
 *   ties keep the draft order).
 *
 * When it runs:
 * - Cut-down day (`placeSeasonEnding`, from `runCutdown`): before the cuts, a man out past his team's last
 *   regular-season game goes on for the season and does not count toward the 53.
 * - Each week's last day, inside the players' week after healing, the week's new injuries and the
 *   development week and before the depth chart (`PlayerStepsConfig.rosterMoves`, the draft's
 *   `reserveMoves`), for each team with a game next week (`reserveWeek`):
 *   1. Coming back: a man placed after cut-down day, healthy, who has missed four of his team's games
 *      since, while the team has returns left, comes back when his team judges him better than the man it
 *      would let go to make room: its weakest spare man fit to play by its cut-down score (a hurt man is
 *      not simply cut), never one it signed today.
 *   2. Going on: a man on the 53 whose injury keeps him out four more weeks or more (`RESERVE_WEEKS`, the
 *      injury report's `weeksRemaining`).
 *   3. The season's market: each open place on the 53 goes to the best man for it by the team's cut-down
 *      score, at the position of the man who left (anyone, when nobody there is fit): a man off its own
 *      practice squad (a call-up, whose squad deal ends) or a fit free agent, on a minimum deal, through
 *      next season for a man in his first seasons (`seasonDealYears`, ADR-085).
 *      Then, with part 1's street market on (`streetMarket`), cut-down day's swap for vested veterans on
 *      the street (`STREET_MARGIN`). Newer men let go today can be claimed by a team they would make
 *      better (`CLAIM_MARGIN`), in waiver order; the rest, and every vested man let go, are free agents.
 *   4. ADR-087's emergency signings, the last resort when a side still cannot be fielded (`unfilled`);
 *      then the 53-man limit holds: a team over it lets go its weakest spare man, keeping its side.
 * - When the season ends (`reserveSeasonEnd`, OFF_EVAL week 1 day 1, before the season's credited
 *   seasons are counted): everyone still on the list rejoins the offseason roster, and the log is cleared.
 *   Real men on injured reserve are on full pay status, so they earn the season, and their teams can
 *   re-sign them like anyone else.
 *
 * The same list holds a man who did not report (ADR-105 §4.1, contracts B6: an entry with a kind; `personality/
 * didNotReport.ts`), whom none of these rules reads: he has no games to miss, takes none of the eight returns, and
 * stays on it at the season's end for his own step. Only his way back runs here: once his holdout is over and he has
 * practiced a week, he is back on the 53 with the week's moves, after the men who go on the list (whose places he may
 * take), a full 53 letting its weakest spare man go.
 *
 * A team's "cut-down score" is cut-down day's: his judged rating (the view ahead, through its GM's eyes),
 * less what cutting him would save in rating points, plus the coach's lean; a man off the street or the
 * squad has his minimum's cost in place of the saving. "Spare" men are those beyond ADR-079's wanted
 * number at their position (`WANTED`); with none spare, the weakest of all.
 *
 * Money: a man on the list is paid as before and counts on the cap (his deal is untouched). In-season
 * signings count their whole minimum and in-season cuts their whole season; with weekly pay
 * (`weeklyPay`, part 3) a signing counts the checks left and a cut the checks earned. Nothing here reads the cap;
 * with the season's room (`seasonRoom`, part 3) a team signs nobody it has no room for (`cap/seasonRoom.ts`): for an
 * open place it first restructures, then takes the best man it can pay, then reworks whatever pay it has left for the
 * man who costs the least, and with none leaves the place open, unless it has fewer fit men than a club must dress for
 * a game (`LEAST_DRESSED`): that man it signs over its cap, and its next cap pays. It swaps for a veteran or claims a man
 * only within the room it has; and a team over its cap once the side checks are done restructures, then lets go its
 * weakest spare men whose cut saves it money, keeping its side and the men it must dress.
 */
import {
  compareStamps, DEFAULT_LEAGUE_RULES,
  type CalendarStamp, type FranchiseEvent, type LeagueRules, type PlayerContract, type PlayerId, type PlayerState, type Position,
  type ReserveEntry, type SeasonState, type Team, type TeamId,
} from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { phaseWeeks } from "../calendar/clock.js";
import { isAvailable, sameWeek, weekNumber } from "../players/injuries.js";
import { emergencySignings, type PlayerStepsConfig } from "../players/steps.js";
import { awayMen, reportedMen, returnDidNotReport } from "../personality/didNotReport.js";
import { servingMen } from "../personality/offField.js";
import { barredAt, type MedicalRead } from "../cap/medicalRead.js";
import { takesMinimum, type LowestPrice } from "../cap/negotiation.js";
import { capCount, payLeft } from "../cap/money.js";
import { LEAST_DRESSED } from "../cap/rules.js";
import { seasonRooms } from "../cap/seasonRoom.js";
import { minimumSalary } from "../cap/signings.js";
import { WANTED, type Rate } from "./board.js";
import {
  CLAIM_MARGIN, NEWER_PLAYER_SEASONS, STREET_MARGIN, cutSaving, cutSavesThisSeason, leanFor, minimumCost, pointPrices, seasonsIn, weeklyPayOf,
  type CoachLean, type PointPrices,
} from "./cutdown.js";
import { claimedDeal, creditedSeasons, endSquadDeal, release, signStreetVeteran, type CapForSeason } from "./money.js";
import type { PriceList } from "../cap/value.js";

/** REPORTED: a man placed on injured reserve after the 53 is set may come back once he has missed this many of his team's games. */
export const RESERVE_GAMES = 4;
/** REPORTED: the men a team may bring back from injured reserve in a season. */
export const RESERVE_RETURNS = 8;
/** CHOSEN: a team puts a man on the list when his injury will keep him out this many more weeks or more (the games he would have to miss). */
export const RESERVE_WEEKS = 4;

/** The rules' cut-down day in `season`. */
export function cutdownStamp(season: number, rules: LeagueRules): CalendarStamp {
  const d = rules.cutdown ?? DEFAULT_LEAGUE_RULES.cutdown!;
  return { season, phase: d.phase as CalendarStamp["phase"], week: d.week, day: d.day };
}

/** Can this placement end before the season does: made after the 53 was set (after cut-down day). */
export function returnable(entry: ReserveEntry, rules: LeagueRules): boolean {
  return compareStamps(entry.placed, cutdownStamp(entry.placed.season, rules)) > 0;
}

/**
 * Will his injury keep him out of every game left in the regular season: more weeks remaining than the
 * week ends (when injuries heal) before its last game, his own week's not counted for an injury from it.
 */
export function outForTheSeason(p: PlayerState, at: CalendarStamp, rules: LeagueRules): boolean {
  const injury = p.condition.injury;
  if (injury === undefined || injury.playable) return false;
  const last: CalendarStamp = { season: at.season, phase: "REGULAR_SEASON", week: phaseWeeks("REGULAR_SEASON", rules), day: 7 };
  const heals = weekNumber(last, rules) - weekNumber(at, rules) - (sameWeek(injury.since, at) ? 1 : 0);
  return injury.weeksRemaining > heals;
}

/** Move a man from a team's 53 onto injured reserve, with his log entry and the event. */
function placeOn(t: Team, p: PlayerState, at: CalendarStamp): { team: Team; event: FranchiseEvent } {
  const id = String(p.bio.id);
  const depthChart: Team["depthChart"] = {};
  for (const [pos, list] of Object.entries(t.depthChart) as [Position, PlayerId[]][]) {
    const kept = list.filter((x) => String(x) !== id);
    if (kept.length > 0 || list.length === 0) depthChart[pos] = kept;
  }
  return {
    team: {
      ...t, roster: t.roster.filter((x) => String(x) !== id), depthChart,
      reserve: [...(t.reserve ?? []), p.bio.id], reserveLog: [...(t.reserveLog ?? []), { player: p.bio.id, placed: at }],
    },
    event: { type: "RESERVE_PLACED", payload: { player: p.bio.id, team: t.id, list: "INJURED", weeks: p.condition.injury?.weeksRemaining ?? 0 } },
  };
}

/**
 * Cut-down day, before the cuts: every man on a roster out for the season goes on injured reserve and
 * does not count toward the 53 (`runCutdown`'s `injuredReserve`). Teams and players in their order.
 */
export function placeSeasonEnding(people: LeaguePeople, at: CalendarStamp, rules: LeagueRules): { people: LeaguePeople; events: FranchiseEvent[] } {
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const events: FranchiseEvent[] = [];
  const teams = people.teams.map((team) => {
    let t = team;
    for (const id of team.roster) {
      const p = byId.get(String(id));
      if (p === undefined || !outForTheSeason(p, at, rules)) continue;
      const r = placeOn(t, p, at);
      t = r.team;
      events.push(r.event);
    }
    return t;
  });
  return events.length === 0 ? { people, events } : { people: { ...people, teams }, events };
}

/**
 * When the season ends: everyone on a team's reserve list rejoins its roster (and its depth chart, at the
 * end of his position's list), one `RESERVE_ACTIVATED` each, and the season's log is cleared; all but the men who did
 * not report and their entries (ADR-105 §4.1), which the season's credited seasons and then their own step read.
 */
export function reserveSeasonEnd(people: LeaguePeople): { people: LeaguePeople; events: FranchiseEvent[] } {
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const events: FranchiseEvent[] = [];
  let moved = false;
  const teams = people.teams.map((t) => {
    const away = new Set(awayMen(t).map(String));
    const back = (t.reserve ?? []).filter((id) => !away.has(String(id)));
    const kept = (t.reserveLog ?? []).filter((e) => e.kind !== undefined);
    if (back.length === 0 && kept.length === (t.reserveLog?.length ?? 0)) return t;
    moved = true;
    const depthChart: Team["depthChart"] = { ...t.depthChart };
    for (const id of back) {
      const pos = byId.get(String(id))?.bio.position;
      if (pos !== undefined) depthChart[pos] = [...(depthChart[pos] ?? []), id];
      events.push({ type: "RESERVE_ACTIVATED", payload: { player: id, team: t.id } });
    }
    return { ...t, roster: [...t.roster, ...back], depthChart, reserve: (t.reserve ?? []).filter((id) => away.has(String(id))), reserveLog: kept };
  });
  return moved ? { people: { ...people, teams }, events } : { people, events };
}

export interface ReserveWeekInput {
  readonly at: CalendarStamp;
  readonly season: number;
  readonly rules: LeagueRules;
  readonly state: SeasonState;
  readonly seed: string;
  /** Today's rating: the order men go through waivers. */
  readonly rate: Rate;
  /** How a team judges a man (the view ahead through its GM's eyes, as on cut-down day). */
  readonly rateFor: (team: TeamId) => Rate;
  readonly lean?: (team: TeamId) => CoachLean | undefined;
  readonly cap: CapForSeason;
  readonly priceList?: PriceList;
  /** The teams that make moves today (those with a game next week). */
  readonly playing: ReadonlySet<string>;
  /** The season runner's lineup rule, for ADR-087's emergency signings (absent = none, and no side check). */
  readonly unfilled?: PlayerStepsConfig["unfilled"];
  /** Part 1's street market (`CutdownInput.streetMarket`): the week's swap for vested veterans on the street. Absent = no swap. */
  readonly streetMarket?: boolean;
  /** ADR-085 step 14's medical read (`LeagueYearConfig.medicalRead`): a man no team's doctors cleared is not signed. Absent = none. */
  readonly medicalRead?: MedicalRead;
  /**
   * ADR-085 step 14's small walk-away (`LeagueYearConfig.lowestPrice`): a street man whose least is above
   * his minimum turns these minimum deals down, here and in the emergency signings. Absent = none.
   */
  readonly lowestPrice?: LowestPrice;
  /** Real teams' cap habit B (ADR-085, "Real teams' cap habits"): a cut's cost to next season counts against its saving (`cutSaving`). On by default; `false` turns it off. */
  readonly uncuttable?: boolean;
  /** ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`): the week's signings count the checks left, its cuts the checks earned. Absent = whole seasons. */
  readonly weeklyPay?: boolean;
  /** ADR-085 step 15 part 3 (`LeagueYearConfig.seasonRoom`): the week's moves stay under each team's cap. Absent = none reads it. */
  readonly seasonRoom?: boolean;
}

/**
 * The waiver order on `at` (REPORTED): the draft order (`base`) through the regular season's third
 * week; from its last day on, the season's standings, worst record first (ties half a win), ties in
 * the draft order (the real tie-break, strength of schedule, is not copied).
 */
export function waiverOrderOn(state: SeasonState, base: readonly TeamId[], at: CalendarStamp): TeamId[] {
  const late = (at.phase === "REGULAR_SEASON" && at.week >= 3) || at.phase === "PLAYOFFS";
  if (!late) return [...base];
  const pct = new Map(state.standings.map((r) => {
    const o = r.overall;
    const n = o.wins + o.losses + o.ties;
    return [String(r.team), n === 0 ? 0.5 : (o.wins + o.ties / 2) / n] as const;
  }));
  const index = new Map(base.map((t, i) => [String(t), i]));
  return [...base].sort((a, b) => (pct.get(String(a)) ?? 0.5) - (pct.get(String(b)) ?? 0.5) || index.get(String(a))! - index.get(String(b))!);
}

/** The games a team has played since `placed` (after that day), from the season's results. */
function gamesSince(team: TeamId, placed: CalendarStamp, state: SeasonState): number {
  const games = new Map([...state.schedule.games, ...(state.bracket?.games ?? [])].map((g) => [String(g.gameId), g]));
  let n = 0;
  for (const r of state.results) {
    const g = games.get(String(r.gameId));
    if (g && (g.home === team || g.away === team) && compareStamps(g.at, placed) > 0) n++;
  }
  return n;
}

const byIdAsc = (a: PlayerState, b: PlayerState) => String(a.bio.id).localeCompare(String(b.bio.id));

/** One week's moves on and off injured reserve, and the season's signings (see the file's head). */
export function reserveWeek(people: LeaguePeople, input: ReserveWeekInput): { people: LeaguePeople; events: FranchiseEvent[] } {
  const { at, season, rules } = input;
  const limit = rules.rosterLimit;
  /** The season's paychecks under weekly pay (part 3); undefined without it. */
  const checks = input.weeklyPay === true ? rules.weeksPerSeason : undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const contracts: PlayerContract[] = [...(people.contracts ?? [])];
  const deadMoney = [...(people.deadMoney ?? [])];
  const events: FranchiseEvent[] = [];
  /** Each team's cap room as the day's moves are made (part 3's `seasonRoom`); undefined without it. */
  const rooms = input.seasonRoom === true
    ? seasonRooms({ at, season, weeks: rules.weeksPerSeason, cap: input.cap, book: { contracts, dead: deadMoney, events }, people, byId }) : undefined;
  const claimOrder = waiverOrderOn(input.state, people.waiverOrder ?? people.teams.map((t) => t.id), at);
  const order = claimOrder.filter((t) => input.playing.has(String(t)));
  const teams = new Map(people.teams.map((t) => [String(t.id), t]));
  const free = new Set(people.freeAgents.map(String));
  const signedToday = new Set<string>();
  /** Holdouts back on a 53 today (ADR-105 §4.1): no team lets one go for the room he takes. */
  const cameBack = new Set<string>();
  /** Newer men let go today, waiting on waivers, and the team that let each go. */
  const waived = new Map<string, TeamId>();
  const prices: PointPrices = pointPrices(contracts, people.players, season, input.rate, input.cap, input.priceList);

  // Each team's cut-down scores, fixed for the day (a kept man's and a signing's), memoised.
  const scores = new Map<string, { kept: (p: PlayerState) => number; hold: (p: PlayerState) => number; signing: (p: PlayerState) => number; judged: Rate }>();
  const scoresOf = (team: TeamId) => {
    let s = scores.get(String(team));
    if (!s) {
      const judged = input.rateFor(team);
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
        judged,
        // Habit B (`uncuttable`): a waiver claim's man let go is weighed as the cut-down weighs him, a cut that
        // costs more next season than it saves counting for keeping him (turned off, today's rating alone).
        hold: memo((p) => judged(p) + (input.uncuttable !== false ? Math.max(0, -cutSaving(contracts, prices, p, team, at, true, checks)) : 0)),
        kept: memo((p) => judged(p) - cutSaving(contracts, prices, p, team, at, input.uncuttable !== false, checks) + leanFor(p, lean, season)),
        signing: memo((p) => judged(p) - minimumCost(prices, p, season, input.cap) + leanFor(p, lean, season)),
      };
      scores.set(String(team), s);
    }
    return s;
  };

  const rosterOf = (t: Team) => t.roster.map((id) => byId.get(String(id))!).filter((p) => p !== undefined);
  const fitMen = (t: Team) => rosterOf(t).filter(isAvailable).length;
  const fieldable = (t: Team) => {
    if (!input.unfilled) return true;
    const available = new Set(t.roster.map(String).filter((id) => { const p = byId.get(id); return p !== undefined && isAvailable(p); }));
    return input.unfilled(t, available, byId) === undefined;
  };
  /**
   * A team's weakest spare man by its kept score (ties: the later id), keeping its side: fit to play (a
   * hurt man is not simply cut: a real team puts him on the list or settles), never one it signed
   * today; none = undefined.
   */
  const weakestSpare = (t: Team, exclude: ReadonlySet<string>): PlayerState | undefined => {
    const s = scoresOf(t.id);
    const men = rosterOf(t).filter((p) => !exclude.has(String(p.bio.id)) && !signedToday.has(String(p.bio.id)) && isAvailable(p));
    const count = new Map<Position, number>();
    for (const p of rosterOf(t)) count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
    const ranked = [...men].sort((a, b) => s.kept(a) - s.kept(b) || String(b.bio.id).localeCompare(String(a.bio.id)));
    const spare = ranked.filter((p) => (count.get(p.bio.position) ?? 0) > WANTED[p.bio.position]);
    for (const p of [...spare, ...ranked.filter((q) => !spare.includes(q))]) {
      if (fieldable({ ...t, roster: t.roster.filter((x) => String(x) !== String(p.bio.id)) })) return p;
    }
    return undefined;
  };
  /** Let a man go from a team's 53: his deal ends (dead money as any cut), newer men to waivers, vested men to the street. */
  const letGo = (t: Team, p: PlayerState): Team => {
    const id = String(p.bio.id);
    events.push(...release(contracts, deadMoney, p.bio.id, t.id, at, weeklyPayOf(p, season, checks)));
    rooms?.changed(t.id);
    const depthChart: Team["depthChart"] = {};
    for (const [pos, list] of Object.entries(t.depthChart) as [Position, PlayerId[]][]) {
      const kept = list.filter((x) => String(x) !== id);
      if (kept.length > 0 || list.length === 0) depthChart[pos] = kept;
    }
    const { teamId: _gone, ...rest } = p;
    byId.set(id, rest as PlayerState);
    if (seasonsIn(p, season) < NEWER_PLAYER_SEASONS) waived.set(id, t.id);
    else free.add(id);
    return { ...t, roster: t.roster.filter((x) => String(x) !== id), depthChart };
  };
  /** Sign a man onto a team's 53 on a minimum deal (`signStreetVeteran`): off its practice squad (his squad deal ends) or off the street. */
  const sign = (t: Team, p: PlayerState, fromSquad: boolean): Team => {
    const id = String(p.bio.id);
    if (fromSquad) deadMoney.push(...endSquadDeal(contracts, p.bio.id, at, checks));
    else free.delete(id);
    const { contract, event } = signStreetVeteran(p, t.id, season, at, input.cap, checks);
    contracts.push(contract);
    events.push(event);
    rooms?.changed(t.id);
    byId.set(id, { ...p, teamId: t.id });
    signedToday.add(id);
    const pos = p.bio.position;
    return {
      ...t, roster: [...t.roster, p.bio.id], depthChart: { ...t.depthChart, [pos]: [...(t.depthChart[pos] ?? []), p.bio.id] },
      ...(fromSquad ? { practiceSquad: (t.practiceSquad ?? []).filter((x) => String(x) !== id) } : {}),
    };
  };
  /** What signing him adds to his team's cap this season: his minimum, for the checks left under weekly pay, less the squad pay he no longer draws. */
  const costOf = (p: PlayerState, fromSquad: boolean): number => {
    const squadDeal = fromSquad ? contracts.find((c) => String(c.player) === String(p.bio.id) && !c.ended && c.kind === "PRACTICE_SQUAD") : undefined;
    const squadPay = squadDeal?.years.find((y) => y.season === season)?.baseSalary ?? 0;
    return (minimumSalary(season, creditedSeasons(p), input.cap) - squadPay) * (checks === undefined ? 1 : payLeft(at, checks));
  };
  // A man serving a suspension (ADR-105 §11) is nobody's to sign, call up or activate until his games are served.
  const serving = servingMen(people, input.state);
  const fit = (p: PlayerState | undefined): p is PlayerState => p !== undefined && isAvailable(p) && p.bio.draft !== "PROSPECT" && !serving.has(String(p.bio.id));

  // 1 and 2: back from the list, then onto it.
  const openings = new Map<string, Position[]>();
  for (const team of order) {
    let t = teams.get(String(team))!;
    const s = scoresOf(t.id);
    // Injured reserve's own entries: a man who did not report is another list's (ADR-105 §4.1).
    const log = (t.reserveLog ?? []).filter((e) => e.kind === undefined);
    let returnsLeft = RESERVE_RETURNS - log.filter((e) => e.returned !== undefined).length;
    const open = new Map(log.filter((e) => e.returned === undefined).map((e) => [String(e.player), e]));
    const ready = (t.reserve ?? []).map((id) => byId.get(String(id))).filter((p): p is PlayerState => {
      const e = p && open.get(String(p.bio.id));
      return p !== undefined && e !== undefined && p.condition.injury === undefined && !serving.has(String(p.bio.id)) && returnable(e, rules) && gamesSince(t.id, e.placed, input.state) >= RESERVE_GAMES;
    }).sort((a, b) => s.kept(b) - s.kept(a) || byIdAsc(a, b));
    for (const p of ready) {
      if (returnsLeft <= 0) break;
      const id = String(p.bio.id);
      if (t.roster.length >= limit) {
        // The man who makes room is the weakest spare with him back (so his position counts him).
        const out = weakestSpare({ ...t, roster: [...t.roster, p.bio.id] }, new Set([id]));
        if (out === undefined || s.kept(out) >= s.kept(p)) continue;
        t = letGo(t, out);
      }
      const pos = p.bio.position;
      t = {
        ...t, roster: [...t.roster, p.bio.id], depthChart: { ...t.depthChart, [pos]: [...(t.depthChart[pos] ?? []), p.bio.id] },
        reserve: (t.reserve ?? []).filter((x) => String(x) !== id),
        reserveLog: (t.reserveLog ?? []).map((e) => (String(e.player) === id && e.returned === undefined ? { ...e, returned: at } : e)),
      };
      events.push({ type: "RESERVE_ACTIVATED", payload: { player: p.bio.id, team: t.id } });
      returnsLeft--;
    }
    const left: Position[] = [];
    for (const p of rosterOf(t).sort(byIdAsc)) {
      const injury = p.condition.injury;
      if (injury === undefined || injury.playable || injury.weeksRemaining < RESERVE_WEEKS) continue;
      const r = placeOn(t, p, at);
      t = r.team;
      events.push(r.event);
      left.push(p.bio.position);
    }
    // ADR-105 §4.1: a holdout who has reported and practiced a week is back on the 53.
    for (const id of reportedMen(t, people.playerMemory?.personality, input.state)) {
      const p = byId.get(String(id));
      if (p === undefined) continue;
      t = returnDidNotReport(t, p, at);
      cameBack.add(String(id));
      if (t.roster.length <= limit) continue;
      const out = weakestSpare(t, cameBack);
      if (out !== undefined) t = letGo(t, out);
    }
    openings.set(String(t.id), left);
    teams.set(String(t.id), t);
  }

  // 3a: open places, one a team a pass in waiver order: the leaver's position first, else anyone.
  // Step 14's medical read: a man no team's doctors cleared is not signed off the street. Its small
  // walk-away: nor a man whose least is above his minimum (what he earned last, from the day's book).
  const willing = takesMinimum(input.lowestPrice, people.contracts);
  const street = () => [...free].map((id) => byId.get(id)).filter(fit)
    .filter((p) => !barredAt(p, people.playerMemory, input.medicalRead, at, contracts, rules.weeksPerSeason)
      && willing(p, minimumSalary(season, creditedSeasons(p), input.cap)));
  const want = new Map(order.map((team) => {
    const t = teams.get(String(team))!;
    const places = Math.max(0, limit - t.roster.length);
    const left = openings.get(String(team)) ?? [];
    return [String(team), Array.from({ length: places }, (_, i) => left[i])] as const;
  }));
  for (let signed = true; signed;) {
    signed = false;
    for (const team of order) {
      const queue = want.get(String(team))!;
      if (queue.length === 0) continue;
      let t = teams.get(String(team))!;
      const s = scoresOf(t.id);
      const squad = (t.practiceSquad ?? []).map((id) => byId.get(String(id))).filter(fit);
      const pool: (readonly [PlayerState, boolean])[] = [...squad.map((p) => [p, true] as const), ...street().map((p) => [p, false] as const)];
      const at0 = queue[0];
      const there = at0 === undefined ? [] : pool.filter(([p]) => p.bio.position === at0);
      const choose = (list: readonly (readonly [PlayerState, boolean])[]) =>
        [...list].sort(([a], [b]) => s.signing(b) - s.signing(a) || byIdAsc(a, b))[0];
      let pick = choose(there) ?? choose(pool);
      if (pick && rooms && !rooms.fits(t.id, costOf(...pick))) {
        // No room for him, even restructuring: the best man the team can pay.
        const paid = () => {
          const left = rooms.left(t.id);
          const can = (list: readonly (readonly [PlayerState, boolean])[]) => list.filter((x) => costOf(...x) <= left);
          return choose(can(there)) ?? choose(can(pool));
        };
        pick = paid();
        if (!pick) {
          // Nobody: whatever pay it can still rework, for the man who costs the least. With nothing left the place stays
          // open, unless the team could not dress the men a club must: then he signs over its cap, which its next cap pays.
          const least = Math.min(...pool.map((x) => costOf(...x)));
          if (rooms.fits(t.id, least, true)) pick = paid();
          else if (fitMen(t) < LEAST_DRESSED) pick = choose(pool.filter((x) => costOf(...x) === least));
        }
      }
      if (!pick) { want.set(String(team), []); continue; }
      t = sign(t, pick[0], pick[1]);
      teams.set(String(t.id), t);
      queue.shift();
      signed = true;
    }
  }

  // 3b: with the street market, the street swap, as on cut-down day: one vested veteran a team a pass,
  // against its weakest kept man at his position.
  for (let signed = input.streetMarket === true; signed;) {
    signed = false;
    for (const team of order) {
      let t = teams.get(String(team))!;
      const s = scoresOf(t.id);
      const weakest = new Map<Position, PlayerState>();
      for (const q of rosterOf(t)) {
        if (signedToday.has(String(q.bio.id)) || !isAvailable(q)) continue;
        const w = weakest.get(q.bio.position);
        if (!w || s.kept(q) < s.kept(w) || (s.kept(q) === s.kept(w) && String(q.bio.id) > String(w.bio.id))) weakest.set(q.bio.position, q);
      }
      let best: { vet: PlayerState; out: PlayerState; gain: number } | undefined;
      for (const vet of street()) {
        if (seasonsIn(vet, season) < NEWER_PLAYER_SEASONS) continue;
        const out = weakest.get(vet.bio.position);
        if (!out) continue;
        const gain = s.signing(vet) - s.kept(out);
        if (gain > STREET_MARGIN && (!best || gain > best.gain || (gain === best.gain && String(vet.bio.id) < String(best.vet.bio.id)))) best = { vet, out, gain };
      }
      if (!best) continue;
      const without = { ...t, roster: t.roster.filter((x) => String(x) !== String(best.out.bio.id)) };
      if (!fieldable(without)) continue;
      // A swap is made within the room the team has: it restructures only to fill a place.
      const adds = rooms ? costOf(best.vet, false) - cutSavesThisSeason(contracts, best.out, t.id, at, checks) : 0;
      if (rooms && adds > Math.max(0, rooms.left(t.id))) continue;
      t = sign(letGo(t, best.out), best.vet, false);
      teams.set(String(t.id), t);
      signed = true;
    }
  }

  // 3c: waivers for the newer men let go today, best first by today's rating, claims in waiver order.
  const pending = [...waived.keys()].map((id) => byId.get(id)!).sort((a, b) => input.rate(b) - input.rate(a) || byIdAsc(a, b));
  for (const p of pending) {
    const from = waived.get(String(p.bio.id))!;
    for (const team of claimOrder) {
      if (team === from || !input.playing.has(String(team))) continue;
      let t = teams.get(String(team))!;
      const { judged, hold } = scoresOf(t.id);
      const here = rosterOf(t).filter((q) => q.bio.position === p.bio.position && !signedToday.has(String(q.bio.id)) && isAvailable(q))
        .sort((a, b) => hold(a) - hold(b) || byIdAsc(b, a));
      const weakest = here[0];
      if (!weakest || judged(p) < hold(weakest) + CLAIM_MARGIN) continue;
      const without = { ...t, roster: t.roster.filter((x) => String(x) !== String(weakest.bio.id)) };
      if (!fieldable(without)) continue;
      const old = [...contracts].reverse().find((c) => String(c.player) === String(p.bio.id) && c.ended !== undefined && compareStamps(c.ended.at, at) === 0);
      const deal = claimedDeal(old, t.id, at, checks);
      // A claim, too, is made within the room the team has.
      const thisYear = rooms && deal?.years.find((y) => y.season === season);
      const adds = thisYear ? capCount(deal!, thisYear) - cutSavesThisSeason(contracts, weakest, t.id, at, checks) : 0;
      if (rooms && adds > Math.max(0, rooms.left(t.id))) continue;
      events.push({ type: "WAIVER_CLAIMED", payload: { player: p.bio.id, from, to: t.id } });
      if (deal) contracts.push(deal);
      rooms?.changed(t.id);
      waived.delete(String(p.bio.id));
      t = letGo(t, weakest);
      // The claimed man joins: his own deal, no new signing.
      byId.set(String(p.bio.id), { ...p, teamId: t.id });
      signedToday.add(String(p.bio.id));
      t = { ...t, roster: [...t.roster, p.bio.id], depthChart: { ...t.depthChart, [p.bio.position]: [...(t.depthChart[p.bio.position] ?? []), p.bio.id] } };
      teams.set(String(t.id), t);
      break;
    }
  }
  // Whoever cleared waivers is a free agent; a man let go after a claim (`letGo` above) waits for none: the street.
  for (const id of waived.keys()) free.add(id);
  // Waivers are done for the day, so step 4 below sends only its own cuts to the street. Left in the list, a man
  // who cleared waivers and was then taken off the street by step 4's emergency signing went back among the free
  // agents: on a 53 and free at once, so a team could sign him again and list him twice.
  waived.clear();

  let next: LeaguePeople = writeBack(people, teams, byId, free, contracts, deadMoney);

  // 4: ADR-087's emergency signings, the last resort; then the 53-man limit holds.
  if (input.unfilled) {
    const r = emergencySignings(next, at, input.unfilled, {
      seed: input.seed, playing: input.playing, cap: input.cap, rules, serving, ...(input.medicalRead ? { medicalRead: input.medicalRead } : {}),
      ...(input.lowestPrice ? { lowestPrice: input.lowestPrice } : {}), ...(checks !== undefined ? { weeklyPay: true } : {}),
    });
    if (r.events.length > 0) {
      events.push(...r.events);
      for (const e of r.events) if (e.type === "CONTRACT_SIGNED") signedToday.add(String(e.payload.player));
      next = r.people;
      for (const p of next.players) byId.set(String(p.bio.id), p);
      for (const t of next.teams) teams.set(String(t.id), t);
      free.clear();
      for (const id of next.freeAgents) free.add(String(id));
      contracts.length = 0;
      contracts.push(...(next.contracts ?? []));
      if (checks !== undefined) deadMoney.splice(0, deadMoney.length, ...(next.deadMoney ?? []));
      let over = false;
      for (const team of order) {
        let t = teams.get(String(team))!;
        while (t.roster.length > limit) {
          const out = weakestSpare(t, cameBack);
          if (out === undefined) break;
          t = letGo(t, out);
          over = true;
        }
        teams.set(String(t.id), t);
      }
      for (const id of waived.keys()) free.add(id);
      if (over) next = writeBack(next, teams, byId, free, contracts, deadMoney);
    }
  }

  // Part 3, the season's room: a team over its cap now (a man it had to sign to field a side) makes the room today. It
  // restructures, then lets go its weakest spare men whose cut saves it money this season, while its side holds and it
  // has the men it must dress.
  if (rooms) {
    let made = false;
    for (const team of order) {
      rooms.changed(team);
      if (rooms.left(team) >= 0) continue;
      made = true;
      let t = teams.get(String(team))!;
      while (!rooms.fits(t.id, 0, true)) {
        const saves = (p: PlayerState) => cutSavesThisSeason(contracts, p, t.id, at, checks) > 0;
        const out = weakestSpare(t, new Set([...cameBack, ...rosterOf(t).filter((p) => !saves(p)).map((p) => String(p.bio.id))]));
        if (out === undefined || fitMen(t) <= LEAST_DRESSED) break;
        t = letGo(t, out);
      }
      teams.set(String(t.id), t);
    }
    for (const id of waived.keys()) free.add(id);
    if (made) next = writeBack(next, teams, byId, free, contracts, deadMoney);
  }
  return { people: next, events };
}

/** The people with today's teams, players, free agents (in the players' order, as a loaded save lists them) and book. */
function writeBack(
  people: LeaguePeople, teams: ReadonlyMap<string, Team>, byId: ReadonlyMap<string, PlayerState>, free: ReadonlySet<string>,
  contracts: readonly PlayerContract[], deadMoney: LeaguePeople["deadMoney"],
): LeaguePeople {
  const players = people.players.map((p) => byId.get(String(p.bio.id))!);
  return {
    ...people,
    teams: people.teams.map((t) => teams.get(String(t.id))!),
    players,
    freeAgents: players.filter((p) => free.has(String(p.bio.id))).map((p) => p.bio.id),
    contracts: [...contracts],
    ...(deadMoney ? { deadMoney: [...deadMoney] } : {}),
  };
}
