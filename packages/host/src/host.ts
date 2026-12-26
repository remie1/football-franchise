/**
 * ADR-098 step S1: the game host. It holds one franchise, plays its league a week at a time from
 * the screens' commands, and answers with ready-made views (contracts H1-H2). It plays a season the
 * way the `season` command does, carrying on from an in-memory save after every week, exactly as
 * `--stop-after N --save` then `--load` would (save and load, PR #19), so the host and the command
 * line give the same games for the same seed.
 *
 * S1 plays the made-up league (`buildLeague`): the stand-in league cannot be saved yet (ADR-088 R5,
 * the season command refuses it too). Growth, injuries and mood stay off, as the command's default.
 * The engine rules are `legacy`. Calls (H3) and choices (SET) are answered "not yet" until S4 and S2.
 */
import {
  DEFAULT_LEAGUE_RULES,
  type CalendarStamp,
  type Duty,
  type DutyHolder,
  type GameId,
  type GameView,
  type HostCommand,
  type HostReply,
  type NewFranchise,
  type SaveFile,
  type TeamId,
} from "@ff/contracts";
import {
  DEFAULT_CALLER_VERSION,
  LEGACY_RULES,
  officiatingFor,
  runRealSeason,
  savePlayedWith,
  seasonToPlay,
} from "@ff/calibration/host";
import { buildLeague, buildStaff, makeSave, readSave } from "@ff/franchise";
import { gameView } from "./film.js";
import { menOf } from "./men.js";
import { depthChartView, hubView, leagueGame, playoffsView, rosterView, scheduleView, standingsView, teamLabel, weekView } from "./views.js";

/** Every duty, in Spec #8 §3's order. */
export const DUTIES: readonly Duty[] = ["PREP", "PRACTICE", "PLAY_CALLING", "IN_GAME", "ROSTER", "SCOUTING", "CONTRACTS", "MEDIA", "PLAYER_TALKS"];

/**
 * Who holds each duty at the start. Head coach from day one: every duty is yours. The training
 * season: staff hold them all, and only play-calling is offered in week 1 (Spec #13 §2, the owner's
 * 2026-12-03 ruling); S6 hands the rest over in the story's order.
 */
export function startingDuties(f: NewFranchise): { duties: { duty: Duty; holder: DutyHolder }[]; unlocked: Duty[] } {
  if (f.mode === "HEAD_COACH") return { duties: DUTIES.map((duty) => ({ duty, holder: "YOU" })), unlocked: [...DUTIES] };
  const unlocked: Duty[] = f.mode === "TRAINING_OPEN" ? [...DUTIES] : ["PLAY_CALLING"];
  return { duties: DUTIES.map((duty) => ({ duty, holder: "STAFF" })), unlocked };
}

/** The host's whole memory between commands. */
interface Held {
  /** The save as the last week left it. */
  save: SaveFile;
  /** ADR-108: your games played since you sat down, in order. A save holds no film. */
  films: Map<GameId, GameView>;
}

const CREATED_BY = "game host";

/** Traits are a Set; JSON gets them as a list (as the season command writes them). */
const listTraits = (_k: string, v: unknown): unknown => (v instanceof Set ? [...v] : v);

/**
 * The day the next ADVANCE plays to: the end of the next week, regular season then playoffs. The last week
 * of the regular season runs on to the next morning, when the playoff field is set (`runSeason` draws it on
 * the playoffs' first day), so the desk knows who is in and who plays whom, as the whole league does then.
 */
export function nextStop(at: CalendarStamp, weeksPerSeason: number): CalendarStamp {
  const { season } = at;
  if (at.phase === "PLAYOFFS") return { season, phase: "PLAYOFFS", week: at.day < 7 ? at.week : at.week + 1, day: 7 };
  // Before the season (a new franchise): week 1.
  const week = at.phase === "REGULAR_SEASON" ? at.week + 1 : 1;
  return week < weeksPerSeason ? { season, phase: "REGULAR_SEASON", week, day: 7 } : { season, phase: "PLAYOFFS", week: 1, day: 1 };
}

