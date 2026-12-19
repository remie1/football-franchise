/**
 * One season of ADR-087's D5a checks (`playerChecks.ts`): plays the season with an arm's switches on
 * generated squads and the caller default, and sums it up. The coaches are made from the world seed
 * with their depth-chart leanings (C1); the `off` arm plays today's season, coaches untouched.
 *
 * With a stand-in league file, the same on the real NFL's stand-ins (ADR-088), every arm on the file's
 * own season (ADR-087 §2.5), and the summary split by each player's roster group in the file, with
 * the starters the engine fields from the teams' real depth charts (`fieldedStarters`).
 *
 * `aging` (ADR-087 §12.1, AB3; settled, `settleAging`) joins the switches of the arms with
 * development on, the only ones it acts on; `injuryRisk` (AB5) the arms with injuries on, and so does
 * AB6's `healingByAge` and the AB9 refit's `durabilityPerPoint` (S3) and `keepInjuryRecord` (the injury
 * record); AB6's `perContact` only the arm with both on (`both`); `retirement` (AB8) every arm with
 * either switch on. At the defaults (`{}`) every arm is as before.
 */
import { buildLeague, buildStaff } from "@ff/franchise";
import { runRealSeason, type PlayerSwitches } from "./realSeason.js";
import { fieldedStarters, summariseSeason, type RosterGroup, type SeasonCheck } from "./playerChecks.js";
import type { readStandInFile } from "./standInLeague.js";
import { actingRules, agingLabel, type AgingSwitches } from "./agingFlags.js";

export const ARMS = {
  off: undefined,
  development: { development: true, injuries: false },
  injuries: { development: false, injuries: true },
  both: { development: true, injuries: true },
} as const;
export type Arm = keyof typeof ARMS;
export const isArm = (s: string): s is Arm => s in ARMS;

type StandInFile = ReturnType<typeof readStandInFile>;

/** Each stand-in's roster group, from the league file's `provenance.status` (active = the 53). */
export function rosterGroups(file: StandInFile): Map<string, Exclude<RosterGroup, "street">> {
  const status = (file.league.provenance as { status?: Record<string, string> } | null)?.status;
  if (status === undefined) throw new Error("the stand-in league file has no roster status (provenance.status)");
  const group = { active: "53", practice: "practice", reserve: "reserve" } as const;
  return new Map(Object.entries(status).map(([id, s]) => {
    const g = group[s as keyof typeof group];
    if (g === undefined) throw new Error(`stand-in ${id} has an unknown roster status "${s}"`);
    return [id, g];
  }));
}

/** Whether the aging options act on this arm (development on), so its seasons are kept apart under them. */
export const agingActsOn = (arm: Arm): boolean => ARMS[arm]?.development === true;
/** AB5: whether `injuryRisk` acts on this arm (injuries on). */
export const injuryRiskActsOn = (arm: Arm): boolean => ARMS[arm]?.injuries === true;
/** AB8: whether `retirement` acts on this arm (either switch on: every arm but `off`). */
export const retirementActsOn = (arm: Arm): boolean => ARMS[arm] !== undefined;

/** The options (settled) that act on this arm (`actingRules`): the aging options with development on, `injuryRisk` with injuries on. */
export function armRules(arm: Arm, aging: AgingSwitches = {}): AgingSwitches {
  const switches = ARMS[arm];
  return switches === undefined ? {} : actingRules(aging, switches);
}

/**
 * The players' switches an arm plays (ADR-087 §12.1, AB3 and AB5): the arm's own, with the options
 * (settled) that act on it joined (`armRules`: the aging options on the arms with development on,
 * `injuryRisk` on those with injuries on) and only when not the default; every other arm, and every
 * arm at the defaults, is the arm's own switches as before.
 */
export function armSwitches(arm: Arm, aging: AgingSwitches = {}): PlayerSwitches | undefined {
  const switches = ARMS[arm];
  const rules = armRules(arm, aging);
  return switches && agingLabel(rules) !== undefined ? { ...switches, ...rules } : switches;
}

/**
 * The options, checked against the arms chosen (`--arms`): the aging options refused when none of
 * them has development on, `injuryRisk` (and AB6's `healingByAge`), S3's `durabilityPerPoint` and the
 * injury record's `keepInjuryRecord` when none has injuries on, AB6's `perContact` when none has both
 * on, and `retirement` when none has either (AB8), since no arm would play them while the report and
 * caches would carry their name.
 */
export function agingForArms(arms: readonly string[], aging: AgingSwitches): AgingSwitches {
  const { injuryRisk, healingByAge: _healing, perContact, durabilityPerPoint, keepInjuryRecord, retirement, freeAgentsRetire: _free, letGoStop: _stop, hurtRetire: _hurt, dealRates: _deal, ...rest } = aging;
  const name = agingLabel(rest);
  if (name !== undefined && !arms.some((a) => isArm(a) && agingActsOn(a))) {
    throw new SyntaxError(`the aging options (${name}) act only on the arms with development on (development, both); add one to --arms or drop them`);
  }
  if (injuryRisk === "spot" && !arms.some((a) => isArm(a) && injuryRiskActsOn(a))) {
    throw new SyntaxError("--injury-risk spot acts only on the arms with injuries on (injuries, both); add one to --arms or drop it");
  }
  if (perContact !== undefined && !arms.some((a) => isArm(a) && agingActsOn(a) && injuryRiskActsOn(a))) {
    throw new SyntaxError("--per-contact acts only on the arm with growth and injuries both on (both); add it to --arms or drop it");
  }
  if (durabilityPerPoint !== undefined && !arms.some((a) => isArm(a) && injuryRiskActsOn(a))) {
    throw new SyntaxError("--durability-per-point acts only on the arms with injuries on (injuries, both); add one to --arms or drop it");
  }
  if (keepInjuryRecord === true && !arms.some((a) => isArm(a) && injuryRiskActsOn(a))) {
    throw new SyntaxError("--keep-injury-record counts injuries, only on the arms with injuries on (injuries, both); add one to --arms or drop it");
  }
  if (retirement === "choice" && !arms.some((a) => isArm(a) && retirementActsOn(a))) {
    throw new SyntaxError("--retirement choice acts only on the arms with a players' switch on (development, injuries, both); add one to --arms or drop it");
  }
  return aging;
}

export function checkSeason(seed: string, arm: Arm, season = 2027, standIn?: StandInFile, aging: AgingSwitches = {}): SeasonCheck {
  const players = armSwitches(arm, aging);
  // Stand-ins: every arm plays the file's season, the one the switched-on arms must play.
  const played = standIn?.season ?? season;
  const staff = players ? buildStaff(buildLeague(seed), { firstSeason: played, lineups: true }).world.staff : undefined;
  const { rated, run } = runRealSeason({
    seed, season: played,
    ...(standIn ? { rosters: "standin" as const, standIn } : {}),
    ...(players ? { players, ...(staff ? { staff } : {}) } : {}),
  });
  if (rated === undefined) throw new Error("the D5a checks need squads");
  return summariseSeason({
    seed, arm, state: run.state, events: run.events,
    startTeams: rated.league.teams, startPlayers: rated.league.players,
    ...(run.people ? { endPlayers: run.people.players } : {}),
    ...(standIn ? { groups: rosterGroups(standIn), starters: fieldedStarters(rated.league.teams) } : {}),
  });
}
