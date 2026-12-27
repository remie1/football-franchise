/**
 * Cap room in the season (ADR-085 step 15 part 3, `LeagueYearConfig.seasonRoom`; switched off by default).
 *
 * From the regular season on every deal counts, and a real team is under its cap on every day of it. It goes into
 * the season with a fund for the men it will have to add (the cap plan's cushion, `teamCapPlan`), and when that is
 * gone it makes room first: it turns salary its big deals have still to pay into bonus spread over their years. Ours
 * signed without reading the cap, and the year's turn forgave what a team was over. A team whose cap is all promised
 * already, to old bonuses above all, still has to field a side: the league asks for `LEAST_DRESSED` men in uniform.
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

/** The least pay a restructure is worth the trouble for, a whole season of it (CHOSEN). */
const RESTRUCTURE_LEAST = 1_000_000;
/** The share of it that will do for a team with nothing else left (CHOSEN). */
const LAST_RESORT = 0.1;
/** A drafted man's rookie deal cannot be reworked before his third season is over (REPORTED: the CBA's Article 7). */
const ROOKIE_DEAL_LOCKED = 3;

/**
 * How a team reworks deals from the day after cut-down day to the season's end, under the season's room: `WORTH_IT`, any
 * deal with pay enough still to come (`RESTRUCTURE_LEAST`, for the weeks left), however little the team is short of;
 * `LAST_RESORT`, a team that cannot otherwise fill its roster or get under its cap, for a tenth of that and over as many
 * years as the rules allow. Either way a deal that has void years already spreads the bonus over them, as real ones do,
 * a deal is reworked once, and a rookie deal waits for its fourth season.
 */
export type SeasonReach = "WORTH_IT" | "LAST_RESORT";

/**
 * Restructure a team's deals for `year` while `short()` (room still wanted, dollars) is above zero:
 * the biggest base salaries first, base above his minimum turned into bonus over the deal's own
 * years; then, still short and if `voidYears`, with void years added so the bonus spreads over the
 * real limit of five. `skip`: deals left alone (the man a camp extension is for). `left`: the share of
 * the year's pay still to come, which is all a team can turn into bonus once the season has started
 * (weekly pay, part 3). `reach`: the season's room (`SeasonReach`); absent, a restructure is made only when
 * the team is short of `RESTRUCTURE_LEAST` or more, and never of a deal whose void years are all it has left.
 */
export function restructureFor(
  team: TeamId, year: number, short: () => number, book: Book, byId: ReadonlyMap<string, PlayerState>, cap: (season: number) => number, voidYears: boolean,
  skip?: (c: PlayerContract) => boolean, left = 1, reach?: SeasonReach,
): void {
  let over = short();
  const live = () => book.contracts.map((c, i) => ({ c, i })).filter(({ c }) => c.team === team && liveIn(c, year) && !skip?.(c));
  const reworked = new Set<number>();
  for (const voids of !voidYears ? [false] : reach === "LAST_RESORT" ? [true] : [false, true]) {
    for (const { c, i } of live().sort((a, b) => yearBase(b.c, year) - yearBase(a.c, year))) {
      if (over <= 0) return;
      if (reach !== undefined && reworked.has(i)) continue;
      const p = byId.get(String(c.player));
      const own = c.years.filter((y) => y.season >= year && !y.voidYear).length;
      const spread = c.years.filter((y) => y.season >= year).length;
      const addVoidYears = voids ? Math.max(0, Math.min(MAX_VOID_YEARS, MAX_PRORATION_YEARS - spread)) : 0;
      const n = Math.min(MAX_PRORATION_YEARS, (voids || reach !== undefined ? spread : own) + addVoidYears);
      if (!p || own < 1 || n < 2 || (voids && addVoidYears === 0 && reach === undefined)) continue;
      if (reach !== undefined && c.kind === "ROOKIE" && seasonsIn(p, year) < ROOKIE_DEAL_LOCKED) continue;
      const floor = minimumSalary(year, seasonsIn(p, year), cap);
      const least = reach === undefined ? RESTRUCTURE_LEAST : RESTRUCTURE_LEAST * left * (reach === "LAST_RESORT" ? LAST_RESORT : 1);
      const wanted = Math.ceil(over * n / (n - 1) / 1000) * 1000;
      const amount = Math.min(Math.floor((yearBase(c, year) - floor) * left), reach === undefined ? wanted : Math.max(wanted, Math.ceil(least)));
      // After the last check nothing is left to turn.
      if (amount < Math.max(1, least)) continue;
      const r = restructure(c, year, amount, { floor, addVoidYears });
      book.contracts[i] = r.contract;
      book.events.push(...r.events);
      reworked.add(i);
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
   * next week. Nobody is cut for it. `must`: a team already over its cap, or with a place it cannot fill, then goes as far
   * as it can (`LAST_RESORT`): it adds void years to spread the bonus thinner, whatever its plan, as a team getting under
   * the cap does (`getUnderCap`), and reworks small deals too.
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
    const rework = (reach: SeasonReach, voidYears: boolean) => restructureFor(team, season, short, book, byId, cap, voidYears, (c) => addedInSeason(c, season), share, reach);
    rework("WORTH_IT", plan.voidYears);
    changed(team);
    if (must && left(team) < cost) {
      rework("LAST_RESORT", true);
      changed(team);
    }
    return left(team) >= cost;
  };
  return { left, fits, changed };
}
