/**
 * ADR-110: the user sets his team's lineup, position by position (the rules: `orderRules.ts`; how the
 * week keeps them: `depthChart.ts`).
 *
 * An order stands on the chart at once and is what plays next. Nobody is told until the next day's step
 * (`tellingStep`), so it can be changed and taken back: `TeamOrders.before` holds the chart and the
 * orders as the team knows them, and every change is worked out from there. `tellTeam` says what the
 * team will hear; the step sends it and `lineupOrders` shows it beforehand, so the two cannot differ.
 *
 * This is a COACH-authority decision (Iron Rule 6), made by the user (`decidedBy: "HUMAN"`). Pure.
 */
import {
  ATTR_SCALE, positionOverall, stampToString,
  type CalendarStamp, type CoachWord, type FranchiseEvent, type ManInLine, type PlayerId, type PlayerState, type Position, type SaveFile, type StaffId,
  type Team, type TeamId,
} from "@ff/contracts";
import { STARTERS } from "../draft/board.js";
import type { DayStep } from "../season/people.js";
import { clamp } from "../staff/world.js";
import { FORM, OPEN_PHASES, change, formDropped, lookOf, readBlur, readSd, seatMap, type Labeled } from "./depthChart.js";
import { isAvailable } from "./injuries.js";
import {
  POSITIONS, SIDE_SEAT, awayBy, battleWinner, behindOrder, byId, byRead, cleanOrders, handOutJobs, onRecord, orderOf, settle, sideOf, staffLine,
  unitOf, yourLine, type Away, type OrderList,
} from "./orderRules.js";
import type { PlayerMemory, TeamOrders } from "./types.js";

export type { TeamOrders } from "./types.js";

// TRIAL (H17): `range` waits for contracts' `CoachWord`.
type Seen = CoachWord & { range?: { low: number; high: number } };

/** Who is in line at a position. */
export interface PositionLine {
  position: Position;
  yours: boolean;
  /** Whose words these are. Absent while nobody holds that job. */
  coach?: StaffId;
  men: (ManInLine & { says: Seen })[];
  others: (ManInLine & { says: Seen })[];
}
export interface LineupOrders {
  positions: PositionLine[];
  /** What the team will hear of it when the next week begins. */
  untold: FranchiseEvent[];
}

/**
 * Where a coordinator's words begin, in rating points and game-grade points. CHOSEN (ADR-110's table,
 * from what a season shows: between a team's first two men he sees 8.6 points in the middle case, 3 or
 * fewer in one case of five and more than 10 in two of five; practice grades sit 4 or more off his view
 * in one case of four; a mean game grade is 57.5 or more in one case of ten, 42 or less in one of eight).
 */
const WORDS = { even: 3, wellBehind: 10, practice: 4, goodGames: 57.5, poorGames: 42 } as const;

/**
 * How wide the range he gives is: `eye` standard deviations of his blur either side of what he makes
 * of the man. CHOSEN: over the 1,700 men of a season (four saves) the true overall lies inside for 9
 * men in 10.
 */
export const RANGE = { eye: 1.25 } as const;

/**
 * Half the width of a range. A whole number, one for all the men he sees at home, so that the widths
 * tell no more than roughly how good his eye is; always wider away from home, where he misjudges twice.
 */
function halfWidth(sd: number, home: boolean): number {
  const atHome = Math.round(RANGE.eye * sd);
  return home ? atHome : Math.max(atHome + 1, Math.round(RANGE.eye * sd * Math.SQRT2));
}

/** One team as the rules read it: its men, who is fit, and each man's home. */
interface Squad {
  readonly team: Team;
  readonly players: ReadonlyMap<string, PlayerState>;
  readonly onRoster: (id: string) => boolean;
  readonly fit: (id: string) => boolean;
  /** The roster's men at home at a position. */
  readonly home: (position: Position) => readonly string[];
}

function squadOf(team: Team, players: ReadonlyMap<string, PlayerState>): Squad {
  const roster = new Set(team.roster.map(String));
  const men = team.roster.map(String).filter((id) => players.has(id) && players.get(id)!.bio.draft !== "PROSPECT");
  return {
    team, players,
    onRoster: (id) => roster.has(id),
    fit: (id) => roster.has(id) && isAvailable(players.get(id)!),
    home: (position) => men.filter((id) => players.get(id)!.bio.position === position),
  };
}

