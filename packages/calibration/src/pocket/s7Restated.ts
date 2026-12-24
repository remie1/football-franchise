/**
 * ADR-089 step 7: CALIBRATION'S OWN RESTATEMENTS OF THE ENGINE'S STEP-7 FUNCTIONS (step-7 plan §3.2,
 * "The restatements" and "The X3 shadow reader"; G2-02, D-b; measurement M4 and V-03, D-g; R49).
 *
 * A calibration reader may not call an engine function outside ADR-012's named surface, so each step-7
 * function a reader must recompute is restated here in calibration's own code, as `clocks.ts` restates
 * the engine's band lookup. This file holds the first half's two: the look margin and band (plan §2.1;
 * AM-4 `rule.margin`), which M7 by looks (`m7Sight.ts`, which re-exports them) and X3 (`s7X3.ts`) read,
 * and the look scheduler (AM-4 `rule.looks`), which X3 reads. The second half's two join them (plan
 * §2.12, §2.14), each with its grid: his guess's E (`feelMissOf`, with its own frozen z literals, the
 * same values as the engine's `FEEL_Z`, and AM-21's miss sizes), with the readers of his guess in whole
 * tenths the hold row and the bail read (`guessTenthsOf`, `guessWithinOf`, `guessKeyOf`); and the
 * hemmed-in option (`hemmedRankingOf`, AM-21's filed appeals as its own literals), which the rows
 * read each `:hemmed` CHECK's option through (D-r).
 *
 * **The tie to the engine.** A function with a closed input grid is digested over its whole grid twice:
 * here, from these functions, by `test/pocketS7Parity.test.ts`, and in the engine, from its own
 * functions, by `engine/test/feelDigest.test.ts`. Each test pins the same digest literal beside the same
 * line count, so a drift fails the side that drifted, and no calibration test imports an engine function
 * outside ADR-012's named surface or reads engine source. The look scheduler has no closed input grid
 * (its inputs are a play's threats, path and reads), so it is tied, once J0 plays after the lift and FL3,
 * by X3 on every J0 play and by the fixture test in `test/pocketS7Parity.test.ts`, which plays a game
 * under J0's overlay and holds every look this scheduler gives to the CHECK drawn (rusher, tick, label
 * and count).
 *
 * **The digest form** (CHOSEN, plan §3.2): FNV-1a over the text's UTF-16 code units, printed `fnv1a:`
 * and eight hex digits, as `golden.ts`'s `fnv1a` computes it. The text is one line a point, each ended
 * by a newline: the point's inputs in the grid's order, then its outputs, whole numbers in base ten and
 * band and option names as written, joined by commas; the points run in that order, the last input
 * fastest. Each package carries its own copy of the hash, asserts the digest of one short fixed string
 * (the grid's first line), feeds the text to the hash in chunks, never whole, and pins its line count
 * beside its digest, so the two packages cannot pass on different tables.
 *
 * **E's grid** (`FEEL_GRID`; CHOSEN, plan §3.2): his Pocket Feel 0 to 99 and the face of the `:feel` die 1
 * to 100, the last fastest; the output E, his miss in percent, a whole number, at AM-21's filed sizes (0.33
 * at 30, 0.25 at 50, 0.10 at 70; one curve, so it is not written on the lines). A line reads `pocketFeel,
 * face,E`, as `0,1,-85`; 100 x 100 = 10,000 lines. **The hemmed-in ranking's grid** (`HEMMED_GRID`; CHOSEN,
 * plan §3.2): what he feels, OUTSIDE then INSIDE, and his decision making, Pocket Feel and Discipline each 0
 * to 99, the last fastest; the output the three options in rank order, of which the `:hemmed` band takes
 * the first, second or third. A line reads `felt,decisionMaking,pocketFeel,discipline,first,second,third`,
 * as `OUTSIDE,0,0,0,THROWAWAY,DRILL,LANE`; 2 x 100 x 100 x 100 = 2,000,000 lines. Neither is read from the
 * engine: this file's literals are its own, and each package pins the one digest literal in its own test.
 *
 * **The look margin and band's grid** (`LOOK_GRID`; CHOSEN, plan §3.2): his awareness 0 to 99, the
 * pocketAwareness trait `off` then `on`, the from-class FRONT, SIDE, BEHIND, his remaining time r10 0 to
 * 120 in whole tenths (twice the play's last tick, 6.0 s), and the face 1 to 100; the outputs, the margin
 * and the band; at a test target of 50 for every point (one value, so it is not written on the lines; the
 * target is an input, as the overlay gives it in play). A line reads `awareness,off|on,FROM,r10,face,
 * margin,band`, as `0,off,FRONT,0,1,-9,MISSED`; 100 x 2 x 3 x 121 x 100 = 7,260,000 lines.
 *
 * **Check A** (contracts-guardian, `check2/guardian5.md`): the margin and the band read his remaining time
 * only as r10, a whole number of tenths (AM-4: "the arithmetic is in whole tenths"; EARLY's "more than
 * 0.5 s left" is r10 above 5). The engine's look rounds `(etaTick - tick) x 10` to a whole number before
 * either is computed, and every tick and every etaTick is already held to tenths (plan §3.2 cites each
 * rule that holds them), so the rounding only clears floating error and the r10 grid holds what the
 * engine reads. INFERRED from those rules: a drawn look has r10 from 1 (his arrival must be ahead of the
 * look) to 60 (no live etaTick passes the clock's last tick); X3 holds every look it restates inside the
 * grid and counts a fault otherwise, so a look outside it cannot pass unseen.
 *
 * **Check B**: the target enters the margin once, subtracted, and the band reads only the margin's sign
 * and r10, so one test target exercises the margin and the band at every target. X3 on J0 reads the
 * filed target from J0's overlay and holds each CHECK's target to it.
 *
 * **The look scheduler** (`lookScheduleOf`, under the registration by looks, LOOKS; AM-4 `rule.looks`),
 * restated from the stream's facts, as the engine's sight book draws them at its seams:
 *
 *  - **the snap looks**, at t0.0, after the threats published before the first TICK: each live threat,
 *    nearest first;
 *  - **the top-of-tick looks**, right after each TICK: each live man not registered whose arrival is
 *    still ahead, nearest first; none once he has escaped (`QB_PURSUIT`, after which every threat is
 *    RESET and the line battle stops);
 *  - **the beat looks**, after the tick's line battle: each threat the tick created (a TRAVELLING for a
 *    man with no live threat, read with the publications of his that follow it at once in the stream: the
 *    DELAYED a slide before his beat owed him, and a RESET when the clock retires it), unless the clock
 *    retired it at once or he is registered; drawn before anything later on the tick, nearest first by
 *    his threat as created;
 *  - **a bull rusher's push window** (AM-4 `noLook.PUSH`; shape S only): he is registered EARLY with no look before his
 *    first threat is created, when the overlay carries the window, that threat is PUSH from a won rep,
 *    and it is created at least one tick step after the play's first tick (its beat tick, so the
 *    window's beaten tick falls in the play, as `resolve/beatClock.ts`'s `pushWindowTicks` keeps it);
 *  - **the returns** (AM-4 `rule.looks.return`): at a STEP_UP decision, each man whose live threat is ARC
 *    with his arrival still ahead of the tick, read before the step-up's walk; at a won dodge (the
 *    `arrival_contest` on `:dodge`, QB_DODGES), that man. Each is unregistered, comes from BEHIND from
 *    then on, and after the move's publications (the walk; the dodge's DELAYED and a RESET by the clock)
 *    gets one `:return` look on his threat as it then stands;
 *  - **every look** is skipped when he had a look on its tick already or his arrival is not ahead of it
 *    (`etaTick` at most the tick); its from-class is BEHIND once he came round behind, else §4.0's by his
 *    threat's approach and alignment (`fromOfApproach`); a look registers him when its restated band is
 *    EARLY or LATE; nearest first is by r10, then the rusher's id (AM-4 `rule.looks.orderWithinTick`).
 *
 * The scheduler reads the play's TICKs, its RUSH_THREATs, its STEP_UP decisions, its dodges and its
 * QB_PURSUIT, the quarterback's awareness and trait (through the registry, Iron Rule 5), and the
 * overlay's clock, push window and look target (`lookScheduleInputsOf`). It never reads
 * `PLAY_START.defense`, the call as played with its disguise and the rush the call shows, which no look
 * reads (X3, A46); `test/pocketS7Restated.test.ts` holds that. The one thing it takes from a drawn look is
 * the die's face, which only the engine's PRNG draws: whether a look registers him, and so whether he is
 * looked at again, turns on it. No die is drawn here and nothing is graded.
 */
