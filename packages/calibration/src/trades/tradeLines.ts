/**
 * ADR-095 step 7, the many-season trade check: what one season of the career check's walk did in
 * trades, read off what the walk hands its watchers (`runCareerSeed`'s `watch`: the season's events
 * with their days, the people it ended with, and the people it started from).
 *
 * A season's walk runs from its camp through the next league year's summer, so it holds one of each
 * of the real trade windows the counts use: camp to cut-down, the season to the deadline, the new
 * league year, draft week (with the draft itself) and May to July. One line a season:
 *  - every trade made (`TRADE_EXECUTED`): its day and window, its teams, the men in it (each with his
 *    position, age, the share of the cap his deal paid a year, the seasons left on it and his overall
 *    at his position) and the picks in it (with their number in the draft once it is known);
 *  - the calls, the talks that ended with no trade by their reason (X6), the deals voided after the
 *    physical;
 *  - the draft made this season: each pick's number, round, whose it was, who made it and the position
 *    of the man taken (the quarterback count joins traded first-round picks to these);
 *  - each team's season: its record and points, a playoff place, its GM's front-office style, its cap
 *    used and dead money for the coming league year, and its roster at the summer's end.
 *
 * It reads events and the people only, through contracts' types and the two franchise names the check
 * may use (ADR-078 R1): the event stream is the source of every trade fact (Iron Rule 3). It watches:
 * nothing it does changes the walk.
 */
import { positionOverall, type CalendarStamp, type FranchiseEvent, type FranchiseEventEnvelope, type PlayerContract, type StaffState, type TeamId } from "@ff/contracts";
import { teamCapTotal } from "@ff/franchise";
import type { CapCheckRun } from "../season/capCheck.js";
import type { SeasonPeople } from "../season/realSeason.js";

/** This line's own version: a change to what a line holds starts a fresh folder (the build's fingerprint covers this file too). */
export const TRADE_LINE_VERSION = 2;

/**
 * The real windows of the counts (ADR-095's provenance), on our calendar: the new league year to 19
 * April (the free-agency phase and the draft phase's first week), draft week (its second and third
 * weeks; the draft's own days are `draftDay`), May to July (the rest of the spring and the summer),
 * camp to cut-down, and the season to the deadline. The playoffs and the season's end are shut.
 */
export type TradeWindow = "leagueYear" | "draftWeek" | "draftDay" | "summer" | "camp" | "season";

export const TRADE_WINDOWS: readonly TradeWindow[] = ["leagueYear", "draftWeek", "draftDay", "summer", "camp", "season"];

const dayKey = (at: CalendarStamp): string => `${at.season}/${at.phase}/${at.week}/${at.day}`;

/** The real window a day falls in, the draft's own days apart; undefined when the window is shut. */
export function windowOf(at: CalendarStamp, draftDays: ReadonlySet<string> = new Set()): TradeWindow | undefined {
  if (draftDays.has(dayKey(at))) return "draftDay";
  switch (at.phase) {
    case "OFF_RESET_FA": return "leagueYear";
    case "OFF_DRAFT": return at.week === 1 ? "leagueYear" : at.week <= 3 ? "draftWeek" : "summer";
    case "OFF_ROOKIES_OTAS": case "OFF_SUMMER": return "summer";
    case "TRAINING_CAMP": case "PRESEASON": return "camp";
    case "REGULAR_SEASON": return "season";
    default: return undefined;
  }
}

/** The league year a day's money falls in (the cap's own rule): the spring and summer are the next season's. */
export function leagueYearOf(at: CalendarStamp): number {
  return at.phase === "OFF_EVAL" || at.phase === "OFF_RESET_FA" || at.phase === "OFF_DRAFT" || at.phase === "OFF_ROOKIES_OTAS" || at.phase === "OFF_SUMMER"
    ? at.season + 1 : at.season;
}

export interface TradedMan {
  readonly player: string;
  readonly from: string;
  readonly to: string;
  readonly position: string;
  readonly age: number;
  /** His deal a year (its cap numbers over its played years) as a share of the cap of the trade's league year; 0 when no deal is found. */
  readonly apyShare: number;
  /** The seasons left on his deal from the trade's league year on. */
  readonly yearsLeft: number;
  /** His overall at his own position as the season ended. */
  readonly overall: number;
}

export interface TradedPick {
  readonly draft: number;
  readonly round: number;
  readonly originalTeam: string;
  readonly kind: string;
  readonly from: string;
  readonly to: string;
  /** Its number in the draft, when that draft was made in this season (or its order was set). */
  readonly overall?: number;
}

export interface TradeDealLine {
  readonly at: CalendarStamp;
  readonly window: TradeWindow | "shut";
  readonly teams: string[];
  readonly men: TradedMan[];
  readonly picks: TradedPick[];
}

export interface DraftPickLine {
  readonly overall: number;
  readonly round: number;
  readonly originalTeam: string;
  readonly team: string;
  readonly position: string;
}

