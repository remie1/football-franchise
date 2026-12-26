/**
 * ADR-089 STEP 4: THE RATING OVERRIDE (step-4 plan §4 "Release probe", AM-7 items 13 and 14;
 * review F9, F10).
 *
 * The step-4 probes play a corpus with one attribute set or raised on chosen men: release 40 against
 * 80 on every player of the flat league, one team's quarterback raised on the generated league, a
 * quarterback's strength or agility raised, one rusher's tackling or speed raised, or one named man
 * raised in a replayed game. This module is that override, and nothing else:
 *
 *  - **Plain data.** A `RatingOverride` names an attribute by its registry id (`registryAttr`, Iron
 *    Rule 5: never a hard-coded field), a target (a role on one side or both, optionally one slot of
 *    it, or one named man) and a change (SET a value, or ADD a delta), so a worker can be handed it
 *    and a record can stamp it (`ratingOverridesKey`, `ratingOverridesDigest`).
 *  - **Pure.** `applyRatingOverrides` returns a new snapshot and never touches the one it is given;
 *    the attribute is written through the registry's own path (`getAttr`, `setAttr`: rounded and
 *    clamped to the 0 to 99 scale). The same snapshot and overrides always give the same snapshot,
 *    so the same seed gives the same game.
 *  - **Absent is today.** No override, or an empty list, returns the snapshot it was given (the same
 *    object), and `runOneGame` takes the path it took before (`RunGameInput.ratings`).
 *
 * Who a role names is read off the snapshot's personnel (`TeamSnapshot.offense`, `.defense`), the
 * way the engine is told who plays where (ADR-006): QB is the quarterback; EDGE the two ends;
 * INTERIOR the two interior linemen; RUSHER the ends then the interior; DEFENSE every man in the
 * defense's personnel, coverage included (the ends, the interior, the linebackers, the corners, then
 * the safeties); ALL every player the team brings (`TeamSnapshot.players`, in key order, offense
 * included). `slot` picks one of the role's men by position in that list (EDGE slot 0 is the first
 * end).
 *
 * ALL_QB is AM-27's (ADR-089 M.17 R50, the judgment's probes): every player listed at QB on the roster the team brings,
 * backups included, where QB is the quarterback in the personnel alone.
 *
 * DEFENSE is ADR-089 step 6's (step-6 plan §5.1, arm H15: "every defender's Speed +10", capped at 99
 * by `setAttr`'s clamp). CHOSEN as the whole defense, coverage included, because the escape's pursuer
 * term reads any card rusher, blitzers included, so a role of the rushers alone would miss a blitzing
 * linebacker or corner; H15's raised Speed also speeds the free-run clock and coverage, which its
 * report prints beside (plan §5.1).
 *
 * **The trait grant** is ADR-089 step 7's (step-7 plan §3.2 K1, §5.1: arm J24 gives every
 * quarterback the trait pocketAwareness), the override's second kind. A `TraitGrant` names a trait by its
 * `TRAIT_REGISTRY_V1` id (Iron Rule 5, as an attribute is named by its registry id) and a target of
 * the same form; every man it reaches holds the trait in `attributes.traits`, the set the engine
 * reads (a quarterback's pocketAwareness is read today by one term of his time budget,
 * `timeBudgetSeconds`; under step 7's LOOKS and ONE_ROLL registrations the engine passes it
 * `traitTerm: false`, so that term leaves and the trait's +10 enters every look or the one roll in
 * its place, plan 2.8 and ruling E, restated by `s2Stream.ts`'s `traitInSight`). It is granted only
 * to a man whose position group the trait's registry entry names
 * (pocketAwareness is the quarterback's), and refused by name otherwise; a man who already holds it
 * keeps the state he has. It is plain data like a rating change, so a list mixing both kinds is
 * applied in order and stamped by the same key and digest (`ratingOverridesKey`,
 * `ratingOverridesDigest`); a list of rating changes alone keys and digests exactly as before, so
 * every recorded digest (step 4's probes, step 6's H13 to H15) stands. The two kinds are told apart
 * by the grant's `trait` field: an override carrying both a trait and an attribute is refused.
 */
import { getAttr, POSITION_GROUP, setAttr, TRAIT_REGISTRY_V1 } from "@ff/contracts";
import type { PlayerState, TraitDefinition } from "@ff/contracts";
import type { GameSnapshot, TeamSnapshot } from "@ff/engine";
import { canonicalise } from "../harness/digest.js";
import { registryAttr } from "./freeRun.js";
import { fnv1a } from "./golden.js";

export const OVERRIDE_ROLES = ["ALL", "QB", "EDGE", "INTERIOR", "RUSHER", "DEFENSE", "ALL_QB"] as const;
export type OverrideRole = (typeof OVERRIDE_ROLES)[number];
export const OVERRIDE_SIDES = ["HOME", "AWAY", "BOTH"] as const;
export type OverrideSide = (typeof OVERRIDE_SIDES)[number];

