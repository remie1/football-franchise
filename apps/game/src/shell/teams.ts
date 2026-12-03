/** The new-franchise team list grouped by conference and division, in the order the host sent them. */
import type { HostReply } from "@ff/contracts";

export type ListedTeam = Extract<HostReply, { kind: "TEAMS" }>["teams"][number];

export function groupTeams(teams: readonly ListedTeam[]): { conference: string; divisions: { division: string; teams: ListedTeam[] }[] }[] {
  const out: { conference: string; divisions: { division: string; teams: ListedTeam[] }[] }[] = [];
  for (const t of teams) {
    let c = out.find((x) => x.conference === t.conference);
    if (!c) out.push((c = { conference: t.conference, divisions: [] }));
    let d = c.divisions.find((x) => x.division === t.division);
    if (!d) c.divisions.push((d = { division: t.division, teams: [] }));
    d.teams.push(t);
  }
  return out;
}
