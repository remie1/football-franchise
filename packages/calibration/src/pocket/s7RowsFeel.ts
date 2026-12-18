/**
 * ADR-089 step 7: THE SECOND HALF'S ROWS (step-7 plan §3.2 K2's rows, §6.3; AM-21 `rows`, `probes`,
 * `structural`, `grounding`; P22, P23, P24).
 *
 * One fold, read with the arm's own tunables (K14), on a league game or a bench alike; every row is
 * printed and none is graded here (the step-7 harness grades the probes that read them, JF against J0 and
 * the probe arms against each other). A play reads only if its `PLAY_START.rules` reads step 7's facts
 * (`readS7Play`), so every earlier stream reads as before. On an arm that plays his guess at the truth
 * (J0, JFE, JFT) no `:feel` is drawn and every man's miss E is 0.
 *
 *  - **The hold share** (AM-21 `rows`, M9's rule; plan §6.3): of the registered men whose true time left
 *    reached half a second or less on a published tick while he held the ball in the pocket, the men he
 *    held. He acts on a man on the first tick on which the must-act test holds for that man (the restated
 *    integer test of `s7Restated.ts`: his guess of the man's time left in whole tenths g10 within c10 under
 *    TO_THE_TENTH, or t10 x (100 + E) within 100 x c10 under AT_MOST_HALF; E from that man's `:feel`
 *    CHECK, the true time left t10 from his `RUSH_THREAT` as published, the arrival still ahead, r10 of 1 or
 *    more), whatever he picks there, STAND_IN included, and whichever man set the pick; a man is held when
 *    no such tick comes while he holds the ball in the pocket (before a throw, a throwaway or the escape's
 *    `QB_PURSUIT`; the tick he throws on counts as a tick he acts on). The tick is read at the moment must
 *    act reads it: the tick's `POCKET_STATUS`, after the top-of-tick looks and the arrivals (the tick's last
 *    event when it has none), with his registration as the stream's looks say it just before. The men
 *    exactly half a second away at their first such tick (t10 = c10, the 52% of the grid, plan §2.12) are
 *    printed apart, and so are the held men whose arrival came before the ball left. By the quarterback's
 *    Pocket Feel third (terciles among the generated league's starting quarterbacks, per seed set, cut by
 *    the caller before any arm plays; other passers apart; a league whose rating takes one value is one
 *    group and its direction is not read). A test holds J0's hold share at 0.
 *  - **Bails per 100 dropbacks** (`s7Rows.ts`'s `bailsOf`), by Pocket Feel third.
 *  - **His typical miss** by Pocket Feel third: the mean of |E| in percent against the chosen sizes (the
 *    spread s at his rating x the mean of |z|, sqrt(2/pi), about 0.80 s), and the mean of E (0 by
 *    construction, a check of the build).
 *  - **The hemmed-in plays** by branch (THROWAWAY, LANE, DRILL, FORCE) and how each ends: the option is read
 *    from the stream by recomputing it from the `:hemmed` CHECK's band (SOUND the first, RUSHED the second,
 *    PANICKED the third) and AM-21's filed appeals at his ratings and his feel (the `:box` CHECK's band, or
 *    INSIDE where none was drawn), through `s7Restated.ts`'s ranking (D-r; the caller's `ratingsOf` gives the
 *    ratings, through the registry). Where it is not given, the branch is what the stream tells (THROWAWAY,
 *    FORCE, DRILL with reps) and the rest is HOLD_NO_REP, LANE or a DRILL with no receiver to rep, which the
 *    stream does not tell apart (P24.3): the fallback, an upper bound on LANE. The DRILLs that drew no rep
 *    are printed beside the LANE share. `hemmedOptionFaultsOf` holds the recomputed option to the stream
 *    wherever the stream tells it (AM-21 `structural`; a build fault).
 *  - **Second escapes** and how they end: every escape roll after the hemmed-in pick (his one escape is
 *    spent there, so each is a LANE's run or a FORCE's), by the option, with the roll's band.
 *  - **Grounding flags** per 1,000 dropbacks and per 1,000 scrimmage snaps (a pass or a run play), beside
 *    the real 1.21 per 1,000 snaps (REAL, ADR-093:541): the FOULs (INTENTIONAL_GROUNDING) the play wrote and
 *    those flagged. Under COUNT no FOUL is written, and the wrong throwaways are counted from the stream by
 *    step 6's own legality reader (S-15; `throwawayLegalAt`): a throwaway at the hemmed-in pick on a tick on
 *    which no eligible receiver's route has reached its break. They are counted under CALL too, so a probe
 *    reads the wrong feel's cost under either answer, and each flag is held to one (a flag with none is a
 *    fault the structural reader reports).
 *
 * Every count is MEASURED by the fold on the games it is given; the REAL figure is labeled. No die is drawn.
 */
