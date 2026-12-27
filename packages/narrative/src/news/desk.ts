/**
 * THE NEWS DESK (ADR-082).
 *
 * Reads a season's franchise events one at a time and publishes an edition for each calendar
 * week that had news: `PRESS_STORY_PUBLISHED` events, ranked and capped. Once a champion is
 * crowned and the offseason starts, it publishes the season in review. It only reads; nothing it
 * does reaches the game (Spec #7 §1: narrative may not manufacture facts).
 *
 * Given a hometown (ADR-111), each edition leads with that team's own game, told from its side
 * (`lead.ts`), and the other headlines leave that game to the lead.
 *
 * Same input and events → the same news, word for word (Iron Rule 4).
 */
import {
  createRng, DEFAULT_LEAGUE_RULES,
  type CalendarPhase, type CalendarStamp, type ConferenceId, type FranchiseEvent, type FranchiseEventEnvelope, type GameId,
  type GameKind, type GameResult, type LeagueStructure, type Rng, type SeasonRecord, type SeasonSchedule, type StorylineState, type TeamId,
} from "@ff/contracts";
import { indexLeague, type LeagueIndex, type TeamNames } from "./league.js";
import { leadStory, localFieldStory, toldByLead, type LeadPlan } from "./lead.js";
import { createPlayerBook, whoTheyAre, type PlayerCard } from "./players.js";
import { gamesLeft, lateRaceGames, raceStories, type RaceMarks } from "./race.js";
import { applyResults, emptyRecords, type Records } from "./records.js";
import { fieldStories, playoffStory, reviewStories, ROUND_LABEL, seedsOf } from "./season.js";
import { DEFAULT_PER_WEEK, MAX_PER_KIND, ONCE_A_SEASON, type Candidate } from "./stories.js";
import { weeklyCandidates } from "./weekly.js";
import { createStaffBeat, type StaffSeat, type StaffView } from "./staff.js";
import { writeHeadline, WORDING, type Wording } from "./words.js";
import { ARC_HEADLINES, BIG_GAME, createStoryRoom, type StorylineEnvelope } from "../stories/room.js";

export interface NewsInput {
  /** The season's seed; the desk's dice are forked from it under "narrative:news". */
  readonly seed: string;
  readonly structure: LeagueStructure;
  readonly teams: readonly TeamNames[];
  /** For next week's games (previews) and the games each team has left (the playoff race). */
  readonly schedule: SeasonSchedule;
  /** Playoff teams per conference; the league rules' 7 unless given. */
  readonly playoffTeams?: number;
  /** Headlines a regular-season week keeps; the owner's Q4 is 4. */
  readonly perWeek?: number;
  /** The headline wording; the content file unless a test swaps it. */
  readonly wording?: Wording;
  /**
   * ADR-084: who sat in each head coach and coordinator seat, and how the staff felt, when the
   * stream starts. Absent: the desk learns seats only from hires, and every view starts professional.
   */
  readonly staff?: readonly StaffSeat[];
  readonly views?: readonly StaffView[];
  /** ADR-100 S1: the storylines a save kept, live and ended. Absent: none yet. */
  readonly storylines?: readonly StorylineState[];
  /** ADR-100 Q2: the user's team, which gets more storylines. Absent: every team alike. */
  readonly focus?: TeamId;
  /**
   * ADR-100 S2: the league's finished seasons a save kept, for droughts and dynasties, what each team
   * was expected to win, and head coaches' tenures. Absent: none yet.
   */
  readonly seasons?: readonly SeasonRecord[];
  /**
   * ADR-100 step 3: a card for each player, his public facts as they stand when the stream starts (ages for
   * the season the schedule is for). Absent: no player is in the news, as before step 3.
   */
  readonly players?: readonly PlayerCard[];
  /** ADR-100 step 3: this season's salary cap, to read what a new deal pays (the next ones come by `CAP_SET`). */
  readonly cap?: number;
  /** ADR-111: the city this paper is printed in: its own game leads every week's edition. Absent: the league's paper, as ever. */
  readonly hometown?: TeamId;
}

export type StoryEnvelope = FranchiseEventEnvelope & { event: Extract<FranchiseEvent, { type: "PRESS_STORY_PUBLISHED" }> };

