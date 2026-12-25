/**
 * The public's pages, filling the screen in the broadcast's look (style guide §3): scores of any week,
 * the standings and the playoffs, under a head that stays while the page scrolls.
 */
import { useEffect, useRef, useState } from "react";
import type { HubView, SeasonWeek, StandingsView, TeamLabel } from "@ff/contracts";
import { roundWord } from "../scenes/notes.js";
import { Pages, Playoffs } from "./leagueWindows.js";
import { ScoreLine } from "./ScoreLine.js";
import { ScoresPage } from "./ScoresPage.js";
import { useView, type Send } from "./useView.js";
import { Standings } from "./windows.js";
import { whenWord } from "./words.js";

const PAGES = [["SCORES", "Scores"], ["STANDINGS", "Standings"], ["PLAYOFFS", "Playoffs"]] as const;
type Page = (typeof PAGES)[number][0];

export function LeagueOffice({ title, first, week, hub, send, standings, back, onClose, onTeam }: {
  title: string;
  first: Page;
  /** The week the scores open at. */
  week?: SeasonWeek | undefined;
  hub: HubView;
  send: Send;
  standings: StandingsView | null;
  back: string;
  onClose: () => void;
  onTeam?: (team: TeamLabel) => void;
}) {
  const [page, setPage] = useState<Page>(first);
  const [picked, setPicked] = useState(week);
  const body = useRef<HTMLDivElement>(null);
  // The page itself takes the keyboard, so the arrows scroll it.
  useEffect(() => { body.current!.focus({ preventScroll: true }); }, []);
  // In braces: an effect may return nothing but a clean-up, and newer browsers answer a scroll with a promise.
  useEffect(() => { body.current!.scrollTo(0, 0); }, [page]);
  return (
    <section className="air" role="dialog" aria-label={title}>
      <header>
        <h1>{title}</h1>
        <Pages label="Pages" pages={PAGES} page={page} onPick={setPage} />
        <span>{whenWord(hub.calendar)}</span>
        <button type="button" onClick={onClose}>{back}</button>
      </header>
      <div ref={body} className="air-page" tabIndex={-1}>
        {page === "SCORES" && <ScoresPage send={send} hub={hub} week={picked} onWeek={setPicked} standings={standings} onTeam={onTeam} />}
        {page === "STANDINGS" && (
          <>
            {hub.lastGame !== undefined && <ScoreLine hub={hub} row={hub.lastGame} tag={`${roundWord(hub.lastGame)}, final`} />}
            {standings && <Standings view={standings} mine={hub.you.team.team} onTeam={onTeam} />}
          </>
        )}
        {page === "PLAYOFFS" && <PlayoffsPage send={send} hub={hub} onTeam={onTeam} />}
      </div>
    </section>
  );
}

function PlayoffsPage({ send, hub, onTeam }: { send: Send; hub: HubView; onTeam: ((team: TeamLabel) => void) | undefined }) {
  const view = useView(send, "PLAYOFFS", hub);
  return view === undefined ? null : <Playoffs view={view} mine={hub.you.team.team} onTeam={onTeam} />;
}
