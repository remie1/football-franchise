/**
 * THE NEVER-FINDS-A-RECEIVER BENCH (ADR-089 step 7; step-7 plan §3.2 K1, §5.2; AM-20 `bench`; TECH:113,
 * TECH:74).
 *
 * One free rusher, interior or edge, against a quarterback none of whose reads ever finds a receiver,
 * throwaways allowed: TECH:113's bench ("against a QB who never finds a receiver (throwaways allowed),
 * the free rusher's alignment decides everything"), on step 6's and step 7's trees. It replays captured
 * dropbacks with `simulatePlay` (ADR-012 items 1 and 2: the entry point, and the types to build its
 * input), the one-threat bench's pattern (`oneThreatBench.ts`):
 *
 *  - **The capture** (`captureNoReceiverPlays`; CHOSEN): the flat league's games of one seed set
 *    (`flatBaselineFixtures`), every rating 60, in corpus order, each played once on step 6's clean
 *    bench (`cleanBenchTunablesS6` with every outs part, arm HB0's tree) under the frozen caller (v7),
 *    keeping each PASS play whose call can be rebuilt until `NO_RECEIVER_PLAYS` are kept. A `pocket-1`
 *    tree plays nothing at the line, so no captured state carries a stem or the sideline's records,
 *    and every captured call carries the snap picture the free-run block needs (`PlayCalls.snap`,
 *    ADR-090 S5), drawn as that block's picture dial names it.
 *  - **The call** (`noReceiverCalls`): the one-threat bench's rebuild (`oneThreatCalls`: no stunt and
 *    no stem, no back in protection, the rush the protection's count plus one, the shown rush the
 *    played one), the extra man's alignment set to the bench's (INTERIOR or EDGE, so every look and
 *    every appeal reads the alignment the card declares), and the captured snap picture kept.
 *  - **The tunables** (`noReceiverBenchTunables`): the tree's leaves (Half and Follows, then the 5a
 *    fit's three deltas) on `DEFAULT_TUNABLES`; the one-threat bench's leaves at `NO_RECEIVER_SECONDS`
 *    (the clean bench's four, `blitzPickup.freeRunnerArrivalSeconds` at X and every path offset 0);
 *    and both openness caps at 0 (`route.maxOpenness`, which every read's perceived and effective
 *    openness is clamped to, and `scramble.maxOpenness`), so no read ever sees a man open and no throw
 *    is made but a throwaway. Then the tree's overlay with the clean bench's free-run and late-block
 *    clocks (get-offs and engage at 50 s, past the play's last tick) and the free-run clock's origins
 *    narrowed to BLOWN_UP and LOOPER_FREE, so the man nobody touched keeps the table's time, X exactly
 *    (a free runner the clock does not time carries no `distanceYards`); through `withOverlay` under
 *    the tree's rules name, with must act per rusher.
 *  - **The two passers** (`BENCH_PASSERS`; CHOSEN, critique 1 item 4): FLAT, the flat league's 60
 *    everywhere; and POISED, TECH:74's "+ poise, awareness 90" row with the rows above it carried:
 *    accuracy, armStrength, touch, mobility, improvisation, poise and awareness 90 for the play's
 *    quarterback, every other rating 60. TECH:74 measured 48.20% interior and 1.17% edge sacked for
 *    him (MEASURED there: default tunables, one unblocked rusher at 1.5 s, N 3,000 each).
 *  - **The check** (`exact`): a replay is exact when every RUSH_THREAT is the extra man's, UNBLOCKED,
 *    not timed by the free-run clock, and his first is at the bench's alignment with `etaTick` X; the
 *    rows count the others apart. Beside it each replay states the reads that saw anyone open
 *    (`QB_READ.effectiveOpenness` above 0) and any THROW, both of which the construction makes none.
 *  - **The rows** (`noReceiverRows`), by alignment: sacks (a failed scramble the scoring marker scores
 *    as a sack included, as `readDropback` reads it), hits (`QB_HIT`), throwaways, scrambles, the
 *    pressured share and the decision mix, with his time left at the snap (his first `etaTick`, the
 *    snap at tick 0) printed beside (AM-20 `bench`).
 *
 * The four bench arms (JB0, JBH, JBP and JBPH) are `arms.ts`'s, built on these tunables by
 * `buildStep7Arm`; nothing plays one before step 7's gate opens (`step7.ts`, plan §10.3). The bench is
 * not re-played at the second grading: its rusher is free, so the block clock cannot act there (AM-18,
 * INFERRED).
 */
