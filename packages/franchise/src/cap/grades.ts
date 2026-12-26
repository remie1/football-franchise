/**
 * A team's scouts' error grading a man in the market (ADR-085 steps 11 and 14): the one draw each team
 * makes of each man each league year, so every read that means "as the team graded him" makes the same
 * draw. The league year's grade (`teamGrade` in `leagueYear.ts`) is the truth plus this error; the camp
 * read (`../draft/campRead.ts`) lays it on the view ahead. The draft board's own draw is `boardError`
 * (`../draft/board.ts`).
 *
 * The own read (cut-down day's dead money, 2026-12-24; `LeagueYearConfig.ownRead` and `CampRead.ownRead`,
 * off by default): a team has watched the men it had last season practice and play, so it reads them
 * without its scouts' error (`knownMen`). Everyone new to it, its draft picks, undrafted rookies, free
 * agents, claims, men it traded for this league year and men it last had before last season, it still
 * reads through its scouts.
 */
import { compareStamps, createRng, type CalendarStamp, type PlayerContract, type PlayerState, type TeamId } from "@ff/contracts";
import { gradeSd } from "../draft/board.js";
import { seasonsIn } from "../draft/cutdown.js";

/**
 * Scouting by tape (`LeagueYearConfig.veteranTape`): a team's error grading a man is divided by
 * sqrt(1 + seasons / TAPE_SEASONS), his seasons in the league (`seasonsIn`). CHOSEN: 4, so a man with
 * four seasons is graded with about 0.71 of a rookie's error and one with twelve with half. Sized on one
 * seed (2037-40) and over 20 seasons on the four tuning seeds (the cap doc, 2026-11-28).
 */
export const TAPE_SEASONS = 4;

function normal(u1: number, u2: number): number {
  return Math.sqrt(-2 * Math.log(1 - u1)) * Math.cos(2 * Math.PI * u2);
}

/**
 * `team`'s error grading `p` in `season`'s league year, in rating points: its evaluator's spread
 * (`gradeSd`, as the draft board's) times its one draw of him (`market/<season>/<team>/<id>` on `seed`).
 * With `tape`, the error shrinks with his seasons in the league (`TAPE_SEASONS`); the draw is the same.
 */
export function marketError(team: TeamId, p: PlayerState, skill: number, seed: string, season: number, tape = false): number {
  const rng = createRng(seed, `market/${season}/${String(team)}/${String(p.bio.id)}`);
  const error = gradeSd(skill) * normal(rng.next(), rng.next());
  return tape ? error / Math.sqrt(1 + seasonsIn(p, season) / TAPE_SEASONS) : error;
}

/** The league year whose spring falls in `season`'s offseason: the day's season in the offseason, the one before from camp on. */
export function springSeasonOf(day: Pick<CalendarStamp, "phase">, season: number): number {
  return day.phase.startsWith("OFF_") ? season : season - 1;
}

/**
 * The own read: the men each team had last season, by team, for the league year whose spring falls in
 * `springSeason`'s offseason. A man is known to a team that had him on its books at some time in
 * `springSeason`'s season, from its camp to its last game, and since before this league year's offseason
 * began: it has watched him practice and play. He is on a team's books from the day his deal with it was
 * signed, or, for a deal he brought in a trade (it keeps the day it was first signed), from the day of the
 * trade; a claimed man's deal is dated the day of the claim (`claimedDeal`); he leaves them the day the
 * deal ends (released, traded, run out). So a man who joined a team this offseason is new to it, and so
 * is one it last had before last season's camp. With `team`, only that team's men are gathered.
 */
export function knownMen(contracts: readonly PlayerContract[] | undefined, springSeason: number, team?: TeamId): Map<string, Set<string>> {
  const before = (at: CalendarStamp) => at.season < springSeason || (at.season === springSeason && !at.phase.startsWith("OFF_"));
  const joinedOn = joinedDay(contracts);
  const known = new Map<string, Set<string>>();
  for (const c of contracts ?? []) {
    if (team !== undefined && String(c.team) !== String(team)) continue;
    if (!before(joinedOn(c))) continue;
    // Gone before last season's camp: not one it watched last season.
    if (c.ended !== undefined && c.ended.at.season < springSeason) continue;
    const holder = String(c.team);
    let men = known.get(holder);
    if (!men) known.set(holder, (men = new Set()));
    men.add(String(c.player));
  }
  return known;
}

/**
 * The day each deal in the book put its man on its team: the day it was signed, or, for a deal he brought in a trade
 * (it keeps the day it was first signed), the day of the trade. A claimed man's deal is dated the day of the claim
 * (`claimedDeal`).
 */
export function joinedDay(contracts: readonly PlayerContract[] | undefined): (c: PlayerContract) => CalendarStamp {
  const deal = (c: PlayerContract) => `${String(c.player)}|${c.signedAt.season}|${c.signedAt.phase}|${c.signedAt.week}|${c.signedAt.day}`;
  // Each traded deal's copies, the days they left a team by trade.
  const tradedAway = new Map<string, CalendarStamp[]>();
  for (const c of contracts ?? []) {
    if (c.ended?.reason !== "TRADED") continue;
    const k = deal(c);
    const days = tradedAway.get(k);
    if (days) days.push(c.ended.at);
    else tradedAway.set(k, [c.ended.at]);
  }
  return (c) => {
    let joined = c.signedAt;
    const days = tradedAway.get(deal(c));
    if (days) {
      // A copy of the deal another team traded away before this copy ended: he joined this team at the last such trade.
      const end = c.ended?.at;
      for (const d of days) {
        if (end !== undefined && compareStamps(d, end) >= 0) continue;
        if (compareStamps(d, joined) > 0) joined = d;
      }
    }
    return joined;
  };
}
