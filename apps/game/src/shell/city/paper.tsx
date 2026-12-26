/**
 * Your city's paper (ADR-111 D2, D3): the front page on the desk, and on the sheet the whole edition to read, your own
 * game first, then the league's news and the week's scores. The older editions of the season can be opened.
 */
import { useLayoutEffect, useRef } from "react";
import type { GameKind, LeagueGame, NewsEdition, NewsStory, SeasonWeek, TeamLabel, WeekView } from "@ff/contracts";
import { cityOf, paperName } from "../../scenes/cities.js";
import { nickname } from "../../scenes/notes.js";
import { filmKey } from "../films.js";
import { TeamMark } from "../TeamMark.js";
import { useView } from "../useView.js";
import { drawFrontPage, PAGE_SIZE } from "./frontPage.js";
import { editionDate, editionsOf, type CityNews, type CityPaperProps, type CityRoom } from "./room.js";

const ROUNDS: Record<number, GameKind> = { 1: "WILD_CARD", 2: "DIVISIONAL", 3: "CONFERENCE_FINAL", 5: "CHAMPIONSHIP" };

/** The week a paper is about; undefined for a week without games of its own. */
export function weekOf({ at }: NewsEdition): SeasonWeek | undefined {
  if (at.phase === "REGULAR_SEASON") return { kind: "REGULAR", week: at.week };
  const kind = at.phase === "PLAYOFFS" ? ROUNDS[at.week] : undefined;
  return kind === undefined ? undefined : { kind, week: at.week };
}

/** "Scorpions 63, Rangers 57", the winner first; "Rangers at Surf" before it is played. */
export function scoreWord({ away, home, result, neutral }: LeagueGame): string {
  if (result === undefined) return `${nickname(away)} ${neutral ? "and" : "at"} ${nickname(home)}`;
  const sides: [TeamLabel, number][] = [[away, result.away], [home, result.home]];
  return sides.sort((a, b) => b[1] - a[1]).map(([team, score]) => `${nickname(team)} ${score}`).join(", ");
}

/** The film of a played game, by what it goes by. */
function filmOf({ game, away, home, result }: LeagueGame): string {
  return result === undefined ? "" : filmKey(game, { team: away.team, score: result.away }, { team: home.team, score: result.home });
}

/** The scores of the games a story is about, but for those it tells itself. */
function Scores({ story: { games, deck = "" } }: { story: NewsStory }) {
  const words = games.map(scoreWord).filter((word) => !deck.includes(word));
  return words.length === 0 ? null : <p className="scored">{words.join(" · ")}</p>;
}

function Story({ story }: { story: NewsStory }) {
  return (
    <li className={story.yours ? "yours" : undefined}>
      <p className="story-head">{story.headline}</p>
      {story.deck !== undefined && <p>{story.deck}</p>}
      <Scores story={story} />
    </li>
  );
}

export function Edition({ edition, films, onWatch }: { edition: NewsEdition } & Pick<CityPaperProps, "films" | "onWatch">) {
  const { lead } = edition;
  const film = lead?.games.map(filmOf).find((key) => films.has(key));
  return (
    <>
      {lead !== undefined && (
        <article className="lead">
          <h3>{lead.headline}</h3>
          {lead.deck !== undefined && <p>{lead.deck}</p>}
          <Scores story={lead} />
          {film !== undefined && <button type="button" className="watch" onClick={() => onWatch(film)}>Watch the game</button>}
        </article>
      )}
      {edition.pages.map((page) => (
        <section key={page.label}>
          <h3 className="under">{page.label}</h3>
          <ul className="stories">{page.stories.map((story, i) => <Story key={`${i} ${story.headline}`} story={story} />)}</ul>
        </section>
      ))}
    </>
  );
}

function Side({ team, score, won, onTeam }: { team: TeamLabel; score: number | undefined; won: boolean; onTeam: CityPaperProps["onTeam"] }) {
  return (
    <button type="button" className={won ? "score-side won" : "score-side"} aria-label={`${team.name}${score === undefined ? "" : ` ${score}`}`} onClick={() => onTeam(team)}>
      <TeamMark team={team} size={20} />
      <span>{nickname(team)}</span>
      <b>{score}</b>
    </button>
  );
}

/** Every score of a week, yours marked: a team's name opens its folder. */
export function WeekScores({ week, us, onTeam }: { week: WeekView; us: TeamLabel; onTeam: CityPaperProps["onTeam"] }) {
  const yours = (g: LeagueGame): boolean => g.away.team === us.team || g.home.team === us.team;
  return (
    <ul className="week-scores">
      {[...week.games].sort((a, b) => Number(yours(b)) - Number(yours(a))).map((g) => (
        <li key={String(g.game)} className={yours(g) ? "yours" : undefined}>
          <Side team={g.away} score={g.result?.away} won={g.result?.winner === g.away.team} onTeam={onTeam} />
          <Side team={g.home} score={g.result?.home} won={g.result?.winner === g.home.team} onTeam={onTeam} />
        </li>
      ))}
    </ul>
  );
}

/** The buttons to the paper before and the one after, each saying which. */
export function Turner({ editions, open, onLook }: { editions: readonly NewsEdition[]; open: number; onLook: CityPaperProps["onLook"] }) {
  const older = editions[open + 1];
  const newer = editions[open - 1];
  return (
    <nav className="turner" aria-label="Editions">
      {older !== undefined && <button type="button" className="older" onClick={() => onLook({ edition: open + 1 })}>Older: {older.label}</button>}
      {newer !== undefined && <button type="button" className="newer" onClick={() => onLook({ edition: open - 1 })}>Newer: {newer.label}</button>}
    </nav>
  );
}

function Paper({ hub, views, send, look, onLook, films, onWatch, onTeam }: CityPaperProps) {
  const editions = editionsOf({ hub, views });
  const open = Math.min(look.edition ?? 0, Math.max(0, editions.length - 1));
  const edition = editions[open];
  const week = edition === undefined ? undefined : weekOf(edition);
  const got = useView(send, "WEEK", hub, { week });
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.closest(".paper")?.scrollTo(0, 0); }, [open]);
  if (views.NEWS === undefined) return null;
  if (edition === undefined) return <p>The first paper of the season is out after your first game.</p>;
  // Until the answer for this week is there, the last one may be of another.
  const scores = week !== undefined && got?.week.kind === week.kind && got.week.week === week.week ? got : undefined;
  return (
    <div ref={box} className="folder city-paper">
      <h2>{editionDate(edition)}</h2>
      <Turner editions={editions} open={open} onLook={onLook} />
      <Edition edition={edition} films={films} onWatch={onWatch} />
      {scores !== undefined && scores.games.length > 0 && (
        <section>
          <h3 className="under">Scores</h3>
          <WeekScores week={scores} us={hub.you.team} onTeam={onTeam} />
        </section>
      )}
    </div>
  );
}

/** "Week 10 is out". */
function says(news: CityNews): string {
  if (news.views.NEWS === undefined) return "";
  const [newest] = editionsOf(news);
  if (newest === undefined) return "Out after your first game";
  return newest.label.startsWith("Week ") ? `${newest.label} is out` : "A new paper is out";
}

export const paper: CityRoom = {
  name: (hub) => paperName(cityOf(hub.you.team.team)),
  says,
  sub: ({ hub }) => `${cityOf(hub.you.team.team).motto}.`,
  size: PAGE_SIZE,
  draw: drawFrontPage,
  follows: true,
  Paper,
};
