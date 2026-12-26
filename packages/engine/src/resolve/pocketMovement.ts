/**
 * §7.2's third option — "QB must throw, **move**, or take hit".
 *
 * The engine implemented *throw* and *take hit*. This is *move*, as TWO
 * distinct mechanics rather than one blended "evade":
 *
 *   STEP UP   climb the pocket. Resets or delays EDGE threats; does nothing
 *             against interior penetration, because you cannot climb into a
 *             three-technique. The cheap, common, correct answer, and a QB who
 *             climbs is still a passer.
 *   ESCAPE    leave the pocket, triggering §8.8's scramble drill. Gated by
 *             mobility and improvisation.
 *
 * Selection is deliberately NOT an if-ladder on pocket status. Each available
 * response carries an APPEAL score built from this quarterback's own attributes
 * and the shape of the threat in front of him; one d100 then decides how far
 * down his own preference list the moment pushes him, using the same band→rank
 * mechanic §8.5 uses for target selection. What falls out should be
 * recognisable:
 *
 *   - a statue with high poise stands in and throws (standIn appeal is poise
 *     and patience, though under pocket.sight.signs, plan section 2.8, poise
 *     leaves this appeal and stays on the die: sim/sight.ts's holdAppealUnderSigns;
 *     escape appeal is mobility he does not have);
 *   - a mobile quarterback escapes — but only when the climb lane is gone,
 *     which is exactly what interior penetration takes away;
 *   - a panicky one is pushed off index 0 by a bad roll and bails into a worse
 *     outcome than the one he fled.
 */
import { getAttr } from "@ff/contracts";
import type { AttrId, PlayerState, Rng, RollDetail } from "@ff/contracts";
import { ATTR, attrName } from "../attrs.js";
import type { CheckEmission, ThreatApproach } from "../events.js";
import { actorAttrModifier, bandFor, compact, rollD100, tierFor } from "../rolls.js";
import type { ClimbLaneTunables, Tunables } from "../tunables.js";
import { fromOf } from "./approach.js";
import type { ArrivalClock } from "./rushThreat.js";
import { minTimeToArrival, threatsWithAlignment, urgencySteps } from "./rushThreat.js";

export type PocketResponse = "STAND_IN" | "STEP_UP" | "ESCAPE" | "THROWAWAY";
export type PocketMovementBandLabel = (Tunables["pocketMovement"]["bands"])[number]["label"];

type AppealKey = keyof Tunables["pocketMovement"]["appeal"];

/** One rating term of an appeal: the rating's registry name and its divisor. */
export interface AppealTerm {
  readonly attr: string;
  readonly divisor: number;
}

/** An appeal as `tunables.pocketMovement.appeal` states each one. */
export interface AppealSpec {
  readonly base: number;
  readonly terms: readonly AppealTerm[];
  readonly perUrgencyStep: number;
}

/** One response, scored. Ordered highest-first, this is the QB's preference list. */
export interface ResponseAppeal {
  readonly response: PocketResponse;
  readonly appeal: number;
}

/**
 * ADR-089 step 3 (E5): which threats close the climb lane. INTERIOR, every rule set before step 3
 * and `pocket-1.s3` without `pocket.climbLane`: an INTERIOR-aligned threat. FRONT
 * (`pocket.climbLane`): a threat whose from-class is FRONT (`resolve/approach.ts`'s `fromOf`).
 */
export type ClimbLaneRule = "INTERIOR" | ClimbLaneTunables;

/**
 * A live threat as the climb lane reads it: its alignment always, and its approach, which every
 * `pocket-1` threat carries (P4) and the FRONT rule reads (plan §2.5, critique 2 N4).
 */
export interface ClimbLaneThreat extends ArrivalClock {
  readonly approach?: ThreatApproach;
  /**
   * ADR-089 step 7 (plan §2.6 with §2.4; ADR:375): he won a SIDESTEP against this man on this play,
   * so the man comes from BEHIND and shuts no FRONT lane. Set only under the sidestep leaf, for the
   * men he dodged (`sim/passPlay.ts`); absent everywhere else, so no other lane reading moves.
   */
  readonly behind?: boolean;
}

