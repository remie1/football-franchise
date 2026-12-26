/**
 * ADR-089 §4.9, step 8a, the two situation fixes (`game.situationFixes`): the two-minute flag only at the
 * end of a half, and goal-to-go distance, each behind its own leaf, `pocket-1` only; the period, the score
 * and the flag on the play state; the flag on `PLAY_START.situation`.
 *
 * The game loop's plays pass through a mock of `sim/play.js` that records every play state and, when a
 * test asks, rewrites one snap's outcome (an interception returned inside the 10, a first down at the 5),
 * so the loop's own paths are reached without hunting for a seed that produces them.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchEventEnvelope } from "@ff/contracts";
import { simulateGame } from "../src/game/simulateGame.js";
import type { DecisionSituation, GameInputs, MatchState, PlayCaller } from "../src/game/types.js";
import { applyPlayOutcome } from "../src/sim/outcome.js";
import type { PlayOutcome } from "../src/sim/outcome.js";
import { simulatePlay } from "../src/sim/play.js";
import { PocketRulesError, pocketRulesOf, playsLegacyRules, playsTodaysLine } from "../src/sim/pocketRules.js";
import { firstDownDistance, twoMinuteAt } from "../src/sim/situation.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { JudgmentTunables, Tunables } from "../src/tunables.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildRunScenario, buildScenario } from "./fixtures.js";
import { buildGameFixture } from "./gameFixtures.js";
import { L5_TUNABLES } from "./pocketTunables.js";
import { placesTree } from "./placesFixtures.js";
import { pictureWithBlockersFor } from "./snapFixtures.js";

const loop = vi.hoisted(() => ({
  states: [] as unknown[],
  /** The outcome to play in place of a snap's own, by the snap's index in the game; `down` overrides the next down. */
  force: undefined as undefined | ((state: unknown, snap: number) => { yards: number; turnover: boolean; down?: number } | undefined),
}));

vi.mock("../src/sim/play.js", async (original) => {
  const actual = await original<typeof import("../src/sim/play.js")>();
  const outcomes = await import("../src/sim/outcome.js");
  return {
    ...actual,
    simulatePlay: (...args: Parameters<typeof actual.simulatePlay>) => {
      const [state, , , tunables] = args;
      const played = actual.simulatePlay(...args);
      const snap = loop.states.push(state) - 1;
      const forced = loop.force?.(state, snap);
      if (forced === undefined) return played;
      const outcome = { yards: forced.yards, turnover: forced.turnover, clockRunoff: 6 };
      const events = played.events.map((e) =>
        e.event.type === "PLAY_RESULT"
          ? { ...e, event: { ...e.event, payload: { ...e.event.payload, ...outcome, score: undefined } } }
          : e,
      ) as typeof played.events;
      const next = outcomes.applyPlayOutcome(tunables!, state, outcome, played.newState.nextEventSeq);
      return { events, newState: forced.down === undefined ? next : { ...next, down: forced.down } };
    },
  };
});

beforeEach(() => {
  loop.states.length = 0;
  loop.force = undefined;
});

interface Leaves {
  readonly twoMinuteOnHalves: boolean;
  readonly goalToGo: boolean;
}
const BOTH: Leaves = { twoMinuteOnHalves: true, goalToGo: true };
const FLAG: Leaves = { twoMinuteOnHalves: true, goalToGo: false };
const GOAL: Leaves = { twoMinuteOnHalves: false, goalToGo: true };
const NEITHER: Leaves = { twoMinuteOnHalves: false, goalToGo: false };

function fixed(block: unknown, base: Tunables = L5_TUNABLES): Tunables {
  return { ...base, game: { ...base.game, situationFixes: block } } as unknown as Tunables;
}

interface Situation {
  readonly down: number;
  readonly distance: number;
  readonly ballOn: number;
  readonly clockSeconds: number;
  readonly twoMinute?: boolean;
}

interface Snap {
  readonly period: number;
  readonly situation: Situation;
  readonly kind: string;
}

function snapsOf(events: readonly MatchEventEnvelope[]): Snap[] {
  const snaps: Snap[] = [];
  let period = 0;
  for (const { event } of events) {
    if (event.type === "PERIOD_START") period = event.payload.period;
    if (event.type === "PLAY_START") {
      const root = event.payload as { kind: string; situation: Situation };
      snaps.push({ period, situation: root.situation, kind: root.kind });
    }
  }
  return snaps;
}

