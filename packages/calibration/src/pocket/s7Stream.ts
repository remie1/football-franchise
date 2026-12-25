/**
 * ADR-089 step 7: THE STREAM'S STEP-7 FACTS, READ ONCE, RUSHER BY RUSHER, FOR EVERY READER (step-7
 * plan §3.2 K2, the first half; AM-4's looks, AM-20's alarm, sidestep, slide and contact choice).
 *
 * Step 7's first half (`pocket.sight`) puts on the stream what no earlier stamp carries: his looks
 * (`pocket_sense` CHECKs, P13, on `sight/t<tick>/<rusherId>:sense` or `:return`, banded EARLY, LATE or
 * MISSED), the alarm's picks (`pocket_movement` on `movement/t<tick>/<rusherId>:alarm`), SIDESTEP (a
 * `QB_DECISION` SIDESTEP, P15, then one `arrival_contest` on `rush/t<tick>/<rusherId>:dodge`, won
 * QB_DODGES with his threat published DELAYED naming the `:dodge` CHECK, lost RUSHER_CONNECTS with his
 * contest after it), SLIDE_POCKET (a `QB_DECISION` with its side, P14), and the contact choice (a
 * `pocket_movement` on `movement/t<tick>/<rusherId>:contact`, then HOLD for FIGHT and his contest,
 * THROWAWAY with a `QB_HIT` ARRIVAL and the POCKET_DURESS throwaway naming the pick, or SIDESTEP). A
 * caught escape's contest (step 6, 2.8) is drawn on the catcher's own `:contest` or `:contest2` fork,
 * as a contact's is, so it is read by its place: the first contest after an escape roll on its tick
 * whose band the arm's table reads as a catch (as `s6Stream.ts` reads it). This
 * module reads them from one play's events in stream order, so every step-7 reader asks the same
 * questions the same way (the engine's shapes: `engine/src/sim/sight.ts`, `sim/passPlay.ts`'s
 * `sidestepAgainst` and `contactSite`).
 *
 * **The second half's facts** (`pocket.feel`; plan §3.2 K2's second half; AM-21; P22, P23, P24), read in
 * the same pass: his guess of each registered man, one `pocket_feel` CHECK on
 * `sight/t<tick>/<rusherId>:feel` (actors the quarterback then the rusher, `margin` his miss E in whole
 * percent, band LONG, SHORT or EXACT, `rollRef` the registering look's `pocket_sense` CHECK, none for a
 * bull rusher: `S7Feel`, and `feelOf` gives a man's); his feel for the box, one `box_feel` CHECK on
 * `movement/t<tick>:box` (band OUTSIDE or INSIDE: `S7Box`; none at the truth, where he feels INSIDE); the
 * hemmed-in pick, one `pocket_movement` CHECK on `movement/t<tick>:hemmed` (SOUND, RUSHED or PANICKED, its
 * `rollRef` that tick's `:box` CHECK when one was drawn), with the response the stream tells (`S7Hemmed`:
 * THROWAWAY, the escape roll of a FORCE, or HOLD for DRILL and LANE, a DRILL showing its
 * `scramble_drill` reps on `movement/t<tick>:drill:<receiverId>` naming the `:hemmed` CHECK, a LANE and
 * a DRILL with no receiver to rep showing none: P24.3, the stream does not tell them apart); and, under
 * the grounding call (CALL), the FOUL, the officials' `official_sees` CHECK and the PENALTY (`S7Foul`,
 * `S7OfficialSees`, `S7Penalty`), each naming the `:hemmed` CHECK. A FOUL belongs to the quarterback and to
 * no rusher; the report reads it by its play. No hemmed-in option is recomputed here: that is the rows'
 * (`s7RowsFeel.ts`), through `s7Restated.ts`'s ranking.
 *
 * Until P13, P14, P15 and P22 are lifted no stream carries them, so every step-7 record is read
 * structurally and only constructed streams reach this module before the lift
 * (`pocketStep7Readers.test.ts`, `pocketStep7Feel.test.ts`; the played readings wait in `pocketStep7Lifted.test.ts`).
 *
 * **Whether he had registered a man at a moment** (FOR CAL-2 (4)(b), rulings F and G) is one reader,
 * `registeredAt`, keyed on the arm's own registration kind (its tunables, K14; never the stamp, never
 * the stream), restated from the stream's `pocket_sense` CHECKs as `engine/src/sim/sight.ts`'s
 * `SightBook` says:
 *
 *  - **A step-up** (both kinds; ADR-089 M.13 R37 item 3): at the STEP_UP decision every ARC man whose
 *    threat is live (not RESET, his arrival after the tick) is read unregistered, published DELAYED
 *    after it or not; only a later look or roll registers him again.
 *  - **LOOKS** (2.1): a look EARLY or LATE registers him at the look; MISSED leaves him as he was. A
 *    `:return` look follows a move that brought him round behind (a step-up under an ARC man, a won
 *    dodge), which unregistered him first. A `:sense` look on a man the reader holds registered says
 *    he came round behind on a move that drew no `:return` (he had a look on that tick already, AM-4
 *    `rule.looks.return`): he is read unregistered from that move (the tick's STEP_UP decision or his
 *    DELAYED naming a `:dodge`), else from just before the look.
 *  - **ONE_ROLL** (2.9, revision 2): a roll EARLY registers him at the roll; LATE registers him at the
 *    roll when it comes within half a second (r10 at most 5, read from his threat as published on the
 *    roll's tick before it: a creation's, a DELAYED after a won dodge or a step-up), else right after
 *    the TICK of his first later tick on which his threat as last published before that TICK is within
 *    half a second (an arrived one included; the engine's `topOfTickLooks`, before the tick's ARRIVED
 *    publications and its status; none while he scrambles); MISSED leaves him unregistered unless a
 *    later roll of his registers him. Under ONE_ROLL a registration after a return sets his grade anew
 *    (late-1); under LOOKS his first registering band is kept.
 *  - **A bull rusher, on shape S only** (AM-4 `noLook.PUSH`; R14 stream-3; on L he is looked for like anyone, ruling of 2026-12-18 12:40:33Z): his push window registers him EARLY with no
 *    look and no CHECK at the window's first report, under both kinds, when the overlay carries the
 *    window (`passRush.beatClock.pushWindow`) and his first publication after the snap is a PUSH threat
 *    from a won rep created at least one tick step after the play's first tick (`pushWindowTickOf`: the
 *    earlier of the window's gaining and beaten ticks that falls in the play, as
 *    `engine/src/resolve/beatClock.ts`'s `pushWindowTicks` keeps them, one step or more before his
 *    creation). The stream carries no record of that report, so the registration is read back from
 *    his threat and stands just after the TICK of the report's tick (the line battle that registers
 *    him comes later on it; no reader asks of a man with no threat). A PUSH threat created on the first
 *    tick gets no window: under LOOKS his beat look registers him as any look does; under ONE_ROLL his
 *    `:sense` on a PUSH threat (the snap's or a creation's not retired at once, his arrival ahead) draws
 *    no roll and no CHECK and registers him EARLY there (`PUSH_SENSE`).
 *  - **FIRST_LOOK** (J2) and a sight block with no registration (J3 to J7 alone, P-18c's tree): every
 *    man counts registered, with no die and no CHECK; the reader draws no grade there.
 *
 * Registration moments are event positions (`index`, a fractional one standing just before an
 * event), so a reader asks "had he registered him just before this event" with the event's own index:
 * a `QB_HIT`, a contest, a pick.
 *
 * No die is drawn and nothing here is graded. On a play whose `PLAY_START.rules` does not read step
 * 7's facts (`readsStep7Facts`: every `legacy` and s1 to s6 play) `readS7Play` returns `undefined`, so
 * a reader that asks it reads every earlier stream as before.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { isPushRep, pushMarginOf } from "./approach.js";
import { beatTickOf, clockOf, shapeSBreakingTime } from "./clocks.js";
import { readsStep7Facts, rulesOnPlayStart } from "./rules.js";
import { escapeBandOutcomeOf } from "./s6Stream.js";
import { fromNamedOnRoll, fromReadOnRoll, guessWithinOf, type GuessReading } from "./s7Restated.js";
import { playsOf } from "./throwClass.js";

/** P13's CHECK kind (the engine's `POCKET_SENSE_KIND`; in contracts' `CheckKind` since 3dfccc1, on a stream only from the lift). */
export const POCKET_SENSE_KIND = "pocket_sense";
/** Restated from `engine/src/sim/sight.ts`'s `LATE_WITHIN_TENTHS`: EARLY is more than half a second left, in whole tenths. */
export const S7_LATE_WITHIN_TENTHS = 5;
/** P22's CHECK kinds (the engine's `POCKET_FEEL_KIND` and `BOX_FEEL_KIND`; in contracts' `CheckKind` since 995805a, on a stream only from the lift). */
export const POCKET_FEEL_KIND = "pocket_feel";
export const BOX_FEEL_KIND = "box_feel";
/** P13's bands. NEVER is no band: it is a contact with no registration (`gradeAt`). */
export const SENSE_BANDS = ["EARLY", "LATE", "MISSED"] as const;
export type SenseBand = (typeof SENSE_BANDS)[number];
/** `felt`: ADR-089 distance build (P28b), a look at a man still in his block (`sight/t<tick>/<rusherId>:felt`). */
export type SenseLabel = "sense" | "return" | "felt";
/** A registered man's grade, or NEVER where he was not registered at that moment (AM-4 `rule.grade.NEVER`). */
export type S7Grade = "EARLY" | "LATE" | "NEVER";

