/**
 * ADR-089 step 7: THE FIRST HALF'S ROWS (step-7 plan §2.10, §3.2 K2 rows, §6.2; AM-18 `newCount` and
 * `reader`; AM-20 `flushed` and `probes`; `bands.ts`'s `FUTURE_ROWS` due by step 7).
 *
 * One fold, read with the arm's own tunables (K14), on a league game or a bench alike; every row is
 * printed and none is graded here (the step-7 harness grades the filed clauses that read them):
 *
 *  - **The new count** (2.10; AM-18 `newCount`, read as Plus contact while the Q1 card is open): a
 *    dropback is pressured when on it (a) he made a pick that reacts to a rusher (STEP_UP,
 *    SLIDE_POCKET, SIDESTEP, ESCAPE or THROWAWAY) at an `:alarm`, must act's own `:movement` or a
 *    `:contact` pick; or (b) a `QB_HIT` of any phase names him; or (c) he was sacked, a failed scramble
 *    the marker scores as a sack included. AM-18 `reader`'s one fold over the stream: each
 *    `pocket_movement` CHECK's label, its response (`s7Stream.ts`'s `pickResponseAt`: the decision
 *    after it, or ESCAPE when its escape roll comes first), every `QB_HIT` and the play's sack
 *    (`readDropback`'s). HOLD is no reaction (at a contact it is FIGHT, which counts through the
 *    `QB_HIT` after it), and a throw, a checkdown or a desperation throw at must act is none either
 *    (none is a pick's response). The clean pick (`:clean`), the deadline pick (`:deadline`) and the
 *    second half's hemmed-in pick (`:hemmed`) are no reaction to a rusher, so a dropback with one counts
 *    only through (b), (c) or a reaction before it (AM-18 `newCount`'s words): no pick after the first
 *    of them counts in (a) (R14 rows-1). On a build with no alarm (D1, F5, F0, H0) the same fold reads
 *    (a) at must act only. The second half's bail (2.12) is tagged and counted apart (`bailsOf`):
 *    a must-act pick on a tick on which his guess puts a registered man within the half second while the
 *    truth does not (no registered man within it, and none arrived), read from the stream's `:feel` CHECKs
 *    and `RUSH_THREAT`s, whatever the pick's response is. A bail whose response reacts to a rusher counts
 *    in (a) as every must-act pick does; one that holds or throws is counted apart as a bail and changes
 *    nothing of the count (AM-18's "a bail counts" read as a must-act pick that reacts, since a HOLD at
 *    must act is no reaction; shown, with the other reading's number printed beside). No first-half stream
 *    carries one. The count is printed "pressured", beside the physical
 *    count, "rusher got close": the rows' pocket (`rows.ts`'s `rowPocketOf`, the worst status up to the
 *    escape; step 6's `physicalPressured`).
 *  - **Flushed before the pocket turned** (AM-20 `flushed`; plan §6.2): per 100 dropbacks, read as
 *    CHOSEN by the Orchestrator (R14 rows-4): AM-20 flushed's "first reaction to a rusher" is his first
 *    reaction at any site (plan 2.10's reactions: the alarm, must act and the contact), and the
 *    dropback is flushed when that first reaction is an `:alarm` pick other than HOLD on a CLEAN status
 *    (the last `POCKET_STATUS` before the pick) and no non-CLEAN status follows it. A HOLD is no
 *    reaction, and the clean, deadline and hemmed-in picks react to no rusher, so an alarm's reaction
 *    after one of them can still be his first, though (a) no longer counts it. Beside it the physical
 *    count with each flushed dropback counted as pressured ("rusher got close, or flushed"). The two
 *    bracket the count had he stayed. It moves no band. On an arm that draws his guess, a must-act pick
 *    tagged BAIL on a CLEAN status that is his first reaction counts as the alarm's pick does (AM-21
 *    `rows`: the flushed row on JF arms).
 *  - **`row:pressured_reaching_hit_or_sack`** (`s7.pressuredReachingHit`): of the pressured
 *    dropbacks, those reaching a hit-or-sack by the registered row's rule (`hit_or_sack_rate`,
 *    `metrics/collect.ts`: a sack, or a `QB_HIT` on a play that ends in a pass attempt, throwaways
 *    included), on each count: "rusher got close", "rusher got close, or flushed" and "pressured";
 *    the real 48.8% beside. `collect.ts` keys the hit on the stamp: from `pocket-1.s4` on it is a
 *    `QB_HIT` of any phase, as here; before s4 the stream has no `QB_HIT`, so this fold reads no hit
 *    there (neither (b) nor the hit half), and the registered row's stand-in for those stamps (a
 *    threat published ARRIVED with the ball in his hand) is not read. Every arm the rows are printed
 *    on carries step 4's stamp or a later one.
 *  - **`row:sidestep_won_share`** (`s7.sidestepWon`, `s7.agilityProbe.sidestep`): won dodges
 *    (QB_DODGES) over all dodges (the `:dodge` CHECKs), by where the SIDESTEP was chosen (an alarm's
 *    pick, must act's, the contact's) beside; the stand-in 65.2% beside.
 *  - **Each new read's own output** (AM-20 `probes`; critique 3 item 9): the FIGHT, THROWAWAY and
 *    SIDESTEP shares of `:contact` picks; the SOUND share of picks (every `pocket_movement` CHECK, by
 *    kind beside: an alarm's, a contact's, must act's, the clean pick, the deadline pick, the hemmed-in pick, any other);
 *    the won dodge's delay (his threat's `etaTick` as published DELAYED naming the dodge, less his
 *    `etaTick` before it) by the rusher's speed third, from a caller's `speedThirdOf` (terciles among
 *    the rushers in the threats read, per seed set, cut before any arm plays, plan §6.2); a rusher in
 *    no third is counted apart, and without thirds every rusher is in the one group "ALL".
 *
 * `row:never_finds_receiver_bench` is the bench's (`noReceiverBench.ts`): `s7BenchRow` puts the bench
 * arms' rows (JB0 and JBH with the flat passer, JBP and JBPH with the poised one) into the row.
 *
 * Every count is MEASURED by the fold on the games it is given; the REAL and stand-in figures are
 * labeled. No die is drawn.
 */
