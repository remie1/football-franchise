/**
 * ADR-102 §5 and §6 (build step 3): weekly mood and the locker room in the season's walk.
 *
 * In `runSeason` with `personality`, one day step, after every other step but the fans' mood, so it reads
 * the day's depth-chart moves and coaching changes:
 *   first day    its memory starts empty, so a save made before its first week says it ran
 *   week's end   in the regular season every team, in the playoffs each team that played that week:
 *                each man on the roster and reserve lists moves by his needs (§5: winning hides
 *                grievances; a long injury surfaces them), the room is read for the team and each
 *                position group (§6.1, §6.2), one `LOCKER_ROOM_READ` a team, and each unit's acceptance
 *                of its coach moves (§6.3)
 * The moods of men on no team's lists hold, and so do those of teams out of the playoffs while they go on.
 * Out of the season moods hold too, unless `offseason` is on (ADR-105 §9, its build step 1):
 *   out of the season   with `offseason`, every team at each week's end from the offseason's first to the
 *                       preseason's last: each man moves by the needs that have facts then (money, loyalty,
 *                       coaching style, positional competition, the window, role clarity and the room;
 *                       playing time and spite need games). Last season's winning score, its damper and the
 *                       room's last reading fade through the spring (`springFade`); the room is read again
 *                       only when the team is together, at camp and in the preseason, and the units'
 *                       acceptance of their coaches moves only in the season. A teammate in his first league
 *                       year paid among his position's best (`OFFSEASON_MOOD`) is positional competition
 *                       then, as a high pick is (in the season his snaps and the depth chart carry it). The
 *                       memory says it ran (`offseason: true`), so a save carries on under the same rule.
 * With `holdouts` (ADR-105 §4, its build step 2) a second day step follows, camp's holdouts and hold-ins
 * (`stances.ts`), so it reads the week's moods; with `requests` trade requests (`requests.ts`, §5), and with `rehab`
 * the rehab plans of the men out four weeks or more (`rehab.ts`, §6), whose plans the weekly step reads. With
 * `retirement` the retirement watch comes first of these (`watch.ts`, §7). With `complaints` the weekly step counts how long
 * each unit has rejected its coordinator, and a step of its own takes the unit's leaders to the head coach (`complaints.ts`,
 * §10.1). With `tolerances` the last step of all keeps what the GMs weigh the league's men by (`character.ts`, §8).
 * `signings` (§8) adds no step: the league year reads it.
 *
 * Each man's move is his own: his sheet's needs (read with the switch on, `readSheet`), weighted by his
 * career stage (`stageWeight`), his volatility and his body control; his team's results, depth chart,
 * coaches, course and stance; the contracts book where the walk keeps one (money and spite need it, and
 * standing reads his pay and his seasons here from it; without it his credited seasons stand in for his
 * seasons here). A man's moves are reported in a `MORALE_CHANGED` (reason: the week's biggest need, or
 * "rest") once they add to `WEEKLY_MOOD.report` points either way since his last, so the stream holds
 * every point of every move, batched. Today's depth-chart moves keep moving mood as they do (E5).
 *
 * Mood never touches play here (§5): it reaches the field only through the room, once ADR-101's switch is
 * on. What the step needs to carry on exactly lives in `people.playerMemory.personality`, which a save
 * keeps. Nothing rolls a die but a coach's edge, drawn once on his own fork and kept.
 */
import {
  POSITION_GROUP, attrId, getAttr, stampToString,
  type CalendarPhase, type CalendarStamp, type FranchiseEvent, type GameParticipation, type GameResult, type LeagueRules, type NeedId,
  type PlayerState, type PositionGroup, type ScheduledGame, type SeasonState, type StaffState, type Team,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK, phaseWeeks } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { STARTERS } from "../draft/board.js";
