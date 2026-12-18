/**
 * M5, THE MIRROR GUARD (ADR-089 step 0; plan §6.2; ADR-089 §6.0 M5, §4.7; deviation O10; C1-S13).
 *
 * **Mirrored runs, not a fold:** every corpus is played again with `mirror: true` (C1's seam,
 * `mirror.ts`: LEFT and RIGHT swapped on every card, players keeping their ids), on both seed sets
 * and both leagues, and compared with the unmirrored runs. Step 0 records:
 *
 *  - **the escape CAUGHT rate:** `scramble` CHECKs whose band sacks him (CAUGHT_FROM_BEHIND), per
 *    escape roll. The escape has no direction on a stream before step 6 (P11's
 *    `QB_DECISION.direction` is a step-6 petition, ADR:1225, and only a `pocket-1.s6` stream carries
 *    it), so the check is mirrored against unmirrored; the escape rate per dropback is printed
 *    beside it;
 *  - **the no-side share:** rush entries on `PLAY_START.defense.rush` that carry no `RunSide`, per
 *    entry, and cards with at least one such entry and with none stated at all, per dropback;
 *  - **how often the looper rule (D16) moves a side:** of the stunts run (a `stunt_communication`
 *    CHECK naming the looper), those where both men state a side and the looper's differs from
 *    his partner's, so D16 counts him on the other side.
 *
 * **Within noise (O10):** a row's tolerance is 2 x its game-clustered bootstrap standard error
 * (1,000 resamples of the games with replacement, the ratio of sums each time), on the unmirrored
 * run, the larger of the two seed sets; a row is within noise on a set when |mirrored -
 * unmirrored| is at most that. The resampling draws on `createRng("adr-089:m5", <row/league/set>)`.
 * The difference's own SE, sqrt(SE_u^2 + SE_m^2), is printed beside as information. O10 is the rule step 0
 * filed and every step through step 5a grades under. At step 6 it no longer grades `s6.mirror`: AM-14
 * (ADR-089 Appendix K, K.10) supersedes that clause's reading with `m5Paired` below, because O10 judges
 * the difference of two separately drawn runs with 2 x one run's SE. A mirrored game does not
 * repeat its twin, at step 0 either (0 of 496 alike on step 0's flat seed set 1 and 0 of the first
 * 100 flat games of seed set 1 at step 6; the seam turns the calls, not the rosters); that tolerance
 * fails the clause with nothing wrong about 4 times in 10 at step 0's row correlations and 7 in 10
 * at step 6's (AM-14's reason). `m5Compare` is unchanged and still printed beside, marked
 * superseded at step 6.
 *
 * **Step 3's exact free-run mirror row** (ADR-089 step 3, plan §2.7, §2.8; critique 3 N6). Written
 * only for a game with a play whose `PLAY_START.rules` names `pocket-1.s3`, so step 0's M5 and P-7
 * stay byte-identical: such a game's `M5Game` carries `freeRun`, each such play's snap picture
 * (every defender's spot relative to the ball, the call and the rush) and the men on the free-run
 * clock under the arm's own reading (`freeRunKey.ts`) with the `etaTick` each first published. The
 * free-run clock reads a man's width only through its size, so a play whose mirrored game drew the
 * mirrored picture (every x -> -x about the ball, the same depths, the same call and rush) must
 * publish the same `etaTick` for every man on the clock in both, to the tenth: not within noise,
 * exactly. `m5FreeRunMirror` pairs the games by place and the plays by id, compares every man on
 * the clock in both whose picture mirrors, and counts each tenth that differs; `m5Compare` adds it
 * as `freeRunMirror` only when some game carries it.
 *
 * **Step 6's rows** (ADR-089 step 6, plan §3.2, §6.1 `s6.mirror`; H0M against H0). Written only for a
 * game with a play stamped `pocket-1.s6` or later (`readS6Play`, with the arm's own tunables), so
 * every earlier M5 stays byte-identical: such a game's `M5Game` carries `s6`, the escape rolls'
 * catches split by the CHECK band (sacked at the roll, shed) and the escape rolls' directions
 * (`QB_DECISION.direction`, P11, on the escape's SCRAMBLE and a contained roll's HOLD) by side.
 * `m5Compare` then adds three rows, each a ratio of per-game sums under O10's noise rule: the catches
 * sacked at the roll and the catches shed, per escape roll, and the direction row, the share of the
 * decisions that name a side that named LEFT on the unmirrored run and RIGHT on the mirrored one (the
 * mirror swaps every card, so a mirror-true engine names the other side as often). At step 6
 * `m5Compare`'s verdict on these three rows is printed, not graded: `s6.mirror` is graded by
 * `m5Paired` (AM-14, M5-P).
 *
 * **Step 7's rows** (ADR-089 step 7, plan §3.2 K2 M5; AM-17 `s7.mirror`, J0M against J0). Written
 * only for a game with a play stamped `pocket-1.s7` or later (`readS7Play`, with the arm's own
 * tunables), so every earlier M5 stays byte-identical: such a game's `M5Game` carries `s7`, the slides
 * (`QB_DECISION` SLIDE_POCKET, P14) by the side they name (P11), the slides that brought a man sooner
 * (slide-sooner: a man he had not registered at the slide, whose card side is the side he slid to,
 * re-published TRAVELLING with an earlier etaTick after the slide's decision and before the tick's next
 * pick or decision, so never a man a later pick on the tick moved; R14 stream-4), the clean slides (the
 * clean pick's MOVE), and, counted apart, the slides D15's tie may have left to the pick's parity
 * (critique 3 item 11; `parityTieOf`). AM-17's
 * two rows, `slide_direction_share` and `slide_sooner_rate` (`M5_S7_ROWS`), are graded by
 * `m5PairedS7` (M5-P with the cut 2.491 on four cells); `m5Compare` prints them beside under O10,
 * superseded by AM-17 and never a fault.
 */
