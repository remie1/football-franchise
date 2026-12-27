/**
 * The players' day steps (ADR-087 §3, §10): what runs in `runSeason`'s walk when development or
 * injuries is switched on.
 *
 * On a day with games, after them: each game's injuries, drawn at the final whistle (§5.2).
 * First, every day: a lineup the user has changed by hand is told to his team (`players:orders`,
 * ADR-110; `orders.ts`), so on the day after the change. With nothing untold it does nothing.
 * On each week's last day (day 7), after that day's games, in this order:
 *   healing → practice and away-from-football injuries → the development week → the depth chart →
 *   emergency signings, so every team with a game next week can field a side for it. With injured
 *   reserve on (ADR-085 step 15 part 2, `rosterMoves`), the week's moves on and off the list and its
 *   signings come before the depth chart, and make the emergency signings themselves.
 * Every day: unsigned players' patience (§6.1). On the days between the weeks' last days, the side
 * check (ADR-086 §16, amended 2026-12-19): a team that can no longer field a side for its game this
 * week (a man traded away mid-week) signs a man the day it finds out.
 * With `retirement: "choice"` (ADR-087 §12.4, AB8): each regular-season game week's starts are counted
 * before the week's chart rebuild, and on the three own-choice days (OFF_EVAL week 1 day 7, OFF_RESET_FA
 * week 1 day 2, training camp week 1 day 1) men may retire by their own choice (`retirement.ts`),
 * after the week step and before the unsigned rule's step, which still runs after it on camp's first day.
 *
 * What each player did this week (`PlayerWeek`) is read once, before the day's new injuries: who was
 * with a team still playing, who practised, who played and how (the who-played report, P4, which the
 * season runner hands back beside each result as `{ participation }`), and his coordinators.
 *
 * The weekly depth chart and unsigned retirements run whenever either switch is on, since either one
 * changes who can play; growth and aging only with `development`, injuries only with `injuries`.
 * Memory between days lives in `people.playerMemory`, so the steps stay pure functions of the people
 * and the day, and a save carries on exactly. With `aging: "ability"` it also counts each man's contact
 * taken (ADR-087 §12.3.6, AB6; `wear.ts`), the wear the spot path's `perContact` reads. With
 * `keepInjuryRecord` (ADR-087's AB9 refit) it also counts each man's injury record in the regular
 * season's weeks, O and E (`injuryRecord.ts`), from the injury steps' own events and rates; nothing reads it.
 */