export interface TeamSeasonLine {
  readonly team: string;
  readonly wins: number;
  readonly losses: number;
  readonly ties: number;
  readonly pointsFor: number;
  readonly pointsAgainst: number;
  readonly playoffs: boolean;
  /** The season's GM of record (`gmOfRecord`), and his front-office style (held as an open key once the market saw him). */
  readonly gm?: string;
  readonly style?: number;
  /** For the coming league year, at the summer's end: the cap used (top 51 and dead money) and the dead money, as shares of its cap. */
  readonly capUsed: number;
  readonly dead: number;
  /** Men on its roster at the summer's end. */
  readonly roster: number;
}

export interface TradeSeasonLine {
  readonly version: typeof TRADE_LINE_VERSION;
  readonly season: number;
  readonly calls: number;
  /** Talks that ended with no trade, by reason (X6). */
  readonly ended: Record<string, number>;
  readonly voided: number;
  readonly deals: TradeDealLine[];
  /** The draft made this season, when one was. */
  readonly draft?: { readonly draft: number; readonly picks: DraftPickLine[] };
  readonly teams: TeamSeasonLine[];
  /**
   * The regular season's games, [week, home, away, home points, away points] (from the run's state):
   * how a team's points margin and record so far foretell the rest of its season (the analytic GM's
   * honest read, §3.3).
   */
  readonly games?: [number, string, string, number, number][];
}

const pickKey = (p: { draft: number; round: number; originalTeam: TeamId | string; kind?: string }) =>
  `${p.draft}/${p.round}/${String(p.originalTeam)}/${p.kind ?? "REGULAR"}`;

/** A deal a year as the cap counts it: its cap numbers over the seasons it is played (its void years carry only bonus). */
function apyOf(c: PlayerContract): number {
  const played = c.years.filter((y) => !y.voidYear).length;
  return played === 0 ? 0 : c.years.reduce((s, y) => s + y.capHit, 0) / played;
}

const sameDay = (a: CalendarStamp, b: CalendarStamp) => dayKey(a) === dayKey(b);

/** A team's GM as the market finds him: seated with the team, not retired. */
function gmOfTeam(team: string, staff: readonly StaffState[] | undefined): StaffState | undefined {
  return staff?.find((s) => s.role === "GM" && String(s.teamId) === team && s.retiredAfter === undefined);
}

/**
 * A team's GM of record for a season: the GM whose job with the team lists that season's record, the
 * one with the most of its games when a change during the season gives two (ADR-094's midseason
 * firings); else the GM seated as the season started, or as it ended. The walk's first GMs are seated
 * on its first day, so the people its first season started with have none.
 */
export function gmOfRecord(team: string, season: number, staff: readonly StaffState[] | undefined, before: readonly StaffState[] | undefined): StaffState | undefined {
  let best: StaffState | undefined;
  let most = -1;
  for (const s of staff ?? []) {
    for (const job of s.career) {
      if (job.role !== "GM" || String(job.team) !== team) continue;
      const row = job.seasons.find((x) => x.season === season);
      if (!row) continue;
      const games = row.record.wins + row.record.losses + row.record.ties;
      if (games > most) { best = s; most = games; }
    }
  }
  return best ?? gmOfTeam(team, before) ?? gmOfTeam(team, staff);
}

/**
 * One season's line. `capOf` is the walk's cap by season (`capForecast(seed)`); `before` is the people
 * the season started with (its GMs, the men's ages through the season).
 */