import type { MatchEventEnvelope, PlayerState } from "@ff/contracts";
import { getAttr } from "@ff/contracts";
import type { Tunables } from "@ff/engine";
import { registryAttr } from "./freeRun.js";
import { guessDialsOf, halfTenthsOf } from "./s7Rows.js";
import { feelSizeOf, guessWithinOf, hemmedOptionOf, type BoxFeelBand, type HemmedOption, type HemmedRatings } from "./s7Restated.js";
import { feelOf, liveBefore, readS7Play, registeredAt, remainingTenthsOf, type S7Hemmed, type S7Play } from "./s7Stream.js";
import { throwawayLegalAt } from "./s6Stream.js";
import { playsOf, readDropback, type Dropback } from "./throwClass.js";

/** The real rate of grounding flags per 1,000 scrimmage snaps (REAL, ADR-093:541, its Tables 1 and 2; crew SD 0%). */
export const REAL_GROUNDING_PER_1000_SNAPS = 1.21;

/** The mean of |z| for a standard normal, sqrt(2 / pi): a typical miss is this times the spread s. */
const MEAN_ABS_Z = Math.sqrt(2 / Math.PI);

/** The FOUL kind P23's call writes. */
export const GROUNDING_KIND = "INTENTIONAL_GROUNDING";

/** The one group every passer is in without the caller's thirds, and the group of a passer in no third. */
export const ALL_PASSERS = "ALL";
export const OTHER_PASSERS = "OTHER";

/** What the rows ask the caller for (each optional: without it the row it feeds reads the stream alone or is left unread). */
export interface S7FeelOptions {
  /** A passer's Pocket Feel third (terciles among the generated league's starting quarterbacks, per seed set); `undefined` for a passer in no third. Without it every passer is in the one group "ALL". */
  readonly pocketFeelThirdOf?: (quarterback: string) => string | undefined;
  /** The quarterback's ratings the hemmed-in ranking reads (decision making, Pocket Feel and Discipline, through the registry); without it the option is what the stream tells. */
  readonly ratingsOf?: (quarterback: string) => HemmedRatings | undefined;
  /** The play's drop floor in seconds (step 5's `floorSeconds`), for the legality reader; 0 where the call has none. */
  readonly floorSecondsOf?: (playId: string) => number;
}

/** A quarterback's three ratings through the registry (Iron Rule 5). */
export function hemmedRatingsOf(player: PlayerState): HemmedRatings {
  const v = player.attributes.values;
  return {
    decisionMaking: getAttr(v, registryAttr("decisionMaking")),
    pocketFeel: getAttr(v, registryAttr("pocketFeel")),
    discipline: getAttr(v, registryAttr("discipline")),
  };
}

// --- the hold share ---------------------------------------------------------------------------------------

/** One registered man who reached half a second or less while he held the ball: whether he acted on him, and when. */
export interface HoldMan {
  readonly rusher: string;
  /** His first published tick at which he was registered and the arrival was ahead with r10 at most c10. */
  readonly firstTick: number;
  readonly firstT10: number;
  /** r10 = c10 at that tick: exactly half a second away. */
  readonly exactHalf: boolean;
  /** The first tick the must-act test held for him (registered, live, the arrival ahead), or `undefined`. */
  readonly actedTick: number | undefined;
  readonly held: boolean;
  /** A tick with his arrival came (r10 at most 0, registered) while he held the ball. */
  readonly arrived: boolean;
}

/**
 * The men of one play who reached half a second or less on a tick while he held the ball, each with whether
 * he acted on him (the header's rule). `[]` on a play whose ball left the pocket before any such tick.
 */
