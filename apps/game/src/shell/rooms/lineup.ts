/**
 * Setting the lineup (ADR-110), in pure functions: which order a tap sends, and what the papers say of a man in line.
 * Who starts is the host's word: `lineup` says it, `orders` says only who is in line.
 */
import type { CoachWord, DepthChartView, HubView, InjuryNote, LineupSpot, ManName, PlayerId, Position, PositionOrder, RosterRow } from "@ff/contracts";
import type { Views } from "../place.js";
import { backWords, injuryName, lostSeason } from "./hurt.js";
import { capital, positionWord } from "./words.js";

/** Which listed positions a spot of the lineup takes its men from. The returner's is nobody's own. */
export function listedFor(spot: LineupSpot["spot"]): readonly Position[] {
  if (spot === "KR") return [];
  if (spot === "DT") return ["DT", "NT"];
  return spot === "MLB" ? ["MLB", "ILB"] : [spot];
}

export const missing = (man: RosterRow | undefined): boolean => man?.injury !== undefined && !man.injury.plays;

/** The job a man has in the next game, the returner's aside. */
export const startsAt = (depth: DepthChartView, player: PlayerId): LineupSpot | undefined =>
  depth.lineup.find((l) => l.spot !== "KR" && l.man?.player === player);

export const orderAt = (depth: DepthChartView | undefined, position: Position): PositionOrder | undefined =>
  depth?.orders?.find((o) => o.position === position);

const inLine = (order: PositionOrder, player: PlayerId): boolean => order.men.some((m) => m.player === player);

/** The job where one of your orders has him starting; nothing when your staff put him where he is, or he has none. */
export function yourJob(depth: DepthChartView, player: PlayerId): Position | undefined {
  const spot = startsAt(depth, player)?.spot;
  if (spot === undefined || spot === "KR") return undefined;
  const order = orderAt(depth, spot);
  return order?.yours === true && inLine(order, player) ? spot : undefined;
}

// --- what a tap sends ---------------------------------------------------------------------------

/** One place up (-1) or down (1). */
export function moved(order: readonly PlayerId[], man: PlayerId, by: -1 | 1): PlayerId[] {
  const next = [...order];
  const from = next.indexOf(man);
  const to = from + by;
  if (from < 0 || to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to]!, next[from]!];
  return next;
}

/**
 * With `man` in the place of the last man who starts here. When none of the line does, he goes before the first healthy
 * one, and with nobody healthy before them all.
 */
export function putIn(order: readonly PlayerId[], man: PlayerId, starting: ReadonlySet<PlayerId>, healthy: (player: PlayerId) => boolean): PlayerId[] {
  const rest = order.filter((p) => p !== man);
  let at = -1;
  rest.forEach((p, i) => { if (starting.has(p)) at = i; });
  if (at < 0) at = Math.max(0, rest.findIndex(healthy));
  return [...rest.slice(0, at), man, ...rest.slice(at)];
}

export const without = (order: readonly PlayerId[], man: PlayerId): PlayerId[] => order.filter((p) => p !== man);

/**
 * The depth chart as it will be once the host has taken what you are making: each order of `pending` in place of the
 * host's. An empty one gives the job back to the staff, whose order only the host knows.
 */
export function withOrders(depth: DepthChartView, pending: ReadonlyMap<Position, readonly PlayerId[]>): DepthChartView {
  if (depth.orders === undefined || pending.size === 0) return depth;
  const orders = depth.orders.map((o) => {
    const order = pending.get(o.position);
    if (order === undefined) return o;
    if (order.length === 0) return { ...o, yours: false };
    const all = [...o.men, ...o.others];
    const men = order.flatMap((p) => all.find((m) => m.player === p) ?? []);
    const taken = new Set(order);
    return { ...o, yours: true, men, others: [...o.others, ...o.men].filter((m) => !taken.has(m.player)) };
  });
  return { ...depth, orders };
}

