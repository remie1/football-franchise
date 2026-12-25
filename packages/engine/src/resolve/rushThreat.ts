/**
 * §7.2 — RUSHER TIME OF ARRIVAL.
 *
 * The conceptual correction this module exists for: **pocket status describes
 * space, not a countdown to a sack.** Winning a rep does not put a rusher on
 * the quarterback. It starts him TRAVELLING. A won rep produces a threat with
 * an ETA, and the passer has the intervening ticks to throw, climb, or leave.
 *
 * Travel time is a physical quantity — alignment plus path — so the interior /
 * edge asymmetry is emergent rather than asserted:
 *
 *   INTERIOR  a defeated guard leaves ~4-5 yards of straight line to a shotgun
 *             launch point. He arrives almost at once, AND he arrives in the
 *             exact space a step-up would have used. That is why interior
 *             pressure is worth more than edge pressure.
 *   EDGE      a defeated tackle leaves an ARC of 10-12 yards around a corner,
 *             to a spot the quarterback has already vacated by dropping.
 *
 * ADR-005 compliance: no die is thrown in this file. Every value here is a
 * deterministic function of the §7.1 `pass_rush_tick` CHECK that created the
 * threat — its actors, its move, and its margin — all of which are already in
 * the event stream. Nothing is asserted that no roll produced.
 */
import type { PlayerId, Position, ThreatOrigin } from "@ff/contracts";
import { clamp } from "../rolls.js";
import type { Tunables } from "../tunables.js";
import type {
  ResolvedRushAssignment,
  ResolvedShownRusher,
  RunGap,
  RunSide,
  RushAlignment,
  RushMove,
} from "../types.js";
import type { ThreatApproach, ThreatGeometry } from "../events.js";
import type { PassRushBandLabel } from "./passRush.js";
// Type-only, and therefore erased: `./pocket.ts` imports the FUNCTION below, so a
// value import in this direction would be a cycle. The ladder's rung type belongs
// with the ladder (ADR-033) and this file is one of its consumers.
import type { PocketStatusRung } from "./pocket.js";

/**
 * SOMETHING WITH A TIME OF ARRIVAL — whatever the §7.2 clock is counting down.
 *
 * Two things are, and neither is published as a `RUSH_THREAT`. A rusher who
 * beat his block is a `RushThreat` below and reaches the stream in that shape.
 * The pursuit clock a scrambling quarterback runs on (§8.8) is not a pass-rush
 * rep and has no `ThreatOrigin` that would be true of it — `origin` answers
 * "which player, and why", and the pursuit clock names no player at all
 * (ADR-054 §2: its would-be `rusher`/`alignment` are array order and a
 * hardcoded literal, never facts).
 *
 * ADR-054 gave it a publisher — `QB_PURSUIT` — but that event carries only
 * `sinceTick`/`deadlineTick`/`rollRef`, not `rusher`/`alignment`/`origin`, so
 * it is still typed as the weaker `ArrivalClock` here rather than the
 * `RushThreat` it is never handed as. The reasoning that kept it weaker did
 * not change with ADR-054; only "a publisher it never reaches" did — it now
 * reaches one, and that publisher was shaped to fit what this type actually
 * carries, not the other way around.
 */
export interface ArrivalClock {
  readonly rusher: PlayerId;
  readonly alignment: RushAlignment;
  /** Tick of the rep he won. */
  readonly wonAtTick: number;
  /** Tick at which he reaches the quarterback if nothing changes. */
  readonly etaTick: number;
  /**
   * `rngLabel` of the roll that justifies this clock. ADR-004: the ETA asserts
   * nothing the stream cannot already justify, and it points back at what
   * justified it. For the pursuit clock that is the §8.8 escape roll.
   */
  readonly rollRef: string;
}

/**
 * ADR-089 distance build (P28b): a man in his block whom a `:felt` look registered, as a clock. Never a threat: it
 * sits on no threat list, sacks no one and is published nowhere; it is read by must act, the status's arrival floor,
 * the urgency, the lane and the side he breaks to. `etaTick` is the tick plus his felt time, `engaged` is the flag the
 * guess reads by the truth (`GuessedMan`).
 */
export interface FeltClock extends ArrivalClock {
  readonly engaged: true;
}

/**
 * A rusher who is on his way to the quarterback, and therefore a thing the
 * stream states.
 *
 * `origin` is ADR-022 petition 5, ratified: four ways to become a threat, one of
 * which is a won rep, and `rollRef` names the roll the ADR's table says
 * justifies each — the `pass_rush_tick` CHECK for `WON_REP`, the
 * `blitz_recognition` PRESNAP_READ for `UNBLOCKED`, the `blitz_pickup` CHECK for
 * `PICKUP_LOST`, the `stunt_communication` CHECK for `STUNT_LOOPER`. It travels
 * ON the threat rather than being decided at the publication site, because a
 * threat is published up to four times — TRAVELLING, DELAYED, RESET, ARRIVED —
 * and every one of them has to say the same thing about why he is coming.
 */
