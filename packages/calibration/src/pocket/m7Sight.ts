/**
 * M7, SIGHT'S SIZE (ADR-089 step 0; plan §6.2; ADR-089 §6.0 M7, §4.8).
 *
 * §4.8's `pocket_sense` roll, one per threat when it is created, engine-free and with no die drawn:
 *
 *   margin = d100 + awareness/5 + 10 if he has the Pocket Awareness trait
 *          + from term (FRONT +20, SIDE 0, BEHIND -30) - target
 *
 *   EARLY at 0 or more; LATE from -30 to below 0; NEVER below -30.
 *
 * Its constants are the filed ones (`SIGHT_CONSTANTS`); `awareness/5` rounds as the engine's
 * five-point modifier does (`attrMod`, `contracts/src/registry.ts:43-45`). Awareness is read
 * through the registry id and the trait through `TRAIT_REGISTRY_V1` (Iron Rule 5).
 *
 * **Who rolls:** every threat with a from-class, so a PUSH (always EARLY, no roll) and a BLOCKED man
 * (no roll) are left out (§4.8). BEHIND needs step 7's movement and is never produced on legacy
 * facts (`approach.ts`), so its column is computed at the term but carries no threats.
 *
 * **Over the league's quarterbacks**, two weightings: by threat (each rolling threat of the base
 * season at the play's quarterback, `approach.ts`'s label giving its from-class) and by
 * quarterback (every quarterback who dropped back, once each). For every integer target the exact
 * EARLY, LATE and NEVER shares are summed over the 100 faces; **the target** is the one whose
 * threat-weighted EARLY share over FRONT and SIDE threats is nearest 0.90, the middle of §4.8's
 * 0.85 to 0.95 (ties to the lower target), with the whole band of targets that keep EARLY inside
 * 0.85 to 0.95 printed beside it, and the NEVER share at each.
 *
 * **Step 7: M7 by looks** (AM-4 `rule.M7`, which restates the comparator of `s7.earlyShare`; step-7
 * plan §3.2 K2). Sight is several looks (AM-4), so M7 counts, for each FRONT and SIDE threat (one per
 * rusher per creation; a record that replaces his live one is folded into it), the exact chance over
 * the 100 faces that a look registers him more than half a second out, over the looks he would get to
 * the etaTick published at his creation on the half-second grid (the snap look or the line battle's,
 * then one at the top of each later tick while his remaining time is above 0), each look's margin the
 * face, awareness/5, the trait's 10, the from term and the closeness term `2 x (10 - g)` (g his
 * remaining tenths rounded up to the half second) less the target (`foldM7LooksGame`). The look target
 * is the one nearest 0.90, ties to the lower, with the band that keeps the share in 0.85 to 0.95
 * (`m7LooksTarget`), set on H0's streams, which draw no look. Beside it (`m7LooksSummary`): every split
 * `rule.M7` names (from-class, origin, lead, quarterback, and the creation's moment beside origin), the
 * looks per threat, a return judged on the etaTick at the move with the BEHIND term (apart), the other
 * changes to a threat's etaTick after its creation (apart), and, on a step-7 stream whose registration
 * is LOOKS, the stream's own sight: each creation's grade inside the play, the drawn looks' registrations
 * against their restated chances (each look's margin and band restated, a mismatch a fault), the miss
 * at the first forcing tick and the share of alarms fired before must act (M4's `s7AlarmsOf`). The one
 * roll above stays as it is for J10, at J10's own target (`foldM7Game`, `m7Target`).
 */
import { getAttr, TRAIT_REGISTRY_V1, traitId, type MatchEventEnvelope, type PlayerState, type RushAlignment } from "@ff/contracts";
import type { GameSnapshot, Tunables } from "@ff/engine";
import { approachesOfPlay, fromOfApproach, type FromClass } from "./approach.js";
import { registryAttr } from "./freeRun.js";
import { isMustActPickLabel, s7AlarmsOf } from "./m4AlarmMix.js";
import { playersOfSnapshot } from "./m6Contact.js";
import { LOOK_CONSTANTS, lookBandOf, lookClosenessOf, lookMarginOf } from "./s7Restated.js";
import { liveBefore, readS7Play, registeredAt, registrationOf, remainingTenthsOf, s7ThreatPartsAt, type S7Play } from "./s7Stream.js";
import { playsOf, readDropback } from "./throwClass.js";

export type SenseFrom = "FRONT" | "SIDE" | "BEHIND";
export type Sight = "EARLY" | "LATE" | "NEVER";

/** §4.8's terms (CHOSEN), filed at step 0. */
export const SIGHT_CONSTANTS = Object.freeze({
  "sight.awarenessDivisor": 5,
  "sight.traitBonus": 10,
  "sight.fromTerm": Object.freeze({ FRONT: 20, SIDE: 0, BEHIND: -30 }),
  "sight.lateFloor": -30,
  "sight.earlyShareTarget": Object.freeze({ min: 0.85, max: 0.95, mid: 0.9 }),
});

const AWARENESS = registryAttr("awareness");
const TRAIT_NAME = "pocketAwareness";
if (TRAIT_REGISTRY_V1[TRAIT_NAME] === undefined) throw new Error(`m7: "${TRAIT_NAME}" is not a trait of TRAIT_REGISTRY_V1`);
const POCKET_AWARENESS = traitId(TRAIT_NAME);

export interface SenseRatings {
  readonly awareness: number;
  readonly trait: boolean;
}

export function senseRatingsOf(qb: PlayerState): SenseRatings {
  return { awareness: getAttr(qb.attributes.values, AWARENESS), trait: qb.attributes.traits.has(POCKET_AWARENESS as unknown as string) };
}

