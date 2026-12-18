/**
 * M4, THE ALARM MIX (ADR-089 step 0; plan §6.2; ADR-089 §6.0 M4; `TM` §8; `two/read1.md:144-156`).
 *
 * At each dropback's FIRST NON-CLEAN tick (the first published POCKET_STATUS that is not CLEAN):
 * who set it off, by approach, and how often two rushers set it off at once.
 *
 * **TM's cause rule**, coded from the reader's text (`read1.md:151-152`): "At the first non-clean
 * ... tick, every rusher whose own channel reaches the published status is a cause. An arrival names
 * its origin; otherwise the band, otherwise the counter. Shares split each tick evenly among its
 * causes." A rusher's own channels are M2's per-rusher rebuild under TODAY (`m2ForcingSource.ts`),
 * whose statuses equal the stream's on every tick (its identity). "Reaches" is read as: the worst
 * of his three channels equals the published status (no channel can exceed it, the status being the
 * worst of all). The multi-cause share is the share of first non-clean ticks with two causes or
 * more. The reader measured 29.1% (6,395 of 21,962) on gen base with a harness since deleted (K3);
 * the test reproduces it or reports what it gets.
 *
 * **The naive rule** (printed beside, K3): two or more live threats at that tick (the planner's
 * 36.3% on gen, 36.5% on flat).
 *
 * **First registrations by approach:** each cause's share of the tick, keyed by his §4.0 label
 * (`approach.ts`). Before `pocket-1.s7` every threat counts as registered (ADR-089:489), so a cause is
 * a registration; on a step-7 stream registration is read from the stream's looks (`s7Stream.ts`), and
 * the alarm's own picks are read by `foldM4Step7Play` below.
 *
 * **Step 7** (plan §3.2 K2 M4; AM-4's alarm, D36; `engine/src/sim/sight.ts` and `sim/passPlay.ts`'s
 * `soundAlarms`): `s7AlarmsOf` reads, man by man, each alarm a step-7 play set and what became of it.
 * A man's alarm is set by his first registration when it is EARLY and he has not come round behind,
 * at the moment of the seam that registered him (`alarmMomentOf`, restated): the snap look's on the
 * first tick, a beat look's on the next tick, a top-of-tick look's on its tick, a bull rusher's push
 * window one tick step after its first report (`s7Stream.ts`'s `pushWindowTickOf`: one step before his
 * threat's creation when he is created at 1.5 s or later, his creation's own tick when at 1.0 s; R14
 * stream-2 and stream-3), and under ONE_ROLL a free runner seen EARLY at the snap on the first tick he
 * is within 1.0 s (D20). A PUSH threat created on the first tick gets no window: under LOOKS his beat
 * look registers him, and under ONE_ROLL his `:sense` with no roll and no CHECK, each at his creation
 * with the moment one step later. Under FIRST_LOOK, and with an alarm and no registration, every man
 * registers with no CHECK at his push window as above, else at the moment of his first threat that
 * stood, EARLY with more than half a second left: the snap, or a creation the clock did not retire at
 * once (one retired at once draws no look, stream-5; a man first looked at the top of a tick, after
 * an arrival at his creation, is not read). Then, in stream order from his registration (a bull
 * rusher's from the TICK of his window's report, before his threat exists), the alarm is FIRED by its
 * own `:alarm` CHECK; FOLDED into must act's pick when must act falls on or after its moment with him
 * on the list, or with a bull rusher's threat on it or not yet published (the engine's `alarmByPush`;
 * D36: counted fired, no `:alarm` CHECK); DROPPED_BEHIND when he came round behind first (a step-up
 * under his ARC, a won dodge); DROPPED_PICK when a pick left the pocket or ended the play first (an
 * escape, a throwaway, a play-ending contest or roll after the pick on its tick; counted apart, plan
 * §2 intro); else NOT_REACHED (the play ended first). A bull rusher's alarm fired or folded before his
 * threat is published is classed by that later threat (PUSH). Under `men: WON_REP` (J2RW) only a man a
 * won rep created sets one. Counted: the fired alarms by approach and band and by the response after
 * them, the folded ones by approach, which seam registered each, the share on must act's tick
 * (ADR:3112: folded over fired and folded), and the dropped ones apart. An `:alarm` on a bull rusher
 * with no threat in the play at all (the ball out before his beat) is classed PUSH by his
 * `pass_rush_rep` CHECK under §4.0's row 5 (move POWER, latent margin in the card's PUSH range,
 * `pushMarginOf`), where `approachOf` would call a man with no threat BLOCKED; his seam is PUSH and his
 * moment is not on the stream (his push window's registration is no stream record), so only his fired
 * alarm is read: one that folds or drops leaves no record and is not counted. Reported, never graded;
 * no die is drawn.
 */
