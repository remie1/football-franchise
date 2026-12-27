/**
 * The event schema — the single source of truth.
 * Debug text, calibration stats, UI replay, and narrative triggers are all
 * consumers of this stream. Streams are append-only and read-only to consumers.
 */
import type { GameId, PlayId, PlayerId, TeamId, StaffId, StorylineId, AttrId, TraitId, Position, PositionGroup, TradeId } from "./ids.js";
import type { Authority, CalendarStamp } from "./calendar.js";
import type { DraftPickKind, GameKind, GameResult, PlayoffBracket, PhysicalResult, TradeDirection, TradePiece, TradeReason, TradeTalkEndReason } from "./league.js";
import type { StaffRole, ContractKind, InjuryBand, InjurySetting, NeedId, OffFieldKind, PlayerStance } from "./players.js";
import type { StaffDepartureReason } from "./staff.js";
import type { RelationshipParty, RelationshipWord } from "./relationships.js";
import type { OfficiatingCrew } from "./officials.js";
import type { FoulKind, FoulTiming, PenaltyEnforcement, PenaltyOutcome } from "./penalties.js";
import type { MeetingPoint, StaffMeeting, TeamDirection, TeamStance } from "./meeting.js";
import type { MoodReading } from "./mood.js";
import type { CapBriefing } from "./capAdvice.js";
import type { PlayerGameLine, SeasonRecord, StorylineState } from "./storylines.js";
import type { SidelineAdjustmentPayload, StemPayload } from "./stem.js";
import type { RunSide } from "./playcalls.js";

export interface RollModifier {
  source: string;
  attr?: AttrId;
  trait?: TraitId;
  value: number;
}

export interface RollDetail {
  die: "d100" | "d20";
  raw: number;
  modifiers: RollModifier[];
  total: number;
  rngLabel: string; // PRNG fork label — every roll auditable and replayable
}

/**
 * The severity ladder, ordered. **The order carries meaning**, so it carries a monotonicity gate
 * (ADR-032): occupancy must strictly decrease outward from `TIE`.
 *
 * ⛔ SEVENTEEN RUNGS, FOUR PER SIDE ADDED BY ADR-053. The nine-rung ladder's outermost rung was
 * OPEN, and an open rung on a density decreasing in |margin| accumulates the whole tail: on an even
 * opposed check `CRITICAL_SUCCESS` and `CRITICAL_FAILURE` were **the two most likely outcomes of
 * every contest, at 24.850% each**. A critical outcome that fires on one snap in four is not a
 * critical outcome. `CRITICAL` now sits at `[60, 74]` — **4.950%** at shift 0, a factor of 5.02.
 *
 * The widths are `1, 4, 10, 15, 15, 15, 15, 15, open`. The property is a statement about WIDTHS: on
 * a density decreasing in |margin|, a partition whose widths do not grow outward has strictly
 * decreasing occupancy *automatically*. The old ladder violated it for exactly one reason — the
 * last width was infinite. **Bounding the extremes is not tuning; it restores the ladder to the
 * class where the property is free.**
 *
 * Every boundary is DERIVED, none chosen to hit a rate (ADR-052 records the rejected rules by name
 * and with their reasons, target-rate picking among them):
 * - the **step, 15**, is the ladder's own outermost bounded width;
 * - the **stop, 90**, is the first lattice point past `2·T(B) < T(B−15)` evaluated at the engine's
 *   actual shift set — `u = 120 − B`, `B ≥ 85`. Gated at shift ±20, **not** at shift 0: the
 *   15-rung candidate passes a shift-0 gate and fails at shift −12, which is §7.1's SPEED/FINESSE
 *   branch — half of every pass-rush rep played.
 *
 * ⚠ RATIFIED FOR THE OPPOSED FORM ONLY. Target checks (`d100 + shift ≥ k`) read these same names
 * under a UNIFORM margin, where a bounded rung's occupancy IS its width — so equal widths are
 * equally likely and **strict monotonicity is unsatisfiable there by any ladder whatsoever**. That
 * conflict is accepted rather than reconciled (ADR-053 §4); whether target checks should read a
 * separate ladder is an open design question with its own evidence (backlog entry 57), deliberately
 * not answered by a compromise boundary in neither window.
 *
 * ⚠ `CRITICAL_SUCCESS` MOVES FROM FLOOR 30 TO FLOOR 60, and `DECISIVE_SUCCESS` takes the rung it
 * vacates. Any code that re-points the ladder must rename **by floor, never by label** — the word
 * appears twice during construction and a label-keyed rename rewrites both.
 */
export type ResultTier =
  | "TOTAL_SUCCESS" | "OVERWHELMING_SUCCESS" | "CRITICAL_SUCCESS" | "DOMINANT_SUCCESS"
  | "DECISIVE_SUCCESS" | "STRONG_SUCCESS" | "SUCCESS" | "MARGINAL_SUCCESS"
  | "TIE"
  | "MARGINAL_FAILURE" | "FAILURE" | "STRONG_FAILURE" | "DECISIVE_FAILURE"
  | "DOMINANT_FAILURE" | "CRITICAL_FAILURE" | "OVERWHELMING_FAILURE" | "TOTAL_FAILURE";

/**
 * A total map from the severity ladder to `T` — **every rung, no optionals, no index signature.**
 *
 * ⛔ WHAT THIS EXISTS TO PREVENT. Adding four rungs per side to `ResultTier` compiled clean across
 * the whole workspace with **zero errors**, because every tier-keyed structure in the repo is a
 * runtime `Map` that gains a key in silence. Nothing anywhere demanded a football value for a new
 * rung. That is a choice which has to be REMEMBERED rather than enforced, and Charter §4.1 exists
 * to refuse exactly that: a convention is a rule that holds until someone is in a hurry. This is
 * the second ladder change in a month.
 *
 * It is a MAPPED TYPE OVER THE UNION, never a hand-written record of rung names — so it is derived
 * from the ladder rather than restating it, and the next ladder change edits one place, not two.
 *
 * ⚠ NOTHING INSTANTIATES THIS TODAY, AND THAT IS DELIBERATE (ADR-053 §6). `ResultTier` appears
 * repo-wide only as a payload field type and `tierFor`'s return: **no structure is keyed by tier
 * anywhere**, because ADR-029 holds — every football meaning lives on a per-check BAND table, never
 * on a tier. A mapped type instantiated somewhere it does not belong, purely to force a compile
 * error, would be a guard with no subject. The subjects are SCHEDULED, not invented: the UI outcome
 * badge and the narrative trigger table must each supply a meaning per tier by construction when
 * those phases open, and they use this.
 *
 * Use it the moment such a site exists. Do not manufacture one.
 */
export type ByTier<T> = { [K in ResultTier]: T };

