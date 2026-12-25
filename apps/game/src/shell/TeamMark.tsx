/** A team's logo. It says nothing by itself: the team's name always stands beside it, or in `title`. */
import type { TeamLabel } from "@ff/contracts";
import { markUrl } from "../scenes/marks.js";

export function TeamMark({ team, size, title }: { team: Pick<TeamLabel, "mark">; size: number; title?: string }) {
  const url = markUrl(team);
  if (url === undefined) return null;
  return <img className="mark" src={url} width={size} height={size} alt={title ?? ""} />;
}