/** His remaining time in whole tenths (`engine/src/sim/sight.ts`'s `remainingTenths`, restated). */
export function remainingTenthsOf(etaTick: number, tick: number): number {
  return Math.round((etaTick - tick) * 10);
}

/**
 * The arm's registration kind, from its own tunables (K14): LOOKS (J1, J0), ONE_ROLL (J10), FIRST_LOOK
 * (J2), NONE (a sight block with no registration), or `undefined` with no sight block at all.
 */
export type RegistrationKind = "LOOKS" | "ONE_ROLL" | "FIRST_LOOK" | "NONE";
export function registrationKindOf(tunables: Tunables): RegistrationKind | undefined {
  const sight = tunables.pocket.sight;
  if (sight === undefined) return undefined;
  const kind = sight.registration?.kind;
  return kind === undefined ? "NONE" : kind;
}

/** Whether the arm's registration rolls a die (LOOKS or ONE_ROLL): only then can a man be unregistered (ruling G). */
export function registrationRolls(tunables: Tunables): boolean {
  const kind = registrationKindOf(tunables);
  return kind === "LOOKS" || kind === "ONE_ROLL";
}

// --- one play's step-7 facts ------------------------------------------------------------------------

/** One look (a `pocket_sense` CHECK). */
export interface S7Look {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly label: SenseLabel;
  /** Distance build, piece C: the penalty its roll's "cone (look)" modifier takes off the die; absent when the roll names none. */
  readonly cone?: number;
  /** A `felt` look only: the seconds he is felt at, from his `POCKET_PLACES` frame of that tick (the first after the look). */
  readonly feltSeconds?: number;
  readonly band: SenseBand;
  readonly margin: number;
  readonly target: number | undefined;
  readonly rngLabel: string;
  /** The die's face (`roll.raw`). */
  readonly face: number | undefined;
  /**
   * The from-class its roll names (the modifier `from FRONT (look)` or `from BEHIND (one roll)`), as the
   * stream carries it: `undefined` when it names none. The engine's roll leaves out a modifier of 0
   * (`compact`), and SIDE's from term is 0, so a SIDE look names no class (R14 stream-1); a reader that
   * needs the class the look was drawn at reads `fromClass`.
   */
  readonly from: "FRONT" | "SIDE" | "BEHIND" | undefined;
  /**
   * The from-class the look was drawn at (`lookFromClassOf`): the class its roll names, else SIDE, the
   * one class whose term is 0 (`s7Restated.ts`'s `fromReadOnRoll`, which fails if that ever changes);
   * `undefined` for a CHECK whose roll carries no modifiers list, and for a roll that names SIDE (its
   * term moved off 0), which X3 counts as a fault of its from-class and M7 as a look it cannot restate.
   */
  readonly fromClass: "FRONT" | "SIDE" | "BEHIND" | undefined;
}

