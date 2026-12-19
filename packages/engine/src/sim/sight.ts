/**
 * ADR-089 step 7, the first half (step-7 plan §2.1 to §2.9): HIS SIGHT, under `pocket.sight` only.
 *
 * Every function here is reached only when the play's rules carry the sight block with a part on
 * (`sim/passPlay.ts` builds a `SightBook` under LOOKS, ONE_ROLL, the alarm or SIDESTEP only;
 * FIRST_LOOK alone builds none, and the slide, the tie, the step-up sizing, the contact choice and
 * the signs alone build none and call only their own functions), so `legacy`, every bundle of steps 1
 * to 6, kind T, shape L before `STEP7_ON_L_BUILT` and P-18c's all-off tree (an empty sight block, the
 * feel at the truth) call nothing in this file.
 *
 * SHAPE L (`l-design.md`; owner rulings Q1 and Q2). Once `STEP7_ON_L_BUILT` is true the sight and feel
 * blocks also play on the gradual clock, which has no breaking time and so no push window. Everything
 * here reads a threat (its `etaTick`, its approach, its record), and a threat is built the same way on
 * both shapes, so only the bull rusher's registration (he has none, below) and the slide's owed delay differ:
 *  - 2.1 (a bull rusher on L; owner ruling of 2026-12-18, "Look for him like anyone else"): a PUSH man gets
 *    NO early registration. Calibration found 92.7% to 99.7% of first-BLOCKER_BEATEN registrations false
 *    alarms (the man never got a threat), so he is looked for at his threat's creation and at the top of
 *    each later half-second tick (LOOKS), or draws the one roll at his creation (ONE_ROLL), like any
 *    other rusher. `registerPush` is a shape S call only. His threat's approach (PUSH) is still read once
 *    he is seen: the alarm and must-act tables, the slide's 1.0 s delay of a live threat and FIGHT's bonus.
 *  - 2.3 (the time left of a climbing margin): a man whose margin is still climbing has no `etaTick`, no
 *    time left and no look; none is invented from the slope. A threat's time left can grow on L after a win
 *    (a delay, a long run of CONTAINS, a reset); the readers read the current `etaTick` at every use, a
 *    registered man keeps his registration and his first miss, and a re-win after a reset draws no look.
 *  - 2.5 (the slide on L): a slide off a man with no live threat owes him nothing (the push delay served at
 *    creation is a shape S rule, `slideOwedAtCreation`): with no early registration a man so slid off
 *    has had a threat and lost it to a reset or a retirement.
 *  - 2.2/2.9 (Q2): one look target for all fourteen grid points; nothing here reads the clock's R. The parts the plan names land commit by commit; a tree carrying a part that
 * has not landed yet is refused when the play starts (`assertStep7Built`), never played as if the
 * part were off. `assertStep7Built` is also reached on a tree with only the feel block and a part of
 * it off the truth: his guess plays only under the registration LOOKS (§2.12), which such a tree does
 * not carry, so it refuses that; his feel for the tackle box (§2.13) is read only at the hemmed-in
 * pick (§2.14, `sim/hemmed.ts`), which such a tree must carry beside it and which plays, as does
 * the grounding answer (§2.15, `sim/grounding.ts`) at that pick.
 *
 * 2.1, SIGHT BY LOOKS (AM-4; the owner's word of 2026-10-31T01:44:06Z: "there should be multiple
 * awareness rolls. Yes, at the snap. But at other points along the way."). A look is one d100 on the
 * play's sight fork (`playRng.fork("sight")`, the tenth fork, so no existing draw moves), labeled
 * `sight/t<tick>/<rusherId>:sense`, or `:return` for a man who came round behind him, and written as
 * one `pocket_sense` CHECK (P13). Its margin is
 *
 *   face + round(awareness / 5) + 10 with the pocketAwareness trait + the from term
 *        + perStep x (steps - g) - target,
 *
 * the from term FRONT +20, SIDE 0, BEHIND -30, his remaining time in whole tenths r10 =
 * round((etaTick - tick) x 10) and g = ceil(r10 / gridTenths) x gridTenths (CHOSEN, AM-4; the dials
 * are the overlay's, `LooksRegistration`). A look at a margin of 0 or more registers him, EARLY with
 * more than half a second left (r10 above 5) and LATE otherwise; a look that does not is MISSED.
 *
 * ADR-089 distance build, piece C: with `pocket.sight.cone` a SIDE look at an EDGE man outside the
 * quarterback's vision cone carries one more named modifier, "cone (look)", worth minus a penalty by
 * pocketFeel, after the closeness term (`sim/cone.ts` holds the rule, and where his eyes are at each
 * look). No new die and no label change; absent the leaf, every look is as before.
 * NEVER is no band: a man no look registered before contact (`QB_HIT.seen` false, 2.2).
 *
 * When the looks come (AM-4 `rule.looks`): a snap look at t0.0 for every threat on the list at the
 * snap; a beat look on the tick s of the line battle that creates a later threat (a record that
 * replaces his live one is not a creation, and a registered man draws none), its CHECK emitted after
 * the line battle in the order of the remaining time and then the rusher's id; a top-of-tick look on
 * every later tick for each live man not yet registered whose arrival is still ahead, nearest first.
 * At most one look a rusher a tick, none on or after the tick he arrives, none for a man still in his
 * block (no threat), none while he scrambles (the tick's threat list is empty then). A bull rusher
 * (PUSH, under shape S with the push window) is registered EARLY at the window's first report with no
 * look and no die; a PUSH man whose window reports no tick is looked for at his creation like anyone.
 * A man who comes round behind him (a step-up under an ARC man) is unregistered: one `:return` look
 * at the move's tick with the BEHIND term on his new remaining time, unless he had a look on that tick
 * already, then a `:sense` look each later tick, BEHIND. Contact registers no one.
 *
 * X3 (AM-4 `rule.x3`): a look's margin reads his awareness, the trait, the threat's from-class and his
 * remaining time, and nothing else. The look is handed the tick's whole context, the defense's call
 * and its disguise among it, and reads none of it (`test/pocketSight.test.ts` permutes them).
 *
 * 2.2, REGISTRATION'S READERS (AM-20 `latePenalty`, `never`, `readPenalty`, `seen`; ADR:486-499,
 * :651-652, :793). Under the book a reader of the tick's threats reads the men he has registered
 * (`SightBook.sees`: registered by a look, by the one roll (a LATE roll's man from his half second; a
 * bull rusher on shape S EARLY at his creation with no roll) or by his push window, and not since come round
 * behind unregistered), by the truth of their times: must act's first minimum (`mustActThreat`, both
 * call sites), so a LATE man sets must act on the tick he is registered and a man never registered sets
 * it only by his arrival; the pick's urgency, its climb lane and `noClimbLaneBonus` (`rankResponses`);
 * the escape roll's side term (10 a registered live threat on the side, 15 a man he has not
 * registered there, live or blocked, so no man is in both); and the catcher's order (`sim/outs.ts`).
 * Before the reads (plan §2's tick order, step 3), `sightReadsOf` gives must act's registered part,
 * the LATE read penalty (one read fewer on must act's own tick when the threat that sets it is LATE;
 * the throw bars are never touched), the status the read penalty reads (the published one, or arm
 * J8's over registered threats) and arm J9's literal reading (no desperation throw on the tick a man
 * he has not registered arrives). A live man's contact is seen when he is registered at it, so a man
 * never registered tilts BEHIND_NEVER and his `QB_HIT.seen` is false; a catcher still in his block
 * gets no look and keeps step 6's leaf (`pocket.outs.caughtSeen`). Without a registration that rolls
 * (LOOKS or ONE_ROLL; so on the part-alone arms, the all-off tree and every bundle before step 7) every
 * threat counts as registered and none of this runs. No die is drawn here.
 *
 * 2.3, THE ALARM, ITS LIST AND D36 (AM-4's alarm; AM-20 `approachTables`; ADR:814-827, :3006-3020).
 * A man registered EARLY sets off one alarm a play, at the first decision after the look that
 * registers him (`alarmMomentOf`): the snap look's on his first tick (`clock.firstTick`; the owner's
 * "Yes, at the snap"), a beat look's on the tick he enters the list (s + 0.5), a top-of-tick look's on
 * that tick, and a bull rusher's on the first status tick after his push window's first report (w +
 * 0.5, so t_b - 0.5 when t_b is 1.5 s or later, else t_b; at t_b 0.5 the window reports nothing, so a
 * beat look's moment, 1.0, applies), whether or not his threat is built yet. None
 * for a man registered LATE, none for a registration after he came round behind (a pending alarm is
 * dropped there), and under `men: WON_REP` (arm J2RW) none for a man whose registering threat no won
 * rep created. An alarm due while his man is off the tick's list (his threat retired or reset) waits
 * for his next threat and falls on the tick after the line battle creates it (critique 2 item 15). At
 * the picks (plan §2's tick order, step 6, after the throw checks), on a forced tick every alarm due
 * folds into must act's one pick (D36: counted fired, no `:alarm` CHECK); otherwise the alarms due
 * are picked one at a time in D36's order (`d36Order`), each on `movement/t<tick>/<rusherId>:alarm`
 * over his approach's table at urgency 0 (`rankApproachTable`), each seeing the moves before it
 * (`afterMoves`). Under FIRST_LOOK (arm J2), and with no registration, the book registers each man by
 * his first look's moment, with no die and no CHECK, EARLY with more than half a second left; 2.2's
 * readers read the book only under a registration that rolls (LOOKS or ONE_ROLL; `sim/passPlay.ts`'s
 * `readBook`).
 *
 * 2.4, SIDESTEP, "MAKE HIM MISS" (AM-20 `sidestep`; P15; ADR:834 as changed at ADR:3038). Once a play,
 * against a man he has registered with the grade EARLY whose approach is FREE, ARC or THROUGH and who
 * is within 1.0 s (AM-20 `sidestep`, filing.md:871; for a pick before contact the build reads it as
 * 0 < r10 <= 10, not yet there, readings item 9; at contact, 2.7, plan.md:201, no window test)
 * (`sidestepOpen`), never on a tick that already ran a contest. It
 * is offered where the alarm's table names it (ARC's row only with the climb lane shut,
 * `rankApproachTable`), at the alarm against the alarm's own man and at must act against the man who
 * set it; where no table applies (arm J3's must act) at its own appeal, beside today's four
 * (`rankWithSidestep`). The dodge itself is `resolve/contact.ts`'s `dodgeContest`, drawn and played
 * by `sim/passPlay.ts`; a won dodge delays him by `dodgeDelaySeconds` and he comes round behind
 * (`SightBook.cameRoundBehind`). With SIDESTEP alone (no registration, no alarm) the book registers
 * each man by his first look's moment, as under FIRST_LOOK, so a man created more than half a second
 * out is EARLY (plan §2, "How a part alone reads sight").
 *
 * 2.5, SLIDE_POCKET AND SLIDE-SOONER (AM-20 `slide`; P14, P11; ADR:832, :845, :773). Once a play in
 * all, he slides the pocket: off a bull rush (the PUSH man DELAYED 1.0 s; before his beat, when his
 * threat is created), off a man straight through (the THROUGH man DELAYED 0.5 s), or on a clean
 * expiry with no threat, the clean pick's MOVE when the climb lane is shut (`rankCleanSlide`). Each
 * DELAYED keeps the threat's own `rollRef` (`slideDelaySeconds` sizes it). It is offered where the
 * alarm's table names it (PUSH's and THROUGH's rows), against the alarm's own man or the man who set
 * must act, and where no table applies (arm J4's must act) at its own appeal, base 55 with STEP_UP's
 * slope, beside today's list when the man who set must act is PUSH or THROUGH and the climb lane is
 * shut (`rankWithSlide`). Its side is D15's (`breakSide`), read as at an alarm, away from the man it is
 * off first; it is never toward a registered live threat on that side (`slideOpen`: not offered when
 * D15 could send it there). Slide-sooner: each live man on that side he has not registered arrives
 * one tick sooner, never before the next tick (`slideSooner`), so it arises only under a registration
 * that rolls (LOOKS or ONE_ROLL). A
 * slide reaches no blocked man. D15's tie, the `tieBreak` leaf (arms J0 and JF): where D15's rules
 * tie, toward the card's slide side, else toward his first read's route side (`routeSideOf`), else
 * the parity of the pick's face; without the leaf (`pocket-1.s6`, every part-alone arm) parity, as
 * built. No die of its own: the pick's die decides, and the side is a rule.
 *
 * 2.6, THE STEP-UP SIZED BY THE DROP (AM-20 `stepUp`; ADR:833, :843; D22). Under `stepUpSizing` a
 * step-up's delay is the card's drop over 7 yards a second, to the nearest tenth (`stepUpDelaySeconds`:
 * 1.0 s under center, 0.7 s in shotgun), and its walk (`stepUpWalkOf`) reads each live man's approach,
 * not only his alignment: every ARC man and every other EDGE man who is not THROUGH is DELAYED (an ARC
 * man climbed under still comes round behind and has his pressure reset, as today); a THROUGH man he
 * has not registered comes to the next tick (`stepUpNextTick`, re-published TRAVELLING, so it arises
 * only under a registration that rolls, LOOKS or ONE_ROLL); a registered THROUGH man, a THROUGH man he
 * dodged and an INTERIOR man who is
 * neither ARC nor THROUGH are not walked. A delay that would push an arrival past the clock's last tick
 * is cut to end there (`stepUpDelayed`), so the walk retires no one; a threat created on the step-up's
 * own tick is not walked. Each DELAYED keeps the threat's own `rollRef`. No die; without the leaf the
 * climb is today's, every EDGE threat delayed by `edgeThreatDelaySeconds`.
 *
 * 2.7, THE RANKED CONTACT CHOICE (AM-20 `contactChoice`; D14; ADR:651-659; question 9, Real rule).
 * Under `contactChoice` the contact site (plan §2's tick order, step 5, after the throw checks and
 * before the picks; engine finding F6, D-p) takes each arrived man in the grid's order. A man with a
 * choice (registered, not NEVER; on a tree without a registration that rolls every man) gets one `pocket_movement`
 * CHECK on `movement/t<tick>/<rusherId>:contact`, today's ranked pick at the arrival's urgency, 3, over
 * `rankContactChoice`'s list: FIGHT, THROWAWAY where `contactThrowawayOpen` allows it, SIDESTEP where
 * he is eligible (`sidestepOpen` at contact, at `contactSidestepAppeal`). FIGHT is published as HOLD
 * and his contest follows (`:contest`, or `:contest2` after the play's first shed); THROWAWAY with a
 * hand on him is `QB_HIT` ARRIVAL and the ball goes, so the loop ends; SIDESTEP is 2.4's dodge, a win
 * ending his contact, a loss his contest with no second choice. A NEVER man gets no pick, only his
 * contest. After the loop, today's rebuild and the move branch. On the leaf step 6's bar on a
 * throwaway on a contest tick lifts. Without the leaf the contact site is today's one loop.
 *
 * 2.8, THE RATING SIGNS AND THE TRAIT COUNTED ONCE (AM-20 `signs`; ADR:808, :849-855; question 11,
 * Yes). Under `signs` poise is accuracy under pressure and leaves HOLD's appeal: wherever HOLD is
 * ranked (today's list's STAND_IN at must act, and a table's HOLD row at the alarm and at must act)
 * its spec loses its poise term (`holdAppealUnderSigns`), so HOLD moves by -round((poise - 70)/2):
 * +20 at poise 30, +10 at 50, +5 at 60, 0 at 70 and -10 at 90 (INFERRED, critique 2 item 1). The
 * pick's die keeps its poise term, pocketPatience stays in HOLD (question 11's named exception), and the
 * picks that rank no HOLD (the contact choice's FIGHT, the clean pick, the deadline pick) are
 * untouched. No die of its own: the pick's die decides. The trait counted once rides on the
 * registration's die, not on this leaf: its +10 enters every look under LOOKS (2.1) and the one roll
 * under ONE_ROLL (2.9), so under either `sim/passPlay.ts` leaves out its 0.5 s budget term
 * (`traitInSight`, `resolve/qbRead.ts`'s `timeBudgetSeconds`; ruling E); FIRST_LOOK, a sight block with
 * no registration, `legacy` and steps 1 to 6 keep it.
 *
 * 2.9, THE ONE ROLL (arm J10, information; revision 2's sight, ADR:781-800, kept by AM-4 as its
 * information arm, ADR:3121-3136, with D20's moment, ADR:368). Under the registration ONE_ROLL a
 * threat gets one d100 on the sight fork when it is created, on the looks' labels (`:sense`, or
 * `:return` for a man who came round behind him), written as one `pocket_sense` CHECK (P13's kind, in
 * P13r's words, in contracts since 2026-12-16; ruling F). Its margin
 * is
 *
 *   face + round(awareness / 5) + 10 with the pocketAwareness trait + the from term - target,
 *
 * the from term FRONT +20, SIDE 0, BEHIND -30 (`ONE_ROLL_TERMS`, revision 2's, CHOSEN there), with no
 * closeness term. At 0 or more the CHECK is EARLY and registers him at once; from the late floor (-30)
 * to below 0 it is LATE, and he is registered LATE from the first tick his remaining time is within
 * half a second (at the top of that tick, before the reads, or at once when the roll comes that close);
 * below the floor it is MISSED and he stays unregistered, NEVER at contact (2.2; that live clause of
 * `QB_HIT.seen` is P21r's words under the one roll, in contracts since 2026-12-16), unless a later
 * threat of his rolls again. The rolls come at the snap (t0.0, each threat on the list), where the line
 * battle or a late block creates a threat for a man he has not registered (emitted after the line
 * battle, in 2.1's order), and at a move that puts him round behind (`:return`, BEHIND, drawn even when
 * his creation's roll fell on that tick: another label, another die). None at the top of a tick, none
 * for a registered man (memory), none on or after his arrival, none for a man still in his block, and no
 * fork label twice in a play. On shape S a bull rusher (PUSH) is registered EARLY with no roll and no CHECK: at his
 * push window's first report, or at the snap or at his threat's creation if that comes first. On shape L he draws the
 * roll at his creation like anyone.
 * His grade is the band of the registration that stands: a registration after he came round behind
 * sets it anew (revision 2 re-rolls his sight at the return, ADR:798, and its LATE row is one rule,
 * ADR:793), where the looks keep the first registering look's grade (AM-4, ADR:2976). 2.2's readers
 * read the book with the design's own readings (`ONE_ROLL_READERS`: one read fewer for LATE, NO_CHOICE,
 * PHYSICAL), since ONE_ROLL carries no reader leaves. The alarm (2.3) comes at D20's moment: a man registered EARLY at the snap on his
 * first tick, one registered at a creation on the tick his threat enters the list (s + 0.5), a bull
 * rusher on the first status tick after his window's first report, and a man on the free-run clock at
 * the snap (D19's three origins, `onFreeRunClockAtSnap`) seen EARLY there on the first tick his own
 * remaining time is within 1.0 s (`FREE_RUN_ALARM_WITHIN_TENTHS`), never at the snap. The one roll
 * carries the trait's +10, so the trait's budget term leaves under ONE_ROLL as under LOOKS, and the
 * trait counts once (ADR:806-808; ruling E; `sim/passPlay.ts`'s `traitInSight`).
 *
 * 2.12, HIS GUESS (AM-21 `guess`; P22; `sim/feel.ts`). Under the feel block's guess from pocketFeel,
 * played under LOOKS only, the book draws his miss for a man once a play, at the look that registers
 * him (`sight/t<tick>/<rusherId>:feel`, its `pocket_feel` CHECK right after that look's `pocket_sense`
 * CHECK, which it names by `rollRef`), or at a bull rusher's push window's first report (no `rollRef`);
 * a man registered again after he came round behind keeps his first miss. From the draw on, the
 * readers of his guess read it by the integer test in whole tenths (`GuessRule`): must act's registered
 * part and the man who sets it (`mustActSetter`, `sightReadsOf`), the SIDESTEP window (`sidestepOpen`),
 * D36's order (`d36Order`, `alarmsDue`) and D15's SET_OFF and NEAREST (`breakSide`, through its facts).
 * The looks themselves, their bands and every other reader read the truth. With the guess at the truth
 * the book draws no `:feel` and builds no rule, and every reader reads as before.
 */
