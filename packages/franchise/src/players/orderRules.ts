/**
 * ADR-110: the rules of a lineup set by hand, as pure functions, shared by the weekly depth chart,
 * the telling of a change and the screens' room.
 *
 * - **Who plays where** (`handOutJobs`): the positions the user holds hand out the jobs of the usual
 *   eleven; a man who gets one is away from every other position of that unit.
 * - **The line at a position** (`yourLine`, `staffLine`).
 * - **Who is told what** (`settle`): one position, its starters before and after.
 *
 * A position is the user's while there is an order for it in `TeamOrders.set`, else the staff's.
 */
import { playerId, type CalendarStamp, type DepthChartSituation, type Position, type TeamId } from "@ff/contracts";
import { STARTERS } from "../draft/board.js";
import type { InjuredStarter, PlayerMemory, PositionBattle, TeamOrders } from "./types.js";

export const POSITIONS = Object.keys(STARTERS) as Position[];

const OFFENSE: ReadonlySet<Position> = new Set(["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT"]);
const SPECIAL: ReadonlySet<Position> = new Set(["K", "P", "LS"]);
export type Side = "offense" | "defense" | "special";
export const sideOf = (p: Position): Side => (OFFENSE.has(p) ? "offense" : SPECIAL.has(p) ? "special" : "defense");
export const SIDE_SEAT: Readonly<Record<Side, "OC" | "DC" | "STC">> = { offense: "OC", defense: "DC", special: "STC" };

/** A man holds one job in each unit: the offense, the defense, and each special-teams job by itself. */
export const unitOf = (p: Position): string => (SPECIAL.has(p) ? p : sideOf(p));

/**
 * How many men of a line are on the field in the usual eleven. It is the playbook's 11 personnel and
 * nickel (franchise does not import the playbook). Not `STARTERS`, which labels and weeks in the job go by.
 */
export const JOBS: Readonly<Record<Position, number>> = {
  QB: 1, RB: 1, FB: 0, WR: 3, TE: 1, LT: 1, LG: 1, C: 1, RG: 1, RT: 1,
  DE: 2, DT: 2, NT: 0, OLB: 1, MLB: 1, ILB: 0, CB: 3, FS: 1, SS: 1, K: 1, P: 1, LS: 1,
};

export type OrderList = TeamOrders["set"];

/** Plain code-point order, the same on every machine. */
export const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** Best first, ties to the lower id. */
export const byRead = (ids: readonly string[], read: (id: string) => number): string[] => [...ids].sort((a, b) => read(b) - read(a) || byId(a, b));

export const orderOf = (set: OrderList, position: Position): readonly string[] | undefined =>
  set.find((s) => s.position === position)?.men.map(String);

/** The orders with only the men `keep` takes; an order with nobody left goes. */
export const cleanOrders = (set: OrderList, keep: (id: string) => boolean): OrderList =>
  set.map((s) => ({ position: s.position, men: s.men.filter((id) => keep(String(id))) })).filter((s) => s.men.length > 0);

// ─── R1: who plays where ──────────────────────────────────────────────────────────────────────

/** For each position, the men who are away from it: those the orders gave a job elsewhere in its unit. */
export type Away = (position: Position) => ReadonlySet<string>;

const NOBODY: ReadonlySet<string> = new Set();
export const nobodyAway: Away = () => NOBODY;

/**
 * The jobs the orders hand out to fit men, by unit and man. A man asks first for the jobs away from
 * home, the position set last first, then for the one at home; a position takes those who ask by its
 * order, up to `JOBS`, and lets the last one go when a man ahead of him asks (deferred acceptance, so
 * who asks first does not matter).
 */
export function handOutJobs(set: OrderList, fit: (id: string) => boolean, home: (id: string) => Position | undefined): Map<string, Map<string, Position>> {
  const jobs = new Map<string, Map<string, Position>>();
  for (const unit of new Set(set.map((s) => unitOf(s.position)))) {
    const orders = [...set].reverse().filter((s) => unitOf(s.position) === unit && JOBS[s.position] > 0);
    const rank = new Map(orders.map((s) => [s.position, s.men.map(String)]));
    const wants = new Map<string, Position[]>();
    for (const { position, men } of orders) {
      for (const id of men.map(String).filter(fit)) wants.set(id, [...(wants.get(id) ?? []), position]);
    }
    // The job at home is asked for last (the others keep "set last first").
    for (const [id, list] of wants) wants.set(id, [...list.filter((p) => p !== home(id)), ...list.filter((p) => p === home(id))]);
    const holders = new Map<Position, string[]>();
    const asking = [...wants.keys()];
    for (let id = asking.pop(); id !== undefined; id = asking.pop()) {
      const position = wants.get(id)!.shift();
      if (position === undefined) continue;
      const order = rank.get(position)!;
      const held = [...(holders.get(position) ?? []), id].sort((a, b) => order.indexOf(a) - order.indexOf(b));
      if (held.length > JOBS[position]) asking.push(held.pop()!);
      holders.set(position, held);
    }
    jobs.set(unit, new Map([...holders].flatMap(([position, men]) => men.map((id) => [id, position] as const))));
  }
  return jobs;
}