/** The from-class a look's or a roll's named modifier states (`from FRONT (look)`), or `undefined` when none names one. */
export function lookFromOf(roll: unknown): "FRONT" | "SIDE" | "BEHIND" | undefined {
  const mods = obj(roll)?.["modifiers"];
  if (!Array.isArray(mods)) return undefined;
  for (const m of mods as readonly unknown[]) {
    const hit = /^from (FRONT|SIDE|BEHIND) \(/.exec(str(obj(m)?.["source"]) ?? "");
    if (hit !== null) return hit[1] as "FRONT" | "SIDE" | "BEHIND";
  }
  return undefined;
}

/**
 * The from-class a look or one roll was drawn at (R14 stream-1): the class its roll names, else SIDE,
 * whose term of 0 the engine's roll leaves out (`engine/src/rolls.ts`'s `compact`; LOOK_FROM_TERM and
 * ONE_ROLL_TERMS give SIDE 0). `undefined` for a roll with no modifiers list, and for a roll that names
 * a class whose restated term is 0 (SIDE): the stream then says SIDE's term moved off 0, so no class is
 * read at the restated terms, and the readers count the look (X3 as a fault of its from-class, M7 as a
 * look it cannot restate) rather than stop the fold. It throws, through `fromReadOnRoll`, when the
 * restated terms themselves leave no class or two classes unnamed (SIDE's moved off 0, or another's to
 * it), so a changed term cannot be read as the wrong class.
 */
export function lookFromClassOf(roll: unknown): "FRONT" | "SIDE" | "BEHIND" | undefined {
  if (!Array.isArray(obj(roll)?.["modifiers"])) return undefined;
  const named = lookFromOf(roll);
  if (named !== undefined && fromNamedOnRoll(named) === undefined) return undefined;
  return fromReadOnRoll(named);
}

/** Distance build, piece C: the penalty a look's roll carries as its "cone (look)" modifier (a positive number), `undefined` when it names none. */
export function lookConeOf(roll: unknown): number | undefined {
  const mods = obj(roll)?.["modifiers"];
  if (!Array.isArray(mods)) return undefined;
  for (const m of mods as readonly unknown[]) {
    if (obj(m)?.["source"] === "cone (look)") return -(num(obj(m)?.["value"]) ?? 0);
  }
  return undefined;
}

/** The looks with each `felt` one's seconds read from the first `POCKET_PLACES` frame after it (the engine writes the tick's frame right after its felt looks). */
function withFeltSeconds(looks: readonly S7Look[], events: readonly MatchEventEnvelope[]): S7Look[] {
  return looks.map((l) => {
    if (l.label !== "felt") return l;
    for (let i = l.index + 1; i < events.length; i += 1) {
      const e = events[i]!.event as { readonly type: string; readonly payload?: unknown };
      if (e.type !== "POCKET_PLACES") continue;
      const rushers = obj(e.payload)?.["rushers"];
      const man = Array.isArray(rushers) ? (rushers as readonly unknown[]).map(obj).find((r) => r?.["rusher"] === l.rusher) : undefined;
      const seconds = num(man?.["feltSeconds"]);
      return seconds === undefined ? l : { ...l, feltSeconds: seconds };
    }
    return l;
  });
}

/** P22's bands for his guess: LONG when his guess of the time left is longer than the truth (E above 0), SHORT when shorter, EXACT at 0. */
export type FeelBand = "LONG" | "SHORT" | "EXACT";
/** P22's bands for his feel for the tackle box. */
export type BoxBand = "OUTSIDE" | "INSIDE";

/** One guess (a `pocket_feel` CHECK, P22): his miss E for one rusher for the play. */
export interface S7Feel {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly band: FeelBand;
  /** E, his miss in whole percent (`margin`). */
  readonly miss: number;
  readonly rngLabel: string;
  /** The die's face (`roll.raw`). */
  readonly face: number | undefined;
  /** The registering look's `pocket_sense` CHECK, by label; `undefined` for a bull rusher registered with no look. */
  readonly rollRef: string | undefined;
}

/** One feel for the box (a `box_feel` CHECK, P22), on the hemmed-in pick's tick. */
export interface S7Box {
  readonly index: number;
  readonly tick: number;
  readonly band: BoxBand;
  readonly margin: number;
  readonly target: number | undefined;
  readonly rngLabel: string;
  /** The rating the owner's tackle-box answer names, as the CHECK's `testsAttrs` carries it. */
  readonly testsAttrs: readonly string[];
}

/** One drill rep (a `scramble_drill` CHECK): a hemmed-in DRILL's rep names its `:hemmed` CHECK by `rollRef`. */
export interface S7Drill {
  readonly index: number;
  readonly tick: number;
  readonly receiver: string | undefined;
  readonly rngLabel: string;
  readonly band: string | undefined;
  readonly rollRef: string | undefined;
}

/** The hemmed-in pick (a `pocket_movement` CHECK on `movement/t<tick>:hemmed`), with what the stream tells of its option. */
export interface S7Hemmed {
  readonly index: number;
  readonly tick: number;
  /** SOUND takes the ranking's first option, RUSHED the second, PANICKED the third. */
  readonly band: string | undefined;
  readonly rngLabel: string;
  /** Its `rollRef`: that tick's `:box` CHECK when one was drawn, none at the truth (P24). */
  readonly rollRef: string | undefined;
  /** The response after it on its tick (`pickResponseAt`): THROWAWAY, HOLD (DRILL or LANE), or ESCAPE (FORCE). */
  readonly choice: string | undefined;
  /** The `:box` CHECK on its tick (the label with `:box` for `:hemmed`), if one was drawn. */
  readonly box: S7Box | undefined;
  /** The drill reps naming it, in stream order. */
  readonly drills: readonly S7Drill[];
  /** What the stream tells of the option: THROWAWAY, FORCE, DRILL (a rep was drawn), or HOLD_NO_REP (LANE, or a DRILL with no receiver to rep, which the stream does not tell apart). */
  readonly told: "THROWAWAY" | "FORCE" | "DRILL" | "HOLD_NO_REP" | "UNREAD";
}

/** A `FOUL` (P23's grounding, under CALL). */
export interface S7Foul {
  readonly index: number;
  readonly tick: number;
  readonly kind: string;
  readonly player: string;
  readonly team: string;
  readonly yardLine: number | undefined;
  readonly rollRef: string | undefined;
  readonly flagged: boolean | undefined;
}

/** An `official_sees` CHECK (the officials' roll on a committed foul), by the CHECK it names. */
export interface S7OfficialSees {
  readonly index: number;
  readonly tick: number;
  readonly rngLabel: string;
  readonly rollRef: string | undefined;
  readonly band: string | undefined;
}

/** A `PENALTY` on the play. */
export interface S7Penalty {
  readonly index: number;
  readonly tick: number;
  readonly kind: string;
  readonly rollRef: string | undefined;
  readonly outcome: string | undefined;
}

/** A per-rusher pick (`:alarm` or `:contact`), with its response on its tick. */
export interface S7Pick {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly kind: "alarm" | "contact";
  readonly band: string | undefined;
  readonly rngLabel: string;
  /**
   * Its response (`pickResponseAt`): the first `QB_DECISION` after it on its tick (HOLD is FIGHT at a
   * contact), or ESCAPE when its escape roll (a `scramble` CHECK) comes first, as the engine writes an
   * escape (the roll, then QB_PURSUIT, a catch, or HOLD when contained); `undefined` if neither comes
   * before the next pick or the next TICK.
   */
  readonly choice: string | undefined;
}

/** A SIDESTEP's dodge (`arrival_contest` on `:dodge`). */
export interface S7Dodge {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly rngLabel: string;
  readonly band: string | undefined;
  readonly won: boolean;
  /** The pick that chose it: the last `pocket_movement` CHECK before it on its tick (`:alarm`, `:contact`, or must act's own). */
  readonly pickLabel: string | undefined;
  /** A won dodge's delay: the threat's etaTick before it and as published DELAYED naming the dodge. */
  readonly etaBefore: number | undefined;
  readonly etaAfter: number | undefined;
  /** A lost dodge's contest (his `:contest` or `:contest2` after it on its tick): its band. */
  readonly lostContestBand: string | undefined;
}

/** A contact contest (`arrival_contest` on `:contest` or `:contest2`). */
export interface S7Contest {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly rngLabel: string;
  readonly band: string | undefined;
  readonly second: boolean;
  /**
   * The caught escape's contest (step 6, 2.8): the first contest after an escape roll on its tick whose
   * band the arm's table reads as a catch. The engine draws it on the catcher's own `:contest` or
   * `:contest2` fork (`rush/t<tick>/<rusherId>:contest`), so only its place tells it from a contact.
   */
  readonly caughtEscape: boolean;
}

/** An escape roll (a `scramble` CHECK on `movement/t<tick>:scramble`), its band read by the arm's table. */
export interface S7Escape {
  readonly index: number;
  readonly tick: number;
  readonly rngLabel: string;
  readonly band: string | undefined;
  /** The band is a catch by the arm's own table (`escapeBandOutcomeOf`). */
  readonly caught: boolean;
}

/** A `QB_HIT`. */
export interface S7Hit {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly phase: string;
  readonly rollRef: string | undefined;
  readonly seen: boolean | undefined;
  readonly approach: string | undefined;
  readonly from: string | undefined;
}

/** One `RUSH_THREAT` publication. */
export interface S7Threat {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly state: string;
  readonly etaTick: number;
  readonly approach: string | undefined;
  readonly rollRef: string;
  /** `RUSH_THREAT.origin` (WON_REP, UNBLOCKED, PICKUP_LOST, STUNT_LOOPER). */
  readonly origin: string;
}

/** A `QB_DECISION`. */
export interface S7Decision {
  readonly index: number;
  readonly tick: number;
  readonly choice: string;
  readonly direction: string | undefined;
}

/**
 * How a registration step came about: a look or one roll that registered him; a LATE roll's waiting
 * registration at the top of a tick (ONE_ROLL); his push window (`PUSH`, `pushWindowTickOf`); under
 * ONE_ROLL his `:sense` on a PUSH threat the window did not register, which draws no roll and no CHECK
 * (`PUSH_SENSE`, the snap's or a creation's seam); a move that brought him round behind (`MOVE`).
 */
export type RegistrationCause = "LOOK" | "ROLL" | "PENDING_LATE" | "PUSH" | "PUSH_SENSE" | "MOVE";

/** One change of his registration: registered (with a grade) or not, from `index` on. */
export interface RegistrationStep {
  readonly index: number;
  readonly tick: number;
  readonly registered: boolean;
  readonly grade: "EARLY" | "LATE" | undefined;
  readonly cause: RegistrationCause;
  /** The look or roll behind it (its index), if any. */
  readonly look: number | undefined;
}

export interface S7Play {
  readonly playId: string;
  readonly rules: string;
  readonly quarterback: string;
  /** The arm's registration kind (K14). */
  readonly registration: RegistrationKind | undefined;
  /**
   * Orchestrator ruling R10 (ADR-089 step 7): the reading of his guess on an arm whose `pocket.feel.guess` is
   * POCKET_FEEL (AM-21 `guessTick`, TO_THE_TENTH by default), else `undefined`: there must act's registered part
   * reads his guess of a man's time, not the truth (`s7ThreatPartsAt`).
   */
  readonly guess?: GuessReading;
  readonly looks: readonly S7Look[];
  readonly picks: readonly S7Pick[];
  readonly dodges: readonly S7Dodge[];
  readonly contests: readonly S7Contest[];
  readonly hits: readonly S7Hit[];
  readonly threats: readonly S7Threat[];
  readonly decisions: readonly S7Decision[];
  /** Every escape roll, in stream order. */
  readonly escapes: readonly S7Escape[];
  /** Every `pocket_movement` CHECK: its index, tick, label and band (must act's own, the clean pick, the deadline pick, the per-rusher picks). */
  readonly movements: readonly { readonly index: number; readonly tick: number; readonly rngLabel: string; readonly band: string | undefined }[];
  readonly throwaway: { readonly index: number; readonly tick: number; readonly cause: string; readonly rollRef: string | undefined } | undefined;
  /** The second half (`pocket.feel`): every guess, in stream order (at most one a registered rusher a play). */
  readonly feels: readonly S7Feel[];
  /** Every feel for the box (at most one a play). */
  readonly boxes: readonly S7Box[];
  /** Every hemmed-in pick (at most one a play). */
  readonly hemmed: readonly S7Hemmed[];
  /** Every `scramble_drill` CHECK, with the pick it names. */
  readonly drills: readonly S7Drill[];
  /** Every `FOUL`, `official_sees` CHECK and `PENALTY` on the play. */
  readonly fouls: readonly S7Foul[];
  readonly officialSees: readonly S7OfficialSees[];
  readonly penalties: readonly S7Penalty[];
  /** The index and tick of every `TICK` event. */
  readonly tickEvents: readonly { readonly index: number; readonly tick: number }[];
  /** The tick and index of every `POCKET_STATUS` (the moment must act reads the tick on). */
  readonly statuses: readonly { readonly index: number; readonly tick: number; readonly status: string }[];
  /** The index of the first event that leaves the pocket with the ball: a THROW, a THROWAWAY or `QB_PURSUIT` (the play's length when none comes). */
  readonly pocketEnd: number;
  /** The index of the first `QB_PURSUIT` (an escape began), or `undefined` when he never left. */
  readonly pursuitIndex: number | undefined;
  /** Each rusher's registration steps, in stream order (empty where every man counts registered). */
  readonly steps: ReadonlyMap<string, readonly RegistrationStep[]>;
  /** The tick of every event (`ticks[i]` is event `i`'s). */
  readonly ticks: readonly number[];
  readonly endTick: number;
}

type Rec = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null ? (v as Rec) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : v === undefined || v === null ? undefined : String(v));
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);
const TOL = 1e-9;

