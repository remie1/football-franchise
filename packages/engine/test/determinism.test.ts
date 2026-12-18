import { describe, expect, it } from "vitest";
import { simulateGame, simulatePassPlay } from "../src/index.js";
import { bandFor } from "../src/rolls.js";
import { TUNABLES } from "../src/tunables.js";
import {
  READ_SYSTEMS,
  buildDeflectionScenario,
  buildLopsidedRushScenario,
  buildMixedCoverageScenario,
  buildScenario,
  buildScramblerScenario,
  buildShortConceptScenario,
  buildStalledPocketScenario,
  buildZoneScenario,
  endedInSack,
  withReadSystem,
} from "./fixtures.js";
import type { Scenario } from "./fixtures.js";
import type { Tunables } from "../src/tunables.js";
import { buildGameFixture } from "./gameFixtures.js";
import {
  L5_TUNABLES,
  L8_TUNABLES,
  S2N_TUNABLES,
  S2_TUNABLES,
  SW_TUNABLES,
  S_TUNABLES,
  buildBullRushScenario,
  PASS_FIXTURES,
} from "./pocketTunables.js";
import { P6_IN_CONTRACTS, P7_IN_CONTRACTS, P8_IN_CONTRACTS } from "../src/sim/pocketRules.js";
import { S4S_TUNABLES } from "./step4Fixtures.js";
import { withPicture } from "./snapFixtures.js";
import { S6L_TUNABLES, S6S_TUNABLES, S6_TUNABLES, playS6, withOuts } from "./step6Fixtures.js";
import {
  FEEL_CURVE,
  FEEL_FILED,
  FEEL_GUESS,
  FEEL_TRUTH,
  HEMMED_FILED,
  J0_TUNABLES,
  J10_H0_TUNABLES,
  J10_TUNABLES,
  JF1_TUNABLES,
  JF_TUNABLES,
  J1_TUNABLES,
  J2_TUNABLES,
  J3_TUNABLES,
  J4_TUNABLES,
  J5_TUNABLES,
  J6_TUNABLES,
  J7_TUNABLES,
  OUTS_UNSEEN,
  S7_TUNABLES,
  SIGHT_FILED,
  playS7,
  withDeclaredAlignments,
  withStep7,
} from "./step7Fixtures.js";