/** awareness/5 (rounded as `attrMod`) + the trait's 10. */
export function senseModifier(r: SenseRatings): number {
  return Math.round(r.awareness / SIGHT_CONSTANTS["sight.awarenessDivisor"]) + (r.trait ? SIGHT_CONSTANTS["sight.traitBonus"] : 0);
}

export function sightOf(margin: number): Sight {
  if (margin >= 0) return "EARLY";
  if (margin >= SIGHT_CONSTANTS["sight.lateFloor"]) return "LATE";
  return "NEVER";
}

export interface SightShares {
  readonly EARLY: number;
  readonly LATE: number;
  readonly NEVER: number;
}

/** The exact shares over the 100 faces of the die, for one modifier, from-class and target. */
export function sightShares(modifier: number, from: SenseFrom, target: number): SightShares {
  const counts = { EARLY: 0, LATE: 0, NEVER: 0 };
  const term = SIGHT_CONSTANTS["sight.fromTerm"][from];
  for (let face = 1; face <= 100; face += 1) counts[sightOf(face + modifier + term - target)] += 1;
  return { EARLY: counts.EARLY / 100, LATE: counts.LATE / 100, NEVER: counts.NEVER / 100 };
}

/** A histogram of sense modifiers (modifier -> weight). */
export type ModifierHistogram = Map<number, number>;

export interface M7Fold {
  /** Rolling threats by from-class: modifier histogram at the play's quarterback. */
  byThreat: Record<SenseFrom, ModifierHistogram>;
  /** Each quarterback who dropped back, once. */
  quarterbacks: Map<string, number>;
  pushNoRoll: number;
  blockedNoRoll: number;
}

export function emptyM7Fold(): M7Fold {
  return { byThreat: { FRONT: new Map(), SIDE: new Map(), BEHIND: new Map() }, quarterbacks: new Map(), pushNoRoll: 0, blockedNoRoll: 0 };
}

const bump = (h: ModifierHistogram, k: number, v = 1): void => {
  h.set(k, (h.get(k) ?? 0) + v);
};