import type { MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { releaseBinOf } from "../metrics/collect.js";
import { releaseSecondsOf } from "./fit5a.js";
import { RELEASE_BINS } from "./selection.js";
import { isCleanPickLabel } from "./cleanPick.js";
import { isMustActPickLabel } from "./m4AlarmMix.js";
import type { BenchAlignment, NoReceiverRow } from "./noReceiverBench.js";
import { rowPocketOf } from "./rows.js";
import { isDeadlinePickLabel } from "./s6Stream.js";
import { feelOf, isHemmedLabel, liveBefore, perRusherPickOf, pickResponseAt, readS7Play, registeredAt, remainingTenthsOf, type S7Play } from "./s7Stream.js";
import { guessWithinOf, type GuessReading } from "./s7Restated.js";
import { playsOf, readDropback, type Dropback } from "./throwClass.js";

/** The picks' responses that react to a rusher (AM-18 `newCount` (a)). */
export const NEW_COUNT_REACTIONS = Object.freeze(["STEP_UP", "SLIDE_POCKET", "SIDESTEP", "ESCAPE", "THROWAWAY"] as const);
export type NewCountReaction = (typeof NEW_COUNT_REACTIONS)[number];
const isReaction = (r: string | undefined): r is NewCountReaction => r !== undefined && (NEW_COUNT_REACTIONS as readonly string[]).includes(r);

/** Where a pick that reacts to a rusher is made: an alarm's, must act's own, a contact's. */
export const NEW_COUNT_SITES = Object.freeze(["ALARM", "MUST_ACT", "CONTACT"] as const);
export type NewCountSite = (typeof NEW_COUNT_SITES)[number];

/** A pick's site for the new count, by its label; `undefined` for every pick that reacts to no rusher (the clean pick, the deadline pick, the hemmed-in pick). */
export function reactionSiteOf(rngLabel: string): NewCountSite | undefined {
  const kind = perRusherPickOf(rngLabel);
  if (kind === "alarm") return "ALARM";
  if (kind === "contact") return "CONTACT";
  return isMustActPickLabel(rngLabel) ? "MUST_ACT" : undefined;
}

/** A pick's kind for the SOUND share: the new count's sites, the clean pick, the deadline pick, the second half's hemmed-in pick, or any other. */
export type PickKind = NewCountSite | "CLEAN" | "DEADLINE" | "HEMMED" | "OTHER";

/** The second half's hemmed-in pick (`movement/t<tick>:hemmed`): no reaction to a rusher, and a cut for the new count's (a) as the clean and deadline picks are. */
export const isHemmedPickLabel = isHemmedLabel;

export function pickKindOf(rngLabel: string): PickKind {
  const site = reactionSiteOf(rngLabel);
  if (site !== undefined) return site;
  if (isCleanPickLabel(rngLabel)) return "CLEAN";
  if (isHemmedPickLabel(rngLabel)) return "HEMMED";
  return isDeadlinePickLabel(rngLabel) ? "DEADLINE" : "OTHER";
}

// --- the bail (2.12; AM-21 `bail`; AM-18 `newCount`) ------------------------------------------------------

/** The dials a reader of his guess reads from the arm's own tunables (K14): must act's half second in whole tenths (c10), and AM-21's reading of the tick. */
export interface GuessDials {
  readonly halfTenths: number;
  readonly reading: GuessReading;
}

/**
 * The arm's guess dials, or `undefined` when its tree does not play his guess from Pocket Feel (every arm
 * before JF1, J0 among them: the guess is the truth and no `:feel` is drawn). c10 is 10 x
 * `arrival.collapsingWithinSeconds`, asserted whole as the engine does (5 under `pocket-1`).
 */
export function guessDialsOf(tunables: Tunables): GuessDials | undefined {
  const feel = tunables.pocket.feel;
  if (feel === undefined || feel.guess !== "POCKET_FEEL") return undefined;
  return { halfTenths: halfTenthsOf(tunables), reading: feel.guessTick ?? "TO_THE_TENTH" };
}

/** Must act's half second in whole tenths (c10): 10 x `arrival.collapsingWithinSeconds`, asserted whole as the engine does (5 under `pocket-1`). */
export function halfTenthsOf(tunables: Tunables): number {
  const seconds = tunables.arrival.collapsingWithinSeconds;
  const halfTenths = Math.round(seconds * 10);
  if (Math.abs(seconds * 10 - halfTenths) > 1e-9) throw new Error(`halfTenthsOf: arrival.collapsingWithinSeconds is ${String(seconds)} s, not a whole number of tenths`);
  return halfTenths;
}

/**
 * The bails on one play, by the event index of the must-act pick (AM-21 `bail`: a must-act pick set off by
 * his guess while the true time left was more than half a second). A must-act `:movement` pick is a bail
 * when, just before it, his guess puts a registered live man within the half second (E from his `:feel`
 * CHECK, the integer test of `guessWithinOf`) and the truth does not: no registered live man within the half
 * second (r10 at most c10) and no live man arrived (r10 at most 0, "his arrival does"). The stream cannot
 * show the pick's other causes (the budget, the read cap, the count part), so a pick one of them set off on
 * such a tick is tagged too: the count is the threat part's, MEASURED as read and no more. Empty on a play
 * with no `:feel` CHECK and on an arm that plays his guess at the truth.
 */
export function bailsOf(play: S7Play, tunables: Tunables): ReadonlySet<number> {
  const dials = guessDialsOf(tunables);
  const out = new Set<number>();
  if (dials === undefined || play.feels.length === 0) return out;
  for (const m of play.movements) {
    if (!isMustActPickLabel(m.rngLabel)) continue;
    let truth = false;
    let guess = false;
    for (const x of liveBefore(play, m.index)) {
      const t10 = remainingTenthsOf(x.etaTick, m.tick);
      if (t10 <= 0) truth = true;
      if (!registeredAt(play, x.rusher, m.index)) continue;
      if (t10 <= dials.halfTenths) truth = true;
      if (guessWithinOf(dials.reading, t10, feelOf(play, x.rusher)?.miss ?? 0, dials.halfTenths)) guess = true;
    }
    if (guess && !truth) out.add(m.index);
  }
  return out;
}

/** One dropback, as the new count and the flushed row read it. */
export interface NewCountPlay {
  /** Every pick that reacts to a rusher before the first clean, deadline or hemmed-in pick, in stream order (AM-18: none after one counts in (a)). */
  readonly reactions: readonly { readonly index: number; readonly tick: number; readonly site: NewCountSite; readonly response: NewCountReaction; readonly bail: boolean }[];
  /** The must-act picks tagged BAIL (`bailsOf`), whatever their response, in stream order (counted apart). */
  readonly bails: readonly { readonly index: number; readonly tick: number; readonly response: string | undefined; readonly status: string | undefined }[];
  /** (b): a `QB_HIT` of any phase on the play. */
  readonly hit: boolean;
  /** (c): the dropback reader's sack, a failed scramble the marker scores as a sack included. */
  readonly sacked: boolean;
  /** The new count: (a), (b) or (c). */
  readonly pressured: boolean;
  /** The physical count: the rows' pocket reads PRESSURED ("rusher got close"). */
  readonly physical: boolean;
  /** Flushed before the pocket turned (AM-20 `flushed`). */
  readonly flushed: boolean;
  /** The registered hit-or-sack: a sack, or a `QB_HIT` on a play that ends in a pass attempt (a throwaway included). */
  readonly hitOrSack: boolean;
  /** Every `pocket_movement` CHECK: its kind and band. */
  readonly picks: readonly { readonly kind: PickKind; readonly band: string | undefined }[];
}

type Ev = { readonly type: string; readonly payload?: unknown };
type Rec = Readonly<Record<string, unknown>>;
const recOf = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {});