const awayIn = (s: Squad, set: OrderList): Away => awayBy(handOutJobs(set, s.fit, (id) => s.players.get(id)?.bio.position));

/** The positions whose order differs, or whose men are taken elsewhere (or given back), between the orders told and these. */
function touched(s: Squad, before: NonNullable<TeamOrders["before"]>, set: OrderList): Position[] {
  const [was, now] = [awayIn(s, before.set), awayIn(s, set)];
  return POSITIONS.filter((position) => {
    const [a, b] = [orderOf(before.set, position), orderOf(set, position)];
    if (JSON.stringify(a) !== JSON.stringify(b)) return true;
    const concerned = [...s.home(position), ...(a ?? []), ...(before.chart[position] ?? []).map(String)];
    const [gone, going] = [was(position), now(position)];
    return concerned.some((id) => gone.has(id) !== going.has(id));
  });
}

/** The coordinators' read of a man where he is at home, and of the same man somewhere else. */
function reader(save: SaveFile, team: TeamId, players: ReadonlyMap<string, PlayerState>, grades: PlayerMemory["grades"]) {
  const seats = seatMap(save.world.staff);
  const blurs = new Map<string, number>();
  const blurred = (id: string, at: Position): number => {
    const seat = SIDE_SEAT[sideOf(at)];
    const key = `${seat}/${id}`;
    let blur = blurs.get(key);
    if (blur === undefined) {
      blur = readBlur({ seed: save.worldSeed, at: save.calendar, team, seat, coordinator: seats.get(`${String(team)}/${seat}`), player: players.get(id)!.bio.id });
      blurs.set(key, blur);
    }
    return blur;
  };
  const read = (id: string, at: Position): number => {
    const p = players.get(id)!;
    return lookOf(p, blurred(id, at), grades[id], 0, 0).read + positionOverall(at, p.attributes.values) - positionOverall(p.bio.position, p.attributes.values);
  };
  return { seats, blurred, read, atHome: (id: string) => read(id, players.get(id)!.bio.position) };
}

/** The chart these orders make of the one the team knows. A position they do not touch keeps its list exactly. */
function board(s: Squad, before: NonNullable<TeamOrders["before"]>, set: OrderList, memory: PlayerMemory, read: (id: string) => number): Team["depthChart"] {
  const away = awayIn(s, set);
  const chart: Team["depthChart"] = { ...before.chart };
  for (const position of touched(s, before, set)) {
    const was = (before.chart[position] ?? []).map(String);
    const remembered = memory.injuredStarters.filter((e) => e.team === s.team.id && e.position === position);
    const gone = away(position);
    const ready = (id: string) => s.fit(id) && !gone.has(id);
    const order = orderOf(set, position);
    const line = order !== undefined
      ? yourLine({
        order, home: s.home(position), ready, read,
        claim: new Set([...onRecord(memory.weeksInJob, s.team.id, position, was), ...remembered.map((e) => String(e.player))]),
      })
      : staffLine({ n: STARTERS[position], was, home: s.home(position).filter(ready), moved: remembered.filter((e) => e.moved === true), read });
    if (position in before.chart || line.length > 0) chart[position] = line.map((id) => s.players.get(id)!.bio.id);
  }
  return chart;
}

/**
 * What one team hears of the changes it has not been told, and what that does: every touched position
 * settled against the chart as it stands, which does not change here. `players` takes the morale moves.
 */