export interface Host {
  handle(command: HostCommand): HostReply;
}

export function createHost(): Host {
  let held: Held | undefined;

  const error = (message: string): HostReply => ({ kind: "ERROR", message });
  const need = (): Held => {
    if (held === undefined) throw new HostError("Start a new franchise or load a save first.");
    return held;
  };
  const ok = (): HostReply => ({ kind: "OK", hub: hubView(need().save) });

  function start(f: NewFranchise): HostReply {
    if (f.seed.trim() === "") return error("The league needs a seed: any word or number will do.");
    if (f.coachName.trim() === "") return error("Give your coach a name.");
    if (f.seats.length === 0 || !f.seats.includes("COACH")) return error("You hold the head coach's seat; the GM's is optional.");
    const league = buildLeague(f.seed);
    if (!league.teams.some((t) => t.id === f.team)) return error(`There is no team ${String(f.team)} in this league.`);
    const season = seasonToPlay({ rosters: "generated" });
    const staff = { world: buildStaff(league, { firstSeason: season }).world };
    const save = makeSave({
      league, calendar: { season, phase: "PRESEASON", week: 1, day: 1 }, season: null, createdBy: CREATED_BY,
      playedWith: savePlayedWith(DEFAULT_CALLER_VERSION, LEGACY_RULES), rules: DEFAULT_LEAGUE_RULES, staff,
    });
    const { duties, unlocked } = startingDuties(f);
    save.campaign = { mode: f.mode, team: f.team, coachName: f.coachName.trim(), seats: [...f.seats], duties, unlocked, flags: {} };
    // Open the season without a game played: the schedule and the squads are there when you walk in.
    held = { save: playTo(save, save.calendar).save, films: new Map() };
    return ok();
  }

  /** H5: the seed's league's teams, for the new-franchise team picker. Holds nothing. */
  function listTeams(seed: string): HostReply {
    if (seed.trim() === "") return error("The league needs a seed: any word or number will do.");
    const league = buildLeague(seed);
    const conferences = new Map(league.structure.conferences.map((c) => [String(c.id), c.name]));
    const teams = league.structure.divisions.flatMap((d) => d.teams.map((id) => {
      const t = league.teams.find((x) => x.id === id)!;
      return { ...teamLabel(t), division: d.name, conference: conferences.get(String(d.conference)) ?? String(d.conference) };
    }));
    return { kind: "TEAMS", seed, teams };
  }

  /** Play a save's season on to the end of a day, as `--load` then `--stop-after` would: the new save, and your games on the way. */
  function playTo(save: SaveFile, stopAfter: CalendarStamp): { save: SaveFile; films: GameView[] } {
    const yours = save.campaign?.team;
    const films: ((after: SaveFile) => GameView)[] = [];
    const loaded = readSave(JSON.parse(JSON.stringify(save, listTraits)));
    const played = loaded.save.world.season ?? undefined;
    const officiating = officiatingFor(played === undefined ? undefined : loaded.save);
    const { league, rated, run } = runRealSeason({
      seed: loaded.save.worldSeed, season: loaded.save.calendar.season, callerVersion: DEFAULT_CALLER_VERSION, rosters: "generated", league: loaded.league,
      rules: loaded.rules,
      ...(played ? { resumeFrom: played } : {}),
      ...(officiating ? { officiating } : {}),
      stopAfter,
      onGame: ({ events, statlines }, game, { home, away }) => {
        if (yours === undefined || (game.home !== yours && game.away !== yours)) return;
        const men = [...menOf(away.team, away.players), ...menOf(home.team, home.players)];
        films.push((after) => gameView({ game: leagueGame(after, game), men, events, lines: statlines, yours }));
      },
    });
    const next = makeSave({
      league, calendar: run.calendar, season: run.state, createdBy: CREATED_BY, playedWith: savePlayedWith(DEFAULT_CALLER_VERSION, LEGACY_RULES),
      rules: loaded.rules, ...(rated === undefined ? {} : { players: rated.league.players }),
      ...(loaded.staff ? { staff: loaded.staff } : {}),
      ...(run.officiating ? { officiating: run.officiating } : {}),
    });
    if (save.campaign) next.campaign = save.campaign;
    if (save.calls) next.calls = save.calls;
    return { save: next, films: films.map((film) => film(next)) };
  }

  /** Play to the end of the next week, and keep the new save. */
  function advance(): HostReply {
    const { save, films } = need();
    if (save.world.season?.bracket?.champion !== undefined) return error("The season is over. The offseason comes in a later build.");
    const played = playTo(save, nextStop(save.calendar, save.leagueRules.weeksPerSeason));
    held = { save: played.save, films: new Map([...films, ...played.films.map((f) => [f.game.game, f] as const)]) };
    return ok();
  }

  /** H9: one of your games, or your last one. */
  function film(asked: GameId | undefined): HostReply {
    const { save, films } = need();
    const view = asked === undefined ? [...films.values()].at(-1) : films.get(asked);
    if (view !== undefined) return { kind: "VIEW", view: { window: "GAME", view } };
    const { games } = scheduleView(save);
    const row = asked === undefined ? games.filter((g) => g.result !== undefined).at(-1) : games.find((g) => g.game === asked);
    if (row === undefined) return error(asked === undefined ? "You have not played a game yet." : "Only your own games are filmed.");
    return error(row.result === undefined ? "That game has not been played yet." : "That game was played before you sat down today, and its film is not kept.");
  }

  function load(text: string): HostReply {
    const loaded = readSave(text);
    if (loaded.save.campaign === undefined) return error("This save has no coach in it (it was made by the command line), so there is no franchise to carry on.");
    held = { save: loaded.save, films: new Map() };
    return ok();
  }

  return {
    handle(command: HostCommand): HostReply {
      try {
        switch (command.kind) {
          case "LIST_TEAMS": return listTeams(command.seed);
          case "NEW_FRANCHISE": return start(command.franchise);
          case "LOAD": return load(command.saveText);
          case "SAVE": return { kind: "SAVED", saveText: JSON.stringify(need().save, listTraits) };
          case "ADVANCE": return advance();
          case "VIEW": {
            const { save } = need();
            switch (command.window) {
              case "HUB": return { kind: "VIEW", view: { window: "HUB", view: hubView(save) } };
              case "SCHEDULE": return { kind: "VIEW", view: { window: "SCHEDULE", view: scheduleView(save, known(save, command.team)) } };
              case "STANDINGS": return { kind: "VIEW", view: { window: "STANDINGS", view: standingsView(save) } };
              case "ROSTER": return { kind: "VIEW", view: { window: "ROSTER", view: rosterView(save, known(save, command.team)) } };
              case "DEPTH_CHART": return { kind: "VIEW", view: { window: "DEPTH_CHART", view: depthChartView(save, known(save, command.team)) } };
              case "WEEK": {
                const view = weekView(save, command.week);
                if (view !== undefined) return { kind: "VIEW", view: { window: "WEEK", view } };
                return error(save.world.season === null ? "No season is laid out yet." : "There are no games in that week.");
              }
              case "PLAYOFFS": return { kind: "VIEW", view: { window: "PLAYOFFS", view: playoffsView(save) } };
              case "GAME": return film(command.game);
            }
            return error("There is no such window.");
          }
          case "SET": return error("Changing that comes in a later build (ADR-098 step S2).");
          case "CALL": return error("Calling plays comes in a later build (ADR-098 step S4).");
        }
      } catch (e) {
        return error(e instanceof HostError ? e.message : `Something went wrong: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  };
}

/** The team a screen named, or undefined for yours. */
function known(save: SaveFile, team: TeamId | undefined): TeamId | undefined {
  if (team !== undefined && !save.world.teams.some((t) => t.id === team)) throw new HostError(`There is no team ${String(team)} in this league.`);
  return team;
}

class HostError extends Error {
  override name = "HostError";
}