export function foldM7Game(fold: M7Fold, events: readonly MatchEventEnvelope[], snapshot: GameSnapshot): void {
  const players = playersOfSnapshot(snapshot);
  for (const play of playsOf(events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    const qb = players.get(d.start.quarterback);
    if (qb === undefined) throw new Error(`m7: ${d.playId}: quarterback ${d.start.quarterback} is not on the snapshot`);
    const mod = senseModifier(senseRatingsOf(qb));
    fold.quarterbacks.set(d.start.quarterback, mod);
    for (const a of approachesOfPlay(play.events).values()) {
      if (a.label.approach === "BLOCKED") {
        fold.blockedNoRoll += 1;
        continue;
      }
      if (a.label.approach === "PUSH") {
        fold.pushNoRoll += 1;
        continue;
      }
      const from = a.label.from;
      if (from === undefined) continue;
      bump(fold.byThreat[from], mod);
    }
  }
}

/** Weighted shares of a histogram at a target. */
export function histogramShares(h: ModifierHistogram, from: SenseFrom, target: number): SightShares & { readonly n: number } {
  let n = 0;
  let early = 0;
  let late = 0;
  let never = 0;
  for (const [mod, w] of h) {
    const s = sightShares(mod, from, target);
    n += w;
    early += w * s.EARLY;
    late += w * s.LATE;
    never += w * s.NEVER;
  }
  return n === 0 ? { n, EARLY: 0, LATE: 0, NEVER: 0 } : { n, EARLY: early / n, LATE: late / n, NEVER: never / n };
}

/** FRONT and SIDE together, threat-weighted. */
export function frontSideEarly(fold: M7Fold, target: number): number {
  const f = histogramShares(fold.byThreat.FRONT, "FRONT", target);
  const s = histogramShares(fold.byThreat.SIDE, "SIDE", target);
  return f.n + s.n === 0 ? 0 : (f.n * f.EARLY + s.n * s.EARLY) / (f.n + s.n);
}

export const M7_TARGET_RANGE = Object.freeze({ min: -50, max: 150 });

export function m7Target(fold: M7Fold): { readonly target: number; readonly early: number; readonly band: { readonly lo: number; readonly hi: number } | undefined } {
  const want = SIGHT_CONSTANTS["sight.earlyShareTarget"];
  let best: { target: number; early: number } | undefined;
  let lo: number | undefined;
  let hi: number | undefined;
  for (let t = M7_TARGET_RANGE.min; t <= M7_TARGET_RANGE.max; t += 1) {
    const early = frontSideEarly(fold, t);
    if (best === undefined || Math.abs(early - want.mid) < Math.abs(best.early - want.mid) - 1e-12) best = { target: t, early };
    if (early >= want.min && early <= want.max) {
      lo ??= t;
      hi = t;
    }
  }
  if (best === undefined) throw new Error("m7: no target");
  return { ...best, band: lo === undefined || hi === undefined ? undefined : { lo, hi } };
}

export function m7Summary(fold: M7Fold): Readonly<Record<string, unknown>> {
  const { target, early, band } = m7Target(fold);
  const qbHist: ModifierHistogram = new Map();
  for (const mod of fold.quarterbacks.values()) bump(qbHist, mod);
  // BEHIND has no legacy threats: its column prices every rolling threat's quarterback at that term.
  const allRolling: ModifierHistogram = new Map();
  for (const from of ["FRONT", "SIDE"] as const) for (const [mod, w] of fold.byThreat[from]) bump(allRolling, mod, w);
  const histOf = (from: SenseFrom): ModifierHistogram => (from === "BEHIND" ? allRolling : fold.byThreat[from]);
  const at = (t: number): Record<string, unknown> => ({
    target: t,
    byThreat: Object.fromEntries((["FRONT", "SIDE", "BEHIND"] as const).map((from) => [from, histogramShares(histOf(from), from, t)])),
    byQuarterback: Object.fromEntries((["FRONT", "SIDE", "BEHIND"] as const).map((from) => [from, histogramShares(qbHist, from, t)])),
    frontSideEarly: frontSideEarly(fold, t),
  });
  return {
    constants: SIGHT_CONSTANTS,
    rollingThreats: { FRONT: [...fold.byThreat.FRONT.values()].reduce((a, b) => a + b, 0), SIDE: [...fold.byThreat.SIDE.values()].reduce((a, b) => a + b, 0), BEHIND: 0 },
    pushNoRoll: fold.pushNoRoll,
    blockedNoRoll: fold.blockedNoRoll,
    quarterbacks: fold.quarterbacks.size,
    target,
    targetFrontSideEarly: early,
    targetBandForEarly85to95: band ?? null,
    atTarget: at(target),
    atBandEnds: band === undefined ? null : { lo: at(band.lo), hi: at(band.hi) },
    behindNote: "BEHIND carries no legacy threats; its column prices every rolling threat's quarterback at the BEHIND term",
  };
}

// --- M7 BY LOOKS (ADR-089 step 7; AM-4 `rule.M7`; step-7 plan §3.2 K2) ------------------------------------

/**
 * AM-4's look terms and a look's margin and band (CHOSEN, filed in AM-4 `rule.margin`) are calibration's
 * restatements in `s7Restated.ts` (step-7 plan §3.2, tied to the engine's by the pinned digest in
 * `test/pocketS7Parity.test.ts`), re-exported here for M7 by looks: the from term, the closeness term
 * `perStep x (steps - g)`, g his remaining tenths rounded up to the half second, a look registering him
 * at a margin of 0 or more, EARLY with more than half a second left (r10 above 5), and looks every half
 * second. A look's modifier is the one roll's (`senseModifier`: awareness/5 and the trait's 10, the same
 * numbers as `s7Restated.ts`'s `lookModifierOf`, held equal by that test).
 */
export { LOOK_CONSTANTS, lookBandOf, lookClosenessOf, lookMarginOf } from "./s7Restated.js";

/** The share of the 100 faces on which one look registers him (a margin of 0 or more), exact. */
export function lookChance(modifier: number, from: SenseFrom, r10: number, target: number): number {
  const need = target - modifier - LOOK_CONSTANTS.fromTerm[from] - lookClosenessOf(r10);
  return Math.min(100, Math.max(0, 101 - Math.max(need, 1))) / 100;
}

/**
 * The looks a threat would get from `firstTick` to `etaTick` (AM-4 `rule.M7`: on the half-second grid,
 * no look on or after the tick he arrives): his remaining tenths at each, in order. A creation's first
 * look is its snap look (t0.0) or its beat look (his creation tick); a return's is the move's tick, or
 * the next tick when he had a look on the move's tick already.
 */
export function looksToEta(firstTick: number, etaTick: number): readonly number[] {
  const out: number[] = [];
  const eta10 = Math.round(etaTick * 10);
  for (let t10 = Math.round(firstTick * 10); eta10 - t10 > 0; t10 += LOOK_CONSTANTS.stepTenths) out.push(eta10 - t10);
  return out;
}

/** One threat's exact chances over its looks (r10s in order): EARLY when a look with more than half a second left registers him, LATE when only a later look does, NEVER when none does. */
export function looksShares(modifier: number, from: SenseFrom, r10s: readonly number[], target: number): SightShares {
  let missEarly = 1;
  let missLate = 1;
  for (const r10 of r10s) {
    const p = lookChance(modifier, from, r10, target);
    if (r10 > LOOK_CONSTANTS.lateWithinTenths) missEarly *= 1 - p;
    else missLate *= 1 - p;
  }
  return { EARLY: 1 - missEarly, LATE: missEarly * (1 - missLate), NEVER: missEarly * missLate };
}

/** A histogram of threats by what M7 reads of each: `<modifier>|<from>|<r10s, comma-joined>` -> count. */
export type LooksHistogram = Map<string, number>;
const looksKey = (modifier: number, from: SenseFrom, r10s: readonly number[]): string => `${String(modifier)}|${from}|${r10s.join(",")}`;

/** A histogram's weighted shares at a target. */
export function looksHistogramShares(h: LooksHistogram, target: number): SightShares & { readonly n: number } {
  let n = 0;
  let early = 0;
  let late = 0;
  let never = 0;
  for (const [key, w] of h) {
    const [mod, from, list] = key.split("|") as [string, SenseFrom, string];
    const s = looksShares(Number(mod), from, list === "" ? [] : list.split(",").map(Number), target);
    n += w;
    early += w * s.EARLY;
    late += w * s.LATE;
    never += w * s.NEVER;
  }
  return n === 0 ? { n, EARLY: 0, LATE: 0, NEVER: 0 } : { n, EARLY: early / n, LATE: late / n, NEVER: never / n };
}

/** How a creation's first look comes: at the snap (a threat on the list before the first TICK) or on the line battle that created him. */
export type CreationMoment = "SNAP" | "BEAT";
/** AM-4 `rule.M7`'s splits: by from-class, origin (the threat's `RUSH_THREAT.origin`, and the creation's moment beside it), lead and quarterback. */
export const M7_LOOKS_SPLITS = ["from", "origin", "moment", "lead", "quarterback"] as const;
export type M7LooksSplit = (typeof M7_LOOKS_SPLITS)[number];
/** The kinds of a drawn look: the snap's, the line battle's, the top of a tick's, a return's. */
export const LOOK_KINDS = ["SNAP", "BEAT", "TOP_OF_TICK", "RETURN"] as const;
export type LookKind = (typeof LOOK_KINDS)[number] | "FELT";
/** What the stream gave a FRONT or SIDE creation inside the play (AM-4 `rule.grade`): his first registration's grade, NEVER at contact, no grade (the play ended first), or registered before his creation. */
export const REALIZED_GRADES = ["EARLY", "LATE", "NEVER_AT_CONTACT", "NONE", "ALREADY"] as const;
export type RealizedGrade = (typeof REALIZED_GRADES)[number];

/** The step-7 stream's own sight (plays whose registration is LOOKS), read beside M7's construct. */
export interface M7Realized {
  plays: number;
  grades: Record<RealizedGrade, number>;
  gradesByFrom: Record<FromClass, Record<RealizedGrade, number>>;
  /** Over the `:sense` CHECKs drawn (a man's looks before any return): how many, how many registered him, and the sum and variance of their restated chances (R14 sight-1). */
  looks: { n: number; registered: number; expected: number; variance: number };
  /** The same over the `:return` CHECKs, counted apart (each look's margin and band is restated either way). */
  returnLooks: { n: number; registered: number; expected: number; variance: number };
  /** `FELT` only where the distance build drew a felt look, so every earlier record keeps its four keys. */
  looksByKind: Record<Exclude<LookKind, "FELT">, number> & { FELT?: number };
  /** Drawn looks per FRONT and SIDE creation, by the threat's origin. */
  looksByOrigin: Map<string, { threats: number; looks: number }>;
  /** Drawn looks whose margin or band the restatement does not give (each a fault, with its text in `problems`). */
  restatementMismatches: number;
  /**
   * The play's first forcing tick (R14 sight-2): the first status at which the nearest live man is within
   * C, must act's threat part with every man registered (`s7Stream.ts`'s `s7ThreatPartsAt`, `everyMan`).
   * `reached` counts the plays that come to one, `missed` those where the part his registration reads
   * does not hold there (no man he had registered within C, and none arrived).
   */
  firstForcing: { reached: number; missed: number };
  /** M4's alarms (`s7AlarmsOf`): all, and those fired before must act's first own pick (or on a play with none). */
  alarms: { all: number; beforeMustAct: number };
}

export interface M7LooksFold {
  dropbacks: number;
  /** Every FRONT and SIDE creation (one per rusher per creation; a replacing record folded into the live one). */
  all: LooksHistogram;
  bySplit: Record<M7LooksSplit, Map<string, LooksHistogram>>;
  /** Returns (a step-up under an ARC man, a won dodge), judged on the etaTick at the move with the BEHIND term, apart. */
  returns: LooksHistogram;
  returnsByMove: { STEP_UP: number; DODGE: number; drawn: number; silent: number; retired: number };
  /** Creations not counted, apart: a PUSH man (no look), a threat with no approach, a threat the clock retired at its creation. */
  pushNoLook: number;
  noApproach: number;
  retiredByTime: number;
  /** A second creation of a rusher on one play (counted; printed apart). */
  recreations: number;
  /** Changes to a live threat's etaTick after its creation other than at a return, apart (AM-4 `rule.M7`). */
  etaChanges: { threats: number; later: number; sooner: number };
  realized: M7Realized | undefined;
  problems: string[];
  problemCount: number;
}

const emptyGrades = (): Record<RealizedGrade, number> => ({ EARLY: 0, LATE: 0, NEVER_AT_CONTACT: 0, NONE: 0, ALREADY: 0 });

export function emptyM7LooksFold(): M7LooksFold {
  return {
    dropbacks: 0,
    all: new Map(),
    bySplit: { from: new Map(), origin: new Map(), moment: new Map(), lead: new Map(), quarterback: new Map() },
    returns: new Map(),
    returnsByMove: { STEP_UP: 0, DODGE: 0, drawn: 0, silent: 0, retired: 0 },
    pushNoLook: 0,
    noApproach: 0,
    retiredByTime: 0,
    recreations: 0,
    etaChanges: { threats: 0, later: 0, sooner: 0 },
    realized: undefined,
    problems: [],
    problemCount: 0,
  };
}

function emptyRealized(): M7Realized {
  return {
    plays: 0,
    grades: emptyGrades(),
    gradesByFrom: { FRONT: emptyGrades(), SIDE: emptyGrades() },
    looks: { n: 0, registered: 0, expected: 0, variance: 0 },
    returnLooks: { n: 0, registered: 0, expected: 0, variance: 0 },
    looksByKind: { SNAP: 0, BEAT: 0, TOP_OF_TICK: 0, RETURN: 0 },
    looksByOrigin: new Map(),
    restatementMismatches: 0,
    firstForcing: { reached: 0, missed: 0 },
    alarms: { all: 0, beforeMustAct: 0 },
  };
}

const bumpKey = (h: LooksHistogram, k: string, v = 1): void => {
  h.set(k, (h.get(k) ?? 0) + v);
};
const splitBump = (fold: M7LooksFold, split: M7LooksSplit, value: string, key: string): void => {
  let h = fold.bySplit[split].get(value);
  if (h === undefined) {
    h = new Map();
    fold.bySplit[split].set(value, h);
  }
  bumpKey(h, key);
};
const problem = (fold: M7LooksFold, text: string): void => {
  fold.problemCount += 1;
  if (fold.problems.length < 50) fold.problems.push(text);
};

/** A lead, his remaining time at his creation rounded up to the half second, in seconds (CHOSEN: the closeness term's grid). */
export function leadOf(r10: number): string {
  if (r10 <= 0) return "0.0";
  return (Math.ceil(r10 / LOOK_CONSTANTS.closeness.gridTenths) * LOOK_CONSTANTS.closeness.gridTenths / 10).toFixed(1);
}

interface Pub {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly state: string;
  readonly etaTick: number;
  readonly approach: string | undefined;
  readonly alignment: string | undefined;
  readonly origin: string;
  readonly rollRef: string;
}

/** One FRONT or SIDE creation as M7 reads it. */
interface Creation {
  readonly pub: Pub;
  readonly from: FromClass;
  readonly moment: CreationMoment;
  /** The index of his next creation on the play (+Infinity when none): his window for the stream's grade. */
  end: number;
}

/**
 * M7 by looks over one game's dropbacks (AM-4 `rule.M7`). For each FRONT and SIDE creation (one per
 * rusher per creation: his first publication while he has no live threat; a record that replaces his
 * live one is folded into it), the exact chances, over the 100 faces, that the looks he would get to
 * the etaTick published at his creation register him with more than half a second left (EARLY), only
 * later (LATE) or not at all (NEVER), at the play's quarterback's awareness and trait (registry ids,
 * `senseRatingsOf`). It reads any stream whose `RUSH_THREAT`s carry `approach` (every `pocket-1` play),
 * so the look target is set on H0's streams, which draw no look. A PUSH man draws no look (AM-4
 * `noLook.PUSH`), a threat the clock retires at its creation is never on the list, and both are counted
 * apart. On a step-7 stream (`readS7Play`) it also reads the returns, judged on the etaTick at the move
 * with the BEHIND term, and the stream's own sight (`M7Realized`).
 */
export function foldM7LooksGame(fold: M7LooksFold, events: readonly MatchEventEnvelope[], snapshot: GameSnapshot, tunables: Tunables): void {
  const players = playersOfSnapshot(snapshot);
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    fold.dropbacks += 1;
    const qbId = d.start.quarterback;
    const qb = players.get(qbId);
    if (qb === undefined) throw new Error(`m7 looks: ${d.playId}: quarterback ${qbId} is not on the snapshot`);
    const modifier = senseModifier(senseRatingsOf(qb));
    const pubs = threatPublications(slice.events);
    const creations: Creation[] = [];
    const live = new Map<string, Creation>();
    const lastEta = new Map<string, number>();
    const changed = new Set<Creation>();
    const s7 = readS7Play(slice.events, tunables);
    const returnIndexes = new Set(s7 === undefined ? [] : returnPublications(s7));
    const seen = new Set<string>();
    const lastCreation = new Map<string, Creation>();
    for (const p of pubs) {
      const current = live.get(p.rusher);
      if (p.state === "RESET") {
        live.delete(p.rusher);
        continue;
      }
      if (current !== undefined) {
        const before = lastEta.get(p.rusher);
        lastEta.set(p.rusher, p.etaTick);
        if (before === undefined || returnIndexes.has(p.index) || Math.abs(before - p.etaTick) < 1e-9) continue;
        if (p.etaTick > before) fold.etaChanges.later += 1;
        else fold.etaChanges.sooner += 1;
        changed.add(current);
        continue;
      }
      // A creation: it ends his last one's window (a contact after a RESET, a caught escape's, stays in it).
      if (seen.has(p.rusher)) fold.recreations += 1;
      seen.add(p.rusher);
      const previous = lastCreation.get(p.rusher);
      if (previous !== undefined) previous.end = p.index;
      lastEta.set(p.rusher, p.etaTick);
      const held: Creation = { pub: p, from: "FRONT", moment: p.beforeFirstTick ? "SNAP" : "BEAT", end: Number.POSITIVE_INFINITY };
      if (tunables.arrival.timeRetirementEnabled && p.etaTick > tunables.clock.maxTick) {
        // Never on the list: the clock retires it at once (its RESET follows), so it draws no look.
        fold.retiredByTime += 1;
        live.set(p.rusher, held);
        lastCreation.set(p.rusher, held);
        continue;
      }
      if (p.approach === undefined || p.alignment === undefined) {
        fold.noApproach += 1;
        live.set(p.rusher, held);
        lastCreation.set(p.rusher, held);
        continue;
      }
      if (p.approach === "PUSH") {
        fold.pushNoLook += 1;
        const push: Creation = { pub: p, from: fromOfApproach("PUSH", p.alignment as RushAlignment), moment: p.beforeFirstTick ? "SNAP" : "BEAT", end: Number.POSITIVE_INFINITY };
        live.set(p.rusher, push);
        lastCreation.set(p.rusher, push);
        continue;
      }
      if (p.approach !== "FREE" && p.approach !== "ARC" && p.approach !== "THROUGH") {
        problem(fold, `${d.playId}: ${p.rusher}'s threat carries approach ${p.approach}`);
        continue;
      }
      const from = fromOfApproach(p.approach, p.alignment as RushAlignment);
      const c: Creation = { pub: p, from, moment: p.beforeFirstTick ? "SNAP" : "BEAT", end: Number.POSITIVE_INFINITY };
      live.set(p.rusher, c);
      lastCreation.set(p.rusher, c);
      creations.push(c);
      const r10s = looksToEta(p.tick, p.etaTick);
      const key = looksKey(modifier, from, r10s);
      bumpKey(fold.all, key);
      splitBump(fold, "from", from, key);
      splitBump(fold, "origin", p.origin, key);
      splitBump(fold, "moment", c.moment, key);
      splitBump(fold, "lead", leadOf(Math.round((p.etaTick - p.tick) * 10)), key);
      splitBump(fold, "quarterback", qbId, key);
    }
    fold.etaChanges.threats += changed.size;
    if (s7 !== undefined) {
      foldReturns(fold, s7, modifier);
      if (s7.registration === "LOOKS") foldRealized(fold, slice.events, s7, creations.filter((c) => c.pub.approach !== "PUSH"), modifier, tunables);
    }
  }
}

