/** A team's logo. It says nothing by itself: the team's name always stands beside it, or in `title`. */
import type { TeamLabel } from "@ff/contracts";
import { markUrl } from "../scenes/marks.js";

export function TeamMark({ team, size, title }: { team: Pick<TeamLabel, "mark">; size: number; title?: string }) {
  const url = markUrl(team);
  if (url === undefined) return null;
  return <img className="mark" src={url} width={size} height={size} alt={title ?? ""} />;
}

/** A team's mark and name; a button that opens the team where `onTeam` says what that does. */
export function TeamName({ team, size, onTeam }: { team: TeamLabel; size: number; onTeam?: ((team: TeamLabel) => void) | undefined }) {
  const inside = <><TeamMark team={team} size={size} />{team.name}</>;
  return onTeam === undefined
    ? <span className="team">{inside}</span>
    : <button type="button" className="team team-link" onClick={() => onTeam(team)}>{inside}</button>;
}