import { createRng, type MatchEventEnvelope } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { centerOfPlayStart, clockKeyOf, onClockUnder, touchOfCheck, type Touch } from "./freeRunKey.js";
import { readsStep3Facts, rulesOnPlayStart } from "./rules.js";
import { isCleanPickLabel } from "./cleanPick.js";
import { readS6Play } from "./s6Stream.js";
import { readS7Play, registeredAt, type S7Play } from "./s7Stream.js";
import { dropbacksOf, playsOf, readDropback, type Dropback } from "./throwClass.js";

export const M5_RNG_LABEL = "adr-089:m5";
export const BOOTSTRAP_RESAMPLES = 1000;

// --- the noise rule (O10), shared with M9 --------------------------------------------------------

/** One game's numerator and denominator of a ratio row. */
export interface RatioGame {
  readonly num: number;
  readonly den: number;
}

export function ratioOf(games: readonly RatioGame[]): number {
  let n = 0;
  let d = 0;
  for (const g of games) {
    n += g.num;
    d += g.den;
  }
  return d === 0 ? 0 : n / d;
}

/**
 * The game-clustered bootstrap SE of a ratio of sums: `resamples` draws of the games with
 * replacement on `createRng(seed, label)`, the sample SD (n - 1) of the resampled ratios.
 */
export function clusteredBootstrapSE(games: readonly RatioGame[], seed: string, label: string, resamples = BOOTSTRAP_RESAMPLES): number {
  if (games.length === 0 || resamples < 2) return 0;
  const rng = createRng(seed, label);
  const values: number[] = [];
  for (let b = 0; b < resamples; b += 1) {
    let n = 0;
    let d = 0;
    for (let i = 0; i < games.length; i += 1) {
      const g = games[Math.floor(rng.next() * games.length)] as RatioGame;
      n += g.num;
      d += g.den;
    }
    values.push(d === 0 ? 0 : n / d);
  }
  const mean = values.reduce((a, v) => a + v, 0) / values.length;
  const ss = values.reduce((a, v) => a + (v - mean) * (v - mean), 0);
  return Math.sqrt(ss / (values.length - 1));
}

/** O10's tolerance: 2 x the larger SE. */
export function noiseTolerance(ses: readonly number[]): number {
  return 2 * Math.max(0, ...ses);
}

export function withinNoise(a: number, b: number, tolerance: number): boolean {
  return Math.abs(a - b) <= tolerance;
}

// --- one card's side facts ------------------------------------------------------------------------

export interface SideCard {
  readonly rush: readonly { readonly rusher: string; readonly side?: string }[];
  readonly stunts?: readonly { readonly penetrator: string; readonly looper: string }[];
}

export interface CardSideFacts {
  readonly entries: number;
  readonly entriesNoSide: number;
  /** Some entry states no side. */
  readonly anyNoSide: boolean;
  /** No entry states a side. */
  readonly allNoSide: boolean;
  readonly stunts: number;
  /** Stunts whose two men both state a side. */
  readonly stuntsBothSides: number;
  /** Of those, the looper's side differs from his partner's: D16 moves him. */
  readonly stuntsMoved: number;
}

/** A card's side facts; `ran` filters the stunts to those actually run (a CHECK names the looper). */
export function cardSideFacts(card: SideCard, ran: (looper: string) => boolean = () => true): CardSideFacts {
  const sideOf = new Map(card.rush.map((r) => [String(r.rusher), r.side]));
  const entriesNoSide = card.rush.filter((r) => r.side === undefined).length;
  let stunts = 0;
  let both = 0;
  let moved = 0;
  for (const s of card.stunts ?? []) {
    if (!ran(String(s.looper))) continue;
    stunts += 1;
    const ls = sideOf.get(String(s.looper));
    const ps = sideOf.get(String(s.penetrator));
    if (ls === undefined || ps === undefined) continue;
    both += 1;
    if (ls !== ps) moved += 1;
  }
  return {
    entries: card.rush.length,
    entriesNoSide,
    anyNoSide: entriesNoSide > 0,
    allNoSide: card.rush.length > 0 && entriesNoSide === card.rush.length,
    stunts,
    stuntsBothSides: both,
    stuntsMoved: moved,
  };
}

// --- one game's counts ----------------------------------------------------------------------------

/** One s3 play's picture as the free-run mirror reads it, and its men on the free-run clock. */
export interface FreeRunMirrorPlay {
  readonly playId: string;
  /** `PLAY_START.offense.call` and the rush (rusher, move, alignment), which the mirror keeps. */
  readonly call: string;
  readonly rush: string;
  /** Every defender's spot as [player, x - ballX, y], in the picture's order. */
  readonly defense: readonly (readonly [string, number, number])[];
  /** The men on the free-run clock under the arm's reading: his first published `etaTick` and origin. */
  readonly men: readonly { readonly rusher: string; readonly origin: string; readonly eta: number }[];
}

export interface M5Game {
  dropbacks: number;
  escapes: number;
  caught: number;
  bands: Record<string, number>;
  entries: number;
  entriesNoSide: number;
  cardsAnyNoSide: number;
  cardsAllNoSide: number;
  stunts: number;
  stuntsBothSides: number;
  stuntsMoved: number;
  /** Step 3 only: present on a game with a `pocket-1.s3` play, absent on every other (step 0's M5 is unchanged). */
  freeRun?: FreeRunMirrorPlay[];
  /** Step 6 only: present on a game with a play stamped `pocket-1.s6` or later, absent on every other. */
  s6?: M5GameS6;
  /** Step 7 only: present on a game with a play stamped `pocket-1.s7` or later, absent on every other. */
  s7?: M5GameS7;
}