export interface RushThreat extends ArrivalClock {
  readonly origin: ThreatOrigin;
  /**
   * ADR-066 — THE DECOMPOSITION, LANDED SEPARATELY FROM THE GEOMETRY (owner
   * ruling, August 2026: "take the decomposition, hold the geometry"). What
   * `etaTick` was DIVIDED FROM: one `etaTick` is consistent with any
   * `(distanceYards, closingSpeed)` pair that divides to it, and a mid-flight
   * mechanic (a chip forcing re-acceleration — not built, not foreclosed)
   * needs the pair back, not the quotient, so the pair is carried rather
   * than thrown away at the moment it is computed.
   *
   * ⛔ THIS `distanceYards` IS BACK-DERIVED FROM THE TABLE, AND THE TABLE WAS
   * NEVER DERIVED FROM A DISTANCE. `threatFromWonRep` computes it as
   * `travelSecondsFor(...) × tunables.arrival
   * .nominalClosingSpeedYardsPerSecond` — ONE nominal constant, not a
   * measurement, not geometry, and not varying by rusher, alignment, or
   * anything else. `travelSecondsByAlignmentAndMove` (ADR-061) has never
   * itself been derived from a distance; its own comment gives a physical
   * SCENARIO ("~4-5 yards", "an arc of 10-12 yards") with no stated
   * conversion to seconds anywhere (entry 111). So this field carries HONEST
   * UNITS — it really is yards, not seconds wearing yards' clothes — AND NO
   * PROVENANCE: nobody measured this distance, and a reader who assumes
   * somebody did would be wrong, naturally and reasonably.
   *
   * ✅ IT IS A REAL DISTANCE ONLY WHEN IT IS MEASURED FROM A SNAP SPOT
   * (ADR-090). ADR-066's geometry was halted (owner ruling, August 2026)
   * because it named `gap`/`side`/`dropDepthYards`/rusher depth as the
   * source of a snap position, and those describe ALIGNMENT (where a defender
   * lines up), not where he stands when the ball is snapped. That is this
   * field's SUBJECT CONDITION, which ADR-090's petition S4 sets (the owner's
   * typed yes, 2026-10-31): a snap spot (ADR-090), his entry in the snap
   * picture (`PlayCalls.snap`, published on `PLAY_START`). Where the pair is
   * measured from one (a free runner the free-run clock timed, under
   * `pocket-1.s3`, below) it is the thing it is named for. Every pair
   * `threatFromWonRep` builds (a won rep under every rule set, and a beaten
   * late block) is still the placeholder above: the right units and the
   * right shape, measured from nothing.
   *
   * `closingSpeed` is the SAME nominal constant on every pair
   * `threatFromWonRep` builds, not `ATTR.speed`/`ATTR.acceleration` (the
   * free-run clock's pair, below, reads both), carried per-threat anyway
   * because the point of landing the decomposition first is that the SHAPE
   * does not change when a real value fills it.
   *
   * BOTH ABSENT TOGETHER, NEVER ONE WITHOUT THE OTHER, and only ever present
   * on a `WON_REP` threat `threatFromWonRep` built: the other three origins
   * (`UNBLOCKED`, `PICKUP_LOST`, `STUNT_LOOPER`) are built directly by
   * `sim/preSnap.ts`/`sim/passPlay.ts` off §7.4's own arrival clock, which
   * this change does not touch. `delayThreat`/`arrivedAt` mutate `etaTick`
   * only and leave these two untouched, so where present they describe the
   * ORIGINAL computation at the moment the threat was created, not a
   * running position.
   *
   * ADR-089 STEP 3 (`pocket-1.s3` only; plan §2.6). "Only ever present on a
   * `WON_REP` threat" holds under `legacy`, s1 and s2. Under s3 the pair is
   * on two more threats: a free runner the free-run clock timed
   * (`FreeRunner.onClock`, `sim/freeRunTiming.ts`) carries that clock's whole
   * path in yards, from his spot in ADR-090's snap picture, and the trip's
   * average speed (`resolve/freeRun.ts`), so on him the pair is geometry, not
   * the table above. On a calibration arm that holds an input
   * (`freeRun.hold`) the clock runs on AM-2's reference for that input
   * instead, as P5's text says: a held spot is his group's reference spot,
   * not his own, and held ratings are the reference ratings, not his. A
   * beaten late block (`resolve/lateBlock.ts`) carries the nominal pair of
   * the won rep's travel it was built with. Every other free runner (today's
   * set times) still has neither. The pair reaches
   * `RUSH_THREAT` (contracts petition P5) only when
   * `PocketRules.threatGeometry` is true (a `pocket-1.s3` bundle with the
   * free-run block), and then on every threat of the play that carries it
   * (`sim/passPlay.ts`'s `publishThreat`, through `threatGeometryOf`).
   */
  readonly distanceYards?: number;
  readonly closingSpeed?: number;
  /**
   * ADR-089 P4 — how he got there, §4.0's approach card (`resolve/approach.ts`). Set once, when
   * the threat is built, and only under `pocket-1`; every copy (`delayThreat`, `arrivedAt`) keeps
   * it by spread, so each of its publications says the same thing. Absent under `legacy`: the
   * key is never written. Typed without BLOCKED, as the contract field is, so a threat labelled
   * "still in his block" does not compile.
   */
  readonly approach?: ThreatApproach;
  /**
   * ADR-089 step 3, D16 (`pocket-1.s3` only; plan §2.3): the side he comes from, his own card side,
   * or for a looper his partner's (`resolve/approach.ts`'s `threatSideOf`). Engine-internal: no
   * event carries it, and nothing reads a side at step 3. Absent under `legacy`, s1 and s2, and
   * wherever the card states no side; never defaulted.
   */
  readonly side?: RunSide;
}

/**
 * The band that starts a rusher travelling — §7.1's "rusher wins rep".
 *
 * `satisfies` rather than `: PassRushBandLabel`, deliberately: a type
 * annotation would widen the literal to the whole band union, and the
 * assertion below needs the literal `"RUSHER_WINS_REP"` back out of this
 * constant rather than a second hand-typed copy of the string
 * (Charter §4.1 — derive, don't restate).
 */
const WINNING_BAND = "RUSHER_WINS_REP" satisfies PassRushBandLabel;

/**
 * §7.1's own threshold, read from the table rather than restated: `RUSHER_WINS_REP`'s minimum margin
 * (15 at the committed tunables). Exported for ADR-089 step 4, which reads it for shape L's crossing
 * time (`sim/contactBook.ts`).
 */
export function winMinMargin(tunables: Tunables): number {
  return tunables.passRush.bands.find((b) => b.label === WINNING_BAND)?.minMargin ?? 15;
}