/** Every `RUSH_THREAT` of one play's slice, in stream order, with its tick (0 before the first TICK). */
function threatPublications(events: readonly MatchEventEnvelope[]): readonly (Pub & { readonly beforeFirstTick: boolean })[] {
  const out: (Pub & { readonly beforeFirstTick: boolean })[] = [];
  let tick = 0;
  let ticked = false;
  events.forEach(({ event }, index) => {
    if (event.type === "TICK") {
      tick = event.payload.tick;
      ticked = true;
      return;
    }
    if (event.type !== "RUSH_THREAT") return;
    const p = event.payload;
    out.push({
      index,
      tick,
      rusher: String(p.rusher),
      state: p.state,
      etaTick: p.etaTick,
      approach: p.approach,
      alignment: p.alignment,
      origin: p.origin,
      rollRef: p.rollRef,
      beforeFirstTick: !ticked,
    });
  });
  return out;
}

/** The publications that carry a return's move (a won dodge's DELAYED naming its `:dodge`; a step-up's DELAYED of a man who came round behind), so they are no eta change of their own. */
function returnPublications(play: S7Play): readonly number[] {
  const out: number[] = [];
  for (const r of returnsOf(play)) if (r.publication !== undefined) out.push(r.publication);
  return out;
}

interface Return {
  readonly rusher: string;
  readonly move: "STEP_UP" | "DODGE";
  readonly tick: number;
  /** His threat's etaTick at the move (after its delays), or `undefined` when the clock retired him there. */
  readonly etaTick: number | undefined;
  /** The publication that carries it, if any. */
  readonly publication: number | undefined;
  /** A `:return` look was drawn (else he had a look on the move's tick already, and his next look is on the next tick). */
  readonly drawn: boolean;
}