import { setAttr, type MatchEventEnvelope, type RushAlignment } from "@ff/contracts";
import {
  DEFAULT_TUNABLES,
  applyTunablePatch,
  createMatchState,
  simulateGame,
  simulatePlay,
  type DefensivePlayCall,
  type MatchGameState,
  type PlayCalls,
  type Tunables,
} from "@ff/engine";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../caller/frozenTendencies.js";
import { frozenCallerPair } from "../caller/frozen.js";
import { capturePlays } from "../harness/playScope.js";
import { buildFixture, type GameFixture } from "../harness/schedule.js";
import type { LeagueIndex } from "../league/snapshot.js";
import { flatBaselineFixtures, type SeedSet } from "./corpus.js";
import { registryAttr } from "./freeRun.js";
import { CLEAN_BENCH_S3_SECONDS, cleanBenchTunablesS6, oneThreatCalls, oneThreatTunables, type CleanBenchPlay, type OneThreatCall } from "./oneThreatBench.js";
import {
  EngineRulesError,
  OUTS_PARTS,
  POCKET_1_S2_FORCING,
  POCKET_1_S2_LEAVES,
  POCKET_1_S5A_LEAVES,
  POCKET_1_S6_RULES,
  POCKET_1_S7_RULES,
  step7OverlayWith,
  withOverlay,
  type FreeRunOrigin,
  type Step7Blocks,
} from "./rules.js";
import { playsOf, readDropback, severity, worstStatus } from "./throwClass.js";

/** The free rusher's arrival, in seconds from the snap (CHOSEN: TECH's isolated cases use 1.5; critique 3 item 14). */
export const NO_RECEIVER_SECONDS = 1.5;

/** Plays a seed set, each replayed under both alignments (CHOSEN, AM-20 `bench`; TECH:113's N 1,500). */
export const NO_RECEIVER_PLAYS = 1500;

/** The free rusher's two alignments, interior first (TECH:113's two rows). */
export const BENCH_ALIGNMENTS = Object.freeze(["INTERIOR", "EDGE"] as const satisfies readonly RushAlignment[]);
export type BenchAlignment = (typeof BENCH_ALIGNMENTS)[number];

/** The bench's two passers: the flat league's 60 everywhere, and TECH:74's poised quarterback. */
export const BENCH_PASSERS = Object.freeze(["FLAT", "POISED"] as const);
export type BenchPasser = (typeof BENCH_PASSERS)[number];

/**
 * The poised passer's ratings, by registry id (TECH:74's rows "+ accuracy, arm, touch 90", "+ mobility,
 * improvisation 90" and "+ poise, awareness 90", carried in that order), each set to
 * `POISED_PASSER_RATING`; every other rating is the flat league's 60.
 */
export const POISED_PASSER_ATTRS = Object.freeze(["accuracy", "armStrength", "touch", "mobility", "improvisation", "poise", "awareness"] as const);
export const POISED_PASSER_RATING = 90;

/** The free-run clock's origins on the bench: the men somebody touched or a stunt freed, never the man nobody touched. */
export const NO_RECEIVER_CLOCK_ORIGINS: readonly FreeRunOrigin[] = Object.freeze(["BLOWN_UP", "LOOPER_FREE"] as const);

const EVIDENCE = "ADR-089 step 7, the never-finds-a-receiver bench (step-7 plan §3.2 K1, §5.2; AM-20 bench; TECH:113). In memory only; the engine's tunables file is not written.";

// --- the tunables ----------------------------------------------------------------------------------

/**
 * The bench's tunables on a tree's blocks (see the header): `rules` is `pocket-1.s6` for H0's parts
 * (JBH, JBPH: `blocks` with step 6's outs block and no sight) and `pocket-1.s7` for J0's (JB0, JBP).
 * Refused while the 5a fit is not recorded (the tree's deltas are the fit's). Built through
 * `withOverlay`, never patched after; `checkStamp` refuses a tree whose leaves wait on a petition
 * that is out, before any game.
 */
