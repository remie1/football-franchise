/**
 * Save and load (plan: /mnt/project-files/design/save-and-load-plan.md, step L2).
 *
 * `makeSave` writes a league and its season into the shared `SaveFile` shape (Spec #1 §9).
 * `readSave` checks a file before trusting it and hands back what `runSeason` needs to carry on.
 *
 * The season's seed is the world seed: `runSeason` is given `league.seed`, as the real-sim runner
 * does. Play logs are not saved; every result keeps the seed it was played with.
 *
 * A save made mid-season is checked by replaying it: `runSeason` is run with the saved results up to
 * the saved day, with a resolver that refuses to play anything. If that rebuilds the same schedule,
 * standings and bracket, the file is consistent; if it needs a game the file does not have, or the
 * file has one it should not, the file is refused. Same code that plays the season checks the save.
 *
 * Coaches (thread "Saves keep coaching staff"): given the staff world, a save keeps every coach,
 * their contracts, each team's staff list and budget, and the staffs' views of each other (ADR-084).
 * `readSave` checks them and hands the world back, ready for the next carousel. The world's season
 * is not stored: it is the one after the last season on the résumé of any job still held (the
 * carousel writes the season just played onto those first), or the save's own season when none has
 * one. Ended jobs don't count: a midseason firing puts the season being played on them.
 *
 * Players' development (ADR-087 S1): a save made with development or injuries switched on keeps the
 * players as they are that day (rosters, depth charts, emergency signings, free agents), every event
 * the players' steps emitted, and their memory, and `readSave` hands back the league's people to carry
 * on with, so a loaded season plays on exactly as a straight one would.
 *
 * Ratings list (P19 F1): a save whose `registrySchemaVersion` is behind loads, each player's ratings carried
 * up the chain in `ratingsMigration.ts` and every added rating he still lacks stored as 50; a newer one is refused.
 *
 * Officials (ADR-093 F7): given the season's crews (`SeasonRun.officiating`), a save keeps the
 * league's 17 crews and every game of the season given a crew so far, this game week's included.
 * `readSave` checks the crews whenever the save has them, a save with no season included, and checks
 * each game's crew against its season, then replays the season with the saved crews as they stand:
 * a saved crew that is not the season's own draw, a week only partly given, a played game with no
 * crew, or a crew for a game the save's date has not reached is refused (strict, ADR-093 §16 A12).
 */
import {
  ATTRIBUTE_REGISTRY_V1, DEFAULT_LEAGUE_RULES, SAVE_FORMAT_VERSION, compareStamps, stampToString,
  type CalendarStamp, type DeadMoneyCharge, type FranchiseEventEnvelope, type LeagueRules, type PlayerContract, type PlayerState, type RelationshipView,
  type SaveFile, type SeasonRecord, type SeasonState, type StaffMeeting, type StorylineState, type TeamId,
} from "@ff/contracts";
import { currentJob, type StaffWorld } from "../staff/world.js";
import { peopleFromSave } from "../draft/steps.js";
import { bookForSave, isEmptyBook, type TradeBook } from "../trades/book.js";
import type { LeaguePeople } from "../season/people.js";
import type { PlayerMemory } from "../players/types.js";
import { checkViews } from "../relationships/ledger.js";
import type { League } from "../league/buildLeague.js";
import { assertValidStamp, seasonStart } from "../calendar/clock.js";
import { runSeason, type GameResolver, type SeasonRun } from "../season/runSeason.js";
import { crewsProblem, type SeasonOfficiating } from "../officials/crews.js";
import type { OfficiatingInput } from "../officials/season.js";
import { RATING_MIGRATIONS, migratePlayers, migrationSteps } from "./ratingsMigration.js";

