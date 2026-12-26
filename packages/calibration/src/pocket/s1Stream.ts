/**
 * THE STEP-1 STREAM CHECKS, AS FOLDS (ADR-089 step 1; plan §7.2 item 7, §9.2; critique-1 F9).
 *
 * Each check reads one game's events and adds to its fold; nothing here plays a game. `step1.ts`
 * runs every fold on every game of every arm, with the arm's own tunables (K14), and
 * `pocketStep1Stream.test.ts` runs them on the golden games. Each fold counts its cases and keeps a
 * sample of what failed (`problems`, at most `PROBLEM_SAMPLE` lines, with the full count in
 * `problemCount`); a structural check passes when its count is zero and it saw at least one case.
 *
 *  - **`lEqualsTodayCheck`** (S-5, `s1.falsifier.lToday`): under shape L, every `pass_rush_tick` at
 *    t >= R equals, field for field, today's formula on its own rolls (margin `repMargin + jitter`,
 *    its band, its tier, both rolls, the rep's `rollRef`, the rep's actors, no attributes).
 *  - **`reproduceMargins`** (S-4): every `pass_rush_tick`'s margin, band and tier rebuilt from the
 *    rep and the tick's rolls, with the dials `armOfDigest` names for the stream's stamp (N9; a
 *    legacy stream has none and is rebuilt with today's formula; a step-6 stamp, whose arms only the
 *    step-6 harness builds under the owner's answers, names the bundle's own dials, checked by their
 *    digest). L's margin is the engine's exact form, `round(min(t, R) * x / R)`, not `clocks.ts`'s
 *    `shapeLMargin`, which stays step 0's filed instrument (N3; the engine report's section 5).
 *  - **`beatAccounting`** (S-3, S-7): every CHECK but a `pass_rush_tick` carries its roll, every tick
 *    both rolls, and no roll's label names the window.
 *  - **`approachAgreement`** (S-8): on a `pocket-1` play, calibration's derived label equals the
 *    published `RUSH_THREAT.approach` on every threat, counted by label; on a legacy play no threat
 *    publishes one.
 *
 * The window check (S-2, `s1.window.ticks`) read the sudden clock's streams, which no build at head
 * plays; its fold stays as the empty record shape the step-1 report prints.
 *
 * `foldAffectedGame` counts each arm's exclusive affected plays against its base (ADR-089:927), by
 * mechanism (`arms.ts`'s `exclusiveMechanisms`); step 2's four (plan §4.3) read the live threat set
 * `s2Stream.ts` rebuilds, and only when one of them is asked for, so a step-1 count is unchanged;
 * step 3's five (`step3Hits`) likewise.
 *
 * **Step 3's late block** (ADR-089 step 3, plan §2.7; AM-2's `lateBlock`). On a play whose
 * `PLAY_START.rules` names a step-3 build, and on no other, a touched man's late block is read as
 * its own: its ticks name the touching `blitz_pickup` or `stunt_communication` CHECK, not a rep.
 * `readS1Play` puts them in `lateBlocks`, not among the orphans; `beatAccounting` checks them (two
 * `:late` rolls, the CHECK's label, a rusher first and the toucher second) and counts them;
 * `reproduceMargins` rebuilds every late tick's margin, band and tier by AM-2's form. Legacy, s1 and
 * s2 plays are read exactly as before: a tick naming a CHECK is an orphan there, and no fold gains a
 * field.
 */
import type { MatchEventEnvelope, RushAlignment, RushApproach } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { approachesOfPlay, fromOfApproach, pushMarginOf } from "./approach.js";
import { helpedRushersOf, PROTECTION_HELP_DIVISOR } from "./protectionHelp.js";
import { armOfDigest, BAND_EDGES, FOLLOWS, HALF, MECHANISMS, type Mechanism } from "./arms.js";
import {
  clockOf,
  lateRepMargin,
  passRushBandOf,
  tickJitter,
  type ClockGrid,
} from "./clocks.js";
import { cleanPocketOf, isCleanPickLabel } from "./cleanPick.js";
import { centerOfEvents, clockKeyOf, onClockUnder, touchOfCheck, type Touch } from "./freeRunKey.js";
import { isStampedRules, overlayDigestOf, readsStep3Facts, readsStep6Facts, rulesOnPlayStart, type PlayStartRules } from "./rules.js";
import { readS2Play, threatPartAt } from "./s2Stream.js";
import { isDeadlinePickLabel, outsOf } from "./s6Stream.js";
import { playsOf } from "./throwClass.js";

/** How many failure lines a fold keeps; the count beside them is complete. */
export const PROBLEM_SAMPLE = 20;

const TOLERANCE = 1e-9;

// --- one play, read once --------------------------------------------------------------------------

export interface RawRoll {
  readonly die: string;
  readonly raw: number;
  readonly modifiers: readonly unknown[];
  readonly total: number;
  readonly rngLabel: string;
}

export interface RawCheck {
  readonly checkKind: string;
  readonly actors: readonly string[];
  readonly roll?: RawRoll;
  readonly opposedRoll?: RawRoll;
  readonly tier: string;
  readonly margin: number;
  readonly testsAttrs: readonly string[];
  readonly band?: string;
  readonly rollRef?: string;
}

export interface CheckAt {
  /** The envelope's index within the play. */
  readonly index: number;
  readonly tick: number;
  readonly c: RawCheck;
  /** The payload's own keys, in order. */
  readonly keys: readonly string[];
}

interface ThreatAt {
  readonly index: number;
  readonly tick: number;
  readonly rusher: string;
  readonly approach: unknown;
  readonly hasApproach: boolean;
}

/** A blocked matchup: its rep and its ticks in order. */
interface Matchup {
  readonly rusher: string;
  readonly move: string;
  readonly rep: CheckAt;
  readonly ticks: readonly CheckAt[];
}

