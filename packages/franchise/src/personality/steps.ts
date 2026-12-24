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
 * Out of the season moods hold (the behaviors note decides what moves them then), and so do the moods of
 * men on no team's lists and of teams whose season is over.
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
  POSITION_GROUP, attrId, getAttr, positionOverall, stampToString,
  type FranchiseEvent, type GameParticipation, type GameResult, type NeedId, type PlayerContract,
  type PlayerState, type PositionGroup, type ScheduledGame, type SeasonState, type StaffState, type Team,
} from "@ff/contracts";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { DAYS_PER_WEEK } from "../calendar/clock.js";
import { decisionSeason } from "../cap/ahead.js";
import { apyOf } from "../cap/value.js";
import { STARTERS } from "../draft/board.js";
import { sideOf, type Side } from "../players/depthChart.js";
import { headCoachOf } from "../players/lineup.js";
import { readSheet } from "../players/sheet.js";
import { emptyMemory } from "../players/types.js";
import { STYLE_MATCH } from "../staff/tables.js";
import { currentJob, seatOf } from "../staff/world.js";
import { emptyPersonalityMemory, type AcceptanceSeat, type PersonalityMemory } from "./memory.js";
import {
  coachingStyleScore, damperOf, injurySour, loyaltyScore, moneyScore, moodMove, playingTimeScore, roleClarityScore, roomScore,
  spiteScore, windowScore, winningScore, type NeedTerm,
} from "./needs.js";
import { ACCEPTANCE, ROOM, WEEKLY_MOOD } from "./rates.js";
import { acceptanceAfter, drawEdge, reachOf, readRoom, standingOf } from "./room.js";
import { stageWeight } from "./stage.js";

export { emptyPersonalityMemory, type PersonalityMemory };

export const PERSONALITY_STEP_PREFIX = "personality:";

/** Nothing to set yet: `runSeason`'s `personality` turns the switch on everywhere it reads. */
export type PersonalityStepsConfig = Readonly<Record<string, never>>;