/** The last path segment of a roll label (`.../t1.5/de1:alarm` gives `de1:alarm`). */
function lastSegment(rngLabel: string): string {
  const i = rngLabel.lastIndexOf("/");
  return i < 0 ? rngLabel : rngLabel.slice(i + 1);
}

/** The rusher a per-rusher label names (`<rusherId>:<suffix>`), or `undefined` when it does not end so. */
export function rusherOfLabel(rngLabel: string, suffix: string): string | undefined {
  const seg = lastSegment(rngLabel);
  const tail = `:${suffix}`;
  return seg.endsWith(tail) && seg.length > tail.length ? seg.slice(0, -tail.length) : undefined;
}

/** Whether a roll label is the hemmed-in pick's (`.../movement/t<tick>:hemmed`; not its `/officials` child). */
export function isHemmedLabel(rngLabel: string): boolean {
  return /\/movement\/t\d+(\.\d+)?:hemmed$/.test(rngLabel);
}

/** The receiver a drill rep's label names (`.../movement/t<tick>:drill:<receiverId>`), or `undefined`. */
export function drillReceiverOfLabel(rngLabel: string): string | undefined {
  const hit = /:drill:([^/]+)$/.exec(rngLabel);
  return hit === null ? undefined : hit[1];
}

/** A step-7 per-rusher pick: the alarm's (`:alarm`) or the contact choice's (`:contact`). */
export type PerRusherPick = "alarm" | "contact";

/**
 * Which per-rusher pick a `pocket_movement` roll label names (`movement/t<tick>/<rusherId>:alarm` or
 * `:contact`), or `undefined` for every other label: must act's own, the clean pick, the deadline
 * pick, and every label of steps 1 to 6.
 */
export function perRusherPickOf(rngLabel: string): PerRusherPick | undefined {
  if (rusherOfLabel(rngLabel, "alarm") !== undefined) return "alarm";
  if (rusherOfLabel(rngLabel, "contact") !== undefined) return "contact";
  return undefined;
}

/**
 * One play's step-7 facts, read with the arm's own tunables (K14), or `undefined` when its
 * `PLAY_START.rules` does not read step 7's facts. `events` is one play's slice, PLAY_START first.
 */
