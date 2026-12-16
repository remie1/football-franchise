/**
 * A team's scouts' error grading a man in the market (ADR-085 steps 11 and 14): the one draw each team
 * makes of each man each league year, so every read that means "as the team graded him" makes the same
 * draw. The league year's grade (`teamGrade` in `leagueYear.ts`) is the truth plus this error; the camp
 * read (`../draft/campRead.ts`) lays it on the view ahead. The draft board's own draw is `boardError`
 * (`../draft/board.ts`).
 */
import { createRng, type PlayerState, type TeamId } from "@ff/contracts";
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