/** Closed union — extending it is a contract petition (lightweight, pre-approved category). */
export type CheckKind =
  | "coverage_read" | "blitz_recognition" | "audible"
  /**
   * ADR-072. A quarterback whose read wants a pre-snap decision above his coach's leash: does he
   * hold it? One d100, recorded once as a `PRESNAP_READ` (ADR-004), rolled only on a breach.
   */
  | "leash_discipline"
  | "release_vs_press" | "route_break" | "man_coverage" | "zone_coverage" | "zone_read_qb" | "option_route"
  /**
   * ADR-059. The per-play, per-matchup pass-rush contest, drawn ONCE and lived with —
   * `pass_rush_tick` becomes unmodded jitter around it and references it by `rollRef`.
   * ADR-089 P17: a touched man's late block (ADR-089 §4.4.2, from `pocket-1.s3`) has no rep.
   * Under shape L its ticks draw their jitter on `<rusherId>:late` and
   * `<toucherId>:late:<rusherId>`, around his `blitz_pickup` or `stunt_communication` CHECK's
   * margin, negated, and reference that CHECK by `rollRef`.
   *
   * The attribute contest lives HERE, not on the tick (ADR-059 claim 11, owner ruling):
   * rusher `passRush`/`powerMove`/`finesseMove`/`firstStep`, blocker
   * `passBlock`/`footwork`/`anchor`. So `testsAttrs` on a `pass_rush_tick` is legitimately
   * EMPTY — the tick tests nothing, by design, and that is the honest answer rather than
   * an omission.
   *
   * Shape follows `resolveBreakPoint`'s coverage draw, which has always done this: draw the
   * persistent contest once, lazily, on the tick it is first needed, and memoize it.
   */
  | "pass_rush_rep"
  | "pass_rush_tick" | "run_block" | "second_level_climb" | "stunt_communication" | "blitz_pickup"
  | "qb_read" | "anticipation" | "qb_decision" | "unseen_defender" | "hold_decision" | "pocket_movement" | "scramble"
  /**
   * ADR-089 P12: the scramble drill's fresh rep (ADR-089 §4.6 e), written only under `pocket-1`
   * from `pocket-1.s6`, never `legacy`. At each escape he wins, forced or a clean break-out, every
   * eligible receiver with a defender on him gets one rep against that defender: one d100 on
   * `.../movement/t<tick>:drill:<receiverId>`, recorded on one CHECK, after the escape's
   * `QB_PURSUIT` and before its `SCRAMBLE` decision. `actors` are the receiver, then the
   * defender. `roll` is the receiver's d100 plus his side of his route's own rep, its ratings and
   * traits (in man Route Running, Agility and Route Technician; in zone Route Running and Route
   * Technician), with no release carry-over. There is no `opposedRoll`: the defender's side is
   * set with no die and stated as `target` (in man, the d100's mean plus his Man Coverage,
   * Agility and Shutdown, as ADR-070 §3's typical rep reads him; in zone, the zone rep's own
   * target). `margin` is `roll.total` minus `target` and `tier` its tier; `band`, not `tier`,
   * decides (ADR-011): where the defender stands after the drill, TRAILING, EVEN or IN_FRONT, the
   * words of the coverage rep's position. `rollRef` names the escape's `scramble` CHECK, or, at the
   * hemmed-in pick's DRILL (ADR-089 P24, from `pocket-1.s7`), that pick's `pocket_movement` CHECK;
   * `testsAttrs` lists the ratings read on both sides, as the coverage rep's own CHECK does. The
   * drill moves openness only, never the coverage rep's position, and a receiver with nobody on him
   * draws no die and has no CHECK. ADR-089 P24: from `pocket-1.s7` the same rep is also drawn at
   * the hemmed-in pick's DRILL, on the same label, for every eligible receiver with a defender on
   * him, after that pick's `pocket_movement` CHECK (`.../movement/t<tick>:hemmed`) and before the
   * `HOLD` that follows it.
   */
  | "scramble_drill"
  /**
   * ADR-089 P6: a rusher reaching the quarterback while the ball is in his hand (ADR-089 §4.5),
   * written only under `pocket-1` from `pocket-1.s4`, never `legacy`. One CHECK per contact, with
   * no `rollRef` (a contact derives from no earlier roll); `tier` is the ladder's tier of `margin`,
   * and `band`, not `tier`, decides (ADR-011). One kind, three uses, each on its own fork label:
   *  - `.../t<tick>/<rusherId>:contest`, a rated contact: the play's first (and every contact under
   *    an arm that rates the second arrival too). `actors` are the rusher, then the quarterback.
   *    `roll` is the rusher's d100 plus tackling/5 and speed/5, drawn on this label; `opposedRoll`
   *    the quarterback's d100 plus strength/5 and agility/5, drawn on
   *    `.../t<tick>/<quarterbackId>:contest:<rusherId>`. At most one approach tilt enters, as a
   *    modifier, and a tilt that is on also drops a read: no rusher speed under the seen PUSH or
   *    BLOCKED tilt, no quarterback agility under the BEHIND or never-seen tilt (ADR-089 §4.5).
   *    `testsAttrs` lists the ratings read. `margin` is `roll.total` minus `opposedRoll.total` and
   *    `target` the boundary b; `band` RUSHER_SACKS when the margin is b or more, else QB_SHEDS.
   *  - `.../t<tick>/<rusherId>:contest2`, any contact after the play's first shed (ADR-089 §4.5
   *    item 6). `actors` as above; one d100 with no modifier and no `opposedRoll`; `testsAttrs` empty
   *    (no rating is read, except under P31's rules below); `target` the second arrival's target (15
   *    in `pocket-1.s4`); `margin` is
   *    `roll.total` minus `target`; `band` RUSHER_SACKS when the margin is 1 or more, else QB_SHEDS.
   *  - `.../t<tick>/<rusherId>:dodge`, the SIDESTEP of ADR-089 step 7 (§4.8, P15), from
   *    `pocket-1.s7`: his try to make a registered rusher miss, once a play, after his
   *    `QB_DECISION` SIDESTEP on the same tick. `actors` are the rusher, then the quarterback.
   *    `roll` is the rusher's d100 plus agility/5, drawn on this label; `opposedRoll` the
   *    quarterback's d100 plus agility/5 and awareness/5 (Pocket Feel in its place under P31's
   *    rules below), drawn on
   *    `.../t<tick>/<quarterbackId>:dodge:<rusherId>`. No approach tilt enters. `testsAttrs` lists
   *    the ratings read. `margin` is `roll.total` minus `opposedRoll.total` and `target` the
   *    boundary b the rules `PLAY_START` names; `band` RUSHER_CONNECTS when the margin is b or
   *    more, else QB_DODGES. RUSHER_CONNECTS is followed on the same tick by that rusher's contact,
   *    drawn on `:contest` or `:contest2` by the rule of the two bullets above (`:contest2` after
   *    the play's first shed, unless the arm rates the second arrival too), with no contact choice;
   *    QB_DODGES by his `RUSH_THREAT` DELAYED, whose `rollRef` names this CHECK's `roll.rngLabel`,
   *    and no `QB_HIT`.
   * ADR-089 P31: under rules that carry the quarterback's judgment (from `pocket-1.s7j`, never
   * `legacy` or an earlier build), his Pocket Feel enters all three uses, counted from the rules'
   * center c in steps of the rules' divisor d (60 and 2.5 in `pocket-1.s7j`): on `:contest` the
   * quarterback's `opposedRoll` also adds round((pocketFeel - c) / d); on `:contest2` the target is
   * the second arrival's target plus round((pocketFeel - c) / d), so better Pocket Feel needs a
   * higher die to sack him, and `testsAttrs` lists pocketFeel; on `:dodge` the quarterback's
   * `opposedRoll` is his d100 plus agility/5 and pocketFeel/5, with no awareness. No approach tilt
   * drops his Pocket Feel.
   * A RUSHER_SACKS contact is a sack credited to `actors[0]`, followed by the `QB_HIT` of phase SACK
   * that names it by `rollRef` (its `roll.rngLabel`); a QB_SHEDS one by the `QB_HIT` of phase SHED.
   */
  | "arrival_contest"
  /**
   * ADR-089 P13: a look (ADR-089 §4.8, as its amendment AM-4 restates it), written only under
   * `pocket-1` from `pocket-1.s7`, never `legacy`. "Registered" means he has seen this rusher
   * coming. One CHECK a look, keyed by tick and rusher, on `.../sight/t<tick>/<rusherId>:sense`: at
   * the snap for each threat then on the list; for one created later, on the tick of the line
   * battle that creates him; and at the top of each later half-second tick while he is live,
   * unregistered and not yet arrived. At most one look a rusher a tick, and none on or after the
   * tick he arrives; a man still in his block gets none (except under rules that carry pressure by
   * distance, P28b), and under shape S (the sudden break) a
   * bull rusher (PUSH) is registered EARLY with no look from the push window's first report; under
   * shape L (the gradual clock) a bull rusher is looked for like any other rusher. `actors` are the
   * quarterback, then the rusher. `roll` is his d100 plus his awareness, the Pocket Awareness
   * trait, the direction the rusher comes from (FRONT, SIDE or BEHIND) and how little time the
   * rusher has left, each term set by the dials of the rules `PLAY_START` names; `target` is the
   * league's one sight target, also named there; `margin` is `roll.total` minus `target`;
   * `testsAttrs` [awareness], or [awareness, pocketFeel] on a look that carries the cone's term
   * (P28a); no `opposedRoll` and no `rollRef`; `tier` is the ladder's tier of
   * `margin`, and `band`, not `tier`, decides (ADR-011). A look registers him at a margin of 0 or
   * more: `band` EARLY when it does with more than half a second left, LATE with half a second or
   * less, and MISSED when it does not. A man not registered before contact (by a look or, for a
   * bull rusher under shape S, at the push window's first report) is NEVER, carried by
   * `QB_HIT.seen` false, never by a band. A man who comes round behind him (after a step-up under
   * an ARC, or a won SIDESTEP) is unregistered again and looked for again, first on
   * `.../sight/t<tick>/<rusherId>:return` (unless he had a look on that tick), with the from term
   * BEHIND.
   *
   * P13r: on a play whose rules (named by `PLAY_START`) carry the one roll in place of sight by
   * looks (revision 2 of ADR-089 section 4.8, which its amendment AM-4 keeps for one information
   * arm), each `pocket_sense` CHECK is that roll, not a look, and where this paragraph and the
   * sentences above differ, this paragraph holds. A threat created for a man not registered then
   * draws one roll, on `:sense`, unless it is a bull rusher's (PUSH) under shape S or a `:sense`
   * roll for him came on that tick already: at the snap for each threat then on the list, and for
   * one created later, on the tick that creates it (here a record that replaces his live threat is
   * not a creation, nor is a threat the clock retires as it is created). No roll comes at the top
   * of a later tick; as with a look, none comes on or after the tick he arrives, and a man still in
   * his block gets none (except under rules that carry pressure by distance, P28b). Under shape S, when a bull rusher's threat is on the list at the snap or
   * is created, and he is not registered, before the tick he arrives, he is registered EARLY there
   * with no roll and no CHECK, as at his push window's first report; under shape L a bull rusher
   * draws the one roll like any other rusher. `roll` is his d100 plus his awareness, the
   * pocketAwareness trait and the direction the rusher comes from, none of them set by a dial, and
   * no term for how little time the rusher has left; `target` is the one roll's own target, which
   * those rules name with its late floor. `band` is EARLY at a margin of 0 or more, whatever time
   * the rusher has left, and that registers him at once. It is LATE from the late floor to below 0,
   * and that registers him at once when he is then half a second or less from arriving, else at the
   * top of the first later tick on which his threat on the list is that close or has arrived,
   * unless before then he comes round behind, a new roll for him comes or he is registered EARLY as
   * a bull rusher under shape S. It is MISSED below the floor, and that does not register him. So
   * the band says nothing of the time the rusher had left, and a CHECK banded LATE does not by
   * itself register him. A man not registered before contact (by a roll as above or, for a bull
   * rusher under shape S, with no roll) is NEVER, carried by `QB_HIT.seen` false, never by a band;
   * so is a man whose LATE roll still waits at contact. A man who comes round behind him is
   * unregistered again, a LATE roll for him that still waits lapses, and if he still has a threat
   * after the move, a roll for him comes on that tick, on `.../sight/t<tick>/<rusherId>:return`
   * (one such roll a tick), even when a `:sense` roll for him came on that tick, with the from term
   * BEHIND, which every later roll for him carries too; that roll decides him as above. So one
   * rusher may have two `pocket_sense` CHECKs on one tick, each on its own label.
   *
   * ADR-089 P28a (the distance build): under rules that carry the cone (named by `PLAY_START`), with
   * sight by looks (the one roll, P13r, carries no cone), a look at an EDGE rusher coming from the
   * SIDE who is outside where the quarterback is looking carries one more term, the cone's: minus a
   * penalty set by his pocketFeel through the rules' dial (the free-man dial; for a man in his block,
   * P28b's blocked-man dial). Where he is looking is the receiver he is on in his progression (the
   * first in his read order until his first read), placed left, middle or right by that receiver's
   * snap spot (ADR-090). A rusher's side is his threat's side, or else the side of the ball he lined
   * up on. A rusher on the other side from a left or right read carries the whole penalty; when the
   * read is in the middle, each edge carries half of it. An interior rusher, a FRONT look and a
   * BEHIND look carry none.
   *
   * ADR-089 P28b (the distance build): under rules on shape L that carry pressure by distance (named
   * by `PLAY_START`), a man still in his block is looked for too: at the top of each tick from the
   * first, while he is unregistered, one look on `.../sight/t<tick>/<rusherId>:felt`, its closeness
   * term read from the time he is felt at (`POCKET_PLACES.feltSeconds`, as that field defines it, P29
   * included) in place of the time left, its from term FRONT for an interior man
   * and SIDE for an edge man, and, outside the cone, its cone term set by pocketFeel through the
   * rules' blocked-man dial in place of the free-man dial. `band` is EARLY or LATE by that felt time
   * (more than half a second, or half a second or less), MISSED when the look does not register him;
   * no `rollRef`. A man once registered stays registered, his winning the rep included.
   */
  | "pocket_sense"
  /**
   * ADR-089 P22: his guess of the time a rusher he has registered needs to reach him (ADR-089 step
   * 7's second half, the owner's middle stage), written only under `pocket-1` from `pocket-1.s7`,
   * never `legacy`, and never while his guess is set at the truth. One CHECK a registered rusher a
   * play, on `.../sight/t<tick>/<rusherId>:feel`, on the tick he is registered, after the
   * `pocket_sense` CHECK of the look that registered him, which it names by `rollRef` (a bull
   * rusher registered with no look, under shape S, has none). `actors` are the quarterback, then
   * the rusher. `roll` is one d100 with no modifier, face f. His miss for that man, for the play,
   * is e = round(100 x s x z) / 100, z the standard normal quantile of (f - 0.5) / 100 and s his
   * miss size, set by his Pocket Feel; from then on his guess of that man's time left is the true
   * time left x (1 + e). `margin` is 100 x e, a whole number. `band` LONG when his guess of the
   * time left is longer than the truth (he thinks he has more time than he has; `margin` above 0),
   * SHORT when it is shorter (below 0) and EXACT when it is the truth (0). `testsAttrs`
   * [pocketFeel]; no `target` and no `opposedRoll`. `tier` carries no meaning on a `pocket_feel`
   * CHECK; `band` decides.
   * Under pressure by distance (P28b), a man registered by a look at him in his block draws his miss
   * at that look, as every registered man does; his guess is read only once he is a threat. The time
   * he is felt at in his block is never guessed.
   */
  | "pocket_feel"
  /**
   * ADR-089 P22: his feel for whether he is outside the tackle box, written only under `pocket-1`
   * from `pocket-1.s7`, never `legacy`, and never while his feel for the box is set at the truth.
   * At most one CHECK a play, on `.../movement/t<tick>:box`, only on the hemmed-in pick's tick,
   * before that pick. `actors` holds the quarterback alone. `roll` is one d100 with no modifier;
   * `target` is 100 x his wrong-feel chance; `margin` is `roll.total` minus `target`; `band`
   * OUTSIDE, a wrong feel (his true spot there is inside), at a margin of 0 or less, else INSIDE;
   * `testsAttrs` [pocketFeel]; no `opposedRoll` and no `rollRef`. `tier` is the ladder's tier of
   * `margin`, and `band`, not `tier`, decides (ADR-011).
   */
  | "box_feel"
  | "passing_lane" | "accuracy" | "dline_tip"
  | "catch" | "contested_catch" | "deflection_quality" | "deflection_recovery"
  | "yac_tackle" | "downfield_block" | "breakaway"
  | "rb_vision" | "gap_battle" | "pursuit_angle" | "tackle" | "break_tackle"
  /**
   * `communication`'s first producer is the center's re-call of an early stem (ADR-091 §5.5, petition
   * M3): `d100 + Center's Awareness ÷ 5 + the offensive line's average Awareness ÷ 5` against `45 +
   * noise`, rolled only on an early stem the quarterback did not snap on, on a pass. `penalty_check`
   * gets its first producer with ADR-091's step S-c (defensive offside).
   */
  | "communication" | "snap_jump" | "fumble" | "penalty_check"
  /**
   * ADR-093 F4: the officials' two rolls (§5.1), each rolled once and only when it matters
   * (ADR-005): a snap with no foul and no near-foul rolls neither. Each is a CHECK, never a
   * `PRESNAP_READ`, even on a foul before the snap: it names the CHECK it judges by `rollRef` (a
   * `penalty_check`, or, for a foul a decision commits, that decision's `pocket_movement` CHECK,
   * ADR-089 P23) and states its chance as `target`, both always present, and is written after that
   * CHECK, in the same play (ADR-059). `actors` is the one man whose foul or near-foul it judges
   * (the `FOUL`'s player, or the wrong flag's `PENALTY.player`). `testsAttrs` is empty and there is
   * no `opposedRoll`: officials have no ratings, and the foul's visibility, the crew's lean and the
   * situation set the target (§5.2, §6.1, §6.4).
   *  - `official_sees`: on a foul. Made, the foul is flagged (`FOUL.flagged`).
   *  - `phantom_flag`: on a near-foul, a `penalty_check` that only just made its target (§5.3).
   *    Made, a wrong flag is thrown: a `PENALTY` with that `rollRef` and no `FOUL` behind it. This
   *    CHECK, not a missing event, is what says the flag was wrong.
   */
  | "official_sees" | "phantom_flag"
  /**
   * ADR-091 petition M3, the stem at the line (§5.2 to §5.4): the Mike's timing (`stem_timing`), a
   * moved lineman's shift on an on-time stem (`stem_shift`) and the quarterback's snap on movement
   * on an early one (`snap_on_movement`). Each is rolled only when it decides something (ADR-005);
   * the `STEM` event names the timing roll by `rollRef`.
   */
  | "stem_timing" | "stem_shift" | "snap_on_movement"
  /**
   * ADR-092 petition R4, the sideline's rolls in the battle over the snap count (§5.4): the
   * offensive coordinator seeing a stem work against him (`adjustment_notice`), the defensive
   * coordinator reading his change of count (`adjustment_read`, the opposed check of
   * `coaching-staff.md`) and the quarterback dropping his habit (`habit_drop`).
   * `SIDELINE_ADJUSTMENT` names them by `rollRef`.
   */
  | "adjustment_notice" | "adjustment_read" | "habit_drop"
  /** Special teams (ADR-014 item 12) — so ADR-004's roll accounting has no exception it did not choose. */
  | "coin_toss" | "field_goal" | "punt" | "kick_return";

