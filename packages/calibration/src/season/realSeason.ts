/**
 * A WHOLE SEASON THROUGH THE REAL SIM (season shell S7; ADR-078 R1).
 *
 * Franchise runs the season but may not import the engine, so it asks "who won?" through a
 * `GameResolver`. This file is the real one: each scheduled game is played by `runOneGame`, the
 * same path every batch uses, on the flat league's rosters.
 *
 * R1 permits calibration → franchise for exactly: the league builder, `buildSchedule`,
 * `computeStandings`, `seedPlayoffs`, `runSeason` and the `GameResolver` type
 * (`test/seasonSurface.test.ts` holds us to it).
 *
 * It only READS the sim: no tunable, caller default or seed path is touched. (ADR-089 step 0: a
 * measurement arm may pass tunables or the mirror through `game`, and watch each game with
 * `onGame`; with both absent, every game is played as before.)
 *
 * Rosters (ADR-079): by default each team plays with its own made-up squad from
 * `buildGeneratedLeague`. With `rosters: "flat"`, team i of the franchise league plays with team
 * i of the flat league instead (every attribute 60): equal teams, results close to coin flips.
 * With `rosters: "standin"`, the teams are the real NFL's stand-ins from a league file (ADR-088).
 *
 * Players (ADR-087 §10): with `players` switched on (development, injuries or both), franchise's
 * players' steps run in the walk, the season runs through the offseason (`through: "YEAR"`), and
 * the resolver plays each game with the league's people as they are that day: hurt players sit,
 * those playing hurt take the field with their penalties off this game's copies of their ratings,
 * and each result comes back with the who-played report (`participation.ts`). Teams that cannot
 * field a side call up a player from their own practice squad (the stand-ins'; the generated
 * league has none yet), and failing that sign from a pool of street free agents made at the start
 * (`reservePool`). Both switches off, nothing here changes: the same resolver, rosters and walk as
 * before.
 *
 * The stand-in league with a switch on plays the league file's own season (`standInSeason`), with
 * each player's starting development read only for the switch that uses it (`buildStandInLeague`).
 *
 * Officials (ADR-093 step 1): with `officiating`, the league's 17 crews are made for a new league
 * (`{ kind: "NEW" }`) or carried on as a save holds them (`STANDING`, the choice `officiatingFor`
 * makes for the season command), each game the save gave a crew keeping it, and the run hands them
 * back on `run.officiating`. Absent, there are no crews, as before: a calibration batch, the pocket's
 * corpora and a save from before crews play without them. No game reads a crew until step 2, so
 * neither resolver hands one to the engine, and until then a season game's record shows no crew,
 * whatever the save holds. The stand-in league's crews are its league file's, copies of the real
 * crews (step 1b): `officiatingFor` stands them in the file's season or carries them one winter into
 * the next, and for a stand-in league whose file has its own crews `runRealSeason` refuses new ones,
 * and standing ones at a season's start in any season but the file's, whoever chose the season
 * (review TD5); a season carried on from a save keeps the crews it has.
 */
import {
  clampRating, DEFAULT_LEAGUE_RULES, teamId,
  type CalendarStamp, type FranchiseEventEnvelope, type GameResult, type LeagueRules, type PlayerState, type RatedLeague, type SaveFile,
  type ScheduledGame, type SeasonRecord, type SeasonSchedule, type SeasonState, type StaffState, type Team, type TeamId,
} from "@ff/contracts";
import type { GameSnapshot, GameSummary, Tunables } from "@ff/engine";
import { buildLeague, runSeason, type GameResolver, type League, type SeasonRun } from "@ff/franchise";
import type { CallerVersion } from "../caller/anticipate.js";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../caller/frozenTendencies.js";
import { runOneGame } from "../harness/runGame.js";
import type { SimGameObservation } from "../metrics/collect.js";
import type { PlayerOverride } from "../pocket/ratingOverride.js";
import { buildFixture, type GameFixture } from "../harness/schedule.js";
import { buildFlatLeague } from "../league/flat.js";
import type { AnyProvenancedLeague } from "../league/provenance.js";
import { canPlay, fullStrength, indexLeague, type LeagueIndex, type WeekRoster } from "../league/snapshot.js";
import { buildGeneratedLeague, type GeneratedLeague } from "./generatedLeague.js";
import { unfilledPosition } from "./lineup.js";
import { participationFrom } from "./participation.js";
import type { AgingSwitches } from "./agingFlags.js";
import { buildStandInLeague, standInSeason, type readStandInFile, type StandInLeague } from "./standInLeague.js";

/** The league's people as `runSeason` carries them (ADR-086 §2), read off the resolver's type. */
export type SeasonPeople = NonNullable<Parameters<GameResolver>[2]>;
/** ADR-093 step 1: the league's crews as `runSeason` takes them, read off its input (ADR-078 R1). */
export type SeasonOfficiatingInput = NonNullable<Parameters<typeof runSeason>[0]["officiating"]>;