function tellTeam(
  team: Team, players: Map<string, PlayerState>, memory: PlayerMemory, orders: TeamOrders & { before: NonNullable<TeamOrders["before"]> }, day: CalendarStamp,
): { events: FranchiseEvent[]; memory: PlayerMemory } {
  const { before, set } = orders;
  const s = squadOf(team, players);
  const away = awayIn(s, set);
  const events: FranchiseEvent[] = [];
  const labeled: Labeled = { team, players, events };
  const returned = new Set(before.returned.map(String));
  const starters = (position: Position) => (team.depthChart[position] ?? []).map(String).filter(s.onRoster).slice(0, STARTERS[position]);
  let { battles, injuredStarters, weeksInJob } = memory;
  for (const position of touched(s, before, set)) {
    if (STARTERS[position] === 0) continue;
    const yours = orderOf(set, position) !== undefined;
    const here = (e: { team: TeamId; position: Position }) => e.team === team.id && e.position === position;
    const battle = battles.find(here);
    const now = starters(position);
    const settled = settle({
      team: team.id, position, at: day, now,
      was: onRecord(weeksInJob, team.id, position, (before.chart[position] ?? []).map(String)),
      weekly: false,
      // By the day he decided, not the day they hear it: the two can lie in different phases.
      open: OPEN_PHASES.has(before.at.phase) || battle !== undefined,
      remembered: injuredStarters.filter(here),
      onRoster: s.onRoster,
      fit: s.fit,
      away: away(position),
      startsElsewhere: (id) => POSITIONS.some((p) => p !== position && unitOf(p) === unitOf(position) && starters(p).includes(id)),
      justReturned: (id) => returned.has(id),
      formDropped: (id) => formDropped(memory.grades[id]),
      change: (situation, up, down) => change(labeled, position, situation, up, down, yours ? "HUMAN" : "NPC"),
    });
    injuredStarters = [...injuredStarters.filter((e) => !here(e)), ...settled.remembered];
    const prefix = `${String(team.id)}/${position}/`;
    const weeks = Object.fromEntries(Object.entries(weeksInJob).filter(([k]) => !k.startsWith(prefix)));
    for (const id of [...settled.held, ...now]) weeks[prefix + id] = weeksInJob[prefix + id] ?? 0;
    weeksInJob = weeks;
    if (yours && battle !== undefined) {
      battles = battles.filter((b) => b !== battle);
      const winner = battleWinner(now, battle);
      if (winner !== undefined) {
        events.push({ type: "POSITION_BATTLE_ENDED", payload: { team: team.id, position, starter: players.get(winner)!.bio.id, authority: "COACH", decidedBy: "HUMAN" } });
      }
    }
  }
  return { events, memory: { ...memory, battles, injuredStarters, weeksInJob } };
}

/** The memory with a team's orders replaced, or dropped with nothing in them; key order stays. */
function withOrders(memory: PlayerMemory, team: TeamId, held: TeamOrders): PlayerMemory {
  const empty = held.set.length === 0 && held.before === undefined;
  const orders = { ...memory.orders, [String(team)]: held };
  if (empty) delete orders[String(team)];
  if (Object.keys(orders).length > 0) return { ...memory, orders };
  const { orders: _none, ...rest } = memory;
  return rest;
}

/** The day step that tells each team what its user changed (ADR-110 D3). Run again, it finds nothing. */
export function tellingStep(id: string): DayStep {
  return {
    id,
    run: (people, ctx) => {
      let memory = people.playerMemory;
      if (memory === undefined || !Object.values(memory.orders ?? {}).some((o) => o.before !== undefined)) return undefined;
      const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
      const events: FranchiseEvent[] = [];
      for (const team of people.teams) {
        const held: TeamOrders | undefined = memory.orders?.[String(team.id)];
        if (held?.before === undefined) continue;
        const told = tellTeam(team, players, memory, { set: held.set, before: held.before }, ctx.day);
        events.push(...told.events);
        memory = withOrders(told.memory, team.id, { set: held.set });
      }
      return { people: { ...people, players: people.players.map((p) => players.get(String(p.bio.id))!), playerMemory: memory }, events };
    },
  };
}

function open(save: SaveFile, team: TeamId): { t: Team; memory: PlayerMemory; players: Map<string, PlayerState> } {
  const t = save.world.teams.find((x) => x.id === team);
  const memory = save.world.development?.depthMemory as PlayerMemory | undefined;
  if (t === undefined || memory === undefined) throw new Error("this league has no weekly lineup");
  return { t, memory, players: new Map(save.world.players.map((p) => [String(p.bio.id), p])) };
}