import type { AttrId, ContactFrom, HorizontalZone, PlayerId, PlayerState, Rng, RollModifier, RushApproach, SnapPicture } from "@ff/contracts";
import { getAttr } from "@ff/contracts";
import { ATTR, TRAIT } from "../attrs.js";
import { POCKET_SENSE_KIND } from "../events.js";
import type { PlayEventLog, PocketSenseBand, PocketSenseEmission, ThreatApproach } from "../events.js";
import { fromOf } from "../resolve/approach.js";
import { pushWindowApplies, pushWindowTicks } from "../resolve/beatClock.js";
import type { BeatBands, ClockGrid, PushWindow } from "../resolve/beatClock.js";
import { pocketStatusFor } from "../resolve/pocket.js";
import { pocketStatusWithFelt } from "./feltStatus.js";
import type { PocketStatusRung } from "../resolve/pocket.js";
import { appealFrom, climbLaneOpen, rankResponses } from "../resolve/pocketMovement.js";
import type { AppealSpec, ClimbLaneRule, ClimbLaneThreat, PocketResponse, ResponseAppeal } from "../resolve/pocketMovement.js";
import { minTimeToArrival, nearestThreat, timeToArrival } from "../resolve/rushThreat.js";
import type { FeltClock } from "../resolve/rushThreat.js";
import type { ArrivalClock, RushThreat } from "../resolve/rushThreat.js";
import { actorAttrModifier, compact, flatModifier, rollD100, tierFor, traitModifier } from "../rolls.js";
import type {
  AlarmOption,
  AlarmTableEntry,
  AlarmTunables,
  ApproachTables,
  ConeTunables,
  ContactChoiceTunables,
  FeelTunables,
  LookCloseness,
  LookFromTerm,
  LooksRegistration,
  OneRollRegistration,
  SidestepTunables,
  SightTunables,
  SignsTunables,
  SlideTunables,
  StepUpSizingTunables,
  Tunables,
} from "../tunables.js";
import type { DefensivePlayCall, RunSide, RushAlignment, RushMove } from "../types.js";
import type { TickStatusInputs } from "./contactTick.js";
import { coneOutcome, conePenalty, sideOfSpot } from "./cone.js";
import type { ConeRead, ConeTally } from "./cone.js";
import { drawFeel, guessOrderKey, guessRuleOf, guessesWithin, mustActSetterByGuess, wholeTenths } from "./feel.js";
import type { GuessDials, GuessRule } from "./feel.js";
import { breakSide } from "./outs.js";
import type { BreakSideFacts } from "./outs.js";
import type { PocketForcing } from "./pocketRules.js";

// --- a part not built yet ---------------------------------------------------------------------

/** A step-7 leaf whose part has not landed yet: the play is refused, never played without it. */
export class Step7PartNotBuiltError extends Error {
  constructor(leaf: string, section: string) {
    super(`@ff/engine: ${leaf} is not built yet (step-7 plan ${section}); a play carrying it is refused, never played as if it were off`);
    this.name = "Step7PartNotBuiltError";
  }
}

/**
 * Refuses, when the play starts, every step-7 leaf whose part has not landed (CHOSEN: a part that is
 * not built must not play as if it were off). Built so far: the registration by looks (2.1), its
 * readers (2.2: the LOOKS registration's `latePenalty`, `never`, `readPenalty` and `seen`, each read
 * in play, arms J8 and J9 among them), the alarm with its list and D36 (2.3: `alarm`, its tables and
 * its `men`, under LOOKS, under FIRST_LOOK, arm J2, or with no registration), SIDESTEP (2.4:
 * `sidestep`, alone as arm J3, or in the alarm's tables), SLIDE_POCKET with D15's tie (2.5: `slide`,
 * alone as arm J4, or in the alarm's tables; `tieBreak`), so J2RW plays, the step-up sized
 * by the drop (2.6: `stepUpSizing`, alone as arm J5), the ranked contact choice (2.7:
 * `contactChoice`, alone as arm J6) and the rating signs (2.8: `signs`, alone as arm J7), so J0
 * plays, and the registration ONE_ROLL (2.9: revision 2's one roll, arm J10). Since 2.9 every part
 * of the sight block is built, so `sight` refuses nothing by itself; it stays an argument so the play's
 * one call reads both blocks, and his guess reads its registration. His guess from pocketFeel (2.12,
 * arm JF1; `sim/feel.ts`) plays under the registration LOOKS. It is refused by name under ONE_ROLL
 * (W12(a)): P22's `pocket_feel` CHECK names the look that registered a man (its `rollRef`), written for
 * the looks, and no petition writes its rollRef for the one roll yet; and under FIRST_LOOK or with no
 * registration, where no look and no `pocket_sense` CHECK registers him. His feel for the tackle box
 * (2.13; `sim/feel.ts`'s `boxFeelAt`), under either tackle-box answer, is not refused here: it is read
 * only at the hemmed-in pick, which `pocketRulesOf` requires beside it. The hemmed-in pick (2.14;
 * `sim/hemmed.ts`) plays, under either feel for the box, with the drill at a hemmed-in try, and so
 * does the grounding answer (2.15, `sim/grounding.ts`) under either answer: CALL calls a wrong
 * throwaway at that pick, and COUNT writes nothing. Nothing else in the feel block is refused here.
 *
 * The lift (ADR-089 step 7): every granted petition (P13, P14, P15, P21, P22, P23, P24) is in, so
 * this function refuses nothing for a granted part; what `step7Gate` (`sim/pocketRules.ts`) refuses
 * for a withheld petition it refuses first. The two refusals left are not a granted part's: his
 * guess under ONE_ROLL (P22's `pocket_feel` words are written for the looks; P13r does not extend them,
 * and the guess with the one roll waits for a later petition), and his guess with no look to register a man, a design refusal no petition lifts.
 */
export function assertStep7Built(sight: SightTunables | undefined, feel: FeelTunables | undefined): void {
  if (sight === undefined && feel === undefined) return;
  if (feel !== undefined) {
    if (feel.guess !== "TRUTH") {
      const registration = sight?.registration?.kind;
      if (registration === "ONE_ROLL") {
        throw new Step7PartNotBuiltError(
          "his guess under the registration ONE_ROLL (pocket.feel.guess POCKET_FEEL with pocket.sight.registration ONE_ROLL; P22's pocket_feel CHECK names the look that registered a man, and no petition writes its rollRef for the one roll yet)",
          "§2.12",
        );
      }
      if (registration !== "LOOKS") {
        const without = registration === undefined ? "no pocket.sight.registration" : `pocket.sight.registration ${registration}`;
        throw new Step7PartNotBuiltError(
          `his guess without the looks (pocket.feel.guess POCKET_FEEL with ${without}; his miss is drawn at the look that registers a man, a pocket_sense CHECK)`,
          "§2.12",
        );
      }
    }
  }
}

// --- one look, as pure arithmetic --------------------------------------------------------------

/** Where a look sees him come from: §4.0's from-class, or BEHIND for a man who came round behind him. */
export type LookFrom = "FRONT" | "SIDE" | "BEHIND";
/** The labels a look is drawn on; `felt` is a look at a man still in his block (ADR-089 distance build, P28b). */
export type LookLabel = "sense" | "return" | "felt";

/** EARLY is "more than 0.5 s left" (AM-4): r10 above 5. A whole number of tenths, CHOSEN with the rule. */
export const LATE_WITHIN_TENTHS = 5;
/** The snap look's tick, t0.0 (AM-4 `rule.looks.snap`). */
export const SNAP_LOOK_TICK = 0;

/**
 * His remaining time in whole tenths of a second (AM-4: "the arithmetic is in whole tenths"). Every
 * tick and every etaTick is already held to tenths, so the rounding only clears floating error.
 */
export function remainingTenths(etaTick: number, tick: number): number {
  return Math.round((etaTick - tick) * 10);
}

/** The closeness term: `perStep x (steps - g)`, g his remaining tenths rounded up to the grid. A whole number for whole r10 (A20). */
export function closenessTerm(closeness: LookCloseness, r10: number): number {
  const g = Math.ceil(r10 / closeness.gridTenths) * closeness.gridTenths;
  return closeness.perStep * (closeness.steps - g);
}

/** One point of the look's input grid: his awareness rating, the trait, the from-class, his remaining tenths and the face. */
export interface LookPoint {
  readonly awareness: number;
  readonly trait: boolean;
  readonly from: LookFrom;
  readonly r10: number;
  readonly face: number;
}