/**
 * A game's step-7 facts for M5 (AM-17's cells): the slides, the slides by the side they name, the
 * slides that brought a man sooner, the clean slides, and the slides D15's tie may have left to the
 * pick's parity, by the side they name (counted apart, never in a row).
 */
export interface M5GameS7 {
  slides: number;
  directions: Record<string, number>;
  sooner: number;
  cleanSlides: number;
  parityTies: Record<string, number>;
}

/** A game's step-6 facts for M5: the catches by the CHECK band, and the escapes' directions by side. */
export interface M5GameS6 {
  catchesSacked: number;
  catchesShed: number;
  directions: Record<string, number>;
}

export function emptyM5Game(): M5Game {
  return { dropbacks: 0, escapes: 0, caught: 0, bands: {}, entries: 0, entriesNoSide: 0, cardsAnyNoSide: 0, cardsAllNoSide: 0, stunts: 0, stuntsBothSides: 0, stuntsMoved: 0 };
}

export function m5GameOf(events: readonly MatchEventEnvelope[], tunables: Tunables): M5Game {
  const g = emptyM5Game();
  const caughtBands: ReadonlySet<string> = new Set<string>(tunables.scramble.bands.filter((b) => b.sacked).map((b) => b.label));
  for (const d of dropbacksOf(events)) {
    g.dropbacks += 1;
    for (const c of d.checks) {
      if (c.checkKind !== "scramble") continue;
      g.escapes += 1;
      const band = c.band ?? "NONE";
      g.bands[band] = (g.bands[band] ?? 0) + 1;
      if (caughtBands.has(band)) g.caught += 1;
    }
    const loopersRun = new Set(d.checks.filter((c) => c.checkKind === "stunt_communication").flatMap((c) => c.actors));
    const f = cardSideFacts({ rush: d.start.rush, stunts: d.start.stunts }, (looper) => loopersRun.has(looper));
    g.entries += f.entries;
    g.entriesNoSide += f.entriesNoSide;
    if (f.anyNoSide) g.cardsAnyNoSide += 1;
    if (f.allNoSide) g.cardsAllNoSide += 1;
    g.stunts += f.stunts;
    g.stuntsBothSides += f.stuntsBothSides;
    g.stuntsMoved += f.stuntsMoved;
  }
  const freeRun = freeRunMirrorPlaysOf(events, tunables);
  if (freeRun.length > 0) g.freeRun = freeRun;
  for (const play of playsOf(events)) {
    const s6 = readS6Play(play.events, tunables);
    if (s6 === undefined) continue;
    const f = (g.s6 ??= { catchesSacked: 0, catchesShed: 0, directions: {} });
    for (const e of s6.escapes) {
      if (e.outcome === "CAUGHT_SACKED") f.catchesSacked += 1;
      else if (e.outcome === "CAUGHT_SHED") f.catchesShed += 1;
    }
    // Every decision that names a side: the escape's SCRAMBLE and a contained roll's HOLD (2.6).
    for (const x of s6.directions) f.directions[x.direction] = (f.directions[x.direction] ?? 0) + 1;
  }
  for (const play of playsOf(events)) {
    const s7 = readS7Play(play.events, tunables);
    const d = s7 === undefined ? undefined : readDropback(play);
    if (s7 === undefined || d === undefined) continue;
    const f = (g.s7 ??= { slides: 0, directions: {}, sooner: 0, cleanSlides: 0, parityTies: {} });
    for (const x of s7Slides(s7, d)) {
      f.slides += 1;
      if (x.direction !== undefined) f.directions[x.direction] = (f.directions[x.direction] ?? 0) + 1;
      if (x.sooner.length > 0) f.sooner += 1;
      if (x.clean) f.cleanSlides += 1;
      if (x.parityTie && x.direction !== undefined) f.parityTies[x.direction] = (f.parityTies[x.direction] ?? 0) + 1;
    }
  }
  return g;
}

/** One slide as M5 reads it (2.5; P14, P11). */
export interface S7Slide {
  readonly index: number;
  readonly tick: number;
  /** The side the `QB_DECISION` SLIDE_POCKET names, if any. */
  readonly direction: string | undefined;
  /** The pick that chose it: the clean pick's MOVE (`:clean`). */
  readonly clean: boolean;
  /**
   * The men it brought sooner (R14 stream-4): each re-published TRAVELLING with an earlier etaTick than
   * his last, after the slide's decision and before the tick's next `pocket_movement` pick or
   * `QB_DECISION`, whose card side (`PLAY_START.defense.rush`) is the side it names and whom he had not
   * registered at the slide (the engine's slide-sooner reads only those men).
   */
  readonly sooner: readonly string[];
  /** D15's tie may have gone to the pick's parity (`parityTieOf`). */
  readonly parityTie: boolean;
}

/**
 * Whether a slide's side may have been the pick's parity (critique 3 item 11), restated from the
 * stream as far as it shows D15's facts (`engine/src/sim/outs.ts`'s `breakSide`): a clean slide (off
 * no man, so no SET_OFF; and the engine offers the clean slide only with no threat he had registered on
 * the pick's list, so no NEAREST: the slide's own condition rules it out, R14 stream-7) and as many card
 * rushers on the LEFT as on the RIGHT (so no FEWER). No man the stream shows registered at the slide is
 * read: the pick's list is the one built at the top of the tick, so a man created and registered on the
 * slide's tick before the pick is not on it. On J0 and JF the `tieBreak` leaf puts the card's slide
 * side and the first read's side before parity, which the stream does not carry, so there this counts
 * the ties those two rules met as well: an upper bound of the parity ties, printed apart and never in
 * a row.
 */