export function noReceiverBenchTunables(rules: typeof POCKET_1_S6_RULES | typeof POCKET_1_S7_RULES, blocks: Step7Blocks): Tunables {
  const fitted = POCKET_1_S5A_LEAVES;
  if (fitted === undefined) throw new EngineRulesError("noReceiverBenchTunables: the bench is played on step 6's and step 7's trees, whose deltas are the 5a fit's, and the fit is not recorded (POCKET_1_S5A_LEAVES)");
  if (rules === POCKET_1_S6_RULES && (blocks.sight !== undefined || blocks.feel !== undefined)) {
    throw new EngineRulesError(`noReceiverBenchTunables: ${POCKET_1_S6_RULES} carries no sight or feel block; a tree with either is ${POCKET_1_S7_RULES}'s`);
  }
  let base = oneThreatTunables(NO_RECEIVER_SECONDS, [...POCKET_1_S2_LEAVES, ...fitted].reduce(applyTunablePatch, DEFAULT_TUNABLES));
  base = applyTunablePatch(base, { tunableId: "route.maxOpenness", currentValue: base.route.maxOpenness, proposedValue: 0, evidence: EVIDENCE, expectedEffect: "no read ever sees a man open" });
  base = applyTunablePatch(base, { tunableId: "scramble.maxOpenness", currentValue: base.scramble.maxOpenness, proposedValue: 0, evidence: EVIDENCE, expectedEffect: "nobody comes open on the run either" });
  const overlay = step7OverlayWith(blocks);
  const freeRun = overlay.blitzPickup?.freeRun;
  const lateBlock = overlay.blitzPickup?.lateBlock;
  if (freeRun === undefined || lateBlock === undefined) throw new Error("noReceiverBenchTunables: the tree's overlay carries no free-run clock or late block");
  return withOverlay(
    base,
    rules,
    {
      ...overlay,
      blitzPickup: {
        freeRun: { ...freeRun, getOffSeconds: CLEAN_BENCH_S3_SECONDS, movingGetOffSeconds: CLEAN_BENCH_S3_SECONDS, origins: [...NO_RECEIVER_CLOCK_ORIGINS] },
        lateBlock: { ...lateBlock, engageSeconds: CLEAN_BENCH_S3_SECONDS },
      },
    },
    POCKET_1_S2_FORCING,
  );
}

// --- the call and the passer -----------------------------------------------------------------------

export interface NoReceiverCall extends OneThreatCall {
  /** The extra man's alignment, as the rebuilt call declares it. */
  readonly alignment: BenchAlignment;
}

/**
 * A captured PASS play's calls rebuilt for the bench: `oneThreatCalls`' rebuild, the extra man's
 * alignment set to `alignment` (in the played and the shown rush alike), and the captured snap
 * picture kept; `undefined` if nobody rushed.
 */
export function noReceiverCalls(calls: PlayCalls, alignment: BenchAlignment): NoReceiverCall | undefined {
  if (!(BENCH_ALIGNMENTS as readonly string[]).includes(alignment)) throw new RangeError(`noReceiverCalls: no alignment ${String(alignment)} (${BENCH_ALIGNMENTS.join(", ")})`);
  const call = oneThreatCalls(calls);
  if (call === undefined) return undefined;
  const rush = call.calls.defense.rush.map((r) => (String(r.rusher) === call.extra ? { ...r, alignment } : r));
  const defense: DefensivePlayCall = { ...call.calls.defense, rush, shownRush: rush };
  const rebuilt: PlayCalls = { offense: call.calls.offense, defense, ...(calls.snap === undefined ? {} : { snap: calls.snap }) };
  return { ...call, calls: rebuilt, alignment };
}

/** The state with the play's quarterback as `passer`: the same state for FLAT; for POISED, his `POISED_PASSER_ATTRS` at 90 through the registry. */
export function withPasser(state: MatchGameState, passer: BenchPasser): MatchGameState {
  if (!(BENCH_PASSERS as readonly string[]).includes(passer)) throw new RangeError(`withPasser: no passer ${String(passer)} (${BENCH_PASSERS.join(", ")})`);
  if (passer === "FLAT") return state;
  const id = String(state.quarterback);
  const qb = state.players[id];
  if (qb === undefined) throw new Error(`withPasser: the play's quarterback ${id} is not among its players`);
  const values = POISED_PASSER_ATTRS.reduce((v, name) => setAttr(v, registryAttr(name), POISED_PASSER_RATING), qb.attributes.values);
  return { ...state, players: { ...state.players, [id]: { ...qb, attributes: { ...qb.attributes, values } } } };
}

// --- the capture -----------------------------------------------------------------------------------

/** The games a capture plays, in order: a league's index, its fixtures and each game's seed (`flatBaselineFixtures`' shape). */
export interface BenchGames {
  readonly index: LeagueIndex;
  readonly fixtures: readonly GameFixture[];
  readonly seeds: readonly string[];
}

/**
 * The bench's plays on seed set `set` (see the header): the flat league's games in corpus order, each
 * played once on step 6's clean bench under the frozen caller, keeping each PASS play whose call can
 * be rebuilt until `plays` are kept (`NO_RECEIVER_PLAYS` unless given; a test asks for a few).
 * Refused if the games run out first. `games` is a test's own fixture games (a two-team fixture, never
 * a league corpus: no step-7 arm is played on one before FL3's commit, plan §10.1 item 11); the
 * default is the flat league's games of seed set `set`.
 */