describe("determinism (Charter pillar 5)", () => {
  it("same seed produces a byte-identical event stream and identical new state", () => {
    const a = buildScenario();
    const b = buildScenario();
    const first = simulatePassPlay(a.state, a.calls, "world-seed-1");
    const second = simulatePassPlay(b.state, b.calls, "world-seed-1");

    // Byte-identical: serialize the whole stream, not a summary of it.
    expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
    expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
  });

  it("survives the §7.2 move branch: streams carrying movement and scramble rolls replay identically", () => {
    // The branch structure of a play now depends on rolls made mid-play (climb,
    // escape, stand in), so a reproducibility test that never exercises those
    // branches proves nothing about them.
    let movement = 0;
    let scrambles = 0;
    for (let i = 0; i < 120; i++) {
      const a = buildScramblerScenario();
      const b = buildScramblerScenario();
      const first = simulatePassPlay(a.state, a.calls, `move-determinism-${i}`);
      const second = simulatePassPlay(b.state, b.calls, `move-determinism-${i}`);
      expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
      expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
      for (const { event } of first.events) {
        if (event.type !== "CHECK") continue;
        if (event.payload.checkKind === "pocket_movement") movement += 1;
        if (event.payload.checkKind === "scramble") scrambles += 1;
      }
    }
    expect(movement).toBeGreaterThan(0);
    expect(scrambles).toBeGreaterThan(0);
  });

  it("survives §8.1's progression: streams carrying anticipation rolls replay identically", () => {
    // The branch structure now depends on a roll made mid-play for a receiver
    // whose route has not broken (§8.1 anticipation), and on the checkdown look
    // that follows when it fails. A determinism test that never fires those
    // proves nothing about them.
    let anticipation = 0;
    let checkdowns = 0;
    for (const system of READ_SYSTEMS) {
      for (let i = 0; i < 60; i++) {
        const a = withReadSystem(buildScenario(), system);
        const b = withReadSystem(buildScenario(), system);
        const first = simulatePassPlay(a.state, a.calls, `read-determinism-${system}-${i}`);
        const second = simulatePassPlay(b.state, b.calls, `read-determinism-${system}-${i}`);
        expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
        expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
        for (const { event } of first.events) {
          if (event.type === "CHECK" && event.payload.checkKind === "anticipation") anticipation += 1;
          if (event.type === "QB_DECISION" && event.payload.choice === "CHECKDOWN") checkdowns += 1;
        }
      }
    }
    expect(anticipation).toBeGreaterThan(0);
    expect(checkdowns).toBeGreaterThan(0);
  });

  it("RUSH_THREAT replays identically, including the arrivals a step-up moved", () => {
    let travelling = 0;
    let delayed = 0;
    for (let i = 0; i < 120; i++) {
      const a = buildScramblerScenario();
      const b = buildScramblerScenario();
      const first = simulatePassPlay(a.state, a.calls, `threat-determinism-${i}`);
      const second = simulatePassPlay(b.state, b.calls, `threat-determinism-${i}`);
      const threatsOf = (r: typeof first): string =>
        JSON.stringify(r.events.filter((e) => e.event.type === "RUSH_THREAT"));
      expect(threatsOf(second)).toBe(threatsOf(first));
      for (const { event } of first.events) {
        if (event.type !== "RUSH_THREAT") continue;
        if (event.payload.state === "TRAVELLING") travelling += 1;
        if (event.payload.state === "DELAYED") delayed += 1;
      }
    }
    expect(travelling).toBeGreaterThan(0);
    expect(delayed).toBeGreaterThan(0);
  });

  /**
   * ADR-054 — `QB_PURSUIT` is an additive log call at a site that already
   * computes every value it publishes: no new roll, no read-back into
   * simulation logic. The byte-identical whole-stream comparisons elsewhere in
   * this file would already catch a regression here, since `QB_PURSUIT` is
   * inside `JSON.stringify(events)` like everything else — but silently, the
   * same way ADR-042's own determinism case explains. This one names the
   * event on purpose, and its second half is the stronger check the owner
   * asked for: with the emission stripped back out, the REST of the stream
   * (everything except `QB_PURSUIT`, seq-renumbered so adding one more event
   * does not itself register as a difference) is identical to a second
   * independent run — proof that publishing the clock did not perturb the
   * play `QB_PURSUIT` was added next to.
   */
  it("ADR-054: QB_PURSUIT replays identically, and does not perturb the rest of the stream", () => {
    let pursuits = 0;
    for (let i = 0; i < 200; i++) {
      const a = buildScramblerScenario();
      const b = buildScramblerScenario();
      const seed = `qb-pursuit-determinism-${i}`;
      const first = simulatePassPlay(a.state, a.calls, seed);
      const second = simulatePassPlay(b.state, b.calls, seed);
      // The event itself replays byte-for-byte, same as everything else on the
      // stream.
      expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
      expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));

      const withoutPursuit = (r: typeof first) =>
        JSON.stringify(
          r.events
            .filter((e) => e.event.type !== "QB_PURSUIT")
            .map((e, idx) => ({ ...e, seq: a.state.nextEventSeq + idx })),
        );
      expect(withoutPursuit(second)).toBe(withoutPursuit(first));

      pursuits += first.events.filter((e) => e.event.type === "QB_PURSUIT").length;
    }
    // Not vacuous: the fixture actually produces the event this test is about.
    expect(pursuits).toBeGreaterThan(0);
  });

  it("survives §9.4 and §12: zone reps and live balls replay identically", () => {
    // Both mechanics ADD branch points that a die decides — whether a zone
    // defender breaks on the ball, and who comes up with a deflection — so a
    // reproducibility test that never fires them proves nothing about them.
    let zoneReps = 0;
    let tips = 0;
    for (const build of [buildMixedCoverageScenario, buildDeflectionScenario, buildZoneScenario]) {
      for (let i = 0; i < 80; i++) {
        const a = build();
        const b = build();
        const first = simulatePassPlay(a.state, a.calls, `zonetip-${i}`);
        const second = simulatePassPlay(b.state, b.calls, `zonetip-${i}`);
        expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
        expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
        for (const { event } of first.events) {
          if (event.type === "CHECK" && event.payload.checkKind === "zone_coverage") zoneReps += 1;
          if (event.type === "TIPPED_BALL") tips += 1;
        }
      }
    }
    expect(zoneReps).toBeGreaterThan(0);
    expect(tips).toBeGreaterThan(0);
  });

  it("a SHORT-primary concept replays identically (CALIBRATION-BACKLOG 4b)", () => {
    let shortRoutes = 0;
    for (let i = 0; i < 60; i++) {
      const a = buildShortConceptScenario();
      const b = buildShortConceptScenario();
      const first = simulatePassPlay(a.state, a.calls, `short-${i}`);
      const second = simulatePassPlay(b.state, b.calls, `short-${i}`);
      expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
      shortRoutes += a.calls.offense.routes.filter((r) => r.depthClass === "SHORT").length;
    }
    expect(shortRoutes).toBeGreaterThan(0);
  });

  it("re-simulating from the same state object is stable across repeated calls", () => {
    const { state, calls } = buildScenario();
    const runs = Array.from({ length: 5 }, () => JSON.stringify(simulatePassPlay(state, calls, "abc").events));
    expect(new Set(runs).size).toBe(1);
  });

  it("a different seed produces a different event stream", () => {
    const { state, calls } = buildScenario();
    const a = simulatePassPlay(state, calls, "world-seed-1");
    const b = simulatePassPlay(state, calls, "world-seed-2");
    expect(JSON.stringify(b.events)).not.toBe(JSON.stringify(a.events));
  });

  it("a different play number reshuffles the stream (per-play forks)", () => {
    const one = buildScenario({ playNumber: 12 });
    const two = buildScenario({ playNumber: 13 });
    const a = simulatePassPlay(one.state, one.calls, "same-seed");
    const b = simulatePassPlay(two.state, two.calls, "same-seed");
    const rolls = (r: typeof a): number[] =>
      r.events.flatMap(({ event }) => {
        if (event.type !== "CHECK") return [];
        const kind: string = event.payload.checkKind;
        if (event.payload.roll === undefined) {
          if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
          return [];
        }
        return [event.payload.roll.raw];
      });
    expect(rolls(b)).not.toEqual(rolls(a));
  });

  it("does not mutate its inputs", () => {
    const { state, calls } = buildScenario();
    const stateBefore = JSON.stringify(state);
    const callsBefore = JSON.stringify(calls);
    simulatePassPlay(state, calls, "purity");
    expect(JSON.stringify(state)).toBe(stateBefore);
    expect(JSON.stringify(calls)).toBe(callsBefore);
  });

  it("every roll carries the play's PRNG fork label", () => {
    const { state, calls } = buildScenario();
    const { events } = simulatePassPlay(state, calls, "labels");
    const labels: string[] = [];
    for (const { event } of events) {
      if (event.type === "CHECK") {
        const kind: string = event.payload.checkKind;
        if (event.payload.roll === undefined) {
          if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
          continue;
        }
        labels.push(event.payload.roll.rngLabel);
        if (event.payload.opposedRoll) labels.push(event.payload.opposedRoll.rngLabel);
      }
      // ADR-004: QB_READ.varianceRoll is the one roll outside a CHECK.
      // CATCH_RESOLUTION carries a rollRef, not a roll — see the accounting test.
      if (event.type === "QB_READ") labels.push(event.payload.varianceRoll.rngLabel);
      if (event.type === "CATCH_RESOLUTION") labels.push(event.payload.rollRef);
    }
    expect(labels.length).toBeGreaterThan(0);
    for (const label of labels) {
      expect(label.startsWith("game:g-2026-04-hou-den/play:12/")).toBe(true);
    }
    expect(labels.some((l) => l.includes("/rush/"))).toBe(true);
    expect(labels.some((l) => l.includes("/coverage/"))).toBe(true);
    // ADR-059 — the rep is forked off the play-scoped "rush" bucket with a
    // stable per-matchup label (":rep"), NOT off a tick-scoped fork; the tick's
    // own jitter roll is labelled ":jitter" so the two are distinguishable in
    // the raw stream. Both must still resolve under the play's own prefix.
    expect(labels.some((l) => l.includes("/rush/") && l.includes(":rep"))).toBe(true);
    expect(labels.some((l) => l.includes("/rush/") && l.includes(":jitter"))).toBe(true);
  });

  /**
   * ADR-042 — the newly published quantity replays.
   *
   * The whole-stream assertions above already cover it byte-for-byte; this one
   * exists because they cover it SILENTLY. A field added to a payload is inside
   * `JSON.stringify(events)` whether or not anybody meant it to be, so a test
   * that names the field is what tells the next reader that its determinism was
   * checked ON PURPOSE — and it fails loudly if a future emitter recovers the
   * number from anything less deterministic than the value that decided the
   * classification.
   */
  it("ADR-042: CATCH_RESOLUTION.openness replays identically on the same seed", () => {
    const openness = (seed: string): number[] => {
      const { state, calls } = buildScenario();
      const { events } = simulatePassPlay(state, calls, seed);
      return events.flatMap(({ event }) =>
        event.type === "CATCH_RESOLUTION" ? [event.payload.openness] : [],
      );
    };
    let observed = 0;
    for (let i = 0; i < 60; i++) {
      const seed = `adr042-determinism-${i}`;
      const first = openness(seed);
      expect(openness(seed)).toEqual(first);
      observed += first.length;
    }
    // Not vacuous: the corpus actually produces catch resolutions.
    expect(observed).toBeGreaterThan(0);
  });

  it("sequence numbers continue from the incoming state and are contiguous", () => {
    const { state, calls } = buildScenario();
    const { events, newState } = simulatePassPlay(state, calls, "seq");
    expect(events[0]?.seq).toBe(state.nextEventSeq);
    events.forEach((envelope, index) => {
      expect(envelope.seq).toBe(state.nextEventSeq + index);
      expect(envelope.at).toEqual(state.at);
    });
    expect(newState.nextEventSeq).toBe(state.nextEventSeq + events.length);
    expect(newState.playNumber).toBe(state.playNumber + 1);
  });

  it("emits exactly one PLAY_START and one PLAY_RESULT per play", () => {
    const { state, calls } = buildScenario();
    const { events } = simulatePassPlay(state, calls, "shape");
    const count = (type: string): number =>
      events.filter(({ event }) => event.type === type).length;
    expect(count("PLAY_START")).toBe(1);
    expect(count("PLAY_RESULT")).toBe(1);
    expect(events[events.length - 1]?.event.type).toBe("PLAY_RESULT");
  });

  it("every CHECK populates testsAttrs and named modifier sources", () => {
    const { state, calls } = buildScenario();
    const { events } = simulatePassPlay(state, calls, "audit");
    let checks = 0;
    let sawPassRushRep = false;
    for (const { event } of events) {
      if (event.type !== "CHECK") continue;
      checks += 1;
      // §12.2's deflection-quality roll is the one check that legitimately
      // exercises NO rating: the doc's Roll 1 is a bare d100 against a
      // situational target, and nothing about the deflector changes how the ball
      // bounces. An empty list is the honest answer, and claiming an attribute
      // would corrupt the perception exposure channel `testsAttrs` exists for.
      //
      // ADR-059 — `pass_rush_tick` joins this exception, PAIRED with the
      // `pass_rush_rep` assertion just below: the attribute contest moved to
      // the rep, drawn once per matchup per play, and the tick is now UNMODDED
      // jitter around it. It legitimately tests no rating, same reasoning as
      // `deflection_quality`. The exception is honest ONLY paired with the
      // non-empty assertion on `pass_rush_rep` — adding one without the other
      // would silently drop coverage at exactly the cell this guard exists for
      // (ADR-059 landing checklist).
      if (event.payload.checkKind === "deflection_quality" || event.payload.checkKind === "pass_rush_tick") {
        expect(event.payload.testsAttrs).toEqual([]);
      } else {
        expect(event.payload.testsAttrs.length).toBeGreaterThan(0);
      }
      // THE PAIRED HALF: the rep is where the attribute contest now lives, and
      // it must never be empty — a `pass_rush_rep` with `testsAttrs: []` would
      // mean the exception above is silently discarding real coverage.
      if (event.payload.checkKind === "pass_rush_rep") {
        sawPassRushRep = true;
        expect(event.payload.testsAttrs.length).toBeGreaterThan(0);
      }
      expect(event.payload.actors.length).toBeGreaterThan(0);
      const kind: string = event.payload.checkKind;
      if (event.payload.roll === undefined) {
        if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
        continue;
      }
      for (const mod of event.payload.roll.modifiers) {
        expect(mod.source.length).toBeGreaterThan(0);
      }
    }
    expect(checks).toBeGreaterThan(0);
    // Not vacuous: this scenario actually draws pass-rush reps.
    expect(sawPassRushRep).toBe(true);
  });

  it("produces a resolved play across many seeds without throwing", () => {
    const { state, calls } = buildScenario();
    for (let i = 0; i < 200; i++) {
      const { events, newState } = simulatePassPlay(state, calls, `seed-${i}`);
      const result = events[events.length - 1]?.event;
      expect(result?.type).toBe("PLAY_RESULT");
      expect(Number.isFinite(newState.ballOn)).toBe(true);
    }
  });

  /**
   * ADR-033 — THE TWO RULINGS, REPLAYED.
   *
   * Both changed which branch a play takes: ruling 1 moved margins 1-4 off the
   * PRESSURE floor (so a tick that used to force a decision may not), and ruling
   * 2 removed the `SACK` rung (so a pressure counter at 9 now forces one where it
   * used to force nothing). A determinism test that never reaches those branches
   * says nothing about them, so this one COUNTS its coverage and fails if the
   * fixtures stop producing it — the same discipline the movement and
   * anticipation cases above use.
   */
  it("survives ADR-033: beaten-blocker reps and sacks replay identically", () => {
    let beaten = 0;
    let gaining = 0;
    let sacks = 0;
    for (const build of [buildScenario, buildLopsidedRushScenario, buildStalledPocketScenario]) {
      for (let i = 0; i < 60; i++) {
        const a = build();
        const b = build();
        const first = simulatePassPlay(a.state, a.calls, `adr033-determinism-${i}`);
        const second = simulatePassPlay(b.state, b.calls, `adr033-determinism-${i}`);
        expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
        expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
        if (endedInSack(first.events)) sacks += 1;
        for (const { event } of first.events) {
          if (event.type !== "CHECK" || event.payload.checkKind !== "pass_rush_tick") continue;
          const band = bandFor(TUNABLES.passRush.bands, event.payload.margin).label;
          if (band === "BLOCKER_BEATEN") beaten += 1;
          if (band === "RUSHER_GAINING") gaining += 1;
        }
      }
    }
    // Both halves of the split rep are REACHED, or the replay above proved
    // nothing about the band this dispatch introduced.
    expect(beaten).toBeGreaterThan(0);
    expect(gaining).toBeGreaterThan(0);
    expect(sacks).toBeGreaterThan(0);
  });

  /**
   * ADR-048 — the openness gain is now conditioned on the coverage rep, so the
   * hold/throw decision reads a different number at every tick after a break and
   * the branch structure of a play depends on which contest class each receiver's
   * rep produced. A replay test that never sees all three classes proves nothing
   * about the branch this dispatch introduced.
   *
   * ⚠ WHAT WOULD MAKE THIS GO RED? Any nondeterminism reachable from the new
   *   code path — the obvious one being an `Object.entries` order dependence or a
   *   `Map` iteration in the gain lookup, neither of which the other determinism
   *   cases would exercise, because none of them looks up a rate by contest.
   *
   * ⚠ AND THE COVERAGE ASSERTIONS AT THE FOOT ARE NOT DECORATION. They are what
   *   separates *"the replay is deterministic"* from *"the replay is
   *   deterministic over the cases this loop happened to produce"*. All three
   *   classes must appear, and the post-break tick count must be non-zero, or the
   *   gain term never ran at all and this case is asserting nothing.
   */
  it("survives ADR-048's contest-conditioned gain: all three classes replay identically", () => {
    const seen = new Set<string>();
    let postBreakTicks = 0;
    for (const build of [buildScenario, buildZoneScenario, buildMixedCoverageScenario, buildStalledPocketScenario]) {
      for (let i = 0; i < 40; i++) {
        const a = build();
        const b = build();
        const first = simulatePassPlay(a.state, a.calls, `adr048-determinism-${i}`);
        const second = simulatePassPlay(b.state, b.calls, `adr048-determinism-${i}`);
        expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
        expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));

        // Which contest classes this play actually produced, read from the rep's
        // own band rather than from anything this test declares.
        for (const { event } of first.events) {
          if (event.type === "CHECK" && event.payload.checkKind === "man_coverage") {
            const row = TUNABLES.manCoverage.bands.find((r) => r.label === event.payload.band);
            if (row !== undefined) seen.add(row.contest);
          }
          if (event.type === "CHECK" && event.payload.checkKind === "zone_coverage") {
            const row = TUNABLES.zoneCoverage.bands.find((r) => r.label === event.payload.band);
            if (row !== undefined) seen.add(row.contest);
          }
          if (event.type === "ROUTE_STATUS" && event.payload.phase === "DECAYING") postBreakTicks += 1;
        }
      }
    }
    expect([...seen].sort()).toEqual(["EVEN", "IN_FRONT", "TRAILING"]);
    expect(postBreakTicks).toBeGreaterThan(0);
  });

  it("no path in the engine emits SACK as a pocket status (ADR-033 ruling 2)", () => {
    // `PocketStatus` in @ff/contracts still PERMITS "SACK"; the engine's ladder
    // does not rank it, and this asserts the engine never emits it, over every
    // pass fixture and both terminal sack paths (an arrival, and the coverage
    // sack at the tick horizon). The type is the Orchestrator's to narrow — this
    // is the evidence for that petition, kept where it can go stale loudly.
    let statuses = 0;
    for (const build of [buildScenario, buildLopsidedRushScenario, buildStalledPocketScenario, buildScramblerScenario]) {
      for (let i = 0; i < 100; i++) {
        const { state, calls } = build();
        for (const { event } of simulatePassPlay(state, calls, `no-sack-status-${i}`).events) {
          if (event.type !== "POCKET_STATUS") continue;
          statuses += 1;
          expect(Object.keys(TUNABLES.pocket.severity)).toContain(event.payload.status);
        }
      }
    }
    expect(statuses).toBeGreaterThan(1000);
  });
});

