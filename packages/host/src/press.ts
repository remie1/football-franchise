/**
 * ADR-111 H14: the season's papers in your city, one at every stop of the season. They are never saved: the news desk
 * (ADR-082) reads the season's own events again, which gives the same words every time (Iron Rule 4), so a franchise begun
 * before there was a paper has its papers too.
 */
import {
  compareStamps,
  isTruthLayerEvent,
  type CalendarStamp,
  type FranchiseEventEnvelope,
  type GameId,
  type LeagueGame,
  type NewsEdition,
  type NewsStory,
  type RelationshipWord,
  type SaveFile,
  type SeasonSchedule,
  type StaffRole,
} from "@ff/contracts";
import { createNewsDesk } from "@ff/narrative";
import { campaignOf, leagueGame, seasonGames } from "./views.js";

type Desk = ReturnType<typeof createNewsDesk>;
type Edition = ReturnType<Desk["finish"]>[number];
type StoryEnvelope = Edition["stories"][number];
type DeskInput = Parameters<typeof createNewsDesk>[0];

/** The seats the desk keeps an eye on. */
const SEATS: ReadonlySet<StaffRole> = new Set<StaffRole>(["HEAD_COACH", "OC", "DC", "STC", "GM"]);

const eventsOf = (save: SaveFile): readonly FranchiseEventEnvelope[] => save.world.development?.events ?? [];
const viewKey = (v: { from: unknown; of: unknown }): string => JSON.stringify([v.from, v.of]);

/** Who sat in which seat on the season's first day: today's résumés, less the jobs that were given out since. */
export function firstDaySeats(save: SaveFile): NonNullable<DeskInput["staff"]> {
  const { season } = save.calendar;
  const given = new Set(eventsOf(save).flatMap(({ event: e }) =>
    e.type === "STAFF_HIRED" ? [`${String(e.payload.staff)}/${String(e.payload.team)}/${e.payload.role}`] : []));
  return save.world.staff.flatMap(({ id, career }) => career.flatMap(({ team, role, firstSeason, lastSeason }) => {
    const held = team !== undefined && SEATS.has(role) && firstSeason <= season && (lastSeason ?? season) >= season;
    return held && !given.has(`${String(id)}/${String(team)}/${role}`) ? [{ id, team, role, since: firstSeason }] : [];
  }));
}

/** How the staffs felt about each other on that day: a view as the season's first change found it, or as it still stands. */
export function firstDayViews(save: SaveFile): NonNullable<DeskInput["views"]> {
  const before = new Map<string, RelationshipWord>();
  for (const { event: e } of eventsOf(save)) {
    if (e.type === "RELATIONSHIP_CHANGED" && !before.has(viewKey(e.payload))) before.set(viewKey(e.payload), e.payload.before);
  }
  return (save.world.relationships ?? []).map(({ from, of, score }) => {
    const word = before.get(viewKey({ from, of }));
    return word === undefined ? { from, of, score } : { from, of, word };
  });
}

export interface Press {
  /** Read the next of the season's events, from its first on. */
  take(envelope: FranchiseEventEnvelope, schedule: SeasonSchedule): void;
  /** Every paper so far, the newest first. `now`: the save as it stands after the last of the events. */
  papers(now: SaveFile): NewsEdition[];
}

/** `begun`: a save of the season, from any day of it. `nextStop`: the day the league plays on to from a given one. */
export function openPress(begun: SaveFile, nextStop: (at: CalendarStamp) => CalendarStamp): Press {
  const { team } = campaignOf(begun);
  let desk: Desk | undefined;
  let stop = nextStop({ season: begun.calendar.season, phase: "PRESEASON", week: 1, day: 1 });
  /** What the desk has closed for each paper, the open one last. */
  const papers: Edition[][] = [[]];
  const print = (editions: readonly Edition[]): void => void papers.at(-1)!.push(...editions);

  return {
    take(envelope, schedule) {
      if (isTruthLayerEvent(envelope.event)) return;
      desk ??= createNewsDesk({
        seed: begun.worldSeed, structure: begun.world.league, teams: begun.world.teams, schedule,
        staff: firstDaySeats(begun), views: firstDayViews(begun), focus: team, hometown: team,
      });
      while (compareStamps(envelope.at, stop) > 0) {
        print(desk.finish());
        papers.push([]);
        stop = nextStop(stop);
      }
      print(desk.take(envelope));
    },
    papers(now) {
      if (desk !== undefined) print(desk.finish());
      const scheduled = new Map(seasonGames(now).map((g) => [g.gameId, g]));
      /** A game as it stood when the paper came out: one that was still to come has no score. */
      const game = (id: GameId, at: CalendarStamp): LeagueGame[] => {
        const g = scheduled.get(id);
        if (g === undefined) return [];
        const { result, ...still } = leagueGame(now, g);
        return [result === undefined || compareStamps(g.at, at) > 0 ? still : { ...still, result }];
      };
      const story = ({ at, event: { payload: p } }: StoryEnvelope, deck?: string): NewsStory => ({
        kind: p.kind, headline: p.headline, ...(deck === undefined ? {} : { deck }), importance: p.importance,
        games: p.games.flatMap((id) => game(id, at)), yours: p.teams.includes(team),
      });
      return papers.filter((editions) => editions.length > 0).map((editions): NewsEdition => {
        const lead = editions.find((e) => e.lead !== undefined)?.lead;
        return {
          // The playoff field is set on the morning after the last week, and is in that week's paper.
          label: editions[0]!.label, at: editions[0]!.at,
          ...(lead === undefined ? {} : { lead: story(lead.story, lead.deck) }),
          pages: editions.map((e) => ({ label: e.label, stories: e.stories.map((s) => story(s)) })),
        };
      }).reverse();
    },
  };
}