export function captureNoReceiverPlays(set: SeedSet, plays: number = NO_RECEIVER_PLAYS, games: BenchGames = flatBaselineFixtures(set)): readonly CleanBenchPlay[] {
  if (!Number.isInteger(plays) || plays < 1) throw new RangeError(`captureNoReceiverPlays: plays must be a whole number, at least 1 (got ${String(plays)})`);
  const { index, fixtures, seeds } = games;
  const tunables = cleanBenchTunablesS6(OUTS_PARTS);
  const out: CleanBenchPlay[] = [];
  for (let i = 0; i < fixtures.length && out.length < plays; i += 1) {
    const fixture = fixtures[i];
    const seed = seeds[i];
    if (fixture === undefined || seed === undefined) throw new Error(`captureNoReceiverPlays: no fixture or seed for game ${String(i)}`);
    const built = buildFixture(index, fixture);
    const coordinates = { season: built.fixture.season, week: built.fixture.week, home: built.fixture.home, away: built.fixture.away };
    const pair = frozenCallerPair({ tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, homeDepthChart: built.homeDepthChart, awayDepthChart: built.awayDepthChart });
    const capture = capturePlays(pair, { coordinates, at: built.at });
    const state = createMatchState(coordinates, built.snapshot, tunables);
    const result = simulateGame(state, { coordinates, snapshot: built.snapshot, callers: { home: capture.home, away: capture.away } }, seed, tunables);
    for (const play of capture.finish(result.events)) {
      if (out.length >= plays) break;
      if (play.calls.offense.kind === "RUN") continue;
      if (noReceiverCalls(play.calls as PlayCalls, "INTERIOR") === undefined) continue;
      out.push({ play, seed });
    }
  }
  if (out.length < plays) {
    const played = fixtures.length === 1 ? "1 game gives" : `${String(fixtures.length)} games give`;
    throw new Error(`captureNoReceiverPlays: ${played} ${String(out.length)} plays, not ${String(plays)} (seed set ${String(set)})`);
  }
  return out;
}

// --- one replay ------------------------------------------------------------------------------------

export interface NoReceiverFacts {
  /** Every RUSH_THREAT the replay published. */
  readonly threats: readonly { readonly rusher: string; readonly alignment: string; readonly origin: string; readonly etaTick: number; readonly onTheClock: boolean }[];
  /** Every threat the extra man's, UNBLOCKED and off the free-run clock; his first at the bench's alignment with `etaTick` X. */
  readonly exact: boolean;
  /** His time left at the snap: his first `etaTick` (the snap is tick 0); undefined with no threat. */
  readonly leftAtSnap: number | undefined;
  /** QB_READs that saw a man open (`effectiveOpenness` above 0): none by construction. */
  readonly readsFound: number;
  /** THROW events: none by construction (a throwaway is not one). */
  readonly thrown: number;
  readonly dropback: boolean;
  readonly sacked: boolean;
  /** Any `QB_HIT` on the play. */
  readonly hit: boolean;
  readonly throwaway: boolean;
  readonly scramble: boolean;
  readonly pressured: boolean;
  readonly decisions: readonly string[];
}

/** The bench's facts of one replay's stream, against its extra man, the bench's alignment and X. */
export function noReceiverFactsOf(events: readonly MatchEventEnvelope[], extra: string, alignment: BenchAlignment, x: number = NO_RECEIVER_SECONDS): NoReceiverFacts {
  const threats: { rusher: string; alignment: string; origin: string; etaTick: number; onTheClock: boolean }[] = [];
  let readsFound = 0;
  let thrown = 0;
  let hit = false;
  for (const { event } of events) {
    if (event.type === "RUSH_THREAT") {
      const t = event.payload;
      threats.push({ rusher: String(t.rusher), alignment: t.alignment, origin: t.origin, etaTick: t.etaTick, onTheClock: t.distanceYards !== undefined });
    } else if (event.type === "QB_READ") {
      if (event.payload.effectiveOpenness > 0) readsFound += 1;
    } else if (event.type === "THROW") thrown += 1;
    else if (event.type === "QB_HIT") hit = true;
  }
  const first = threats[0];
  const exact =
    first !== undefined &&
    first.alignment === alignment &&
    first.etaTick === x &&
    threats.every((t) => t.rusher === extra && t.origin === "UNBLOCKED" && !t.onTheClock);
  const play = playsOf(events)[0];
  const d = play === undefined ? undefined : readDropback(play);
  const common = { threats, exact, leftAtSnap: first?.etaTick, readsFound, thrown, hit };
  if (d === undefined) return { ...common, dropback: false, sacked: false, throwaway: false, scramble: false, pressured: false, decisions: [] };
  return {
    ...common,
    dropback: true,
    sacked: d.sacked,
    throwaway: d.throwawayTick !== undefined,
    scramble: d.scramble,
    pressured: severity(worstStatus(d)) > severity("CLEAN"),
    decisions: d.decisions.map((x2) => x2.choice),
  };
}

