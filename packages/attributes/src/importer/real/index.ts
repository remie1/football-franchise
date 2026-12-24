/**
 * The real importer (ADR-088; attributes.md §5). The only module that reads real-player data.
 * Everything it returns carries made-up names; the sealed table is the one join back, and it
 * stays in the local cache.
 */
export * from "./snapshot.js";
export * from "./positions.js";
export * from "./standins.js";
export * from "./rate.js";
export * from "./signals.js";
export * from "./tracking.js";
export * from "./league.js";
export * from "./contracts.js";
export * from "./history.js";
export * from "./picks.js";
export * from "./deadMoney.js";
export * from "./development.js";
export * from "./leagueFile.js";
export * from "./officials.js";
export * from "./teamNames.js";
export * from "./teamColors.js";
export {
  copiedCrews, crewsOfSnapshot, fetchOfficialsSnapshot, officialsSnapshotDir, readOfficialsSnapshot, snapshotTaken,
  type CopiedCrews, type CopiedCrewsBuilt, type OfficialsSnapshot, type SealedTables,
} from "./officialsSnapshot.js";
export type { RosterRow, PlayerRow, CombineRow, DepthRow, ContractRow, SnapRow, InjuryRow, ScheduleRow, OfficialRow, PlayRow } from "./rows.js";
export {
  loadSnapRows, loadSnapshotRows, loadTrackingRows, loadScheduleRows, loadOfficialRows, loadPlayerNames, loadPlayRows,
} from "./rows.js";
// ADR-087 AB7: the stand-ins' past injuries (P8), `standin-injuries`.
export * from "./pastInjuries.js";
export {
  buildPastInjuries, CHAIN_LEFT_WEEKS, KEPT_CLASSES, pastInjuriesMethod, realKind, seasonSpells, SNAPSHOT_SEASON_SPELLS, standInJoin, WEEKS_MEASURE,
  type PastInjuriesReport, type InjurySeasonCounts, type SeasonSpells, type StandInJoin, type WeekStates,
} from "./injurySpells.js";
export {
  copiedPastInjuries, fetchInjuriesSnapshot, injuriesSnapshotDir, nameWords, parquetColumns, pastInjuriesOfSnapshot, readInjurySnapshot,
  type ColumnsOf, type CopiedPastInjuries, type InjurySnapshot, type PastInjuriesBuilt,
} from "./injurySnapshot.js";
export { printoutLeaks, runStandinInjuries, type HeldValues, type LeakCounts, type StandinInjuriesDeps } from "./injuriesCommand.js";
// ADR-100 §12: the stand-in league's real past seasons, `standin-seasons`.
export * from "./pastSeasons.js";
export { fetchSeasonsSnapshot, runStandinSeasons, SEASONS_FILES, verifySeasonsSnapshot, type StandinSeasonsDeps } from "./seasonsCommand.js";
// ADR-102 §4.2 (step 2): the stand-ins' personality, rolled and leaned by their public football record, `standin-personality`.
export * from "./personalityRecord.js";
export {
  leanedSheet, PERSONALITY_RECORD_VERSION, runStandinPersonality, withoutStandinPersonality, withStandinPersonality,
  type StandinLean, type StandinPersonalityDeps, type StandinPersonalityRecord,
} from "./personalityCommand.js";
// ADR-088 R7: the stand-ins' measured skills, from free per-player tracking, charting and play-by-play, `standin-skills`.
export * from "./skillsRecord.js";
export {
  parseSkillOverrides, runStandinSkills, SKILL_OVERRIDES_FILE, SKILLS_RECORD_VERSION, withoutStandinSkills, withStandinSkills,
  type SkillOverrides, type StandinSkillsDeps, type StandinSkillsRecord,
} from "./skillsCommand.js";
