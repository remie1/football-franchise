/**
 * ADR-081 F1 (c), ruled: candour is a bias, not a skill. Every GM overrates the players he brought
 * in (drafted or signed), the way coordinators overrate the players they coached.
 *
 * A player is his when the player's first deal with the team (the earliest contract the books hold
 * for that player and team) was signed while this GM held the job: on or after the earliest of his
 * GM contracts with the team, or the start of his GM job there when he was seated without one (the
 * GMs seated before GMs were hired). The bias only tilts his wrong reads (`gm.ts`): a sharp read is
 * still the truth.
 */
import { CALENDAR_PHASE_ORDER, compareStamps, type CalendarStamp, type PlayerContract, type StaffContract, type StaffState } from "@ff/contracts";

/** When this GM took over his team: his earliest GM contract there, or his GM job's first season, whichever is earlier. */
export function gmSince(gm: StaffState, staffContracts: readonly StaffContract[]): CalendarStamp | undefined {
  const team = gm.teamId;
  if (team === undefined) return undefined;
  const job = [...gm.career].reverse().find((j) => j.level === "NFL" && j.role === "GM" && j.team === team);
  const fromJob: CalendarStamp | undefined = job === undefined ? undefined : { season: job.firstSeason, phase: CALENDAR_PHASE_ORDER[0]!, week: 0, day: 0 };
  let since = fromJob;
  for (const c of staffContracts) {
    if (c.staff !== gm.id || c.team !== team || c.role !== "GM") continue;
    if (since === undefined || compareStamps(c.signedAt, since) < 0) since = c.signedAt;
  }
  return since;
}

/** The players this GM brought in: those whose first deal with his team was signed on his watch. */
export function broughtInBy(gm: StaffState, contracts: readonly PlayerContract[], staffContracts: readonly StaffContract[]): Set<string> {
  const since = gmSince(gm, staffContracts);
  const out = new Set<string>();
  if (since === undefined) return out;
  const first = new Map<string, CalendarStamp>();
  for (const c of contracts) {
    if (c.team !== gm.teamId) continue;
    const id = String(c.player);
    const at = first.get(id);
    if (at === undefined || compareStamps(c.signedAt, at) < 0) first.set(id, c.signedAt);
  }
  for (const [id, at] of first) if (compareStamps(at, since) >= 0) out.add(id);
  return out;
}