/** Who got his job back from an injury in the week the save stands in. */
function returnedThisWeek(save: SaveFile, team: TeamId): PlayerId[] {
  const week = (at: CalendarStamp) => stampToString({ ...at, day: 1 });
  const now = week(save.calendar);
  return (save.world.development?.events ?? []).flatMap(({ at, event }) =>
    week(at) === now && event.type === "DEPTH_CHART_CHANGED" && event.payload.team === team && event.payload.situation === "STARTER_RETURNS"
      && event.payload.up !== undefined ? [event.payload.up] : []);
}

const sameChart = (a: Team["depthChart"], b: Team["depthChart"]) => JSON.stringify(a) === JSON.stringify(b);
/** The same positions with the same men, in whatever sequence they were set. */
const sameOrders = (a: OrderList, b: OrderList) =>
  a.length === b.length && a.every((s) => JSON.stringify(s.men) === JSON.stringify(orderOf(b, s.position)));

/**
 * Put an order on a position of the team's chart; an empty one gives the position back to the staff.
 * Taken back to what the team knows, the save is as if it had never been touched.
 */
export function setLineupOrder(save: SaveFile, team: TeamId, position: Position, order: readonly PlayerId[]): SaveFile {
  const { t, memory, players } = open(save, team);
  if (!POSITIONS.includes(position)) throw new Error(`there is no position ${position}`);
  if (order.some((id) => !t.roster.includes(id))) throw new Error("an order names men of the team's roster only");
  if (new Set(order).size !== order.length) throw new Error("an order names a man once");
  const s = squadOf(t, players);
  const held = memory.orders?.[String(team)];
  const before = held?.before ?? { chart: t.depthChart, set: held?.set ?? [], returned: returnedThisWeek(save, team), at: save.calendar };
  const changed = [
    ...cleanOrders(held?.set ?? [], s.onRoster).filter((o) => o.position !== position),
    ...(order.length === 0 ? [] : [{ position, men: [...order] }]),
  ];
  const set = sameOrders(changed, before.set) ? before.set : changed;
  let chart = board(s, before, set, memory, reader(save, team, players, memory.grades).atHome);
  // Nothing left to tell: the chart as it was, and nothing to say about it (an open spot the order settles is something).
  const toTell = !sameChart(chart, before.chart)
    || tellTeam({ ...t, depthChart: chart }, new Map(players), memory, { set, before }, save.calendar).events.length > 0;
  if (!toTell) chart = before.chart;
  return {
    ...save,
    world: {
      ...save.world,
      teams: save.world.teams.map((x) => (x === t ? { ...t, depthChart: chart } : x)),
      development: { ...save.world.development!, depthMemory: withOrders(memory, team, toTell ? { set, before } : { set }) },
    },
  };
}