export function startsThreat(band: PassRushBandLabel): boolean {
  return band === WINNING_BAND;
}

/** A blocker win by 15+ resets the rusher — the threat he was is gone. */
export function clearsThreat(tunables: Tunables, band: PassRushBandLabel): boolean {
  return tunables.passRush.pressureProgressByBand[band].reset;
}

/**
 * The band a run of consecutive reps against a still-live threat can retire —
 * §7.1's "contained" row, CALIBRATION-BACKLOG entry 73. `satisfies` for the
 * same reason as `WINNING_BAND`: the literal is read back out here rather than
 * hand-typed a second time.
 */
const CONTAINED_BAND = "BLOCKER_CONTAINS" satisfies PassRushBandLabel;

/**
 * Whether this tick's band continues a run of consecutive containments —
 * the per-matchup counter `tunables.arrival.containRetiresAfterConsecutiveContains`
 * is compared against. Any other band — a win, a gain, a beaten blocker, or a
 * reset — breaks the run, matching the owner's "contained on one tick and free
 * on the next is a real football event" (entry 73): the streak does not
 * survive a tick that was not itself a contain.
 */
export function continuesContainStreak(band: PassRushBandLabel): boolean {
  return band === CONTAINED_BAND;
}

/**
 * §7.1's ONE reset row ("blocker wins by 15+") is not the only way a blocker
 * ends a rusher's threat any more — CALIBRATION-BACKLOG entry 73, ruled on the
 * football regardless of price. A blocker who has recovered position on
 * `containRetiresAfterConsecutiveContains` reps IN A ROW against the same live
 * threat has genuinely re-won the rep in aggregate, even though no single rep
 * crossed the 15-margin threshold that would have reset him outright. See
 * `tunables.ts`'s `arrival.containRetiresAfterConsecutiveContains` for the
 * derivation of the count and what this does and does not assert.
 *
 * `consecutiveContains` is the caller's own running count (`RushMatchup
 * .consecutiveContains` in `sim/passPlay.ts`), not recomputed here — this
 * function is the THRESHOLD TEST, not the counter, the same division of labour
 * `clearsThreat` already has with `advancePressure`.
 */
export function retiresBySustainedContainment(
  tunables: Tunables,
  band: PassRushBandLabel,
  consecutiveContains: number,
): boolean {
  return (
    band === CONTAINED_BAND &&
    consecutiveContains >= tunables.arrival.containRetiresAfterConsecutiveContains
  );
}

/**
 * §7.2 TIME RETIREMENT — owner ruling, July 2026 (closes ADR-049 §9's declared
 * abstention: "no time-based or distance-based threat retirement was priced,
 * because none exists"). A threat whose whole-life ETA is beyond the play's
 * own terminal tick (`tunables.clock.maxTick` — the SAME hard stop
 * `sim/passPlay.ts`'s tick loop already runs its own `while` condition against
 * ("a play that reaches this without resolving is a coverage sack"), not a
 * value chosen for this mechanic) CANNOT ARRIVE: the play is over before he
 * gets there, by construction. Counting him as a live threat that floors the
 * pocket is not a pressure model, it is a PRESENCE model — the same reading
 * that bounded `arrival.pressureWithinSeconds` off `POS_INF`, one channel
 * over again.
 *
 * `tunables.arrival.timeRetirementEnabled` is a pure ON/OFF gate, not a
 * magnitude: there is no second number to derive here, because the one anchor
 * this mechanic has is `clock.maxTick`, which already exists and is not
 * restated — this function reads it directly rather than shadowing it in a
 * second field. See `tunables.ts`'s comment on that field for the two-halves
 * derivation (`DERIVED MECHANIC`, third use) and `match-engine.md` §7.1 for
 * the doc-facing block.
 *
 * `sim/passPlay.ts` calls this at every site that would otherwise leave a
 * threat published live (`TRAVELLING` or `DELAYED` — a fresh win, a
 * step-up's push-back, or a recovering blocker's delay): when the ETA about
 * to be published is beyond the horizon, the SAME tick immediately follows
 * with `RESET` (ADR-007's already-generic word for "this threat is over")
 * instead, and the matchup's threat is cleared. The check runs uniformly
 * over every `ArrivalClock`, not just a won rep's `RushThreat` — TIME
 * retirement is a property of the ETA, not of the `ThreatOrigin` that
 * produced it, and it does not reach the §8.8 pursuit clock at all: that
 * clock is never stored as a matchup's `threat` and never reaches this
 * function's call sites.
 *
 * ⛔ GEOMETRY retirement (a threat whose path a STEP_UP has run him past) is
 * NOT implemented here or anywhere else in the engine. `tunables.ts`'s
 * comment on `timeRetirementEnabled` records why: a calibration instrument
 * priced the two jointly and found the interaction strongly negative (TIME
 * retires most of the same threats GEOMETRY would, because a threat already
 * beyond the play's clock is retired before a later STEP_UP could ever
 * geometry-retire it), which is a reason to record the competition, not a
 * reason to rule against geometry. It is left UNIMPLEMENTED so it is argued
 * on its own football merits later, never inheriting this ruling by default.
 */
export function retiresByTime(tunables: Tunables, threat: ArrivalClock): boolean {
  return tunables.arrival.timeRetirementEnabled && threat.etaTick > tunables.clock.maxTick;
}