/** Step 3's late block on one s3 play (plan §2.7): the touching CHECK and its ticks in order, each naming the CHECK. */
export interface LateBlockAt {
  readonly touching: CheckAt;
  readonly ticks: readonly CheckAt[];
}

/** One PASS play's facts for the step-1 checks. */
export interface S1Play {
  readonly playId: string;
  readonly events: readonly MatchEventEnvelope[];
  readonly rules: PlayStartRules | undefined;
  readonly checks: readonly CheckAt[];
  readonly threats: readonly ThreatAt[];
  readonly statuses: readonly { readonly index: number; readonly tick: number; readonly status: string }[];
  readonly matchups: readonly Matchup[];
  /** Ticks whose `rollRef` names no rep of the play. */
  readonly orphanTicks: readonly CheckAt[];
  /** Step 3's late blocks, read only on a play whose rules name `pocket-1.s3` (empty on every other). */
  readonly lateBlocks: readonly LateBlockAt[];
  /** The play's rusher ids (`PLAY_START.defense.rush`). */
  readonly rushers: readonly string[];
  /** ADR-089 step 9: the rushers `PLAY_START.offense.help` names (empty without the block). */
  readonly helped: ReadonlySet<string>;
}

/**
 * Whether a play's `PLAY_START.rules` names `pocket-1.s3`, or from step 4 `pocket-1.s4`, which carries
 * step 3's blocks (`readsStep3Facts`; step 3's readers widen only there).
 */
export function isS3Play(play: Pick<S1Play, "rules">): boolean {
  return readsStep3Facts(play.rules?.name);
}

/** Every PASS play of a game (`PLAY_START.payload.kind` `PASS_PLAY_V1`), read for the step-1 checks. */
export function s1PlaysOf(events: readonly MatchEventEnvelope[]): readonly S1Play[] {
  const out: S1Play[] = [];
  for (const slice of playsOf(events)) {
    const play = readS1Play(slice.playId, slice.events);
    if (play !== undefined) out.push(play);
  }
  return out;
}

function readS1Play(playId: string, events: readonly MatchEventEnvelope[]): S1Play | undefined {
  let pass = false;
  let rules: PlayStartRules | undefined;
  const moves = new Map<string, string>();
  let tick = 0;
  const checks: CheckAt[] = [];
  const threats: ThreatAt[] = [];
  const statuses: { index: number; tick: number; status: string }[] = [];
  let helped: ReadonlySet<string> = new Set<string>();
  events.forEach(({ event }, index) => {
    switch (event.type) {
      case "PLAY_START": {
        const p = event.payload as { readonly kind?: unknown; readonly defense?: { readonly rush?: readonly { readonly rusher?: unknown; readonly move?: unknown }[] } };
        if (p.kind !== "PASS_PLAY_V1") return;
        pass = true;
        rules = rulesOnPlayStart(event.payload);
        helped = helpedRushersOf(event.payload);
        for (const r of p.defense?.rush ?? []) if (typeof r.rusher === "string" && typeof r.move === "string") moves.set(r.rusher, r.move);
        return;
      }
      case "TICK":
        tick = event.payload.tick;
        return;
      case "POCKET_STATUS":
        statuses.push({ index, tick, status: event.payload.status });
        return;
      case "RUSH_THREAT": {
        const t = event.payload as unknown as Readonly<Record<string, unknown>>;
        threats.push({ index, tick, rusher: String(t["rusher"]), approach: t["approach"], hasApproach: "approach" in t });
        return;
      }
      case "CHECK": {
        const c = event.payload as unknown as RawCheck;
        checks.push({ index, tick, c, keys: Object.keys(event.payload) });
        return;
      }
      default:
        return;
    }
  });
  if (!pass) return undefined;

  const s3 = readsStep3Facts(rules?.name);
  const reps = new Map<string, CheckAt>();
  // Step 3 (s3 plays only): the touching CHECKs a late block may name, and the late blocks by touching label.
  const touching = new Map<string, CheckAt>();
  const late = new Map<string, { touching: CheckAt; ticks: CheckAt[] }>();
  for (const k of checks) {
    if (k.c.checkKind === "pass_rush_rep" && k.c.roll !== undefined) reps.set(k.c.roll.rngLabel, k);
    if (s3 && (k.c.checkKind === "blitz_pickup" || k.c.checkKind === "stunt_communication") && k.c.roll !== undefined) touching.set(k.c.roll.rngLabel, k);
  }
  const ticksOfRep = new Map<string, CheckAt[]>();
  const orphanTicks: CheckAt[] = [];
  for (const k of checks) {
    if (k.c.checkKind !== "pass_rush_tick") continue;
    const ref = k.c.rollRef;
    // A late tick names the touching CHECK.
    if (s3 && ref !== undefined && touching.has(ref)) {
      let entry = late.get(ref);
      if (entry === undefined) {
        entry = { touching: touching.get(ref)!, ticks: [] };
        late.set(ref, entry);
      }
      entry.ticks.push(k);
      continue;
    }
    if (ref === undefined || !reps.has(ref)) {
      orphanTicks.push(k);
      continue;
    }
    const list = ticksOfRep.get(ref);
    if (list === undefined) ticksOfRep.set(ref, [k]);
    else list.push(k);
  }
  const matchups: Matchup[] = [];
  for (const [label, rep] of reps) {
    const rusher = String(rep.c.actors[0]);
    matchups.push({ rusher, move: moves.get(rusher) ?? "", rep, ticks: ticksOfRep.get(label) ?? [] });
  }
  const lateBlocks: LateBlockAt[] = [...late.values()].map((b) => ({ touching: b.touching, ticks: b.ticks }));
  return { playId, events, rules, checks, threats, statuses, matchups, orphanTicks, lateBlocks, rushers: [...moves.keys()], helped };
}