/** Replays one captured play on the bench: rebuilt for `alignment`, with `passer` at quarterback, on `tunables`. Undefined for a play that is not rebuilt. */
export function replayNoReceiver(
  p: CleanBenchPlay,
  alignment: BenchAlignment,
  passer: BenchPasser,
  tunables: Tunables,
): { readonly call: NoReceiverCall; readonly events: readonly MatchEventEnvelope[]; readonly facts: NoReceiverFacts } | undefined {
  if (p.play.calls.offense.kind === "RUN") return undefined;
  const call = noReceiverCalls(p.play.calls as PlayCalls, alignment);
  if (call === undefined) return undefined;
  const { events } = simulatePlay(withPasser(p.play.state, passer), call.calls, p.seed, tunables);
  return { call, events, facts: noReceiverFactsOf(events, call.extra, alignment) };
}

// --- the rows --------------------------------------------------------------------------------------

export interface NoReceiverRow {
  readonly alignment: BenchAlignment;
  readonly passer: BenchPasser;
  /** Replays that are dropbacks: the rows' denominator. */
  readonly plays: number;
  /** Plays not rebuilt or not a dropback. */
  readonly skipped: number;
  readonly notExact: number;
  /** Plays with a read that saw a man open, and plays with a THROW: 0 and 0 by construction. */
  readonly readsFound: number;
  readonly thrown: number;
  /** His mean time left at the snap, in seconds (X on an exact bench). */
  readonly leftAtSnapMean: number;
  readonly sacksPct: number;
  readonly hitsPct: number;
  readonly throwawaysPct: number;
  readonly scramblesPct: number;
  readonly pressuredPct: number;
  readonly decisionMix: Readonly<Record<string, number>>;
  readonly lastDecisionMix: Readonly<Record<string, number>>;
}

/** The bench's rows for one tree and one passer: every play under each alignment, interior first. */
export function noReceiverRows(plays: readonly CleanBenchPlay[], passer: BenchPasser, tunables: Tunables): readonly NoReceiverRow[] {
  return BENCH_ALIGNMENTS.map((alignment) => {
    let n = 0;
    let skipped = 0;
    let notExact = 0;
    let readsFound = 0;
    let thrown = 0;
    let leftSum = 0;
    let left = 0;
    let sacks = 0;
    let hits = 0;
    let throwaways = 0;
    let scrambles = 0;
    let pressured = 0;
    const mix: Record<string, number> = {};
    const lastMix: Record<string, number> = {};
    for (const p of plays) {
      const r = replayNoReceiver(p, alignment, passer, tunables);
      if (r === undefined || !r.facts.dropback) {
        skipped += 1;
        continue;
      }
      n += 1;
      const f = r.facts;
      if (!f.exact) notExact += 1;
      if (f.readsFound > 0) readsFound += 1;
      if (f.thrown > 0) thrown += 1;
      if (f.leftAtSnap !== undefined) {
        leftSum += f.leftAtSnap;
        left += 1;
      }
      if (f.sacked) sacks += 1;
      if (f.hit) hits += 1;
      if (f.throwaway) throwaways += 1;
      if (f.scramble) scrambles += 1;
      if (f.pressured) pressured += 1;
      for (const c of f.decisions) mix[c] = (mix[c] ?? 0) + 1;
      const last = f.decisions[f.decisions.length - 1] ?? "NONE";
      lastMix[last] = (lastMix[last] ?? 0) + 1;
    }
    const pct = (k: number): number => (n === 0 ? 0 : Number(((100 * k) / n).toFixed(2)));
    return {
      alignment,
      passer,
      plays: n,
      skipped,
      notExact,
      readsFound,
      thrown,
      leftAtSnapMean: left === 0 ? 0 : Number((leftSum / left).toFixed(4)),
      sacksPct: pct(sacks),
      hitsPct: pct(hits),
      throwawaysPct: pct(throwaways),
      scramblesPct: pct(scrambles),
      pressuredPct: pct(pressured),
      decisionMix: mix,
      lastDecisionMix: lastMix,
    };
  });
}