import type { MatchEventEnvelope, PlayerId, PocketStatus, Position } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { FALSE_ALARM_FALLBACK_SHARE } from "./lPush.js";
import { severityOf } from "../knownTruth/pocketLadder.js";
import { approachesOfPlay, isPushRep, pushMarginOf } from "./approach.js";
import { ARM_TODAY, replayPassPlay, type ArmTick, type RusherChannels } from "./m2ForcingSource.js";
import { playsOf } from "./throwClass.js";
import { isCleanPickLabel } from "./cleanPick.js";
import { isDeadlinePickLabel } from "./s6Stream.js";
import { perRusherPickOf, pushWindowTickOf, readS7Play, registrationOf, remainingTenthsOf, retiredAtCreation, S7_LATE_WITHIN_TENTHS, type S7Play, type S7Threat } from "./s7Stream.js";

export type CauseKind = "WON_REP" | "UNBLOCKED" | "PICKUP_LOST" | "STUNT_LOOPER" | "BAND" | "COUNTER";

export interface Cause {
  readonly rusher: string;
  readonly kind: CauseKind;
}

/** The causes of one status tick by TM's rule. */
export function causesOf(tick: ArmTick, tunables: Tunables): readonly Cause[] {
  const target = severityOf(tick.published, tunables);
  const out: Cause[] = [];
  for (const r of tick.rushers) {
    const kind = causeKindOf(r, target, tunables);
    if (kind !== undefined) out.push({ rusher: r.rusher, kind });
  }
  return out;
}

function causeKindOf(r: RusherChannels, target: number, tunables: Tunables): CauseKind | undefined {
  if (severityOf(r.arrival, tunables) === target && r.origin !== undefined) return r.origin;
  if (severityOf(r.band, tunables) === target) return "BAND";
  if (severityOf(r.counter, tunables) === target) return "COUNTER";
  return undefined;
}

/** The dropback's first non-clean tick, if any. */
export function firstNonClean(ticks: readonly ArmTick[]): ArmTick | undefined {
  return ticks.find((t) => t.published !== ("CLEAN" satisfies PocketStatus));
}

export interface M4Fold {
  dropbacks: number;
  nonClean: number;
  multiCause: number;
  noCause: number;
  naiveMulti: number;
  /** Cause shares (each tick's 1 split evenly) by kind. */
  byKind: Record<string, number>;
  /** Cause shares by §4.0 approach. */
  byApproach: Record<string, number>;
  /** Cause shares by approach and kind together ("FREE/UNBLOCKED"). */
  byApproachKind: Record<string, number>;
  statusChecks: number;
  statusMismatches: number;
}

export function emptyM4Fold(): M4Fold {
  return { dropbacks: 0, nonClean: 0, multiCause: 0, noCause: 0, naiveMulti: 0, byKind: {}, byApproach: {}, byApproachKind: {}, statusChecks: 0, statusMismatches: 0 };
}

const add = (m: Record<string, number>, k: string, v: number): void => {
  m[k] = (m[k] ?? 0) + v;
};

/** Fold one dropback's TODAY ticks, with the play's approach labels. */
export function foldM4Ticks(fold: M4Fold, ticks: readonly ArmTick[], approachOf: (rusher: string) => string, tunables: Tunables): void {
  fold.dropbacks += 1;
  for (const t of ticks) {
    fold.statusChecks += 1;
    if (t.status !== t.published) fold.statusMismatches += 1;
  }
  const t = firstNonClean(ticks);
  if (t === undefined) return;
  fold.nonClean += 1;
  if (t.liveThreats >= 2) fold.naiveMulti += 1;
  const causes = causesOf(t, tunables);
  if (causes.length === 0) {
    fold.noCause += 1;
    return;
  }
  if (causes.length >= 2) fold.multiCause += 1;
  const share = 1 / causes.length;
  for (const c of causes) {
    const approach = approachOf(c.rusher);
    add(fold.byKind, c.kind, share);
    add(fold.byApproach, approach, share);
    add(fold.byApproachKind, `${approach}/${c.kind}`, share);
  }
}

