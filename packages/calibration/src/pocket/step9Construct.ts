/**
 * ADR-089 STEP 9, PART 2 OF `proof:max-protect` (M.26 R80; AM-30 `readers.maxProtectConstruct`): on the same defense and
 * the same dice, a seven-man protection never leaves more rushers free at the snap than a five- or six-man one.
 *
 * PASS plays are captured from the golden games of both leagues (state, calls and seed), each with seven or more in the
 * protection as called. The seven-man call is the captured one with its check-release men and slide check removed (so no
 * man is kept in after the card) and its pickup pool reordered, linemen first and then the other men in the card's order
 * (a card's pool often ends in the uncovered center); the six- and five-man calls drop the last one or two men of that
 * pool, only while they are not linemen and are in no pairing. The pool is read in order, so every assignment and die of
 * the smaller protection is in the larger one. Each variant is replayed with `simulatePlay` on the captured state and seed, under Y0
 * and under the arm, which must leave the same men free (the help changes nobody who comes free). Free at the snap: a
 * rusher with no `pass_rush_rep`. A play whose pairings leave a man with no rusher (a windfall, appended after the pool)
 * is left out, as is one that ends before its first TICK.
 */
import type { MatchEventEnvelope, Position } from "@ff/contracts";
import {
  createMatchState,
  simulateGame,
  simulatePlay,
  type MatchGameState,
  type OffensivePlayCall,
  type PlayCaller,
  type PlayCalls,
  type Tunables,
} from "@ff/engine";
import { FROZEN_FOURTH_DOWN, FROZEN_TENDENCIES } from "../caller/frozenTendencies.js";
import { frozenCallerPair } from "../caller/frozen.js";
import { capturePlays, type CapturedPlay } from "../harness/playScope.js";
import { buildFixture } from "../harness/schedule.js";
import { goldenFixtures } from "./corpus.js";
import { GOLDEN_LEAGUES, type GoldenLeague } from "./golden.js";
import { playersOfSnapshot } from "./m6Contact.js";
import { STEP1_CALLER } from "./step1.js";
import { OFFENSIVE_LINE } from "./step9Fold.js";

export interface ConstructPlay {
  readonly play: CapturedPlay;
  readonly seed: string;
  readonly calls: PlayCalls;
  readonly positionOf: (id: string) => Position;
  /** The reordered pool's last men the smaller variants drop (0 to 2). */
  readonly droppable: number;
}

/** The men in the protection as called: pairing blockers, the pool and the linemen on the picture neither names. */
export function calledProtection(calls: PlayCalls, positionOf: (id: string) => Position): number {
  const listed = new Set<string>([...calls.offense.protection.map((p) => String(p.blocker)), ...(calls.offense.protectionScheme?.available ?? []).map(String)]);
  const unlisted = (calls.snap?.offense ?? []).filter((s) => !listed.has(String(s.player)) && OFFENSIVE_LINE.has(positionOf(String(s.player))));
  return listed.size + unlisted.length;
}

/** The pool as the construct orders it: the linemen first, then the other men, each in the card's order. */
export function orderedPool(calls: PlayCalls, positionOf: (id: string) => Position): NonNullable<OffensivePlayCall["protection"]>[number]["blocker"][] {
  const available = calls.offense.protectionScheme?.available ?? [];
  const line = available.filter((id) => OFFENSIVE_LINE.has(positionOf(String(id))));
  return [...line, ...available.filter((id) => !OFFENSIVE_LINE.has(positionOf(String(id))))];
}

/** The call with its check-release men and slide check removed, its pool ordered and its last `drop` men cut. */
export function protectionVariant(calls: PlayCalls, drop: number, positionOf: (id: string) => Position): PlayCalls {
  const scheme = calls.offense.protectionScheme;
  if (scheme === undefined) return calls;
  const available = orderedPool(calls, positionOf);
  const kept = drop === 0 ? available : available.slice(0, available.length - drop);
  const base = { available: kept, ...(scheme.center === undefined ? {} : { center: scheme.center }) };
  const offense: OffensivePlayCall = {
    ...calls.offense,
    protectionScheme: scheme.kind === "SLIDE" ? { kind: "SLIDE", slideSide: scheme.slideSide, ...base } : { kind: "MAN", ...base },
  };
  return { ...calls, offense };
}