export function readS7Play(events: readonly MatchEventEnvelope[], tunables: Tunables): S7Play | undefined {
  const start = events.find((e) => e.event.type === "PLAY_START");
  const payload = obj(start === undefined ? undefined : (start.event as { readonly payload?: unknown }).payload);
  const rules = rulesOnPlayStart(payload)?.name;
  if (!readsStep7Facts(rules) || payload?.["kind"] !== "PASS_PLAY_V1") return undefined;
  const quarterback = str(obj(payload["offense"])?.["quarterback"]) ?? "";
  const playId = String((start?.event as { readonly playId?: unknown } | undefined)?.playId ?? "");
  const ticks: number[] = [];
  let tick = 0;
  for (const { event } of events) {
    if (event.type === "TICK") tick = event.payload.tick;
    ticks.push(tick);
  }
  const looks: S7Look[] = [];
  const picks: S7Pick[] = [];
  const dodges: S7Dodge[] = [];
  const contests: S7Contest[] = [];
  const hits: S7Hit[] = [];
  const threats: S7Threat[] = [];
  const decisions: S7Decision[] = [];
  const escapes: S7Escape[] = [];
  const movements: { index: number; tick: number; rngLabel: string; band: string | undefined }[] = [];
  const feels: S7Feel[] = [];
  const boxes: S7Box[] = [];
  const hemmedRaw: Omit<S7Hemmed, "box" | "drills" | "told">[] = [];
  const drills: S7Drill[] = [];
  const fouls: S7Foul[] = [];
  const officialSees: S7OfficialSees[] = [];
  const penalties: S7Penalty[] = [];
  const statuses: { index: number; tick: number; status: string }[] = [];
  const tickEvents: { index: number; tick: number }[] = [];
  let pocketEnd = events.length;
  let pursuitIndex: number | undefined;
  let throwaway: S7Play["throwaway"];
  const sameTick = (i: number, j: number): boolean => Math.abs((ticks[i] ?? 0) - (ticks[j] ?? 0)) < TOL;
  events.forEach(({ event }, index) => {
    const t = ticks[index] ?? 0;
    const e = event as { readonly type: string; readonly payload?: unknown };
    const p = obj(e.payload) ?? {};
    switch (e.type) {
      case "CHECK": {
        const kind = str(p["checkKind"]);
        const label = str(obj(p["roll"])?.["rngLabel"]) ?? "";
        const band = str(p["band"]);
        const actors = Array.isArray(p["actors"]) ? (p["actors"] as readonly unknown[]).map(String) : [];
        if (kind === POCKET_SENSE_KIND) {
          const seg = lastSegment(label);
          const look: SenseLabel = seg.endsWith(":return") ? "return" : seg.endsWith(":felt") ? "felt" : "sense";
          const cone = lookConeOf(p["roll"]);
          if (band !== "EARLY" && band !== "LATE" && band !== "MISSED") throw new Error(`readS7Play: ${playId} t${String(t)}: a pocket_sense CHECK with band ${String(band)}`);
          looks.push({
            index,
            tick: t,
            rusher: actors[1] ?? rusherOfLabel(label, look) ?? "",
            label: look,
            ...(cone === undefined ? {} : { cone }),
            band,
            margin: num(p["margin"]) ?? 0,
            target: num(p["target"]),
            rngLabel: label,
            face: num(obj(p["roll"])?.["raw"]),
            from: lookFromOf(p["roll"]),
            fromClass: lookFromClassOf(p["roll"]),
          });
        } else if (kind === POCKET_FEEL_KIND) {
          if (band !== "LONG" && band !== "SHORT" && band !== "EXACT") throw new Error(`readS7Play: ${playId} t${String(t)}: a pocket_feel CHECK with band ${String(band)}`);
          feels.push({
            index,
            tick: t,
            rusher: actors[1] ?? rusherOfLabel(label, "feel") ?? "",
            band,
            miss: num(p["margin"]) ?? 0,
            rngLabel: label,
            face: num(obj(p["roll"])?.["raw"]),
            rollRef: str(p["rollRef"]),
          });
        } else if (kind === BOX_FEEL_KIND) {
          if (band !== "OUTSIDE" && band !== "INSIDE") throw new Error(`readS7Play: ${playId} t${String(t)}: a box_feel CHECK with band ${String(band)}`);
          boxes.push({
            index,
            tick: t,
            band,
            margin: num(p["margin"]) ?? 0,
            target: num(p["target"]),
            rngLabel: label,
            testsAttrs: Array.isArray(p["testsAttrs"]) ? (p["testsAttrs"] as readonly unknown[]).map(String) : [],
          });
        } else if (kind === "scramble_drill") {
          drills.push({ index, tick: t, receiver: drillReceiverOfLabel(label), rngLabel: label, band, rollRef: str(p["rollRef"]) });
        } else if (kind === "official_sees") {
          officialSees.push({ index, tick: t, rngLabel: label, rollRef: str(p["rollRef"]), band });
        } else if (kind === "pocket_movement") {
          movements.push({ index, tick: t, rngLabel: label, band });
          if (isHemmedLabel(label)) hemmedRaw.push({ index, tick: t, band, rngLabel: label, rollRef: str(p["rollRef"]), choice: pickResponseAt(events, index) });
          for (const k of ["alarm", "contact"] as const) {
            const rusher = rusherOfLabel(label, k);
            if (rusher !== undefined) picks.push({ index, tick: t, rusher, kind: k, band, rngLabel: label, choice: pickResponseAt(events, index) });
          }
        } else if (kind === "arrival_contest") {
          const dodger = rusherOfLabel(label, "dodge");
          if (dodger !== undefined) {
            const pick = [...movements].reverse().find((m) => m.index < index && sameTick(m.index, index));
            const before = [...threats].reverse().find((x) => x.rusher === dodger);
            let etaAfter: number | undefined;
            let lostContestBand: string | undefined;
            for (let j = index + 1; j < events.length && events[j]!.event.type !== "TICK"; j++) {
              const x = events[j]!.event as { readonly type: string; readonly payload?: unknown };
              const xp = obj(x.payload) ?? {};
              if (x.type === "RUSH_THREAT" && str(xp["rusher"]) === dodger && xp["state"] === "DELAYED" && xp["rollRef"] === label) etaAfter ??= num(xp["etaTick"]);
              if (x.type === "CHECK" && xp["checkKind"] === "arrival_contest" && lostContestBand === undefined) {
                const l = str(obj(xp["roll"])?.["rngLabel"]) ?? "";
                if (rusherOfLabel(l, "contest") === dodger || rusherOfLabel(l, "contest2") === dodger) lostContestBand = str(xp["band"]) ?? "NONE";
              }
            }
            const won = band === "QB_DODGES";
            dodges.push({ index, tick: t, rusher: dodger, rngLabel: label, band, won, pickLabel: pick?.rngLabel, etaBefore: before?.etaTick, etaAfter: won ? etaAfter : undefined, lostContestBand: won ? undefined : lostContestBand });
          } else {
            const first = rusherOfLabel(label, "contest");
            const second = rusherOfLabel(label, "contest2");
            const roll = [...escapes].reverse().find((r) => r.index < index && sameTick(r.index, index));
            const caughtEscape = roll?.caught === true && !contests.some((c) => c.index > roll.index);
            contests.push({ index, tick: t, rusher: actors[0] ?? first ?? second ?? "", rngLabel: label, band, second: second !== undefined, caughtEscape });
          }
        } else if (kind === "scramble") {
          escapes.push({ index, tick: t, rngLabel: label, band, caught: escapeBandOutcomeOf(tunables, band) === "CAUGHT" });
        }
        return;
      }
      case "QB_HIT":
        hits.push({
          index,
          tick: t,
          rusher: str(p["rusher"]) ?? "",
          phase: str(p["phase"]) ?? "",
          rollRef: str(p["rollRef"]),
          seen: typeof p["seen"] === "boolean" ? p["seen"] : undefined,
          approach: str(p["approach"]),
          from: str(p["from"]),
        });
        return;
      case "RUSH_THREAT":
        threats.push({ index, tick: t, rusher: str(p["rusher"]) ?? "", state: str(p["state"]) ?? "", etaTick: num(p["etaTick"]) ?? Number.NaN, approach: str(p["approach"]), rollRef: str(p["rollRef"]) ?? "", origin: str(p["origin"]) ?? "" });
        return;
      case "QB_DECISION":
        decisions.push({ index, tick: t, choice: str(p["choice"]) ?? "", direction: str(p["direction"]) });
        return;
      case "THROWAWAY":
        throwaway = { index, tick: t, cause: str(p["cause"]) ?? "", rollRef: str(p["rollRef"]) };
        if (index < pocketEnd) pocketEnd = index;
        return;
      case "TICK":
        tickEvents.push({ index, tick: t });
        return;
      case "THROW":
      case "QB_PURSUIT":
        if (index < pocketEnd) pocketEnd = index;
        if (e.type === "QB_PURSUIT") pursuitIndex ??= index;
        return;
      case "POCKET_STATUS":
        statuses.push({ index, tick: t, status: str(p["status"]) ?? "" });
        return;
      case "FOUL":
        fouls.push({ index, tick: t, kind: str(p["kind"]) ?? "", player: str(p["player"]) ?? "", team: str(p["team"]) ?? "", yardLine: num(p["yardLine"]), rollRef: str(p["rollRef"]), flagged: typeof p["flagged"] === "boolean" ? p["flagged"] : undefined });
        return;
      case "PENALTY":
        penalties.push({ index, tick: t, kind: str(p["kind"]) ?? "", rollRef: str(p["rollRef"]), outcome: str(p["outcome"]) });
        return;
      default:
        return;
    }
  });
  const hemmed: S7Hemmed[] = hemmedRaw.map((h) => {
    const boxLabel = h.rngLabel.replace(/:hemmed$/, ":box");
    const reps = drills.filter((d) => d.rollRef === h.rngLabel);
    const told: S7Hemmed["told"] = h.choice === "THROWAWAY" ? "THROWAWAY" : h.choice === "ESCAPE" ? "FORCE" : h.choice === "HOLD" ? (reps.length > 0 ? "DRILL" : "HOLD_NO_REP") : "UNREAD";
    return { ...h, box: boxes.find((b) => b.rngLabel === boxLabel), drills: reps, told };
  });
  const kind = registrationKindOf(tunables);
  const guess = tunables.pocket.feel?.guess === "POCKET_FEEL" ? { guess: (tunables.pocket.feel.guessTick ?? "TO_THE_TENTH") as GuessReading } : {};
  const base = { playId, rules: rules ?? "", quarterback, registration: kind, ...guess, looks: withFeltSeconds(looks, events), picks, dodges, contests, hits, threats, decisions, escapes, movements, throwaway, feels, boxes, hemmed, drills, fouls, officialSees, penalties, statuses, tickEvents, pocketEnd, pursuitIndex, ticks, endTick: ticks[ticks.length - 1] ?? 0 };
  return { ...base, steps: kind === "LOOKS" || kind === "ONE_ROLL" ? registrationSteps(events, base, kind, tunables) : new Map() };
}