/**
 * Every return on a step-7 play (AM-4 `rule.looks.return`): a won dodge of his, and each man a
 * step-up brought round behind, read as the stream shows it: a `:return` look of his on the move's
 * tick after the move, or (when he had a look on that tick already) his next look carrying the BEHIND
 * term. The etaTick at the move is his latest publication before that `:return` look, or, with none
 * drawn, before the move's tick ends.
 */
export function returnsOf(play: S7Play): readonly Return[] {
  const out: Return[] = [];
  const sameTickAs = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  /** The first event index after `index` on a later tick (the next TICK), or the play's end. */
  const endOfTick = (index: number): number => {
    const t = play.ticks[index] ?? 0;
    for (let j = index + 1; j < play.ticks.length; j += 1) if ((play.ticks[j] ?? 0) > t + 1e-9) return j;
    return play.ticks.length;
  };
  const etaBefore = (rusher: string, until: number): { readonly eta: number | undefined; readonly publication: number | undefined } => {
    const pub = [...play.threats].reverse().find((t) => t.rusher === rusher && t.index < until);
    if (pub === undefined || pub.state === "RESET") return { eta: undefined, publication: pub?.index };
    return { eta: pub.etaTick, publication: pub.index };
  };
  const usedReturnLooks = new Set<number>();
  for (const dg of play.dodges) {
    if (!dg.won) continue;
    const ret = play.looks.find((l) => l.rusher === dg.rusher && l.label === "return" && l.index > dg.index && sameTickAs(l.tick, dg.tick) && !usedReturnLooks.has(l.index));
    if (ret !== undefined) usedReturnLooks.add(ret.index);
    const { eta, publication } = etaBefore(dg.rusher, ret?.index ?? endOfTick(dg.index));
    out.push({ rusher: dg.rusher, move: "DODGE", tick: dg.tick, etaTick: eta, publication, drawn: ret !== undefined });
  }
  for (const dec of play.decisions) {
    if (dec.choice !== "STEP_UP") continue;
    const men = new Set<string>();
    for (const l of play.looks) {
      if (l.label !== "return" || l.index < dec.index || !sameTickAs(l.tick, dec.tick) || usedReturnLooks.has(l.index)) continue;
      usedReturnLooks.add(l.index);
      men.add(l.rusher);
      const { eta, publication } = etaBefore(l.rusher, l.index);
      out.push({ rusher: l.rusher, move: "STEP_UP", tick: dec.tick, etaTick: eta, publication, drawn: true });
    }
    // A man with a look on this tick before the step-up whose next look carries BEHIND, with no won dodge of his between: brought round behind with no `:return`.
    for (const l of play.looks) {
      if (l.index > dec.index || !sameTickAs(l.tick, dec.tick) || men.has(l.rusher) || l.from === "BEHIND") continue;
      const next = play.looks.find((x) => x.rusher === l.rusher && x.index > dec.index);
      if (next === undefined || next.from !== "BEHIND" || next.label === "return") continue;
      if (play.dodges.some((x) => x.rusher === l.rusher && x.won && x.index > dec.index && x.index < next.index)) continue;
      men.add(l.rusher);
      const { eta, publication } = etaBefore(l.rusher, endOfTick(dec.index));
      out.push({ rusher: l.rusher, move: "STEP_UP", tick: dec.tick, etaTick: eta, publication, drawn: false });
    }
  }
  return out;
}