/**
 * One dropback's new count, flushed row and picks, from its play's events (`events` is one play's
 * slice, PLAY_START first) and its dropback reading `d`. It reads any stamp's stream.
 */
export function newCountOf(events: readonly MatchEventEnvelope[], d: Dropback, bailIndexes?: ReadonlySet<number>): NewCountPlay {
  const reactions: { index: number; tick: number; site: NewCountSite; response: NewCountReaction; bail: boolean }[] = [];
  const bails: { index: number; tick: number; response: string | undefined; status: string | undefined }[] = [];
  const picks: { kind: PickKind; band: string | undefined }[] = [];
  let tick = 0;
  let hit = false;
  let status: string | undefined;
  /**
   * His first reaction to a rusher at any site, when it is an `:alarm` pick other than HOLD (R14 rows-4):
   * the status it came on, and whether a non-CLEAN status follows it.
   */
  let firstAlarm: { readonly onStatus: string | undefined; turned: boolean } | undefined;
  /** A pick at any site has reacted to a rusher, so no later pick is his first reaction. */
  let reacted = false;
  /** The first clean, deadline or hemmed-in pick has come: no later reaction counts in (a) (AM-18 `newCount`, R14 rows-1). */
  let cut = false;
  events.forEach(({ event }, index) => {
    const e = event as Ev;
    const p = recOf(e.payload);
    switch (e.type) {
      case "TICK":
        tick = Number(p["tick"] ?? tick);
        return;
      case "POCKET_STATUS":
        status = String(p["status"]);
        if (firstAlarm !== undefined && status !== "CLEAN") firstAlarm.turned = true;
        return;
      case "QB_HIT":
        hit = true;
        return;
      case "CHECK": {
        if (p["checkKind"] !== "pocket_movement") return;
        const label = String(recOf(p["roll"])["rngLabel"] ?? "");
        const kind = pickKindOf(label);
        picks.push({ kind, band: p["band"] === undefined ? undefined : String(p["band"]) });
        if (kind === "CLEAN" || kind === "DEADLINE" || isHemmedPickLabel(label)) {
          cut = true;
          return;
        }
        const site = reactionSiteOf(label);
        if (site === undefined) return;
        const response = pickResponseAt(events, index);
        const bail = site === "MUST_ACT" && bailIndexes?.has(index) === true;
        if (bail) bails.push({ index, tick, response, status });
        if ((site === "ALARM" || bail) && firstAlarm === undefined && !reacted && response !== undefined && response !== "HOLD") firstAlarm = { onStatus: status, turned: false };
        if (!isReaction(response)) return;
        reacted = true;
        if (!cut) reactions.push({ index, tick, site, response, bail });
        return;
      }
      default:
        return;
    }
  });
  const physical = rowPocketOf(d) === "PRESSURED";
  const attempt = d.throwTick !== undefined || d.throwawayTick !== undefined;
  return {
    reactions,
    bails,
    hit,
    sacked: d.sacked,
    pressured: reactions.length > 0 || hit || d.sacked,
    physical,
    flushed: firstAlarm !== undefined && firstAlarm.onStatus === "CLEAN" && !firstAlarm.turned,
    hitOrSack: d.sacked || (hit && attempt),
    picks,
  };
}