/**
 * Named aliases for the closed unions that ride inside match-event payloads (ADR-013).
 *
 * These were spelled inline, which forced every producer to re-declare them locally — and a
 * local copy silently becomes a subset the moment a member is added here. That is the wrong
 * side of ADR-010's rule: widen or add, never leave a consumer quietly wrong. Naming them
 * makes the payload the single authority and lets domains import rather than restate.
 */
/**
 * A pocket status describes THE SPACE THE PASSER IS WORKING IN.
 *
 * `SACK` was removed by ADR-034 (owner ruling, ADR-032): a sack is an OUTCOME — the play having
 * ended — and is not a description of that space. It is read off the stream, not published as a
 * status (a dropback with no `THROW` and no `RUN_RESOLUTION` that lost ground).
 *
 * The narrowing is deliberate load-bearing typing, not tidiness. While the union was wider than
 * the engine's severity ladder it produced two defects of one shape — a status-keyed lookup with
 * `?? 0` — and `0` is the BEST rung, so an unranked status reported as the cleanest possible
 * pocket and every `worst()` silently agreed. That is how `SACK: 4` outranked `IMMEDIATE`
 * unnoticed. Narrowing removes the conditions for that class rather than its instances.
 *
 * Consumers should nonetheless still THROW on an unranked status rather than defaulting one:
 * this crosses a package boundary, and the type cannot bind a caller arriving from JavaScript.
 */
export type PocketStatus = "CLEAN" | "PRESSURE" | "COLLAPSING" | "IMMEDIATE";
export type ThrowType = "BULLET" | "TOUCH" | "BACK_SHOULDER";

/**
 * WHY A THROWAWAY HAS A CAUSE (ADR-056).
 *
 * Three paths reach a throwaway and they are DIFFERENT FOOTBALL. `POCKET_DURESS` is §7.2's
 * pocket forcing him out of the play, and it carries the `pocket_movement` CHECK that
 * produced the choice. `CLOCK_EXPIRED` is the clock or the read budget running out with
 * nobody open — "the clock ran out rather than the pocket: no duress, so no movement
 * check" (`sim/passPlay.ts`) — and therefore has no roll behind it at all.
 *
 * `OUT_OF_POCKET` (ADR-089 P9; under `pocket-1` from `pocket-1.s6`, never `legacy`) is the
 * ball thrown away after an escape, forced or a clean break-out. At the pursuit deadline with
 * nobody open, one d100 on `.../movement/t<tick>:deadline`, recorded on a `pocket_movement`
 * CHECK, ranks running against throwing it away, and a throwaway it picks has that CHECK
 * behind it. He is outside the tackle box, so the pocket's throwaway rule does not apply. A
 * throwaway in the pocket keeps one of the first two causes: one the pocket forces, at must
 * act and (from ADR-089 step 7) at the alarm or at contact, or one he picks at the hemmed-in pick
 * (P24), is `POCKET_DURESS` with its CHECK (ADR-089 §4.7).
 *
 * REQUIRED, not optional: every emit site knows which it is, so an optional field would
 * make "not published" and "not applicable" arrive identically — the same ambiguity
 * `playId?: never` was introduced to prevent (ADR-014 item 13).
 *
 * CLOSED at three since ADR-089 P9. A fourth throwaway path is a widening petition, not a
 * default.
 */
export type ThrowawayCause = "POCKET_DURESS" | "CLOCK_EXPIRED" | "OUT_OF_POCKET";
export type RushAlignment = "EDGE" | "INTERIOR";
export type RushThreatState = "TRAVELLING" | "DELAYED" | "RESET" | "ARRIVED";

/**
 * Why a rusher is a threat (ADR-022 petition 5). There are four ways and only one is a won
 * rep, so without this an unblocked blitzer and a beaten left tackle arrive in the stream
 * looking identical and "how much pressure came from blitzing?" is unanswerable.
 *
 * Every origin points at a real roll — `rollRef` names the `pass_rush_tick` CHECK, the
 * `blitz_recognition` PRESNAP_READ, the `blitz_pickup` CHECK or the `stunt_communication`
 * CHECK respectively. Nothing here is justified by an absence.
 *
 * ADR-089 P28c: WON_REP is a won rep, or, approach PUSH on shape L under rules that carry the push,
 * a man in his block a bull rush drove to the quarterback, whose `rollRef` names that tick's
 * `pass_rush_tick`.
 */
export type ThreatOrigin = "WON_REP" | "UNBLOCKED" | "PICKUP_LOST" | "STUNT_LOOPER";

/** ADR-089 P27: ENGAGED, still in his block, just beyond his blocker (the rules' offset, on the far side of the blocker from the quarterback); FREE, running at the quarterback (unblocked, or past his man); ARRIVED, at the quarterback, a man a driven pile reached (approach PUSH) included. A man held after a SHED is ENGAGED. */
export type PocketPlaceState = "ENGAGED" | "FREE" | "ARRIVED";
/** ADR-089 P27: one rusher's place on a `POCKET_PLACES` frame. */
export interface PocketPlace {
  readonly rusher: PlayerId;
  readonly state: PocketPlaceState;
  /** In the snap picture's frame (`snap.ts`): x across from the ball, negative the offense's left; y from the line, positive downfield. Yards. */
  readonly x: number;
  readonly y: number;
  /** His straight line to the quarterback, yards. */
  readonly distanceYards: number;
  /**
   * Under rules that carry pressure by distance (P28b) only, and then both or neither: `feltSeconds`, the seconds
   * he is felt at (in his block, the time a free man the rules' extra yards farther away would need, with no
   * get-off, to reach the quarterback's moving place: at his top speed from the start, or, under rules that start
   * him at his pace (ADR-089 P29, named by `PLAY_START`), from the pace his pile moved toward the quarterback over
   * the last tick (never below 0; 0 at the snap and on his first tick in a block, after a shed or with a new
   * blocker), gaining toward his top speed as a free runner does, by his own speed and acceleration ratings. Under
   * P29 only, the extra yards may be below 0, read as that many yards nearer, so the time can read 0.0 while he is
   * still ENGAGED; his `state`, not this number, says whether he has arrived. Free, his true time to arrive), never
   * the quarterback's guess; `felt`, whether a `pocket_sense` look has registered him. Neither is the `pocket_feel`
   * guess (P22).
   */
  readonly feltSeconds?: number;
  readonly felt?: boolean;
}
/** ADR-089 P27: the payload of `POCKET_PLACES`. */
export interface PocketPlacesPayload {
  /** Seconds from the snap. */
  readonly seconds: number;
  /** The quarterback's place, same frame (his y is below 0, behind the line). */
  readonly qb: { readonly x: number; readonly y: number };
  /** Every rusher on the card, in card order. */
  readonly rushers: readonly PocketPlace[];
}

/**
 * ADR-089 P4: how a rusher got to the quarterback, the approach on ADR-089 §4.0's card. FREE:
 * nobody laid a hand on him. ARC: round the corner. THROUGH: straight through. PUSH: a bull rush,
 * still engaged. On shape L under rules that carry the push (ADR-089 P28c), a rusher still in his
 * block who has come within the rules' arrival distance of the quarterback, his blocker driven back
 * into the pocket by a POWER rep whose tick margin is above 0, or reached by the quarterback's own
 * move. He is a threat from that tick; the rep and blocker go on, and a later BLOCKER_RESETS puts
 * him back in his pile. BLOCKED: still in his block; never on a `RUSH_THREAT`, whose field
 * excludes it.
 */
export type RushApproach = "FREE" | "ARC" | "THROUGH" | "PUSH" | "BLOCKED";
/**
 * ADR-089 P7: how a rusher's contact with the quarterback ended (ADR-089 §4.5).
 *  - ARRIVAL: he arrived on the tick the ball went: a throw on his arrival tick (§4.5 item 1, from
 *    `pocket-1.s4`), or a throwaway with a hand on him (from ADR-089 step 7). ADR-089 P34: where
 *    `PLAY_START.offense.timing.pace` is true and a throw was decided before its tick, ARRIVAL means
 *    he had reached the quarterback at or before the decision's time.
 *  - THROWING: he reached the quarterback inside the throwing motion, and the ball still went.
 *  - SHED: the quarterback won the `arrival_contest` (QB_SHEDS), a caught escape's included (from
 *    ADR-089 step 6).
 *  - SACK: the rusher won the `arrival_contest` (RUSHER_SACKS); the play is his sack.
 */
export type QbHitPhase = "ARRIVAL" | "THROWING" | "SHED" | "SACK";
/**
 * ADR-089 P7: where the contact came from, on ADR-089 §4.0's card. FRONT and SIDE as the card gives
 * them by approach and alignment. BEHIND: an ARC rusher who was live (not ARRIVED) when the
 * quarterback stepped up earlier on this play; from ADR-089 step 7 also after a won SIDESTEP.
 */
export type ContactFrom = "FRONT" | "SIDE" | "BEHIND";
export type RoutePhase = "JAMMED" | "DEVELOPING" | "OPEN" | "SETTLED" | "DECAYING" | "SCRAMBLE_DRILL";
/**
 * ADR-089 P14: `SLIDE_POCKET`, written only under `pocket-1` from `pocket-1.s7`, never `legacy`: he
 * slides the pocket, his own call (ADR-089 §4.8), once a play in all: off a man straight through,
 * off a bull rush to either side, or on a clean expiry with the climb lane shut, as the clean
 * pick's move. Its side is always `QB_DECISION.direction` (P11). `direction` is optional on
 * `QB_DECISION`, so the type cannot hold this; the engine's tests do. Not `SLIDE`, which the play
 * cards use for slide protection (`playcalls.ts`).
 *
 * ADR-089 P15: `SIDESTEP`, written only under `pocket-1` from `pocket-1.s7`: he tries to make a
 * registered rusher miss ("make him miss", ADR-089 §4.8), once a play. That rusher's
 * `arrival_contest` CHECK on `:dodge` follows this decision on the same tick and decides it.
 *
 * ADR-089 P26 (the distance build): `GIVE_GROUND`, written only under `pocket-1` rules that carry
 * giving ground (named by `PLAY_START`), never `legacy`: a man he has felt, still in his block or
 * just reached by his driven pile (approach PUSH), is in front of him and the climb is shut, so he
 * moves straight back a step or two, once a play. Written after the `pocket_movement` CHECK that
 * chose it, on the same tick, as STEP_UP's is, with no die of its own. `direction` is absent (the
 * move is straight back; P11 does not apply). The move's size is the rules' dial; his new place is
 * on the next `POCKET_PLACES` event (P27).
 */
export type QbDecisionChoice = "THROW" | "HOLD" | "STEP_UP" | "SCRAMBLE" | "THROWAWAY" | "CHECKDOWN" | "SLIDE_POCKET" | "SIDESTEP" | "GIVE_GROUND";
export type CarryType = "DESIGNED" | "SCRAMBLE";

/** Game-structure vocabulary (ADR-014). Named rather than inline, per ADR-013. */
export type PossessionCause =
  | "OPENING_KICKOFF" | "SECOND_HALF_KICKOFF" | "OVERTIME_KICKOFF"
  | "KICKOFF_AFTER_SCORE" | "FREE_KICK_AFTER_SAFETY"
  | "PUNT" | "INTERCEPTION" | "DOWNS" | "MISSED_FIELD_GOAL" | "END_OF_PERIOD";

export type DriveResult =
  | "TOUCHDOWN" | "FIELD_GOAL" | "MISSED_FIELD_GOAL" | "PUNT"
  | "INTERCEPTION" | "TURNOVER_ON_DOWNS" | "SAFETY" | "END_OF_HALF" | "END_OF_GAME";

export type ScoreKind = "TOUCHDOWN" | "FIELD_GOAL" | "EXTRA_POINT" | "TWO_POINT" | "SAFETY";
export type PlacekickKind = "FIELD_GOAL" | "EXTRA_POINT";
/**
 * ADR-093 F6: `PENALTY_OPTION` is the offended team's choice on a flag against the other team
 * (§3, §4.6): accept or decline; on a free play, the play or the penalty; with the 10-second runoff,
 * the runoff or not (§4.5). Authority COACH, as every kind here (Iron Rule 6). ADR-091's petition
 * M5 named this decision; it is the same one.
 */
export type CoachDecisionKind = "FOURTH_DOWN" | "COIN_TOSS" | "PENALTY_OPTION";
export type GameEndReason = "REGULATION" | "OVERTIME" | "TIE";

/**
 * A PLAY-scoped event. `playId` is required: an event about a play that cannot name
 * the play is a bug, and the compiler should say so.
 */
export interface MatchEventBase {
  gameId: GameId;
  playId: PlayId;
  tick?: number;
}

/**
 * A GAME-scoped event — a coin toss, a period or drive boundary, a scoreboard change,
 * a kick. These are not plays and carry no `playId`.
 *
 * `playId?: never` rather than `playId?: PlayId` is the whole point (ADR-014 item 13).
 * Making the field optional on one shared base would have made "this is not a play" and
 * "somebody forgot to set it" both arrive as `undefined` — a narrowing of a guarantee
 * every existing consumer relies on, and the opposite direction from every other change
 * ratified here. This way absence is structural: a play event that omits its id fails to
 * compile, and a game event cannot claim one.
 *
 * An event that genuinely relates to a play states the link in its own payload, as a
 * named field with a documented meaning — never as an ambiguous base field.
 */