import type { CapForSeason } from "../draft/money.js";
import { sideOf, type Side } from "../players/depthChart.js";
import { headCoachOf } from "../players/lineup.js";
import { readSheet } from "../players/sheet.js";
import { emptyMemory } from "../players/types.js";
import { STYLE_MATCH } from "../staff/tables.js";
import { currentJob, seatOf } from "../staff/world.js";
import type { RelationshipContext } from "../relationships/ledger.js";
import { emptyPersonalityMemory, type AcceptanceSeat, type PersonalityMemory, type UnitMemory } from "./memory.js";
import {
  coachingStyleScore, damperOf, injurySour, loyaltyScore, moneyScore, moodMove, playingTimeScore, roleClarityScore, roomScore,
  spiteScore, windowScore, winningScore, type NeedTerm,
} from "./needs.js";
import { complaintStep, keepUnit, UNIT_SEATS, type UnitSeat } from "./complaints.js";
import { ACCEPTANCE, COMPLAINT, OFFSEASON_MOOD, REHAB, ROOM, TRADE_REQUEST, WEEKLY_MOOD } from "./rates.js";
import { acceptanceAfter, drawEdge, reachOf, readRoom, standingOf } from "./room.js";
import { stageWeight } from "./stage.js";
import { readBook } from "./book.js";
import { characterStep } from "./character.js";
import { handStep } from "../staff/handStep.js";
import { offFieldStep } from "./offFieldStep.js";
import { campStanceOf, stanceStep } from "./stances.js";
import { suspendedMen } from "./didNotReport.js";
import { requestStep } from "./requests.js";
import { isRift, rehabOf, rehabStep } from "./rehab.js";
import { watchStep } from "./watch.js";

export { emptyPersonalityMemory, type PersonalityMemory };

export const PERSONALITY_STEP_PREFIX = "personality:";

/**
 * `runSeason`'s `personality` turns the switch on everywhere it reads; this is what the weekly step itself
 * takes beyond it (each part of the behaviors note behind its own setting, off by default).
 */
export interface PersonalityStepsConfig {
  /** ADR-105 §9: moods keep moving out of the season, every team each week from the offseason's first to the preseason's last. */
  readonly offseason?: boolean;
  /**
   * ADR-105 §4 and §4.1 (its build step 2): camp stances, holdouts and hold-ins, and holdouts that go on into the
   * season (`stances.ts`), after the weekly step each day. They read the contracts book, so they need the league year
   * (`runSeason`'s `leagueYear`), which also answers them (its `stanceExtensions`), and the players' week
   * (`runSeason`'s `players`, growing or getting hurt), which brings a holdout who has reported back to the 53.
   */
  readonly holdouts?: boolean;
  /**
   * With `holdouts`: the trade market is on, so a man's team may answer his camp stance by shopping him.
   * `runSeason` sets it from its `trades`.
   */
  readonly market?: boolean;
  /**
   * ADR-105 §5 (its build step 3): trade requests (`requests.ts`), after the weekly step (and camp's stances) each
   * day. The weekly step then keeps each man's recent grievance by need and his weeks below the line, which the
   * requests read. His team shops him through the trade market (`runSeason`'s `trades`), which they need.
   */
  readonly requests?: boolean;
  /**
   * ADR-105 §6 (its build step 4): the men out four weeks or more choose whose rehab plan they follow (`rehab.ts`),
   * the last of the steps each day: their own way is a stance their team answers, and a rift when it insists. It needs
   * injuries (`runSeason`'s `players.injuries`).
   */
  readonly rehab?: boolean;
  /**
   * ADR-105 §7 (its build step 5): football identity and mood weigh in who retires by his own choice, group totals held,
   * and men are heard thinking about it (`watch.ts`), the first of the steps after the weekly one. It needs retiring by
   * choice (`runSeason`'s `players.retirement`).
   */
  readonly retirement?: boolean;
  /**
   * ADR-105 §8 (its build step 6), the players' side: each man weighs an offer by his whole sheet, what the team itself is
   * to him beside its terms (`offers.ts`), when his team re-signs or extends him and in free agency, where a team calls
   * sooner a man it has ties to. `runSeason` hands it to the league year's steps, which it needs (`leagueYear`).
   */
  readonly signings?: boolean;
  /**
   * ADR-105 §8 (its build step 6), the GMs' side: each GM weighs every man of the league by the character tolerances he
   * weighs the draft's prospects by (`character.ts`), in the league year's moves, cut-down day, the season's and trades.
   * `seed` is the walk's own (as `LeagueYearConfig.medicalRead`'s), so a man's reputation lasts his career. `runSeason`
   * hands it to their view ahead; it needs the league year (`leagueYear`).
   */
  readonly tolerances?: { readonly seed: string };
  /**
   * With `retirement`: the cap by season a man's money ahead is weighed against, as the players' steps weigh it.
   * `runSeason` sets it from theirs.
   */
  readonly cap?: CapForSeason;
  /**
   * ADR-105 §10.1 (its build step 7): a unit's leaders may go to their head coach about its coordinator, who gives him up
   * or backs him, and a head coach may let one go in season on his own (`complaints.ts`), the last of the steps in the
   * week. The weekly step then keeps how long each unit has rejected its man. It needs the coaching staff in the walk
   * (`runSeason`'s `coaching`).
   */
  readonly complaints?: boolean;
  /**
   * ADR-105 §11 (its build step 10): off-field marks, suspensions and the reserve list for them (`offFieldStep.ts`), after
   * the players' stances. It needs the players' week (`runSeason`'s `players`, growing or getting hurt), which brings a man
   * whose games are served back to the 53.
   */
  readonly offField?: boolean;
  /**
   * With `complaints` or `presidentsHand`: how the walk's views are kept (the human's team, whose coordinators are the
   * human's to answer for). `runSeason` sets it from its `coaching`.
   */
  readonly context?: RelationshipContext;
  /**
   * ADR-105 §10.2 (its build step 8): the president's hand (`staff/hand.ts`). `runSeason` hands it to the steps where he may
   * step in (the league year's, the trade market's, the midseason firings'); here it is the camp stances' (with `holdouts`)
   * and a step of its own, the last each day, which moves his GM's and his head coach's views of him. It needs the
   * coaching staff in the walk (`runSeason`'s `coaching`).
   */
  readonly presidentsHand?: boolean;
  /**
   * With `offField`: weekly pay (ADR-085 step 15 part 3), so a man let go in the season over a mark is owed the checks he
   * has earned. `runSeason` sets it from its `leagueYear`.
   */
  readonly weeklyPay?: boolean;
}