/**
 * ============ THE WINNING BAND CANNOT CLEAR ITS OWN THREAT — ASSERTED (CALIBRATION-BACKLOG entry 59) ============
 *
 * `sim/passPlay.ts`'s tick loop tests `startsThreat(rush.band)` BEFORE
 * `clearsThreat(tunables, rush.band)`, in an if/else-if chain. For a tick
 * whose band is `WINNING_BAND`, the first branch always matches, so the
 * second is never evaluated for that band — `clearsThreat(tunables,
 * "RUSHER_WINS_REP")` is dead code at that call site, for any config.
 *
 * Entry 59 asked which of two fixes that calls for: reorder the chain so the
 * branch is reachable (a behaviour change, needing a football argument), or
 * enforce that the branch cannot matter (a config fix, if the value it could
 * never deliver was never a coherent value in the first place).
 *
 * IT IS THE SECOND. `resolve/passRush.ts`'s `bandFor` assigns exactly ONE
 * band per tick from a SINGLE margin, and §7.1's own table (`match-engine.md`
 * §7.1) names only one row that resets a rusher — "blocker wins by 15+"
 * (`BLOCKER_RESETS`) — never the row that says he won. A tick cannot be both
 * `RUSHER_WINS_REP` and `BLOCKER_RESETS`: they are the two opposite ends of
 * the same margin. So `pressureProgressByBand.RUSHER_WINS_REP.reset === true`
 * has no football reading — it would assert that the SAME roll which just
 * started a rusher travelling also retired the threat it just created, off
 * the same die, on the same tick. §7.1's table has no such rep.
 *
 * The ordering is therefore CORRECT football and always was; identity-check
 * evidence for this is recorded in `docs/decisions/CALIBRATION-BACKLOG.md`'s
 * 59-RESULT entry — swapping the branch order changes nothing about today's
 * event stream, because `RUSHER_WINS_REP.reset` is already `false`, which is
 * the only value the football ever supported.
 *
 * That the value on file already happens to be the coherent one is not
 * something to leave to luck (see ADR-036's `tippedBall.qualityBands.DEAD
 * .finalTargetNumber = 0` — a table demanded a value per band and a value
 * appeared). This line is what makes it not luck: `TUNABLES` is `as const`,
 * so `Tunables["passRush"]["pressureProgressByBand"]["RUSHER_WINS_REP"]
 * ["reset"]` is the LITERAL `false`, not `boolean` — and `AssertFalse`
 * rejects anything that is not. `tsc -p tsconfig.test.json` runs before
 * `vitest` (`package.json`'s `test` script), so this is a build failure, not
 * a runtime one, exactly as `resolve/pocket.ts`'s `AssertEmptyUnion` pair is.
 *
 * RED TRIGGER, both directions, named per entry 60's rule:
 *   - FIRES (fails to compile) the instant `pressureProgressByBand
 *     .RUSHER_WINS_REP.reset` becomes anything but the literal `false` — for
 *     EITHER of its two readers, `advancePressure`'s pressure-counter reset
 *     or this file's `clearsThreat` — since one field feeds both and neither
 *     reading is coherent for this band. Proved to fire: `test/rushThreat
 *     .test.ts` instantiates the failing case under `@ts-expect-error`.
 *   - Does NOT fire, and is not meant to, for any of the other five bands.
 *     `startsThreat` is false for all of them, so `clearsThreat` is genuinely
 *     REACHABLE through the same if/else-if chain for `BLOCKER_BEATEN`,
 *     `RUSHER_GAINING`, `STALEMATE`, `BLOCKER_CONTAINS` and `BLOCKER_RESETS`
 *     — their `.reset` values are live tuning knobs today, not comments with
 *     a value's name, and this assertion does not and must not constrain
 *     them. (`BLOCKER_CONTAINS.reset` in particular is a real open question —
 *     CALIBRATION-BACKLOG entry 71-RESULT's "missing mechanic" — and nothing
 *     here stands in its way.)
 */
export type AssertFalse<T extends false> = T;

export type _WinningBandNeverClearsItsOwnThreat = AssertFalse<
  Tunables["passRush"]["pressureProgressByBand"][typeof WINNING_BAND]["reset"]
>;

/**
 * Alignment for a rush assignment. The play call states it; when it does not,
 * the rusher's registry `Position` supplies a base-front default.
 */
export function rushAlignmentFor(
  tunables: Tunables,
  position: Position,
  declared?: RushAlignment,
): RushAlignment {
  if (declared !== undefined) return declared;
  const interior: readonly string[] = tunables.arrival.interiorPositions;
  return interior.includes(position) ? "INTERIOR" : tunables.arrival.defaultAlignment;
}

/**
 * The rush assignment as PLAY_START states it: the alignment RESOLVED, and the
 * side and gap carried through unchanged (ADR-018 petition 2; ADR-073 step 3.1).
 *
 * The asymmetry between the fields is the whole content of this function and is
 * deliberate. `alignment` is resolved because §7.2's time-of-arrival model
 * cannot run without one, so an absent alignment becomes a tunable default and
 * the stream must state which value was actually used. `side` and `gap` have no
 * such consumer in the physics and therefore no default. The engine's slide reads
 * the card's `side` (`sim/preSnap.ts`, the slide-side pickup), the pressure read
 * reads it to place the men it counts and to compare the shown rush with the
 * played one (`sim/pressureRead.ts`, ADR-073 §2.2), and so does playbook's
 * `claim()` when it builds the protection, but all three read the card; none
 * needs a value invented for a rusher whose card said nothing.
 * Substituting one would be inventing the geometry the petition exists to stop
 * being invented. Absent stays absent, and a consumer can tell "the card did not
 * say" from "the card said LEFT".
 *
 * One owner, called from both `sim/passPlay.ts` and `sim/runPlay.ts`, because
 * two copies of "what PLAY_START says about a rusher" is how the pass and run
 * payloads drift apart.
 *
 * `gap` (ADR-065 §P1, `RushAssignment.gap`) is threaded through here as an ECHO
 * (ADR-073 step 3.1): a stream fact, so renderers and diffs can compare the shown
 * rush with the played one field for field. The engine's physics still reads no
 * gap: ADR-066's decomposition (this file's `threatFromWonRep`) reads only
 * `tunables.arrival.nominalClosingSpeedYardsPerSecond`, a single constant. A
 * carry is not a reader. The gap's first reader is playbook's front look
 * (`applyFrontLook`, ADR-073 step 3.5), which places the Stem's shown line by it;
 * that discharged the expiry pin in `packages/playbook/test/gapCarryAcross.test.ts`,
 * and the pin was deleted. That the physics still reads no gap is pinned in this
 * package's `test/shownRush.test.ts` ("the physics reads no gap").
 *
 * `side` and `gap` are REQUIRED keys of the argument (`undefined` when the card
 * said nothing), so a caller that forgets one fails to compile rather than
 * silently dropping it.
 */
