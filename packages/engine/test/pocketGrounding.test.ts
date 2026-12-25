/**
 * ADR-089 step 7, 2.15 (plan §2.15; AM-21 `grounding`; P23): the grounding call under the feel block's grounding
 * answer CALL (`sim/grounding.ts`), the officials' roll on it (`judgeCommittedFoul`, `officials/officials.ts`), its
 * writers (`events.ts`), the enforcement's one owner (`applyPlayOutcome`, `sim/outcome.ts`) and the game loop's runoff
 * and clock (`groundingAfterPlay`, read in `game/simulateGame.ts`). Held here:
 *  1. The officials' roll on a committed foul: one d100 on the `:hemmed` CHECK's officials child, at a plain foul's
 *     seen chance (95 in 100, CHOSEN by ADR-093:198, so target 6), refusing a generator whose label is not the CHECK
 *     it names.
 *  2. Where he threw it, the rulebook's clock, its enforcement on a set of spots (the end zone included) as
 *     `applyPlayOutcome` marks it off, and the defense's choice after the two-minute warning (the runoff, the clock),
 *     the warning read at the snap (ADR-093:286): a down that crosses 2:00 comes before it.
 *  3. Plays through the engine-internal seam (P23 granted): a FOUL comes only at a THROWAWAY at the hemmed-in pick
 *     on a tick on which no eligible receiver's route has reached its break, the in-pocket rule handed the pick's
 *     tick, the play's drop floor and every route the play runs; FOUL, the officials' CHECK, then on a flag the
 *     PENALTY_OPTION and the PENALTY, all after the pick's CHECK and before PLAY_RESULT, each naming that CHECK; the
 *     FOUL on the pick's tick at the spot handed to the rulebook; a call on a play snapped at his own 5 with a 7-yard
 *     drop is a safety; no FOUL and no other event of the call under COUNT, whose stream is CALL's with the call's
 *     events taken out, on the step-7 test tree and on H0's, nor any FOUL at the truth (JFT); determinism.
 *  4. The game loop's reading of a play (`groundingAfterPlay`) and its refusals of a stream that is not the
 *     rulebook's.
 *  5. Games through the play seam (P23 granted): the officials' context on every snap under CALL only (none under
 *     the default rules, s6 with the picture, T, J0 or COUNT), a thunk built only at a wrong throwaway; the enforced
 *     spot, down and distance, and the clock, at the next snap, the devices acting on the late snaps of the second
 *     and fourth periods: the defense's runoff with the clock on the ready signal, ACCEPT_NO_RUNOFF's stopped clock,
 *     and a down that crosses 2:00 with neither; and a game seamed to a call at the offense's own 5: the defense's
 *     safety, the free kick and the defense's next snap.
 *  6. Roll accounting's items 54 and 55 (game half; `rollAccounting.test.ts` lists both): the officials' rolls on a
 *     forced call, and whole games under JF, JF under COUNT and JF's block on H0's tree with no RollDetail twice
 *     across a game's stream and its step-7 records (the feel-checks stage's stricter reading: a game as well as a
 *     play), each run's games drawing each of `:feel`, `:box` and `:hemmed`, and the forced games on each tree
 *     holding a call.
 * Devices (test only, `G`): the hemmed-in pick's ranking forced to one response, and the in-pocket rule's answer at
 * the pick's THROWAWAY forced to "no route at its break", each recorded beside what the engine itself said and what
 * it was handed; in a game, the snaps the two act on, each such pass played again on further seeds until a flag.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

const G = vi.hoisted(() => ({
  only: undefined as string | undefined,
  noRoute: false,
  armed: false,
  /** The pick's label on the play being played (labels name the tick, not the play): one pick, one record. */
  last: undefined as string | undefined,
  seam: false,
  under: undefined as import("../src/sim/passPlay.js").PassPlayUnder | undefined,
  /**
   * A test device (games only): the snaps the two devices act on, read with the situation the offense's caller was
   * last handed; on each such pass the play is played again on further seeds (`<seed>~1`, `<seed>~2`, ...) until
   * the officials flag a call, at most `tries` seeds, and the first flagged play (else the last) is the game's. On
   * every other snap neither device acts. Undefined: both act on every snap, each on its own seed.
   */
  snap: undefined as
    | ((state: import("../src/types.js").MatchGameState, calls: import("../src/types.js").PlayCalls, situation: import("../src/game/types.js").DecisionSituation | undefined) => boolean)
    | undefined,
  tries: 300,
  /** The situation the offense's caller was last handed (the watched callers, `watched`). */
  situation: undefined as import("../src/game/types.js").DecisionSituation | undefined,
  /** The FOULs on the seeds the snap device played and did not keep: each built one officials' context. */
  discarded: 0,
  picks: [] as { readonly label: string; readonly tick: number }[],
  /** The in-pocket rule at the pick: what it was handed (the tick, the drop floor, each route's receiver) and said. */
  legal: [] as { readonly tick: number; readonly floor: number; readonly tracks: readonly string[]; readonly own: boolean; readonly said: boolean }[],
  played: [] as {
    readonly state: import("../src/types.js").MatchGameState;
    readonly events: readonly import("@ff/contracts").MatchEventEnvelope[];
    /** The snap device acted on this snap. */
    readonly forced: boolean;
  }[],
}));

vi.mock("../src/sim/hemmed.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/hemmed.js")>();
  return {
    ...real,
    hemmedRanking: (...a: Parameters<typeof real.hemmedRanking>) => {
      const ranked = real.hemmedRanking(...a);
      const only = G.only as import("../src/sim/hemmed.js").HemmedOption | undefined;
      return only === undefined ? ranked : ranked.map((x) => ({ ...x, response: only }));
    },
    hemmedRng: (...a: Parameters<typeof real.hemmedRng>) => {
      const rng = real.hemmedRng(...a);
      // The call draws on the pick's own generator again (its officials child): one pick, one record.
      if (G.last !== rng.label) {
        G.picks.push({ label: rng.label, tick: a[1] });
        G.armed = true;
        G.last = rng.label;
      }
      return rng;
    },
  };
});
vi.mock("../src/sim/outs.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/outs.js")>();
  return {
    ...real,
    throwawayLegalInPocket: (...a: Parameters<typeof real.throwawayLegalInPocket>) => {
      const own = real.throwawayLegalInPocket(...a);
      if (!G.armed) return own;
      G.armed = false;
      const said = G.noRoute ? false : own;
      const tracks = a[0].tracks.map((t) => String((t as unknown as { readonly assignment: { readonly receiver: unknown } }).assignment.receiver));
      G.legal.push({ tick: a[0].tick, floor: a[0].floorSeconds, tracks, own, said });
      return said;
    },
  };
});
vi.mock("../src/officials/officials.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/officials/officials.js")>();
  return { ...real, officiatingGameOf: vi.fn(real.officiatingGameOf) };
});
vi.mock("../src/sim/play.js", async (importOriginal) => {
  const real = await importOriginal<typeof import("../src/sim/play.js")>();
  const { simulatePassPlayWith } = await import("../src/sim/passPlay.js");
  return {
    ...real,
    simulatePlay: (...a: Parameters<typeof real.simulatePlay>) => {
      if (!G.seam) return real.simulatePlay(...a);
      const [state, called, seed, tunables] = a;
      const once = (s: string) => {
        G.armed = false;
        G.last = undefined;
        return called.offense.kind === "RUN" ? real.simulatePlay(state, called, s, tunables) : simulatePassPlayWith(state, called as import("../src/types.js").PlayCalls, s, tunables!, G.under!);
      };
      const isFoul = (e: import("@ff/contracts").MatchEventEnvelope): boolean => e.event.type === "FOUL";
      const flagged = (r: ReturnType<typeof once>): boolean => r.events.some((e) => e.event.type === "FOUL" && e.event.payload.flagged);
      // Every snap is recorded, so two records in a row are two snaps in a row; a pass goes through the seam.
      if (G.snap === undefined) {
        const result = once(seed);
        G.played.push({ state, events: result.events, forced: called.offense.kind !== "RUN" });
        return result;
      }
      const forced = called.offense.kind !== "RUN" && G.snap(state, called as import("../src/types.js").PlayCalls, G.situation);
      const devices = { only: G.only, noRoute: G.noRoute };
      if (!forced) {
        G.only = undefined;
        G.noRoute = false;
      }
      try {
        let result = once(seed);
        for (let k = 1; forced && k < G.tries && !flagged(result); k++) {
          G.discarded += result.events.filter(isFoul).length;
          result = once(`${seed}~${k}`);
        }
        G.played.push({ state, events: result.events, forced });
        return result;
      } finally {
        G.only = devices.only;
        G.noRoute = devices.noRoute;
      }
    },
  };
});