/** A game whose two callers record the situation they are asked to call each snap in. */
function play(tunables: Tunables, seed: string, options: { state?: Partial<MatchState>; inputs?: (i: GameInputs) => GameInputs } = {}) {
  loop.states.length = 0;
  const f = buildGameFixture({ seed });
  const given: DecisionSituation[] = [];
  const recording = (caller: PlayCaller): PlayCaller => ({
    ...caller,
    callOffense(request, rng) {
      given.push(request.situation);
      return caller.callOffense(request, rng);
    },
  });
  const inputs = options.inputs?.(f.inputs) ?? f.inputs;
  const callers = { home: recording(inputs.callers.home), away: recording(inputs.callers.away) };
  const state = { ...f.state, ...options.state };
  const result = simulateGame(state, { ...inputs, callers }, f.seed, tunables);
  return { events: result.events, snaps: snapsOf(result.events), given, states: [...loop.states] as MatchGameState[] };
}

const SEEDS = ["s8a-1", "s8a-2", "s8a-3", "s8a-4", "s8a-5", "s8a-6"] as const;
const G = DEFAULT_TUNABLES.game;
const halfEnd = (period: number): boolean => period === 2 || period >= 4;

describe("8a the two readers", () => {
  it("twoMinuteAt: every period without the fix, only a half's last period with it", () => {
    for (const period of [1, 2, 3, 4, 5, 6]) {
      for (const clock of [0, 1, 119, 120, 121, 900]) {
        const today = clock <= 120;
        expect(twoMinuteAt(DEFAULT_TUNABLES, period, clock)).toBe(today);
        expect(twoMinuteAt(fixed(GOAL), period, clock)).toBe(today);
        expect(twoMinuteAt(fixed(FLAG), period, clock)).toBe(today && halfEnd(period));
      }
    }
  });

  it("firstDownDistance: 10 without the fix; the yards to the goal line under 10 with it, never under 1", () => {
    for (const ballOn of [25, 89, 90, 91, 95, 99, 100]) {
      expect(firstDownDistance(DEFAULT_TUNABLES, ballOn, 10)).toBe(10);
      expect(firstDownDistance(fixed(FLAG), ballOn, 10)).toBe(10);
      expect(firstDownDistance(fixed(GOAL), ballOn, 10)).toBe(Math.max(1, Math.min(10, 100 - ballOn)));
    }
  });
});

describe("8a the play outcome", () => {
  const state = (over: Partial<MatchGameState>): MatchGameState => ({
    ...buildScenario().state,
    down: 2,
    distance: 10,
    period: 3,
    offenseScore: 14,
    defenseScore: 3,
    twoMinute: true,
    ...over,
  });
  const apply = (tunables: Tunables, s: MatchGameState, outcome: Partial<PlayOutcome>) =>
    applyPlayOutcome(tunables, s, { yards: 0, turnover: false, clockRunoff: 5, ...outcome }, 9);

  it("a first down gained at the opponent's 5 is first and goal at 5", () => {
    expect(apply(fixed(GOAL), state({ ballOn: 80 }), { yards: 15 })).toMatchObject({ down: 1, distance: 5, ballOn: 95 });
    expect(apply(fixed(FLAG), state({ ballOn: 80 }), { yards: 15 })).toMatchObject({ down: 1, distance: 10 });
    expect(apply(L5_TUNABLES, state({ ballOn: 80 }), { yards: 15 })).toMatchObject({ down: 1, distance: 10 });
  });

  it("a first down outside the 10 is still 10", () => {
    expect(apply(fixed(BOTH), state({ ballOn: 40 }), { yards: 15 })).toMatchObject({ down: 1, distance: 10, ballOn: 55 });
    expect(apply(fixed(BOTH), state({ ballOn: 75 }), { yards: 15 })).toMatchObject({ distance: 10, ballOn: 90 });
  });

  it("an interception returned inside the 10 gives first and goal at the yards to the goal line", () => {
    // Thrown from his own 30 and brought back to the 4 yards from the goal line he defends.
    const next = apply(fixed(GOAL), state({ ballOn: 30 }), { yards: -26, turnover: true });
    expect(next).toMatchObject({ ballOn: 96, down: 1, distance: 4 });
    expect(apply(L5_TUNABLES, state({ ballOn: 30 }), { yards: -26, turnover: true })).toMatchObject({ distance: 10 });
  });

  it("leaves a series' own distance as it was", () => {
    expect(apply(fixed(BOTH), state({ ballOn: 92, distance: 8 }), { yards: 3 })).toMatchObject({ down: 3, distance: 5 });
    expect(apply(fixed(BOTH), state({ ballOn: 92, distance: 8 }), { yards: -6 })).toMatchObject({ down: 3, distance: 14 });
  });

  it("never carries the period, the score or the flag into the next state", () => {
    for (const outcome of [{ yards: 4 }, { yards: -2, turnover: true }]) {
      const next = apply(fixed(BOTH), state({ ballOn: 50 }), outcome);
      for (const key of ["period", "offenseScore", "defenseScore", "twoMinute"]) expect(key in next, key).toBe(false);
    }
  });
});