export function resolvedRushAssignment(args: {
  readonly rusher: PlayerId;
  readonly move: RushMove;
  readonly alignment: RushAlignment;
  readonly side: RunSide | undefined;
  readonly gap: RunGap | undefined;
}): ResolvedRushAssignment {
  const { rusher, move, alignment, side, gap } = args;
  // `exactOptionalPropertyTypes` — an omitted side or gap is an ABSENT key, not a
  // key whose value is `undefined`, so a consumer's `in` test and its `?.` test
  // agree. Key order is the old one with `gap` last, so a rush entry whose card
  // states no gap serialises exactly as it did before ADR-073 step 3.1.
  return {
    rusher,
    move,
    alignment,
    ...(side === undefined ? {} : { side }),
    ...(gap === undefined ? {} : { gap }),
  };
}

/**
 * A shown rusher as PLAY_START states it (ADR-073 step 3.1): the alignment
 * RESOLVED and the side and gap carried, exactly as `resolvedRushAssignment`
 * states the played rush, with no `move` (a move is played, never shown). The
 * caller resolves the alignment with `rushAlignmentFor`, as for the played rush.
 *
 * One owner for the pass and run payloads, for the reason `resolvedRushAssignment`
 * gives. It throws no dice, and nothing in the engine resolves from what it
 * returns: it is the stream's echo. The pressure read reads the call's own
 * `shownRush` (`sim/pressureRead.ts`), resolving alignment the same way.
 */
export function resolvedShownRusher(args: {
  readonly rusher: PlayerId;
  readonly alignment: RushAlignment;
  readonly side: RunSide | undefined;
  readonly gap: RunGap | undefined;
}): ResolvedShownRusher {
  const { rusher, alignment, side, gap } = args;
  return {
    rusher,
    alignment,
    ...(side === undefined ? {} : { side }),
    ...(gap === undefined ? {} : { gap }),
  };
}

/**
 * How long this rusher needs to cover the ground, given where he started, the
 * path his move takes, and how decisively he won. A rusher who wins by 60 is
 * cleanly past the blocker; one who scrapes a 15 is still fighting through.
 *
 * `position` is OPTIONAL and ADDITIVE — CALIBRATION-BACKLOG entry 155's
 * mechanism half, `tunables.arrival.blockedDepthOffsetSecondsByAlignmentAndDepth`
 * (see that field's comment in `tunables.ts` for the full three-clause
 * duplication note — it is a DELIBERATE COPY of §7.4's free-runner offsets,
 * not the same table, and not shared with it: sharing would let an edit meant
 * for free runners silently move blocked rushers too). Omitting `position`
 * reproduces the pre-155 arithmetic exactly (`depthOffset` below is `0` by
 * construction only when `position` is omitted). Callers that have no
 * `Position` in hand (every existing test in this suite) need change nothing.
 *
 * `depthOffset` is summed into `raw` BEFORE `Math.round`, alongside `base` and
 * the dominance shave, rather than added after quantization — the same
 * treatment those two already get, and required for the same reason: the
 * table's cells are non-zero, so this placement is what keeps the ETA on the
 * tick grid rather than merely quantizing base and dominance and leaving the
 * depth term to drift off it.
 */
export function travelSecondsFor(
  tunables: Tunables,
  alignment: RushAlignment,
  move: RushMove,
  margin: number,
  position?: Position,
): number {
  const t = tunables.arrival;
  const base = t.travelSecondsByAlignmentAndMove[alignment][move];
  const dominanceSteps = Math.floor(
    Math.max(0, margin - winMinMargin(tunables)) / t.dominanceMarginPerHalfTick,
  );
  const depthOffset =
    position === undefined
      ? 0
      : t.blockedDepthOffsetSecondsByAlignmentAndDepth[alignment][freeRunnerDepthFor(tunables, position)];
  const raw = base - dominanceSteps * t.quantizeSeconds + depthOffset;
  const quantized = Math.round(raw / t.quantizeSeconds) * t.quantizeSeconds;
  return Number(clamp(quantized, t.minTravelSeconds, t.maxTravelSeconds).toFixed(1));
}

/**
 * §7.4's THREE STARTING DEPTHS, keyed on the rusher's registry `Position`.
 *
 * The same shape as `rushAlignmentFor` above and for the same reason: a position
 * is not an attribute and this is not `getAttr`'s business, but it IS a registry
 * fact about where a man lines up, and the two lists that partition it are
 * tunables so calibration can move a position between classes without a code
 * change. Everything nobody classified is `BOX`, which is the class §7.4's own
 * sentence describes and the class at offset 0.0.
 */
export type FreeRunnerDepth = "LINE" | "BOX" | "DEEP";

export function freeRunnerDepthFor(tunables: Tunables, position: Position): FreeRunnerDepth {
  const t = tunables.blitzPickup.freeRunnerPath;
  const onLine: readonly string[] = t.onLinePositions;
  if (onLine.includes(position)) return "LINE";
  const deep: readonly string[] = t.deepPositions;
  if (deep.includes(position)) return "DEEP";
  return t.defaultDepthClass;
}

