/**
 * ADR-089 step 7, 2.15 (plan §2.15; AM-21 `grounding`; P23): the grounding call under the feel block's grounding
 * answer CALL (`sim/grounding.ts`), the officials' roll on it (`judgeCommittedFoul`, `officials/officials.ts`), its
 * writers (`events.ts`), the enforcement's one owner (`applyPlayOutcome`, `sim/outcome.ts`) and the game loop's runoff
 * and clock (`groundingAfterPlay`, read in `game/simulateGame.ts`). Held here:
 *  1. The officials' roll on a committed foul: one d100 on the `:hemmed` CHECK's officials child, at a plain foul's
 *     seen chance (95 in 100, CHOSEN by ADR-093:198, so target 6), refusing a generator whose label is not the CHECK
 *     it names.
 *  2. Where he threw it, the rulebook's clock, its enforcement on a set of spots (the end zone included) as
 *     `applyPlayOutcome` marks it off, and the defense's choice after the two-minute warning (the runoff, the clock).
 *  3. Plays through the engine-internal seam (P23 granted): a FOUL comes only at a THROWAWAY at the hemmed-in pick
 *     on a tick on which no eligible receiver's route has reached its break; FOUL, the officials' CHECK, then on a
 *     flag the PENALTY_OPTION and the PENALTY, all after the pick's CHECK and before PLAY_RESULT, each naming that
 *     CHECK; the FOUL on the pick's tick at the spot handed to the rulebook; no FOUL under COUNT, whose stream is
 *     CALL's with the call's events taken out, nor at the truth (JFT); determinism.
 *  4. The game loop's reading of a play (`groundingAfterPlay`) and its refusals of a stream that is not the
 *     rulebook's.
 *  5. Games through the play seam (P23 granted): the officials' context on every snap under CALL only, a thunk
 *     built only at a wrong throwaway; the enforced spot, down and distance, and the clock, at the next snap.
 * Devices (test only, `G`): the hemmed-in pick's ranking forced to one response, and the in-pocket rule's answer at
 * the pick's THROWAWAY forced to "no route at its break", each recorded beside what the engine itself said.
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
  picks: [] as { readonly label: string; readonly tick: number }[],
  legal: [] as { readonly tick: number; readonly own: boolean; readonly said: boolean }[],
  played: [] as { readonly state: import("../src/types.js").MatchGameState; readonly events: readonly import("@ff/contracts").MatchEventEnvelope[] }[],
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
      G.legal.push({ tick: a[0].tick, own, said });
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
      G.armed = false;
      G.last = undefined;
      // Every snap is recorded, so two records in a row are two snaps in a row; a pass goes through the seam.
      const result = a[1].offense.kind === "RUN" ? real.simulatePlay(...a) : simulatePassPlayWith(a[0], a[1] as import("../src/types.js").PlayCalls, a[2], a[3]!, G.under!);
      G.played.push({ state: a[0], events: result.events });
      return result;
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
import type { Tunables } from "../src/tunables.js";
import { buildGameFixture } from "./gameFixtures.js";
import { PASS_FIXTURES } from "./pocketTunables.js";
import { FEEL_FILED, GRANTED_S7, HEMMED_FILED, J0_TUNABLES, JF_TUNABLES, recorder7, withDeclaredAlignments, withStep7 } from "./step7Fixtures.js";

afterEach(() => {
  G.only = undefined;
  G.noRoute = false;
  G.armed = false;
  G.last = undefined;
  G.seam = false;
  G.picks.length = 0;
  G.legal.length = 0;
  G.played.length = 0;
});

/** JF's block under COUNT: the would-be grounding counted from the stream, nothing called. */
const JF_COUNT = withStep7(J0_TUNABLES, { feel: { ...FEEL_FILED, grounding: "COUNT" } });
/** JFT's block (the guess and his feel for the box at the truth, the hemmed-in pick) under CALL. */
const JFT_CALL = withStep7(J0_TUNABLES, { feel: { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" } });
/** Seeds a fixture (test values): enough plays that the hemmed-in pick comes on some of them. */
const SEEDS = 120;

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

function play(tunables: Tunables, fixture: string, build: (typeof PASS_FIXTURES)[number][1], i: number) {
  G.armed = false;
  G.last = undefined;
  const picks = G.picks.length;
  const legal = G.legal.length;
  const { state, calls } = build();
  const declared = withDeclaredAlignments(state, calls, tunables);
  const result = simulatePassPlayWith(state, declared, `grounding-${fixture}-${i}`, tunables, { petitions: GRANTED_S7, step7Recorder: recorder7() });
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

  it("where he threw it is the line less his drop; the rulebook's clock from the game's facts, refusing a period or seconds it cannot read", () => {
    expect(groundingSpot(50, 7)).toBe(43);
    expect(groundingSpot(5, 7)).toBe(-2);
    const two = DEFAULT_TUNABLES.game.twoMinuteSeconds;
    const clock = (period: number, secondsLeft: number, scoreDifference = 0) => groundingClock({ tunables: DEFAULT_TUNABLES, period, secondsLeft, scoreDifference });
    expect(clock(1, 600)).toEqual({ period: 1, secondsLeft: 600, afterTwoMinuteWarning: false, expiredDuringDown: false, withoutFlags: "ON_SNAP", timeoutsLeft: { A: 0, B: 0 }, scoreDifferenceA: 0 });
    for (const period of [2, 4, 5, 6]) expect(clock(period, two).afterTwoMinuteWarning, String(period)).toBe(true);
    for (const period of [1, 3]) expect(clock(period, two).afterTwoMinuteWarning, String(period)).toBe(false);
    expect(clock(4, two + 1).afterTwoMinuteWarning).toBe(false);
    expect(clock(6, 30).period).toBe(5);
    expect(clock(2, 0).expiredDuringDown).toBe(true);
    expect(clock(4, 30, -7).scoreDifferenceA).toBe(-7);
    for (const [period, seconds] of [[0, 30], [1.5, 30], [1, -1], [1, Number.NaN]] as const) expect(() => clock(period, seconds)).toThrow(GroundingError);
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
    const clock = groundingClock({ tunables: DEFAULT_TUNABLES, period: 1, secondsLeft: 600, scoreDifference: 0 });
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

  it("the defense's choice after the two-minute warning: leading, the 10-second runoff and the clock on the ready signal; trailing, no runoff and the clock on the snap; before the warning only the flag; inside 10 seconds of the half, the runoff that ends it", () => {
    const at = (period: number, secondsLeft: number, scoreDifference: number) =>
      groundingOption({ snapSpot: 50, down: 2, distance: 10, yardLine: 43, rollRef: "r", clock: groundingClock({ tunables: DEFAULT_TUNABLES, period, secondsLeft, scoreDifference }) }).option;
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
        const p = play(JF_TUNABLES, fixture, build, i);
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
          const after = groundingAfterPlay({ events, tunables: JF_TUNABLES, period: 1, secondsLeft: Math.max(0, p.state.clockSeconds - playResultRunoff(events)), snapSpot: p.state.ballOn, down: p.state.down, distance: p.state.distance, scoreDifference: 0 });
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

  it("a THROWAWAY at the pick is called exactly when the in-pocket rule says no route has reached its break; a pick that takes LANE is never called; JF's own plays call only at the pick", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    let throwaways = 0;
    let wrong = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const p = play(JF_TUNABLES, fixture, build, i);
        if (pickAt(p.result.events) < 0) continue;
        expect(p.legal, `${fixture} ${i}`).toHaveLength(1);
        expect(p.legal[0]!.said).toBe(p.legal[0]!.own);
        expect(fouls(p.result.events).length, `${fixture} ${i}`).toBe(p.legal[0]!.own ? 0 : 1);
        throwaways += 1;
        if (!p.legal[0]!.own) wrong += 1;
      }
    }
    console.log(`2.15 THROWAWAY at the pick (no device on the rule): ${throwaways} throwaways, ${wrong} with no route at its break`);
    expect(throwaways).toBeGreaterThan(0);
    G.only = "LANE";
    G.noRoute = true;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) expect(fouls(play(JF_TUNABLES, fixture, build, i).result.events), `${fixture} ${i}`).toHaveLength(0);
    }
    G.only = undefined;
    G.noRoute = false;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const events = play(JF_TUNABLES, fixture, build, i).result.events;
        for (const foul of fouls(events)) {
          const pick = pickAt(events);
          expect(pick, `${fixture} ${i}`).toBeGreaterThanOrEqual(0);
          expect(foul.payload["rollRef"]).toBe(label(events[pick]!));
        }
      }
    }
  });

  it("no FOUL under COUNT, whose stream is CALL's with the call's events taken out (PLAY_START's rules aside), nor at the truth (JFT), where the pick offers no THROWAWAY; the same seed gives the same play", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let compared = 0;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) {
        const call = play(JF_TUNABLES, fixture, build, i);
        const count = play(JF_COUNT, fixture, build, i);
        expect(fouls(count.result.events), `${fixture} ${i}`).toHaveLength(0);
        expect(strip(count.result.events), `${fixture} ${i}`).toEqual(strip(call.result.events));
        if (fouls(call.result.events).length > 0) compared += 1;
        if (i < 10) expect(JSON.stringify(play(JF_TUNABLES, fixture, build, i).result), `${fixture} ${i}`).toBe(JSON.stringify(call.result));
      }
    }
    expect(compared).toBeGreaterThan(0);
    G.only = undefined;
    G.noRoute = false;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS; i++) expect(fouls(play(JFT_CALL, fixture, build, i).result.events), `${fixture} ${i}`).toHaveLength(0);
    }
  });

  it("the game loop's reading: the safety, the runoff and the clock from a flagged stream; nothing with no FOUL or no flag; refused when the stream is not the rulebook's", { timeout: 300_000 }, () => {
    G.only = "THROWAWAY";
    G.noRoute = true;
    let found: ReturnType<typeof play> | undefined;
    let plain: ReturnType<typeof play> | undefined;
    for (const [fixture, build] of PASS_FIXTURES) {
      for (let i = 0; i < SEEDS && (found === undefined || plain === undefined); i++) {
        const p = play(JF_TUNABLES, fixture, build, i);
        const foul = fouls(p.result.events)[0];
        if (foul === undefined) plain ??= p;
        else if (foul.payload["flagged"] === true) found ??= p;
      }
    }
    if (found === undefined || plain === undefined) throw new Error("no flagged play and no plain play on these seeds");
    const { state, result } = found;
    const events = result.events;
    const read = (e: readonly Env[], period = 1, secondsLeft = Math.max(0, state.clockSeconds - playResultRunoff(events)), scoreDifference = 0) =>
      groundingAfterPlay({ events: e, tunables: JF_TUNABLES, period, secondsLeft, snapSpot: state.ballOn, down: state.down, distance: state.distance, scoreDifference });
    const penalty = ev(events[typeAt(events, "PENALTY")]!);
    const safety = (penalty.payload["enforcement"] as { readonly safety: boolean }).safety;
    expect(read(events)).toEqual({ safety, runoff: 0, clockStopped: true });
    // The stream's ACCEPT is the rulebook's pick in the fourth period with the offense trailing (the runoff, the clock
    // on the ready signal), and not with it leading (ACCEPT_NO_RUNOFF).
    expect(read(events, 4, 100, -7)).toEqual({ safety, runoff: 10, clockStopped: false });
    expect(() => read(events, 4, 100, 7)).toThrow(GroundingError);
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
  it("the officials' context rides on every snap under CALL only, a thunk built only at a wrong throwaway; at the next snap the enforced spot, down and distance, and the clock the rulebook gives", { timeout: 600_000 }, () => {
    G.under = { petitions: GRANTED_S7, step7Recorder: recorder7() };
    G.seam = true;
    const contextsBuilt = (): number => vi.mocked(officiatingGameOf).mock.calls.length;
    // Under J0 and under COUNT no snap carries the context.
    for (const tunables of [J0_TUNABLES, JF_COUNT]) {
      G.played.length = 0;
      const fixture = buildGameFixture({ seed: "grounding-game-off" });
      simulateGame(fixture.state, fixture.inputs, fixture.seed, tunables);
      expect(G.played.length).toBeGreaterThan(0);
      for (const p of G.played) expect(p.state.officials).toBeUndefined();
    }
    G.only = "THROWAWAY";
    G.noRoute = true;
    const game = JF_TUNABLES.game;
    let called = 0;
    let checked = 0;
    for (let g = 0; g < 6; g++) {
      const seed = `grounding-game-${g}`;
      G.played.length = 0;
      const before = contextsBuilt();
      const fixture = buildGameFixture({ seed });
      const first = simulateGame(fixture.state, fixture.inputs, fixture.seed, JF_TUNABLES);
      const built = contextsBuilt() - before;
      const played = [...G.played];
      const gameFouls = played.reduce((n, p) => n + fouls(p.events).length, 0);
      expect(built, seed).toBe(gameFouls);
      for (const p of played) expect(typeof p.state.officials, seed).toBe("function");
      G.played.length = 0;
      const again = buildGameFixture({ seed });
      expect(JSON.stringify(simulateGame(again.state, again.inputs, again.seed, JF_TUNABLES).events), seed).toBe(JSON.stringify(first.events));
      for (let i = 0; i + 1 < played.length; i++) {
        const a = played[i]!;
        const b = played[i + 1]!;
        const foul = fouls(a.events)[0];
        if (foul === undefined || foul.payload["flagged"] !== true) continue;
        const enforcement = ev(a.events[typeAt(a.events, "PENALTY")]!).payload["enforcement"] as { readonly safety: boolean; readonly yards: number };
        const situation = a.state.officials!().situation;
        const left = Math.max(0, a.state.clockSeconds - playResultRunoff(a.events));
        const after = groundingAfterPlay({ events: a.events, tunables: JF_TUNABLES, period: situation.period, secondsLeft: left, snapSpot: a.state.ballOn, down: a.state.down, distance: a.state.distance, scoreDifference: situation.offenseScore - situation.defenseScore });
        if (after === undefined) throw new Error("a flagged call the game loop does not read");
        const runoffLeft = Math.max(0, left - after.runoff);
        const huddle = after.clockStopped ? 0 : runoffLeft <= game.twoMinuteSeconds ? game.twoMinuteHuddleSeconds : game.huddleSeconds;
        // When the period runs out before the next snap, that snap may be another period's (a half's kickoff).
        if (runoffLeft - huddle <= 0) continue;
        // Fourth down after the loss of down on third: the offense may kick, and the next snap is then the other side's.
        if (!enforcement.safety && a.state.down === 3 && b.state.offenseTeam !== a.state.offenseTeam) continue;
        checked += 1;
        if (enforcement.safety || a.state.down === 4) {
          expect(b.state.offenseTeam, seed).toBe(a.state.defenseTeam);
          if (!enforcement.safety) expect(b.state.ballOn, seed).toBe(100 - (a.state.ballOn - enforcement.yards));
          continue;
        }
        expect(b.state.offenseTeam, seed).toBe(a.state.offenseTeam);
        expect([b.state.ballOn, b.state.down, b.state.distance], seed).toEqual([a.state.ballOn - enforcement.yards, a.state.down + 1, a.state.distance + enforcement.yards]);
        expect(b.state.clockSeconds, seed).toBe(runoffLeft - huddle);
      }
      called += gameFouls;
    }
    console.log(`2.15 games through the seam: ${called} calls, ${checked} flagged calls checked at the next snap`);
    expect(checked).toBeGreaterThan(0);
  });
});