// --- the new count by release bin (relocated 5b, C7; AM-18 `newCount`, AM-22 O2) ---------------------

/**
 * One release bin of the new count's curve (AM-18 `selectionBuild`: "the pressured-by-release curve on the new
 * count"). `attempts` are the throws (binned by `THROW.releaseSeconds`) and the throwaways (on their tick), the
 * attempts the physical curve counts (`step5.ts`'s `curve`) and AM-10's "throwaways counted as throws on both
 * sides". `pressured` is the union, read for the whole dropback (AM-22 O2): (a) a reaction before the first clean,
 * deadline or hemmed-in pick, (b) a `QB_HIT` of any phase, (c) a sack; and since a sack has no release it is in no
 * bin, so `c` can only count a dropback that was sacked and still has an attempt (a failed scramble scored a sack
 * is read from the marker, and has none either), which is none today and kept so a change shows. The branches are
 * kept apart, each counted on its own, so another answer to the Q1 card can be read off the same plays (AM-22 O7).
 * `bailOnly` are the pressured attempts whose only reaction is a bail (tagged and counted apart, AM-21 `bail`).
 * `physical` is the physical count's pressured attempts in the same bin, for the cross-tab beside.
 */
export interface NewCountBin {
  attempts: number;
  pressured: number;
  a: number;
  b: number;
  c: number;
  bailOnly: number;
  physical: number;
}