/**
 * ADR-093 step 1: the crews a season command run starts with. The choice lives here, where a test
 * reaches it, because the season command runs on import and exports nothing.
 *  - no save (a new league): `{ kind: "NEW" }`, its 17 crews made from the world seed;
 *  - a save with crews: `{ kind: "STANDING", crews, assignments }`, from its `world.officiating`, so
 *    each game the save gave a crew keeps it;
 *  - a save from before crews: `undefined`, and the season plays on without them.
 *
 * Step 1b (§16 A11): `standIn` is a stand-in league file and the season the run plays (the one
 * `seasonToPlay` gives). A file with crews, the copies of the real crews, plays them: in the file's
 * season s, as they stand (`STANDING` with no game given one yet; franchise draws every week from
 * the run's seed); in s + 1, carried one winter (`CARRY` from s, franchise's carry on the run's
 * seed); any other season is refused, since neither fits it and new crews would replace the copies.
 * A file without crews gives `NEW`, as before. A save holds its own crews, so a save and a file
 * together are refused.
 */
export function officiatingFor(
  save: Pick<SaveFile, "world"> | undefined,
  standIn?: { readonly file: Pick<ReturnType<typeof readStandInFile>, "officiating">; readonly season: number },
): SeasonOfficiatingInput | undefined {
  if (save !== undefined) {
    if (standIn !== undefined) throw new Error("officiatingFor: a save holds its own crews; a stand-in league file's are for a new league");
    const slot = save.world.officiating;
    return slot === undefined ? undefined : { kind: "STANDING", crews: slot.crews, assignments: slot.assignments };
  }
  const block = standIn?.file.officiating;
  if (standIn === undefined || block === undefined) return { kind: "NEW" };
  const s = block.season;
  if (standIn.season === s) return { kind: "STANDING", crews: block.crews, assignments: [] };
  if (standIn.season === s + 1) return { kind: "CARRY", from: { season: s, crews: block.crews, assignments: [] } };
  throw new Error(`the stand-in league's crews stand in ${s} (its league file's officials): a season with them plays ${s}, ` +
    `or ${s + 1} with them carried one winter, not ${standIn.season}; drop --season, or give ${s} or ${s + 1}`);
}

/**
 * Step 1b (plan-v2 §6.4): the season command's one line on the stand-in league's crews, for the crews
 * `officiatingFor` gave its run: carried one winter from the file's season into the run's, or as they
 * stand in the run's. None for a file without crews, or a run without them. It lives here, where a
 * test reaches it, as `officiatingFor` does (review TD5); the command only prints it.
 */
export function standInOfficialsLine(
  file: Pick<ReturnType<typeof readStandInFile>, "officiating"> | undefined,
  officiating: SeasonOfficiatingInput | undefined,
  season: number,
): string | undefined {
  const fileCrews = file?.officiating;
  if (fileCrews !== undefined && officiating !== undefined) {
    const which = officiating.kind === "CARRY" ? `carried one winter from ${fileCrews.season} into ${season}` : `as they stand in ${season}`;
    return `Officials: the league file's ${fileCrews.crews.length} crews, copies of the real crews, ${which}`;
  }
  return undefined;
}

/**
 * The players' switches (ADR-087 §9), with the aging options (§12.1, AB3; `agingFlags.ts`), which act
 * only with development on and `aging: "ability"`. They go everywhere the switches go: to franchise's
 * players' steps, to the stand-in loader (`buildStandInLeague`, whose `forSwitches` keeps each man's
 * fade shifts only with development on and `aging: "ability"`), and to the generator for the made-up
 * league, the reserve pool and the walk's draft classes, which draw the shifts (and, from AB4, §12.5's
 * ages) only then. `injuryRisk` (AB5) goes with them to franchise's steps, which play it only with
 * injuries on, and so do AB6's `healingByAge` and `perContact`, which act only on the spot path, the
 * AB9 refit's `durabilityPerPoint` (S3) and `keepInjuryRecord` (the injury record), which act with
 * injuries on, on either path, and `retirement` (AB8), which the steps play with either switch on.
 */