/**
 * §7.4's ARRIVAL CLOCK — how long a man nobody is blocking needs, given where he
 * started. ADR-030 petition 1, Option A, ratified; ADR-031 implements it.
 *
 * DELIBERATELY NOT `travelSecondsFor` ABOVE, and the two live in one file so the
 * difference cannot be missed. That function measures the ground between a
 * BEATEN BLOCKER and the launch point, from the instant the rep was won — a
 * rusher who is already past a body, roughly a second into the play. This one
 * measures the ground between a MAN'S PRE-SNAP ALIGNMENT and the launch point,
 * from the snap, for a rusher no one ever engaged. Same unit, different
 * quantity, different zero, and ADR-030 priced the confusion of the two at about
 * +0.6pp of sack.
 *
 * The base is §7.4's ratified constant and the table is a signed offset on it,
 * so the value 1.5 keeps its meaning: it is the ETA of the second-level box
 * blitzer coming inside, which is the man the doc's sentence is about.
 *
 * `pickupDelaySeconds` is §7.4 step 3's own band delay — the time it costs to
 * get THROUGH a body — and it is summed here rather than at the call site so
 * that one function owns "when does a free runner arrive" and the clamp sees the
 * whole number. `UNBLOCKED` passes 0: nobody touched him.
 *
 * No die (ADR-005). Every input is on the play call or the registry, and the
 * result is published on the `RUSH_THREAT` this produces.
 */
export function freeRunnerArrivalSecondsFor(
  tunables: Tunables,
  alignment: RushAlignment,
  position: Position,
  pickupDelaySeconds: number,
): number {
  const t = tunables.blitzPickup;
  const depth = freeRunnerDepthFor(tunables, position);
  const raw =
    t.freeRunnerArrivalSeconds +
    t.freeRunnerPath.offsetSecondsByAlignmentAndDepth[alignment][depth] +
    pickupDelaySeconds;
  const bounded = clamp(
    raw,
    t.freeRunnerPath.minArrivalSeconds,
    t.freeRunnerPath.maxArrivalSeconds,
  );
  return Number(bounded.toFixed(1));
}

/**
 * The threat a won rep creates.
 *
 * ADR-066 — THE DECOMPOSITION, LANDED FIRST (owner ruling, August 2026: "take
 * the decomposition, hold the geometry" — see `RushThreat.distanceYards`'s
 * comment for the full reasoning and its subject condition). `etaTick` is
 * still exactly `travelSecondsFor(...)`'s answer, DERIVED from a
 * `distanceYards`/`closingSpeed` pair rather than stored as the pair's own
 * quotient directly — the table is still the ONLY computation here, run
 * once, then expressed two ways:
 *
 *   travel        = travelSecondsFor(...)                            (unchanged)
 *   closingSpeed  = tunables.arrival.nominalClosingSpeedYardsPerSecond (ONE constant)
 *   distanceYards = travel × closingSpeed
 *   etaTick       = tick + distanceYards / closingSpeed  ≡  tick + travel
 *
 * ALGEBRAICALLY INERT for any non-zero `closingSpeed`: `distanceYards /
 * closingSpeed` is `(travel × closingSpeed) / closingSpeed`, which reduces to
 * `travel` exactly — this is multiplication immediately undone by division
 * by the identical value, not two independent measurements that happen to
 * agree. `nominalClosingSpeedYardsPerSecond` (7.5) and every `travel` value
 * (multiples of `quantizeSeconds`, 0.5) are exact binary fractions, so the
 * round trip is bit-exact in IEEE-754 double precision, not merely
 * close-enough-after-rounding.
 */
export function threatFromWonRep(args: {
  /** Required, never defaulted: a missed call site must be a compile error. */
  readonly tunables: Tunables;
  readonly rusher: PlayerId;
  readonly alignment: RushAlignment;
  readonly move: RushMove;
  readonly margin: number;
  readonly tick: number;
  /** The `pass_rush_tick` roll that produced this win (ADR-004/007). */
  readonly rollRef: string;
  /**
   * OPTIONAL, threaded straight through to `travelSecondsFor`'s own
   * `position` parameter — see that function's comment. Omitted by every
   * existing call site in this suite; `sim/passPlay.ts`'s production caller
   * supplies `m.rusher.bio.position` (CALIBRATION-BACKLOG entry 155).
   */
  readonly position?: Position;
}): RushThreat {
  const travel = travelSecondsFor(
    args.tunables,
    args.alignment,
    args.move,
    args.margin,
    args.position,
  );
  const closingSpeed = args.tunables.arrival.nominalClosingSpeedYardsPerSecond;
  const distanceYards = travel * closingSpeed;
  return {
    rusher: args.rusher,
    alignment: args.alignment,
    // §7.1's own rep, which is the one origin of the four that a tick produced.
    origin: "WON_REP",
    wonAtTick: args.tick,
    // DERIVED from the pair below, not the other way around (ADR-066 ruling
    // 1) — and, this version, provably identical to `tick + travel`.
    etaTick: Number((args.tick + distanceYards / closingSpeed).toFixed(1)),
    rollRef: args.rollRef,
    distanceYards,
    closingSpeed,
  };
}

/**
 * Winning again does not slow a rusher down: keep whichever arrival is sooner.
 * (It does not speed him up either — he is already past the block.)
 */
export function soonerThreat(existing: RushThreat | undefined, next: RushThreat): RushThreat {
  if (existing === undefined) return next;
  return existing.etaTick <= next.etaTick ? existing : next;
}

/**
 * ADR-089 P5: a threat's distance and closing speed as `RUSH_THREAT` carries them: both, or
 * `undefined` when the threat has neither (a free runner on today's set time). Called only when the
 * play's rules publish the pair (`PocketRules.threatGeometry`). A threat with one and not the other
 * is an engine fault, thrown rather than published half.
 */
export function threatGeometryOf(threat: RushThreat): ThreatGeometry | undefined {
  const { distanceYards, closingSpeed } = threat;
  if (distanceYards === undefined && closingSpeed === undefined) return undefined;
  if (distanceYards === undefined || closingSpeed === undefined) {
    throw new Error(`@ff/engine: the threat of ${String(threat.rusher)} carries one of distanceYards and closingSpeed without the other`);
  }
  return { distanceYards, closingSpeed };
}