export function parityTieOf(d: Dropback, slide: { readonly clean: boolean }): boolean {
  if (!slide.clean) return false;
  let left = 0;
  let right = 0;
  for (const r of d.start.rush) {
    if (r.side === "LEFT") left += 1;
    else if (r.side === "RIGHT") right += 1;
  }
  return left === right;
}

/** A play's slides, in stream order. */
export function s7Slides(play: S7Play, d: Dropback): readonly S7Slide[] {
  const out: S7Slide[] = [];
  const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
  const cardSide = new Map(d.start.rush.filter((r) => r.side !== undefined).map((r) => [r.rusher, r.side]));
  for (const x of play.decisions) {
    if (x.choice !== "SLIDE_POCKET") continue;
    const pick = [...play.movements].reverse().find((m) => m.index < x.index && same(m.tick, x.tick));
    const clean = pick !== undefined && isCleanPickLabel(pick.rngLabel);
    // The slide's own records end at the tick's next pick or decision (a later alarm's STEP_UP re-publishes
    // men of its own), else at the next tick.
    const nextTick = play.ticks.findIndex((t, i) => i > x.index && !same(t, x.tick));
    const nextPick = play.movements.find((m) => m.index > x.index)?.index;
    const nextDecision = play.decisions.find((y) => y.index > x.index)?.index;
    const end = Math.min(nextTick < 0 ? Number.POSITIVE_INFINITY : nextTick, nextPick ?? Number.POSITIVE_INFINITY, nextDecision ?? Number.POSITIVE_INFINITY);
    const sooner: string[] = [];
    for (const t of play.threats) {
      if (t.index <= x.index || t.index >= end || t.state !== "TRAVELLING") continue;
      if (x.direction === undefined || cardSide.get(t.rusher) !== x.direction || registeredAt(play, t.rusher, x.index)) continue;
      const before = [...play.threats].reverse().find((b) => b.index < t.index && b.rusher === t.rusher);
      if (before !== undefined && t.etaTick < before.etaTick - 1e-9 && !sooner.includes(t.rusher)) sooner.push(t.rusher);
    }
    out.push({ index: x.index, tick: x.tick, direction: x.direction, clean, sooner, parityTie: parityTieOf(d, { clean }) });
  }
  return out;
}

/** The s3 plays of a game with a snap picture, as the free-run mirror reads them (empty with none). */
export function freeRunMirrorPlaysOf(events: readonly MatchEventEnvelope[], tunables: Tunables): FreeRunMirrorPlay[] {
  const key = clockKeyOf(tunables);
  const out: FreeRunMirrorPlay[] = [];
  for (const slice of playsOf(events)) {
    const first = slice.events[0]?.event;
    if (first?.type !== "PLAY_START") continue;
    const payload = first.payload as {
      readonly kind?: unknown;
      readonly offense?: { readonly call?: unknown };
      readonly defense?: { readonly rush?: readonly { readonly rusher?: unknown; readonly move?: unknown; readonly alignment?: unknown }[] };
      readonly snap?: { readonly ballX: number; readonly defense: readonly { readonly player: unknown; readonly x: number; readonly y: number }[] };
    };
    if (payload.kind !== "PASS_PLAY_V1" || !readsStep3Facts(rulesOnPlayStart(first.payload)?.name) || payload.snap === undefined) continue;
    const snap = payload.snap;
    const center = centerOfPlayStart(first.payload);
    const touches = new Map<string, Touch>();
    const men: { rusher: string; origin: string; eta: number }[] = [];
    const seen = new Set<string>();
    for (const { event } of slice.events) {
      if (event.type === "CHECK" && event.payload.roll !== undefined) {
        const touch = touchOfCheck(event.payload, center);
        if (touch !== undefined) touches.set(event.payload.roll.rngLabel, touch);
      } else if (event.type === "RUSH_THREAT") {
        const t = event.payload;
        const rusher = String(t.rusher);
        if (seen.has(rusher)) continue;
        seen.add(rusher);
        if (onClockUnder(key, t.origin, touches.get(t.rollRef))) men.push({ rusher, origin: t.origin, eta: t.etaTick });
      }
    }
    out.push({
      playId: slice.playId,
      call: String(payload.offense?.call ?? ""),
      rush: (payload.defense?.rush ?? []).map((r) => `${String(r.rusher)}:${String(r.move)}:${String(r.alignment)}`).join(","),
      defense: snap.defense.map((d) => [String(d.player), d.x - snap.ballX, d.y] as const),
      men,
    });
  }
  return out;
}

const SPOT_TOLERANCE = 1e-9;

/** Whether `m`'s picture is `u`'s mirrored: the same call, rush and men, every x - ballX turned round, the same depths. */
export function picturesMirror(u: FreeRunMirrorPlay, m: FreeRunMirrorPlay): boolean {
  if (u.call !== m.call || u.rush !== m.rush || u.defense.length !== m.defense.length) return false;
  const byPlayer = new Map(m.defense.map(([p, dx, y]) => [p, { dx, y }]));
  return u.defense.every(([p, dx, y]) => {
    const o = byPlayer.get(p);
    return o !== undefined && Math.abs(o.dx + dx) < SPOT_TOLERANCE && Math.abs(o.y - y) < SPOT_TOLERANCE;
  });
}

export interface FreeRunMirrorRow {
  /** s3 plays read in each run, and the plays whose pictures mirror. */
  readonly playsUnmirrored: number;
  readonly playsMirrored: number;
  readonly playsPaired: number;
  /** Men on the clock in both games of a paired play, compared; those whose tenths differ. */
  readonly menCompared: number;
  readonly menDiffering: number;
  /** Men on the clock in one of the pair only (the line's dice put them on it in one game), not compared. */
  readonly menInOneOnly: number;
  /** Every compared man's tenth equal, and at least one compared. */
  readonly exact: boolean;
  readonly sample: readonly string[];
}

