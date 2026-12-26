/**
 * ADR-105 §10.1 (build step 7): players against an assistant, and coordinators let go in season, in the season's walk with
 * `personalitySteps({ complaints: true })`. Each regular-season week's end, after the weekly mood step, in the weeks a
 * coach may be fired in season (`MIDSEASON`: not before week 4, nor in the last three):
 *
 *   the unit             an offense and its coordinator, a defense and its. How it plays is its place in the league by
 *                        points a game so far against its men's place (`unitPlay`): the talent the depth chart can field
 *                        today, so a unit whose best men are hurt is expected to do less
 *   the complaint        its acceptance of him (ADR-102 §6.3) has sat at `COMPLAINT.line` or below for `weeks` readings in
 *                        a row, it plays worse than its men should, and it has leaders whose own moods have soured: they
 *                        go to the head coach, sooner the more of them there are (`UNIT_COMPLAINT`)
 *   his answer           the same day (COACH, decided by the computer's coach until the game host has the screen, §13): he
 *                        gives the coordinator up or backs him (`giveUpChance`): his view of the man (ADR-084) and the
 *                        man's politics, as after the season; his own seat's heat (a coach on the hot seat gives up his
 *                        coordinator sooner), his edge (a hard man does not let the players pick his staff), how far below
 *                        its men the unit plays, his own read of the man's work against the assistant who would take over,
 *                        and how much of the season is left for a change to pay
 *   given up             the coordinator is let go, and the best position coach on that side finishes the year
 *                        (`fireCoordinators`); the men who went feel heard, and the unit starts over with the new man
 *   backed               the coordinator remembers it; the men who went are worse for it, which the room reads, the unit's
 *                        acceptance stays where it was, and they do not go again for `again` weeks. The president's
 *                        players' voice hears the room, but he never fires a coordinator his coach backs (Q6 b)
 *   without a complaint  a head coach may still let go a coordinator whose unit plays far below its men (`unasked`), by the
 *                        same weighing with nobody asking: a small chance a week
 *
 * An interim coordinator is not let go in the season he took over, and one coach loses at most one coordinator a week. The
 * special teams' coordinator is left out until special teams are played by whole units (ADR-104): nothing says yet how his
 * unit does. The user's own team is left out until the game host has the screens.
 *
 * Every draw is forked from the season seed by what it is for, the week and whose it is; a head coach's read of a man's work
 * is drawn once for the season, so he holds an opinion. What the step needs to carry on lives in
 * `people.playerMemory.personality`, which a save keeps. Sizes: `COMPLAINT`.
 */
import {
  createRng,
  type FranchiseEvent, type PlayerState, type SeasonState, type StaffState, type Team, type TeamId, type WinLossTie,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK } from "../calendar/clock.js";
import { leagueStrength } from "../meeting/strength.js";
import { emptyMemory } from "../players/types.js";
import { applyMove, viewKey, type RelationshipContext } from "../relationships/ledger.js";
import { RELATIONSHIP_TUNING } from "../relationships/tables.js";
import { fireCoordinators, interimFor, interimNow, MIDSEASON } from "../staff/midseason.js";
import { rating, seatScore } from "../staff/ratings.js";
import { STAFF_TUNING } from "../staff/tables.js";
import { clamp, logistic, normal, seatOf } from "../staff/world.js";
import { headCoachPressure } from "../winNow/pressure.js";
import { emptyPersonalityMemory, type PersonalityMemory, type UnitMemory } from "./memory.js";
import { COMPLAINT, WEEKLY_MOOD } from "./rates.js";
import { drawEdge } from "./room.js";

export const COMPLAINT_STREAM = "franchise:personality:complaint";

/** The coordinators a unit may go against: a side of the ball each. */
export type UnitSeat = "OC" | "DC";
export const UNIT_SEATS: readonly UnitSeat[] = ["OC", "DC"];

const C = COMPLAINT;
const round2 = (x: number): number => Math.round(x * 100) / 100 + 0; // + 0: no -0