// --- the dials -------------------------------------------------------------------------------------

export type ClockShape = "LEGACY" | "L";

/** What the checks read off a bundle: its block clock and the bands. */
export interface Dials {
  readonly tunables: Tunables;
  readonly shape: ClockShape;
  readonly clock: ClockGrid;
  /** Shape L's R, under L. */
  readonly R?: number;
  /** RUSHER_WINS_REP's floor, BLOCKER_BEATEN's floor and the gaining cap (one below it), from `passRush.bands`. */
  readonly bands: { readonly win: number; readonly beatenFloor: number; readonly gainingCap: number };
  /** The stamp the bundle carries, if any. */
  readonly stamp?: { readonly name: string; readonly overlayDigest: string };
}

const dialsCache = new WeakMap<Tunables, Dials>();

/** The dials of one bundle, memoised by reference (a bundle is frozen). */
export function dialsOf(tunables: Tunables): Dials {
  const hit = dialsCache.get(tunables);
  if (hit !== undefined) return hit;
  const pr = tunables.passRush;
  const won = pr.bands.find((b) => b.label === "RUSHER_WINS_REP");
  const beaten = pr.bands.find((b) => b.label === "BLOCKER_BEATEN");
  if (won === undefined || beaten === undefined) throw new Error("s1Stream: passRush.bands has no RUSHER_WINS_REP or BLOCKER_BEATEN band");
  const shape: ClockShape = pr.repClock !== undefined ? "L" : "LEGACY";
  const d: Dials = {
    tunables,
    shape,
    clock: clockOf(tunables),
    ...(pr.repClock === undefined ? {} : { R: pr.repClock.fullExpressionSeconds }),
    bands: { win: won.minMargin, beatenFloor: beaten.minMargin, gainingCap: beaten.minMargin - 1 },
    ...(tunables.engineRules === undefined ? {} : { stamp: tunables.engineRules }),
  };
  dialsCache.set(tunables, d);
  return d;
}

/** A margin's result tier through the bundle's `resultTierLadder` (the engine's `tierFor`, engine-internal). */
export function tierOf(tunables: Tunables, margin: number): string {
  const ladder = tunables.resultTierLadder;
  for (const b of ladder) if (margin >= b.minMargin) return b.label;
  const last = ladder[ladder.length - 1];
  if (last === undefined) throw new Error("s1Stream: empty resultTierLadder");
  return last.label;
}

/**
 * Shape L's margin, the engine's exact form (N3): `round(min(t, R) * x / R) + 0`. `capAt` is where the clock stops
 * growing when the denominator is not it: step 9's help divides a gain, `round(min(t, R) * x / (d * R))`, so it passes
 * `R * d` as the denominator and `R` as `capAt`.
 */
export function lMarginExact(tick: number, R: number, x: number, capAt: number = R): number {
  return Math.round((Math.min(tick, capAt) * x) / R) + 0;
}

/**
 * Step 3's late block on shape L, the engine's exact form (`resolve/lateBlock.ts`; AM-2 binds it):
 * `round(min(t - t_e, w * R) * x / (w * R)) + 0`, `x` the late m plus the tick's jitter.
 */
export function lateLMarginExact(tick: number, te: number, w: number, R: number, x: number): number {
  const wR = w * R;
  return Math.round((Math.min(tick - te, wR) * x) / wR) + 0;
}

function legacyMarginOf(k: CheckAt, repMargin: number, tunables: Tunables): number | undefined {
  const r = k.c.roll;
  const o = k.c.opposedRoll;
  if (r === undefined || o === undefined) return undefined;
  return repMargin + tickJitter(tunables, r.total, o.total);
}

// --- the folds' common shape ----------------------------------------------------------------------

export interface CheckFold {
  /** Plays read. */
  plays: number;
  problemCount: number;
  problems: string[];
}

function emptyCheck(): CheckFold {
  return { plays: 0, problemCount: 0, problems: [] };
}

function fail(fold: CheckFold, where: string, what: string): void {
  fold.problemCount += 1;
  if (fold.problems.length < PROBLEM_SAMPLE) fold.problems.push(`${where}: ${what}`);
}

const at = (play: S1Play, k?: CheckAt): string => `play ${play.playId}${k === undefined ? "" : ` tick ${String(k.tick)} (${k.c.checkKind} of ${String(k.c.actors[0])})`}`;

// --- S-2: the window's ticks (a record shape: the check read the sudden clock's streams, which no build plays) ---

export interface WindowTicksFold extends CheckFold {
  windowOn: boolean | null;
  reps: number;
  noBeat: number;
  cases: { two: number; one: number; none: number };
  played: { gaining: number; beaten: number };
  ticksChecked: number;
}

export function emptyWindowTicksFold(): WindowTicksFold {
  return { ...emptyCheck(), windowOn: null, reps: 0, noBeat: 0, cases: { two: 0, one: 0, none: 0 }, played: { gaining: 0, beaten: 0 }, ticksChecked: 0 };
}

// --- S-5: L equals today from t >= R ---------------------------------------------------------------

export interface LTodayFold extends CheckFold {
  /** The R values read. */
  R: number[];
  /** Ticks at t >= R, each checked field for field. */
  ticksAtOrAfterR: number;
  /** Ticks before R (counted, not checked). */
  ticksBeforeR: number;
}

export function emptyLTodayFold(): LTodayFold {
  return { ...emptyCheck(), R: [], ticksAtOrAfterR: 0, ticksBeforeR: 0 };
}

const sameList = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((x, i) => x === b[i]);