/** Push a threat back — what a step-up, or a recovered blocker, does to a rusher. */
export function delayThreat(threat: RushThreat, seconds: number): RushThreat {
  if (seconds === 0) return threat;
  return { ...threat, etaTick: Number((threat.etaTick + seconds).toFixed(1)) };
}

/**
 * THE ARRIVAL THE QUARTERBACK CAUSED — the mirror of `delayThreat`.
 *
 * An ETA is a projection about a passer who STAYS WHERE HE IS: `travelSecondsFor`
 * measures the ground between a beaten blocker and the launch point. §7.2 already
 * accepts that the quarterback's own movement rewrites it — a climb pushes an
 * edge rusher's arrival back, and ADR-007 ratified publishing the ADJUSTED number
 * rather than leaving a consumer to derive it.
 *
 * §8.8's failed escape is the same adjustment in the other direction. He did not
 * stay where he was: he bailed, and `CAUGHT_FROM_BEHIND` is the band that says
 * the bail did not work. The men in the pocket did not have to finish their trip
 * — the passer closed the last of it himself. So the meeting happened at THIS
 * tick, and that is what the arrival states.
 *
 * No die is involved (ADR-005), exactly as no die produces any other ETA. The
 * roll that justifies the change is the §8.8 escape check, which is emitted
 * immediately before it and names this rusher among its actors. `rollRef` is left
 * pointing at the roll that started him coming, per ADR-022 — a threat says the
 * same thing about WHY it exists at every one of its publications, and a step-up's
 * `DELAYED` keeps its `rollRef` for the same reason.
 *
 * A rusher whose ETA has already passed is returned untouched: he got there on
 * his own clock and nothing about him needs restating.
 */
export function arrivedAt(threat: RushThreat, tick: number): RushThreat {
  if (threat.etaTick <= tick) return threat;
  return { ...threat, etaTick: Number(tick.toFixed(1)) };
}

/**
 * The threat CLOSEST TO ARRIVING — the man a quarterback who moves runs into.
 *
 * Total and deterministic, with no die at any level (ADR-005): the identity of a
 * sacker is not a contest the design rolls for, and inventing one would put a
 * result in the stream that no table in the doc produces.
 *
 *   1. the smallest time to arrival, which is §7.2's own measure of "nearest" and
 *      the same quantity `hasArrived` and `pocketFloorFromArrival` read;
 *   2. ties to `priority` — the alignment the escape was already made harder by.
 *      §8.8's target number charges `edgeThreatPenalty` per EDGE threat because
 *      "edge rushers are the contain players", so when two men reach the passer
 *      together the contain player is the one the model has already said walls a
 *      bailing quarterback in. Passed in rather than hard-coded: which alignment
 *      wins a dead heat is a football claim no die settles, so it is a named
 *      tunable (`arrival.simultaneousArrivalPriority`) and calibration can flip it;
 *   3. ties to the lower `PlayerId`, so the answer never depends on the order the
 *      play call happened to list rushers in.
 */
export function nearestThreat<T extends ArrivalClock>(
  threats: readonly T[],
  priority: RushAlignment,
): T | undefined {
  let best: T | undefined;
  for (const threat of threats) {
    if (best === undefined) {
      best = threat;
      continue;
    }
    if (threat.etaTick !== best.etaTick) {
      if (threat.etaTick < best.etaTick) best = threat;
      continue;
    }
    if (threat.alignment !== best.alignment) {
      if (threat.alignment === priority) best = threat;
      continue;
    }
    if (String(threat.rusher).localeCompare(String(best.rusher)) < 0) best = threat;
  }
  return best;
}

/**
 * Ground the rusher loses on the following tick's rep. A threat is not frozen
 * at the moment it was created: a tackle who recovers position is not
 * un-beaten, but the man he beat is arriving later than he was.
 */
export function recoverySecondsFor(tunables: Tunables, band: PassRushBandLabel): number {
  return tunables.arrival.recoverySecondsByBand[band];
}

export function timeToArrival(threat: ArrivalClock, tick: number): number {
  return Number((threat.etaTick - tick).toFixed(1));
}

/** Seconds until the nearest threat arrives; `undefined` when nobody is coming. */
export function minTimeToArrival(
  threats: readonly ArrivalClock[],
  tick: number,
): number | undefined {
  let min: number | undefined;
  for (const threat of threats) {
    const tta = timeToArrival(threat, tick);
    if (min === undefined || tta < min) min = tta;
  }
  return min;
}