/** The new count's curve of a league: one `NewCountBin` per release bin (`RELEASE_BINS`' order). */
export type NewCountCurve = Record<string, NewCountBin>;

export function emptyNewCountCurve(): NewCountCurve {
  return Object.fromEntries(RELEASE_BINS.map((b) => [b, { attempts: 0, pressured: 0, a: 0, b: 0, c: 0, bailOnly: 0, physical: 0 }]));
}

/**
 * One game into the new count's curve, read under the arm's own tunables: each dropback's `newCountOf` (with the
 * bail tags where the play is a step-7 play) is binned on the raw release of its throw, or the tick of its
 * throwaway, like the physical curve; a dropback with neither (a sack, a scramble, a run) is in no bin.
 */
export function foldNewCountCurve(curve: NewCountCurve, events: readonly MatchEventEnvelope[], tunables: Tunables): void {
  for (const slice of playsOf(events)) {
    const d = readDropback(slice);
    if (d === undefined) continue;
    const release = d.throwTick !== undefined ? (releaseSecondsOf(slice.events) ?? d.throwTick) : d.throwawayTick;
    if (release === undefined) continue;
    const bin = curve[releaseBinOf(release)];
    if (bin === undefined) continue;
    const s7 = readS7Play(slice.events, tunables);
    const n = newCountOf(slice.events, d, s7 !== undefined ? bailsOf(s7, tunables) : undefined);
    bin.attempts += 1;
    if (n.pressured) bin.pressured += 1;
    if (n.reactions.length > 0) bin.a += 1;
    if (n.hit) bin.b += 1;
    if (n.sacked) bin.c += 1;
    if (n.pressured && n.reactions.length > 0 && n.reactions.every((r) => r.bail) && !n.hit && !n.sacked) bin.bailOnly += 1;
    if (n.physical) bin.physical += 1;
  }
}

/** The seven bins as the selection reads a pressured curve (`selection.ts`'s `BinCount`): events are the pressured attempts. */
export function newCountBinCounts(curve: NewCountCurve): readonly { readonly events: number; readonly attempts: number }[] {
  return RELEASE_BINS.map((b) => ({ events: curve[b]?.pressured ?? 0, attempts: curve[b]?.attempts ?? 0 }));
}

/** A rusher's speed third, or `undefined` for a rusher in no third (counted apart). */
export type SpeedThirdOf = (rusher: string) => string | undefined;

/** The one group every rusher is in without a caller's thirds. */
export const ALL_RUSHERS = "ALL";

interface CountCell {
  pressured: number;
  hitOrSack: number;
}

interface DelayCell {
  n: number;
  sumSeconds: number;
}

export interface S7RowsFold {
  dropbacks: number;
  /** Dropbacks of a play stamped `pocket-1.s7` (the step-7 own outputs read only those). */
  s7Dropbacks: number;
  /** The new count ("pressured"). */
  newCount: CountCell;
  /** The physical count ("rusher got close"). */
  physical: CountCell;
  /** The physical count with each flushed dropback counted as pressured ("rusher got close, or flushed"). */
  physicalOrFlushed: CountCell;
  /** Dropbacks with (a), (b) and (c), each counted on its own (a dropback can be in more than one). */
  branches: { a: number; b: number; c: number };
  /**
   * The bail, counted apart (AM-18 `newCount`, AM-21 `bail`): must-act picks tagged BAIL (`picks`), those on a
   * CLEAN status (`onClean`), those whose response reacts and so count in (a) (`reacting`), and the
   * dropbacks that are pressured on a bail alone (`pressuredOnlyByBail`: no other reaction, no hit, no sack).
   */
  bails: { picks: number; onClean: number; reacting: number; pressuredOnlyByBail: number };
  /** Dropbacks with a reaction at each site. */
  aBySite: Record<NewCountSite, number>;
  /** Reactions (picks), by `<site>/<response>`. */
  reactions: Record<string, number>;
  /** Dropbacks by the two counts. */
  crossTab: { both: number; newOnly: number; physicalOnly: number; neither: number };
  flushed: number;
  /** Every `pocket_movement` CHECK, and those banded SOUND, by kind. */
  picks: { n: number; sound: number; byKind: Record<string, { n: number; sound: number }> };
  /** SIDESTEP's dodges and those won, by where the SIDESTEP was chosen. */
  dodges: { n: number; won: number; bySite: Record<string, { n: number; won: number }> };
  /** `:contact` picks by their response (FIGHT is HOLD). */
  contactPicks: { n: number; byChoice: Record<string, number> };
  /** The won dodge's delay, in seconds, by the rusher's speed third; `missing` counts a won dodge whose DELAYED or earlier threat is not on the stream. */
  wonDodgeDelay: { byThird: Record<string, DelayCell>; otherRushers: DelayCell; missing: number };
}