export function lEqualsTodayCheck(fold: LTodayFold, play: S1Play, d: Dials): void {
  if (d.shape !== "L" || d.R === undefined) return;
  const R = d.R;
  if (!fold.R.includes(R)) fold.R.push(R);
  fold.plays += 1;
  for (const m of play.matchups) {
    for (const k of m.ticks) {
      if (k.tick < R - TOLERANCE) {
        fold.ticksBeforeR += 1;
        continue;
      }
      fold.ticksAtOrAfterR += 1;
      const legacy = legacyMarginOf(k, m.rep.c.margin, d.tunables);
      if (legacy === undefined) {
        fail(fold, at(play, k), "a tick under L has no roll or no opposed roll");
        continue;
      }
      const wrong: string[] = [];
      if (k.c.margin !== legacy) wrong.push(`margin ${String(k.c.margin)} against today's ${String(legacy)}`);
      if (k.c.band !== passRushBandOf(d.tunables, legacy)) wrong.push(`band ${String(k.c.band)} against today's ${passRushBandOf(d.tunables, legacy)}`);
      if (k.c.tier !== tierOf(d.tunables, legacy)) wrong.push(`tier ${k.c.tier} against today's ${tierOf(d.tunables, legacy)}`);
      if (k.c.rollRef !== m.rep.c.roll?.rngLabel) wrong.push("rollRef is not the rep's");
      if (!sameList(k.c.actors, m.rep.c.actors)) wrong.push("actors are not the rep's");
      if (k.c.testsAttrs.length !== 0) wrong.push("testsAttrs is not empty");
      if (wrong.length > 0) fail(fold, at(play, k), `t >= R ${String(R)}: ${wrong.join("; ")}`);
    }
  }
}

// --- S-4: every margin rebuilt ----------------------------------------------------------------------

export interface ReproduceFold extends CheckFold {
  /** Ticks rebuilt, by the shape that made them (`S` stays 0: the sudden clock is deleted; the field is the step-1 record's). */
  ticks: { LEGACY: number; S: number; L: number };
  /** Stamps read, by overlay digest (`legacy` for none). */
  stamps: Record<string, number>;
}

export function emptyReproduceFold(): ReproduceFold {
  return { ...emptyCheck(), ticks: { LEGACY: 0, S: 0, L: 0 }, stamps: {} };
}

export function reproduceMargins(fold: ReproduceFold, play: S1Play, d: Dials): void {
  fold.plays += 1;
  const digest = play.rules?.overlayDigest ?? "legacy";
  fold.stamps[digest] = (fold.stamps[digest] ?? 0) + 1;
  // The dials the stream's own stamp names (N9), checked against the bundle the fold was given.
  let own: Dials;
  if (play.rules === undefined) {
    if (d.stamp !== undefined) {
      fail(fold, at(play), `a play of a stamped bundle (${d.stamp.overlayDigest}) carries no rules on its PLAY_START`);
      return;
    }
    own = d;
  } else {
    if (d.stamp === undefined || d.stamp.name !== play.rules.name || d.stamp.overlayDigest !== play.rules.overlayDigest) {
      fail(fold, at(play), `the stream's stamp ${JSON.stringify(play.rules)} is not the bundle's ${JSON.stringify(d.stamp ?? null)}`);
      return;
    }
    if (readsStep6Facts(play.rules.name)) {
      // N9 at step 6: a step-6 arm is built only under the owner's answers (`buildStep6Arm`), so no
      // table of this build carries its dials; the stamp names the bundle's own dials when they
      // digest to its overlay digest (an arm's stamp digest is its `digest`, `overlayDigestOf`).
      if (overlayDigestOf(d.tunables) !== play.rules.overlayDigest) {
        fail(fold, at(play), `the bundle's dials digest to ${overlayDigestOf(d.tunables)}, not to ${play.rules.overlayDigest}, the dials its stamp names`);
        return;
      }
      own = dialsOf(d.tunables);
    } else {
      const arm = armOfDigest(play.rules.overlayDigest, isStampedRules(play.rules.name) ? play.rules.name : undefined);
      if (overlayDigestOf(d.tunables) !== arm.digest) {
        fail(fold, at(play), `the bundle's dials digest to ${overlayDigestOf(d.tunables)}, not to ${arm.digest}, the dials its stamp names`);
        return;
      }
      own = dialsOf(arm.tunables);
    }
  }
  for (const m of play.matchups) {
    const repMargin = m.rep.c.margin;
    const divisor = play.helped.has(m.rusher) ? (own.tunables.pocket.protection?.help.divisor ?? PROTECTION_HELP_DIVISOR) : 1;
    for (const k of m.ticks) {
      const x = legacyMarginOf(k, 0, own.tunables);
      if (x === undefined) {
        fail(fold, at(play, k), `a ${own.shape} tick without both rolls`);
        continue;
      }
      const gain = repMargin + x;
      // ADR-089 step 9 (R77): a helped rusher's positive margin on the gradual clock is divided, `round(min(t, R) x / (d R))`.
      const expected = own.shape !== "L" ? gain : divisor > 1 && gain > 0 ? lMarginExact(k.tick, own.R as number * divisor, gain, own.R as number) : lMarginExact(k.tick, own.R as number, gain);
      fold.ticks[own.shape] += 1;
      const band = passRushBandOf(own.tunables, expected);
      const tier = tierOf(own.tunables, expected);
      if (k.c.margin !== expected || k.c.band !== band || k.c.tier !== tier) {
        fail(fold, at(play, k), `${own.shape}: margin ${String(k.c.margin)} ${String(k.c.band)} ${k.c.tier}, rebuilt ${String(expected)} ${band} ${tier}`);
      }
    }
  }
  if (play.lateBlocks.length > 0) reproduceLateMargins(fold, play, own);
}

/**
 * Step 3 (s3 plays only; `lateBlocks` is empty on every other): every late tick's margin, band and
 * tier rebuilt with the dials the stamp names, `m` the touching CHECK's margin turned round, by
 * AM-2's form on the tick's two `:late` rolls; nothing is written for him before `t_e`.
 */