import { createRng } from "@ff/contracts";
import type { MatchEventEnvelope } from "@ff/contracts";
import { simulateGame } from "../src/index.js";
import { OFFICIALS_DIALS, judgeCommittedFoul, officiatingGameOf } from "../src/officials/officials.js";
import { toPenalty } from "../src/rulebook/index.js";
import { GroundingError, groundingAfterPlay, groundingClock, groundingOption, groundingSpot } from "../src/sim/grounding.js";
import { applyPlayOutcome } from "../src/sim/outcome.js";
import { simulatePassPlayWith } from "../src/sim/passPlay.js";
import { DEFAULT_TUNABLES } from "../src/tunables.js";
import type { BoxRating, FeelTunables, Tunables } from "../src/tunables.js";
import type { PlayCaller } from "../src/game/types.js";
import type { MatchGameState, PlayCalls } from "../src/types.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { frontWithPicture, withLineUp, withPicture } from "./snapFixtures.js";
import { T_TUNABLES } from "./step4Fixtures.js";
import { floorOfPlay } from "./step5Fixtures.js";
import { S6_TUNABLES, withOuts } from "./step6Fixtures.js";
import {
  FEEL_CURVE,
  FEEL_FILED,
  GRANTED_S7,
  HEMMED_FILED,
  J0L_TUNABLES,
  JFL_TUNABLES,
  OUTS_UNSEEN,
  S7_TUNABLES,
  SIGHT_FILED,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";
import type { Step7Record } from "./step7Fixtures.js";

afterEach(() => {
  G.only = undefined;
  G.noRoute = false;
  G.armed = false;
  G.last = undefined;
  G.seam = false;
  G.snap = undefined;
  G.situation = undefined;
  G.discarded = 0;
  G.picks.length = 0;
  G.legal.length = 0;
  G.played.length = 0;
});

/** JF's block under COUNT: the would-be grounding counted from the stream, nothing called. */
const JF_COUNT = withStep7(J0L_TUNABLES, { feel: { ...FEEL_FILED, grounding: "COUNT" } });
/** JFT's block (the guess and his feel for the box at the truth, the hemmed-in pick) under CALL. */
const JFT_CALL = withStep7(J0L_TUNABLES, { feel: { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" } });
/** Seeds a fixture (test values): enough plays that the hemmed-in pick comes on some of them. */
const SEEDS = 120;
/** H0's tree (the sight block on the step-7 test tree with the outs unseen) with JF's block, under CALL and under COUNT. */
const H0_J0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
const H0_JF = withStep7(H0_J0, { feel: FEEL_FILED });
const H0_COUNT = withStep7(H0_J0, { feel: { ...FEEL_FILED, grounding: "COUNT" } });
/** H0's fixtures as R-4 item 53 plays them (`rollAccounting.test.ts`): each pass fixture with the picture, and the front with two extras. */
const H0_FIXTURES: readonly (readonly [string, () => { readonly state: MatchGameState; readonly calls: PlayCalls }])[] = [
  ...PASS_FIXTURES.map(
    ([name, build]) =>
      [
        `${name}, pictured`,
        () => {
          const { state, calls } = build();
          return { state, calls: withPicture(state, calls) };
        },
      ] as const,
  ),
  [
    "front +2",
    () => {
      const f = frontWithPicture({ extras: 2 });
      return { state: f.scenario.state, calls: f.calls };
    },
  ],
];

type Env = MatchEventEnvelope;
interface Ev {
  readonly type: string;
  readonly payload: Record<string, unknown>;
  readonly tick?: number;
  readonly playId?: string;
}
const ev = (e: Env): Ev => e.event as unknown as Ev;
const label = (e: Env): string => (ev(e).payload["roll"] as { readonly rngLabel?: string } | undefined)?.rngLabel ?? "";
const typeAt = (events: readonly Env[], type: string): number => events.findIndex((e) => ev(e).type === type);
const pickAt = (events: readonly Env[]): number => events.findIndex((e) => ev(e).type === "CHECK" && label(e).endsWith(":hemmed"));
const fouls = (events: readonly Env[]): readonly Ev[] => events.map(ev).filter((e) => e.type === "FOUL");
/** The call's own events: the FOUL, the officials' CHECK, the PENALTY_OPTION and the PENALTY. */
const isCall = (e: Env): boolean =>
  ev(e).type === "FOUL" ||
  ev(e).type === "PENALTY" ||
  (ev(e).type === "CHECK" && label(e).endsWith(":hemmed/officials")) ||
  (ev(e).type === "COACH_DECISION" && ev(e).payload["kind"] === "PENALTY_OPTION");
/** A stream without the call's events and without PLAY_START's rules (the two trees' names differ), seqs aside. */
const strip = (events: readonly Env[]): readonly unknown[] =>
  events.filter((e) => !isCall(e)).map((e) => (ev(e).type === "PLAY_START" ? { ...ev(e), payload: { ...ev(e).payload, rules: undefined } } : ev(e)));
const playResultRunoff = (events: readonly Env[]): number => ev(events[typeAt(events, "PLAY_RESULT")]!).payload["clockRunoff"] as number;
/** Every route the play runs, by receiver, as its PLAY_START carries them (the eligible receivers, kept-in men aside). */
const routesOf = (events: readonly Env[]): string[] =>
  ((ev(events[typeAt(events, "PLAY_START")]!).payload["offense"] as { readonly routes: readonly { readonly receiver: unknown }[] }).routes ?? []).map((r) => String(r.receiver));
/** A caller that tells the snap device the situation it is handed before each offensive call. */
const watched = (caller: PlayCaller): PlayCaller => ({
  ...caller,
  callOffense(request, rng) {
    G.situation = request.situation;
    return caller.callOffense(request, rng);
  },
});

type Reshape = (built: { readonly state: MatchGameState; readonly calls: PlayCalls }) => { readonly state: MatchGameState; readonly calls: PlayCalls };

function play(tunables: Tunables, fixture: string, build: () => { readonly state: MatchGameState; readonly calls: PlayCalls }, i: number, reshape: Reshape = (b) => b) {
  G.armed = false;
  G.last = undefined;
  const picks = G.picks.length;
  const legal = G.legal.length;
  const { state, calls } = reshape(build());
  const declared = withDeclaredAlignments(state, calls, tunables);
  const result = simulatePassPlayWith(state, declared, `grounding-${fixture}-${i}`, tunables, { petitions: GRANTED_S7 });
  return { state, calls: declared, result, picks: G.picks.slice(picks), legal: G.legal.slice(legal) };
}

describe("ADR-089 step 7, 2.15: the officials' roll and the rulebook's call", () => {
  it("judgeCommittedFoul: one d100 on the :hemmed CHECK's officials child at a plain foul's seen chance (target 6), the FOUL reading fixed, refusing a generator whose label is not the CHECK it names", () => {
    const { state } = PASS_FIXTURES[0]![1]();
    const foul = { kind: "INTENTIONAL_GROUNDING", phase: "SCRIMMAGE", player: state.quarterback, team: state.offenseTeam } as const;
    const situation = { period: 1, offenseScore: 0, defenseScore: 0 };
    let flagged = 0;
    for (const home of [state.offenseTeam, state.defenseTeam]) {
      for (let i = 0; i < 50; i++) {
        const rollRef = `grounding-unit-${i}/movement/t2.5:hemmed`;
        const judged = judgeCommittedFoul({ dials: OFFICIALS_DIALS, tunables: DEFAULT_TUNABLES, game: officiatingGameOf({}, home), situation, foul, rollRef, decisionRng: createRng(`seed-${i}`, rollRef) });
        expect(judged.reading).toBe("FOUL");
        expect(judged.target).toBe(6);
        expect(judged.check.target).toBe(6);
        expect(judged.check.checkKind).toBe("official_sees");
        expect(judged.check.roll.rngLabel).toBe(`${rollRef}/officials`);
        expect(judged.check.rollRef).toBe(rollRef);
        expect(judged.check.actors).toEqual([state.quarterback]);
        expect(judged.check.testsAttrs).toEqual([]);
        expect(judged.flagged).toBe(judged.check.margin >= 0);
        // The same generator gives the same face.
        expect(judgeCommittedFoul({ dials: OFFICIALS_DIALS, tunables: DEFAULT_TUNABLES, game: officiatingGameOf({}, home), situation, foul, rollRef, decisionRng: createRng(`seed-${i}`, rollRef) })).toEqual(judged);
        if (judged.flagged) flagged += 1;
      }
    }
    expect(flagged).toBeGreaterThan(80);
    const rollRef = "grounding-unit/movement/t2.5:hemmed";
    expect(() =>
      judgeCommittedFoul({ dials: OFFICIALS_DIALS, tunables: DEFAULT_TUNABLES, game: officiatingGameOf({}, state.offenseTeam), situation, foul, rollRef, decisionRng: createRng("seed", "another") }),
    ).toThrow();
  });

  it("where he threw it is the line less his drop; the rulebook's clock from the game's facts, the two-minute warning read at the snap, refusing a period or seconds it cannot read", () => {
    expect(groundingSpot(50, 7)).toBe(43);
    expect(groundingSpot(5, 7)).toBe(-2);
    const two = DEFAULT_TUNABLES.game.twoMinuteSeconds;
    const clock = (period: number, secondsLeft: number, scoreDifference = 0, snapSeconds = secondsLeft) =>
      groundingClock({ tunables: DEFAULT_TUNABLES, period, snapSeconds, secondsLeft, scoreDifference });
    expect(clock(1, 600)).toEqual({ period: 1, secondsLeft: 600, afterTwoMinuteWarning: false, expiredDuringDown: false, withoutFlags: "ON_SNAP", timeoutsLeft: { A: 0, B: 0 }, scoreDifferenceA: 0 });
    for (const period of [2, 4, 5, 6]) expect(clock(period, two).afterTwoMinuteWarning, String(period)).toBe(true);
    for (const period of [1, 3]) expect(clock(period, two).afterTwoMinuteWarning, String(period)).toBe(false);
    expect(clock(4, two + 1).afterTwoMinuteWarning).toBe(false);
    expect(clock(6, 30).period).toBe(5);
    expect(clock(2, 0).expiredDuringDown).toBe(true);
    expect(clock(4, 30, -7).scoreDifferenceA).toBe(-7);
    // The warning comes at the end of the last down snapped before 2:00 (ADR-093:286, Rule 3-41): a down snapped at
    // 2:05 that ends at 1:57 comes before it; a down snapped at 2:00 or less comes after it. The seconds left and time
    // running out stay the down's end.
    for (const period of [2, 4, 5]) {
      expect(clock(period, two - 3, 0, two + 5).afterTwoMinuteWarning, String(period)).toBe(false);
      expect(clock(period, two - 8, 0, two).afterTwoMinuteWarning, String(period)).toBe(true);
      expect(clock(period, two - 8, 0, two - 1).afterTwoMinuteWarning, String(period)).toBe(true);
    }
    expect(clock(4, two - 3, 0, two + 5).secondsLeft).toBe(two - 3);
    expect(clock(2, 0, 0, 4).expiredDuringDown).toBe(true);
    expect(clock(2, 0, 0, 4).afterTwoMinuteWarning).toBe(true);
    for (const [period, seconds] of [[0, 30], [1.5, 30], [1, -1], [1, Number.NaN]] as const) expect(() => clock(period, seconds)).toThrow(GroundingError);
    for (const snap of [-1, Number.NaN]) expect(() => clock(4, 30, 0, snap)).toThrow(GroundingError);
  });

  it("the rulebook's enforcement on a set of spots, the end zone included, as applyPlayOutcome marks it off: loss of down and 10 yards from the previous spot, cut to half the distance, or the spot of the pass when that is worse; a safety from the end zone", () => {
    const { state } = PASS_FIXTURES[0]![1]();
    // [previous spot, his drop, yards marked off or a safety]: Rule 8-2-1's penalty and half the distance (REAL).
    const table: readonly (readonly [number, number, number | "SAFETY"])[] = [
      [50, 7, 10],
      [95, 7, 10],
      [50, 15, 15],
      [15, 7, 7.5],
      [12, 5, 6],
      [8, 7, 7],
      [1, 0, 0.5],
      [7, 7, "SAFETY"],
      [3, 7, "SAFETY"],
    ];
    const clock = groundingClock({ tunables: DEFAULT_TUNABLES, period: 1, snapSeconds: 605, secondsLeft: 600, scoreDifference: 0 });
    for (const [snapSpot, drop, marked] of table) {
      for (const down of [1, 2, 3, 4]) {
        const { option, record } = groundingOption({ snapSpot, down, distance: 10, yardLine: groundingSpot(snapSpot, drop), rollRef: "r", clock });
        expect(option.id, `${snapSpot} ${drop} ${down}`).toBe("r=ACCEPT");
        const fields = toPenalty(record);
        if ("gap" in fields || fields.outcome !== "ENFORCED") throw new Error(`not enforced: ${JSON.stringify(fields)}`);
        const before = { ...state, ballOn: snapSpot, down, distance: 10 };
        const after = applyPlayOutcome(DEFAULT_TUNABLES, before, { yards: 0, turnover: false, clockRunoff: 3 }, 0, fields.enforcement);
        if (marked === "SAFETY") {
          expect(fields.enforcement.safety, `${snapSpot} ${drop}`).toBe(true);
          expect([after.ballOn, after.down, after.distance]).toEqual([0, down, 10]);
        } else {
          expect(fields.enforcement, `${snapSpot} ${drop}`).toMatchObject({ spot: "PREVIOUS_SPOT", down: "LOSS_OF_DOWN", yards: marked, safety: false });
          // Down 5 is the game loop's turnover on downs, at the enforced spot.
          expect([after.ballOn, after.down, after.distance], `${snapSpot} ${drop} ${down}`).toEqual([snapSpot - marked, down + 1, 10 + marked]);
        }
      }
    }
    // The enforcement rides only on a play whose own result is an incomplete pass.
    const { record } = groundingOption({ snapSpot: 50, down: 2, distance: 10, yardLine: 43, rollRef: "r", clock });
    const fields = toPenalty(record);
    if ("gap" in fields || fields.outcome !== "ENFORCED") throw new Error("not enforced");
    expect(() => applyPlayOutcome(DEFAULT_TUNABLES, { ...state, ballOn: 50, down: 2, distance: 10 }, { yards: 4, turnover: false, clockRunoff: 3 }, 0, fields.enforcement)).toThrow();
    expect(() => groundingOption({ snapSpot: 50, down: 5, distance: 10, yardLine: 43, rollRef: "r", clock })).toThrow(GroundingError);
  });

  it("the defense's choice after the two-minute warning: leading, the 10-second runoff and the clock on the ready signal; trailing, no runoff and the clock on the snap; before the warning only the flag, on a down that crosses 2:00 too; inside 10 seconds of the half, the runoff that ends it", () => {
    const at = (period: number, secondsLeft: number, scoreDifference: number, snapSeconds = secondsLeft) =>
      groundingOption({ snapSpot: 50, down: 2, distance: 10, yardLine: 43, rollRef: "r", clock: groundingClock({ tunables: DEFAULT_TUNABLES, period, snapSeconds, secondsLeft, scoreDifference }) }).option;
    const offenseTrailing = at(4, 100, -7);
    expect(offenseTrailing.id).toBe("r=ACCEPT");
    expect([offenseTrailing.result.clock?.runoff, offenseTrailing.result.clock?.gameClockStarts]).toEqual([10, "ON_READY"]);
    const offenseLeading = at(4, 100, 7);
    expect(offenseLeading.id).toBe("r=ACCEPT_NO_RUNOFF");
    expect([offenseLeading.result.clock?.runoff, offenseLeading.result.clock?.gameClockStarts]).toEqual([0, "ON_SNAP"]);
    const first = at(1, 100, -7);
    expect(first.id).toBe("r=ACCEPT");
    expect([first.result.clock?.runoff, first.result.clock?.gameClockStarts]).toEqual([0, "ON_SNAP"]);
    for (const scoreDifference of [-7, 7]) {
      const half = at(2, 8, scoreDifference);
      expect(half.id, String(scoreDifference)).toBe("r=ACCEPT");
      expect(half.result.clock?.runoff, String(scoreDifference)).toBe(10);
    }
    // A down snapped at 2:05 that ends at 1:57 comes before the warning (ADR-093:286): the flag alone, whoever leads,
    // and the clock on the snap; the same down snapped at 2:00 has the warning behind it.
    const two = DEFAULT_TUNABLES.game.twoMinuteSeconds;
    for (const scoreDifference of [-7, 7]) {
      const crossing = at(4, two - 3, scoreDifference, two + 5);
      expect(crossing.id, String(scoreDifference)).toBe("r=ACCEPT");
      expect([crossing.result.clock?.runoff, crossing.result.clock?.gameClockStarts], String(scoreDifference)).toEqual([0, "ON_SNAP"]);
    }
    expect(at(4, two - 8, -7, two).id).toBe("r=ACCEPT");
    expect(at(4, two - 8, -7, two).result.clock?.runoff).toBe(10);
    expect(at(4, two - 8, 7, two).id).toBe("r=ACCEPT_NO_RUNOFF");
  });
});

describe("ADR-089 step 7, 2.15: the call in play (engine-internal seam, P23 granted)", () => {
  it("under CALL every THROWAWAY at the hemmed-in pick with no route at its break is called: FOUL, the officials' CHECK, then on a flag PENALTY_OPTION and PENALTY, after the pick's CHECK and before PLAY_RESULT, each naming it; the FOUL on the pick's tick at the spot handed to the rulebook; what the flag marks off is applyPlayOutcome's", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let called = 0;
    let flagged = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const p = play(JFL_TUNABLES, fixture, build, i);
        const events = p.result.events;
        const pick = pickAt(events);
        const foulAt = typeAt(events, "FOUL");
        if (pick < 0) {
          expect(foulAt, `${fixture} ${i}`).toBe(-1);
          continue;
        }
        expect(p.picks.length, `${fixture} ${i}`).toBe(1);
        expect(p.legal, `${fixture} ${i}`).toHaveLength(1);
        expect(fouls(events), `${fixture} ${i}`).toHaveLength(1);
        const rollRef = label(events[pick]!);
        expect(rollRef).toBe(p.picks[0]!.label);
        const foul = ev(events[foulAt]!);
        expect(foulAt).toBeGreaterThan(pick);
        expect(foul.payload).toMatchObject({ kind: "INTENTIONAL_GROUNDING", player: p.state.quarterback, team: p.state.offenseTeam, when: "DURING_PLAY", rollRef });
        expect(foul.payload["yardLine"]).toBe(groundingSpot(p.state.ballOn, p.calls.offense.dropDepthYards));
        expect(foul.tick).toBe(p.picks[0]!.tick);
        expect(foul.tick).toBe(ev(events[pick]!).tick);
        const officials = events[foulAt + 1]!;
        expect(ev(officials).type).toBe("CHECK");
        expect(label(officials)).toBe(`${rollRef}/officials`);
        expect(ev(officials).payload["rollRef"]).toBe(rollRef);
        expect(foul.payload["flagged"]).toBe((ev(officials).payload["margin"] as number) >= 0);
        const resultAt = typeAt(events, "PLAY_RESULT");
        if (foul.payload["flagged"] === true) {
          flagged += 1;
          const option = ev(events[foulAt + 2]!);
          expect(option.type).toBe("COACH_DECISION");
          // D-o (a)'s defaults: period 1, so the flag alone, accepted.
          expect(option.payload).toEqual({ kind: "PENALTY_OPTION", rollRef, authority: "COACH", team: p.state.defenseTeam, choice: "ACCEPT" });
          expect(option.playId).toBeUndefined();
          expect(option.tick).toBeUndefined();
          const penalty = ev(events[foulAt + 3]!);
          expect(penalty.type).toBe("PENALTY");
          expect(penalty.payload).toMatchObject({ kind: "INTENTIONAL_GROUNDING", player: p.state.quarterback, team: p.state.offenseTeam, rollRef, outcome: "ENFORCED" });
          expect(resultAt).toBe(foulAt + 4);
          // The rulebook's own reading of the stream, which refuses a choice or an enforcement that is not its own.
          const after = groundingAfterPlay({ events, tunables: JFL_TUNABLES, period: 1, snapSeconds: p.state.clockSeconds, secondsLeft: Math.max(0, p.state.clockSeconds - playResultRunoff(events)), snapSpot: p.state.ballOn, down: p.state.down, distance: p.state.distance, scoreDifference: 0 });
          const enforcement = penalty.payload["enforcement"] as { readonly safety: boolean; readonly yards: number };
          expect(after).toEqual({ safety: enforcement.safety, runoff: 0, clockStopped: true });
          const next = p.result.newState;
          if (enforcement.safety) expect(next.ballOn).toBe(0);
          else expect([next.ballOn, next.down, next.distance]).toEqual([p.state.ballOn - enforcement.yards, p.state.down + 1, p.state.distance + enforcement.yards]);
        } else {
          expect(resultAt).toBe(foulAt + 2);
        }
        called += 1;
      }
    }
    console.log(`2.15 forced wrong throwaways on ${PASS_FIXTURES.length} fixtures x ${SEEDS} seeds: ${called} called, ${flagged} flagged`);
    expect(called).toBeGreaterThan(0);
  });

  it("a THROWAWAY at the pick is called exactly when the in-pocket rule says no route has reached its break, the rule handed the pick's tick, the play's drop floor and every route the play runs; a pick that takes LANE is never called; JF's own plays call only at the pick", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    let throwaways = 0;
    let wrong = 0;
    let floored = 0;
    const dropFloor = JFL_TUNABLES.pocket.cleanPocket?.dropFloor;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const where = `${fixture} ${i}`;
        const p = play(JFL_TUNABLES, fixture, build, i);
        if (pickAt(p.result.events) < 0) continue;
        expect(p.legal, where).toHaveLength(1);
        const rule = p.legal[0]!;
        expect(rule.said).toBe(rule.own);
        expect(fouls(p.result.events).length, where).toBe(rule.own ? 0 : 1);
        // What the call site hands the rule, against facts read here: the pick's own tick (from its fork), the drop
        // floor the tunables give the play's first read (0 with no floor in the block), and every route the play runs.
        expect(rule.tick, where).toBe(p.picks[0]!.tick);
        expect(rule.floor, where).toBe(dropFloor === undefined ? 0 : floorOfPlay(p.result.events, dropFloor));
        expect([...rule.tracks].sort(), where).toEqual(routesOf(p.result.events).sort());
        expect(rule.tracks.length, where).toBeGreaterThan(0);
        if (rule.floor > 0) floored += 1;
        throwaways += 1;
        if (!rule.own) wrong += 1;
      }
    }
    console.log(`2.15 THROWAWAY at the pick (no device on the rule): ${throwaways} throwaways, ${wrong} with no route at its break, ${floored} with a drop floor above 0`);
    expect(throwaways).toBeGreaterThan(0);
    G.only = "LANE";
    G.noRoute = true;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) expect(fouls(play(JFL_TUNABLES, fixture, build, i).result.events), `${fixture} ${i}`).toHaveLength(0);
    }
    G.only = undefined;
    G.noRoute = false;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const events = play(JFL_TUNABLES, fixture, build, i).result.events;
        for (const foul of fouls(events)) {
          const pick = pickAt(events);
          expect(pick, `${fixture} ${i}`).toBeGreaterThanOrEqual(0);
          expect(foul.payload["rollRef"]).toBe(label(events[pick]!));
        }
      }
    }
  });

  it("no FOUL and no other event of the call under COUNT, whose stream is CALL's with the call's events taken out (PLAY_START's rules aside), nor any FOUL at the truth (JFT), where the pick offers no THROWAWAY; the same seed gives the same play", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let compared = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const call = play(JFL_TUNABLES, fixture, build, i);
        const count = play(JF_COUNT, fixture, build, i);
        expect(fouls(count.result.events), `${fixture} ${i}`).toHaveLength(0);
        // strip drops the call's events from both sides, so COUNT is held to have none of its own.
        expect(count.result.events.some(isCall), `${fixture} ${i}`).toBe(false);
        expect(strip(count.result.events), `${fixture} ${i}`).toEqual(strip(call.result.events));
        if (fouls(call.result.events).length > 0) compared += 1;
        if (i < 10) expect(JSON.stringify(play(JFL_TUNABLES, fixture, build, i).result), `${fixture} ${i}`).toBe(JSON.stringify(call.result));
      }
    }
    console.log(`2.15 COUNT pairing on the step-7 test tree: ${compared} pairs with a call`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitB/measure/r4-2-pairing/measure.log:9): 33.
    expect(compared).toBeGreaterThan(0);
    G.only = undefined;
    G.noRoute = false;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) expect(fouls(play(JFT_CALL, fixture, build, i).result.events), `${fixture} ${i}`).toHaveLength(0);
    }
  });

  it("the same pairing on H0's tree (R24 r4-2): JF's block on H0's tree against its COUNT twin, on H0's fixtures with the picture, a wrong throwaway forced: no FOUL and no other event of the call under COUNT, whose stream is CALL's with the call's events taken out (PLAY_START's rules aside)", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let pairs = 0;
    let compared = 0;
    for (const [fixture, build] of H0_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const where = `${fixture} ${i}`;
        const call = play(H0_JF, fixture, build, i);
        const count = play(H0_COUNT, fixture, build, i);
        expect(fouls(count.result.events), where).toHaveLength(0);
        expect(count.result.events.some(isCall), where).toBe(false);
        expect(strip(count.result.events), where).toEqual(strip(call.result.events));
        if (fouls(call.result.events).length > 0) compared += 1;
        pairs += 1;
      }
    }
    console.log(`2.15 COUNT pairing on H0's tree: ${pairs} pairs, ${compared} with a call`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitB/measure/r4-2-pairing/measure.log:12):
    // 1,680 pairs, 34 with a call.
    expect(pairs).toBe(H0_FIXTURES.length * SEEDS);
    expect(compared).toBeGreaterThan(0);
  });

  it("a call on a play snapped at his own 5 with a 7-yard drop: FOUL.yardLine -2, a safety in the PENALTY's enforcement and in the game loop's reading, and the new state at 0 on the same down", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const atTheFive: Reshape = ({ state, calls }) => ({ state: { ...state, ballOn: 5 }, calls: { ...calls, offense: { ...calls.offense, dropDepthYards: 7 } } });
    let safeties = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const where = `${fixture} ${i}`;
        const p = play(JFL_TUNABLES, fixture, build, i, atTheFive);
        const events = p.result.events;
        const foul = fouls(events)[0];
        if (foul === undefined) continue;
        expect([p.state.ballOn, p.calls.offense.dropDepthYards], where).toEqual([5, 7]);
        expect(foul.payload["yardLine"], where).toBe(-2);
        if (foul.payload["flagged"] !== true) continue;
        const penalty = ev(events[typeAt(events, "PENALTY")]!);
        expect(penalty.payload, where).toMatchObject({ outcome: "ENFORCED", enforcement: { safety: true } });
        const after = groundingAfterPlay({
          events,
          tunables: JFL_TUNABLES,
          period: 1,
          snapSeconds: p.state.clockSeconds,
          secondsLeft: Math.max(0, p.state.clockSeconds - playResultRunoff(events)),
          snapSpot: p.state.ballOn,
          down: p.state.down,
          distance: p.state.distance,
          scoreDifference: 0,
        });
        expect(after?.safety, where).toBe(true);
        expect([p.result.newState.ballOn, p.result.newState.down], where).toEqual([0, p.state.down]);
        safeties += 1;
      }
    }
    console.log(`2.15 calls at his own 5 with a 7-yard drop: ${safeties} flagged safeties`);
    expect(safeties).toBeGreaterThan(0);
  });

  it("callGrounding reads the two-minute warning at the snap (R23 clock-2): in the fourth period with the offense ahead, a flagged down snapped two seconds before 2:00 that ends after it is offered no runoff (ACCEPT); the same down snapped at 2:00 is offered the runoff, and the defense, trailing, declines it (ACCEPT_NO_RUNOFF)", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const two = JFL_TUNABLES.game.twoMinuteSeconds;
    // The officials' context a game would hand the play (period 4, the offense up 7, and the 2 seconds before 2:00 of
    // `late(two + 2)` below, test values), the clock at `seconds`.
    const late =
      (seconds: number): Reshape =>
      ({ state, calls }) => ({
        state: { ...state, clockSeconds: seconds, officials: () => ({ game: officiatingGameOf({}, state.offenseTeam), situation: { period: 4, offenseScore: 7, defenseScore: 0 } }) },
        calls,
      });
    const choiceOf = (events: readonly Env[]): unknown => events.map(ev).find((e) => e.type === "COACH_DECISION" && e.payload["kind"] === "PENALTY_OPTION")?.payload["choice"];
    let crossing = 0;
    let atTwo = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const where = `${fixture} ${i}`;
        const before = play(JFL_TUNABLES, fixture, build, i, late(two + 2));
        const foulBefore = fouls(before.result.events)[0];
        if (foulBefore?.payload["flagged"] === true && two + 2 - playResultRunoff(before.result.events) <= two) {
          // The down ended at 2:00 or less, but it was snapped before the warning: the flag alone.
          expect(choiceOf(before.result.events), where).toBe("ACCEPT");
          crossing += 1;
        }
        const at = play(JFL_TUNABLES, fixture, build, i, late(two));
        if (fouls(at.result.events)[0]?.payload["flagged"] === true) {
          expect(choiceOf(at.result.events), where).toBe("ACCEPT_NO_RUNOFF");
          atTwo += 1;
        }
      }
    }
    console.log(`2.15 clock-2: ${crossing} flagged downs snapped at ${two + 2} s that end at 2:00 or less, ${atTwo} flagged downs snapped at ${two} s`);
    expect(crossing).toBeGreaterThan(0);
    expect(atTwo).toBeGreaterThan(0);
  });

  it("the game loop's reading: the safety, the runoff and the clock from a flagged stream; nothing with no FOUL or no flag; refused when the stream is not the rulebook's", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let found: ReturnType<typeof play> | undefined;
    let plain: ReturnType<typeof play> | undefined;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS && (found === undefined || plain === undefined); i++) {
        const p = play(JFL_TUNABLES, fixture, build, i);
        const foul = fouls(p.result.events)[0];
        if (foul === undefined) plain ??= p;
        else if (foul.payload["flagged"] === true) found ??= p;
      }
    }
    if (found === undefined || plain === undefined) throw new Error("no flagged play and no plain play on these seeds");
    const { state, result } = found;
    const events = result.events;
    const read = (e: readonly Env[], period = 1, secondsLeft = Math.max(0, state.clockSeconds - playResultRunoff(events)), scoreDifference = 0, snapSeconds = secondsLeft) =>
      groundingAfterPlay({ events: e, tunables: JFL_TUNABLES, period, snapSeconds, secondsLeft, snapSpot: state.ballOn, down: state.down, distance: state.distance, scoreDifference });
    const penalty = ev(events[typeAt(events, "PENALTY")]!);
    const safety = (penalty.payload["enforcement"] as { readonly safety: boolean }).safety;
    expect(read(events)).toEqual({ safety, runoff: 0, clockStopped: true });
    // The stream's ACCEPT is the rulebook's pick in the fourth period with the offense trailing (the runoff, the clock
    // on the ready signal), and not with it leading (ACCEPT_NO_RUNOFF).
    expect(read(events, 4, 100, -7)).toEqual({ safety, runoff: 10, clockStopped: false });
    expect(() => read(events, 4, 100, 7)).toThrow(GroundingError);
    // The warning read at the snap: a down snapped at 2:05 that ends at 1:55 is before it, so the stream's ACCEPT is
    // the flag alone whoever leads (no runoff, the clock on the snap).
    const two = JFL_TUNABLES.game.twoMinuteSeconds;
    for (const scoreDifference of [-7, 7]) expect(read(events, 4, two - 5, scoreDifference, two + 5), String(scoreDifference)).toEqual({ safety, runoff: 0, clockStopped: true });
    expect(read(plain.result.events)).toBeUndefined();
    const map = (type: string, f: (payload: Record<string, unknown>) => Record<string, unknown>): readonly Env[] =>
      events.map((e) => (ev(e).type === type ? ({ ...e, event: { ...e.event, payload: f(ev(e).payload) } } as unknown as Env) : e));
    expect(read(map("FOUL", (p) => ({ ...p, flagged: false })))).toBeUndefined();
    expect(() => read(events.filter((e) => ev(e).type !== "PENALTY"))).toThrow(GroundingError);
    expect(() => read(events.filter((e) => ev(e).type !== "COACH_DECISION"))).toThrow(GroundingError);
    expect(() => read([...events, events[typeAt(events, "FOUL")]!])).toThrow(GroundingError);
    expect(() => read(map("FOUL", (p) => ({ ...p, kind: "HOLDING" })))).toThrow(GroundingError);
    expect(() => read(map("COACH_DECISION", (p) => ({ ...p, choice: "DECLINE" })))).toThrow(GroundingError);
    expect(() => read(map("PENALTY", (p) => ({ ...p, freePlay: !(p["freePlay"] as boolean) })))).toThrow(GroundingError);
    expect(() => read(map("FOUL", (p) => ({ ...p, yardLine: (p["yardLine"] as number) - 30 })))).toThrow(GroundingError);
  });
});