export function emptyS7RowsFold(): S7RowsFold {
  return {
    dropbacks: 0,
    s7Dropbacks: 0,
    newCount: { pressured: 0, hitOrSack: 0 },
    physical: { pressured: 0, hitOrSack: 0 },
    physicalOrFlushed: { pressured: 0, hitOrSack: 0 },
    branches: { a: 0, b: 0, c: 0 },
    bails: { picks: 0, onClean: 0, reacting: 0, pressuredOnlyByBail: 0 },
    aBySite: { ALARM: 0, MUST_ACT: 0, CONTACT: 0 },
    reactions: {},
    crossTab: { both: 0, newOnly: 0, physicalOnly: 0, neither: 0 },
    flushed: 0,
    picks: { n: 0, sound: 0, byKind: {} },
    dodges: { n: 0, won: 0, bySite: {} },
    contactPicks: { n: 0, byChoice: {} },
    wonDodgeDelay: { byThird: {}, otherRushers: { n: 0, sumSeconds: 0 }, missing: 0 },
  };
}

/** Where a SIDESTEP was chosen, by the pick before its dodge. */
function dodgeSiteOf(pickLabel: string | undefined): string {
  if (pickLabel === undefined) return "NONE";
  return reactionSiteOf(pickLabel) ?? "OTHER";
}

/** One dropback into the rows; `s7` is its play's step-7 reading, `undefined` on an earlier stamp. */
export function foldS7RowsDropback(fold: S7RowsFold, events: readonly MatchEventEnvelope[], d: Dropback, s7: S7Play | undefined, speedThirdOf?: SpeedThirdOf, tunables?: Tunables): void {
  fold.dropbacks += 1;
  const n = newCountOf(events, d, s7 !== undefined && tunables !== undefined ? bailsOf(s7, tunables) : undefined);
  const count = (cell: CountCell, on: boolean): void => {
    if (!on) return;
    cell.pressured += 1;
    if (n.hitOrSack) cell.hitOrSack += 1;
  };
  count(fold.newCount, n.pressured);
  count(fold.physical, n.physical);
  count(fold.physicalOrFlushed, n.physical || n.flushed);
  if (n.reactions.length > 0) fold.branches.a += 1;
  if (n.hit) fold.branches.b += 1;
  if (n.sacked) fold.branches.c += 1;
  for (const b of n.bails) {
    fold.bails.picks += 1;
    if (b.status === "CLEAN") fold.bails.onClean += 1;
    if (isReaction(b.response)) fold.bails.reacting += 1;
  }
  if (n.bails.length > 0 && n.reactions.every((r) => r.bail) && !n.hit && !n.sacked && n.reactions.length > 0) fold.bails.pressuredOnlyByBail += 1;
  for (const site of NEW_COUNT_SITES) if (n.reactions.some((r) => r.site === site)) fold.aBySite[site] += 1;
  for (const r of n.reactions) fold.reactions[`${r.site}/${r.response}`] = (fold.reactions[`${r.site}/${r.response}`] ?? 0) + 1;
  if (n.pressured && n.physical) fold.crossTab.both += 1;
  else if (n.pressured) fold.crossTab.newOnly += 1;
  else if (n.physical) fold.crossTab.physicalOnly += 1;
  else fold.crossTab.neither += 1;
  if (n.flushed) fold.flushed += 1;
  for (const p of n.picks) {
    const sound = p.band === "SOUND";
    fold.picks.n += 1;
    if (sound) fold.picks.sound += 1;
    const k = (fold.picks.byKind[p.kind] ??= { n: 0, sound: 0 });
    k.n += 1;
    if (sound) k.sound += 1;
  }
  if (s7 === undefined) return;
  fold.s7Dropbacks += 1;
  for (const x of s7.dodges) {
    fold.dodges.n += 1;
    if (x.won) fold.dodges.won += 1;
    const site = (fold.dodges.bySite[dodgeSiteOf(x.pickLabel)] ??= { n: 0, won: 0 });
    site.n += 1;
    if (x.won) site.won += 1;
    if (!x.won) continue;
    if (x.etaBefore === undefined || x.etaAfter === undefined) {
      fold.wonDodgeDelay.missing += 1;
      continue;
    }
    const third = speedThirdOf === undefined ? ALL_RUSHERS : speedThirdOf(x.rusher);
    const cell = third === undefined ? fold.wonDodgeDelay.otherRushers : (fold.wonDodgeDelay.byThird[third] ??= { n: 0, sumSeconds: 0 });
    cell.n += 1;
    cell.sumSeconds += x.etaAfter - x.etaBefore;
  }
  for (const p of s7.picks) {
    if (p.kind !== "contact") continue;
    fold.contactPicks.n += 1;
    const choice = p.choice === "HOLD" ? "FIGHT" : (p.choice ?? "NONE");
    fold.contactPicks.byChoice[choice] = (fold.contactPicks.byChoice[choice] ?? 0) + 1;
  }
}