function reproduceLateMargins(fold: ReproduceFold, play: S1Play, own: Dials): void {
  const late = own.tunables.blitzPickup.lateBlock;
  if (late === undefined) {
    fail(fold, at(play), "late blocks on a play whose bundle carries no late block (blitzPickup.lateBlock)");
    return;
  }
  const te = late.engageSeconds;
  const w = late.weakMultiplier;
  for (const b of play.lateBlocks) {
    const m = lateRepMargin(b.touching.c.margin);
    for (const k of b.ticks) {
      if (k.tick < te - TOLERANCE) {
        fail(fold, at(play, k), `a late tick at ${String(k.tick)}, before t_e ${String(te)}`);
        continue;
      }
      if (own.shape !== "L") {
        fail(fold, at(play, k), "a late tick under legacy");
        continue;
      }
      const x = legacyMarginOf(k, 0, own.tunables);
      if (x === undefined || own.R === undefined) {
        fail(fold, at(play, k), "a late tick under L without both rolls");
        continue;
      }
      const expected = lateLMarginExact(k.tick, te, w, own.R, m + x);
      fold.ticks[own.shape] += 1;
      const band = passRushBandOf(own.tunables, expected);
      const tier = tierOf(own.tunables, expected);
      if (k.c.margin !== expected || k.c.band !== band || k.c.tier !== tier) {
        fail(fold, at(play, k), `late ${own.shape}: margin ${String(k.c.margin)} ${String(k.c.band)} ${k.c.tier}, rebuilt ${String(expected)} ${band} ${tier}`);
      }
    }
  }
}

// --- S-3 and S-7: the dice ------------------------------------------------------------------------

export interface BeatAccountingFold extends CheckFold {
  reps: number;
  /** `beats` and `uniformRolls` stay 0: the sudden clock is deleted; the fields are the step-1 record's. */
  beats: number;
  uniformRolls: number;
  /** Ticks with neither roll (none: every tick carries both). */
  dielessTicks: number;
  rolledTicks: number;
  /** Rolls whose label names a jitter die. */
  jitterRolls: number;
  /** Rolls whose label names the window (none: the window draws no die). */
  windowLabels: number;
}

export function emptyBeatAccountingFold(): BeatAccountingFold {
  return { ...emptyCheck(), reps: 0, beats: 0, dielessTicks: 0, rolledTicks: 0, jitterRolls: 0, uniformRolls: 0, windowLabels: 0 };
}

export function beatAccounting(fold: BeatAccountingFold, play: S1Play, d: Dials): void {
  fold.plays += 1;
  for (const k of play.checks) {
    for (const r of [k.c.roll, k.c.opposedRoll]) {
      if (r === undefined) continue;
      if (/window/i.test(r.rngLabel)) {
        fold.windowLabels += 1;
        fail(fold, at(play, k), `a roll's label names the window: ${r.rngLabel}`);
      }
      if (r.rngLabel.includes(":jitter")) fold.jitterRolls += 1;
    }
    if (k.c.roll === undefined && k.c.checkKind !== "pass_rush_tick") fail(fold, at(play, k), "a CHECK other than a pass_rush_tick without a roll");
    if (k.c.checkKind === "pass_rush_rep") fold.reps += 1;
    if (k.c.checkKind === "pass_rush_tick") {
      if (k.c.roll === undefined && k.c.opposedRoll === undefined) {
        fold.dielessTicks += 1;
        fail(fold, at(play, k), `a dieless tick under ${d.shape}`);
      } else {
        fold.rolledTicks += 1;
        if (k.c.roll === undefined || k.c.opposedRoll === undefined) fail(fold, at(play, k), "a tick carries one roll of two");
      }
    }
  }
  for (const k of play.orphanTicks) fail(fold, at(play, k), `the tick's rollRef ${String(k.c.rollRef)} names no rep of the play`);
  if (play.lateBlocks.length > 0) lateBlockAccounting(fold, play, d);
}

/**
 * Step 3's late blocks on one s3 play (plan §2.7): the late ticks name the touching CHECK, with a
 * rusher of the play first and the toucher second (`freeRunKey.ts`'s `touchOfCheck`: a pickup's
 * back, a stunt's looper blocker), and carry both `:late` rolls, each drawn under its own tick
 * (`rush/t<tick>/`).
 */
function lateBlockAccounting(fold: BeatAccountingFold, play: S1Play, d: Dials): void {
  const rushers = new Set(play.rushers);
  const center = centerOfEvents(play.events);
  for (const b of play.lateBlocks) {
    const touching = b.touching;
    const tLabel = touching.c.roll?.rngLabel ?? "";
    const hand = touchOfCheck(touching.c, center)?.hand;
    if (hand === undefined) fail(fold, at(play, touching), "a late block whose touching CHECK names no toucher");
    if (d.shape !== "L") {
      fail(fold, at(play, touching), "a late block under legacy");
      continue;
    }
    for (const k of b.ticks) {
      const wrong: string[] = [];
      if (k.c.roll === undefined || k.c.opposedRoll === undefined) wrong.push("not both rolls");
      if (k.c.rollRef !== tLabel) wrong.push("rollRef is not the touching CHECK's label");
      if (k.c.actors.length !== 2) wrong.push(`${String(k.c.actors.length)} actors, not two`);
      if (hand !== undefined && k.c.actors[1] !== hand) wrong.push(`second actor ${String(k.c.actors[1])} is not the toucher ${hand}`);
      if (!rushers.has(String(k.c.actors[0]))) wrong.push(`first actor ${String(k.c.actors[0])} is not a rusher of the play`);
      // Both dice are drawn under the tick they are published on, `rush/t<tick>/` (check-bugs N4).
      const onTick = `/rush/t${k.tick.toFixed(1)}/`;
      if (k.c.roll !== undefined && !k.c.roll.rngLabel.endsWith(`${onTick}${String(k.c.actors[0])}:late`)) wrong.push(`roll label ${k.c.roll.rngLabel}`);
      // CT-F7: the toucher's die names the man he blocks, `<toucherId>:late:<rusherId>`.
      if (k.c.opposedRoll !== undefined && !k.c.opposedRoll.rngLabel.endsWith(`${onTick}${String(k.c.actors[1])}:late:${String(k.c.actors[0])}`)) {
        wrong.push(`opposed roll label ${k.c.opposedRoll.rngLabel}`);
      }
      if (wrong.length > 0) fail(fold, at(play, k), `late tick under L: ${wrong.join("; ")}`);
    }
  }
}