/**
 * ADR-089 step 1 — THE POCKET-1 RULE SETS, REPLAYED (plan §5's `determinism.test.ts` row).
 *
 * The legacy case above stays as it is. Each `pocket-1` rule set gets the same discipline: the
 * same stream twice, and a count of the branches its rules introduce, so a replay that never
 * reached them proves nothing about them.
 */
describe("ADR-089 step 1 — pocket-1 determinism", () => {
  const STOCK: readonly (() => Scenario)[] = [buildScenario, buildLopsidedRushScenario, buildStalledPocketScenario];

  function replayAndCount(
    tunables: Tunables,
    builds: readonly (() => Scenario)[],
    n: number,
    prefix: string,
  ): { beaten: number; gaining: number; sacks: number; beats: number } {
    let beaten = 0;
    let gaining = 0;
    let sacks = 0;
    let beats = 0;
    for (const build of builds) {
      for (let i = 0; i < n; i++) {
        const a = build();
        const b = build();
        const first = simulatePassPlay(a.state, a.calls, `${prefix}-${i}`, tunables);
        const second = simulatePassPlay(b.state, b.calls, `${prefix}-${i}`, tunables);
        expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
        expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
        if (endedInSack(first.events)) sacks += 1;
        for (const { event } of first.events) {
          if (event.type !== "CHECK") continue;
          if (event.payload.checkKind === "pass_rush_beat") beats += 1;
          if (event.payload.checkKind !== "pass_rush_tick") continue;
          const band = bandFor(TUNABLES.passRush.bands, event.payload.margin).label;
          if (band === "BLOCKER_BEATEN") beaten += 1;
          if (band === "RUSHER_GAINING") gaining += 1;
        }
      }
    }
    return { beaten, gaining, sacks, beats };
  }

  /**
   * THE BEATEN-AND-GAINING ASSERTION ON THE STOCK FIXTURES FIRST (ADR-089:416, :462): the legacy
   * case's own fixtures and seeds, under shape S with the push window. VERDICT: REFUTED. The two
   * bands come only from the window's two ticks, which need a POWER rep at 1 to 14 whose beat lands
   * inside a play that is still running a tick before it; on these 180 plays that happened once
   * for the first tick and never for the second. The counts are pinned as the recorded verdict (a
   * change that moves them re-records it); the window's bands are then asserted on a fixture built
   * for them, below.
   */
  it("shape S with the window: the stock fixtures replay, and their BEATEN-and-GAINING verdict is recorded (refuted)", () => {
    const counts = replayAndCount(SW_TUNABLES, STOCK, 60, "adr033-determinism");
    expect(counts.beats).toBeGreaterThan(0);
    expect({ beaten: counts.beaten, gaining: counts.gaining }).toEqual({ beaten: 0, gaining: 1 });
  });

  it("shape S with the window: a POWER 1-14 fixture reaches both window bands, and replays (critique-1 F26)", () => {
    const counts = replayAndCount(SW_TUNABLES, [buildBullRushScenario], 300, "adr089-bull");
    expect(counts.beaten).toBeGreaterThan(0);
    expect(counts.gaining).toBeGreaterThan(0);
  });

  it("shape S without the window: BEATEN and GAINING never occur, on any fixture", () => {
    const counts = replayAndCount(S_TUNABLES, [...STOCK, buildBullRushScenario, buildScramblerScenario], 100, "adr089-s");
    expect(counts.beats).toBeGreaterThan(0);
    expect(counts.beaten).toBe(0);
    expect(counts.gaining).toBe(0);
  });

  for (const [name, tunables] of [["L5", L5_TUNABLES], ["L8", L8_TUNABLES]] as const) {
    it(`shape ${name}: the legacy case's assertions hold (beaten and gaining reps and sacks replay)`, () => {
      const counts = replayAndCount(tunables, STOCK, 60, "adr033-determinism");
      expect(counts.beats).toBe(0);
      expect(counts.beaten).toBeGreaterThan(0);
      expect(counts.gaining).toBeGreaterThan(0);
      expect(counts.sacks).toBeGreaterThan(0);
    });
  }

  /**
   * ADR-059's testsAttrs exception, under shape S. `pass_rush_beat` joins it (the rep its `rollRef`
   * names tested the ratings; the uniform tests none), PAIRED with the rep's non-empty assertion,
   * as ADR-059's landing checklist requires of any kind added to the exception.
   */
  it("every CHECK populates testsAttrs under shape S, pass_rush_beat excepted and paired with the rep", () => {
    let sawRep = false;
    let sawBeat = false;
    let sawDieless = false;
    for (const tunables of [S_TUNABLES, SW_TUNABLES]) {
      for (let i = 0; i < 20; i++) {
        const { state, calls } = buildScenario();
        const { events } = simulatePassPlay(state, calls, `audit-s-${i}`, tunables);
        for (const { event } of events) {
          if (event.type !== "CHECK") continue;
          const kind: string = event.payload.checkKind;
          if (kind === "deflection_quality" || kind === "pass_rush_tick" || kind === "pass_rush_beat") {
            expect(event.payload.testsAttrs).toEqual([]);
          } else {
            expect(event.payload.testsAttrs.length).toBeGreaterThan(0);
          }
          if (kind === "pass_rush_rep") {
            sawRep = true;
            expect(event.payload.testsAttrs.length).toBeGreaterThan(0);
          }
          if (kind === "pass_rush_beat") {
            sawBeat = true;
            expect(event.payload.roll?.die).toBe("uniform");
            expect(event.payload.roll?.modifiers).toEqual([]);
          }
          if (event.payload.roll === undefined) {
            if (kind !== "pass_rush_tick") throw new Error(`a ${kind} CHECK without a roll`);
            sawDieless = true;
            continue;
          }
          for (const mod of event.payload.roll.modifiers) expect(mod.source.length).toBeGreaterThan(0);
        }
      }
    }
    expect(sawRep).toBe(true);
    expect(sawBeat).toBe(true);
    expect(sawDieless).toBe(true);
  });

  /**
   * ADR-089 P6's testsAttrs exception, from `pocket-1.s4`: a second arrival (`:contest2`) is one
   * d100 against a target and reads no rating, so its `testsAttrs` is empty. Keyed by the label,
   * never by the kind (a rated `:contest` reads the four ratings), and PAIRED with the play's first
   * contact, a rated `:contest` whose `testsAttrs` is not empty, as ADR-059's landing checklist
   * requires of any kind added to the exception. Runs once P6, P7 and P8 are in contracts.
   */
  it.runIf(P6_IN_CONTRACTS && P7_IN_CONTRACTS && P8_IN_CONTRACTS)(
    "every CHECK populates testsAttrs under pocket-1.s4, a :contest2 excepted and paired with the play's :contest",
    () => {
      let sawContest = 0;
      let sawContest2 = 0;
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 40; i++) {
          const { state, calls } = build();
          const { events } = simulatePassPlay(state, calls, `audit-s4-${i}`, S4S_TUNABLES);
          let ratedBefore = false;
          for (const { event } of events) {
            if (event.type !== "CHECK") continue;
            const kind: string = event.payload.checkKind;
            const label = event.payload.roll?.rngLabel ?? "";
            if (kind === "arrival_contest" && label.endsWith(":contest2")) {
              sawContest2 += 1;
              expect(event.payload.testsAttrs).toEqual([]);
              expect(event.payload.roll?.modifiers).toEqual([]);
              expect(event.payload.opposedRoll).toBeUndefined();
              expect(ratedBefore, `${label}: a second arrival with no rated contact before it`).toBe(true);
            } else if (kind === "deflection_quality" || kind === "pass_rush_tick" || kind === "pass_rush_beat") {
              expect(event.payload.testsAttrs).toEqual([]);
            } else {
              expect(event.payload.testsAttrs.length, `${kind} ${label}`).toBeGreaterThan(0);
            }
            if (kind === "arrival_contest" && label.endsWith(":contest")) {
              sawContest += 1;
              ratedBefore = true;
              expect(event.payload.testsAttrs.length).toBeGreaterThan(0);
            }
          }
        }
      }
      expect(sawContest).toBeGreaterThan(0);
      expect(sawContest2).toBeGreaterThan(0);
    },
  );
});