export interface PocketMovementArgs {
  /** Required, never defaulted: a missed call site must be a compile error. */
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly tick: number;
  /** Rushers currently travelling. Shape, not just count, drives availability. */
  readonly threats: readonly ClimbLaneThreat[];
  /** ADR-089 step 3 (E5): the climb lane rule the play runs (`sim/pocketRules.ts`). Required, never defaulted. */
  readonly climbLane: ClimbLaneRule;
  readonly stepUpsUsed: number;
  /** §8.7 — a throwaway is only legal once the concept has had time to develop. */
  readonly throwawayAvailable: boolean;
  /**
   * ADR-089 step 6 (plan §2.3; AM-13 `escapeCap`): false when the play's one escape is spent, so
   * ESCAPE is not offered. Left out, as every rule set before step 6 and a block without the cap
   * leave it, ESCAPE is offered as today.
   */
  readonly escapeAvailable?: boolean;
  /**
   * ADR-089 step 7 (plan §2.8, AM-20 `signs`): STAND_IN's appeal when the caller states it (the
   * `signs` leaf's, `sim/sight.ts`'s `holdAppealUnderSigns`: poise out of its terms). Left out, as
   * every rule set but that leaf leaves it, `pocketMovement.appeal.standIn` as today.
   */
  readonly standIn?: AppealSpec;
  /** ADR-089 M.17 (R45): THROWAWAY's appeal when the caller states it (the judgment's). Left out, `pocketMovement.appeal.throwaway`. */
  readonly throwaway?: AppealSpec;
  /** ADR-089 distance build (P28b): the felt men of the tick's blocks, joining the urgency (see `rankResponses`). */
  readonly felt?: readonly ArrivalClock[];
  /** ADR-089 distance build (P28b, design 3.5): a felt man in front shuts the climb lane. */
  readonly laneShut?: boolean;
  readonly movementRng: Rng;
}

/**
 * One pick's outcome. `R` is what the ranking ranked: the pocket's responses everywhere but ADR-089
 * step 6's deadline pick (`sim/outs.ts`'s `deadlineRanking`), whose RUN is no `PocketResponse`.
 */
export interface PocketMovementOutcome<R extends string = PocketResponse> {
  readonly response: R;
  readonly band: PocketMovementBandLabel;
  readonly margin: number;
  readonly roll: RollDetail;
  /** Every response he could have taken, best-first. Index 0 is what he wanted. */
  readonly ranked: readonly { readonly response: R; readonly appeal: number }[];
  readonly urgency: number;
  readonly check: CheckEmission;
}

const RESPONSE_BY_APPEAL_KEY: Readonly<Record<AppealKey, PocketResponse>> = {
  standIn: "STAND_IN",
  stepUp: "STEP_UP",
  escape: "ESCAPE",
  throwaway: "THROWAWAY",
};

function attrIdOf(name: string): AttrId {
  const id = (ATTR as Readonly<Record<string, AttrId>>)[name];
  if (id === undefined) throw new Error(`@ff/engine: pocketMovement term "${name}" is not a registry attribute`);
  return id;
}

/**
 * An appeal's score for this quarterback at `urgency`: its base, each rating term rounded on its
 * own against `appealBaseline`, and its urgency term. ADR-089 step 6 (plan §2.11): exported for the
 * deadline pick's appeals (`sim/outs.ts`), which read today's terms. Unchanged in behavior.
 */
export function appealFrom(
  tunables: Tunables,
  qb: PlayerState,
  spec: AppealSpec,
  urgency: number,
): number {
  const baseline = tunables.pocketMovement.appealBaseline;
  const attrTotal = spec.terms.reduce(
    (sum, term) => sum + Math.round((getAttr(qb.attributes.values, attrIdOf(term.attr)) - baseline) / term.divisor),
    0,
  );
  return spec.base + attrTotal + spec.perUrgencyStep * urgency;
}

