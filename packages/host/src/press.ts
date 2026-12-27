/**
 * ADR-111 H14: the season's papers in your city, one at every stop of the season. They are never saved: the news desk
 * (ADR-082) reads the season's own events again, which gives the same words every time (Iron Rule 4), so a franchise begun
 * before there was a paper has its papers too. It follows the players as well (ADR-100 step 3; amendment 1): your own first of
 * all, and elsewhere the ones everybody knows.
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
import { newsCards } from "@ff/calibration/host";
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

/**
 * The first paper comes out after week 1 and has a page for what was in the news before it: at most `most` stories, yours
 * first, and no more than `ofAKind` of the others about the same sort of thing (CHOSEN).
 */
const BEFORE_THE_SEASON = { label: "Before the season", most: 6, ofAKind: 2 } as const;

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
  /** Before the first event: the league's squads as the season starts, for who is who (what everybody can see, never a rating). */
  meet(squads: Parameters<typeof newsCards>[0]): void;
  /** Read the next of the season's events, from its first on. */
  take(envelope: FranchiseEventEnvelope, schedule: SeasonSchedule): void;
  /** Every paper so far, the newest first. `now`: the save as it stands after the last of the events. */
  papers(now: SaveFile): NewsEdition[];
}

/** `begun`: a save of the season, from any day of it. `nextStop`: the day the league plays on to from a given one. */
export function openPress(begun: SaveFile, nextStop: (at: CalendarStamp) => CalendarStamp): Press {
  const { team } = campaignOf(begun);
  let desk: Desk | undefined;
  let players: DeskInput["players"];
  let stop = nextStop({ season: begun.calendar.season, phase: "PRESEASON", week: 1, day: 1 });
  const opening: CalendarStamp = { season: begun.calendar.season, phase: "REGULAR_SEASON", week: 1, day: 1 };
  /** What the desk has closed for each paper, the open one last. */
  const papers: Edition[][] = [[]];
  const print = (editions: readonly Edition[]): void => void papers.at(-1)!.push(...editions);

  return {
    meet(squads) {
      players = newsCards(squads);
    },
    take(envelope, schedule) {
      if (isTruthLayerEvent(envelope.event)) return;
      desk ??= createNewsDesk({
        seed: begun.worldSeed, structure: begun.world.league, teams: begun.world.teams, schedule,
        staff: firstDaySeats(begun), views: firstDayViews(begun), focus: team, hometown: team,
        ...(players === undefined ? {} : { players }),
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
      /** Who the men of a headline are, where it doesn't say. */
      const who: Readonly<Record<number, string>> = Object.assign({}, ...papers.flat().map((e) => e.who ?? {}));
      /** What was in the news before the season, as it stands when the first paper comes out: a man's last word only. */
      const early = (editions: readonly Edition[], since: readonly Edition[]): NewsStory[] => {
        const told = new Set(since.flatMap((e) => e.stories.flatMap((s) => s.event.payload.subjects)));
        const last = editions.flatMap((e) => e.stories).reverse().filter(({ event: { payload: { subjects } } }) => {
          const again = subjects.some((man) => told.has(man));
          subjects.forEach((man) => told.add(man));
          return !again;
        }).reverse().map((s) => story(s, who[s.seq]));
        const others = last.filter((s) => !s.yours).sort((a, b) => b.importance - a.importance);
        const some = others.filter((s, i) => others.slice(0, i).filter((o) => o.kind === s.kind).length < BEFORE_THE_SEASON.ofAKind);
        return [...last.filter((s) => s.yours), ...some].slice(0, BEFORE_THE_SEASON.most);
      };
      return papers.flatMap((editions): NewsEdition[] => {
        const before = editions.filter((e) => compareStamps(e.at, opening) < 0);   // camp and the preseason
        const since = editions.filter((e) => compareStamps(e.at, opening) >= 0);
        if (since.length === 0) return []; // the first paper comes out after week 1
        const lead = since.find((e) => e.lead !== undefined)?.lead;
        const preseason = early(before, since);
        return [{
          // The playoff field is set on the morning after the last week, and is in that week's paper.
          label: since[0]!.label, at: since[0]!.at,
          ...(lead === undefined ? {} : { lead: story(lead.story, lead.deck) }),
          pages: [
            ...since.map((e) => ({ label: e.label, stories: e.stories.map((s) => story(s, who[s.seq])) })),
            ...(preseason.length > 0 ? [{ label: BEFORE_THE_SEASON.label, stories: preseason }] : []),
          ],
        }];
      }).reverse();
    },
  };
}
