/**
 * Cap room in the season (ADR-085 step 15 part 3, `LeagueYearConfig.seasonRoom`; switched off by default).
 *
 * From the regular season on every deal counts, and a real team is under its cap on every day of it. It goes into
 * the season with a fund for the men it will have to add (the cap plan's cushion, `teamCapPlan`), and when that is
 * gone it makes room first: it turns salary its big deals have still to pay into bonus spread over their years. Ours
 * signed without reading the cap, and the year's turn forgave what a team was over.
 *
 * Here: a team's cap for a league year (`adjustedCap`), its restructures (`restructureFor`, shared with the league
 * year's), and each team's room as the season's moves are made (`seasonRooms`), which `draft/reserve.ts` asks.
 */
import type { CalendarStamp, DeadMoneyCharge, FranchiseEvent, PlayerContract, PlayerState, TeamId } from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { seasonsIn } from "../draft/cutdown.js";
import { teamCapPlan } from "./leaning.js";
import { addedInSeason, liveIn, payLeft, restructure, teamCapTotal } from "./money.js";
import { MAX_PRORATION_YEARS, MAX_VOID_YEARS } from "./rules.js";
import { minimumSalary } from "./signings.js";

/** The league's money as a step works on it: its own copies, and the events its moves send. */
export interface Book {
  contracts: PlayerContract[];
  dead: DeadMoneyCharge[];
  events: FranchiseEvent[];
}

/** A team's cap for a league year: the league's cap plus the room it carried over (ADR-085, the real carryover rule). */
export function adjustedCap(team: TeamId, season: number, people: Pick<LeaguePeople, "capCarryover">, cap: (season: number) => number): number {
  return cap(season) + (people.capCarryover?.find((c) => c.team === team && c.season === season)?.amount ?? 0);
}

const yearBase = (c: PlayerContract, season: number): number => c.years.find((y) => y.season === season)?.baseSalary ?? 0;

/**
 * Restructure a team's deals for `year` while `short()` (room still wanted, dollars) is above zero:
 * the biggest base salaries first, base above his minimum turned into bonus over the deal's own
 * years; then, still short and if `voidYears`, with void years added so the bonus spreads over the
 * real limit of five. `skip`: deals left alone (the man a camp extension is for). `left`: the share of
 * the year's pay still to come, which is all a team can turn into bonus once the season has started
 * (weekly pay, part 3).
 */
export function restructureFor(
  team: TeamId, year: number, short: () => number, book: Book, byId: ReadonlyMap<string, PlayerState>, cap: (season: number) => number, voidYears: boolean,
  skip?: (c: PlayerContract) => boolean, left = 1,
): void {
  let over = short();
  const live = () => book.contracts.map((c, i) => ({ c, i })).filter(({ c }) => c.team === team && liveIn(c, year) && !skip?.(c));
  for (const voids of voidYears ? [false, true] : [false]) {
    for (const { c, i } of live().sort((a, b) => yearBase(b.c, year) - yearBase(a.c, year))) {
      if (over <= 0) return;
      const p = byId.get(String(c.player));
      const own = c.years.filter((y) => y.season >= year && !y.voidYear).length;
      const spread = c.years.filter((y) => y.season >= year).length;
      const addVoidYears = voids ? Math.max(0, Math.min(MAX_VOID_YEARS, MAX_PRORATION_YEARS - spread)) : 0;
      const n = Math.min(MAX_PRORATION_YEARS, (voids ? spread : own) + addVoidYears);
      if (!p || own < 1 || n < 2 || (voids && addVoidYears === 0)) continue;
      const floor = minimumSalary(year, seasonsIn(p, year), cap);
      const amount = Math.min(Math.floor((yearBase(c, year) - floor) * left), Math.ceil(over * n / (n - 1) / 1000) * 1000);
      if (amount < 1_000_000) continue;
      const r = restructure(c, year, amount, { floor, addVoidYears });
      book.contracts[i] = r.contract;
      book.events.push(...r.events);
      over = short();
    }
  }
}

/** Each team's cap room on one day of the season, read as its moves are made. */
export interface SeasonRooms {
  /** What the team has left under its cap, every deal and charge on the book counted. */
  left(team: TeamId): number;
  /**
   * Does `cost` more this season fit under its cap? When it does not, the team first makes room: it restructures its
   * biggest deals toward the cost and what is left of its fund for the weeks to come, so it need not do it again
   * next week. Nobody is cut for it. `must`: a team already over its cap adds void years to spread the bonus thinner,
   * whatever its plan, as a team getting under the cap does (`getUnderCap`).
   */
  fits(team: TeamId, cost: number, must?: boolean): boolean;
  /** The team's deals or charges have changed: its room is read again. */
  changed(team: TeamId): void;
}

export function seasonRooms(input: {
  readonly at: CalendarStamp; readonly season: number; readonly weeks: number; readonly cap: (season: number) => number;
  /** The day's book, which the moves write to as they are made. */
  readonly book: Book;
  readonly people: Pick<LeaguePeople, "capCarryover" | "staff">;
  readonly byId: ReadonlyMap<string, PlayerState>;
}): SeasonRooms {
  const { at, season, weeks, cap, book, people, byId } = input;
  const known = new Map<string, number>();
  const left = (team: TeamId): number => {
    const key = String(team);
    let room = known.get(key);
    if (room === undefined) {
      room = adjustedCap(team, season, people, cap) - teamCapTotal(team, season, book.contracts, book.dead).total;
      known.set(key, room);
    }
    return room;
  };
  const changed = (team: TeamId): void => { known.delete(String(team)); };
  const share = payLeft(at, weeks);
  const fits = (team: TeamId, cost: number, must = false): boolean => {
    if (left(team) >= cost) return true;
    const plan = teamCapPlan(team, people.staff, cap(season));
    const short = () => { changed(team); return cost + plan.cushion * share - left(team); };
    // A man added this season keeps the pay he signed for.
    restructureFor(team, season, short, book, byId, cap, must || plan.voidYears, (c) => addedInSeason(c, season), share);
    changed(team);
    return left(team) >= cost;
  };
  return { left, fits, changed };
}