// --- S-8: the approach ------------------------------------------------------------------------------

export interface ApproachFold extends CheckFold {
  /** Pocket-1 threatened rushers, by published label: agreeing with the derivation, and not. */
  byLabel: Record<string, { agree: number; disagree: number }>;
  /** Every RUSH_THREAT of a pocket-1 play checked against its rusher's derived label. */
  threats: number;
  /** Rushers never a threat (BLOCKED, derived; never published). */
  blocked: number;
  /** Legacy plays: no threat may publish an approach. */
  legacyPlays: number;
}

export function emptyApproachFold(): ApproachFold {
  return { ...emptyCheck(), byLabel: {}, threats: 0, blocked: 0, legacyPlays: 0 };
}

export function approachAgreement(fold: ApproachFold, play: S1Play, d: Dials): void {
  fold.plays += 1;
  let labels: ReturnType<typeof approachesOfPlay>;
  try {
    labels = approachesOfPlay(play.events, pushMarginOf(d.tunables), d.tunables.pocket.protection?.help.divisor ?? PROTECTION_HELP_DIVISOR);
  } catch (e: unknown) {
    fail(fold, at(play), e instanceof Error ? e.message : String(e));
    return;
  }
  if (play.rules === undefined) {
    fold.legacyPlays += 1;
    return;
  }
  for (const [rusher, a] of labels) {
    if (a.derived === undefined) {
      fold.blocked += 1;
      continue;
    }
    const published = a.label.approach;
    const cell = (fold.byLabel[published] ??= { agree: 0, disagree: 0 });
    if (published === a.derived.approach) cell.agree += 1;
    else {
      cell.disagree += 1;
      fail(fold, at(play), `rusher ${rusher}: published ${published}, derived ${a.derived.approach} (${a.derived.row})`);
    }
    for (const t of play.threats) {
      if (t.rusher !== rusher) continue;
      fold.threats += 1;
      if (t.approach !== a.derived.approach) fail(fold, at(play), `rusher ${rusher}'s RUSH_THREAT at ${String(t.tick)} publishes ${String(t.approach)}, derived ${a.derived.approach}`);
    }
  }
}

// --- the five together ------------------------------------------------------------------------------

export interface S1Folds {
  windowTicks: WindowTicksFold;
  lToday: LTodayFold;
  margins: ReproduceFold;
  beats: BeatAccountingFold;
  approach: ApproachFold;
}

export function emptyS1Folds(): S1Folds {
  return {
    windowTicks: emptyWindowTicksFold(),
    lToday: emptyLTodayFold(),
    margins: emptyReproduceFold(),
    beats: emptyBeatAccountingFold(),
    approach: emptyApproachFold(),
  };
}

/** Every step-1 stream check on one game, with the bundle that played it (K14: never a default). */
export function foldS1Game(folds: S1Folds, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  const d = dialsOf(tunables);
  for (const play of s1PlaysOf(events)) {
    lEqualsTodayCheck(folds.lToday, play, d);
    reproduceMargins(folds.margins, play, d);
    beatAccounting(folds.beats, play, d);
    approachAgreement(folds.approach, play, d);
  }
}

/** The folds' structural failures, by check; empty when every check that applies passed. */
export function s1Problems(folds: S1Folds): readonly string[] {
  const out: string[] = [];
  for (const [name, fold] of Object.entries(folds) as [keyof S1Folds, CheckFold][]) {
    if (fold.problemCount > 0) out.push(`${name}: ${String(fold.problemCount)} failure${fold.problemCount === 1 ? "" : "s"}, first: ${fold.problems[0] ?? ""}`);
  }
  return out;
}

// --- the exclusive affected plays (ADR-089:927) -------------------------------------------------------

export interface AffectedFold {
  dropbacks: number;
  /** Dropbacks each exclusive mechanism touched. */
  byMechanism: Partial<Record<Mechanism, number>>;
  /** Window: dropbacks whose only non-CLEAN statuses follow a played window tick, before any threat. */
  windowOnlyDirt: number;
  /** Dropbacks any exclusive mechanism touched (the report's one figure per league). */
  union: number;
}

export function emptyAffectedFold(mechanisms: readonly Mechanism[]): AffectedFold {
  return { dropbacks: 0, byMechanism: Object.fromEntries(MECHANISMS.filter((m) => mechanisms.includes(m)).map((m) => [m, 0])), windowOnlyDirt: 0, union: 0 };
}

const TOUCHED_BY_HEELS = new Set(["BLOCKER_BEATEN", "RUSHER_GAINING"]);

/** Step 2's mechanisms (plan §4.3), read off the live threat set; any other leaves the play unread. */
const STEP2_MECHANISMS: ReadonlySet<Mechanism> = new Set(["MUST_ACT", "HALF", "FOLLOWS", "COUNTER_LESS_SEEN"]);