export function personalitySteps(config: PersonalityStepsConfig = {}): DayStep[] {
  const offseason = config.offseason === true;
  const requests = config.requests === true;
  const complaints = config.complaints === true;
  const week: DayStep = { id: `${PERSONALITY_STEP_PREFIX}week`, run: (people, ctx) => personalityDay(people, ctx, offseason, requests, complaints) };
  return [
    week,
    ...(config.retirement === true ? [watchStep(config.cap === undefined ? {} : { cap: config.cap })] : []),
    ...(config.holdouts === true ? [stanceStep({ market: config.market === true, ...(config.presidentsHand === true ? { presidentsHand: true } : {}) })] : []),
    ...(requests ? [requestStep()] : []),
    ...(config.rehab === true ? [rehabStep()] : []),
    ...(complaints ? [complaintStep(config.context ? { context: config.context } : {})] : []),
    ...(config.offField === true ? [offFieldStep(config.weeklyPay === true)] : []),
    ...(config.tolerances ? [characterStep()] : []),
    ...(config.presidentsHand === true ? [handStep(config.context)] : []),
  ];
}

/** The phases out of the season the step reads with `offseason` (ADR-105 §9). */
const OUT_OF_SEASON: ReadonlySet<CalendarPhase> = new Set<CalendarPhase>([
  "OFF_EVAL", "OFF_RESET_FA", "OFF_DRAFT", "OFF_ROOKIES_OTAS", "OFF_SUMMER", "TRAINING_CAMP", "PRESEASON",
]);

/**
 * ADR-105 §9: how much of last season a week out of the season still reads, 1 to 0: in the fade's phases
 * (`OFFSEASON_MOOD.fadePhases`, the spring), 1 less a share for each week from the offseason's first, so
 * nothing by the fade's last week; after them (the rookies' weeks, the summer, camp and the preseason), 0.
 * In the season, 1.
 */