/**
 * The response to the `pocket_movement` pick at `index` in one play's `events`: the first `QB_DECISION`
 * after it on its tick (its choice), or ESCAPE when a `scramble` CHECK (the escape roll) comes first;
 * `undefined` when neither comes before the next `pocket_movement` CHECK or the next TICK. Every
 * response the engine plays writes one or the other first (`sim/passPlay.ts`'s `respond`, the contact
 * site and the sidestep): STEP_UP, SLIDE_POCKET, SIDESTEP, THROWAWAY and HOLD (STAND_IN, or FIGHT at a
 * contact) as a decision, ESCAPE as its roll. It reads any stamp's stream.
 */
export function pickResponseAt(events: readonly MatchEventEnvelope[], index: number): string | undefined {
  for (let j = index + 1; j < events.length; j++) {
    const e = events[j]!.event as { readonly type: string; readonly payload?: unknown };
    if (e.type === "TICK") return undefined;
    if (e.type === "QB_DECISION") return str(obj(e.payload)?.["choice"]);
    if (e.type === "CHECK") {
      const kind = obj(e.payload)?.["checkKind"];
      if (kind === "scramble") return "ESCAPE";
      if (kind === "pocket_movement") return undefined;
    }
  }
  return undefined;
}

/** Every step-7 play of a game, each read with the arm's tunables (plays under an earlier stamp left out). */
export function s7PlaysOf(events: readonly MatchEventEnvelope[], tunables: Tunables): readonly S7Play[] {
  return playsOf(events).flatMap((slice) => {
    const p = readS7Play(slice.events, tunables);
    return p === undefined ? [] : [p];
  });
}

// --- registration, restated (FOR CAL-2 (4)(b)) -------------------------------------------------------

type PlayFacts = Omit<S7Play, "steps">;

const round1 = (x: number): number => Number(x.toFixed(1));

/**
 * The tick a bull rusher's push window registers him on (AM-4 `noLook.PUSH`; R14 stream-3), read back
 * from `threat`, his first publication after the snap: when the overlay carries the window
 * (`passRush.beatClock.pushWindow`) and the threat is PUSH from a won rep, the earlier of the window's
 * two ticks that falls in the play, the gaining tick (his creation's tick, the rep's beat, less the
 * window's length) and the beaten tick (less one tick step), as `engine/src/resolve/beatClock.ts`'s
 * `pushWindowTicks` keeps them; the engine's `pushRegistrationTick` takes the same. `undefined` when
 * the window is off, the threat is not a won rep's PUSH, or neither tick falls in the play (a threat
 * created on the play's first tick, or published at the snap): he is then looked for at his creation.
 */
export function pushWindowTickOf(threat: Pick<S7Threat, "tick" | "approach" | "origin">, tunables: Tunables): number | undefined {
  const window = tunables.passRush.beatClock?.pushWindow;
  if (window === undefined || threat.approach !== "PUSH" || threat.origin !== "WON_REP") return undefined;
  const { firstTick, tickStepSeconds } = tunables.clock;
  const kept = [round1(threat.tick - window.lengthSeconds), round1(threat.tick - tickStepSeconds)].filter((t) => t >= firstTick - TOL);
  return kept.length === 0 ? undefined : Math.min(...kept);
}

/**
 * Whether the creation published at event `index` was retired at once: a RESET of his among the
 * `RUSH_THREAT` records of his that follow it straight after in the stream (the clock's retirement of a
 * threat beyond the play's last tick, after the DELAYED a slide owed him), so it never stood on the list:
 * no beat look, no registration and no alarm came of it (R14 stream-5).
 */
export function retiredAtCreation(play: Pick<S7Play, "threats">, index: number): boolean {
  const at = play.threats.findIndex((t) => t.index === index);
  if (at < 0) return false;
  const rusher = play.threats[at]!.rusher;
  for (let j = at + 1; j < play.threats.length; j++) {
    const next = play.threats[j]!;
    if (next.index !== index + (j - at) || next.rusher !== rusher) return false;
    if (next.state === "RESET") return true;
  }
  return false;
}

/** The index of the TICK event of tick `t` in one play's `events`, or `undefined`. */
function tickIndexIn(events: readonly MatchEventEnvelope[], t: number): number | undefined {
  const i = events.findIndex((e) => e.event.type === "TICK" && Math.abs(e.event.payload.tick - t) < TOL);
  return i < 0 ? undefined : i;
}

/**
 * Orchestrator ruling R8 (ADR-089 step 7; AM-4 `noLook.PUSH`; plan §2.12, "for a PUSH, at the push window's
 * first report"): the bull rushers the play published NO `RUSH_THREAT` for, by the tick their push window
 * registers them on. The engine registers a PUSH man at the window's first report whether or not his threat is
 * ever created (the ball may leave first), and draws his `:feel` there with no `rollRef`; the stream carries a
 * threat only for a man whose rep was won in the play, so such a man is read back from his `pass_rush_rep`
 * CHECK: the move the play's `PLAY_START.defense.rush` names is POWER and the rep's margin is in the card's PUSH
 * range (`approach.ts`'s `isPushRep`, the class `m4AlarmMix.ts`'s `pushByRep` reads), and the beat his
 * `pass_rush_beat` CHECK names (the breaking time of its uniform, `clocks.ts`, on the bundle's own dials) falls
 * in the play. His window's first tick is `pushWindowTickOf`'s, from that beat tick. Empty where the arm has no
 * push window. A man with a threat is read from it, as before.
 */
