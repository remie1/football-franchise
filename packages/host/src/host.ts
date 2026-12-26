/**
 * ADR-098 step S1: the game host. It holds one franchise, plays its league a week at a time from
 * the screens' commands, and answers with ready-made views (contracts H1-H2). It plays a season the
 * way the `season` command does, carrying on from an in-memory save after every week, exactly as
 * `--stop-after N --save` then `--load` would (save and load, PR #19), so the host and the command
 * line give the same games for the same seed.
 *
 * S1 plays the made-up league (`buildLeague`): the stand-in league cannot be saved yet (ADR-088 R5,
 * the season command refuses it too). In a new franchise the men grow, age and get hurt (ADR-109 D4) and the fans and the
 * writers are heard (ADR-111 D5), by the command's rules for `--development --injuries --mood`; a save goes on under its
 * own. The engine rules are `legacy`. Of your choices (SET) it takes the lineup (ADR-110) and your look (ADR-111); duties
 * and calls (H3) are answered "not yet".
 */
import {
  DEFAULT_LEAGUE_RULES,
  type CalendarStamp,
  type Campaign111,
  type CoachLook,
  type Duty,
  type DutyHolder,
  type GameId,
  type GameView,
  type HostChoice,
  type HostCommand,
  type HostCommand111,
  type HostReply,
  type HostView,
  type HostView111,
  type NewFranchise,
  type NewsEdition,
  type PlayerState,
  type SaveFile,
  type TeamId,
} from "@ff/contracts";
import {
  DEFAULT_CALLER_VERSION,
  LEGACY_RULES,
  officiatingFor,
  runRealSeason,
  savePlayedWith,
  seasonAging,
  seasonPlayers,
  seasonToPlay,
} from "@ff/calibration/host";
import { buildLeague, buildStaff, makeSave, readSave, setLineupOrder } from "@ff/franchise";
import { gameView } from "./film.js";
import { menOf, numbered } from "./men.js";
import { openPress } from "./press.js";
import { keepsMood, publicView } from "./public.js";
import { depthChartView, notYours, rosterView, staffView, teamLogView } from "./team.js";
import { campaignOf, hubView, leagueGame, playoffsView, scheduleView, standingsView, teamLabel, teamOf, weekView } from "./views.js";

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
  /** The save as the last week left it, with the lineup you have set since. */
  save: SaveFile;
  /** ADR-108: your games played since you sat down, in order. A save holds no film. */
  films: Map<GameId, GameView>;
  /** ADR-109 D8: every team's last game since then. Whom you meet next is sometimes known only once the week is over. */
  lastGames: Map<TeamId, GameView>;
  /** ADR-111: the season's papers, the newest first. Absent after a load, until somebody asks for them. */
  papers?: NewsEdition[];
}

const CREATED_BY = "game host";

/** What the players of a new franchise do (ADR-109 D4): the season command's rules with `--development --injuries`. */
const ON = { development: true, injuries: true };
const NEW_PLAYERS = seasonPlayers({ loaded: false, ...ON, aging: seasonAging({}, { load: false, ...ON }) });

/** The steps whose events a save keeps, as the season command's. */
const STEP_PREFIXES = ["players:", "staff:", "meeting:", "mood:", "personality:"];

/** Traits are a Set; JSON gets them as a list (as the season command writes them). */
const listTraits = (_k: string, v: unknown): unknown => (v instanceof Set ? [...v] : v);

