/**
 * ADR-089 step 7, 2.14 (step-7 plan §2.14; arm JF2; AM-21 `hemmed`; P24): THE HEMMED-IN CHOICE, with the
 * drill at a hemmed-in try, under `pocket.feel.hemmed` only.
 *
 * The owner's words (2026-11-27 20:59:04Z, REAL; ADR:4258): "As far as what a QB does if his climb is used, his
 * escape hemmed in and no one is open, this is where decision-making, discipline and pocket feel is a key factor.
 * If the quarterback feels like he's outside of the tackle box then he will likely throw the ball away. If he
 * thinks he's still inside of the tackle box then different QB's will do different things here. He may try to
 * wait and look for an opening in his line to scramble through or he may even try to force one. He may continue
 * to wait for receivers' scramble drills to take affect and find one that's open."
 *
 * Every function here is called by `sim/passPlay.ts` only when the play's rules carry the feel block with the
 * hemmed-in pick, so `legacy`, every bundle of steps 1 to 6, kind T and every tree of the first half call nothing
 * in this file. The pick takes the place of step 6's spent case (`sim/outs.ts`'s `spentBranch`) on the first
 * clean expiry of a play on which his move is used or not offered, his one escape is spent and nobody is open,
 * so it fires only for a passer still in the pocket (his one escape contained or shed, never won: a clean expiry
 * needs him not scrambling, `sim/cleanPocket.ts`'s `cleanExpiry`), once a play. The call site draws its feel for
 * the box first (`sim/feel.ts`'s `boxFeelAt`; at the truth he feels INSIDE and nothing is drawn), then the pick:
 * one `pocket_movement` CHECK, today's ranked pick (`resolve/pocketMovement.ts`'s `rollRankedResponse`: one d100
 * plus poise / 5 plus awareness / 5 against 50, SOUND taking the first option, RUSHED the second, PANICKED the
 * third), at urgency 0 (`HEMMED_URGENCY`), on `movement/t<tick>:hemmed` (`hemmedRng`), over this file's ranking
 * (`hemmedRanking`), its `rollRef` naming that tick's `box_feel` CHECK when one was drawn and none at the truth.
 *
 * The options, three a list in declared order (`HEMMED_OPTIONS`), each scored by `appealFrom` at urgency 0 from
 * AM-21's filed appeals (CHOSEN), ties keeping the declared order: feeling OUTSIDE, THROWAWAY (68 +
 * decisionMaking / 4), LANE (55 + pocketFeel / 2), DRILL (38 + decisionMaking / 4); feeling INSIDE, DRILL (55 +
 * decisionMaking / 2), LANE (55 + pocketFeel / 2), FORCE (35 + discipline / -2). Each term is `Math.round((rating
 * - 70) / divisor)`, so a half goes toward plus infinity: FORCE's term is +5 at discipline 61 and -4 at 79
 * (INFERRED, plan §2.19). At ratings of 60 each the lists score 66, 50, 36 and 50, 50, 40 (INFERRED, plan §2.19):
 * THROWAWAY leads at equal ratings when he feels outside, and a passer with discipline 30 forces first inside.
 * What each option does is the call site's (`sim/passPlay.ts`): THROWAWAY ends the play (cause POCKET_DURESS,
 * `rollRef` the pick's CHECK, `outsideTackleBox` false, his true spot); DRILL gives each eligible receiver with a
 * defender on him one drill rep (step 6's helpers, `sim/outs.ts`), its burst steps going to a pocket-side term,
 * then he holds; LANE holds and waits for his lane (`laneRunOpen`); FORCE tries the escape now, its target raised
 * by `forceTargetRaise` (10, CHOSEN). A LANE or FORCE escape is his second of the play, counted apart from the
 * cap. No die is drawn in this file but by the fork the call site asks for.
 */
import type { PlayerState, Rng } from "@ff/contracts";
import type { BoxFeelBand } from "../events.js";
import { fromOf } from "../resolve/approach.js";
import { appealFrom } from "../resolve/pocketMovement.js";
import type { ClimbLaneRule, ClimbLaneThreat } from "../resolve/pocketMovement.js";
import { threatsWithAlignment } from "../resolve/rushThreat.js";
import type { HemmedTunables, Tunables } from "../tunables.js";