/** How a unit plays against its men: its place in the league by points a game over the games it has played, and its men's, each 0 (best) to 1 (worst). */
export interface UnitPlay {
  readonly place: number;
  readonly men: number;
  readonly games: number;
}

/**
 * How far below its men a unit plays, as far as its games can tell: 0.1 is three places of 32; below 0 it plays better than
 * its men. A few games say little, and a defense's points say less than an offense's (`COMPLAINT.tells`).
 */
export const shortfall = (seat: UnitSeat, u: UnitPlay): number => (u.place - u.men) * u.games / (u.games + C.tells[seat]);

/** Places 0 (best) to 1 (worst) by value, the most first; level teams by id. */
function placesOf(values: ReadonlyMap<string, number>): Map<string, number> {
  const order = [...values].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return new Map(order.map(([id], i) => [id, order.length <= 1 ? 0.5 : i / (order.length - 1)]));
}

/** Every team's two units, as they play this season so far (points a game scored and allowed) and as their men should. */
export function unitPlay(state: Pick<SeasonState, "standings">, teams: readonly Team[], players: readonly PlayerState[]): Map<string, Record<UnitSeat, UnitPlay>> {
  const rows = new Map(state.standings.map((r) => [String(r.team), r]));
  const gamesOf = (id: string): number => {
    const r = rows.get(id)?.overall;
    return r ? r.wins + r.losses + r.ties : 0;
  };
  const per = (id: string, points: "pointsFor" | "pointsAgainst"): number => (gamesOf(id) === 0 ? 0 : rows.get(id)![points] / gamesOf(id));
  const ids = teams.map((t) => String(t.id));
  const strength = leagueStrength(teams, players);
  const scored = placesOf(new Map(ids.map((id) => [id, per(id, "pointsFor")])));
  const allowed = placesOf(new Map(ids.map((id) => [id, -per(id, "pointsAgainst")])));
  const offense = placesOf(new Map(strength.map((s) => [String(s.team), s.units.OFFENSE])));
  const defense = placesOf(new Map(strength.map((s) => [String(s.team), s.units.DEFENSE])));
  return new Map(ids.map((id) => [id, {
    OC: { place: scored.get(id)!, men: offense.get(id)!, games: gamesOf(id) },
    DC: { place: allowed.get(id)!, men: defense.get(id)!, games: gamesOf(id) },
  }]));
}

/** One week's reading of a unit against its coordinator, for `keepUnit`. */
export interface UnitReading {
  readonly coach: string;
  /** The unit's acceptance of him after the week. */
  readonly value: number;
  /** The unit's leaders whose own moods have soured (`COMPLAINT.leader`), by id. */
  readonly leaders: readonly string[];
}

/** The unit's memory after a week: how many readings in a row it has sat at the line or below, this season, with this man. */
export function keepUnit(before: UnitMemory | undefined, season: number, now: UnitReading): UnitMemory {
  const same = before !== undefined && before.coach === now.coach && before.season === season;
  return {
    coach: now.coach, season,
    low: now.value <= C.line ? (same ? before.low : 0) + 1 : 0,
    leaders: [...now.leaders],
    ...(same && before.answered !== undefined ? { answered: before.answered } : {}),
  };
}

/** §10.1: do the unit's leaders have a case this week, by how long it has rejected him and how it plays? */
export function hasCase(seat: UnitSeat, unit: UnitMemory, play: UnitPlay, week: number): boolean {
  return unit.low >= C.weeks && unit.leaders.length > 0 && shortfall(seat, play) >= C.behind
    && (unit.answered === undefined || week >= unit.answered + C.again);
}

/** The chance they go this week, with a case: each leader who has soured makes it likelier. */
export const goChance = (leaders: number): number => 1 - Math.pow(1 - C.go, leaders);