/** A save with a number on every shirt (ADR-109 D6): a new league's, an older save's, and that of a man signed this week. */
const withNumbers = (save: SaveFile): SaveFile =>
  ({ ...save, world: { ...save.world, players: numbered(save.worldSeed, save.world.teams, save.world.players) } });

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
  const show = (view: HostView111): HostReply => ({ kind: "VIEW", view: view as HostView });   // TRIAL (pending111.d.ts)

  function start(f: NewFranchise): HostReply {
    if (f.seed.trim() === "") return error("The league needs a seed: any word or number will do.");
    if (f.coachName.trim() === "") return error("Give your coach a name.");
    if (f.seats.length === 0 || !f.seats.includes("COACH")) return error("You hold the head coach's seat; the GM's is optional.");
    const league = buildLeague(f.seed);
    if (!league.teams.some((t) => t.id === f.team)) return error(`There is no team ${String(f.team)} in this league.`);
    const season = seasonToPlay({ rosters: "generated" });
    // Each head coach has his own leanings when he sets his depth chart (ADR-087 C1).
    const staff = { world: buildStaff(league, { firstSeason: season, lineups: true }).world };
    const { duties, unlocked } = startingDuties(f);
    const save = makeSave({
      league, calendar: { season, phase: "PRESEASON", week: 1, day: 1 }, season: null, createdBy: CREATED_BY,
      playedWith: savePlayedWith(DEFAULT_CALLER_VERSION, LEGACY_RULES), rules: DEFAULT_LEAGUE_RULES, staff,
      campaign: {
        mode: f.mode, team: f.team, coachName: f.coachName.trim(), seats: [...f.seats], duties, unlocked, flags: {},
        ...(f.look === undefined ? {} : { look: lookOf(f.look) }),
      } as Campaign111,   // TRIAL (pending111.d.ts)
    });
    // Open the season without a game played: the schedule and the squads are there when you walk in.
    const opened = playTo(save, save.calendar, NEW_PLAYERS);
    held = { save: opened.save, films: new Map(), lastGames: new Map(), papers: opened.papers };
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

  /**
   * Play a save's season on to the end of a day, as `--load` then `--stop-after` would: the new save, the games on the way,
   * and every paper of the season up to there. A new franchise says what its players do (`fresh`); a save knows it itself.
   */
  function playTo(save: SaveFile, stopAfter: CalendarStamp, fresh?: typeof NEW_PLAYERS): { save: SaveFile; films: GameView[]; papers: NewsEdition[] } {
    const loaded = readSave(JSON.parse(JSON.stringify(save, listTraits)));
    const { calendar, campaign, worldSeed: seed, world } = loaded.save;
    const played = world.season ?? undefined;
    const officiating = officiatingFor(played === undefined ? undefined : loaded.save);
    const saved = loaded.development?.people.playerMemory?.switches;
    const players = fresh ?? seasonPlayers({ loaded: true, ...(saved ? { saved } : {}), development: false, injuries: false, aging: {} });
    // In the rookie season the team has a head coach of its own, and you are not him.
    const userTeam = campaign?.mode === "HEAD_COACH" ? campaign.team : undefined;
    const coaching = loaded.staff;
    const mood = players !== undefined && (fresh !== undefined || keepsMood(loaded.save));
    const press = openPress(save, (at) => nextStop(at, loaded.rules.weeksPerSeason));
    const films: ((after: SaveFile) => GameView)[] = [];
    const { league, rated, run } = runRealSeason({
      seed, season: calendar.season, callerVersion: DEFAULT_CALLER_VERSION, rosters: "generated", league: loaded.league,
      rules: loaded.rules,
      ...(played ? { resumeFrom: played } : {}),
      ...(officiating ? { officiating } : {}),
      ...(players ? { players, ...(coaching ? { coaching } : {}), ...(userTeam === undefined ? {} : { userTeam }), ...(mood ? { mood } : {}) } : {}),
      ...(loaded.development ? { resume: {
        people: { ...loaded.development.people, ...(coaching ? { staff: coaching.world.staff, coaching } : {}) },
        events: loaded.development.events, through: calendar,
      } } : {}),
      stopAfter,
      onEvent: press.take,   // the season's whole stream, from its first day on
      onGame: ({ events, statlines }, game, { home, away }) => {
        // In the screens' words at once: a film takes a fifth of the room its game's events do.
        const yours = campaign?.team === game.home || campaign?.team === game.away ? campaign.team : undefined;
        const film = gameView({ game: leagueGame(save, game), men: [], events, lines: statlines, ...(yours === undefined ? {} : { yours }) });
        films.push((after) => {
          const now = new Map(after.world.players.map((p) => [p.bio.id, p.bio]));
          const men = [away, home].flatMap(({ team, players: squad }) => menOf(seed, team, Object.values(squad).map(({ bio }) => now.get(bio.id) ?? bio)));
          return { ...film, game: leagueGame(after, game), men };
        });
      },
    });
    const people = players ? run.people : undefined;
    if (people !== undefined && people.playerMemory === undefined) throw new Error("the players' steps left no memory to save");
    const staff = people?.coaching ?? loaded.staff;
    const men: PlayerState[] | undefined = people?.players ?? rated?.league.players;
    const next = withNumbers(makeSave({
      league: people ? { ...league, teams: people.teams } : league, calendar: run.calendar, season: run.state, createdBy: CREATED_BY,
      playedWith: savePlayedWith(DEFAULT_CALLER_VERSION, LEGACY_RULES), rules: loaded.rules,
      ...(men ? { players: men } : {}), ...(staff ? { staff } : {}), ...(run.officiating ? { officiating: run.officiating } : {}),
      ...(people?.playerMemory ? { development: {
        events: (run.stepEvents ?? []).filter((e) => STEP_PREFIXES.some((prefix) => e.step.startsWith(prefix))).map((e) => e.envelope),
        depthMemory: people.playerMemory,
      } } : {}),
      ...(people?.meetings ? { meetings: people.meetings } : {}),
      ...(campaign ? { campaign } : {}),
    }));
    if (save.calls) next.calls = save.calls;
    return { save: next, films: films.map((film) => film(next)), papers: press.papers(next) };
  }

  /** Play to the end of the next week, and keep the new save. */
  function advance(): HostReply {
    const { save, films, lastGames } = need();
    if (save.world.season?.bracket?.champion !== undefined) return error("The season is over. The offseason comes in a later build.");
    const played = playTo(save, nextStop(save.calendar, save.leagueRules.weeksPerSeason));
    held = {
      save: played.save,
      films: new Map([...films, ...played.films.filter((f) => f.yours !== undefined).map((f) => [f.game.game, f] as const)]),
      lastGames: new Map([...lastGames, ...played.films.flatMap((f) => [[f.game.away.team, f], [f.game.home.team, f]] as const)]),
      papers: played.papers,
    };
    return ok();
  }

  /** H9: one of your games, your last one, or (H12) the last one of the team you meet next. */
  function film(asked: GameId | undefined): HostReply {
    const { save, films, lastGames } = need();
    const next = hubView(save).nextGame?.opponent.team;
    const theirs = next === undefined ? undefined : lastGames.get(next);
    const view = asked === undefined ? [...films.values()].at(-1) : films.get(asked) ?? (theirs?.game.game === asked ? theirs : undefined);
    if (view !== undefined) return { kind: "VIEW", view: { window: "GAME", view } };
    const played = (team?: TeamId): GameId[] => scheduleView(save, team).games.filter((g) => g.result !== undefined).map((g) => g.game);
    const mine = played();
    if (asked === undefined && mine.length === 0) return error("You have not played a game yet.");
    if (asked === undefined || mine.includes(asked) || (next !== undefined && played(next).at(-1) === asked)) {
      return error("That game was played before you sat down today, and its film is not kept.");
    }
    if (scheduleView(save).games.some((g) => g.game === asked)) return error("That game has not been played yet.");
    return error("There is film of your own games, and of the last one your next opponent played.");
  }

  /** H14: the season's papers. After a load the season is read again, up to the day it stands at. */
  function news(): HostReply {
    const now = need();
    now.papers ??= now.save.world.season === null ? [] : playTo(now.save, now.save.calendar).papers;
    return show({ window: "NEWS", view: { editions: now.papers } });
  }

  /**
   * ADR-110: your order at a position. The next game is played with it; the team hears of it when the week begins.
   * ADR-111 H16: how you look, which changes nothing else.
   */
  function set(choice: HostChoice | { kind: "LOOK"; look: CoachLook }): HostReply {
    if (choice.kind === "DUTY") return error("Handing a job to your staff comes in a later build.");
    const now = need();
    if (choice.kind === "LOOK") {
      const campaign: Campaign111 = { ...campaignOf(now.save), look: lookOf(choice.look) };
      held = { ...now, save: { ...now.save, campaign } };
      return ok();
    }
    const why = notYours(now.save);
    if (why !== undefined) return error(why);
    const { team } = campaignOf(now.save);
    const { roster } = teamOf(now.save, team);
    if (choice.order.some((id) => !roster.includes(id))) return error("Only the men on your active roster can play.");
    held = { ...now, save: setLineupOrder(now.save, team, choice.position, choice.order) };
    return ok();
  }

  function load(text: string): HostReply {
    const loaded = readSave(text);
    if (loaded.save.campaign === undefined) return error("This save has no coach in it (it was made by the command line), so there is no franchise to carry on.");
    held = { save: withNumbers(loaded.save), films: new Map(), lastGames: new Map() };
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
            const asked = command as Extract<HostCommand111, { kind: "VIEW" }>;   // TRIAL (pending111.d.ts)
            if (asked.window === "NEWS") return news();
            if (asked.window === "PUBLIC") return show({ window: "PUBLIC", view: publicView(save, known(save, asked.team)) });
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
              case "STAFF": return { kind: "VIEW", view: { window: "STAFF", view: staffView(save, known(save, command.team)) } };
              case "TEAM_LOG": return { kind: "VIEW", view: { window: "TEAM_LOG", view: teamLogView(save, known(save, command.team)) } };
            }
            return error("There is no such window.");
          }
          case "SET": return set(command.choice);
          case "CALL": return error("Calling plays comes in a later build (ADR-098 step S4).");
        }
      } catch (e) {
        return error(e instanceof HostError ? e.message : `Something went wrong: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  };
}

/** A look by its two names, as the screens gave them. */
function lookOf({ face, outfit }: CoachLook): CoachLook {
  if (typeof face !== "string" || typeof outfit !== "string" || face === "" || outfit === "") throw new HostError("A look is a face and an outfit.");
  return { face, outfit };
}

/** The team a screen named, or undefined for yours. */
function known(save: SaveFile, team: TeamId | undefined): TeamId | undefined {
  if (team !== undefined && !save.world.teams.some((t) => t.id === team)) throw new HostError(`There is no team ${String(team)} in this league.`);
  return team;
}

class HostError extends Error {
  override name = "HostError";
}