/** Fold one game. */
export function foldM4Game(fold: M4Fold, events: readonly MatchEventEnvelope[], tunables: Tunables, positions: ReadonlyMap<PlayerId, Position>, gameSeed: string): void {
  for (const play of playsOf(events)) {
    const r = replayPassPlay(play.playId, play.events, { tunables, positions, gameSeed, arm: ARM_TODAY });
    if (r === undefined) continue;
    const labels = approachesOfPlay(play.events);
    foldM4Ticks(fold, r.ticks, (rusher) => labels.get(rusher)?.label.approach ?? "UNLABELLED", tunables);
  }
}

export function m4Summary(fold: M4Fold): Readonly<Record<string, unknown>> {
  const pct = (n: number, d: number): number => (d === 0 ? 0 : Number(((100 * n) / d).toFixed(2)));
  const shares = (m: Record<string, number>): Record<string, number> => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, pct(v, fold.nonClean - fold.noCause)]));
  return {
    dropbacks: fold.dropbacks,
    firstNonClean: fold.nonClean,
    multiCause: fold.multiCause,
    multiCauseSharePct: pct(fold.multiCause, fold.nonClean),
    naiveMulti: fold.naiveMulti,
    naiveMultiSharePct: pct(fold.naiveMulti, fold.nonClean),
    noCause: fold.noCause,
    byKindPct: shares(fold.byKind),
    byApproachPct: shares(fold.byApproach),
    byApproachKindPct: shares(fold.byApproachKind),
    identity: { statusChecks: fold.statusChecks, statusMismatches: fold.statusMismatches },
    reported: { multiCause: 6_395, firstNonClean: 21_962, sharePct: 29.1, naiveSharePct: 36.3 },
  };
}

// --- step 7: the alarms, man by man (plan §3.2 K2 M4) ----------------------------------------------------

/** The seam that registered a man EARLY, which sets his alarm's moment (`engine/src/sim/sight.ts`'s `RegisteredBy`, and D20's free runner under ONE_ROLL). */
export type AlarmSeam = "SNAP" | "BEAT" | "TICK" | "PUSH" | "D20";
/** What became of an alarm, read from the stream (the engine's FIRED, FOLDED and DROPPED, with the drops split and the alarms the play never reached). */
export type AlarmFate = "FIRED" | "FOLDED" | "DROPPED_PICK" | "DROPPED_BEHIND" | "NOT_REACHED";

export interface S7Alarm {
  readonly rusher: string;
  /** The seam that registered him; `undefined` for a fired alarm the stream shows no EARLY first registration for (a fault). */
  readonly seam: AlarmSeam | undefined;
  /** The tick it falls due (`undefined` under D20 until his remaining time is within 1.0 s, or with no seam). */
  readonly moment: number | undefined;
  readonly fate: AlarmFate;
  /** The tick of its `:alarm` CHECK (FIRED), of must act's pick (FOLDED), of the pick or move that dropped it. */
  readonly tick: number | undefined;
  /** His approach at the pick: his latest published one, PUSH by his rep for a bull rusher with no threat, else UNCLASSED. */
  readonly approach: string;
  /** The `:alarm` CHECK's band (FIRED only). */
  readonly band: string | undefined;
  /** The `:alarm` CHECK's response (FIRED only; `s7Stream.ts`'s `pickResponseAt`: the decision after it, or ESCAPE when its escape roll comes first). */
  readonly choice: string | undefined;
  /** Classed PUSH by his `pass_rush_rep` CHECK: no threat of his is published in the play, before the pick or after it. */
  readonly pushByRep: boolean;
}

type Ev = { readonly type: string; readonly payload?: unknown };
type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});
const sameTick = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

/**
 * Must act's own pick: `movement/t<tick>:movement`, the engine's forced pick (`sim/passPlay.ts`'s
 * `movementRng.fork("t<tick>:movement")`), never an alarm's (`movement/t<tick>/<rusherId>:alarm`), a
 * contact's (`.../<rusherId>:contact`), the clean pick (`:clean`) or the deadline pick (`:deadline`).
 */