/**
 * ============ WIRED AND DORMANT — THE LABEL PREDICATE (ADR-056 pattern, third use) ============
 *
 * WHAT IT IS FOR. The predicate form of §7.2's `IMMEDIATE` question: is a
 * rusher in the quarterback's face, by the horizon `tunables.arrival
 * .immediateWithinSeconds` declares — the identical comparison
 * `pocketFloorFromArrival`'s first branch runs inline (`minTta <=
 * t.immediateWithinSeconds`) to produce the `IMMEDIATE` rung. This function
 * is that same test, named, over the nearest of a set of threats rather than
 * a single already-computed `minTta`.
 *
 * WHY NOTHING CALLS IT. `sim/passPlay.ts`'s no-target sack was re-anchored
 * from this function to the physical fact `minTta <= 0` (owner ruling,
 * August 2026; `match-engine.md` §7.2:766 — "rusher reaches QB before ball
 * released" is a physical event, not a label crossing). That was this
 * function's only production call site, and it was the WRONG consumer: the
 * sack is what happened, not what the label says is happening. Removing that
 * call site leaves this function with zero callers, but the re-anchoring is
 * a statement about the SACK's predicate, not about this one — see the next
 * paragraph for what the deletion of `hasArrived` itself would assert, which
 * nothing has established.
 *
 * WHAT WOULD MAKE IT LIVE. A subject appears when some band or mechanic
 * needs the LABEL question — is he inside the declared horizon, a tunable
 * boundary that can move independently of physics — rather than the
 * PHYSICAL one `minTta <= 0` answers with no tunable in it at all. The two
 * coincide only at the committed default (`immediateWithinSeconds === 0.0`);
 * anywhere else on that tunable they diverge, and something that means
 * "test whether the `IMMEDIATE` label itself would fire" (as opposed to
 * "test whether the man has physically arrived") is this function's actual
 * subject. Nothing in the engine asks that question today.
 *
 * NOT A CANDIDATE FOR DELETION. Before removing a configuration, state what
 * its absence asserts (the deletion rule this repeats). Deleting `hasArrived`
 * would assert that no band or mechanic should ever key on the LABEL form of
 * physical arrival — a football claim nobody has made. That is a petition,
 * not a cleanup, so the function stays, named, with its subject stated above.
 *
 * THE PIN. `test/rushThreat.test.ts`'s existing cases (`hasArrived(TUNABLES,
 * [threat(2.0)], 1.5/2.0)`, the empty-threats case) still exercise this
 * function directly and are what keeps its behaviour honest while it has no
 * production caller.
 *
 * THE GAP, RECORDED RATHER THAN RESOLVED. This dormancy is not the whole
 * story external read 3 §4c raised (`docs/decisions
 * /EXTERNAL-READ-3-REPORT-2026-08.md` §4, horn (c): severity "as the
 * published record"). The LABEL predicate — this function — has NO
 * CONSUMER anywhere in the engine, mechanical or diagnostic. If `IMMEDIATE`
 * means something (§7.2: "rusher in QB's face... must decide THIS tick"),
 * nothing in the stream or its readers ever tests whether that claim is
 * TRUE of a given `IMMEDIATE` publication — the label is asserted and
 * unchecked. The owner has not ruled on that horn. This comment records the
 * gap; it does not close it.
 */
export function hasArrived(
  tunables: Tunables,
  threats: readonly ArrivalClock[],
  tick: number,
): boolean {
  const min = minTimeToArrival(threats, tick);
  return min !== undefined && min <= tunables.arrival.immediateWithinSeconds;
}

export function threatsWithAlignment(
  threats: readonly ArrivalClock[],
  alignment: RushAlignment,
): ArrivalClock[] {
  return threats.filter((t) => t.alignment === alignment);
}

/**
 * Pocket-status floor implied by the nearest travelling threat. This is what
 * keeps a beaten tackle beaten: a rusher who won at 1.0 and stalemates at 1.5
 * has not un-beaten his block — he is still coming, and the pocket knows it.
 *
 * THREE HORIZONS, ALL NAMED (ADR-031 change 2). The last of them used to be the
 * absence of a branch: this function returned `PRESSURE` for any live threat at
 * any distance, so the horizon was infinite AS A FACT and unsweepable AS A
 * TUNABLE. `arrival.pressureWithinSeconds` defaults to `POS_INF`, which is that
 * same behaviour written down — the output is identical at the default and the
 * constant is now a value calibration can move.
 *
 * DUPLICATED ON PURPOSE. `packages/calibration/src/knownTruth/geometryTimeRetirement.ts`
 * carries its own reimplementation of this branch ladder (`floorFromArrival`,
 * off the same three public `tunables.arrival` fields) to reconstruct
 * `POCKET_STATUS` from the published event stream. That is not drift and not an
 * oversight left for someone to consolidate — it is what makes the module's
 * identity self-check a REAL check: two arms with independent sources, where
 * agreement is evidence the reconstruction is correct rather than an echo of
 * a shared function. Merge the two and the check becomes a tautology that can
 * never go red. The cost is that calibration's copy must be updated by hand
 * when this ladder's STRUCTURE changes — a new rung, a reordered branch, a new
 * `arrival` field — expected, not a bug; and when it isn't kept in sync after
 * such a change, calibration's identity check is exactly what reddens to say so.
 *
 * NARROWED, RECORDED RATHER THAN SILENTLY TIGHTENED (Charter §4.1: a reader who
 * finds a tightened comment with no record of the tightening cannot tell whether
 * the property was reduced or the description was). This clause used to read
 * "calibration's copy must be updated by hand whenever this ladder changes" —
 * that overstated the cost. `floorFromArrival` reads
 * `tunables.arrival.{immediateWithinSeconds,collapsingWithinSeconds,pressureWithinSeconds}`
 * dynamically off whatever `Tunables` it is handed; it never pins a literal, so
 * the copy does not drift on a VALUE change, only on a STRUCTURE change. The
 * text above states that narrower, accurate claim.
 */
export function pocketFloorFromArrival(
  tunables: Tunables,
  minTta: number | undefined,
): PocketStatusRung {
  if (minTta === undefined) return "CLEAN";
  const t = tunables.arrival;
  if (minTta <= t.immediateWithinSeconds) return "IMMEDIATE";
  if (minTta <= t.collapsingWithinSeconds) return "COLLAPSING";
  if (minTta <= t.pressureWithinSeconds) return "PRESSURE";
  // Travelling, and still too far away to be dirtying the pocket. Unreachable at
  // the committed horizon and deliberately so: it is the state a sweep of that
  // horizon exists to reach.
  return "CLEAN";
}

/**
 * §7.2's response window, expressed in half-ticks of urgency: 0 when nothing is
 * travelling, rising as the nearest arrival closes. Both the movement decision
 * and the scramble check are scaled by it.
 */
export function urgencySteps(tunables: Tunables, minTta: number | undefined): number {
  if (minTta === undefined) return 0;
  const t = tunables;
  const horizon = t.pocketMovement.urgencyHorizonSeconds;
  return Math.max(0, Math.round((horizon - Math.max(0, minTta)) / t.clock.tickStepSeconds));
}