/**
 * ADR-089 step 2 — must act per rusher (S2) and the narrower counter (S2N), replayed: the same
 * stream twice, play by play and game by game (the rules draw no die, so a replay is a replay).
 * The step-1 verdict above (`{ beaten: 0, gaining: 1 }` on the stock fixtures under SW, F.8 item 4)
 * is untouched: it runs on SW, which carries no forcing block.
 */
describe("ADR-089 step 2 — pocket-1.s2 determinism", () => {
  for (const [name, tunables] of [["S2", S2_TUNABLES], ["S2N", S2N_TUNABLES]] as const) {
    it(`${name}: every fixture replays byte for byte, the move branch and the scramble included`, () => {
      let movement = 0;
      let scrambles = 0;
      for (const build of [buildScenario, buildLopsidedRushScenario, buildStalledPocketScenario, buildScramblerScenario, buildBullRushScenario]) {
        for (let i = 0; i < 80; i++) {
          const a = build();
          const b = build();
          const first = simulatePassPlay(a.state, a.calls, `s2-determinism-${i}`, tunables);
          const second = simulatePassPlay(b.state, b.calls, `s2-determinism-${i}`, tunables);
          expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.newState)).toBe(JSON.stringify(first.newState));
          for (const { event } of first.events) {
            if (event.type === "CHECK" && event.payload.checkKind === "pocket_movement") movement += 1;
            if (event.type === "QB_PURSUIT") scrambles += 1;
          }
        }
      }
      expect(movement).toBeGreaterThan(0);
      expect(scrambles).toBeGreaterThan(0);
    });

    it(`${name}: a whole game replays byte for byte`, () => {
      const a = buildGameFixture({ seed: `s2-game-${name}` });
      const b = buildGameFixture({ seed: `s2-game-${name}` });
      const first = simulateGame(a.state, a.inputs, a.seed, tunables);
      const second = simulateGame(b.state, b.inputs, b.seed, tunables);
      expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
      expect(first.events.length).toBeGreaterThan(1000);
    });
  }
});