export function isMustActPickLabel(rngLabel: string): boolean {
  return /\/movement\/t\d+(\.\d+)?:movement$/.test(rngLabel) && perRusherPickOf(rngLabel) === undefined && !isCleanPickLabel(rngLabel) && !isDeadlinePickLabel(rngLabel);
}

/**
 * Every alarm one step-7 play set, read as the header says, with the faults found. `events` is the
 * play's slice (PLAY_START first), `play` its `readS7Play`; `tunables` the arm's own (K14).
 */
export function s7AlarmsOf(events: readonly MatchEventEnvelope[], play: S7Play, tunables: Tunables): { readonly alarms: readonly S7Alarm[]; readonly problems: readonly string[] } {
  const alarmBlock = tunables.pocket.sight?.alarm;
  const problems: string[] = [];
  if (alarmBlock === undefined) {
    for (const p of play.picks) if (p.kind === "alarm") problems.push(`${play.playId} t${p.tick.toFixed(1)}: an :alarm CHECK on a tree with no alarm block`);
    return { alarms: [], problems };
  }
  const evs = events.map((e) => e.event as unknown as Ev);
  const firstTickIndex = evs.findIndex((e) => e.type === "TICK");
  const clock = tunables.clock;
  const step = clock.tickStepSeconds;
  const start = recOf(evs.find((e) => e.type === "PLAY_START")?.payload);
  const rush = (Array.isArray(recOf(start["defense"])["rush"]) ? (recOf(start["defense"])["rush"] as readonly unknown[]) : []).map(recOf);
  const moveOf = (rusher: string): string | undefined => rush.find((r) => r["rusher"] === rusher)?.["move"] as string | undefined;
  const repMarginOf = (rusher: string): number | undefined => {
    for (const e of evs) {
      if (e.type !== "CHECK") continue;
      const c = recOf(e.payload);
      if (c["checkKind"] === "pass_rush_rep" && Array.isArray(c["actors"]) && String((c["actors"] as readonly unknown[])[0]) === rusher) return c["margin"] as number;
    }
    return undefined;
  };
  const push = pushMarginOf(tunables);
  const pushByRep = (rusher: string): boolean => {
    return isPushRep(moveOf(rusher), repMarginOf(rusher), push);
  };
  /** The seam of a look: SNAP before the first TICK; TICK when only looks stand between its tick's TICK and it; BEAT otherwise. */
  const seamOfLook = (index: number): "SNAP" | "TICK" | "BEAT" => {
    if (firstTickIndex < 0 || index < firstTickIndex) return "SNAP";
    for (let j = index - 1; j >= 0; j--) {
      const e = evs[j]!;
      if (e.type === "TICK") return "TICK";
      if (!(e.type === "CHECK" && recOf(e.payload)["checkKind"] === "pocket_sense")) return "BEAT";
    }
    return "SNAP";
  };
  const firstThreatOf = (rusher: string) => play.threats.find((t) => t.rusher === rusher);
  const latestBefore = (rusher: string, index: number) => [...play.threats].reverse().find((t) => t.rusher === rusher && t.index < index);
  const firstAfter = (rusher: string, index: number) => play.threats.find((t) => t.rusher === rusher && t.index > index);
  const round1 = (x: number): number => Number(x.toFixed(1));
  const beforeSnap = (index: number): boolean => firstTickIndex < 0 || index < firstTickIndex;
  type AlarmSet = { readonly seam: AlarmSeam; readonly moment: number | undefined; readonly at: number };
  /**
   * A bull rusher's alarm (stream-2, stream-3): his push window registered him at its first report
   * (`pushWindowTickOf`, read back from his first publication after the snap), so it falls one tick
   * step later, before his threat is on the list when his beat comes later still, and it is read from
   * the TICK of the report's tick on (a pick there that leaves the pocket drops it).
   */
  /**
   * Shape L (the relocated 5b; owner ruling Q1): a bull rusher is registered at the first BLOCKER_BEATEN report of his
   * block (`lPush.ts`), threat or none to come, so his alarm falls one tick step after that report and is read from the
   * report's CHECK on; no window is read back from his threat, which may never exist.
   */
  const lPushSetOf = (rusher: string): AlarmSet | undefined => {
    const reg = play.lPush.find((x) => x.rusher === rusher);
    return reg === undefined ? undefined : { seam: "PUSH", moment: round1(reg.tick + step), at: reg.index + 0.5 };
  };
  const pushSetOf = (first: S7Threat | undefined): AlarmSet | undefined => {
    if (first === undefined || beforeSnap(first.index) || first.state !== "TRAVELLING") return undefined;
    const w = pushWindowTickOf(first, tunables);
    if (w === undefined) return undefined;
    const at = evs.findIndex((e) => e.type === "TICK" && sameTick(Number(recOf(e.payload)["tick"]), w));
    return { seam: "PUSH", moment: round1(w + step), at: at < 0 ? first.index - 0.5 : at + 0.5 };
  };
  /** The man's alarm seam and moment, or `undefined` when his first registration sets none. */
  const setOf = (rusher: string): AlarmSet | undefined => {
    if (play.registration === "LOOKS" || play.registration === "ONE_ROLL") {
      const first = firstThreatOf(rusher);
      if (alarmBlock.men === "WON_REP" && first !== undefined && first.origin !== undefined && first.approach !== "PUSH" && threatOrigin(play, first.index) !== "WON_REP") return undefined;
      const reg = registrationOf(play, rusher).find((x) => x.registered);
      if (reg === undefined || reg.grade !== "EARLY") return undefined;
      const behindBefore = registrationOf(play, rusher).some((x) => !x.registered && x.index < reg.index);
      if (behindBefore) return undefined;
      if (reg.cause === "PUSH") return { seam: "PUSH", moment: round1(reg.tick + step), at: reg.index };
      // His `:sense` on a PUSH threat the window did not register (ONE_ROLL): no CHECK, the snap's or the creation's seam.
      const sensed = reg.cause === "PUSH_SENSE" ? { index: reg.index, tick: reg.tick, seam: beforeSnap(reg.index) ? ("SNAP" as const) : ("BEAT" as const) } : undefined;
      const look = sensed === undefined ? play.looks.find((l) => l.index === reg.look) : undefined;
      if (sensed === undefined && (look === undefined || look.label === "return")) return undefined;
      const at = sensed?.index ?? look!.index;
      const tick = sensed?.tick ?? look!.tick;
      const seam = sensed?.seam ?? seamOfLook(look!.index);
      if (seam === "SNAP" && play.registration === "ONE_ROLL" && first !== undefined && threatOrigin(play, first.index) !== "WON_REP") return { seam: "D20", moment: undefined, at };
      return { seam, moment: seam === "SNAP" ? clock.firstTick : seam === "TICK" ? tick : round1(tick + step), at };
    }
    // FIRST_LOOK, or an alarm with no registration: his push window as above, else the moment of his first
    // threat that stood (a creation the clock retired at once draws no look, stream-5), EARLY with more
    // than half a second left; LATE (or no look, his arrival not ahead) sets none.
    const pushed = lPushSetOf(rusher) ?? pushSetOf(firstThreatOf(rusher));
    if (pushed !== undefined) return pushed;
    const stood = play.threats.find((t) => t.rusher === rusher && t.state === "TRAVELLING" && !retiredAtCreation(play, t.index));
    if (stood === undefined) return undefined;
    if (alarmBlock.men === "WON_REP" && stood.approach !== "PUSH" && stood.origin !== "WON_REP") return undefined;
    if (remainingTenthsOf(stood.etaTick, stood.tick) <= S7_LATE_WITHIN_TENTHS) return undefined;
    const seam = beforeSnap(stood.index) ? "SNAP" : "BEAT";
    return { seam, moment: seam === "SNAP" ? clock.firstTick : round1(stood.tick + step), at: stood.index };
  };
  /** Whether the pick at `index` left the pocket or ended the play: an escape, a throwaway, or a play-ending contest or roll after it on its tick. */
  const leaves = (index: number, tick: number): boolean => {
    for (let j = index + 1; j < evs.length; j++) {
      const e = evs[j]!;
      if (e.type === "TICK") return false;
      if (e.type === "QB_PURSUIT" || e.type === "THROWAWAY") return true;
      if (e.type === "CHECK" && sameTick(tick, play.endTick)) {
        const k = recOf(e.payload)["checkKind"];
        if (k === "arrival_contest" || k === "scramble") return true;
      }
    }
    return false;
  };
  /** The move that brought him round behind: a won dodge on him, or a STEP_UP while his live threat is ARC. */
  const behindAt = (rusher: string, from: number): { readonly index: number; readonly tick: number } | undefined => {
    const moves: { index: number; tick: number }[] = [];
    for (const d of play.dodges) if (d.rusher === rusher && d.won && d.index > from) moves.push({ index: d.index, tick: d.tick });
    for (const x of play.decisions) {
      if (x.choice !== "STEP_UP" || x.index <= from) continue;
      const t = latestBefore(rusher, x.index);
      if (t !== undefined && t.state !== "RESET" && t.approach === "ARC" && t.etaTick > x.tick + 1e-9) moves.push({ index: x.index, tick: x.tick });
    }
    return moves.sort((a, b) => a.index - b.index)[0];
  };
  const live = (rusher: string, index: number): boolean => {
    const t = latestBefore(rusher, index);
    return t !== undefined && t.state !== "RESET" && t.state !== "ARRIVED";
  };
  const men = [...new Set([...play.threats.map((t) => t.rusher), ...play.looks.map((l) => l.rusher), ...play.picks.filter((p) => p.kind === "alarm").map((p) => p.rusher), ...play.lPush.map((x) => x.rusher)])].sort();
  const alarms: S7Alarm[] = [];
  for (const rusher of men) {
    const set = setOf(rusher);
    const fired = play.picks.find((p) => p.kind === "alarm" && p.rusher === rusher);
    if (fired !== undefined) {
      const t = latestBefore(rusher, fired.index);
      // A bull rusher's alarm falls before his threat is on the list: classed by his later PUSH threat (stream-2).
      const later = t === undefined ? firstAfter(rusher, fired.index) : undefined;
      const byRep = t === undefined && later === undefined && pushByRep(rusher);
      const approach = t?.approach ?? later?.approach ?? (byRep ? "PUSH" : "UNCLASSED");
      if (approach === "UNCLASSED") problems.push(`${play.playId} t${fired.tick.toFixed(1)}: an :alarm on ${rusher}, who has no threat and whose rep is not PUSH`);
      else if (later !== undefined && (later.approach !== "PUSH" || set?.seam !== "PUSH")) problems.push(`${play.playId} t${fired.tick.toFixed(1)}: an :alarm on ${rusher} before his first threat, which is no bull rusher's push window (${String(later.approach)})`);
      // A bull rusher with no threat in the play was registered at his push window's first report, which is
      // no stream record (AM-4 `noLook.PUSH`): his seam is PUSH and his moment is not on the stream.
      if (set === undefined && !byRep) problems.push(`${play.playId} t${fired.tick.toFixed(1)}: an :alarm on ${rusher}, whom the stream shows no first registration EARLY for`);
      else if (set?.moment !== undefined && fired.tick < set.moment - 1e-9) problems.push(`${play.playId} t${fired.tick.toFixed(1)}: an :alarm on ${rusher} before its moment t${set.moment.toFixed(1)}`);
      if (play.picks.filter((p) => p.kind === "alarm" && p.rusher === rusher).length > 1) problems.push(`${play.playId}: two :alarm CHECKs on ${rusher} (one alarm a man a play)`);
      alarms.push({ rusher, seam: set?.seam ?? (byRep ? "PUSH" : undefined), moment: set?.moment, fate: "FIRED", tick: fired.tick, approach, band: fired.band, choice: fired.choice, pushByRep: byRep });
      continue;
    }
    if (set === undefined) continue;
    // In stream order from the registration: came round behind, must act's pick on or after the moment with him on the list, a pick that left the pocket.
    const behind = behindAt(rusher, set.at);
    let fate: AlarmFate = "NOT_REACHED";
    let tick: number | undefined;
    let approach = latestBefore(rusher, Number.POSITIVE_INFINITY)?.approach ?? (pushByRep(rusher) ? "PUSH" : "UNCLASSED");
    for (const m of play.movements) {
      if (m.index <= set.at) continue;
      if (behind !== undefined && behind.index < m.index) break;
      const due = set.moment !== undefined ? m.tick >= set.moment - 1e-9 : d20Due(play, rusher, m.index, m.tick);
      // A bull rusher's alarm is due on or off the list, his threat published yet or not (the engine's `alarmByPush`).
      if (isMustActPickLabel(m.rngLabel) && due && (set.seam === "PUSH" || live(rusher, m.index))) {
        fate = "FOLDED";
        tick = m.tick;
        approach = latestBefore(rusher, m.index)?.approach ?? firstAfter(rusher, m.index)?.approach ?? "PUSH";
        break;
      }
      if (leaves(m.index, m.tick)) {
        fate = "DROPPED_PICK";
        tick = m.tick;
        break;
      }
    }
    if (fate === "NOT_REACHED" && behind !== undefined) {
      fate = "DROPPED_BEHIND";
      tick = behind.tick;
    }
    alarms.push({ rusher, seam: set.seam, moment: set.moment, fate, tick, approach, band: undefined, choice: undefined, pushByRep: false });
  }
  return { alarms, problems };
}

