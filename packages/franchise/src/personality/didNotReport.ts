/**
 * ADR-105 §4.1 (build step 2's second half; contracts B6): the men who did not report. A holdout who goes on into
 * the season (`stances.ts`) is on his team's reserve list (`Team.reserve`), with an entry of the kind
 * DID_NOT_REPORT in its log (`Team.reserveLog`): off the 53 and its depth charts, unpaid, his team free to sign a
 * man in his place. Injured reserve (`draft/reserve.ts`) reads only the entries without a kind, so its four games
 * and its returns never count him.
 *
 * He comes off it one of three ways: back to the 53 once his stance is over and he has practiced a week (a deal, or
 * he gave in: the players' week, `players/steps.ts`, or with injured reserve on its own week, `reserveWeek`); to
 * his new team's 53 the day he is traded (`trades/market.ts`); or back to the roster at the season's end
 * (`stances.ts`). Nothing lets a listed man go in the season (every cut then is off the 53 or the practice squad). The
 * moves send no events of their own: his stance's events tell them.
 */
import { compareStamps, type CalendarStamp, type PlayerId, type PlayerState, type Position, type ReserveEntry, type SeasonState, type Team } from "@ff/contracts";
import type { PersonalityMemory } from "./memory.js";
import { isSuspended } from "./offField.js";

type Lists = Pick<Team, "reserve" | "reserveLog">;
/** Why a man is on his team's reserve list without being hurt: he did not report, or he is suspended (ADR-105 §11). */
export type AwayKind = NonNullable<ReserveEntry["kind"]>;

const stands = (e: ReserveEntry, kind?: AwayKind): boolean => e.kind !== undefined && (kind === undefined || e.kind === kind) && e.returned === undefined;

/** The men on a team's reserve list who are not hurt, in the list's order (most teams, always: none); one kind's, or both. */
export function awayMen(team: Lists, kind?: AwayKind): PlayerId[] {
  const ids = new Set((team.reserveLog ?? []).filter((e) => stands(e, kind)).map((e) => String(e.player)));
  return ids.size === 0 ? [] : (team.reserve ?? []).filter((id) => ids.has(String(id)));
}

/** The men on a team's reserve list who did not report. */
export const didNotReport = (team: Lists): PlayerId[] => awayMen(team, "DID_NOT_REPORT");
/** The suspended men on a team's reserve list (ADR-105 §11). */
export const suspendedMen = (team: Lists): PlayerId[] => awayMen(team, "SUSPENDED");

/** Is he on this team's list as a man who did not report? */
export function hasNotReported(team: Lists, id: string): boolean {
  return didNotReport(team).some((x) => String(x) === id);
}

/** Put a man on his team's list for a reason other than an injury: off its 53 and every depth chart. */
export function placeAway(team: Team, player: PlayerId, at: CalendarStamp, kind: AwayKind): Team {
  const id = String(player);
  const depthChart: Team["depthChart"] = {};
  for (const [pos, list] of Object.entries(team.depthChart) as [Position, PlayerId[]][]) {
    const kept = list.filter((x) => String(x) !== id);
    if (kept.length > 0 || list.length === 0) depthChart[pos] = kept;
  }
  return {
    ...team, roster: team.roster.filter((x) => String(x) !== id), depthChart,
    reserve: [...(team.reserve ?? []), player], reserveLog: [...(team.reserveLog ?? []), { player, placed: at, kind }],
  };
}

/** Put a man who did not report on his team's list. */
export const placeDidNotReport = (team: Team, player: PlayerId, at: CalendarStamp): Team => placeAway(team, player, at, "DID_NOT_REPORT");

/** Take him off the list on `at`, his entry closed; where he goes is the caller's. */
export function leaveAway(team: Team, id: string, at: CalendarStamp, kind?: AwayKind): Team {
  return {
    ...team, reserve: (team.reserve ?? []).filter((x) => String(x) !== id),
    reserveLog: (team.reserveLog ?? []).map((e) => (stands(e, kind) && String(e.player) === id ? { ...e, returned: at } : e)),
  };
}
export const leaveDidNotReport = (team: Team, id: string, at: CalendarStamp): Team => leaveAway(team, id, at, "DID_NOT_REPORT");

/** Back from the list to his team's roster, at the foot of his position's chart, as a man back from injured reserve comes. */
export function returnAway(team: Team, p: PlayerState, at: CalendarStamp): Team {
  const off = leaveAway(team, String(p.bio.id), at);
  const pos = p.bio.position;
  return { ...off, roster: [...off.roster, p.bio.id], depthChart: { ...off.depthChart, [pos]: [...(off.depthChart[pos] ?? []), p.bio.id] } };
}
export const returnDidNotReport = returnAway;

/**
 * The men on a team's list who come back to the 53 at the week's end: a man whose holdout is over (he has reported and
 * practiced a week), and a suspended man whose games are served.
 */
export function reportedMen(team: Team, memory: PersonalityMemory | undefined, state?: SeasonState): PlayerId[] {
  const suspended = new Set(suspendedMen(team).map(String));
  return awayMen(team).filter((id) => {
    if (suspended.has(String(id))) return state !== undefined && !isSuspended(memory, String(id), team.id, state);
    const s = memory?.stances?.[String(id)];
    return s === undefined || s.team !== String(team.id) || s.stance !== "HOLDOUT";
  });
}

/**
 * The regular-season games each man missed this season on a list for not reporting or a suspension, by player id: his
 * listing team's games played after the day he went on it, through the day he came off (still on it: every one since).
 * His credited season is earned from the rest (`creditSeason`).
 */
export function gamesNotReported(teams: readonly Team[], state: SeasonState): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  for (const t of teams) {
    for (const e of t.reserveLog ?? []) {
      if (e.kind === undefined) continue;
      const missed = state.schedule.games.filter((g) => g.kind === "REGULAR" && (g.home === t.id || g.away === t.id)
        && compareStamps(g.at, e.placed) > 0 && (e.returned === undefined || compareStamps(g.at, e.returned) <= 0)
        && state.results.some((r) => r.gameId === g.gameId)).length;
      if (missed > 0) out.set(String(e.player), (out.get(String(e.player)) ?? 0) + missed);
    }
  }
  return out;
}
