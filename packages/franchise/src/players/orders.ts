/**
 * STAND-IN for ADR-110's lineup orders, so that the host and the screens can be built beside the real thing. It puts an
 * order on the chart, lists who is in line and what his coordinator says, and calls every change of a starter sudden. It
 * tells nobody, and the season's weekly step knows nothing of it.
 */
import {
  positionOverall,
  type FranchiseEvent, type PlayerId, type PlayerState, type Position, type SaveFile, type StaffId, type Team, type TeamId,
} from "@ff/contracts";
import { STARTERS } from "../draft/board.js";
import { FORM, GRADES, lookOf, readBlur, seatMap, sideOf, SIDE_SEAT } from "./depthChart.js";
import { isAvailable } from "./injuries.js";
import type { PlayerMemory } from "./types.js";

/** Your orders for one team, in the steps' memory. */
export interface TeamOrders {
  /** The positions you have set, the latest last, each with its men, the first one first. */
  set: { position: Position; men: PlayerId[] }[];
  /** The chart as the team knows it, while there are changes nobody has been told of. */
  before?: Team["depthChart"];
}

/** What a coordinator makes of a man at a position, in words (H13). */
export interface CoachWord {
  place: number;
  gap?: "EVEN" | "WELL_BEHIND";
  practice?: "BETTER" | "WORSE";
  games?: "GOOD" | "POOR";
}
export interface ManInLine {
  player: PlayerId;
  says: CoachWord;
}
/** Who is in line at a position. */
export interface PositionLine {
  position: Position;
  yours: boolean;
  /** Whose words these are. Absent while nobody holds that job. */
  coach?: StaffId;
  men: ManInLine[];
  others: ManInLine[];
}
export interface LineupOrders {
  positions: PositionLine[];
  /** What the team will hear of it when the next week begins. */
  untold: FranchiseEvent[];
}

type Memory = PlayerMemory & { orders?: Record<string, TeamOrders> };
const POSITIONS = Object.keys(STARTERS) as Position[];

function read(save: SaveFile, team: TeamId): { t: Team; memory: Memory; people: Map<string, PlayerState> } {
  const t = save.world.teams.find((x) => x.id === team);
  const memory = save.world.development?.depthMemory as Memory | undefined;
  if (t === undefined || memory === undefined) throw new Error("this league has no weekly lineup");
  return { t, memory, people: new Map(save.world.players.map((p) => [String(p.bio.id), p])) };
}

/** Put an order on a position of the team's chart; an empty one gives the position back to the staff. */
export function setLineupOrder(save: SaveFile, team: TeamId, position: Position, order: readonly PlayerId[]): SaveFile {
  const { t, memory, people } = read(save, team);
  if (!POSITIONS.includes(position)) throw new Error(`there is no position ${position}`);
  if (new Set(order).size !== order.length || order.some((id) => !t.roster.includes(id))) throw new Error("an order names men of the roster, each once");
  const was = memory.orders?.[String(team)];
  const before = was?.before ?? t.depthChart;
  const set = [...(was?.set ?? []).filter((s) => s.position !== position), ...(order.length === 0 ? [] : [{ position, men: [...order] }])];
  const fit = (id: PlayerId): boolean => isAvailable(people.get(String(id))!);
  const chart: Team["depthChart"] = { ...before };
  const busy = new Map<string, Position>();
  for (const { position: at, men } of [...set].reverse()) {
    const key = (id: PlayerId): string => `${sideOf(at)} ${String(id)}`;
    const line = [...men, ...(before[at] ?? []).filter((id) => !men.includes(id))].filter((id) => fit(id) && !busy.has(key(id)));
    for (const id of line.slice(0, STARTERS[at])) busy.set(key(id), at);
    chart[at] = line;
  }
  for (const at of Object.keys(chart) as Position[]) chart[at] = chart[at]!.filter((id) => (busy.get(`${sideOf(at)} ${String(id)}`) ?? at) === at);
  const { [String(team)]: _was, ...rest } = memory.orders ?? {};
  const { orders: _orders, ...plain } = memory;
  const orders = set.length === 0 ? rest : { ...rest, [String(team)]: { set, before } };
  return {
    ...save,
    world: {
      ...save.world, teams: save.world.teams.map((x) => (x === t ? { ...t, depthChart: set.length === 0 ? before : chart } : x)),
      development: { ...save.world.development!, depthMemory: Object.keys(orders).length === 0 ? plain : { ...plain, orders } },
    },
  };
}