import { getAttr, TRAIT_REGISTRY_V1, traitId, type MatchEventEnvelope, type PlayerState, type RushAlignment } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { fromOfApproach } from "./approach.js";
import { registryAttr } from "./freeRun.js";

/** Where a look sees him come from: §4.0's from-class, or BEHIND once he came round behind. */
export type LookFrom = "FRONT" | "SIDE" | "BEHIND";
/** The labels a look is drawn on (`sight/t<tick>/<rusherId>:sense` or `:return`, and under the distance build `:felt`). */
export type LookLabel = "sense" | "return" | "felt";
/** P13's bands. */
export type LookBand = "EARLY" | "LATE" | "MISSED";

// --- the look margin and band (AM-4 `rule.margin`) ------------------------------------------------------

/**
 * AM-4's look terms (CHOSEN, filed in AM-4 `rule.margin`), calibration's own literals: the from term,
 * the closeness term `perStep x (steps - g)` with g his remaining tenths rounded up to `gridTenths`, EARLY
 * with more than `lateWithinTenths` tenths left, and looks every `stepTenths` tenths.
 */
export const LOOK_CONSTANTS = Object.freeze({
  fromTerm: Object.freeze({ FRONT: 20, SIDE: 0, BEHIND: -30 }),
  closeness: Object.freeze({ perStep: 2, steps: 10, gridTenths: 5 }),
  lateWithinTenths: 5,
  stepTenths: 5,
});

/** AM-4's look modifier (CHOSEN, filed in AM-4 `rule.margin`): awareness/5, rounded as the five-point modifier rounds, and the trait's 10. */
export const LOOK_MODIFIER = Object.freeze({ awarenessDivisor: 5, traitBonus: 10 });

/** His look modifier: awareness/5 (`Math.round`) and 10 with the pocketAwareness trait. */
export function lookModifierOf(awareness: number, trait: boolean): number {
  return Math.round(awareness / LOOK_MODIFIER.awarenessDivisor) + (trait ? LOOK_MODIFIER.traitBonus : 0);
}

/** The closeness term at his remaining tenths (AM-4 `rule.margin.closeness.integerForm`: 2 x (10 - g)). */
export function lookClosenessOf(r10: number): number {
  const c = LOOK_CONSTANTS.closeness;
  return c.perStep * (c.steps - Math.ceil(r10 / c.gridTenths) * c.gridTenths);
}

/** A look's margin (AM-4 `rule.margin`): the face, his modifier, the from term and the closeness term, less the target. */
export function lookMarginOf(face: number, modifier: number, from: LookFrom, r10: number, target: number): number {
  return face + modifier + LOOK_CONSTANTS.fromTerm[from] + lookClosenessOf(r10) - target;
}

/** A look's band from its margin and his remaining tenths: MISSED below 0, EARLY above half a second, LATE within it. */
export function lookBandOf(margin: number, r10: number): LookBand {
  if (margin < 0) return "MISSED";
  return r10 > LOOK_CONSTANTS.lateWithinTenths ? "EARLY" : "LATE";
}