export function tradeSeasonLine(
  season: number, envelopes: readonly FranchiseEventEnvelope[], people: SeasonPeople, before: SeasonPeople, capOf: (season: number) => number,
): TradeSeasonLine {
  const of = <T extends FranchiseEvent["type"]>(type: T) =>
    envelopes.filter((e) => e.event.type === type) as (FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: T }> })[];
  const made = of("DRAFT_PICK_MADE");
  const draftDays = new Set(made.map((e) => dayKey(e.at)));
  const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const startAge = new Map(before.players.map((p) => [String(p.bio.id), p.bio.age]));
  // Every made pick still listed (the made draft's picks stay, numbered, until the next order is set).
  const numbered = new Map((people.picks ?? []).filter((p) => p.overall !== undefined).map((p) => [pickKey(p), p.overall!]));
  const contracts = people.contracts ?? [];

  const deals: TradeDealLine[] = of("TRADE_EXECUTED").map(({ at, event }) => {
    const pieces = event.payload.pieces ?? [];
    const year = leagueYearOf(at);
    const men: TradedMan[] = pieces.flatMap((p) => {
      if (p.kind !== "PLAYER") return [];
      const id = String(p.player);
      const man = players.get(id);
      const sent = contracts.find((c) => String(c.player) === id && c.team === p.from && c.ended?.reason === "TRADED" && sameDay(c.ended.at, at));
      const cap = capOf(year);
      const spring = at.phase === "OFF_RESET_FA" || at.phase === "OFF_DRAFT" || at.phase === "OFF_ROOKIES_OTAS" || at.phase === "OFF_SUMMER";
      const age = (spring ? man?.bio.age : startAge.get(id) ?? man?.bio.age) ?? 0;
      return [{
        player: id, from: String(p.from), to: String(p.to), position: man?.bio.position ?? "?", age,
        apyShare: sent && cap > 0 ? apyOf(sent) / cap : 0,
        yearsLeft: sent ? sent.years.filter((y) => !y.voidYear && y.season >= year).length : 0,
        overall: man ? Math.round(10 * positionOverall(man.bio.position, man.attributes.values)) / 10 : 0,
      }];
    });
    const picks: TradedPick[] = pieces.flatMap((p) => {
      if (p.kind !== "PICK") return [];
      const n = numbered.get(pickKey({ draft: p.draft, round: p.round, originalTeam: p.originalTeam, kind: p.pickKind }));
      return [{
        draft: p.draft, round: p.round, originalTeam: String(p.originalTeam), kind: p.pickKind, from: String(p.from), to: String(p.to),
        ...(n !== undefined ? { overall: n } : {}),
      }];
    });
    return { at, window: windowOf(at, draftDays) ?? "shut", teams: event.payload.teams.map(String), men, picks };
  });

  const ended: Record<string, number> = {};
  for (const { event } of of("TRADE_TALKS_ENDED")) ended[event.payload.reason] = (ended[event.payload.reason] ?? 0) + 1;

  let draft: TradeSeasonLine["draft"];
  if (made.length > 0) {
    const draftYear = leagueYearOf(made[0]!.at);
    const byNumber = new Map((people.picks ?? []).filter((p) => p.draft === draftYear && p.overall !== undefined).map((p) => [p.overall!, p]));
    draft = {
      draft: draftYear,
      picks: made.map(({ event }) => {
        const n = event.payload.overall ?? event.payload.pick;
        return {
          overall: n, round: event.payload.round, originalTeam: String(byNumber.get(n)?.originalTeam ?? event.payload.team), team: String(event.payload.team),
          position: players.get(String(event.payload.player))?.bio.position ?? "?",
        };
      }),
    };
  }

  const playoffTeams = new Set(of("PLAYOFF_FIELD_SET").flatMap(({ event }) => event.payload.seeds.flatMap((s) => s.teams.map(String))));
  // The records come from the season's standings (`tradeLineFromRun`); this line holds zeros until then.
  const next = season + 1;
  const teams: TeamSeasonLine[] = people.teams.map((t) => {
    const id = String(t.id);
    const gm = gmOfRecord(id, season, people.staff, before.staff);
    // His style as he holds it by the season's end (held the first day the market saw him).
    const held = gm ? (people.staff ?? []).find((s) => s.id === gm.id) ?? gm : undefined;
    const style = held?.attributes["frontOfficeStyle"];
    const total = teamCapTotal(t.id, next, contracts, people.deadMoney ?? [], { top51: true });
    const cap = capOf(next);
    return {
      team: id, wins: 0, losses: 0, ties: 0, pointsFor: 0, pointsAgainst: 0, playoffs: playoffTeams.has(id),
      ...(gm ? { gm: String(gm.id) } : {}), ...(style !== undefined ? { style } : {}),
      capUsed: cap > 0 ? total.total / cap : 0, dead: cap > 0 ? total.dead / cap : 0, roster: t.roster.length,
    };
  });
  return {
    version: TRADE_LINE_VERSION, season, calls: of("TRADE_CALL").length, ended, voided: of("TRADE_VOIDED").length, deals,
    ...(draft ? { draft } : {}), teams,
  };
}

/** The line, from what the career check's walk hands a watcher (`CareerSeedOptions.watch`), with its standings. */
export function tradeLineFromRun(season: number, people: SeasonPeople, more: CapCheckRun, capOf: (season: number) => number): TradeSeasonLine {
  const line = tradeSeasonLine(season, more.run.events, people, more.before, capOf);
  const state = more.run.state;
  const rows = new Map(state.standings.map((r) => [String(r.team), r]));
  const weekOf = new Map(state.schedule.games.filter((g) => g.kind === "REGULAR").map((g) => [String(g.gameId), g.at.week]));
  const games = state.results.flatMap((r): [number, string, string, number, number][] => {
    const week = weekOf.get(String(r.gameId));
    return week === undefined ? [] : [[week, String(r.home), String(r.away), r.homeScore, r.awayScore]];
  });
  return {
    ...line, games,
    teams: line.teams.map((t) => {
      const r = rows.get(t.team);
      return r ? { ...t, wins: r.overall.wins, losses: r.overall.losses, ties: r.overall.ties, pointsFor: r.pointsFor, pointsAgainst: r.pointsAgainst } : t;
    }),
  };
}