import { lineupHopes } from "../winNow/lineupHopes.js";
import {
  DEFAULT_LEAGUE_RULES, positionOverall,
  type CalendarPhase, type DeadMoneyCharge, type FranchiseEvent, type GameParticipation, type LeagueRules, type PlayerId, type PlayerState, type Position, type SeasonState,
  type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import { minimumContract, minimumSalary, seasonDealYears } from "../cap/signings.js";
import { forTheWeeksLeft } from "../cap/money.js";
import { flatCap, release, squadChecks, type CapForSeason } from "../draft/money.js";
import { WANTED } from "../draft/board.js";
import { weeklyPayOf } from "../draft/cutdown.js";
import type { DayStep, DayStepContext, LeaguePeople } from "../season/people.js";
import { currentJob, seatOf } from "../staff/world.js";
import { nextDay } from "../calendar/clock.js";
import { ABILITY_FOLLOWS, abilityRules, agingSwitches, chartSpots, weekSide, type AgingOptions, type AgingRule } from "./aging.js";
import { depthChartWeek, readBlur } from "./depthChart.js";
import { snapPlanWeek } from "./snapPlan.js";
import { tellingStep } from "./orders.js";
import { PRACTICE_PHASES, developmentWeek } from "./development.js";
import { reportedMen, returnDidNotReport } from "../personality/didNotReport.js";
import { servingMen } from "../personality/offField.js";
import { campStanceWeek, offChartForStances } from "../personality/stances.js";
import { promisedPlayingTime } from "../personality/requests.js";
import { restShare, stopPushes } from "../personality/watch.js";
import { durabilityPerPointRule, gameInjuries, healWeek, isAvailable, weekInjuries } from "./injuries.js";
import { addToInjuryRecord, keepInjuryRecordRule } from "./injuryRecord.js";
import { INJURY_RATES } from "./injuryTables.js";
import { injuryRiskRule, type InjuryRisk } from "./injurySpot.js";
import { countStarts, ownMoment, ownRetirements, retirementRule, type RetirementRule } from "./retirement.js";
import { emptyMemory, type PlayerMemory, type PlayerWeek } from "./types.js";
import { unsignedDay } from "./unsigned.js";
import { barredAt, type MedicalRead } from "../cap/medicalRead.js";
import { takesMinimum, type LowestPrice } from "../cap/negotiation.js";
import { addContact, perContactRule, wearYears } from "./wear.js";

/** Every players' step id starts with this, so a save can tell their events from other steps'. */
export const PLAYER_STEP_PREFIX = "players:";

/**
 * ADR-087 §12.1: the aging options (`aging`, default `"position"`; on the ability path `abilityCurves`,
 * `techniqueKnee` and `smartsSnaps`, `aging.ts` `AgingOptions`) act only with `development` on and
 * `aging: "ability"`. They are recorded in `PlayerMemory.switches` only then, and only when not the
 * default, so a run at the defaults is main's to the byte. `injuryRisk` (AB5) likewise acts only with
 * `injuries` on and is recorded only then, and only when not the default (`"group"`). AB6's tuning
 * options act only on the spot path and are recorded only where they act and are not the default:
 * `healingByAge: false` (AB9-T6) with injuries on and `injuryRisk: "spot"`; `perContact` above 0
 * (AB9-T5) with that and development on with `aging: "ability"` too. `durabilityPerPoint` (the AB9
 * refit's step S3) acts with injuries on, on either path, and is recorded only then, and only when not
 * the default (`INJURY_RATES.durability.perPoint`, 0.02). `keepInjuryRecord` (the AB9 refit's injury
 * record) needs injuries on (refused without them), on either path, and is recorded only as `true`.
 * `retirement` (AB8) acts with either switch on and is recorded only when not the default (`"unsigned"`).
 * `growth` (§12.13) is an aging option: it acts and is recorded only as `"curve"`, with development on
 * and `aging: "ability"`.
 */
export interface PlayerStepsConfig extends AgingOptions {
  /** Growth and aging (§2, §4). */
  readonly development?: boolean;
  /** Injuries in games, practice and away from football (§5). */
  readonly injuries?: boolean;
  /**
   * ADR-087 §12.1, §12.3.1 (AB5): where injury risk comes from. Default `"group"` (his listed
   * position's group, today's); `"spot"` reads the chart key his team lists him at this week (the
   * team's chart as it stands when the draw is made, before the week's rebuild) with §12.3.2's age
   * factor (`injurySpot.ts`). Acts only with `injuries` on.
   */
  readonly injuryRisk?: InjuryRisk;
  /**
   * ADR-087 §12.3.3 (AB6; tuning arm AB9-T6): slower healing for back and ribs at 31 and over
   * (`HEALING_BY_AGE`) on the spot path. Default true there; false turns it off. Acts only with
   * injuries on and `injuryRisk: "spot"`; the group path never reads it.
   */
  readonly healingByAge?: boolean;
  /**
   * ADR-087 §12.3.6 (AB6; tuning arm AB9-T5): years of wear per contest of contact past `WEAR.free`
   * (`wear.ts`), added to the body groups' and DURABILITY's years past on the ability path. Default 0
   * (no wear). Acts only with development on and `aging: "ability"` (where the contact count is kept)
   * and injuries on with `injuryRisk: "spot"`.
   */
  readonly perContact?: number;
  /**
   * ADR-087's AB9 refit (step S3, tuning arm `--durability-per-point`): the durability slope in game
   * and practice risk, log-risk per point, in place of `INJURY_RATES.durability.perPoint` (0.02), with
   * the league's level held (`DURABILITY_SLOPE`; `injuries.ts` `riskFactor`). A finite number above 0
   * and at most `DURABILITY_SLOPE.max` (0.2). Default: absent, today's slope; 0.02 is the default too.
   * Acts only with injuries on, on either injury path.
   */
  readonly durabilityPerPoint?: number;
  /**
   * ADR-087's AB9 refit (the injury record a GM reads; `injuryRecord.ts`): keep each man's own injury
   * record by season in `PlayerMemory.injuryRecord`, O and E: O his injuries drawn in a regular-season
   * week in a game or in practice that cost a week or more, E what the same draws would give a typical
   * man (risk factor 1) in injuries that cost a week or more. Default: absent (or false), nothing kept.
   * It only counts: it adds no draw, and every injury, event and other field is the same with it on.
   * Needs injuries on (it counts injuries): refused with them off. Either injury path.
   */
  readonly keepInjuryRecord?: boolean;
  /**
   * ADR-087 §12.1, §12.4 (AB8): how players retire. Default `"unsigned"` (today's: only men nobody
   * signs in time, §6.1); `"choice"` adds retiring by his own choice at three moments a year
   * (`retirement.ts`), on top of the unsigned rule. Acts with either switch on.
   */
  readonly retirement?: RetirementRule;
  /**
   * ADR-087 §12.14: free agents weigh retiring too: with `retirement: "choice"`, a man with no deal for
   * the coming season adds the no-deal-ahead term (`retirement.ts` `FREE_AGENT_CHANCE`). Default off;
   * with `retirement: "unsigned"` it throws (there is no own choice to weigh).
   */
  readonly freeAgentsRetire?: boolean;
  /**
   * ADR-087 §12.15: the stop chance when his own team lets him go: with `retirement: "choice"`, a free
   * agent whose deal of 1.5% of the cap or more ran out today may stop playing that day (`retirement.ts`
   * `LET_GO_STOP`, SLOW moment only). Default off; with `retirement: "unsigned"` it throws. Works with
   * or without `freeAgentsRetire`.
   */
  readonly letGoStop?: boolean;
  /**
   * ADR-087 §12.16: the push to retire after injuries: with `retirement: "choice"`, a man 29 or over hurt
   * in the season reviewed (not day-to-day, in the regular season) has his moment chance pushed up by
   * `retirement.ts` `HURT_RETIRE`, the group's mean held by age band and role. Default off; with
   * `retirement: "unsigned"` it throws. Works with or without `letGoStop`, where it also pushes the stop chance.
   */
  readonly hurtRetire?: boolean;
  /**
   * ADR-087 §12.19: the age table fitted per man with a deal: with `retirement: "choice"`, the yearly
   * chance reads `retirement.ts` `RETIREMENT_CHANCE_DEALS` (with `freeAgentsRetire`,
   * `FREE_AGENT_CHANCE_DEALS`), so a man with a deal for the coming season retires at the real rate per
   * such man. Default off; with `retirement: "unsigned"` it throws. Works with every other retirement switch.
   */
  readonly dealRates?: boolean;
  /**
   * The season runner's lineup rule (§10): a position this team cannot fill from these available
   * players, or undefined when it can field a side. Absent = every team can always be fielded, and
   * nobody is signed in an emergency.
   */
  readonly unfilled?: (team: Team, available: ReadonlySet<string>, players: ReadonlyMap<string, PlayerState>) => Position | undefined;
  /** The owner's team: even depth-chart leanings until ADR-083's trait exists. */
  readonly ownerTeam?: TeamId;
  /**
   * ADR-094 §9: each computer head coach sizes up his team's hopes after the week's games and moves
   * his leanings for next week's chart (a look at the young men, a desperate shake-up). Needs the
   * coaching world (`people.coaching`). On by default since the aging thread's 20-season check
   * (2026-12-17: nothing moved beyond seed noise); `false` leaves the charts as before.
   */
  readonly lineupHopes?: boolean;
  /**
   * ADR-097 step 1: after each week's chart, plan every team's snap shares (`snapPlan.ts`) and keep the
   * plan in `PlayerMemory.snapPlans`. Computed and reported only: nothing in the game reads it. Off by
   * default; recorded in the switches only when true, so a save at the defaults is main's to the byte.
   */
  readonly snapSharing?: boolean;
  /**
   * The cap by season, for the emergency signings' minimums (ADR-085's forecast), as the
   * draft's `cap` prices its deals. Default: flat at the rules' cap, as the draft's default is. Up to
   * the CBA's last season (2030) the minimum is the CBA's table and the cap changes nothing; past it,
   * the table grows with the cap, so a league that signs players then needs one. `runSeason` gives
   * these steps the year's one cap, the draft's, else the league year's (ADR-085), when they have none
   * of their own, so they are priced as the draft's deals are.
   */
  readonly cap?: CapForSeason;
  /**
   * ADR-085 step 15 part 2: the week's roster moves (injured reserve and the season's signings, the
   * draft's `reserveMoves`), on each week's last day after the development week and before the depth
   * chart, so the chart is set from the 53 the moves leave and a man back from the list plays in the
   * next game. The moves make the emergency signings themselves, as their last resort, so with them
   * the signings after the depth chart do not run. Undefined from the moves = nothing to do today.
   * Absent = no moves, and the emergency signings run as before. `runSeason` sets it from the draft's
   * `injuredReserve`.
   */
  readonly rosterMoves?: (people: LeaguePeople, ctx: DayStepContext) => { people: LeaguePeople; events: FranchiseEvent[] } | undefined;
  /**
   * ADR-085 step 14's medical read (`LeagueYearConfig.medicalRead`; `runSeason` hands the league year's
   * on): the emergency signings pass over a man no team's doctors cleared. Absent = none.
   */
  readonly medicalRead?: MedicalRead;
  /**
   * ADR-085 step 14's small walk-away (`LeagueYearConfig.lowestPrice`; `runSeason` hands the league
   * year's on): a street man whose least is above his minimum turns the emergency signing's one-year
   * minimum down. Absent = none.
   */
  readonly lowestPrice?: LowestPrice;
  /**
   * ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`; `runSeason` hands the league year's on): a man signed in the
   * season counts the paychecks left, one let go in it the checks he has earned. Absent = whole seasons.
   */
  readonly weeklyPay?: boolean;
  /**
   * ADR-085 step 15 part 3 (`LeagueYearConfig.seasonRoom`; `runSeason` hands the league year's on): a man who retires
   * before June 1 has his paperwork filed after it, his bonus split over two years. Absent = the date alone.
   */
  readonly seasonRoom?: boolean;
}

/** What a resolver hands back beside a result for these steps: the who-played report (P4). */
export interface PlayerGameExtras {
  readonly participation: readonly GameParticipation[];
}


const OFFENSE: ReadonlySet<Position> = new Set(["QB", "RB", "FB", "WR", "TE", "LT", "LG", "C", "RG", "RT"]);
const SPECIAL: ReadonlySet<Position> = new Set(["K", "P", "LS"]);
type Side = "offense" | "defense" | "special";
const sideOf = (p: Position): Side => (OFFENSE.has(p) ? "offense" : SPECIAL.has(p) ? "special" : "defense");
const SIDE_SEAT: Readonly<Record<Side, "OC" | "DC" | "STC">> = { offense: "OC", defense: "DC", special: "STC" };

function participationOf(games: DayStepContext["games"]): GameParticipation[] {
  const out: GameParticipation[] = [];
  for (const g of games) {
    const p = (g.extras as Partial<PlayerGameExtras> | undefined)?.participation;
    if (Array.isArray(p)) out.push(...p);
  }
  return out;
}

/** Teams whose year is still on this week: every team, except in the playoffs, where only teams not yet knocked out. */
function teamsStillPlaying(phase: CalendarPhase, state: SeasonState, today: DayStepContext["games"], teams: readonly Team[]): ReadonlySet<string> {
  if (phase !== "PLAYOFFS") return new Set(teams.map((t) => String(t.id)));
  const bracket = state.bracket;
  if (!bracket) return new Set();
  const alive = new Set(bracket.seeds.flatMap((s) => s.teams.map(String)));
  const todays = new Set(today.map((g) => String(g.game.gameId)));
  for (const r of state.results) {
    const game = bracket.games.find((g) => g.gameId === r.gameId);
    if (!game || todays.has(String(r.gameId))) continue;
    alive.delete(String(r.homeScore > r.awayScore ? r.away : r.home));
  }
  return alive;
}

/**
 * Teams with a game next week, who sign before it (§5.3): next week's scheduled teams in the regular
 * season; in the playoffs, the field's teams not yet knocked out (every team in the week before the
 * field is set, which is on the playoffs' first day). Nobody in the offseason. "Next week" is the next
 * day's week: on a week's last day, after its games, the week to come; on the days before it, this
 * week, whose games are on its last day (the side check's days, ADR-086 §16).
 */
export function teamsPlayingNextWeek(ctx: DayStepContext, teams: readonly Team[]): ReadonlySet<string> {
  const next = nextDay(ctx.day, ctx.rules);
  if (next.phase === "REGULAR_SEASON") {
    return new Set(ctx.state.schedule.games
      .filter((g) => g.at.season === next.season && g.at.phase === "REGULAR_SEASON" && g.at.week === next.week)
      .flatMap((g) => [String(g.home), String(g.away)]));
  }
  if (next.phase !== "PLAYOFFS") return new Set();
  const bracket = ctx.state.bracket;
  if (!bracket) return new Set(teams.map((t) => String(t.id)));
  if (bracket.champion !== undefined) return new Set();
  const alive = new Set(bracket.seeds.flatMap((s) => s.teams.map(String)));
  for (const r of ctx.state.results) {
    if (!bracket.games.some((g) => g.gameId === r.gameId)) continue;
    alive.delete(String(r.homeScore > r.awayScore ? r.away : r.home));
  }
  return alive;
}

/** A team's sitting coordinator in a seat, if any. */
function coordinator(staff: readonly StaffState[] | undefined, team: TeamId, seat: "OC" | "DC" | "STC"): StaffState | undefined {
  return staff?.find((s) => seatOf(s) === seat && currentJob(s)?.team === team);
}

/**
 * Each player's week, read before the day's new injuries (§3; `PlayerWeek`). Free agents and prospects
 * are left out. His side (which coordinator's `development` coaches him, and which side's snaps make
 * his `playShare`): with `aging: "position"` (the default) the side of his listed position, as before;
 * with `"ability"` (ADR-087 §12.2.6) the side of the chart key that lists him this week, else the side
 * where most of his snaps came, else none (no coordinator, a share of 0), never his listed position.
 */
export function playerWeeks(people: LeaguePeople, ctx: DayStepContext, reports: readonly GameParticipation[], aging: AgingRule = "position"): Map<string, PlayerWeek> {
  const phase = ctx.day.phase;
  const playing = teamsStillPlaying(phase, ctx.state, ctx.games, people.teams);
  const byPlayer = new Map<string, GameParticipation[]>();
  // Each game's busiest player on each side sets that side's snap count, for a share.
  const sideSnaps = new Map<string, number>();
  for (const r of reports) {
    byPlayer.set(String(r.player), [...(byPlayer.get(String(r.player)) ?? []), r]);
    for (const side of ["offense", "defense", "special"] as const) {
      const k = `${String(r.team)}/${side}`;
      sideSnaps.set(k, Math.max(sideSnaps.get(k) ?? 0, r.snaps[side]));
    }
  }
  // The ability path's chart keys, by team (the charts as they stand this week, before this week's rebuild).
  const spots = aging === "ability" ? new Map(people.teams.map((t) => [String(t.id), chartSpots(t)])) : undefined;
  const weeks = new Map<string, PlayerWeek>();
  const serving = servingMen(people, ctx.state);
  for (const p of people.players) {
    if (p.teamId === undefined || p.bio.draft === "PROSPECT") continue;
    // ADR-105 §4: a man holding out is away from his team (his own workouts); one holding in is with it but does not practice.
    const stance = campStanceWeek(people.playerMemory?.personality, String(p.bio.id), String(p.teamId), ctx.day, ctx.rules);
    // §11: a suspended man is away from it too while he serves his games.
    const withTeam = stance?.away !== true && !serving.has(String(p.bio.id)) && playing.has(String(p.teamId)) && PRACTICE_PHASES.has(phase);
    const hurt = p.condition.injury;
    // ADR-105 §7: a man his team talked out of retiring practices less in camp (none without the retirement watch).
    const practiced = !withTeam || stance !== undefined ? 0
      : (!hurt ? 1 : hurt.playable ? 0.5 : 0) * restShare(people.playerMemory?.personality, String(p.bio.id), String(p.teamId), ctx.day);
    const mine = byPlayer.get(String(p.bio.id)) ?? [];
    const side = spots === undefined ? sideOf(p.bio.position) : weekSide(spots.get(String(p.teamId))?.get(String(p.bio.id)), mine);
    const ownSnaps = side === undefined ? 0 : mine.reduce((n, r) => n + r.snaps[side], 0);
    const teamSnaps = side === undefined ? 0 : sideSnaps.get(`${String(p.teamId)}/${side}`) ?? 0;
    const contests = new Map<string, { attr: GameParticipation["contests"][number]["attr"]; won: number; lost: number }>();
    for (const r of mine) {
      for (const c of r.contests) {
        const was = contests.get(String(c.attr));
        contests.set(String(c.attr), { attr: c.attr, won: (was?.won ?? 0) + c.won, lost: (was?.lost ?? 0) + c.lost });
      }
    }
    // ADR-087 §12.13 (G2): the ratings he rolled, only when a report of his carries the count.
    const counted = mine.some((r) => r.uses !== undefined);
    const uses = new Map<string, { attr: GameParticipation["contests"][number]["attr"]; n: number }>();
    for (const r of mine) {
      for (const u of r.uses ?? []) {
        const was = uses.get(String(u.attr));
        uses.set(String(u.attr), { attr: u.attr, n: (was?.n ?? 0) + u.n });
      }
    }
    const coach = side === undefined ? undefined : coordinator(people.staff, p.teamId, SIDE_SEAT[side]);
    const dc = coordinator(people.staff, p.teamId, "DC");
    const development = coach?.attributes["development"];
    const teaching = dc?.attributes["teaching"];
    weeks.set(String(p.bio.id), {
      withTeam,
      practiced,
      playShare: teamSnaps > 0 ? Math.min(1, ownSnaps / teamSnaps) : 0,
      snaps: mine.reduce((n, r) => n + r.snaps.offense + r.snaps.defense + r.snaps.special, 0),
      contests: [...contests.values()].sort((a, b) => String(a.attr).localeCompare(String(b.attr))),
      ...(counted ? { uses: [...uses.values()].sort((a, b) => String(a.attr).localeCompare(String(b.attr))) } : {}),
      ...(development === undefined ? {} : { coachDevelopment: development }),
      ...(teaching === undefined ? {} : { dcTeaching: teaching }),
    });
  }
  return weeks;
}

/**
 * Next man up (§5.3), a stopgap until the cap thread's injured reserve and street signings: before the
 * next game, a team that cannot field a side fills the spot it cannot fill, on a minimum deal (through
 * next season for a man in his first seasons, `seasonDealYears`, ADR-085): from its own practice squad first (`Team.practiceSquad`, ADR-086 C4), as real teams do, and
 * only when nobody there is fit, with the free agent who best fits. In either pool one who plays
 * that position is preferred; failing that, the best overall at it, listed there from now on. For a
 * kicker, punter or long snapper, a specialist off the street comes before a squad player of
 * another trade.
 * "Best" is the side's coordinator's read (his position overall there through `readBlur`), never
 * the true ratings (§7). A call-up leaves the practice squad for the roster and the position's depth
 * chart, and is a `CONTRACT_SIGNED` like a street signing (a squad player called up signs a standard
 * deal); a team with no practice squad signs from the street exactly as before. Where a contract book
 * is kept, each signing adds his minimum to it, priced by `cap` (default: flat at `rules`'
 * cap, as the draft's deals are; it moves the price only past the CBA's last season), and a call-up
 * also ends his live practice-squad deal with that team at the call-up day (reason `EXPIRED`: no dead
 * money, since a squad deal has no bonus, and no event of its own, the `CONTRACT_SIGNED` tells it),
 * so the call-up never adds a second live deal for him; with no such deal on the book, nothing else
 * changes. Other deals of his the book holds are left as they are: whether it held only the squad deal
 * is up to the code that wrote it. Only `playing` teams sign (absent = every team). Neither the 53-man
 * limit nor the cap is checked for these signings: their money and real rules are the cap thread's
 * (ADR-087 §5.3, ADR-085), whose in-season signings replace this stopgap.
 */
export function emergencySignings(
  people: LeaguePeople, at: DayStepContext["day"], unfilled: NonNullable<PlayerStepsConfig["unfilled"]>,
  opts: {
    readonly seed: string; readonly playing?: ReadonlySet<string>; readonly cap?: CapForSeason; readonly rules?: LeagueRules;
    /** ADR-085 step 14's medical read: a man no team's doctors cleared is not signed off the street. */
    readonly medicalRead?: MedicalRead;
    /** ADR-085 step 14's small walk-away: a street man whose least is above his minimum turns it down. */
    readonly lowestPrice?: LowestPrice;
    /** ADR-105 §11: the men serving a suspension (`servingMen`), whom nobody calls up or signs for the next game. */
    readonly serving?: ReadonlySet<string>;
    /** ADR-085 step 15 part 3 (`LeagueYearConfig.weeklyPay`): a man signed in the season counts the checks left, a called-up man the squad checks he earned. */
    readonly weeklyPay?: boolean;
  },
): { people: LeaguePeople; events: FranchiseEvent[] } {
  const cap = opts.cap ?? flatCap(opts.rules ?? DEFAULT_LEAGUE_RULES);
  const weeks = (opts.rules ?? DEFAULT_LEAGUE_RULES).weeksPerSeason;
  const checks = opts.weeklyPay === true ? weeks : undefined;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  let freeAgents = [...people.freeAgents];
  const contracts = people.contracts ? [...people.contracts] : undefined;
  const squadPay: DeadMoneyCharge[] = [];
  // Step 14's small walk-away: what each man earned last, read from the day's book (switched off, none).
  const willing = takesMinimum(opts.lowestPrice, people.contracts);
  const events: FranchiseEvent[] = [];
  const teams = people.teams.map((team) => {
    if (opts.playing && !opts.playing.has(String(team.id))) return team;
    let t = team;
    for (;;) {
      const available = new Set(t.roster.map(String).filter((id) => { const p = byId.get(id); return p !== undefined && isAvailable(p); }));
      const position = unfilled(t, available, byId);
      if (position === undefined) return t;
      const seat = SIDE_SEAT[sideOf(position)];
      const lens = coordinator(people.staff, t.id, seat);
      /** The coordinator's pick from a pool (his read is a pure function of the day, so reading more men moves nothing); ties by id. */
      const best = (pool: readonly PlayerState[]): PlayerState | undefined => {
        const read = new Map(pool.map((p) => [String(p.bio.id),
          positionOverall(position, p.attributes.values) + readBlur({ seed: opts.seed, at, team: t.id, seat, coordinator: lens, player: p.bio.id })]));
        return [...pool].sort((a, b) =>
          read.get(String(b.bio.id))! - read.get(String(a.bio.id))! || String(a.bio.id).localeCompare(String(b.bio.id)))[0];
      };
      const fit = (id: PlayerId) => { const p = byId.get(String(id)); return p !== undefined && isAvailable(p) && p.bio.draft !== "PROSPECT" && opts.serving?.has(String(id)) !== true ? p : undefined; };
      const listed = (pool: readonly PlayerState[]) => pool.filter((p) => p.bio.position === position);
      const squad = (t.practiceSquad ?? []).map(fit).filter((p): p is PlayerState => p !== undefined);
      // A street man is on no team: a free-agent list that still names a man on a team is the book's
      // error, and signing him would list him twice.
      const street = freeAgents.map(fit).filter((p): p is PlayerState => p !== undefined && p.teamId === undefined
        && !barredAt(p, people.playerMemory, opts.medicalRead, at, contracts ?? people.contracts, weeks)
        && willing(p, minimumSalary(at.season, p.bio.creditedSeasons ?? 0, cap)));
      // Where to look, in order (`true` = a call-up): the squad, one listed at the position first, then the
      // street the same way. A specialist (K, P, LS) is the exception: a kicker off the street comes before a
      // squad man of another trade, so a hurt kicker brings in a kicker while there is one (ADR-087 §11).
      const tiers: readonly (readonly [readonly PlayerState[], boolean])[] = SPECIAL.has(position)
        ? [[listed(squad), true], [listed(street), false], [squad, true], [street, false]]
        : [[listed(squad), true], [squad, true], [listed(street), false], [street, false]];
      let pick: PlayerState | undefined;
      let calledUp = false;
      for (const [pool, fromSquad] of tiers) {
        pick = best(pool);
        if (pick) { calledUp = fromSquad; break; }
      }
      if (!pick) return t; // Nobody left to sign: the season runner reports the team it cannot field.
      const signed: PlayerState = { ...pick, teamId: t.id, bio: { ...pick.bio, position } };
      byId.set(String(pick.bio.id), signed);
      if (calledUp) t = { ...t, practiceSquad: t.practiceSquad!.filter((id) => id !== pick.bio.id) };
      else freeAgents = freeAgents.filter((id) => id !== pick.bio.id);
      t = { ...t, roster: [...t.roster, pick.bio.id], depthChart: { ...t.depthChart, [position]: [...(t.depthChart[position] ?? []), pick.bio.id] } };
      // A minimum deal that runs through next season when his team would hold his rights then (ADR-085).
      const years = seasonDealYears(pick.bio.creditedSeasons ?? 0);
      events.push({ type: "CONTRACT_SIGNED", payload: { player: pick.bio.id, team: t.id, kind: "MINIMUM", years } });
      if (calledUp && contracts) {
        // His squad deal ends at the call-up (ADR-087 §11): EXPIRED, so no charge (it has no bonus) and no event; under
        // weekly pay the squad checks he has earned stay on his team's cap.
        const i = contracts.findIndex((c) =>
          String(c.player) === String(pick.bio.id) && String(c.team) === String(t.id) && c.kind === "PRACTICE_SQUAD" && !c.ended);
        if (i >= 0) {
          if (checks !== undefined) squadPay.push(...squadChecks(contracts[i]!, at, checks));
          contracts[i] = { ...contracts[i]!, ended: { at, reason: "EXPIRED" } };
        }
      }
      contracts?.push(forTheWeeksLeft(minimumContract({
        player: pick.bio.id, team: t.id, season: at.season, signedAt: at, creditedSeasons: pick.bio.creditedSeasons ?? 0, years, capForSeason: cap,
      }), checks));
    }
  });
  if (events.length === 0) return { people, events };
  return {
    people: {
      ...people, teams, players: people.players.map((p) => byId.get(String(p.bio.id))!), freeAgents, ...(contracts ? { contracts } : {}),
      ...(squadPay.length > 0 ? { deadMoney: [...(people.deadMoney ?? []), ...squadPay] } : {}),
    },
    events,
  };
}

/**
 * ADR-086 §16: the league must play. With both switches off nobody is hurt and nobody grows, but the
 * offseason can still leave a team unable to field a side (a team far over the cap after the draft cuts
 * men down to a position's starters, and the street may fill the seats with other trades). So on every
 * day, a team with a game before the week is out (on the week's last day, after its games, a game next
 * week: `teamsPlayingNextWeek`) that cannot field a side signs a man, exactly as the players' week does
 * with its switches on (`emergencySignings`), and then makes room on its 53 (`holdRosterLimit`).
 * Amended 2026-12-19: every day, not only the week's last, since a man can leave in the week too (the
 * trade market deals on the week's second day, ADR-095), and the next chance to sign would come after
 * the game. With either switch on, the players' week signs on the week's last day as before
 * (`weekEnd` false), so the check runs on the days between. It acts only for a team that cannot field a
 * side, so a walk where every team can plays as before.
 */
function sideCheckStep(unfilled: NonNullable<PlayerStepsConfig["unfilled"]>, config: PlayerStepsConfig, weekEnd: boolean): DayStep {
  return {
    id: `${PLAYER_STEP_PREFIX}side-check`,
    run: (people, ctx) => {
      if (ctx.day.day === 7 && !weekEnd) return undefined;
      const playing = teamsPlayingNextWeek(ctx, people.teams);
      if (playing.size === 0) return undefined;
      const signed = emergencySignings(people, ctx.day, unfilled, {
        seed: ctx.seed, playing, rules: ctx.rules, serving: servingMen(people, ctx.state), ...(config.cap ? { cap: config.cap } : {}),
        ...(config.medicalRead ? { medicalRead: config.medicalRead } : {}),
        ...(config.lowestPrice ? { lowestPrice: config.lowestPrice } : {}), ...(config.weeklyPay ? { weeklyPay: true } : {}),
      });
      if (signed.events.length === 0) return undefined;
      const signings = signed.events.filter((e) => e.type === "CONTRACT_SIGNED");
      const held = holdRosterLimit(signed.people, {
        teams: new Set(signings.map((e) => String(e.payload.team))), men: new Set(signings.map((e) => String(e.payload.player))),
      }, ctx, unfilled, config.weeklyPay);
      return { people: held.people, events: [...signed.events, ...held.events] };
    },
  };
}

/**
 * ADR-086 §16: the side check keeps the 53 (`rules.rosterLimit`), as a real team makes room for a man it
 * signs. A team that today's signings put over the limit lets men go until it is back at it: each from its
 * deepest spot (the most men beyond the wanted number, `WANTED`, then the most men, then the position's
 * name), its weakest there by that side's coordinator's read (`readBlur`, as the signing is read), never
 * a man signed today and never one whose going leaves a side it cannot field (then the next weakest, then
 * the next spot). His deal ends as any cut's does (`release`: its dead money, where a book is kept). No
 * waivers run here, so he goes to the street. A team with nobody it can let go stays over.
 * `joined` names the teams that added men today and the men they added; the same rule makes room for a holdout back
 * from the did-not-report list (`comebackWeek`, ADR-105 §4.1).
 */
function holdRosterLimit(
  people: LeaguePeople, joined: { readonly teams: ReadonlySet<string>; readonly men: ReadonlySet<string> }, ctx: DayStepContext, unfilled: PlayerStepsConfig["unfilled"],
  weeklyPay?: boolean,
): { people: LeaguePeople; events: FranchiseEvent[] } {
  const limit = ctx.rules.rosterLimit;
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const book = people.contracts ? [...people.contracts] : [];
  const dead = [...(people.deadMoney ?? [])];
  const gone: PlayerId[] = [];
  const events: FranchiseEvent[] = [];
  const fit = (t: Team) => new Set(t.roster.map(String).filter((id) => { const p = byId.get(id); return p !== undefined && isAvailable(p); }));
  const without = (t: Team, id: string): Team => {
    const depthChart: Team["depthChart"] = {};
    for (const [pos, list] of Object.entries(t.depthChart) as [Position, PlayerId[]][]) {
      const kept = list.filter((x) => String(x) !== id);
      if (kept.length > 0 || list.length === 0) depthChart[pos] = kept;
    }
    return { ...t, roster: t.roster.filter((x) => String(x) !== id), depthChart };
  };
  /** The man the team lets go, if any (see above). */
  const whoGoes = (t: Team): PlayerState | undefined => {
    const men = t.roster.map((id) => byId.get(String(id))).filter((p): p is PlayerState => p !== undefined);
    const count = new Map<Position, number>();
    for (const p of men) count.set(p.bio.position, (count.get(p.bio.position) ?? 0) + 1);
    const beyond = (pos: Position) => count.get(pos)! - WANTED[pos];
    const spots = [...count.keys()].sort((a, b) => beyond(b) - beyond(a) || count.get(b)! - count.get(a)! || a.localeCompare(b));
    for (const pos of spots) {
      const seat = SIDE_SEAT[sideOf(pos)];
      const lens = coordinator(people.staff, t.id, seat);
      const read = new Map(men.filter((p) => p.bio.position === pos).map((p) => [String(p.bio.id),
        positionOverall(pos, p.attributes.values) + readBlur({ seed: ctx.seed, at: ctx.day, team: t.id, seat, coordinator: lens, player: p.bio.id })]));
      const weakestFirst = men.filter((p) => p.bio.position === pos && !joined.men.has(String(p.bio.id)))
        .sort((a, b) => read.get(String(a.bio.id))! - read.get(String(b.bio.id))! || String(a.bio.id).localeCompare(String(b.bio.id)));
      for (const p of weakestFirst) {
        const left = without(t, String(p.bio.id));
        if (unfilled === undefined || unfilled(left, fit(left), byId) === undefined) return p;
      }
    }
    return undefined;
  };
  const teams = people.teams.map((team) => {
    if (!joined.teams.has(String(team.id))) return team;
    let t = team;
    while (t.roster.length > limit) {
      const out = whoGoes(t);
      if (out === undefined) break;
      events.push(...release(book, dead, out.bio.id, t.id, ctx.day, weeklyPayOf(out, ctx.season, weeklyPay ? ctx.rules.weeksPerSeason : undefined)));
      const { teamId: _gone, ...rest } = out;
      byId.set(String(out.bio.id), rest as PlayerState);
      gone.push(out.bio.id);
      t = without(t, String(out.bio.id));
    }
    return t;
  });
  if (gone.length === 0) return { people, events };
  return {
    people: {
      ...people, teams, players: people.players.map((p) => byId.get(String(p.bio.id))!), freeAgents: [...people.freeAgents, ...gone],
      ...(people.contracts ? { contracts: book } : {}),
      ...(people.deadMoney || dead.length > 0 ? { deadMoney: dead } : {}),
    },
    events,
  };
}

/**
 * ADR-105 §4.1: the holdouts back on the 53 this week, before the chart is set: each man on a did-not-report list whose
 * holdout is over (a deal, or he gave in, by last week's end) has practiced a week, and comes back to his team's roster at
 * the foot of his position's chart, as a man back from injured reserve does, when his team has a game next week
 * (`teamsPlayingNextWeek`). A team he puts over the 53 lets a man go (`holdRosterLimit`). With injured reserve on, its
 * own week brings him back instead (`reserveWeek`), whose waivers then run. Undefined when nobody is back.
 */
function comebackWeek(people: LeaguePeople, ctx: DayStepContext, unfilled: PlayerStepsConfig["unfilled"], weeklyPay?: boolean): { people: LeaguePeople; events: FranchiseEvent[] } | undefined {
  const playing = teamsPlayingNextWeek(ctx, people.teams);
  const byId = new Map(people.players.map((p) => [String(p.bio.id), p]));
  const joined = { teams: new Set<string>(), men: new Set<string>() };
  const teams = people.teams.map((team) => {
    if (!playing.has(String(team.id))) return team;
    return reportedMen(team, people.playerMemory?.personality, ctx.state).reduce((t, id) => {
      const p = byId.get(String(id));
      if (p === undefined) return t;
      joined.teams.add(String(team.id));
      joined.men.add(String(id));
      return returnDidNotReport(t, p, ctx.day);
    }, team);
  });
  return joined.men.size === 0 ? undefined : holdRosterLimit({ ...people, teams }, joined, ctx, unfilled, weeklyPay);
}

/**
 * The players' day steps for `runSeason` (§10). With both switches off, only the side check
 * (`sideCheckStep`, every day) when the season runner brings its lineup rule, else none. With either
 * on, the telling of hand-set lineups (ADR-110; first, every day), the week, the own-choice days and
 * the unsigned rule, then the side check for the days between
 * the weeks' last days when the runner brings its lineup rule (ADR-086 §16, amended 2026-12-19).
 */
export function playerSteps(config: PlayerStepsConfig): DayStep[] {
  const development = config.development === true;
  const injuries = config.injuries === true;
  // AB9 refit (the injury record): checked first (a value it does not take throws, and so does true with
  // injuries off, even with no step to run, since it counts injuries).
  const keepRecord = keepInjuryRecordRule(config.keepInjuryRecord, injuries);
  if (!development && !injuries) return config.unfilled ? [sideCheckStep(config.unfilled, config, true)] : [];
  // ADR-087 §12.1: the aging options, checked here (a misspelled value throws) and recorded only when they act.
  const aging: AgingRule = development && abilityRules(config) !== undefined ? "ability" : "position";
  // AB5: checked here too (a misspelled value throws), and acting (and recorded) only with injuries on.
  const asked = injuryRiskRule(config.injuryRisk);
  const injuryRisk: InjuryRisk = injuries && asked === "spot" ? "spot" : "group";
  // AB6: the two tuning options, checked here (a value they do not take throws), acting only on the spot path.
  if (config.healingByAge !== undefined && typeof config.healingByAge !== "boolean") {
    throw new RangeError(`healingByAge is true or false, not ${JSON.stringify(config.healingByAge)}`);
  }
  const healingByAge = injuryRisk === "spot" ? config.healingByAge !== false : true;
  const askedWear = perContactRule(config.perContact);
  // The contact count is kept on the ability path (§12.3.6); wear reads it only on the spot path too.
  const countContact = aging === "ability";
  const perContact = countContact && injuryRisk === "spot" ? askedWear : 0;
  // AB9 refit (S3): the durability slope, checked here too (a value it does not take throws), acting only
  // with injuries on (either path) and only when not the default (0.02 is today's slope: dropped, so it plays today's path).
  const askedSlope = durabilityPerPointRule(config.durabilityPerPoint);
  const durabilityPerPoint = injuries && askedSlope !== undefined && askedSlope !== INJURY_RATES.durability.perPoint ? askedSlope : undefined;
  // AB8: checked here too (a misspelled value throws); it acts with either switch on, so whenever these steps run.
  const retirement = retirementRule(config.retirement);
  if (config.freeAgentsRetire === true && retirement !== "choice") throw new RangeError('freeAgentsRetire needs retirement: "choice"');
  const freeAgentsRetire = config.freeAgentsRetire === true;
  if (config.letGoStop === true && retirement !== "choice") throw new RangeError('letGoStop needs retirement: "choice"');
  const letGoStop = config.letGoStop === true;
  if (config.hurtRetire === true && retirement !== "choice") throw new RangeError('hurtRetire needs retirement: "choice"');
  const hurtRetire = config.hurtRetire === true;
  if (config.dealRates === true && retirement !== "choice") throw new RangeError('dealRates needs retirement: "choice"');
  const dealRates = config.dealRates === true;
  // ADR-097 step 1: checked here too (a value it does not take throws), recorded only as true.
  if (config.snapSharing !== undefined && typeof config.snapSharing !== "boolean") {
    throw new RangeError(`snapSharing is true or false, not ${JSON.stringify(config.snapSharing)}`);
  }
  const snapSharing = config.snapSharing === true;
  const switches = {
    development, injuries, ...agingSwitches(config, development), ...(injuryRisk === "spot" ? { injuryRisk } : {}),
    ...(healingByAge ? {} : { healingByAge: false }), ...(perContact > 0 ? { perContact } : {}),
    ...(durabilityPerPoint === undefined ? {} : { durabilityPerPoint }),
    ...(keepRecord ? { keepInjuryRecord: true } : {}),
    ...(retirement === "choice" ? { retirement } : {}), ...(freeAgentsRetire ? { freeAgentsRetire } : {}),
    ...(letGoStop ? { letGoStop } : {}), ...(hurtRetire ? { hurtRetire } : {}), ...(dealRates ? { dealRates } : {}),
    ...(snapSharing ? { snapSharing } : {}),
  };
  // What the spot path's injury steps take beyond the charts (AB6): the healing switch, only when off.
  const spotRules = healingByAge ? {} : { healingByAge: false };
  // What either path's injury steps take (AB9 refit, S3): the durability slope, only when not the default.
  const slopeRules = durabilityPerPoint === undefined ? {} : { durabilityPerPoint };

  const week: DayStep = {
    id: `${PLAYER_STEP_PREFIX}week`,
    run: (people, ctx) => {
      const weekEnd = ctx.day.day === 7;
      if (!weekEnd && !((injuries || snapSharing) && ctx.games.length > 0)) return undefined;
      const held: PlayerMemory = people.playerMemory ?? emptyMemory();
      // AB8: the week's regular-season starts, read off the charts the games were played from (before this week's rebuild).
      const memory: PlayerMemory = retirement === "choice" && weekEnd ? countStarts(held, ctx.day, people.teams, ctx.games) : held;
      const reports = participationOf(ctx.games);
      // ADR-097 step 1 (§4.4): this season's contact, for the snap plan's wear term; a new season starts it empty.
      // Counted on every day with games (the game day is the week's last, preseason and playoffs included).
      const snapPlanContact = snapSharing
        ? {
          season: ctx.day.season,
          contact: addContact(held.snapPlanContact?.season === ctx.day.season ? held.snapPlanContact.contact : undefined, reports),
        }
        : undefined;
      const weeks = weekEnd ? playerWeeks(people, ctx, reports, aging) : new Map<string, PlayerWeek>();
      const events: FranchiseEvent[] = [];
      let players = people.players;
      let history = memory.injuries;
      // AB9 refit: each man's injury record, counted in the regular season's weeks only, when it is kept.
      const tally = keepRecord && ctx.day.phase === "REGULAR_SEASON";
      let injuryRecord = memory.injuryRecord;

      if (injuries) {
        const games = [...ctx.games].sort((a, b) => String(a.game.gameId).localeCompare(String(b.game.gameId)));
        for (const g of games) {
          const own = (g.extras as Partial<PlayerGameExtras> | undefined)?.participation ?? [];
          const r = gameInjuries({
            game: g.game.gameId, at: ctx.day, reports: own, players, history, seed: ctx.seed, rules: ctx.rules,
            // AB5: on the spot path, each man's key on his team's chart as it stands at the game.
            ...(injuryRisk === "spot" ? { injuryRisk, teams: people.teams, ...spotRules } : {}),
            ...slopeRules, ...(tally ? { expected: true } : {}),
          });
          players = r.players; history = r.history; events.push(...r.events);
          if (tally) injuryRecord = addToInjuryRecord(injuryRecord, ctx.day.season, r.events, r.expected);
        }
      }
      // The memory as the injury steps leave it: their history, and the injury record where one is kept.
      const injured = (m: PlayerMemory): PlayerMemory => ({
        ...m, injuries: history, ...(injuryRecord === undefined ? {} : { injuryRecord }), ...(snapPlanContact === undefined ? {} : { snapPlanContact }),
      });
      if (!weekEnd) return { people: { ...people, players, playerMemory: { ...injured(memory), switches } }, events };

      if (injuries) {
        // ADR-087 §12.2.1: on the ability path a lasting mark moves what follows the body there (elusiveness and yac too).
        // AB6: on the spot path a concussion leaves its mark (CONCUSSION_MARK).
        const healed = healWeek({
          at: ctx.day, players, history, ...(aging === "ability" ? { follows: ABILITY_FOLLOWS } : {}), ...(injuryRisk === "spot" ? { injuryRisk } : {}),
        });
        players = healed.players; history = healed.history; events.push(...healed.events);
        const drawn = weekInjuries({
          at: ctx.day, rules: ctx.rules, players, weeks, history, seed: ctx.seed,
          // AB5: the week's chart, before this week's rebuild below.
          ...(injuryRisk === "spot" ? { injuryRisk, teams: people.teams, ...spotRules } : {}),
          ...slopeRules, ...(tally ? { expected: true } : {}),
        });
        players = drawn.players; history = drawn.history; events.push(...drawn.events);
        if (tally) injuryRecord = addToInjuryRecord(injuryRecord, ctx.day.season, drawn.events, drawn.expected);
      }
      // ADR-087 §12.3.6 (AB6): each man's contact this week's games, kept on the ability path only.
      const contact = countContact ? addContact(memory.contact, reports) : undefined;
      if (development) {
        // Wear (years) for the men past `free`, only when `perContact` acts; else none, and nothing moves.
        const wear = contact !== undefined && perContact > 0
          ? new Map(Object.entries(contact).map(([id, n]) => [id, wearYears(n, perContact)] as const).filter(([, w]) => w > 0))
          : undefined;
        const grown = developmentWeek({
          players, at: ctx.day, rules: ctx.rules, seed: ctx.seed, weeks, ...agingSwitches(config, development), ...(wear ? { wear } : {}),
        });
        players = grown.players; events.push(...grown.events);
      }
      // ADR-085 step 15 part 2: the week's moves on and off injured reserve and its signings, before the chart.
      // ADR-105 §4.1: or, without injured reserve, the holdouts back on the 53 (nobody without the camp stances).
      let moved: LeaguePeople = { ...people, players };
      const r = config.rosterMoves ? config.rosterMoves(moved, ctx) : comebackWeek(moved, ctx, config.unfilled, config.weeklyPay);
      if (r) { moved = r.people; events.push(...r.events); }
      const hopes = config.lineupHopes !== false && moved.coaching && ctx.day.phase === "REGULAR_SEASON"
        ? lineupHopes({
          world: moved.coaching.world, state: ctx.state, season: ctx.season, week: ctx.day.week, seed: ctx.seed, teamCount: moved.teams.length,
          ...(config.ownerTeam ? { ownerTeam: config.ownerTeam } : {}),
        })
        : undefined;
      // ADR-105 §4: the men a camp stance keeps off the chart this week (none without the stances), and §5: the men
      // their head coach promised playing time after a trade request's talk (none without the requests).
      const out = offChartForStances(moved, ctx.day, ctx.rules);
      const promised = promisedPlayingTime(moved);
      const depth = depthChartWeek({
        at: ctx.day, rules: ctx.rules, seed: ctx.seed, teams: moved.teams, players: moved.players,
        ...(hopes ? { hopes } : {}), ...(out ? { out } : {}), ...(promised ? { promised } : {}),
        ...(moved.staff ? { staff: moved.staff } : {}),
        memory: { ...injured(memory), ...(contact === undefined ? {} : { contact }) }, reports,
        ...(config.ownerTeam ? { ownerTeam: config.ownerTeam } : {}),
      });
      events.push(...depth.events);
      // ADR-097 step 1: the week's snap plans, from the chart just set; replaced each week, never read by the game.
      const snapPlans = snapSharing
        ? snapPlanWeek({
          at: ctx.day, seed: ctx.seed, teams: depth.teams, players: depth.players, memory: depth.memory,
          ...(moved.staff ? { staff: moved.staff } : {}), ...(config.ownerTeam ? { ownerTeam: config.ownerTeam } : {}),
        })
        : undefined;
      let next: LeaguePeople = {
        ...moved, teams: depth.teams, players: depth.players,
        playerMemory: { ...depth.memory, switches, ...(snapPlans ? { snapPlans } : {}), ...(snapPlanContact ? { snapPlanContact } : {}) },
      };
      if (config.unfilled && !config.rosterMoves) {
        const signed = emergencySignings(next, ctx.day, config.unfilled, {
          seed: ctx.seed, playing: teamsPlayingNextWeek(ctx, next.teams), rules: ctx.rules, serving: servingMen(next, ctx.state),
          ...(config.cap ? { cap: config.cap } : {}),
          ...(config.medicalRead ? { medicalRead: config.medicalRead } : {}),
          ...(config.lowestPrice ? { lowestPrice: config.lowestPrice } : {}), ...(config.weeklyPay ? { weeklyPay: true } : {}),
        });
        next = signed.people; events.push(...signed.events);
      }
      return { people: next, events };
    },
  };

  // AB8: retiring by his own choice on the three days (`retirement.ts`), only with `retirement: "choice"`.
  const retire: DayStep = {
    id: `${PLAYER_STEP_PREFIX}retire`,
    run: (people, ctx) => {
      const timing = ownMoment(ctx.day);
      if (timing === undefined) return undefined;
      // ADR-105 §7: who stops leans on his football identity and his mood, and on a retirement watch (none without it).
      const push = stopPushes(people);
      const r = ownRetirements({
        people, at: ctx.day, timing, seed: ctx.seed, rules: ctx.rules, cap: config.cap ?? flatCap(ctx.rules), ...(freeAgentsRetire ? { freeAgents: true } : {}),
        ...(letGoStop ? { letGoStop: true } : {}), ...(hurtRetire ? { hurtRetire: true } : {}), ...(dealRates ? { dealRates: true } : {}),
        ...(push ? { push } : {}), ...(config.seasonRoom === true ? { filedAfterJune1: true } : {}),
      });
      return { people: { ...r.people, playerMemory: { ...(r.people.playerMemory ?? emptyMemory()), switches } }, events: r.events };
    },
  };

  const unsigned: DayStep = {
    id: `${PLAYER_STEP_PREFIX}unsigned`,
    run: (people, ctx) => {
      const memory = people.playerMemory ?? emptyMemory();
      if (people.freeAgents.length === 0 && Object.keys(memory.unsignedSince).length === 0) return undefined;
      const r = unsignedDay({ at: ctx.day, rules: ctx.rules, seed: ctx.seed, players: people.players, freeAgents: people.freeAgents, memory });
      return { people: { ...people, players: r.players, freeAgents: r.freeAgents, playerMemory: { ...r.memory, switches } }, events: r.events };
    },
  };

  // ADR-086 §16 (amended 2026-12-19): the side check on the days between the weeks' last days, last.
  const side = config.unfilled ? [sideCheckStep(config.unfilled, config, false)] : [];
  const telling = tellingStep(`${PLAYER_STEP_PREFIX}orders`);
  return retirement === "choice" ? [telling, week, retire, unsigned, ...side] : [telling, week, unsigned, ...side];
}

