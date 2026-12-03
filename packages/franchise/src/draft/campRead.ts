/**
 * ADR-085 step 14: the camp read (the owner's yes of 2026-12-03 on the aging work's card, "Let teams
 * judge men at camp through their scouts' grades, not true ratings?": "Yes, build on it"). Built
 * switched off (`DraftStepsConfig.campRead`; default absent).
 *
 * Without it a team judges its men on cut-down day, and in the season's moves, by each man's true
 * rating today plus its GM's read of how he will change (the view ahead, ADR-085 step 13), while its
 * draft board and its spring's grades see him through its scouts' error (`buildBoard`, `teamGrade`).
 * So a team that drafted or kept a man on a high grade cut him at camp the moment the truth showed.
 * With the camp read a team sees a man at camp and through the season as its scouts last graded him:
 * - a man it could have drafted this spring (drafted in this season's draft): its draft board's error
 *   about him, the same draw (`boardError`: `board/<season>/<team>/<id>` on the spring's seed, its
 *   draft evaluator's spread);
 * - everyone else, undrafted rookies too: its spring's error about him, the same draw its re-signing day
 *   and its cap moves make (`marketError`: `market/<season - 1>/<team>/<id>` on the spring's seed, its
 *   GM's spread, shrunk by his tape when the spring's grades were).
 * No new numbers: every size is the board's and the market's own. The draws are made in the season
 * before's run, so the caller hands in that run's seed (`CampRead.springSeed`); franchise never builds
 * one seed from another.
 */
import type { PlayerState, TeamId } from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { gmEvaluation, type AheadView } from "../cap/ahead.js";
import { marketError } from "../cap/grades.js";
import { boardError, type Rate } from "./board.js";

export interface CampRead {
  /**
   * The seed of the run that held this league year's spring: its re-signing day, its cap moves and its
   * draft (the season before's; the cap check's `${walk}/${season - 1}`).
   */
  readonly springSeed: string;
  /** The spring's grades shrank a man's error by his tape (`LeagueYearConfig.veteranTape`), so the read does. */
  readonly tape?: boolean;
}

/**
 * `team`'s view of a man in `season`, from its camp on: `base` (its view ahead) plus its scouts' error
 * as they last graded him. `boardSkill` is its draft evaluator's skill (the draft's `scouting`); the
 * spring's grades are its GM's (`gmEvaluation`). Each man's error is drawn once for the view.
 */
export function campRate(team: TeamId, base: Rate, people: Pick<LeaguePeople, "staff">, season: number, read: CampRead, boardSkill: number): Rate {
  const marketSkill = gmEvaluation(team, people);
  const errors = new Map<string, number>();
  const errorOf = (p: PlayerState): number => {
    const id = String(p.bio.id);
    let e = errors.get(id);
    if (e === undefined) {
      const d = p.bio.draft;
      e = typeof d === "object" && d.year === season
        ? boardError(team, p.bio.id, boardSkill, read.springSeed, season)
        : marketError(team, p, marketSkill, read.springSeed, season - 1, read.tape === true);
      errors.set(id, e);
    }
    return e;
  };
  return (p) => base(p) + errorOf(p);
}

/**
 * Each team's view for a day of cut-down or the season's moves: through the camp read when `read` is
 * set, made once a team for the day; absent, the view ahead as it was. `scouting` is the draft's
 * evaluator skill.
 */
export function campViews(
  read: CampRead | undefined, ahead: AheadView, people: LeaguePeople, season: number, scouting: (team: TeamId, people: LeaguePeople) => number,
): (team: TeamId) => Rate {
  if (!read) return (t) => ahead.forTeam(t);
  const made = new Map<string, Rate>();
  return (t) => {
    let r = made.get(String(t));
    if (r === undefined) {
      r = campRate(t, ahead.forTeam(t), people, season, read, scouting(t, people));
      made.set(String(t), r);
    }
    return r;
  };
}