/** Every position of the team: who is in line, whose order it is, what the coordinator says; and what nobody has been told. */
export function lineupOrders(save: SaveFile, team: TeamId): LineupOrders {
  const { t, memory, players } = open(save, team);
  const s = squadOf(t, players);
  const held = memory.orders?.[String(team)];
  const set = cleanOrders(held?.set ?? [], s.onRoster);
  const away = awayIn(s, set);
  const { seats, blurred, read, atHome } = reader(save, team, players, memory.grades);
  const everyone = POSITIONS.flatMap((p) => s.home(p));
  const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

  const positions = POSITIONS.map((position): PositionLine => {
    const chart = (t.depthChart[position] ?? []).map(String).filter(s.onRoster);
    const remembered = memory.injuredStarters.filter((e) => e.team === team && e.position === position);
    const order = orderOf(set, position);
    let men: string[];
    if (order !== undefined) {
      const claim = new Set([...onRecord(memory.weeksInJob, team, position, chart), ...remembered.map((e) => String(e.player))]);
      men = [...order, ...behindOrder(s.home(position).filter((id) => !order.includes(id)), claim, atHome)];
    } else {
      // The chart, and the men at home here who are hurt or away: a starter before his cover (at the top when
      // nobody has his place), the others behind the starters.
      const missing = byRead(s.home(position).filter((id) => !chart.includes(id) && (!s.fit(id) || away(position).has(id))), atHome);
      men = [...chart];
      const uncovered: string[] = [];
      const others: string[] = [];
      for (const id of missing) {
        const entry = remembered.find((e) => String(e.player) === id);
        const cover = entry === undefined ? -1 : men.indexOf(String(entry.cover));
        if (cover >= 0) men.splice(cover, 0, id);
        else if (entry !== undefined || memory.weeksInJob[`${String(team)}/${position}/${id}`] !== undefined) uncovered.push(id);
        else others.push(id);
      }
      for (const id of others) {
        let i = Math.min(STARTERS[position], men.length);
        while (i < men.length && atHome(men[i]!) >= atHome(id)) i++;
        men.splice(i, 0, id);
      }
      men.unshift(...uncovered);
    }
    const seat = SIDE_SEAT[sideOf(position)];
    const coordinator = seats.get(`${String(team)}/${seat}`);
    const sd = readSd(coordinator);
    const atHisOwn = (id: string) => players.get(id)!.bio.position === position;
    // Away from home he misjudges anew, so that two of a man's ranges give no exact difference away.
    const seen = new Map(everyone.map((id) => [id, read(id, position) + (atHisOwn(id) ? 0
      : readBlur({ seed: save.worldSeed, at: save.calendar, team, seat, coordinator, player: players.get(id)!.bio.id, awayAt: position }))] as const));
    /** Whom he measures a man against: the men in line, or all of them when nobody is. */
    const field = men.length > 0 ? men : everyone;
    const says = (id: string): Seen => {
      const mine = seen.get(id)!;
      const ahead = field.filter((x) => x !== id && seen.get(x)! > mine).map((x) => seen.get(x)!);
      const gap = Math.min(...ahead) - mine;
      // Of a man who is out, nothing he did lately.
      const grades = s.fit(id) ? memory.grades[id] : undefined;
      const p = players.get(id)!;
      const looks = grades === undefined || grades.practice.length === 0
        ? 0 : mean(grades.practice) - (positionOverall(p.bio.position, p.attributes.values) + blurred(id, position));
      const games = grades === undefined || grades.game.length === 0 ? undefined : { mean: mean(grades.game), last: grades.game[grades.game.length - 1]! };
      const middle = clamp(Math.round(mine), ATTR_SCALE.min, ATTR_SCALE.max);
      const half = halfWidth(sd, atHisOwn(id));
      return {
        place: ahead.length + 1,
        ...(coordinator === undefined ? {} : { range: { low: Math.max(ATTR_SCALE.min, middle - half), high: Math.min(ATTR_SCALE.max, middle + half) } }),
        ...(ahead.length === 0 ? {} : gap <= WORDS.even ? { gap: "EVEN" as const } : gap > WORDS.wellBehind ? { gap: "WELL_BEHIND" as const } : {}),
        ...(Math.abs(looks) < WORDS.practice ? {} : { practice: looks > 0 ? "BETTER" as const : "WORSE" as const }),
        // Not of a man whose form has dropped, which is what he is told when he loses the job for it.
        ...(games === undefined ? {} : games.mean >= WORDS.goodGames && !formDropped(grades) ? { games: "GOOD" as const }
          : games.mean <= WORDS.poorGames || games.last <= FORM.badGame ? { games: "POOR" as const } : {}),
      };
    };
    const line = (ids: readonly string[]) => ids.map((id) => ({ player: players.get(id)!.bio.id, says: says(id) }));
    const others = everyone.filter((id) => !men.includes(id)).sort((a, b) => seen.get(b)! - seen.get(a)! || byId(a, b));
    return { position, yours: order !== undefined, ...(coordinator === undefined ? {} : { coach: coordinator.id }), men: line(men), others: line(others) };
  });

  const before = held?.before;
  const untold = before === undefined ? [] : tellTeam(t, new Map(players), memory, { set: held!.set, before }, save.calendar).events
    .filter((e) => e.type === "DEPTH_CHART_CHANGED" || e.type === "POSITION_BATTLE_ENDED");
  return { positions, untold };
}