/** The look's margin at a point (X3: these four inputs and the face, and the overlay's dials). */
export function lookMarginAt(registration: LooksRegistration, p: LookPoint): number {
  return (
    p.face +
    Math.round(p.awareness / 5) +
    (p.trait ? registration.traitBonus : 0) +
    registration.fromTerm[p.from] +
    closenessTerm(registration.closeness, p.r10) -
    registration.target
  );
}

/** A look's band from its margin and his remaining tenths: it registers him at 0 or more, EARLY above half a second. */
export function lookBand(margin: number, r10: number): PocketSenseBand {
  if (margin < 0) return "MISSED";
  return r10 > LATE_WITHIN_TENTHS ? "EARLY" : "LATE";
}

// --- one look, drawn ---------------------------------------------------------------------------

/** What a look is handed: the tick's whole context. Only the quarterback's awareness and trait, `from`, `tick` and `etaTick` are read. */
export interface LookContext {
  readonly tunables: Tunables;
  readonly registration: LooksRegistration;
  readonly qb: PlayerState;
  readonly rusher: PlayerId;
  readonly from: LookFrom;
  readonly tick: number;
  readonly etaTick: number;
  readonly label: LookLabel;
  /** The play's sight fork (`playRng.fork("sight")`). */
  readonly sightRng: Rng;
  /** The defense's call as played, with its disguise: in the context, never read (X3, A46). */
  readonly defense: DefensivePlayCall;
  /**
   * ADR-089 distance build, piece C: the vision cone's penalty on this look, a whole number; absent
   * (or 0) when the cone is off or the man is inside it, so the stream keeps today's modifier list.
   */
  readonly conePenalty?: number;
}

/** A drawn look: its CHECK, his remaining tenths and whether it registered him. */
export interface Look {
  readonly check: PocketSenseEmission;
  readonly r10: number;
  readonly registers: boolean;
}

/** The fork a look draws on: `sight/t<tick>/<rusherId>:<label>`. */
export function lookRng(sightRng: Rng, tick: number, rusher: PlayerId, label: LookLabel): Rng {
  return sightRng.fork(`t${tick.toFixed(1)}`).fork(`${String(rusher)}:${label}`);
}

/**
 * One look: one d100 with his awareness, the trait, the from term and the closeness term on the roll
 * as named modifiers (so the stream holds every term of the chance), against the overlay's target.
 */
export function drawLook(ctx: LookContext): Look {
  const { registration, qb } = ctx;
  const r10 = remainingTenths(ctx.etaTick, ctx.tick);
  const modifiers: RollModifier[] = compact([
    actorAttrModifier(qb, "awareness (look)", ATTR.awareness),
    traitModifier("Trait: pocketAwareness (look)", qb.attributes.traits, TRAIT.pocketAwareness, registration.traitBonus),
    flatModifier(`from ${ctx.from} (look)`, registration.fromTerm[ctx.from]),
    flatModifier("closeness (look)", closenessTerm(registration.closeness, r10)),
  ]);
  // Piece C: the cone's penalty is the last modifier, named, and only when it is above 0.
  const cone = ctx.conePenalty !== undefined && ctx.conePenalty > 0 ? ctx.conePenalty : undefined;
  if (cone !== undefined) modifiers.push(flatModifier("cone (look)", -cone));
  const roll = rollD100(lookRng(ctx.sightRng, ctx.tick, ctx.rusher, ctx.label), modifiers);
  const margin = roll.total - registration.target;
  const band = lookBand(margin, r10);
  return {
    check: {
      checkKind: POCKET_SENSE_KIND,
      actors: [qb.bio.id, ctx.rusher],
      roll,
      target: registration.target,
      tier: tierFor(ctx.tunables, margin),
      band,
      margin,
      testsAttrs: cone === undefined ? [ATTR.awareness] : [ATTR.awareness, ATTR.pocketFeel],
    },
    r10,
    registers: band !== "MISSED",
  };
}

/** The look's grid point as the play holds it (for the tests' restatement of the margin). */
export function lookPointOf(ctx: LookContext, face: number): LookPoint {
  return {
    awareness: getAttr(ctx.qb.attributes.values, ATTR.awareness),
    trait: ctx.qb.attributes.traits.has(TRAIT.pocketAwareness as unknown as string),
    from: ctx.from,
    r10: remainingTenths(ctx.etaTick, ctx.tick),
    face,
  };
}

// --- 2.9, the one roll (arm J10) ------------------------------------------------------------------

/**
 * 2.9: revision 2's terms for the one roll (ADR:784-785, "terms CHOSEN"): the pocketAwareness trait's
 * +10 (its specified bonus, `tunables.ts:185`) and the from term, FRONT +20, SIDE 0, BEHIND -30. The
 * overlay's ONE_ROLL carries only its target and its late floor, so the terms are kept here; they are
 * the looks' own values (`LooksRegistration`, whose type holds them).
 */
export const ONE_ROLL_TERMS: { readonly traitBonus: 10; readonly fromTerm: LookFromTerm } = Object.freeze({
  traitBonus: 10 as const,
  fromTerm: Object.freeze({ FRONT: 20 as const, SIDE: 0 as const, BEHIND: -30 as const }),
});

/** 2.9: one point of the one roll's input grid: his awareness rating, the trait, the from-class and the face. His remaining time is not an input. */
export type OneRollPoint = Omit<LookPoint, "r10">;

/** 2.9: the one roll's margin at a point (X3: these three inputs and the face, revision 2's terms and the overlay's target). */
export function oneRollMarginAt(registration: OneRollRegistration, p: OneRollPoint): number {
  return p.face + Math.round(p.awareness / 5) + (p.trait ? ONE_ROLL_TERMS.traitBonus : 0) + ONE_ROLL_TERMS.fromTerm[p.from] - registration.target;
}

/**
 * 2.9: the one roll's band from its margin (revision 2's table, ADR:790-794): EARLY at 0 or more; LATE
 * from the late floor (-30) to below 0, a man registered from the first tick he is within half a
 * second (`SightBook`); MISSED below the floor, NEVER for this threat. His remaining time does not enter.
 */
export function oneRollBand(registration: OneRollRegistration, margin: number): PocketSenseBand {
  if (margin >= 0) return "EARLY";
  return margin >= registration.lateFloor ? "LATE" : "MISSED";
}

/** 2.9: what the one roll is handed: a look's whole context, under ONE_ROLL. Only the quarterback's awareness and trait and `from` enter its margin. */
export interface OneRollContext extends Omit<LookContext, "registration"> {
  readonly registration: OneRollRegistration;
}

/** 2.9: a drawn one roll: its CHECK, and his remaining tenths when it was drawn (a LATE roll within half a second registers him at once). */
export interface OneRoll {
  readonly check: PocketSenseEmission;
  readonly r10: number;
}

/**
 * 2.9: THE ONE ROLL: one d100 with his awareness, the trait and the from term on the roll as named
 * modifiers (no closeness term), against J10's target, on the looks' fork labels (`lookRng`).
 */
export function drawOneRoll(ctx: OneRollContext): OneRoll {
  const { registration, qb } = ctx;
  const modifiers: RollModifier[] = compact([
    actorAttrModifier(qb, "awareness (one roll)", ATTR.awareness),
    traitModifier("Trait: pocketAwareness (one roll)", qb.attributes.traits, TRAIT.pocketAwareness, ONE_ROLL_TERMS.traitBonus),
    flatModifier(`from ${ctx.from} (one roll)`, ONE_ROLL_TERMS.fromTerm[ctx.from]),
  ]);
  const roll = rollD100(lookRng(ctx.sightRng, ctx.tick, ctx.rusher, ctx.label), modifiers);
  const margin = roll.total - registration.target;
  return {
    check: {
      checkKind: POCKET_SENSE_KIND,
      actors: [qb.bio.id, ctx.rusher],
      roll,
      target: registration.target,
      tier: tierFor(ctx.tunables, margin),
      band: oneRollBand(registration, margin),
      margin,
      testsAttrs: [ATTR.awareness],
    },
    r10: remainingTenths(ctx.etaTick, ctx.tick),
  };
}

/**
 * 2.9 (D20, ADR:368): a man on the free-run clock seen EARLY at the snap has his alarm on the first tick
 * his own remaining time is within 1.0 s (the Follows warning, and the window "make him miss" is offered
 * in), in whole tenths; never at the snap.
 */
export const FREE_RUN_ALARM_WITHIN_TENTHS = 10;

// --- the bull rusher's registration ------------------------------------------------------------

/**
 * The tick a PUSH man is registered on with no die (AM-4 `noLook.PUSH`): the push window's first
 * report, the earlier of its ticks that falls in the play. `undefined` when the window does not apply
 * to his rep, his block holds the whole play, or the window reports no tick (a tick before the
 * play's first is dropped, `resolve/beatClock.ts`), so he is looked for at his creation.
 */
export function pushRegistrationTick(
  window: PushWindow | undefined,
  beatTick: number | undefined,
  rep: { readonly margin: number; readonly move: RushMove },
  bands: BeatBands,
  clock: ClockGrid,
): number | undefined {
  if (window === undefined || beatTick === undefined || !pushWindowApplies(window, rep)) return undefined;
  const ticks = pushWindowTicks(beatTick, rep.margin, window, bands, clock);
  if (ticks.length === 0) return undefined;
  return ticks.reduce((first, w) => Math.min(first, w.tick), Number.POSITIVE_INFINITY);
}

// --- 2.2, registration's readers ---------------------------------------------------------------

/**
 * A registered man's grade: the first registering look's band (or EARLY for a bull rusher's window),
 * kept after a return; under ONE_ROLL the band of his registration after a return, set anew (late-1).
 */
export type SightGrade = "EARLY" | "LATE";

/** What a reader asks of his sight (the book answers it; a test may hand in its own). */
export interface SightView {
  /** Whether he has registered this man now: by a look, by the one roll (a LATE roll's man from his half second) or by his push window, and not since come round behind unregistered. */
  sees(rusher: PlayerId): boolean;
  /** The grade he registered this man with (`SightGrade`: the first registering look's, under ONE_ROLL set anew after a return), `undefined` before any. */
  gradeOf(rusher: PlayerId): SightGrade | undefined;
}

/** 2.2 and 2.9: the readings the readers take from the registration: the LOOKS registration's own leaves, or revision 2's under ONE_ROLL. */
export type SightReadings = Pick<LooksRegistration, "latePenalty" | "never" | "readPenalty">;

/**
 * 2.9: the readers' readings under ONE_ROLL, the design's own readings, taken because ONE_ROLL carries
 * no reader leaves (plan.md:93 and :117): a LATE man who sets must act costs one read on its tick
 * (ADR:793; the pocket's own read penalty, the throw bars untouched); a NEVER man makes him act only by
 * his arrival and a throw on that tick stands (NO_CHOICE, ADR:652; LITERAL is arm J9's reading of the
 * looks); the read penalty reads the published status (PHYSICAL, ADR:490 and :499; REGISTERED_ONLY is
 * arm J8's reading of the looks).
 */
export const ONE_ROLL_READERS: SightReadings = Object.freeze<SightReadings>({
  latePenalty: Object.freeze({ readCapacityDelta: -1 as const }),
  never: "NO_CHOICE",
  readPenalty: "PHYSICAL",
});

/** What `sightReadsOf` reads on one tick in the pocket. */
export interface SightReadsArgs<T extends ArrivalClock> {
  readonly tunables: Tunables;
  /** ADR-089 distance build: the tunables carrying the felt PRESSURE horizon (`feltStatusTunables`); the felt men's floor reads them, every threat's `tunables`. */
  readonly feltTunables?: Tunables;
  /** The registration's readings: the LOOKS registration itself, or `ONE_ROLL_READERS` under ONE_ROLL. */
  readonly registration: SightReadings;
  /** `pocket.forcing`: the LATE read penalty needs a threat that sets must act, which only `PER_RUSHER` has. */
  readonly forcing: PocketForcing;
  readonly tick: number;
  /** The tick's threat list, as `POCKET_STATUS` read it (the list must act reads after the reads). */
  readonly threats: readonly T[];
  readonly sight: SightView;
  /** Must act's threat part stood when the last tick ended, so this tick is not must act's own tick (a count already standing does not make it stand). */
  readonly mustActStood: boolean;
  /** The status the tick published. */
  readonly published: PocketStatusRung;
  /** The counter and band-floor inputs that status was set from (`TickStatusInputs`). */
  readonly statusInputs: TickStatusInputs;
  /** 2.12: his guess (`SightBook.guess`), under the feel block's guess from pocketFeel only: the man who sets must act is read by it. */
  readonly guess?: GuessRule;
  /** ADR-089 distance build (P28b): the men in their blocks he has felt, by their felt time; left out, none (every other rule set). */
  readonly felt?: readonly FeltClock[];
}

export type { FeltClock };

/** What the readers read on one tick under the book, all of it known before the reads. */
export interface SightReads<T extends ArrivalClock> {
  /** The tick's threats he has registered, in list order. */
  readonly registered: readonly T[];
  /** ADR-089 distance build (P28b): the felt men of the tick (`SightReadsArgs.felt`), echoed; empty without the leaf. */
  readonly felt: readonly FeltClock[];
  /**
   * Must act's first minimum (`mustActThreat`): the nearest registered threat's time to arrival, `undefined` when he
   * has registered none. 2.12: under his guess neither must-act site reads it; the tick reads `registered` by his
   * guess and the rebuild after a shed reads its own registered list (`sim/contactTick.ts`'s `rebuiltTick`), each
   * through `sim/feel.ts`'s `mustActByGuess`, in whole tenths by the integer test; every threat's minimum unchanged.
   */
  readonly minTtaRegistered: number | undefined;
  /**
   * The threat that sets must act by the half second: the nearest registered threat within
   * `arrival.collapsingWithinSeconds` (one already arrived among them), ties in the grid's order
   * (`nearestThreat`); `undefined` when none is, so must act stands, if at all, by an arrival he did
   * not register or by the count. 2.12: under his guess, the nearest by his guess among the men he
   * guesses within it (`mustActSetter`).
   */
  readonly setter: T | undefined;
  /** The read capacity's change from the LATE read penalty on this tick: 0, or `latePenalty.readCapacityDelta`. */
  readonly lateDelta: number;
  /** The status the read penalty reads: the published one (PHYSICAL), or the one over registered threats (REGISTERED_ONLY, arm J8). */
  readonly readStatus: PocketStatusRung;
  /** Arm J9 (`never` LITERAL): a man he has not registered arrives on this tick, so no desperation throw is taken on it. */
  readonly noDesperationThrow: boolean;
}