/** The exact free-run mirror row: games paired by place, plays by id, men by id (plan §2.8). */
export function m5FreeRunMirror(unmirrored: readonly M5Game[], mirrored: readonly M5Game[]): FreeRunMirrorRow {
  let playsU = 0;
  let playsM = 0;
  let paired = 0;
  let compared = 0;
  let differing = 0;
  let oneOnly = 0;
  const sample: string[] = [];
  const n = Math.max(unmirrored.length, mirrored.length);
  for (let i = 0; i < n; i += 1) {
    const u = unmirrored[i]?.freeRun ?? [];
    const m = mirrored[i]?.freeRun ?? [];
    playsU += u.length;
    playsM += m.length;
    const mById = new Map(m.map((p) => [p.playId, p]));
    for (const up of u) {
      const mp = mById.get(up.playId);
      if (mp === undefined || !picturesMirror(up, mp)) continue;
      paired += 1;
      const mMen = new Map(mp.men.map((x) => [`${x.rusher}/${x.origin}`, x]));
      for (const x of up.men) {
        const y = mMen.get(`${x.rusher}/${x.origin}`);
        if (y === undefined) {
          oneOnly += 1;
          continue;
        }
        mMen.delete(`${x.rusher}/${x.origin}`);
        compared += 1;
        if (x.eta !== y.eta) {
          differing += 1;
          if (sample.length < 20) sample.push(`game ${String(i)} ${up.playId} ${x.rusher} (${x.origin}): ${String(x.eta)} unmirrored, ${String(y.eta)} mirrored`);
        }
      }
      oneOnly += mMen.size;
    }
  }
  return { playsUnmirrored: playsU, playsMirrored: playsM, playsPaired: paired, menCompared: compared, menDiffering: differing, menInOneOnly: oneOnly, exact: compared > 0 && differing === 0, sample };
}

/** The rows M5 compares, each a ratio of per-game sums. */
export const M5_ROWS = {
  escape_caught_rate: (g: M5Game): RatioGame => ({ num: g.caught, den: g.escapes }),
  escape_rate: (g: M5Game): RatioGame => ({ num: g.escapes, den: g.dropbacks }),
  no_side_entry_share: (g: M5Game): RatioGame => ({ num: g.entriesNoSide, den: g.entries }),
  no_side_card_share: (g: M5Game): RatioGame => ({ num: g.cardsAnyNoSide, den: g.dropbacks }),
  all_no_side_card_share: (g: M5Game): RatioGame => ({ num: g.cardsAllNoSide, den: g.dropbacks }),
  looper_moved_share: (g: M5Game): RatioGame => ({ num: g.stuntsMoved, den: g.stuntsBothSides }),
} as const;
export type M5Row = keyof typeof M5_ROWS;

/**
 * Step 6's rows (plan §6.1 `s6.mirror`), compared only when some game carries `s6`. The direction row
 * reads LEFT on the unmirrored run and RIGHT on the mirrored one, so a mirror-true engine gives equal
 * shares.
 */
export const M5_S6_ROWS = {
  escape_caught_sacked_rate: (g: M5Game): RatioGame => ({ num: g.s6?.catchesSacked ?? 0, den: g.escapes }),
  escape_caught_shed_rate: (g: M5Game): RatioGame => ({ num: g.s6?.catchesShed ?? 0, den: g.escapes }),
  escape_direction_share: (g: M5Game, mirrored: boolean): RatioGame => {
    const d = g.s6?.directions ?? {};
    return { num: d[mirrored ? "RIGHT" : "LEFT"] ?? 0, den: (d["LEFT"] ?? 0) + (d["RIGHT"] ?? 0) };
  },
} as const;
export type M5S6Row = keyof typeof M5_S6_ROWS;

/**
 * Step 7's rows (AM-17 `s7.mirror`'s cells), compared only when some game carries `s7`. The direction
 * row reads LEFT on the unmirrored run and RIGHT on the mirrored one, as step 6's escape row does;
 * the sooner row is the slides that brought a man sooner over all the run's slides.
 */
export const M5_S7_ROWS = {
  slide_direction_share: (g: M5Game, mirrored: boolean): RatioGame => {
    const d = g.s7?.directions ?? {};
    return { num: d[mirrored ? "RIGHT" : "LEFT"] ?? 0, den: (d["LEFT"] ?? 0) + (d["RIGHT"] ?? 0) };
  },
  slide_sooner_rate: (g: M5Game): RatioGame => ({ num: g.s7?.sooner ?? 0, den: g.s7?.slides ?? 0 }),
} as const;
export type M5S7Row = keyof typeof M5_S7_ROWS;

export interface M5Run {
  readonly league: string;
  readonly set: number;
  readonly mirrored: boolean;
  readonly games: readonly M5Game[];
}

function totals(games: readonly M5Game[]): Record<string, unknown> {
  const sum = (k: keyof Omit<M5Game, "bands" | "freeRun" | "s6" | "s7">): number => games.reduce((a, g) => a + g[k], 0);
  const bands: Record<string, number> = {};
  for (const g of games) for (const [k, v] of Object.entries(g.bands)) bands[k] = (bands[k] ?? 0) + v;
  return {
    games: games.length,
    dropbacks: sum("dropbacks"),
    escapes: sum("escapes"),
    caught: sum("caught"),
    bands,
    entries: sum("entries"),
    entriesNoSide: sum("entriesNoSide"),
    cardsAnyNoSide: sum("cardsAnyNoSide"),
    cardsAllNoSide: sum("cardsAllNoSide"),
    stunts: sum("stunts"),
    stuntsBothSides: sum("stuntsBothSides"),
    stuntsMoved: sum("stuntsMoved"),
  };
}