/**
 * Is the climb lane open? Two ways it is not: somebody is penetrating the
 * interior (you cannot climb into him), or the quarterback has already climbed
 * as far as the pocket goes.
 *
 * ADR-089 step 3 (E5; plan §2.5, "no FRONT threat"): under the climb lane rule FRONT the
 * first way reads the threat's from-class instead of its alignment, so an EDGE man coming THROUGH
 * (a looper the line never touched, a twist's penetrator) closes the lane too, and an INTERIOR man
 * coming round the SIDE (ARC) does not. Under INTERIOR, today's rule, unchanged.
 *
 * ADR-089 step 7 (plan §2.6; ADR:375, :833): under FRONT a man he dodged (`behind`) comes from BEHIND
 * and shuts no lane, whatever his approach; INTERIOR reads alignment only and does not read it.
 */
export function climbLaneOpen(
  tunables: Tunables,
  threats: readonly ClimbLaneThreat[],
  stepUpsUsed: number,
  climbLane: ClimbLaneRule,
  laneShut?: boolean,
): boolean {
  if (stepUpsUsed >= tunables.pocketMovement.stepUp.maxPerPlay) return false;
  // ADR-089 distance build (P28b, design 3.5): a felt man in front of him in his block shuts the lane, as a man through the front does.
  if (laneShut === true) return false;
  if (climbLane === "INTERIOR") return threatsWithAlignment(threats, "INTERIOR").length === 0;
  return !threats.some((t) => {
    if (t.approach === undefined) {
      throw new Error(
        `@ff/engine: the climb lane rule FRONT (pocket.climbLane) read ${String(t.rusher)}'s threat with no approach; every pocket-1 threat carries one (P4)`,
      );
    }
    return t.behind !== true && fromOf(t.approach, t.alignment) === "FRONT";
  });
}

/** The QB's own ranking of the responses available to him, best-first. */
export function rankResponses(args: {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly tick: number;
  readonly threats: readonly ClimbLaneThreat[];
  readonly climbLane: ClimbLaneRule;
  readonly stepUpsUsed: number;
  readonly throwawayAvailable: boolean;
  /** ADR-089 step 6 (plan §2.3): false filters ESCAPE, as `throwawayAvailable` filters THROWAWAY; left out, today's. */
  readonly escapeAvailable?: boolean;
  /**
   * ADR-089 step 5a (D27; the Orchestrator's ruling on the clean pick's urgency): the urgency the
   * appeals are computed at, when the caller states it. Only the clean pick states it (0: a tick
   * whose published `POCKET_STATUS` is CLEAN is an unhurried tick). Left out, as every forced pick
   * leaves it, it is the tick's own, from the nearest threat's time to arrival, as today.
   */
  readonly urgency?: number;
  /** ADR-089 step 7 (plan §2.8): STAND_IN's appeal when the caller states it (the `signs` leaf's); left out, today's. */
  readonly standIn?: AppealSpec;
  /** ADR-089 M.17 (R45): THROWAWAY's appeal when the caller states it (the judgment's); left out, today's. */
  readonly throwaway?: AppealSpec;
  /** ADR-089 distance build (P28b): the felt men of the tick's blocks; their times join the threats' in the urgency. Left out, today's. */
  readonly felt?: readonly ArrivalClock[];
  /** ADR-089 distance build (P28b, design 3.5): a felt man in front shuts the climb lane. Left out, today's. */
  readonly laneShut?: boolean;
}): { readonly ranked: readonly ResponseAppeal[]; readonly urgency: number } {
  const { tunables } = args;
  const t = tunables.pocketMovement;
  const urgency =
    args.urgency ?? urgencySteps(tunables, minTimeToArrival(args.felt === undefined ? args.threats : [...args.threats, ...args.felt], args.tick));
  const canClimb = climbLaneOpen(tunables, args.threats, args.stepUpsUsed, args.climbLane, args.laneShut);

  const scored: ResponseAppeal[] = [];
  for (const key of Object.keys(t.appeal) as AppealKey[]) {
    const response = RESPONSE_BY_APPEAL_KEY[key];
    if (response === "STEP_UP" && !canClimb) continue;
    if (response === "THROWAWAY" && !args.throwawayAvailable) continue;
    if (response === "ESCAPE" && args.escapeAvailable === false) continue;
    const stated = response === "STAND_IN" ? args.standIn : response === "THROWAWAY" ? args.throwaway : undefined;
    const spec: AppealSpec = stated ?? t.appeal[key];
    let appeal = appealFrom(tunables, args.qb, spec, urgency);
    // The bonus that makes interior pressure hurt: with the climb lane gone,
    // leaving is the only way to buy space, so a mobile QB reaches for it.
    if (response === "ESCAPE" && !canClimb) appeal += t.appeal.escape.noClimbLaneBonus;
    scored.push({ response, appeal });
  }

  // Ties break on the fixed declaration order of tunables.pocketMovement.appeal,
  // which `Array.prototype.sort` preserves — no die, so no hidden randomness.
  const ranked = [...scored].sort((a, b) => b.appeal - a.appeal);
  return { ranked, urgency };
}