export type OverrideTarget =
  | { readonly kind: "ROLE"; readonly role: OverrideRole; readonly side: OverrideSide; readonly slot?: number }
  | { readonly kind: "PLAYER"; readonly player: string };

export type OverrideChange = { readonly op: "SET"; readonly value: number } | { readonly op: "ADD"; readonly delta: number };

export interface RatingOverride {
  /** A registry attribute id (`ATTRIBUTE_REGISTRY_V1`), refused if the registry does not declare it. */
  readonly attr: string;
  readonly target: OverrideTarget;
  readonly change: OverrideChange;
}

/** ADR-089 step 7 (arm J24): every man the target reaches holds `trait`, a `TRAIT_REGISTRY_V1` id. */
export interface TraitGrant {
  /** A registry trait id (`TRAIT_REGISTRY_V1`), refused if the registry does not declare it. */
  readonly trait: string;
  readonly target: OverrideTarget;
}

/** One override of either kind: a rating change or a trait grant (told apart by the grant's `trait`). */
export type PlayerOverride = RatingOverride | TraitGrant;

/** Whether an override is a trait grant (it carries `trait`; a rating change never does). */
export function isTraitGrant(o: PlayerOverride): o is TraitGrant {
  return "trait" in o;
}

/** Refuses a target that is not a known role on a known side (with a whole slot, at least 0) or a named man. */
function checkTarget(t: OverrideTarget, where: string): void {
  if (t.kind === "ROLE") {
    if (!(OVERRIDE_ROLES as readonly string[]).includes(t.role)) throw new RangeError(`${where}: no role ${String(t.role)} (${OVERRIDE_ROLES.join(", ")})`);
    if (!(OVERRIDE_SIDES as readonly string[]).includes(t.side)) throw new RangeError(`${where}: no side ${String(t.side)} (${OVERRIDE_SIDES.join(", ")})`);
    if (t.slot !== undefined && (!Number.isInteger(t.slot) || t.slot < 0)) throw new RangeError(`${where}: a slot is a whole number, at least 0`);
  } else if (t.kind === "PLAYER") {
    if (typeof t.player !== "string" || t.player.length === 0) throw new RangeError(`${where}: a named man needs his player id`);
  } else throw new RangeError(`${where}: a target is a ROLE or a PLAYER`);
}

/** Refuses an override that is not plain, whole and on the registry, by name. */
export function checkRatingOverride(o: RatingOverride): void {
  const where = `rating override ${canonicalise(o)}`;
  registryAttr(o.attr);
  checkTarget(o.target, where);
  const c = o.change;
  if (c.op === "SET") {
    if (!Number.isInteger(c.value) || c.value < 0 || c.value > 99) throw new RangeError(`${where}: SET takes a whole rating, 0 to 99`);
  } else if (c.op === "ADD") {
    if (!Number.isInteger(c.delta) || c.delta === 0) throw new RangeError(`${where}: ADD takes a whole, non-zero delta`);
  } else throw new RangeError(`${where}: a change is SET or ADD`);
}

/** The registry's entry for a trait id, refused by name when `TRAIT_REGISTRY_V1` does not declare it. */
function registryTrait(trait: string, where: string): TraitDefinition {
  const def = typeof trait === "string" ? TRAIT_REGISTRY_V1[trait] : undefined;
  if (def === undefined) throw new RangeError(`${where}: "${String(trait)}" is not a trait of TRAIT_REGISTRY_V1`);
  return def;
}

/** Refuses a trait grant that is not plain or not on the registry, or that carries a rating change too, by name. */
export function checkTraitGrant(o: TraitGrant): void {
  const where = `trait grant ${canonicalise(o)}`;
  const extra = o as Partial<Record<"attr" | "change", unknown>>;
  if (extra.attr !== undefined || extra.change !== undefined) throw new RangeError(`${where}: a trait grant names a trait and a target only, never a rating change`);
  registryTrait(o.trait, where);
  checkTarget(o.target, where);
}

/** Refuses an override of either kind that its own check refuses (`checkRatingOverride`, `checkTraitGrant`). */
export function checkPlayerOverride(o: PlayerOverride): void {
  if (isTraitGrant(o)) checkTraitGrant(o);
  else checkRatingOverride(o);
}

function roleOf(team: TeamSnapshot, role: OverrideRole): readonly string[] {
  switch (role) {
    case "ALL":
      return Object.keys(team.players);
    case "ALL_QB":
      return Object.entries(team.players)
        .filter(([, p]) => p.bio.position === "QB")
        .map(([id]) => id);
    case "QB":
      return [String(team.offense.quarterback)];
    case "EDGE":
      return team.defense.edges.map(String);
    case "INTERIOR":
      return team.defense.interior.map(String);
    case "RUSHER":
      return [...team.defense.edges, ...team.defense.interior].map(String);
    case "DEFENSE": {
      const d = team.defense;
      return [...d.edges, ...d.interior, ...d.linebackers, ...d.corners, ...d.safeties].map(String);
    }
  }
}