describe("8a the game loop's own first downs", () => {
  it("an interception returned inside the 10 starts the drive first and goal, with the sides' scores swapped", () => {
    // The first snap from scrimmage is thrown away to the other side and brought back to their 96.
    loop.force = (s, snap) => (snap === 0 ? { yards: 4 - (s as MatchGameState).ballOn, turnover: true } : undefined);
    const on = play(fixed(BOTH), "s8a-int", { state: {} });
    expect(on.snaps[1]!.situation).toMatchObject({ down: 1, distance: 4, ballOn: 96 });
    expect(on.states[1]!.offenseTeam).toBe(on.states[0]!.defenseTeam);
    expect(on.events.some((e) => e.event.type === "DRIVE_START" && e.event.payload.cause === "INTERCEPTION")).toBe(true);
    const off = play(L5_TUNABLES, "s8a-int");
    expect(off.snaps[1]!.situation).toMatchObject({ down: 1, distance: 10, ballOn: 96 });
  });

  it("a turnover on downs inside the other side's 10 does the same", () => {
    loop.force = (s, snap) => (snap === 0 ? { yards: 3 - (s as MatchGameState).ballOn, turnover: false, down: 5 } : undefined);
    const on = play(fixed(GOAL), "s8a-downs");
    expect(on.snaps[1]!.situation).toMatchObject({ down: 1, distance: 3, ballOn: 97 });
    expect(play(L5_TUNABLES, "s8a-downs").snaps[1]!.situation).toMatchObject({ down: 1, distance: 10, ballOn: 97 });
  });

  it("a first down gained at the 5 is snapped as first and goal at 5", () => {
    loop.force = (s, snap) => (snap === 0 ? { yards: 95 - (s as MatchGameState).ballOn, turnover: false } : undefined);
    expect(play(fixed(GOAL), "s8a-first").snaps[1]!.situation).toMatchObject({ down: 1, distance: 5, ballOn: 95 });
  });

  it("over whole games, no snap's distance is above the yards to the goal line with the fix, and some are without it", () => {
    let beyond = 0;
    for (const seed of SEEDS) {
      for (const { situation } of play(fixed(GOAL), seed).snaps) {
        expect(situation.distance).toBeLessThanOrEqual(100 - situation.ballOn);
      }
      beyond += play(L5_TUNABLES, seed).snaps.filter((s) => s.situation.distance > 100 - s.situation.ballOn).length;
    }
    expect(beyond).toBeGreaterThan(0);
  });
});

/** The huddle each running-clock scrimmage snap was charged, between two snaps of one period with nothing else between. */
function huddles(events: readonly MatchEventEnvelope[]): { period: number; before: number; charged: number }[] {
  const out: { period: number; before: number; charged: number }[] = [];
  let period = 0;
  let left: number | undefined;
  let snapClock = 0;
  for (const { event } of events) {
    if (event.type === "PERIOD_START") period = event.payload.period;
    if (["PERIOD_START", "KICKOFF", "PUNT", "PLACEKICK"].includes(event.type)) left = undefined;
    if (event.type === "PLAY_START") {
      snapClock = (event.payload as { situation: Situation }).situation.clockSeconds;
      if (left !== undefined) out.push({ period, before: left, charged: left - snapClock });
    }
    if (event.type === "PLAY_RESULT") left = Math.max(0, snapClock - event.payload.clockRunoff);
  }
  return out;
}