export function holdMenOf(play: S7Play, tunables: Tunables): readonly HoldMan[] {
  const dials = guessDialsOf(tunables);
  const c10 = halfTenthsOf(tunables);
  const reading = dials?.reading ?? "TO_THE_TENTH";
  const state = new Map<string, { first: { tick: number; t10: number } | undefined; acted: number | undefined; arrived: boolean }>();
  play.tickEvents.forEach((te, i) => {
    if (te.index >= play.pocketEnd) return;
    const nextTick = play.tickEvents[i + 1]?.index ?? play.ticks.length;
    const evalAt = play.statuses.find((s) => s.index > te.index && s.index < nextTick)?.index ?? nextTick - 0.5;
    for (const x of liveBefore(play, evalAt)) {
      if (!registeredAt(play, x.rusher, evalAt)) continue;
      const t10 = remainingTenthsOf(x.etaTick, te.tick);
      const st = state.get(x.rusher) ?? { first: undefined, acted: undefined, arrived: false };
      state.set(x.rusher, st);
      if (t10 < 1) {
        st.arrived = true;
        continue;
      }
      if (t10 <= c10) st.first ??= { tick: te.tick, t10 };
      if (st.acted === undefined && guessWithinOf(reading, t10, dials === undefined ? 0 : (feelOf(play, x.rusher)?.miss ?? 0), c10)) st.acted = te.tick;
    }
  });
  const men: HoldMan[] = [];
  for (const [rusher, st] of [...state.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (st.first === undefined) continue;
    men.push({ rusher, firstTick: st.first.tick, firstT10: st.first.t10, exactHalf: st.first.t10 === c10, actedTick: st.acted, held: st.acted === undefined, arrived: st.arrived });
  }
  return men;
}

// --- the hemmed-in pick, read from the stream -------------------------------------------------------------

/** What he feels at a hemmed-in pick: the `:box` CHECK's band, or INSIDE where none was drawn (his feel set at the truth). */
export function feltAt(h: S7Hemmed): BoxFeelBand {
  return h.box?.band ?? "INSIDE";
}

/**
 * The hemmed-in pick's branch for the rows: the option recomputed from its band, his feel and his ratings
 * when the caller has the ratings, else what the stream tells (`told`: THROWAWAY, FORCE, DRILL) with the rest
 * `LANE_OR_DRILL_NO_REP` (the stream does not tell a LANE from a DRILL with no receiver to rep, P24.3).
 */
export type HemmedBranch = HemmedOption | "LANE_OR_DRILL_NO_REP" | "UNREAD";
export function hemmedBranchOf(h: S7Hemmed, ratings: HemmedRatings | undefined): HemmedBranch {
  if (ratings !== undefined) return hemmedOptionOf(h.band, feltAt(h), ratings) ?? "UNREAD";
  if (h.told === "THROWAWAY" || h.told === "FORCE" || h.told === "DRILL") return h.told;
  return h.told === "HOLD_NO_REP" ? "LANE_OR_DRILL_NO_REP" : "UNREAD";
}

/**
 * AM-21 `structural`, the option's check (G2-09, V-05, D-r): the option recomputed from each `:hemmed`
 * CHECK's band and the filed appeals equals the stream's wherever the stream tells it (THROWAWAY, a DRILL with
 * reps, FORCE); where the stream shows HOLD with no rep, the recomputed option is LANE or a DRILL. A fault
 * is a build fault (or an appeal the engine and the filing disagree on). `[]` when all agree; each fault says
 * the play, the tick and both options.
 */
export function hemmedOptionFaultsOf(play: S7Play, ratings: HemmedRatings): readonly string[] {
  const faults: string[] = [];
  for (const h of play.hemmed) {
    const want = hemmedOptionOf(h.band, feltAt(h), ratings);
    const where = `${play.playId} t${h.tick.toFixed(1)}`;
    if (want === undefined) {
      faults.push(`${where}: a :hemmed CHECK with band ${String(h.band)}, which is none of SOUND, RUSHED and PANICKED`);
      continue;
    }
    if (h.told === "UNREAD") faults.push(`${where}: the hemmed-in pick's response (${String(h.choice)}) is none of THROWAWAY, HOLD and ESCAPE; the recomputed option is ${want}`);
    else if (h.told === "HOLD_NO_REP") {
      if (want !== "LANE" && want !== "DRILL") faults.push(`${where}: HOLD with no drill rep, the recomputed option is ${want}`);
    } else if (h.told !== want) faults.push(`${where}: the stream tells ${h.told}, the recomputed option is ${want}`);
  }
  return faults;
}

/** How a dropback ends, for the hemmed-in plays' ends. */
export function dropbackEndOf(d: Dropback): string {
  if (d.sacked) return "SACK";
  if (d.intercepted) return "INTERCEPTION";
  if (d.throwTick !== undefined) return "THROW";
  if (d.throwawayTick !== undefined) return "THROWAWAY";
  return d.scramble ? "SCRAMBLE" : "OTHER";
}

// --- the fold ---------------------------------------------------------------------------------------------

interface HoldCell {
  men: number;
  held: number;
  /** Held men whose arrival came while he held the ball. */
  heldArrived: number;
  /** The men exactly half a second away at their first such tick, and those held. */
  exactMen: number;
  exactHeld: number;
}
interface MissCell {
  n: number;
  sumAbs: number;
  sum: number;
  /** The sum of the chosen typical miss at each man's quarterback's rating (percent), where the caller gave the ratings. */
  sumChosen: number;
  chosenN: number;
}
interface ThirdCell {
  dropbacks: number;
  bails: number;
  hold: HoldCell;
  miss: MissCell;
}

export interface S7FeelFold {
  dropbacks: number;
  /** Dropbacks of a play stamped `pocket-1.s7` (the rows below read only those). */
  s7Dropbacks: number;
  /** Scrimmage snaps (pass and run plays) in the games read. */
  snaps: number;
  byThird: Record<string, ThirdCell>;
  hemmed: {
    plays: number;
    byBranch: Record<string, number>;
    /** The ends of the hemmed-in plays, by branch. */
    ends: Record<string, Record<string, number>>;
    /** DRILLs (recomputed) that drew no rep, printed beside the LANE share. */
    drillNoRep: number;
    /** What he felt at the pick. */
    felt: { OUTSIDE: number; INSIDE: number };
    /** The pick's band. */
    bands: Record<string, number>;
    /** Faults of the option against the stream (only when the ratings were given). */
    optionFaults: string[];
  };
  /** The escapes after the hemmed-in pick, by the branch it followed (`FORCE`: on its tick; else `LANE`), and the roll's band. */
  secondEscapes: { n: number; byOption: Record<string, number>; byBand: Record<string, number>; caught: number };
  grounding: {
    /** FOULs of kind INTENTIONAL_GROUNDING, those flagged, the PENALTYs naming one, and the officials' rolls naming a hemmed-in pick. */
    fouls: number;
    flagged: number;
    penalties: number;
    officialsRolls: number;
    /** The wrong throwaways counted from the stream (the legality reader), whether or not a FOUL was written. */
    wrongThrowaways: number;
    /** Hemmed-in THROWAWAYs, legal or not. */
    hemmedThrowaways: number;
    /** FOULs with no wrong throwaway behind them. */
    foulsWithoutWrong: number;
  };
}

export function emptyS7FeelFold(): S7FeelFold {
  return {
    dropbacks: 0,
    s7Dropbacks: 0,
    snaps: 0,
    byThird: {},
    hemmed: { plays: 0, byBranch: {}, ends: {}, drillNoRep: 0, felt: { OUTSIDE: 0, INSIDE: 0 }, bands: {}, optionFaults: [] },
    secondEscapes: { n: 0, byOption: {}, byBand: {}, caught: 0 },
    grounding: { fouls: 0, flagged: 0, penalties: 0, officialsRolls: 0, wrongThrowaways: 0, hemmedThrowaways: 0, foulsWithoutWrong: 0 },
  };
}

const emptyThird = (): ThirdCell => ({
  dropbacks: 0,
  bails: 0,
  hold: { men: 0, held: 0, heldArrived: 0, exactMen: 0, exactHeld: 0 },
  miss: { n: 0, sumAbs: 0, sum: 0, sumChosen: 0, chosenN: 0 },
});
const bump = (r: Record<string, number>, k: string, by = 1): void => {
  r[k] = (r[k] ?? 0) + by;
};

/** The most faults one fold keeps (the count is the fold's own `optionFaults.length`, capped here so a broken build does not fill a report). */
const MAX_FAULTS = 50;

/** One dropback into the rows; `s7` is its play's step-7 reading, `undefined` on an earlier stamp. */
export function foldS7FeelDropback(fold: S7FeelFold, d: Dropback, s7: S7Play | undefined, tunables: Tunables, opts: S7FeelOptions = {}): void {
  fold.dropbacks += 1;
  if (s7 === undefined) return;
  fold.s7Dropbacks += 1;
  const third = opts.pocketFeelThirdOf === undefined ? ALL_PASSERS : (opts.pocketFeelThirdOf(s7.quarterback) ?? OTHER_PASSERS);
  const cell = (fold.byThird[third] ??= emptyThird());
  cell.dropbacks += 1;
  const ratings = opts.ratingsOf?.(s7.quarterback);
  // The hold share.
  for (const m of holdMenOf(s7, tunables)) {
    cell.hold.men += 1;
    if (m.held) cell.hold.held += 1;
    if (m.held && m.arrived) cell.hold.heldArrived += 1;
    if (m.exactHalf) {
      cell.hold.exactMen += 1;
      if (m.held) cell.hold.exactHeld += 1;
    }
  }
  // Bails (the must-act picks tagged BAIL; `s7Rows.ts`).
  // The typical miss.
  for (const f of s7.feels) {
    cell.miss.n += 1;
    cell.miss.sumAbs += Math.abs(f.miss);
    cell.miss.sum += f.miss;
    if (ratings !== undefined) {
      cell.miss.sumChosen += 100 * feelSizeOf(ratings.pocketFeel) * MEAN_ABS_Z;
      cell.miss.chosenN += 1;
    }
  }
  // The hemmed-in pick, its ends and the second escapes.
  const hemmed = fold.hemmed;
  const end = dropbackEndOf(d);
  for (const h of s7.hemmed) {
    hemmed.plays += 1;
    const branch = hemmedBranchOf(h, ratings);
    bump(hemmed.byBranch, branch);
    bump((hemmed.ends[branch] ??= {}), end);
    bump(hemmed.bands, h.band ?? "NONE");
    hemmed.felt[feltAt(h)] += 1;
    if (branch === "DRILL" && h.drills.length === 0) hemmed.drillNoRep += 1;
    if (ratings !== undefined) for (const f of hemmedOptionFaultsOf({ ...s7, hemmed: [h] }, ratings)) if (hemmed.optionFaults.length < MAX_FAULTS) hemmed.optionFaults.push(f);
    for (const e of s7.escapes) {
      if (e.index < h.index) continue;
      const sameTick = Math.abs(e.tick - h.tick) < 1e-9;
      fold.secondEscapes.n += 1;
      bump(fold.secondEscapes.byOption, sameTick ? "FORCE" : "LANE");
      bump(fold.secondEscapes.byBand, e.band ?? "NONE");
      if (e.caught) fold.secondEscapes.caught += 1;
    }
    // The wrong throwaway, by step 6's legality reader.
    if (h.told === "THROWAWAY") {
      fold.grounding.hemmedThrowaways += 1;
      const floor = opts.floorSecondsOf?.(s7.playId) ?? 0;
      if (!throwawayLegalAt(d, h.tick, floor, tunables)) fold.grounding.wrongThrowaways += 1;
    }
  }
  // The call's FOUL, flags and the officials' rolls.
  for (const f of s7.fouls) {
    if (f.kind !== GROUNDING_KIND) continue;
    fold.grounding.fouls += 1;
    if (f.flagged === true) fold.grounding.flagged += 1;
    const h = s7.hemmed.find((x) => x.rngLabel === f.rollRef);
    if (h === undefined || h.told !== "THROWAWAY" || throwawayLegalAt(d, h.tick, opts.floorSecondsOf?.(s7.playId) ?? 0, tunables)) fold.grounding.foulsWithoutWrong += 1;
  }
  fold.grounding.penalties += s7.penalties.filter((p) => p.kind === GROUNDING_KIND).length;
  fold.grounding.officialsRolls += s7.officialSees.filter((o) => s7.hemmed.some((h) => h.rngLabel === o.rollRef)).length;
}

/** The scrimmage snaps among a game's plays: pass and run plays (`PLAY_START`'s payload kind). */
function isScrimmageSlice(events: readonly MatchEventEnvelope[]): boolean {
  const start = events.find((e) => e.event.type === "PLAY_START");
  const kind = (start?.event as { readonly payload?: { readonly kind?: unknown } } | undefined)?.payload?.kind;
  return kind === "PASS_PLAY_V1" || kind === "RUN_PLAY_V1";
}

/** One game, with the arm that played it (K14: its own tunables). The bails of each dropback are `s7Rows.ts`'s: this fold adds them to the third's cell. */
export function foldS7FeelGame(fold: S7FeelFold, events: readonly MatchEventEnvelope[], tunables: Tunables, opts: S7FeelOptions = {}, bailsOf?: (play: S7Play) => number): void {
  for (const play of playsOf(events)) {
    if (isScrimmageSlice(play.events)) fold.snaps += 1;
    const d = readDropback(play);
    if (d === undefined) continue;
    const s7 = readS7Play(play.events, tunables);
    foldS7FeelDropback(fold, d, s7, tunables, opts);
    if (s7 !== undefined && bailsOf !== undefined) {
      const third = opts.pocketFeelThirdOf === undefined ? ALL_PASSERS : (opts.pocketFeelThirdOf(s7.quarterback) ?? OTHER_PASSERS);
      (fold.byThird[third] ??= emptyThird()).bails += bailsOf(s7);
    }
  }
}

// --- the rows ---------------------------------------------------------------------------------------------

const pct = (n: number, den: number): number | null => (den === 0 ? null : (100 * n) / den);
const perThousand = (n: number, den: number): number | null => (den === 0 ? null : (1000 * n) / den);
const sortedKeys = <T>(r: Readonly<Record<string, T>>): [string, T][] => Object.entries(r).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));