/**
 * 2.2: WHAT THE READERS READ ON ONE TICK IN THE POCKET, before the reads (plan §2's tick order, step
 * 3), so a LATE man registered by a look at the top of tick t costs one read on tick t's reads. No die.
 *
 *  - Must act's registered part: the threats he has registered, their nearest time to arrival (the
 *    first minimum `mustActThreat` takes) and the threat that sets must act by the half second. It is
 *    read on the list must act reads after the reads, and the reads change neither that list nor his
 *    registration, so the tick's must act takes its first minimum from here (the rebuild after a
 *    shed takes its own, `sim/contactTick.ts`). 2.12: under his guess the tick's must act reads the
 *    threats he has registered by his guess instead (`sim/feel.ts`'s `mustActByGuess`, in whole tenths
 *    by the integer test), and so does the rebuild on its own list; neither reads the first minimum,
 *    and the second, every threat's, is unchanged.
 *  - The LATE read penalty (ADR:793; AM-20 `latePenalty`), CHOSEN as read here: on must act's own
 *    tick (the first tick its threat part stands, the move branch's gate, ADR:489: its threat part
 *    did not stand when the last tick ended, under `PER_RUSHER`; a count already standing does not
 *    stop the penalty), when the threat that sets it is LATE, his read capacity is
 *    `latePenalty.readCapacityDelta` lower (one read), through the pocket's own read-penalty
 *    mechanism. None when an EARLY man sets it, when only an arrival he did not register, or only the
 *    count, sets it, on the later ticks its threat part stands, or when the threat that sets it after
 *    a shed is one only the rebuild sees (`sim/contactTick.ts`): that tick's reads are already spent,
 *    and on the next tick its threat part stood when the last tick ended, so it never carries one.
 *  - The status the read penalty reads (AM-20 `readPenalty`): the published status under PHYSICAL;
 *    under REGISTERED_ONLY (arm J8, information only) a second status with the tick's own counter and
 *    band floor and the arrival floor over registered threats, while `POCKET_STATUS` stays physical.
 *  - AM-20 `never`: under NO_CHOICE a man he never registered still sets must act by his arrival and
 *    a throw on that tick stands; under LITERAL (arm J9, information only) no desperation throw is
 *    taken on a tick on which a man he has not registered arrives.
 */
export function sightReadsOf<T extends ArrivalClock>(args: SightReadsArgs<T>): SightReads<T> {
  const { tunables, registration, tick, sight } = args;
  const registered = args.threats.filter((t) => sight.sees(t.rusher));
  const felt = args.felt ?? [];
  // P28b: a felt man is read with the registered ones (first minimum, the setter, the late read penalty); a
  // threat's `setter` stays a threat (a felt nearest sets must act but is no threat a table, a sidestep or a slide reads).
  const minTtaRegistered = minTimeToArrival([...registered, ...felt], tick);
  const over = mustActSetterOver(tunables, registered, felt, tick, args.guess);
  const setter = over.threat;
  const mustActsTick = args.forcing === "PER_RUSHER" && !args.mustActStood;
  const lateDelta =
    mustActsTick && over.nearest !== undefined && sight.gradeOf(over.nearest.rusher) === "LATE" ? registration.latePenalty.readCapacityDelta : 0;
  const readStatus =
    registration.readPenalty === "REGISTERED_ONLY"
      ? felt.length === 0 || args.feltTunables === undefined
        ? pocketStatusFor(tunables, args.statusInputs.highest, args.statusInputs.previousBands, minTimeToArrival([...registered, ...felt], tick))
        : pocketStatusWithFelt(tunables, args.feltTunables, args.statusInputs.highest, args.statusInputs.previousBands, minTimeToArrival(registered, tick), minTimeToArrival(felt, tick))
      : args.published;
  const noDesperationThrow = registration.never === "LITERAL" && args.threats.some((t) => t.etaTick <= tick && !sight.sees(t.rusher));
  return { registered, felt, minTtaRegistered, setter, lateDelta, readStatus, noDesperationThrow };
}

/**
 * 2.2 and 2.3: the threat that sets must act by the half second among `registered`: the nearest within
 * `arrival.collapsingWithinSeconds` (one already arrived among them), ties in the grid's order
 * (`nearestThreat`: EDGE, then the rusher's id); `undefined` when none is. The LATE read penalty reads
 * his grade (`sightReadsOf`); under the alarm must act's pick reads his approach's table. 2.12: under
 * his guess (`guess`, the feel block's guess from pocketFeel only), the nearest by his guess among the
 * men he guesses within the half second, by the integer test in whole tenths, an equal guess going to
 * EDGE, then the rusher's id (`mustActSetterByGuess`).
 */
export function mustActSetter<T extends ArrivalClock>(tunables: Tunables, registered: readonly T[], tick: number, guess?: GuessRule): T | undefined {
  if (guess !== undefined) return mustActSetterByGuess(guess, registered, tick, tunables.arrival.simultaneousArrivalPriority);
  return nearestThreat(
    registered.filter((t) => timeToArrival(t, tick) <= tunables.arrival.collapsingWithinSeconds),
    tunables.arrival.simultaneousArrivalPriority,
  );
}

/**
 * ADR-089 distance build (P28b): who sets must act among the registered threats and the felt men of his blocks
 * together, by the same rule (`mustActSetter`: the nearest within the half second, ties EDGE then the rusher's id;
 * under his guess a felt man is read by the truth). `nearest` is the man; `threat` is him when he is a threat,
 * `undefined` when a felt man sets it (no approach, so no table, no sidestep, no slide off him).
 */
function mustActSetterOver<T extends ArrivalClock>(
  tunables: Tunables,
  registered: readonly T[],
  felt: readonly FeltClock[],
  tick: number,
  guess?: GuessRule,
): { readonly nearest: T | FeltClock | undefined; readonly threat: T | undefined } {
  if (felt.length === 0) {
    const only = mustActSetter(tunables, registered, tick, guess);
    return { nearest: only, threat: only };
  }
  const nearest = mustActSetter<T | FeltClock>(tunables, [...registered, ...felt], tick, guess);
  const threat = nearest === undefined || "engaged" in nearest ? undefined : (nearest as T);
  return { nearest, threat };
}

// --- 2.3, the alarm ---------------------------------------------------------------------------------

/** 2.3: the seam that registered a man, which sets his alarm's moment (AM-4's alarm). */
export type RegisteredBy = "SNAP" | "BEAT" | "TICK" | "PUSH" | "RETURN" | "FELT";

/** 2.3: the clock an alarm's moment reads (`tunables.clock`). */
export interface AlarmClock {
  readonly firstTick: number;
  readonly tickStepSeconds: number;
}

/**
 * 2.3: the tick on which a man registered EARLY on `tick` by `by` has his alarm, the first decision
 * after the look that registers him (AM-4; ADR:3006-3013): the snap look's on his first tick; a beat
 * look's on the tick he enters the list, one step later; a top-of-tick look's on that tick; a bull
 * rusher's on the first status tick after his push window's first report, one step later. A look
 * after he came round behind sets off none (`undefined`).
 */
export function alarmMomentOf(by: RegisteredBy, tick: number, clock: AlarmClock): number | undefined {
  switch (by) {
    case "SNAP":
      return clock.firstTick;
    case "BEAT":
    case "PUSH":
      return Number((tick + clock.tickStepSeconds).toFixed(1));
    case "TICK":
      return tick;
    case "RETURN":
    case "FELT":
      // A look at a man still in his block (ADR-089 distance build, P28b) sets no alarm: he is no threat yet.
      return undefined;
  }
}

/**
 * 2.3: what became of a man's alarm: PENDING until its pick; FIRED by its own pick; FOLDED into must
 * act's pick on the tick it fell on (D36: counted fired, no `:alarm` CHECK); DROPPED when he came round
 * behind before it, or a pick left the pocket or ended the play first (M4 counts these).
 */
export type AlarmState = "PENDING" | "FIRED" | "FOLDED" | "DROPPED";

/** 2.3: one alarm due at a pick. */
export interface AlarmDue {
  readonly rusher: PlayerId;
  /** His record on the pick's list; `undefined` for a bull rusher whose threat is not on it yet. */
  readonly threat: RushThreat | undefined;
  /** The table his pick reads: his threat's approach, PUSH for a bull rusher with none on the list. */
  readonly approach: ThreatApproach;
  /** His threat's alignment, or his matchup's when he has none on the list (D36's tie). */
  readonly alignment: RushAlignment;
}

/**
 * D36's order for alarms that share a tick (ADR-089 §15.3): the nearest `etaTick` first (a bull
 * rusher with no threat on the list after every man with one), then `priority`'s alignment
 * (`arrival.simultaneousArrivalPriority`, EDGE), then the rusher's id, as `nearestThreat` orders a tie.
 * 2.12: under his guess (`guess`, with the pick's tick), the nearest by his guess first (`guessOrderKey`:
 * g10 under TO_THE_TENTH, the product under AT_MOST_HALF), then the same ties.
 */
export function d36Order(priority: RushAlignment, guess?: { readonly rule: GuessRule; readonly tick: number }): (a: AlarmDue, b: AlarmDue) => number {
  const nearness = (d: AlarmDue): number =>
    d.threat === undefined ? Number.POSITIVE_INFINITY : guess === undefined ? d.threat.etaTick : guessOrderKey(guess.rule, d.threat, guess.tick);
  return (a, b) => {
    const ea = nearness(a);
    const eb = nearness(b);
    if (ea !== eb) return ea < eb ? -1 : 1;
    if (a.alignment !== b.alignment) return a.alignment === priority ? -1 : b.alignment === priority ? 1 : 0;
    return String(a.rusher).localeCompare(String(b.rusher));
  };
}

/** 2.4 and 2.5: a response a step-7 pick can take: today's four, SIDESTEP (P15) and SLIDE_POCKET (P14). */
export type SightResponse = PocketResponse | "SIDESTEP" | "SLIDE_POCKET" | "GIVE_GROUND";

/** 2.4: one response of a step-7 pick, scored; ordered best first, his preference list. */
export interface SightResponseAppeal {
  readonly response: SightResponse;
  readonly appeal: number;
}

/** 2.3 to 2.5: the response each option of a table plays as (HOLD is today's stand-in, ESCAPE today's escape). */
const TABLE_RESPONSE: Readonly<Record<AlarmOption, SightResponse>> = {
  HOLD: "STAND_IN",
  STEP_UP: "STEP_UP",
  SLIDE_POCKET: "SLIDE_POCKET",
  ESCAPE: "ESCAPE",
  SIDESTEP: "SIDESTEP",
};

/** What `rankApproachTable` ranks over. */
export interface ApproachTableArgs {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  /** The approach's table (`pocket.sight.alarm.tables`), in its written order. */
  readonly table: readonly AlarmTableEntry[];
  /** The urgency each appeal is computed at: 0 at the alarm, must act's at must act. */
  readonly urgency: number;
  /** The threats he has registered, as the climb lane reads them. */
  readonly threats: readonly ClimbLaneThreat[];
  readonly climbLane: ClimbLaneRule;
  readonly stepUpsUsed: number;
  /** Where the throwaway rule allows one: THROWAWAY comes last in the list at today's spec. */
  readonly throwawayAvailable: boolean;
  /** False when the play's one escape is spent (`pocket.outs.escapeCap`); left out, ESCAPE is offered. */
  readonly escapeAvailable?: boolean;
  /**
   * 2.4: the approach of the man a SIDESTEP would be against, the alarm's own man or the man who set
   * must act, when he is eligible (`sidestepOpen`); it is the table's own approach. Left out, a
   * SIDESTEP row is not offered.
   */
  readonly sidestepAgainst?: ThreatApproach;
  /**
   * 2.5: true when a SLIDE_POCKET is open off the man the pick reads (`slideOpen`: once a play in
   * all, and never toward a registered live threat). Left out, a SLIDE_POCKET row is not offered.
   */
  readonly slideOffered?: boolean;
  /**
   * ADR-089 distance build (P28b, design 3.5): a felt man in front shuts the climb lane. Left out, today's.
   */
  readonly laneShut?: boolean;
  /**
   * 2.8 (AM-20 `signs`): the rating signs, when the play's sight block carries them: a HOLD row's
   * appeal is its spec without the poise term (`holdAppealUnderSigns`). Left out, each row's own spec.
   */
  readonly signs?: SignsTunables;
}

/**
 * 2.3 (AM-20 `approachTables`; ADR-089:822-827): a table's options as his preference list, best first.
 * Each row's appeal is its own `appealFrom` spec at `urgency`; STEP_UP only with the climb lane open;
 * ESCAPE only while his escape is not spent, with `noClimbLaneBonus` when the lane is shut, as today
 * (the tables replace bases only); THROWAWAY at today's spec, appended last, where the throwaway rule
 * allows it. Ties keep the written order, THROWAWAY last (a stable sort). 2.4: SIDESTEP only against a
 * man he is eligible to sidestep (`sidestepAgainst`), and in ARC's table only with the climb lane
 * shut (AM-20: "SIDESTEP 40 when the lane is shut"). 2.5: SLIDE_POCKET only when a slide is open
 * (`slideOffered`), at its row's base and slope -2, with no rating term. 2.8: under the signs
 * (`signs`) a HOLD row's poise term leaves its appeal (`holdAppealUnderSigns`); every other row as
 * filed.
 */