/** One point of the look's input grid: his awareness, the trait, the from-class, his remaining tenths and the face. */
export interface LookPoint {
  readonly awareness: number;
  readonly trait: boolean;
  readonly from: LookFrom;
  readonly r10: number;
  readonly face: number;
}

/** A look at one point and target: its margin and band, from the point's five inputs and the target alone. */
export function lookAt(p: LookPoint, target: number): { readonly margin: number; readonly band: LookBand } {
  const margin = lookMarginOf(p.face, lookModifierOf(p.awareness, p.trait), p.from, p.r10, target);
  return { margin, band: lookBandOf(margin, p.r10) };
}

/** The look grid's bounds (CHOSEN, plan §3.2), in its line order. */
export const LOOK_GRID = Object.freeze({
  awareness: Object.freeze({ min: 0, max: 99 }),
  trait: Object.freeze([false, true] as const),
  from: Object.freeze(["FRONT", "SIDE", "BEHIND"] as const),
  r10: Object.freeze({ min: 0, max: 120 }),
  face: Object.freeze({ min: 1, max: 100 }),
  /** The test target, one value for every point. */
  target: 50,
});

/** Whether a point lies inside `LOOK_GRID` (whole numbers in its ranges), so the pinned digest covers it. */
export function inLookGrid(p: LookPoint): boolean {
  const whole = (v: number, r: { readonly min: number; readonly max: number }): boolean => Number.isInteger(v) && v >= r.min && v <= r.max;
  return whole(p.awareness, LOOK_GRID.awareness) && whole(p.r10, LOOK_GRID.r10) && whole(p.face, LOOK_GRID.face) && LOOK_GRID.from.includes(p.from);
}

/** His remaining time in whole tenths of a second; every tick and etaTick is held to tenths, so the rounding only clears floating error. */
export function remainingTenths(etaTick: number, tick: number): number {
  return Math.round((etaTick - tick) * 10);
}

/**
 * The from-class a look's roll names (its modifier `from FRONT (look)`, which `s7Stream.ts`'s `lookFromOf`
 * reads): a roll's modifiers leave out a term of 0, so a class whose from term is 0 (SIDE) is named by
 * none, and `undefined` is what the stream shows for it.
 */
export function fromNamedOnRoll(from: LookFrom): LookFrom | undefined {
  return LOOK_CONSTANTS.fromTerm[from] === 0 ? undefined : from;
}

/**
 * The from-class a look's roll was drawn at, read back from what it names (`fromNamedOnRoll`'s inverse):
 * a roll that names a class was drawn at it, and a roll that names none was drawn at the one class whose
 * from term is 0, SIDE (R14 stream-1). It throws when that reading is not one class: when no class or two
 * classes leave a roll unnamed (a from term of 0 moved to FRONT or BEHIND, or SIDE's moved off 0), a
 * reader could no longer tell the class from the roll, so it fails rather than guess.
 */
export function fromReadOnRoll(named: LookFrom | undefined): LookFrom {
  const read = LOOK_GRID.from.filter((c) => fromNamedOnRoll(c) === named);
  if (read.length !== 1) {
    const what = named === undefined ? "no from-class" : `from ${named}`;
    throw new Error(`fromReadOnRoll: a roll naming ${what} reads back as ${read.length === 0 ? "no class" : read.join(" or ")}: only the one class whose from term is 0 (SIDE) may go unnamed`);
  }
  return read[0]!;
}

// --- the look scheduler's inputs ------------------------------------------------------------------------

/** One fact the scheduler reads, in stream order, with its event's index in the play's slice and the tick it falls on. */
export type LookFact =
  | { readonly kind: "TICK"; readonly index: number; readonly tick: number }
  | {
      readonly kind: "THREAT";
      readonly index: number;
      readonly tick: number;
      readonly rusher: string;
      readonly state: string;
      readonly etaTick: number;
      readonly approach: string | undefined;
      readonly alignment: string | undefined;
      readonly origin: string | undefined;
    }
  | { readonly kind: "STEP_UP"; readonly index: number; readonly tick: number }
  | { readonly kind: "DODGE"; readonly index: number; readonly tick: number; readonly rusher: string; readonly won: boolean }
  | { readonly kind: "PURSUIT"; readonly index: number; readonly tick: number }
  | { readonly kind: "PLACES"; readonly index: number; readonly tick: number; readonly engaged: readonly { readonly rusher: string; readonly feltSeconds: number }[] };

/** Everything the look scheduler and the margin read for one play. Plain data. */
export interface LookScheduleInputs {
  readonly playId: string;
  readonly quarterback: string;
  /** His awareness rating (registry id `awareness`) and whether he has the pocketAwareness trait. */
  readonly awareness: number;
  readonly trait: boolean;
  /** The overlay's registration kind (`pocket.sight.registration.kind`); the scheduler restates LOOKS. */
  readonly registration: string | undefined;
  /** The overlay's look target under LOOKS. */
  readonly target: number | undefined;
  readonly firstTick: number;
  readonly tickStepSeconds: number;
  /** The overlay carries the push window (`passRush.beatClock.pushWindow`). */
  readonly pushWindow: boolean;
  readonly facts: readonly LookFact[];
  /**
   * Distance build only (absent on every other tree). What the scheduler takes as published by a drawn look, as it takes
   * the face: the cone's penalty on the roll (where the quarterback's eyes are is not restated) and, for a `:felt` look,
   * the from-class its roll names (no threat states a blocked man's alignment). Neither reads the call.
   */
  readonly drawn?: ReadonlyMap<string, { readonly cone: number; readonly named: LookFrom | undefined }>;
  /** Pressure by distance (`pocket.places.pressure`): the men in their blocks get `:felt` looks. */
  readonly felt?: boolean;
  /** The cone's two penalty lines (`pocket.sight.cone`) and his pocketFeel, to hold a published penalty to the rule's values. */
  readonly cone?: { readonly free: ConeLineFacts; readonly blocked: ConeLineFacts; readonly pocketFeel: number };
}