export interface PlayerSwitches extends AgingSwitches {
  readonly development?: boolean;
  readonly injuries?: boolean;
  /** ADR-094 §9: each computer head coach's read of his hopes moves his lineup (on by default; `false` turns it off). */
  readonly lineupHopes?: boolean;
  /** ADR-097 step 1: the players' steps work out each team's weekly snap plan and keep it in the memory. Nothing in the game reads it. Absent or false: none. */
  readonly snapSharing?: boolean;
  /**
   * ADR-102 step 3: the players' personality (franchise's `personality` steps: weekly mood, the locker room,
   * the coaches' acceptance, and the sheets read by the carousel), with development or injuries on; the
   * stand-ins then play the volatility `standin-personality` leaned (`StandInSwitches.personality`). Absent
   * or false: none, and the run is as before.
   */
  readonly personality?: boolean;
  /**
   * ADR-105 step 1, with `personality`: the weekly mood keeps moving out of the season, through the offseason,
   * camp and the preseason (franchise's `personality.offseason`, §9). Absent or false: moods hold out of the
   * season, as before.
   */
  readonly offseasonMood?: boolean;
  /**
   * ADR-105 step 2, with `personality`: camp's holdouts and hold-ins, and holdouts that go on into the season
   * (franchise's `personality.holdouts`, §4, §4.1). They need contracts and the league year, which only the cap
   * check's walk plays (`runCapCheck`), so the season runner refuses them. Absent or false: none, as before.
   */
  readonly holdouts?: boolean;
  /**
   * ADR-105 step 3, with `personality`: trade requests (franchise's `personality.requests`, §5). His team shops a
   * man it agrees to move through the trade market, which only the cap check's walk plays (`runCapCheck`), so the
   * season runner refuses them. Absent or false: none, as before.
   */
  readonly tradeRequests?: boolean;
  /**
   * ADR-105 step 4, with `personality` and `injuries`: rehab plans and rifts (franchise's `personality.rehab`, §6):
   * a man out four weeks or more chooses whose plan he follows, and his head coach agrees to his own way or insists
   * on the team's doctors'. Absent or false: none, as before.
   */
  readonly rehabPlans?: boolean;
  /**
   * ADR-105 step 5, with `personality` and `retirement: "choice"`: who stops leans on his football identity and his
   * mood, as many as before, and men are heard thinking about retiring (franchise's `personality.retirement`, §7).
   * Absent or false: none, as before.
   */
  readonly retirementWatch?: boolean;
  /**
   * ADR-105 step 6 (§8), with `personality`: each man weighs an offer by his whole sheet, what the team itself is to him
   * beside its terms, and a team calls sooner a free agent it has ties to (franchise's `personality.signings`). Contract
   * talks and free agency are the league year's, which only the cap check's walk plays (`runCapCheck`), so the season runner
   * refuses it. Absent or false: none, as before.
   */
  readonly wholeSheet?: boolean;
  /**
   * ADR-105 step 6 (§8), with `personality`: each GM weighs every man of the league by the character tolerances he weighs
   * the draft's prospects by (franchise's `personality.tolerances`), in the league year's moves and the trade market's,
   * which only the cap check's walk plays (`runCapCheck`), so the season runner refuses it. Absent or false: none, as before.
   */
  readonly gmTolerances?: boolean;
  /**
   * ADR-105 step 7 (§10.1), with `personality`: a unit's leaders may go to their head coach about its coordinator, who
   * gives him up or backs him, and head coaches may let coordinators go in season (franchise's `personality.complaints`).
   * Absent or false: none, as before.
   */
  readonly unitComplaints?: boolean;
  /**
   * ADR-105 step 8 (§10.2), with `personality`: hands-on presidents step in themselves (franchise's
   * `personality.presidentsHand`): over a star's camp talks (with `holdouts`), a free agent their GM passed on and a trade,
   * which only the cap check's walk plays, and for the interim head coach when one goes in season. Absent or false: none, as before.
   */
  readonly presidentsHand?: boolean;
  /**
   * ADR-105 step 10 (§11), with `personality`: off-field marks, suspensions, his team's answer and the public's
   * (franchise's `personality.offField`). Absent or false: none, as before.
   */
  readonly offField?: boolean;
}

/** The aging options of these switches, to hand on; empty at the defaults (so nothing new is passed). */
export function agingOf(s: PlayerSwitches | undefined): AgingSwitches {
  if (s === undefined) return {};
  return {
    ...(s.aging === undefined ? {} : { aging: s.aging }),
    ...(s.abilityCurves === undefined ? {} : { abilityCurves: s.abilityCurves }),
    ...(s.techniqueKnee === undefined ? {} : { techniqueKnee: s.techniqueKnee }),
    ...(s.smartsSnaps === undefined ? {} : { smartsSnaps: s.smartsSnaps }),
    ...(s.injuryRisk === undefined ? {} : { injuryRisk: s.injuryRisk }),
    ...(s.healingByAge === undefined ? {} : { healingByAge: s.healingByAge }),
    ...(s.perContact === undefined ? {} : { perContact: s.perContact }),
    ...(s.durabilityPerPoint === undefined ? {} : { durabilityPerPoint: s.durabilityPerPoint }),
    ...(s.keepInjuryRecord === undefined ? {} : { keepInjuryRecord: s.keepInjuryRecord }),
    ...(s.retirement === undefined ? {} : { retirement: s.retirement }),
    ...(s.freeAgentsRetire === undefined ? {} : { freeAgentsRetire: s.freeAgentsRetire }),
    ...(s.letGoStop === undefined ? {} : { letGoStop: s.letGoStop }),
    ...(s.hurtRetire === undefined ? {} : { hurtRetire: s.hurtRetire }),
    ...(s.dealRates === undefined ? {} : { dealRates: s.dealRates }),
    ...(s.growth === undefined ? {} : { growth: s.growth }),
  };
}