/** The player ids one override (of either kind) reaches in a snapshot, home's first, each once, in a fixed order. */
export function ratingOverrideTargets(snapshot: GameSnapshot, o: PlayerOverride): readonly string[] {
  checkPlayerOverride(o);
  const t = o.target;
  if (t.kind === "PLAYER") return snapshot.home.players[t.player] !== undefined || snapshot.away.players[t.player] !== undefined ? [t.player] : [];
  const teams = t.side === "HOME" ? [snapshot.home] : t.side === "AWAY" ? [snapshot.away] : [snapshot.home, snapshot.away];
  const out: string[] = [];
  for (const team of teams) {
    const men = roleOf(team, t.role);
    const picked = t.slot === undefined ? men : men[t.slot] === undefined ? [] : [men[t.slot]!];
    for (const id of picked) if (team.players[id] !== undefined && !out.includes(id)) out.push(id);
  }
  return out;
}

/**
 * A man with the trait granted: the same state when he already holds it, else a new state whose
 * `attributes.traits` is his set with the trait added (a new set; his own is never touched). Refused
 * by name when his position group is not one the trait's registry entry names.
 */
function granted(p: PlayerState, o: TraitGrant): PlayerState {
  const def = registryTrait(o.trait, `trait grant ${canonicalise(o)}`);
  const group = POSITION_GROUP[p.bio.position];
  if (!def.positionGroups.includes(group)) {
    throw new RangeError(`trait grant ${canonicalise(o)}: ${String(p.bio.id)} plays ${p.bio.position} (${group}), and ${o.trait} is held only in ${def.positionGroups.join(", ")}`);
  }
  if (p.attributes.traits.has(o.trait)) return p;
  return { ...p, attributes: { ...p.attributes, traits: new Set([...p.attributes.traits, o.trait]) } };
}

function changed(p: PlayerState, o: PlayerOverride): PlayerState {
  if (isTraitGrant(o)) return granted(p, o);
  const id = registryAttr(o.attr);
  const values = p.attributes.values;
  const next = o.change.op === "SET" ? o.change.value : getAttr(values, id) + o.change.delta;
  return { ...p, attributes: { ...p.attributes, values: setAttr(values, id, next) } };
}

/**
 * The snapshot with every override applied in order (a later one sees an earlier one's value), rating
 * changes and trait grants alike. Pure: the given snapshot is not touched, and only the reached men's
 * states are new objects. No override returns the given snapshot itself.
 */
export function applyRatingOverrides(snapshot: GameSnapshot, overrides: readonly PlayerOverride[] | undefined): GameSnapshot {
  if (overrides === undefined || overrides.length === 0) return snapshot;
  const home: Record<string, PlayerState> = { ...snapshot.home.players };
  const away: Record<string, PlayerState> = { ...snapshot.away.players };
  for (const o of overrides) {
    const view: GameSnapshot = { ...snapshot, home: { ...snapshot.home, players: home }, away: { ...snapshot.away, players: away } };
    for (const id of ratingOverrideTargets(view, o)) {
      if (home[id] !== undefined) home[id] = changed(home[id]!, o);
      if (away[id] !== undefined) away[id] = changed(away[id]!, o);
    }
  }
  return { ...snapshot, home: { ...snapshot.home, players: home }, away: { ...snapshot.away, players: away } };
}

/** Every player an override list reaches in a snapshot, each once (the probes' "raised men"). */
export function ratingOverridesReach(snapshot: GameSnapshot, overrides: readonly PlayerOverride[] | undefined): ReadonlySet<string> {
  const out = new Set<string>();
  for (const o of overrides ?? []) for (const id of ratingOverrideTargets(snapshot, o)) out.add(id);
  return out;
}

/**
 * The overrides' canonical text, for a stamp ("none" for none). A rating change's text is as it always
 * was, and a trait grant's names its trait and target, so a list without a grant keys as before.
 */
export function ratingOverridesKey(overrides: readonly PlayerOverride[] | undefined): string {
  if (overrides === undefined || overrides.length === 0) return "none";
  for (const o of overrides) checkPlayerOverride(o);
  return canonicalise(overrides);
}

/** The overrides' digest, for a cache key ("none" for none): of either kind, as `ratingOverridesKey` keys them. */
export function ratingOverridesDigest(overrides: readonly PlayerOverride[] | undefined): string {
  const key = ratingOverridesKey(overrides);
  return key === "none" ? key : fnv1a(key);
}