/** How many of the pool's last men (at most 2) are not linemen and are in no pairing, keeping five in protection. */
export function droppableOf(calls: PlayCalls, positionOf: (id: string) => Position): number {
  const available = orderedPool(calls, positionOf).map(String);
  const paired = new Set(calls.offense.protection.map((p) => String(p.blocker)));
  const count = calledProtection(calls, positionOf);
  let k = 0;
  while (k < 2 && k < available.length && count - (k + 1) >= 5) {
    const id = available[available.length - 1 - k]!;
    if (paired.has(id) || OFFENSIVE_LINE.has(positionOf(id))) break;
    k += 1;
  }
  return k;
}

/** The golden games of one league played under `tunables`, each PASS play with seven or more in protection captured. */
export function captureMaxProtectPlays(league: GoldenLeague, tunables: Tunables, first?: number): readonly ConstructPlay[] {
  const { index, fixtures, seeds } = goldenFixtures(league);
  const games = first === undefined ? fixtures.length : Math.min(first, fixtures.length);
  const out: ConstructPlay[] = [];
  for (let i = 0; i < games; i += 1) {
    const fixture = fixtures[i]!;
    const seed = seeds[i]!;
    const built = buildFixture(index, fixture);
    const coordinates = { season: built.fixture.season, week: built.fixture.week, home: built.fixture.home, away: built.fixture.away };
    const pair = frozenCallerPair({ tendencies: FROZEN_TENDENCIES, fourthDown: FROZEN_FOURTH_DOWN, homeDepthChart: built.homeDepthChart, awayDepthChart: built.awayDepthChart, callerVersion: STEP1_CALLER });
    // The loop's own period and scores, which the situation term reads (`capturePlays` rebuilds no score).
    const situations: { readonly period: number; readonly offenseScore: number; readonly defenseScore: number }[] = [];
    const remember = (caller: PlayCaller): PlayCaller => ({
      ...caller,
      name: caller.name,
      callOffense(request, rng) {
        situations.push({ period: request.situation.period, offenseScore: request.situation.offenseScore, defenseScore: request.situation.defenseScore });
        return caller.callOffense(request, rng);
      },
      callDefense: (request, rng) => caller.callDefense(request, rng),
      ...(caller.cadence === undefined ? {} : { cadence: ((request, rng) => caller.cadence?.(request, rng) ?? "NORMAL") satisfies NonNullable<PlayCaller["cadence"]> }),
      ...(caller.lineUp === undefined ? {} : { lineUp: ((request, rng) => caller.lineUp?.(request, rng)) satisfies NonNullable<PlayCaller["lineUp"]> }),
      decideFourthDown: (request) => caller.decideFourthDown(request),
      decideCoinToss: (request) => caller.decideCoinToss(request),
    });
    const capture = capturePlays({ home: remember(pair.home), away: remember(pair.away) }, { coordinates, at: built.at });
    const state = createMatchState(coordinates, built.snapshot, tunables);
    const result = simulateGame(state, { coordinates, snapshot: built.snapshot, callers: { home: capture.home, away: capture.away } }, seed, tunables);
    const players = playersOfSnapshot(built.snapshot);
    const positionOf = (id: string): Position => players.get(id)!.bio.position;
    for (const play of capture.finish(result.events)) {
      if (play.calls.offense.kind === "RUN") continue;
      const calls = play.calls as PlayCalls;
      if (calls.defense.rush.length === 0 || calledProtection(calls, positionOf) < 7) continue;
      const stateOfPlay = { ...play.state, ...situations[play.ordinal]! } as MatchGameState;
      out.push({ play: { ...play, state: stateOfPlay }, seed, calls, positionOf, droppable: droppableOf(calls, positionOf) });
    }
  }
  return out;
}

export interface ReplayedSnap {
  /** The rushers with no `pass_rush_rep`, sorted. */
  readonly free: readonly string[];
  readonly windfall: boolean;
  readonly ticked: boolean;
  /** Help pairs `PLAY_START.offense.help` names. */
  readonly helps: number;
}