function pushWindowsWithoutThreat(events: readonly MatchEventEnvelope[], play: PlayFacts, tunables: Tunables): ReadonlyMap<string, number> {
  const out = new Map<string, number>();
  const beat = tunables.passRush.beatClock;
  if (beat?.pushWindow === undefined) return out;
  const start = events.find((e) => e.event.type === "PLAY_START");
  const rush = obj(start === undefined ? undefined : (start.event as { readonly payload?: unknown }).payload)?.["defense"];
  const rushers = Array.isArray(obj(rush)?.["rush"]) ? (obj(rush)!["rush"] as readonly unknown[]) : [];
  const moveOf = (r: string): string | undefined => str(obj(rushers.find((x) => str(obj(x)?.["rusher"]) === r))?.["move"]);
  const clock = clockOf(tunables);
  const shape = { theta: beat.thetaSeconds, k: beat.shape, beta: beat.ratingWeight };
  const push = pushMarginOf(tunables);
  const checks = events.flatMap(({ event }) => (event.type === "CHECK" ? [obj((event as { readonly payload?: unknown }).payload) ?? {}] : []));
  for (const rep of checks) {
    if (rep["checkKind"] !== "pass_rush_rep" || !Array.isArray(rep["actors"])) continue;
    const rusher = String((rep["actors"] as readonly unknown[])[0]);
    if (out.has(rusher) || play.threats.some((x) => x.rusher === rusher) || !isPushRep(moveOf(rusher), num(rep["margin"]), push)) continue;
    const label = str(obj(rep["roll"])?.["rngLabel"]);
    const beatCheck = checks.find((c) => c["checkKind"] === "pass_rush_beat" && c["rollRef"] === label && Array.isArray(c["actors"]) && String((c["actors"] as readonly unknown[])[0]) === rusher);
    const u = num(obj(beatCheck?.["roll"])?.["raw"]);
    if (beatCheck === undefined || u === undefined) continue;
    const beatTick = beatTickOf(shapeSBreakingTime(num(rep["margin"])!, u, shape, 0), clock);
    const window = beatTick === undefined ? undefined : pushWindowTickOf({ tick: beatTick, approach: "PUSH", origin: "WON_REP" }, tunables);
    if (window !== undefined) out.set(rusher, window);
  }
  return out;
}

function registrationSteps(events: readonly MatchEventEnvelope[], play: PlayFacts, kind: "LOOKS" | "ONE_ROLL", tunables: Tunables): ReadonlyMap<string, readonly RegistrationStep[]> {
  const steps = new Map<string, RegistrationStep[]>();
  const pending = new Set<string>();
  const latest = new Map<string, S7Threat>();
  const stepsOf = (r: string): RegistrationStep[] => {
    let s = steps.get(r);
    if (s === undefined) {
      s = [];
      steps.set(r, s);
    }
    return s;
  };
  const isRegistered = (r: string): boolean => steps.get(r)?.at(-1)?.registered === true;
  const push = (r: string, step: RegistrationStep): void => {
    stepsOf(r).push(step);
  };
  const lookAt = new Map(play.looks.map((l) => [l.index, l]));
  const threatAt = new Map(play.threats.map((x) => [x.index, x]));
  const stepUps = new Set(play.decisions.filter((x) => x.choice === "STEP_UP").map((x) => x.index));
  // R8: the bull rushers with no threat in the play, registered at their push window's first tick.
  const noThreatWindows = pushWindowsWithoutThreat(events, play, tunables);
  // R9: men unregistered at their move (a STEP_UP decision, or a dodge's DELAYED), their `:return` look to come (or not).
  const movedEarly = new Set<string>();
  /** The move that brought him round behind with no `:return` (a STEP_UP decision, or his DELAYED naming a `:dodge`) after `from`, before `to`. */
  const moveBetween = (r: string, from: number, to: number): number | undefined => {
    const d = play.decisions.find((x) => x.index > from && x.index < to && x.choice === "STEP_UP");
    const w = play.dodges.find((x) => x.rusher === r && x.won && x.index > from && x.index < to);
    const at = [d?.index, w?.index].filter((x): x is number => x !== undefined);
    return at.length === 0 ? undefined : Math.min(...at) + 0.25;
  };
  /**
   * Under ONE_ROLL: each man a LATE roll left pending is registered LATE at the top of the first tick
   * on which his threat on the tick's list is within half a second (an arrived one included), right
   * after its TICK and before anything else on it (the engine's `topOfTickLooks`, which runs on the
   * list built from the publications before the TICK; none while he scrambles, when the list is empty).
   */
  let pursued = false;
  const topOfTick = (index: number, t: number): void => {
    if (kind !== "ONE_ROLL" || pursued) return;
    for (const r of [...pending].sort()) {
      const threat = latest.get(r);
      if (threat === undefined || threat.state === "RESET" || remainingTenthsOf(threat.etaTick, t) > S7_LATE_WITHIN_TENTHS) continue;
      pending.delete(r);
      push(r, { index, tick: t, registered: true, grade: "LATE", cause: "PENDING_LATE", look: undefined });
    }
  };
  // Shape L (owner ruling of 2026-12-18 12:40:33Z): a bull rusher gets no early registration there; the window and the no-roll
  // :sense below are shape S rules, and on L he is registered by a look or a roll like any rusher.
  const shapeS = tunables.passRush.repClock === undefined;
  events.forEach(({ event }, index) => {
    const t = play.ticks[index] ?? 0;
    const type = event.type as string;
    if (type === "QB_PURSUIT") pursued = true;
    if (type === "TICK") {
      for (const [r, w] of [...noThreatWindows].sort()) {
        if (Math.abs(w - t) < TOL && !isRegistered(r)) push(r, { index: index + 0.5, tick: t, registered: true, grade: "EARLY", cause: "PUSH", look: undefined });
      }
      topOfTick(index + 0.5, t);
      return;
    }
    // ADR-089 M.13 R37 item 3: a step-up brings round behind him every ARC man whose threat is live at its
    // decision (not RESET, his arrival after the tick), read before the step-up's own publications, as the
    // engine reads it (`sim/passPlay.ts` `climb`, `roundBehind`, then `SightBook.cameRoundBehind`). The
    // decision is the move: it holds whether or not the man is published DELAYED after it (under the places,
    // or cut to the clock's last tick, or created on this tick, he may not be).
    if (stepUps.has(index)) {
      for (const [r, live] of latest) {
        if (live.state === "RESET" || live.approach !== "ARC" || live.etaTick <= t + TOL) continue;
        pending.delete(r);
        if (!isRegistered(r)) continue;
        movedEarly.add(r);
        push(r, { index: index + 0.25, tick: t, registered: false, grade: undefined, cause: "MOVE", look: undefined });
      }
      return;
    }
    const threat = threatAt.get(index);
    if (threat !== undefined) {
      const before = latest.get(threat.rusher);
      latest.set(threat.rusher, threat);
      const r = threat.rusher;
      // R9 (AM-4 `rule.looks.return`; plan §2.1): a won dodge brings him round behind, and his threat is
      // republished DELAYED right after it. He is unregistered there, whether or not a later look follows
      // (the `:return` look can be left out when he had a look on the tick); only a later `:return` look
      // registers him again. A step-up's move is read at its STEP_UP decision (below), never at a DELAYED.
      if (threat.state === "DELAYED" && isRegistered(r)) {
        const dodge = play.dodges.find((x) => x.rusher === r && x.won && x.index < index && x.rngLabel === threat.rollRef);
        if (dodge !== undefined) {
          pending.delete(r);
          movedEarly.add(r);
          push(r, { index: dodge.index + 0.25, tick: t, registered: false, grade: undefined, cause: "MOVE", look: undefined });
          return;
        }
      }
      // A bull rusher (AM-4 `noLook.PUSH`): his push window registers him EARLY with no CHECK at its first
      // report, read back from his first publication after the snap (stream-3).
      const window = before === undefined && threat.state === "TRAVELLING" ? pushWindowTickOf(threat, tunables) : undefined;
      if (window !== undefined) {
        const at = tickIndexIn(events, window);
        push(r, { index: at === undefined ? index - 0.5 : at + 0.5, tick: window, registered: true, grade: "EARLY", cause: "PUSH", look: undefined });
        return;
      }
      // Under ONE_ROLL his `:sense` on a PUSH threat draws no roll and no CHECK and registers him EARLY
      // there: at the snap, or at a creation that stood (not retired at once), his arrival still ahead.
      const sense = before === undefined || before.state === "RESET";
      if (shapeS && kind === "ONE_ROLL" && sense && threat.state === "TRAVELLING" && threat.approach === "PUSH" && !isRegistered(r) && threat.etaTick > t + TOL && !retiredAtCreation(play, index)) {
        pending.delete(r);
        push(r, { index: index + 0.5, tick: t, registered: true, grade: "EARLY", cause: "PUSH_SENSE", look: undefined });
      }
      return;
    }
    const look = lookAt.get(index);
    if (look === undefined) return;
    const r = look.rusher;
    const was = stepsOf(r).at(-1);
    if (look.label === "return" || was?.registered === true) {
      // He came round behind: unregistered at the move (a `:return` follows its move at once).
      const moved = look.label === "return" ? undefined : moveBetween(r, was?.look ?? was?.index ?? -1, index);
      if (look.label === "return" && movedEarly.delete(r) && !isRegistered(r)) {
        // Unregistered already at his move (R9), so the `:return` look finds him unregistered.
      } else if (isRegistered(r) || look.label === "return") push(r, { index: moved ?? index - 0.5, tick: t, registered: false, grade: undefined, cause: "MOVE", look: undefined });
      pending.delete(r);
    }
    if (look.band === "MISSED") {
      if (kind === "ONE_ROLL") pending.delete(r);
      return;
    }
    if (kind === "ONE_ROLL") pending.delete(r);
    if (look.band === "EARLY") {
      push(r, { index, tick: t, registered: true, grade: "EARLY", cause: kind === "LOOKS" ? "LOOK" : "ROLL", look: index });
      return;
    }
    if (kind === "LOOKS") {
      push(r, { index, tick: t, registered: true, grade: "LATE", cause: "LOOK", look: index });
      return;
    }
    // ONE_ROLL, LATE: now if within half a second on his threat as published on this tick before the roll, else pending.
    const pub = latest.get(r);
    const now = pub !== undefined && Math.abs(pub.tick - t) < TOL && pub.state !== "RESET" && remainingTenthsOf(pub.etaTick, t) <= S7_LATE_WITHIN_TENTHS;
    if (now) push(r, { index, tick: t, registered: true, grade: "LATE", cause: "ROLL", look: index });
    else pending.add(r);
  });
  return steps;
}