export interface Edition {
  /** "Week 6", "Wild-card round", "Season review". */
  readonly label: string;
  /** The day the week's games were played, or the week's last event when it had none. */
  readonly at: CalendarStamp;
  readonly stories: readonly StoryEnvelope[];
  /** ADR-111: the hometown's own game, above everything else. Absent without a hometown, and in a week it didn't play. */
  readonly lead?: Lead;
  /** ADR-111, amendment 1: the line under a story whose headline doesn't say who its men are, by the story's `seq`. Only with a hometown. */
  readonly who?: Readonly<Record<number, string>>;
}

export interface Lead {
  readonly story: StoryEnvelope;
  /** The line under the headline: the score, where the team stands, what comes next. */
  readonly deck: string;
}

export interface NewsDesk {
  /** ADR-100 step 3: cards for men the desk has not met (a draft class), or newer ones; ages are for `season`. */
  meet(cards: readonly PlayerCard[], season: number): void;
  /** Read the next event. Returns the editions it closed: usually none, at a new week one. */
  take(envelope: FranchiseEventEnvelope): Edition[];
  /** The stream has ended: close the last week, and review the season if it has a champion. */
  finish(): Edition[];
  /** "Elmwood Bison 41, Ironvale Comets 17" for a game the desk has seen finish. */
  scoreLine(game: GameId): string | undefined;
  /** ADR-100 S1: the storyline changes since the last call, oldest first (each one `STORYLINE_CHANGED`). */
  storylineChanges(): StorylineEnvelope[];
  /** ADR-100 S1: every storyline kept, live and ended: what a save holds. */
  storylines(): StorylineState[];
}

type Field = readonly { conference: ConferenceId; teams: readonly TeamId[] }[];

interface OpenWeek {
  readonly key: string;
  at: CalendarStamp;
  gameDay: CalendarStamp | null;
  readonly regular: GameResult[];
  readonly playoff: { result: GameResult; kind: GameKind }[];
  field: Field | null;
}

/** How many weeks a phase's first week comes before the opening game, roughly the real year's: when a hurt man's season is lost (ADR-100 step 3). */
const WEEKS_TO_OPENING: Readonly<Partial<Record<CalendarPhase, number>>> = {
  OFF_EVAL: 29, OFF_RESET_FA: 25, OFF_DRAFT: 20, OFF_ROOKIES_OTAS: 16, OFF_SUMMER: 12, TRAINING_CAMP: 6, PRESEASON: 3,
};

const weekKey = (s: CalendarStamp) => `${s.season}/${s.phase}/${s.week}`;

/**
 * Keep the most important stories: no team in two of them, at most `MAX_PER_KIND` of a kind, at
 * most `perWeek` in all, besides the ones that always run. At equal importance a once-a-season
 * story goes first; remaining ties are broken by the dice, so a team's id never decides whether
 * it makes the paper.
 */
export function selectStories(candidates: readonly Candidate[], rng: Rng, perWeek: number): Candidate[] {
  const rare = (c: Candidate) => (ONCE_A_SEASON.has(c.kind) ? 0 : 1);
  const ranked = candidates
    .map((c) => ({ c, key: rng.next() }))
    .sort((a, b) => b.c.importance - a.c.importance || rare(a.c) - rare(b.c) || a.key - b.key)
    .map((x) => x.c);
  const kept = new Set<Candidate>(ranked.filter((c) => c.always === true));
  const teams = new Set([...kept].flatMap((c) => c.teams.map(String)));
  const kinds = new Map<string, number>();
  let capped = 0;
  for (const c of ranked) {
    if (capped >= perWeek) break;
    if (kept.has(c) || c.teams.some((t) => teams.has(String(t)))) continue;
    if ((kinds.get(c.kind) ?? 0) >= MAX_PER_KIND) continue;
    kept.add(c);
    capped++;
    kinds.set(c.kind, (kinds.get(c.kind) ?? 0) + 1);
    for (const t of c.teams) teams.add(String(t));
  }
  return ranked.filter((c) => kept.has(c));
}