export interface MakeSaveInput {
  league: League;
  /** Where the clock stands: `SeasonRun.calendar`. */
  calendar: CalendarStamp;
  /** The season so far (`SeasonRun.state`), or null before one starts. */
  season: SeasonState | null;
  /** What wrote the file, e.g. "calibration season". */
  createdBy: string;
  rules?: LeagueRules;
  /**
   * What played the games (E1), e.g. `{ caller: "v5" }`, and, when they were not played under
   * `legacy`, the engine rules bundle by name with its overlay digest after "@" (ADR-089 P1, K18):
   * `{ caller: "v7", engineRules: "pocket-1.s1@fnv1a:<8 hex digits>" }`. No `engineRules` means
   * `legacy`. The file keeps exactly what it is given.
   */
  playedWith?: { caller: string; engineRules?: string };
  /**
   * The players on the teams' rosters (ADR-079 team rosters). Absent, the save has none, and so
   * may its teams' rosters. Traits are a `Set`: write the file with a replacer that lists them.
   */
  players?: PlayerState[];
  /**
   * The league's coaches (ADR-080), and their views of each other when kept (ADR-084). Each team's
   * staff list and budget are taken from `world.teams`. Absent, the save has no coaches.
   */
  staff?: { world: StaffWorld; relationships?: readonly RelationshipView[] };
  /** ADR-086 C6: the draft (picks someone holds, classes not yet drafted, last year's free-agent moves). */
  draft?: NonNullable<SaveFile["world"]["draft"]>;
  /** ADR-085: player contracts, and dead money (K3). Absent, the book is empty. */
  contracts?: readonly PlayerContract[];
  deadMoney?: readonly DeadMoneyCharge[];
  /** ADR-087 S1: the players' steps' events this season and their memory (`LeaguePeople.playerMemory`). */
  development?: { events: readonly FranchiseEventEnvelope[]; depthMemory: PlayerMemory };
  /** ADR-081 G2: each team's last end-of-season meeting. */
  meetings?: readonly StaffMeeting[];
  /**
   * ADR-093 F7: the league's crews and every game given one so far (`SeasonRun.officiating`). Its
   * season must be the save's (`calendar.season`). Absent, the save has no crews.
   */
  officiating?: SeasonOfficiating;
  /** ADR-095 step 6a: the talks with the user's team (`LeaguePeople.trades`), saved as X4's `world.trades`. */
  trades?: TradeBook;
  /** ADR-100 S1: narrative's storylines, live and ended (the news desk's `storylines()`). Absent, none. */
  storylines?: readonly StorylineState[];
  /** ADR-100 S2: the league's finished seasons, oldest first. Absent, none. */
  seasons?: readonly SeasonRecord[];
  /** ADR-098 H4: the player's franchise, written as given. Absent, the save has none. */
  campaign?: NonNullable<SaveFile["campaign"]>;
}

export function makeSave(input: MakeSaveInput): SaveFile {
  const { league, season, staff, officiating } = input;
  if (officiating && officiating.season !== input.calendar.season) {
    throw new Error(`makeSave: the crews are ${officiating.season}'s, but the save is in ${input.calendar.season}`);
  }
  const staffTeams = new Map((staff?.world.teams ?? []).map((t) => [String(t.id), t]));
  const teams = staff === undefined ? league.teams : league.teams.map((t) => {
    const s = staffTeams.get(String(t.id));
    if (!s) throw new Error(`makeSave: the coaches have no team ${String(t.id)}`);
    return { ...t, staff: [...s.staff], staffBudget: { ...s.staffBudget } };
  });
  const save: SaveFile = {
    formatVersion: SAVE_FORMAT_VERSION,
    createdBy: input.createdBy,
    registrySchemaVersion: ATTRIBUTE_REGISTRY_V1.schemaVersion,
    worldSeed: league.seed,
    calendar: input.calendar,
    leagueRules: input.rules ?? DEFAULT_LEAGUE_RULES,
    world: {
      teams,
      players: input.players ?? [],
      staff: staff?.world.staff ?? [],
      ...(staff ? { staffContracts: staff.world.contracts } : {}),
      ...(staff?.relationships ? { relationships: [...staff.relationships] } : {}),
      ...(input.meetings ? { meetings: [...input.meetings] } : {}),
      ...(input.draft ? { draft: input.draft } : {}),
      contracts: [...(input.contracts ?? [])],
      ...(input.deadMoney ? { deadMoney: [...input.deadMoney] } : {}),
      ...(input.development ? { development: { events: [...input.development.events], depthMemory: input.development.depthMemory } } : {}),
      perceptions: [],
      league: league.structure,
      season,
      ...(officiating ? { officiating: { crews: [...officiating.crews], assignments: [...officiating.assignments] } } : {}),
      ...(input.trades && !isEmptyBook(input.trades) ? { trades: bookForSave(input.trades) } : {}),
      narrativeState: input.storylines ? { storylines: [...input.storylines] } : null,
      fashion: null,
    },
    history: { seasons: [...(input.seasons ?? [])], transactions: [] },
    ...(input.playedWith ? { playedWith: input.playedWith } : {}),
    ...(input.campaign ? { campaign: input.campaign } : {}),
  };
  // A save that would not load is a bug here, not a surprise later.
  readSave(save);
  return save;
}