/** 2.14: the hemmed-in pick's four options. LANE and DRILL hold first; THROWAWAY ends the play; FORCE escapes now. */
export type HemmedOption = "THROWAWAY" | "LANE" | "DRILL" | "FORCE";

/** 2.14: one option of the hemmed-in pick, scored. */
export interface HemmedAppeal {
  readonly response: HemmedOption;
  readonly appeal: number;
}

/** 2.14: the pick's urgency, 0 (plan §2.14): it comes on a clean expiry, an unhurried tick. */
export const HEMMED_URGENCY = 0;

/**
 * 2.14 (AM-21 `hemmed`): each list's options in declared order, by what he feels: OUTSIDE is `hemmed.outside`'s
 * three appeals in this order, INSIDE `hemmed.inside`'s (`sim/pocketRules.ts`'s `checkHemmed` holds each list to
 * three appeals in the same order).
 */
export const HEMMED_OPTIONS: Readonly<Record<BoxFeelBand, readonly HemmedOption[]>> = Object.freeze({
  OUTSIDE: Object.freeze(["THROWAWAY", "LANE", "DRILL"] as const),
  INSIDE: Object.freeze(["DRILL", "LANE", "FORCE"] as const),
});

/**
 * 2.14: his ranking at the hemmed-in pick, best first: the list for what he feels, each option at its filed appeal
 * at urgency 0 (`appealFrom`, which reads each rating by registry id), sorted by appeal with ties in the declared
 * order (`Array.prototype.sort` is stable). No die.
 */
export function hemmedRanking(tunables: Tunables, qb: PlayerState, hemmed: HemmedTunables, felt: BoxFeelBand): readonly HemmedAppeal[] {
  const specs = felt === "OUTSIDE" ? hemmed.outside : hemmed.inside;
  const options = HEMMED_OPTIONS[felt];
  if (specs.length !== options.length) {
    throw new Error(`@ff/engine: the hemmed-in pick's ${felt} list has ${String(specs.length)} appeals, not ${String(options.length)} (${options.join(", ")})`);
  }
  const scored = options.map((response, i): HemmedAppeal => {
    const spec = specs[i];
    if (spec === undefined) throw new Error(`@ff/engine: the hemmed-in pick's ${felt} list has no appeal for ${response}`);
    return { response, appeal: appealFrom(tunables, qb, spec, HEMMED_URGENCY) };
  });
  return scored.sort((a, b) => b.appeal - a.appeal);
}

/** 2.14: the fork the hemmed-in pick draws on: `movement/t<tick>:hemmed`, beside `:box`, `:clean`, `:movement` and `:deadline`. */
export function hemmedRng(movementRng: Rng, tick: number): Rng {
  return movementRng.fork(`t${tick.toFixed(1)}:hemmed`);
}

/**
 * 2.14 (plan §2.14, LANE): whether his lane is open for LANE's run: the threat part of the climb-lane rule the
 * play runs (`resolve/pocketMovement.ts`'s `climbLaneOpen` without its step-up count, which this does not read: a
 * run through his line is not a climb, and the climb lane alone would never open after two climbs). Under FRONT
 * no live threat he has registered comes from the FRONT (a man he dodged, `behind`, comes from BEHIND); under
 * INTERIOR no INTERIOR-aligned threat. `threats` is the list the picks read (the men he has registered). No die.
 */
export function laneRunOpen(threats: readonly ClimbLaneThreat[], climbLane: ClimbLaneRule): boolean {
  if (climbLane === "INTERIOR") return threatsWithAlignment(threats, "INTERIOR").length === 0;
  return !threats.some((t) => {
    if (t.approach === undefined) {
      throw new Error(`@ff/engine: LANE's run under the climb lane rule FRONT read ${String(t.rusher)}'s threat with no approach; every pocket-1 threat carries one (P4)`);
    }
    return t.behind !== true && fromOf(t.approach, t.alignment) === "FRONT";
  });
}
