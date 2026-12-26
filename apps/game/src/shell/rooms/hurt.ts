/** How an injury is told in the men's rooms. Wording only, but for how long a man is out in all, which adds two counts the host sent. */
import type { CalendarStamp, HubView, InjuryNote, SeasonWeek } from "@ff/contracts";
import { backShort, capital, weekPhrase, weeksWord } from "./words.js";

/** Whose man he is: yours ("if you get there") or another team's. */
export type Side = "you" | "they";

const REGULAR_WEEKS = 18;
/** The playoffs' weeks. The fourth has no game. */
const ROUNDS: Readonly<Record<number, { game: string; week: string; name: string }>> = {
  1: { game: "the wild card game", week: "wild card week", name: "Wild card round" },
  2: { game: "the divisional game", week: "divisional week", name: "Divisional round" },
  3: { game: "the conference final", week: "conference final week", name: "Conference final" },
  4: { game: "the off week", week: "the off week", name: "Week before the championship" },
  5: { game: "the championship", week: "championship week", name: "Championship" },
};

const sameWeek = (a: CalendarStamp, b: CalendarStamp): boolean => a.season === b.season && a.phase === b.phase && a.week === b.week;
const beforeTheSeason = ({ phase }: CalendarStamp): boolean => phase === "TRAINING_CAMP" || phase === "PRESEASON";

/** The week played last, when the calendar already stands at the start of the next one. */
function playedBefore({ season, phase, week, day }: CalendarStamp): CalendarStamp | undefined {
  if (day >= 7) return undefined;
  if (week > 1 && (phase === "REGULAR_SEASON" || phase === "PLAYOFFS")) return { season, phase, week: week - 1, day: 7 };
  return phase === "PLAYOFFS" ? { season, phase: "REGULAR_SEASON", week: REGULAR_WEEKS, day: 7 } : undefined;
}

/** Whether something happened in the week just played, or since. */
export function thisWeek(at: CalendarStamp, now: CalendarStamp): boolean {
  const before = playedBefore(now);
  return sameWeek(at, now) || (before !== undefined && sameWeek(at, before));
}

/** A week of the season, as the heading of a line: "Week 10", "Training camp, week 2", "Wild card round". */
export function stampName({ phase, week }: CalendarStamp): string {
  if (phase === "TRAINING_CAMP") return `Training camp, week ${week}`;
  if (phase === "PRESEASON") return `Preseason, week ${week}`;
  if (phase === "PLAYOFFS") return ROUNDS[week]?.name ?? "Playoffs";
  return `Week ${week}`;
}

/** "in Sunday's game", "in practice, week 8", "in training camp". */
function when({ since, where }: InjuryNote, now: CalendarStamp): string {
  if (since.phase === "TRAINING_CAMP") return "in training camp";
  const fresh = thisWeek(since, now);
  if (where === "GAME") {
    if (fresh) return "in Sunday's game";
    if (since.phase === "PRESEASON") return "in a preseason game";
    return since.phase === "PLAYOFFS" ? `in ${ROUNDS[since.week]?.game ?? "the playoffs"}` : `in the week ${since.week} game`;
  }
  if (since.phase === "PRESEASON") return "in the preseason";
  if (fresh) return "in practice";
  return since.phase === "PLAYOFFS" ? `in practice, ${ROUNDS[since.week]?.week ?? "in the playoffs"}` : `in practice, week ${since.week}`;
}

/** The injury at the head of a sentence. "Back." alone would read as news that he is. */
export const injuryName = (what: string): string => (what === "back" ? "Back injury" : capital(what));

/** What it was, away from the team: it has no game and no practice to name. */
export const awayWords = (what: string): string => (what === "illness" ? "Illness." : `${capital(what)}, away from the team.`);

/** "Hamstring, in Sunday's game." */
export const cause = (injury: InjuryNote, now: CalendarStamp): string =>
  (injury.where === "AWAY" ? awayWords(injury.what) : `${injuryName(injury.what)}, ${when(injury, now)}.`);

/** "since the week 10 game", "since training camp". */
export function sinceWords({ since, where }: InjuryNote, now: CalendarStamp): string {
  if (since.phase === "TRAINING_CAMP") return "since training camp";
  const fresh = thisWeek(since, now);
  if (where === "GAME") {
    if (fresh) return "since Sunday's game";
    if (since.phase === "PRESEASON") return "since a preseason game";
    return since.phase === "PLAYOFFS" ? `since ${ROUNDS[since.week]?.game ?? "the playoffs"}` : `since the week ${since.week} game`;
  }
  if (since.phase === "PRESEASON") return "since the preseason";
  if (where === "AWAY") return since.phase === "PLAYOFFS" ? `since ${ROUNDS[since.week]?.week ?? "the playoffs"}` : `since week ${since.week}`;
  if (fresh) return "since practice this week";
  return since.phase === "PLAYOFFS" ? `since practice in ${ROUNDS[since.week]?.week ?? "the playoffs"}` : `since practice in week ${since.week}`;
}

/** Whether your own team has no game left to play. */
export const seasonDone = (hub: HubView): boolean => hub.seasonOver || hub.playoffs === "OUT";

/** He has no game left to come back for: the host gives no week, or only a playoff round your team will not play. */
export function lostSeason({ plays, back }: InjuryNote, hub: HubView, side: Side): boolean {
  if (plays) return false;
  return back === undefined || (side === "you" && back.kind !== "REGULAR" && seasonDone(hub));
}

/** "week 16", "the divisional round, if you get there". */
export function backWords(back: SeasonWeek, side: Side): string {
  if (back.kind === "REGULAR") return weekPhrase(back);
  // One team plays in one of the conference finals.
  const round = back.kind === "CONFERENCE_FINAL" ? "the conference final" : weekPhrase(back);
  return `${round}, if ${side === "you" ? "you" : "they"} get there`;
}

/** What comes of it, for a man who has just gone down or whose page is open: "Out five weeks, due back for week 16." */
export function outcome(injury: InjuryNote, hub: HubView, side: Side): string {
  if (injury.plays) return "He plays through it.";
  if (lostSeason(injury, hub, side) || injury.back === undefined) return "Out for the season.";
  const due = `due back for ${backWords(injury.back, side)}.`;
  return thisWeek(injury.since, hub.calendar) ? `Out ${weeksWord(injury.weeks)}, ${due}` : capital(due);
}

/** On a board or in a table: "plays", "wk 16", "playoffs", "season". */
export const shortBack = (injury: InjuryNote, hub: HubView, side: Side): string =>
  (lostSeason(injury, hub, side) ? "season" : backShort(injury));

/** A week's place in the season's count; the playoffs go on where the regular season stopped. */
const count = ({ phase }: CalendarStamp, week: number): number => (phase === "PLAYOFFS" ? REGULAR_WEEKS + week : week);

/**
 * How many weeks he is out in all: those since it happened and those to come. What happened in camp or in the preseason
 * has no count, and is always long.
 */
export function weeksOut({ since, weeks }: Pick<InjuryNote, "since" | "weeks">, now: CalendarStamp): number {
  if (since.season !== now.season || beforeTheSeason(since)) return Infinity;
  const played = count(now, now.week) - (now.day < 7 ? 1 : 0);
  return Math.max(0, played - count(since, since.week)) + weeks;
}