describe("ADR-089 step 7, 2.15: the call in a game (the play seam, P23 granted)", () => {
  it("the officials' context rides on every snap under CALL only, a thunk built only at a wrong throwaway; at the next snap the enforced spot, down and distance, and the clock the rulebook gives, the warning read at the snap: with the devices on late snaps of the second and fourth periods, the defense's runoff with the clock on the ready signal, ACCEPT_NO_RUNOFF's stopped clock, and a down that crosses 2:00 with neither", { timeout: 600_000 }, () => {
    G.under = { petitions: GRANTED_S7 };
    G.seam = true;
    const contextsBuilt = (): number => vi.mocked(officiatingGameOf).mock.calls.length;
    // Under the default rules, s6 (with the picture, as P-18 plays it), T (with the picture), J0 and COUNT no snap
    // carries the context.
    const off = buildGameFixture({ seed: "grounding-game-off" });
    const pictured = { ...off.inputs, callers: { home: withLineUp(off.inputs.callers.home), away: withLineUp(off.inputs.callers.away) } };
    for (const [name, tunables, inputs] of [
      ["default", DEFAULT_TUNABLES, off.inputs],
      ["s6", S6_TUNABLES, pictured],
      ["T", T_TUNABLES, pictured],
      ["J0", J0L_TUNABLES, off.inputs],
      ["COUNT", JF_COUNT, off.inputs],
    ] as const) {
      G.played.length = 0;
      simulateGame(off.state, inputs, off.seed, tunables);
      expect(G.played.length, name).toBeGreaterThan(0);
      for (const p of G.played) expect(p.state.officials, name).toBeUndefined();
    }
    G.only = "THROWAWAY";
    G.noRoute = true;
    const game = JFL_TUNABLES.game;
    const two = game.twoMinuteSeconds;
    // The devices act only on the snaps of the second and fourth periods with at most 2:10 and more than 0:30 left
    // (test values: a down snapped there may cross 2:00, and the next snap is then most often in the same period).
    G.snap = (_state, _calls, situation) =>
      situation !== undefined && (situation.period === 2 || situation.period === 4) && situation.clockSeconds <= two + 10 && situation.clockSeconds > 30;
    let called = 0;
    let checked = 0;
    let withRunoff = 0;
    let noRunoff = 0;
    let crossed = 0;
    for (let g = 0; g < 80; g++) {
      const seed = `grounding-game-${g}`;
      G.played.length = 0;
      G.discarded = 0;
      const before = contextsBuilt();
      const fixture = buildGameFixture({ seed });
      const inputs = { ...fixture.inputs, callers: { home: watched(fixture.inputs.callers.home), away: watched(fixture.inputs.callers.away) } };
      const first = simulateGame(fixture.state, inputs, fixture.seed, JFL_TUNABLES);
      const built = contextsBuilt() - before;
      const played = [...G.played];
      const gameFouls = played.reduce((n, p) => n + fouls(p.events).length, 0);
      // One context for each FOUL, on the plays the game kept and on the seeds the device played and did not keep.
      expect(built, seed).toBe(gameFouls + G.discarded);
      for (const p of played) expect(typeof p.state.officials, seed).toBe("function");
      for (const p of played) if (!p.forced) expect(p.events.some((e) => ev(e).type === "FOUL" && pickAt(p.events) < 0), seed).toBe(false);
      G.played.length = 0;
      const again = buildGameFixture({ seed });
      const againInputs = { ...again.inputs, callers: { home: watched(again.inputs.callers.home), away: watched(again.inputs.callers.away) } };
      expect(JSON.stringify(simulateGame(again.state, againInputs, again.seed, JFL_TUNABLES).events), seed).toBe(JSON.stringify(first.events));
      for (let i = 0; i + 1 < played.length; i++) {
        const a = played[i]!;
        const b = played[i + 1]!;
        const foul = fouls(a.events)[0];
        if (foul === undefined || foul.payload["flagged"] !== true) continue;
        const enforcement = ev(a.events[typeAt(a.events, "PENALTY")]!).payload["enforcement"] as { readonly safety: boolean; readonly yards: number };
        const choice = ev(a.events.find((e) => ev(e).type === "COACH_DECISION" && ev(e).payload["kind"] === "PENALTY_OPTION")!).payload["choice"];
        // Read after the equality above: each read builds a context.
        const situation = a.state.officials!().situation;
        const left = Math.max(0, a.state.clockSeconds - playResultRunoff(a.events));
        const after = groundingAfterPlay({ events: a.events, tunables: JFL_TUNABLES, period: situation.period, snapSeconds: a.state.clockSeconds, secondsLeft: left, snapSpot: a.state.ballOn, down: a.state.down, distance: a.state.distance, scoreDifference: situation.offenseScore - situation.defenseScore });
        if (after === undefined) throw new Error("a flagged call the game loop does not read");
        const late = situation.period === 2 || situation.period === 4;
        if (late && a.state.clockSeconds > two) {
          // Snapped before 2:00: before the warning, the flag alone (ADR-093:286), however the down ended.
          expect([choice, after.runoff, after.clockStopped], seed).toEqual(["ACCEPT", 0, true]);
        }
        const runoffLeft = Math.max(0, left - after.runoff);
        const huddle = after.clockStopped ? 0 : runoffLeft <= game.twoMinuteSeconds ? game.twoMinuteHuddleSeconds : game.huddleSeconds;
        // When the period runs out before the next snap, that snap may be another period's (a half's kickoff).
        if (runoffLeft - huddle <= 0) continue;
        // Fourth down after the loss of down on third: the offense may kick. A punt or a place kick is a snap this
        // record does not hold, so `b` is then not the next snap (at `grounding-game-62` it is the second half's first,
        // after a field goal, the kickoff and the half).
        const resultOf = (p: typeof a): string | undefined => ev(p.events[typeAt(p.events, "PLAY_RESULT")]!).playId;
        const from = first.events.findIndex((e) => ev(e).type === "PLAY_RESULT" && ev(e).playId === resultOf(a));
        const to = first.events.findIndex((e) => ev(e).type === "PLAY_START" && ev(e).playId === resultOf(b));
        expect(from >= 0 && to > from, seed).toBe(true);
        if (first.events.slice(from, to).some((e) => ev(e).type === "PUNT" || ev(e).type === "PLACEKICK")) continue;
        checked += 1;
        if (enforcement.safety || a.state.down === 4) {
          expect(b.state.offenseTeam, seed).toBe(a.state.defenseTeam);
          if (!enforcement.safety) expect(b.state.ballOn, seed).toBe(100 - (a.state.ballOn - enforcement.yards));
          continue;
        }
        expect(b.state.offenseTeam, seed).toBe(a.state.offenseTeam);
        expect([b.state.ballOn, b.state.down, b.state.distance], seed).toEqual([a.state.ballOn - enforcement.yards, a.state.down + 1, a.state.distance + enforcement.yards]);
        expect(b.state.clockSeconds, seed).toBe(runoffLeft - huddle);
        if (!late) continue;
        if (a.state.clockSeconds <= two && choice === "ACCEPT") {
          // After the warning with the defense taking the runoff: 10 seconds off and the clock on the ready signal,
          // so the huddle runs off too.
          expect([after.runoff, after.clockStopped], seed).toEqual([10, false]);
          expect(b.state.clockSeconds, seed).toBe(left - 10 - game.twoMinuteHuddleSeconds);
          withRunoff += 1;
        } else if (a.state.clockSeconds <= two) {
          // After the warning with the defense trailing in the fourth period: no runoff, the clock on the snap, no huddle.
          expect([choice, after.runoff, after.clockStopped], seed).toEqual(["ACCEPT_NO_RUNOFF", 0, true]);
          expect(b.state.clockSeconds, seed).toBe(left);
          noRunoff += 1;
        } else if (left <= two) {
          // Snapped at 2:01 or more and ended at 2:00 or less: before the warning, no runoff, the clock on the snap.
          expect(b.state.clockSeconds, seed).toBe(left);
          crossed += 1;
        }
      }
      called += gameFouls;
    }
    console.log(`2.15 games through the seam: ${called} calls, ${checked} flagged calls checked at the next snap, ${withRunoff} with the runoff, ${noRunoff} ACCEPT_NO_RUNOFF, ${crossed} across 2:00`);
    expect(checked).toBeGreaterThan(0);
    expect(withRunoff).toBeGreaterThan(0);
    expect(noRunoff).toBeGreaterThan(0);
    expect(crossed).toBeGreaterThan(0);
  });

  it("a game seamed to a call at the offense's own 5 (touchbacks at the 5, a test value): the defense's SAFETY, the free kick from the free-kick line by the team scored on, and the next snap the defense's", { timeout: 600_000 }, () => {
    G.under = { petitions: GRANTED_S7 };
    G.seam = true;
    G.only = "THROWAWAY";
    G.noRoute = true;
    const ST = JFL_TUNABLES.game.specialTeams;
    const tunables = { ...JFL_TUNABLES, game: { ...JFL_TUNABLES.game, specialTeams: { ...ST, kickoff: { ...ST.kickoff, touchbackYardLine: 5 } } } } as unknown as Tunables;
    let safeties = 0;
    for (let g = 0; g < 6 && safeties === 0; g++) {
      const seed = `grounding-safety-${g}`;
      // The devices act on the first pass snapped at the offense's own 7 or nearer with a drop that reaches his goal line.
      let done = false;
      G.snap = (state, calls) => {
        if (done || state.ballOn > 7 || calls.offense.dropDepthYards < state.ballOn) return false;
        done = true;
        return true;
      };
      G.played.length = 0;
      const fixture = buildGameFixture({ seed });
      const result = simulateGame(fixture.state, fixture.inputs, fixture.seed, tunables);
      const played = [...G.played];
      const at = played.findIndex((p) => p.forced);
      if (at < 0) continue;
      const a = played[at]!;
      const foul = fouls(a.events)[0];
      if (foul === undefined || foul.payload["flagged"] !== true) continue;
      expect(foul.payload["yardLine"], seed).toBeLessThanOrEqual(0);
      expect(ev(a.events[typeAt(a.events, "PENALTY")]!).payload, seed).toMatchObject({ outcome: "ENFORCED", enforcement: { safety: true } });
      // The game's own events after the play and before the next scrimmage play (R23 clock-1: a later safety must not
      // stand in for this one): the defense's SAFETY, the free kick by the team scored on from the free-kick line,
      // and the drive it starts, the defense's.
      const resultId = ev(a.events[typeAt(a.events, "PLAY_RESULT")]!).playId;
      const from = result.events.findIndex((e) => ev(e).type === "PLAY_RESULT" && ev(e).playId === resultId);
      expect(from, seed).toBeGreaterThan(0);
      const nextId = played[at + 1] === undefined ? undefined : ev(played[at + 1]!.events[0]!).playId;
      expect(nextId, seed).toBeDefined();
      const to = result.events.findIndex((e, k) => k > from && ev(e).playId === nextId);
      expect(to, seed).toBeGreaterThan(from);
      const rest = result.events.slice(from + 1, to).map(ev);
      const score = rest.find((e) => e.type === "SCORE");
      expect(score?.payload, seed).toMatchObject({ team: a.state.defenseTeam, kind: "SAFETY", points: JFL_TUNABLES.game.points.safety });
      const kick = rest.find((e) => e.type === "KICKOFF");
      expect(kick?.payload, seed).toMatchObject({ team: a.state.offenseTeam, fromYardLine: ST.kickoff.freeKickAfterSafetyYardLine });
      const drive = rest.find((e) => e.type === "DRIVE_START");
      expect(drive?.payload, seed).toMatchObject({ offense: a.state.defenseTeam, cause: "FREE_KICK_AFTER_SAFETY" });
      expect(rest.indexOf(score!)).toBeLessThan(rest.indexOf(kick!));
      expect(rest.indexOf(kick!)).toBeLessThan(rest.indexOf(drive!));
      const b = played[at + 1];
      expect(b?.state.offenseTeam, seed).toBe(a.state.defenseTeam);
      safeties += 1;
    }
    expect(safeties).toBeGreaterThan(0);
  });
});