export interface GameEventBase {
  gameId: GameId;
  playId?: never;
}

export type MatchEvent =
  /**
   * The payload is the engine's own shape (ADR-013), all but one field: `snap`, where every man
   * stands at the snap, is stated here as `PlayStartSnap` (ADR-090 petition S2). A reader narrows
   * the payload to that type to read it.
   */
  | ({ type: "PLAY_START"; payload: unknown } & MatchEventBase)
  | ({ type: "PRESNAP_READ"; payload: {
        actor: PlayerId;
        /**
         * ADR-093 F4: every kind but the foul roll and the officials' two, which are always CHECKs:
         * a `penalty_check` is a CHECK a `FOUL`, a `PENALTY` and the officials' rolls name, and
         * each officials' roll names the CHECK it judges (ADR-089 P23). ADR-089 P6, P12, P13 and P22:
         * nor `arrival_contest`, `scramble_drill`, `pocket_sense`, `pocket_feel` or `box_feel`,
         * which happen only at or after the snap.
         */
        kind: Exclude<CheckKind, "penalty_check" | "official_sees" | "phantom_flag" | "arrival_contest" | "scramble_drill" | "pocket_sense" | "pocket_feel" | "box_feel">;
        roll: RollDetail; target: number; tier: ResultTier;
        /** The read's own band label (a free string, ADR-011): §5.1's six-band ladder for
         *  `coverage_read` and `blitz_recognition` (ADR-068 §2, ADR-073); HELD / BROKE for
         *  `leash_discipline` (ADR-072). Same reasoning as ADR-011 gave `CHECK.band`: a
         *  re-derived band desyncs silently the first time calibration moves a boundary. */
        band?: string;
      } } & MatchEventBase)
  /**
   * ADR-092 petition R3: what moved one defense's read of one offense's count between snaps, in
   * the stream of the snap where it first counts, right after `PLAY_START` (`stem.ts`).
   */
  | ({ type: "SIDELINE_ADJUSTMENT"; payload: SidelineAdjustmentPayload } & MatchEventBase)
  /**
   * ADR-091 petition M4, with ADR-092's R2: the stem at the line, one per snap whose defense wears
   * one, after the play's sideline adjustments (`stem.ts`). At ADR-090 step 3 nothing after the snap
   * reads it.
   */
  | ({ type: "STEM"; payload: StemPayload } & MatchEventBase)
  | ({ type: "TICK"; payload: { tick: number } } & MatchEventBase)
  | ({ type: "CHECK"; payload: (
        | { checkKind: Exclude<CheckKind, "official_sees" | "phantom_flag">; roll: RollDetail }
        /**
         * ADR-093 F4: the officials' two rolls always name the CHECK they judge (`rollRef`: a
         * `penalty_check`, or a committed foul's `pocket_movement` CHECK, ADR-089 P23) and state
         * their chance (`target`), and are never opposed (`opposedRoll`).
         */
        | {
            checkKind: "official_sees" | "phantom_flag";
            roll: RollDetail;
            opposedRoll?: never;
            rollRef: string;
            target: number;
          }
      ) & {
        actors: PlayerId[];
        target?: number;
        opposedRoll?: RollDetail;
        tier: ResultTier;
        /**
         * The design doc's own result-band label for this check, when the resolution
         * produced one ("RUSHER_WINS_REP", "HOLE_OPEN", "SEPARATION_3_4"…). ADR-011.
         * A free string, not a union: the band vocabulary is per-check-kind and is
         * exactly what calibration proposes changes to.
         */
        band?: string;
        margin: number;
        testsAttrs: AttrId[];   // lets perception update from exposure (Spec #6 §3)
        /**
         * ADR-059. The `RollDetail.rngLabel` of a PRIOR roll in the same play that this check
         * derives from — for `pass_rush_tick`, the `pass_rush_rep` whose latent it jitters around
         * (on a touched man's late block under shape L, ADR-089 P17, his `blitz_pickup` or
         * `stunt_communication` CHECK); for `official_sees` and `phantom_flag`
         * (ADR-093 F4), the CHECK they judge: a `penalty_check`, or a committed foul's
         * `pocket_movement` CHECK (ADR-089 P23); for `pocket_feel` (ADR-089 P22), the
         * `pocket_sense` CHECK of the look that registered the rusher (none for a bull rusher
         * registered with no look, under shape S); for a `pocket_movement` CHECK at the hemmed-in
         * pick (ADR-089 P24), that tick's `box_feel` CHECK when one was drawn. A `pocket_sense`
         * (ADR-089 P13) or `box_feel` (P22) CHECK has none.
         *
         * Present so the deciding quantity is REPRODUCIBLE FROM THE STREAM. Without it the
         * margin that selects a band exists only in engine memory, and Iron Rule 3 is not
         * satisfied by a latent nothing else can read: calibration, UI replay and narrative
         * would each see a band whose margin they cannot derive.
         *
         * Not a naming convention on `rngLabel` — Charter §4.1 prefers a compile error to a
         * convention, and a parseable label survives exactly until someone renames a fork.
         */
        rollRef?: string;
      } } & MatchEventBase)
  /**
   * ADR-089 P27 (the distance build): where the quarterback and every rusher are, written only under `pocket-1`
   * rules that carry the places (named by `PLAY_START`), never `legacy`: at the snap (`seconds` 0, `tick` 0) and on
   * each later tick he is in the pocket (none while he scrambles), after the tick's top-of-tick looks and before its
   * `POCKET_STATUS`. So `felt` is as of that tick's looks, and the frame shows the places before that tick's line
   * battle and his moves; a move's effect is on the next frame. Every number is the published fact, rounded once
   * to 0.1 at the write from unrounded places; `distanceYards` is not recomputed from the rounded x and y, and a
   * reader never rebuilds it. No die: a function of the stream's rolls and the rules' constants (Iron Rule 4).
   */
  | ({ type: "POCKET_PLACES"; payload: PocketPlacesPayload } & MatchEventBase)
  /**
   * ADR-089 P28b: under rules on shape L that carry pressure by distance (named by `PLAY_START`), the status is the
   * worst of each live threat by his time to arrive and each man in his block whom the quarterback has registered,
   * by the time he is felt at: IMMEDIATE on an arrival, COLLAPSING at half a second or less, PRESSURE for a live
   * threat within the warning (the July rule's horizon, unchanged) and for a man in his block within the rules'
   * felt horizon, else CLEAN. No pressure counter and no floor from a beaten blocker (a threat the clock
   * retired at its creation keeps its floor). What `PocketStatus` describes is unchanged.
   */
  | ({ type: "POCKET_STATUS"; payload: { status: PocketStatus } } & MatchEventBase)
  /**
   * A won rep starts a rusher travelling rather than arriving him (ADR-007).
   * The ETA is what separates COLLAPSING from SACK and what makes interior
   * pressure outweigh edge pressure, so it belongs in the stream.
   * No die produces it — it is a deterministic function of the pass_rush_tick
   * roll named by `rollRef` — so it carries no RollDetail and no tier (ADR-004/005).
   * ADR-089 P17: a touched man's late block (ADR-089 §4.4.2) keeps his origin and names his
   * `blitz_pickup` or `stunt_communication` CHECK; its ETA is set by the winning
   * `pass_rush_tick` that names the same CHECK.
   */
  | ({ type: "RUSH_THREAT"; payload: {
        rusher: PlayerId;
        alignment: RushAlignment;
        origin: ThreatOrigin;
        /** The roll that JUSTIFIES this threat — widened from "the pass_rush_tick roll that
         *  created it", since three of the four origins are justified by a different roll.
         *  After a won SIDESTEP (ADR-089 P15), a DELAYED publication names that `:dodge` CHECK; a
         *  reader that follows `rollRef` to the rep reads the threat's first publication. */
        rollRef: string;
        etaTick: number;
        state: RushThreatState;
        /**
         * ADR-089 P4: how he got there (ADR-089 §4.0). On every `RUSH_THREAT` of a play under
         * `pocket-1`, set once when the threat is built and the same on each of its publications;
         * absent under `legacy`.
         */
        approach?: Exclude<RushApproach, "BLOCKED">;
        /**
         * ADR-089 P5: how far he had to come and how fast he came, the pair the engine already
         * carries (ADR-066's split, `resolve/rushThreat.ts`). Both or neither. Written only on a
         * play whose rules carry the free-run clock (`pocket-1` from `pocket-1.s3` on), set once
         * when the threat is built and the same on each of its publications; absent under
         * `legacy`, `pocket-1.s1` and `pocket-1.s2`. For a man on the free-run clock (ADR-089
         * §4.4.1): his path from his snap spot (ADR-090) to the quarterback's drop, in yards, and
         * that path over his whole time from the snap, before the time is rounded (get-off, any
         * DELAYED wait and, for a man somebody touched, his band's delay included), in yards a
         * second; a calibration arm that holds an input runs the clock on its reference instead.
         * For a won rep, and for a touched man's late block once beaten (ADR-089 §4.4.2): the
         * engine's nominal pair (a won rep's travel time times one nominal closing speed, and that
         * speed), which no measurement backs. A free runner the clock did not time keeps today's
         * set time and carries neither. `etaTick` stays the fact; a reader never divides one by
         * the other to rebuild it.
         * Under rules that carry the places (P27): a free runner's path ends at the quarterback's
         * moving place where he reaches him, not at the card's drop; a won rep, a beaten late block
         * and a PUSH arrival (P28c) carry his straight-line run from his place in his block (P27's
         * ENGAGED place, just beyond his blocker), on the tick he wins or is reached, to the
         * quarterback's place where he reaches him, and that run over its time, in yards a second;
         * no nominal pair. `etaTick` stays the fact.
         */
        distanceYards?: number;
        closingSpeed?: number;
      } } & MatchEventBase)
  /**
   * ADR-089 P7: a rusher reached the quarterback while the ball was in his hand or leaving it
   * (ADR-089 §4.5, §4.4.6). Written only under `pocket-1` from `pocket-1.s4`, never `legacy`.
   * At most one ARRIVAL and one THROWING a throw, both before its THROW; a SHED or a SACK right
   * after the `arrival_contest` CHECK it names, so the cause precedes the effect. A sack with no
   * `arrival_contest` (rules without the contact block) carries no `QB_HIT`. `tick` is the tick it is
   * written on: a THROWING hit's is the decision tick, and its contact comes after it (ADR-089 P34:
   * where `PLAY_START.offense.timing.pace` is true and the throw was decided before its tick, its
   * contact comes after the decision's time and may be at or before the tick).
   */
  | ({ type: "QB_HIT"; payload: {
        qb: PlayerId;
        rusher: PlayerId;
        phase: QbHitPhase;
        /**
         * Seconds from the snap that he reached the quarterback, on ADR-089's default D21 reading:
         * a free runner's free-run time in tenths; a beaten blocker's man his breaking time (shape
         * S) or crossing time (shape L) plus his travel; every DELAYED wait included. On a play
         * with no block clock, or under the motion's half-second reading (D14), his arrival time as
         * `RUSH_THREAT.etaTick` states it. A THROWING hit's `contactSeconds`, rounded to whole
         * milliseconds, is at or before its THROW's `releaseSeconds`. `RUSH_THREAT.etaTick` keeps
         * its own meaning.
         * ADR-089 P20: on a caught escape (from `pocket-1.s6`) it is the time, in seconds from the
         * snap, at which the escape's `scramble` CHECK caught him, whether he was a live threat or
         * still in his block; none of the readings above applies.
         * Under rules that carry the places (P27), every contact's time is the places' arrival, as
         * `RUSH_THREAT.etaTick` states it.
         */
        contactSeconds: number;
        /** The `arrival_contest` CHECK behind a SHED or a SACK (its `roll.rngLabel`); absent on ARRIVAL and THROWING. */
        rollRef?: string;
        /** His approach on the card, as on his `RUSH_THREAT` (BLOCKED only on a caught escape, from step 6). */
        approach?: RushApproach;
        from?: ContactFrom;
        /**
         * Whether the quarterback had seen him: true on every contact before ADR-089 step 7. From
         * `pocket-1.s7` (ADR-089 P21), on a play whose rules (named by `PLAY_START`) carry sight by
         * looks or the one roll, true when he had registered the man before the contact, by a look
         * or the one roll (`pocket_sense`, P13 and P13r; a LATE one roll registers him only once he
         * is half a second or less from arriving) or, for a bull rusher under shape S, at the push
         * window's first report with no look (under the one roll, also at the snap or at his
         * threat's creation with no roll, if that comes first), and the man had not since come
         * round behind the quarterback unregistered; on a play whose rules carry the
         * unseen-if-unregistered caught-escape rule, on a caught escape by a man still in his
         * block, who gets no look, true when the band of the `pocket_movement` CHECK behind the
         * escape has him checking such men (SOUND every one, RUSHED the men in front of him,
         * PANICKED none; ADR-089 §4.8 as AM-4 restates it); false otherwise. On any other play it
         * is true, as before ADR-089 step 7. (P28b: under pressure by distance a look at a man in
         * his block counts, and a man in his block caught on an escape is seen when such a look
         * registered him.)
         */
        seen?: boolean;
      } } & MatchEventBase)
  /**
   * §8.8's PURSUIT CLOCK — the quarterback has left structure and pursuit is running him down.
   *
   * ⛔ THIS IS NOT A `RUSH_THREAT`, AND ADR-054 IS THE ARGUMENT FOR WHY IT MUST NOT BE ONE. It was
   * added rather than folded into the threat vocabulary because the engine's pursuit clock has
   * **three real fields and two placeholders**: `activeThreats` synthesises it with
   * `rusher: matchups[0]` — **arbitrary array order, not the man chasing him** — and a hardcoded
   * `alignment: "EDGE"`, both documented in the engine as a structural convenience so status
   * derivation and arrival stay one code path, and neither ever read for its content.
   *
   * So publishing it as a `RUSH_THREAT` — **even with a perfectly honest fifth `ThreatOrigin`** —
   * would not have avoided the defect ADR-022 and ADR-036 exist to prevent. **It would have RELOCATED
   * it**, from `origin` where those ADRs were watching, to `rusher`/`alignment` where nobody was —
   * and it would be *harder* to see there, because on every other `RUSH_THREAT` in the stream those
   * fields are honest. **A placeholder in an honest neighbourhood inherits the neighbourhood's
   * credibility** (Charter §4.1).
   *
   * ⇒ Two kinds of object sharing a shape, so the answer is ADD rather than WIDEN. This event carries
   * **only what the engine actually knows**: he left structure at `sinceTick`, pursuit forces the
   * ball down at `deadlineTick`, and §8.8's escape roll put him there. **No `rusher`. No `alignment`.
   * No `origin`.** If a future mechanism ever computes a genuine chasing-defender identity, THAT is
   * when a threat-shaped event with a real fifth origin becomes honest — a different, larger
   * petition (ADR-054 §4).
   *
   * WHY IT MATTERS FOR MEASUREMENT, and it is not a small population: on scramble ticks the §7.1 line
   * battle is SUSPENDED — every matchup's pressure resets to 0 — so two of `pocketStatusFor`'s three
   * channels are pinned at `CLEAN` **by construction** and this clock is the **SOLE determinant of
   * `POCKET_STATUS`**. It governs **19.013% of dropbacks** at the committed supply. Before this event
   * existed, every stream-based reconstruction of pocket status had to **exclude those plays
   * entirely** — Charter §3's single-source-of-truth rule with a hole in exactly the population that
   * studies it.
   *
   * ⚠ ONE PUBLICATION PER ESCAPE, unlike a threat's `TRAVELLING`/`DELAYED`/`RESET`/`ARRIVED`
   * lifecycle: the deadline never moves once set, because nothing runs step-up logic while a scramble
   * is live.
   */
  | ({ type: "QB_PURSUIT"; payload: {
        /** Tick the quarterback left structure — §8.8's escape succeeding. */
        sinceTick: number;
        /** Tick pursuit forces the ball down. Fixed at emission; it never moves. */
        deadlineTick: number;
        /** `rngLabel` of §8.8's escape roll — already on the stream as its own CHECK (ADR-004). */
        rollRef: string;
      } } & MatchEventBase)
  | ({ type: "ROUTE_STATUS"; payload: { receiver: PlayerId; route: string; phase: RoutePhase; openness: number } } & MatchEventBase)
  | ({ type: "QB_READ"; payload: {
        target: PlayerId;
        actualOpenness: number;
        perceivedOpenness: number;
        effectiveOpenness: number;
        /** Perception roll, not a contested check — has no CHECK counterpart (ADR-004). */
        varianceRoll: RollDetail;
        testsAttrs: AttrId[];   // exposure channel for perception (Spec #6 §3)
      } } & MatchEventBase)
  | ({ type: "QB_DECISION"; payload: {
        /** STEP_UP is climbing the pocket (ADR-007); GIVE_GROUND (P26) is moving straight back; HOLD means stood in and kept reading. */
        choice: QbDecisionChoice;
        target?: PlayerId;
        /**
         * Present ONLY when a decision-quality roll was actually made (ADR-005).
         * A hold forced by no route being available is correct QB behaviour, not a
         * failed check — absent tier means "no roll", never "bad decision".
         */
        tier?: ResultTier;
        /**
         * ADR-089 P11: which way he went, LEFT or RIGHT in the offense's own frame, as `RunSide`
         * is on the play cards; the side ADR-089 §4.7's rule picks (default D15). On the
         * decision that follows each of ADR-089's moves under `pocket-1`: from `pocket-1.s6`, the
         * `SCRAMBLE` of an escape he won and the `HOLD` of one he was contained on, whether the
         * escape was forced or a clean break-out; from ADR-089 step 7, a slide's decision (P14).
         * Absent on every other decision, on the `SCRAMBLE` of the run at the pursuit deadline
         * (he is already running that way), and under `legacy` and `pocket-1.s1` to `.s5a`.
         * Absent on a `GIVE_GROUND` (P26).
         */
        direction?: RunSide;
      } } & MatchEventBase)
  | ({ type: "THROW"; payload: {
        target: PlayerId;
        throwType: ThrowType;
        accuracyTier: ResultTier;
        /** The accuracy CHECK's rngLabel — §10.4's placement band lives there (ADR-011). */
        rollRef?: string;
        /**
         * ADR-089 P8: seconds from the snap that the ball left his hand, in whole milliseconds: his
         * decision's tick plus his throwing motion (ADR-089 §4.4.6, §4.5; ADR-089 P34: where
         * `PLAY_START.offense.timing.pace` is true, his decision's time plus the motion: that time is
         * the THROW's tick or, for a throw a look caused, may fall before it by less than one tick step),
         * `rho = rho0 - (release - 70) / rho_d`, with the dials of the rules `PLAY_START` names. On
         * every aimed THROW from the pocket of a play whose rules carry the throwing motion
         * (`pocket-1` from `pocket-1.s4`); absent on a throw after an escape (no motion on the run,
         * ADR-089 AM-7 item 6), under `legacy` and `pocket-1.s1` to `.s3`. A THROWAWAY has no such
         * field: its release stays its tick.
         */
        releaseSeconds?: number;
      } } & MatchEventBase)
  /**
   * THE ACT, not the decision (ADR-056 Option C). `QB_DECISION{choice:"THROWAWAY"}` stays as
   * the DECISION; this is the ball leaving his hand.
   *
   * It is its own event rather than a `ThrowType` member because a throwaway HAS NO TARGET
   * and `THROW.target` is a required `PlayerId`. Carrying it on `THROW` would have forced
   * `target?: PlayerId` — weakening an invariant for every `THROW` consumer forever, to
   * represent one case this event represents exactly.
   */
  | ({ type: "THROWAWAY"; payload: {
        cause: ThrowawayCause;
        /**
         * The `pocket_movement` CHECK behind a `POCKET_DURESS` throwaway, and behind an
         * `OUT_OF_POCKET` one the deadline pick's `pocket_movement` CHECK (its
         * `.../movement/t<tick>:deadline` label; ADR-089 P9). ABSENT on `CLOCK_EXPIRED`, where
         * no roll ran at all: ADR-005 forbids reporting a tier where nothing was rolled, and the
         * same reasoning governs a roll reference.
         */
        rollRef?: string;
        /**
         * ADR-089 P10: whether he was outside the tackle box when he threw it away. Written on
         * every THROWAWAY of a play whose rules carry ADR-089 step 6's throwaway rule or its
         * deadline pick (`pocket-1` from `pocket-1.s6`, with either part on): false in the pocket,
         * where the throwaway rule reads his receivers' routes (ADR-089 §4.7), and true out of it,
         * where the ball need only reach the line. Absent under `legacy`, under `pocket-1.s1` to
         * `.s5a` and under rules with neither part, whose throwaways read no position. It records
         * his true place, not a cause and not his feel: under `pocket-1.s6` it equals cause ===
         * OUT_OF_POCKET, and from `pocket-1.s7` a throwaway at the hemmed-in pick is false here,
         * whatever he felt. A reader that needs the place reads this field. From `pocket-1.s7` a
         * throwaway at the hemmed-in pick may be intentional grounding (ADR-089 P23).
         */
        outsideTackleBox?: boolean;
      } } & MatchEventBase)
  | ({ type: "CATCH_RESOLUTION"; payload: {
        receiver: PlayerId;
        catchType: string;
        /**
         * The ACTUAL openness that DECIDED `catchType` — §8.4's 0-100 scale, after §8.7's decay,
         * and carrying NEITHER §8.3's perception variance NOR §8.4's window modifier. The
         * quantity, not the classification.
         *
         * ⚠ NOT `effectiveOpenness`, and do not "correct" it to that. ADR-044 fixed this comment,
         * which originally said EFFECTIVE and was wrong — the engine had it right. Two reasons,
         * either of which is sufficient:
         *   1. §11.1 is a statement about GEOMETRY AT THE CATCH POINT. Whether a defender is
         *      inside a yard is a fact about the DEFENDER — not about what the passer believed,
         *      nor what his arm talent can compensate for. Perception belongs to the READ,
         *      published there as QB_READ.actual/perceived/effective, and so does arm talent,
         *      except under rules that carry the throwing window (ADR-089 M.25 R74; named by
         *      `PLAY_START`): there his accuracy, arm strength and touch leave the read and, in
         *      a window this number puts under the rules' tight-window line, enter the
         *      `passing_lane` and `contested_catch` CHECKs as modifiers. They change neither
         *      this number nor `catchType`.
         *   2. Publishing effective openness would satisfy this sentence and DESTROY the field's
         *      only purpose: a reach counted against it would be a count against a threshold
         *      nothing compares to.
         *
         * ADR-042. `catchType` is `contested` or `routine` BECAUSE this number fell on one side
         * of `contestedMaxOpenness`. Publishing the label without the quantity made the label's
         * own reach uncomputable from the stream — and uncomputable for a reason
         * `docs/design/calibration.md` §5.3's propagation LIMIT does not cover.
         *
         * THE DISTINCTION WORTH REMEMBERING: every other refusal in the backlog is uncomputable
         * because a change PROPAGATES — the obstacle is causal, and no field repairs it. This one
         * was only LEXICAL. Every catch already knew its own answer; the stream did not say it.
         * That is the test for future petitions of this shape: does the information exist at the
         * emission site, or would we be inventing it?
         *
         * REQUIRED, never optional. An optional field re-creates the defect for every producer
         * that omits it, and a consumer cannot tell "not published" from "not applicable" —
         * §4.1's sorting-default corollary, which is how the whole `?? 0` family got established.
         */
        openness: number;
        /** The catch CHECK's RollDetail.rngLabel — never a repeated RollDetail (ADR-004). */
        rollRef: string;
        caught: boolean;
      } } & MatchEventBase)
  /**
   * Summary of a deflection. The rolls themselves live in the
   * `deflection_quality` and `deflection_recovery` CHECKs and are referenced
   * here by rngLabel — this payload predated ADR-004 and repeated them (ADR-009).
   */
  | ({ type: "TIPPED_BALL"; payload: {
        deflector: PlayerId;
        rollRef: string;
        eligible: PlayerId[];
        attempts: { player: PlayerId; rollRef: string }[];
        recoveredBy?: PlayerId;
      } & (
        /**
         * ADR-036 — AN ABSENCE MUST LOOK LIKE AN ABSENCE.
         *
         * A deflection graded DEAD has no recovery target. It previously published
         * `finalTargetNumber: 0` on every such play — a value a future consumer can read,
         * believe and aggregate, by which point it is indistinguishable from a real target.
         * `0` is a legal point on the target scale, which is exactly what made it dangerous
         * (Charter §4.1, the sorting-default corollary).
         *
         * Deliberately NOT `finalTargetNumber?: number`: an optional still hands the consumer
         * `number | undefined`, and they may write `?? 0` — putting back the precise value at
         * issue. The `false` arm makes the key's PRESENCE a producer-side type error under
         * `exactOptionalPropertyTypes`, and forces consumer-side narrowing. Same move as
         * ADR-016's `playId?: never`: "not applicable" is structural, never a value.
         *
         * `recoverable` is NOT a discriminant invented for this union. `eligible: []` does not
         * imply it — measured, 2 of 39 DIFFICULT deflections carry an empty eligible list with
         * a REAL target of 90 (nobody in the throwing zone). Two distinct facts, one observable.
         */
        | { recoverable: true; finalTargetNumber: number }
        | { recoverable: false; finalTargetNumber?: never }
      ) } & MatchEventBase)
  | ({ type: "YAC_ZONE"; payload: { carrier: PlayerId; zone: number; yardsInZone: number } } & MatchEventBase)
  /** A designed run's zone-by-zone advance. Separate from YAC_ZONE so rushing yards
   *  never land in a receiving aggregate — widen or add, never overload (ADR-010). */
  | ({ type: "RUSH_ZONE"; payload: { carrier: PlayerId; zone: number; yardsInZone: number } } & MatchEventBase)
  | ({ type: "RUN_RESOLUTION"; payload: {
        carrier: PlayerId;
        carryType: CarryType;
        /** Absent on a scramble — a quarterback leaving the pocket has no designed gap. */
        gap?: string;
        yardsBeforeContact: number;
        yards: number;
      } } & MatchEventBase)
  | ({ type: "ENV_APPLIED"; payload: { weather?: RollModifier[]; stamina?: RollModifier[]; noise?: RollModifier[] } } & MatchEventBase)
  | ({ type: "STAMINA_DELTA"; payload: { player: PlayerId; delta: number }[] } & MatchEventBase)
  /**
   * ADR-093 F2: a foul a player committed, flagged or not: a game fact (§1, §2; Iron Rule 3). What
   * the officials called is `PENALTY`; a foul nobody flagged is here and in no `PENALTY`, and a
   * wrong flag, thrown on a near-foul, has no `FOUL` behind it (§5.3). What the coach sees of a
   * foul is ADR-093 §7's, not this event's.
   *
   * `rollRef` names the CHECK that made it (ADR-004, §8): its `penalty_check`, or, for a foul a
   * decision commits, that decision's CHECK (ADR-089 P23: intentional grounding on a throwaway at
   * the hemmed-in pick, from `pocket-1.s7`, names that pick's `pocket_movement` CHECK). `flagged`:
   * the officials flagged it, and one `PENALTY` with this `rollRef` is written after it. `when` is
   * its moment (`FoulTiming`), and `yardLine` where it happened, in yards from the snapping team's
   * own goal line whichever team fouled (the scale of `DRIVE_START.startYardLine` for its offense),
   * below 0 in its own end zone and above 100 in the other team's. `player` is the man whose foul
   * it is and `team` his team, as on `PENALTY` (a foul the NFL puts on a team and no man waits for
   * its step). The base's `tick` is when, on a foul during the play, and is absent on a foul before
   * the snap, at it, or after the play.
   *
   * Written, as `PENALTY` is, after its play's `PLAY_START` and before its `PLAY_RESULT`. A foul
   * before the snap names the `PlayId` of the down it was committed on, a dead-ball foul that stops
   * the snap included (the NFL's play-by-play gives that down its own row), and the replayed down is
   * a new play with its own `PlayId`; how a stopped down's events say that no snap was made is
   * petitioned at the step that first produces one.
   */
  | ({ type: "FOUL"; payload: {
        kind: FoulKind;
        player: PlayerId;
        team: TeamId;
        when: FoulTiming;
        yardLine: number;
        rollRef: string;
        flagged: boolean;
      } } & MatchEventBase)
  /**
   * ADR-093 F3: a flag: what the officials called, and what became of it (§2, §4). Reshaped from
   * `{ kind, player, accepted, yards }`, which nothing ever emitted: `accepted` could not say OFFSET
   * or SUPERSEDED, and `yards` on a declined flag would be a 0 that reads as a distance (ADR-036),
   * so both are gone, and a reader of either fails to compile rather than reading a new meaning
   * (ADR-010).
   *
   * `kind`, `player` and `team` are the foul called, the man flagged and his team. A flag the NFL
   * puts on a team and no man (delay of game, too many men on the field, and about half of illegal
   * formation and illegal shift flags) waits for a widening at the step that builds it, and never
   * names a stand-in player (ADR-010). `rollRef` names the CHECK of the moment flagged: the foul's
   * own (its `FOUL.rollRef`: a `penalty_check`, or, ADR-089 P23, the `pocket_movement` CHECK of a
   * foul a decision commits), or, for a wrong flag, the near-foul's `penalty_check` (§5.3). The
   * flag's own fields do not say which, so it reads as called (§7); what happened and what was
   * called stay apart (§1). `freePlay`: the flag is on the defense for a live-ball foul at the snap
   * (defensive offside, for one), so the play ran and the offense keeps its result (DECLINED) or
   * takes the penalty (ENFORCED) (ADR-091 §8; ADR-091's petition M5 is this field).
   *
   * ENFORCED and DECLINED are the offended team's choice, a COACH decision (§4.6, Iron Rule 6);
   * OFFSET and SUPERSEDED are the rulebook's (§4.4). Only an ENFORCED flag carries `enforcement`.
   * `PLAY_RESULT` stays the play's own result: a flag's yards are its `enforcement`'s, never added
   * to `PLAY_RESULT.yards` (ADR-010). Whether, and how much of, a play's result counts after a flag
   * (the NFL's "No Play": a hold marked off from the previous spot, a free play's penalty taken,
   * offsetting flags during the play) is an addition at the step that first produces one.
   *
   * Several flags on one play are each a `PENALTY`. Each is written after its play's `PLAY_START`
   * and before its `PLAY_RESULT`, a flag on a foul before the snap or after the whistle included:
   * readers close a play at its `PLAY_RESULT`, and the offended team chooses on the play's result,
   * which the engine knows before it writes that event.
   */
  | ({ type: "PENALTY"; payload: {
        kind: FoulKind;
        player: PlayerId;
        team: TeamId;
        rollRef: string;
        freePlay: boolean;
      } & (
        | { outcome: "ENFORCED"; enforcement: PenaltyEnforcement }
        | { outcome: Exclude<PenaltyOutcome, "ENFORCED">; enforcement?: never }
      ) } & MatchEventBase)
  | ({ type: "PLAY_RESULT"; payload: { yards: number; turnover: boolean; score?: number; clockRunoff: number } } & MatchEventBase)
  // ---- Game structure (ADR-014). All GAME-scoped: none of these is a play. ----
  /**
   * ADR-093 F5: `crew` is the crew that worked the game, as it stood that season (§6.3): an input
   * to the officials' rolls, as `seed` is to every roll, so the record says which crew called the
   * game and how it leaned. Absent when the game had no crew (a calibration batch, or a season game
   * of a league with no crews yet); its officials then call it at the league's average, every lean
   * 50.
   */
  | ({ type: "GAME_START"; payload: { home: TeamId; away: TeamId; seed: string; crew?: OfficiatingCrew } } & GameEventBase)
  | ({ type: "COIN_TOSS"; payload: {
        winner: TeamId; choice: "RECEIVE" | "DEFER"; receivesFirst: TeamId; roll: RollDetail;
      } } & GameEventBase)
  | ({ type: "PERIOD_START"; payload: { period: number; clockSeconds: number } } & GameEventBase)
  | ({ type: "PERIOD_END"; payload: { period: number; home: number; away: number } } & GameEventBase)
  | ({ type: "POSSESSION_CHANGE"; payload: {
        from: TeamId; to: TeamId; cause: PossessionCause; ballOn: number;
      } } & GameEventBase)
  | ({ type: "DRIVE_START"; payload: {
        driveNumber: number; offense: TeamId; defense: TeamId; period: number;
        clockSeconds: number; startYardLine: number; cause: PossessionCause;
      } } & GameEventBase)
  | ({ type: "DRIVE_END"; payload: {
        driveNumber: number; offense: TeamId; result: DriveResult; plays: number;
        yards: number; elapsedSeconds: number; endYardLine: number; points: number;
      } } & GameEventBase)
  /**
   * An ADDITION, never a widening of PLAY_RESULT.score (ADR-010's rule). That field keeps
   * its exact meaning — points scored on this play by whoever had the ball — and cannot
   * express a safety (points to the DEFENCE), a placekick (no scrimmage play), or a
   * running total. Teaching it to would make every existing consumer silently wrong.
   */
  | ({ type: "SCORE"; payload: {
        team: TeamId; kind: ScoreKind; points: number; home: number; away: number;
      } } & GameEventBase)
  /**
   * ADR-093 F6: a `PENALTY_OPTION` decision is the offended team's on one flag, and names it:
   * `rollRef` is that flag's `PENALTY.rollRef` (a game event about a play states the link in its own
   * payload, ADR-014 item 13). One for each flag whose outcome the offended team chose (ENFORCED or
   * DECLINED), written before that flag's `PENALTY` and, like it, inside the play's events: after
   * the play's `PLAY_START` and before its `PLAY_RESULT`. An OFFSET or SUPERSEDED flag has none
   * (§4.4). `team` is the offended team, deciding; `choice` names the option taken, such as ACCEPT
   * or DECLINE, and the options are the rulebook's (ADR-093 step 0). No other kind names a flag.
   */
  | ({ type: "COACH_DECISION"; payload: (
        | { kind: Exclude<CoachDecisionKind, "PENALTY_OPTION">; rollRef?: never }
        | { kind: "PENALTY_OPTION"; rollRef: string }
      ) & { authority: "COACH"; team: TeamId; choice: string } } & GameEventBase)
  /**
   * The three kicking events are PLAY-scoped, not game-scoped (ADR-016). A field-goal
   * attempt is a fourth down, a punt is a play, a kickoff is a free-kick down — and once
   * ADR-014 item 12 moved their rolls onto CHECKs, those CHECKs had to name a real PlayId
   * anyway. A summary event that cannot name the play its own CHECK identifies is the exact
   * inverse of the fiction item 13 removed.
   */
  | ({ type: "PLACEKICK"; payload: {
        kind: PlacekickKind; kicker: PlayerId; team: TeamId; distanceYards: number;
        made: boolean; band: string; rollRef: string; target: number;
      } } & MatchEventBase)
  | ({ type: "PUNT"; payload: {
        punter: PlayerId; team: TeamId; fromYardLine: number; grossYards: number;
        touchback: boolean; downed: boolean; returner?: PlayerId; returnYards: number;
        resultYardLine: number; rollRef: string; returnRollRef?: string;
      } } & MatchEventBase)
  | ({ type: "KICKOFF"; payload: {
        kicker: PlayerId; team: TeamId; fromYardLine: number; touchback: boolean;
        returner?: PlayerId; returnYards: number; resultYardLine: number;
        rollRef: string; returnRollRef?: string;
      } } & MatchEventBase)
  /**
   * Summarises; introduces nothing. Every field except `seed` is derivable from the
   * preceding stream. `seed` is provenance, not a game fact — RollDetail.rngLabel carries
   * the fork path but never the seed, so without it a completed game is not re-runnable
   * from its own stream (FANTASY-GATE-PHASE1 §3.3).
   */
  | ({ type: "GAME_END"; payload: {
        home: number; away: number;
        periods: readonly { period: number; home: number; away: number }[];
        plays: number; drives: number;
        reason: GameEndReason;
        seed: string;
      } } & GameEventBase);