export function resolvePocketMovement(args: PocketMovementArgs): PocketMovementOutcome {
  const { ranked, urgency } = rankResponses(args);
  if (ranked.length === 0) throw new Error("@ff/engine: pocket movement with no available response");
  return rollRankedResponse({ tunables: args.tunables, qb: args.qb, ranked, urgency, movementRng: args.movementRng });
}

/**
 * The second half of the pick: one d100 on `movementRng` (its own fork, named by the caller), the
 * band, the rank clamp and the `pocket_movement` CHECK, over a preference list already ranked.
 * `resolvePocketMovement` runs it on today's ranking; ADR-089 step 5a's clean pick
 * (`sim/cleanPocket.ts`'s `resolveCleanPick`) runs it on the clean pick's own options, so the two
 * CHECKs share one form (contracts-guardian C1). `ranked` must not be empty. ADR-089 step 6 (plan
 * §2.11): the deadline pick runs it on its own two options, RUN and THROWAWAY, so the ranked type
 * is a parameter (`PocketResponse` unless stated); the roll, the band and the clamp are the same.
 */
export function rollRankedResponse<R extends string = PocketResponse>(args: {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly ranked: readonly { readonly response: R; readonly appeal: number }[];
  readonly urgency: number;
  readonly movementRng: Rng;
}): PocketMovementOutcome<R> {
  const { tunables, ranked, urgency } = args;
  const t = tunables.pocketMovement;
  if (ranked.length === 0) throw new Error("@ff/engine: pocket movement with no available response");

  const testsAttrs = t.checkTerms.map((term) => attrIdOf(term.attr));
  const roll = rollD100(
    args.movementRng,
    compact(
      t.checkTerms.map((term, i) => {
        const id = testsAttrs[i] ?? attrIdOf(term.attr);
        // The attribute half of the source is the REGISTRY'S name, looked up —
        // never the id with its first letter capitalised (contracts.md §1: ids
        // are opaque). Only the "(pocket movement)" qualifier is ours.
        return actorAttrModifier(args.qb, `${attrName(id)} (pocket movement)`, id, term.divisor);
      }),
    ),
  );
  const margin = roll.total - t.target;
  const band = bandFor(t.bands, margin);

  // One roll decides the whole thing (ADR-004): the band names how far down his
  // own preference list the moment pushed him, and the rank is read directly.
  const rank = Math.min(band.takeRank, ranked.length - 1);
  const chosen = ranked[rank];
  if (chosen === undefined) throw new Error("@ff/engine: empty pocket-movement selection pool");

  return {
    response: chosen.response,
    band: band.label,
    margin,
    roll,
    ranked,
    urgency,
    check: {
      // ADR-007: §8.7's `hold_decision` (keep holding or not, against
      // pocketPatience) and this — §7.2's stand / climb / leave / eat it, against
      // poise and awareness — are different checks with different consequences,
      // and calibration can now count them separately.
      checkKind: "pocket_movement",
      actors: [args.qb.bio.id],
      roll,
      target: t.target,
      tier: tierFor(tunables, margin),
      band: band.label,
      margin,
      testsAttrs,
    },
  };
}

/** Kept for calibration/test use; the §17 renderer reads the band off the stream. */
export function pocketMovementBandFor(
  tunables: Tunables,
  margin: number,
): PocketMovementBandLabel {
  return bandFor(tunables.pocketMovement.bands, margin).label;
}