/** A threat publication's origin (the stream's `RUSH_THREAT.origin`). */
function threatOrigin(play: S7Play, index: number): string | undefined {
  return play.threats.find((t) => t.index === index)?.origin;
}

/** D20 (ONE_ROLL): a free runner seen EARLY at the snap is due on the first tick his remaining time is within 1.0 s. */
function d20Due(play: S7Play, rusher: string, index: number, tick: number): boolean {
  const t = [...play.threats].reverse().find((x) => x.rusher === rusher && x.index < index);
  return t !== undefined && t.state !== "RESET" && remainingTenthsOf(t.etaTick, tick) <= 10;
}

export interface M4Step7Fold {
  dropbacks: number;
  /** Alarms set: fired, folded, dropped and not reached. */
  alarms: number;
  fired: number;
  folded: number;
  droppedPick: number;
  droppedBehind: number;
  notReached: number;
  /** Fired alarms by `<approach>/<band>`, and by the response after them. */
  firedByApproachBand: Record<string, number>;
  firedByChoice: Record<string, number>;
  foldedByApproach: Record<string, number>;
  /** Fired and folded alarms by the seam that registered the man. */
  registeredBy: Record<string, number>;
  /** Fired alarms on a bull rusher with no threat, classed PUSH by his rep. */
  pushByRep: number;
  /**
   * Shape L only (the relocated 5b, owner ruling Q1; kept apart and made on the first L registration, so no S arm's fold
   * carries it): the bull rushers registered at their block's first BLOCKER_BEATEN report, those with no threat behind them
   * (false alarms), and the alarms (fired or folded) on each kind. The Q1 fallback reads `noThreat` over `registered`
   * against a fifth.
   */
  lPush?: { registered: number; noThreat: number; alarmsOnRegistered: number; alarmsOnNoThreat: number };
  problemCount: number;
  problems: string[];
}