export interface LoadedSave {
  save: SaveFile;
  league: League;
  rules: LeagueRules;
  /** The coaches, when the save has any: the world the carousel reads, and their views if kept. */
  staff?: { world: StaffWorld; relationships?: RelationshipView[] };
  /**
   * ADR-087 S1, when the save has it: the league's people to carry on with (memory included), and the
   * players' steps' events up to the save's day, for `runSeason`'s `resumeEvents`.
   */
  development?: { people: LeaguePeople; events: FranchiseEventEnvelope[] };
}

/** Thrown for a file that is not a save this version can carry on from. The message says why. */
export class SaveError extends Error {
  override name = "SaveError";
}

const refuse = (why: string): never => { throw new SaveError(`This save can't be loaded: ${why}`); };

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Read a save (a parsed object or the JSON text), check it, and return the league to carry on with. */
export function readSave(input: unknown): LoadedSave {
  let raw = input;
  if (typeof raw === "string") {
    try { raw = JSON.parse(raw); } catch { refuse("it is not valid JSON"); }
  }
  if (!isObject(raw) || !isObject(raw.world) || !isObject(raw.calendar) || !isObject(raw.leagueRules)) {
    return refuse("it is not a save file");
  }
  let save = raw as unknown as SaveFile;

  if (save.formatVersion !== SAVE_FORMAT_VERSION) {
    refuse(save.formatVersion > SAVE_FORMAT_VERSION
      ? `it was made by a newer version of the game (format ${save.formatVersion}, this one reads ${SAVE_FORMAT_VERSION})`
      : `its format ${String(save.formatVersion)} is not one this version reads (${SAVE_FORMAT_VERSION})`);
  }
  if (typeof save.worldSeed !== "string" || save.worldSeed === "") refuse("it has no world seed");
  // ADR-089 P1: an `engineRules`, when present, is a rules name (a non-empty string), with the overlay
  // digest after "@" for a non-legacy rules name (K18: "pocket-1.s1@fnv1a:0123abcd"); absent is `legacy`.
  // The season command parses it; here it need only be a non-empty string.
  if (save.playedWith !== undefined && (!isObject(save.playedWith) || typeof save.playedWith.caller !== "string"
    || (save.playedWith.engineRules !== undefined && (typeof save.playedWith.engineRules !== "string" || save.playedWith.engineRules === "")))) {
    refuse("its note of what played the games is damaged");
  }
  let w = save.world;
  for (const k of ["teams", "players", "staff", "contracts", "perceptions"] as const) {
    if (!Array.isArray(w[k])) refuse(`its ${k} list is missing`);
  }
  const current = ATTRIBUTE_REGISTRY_V1.schemaVersion;
  const version = save.registrySchemaVersion;
  if (version === undefined) refuse("it has no ratings list version");
  if (!Number.isInteger(version) || version < 1) refuse(`its ratings list version (${JSON.stringify(version)}) is not a whole number from 1 up`);
  if (version > current) refuse(`its ratings list is version ${version}, newer than this game's ${current}`);
  if (version < current) {
    // A behind list: carry every player's ratings up the chain (P19 F1). Nothing is changed in the
    // caller's object: the save handed back is a copy with the players, and the version, moved on.
    let steps;
    try { steps = migrationSteps(version, current, RATING_MIGRATIONS); } catch (e) { return refuse(`its ratings list is version ${version} and ${(e as Error).message}`); }
    if (w.players.some((p) => !isObject(p) || !isObject(p.attributes) || !isObject(p.attributes.values))) refuse("a player's ratings are damaged");
    save = { ...save, registrySchemaVersion: current, world: { ...w, players: migratePlayers(w.players, steps) } };
    w = save.world;
  }

  const rules = save.leagueRules;
  try { assertValidStamp(save.calendar, rules); } catch (e) { refuse(`its date is not a real league date (${(e as Error).message})`); }

  // The league: every team in exactly one division, every division in its conference.
  if (!isObject(w.league) || !Array.isArray(w.league.conferences) || !Array.isArray(w.league.divisions)) refuse("its league structure is missing");
  const teamIds = new Set(w.teams.map((t) => String(t.id)));
  if (teamIds.size !== w.teams.length) refuse("a team appears twice");
  if (w.teams.length !== rules.teamCount) refuse(`it has ${w.teams.length} teams but its rules say ${rules.teamCount}`);
  const placed = new Map<string, string>();
  for (const d of w.league.divisions) {
    const conf = w.league.conferences.find((c) => c.id === d.conference);
    if (!conf || !conf.divisions.includes(d.id)) refuse(`division ${String(d.id)} is not in its conference`);
    for (const t of d.teams) {
      if (!teamIds.has(String(t))) refuse(`division ${String(d.id)} lists a team that does not exist (${String(t)})`);
      if (placed.has(String(t))) refuse(`team ${String(t)} is in two divisions`);
      placed.set(String(t), String(d.id));
    }
  }
  if (placed.size !== teamIds.size) refuse("a team is in no division");

  // Rosters, when they exist: every listed player is in the save, on that team.
  const players = new Map(w.players.map((p) => [String(p.bio.id), p]));
  for (const t of w.teams) {
    for (const pid of t.roster) {
      const p = players.get(String(pid));
      if (!p) refuse(`${t.displayName}'s roster lists a player who is not in the save (${String(pid)})`);
      if (p!.teamId !== undefined && p!.teamId !== t.id) refuse(`${String(pid)} is on ${t.displayName}'s roster but belongs to ${String(p!.teamId)}`);
    }
  }

  // ADR-086: practice squads and the draft, when the save has them.
  for (const t of w.teams) {
    for (const pid of t.practiceSquad ?? []) {
      const p = players.get(String(pid));
      if (!p) refuse(`${t.displayName}'s practice squad lists a player who is not in the save (${String(pid)})`);
      if (p!.teamId !== t.id) refuse(`${String(pid)} is on ${t.displayName}'s practice squad but belongs to ${String(p!.teamId ?? "no team")}`);
      if (t.roster.some((r) => String(r) === String(pid))) refuse(`${String(pid)} is on ${t.displayName}'s roster and practice squad`);
    }
  }
  if (w.draft !== undefined) {
    if (!isObject(w.draft) || !Array.isArray(w.draft.picks) || !Array.isArray(w.draft.classes) || !Array.isArray(w.draft.freeAgentMoves)) refuse("its draft is damaged");
    for (const pk of w.draft!.picks) {
      if (!teamIds.has(String(pk.owner)) || !teamIds.has(String(pk.originalTeam))) refuse(`a ${pk.draft} round ${pk.round} pick names a team that does not exist`);
    }
    // ADR-086 H1: the men of classes made ahead, held out of the league until their class is announced.
    const held = new Map<string, PlayerState>();
    if (w.draft!.heldProspects !== undefined) {
      if (!Array.isArray(w.draft!.heldProspects)) refuse("its held draft prospects are damaged");
      for (const p of w.draft!.heldProspects!) {
        if (!isObject(p) || !isObject(p.bio)) refuse("its held draft prospects are damaged");
        if (players.has(String(p.bio.id)) || held.has(String(p.bio.id))) refuse(`${String(p.bio.id)} is held for a draft class twice, or is also in the league`);
        if (p.bio.draft !== "PROSPECT" || p.teamId !== undefined) refuse(`${String(p.bio.id)} is held for a draft class but is not an unsigned prospect`);
        held.set(String(p.bio.id), p);
      }
    }
    for (const c of w.draft!.classes) {
      for (const pid of c.prospects) {
        const p = players.get(String(pid)) ?? held.get(String(pid));
        if (!p) refuse(`the ${c.draft} class lists a prospect who is not in the save (${String(pid)})`);
        if (p!.bio.draft !== "PROSPECT") refuse(`${String(pid)} is in the ${c.draft} class but is not a prospect`);
      }
    }
  }

  // ADR-087 S1: the players' steps' events and memory, when the save has them.
  if (w.development !== undefined) {
    if (!isObject(w.development) || !Array.isArray(w.development.events) || !isObject(w.development.depthMemory)) refuse("its players' development record is damaged");
    for (const e of w.development!.events) {
      if (!isObject(e) || !isObject(e.at) || !isObject(e.event) || compareStamps(e.at, save.calendar) > 0) refuse("its players' development record has an event after its date");
    }
  }

  if (w.meetings !== undefined) {
    if (!Array.isArray(w.meetings)) refuse("its staff meetings are damaged");
    const teamIds = new Set(w.teams.map((t) => String(t.id)));
    const staffIds = new Set(w.staff.map((s) => String(s.id)));
    for (const m of w.meetings) {
      if (!isObject(m) || !Array.isArray(m.takes) || !Array.isArray(m.clashes)) refuse("a staff meeting is damaged");
      if (!teamIds.has(String(m.team))) refuse(`a staff meeting is for a team that does not exist (${String(m.team)})`);
      for (const t of m.takes) if (!staffIds.has(String(t.speaker))) refuse(`a staff meeting quotes someone who is not in the save (${String(t.speaker)})`);
    }
  }

  if (save.campaign !== undefined && (!isObject(save.campaign) || !teamIds.has(String(save.campaign.team)))) {
    refuse(`its player's franchise is a team that does not exist (${String(save.campaign?.team)})`);
  }

  const league: League = { seed: save.worldSeed, structure: w.league, teams: w.teams };
  const staff = w.staff.length === 0 && w.staffContracts === undefined && w.relationships === undefined
    ? undefined : readStaff(save);

  // ADR-093 F7: the league's officials, when the save has them. The crews are checked here, season or
  // not; each game's crew is checked against the season below, and against its draw by the replay.
  const officiating = w.officiating;
  if (officiating !== undefined) {
    if (!isObject(officiating) || !Array.isArray(officiating.crews) || !Array.isArray(officiating.assignments)) refuse("its officials are damaged");
    const problem = crewsProblem(officiating.crews);
    if (problem !== undefined) refuse(`its officials are damaged (${problem})`);
    if (w.season === null && officiating.assignments.length > 0) refuse("it gives crews to games but has no season");
  }

  if (w.season !== null) {
    const s = w.season;
    if (!isObject(s) || !Array.isArray(s.results) || !isObject(s.schedule)) refuse("its season is damaged");
    if (s.season !== save.calendar.season) refuse(`its season is ${s.season} but its date is in ${save.calendar.season}`);
    if (compareStamps(save.calendar, seasonStart(s.season)) < 0) refuse(`its date ${stampToString(save.calendar)} is before its season starts`);
    for (const r of s.results) {
      if (!r.seed.startsWith(`${save.worldSeed}/`)) refuse(`game ${String(r.gameId)} was played on another league's dice`);
    }
    // ADR-093 F7: each game given a crew is a game of this season (playoff games are in the bracket),
    // given one of the league's crews, once.
    if (officiating !== undefined) {
      const listed = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
      const games = new Set([...listed(s.schedule.games), ...listed(isObject(s.bracket) ? s.bracket.games : undefined)]
        .map((g) => (isObject(g) ? String(g.gameId) : "")));
      const crewIds = new Set(officiating.crews.map((c) => String(c.id)));
      const given = new Set<string>();
      for (const a of officiating.assignments) {
        if (!isObject(a) || typeof a.game !== "string" || typeof a.crew !== "string") refuse("a game's crew is damaged");
        const game = String(a.game);
        if (!games.has(game)) refuse(`it gives a crew to a game that is not in its season (${game})`);
        if (!crewIds.has(String(a.crew))) refuse(`game ${game}'s crew is not one of the league's (${String(a.crew)})`);
        if (given.has(game)) refuse(`game ${game} has two crews`);
        given.add(game);
      }
    }
    // Replay the saved season up to the saved day without playing a single game, with the saved crews
    // as they stand: runSeason draws each week again and refuses saved crews that are not the draw.
    const noNewGames: GameResolver = (game) => refuse(`it is missing the result of ${String(game.gameId)}, played before its date`);
    const standing: OfficiatingInput | undefined = officiating === undefined
      ? undefined : { kind: "STANDING", crews: officiating.crews, assignments: officiating.assignments };
    let run: SeasonRun;
    try {
      run = runSeason({
        league, season: s.season, seed: save.worldSeed, rules, resolve: noNewGames, resumeFrom: s, stopAfter: save.calendar, through: "YEAR",
        ...(standing ? { officiating: standing } : {}),
      });
    } catch (e) {
      if (e instanceof SaveError) throw e;
      return refuse((e as Error).message.replace(/^runSeason: /, ""));
    }
    const replay = run.state;
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    if (!same(replay.results, s.results)) refuse("its results are out of order");
    if (!same(replay.standings, s.standings)) refuse("its standings don't match its results");
    if (!same(replay.bracket, s.bracket)) refuse("its playoff bracket doesn't match its results");
    // The replay draws the week the save stops in, so a save that dropped that week's crews (none of
    // its games played yet) passes every check above and is caught here.
    if (officiating !== undefined && !same(run.officiating?.assignments, officiating.assignments)) refuse("its crews' games don't match its season");
  }

  const development = w.development === undefined ? undefined : (() => {
    const people = peopleFromSave(save);
    // A file lists each player's traits; the game reads them as a set.
    const asSets = (p: PlayerState): PlayerState => Array.isArray(p.attributes.traits)
      ? { ...p, attributes: { ...p.attributes, traits: new Set<string>(p.attributes.traits as unknown as string[]) } } : p;
    const players = people.players.map(asSets);
    return {
      people: { ...people, players, ...(people.heldProspects ? { heldProspects: people.heldProspects.map(asSets) } : {}), playerMemory: w.development!.depthMemory as PlayerMemory, ...(w.meetings ? { meetings: w.meetings } : {}) },
      events: w.development!.events,
    };
  })();
  return { save, league, rules, ...(staff ? { staff } : {}), ...(development ? { development } : {}) };
}