/** A patch set's one leaf, as the interval (proposed, current] its patch moves a horizon across. */
function horizonBand(set: readonly { readonly proposedValue: unknown; readonly currentValue: unknown }[], name: string): { readonly lo: number; readonly hi: number } {
  const p = set[0];
  if (set.length !== 1 || p === undefined || typeof p.proposedValue !== "number" || typeof p.currentValue !== "number" || !(p.proposedValue < p.currentValue)) {
    throw new Error(`foldAffectedGame: ${name} is not one patch moving a horizon down`);
  }
  return { lo: p.proposedValue, hi: p.currentValue };
}

const HALF_BAND = horizonBand(HALF, "HALF");
const FOLLOWS_BAND = horizonBand(FOLLOWS, "FOLLOWS");
const inBand = (x: number | undefined, b: { readonly lo: number; readonly hi: number }): boolean => x !== undefined && x > b.lo + TOLERANCE && x <= b.hi + TOLERANCE;

/**
 * Step 2's four on one play (plan §4.3, C1-F12), on the live set at each status tick (`s2Stream.ts`'s
 * `readS2Play`): HALF, a status tick whose nearest live threat is in (0.5, 1.0] s (HALF's patch);
 * FOLLOWS, one in (1.0, 2.0] s (FOLLOWS's); MUST_ACT, a status-forcing tick (`pocket.forcesDecision`)
 * with no threat within the arm's own C, or arrived; COUNTER_LESS_SEEN, a live WON_REP threat at a
 * status tick.
 */
function step2Hits(hit: Set<Mechanism>, play: S1Play, tunables: Tunables): void {
  const s2 = readS2Play(play.playId, play.events);
  if (s2 === undefined) return;
  const forcing = new Set<string>(tunables.pocket.forcesDecision as readonly string[]);
  const C = tunables.arrival.collapsingWithinSeconds;
  for (const s of s2.statuses) {
    if (inBand(s.minTta, HALF_BAND)) hit.add("HALF");
    if (inBand(s.minTta, FOLLOWS_BAND)) hit.add("FOLLOWS");
    if (forcing.has(s.status) && !threatPartAt(s, C)) hit.add("MUST_ACT");
    if (s.live.some((x) => x.origin === "WON_REP")) hit.add("COUNTER_LESS_SEEN");
  }
}

/** Step 3's five (plan §5.1's exclusive mechanisms), read off the play's own events; any other leaves the play unread. */
const STEP3_MECHANISMS: ReadonlySet<Mechanism> = new Set(["FREE_RUN", "LATE_BLOCK", "CLIMB_FRONT", "MUG_HEAD_ONLY", "BAND_EDGES"]);

/** A margin's band through a band table (the engine's `bandFor`: the first `minMargin` reached, else the last). */
function bandThrough(bands: readonly { readonly label: string; readonly minMargin: number }[], margin: number): string | undefined {
  for (const b of bands) if (margin >= b.minMargin) return b.label;
  return bands[bands.length - 1]?.label;
}

/** A band table with `BAND_EDGES`' patched edges put back at their current values (`<prefix>.bands.<i>.minMargin`). */
function unshiftedBands(bands: readonly { readonly label: string; readonly minMargin: number }[], prefix: string): readonly { readonly label: string; readonly minMargin: number }[] {
  return bands.map((b, i) => {
    const p = BAND_EDGES.find((x) => x.tunableId === `${prefix}.bands.${String(i)}.minMargin`);
    return p === undefined || typeof p.currentValue !== "number" ? b : { label: b.label, minMargin: p.currentValue };
  });
}

/**
 * Step 3's five on one play (plan §5.1): FREE_RUN, a threat on the free-run clock under the arm's own
 * reading (`freeRunKey.ts`, AM-2's key); LATE_BLOCK, a late block (a late beat or a late tick;
 * `readS1Play` reads them on s3 plays only); CLIMB_FRONT, a `pocket_movement` CHECK with a step-up
 * left whose live threats close the climb lane under one rule and not the other (FRONT: a threat
 * whose from-class is FRONT, `fromOfApproach` on his latest published approach; INTERIOR: an
 * INTERIOR-aligned threat); MUG_HEAD_ONLY, every dropback (the picture is drawn on each); BAND_EDGES,
 * a pickup or stunt CHECK whose published band is not the one its margin gets with `BAND_EDGES`'
 * edges put back. CLIMB_FRONT reads the movement gate's picks only: not a clean pick (`:clean`)
 * under `pocket.cleanPocket`, nor a deadline pick (`:deadline`) under `pocket.outs`.
 */