function label(week: OpenWeek): string {
  const at = week.gameDay ?? week.at;
  if (at.phase === "REGULAR_SEASON") return `Week ${at.week}`;
  const round = week.playoff[0] === undefined ? undefined : ROUND_LABEL[week.playoff[0].kind];
  if (round !== undefined) return round;
  return week.field !== null ? "Playoff field" : `${at.phase} week ${at.week}`;
}

export function createNewsDesk(input: NewsInput): NewsDesk {
  const league: LeagueIndex = indexLeague(input.structure, input.teams);
  const perWeek = input.perWeek ?? DEFAULT_PER_WEEK;
  const playoffTeams = input.playoffTeams ?? DEFAULT_LEAGUE_RULES.playoffTeamsPerConference;
  const wording = input.wording ?? WORDING;
  const dice = createRng(input.seed, "narrative:news");
  const lastWeek = Math.max(0, ...input.schedule.games.filter((g) => g.kind === "REGULAR").map((g) => g.at.week));
  let records: Records = emptyRecords([...league.teams.values()].map((t) => t.id));
  let open: OpenWeek | null = null;
  let seq = 0;
  let seeds = new Map<string, number>();
  let champion: TeamId | null = null;
  let reviewed = false;
  const marks: RaceMarks = new Map();
  const playoffs: GameResult[] = [];
  const finished = new Map<string, GameResult>();
  const staff = createStaffBeat(league, input.staff ?? [], input.views ?? [], input.seasons ?? []);
  const players = input.players === undefined ? undefined : createPlayerBook(input.players, input.schedule.season, input.cap);
  const room = createStoryRoom({
    league, seats: input.staff ?? [],
    ...(input.storylines === undefined ? {} : { storylines: input.storylines }),
    ...(input.focus === undefined ? {} : { focus: input.focus }),
    ...(input.seasons === undefined ? {} : { seasons: input.seasons }),
    ...(players === undefined ? {} : { players }),
  });

  /** The edition each line was last printed in, and how many have gone out. */
  const said = new Map<string, number>();
  let editions = 0;
  /** Storyline changes not yet handed out, and their own numbering (the paper's stays as it was). */
  let changes: StorylineEnvelope[] = [];
  let changeSeq = 0;

  const hometown = input.hometown;
  /** ADR-111: the lines the leads have used, kept all season, apart from each edition's own. */
  const leadLines = new Set<string>();
  /** How often each week's key has been closed: a week that opens again throws other dice. */
  const closings = new Map<string, number>();

  function storyOf(at: CalendarStamp, c: Candidate, headline: string): StoryEnvelope {
    return {
      seq: seq++,
      at,
      event: {
        type: "PRESS_STORY_PUBLISHED",
        payload: { kind: c.kind, headline, importance: c.importance, teams: [...c.teams], games: [...c.games], subjects: [...(c.players ?? [])] },
      },
    };
  }

  /**
   * `fill` runs only in the room the week's other news leaves (ADR-084 L4: leaks), and so does `more`, a quiet week's
   * further storyline headlines, ahead of it (ADR-100 step 3).
   */
  function publish(
    key: string, title: string, at: CalendarStamp, candidates: readonly Candidate[], fill: readonly Candidate[] = [], arcs: readonly Candidate[] = [],
    more: readonly Candidate[] = [], lead: LeadPlan | null = null,
  ): Edition | null {
    if (lead === null && candidates.length === 0 && fill.length === 0 && arcs.length === 0) return null;
    const rng = dice.fork(key);
    const words = rng.fork("words");
    const used = new Set<string>();
    // ADR-100 §4.3: the week's storyline headlines hold their places; the rest of the news fills the
    // others, a team in a storyline headline not twice (the stories that always run still do).
    const arcTeams = new Set(arcs.flatMap((c) => c.teams.map(String)));
    const others = arcs.length === 0 ? candidates : candidates.filter((c) => c.always === true || !c.teams.some((t) => arcTeams.has(String(t))));
    const chosen = [...selectStories(others, rng.fork("rank"), Math.max(0, perWeek - arcs.length)), ...arcs];
    let space = perWeek - chosen.filter((c) => c.always !== true).length;
    for (const c of more) {
      if (space <= 0 || c.teams.some((t) => chosen.some((x) => x.teams.includes(t)))) continue;
      chosen.push(c);
      space--;
    }
    if (space > 0 && fill.length > 0) {
      const taken = new Set(chosen.flatMap((c) => c.teams.map(String)));
      chosen.push(...selectStories(fill.filter((c) => !c.teams.some((t) => taken.has(String(t)))), rng.fork("fill"), space));
    }
    if (chosen.length === 0 && lead === null) return null;
    // The lead takes its number before the other stories.
    const head: Lead | undefined = lead === null ? undefined : {
      story: storyOf(at, lead, writeHeadline(lead.kind, lead.facts, dice.fork(`${key}/lead`), leadLines, lead.flavor, wording)),
      deck: lead.deck,
    };
    editions++;
    const since = (line: string) => (said.has(line) ? editions - said.get(line)! : Number.POSITIVE_INFINITY);
    const stories = chosen.map((c) => storyOf(at, c, writeHeadline(c.kind, c.facts, words, used, c.flavor, wording, since)));
    for (const line of used) said.set(line, editions);
    const who = hometown === undefined || players === undefined ? [] : stories.flatMap((s, i) => {
      const men = (chosen[i]!.players ?? []).flatMap((id) => players.man(id) ?? []);
      const line = whoTheyAre(men, s.event.payload.headline, league, chosen[i]!.teams[0]);
      return line === undefined ? [] : [[s.seq, line] as const];
    });
    return { label: title, at, stories, ...(head === undefined ? {} : { lead: head }), ...(who.length === 0 ? {} : { who: Object.fromEntries(who) }) };
  }

  /** ADR-111: the lead on the hometown's game of the week, if it played one. */
  function leadOf(week: OpenWeek, day: CalendarStamp, before: Records): LeadPlan | null {
    if (hometown === undefined) return null;
    const theirs = (r: GameResult) => r.home === hometown || r.away === hometown;
    const regular = week.regular.find(theirs);
    const game = regular === undefined
      ? week.playoff.find((p) => theirs(p.result))
      : { result: regular, kind: "REGULAR" as const };
    if (game === undefined) return null;
    return leadStory({
      hometown, game: game.result, gameKind: game.kind, week: day.week, before, after: records,
      league, schedule: input.schedule, seeds, playoffs,
    });
  }

  function close(week: OpenWeek): Edition | null {
    const candidates: Candidate[] = [];
    const day = week.gameDay ?? week.at;
    let raceGames: ReadonlySet<string> = new Set();
    const closing = (closings.get(week.key) ?? 0) + 1;
    closings.set(week.key, closing);
    const key = closing === 1 ? week.key : `${week.key}/${closing}`;
    const before = records;
    if (week.regular.length > 0) {
      // ADR-100 §4.6: the week's late games between two teams still in the race count double in the storylines.
      raceGames = lateRaceGames(input.schedule, day.week, BIG_GAME.lateWeeks, { records: before, league, playoffTeams }, week.regular);
      records = applyResults(before, week.regular);
      candidates.push(...weeklyCandidates({
        week: day.week, results: week.regular, before, after: records, league, schedule: input.schedule,
      }));
      candidates.push(...raceStories({ records, left: gamesLeft(input.schedule, day.week), league, playoffTeams }, marks));
    }
    if (week.field !== null) {
      const field = fieldStories(week.field, records, league);
      // ADR-111: the hometown's own field story, in place of the league's when that is about it too.
      if (hometown === undefined) candidates.push(...field);
      else candidates.push(localFieldStory(week.field, records, league, hometown), ...field.filter((c) => c.teams[0] !== hometown));
    }
    for (const { result, kind } of week.playoff) {
      const story = playoffStory(result, kind, seeds, league);
      if (story !== null) candidates.push(story);
    }
    const beat = staff.close(dice.fork(`${key}/staff`), records);
    candidates.push(...beat.always, ...beat.ranked);
    // ADR-100 step 3: next week's games, and how long the regular season still runs.
    const inSeason = day.phase === "REGULAR_SEASON";
    const next = players !== undefined && inSeason ? input.schedule.games.filter((g) => g.kind === "REGULAR" && g.at.week === day.week + 1) : [];
    const weeksToOpening = inSeason || day.phase === "PLAYOFFS" ? 0 : Math.max(0, (WEEKS_TO_OPENING[day.phase] ?? 0) - day.week);
    const weeksLeft = inSeason ? lastWeek - day.week : day.phase === "PLAYOFFS" ? 0 : lastWeek + weeksToOpening;
    const arcs = room.close(day, records, { raceGames, next, weeksLeft, weeksToOpening });
    for (const event of arcs.changes) changes.push({ seq: changeSeq++, at: day, event });
    // ADR-100 §4.6: the week's one-off stories from the storyline room (a big season), ranked with the rest.
    candidates.push(...arcs.stories);
    // A week with no games: the coaching carousel, or the week's whispers from around the league.
    const quiet = week.regular.length === 0 && week.playoff.length === 0 && week.field === null;
    const title = quiet && beat.always.length > 0 ? "Coaching changes" : quiet && (beat.fill.length > 0 || arcs.headlines.length > 0 || arcs.stories.length > 0) ? "Around the league" : label(week);
    const lead = leadOf(week, day, before);
    const untold = lead === null || hometown === undefined
      ? candidates
      : candidates.filter((c) => !lead.games.some((g) => toldByLead(c, g, hometown)));
    return publish(key, title, day, untold, beat.fill, arcs.headlines, quiet ? arcs.more.slice(0, ARC_HEADLINES.quiet) : [], lead);
  }

  function seasonReview(at: CalendarStamp): Edition[] {
    if (reviewed || champion === null) return [];
    reviewed = true;
    const edition = publish(`${at.season}/review`, "Season review", at, reviewStories(records, league, champion, playoffs));
    return edition === null ? [] : [edition];
  }

  const closeOpen = (): Edition[] => {
    if (open === null) return [];
    const edition = close(open);
    open = null;
    return edition === null ? [] : [edition];
  };

  return {
    meet(cards, season) {
      players?.meet(cards, season);
    },
    take(envelope) {
      const key = weekKey(envelope.at);
      const out = open !== null && open.key !== key ? closeOpen() : [];
      const week: OpenWeek = open ?? { key, at: envelope.at, gameDay: null, regular: [], playoff: [], field: null };
      open = week;
      week.at = envelope.at;
      const e = envelope.event;
      staff.take(e, envelope.at);
      room.take(e, envelope.at);
      players?.take(e, envelope.at); // after the room, which reads each man's place before the event
      if (e.type === "GAME_COMPLETED") {
        finished.set(String(e.payload.result.gameId), e.payload.result);
        week.gameDay ??= envelope.at;
        if (e.payload.kind === "REGULAR") week.regular.push(e.payload.result);
        else if (e.payload.kind !== "PRESEASON") {
          week.playoff.push({ result: e.payload.result, kind: e.payload.kind });
          playoffs.push(e.payload.result);
        }
      } else if (e.type === "PLAYOFF_FIELD_SET") {
        week.field = e.payload.seeds;
        seeds = seedsOf(e.payload.seeds);
      } else if (e.type === "CHAMPION_DECIDED") {
        champion = e.payload.team;
      } else if (e.type === "CALENDAR_PHASE_ENTERED" && e.payload.phase === "OFF_EVAL") {
        out.push(...seasonReview(envelope.at));
      }
      return out;
    },
    finish() {
      const last = open?.at ?? null;
      const out = closeOpen();
      return last === null ? out : [...out, ...seasonReview(last)];
    },
    storylineChanges() {
      const out = changes;
      changes = [];
      return out;
    },
    storylines() {
      return room.storylines();
    },
    scoreLine(game) {
      const g = finished.get(String(game));
      if (g === undefined) return undefined;
      const name = (t: TeamId) => `${league.team(t).city} ${league.team(t).nickname}`;
      const home = `${name(g.home)} ${g.homeScore}`;
      const away = `${name(g.away)} ${g.awayScore}`;
      return g.awayScore > g.homeScore ? `${away}, ${home}` : `${home}, ${away}`;
    },
  };
}

/** The whole season at once: every edition, in order. */
export function writeNews(input: NewsInput, events: readonly FranchiseEventEnvelope[]): Edition[] {
  const desk = createNewsDesk(input);
  return [...events.flatMap((e) => desk.take(e)), ...desk.finish()];
}