export function rankApproachTable(a: ApproachTableArgs): SightResponseAppeal[] {
  const movement = a.tunables.pocketMovement;
  const canClimb = climbLaneOpen(a.tunables, a.threats, a.stepUpsUsed, a.climbLane, a.laneShut);
  const scored: SightResponseAppeal[] = [];
  for (const row of a.table) {
    const response = TABLE_RESPONSE[row.option];
    if (response === "STEP_UP" && !canClimb) continue;
    if (response === "SLIDE_POCKET" && a.slideOffered !== true) continue;
    if (response === "SIDESTEP" && (a.sidestepAgainst === undefined || (a.sidestepAgainst === "ARC" && canClimb))) continue;
    if (response === "ESCAPE" && a.escapeAvailable === false) continue;
    const spec: AppealSpec = response === "STAND_IN" && a.signs !== undefined ? holdAppealUnderSigns(row.appeal) : row.appeal;
    let appeal = appealFrom(a.tunables, a.qb, spec, a.urgency);
    if (response === "ESCAPE" && !canClimb) appeal += movement.appeal.escape.noClimbLaneBonus;
    scored.push({ response, appeal });
  }
  if (a.throwawayAvailable) scored.push({ response: "THROWAWAY", appeal: appealFrom(a.tunables, a.qb, movement.appeal.throwaway, a.urgency) });
  // Never reached on a tree `pocketRulesOf` takes: `checkAlarm` (sim/pocketRules.ts) refuses a table that names no HOLD (ADR-089:831), and the loop above never skips HOLD's row.
  if (scored.length === 0) throw new Error("@ff/engine: an approach table with no option open (every filed table names HOLD)");
  return [...scored].sort((x, y) => y.appeal - x.appeal);
}

/**
 * 2.3: the pick's list after a pick's moves (D36: each pick sees the moves before it): each man's
 * record as the move left it, or none when it retired him, and every man the move did not touch as
 * the list held him. `before` and `now` are every card rusher's record keyed by id, before and after
 * the pick; no man joins the list here.
 */
export function afterMoves<T extends { readonly rusher: PlayerId }>(
  list: readonly T[],
  before: ReadonlyMap<string, T | undefined>,
  now: ReadonlyMap<string, T | undefined>,
): T[] {
  return list.flatMap((t) => {
    const key = String(t.rusher);
    const is = now.get(key);
    if (is === before.get(key)) return [t];
    return is === undefined ? [] : [is];
  });
}

// --- 2.4, SIDESTEP ----------------------------------------------------------------------------------

/** The approaches a SIDESTEP can be against (AM-20 `sidestep`): a man not in a block, PUSH excluded. */
const SIDESTEP_APPROACHES: ReadonlySet<ThreatApproach> = new Set<ThreatApproach>(["FREE", "ARC", "THROUGH"]);

/** What `sidestepOpen` reads. */
export interface SidestepOpenArgs {
  readonly sidestep: SidestepTunables;
  /** His sight: the book (by looks, by the one roll, or by the first look's moment under FIRST_LOOK or with no registration; a bull rusher by his push window). */
  readonly sight: SightView;
  /** The man a SIDESTEP would be against, as the pick's list holds him. */
  readonly threat: { readonly rusher: PlayerId; readonly etaTick: number; readonly approach?: ThreatApproach };
  readonly tick: number;
  /** He has sidestepped already on this play (once a play). */
  readonly used: boolean;
  /** An arrival contest ran on this tick (the contact site, or a dodge already drawn). */
  readonly contested: boolean;
  /**
   * 2.7: read at the contact site, for the man there (his `:contact` pick), where `contested` is the
   * loop's own (a contest or a dodge drawn there for a man before him); left out, at a pick before contact.
   */
  readonly atContact?: boolean;
  /** 2.12: his guess (`SightBook.guess`), under the feel block's guess from pocketFeel only: the 1.0 s window is read by it. */
  readonly guess?: GuessRule;
}

/**
 * 2.4 (AM-20 `sidestep`; ADR:834; R18): whether a SIDESTEP is open against this man now. Once a play;
 * never on a tick that already ran a contest (CHOSEN: no SIDESTEP after a contest drawn on its tick, so
 * no label is drawn twice); his approach FREE, ARC or THROUGH; registered now, with the grade EARLY (the
 * first registering look's, kept after a return; under ONE_ROLL his registration's after a return,
 * `SightBook.gradeOf`); and within 1.0 s (AM-20 `sidestep`, filing.md:871), which for a pick before
 * contact the build reads as 0 < r10 <= 10 in whole tenths of his true time, not yet there (readings
 * item 9). 2.12: under his guess the 1.0 s bound reads his guess by the integer test (g10 <= 10 under
 * TO_THE_TENTH, t10 x (100 + E) <= 1000 under AT_MOST_HALF, the window asserted whole in tenths), and
 * "not yet there", 0 < r10, stays the truth: the arrival is physical. No die.
 *
 * 2.7 (AM-20 `contactChoice`: "SIDESTEP where eligible"; plan.md:201 offers SIDESTEP "at contact
 * (2.7)"): at contact (`atContact`) the same rule but the r10 test: a man at contact is within 1.0 s,
 * and the 0 < r10 window (not yet there) is the build's reading for a pick before contact (readings
 * item 9), so skipping that test at contact is the build's choice (CHOSEN).
 */
export function sidestepOpen(a: SidestepOpenArgs): boolean {
  if (a.used || a.contested) return false;
  const approach = a.threat.approach;
  if (approach === undefined || !SIDESTEP_APPROACHES.has(approach)) return false;
  if (!a.sight.sees(a.threat.rusher) || a.sight.gradeOf(a.threat.rusher) !== "EARLY") return false;
  if (a.atContact === true) return true;
  const r10 = remainingTenths(a.threat.etaTick, a.tick);
  if (a.guess !== undefined) return r10 > 0 && guessesWithin(a.guess, a.threat, a.tick, wholeTenths(a.sidestep.windowSeconds, "pocket.sight.sidestep.windowSeconds"));
  return r10 > 0 && r10 <= Math.round(a.sidestep.windowSeconds * 10);
}

/**
 * 2.4 (AM-20 `sidestep`; ADR:834, CHOSEN): how long a won dodge delays him, 0.5 + max(0, (speed - 50)
 * / 50) s, rounded up to the tick grid (`clock.tickStepSeconds`, half a second): 0.5 s at speed 50 or
 * less, 1.0 s from 51 to 75, 1.5 s from 76 to 100. In whole tenths times the divisor, so no floating
 * error moves a grid point. It never falls as speed rises (AM-20 `probes`).
 */
export function dodgeDelaySeconds(sidestep: SidestepTunables, speed: number, tickStepSeconds: number): number {
  const divisor = sidestep.speedDivisor;
  const scaled = Math.round(sidestep.delayBaseSeconds * 10) * divisor + 10 * Math.max(0, speed - sidestep.speedPivot);
  const stepTenths = Math.round(tickStepSeconds * 10);
  return (Math.ceil(scaled / (stepTenths * divisor)) * stepTenths) / 10;
}

/**
 * 2.4 and 2.5: the order a tie keeps in a list where no table applies: today's (`pocketMovement.appeal`),
 * SLIDE_POCKET in STEP_UP's place, the move it stands in for when the climb lane is shut (the two are
 * never offered together), and SIDESTEP before THROWAWAY (CHOSEN).
 */
const OWN_TIE_ORDER: readonly SightResponse[] = ["STAND_IN", "STEP_UP", "SLIDE_POCKET", "ESCAPE", "SIDESTEP", "THROWAWAY"];

/** Best first; a tie keeps `OWN_TIE_ORDER`, so today's four keep their places among themselves. */
function rankOwn(all: SightResponseAppeal[]): SightResponseAppeal[] {
  const order = (r: SightResponse): number => OWN_TIE_ORDER.indexOf(r);
  return all.sort((x, y) => y.appeal - x.appeal || order(x.response) - order(y.response));
}

/**
 * 2.4 (AM-20 `sidestep`, arm J3): must act's list where no table applies, with SIDESTEP at `appeal`
 * (its own, base 40, no rating term, slope 0) beside today's ranked list. Best first; a tie keeps
 * today's order with SIDESTEP before THROWAWAY, so today's four keep their places among themselves.
 */
export function rankWithSidestep(ranked: readonly ResponseAppeal[], appeal: number): SightResponseAppeal[] {
  return rankOwn([...ranked, { response: "SIDESTEP", appeal }]);
}

// --- 2.5, SLIDE_POCKET and slide-sooner -----------------------------------------------------------

/**
 * 2.5 (AM-20 `slide`; ADR:832, :845): how long a slide off a man delays him: off a bull rush (PUSH)
 * the push DELAYED `pushDelaySeconds` (1.0 s), off a man straight through (THROUGH)
 * `throughDelaySeconds` (0.5 s); `undefined` for any other approach, which no slide is off (no table
 * names SLIDE_POCKET for ARC or FREE, and arm J4's must act offers it only off PUSH or THROUGH).
 */
export function slideDelaySeconds(slide: SlideTunables, approach: ThreatApproach): number | undefined {
  if (approach === "PUSH") return slide.pushDelaySeconds;
  if (approach === "THROUGH") return slide.throughDelaySeconds;
  return undefined;
}

/**
 * 2.5 (plan §2.5; ADR:832; the side review's readings-2, held by R10's slide-1): whether a slide off a man
 * with no live threat owes him its delay, served when his threat is created (`serveSlideOwed` in
 * `sim/passPlay.ts`): only off a bull rush (PUSH), and only when the slide's tick is before his beat tick
 * (`beatTick`, the tick his `pass_rush_beat` CHECK states). At or after his beat (his threat retired at its
 * creation, or reset), with no beat drawn, or off any other approach, the slide owes him nothing: it
 * reaches no man it cannot delay. No die.
 */
export function slideOwedAtCreation(approach: ThreatApproach, slideTick: number, beatTick: number | undefined): boolean {
  return approach === "PUSH" && beatTick !== undefined && slideTick < beatTick;
}

/**
 * 2.5 (AM-20 `slide`, arm J4): must act's list where no table applies, with SLIDE_POCKET at `appeal`
 * (its own, base 55, no rating term, STEP_UP's slope -2) beside the list it joins (today's, or today's
 * with SIDESTEP). Best first; a tie puts SLIDE_POCKET in STEP_UP's place (`OWN_TIE_ORDER`), so the
 * others keep their places among themselves. The caller offers it only with the climb lane shut.
 */
export function rankWithSlide(ranked: readonly SightResponseAppeal[], appeal: number): SightResponseAppeal[] {
  return rankOwn([...ranked, { response: "SLIDE_POCKET", appeal }]);
}

/** What `slideOpen` reads. */
export interface SlideOpenArgs {
  readonly tunables: Tunables;
  /** He has slid already on this play (once a play, in all). */
  readonly used: boolean;
  /**
   * D15's facts for this slide (`breakSide`), every one but the pick's face: the registered threats on
   * the pick's list, the card's sides, the man the slide is off as `setOffBy` (none at a clean pick)
   * and the tie when the leaf is on.
   */
  readonly facts: Omit<BreakSideFacts, "pickFace">;
}

/**
 * 2.5 (AM-20 `slide`; plan §2.5, "Never toward a registered live threat on that side"): whether a
 * SLIDE_POCKET is open now. Once a play in all; and offered only when every side D15 could send it to
 * holds no registered threat of the pick's list (by the card's sides): the side is D15's, read before
 * the die for both parities of the face, since only PARITY reads it, and PARITY is reached only when
 * no registered threat on the list has a side. No die.
 */
export function slideOpen(a: SlideOpenArgs): boolean {
  if (a.used) return false;
  const reachable = new Set([1, 2].map((face) => breakSide(a.tunables, { ...a.facts, pickFace: face }).side));
  return ![...reachable].some((side) => a.facts.threats.some((t) => a.facts.sides.get(String(t.rusher)) === side));
}

/** What `rankCleanSlide` reads: the clean pick's own facts (`resolveCleanPick`'s). */
export interface CleanSlideArgs {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly tick: number;
  /** The pick's list, empty (the clean slide is a use with no threat). */
  readonly threats: readonly ClimbLaneThreat[];
  readonly climbLane: ClimbLaneRule;
  readonly stepUpsUsed: number;
  /** ESCAPE is offered beside it (the clean pick's break-out, his escape not spent). */
  readonly escapeOffered: boolean;
  /** ADR-089 distance build (P28b, design 3.5): a felt man in front shuts the climb lane. */
  readonly laneShut?: boolean;
}

/**
 * 2.5 (AM-20 `slide`; plan §2.5, "On a clean expiry with no threat"; ADR:724): the clean pick's list
 * when its MOVE is a slide (the climb lane shut, no threat on the pick's list, the clean MOVE unused):
 * SLIDE_POCKET at MOVE's appeal, today's step-up spec at urgency 0, and ESCAPE at today's appeal
 * (`rankResponses` at urgency 0, so with `noClimbLaneBonus`, the lane being shut) when offered. Best
 * first; a tie puts SLIDE_POCKET in STEP_UP's place (`OWN_TIE_ORDER`). The caller draws the clean
 * pick's die over it. No die here.
 */
export function rankCleanSlide(a: CleanSlideArgs): SightResponseAppeal[] {
  const { ranked } = rankResponses({
    tunables: a.tunables,
    qb: a.qb,
    tick: a.tick,
    threats: a.threats,
    climbLane: a.climbLane,
    stepUpsUsed: a.stepUpsUsed,
    throwawayAvailable: false,
    urgency: 0,
    ...(a.laneShut === undefined ? {} : { laneShut: a.laneShut }),
  });
  const escape: SightResponseAppeal[] = a.escapeOffered ? ranked.filter((r) => r.response === "ESCAPE") : [];
  return rankOwn([...escape, { response: "SLIDE_POCKET", appeal: appealFrom(a.tunables, a.qb, a.tunables.pocketMovement.appeal.stepUp, 0) }]);
}

/**
 * 2.5 (AM-20 `slide`, slide-sooner; plan §2.5): a live man he has not registered (under a registration
 * that rolls, LOOKS or ONE_ROLL), on the side he
 * slides to, arrives `soonerTicks` ticks sooner (0.5 s), never before the next tick (CHOSEN: a man the
 * slide brings on reaches him at the next tick's arrivals at the earliest). The same record when the
 * floor leaves his arrival where it was. No die.
 */
export function slideSooner(threat: RushThreat, tick: number, slide: SlideTunables, tickStepSeconds: number): RushThreat {
  const floor = Number((tick + tickStepSeconds).toFixed(1));
  const eta = Math.max(floor, Number((threat.etaTick - slide.soonerTicks * tickStepSeconds).toFixed(1)));
  return eta < threat.etaTick ? { ...threat, etaTick: eta } : threat;
}

/**
 * 2.5 (D15's tie, the `tieBreak` leaf; plan §2.5): the side a route breaks to, by its break lane (LW
 * or LH LEFT, RH or RW RIGHT, in the offense's frame as 2.10's drill reads it); `undefined` for the
 * middle (C), which breaks to no side.
 */