// --- the coach's word ----------------------------------------------------------------------------

const ORDINALS = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const GAPS = { EVEN: ", and it is close", WELL_BEHIND: ", by a distance" } as const;

/** What the coordinator says of a man, in a line. `other`: of a man who is not in line here. */
export function coachSays({ place, gap, practice, games }: CoachWord, other = false): string {
  const nth = ORDINALS[place - 1];
  const here = other ? " here" : "";
  const choice = nth === undefined ? `Far down his list${here}.`
    : `${other ? "Would be his" : "His"} ${nth} choice${here}${gap === undefined ? "" : GAPS[gap]}.`;
  const said = [choice];
  if (practice !== undefined) said.push(practice === "BETTER" ? "Looks good in practice." : "Looks poor in practice.");
  if (games !== undefined) said.push(games === "GOOD" ? "Has played well lately." : "Has played poorly lately.");
  return said.join(" ");
}

// --- what a man does this week -------------------------------------------------------------------

function awayWord(injury: InjuryNote, hub: HubView): string {
  const what = injuryName(injury.what);
  return lostSeason(injury, hub, "you") || injury.back === undefined ? `${what}, out for the season` : `${what}, back for ${backWords(injury.back, "you")}`;
}

/**
 * "Starts", "Starts at left tackle", "Fills in at right tackle", "Knee, back for week 14", "Ankle, plays through it", or
 * nothing for a man on the bench. `here` is the job that needs no naming.
 */
export function doesWord(depth: DepthChartView, man: RosterRow | undefined, player: PlayerId, here: Position, hub: HubView): string {
  const injury = man?.injury;
  if (injury !== undefined && !injury.plays) return awayWord(injury, hub);
  const spot = startsAt(depth, player);
  const words: string[] = [];
  if (spot !== undefined && spot.spot !== "KR") {
    const verb = spot.fillsIn && yourJob(depth, player) === undefined ? "Fills in" : "Starts";
    words.push(spot.spot === here ? verb : `${verb} at ${positionWord(spot.spot)}`);
  }
  if (injury !== undefined) words.push(`${capital(injury.what === "back" ? "back injury" : injury.what)}, plays through it`);
  return words.join(" · ");
}

// --- who steps in --------------------------------------------------------------------------------

export interface StepIn {
  /** The job of your staff's that he steps into, and he. */
  position: Position;
  man: ManName;
  /** The man ahead of him there, and the job you have sent him to. */
  away: ManName;
  to: Position;
}

/**
 * The men who start a job of your staff's only because an order of yours has a man ahead of them playing another: the
 * log has no note of them.
 */
export function stepIns(views: Views): StepIn[] {
  const depth = views.DEPTH_CHART;
  if (depth?.orders === undefined) return [];
  const roster = new Map((views.ROSTER?.players ?? []).map((m) => [m.player, m]));
  return depth.orders.filter((o) => !o.yours).flatMap((order) => {
    const position = order.position;
    const line = order.men.map((m) => m.player);
    const rank = (player: PlayerId): number => (line.includes(player) ? line.indexOf(player) : line.length);
    const starters = depth.lineup.flatMap((l) => (l.spot === position && l.man !== undefined ? [l.man] : [])).sort((a, b) => rank(a.player) - rank(b.player));
    const away = line.flatMap((player) => {
      const to = missing(roster.get(player)) ? undefined : yourJob(depth, player);
      const man = depth.lineup.find((l) => l.spot !== "KR" && l.man?.player === player)?.man;
      return to === undefined || to === position || man === undefined ? [] : [{ man, to }];
    });
    // Each man who is away is made up for by one of the last who start.
    const last = starters.slice(Math.max(0, starters.length - away.length));
    return away.filter(({ man }, i) => last[i] !== undefined && rank(man.player) < rank(last[i]!.player))
      .map(({ man, to }, i) => ({ position, man: last[i]!, away: man, to }));
  });
}
