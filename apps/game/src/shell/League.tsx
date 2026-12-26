/**
 * The League: the table with a disc for every team and a thread for every game of the week that shows. A disc
 * opens that team's folder, the League Office the public's pages. A league without a table (`stage` null) has
 * only those pages and the folders.
 */
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import type { HubView, SeasonWeek, StandingsView, TeamId, TeamLabel } from "@ff/contracts";
import type { LeagueStage } from "../scenes/LeagueStage.js";
import { standing, standingWord } from "../scenes/notes.js";
import { tableWeek } from "../scenes/tableNotes.js";
import { LeagueOffice } from "./LeagueOffice.js";
import { WeekPicker } from "./leagueWindows.js";
import { pause, type Place } from "./place.js";
import { Sheet, type Frame } from "./Sheet.js";
import { TableButtons } from "./TableButtons.js";
import { TeamFolder } from "./TeamFolder.js";
import { TeamMark } from "./TeamMark.js";
import type { Send } from "./useView.js";
import { sameWeek, useWeek } from "./useWeek.js";
import { gamesWord } from "./words.js";

/** A disc right of this part of the picture has its folder on the left of the screen. */
const RIGHT_SIDE = 0.55;

export const League = forwardRef<Place, {
  stage: LeagueStage | null;
  hub: HubView;
  standings: StandingsView | null;
  open: TeamId | "office" | null;
  onOpen: (at: TeamId | "office" | null) => void;
  send: Send;
  still: boolean;
  playing: boolean;
  onOffice: () => void;
}>(function League({ stage, hub, standings, open, onOpen, send, still, playing, onOffice }, ref) {
  const [picked, setPicked] = useState<SeasonWeek>();
  const { coming, week } = useWeek(send, hub, picked);
  useImperativeHandle(ref, () => ({
    kickoff() {
      setPicked(undefined);
      return pause(still || stage === null ? 0 : 1400);
    },
    whistle() {
      // By its name, so that the host answers with how its games ended.
      setPicked(coming?.week);
      return pause(still || stage === null ? 0 : 3200);
    },
    home: () => setPicked(undefined),
  }));

  useEffect(() => { if (week !== undefined) stage?.write(tableWeek(week)); }, [stage, week]);

  const pages = (title: string, back: string, onClose: () => void) => (
    <LeagueOffice title={title} first="SCORES" week={picked} hub={hub} send={send} standings={standings}
      back={back} onClose={onClose} onTeam={(t: TeamLabel) => onOpen(t.team)} />
  );
  const team = standings === null || open === null || open === "office" ? undefined : standing(standings, open)?.row.team;
  const folder = team === undefined ? null : (
    <TeamSheet key={team.team} stage={stage} team={team} standings={standings} hub={hub} send={send}
      back={stage === null ? "Back to the League Office" : "Back to the table"} onClose={() => onOpen(null)} />
  );
  if (stage === null) return <>{open === null || open === "office" ? pages("The League Office", "Back to the office", onOffice) : folder}</>;
  return (
    <>
      {/* First on the page, so that the keyboard comes to the week before the 32 discs, and back to it from the pages. */}
      {week !== undefined && (
        <div className="table-week" hidden={open !== null} data-keep-clear>
          <WeekPicker weeks={week.weeks} week={week.week} disabled={playing}
            onPick={(w) => setPicked(coming !== undefined && sameWeek(w, coming.week) ? undefined : w)} />
          <p><span>{gamesWord(week)}</span><button data-spot="office" disabled={playing} onClick={() => onOpen("office")}>Scores, standings and playoffs</button></p>
        </div>
      )}
      {standings !== null && <TableButtons stage={stage} standings={standings} week={week} open={open} onOpen={onOpen} />}
      <div className="step-out" hidden={open === null} onClick={() => onOpen(null)} />
      {folder}
      {open === "office" && (
        <>
          <WalkToOffice stage={stage} />
          {pages("The League Office", "Back to the table", () => onOpen(null))}
        </>
      )}
    </>
  );
});

function TeamSheet({ stage, team, standings, hub, send, back, onClose }: {
  stage: LeagueStage | null;
  team: TeamLabel;
  standings: StandingsView | null;
  hub: HubView;
  send: Send;
  back: string;
  onClose: () => void;
}) {
  const go = (to: Frame | null): void => stage?.goTo(to === null ? null : team.team, to ?? {});
  return (
    <Sheet title={<span className="team"><TeamMark team={team} size={40} />{team.name}</span>} sub={standingWord(standings, team.team)}
      wide left={(stage?.at(team.team)?.[0] ?? 0) > RIGHT_SIDE} back={back} go={go} onClose={onClose}>
      <TeamFolder key={team.team} team={team} yours={team.team === hub.you.team.team} hub={hub} send={send} />
    </Sheet>
  );
}

function WalkToOffice({ stage }: { stage: LeagueStage }) {
  useEffect(() => { stage.goTo("office"); return () => stage.goTo(null); }, [stage]);
  return null;
}