/** Every position of the team: who is in line, whose order it is, what the coordinator says; and what nobody has been told. */
export function lineupOrders(save: SaveFile, team: TeamId): LineupOrders {
  const { t, memory, people } = read(save, team);
  const seats = seatMap(save.world.staff);
  const orders = memory.orders?.[String(team)];
  const mean = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
  const positions = POSITIONS.map((position): PositionLine => {
    const seat = SIDE_SEAT[sideOf(position)];
    const coach = seats.get(`${String(team)}/${seat}`);
    const seen = new Map(t.roster.map((id) => {
      const p = people.get(String(id))!;
      const blur = readBlur({ seed: save.worldSeed, at: save.calendar, team, seat, coordinator: coach, player: id });
      const here = positionOverall(position, p.attributes.values) - positionOverall(p.bio.position, p.attributes.values);
      return [id, lookOf(p, blur, memory.grades[String(id)], 0, 0).read + here] as const;
    }));
    const best = (ids: readonly PlayerId[]): PlayerId[] => [...ids].sort((a, b) => seen.get(b)! - seen.get(a)!);
    const listed = t.roster.filter((id) => people.get(String(id))!.bio.position === position);
    const own = orders?.set.find((s) => s.position === position)?.men;
    const chart = t.depthChart[position] ?? [];
    // The hurt, and those an order has sent somewhere else.
    const off = best(listed.filter((id) => !chart.includes(id)));
    const men = own === undefined ? [...off, ...chart] : [...own, ...best(listed.filter((id) => !own.includes(id)))];
    const says = (id: PlayerId): CoachWord => {
      const mine = seen.get(id)!;
      const ahead = men.filter((x) => x !== id && seen.get(x)! > mine);
      const next = Math.min(...ahead.map((x) => seen.get(x)!)) - mine;
      const grades = memory.grades[String(id)];
      const looks = grades === undefined || grades.practice.length === 0 ? 0 : mean(grades.practice) - mine;
      const games = grades === undefined || grades.game.length === 0 ? GRADES.even : mean(grades.game);
      return {
        place: ahead.length + 1,
        ...(ahead.length === 0 || (next > 3 && next <= 10) ? {} : { gap: next <= 3 ? "EVEN" as const : "WELL_BEHIND" as const }),
        ...(Math.abs(looks) < 4 ? {} : { practice: looks > 0 ? "BETTER" as const : "WORSE" as const }),
        ...(games >= 57.5 ? { games: "GOOD" as const } : games <= 42 || (grades?.game.at(-1) ?? GRADES.even) <= FORM.badGame ? { games: "POOR" as const } : {}),
      };
    };
    const line = (ids: readonly PlayerId[]): ManInLine[] => ids.map((player) => ({ player, says: says(player) }));
    return { position, yours: own !== undefined, ...(coach === undefined ? {} : { coach: coach.id }), men: line(men), others: line(best(t.roster.filter((id) => !men.includes(id)))) };
  });
  const untold = POSITIONS.flatMap((position): FranchiseEvent[] => {
    const first = (chart: Team["depthChart"]): PlayerId[] => (chart[position] ?? []).slice(0, STARTERS[position]);
    if (orders?.before === undefined || !orders.set.some((s) => s.position === position)) return [];
    const [was, now] = [first(orders.before), first(t.depthChart)];
    const down = was.filter((id) => !now.includes(id));
    return now.filter((id) => !was.includes(id)).map((up, i) => ({
      type: "DEPTH_CHART_CHANGED",
      payload: { team, position, up, ...(down[i] === undefined ? {} : { down: down[i] }), situation: "SUDDEN", authority: "COACH", decidedBy: "HUMAN" },
    }));
  });
  return { positions, untold };
}