describe("8a the two-minute flag through whole games", () => {
  for (const [name, tunables, onHalves] of [
    ["both fixes", fixed(BOTH), true],
    ["the flag alone", fixed(FLAG), true],
    ["goal-to-go alone", fixed(GOAL), false],
    ["neither leaf", fixed(NEITHER), false],
  ] as const) {
    it(`${name}: published on every snap, equal to the callers' flag, and the huddle follows it`, () => {
      const seen = { earlyTrue: 0, earlyFast: 0, lateTrue: 0, lateFast: 0, earlyWindow: 0, pass: 0, run: 0 };
      for (const seed of SEEDS) {
        const game = play(tunables, seed);
        expect(game.snaps.map((s) => s.situation.twoMinute)).toEqual(game.given.map((s) => s.twoMinute));
        for (const [i, snap] of game.snaps.entries()) {
          const window = snap.situation.clockSeconds <= G.twoMinuteSeconds;
          const expected = window && (!onHalves || halfEnd(snap.period));
          expect(snap.situation.twoMinute, `${seed} snap ${i}`).toBe(expected);
          expect(Object.keys(snap.situation).at(-1)).toBe("twoMinute");
          if (window && !halfEnd(snap.period)) seen.earlyWindow += 1;
          if (expected) seen[halfEnd(snap.period) ? "lateTrue" : "earlyTrue"] += 1;
          seen[snap.kind === "RUN_PLAY_V1" ? "run" : "pass"] += 1;
          expect(game.states[i]).toMatchObject({
            period: game.given[i]!.period,
            offenseScore: game.given[i]!.offenseScore,
            defenseScore: game.given[i]!.defenseScore,
            twoMinute: game.given[i]!.twoMinute,
          });
        }
        for (const h of huddles(game.events)) {
          if (h.charged === 0) continue;
          const fast = h.before <= G.twoMinuteSeconds && (!onHalves || halfEnd(h.period));
          const seconds = fast ? G.twoMinuteHuddleSeconds : G.huddleSeconds;
          expect(h.charged, `${seed} period ${h.period} at ${h.before}`).toBe(Math.min(h.before, seconds));
          if (fast) seen[halfEnd(h.period) ? "lateFast" : "earlyFast"] += 1;
        }
      }
      expect(seen.earlyWindow).toBeGreaterThan(0);
      expect(seen.lateTrue).toBeGreaterThan(0);
      expect(seen.lateFast).toBeGreaterThan(0);
      expect(seen.pass).toBeGreaterThan(0);
      expect(seen.run).toBeGreaterThan(0);
      if (onHalves) expect(seen.earlyTrue + seen.earlyFast).toBe(0);
      else {
        expect(seen.earlyTrue).toBeGreaterThan(0);
        expect(seen.earlyFast).toBeGreaterThan(0);
      }
    });
  }

  it("is up in overtime too", () => {
    const tunables = fixed(FLAG);
    const short = { ...tunables, game: { ...tunables.game, overtimeSeconds: 100 } } as unknown as Tunables;
    const game = play(short, "s8a-ot", {
      state: { phase: "SCRIMMAGE", period: 4, clockSeconds: 0, score: { home: 7, away: 7 } },
    });
    const overtime = game.snaps.filter((s) => s.period > 4);
    expect(overtime.length).toBeGreaterThan(0);
    for (const snap of overtime) expect(snap.situation.twoMinute).toBe(true);
  });
});

