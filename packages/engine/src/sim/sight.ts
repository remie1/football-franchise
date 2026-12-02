/**
 * ADR-089 step 7, the first half (step-7 plan §2.1 to §2.3): HIS SIGHT, under `pocket.sight` only.
 *
 * Every function here is reached only when the play's rules carry the sight block with a part on
 * (`sim/passPlay.ts` builds a `SightBook` then and only then), so `legacy`, every bundle of steps 1
 * to 6, kind T, shape L and P-18c's all-off tree (an empty sight block, the feel at the truth) call
 * nothing in this file. The parts the plan names land commit by commit; a tree carrying a part that
 * has not landed yet is refused when the play starts (`assertStep7Built`), never played as if the
 * part were off.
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
 * (`SightBook.sees`: registered by a look or his push window, and not since come round behind
 * unregistered), by the truth of their times: must act's first minimum (`mustActThreat`, both call
 * sites), so a LATE man sets must act on the tick he is registered and a man never registered sets it
 * only by his arrival; the pick's urgency, its climb lane and `noClimbLaneBonus` (`rankResponses`);
 * the escape roll's side term (10 a registered live threat on the side, 15 a man he has not
 * registered there, live or blocked, so no man is in both); and the catcher's order (`sim/outs.ts`).
 * Before the reads (plan §2's tick order, step 3), `sightReadsOf` gives must act's registered part,
 * the LATE read penalty (one read fewer on must act's own tick when the threat that sets it is LATE;
 * the throw bars are never touched), the status the read penalty reads (the published one, or arm
 * J8's over registered threats) and arm J9's literal reading (no desperation throw on the tick a man
 * he has not registered arrives). A live man's contact is seen when he is registered at it, so a man
 * never registered tilts BEHIND_NEVER and his `QB_HIT.seen` is false; a catcher still in his block
 * gets no look and keeps step 6's leaf (`pocket.outs.caughtSeen`). Without the book (no LOOKS
 * registration: the part-alone arms, the all-off tree, every bundle before step 7) every threat
 * counts as registered and none of this runs. No die is drawn here.
 */
import type { PlayerId, PlayerState, Rng, RollModifier } from "@ff/contracts";
import { getAttr } from "@ff/contracts";
import { ATTR, TRAIT } from "../attrs.js";
import { POCKET_SENSE_KIND } from "../events.js";
import type { PlayEventLog, PocketSenseBand, PocketSenseEmission } from "../events.js";
import { fromOf } from "../resolve/approach.js";
import { pushWindowApplies, pushWindowTicks } from "../resolve/beatClock.js";
import type { BeatBands, ClockGrid, PushWindow } from "../resolve/beatClock.js";
import { pocketStatusFor } from "../resolve/pocket.js";
import type { PocketStatusRung } from "../resolve/pocket.js";
import { minTimeToArrival, nearestThreat, timeToArrival } from "../resolve/rushThreat.js";
import type { ArrivalClock, RushThreat } from "../resolve/rushThreat.js";
import { actorAttrModifier, compact, flatModifier, rollD100, tierFor, traitModifier } from "../rolls.js";
import type { FeelTunables, LookCloseness, LooksRegistration, SightTunables, Tunables } from "../tunables.js";
import type { DefensivePlayCall, RushMove } from "../types.js";
import type { TickStatusInputs } from "./contactTick.js";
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
 * not built must not play as if it were off). Built so far: the registration by looks (2.1) and its
 * readers (2.2: the LOOKS registration's `latePenalty`, `never`, `readPenalty` and `seen`, each read
 * in play, arms J8 and J9 among them). Every part named below is still refused by name.
 */