/** The REAL figure printed beside the grounding rate. */
export const S7_FEEL_BESIDE = Object.freeze({
  groundingPer1000Snaps: Object.freeze({ per1000: REAL_GROUNDING_PER_1000_SNAPS, label: "REAL: intentional grounding flags per 1,000 scrimmage snaps, crew SD 0% (ADR-093:541, its Tables 1 and 2)" }),
});

/** AM-21's rows (never graded; a direction printed where the filing names one), from the fold. */
export function s7FeelRows(fold: S7FeelFold): Readonly<Record<string, unknown>> {
  const h = fold.hemmed;
  const branchPct = (b: string): number | null => pct(h.byBranch[b] ?? 0, h.plays);
  return {
    holdShare: {
      direction: "falls as Pocket Feel rises",
      byThird: Object.fromEntries(
        sortedKeys(fold.byThird).map(([third, c]) => [
          third,
          {
            men: c.hold.men,
            held: c.hold.held,
            heldPct: pct(c.hold.held, c.hold.men),
            heldAndArrived: c.hold.heldArrived,
            exactlyHalfSecondAtFirstTick: { men: c.hold.exactMen, held: c.hold.exactHeld, heldPct: pct(c.hold.exactHeld, c.hold.exactMen) },
            otherMen: { men: c.hold.men - c.hold.exactMen, held: c.hold.held - c.hold.exactHeld, heldPct: pct(c.hold.held - c.hold.exactHeld, c.hold.men - c.hold.exactMen) },
          },
        ]),
      ),
      reading: "MEASURED (AM-21 rows, M9's rule): of the registered men whose true time left reached half a second or less on a published tick while he held the ball in the pocket, those held: he acts on a man on the first tick on which the must-act test holds for that man (his guess in whole tenths, E from that man's :feel CHECK, the true time left from the stream), whatever he picks there, STAND_IN included, and whichever man set the pick; a man is held when no such tick comes while he holds the ball in the pocket; the men exactly half a second away at their first such tick are printed apart",
    },
    bailsPer100Dropbacks: {
      direction: "falls as Pocket Feel rises",
      byThird: Object.fromEntries(sortedKeys(fold.byThird).map(([third, c]) => [third, { per100: pct(c.bails, c.dropbacks), bails: c.bails, dropbacks: c.dropbacks }])),
      reading: "MEASURED: must-act picks tagged BAIL (s7Rows.ts bailsOf) per 100 dropbacks, by Pocket Feel third",
    },
    typicalMiss: {
      direction: "none (a check of the build)",
      byThird: Object.fromEntries(
        sortedKeys(fold.byThird).map(([third, c]) => [
          third,
          {
            men: c.miss.n,
            meanAbsPercent: c.miss.n === 0 ? null : c.miss.sumAbs / c.miss.n,
            meanPercent: c.miss.n === 0 ? null : c.miss.sum / c.miss.n,
            chosenTypicalPercent: c.miss.chosenN === 0 ? null : c.miss.sumChosen / c.miss.chosenN,
          },
        ]),
      ),
      reading: "MEASURED: his typical miss, the mean of |E| in percent of the time left, by Pocket Feel third, against the chosen sizes' typical miss (the spread s at his rating times sqrt(2/pi)); the mean of E is 0 by construction",
    },
    hemmedIn: {
      direction: "none",
      plays: h.plays,
      per100Dropbacks: pct(h.plays, fold.s7Dropbacks),
      byBranch: Object.fromEntries(sortedKeys(h.byBranch)),
      shares: { throwawayPct: branchPct("THROWAWAY"), lanePct: branchPct("LANE"), drillPct: branchPct("DRILL"), forcePct: branchPct("FORCE"), laneOrDrillNoRepPct: branchPct("LANE_OR_DRILL_NO_REP") },
      drillsWithNoRep: h.drillNoRep,
      felt: { ...h.felt },
      bands: Object.fromEntries(sortedKeys(h.bands)),
      endsByBranch: Object.fromEntries(sortedKeys(h.ends).map(([b, e]) => [b, Object.fromEntries(sortedKeys(e))])),
      optionFaults: h.optionFaults.length,
      reading: "MEASURED: hemmed-in plays (one :hemmed CHECK a play) by branch and how each play ends; the option is recomputed from the :hemmed CHECK's band, his feel and AM-21's filed appeals at his ratings (the restated ranking, D-r) where the ratings are given, else the stream's (THROWAWAY, FORCE, a DRILL with reps) with LANE_OR_DRILL_NO_REP for the rest, an upper bound on LANE; the DRILLs that drew no rep are printed beside the LANE share",
    },
    secondEscapes: {
      direction: "none",
      escapes: fold.secondEscapes.n,
      byOption: Object.fromEntries(sortedKeys(fold.secondEscapes.byOption)),
      byBand: Object.fromEntries(sortedKeys(fold.secondEscapes.byBand)),
      caught: fold.secondEscapes.caught,
      reading: "MEASURED: the escape rolls after a hemmed-in pick (his one escape is spent there, so each is a LANE's run or a FORCE's: FORCE's is on the pick's tick), by the roll's band",
    },
    grounding: {
      direction: "none",
      foulsPer1000Dropbacks: perThousand(fold.grounding.fouls, fold.dropbacks),
      flagsPer1000Dropbacks: perThousand(fold.grounding.flagged, fold.dropbacks),
      foulsPer1000Snaps: perThousand(fold.grounding.fouls, fold.snaps),
      flagsPer1000Snaps: perThousand(fold.grounding.flagged, fold.snaps),
      real: S7_FEEL_BESIDE.groundingPer1000Snaps,
      fouls: fold.grounding.fouls,
      flagged: fold.grounding.flagged,
      penalties: fold.grounding.penalties,
      officialsRolls: fold.grounding.officialsRolls,
      wrongThrowawaysCounted: {
        n: fold.grounding.wrongThrowaways,
        per1000Dropbacks: perThousand(fold.grounding.wrongThrowaways, fold.dropbacks),
        per1000Snaps: perThousand(fold.grounding.wrongThrowaways, fold.snaps),
        hemmedThrowaways: fold.grounding.hemmedThrowaways,
      },
      foulsWithoutWrongThrowaway: fold.grounding.foulsWithoutWrong,
      dropbacks: fold.dropbacks,
      snaps: fold.snaps,
      reading: "MEASURED: grounding flags (FOULs of kind INTENTIONAL_GROUNDING, and those the officials flagged) per 1,000 dropbacks and per 1,000 scrimmage snaps beside the real 1.21 per 1,000 snaps; under COUNT no FOUL is written, so the wrong throwaways counted from the stream by step 6's legality reader (a throwaway at the hemmed-in pick on a tick on which no eligible receiver's route has reached its break) are the rate, and they are counted under CALL too",
    },
    s7Dropbacks: fold.s7Dropbacks,
    dropbacks: fold.dropbacks,
  };
}