/**
 * ADR-087 §12.13: does the growth curve act under these switches (development on, the ability path,
 * `growth: "curve"`)? Then the resolver counts every rating rolled (G2) and the meeting reads the
 * typical man's growth; otherwise neither, so a run without the curve passes what it did before.
 */
export function growthCurveOn(s: PlayerSwitches | undefined): boolean {
  return s?.development === true && s.aging === "ability" && s.growth === "curve";
}
const switchedOn = (s: PlayerSwitches | undefined): boolean => s?.development === true || s?.injuries === true;

/**
 * ADR-089 step 0: sees each game as the season plays it, with the snapshot it was played on (the
 * observation carries none, and with injuries on a game's ratings are that day's). Watches only,
 * like `onEvent`: what it returns is ignored. It must not mutate its arguments. The resolvers call
 * it after the game's result (and, with the players' switches on, its who-played report) is taken,
 * so a watcher that did mutate the observation could not change what the season keeps; the
 * snapshot's player records may be the league's own, and are not copied for it.
 */
export type SeasonGameWatcher = (observation: SimGameObservation, game: ScheduledGame, snapshot: GameSnapshot) => void;

/**
 * ADR-089 step 0: what each game of the season is played with, passed through to `runOneGame`.
 * Measurement arms only (the pocket fix's benches and its M5 mirror guard). Absent, every game is
 * played exactly as before.
 */
export interface SeasonGamePassThrough {
  readonly tunables?: Tunables;
  /** ADR-089 M5 measurement arms only — see `RunGameInput.mirror`. */
  readonly mirror?: boolean;
  /** ADR-089 step-4 probes only (a trait grant since step 7): see `RunGameInput.ratings`. */
  readonly ratings?: readonly PlayerOverride[];
}

export interface RealSimOptions {
  readonly callerVersion?: CallerVersion;
  readonly rules?: LeagueRules;
  /**
   * The rated league whose teams play: its team ids must be the franchise league's. Absent, the
   * flat league stands in, team i for team i.
   */
  readonly rated?: AnyProvenancedLeague;
  /** ADR-089 step 0: see `SeasonGameWatcher`. */
  readonly onGame?: SeasonGameWatcher;
  /** ADR-089 step 0: see `SeasonGamePassThrough`. */
  readonly game?: SeasonGamePassThrough;
}

/** `runOneGame`'s fields for a pass-through, written only where given (absent is today's game). */
function passThrough(game: SeasonGamePassThrough | undefined): { readonly tunables?: Tunables; readonly mirror?: boolean; readonly ratings?: readonly PlayerOverride[] } {
  return {
    ...(game?.tunables === undefined ? {} : { tunables: game.tunables }),
    ...(game?.mirror === undefined ? {} : { mirror: game.mirror }),
    ...(game?.ratings === undefined ? {} : { ratings: game.ratings }),
  };
}

/** The engine's week for a scheduled game: playoff weeks follow the regular season's. */
function simWeek(game: ScheduledGame, rules: LeagueRules): number {
  return game.at.phase === "REGULAR_SEASON" ? game.at.week : rules.weeksPerSeason + game.at.week;
}

/** Always a plain result (a `GameResolver` may also hand back extras; this one has none). */
export function realSimResolver(league: League, opts: RealSimOptions = {}): (game: ScheduledGame, seed: string) => GameResult {
  const rules = opts.rules ?? DEFAULT_LEAGUE_RULES;
  const index = indexLeague(opts.rated ?? buildFlatLeague({ teams: league.teams.length }));
  const ratedIds = index.teamIds();
  if (opts.rated !== undefined) {
    const missing = league.teams.filter((t) => !index.teams.has(String(t.id)));
    if (missing.length > 0) throw new Error(`realSimResolver: rated league ${index.league.id} has no team ${String(missing[0]!.id)}`);
  }
  const toRated = new Map<string, TeamId>(
    league.teams.map((t, i) => [String(t.id), opts.rated === undefined ? ratedIds[i]! : t.id]),
  );
  const ratedOf = (t: TeamId): TeamId => {
    const f = toRated.get(String(t));
    if (f === undefined) throw new Error(`realSimResolver: team ${String(t)} is not in this league`);
    return f;
  };

  return (game, seed): GameResult => {
    const week = simWeek(game, rules);
    const home = ratedOf(game.home);
    const away = ratedOf(game.away);
    const fixture: GameFixture = {
      season: game.season,
      week,
      home,
      away,
      homeRoster: fullStrength(index.teams.get(String(home))!, game.season, week),
      awayRoster: fullStrength(index.teams.get(String(away))!, game.season, week),
      replay: 0,
    };
    const built = buildFixture(index, fixture);
    const { observation } = runOneGame({
      built,
      seed,
      tendencies: FROZEN_TENDENCIES,
      fourthDown: FROZEN_FOURTH_DOWN,
      ...(opts.callerVersion === undefined ? {} : { callerVersion: opts.callerVersion }),
      ...passThrough(opts.game),
    });
    // The result first, then the watcher (review NPC-N2): nothing the watcher does reaches it.
    const result = resultOf(game, seed, observation.summary);
    opts.onGame?.(observation, game, built.snapshot);
    return result;
  };
}