export function routeSideOf(lane: HorizontalZone): RunSide | undefined {
  if (lane === "LW" || lane === "LH") return "LEFT";
  if (lane === "RH" || lane === "RW") return "RIGHT";
  return undefined;
}

// --- 2.6, the step-up sized by the drop -----------------------------------------------------------

/**
 * 2.6 (AM-20 `stepUp`; ADR:833, :843; D22): how long a step-up delays a man it walks: the card's
 * `dropDepthYards` over `yardsPerSecond` (7), in seconds to the nearest tenth, so 1.0 s under center
 * (7.0 yards, today's constant `pocketMovement.stepUp.edgeThreatDelaySeconds`) and 0.7 s in shotgun
 * (5.0 yards). Read once a play, from the card. A drop that is not a finite number of yards, 0 or
 * more, is an engine fault. No die.
 */
export function stepUpDelaySeconds(sizing: StepUpSizingTunables, dropDepthYards: number): number {
  if (!Number.isFinite(dropDepthYards) || dropDepthYards < 0) {
    throw new Error(`@ff/engine: a step-up sized by a drop of ${String(dropDepthYards)} yards`);
  }
  return Math.round((dropDepthYards * 10) / sizing.yardsPerSecond) / 10;
}

/** 2.6: what a step-up does to one live man: DELAYED by the sized delay, brought to the next tick, or left alone. */
export type StepUpWalkKind = "DELAY" | "NEXT_TICK" | "NONE";

/** What `stepUpWalkOf` reads of one live man at a step-up. */
export interface StepUpMan {
  /** His approach on the card (`undefined` only for a threat no rule labels). */
  readonly approach: ThreatApproach | undefined;
  readonly alignment: RushAlignment;
  /**
   * He has registered him: under a registration that rolls (LOOKS or ONE_ROLL) the book's `sees`;
   * without one every threat counts as registered.
   */
  readonly registered: boolean;
  /** He won a SIDESTEP against this man on this play, so the man comes from BEHIND (ADR:375). */
  readonly behind: boolean;
}

/**
 * 2.6 (AM-20 `stepUp`, the walk ARC_OR_EDGE_NOT_THROUGH; plan §2.6; critique 2 item 7): what a step-up
 * does to one live man. DELAY: every ARC man, INTERIOR ARC men included (ADR:833, "An ARC he climbs
 * under is DELAYED as today"), and every other EDGE man who is not THROUGH (EDGE FREE and EDGE PUSH,
 * as today). NEXT_TICK: a THROUGH man he has not registered, EDGE or INTERIOR (ADR:833, "stepping up
 * into an unregistered THROUGH brings that rusher to the next tick"), so it arises only under a
 * registration that rolls (LOOKS or ONE_ROLL). NONE: a registered THROUGH man (he shuts the FRONT lane, so a step-up meets him only under
 * the INTERIOR lane, by alignment), a THROUGH man he dodged (from BEHIND, so the climb is not into
 * him; the build's reading, CHOSEN, readings item 19), and an INTERIOR man who is neither ARC nor
 * THROUGH, as today. A threat with no approach is walked by its alignment, as today (none arises
 * under the sight block, whose trees label every threat). No die.
 */
export function stepUpWalkOf(sizing: StepUpSizingTunables, man: StepUpMan): StepUpWalkKind {
  switch (sizing.walk) {
    case "ARC_OR_EDGE_NOT_THROUGH":
      if (man.approach === undefined) return man.alignment === "EDGE" ? "DELAY" : "NONE";
      if (man.approach === "ARC") return "DELAY";
      if (man.approach === "THROUGH") return man.registered || man.behind ? "NONE" : "NEXT_TICK";
      return man.alignment === "EDGE" ? "DELAY" : "NONE";
  }
}

/**
 * 2.6 (plan §2.6): a walked man's threat after the sized delay, cut to end at `maxTick` (the play's
 * last tick, `clock.maxTick`) when the delay would push his arrival past it, so no threat is retired
 * by a step-up's walk (`retireIfBeyondClock` stays for every other delay). The same record when the
 * delay, or the cut, leaves his arrival where it was. No die.
 */
export function stepUpDelayed(threat: RushThreat, seconds: number, maxTick: number): RushThreat {
  const eta = Math.min(maxTick, Number((threat.etaTick + seconds).toFixed(1)));
  return eta > threat.etaTick ? { ...threat, etaTick: eta } : threat;
}

/**
 * 2.6 (ADR:833; plan §2.6): a THROUGH man he has not registered, stepped into at `tick`, comes to the
 * next tick: his arrival is `tick` plus one tick step when that is sooner than his own; otherwise the
 * same record. No die.
 */
export function stepUpNextTick(threat: RushThreat, tick: number, tickStepSeconds: number): RushThreat {
  const next = Number((tick + tickStepSeconds).toFixed(1));
  return next < threat.etaTick ? { ...threat, etaTick: next } : threat;
}

// --- 2.7, the ranked contact choice --------------------------------------------------------------

/** 2.7: what he does with a hand on him: FIGHT (published as HOLD, ADR:1236), THROWAWAY, or SIDESTEP (P15). */
export type ContactResponse = "FIGHT" | "THROWAWAY" | "SIDESTEP";

/** 2.7: one response of the `:contact` pick, scored; ordered best first, his preference list. */
export interface ContactResponseAppeal {
  readonly response: ContactResponse;
  readonly appeal: number;
}

/** AM-20 `contactChoice`: "ties in that order", FIGHT, THROWAWAY, SIDESTEP. */
const CONTACT_TIE_ORDER: readonly ContactResponse[] = ["FIGHT", "THROWAWAY", "SIDESTEP"];

/** What `rankContactChoice` ranks over. */
export interface ContactChoiceArgs {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly choice: ContactChoiceTunables;
  /** How the man at contact came (§4.0's card): FIGHT's bonus is against a PUSH or BLOCKED man. */
  readonly approach: RushApproach;
  /** The arrival's urgency (`urgencySteps` at his remaining time, 0 or less): 3 at the filed clock. */
  readonly urgency: number;
  /** THROWAWAY is offered (`contactThrowawayOpen`). */
  readonly throwawayOffered: boolean;
  /** SIDESTEP's appeal where it is offered (`sidestepOpen` at contact, then `contactSidestepAppeal`); left out, it is not. */
  readonly sidestepAppeal?: number;
}

/**
 * 2.7 (AM-20 `contactChoice`; D14; ADR:651-659): the `:contact` pick's list, best first. FIGHT always,
 * its own appeal (`choice.fight` at the urgency, base 40 + strength/5 + agility/5 with slope 0 as
 * filed) plus `pushOrBlockedBonus` against a PUSH or BLOCKED man; THROWAWAY where it is offered, at
 * today's spec (`pocketMovement.appeal.throwaway`, 25 + decisionMaking/3 + awareness/4 + 8 x urgency;
 * the situation term is 0 until step 8b builds it, D35); SIDESTEP where he is eligible, at the appeal
 * given. The throw is not an option: the throw checks ran before the contact site (ADR:651; critique 2
 * item 20). Ties keep FIGHT, THROWAWAY, SIDESTEP. No die: the caller's one d100 picks from it
 * (`rollRankedResponse`).
 */
export function rankContactChoice(a: ContactChoiceArgs): ContactResponseAppeal[] {
  const bonus = a.approach === "PUSH" || a.approach === "BLOCKED" ? a.choice.pushOrBlockedBonus : 0;
  const scored: ContactResponseAppeal[] = [{ response: "FIGHT", appeal: appealFrom(a.tunables, a.qb, a.choice.fight, a.urgency) + bonus }];
  if (a.throwawayOffered) scored.push({ response: "THROWAWAY", appeal: appealFrom(a.tunables, a.qb, a.tunables.pocketMovement.appeal.throwaway, a.urgency) });
  if (a.sidestepAppeal !== undefined) scored.push({ response: "SIDESTEP", appeal: a.sidestepAppeal });
  const order = (r: ContactResponse): number => CONTACT_TIE_ORDER.indexOf(r);
  return scored.sort((x, y) => y.appeal - x.appeal || order(x.response) - order(y.response));
}

/** What `contactThrowawayOpen` reads, every fact the contact's own. */
export interface ContactThrowawayFacts {
  /**
   * The in-pocket throwaway rule on this tick (`throwawayLegalInPocket` under `pocket.outs.throwawayRule`,
   * today's gate otherwise), with step 6's bar on a contest tick lifted, as it is on the leaf.
   */
  readonly legal: boolean;
  /** He is on the free-run clock at contact (`onFreeRunClockAtContact`; D19). */
  readonly onFreeRunClock: boolean;
  /** Where he came from (`QB_HIT.from`): BEHIND after a step-up under an ARC man or a won dodge. */
  readonly from: ContactFrom;
}

/**
 * 2.7 (AM-20 `contactChoice`): THROWAWAY with a hand on him is offered only where the in-pocket rule
 * allows it, never against a man on the free-run clock (D19) and never from BEHIND. Never on a caught
 * escape either: that contact is the escape's own (`caughtContact`), and no contact choice is read
 * there (CHOSEN, the Orchestrator's ruling A; the build's FL3 readings, item 41). No die.
 */
export function contactThrowawayOpen(f: ContactThrowawayFacts): boolean {
  return f.legal && !f.onFreeRunClock && f.from !== "BEHIND";
}

/** What `contactSidestepAppeal` reads. */
export interface ContactSidestepArgs {
  readonly tunables: Tunables;
  readonly qb: PlayerState;
  readonly sidestep: SidestepTunables;
  /** The alarm's tables, when the sight block carries the alarm; left out, no table applies. */
  readonly tables?: ApproachTables;
  /** The approach of the man at contact (he is FREE, ARC or THROUGH when `sidestepOpen` lets him be dodged). */
  readonly approach: ThreatApproach;
  readonly urgency: number;
}

/**
 * 2.7 (AM-20 `contactChoice`: "SIDESTEP's: its man's table base"): SIDESTEP's appeal at contact, for a man
 * `sidestepOpen` has found eligible. Under the alarm, the base of his approach's SIDESTEP row (the
 * filed rows carry no rating term and a slope of 0, so the base is the row's appeal: FREE 60, ARC and
 * THROUGH 40, with no climb-lane condition at contact); `undefined` when his table names no SIDESTEP
 * (CHOSEN: the tables decide where SIDESTEP is offered, at an alarm, at must act and at contact
 * alike). Where no table applies (the sidestep without the alarm), the sidestep's own appeal at the
 * urgency (base 40, no rating term, slope 0). No die.
 */
export function contactSidestepAppeal(a: ContactSidestepArgs): number | undefined {
  if (a.tables === undefined) return appealFrom(a.tunables, a.qb, a.sidestep.appeal, a.urgency);
  return a.tables[a.approach].find((row) => row.option === "SIDESTEP")?.appeal.base;
}

// --- 2.8, the rating signs -------------------------------------------------------------------------

/**
 * 2.8 (AM-20 `signs`; plan §2.8; ADR:849-855, "Poise is accuracy under pressure and no longer raises
 * the stand-in appeal"): HOLD's appeal under the signs, its spec with every term on the poise rating
 * taken out (read by registry id). The base, the urgency slope and every other term stay, the
 * pocketPatience term among them (question 11's named exception), so HOLD moves by
 * -round((poise - 70)/2) at a divisor of 2: +20 at poise 30, +10 at 50, +5 at 60, 0 at 70 and -10 at
 * 90 (INFERRED, critique 2 item 1). The same spec when it has no poise term. The caller hands it
 * today's stand-in (`pocketMovement.appeal.standIn`, today's list's STAND_IN) or a table's HOLD row
 * (`rankApproachTable`). No die.
 */
export function holdAppealUnderSigns(spec: AppealSpec): AppealSpec {
  const terms = spec.terms.filter((term) => (ATTR as Readonly<Record<string, AttrId>>)[term.attr] !== ATTR.poise);
  return terms.length === spec.terms.length ? spec : { base: spec.base, terms, perUrgencyStep: spec.perUrgencyStep };
}

// --- the book: his sight, rusher by rusher -----------------------------------------------------

/** What he knows of one rusher (AM-4 `rule.looks.rusherNotRecord`: sight belongs to the rusher, not to a threat record). */
interface RusherSight {
  readonly rusher: PlayerId;
  registered: boolean;
  grade: SightGrade | undefined;
  registeredTick: number | undefined;
  looks: number;
  lastLookTick: number | undefined;
  /** ADR-089 distance build (P28b): the tick of his last `:felt` look, its own guard (a `:sense` look on the same tick is another die). */
  lastFeltTick: number | undefined;
  /** He came round behind him: every later look carries the BEHIND term. */
  behind: boolean;
  /** 2.3: his alarm, once one is set (none for a man registered LATE, after a return, or outside `men`). */
  alarm: AlarmState | undefined;
  /** 2.3: the tick his pending alarm is due; `undefined` while it waits for his next threat. */
  alarmAt: number | undefined;
  /** 2.3: set by his push window, so it falls at its moment whether or not his threat is on the list. */
  alarmByPush: boolean;
  /** 2.3: a won rep created a threat of his (the line battle's or a late block's, `noteCreation`): `men: WON_REP` reads it. */
  wonRep: boolean;
  /** The tick of his latest threat's creation (`noteCreation`), so an alarm due on that tick whose man is not on the pick's list yet falls on the next one (`alarmsDue`). */
  createdAt: number | undefined;
  /** 2.9: a one roll put him LATE more than half a second out: he is registered LATE on the first tick he is within it. */
  pendingLate: boolean;
  /**
   * 2.9 (D20): his pending alarm falls on the first tick his threat on the pick's list is within this
   * many tenths (a man on the free-run clock seen EARLY at the snap), `alarmAt` unset; `undefined` otherwise.
   */
  alarmWithinTenths: number | undefined;
  /** 2.12: his miss E for this man, drawn once at his first registration under the guess (`sim/feel.ts`); `undefined` before, and always without the guess. */
  miss: number | undefined;
}

/** A man still in his block, as a felt look reads him (ADR-089 distance build, D3a). */
export interface FeltLookMan {
  readonly rusher: PlayerId;
  readonly alignment: RushAlignment;
  /** His card side (`undefined` where the card states none; the cone then reads where he lined up). */
  readonly side: RunSide | undefined;
  /** The seconds he is felt at, to the tenth. */
  readonly feltSeconds: number;
}