function foldReturns(fold: M7LooksFold, play: S7Play, modifier: number): void {
  for (const r of returnsOf(play)) {
    fold.returnsByMove[r.move] += 1;
    fold.returnsByMove[r.drawn ? "drawn" : "silent"] += 1;
    if (r.etaTick === undefined) {
      fold.returnsByMove.retired += 1;
      continue;
    }
    const first = r.drawn ? r.tick : r.tick + LOOK_CONSTANTS.stepTenths / 10;
    bumpKey(fold.returns, looksKey(modifier, "BEHIND", looksToEta(first, r.etaTick)));
  }
}

/** The kind of a drawn look: a `:return`; else the snap's (t0.0, before the first TICK), the line battle's (on his creation's tick after it), or the top of a tick's. */
function lookKindOf(play: S7Play, look: S7Play["looks"][number], firstTickIndex: number): LookKind {
  if (look.label === "return") return "RETURN";
  if (look.label === "felt") return "FELT";
  if (look.index < firstTickIndex) return "SNAP";
  const created = [...play.threats].reverse().find((t) => t.rusher === look.rusher && t.index < look.index);
  return created !== undefined && Math.abs(created.tick - look.tick) < 1e-9 && isCreationPub(play, created) ? "BEAT" : "TOP_OF_TICK";
}