/** ADR-087: a body measurement development tracks (40 and 3-cone in seconds, vertical in inches, bench in reps). */
export type BodyMeasure = "forty" | "cone" | "vertical" | "bench";

/**
 * ADR-087 E5: why a depth chart changed, from what the player himself can see (§3.1). ADR-094 W3:
 * `YOUTH_LOOK`, a coach whose season looks lost giving a younger man the spot, and `SHAKE_UP`, a coach
 * on the hot seat benching a starter after a losing streak.
 */
export type DepthChartSituation =
  | "OPEN_COMPETITION" | "INJURY_COVER" | "STARTER_RETURNS" | "KEPT_AFTER_INJURY" | "FORM" | "SUDDEN"
  | "YOUTH_LOOK" | "SHAKE_UP";

export type FranchiseEvent =
  | { type: "CALENDAR_PHASE_ENTERED"; payload: { phase: string } }
  | { type: "WEEK_ADVANCED"; payload: { stamp: CalendarStamp } }
  | { type: "DEADLINE_REACHED"; payload: { deadlineId: string; autoResolved: boolean } }
  /** ADR-085 K6: the deal's details are optional so older senders still type-check. Money in dollars. */
  | { type: "CONTRACT_SIGNED"; payload: { player: PlayerId; team: TeamId; kind?: ContractKind; years?: number; value?: number; guaranteed?: number } }
  /** ADR-085 K6: a contract ran out at the start of a league year. */
  | { type: "CONTRACT_EXPIRED"; payload: { player: PlayerId; team: TeamId } }
  /** ADR-085 K6: the league set the cap for a season. */
  | { type: "CAP_SET"; payload: { season: number; cap: number } }
  /** ADR-085 K6: a team took up a first-round rookie's fifth-year option. */
  | { type: "OPTION_EXERCISED"; payload: { player: PlayerId; team: TeamId; season: number } }
  | { type: "CONTRACT_RESTRUCTURED"; payload: { player: PlayerId } }
  | { type: "PLAYER_RELEASED"; payload: { player: PlayerId; team: TeamId; postJune1: boolean } }
  /**
   * ADR-087 E4/E6: `reason` "UNSIGNED" = nobody signed him in time (§6.1); "OWN_CHOICE" = he chose
   * to retire (§12.4); absent = his own choice (saves before E6). `team` = the team he left, absent
   * for a free agent. `timing` "SEASON_END" = when the regular season ends; camp opening is "LATE".
   */
  | { type: "PLAYER_RETIRED"; payload: { player: PlayerId; timing: "IMMEDIATE"|"SLOW"|"LATE"|"SEASON_END"; reason?: "UNSIGNED"|"OWN_CHOICE"; team?: TeamId } }
  | { type: "TAG_APPLIED"; payload: { player: PlayerId; tagType: string } }
  /**
   * ADR-095 X1: a trade went through. `talk`, `pieces` and `capMoves` are optional so older senders
   * still type-check. `capMoves`: each team's cap change by season, in dollars (+ adds to its cap
   * total: salary taken on, or the sender's accelerated bonus as dead money).
   */
  | { type: "TRADE_EXECUTED"; payload: { teams: TeamId[]; talk?: TradeId; pieces?: TradePiece[]; capMoves?: { team: TeamId; season: number; change: number }[] } }
  /** ADR-095 X1 §2: a team calls another, saying which way it leans and what it is asking about. */
  | { type: "TRADE_CALL"; payload: { talk: TradeId; from: TeamId; to: TeamId; direction: TradeDirection; about: TradePiece[] } }
  /** ADR-095 X1 §2: an offer or a counter on the table, with the offering GM's plain-words reasons. */
  | { type: "TRADE_OFFER"; payload: { talk: TradeId; by: TeamId; pieces: TradePiece[]; reasons?: TradeReason[]; counter: boolean } }
  /** ADR-095 X1 §2: both sides agreed; the trade now waits on the physicals. */
  | { type: "TRADE_AGREED"; payload: { talk: TradeId; pieces: TradePiece[] } }
  /** ADR-095 X1 §6: a receiving team's physical of a player, as its medical staff read it. */
  | { type: "TRADE_PHYSICAL"; payload: { talk: TradeId; player: PlayerId; examiningTeam: TeamId; result: PhysicalResult } }
  /** ADR-095 X1 §6: the terms were changed after a physical (less in return, a condition, or more from the sender). */
  | { type: "TRADE_ADJUSTED"; payload: { talk: TradeId; by: TeamId; pieces: TradePiece[] } }
  /**
   * ADR-095 X1 §6: an agreed trade called off. `reason` is the one given. `pretext` (P2): the
   * voiding GM's own motive was second thoughts, not the finding; it is his truth, never shown to the
   * user as fact (the news may only doubt the reason).
   */
  | { type: "TRADE_VOIDED"; payload: { talk: TradeId; by: TeamId; reason: "FAILED_PHYSICAL" | "PHYSICAL_CONCERN" | "ADJUSTMENT_REFUSED"; pretext: boolean } }
  /**
   * ADR-095 X6 (owner's yes, 2026-12-18 13:34Z): a talk ended with no trade, for the news (§12's "talks
   * that end"). `by`: the team that ended it, absent when neither did (the window closed, an offer
   * lapsed). The same end as the talk's `ended`.
   */
  | { type: "TRADE_TALKS_ENDED"; payload: { talk: TradeId; teams: [TeamId, TeamId]; by?: TeamId; reason: TradeTalkEndReason } }
  /**
   * ADR-095 X5 (owner's typed yes, 2026-12-18 01:08Z): the draft buzz, the league's public story of a
   * coming draft as it builds through the year. The prospects seen as early picks, each with the range
   * of overall picks he is projected to go in (`from` earliest, `to` latest), and the teams seen to need
   * a position. A public read, not the truth. The news reports it; trades read it (the quarterback
   * ransom, ADR-095 §4c).
   *
   * ADR-102 P4 (owner's typed yes, 2026-12-19 16:10Z): `reason` says why a prospect moved: "CHARACTER"
   * when a red flag on him leaked (his range already reads it). Absent: no reason given, as before.
   */
  | { type: "DRAFT_BUZZ"; payload: { draft: number; prospects: { player: PlayerId; position: Position; from: number; to: number; reason?: "CHARACTER" }[]; needs: { team: TeamId; positions: Position[] }[] } }
  /** ADR-086 C5: `overall` and `kind` added (optional). */
  | { type: "DRAFT_PICK_MADE"; payload: { team: TeamId; player: PlayerId; round: number; pick: number; overall?: number; kind?: DraftPickKind } }
  /** ADR-086 C5: the compensatory picks for one draft, announced together. */
  | { type: "COMPENSATORY_PICKS_AWARDED"; payload: { draft: number; picks: { team: TeamId; round: number; kind: DraftPickKind }[] } }
  /** ADR-086 C5: a traded pick's condition settled; `round` is the round it ends up in. */
  | { type: "DRAFT_PICK_CONDITION_SETTLED"; payload: { draft: number; originalTeam: TeamId; owner: TeamId; round: number; text: string } }
  /** ADR-086 C5: a cut player claimed off waivers. */
  | { type: "WAIVER_CLAIMED"; payload: { player: PlayerId; from: TeamId; to: TeamId } }
  /**
   * ADR-085 R1: a man moved from his team's 53 onto injured reserve (`Team.reserve`); `weeks` is his
   * injury's weeks remaining when he went on. Public, as the league's transaction wire is.
   */
  | { type: "RESERVE_PLACED"; payload: { player: PlayerId; team: TeamId; list: "INJURED"; weeks: number } }
  /** ADR-085 R1: a man brought back from injured reserve to his team's 53. Public. */
  | { type: "RESERVE_ACTIVATED"; payload: { player: PlayerId; team: TeamId } }
  | { type: "SCOUT_REPORT_FILED"; payload: { observer: TeamId; subject: PlayerId; scout: StaffId } }
  | { type: "PERCEPTION_UPDATED"; payload: { observer: TeamId | "PUBLIC"; subject: PlayerId | StaffId; attrs: AttrId[]; cause: string } }
  | { type: "TRAIT_REVEALED"; payload: { observer: TeamId | "PUBLIC"; subject: PlayerId; trait: TraitId; cause: string } }
  | { type: "COMPARISON_FILED"; payload: { observer: TeamId; a: PlayerId; b: PlayerId; verdict: "A"|"B"|"EVEN"; confidence: number } }
  | { type: "MEDIA_RANKING_PUBLISHED"; payload: { scope: string; entries: { subject: PlayerId; rank: number }[] } }
  /** ADR-087 E2: where (`setting`), how long (`band`) and, for a game injury, which game. Public. */
  | { type: "INJURY_OCCURRED"; payload: { player: PlayerId; kind: string; weeks: number; setting: InjurySetting; band: InjuryBand; game?: GameId } }
  /**
   * ADR-087 E3, TRUTH LAYER: back from injury, with what it cost him for good (empty when nothing):
   * ratings and body measurements, before and after.
   */
  | { type: "INJURY_HEALED"; payload: {
        player: PlayerId;
        lasting: { attr: AttrId; from: number; to: number }[];
        body?: { measure: BodyMeasure; from: number; to: number }[];
      } }
  /**
   * ADR-087 E1, TRUTH LAYER: one week's whole-point rating moves and body changes from practice,
   * play, coaching, workouts and aging, for one team (absent = the free agents). Injury marks are
   * INJURY_HEALED's. The week is the envelope's `at`.
   */
  | { type: "RATINGS_CHANGED"; payload: {
        team?: TeamId;
        changes: { player: PlayerId; attr: AttrId; from: number; to: number }[];
        body?: { player: PlayerId; measure: BodyMeasure | "weightLb"; from: number; to: number }[];
      } }
  /**
   * ADR-087 E5: a depth-chart move and why, labelled by what the player can see (§3.1). A COACH
   * decision (Iron Rule 6): `decidedBy` is "NPC" unless the user set it. Public.
   */
  | { type: "DEPTH_CHART_CHANGED"; payload: {
        team: TeamId;
        position: Position;
        up?: PlayerId;
        down?: PlayerId;
        situation: DepthChartSituation;
        authority: "COACH";
        decidedBy: "HUMAN" | "NPC";
      } }
  /** ADR-087 E5: a coach declares a spot open. A COACH decision. */
  | { type: "POSITION_BATTLE_DECLARED"; payload: { team: TeamId; position: Position; players: PlayerId[]; authority: "COACH"; decidedBy: "HUMAN" | "NPC" } }
  /** ADR-087 E5: a coach names the winner. A COACH decision. */
  | { type: "POSITION_BATTLE_ENDED"; payload: { team: TeamId; position: Position; starter: PlayerId; authority: "COACH"; decidedBy: "HUMAN" | "NPC" } }
  | { type: "MORALE_CHANGED"; payload: { player: PlayerId; delta: number; reason: string } }
  /**
   * ADR-102 P3 (ADR-101 G3 by name and shape): a team's locker room this week, once a team a week in
   * the season. `room` reads the whole team and `groups` each position group read, each -100 (lost)
   * to 100 (united), 0 neutral. No event, or a group left out, reads 0.
   */
  | { type: "LOCKER_ROOM_READ"; payload: { team: TeamId; room: number; groups: Partial<Record<PositionGroup, number>> } }
  /**
   * ADR-105 B1: a player takes a stance (§3). `cause` is the need behind most of his grievance in
   * recent weeks. Camp stances are public; a trade request starts private (`public: false`), and his
   * request going public sends this event again with `public: true`.
   */
  | { type: "PLAYER_STANCE_TAKEN"; payload: { player: PlayerId; team: TeamId; stance: PlayerStance; cause: NeedId; public: boolean } }
  /**
   * ADR-105 B1: a stance ends, and how: a new deal, a trade, he gave in, the first game (a hold-in's
   * end), a trade request withdrawn, back from his injury (`BACK`), retired, released, or the season's
   * end. Money in dollars, each left out when there is none: the fines he paid, the bonus his team took
   * back, and the pay an in-season holdout gave up (§4.1). For the news, never the cap.
   */
  | { type: "PLAYER_STANCE_ENDED"; payload: {
        player: PlayerId;
        team: TeamId;
        stance: PlayerStance;
        how: "DEAL" | "TRADED" | "GAVE_IN" | "FIRST_GAME" | "WITHDRAWN" | "BACK" | "RETIRED" | "RELEASED" | "SEASON_END";
        fines?: number;
        bonusTaken?: number;
        payLost?: number;
      } }
  /**
   * ADR-105 B2: his team's answer to a stance (§3), a decision with its authority tag (Iron Rule 6):
   * extend him, shop him, wait, talk, refuse, agree to his rehab plan, or insist on its own.
   */
  | { type: "STANCE_ANSWERED"; payload: {
        player: PlayerId;
        team: TeamId;
        stance: PlayerStance;
        answer: "EXTEND" | "SHOP" | "WAIT" | "TALK" | "REFUSE" | "AGREE_PLAN" | "INSIST";
        authority: Authority;
        decidedBy: "HUMAN" | "NPC";
      } }
  /** ADR-105 B5: something off the field about him came out (§11). Its kind is all anyone is told (the owner's Q4 b). */
  | { type: "OFF_FIELD_MARK"; payload: { player: PlayerId; team?: TeamId; kind: OffFieldKind } }
  /** ADR-105 B5: his team's answer to it, a decision with its authority tag (Iron Rule 6): it stands by him, lets him go or suspends him itself. */
  | { type: "OFF_FIELD_ANSWERED"; payload: {
        player: PlayerId;
        team: TeamId;
        kind: OffFieldKind;
        answer: "STOOD_BY" | "RELEASED" | "SUSPENDED";
        authority: "GM";
        decidedBy: "HUMAN" | "NPC";
      } }
  /** ADR-105 B5: he is suspended, by the league or his own team, for `games` of his team's (absent: indefinitely). */
  | { type: "PLAYER_SUSPENDED"; payload: { player: PlayerId; team?: TeamId; kind: OffFieldKind; by: "LEAGUE" | "TEAM"; games?: number } }
  /** ADR-105 B5: his suspension is over; `games` is how many he missed. */
  | { type: "SUSPENSION_ENDED"; payload: { player: PlayerId; team?: TeamId; games: number } }
  /**
   * ADR-105 B3: the leaders of a unit went to their head coach about its coordinator (§10.1), and his answer, a decision
   * with its authority tag (Iron Rule 6): he lets him go, a `STAFF_DEPARTED` following, or backs him.
   */
  | { type: "UNIT_COMPLAINT"; payload: {
        team: TeamId;
        seat: "OC" | "DC" | "STC";
        coach: StaffId;
        answer: "FIRED" | "BACKED";
        authority: "COACH";
        decidedBy: "HUMAN" | "NPC";
      } }
  /**
   * ADR-105 B4: the president stepped in himself (§10.2), a decision with its authority tag (Iron Rule 6): he took over a
   * star's talks, signed a man his GM passed on, stopped a trade (`talk`, which ends `VETOED`), or picked the interim head
   * coach. `subject` is the man it is about.
   */
  | { type: "PRESIDENT_STEPPED_IN"; payload: {
        team: TeamId;
        act: "TOOK_OVER_TALKS" | "OVERRULED_SIGNING" | "OVERRULED_TRADE" | "PICKED_INTERIM";
        subject?: PlayerId | StaffId;
        talk?: TradeId;
        authority: "PRESIDENT";
        decidedBy: "NPC";
      } }
  | { type: "PRESSURE_EVENT"; payload: { source: "OWNER"|"PRESIDENT"|"MEDIA"; delta: number } }
  /**
   * ADR-082 N1: a news story. Narrative writes it from results; it changes nothing.
   * `kind` names the story rule that wrote it (narrative's own vocabulary, so a plain string);
   * `importance` ranks stories the way `Interrupt.severity` ranks beats. `teams` and `games` say
   * what the story is about; `subjects` names the players and staff in it.
   */
  | { type: "PRESS_STORY_PUBLISHED"; payload: {
        kind: string;
        headline: string;
        importance: 1 | 2 | 3 | 4 | 5;
        teams: TeamId[];
        games: GameId[];
        subjects: (PlayerId | StaffId)[];
      } }
  /** ADR-080 P3: tightened from free text; nothing emitted the old shape. */
  | { type: "STAFF_HIRED"; payload: { staff: StaffId; team: TeamId; role: StaffRole } }
  | { type: "STAFF_DEPARTED"; payload: { staff: StaffId; team: TeamId; reason: StaffDepartureReason } }
  /**
   * ADR-084 V2: a view moved. Once per move, and once whenever the weekly drift changes a view's
   * word. `cause` names the move in the ledger's own vocabulary ("HIRED", "DRIFT", ...); `rift` is
   * set when the move opened or repaired a grudge.
   */
  | { type: "RELATIONSHIP_CHANGED"; payload: {
        from: StaffId;
        of: RelationshipParty;
        delta: number;
        cause: string;
        before: RelationshipWord;
        after: RelationshipWord;
        rift?: "OPENED" | "REPAIRED";
      } }
  /** ADR-081 G2: a team's end-of-season meeting, every take with its hidden grade. */
  | { type: "STAFF_MEETING_HELD"; payload: { meeting: StaffMeeting } }
  /** ADR-081 G2: the user asked a man "how sure are you?" about one point; `certainty` is his answer. */
  | { type: "MEETING_CERTAINTY_ASKED"; payload: { team: TeamId; season: number; speaker: StaffId; point: MeetingPoint; certainty: number } }
  /** ADR-081 G3: a team's course set (or changed). */
  | { type: "TEAM_DIRECTION_SET"; payload: { team: TeamId; season: number; direction: TeamDirection; authority: "COACH" | "GM" | "PRESIDENT" } }
  /** ADR-094 W1: a team's stance set (or changed) by its GM after a regular-season week's games. */
  | { type: "TEAM_STANCE_SET"; payload: { team: TeamId; season: number; week: number; stance: TeamStance; authority: "GM" } }
  /**
   * ADR-103 C3: the GM's cap briefing to the coach at a money moment: the books for five league years,
   * his warnings on them and the restructures he would make first. Only the coach's own team gets one.
   */
  | { type: "GM_CAP_BRIEFING"; payload: CapBriefing }
  /**
   * ADR-094 W2: the GM and the head coach argued the team's stance after a week's games. `winner`
   * is absent when neither carried the day on politics; `outcome` is the stance the GM then set.
   * The views move through `RELATIONSHIP_CHANGED`, as at the meeting.
   */
  | { type: "COURSE_ARGUED"; payload: {
        team: TeamId; season: number; week: number; gm: StaffId; coach: StaffId;
        gmStance: TeamStance; coachStance: TeamStance; heat: "POLITE" | "OPEN_ARGUMENT" | "RIFT";
        winner?: StaffId; outcome: TeamStance;
      } }
  /**
   * ADR-096 M1: a team's fan and media moods after a week's games or an offseason moment (`week`
   * absent then). `readings` carries every subject's latest reading, so the newest event is the
   * whole picture. Public.
   */
  | { type: "PUBLIC_MOOD_UPDATED"; payload: { team: TeamId; season: number; week?: number; readings: MoodReading[] } }
  | { type: "AWARD_GIVEN"; payload: { award: string; subject: PlayerId | StaffId } }
  /**
   * ADR-078 C6: widened to carry the teams; nothing emitted the old shape. ADR-100 S3: `lines`, each
   * player's numbers in the game (only those with something on the line), when the runner built them.
   */
  | { type: "GAME_COMPLETED"; payload: { result: GameResult; kind: GameKind; lines?: PlayerGameLine[] } }
  | { type: "PLAYOFF_FIELD_SET"; payload: { season: number; seeds: PlayoffBracket["seeds"] } }
  | { type: "CHAMPION_DECIDED"; payload: { season: number; team: TeamId } }
  /** ADR-100 S2: a finished season's record, sent once its champion is decided. */
  | { type: "SEASON_RECORDED"; payload: { record: SeasonRecord } }
  /**
   * ADR-100 S1: a storyline opened, changed stage or ended. `storyline` is its state after the
   * change; `from` is the stage before, absent when it opened. Narrative writes it; it changes nothing.
   */
  | { type: "STORYLINE_CHANGED"; payload: { storyline: StorylineState; from?: string } };