export function replayedSnapOf(events: readonly MatchEventEnvelope[]): ReplayedSnap {
  let rush: readonly string[] = [];
  let windfall = false;
  let ticked = false;
  let helps = 0;
  const blocked = new Set<string>();
  for (const { event } of events) {
    if (event.type === "PLAY_START") {
      const p = event.payload as { readonly defense?: { readonly rush?: readonly { readonly rusher: string }[] }; readonly offense?: { readonly unblockedProtectors?: readonly string[]; readonly help?: readonly unknown[] } };
      rush = (p.defense?.rush ?? []).map((r) => String(r.rusher));
      windfall = (p.offense?.unblockedProtectors ?? []).length > 0;
      helps = p.offense?.help?.length ?? 0;
    } else if (event.type === "TICK") ticked = true;
    else if (event.type === "CHECK" && event.payload.checkKind === "pass_rush_rep") blocked.add(String(event.payload.actors[0]));
  }
  return { free: rush.filter((r) => !blocked.has(r)).sort(), windfall, ticked, helps };
}

export interface MaxProtectConstruct {
  /** Seven-man calls compared with a smaller one, by the smaller one's size. */
  plays: number;
  againstSix: number;
  againstFive: number;
  /** Compared plays on which the arm's seven-man call helps somebody (the proof is not of an idle block). */
  withHelp: number;
  skipped: { windfall: number; noTick: number; noDroppable: number };
  /** Replays where the seven-man call left more rushers free than a smaller one. */
  moreFree: number;
  /** Replays where the arm left a different set free than Y0 on the same call. */
  helpMovedFree: number;
  problems: string[];
}

export const emptyConstruct = (): MaxProtectConstruct => ({
  plays: 0, againstSix: 0, againstFive: 0, withHelp: 0, skipped: { windfall: 0, noTick: 0, noDroppable: 0 }, moreFree: 0, helpMovedFree: 0, problems: [],
});

const PROBLEM_LIMIT = 10;

/** One captured play into the construct's counts. */
export function constructPlay(out: MaxProtectConstruct, c: ConstructPlay, base: Tunables, arm: Tunables): void {
  if (c.droppable === 0) {
    out.skipped.noDroppable += 1;
    return;
  }
  const replay = (calls: PlayCalls, tunables: Tunables): ReplayedSnap => replayedSnapOf(simulatePlay(c.play.state, calls, c.seed, tunables).events);
  const variants = Array.from({ length: c.droppable + 1 }, (_, drop) => {
    const calls = protectionVariant(c.calls, drop, c.positionOf);
    return { drop, y0: replay(calls, base), arm: replay(calls, arm) };
  });
  if (variants.some((v) => v.y0.windfall || v.arm.windfall)) {
    out.skipped.windfall += 1;
    return;
  }
  if (variants.some((v) => !v.y0.ticked || !v.arm.ticked)) {
    out.skipped.noTick += 1;
    return;
  }
  const note = (what: string): void => {
    if (out.problems.length < PROBLEM_LIMIT) out.problems.push(`${c.seed} play ${String(c.play.playNumber)}: ${what}`);
  };
  out.plays += 1;
  const seven = variants[0]!;
  if (seven.arm.helps > 0) out.withHelp += 1;
  for (const v of variants) {
    if (v.arm.free.join(",") !== v.y0.free.join(",")) {
      out.helpMovedFree += 1;
      note(`the arm leaves ${v.arm.free.join(" ") || "nobody"} free, Y0 ${v.y0.free.join(" ") || "nobody"} (pool cut by ${String(v.drop)})`);
    }
    if (v.drop === 0) continue;
    if (v.drop === 1) out.againstSix += 1;
    else out.againstFive += 1;
    if (seven.arm.free.length > v.arm.free.length) {
      out.moreFree += 1;
      note(`seven leave ${String(seven.arm.free.length)} free, the pool cut by ${String(v.drop)} leaves ${String(v.arm.free.length)}`);
    }
  }
}

/** The construct for one arm over both leagues' golden games (`first` cuts the corpus, tests only). */
export function runMaxProtectConstruct(
  base: Tunables,
  arms: Readonly<Record<string, Tunables>>,
  o: { readonly first?: number; readonly log?: (line: string) => void } = {},
): Record<string, MaxProtectConstruct> {
  const out: Record<string, MaxProtectConstruct> = Object.fromEntries(Object.keys(arms).map((id) => [id, emptyConstruct()]));
  for (const league of GOLDEN_LEAGUES) {
    const plays = captureMaxProtectPlays(league, base, o.first);
    o.log?.(`pocket step 9 construct: ${league}: ${String(plays.length)} plays with seven or more in protection`);
    for (const [id, tunables] of Object.entries(arms)) for (const p of plays) constructPlay(out[id]!, p, base, tunables);
  }
  return out;
}
