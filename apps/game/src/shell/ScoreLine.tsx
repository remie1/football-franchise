/** One of your games as a score line, the visitors on the left (the broadcast's look). */
import type { HubView, ScheduleRow } from "@ff/contracts";
import { matchup, nickname } from "../scenes/notes.js";
import { TeamMark } from "./TeamMark.js";

export function ScoreLine({ hub, row, tag }: { hub: HubView; row: ScheduleRow; tag: string }) {
  const { away, home, winner } = matchup(hub.you.team, row);
  return (
    <div className="scoreline">
      {/* Each mark has its own cell, so a team without one leaves the line in order. */}
      <div><TeamMark team={away.team} size={72} /></div><b>{nickname(away.team)}</b><strong className={winner === "away" ? "won" : ""}>{away.score}</strong>
      <span>{tag}</span>
      <strong className={winner === "home" ? "won" : ""}>{home.score}</strong><b>{nickname(home.team)}</b><div><TeamMark team={home.team} size={72} /></div>
    </div>
  );
}
