/**
 * ADR-097 step 0, the real side: each man's season of snaps in the real NFL (nflverse's PFR snap
 * counts, 2013-2024; 2025 is held out, `careers/data.ts`), turned into the lines `measure.ts` counts.
 *
 * Group and age are read exactly as the career baseline reads them (`careers/baseline.ts`, `infoOf`):
 * the group is the one on his weekly roster rows that season (the roster ledger), else the one his
 * snap-count position folds to; the age is whole years on 23 October of the season (`ageOn`) from
 * his birth date on the roster rows, else the player table's. PFR ids are the lines' player ids and
 * never leave this module's caller: only aggregates are output.
 */

import type { Fetcher } from "../ingest/fetcher.js";
import { loadAsset, type AssetManifest } from "../injuries/data.js";
import { PLAYERS_ASSET, SEASONS, rosterAsset, snapAsset } from "../careers/data.js";
import { foldSnapPosition } from "../careers/groups.js";
import { ageOn, addRosterSeason, newLedger, type RosterLedger } from "../careers/measure.js";
import { parseCareerRosters, parseCareerSnaps, parsePlayerIds, type CareerSnapRow, type PlayerIdRow } from "../careers/rows.js";
import { snapSeasons } from "../careers/usage.js";
import { playerSeasons, type GameLine, type InfoOf, type PlayerSeason, type Seasons } from "./measure.js";

/** Snap-count files start in 2013 (2012's is published with a header and no rows). */
export const REAL_SEASONS: readonly number[] = SEASONS.filter((s) => s >= 2013);

/** One snap row as a game line (the PFR id is the player). */
export function gameLineOf(r: CareerSnapRow): GameLine {
  return { season: r.season, gameId: r.gameId, team: r.team, player: r.pfrId, offense: r.offense, defense: r.defense, special: r.special };
}

/**
 * One season's real men: lines from the snap rows, each man's group and age as `infoOf` reads them
 * in the career baseline (roster ledger first, then the snap position and the player table).
 */
export function realSeason(rows: readonly CareerSnapRow[], season: number, ledger: RosterLedger, table: ReadonlyMap<string, PlayerIdRow>): Map<string, PlayerSeason> {
  const positions = snapSeasons(rows, season);
  const gsisOf = (pfr: string): string | null => ledger.pfrToGsis.get(pfr) ?? table.get(pfr)?.gsisId ?? null;
  const info: InfoOf = (pfr) => {
    const g = gsisOf(pfr);
    const facts = g === null ? undefined : ledger.players.get(g);
    const group = facts?.groupBySeason.get(season) ?? foldSnapPosition(positions.get(pfr)?.position ?? null);
    const birth = facts?.birthDate ?? table.get(pfr)?.birthDate ?? null;
    return { group, age: ageOn(birth, season) };
  };
  return playerSeasons(rows.map(gameLineOf), season, info);
}

export interface RealSide {
  readonly seasons: Seasons;
  readonly sources: readonly AssetManifest[];
  readonly counts: { readonly rosterRows: number; readonly snapRows: number };
}

/** Load 2013-2024 from the cache (downloading once what is missing) and count each season. */
export async function loadRealSide(fetcher: Fetcher, log: (line: string) => void = () => {}): Promise<RealSide> {
  const opts = { fetcher, log };
  const sources: AssetManifest[] = [];
  const ledger = newLedger();
  let rosterRows = 0, snapRows = 0;
  for (const season of REAL_SEASONS) {
    const a = await loadAsset(rosterAsset(season), opts);
    sources.push(a.manifest);
    const rows = parseCareerRosters(a.text, season);
    rosterRows += rows.length;
    addRosterSeason(ledger, rows, season);
  }
  const p = await loadAsset(PLAYERS_ASSET, opts);
  sources.push(p.manifest);
  const table = new Map<string, PlayerIdRow>();
  for (const r of parsePlayerIds(p.text)) if (!table.has(r.pfrId)) table.set(r.pfrId, r);
  const seasons = new Map<number, Map<string, PlayerSeason>>();
  for (const season of REAL_SEASONS) {
    const a = await loadAsset(snapAsset(season), opts);
    sources.push(a.manifest);
    const rows = parseCareerSnaps(a.text, season);
    snapRows += rows.length;
    if (rows.length > 0) seasons.set(season, realSeason(rows, season, ledger, table));
    log(`  real ${season}: ${rows.length} snap rows, ${seasons.get(season)?.size ?? 0} men`);
  }
  return { seasons, sources, counts: { rosterRows, snapRows } };
}