function resultOf(game: ScheduledGame, seed: string, s: GameSummary): GameResult {
  return {
    gameId: game.gameId,
    home: game.home,
    away: game.away,
    homeScore: s.score.home,
    awayScore: s.score.away,
    reason: s.finalReason,
    seed,
    // ADR-082 N2: the stories read how the game unfolded; the sim already kept it.
    periods: s.periods.map((p, i) => ({ period: i + 1, home: p.home, away: p.away })),
  };
}

/** A player playing hurt, for one game: his penalties taken off a copy of his ratings (ADR-087 §5.3). */
function asFielded(p: PlayerState): PlayerState {
  const penalty = p.condition.injury?.playable ? p.condition.injury.inGamePenalty : undefined;
  if (penalty === undefined) return p;
  const values = { ...p.attributes.values };
  for (const [attr, delta] of Object.entries(penalty)) {
    const was = values[attr];
    if (was !== undefined && delta !== undefined) values[attr] = clampRating(was + delta);
  }
  return { ...p, attributes: { ...p.attributes, values } };
}

/**
 * ADR-087 §10: the resolver for a season with the players' switches on. It plays each game with
 * the people `runSeason` hands it (their rosters, depth charts and ratings that day), sits players
 * who cannot play, fields the ones playing hurt with their penalties, and returns the who-played
 * report beside the result.
 */
export function peopleResolver(rated: AnyProvenancedLeague, opts: Omit<RealSimOptions, "rated"> & { readonly uses?: boolean } = {}): GameResolver {
  const rules = opts.rules ?? DEFAULT_LEAGUE_RULES;
  return (game, seed, people) => {
    if (people === undefined) throw new Error("peopleResolver: the season hands its people to the resolver, and none came");
    const week = simWeek(game, rules);
    const teams = new Map(people.teams.map((t) => [String(t.id), t]));
    const players = new Map(people.players.map((p) => [String(p.bio.id), p]));
    const roster = (id: TeamId): WeekRoster => {
      const team = teams.get(String(id));
      if (team === undefined) throw new Error(`peopleResolver: team ${String(id)} is not in the season's people`);
      const available = new Set(team.roster.map(String).filter((pid) => { const p = players.get(pid); return p !== undefined && canPlay(p); }));
      return { team: team.id, season: game.season, week, available, source: "SEASON_AVAILABILITY", unavailableCount: team.roster.length - available.size };
    };
    const homeRoster = roster(game.home);
    const awayRoster = roster(game.away);
    const fielded = new Map(players);
    for (const r of [homeRoster, awayRoster]) for (const pid of r.available) fielded.set(pid, asFielded(players.get(pid)!));
    const index: LeagueIndex = { league: rated, teams, players: fielded, teamIds: () => people.teams.map((t) => t.id) };
    const built = buildFixture(index, { season: game.season, week, home: game.home, away: game.away, homeRoster, awayRoster, replay: 0 });
    const { observation } = runOneGame({
      built,
      seed,
      tendencies: FROZEN_TENDENCIES,
      fourthDown: FROZEN_FOURTH_DOWN,
      ...(opts.callerVersion === undefined ? {} : { callerVersion: opts.callerVersion }),
      ...passThrough(opts.game),
    });
    // The result and the who-played report first, then the watcher (review NPC-N2): the report
    // feeds development and injuries, and so later games, and nothing the watcher does reaches it.
    const counted = opts.uses === true ? { uses: true } : {};
    const resolved = { result: resultOf(game, seed, observation.summary), extras: { participation: participationFrom(observation.events, built.snapshot, counted) } };
    opts.onGame?.(observation, game, built.snapshot);
    return resolved;
  };
}

/** How many reserve teams' worth of street free agents a season with the switches on starts with. */
export const RESERVE_TEAMS = 3;

/**
 * The street free agents a season with the players' switches on starts with (ADR-087 §10), until
 * the cap thread's pool fills `freeAgents`: `RESERVE_TEAMS` made-up squads from the world seed's own
 * reserve stream, less each position's best man where the squad has a backup behind him (backups,
 * not starters, are who is left unsigned in-season; a squad's lone kicker, punter or long snapper
 * stays, so the street has specialists). CHOSEN. Their ids (`p:FA1:…`) cannot meet the league's
 * (`p:T01:…`).
 */