/** One straight line of the cone's penalty. */
export interface ConeLineFacts {
  readonly base: number;
  readonly perPoint: number;
}

/** The penalties the cone rule allows a look (`sim/cone.ts`, restated): the whole of `max(0, round(base - perPoint x pocketFeel))`, or half on a MIDDLE read; 0 names no modifier. */
export function conePenaltiesOf(line: ConeLineFacts, pocketFeel: number): readonly number[] {
  const p = Math.max(0, roundHalfAway(line.base - line.perPoint * pocketFeel));
  return [p, Math.round(p / 2)];
}

const AWARENESS = registryAttr("awareness");
const POCKET_FEEL = registryAttr("pocketFeel");
const TRAIT_NAME = "pocketAwareness";
if (TRAIT_REGISTRY_V1[TRAIT_NAME] === undefined) throw new Error(`s7Restated: "${TRAIT_NAME}" is not a trait of TRAIT_REGISTRY_V1`);
const POCKET_AWARENESS = traitId(TRAIT_NAME) as unknown as string;

type Rec = Readonly<Record<string, unknown>>;
const obj = (v: unknown): Rec | undefined => (typeof v === "object" && v !== null ? (v as Rec) : undefined);
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const num = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

/** The last path segment of a roll label (`.../t1.5/de1:dodge` gives `de1:dodge`). */
const lastSegment = (label: string): string => label.slice(label.lastIndexOf("/") + 1);

/**
 * One play's scheduler inputs (`events` is its slice, PLAY_START first): the facts in stream order, the
 * quarterback's ratings from `players`, and the overlay's dials from `tunables` (the arm's own, K14). Of
 * PLAY_START it reads the play's id and `offense.quarterback` only, never `defense`.
 */