/**
 * ADR-089 step 6 (step-6 plan §2.13): the whole step, every part on with the recommended answers (the
 * s5a shapes restamped `pocket-1.s6` with the bundles' block), played through the engine's seam with
 * step 6's petitions. The same seed gives the same stream, and so the same step-6 records on it (P9 to
 * P12 are in contracts); a different seed, or the same seed at another play number, gives another
 * play. A whole game under the block replays byte for byte through the build's own petitions.
 */
describe("determinism under the whole of ADR-089 step 6", () => {
  it("same seed, same stream and records; another seed or play number, another play", () => {
    const shapes = [[S6_TUNABLES, true], [S6S_TUNABLES, false], [S6L_TUNABLES, false]] as const;
    let plays = 0;
    let records = 0;
    let otherSeed = 0;
    let otherNumber = 0;
    for (const [tunables, picture] of shapes) {
      for (const [, build] of PASS_FIXTURES) {
        for (let i = 0; i < 10; i++) {
          const a = build();
          const b = build();
          const callsA = picture ? withPicture(a.state, a.calls) : a.calls;
          const callsB = picture ? withPicture(b.state, b.calls) : b.calls;
          const first = playS6(a.state, callsA, `s6-determinism-${i}`, tunables);
          const second = playS6(b.state, callsB, `s6-determinism-${i}`, tunables);
          expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.records)).toBe(JSON.stringify(first.records));
          const seedDiffers = playS6(b.state, callsB, `s6-determinism-${i}-other`, tunables);
          const numberDiffers = playS6({ ...b.state, playNumber: b.state.playNumber + 1 }, callsB, `s6-determinism-${i}`, tunables);
          if (JSON.stringify(seedDiffers.events) !== JSON.stringify(first.events)) otherSeed += 1;
          if (JSON.stringify(numberDiffers.events) !== JSON.stringify(first.events)) otherNumber += 1;
          plays += 1;
          records += first.records.length;
        }
      }
    }
    expect(records).toBeGreaterThan(100);
    expect(otherSeed).toBe(plays);
    expect(otherNumber).toBe(plays);
  });

  it("a whole game under pocket-1.s6 (shape S, every part on) replays byte for byte, step 6's records on its stream", () => {
    const a = buildGameFixture({ seed: "s6-game" });
    const b = buildGameFixture({ seed: "s6-game" });
    const first = simulateGame(a.state, a.inputs, a.seed, S6S_TUNABLES);
    const second = simulateGame(b.state, b.inputs, b.seed, S6S_TUNABLES);
    expect(JSON.stringify(second.events)).toBe(JSON.stringify(first.events));
    expect(JSON.stringify(second.statlines)).toBe(JSON.stringify(first.statlines));
    expect(first.events.length).toBeGreaterThan(1000);
    const drills = first.events.filter(({ event }) => event.type === "CHECK" && event.payload.checkKind === "scramble_drill").length;
    const sides = first.events.filter(({ event }) => event.type === "QB_DECISION" && event.payload.direction !== undefined).length;
    expect(drills).toBeGreaterThan(0);
    expect(sides).toBeGreaterThan(0);
  });
});