/** One league's M5 table: per row and set, unmirrored against mirrored, with O10's verdict. */
export function m5Compare(league: string, runs: readonly M5Run[]): Readonly<Record<string, unknown>> {
  const mine = runs.filter((r) => r.league === league);
  if (mine.length === 0) throw new Error(`m5: no runs for ${league}`);
  const sets = [...new Set(mine.map((r) => r.set))].sort();
  const runOf = (set: number, mirrored: boolean): M5Run => {
    const r = mine.find((x) => x.set === set && x.mirrored === mirrored);
    if (r === undefined) throw new Error(`m5: no ${mirrored ? "mirrored" : "unmirrored"} run for ${league} set ${String(set)}`);
    return r;
  };
  const rows: Record<string, unknown> = {};
  const s6 = mine.some((r) => r.games.some((g) => g.s6 !== undefined));
  const s7 = mine.some((r) => r.games.some((g) => g.s7 !== undefined));
  const picks: [string, (g: M5Game, mirrored: boolean) => RatioGame][] = [
    ...(Object.keys(M5_ROWS) as M5Row[]).map((row): [string, (g: M5Game, mirrored: boolean) => RatioGame] => [row, (g) => M5_ROWS[row](g)]),
    ...(s6 ? (Object.keys(M5_S6_ROWS) as M5S6Row[]).map((row): [string, (g: M5Game, mirrored: boolean) => RatioGame] => [row, M5_S6_ROWS[row]]) : []),
    ...(s7 ? (Object.keys(M5_S7_ROWS) as M5S7Row[]).map((row): [string, (g: M5Game, mirrored: boolean) => RatioGame] => [row, M5_S7_ROWS[row]]) : []),
  ];
  for (const [row, pick] of picks) {
    const perSet = sets.map((set) => {
      const u = runOf(set, false).games.map((g) => pick(g, false));
      const m = runOf(set, true).games.map((g) => pick(g, true));
      const seU = clusteredBootstrapSE(u, M5_RNG_LABEL, `${row}/${league}/set${String(set)}/unmirrored`);
      const seM = clusteredBootstrapSE(m, M5_RNG_LABEL, `${row}/${league}/set${String(set)}/mirrored`);
      return { set, unmirrored: ratioOf(u), mirrored: ratioOf(m), seUnmirrored: seU, seMirrored: seM, seDifference: Math.sqrt(seU * seU + seM * seM) };
    });
    const tolerance = noiseTolerance(perSet.map((s) => s.seUnmirrored));
    rows[row] = {
      tolerance,
      sets: perSet.map((s) => ({ ...s, difference: s.mirrored - s.unmirrored, withinNoise: withinNoise(s.mirrored, s.unmirrored, tolerance) })),
      withinNoiseOnEverySet: perSet.every((s) => withinNoise(s.mirrored, s.unmirrored, tolerance)),
    };
  }
  const s3 = mine.some((r) => r.games.some((g) => g.freeRun !== undefined));
  return {
    league,
    rows,
    totals: Object.fromEntries(mine.map((r) => [`set${String(r.set)}/${r.mirrored ? "mirrored" : "unmirrored"}`, totals(r.games)])),
    // Kept word for word on every run before step 6 (step 0's M5 and P-7 are byte-identical). Its "step
    // 7" is stale: P11 is a step-6 petition (ADR:1225), on the stream from step 6, as the s6 text says;
    // step 0's filed record holds the old words, so they stay for the runs before step 6. An s6 run reads
    // the direction from the stream in the rows above, and an s7 run reads the slide's too (P14).
    escapeDirection: s7
      ? "read from QB_DECISION.direction (P11, from step 6): rows escape_direction_share, escape_caught_sacked_rate, escape_caught_shed_rate; the slide's side (P14, step 7): rows slide_direction_share, slide_sooner_rate"
      : s6
        ? "read from QB_DECISION.direction (P11): rows escape_direction_share, escape_caught_sacked_rate, escape_caught_shed_rate"
        : "not on today's stream (QB_DECISION.direction is P11, step 7)",
    // Step 7 only: AM-17 grades the slide's two rows by M5-P (`m5PairedS7`); O10's verdict on them above is printed, never a fault.
    ...(s7 ? { s7Rows: "slide_direction_share and slide_sooner_rate under O10 are superseded by AM-17 (M5-P, cut 2.491) and never a fault", s7ParityTies: parityTiesOf(mine) } : {}),
    // Step 3 only (an s3 stream): the exact free-run mirror row, per set.
    ...(s3 ? { freeRunMirror: Object.fromEntries(sets.map((set) => [`set${String(set)}`, m5FreeRunMirror(runOf(set, false).games, runOf(set, true).games)])) } : {}),
  };
}

/** One row's z on one seed set: mirrored minus unmirrored over the difference's own SE (`null` when that SE is 0). */
export interface M5RowZ {
  readonly set: number;
  readonly difference: number;
  readonly seDifference: number;
  readonly z: number | null;
}

/**
 * Step 3's M5 z per row (ADR-089 step 3, plan §2.8; critique 4 S4-10): for each row and seed set of a
 * league's `m5Compare` table, the difference over its own SE, sqrt(SE_u^2 + SE_m^2), printed beside
 * O10's verdict. Read off the table as `m5Compare` returns it, whose shape the step-0 filing holds
 * and which this leaves unchanged; a zero SE (a row with no events on either side) has no z.
 */