export function emptyM4Step7Fold(): M4Step7Fold {
  return { dropbacks: 0, alarms: 0, fired: 0, folded: 0, droppedPick: 0, droppedBehind: 0, notReached: 0, firedByApproachBand: {}, firedByChoice: {}, foldedByApproach: {}, registeredBy: {}, pushByRep: 0, problemCount: 0, problems: [] };
}

/** One step-7 play's alarms into the fold. */
export function foldM4Step7Play(fold: M4Step7Fold, events: readonly MatchEventEnvelope[], play: S7Play, tunables: Tunables): void {
  fold.dropbacks += 1;
  const r = s7AlarmsOf(events, play, tunables);
  for (const a of r.alarms) {
    fold.alarms += 1;
    if (a.fate === "FIRED") {
      fold.fired += 1;
      add(fold.firedByApproachBand, `${a.approach}/${a.band ?? "NONE"}`, 1);
      add(fold.firedByChoice, a.choice ?? "NONE", 1);
      if (a.pushByRep) fold.pushByRep += 1;
    } else if (a.fate === "FOLDED") {
      fold.folded += 1;
      add(fold.foldedByApproach, a.approach, 1);
    } else if (a.fate === "DROPPED_PICK") fold.droppedPick += 1;
    else if (a.fate === "DROPPED_BEHIND") fold.droppedBehind += 1;
    else fold.notReached += 1;
    if ((a.fate === "FIRED" || a.fate === "FOLDED") && a.seam !== undefined) add(fold.registeredBy, a.seam, 1);
  }
  if (play.lPush.length > 0) {
    const L = (fold.lPush ??= { registered: 0, noThreat: 0, alarmsOnRegistered: 0, alarmsOnNoThreat: 0 });
    for (const reg of play.lPush) {
      L.registered += 1;
      if (!reg.threatened) L.noThreat += 1;
      const alarm = r.alarms.find((a) => a.rusher === reg.rusher && (a.fate === "FIRED" || a.fate === "FOLDED"));
      if (alarm !== undefined) {
        L.alarmsOnRegistered += 1;
        if (!reg.threatened) L.alarmsOnNoThreat += 1;
      }
    }
  }
  fold.problemCount += r.problems.length;
  for (const p of r.problems) if (fold.problems.length < 20) fold.problems.push(p);
}