export function awayBy(jobs: ReadonlyMap<string, ReadonlyMap<string, Position>>): Away {
  return (position) => new Set([...(jobs.get(unitOf(position)) ?? [])].filter(([, at]) => at !== position).map(([id]) => id));
}

// ─── R2: the line at a position ───────────────────────────────────────────────────────────────

/**
 * The men behind an order, at a position of yours: those who have a claim on a job here (on record as
 * starters, or waiting to come back) before the others, each lot best first. So a newcomer the order
 * does not name never passes a man who holds a job on a week's difference in the read.
 */
export const behindOrder = (ids: readonly string[], claim: ReadonlySet<string>, read: (id: string) => number): string[] =>
  [...byRead(ids.filter((id) => claim.has(id)), read), ...byRead(ids.filter((id) => !claim.has(id)), read)];

/** A position of yours: the order's fit men who are not away, then the others at home there. */
export function yourLine(input: {
  readonly order: readonly string[];
  /** The roster's men at home at this position. */
  readonly home: readonly string[];
  /** On the roster, fit and not away. */
  readonly ready: (id: string) => boolean;
  readonly claim: ReadonlySet<string>;
  readonly read: (id: string) => number;
}): string[] {
  const named = input.order.filter(input.ready);
  return [...named, ...behindOrder(input.home.filter((id) => input.ready(id) && !named.includes(id)), input.claim, input.read)];
}

/**
 * A position of the staff's, between two weeks: the starters keep their places, a man who is away (or
 * came by an order that is gone) leaves a hole, a man the orders had taken from here and have given
 * back takes his cover's place, and the holes are filled from the old list.
 */
export function staffLine(input: {
  readonly n: number;
  /** The list as the team knows it. */
  readonly was: readonly string[];
  /** The men at home here who are on the roster, fit and not away. */
  readonly home: readonly string[];
  /** The men who had been moved from here, with their covers. */
  readonly moved: readonly InjuredStarter[];
  readonly read: (id: string) => number;
}): string[] {
  const { n, was, home, read } = input;
  const here = new Set(home);
  const slots: (string | undefined)[] = Array.from({ length: n }, (_, i) => (here.has(was[i] ?? "") ? was[i] : undefined));
  const placed = new Set<string>();
  for (const entry of input.moved) {
    const back = String(entry.player);
    if (!here.has(back)) continue;
    if (slots.includes(back)) { placed.add(back); continue; }
    const free = (i: number) => i >= 0 && !placed.has(slots[i] ?? "");
    let i = slots.indexOf(String(entry.cover));
    if (!free(i)) i = slots.indexOf(undefined);
    for (let last = n - 1; !free(i) && last >= 0; last--) if (free(last)) i = last;
    if (i < 0) continue;
    slots[i] = back;
    placed.add(back);
  }
  const next = [...was.slice(n).filter((id) => here.has(id)), ...byRead(home, read)];
  for (let i = 0; i < n; i++) slots[i] ??= next.find((id) => !slots.includes(id));
  const starters = slots.filter((id): id is string => id !== undefined);
  return [...starters, ...byRead(home.filter((id) => !starters.includes(id)), read)];
}

// ─── R6: who is told what ─────────────────────────────────────────────────────────────────────

/**
 * A position's starters as they are on record (`memory.weeksInJob`), in the old chart's order; without
 * a record for the position, the old chart's first ones. By the record's keys, since a man on record
 * may be at home elsewhere.
 */
export function onRecord(weeksInJob: PlayerMemory["weeksInJob"], team: TeamId, position: Position, chart: readonly string[]): string[] {
  const prefix = `${String(team)}/${position}/`;
  const at = (id: string) => { const i = chart.indexOf(id); return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  const held = Object.keys(weeksInJob).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length)).sort((a, b) => at(a) - at(b) || byId(a, b));
  return (held.length > 0 ? held : [...chart]).slice(0, STARTERS[position]);
}