/** Whether a publication is a creation (his first, or his first after a RESET). */
function isCreationPub(play: S7Play, pub: S7Play["threats"][number]): boolean {
  if (pub.state === "RESET") return false;
  const before = [...play.threats].reverse().find((t) => t.rusher === pub.rusher && t.index < pub.index);
  return before === undefined || before.state === "RESET";
}

function foldRealized(fold: M7LooksFold, events: readonly MatchEventEnvelope[], play: S7Play, creations: readonly Creation[], modifier: number, tunables: Tunables): void {
  const r = (fold.realized ??= emptyRealized());
  r.plays += 1;
  const firstTickIndex = events.findIndex((e) => e.event.type === "TICK");
  const firstTick = firstTickIndex < 0 ? events.length : firstTickIndex;
  // The stream's grade for each creation.
  for (const c of creations) {
    const steps = registrationOf(play, c.pub.rusher);
    const wasBefore = registeredAt(play, c.pub.rusher, c.pub.index - 0.75);
    let grade: RealizedGrade;
    if (wasBefore) grade = "ALREADY";
    else {
      const reg = steps.find((s) => s.registered && s.index >= c.pub.index - 0.5 && s.index < c.end);
      const contacts = [
        ...play.hits.filter((h) => h.rusher === c.pub.rusher).map((h) => h.index),
        ...play.contests.filter((x) => x.rusher === c.pub.rusher).map((x) => x.index),
        ...play.dodges.filter((x) => x.rusher === c.pub.rusher && !x.won).map((x) => x.index),
      ].filter((i) => i > c.pub.index && i < c.end);
      const contact = contacts.length === 0 ? undefined : Math.min(...contacts);
      if (reg !== undefined && (contact === undefined || reg.index < contact)) grade = reg.grade === "LATE" ? "LATE" : "EARLY";
      else grade = contact !== undefined ? "NEVER_AT_CONTACT" : "NONE";
    }
    r.grades[grade] += 1;
    r.gradesByFrom[c.from][grade] += 1;
    const looks = play.looks.filter((l) => l.rusher === c.pub.rusher && l.index > c.pub.index && l.index < c.end).length;
    const o = r.looksByOrigin.get(c.pub.origin) ?? { threats: 0, looks: 0 };
    o.threats += 1;
    o.looks += looks;
    r.looksByOrigin.set(c.pub.origin, o);
  }
  // Each drawn look's margin and band against the restatement, at the from-class it was drawn at (a SIDE
  // look's roll names none, R14 stream-1); the `:sense` looks against their restated chances, and the
  // `:return` looks apart (R14 sight-1).
  for (const l of play.looks) {
    const kind = lookKindOf(play, l, firstTick);
    r.looksByKind[kind] = (r.looksByKind[kind] ?? 0) + 1;
    // Distance build: a felt look's clock is the time he is felt at, not a threat's arrival, and the cone's
    // penalty comes off the die like any flat modifier.
    const pub =
      l.label === "felt"
        ? l.feltSeconds === undefined
          ? undefined
          : { etaTick: Number((l.tick + l.feltSeconds).toFixed(1)) }
        : [...play.threats].reverse().find((t) => t.rusher === l.rusher && t.index < l.index && t.state !== "RESET");
    const lookModifier = modifier - (l.cone ?? 0);
    if (pub === undefined || l.fromClass === undefined || l.target === undefined || l.face === undefined) {
      r.restatementMismatches += 1;
      problem(fold, `${play.playId} t${l.tick.toFixed(1)}: ${l.rusher}'s look has no threat, from-class, target or face to restate`);
      continue;
    }
    const r10 = remainingTenthsOf(pub.etaTick, l.tick);
    const p = lookChance(lookModifier, l.fromClass, r10, l.target);
    const counted = l.label === "return" ? r.returnLooks : r.looks;
    counted.n += 1;
    counted.expected += p;
    counted.variance += p * (1 - p);
    if (l.band !== "MISSED") counted.registered += 1;
    const margin = lookMarginOf(l.face, lookModifier, l.fromClass, r10, l.target);
    if (margin !== l.margin || lookBandOf(margin, r10) !== l.band) {
      r.restatementMismatches += 1;
      problem(fold, `${play.playId} t${l.tick.toFixed(1)}: ${l.rusher}'s look reads margin ${String(l.margin)} ${l.band}, restated ${String(margin)} ${lookBandOf(margin, r10)}`);
    }
  }
  // The first forcing tick (R14 sight-2): the first status, one a tick and none after an escape, at which
  // the nearest live man is within C; missed when the threat part his registration reads does not hold.
  const C = tunables.arrival.collapsingWithinSeconds;
  const statusTicks = new Set<number>();
  for (let i = 0; i < events.length; i++) {
    const type = events[i]!.event.type;
    if (type === "QB_PURSUIT") break;
    if (type !== "POCKET_STATUS") continue;
    const t = play.ticks[i] ?? 0;
    const key = Math.round(t * 10);
    if (statusTicks.has(key)) continue;
    statusTicks.add(key);
    const parts = s7ThreatPartsAt(play, liveBefore(play, i), t, i, C);
    if (!parts.everyMan) continue;
    r.firstForcing.reached += 1;
    if (!parts.registered) r.firstForcing.missed += 1;
    break;
  }
  // Must act's first own pick: the alarms fired before it.
  const forcing = play.movements.find((m) => isMustActPickLabel(m.rngLabel));
  const { alarms, problems } = s7AlarmsOf(events, play, tunables);
  for (const text of problems) problem(fold, text);
  for (const a of alarms) {
    r.alarms.all += 1;
    if (a.fate === "FIRED" && a.tick !== undefined && (forcing === undefined || a.tick < forcing.tick - 1e-9)) r.alarms.beforeMustAct += 1;
  }
}