/**
 * ADR-089 step 7 (plan §2.11; the half-checks stage): the whole first half behind `pocket.sight`, J0's and J10's
 * trees (each on the shape-S test tree, S7W, which reads the INTERIOR lane, and on H0's) and each part played
 * alone (arms J1 to J7), through the engine's seam with step 7's petitions granted (`playS7`; the gate stays shut
 * for every other caller). The same seed gives the same stream and the same records (the stand-ins' looks, one
 * rolls and decisions, P13 to P15); a different seed, or the same seed at another play number, gives another
 * play. The tests play through the seam (`playS7`), as the first half's did before the lift; since the lift the build's own
 * petitions lift every part but the one roll's (P13r, P21r), so a game reads the block too.
 */
describe("determinism under the whole of ADR-089 step 7's first half", () => {
  it("same seed, same stream and records, under J0, J10 and each part alone; another seed or play number, another play", () => {
    const trees = [
      ["J0", J0_TUNABLES, false],
      ["J0's block on H0's tree", withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED }), true],
      ["J10", J10_TUNABLES, false],
      ["J10 on H0's tree", J10_H0_TUNABLES, true],
      ["J1", J1_TUNABLES, false],
      ["J2", J2_TUNABLES, true],
      ["J3", J3_TUNABLES, true],
      ["J4", J4_TUNABLES, true],
      ["J5", J5_TUNABLES, true],
      ["J6", J6_TUNABLES, true],
      ["J7", J7_TUNABLES, true],
    ] as const;
    let plays = 0;
    let records = 0;
    let otherSeed = 0;
    let otherNumber = 0;
    for (const [name, tunables, picture] of trees) {
      // H0's trees need the snap's picture; PASS_FIXTURES already ends with the bull rush, so every tree plays it once.
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 5; i++) {
          const a = build();
          const b = build();
          const callsA = withDeclaredAlignments(a.state, picture ? withPicture(a.state, a.calls) : a.calls, tunables);
          const callsB = withDeclaredAlignments(b.state, picture ? withPicture(b.state, b.calls) : b.calls, tunables);
          const where = `${name}, ${fixture}, ${i}`;
          const first = playS7(a.state, callsA, `s7-determinism-${i}`, tunables);
          const second = playS7(b.state, callsB, `s7-determinism-${i}`, tunables);
          expect(JSON.stringify(second.events), where).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.records), where).toBe(JSON.stringify(first.records));
          const seedDiffers = playS7(b.state, callsB, `s7-determinism-${i}-other`, tunables);
          const numberDiffers = playS7({ ...b.state, playNumber: b.state.playNumber + 1 }, callsB, `s7-determinism-${i}`, tunables);
          if (JSON.stringify(seedDiffers.events) !== JSON.stringify(first.events)) otherSeed += 1;
          if (JSON.stringify(numberDiffers.events) !== JSON.stringify(first.events)) otherNumber += 1;
          plays += 1;
          records += first.records.length;
        }
      }
    }
    // MEASURED on these seeds (2026-12-03, step7/fix410/build/logs/eng-a/measure/after-e2.log): 715 plays and 125
    // records; every play parts from its other seed's and from its next play number's.
    expect(records).toBeGreaterThan(60);
    expect(otherSeed).toBe(plays);
    expect(otherNumber).toBe(plays);
  });
});

