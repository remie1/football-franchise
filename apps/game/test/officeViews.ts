/** Small hand-built host views for the office's tests: your team (the Cleveland Foundry) and a few others. */
import type { CalendarStamp, GameKind, HubView, ScheduleRow, ScheduleView, StandingsView, TeamId, TeamLabel } from "@ff/contracts";

export const team = (id: string, city: string, nick: string, mark?: string): TeamLabel => ({ team: id as TeamId, city, name: `${city} ${nick}`, ...(mark === undefined ? {} : { mark }) });
export const US = team("us", "Cleveland", "Foundry");
export const THEM = team("them", "Baltimore", "Phantoms");

export const at = (week: number, phase: CalendarStamp["phase"] = "REGULAR_SEASON", season = 2027, day = 7): CalendarStamp => ({ season, phase, week, day });

export function row(kind: GameKind, week: number, extra: { opponent?: TeamLabel; home?: boolean; score?: [number, number] } = {}): ScheduleRow {
  const playoff = kind !== "REGULAR" && kind !== "PRESEASON";
  const [mine, theirs] = extra.score ?? [0, 0];
  return {
    game: `${kind}-${week}` as ScheduleRow["game"], kind, at: at(week, playoff ? "PLAYOFFS" : "REGULAR_SEASON"),
    opponent: extra.opponent ?? THEM, home: extra.home ?? true,
    ...(extra.score === undefined ? {} : { result: { for: mine, against: theirs, outcome: mine > theirs ? "WIN" : mine < theirs ? "LOSS" : "TIE" } }),
  };
}

export function hub(calendar: CalendarStamp, extra: Partial<HubView> = {}): HubView {
  return {
    calendar, you: { coachName: "Pat", team: US, seats: ["COACH", "GM"], mode: "HEAD_COACH" },
    record: { wins: 0, losses: 0, ties: 0 }, duties: [], seasonOver: false, ...extra,
  };
}

/** One division: the two of them, in this order. */
export function standings(records: { us: [number, number]; usRank: number; them: [number, number]; themRank: number }): StandingsView {
  const line = (t: TeamLabel, [wins, losses]: [number, number], rank: number, pointsFor: number) => ({
    team: t, overall: { wins, losses, ties: 0 }, division: { wins: 0, losses: 0, ties: 0 }, pointsFor, pointsAgainst: pointsFor - 3, rank,
  });
  return { divisions: [{ name: "American North", rows: [line(US, records.us, records.usRank, 41), line(THEM, records.them, records.themRank, 57)] }] };
}

export const schedule = (games: ScheduleRow[], byeWeek?: number): ScheduleView => ({ team: US, games, ...(byeWeek === undefined ? {} : { byeWeek }) });