/** The look target M7 by looks sets (AM-4 `rule.target`): the integer target whose FRONT and SIDE EARLY share is nearest 0.90 (ties to the lower), with the band of targets that keep it in 0.85 to 0.95. */
export function m7LooksTarget(fold: M7LooksFold): { readonly target: number; readonly early: number; readonly band: { readonly lo: number; readonly hi: number } | undefined } {
  const want = SIGHT_CONSTANTS["sight.earlyShareTarget"];
  let best: { target: number; early: number } | undefined;
  let lo: number | undefined;
  let hi: number | undefined;
  for (let t = M7_TARGET_RANGE.min; t <= M7_TARGET_RANGE.max; t += 1) {
    const early = looksHistogramShares(fold.all, t).EARLY;
    if (best === undefined || Math.abs(early - want.mid) < Math.abs(best.early - want.mid) - 1e-12) best = { target: t, early };
    if (early >= want.min && early <= want.max) {
      lo ??= t;
      hi = t;
    }
  }
  if (best === undefined) throw new Error("m7 looks: no target");
  return { ...best, band: lo === undefined || hi === undefined ? undefined : { lo, hi } };
}

const r4 = (x: number): number => Math.round(x * 10_000) / 10_000;
const sharesOut = (s: SightShares & { readonly n: number }): Record<string, number> => ({ n: s.n, EARLY: r4(s.EARLY), LATE: r4(s.LATE), NEVER: r4(s.NEVER) });

/**
 * M7 by looks, printed (AM-4 `earlyShare.reportedBeside` and `rule.M7`; plan §6.5): at `target` (the
 * filed one where it is read on an arm, else the one M7 sets), the FRONT and SIDE EARLY, LATE and
 * NEVER shares, every split, the returns apart, the counts left out, the eta changes apart, and, on
 * step-7 streams, the stream's own sight beside it.
 */
export function m7LooksSummary(fold: M7LooksFold, target?: number): Readonly<Record<string, unknown>> {
  const set = m7LooksTarget(fold);
  const at = target ?? set.target;
  const splits = Object.fromEntries(
    M7_LOOKS_SPLITS.map((split) => [split, Object.fromEntries([...fold.bySplit[split]].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([v, h]) => [v, sharesOut(looksHistogramShares(h, at))]))])
  );
  const looksPerThreat = (h: LooksHistogram): number => {
    let n = 0;
    let looks = 0;
    for (const [key, w] of h) {
      const list = key.split("|")[2] ?? "";
      n += w;
      looks += w * (list === "" ? 0 : list.split(",").length);
    }
    return n === 0 ? 0 : r4(looks / n);
  };
  const r = fold.realized;
  const graded = r === undefined ? 0 : REALIZED_GRADES.filter((g) => g !== "ALREADY").reduce((a, g) => a + r.grades[g], 0);
  return {
    constants: LOOK_CONSTANTS,
    target: at,
    targetSetHere: set.target,
    targetSetHereEarly: r4(set.early),
    targetBandForEarly85to95: set.band ?? null,
    dropbacks: fold.dropbacks,
    frontSide: sharesOut(looksHistogramShares(fold.all, at)),
    splits,
    looksPerThreat: { all: looksPerThreat(fold.all), byMoment: Object.fromEntries([...fold.bySplit.moment].map(([v, h]) => [v, looksPerThreat(h)])), byOrigin: Object.fromEntries([...fold.bySplit.origin].map(([v, h]) => [v, looksPerThreat(h)])) },
    returns: { ...sharesOut(looksHistogramShares(fold.returns, at)), ...fold.returnsByMove },
    leftOut: { pushNoLook: fold.pushNoLook, noApproach: fold.noApproach, retiredByTime: fold.retiredByTime },
    recreations: fold.recreations,
    etaChangesAfterCreation: fold.etaChanges,
    realized:
      r === undefined
        ? null
        : {
            plays: r.plays,
            grades: r.grades,
            gradesByFrom: r.gradesByFrom,
            shareInsideThePlay: graded === 0 ? null : { EARLY: r4(r.grades.EARLY / graded), LATE: r4(r.grades.LATE / graded), NEVER_AT_CONTACT: r4(r.grades.NEVER_AT_CONTACT / graded), NONE: r4(r.grades.NONE / graded) },
            registrationsOverLooks: { looks: r.looks.n, registered: r.looks.registered, expected: r4(r.looks.expected), z: r.looks.variance === 0 ? null : r4((r.looks.registered - r.looks.expected) / Math.sqrt(r.looks.variance)) },
            returnLooksApart: { looks: r.returnLooks.n, registered: r.returnLooks.registered, expected: r4(r.returnLooks.expected) },
            looksByKind: r.looksByKind,
            looksByOrigin: Object.fromEntries([...r.looksByOrigin].map(([k, v]) => [k, { ...v, perThreat: v.threats === 0 ? 0 : r4(v.looks / v.threats) }])),
            missAtFirstForcingTick: { reached: r.firstForcing.reached, missed: r.firstForcing.missed, share: r.firstForcing.reached === 0 ? null : r4(r.firstForcing.missed / r.firstForcing.reached), per100Dropbacks: r.plays === 0 ? null : r4((100 * r.firstForcing.missed) / r.plays) },
            alarmBeforeMustAct: { ...r.alarms, share: r.alarms.all === 0 ? null : r4(r.alarms.beforeMustAct / r.alarms.all) },
            restatementMismatches: r.restatementMismatches,
          },
    problemCount: fold.problemCount,
    problems: fold.problems,
  };
}