export function reservePool(league: League, season: number, development: boolean, aging?: "position" | "ability"): PlayerState[] {
  const stubs: Team[] = league.teams.slice(0, RESERVE_TEAMS).map((t, i) => ({ ...t, id: teamId(`FA${i + 1}`), roster: [], depthChart: {} }));
  const made = buildGeneratedLeague({ ...league, seed: `${league.seed}/free-agents`, teams: stubs }, { season, development, ...(aging === undefined ? {} : { aging }) });
  const best = new Set(made.league.teams.flatMap((t) => Object.values(t.depthChart).filter((ids) => (ids?.length ?? 0) > 1).map((ids) => String(ids![0]))));
  return made.league.players.filter((p) => !best.has(String(p.bio.id))).map(({ teamId: _team, ...p }) => p);
}

export type SeasonRosters = "generated" | "flat" | "standin";

/** The season a run plays when none is given (stand-ins with a switch on play their file's own). */
export const DEFAULT_SEASON = 2027;

export interface RealSeasonInput {
  readonly seed: string;
  /** Absent: `DEFAULT_SEASON`, or with stand-ins and a switch on, the league file's season (any other is refused). */
  readonly season?: number;
  readonly callerVersion?: CallerVersion;
  /** A league read from a save; built from `seed` when absent. */
  readonly league?: League;
  readonly rules?: LeagueRules;
  /** Save and load: stop after this day, or carry on from a saved season. */
  readonly stopAfter?: CalendarStamp;
  readonly resumeFrom?: SeasonState;
  /**
   * ADR-093 step 1: the league's crews. `{ kind: "NEW" }` makes a new league's 17; a save's crews
   * carry on as they stand (`STANDING`, see `officiatingFor`), each game keeping its crew. The run
   * hands them back on `run.officiating`. Absent: no crews, as before (a calibration batch, the
   * pocket's corpora, a save from before crews). No game reads a crew until step 2, so neither
   * resolver hands one to the engine. A stand-in league whose file has crews plays them
   * (`officiatingFor`, step 1b), so `{ kind: "NEW" }` is refused for it, and so is `STANDING` at a
   * season's start in any season but the file's (the next season takes them carried in;
   * `officiatingFor` refuses any other). A season carried on (`resumeFrom`) keeps the crews it has.
   */
  readonly officiating?: SeasonOfficiatingInput;
  /** Whose players play: each team's own made-up squad (default), or the flat league's. */
  readonly rosters?: SeasonRosters;
  /** With `rosters: "standin"`: the parsed league file (ADR-088 R5). */
  readonly standIn?: ReturnType<typeof readStandInFile>;
  /** Team-strength spread for generated squads (ADR-079 Q2; tuned in R5). */
  readonly teamStrengthSd?: number;
  /** Sees each event as the season plays (the season command's headlines, ADR-082 R2). Watches only. */
  readonly onEvent?: (envelope: FranchiseEventEnvelope, schedule: SeasonSchedule) => void;
  /**
   * Sees the squads as the season's first day finds them, before anything plays (ADR-100 step 3: the news desk's cards).
   * A season carried on from a save sees them too, as they started, since its events come again from day one. Watches only.
   */
  readonly onStart?: (squads: Pick<RatedLeague, "teams" | "players">) => void;
  /** ADR-087: growth and aging, injuries, or both. Absent or both off, the season is today's. */
  readonly players?: PlayerSwitches;
  /**
   * With `players`: the team a person coaches. His staff sets his depth chart, with even leanings and
   * no quick hook; where there are coaches, his coordinators and GM hold a view of him, the computer
   * fires nobody on his team and sets no course for it. It is not kept in a save: a season carried on
   * from one has to be told again.
   */
  readonly userTeam?: TeamId;
  /** With `players`: the coaches (their coordinators teach, their head coaches set the depth charts). */
  readonly staff?: readonly StaffState[];
  /**
   * With `players`: the whole coaching world and its views (ADR-084 step 1). The coaches then change
   * after the playoffs (the carousel) and their views drift week by week; `staff` is read from it.
   */
  readonly coaching?: SeasonPeople["coaching"];
  /**
   * With `players`, carrying on from a save (S1): the people as the save left them, the players'
   * steps' events up to its day, and that day, so no day's steps run twice.
   */
  readonly resume?: { readonly people: SeasonPeople; readonly events: readonly FranchiseEventEnvelope[]; readonly through: CalendarStamp };
  /** ADR-096 step 2: with `players`, the fans' and media's mood in the walk. Absent or false: none. */
  readonly mood?: boolean;
  /** ADR-089 step 0: sees each game with its snapshot. Watches only, like `onEvent`. See `SeasonGameWatcher`. */
  readonly onGame?: SeasonGameWatcher;
  /** ADR-089 step 0: passed through to every game. Measurement arms only. See `SeasonGamePassThrough`. */
  readonly game?: SeasonGamePassThrough;
  /**
   * ADR-100 S2: the seasons a save has recorded (its `history.seasons`). A save made after this
   * season's champion was decided has its record, which the run sends again unchanged (`runSeason`).
   */
  readonly recorded?: readonly SeasonRecord[];
}