export function m5RowZ(compared: Readonly<Record<string, unknown>>): Readonly<Record<string, readonly M5RowZ[]>> {
  const rows = compared["rows"];
  if (typeof rows !== "object" || rows === null) throw new Error("m5RowZ: the table has no rows");
  const out: Record<string, readonly M5RowZ[]> = {};
  for (const [row, value] of Object.entries(rows as Readonly<Record<string, unknown>>)) {
    const sets = (value as { readonly sets?: unknown }).sets;
    if (!Array.isArray(sets)) throw new Error(`m5RowZ: row ${row} has no sets`);
    out[row] = sets.map((s: { readonly set: number; readonly difference: number; readonly seDifference: number }): M5RowZ => ({
      set: s.set,
      difference: s.difference,
      seDifference: s.seDifference,
      z: s.seDifference === 0 ? null : s.difference / s.seDifference,
    }));
  }
  return out;
}

// --- step 6's paired noise rule (AM-14, M5-P) -------------------------------------------------------

/**
 * M5-P's cut (AM-14 `rule.mirrorNoise.cut`): Sidak's two-sided level for six cells at 5% for the
 * clause, 1 - 0.95^(1/6) = 0.0085 per cell, which is |z| 2.631. A test holds it to the filed rule and
 * to Sidak's formula to three decimals.
 */
export const M5P_CUT = 2.631;
/**
 * Two residuals, or two ratios, at most this far apart are equal: the filed "SE_s = 0, d_s = 0" in
 * floating point.
 */
export const M5P_EXACT = 1e-12;

/** M5-P's cells' rows, each on every league the clause reads (AM-14 `rule.mirrorNoise.cells`). */
export const M5P_ROWS = ["escape_caught_sacked_rate", "escape_caught_shed_rate", "escape_direction_share"] as const satisfies readonly M5S6Row[];

/** What M5-P does with one seed set of one cell. */
export type M5PSetStatus = "pooled" | "exact" | "left out";

/** One seed set of one cell: the paired difference (mirrored minus unmirrored), its paired SE and z. */
export interface M5PSet {
  readonly set: number;
  /** Paired games (game i of the unmirrored run with game i of the mirrored run). */
  readonly games: number;
  readonly unmirrored: number;
  readonly mirrored: number;
  readonly difference: number;
  /** The paired game-clustered SE; null when the set is left out before it can be formed. */
  readonly se: number | null;
  /** difference / se; null unless the set is in the pool. */
  readonly z: number | null;
  readonly status: M5PSetStatus;
  /** Why a set is left out, or that it is exact. */
  readonly why?: string;
}

/** One cell (a row on a league): per-set readings, the pooled reading and the verdict. */
export interface M5PCell<R extends string = M5S6Row> {
  readonly league: string;
  readonly row: R;
  readonly sets: readonly M5PSet[];
  /** The inverse-variance pool of the sets in it; null when none is. */
  readonly pooled: null | { readonly sets: readonly number[]; readonly difference: number; readonly se: number; readonly z: number };
  /** True iff the cell has a reading: some set is in the pool or exact. A cell with none is not read (a build fault). */
  readonly read: boolean;
  /**
   * Within noise: the pool's |z| is at most the cut, and every exact set has a difference at most
   * M5P_EXACT in size (the rule's d_s = 0); null when not read.
   */
  readonly withinNoise: boolean | null;
}

export interface M5PLeague<R extends string = M5S6Row> {
  readonly league: string;
  readonly cut: number;
  readonly cells: Readonly<Record<R, M5PCell<R>>>;
  /** The cells with no reading, as `row`. */
  readonly unread: readonly string[];
  /** True iff every cell of this league (step 6's three, step 7's two) is read and within noise. */
  readonly withinNoiseOnEveryCell: boolean;
}

/**
 * M5-P (AM-14, deviation O10 superseded for `s6.mirror` at step 6): for one league, each step-6 row's
 * unmirrored run against its mirrored run, game i with game i (both runs play the same corpus in the
 * same order, so a set whose two runs have different game counts is refused). Per seed set, with
 * r_u and r_m the two runs' ratios of sums and b_u and b_m their mean denominators, a game's residual
 * is e_i = (num_i - r den_i) / b; d_s = r_m - r_u and SE_s = sqrt(sum_i (e_m,i - e_u,i)^2 / (n (n - 1))).
 * The sets in the pool combine by inverse variance, w_s = 1 / SE_s^2, d = sum(w_s d_s) / sum(w_s),
 * SE = 1 / sqrt(sum w_s), z = d / SE; the cell is within noise iff |z| is at most `cut`. Edge cases
 * (CHOSEN, AM-14): a set where either run has no denominator at all, or with fewer than 2 games, is
 * left out of the pool; a set whose paired residuals all agree to M5P_EXACT (1e-12, the
 * floating-point reading of SE_s = 0) is exact, left out of the pool, and within noise iff |d_s| is
 * at most M5P_EXACT; a cell is within noise iff its pool (when it has one) is within the cut and
 * every exact set is within noise; a cell with no set in the pool and no exact set is not read.
 */
export function m5Paired(league: string, runs: readonly M5Run[], cut: number = M5P_CUT): M5PLeague {
  return m5PairedOn(league, runs, M5P_ROWS, (row) => M5_S6_ROWS[row], cut);
}

/**
 * M5-P on step 7's cells (AM-17, `s7.mirror`, J0M against J0): AM-14's statistic and edge cases,
 * unchanged (`m5PairedOn`), on the slide's two rows (`M5_S7_ROWS`) on each league, four cells, at the
 * cut 2.491 (Sidak for four cells at 5% for the clause, `M5P_S7_CUT`).
 */
export function m5PairedS7(league: string, runs: readonly M5Run[], cut: number = M5P_S7_CUT): M5PLeague<M5S7Row> {
  return m5PairedOn(league, runs, M5P_S7_ROWS, (row) => M5_S7_ROWS[row], cut);
}