/**
 * ADR-089 step 7 (plan §2.11; the feel-checks stage): the whole second half behind `pocket.feel`, each tree a feel
 * block added to J0's tree (on the shape-S test tree and on H0's): JF (every part, the grounding call under CALL), JF
 * under COUNT, JF1 (his guess alone), JF2 (his feel for the box and the hemmed-in pick, under each tackle-box answer),
 * JFT (the hemmed-in pick at the truth, under CALL) and JFE (the guess and the box feel at the truth, no part), through
 * the engine's seam with step 7's petitions granted (`playS7`). The same seed gives the same stream and the same records
 * (the looks, his misses and the box feel, P13 and P22); a different seed, or the same seed at another play number,
 * gives another play. A game under JF through the play seam replays byte for byte in `pocketGrounding.test.ts`.
 */
describe("determinism under the whole of ADR-089 step 7's second half", () => {
  it("same seed, same stream and records, under JF, JF under COUNT, JF1, JF2 under each tackle-box answer, JFT and JFE, on both trees; another seed or play number, another play", () => {
    const H0_J0 = withStep7(withOuts(S7_TUNABLES, OUTS_UNSEEN), { sight: SIGHT_FILED });
    const jf2 = (boxRating: "POCKET_FEEL" | "AWARENESS") => ({ guess: "TRUTH", boxFeel: "FEEL", boxRating, boxChance: FEEL_CURVE, hemmed: HEMMED_FILED }) as const;
    const blocks = [
      ["JF", FEEL_FILED],
      ["JF under COUNT", { ...FEEL_FILED, grounding: "COUNT" }],
      ["JF1", FEEL_GUESS],
      ["JF2, One rating", jf2("POCKET_FEEL")],
      ["JF2, Two judgments", jf2("AWARENESS")],
      ["JFT", { guess: "TRUTH", boxFeel: "TRUTH", hemmed: HEMMED_FILED, grounding: "CALL" }],
      ["JFE", FEEL_TRUTH],
    ] as const;
    const trees = blocks.flatMap(([name, feel]) => [
      [name, withStep7(J0_TUNABLES, { feel }), false],
      [`${name} on H0's tree`, withStep7(H0_J0, { feel }), true],
    ] as const);
    // The fixtures' named trees are the same blocks on the shape-S test tree.
    expect(JSON.stringify(withStep7(J0_TUNABLES, { feel: FEEL_FILED }))).toBe(JSON.stringify(JF_TUNABLES));
    expect(JSON.stringify(withStep7(J0_TUNABLES, { feel: FEEL_GUESS }))).toBe(JSON.stringify(JF1_TUNABLES));
    let plays = 0;
    let records = 0;
    let feels = 0;
    let boxes = 0;
    let otherSeed = 0;
    let otherNumber = 0;
    for (const [name, tunables, picture] of trees) {
      for (const [fixture, build] of PASS_FIXTURES) {
        for (let i = 0; i < 5; i++) {
          const a = build();
          const b = build();
          const callsA = withDeclaredAlignments(a.state, picture ? withPicture(a.state, a.calls) : a.calls, tunables);
          const callsB = withDeclaredAlignments(b.state, picture ? withPicture(b.state, b.calls) : b.calls, tunables);
          const where = `${name}, ${fixture}, ${i}`;
          const first = playS7(a.state, callsA, `s7-feel-determinism-${i}`, tunables);
          const second = playS7(b.state, callsB, `s7-feel-determinism-${i}`, tunables);
          expect(JSON.stringify(second.events), where).toBe(JSON.stringify(first.events));
          expect(JSON.stringify(second.records), where).toBe(JSON.stringify(first.records));
          const seedDiffers = playS7(b.state, callsB, `s7-feel-determinism-${i}-other`, tunables);
          const numberDiffers = playS7({ ...b.state, playNumber: b.state.playNumber + 1 }, callsB, `s7-feel-determinism-${i}`, tunables);
          if (JSON.stringify(seedDiffers.events) !== JSON.stringify(first.events)) otherSeed += 1;
          if (JSON.stringify(numberDiffers.events) !== JSON.stringify(first.events)) otherNumber += 1;
          plays += 1;
          records += first.records.length;
          feels += first.records.filter((r) => r.kind === "pocketFeel").length;
          boxes += first.records.filter((r) => r.kind === "boxFeel").length;
        }
      }
    }
    console.log(`second-half determinism: ${plays} plays, ${records} records (${feels} of his misses, ${boxes} box feels); ${otherSeed} part from another seed, ${otherNumber} from another play number`);
    // MEASURED on these seeds (2026-12-06, step7/build/logs/part-feel-checks/measure/det2/measure.log): 910 plays and 510
    // records, 90 of them his misses and 40 box feels; every play parts from its other seed's and from its next play
    // number's.
    expect(plays).toBe(trees.length * PASS_FIXTURES.length * 5);
    expect(feels).toBeGreaterThan(0);
    expect(boxes).toBeGreaterThan(0);
    expect(otherSeed).toBe(plays);
    expect(otherNumber).toBe(plays);
  });
});