describe("8a the switch", () => {
  it("absent: no flag on PLAY_START and none of the fields on the state, under legacy and pocket-1 alike", () => {
    for (const tunables of [DEFAULT_TUNABLES, L5_TUNABLES]) {
      const game = play(tunables, "s8a-off");
      for (const snap of game.snaps) expect("twoMinute" in snap.situation).toBe(false);
      for (const state of game.states) {
        for (const key of ["period", "offenseScore", "defenseScore", "twoMinute"]) expect(key in state).toBe(false);
      }
    }
  });

  it("both leaves off plays the game of the absent block, the published flag apart", () => {
    const stripped = (events: readonly MatchEventEnvelope[]): string =>
      JSON.stringify(events, (key, value: unknown) => (key === "twoMinute" ? undefined : value));
    expect(stripped(play(fixed(NEITHER), "s8a-same").events)).toBe(stripped(play(L5_TUNABLES, "s8a-same").events));
  });

  it("plays the same game twice with the block on", () => {
    const once = () => JSON.stringify(play(fixed(BOTH), "s8a-twice").events);
    expect(once()).toBe(once());
  });

  const calls = (tunables: Tunables) => {
    const pass = buildScenario();
    const run = buildRunScenario();
    return [
      () => pocketRulesOf(tunables),
      () => simulatePlay(pass.state, pass.calls, "s8a", tunables),
      () => simulatePlay(run.state, run.calls, "s8a", tunables),
      () => {
        const f = buildGameFixture({ seed: "s8a-refusal" });
        return simulateGame(f.state, f.inputs, f.seed, tunables);
      },
    ];
  };
  const noStamp = { ...fixed(BOTH), engineRules: undefined } as unknown as Tunables;
  const kindT = {
    ...fixed(BOTH),
    passRush: { ...L5_TUNABLES.passRush, repClock: undefined },
  } as unknown as Tunables;

  it.each([
    ["under legacy", fixed(BOTH, DEFAULT_TUNABLES), /without a block clock/],
    ["on a tree with no block clock", kindT, /without a block clock/],
    ["without the rules stamp", noStamp, /without its rules stamp/],
    ["that is not an object", fixed(true), /must be an object/],
    ["that is null", fixed(null), /must be an object/],
    ["with a leaf missing", fixed({ goalToGo: true }), /twoMinuteOnHalves must be true or false/],
    ["with a leaf that is no boolean", fixed({ twoMinuteOnHalves: true, goalToGo: 1 }), /goalToGo must be true or false/],
    ["with a key it does not have", fixed({ ...BOTH, extra: true }), /extra is not a key/],
  ])("refuses a block %s, at every entry point", (_name, tunables, message) => {
    for (const call of calls(tunables)) {
      expect(call).toThrow(PocketRulesError);
      expect(call).toThrow(message);
    }
  });

  it("is never read as today's rules or today's line", () => {
    const tunables = fixed(NEITHER, DEFAULT_TUNABLES);
    expect(playsLegacyRules(tunables)).toBe(false);
    expect(playsTodaysLine(tunables)).toBe(false);
  });
});

describe("8a on the judgment's tree (pocket-1.s7j's parts)", () => {
  const JUDGMENT: JudgmentTunables = {
    feel: { center: 60, divisor: 2.5 },
    throwaway: { base: -1.40625, terms: "JUDGMENT" },
    holdAtClockEnd: true,
  };
  const places = placesTree(["pressure", "push", "giveGround"]);
  const tree = { ...places, pocket: { ...places.pocket, judgment: JUDGMENT } } as unknown as Tunables;
  /** The tree needs a picture on every scrimmage snap: the engine's caller with the tests' line-up. */
  const lining = (caller: PlayCaller): PlayCaller => ({
    ...caller,
    lineUp(request) {
      if (!("protection" in request.offenseCall)) return undefined;
      const state = { players: { ...request.offense.players, ...request.defense.players }, quarterback: request.offense.offense.quarterback };
      return pictureWithBlockersFor(state, { offense: request.offenseCall, defense: request.defenseCall } as PlayCalls);
    },
  });
  const inputs = (i: GameInputs): GameInputs => ({ ...i, callers: { home: lining(i.callers.home), away: lining(i.callers.away) } });

  it.each([
    ["the flag alone", FLAG],
    ["goal-to-go alone", GOAL],
    ["both", BOTH],
  ])("plays with %s", (_name, leaves) => {
    const game = play(fixed(leaves, tree), "s8a-tree", { inputs });
    expect(game.snaps.length).toBeGreaterThan(50);
    for (const snap of game.snaps) {
      expect(snap.situation.twoMinute).toBe(snap.situation.clockSeconds <= 120 && (!leaves.twoMinuteOnHalves || halfEnd(snap.period)));
      if (leaves.goalToGo) expect(snap.situation.distance).toBeLessThanOrEqual(100 - snap.situation.ballOn);
    }
  });
});