export function springFade(day: Pick<CalendarStamp, "phase" | "week">, rules: LeagueRules): number {
  if (!OUT_OF_SEASON.has(day.phase)) return 1;
  const phases = OFFSEASON_MOOD.fadePhases;
  const total = phases.reduce((s, ph) => s + phaseWeeks(ph, rules), 0);
  let before = 0;
  for (const ph of phases) {
    if (ph === day.phase) return Math.max(0, 1 - (before + day.week) / total);
    before += phaseWeeks(ph, rules);
  }
  return 0;
}

type Game = { game: ScheduledGame; result: GameResult; extras?: unknown };

const SEAT_OF_SIDE: Readonly<Record<Side, AcceptanceSeat>> = { offense: "OC", defense: "DC", special: "STC" };
const SEATS: readonly AcceptanceSeat[] = ["HEAD_COACH", "OC", "DC", "STC"];
const GROUPS: readonly PositionGroup[] = ["QB", "RB", "FB", "WR", "TE", "OL", "DL", "LB", "DB", "ST"];
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

function participationOf(g: Game): readonly GameParticipation[] {
  return (g.extras as { participation?: readonly GameParticipation[] } | undefined)?.participation ?? [];
}

/** Each team's results this season, newest last, as +1, -1 or 0 (preseason games left out). */
function outcomes(state: SeasonState): Map<string, number[]> {
  const games = new Map([...state.schedule.games, ...(state.bracket?.games ?? [])].map((g) => [String(g.gameId), g]));
  const rows = state.results
    .map((r) => ({ r, g: games.get(String(r.gameId)) }))
    .filter((x): x is { r: GameResult; g: ScheduledGame } => x.g !== undefined && x.g.kind !== "PRESEASON")
    .sort((a, b) => {
      const sa = stampToString(a.g.at), sb = stampToString(b.g.at);
      return sa < sb ? -1 : sa > sb ? 1 : String(a.r.gameId).localeCompare(String(b.r.gameId));
    });
  const out = new Map<string, number[]>();
  for (const { r } of rows) {
    const margin = r.homeScore - r.awayScore;
    const side = Math.sign(margin);
    (out.get(String(r.home)) ?? out.set(String(r.home), []).get(String(r.home))!).push(side);
    (out.get(String(r.away)) ?? out.set(String(r.away), []).get(String(r.away))!).push(-side);
  }
  return out;
}

/** A team's coach in a seat now: the head coach as the depth chart finds him, a coordinator by his job. */
function coachIn(team: Team, seat: AcceptanceSeat, staff: readonly StaffState[] | undefined): StaffState | undefined {
  if (seat === "HEAD_COACH") return headCoachOf(team.id, staff);
  return staff?.find((s) => seatOf(s) === seat && currentJob(s)?.team === team.id);
}

/** One man of a team in this week's reading. */
interface Man {
  id: string;
  p: PlayerState;
  side: Side;
  group: PositionGroup;
  reach: number;
  mood: number;
}

/** The memory the step starts with: empty, saying so when moods move out of the season too (ADR-105 §9). */
function freshMemory(offseason: boolean): PersonalityMemory {
  return offseason ? { ...emptyPersonalityMemory(), offseason: true } : emptyPersonalityMemory();
}

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

/** The needs a trade request can be over (`TRADE_REQUEST.causes`). */
const REQUEST_CAUSES: ReadonlySet<string> = new Set(TRADE_REQUEST.causes);

/**
 * ADR-105 §5: one man's week into his recent grievance against his team (`TRADE_REQUEST.keep` of last week's, plus
 * each cause's negative part this week, cut by the winning damper as his mood's is, × his weight on it) and his
 * weekly readings in a row with his mood below `TRADE_REQUEST.line`. A man read for a new team starts over.
 */
