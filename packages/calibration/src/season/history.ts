/**
 * The league's finished seasons as a save keeps them (ADR-100 S2, step 2): the seasons the save
 * already held, with each season this run recorded (`SEASON_RECORDED`) put in its place, oldest first.
 * A run carried on from a save made after its champion was decided records that season again,
 * unchanged (`runSeason`'s `recorded`), so carrying on keeps one record a season.
 */
import type { FranchiseEventEnvelope, SeasonRecord } from "@ff/contracts";

export function seasonHistory(kept: readonly SeasonRecord[], events: readonly FranchiseEventEnvelope[]): SeasonRecord[] {
  const bySeason = new Map<number, SeasonRecord>(kept.map((r) => [r.season, r]));
  for (const e of events) if (e.event.type === "SEASON_RECORDED") bySeason.set(e.event.payload.record.season, e.event.payload.record);
  return [...bySeason.values()].sort((a, b) => a.season - b.season);
}
