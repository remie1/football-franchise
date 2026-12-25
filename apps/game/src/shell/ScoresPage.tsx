/** A week's scores with the picker of the week over them, asked of the host. */
import { useEffect, useState } from "react";
import type { HubView, SeasonWeek, StandingsView, TeamLabel, WeekView } from "@ff/contracts";
import { Scores, WeekPicker } from "./leagueWindows.js";
import { ask, type Send } from "./useView.js";
import { gamesWord } from "./words.js";

/**
 * The week asked for, or else the last one that was played (the first before anybody has played). The host
 * gives the next week with a game to play; with none of its games played, the one before it is that week.
 */
export async function scoresAt(send: Send, week?: SeasonWeek): Promise<WeekView | undefined> {
  const view = await ask(send, "WEEK", { week });
  if (view === undefined || week !== undefined || view.games.some((g) => g.result !== undefined)) return view;
  const before = view.weeks[view.weeks.findIndex((w) => w.kind === view.week.kind && w.week === view.week.week) - 1];
  return before === undefined ? view : ask(send, "WEEK", { week: before });
}

export function ScoresPage({ send, hub, week, onWeek, standings, onTeam }: {
  send: Send;
  hub: HubView;
  week: SeasonWeek | undefined;
  onWeek: (week: SeasonWeek) => void;
  standings: StandingsView | null | undefined;
  onTeam?: ((team: TeamLabel) => void) | undefined;
}) {
  const [view, setView] = useState<WeekView>();
  useEffect(() => {
    let live = true;
    void scoresAt(send, week).then((v) => { if (live && v !== undefined) setView(v); });
    return () => { live = false; };
  }, [hub, week?.kind, week?.week]);
  if (view === undefined) return null;
  return (
    <>
      <div className="week-bar">
        <WeekPicker weeks={view.weeks} week={week ?? view.week} onPick={onWeek} />
        <p>{gamesWord(view)}</p>
      </div>
      <Scores view={view} standings={standings} mine={hub.you.team.team} onTeam={onTeam} />
    </>
  );
}