/**
 * The team whose head coach is the player, for the views (ADR-084 §3): its staff hold views of him,
 * and its seated head coach holds and gets none. A rookie assistant (the training modes) works under
 * a computer head coach, who holds views like any other, so no team is named then.
 */
const userTeamOf = (campaign: SaveFile["campaign"]): TeamId | undefined =>
  campaign?.mode === "HEAD_COACH" ? campaign.team : undefined;

/** The coaches: everyone once, every team's staff list theirs, every contract and view between real people. */
function readStaff(save: SaveFile): NonNullable<LoadedSave["staff"]> {
  const w = save.world;
  if (w.staff.length === 0) refuse("it has coaches' contracts or views but no coaches");
  if (!Array.isArray(w.staffContracts)) refuse("its coaches have no contracts list");
  if (w.relationships !== undefined && !Array.isArray(w.relationships)) refuse("its coaches' views are damaged");
  const people = new Map<string, (typeof w.staff)[number]>();
  for (const s of w.staff) {
    if (!isObject(s) || typeof s.id !== "string" || !Array.isArray(s.career)) refuse("a coach's record is damaged");
    if (people.has(String(s.id))) refuse(`coach ${String(s.id)} appears twice`);
    people.set(String(s.id), s);
  }
  const teamIds = new Set(w.teams.map((t) => String(t.id)));
  const listed = new Map<string, string>();
  for (const t of w.teams) {
    for (const id of t.staff) {
      const s = people.get(String(id));
      if (!s) refuse(`${t.displayName}'s staff lists a coach who is not in the save (${String(id)})`);
      if (listed.has(String(id))) refuse(`coach ${String(id)} is on two teams' staffs`);
      if (s!.teamId !== t.id) refuse(`coach ${String(id)} is on ${t.displayName}'s staff but his record says ${String(s!.teamId ?? "no team")}`);
      listed.set(String(id), String(t.id));
    }
  }
  for (const s of w.staff) {
    if (s.teamId !== undefined && listed.get(String(s.id)) !== String(s.teamId)) {
      refuse(`coach ${String(s.id)} says he works for ${String(s.teamId)}, whose staff list doesn't have him`);
    }
  }
  for (const c of w.staffContracts!) {
    if (!people.has(String(c.staff))) refuse(`a contract is for a coach who is not in the save (${String(c.staff)})`);
    if (!teamIds.has(String(c.team))) refuse(`coach ${String(c.staff)}'s contract is with a team that does not exist (${String(c.team)})`);
  }

  // The season the staffs are set for: the one after the last season on any job still held. Only the
  // carousel writes a season on those, the presidents' among them, who are never let go. A midseason
  // firing writes the season being played on the jobs it ends, so ended jobs say nothing.
  let last = -Infinity;
  for (const s of w.staff) for (const x of currentJob(s)?.seasons ?? []) last = Math.max(last, x.season);
  const season = last === -Infinity ? save.calendar.season : last + 1;
  if (season !== save.calendar.season && season !== save.calendar.season + 1) {
    refuse(`its coaches are set for ${season}, but its date is in ${save.calendar.season}`);
  }
  const world: StaffWorld = { season, teams: w.teams, staff: w.staff, contracts: w.staffContracts! };
  if (w.relationships === undefined) return { world };
  const userTeam = userTeamOf(save.campaign);
  try { checkViews(w.relationships, world, userTeam === undefined ? {} : { userTeam }); } catch (e) { refuse(`its coaches' views don't match their staffs (${(e as Error).message.replace(/^relationships: /, "")})`); }
  return { world, relationships: w.relationships };
}
