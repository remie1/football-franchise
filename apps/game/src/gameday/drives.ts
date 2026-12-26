/** Which drive a play belongs to, and which plays are worth stopping for. */
import type { GamePlay } from "@ff/contracts";

/** A kickoff belongs to the drive it starts, an extra point to the one that ends with it. */
export function driveOf(plays: readonly GamePlay[], n: number): number {
  const play = plays[n];
  if (play?.drive !== undefined) return play.drive;
  const before = plays.slice(0, n).filter((p) => p.drive !== undefined).at(-1)?.drive ?? 0;
  if (play?.kind !== "KICKOFF") return before;
  return plays.slice(n).find((p) => p.drive !== undefined)?.drive ?? before + 1;
}
/** The first play of the drive after play `n`'s: the kick that starts it, if one does. As many as there are when it was the last. */
export function nextDrive(plays: readonly GamePlay[], n: number): number {
  const next = plays.findIndex((_, i) => i > n && driveOf(plays, i) !== driveOf(plays, n));
  return next < 0 ? plays.length : next;
}

/** So many yards make a play a big one. */
const LONG = 20;
/** A play to stop for: points, the ball lost, a try at a field goal, or a long gain. */
export const isBig = ({ kind, end }: GamePlay): boolean =>
  kind !== "EXTRA_POINT" && (kind === "FIELD_GOAL" || end.points !== undefined || end.lost !== undefined || (end.yards ?? 0) >= LONG);
/** The next big play after play `n`; as many as there are when none is left. */
export function bigAfter(plays: readonly GamePlay[], n: number): number {
  const next = plays.findIndex((play, i) => i > n && isBig(play));
  return next < 0 ? plays.length : next;
}