function step3Hits(hit: Set<Mechanism>, play: S1Play, tunables: Tunables, mechanisms: readonly Mechanism[]): void {
  const wants = (m: Mechanism): boolean => mechanisms.includes(m);
  if (wants("FREE_RUN")) {
    const key = clockKeyOf(tunables);
    const touches = new Map<string, Touch>();
    const center = centerOfEvents(play.events);
    for (const k of play.checks) {
      const touch = touchOfCheck(k.c, center);
      if (touch !== undefined && k.c.roll !== undefined) touches.set(k.c.roll.rngLabel, touch);
    }
    for (const { event } of play.events) {
      if (event.type !== "RUSH_THREAT") continue;
      if (onClockUnder(key, event.payload.origin, touches.get(event.payload.rollRef))) {
        hit.add("FREE_RUN");
        break;
      }
    }
  }
  if (wants("LATE_BLOCK") && play.lateBlocks.length > 0) hit.add("LATE_BLOCK");
  if (wants("CLIMB_FRONT")) {
    const maxStepUps = tunables.pocketMovement.stepUp.maxPerPlay;
    // Step 5a: under the play's `pocket.cleanPocket` only today's picks (`:movement`) count; a clean
    // pick (`:clean`, `cleanPick.ts`) is not the movement gate's, so the lane rule it reads is not
    // the one CLIMB_FRONT compares. Step 6 (plan §3.2 K2): under the arm's `pocket.outs` the deadline
    // pick (`:deadline`, 2.11, made after QB_PURSUIT between RUN and THROWAWAY) is not the gate's either.
    const block = cleanPocketOf(tunables);
    const outs = outsOf(tunables);
    const live = new Map<string, { readonly alignment: RushAlignment; readonly approach: unknown }>();
    let stepUps = 0;
    for (const { event } of play.events) {
      if (event.type === "RUSH_THREAT") {
        const t = event.payload as unknown as { readonly rusher: unknown; readonly state: string; readonly alignment: RushAlignment; readonly approach?: unknown };
        if (t.state === "RESET") live.delete(String(t.rusher));
        else live.set(String(t.rusher), { alignment: t.alignment, approach: t.approach });
      } else if (event.type === "QB_PURSUIT") live.clear();
      else if (event.type === "QB_DECISION" && event.payload.choice === "STEP_UP") stepUps += 1;
      else if (
        event.type === "CHECK" &&
        event.payload.checkKind === "pocket_movement" &&
        stepUps < maxStepUps &&
        (block === undefined || !isCleanPickLabel(event.payload.roll.rngLabel)) &&
        (outs === undefined || !isDeadlinePickLabel(event.payload.roll.rngLabel))
      ) {
        const set = [...live.values()];
        const interior = set.some((x) => x.alignment === "INTERIOR");
        const front = set.some((x) => typeof x.approach === "string" && x.approach !== "BLOCKED" && fromOfApproach(x.approach as Exclude<RushApproach, "BLOCKED">, x.alignment) === "FRONT");
        if (interior !== front) {
          hit.add("CLIMB_FRONT");
          break;
        }
      }
    }
  }
  if (wants("MUG_HEAD_ONLY")) hit.add("MUG_HEAD_ONLY");
  if (wants("BAND_EDGES")) {
    const pickup = unshiftedBands(tunables.blitzPickup.bands, "blitzPickup");
    const stunt = unshiftedBands(tunables.stunt.bands, "stunt");
    for (const k of play.checks) {
      const table = k.c.checkKind === "blitz_pickup" ? pickup : k.c.checkKind === "stunt_communication" ? stunt : undefined;
      if (table === undefined || k.c.band === undefined) continue;
      if (bandThrough(table, k.c.margin) !== k.c.band) {
        hit.add("BAND_EDGES");
        break;
      }
    }
  }
}

/** Step 4's two (plan §4): CONTACT and MOTION, read off the play's own events; any other leaves the play unread. */
const STEP4_MECHANISMS: ReadonlySet<Mechanism> = new Set(["CONTACT", "MOTION"]);

/**
 * Step 4's two on one play: CONTACT, a play with an `arrival_contest` CHECK (P6); MOTION, a play with
 * a `QB_HIT` of phase THROWING (P7), a hit inside the motion. Both are read by their type strings,
 * which the contracts union does not name until the petitions are in contracts.
 */
function step4Hits(hit: Set<Mechanism>, play: S1Play, mechanisms: readonly Mechanism[]): void {
  for (const { event } of play.events) {
    const payload = (event as { readonly payload?: unknown }).payload as { readonly checkKind?: unknown; readonly phase?: unknown } | undefined;
    if (mechanisms.includes("CONTACT") && event.type === "CHECK" && payload?.checkKind === "arrival_contest") hit.add("CONTACT");
    if (mechanisms.includes("MOTION") && (event.type as string) === "QB_HIT" && payload?.phase === "THROWING") hit.add("MOTION");
  }
}

/**
 * Counts the dropbacks each of `mechanisms` touched, on one game of the arm (`tunables` is the arm's):
 * L, a
 * dropback with a tick before R whose band differs from the unscaled band of its own rolls; Heels and
 * Past only, a dropback with a BLOCKER_BEATEN or RUSHER_GAINING tick; the hold, the horizons and the
 * late free rushers, every dropback; step 2's four as `step2Hits` reads them; step 3's five as
 * `step3Hits` reads them; step 4's two as `step4Hits` reads them.
 */
export function foldAffectedGame(fold: AffectedFold, events: readonly MatchEventEnvelope[], tunables: Tunables, mechanisms: readonly Mechanism[]): void {
  const d = dialsOf(tunables);
  const step2 = mechanisms.some((m) => STEP2_MECHANISMS.has(m));
  const step3 = mechanisms.some((m) => STEP3_MECHANISMS.has(m));
  const step4 = mechanisms.some((m) => STEP4_MECHANISMS.has(m));
  for (const play of s1PlaysOf(events)) {
    fold.dropbacks += 1;
    const hit = new Set<Mechanism>();
    for (const m of play.matchups) {
      for (const k of m.ticks) {
        if (TOUCHED_BY_HEELS.has(String(k.c.band))) {
          hit.add("HEELS");
          hit.add("PAST_ONLY");
        }
        if (d.R !== undefined && k.tick < d.R - TOLERANCE) {
          const x = legacyMarginOf(k, m.rep.c.margin, tunables);
          if (x !== undefined && k.c.band !== passRushBandOf(tunables, x)) hit.add("L");
        }
      }
    }
    hit.add("HOLD");
    hit.add("HORIZONS");
    hit.add("LATE");
    if (step2) step2Hits(hit, play, tunables);
    if (step3) step3Hits(hit, play, tunables, mechanisms);
    if (step4) step4Hits(hit, play, mechanisms);
    let any = false;
    for (const mech of mechanisms) {
      if (!hit.has(mech)) continue;
      fold.byMechanism[mech] = (fold.byMechanism[mech] ?? 0) + 1;
      any = true;
    }
    if (any) fold.union += 1;
  }
}