export function lookScheduleInputsOf(events: readonly MatchEventEnvelope[], players: ReadonlyMap<string, PlayerState>, tunables: Tunables): LookScheduleInputs {
  const start = events.find((e) => e.event.type === "PLAY_START");
  if (start === undefined) throw new Error("s7Restated: a play with no PLAY_START");
  const playId = String((start.event as { readonly playId?: unknown }).playId ?? "");
  const offense = obj(obj((start.event as { readonly payload?: unknown }).payload)?.["offense"]);
  const quarterback = str(offense?.["quarterback"]) ?? "";
  const qb = players.get(quarterback);
  if (qb === undefined) throw new Error(`s7Restated: ${playId}: quarterback ${quarterback} is not on the snapshot`);
  const facts: LookFact[] = [];
  let tick = 0;
  const feltOn = tunables.pocket.places?.pressure !== undefined;
  const coneRules = tunables.pocket.sight?.cone;
  const drawn = new Map<string, { cone: number; named: LookFrom | undefined }>();
  events.forEach(({ event }, index) => {
    const e = event as { readonly type: string; readonly payload?: unknown };
    const p = obj(e.payload) ?? {};
    switch (e.type) {
      case "TICK":
        tick = num(p["tick"]) ?? tick;
        facts.push({ kind: "TICK", index, tick });
        return;
      case "RUSH_THREAT":
        facts.push({
          kind: "THREAT",
          index,
          tick,
          rusher: str(p["rusher"]) ?? "",
          state: str(p["state"]) ?? "",
          etaTick: num(p["etaTick"]) ?? Number.NaN,
          approach: str(p["approach"]),
          alignment: str(p["alignment"]),
          origin: str(p["origin"]),
        });
        return;
      case "QB_DECISION":
        if (p["choice"] === "STEP_UP") facts.push({ kind: "STEP_UP", index, tick });
        return;
      case "QB_PURSUIT":
        facts.push({ kind: "PURSUIT", index, tick });
        return;
      case "POCKET_PLACES": {
        if (!feltOn) return;
        const rushers = Array.isArray(p["rushers"]) ? (p["rushers"] as readonly unknown[]).map(obj) : [];
        const engaged = rushers.filter((r) => r?.["state"] === "ENGAGED").map((r) => ({ rusher: str(r?.["rusher"]) ?? "", feltSeconds: num(r?.["feltSeconds"]) ?? Number.NaN }));
        facts.push({ kind: "PLACES", index, tick: num(p["seconds"]) ?? tick, engaged });
        return;
      }
      case "CHECK": {
        if (p["checkKind"] === "pocket_sense" && (feltOn || coneRules !== undefined)) {
          const seg = lastSegment(str(obj(p["roll"])?.["rngLabel"]) ?? "");
          const colon = seg.lastIndexOf(":");
          const modifiers = Array.isArray(obj(p["roll"])?.["modifiers"]) ? (obj(p["roll"])!["modifiers"] as readonly unknown[]).map(obj) : [];
          const named = modifiers.map((m) => /^from (FRONT|SIDE|BEHIND) \(/.exec(str(m?.["source"]) ?? "")?.[1]).find((x) => x !== undefined) as LookFrom | undefined;
          const cone = -(num(modifiers.find((m) => m?.["source"] === "cone (look)")?.["value"]) ?? 0) + 0;
          drawn.set(lookKeyOf(seg.slice(0, colon), tick, seg.slice(colon + 1) as LookLabel), { cone, named });
          return;
        }
        if (p["checkKind"] !== "arrival_contest") return;
        const seg = lastSegment(str(obj(p["roll"])?.["rngLabel"]) ?? "");
        if (!seg.endsWith(":dodge") || seg.length <= ":dodge".length) return;
        facts.push({ kind: "DODGE", index, tick, rusher: seg.slice(0, -":dodge".length), won: p["band"] === "QB_DODGES" });
        return;
      }
      default:
        return;
    }
  });
  const registration = tunables.pocket.sight?.registration;
  return {
    playId,
    quarterback,
    awareness: getAttr(qb.attributes.values, AWARENESS),
    trait: qb.attributes.traits.has(POCKET_AWARENESS),
    registration: registration?.kind,
    target: registration?.kind === "LOOKS" ? registration.target : undefined,
    firstTick: tunables.clock.firstTick,
    tickStepSeconds: tunables.clock.tickStepSeconds,
    pushWindow: tunables.passRush.beatClock?.pushWindow !== undefined,
    facts,
    ...(feltOn || coneRules !== undefined ? { drawn } : {}),
    ...(feltOn ? { felt: true } : {}),
    ...(coneRules === undefined ? {} : { cone: { free: coneRules.free, blocked: coneRules.blocked, pocketFeel: getAttr(qb.attributes.values, POCKET_FEEL) } }),
  };
}

// --- the look scheduler ---------------------------------------------------------------------------------

/** Why a look falls where it does: the snap, the top of a tick, a creation's beat, a return. */
export type LookCause = "SNAP" | "TICK" | "BEAT" | "RETURN" | "FELT";

/** One look the scheduler gives, with its restated inputs, and its margin and band at the drawn face. */
export interface ScheduledLook {
  readonly tick: number;
  readonly rusher: string;
  readonly label: LookLabel;
  readonly by: LookCause;
  readonly from: LookFrom;
  readonly r10: number;
  /** The drawn look's face at this look's key, `undefined` when no drawn look has it (the look then registers no one). */
  readonly face: number | undefined;
  readonly margin: number | undefined;
  readonly band: LookBand | undefined;
  /** The cone's penalty on this look, as published; absent when 0. */
  readonly cone?: number;
}

/** The drawn look's face at a key (rusher, tick, label), or `undefined` when none was drawn there. */
export type FaceOf = (rusher: string, tick: number, label: LookLabel) => number | undefined;

/** A look's key as the stream writes its fork: `<rusher>@t<tick>:<label>`. */
export function lookKeyOf(rusher: string, tick: number, label: LookLabel): string {
  return `${rusher}@t${tick.toFixed(1)}:${label}`;
}

/** A tolerance for comparing ticks (every tick is a tenth). */
const TICK_EPSILON = 1e-9;

interface LiveThreat {
  readonly etaTick: number;
  readonly approach: string | undefined;
  readonly alignment: string | undefined;
}

interface ManSight {
  live: LiveThreat | undefined;
  registered: boolean;
  behind: boolean;
  lastLookTick: number | undefined;
  /** His first threat has been published (his push window, if any, is read there). */
  published: boolean;
}

const APPROACHES = new Set(["FREE", "ARC", "THROUGH", "PUSH"]);

/** §4.0's from-class of a live threat (`fromOfApproach`), for a look at a man who has not come round behind. */
function fromOfThreat(rusher: string, t: LiveThreat): LookFrom {
  if (t.approach === undefined || !APPROACHES.has(t.approach)) throw new Error(`s7Restated: a look at ${rusher}, whose threat carries approach ${String(t.approach)}`);
  if (t.alignment !== "EDGE" && t.alignment !== "INTERIOR") throw new Error(`s7Restated: a look at ${rusher}, whose threat carries alignment ${String(t.alignment)}`);
  return fromOfApproach(t.approach as "FREE" | "ARC" | "THROUGH" | "PUSH", t.alignment as RushAlignment);
}

/**
 * The looks one play draws under LOOKS, in the order the engine draws them, from `inputs` alone and each
 * drawn look's face (`faceOf`). See the header for the rule, seam by seam.
 */
export function lookScheduleOf(inputs: LookScheduleInputs, faceOf: FaceOf): ScheduledLook[] {
  if (inputs.registration !== "LOOKS" || inputs.target === undefined) {
    throw new Error(`s7Restated: the look scheduler restates the registration by looks (LOOKS), not ${String(inputs.registration)}`);
  }
  const target = inputs.target;
  const facts = inputs.facts;
  const men = new Map<string, ManSight>();
  const man = (rusher: string): ManSight => {
    let s = men.get(rusher);
    if (s === undefined) {
      s = { live: undefined, registered: false, behind: false, lastLookTick: undefined, published: false };
      men.set(rusher, s);
    }
    return s;
  };
  const out: ScheduledLook[] = [];
  const nearest =
    (tick: number) =>
    (a: { readonly rusher: string; readonly live: LiveThreat }, b: { readonly rusher: string; readonly live: LiveThreat }): number =>
      remainingTenths(a.live.etaTick, tick) - remainingTenths(b.live.etaTick, tick) || a.rusher.localeCompare(b.rusher);

  const look = (rusher: string, live: LiveThreat, tick: number, label: LookLabel, by: LookCause): void => {
    const s = man(rusher);
    if (s.lastLookTick !== undefined && Math.abs(s.lastLookTick - tick) < TICK_EPSILON) return;
    if (live.etaTick <= tick + TICK_EPSILON) return;
    const from = s.behind ? "BEHIND" : fromOfThreat(rusher, live);
    const r10 = remainingTenths(live.etaTick, tick);
    const face = faceOf(rusher, tick, label);
    const cone = inputs.drawn?.get(lookKeyOf(rusher, tick, label))?.cone ?? 0;
    // A flat modifier off the die is the same margin as that much more on the target.
    const at = face === undefined ? undefined : lookAt({ awareness: inputs.awareness, trait: inputs.trait, from, r10, face }, target + cone);
    s.lastLookTick = tick;
    out.push({ tick, rusher, label, by, from, r10, face, margin: at?.margin, band: at?.band, ...(cone === 0 ? {} : { cone }) });
    if (at !== undefined && at.band !== "MISSED") s.registered = true;
  };

  const liveMen = (): { rusher: string; live: LiveThreat }[] => [...men].flatMap(([rusher, s]) => (s.live === undefined ? [] : [{ rusher, live: s.live }]));
  const apply = (f: Extract<LookFact, { kind: "THREAT" }>): void => {
    const s = man(f.rusher);
    s.live = f.state === "RESET" ? undefined : { etaTick: f.etaTick, approach: f.approach, alignment: f.alignment };
  };
  /** The THREAT facts of `rusher` (any rusher when `undefined`) that follow fact `i` at once in the stream (adjacent event indexes): applied, and the last one's position returned. */
  const applyFollowing = (i: number, rusher: string | undefined): number => {
    let j = i;
    for (;;) {
      const next = facts[j + 1];
      if (next === undefined || next.kind !== "THREAT" || next.index !== facts[j]!.index + 1 || (rusher !== undefined && next.rusher !== rusher)) return j;
      apply(next);
      j += 1;
    }
  };

  let snapDone = false;
  let scrambling = false;
  let beatTick: number | undefined;
  let beatDue: { rusher: string; live: LiveThreat }[] = [];
  const snap = (): void => {
    if (snapDone) return;
    snapDone = true;
    for (const m of liveMen().sort(nearest(0))) look(m.rusher, m.live, 0, "sense", "SNAP");
  };
  const flushBeat = (): void => {
    if (beatTick === undefined) return;
    const tick = beatTick;
    const due = beatDue;
    beatTick = undefined;
    beatDue = [];
    for (const m of due.sort(nearest(tick))) look(m.rusher, m.live, tick, "sense", "BEAT");
  };
  const cameRoundBehind = (tick: number, rushers: readonly string[]): void => {
    for (const r of rushers) {
      const s = man(r);
      s.registered = false;
      s.behind = true;
    }
    const live = rushers.flatMap((r) => {
      const s = man(r);
      return s.live === undefined ? [] : [{ rusher: r, live: s.live }];
    });
    for (const m of live.sort(nearest(tick))) look(m.rusher, m.live, tick, "return", "RETURN");
  };

  for (let i = 0; i < facts.length; i += 1) {
    const f = facts[i]!;
    switch (f.kind) {
      case "TICK": {
        snap();
        flushBeat();
        if (scrambling) break;
        const due = liveMen().filter((m) => !man(m.rusher).registered && m.live.etaTick > f.tick + TICK_EPSILON);
        for (const m of due.sort(nearest(f.tick))) look(m.rusher, m.live, f.tick, "sense", "TICK");
        break;
      }
      case "THREAT": {
        const s = man(f.rusher);
        const creation = f.state === "TRAVELLING" && s.live === undefined;
        apply(f);
        if (!snapDone) {
          s.published = true;
          break;
        }
        if (!creation) break;
        i = applyFollowing(i, f.rusher);
        if (!s.published) {
          s.published = true;
          // Shape S's push window (`inputs.pushWindow`); on shape L there is none (ruling of 2026-12-18 12:40:33Z): he is looked for like any rusher.
          const pushed =
            inputs.pushWindow &&
            f.approach === "PUSH" &&
            f.origin === "WON_REP" &&
            f.tick - inputs.tickStepSeconds >= inputs.firstTick - TICK_EPSILON;
          if (pushed) s.registered = true;
        }
        if (s.live === undefined || s.registered) break;
        if (beatTick !== undefined && Math.abs(beatTick - f.tick) >= TICK_EPSILON) flushBeat();
        beatTick = f.tick;
        beatDue.push({ rusher: f.rusher, live: s.live });
        break;
      }
      case "STEP_UP": {
        snap();
        flushBeat();
        const round = liveMen()
          .filter((m) => m.live.approach === "ARC" && m.live.etaTick > f.tick)
          .map((m) => m.rusher);
        i = applyFollowing(i, undefined);
        cameRoundBehind(f.tick, round);
        break;
      }
      case "DODGE": {
        snap();
        flushBeat();
        i = applyFollowing(i, f.rusher);
        if (f.won) cameRoundBehind(f.tick, [f.rusher]);
        break;
      }
      case "PURSUIT":
        scrambling = true;
        break;
      // Distance build (P28b): the tick's `:felt` looks, after its top-of-tick looks and before its frame (which names the
      // men in their blocks and their felt seconds): each not yet registered, nearest felt time first, then the id. A man
      // with a live threat is not in his block for this rule, though the frame may draw him there. The snap's frame has none.
      case "PLACES": {
        if (scrambling || f.tick < inputs.firstTick - TICK_EPSILON) break;
        const due = f.engaged.filter((m) => !man(m.rusher).registered && man(m.rusher).live === undefined);
        due.sort((a, b) => remainingTenths(a.feltSeconds, 0) - remainingTenths(b.feltSeconds, 0) || a.rusher.localeCompare(b.rusher));
        for (const m of due) {
          const key = lookKeyOf(m.rusher, f.tick, "felt");
          const face = faceOf(m.rusher, f.tick, "felt");
          const info = inputs.drawn?.get(key);
          const from = info === undefined ? "SIDE" : fromReadOnRoll(info.named);
          const cone = info?.cone ?? 0;
          const r10 = remainingTenths(Number((f.tick + m.feltSeconds).toFixed(1)), f.tick);
          const at = face === undefined ? undefined : lookAt({ awareness: inputs.awareness, trait: inputs.trait, from, r10, face }, target + cone);
          out.push({ tick: f.tick, rusher: m.rusher, label: "felt", by: "FELT", from, r10, face, margin: at?.margin, band: at?.band, ...(cone === 0 ? {} : { cone }) });
          if (at !== undefined && at.band !== "MISSED") man(m.rusher).registered = true;
        }
        break;
      }
    }
  }
  snap();
  flushBeat();
  return out;
}

// --- his guess's E (AM-21 `guess`, `missSizes`; plan §2.12) -----------------------------------------------

/** The faces of the guess's die, 1 to 100. */
export const FEEL_FACES = 100;

/**
 * z for each face f, 1 to 100: the standard normal quantile of (f - 0.5) / 100, frozen as literals,
 * calibration's own copy of the values the engine freezes (plan §2.12; each the double nearest the
 * quantile, in the shortest text that reads back to it). Face f is at index f - 1; z of face 101 - f is
 * exactly minus z of face f. The tie to the engine's table is E's digest over its grid, pinned in each
 * package's own test, not a shared import.
 */
export const FEEL_Z: readonly number[] = Object.freeze([
  -2.575829303548901, -2.1700903775845606, -1.9599639845400543, -1.8119106729525978, -1.6953977102721363,
  -1.5981931399228175, -1.5141018876192838, -1.439531470938456, -1.3722038089987258, -1.3105791121681287,
  -1.2535654384704507, -1.200358858030859, -1.150349380376008, -1.1030625561995975, -1.0581216176847767,
  -1.0152220332170279, -0.9741138770593093, -0.9345892910734801, -0.8964733640019161, -0.8596173642419116,
  -0.8238936303385573, -0.7891916526582223, -0.7554150263604693, -0.7224790519280626, -0.6903088239330339,
  -0.6588376927361878, -0.6280060144375696, -0.5977601260424784, -0.5680514983389827, -0.5388360302784502,
  -0.5100734569685947, -0.4817268495847303, -0.4537621901698794, -0.42614800784127815, -0.39885506564233675,
  -0.37185608938507464, -0.3451255314704723, -0.31863936396437514, -0.2923748962268042, -0.266310613204095,
  -0.24042603114230796, -0.2147015680017445, -0.1891184262727925, -0.16365848623314128, -0.13830420796140452,
  -0.11303854064456513, -0.08784483789587173, -0.06270677794321379, -0.0376082876612559, -0.012533469508069264,
  0.012533469508069264, 0.0376082876612559, 0.06270677794321379, 0.08784483789587173, 0.11303854064456513,
  0.13830420796140452, 0.16365848623314128, 0.1891184262727925, 0.2147015680017445, 0.24042603114230796,
  0.266310613204095, 0.2923748962268042, 0.31863936396437514, 0.3451255314704723, 0.37185608938507464,
  0.39885506564233675, 0.42614800784127815, 0.4537621901698794, 0.4817268495847303, 0.5100734569685947,
  0.5388360302784502, 0.5680514983389827, 0.5977601260424784, 0.6280060144375696, 0.6588376927361878,
  0.6903088239330339, 0.7224790519280626, 0.7554150263604693, 0.7891916526582223, 0.8238936303385573,
  0.8596173642419116, 0.8964733640019161, 0.9345892910734801, 0.9741138770593093, 1.0152220332170279,
  1.0581216176847767, 1.1030625561995975, 1.150349380376008, 1.200358858030859, 1.2535654384704507,
  1.3105791121681287, 1.3722038089987258, 1.439531470938456, 1.5141018876192838, 1.5981931399228175,
  1.6953977102721363, 1.8119106729525978, 1.9599639845400543, 2.1700903775845606, 2.575829303548901,
]);

/** AM-21's miss sizes by Pocket Feel (CHOSEN, `missSizes`; the sizes read as the spread of his miss): 0.33 at 30, 0.25 at 50, 0.10 at 70. */
export const FEEL_MISS_SIZES = Object.freeze({ at30: 0.33, at50: 0.25, at70: 0.1 });

/**
 * His miss size s by Pocket Feel: held at 0.33 at 30 and below and at 0.10 at 70 and above, straight lines
 * between, each written `at30 + (at50 - at30) x (rating - 30) / 20` and `at50 + (at70 - at50) x (rating -
 * 50) / 20`, in that order of operations (the engine writes the same, so the floats agree).
 */
export function feelSizeOf(pocketFeel: number, curve: { readonly at30: number; readonly at50: number; readonly at70: number } = FEEL_MISS_SIZES): number {
  if (pocketFeel <= 30) return curve.at30;
  if (pocketFeel < 50) return curve.at30 + ((curve.at50 - curve.at30) * (pocketFeel - 30)) / 20;
  if (pocketFeel < 70) return curve.at50 + ((curve.at70 - curve.at50) * (pocketFeel - 50)) / 20;
  return curve.at70;
}

/** Rounds to the nearest whole number, halves away from zero (never -0). */
export function roundHalfAway(x: number): number {
  const r = x < 0 ? -Math.round(-x) : Math.round(x);
  return r === 0 ? 0 : r;
}

/** E, his miss in percent for one man, from his Pocket Feel and the `:feel` die's face 1 to 100: `roundHalfAway(100 x s x z)`, multiplied left to right. A whole number. */
export function feelMissOf(pocketFeel: number, face: number, curve?: { readonly at30: number; readonly at50: number; readonly at70: number }): number {
  const z = FEEL_Z[face - 1];
  if (!Number.isInteger(face) || z === undefined) throw new Error(`feelMissOf: the guess's die shows ${String(face)}, not a face 1 to ${String(FEEL_FACES)}`);
  return roundHalfAway(100 * feelSizeOf(pocketFeel, curve) * z);
}

/** P22's band for his miss: LONG above 0 (he thinks he has more time than he has), SHORT below 0, EXACT at 0. */
export function feelBandOf(miss: number): "LONG" | "SHORT" | "EXACT" {
  if (miss > 0) return "LONG";
  return miss < 0 ? "SHORT" : "EXACT";
}

/** E's grid (CHOSEN, plan §3.2): Pocket Feel 0 to 99, then the face 1 to 100, the last fastest; 100 x 100 = 10,000 lines. */
export const FEEL_GRID = Object.freeze({ pocketFeel: Object.freeze({ min: 0, max: 99 }), face: Object.freeze({ min: 1, max: FEEL_FACES }) });

// --- his guess, read in whole tenths (plan §2.12), restated for the rows -------------------------------------

/** AM-21's reading of the tick (`rule.answers.guessTick`): TO_THE_TENTH is the filed one (CHOSEN), AT_MOST_HALF the other. */
export type GuessReading = "TO_THE_TENTH" | "AT_MOST_HALF";

/** `floor(n / 100)` for a whole number n, exact for negative n too. */
export function floorDiv100(n: number): number {
  if (!Number.isInteger(n)) throw new Error(`floorDiv100: ${String(n)} is not a whole number`);
  return (n - (((n % 100) + 100) % 100)) / 100;
}

/** t10 x (100 + E): his guess in hundredths of a tenth. A whole number. */
export function guessProductOf(t10: number, miss: number): number {
  return t10 * (100 + miss);
}

/** His guess in whole tenths, the nearest tenth, half up: g10 = floor((t10 x (100 + E) + 50) / 100). */
export function guessTenthsOf(t10: number, miss: number): number {
  return floorDiv100(guessProductOf(t10, miss) + 50);
}

/**
 * Whether his guess is within `boundTenths` (the integer test, never a float): g10 <= bound under
 * TO_THE_TENTH; t10 x (100 + E) <= 100 x bound under AT_MOST_HALF.
 */
export function guessWithinOf(reading: GuessReading, t10: number, miss: number, boundTenths: number): boolean {
  return reading === "TO_THE_TENTH" ? guessTenthsOf(t10, miss) <= boundTenths : guessProductOf(t10, miss) <= 100 * boundTenths;
}

/** What orders men by his guess, the smallest first: g10 under TO_THE_TENTH, the product itself under AT_MOST_HALF. */
export function guessKeyOf(reading: GuessReading, t10: number, miss: number): number {
  return reading === "TO_THE_TENTH" ? guessTenthsOf(t10, miss) : guessProductOf(t10, miss);
}

// --- the hemmed-in option (AM-21 `hemmed`; plan §2.14, D-r) -----------------------------------------------

/** The hemmed-in pick's four options. */
export type HemmedOption = "THROWAWAY" | "LANE" | "DRILL" | "FORCE";
/** What he feels at the hemmed-in pick: the `:box` CHECK's band, or INSIDE where none was drawn (the truth). */
export type BoxFeelBand = "OUTSIDE" | "INSIDE";

/** The ratings the hemmed-in ranking reads, each through the registry. */
export interface HemmedRatings {
  readonly decisionMaking: number;
  readonly pocketFeel: number;
  readonly discipline: number;
}

/**
 * AM-21's filed appeals (CHOSEN, `hemmed`), calibration's own literals, each an `appealFrom` spec at
 * urgency 0: a base and one rating term, `Math.round((rating - 70) / divisor)` (70 is `appealBaseline`).
 * Feeling OUTSIDE: THROWAWAY 68 + decision making/4, LANE 55 + pocket feel/2, DRILL 38 + decision
 * making/4; feeling INSIDE: DRILL 55 + decision making/2, LANE 55 + pocket feel/2, FORCE 35 - discipline/2
 * (a divisor of -2). Each list is in the declared order, which breaks ties.
 */
export const HEMMED_APPEALS = Object.freeze({
  baseline: 70,
  OUTSIDE: Object.freeze([
    Object.freeze({ option: "THROWAWAY" as const, base: 68, rating: "decisionMaking" as const, divisor: 4 }),
    Object.freeze({ option: "LANE" as const, base: 55, rating: "pocketFeel" as const, divisor: 2 }),
    Object.freeze({ option: "DRILL" as const, base: 38, rating: "decisionMaking" as const, divisor: 4 }),
  ]),
  INSIDE: Object.freeze([
    Object.freeze({ option: "DRILL" as const, base: 55, rating: "decisionMaking" as const, divisor: 2 }),
    Object.freeze({ option: "LANE" as const, base: 55, rating: "pocketFeel" as const, divisor: 2 }),
    Object.freeze({ option: "FORCE" as const, base: 35, rating: "discipline" as const, divisor: -2 }),
  ]),
});

/** One option's appeal at his ratings: the base plus `Math.round((rating - 70) / divisor)`. */
export function hemmedAppealOf(spec: (typeof HEMMED_APPEALS.OUTSIDE)[number] | (typeof HEMMED_APPEALS.INSIDE)[number], ratings: HemmedRatings): number {
  return spec.base + Math.round((ratings[spec.rating] - HEMMED_APPEALS.baseline) / spec.divisor);
}

/** His ranking at the hemmed-in pick, best first: the list for what he feels, sorted by appeal, ties in the declared order (a stable sort). No die. */
export function hemmedRankingOf(felt: BoxFeelBand, ratings: HemmedRatings): readonly HemmedOption[] {
  return HEMMED_APPEALS[felt]
    .map((spec) => ({ option: spec.option, appeal: hemmedAppealOf(spec, ratings) }))
    .sort((a, b) => b.appeal - a.appeal)
    .map((x) => x.option);
}

/** The `:hemmed` band's rank in the list: SOUND the first option, RUSHED the second, PANICKED the third. */
export const HEMMED_BAND_RANK = Object.freeze({ SOUND: 0, RUSHED: 1, PANICKED: 2 } as const);

/** The option a `:hemmed` CHECK's band takes at his ratings and his feel, or `undefined` for a band that is none of the three. */
export function hemmedOptionOf(band: string | undefined, felt: BoxFeelBand, ratings: HemmedRatings): HemmedOption | undefined {
  const rank = band !== undefined && Object.hasOwn(HEMMED_BAND_RANK, band) ? (HEMMED_BAND_RANK as Readonly<Record<string, number>>)[band] : undefined;
  return rank === undefined ? undefined : hemmedRankingOf(felt, ratings)[rank];
}

/** The hemmed-in ranking's grid (CHOSEN, plan §3.2): what he feels (OUTSIDE, then INSIDE), then decision making, Pocket Feel and Discipline each 0 to 99, the last fastest; 2 x 100 x 100 x 100 = 2,000,000 lines. */
export const HEMMED_GRID = Object.freeze({ felt: Object.freeze(["OUTSIDE", "INSIDE"] as const), rating: Object.freeze({ min: 0, max: 99 }) });