/**
 * ROLL ACCOUNTING RULE (ADR-004).
 * A roll is recorded exactly once, in a CHECK or PRESNAP_READ event.
 * Summary events (CATCH_RESOLUTION, THROW, etc.) reference it by `rollRef`
 * (the RollDetail.rngLabel), never by repeating RollDetail.
 * Calibration counts rolls ONLY from CHECK/PRESNAP_READ — no double-counting.
 * Exception: QB_READ.varianceRoll is a perception roll, not a contested check,
 * and has no CHECK counterpart.
 *
 * GENERALIZED BY ADR-059 (owner ruling):
 *   A `rollRef` MAY POINT AT ANY PRIOR ROLL IN THE SAME PLAY — not only from a
 *   summary event to its own CHECK. A CHECK may reference another CHECK
 *   (`pass_rush_tick` -> `pass_rush_rep`).
 *
 * This is the rule's SUBSTANCE, not an extension of it: the rule is "recorded
 * exactly once, referenced thereafter," and the DIRECTION of the reference was
 * never the point. A tick recording its own roll and pointing at the rep it
 * derives from is the rule working as intended.
 *
 * ADR-093 F6: a `PENALTY_OPTION` COACH_DECISION, which is game-scoped, carries its flag's
 * `PENALTY.rollRef`, a roll in the play it decides on (ADR-014 item 13): a `penalty_check`, or,
 * for intentional grounding at the hemmed-in pick (ADR-089 P23, from `pocket-1.s7`), that pick's
 * `pocket_movement` CHECK, whose `official_sees` draws its one d100 on that CHECK's own label
 * followed by `/officials`.
 *
 * ADR-089 P6: under `pocket-1` from `pocket-1.s4`, a rated contact draws the rusher's die on
 * `.../t<tick>/<rusherId>:contest` and the quarterback's on `.../t<tick>/<quarterbackId>:contest:<rusherId>`,
 * and a second arrival one die on `.../t<tick>/<rusherId>:contest2`, each once, recorded on its
 * `arrival_contest` CHECK; a `QB_HIT` refers to that CHECK by its `roll.rngLabel` (`rollRef`).
 * `:contact` (the contact choice, a `pocket_movement` CHECK) and `:dodge` are reserved for ADR-089
 * step 7 and drawn nowhere before it; their texts are P13's note below (`:contact`) and P15's
 * `:dodge` use of `arrival_contest` (above).
 *
 * ADR-089 P18: under `pocket-1` from `pocket-1.s5a`, a clean expiry (his count or his reads
 * spent at or past his drop floor, nobody forcing him, on a tick whose `POCKET_STATUS` is CLEAN,
 * in the pocket) that leaves nobody to throw to draws one d100 on `.../movement/t<tick>:clean`,
 * recorded on a `pocket_movement` CHECK of today's form: the one ranked pick between a clean move
 * (the `QB_DECISION` STEP_UP that follows) and a break-out (the escape's own `scramble` CHECK
 * follows, on `.../movement/t<tick>:scramble`). It is drawn even when only one of the two is
 * offered, and the band then decides nothing. So a `pocket_movement` CHECK does not by itself
 * mean duress: the label tells the clean pick (`:clean`) from the forced one (`:movement`), and
 * the two never share a tick. ADR-089 P34: where `PLAY_START.offense.timing.hurry` is true,
 * `:movement` is also the pick of a quarterback who feels a closing rusher, has nobody to hurry
 * the ball to and has no alarm due, though nothing forces him; and an alarm due on a tick he
 * throws in a hurry draws no `:alarm`. The clean pick has no throwaway, so a `CLOCK_EXPIRED` THROWAWAY
 * still has no roll behind it. At most one `:clean` a tick; it is drawn nowhere else.
 * `t<tick>:deadline` (the deadline pick) and `t<tick>:drill:<receiverId>` are reserved for
 * ADR-089 step 6 and drawn nowhere before it.
 *
 * ADR-089 P13: under `pocket-1` from `pocket-1.s7`, on a play whose rules (named by `PLAY_START`)
 * carry sight by looks, his looks are drawn on the play's own `sight` fork: one d100 a look on
 * `.../sight/t<tick>/<rusherId>:sense`, or `:return` for a man who came round behind him, each
 * recorded on a `pocket_sense` CHECK, at most one a rusher a tick. The alarm, his first reaction to
 * a man registered more than half a second out (EARLY), draws one d100 on
 * `.../movement/t<tick>/<rusherId>:alarm`, recorded on a `pocket_movement` CHECK of today's form,
 * at most one a rusher a play; when the alarm and must act fall on one tick he makes one pick, must
 * act's (`:movement`), and no `:alarm` is drawn (ADR-089 D36). The contact choice draws one d100 on
 * `.../movement/t<tick>/<rusherId>:contact`, a `pocket_movement` CHECK, at a contact with a man he
 * had registered; its FIGHT is published as `HOLD`, told apart by the label and the `QB_HIT` that
 * follows.
 *
 * P13r: on a play whose rules carry the one roll in place of sight by looks, the one roll is drawn
 * on the same fork and labels, one d100 a roll, each recorded on a `pocket_sense` CHECK, but a
 * rusher's `:sense` and `:return` may fall on one tick; no label is drawn twice in a play. There,
 * in place of the alarm sentence above, the man the alarm reacts to is one registered EARLY at his
 * first registration, before he ever came round behind, however near he then was: by a roll at a
 * margin of 0 or more, or, under shape S, as a bull rusher, with no roll.
 *
 * ADR-089 P22: while his guess is not set at the truth, his guess of a rusher's time draws one d100
 * on `.../sight/t<tick>/<rusherId>:feel`, once a play a registered rusher, recorded on a
 * `pocket_feel` CHECK; while his feel for the box is not set at the truth, it draws one d100 on
 * `.../movement/t<tick>:box`, at most once a play, on the hemmed-in pick's tick, recorded on a
 * `box_feel` CHECK.
 *
 * ADR-089 P24: the hemmed-in pick (his climb used or not offered, his one escape spent, nobody
 * open on a clean expiry) draws one d100 on `.../movement/t<tick>:hemmed`, recorded on a
 * `pocket_movement` CHECK of today's form, at most once a play; it names that tick's `:box` CHECK
 * by `rollRef` when one was drawn. The option it took is told by what follows it: a `THROWAWAY`;
 * the drill's reps, then `HOLD` (DRILL); `HOLD` with no rep (LANE, or a DRILL with no receiver to
 * rep, which the stream does not tell apart); or the escape's `scramble` CHECK (FORCE).
 *
 * Stated here rather than left implicit so the next author does not have to
 * re-derive whether it is allowed. An implicit generalization gets re-litigated
 * at every new site, and the re-derivation is what introduces the divergence —
 * the same failure this codebase keeps recording as a restated constant.
 */