/**
 * The season a run plays: with the stand-ins, `standInSeason`'s rule (the league file's own with a
 * player switch on, any other asked for refused); otherwise as asked, or `DEFAULT_SEASON`. The season
 * command works it out with this before the run, for the coaches and the stop day, so the three agree.
 */
export function seasonToPlay(input: Pick<RealSeasonInput, "rosters" | "standIn" | "players" | "season">): number {
  if ((input.rosters ?? "generated") !== "standin") return input.season ?? DEFAULT_SEASON;
  if (input.standIn === undefined) throw new Error("runRealSeason: rosters \"standin\" needs the league file (standIn)");
  return standInSeason(input.standIn, input.players, input.season, DEFAULT_SEASON);
}

/**
 * Build the fictional league from `seed` (or take a saved one) and play its season through the
 * real sim. Generated squads are rebuilt from the league's seed and the season, so a loaded save
 * gets the same players it was saved with.
 */
export function runRealSeason(input: RealSeasonInput): { league: League; rated?: GeneratedLeague | StandInLeague; run: SeasonRun } {
  const base = input.league ?? buildLeague(input.seed);
  const rules = input.rules ?? DEFAULT_LEAGUE_RULES;
  const rosters = input.rosters ?? "generated";
  const switched = switchedOn(input.players);
  if (switched && rosters === "flat") throw new Error("runRealSeason: development and injuries need squads; the flat league has none");
  const season = seasonToPlay({ ...input, rosters });
  // ADR-093 step 1b: the stand-in league's crews are its file's copies; drawn ones would quietly replace them.
  if (rosters === "standin" && input.standIn?.officiating !== undefined && input.officiating?.kind === "NEW") {
    throw new Error("runRealSeason: the stand-in league's crews are its league file's (officiatingFor); new crews are for a league without them");
  }
  // They stand only in the file's season: standing in another, they would play it uncarried. Refused
  // here, where every caller passes, not only by the season command's choice of season (review TD5).
  // A CARRY names the season it carries from, and franchise checks that. The check is at a season's
  // start: a season carried on from a save (`resumeFrom`) keeps the crews it has, as franchise takes
  // them, each saved game's crew checked against its week's draw.
  const fileCrewsSeason = rosters === "standin" ? input.standIn?.officiating?.season : undefined;
  if (fileCrewsSeason !== undefined && input.officiating?.kind === "STANDING" && season !== fileCrewsSeason && input.resumeFrom === undefined) {
    throw new Error(`runRealSeason: the stand-in league's crews stand only in ${fileCrewsSeason}, its league file's season, ` +
      `not in ${season} (officiatingFor carries them into ${fileCrewsSeason + 1})`);
  }
  if (input.resume !== undefined && !switched) throw new Error("runRealSeason: carrying on a season's people needs the players' switches");
  if (input.userTeam !== undefined && !switched) throw new Error("runRealSeason: a user team needs the players' switches (--development or --injuries)");
  if (input.userTeam !== undefined && !base.teams.some((t) => t.id === input.userTeam)) {
    throw new Error(`runRealSeason: the user team ${String(input.userTeam)} is not in this league`);
  }
  if (input.mood && !switched) throw new Error("runRealSeason: mood needs the players' switches (--development or --injuries)");
  if (input.players?.personality === true && !switched) throw new Error("runRealSeason: personality needs the players' switches (--development or --injuries)");
  if (input.players?.offseasonMood === true && input.players.personality !== true) throw new Error("runRealSeason: mood out of the season needs personality (--personality)");
  if (input.players?.holdouts === true) throw new Error("runRealSeason: camp stances (holdouts) need contracts and the league year, which the cap check's walk plays");
  if (input.players?.tradeRequests === true) throw new Error("runRealSeason: trade requests need the trade market, which the cap check's walk plays");
  if (input.players?.wholeSheet === true) throw new Error("runRealSeason: signings by the whole sheet need contracts and the league year, which the cap check's walk plays");
  if (input.players?.gmTolerances === true) throw new Error("runRealSeason: the GMs' tolerances outside the draft need contracts and the league year, which the cap check's walk plays");
  if (input.players?.rehabPlans === true && input.players.personality !== true) throw new Error("runRealSeason: rehab plans need personality (--personality)");
  if (input.players?.rehabPlans === true && input.players.injuries !== true) throw new Error("runRealSeason: rehab plans need the players' injuries (--injuries)");
  if (input.players?.unitComplaints === true && input.players.personality !== true) throw new Error("runRealSeason: units' complaints about their coordinators need personality (--personality)");
  if (input.players?.presidentsHand === true && input.players.personality !== true) throw new Error("runRealSeason: the president's hand needs personality (--personality)");
  if (input.players?.offField === true && input.players.personality !== true) throw new Error("runRealSeason: off-field marks need personality (--personality)");
  if (input.players?.retirementWatch === true && input.players.personality !== true) throw new Error("runRealSeason: the retirement watch needs personality (--personality)");
  if (input.players?.retirementWatch === true && input.players.retirement !== "choice") {
    throw new Error("runRealSeason: the retirement watch needs players who retire by their own choice (--retirement choice, or --ability-rules)");
  }
  let league: League = base;
  let rated: GeneratedLeague | StandInLeague | undefined;
  if (rosters === "generated") {
    rated = buildGeneratedLeague(base, {
      season,
      ...(input.teamStrengthSd === undefined ? {} : { teamStrengthSd: input.teamStrengthSd }),
      ...(switched && input.players?.development === true ? { development: true } : {}),
      // ADR-087 AB3, AB4: the fade shifts and §12.5's ages only with development on and aging "ability".
      ...(switched && input.players?.development === true && input.players.aging === "ability" ? { aging: "ability" as const } : {}),
    });
    league = { ...base, teams: rated.league.teams };
  } else if (rosters === "standin") {
    ({ league, rated } = buildStandInLeague(base, input.standIn!, input.players));
  }
  if (rated !== undefined) input.onStart?.(rated.league);
  const caller = input.callerVersion === undefined ? {} : { callerVersion: input.callerVersion };
  // ADR-089 step 0: the watcher and the pass-through, threaded as `caller` is; absent, nothing.
  const games = {
    ...(input.onGame === undefined ? {} : { onGame: input.onGame }),
    ...(input.game === undefined ? {} : { game: input.game }),
  };
  const common = {
    league, season, seed: input.seed, rules,
    ...(input.stopAfter ? { stopAfter: input.stopAfter } : {}),
    ...(input.resumeFrom ? { resumeFrom: input.resumeFrom } : {}),
    // ADR-093 step 1: crews only when asked for, so a season without them is today's run.
    ...(input.officiating ? { officiating: input.officiating } : {}),
    ...(input.onEvent ? { onEvent: input.onEvent } : {}),
    ...(input.recorded ? { recorded: input.recorded } : {}),
  };
  if (!switched || rated === undefined) {
    const resolve = realSimResolver(league, { rules, ...caller, ...games, ...(rated === undefined ? {} : { rated }) });
    return { league, ...(rated === undefined ? {} : { rated }), run: runSeason({ ...common, resolve }) };
  }

  // ADR-087 §10: the players' steps in the walk, through the offseason.
  const squads = rated;
  const development = input.players?.development === true;
  const people: SeasonPeople = input.resume?.people ?? (() => {
    const pool = reservePool(base, season, development, development && input.players?.aging === "ability" ? "ability" : undefined);
    return {
      teams: league.teams,
      players: [...squads.league.players, ...pool],
      picks: [],
      classes: [],
      freeAgents: pool.map((p) => p.bio.id),
      ...(input.coaching ? { staff: input.coaching.world.staff, coaching: input.coaching } : input.staff ? { staff: [...input.staff] } : {}),
    };
  })();
  const user = input.userTeam === undefined ? {} : { context: { userTeam: input.userTeam } };
  const run = runSeason({
    ...common,
    resolve: peopleResolver(squads, { rules, ...caller, ...games, ...(growthCurveOn(input.players) ? { uses: true } : {}) }),
    people,
    through: "YEAR",
    // ADR-081: with the coaches, each team's end-of-season meeting too (before the carousel).
    ...(people.coaching ? { coaching: { ...user }, meeting: { ...user, ...(growthCurveOn(input.players) ? { growth: "curve" as const } : {}) } } : {}),
    players: {
      development,
      injuries: input.players?.injuries === true,
      ...(input.players?.lineupHopes === false ? { lineupHopes: false } : {}),
      ...(input.userTeam === undefined ? {} : { ownerTeam: input.userTeam }),
      unfilled: (team, available, players) => unfilledPosition(squads, team, available, players),
      // ADR-087 §12.1: the aging options, only when given (absent, the steps are as before).
      ...agingOf(input.players),
    },
    ...(input.resume ? { resumeEvents: input.resume.events, stepsDoneThrough: input.resume.through } : {}),
    ...(input.mood ? { mood: {} } : {}),
    // ADR-102 step 3: the weekly mood and the locker room (and the sheets' other readers with them); ADR-105
    // step 1: out of the season too, step 4: rehab plans and rifts, and step 5: the retirement watch, when asked.
    ...(input.players?.personality === true ? {
      personality: {
        ...(input.players.offseasonMood === true ? { offseason: true } : {}), ...(input.players.rehabPlans === true ? { rehab: true } : {}),
        ...(input.players.unitComplaints === true ? { complaints: true } : {}),
        ...(input.players.presidentsHand === true ? { presidentsHand: true } : {}), ...(input.players.offField === true ? { offField: true } : {}),
        ...(input.players.retirementWatch === true ? { retirement: true } : {}),
      },
    } : {}),
  });
  return { league, rated, run };
}