describe("ADR-089 step 7, 2.15: R-4 for the call (roll accounting item 54; the devices live here, the wrong throwaway forced)", () => {
  /** Every RollDetail anywhere in a payload (the shape `rollAccounting.test.ts`'s walker reads), with its event's tick. */
  const rollsOf = (events: readonly Env[]): { readonly label: string; readonly tick: number | undefined }[] => {
    const found: { readonly label: string; readonly tick: number | undefined }[] = [];
    const walk = (value: unknown, tick: number | undefined): void => {
      if (Array.isArray(value)) {
        for (const item of value) walk(item, tick);
        return;
      }
      if (typeof value !== "object" || value === null) return;
      const r = value as Record<string, unknown>;
      if (typeof r["die"] === "string" && typeof r["raw"] === "number" && typeof r["total"] === "number" && typeof r["rngLabel"] === "string" && Array.isArray(r["modifiers"])) {
        found.push({ label: r["rngLabel"], tick });
        return;
      }
      for (const item of Object.values(r)) walk(item, tick);
    };
    for (const e of events) walk(ev(e).payload, ev(e).tick);
    return found;
  };
  /** JF2's block with the call: his feel for the box under `boxRating`, the hemmed-in pick, the grounding answer CALL. */
  const jf2Call = (boxRating: BoxRating): FeelTunables => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED, grounding: "CALL" });
  const ARMS: readonly (readonly [string, Tunables])[] = [
    ["JF", JFL_TUNABLES],
    ["JF2 with the call, One rating", withStep7(J0L_TUNABLES, { feel: jf2Call("POCKET_FEEL") })],
    ["JF2 with the call, Two judgments", withStep7(J0L_TUNABLES, { feel: jf2Call("AWARENESS") })],
  ];
  const OFFICIALS = /:hemmed\/officials$/;

  it("on JF and on JF2 with the call, a wrong throwaway forced: per play the `:hemmed/officials` rolls over the whole stream are as many as its FOULs, each the officials' CHECK on the pick's tick on the pick's label's officials child; no RollDetail twice across the stream and the records, in a play and in a game-shaped run (one gameId, rising playNumber) (54)", { timeout: 600_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    const SEEDS_54 = 40;
    const ROUNDS = 8;
    const one = (state: MatchGameState, calls: PlayCalls, seed: string, tunables: Tunables) => {
      G.armed = false;
      G.last = undefined;
      const result = simulatePassPlayWith(state, withDeclaredAlignments(state, calls, tunables), seed, tunables, { petitions: GRANTED_S7 });
      // The step-7 records are on the stream since the lift, so `rollsOf` counts them and none stands beside it.
      return { events: result.events, records: [] as readonly Step7Record[] };
    };
    const held = (where: string, played: ReturnType<typeof one>): { readonly labels: readonly string[]; readonly called: number } => {
      const { events, records } = played;
      const stream = rollsOf(events);
      const labels = [...stream.map((r) => r.label), ...records.flatMap((r) => (r.kind === "decision" ? [] : [r.payload.roll.rngLabel]))];
      expect(new Set(labels).size, where).toBe(labels.length);
      const called = fouls(events).length;
      expect(stream.filter((r) => OFFICIALS.test(r.label)).length, where).toBe(called);
      const checks = events.filter((e) => ev(e).type === "CHECK" && OFFICIALS.test(label(e)));
      expect(checks.length, where).toBe(called);
      for (const check of checks) {
        const pick = events[pickAt(events)];
        expect(pick, where).toBeDefined();
        expect(ev(check).payload["checkKind"], where).toBe("official_sees");
        expect(ev(check).tick, where).toBe(ev(pick!).tick);
        expect(label(check), where).toBe(`${label(pick!)}/officials`);
      }
      return { labels, called };
    };
    let plays = 0;
    let calls = 0;
    let gamePlays = 0;
    let gameCalls = 0;
    for (const [name, tunables] of ARMS) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < SEEDS_54; i++) {
          const { state, calls: called } = build();
          calls += held(`${name} ${fixture} ${i}`, one(state, called, `r4-call-${fixture}-${i}`, tunables)).called;
          plays += 1;
        }
      }
      // The game-shaped run: one gameId, the play number rising, one seed (as items 29 to 53 play it).
      const inGame = new Map<string, string>();
      let playNumber = 0;
      let gameId: MatchGameState["gameId"] | undefined;
      for (let round = 0; round < ROUNDS; round++) {
        for (const [fixture, build] of PASS_FIXTURES) {
          const { state, calls: called } = build();
          gameId ??= state.gameId;
          playNumber += 1;
          const at = { ...state, gameId, playNumber };
          const where = `${name} play ${playNumber} (${fixture})`;
          const { labels, called: n } = held(where, one(at, called, "r4-call-game-shaped", tunables));
          for (const l of labels) {
            expect(inGame.get(l), `${where}: ${l} first drawn at ${inGame.get(l) ?? "-"}`).toBeUndefined();
            inGame.set(l, where);
          }
          gameCalls += n;
          gamePlays += 1;
        }
      }
    }
    console.log(`2.15 R-4 item 54: ${plays} plays with ${calls} calls; game-shaped runs of ${gamePlays} plays with ${gameCalls} calls`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/r4-54/measure.log): 1,560 plays
    // with 39 calls; the game-shaped runs, 312 plays with 3 calls.
    expect(plays).toBe(ARMS.length * PASS_FIXTURES.length * SEEDS_54);
    expect(calls).toBeGreaterThan(0);
    expect(gameCalls).toBeGreaterThan(0);
  });

  it("whole games through the play seam (roll accounting item 55's game half, the stricter reading: a game as well as a play): under JF at rest and with a wrong throwaway forced at every pick, JF under COUNT forced and JF's block on H0's tree forced (the picture on every pass), no RollDetail twice across the game's stream and its step-7 records, the runs, the kicks and the game loop's own rolls counted; the officials' rolls as many as the FOULs, and none under COUNT (55)", { timeout: 600_000 }, () => {
    const GAMES: readonly (readonly [string, Tunables, boolean, boolean])[] = [
      ["JF at rest", JFL_TUNABLES, false, false],
      ["JF forced", JFL_TUNABLES, true, false],
      ["JF under COUNT forced", JF_COUNT, true, false],
      ["JF's block on H0's tree forced", H0_JF, true, true],
    ];
    /**
     * Games a tree (CHOSEN: the hemmed-in pick comes on a few plays a game, so some forced games have no call). 18 since
     * R24 r4-1 (it was 6, at which each run on the step-7 test tree drew :box and :hemmed twice and JF's forced games
     * held 2 calls, MEASURED, step7/build/logs/engine-docs/commitB/measure/r4-1-games/measure.log:9), so that each run
     * draws each of the three several times.
     */
    const GAMES_EACH = 18;
    /** The second half's three draws, counted in each run's games, stream and records together (R24 r4-1). */
    const DRAWS: readonly (readonly [string, RegExp])[] = [
      [":feel", /\/sight\/t\d+\.\d\/[^/:]+:feel$/],
      [":box", /\/movement\/t\d+\.\d:box$/],
      [":hemmed", /\/movement\/t\d+\.\d:hemmed$/],
    ];
    const counts: string[] = [];
    /** Each run's draws of `DRAWS`, keyed `<run>: <label>`, and its calls. */
    const drawn = new Map<string, number>();
    const callsOf = new Map<string, number>();
    for (const [name, tunables, forced, picture] of GAMES) {
      let plays = 0;
      let rolls = 0;
      let records = 0;
      let calls = 0;
      for (let g = 0; g < GAMES_EACH; g++) {
        const where = `${name}, game ${g}`;
        G.under = { petitions: GRANTED_S7 };
        G.seam = true;
        G.snap = undefined;
        G.only = forced ? "THROWAWAY" : undefined;
        G.noRoute = forced;
        G.played.length = 0;
        const fixture = buildGameFixture({ seed: `r4-55-game-${g}` });
        const inputs = picture ? { ...fixture.inputs, callers: { home: withLineUp(fixture.inputs.callers.home), away: withLineUp(fixture.inputs.callers.away) } } : fixture.inputs;
        const { events } = simulateGame(fixture.state, inputs, fixture.seed, tunables);
        const stream = rollsOf(events).map((r) => r.label);
        const labels = [...stream, ...([] as readonly Step7Record[]).flatMap((r) => (r.kind === "decision" ? [] : [r.payload.roll.rngLabel]))];
        const seen = new Map<string, number>();
        for (const l of labels) seen.set(l, (seen.get(l) ?? 0) + 1);
        expect([...seen].filter(([, n]) => n > 1).map(([l]) => l), where).toEqual([]);
        const called = fouls(events).length;
        expect(stream.filter((l) => OFFICIALS.test(l)).length, where).toBe(called);
        if (tunables === JF_COUNT) expect(called, where).toBe(0);
        expect(G.played.length, where).toBeGreaterThan(0);
        for (const l of labels) {
          const draw = DRAWS.find(([, re]) => re.test(l));
          if (draw !== undefined) drawn.set(`${name}: ${draw[0]}`, (drawn.get(`${name}: ${draw[0]}`) ?? 0) + 1);
        }
        plays += G.played.length;
        rolls += stream.length;
        records += 0;
        calls += called;
      }
      callsOf.set(name, calls);
      counts.push(`${name}: ${GAMES_EACH} games, ${plays} scrimmage plays, ${rolls} stream rolls, ${records} records, ${calls} calls; drawn ${DRAWS.map(([d]) => `${d} ${drawn.get(`${name}: ${d}`) ?? 0}`).join(", ")}`);
    }
    console.log(`R-4 item 55, games: ${counts.join("; ")}`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/engine-docs/commitB/measure/r4-1-games-18/measure.log:9): 18
    // games a run and 2,709 to 2,748 scrimmage plays a run; 8 calls in JF's forced games and 12 in those on H0's tree,
    // none at rest or under COUNT; :feel drawn 1,189, 1,200, 1,202 and 1,048 times, and :box and :hemmed each 8, 8, 8
    // and 12 times, run by run in the order above.
    // R24 r4-1: each of the three drawn in each run's games, and the forced calls floored run by run, not pooled.
    for (const [name] of GAMES) for (const [d] of DRAWS) expect(drawn.get(`${name}: ${d}`) ?? 0, `${name}: ${d}`).toBeGreaterThan(0);
    for (const [name, tunables, forced] of GAMES) if (forced && tunables !== JF_COUNT) expect(callsOf.get(name) ?? 0, `${name}: calls`).toBeGreaterThan(0);
  });
});