export interface EventEnvelope<E> {
  seq: number;
  at: CalendarStamp;
  event: E;
}

export type MatchEventEnvelope = EventEnvelope<MatchEvent>;
export type FranchiseEventEnvelope = EventEnvelope<FranchiseEvent>;

/**
 * TRUTH-LAYER franchise events (ADR-087 §7; contracts.md §3): they carry true ratings, so they are
 * for calibration, saves and franchise's own checks only. Filter them out before the news desk; the
 * UI never shows them and computer teams' decisions never read them. Fans, the news and other teams
 * learn of these changes only through perception (`PERCEPTION_UPDATED`).
 * Exception (ADR-109 H12): that a man is healthy again, and who he is, is public. The host may read an `INJURY_HEALED`'s
 * `player` and nothing else of it.
 */
export const TRUTH_LAYER_EVENT_TYPES: readonly FranchiseEvent["type"][] = ["RATINGS_CHANGED", "INJURY_HEALED"];

export function isTruthLayerEvent(event: FranchiseEvent): boolean {
  return TRUTH_LAYER_EVENT_TYPES.includes(event.type);
}

/** The ENTIRE surface through which narrative touches the game (Spec #7 §1). */
export type NarrativeEffect =
  | { kind: "MORALE_DELTA"; player: PlayerId; delta: number; reason: StorylineId }
  | { kind: "AVAILABILITY"; player: PlayerId; status: "suspended" | "excused" | "returned"; weeks?: number; reason: StorylineId }
  | { kind: "REPUTATION_DELTA"; scope: "coach" | "franchise"; axis: string; delta: number; reason: StorylineId }
  | { kind: "PRESSURE_DELTA"; delta: number; reason: StorylineId }
  /** ADR-084 V3: a story moves one view, and may open or repair a grudge as it ends. */
  | { kind: "RELATIONSHIP_DELTA"; from: StaffId; of: RelationshipParty; delta: number; rift?: "OPEN" | "REPAIR"; reason: StorylineId };

/** Interrupts feed the advance button (Spec #5 §13). */
export interface Interrupt {
  id: string;
  arcId: StorylineId;
  severity: 1 | 2 | 3 | 4 | 5;
  authority: "COACH" | "GM" | "PRESIDENT";
  delegable: boolean;
  at: CalendarStamp;
  digestText: string;
  sceneId?: string;
}