/** A battle's starter when it ends: of those who start, the last who was in it, else the last of them. */
export function battleWinner(starters: readonly string[], battle: PositionBattle): string | undefined {
  const inIt = new Set(battle.players.map(String));
  return [...starters].reverse().find((id) => inIt.has(id)) ?? starters[starters.length - 1];
}

/** One position to settle: its starters before and now, and what each man can see. */
export interface Spot {
  readonly team: TeamId;
  readonly position: Position;
  readonly was: readonly string[];
  readonly now: readonly string[];
  readonly at: CalendarStamp;
  /** The weekly step, where a man is only passed by one ahead of him who can play again. */
  readonly weekly: boolean;
  /** Camp, the preseason, or an open battle here. */
  readonly open: boolean;
  /** The injured (and moved) starters remembered here. */
  readonly remembered: readonly InjuredStarter[];
  readonly onRoster: (id: string) => boolean;
  readonly fit: (id: string) => boolean;
  readonly away: ReadonlySet<string>;
  readonly startsElsewhere: (id: string) => boolean;
  /** He had his job back from an injury in the week just played. */
  readonly justReturned: (id: string) => boolean;
  readonly formDropped: (id: string) => boolean;
  /** A labelled chart change, and its morale. */
  readonly change: (situation: DepthChartSituation, up: string | undefined, down: string | undefined) => void;
}

/**
 * Who is told what at one position. A man who only changes places among the starters is told nothing.
 * Returns the starters to remember here, and those who lost the place to nobody (their weeks stay).
 */
export function settle(spot: Spot): { remembered: InjuredStarter[]; held: string[] } {
  const { team, position, was, now, at, away, fit } = spot;
  const entryOf = new Map(spot.remembered.map((e) => [String(e.player), e]));
  const ins = now.filter((id) => !was.includes(id));
  const outs = was.filter((id) => !now.includes(id));

  // Who is in whose place: a returning man in his cover's, the others in the sequence of the lists.
  const pairs: [up: string | undefined, down: string | undefined][] = [];
  const restIn = [...ins];
  const restOut = [...outs];
  for (const up of ins) {
    const cover = String(entryOf.get(up)?.cover);
    const i = restOut.indexOf(cover);
    if (i < 0) continue;
    pairs.push([up, cover]);
    restOut.splice(i, 1);
    restIn.splice(restIn.indexOf(up), 1);
  }
  for (let i = 0; i < Math.max(restIn.length, restOut.length); i++) pairs.push([restIn[i], restOut[i]]);

  const remembered: InjuredStarter[] = [];
  const held: string[] = [];
  const remember = (player: string, cover: string, moved: boolean) => {
    remembered.push({ team, position, player: playerId(player), cover: playerId(cover), since: at, ...(moved ? { moved } : {}) });
  };
  for (const [up, down] of pairs) {
    const entry = up === undefined ? undefined : entryOf.get(up);
    const returns = entry !== undefined && entry.moved !== true;
    const gone = down === undefined || !spot.onRoster(down);
    const hurt = !gone && !fit(down);
    const moved = !gone && !hurt && away.has(down);
    if (hurt || moved) {
      if (up === undefined) { held.push(down); continue; }
      remember(down, up, moved);
      if (returns) spot.change("STARTER_RETURNS", up, undefined);
      else if (hurt) spot.change("INJURY_COVER", up, down);
    } else if (gone || spot.startsElsewhere(down)) {
      if (returns) spot.change("STARTER_RETURNS", up, undefined);
    } else {
      if (entry?.moved === true) continue;
      const situation: DepthChartSituation = up !== undefined && (returns || spot.weekly) ? "STARTER_RETURNS"
        : spot.open ? "OPEN_COMPETITION"
        : spot.justReturned(down) ? "KEPT_AFTER_INJURY"
        : spot.formDropped(down) ? "FORM"
        : "SUDDEN";
      spot.change(situation, up, down);
    }
  }

  // Those remembered before: back among the starters, still waiting, or told once that the job is gone.
  for (const entry of spot.remembered) {
    const player = String(entry.player);
    if (outs.includes(player) || now.includes(player) || !spot.onRoster(player)) continue;
    const { moved: _moved, ...injured } = entry;
    if (away.has(player)) remembered.push({ ...injured, moved: true });
    else if (!fit(player)) remembered.push(injured);
    else if (entry.moved !== true) {
      const cover = String(entry.cover);
      const starter = now.includes(cover) ? cover : now[now.length - 1];
      if (starter === undefined) remembered.push(entry);
      else spot.change("KEPT_AFTER_INJURY", starter, player);
    }
  }
  return { remembered, held };
}