/** One game's step-7 plays into the fold, each read with the arm's own tunables (K14); earlier stamps are left out. */
export function foldM4Step7Game(fold: M4Step7Fold, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  for (const slice of playsOf(events)) {
    const play = readS7Play(slice.events, tunables);
    if (play !== undefined) foldM4Step7Play(fold, slice.events, play, tunables);
  }
}

/**
 * R8's row for shape L, its own row per L point (the relocated 5b): the PUSH registrations with no threat behind them, beside
 * the owner's fallback line (ruling Q1: "the second BEATEN report in a row" applies if more than a fifth of such
 * registrations are false alarms). `falseAlarmShare` is the registrations with no threat over all registrations (the reading
 * AM-22 files, CHOSEN); `alarmsOnNoThreatShare` is the same over the alarms the registered men set (printed beside).
 */
export function lPushSummary(l: NonNullable<M4Step7Fold["lPush"]>): Readonly<Record<string, unknown>> {
  const share = (n: number, d: number): number | null => (d === 0 ? null : Number((n / d).toFixed(4)));
  const falseAlarmShare = share(l.noThreat, l.registered);
  return {
    registrations: l.registered,
    registrationsWithNoThreat: l.noThreat,
    falseAlarmShare,
    fallbackLine: FALSE_ALARM_FALLBACK_SHARE,
    fallbackApplies: falseAlarmShare !== null && falseAlarmShare > FALSE_ALARM_FALLBACK_SHARE,
    alarmsOnRegistered: l.alarmsOnRegistered,
    alarmsOnNoThreat: l.alarmsOnNoThreat,
    alarmsOnNoThreatShare: share(l.alarmsOnNoThreat, l.alarmsOnRegistered),
    reading: "reported, never graded: the PUSH men registered at their block's first BLOCKER_BEATEN report; a false alarm is a registration with no RUSH_THREAT of his after it (AM-22, ruling Q1)",
  };
}

export function m4Step7Summary(fold: M4Step7Fold): Readonly<Record<string, unknown>> {
  const pct = (n: number, d: number): number | null => (d === 0 ? null : Number(((100 * n) / d).toFixed(2)));
  return {
    s7Dropbacks: fold.dropbacks,
    alarms: fold.alarms,
    fired: fold.fired,
    folded: fold.folded,
    onMustActTickPct: pct(fold.folded, fold.fired + fold.folded),
    droppedAfterAPickThatLeftThePocket: fold.droppedPick,
    droppedCameRoundBehind: fold.droppedBehind,
    notReached: fold.notReached,
    firedByApproachBand: fold.firedByApproachBand,
    firedByChoice: fold.firedByChoice,
    foldedByApproach: fold.foldedByApproach,
    registeredBy: fold.registeredBy,
    pushByRep: fold.pushByRep,
    ...(fold.lPush === undefined ? {} : { lPush: lPushSummary(fold.lPush) }),
    problemCount: fold.problemCount,
    problems: fold.problems,
    reading: "reported only: the :alarm CHECKs by approach and band; D36's folded alarms (due on must act's tick, no CHECK) counted apart; the alarms dropped after a pick that left the pocket apart; a bull rusher with no threat classed PUSH by his rep",
  };
}
