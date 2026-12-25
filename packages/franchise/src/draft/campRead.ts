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
 * - a man it signed in free agency this league year (a live `VETERAN` deal with it, signed in this league
 *   year's spring or since): the grade it signed him on, the same draw its free agency made that day
 *   (`marketError`: `market/<league year>/<team>/<id>` on that day's run seed, the spring's for a spring
 *   signing and the season's own for one at camp or in the season);
 * - everyone else, undrafted rookies too: its spring's error about him, the same draw its re-signing day
 *   and its cap moves make (`marketError`: `market/<season - 1>/<team>/<id>` on the spring's seed, its
 *   GM's spread, shrunk by his tape when the spring's grades were).
 * With the own read (`CampRead.ownRead`, cut-down day's dead money, 2026-12-24; off by default), a man it
 * had last season (`knownMen`) is seen with no error: it has watched him practice and play. Its spring's
 * calls read him the same way (`LeagueYearConfig.ownRead`), so the camp read still sees him as the spring
 * did.
 * No new numbers: every size is the board's and the market's own. The spring's draws are made in the
 * season before's run, so the caller hands in that run's seed (`CampRead.springSeed`) and the day's own
 * (`daySeed`); franchise never builds one seed from another.
 *
 * MEASURED (2026-12-03, the cap check, two seeds, the first cut-down day): with free-agent signings read
 * through the spring's draw instead, a man signed in the spring was read through a draw other than the
 * one he was signed on, and teams cut 274 and 332 of their spring signings (176 and 215 without the read,
 * 178 and 210 with this rule); on one seed the week-1 middle class fell from 21.0% of the cap without the
 * read to 16.7% (18.6% with this rule; real 21.4%). The aging work's twenty-season grade (four seeds)
 * holds with this rule: 14 of its 25 rows (13 without it), picks off the 53 at their first week 1 .104
 * (.101), the undrafted share .193 (.189).
 */
import type { CalendarStamp, PlayerState, TeamId } from "@ff/contracts";
import type { LeaguePeople } from "../season/people.js";
import { gmEvaluation, type AheadView } from "../cap/ahead.js";
import { knownMen, marketError } from "../cap/grades.js";
import { boardError, type Rate } from "./board.js";

export interface CampRead {
  /**
   * The seed of the run that held this league year's spring: its re-signing day, its cap moves and its
   * draft (the season before's; the cap check's `${walk}/${season - 1}`).
   */
  readonly springSeed: string;
  /** The spring's grades shrank a man's error by his tape (`LeagueYearConfig.veteranTape`), so the read does. */
  readonly tape?: boolean;
  /**
   * The own read (2026-12-24, off by default): the men the team had last season (`knownMen`) are seen
   * with no error, as its spring's calls saw them (`LeagueYearConfig.ownRead`).
   */
  readonly ownRead?: boolean;
}

/**
 * `team`'s view of a man in `season`, from its camp on: `base` (its view ahead) plus its scouts' error
 * as they last graded him. `boardSkill` is its draft evaluator's skill (the draft's `scouting`); the
 * spring's grades and free agency's are its GM's (`gmEvaluation`). `daySeed` is the season's own run
 * seed, for the men signed at camp or in the season. Each man's error is drawn once for the view.
 * With the own read, `known` is the men it had last season (`knownMen` for the season before); absent,
 * they are read from `people.contracts`.
 */
export function campRate(
  team: TeamId, base: Rate, people: Pick<LeaguePeople, "staff" | "contracts">, season: number, read: CampRead, boardSkill: number, daySeed: string,
  known?: ReadonlySet<string>,
): Rate {
  const marketSkill = gmEvaluation(team, people);
  const own = read.ownRead === true ? (known ?? knownMen(people.contracts, season - 1).get(String(team)) ?? new Set<string>()) : undefined;
  // This league year's free-agency signings with the team: the day each was signed.
  const signedOn = new Map<string, CalendarStamp>();
  for (const c of people.contracts ?? []) {
    if (c.kind !== "VETERAN" || c.ended !== undefined || String(c.team) !== String(team)) continue;
    const offseason = c.signedAt.phase.startsWith("OFF_");
    if (offseason ? c.signedAt.season === season - 1 : c.signedAt.season === season) signedOn.set(String(c.player), c.signedAt);
  }
  const errors = new Map<string, number>();
  const errorOf = (p: PlayerState): number => {
    const id = String(p.bio.id);
    let e = errors.get(id);
    if (e === undefined) {
      const d = p.bio.draft;
      const signed = signedOn.get(id);
      if (typeof d === "object" && d.year === season) e = boardError(team, p.bio.id, boardSkill, read.springSeed, season);
      else if (own?.has(id)) e = 0;
      else if (signed === undefined) e = marketError(team, p, marketSkill, read.springSeed, season - 1, read.tape === true);
      else {
        // Free agency's draw that day: its league year (the next season's, in the offseason) on that day's run seed.
        const offseason = signed.phase.startsWith("OFF_");
        e = marketError(team, p, marketSkill, offseason ? read.springSeed : daySeed, offseason ? signed.season + 1 : signed.season, read.tape === true);
      }
      errors.set(id, e);
    }
    return e;
  };
  return (p) => base(p) + errorOf(p);
}

/**
 * Each team's view for a day of cut-down or the season's moves: through the camp read when `read` is
 * set, made once a team for the day; absent, the view ahead as it was. `scouting` is the draft's
 * evaluator skill; `daySeed` the day's run seed (`campRate`).
 */
export function campViews(
  read: CampRead | undefined, ahead: AheadView, people: LeaguePeople, season: number, scouting: (team: TeamId, people: LeaguePeople) => number,
  daySeed: string,
): (team: TeamId) => Rate {
  if (!read) return (t) => ahead.forTeam(t);
  const made = new Map<string, Rate>();
  const known = read.ownRead === true ? knownMen(people.contracts, season - 1) : undefined;
  return (t) => {
    let r = made.get(String(t));
    if (r === undefined) {
      r = campRate(t, ahead.forTeam(t), people, season, read, scouting(t, people), daySeed, known ? (known.get(String(t)) ?? new Set<string>()) : undefined);
      made.set(String(t), r);
    }
    return r;
  };
}