/** His registration steps on the play (empty where every man counts registered, or he was never registered). */
export function registrationOf(play: S7Play, rusher: string): readonly RegistrationStep[] {
  return play.steps.get(rusher) ?? [];
}

/** The step in force just before event `index`, if any. */
function stepBefore(play: S7Play, rusher: string, index: number): RegistrationStep | undefined {
  let found: RegistrationStep | undefined;
  for (const s of registrationOf(play, rusher)) {
    if (s.index < index) found = s;
    else break;
  }
  return found;
}

/**
 * Whether he had registered `rusher` just before event `index` (FOR CAL-2 (4)(b)): under LOOKS and
 * ONE_ROLL as the stream's looks and rolls say; under FIRST_LOOK, a block with no registration, and
 * no sight block, every man (ruling G).
 */
export function registeredAt(play: S7Play, rusher: string, index: number): boolean {
  if (play.registration !== "LOOKS" && play.registration !== "ONE_ROLL") return true;
  return stepBefore(play, rusher, index)?.registered === true;
}

/** The live list just before event `index`: each rusher's latest publication before it, RESET removed (an arrived man included). */
export function liveBefore(play: Pick<S7Play, "threats">, index: number): readonly S7Threat[] {
  const latest = new Map<string, S7Threat>();
  for (const x of play.threats) {
    if (x.index >= index) break;
    latest.set(x.rusher, x);
  }
  return [...latest.values()].filter((x) => x.state !== "RESET");
}

/**
 * Must act's threat part on a step-7 stream (`engine/src/resolve/pocket.ts`'s `mustActThreat`), read
 * both ways over `live` (each live man's etaTick, an arrived one included) on tick `t`, with his
 * registration just before event `at`: `registered`, the part as the arm's registration reads it (the
 * nearest man he had registered within C, or any man arrived, who forces him seen or not), which
 * `s2Stream.ts`'s must-act reader takes; and `everyMan`, the part with every man registered (the
 * nearest live man within C). M7 reads a play's first forcing tick as the first status at which
 * `everyMan` holds, and a miss there as `registered` failing (R14 sight-2).
 */
export function s7ThreatPartsAt(play: S7Play, live: readonly { readonly rusher: string; readonly etaTick: number }[], t: number, at: number, C: number): { readonly everyMan: boolean; readonly registered: boolean } {
  let minAll: number | undefined;
  let minRegistered: number | undefined;
  // Orchestrator ruling R10: on an arm whose guess is from pocketFeel must act reads his guess of a man's time
  // (`engine/src/sim/feel.ts`'s `mustActByGuess`: a registered man he guesses within the half second, by the
  // integer test in whole tenths, or any man arrived), not the true time left. E is the man's `:feel` margin
  // (`feelOf`; none drawn reads as the truth, E 0). A bail is a must-act pick the guess sets off while the true
  // time left was more than half a second; it shows in the stream only as the `:movement` CHECK and the `:feel`.
  const guessed = (x: { readonly rusher: string; readonly etaTick: number }): boolean => play.guess !== undefined && guessWithinOf(play.guess, remainingTenthsOf(x.etaTick, t), feelOf(play, x.rusher)?.miss ?? 0, Math.round(C * 10));
  let guessAll = false;
  let guessRegistered = false;
  for (const x of live) {
    const tta = round1(x.etaTick - t);
    if (minAll === undefined || tta < minAll) minAll = tta;
    const registered = registeredAt(play, x.rusher, at);
    if (registered && (minRegistered === undefined || tta < minRegistered)) minRegistered = tta;
    if (play.guess !== undefined && guessed(x)) {
      guessAll = true;
      if (registered) guessRegistered = true;
    }
  }
  const arrived = minAll !== undefined && minAll <= 0;
  if (play.guess !== undefined) return { everyMan: guessAll || arrived, registered: guessRegistered || arrived };
  return { everyMan: minAll !== undefined && minAll <= C, registered: (minRegistered !== undefined && minRegistered <= C) || arrived };
}

/**
 * His grade just before event `index`, as a contact reads it: NEVER when he was not registered then;
 * under LOOKS the first registering band, kept after a return (AM-4's first-look grade); under
 * ONE_ROLL the band of his latest registration (late-1). `undefined` where the registration draws no
 * grade on the stream (FIRST_LOOK, none, no sight block).
 */
export function gradeAt(play: S7Play, rusher: string, index: number): S7Grade | undefined {
  if (play.registration !== "LOOKS" && play.registration !== "ONE_ROLL") return undefined;
  const now = stepBefore(play, rusher, index);
  if (now?.registered !== true) return "NEVER";
  if (play.registration === "ONE_ROLL") return now.grade;
  return registrationOf(play, rusher).find((s) => s.registered && s.index < index)?.grade;
}

/** The look or roll that registered him for the registration in force just before `index` (PUSH and a pending LATE name their cause). */
export function registeredBy(play: S7Play, rusher: string, index: number): { readonly cause: RegistrationCause; readonly look: S7Look | undefined } | undefined {
  const now = stepBefore(play, rusher, index);
  if (now?.registered !== true) return undefined;
  if (now.cause === "PENDING_LATE") {
    const roll = [...play.looks].reverse().find((l) => l.rusher === rusher && l.index < now.index && l.band === "LATE");
    return { cause: now.cause, look: roll };
  }
  return { cause: now.cause, look: now.look === undefined ? undefined : play.looks.find((l) => l.index === now.look) };
}

/** His guess of `rusher` on the play (`S7Feel`), or `undefined` where none was drawn (the guess at the truth, or a man never registered). */
export function feelOf(play: Pick<S7Play, "feels">, rusher: string): S7Feel | undefined {
  return play.feels.find((f) => f.rusher === rusher);
}