/** What the book is built from, once a play. */
export interface SightBookArgs {
  readonly tunables: Tunables;
  /**
   * The looks (2.1), or revision 2's one roll (2.9, arm J10). `undefined` registers each man by his
   * first look's moment, with no die and no CHECK (2.3: FIRST_LOOK, arm J2, and the alarm with no
   * registration; 2.4: SIDESTEP alone, arm J3).
   */
  readonly registration: LooksRegistration | OneRollRegistration | undefined;
  /** 2.3: the alarm, when the rules carry it. */
  readonly alarm?: AlarmTunables;
  /**
   * 2.12: his guess's dials, under the feel block's guess from pocketFeel only (played under LOOKS
   * only, `assertStep7Built`): the book draws his miss for a man at his first registration and reads
   * his guess by it (`guess`). Left out, no `:feel` is drawn and every reader reads the truth.
   */
  readonly feel?: GuessDials;
  /**
   * The clock's shape, `S` when left out (T plays as S). Only shape S registers a bull rusher (PUSH) with
   * no roll at his threat's creation under ONE_ROLL (AM-4 `noLook.PUSH`); on `L` (owner ruling of
   * 2026-12-18) he draws the one roll like any other rusher.
   */
  readonly shape?: "S" | "L";
  /**
   * ADR-089 distance build, piece C: the vision cone (`sim/cone.ts`), under the registration LOOKS only.
   * `readNow` is where his eyes are at the moment a look is drawn: the play's read for the receiver at
   * the progression's pointer (`undefined` when he has none). The book reads it per look, never caches it.
   */
  readonly cone?: {
    readonly tunables: ConeTunables;
    readonly readNow: () => ConeRead | undefined;
    /** The play's snap picture: where every rusher lined up, the basis for a man whose threat carries no side (`sim/cone.ts`'s `sideOfSpot`). */
    readonly snap: SnapPicture;
  };
  readonly qb: PlayerState;
  readonly sightRng: Rng;
  /** The play's call as played (the look's context; never read by a look). */
  readonly defense: DefensivePlayCall;
  readonly log: PlayEventLog;
}

/** A tolerance for comparing ticks (every tick is a tenth). */
const TICK_EPSILON = 1e-9;

/** By his remaining tenths, then the rusher's id (AM-4 `rule.looks.orderWithinTick`). */
function byNearest(tick: number): (a: RushThreat, b: RushThreat) => number {
  return (a, b) => remainingTenths(a.etaTick, tick) - remainingTenths(b.etaTick, tick) || String(a.rusher).localeCompare(String(b.rusher));
}

/**
 * HIS SIGHT FOR ONE PLAY (2.1): who he has registered, how, and when, rusher by rusher, and the
 * looks that decide it. `sim/passPlay.ts` calls it at its seams, in the tick order of plan §2's
 * introduction: the snap looks after the snap threats are published; the top-of-tick looks right
 * after the tick's threat list is built; the beat looks after the line battle; a bull rusher's
 * registration at his window's report in the line battle; the `:return` looks after a step-up's
 * delays. Every look asserts that the card declared the rusher's alignment, so no look reads a
 * position label (ADR-096's standing ruling, nothing by position). 2.3: each EARLY registration sets
 * his alarm's moment, and the picks ask the book which alarms are due (`alarmsDue`) and record what
 * became of each (`fire`, `fold`, `dropAlarms`). With no registration of looks (FIRST_LOOK, or none,
 * under the alarm) a look is the moment alone: it registers him with no die, no CHECK and no from-class.
 * 2.9: under ONE_ROLL the same seams draw revision 2's one roll instead (`drawOneRoll`): at the snap, at
 * a creation and at a return, never at the top of a tick, where a man a roll put LATE is registered
 * once he is within half a second; a man on the free-run clock seen EARLY at the snap has his alarm by
 * D20 (`FREE_RUN_ALARM_WITHIN_TENTHS`).
 */
export class SightBook implements SightView {
  private readonly men = new Map<string, RusherSight>();
  private readonly declared: ReadonlySet<string>;
  private created: RushThreat[] = [];
  private createdTick: number | undefined;
  /** 2.9: the men on the free-run clock at the snap (`snapLooks`), whose alarm D20 times under ONE_ROLL. */
  private freeRunClock: ReadonlySet<string> = new Set<string>();
  /** 2.9: every fork label a one roll has drawn on this play, so none is drawn twice. */
  private readonly drawn = new Set<string>();
  /** Piece C: how the cone's looks came out on this play (a test reads it; no rule does). */
  readonly coneTally: ConeTally = { looks: 0, penalized: 0, sideless: 0 };
  /**
   * 2.12: how the readers read his guess on this play (`sim/feel.ts`'s `GuessRule`, his miss for each
   * man from this book's draws), under the feel block's guess from pocketFeel only; `undefined`
   * otherwise, so every reader reads the truth.
   */
  readonly guess: GuessRule | undefined;

  constructor(private readonly args: SightBookArgs) {
    this.declared = new Set(args.defense.rush.flatMap((r) => (r.alignment === undefined ? [] : [String(r.rusher)])));
    this.guess = args.feel === undefined ? undefined : guessRuleOf(args.tunables, args.feel.guessTick, (rusher) => this.missOf(rusher));
  }

  private man(rusher: PlayerId): RusherSight {
    const key = String(rusher);
    let s = this.men.get(key);
    if (s === undefined) {
      s = {
        rusher,
        registered: false,
        grade: undefined,
        registeredTick: undefined,
        looks: 0,
        lastLookTick: undefined,
        lastFeltTick: undefined,
        behind: false,
        alarm: undefined,
        alarmAt: undefined,
        alarmByPush: false,
        wonRep: false,
        createdAt: undefined,
        pendingLate: false,
        alarmWithinTenths: undefined,
        miss: undefined,
      };
      this.men.set(key, s);
    }
    return s;
  }

  /** Whether a look, the one roll (a LATE roll's man from his half second) or his push window has registered him, and he has not since come round behind unregistered. */
  isRegistered(rusher: PlayerId): boolean {
    return this.men.get(String(rusher))?.registered === true;
  }

  /**
   * His grade; `undefined` before any registration. Under LOOKS and FIRST_LOOK (and with no
   * registration) the first registering look's band, kept after a return (AM-4's first-look grade,
   * ADR:2976; plan.md:166). Under ONE_ROLL a registration after a return sets it anew (late-1): revision
   * 2 re-rolls his sight at the return (ADR:798, :834), its LATE row is one rule with two halves
   * (ADR:793), and J10 runs revision 2 as filed (ADR:3121); so the re-roll's band is the one the LATE
   * read penalty (`sightReadsOf`) and SIDESTEP's grade test (`sidestepOpen`) read.
   */
  gradeOf(rusher: PlayerId): SightGrade | undefined {
    return this.men.get(String(rusher))?.grade;
  }

  /**
   * 2.2: whether the readers count him as registered now (`isRegistered`): the one question every
   * reader of a threat asks of the book, so a play's readers and its looks are told apart.
   */
  sees(rusher: PlayerId): boolean {
    return this.isRegistered(rusher);
  }

  /** 2.2: the threats he has registered now, in list order (what a reader of the tick's threats reads under the book). */
  registeredOf<T extends { readonly rusher: PlayerId }>(threats: readonly T[]): T[] {
    return threats.filter((t) => this.sees(t.rusher));
  }

  /** His grade as a contact reads it: NEVER when he is not registered at that moment (AM-4 `rule.grade.NEVER`). */
  gradeAtContact(rusher: PlayerId): SightGrade | "NEVER" {
    const s = this.men.get(String(rusher));
    return s?.registered === true && s.grade !== undefined ? s.grade : "NEVER";
  }

  /** How many looks he has had this play. */
  looksAt(rusher: PlayerId): number {
    return this.men.get(String(rusher))?.looks ?? 0;
  }

  /** 2.12: his miss E for this man (the margin of his `:feel` CHECK); `undefined` before his first registration, and always without the guess. */
  missOf(rusher: PlayerId): number | undefined {
    return this.men.get(String(rusher))?.miss;
  }

  /** Every look, a moment's included, is at a man whose alignment the card declares (step-7 plan §2.1: no step-7 rule reads a position label). */
  private assertDeclared(rusher: PlayerId): void {
    if (!this.declared.has(String(rusher))) {
      throw new Error(`@ff/engine: a look at ${String(rusher)}, whose alignment the card does not declare (step-7 plan §2.1: no step-7 rule reads a position label)`);
    }
  }

  /** The from-class a look reads: BEHIND once he came round behind, else §4.0's by approach and the declared alignment. */
  private fromOfThreat(t: RushThreat, s: RusherSight): LookFrom {
    this.assertDeclared(t.rusher);
    if (s.behind) return "BEHIND";
    if (t.approach === undefined) throw new Error(`@ff/engine: a look at ${String(t.rusher)}, whose threat carries no approach`);
    return fromOf(t.approach, t.alignment);
  }

  /**
   * Piece C: the side a man comes from for the cone: his threat's side when it carries one (a looper's is
   * his partner's, `threatSideOf`), else the sign of where he lined up at the snap against the ball
   * (`calls.snap.defense`); a man on the ball's x, or with no spot, has none (inside, counted).
   */
  private coneSideOf(rusher: PlayerId, threatSide: RunSide | undefined): RunSide | undefined {
    const cone = this.args.cone;
    if (threatSide !== undefined || cone === undefined) return threatSide;
    const spot = cone.snap.defense.find((s) => String(s.player) === String(rusher));
    return spot === undefined ? undefined : sideOfSpot(spot.x, cone.snap.ballX);
  }

  /**
   * Piece C: the cone's penalty on a look at this man (0 with the cone off, with no read, or inside it).
   * `man.blocked` picks the line: `free` for a man running at him, `blocked` for a man still in his block
   * (the looks at blocked men are a later piece; nothing passes `blocked: true` yet). Reads his eyes now
   * (`readNow`) only for an EDGE man looked at from the SIDE: no other look can be penalized, so none asks.
   */
  private conePenaltyOf(man: { readonly alignment: RushAlignment; readonly side: RunSide | undefined; readonly blocked: boolean }, from: LookFrom): number {
    const cone = this.args.cone;
    if (cone === undefined) return 0;
    this.coneTally.looks += 1;
    if (from !== "SIDE" || man.alignment !== "EDGE") return 0;
    const line = man.blocked ? cone.tunables.blocked : cone.tunables.free;
    const p = conePenalty(line, getAttr(this.args.qb.attributes.values, ATTR.pocketFeel));
    const out = coneOutcome(cone.readNow(), { from, alignment: man.alignment, side: man.side }, p);
    if (out.sideless) this.coneTally.sideless += 1;
    if (out.penalty > 0) this.coneTally.penalized += 1;
    return out.penalty;
  }

  private look(t: RushThreat, tick: number, label: LookLabel, by: RegisteredBy): void {
    const registration = this.args.registration;
    if (registration?.kind === "ONE_ROLL") {
      this.oneRoll(t, tick, label, by, registration);
      return;
    }
    const s = this.man(t.rusher);
    if (s.lastLookTick !== undefined && Math.abs(s.lastLookTick - tick) < TICK_EPSILON) return;
    if (t.etaTick <= tick + TICK_EPSILON) return;
    if (registration === undefined) {
      // 2.3 (FIRST_LOOK, and no registration, under the alarm): the look's moment registers him, EARLY
      // with more than half a second left, with no die and no CHECK.
      this.assertDeclared(t.rusher);
      s.lastLookTick = tick;
      this.register(s, remainingTenths(t.etaTick, tick) > LATE_WITHIN_TENTHS ? "EARLY" : "LATE", tick, by);
      return;
    }
    const from = this.fromOfThreat(t, s);
    const conePenaltyNow = this.conePenaltyOf({ alignment: t.alignment, side: this.coneSideOf(t.rusher, t.side), blocked: false }, from);
    const look = drawLook({
      tunables: this.args.tunables,
      registration,
      qb: this.args.qb,
      rusher: t.rusher,
      from,
      ...(conePenaltyNow > 0 ? { conePenalty: conePenaltyNow } : {}),
      tick,
      etaTick: t.etaTick,
      label,
      sightRng: this.args.sightRng,
      defense: this.args.defense,
    });
    s.looks += 1;
    s.lastLookTick = tick;
    this.args.log.pocketSense(look.check);
    if (look.registers) this.register(s, look.check.band === "EARLY" ? "EARLY" : "LATE", tick, by, look.check.roll.rngLabel);
  }

  /**
   * ADR-089 distance build (D3a; P28b): THE FELT LOOKS. At the top of each tick, one look at each man still in his
   * block whom he has not registered, on `sight/t<tick>/<rusherId>:felt`: today's look (`drawLook`), its closeness
   * read from the time he is felt at (`feltSeconds`, his distance plus the rules' extra yards over his top speed) in
   * place of the time left, its from term by his alignment as a free man's would be (FRONT for an interior man, SIDE
   * for an edge man), and, outside the cone, the blocked-man line of the cone's penalty. The band is EARLY or LATE
   * by that felt time and MISSED when the look does not register him; no `rollRef`. A man registered stays
   * registered, his winning the rep included (`noteCreation` draws him no beat look). Nearest felt time first, then
   * the rusher's id (the event order only: each die has its own label). Under the registration LOOKS only; a registered
   * man's `:feel` miss is drawn at the registering look (`register`, naming this look's CHECK), as every man's is.
   */
  feltLooks(tick: number, men: readonly FeltLookMan[]): void {
    const registration = this.args.registration;
    if (registration?.kind !== "LOOKS") throw new Error("@ff/engine: a felt look outside the registration LOOKS (pocket.sight.registration)");
    const due = men.filter((m) => !this.isRegistered(m.rusher));
    due.sort((a, b) => remainingTenths(a.feltSeconds, 0) - remainingTenths(b.feltSeconds, 0) || String(a.rusher).localeCompare(String(b.rusher)));
    for (const m of due) {
      const s = this.man(m.rusher);
      if (s.lastFeltTick !== undefined && Math.abs(s.lastFeltTick - tick) < TICK_EPSILON) continue;
      this.assertDeclared(m.rusher);
      const from: LookFrom = fromOf("FREE", m.alignment);
      const conePenaltyNow = this.conePenaltyOf({ alignment: m.alignment, side: this.coneSideOf(m.rusher, m.side), blocked: true }, from);
      const look = drawLook({
        tunables: this.args.tunables,
        registration,
        qb: this.args.qb,
        rusher: m.rusher,
        from,
        ...(conePenaltyNow > 0 ? { conePenalty: conePenaltyNow } : {}),
        tick,
        etaTick: Number((tick + m.feltSeconds).toFixed(1)),
        label: "felt",
        sightRng: this.args.sightRng,
        defense: this.args.defense,
      });
      s.looks += 1;
      s.lastFeltTick = tick;
      this.args.log.pocketSense(look.check);
      if (look.registers) this.register(s, look.check.band === "EARLY" ? "EARLY" : "LATE", tick, "FELT", look.check.roll.rngLabel);
    }
  }

