/**
 * A team's folder, on paper: its season, its roster and its depth chart. The title and the frame are the
 * caller's, who gives each team a folder of its own (`key`).
 */
import { useLayoutEffect, useRef, useState } from "react";
import type { HubView, StandingsView, TeamLabel } from "@ff/contracts";
import { standingWord } from "../scenes/notes.js";
import { Pages } from "./leagueWindows.js";
import { TeamMark } from "./TeamMark.js";
import { useView, type Send } from "./useView.js";
import { DepthChart, Roster, Schedule } from "./windows.js";

/** The folder's title: the team's mark and name, and how it stands under them. */
export function TeamTitle({ team, standings }: { team: TeamLabel; standings: StandingsView | null }) {
  return (
    <div className="folder-title">
      <TeamMark team={team} size={40} />
      <div>
        <h1>{team.name}</h1>
        <p className="meta">{standingWord(standings, team.team)}</p>
      </div>
    </div>
  );
}

const PAGES = [["SCHEDULE", "Season"], ["ROSTER", "Roster"], ["DEPTH_CHART", "Depth chart"]] as const;
type Page = (typeof PAGES)[number][0];

export function TeamFolder({ team, yours, hub, send }: { team: TeamLabel; yours: boolean; hub: HubView; send: Send }) {
  const [page, setPage] = useState<Page>("SCHEDULE");
  // All three at once, so that the folder turns its pages without a gap.
  const of = { team: team.team };
  const season = useView(send, "SCHEDULE", hub, of);
  const men = useView(send, "ROSTER", hub, of);
  const depth = useView(send, "DEPTH_CHART", hub, of);
  const next = season?.games.find((g) => g.result === undefined)?.game;
  const folder = useRef<HTMLDivElement>(null);
  // On a sheet of paper that scrolls, each page starts at its top.
  useLayoutEffect(() => { folder.current!.closest(".paper")?.scrollTo(0, 0); }, [page]);
  return (
    <div ref={folder} className="folder">
      <Pages label="The team's pages" pages={PAGES} page={page} onPick={setPage} />
      {page === "SCHEDULE" && season !== undefined && <Schedule view={season} {...(next === undefined ? {} : { next })} />}
      {page === "ROSTER" && men !== undefined && <Roster view={men} />}
      {page === "DEPTH_CHART" && depth !== undefined && <DepthChart view={depth} yours={yours} />}
    </div>
  );
}