/** M5-P (AM-14's statistic, as `m5Paired` says) on any rows: one cell a row on this league. */
export function m5PairedOn<R extends string>(league: string, runs: readonly M5Run[], rows: readonly R[], pickOf: (row: R) => (g: M5Game, mirrored: boolean) => RatioGame, cut: number): M5PLeague<R> {
  const mine = runs.filter((r) => r.league === league);
  if (mine.length === 0) throw new Error(`m5Paired: no runs for ${league}`);
  const sets = [...new Set(mine.map((r) => r.set))].sort();
  const runOf = (set: number, mirrored: boolean): M5Run => {
    const r = mine.find((x) => x.set === set && x.mirrored === mirrored);
    if (r === undefined) throw new Error(`m5Paired: no ${mirrored ? "mirrored" : "unmirrored"} run for ${league} set ${String(set)}`);
    return r;
  };
  for (const set of sets) {
    const u = runOf(set, false).games.length;
    const m = runOf(set, true).games.length;
    if (u !== m) throw new Error(`m5Paired: ${league} set ${String(set)} plays ${String(u)} unmirrored and ${String(m)} mirrored games; the pairing needs the same games in the same order`);
  }
  const cells = {} as Record<R, M5PCell<R>>;
  for (const row of rows) {
    const pick = pickOf(row);
    const perSet: M5PSet[] = sets.map((set): M5PSet => {
      const u = runOf(set, false).games.map((g) => pick(g, false));
      const m = runOf(set, true).games.map((g) => pick(g, true));
      const n = u.length;
      const ru = ratioOf(u);
      const rm = ratioOf(m);
      const base = { set, games: n, unmirrored: ru, mirrored: rm, difference: rm - ru };
      const denU = u.reduce((a, g) => a + g.den, 0);
      const denM = m.reduce((a, g) => a + g.den, 0);
      if (n < 2) return { ...base, se: null, z: null, status: "left out", why: "fewer than 2 games" };
      if (denU === 0 || denM === 0) return { ...base, se: null, z: null, status: "left out", why: `no denominator in the ${denU === 0 ? "unmirrored" : "mirrored"} run` };
      const bu = denU / n;
      const bm = denM / n;
      let ss = 0;
      let gap = 0;
      for (let i = 0; i < n; i += 1) {
        const eu = ((u[i] as RatioGame).num - ru * (u[i] as RatioGame).den) / bu;
        const em = ((m[i] as RatioGame).num - rm * (m[i] as RatioGame).den) / bm;
        ss += (em - eu) * (em - eu);
        gap = Math.max(gap, Math.abs(em - eu));
      }
      const se = Math.sqrt(ss / (n * (n - 1)));
      // Exact means every paired residual agrees to M5P_EXACT, not SE === 0: two runs at one constant
      // ratio that is not a binary fraction leave residuals near 1e-16, and a weight of 1e32 would
      // drown the other set.
      if (gap <= M5P_EXACT) return { ...base, se: 0, z: null, status: "exact", why: `SE 0 (residuals agree to ${String(M5P_EXACT)}): exact, within noise iff the difference is 0` };
      return { ...base, se, z: base.difference / se, status: "pooled" };
    });
    const inPool = perSet.filter((s) => s.status === "pooled");
    const exact = perSet.filter((s) => s.status === "exact");
    let pooled: M5PCell["pooled"] = null;
    if (inPool.length > 0) {
      const w = inPool.map((s) => 1 / ((s.se as number) * (s.se as number)));
      const wSum = w.reduce((a, x) => a + x, 0);
      const d = inPool.reduce((a, s, i) => a + (w[i] as number) * s.difference, 0) / wSum;
      const se = 1 / Math.sqrt(wSum);
      pooled = { sets: inPool.map((s) => s.set), difference: d, se, z: d / se };
    }
    const read = pooled !== null || exact.length > 0;
    cells[row] = {
      league,
      row,
      sets: perSet,
      pooled,
      read,
      withinNoise: !read ? null : (pooled === null || Math.abs(pooled.z) <= cut) && exact.every((s) => Math.abs(s.difference) <= M5P_EXACT),
    };
  }
  const unread = rows.filter((r) => !cells[r].read).map((r) => `${league} ${r}`);
  return { league, cut, cells, unread, withinNoiseOnEveryCell: rows.every((r) => cells[r].withinNoise === true) };
}

/**
 * AM-17's cut for `s7.mirror` (`rule.mirrorNoise.cut`): Sidak's two-sided level for four cells at 5%
 * for the clause, 1 - 0.95^(1/4) = 0.0127 per cell, which is |z| 2.491 (INFERRED in AM-17; a test holds
 * it to the filed rule and to Sidak's formula to three decimals).
 */
export const M5P_S7_CUT = 2.491;

/** AM-17's cells' rows, each on every league the clause reads (`rule.mirrorNoise.cells`). */
export const M5P_S7_ROWS = ["slide_direction_share", "slide_sooner_rate"] as const satisfies readonly M5S7Row[];

/** The slides D15's tie may have left to the pick's parity, by the side they name, per run (printed apart, never in a row; `parityTieOf`). */
export function parityTiesOf(runs: readonly M5Run[]): Readonly<Record<string, { readonly slides: number; readonly cleanSlides: number; readonly parityTies: Readonly<Record<string, number>> }>> {
  const out: Record<string, { slides: number; cleanSlides: number; parityTies: Record<string, number> }> = {};
  for (const r of runs) {
    const key = `set${String(r.set)}/${r.mirrored ? "mirrored" : "unmirrored"}`;
    const cell = (out[key] ??= { slides: 0, cleanSlides: 0, parityTies: {} });
    for (const g of r.games) {
      if (g.s7 === undefined) continue;
      cell.slides += g.s7.slides;
      cell.cleanSlides += g.s7.cleanSlides;
      for (const [side, n] of Object.entries(g.s7.parityTies)) cell.parityTies[side] = (cell.parityTies[side] ?? 0) + n;
    }
  }
  return out;
}