/** One game, with the arm that played it (K14: its own tunables). */
export function foldS7RowsGame(fold: S7RowsFold, events: readonly MatchEventEnvelope[], tunables: Tunables, speedThirdOf?: SpeedThirdOf): void {
  for (const play of playsOf(events)) {
    const d = readDropback(play);
    if (d === undefined) continue;
    foldS7RowsDropback(fold, play.events, d, readS7Play(play.events, tunables), speedThirdOf, tunables);
  }
}

const pct = (n: number, den: number): number | null => (den === 0 ? null : (100 * n) / den);
const share = (c: CountCell): Record<string, unknown> => ({ pct: pct(c.hitOrSack, c.pressured), hitOrSack: c.hitOrSack, pressured: c.pressured });
const sorted = <T>(r: Readonly<Record<string, T>>): Record<string, T> => Object.fromEntries(Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));

/** The REAL and stand-in figures printed beside. */
export const S7_ROWS_BESIDE = Object.freeze({
  pressuredReachingHit: Object.freeze({ pct: 48.8, label: "REAL: hit-or-sack per charted pressure (ADR-089:207, maps/gaps.md:51); the sim's pressured is printed on three counts beside it" }),
  sidestepWon: Object.freeze({ pct: 65.2, label: "MEASURED by the design's stand-in (ADR-089:860): SIDESTEP's won share" }),
});

