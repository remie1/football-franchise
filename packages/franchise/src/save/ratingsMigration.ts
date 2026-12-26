/**
 * Moving an older save's players to today's ratings list (P19 step F1; ADR-079:38: every player
 * carries every rating, none left absent to read as 50).
 *
 * `readSave` calls this for a save whose `registrySchemaVersion` is behind. The contracts own the
 * migrations (`applyMigration` and the exported `MIGRATION_*` constants); franchise owns the list of
 * them in order and the 50 stored for a rating a migration adds but cannot derive.
 */
import {
  MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6,
  MIGRATION_V6_TO_V7, applyMigration,
  type AttributeMap, type PlayerState, type RegistryMigration,
} from "@ff/contracts";

/**
 * Every registry migration, oldest first. Each later schema bump adds its migration here (P19's F2 added
 * MIGRATION_V4_TO_V5; ADR-102 P1 added MIGRATION_V5_TO_V6; ADR-105 B5
 * added MIGRATION_V6_TO_V7).
 */
export const RATING_MIGRATIONS: readonly RegistryMigration[] = [
  MIGRATION_V1_TO_V2, MIGRATION_V2_TO_V3, MIGRATION_V3_TO_V4, MIGRATION_V4_TO_V5, MIGRATION_V5_TO_V6, MIGRATION_V6_TO_V7,
];

/** League average: what `getAttr` reads for a missing rating. Stored so no player is left without one. */
export const MISSING_RATING = 50;

/**
 * The migrations that take a ratings list from version `from` to `to`, in order, each the one whose
 * `fromVersion` is the version reached so far. Throws a plain `Error` when a step is missing.
 */
export function migrationSteps(from: number, to: number, chain: readonly RegistryMigration[] = RATING_MIGRATIONS): RegistryMigration[] {
  const steps: RegistryMigration[] = [];
  let at = from;
  while (at < to) {
    const step = chain.find((m) => m.fromVersion === at);
    if (!step || step.toVersion <= at) throw new Error(`no migration takes ratings from version ${at}`);
    steps.push(step);
    at = step.toVersion;
  }
  if (at !== to) throw new Error(`the migrations reach ratings version ${at}, not ${to}`);
  return steps;
}

/**
 * The ratings the steps add and leave in place, by id, in order and without repeats. Keyed on the add ops,
 * never on `introducedIn`. The ops are walked in order: a deprecate takes an id out, a rename moves it.
 */
export function addedRatings(steps: readonly RegistryMigration[]): string[] {
  let ids: string[] = [];
  for (const m of steps) for (const op of m.ops) {
    if (op.op === "add") {
      const id = op.attr.id as unknown as string;
      if (!ids.includes(id)) ids.push(id);
    } else if (op.op === "deprecate") {
      ids = ids.filter((id) => id !== (op.id as unknown as string));
    } else {
      const to = op.to as unknown as string;
      ids = ids.flatMap((id) => (id !== (op.from as unknown as string) ? [id] : ids.includes(to) ? [] : [to]));
    }
  }
  return ids;
}

/** One ratings map carried through the steps, then given `MISSING_RATING` for any rating they add that it still lacks. */
export function migrateRatings(values: AttributeMap, steps: readonly RegistryMigration[]): AttributeMap {
  let out = values;
  for (const m of steps) out = applyMigration(out, m);
  out = { ...out };
  for (const id of addedRatings(steps)) if (typeof out[id] !== "number") out[id] = MISSING_RATING;
  return out;
}

/** The players with their ratings migrated. Returns new objects; the ones given are not touched. */
export function migratePlayers(players: readonly PlayerState[], steps: readonly RegistryMigration[]): PlayerState[] {
  return players.map((p) => ({ ...p, attributes: { ...p.attributes, values: migrateRatings(p.attributes.values, steps) } }));
}