/**
 * §10.1: the chance the head coach gives his coordinator up, asked by the unit's leaders (`asked`) or on his own.
 * `view`: his view of the man (-100 to 100); `politics`: the man's own, 1 to 99, which shields him as it does after the
 * season; `heat`: the head coach's own chance of being fired as things stand (0 to 1); `edge`: the head coach's, 1 to 99;
 * `short`: how far below its men the unit plays; `worth`: his read of the man's work over the assistant's who would take
 * over, in rating points at the seat; `eye`: how well he judges people, 1 to 99, and so how much that read counts with
 * him; `left`: the share of the regular season still to come, the time a change has to pay.
 */
export function giveUpChance(x: {
  asked: boolean; view: number; politics: number; heat: number; edge: number; short: number; worth: number; eye: number; left: number;
}): number {
  const A = C.answer;
  return logistic(A.base + (x.asked ? A.asked - A.edge * (x.edge - 50) / 50 : 0)
    - RELATIONSHIP_TUNING.fireOpinionPerPoint * x.view - STAFF_TUNING.politicsShield * (x.politics - 50) / 25
    + A.heat * clamp(x.heat, 0, 1) + A.short * x.short + A.left * (x.left - 0.5)
    - A.worth * (1 + A.trust * (x.eye - 50) / 50) * x.worth / 10);
}

/** His read of a man's work at the seat: the truth and an error of his own, smaller the better he judges people, half an interview's (he works beside him). */
export function workRead(headCoach: StaffState, man: StaffState, seat: UnitSeat, season: number, seed: string): number {
  const sd = C.answer.share * (STAFF_TUNING.interviewErrorMin + STAFF_TUNING.interviewErrorSpan * (1 - rating(headCoach.attributes, "talentEvaluation") / 100));
  return seatScore(man.attributes, seat) + sd * normal(createRng(seed, COMPLAINT_STREAM).fork(`read/${season}/${String(headCoach.id)}/${String(man.id)}`));
}

export interface ComplaintStepConfig {
  /** The human's team, if any, whose coordinators are the human's to answer for: left out (§13). */
  readonly context?: RelationshipContext;
}

/** The day step, after the weekly mood step. */
export function complaintStep(config: ComplaintStepConfig = {}): DayStep {
  return { id: "personality:complaints", run: (people, ctx) => complaintDay(people, ctx, config.context ?? {}) };
}