/** The rows, keyed by their `FUTURE_ROWS` ids where they have one; every figure labeled. */
export function s7Rows(fold: S7RowsFold): Readonly<Record<string, unknown>> {
  const delay = (c: DelayCell): Record<string, unknown> => ({ meanSeconds: c.n === 0 ? null : c.sumSeconds / c.n, n: c.n });
  return {
    "row:pressured_reaching_hit_or_sack": {
      rusherGotClose: share(fold.physical),
      rusherGotCloseOrFlushed: share(fold.physicalOrFlushed),
      pressured: share(fold.newCount),
      real: S7_ROWS_BESIDE.pressuredReachingHit,
      reading: "MEASURED: of the pressured dropbacks, those reaching a hit-or-sack by hit_or_sack_rate's rule (a sack, or a QB_HIT on a play that ends in a pass attempt, throwaways included), on the physical count (rusher got close), with each flushed dropback counted as pressured (rusher got close, or flushed) and on the new count (pressured)",
    },
    "row:sidestep_won_share": {
      pct: pct(fold.dodges.won, fold.dodges.n),
      won: fold.dodges.won,
      dodges: fold.dodges.n,
      bySite: Object.fromEntries(Object.entries(sorted(fold.dodges.bySite)).map(([site, c]) => [site, { pct: pct(c.won, c.n), won: c.won, dodges: c.n }])),
      standIn: S7_ROWS_BESIDE.sidestepWon,
      reading: "MEASURED: won dodges (QB_DODGES) over all dodges (the :dodge CHECKs), by where the SIDESTEP was chosen (an alarm's pick, must act's, the contact's)",
    },
    newCount: {
      pressured: { per100: pct(fold.newCount.pressured, fold.dropbacks), n: fold.newCount.pressured },
      rusherGotClose: { per100: pct(fold.physical.pressured, fold.dropbacks), n: fold.physical.pressured },
      branches: { ...fold.branches, aBySite: { ...fold.aBySite }, reactions: sorted(fold.reactions) },
      bail: {
        ...fold.bails,
        per100: pct(fold.bails.picks, fold.dropbacks),
        reading: "MEASURED: must-act picks tagged BAIL (a must-act pick set off by his guess while the true time left was more than half a second, read from the :feel CHECKs and the threats), counted apart; a bail counts in (a) when its response reacts to a rusher, as every must-act pick does (a HOLD at must act is no reaction); pressuredOnlyByBail counts the dropbacks pressured by bails alone",
      },
      crossTab: { ...fold.crossTab },
      dropbacks: fold.dropbacks,
      reading: "MEASURED: the new count (AM-18 newCount, read as Plus contact): (a) a pick that reacts to a rusher at an :alarm, must act's :movement or a :contact pick, before any clean, deadline or hemmed-in pick, (b) a QB_HIT, (c) a sack; each branch counted on its own beside the union, printed beside the physical count; on a build with no alarm (a) reads must act only",
    },
    flushed: {
      per100: pct(fold.flushed, fold.dropbacks),
      n: fold.flushed,
      rusherGotCloseOrFlushed: { per100: pct(fold.physicalOrFlushed.pressured, fold.dropbacks), n: fold.physicalOrFlushed.pressured },
      dropbacks: fold.dropbacks,
      reading: "MEASURED: flushed before the pocket turned (AM-20 flushed, read as CHOSEN): his first reaction to a rusher at any site (the alarm, must act and the contact) is an :alarm pick other than HOLD on a CLEAN status, and no non-CLEAN status follows it; reported on every arm, it moves no band",
    },
    ownOutputs: {
      contactPicks: {
        fightPct: pct(fold.contactPicks.byChoice["FIGHT"] ?? 0, fold.contactPicks.n),
        throwawayPct: pct(fold.contactPicks.byChoice["THROWAWAY"] ?? 0, fold.contactPicks.n),
        sidestepPct: pct(fold.contactPicks.byChoice["SIDESTEP"] ?? 0, fold.contactPicks.n),
        byChoice: sorted(fold.contactPicks.byChoice),
        picks: fold.contactPicks.n,
      },
      soundShare: {
        pct: pct(fold.picks.sound, fold.picks.n),
        sound: fold.picks.sound,
        picks: fold.picks.n,
        byKind: Object.fromEntries(Object.entries(sorted(fold.picks.byKind)).map(([k, c]) => [k, { pct: pct(c.sound, c.n), sound: c.sound, picks: c.n }])),
      },
      wonDodgeDelayBySpeedThird: {
        byThird: Object.fromEntries(Object.entries(sorted(fold.wonDodgeDelay.byThird)).map(([t, c]) => [t, delay(c)])),
        otherRushers: delay(fold.wonDodgeDelay.otherRushers),
        missing: fold.wonDodgeDelay.missing,
      },
      reading: "MEASURED: each new read's own output (AM-20 probes): the FIGHT, THROWAWAY and SIDESTEP shares of :contact picks; the SOUND share of pocket_movement picks, by kind; the won dodge's delay by the rusher's speed third (a rusher in no third apart)",
    },
    s7Dropbacks: fold.s7Dropbacks,
    dropbacks: fold.dropbacks,
  };
}

/**
 * `row:never_finds_receiver_bench` from the bench arms' rows (`noReceiverRows`, one list an arm, each
 * holding its interior and edge rows): the interior and edge sack rates and the interior rate over
 * the edge's (`s7.bench.gap`; `null` when the edge rate is 0). `s7.bench.gap` reads JB0 with JBH
 * beside, `s7.bench.interior` JBP, `s7.bench.edgeFree` JBP against JBPH.
 */
export function s7BenchRow(byArm: Readonly<Record<string, readonly NoReceiverRow[]>>): Readonly<Record<string, unknown>> {
  const at = (rows: readonly NoReceiverRow[], a: BenchAlignment): NoReceiverRow | undefined => rows.find((r) => r.alignment === a);
  const cell = (r: NoReceiverRow | undefined): Record<string, unknown> | null => (r === undefined ? null : { sacksPct: r.sacksPct, plays: r.plays, notExact: r.notExact, leftAtSnapMean: r.leftAtSnapMean });
  return {
    "row:never_finds_receiver_bench": {
      byArm: Object.fromEntries(
        Object.entries(sorted(byArm)).map(([arm, rows]) => {
          const interior = at(rows, "INTERIOR");
          const edge = at(rows, "EDGE");
          return [arm, { passer: rows[0]?.passer ?? null, interior: cell(interior), edge: cell(edge), gap: interior === undefined || edge === undefined || edge.sacksPct === 0 ? null : interior.sacksPct / edge.sacksPct }];
        }),
      ),
      reading: "MEASURED on the bench's replays (TECH:113): interior and edge sack rates by arm, each with the free rusher's mean time left at the snap (AM-20 bench), and the interior rate over the edge's (null when the edge's is 0); s7.bench.gap reads JB0 with JBH beside, s7.bench.interior JBP, s7.bench.edgeFree JBP against JBPH",
    },
  };
}