export function personalitySteps(_config: PersonalityStepsConfig = {}): DayStep[] {
  return [{ id: `${PERSONALITY_STEP_PREFIX}week`, run: (people, ctx) => personalityDay(people, ctx) }];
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

/** Places 0 (least) to 1 (most) of each id by value, equal values sharing their mean place; 0.5 alone. */
function places(entries: readonly { id: string; value: number }[]): Map<string, number> {
  const sorted = [...entries].sort((a, b) => a.value - b.value || a.id.localeCompare(b.id));
  const out = new Map<string, number>();
  const n = sorted.length;
  for (let i = 0; i < n;) {
    let j = i;
    while (j + 1 < n && sorted[j + 1]!.value === sorted[i]!.value) j++;
    const place = n <= 1 ? 0.5 : (i + j) / 2 / (n - 1);
    for (let k = i; k <= j; k++) out.set(sorted[k]!.id, place);
    i = j + 1;
  }
  return out;
}

/** What the contracts book says this week (absent: the walk keeps none). */
interface Book {
  /** Each man's live deal with his team this league year. */
  deal: Map<string, PlayerContract>;
  /** Each man's first league year with his team (his earliest deal with it). */
  since: Map<string, number>;
  /** The teams that released or traded each man. */
  letGo: Map<string, Set<string>>;
  /** Each man's place in his position's pay, and in its talent, among the men with live deals. */
  payPlace: Map<string, number>;
  talentPlace: Map<string, number>;
  /** Each team's best paid. */
  topPaid: Set<string>;
}

function readBook(people: LeaguePeople, players: ReadonlyMap<string, PlayerState>, season: number): Book | undefined {
  const contracts = people.contracts;
  if (contracts === undefined || contracts.length === 0) return undefined;
  const deal = new Map<string, PlayerContract>();
  const since = new Map<string, number>();
  const letGo = new Map<string, Set<string>>();
  for (const c of contracts) {
    const id = String(c.player);
    const p = players.get(id);
    if (c.ended !== undefined && (c.ended.reason === "RELEASED" || c.ended.reason === "TRADED")) {
      (letGo.get(id) ?? letGo.set(id, new Set()).get(id)!).add(String(c.team));
    }
    if (!p || p.teamId === undefined || String(c.team) !== String(p.teamId)) continue;
    const first = decisionSeason(c.signedAt);
    since.set(id, Math.min(since.get(id) ?? first, first));
    if (c.ended === undefined && c.years.some((y) => y.season === season && y.voidYear !== true)) deal.set(id, c);
  }
  const pay = new Map<string, { id: string; value: number }[]>();
  const talent = new Map<string, { id: string; value: number }[]>();
  const byTeam = new Map<string, { id: string; apy: number }[]>();
  for (const [id, c] of deal) {
    const p = players.get(id)!;
    const pos = p.bio.position;
    const apy = apyOf(c);
    (pay.get(pos) ?? pay.set(pos, []).get(pos)!).push({ id, value: apy });
    (talent.get(pos) ?? talent.set(pos, []).get(pos)!).push({ id, value: positionOverall(pos, p.attributes.values) });
    (byTeam.get(String(c.team)) ?? byTeam.set(String(c.team), []).get(String(c.team))!).push({ id, apy });
  }
  const payPlace = new Map<string, number>();
  const talentPlace = new Map<string, number>();
  for (const rows of pay.values()) for (const [id, x] of places(rows)) payPlace.set(id, x);
  for (const rows of talent.values()) for (const [id, x] of places(rows)) talentPlace.set(id, x);
  const topPaid = new Set<string>();
  for (const rows of byTeam.values()) {
    rows.sort((a, b) => b.apy - a.apy || a.id.localeCompare(b.id));
    for (const r of rows.slice(0, ROOM.standing.topPaid)) topPaid.add(r.id);
  }
  return { deal, since, letGo, payPlace, talentPlace, topPaid };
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

function withMemory(people: LeaguePeople, memory: PersonalityMemory): LeaguePeople {
  return { ...people, playerMemory: { ...(people.playerMemory ?? emptyMemory()), personality: memory } };
}

function personalityDay(people: LeaguePeople, ctx: DayStepContext): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const { day } = ctx;
  const held = people.playerMemory?.personality;
  const reading = day.day === DAYS_PER_WEEK && (day.phase === "REGULAR_SEASON" || day.phase === "PLAYOFFS");
  if (!reading) return held === undefined ? { people: withMemory(people, emptyPersonalityMemory()), events: [] } : undefined;

  const memory: PersonalityMemory = structuredClone(held ?? emptyPersonalityMemory());
  const season = decisionSeason(day);
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const moved = new Map<string, PlayerState>();
  const events: FranchiseEvent[] = [];
  const book = readBook(people, players, season);
  const results = outcomes(ctx.state);
  const games = (ctx.games as readonly Game[]).filter((g) => g.game.kind !== "PRESEASON");
  const playedToday = new Set(games.flatMap((g) => [String(g.result.home), String(g.result.away)]));
  const teams = people.teams.filter((t) => day.phase === "REGULAR_SEASON" || playedToday.has(String(t.id)));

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
      const starter = (team.depthChart[pos] ?? []).slice(0, STARTERS[pos]).some((x) => String(x) === id);
      const standing = standingOf({ starter, seasonsHere, topPaid: book?.topPaid.has(id) ?? false });
      const injury = p.condition.injury;
      const away = injury !== undefined && !injury.playable && WEEKLY_MOOD.injury.bands.includes(injury.band);
      const values = p.attributes.values;

      const terms: NeedTerm[] = [];
      if (winning !== undefined) terms.push({ need: "winning", score: winning, weight: weight("winning") });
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
      if ((highPicks.get(pos) ?? []).some((x) => x !== id)) {
        terms.push({ need: "positionalCompetition", score: WEEKLY_MOOD.competition.score, weight: weight("positionalCompetition") });
      }
      if (book && opponent !== undefined && result !== undefined && book.letGo.get(id)?.has(opponent)) {
        terms.push({ need: "spite", score: spiteScore(result), weight: weight("spite") });
      }
      if (lastRoom !== undefined) terms.push({ need: "lockerRoom", score: roomScore(lastRoom), weight: weight("lockerRoom") });
      if (away) terms.push({ need: "injury", score: injurySour(getAttr(values, attrId("bodyControl"), 0)), weight: 1 });

      const volatility = getAttr(values, attrId("volatility"), WEEKLY_MOOD.typicalVolatility);
      const m = moodMove({ mood: p.condition.morale, volatility, damper: away ? 0 : damperOf(winning ?? 0), terms });
      if (m.delta !== 0) {
        moved.set(id, { ...p, condition: { ...p.condition, morale: m.mood } });
        const unreported = round2((memory.unreported[id] ?? 0) + m.delta);
        if (Math.abs(unreported) >= WEEKLY_MOOD.report) {
          events.push({ type: "MORALE_CHANGED", payload: { player: p.bio.id, delta: unreported, reason: m.reason } });
          delete memory.unreported[id];
        } else if (unreported === 0) delete memory.unreported[id];
        else memory.unreported[id] = unreported;
      }
      men.push({
        id, p, side, group: POSITION_GROUP[pos], mood: m.mood,
        reach: reachOf(getAttr(values, attrId("leadership"), 0), standing, away, WEEKLY_MOOD.injury.reach),
      });
    }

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
  }

  // Forget men who have left the league, and coaches who have left the game.
  for (const part of [memory.unreported, memory.churn, memory.ties] as Record<string, unknown>[]) {
    for (const id of Object.keys(part)) if (!players.has(id)) delete part[id];
  }
  const coachesNow = new Set((people.staff ?? []).filter((s) => s.retiredAfter === undefined).map((s) => String(s.id)));
  for (const id of Object.keys(memory.edge)) if (!coachesNow.has(id)) delete memory.edge[id];

  const nextPlayers = moved.size === 0 ? people.players : people.players.map((p) => moved.get(String(p.bio.id)) ?? p);
  return { people: withMemory({ ...people, players: nextPlayers }, memory), events };
}