export function assertStep7Built(sight: SightTunables | undefined, feel: FeelTunables | undefined): void {
  if (sight !== undefined) {
    const kind = sight.registration?.kind;
    if (kind === "FIRST_LOOK") throw new Step7PartNotBuiltError("the registration FIRST_LOOK (pocket.sight.registration)", "§2.3, arm J2");
    if (kind === "ONE_ROLL") throw new Step7PartNotBuiltError("the registration ONE_ROLL (pocket.sight.registration)", "§2.9, arm J10");
    const parts: readonly (readonly [keyof SightTunables, string])[] = [
      ["alarm", "§2.3"],
      ["sidestep", "§2.4"],
      ["slide", "§2.5"],
      ["tieBreak", "§2.5"],
      ["stepUpSizing", "§2.6"],
      ["contactChoice", "§2.7"],
      ["signs", "§2.8"],
    ];
    for (const [leaf, section] of parts) {
      if (sight[leaf] !== undefined) throw new Step7PartNotBuiltError(`pocket.sight.${leaf}`, section);
    }
  }
  if (feel !== undefined) {
    if (feel.guess !== "TRUTH") throw new Step7PartNotBuiltError("his guess (pocket.feel.guess POCKET_FEEL)", "§2.12");
    if (feel.boxFeel !== "TRUTH") throw new Step7PartNotBuiltError("his feel for the tackle box (pocket.feel.boxFeel FEEL)", "§2.13");
    if (feel.hemmed !== undefined) throw new Step7PartNotBuiltError("the hemmed-in pick (pocket.feel.hemmed)", "§2.14");
    if (feel.grounding !== undefined) throw new Step7PartNotBuiltError("the grounding answer (pocket.feel.grounding)", "§2.15");
  }
}

// --- one look, as pure arithmetic --------------------------------------------------------------

/** Where a look sees him come from: §4.0's from-class, or BEHIND for a man who came round behind him. */
export type LookFrom = "FRONT" | "SIDE" | "BEHIND";
/** The two labels a look is drawn on. */
export type LookLabel = "sense" | "return";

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
      testsAttrs: [ATTR.awareness],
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

/** A registered man's grade: the first registering look's band (or EARLY for a bull rusher's window). */
export type SightGrade = "EARLY" | "LATE";

/** What a reader asks of his sight (the book answers it; a test may hand in its own). */
export interface SightView {
  /** Whether he has registered this man now: by a look or his push window, and not since come round behind unregistered. */
  sees(rusher: PlayerId): boolean;
  /** The grade he registered this man with (the first registering look's), `undefined` before any. */
  gradeOf(rusher: PlayerId): SightGrade | undefined;
}

/** What `sightReadsOf` reads on one tick in the pocket. */
export interface SightReadsArgs<T extends ArrivalClock> {
  readonly tunables: Tunables;
  readonly registration: LooksRegistration;
  /** `pocket.forcing`: the LATE read penalty needs a threat that sets must act, which only `PER_RUSHER` has. */
  readonly forcing: PocketForcing;
  readonly tick: number;
  /** The tick's threat list, as `POCKET_STATUS` read it (the list must act reads after the reads). */
  readonly threats: readonly T[];
  readonly sight: SightView;
  /** Must act stood when the last tick ended, so this tick is not must act's own tick. */
  readonly mustActStood: boolean;
  /** The status the tick published. */
  readonly published: PocketStatusRung;
  /** The counter and band-floor inputs that status was set from (`TickStatusInputs`). */
  readonly statusInputs: TickStatusInputs;
}