  /**
   * 2.9: the one roll at a threat's creation (`:sense`: the snap, the line battle's or a late block's) or
   * at his return (`:return`, BEHIND). On shape S a bull rusher's threat (PUSH) is registered EARLY with no
   * roll and no CHECK; on shape L he draws the roll like anyone. EARLY registers him now; LATE registers him now when he is within half a second, else
   * from the first tick he is (`topOfTickLooks`); MISSED leaves him unregistered. None on or after his
   * arrival, and no fork label twice in a play.
   */
  private oneRoll(t: RushThreat, tick: number, label: LookLabel, by: RegisteredBy, registration: OneRollRegistration): void {
    if (t.etaTick <= tick + TICK_EPSILON) return;
    const s = this.man(t.rusher);
    if (label === "sense" && t.approach === "PUSH" && this.args.shape !== "L") {
      this.assertDeclared(t.rusher);
      s.pendingLate = false;
      this.register(s, "EARLY", tick, by);
      return;
    }
    const fork = `t${tick.toFixed(1)}/${String(t.rusher)}:${label}`;
    if (this.drawn.has(fork)) return;
    const from = this.fromOfThreat(t, s);
    this.drawn.add(fork);
    const roll = drawOneRoll({
      tunables: this.args.tunables,
      registration,
      qb: this.args.qb,
      rusher: t.rusher,
      from,
      tick,
      etaTick: t.etaTick,
      label,
      sightRng: this.args.sightRng,
      defense: this.args.defense,
    });
    s.looks += 1;
    s.lastLookTick = tick;
    this.args.log.pocketSense(roll.check);
    s.pendingLate = false;
    if (roll.check.band === "EARLY") this.register(s, "EARLY", tick, by);
    else if (roll.check.band === "LATE") {
      if (roll.r10 <= LATE_WITHIN_TENTHS) this.register(s, "LATE", tick, by);
      else s.pendingLate = true;
    }
  }

  /**
   * Registers him; on his first registration, his grade and its tick; under ONE_ROLL a registration
   * after he came round behind sets his grade anew (late-1, `gradeOf`). 2.3: a first registration EARLY,
   * before he ever came round behind, sets his alarm at its moment (`alarmMomentOf`); under `men:
   * WON_REP` (arm J2RW) only when a won rep created his threat, the line battle's or a late block's (a
   * bull rusher's push window is a won rep's), so no man on the list at the snap, a free runner, has one.
   * 2.12: under the guess, his first registration draws his miss for him (`drawFeel`, on
   * `sight/t<tick>/<rusherId>:feel`), its `pocket_feel` CHECK right after the registering look's
   * `pocket_sense` CHECK, named by `rollRef` (`lookRef`; none for a bull rusher's push window); a man
   * registered again after he came round behind keeps it.
   */
  private register(s: RusherSight, band: SightGrade, tick: number, by: RegisteredBy, lookRef?: string): void {
    const first = s.grade === undefined;
    s.registered = true;
    if (s.grade === undefined || (this.args.registration?.kind === "ONE_ROLL" && s.behind)) s.grade = band;
    if (s.registeredTick === undefined) s.registeredTick = tick;
    const feel = this.args.feel;
    if (feel !== undefined && s.miss === undefined) {
      const check = drawFeel({
        tunables: this.args.tunables,
        missSize: feel.missSize,
        qb: this.args.qb,
        rusher: s.rusher,
        tick,
        sightRng: this.args.sightRng,
        ...(lookRef === undefined ? {} : { rollRef: lookRef }),
      });
      s.miss = check.margin;
      this.args.log.pocketFeel(check);
    }
    const alarm = this.args.alarm;
    if (alarm === undefined || !first || band !== "EARLY" || s.behind) return;
    if (alarm.men === "WON_REP" && by !== "PUSH" && !s.wonRep) return;
    const at = alarmMomentOf(by, tick, this.args.tunables.clock);
    if (at === undefined) return;
    s.alarm = "PENDING";
    s.alarmByPush = by === "PUSH";
    if (by === "SNAP" && this.args.registration?.kind === "ONE_ROLL" && this.freeRunClock.has(String(s.rusher))) {
      // 2.9 (D20): a man on the free-run clock seen EARLY at the snap has his alarm on the first tick his
      // own remaining time is within 1.0 s, never at the snap (`alarmsDue`).
      s.alarmAt = undefined;
      s.alarmWithinTenths = FREE_RUN_ALARM_WITHIN_TENTHS;
      return;
    }
    s.alarmAt = at;
  }

  /**
   * The snap looks, at t0.0, for every threat on the list at the snap, nearest first (AM-4
   * `rule.looks.snap`); under ONE_ROLL the snap's one rolls. 2.9: `freeRunClock` names the men on the
   * free-run clock at the snap (the play's own reading, `sim/contactTick.ts`'s `onFreeRunClockAtSnap`),
   * whose alarm D20 times under ONE_ROLL; no other registration reads it.
   */
  snapLooks(threats: readonly RushThreat[], freeRunClock: ReadonlySet<string> = new Set<string>()): void {
    this.freeRunClock = freeRunClock;
    for (const t of [...threats].sort(byNearest(SNAP_LOOK_TICK))) this.look(t, SNAP_LOOK_TICK, "sense", "SNAP");
  }

  /**
   * The top-of-tick looks: each live man not yet registered whose arrival is still ahead, nearest first
   * (AM-4 `rule.looks.ticks`). 2.9: under ONE_ROLL no roll; a man a one roll put LATE is registered LATE
   * on the first tick his threat on the list is within half a second (one arrived on it included), so
   * must act and its read penalty read him on that tick (plan §2's tick order, steps 1 and 3).
   */
  topOfTickLooks(tick: number, threats: readonly RushThreat[]): void {
    if (this.args.registration?.kind === "ONE_ROLL") {
      const late = threats.filter((t) => {
        const s = this.men.get(String(t.rusher));
        return s !== undefined && s.pendingLate && !s.registered && remainingTenths(t.etaTick, tick) <= LATE_WITHIN_TENTHS;
      });
      for (const t of late.sort(byNearest(tick))) {
        const s = this.man(t.rusher);
        s.pendingLate = false;
        this.register(s, "LATE", tick, "TICK");
      }
      return;
    }
    const due = threats.filter((t) => !this.isRegistered(t.rusher) && t.etaTick > tick + TICK_EPSILON);
    for (const t of due.sort(byNearest(tick))) this.look(t, tick, "sense", "TICK");
  }

  /**
   * A threat the line battle of `tick` created (not a record that replaced his live one, and not one
   * the clock retired at once): a beat look for him unless he is registered, drawn after the line
   * battle (`beatLooks`). 2.3: a won rep created his threat (`men: WON_REP` reads it); a registered
   * man draws no look (critique 2 item 15), and an alarm of his that waits for his next threat falls
   * on the tick after this one, when the new threat joins the list. The tick is kept, so an alarm of
   * his due on this very tick, whose list does not hold the new threat yet, falls on the next tick
   * too (`alarmsDue`), not lost.
   */
  noteCreation(threat: RushThreat, tick: number): void {
    if (this.createdTick !== undefined && Math.abs(this.createdTick - tick) >= TICK_EPSILON) {
      throw new Error("@ff/engine: a beat look left over from an earlier line battle");
    }
    this.createdTick = tick;
    const s = this.man(threat.rusher);
    s.wonRep = true;
    s.createdAt = tick;
    if (s.registered) {
      // 2.9: a D20 alarm (no tick yet) whose man has a new threat: a won rep's, so he is off the
      // free-run clock, and his alarm falls when that threat enters the list, as any waiting alarm.
      if (s.alarm === "PENDING" && s.alarmAt === undefined) {
        s.alarmAt = Number((tick + this.args.tunables.clock.tickStepSeconds).toFixed(1));
        s.alarmWithinTenths = undefined;
      }
      return;
    }
    this.created.push(threat);
  }

  /** The line battle's beat looks, in the order of his remaining time and then the rusher's id (plan §2's tick order, step 2). */
  beatLooks(tick: number): void {
    const created = this.created;
    this.created = [];
    this.createdTick = undefined;
    for (const t of created.sort(byNearest(tick))) this.look(t, tick, "sense", "BEAT");
  }

  /** A bull rusher's registration at his push window's first report: EARLY, with no look and no die (AM-4 `noLook.PUSH`). */
  registerPush(rusher: PlayerId, tick: number): void {
    const s = this.man(rusher);
    if (s.registered) return;
    this.register(s, "EARLY", tick, "PUSH");
  }

  /**
   * Men who came round behind him at a move on `tick` (a step-up under an ARC man, or 2.4's won
   * dodge, ADR:3038): each is unregistered, every later look of his carries BEHIND, and he gets one
   * `:return` look now on his new remaining time unless he had a look on this tick already (AM-4
   * `rule.looks.return`). Each comes with his threat after the move's delays, or none when the clock
   * retired it (no look then). 2.3: an alarm of his still pending is dropped (none after a return).
   * 2.9: under ONE_ROLL he re-rolls on `:return` with BEHIND (revision 2), even after a roll on this
   * tick (another label), and a LATE roll's waiting registration goes with his sight.
   */
  cameRoundBehind(tick: number, men: readonly { readonly rusher: PlayerId; readonly threat: RushThreat | undefined }[]): void {
    for (const { rusher } of men) {
      const s = this.man(rusher);
      s.registered = false;
      s.behind = true;
      s.pendingLate = false;
      if (s.alarm === "PENDING") this.endAlarm(s, "DROPPED");
    }
    const live = men.flatMap((m) => (m.threat === undefined ? [] : [m.threat]));
    for (const t of live.sort(byNearest(tick))) this.look(t, tick, "return", "RETURN");
  }

  // --- 2.3, the alarm ---------------------------------------------------------------------------

  /** 2.3: what became of his alarm; `undefined` when none was set. */
  alarmOf(rusher: PlayerId): AlarmState | undefined {
    return this.men.get(String(rusher))?.alarm;
  }

  /** 2.3: the tick his pending alarm is due, `undefined` when none is pending or it waits for his next threat. */
  alarmDueAt(rusher: PlayerId): number | undefined {
    const s = this.men.get(String(rusher));
    return s?.alarm === "PENDING" ? s.alarmAt : undefined;
  }

  /**
   * 2.3: the alarms due on `tick`, in D36's order (`d36Order`): each pending alarm due by now whose man
   * is on the pick's `list` (with his record there), and each bull rusher's set by his push window, his
   * threat on the list or not. A man due and off the list (his threat retired or reset) waits for his
   * next threat (`noteCreation`); when this tick's line battle has created it already, the list does
   * not hold it until the next tick, so his alarm falls then (the side review of 2.3, moments-1).
   * `alignmentOf` gives a man's alignment when he has no record on the list. 2.9 (D20): a free runner's
   * alarm under ONE_ROLL is due on the first tick his threat on the list is within its tenths, and waits
   * while his threat is farther out or off the list.
   */
  alarmsDue(tick: number, list: readonly RushThreat[], alignmentOf: (rusher: PlayerId) => RushAlignment): AlarmDue[] {
    const due: AlarmDue[] = [];
    for (const s of this.men.values()) {
      if (s.alarm !== "PENDING") continue;
      if (s.alarmAt === undefined) {
        if (s.alarmWithinTenths === undefined) continue;
        const threat = list.find((t) => String(t.rusher) === String(s.rusher));
        if (threat === undefined || remainingTenths(threat.etaTick, tick) > s.alarmWithinTenths) continue;
        if (threat.approach === undefined) throw new Error(`@ff/engine: an alarm for ${String(s.rusher)}, whose threat carries no approach`);
        due.push({ rusher: s.rusher, threat, approach: threat.approach, alignment: threat.alignment });
        continue;
      }
      if (s.alarmAt > tick + TICK_EPSILON) continue;
      const threat = list.find((t) => String(t.rusher) === String(s.rusher));
      if (threat === undefined && !s.alarmByPush) {
        const createdNow = s.createdAt !== undefined && Math.abs(s.createdAt - tick) < TICK_EPSILON;
        s.alarmAt = createdNow ? Number((tick + this.args.tunables.clock.tickStepSeconds).toFixed(1)) : undefined;
        continue;
      }
      const approach = threat === undefined ? "PUSH" : threat.approach;
      if (approach === undefined) throw new Error(`@ff/engine: an alarm for ${String(s.rusher)}, whose threat carries no approach`);
      due.push({ rusher: s.rusher, threat, approach, alignment: threat === undefined ? alignmentOf(s.rusher) : threat.alignment });
    }
    return due.sort(d36Order(this.args.tunables.arrival.simultaneousArrivalPriority, this.guess === undefined ? undefined : { rule: this.guess, tick }));
  }

  /** 2.3: his alarm fired, by its own pick on `movement/t<tick>/<rusherId>:alarm`. */
  fire(rusher: PlayerId): void {
    this.endAlarm(this.pending(rusher), "FIRED");
  }

  /** 2.3 (D36): his alarm fell on must act's tick: counted fired, with no pick of its own and no CHECK. */
  fold(rusher: PlayerId): void {
    this.endAlarm(this.pending(rusher), "FOLDED");
  }

  /** 2.3: every alarm still pending dropped, after a pick that left the pocket or ended the play (M4 counts them). */
  dropAlarms(): void {
    for (const s of this.men.values()) if (s.alarm === "PENDING") this.endAlarm(s, "DROPPED");
  }

  private pending(rusher: PlayerId): RusherSight {
    const s = this.men.get(String(rusher));
    if (s?.alarm !== "PENDING") throw new Error(`@ff/engine: no alarm pending for ${String(rusher)}`);
    return s;
  }

  private endAlarm(s: RusherSight, state: Exclude<AlarmState, "PENDING">): void {
    s.alarm = state;
    s.alarmAt = undefined;
    s.alarmWithinTenths = undefined;
  }
}
