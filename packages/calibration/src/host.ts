/**
 * ADR-098 X1 (Charter Amendment 15): the surface the game host (`@ff/host`) may import from
 * calibration, as `@ff/calibration/host`. It is the season command's own way of playing a season,
 * re-exported unchanged. Everything reachable from here must run in a browser (ADR-098 §3): no
 * `node:` import; `host/test/browserBundle.test.ts` bundles it to prove so. Nothing here is new code.
 * ADR-109 D7, Charter Amendment 17: `nextLineup`, who takes the field in a team's next game.
 */
export { runRealSeason, seasonToPlay, officiatingFor, type RealSeasonInput } from "./season/realSeason.js";
export { nextLineup, type LineupPick } from "./league/snapshot.js";
export { readStandInFile } from "./season/standInLeague.js";
export { CALLER_VERSIONS, DEFAULT_CALLER_VERSION, type CallerVersion } from "./caller/anticipate.js";
export { savePlayedWith, seasonRules } from "./season/stamp.js";
export { LEGACY_RULES, rulesTunables } from "./pocket/rules.js";
export { readAgingFlag, seasonAging, seasonPlayers, type AgingFlags } from "./season/agingFlags.js";
