/**
 * @ff/contracts — the constitution.
 * Shared types, event schema, attribute registry, authority tags, seeded PRNG.
 * Spec: docs/design/contracts.md
 * WRITES GO THROUGH THE ORCHESTRATOR ONLY (see .claude/settings.json).
 */
export const CONTRACTS_SCHEMA_VERSION = 1;

export * from "./ids.js";
export * from "./calendar.js";
export * from "./league.js";
export * from "./registry.js";
export * from "./measures.js";
export * from "./rng.js";
export * from "./players.js";
export * from "./staff.js";
export * from "./relationships.js";
export * from "./meeting.js";
export * from "./mood.js";
export * from "./capAdvice.js";
export * from "./storylines.js";
export * from "./snap.js";
export * from "./stem.js";
export * from "./playcalls.js";
export * from "./penalties.js";
export * from "./officials.js";
export * from "./events.js";
export * from "./save.js";
export * from "./host.js";