function keepGrudges(memory: PersonalityMemory, id: string, team: string, terms: readonly NeedTerm[], damper: number, mood: number): void {
  const before = memory.grudges?.[id];
  const same = before !== undefined && before.team === team;
  const by: Partial<Record<NeedId, number>> = {};
  if (same) {
    for (const [need, g] of Object.entries(before.by) as [NeedId, number][]) {
      const kept = round2(TRADE_REQUEST.keep * g);
      if (kept >= 0.01) by[need] = kept;
    }
  }
  for (const t of terms) {
    if (t.need === "injury" || t.score >= 0 || !REQUEST_CAUSES.has(t.need)) continue;
    const part = round2(-t.score * (1 - damper) * t.weight);
    if (part > 0) by[t.need] = round2((by[t.need] ?? 0) + part);
  }
  const low = mood < TRADE_REQUEST.line ? (same ? before.low : 0) + 1 : 0;
  if (Object.keys(by).length === 0 && low === 0) {
    if (memory.grudges !== undefined) delete memory.grudges[id];
    return;
  }
  const weighed = same && low > 0 ? before.weighed : undefined;
  (memory.grudges ??= {})[id] = { team, by, low, ...(weighed === undefined ? {} : { weighed }) };
}

function personalityDay(people: LeaguePeople, ctx: DayStepContext, offseason: boolean, requests: boolean, complaints: boolean): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const { day } = ctx;
  const held = people.playerMemory?.personality;
  const outOfSeason = offseason && OUT_OF_SEASON.has(day.phase);
  const reading = day.day === DAYS_PER_WEEK && (day.phase === "REGULAR_SEASON" || day.phase === "PLAYOFFS" || outOfSeason);
  if (!reading) return held === undefined ? { people: withMemory(people, freshMemory(offseason)), events: [] } : undefined;
  // ADR-105 §9: out of the season, last season fades through the spring; the room is read only when the team
  // is together (camp, the preseason), from camp's second week on reading its own last reading.
  const fade = outOfSeason ? springFade(day, ctx.rules) : 1;
  const together = !outOfSeason || OFFSEASON_MOOD.together.includes(day.phase);
  const roomShare = !outOfSeason ? 1 : together ? (day.phase === "TRAINING_CAMP" && day.week === 1 ? 0 : 1) : fade;

  const memory: PersonalityMemory = structuredClone(held ?? freshMemory(offseason));
  if (offseason) memory.offseason = true;
  const season = decisionSeason(day);
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const book = readBook(people, players, season);
  const results = outcomes(ctx.state);
  const games = (ctx.games as readonly Game[]).filter((g) => g.game.kind !== "PRESEASON");
  const playedToday = new Set(games.flatMap((g) => [String(g.result.home), String(g.result.away)]));
  const teams = outOfSeason ? people.teams : people.teams.filter((t) => day.phase === "REGULAR_SEASON" || playedToday.has(String(t.id)));

  // The day's moves of each man's spot, from the players' steps before this one.
  const moves = new Map<string, number>();
  const bump = (id: string) => moves.set(id, (moves.get(id) ?? 0) + 1);
  for (const e of ctx.earlier ?? []) {
    if (e.type === "DEPTH_CHART_CHANGED") {
      if (e.payload.up !== undefined) bump(String(e.payload.up));
      if (e.payload.down !== undefined) bump(String(e.payload.down));
    } else if (e.type === "POSITION_BATTLE_DECLARED") {
      for (const id of e.payload.players) bump(String(id));
    }
  }

  for (const team of teams) {
    const teamId = String(team.id);
    const last = results.get(teamId) ?? [];
    const winning = last.length > 0 ? winningScore(last) : undefined;
    const wonOf4 = last.slice(-WEEKLY_MOOD.lastGames).filter((x) => x > 0).length;
    const game = games.find((g) => String(g.result.home) === teamId || String(g.result.away) === teamId);
    // His snaps on his side, against the most any teammate played there (the side's plays).
    const snaps = new Map<string, GameParticipation["snaps"]>();
    const sideSnaps: Record<Side, number> = { offense: 0, defense: 0, special: 0 };
    for (const r of game ? participationOf(game) : []) {
      if (String(r.team) !== teamId) continue;
      snaps.set(String(r.player), r.snaps);
      sideSnaps.offense = Math.max(sideSnaps.offense, r.snaps.offense);
      sideSnaps.defense = Math.max(sideSnaps.defense, r.snaps.defense);
      sideSnaps.special = Math.max(sideSnaps.special, r.snaps.special);
    }
    const result = game === undefined ? undefined
      : Math.sign(String(game.result.home) === teamId ? game.result.homeScore - game.result.awayScore : game.result.awayScore - game.result.homeScore);
    const opponent = game === undefined ? undefined : String(String(game.result.home) === teamId ? game.result.away : game.result.home);
    const coaches = new Map(SEATS.map((seat) => [seat, coachIn(team, seat, people.staff)] as const));
    const headCoach = coaches.get("HEAD_COACH");
    const reserve = new Set((team.reserve ?? []).map(String));
    const suspended = new Set(suspendedMen(team).map(String));
    const ids = [...team.roster, ...(team.reserve ?? [])].map(String).filter((id) => players.has(id));
    // Positional competition: this season's picks in the first rounds, by position.
    const highPicks = new Map<string, string[]>();
    for (const id of ids) {
      const d = players.get(id)!.bio.draft;
      if (typeof d === "object" && d.year === season && d.round <= WEEKLY_MOOD.competition.rounds) {
        const pos = players.get(id)!.bio.position;
        highPicks.set(pos, [...(highPicks.get(pos) ?? []), id]);
      }
    }
    // ADR-105 §9: out of the season, a signing at his position too (a teammate in his first league year here,
    // paid among his position's best). In the season his snaps and the depth chart carry the competition.
    const newcomers = new Map<string, string[]>();
    if (outOfSeason && book) {
      for (const id of ids) {
        if (book.since.get(id) === season && (book.payPlace.get(id) ?? 0) >= OFFSEASON_MOOD.newcomerPayPlace) {
          const pos = players.get(id)!.bio.position;
          newcomers.set(pos, [...(newcomers.get(pos) ?? []), id]);
        }
      }
    }
    const lastRoom = memory.rooms[teamId]?.room;
    const men: Man[] = [];

    for (const id of ids) {
      const p = players.get(id)!;
      const pos = p.bio.position;
      const side = sideOf(pos);
      const age = p.bio.age;
      const sheet = readSheet(p, true);
      const weight = (n: NeedId) => (sheet.needs[n] ?? 1) * stageWeight(n, age);
      // Loyalty's fade: a head coach he played under left (read before the score).
      const tie = memory.ties[id];
      const coach = headCoach === undefined ? undefined : String(headCoach.id);
      const lost = tie && tie.team === teamId
        ? (tie.coach !== undefined && tie.coach !== coach ? WEEKLY_MOOD.loyalty.lostWeeks : Math.max(0, tie.lost - 1))
        : 0;
      memory.ties[id] = { team: teamId, ...(coach === undefined ? {} : { coach }), lost };
      // Role churn: last week's, halved, and today's moves.
      const churn = (memory.churn[id] ?? 0) * WEEKLY_MOOD.roleClarity.keep + (moves.get(id) ?? 0);
      if (churn >= 0.01) memory.churn[id] = round2(churn); else delete memory.churn[id];

      const seasonsHere = book ? Math.max(0, season - (book.since.get(id) ?? season)) : (p.bio.creditedSeasons ?? 0);
      // ADR-105 §6: a hurt man's rehab plan with his team, and in a rift the standing he had when he was hurt (he is off the depth chart since).
      const plan = rehabOf(memory, id, teamId);
      const rift = isRift(plan);
      const starter = (rift && plan?.starter === true) || (team.depthChart[pos] ?? []).slice(0, STARTERS[pos]).some((x) => String(x) === id);
      const standing = standingOf({ starter, seasonsHere, topPaid: book?.topPaid.has(id) ?? false });
      const injury = p.condition.injury;
      const away = injury !== undefined && !injury.playable && WEEKLY_MOOD.injury.bands.includes(injury.band);
      const values = p.attributes.values;

      const terms: NeedTerm[] = [];
      if (winning !== undefined && fade > 0) terms.push({ need: "winning", score: winning, weight: weight("winning") * fade });
      const out = reserve.has(id) || (injury !== undefined && !injury.playable);
      if (game !== undefined && side !== "special" && !out && sideSnaps[side] > 0) {
        const share = (snaps.get(id)?.[side] ?? 0) / sideSnaps[side];
        terms.push({ need: "playingTime", score: playingTimeScore(share, standing), weight: weight("playingTime") });
      }
      terms.push({ need: "roleClarity", score: roleClarityScore(churn), weight: weight("roleClarity") });
      const deal = book?.deal.get(id);
      if (book && deal) {
        const realYears = deal.years.filter((y) => y.voidYear !== true);
        const contractYear = realYears.length > 0 && realYears[realYears.length - 1]!.season === season;
        const early = deal.kind === "ROOKIE" && season - decisionSeason(deal.signedAt) < WEEKLY_MOOD.money.rookieSeasons;
        terms.push({
          need: "money", score: moneyScore(book.payPlace.get(id) ?? 0.5, book.talentPlace.get(id) ?? 0.5, early),
          weight: weight("money") * (contractYear ? WEEKLY_MOOD.money.contractYear : 1),
        });
      }
      const over = [headCoach, coaches.get(SEAT_OF_SIDE[side])].filter((c): c is StaffState => c !== undefined);
      const style = coachingStyleScore(over.map((c) => STYLE_MATCH[c.personalityType][sheet.type]));
      if (style !== undefined) terms.push({ need: "coachingStyle", score: style, weight: weight("coachingStyle") });
      terms.push({ need: "loyalty", score: loyaltyScore(seasonsHere, lost), weight: weight("loyalty") });
      const window = windowScore(team.stance, team.direction);
      if (window !== undefined) terms.push({ need: "championshipWindow", score: window, weight: weight("championshipWindow") });
      if ((highPicks.get(pos) ?? []).some((x) => x !== id) || (newcomers.get(pos) ?? []).some((x) => x !== id)) {
        terms.push({ need: "positionalCompetition", score: WEEKLY_MOOD.competition.score, weight: weight("positionalCompetition") });
      }
      if (book && opponent !== undefined && result !== undefined && book.letGo.get(id)?.has(opponent)) {
        terms.push({ need: "spite", score: spiteScore(result), weight: weight("spite") });
      }
      if (lastRoom !== undefined && roomShare > 0) terms.push({ need: "lockerRoom", score: roomScore(lastRoom), weight: weight("lockerRoom") * roomShare });
      // The injury's sour note: none under a rehab plan he trusts, more in a rift (ADR-105 §6).
      if (away && (plan === undefined || rift)) terms.push({ need: "injury", score: injurySour(getAttr(values, attrId("bodyControl"), 0)), weight: rift ? REHAB.sour : 1 });

      const volatility = getAttr(values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);
      const damper = away ? 0 : damperOf(winning ?? 0) * fade;
      const m = moodMove({ mood: p.condition.morale, volatility, damper, terms });
      // ADR-105 §5: with trade requests on, his recent grievance by need (each need's negative part, cut by the
      // damper as his mood's is, over last week's kept share) and his readings in a row below the line.
      if (requests) keepGrudges(memory, id, teamId, terms, damper, m.mood);
      if (m.delta !== 0) {
        moved.set(id, { ...p, condition: { ...p.condition, morale: m.mood } });
        const unreported = round2((memory.unreported[id] ?? 0) + m.delta);
        if (Math.abs(unreported) >= WEEKLY_MOOD.report) {
          events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta: unreported, reason: m.reason } });
          delete memory.unreported[id];
        } else if (unreported === 0) delete memory.unreported[id];
        else memory.unreported[id] = unreported;
      }
      // ADR-105 §4.1 and §11: a man holding out or suspended is away from the room, as a man out hurt a long time is: his
      // reach in it is cut alike. A man in a rehab rift keeps his voice there (§6: a leader's rift reaches the room).
      const absent = (away && !rift) || campStanceOf(memory, id, teamId)?.stance === "HOLDOUT" || suspended.has(id);
      men.push({
        id, p, side, group: POSITION_GROUP[pos], mood: m.mood,
        reach: reachOf(getAttr(values, attrId("leadership"), 0), standing, absent, WEEKLY_MOOD.injury.reach),
      });
    }

    // §6.3's acceptance moves only in the season, and the room is read only when the team is together (ADR-105 §9).
    if (!together) continue;
    // §6.1, §6.2: the room, for the team and each position group.
    const room = readRoom(men, wonOf4) ?? 0;
    const groups: Partial<Record<PositionGroup, number>> = {};
    for (const g of GROUPS) {
      const r = readRoom(men.filter((m) => m.group === g), wonOf4);
      if (r !== undefined) groups[g] = r;
    }
    const leaders = men.filter((m) => m.reach >= ROOM.leader);
    memory.rooms[teamId] = { room, groups, leaders: leaders.length, soured: leaders.filter((m) => m.mood < ROOM.soured.below).length };
    events.push({ type: "LOCKER_ROOM_READ", payload: { team: team.id, room, groups } });

    if (outOfSeason) continue;
    // §6.3: each unit's acceptance of its coach.
    const held = memory.acceptance[teamId] ?? {};
    const next: Partial<Record<AcceptanceSeat, { coach: string; value: number }>> = {};
    for (const seat of SEATS) {
      const c = coaches.get(seat);
      if (c === undefined) continue;
      const unit = seat === "HEAD_COACH" ? men : men.filter((m) => SEAT_OF_SIDE[m.side] === seat);
      if (unit.length === 0) continue;
      const coachId = String(c.id);
      const edge = memory.edge[coachId] ?? drawEdge(c, ctx.seed);
      memory.edge[coachId] = edge;
      const volatility = unit.reduce((s, m) => s + getAttr(m.p.attributes.values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility), 0) / unit.length;
      const clashing = seat === "HEAD_COACH"
        ? unit.filter((m) => m.reach >= ROOM.leader && STYLE_MATCH[c.personalityType][readSheet(m.p, true).type] <= ACCEPTANCE.clash)
        : [];
      const clash = clashing.reduce((s, m) => s + m.reach, 0) / unit.reduce((s, m) => s + m.reach, 0);
      const before = held[seat]?.coach === coachId ? held[seat]!.value : 0;
      next[seat] = { coach: coachId, value: acceptanceAfter({ value: before, edge, winning: winning ?? 0, volatility, clash }) };
    }
    memory.acceptance[teamId] = next;
    // ADR-105 §10.1: how long each unit has rejected its coordinator, and which of its leaders have soured.
    if (complaints && day.phase === "REGULAR_SEASON") {
      const was = memory.units?.[teamId];
      const now: Partial<Record<UnitSeat, UnitMemory>> = {};
      for (const seat of UNIT_SEATS) {
        const a = next[seat];
        if (a === undefined) continue;
        const soured = men.filter((m) => SEAT_OF_SIDE[m.side] === seat && m.reach >= ROOM.leader && m.mood < COMPLAINT.leader).map((m) => m.id);
        now[seat] = keepUnit(was?.[seat], season, { coach: a.coach, value: a.value, leaders: soured });
      }
      (memory.units ??= {})[teamId] = now;
    }
  }

  // Forget men who have left the league, and coaches who have left the game.
  for (const part of [memory.unreported, memory.churn, memory.ties] as Record<string, unknown>[]) {
    for (const id of Object.keys(part)) if (!players.has(id)) delete part[id];
  }
  // A grievance is against his team: it goes when he leaves it (on a new team he starts over).
  for (const [id, g] of Object.entries(memory.grudges ?? {})) if (String(players.get(id)?.teamId ?? "") !== g.team) delete memory.grudges![id];
  const coachesNow = new Set((people.staff ?? []).filter((s) => s.retiredAfter === undefined).map((s) => String(s.id)));
  for (const id of Object.keys(memory.edge)) if (!coachesNow.has(id)) delete memory.edge[id];

  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  return { people: withMemory({ ...people, players: nextPlayers }, memory), events };
}