function complaintDay(people: LeaguePeople, ctx: DayStepContext, context: RelationshipContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const { day, season, seed } = ctx;
  const held = people.playerMemory?.personality;
  // Its memory says it runs from its first day, so a save carries on under the same rule.
  if (held?.units === undefined) {
    return { people: { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: { ...(held ?? emptyPersonalityMemory()), units: {} } } }, events: [] };
  }
  const coaching = people.coaching;
  if (day.phase !== "REGULAR_SEASON" || day.day !== DAYS_PER_WEEK || !coaching || coaching.world.season !== season) return undefined;
  if (day.week < MIDSEASON.firstWeek || day.week > ctx.rules.weeksPerSeason - MIDSEASON.quietWeeks) return undefined;

  const world = coaching.world;
  const views = new Map((coaching.relationships ?? []).map((v) => [viewKey(v.from, v.of), v.score]));
  const records = new Map<string, WinLossTie>(ctx.state.standings.map((r) => [String(r.team), r.overall]));
  const byTeam = new Map<string, StaffState[]>();
  for (const s of world.staff) if (s.teamId !== undefined) (byTeam.get(String(s.teamId)) ?? byTeam.set(String(s.teamId), []).get(String(s.teamId))!).push(s);
  let plays: Map<string, Record<UnitSeat, UnitPlay>> | undefined;

  const memory: PersonalityMemory = { ...held, units: { ...held.units } };
  const units = memory.units!;
  const events: FranchiseEvent[] = [];
  const out: { team: TeamId; seat: UnitSeat }[] = [];
  const backed: { headCoach: StaffState; man: StaffState }[] = [];
  const moods = new Map<string, number>();
  let answered = false;

  for (const team of people.teams) {
    if (team.id === context.userTeam) continue;
    const id = String(team.id);
    const staff = byTeam.get(id) ?? [];
    const headCoach = staff.find((s) => seatOf(s) === "HEAD_COACH");
    const record = records.get(id);
    if (!headCoach || !record) continue;
    for (const seat of UNIT_SEATS) {
      const man = staff.find((s) => seatOf(s) === seat);
      const unit = units[id]?.[seat];
      if (!man || unit === undefined || unit.coach !== String(man.id) || unit.season !== season || interimNow(world, man, team)) continue;
      const play = (plays ??= unitPlay(ctx.state, people.teams, people.players)).get(id)![seat];
      const short = shortfall(seat, play);
      const rng = createRng(seed, COMPLAINT_STREAM).fork(`${season}/${day.week}/${id}/${seat}`);
      const asked = hasCase(seat, unit, play, day.week) && rng.fork("go").next() < goChance(unit.leaders.length);
      if (!asked && short < C.unasked.short) continue;

      const next = interimFor(world, team, seat);
      const worth = workRead(headCoach, man, seat, season, seed) - (next === undefined ? C.answer.stranger : workRead(headCoach, next, seat, season, seed));
      const president = staff.find((s) => s.role === "PRESIDENT");
      const chance = giveUpChance({
        asked, view: views.get(viewKey(headCoach.id, { staff: man.id })) ?? 0, politics: rating(man.attributes, "politics"),
        heat: headCoachPressure(headCoach, {
          season, record, teamCount: people.teams.length, presidentTalent: president ? rating(president.attributes, "talentEvaluation") : 50,
          lastContractYear: world.contracts.some((c) => c.staff === headCoach.id && c.terminated === undefined && c.lastSeason === season),
        }),
        edge: held.edge[String(headCoach.id)] ?? drawEdge(headCoach, seed), short, worth, eye: rating(headCoach.attributes, "talentEvaluation"),
        left: 1 - day.week / ctx.rules.weeksPerSeason,
      });
      const fires = rng.fork("answer").next() < (asked ? chance : C.unasked.scale * chance);
      if (asked) {
        events.push({ type: "UNIT_COMPLAINT", payload: { team: team.id, seat, coach: man.id, answer: fires ? "FIRED" : "BACKED", authority: "COACH", decidedBy: "NPC" } });
        for (const x of unit.leaders) moods.set(x, (moods.get(x) ?? 0) + (fires ? C.heard : C.unheard));
        units[id] = { ...units[id], [seat]: { ...unit, answered: day.week } };
        answered = true;
        if (!fires) backed.push({ headCoach, man });
      }
      if (fires) {
        out.push({ team: team.id, seat });
        break; // One coordinator a week.
      }
    }
  }
  if (!answered && out.length === 0) return undefined;

  let next: LeaguePeople = { ...people, playerMemory: { ...people.playerMemory!, personality: memory } };
  if (out.length > 0) {
    const r = fireCoordinators({
      world, season, week: day.week, at: day, records, seed, out,
      ...(coaching.relationships ? { relationships: { views: coaching.relationships, context } } : {}),
    });
    events.push(...r.events.map((e) => e.event));
    next = { ...next, staff: r.world.staff, coaching: { world: r.world, ...(r.relationships ? { relationships: r.relationships } : {}) } };
  }
  let relationships = next.coaching!.relationships;
  if (relationships && backed.length > 0) {
    for (const { headCoach, man } of backed) {
      const step = applyMove(relationships, { move: "BACKED_IN_CLASH", from: man.id, of: { staff: headCoach.id } }, next.coaching!.world, day, context);
      relationships = step.views;
      events.push(...step.events.map((e) => e.event));
    }
    next = { ...next, coaching: { ...next.coaching!, relationships } };
  }
  if (moods.size > 0) {
    next = { ...next, players: next.players.map((p) => {
      const by = moods.get(String(p.bio.id));
      if (by === undefined) return p;
      const morale = round2(clamp(p.condition.morale + by, WEEKLY_MOOD.min, WEEKLY_MOOD.max));
      const delta = round2(morale - p.condition.morale);
      if (delta === 0) return p;
      events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta, reason: "coachingStyle" } });
      return { ...p, condition: { ...p.condition, morale } };
    }) };
  }
  return { people: next, events };
}