/** What the readers read on one tick under the book, all of it known before the reads. */
export interface SightReads<T extends ArrivalClock> {
  /** The tick's threats he has registered, in list order. */
  readonly registered: readonly T[];
  /** Must act's first minimum (`mustActThreat`): the nearest registered threat's time to arrival, `undefined` when he has registered none. */
  readonly minTtaRegistered: number | undefined;
  /**
   * The threat that sets must act by the half second: the nearest registered threat within
   * `arrival.collapsingWithinSeconds` (one already arrived among them), ties in the grid's order
   * (`nearestThreat`); `undefined` when none is, so must act stands, if at all, by an arrival he did
   * not register or by the count.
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
 *    shed takes its own, `sim/contactTick.ts`).
 *  - The LATE read penalty (ADR:793; AM-20 `latePenalty`), CHOSEN as read here: on must act's own tick
 *    (must act did not stand when the last tick ended, under `PER_RUSHER`), when the threat that sets
 *    it is LATE, his read capacity is `latePenalty.readCapacityDelta` lower (one read), through the
 *    pocket's own read-penalty mechanism. None when an EARLY man sets it, when only an arrival he did
 *    not register or the count sets it, on the later ticks it stands, or when the threat that sets it
 *    after a shed is one only the rebuild sees (`sim/contactTick.ts`): that tick's reads are already
 *    spent, and on the next tick must act stood when the last tick ended, so it never carries one.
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
  const minTtaRegistered = minTimeToArrival(registered, tick);
  const setter = nearestThreat(
    registered.filter((t) => timeToArrival(t, tick) <= tunables.arrival.collapsingWithinSeconds),
    tunables.arrival.simultaneousArrivalPriority,
  );
  const mustActsTick = args.forcing === "PER_RUSHER" && !args.mustActStood;
  const lateDelta = mustActsTick && setter !== undefined && sight.gradeOf(setter.rusher) === "LATE" ? registration.latePenalty.readCapacityDelta : 0;
  const readStatus =
    registration.readPenalty === "REGISTERED_ONLY"
      ? pocketStatusFor(tunables, args.statusInputs.highest, args.statusInputs.previousBands, minTtaRegistered)
      : args.published;
  const noDesperationThrow = registration.never === "LITERAL" && args.threats.some((t) => t.etaTick <= tick && !sight.sees(t.rusher));
  return { registered, minTtaRegistered, setter, lateDelta, readStatus, noDesperationThrow };
}

// --- the book: his sight, rusher by rusher -----------------------------------------------------

/** What he knows of one rusher (AM-4 `rule.looks.rusherNotRecord`: sight belongs to the rusher, not to a threat record). */
interface RusherSight {
  registered: boolean;
  grade: SightGrade | undefined;
  registeredTick: number | undefined;
  looks: number;
  lastLookTick: number | undefined;
  /** He came round behind him: every later look carries the BEHIND term. */
  behind: boolean;
}

/** What the book is built from, once a play. */
export interface SightBookArgs {
  readonly tunables: Tunables;
  readonly registration: LooksRegistration;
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
 * position label (ADR-096's standing ruling, nothing by position).
 */
export class SightBook implements SightView {
  private readonly men = new Map<string, RusherSight>();
  private readonly declared: ReadonlySet<string>;
  private created: RushThreat[] = [];
  private createdTick: number | undefined;

  constructor(private readonly args: SightBookArgs) {
    this.declared = new Set(args.defense.rush.flatMap((r) => (r.alignment === undefined ? [] : [String(r.rusher)])));
  }

  private man(rusher: PlayerId): RusherSight {
    const key = String(rusher);
    let s = this.men.get(key);
    if (s === undefined) {
      s = { registered: false, grade: undefined, registeredTick: undefined, looks: 0, lastLookTick: undefined, behind: false };
      this.men.set(key, s);
    }
    return s;
  }

  /** Whether a look has registered him (or his push window), and he has not since come round behind unregistered. */
  isRegistered(rusher: PlayerId): boolean {
    return this.men.get(String(rusher))?.registered === true;
  }

  /** His grade: the first registering look's band, kept after a return; `undefined` before any. */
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

  /** The from-class a look reads: BEHIND once he came round behind, else §4.0's by approach and the declared alignment. */
  private fromOfThreat(t: RushThreat, s: RusherSight): LookFrom {
    if (!this.declared.has(String(t.rusher))) {
      throw new Error(`@ff/engine: a look at ${String(t.rusher)}, whose alignment the card does not declare (step-7 plan §2.1: no step-7 rule reads a position label)`);
    }
    if (s.behind) return "BEHIND";
    if (t.approach === undefined) throw new Error(`@ff/engine: a look at ${String(t.rusher)}, whose threat carries no approach`);
    return fromOf(t.approach, t.alignment);
  }

  private look(t: RushThreat, tick: number, label: LookLabel): void {
    const s = this.man(t.rusher);
    if (s.lastLookTick !== undefined && Math.abs(s.lastLookTick - tick) < TICK_EPSILON) return;
    if (t.etaTick <= tick + TICK_EPSILON) return;
    const look = drawLook({
      tunables: this.args.tunables,
      registration: this.args.registration,
      qb: this.args.qb,
      rusher: t.rusher,
      from: this.fromOfThreat(t, s),
      tick,
      etaTick: t.etaTick,
      label,
      sightRng: this.args.sightRng,
      defense: this.args.defense,
    });
    s.looks += 1;
    s.lastLookTick = tick;
    this.args.log.pocketSense(look.check);
    if (look.registers) this.register(s, look.check.band === "EARLY" ? "EARLY" : "LATE", tick);
  }

  private register(s: RusherSight, band: SightGrade, tick: number): void {
    s.registered = true;
    if (s.grade === undefined) s.grade = band;
    if (s.registeredTick === undefined) s.registeredTick = tick;
  }

  /** The snap looks, at t0.0, for every threat on the list at the snap, nearest first (AM-4 `rule.looks.snap`). */
  snapLooks(threats: readonly RushThreat[]): void {
    for (const t of [...threats].sort(byNearest(SNAP_LOOK_TICK))) this.look(t, SNAP_LOOK_TICK, "sense");
  }

  /** The top-of-tick looks: each live man not yet registered whose arrival is still ahead, nearest first (AM-4 `rule.looks.ticks`). */
  topOfTickLooks(tick: number, threats: readonly RushThreat[]): void {
    const due = threats.filter((t) => !this.isRegistered(t.rusher) && t.etaTick > tick + TICK_EPSILON);
    for (const t of due.sort(byNearest(tick))) this.look(t, tick, "sense");
  }

  /**
   * A threat the line battle of `tick` created (not a record that replaced his live one, and not one
   * the clock retired at once): a beat look for him unless he is registered, drawn after the line
   * battle (`beatLooks`).
   */
  noteCreation(threat: RushThreat, tick: number): void {
    if (this.createdTick !== undefined && Math.abs(this.createdTick - tick) >= TICK_EPSILON) {
      throw new Error("@ff/engine: a beat look left over from an earlier line battle");
    }
    this.createdTick = tick;
    if (this.isRegistered(threat.rusher)) return;
    this.created.push(threat);
  }

  /** The line battle's beat looks, in the order of his remaining time and then the rusher's id (plan §2's tick order, step 2). */
  beatLooks(tick: number): void {
    const created = this.created;
    this.created = [];
    this.createdTick = undefined;
    for (const t of created.sort(byNearest(tick))) this.look(t, tick, "sense");
  }

  /** A bull rusher's registration at his push window's first report: EARLY, with no look and no die (AM-4 `noLook.PUSH`). */
  registerPush(rusher: PlayerId, tick: number): void {
    const s = this.man(rusher);
    if (s.registered) return;
    this.register(s, "EARLY", tick);
  }

  /**
   * Men who came round behind him at a move on `tick` (a step-up under an ARC man): each is
   * unregistered, every later look of his carries BEHIND, and he gets one `:return` look now on his
   * new remaining time unless he had a look on this tick already (AM-4 `rule.looks.return`). Each
   * comes with his threat after the move's delays, or none when the clock retired it (no look then).
   */
  cameRoundBehind(tick: number, men: readonly { readonly rusher: PlayerId; readonly threat: RushThreat | undefined }[]): void {
    for (const { rusher } of men) {
      const s = this.man(rusher);
      s.registered = false;
      s.behind = true;
    }
    const live = men.flatMap((m) => (m.threat === undefined ? [] : [m.threat]));
    for (const t of live.sort(byNearest(tick))) this.look(t, tick, "return");
  }
}
